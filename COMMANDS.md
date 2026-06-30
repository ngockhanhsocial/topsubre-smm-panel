# Danh Sách Lệnh - SMM Panel

## Phát Triển

```bash
# Chạy development server
npm run dev
pnpm dev
yarn dev

# Dev server chạy tại: http://localhost:8080
# Auto reload khi sửa file
# Nhấn Ctrl+C để dừng
```

```bash
# Chạy dev trên port khác
npm run dev -- --port 3000
pnpm dev -- --port 3000
```

---

## Build & Preview

```bash
# Build production
npm run build
pnpm build
yarn build

# Kết quả: folder dist/
# Chạy ~30-60 giây
```

```bash
# Xem preview build trước khi deploy
npm run preview
pnpm preview
yarn preview

# Chạy tại: http://localhost:4173
```

---

## Kiểm Tra Mã

```bash
# Lint (kiểm tra code quality)
npm run lint
pnpm lint
yarn lint

# Fix linting errors
npm run lint -- --fix
pnpm lint --fix
```

```bash
# Format code
npm run format
pnpm format
yarn format
```

---

## Dependencies

```bash
# Cài đặt tất cả packages từ package.json
npm install
pnpm install
yarn install

# Cài packages lần đầu (sau khi clone)
npm install --force
pnpm install --force
yarn install --force
```

```bash
# Cài một package mới
npm install package-name
pnpm add package-name
yarn add package-name

# Cài package dev dependency
npm install --save-dev package-name
pnpm add -D package-name
yarn add --dev package-name
```

```bash
# Xóa toàn bộ node_modules & lock file, cài lại
rm -rf node_modules package-lock.json
npm install

# Hoặc (pnpm)
rm -rf node_modules pnpm-lock.yaml
pnpm install
```

---

## Git Commands

```bash
# Kiểm tra status
git status
git status -s  # ngắn gọn

# Xem những thay đổi
git diff
git diff --cached

# Thêm files để commit
git add .              # tất cả
git add src/           # folder
git add file.tsx       # file cụ thể

# Commit
git commit -m "feat: add new feature"

# Push lên server
git push
git push origin main
git push origin feature-branch

# Pull từ server
git pull
git pull origin main

# Tạo branch mới
git checkout -b feature/new-feature
git switch -c feature/new-feature  # Git 2.23+

# Chuyển sang branch khác
git checkout main
git switch main  # Git 2.23+

# Xem branches
git branch
git branch -a  # cả local và remote
```

---

## Supabase CLI (Optional)

```bash
# Cài đặt Supabase CLI
npm install -g supabase

# Đăng nhập
supabase login

# Pull schema từ server
supabase db pull

# Push migrations
supabase db push

# Tạo migration mới
supabase migration new migration_name
```

---

## Vercel Deploy

```bash
# Cài Vercel CLI
npm install -g vercel

# Đăng nhập
vercel login

# Deploy production
vercel --prod
vercel deploy --prod

# Deploy staging
vercel

# Xem logs
vercel logs
```

---

## Netlify Deploy

```bash
# Cài Netlify CLI
npm install -g netlify-cli

# Đăng nhập
netlify login

# Deploy
netlify deploy --prod

# Xem dashboard
netlify open
```

---

## Kiểm Tra Hệ Thống

```bash
# Node version
node --version
node -v

# npm version
npm --version
npm -v

# pnpm version
pnpm --version

# Git version
git --version

# Cả vấn đề paths
which node
which npm
which git
```

---

## Dọn Dẹp

```bash
# Xóa dist folder
rm -rf dist

# Xóa node_modules
rm -rf node_modules

# Xóa .vite cache
rm -rf node_modules/.vite

# Xóa tất cả cộng thêm lock files
rm -rf dist node_modules *.lock
```

---

## Debugging

```bash
# Xem tất cả npm scripts
npm run
pnpm run

# Chạy lệnh với verbose output
npm run dev -- --debug
npm run build -- --debug

# Xem npm config
npm config list

# Clear npm cache
npm cache clean --force
```

---

## Terminal Shortcuts

```bash
# Dừng ứng dụng
Ctrl + C

# Xóa dòng hiện tại
Ctrl + U

# Xóa từ cuối đến con trỏ
Ctrl + K

# Tìm lệnh trước
Up Arrow hoặc Ctrl + P

# Autocomplete
Tab (hoặc Tab x2 để xem options)

# Clear terminal
clear (macOS/Linux)
cls (Windows)
```

---

## Useful Commands

```bash
# Xem port 8080 đang dùng bởi ai
# macOS/Linux
lsof -i :8080

# Windows
netstat -ano | findstr :8080

# Kill process (macOS/Linux)
kill -9 PID

# Kill process (Windows)
taskkill /PID <PID> /F
```

---

## Environment Variables

```bash
# Xem .env.local content
cat .env.local

# Set environment variable (temporary, session chỉ)
export VITE_SUPABASE_URL="..."
set VITE_SUPABASE_URL="..."  # Windows

# Xóa environment variable
unset VITE_SUPABASE_URL
```

---

## Performance Check

```bash
# Kiểm tra bundle size
npm run build
# Xem output, tìm "dist" size

# Analyze bundle (nếu có plugin)
pnpm run analyze

# Check dependencies
npm ls
pnpm list
```

---

## Troubleshooting Commands

```bash
# Rebuild all
pnpm install --force && pnpm build

# Clear everything and start fresh
rm -rf dist node_modules pnpm-lock.yaml .vite
pnpm install
pnpm dev

# Verify installation
npm list -g vercel
npm list -g pnpm
```

---

## Notes

- Thay `npm` thành `pnpm` hoặc `yarn` tùy theo công cụ của bạn
- Lệnh Windows khác với macOS/Linux, điều chỉnh theo nhu cầu
- `Ctrl+C` để dừng bất kỳ process nào
- Luôn backup code trước khi xóa files
