/**
 * Logic xử lý chính cho Popup QuickQR Bank:
 * - Tab 1 (Tạo QR): Tạo QR tức thì với debounce 300ms, copy ảnh Canvas PNG, tải ảnh, copy text
 * - Tab 2 (Tra cứu STK): Chọn ngân hàng (có tìm kiếm nhanh) + nhập STK -> tự động tra cứu Tên chủ TK
 * - Tab 3 (Chia tiền): Chia tiền nhóm, xử lý số dư, làm tròn lên 1.000đ, tạo QR riêng từng người
 */

document.addEventListener("DOMContentLoaded", async () => {
  const emptyState = document.getElementById("emptyState");
  const singleQrWorkspace = document.getElementById("singleQrWorkspace");
  const openSettingsBtn = document.getElementById("openSettingsBtn");
  const goToSettingsBtn = document.getElementById("goToSettingsBtn");
  const goToLookupTabBtn = document.getElementById("goToLookupTabBtn");
  const toastEl = document.getElementById("toast");

  // Phần tử Tab 1: Tạo QR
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

  // Phần tử Tab 2: Tra cứu STK
  const lookupBankPickerEl = document.getElementById("lookupBankPicker");
  const lookupAccountInput = document.getElementById("lookupAccountInput");
  const lookupStatusText = document.getElementById("lookupStatusText");
  const lookupBadge = document.getElementById("lookupBadge");
  const copyOwnerNameBtn = document.getElementById("copyOwnerNameBtn");
  const useForQrBtn = document.getElementById("useForQrBtn");
  const quickSaveAccBtn = document.getElementById("quickSaveAccBtn");

  // Phần tử Tab 3: Chia tiền
  const splitTotalInput = document.getElementById("splitTotalInput");
  const splitPeopleInput = document.getElementById("splitPeopleInput");
  const splitContentInput = document.getElementById("splitContentInput");
  const roundUpCheckbox = document.getElementById("roundUpCheckbox");
  const paidByMeCheckbox = document.getElementById("paidByMeCheckbox");
  const splitSummary = document.getElementById("splitSummary");
  const generateSplitBtn = document.getElementById("generateSplitBtn");
  const splitQrList = document.getElementById("splitQrList");

  let settings = await loadSettings();
  let tempLookupAccount = null; // Tài khoản tạm khi người dùng bấm "Tạo mã QR cho STK này"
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

  function activateTab(tabId) {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const active = b.dataset.tab === tabId;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === tabId);
    });
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => activateTab(btn.dataset.tab));
  });

  goToLookupTabBtn.addEventListener("click", () => {
    activateTab("lookupTab");
    lookupAccountInput.focus();
  });

  // Đồng bộ danh sách ngân hàng đầy đủ từ VietQR API (cache 24h)
  const lastState = await new Promise((resolve) => {
    chrome.storage.local.get(
      { lastAccountId: "", lastAmount: "", lastLookupBank: "VCB" },
      resolve
    );
  });

  const lookupBankDropdown = createSearchableBankDropdown(lookupBankPickerEl, {
    initialValue: lastState.lastLookupBank || "VCB",
    onChange: (bank) => {
      chrome.storage.local.set({ lastLookupBank: bank.code });
      lookupController.onBankChanged();
      syncLookupButtons();
    }
  });

  initBanksList(false).then(() => {
    lookupBankDropdown.refreshList();
    populateAccountSelect();
    if (getAllAvailableAccounts().length > 0) {
      renderSingleQR();
    }
  });

  function syncLookupButtons() {
    const digits = lookupAccountInput.value.replace(/\D/g, "");
    const state = lookupController.getState();
    const validDigits = digits.length >= 6 && state.status !== "loading";
    useForQrBtn.disabled = !validDigits;
    quickSaveAccBtn.disabled = !validDigits;
  }

  const lookupController = bindAccountLookupController({
    scopeKey: "popup-lookup",
    getSelectedBank: () => lookupBankDropdown.getBank(),
    accountInput: lookupAccountInput,
    statusTextEl: lookupStatusText,
    statusBadgeEl: lookupBadge,
    copyNameBtn: copyOwnerNameBtn,
    debounceMs: 600,
    onResult: () => {
      syncLookupButtons();
    }
  });

  lookupAccountInput.addEventListener("input", syncLookupButtons);

  copyOwnerNameBtn.addEventListener("click", async () => {
    const { status, accountName } = lookupController.getState();
    if (status === "found" && accountName) {
      const ok = await copyTextToClipboard(accountName);
      showToast(ok ? "Đã copy tên chủ TK!" : "Không thể copy!");
    }
  });

  function getAllAvailableAccounts() {
    const list = [...settings.accounts];
    if (tempLookupAccount) {
      list.unshift(tempLookupAccount);
    }
    return list;
  }

  function populateAccountSelect(selectedId) {
    const allAccounts = getAllAvailableAccounts();
    accountSelect.innerHTML = "";

    if (!allAccounts.length) {
      emptyState.classList.remove("hidden");
      singleQrWorkspace.classList.add("hidden");
      return;
    }

    emptyState.classList.add("hidden");
    singleQrWorkspace.classList.remove("hidden");

    allAccounts.forEach((acc) => {
      const bank = getBankById(acc.bankId);
      const bankLabel = bank ? bank.shortName : acc.bankId;
      const option = document.createElement("option");
      option.value = acc.id;
      option.textContent = acc.label
        ? `${acc.label} (${bankLabel} - ${acc.accountNo})`
        : `${bankLabel} - ${acc.accountNo}`;
      accountSelect.appendChild(option);
    });

    const targetId =
      selectedId && allAccounts.some((a) => a.id === selectedId)
        ? selectedId
        : allAccounts.some((a) => a.id === lastState.lastAccountId)
        ? lastState.lastAccountId
        : allAccounts.some((a) => a.id === settings.defaultAccountId)
        ? settings.defaultAccountId
        : allAccounts[0].id;

    accountSelect.value = targetId;
  }

  // Nút "Tạo mã QR cho STK này" từ Tab Tra cứu
  useForQrBtn.addEventListener("click", () => {
    const bank = lookupBankDropdown.getBank();
    const accountNo = lookupAccountInput.value.replace(/\D/g, "");
    if (!bank || accountNo.length < 6) return;

    const { status, accountName } = lookupController.getState();
    tempLookupAccount = {
      id: "temp_lookup_acc",
      bankId: bank.code,
      bankBin: bank.bin,
      accountNo,
      accountName: status === "found" ? accountName : "",
      label: "Tạm thời"
    };

    populateAccountSelect("temp_lookup_acc");
    activateTab("singleTab");
    renderSingleQR();
  });

  // Nút "Lưu vào tài khoản của tôi" ngay từ Tab Tra cứu
  quickSaveAccBtn.addEventListener("click", async () => {
    const bank = lookupBankDropdown.getBank();
    const accountNo = lookupAccountInput.value.replace(/\D/g, "");
    if (!bank || accountNo.length < 6) return;

    const { status, accountName } = lookupController.getState();
    const resolvedName = status === "found" ? accountName : "";

    const existing = settings.accounts.find(
      (a) => (a.bankId === bank.code || a.bankBin === bank.bin) && a.accountNo === accountNo
    );

    let savedId = "";
    if (existing) {
      existing.accountName = resolvedName || existing.accountName;
      savedId = existing.id;
    } else {
      const newAcc = {
        id: `acc_${Date.now()}`,
        bankId: bank.code,
        bankBin: bank.bin,
        accountNo,
        accountName: resolvedName,
        label: ""
      };
      settings.accounts.push(newAcc);
      if (!settings.defaultAccountId) {
        settings.defaultAccountId = newAcc.id;
      }
      savedId = newAcc.id;
    }

    tempLookupAccount = null;
    await saveSettings({
      accounts: settings.accounts,
      defaultAccountId: settings.defaultAccountId
    });

    populateAccountSelect(savedId);
    showToast("Đã lưu vào danh sách tài khoản!");
  });

  if (lastState.lastAmount) {
    amountInput.value = formatVND(lastState.lastAmount);
  }
  if (settings.defaultContent) {
    contentInput.value = settings.defaultContent;
  }

  populateAccountSelect();

  // Nếu chưa có tài khoản nào được lưu, mở sẵn tab Tra cứu STK để dùng ngay
  if (!settings.accounts.length) {
    activateTab("lookupTab");
  }

  function getSelectedAccount() {
    const all = getAllAvailableAccounts();
    return all.find((a) => a.id === accountSelect.value) || all[0] || null;
  }

  function saveLastUsed() {
    if (accountSelect.value && accountSelect.value !== "temp_lookup_acc") {
      chrome.storage.local.set({
        lastAccountId: accountSelect.value,
        lastAmount: parseVND(amountInput.value) || ""
      });
    }
  }

  function renderSingleQR() {
    const acc = getSelectedAccount();
    if (!acc) return;

    const bank = getBankById(acc.bankId) || getBankById(acc.bankBin);
    const bankName = bank ? bank.shortName : acc.bankId;
    const amount = parseVND(amountInput.value);
    const content = contentInput.value;

    infoBank.textContent = bankName;
    infoStk.textContent = `STK: ${acc.accountNo}`;
    infoName.textContent = sanitizeAccountName(acc.accountName) || UNAVAILABLE_ACCOUNT_TEXT;
    infoAmount.textContent = amount > 0 ? `${formatVND(amount)} đ` : "Người gửi tự nhập số tiền";

    currentQrUrl = buildVietQRUrl({
      bankId: bank ? bank.code : acc.bankId,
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

  copyQrBtn.addEventListener("click", async () => {
    const acc = getSelectedAccount();
    if (!acc || !currentQrUrl) return;
    const bank = getBankById(acc.bankId) || getBankById(acc.bankBin);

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

  downloadQrBtn.addEventListener("click", async () => {
    const acc = getSelectedAccount();
    if (!acc || !currentQrUrl) return;
    const bank = getBankById(acc.bankId) || getBankById(acc.bankBin);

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
    } catch (_err) {
      showToast("Không thể tải ảnh QR!");
    }
  });

  function buildInfoText(acc, bank) {
    const amount = parseVND(amountInput.value);
    const cleanContent = sanitizeTransferContent(contentInput.value, 50);
    const validOwner = sanitizeAccountName(acc.accountName);
    const lines = [
      `Ngân hàng: ${bank ? bank.shortName : acc.bankId}`,
      `STK: ${acc.accountNo}`
    ];
    if (validOwner) lines.push(`Chủ TK: ${validOwner}`);
    if (amount > 0) lines.push(`Số tiền: ${formatVND(amount)} đ`);
    if (cleanContent) lines.push(`Nội dung: ${cleanContent}`);
    return lines.join("\n");
  }

  copyTextBtn.addEventListener("click", async () => {
    const acc = getSelectedAccount();
    if (!acc) return;
    const bank = getBankById(acc.bankId) || getBankById(acc.bankBin);
    const ok = await copyTextToClipboard(buildInfoText(acc, bank));
    showToast(ok ? "Đã copy thông tin!" : "Không thể copy!");
  });

  // ================= TAB 3: CHIA TIỀN NHANH =================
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

    splitSummary.textContent = "";
    if (paidByMe) {
      const myLine = document.createElement("div");
      myLine.append("Phần của bạn: ");
      const myStrong = document.createElement("strong");
      myStrong.textContent = `${formatVND(amounts[0])}đ`;
      myLine.appendChild(myStrong);
      myLine.append(" (đã trừ)");
      splitSummary.appendChild(myLine);
    }

    const detailLine = document.createElement("div");
    detailLine.append(paidByMe ? `Cần thu (${payers.length} người): ` : `Chia ${people} người: `);
    payers.forEach((amt, idx) => {
      if (idx > 0) detailLine.append(" • ");
      detailLine.append(`Người ${idx + 1}: `);
      const st = document.createElement("strong");
      st.textContent = `${formatVND(amt)}đ`;
      detailLine.appendChild(st);
    });
    splitSummary.appendChild(detailLine);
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
    const acc = getSelectedAccount();
    if (!acc) {
      showToast("Hãy chọn hoặc tra cứu tài khoản nhận trước!");
      activateTab("lookupTab");
      return;
    }

    const payers = updateSplitSummary();
    if (!payers.length) {
      showToast("Vui lòng nhập tổng tiền hợp lệ!");
      return;
    }

    const bank = getBankById(acc.bankId) || getBankById(acc.bankBin);
    const bankName = bank ? bank.shortName : acc.bankId;
    const baseNote = sanitizeTransferContent(splitContentInput.value || "chia tien", 35);

    splitQrList.innerHTML = "";

    payers.forEach((amount, idx) => {
      const personLabel = `Nguoi ${idx + 1}`;
      const note = sanitizeTransferContent(`${personLabel} ${baseNote}`, 50);
      const qrUrl = buildVietQRUrl({
        bankId: bank ? bank.code : acc.bankId,
        accountNo: acc.accountNo,
        accountName: acc.accountName,
        amount,
        content: note,
        template: settings.qrTemplate
      });

      const item = document.createElement("div");
      item.className = "split-item";

      const qrThumb = document.createElement("img");
      qrThumb.src = qrUrl;
      qrThumb.alt = `QR ${personLabel}`;

      const meta = document.createElement("div");
      meta.className = "split-item-meta";

      const titleEl = document.createElement("div");
      titleEl.className = "split-item-title";
      titleEl.textContent = `Người ${idx + 1}`;

      const amountEl = document.createElement("div");
      amountEl.className = "split-item-amount";
      amountEl.textContent = `${formatVND(amount)} đ`;

      const contentEl = document.createElement("div");
      contentEl.className = "split-item-content";
      contentEl.title = note;
      contentEl.textContent = note;

      meta.appendChild(titleEl);
      meta.appendChild(amountEl);
      meta.appendChild(contentEl);

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-secondary split-copy-btn";
      copyBtn.textContent = "Copy QR";

      item.appendChild(qrThumb);
      item.appendChild(meta);
      item.appendChild(copyBtn);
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
        } catch (_err) {
          showToast("Lỗi tải QR!");
        } finally {
          copyBtn.disabled = false;
        }
      });

      splitQrList.appendChild(item);
    });
  });

  if (getSelectedAccount()) {
    renderSingleQR();
  }
});
