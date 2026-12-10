# -*- coding: utf-8 -*-
"""سازندهٔ صفحه‌های عمومی هیوانو.

اجرا: python3 tools/hivanu/build.py
خروجی: صفحه‌های HTML در site/ — صفحه‌های عمومی داما پاک می‌شوند، دارایی‌ها می‌مانند.
"""
import base64
import hashlib
import html
import json
import re
import shutil
import sys
import os
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from annotate import annotate
from content import BRAND, CONTACT, SECTIONS, WORLDS, PROGRAMS, PRINCIPLES, LOOP, GORGARAN, ZERO, GHAZGOLANG  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "site"
# نشانی پایه برای نقشهٔ سایت؛ با متغیر SITE_URL در انتشار قابل تغییر است.
SITE_URL = (os.environ.get("SITE_URL") or "https://hivanu.tarkhani-saeid.workers.dev").rstrip("/")
P = "../"  # پیشوند نسبی برای صفحه‌های ریشه

THEME_INIT = ('<script>(function(){try{var t=localStorage.getItem("hivanu-theme");'
              'if(!t){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}'
              'document.documentElement.setAttribute("data-theme",t);}'
              'catch(e){document.documentElement.setAttribute("data-theme","light");}})();</script>')

# صفحه‌هایی که از نسخهٔ داما باقی مانده‌اند و در هیوانو ساخته نمی‌شوند.
LEGACY_DIRS = ["ecosystems", "up", "news", "faq", "forms", "calls", "presentation",
               "hivano", "admin", "account"]
LEGACY_FILES = ["about.html", "contact.html", "index.html", "404.html",
                "presentation.html", "presentation-brochure.html", "presentation-catalog.html",
                "presentation-media.html", "presentation-social.html", "presentation-sponsorship.html"]


def esc(v):
    return html.escape(str(v if v is not None else ""))


def nav(prefix, active=""):
    items = [
        ("hivanu/", "هیوانو"),
        ("hivanma/", "هیوانما"),
        ("hivazi/", "هیوازی"),
        ("hivabazaar/", "هیوابازار"),
        ("hivaro/", "هیوارو"),
        ("hivamooz/", "هیواموز"),
        ("worlds/", "دنیاها"),
        ("hivava/", "هیواوا"),
    ]
    links = "".join(
        f'<a class="{"active" if href.rstrip("/") + "/" == active else ""}" href="{prefix}{href}">{esc(fa)}</a>'
        for href, fa in items)
    mobile = "".join(f'<a href="{prefix}{href}">{esc(fa)}</a>' for href, fa in items)
    return f'''<a class="skip-link" href="#main">رفتن به محتوای اصلی</a>
<header class="site-header">
  <div class="container site-header__bar">
    <a class="brand" href="{prefix}index.html" aria-label="HIVANU — صفحهٔ اصلی">
      <img class="brand__logo logo-on-light" data-media="logo_header" src="{prefix}assets/brand/hivanu/logo-horizontal.png" alt="HIVANU" height="46">
      <img class="brand__logo logo-on-dark" src="{prefix}assets/brand/hivanu/logo-horizontal-white.png" alt="" height="46" aria-hidden="true">
    </a>
    <nav class="nav" aria-label="منوی اصلی">{links}</nav>
    <div class="header-actions">
      <button class="icon-btn theme-toggle" type="button" data-theme-toggle aria-label="تغییر حالت روشن و تیره" title="حالت روشن / تیره"><span class="theme-icon-sun" aria-hidden="true">☀</span><span class="theme-icon-moon" aria-hidden="true">☾</span></button>
      <a class="btn btn--ghost btn--sm" href="{prefix}account/">حساب من</a>
      <button class="icon-btn nav-toggle" type="button" data-nav-toggle aria-expanded="false" aria-controls="mobile-nav" aria-label="باز کردن منو">☰</button>
    </div>
  </div>
  <nav class="mobile-nav container" id="mobile-nav" data-mobile-nav data-open="false" aria-label="منوی موبایل">
    {mobile}
    <a href="{prefix}collab/">همکاری با هیوانو</a>
    <a class="btn btn--primary" href="{prefix}account/">ورود یا ساخت حساب</a>
  </nav>
</header>'''


def footer(prefix):
    sec = "".join(f'<li><a href="{prefix}{s["slug"]}/">{esc(s["fa"])}</a></li>' for s in SECTIONS)
    wld = "".join(f'<li><a href="{prefix}worlds/{w["slug"]}.html">{esc(w["fa"])}</a></li>' for w in WORLDS)
    return f'''<footer class="site-footer">
  <div class="container footer-grid">
    <div>
      <div class="footer-brand"><img class="brand__logo" data-media="logo_footer" src="{prefix}assets/brand/hivanu/logo-horizontal-white.png" alt="HIVANU" width="196" height="52"></div>
      <p class="footer-note" data-text="footer_note" style="font-size:.88rem;max-width:34ch;color:#aab4bf">{esc(BRAND["intro"])}</p>
      <p class="footer-social__label">ارتباط با هیوانو</p>
      <div class="footer-social">
        <a class="social-chip" href="tel:{esc(CONTACT["phone_tel"])}" dir="ltr">{esc(CONTACT["phone"])}</a>
        <a class="social-chip" href="{esc(CONTACT["social_url"])}" target="_blank" rel="noopener noreferrer">@{esc(CONTACT["social"])}</a>
      </div>
      <p class="small" style="color:#7d8894">اطلاعات تماس در حال تأیید نهایی است.</p>
    </div>
    <div><h4>بخش‌های هیوانو</h4><ul class="footer-list">{sec}</ul></div>
    <div><h4>دنیاهای داستانی</h4><ul class="footer-list">{wld}</ul></div>
    <div>
      <h4>بیشتر</h4>
      <ul class="footer-list">
        <li><a href="{prefix}hivamooz/programs/">برنامه‌ها</a></li>
        <li><a href="{prefix}hivava/">بخش والدین</a></li>
        <li><a href="{prefix}collab/">همکاری با هیوانو</a></li>
        <li><a href="{prefix}verify/index.html">استعلام گواهی</a></li>
        <li><a href="{prefix}account/">حساب کاربری</a></li>
      </ul>
      <ul class="footer-legal">
        <li><a href="{prefix}legal/privacy.html">حریم خصوصی</a></li>
        <li><a href="{prefix}legal/terms.html">قوانین و شرایط استفاده</a></li>
      </ul>
    </div>
  </div>
  <div class="container footer-bottom">
    <span>© ۱۴۰۵ HIVANU — تمام حقوق محفوظ است.</span>
    <span>نسخهٔ پیش‌نمایش — بخش‌های ساخته‌نشده با «به‌زودی» مشخص شده‌اند.</span>
  </div>
</footer>'''


# کارت پیش‌نمایش اشتراک‌گذاری: ۱۲۰۰×۶۳۰، JPEG، زیر سقف حجم. شبکه‌های اجتماعی
# لوگوی کوچک را خوب نشان نمی‌دهند؛ این تصویر همان هنر خود دنیاهاست.
SHARE_CARD = "assets/brand/hivanu/share-default.jpg"
SHARE_CARDS = {"ghazgolang": "assets/brand/hivanu/share-ghaz.jpg"}


def page_url(path):
    """نشانی یکتای صفحه برای canonical و og:url.

    «index.html» به «/» تبدیل می‌شود تا هر صفحه یک نشانی رسمی داشته باشد و
    صفحهٔ اول و صفحه‌های بخش‌ها با و بدون index.html دو نسخه حساب نشوند.
    """
    if path.endswith("index.html"):
        path = path[: -len("index.html")]
    return f"{SITE_URL}/{path}" if path else f"{SITE_URL}/"


def page(path, title, desc, body, prefix="", active="", extra_class="", scripts="",
         head_extra="", og_image=None, noindex=False, root=False):
    # صفحهٔ ۴۰۴ در هر نشانی ناشناسی سرو می‌شود، پس مسیر نسبی در آن می‌شکند
    # («/a/b/c» یعنی CSS از «/a/b/assets/...» خوانده می‌شود). همهٔ مسیرهای
    # این صفحه مطلق‌اند تا در هر عمقی درست بار شود.
    if root:
        prefix, depth = "/", "/"
    else:
        depth = "../" * path.count("/")
    url = page_url(path)
    # پیش‌نمایش اشتراک‌گذاری باید نشانی مطلق باشد؛ مسیر نسبی در شبکه‌های
    # اجتماعی و پیام‌رسان‌ها تصویر نمی‌دهد.
    og_img = f"{SITE_URL}/{og_image or SHARE_CARD}"
    robots = '<meta name="robots" content="noindex, nofollow">\n' if noindex else ""
    canonical = "" if noindex else f'<link rel="canonical" href="{url}">\n'
    full = f'''<!DOCTYPE html>
<html lang="fa" dir="rtl" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{THEME_INIT}
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
{robots}{canonical}<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="HIVANU">
<meta property="og:locale" content="fa_IR">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{og_img}">
<meta property="og:image:alt" content="{esc(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(desc)}">
<meta name="twitter:image" content="{og_img}">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0b141b" media="(prefers-color-scheme: dark)">
<link rel="icon" href="{prefix}assets/brand/hivanu/favicon.png" type="image/png">
<link rel="preload" href="{prefix}assets/fonts/Vazirmatn-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{prefix}assets/css/hivanu.css">
{head_extra}
</head>
<body class="{extra_class}" data-prefix="{depth}">
{nav(prefix, active)}
<main id="main">{body}</main>
{footer(prefix)}
<script src="{prefix}assets/js/app.js" defer></script>
<script src="{prefix}assets/js/hivanu.js" defer></script>
<script src="{prefix}assets/js/hivanu-live.js" defer></script>
{scripts}
</body>
</html>
'''
    out = SITE / path
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(full, encoding="utf-8")


def section_card(s, prefix=""):
    soon = "" if s["cta"] else '<span class="tag tag--warn">به‌زودی</span>'
    return f'''<a class="hv-card" style="--hv:{s["color"]}" href="{prefix}{s["slug"]}/">
  <span class="hv-card__media" data-media="section_{s["slug"]}" aria-hidden="true"></span>
  <span class="hv-card__en">{esc(s["en"])}</span>
  <h3>{esc(s["fa"])}</h3>
  <p>{esc(s["tag"])}</p>
  <div class="hv-card__foot">{soon}<span class="hv-arrow" aria-hidden="true">←</span></div>
</a>'''


