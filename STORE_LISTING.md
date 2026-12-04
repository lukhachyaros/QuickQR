# Hướng dẫn Đăng tải lên Chrome Web Store (Store Listing Guide)

Tài liệu này chứa sẵn toàn bộ nội dung chuẩn hóa theo **Chrome Web Store Developer Program Policies** để bạn copy-paste trực tiếp vào [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

---

## 1. File Upload lên Store

Upload file nén đã được đóng gói sẵn tại:
- `dist/QuickQR-Bank-v1.1.0.zip`
*(Nếu bạn chỉnh sửa thêm code sau này, chạy `python scripts/build_zip.py` để tạo lại file `.zip` sạch).*

---

## 2. Tab "Store Listing" (Thông tin hiển thị trên cửa hàng)

- **Title (Tên tiện ích):** `QuickQR Bank`
- **Summary (Mô tả ngắn - dưới 132 ký tự):**
  `Tạo nhanh mã QR chuyển khoản ngân hàng Việt Nam (VietQR), tự động tra cứu tên chủ tài khoản và chia tiền nhóm.`
- **Category (Danh mục):** `Productivity` → `Workflow & Planning` (hoặc `Tools`)
- **Language (Ngôn ngữ):** `Tiếng Việt (Vietnamese)`

### Detailed Description (Mô tả chi tiết - Copy & Paste):
```text
QuickQR Bank giúp bạn tạo mã QR chuyển khoản ngân hàng Việt Nam (chuẩn VietQR / NAPAS 247) chỉ trong vài giây và copy ảnh thẻ QR sắc nét để dán thẳng vào Zalo, Messenger, Telegram, Slack...

✨ TÍNH NĂNG NỔI BẬT

1. Tạo mã VietQR tức thì
• Chọn nhanh từ danh sách tài khoản cá nhân/công việc đã lưu.
• Nhập số tiền tự động phân cách hàng nghìn kèm các nút chọn nhanh (50k, 100k, 200k, 500k).
• Tự động chuẩn hóa nội dung chuyển khoản tiếng Việt không dấu theo chuẩn ngân hàng.

2. Copy thẻ ảnh QR chuyên nghiệp vào Clipboard
• Tự động vẽ thẻ ảnh PNG bo góc nền trắng gồm: Mã QR + Tên ngân hàng + Số tài khoản + Chủ tài khoản + Số tiền + Nội dung.
• Bấm 1 nút rồi nhấn Ctrl+V (hoặc Cmd+V) dán trực tiếp vào khung chat mà không cần lưu file trung gian.
• Hỗ trợ tải ảnh PNG về máy hoặc copy thông tin dạng văn bản.

3. Tự động tra cứu Tên chủ tài khoản (NAPAS 247)
• Chọn ngân hàng (hỗ trợ tìm kiếm nhanh hơn 70 ngân hàng kèm logo, mã BIN) và nhập số tài khoản — tự động hiển thị tên chủ tài khoản viết hoa chuẩn ngân hàng để chống chuyển nhầm.
• Hỗ trợ cấu hình API Key riêng (Casso Open Platform, VietQR Lookup, BankLookup, Custom Proxy) hoặc bật/tắt tra cứu bất kỳ lúc nào trong Cài đặt.

4. Chia tiền nhóm thông minh
• Nhập tổng hóa đơn và số người → tự động chia đều, xử lý số dư lẻ chính xác hoặc làm tròn lên 1.000đ.
• Tùy chọn trừ phần người trả trước và tạo mã QR riêng cho từng thành viên kèm nội dung tự động.

5. Gọn nhẹ & Riêng tư tuyệt đối
• Mở siêu nhanh bằng phím tắt Alt+Q, hỗ trợ giao diện Sáng / Tối (Dark Mode) tự động theo hệ thống.
• Không thu thập lịch sử duyệt web, không quảng cáo, dữ liệu tài khoản chỉ lưu trên trình duyệt của bạn (Chrome Sync).
```

### Hình ảnh bắt buộc trên Store Listing:
- **Screenshots (Ảnh chụp màn hình):** Chrome Web Store yêu cầu tối thiểu **1 ảnh** kích thước chuẩn **`1280x800` px** hoặc **`640x400` px** (PNG hoặc JPEG 24-bit không alpha). Bạn chỉ cần mở Popup + trang Cài đặt trên nền trình duyệt đẹp, chụp màn hình và crop đúng `1280x800` px để tải lên.

---

## 3. Tab "Privacy Practices" (Khai báo Quyền & Bảo mật — Rất quan trọng để duyệt nhanh!)

Hãy copy các câu giải trình bằng tiếng Anh bên dưới dán vào đúng từng ô cho đội ngũ Reviewer của Google:

### Single Purpose Description (Mục đích duy nhất):
```text
Generate Vietnamese bank transfer QR codes (VietQR), verify recipient bank account holder names, and copy formatted QR payment cards to the clipboard.
```

### Permission Justifications (Giải trình quyền truy cập):

- **`storage` justification:**
  ```text
  Used to store the user's saved bank account presets, QR template preferences, lookup toggle setting, and cached public bank list locally in chrome.storage.sync and chrome.storage.local.
  ```

- **`clipboardWrite` justification:**
  ```text
  Used only upon explicit user click on the Copy buttons to copy the rendered PNG QR payment card or bank transfer text details directly to the system clipboard.
  ```

- **Host permissions (`img.vietqr.io`, `api.vietqr.io`, `openapi.casso.vn`) justification:**
  ```text
  Required to fetch the public list of Vietnamese banks (api.vietqr.io), fetch generated VietQR images onto an HTML5 Canvas without CORS tainting so the user can copy/download the QR card (img.vietqr.io), and look up recipient bank account holder names when the user enters an account number (openapi.casso.vn / api.vietqr.io).
  ```

- **Optional host permissions (`api.banklookup.net`) justification:**
  ```text
  Requested at runtime only if an advanced user explicitly configures their own BankLookup API credentials in the extension's Options page.
  ```

- **Are you using remote code?**
  Chọn: **`No, I am not using Remote code`**

### Data Usage Checkboxes (Khai báo sử dụng dữ liệu):
1. Trong danh sách loại dữ liệu:
   - Tích chọn **`Financial and payment information`** *(vì người dùng nhập số tài khoản ngân hàng để tạo QR / tra cứu tên người nhận)*. Không tích các mục khác (như Web history, Location, Health...).
2. Tích đủ **3 ô cam kết bắt buộc (Certifications)** ở cuối trang:
   - `[x]` I do not sell or transfer user data to third parties, outside of the approved use cases.
   - `[x]` I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
   - `[x]` I do not use or transfer user data to determine creditworthiness or for lending purposes.
3. **Privacy Policy URL:**
   - Bật GitHub Pages cho repo `lukhachyaros/QuickQR` (Settings → Pages → Deploy from branch `main` `/root`) rồi điền link:
     `https://lukhachyaros.github.io/QuickQR/PRIVACY_POLICY`
   - Hoặc dùng trang công khai chứa nội dung từ file `PRIVACY_POLICY.md`.
