/**
 * Background Service Worker (Manifest V3) cho QuickQR Bank.
 * Đảm nhiệm:
 * 1. Fetch & cache danh sách ngân hàng chuẩn VietQR (https://api.vietqr.io/v2/banks)
 * 2. Tra cứu tên chủ tài khoản ngân hàng (NAPAS 247 / VietQR) theo kiến trúc Adapter + Fallback,
 *    chạy ở tầng background để tránh triệt để CORS, quản lý JWT cache và hủy request cũ (AbortController).
 */

const BANKS_API_URL = "https://api.vietqr.io/v2/banks";
const BANKS_CACHE_KEY = "vietqr_banks_cache_v1";
const BANKS_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 giờ

const REQUEST_TIMEOUT_MS = 8000;
const UNAVAILABLE_TEXT = "Không khả dụng";

// Official Public Starter Credentials documented by Casso Open Platform (vietqr.io / casso.vn)
// for out-of-the-box PayKit Account Lookup before switching to a private app key.
const CASSO_PUBLIC_STARTER = {
  id: "trial-app_3c1e7aa6dabfbc3b9e51517e",
  key: "sec_JNc1O6gF313FJOiG6IfejyTcVkc7G3xI"
};

// Quản lý AbortController theo từng vùng giao diện (popup / options / test)
const activeLookupControllers = new Map();

// Cache tạm trong bộ nhớ cho JWT token và kết quả tra cứu thành công
const tokenMemoryCache = new Map();
const accountLookupCache = new Map();
const LOOKUP_CACHE_TTL_MS = 10 * 60 * 1000; // 10 phút

/**
 * Chuẩn hóa tên chủ tài khoản theo chuẩn ngân hàng: IN HOA, không dấu tiếng Việt.
 * @param {string} raw
 * @returns {string}
 */
function normalizeAccountHolderName(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9\s\-&./()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/**
 * Thực hiện fetch có timeout kết hợp với AbortSignal từ phía người dùng.
 * @param {string} url
 * @param {RequestInit} options
 * @param {AbortSignal} [externalSignal]
 * @param {number} [timeoutMs]
 * @returns {Promise<Response>}
 */
async function fetchWithTimeout(url, options = {}, externalSignal, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort(new DOMException("Aborted by user", "AbortError"));

  if (externalSignal) {
    if (externalSignal.aborted) {
      throw new DOMException("Aborted by user", "AbortError");
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer = setTimeout(() => {
    controller.abort(new DOMException("Request timeout", "TimeoutError"));
  }, timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

/**
 * Đọc cấu hình API Key tra cứu do người dùng lưu trong chrome.storage.sync.
 */
function getLookupConfig() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(
      {
        enableAutoLookup: true,
        lookupConfig: {
          cassoAppId: "",
          cassoAppSecret: "",
          vietqrClientId: "",
          vietqrApiKey: "",
          bankLookupApiKey: "",
          bankLookupApiSecret: "",
          customProxyUrl: "",
          customProxyToken: ""
        }
      },
      (items) => {
        resolve({
          enableAutoLookup: items.enableAutoLookup !== false,
          ...(items.lookupConfig || {})
        });
      }
    );
  });
}

/**
 * Lấy danh sách ngân hàng từ cache hoặc gọi https://api.vietqr.io/v2/banks.
 * @param {boolean} forceRefresh
 */
async function getVietQRBanks(forceRefresh = false) {
  try {
    const cached = await new Promise((resolve) => {
      chrome.storage.local.get({ [BANKS_CACHE_KEY]: null }, (res) => resolve(res[BANKS_CACHE_KEY]));
    });

    if (
      !forceRefresh &&
      cached &&
      Array.isArray(cached.banks) &&
      cached.banks.length > 0 &&
      Date.now() - (cached.updatedAt || 0) < BANKS_CACHE_TTL_MS
    ) {
      return { ok: true, banks: cached.banks, source: "cache" };
    }

    const resp = await fetchWithTimeout(BANKS_API_URL, { method: "GET" }, undefined, 8000);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }

    const json = await resp.json();
    if (json?.code !== "00" || !Array.isArray(json.data)) {
      throw new Error("Invalid banks payload");
    }

    const banks = json.data
      .filter((b) => b && b.bin && b.code)
      .map((b) => ({
        id: b.code,
        code: b.code,
        bin: String(b.bin).trim(),
        shortName: b.shortName || b.short_name || b.code,
        fullName: b.name || b.shortName || b.code,
        name: b.name || b.shortName || b.code,
        logo: b.logo || "",
        transferSupported: Number(b.transferSupported ?? 1),
        lookupSupported: Number(b.lookupSupported ?? 1)
      }));

    await new Promise((resolve) => {
      chrome.storage.local.set(
        {
          [BANKS_CACHE_KEY]: {
            banks,
            updatedAt: Date.now()
          }
        },
        resolve
      );
    });

    return { ok: true, banks, source: "network" };
  } catch (err) {
    // Nếu mạng lỗi, cố gắng trả lại bản cache cũ nếu có
    const fallbackCache = await new Promise((resolve) => {
      chrome.storage.local.get({ [BANKS_CACHE_KEY]: null }, (res) => resolve(res[BANKS_CACHE_KEY]));
    });
    if (fallbackCache?.banks?.length) {
      return { ok: true, banks: fallbackCache.banks, source: "stale-cache" };
    }
    return { ok: false, banks: [], error: err?.message || "Failed to fetch banks" };
  }
}

// ============================================================================
// CÁC ADAPTER TRA CỨU TÊN CHỦ TÀI KHOẢN (ADAPTER + FALLBACK PATTERN)
// ============================================================================

/**
 * Adapter 1: Custom Proxy Endpoint (dành cho user tự dựng gateway / proxy riêng).
 */
async function customProxyAdapter({ bin, bankCode, accountNumber, config, signal }) {
  const url = (config.customProxyUrl || "").trim();
  if (!url) return { skipped: true };

  const headers = { "Content-Type": "application/json" };
  if (config.customProxyToken) {
    headers["Authorization"] = `Bearer ${config.customProxyToken.trim()}`;
  }

  const resp = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ bin, bankCode, accountNumber })
    },
    signal
  );

  if (!resp.ok) {
    return { found: false };
  }

  const json = await resp.json();
  const rawName =
    json?.data?.accountName ||
    json?.data?.ownerName ||
    json?.accountName ||
    json?.ownerName ||
    "";
  const cleanName = normalizeAccountHolderName(rawName);

  if (cleanName) {
    return { found: true, accountName: cleanName, provider: "custom-proxy" };
  }
  return { found: false };
}

