# Privacy Policy — QuickQR Bank (Chính sách Quyền riêng tư)

**Last Updated / Cập nhật lần cuối:** December 2026

---

## 1. Overview (Tổng quan)

**QuickQR Bank** is a browser extension designed to help users quickly generate Vietnamese bank transfer QR codes (VietQR standard), verify recipient account holder names via NAPAS/VietQR gateways, and calculate bill splits.

**QuickQR Bank** là tiện ích mở rộng trình duyệt giúp người dùng tạo nhanh mã QR chuyển khoản ngân hàng Việt Nam (chuẩn VietQR), tra cứu tên người thụ hưởng qua cổng VietQR/NAPAS và chia tiền nhóm.

We respect your privacy completely. **We do NOT operate any backend tracking server, and we do NOT collect, store, track, or sell any personal or financial data.**

Chúng tôi tôn trọng tuyệt đối quyền riêng tư của bạn. **Chúng tôi KHÔNG vận hành máy chủ theo dõi riêng và KHÔNG thu thập, lưu trữ, theo dõi hay bán bất kỳ dữ liệu cá nhân hoặc tài chính nào.**

---

## 2. Data Stored Locally on Your Browser (Dữ liệu lưu trên trình duyệt của bạn)

All user configurations—including saved bank accounts (bank code, account number, account holder name, custom label), default transfer note, QR template preference, and optional API keys—are stored **exclusively inside your own browser** using Chrome's built-in `chrome.storage.sync` and `chrome.storage.local` APIs.

Toàn bộ cấu hình của bạn—bao gồm danh sách tài khoản ngân hàng đã lưu (mã ngân hàng, số tài khoản, tên chủ tài khoản, nhãn gợi nhớ), nội dung mặc định, mẫu QR và API key tùy chọn—chỉ được lưu **trực tiếp trên trình duyệt của bạn** thông qua `chrome.storage.sync` và `chrome.storage.local` của Chrome.

---

## 3. Third-Party Services Used on User Action (Dịch vụ bên thứ ba khi người dùng thao tác)

When you actively use the extension to generate a QR code or look up an account holder name, your browser sends direct HTTPS requests only to the following official VietQR / banking APIs:

Khi bạn chủ động tạo mã QR hoặc tra cứu số tài khoản, trình duyệt chỉ gửi kết nối HTTPS trực tiếp tới các cổng dịch vụ VietQR sau:

1. **`https://api.vietqr.io/v2/banks`**: Fetches the public list of Vietnamese banks and BIN codes.
2. **`https://img.vietqr.io/*`**: Generates the VietQR image from the bank code, account number, optional transfer amount, and transfer note you entered.
3. **`https://openapi.casso.vn/*` / `https://api.vietqr.io/v2/lookup`** *(and optional `https://api.banklookup.net/*` or custom endpoint only if explicitly configured by you)*: Sends the 6-digit bank BIN and account number to retrieve the recipient's account holder name for verification. You can disable automatic account name lookup at any time in the extension's Settings page.

---

## 4. Permissions Explanation (Giải thích quyền truy cập)

- **`storage`**: Used solely to save your bank account presets, preferences, and cached bank list in your browser.
- **`clipboardWrite`**: Used solely when you click the **Copy** buttons to copy the generated QR card image or transfer details to your clipboard.
- **`host_permissions` (`img.vietqr.io`, `api.vietqr.io`, `openapi.casso.vn`)**: Required to render the QR code onto an HTML5 Canvas for clipboard copying and to perform bank list & account holder name lookup without CORS errors.

---

## 5. Data Sharing & Compliance (Chia sẻ dữ liệu & Tuân thủ)

- We **do not** collect browsing history, web page content, cookies, or analytics.
- We **do not** use or transfer user data for serving advertisements, creditworthiness, or lending purposes.
- All code runs locally inside the extension package (`Manifest V3`) with no remotely hosted code.

---

## 6. Contact (Liên hệ)

If you have any questions about this Privacy Policy, please open an issue at our repository:
https://github.com/lukhachyaros/QuickQR/issues
