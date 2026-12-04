#!/usr/bin/env bash
# راه‌اندازی محلی سایت داما — Linux و macOS
# استفاده: ./start-local.sh            (اجرای کامل؛ اگر Node قدیمی بود، پیش‌نمایش)
#          ./start-local.sh --static   (فقط پیش‌نمایش استاتیک)
set -e
cd "$(dirname "$0")"

if command -v node >/dev/null 2>&1; then
  exec node tools/local/start.mjs "$@"
fi

echo "Node.js نصب نیست؛ پیش‌نمایش استاتیک سایت با Python اجرا می‌شود."
if command -v python3 >/dev/null 2>&1; then
  cd site && exec python3 -m http.server "${PORT:-8000}"
elif command -v python >/dev/null 2>&1; then
  cd site && exec python -m http.server "${PORT:-8000}"
fi

echo "هیچ‌کدام از Node.js یا Python پیدا نشد. Node.js را از https://nodejs.org نصب کنید."
exit 1
