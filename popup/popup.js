/**
 * Logic xử lý chính cho Popup QuickQR Bank:
 * - Tab 1: Tạo QR nhanh với debounce 300ms, copy ảnh Canvas PNG, tải ảnh, copy text
 * - Tab 2: Chia tiền nhóm, xử lý số dư, làm tròn lên 1.000đ, tạo QR riêng từng người
 */

document.addEventListener("DOMContentLoaded", async () => {
  const emptyState = document.getElementById("emptyState");
  const mainContent = document.getElementById("mainContent");
  const openSettingsBtn = document.getElementById("openSettingsBtn");
  const goToSettingsBtn = document.getElementById("goToSettingsBtn");
  const toastEl = document.getElementById("toast");

  // Phần tử Tab 1
  const accountSelect = document.getElementById("accountSelect");
  const amountInput = document.getElementById("amountInput");
  const contentInput = document.getElementById("contentInput");
  const qrImage = document.getElementById("qrImage");
  const qrLoading = document.getElementById("qrLoading");
  const qrError = document.getElementById("qrError");
  const infoBank = document.getElementById("infoBank");
  const infoStk = document.getElementById("infoStk");
  const infoName = document.getElementById("infoName");
  const infoAmount = document.getElementById("infoAmount");
  const copyQrBtn = document.getElementById("copyQrBtn");
  const downloadQrBtn = document.getElementById("downloadQrBtn");
  const copyTextBtn = document.getElementById("copyTextBtn");

  // Phần tử Tab 2
  const splitTotalInput = document.getElementById("splitTotalInput");
  const splitPeopleInput = document.getElementById("splitPeopleInput");
  const splitContentInput = document.getElementById("splitContentInput");
  const roundUpCheckbox = document.getElementById("roundUpCheckbox");
  const paidByMeCheckbox = document.getElementById("paidByMeCheckbox");
  const splitSummary = document.getElementById("splitSummary");
  const generateSplitBtn = document.getElementById("generateSplitBtn");
  const splitQrList = document.getElementById("splitQrList");

  let settings = await loadSettings();
  let debounceTimer = null;
  let toastTimer = null;
  let currentQrUrl = "";

  const openOptions = () => chrome.runtime.openOptionsPage();
  openSettingsBtn.addEventListener("click", openOptions);
  goToSettingsBtn.addEventListener("click", openOptions);

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add("hidden");
    }, 2000);
  }

  // Chuyển tab
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
    });
  });

  if (!settings.accounts.length) {
    emptyState.classList.remove("hidden");
    return;
  }

  mainContent.classList.remove("hidden");

  // Nạp danh sách tài khoản vào dropdown
  settings.accounts.forEach((acc) => {
    const bank = getBankById(acc.bankId);
    const bankLabel = bank ? bank.shortName : acc.bankId;
    const option = document.createElement("option");
    option.value = acc.id;
    option.textContent = acc.label
      ? `${acc.label} (${bankLabel} - ${acc.accountNo})`
      : `${bankLabel} - ${acc.accountNo}`;
    accountSelect.appendChild(option);
  });

  // Khôi phục tài khoản & số tiền lần dùng gần nhất
  const lastState = await new Promise((resolve) => {
    chrome.storage.local.get({ lastAccountId: "", lastAmount: "" }, resolve);
  });

  const preferredAccId =
    settings.accounts.some((a) => a.id === lastState.lastAccountId)
      ? lastState.lastAccountId
      : settings.accounts.some((a) => a.id === settings.defaultAccountId)
      ? settings.defaultAccountId
      : settings.accounts[0].id;

  accountSelect.value = preferredAccId;
  if (lastState.lastAmount) {
    amountInput.value = formatVND(lastState.lastAmount);
  }
  if (settings.defaultContent) {
    contentInput.value = settings.defaultContent;
  }

  function getSelectedAccount() {
    return settings.accounts.find((a) => a.id === accountSelect.value) || settings.accounts[0];
  }

  function saveLastUsed() {
    chrome.storage.local.set({
      lastAccountId: accountSelect.value,
      lastAmount: parseVND(amountInput.value) || ""
    });
  }

  function renderSingleQR() {
    const acc = getSelectedAccount();
    if (!acc) return;

    const bank = getBankById(acc.bankId);
    const bankName = bank ? bank.shortName : acc.bankId;
    const amount = parseVND(amountInput.value);
    const content = contentInput.value;

    infoBank.textContent = bankName;
    infoStk.textContent = `STK: ${acc.accountNo}`;
    infoName.textContent = acc.accountName;
    infoAmount.textContent = amount > 0 ? `${formatVND(amount)} đ` : "Người gửi tự nhập số tiền";

    currentQrUrl = buildVietQRUrl({
      bankId: acc.bankId,
      accountNo: acc.accountNo,
      accountName: acc.accountName,
      amount,
      content,
      template: settings.qrTemplate
    });

    qrLoading.classList.remove("hidden");
    qrError.classList.add("hidden");
    qrImage.classList.add("hidden");

    qrImage.onload = () => {
      qrLoading.classList.add("hidden");
      qrImage.classList.remove("hidden");
    };

    qrImage.onerror = () => {
      qrLoading.classList.add("hidden");
      qrError.classList.remove("hidden");
    };

    qrImage.src = currentQrUrl;
    saveLastUsed();
  }

  function scheduleSingleQR() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(renderSingleQR, 300);
  }

  // Sự kiện nhập liệu Tab 1
  accountSelect.addEventListener("change", renderSingleQR);
  contentInput.addEventListener("input", scheduleSingleQR);

  amountInput.addEventListener("input", () => {
    const raw = parseVND(amountInput.value);
    amountInput.value = raw > 0 ? formatVND(raw) : "";
    scheduleSingleQR();
  });

  document.querySelectorAll(".quick-amounts .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const val = Number(chip.dataset.amount || 0);
      amountInput.value = val > 0 ? formatVND(val) : "";
      renderSingleQR();
    });
  });

  // Copy ảnh QR đẹp bằng Canvas
  copyQrBtn.addEventListener("click", async () => {
    const acc = getSelectedAccount();
    if (!acc || !currentQrUrl) return;
    const bank = getBankById(acc.bankId);

    copyQrBtn.disabled = true;
    copyQrBtn.textContent = "Đang xử lý...";

    try {
      const blob = await renderQRCardToBlob({
        qrUrl: currentQrUrl,
        bankName: bank ? bank.shortName : acc.bankId,
        accountNo: acc.accountNo,
        accountName: acc.accountName,
        amount: parseVND(amountInput.value),
        content: contentInput.value
      });

      const copied = await copyImageBlobToClipboard(blob);
      if (copied) {
        showToast("Đã copy!");
      } else {
        // Fallback nếu trình duyệt/chính sách chặn ClipboardItem ảnh
        await copyTextToClipboard(buildInfoText(acc, bank));
        showToast("Clipboard ảnh bị chặn, đã copy thông tin CK!");
      }
    } catch (err) {
      console.error("Copy QR error:", err);
      showToast(`Lỗi: ${err?.message || "Không thể tạo ảnh QR"}`);
    } finally {
      copyQrBtn.disabled = false;
      copyQrBtn.textContent = "📋 Copy ảnh QR";
    }
  });

  // Tải ảnh QR PNG
  downloadQrBtn.addEventListener("click", async () => {
    const acc = getSelectedAccount();
    if (!acc || !currentQrUrl) return;
    const bank = getBankById(acc.bankId);

    try {
      const blob = await renderQRCardToBlob({
        qrUrl: currentQrUrl,
        bankName: bank ? bank.shortName : acc.bankId,
        accountNo: acc.accountNo,
        accountName: acc.accountName,
        amount: parseVND(amountInput.value),
        content: contentInput.value
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `QuickQR-${acc.bankId}-${acc.accountNo}.png`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Đã tải ảnh QR!");
    } catch (err) {
      showToast("Không thể tải ảnh QR!");
    }
  });

  function buildInfoText(acc, bank) {
    const amount = parseVND(amountInput.value);
    const cleanContent = sanitizeTransferContent(contentInput.value, 50);
    const lines = [
      `Ngân hàng: ${bank ? bank.shortName : acc.bankId}`,
      `STK: ${acc.accountNo}`,
      `Chủ TK: ${acc.accountName}`
    ];
    if (amount > 0) lines.push(`Số tiền: ${formatVND(amount)} đ`);
    if (cleanContent) lines.push(`Nội dung: ${cleanContent}`);
    return lines.join("\n");
  }

  copyTextBtn.addEventListener("click", async () => {
    const acc = getSelectedAccount();
    if (!acc) return;
    const bank = getBankById(acc.bankId);
    const ok = await copyTextToClipboard(buildInfoText(acc, bank));
    showToast(ok ? "Đã copy thông tin!" : "Không thể copy!");
  });

  // ================= TAB 2: CHIA TIỀN NHANH =================
  function updateSplitSummary() {
    const total = parseVND(splitTotalInput.value);
    const people = Math.max(2, parseInt(splitPeopleInput.value, 10) || 2);
    const roundUp = roundUpCheckbox.checked;
    const paidByMe = paidByMeCheckbox.checked;

    if (total <= 0) {
      splitSummary.classList.add("hidden");
      return [];
    }

    const amounts = calculateSplitAmounts(total, people, roundUp);
    const payers = paidByMe ? amounts.slice(1) : amounts;
    const summaryText = payers
      .map((amt, idx) => `Người ${idx + 1}: <strong>${formatVND(amt)}đ</strong>`)
      .join(" • ");

    splitSummary.innerHTML = paidByMe
      ? `Phần của bạn: <strong>${formatVND(amounts[0])}đ</strong> (đã trừ)<br/>Cần thu (${payers.length} người): ${summaryText}`
      : `Chia ${people} người: ${summaryText}`;
    splitSummary.classList.remove("hidden");

    return payers;
  }

  splitTotalInput.addEventListener("input", () => {
    const raw = parseVND(splitTotalInput.value);
    splitTotalInput.value = raw > 0 ? formatVND(raw) : "";
    updateSplitSummary();
  });

  splitPeopleInput.addEventListener("input", updateSplitSummary);
  roundUpCheckbox.addEventListener("change", updateSplitSummary);
  paidByMeCheckbox.addEventListener("change", updateSplitSummary);

  generateSplitBtn.addEventListener("click", () => {
    const payers = updateSplitSummary();
    if (!payers.length) {
      showToast("Vui lòng nhập tổng tiền hợp lệ!");
      return;
    }

    const acc = getSelectedAccount();
    const bank = getBankById(acc.bankId);
    const bankName = bank ? bank.shortName : acc.bankId;
    const baseNote = sanitizeTransferContent(splitContentInput.value || "chia tien", 35);

    splitQrList.innerHTML = "";

    payers.forEach((amount, idx) => {
      const personLabel = `Nguoi ${idx + 1}`;
      const note = sanitizeTransferContent(`${personLabel} ${baseNote}`, 50);
      const qrUrl = buildVietQRUrl({
        bankId: acc.bankId,
        accountNo: acc.accountNo,
        accountName: acc.accountName,
        amount,
        content: note,
        template: settings.qrTemplate
      });

      const item = document.createElement("div");
      item.className = "split-item";
      item.innerHTML = `
        <img src="${qrUrl}" alt="QR ${personLabel}" />
        <div class="split-item-meta">
          <div class="split-item-title">Người ${idx + 1}</div>
          <div class="split-item-amount">${formatVND(amount)} đ</div>
          <div class="split-item-content" title="${note}">${note}</div>
        </div>
        <button type="button" class="btn btn-secondary split-copy-btn">Copy QR</button>
      `;

      const copyBtn = item.querySelector(".split-copy-btn");
      copyBtn.addEventListener("click", async () => {
        copyBtn.disabled = true;
        try {
          const blob = await renderQRCardToBlob({
            qrUrl,
            bankName,
            accountNo: acc.accountNo,
            accountName: acc.accountName,
            amount,
            content: note
          });
          const ok = await copyImageBlobToClipboard(blob);
          showToast(ok ? `Đã copy QR Người ${idx + 1}!` : "Clipboard ảnh bị chặn!");
        } catch (err) {
          showToast("Lỗi tải QR!");
        } finally {
          copyBtn.disabled = false;
        }
      });

      splitQrList.appendChild(item);
    });
  });

  // Khởi tạo QR lần đầu
  renderSingleQR();
});
