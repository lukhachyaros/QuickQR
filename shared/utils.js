/**
 * Các hàm tiện ích dùng chung cho Popup và Options:
 * - Định dạng tiền tệ, bỏ dấu tiếng Việt, tạo URL VietQR, vẽ Canvas PNG
 * - Giao tiếp Background Service Worker để tự động tra cứu tên chủ tài khoản ngân hàng
 */

const UNAVAILABLE_ACCOUNT_TEXT = "Không khả dụng";

const DEFAULT_SETTINGS = {
  accounts: [],
  defaultAccountId: "",
  defaultContent: "",
  qrTemplate: "compact2",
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
};

/**
 * Bỏ dấu tiếng Việt, loại bỏ ký tự đặc biệt và giới hạn tối đa 50 ký tự
 * để tương thích chuẩn VietQR / NAPAS 247.
 * @param {string} str
 * @param {number} maxLength
 * @returns {string}
 */
function sanitizeTransferContent(str, maxLength = 50) {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9\s\-_.]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Chuẩn hóa tên chủ tài khoản thành chữ IN HOA không dấu.
 * @param {string} str
 * @returns {string}
 */
function sanitizeAccountName(str) {
  if (!str || str === UNAVAILABLE_ACCOUNT_TEXT) return "";
  return str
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
 * Định dạng số nguyên thành chuỗi có dấu chấm ngăn cách hàng nghìn (VD: 100000 -> "100.000").
 * @param {number|string} value
 * @returns {string}
 */
function formatVND(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return Number(digits).toLocaleString("vi-VN");
}

/**
 * Chuyển chuỗi tiền tệ về số nguyên (VD: "100.000" -> 100000).
 * @param {string|number} value
 * @returns {number}
 */
function parseVND(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

/**
 * Tạo URL ảnh VietQR từ thông tin tài khoản và giao dịch.
 */
function buildVietQRUrl({
  bankId,
  accountNo,
  accountName = "",
  amount = 0,
  content = "",
  template = "compact2"
}) {
  const safeTemplate = template || "compact2";
  const base = `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-${encodeURIComponent(safeTemplate)}.png`;

  const query = new URLSearchParams();
  if (amount > 0) {
    query.set("amount", String(amount));
  }
  const cleanContent = sanitizeTransferContent(content, 50);
  if (cleanContent) {
    query.set("addInfo", cleanContent);
  }
  const validName = sanitizeAccountName(accountName);
  if (validName) {
    query.set("accountName", validName);
  }

  const qs = query.toString();
  return qs ? `${base}?${qs}` : base;
}

/**
 * Vẽ thẻ QR đẹp bằng Canvas (nền trắng, bo góc, gồm QR + tên ngân hàng + STK + chủ TK + số tiền + nội dung).
 * Trả về PNG Blob để copy vào clipboard hoặc tải xuống.
 */
async function renderQRCardToBlob({
  qrUrl,
  bankName,
  accountNo,
  accountName,
  amount = 0,
  content = ""
}) {
  const response = await fetch(qrUrl);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const qrBlob = await response.blob();
  const objectUrl = URL.createObjectURL(qrBlob);

  const qrImg = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không giải mã được ảnh QR"));
    img.src = objectUrl;
  });

  const width = 460;
  const padding = 28;
  const maxQrWidth = 300;
  const aspect = qrImg.naturalHeight / qrImg.naturalWidth || 1;
  const qrDrawWidth = maxQrWidth;
  const qrDrawHeight = Math.round(maxQrWidth * aspect);

  const cleanContent = sanitizeTransferContent(content, 50);
  const validOwnerName = sanitizeAccountName(accountName);
  const lines = [
    { label: bankName, style: "bold-title" },
    { label: `STK: ${accountNo}`, style: "bold-stk" },
    { label: validOwnerName, style: "normal" }
  ];
  if (amount > 0) {
    lines.push({ label: `Số tiền: ${formatVND(amount)} đ`, style: "amount" });
  }
  if (cleanContent) {
    lines.push({ label: `Nội dung: ${cleanContent}`, style: "content" });
  }

  const filteredLines = lines.filter((item) => item.label);
  const textBlockHeight = filteredLines.length * 28 + 20;
  const height = padding + qrDrawHeight + 20 + textBlockHeight + padding;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, width, height);
  drawRoundedRect(ctx, 0, 0, width, height, 24, "#ffffff");

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.stroke();

  const qrX = (width - qrDrawWidth) / 2;
  const qrY = padding;
  ctx.drawImage(qrImg, qrX, qrY, qrDrawWidth, qrDrawHeight);
  URL.revokeObjectURL(objectUrl);

  ctx.beginPath();
  ctx.moveTo(padding, qrY + qrDrawHeight + 12);
  ctx.lineTo(width - padding, qrY + qrDrawHeight + 12);
  ctx.strokeStyle = "#f1f5f9";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = "center";
  let currentY = qrY + qrDrawHeight + 42;

  for (const item of filteredLines) {
    if (item.style === "bold-title") {
      ctx.font = "700 18px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = "#0f172a";
    } else if (item.style === "bold-stk") {
      ctx.font = "700 17px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillStyle = "#1d4ed8";
    } else if (item.style === "amount") {
      ctx.font = "700 17px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = "#059669";
    } else if (item.style === "content") {
      ctx.font = "500 14px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = "#475569";
    } else {
      ctx.font = "600 15px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = "#334155";
    }

    ctx.fillText(item.label, width / 2, currentY, width - padding * 2);
    currentY += 28;
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Không thể xuất ảnh PNG từ canvas"));
    }, "image/png");
  });
}