def world_card(w, prefix=""):
    art = w.get("art")
    if art:
        media = (f'<img class="hv-world__img" data-media="world_{w["slug"]}" src="{prefix}{art}" '
                 f'alt="" loading="lazy" decoding="async">')
        cls = "hv-world hv-world--art"
    else:
        media = f'<span class="hv-world__media" data-media="world_{w["slug"]}" aria-hidden="true"></span>'
        cls = "hv-world"
    return f'''<a class="{cls}" style="--hv:{w["color"]}" href="{prefix}worlds/{w["slug"]}.html">
  {media}
  <span class="hv-world__badge">{esc(w["status"])}</span>
  <h3>{esc(w["fa"])}</h3>
  <p>{esc(w["tag"])}</p>
  <span class="hv-world__age">{esc(w["age"])}</span>
</a>'''


# ───────────────────────────── صفحهٔ اول: تجربه، نه کاتالوگ
# چهار در اصلی با نام واقعی بخش‌ها؛ هیچ محتوای ساختگی ساخته نمی‌شود.
DOORS = [
    ("hivanma/", "تماشا کن", "فیلم، انیمیشن و قصه", "#2f6f9e", "clapper"),
    ("hivazi/", "بازی کن", "بازی، چالش و مأموریت", "#6b5aa8", "gamepad"),
    ("hivaro/", "خودت را کشف کن", "علاقه، توانایی و مسیر", "#1f8a72", "compass"),
    ("hivamooz/", "یاد بگیر", "کارگاه، کلاس و رویداد", "#2aa1a2", "spark"),
]


def door_card(href, title, sub, color, icon, prefix=""):
    return f'''<a class="hv-door" style="--hv:{color}" href="{prefix}{href}">
  <span class="hv-door__icon" aria-hidden="true">{ICONS.get(icon, "")}</span>
  <span class="hv-door__title">{esc(title)}</span>
  <span class="hv-door__sub">{esc(sub)}</span>
  <span class="hv-door__go" aria-hidden="true">←</span>
</a>'''


# آیکون‌های خطی ساده، بدون تصویر بیرونی.
ICONS = {
    "clapper": '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="8" width="20" height="12" rx="2"/><path d="M2 8l3-4h14l3 4"/><path d="M7 8v12M12 8v12M17 8v12"/></svg>',
    "gamepad": '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 11h4M8 9v4"/><circle cx="16" cy="10" r="1.4"/><circle cx="18.5" cy="12.5" r="1.4"/><path d="M7.5 6h9a4 4 0 0 1 0 8h-9a3 3 0 0 1-3-3V9a3 3 0 0 0 3-3z"/></svg>',
    "compass": '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5 9 15.5l-2-2 6.5-7z"/></svg>',
    "spark": '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.5 6.5l2.5 2.5M15 15l2.5 2.5M17.5 6.5 15 9M9 15l-2.5 2.5"/></svg>',
}


def build_gateway():
    ages = "".join(
        f'<button type="button" class="hv-age" data-age="{esc(a)}">{esc(a)}</button>' for a in BRAND["ages"])
    doors = "".join(door_card(*d) for d in DOORS)
    programs = "".join(program_card(pr, "") for pr in PROGRAMS[:3])
    body = f'''
<section class="home-hero" data-section="hero">
  <picture class="home-hero__bg">
    <source media="(max-width: 640px)" srcset="assets/media/home-hero-760.webp" type="image/webp">
    <source media="(max-width: 1200px)" srcset="assets/media/home-hero-1100.webp" type="image/webp">
    <img data-media="home_hero" src="assets/media/home-hero-1400.webp" alt="" aria-hidden="true" loading="eager" fetchpriority="high">
  </picture>
  <div class="home-hero__veil" aria-hidden="true"></div>
  <div class="container home-hero__inner">
    <p class="hv-kicker">HIVANU · هیوانو</p>
    <h1 class="home-hero__title" data-text="home_title">{esc(BRAND["tagline"])}</h1>
    <p class="home-hero__lead" data-text="home_lead">دنیای کشف، بازی و ساختن برای ۱۰ تا ۱۸ ساله‌ها و خانواده‌شان.</p>
    <div class="home-hero__actions">
      <a class="btn btn--accent btn--lg" href="account/">شروع ماجراجویی</a>
      <a class="btn btn--ghost btn--lg" href="hivava/">ورود والدین</a>
    </div>
    <p class="home-hero__note">یک حساب برای همهٔ بخش‌ها · بدون رتبه‌بندی · بدون حکم استعداد</p>
  </div>
</section>

<section class="section section--tight" data-section="doors"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">از کجا شروع کنیم</span><h2>دوست داری امروز چه کار کنی؟</h2></div></div>
  <div class="hv-doors">{doors}</div>
</div></section>

<section class="section" data-section="worlds"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">دنیاها</span><h2>دنیاهای هیوانو</h2></div>
    <a class="link-arrow" href="worlds/">همهٔ دنیاها</a></div>
  <div class="hv-worlds">{"".join(world_card(w) for w in WORLDS)}</div>
</div></section>

<section class="section section--alt" data-section="programs"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">هیواموز</span><h2>کارگاه‌های پیش‌رو</h2></div>
    <a class="link-arrow" href="hivamooz/programs/">همهٔ برنامه‌ها</a></div>
  <div class="hv-programs">{programs}</div>
</div></section>

<section class="section" data-section="parents"><div class="container">
  <div class="hv-parent-band">
    <div>
      <span class="eyebrow">هیواوا</span>
      <h2>همراه فرزندت باش، نه ناظر پاسخ‌هایش</h2>
      <p>والد گزارش فعالیت و رضایت‌ها را می‌بیند، نه پاسخ خام و یادداشت خصوصی نوجوان. سه رضایت جدا و هر کدام قابل لغو.</p>
      <div class="hero__actions"><a class="btn btn--primary" href="hivava/">بخش والدین</a>
        <a class="btn btn--ghost" href="hivanu/">هیوانو چیست</a></div>
    </div>
    <div class="hv-parent-band__art" aria-hidden="true">
      <span>گزارش رشد</span><span>سه رضایت جدا</span><span>بدون رتبه‌بندی</span><span>ارتباط امن</span>
    </div>
  </div>
</div></section>

<section class="section section--alt" data-section="sections"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">بخش‌ها</span><h2>یک اکوسیستم، چند در</h2></div>
    <a class="link-arrow" href="hivanu/">قواعد هیوانو</a></div>
  <div class="hv-grid">{"".join(section_card(s) for s in SECTIONS)}</div>
</div></section>

<section class="section" data-section="play"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">همین حالا</span><h2>بازی کن، بدون نصب</h2></div>
    <a class="link-arrow" href="hivazi/">کتابخانهٔ بازی‌ها</a></div>
  <div class="hz-grid hz-grid--home">
    <a class="hz-card" href="hivaro/play/?m=swing" aria-label="بازی تابِ چوبی">
      <span class="hz-card__media"><img class="hz-card__img" src="assets/img/games/zero01-swing-poster.webp" alt="" loading="lazy" decoding="async"></span>
      <span class="hz-card__body">
        <span class="hz-card__top"><span class="hz-card__cat">هماهنگی و زمان‌بندی</span><span class="hz-card__cat hz-card__cat--soft">۵ دقیقه</span></span>
        <h3 class="hz-card__title">تابِ چوبی</h3>
        <span class="hz-card__desc">رو به اشیای چوبی شهر می‌چسبد و تاب می‌خورد؛ تا درِ موزه پرواز کن.</span>
        <span class="hz-card__go">بازی کن ←</span>
      </span>
    </a>
    <a class="hz-card" href="hivaro/play/?m=runner" aria-label="بازی دویدن گُرگُر">
      <span class="hz-card__media"><img class="hz-card__img" src="assets/img/games/gr01-gorgy-poster.webp" alt="" loading="lazy" decoding="async"></span>
      <span class="hz-card__body">
        <span class="hz-card__top"><span class="hz-card__cat">واکنش و تمرکز</span><span class="hz-card__cat hz-card__cat--soft">۵ دقیقه</span></span>
        <h3 class="hz-card__title">دویدن گُرگُر</h3>
        <span class="hz-card__desc">گُرگُر می‌دود؛ سکه جمع کن، از بمب و تله و مرداب رد شو و به درِ خروج برس.</span>
        <span class="hz-card__go">بازی کن ←</span>
      </span>
    </a>
    <a class="hz-card" href="hivaro/play/?m=tunnels" aria-label="بازی تونل‌های موش کور">
      <span class="hz-card__media"><img class="hz-card__img" src="assets/img/games/gr02-mole-sheet.webp" alt="" loading="lazy" decoding="async"></span>
      <span class="hz-card__body">
        <span class="hz-card__top"><span class="hz-card__cat">مسیریابی</span><span class="hz-card__cat hz-card__cat--soft">۶ دقیقه</span></span>
        <h3 class="hz-card__title">تونل‌های موش کور</h3>
        <span class="hz-card__desc">تکه‌های تونل را بچرخان تا موش کور به زیر موزه برسد.</span>
        <span class="hz-card__go">بازی کن ←</span>
      </span>
    </a>
  </div>
  <p class="hz-note">بازی‌ها در مرورگر اجرا می‌شوند و بدون نصب کار می‌کنند. ثبت داده فقط با رضایت خودت انجام می‌شود.</p>
</div></section>

<section class="section" data-section="gate"><div class="container">
  <div class="hv-gate">
    <div class="hv-gate__inner">
      <p class="hv-kicker">شخصی‌سازی</p>
      <h2 class="hv-gate__title">از کدام در وارد می‌شوی؟</h2>
      <p class="hv-gate__lead">با یک انتخاب، سه پیشنهاد متناسب با نقش و سن می‌بینی. هیچ داده‌ای ذخیره نمی‌شود.</p>
      <div class="hv-gate__roles" role="group" aria-label="انتخاب نقش">
        <button type="button" class="hv-role" data-role="teen">
          <strong>نوجوانم</strong><span>تماشا، بازی، یادگیری و کشف مسیر</span>
        </button>
        <button type="button" class="hv-role" data-role="parent">
          <strong>والد هستم</strong><span>گزارش، اجازه‌ها و همراهی</span>
        </button>
      </div>
      <div class="hv-agebox" data-agebox hidden>
        <p>چند سالته؟ <span class="small muted">(برای والد: سن فرزند)</span></p>
        <div class="hv-agebox__list">{ages}</div>
      </div>
      <div class="hv-result" data-gate-result hidden></div>
      <p class="hv-gate__note">یک حساب برای همهٔ بخش‌ها؛ بدون رتبه‌بندی و بدون حکم استعداد.</p>
    </div>
  </div>
</div></section>'''
    page("index.html", "هیوانو | دنیای نوجوان‌ها", BRAND["intro"], body, "", "",
         head_extra='<link rel="stylesheet" href="assets/css/hivazi.css">')


