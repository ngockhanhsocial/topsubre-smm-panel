# Khắc Phục Sự Cố - SMM Panel

## Lỗi Phổ Biến & Cách Giải Quyết

### 1. "Cannot find module" hoặc "Module not found"

**Triệu chứng:**
```
Error: Cannot find module '@supabase/supabase-js'
Error: Module not found: Error: Can't resolve 'react'
```

**Nguyên nhân:**
- Dependencies chưa được cài đặt
- Package bị thiếu hoặc bị xóa

**Giải pháp:**

```bash
# Cách 1: Cài đặt lại (nhanh)
npm install

# Cách 2: Force reinstall (khi cách 1 không hoạt động)
npm install --force

# Cách 3: Xóa và cài lại từ đầu (toàn bộ)
rm -rf node_modules package-lock.json
npm install

# Cách 4: Xóa cache npm
npm cache clean --force
npm install
```

---

### 2. "SUPABASE_URL is not defined" hoặc ".env not loaded"

**Triệu chứng:**
```
Error: VITE_SUPABASE_URL is not defined
Error: Cannot read property 'url' of undefined
```

**Nguyên nhân:**
- File `.env.local` không tồn tại
- Credentials sai
- File `.env.local` không được load

**Giải pháp:**

```bash
# Bước 1: Kiểm tra file .env.local tồn tại
cat .env.local

# Nếu không tồn tại, tạo file
touch .env.local
```

Mở `.env.local` và đảm bảo có:
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

Nếu vẫn không hoạt động:

```bash
# Bước 2: Dừng dev server
Ctrl + C

# Bước 3: Xóa cache Vite
rm -rf node_modules/.vite

# Bước 4: Restart server
npm run dev
```

**Kiểm tra credentials Supabase:**
1. Vào https://supabase.com
2. Chọn project của bạn
3. Settings > API
4. Copy Project URL và anon public key
5. Dán vào `.env.local`

---

### 3. "Port 8080 already in use" hoặc "Port 8080 is in use"

**Triệu chứng:**
```
error: listen EADDRINUSE :::8080
Port 8080 is already in use
```

**Nguyên nhân:**
- Ứng dụng khác đang chạy trên port 8080
- Dev server cũ chưa được dừng hết

**Giải pháp:**

Cách 1: Dùng port khác
```bash
npm run dev -- --port 3000
# Hoặc port khác: 3001, 5000, ...
```

Cách 2: Tìm và kill process
```bash
# macOS/Linux - Xem ai dùng port 8080
lsof -i :8080

# Windows - Xem ai dùng port 8080
netstat -ano | findstr :8080

# Kill process đó (macOS/Linux)
kill -9 <PID>

# Kill process đó (Windows)
taskkill /PID <PID> /F
```

---

### 4. "Build failed" hoặc "Build error"

**Triệu chứng:**
```
Error during build:
TypeError: Cannot read property 'x' of undefined
```

**Nguyên nhân:**
- Lỗi TypeScript
- Lỗi import file
- Syntax error

**Giải pháp:**

```bash
# Bước 1: Kiểm tra lint errors
npm run lint

# Bước 2: Fix linting issues
npm run lint -- --fix

# Bước 3: Thử build lại
npm run build

# Nếu vẫn lỗi, xem lỗi chi tiết
npm run build 2>&1 | head -50
```

Nếu build thất bại, hãy xem dòng chứa "error" trong terminal, tìm file và dòng bị lỗi.

---

### 5. "Hot reload không hoạt động"

**Triệu chứng:**
- Sửa file nhưng browser không update
- Phải refresh manual (F5)

**Nguyên nhân:**
- Vite dev server bị gián đoạn
- File watch bị lỗi
- Module cache

**Giải pháp:**

```bash
# Cách 1: Restart dev server
Ctrl + C
npm run dev

# Cách 2: Xóa .vite cache
rm -rf node_modules/.vite
npm run dev

# Cách 3: Kiểm tra file được sửa đúng không
# Đảm bảo file được lưu (Ctrl+S)
```

---

### 6. "Blank page" hoặc "White screen"

**Triệu chứng:**
- App tải nhưng không hiển thị gì
- Hoàn toàn trắng

**Nguyên nhân:**
- App crash
- JavaScript error
- Routing issue

**Giải pháp:**

```bash
# Bước 1: Mở browser console
F12 (hoặc Ctrl+Shift+I)

# Bước 2: Xem tab "Console"
# Tìm các dòng màu đỏ (error)

# Bước 3: Báo cáo error

# Bước 4: Thử các điều sau
- Refresh page (Ctrl+Shift+R hoặc Cmd+Shift+R)
- Xóa browser cache
- Restart dev server
```

---

### 7. "Blocked request" hoặc CORS error

**Triệu chứng:**
```
Blocked request. This host ("sb-3fippyqxlor5.vercel.run") is not allowed.
```

**Nguyên nhân:**
- Vite server không allow host này
- Supabase URL không được whitelist

**Giải pháp:**

