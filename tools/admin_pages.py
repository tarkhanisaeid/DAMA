import html

P = "admin/"


def esc(t):
    return html.escape(str(t if t is not None else ""), quote=True)


LEGAL_ROWS = [
    ("dama_privacy", "سیاست حریم خصوصی داما", "/legal/privacy.html", "/privacy-policy"),
    ("dama_terms", "قوانین و شرایط استفاده داما", "/legal/terms.html", "/terms"),
    ("up_privacy", "سیاست حریم خصوصی داماپ", "/up/legal/privacy.html", "/privacy-policy"),
    ("up_terms", "قوانین و شرایط استفاده داماپ", "/up/legal/terms.html", "/terms"),
    ("up_refund", "لغو ثبت‌نام و بازگشت وجه داماپ", "/up/legal/refund.html", "/refund-policy"),
    ("up_faq", "پرسش‌های متداول داماپ", "", "/faq"),
]


def field(label, path, typ="text", hint="", ph="", options=None, full=False, required=False):
    cls = "field field--full" if full else "field"
    req = " required aria-required=true" if required else ""
    fid = "f-" + path.replace(".", "-")
    if typ == "select":
        opts = f'<option value="">انتخاب کنید…</option>' + "".join(
            f'<option value="{esc(v)}">{esc(l)}</option>' for v, l in options)
        ctrl = f'<select id="{fid}" data-field="{path}"{req}>{opts}</select>'
    elif typ == "textarea":
        ctrl = f'<textarea id="{fid}" data-field="{path}" rows="3"{req}></textarea>'
    else:
        ctrl = f'<input id="{fid}" type="{typ}" data-field="{path}"{req} placeholder="{esc(ph)}" autocomplete="off">'
    h = f'<span class="hint">{esc(hint)}</span>' if hint else ""
    return (f'<div class="{cls}"><label for="{fid}">{esc(label)}{" *" if required else ""}</label>'
            f'{ctrl}{h}<span class="error" role="alert"></span></div>')


def status_chip(key):
    return f'<span class="tag" data-status="{key}">—</span>'


def panel(key, title, lead, body, note="", save=True):
    return f'''
<section class="panel" data-panel="{key}"{"" if key == "cms" else " hidden"}>
  <header class="panel__head">
    <div><span class="eyebrow">تنظیمات مدیر کل</span><h2>{esc(title)}</h2><p class="muted small">{esc(lead)}</p></div>
    {status_chip(key)}
  </header>
  <form class="form-shell panel__form" data-section="{key}" novalidate>
    <div class="form-grid">{body}</div>
    {note}
    <div class="panel__actions">
      <button class="btn btn--primary btn--sm" type="submit">ذخیرهٔ این بخش</button>
      <span class="tag tag--ok" data-saved="{key}" hidden>ذخیره شد</span>
      <span class="error" data-form-error role="alert"></span>
    </div>
  </form>
</section>'''