# ───────────────────────────── هیوانو چیست
def build_about():
    principles = "".join(
        f'<div class="hv-principle"><h3>{esc(t)}</h3><p>{esc(d)}</p></div>' for t, d in PRINCIPLES)
    loop = "".join(f'<li><span>{i+1}</span>{esc(x)}</li>' for i, x in enumerate(LOOP))
    body = f'''
<section class="page-hero hv-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span>هیوانو</span></nav>
    <p class="hv-kicker">HIVANU</p>
    <h1>هیوانو چیست؟</h1>
    <p class="lead">{esc(BRAND["intro"])}</p>
  </div>
</section>
<section class="section"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">حلقهٔ تجربه</span><h2>از تجربه تا قدم بعدی</h2></div></div>
  <ol class="hv-loop">{loop}</ol>
</div></section>
<section class="section section--alt"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">قواعد</span><h2>آنچه در هیوانو قفل است</h2></div></div>
  <div class="hv-principles">{principles}</div>
</div></section>
<section class="section"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">بخش‌ها</span><h2>یک اکوسیستم، چند در</h2></div></div>
  <div class="hv-grid">{"".join(section_card(s, "../") for s in SECTIONS)}</div>
</div></section>'''
    page("hivanu/index.html", "هیوانو چیست | HIVANU", BRAND["intro"], body, "../", "hivanu/")


# ───────────────────────────── هیوارو: تجمیع طرح‌ها در یک مدل
HIVARO_BODY = """
<section class="section"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">چه هست، چه نیست</span><h2>یک آینه، نه یک برچسب</h2></div></div>
  <div class="hv-two">
    <div class="hv-two__col hv-two__col--yes">
      <h3>هیوارو این کارها را می‌کند</h3>
      <ul class="feature-list">
        <li>در چند مأموریت کوتاه، رفتار واقعی‌ات را در حل مسئله مشاهده می‌کند</li>
        <li>شواهد همین اجرا را با زبان توصیفی و احتمالی نشان می‌دهد</li>
        <li>چند قدم بعدی پیشنهاد می‌دهد: کارگاه، پروژه، تجربهٔ تازه</li>
        <li>گزارش را با تو و با اطلاع والدت به اشتراک می‌گذارد</li>
      </ul>
    </div>
    <div class="hv-two__col hv-two__col--no">
      <h3>هیوارو این کارها را نمی‌کند</h3>
      <ul class="feature-list feature-list--no">
        <li>استعداد، هوش یا شخصیت را اندازه نمی‌گیرد و نمره نمی‌دهد</li>
        <li>رشته یا شغل تعیین نمی‌کند</li>
        <li>تو را با نوجوان دیگر مقایسه نمی‌کند و رتبه نمی‌سازد</li>
        <li>پاسخ خام یا لاگ بازی را به والد نشان نمی‌دهد</li>
      </ul>
    </div>
  </div>
</div></section>

<section class="section section--alt"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">ابعاد</span><h2>چه چیزی را می‌بینیم؟</h2></div></div>
  <div class="hv-grid">
    <div class="hv-card" style="--hv:#6b5aa8"><h3>پایداری در دشواری</h3><p>ادامه‌دادن تلاش پس از شکست و بازگشت به مسئله.</p></div>
    <div class="hv-card" style="--hv:#2aa1a2"><h3>برنامه‌ریزی</h3><p>اندیشیدن پیش از اقدام و ساختن مسیر رسیدن به هدف.</p></div>
    <div class="hv-card" style="--hv:#1f8a72"><h3>انطباق‌پذیری</h3><p>تغییر راهبرد وقتی راه قبلی جواب نمی‌دهد.</p></div>
    <div class="hv-card" style="--hv:#c8892f"><h3>انعطاف شناختی</h3><p>تغییر سریع قاعدهٔ ذهنی وقتی شرط مسئله عوض می‌شود.</p></div>
  </div>
  <p class="small muted" style="margin-top:14px">این‌ها سازه‌های مشاهده‌پذیر در بازی‌اند، نه ویژگی ثابت شخصیت. یک اجرا فقط یک نمونهٔ کوچک است.</p>
</div></section>

<section class="section"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">بازی‌ها</span><h2>همین حالا بازی کن</h2></div>
    <a class="link-arrow" href="play/">همهٔ بازی‌ها</a></div>
  <div class="hv-programs">
    <a class="hv-program" href="play/?m=swing">
      <div class="hv-program__top"><h3>تابِ چوبی</h3><span class="tag">۵ دقیقه</span></div>
      <p>رو با نگه‌داشتن دکمه به اشیای چوبی می‌چسبد، تاب می‌خورد و به درِ موزه می‌رسد.</p>
      <div class="hv-program__foot"><span class="small muted">دنیای زیرو · هماهنگی و زمان‌بندی · ۴ مرحله</span></div>
    </a>
    <a class="hv-program" href="play/?m=runner">
      <div class="hv-program__top"><h3>دویدن گُرگُر</h3><span class="tag">۵ دقیقه</span></div>
      <p>گُرگُر می‌دود؛ سکه جمع کن، از بمب و تله و مرداب رد شو و به درِ خروج برس.</p>
      <div class="hv-program__foot"><span class="small muted">دنیای گرگران · واکنش و تمرکز</span></div>
    </a>
    <a class="hv-program" href="play/?m=tunnels">
      <div class="hv-program__top"><h3>تونل‌های موش کور</h3><span class="tag">۶ دقیقه</span></div>
      <p>تکه‌های تونل را بچرخان تا موش کور به زیر موزه برسد.</p>
      <div class="hv-program__foot"><span class="small muted">دنیای گرگران · مسیریابی · ۹ مرحله</span></div>
    </a>
    <a class="hv-program" href="play/?m=bridge">
      <div class="hv-program__top"><h3>پل گمشده</h3><span class="tag">۵ دقیقه</span></div>
      <p>مسیری از سنگ‌ها بساز که مسافر را به آن سوی دره برساند. پرتگاه‌ها را کشف کن.</p>
      <div class="hv-program__foot"><span class="small muted">برنامه‌ریزی · پایداری</span></div>
    </a>
    <a class="hv-program" href="play/?m=lights">
      <div class="hv-program__top"><h3>چراغ‌های شهر</h3><span class="tag">۵ دقیقه</span></div>
      <p>همهٔ چراغ‌ها را روشن کن؛ هر کلیک، همسایه‌ها را هم عوض می‌کند.</p>
      <div class="hv-program__foot"><span class="small muted">پایداری · انطباق</span></div>
    </a>
    <a class="hv-program" href="play/?m=sort">
      <div class="hv-program__top"><h3>قانون عوض می‌شود</h3><span class="tag">۴ دقیقه</span></div>
      <p>کارت‌ها را دسته‌بندی کن؛ وسط کار قاعده عوض می‌شود.</p>
      <div class="hv-program__foot"><span class="small muted">انعطاف شناختی</span></div>
    </a>
    <a class="hv-program" href="play/?m=galaxy">
      <div class="hv-program__top"><h3>رمزگشای کهکشان</h3><span class="tag">۸ دقیقه</span></div>
      <p>الگوی پنهان ستاره‌ها را پیدا کن و رمز هر سیاره را بگشا.</p>
      <div class="hv-program__foot"><span class="small muted">کشف الگو · ۱۵ مرحله</span></div>
    </a>
    <a class="hv-program" href="play/?m=ghaz">
      <div class="hv-program__top"><h3>غاز کارآگاه</h3><span class="tag">۵ دقیقه</span></div>
      <p>سرنخ‌ها را بخوان، حرف چهار نفر را مقایسه کن و بگو کدام یکی دروغ می‌گوید.</p>
      <div class="hv-program__foot"><span class="small muted">دنیای غازگُلَنگ · استدلال و توجه · ۴ پرونده</span></div>
    </a>
  </div>
</div></section>

<section class="section section--alt"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">مسیر شواهد</span><h2>از یک کلیک تا یک قدم بعدی</h2></div></div>
  <div class="hv-loop hv-loop--steps">
    <span>مأموریت</span><span>رفتار ثبت‌شده</span><span>شاخص</span><span>شاهد</span><span>گزارش</span><span>پیشنهاد</span>
  </div>
  <div class="hv-grid" style="margin-top:22px">
    <div class="hv-principle"><h3>۱. مأموریت</h3><p>یک تسک کوتاه که رفتار موردنظر را طبیعی برمی‌انگیزد، نه در فضای آزمون.</p></div>
    <div class="hv-principle"><h3>۲. رفتار</h3><p>حرکت، تلاش مجدد، زمان درنگ و تغییر مسیر ثبت می‌شود.</p></div>
    <div class="hv-principle"><h3>۳. شاخص</h3><p>رویدادهای خام به چند شاخص ساده و تکرارپذیر تبدیل می‌شوند.</p></div>
    <div class="hv-principle"><h3>۴. شاهد</h3><p>هر شاخص به یک بُعد وصل می‌شود و در سه سطح کم، میانه و پررنگ گزارش می‌شود.</p></div>
    <div class="hv-principle"><h3>۵. گزارش</h3><p>زبان توصیفی و احتمالی؛ بدون نمره، بدون رتبه، بدون برچسب.</p></div>
    <div class="hv-principle"><h3>۶. پیشنهاد</h3><p>چند قدم بعدی، نه یک مسیر قطعی. انتخاب با خودت است.</p></div>
  </div>
</div></section>

<section class="section"><div class="container">
  <div class="hv-parent-band">
    <div>
      <span class="eyebrow">داده و رضایت</span>
      <h2>داده‌ات مال خودت است</h2>
      <p>هیوارو بدون رضایت «پردازش داده» هیچ چیزی ثبت نمی‌کند. والد گزارش توصیفی را می‌بیند، نه پاسخ خام و نه لاگ بازی. هر زمان بخواهی، همهٔ دادهٔ هیوارو با یک دکمه پاک می‌شود.</p>
      <div class="hero__actions"><a class="btn btn--primary" href="play/">شروع کن</a>
        <a class="btn btn--ghost" href="../account/">حساب و رضایت‌ها</a></div>
    </div>
    <div class="hv-parent-band__art" aria-hidden="true">
      <span>بدون رضایت، بدون داده</span><span>بدون نمره و رتبه</span><span>حذف با یک دکمه</span><span>والد گزارش می‌بیند</span>
    </div>
  </div>
</div></section>
"""


# وضعیت واقعی هر بخش — از ادعای «آماده» برای چیزی که نیست پرهیز می‌کند.
STATUS_NOTE = {
    "hivaro": "هفت مأموریت کوتاه فعال است، از جمله دو بازی دنیای گرگران و یک بازی دنیای زیرو. گزارش توصیفی و پیشنهاد قدم بعدی ساخته شده. "
              "اعتبارسنجی روان‌سنجی هنوز انجام نشده و ادعا نمی‌شود.",
    "hivamooz": "برنامه‌ها فهرست شده‌اند؛ تاریخ و ثبت‌نام هر دوره پس از تأیید اعلام می‌شود.",
    "hivabazaar": "فروشگاه باز است؛ محصولات پس از تأیید عرضه اضافه می‌شوند.",
    "hivazi": "بازی‌های آماده از همین صفحه قابل بازی‌اند؛ بازی تازه از پنل مدیریت به همین فهرست اضافه می‌شود.",
}
STATUS_TAG = {"hivaro": "ok", "hivamooz": "warn", "hivabazaar": "warn", "hivazi": "ok"}
STATUS_LABEL = {"hivaro": "بازی‌ها فعال", "hivamooz": "به‌زودی", "hivabazaar": "به‌زودی", "hivazi": "بازی‌ها فعال"}