function drawRoundedRect(ctx, x, y, width, height, radius, fillStyle) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

async function copyImageBlobToClipboard(pngBlob) {
  try {
    if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
      return false;
    }
    await navigator.clipboard.write([
      new ClipboardItem({ "image/png": pngBlob })
    ]);
    return true;
  } catch (err) {
    console.warn("Clipboard image write failed:", err);
    return false;
  }
}

async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) {
    console.warn("navigator.clipboard.writeText failed:", err);
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (_e) {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

function calculateSplitAmounts(totalAmount, peopleCount, roundUpToThousand = false) {
  if (totalAmount <= 0 || peopleCount <= 0) return [];

  if (roundUpToThousand) {
    const perPerson = Math.ceil(totalAmount / peopleCount / 1000) * 1000;
    return Array.from({ length: peopleCount }, () => perPerson);
  }

  const unit = 100;
  const totalUnits = Math.round(totalAmount / unit);
  const baseUnits = Math.floor(totalUnits / peopleCount);
  const remainderUnits = totalUnits % peopleCount;

  return Array.from({ length: peopleCount }, (_, idx) => {
    const units = baseUnits + (idx < remainderUnits ? 1 : 0);
    return units * unit;
  });
}

function loadSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
      resolve({
        accounts: Array.isArray(items.accounts) ? items.accounts : [],
        defaultAccountId: items.defaultAccountId || "",
        defaultContent: items.defaultContent || "",
        qrTemplate: items.qrTemplate || "compact2",
        enableAutoLookup: items.enableAutoLookup !== false,
        lookupConfig: {
          ...DEFAULT_SETTINGS.lookupConfig,
          ...(items.lookupConfig || {})
        }
      });
    });
  });
}

function saveSettings(data) {
  return new Promise((resolve, reject) => {
    chrome.storage.sync.set(data, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve();
      }
    });
  });
}

// ============================================================================
// CLIENT GIAO TIẾP SERVICE WORKER ĐỂ TRA CỨU TÊN CHỦ TÀI KHOẢN NGÂN HÀNG
// ============================================================================

/**
 * Gửi yêu cầu hủy request tra cứu đang chạy tại Service Worker cho scopeKey tương ứng.
 * @param {string} scopeKey
 */
function abortAccountLookup(scopeKey = "default") {
  try {
    if (chrome?.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ type: "ABORT_LOOKUP", scopeKey }, () => {
        void chrome.runtime.lastError;
      });
    }
  } catch (_e) {
    // Bỏ qua lỗi nếu worker chưa sẵn sàng
  }
}

