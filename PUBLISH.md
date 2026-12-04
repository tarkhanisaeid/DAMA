# انتشار نسخهٔ واقعی — Cloudflare Workers + D1

```bash
# ۱. نصب ابزار (یک بار، روی ماشین خودتان)
npm i -D wrangler

# ۲. ساخت پایگاه داده
npx wrangler d1 create dama
# database_id خروجی را در wrangler.toml جایگزین REPLACE_WITH_D1_ID کنید

# ۳. ساخت جدول‌ها و دادهٔ اولیه (۰۰۰۱ پایه، ۰۰۰۲ فاز ۲، ۰۰۰۳ و ۰۰۰۴ فاز ۳ و ۴)
npx wrangler d1 migrations apply dama --remote

# ۴. رازها (هرگز در فایل ننویسید)
npx wrangler secret put SETUP_TOKEN
npx wrangler secret put SMS_API_KEY          # اختیاری تا اتصال پیامک
npx wrangler secret put PAYMENT_WEBHOOK_SECRET
npx wrangler secret put PAYMENT_MERCHANT_ID

# ۵. آزمون و انتشار
npm test
npx wrangler deploy
```

سپس `/setup` را یک بار باز کنید و اولین مدیر کل را بسازید. ورود در `/login` و پنل واقعی در `/panel/` است.

## متغیرها

| متغیر | کاربرد |
|---|---|
| `SETUP_TOKEN` | توکن یک‌بارمصرف ساخت اولین مدیر |
| `SMS_ENDPOINT` / `SMS_API_KEY` / `SMS_SENDER` | ارسال کد پیامکی؛ تا تنظیم، کد فقط در لاگ Worker چاپ می‌شود |
| `PAYMENT_WEBHOOK_SECRET` / `PAYMENT_MERCHANT_ID` | تأیید callback بانک مهر |
| `SITE_LEGAL_KEYS` | تنظیم مسیرهای حقوقی از پنل |

## نکات مهم

- `SMS_DRIVER=console` پیش‌فرض است؛ برای محیط واقعی روی `api` بگذارید.
- پرداخت تا تنظیم رازهای بانک مهر غیرفعال می‌ماند و ثبت‌نام در وضعیت «در انتظار» می‌ماند.
- کنسول استاتیک `/admin/index.html` برای پیش‌نمایش باقی است؛ پنل واقعی `/panel/` است.
- اخبار در `/news/` و فرم تیکت در `/support/` از API پایگاه داده خوانده می‌شوند؛ هر زیست‌بوم اخبار مرتبط خودش را در صفحهٔ خود نمایش می‌دهد.
- `[triggers]` در `wrangler.toml` هر ساعت توالی پیام و گزارش‌های دوره‌ای را اجرا می‌کند؛ برای تغییر زمان‌بندی همان مقدار `crons` را ویرایش کنید.
- فروشگاه در `/shop/` و فراخوان‌ها در `/calls/` هستند؛ پرداخت فروشگاه تا اتصال درگاه، سفارش را در وضعیت «در انتظار پرداخت» ثبت می‌کند.
- دسترسی از ایران به Cloudflare را با کاربران واقعی بسنجید.

---