# ───────────────────────────── کتابخانهٔ بازی‌های هیوازی
# فهرست از همان بانک مشترک هیوارو خوانده می‌شود؛ این صفحه فقط نمایش می‌دهد.
HIVAZI_BODY = '''<section class="section section--alt" id="library"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">کتابخانهٔ بازی‌ها</span><h2>همین حالا بازی کن</h2></div>
    <a class="link-arrow" href="../hivaro/play/">همهٔ بازی‌های هیوارو</a></div>
  <p class="hz-lede">همهٔ بازی‌ها یک بانک مشترک دارند: آنچه در هیوازی می‌بینی، همان چیزی است که در هیوارو هم بازی می‌شود.</p>
  <div class="hz-filter" data-hz-filter aria-label="صافی دسته‌بندی"></div>
  <div class="hz-grid" data-games-host>
    <p class="hz-status" data-hz-status>فهرست بازی‌ها در حال بارگذاری است…</p>
  </div>
  <noscript><p class="hz-status">برای دیدن فهرست بازی‌ها جاوااسکریپت لازم است. بازی‌ها از <a href="../hivaro/play/">صفحهٔ هیوارو</a> هم باز می‌شوند.</p></noscript>
  <p class="hz-note">این بازی‌ها برای تجربه و سرگرمی‌اند؛ نتیجهٔ یک اجرا اندازه‌گیری توانایی نیست و هیچ رتبه‌بندی فردی در کار نیست.</p>
</div></section>'''


# ───────────────────────────── صفحهٔ هر بخش
def build_sections():
    for s in SECTIONS:
        feats = "".join(f"<li>{esc(f)}</li>" for f in s["features"])
        cta = (f'<a class="btn btn--primary" href="../{s["cta"][1]}">{esc(s["cta"][0])}</a>'
               if s["cta"] else '<span class="tag tag--warn">به‌زودی</span>')
        extra = ""
        if s["slug"] == "hivamooz":
            extra = f'''<section class="section section--alt"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">برنامه‌ها</span><h2>کارگاه‌های پیش‌رو</h2></div>
    <a class="link-arrow" href="programs/">همهٔ برنامه‌ها</a></div>
  <div class="hv-programs">{"".join(program_card(p, "../") for p in PROGRAMS[:3])}</div>
</div></section>'''
        if s["slug"] == "hivaro":
            extra = HIVARO_BODY
        if s["slug"] == "hivazi":
            extra = HIVAZI_BODY

        if s["slug"] == "hivava":
            extra = f'''<section class="section section--alt"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">رضایت‌ها</span><h2>سه رضایت جدا</h2></div></div>
  <div class="hv-consents">
    <div class="hv-principle"><h3>شرکت در برنامه</h3><p>اجازهٔ حضور در کارگاه یا رویداد مشخص.</p></div>
    <div class="hv-principle"><h3>پردازش داده</h3><p>اجازهٔ ثبت و استفاده از داده برای پیشنهاد مسیر.</p></div>
    <div class="hv-principle"><h3>تصویر و انتشار</h3><p>اجازهٔ استفاده از تصویر و صدا؛ جدا از دو مورد قبل.</p></div>
  </div>
  <p class="small muted" style="margin-top:14px">هر رضایت جداگانه و قابل لغو است. والد گزارش و رضایت‌ها را می‌بیند، نه پاسخ خام و یادداشت خصوصی نوجوان.</p>
</div></section>'''
        body = f'''
<section class="page-hero hv-hero" style="--hv:{s["color"]}">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <a href="../hivanu/">هیوانو</a> ← <span>{esc(s["fa"])}</span></nav>
    <p class="hv-kicker">{esc(s["en"])}</p>
    <h1>{esc(s["fa"])}</h1>
    <p class="lead">{esc(s["desc"])}</p>
    <div class="hero__badges"><span class="chip">{esc(s["tag"])}</span><span class="chip">گروه سنی {esc(s["age"])}</span></div>
  </div>
</section>
<section class="section"><div class="container split">
  <div>
    <h2>در {esc(s["fa"])} چه هست؟</h2>
    <ul class="feature-list">{feats}</ul>
    <div class="hero__actions" style="margin-top:18px">{cta}<a class="btn btn--ghost" href="../hivanu/">بازگشت به هیوانو</a></div>
  </div>
  <div class="card"><h3>چه چیزی در راه است؟</h3>
    <p>{esc(s["tag"])}. {esc(STATUS_NOTE.get(s["slug"], "این بخش هنوز باز نشده. وقتی آماده شد، از همین‌جا می‌توانی واردش شوی."))}</p>
    <span class="tag tag--{STATUS_TAG.get(s["slug"], "warn")}">{esc(STATUS_LABEL.get(s["slug"], "به‌زودی"))}</span>
  </div>
</div></section>
{extra}'''
        scripts = head_extra = ""
        if s["slug"] == "hivazi":
            head_extra = '<link rel="stylesheet" href="../assets/css/hivazi.css">'
            scripts = '<script src="../assets/js/hivazi-library.js" defer></script>'
        page(f'{s["slug"]}/index.html', f'{s["fa"]} | HIVANU', s["desc"], body, "../",
             f'{s["slug"]}/', scripts=scripts, head_extra=head_extra)


def program_card(p, prefix=""):
    return f'''<article class="hv-program">
  <div class="hv-program__top"><span class="tag">{esc(p["kind"])}</span><span class="tag tag--warn">تاریخ جدید به‌زودی</span></div>
  <h3>{esc(p["fa"])}</h3>
  <p>{esc(p["desc"])}</p>
  <dl class="hv-meta">
    <div><dt>گروه سنی</dt><dd>{esc(p["age"])}</dd></div>
    <div><dt>مدت</dt><dd>{esc(p["duration"])}</dd></div>
    <div><dt>برگزاری</dt><dd>{esc(p["mode"])}</dd></div>
  </dl>
  <div class="hv-program__foot"><span class="small muted">قیمت و تاریخ پس از تأیید اعلام می‌شود.</span></div>
</article>'''


def build_programs():
    body = f'''
<section class="page-hero hv-hero" style="--hv:#2f6f9e">
  <div class="container">
    <nav class="crumbs"><a href="../../index.html">خانه</a> ← <a href="../">هیواموز</a> ← <span>برنامه‌ها</span></nav>
    <p class="hv-kicker">HIVAMOOZ · PROGRAMS</p>
    <h1>برنامه‌های هیواموز</h1>
    <p class="lead">کارگاه‌ها و کلاس‌های تجربه‌محور در کافه فیکا. تاریخ‌های جدید و قیمت‌ها پس از تأیید اعلام می‌شود.</p>
  </div>
</section>
<section class="section"><div class="container">
  <div class="hv-programs">{"".join(program_card(p) for p in PROGRAMS)}</div>
  <p class="form-note" style="margin-top:20px">«استعدادیابی» در این صفحه به معنای کشف علاقه و مسیر است؛ آزمون تشخیصی یا تعیین قطعی رشته و شغل نیست.</p>
</div></section>'''
    page("hivamooz/programs/index.html", "برنامه‌های هیواموز | HIVANU",
         "کارگاه‌های مجسمه، عکاسی، قصه‌گویی و بازی‌سازی هیوانو در کافه فیکا.",
         body, "../../", "hivamooz/")


# ───────────────────────────── دنیاها
def build_worlds():
    body = f'''
<section class="page-hero hv-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span>دنیاها</span></nav>
    <p class="hv-kicker">WORLDS</p>
    <h1>دنیاهای داستانی</h1>
    <p class="lead">هر دنیا یک در است، نه یک دستهٔ شغلی. «هی» و «وا» میزبان کل پلتفرم‌اند، نه یک دنیای جدا.</p>
  </div>
</section>
<section class="section"><div class="container">
  <div class="hv-worlds">{"".join(world_card(w, "../") for w in WORLDS)}</div>
</div></section>'''
    page("worlds/index.html", "دنیاهای هیوانو | HIVANU",
         "دروازهٔ دنیاهای داستانی هیوانو: زیرو، گرگران و غازگُلَنگ.", body, "../", "worlds/")

    for w in WORLDS:
        if w.get("story"):
            body = zero_world_page(w) if w["slug"] == "zero" else (
                ghaz_world_page(w) if w["slug"] == "ghazgolang" else story_world_page(w))
        else:
            body = world_page(w)
        head = ('<link rel="stylesheet" href="../assets/css/world-zero.css">'
                if w["slug"] == "zero" else
                '<link rel="stylesheet" href="../assets/css/world-ghaz.css">'
                if w["slug"] == "ghazgolang" else "")
        page(f'worlds/{w["slug"]}.html', f'دنیای {w["fa"]} | HIVANU',
             f'دروازهٔ دنیای داستانی {w["fa"]}: {w["tag"]}', body, "../", "worlds/",
             head_extra=head, og_image=SHARE_CARDS.get(w["slug"]))



# ───────────────────────────── صفحهٔ یک دنیا (چیدمان نسخهٔ دوم)
WORLD_FEATURES = [
    ("انیمیشن", "قسمت‌های کوتاه و بلند این دنیا"),
    ("بازی", "بازی‌های مرتبط با داستان"),
    ("داستان", "کتاب و قصهٔ صوتی"),
    ("مأموریت", "چالش‌های گروهی و فردی"),
    ("باشگاه", "نشان پیشرفت شخصی"),
    ("محصولات", "کتاب، پوشاک و بازی رومیزی"),
]


