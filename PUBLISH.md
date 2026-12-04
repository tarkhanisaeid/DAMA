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

## مسیر ب — انتشار خودکار با GitHub Actions (بدون ویندوز)

فایل `.github/workflows/cloudflare.yml` آماده است. با هر push روی `main` یا با یک کلیک از تب Actions، این کارها را انجام می‌دهد:

1. تست‌ها را اجرا می‌کند.
2. پایگاه دادهٔ `dama` را در D1 پیدا می‌کند و اگر نبود می‌سازد.
3. شناسهٔ D1 را خودش در `wrangler.toml` می‌گذارد.
4. هر چهار مهاجرت را اعمال می‌کند.
5. Worker را منتشر می‌کند.
6. آدرس زنده را در خلاصهٔ اجرا نشان می‌دهد و `/api/v1/health` را چک می‌کند.

### فقط یک راز لازم است

اجباری:

| نام | مقدار |
|---|---|
| `CLOUDFLARE_API_TOKEN` | توکن API با دسترسی **Workers Scripts: Edit** و **D1: Edit** |

اختیاری:

| نام | مقدار |
|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | اگر حساب شما بیشتر از یکی است. در حالت تک‌حسابی، workflow خودش شناسه را از توکن پیدا می‌کند. |
| `SETUP_TOKEN` | اگر بگذارید، workflow آن را روی Worker ثبت می‌کند. اگر نگذارید، همان توکنی که قبلاً ثبت کرده‌اید می‌ماند. |

### ساخت توکن API

۱. در داشبورد Cloudflare → **My Profile → API Tokens → Create Token**
۲. قالب **Edit Cloudflare Workers** را انتخاب کنید (دسترسی Workers Scripts: Edit می‌دهد).
۳. در بخش مجوزها، **Account → D1 → Edit** را هم اضافه کنید.
۴. Account Resources را روی حساب خودتان محدود کنید.
۵. توکن را کپی کنید و فقط در Secrets گیت‌هاب بگذارید؛ در چت یا فایل نگذارید.

### اگر اجرا سبز شد ولی هیچ کاری نکرد

تا قبل از این نسخه، نبودِ توکن باعث می‌شد گردش‌کار در چند ثانیه «سبز» تمام شود بدون آن‌که چیزی منتشر کند. حالا این حالت **قرمز** و صریح است:

| پیام | معنی |
|---|---|
| `CLOUDFLARE_API_TOKEN is missing` | راز در گیت‌هاب ثبت نشده |
| `Cloudflare rejected the token` | توکن اشتباه، منقضی یا ناقص کپی شده |
| `Account id could not be resolved` | بیش از یک حساب وجود دارد؛ `CLOUDFLARE_ACCOUNT_ID` را اضافه کنید |

برای تشخیص سریع روی کامپیوتر خودتان (توکن چاپ نمی‌شود، فقط وضعیتش):

```bash
set CLOUDFLARE_API_TOKEN=your-token
python tools/deploy/doctor.py
```

خروجی می‌گوید توکن هست یا نه، معتبر است یا نه، حساب و پایگاه دادهٔ `dama` پیدا می‌شوند یا نه.

### اجرا

۱. رازها را ذخیره کنید.
۲. تب **Actions** → **Deploy to Cloudflare Workers** → **Run workflow**.
۳. بعد از پایان، آدرس Worker و شناسهٔ D1 در خلاصهٔ همان اجرا نوشته می‌شود.
۴. آدرس را باز کنید و یک بار `/setup` را برای ساخت مدیر کل بروید.

اگر دو راز تنظیم نشده باشند، workflow با یک پیام راهنما رد می‌شود و خطای قرمز نمی‌سازد.

### چرا این مسیر ساده‌تر است

نه به ویندوز، نه به PowerShell، نه به `wrangler login` روی کامپیوتر شما نیاز ندارد. ساخت پایگاه داده و گذاشتن شناسه‌اش هم خودکار است.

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
