# Hướng Dẫn Chạy Nhanh - SMM Panel

## Chạy trên máy tính của bạn (5 phút)

### Bước 1: Chuẩn bị

Cài đặt Node.js từ: https://nodejs.org/ (chọn LTS)

Kiểm tra đã cài chưa:
```bash
node --version
```

### Bước 2: Tải mã nguồn

Nếu chưa có, clone repository:
```bash
git clone https://github.com/ngockhanhnel/smm-panel.git
cd smm-panel
```

Hoặc download ZIP rồi giải nén

### Bước 3: Cấu hình Supabase

1. Đăng nhập: https://supabase.com
2. Tạo hoặc chọn project
3. Vào Settings > API
4. Tạo file `.env.local` trong thư mục gốc

Nội dung file `.env.local`:
```
VITE_SUPABASE_URL=your_url_here
VITE_SUPABASE_ANON_KEY=your_key_here
```

**Thay thế:**
- `your_url_here` = Project URL từ Supabase (ví dụ: `https://abc123.supabase.co`)
- `your_key_here` = anon public key từ Supabase

### Bước 4: Cài đặt & Chạy

```bash
# Cài dependencies (lần đầu - chạy 1 lần)
npm install

# Chạy development server
npm run dev
```

Truy cập: http://localhost:8080

### Bước 5: Kiểm tra

- Trang landing hiển thị đúng không?
- Có thể click các button không?
- Theme toggle hoạt động không?

Nếu thành công → App đang chạy!

---

## Build production

```bash
# Build
npm run build

# Preview build
npm run preview
```

Truy cập: http://localhost:4173

---

## Các lỗi thường gặp & Giải pháp

| Lỗi | Giải pháp |
|-----|----------|
| "Cannot find module" | `npm install` |
| "SUPABASE_URL is undefined" | Kiểm tra `.env.local` |
| "Port 8080 already in use" | `npm run dev -- --port 3000` |
| App không hiển thị | F12 > Console, xem error |
| Bị "Blocked request" | Kiểm tra `vite.config.ts` `allowedHosts` |

---

## Commands Chính

```bash
npm install         # Cài dependencies
npm run dev         # Chạy dev server
npm run build       # Build production
npm run preview     # Xem build
npm run lint        # Kiểm tra code
```

---

## Cấu trúc Thư Mục

```
smm-panel/
├── src/pages/          # Các trang (Landing, Dashboard, Services...)
├── src/components/     # React components
├── src/integrations/   # Supabase config
├── .env.local          # Config local (TẠO BẰNG TAY)
├── vite.config.ts      # Cấu hình Vite
└── package.json        # Dependencies
```

---

## Để ý

1. Luôn tạo file `.env.local` (không commit lên GitHub)
2. Credentials trong `.env.local` không chia sẻ
3. Dev server auto reload khi sửa file
4. Nhấn Ctrl+C để dừng server

---

## Triển khai (Deploy)

### Lên Vercel (Nhanh & Miễn phí)

```bash
npm install -g vercel
vercel deploy --prod
```

### Hoặc vào https://vercel.com và import từ GitHub

---

**Bài viết này là phiên bản rút gọn. Xem `SETUP_GUIDE.md` để chi tiết hơn.**