def world_page(w):
    feats = "".join(
        f'<div class="world-feature"><strong>{esc(n)}</strong><span>{esc(d)}</span></div>'
        for n, d in WORLD_FEATURES)
    links = "".join(f'<a class="btn btn--ghost btn--sm" href="../{s["slug"]}/">{esc(s["fa"])}</a>' for s in SECTIONS[:3])
    others = "".join(world_card(x, "../") for x in WORLDS if x["slug"] != w["slug"])
    return f'''
<section class="world-hero" style="--hv:{w["color"]}">
  <div class="container world-hero__inner">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <a href="./">دنیاها</a> ← <span>{esc(w["fa"])}</span></nav>
    <div class="world-hero__grid">
      <div>
        <p class="hv-kicker">{esc(w["en"])}</p>
        <h1>{esc(w["fa"])}</h1>
        <p class="lead">{esc(w["tag"])}</p>
        <div class="hero__badges"><span class="chip">{esc(w["status"])}</span><span class="chip">گروه سنی {esc(w["age"])}</span></div>
        <div class="hero__actions">{links}</div>
      </div>
      <div class="world-art" data-media="world_{w["slug"]}" role="img" aria-label="تصویر دنیای {esc(w["fa"])}">
        <span class="world-art__note">تصویر رسمی این دنیا به‌زودی</span>
      </div>
    </div>
  </div>
</section>

<section class="section"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">در این دنیا</span><h2>چه چیزی هست؟</h2></div></div>
  <div class="world-features">{feats}</div>
</div></section>

<section class="section section--alt"><div class="container split">
  <div>
    <h2>داستان این دنیا</h2>
    <p>{esc(w["note"])}</p>
    <div class="hv-soon"><strong>به‌زودی</strong><span>کتاب مرجع این دنیا در حال تدوین است.</span></div>
  </div>
  <div class="card"><h3>از اینجا ادامه بده</h3><p>تماشا، بازی و کارگاه‌های مرتبط با این دنیا.</p>
    <div class="card__meta" style="margin-top:12px">{links}</div></div>
</div></section>

<section class="section"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">دنیاهای دیگر</span><h2>دروازهٔ دنیاها</h2></div>
    <a class="link-arrow" href="./">همهٔ دنیاها ←</a></div>
  <div class="hv-worlds">{others}</div>
</div></section>'''



# ───────────────────────────── دنیای زیرو
def zero_world_page(w):
    z = ZERO
    links = "".join(f'<a class="btn btn--ghost btn--sm" href="../{s["slug"]}/">{esc(s["fa"])}</a>' for s in SECTIONS[:3])
    others = "".join(world_card(x, "../") for x in WORLDS if x["slug"] != w["slug"])
    swatches = "".join(
        f'<li class="zw-swatch"><span class="zw-swatch__chip" style="--c:{c}"></span>'
        f'<strong>{esc(n)}</strong><span class="zw-swatch__hex" dir="ltr">{c}</span>'
        f'<span class="zw-swatch__use">{esc(u)}</span></li>' for c, n, u in z["palette"])
    rules = "".join(
        f'<div class="zw-rule"><h3>{esc(t)}</h3><p>{esc(d)}</p></div>' for t, d in z["language"])
    cast = "".join(
        f'<article class="zw-cast zw-cast--{esc(c["side"])}">'
        f'<div class="zw-cast__art"><img src="../{esc(c["img"])}" alt="{esc(c["name"])}" loading="lazy" decoding="async"></div>'
        f'<div class="zw-cast__body">'
        f'<span class="zw-cast__en" dir="ltr">{esc(c["en"])}</span>'
        f'<h3>{esc(c["name"])}</h3>'
        f'<p class="zw-cast__role">{esc(c["role"])}</p>'
        f'<p class="zw-cast__power"><strong>قدرت ویژه:</strong> {esc(c["power"])}</p>'
        f'<p class="zw-cast__line">{esc(c["line"])}</p>'
        f'</div></article>' for c in z["cast"])
    side = "".join(
        f'<li class="zw-neighbor"><strong>{esc(n)}</strong><span>{esc(d)}</span></li>'
        for n, d in z["side_cast"])
    places = "".join(
        f'<div class="zw-place"><strong>{esc(t)}</strong><span>{esc(d)}</span></div>'
        for t, d in z["places"])
    facts = "".join(
        f'<li><span>{esc(k)}</span><strong>{esc(v)}</strong></li>' for k, v in z["format"])
    lineup = "".join(
        f'<li class="zw-line"><strong>{esc(t)}</strong><span>{esc(d)}</span></li>' for t, d in z["lineup"])
    games = "".join(
        f'<a class="zw-game" href="../hivaro/play/?m={esc(g["key"])}">'
        f'<span class="zw-game__en" dir="ltr">{esc(g["en"])}</span>'
        f'<strong>{esc(g["fa"])}</strong>'
        f'<span class="zw-game__desc">{esc(g["desc"])}</span>'
        f'<span class="zw-game__tag">{esc(g["tag"])}</span>'
        f'<span class="zw-game__go">بازی کن ←</span></a>' for g in z["games"])
    if games:
        games_block = f'''
<section class="zw-band"><div class="container">
  <div class="zw-head"><span class="zw-eyebrow">بازی‌های این دنیا</span><h2>حالا بازی کن</h2>
    <p>بازی‌های کوتاه دنیای زیرو، با همان شخصیت‌ها و همان شهر. بدون نصب، در همان مرورگر.</p></div>
  <div class="zw-games">{games}</div>
</div></section>'''
    else:
        games_block = f'''
<section class="zw-band"><div class="container">
  <div class="zw-head"><span class="zw-eyebrow">بازی‌های این دنیا</span><h2>بازی در ساخت است</h2>
    <p>نخستین بازی دنیای زیرو در حال ساخت است. تا آن موقع، بازی‌های بقیهٔ دنیاها را از هیوازی اجرا کن.</p></div>
  <a class="btn btn--ghost btn--sm" href="../hivazi/">رفتن به هیوازی</a>
</div></section>'''
    return f'''
<section class="zw-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <a href="./">دنیاها</a> ← <span>{esc(w["fa"])}</span></nav>
    <div class="zw-hero__grid">
      <div class="zw-hero__text">
        <p class="zw-kicker" dir="ltr">XERO · THINK OUT OF THE BOX</p>
        <h1 class="zw-title">{esc(w["fa"])}</h1>
        <p class="zw-lede">{esc(w["tag"])}</p>
        <div class="hero__badges zw-badges"><span class="zw-chip">{esc(w["status"])}</span><span class="zw-chip">گروه سنی {esc(w["age"])}</span></div>
        <ul class="zw-facts">{facts}</ul>
        <div class="hero__actions">{links}</div>
      </div>
      <figure class="zw-hero__art">
        <img src="../{esc(w["art"])}" alt="خیابان شهر زیرو: زی، رو و دهان گنده میان اشیای دورریخته" loading="eager" decoding="async" fetchpriority="high">
        <figcaption>شهر زیرو — از تصویرهای رسمی دنیا</figcaption>
      </figure>
    </div>
  </div>
</section>

<section class="zw-band"><div class="container zw-origin">
  <p class="zw-eyebrow">قصه از کجا می‌آید</p>
  <p class="zw-origin__text">{esc(z["origin"])}</p>
  <p class="zw-motto">«{esc(z["motto"])}»</p>
  <p class="zw-theme">{esc(z["theme"])}</p>
</div></section>

<section class="zw-band zw-band--cream"><div class="container">
  <div class="zw-head"><span class="zw-eyebrow">شخصیت‌ها</span><h2>دو ابرقهرمان و یک دشمن</h2>
    <p>زی و رو در این شهر قهرمان‌اند، ولی هیچ‌کس جدی‌شان نمی‌گیرد؛ دهان گنده و نوچه‌هایش هم همین را دست‌مایهٔ خرابکاری می‌کنند.</p></div>
  <div class="zw-cast-grid">{cast}</div>
</div></section>

<section class="zw-band"><div class="container">
  <div class="zw-head"><span class="zw-eyebrow">دور و بر</span><h2>ساکنان شهر</h2>
    <p>شهر زیرو فقط دربارهٔ زی و رو نیست؛ هر گوشه‌اش کسی هست با کار و عادت خودش.</p></div>
  <ul class="zw-neighbors">{side}</ul>
</div></section>

<section class="zw-band zw-band--cream"><div class="container">
  <div class="zw-head"><span class="zw-eyebrow">این دنیا</span><h2>شهر زیرو کجاست؟</h2></div>
  <div class="zw-places">{places}</div>
</div></section>

<section class="zw-band"><div class="container">
  <div class="zw-episode">
    <span class="zw-eyebrow">{esc(z["episode"]["no"])}</span>
    <h2>{esc(z["episode"]["title"])}</h2>
    <p>{esc(z["episode"]["text"])}</p>
    <p class="zw-note">این قسمت نمونه‌ای از قصهٔ دنیاست؛ متن کامل و ترتیب انتشار با صاحب داستان تعیین می‌شود.</p>
  </div>
</div></section>

<section class="zw-band zw-band--cream"><div class="container">
  <div class="zw-head"><span class="zw-eyebrow">هویت بصری</span><h2>زبان تصویری زیرو</h2>
    <p>این پالت و این قاعده‌ها از خود تصویرهای رسمی دنیا گرفته شده‌اند.</p></div>
  <ul class="zw-palette">{swatches}</ul>
  <div class="zw-rules">{rules}</div>
</div></section>
{games_block}

<section class="zw-band zw-band--cream"><div class="container">
  <div class="zw-head"><span class="zw-eyebrow">در این دنیا</span><h2>چه چیزی ساخته می‌شود؟</h2></div>
  <ul class="zw-lineup">{lineup}</ul>
  <p class="zw-note">ترتیب انتشار و زمان‌بندی با صاحب داستان تعیین می‌شود؛ هیچ تاریخی اینجا اعلام نمی‌شود.</p>
</div></section>

<section class="zw-band"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">دنیاهای دیگر</span><h2>دروازهٔ دنیاها</h2></div>
    <a class="link-arrow" href="./">همهٔ دنیاها ←</a></div>
  <div class="hv-worlds">{others}</div>
</div></section>'''


