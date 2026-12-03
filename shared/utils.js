/**
 * Các hàm tiện ích dùng chung cho Popup và Options.
 */

const DEFAULT_SETTINGS = {
  accounts: [],
  defaultAccountId: "",
  defaultContent: "",
  qrTemplate: "compact2"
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
 * @param {object} params
 * @param {string} params.bankId
 * @param {string} params.accountNo
 * @param {string} [params.accountName]
 * @param {number} [params.amount]
 * @param {string} [params.content]
 * @param {string} [params.template]
 * @returns {string}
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
  if (accountName) {
    query.set("accountName", accountName.trim());
  }

  const qs = query.toString();
  return qs ? `${base}?${qs}` : base;
}

/**
 * Vẽ thẻ QR đẹp bằng Canvas (nền trắng, bo góc, gồm QR + tên ngân hàng + STK + chủ TK + số tiền + nội dung).
 * Trả về PNG Blob để copy vào clipboard hoặc tải xuống.
 * @param {object} data
 * @param {string} data.qrUrl
 * @param {string} data.bankName
 * @param {string} data.accountNo
 * @param {string} data.accountName
 * @param {number} [data.amount]
 * @param {string} [data.content]
 * @returns {Promise<Blob>}
 */
async function renderQRCardToBlob({
  qrUrl,
  bankName,
  accountNo,
  accountName,
  amount = 0,
  content = ""
}) {
  // Fetch ảnh QR dạng blob (extension đã có host_permissions cho img.vietqr.io)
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

  // Chuẩn bị các dòng thông tin hiển thị bên dưới mã QR
  const cleanContent = sanitizeTransferContent(content, 50);
  const lines = [
    { label: bankName, style: "bold-title" },
    { label: `STK: ${accountNo}`, style: "bold-stk" },
    { label: accountName ? accountName.toUpperCase() : "", style: "normal" }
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

  // Nền ngoài trong suốt, vẽ khung trắng bo góc ở giữa
  ctx.clearRect(0, 0, width, height);
  drawRoundedRect(ctx, 0, 0, width, height, 24, "#ffffff");

  // Viền nhẹ giúp ảnh nổi bật khi dán vào nền trắng
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Vẽ ảnh QR căn giữa giữ đúng tỷ lệ
  const qrX = (width - qrDrawWidth) / 2;
  const qrY = padding;
  ctx.drawImage(qrImg, qrX, qrY, qrDrawWidth, qrDrawHeight);
  URL.revokeObjectURL(objectUrl);

  // Đường kẻ phân cách nhẹ
  ctx.beginPath();
  ctx.moveTo(padding, qrY + qrDrawHeight + 12);
  ctx.lineTo(width - padding, qrY + qrDrawHeight + 12);
  ctx.strokeStyle = "#f1f5f9";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Vẽ thông tin tài khoản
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

/**
 * Vẽ hình chữ nhật bo góc trên Canvas.
 */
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

/**
 * Copy PNG Blob vào clipboard; nếu bị chặn thì trả về false để caller xử lý fallback.
 * @param {Blob} pngBlob
 * @returns {Promise<boolean>}
 */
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

/**
 * Copy văn bản vào clipboard (có fallback execCommand cho môi trường hạn chế).
 * @param {string} text
 * @returns {Promise<boolean>}
 */
async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) {
    console.warn("navigator.clipboard.writeText failed:", err);
  }

  // Fallback bằng textarea ẩn
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (e) {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

/**
 * Chia tiền đều cho N người, xử lý số dư (VD: 100.000 / 3 -> 33.400, 33.300, 33.300)
 * và tùy chọn làm tròn lên 1.000đ.
 * @param {number} totalAmount
 * @param {number} peopleCount
 * @param {boolean} roundUpToThousand
 * @returns {number[]} Mảng số tiền từng người
 */
function calculateSplitAmounts(totalAmount, peopleCount, roundUpToThousand = false) {
  if (totalAmount <= 0 || peopleCount <= 0) return [];

  if (roundUpToThousand) {
    const perPerson = Math.ceil(totalAmount / peopleCount / 1000) * 1000;
    return Array.from({ length: peopleCount }, () => perPerson);
  }

  // Chia theo đơn vị 100đ để số tiền đẹp và chính xác tổng
  const unit = 100;
  const totalUnits = Math.round(totalAmount / unit);
  const baseUnits = Math.floor(totalUnits / peopleCount);
  const remainderUnits = totalUnits % peopleCount;

  return Array.from({ length: peopleCount }, (_, idx) => {
    const units = baseUnits + (idx < remainderUnits ? 1 : 0);
    return units * unit;
  });
}

/**
 * Đọc cài đặt từ chrome.storage.sync.
 * @returns {Promise<typeof DEFAULT_SETTINGS>}
 */
function loadSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
      resolve({
        accounts: Array.isArray(items.accounts) ? items.accounts : [],
        defaultAccountId: items.defaultAccountId || "",
        defaultContent: items.defaultContent || "",
        qrTemplate: items.qrTemplate || "compact2"
      });
    });
  });
}

/**
 * Lưu cài đặt vào chrome.storage.sync.
 * @param {Partial<typeof DEFAULT_SETTINGS>} data
 * @returns {Promise<void>}
 */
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
