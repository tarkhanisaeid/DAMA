#!/usr/bin/env python3
"""تشخیص وضعیت انتشار Cloudflare — بدون نمایش مقدار توکن.

  CLOUDFLARE_API_TOKEN=... python3 tools/deploy/doctor.py
  python3 tools/deploy/doctor.py --token-file .cf_token

خروجی می‌گوید توکن هست یا نه، معتبر است یا نه، حساب و پایگاه دادهٔ dama پیدا می‌شود یا نه.
مقدار توکن هرگز چاپ نمی‌شود؛ فقط طول و وضعیت آن.
"""
import argparse
import json
import os
import pathlib
import sys
import urllib.error
import urllib.request

API = "https://api.cloudflare.com/client/v4"


def call(token, path, method="GET"):
    req = urllib.request.Request(f"{API}{path}", method=method)
    req.add_header("Authorization", f"Bearer {token}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=25) as res:
            return res.status, json.loads(res.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8"))
        except Exception:
            return e.code, {"success": False, "errors": [{"message": "unreadable body"}]}
    except Exception as e:
        return 0, {"success": False, "errors": [{"message": str(e)}]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--token-file", default="")
    args = ap.parse_args()

    token = os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()
    if not token and args.token_file:
        try:
            token = pathlib.Path(args.token_file).read_text(encoding="utf-8").strip()
        except OSError:
            token = ""

    print("1) توکن")
    if not token:
        print("   ✖ توکن پیدا نشد. CLOUDFLARE_API_TOKEN را تنظیم کنید یا --token-file بدهید.")
        return 1
    print(f"   ✓ توکن هست (طول {len(token)} نویسه) — مقدار آن چاپ نمی‌شود.")

    print("2) اعتبار توکن")
    status, body = call(token, "/user/tokens/verify")
    if status == 200 and body.get("success"):
        print("   ✓ توکن معتبر است.")
    elif status in (400, 401, 403):
        msg = ""
        errs = body.get("errors") if isinstance(body, dict) else None
        if isinstance(errs, list) and errs:
            msg = f" — {errs[0].get('message', '')}"
        print(f"   ✖ Cloudflare توکن را رد کرد (HTTP {status}){msg}.")
        if status == 400:
            print("     یعنی قالب توکن اشتباه است؛ احتمالاً مقدار ناقص کپی شده یا فاصله اضافه دارد.")
        print("     توکن جدید با دسترسی Workers Scripts: Edit و D1: Edit بسازید.")
        return 1
    else:
        print(f"   ! پاسخ نامشخص (HTTP {status}). ادامه می‌دهیم.")

    print("3) دسترسی حساب")
    status, body = call(token, "/accounts")
    rows = body.get("result") if isinstance(body, dict) else None
    if status == 200 and body.get("success") and isinstance(rows, list):
        if len(rows) == 1:
            print(f"   ✓ یک حساب: {rows[0].get('name')} — {rows[0].get('id')}")
        elif rows:
            print(f"   ! {len(rows)} حساب پیدا شد. CLOUDFLARE_ACCOUNT_ID را دستی تنظیم کنید:")
            for r in rows:
                print(f"     - {r.get('name')}: {r.get('id')}")
        else:
            print("   ✖ هیچ حسابی در دسترس نیست. توکن باید Account -> Workers Scripts -> Edit داشته باشد.")
            return 1
    else:
        print(f"   ✖ دسترسی به فهرست حساب‌ها رد شد (HTTP {status}).")
        return 1

    account = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
    if not account and isinstance(rows, list) and len(rows) == 1:
        account = rows[0].get("id", "")
    if not account:
        print("4) پایگاه داده: رد شد (شناسهٔ حساب معلوم نیست)")
        return 1

    print("4) پایگاه دادهٔ dama")
    status, body = call(token, f"/accounts/{account}/d1/database")
    if status != 200 or not body.get("success"):
        print(f"   ✖ فهرست پایگاه داده خوانده نشد (HTTP {status}). مجوز D1: Edit را چک کنید.")
        return 1
    dbs = body.get("result") or []
    found = next((x for x in dbs if x.get("name") == "dama"), None)
    if found:
        print(f"   ✓ پایگاه داده موجود است: {found.get('uuid')}")
    else:
        print("   ! پایگاه دادهٔ dama وجود ندارد؛ گردش‌کار خودش می‌سازد.")
        if dbs:
            print("     پایگاه‌های موجود: " + ", ".join(str(x.get("name")) for x in dbs))

    print("\nنتیجه: همهٔ پیش‌نیازها آماده است. گردش‌کار «Deploy to Cloudflare Workers» را اجرا کنید.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