# ───────────────────────────── دنیای غازگُلَنگ
def ghaz_world_page(w):
    g = GHAZGOLANG
    links = "".join(f'<a class="btn btn--ghost btn--sm" href="../{s["slug"]}/">{esc(s["fa"])}</a>' for s in SECTIONS[:3])
    others = "".join(world_card(x, "../") for x in WORLDS if x["slug"] != w["slug"])
    swatches = "".join(
        f'<li class="gh-swatch"><span class="gh-swatch__chip" style="--c:{c}"></span>'
        f'<strong>{esc(n)}</strong><span class="gh-swatch__hex" dir="ltr">{c}</span>'
        f'<span class="gh-swatch__use">{esc(u)}</span></li>' for c, n, u in g["palette"])
    rules = "".join(
        f'<div class="gh-rule"><h3>{esc(t)}</h3><p>{esc(d)}</p></div>' for t, d in g["language"])
    roles = "".join(
        f'<figure class="gh-role"><img src="../assets/img/worlds/{esc(img)}" '
        f'alt="غاز در نقش {esc(t)}" loading="lazy" decoding="async">'
        f'<figcaption><strong>{esc(t)}</strong><span>{esc(d)}</span></figcaption></figure>'
        for t, d, img in g["roles"])
    cast = "".join(
        f'<article class="gh-cast gh-cast--{esc(c["side"])}">'
        + (f'<div class="gh-cast__art"><img src="../{esc(c["img"])}" alt="{esc(c["name"])}" loading="lazy" decoding="async"></div>'
           if c["img"] else
           f'<div class="gh-cast__art gh-cast__art--type"><span dir="ltr">{esc(c["mark"])}</span></div>')
        + f'<div class="gh-cast__body">'
        f'<span class="gh-cast__en" dir="ltr">{esc(c["en"])}</span>'
        f'<h3>{esc(c["name"])}</h3>'
        f'<p class="gh-cast__role">{esc(c["role"])}</p>'
        f'<p class="gh-cast__power"><strong>قدرت ویژه:</strong> {esc(c["power"])}</p>'
        f'<p class="gh-cast__line">{esc(c["line"])}</p>'
        f'</div></article>' for c in g["cast"])
    side = "".join(
        f'<li class="gh-neighbor"><strong>{esc(n)}</strong><span>{esc(d)}</span></li>'
        for n, d in g["side_cast"])
    places = "".join(
        f'<div class="gh-place"><strong>{esc(t)}</strong><span>{esc(d)}</span></div>'
        for t, d in g["places"])
    steps = "".join(
        f'<li class="gh-step"><strong>{esc(t)}</strong><p>{esc(d)}</p></li>'
        for t, d in g["steps"])
    facts = "".join(
        f'<li><span>{esc(k)}</span><strong>{esc(v)}</strong></li>' for k, v in g["format"])
    lineup = "".join(
        f'<li class="gh-line"><strong>{esc(t)}</strong><span>{esc(d)}</span></li>' for t, d in g["lineup"])
    games = "".join(
        f'<a class="gh-game" href="../hivaro/play/?m={esc(x["key"])}">'
        f'<span class="gh-game__en" dir="ltr">{esc(x["en"])}</span>'
        f'<strong>{esc(x["fa"])}</strong>'
        f'<span class="gh-game__desc">{esc(x["desc"])}</span>'
        f'<span class="gh-game__tag">{esc(x["tag"])}</span>'
        f'<span class="gh-game__go">بازی کن ←</span></a>' for x in g["games"])
    if games:
        games_block = f'''
<section class="gh-band"><div class="container">
  <div class="gh-head"><span class="gh-eyebrow">بازی‌های این دنیا</span><h2>حالا بازی کن</h2>
    <p>بازی‌های کوتاه این دنیا، با همان دهکده و همان شخصیت‌ها. بدون نصب، در همان مرورگر.</p></div>
  <div class="gh-games">{games}</div>
</div></section>'''
    else:
        games_block = f'''
<section class="gh-band"><div class="container gh-empty">
  <div>
    <span class="gh-eyebrow">بازی‌های این دنیا</span>
    <h2>بازی این دنیا هنوز ساخته نشده</h2>
    <p>قصه و شخصیت‌ها آماده‌اند؛ بازی کوتاه غازگُلَنگ در نوبت ساخت است. تا آن موقع، بازی‌های بقیهٔ دنیاها در هیوازی در دسترس‌اند.</p>
  </div>
  <a class="btn btn--ghost btn--sm" href="../hivazi/">رفتن به هیوازی</a>
</div></section>'''
    return f'''
<section class="gh-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <a href="./">دنیاها</a> ← <span>{esc(w["fa"])}</span></nav>
    <div class="gh-hero__grid">
      <div class="gh-hero__text">
        <p class="gh-kicker" dir="ltr">GHAZGOLANG · DETECTIVE COMEDY</p>
        <h1 class="gh-title">{esc(w["fa"])}</h1>
        <p class="gh-lede">{esc(w["tag"])}</p>
        <div class="hero__badges gh-badges"><span class="gh-chip">{esc(w["status"])}</span><span class="gh-chip">{esc(w["age"])}</span></div>
        <ul class="gh-facts">{facts}</ul>
        <div class="hero__actions">{links}</div>
      </div>
      <figure class="gh-hero__art">
        <img data-media="world_ghazgolang" src="../assets/img/worlds/ghaz-hero.webp" alt="غاز کارآگاه و شیرِ شهردار؛ شیر نامه‌ای در دست دارد" loading="eager" decoding="async" fetchpriority="high">
        <figcaption>غاز و شیرِ شهردار — از تصویرهای رسمی دنیا</figcaption>
      </figure>
    </div>
  </div>
</section>

<section class="gh-band"><div class="container gh-origin">
  <div>
    <p class="gh-eyebrow">قصه از کجا می‌آید</p>
    <p class="gh-origin__text">{esc(g["origin"])}</p>
    <p class="gh-motto">«{esc(g["motto"])}»</p>
    <p class="gh-theme">{esc(g["theme"])}</p>
  </div>
  <figure class="gh-poster">
    <img src="../assets/img/worlds/ghaz-poster.webp" alt="غاز با کلاه آشپزی، روی صحنهٔ پرده‌سرخ" loading="lazy" decoding="async">
    <figcaption>پردهٔ سرخ — جایی که آیتم‌های کوتاه شروع می‌شوند</figcaption>
  </figure>
</div></section>

<section class="gh-band gh-band--paper"><div class="container">
  <div class="gh-head"><span class="gh-eyebrow">همیشه یک نقش</span><h2>غاز در هر قسمت یک نقش دارد</h2>
    <p>پیش از قصهٔ کارآگاهی، غاز در آیتم‌های کوتاه هر بار لباس تازه‌ای می‌پوشید. این پنج نقش از خود تصویرهای مجموعه‌اند.</p></div>
  <div class="gh-roles">{roles}</div>
</div></section>

<section class="gh-band"><div class="container">
  <div class="gh-head"><span class="gh-eyebrow">شخصیت‌ها</span><h2>کارآگاه، دستیار و دشمن</h2>
    <p>سه نفری که هر قسمت حول آن‌ها می‌چرخد.</p></div>
  <div class="gh-cast-grid">{cast}</div>
  <h3 class="gh-subhead">ساکنان دهکده</h3>
  <ul class="gh-neighbors">{side}</ul>
</div></section>

<section class="gh-band gh-band--paper"><div class="container">
  <div class="gh-head"><span class="gh-eyebrow">این دنیا</span><h2>دهکده و جنگل</h2></div>
  <div class="gh-places">{places}</div>
</div></section>

<section class="gh-band"><div class="container">
  <div class="gh-head"><span class="gh-eyebrow">ساختار قسمت</span><h2>هر قسمت چطور پیش می‌رود؟</h2>
    <p>ترتیب ثابت قصه‌ها؛ همان چیزی که هر قسمت را از قسمت قبل جدا می‌کند.</p></div>
  <ol class="gh-steps">{steps}</ol>
</div></section>

<section class="gh-band gh-band--paper"><div class="container">
  <div class="gh-head"><span class="gh-eyebrow">هویت بصری</span><h2>زبان تصویری غازگُلَنگ</h2>
    <p>این پالت و این قاعده‌ها از خود تصویرهای رسمی دنیا گرفته شده‌اند.</p></div>
  <ul class="gh-palette">{swatches}</ul>
  <div class="gh-rules">{rules}</div>
</div></section>
{games_block}

<section class="gh-band gh-band--paper"><div class="container">
  <div class="gh-head"><span class="gh-eyebrow">در این دنیا</span><h2>چه چیزی ساخته می‌شود؟</h2></div>
  <ul class="gh-lineup">{lineup}</ul>
  <p class="gh-note">{esc(w["note"])}</p>
</div></section>

<section class="gh-band"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">دنیاهای دیگر</span><h2>دروازهٔ دنیاها</h2></div>
    <a class="link-arrow" href="./">همهٔ دنیاها ←</a></div>
  <div class="hv-worlds">{others}</div>
</div></section>'''


# ───────────────────────────── صفحهٔ دنیای داستانی با هویت بصری
def story_world_page(w):
    g = GORGARAN
    links = "".join(f'<a class="btn btn--ghost btn--sm" href="../{s["slug"]}/">{esc(s["fa"])}</a>' for s in SECTIONS[:3])
    others = "".join(world_card(x, "../") for x in WORLDS if x["slug"] != w["slug"])
    swatches = "".join(
        f'<li class="wg-swatch"><span class="wg-swatch__chip" style="--c:{c}"></span>'
        f'<strong>{esc(n)}</strong><span class="wg-swatch__hex" dir="ltr">{c}</span>'
        f'<span class="wg-swatch__use">{esc(u)}</span></li>' for c, n, u in g["palette"])
    language = "".join(
        f'<div class="wg-rule"><h3>{esc(t)}</h3><p>{esc(d)}</p></div>' for t, d in g["language"])
    places = "".join(
        f'<div class="wg-place"><strong>{esc(t)}</strong><span>{esc(d)}</span></div>' for t, d in g["world"])
    cast = "".join(
        f'<li class="wg-cast"><strong>{esc(n)}</strong><span>{esc(r)}</span></li>' for n, r in g["cast"])
    lineup = "".join(
        f'<li class="wg-line"><strong>{esc(t)}</strong><span>{esc(d)}</span></li>' for t, d in g["lineup"])
    art = f'<img class="wg-art__img" data-media="world_{w["slug"]}" src="../{w["art"]}" alt="دشت گرگران: خانه‌های کاهگلی، درخت‌های رنگی و آبشار" loading="eager" decoding="async">'
    games = "".join(
        f'<a class="wg-game" href="../hivaro/play/?m={esc(g["key"])}">'
        f'<span class="wg-game__en" dir="ltr">{esc(g["en"])}</span>'
        f'<strong>{esc(g["fa"])}</strong>'
        f'<span class="wg-game__desc">{esc(g["desc"])}</span>'
        f'<span class="wg-game__tag">{esc(g["tag"])}</span>'
        f'<span class="wg-game__go">بازی کن ←</span></a>'
        for g in g["games"])
    return f'''
<section class="wg-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <a href="./">دنیاها</a> ← <span>{esc(w["fa"])}</span></nav>
    <div class="wg-hero__grid">
      <div class="wg-hero__text">
        <p class="wg-kicker" dir="ltr">{esc(w["en"])}</p>
        <h1 class="wg-title">{esc(w["fa"])}</h1>
        <p class="wg-lede">{esc(w["tag"])}</p>
        <div class="hero__badges wg-badges"><span class="wg-chip">{esc(w["status"])}</span><span class="wg-chip">گروه سنی {esc(w["age"])}</span></div>
        <div class="hero__actions">{links}</div>
      </div>
      <figure class="wg-art">{art}<figcaption>دشت گرگران — بازنمایی از زبان تصویری این دنیا</figcaption></figure>
    </div>
  </div>
</section>

<section class="wg-band"><div class="container wg-origin">
  <p class="wg-eyebrow">قصه از کجا می‌آید</p>
  <p class="wg-origin__text">{esc(g["origin"])}</p>
  <p class="wg-note">گرگران دنیایی مستقل است؛ داستان و شخصیت‌هایش با همکاری صاحب آن در هیوانو معرفی می‌شوند.</p>
</div></section>

<section class="wg-band wg-band--paper"><div class="container">
  <div class="wg-head"><span class="wg-eyebrow">هویت بصری</span><h2>زبان تصویری گرگران</h2>
    <p class="wg-lede-sm">این پالت و این قاعده‌ها از خود تصویرسازی‌های دنیا گرفته شده‌اند؛ همهٔ بخش‌های گرگران در هیوانو با همین زبان ساخته می‌شوند.</p></div>
  <ul class="wg-palette">{swatches}</ul>
  <div class="wg-rules">{language}</div>
</div></section>

<section class="wg-band"><div class="container">
  <div class="wg-head"><span class="wg-eyebrow">این دنیا</span><h2>در دشت گرگران چه هست؟</h2></div>
  <div class="wg-places">{places}</div>
</div></section>

<section class="wg-band wg-band--paper"><div class="container">
  <div class="wg-head"><span class="wg-eyebrow">شخصیت‌ها</span><h2>بزها و گرگ‌ها</h2>
    <p class="wg-lede-sm">سه بزغالهٔ قصهٔ کهن، و گرگ‌هایی که هر کدام دنیای خودشان را دارند.</p></div>
  <ul class="wg-cast-list">{cast}</ul>
</div></section>

<section class="wg-band"><div class="container">
  <div class="wg-head"><span class="wg-eyebrow">بازی‌های این دنیا</span><h2>حالا بازی کن</h2>
    <p class="wg-lede-sm">بازی‌های کوتاه دنیای گرگران، با همان شخصیت‌ها و همان دشت. بدون نصب، در همان مرورگر.</p></div>
  <div class="wg-games">{games}</div>
</div></section>

<section class="wg-band wg-band--paper"><div class="container">
  <div class="wg-head"><span class="wg-eyebrow">در این دنیا</span><h2>چه چیزی ساخته می‌شود؟</h2></div>
  <ul class="wg-lineup">{lineup}</ul>
  <p class="wg-note">ترتیب انتشار و زمان‌بندی با صاحب داستان تعیین می‌شود؛ هیچ تاریخی اینجا اعلام نمی‌شود.</p>
</div></section>

<section class="wg-band wg-band--paper"><div class="container">
  <div class="sec-head"><div><span class="eyebrow">دنیاهای دیگر</span><h2>دروازهٔ دنیاها</h2></div>
    <a class="link-arrow" href="./">همهٔ دنیاها ←</a></div>
  <div class="hv-worlds">{others}</div>
</div></section>'''


