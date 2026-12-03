#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""صفحات ماژول DAMAUp Smart Assessment."""
import html
from assessment_content import (
    MODULE_FA, MODULE_TITLE, DEFAULT_SETTINGS, S_ITEMS, A_ITEMS, C_ITEMS,
    POST_A_ITEMS, POST_C_ITEMS, NEEDS, BARRIERS, GOALS, ROLES,
    AGE_GROUPS, TRAIN_OPTS, FREQ_OPTS, SCALE_SELF, SCALE_TOOL, EXP_OPTS,
    DEVICE_OPTS, ACCESS_OPTS, INTERNET_OPTS, SAT_ITEMS, TIMING_6H,
)

P = "up/assessment/"


def esc(t):
    return html.escape(str(t if t is not None else ""), quote=True)


def opts(items):
    return "".join(f'<option value="{v}">{esc(l)}</option>' for v, l in items)


def radios(name, items, extra_unknown=False):
    out = []
    for i, (v, l) in enumerate(items, start=1):
        out.append(f'<label class="opt"><input type="radio" name="{name}" value="{i}"><span>{esc(l)}</span></label>')
    if extra_unknown:
        out.append(f'<label class="opt"><input type="radio" name="{name}" value="5"><span>نمی‌دانم</span></label>')
    return "".join(out)


def scale_row(name, label, scale):
    cells = "".join(
        f'<label class="sc"><input type="radio" name="{name}" value="{v}" aria-label="{esc(label)} — {esc(l)}"><span>{esc(str(v))}</span></label>'
        for v, l in scale)
    return f'<div class="scrow"><span class="scrow__l">{esc(label)}</span><div class="scrow__o">{cells}</div></div>'