/**
 * Adapter 2: VietQR Lookup API chính thức (https://api.vietqr.io/v2/lookup).
 * Yêu cầu x-client-id & x-api-key từ my.vietqr.io.
 */
async function vietqrLegacyAdapter({ bin, accountNumber, config, signal }) {
  const clientId = (config.vietqrClientId || "").trim();
  const apiKey = (config.vietqrApiKey || "").trim();
  if (!clientId || !apiKey) return { skipped: true };

  const resp = await fetchWithTimeout(
    "https://api.vietqr.io/v2/lookup",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": clientId,
        "x-api-key": apiKey
      },
      body: JSON.stringify({ bin, accountNumber })
    },
    signal
  );

  if (!resp.ok) {
    return { found: false };
  }

  const json = await resp.json();
  if (json?.code === "00" && json?.data?.accountName) {
    const cleanName = normalizeAccountHolderName(json.data.accountName);
    if (cleanName) {
      return { found: true, accountName: cleanName, provider: "vietqr-api" };
    }
  }

  // Mã "42": NAPAS xác nhận số tài khoản không hợp lệ / không tồn tại -> dừng fallback
  if (json?.code === "42") {
    return { found: false, definitiveNotFound: true };
  }

  return { found: false };
}

/**
 * Adapter 3: BankLookup API (https://api.banklookup.net).
 * Yêu cầu x-api-key & x-api-secret.
 */
async function bankLookupNetAdapter({ bin, bankCode, accountNumber, config, signal }) {
  const apiKey = (config.bankLookupApiKey || "").trim();
  const apiSecret = (config.bankLookupApiSecret || "").trim();
  if (!apiKey || !apiSecret) return { skipped: true };

  const resp = await fetchWithTimeout(
    "https://api.banklookup.net",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "x-api-secret": apiSecret
      },
      body: JSON.stringify({
        bank: bankCode || bin,
        account: accountNumber
      })
    },
    signal
  );

  if (resp.status === 422) {
    const errJson = await resp.json().catch(() => ({}));
    if (String(errJson?.msg || errJson?.code || "").includes("NOT_FOUND")) {
      return { found: false, definitiveNotFound: true };
    }
    return { found: false };
  }

  if (!resp.ok) {
    return { found: false };
  }

  const json = await resp.json();
  const rawName = json?.data?.ownerName || json?.ownerName || json?.data?.accountName || "";
  const cleanName = normalizeAccountHolderName(rawName);
  if (cleanName) {
    return { found: true, accountName: cleanName, provider: "banklookup-net" };
  }
  return { found: false };
}

