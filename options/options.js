/**
 * Logic trang Cài đặt (Options) cho QuickQR Bank:
 * - Chọn ngân hàng (Searchable Combobox) + nhập STK -> tự động tra cứu Tên chủ tài khoản
 * - Thêm / sửa / xóa nhiều tài khoản ngân hàng & chọn tài khoản mặc định
 * - Cấu hình mẫu QR có xem trước và cấu hình nguồn API tra cứu nâng cao
 */

document.addEventListener("DOMContentLoaded", async () => {
  const bankPickerContainer = document.getElementById("bankPickerContainer");
  const accountNoInput = document.getElementById("accountNoInput");
  const optionsLookupStatusText = document.getElementById("optionsLookupStatusText");
  const optionsLookupBadge = document.getElementById("optionsLookupBadge");
  const optionsCopyOwnerBtn = document.getElementById("optionsCopyOwnerBtn");
  const toggleManualNameBtn = document.getElementById("toggleManualNameBtn");
  const manualNameWrap = document.getElementById("manualNameWrap");
  const manualAccountNameInput = document.getElementById("manualAccountNameInput");

  const labelInput = document.getElementById("labelInput");
  const editingAccountId = document.getElementById("editingAccountId");
  const formTitle = document.getElementById("formTitle");
  const formError = document.getElementById("formError");
  const saveAccountBtn = document.getElementById("saveAccountBtn");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const accountForm = document.getElementById("accountForm");
  const accountList = document.getElementById("accountList");
  const accountCount = document.getElementById("accountCount");

  const defaultContentInput = document.getElementById("defaultContentInput");
  const enableAutoLookupCheckbox = document.getElementById("enableAutoLookupCheckbox");
  const templateSelect = document.getElementById("templateSelect");
  const templatePreviewImg = document.getElementById("templatePreviewImg");
  const saveGeneralBtn = document.getElementById("saveGeneralBtn");

  // Phần tử cấu hình API tra cứu nâng cao
  const cassoAppIdInput = document.getElementById("cassoAppIdInput");
  const cassoAppSecretInput = document.getElementById("cassoAppSecretInput");
  const vietqrClientIdInput = document.getElementById("vietqrClientIdInput");
  const vietqrApiKeyInput = document.getElementById("vietqrApiKeyInput");
  const bankLookupKeyInput = document.getElementById("bankLookupKeyInput");
  const bankLookupSecretInput = document.getElementById("bankLookupSecretInput");
  const customProxyUrlInput = document.getElementById("customProxyUrlInput");
  const customProxyTokenInput = document.getElementById("customProxyTokenInput");
  const saveApiConfigBtn = document.getElementById("saveApiConfigBtn");
  const testApiLookupBtn = document.getElementById("testApiLookupBtn");
  const apiTestResult = document.getElementById("apiTestResult");

  const toastEl = document.getElementById("toast");

  let settings = await loadSettings();
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2000);
  }

  // Khởi tạo Searchable Bank Dropdown
  const bankDropdown = createSearchableBankDropdown(bankPickerContainer, {
    initialValue: "VCB",
    onChange: () => {
      lookupController.onBankChanged();
    }
  });

  // Đồng bộ danh sách 76 ngân hàng từ VietQR API
  initBanksList(false).then(() => {
    bankDropdown.refreshList();
    renderAccountList();
    updateTemplatePreview();
  });

  // Bộ điều khiển tự động tra cứu tên chủ tài khoản khi nhập STK
  const lookupController = bindAccountLookupController({
    scopeKey: "options-lookup",
    getSelectedBank: () => bankDropdown.getBank(),
    accountInput: accountNoInput,
    statusTextEl: optionsLookupStatusText,
    statusBadgeEl: optionsLookupBadge,
    copyNameBtn: optionsCopyOwnerBtn,
    debounceMs: 600,
    onResult: ({ status, accountName }) => {
      if (status === "found") {
        toggleManualNameBtn.classList.remove("hidden");
        if (manualNameWrap.classList.contains("hidden")) {
          manualAccountNameInput.value = accountName;
        }
      } else if (status === "unavailable") {
        toggleManualNameBtn.classList.remove("hidden");
      } else {
        toggleManualNameBtn.classList.add("hidden");
      }
    }
  });

  optionsCopyOwnerBtn.addEventListener("click", async () => {
    const { status, accountName } = lookupController.getState();
    if (status === "found" && accountName) {
      const ok = await copyTextToClipboard(accountName);
      showToast(ok ? "Đã copy tên chủ tài khoản!" : "Không thể copy!");
    }
  });

  toggleManualNameBtn.addEventListener("click", () => {
    const willShow = manualNameWrap.classList.contains("hidden");
    manualNameWrap.classList.toggle("hidden", !willShow);
    if (willShow) {
      const { status, accountName } = lookupController.getState();
      if (status === "found" && !manualAccountNameInput.value) {
        manualAccountNameInput.value = accountName;
      }
      manualAccountNameInput.focus();
    }
  });

  // Tự động bỏ dấu tiếng Việt và viết hoa khi nhập tay tên chủ tài khoản
  manualAccountNameInput.addEventListener("input", () => {
    const start = manualAccountNameInput.selectionStart;
    manualAccountNameInput.value = manualAccountNameInput.value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toUpperCase();
    if (start !== null) {
      manualAccountNameInput.setSelectionRange(start, start);
    }
  });

  function resetForm() {
    editingAccountId.value = "";
    formTitle.textContent = "Thêm tài khoản ngân hàng";
    accountForm.reset();
    manualAccountNameInput.value = "";
    manualNameWrap.classList.add("hidden");
    toggleManualNameBtn.classList.add("hidden");
    formError.classList.add("hidden");
    cancelEditBtn.classList.add("hidden");
    lookupController.reset();
  }

  cancelEditBtn.addEventListener("click", resetForm);

  function renderAccountList() {
    accountCount.textContent = String(settings.accounts.length);
    accountList.innerHTML = "";

    if (!settings.accounts.length) {
      const emptyP = document.createElement("p");
      emptyP.className = "account-sub";
      emptyP.textContent = "Chưa có tài khoản nào. Hãy chọn ngân hàng và nhập số tài khoản ở trên.";
      accountList.appendChild(emptyP);
      return;
    }

    settings.accounts.forEach((acc) => {
      const bank = getBankById(acc.bankId) || getBankById(acc.bankBin);
      const bankName = bank ? bank.shortName : acc.bankId;
      const isDefault = acc.id === settings.defaultAccountId;
      const displayOwner = sanitizeAccountName(acc.accountName) || UNAVAILABLE_ACCOUNT_TEXT;

      const item = document.createElement("div");
      item.className = "account-item";

      const leftDiv = document.createElement("div");
      leftDiv.className = "account-left";

      if (bank?.logo) {
        const logoImg = document.createElement("img");
        logoImg.src = bank.logo;
        logoImg.alt = bank.code;
        logoImg.className = "bank-logo-md";
        logoImg.addEventListener("error", () => logoImg.remove());
        leftDiv.appendChild(logoImg);
      }

      const metaDiv = document.createElement("div");
      metaDiv.className = "account-meta";

      const titleDiv = document.createElement("div");
      titleDiv.className = "account-title";
      const titleSpan = document.createElement("span");
      titleSpan.textContent = `${acc.label ? `${acc.label} • ` : ""}${bankName}`;
      titleDiv.appendChild(titleSpan);
      if (isDefault) {
        const badgeSpan = document.createElement("span");
        badgeSpan.className = "badge";
        badgeSpan.textContent = "Mặc định";
        titleDiv.appendChild(badgeSpan);
      }

      const subDiv = document.createElement("div");
      subDiv.className = "account-sub";
      subDiv.append("STK: ");
      const stkStrong = document.createElement("strong");
      stkStrong.textContent = acc.accountNo;
      subDiv.appendChild(stkStrong);
      subDiv.append(` • ${displayOwner}`);

      metaDiv.appendChild(titleDiv);
      metaDiv.appendChild(subDiv);
      leftDiv.appendChild(metaDiv);

      const actionsDiv = document.createElement("div");
      actionsDiv.className = "account-actions";

      let defaultBtn = null;
      if (!isDefault) {
        defaultBtn = document.createElement("button");
        defaultBtn.type = "button";
        defaultBtn.className = "btn btn-secondary btn-default";
        defaultBtn.textContent = "Đặt mặc định";
        actionsDiv.appendChild(defaultBtn);
      }

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-secondary btn-edit";
      editBtn.textContent = "Sửa";

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn btn-danger btn-delete";
      deleteBtn.textContent = "Xóa";

      actionsDiv.appendChild(editBtn);
      actionsDiv.appendChild(deleteBtn);

      item.appendChild(leftDiv);
      item.appendChild(actionsDiv);

      if (defaultBtn) {
        defaultBtn.addEventListener("click", async () => {
          settings.defaultAccountId = acc.id;
          await saveSettings({ defaultAccountId: settings.defaultAccountId });
          renderAccountList();
          updateTemplatePreview();
          showToast("Đã đặt làm tài khoản mặc định!");
        });
      }

      editBtn.addEventListener("click", () => {
        editingAccountId.value = acc.id;
        bankDropdown.setValue(acc.bankId || acc.bankBin, false);
        accountNoInput.value = acc.accountNo;
        labelInput.value = acc.label || "";
        manualAccountNameInput.value = sanitizeAccountName(acc.accountName);
        manualNameWrap.classList.add("hidden");

        if (sanitizeAccountName(acc.accountName)) {
          lookupController.setPresetResult(acc.accountName);
          toggleManualNameBtn.classList.remove("hidden");
        } else {
          lookupController.triggerImmediate();
        }

        formTitle.textContent = "Chỉnh sửa tài khoản";
        cancelEditBtn.classList.remove("hidden");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      deleteBtn.addEventListener("click", async () => {
        settings.accounts = settings.accounts.filter((a) => a.id !== acc.id);
        if (settings.defaultAccountId === acc.id) {
          settings.defaultAccountId = settings.accounts[0]?.id || "";
        }
        await saveSettings({
          accounts: settings.accounts,
          defaultAccountId: settings.defaultAccountId
        });
        renderAccountList();
        updateTemplatePreview();
        showToast("Đã xóa tài khoản!");
      });

      accountList.appendChild(item);
    });
  }

  accountForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    formError.classList.add("hidden");

    const bank = bankDropdown.getBank();
    const accountNo = accountNoInput.value.replace(/\D/g, "").trim();
    const label = labelInput.value.trim();

    if (!bank) {
      formError.textContent = "Vui lòng chọn ngân hàng.";
      formError.classList.remove("hidden");
      return;
    }

    if (!accountNo || accountNo.length < 6 || accountNo.length > 19) {
      formError.textContent = "Số tài khoản phải từ 6 đến 19 chữ số.";
      formError.classList.remove("hidden");
      return;
    }

    saveAccountBtn.disabled = true;
    saveAccountBtn.textContent = "Đang lưu...";

    try {
      let state = lookupController.getState();
      if (state.status === "idle" || state.status === "loading") {
        state = await lookupController.triggerImmediate();
      }

      const manualVal = !manualNameWrap.classList.contains("hidden")
        ? sanitizeAccountName(manualAccountNameInput.value)
        : "";

      const resolvedName =
        manualVal || (state.status === "found" ? sanitizeAccountName(state.accountName) : "");

      const editId = editingAccountId.value;
      if (editId) {
        settings.accounts = settings.accounts.map((acc) =>
          acc.id === editId
            ? {
                ...acc,
                bankId: bank.code,
                bankBin: bank.bin,
                accountNo,
                accountName: resolvedName,
                label
              }
            : acc
        );
      } else {
        const newAcc = {
          id: `acc_${Date.now()}`,
          bankId: bank.code,
          bankBin: bank.bin,
          accountNo,
          accountName: resolvedName,
          label
        };
        settings.accounts.push(newAcc);
        if (!settings.defaultAccountId) {
          settings.defaultAccountId = newAcc.id;
        }
      }

      await saveSettings({
        accounts: settings.accounts,
        defaultAccountId: settings.defaultAccountId
      });

      resetForm();
      renderAccountList();
      updateTemplatePreview();
      showToast("Đã lưu tài khoản!");
    } finally {
      saveAccountBtn.disabled = false;
      saveAccountBtn.textContent = "💾 Lưu tài khoản";
    }
  });

  // Cài đặt chung & xem trước mẫu QR
  function updateTemplatePreview() {
    const defaultAcc =
      settings.accounts.find((a) => a.id === settings.defaultAccountId) ||
      settings.accounts[0] || {
        bankId: "VCB",
        accountNo: "0123456789",
        accountName: "NGUYEN VAN A"
      };
    const bank = getBankById(defaultAcc.bankId) || getBankById(defaultAcc.bankBin);
    templatePreviewImg.src = buildVietQRUrl({
      bankId: bank ? bank.code : defaultAcc.bankId,
      accountNo: defaultAcc.accountNo,
      accountName: defaultAcc.accountName,
      amount: 100000,
      content: defaultContentInput.value || "Chuyen khoan",
      template: templateSelect.value
    });
  }

  defaultContentInput.value = settings.defaultContent || "";
  enableAutoLookupCheckbox.checked = settings.enableAutoLookup !== false;
  templateSelect.value = settings.qrTemplate || "compact2";
  templateSelect.addEventListener("change", updateTemplatePreview);
  updateTemplatePreview();

  saveGeneralBtn.addEventListener("click", async () => {
    settings.defaultContent = sanitizeTransferContent(defaultContentInput.value, 50);
    defaultContentInput.value = settings.defaultContent;
    settings.enableAutoLookup = enableAutoLookupCheckbox.checked;
    settings.qrTemplate = templateSelect.value;
    await saveSettings({
      defaultContent: settings.defaultContent,
      enableAutoLookup: settings.enableAutoLookup,
      qrTemplate: settings.qrTemplate
    });
    updateTemplatePreview();
    showToast("Đã lưu cài đặt chung!");
  });

  // Nạp cấu hình API nâng cao
  const cfg = settings.lookupConfig || {};
  cassoAppIdInput.value = cfg.cassoAppId || "";
  cassoAppSecretInput.value = cfg.cassoAppSecret || "";
  vietqrClientIdInput.value = cfg.vietqrClientId || "";
  vietqrApiKeyInput.value = cfg.vietqrApiKey || "";
  bankLookupKeyInput.value = cfg.bankLookupApiKey || "";
  bankLookupSecretInput.value = cfg.bankLookupApiSecret || "";
  customProxyUrlInput.value = cfg.customProxyUrl || "";
  customProxyTokenInput.value = cfg.customProxyToken || "";

  async function persistLookupConfig() {
    const lookupConfig = {
      cassoAppId: cassoAppIdInput.value.trim(),
      cassoAppSecret: cassoAppSecretInput.value.trim(),
      vietqrClientId: vietqrClientIdInput.value.trim(),
      vietqrApiKey: vietqrApiKeyInput.value.trim(),
      bankLookupApiKey: bankLookupKeyInput.value.trim(),
      bankLookupApiSecret: bankLookupSecretInput.value.trim(),
      customProxyUrl: customProxyUrlInput.value.trim(),
      customProxyToken: customProxyTokenInput.value.trim()
    };

    // Xin optional_host_permissions nếu người dùng cấu hình BankLookup API
    if (lookupConfig.bankLookupApiKey && lookupConfig.bankLookupApiSecret && chrome.permissions?.request) {
      try {
        await new Promise((resolve) => {
          chrome.permissions.request(
            { origins: ["https://api.banklookup.net/*"] },
            () => resolve()
          );
        });
      } catch (_e) {
        // Bỏ qua nếu trình duyệt không hỗ trợ
      }
    }

    settings.lookupConfig = lookupConfig;
    await saveSettings({ lookupConfig });
  }

  saveApiConfigBtn.addEventListener("click", async () => {
    await persistLookupConfig();
    showToast("Đã lưu cấu hình API tra cứu!");
  });

  testApiLookupBtn.addEventListener("click", async () => {
    await persistLookupConfig();
    testApiLookupBtn.disabled = true;
    apiTestResult.classList.remove("hidden");
    apiTestResult.style.color = "var(--primary)";
    apiTestResult.textContent = "⏳ Đang kiểm tra kết nối API tra cứu (VietinBank - 113366668888)...";

    const res = await requestAccountLookup({
      scopeKey: "options-api-test",
      requestId: Date.now(),
      bin: "970415",
      bankCode: "ICB",
      accountNumber: "113366668888"
    });

    testApiLookupBtn.disabled = false;
    if (res?.ok && res.accountName && res.accountName !== UNAVAILABLE_ACCOUNT_TEXT) {
      apiTestResult.style.color = "var(--success)";
      apiTestResult.textContent = `✅ Thành công (${res.provider || "default"}): ${res.accountName}`;
    } else {
      apiTestResult.style.color = "var(--danger)";
      apiTestResult.textContent = `⚠️ Kết quả: ${UNAVAILABLE_ACCOUNT_TEXT}`;
    }
  });

  renderAccountList();
});