# ───────────────────────────── هیوارو: صفحهٔ بازی
def build_hivaro_play():
    body = """
<section class="hv-gamepage">
  <div class="container">
    <nav class="crumbs"><a href="../../index.html">خانه</a> ← <a href="../">هیوارو</a> ← <span>بازی‌ها</span></nav>
    <h1 class="sr-only">بازی‌های هیوارو</h1>
    <div id="hivaro-play" class="hv-play"></div>
    <noscript><p class="hv-soon"><strong>برای بازی، جاوااسکریپت لازم است</strong><span>بازی‌ها در مرورگر اجرا می‌شوند.</span></p></noscript>
    <p class="hv-gamepage__foot">
      <a href="../">بازگشت به هیوارو</a> ·
      <button type="button" class="linklike" data-report-issue>مشکلی دیدم</button>
    </p>
  </div>
</section>"""
    page("hivaro/play/index.html", "بازی‌های هیوارو | HIVANU",
         "بازی‌های کوتاه هیوارو برای کشف علاقه و دیدن شیوهٔ مواجهه با مسئله.",
         body, "../../", "hivaro/",
         extra_class="hv-playpage",
         head_extra=('<link rel="stylesheet" href="../../assets/css/game-tunnels.css">'
                       '<link rel="stylesheet" href="../../assets/css/game-runner.css">'
                       '<link rel="stylesheet" href="../../assets/css/game-swing.css">'
                       '<link rel="stylesheet" href="../../assets/css/game-ghaz.css">'),
         scripts=(
             '<script src="../../assets/js/hivaro-sdk.js" defer></script>'
             '<script src="../../assets/js/hivaro-games.js" defer></script>'
             '<script src="../../assets/js/game-tunnels.js" defer></script>',
        '<script src="../../assets/js/game-runner.js" defer></script>'
             '<script src="../../assets/js/game-swing.js" defer></script>'
             '<script src="../../assets/js/game-ghaz.js" defer></script>'
             '<script src="../../assets/js/hivaro-play.js" defer></script>'
             '<script src="../../assets/js/hivaro-criterion.js" defer></script>'
         ))


# ───────────────────────────── همکاری
def build_collab():
    body = f'''
<section class="page-hero hv-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span>همکاری با هیوانو</span></nav>
    <p class="hv-kicker">WORK WITH HIVANU</p>
    <h1>همکاری با هیوانو</h1>
    <p class="lead">برای مدرسه، سازمان، برند یا مجموعهٔ فرهنگی که می‌خواهد در مسیر نوجوان شریک شود.</p>
  </div>
</section>
<section class="section"><div class="container">
  <div class="hv-grid">
    <div class="hv-principle"><h3>کارگاه اختصاصی</h3><p>طراحی و اجرای کارگاه متناسب با گروه سنی و هدف سازمان.</p><span class="tag tag--warn">جزئیات به‌زودی</span></div>
    <div class="hv-principle"><h3>همکاری با مدرسه</h3><p>اجرای برنامه‌های تجربه‌محور در فضای مدرسه یا کافه فیکا.</p><span class="tag tag--warn">جزئیات به‌زودی</span></div>
    <div class="hv-principle"><h3>همکاری دنیای داستانی</h3><p>داستان هر دنیا با همکاری صاحب آن ساخته و معرفی می‌شود.</p><span class="tag tag--warn">جزئیات به‌زودی</span></div>
  </div>
  <div class="card" style="margin-top:22px">
    <h3>ارتباط</h3>
    <p>برای گفت‌وگوی اولیه، از راه‌های رسمی زیر تماس بگیرید.</p>
    <ul class="footer-list" style="margin-top:10px">
      <li><a class="ltr" href="tel:{esc(CONTACT["phone_tel"])}">{esc(CONTACT["phone"])}</a></li>
      <li><a class="ltr" href="{esc(CONTACT["social_url"])}" target="_blank" rel="noopener noreferrer">@{esc(CONTACT["social"])}</a></li>
    </ul>
    <p class="small muted" style="margin-top:10px">این اطلاعات در حال تأیید نهایی است و پیش از انتشار بازبینی می‌شود.</p>
  </div>
</div></section>'''
    page("collab/index.html", "همکاری با هیوانو | HIVANU",
         "همکاری مدرسه، سازمان و برند با هیوانو: کارگاه اختصاصی و همکاری دنیای داستانی.",
         body, "../", "collab/")


# ───────────────────────────── حقوقی (پیش‌نویس، منتشر نمی‌شود)
def build_legal():
    for slug, title in [("privacy", "حریم خصوصی"), ("terms", "قوانین و شرایط استفاده")]:
        body = f'''
<section class="page-hero hv-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span>{esc(title)}</span></nav>
    <h1>{esc(title)}</h1>
  </div>
</section>
<section class="section"><div class="container" style="max-width:760px">
  <div class="card">
    <h3>در بازبینی حقوقی</h3>
    <p>متن {esc(title)} برای کاربران زیر ۱۸ سال از نو نوشته می‌شود و پیش از انتشار به بازبینی حقوقی سپرده می‌شود.</p>
    <p class="small muted">تا تأیید نهایی، متن کامل منتشر نمی‌شود. برای پرسش، از صفحهٔ <a href="../hivava/">والدین</a> یا <a href="../collab/">همکاری</a> استفاده کنید.</p>
    <span class="tag tag--warn">به‌زودی</span>
  </div>
</div></section>'''
        page(f"legal/{slug}.html", f"{title} | HIVANU", f"{title} هیوانو — در بازبینی حقوقی.", body, "../")


# ───────────────────────────── ۴۰۴
def build_404():
    body = '''
<section class="page-hero hv-hero">
  <div class="container">
    <p class="hv-kicker">۴۰۴</p>
    <h1>این صفحه پیدا نشد</h1>
    <p class="lead">نشانی واردشده وجود ندارد. از درهای زیر وارد شو.</p>
  </div>
</section>
<section class="section"><div class="container">
  <div class="hv-grid">
    <a class="hv-card" style="--hv:#2aa1a2" href="/"><span class="hv-card__en">HOME</span><h3>صفحهٔ اول</h3><p>انتخاب در ورود.</p><div class="hv-card__foot"><span class="hv-arrow">←</span></div></a>
    <a class="hv-card" style="--hv:#2f6f9e" href="/hivamooz/"><span class="hv-card__en">HIVAMOOZ</span><h3>برنامه‌ها</h3><p>کارگاه‌ها و کلاس‌ها.</p><div class="hv-card__foot"><span class="hv-arrow">←</span></div></a>
    <a class="hv-card" style="--hv:#6b5aa8" href="/worlds/"><span class="hv-card__en">WORLDS</span><h3>دنیاها</h3><p>دروازهٔ دنیاهای داستانی.</p><div class="hv-card__foot"><span class="hv-arrow">←</span></div></a>
  </div>
</div></section>'''
    page("404.html", "صفحه پیدا نشد | HIVANU", "نشانی موردنظر پیدا نشد.", body, "",
         noindex=True, root=True)



# ───────────────────────────── فروشگاه، پشتیبانی و استعلام گواهی
def build_shop():
    body = '''<section class="page-hero hv-hero" style="--hv:#c8892f">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <a href="../hivabazaar/">هیوابازار</a> ← <span>فروشگاه</span></nav>
    <p class="hv-kicker">HIVA BAZAAR</p>
    <h1>فروشگاه هیوابازار</h1>
    <p class="lead">کتاب، کمیک، پوستر و محصولات دنیاهای داستانی. خرید زیر ۱۸ سال با تأیید والد انجام می‌شود.</p>
  </div>
</section>
<section class="section"><div class="container shop-layout">
  <div class="grid grid-3" data-products><p class="muted small">در حال بارگذاری محصولات…</p></div>
  <aside class="card cart-box">
    <h3>سبد خرید <span class="tag" data-cart-count>۰</span></h3>
    <div data-cart-body><p class="muted">سبد خرید خالی است.</p></div>
    <p style="display:flex;justify-content:space-between;margin-top:14px"><span>جمع</span><strong data-cart-total>۰ ریال</strong></p>
    <form class="panel-form" data-order-form style="margin-top:12px">
      <label>نام و نام خانوادگی<input name="name" required autocomplete="name"></label>
      <label>موبایل<input name="phone" required dir="ltr" inputmode="numeric" placeholder="09xxxxxxxxx"></label>
      <label>ایمیل (اختیاری)<input name="email" type="email" dir="ltr"></label>
      <label>یادداشت<input name="note"></label>
      <label class="consent-line consent-line--compact">
        <input type="checkbox" name="consent" required>
        <span class="consent-line__body"><span class="consent-line__title">قوانین فروشگاه را می‌پذیرم</span>
        <span class="consent-line__links"><a href="../legal/terms.html" target="_blank" rel="noopener">قوانین</a> · <a href="../legal/privacy.html" target="_blank" rel="noopener">حریم خصوصی</a></span></span>
      </label>
      <button class="btn btn--primary btn--block" type="submit">ثبت سفارش</button>
      <p class="error" data-order-error role="alert"></p>
    </form>
    <div class="form-shell" data-order-ok hidden role="status" aria-live="polite"></div>
    <p class="small muted">پرداخت آنلاین فروشگاه پس از اتصال درگاه فعال می‌شود؛ سفارش در وضعیت «در انتظار پرداخت» ثبت می‌شود.</p>
  </aside>
</div></section>
<script src="../assets/js/shop.js" defer></script>'''
    page("shop/index.html", "فروشگاه هیوابازار | HIVANU",
         "محصولات هیوابازار: کتاب، کمیک، پوستر و محصولات دنیاهای داستانی.",
         body, "../", "hivabazaar/")