File `vite.config.ts` đã được fix. Nếu vẫn bị lỗi:

```bash
# Dừng dev server
Ctrl + C

# Xóa cache
rm -rf node_modules/.vite

# Restart
npm run dev
```

Hoặc thêm vào `vite.config.ts`:
```typescript
server: {
  allowedHosts: [
    "sb-3fippyqxlor5.vercel.run",
    "localhost",
    "127.0.0.1",
  ],
}
```

---

### 8. "Login không hoạt động"

**Triệu chứng:**
- Click login không có gì xảy ra
- Error trong console

**Nguyên nhân:**
- Supabase chưa cấu hình
- Credentials sai
- API call thất bại

**Giải pháp:**

```bash
# Bước 1: Kiểm tra .env.local
cat .env.local

# Bước 2: Kiểm tra credentials
# Vào https://supabase.com > Settings > API
# Copy lại VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY

# Bước 3: Update .env.local

# Bước 4: Restart dev server
Ctrl + C
npm run dev
```

Xem browser console (F12) để tìm lỗi cụ thể.

---

### 9. "Database connection error"

**Triệu chứng:**
```
Error connecting to database
Failed to connect to Supabase
```

**Nguyên nhân:**
- Supabase server down
- Network issue
- Credentials sai

**Giải pháp:**

```bash
# Bước 1: Kiểm tra internet connection
ping google.com

# Bước 2: Kiểm tra Supabase status
# Vào https://status.supabase.com/

# Bước 3: Kiểm tra credentials lại
# Vào https://supabase.com > Project Settings

# Bước 4: Kiểm tra RLS policies
# Database > Tables > RLS Policies
# Đảm bảo policies allow public access (nếu cần)
```

---

### 10. "npm command not found"

**Triệu chứng:**
```
npm: command not found
```

**Nguyên nhân:**
- Node.js chưa cài
- PATH không đúng

**Giải pháp:**

```bash
# Kiểm tra Node.js
node --version
npm --version

# Nếu không có, cài Node.js từ
https://nodejs.org/

# Sau khi cài, restart terminal
# Sau đó test lại
node --version
npm --version
```

---

### 11. "Cannot read property of undefined"

**Triệu chứng:**
```
TypeError: Cannot read property 'url' of undefined
Cannot read properties of undefined (reading 'data')
```

**Nguyên nhân:**
- Variable null/undefined
- API response sai format
- Supabase không loaded

**Giải pháp:**

```bash
# Bước 1: Check console (F12)
# Xem line số bao nhiêu

# Bước 2: Mở file đó
# Thêm null check hoặc default value

# Ví dụ:
const data = response?.data || [];

# Bước 3: Restart dev server
npm run dev
```

---

### 12. "Git merge conflict"

**Triệu chứng:**
```
Merge conflict in package.json
<<<<<<< HEAD
```

**Giải pháp:**

```bash
# Xem conflicts
git status

# Edit file bị conflict
# Xóa <<<<<<, ======, >>>>>>

# Sau đó
git add .
git commit -m "resolve conflicts"
git push
```

---

### 13. "Too many open files" (Linux)

**Triệu chứng:**
```
Error: EMFILE: too many open files
```

**Giải pháp:**

```bash
# Tăng limit
ulimit -n 65536

# Hoặc edit /etc/security/limits.conf
```

---

### 14. "Memory leak" hoặc "Out of memory"

**Triệu chứng:**
```
JavaScript heap out of memory
Fatal error: CALL_AND_RETRY_LAST Allocation failed
```

**Giải pháp:**

```bash
# Tăng Node memory limit
NODE_OPTIONS="--max-old-space-size=4096" npm run build

# Hoặc setup permanent
export NODE_OPTIONS="--max-old-space-size=4096"
```

---

## Checklist Debugging

1. Xem browser console (F12 > Console)
2. Xem terminal output
3. Kiểm tra .env.local
4. Restart dev server (Ctrl+C, npm run dev)
5. Clear cache (rm -rf node_modules/.vite)
6. Reload page (Ctrl+Shift+R)
7. Xem network tab (F12 > Network)
8. Kiểm tra Supabase status
9. Xem git log (git log --oneline)
10. Test trên branch khác

---

## Khi nào cần Help

Nếu vấn đề vẫn không giải quyết được, cung cấp:

1. Full error message từ terminal
2. Browser console error (F12)
3. Output của: `npm run lint`
4. Output của: `npm run build`
5. File .env.local (không include secrets!)
6. Node version: `node --version`
7. npm version: `npm --version`
8. OS (Windows/Mac/Linux)
9. Steps để reproduce lỗi

---

## Preventive Maintenance

```bash
# Hàng tuần
npm update
npm audit

# Hàng tháng
npm audit fix

# Hàng quý
rm -rf node_modules
npm install
npm run build
```

---

**Lưu ý:** Nếu đã thử tất cả cách mà vẫn không được, hãy:
1. Xóa toàn bộ project
2. Clone/download lại fresh
3. Làm theo hướng dẫn từ đầu