def build_assessment(page, up_page, esc, media_panel, ECOSYSTEMS):
    # ─────────────────────────────── نمای کلی
    steps = [
        ("۱", "نیازسنجی سازمان", "نمایندهٔ مدرسه یا سازمان فرم نیازسنجی را پر می‌کند: هدف، مخاطبان، امکانات و محدودیت‌ها."),
        ("۲", "ارزیابی پیش از رویداد", "شرکت‌کنندگان با لینک اختصاصی همان رویداد، فرم کوتاه را پر می‌کنند."),
        ("۳", "امتیازدهی خودکار", "پنج شاخص، گروه‌بندی A تا D و اولویت‌های آموزشی بدون محاسبهٔ دستی ساخته می‌شود."),
        ("۴", "بریف اختصاصی مدرس", "گزارش پیش از رویداد با تصمیم‌های آموزشی، زمان‌بندی و تمرین‌های پیشنهادی تولید می‌شود."),
        ("۵", "ارزیابی پس از رویداد", "آزمون موازی، رضایت و پروژه سنجیده و تغییر یادگیری به‌صورت جفت‌شده محاسبه می‌شود."),
        ("۶", "گزارش نهایی سازمان", "گزارش تجمیعی برای سازمان سفارش‌دهنده با شاخص‌های قبل و بعد صادر می‌شود."),
    ]
    step_cards = "".join(
        f'<div class="card card--flat reveal"><span class="card__icon">{n}</span><h3>{esc(t)}</h3><p>{esc(d)}</p></div>'
        for n, t, d in steps)

    body = f'''
<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">داماپ</a> ← <span aria-current="page">ارزیابی هوشمند</span></nav>
    <span class="eyebrow">{esc(MODULE_TITLE)}</span>
    <h1>{esc(MODULE_FA)}</h1>
    <p class="lead">برای هر رویداد، فرم اختصاصی بسازید، پاسخ‌ها را دریافت کنید، مخاطبان را دسته‌بندی کنید و بریف آموزشی مدرس را تولید کنید — بدون یک سلول Excel.</p>
    <div class="hero__actions">
      <a class="btn btn--primary" href="admin.html">ورود به پنل مدیریت</a>
      <a class="btn btn--ghost" href="dashboard.html">دیدن داشبورد نمونه</a>
    </div>
    <p class="form-note" style="margin-top:18px">این نسخه نمایشی است: داده در مرورگر شما ذخیره می‌شود و نمونه‌های اولیه ساختگی‌اند. نسخهٔ متصل به سرور با پایگاه داده و حساب کاربری ساخته می‌شود.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="sec-head sec-head--center">
      <span class="eyebrow">جریان کار</span>
      <h2>شش گام از نیازسنجی تا گزارش نهایی</h2>
      <p>همان چرخهٔ پنج سند اجرایی، این بار به‌صورت نرم‌افزار.</p>
    </div>
    <div class="grid grid-3">{step_cards}</div>
  </div>
</section>

<section class="section section--alt">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">چه چیزی محاسبه می‌شود</span><h2>پنج شاخص و چهار گروه</h2></div>
      <p>فرمول‌ها عیناً از فایل تحلیلی موجود پیاده شده‌اند.</p></div>
    <div class="grid grid-2">
      <div class="card"><h3>شاخص‌ها (۰ تا ۱۰۰)</h3>
        <ul class="feature-list">
          <li>سواد هوش مصنوعی = آزمون دانش × ۰٫۷ + خودارزیابی × ۲۵ × ۰٫۳</li>
          <li>مهارت ابزار = میانگین ۹ مهارت × ۲۵، ترکیب با تمرین عملی (۰٫۵ / ۰٫۵)</li>
          <li>دانش محتوا = آزمون دانش × ۰٫۷ + خودارزیابی × ۲۵ × ۰٫۳</li>
          <li>تجربهٔ پروژه = سطح تجربه × ۲۵</li>
          <li>آمادگی فنی = (دستگاه/۳ + حساب/۲ + اینترنت/۲) ÷ ۳ × ۱۰۰</li>
        </ul>
      </div>
      <div class="card"><h3>گروه‌بندی (مرز پیش‌فرض ۶۰)</h3>
        <ul class="feature-list">
          <li><strong>A نوآموز:</strong> هر دو شاخص زیر مرز — مبانی و تمرین هدایت‌شده</li>
          <li><strong>B ابزارشناس:</strong> مهارت ابزار بالای مرز، دانش محتوا پایین — داستان و راکورد</li>
          <li><strong>C هنرمند:</strong> دانش محتوا بالای مرز، مهارت ابزار پایین — گردش کار و ابزار</li>
          <li><strong>D پیشرفته:</strong> هر دو بالای مرز — پروژه و تمرین تکمیلی</li>
          <li><strong>دادهٔ ناکافی:</strong> کمتر از ۹ مهارت یا آزمون ناقص — ارزیابی کوتاه در شروع</li>
        </ul>
      </div>
    </div>
    <p class="form-note">وزن‌ها و مرزها در پنل قابل تغییرند. مقادیر فعلی پیشنهادی‌اند و باید پس از چند رویداد اعتبارسنجی شوند.</p>
  </div>
</section>

<section class="section">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">اصل طراحی</span>
      <h2>پاسخ خالی با صفر برابر نیست</h2>
      <p class="lead">اگر آزمون ناقص باشد، امتیاز محاسبه نمی‌شود؛ اگر مهارتی پر نشده باشد، امتیاز ابزار ساخته نمی‌شود و فرد در گروه «دادهٔ ناکافی» می‌نشیند. هیچ عدد ساختگی جای دادهٔ غایب را نمی‌گیرد.</p>
      <ul class="feature-list">
        <li>مقایسهٔ قبل و بعد فقط برای افراد دارای هر دو نمره انجام می‌شود (جفت‌شده).</li>
        <li>رضایت با یادگیری یکی گرفته نمی‌شود.</li>
        <li>گزارش سازمانی به‌صورت پیش‌فرض تجمیعی است و اطلاعات هویتی ندارد.</li>
        <li>رتبه یا برچسب فردی به‌صورت عمومی منتشر نمی‌شود.</li>
      </ul>
    </div>
    <div class="reveal card">
      <h3>محدودهٔ نسخهٔ فعلی</h3>
      <p><strong>آماده:</strong> پنل، داشبورد، فرم پیش و پس، بریف مدرس، خروجی CSV، تنظیم وزن‌ها و مرزها.</p>
      <p><strong>نیازمند سرور:</strong> حساب کاربری، پایگاه دادهٔ مشترک، لینک عمومی واقعی، ارسال پیامک و ایمیل، تولید گزارش PDF سمت سرور.</p>
      <a class="btn btn--ghost" style="margin-top:12px" href="admin.html">بررسی پنل</a>
    </div>
  </div>
</section>'''
    up_page(P + "index.html", f"{MODULE_FA} | DAMA UP",
            "ماژول ارزیابی آموزشی داماپ: فرم اختصاصی هر رویداد، امتیازدهی خودکار، گروه‌بندی مخاطبان و بریف مدرس.",
            body, "../", "assessment", scripts="index")

    # ─────────────────────────────── پنل مدیریت
    body = f'''
<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">داماپ</a> ← <a href="index.html">ارزیابی هوشمند</a> ← <span aria-current="page">پنل مدیریت</span></nav>
    <span class="eyebrow">پنل مدیریت</span>
    <h1>مدیریت ارزیابی رویداد</h1>
    <p class="lead" data-ctx-title>—</p>
    <p class="small muted" data-ctx-meta>—</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="admin-bar">
      <div class="admin-bar__group">
        <label for="assess-select" class="small muted">رویداد فعال</label>
        <select id="assess-select" data-assessment-select class="admin-select"></select>
      </div>
      <button class="btn btn--ghost btn--sm" type="button" data-new-assessment>+ رویداد جدید</button>
      <a class="btn btn--primary btn--sm" href="dashboard.html">داشبورد</a>
      <a class="btn btn--ghost btn--sm" href="brief.html">بریف مدرس</a>
      <button class="btn btn--ghost btn--sm" type="button" data-export>خروجی CSV</button>
      <button class="btn btn--ghost btn--sm" type="button" data-reset>بازنشانی دادهٔ نمایشی</button>
    </div>

    <div class="kpis">
      <div class="kpi"><span class="kpi__k">پاسخ ثبت‌شده</span><strong class="kpi__v" data-count>—</strong></div>
      <div class="kpi"><span class="kpi__k">نرخ پوشش</span><strong class="kpi__v" data-coverage>—</strong></div>
      <div class="kpi"><span class="kpi__k">گروه‌بندی‌شده</span><strong class="kpi__v" data-grouped>—</strong></div>
    </div>

    <div class="grid grid-2" style="margin-top:24px">
      <div class="card">
        <h3>لینک فرم ارزیابی پیش از رویداد</h3>
        <p class="small muted">این لینک را برای شرکت‌کنندگان همین رویداد بفرستید.</p>
        <code class="linkbox" data-form-link>—</code>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
          <button class="btn btn--ghost btn--sm" type="button" data-copy-link>کپی لینک فرم</button>
          <a class="btn btn--primary btn--sm" href="form.html">پیش‌نمایش فرم</a>
          <a class="btn btn--ghost btn--sm" href="post.html">فرم پس از رویداد</a>
        </div>
      </div>

      <form class="card" data-settings-form>
        <h3>تنظیمات امتیازدهی</h3>
        <div class="form-grid">
          <div class="field"><label for="s-exp">ثبت‌نام اعلام‌شده</label><input id="s-exp" type="number" min="0" data-setting-expected></div>
          <div class="field"><label for="s-th">مرز گروه‌بندی</label><input id="s-th" type="number" min="0" max="100" data-setting-threshold></div>
          <div class="field"><label for="s-wk">وزن آزمون دانش</label><input id="s-wk" type="number" step="0.05" min="0" max="1" data-setting-wk></div>
          <div class="field"><label for="s-ws">وزن خودارزیابی</label><input id="s-ws" type="number" step="0.05" min="0" max="1" data-setting-ws></div>
          <div class="field"><label for="s-wp">وزن تمرین عملی</label><input id="s-wp" type="number" step="0.05" min="0" max="1" data-setting-wp></div>
          <div class="field"><label for="s-wt">وزن خودارزیابی ابزار</label><input id="s-wt" type="number" step="0.05" min="0" max="1" data-setting-wt></div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;margin-top:14px">
          <button class="btn btn--primary btn--sm" type="submit">ذخیرهٔ تنظیمات</button>
          <span class="tag tag--ok" data-saved hidden>ذخیره شد</span>
        </div>
      </form>
    </div>

    <div class="table-wrap" style="margin-top:28px">
      <table class="atable">
        <thead><tr>
          <th>کد</th><th>گروه</th><th>سواد AI</th><th>مهارت ابزار</th><th>دانش محتوا</th><th>آمادگی فنی</th><th>شواهد</th><th>رضایت</th>
        </tr></thead>
        <tbody data-responses></tbody>
      </table>
    </div>
    <p class="form-note">کد شرکت‌کننده تنها شناسهٔ فنی است؛ نام و شماره تماس در این جدول نمایش داده نمی‌شود.</p>
  </div>
</section>'''
    up_page(P + "admin.html", f"پنل مدیریت ارزیابی | DAMA UP",
            "پنل مدیریت DAMAUp Smart Assessment: رویداد فعال، تنظیمات امتیازدهی، جدول پاسخ‌ها و خروجی داده.",
            body, "../", "assessment", extra_class="assess-admin", scripts="admin")

    # ─────────────────────────────── داشبورد
    body = f'''
<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">داماپ</a> ← <a href="index.html">ارزیابی هوشمند</a> ← <span aria-current="page">داشبورد</span></nav>
    <span class="eyebrow">داشبورد تحلیلی</span>
    <h1>داشبورد ارزیابی و طراحی بوت‌کمپ</h1>
    <p class="lead" data-ctx-title>—</p>
    <p class="small muted" data-ctx-meta>—</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="kpis" data-kpis></div>

    <div class="grid grid-2" style="margin-top:26px">
      <div class="card">
        <h3>پنج شاخص مهارتی</h3>
        <table class="atable atable--plain">
          <thead><tr><th>شاخص</th><th>میانگین</th><th></th><th>تعداد معتبر</th></tr></thead>
          <tbody data-indicators></tbody>
        </table>
        <p class="form-note">مقیاس ۰ تا ۱۰۰. هر شاخص فقط از دادهٔ معتبر خودش محاسبه می‌شود.</p>
      </div>
      <div class="card">
        <h3>گروه‌بندی آموزشی</h3>
        <div data-groups class="groups"></div>
      </div>
    </div>

    <div class="grid grid-2" style="margin-top:22px">
      <div class="card">
        <h3>اولویت‌های آموزشی</h3>
        <table class="atable atable--plain">
          <thead><tr><th>#</th><th>نیاز</th><th>اول</th><th>دوم</th><th>سوم</th><th>وزن</th><th>امتیاز</th></tr></thead>
          <tbody data-priorities></tbody>
        </table>
        <p class="form-note">امتیاز وزنی = ۳ × اولویت اول + ۲ × دوم + اولویت سوم. اولویت تکراری کنار گذاشته می‌شود.</p>
      </div>
      <div class="card">
        <h3>پس از رویداد</h3>
        <table class="atable atable--plain">
          <thead><tr><th>شاخص</th><th>مقدار</th><th>تعداد معتبر</th></tr></thead>
          <tbody data-post></tbody>
        </table>
        <p class="form-note">تغییر یادگیری فقط برای افراد دارای هر دو نمره محاسبه می‌شود، نه اختلاف میانگین دو گروه متفاوت.</p>
      </div>
    </div>

    <div class="card" style="margin-top:22px">
      <h3>آمادگی و کیفیت داده</h3>
      <table class="atable atable--plain">
        <thead><tr><th>شاخص</th><th>تعداد</th><th>معنا</th></tr></thead>
        <tbody data-quality></tbody>
      </table>
    </div>

    <div style="margin-top:30px">
      <div class="sec-head"><div><span class="eyebrow">توصیه‌ها</span><h2>تصمیم‌های آموزشی پیشنهادی</h2></div>
        <a class="link-arrow" href="brief.html">تولید بریف مدرس</a></div>
      <div class="grid grid-2" data-recs></div>
      <p class="form-note">این توصیه‌ها قاعده‌محورند و جای تفسیر مدیر آموزشی و مدرس را نمی‌گیرند.</p>
    </div>
  </div>
</section>'''
    up_page(P + "dashboard.html", f"داشبورد ارزیابی | DAMA UP",
            "داشبورد تحلیلی ارزیابی داماپ: شاخص‌ها، گروه‌بندی، اولویت‌ها، مقایسهٔ قبل و بعد و کیفیت داده.",
            body, "../", "assessment", scripts="index")

    # ─────────────────────────────── بریف مدرس
    body = f'''
<section class="section brief" style="padding-top:40px">
  <div class="container">
    <div class="brief-toolbar">
      <a class="btn btn--ghost btn--sm" href="dashboard.html">بازگشت به داشبورد</a>
      <button class="btn btn--primary btn--sm" type="button" data-print>چاپ / ذخیرهٔ PDF</button>
    </div>

    <article class="brief-sheet">
      <header class="brief-head">
        <div>
          <span class="eyebrow">{esc(MODULE_TITLE)}</span>
          <h1>بریف اختصاصی مدرس</h1>
          <p class="muted small">گزارش پیش از رویداد · تولیدشده از داشبورد ارزیابی</p>
        </div>
        <img src="../../assets/brand/damaup-logo-horizontal-color.png" alt="DAMA UP" style="height:44px;width:auto">
      </header>

      <dl class="brief-meta">
        <div><dt>عنوان رویداد</dt><dd data-b-title>—</dd></div>
        <div><dt>سازمان</dt><dd data-b-org>—</dd></div>
        <div><dt>تاریخ</dt><dd data-b-date>—</dd></div>
        <div><dt>ماژول</dt><dd data-b-module>—</dd></div>
        <div><dt>پوشش پاسخ</dt><dd data-b-coverage>—</dd></div>
      </dl>

      <h2>۱. شاخص‌های کلیدی</h2>
      <table class="atable atable--plain">
        <thead><tr><th>شاخص</th><th>میانگین</th><th>برداشت</th></tr></thead>
        <tbody data-b-indicators></tbody>
      </table>

      <h2>۲. گروه‌بندی آموزشی</h2>
      <table class="atable atable--plain">
        <thead><tr><th>گروه</th><th>تعداد</th><th>توصیه</th></tr></thead>
        <tbody data-b-groups></tbody>
      </table>

      <h2>۳. اولویت‌های آموزشی</h2>
      <table class="atable atable--plain">
        <thead><tr><th>اولویت</th><th>نیاز</th><th>تصمیم</th></tr></thead>
        <tbody data-b-priorities></tbody>
      </table>

      <h2>۴. تصمیم‌های پیشنهادی</h2>
      <table class="atable atable--plain">
        <thead><tr><th>یافته</th><th>اقدام</th></tr></thead>
        <tbody data-b-recs></tbody>
      </table>

      <h2>۵. زمان‌بندی پیشنهادی (۶ ساعت)</h2>
      <table class="atable atable--plain">
        <thead><tr><th>بخش</th><th>دقیقه</th></tr></thead>
        <tbody>{"".join(f"<tr><td>{esc(t)}</td><td class='num'>{d}</td></tr>" for t, d in TIMING_6H)}
          <tr><td><strong>مجموع</strong></td><td class="num"><strong>{sum(d for _, d in TIMING_6H)}</strong></td></tr></tbody>
      </table>

      <h2>۶. نتیجهٔ پس از رویداد</h2>
      <table class="atable atable--plain">
        <thead><tr><th>شاخص</th><th>مقدار</th><th>پایه</th></tr></thead>
        <tbody data-b-post></tbody>
      </table>

      <footer class="brief-foot">
        <p><strong>محدودیت تفسیر:</strong> گزارش یادگیری، تغییر مشاهده‌شده در گروه پاسخ‌دهنده را نشان می‌دهد و به‌تنهایی اثبات اثر علّی رویداد نیست. رضایت با یادگیری یکسان نیست.</p>
        <p><strong>محرمانگی:</strong> این گزارش تجمیعی است و اطلاعات هویتی ندارد. انتشار عمومی نمونه‌کارها نیازمند رضایت جداگانه و در موارد لازم رضایت ولی قانونی است.</p>
        <div class="sign"><span>تأیید مدرس: ....................</span><span>تأیید مدیر آموزشی: ....................</span><span>تاریخ: ....................</span></div>
      </footer>
    </article>
  </div>
</section>'''
    up_page(P + "brief.html", f"بریف مدرس | DAMA UP",
            "بریف اختصاصی مدرس بر پایهٔ یافته‌های ارزیابی پیش از رویداد.",
            body, "../", "assessment", scripts="index")

    # ─────────────────────────────── فرم پیش از رویداد
    s_rows = "".join(scale_row(code, label, SCALE_TOOL) for code, label in S_ITEMS)
    a_blocks = "".join(
        f'<fieldset class="q"><legend><span class="q__code">{c}</span>{esc(t)}</legend>'
        f'<div class="opts">{radios(c, [(i, o) for i, o in enumerate(options, 1)], True)}</div></fieldset>'
        for c, t, options in A_ITEMS)
    c_blocks = "".join(
        f'<fieldset class="q"><legend><span class="q__code">{c}</span>{esc(t)}</legend>'
        f'<div class="opts">{radios(c, [(i, o) for i, o in enumerate(options, 1)], True)}</div></fieldset>'
        for c, t, options in C_ITEMS)
    need_opts = "".join(f'<option value="{c}">{c} — {esc(t)}</option>' for c, t in NEEDS)
    barrier_boxes = "".join(
        f'<label class="opt opt--check"><input type="checkbox" name="BARRIERS" value="{esc(b)}"><span>{esc(b)}</span></label>'
        for b in BARRIERS)

    body = f'''
<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">داماپ</a> ← <a href="index.html">ارزیابی هوشمند</a> ← <span aria-current="page">فرم پیش از رویداد</span></nav>
    <span class="eyebrow">ارزیابی پیش از رویداد</span>
    <h1>فرم ارزیابی و نیازسنجی</h1>
    <p class="lead">این ارزیابی برای طراحی آموزش است، نه پذیرش یا رد افراد. پاسخ صادقانه و گزینهٔ «نمی‌دانم» ارزشمند است. حدود ۸ تا ۱۲ دقیقه.</p>
    <p class="small muted">رویداد: <span data-event-title>—</span> · کد رویداد: <span class="ltr" data-event-id>—</span></p>
  </div>
</section>

<section class="section">
  <div class="container">
    <form class="form-shell" data-pre-form novalidate style="max-width:920px">
      <h2 class="form-step">۱. شناخت اولیه و خودارزیابی</h2>
      <div class="form-grid">
        <div class="field"><label for="f-age">گروه سنی *</label><select id="f-age" name="AGE" required><option value="">انتخاب کنید…</option>{opts([(a, a) for a in AGE_GROUPS])}</select></div>
        <div class="field"><label for="f-field">رشتهٔ تحصیلی یا حوزهٔ فعالیت</label><input id="f-field" name="FIELD" type="text"></div>
        <div class="field"><label for="f-train-ai">سابقهٔ آموزش هوش مصنوعی</label><select id="f-train-ai" name="TRAIN_AI"><option value="">—</option>{opts([(x, x) for x in TRAIN_OPTS])}</select></div>
        <div class="field"><label for="f-train-c">سابقهٔ آموزش تولید محتوا</label><select id="f-train-c" name="TRAIN_C"><option value="">—</option>{opts([(x, x) for x in TRAIN_OPTS])}</select></div>
        <div class="field"><label for="f-freq">استفاده در ۳۰ روز گذشته</label><select id="f-freq" name="FREQ"><option value="">—</option>{opts([(x, x) for x in FREQ_OPTS])}</select></div>
        <div class="field"><label for="f-exp">تجربهٔ پروژه</label><select id="f-exp" name="EXP"><option value="">—</option>{opts(EXP_OPTS)}</select></div>
      </div>

      <h3 class="sub">خودارزیابی: شناخت مفاهیم</h3>
      <p class="small muted">۰ بدون شناخت · ۱ شناخت اولیه · ۲ انجام یا توضیح با کمک · ۳ مستقل · ۴ تسلط حرفه‌ای</p>
      {scale_row("LIT_SELF", "شناخت مفاهیم و محدودیت‌های هوش مصنوعی", SCALE_SELF)}
      {scale_row("CONTENT_SELF", "شناخت فرآیند تولید محتوا از ایده تا انتشار", SCALE_SELF)}

      <h2 class="form-step">۲. مهارت عملی ابزارها</h2>
      <p class="small muted">۰ انجام نداده‌ام · ۱ فقط آشنا · ۲ با کمک · ۳ مستقل · ۴ در پروژهٔ حرفه‌ای</p>
      <div class="scale-table">{s_rows}</div>

      <h2 class="form-step">۳. آزمون کوتاه دانش: هوش مصنوعی</h2>
      {a_blocks}

      <h2 class="form-step">۴. آزمون کوتاه دانش: تولید محتوا</h2>
      {c_blocks}

      <h2 class="form-step">۵. نیازها و آمادگی</h2>
      <p class="small muted">سه نیاز متفاوت را به ترتیب اهمیت انتخاب کنید.</p>
      <div class="form-grid">
        <div class="field"><label for="f-n1">اولویت اول *</label><select id="f-n1" name="N1" required><option value="">انتخاب کنید…</option>{need_opts}</select></div>
        <div class="field"><label for="f-n2">اولویت دوم *</label><select id="f-n2" name="N2" required><option value="">انتخاب کنید…</option>{need_opts}</select></div>
        <div class="field"><label for="f-n3">اولویت سوم *</label><select id="f-n3" name="N3" required><option value="">انتخاب کنید…</option>{need_opts}</select></div>
        <div class="field"><label for="f-goal">هدف نهایی</label><select id="f-goal" name="GOAL"><option value="">—</option>{opts([(x, x) for x in GOALS])}</select></div>
        <div class="field"><label for="f-role">نقش مورد علاقه</label><select id="f-role" name="ROLE"><option value="">—</option>{opts([(x, x) for x in ROLES])}</select></div>
        <div class="field"><label for="f-practical">امتیاز تمرین عملی پیش از رویداد (اختیاری، ۰ تا ۱۰۰)</label><input id="f-practical" name="PRACTICAL" type="number" min="0" max="100" placeholder="اگر ارزیابی نشده، خالی بگذارید"><span class="hint">این مقدار را ارزیاب وارد می‌کند، نه شرکت‌کننده.</span></div>
      </div>

      <h3 class="sub">مانع اصلی (حداکثر ۳ مورد)</h3>
      <div class="opts opts--wrap">{barrier_boxes}</div>

      <h3 class="sub">تجهیزات و دسترسی</h3>
      <div class="form-grid">
        <div class="field"><label for="f-dev">تجهیزات همراه</label><select id="f-dev" name="DEVICE"><option value="">—</option>{opts(DEVICE_OPTS)}</select></div>
        <div class="field"><label for="f-acc">حساب کاربری ابزارها</label><select id="f-acc" name="ACCESS"><option value="">—</option>{opts(ACCESS_OPTS)}</select></div>
        <div class="field"><label for="f-net">دسترسی اینترنت</label><select id="f-net" name="INTERNET"><option value="">—</option>{opts(INTERNET_OPTS)}</select></div>
      </div>

      <div class="checks" style="margin-top:22px">
        <label class="check"><input type="checkbox" name="consent" required><span>رضایت می‌دهم اطلاعات برای طراحی و ارزیابی آموزشی همین رویداد استفاده شود. انتشار عمومی آثار و استفادهٔ تبلیغاتی نیازمند رضایت جداگانه است. *</span></label>
        <p class="error" data-form-error hidden role="alert"></p>
      </div>

      <div style="margin-top:20px"><button class="btn btn--primary btn--block" type="submit">ثبت ارزیابی</button></div>
      <p class="form-note">نام و شمارهٔ تماس در این فرم پرسیده نمی‌شود؛ تحلیل روی دادهٔ بی‌نام انجام می‌شود. نسخهٔ نمایشی: پاسخ در مرورگر شما ذخیره می‌شود.</p>
    </form>

    <div class="form-shell success-panel" data-success role="status" aria-live="polite">
      <strong>ارزیابی ثبت شد</strong>
      <p>کد شرکت‌کنندهٔ شما ساخته شد. این کد را نگه دارید؛ برای فرم پس از رویداد به آن نیاز دارید.</p>
      <p>کد شرکت‌کننده: <span class="tracking" data-participant-code>—</span></p>
      <a class="btn btn--ghost btn--sm" style="margin-top:10px" href="post.html">فرم پس از رویداد</a>
    </div>
  </div>
</section>'''
    up_page(P + "form.html", f"فرم ارزیابی پیش از رویداد | DAMA UP",
            "فرم ارزیابی و نیازسنجی پیش از بوت‌کمپ داماپ؛ خودارزیابی، مهارت ابزارها، آزمون دانش و اولویت‌های آموزشی.",
            body, "../", "assessment", scripts="index")

    # ─────────────────────────────── فرم پس از رویداد
    pa_blocks = "".join(
        f'<fieldset class="q"><legend><span class="q__code">{c}</span>{esc(t)}</legend>'
        f'<div class="opts">{radios(c, [(i, o) for i, o in enumerate(options, 1)], True)}</div></fieldset>'
        for c, t, options in POST_A_ITEMS + POST_C_ITEMS)
    sat_rows = "".join(scale_row(code, label, [(i, str(i)) for i in range(1, 6)]) for code, label in SAT_ITEMS)

    body = f'''
<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">داماپ</a> ← <a href="index.html">ارزیابی هوشمند</a> ← <span aria-current="page">فرم پس از رویداد</span></nav>
    <span class="eyebrow">ارزیابی پس از رویداد</span>
    <h1>فرم پس از بوت‌کمپ</h1>
    <p class="lead">کد شرکت‌کننده باید با فرم پیش از رویداد یکسان باشد تا تغییر یادگیری محاسبه شود.</p>
    <p class="small muted">رویداد: <span data-event-title>—</span> · کد رویداد: <span class="ltr" data-event-id>—</span></p>
  </div>
</section>

<section class="section">
  <div class="container">
    <form class="form-shell" data-post-form novalidate style="max-width:920px">
      <div class="field"><label for="p-id">کد شرکت‌کننده *</label><input id="p-id" name="PARTICIPANT_ID" type="text" required class="ltr" placeholder="P-1000"><span class="hint">همان کدی که در فرم پیش از رویداد گرفتید.</span></div>

      <h2 class="form-step">۱. رضایت و تجربهٔ یادگیری</h2>
      <p class="small muted">۱ بسیار کم · ۵ بسیار زیاد</p>
      <div class="scale-table">{sat_rows}</div>

      <h2 class="form-step">۲. سنجش مهارت</h2>
      <div class="form-grid">
        <div class="field"><label for="p-done">وضعیت پروژه</label><select id="p-done" name="DONE"><option value="">—</option><option value="1">تکمیل شد</option><option value="0">تکمیل نشد</option></select></div>
        <div class="field"><label for="p-practical">امتیاز تمرین پس از رویداد (۰ تا ۱۰۰)</label><input id="p-practical" name="PRACTICAL" type="number" min="0" max="100" placeholder="اگر ارزیابی نشده، خالی بگذارید"></div>
      </div>

      <h2 class="form-step">۳. آزمون موازی</h2>
      {pa_blocks}

      <div class="checks" style="margin-top:22px">
        <label class="check"><input type="checkbox" name="consent" required><span>پاسخ‌های من برای ارزیابی آموزشی همین رویداد استفاده شود. *</span></label>
        <p class="error" data-form-error hidden role="alert"></p>
      </div>

      <div style="margin-top:20px"><button class="btn btn--primary btn--block" type="submit">ثبت ارزیابی</button></div>
      <p class="form-note">اگر کد شما در سامانه پیدا نشود، پاسخ ثبت نمی‌شود تا داده‌های دو فرم به هم گره بخورند.</p>
    </form>

    <div class="form-shell success-panel" data-success role="status" aria-live="polite">
      <strong>ارزیابی ثبت شد</strong>
      <p>پاسخ شما به رکورد همین رویداد اضافه شد. تغییر یادگیری در داشبورد مدیر آموزشی محاسبه می‌شود.</p>
    </div>
  </div>
</section>'''
    up_page(P + "post.html", f"فرم ارزیابی پس از رویداد | DAMA UP",
            "فرم ارزیابی پس از بوت‌کمپ داماپ: رضایت، آزمون موازی، تمرین عملی و وضعیت پروژه.",
            body, "../", "assessment", scripts="index")