def build_admin(page, esc_, media_panel=None):
    datasets = "".join(
        f'<div class="card card--flat"><span class="card__icon">{i+1:02d}</span><h3>{esc(t)}</h3><p>{esc(d)}</p></div>'
        for i, (t, d) in enumerate([
            ("تصمیم CMS", "انتخاب بین Directus، اختصاصی Next.js یا مدل ترکیبی؛ تعیین مسئول و تاریخ تصمیم."),
            ("مسیر صفحات حقوقی", "مسیر نهایی پنج سند و پرسش‌های متداول؛ به‌همراه مسیر قدیمی برای ریدایرکت."),
            ("دامنه و سرور", "دامنهٔ اصلی، زیردامنهٔ داماپ، ارائه‌دهندهٔ هاست، میزبان و محیط اجرا."),
            ("بانک مهر", "شناسهٔ پذیرنده، مستندات، sandbox، نشانی callback و وضعیت پذیرندگی."),
            ("پیامک و ایمیل", "ارائه‌دهنده، شمارهٔ فرستنده، ایمیل فرستنده و تأیید قالب پیام‌ها."),
            ("هویت حقوقی", "نام کامل و ثبت‌شدهٔ شرکت، شمارهٔ ثبت، شناسهٔ ملی، نشانی و راه‌های تماس."),
        ]))

    cms = "".join([
        field("مدل CMS *", "cms.model", "select", "پیشنهاد پروژه: مدل ترکیبی — Directus برای محتوا، Next.js برای منطق تجاری.", options=[
            ("directus", "Directus آماده"), ("custom", "اختصاصی Next.js + Prisma"), ("hybrid", "ترکیبی: Directus + Next.js")], required=True),
        field("مسئول تصمیم", "cms.owner", "text", required=True),
        field("تاریخ تصمیم", "cms.decided_at", "text", ph="۱۴۰۴/۰۹/۱۲", required=True),
        field("یادداشت تصمیم", "cms.notes", "textarea", full=True, hint="دلیل انتخاب، محدودیت‌ها و پیامدها."),
    ])

    legal_rows = "".join(
        f'''<tr>
  <td>{esc(title)}</td>
  <td><input type="text" data-field="legal.paths.{k}" class="ltr" value="{esc(d)}" aria-label="مسیر نهایی {esc(title)}"><span class="error" role="alert"></span></td>
  <td><input type="text" data-field="legal.redirects.{k}" class="ltr" value="" aria-label="مسیر قدیمی {esc(title)}" placeholder="اختیاری"><span class="error" role="alert"></span></td>
  <td><span class="tag" data-path-state="{k}">—</span></td>
</tr>''' for k, title, d, _ in LEGAL_ROWS)

    legal = f'''
<div class="field field--full">
  <p class="small muted" style="margin:0 0 6px">مسیرها از ریشهٔ سایت گروه نوشته می‌شوند (مثلاً <code>/up/legal/faq.html</code>)، باید با <code>/</code> شروع شوند و در هر دامنه یکتا باشند. مسیر قدیمی، در صورت وجود، با ریدایرکت ۳۰۱ حفظ می‌شود.</p>
  <div class="table-wrap"><table class="atable atable--plain">
    <thead><tr><th>سند</th><th>مسیر نهایی</th><th>مسیر قدیمی (ریدایرکت)</th><th>وضعیت</th></tr></thead>
    <tbody>{legal_rows}</tbody>
  </table></div>
</div>
<div class="panel__inline">
  <button class="btn btn--ghost btn--sm" type="button" data-test-paths>آزمون دسترسی مسیرها</button>
  <span class="small muted" data-path-result>آزمون با HEAD انجام می‌شود؛ در پیش‌نمایش محلی ممکن است پاسخ ندهد.</span>
</div>
<div class="card card--flat" style="margin-top:6px">
  <h3>پیش‌نمایش فوتر</h3>
  <ul class="footer-legal" style="border:0;padding:0;margin:0;color:var(--ink-soft)" data-legal-preview></ul>
</div>'''

    infra = "".join([
        field("دامنهٔ اصلی *", "infra.dama_domain", "text", ph="damagroup.ir", required=True),
        field("دامنهٔ داماپ *", "infra.up_domain", "text", ph="up.damagroup.ir", required=True),
        field("ارائه‌دهندهٔ هاست *", "infra.host_provider", "select", options=[
            ("self", "خودمیزبان"), ("domestic", "ابر داخلی"), ("foreign", "ارائه‌دهندهٔ خارجی"), ("undecided", "نامشخص")], required=True),
        field("میزبان سرور *", "infra.server_host", "text", ph="server.example.ir", hint="نام میزبان یا نشانی سرور؛ نه رمز و نه کلید.", required=True),
        field("کاربر SSH (بدون رمز)", "infra.ssh_user", "text", hint="فقط نام کاربری. رمز و کلید هرگز در این سامانه ذخیره نمی‌شود."),
        field("گواهی TLS *", "infra.tls", "select", options=[
            ("managed", "مدیریت‌شده و معتبر"), ("self-signed", "خودامضا"), ("pending", "در انتظار"), ("none", "بدون HTTPS")], required=True),
        field("محیط اجرا *", "infra.env", "select", options=[("staging", "Staging"), ("production", "Production")], required=True),
    ])

    payment = "".join([
        field("درگاه *", "payment.provider", "select", options=[("bank-mehr", "بانک مهر"), ("other", "سایر")], required=True),
        field("شناسهٔ پذیرنده *", "payment.merchant_id", "text", required=True),
        field("مستندات پذیرندگی *", "payment.docs_url", "url", ph="https://…", required=True),
        field("sandbox *", "payment.sandbox_url", "url", ph="https://…", required=True),
        field("نشانی callback *", "payment.callback_url", "url", ph="https://damagroup.ir/api/payment/callback", required=True),
        field("وضعیت پذیرندگی *", "payment.acquiring_status", "select", options=[
            ("pending", "در انتظار"), ("approved", "تأییدشده"), ("rejected", "ردشده")], required=True),
        field("مهلت بازگشت وجه (روز)", "payment.refund_days", "number", hint="پس از توافق با بانک مهر در سیاست بازگشت وجه درج می‌شود."),
    ])

    messaging = "".join([
        field("ارائه‌دهندهٔ پیامک *", "messaging.sms_provider", "text", required=True),
        field("شمارهٔ فرستنده *", "messaging.sms_sender", "text", ph="1000xxxx", required=True),
        field("ارائه‌دهندهٔ ایمیل *", "messaging.email_provider", "text", required=True),
        field("ایمیل فرستنده *", "messaging.email_from", "email", ph="noreply@damastudio.ir", required=True),
        field("تأیید قالب پیام‌ها *", "messaging.templates_ready", "select", options=[("yes", "تأییدشده"), ("no", "در انتظار")], required=True),
        field("یادداشت", "messaging.notes", "textarea", full=True, hint="قالب OTP، تأیید ثبت‌نام، رسید و لغو رویداد."),
    ])

    entity = "".join([
        field("نام کامل و ثبت‌شدهٔ شخصیت حقوقی *", "entity.legal_name", "text", required=True, full=True),
        field("شمارهٔ ثبت *", "entity.reg_number", "text", required=True),
        field("شناسهٔ ملی", "entity.national_id", "text"),
        field("نشانی قانونی *", "entity.address", "textarea", full=True, required=True),
        field("ایمیل رسمی *", "entity.email", "email", required=True),
        field("شمارهٔ تماس *", "entity.phone", "tel", required=True),
        field("وب‌سایت", "entity.website", "url", ph="https://damastudio.ir"),
    ])

    body = f'''
<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span aria-current="page">کنسول مدیر کل</span></nav>
    <span class="eyebrow">ADMIN CONSOLE · DAMA GROUP</span>
    <h1>داشبورد مدیر کل</h1>
    <p class="lead">شش تصمیم زیرساختی و حقوقی که پیش از انتشار نهایی باید روشن شوند؛ هر مورد از همین صفحه قابل تغییر و تنظیم است و تغییرات روی سایت اعمال می‌شوند.</p>
    <div class="readiness" data-readiness role="status" aria-live="polite">
      <div class="readiness__bar"><span data-readiness-fill></span></div>
      <p class="small"><strong data-readiness-text>—</strong> <span class="muted" data-readiness-note></span></p>
    </div>
    <div class="panel__actions" style="margin-top:16px">
      <button class="btn btn--ghost btn--sm" type="button" data-export>دریافت نسخهٔ پشتیبان (JSON)</button>
      <button class="btn btn--ghost btn--sm" type="button" data-import-btn>بازگردانی از فایل</button>
      <input type="file" accept="application/json" data-import hidden>
      <button class="btn btn--ghost btn--sm" type="button" data-reset>بازنشانی به پیش‌فرض</button>
    </div>
  </div>
</section>

<section class="section section--white section--tight">
  <div class="container"><div class="grid grid-3">{datasets}</div></div>
</section>

<section class="section">
  <div class="container admin-console">
    <aside class="admin-side" aria-label="بخش‌های تنظیمات">
      <nav>
        <button type="button" data-goto="cms" aria-pressed="true">تصمیم CMS</button>
        <button type="button" data-goto="legal" aria-pressed="false">مسیر صفحات حقوقی</button>
        <button type="button" data-goto="infra" aria-pressed="false">دامنه و سرور</button>
        <button type="button" data-goto="payment" aria-pressed="false">بانک مهر</button>
        <button type="button" data-goto="messaging" aria-pressed="false">پیامک و ایمیل</button>
        <button type="button" data-goto="entity" aria-pressed="false">هویت حقوقی</button>
        <button type="button" data-goto="audit" aria-pressed="false">لاگ تغییرات</button>
      </nav>
      <p class="small muted">این کنسول نسخهٔ نمایشی است: داده در مرورگر ذخیره می‌شود. در نسخهٔ عملیاتی، همین ساختار روی پایگاه داده و با احراز هویت دومرحله‌ای اجرا می‌شود.</p>
    </aside>

    <div class="admin-main">
      {panel("cms", "تصمیم CMS", "بدون این تصمیم، فاز ۱ شروع نمی‌شود.", cms,
             note='<p class="form-note">پیشنهاد پروژه: مدل ترکیبی. Directus کار محتوای تحریریه و رسانه را ۶ تا ۸ هفته جلو می‌اندازد؛ منطق رویداد، پرداخت، CRM و ارزیابی در Next.js می‌ماند.</p>')}
      {panel("legal", "مسیرهای نهایی صفحات حقوقی", "مسیر نهایی هر سند و مسیر قدیمی برای ریدایرکت ۳۰۱.", legal,
             note='<p class="form-note">تغییر مسیر بدون ریدایرکت مجاز نیست. لینک فوتر هر دو سایت از همین تنظیمات خوانده می‌شود.</p>')}
      {panel("infra", "دامنه و سرور", "دامنه‌ها، هاست، میزبان و محیط اجرا.", infra,
             note='<p class="form-note">رمز، کلید خصوصی و توکن در این سامانه ذخیره نمی‌شود؛ فقط نام میزبان و نام کاربری.</p>')}
      {panel("payment", "بانک مهر", "مستندات پذیرندگی، sandbox، callback و وضعیت تأیید.", payment,
             note='<p class="form-note">تا وضعیت پذیرندگی «تأییدشده» نشود، پرداخت واقعی فعال نمی‌شود. اطلاعات کارت و رمز دوم هرگز ذخیره نمی‌شود.</p>')}
      {panel("messaging", "پیامک و ایمیل", "ارائه‌دهنده‌ها، فرستنده و قالب پیام‌ها.", messaging,
             note='<p class="form-note">پیام‌های سرویس (OTP، رسید، لغو) همیشه ارسال می‌شوند؛ پیام تبلیغاتی فقط با رضایت فعال است.</p>')}
      {panel("entity", "هویت حقوقی", "اطلاعات ثبتی که در چهار سند حقوقی و سیاست بازگشت وجه درج می‌شود.", entity,
             note='<p class="form-note">با ذخیرهٔ این بخش، جای‌نگهدارهای [ ] در صفحات حقوقی به‌صورت خودکار با همین مقادیر پر می‌شوند.</p>')}

      <section class="panel" data-panel="audit" hidden>
        <header class="panel__head">
          <div><span class="eyebrow">ردپای تغییرات</span><h2>لاگ تغییرات تنظیمات</h2>
            <p class="muted small">هر تغییر با زمان، بخش و مقدار قبل و بعد ثبت می‌شود.</p></div>
          <span class="tag" data-audit-count>—</span>
        </header>
        <div class="table-wrap"><table class="atable">
          <thead><tr><th>زمان</th><th>اقدام</th><th>بخش</th><th>قبل</th><th>بعد</th></tr></thead>
          <tbody data-audit></tbody>
        </table></div>
      </section>
    </div>
  </div>
</section>'''

    # کنسول قبلی فقط در حافظهٔ مرورگر ذخیره می‌کرد و چیزی منتشر نمی‌شد؛
    # این صفحه حالا به پنل واقعی هدایت می‌شود تا تغییرات واقعاً ذخیره و منتشر شوند.
    redirect_body = '''<section class="section"><div class="container">
  <div class="card" style="max-width:620px;margin:40px auto">
    <span class="eyebrow">پنل مدیریت</span>
    <h1>در حال انتقال به پنل مدیریت…</h1>
    <p>تنظیمات و محتوا از پنل واقعی مدیریت می‌شوند و تغییرات بلافاصله روی سایت اعمال می‌شوند.</p>
    <p><a class="btn btn--primary" href="/panel/">ورود به پنل مدیریت</a></p>
    <p class="small muted">اگر پنل باز نشد، ابتدا <a href="/login">وارد شوید</a>. این کنسول قدیمی دیگر تغییری ذخیره نمی‌کند.</p>
  </div>
</div></section>'''
    page(P + "index.html", f"پنل مدیریت | {esc_('DAMA GROUP')}",
         "انتقال به پنل مدیریت داما.",
         redirect_body, "../", "", robots="noindex", refresh="/panel/")
