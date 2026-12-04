# QuickQR Bank

Chrome Extension (Manifest V3) giúp tạo nhanh mã QR chuyển khoản ngân hàng Việt Nam (chuẩn VietQR), **tự động tra cứu tên chủ tài khoản ngân hàng (NAPAS 247)** và chia tiền nhóm chỉ trong vài giây.

## Tính năng nổi bật

- **Tự động tra cứu Tên chủ tài khoản (NAPAS 247 / VietQR)**:
  - Chỉ cần chọn **Ngân hàng** (Dropdown có tìm kiếm nhanh kèm logo, tên ngắn, mã BIN) và nhập **Số tài khoản** → tự động tra cứu ra **Tên chủ tài khoản** (debounce 600ms, hỗ trợ hủy request cũ bằng `AbortController`).
  - Kiến trúc **Adapter + Fallback** chạy qua Background Service Worker (`background.js`), tích hợp sẵn provider mặc định chạy ngay lập tức và hỗ trợ cấu hình API Key riêng (Casso Open Platform, VietQR Lookup API, BankLookup, Custom Proxy).
- **Tạo QR tức thì**: Tự động cập nhật mã QR khi thay đổi tài khoản, số tiền hoặc nội dung (debounce 300ms).
- **Nhập tiền thông minh**: Tự động định dạng dấu chấm hàng nghìn, có các nút chọn nhanh `50k`, `100k`, `200k`, `500k`.
- **Copy ảnh QR đẹp**: Render ảnh PNG bằng Canvas (nền trắng, bo góc, kèm tên ngân hàng, STK, chủ TK, số tiền, nội dung) và copy thẳng vào clipboard. Hỗ trợ tải ảnh PNG và copy thông tin dạng văn bản.
- **Chia tiền nhóm**: Tự động chia đều, xử lý số dư lẻ, tùy chọn làm tròn lên `1.000đ`, tùy chọn "Mình trả trước" và tạo QR riêng cho từng người.
- **Quản lý nhiều tài khoản**: Thêm, sửa, xóa tài khoản ngân hàng, chọn tài khoản mặc định, chọn mẫu VietQR (`compact2`, `compact`, `qr_only`, `print`) có xem trước (Preview).
- **Tiện lợi**: Hỗ trợ Dark Mode theo hệ thống, lưu qua `chrome.storage.sync`, phím tắt mở nhanh `Alt+Q`.

## Cài đặt (Load Unpacked)

1. Clone hoặc tải thư mục dự án về máy:
   ```bash
   git clone https://github.com/lukhachyaros/QuickQR.git
   ```
2. Mở Chrome và truy cập `chrome://extensions/`.
3. Bật **Developer mode** (Chế độ dành cho nhà phát triển) ở góc trên bên phải.
4. Nhấn **Load unpacked** và chọn thư mục `QuickQR`.
5. Nhấn icon **QuickQR Bank** hoặc phím tắt **`Alt+Q`** để sử dụng.

## Cấu trúc thư mục

```text
QuickQR/
├── manifest.json
├── background.js        (Service Worker: cache 76 ngân hàng VietQR & Adapter tra cứu STK)
├── icons/
│   ├── icon.svg
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── shared/
│   ├── banks.js         (Searchable Bank Combobox & danh sách ngân hàng VietQR)
│   └── utils.js         (Canvas QR, Clipboard, Controller tự động tra cứu STK)
├── popup/
│   ├── popup.html       (3 tab: Tạo QR | Tra cứu STK | Chia tiền)
│   ├── popup.css
│   └── popup.js
└── options/
    ├── options.html     (Quản lý tài khoản tự động tra cứu & Cấu hình API Key nâng cao)
    ├── options.css
    └── options.js
```
