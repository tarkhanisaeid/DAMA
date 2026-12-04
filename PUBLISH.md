# انتشار نسخهٔ واقعی — Cloudflare Workers + D1

دو مسیر برای انتشار هست: انتشار از روی ماشین خودتان با `wrangler`، یا انتشار خودکار از GitHub Actions.
هر دو به یک حساب Cloudflare و یک پایگاه دادهٔ D1 نیاز دارند. هیچ‌کدام از داخل این فضای کاری قابل انجام نیست، چون حساب Cloudflare به این پروژه متصل نیست.

---

## مسیر الف — انتشار از روی ماشین خودتان

```bash
# ۱. پیش‌نیاز: Node.js 22.12 یا بالاتر
node -v

# ۲. نصب ابزار (یک بار)
npm install

# ۳. ورود به حساب Cloudflare (مرورگر باز می‌شود)
npx wrangler login

# ۴. ساخت پایگاه داده
npx wrangler d1 create dama
# database_id خروجی را در wrangler.toml جایگزین REPLACE_WITH_D1_ID کنید

# ۵. ساخت جدول‌ها و دادهٔ اولیه (۰۰۰۱ پایه، ۰۰۰۲ فاز ۲، ۰۰۰۳ و ۰۰۰۴ فاز ۳ و ۴)
npm run db:remote

# ۶. رازها (هرگز در فایل ننویسید)
npx wrangler secret put SETUP_TOKEN
npx wrangler secret put PAYMENT_WEBHOOK_SECRET   # اختیاری تا اتصال بانک مهر
npx wrangler secret put PAYMENT_MERCHANT_ID      # اختیاری
npx wrangler secret put SMS_API_KEY              # اختیاری تا اتصال پیامک
npx wrangler secret put EMAIL_API_KEY            # اختیاری تا اتصال ایمیل

# ۷. آزمون و انتشار
npm test
npm run deploy:remote      # مهاجرت + انتشار
```

بعد از انتشار، آدرسی مثل `https://dama-group.<subdomain>.workers.dev` می‌گیرید.

بررسی سلامت:

```bash
curl https://dama-group.<subdomain>.workers.dev/api/v1/health
```

سپس `/setup` را یک بار باز کنید و اولین مدیر کل را بسازید. ورود در `/login` و پنل واقعی در `/panel/` است.

### بررسی پیش از انتشار بدون حساب

```bash
npm run check:deploy
```

این دستور بستهٔ Worker را می‌سازد و اتصال‌ها را نشان می‌دهد، بدون آنکه چیزی روی Cloudflare منتشر کند.

---

## مسیر ب — انتشار خودکار با GitHub Actions

فایل `.github/workflows/cloudflare.yml` آماده است. با هر push روی `main` (یا اجرای دستی از تب Actions) تست‌ها را اجرا می‌کند، مهاجرت‌ها را اعمال می‌کند و Worker را منتشر می‌کند.

در GitHub → **Settings → Secrets and variables → Actions** این‌ها را بسازید:

| نام | مقدار |
|---|---|
| `CLOUDFLARE_API_TOKEN` | توکن API با دسترسی Workers Scripts: Edit و D1: Edit |
| `CLOUDFLARE_ACCOUNT_ID` | شناسهٔ حساب Cloudflare (در داشبورد، بخش Workers) |
| `CLOUDFLARE_D1_DATABASE_ID` | شناسهٔ پایگاه داده از خروجی `npx wrangler d1 create dama` |
| `SETUP_TOKEN` | یک رشتهٔ تصادفی طولانی برای ساخت اولین مدیر (اختیاری ولی توصیه‌شده) |

نکته‌ها:

- اگر دو راز اول تنظیم نشده باشند، workflow با پیام راهنما رد می‌شود و خطا نمی‌دهد.
- ساخت پایگاه داده یک‌بار و دستی انجام می‌شود؛ شناسه‌اش در راز `CLOUDFLARE_D1_DATABASE_ID` می‌نشیند.
- توکن API را در چت یا فایل نگذارید؛ فقط در Secrets گیت‌هاب.

---

## متغیرها

| متغیر | کاربرد |
|---|---|
| `SETUP_TOKEN` | توکن یک‌بارمصرف ساخت اولین مدیر |
| `SMS_ENDPOINT` / `SMS_API_KEY` / `SMS_SENDER` | ارسال کد پیامکی؛ تا تنظیم، کد فقط در لاگ Worker چاپ می‌شود |
| `EMAIL_ENDPOINT` / `EMAIL_API_KEY` / `EMAIL_FROM` | ارسال ایمیل توالی، کمپین و گزارش |
| `PAYMENT_WEBHOOK_SECRET` / `PAYMENT_MERCHANT_ID` | تأیید callback بانک مهر |

## نکات مهم

- `SMS_DRIVER=console` پیش‌فرض است؛ برای محیط واقعی روی `api` بگذارید.
- پرداخت تا تنظیم رازهای بانک مهر غیرفعال می‌ماند و ثبت‌نام در وضعیت «در انتظار» می‌ماند.
- کنسول استاتیک `/admin/index.html` برای پیش‌نمایش باقی است؛ پنل واقعی `/panel/` است.
- اخبار در `/news/` و فرم تیکت در `/support/` از API پایگاه داده خوانده می‌شوند؛ هر زیست‌بوم اخبار مرتبط خودش را در صفحهٔ خود نمایش می‌دهد.
- `[triggers]` در `wrangler.toml` هر ساعت توالی پیام و گزارش‌های دوره‌ای را اجرا می‌کند؛ برای تغییر زمان‌بندی همان مقدار `crons` را ویرایش کنید.
- فروشگاه در `/shop/` و فراخوان‌ها در `/calls/` هستند؛ پرداخت فروشگاه تا اتصال درگاه، سفارش را در وضعیت «در انتظار پرداخت» ثبت می‌کند.
- مسیرهای ناموجود صفحهٔ ۴۰۴ اختصاصی برمی‌گردانند (`not_found_handling = "404-page"`).
- دسترسی از ایران به Cloudflare را با کاربران واقعی بسنجید.

## پشتیبان‌گیری

```bash
npx wrangler d1 export dama --remote --output backup-$(date +%F).sql
```
