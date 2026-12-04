#!/usr/bin/env bash
# دوبار کلیک در macOS — همان اجرای start-local.sh
cd "$(dirname "$0")" || exit 1
exec ./start-local.sh "$@"
