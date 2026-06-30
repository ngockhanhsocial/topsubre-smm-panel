#!/bin/bash

# SMM Panel - Quick Start Script
# Chạy script này để thiết lập nhanh

set -e  # Dừng nếu có lỗi

echo "=========================================="
echo "SMM Panel - Quick Start Setup"
echo "=========================================="
echo ""

# Bước 1: Kiểm tra Node.js
echo "[1/5] Checking Node.js..."
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js không được cài đặt!"
    echo "Tải từ: https://nodejs.org/"
    exit 1
fi
echo "OK: Node.js $(node --version)"

# Bước 2: Kiểm tra pnpm
echo ""
echo "[2/5] Checking package manager..."
if ! command -v pnpm &> /dev/null; then
    echo "Installing pnpm..."
    npm install -g pnpm
fi
echo "OK: pnpm $(pnpm --version)"

# Bước 3: Kiểm tra .env.local
echo ""
echo "[3/5] Checking environment variables..."
if [ ! -f ".env.local" ]; then
    echo "ERROR: .env.local không tồn tại!"
    echo ""
    echo "Tạo file .env.local và thêm:"
    echo "VITE_SUPABASE_URL=your_url_here"
    echo "VITE_SUPABASE_ANON_KEY=your_key_here"
    echo ""
    exit 1
fi
echo "OK: .env.local found"

# Bước 4: Cài đặt dependencies
echo ""
echo "[4/5] Installing dependencies..."
pnpm install
echo "OK: Dependencies installed"

# Bước 5: Build check
echo ""
echo "[5/5] Verifying build..."
pnpm build > /dev/null 2>&1
echo "OK: Build successful"

echo ""
echo "=========================================="
echo "Setup completed successfully!"
echo "=========================================="
echo ""
echo "Bước tiếp theo:"
echo "  pnpm dev          - Chạy development server"
echo "  pnpm build        - Build production"
echo "  pnpm preview      - Preview build"
echo "  pnpm lint         - Check code quality"
echo ""
echo "Server sẽ chạy tại: http://localhost:8080"
echo ""
