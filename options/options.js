/**
 * Logic trang Cài đặt (Options) cho QuickQR Bank:
 * - Thêm / sửa / xóa nhiều tài khoản ngân hàng
 * - Chọn tài khoản mặc định
 * - Lưu cấu hình nội dung mặc định và template QR vào chrome.storage.sync
 */

document.addEventListener("DOMContentLoaded", async () => {
  const bankSelect = document.getElementById("bankSelect");
  const accountNoInput = document.getElementById("accountNoInput");
  const accountNameInput = document.getElementById("accountNameInput");
  const labelInput = document.getElementById("labelInput");
  const editingAccountId = document.getElementById("editingAccountId");
  const formTitle = document.getElementById("formTitle");
  const formError = document.getElementById("formError");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const accountForm = document.getElementById("accountForm");
  const accountList = document.getElementById("accountList");
  const accountCount = document.getElementById("accountCount");

  const defaultContentInput = document.getElementById("defaultContentInput");
  const templateSelect = document.getElementById("templateSelect");
  const templatePreviewImg = document.getElementById("templatePreviewImg");
  const saveGeneralBtn = document.getElementById("saveGeneralBtn");
  const toastEl = document.getElementById("toast");

  let settings = await loadSettings();
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2000);
  }

  // Nạp danh sách ngân hàng vào dropdown
  VIETQR_BANKS.forEach((bank) => {
    const opt = document.createElement("option");
    opt.value = bank.id;
    opt.textContent = `${bank.shortName} (${bank.id}) - ${bank.fullName}`;
    bankSelect.appendChild(opt);
  });

  // Chỉ cho phép nhập số ở ô STK
  accountNoInput.addEventListener("input", () => {
    accountNoInput.value = accountNoInput.value.replace(/\D/g, "");
  });

  // Tự động bỏ dấu tiếng Việt và viết hoa toàn bộ tên chủ tài khoản khi gõ
  accountNameInput.addEventListener("input", () => {
    const start = accountNameInput.selectionStart;
    accountNameInput.value = accountNameInput.value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toUpperCase();
    if (start !== null) {
      accountNameInput.setSelectionRange(start, start);
    }
  });

  function resetForm() {
    editingAccountId.value = "";
    formTitle.textContent = "Thêm tài khoản ngân hàng";
    accountForm.reset();
    formError.classList.add("hidden");
    cancelEditBtn.classList.add("hidden");
  }

  cancelEditBtn.addEventListener("click", resetForm);

  function renderAccountList() {
    accountCount.textContent = String(settings.accounts.length);
    accountList.innerHTML = "";

    if (!settings.accounts.length) {
      accountList.innerHTML = `<p class="account-sub">Chưa có tài khoản nào. Hãy thêm tài khoản ở trên.</p>`;
      return;
    }

    settings.accounts.forEach((acc) => {
      const bank = getBankById(acc.bankId);
      const bankName = bank ? bank.shortName : acc.bankId;
      const isDefault = acc.id === settings.defaultAccountId;

      const item = document.createElement("div");
      item.className = "account-item";
      item.innerHTML = `
        <div class="account-meta">
          <div class="account-title">
            <span>${acc.label ? `${acc.label} • ` : ""}${bankName}</span>
            ${isDefault ? `<span class="badge">Mặc định</span>` : ""}
          </div>
          <div class="account-sub">STK: <strong>${acc.accountNo}</strong> • ${acc.accountName}</div>
        </div>
        <div class="account-actions">
          ${!isDefault ? `<button type="button" class="btn btn-secondary btn-default">Đặt mặc định</button>` : ""}
          <button type="button" class="btn btn-secondary btn-edit">Sửa</button>
          <button type="button" class="btn btn-danger btn-delete">Xóa</button>
        </div>
      `;

      const defaultBtn = item.querySelector(".btn-default");
      if (defaultBtn) {
        defaultBtn.addEventListener("click", async () => {
          settings.defaultAccountId = acc.id;
          await saveSettings({ defaultAccountId: settings.defaultAccountId });
          renderAccountList();
          showToast("Đã đặt làm tài khoản mặc định!");
        });
      }

      item.querySelector(".btn-edit").addEventListener("click", () => {
        editingAccountId.value = acc.id;
        bankSelect.value = acc.bankId;
        accountNoInput.value = acc.accountNo;
        accountNameInput.value = acc.accountName;
        labelInput.value = acc.label || "";
        formTitle.textContent = "Chỉnh sửa tài khoản";
        cancelEditBtn.classList.remove("hidden");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      item.querySelector(".btn-delete").addEventListener("click", async () => {
        settings.accounts = settings.accounts.filter((a) => a.id !== acc.id);
        if (settings.defaultAccountId === acc.id) {
          settings.defaultAccountId = settings.accounts[0]?.id || "";
        }
        await saveSettings({
          accounts: settings.accounts,
          defaultAccountId: settings.defaultAccountId
        });
        renderAccountList();
        showToast("Đã xóa tài khoản!");
      });

      accountList.appendChild(item);
    });
  }

  accountForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    formError.classList.add("hidden");

    const bankId = bankSelect.value;
    const accountNo = accountNoInput.value.trim();
    const accountName = accountNameInput.value.trim().toUpperCase();
    const label = labelInput.value.trim();

    if (!accountNo || !/^\d+$/.test(accountNo)) {
      formError.textContent = "Số tài khoản không được để trống và chỉ được chứa chữ số.";
      formError.classList.remove("hidden");
      return;
    }

    if (!accountName) {
      formError.textContent = "Vui lòng nhập tên chủ tài khoản.";
      formError.classList.remove("hidden");
      return;
    }

    const editId = editingAccountId.value;
    if (editId) {
      settings.accounts = settings.accounts.map((acc) =>
        acc.id === editId ? { ...acc, bankId, accountNo, accountName, label } : acc
      );
    } else {
      const newAcc = {
        id: `acc_${Date.now()}`,
        bankId,
        accountNo,
        accountName,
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
    showToast("Đã lưu tài khoản!");
  });

  // Cài đặt chung & xem trước mẫu QR
  function updateTemplatePreview() {
    const sampleAcc = settings.accounts[0] || {
      bankId: "VCB",
      accountNo: "0123456789",
      accountName: "NGUYEN VAN A"
    };
    templatePreviewImg.src = buildVietQRUrl({
      bankId: sampleAcc.bankId,
      accountNo: sampleAcc.accountNo,
      accountName: sampleAcc.accountName,
      amount: 100000,
      content: defaultContentInput.value || "Chuyen khoan",
      template: templateSelect.value
    });
  }

  defaultContentInput.value = settings.defaultContent || "";
  templateSelect.value = settings.qrTemplate || "compact2";
  templateSelect.addEventListener("change", updateTemplatePreview);
  updateTemplatePreview();

  saveGeneralBtn.addEventListener("click", async () => {
    settings.defaultContent = sanitizeTransferContent(defaultContentInput.value, 50);
    defaultContentInput.value = settings.defaultContent;
    settings.qrTemplate = templateSelect.value;
    await saveSettings({
      defaultContent: settings.defaultContent,
      qrTemplate: settings.qrTemplate
    });
    showToast("Đã lưu cài đặt chung!");
  });

  renderAccountList();
});
