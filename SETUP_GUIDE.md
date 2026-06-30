# Hướng Dẫn Chi Tiết Chạy SMM Panel

## 1. YÊU CẦU HỆ THỐNG

Trước khi bắt đầu, đảm bảo máy tính của bạn có:

- **Node.js:** Phiên bản 18.x hoặc cao hơn
  - Kiểm tra: `node --version`
  - Tải về: https://nodejs.org/

- **Package Manager:** Một trong các công cụ sau:
  - pnpm (khuyến khích) - `npm install -g pnpm`
  - npm (đi kèm Node.js)
  - yarn - `npm install -g yarn`
  - bun - `npm install -g bun`

- **Git:** Để clone repository
  - Kiểm tra: `git --version`
  - Tải về: https://git-scm.com/

- **Editor:** Visual Studio Code (khuyến khích)
  - Tải về: https://code.visualstudio.com/

---

## 2. BƯỚC 1: CLONE/DOWNLOAD MÃ NGUỒN

### Cách A: Từ Git Repository (Khuyến khích)

```bash
# Clone repository
git clone https://github.com/ngockhanhnel/smm-panel.git

# Di chuyển vào thư mục
cd smm-panel

# Kiểm tra nhánh
git branch -a
```

### Cách B: Download File ZIP

1. Tải file ZIP từ repository
2. Giải nén vào thư mục bất kỳ
3. Mở terminal ở thư mục đó

---

## 3. BƯỚC 2: CẤU HÌNH BIẾN MÔI TRƯỜNG

### Tạo file `.env.local`

```bash
# Di chuyển vào thư mục gốc project (nếu chưa có)
cd smm-panel

# Tạo file .env.local
# Trên macOS/Linux:
touch .env.local

# Trên Windows (PowerShell):
New-Item -Path .env.local -ItemType File
```

### Thêm các biến môi trường

Mở file `.env.local` và thêm:

```env
# Supabase Configuration
VITE_SUPABASE_URL=your_supabase_url_here
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here

# API Configuration (nếu có backend riêng)
VITE_API_BASE_URL=http://localhost:3001

# Environment
VITE_ENV=development
```

### Lấy Supabase Credentials

1. Đăng nhập vào https://supabase.com
2. Chọn project của bạn
3. Vào Settings > API
4. Copy:
   - `Project URL` -> VITE_SUPABASE_URL
   - `anon public key` -> VITE_SUPABASE_ANON_KEY

Ví dụ:
```env
VITE_SUPABASE_URL=https://abc123.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 4. BƯỚC 3: CÀI ĐẶT DEPENDENCIES

### Sử dụng pnpm (Khuyến khích)

```bash
# Cài đặt pnpm (nếu chưa có)
npm install -g pnpm

# Cài đặt dependencies
pnpm install

# Kiểm tra quá trình cài đặt
pnpm list
```

### Sử dụng npm

```bash
# Cài đặt dependencies
npm install

# Kiểm tra
npm list
```

### Sử dụng yarn

```bash
yarn install
yarn list
```

**Thời gian:** 2-5 phút tùy vào tốc độ internet

---

## 5. BƯỚC 4: KIỂM TRA CẤU HÌNH

Trước khi chạy, kiểm tra:

```bash
# Kiểm tra file .env.local tồn tại
cat .env.local

# Kiểm tra package.json scripts
cat package.json | grep -A 10 '"scripts"'

# Kiểm tra các file cấu hình chính
ls -la vite.config.ts tailwind.config.ts tsconfig.json
```

---

## 6. BƯỚC 5: CHẠY DEVELOPMENT SERVER

### Bắt đầu dev server

```bash
# Sử dụng pnpm (Khuyến khích)
pnpm dev

# Hoặc sử dụng npm
npm run dev

# Hoặc sử dụng yarn
yarn dev
```

### Kết quả mong đợi

Bạn sẽ thấy output tương tự:

```
VITE v5.0.0 ready in 523 ms

Local:    http://localhost:8080/
press h + enter to show help
```

### Truy cập ứng dụng

- **Dev Server:** http://localhost:8080
- **Admin Panel:** http://localhost:8080/admin (nếu có)
- **Dashboard:** http://localhost:8080/dashboard (sau khi login)

---

## 7. BƯỚC 6: KIỂM TRA VÀ DEBUGGING

### Kiểm tra ứng dụng

1. Mở trình duyệt (Chrome, Firefox, Safari...)
2. Truy cập http://localhost:8080
3. Kiểm tra các tính năng:
   - Landing page hiển thị bình thường
   - Nút "Đăng nhập" / "Bắt đầu ngay" hoạt động
   - Có thể điều hướng đến các trang
   - Theme toggle (sáng/tối) hoạt động

### Nếu gặp lỗi

#### Lỗi: Port 8080 đã được sử dụng

```bash
# Đóng ứng dụng đang chiếm port
# Hoặc sử dụng port khác
pnpm dev -- --port 3000
```

#### Lỗi: SUPABASE_URL is not defined

```bash
# Kiểm tra lại file .env.local
cat .env.local

# Xóa cache và restart
rm -rf node_modules/.vite
pnpm dev
```

#### Lỗi: Module not found

```bash
# Cài đặt lại dependencies
pnpm install --force

# Hoặc xóa và cài lại
rm -rf node_modules pnpm-lock.yaml
pnpm install
```

#### Kiểm tra Console Browser

1. Nhấn F12 hoặc Ctrl+Shift+I
2. Xem tab Console
3. Báo cáo các lỗi đó

---

## 8. BƯỚC 7: BUILD PRODUCTION

### Build ứng dụng

```bash
# Sử dụng pnpm
pnpm build