def build_support():
    body = '''<section class="page-hero hv-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span>پشتیبانی</span></nav>
    <p class="hv-kicker">SUPPORT</p>
    <h1>پشتیبانی هیوانو</h1>
    <p class="lead">برای پرسش دربارهٔ برنامه‌ها، حساب، خرید یا گزارش، تیکت ثبت کنید. کد پیگیری می‌گیرید.</p>
  </div>
</section>
<section class="section"><div class="container">
  <form class="form-shell" id="ticket-form" style="max-width:820px">
    <div class="form-grid">
      <label class="field">نام و نام خانوادگی<input name="name" required autocomplete="name"></label>
      <label class="field">موبایل<input name="phone" required dir="ltr" inputmode="numeric" placeholder="09xxxxxxxxx"></label>
      <label class="field">دسته<select name="category">
        <option value="عمومی">عمومی</option><option value="فنی">فنی</option>
        <option value="رویداد">برنامه و رویداد</option><option value="پرداخت">پرداخت و خرید</option>
        <option value="همکاری">همکاری</option></select></label>
      <label class="field field--full">موضوع<input name="subject" required></label>
      <label class="field field--full">شرح<textarea name="body" rows="5" required></textarea></label>
    </div>
    <div style="margin-top:16px"><button class="btn btn--primary" type="submit">ثبت تیکت</button></div>
    <p class="error" data-ticket-error role="alert"></p>
    <p class="form-note">رمز، اطلاعات کارت بانکی یا اطلاعات حساس نفرستید.</p>
  </form>
  <div class="form-shell success-panel" data-ticket-success role="status" aria-live="polite">
    <h3>تیکت ثبت شد</h3>
    <p>کد پیگیری: <span class="tracking" data-ticket-code>—</span></p>
  </div>
  <p class="form-note" style="max-width:680px">والدین می‌توانند برای مسائل مربوط به حساب فرزند از همین مسیر استفاده کنند.</p>
</div></section>
<script src="../assets/js/support.js" defer></script>'''
    page("support/index.html", "پشتیبانی هیوانو | HIVANU",
         "ثبت تیکت پشتیبانی هیوانو با کد پیگیری.", body, "../")


def build_verify():
    body = '''<section class="page-hero hv-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span>استعلام گواهی</span></nav>
    <p class="hv-kicker">CERTIFICATE VERIFY</p>
    <h1>استعلام گواهی</h1>
    <p class="lead">کد استعلام روی گواهی را وارد کنید تا وضعیت اعتبار آن مشخص شود.</p>
  </div>
</section>
<section class="section"><div class="container">
  <form class="form-shell" id="verify-form" style="max-width:640px">
    <label class="field">کد استعلام گواهی *<input name="code" required dir="ltr" placeholder="XXXXXXXXXXXX"></label>
    <div style="margin-top:16px"><button class="btn btn--primary btn--block" type="submit">استعلام</button></div>
    <p class="error" data-verify-error role="alert"></p>
  </form>
  <div class="form-shell" data-verify-result role="status" aria-live="polite" hidden style="max-width:640px"></div>
  <p class="form-note">گواهی‌های هیوانو فقط اعتبار اعلام‌شده در مشخصات همان برنامه را دارند و معادل مدرک رسمی نیستند.</p>
</div></section>
<script src="../assets/js/verify.js" defer></script>'''
    page("verify/index.html", "استعلام گواهی | HIVANU",
         "استعلام اصالت گواهی‌های صادرشده توسط هیوانو.", body, "../")



# ───────────────────────────── حساب (صفحهٔ استاتیک برای پیش‌نمایش)
def build_account():
    body = '''<section class="section"><div class="container">
  <div class="panel-card account-card" id="account-fallback">
    <span class="eyebrow">حساب کاربری</span>
    <h1>ورود و ساخت حساب</h1>
    <p class="lead">یک حساب برای همهٔ بخش‌های هیوانو: برنامه‌ها، بازی، تماشا و مسیر علاقه.</p>
    <p class="small muted">این صفحه در نسخهٔ اصلی سایت فعال است. اگر فرم را نمی‌بینید، سامانه در دسترس نیست یا از پیش‌نمایش استاتیک استفاده می‌کنید.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
      <a class="btn btn--primary" href="../support/">پشتیبانی</a>
      <a class="btn btn--ghost" href="../hivava/">بخش والدین</a>
    </div>
  </div>
</div></section>
<script src="/panel/account.js" defer></script>'''
    page("account/index.html", "حساب کاربری | HIVANU",
         "ورود و ساخت حساب هیوانو.", body, "../")


# ───────────────────────────── پاک‌سازی صفحه‌های داما
def clean_legacy():
    removed = []
    for d in LEGACY_DIRS:
        p = SITE / d
        if p.is_dir():
            shutil.rmtree(p)
            removed.append(d + "/")
    for f in LEGACY_FILES:
        p = SITE / f
        if p.is_file():
            p.unlink()
            removed.append(f)
    return removed



# ───────────────────────────── نقشهٔ سایت
def build_sitemap():
    """همهٔ صفحه‌های عمومی را در sitemap.xml می‌آورد؛ پنل، حساب و حقوقی نه."""
    skip = {"panel", "account", "legal"}
    urls = []
    for f in sorted(SITE.rglob("*.html")):
        rel = f.relative_to(SITE).as_posix()
        if rel.split("/")[0] in skip or rel == "404.html":
            continue
        # صفحهٔ اول با نشانی ریشه می‌آید، نه /index.html
        urls.append(page_url(rel))
    body = "".join(f"  <url><loc>{u}</loc></url>\n" for u in urls)
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
           f"{body}</urlset>\n")
    (SITE / "sitemap.xml").write_text(xml, encoding="utf-8")
    return len(urls)


def sync_csp_hash():
    """هش اسکریپت درون‌خطی تم را در site/_headers به‌روز می‌کند.

    اگر اسکریپت تغییر کند و هش قدیمی بماند، مرورگر آن را مسدود می‌کند.
    """
    body = THEME_INIT.split(">", 1)[1].rsplit("</script>", 1)[0]
    digest = base64.b64encode(hashlib.sha256(body.encode("utf-8")).digest()).decode("ascii")
    headers = SITE / "_headers"
    text = headers.read_text(encoding="utf-8")
    new, n = re.subn(r"sha256-[A-Za-z0-9+/=]+", f"sha256-{digest}", text, count=1)
    if n and new != text:
        headers.write_text(new, encoding="utf-8")
    return f"sha256-{digest}"


# ───────────────────────────── علامت‌گذاری محتوا برای پنل
def annotate_site():
    """هر صفحه را با قلاب data-text/data-media علامت می‌زند و manifest می‌سازد."""
    import json as _json
    manifest = {}
    for f in sorted(SITE.rglob("*.html")):
        if "panel" in f.parts:
            continue
        rel = f.relative_to(SITE).as_posix()
        page = rel[: -len("/index.html")] if rel.endswith("/index.html") else rel.replace(".html", "")
        page = page or "index"
        out, entries = annotate(f.read_text(encoding="utf-8"), page)
        f.write_text(out, encoding="utf-8")
        for e in entries:
            # اولین متن دیده‌شده برای هر کلید نگه داشته می‌شود
            manifest.setdefault(e["key"], {
                "key": e["key"], "page": e["page"], "tag": e["tag"],
                "kind": e["kind"], "default": e["text"],
            })
    # ساختار فشرده v4: متن‌های تکراری (منو، فوتر، دکمه‌های یکسان) یک بار در
    # جدول strings می‌آیند. صفحه و تگ به شماره تبدیل می‌شوند تا در هر ردیف
    # تکرار نشوند و ردیف فقط [شمارهٔ صفحه, شمارهٔ تگ, شمارهٔ ترتیب, شمارهٔ متن]
    # باشد. ردیف‌های تصویر یک عضو پنجم دارند و کلیدهای نام‌دار در custom می‌آیند.
    pages, tags = [], []
    strings, ref, rows, custom = [], {}, [], []

    def _idx(seq, value):
        try:
            return seq.index(value)
        except ValueError:
            seq.append(value)
            return len(seq) - 1

    for e in sorted(manifest.values(), key=lambda x: (x["page"], x["key"])):
        text = e.get("default", "")
        if text not in ref:
            ref[text] = len(strings)
            strings.append(text)
        s = ref[text]
        media = e.get("kind") == "media"
        prefix = f'{e["page"]}:{e["tag"]}:'
        tail = e["key"][len(prefix):] if e["key"].startswith(prefix) else ""
        if tail.isdigit():
            row = [_idx(pages, e["page"]), _idx(tags, e["tag"]), int(tail), s]
            if media:
                row.append(1)
            rows.append(row)
        else:
            custom.append([e["key"], s, 1] if media else [e["key"], s])
    (SITE / "content-manifest.json").write_text(
        _json.dumps({"version": 4, "pages": pages, "tags": tags,
                     "strings": strings, "rows": rows, "custom": custom},
                    ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8")
    return len(manifest)

def main():
    removed = clean_legacy()
    build_gateway()
    build_account()
    build_about()
    build_sections()
    build_programs()
    build_worlds()
    build_hivaro_play()
    build_collab()
    build_shop()
    build_support()
    build_verify()
    build_legal()
    build_404()
    n = build_sitemap()
    n_hooks = annotate_site()
    sync_csp_hash()
    pages = len(list(SITE.rglob("*.html")))
    print(f"حذف‌شده: {len(removed)} مسیر قدیمی")
    print(f"ساخته شد: {pages} صفحهٔ هیوانو")
    print(f"نقشهٔ سایت: {n} نشانی")
    print(f"محتوای قابل ویرایش: {n_hooks} مورد")


if __name__ == "__main__":
    main()