/**
 * Đổi app_id + app_secret lấy JWT Bearer Token trên Casso Open Platform (có cache ~14 phút).
 */
async function getCassoAccessToken(appId, appSecret, signal, forceNew = false) {
  const cacheKey = `casso_jwt_${appId}`;

  if (!forceNew) {
    const mem = tokenMemoryCache.get(cacheKey);
    if (mem && mem.expiresAt - Date.now() > 60_000) {
      return mem.token;
    }

    if (chrome.storage?.session) {
      const ses = await new Promise((resolve) => {
        chrome.storage.session.get({ [cacheKey]: null }, (r) => resolve(r[cacheKey]));
      });
      if (ses && ses.expiresAt - Date.now() > 60_000) {
        tokenMemoryCache.set(cacheKey, ses);
        return ses.token;
      }
    }
  }

  const resp = await fetchWithTimeout(
    "https://openapi.casso.vn/oauth/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        app_id: appId,
        app_secret: appSecret
      })
    },
    signal
  );

  if (!resp.ok) {
    throw new Error(`Casso OAuth HTTP ${resp.status}`);
  }

  const json = await resp.json();
  const token = json?.access_token || json?.data?.access_token;
  if (!token) {
    throw new Error("Missing Casso access_token");
  }

  const expiresInSec = Number(json?.expires_in) || 900;
  const entry = {
    token,
    expiresAt: Date.now() + expiresInSec * 1000
  };

  tokenMemoryCache.set(cacheKey, entry);
  if (chrome.storage?.session) {
    chrome.storage.session.set({ [cacheKey]: entry });
  }

  return token;
}

/**
 * Gọi Casso PayKit Lookup với một cặp thông tin xác thực cụ thể.
 */
async function callCassoPaykitWithCredentials({ bin, accountNumber, appId, appSecret, providerLabel, signal }) {
  let token = await getCassoAccessToken(appId, appSecret, signal, false);

  let resp = await fetchWithTimeout(
    "https://openapi.casso.vn/paykit/v1/lookup",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ bin, accountNumber })
    },
    signal
  );

  // Nếu token bị hết hạn sớm phía server -> làm mới 1 lần
  if (resp.status === 401) {
    token = await getCassoAccessToken(appId, appSecret, signal, true);
    resp = await fetchWithTimeout(
      "https://openapi.casso.vn/paykit/v1/lookup",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ bin, accountNumber })
      },
      signal
    );
  }

  if (!resp.ok) {
    return { found: false };
  }

  const json = await resp.json();
  if (json?.code === "00" && json?.data?.accountName) {
    const cleanName = normalizeAccountHolderName(json.data.accountName);
    if (cleanName) {
      return { found: true, accountName: cleanName, provider: providerLabel };
    }
  }

  if (json?.code === "42") {
    return { found: false, definitiveNotFound: true };
  }

  return { found: false };
}

/**
 * Adapter 4: Casso Open Platform PayKit Lookup (ưu tiên Private App Key, fallback Public Starter Key).
 */