# Hoặc npm
npm run build

# Hoặc yarn
yarn build
```

### Kết quả

```
dist/
├── index.html
├── chunks/
│   ├── vendor-react-xxx.js
│   ├── vendor-query-xxx.js
│   └── page-services-xxx.js
└── assets/
    └── style-xxx.css
```

### Dung lượng

- Bundle size: ~3.4 MB (gzip ~800KB)
- Tối ưu hóa với code splitting
- Cached chunks cho tốc độ tải nhanh

### Preview build

```bash
# Xem build trước khi deploy
pnpm preview

# Truy cập: http://localhost:4173
```

---

## 9. BƯỚC 8: TRIỂN KHAI (DEPLOYMENT)

### Triển khai trên Vercel (Khuyến khích)

#### A. Qua GitHub

```bash
# 1. Push code lên GitHub
git add .
git commit -m "feat: enhanced SMM panel UI and performance"
git push origin main

# 2. Đăng nhập Vercel
npm install -g vercel
vercel login

# 3. Deploy
vercel
```

#### B. Qua Vercel Dashboard

1. Đăng nhập https://vercel.com
2. Import project từ GitHub
3. Cấu hình environment variables:
   - VITE_SUPABASE_URL
   - VITE_SUPABASE_ANON_KEY
4. Deploy

### Triển khai trên Netlify

```bash
# Cài đặt Netlify CLI
npm install -g netlify-cli

# Deploy
netlify deploy --prod
```

### Triển khai trên Server Riêng

```bash
# 1. SSH vào server
ssh user@your-server.com

# 2. Clone repository
git clone https://github.com/ngockhanhnel/smm-panel.git
cd smm-panel

# 3. Cài đặt dependencies
pnpm install

# 4. Tạo .env.local với production config

# 5. Build
pnpm build

# 6. Chạy static server (ví dụ: nginx)
# Hoặc sử dụng Node.js:
pnpm add -g serve
serve -s dist -l 3000
```

---

## 10. BƯỚC 9: CẤU HÌNH DOMAIN VÀ SSL

### Nếu dùng Vercel

1. Đăng nhập Vercel Dashboard
2. Project Settings > Domains
3. Thêm domain tùy chỉnh
4. SSL tự động

### Nếu dùng Server Riêng

```bash
# Cài đặt Nginx
sudo apt-get install nginx

# Cấu hình Nginx
sudo nano /etc/nginx/sites-available/default

# Thêm cấu hình:
server {
    listen 80;
    server_name your-domain.com;
    
    location / {
        proxy_pass http://localhost:3000;
    }
}

# Restart Nginx
sudo systemctl restart nginx

# Cài đặt SSL (Let's Encrypt)
sudo apt-get install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

---

## 11. CÔNG NHÂN PHÁT TRIỂN HẰNG NGÀY

### Kiểm tra code

```bash
# Lint code
pnpm lint

# Fix linting issues
pnpm lint -- --fix
```

### Format code

```bash
pnpm format
```

### Chạy test (nếu có)

```bash
pnpm test
```

### Tạo branch mới

```bash
git checkout -b feature/your-feature-name
git add .
git commit -m "feat: add your feature"
git push origin feature/your-feature-name
```

---

## 12. CẤU TRÚC THƯ MỤC CHÍNH

```
smm-panel/
├── src/
│   ├── pages/              # Các trang chính
│   │   ├── LandingPage.tsx
│   │   ├── Dashboard.tsx
│   │   ├── Services.tsx
│   │   └── Orders.tsx
│   ├── components/         # Reusable components
│   │   ├── DashboardLayout.tsx
│   │   ├── Header.tsx
│   │   └── Sidebar.tsx
│   ├── lib/               # Utilities & helpers
│   ├── styles/            # CSS files
│   ├── integrations/      # API integrations
│   │   └── supabase/
│   └── App.tsx            # Main app component
├── dist/                  # Production build (sau khi build)
├── .env.local             # Environment variables (local)
├── vite.config.ts         # Vite configuration
├── tailwind.config.ts     # Tailwind CSS config
├── package.json           # Dependencies
└── README.md              # Documentation
```

---

## 13. COMMANDS NHANH

```bash
# Cài đặt lần đầu
pnpm install

# Chạy dev server
pnpm dev

# Build production
pnpm build

# Preview build
pnpm preview

# Lint code
pnpm lint

# Format code
pnpm format

# Deploy (Vercel)
vercel deploy --prod

# Dừng server
Ctrl + C
```

---

## 14. TROUBLESHOOTING

| Lỗi | Giải pháp |
|-----|----------|
| Port đã được sử dụng | `pnpm dev -- --port 3000` |
| Module not found | `pnpm install --force` |
| Supabase connection error | Kiểm tra `.env.local` credentials |
| Build fail | `pnpm lint --fix && pnpm build` |
| Hot reload không hoạt động | Tắt và khởi động lại `pnpm dev` |

---

## 15. LIÊN HỆ HỖ TRỢ

Nếu gặp vấn đề:

1. Kiểm tra logs trong terminal
2. Mở browser console (F12) xem errors
3. Xem file `.env.local` có đúng không
4. Restart dev server
5. Xóa node_modules và cài lại: `pnpm install --force`

---

## 16. NEXT STEPS

Sau khi chạy thành công:

1. Thay đổi các thông tin trong Admin Panel
2. Tạo các dịch vụ (Services)
3. Cấu hình Supabase database
4. Thiết lập thanh toán (nếu cần)
5. Deploy lên production
6. Theo dõi analytics và logs
7. Cập nhật/phát triển tính năng mới
