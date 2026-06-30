# Responsive QA Checklist

Test ở mọi breakpoint trước khi xuất bản. Chạy tự động: `bunx vitest run src/test/responsive.test.tsx`

## Breakpoints kiểm tra

| Thiết bị         | Kích thước  | Tailwind | Ghi chú                            |
| ---------------- | ----------- | -------- | ---------------------------------- |
| Mobile           | 375 × 812   | (default)| iPhone 13/14                        |
| Mobile Large     | 428 × 926   | (default)| iPhone Pro Max                      |
| Tablet           | 768 × 1024  | `md:`    | iPad portrait                       |
| Tablet Landscape | 1024 × 768  | `lg:`    | iPad landscape                      |
| Desktop          | 1280 × 720  | `xl:`    | Laptop                              |
| Desktop Large    | 1920 × 1080 | `2xl:`   | Màn hình lớn                        |

## Checklist thủ công (mỗi breakpoint)

- [ ] Trang chủ `/` không trắng màn, hero render đầy đủ
- [ ] `/auth` form đăng nhập/đăng ký không tràn viewport
- [ ] `/dashboard` sidebar (desktop) / bottom-nav (mobile) hoạt động
- [ ] `/services` lưới dịch vụ chuyển card (mobile) ↔ table (desktop)
- [ ] `/deposit` 3 tab (Bank/Scratch/Gift) cuộn được, QR không bị cắt
- [ ] `/orders` bảng đơn chuyển card view ở < 768px
- [ ] Modal/Dialog không tràn ra ngoài màn hình
- [ ] Floating chat AI không che nút quan trọng
- [ ] Không có lỗi `Importing a module script failed` trong console
- [ ] Không có flicker / màn hình trắng > 1s khi reload

## Test tự động

`src/test/responsive.test.tsx` xác minh:
- viewport set đúng cho 6 breakpoint
- `matchMedia` trả về đúng boolean cho `sm/md/lg/xl`
- Component render không trắng màn ở mọi viewport
- Hàm phân loại device type chính xác

## Bootstrap chống trắng màn

`src/main.tsx` đã có:
1. Loading spinner ngay khi load
2. Auto-unregister service worker + clear cache
3. **Retry import App.tsx 3 lần** với backoff (sửa lỗi "Importing a module script failed")
4. Fallback UI với nút Tải lại trang