async function cassoPaykitAdapter({ bin, accountNumber, config, signal }) {
  const customAppId = (config.cassoAppId || "").trim();
  const customAppSecret = (config.cassoAppSecret || "").trim();

  // 1. Thử Private App Key của người dùng nếu đã cấu hình
  if (customAppId && customAppSecret) {
    try {
      const customRes = await callCassoPaykitWithCredentials({
        bin,
        accountNumber,
        appId: customAppId,
        appSecret: customAppSecret,
        providerLabel: "casso-private",
        signal
      });
      if (customRes.found || customRes.definitiveNotFound) {
        return customRes;
      }
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }

  // 2. Fallback sang Public Starter Key mặc định để extension hoạt động ngay lập tức
  return await callCassoPaykitWithCredentials({
    bin,
    accountNumber,
    appId: CASSO_PUBLIC_STARTER.id,
    appSecret: CASSO_PUBLIC_STARTER.key,
    providerLabel: "casso-starter",
    signal
  });
}

/**
 * Hàm điều phối chính: tra cứu tên chủ tài khoản qua chuỗi Adapter + Fallback.
 * Đảm bảo không bao giờ ném lỗi chưa bắt; trả về đúng "Không khả dụng" nếu thất bại.
 * @param {string} bin
 * @param {string} accountNumber
 * @param {string} [bankCode]
 * @param {AbortSignal} [signal]
 */
async function lookupAccountName(bin, accountNumber, bankCode = "", signal) {
  const cleanBin = String(bin || "").trim();
  const cleanAccount = String(accountNumber || "").replace(/\D/g, "");

  if (!/^\d{6}$/.test(cleanBin) || !/^\d{6,19}$/.test(cleanAccount)) {
    return { ok: false, accountName: UNAVAILABLE_TEXT, reason: "INVALID_INPUT" };
  }

  const config = await getLookupConfig();
  if (!config.enableAutoLookup) {
    return { ok: false, accountName: UNAVAILABLE_TEXT, reason: "DISABLED_BY_USER" };
  }

  // Kiểm tra cache kết quả tra cứu gần đây
  const lookupKey = `${cleanBin}:${cleanAccount}`;
  const cachedHit = accountLookupCache.get(lookupKey);
  if (cachedHit && Date.now() - cachedHit.timestamp < LOOKUP_CACHE_TTL_MS) {
    return {
      ok: true,
      accountName: cachedHit.accountName,
      provider: `${cachedHit.provider}-cache`
    };
  }

  const adapters = [
    customProxyAdapter,
    vietqrLegacyAdapter,
    bankLookupNetAdapter,
    cassoPaykitAdapter
  ];

  for (const adapter of adapters) {
    if (signal?.aborted) {
      return { ok: false, aborted: true, accountName: UNAVAILABLE_TEXT };
    }

    try {
      const result = await adapter({
        bin: cleanBin,
        bankCode,
        accountNumber: cleanAccount,
        config,
        signal
      });

      if (result?.skipped) {
        continue;
      }

      if (result?.found && result.accountName) {
        if (accountLookupCache.size >= 100) {
          const oldestKey = accountLookupCache.keys().next().value;
          accountLookupCache.delete(oldestKey);
        }
        accountLookupCache.set(lookupKey, {
          accountName: result.accountName,
          provider: result.provider || "unknown",
          timestamp: Date.now()
        });

        return {
          ok: true,
          accountName: result.accountName,
          provider: result.provider
        };
      }

      if (result?.definitiveNotFound) {
        return {
          ok: false,
          accountName: UNAVAILABLE_TEXT,
          reason: "NOT_FOUND"
        };
      }
    } catch (err) {
      if (signal?.aborted || err?.name === "AbortError") {
        return { ok: false, aborted: true, accountName: UNAVAILABLE_TEXT };
      }
      // Bắt lỗi gọn gàng và chuyển sang adapter dự phòng tiếp theo
      console.warn(`[QuickQR Lookup] Adapter ${adapter.name} failed:`, err?.message || err);
    }
  }

  return {
    ok: false,
    accountName: UNAVAILABLE_TEXT,
    reason: "ALL_PROVIDERS_FAILED"
  };
}

// Khởi tạo cache danh sách ngân hàng ngay khi cài đặt / cập nhật extension
chrome.runtime.onInstalled.addListener(() => {
  getVietQRBanks(false).catch(() => {});
});

// Lắng nghe message từ Popup / Options
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== "string") {
    return false;
  }

  if (message.type === "GET_BANKS") {
    getVietQRBanks(Boolean(message.forceRefresh))
      .then((res) => sendResponse(res))
      .catch(() => sendResponse({ ok: false, banks: [] }));
    return true;
  }

  if (message.type === "ABORT_LOOKUP") {
    const scope = message.scopeKey || "default";
    const existing = activeLookupControllers.get(scope);
    if (existing) {
      existing.controller.abort();
      activeLookupControllers.delete(scope);
    }
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === "LOOKUP_ACCOUNT_NAME") {
    const scope = message.scopeKey || "default";
    const requestId = message.requestId ?? Date.now();

    // Hủy request trước đó của cùng một vùng UI nếu đang chạy
    const previous = activeLookupControllers.get(scope);
    if (previous) {
      previous.controller.abort();
    }

    const controller = new AbortController();
    activeLookupControllers.set(scope, { controller, requestId });

    lookupAccountName(
      message.bin,
      message.accountNumber,
      message.bankCode || "",
      controller.signal
    )
      .then((res) => {
        const current = activeLookupControllers.get(scope);
        if (current && current.requestId === requestId) {
          activeLookupControllers.delete(scope);
        }
        sendResponse({ ...res, requestId });
      })
      .catch(() => {
        sendResponse({
          ok: false,
          accountName: UNAVAILABLE_TEXT,
          requestId
        });
      });

    return true;
  }

  return false;
});
