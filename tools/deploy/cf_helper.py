#!/usr/bin/env python3
"""کمک‌کننده‌های انتشار روی Cloudflare برای GitHub Actions.

هر زیرفرمان یک کار کوچک و قابل آزمون انجام می‌دهد تا فایل workflow ساده بماند:

  python3 tools/deploy/cf_helper.py account accounts.json
      شناسهٔ حساب را از پاسخ /accounts برمی‌گرداند؛ اگر بیش از یک حساب بود، خالی.

  python3 tools/deploy/cf_helper.py d1-id dbs.txt dama
      شناسهٔ پایگاه داده با نام داده‌شده را از خروجی JSON برمی‌گرداند.

  python3 tools/deploy/cf_helper.py set-db wrangler.toml <uuid>
      مقدار database_id را در wrangler.toml جایگزین می‌کند.

  python3 tools/deploy/cf_helper.py worker-url deploy.log
      اولین نشانی workers.dev را از لاگ deploy بیرون می‌کشد.
"""
import json
import pathlib
import re
import sys
from urllib.parse import urlparse


def _load_json_tail(path):
    """wrangler گاهی خطوط تزئینی پیش از JSON چاپ می‌کند؛ از اولین [ یا { شروع می‌کنیم."""
    try:
        raw = pathlib.Path(path).read_text(encoding="utf-8")
    except OSError:
        return None
    starts = [i for i in (raw.find("["), raw.find("{")) if i >= 0]
    if not starts:
        return None
    try:
        return json.loads(raw[min(starts):])
    except json.JSONDecodeError:
        return None


def account_id(path):
    data = _load_json_tail(path) or {}
    rows = data.get("result") if isinstance(data, dict) else data
    if not isinstance(rows, list) or len(rows) != 1:
        return ""
    return str(rows[0].get("id") or "")


def d1_id(path, name):
    data = _load_json_tail(path)
    if not isinstance(data, list):
        return ""
    for row in data:
        if isinstance(row, dict) and row.get("name") == name:
            return str(row.get("uuid") or "")
    return ""


def set_db(path, uuid):
    p = pathlib.Path(path)
    text = p.read_text(encoding="utf-8")
    new, count = re.subn(r'database_id\s*=\s*"[^"]*"', f'database_id = "{uuid}"', text, count=1)
    if count != 1:
        raise SystemExit("database_id not found in wrangler.toml")
    p.write_text(new, encoding="utf-8")
    return uuid


def worker_url(path):
    try:
        text = pathlib.Path(path).read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""
    for match in re.finditer(r"https://[A-Za-z0-9._-]+\.workers\.dev", text):
        if urlparse(match.group(0)).hostname:
            return match.group(0)
    return ""


def main(argv):
    if len(argv) < 2:
        print(__doc__, file=sys.stderr)
        return 2
    cmd, args = argv[1], argv[2:]
    if cmd == "account" and args:
        print(account_id(args[0]))
    elif cmd == "d1-id" and len(args) >= 2:
        print(d1_id(args[0], args[1]))
    elif cmd == "set-db" and len(args) >= 2:
        print(set_db(args[0], args[1].strip()))
    elif cmd == "worker-url" and args:
        print(worker_url(args[0]))
    else:
        print(__doc__, file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