/**
 * Gọi tra cứu tên tài khoản qua Background Service Worker.
 * Không bao giờ ném lỗi uncaught; luôn trả về object an toàn.
 */
function requestAccountLookup({ scopeKey = "default", requestId, bin, bankCode = "", accountNumber }) {
  return new Promise((resolve) => {
    try {
      if (!chrome?.runtime?.sendMessage) {
        resolve({ ok: false, accountName: UNAVAILABLE_ACCOUNT_TEXT, requestId });
        return;
      }
      chrome.runtime.sendMessage(
        {
          type: "LOOKUP_ACCOUNT_NAME",
          scopeKey,
          requestId,
          bin,
          bankCode,
          accountNumber
        },
        (response) => {
          if (chrome.runtime.lastError || !response) {
            resolve({ ok: false, accountName: UNAVAILABLE_ACCOUNT_TEXT, requestId });
            return;
          }
          resolve(response);
        }
      );
    } catch (_e) {
      resolve({ ok: false, accountName: UNAVAILABLE_ACCOUNT_TEXT, requestId });
    }
  });
}

/**
 * Bộ điều khiển tự động tra cứu tên chủ tài khoản gắn với ô nhập STK và dropdown ngân hàng:
 * - Debounce 600ms khi gõ, hoặc kích hoạt ngay khi blur / nhấn Enter
 * - Tự động hủy request cũ khi người dùng gõ tiếp hoặc đổi ngân hàng
 * - Hiển thị Loading rõ ràng, trả về Tên chủ TK viết hoa không dấu hoặc "Không khả dụng"
 */
