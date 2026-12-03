/**
 * Danh sách ngân hàng Việt Nam hỗ trợ VietQR.
 * Mỗi phần tử gồm: id (mã BIN/tên viết tắt chuẩn VietQR), shortName, fullName.
 */
const VIETQR_BANKS = [
  { id: "VCB", shortName: "Vietcombank", fullName: "Ngân hàng TMCP Ngoại thương Việt Nam" },
  { id: "ICB", shortName: "VietinBank", fullName: "Ngân hàng TMCP Công thương Việt Nam" },
  { id: "BIDV", shortName: "BIDV", fullName: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam" },
  { id: "VBA", shortName: "Agribank", fullName: "Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam" },
  { id: "TCB", shortName: "Techcombank", fullName: "Ngân hàng TMCP Kỹ thương Việt Nam" },
  { id: "MB", shortName: "MBBank", fullName: "Ngân hàng TMCP Quân đội" },
  { id: "ACB", shortName: "ACB", fullName: "Ngân hàng TMCP Á Châu" },
  { id: "VPB", shortName: "VPBank", fullName: "Ngân hàng TMCP Việt Nam Thịnh Vượng" },
  { id: "TPB", shortName: "TPBank", fullName: "Ngân hàng TMCP Tiên Phong" },
  { id: "STB", shortName: "Sacombank", fullName: "Ngân hàng TMCP Sài Gòn Thương Tín" },
  { id: "VIB", shortName: "VIB", fullName: "Ngân hàng TMCP Quốc tế Việt Nam" },
  { id: "SHB", shortName: "SHB", fullName: "Ngân hàng TMCP Sài Gòn - Hà Nội" },
  { id: "HDB", shortName: "HDBank", fullName: "Ngân hàng TMCP Phát triển TP.HCM" },
  { id: "OCB", shortName: "OCB", fullName: "Ngân hàng TMCP Phương Đông" },
  { id: "MSB", shortName: "MSB", fullName: "Ngân hàng TMCP Hàng Hải" },
  { id: "SEAB", shortName: "SeABank", fullName: "Ngân hàng TMCP Đông Nam Á" },
  { id: "EIB", shortName: "Eximbank", fullName: "Ngân hàng TMCP Xuất Nhập khẩu Việt Nam" },
  { id: "LPB", shortName: "LPBank", fullName: "Ngân hàng TMCP Bưu điện Liên Việt" },
  { id: "CAKE", shortName: "Cake", fullName: "Ngân hàng số CAKE by VPBank" },
  { id: "TIMO", shortName: "Timo", fullName: "Ngân hàng số Timo by Ban Viet Bank" },
  { id: "VIETBANK", shortName: "VietBank", fullName: "Ngân hàng TMCP Việt Nam Thương Tín" },
  { id: "NAB", shortName: "NamABank", fullName: "Ngân hàng TMCP Nam Á" },
  { id: "BAB", shortName: "BacABank", fullName: "Ngân hàng TMCP Bắc Á" },
  { id: "PVCB", shortName: "PVcomBank", fullName: "Ngân hàng TMCP Đại Chúng Việt Nam" },
  { id: "UBANK", shortName: "Ubank", fullName: "Ngân hàng số Ubank by VPBank" }
];

/**
 * Tìm thông tin ngân hàng theo mã id.
 * @param {string} bankId
 * @returns {{id: string, shortName: string, fullName: string} | undefined}
 */
function getBankById(bankId) {
  return VIETQR_BANKS.find((bank) => bank.id === bankId);
}
