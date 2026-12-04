/**
 * Danh sách ngân hàng chuẩn VietQR (có mã BIN 6 số của NAPAS, mã code, tên ngắn, logo)
 * kèm cơ chế đồng bộ từ https://api.vietqr.io/v2/banks và Searchable Dropdown dùng chung.
 */

const FALLBACK_VIETQR_BANKS = [
  { id: "VCB", code: "VCB", bin: "970436", shortName: "Vietcombank", fullName: "Ngân hàng TMCP Ngoại thương Việt Nam", logo: "https://cdn.vietqr.io/img/VCB.png", lookupSupported: 1 },
  { id: "ICB", code: "ICB", bin: "970415", shortName: "VietinBank", fullName: "Ngân hàng TMCP Công thương Việt Nam", logo: "https://cdn.vietqr.io/img/ICB.png", lookupSupported: 1 },
  { id: "BIDV", code: "BIDV", bin: "970418", shortName: "BIDV", fullName: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam", logo: "https://cdn.vietqr.io/img/BIDV.png", lookupSupported: 1 },
  { id: "VBA", code: "VBA", bin: "970405", shortName: "Agribank", fullName: "Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam", logo: "https://cdn.vietqr.io/img/VBA.png", lookupSupported: 1 },
  { id: "MB", code: "MB", bin: "970422", shortName: "MBBank", fullName: "Ngân hàng TMCP Quân đội", logo: "https://cdn.vietqr.io/img/MB.png", lookupSupported: 1 },
  { id: "TCB", code: "TCB", bin: "970407", shortName: "Techcombank", fullName: "Ngân hàng TMCP Kỹ thương Việt Nam", logo: "https://cdn.vietqr.io/img/TCB.png", lookupSupported: 1 },
  { id: "ACB", code: "ACB", bin: "970416", shortName: "ACB", fullName: "Ngân hàng TMCP Á Châu", logo: "https://cdn.vietqr.io/img/ACB.png", lookupSupported: 1 },
  { id: "VPB", code: "VPB", bin: "970432", shortName: "VPBank", fullName: "Ngân hàng TMCP Việt Nam Thịnh Vượng", logo: "https://cdn.vietqr.io/img/VPB.png", lookupSupported: 1 },
  { id: "TPB", code: "TPB", bin: "970423", shortName: "TPBank", fullName: "Ngân hàng TMCP Tiên Phong", logo: "https://cdn.vietqr.io/img/TPB.png", lookupSupported: 1 },
  { id: "STB", code: "STB", bin: "970403", shortName: "Sacombank", fullName: "Ngân hàng TMCP Sài Gòn Thương Tín", logo: "https://cdn.vietqr.io/img/SACOMBANK.png", lookupSupported: 1 },
  { id: "VIB", code: "VIB", bin: "970441", shortName: "VIB", fullName: "Ngân hàng TMCP Quốc tế Việt Nam", logo: "https://cdn.vietqr.io/img/VIB.png", lookupSupported: 1 },
  { id: "SHB", code: "SHB", bin: "970443", shortName: "SHB", fullName: "Ngân hàng TMCP Sài Gòn - Hà Nội", logo: "https://cdn.vietqr.io/img/SHB.png", lookupSupported: 1 },
  { id: "HDB", code: "HDB", bin: "970437", shortName: "HDBank", fullName: "Ngân hàng TMCP Phát triển TP.HCM", logo: "https://cdn.vietqr.io/img/HDB.png", lookupSupported: 1 },
  { id: "OCB", code: "OCB", bin: "970448", shortName: "OCB", fullName: "Ngân hàng TMCP Phương Đông", logo: "https://cdn.vietqr.io/img/OCB.png", lookupSupported: 1 },
  { id: "MSB", code: "MSB", bin: "970426", shortName: "MSB", fullName: "Ngân hàng TMCP Hàng Hải", logo: "https://cdn.vietqr.io/img/MSB.png", lookupSupported: 1 },
  { id: "SEAB", code: "SEAB", bin: "970440", shortName: "SeABank", fullName: "Ngân hàng TMCP Đông Nam Á", logo: "https://cdn.vietqr.io/img/SEAB.png", lookupSupported: 1 },
  { id: "EIB", code: "EIB", bin: "970431", shortName: "Eximbank", fullName: "Ngân hàng TMCP Xuất Nhập khẩu Việt Nam", logo: "https://cdn.vietqr.io/img/EIB.png", lookupSupported: 1 },
  { id: "LPB", code: "LPB", bin: "970449", shortName: "LPBank", fullName: "Ngân hàng TMCP Lộc Phát Việt Nam", logo: "https://cdn.vietqr.io/img/LPBANK.png", lookupSupported: 1 },
  { id: "CAKE", code: "CAKE", bin: "546034", shortName: "CAKE", fullName: "Ngân hàng số CAKE by VPBank", logo: "https://cdn.vietqr.io/img/CAKE.png", lookupSupported: 1 },
  { id: "UBANK", code: "UBANK", bin: "546035", shortName: "Ubank", fullName: "Ngân hàng số Ubank by VPBank", logo: "https://cdn.vietqr.io/img/UBANK.png", lookupSupported: 1 },
  { id: "TIMO", code: "TIMO", bin: "963388", shortName: "Timo", fullName: "Ngân hàng số Timo by Ban Viet Bank", logo: "https://cdn.vietqr.io/img/TIMO.png", lookupSupported: 0 },
  { id: "VIETBANK", code: "VIETBANK", bin: "970433", shortName: "VietBank", fullName: "Ngân hàng TMCP Việt Nam Thương Tín", logo: "https://cdn.vietqr.io/img/VIETBANK.png", lookupSupported: 1 },
  { id: "NAB", code: "NAB", bin: "970428", shortName: "NamABank", fullName: "Ngân hàng TMCP Nam Á", logo: "https://cdn.vietqr.io/img/NAB.png", lookupSupported: 1 },
  { id: "BAB", code: "BAB", bin: "970409", shortName: "BacABank", fullName: "Ngân hàng TMCP Bắc Á", logo: "https://cdn.vietqr.io/img/BAB.png", lookupSupported: 1 },
  { id: "PVCB", code: "PVCB", bin: "970412", shortName: "PVcomBank", fullName: "Ngân hàng TMCP Đại Chúng Việt Nam", logo: "https://cdn.vietqr.io/img/PVCB.png", lookupSupported: 1 },
  { id: "ABB", code: "ABB", bin: "970425", shortName: "ABBANK", fullName: "Ngân hàng TMCP An Bình", logo: "https://cdn.vietqr.io/img/ABB.png", lookupSupported: 1 },
  { id: "NCB", code: "NCB", bin: "970419", shortName: "NCB", fullName: "Ngân hàng TMCP Quốc Dân", logo: "https://cdn.vietqr.io/img/NCB.png", lookupSupported: 1 },
  { id: "SCB", code: "SCB", bin: "970429", shortName: "SCB", fullName: "Ngân hàng TMCP Sài Gòn", logo: "https://cdn.vietqr.io/img/SCB.png", lookupSupported: 1 },
  { id: "BVB", code: "BVB", bin: "970438", shortName: "BaoVietBank", fullName: "Ngân hàng TMCP Bảo Việt", logo: "https://cdn.vietqr.io/img/BVB.png", lookupSupported: 1 },
  { id: "VAB", code: "VAB", bin: "970427", shortName: "VietABank", fullName: "Ngân hàng TMCP Việt Á", logo: "https://cdn.vietqr.io/img/VAB.png", lookupSupported: 1 },
  { id: "KLB", code: "KLB", bin: "970452", shortName: "KienLongBank", fullName: "Ngân hàng TMCP Kiên Long", logo: "https://cdn.vietqr.io/img/KLB.png", lookupSupported: 1 }
];

const VIETQR_BANKS = [...FALLBACK_VIETQR_BANKS];

/**
 * Tải danh sách đầy đủ ngân hàng từ Background Service Worker (có cache 24h).
 * @param {boolean} forceRefresh
 * @returns {Promise<Array>}
 */
function initBanksList(forceRefresh = false) {
  return new Promise((resolve) => {
    try {
      if (!chrome?.runtime?.sendMessage) {
        resolve(VIETQR_BANKS);
        return;
      }
      chrome.runtime.sendMessage({ type: "GET_BANKS", forceRefresh }, (response) => {
        if (chrome.runtime.lastError || !response?.ok || !Array.isArray(response.banks) || !response.banks.length) {
          resolve(VIETQR_BANKS);
          return;
        }
        VIETQR_BANKS.splice(0, VIETQR_BANKS.length, ...response.banks);
        resolve(VIETQR_BANKS);
      });
    } catch (_e) {
      resolve(VIETQR_BANKS);
    }
  });
}

/**
 * Tìm thông tin ngân hàng theo mã code, id hoặc mã BIN 6 số.
 * @param {string} bankIdOrBin
 * @returns {{id: string, code: string, bin: string, shortName: string, fullName: string, logo: string} | undefined}
 */
function getBankById(bankIdOrBin) {
  if (!bankIdOrBin) return undefined;
  const needle = String(bankIdOrBin).trim().toUpperCase();
  return VIETQR_BANKS.find(
    (bank) =>
      String(bank.id).toUpperCase() === needle ||
      String(bank.code).toUpperCase() === needle ||
      String(bank.bin) === needle
  );
}

/**
 * Chuẩn hóa chuỗi phục vụ tìm kiếm không dấu tiếng Việt.
 * @param {string} str
 * @returns {string}
 */
function normalizeSearchText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

/**
 * Khởi tạo Dropdown chọn ngân hàng có ô tìm kiếm nhanh (Searchable Combobox).
 * Hỗ trợ hiển thị logo, tìm theo tên ngắn/tên đầy đủ/mã NH/mã BIN và điều hướng phím mũi tên.
 *
 * @param {HTMLElement} containerEl Phần tử mount combobox
 * @param {object} options
 * @param {string} [options.initialValue] Mã ngân hàng ban đầu (VD: "VCB" hoặc BIN)
 * @param {(bank: object) => void} [options.onChange] Callback khi chọn ngân hàng mới
 */
function createSearchableBankDropdown(containerEl, { initialValue = "VCB", onChange } = {}) {
  let selectedBank = getBankById(initialValue) || VIETQR_BANKS[0];
  let isOpen = false;
  let filteredBanks = [...VIETQR_BANKS];
  let activeIndex = 0;

  containerEl.classList.add("bank-picker");
  containerEl.innerHTML = `
    <button type="button" class="bank-picker-trigger" aria-haspopup="listbox" aria-expanded="false">
      <span class="bank-picker-selected"></span>
      <span class="bank-picker-chevron">▾</span>
    </button>
    <div class="bank-picker-panel hidden" role="listbox">
      <div class="bank-picker-search-wrap">
        <input
          type="text"
          class="bank-picker-search"
          placeholder="Tìm ngân hàng (VD: VCB, MB, 970436...)"
          autocomplete="off"
        />
      </div>
      <div class="bank-picker-list"></div>
    </div>
  `;

  const triggerBtn = containerEl.querySelector(".bank-picker-trigger");
  const selectedSpan = containerEl.querySelector(".bank-picker-selected");
  const panelEl = containerEl.querySelector(".bank-picker-panel");
  const searchInput = containerEl.querySelector(".bank-picker-search");
  const listEl = containerEl.querySelector(".bank-picker-list");

  function renderTrigger() {
    if (!selectedBank) {
      selectedSpan.textContent = "Chọn ngân hàng";
      return;
    }
    selectedSpan.innerHTML = "";
    if (selectedBank.logo) {
      const img = document.createElement("img");
      img.src = selectedBank.logo;
      img.alt = selectedBank.code;
      img.className = "bank-logo-sm";
      img.addEventListener("error", () => img.remove());
      selectedSpan.appendChild(img);
    }

    const title = document.createElement("span");
    title.className = "bank-trigger-label";
    title.textContent = `${selectedBank.shortName} (${selectedBank.code})`;
    selectedSpan.appendChild(title);

    const binBadge = document.createElement("span");
    binBadge.className = "bank-bin-tag";
    binBadge.textContent = selectedBank.bin;
    selectedSpan.appendChild(binBadge);
  }

  function renderOptions() {
    listEl.innerHTML = "";

    if (!filteredBanks.length) {
      const empty = document.createElement("div");
      empty.className = "bank-picker-empty";
      empty.textContent = "Không tìm thấy ngân hàng phù hợp";
      listEl.appendChild(empty);
      return;
    }

    filteredBanks.forEach((bank, idx) => {
      const opt = document.createElement("div");
      opt.className = "bank-picker-option";
      if (selectedBank && bank.bin === selectedBank.bin) {
        opt.classList.add("is-selected");
      }
      if (idx === activeIndex) {
        opt.classList.add("is-active");
      }

      if (bank.logo) {
        const logoImg = document.createElement("img");
        logoImg.src = bank.logo;
        logoImg.alt = bank.code;
        logoImg.className = "bank-logo-md";
        logoImg.loading = "lazy";
        logoImg.addEventListener("error", () => logoImg.remove());
        opt.appendChild(logoImg);
      }

      const meta = document.createElement("div");
      meta.className = "bank-opt-meta";

      const topLine = document.createElement("div");
      topLine.className = "bank-opt-top";
      topLine.textContent = `${bank.shortName} (${bank.code}) • ${bank.bin}`;

      const subLine = document.createElement("div");
      subLine.className = "bank-opt-sub";
      subLine.textContent = bank.fullName || bank.name || "";

      meta.appendChild(topLine);
      meta.appendChild(subLine);
      opt.appendChild(meta);

      opt.addEventListener("mousedown", (e) => {
        e.preventDefault();
        selectBank(bank, true);
      });

      listEl.appendChild(opt);
    });

    const activeEl = listEl.querySelector(".bank-picker-option.is-active");
    if (activeEl) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }

  function filterBanks(query) {
    const q = normalizeSearchText(query);
    if (!q) {
      filteredBanks = [...VIETQR_BANKS];
    } else {
      filteredBanks = VIETQR_BANKS.filter((b) => {
        const haystack = normalizeSearchText(
          `${b.shortName} ${b.code} ${b.bin} ${b.fullName || b.name || ""}`
        );
        return haystack.includes(q);
      });
    }
    const selIdx = selectedBank
      ? filteredBanks.findIndex((b) => b.bin === selectedBank.bin)
      : -1;
    activeIndex = selIdx >= 0 ? selIdx : 0;
    renderOptions();
  }

  function openDropdown() {
    if (isOpen) return;
    isOpen = true;
    panelEl.classList.remove("hidden");
    triggerBtn.setAttribute("aria-expanded", "true");
    searchInput.value = "";
    filterBanks("");
    requestAnimationFrame(() => searchInput.focus());
  }

  function closeDropdown() {
    if (!isOpen) return;
    isOpen = false;
    panelEl.classList.add("hidden");
    triggerBtn.setAttribute("aria-expanded", "false");
  }

  function selectBank(bank, notify = true) {
    if (!bank) return;
    const changed = !selectedBank || selectedBank.bin !== bank.bin || selectedBank.code !== bank.code;
    selectedBank = bank;
    renderTrigger();
    closeDropdown();
    if (notify && changed && typeof onChange === "function") {
      onChange(selectedBank);
    }
  }

  triggerBtn.addEventListener("click", () => {
    if (isOpen) closeDropdown();
    else openDropdown();
  });

  searchInput.addEventListener("input", () => {
    filterBanks(searchInput.value);
  });

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filteredBanks.length) {
        activeIndex = (activeIndex + 1) % filteredBanks.length;
        renderOptions();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filteredBanks.length) {
        activeIndex = (activeIndex - 1 + filteredBanks.length) % filteredBanks.length;
        renderOptions();
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredBanks[activeIndex]) {
        selectBank(filteredBanks[activeIndex], true);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeDropdown();
      triggerBtn.focus();
    }
  });

  document.addEventListener("mousedown", (e) => {
    if (isOpen && !containerEl.contains(e.target)) {
      closeDropdown();
    }
  });

  renderTrigger();

  return {
    getBank: () => selectedBank,
    getValue: () => (selectedBank ? selectedBank.code : ""),
    setValue: (bankIdOrBin, notify = false) => {
      const found = getBankById(bankIdOrBin) || VIETQR_BANKS[0];
      if (found) {
        selectedBank = found;
        renderTrigger();
        if (notify && typeof onChange === "function") {
          onChange(selectedBank);
        }
      }
    },
    refreshList: () => {
      const refreshed = selectedBank ? getBankById(selectedBank.code) || getBankById(selectedBank.bin) : null;
      selectedBank = refreshed || VIETQR_BANKS[0];
      renderTrigger();
      if (isOpen) {
        filterBanks(searchInput.value);
      }
    }
  };
}