function bindAccountLookupController({
  scopeKey,
  getSelectedBank,
  accountInput,
  statusTextEl,
  statusBadgeEl,
  copyNameBtn,
  onResult,
  debounceMs = 600
}) {
  let debounceTimer = null;
  let seq = 0;
  let lastCompletedSignature = "";
  let currentStatus = "idle";
  let currentAccountName = "";

  function updateUI(status, text) {
    currentStatus = status;
    currentAccountName = status === "found" ? text : status === "unavailable" ? UNAVAILABLE_ACCOUNT_TEXT : "";

    statusTextEl.className = "lookup-result-value";
    statusTextEl.textContent = "";
    if (status === "loading") {
      statusTextEl.classList.add("is-loading");
      const spinner = document.createElement("span");
      spinner.className = "lookup-spinner";
      const label = document.createElement("span");
      label.textContent = "Đang kiểm tra tên chủ tài khoản...";
      statusTextEl.appendChild(spinner);
      statusTextEl.appendChild(label);
    } else if (status === "found") {
      statusTextEl.classList.add("is-found");
      statusTextEl.textContent = text;
    } else if (status === "unavailable") {
      statusTextEl.classList.add("is-unavailable");
      statusTextEl.textContent = UNAVAILABLE_ACCOUNT_TEXT;
    } else {
      statusTextEl.classList.add("is-idle");
      statusTextEl.textContent = text || "Nhập số tài khoản (từ 6 chữ số) để tự động tra cứu";
    }

    if (statusBadgeEl) {
      statusBadgeEl.className = "lookup-badge";
      if (status === "found") {
        statusBadgeEl.textContent = "Đã xác thực";
        statusBadgeEl.classList.add("badge-ok");
      } else if (status === "unavailable") {
        statusBadgeEl.textContent = "Không khả dụng";
        statusBadgeEl.classList.add("badge-warn");
      } else if (status === "loading") {
        statusBadgeEl.textContent = "Đang tra cứu";
        statusBadgeEl.classList.add("badge-loading");
      } else {
        statusBadgeEl.textContent = "";
        statusBadgeEl.classList.add("hidden");
      }
    }

    if (copyNameBtn) {
      if (status === "found" && text) {
        copyNameBtn.classList.remove("hidden");
      } else {
        copyNameBtn.classList.add("hidden");
      }
    }

    if (typeof onResult === "function") {
      onResult({
        status,
        accountName: status === "found" ? text : status === "unavailable" ? UNAVAILABLE_ACCOUNT_TEXT : ""
      });
    }
  }

  async function executeLookup(force = false) {
    clearTimeout(debounceTimer);
    const bank = getSelectedBank();
    const accountNumber = accountInput.value.replace(/\D/g, "");

    if (!bank || !bank.bin || accountNumber.length < 6) {
      lastCompletedSignature = "";
      abortAccountLookup(scopeKey);
      updateUI("idle");
      return { status: "idle", accountName: "" };
    }

    const signature = `${bank.bin}:${accountNumber}`;
    if (!force && signature === lastCompletedSignature && (currentStatus === "found" || currentStatus === "unavailable")) {
      return { status: currentStatus, accountName: currentAccountName };
    }

    const requestId = ++seq;
    updateUI("loading");

    const res = await requestAccountLookup({
      scopeKey,
      requestId,
      bin: bank.bin,
      bankCode: bank.code || bank.id || "",
      accountNumber
    });

    // Bỏ qua kết quả cũ nếu người dùng đã gõ tiếp hoặc đổi ngân hàng
    if (requestId !== seq || res?.aborted) {
      return { status: "aborted", accountName: "" };
    }

    lastCompletedSignature = signature;

    if (res?.ok && res.accountName && res.accountName !== UNAVAILABLE_ACCOUNT_TEXT) {
      updateUI("found", res.accountName);
      return { status: "found", accountName: res.accountName };
    } else {
      updateUI("unavailable", UNAVAILABLE_ACCOUNT_TEXT);
      return { status: "unavailable", accountName: UNAVAILABLE_ACCOUNT_TEXT };
    }
  }

  function scheduleLookup() {
    clearTimeout(debounceTimer);
    const bank = getSelectedBank();
    const digits = accountInput.value.replace(/\D/g, "").slice(0, 19);
    if (accountInput.value !== digits) {
      accountInput.value = digits;
    }

    // Hủy ngay request cũ nếu đang bay trên mạng
    seq++;
    lastCompletedSignature = "";
    abortAccountLookup(scopeKey);

    if (!bank || digits.length < 6) {
      updateUI("idle");
      return;
    }

    updateUI("loading");
    debounceTimer = setTimeout(() => {
      executeLookup(true);
    }, debounceMs);
  }

  accountInput.addEventListener("input", scheduleLookup);

  accountInput.addEventListener("blur", () => {
    const digits = accountInput.value.replace(/\D/g, "");
    if (digits.length >= 6 && currentStatus !== "found" && currentStatus !== "unavailable") {
      executeLookup(true);
    }
  });

  accountInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const digits = accountInput.value.replace(/\D/g, "");
      if (digits.length >= 6) {
        e.preventDefault();
        executeLookup(true);
      }
    }
  });

  return {
    onBankChanged: () => {
      lastCompletedSignature = "";
      const digits = accountInput.value.replace(/\D/g, "");
      if (digits.length >= 6) {
        executeLookup(true);
      } else {
        abortAccountLookup(scopeKey);
        updateUI("idle");
      }
    },
    triggerImmediate: () => executeLookup(true),
    setPresetResult: (name) => {
      clearTimeout(debounceTimer);
      seq++;
      abortAccountLookup(scopeKey);
      const clean = sanitizeAccountName(name);
      if (clean) {
        const bank = getSelectedBank();
        const digits = accountInput.value.replace(/\D/g, "");
        lastCompletedSignature = bank && digits ? `${bank.bin}:${digits}` : "";
        updateUI("found", clean);
      } else {
        lastCompletedSignature = "";
        updateUI("idle");
      }
    },
    reset: () => {
      clearTimeout(debounceTimer);
      seq++;
      lastCompletedSignature = "";
      abortAccountLookup(scopeKey);
      updateUI("idle");
    },
    getState: () => ({
      status: currentStatus,
      accountName: currentAccountName
    })
  };
}
