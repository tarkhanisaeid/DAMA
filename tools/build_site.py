#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""تولید نسخهٔ استاتیک سایت DAMA و DAMA UP از داده‌های ساختاریافته.
اجرا: python3 tools/build_site.py
خروجی در پوشهٔ site/ ساخته می‌شود؛ فایل‌های دستی (css/js/fonts) دست نمی‌خورند.
"""
import os, html, json, pathlib, re
from legal_content import LEGAL, SOCIAL, UPDATED

ROOT = pathlib.Path(__file__).resolve().parent.parent / "site"
SITE_NAME = "DAMA"
DOMAIN = "https://damagroup.ir"
UP_DOMAIN = "https://up.damagroup.ir"

# ---------------------------------------------------------------- داده‌ها
ECOSYSTEMS = [
    dict(slug="lab", en="DAMA LAB", fa="داما لب",
         short="ایده‌پردازی، توسعه محتوا و شتاب‌دهی دارایی‌های فکری",
         status="در حال پذیرش ایده", status_tone="ok",
         mission="DAMA LAB نقطهٔ ورود ایده‌های خلاق به مسیر توسعهٔ حرفه‌ای است. این زیست‌بوم ایده‌ها را دریافت و ارزیابی می‌کند و آن‌ها را از نظر محتوایی، رسانه‌ای، حقوقی و اقتصادی به طرح‌های آمادهٔ تولید، جذب سرمایه یا عرضه به شریک تجاری تبدیل می‌کند.",
         areas=["دریافت و ارزیابی ایده، تحقیق بازار و تحلیل مخاطب",
                "توسعهٔ داستان، شخصیت، جهان، قالب و نقشهٔ چندرسانه‌ای",
                "طراحی مدل کسب‌وکار و بررسی تمایز و ظرفیت تولید",
                "تهیهٔ Pitch Deck، Bible، طرح تجاری و پروندهٔ سرمایه‌گذاری",
                "شتاب‌دهی و تعیین نقاط عطف برای ورود به تولید یا جذب سرمایه"],
         outputs=["پروندهٔ محتوایی و تجاری آمادهٔ ارائه",
                  "بستهٔ ارائه به سرمایه‌گذار و شریک تجاری",
                  "نقشهٔ راه روشن برای ورود به مرحلهٔ تولید"],
         audience=["صاحبان ایده و تیم‌های خلاق", "نویسندگان و هنرمندان", "سرمایه‌گذاران و شرکای تجاری"],
         cta_label="ایده‌ات را ثبت کن", cta_href="forms/idea.html", cta_2="درخواست همکاری", cta_2_href="forms/production.html",
         step="۱–۲"),
    dict(slug="studio", en="DAMA STUDIO", fa="داما استودیو",
         short="شبکه‌سازی، تیم‌سازی و تولید محصولات خلاق؛ همراه با AI Studio",
         status="در حال پذیرش همکاری متخصصان", status_tone="ok",
         mission="DAMA STUDIO شبکه‌ای حرفه‌ای و توزیع‌شده از هنرمندان، فریلنسرها، تیم‌ها و استودیوهای مستقل است که ظرفیت‌های پراکنده را به تیم‌های پروژه‌محور متصل می‌کند و تولید یا مدیریت تولید محصولات خلاق را بر عهده می‌گیرد.",
         areas=["ایجاد پروفایل حرفه‌ای و بانک ظرفیت افراد، تیم‌ها و استودیوها",
                "تیم‌سازی، تعریف نقش و مسئولیت، مدیریت پروژه و کنترل کیفیت",
                "تولید فیلم، انیمیشن، سریال، بازی، ویدیو، طراحی، صدا و دارایی‌های دیجیتال",
                "خدمات مستقیم تولید و مدیریت تولید برای مشتریان و شرکای بیرونی",
                "DAMA AI STUDIO؛ محیط یکپارچهٔ ابزارها و مدل‌های هوش مصنوعی"],
         outputs=["تیم پروژه‌محور با نقش‌های مشخص",
                  "اثر یا محصول تحویل‌شده با کنترل کیفیت",
                  "ظرفیت تولید قابل استفاده برای پروژه‌های داخلی و بیرونی"],
         audience=["متخصصان، هنرمندان و فریلنسرها", "تیم‌ها و استودیوهای مستقل", "برندها و سازمان‌های سفارش‌دهنده"],
         cta_label="تخصصت را معرفی کن", cta_href="forms/production.html", cta_2="درخواست همکاری سازمانی", cta_2_href="forms/organization.html",
         step="۳ و ۵"),
    dict(slug="see", en="DAMA SEE", fa="داما سی",
         short="انتشار و توزیع محتوای ویدیویی؛ VOD و ویدیو",
         status="در حال توسعه", status_tone="warn",
         mission="DAMA SEE زیست‌بوم تجمیع، انتشار و توزیع فیلم، انیمیشن، سریال، مستند، محتوای کوتاه و آموزشی است. نقش آن فقط ساخت یک پلتفرم تماشای ویدیو نیست؛ مدیریت کاتالوگ، حقوق پخش، قراردادهای توزیع و همکاری با رسانه‌ها و پلتفرم‌های داخلی و خارجی را نیز دربر می‌گیرد.",
         areas=["تجمیع و مدیریت کاتالوگ آثار دارای وضعیت حقوقی روشن",
                "اخذ، خرید، فروش و مدیریت حقوق پخش و انتشار",
                "همکاری با پلتفرم‌های ویدیویی، تلویزیون‌ها، رسانه‌ها و توزیع‌کنندگان",
                "زیرنویس، دوبله، بومی‌سازی و بسته‌بندی محتوایی",
                "تحلیل مخاطب و توسعهٔ مسیرهای توزیع"],
         outputs=["کاتالوگ محتوایی با وضعیت حقوقی شفاف",
                  "قراردادهای توزیع و حق پخش",
                  "دسترسی به کانال‌های انتشار و مخاطبان"],
         audience=["تهیه‌کنندگان و صاحبان اثر", "پلتفرم‌ها، رسانه‌ها و توزیع‌کنندگان"],
         cta_label="درخواست همکاری", cta_href="forms/organization.html", cta_2="ارتباط با داما", cta_2_href="contact.html",
         step="۶"),
    dict(slug="fund", en="DAMA FUND", fa="داما فاند",
         short="شتاب‌دهی مالی، سرمایه‌گذاری و تأمین مالی",
         status="در حال ساختاردهی", status_tone="warn",
         mission="DAMA FUND مسئول تأمین مالی و سرمایه‌گذاری در پروژه‌ها، دارایی‌های فکری، محصولات و شرکت‌های صنایع خلاق است. ابزارهای آن متناسب با ماهیت هر فرصت، از سرمایه‌گذاری فرشته و مشارکت پروژه‌ای تا سرمایه‌گذاری خطرپذیر و تسهیل تأمین مالی جمعیِ مجاز متفاوت است.",
         areas=["ایجاد شبکهٔ سرمایه‌گذاران و معرفی فرصت‌های ارزیابی‌شده",
                "بررسی مالی، حقوقی و تجاری فرصت‌ها و تعیین شروط",
                "تأمین مالی تولید، توسعهٔ محصول، رشد شرکت و تجاری‌سازی",
                "پایش نقاط عطف و گزارش‌دهی به سرمایه‌گذار",
                "ساختاردهی ابزارهای سرمایه‌گذاری و مشارکت"],
         outputs=["فرصت‌های سرمایه‌گذاری ارزیابی‌شده",
                  "تأمین مالی پروژه‌های منتخب",
                  "گزارش پیشرفت و پایش نقاط عطف"],
         audience=["سرمایه‌گذاران حقیقی و حقوقی", "صندوق‌ها و نهادها", "تیم‌های دارای طرح قابل اجرا"],
         cta_label="معرفی فرصت سرمایه‌گذاری", cta_href="forms/investor.html", cta_2="درخواست همکاری", cta_2_href="forms/organization.html",
         step="۴"),
    dict(slug="shop", en="DAMA SHOP", fa="داما شاپ",
         short="فروش محصولات جانبی و تجاری‌سازی دارایی‌های فکری",
         status="در حال توسعه", status_tone="warn",
         mission="DAMA SHOP کانال عرضه و فروش محصولات مرتبط با شخصیت‌ها، داستان‌ها، جهان‌های داستانی و برندهای محتوایی است. محصولات فیزیکی و دیجیتال می‌توانند مستقیماً یا از طریق تولیدکنندگان و شرکای تجاری عرضه شوند.",
         areas=["اسباب‌بازی، عروسک، فیگور، محصولات کلکسیونی و کودک",
                "پوشاک، اکسسوری، کتاب، کمیک، پوستر و لوازم‌التحریر",
                "بازی رومیزی، پازل، محصولات دیجیتال و کالاهای مجاز درون‌بازی",
                "همکاری با برندها و تولیدکنندگان برای محصولات مشترک و لایسنس"],
         outputs=["محصولات جانبی مرتبط با دارایی‌های فکری",
                  "کانال فروش و توزیع کالا",
                  "همکاری تجاری با تولیدکنندگان و برندها"],
         audience=["مخاطبان برندهای محتوایی", "تولیدکنندگان و برندها", "خریداران سازمانی"],
         cta_label="درخواست همکاری تجاری", cta_href="forms/organization.html", cta_2="ارتباط با داما", cta_2_href="contact.html",
         step="۷"),
    dict(slug="zi", en="DAMA ZI", fa="داما زی",
         short="بازی، محتوای تعاملی و تجربه‌های دیجیتال",
         status="در حال توسعه", status_tone="warn",
         mission="DAMA ZI مسئول توسعه، انتشار و بهره‌برداری از بازی‌های ویدیویی و محصولات تعاملی است؛ از همکاری با استودیوهای مستقل و مدیریت انتشار بازی تا توسعهٔ تجربه‌های چندرسانه‌ای. فناوری‌های XR و تجربه‌های غوطه‌ور، مسیر توسعهٔ آتی این زیست‌بوم‌اند.",
         areas=["انتشار بازی‌های موبایلی، رایانه‌ای و کنسولی و همکاری با استودیوها",
                "بازاریابی، جذب کاربر، به‌روزرسانی، پشتیبانی و تحلیل عملکرد",
                "توسعهٔ روایت تعاملی و بازی‌های جدی",
                "تجربه‌های AR، VR، MR و غوطه‌ور به‌عنوان مسیر آینده"],
         outputs=["بازی یا محصول تعاملی منتشرشده",
                  "تجربهٔ دیجیتال قابل عرضه به مخاطب",
                  "دادهٔ عملکرد و بازخورد کاربران"],
         audience=["استودیوهای بازی‌سازی مستقل", "تیم‌های توسعهٔ تجربهٔ تعاملی", "برندهای دارای جهان داستانی"],
         cta_label="درخواست همکاری", cta_href="forms/organization.html", cta_2="ارتباط با داما", cta_2_href="contact.html",
         step="۵–۶"),
    dict(slug="global", en="DAMA GLOBAL", fa="داما گلوبال",
         short="همکاری‌های بین‌المللی، بازاریابی، پاویون‌ها و تولید مشترک",
         status="در حال شبکه‌سازی", status_tone="info",
         mission="DAMA GLOBAL زیست‌بوم توسعهٔ بازارهای خارجی و همکاری‌های بین‌المللی در صنایع خلاق است. این بخش برای داما، اعضا و شرکای بیرونی فرصت‌های تولید مشترک، سرمایه‌گذاری، توزیع، لایسنس، صادرات و حضور سازمان‌یافته در بازارهای جهانی ایجاد می‌کند.",
         areas=["شبکه‌سازی با شرکت‌ها، ناشران، پخش‌کنندگان، سرمایه‌گذاران و نهادهای خارجی",
                "آماده‌سازی بسته‌های معرفی و کاتالوگ برای بازار هدف",
                "طراحی و مدیریت پاویون‌ها و حضور در رویدادها و بازارهای تخصصی",
                "برگزاری جلسات B2B، پیگیری مذاکرات و تبدیل فرصت‌ها به قرارداد"],
         outputs=["شریک بین‌المللی شناسایی‌شده",
                  "تفاهم‌نامه و قرارداد همکاری",
                  "دسترسی به بازار و رویدادهای تخصصی"],
         audience=["شرکت‌ها و استودیوهای داخلی", "پخش‌کنندگان و ناشران خارجی", "نهادهای توسعهٔ بازار"],
         cta_label="درخواست همکاری بین‌المللی", cta_href="forms/organization.html", cta_2="ارتباط با داما", cta_2_href="contact.html",
         step="۶–۷"),
    dict(slug="up", en="DAMA UP", fa="داماپ",
         short="رویدادها، مسابقات، بوت‌کمپ‌ها، آموزش و توسعهٔ جامعه",
         status="فعال — ثبت‌نام رویدادها باز است", status_tone="ok",
         mission="DAMA UP مسئول ایجاد و توسعهٔ جامعه پیرامون داما و صنایع خلاق است. رویدادها ابزار اصلی آن هستند؛ اما مأموریت نهایی، ترویج فرهنگ داما، استعدادیابی، جذب مخاطب، ایجاد ارتباط میان بازیگران و تبدیل تعامل به فرصت همکاری و کسب‌وکار است. DAMA ACADEMY بازوی آموزشی زیرمجموعهٔ داماپ است.",
         areas=["برگزاری ورکشاپ، بوت‌کمپ، دوره، جشنواره، مسابقه و رویداد B2B",
                "استعدادیابی در مدارس، هنرستان‌ها، دانشگاه‌ها و شبکهٔ حرفه‌ای",
                "ایجاد جامعهٔ اعضا، خالقان و مخاطبان",
                "اجرای کمپین‌های ترویجی و ارتباط میان دانشگاه، صنعت و سرمایه"],
         outputs=["رویدادهای آموزشی برگزارشده",
                  "جامعهٔ مخاطب و اعضا",
                  "استعدادهای شناسایی‌شده و متصل به پروژه"],
         audience=["هنرجویان و دانشجویان", "هنرمندان و تولیدکنندگان محتوا", "سازمان‌ها و حامیان"],
         cta_label="مشاهده رویدادها", cta_href="up/events.html", cta_2="دربارهٔ داماپ", cta_2_href="up/index.html",
         step="۱، ۳ و ۸"),
]

CHAIN = [
    ("شناسایی ایده و استعداد", "DAMA LAB · DAMA UP"),
    ("توسعه، ارزیابی و آماده‌سازی", "DAMA LAB"),
    ("آموزش، توانمندسازی و تیم‌سازی", "DAMA UP · ACADEMY · STUDIO"),
    ("تأمین مالی و سرمایه‌گذاری", "DAMA FUND"),
    ("تولید و توسعهٔ محصول", "DAMA STUDIO · DAMA ZI"),
    ("انتشار و توزیع", "DAMA SEE · DAMA ZI · GLOBAL"),
    ("تجاری‌سازی و توسعهٔ بازار", "DAMA SHOP · DAMA GLOBAL"),
    ("توسعهٔ مخاطب و جامعه", "DAMA UP · DAMA SEE"),
]

EVENTS = [
    dict(slug="ai-storytelling-workshop", title="ورکشاپ روایت‌گری با هوش مصنوعی", kind="ورکشاپ دو ساعته",
         date="۲۵ آذر ۱۴۰۴", time="۱۶:۰۰ تا ۱۸:۰۰", mode="حضوری", place="خانهٔ خلاقیت داما، تهران",
         capacity=30, registered=22, price="۹۵۰٬۰۰۰ تومان", status="open",
         summary="از ایده تا پیش‌نویس روایت: چگونه هوش مصنوعی را به‌عنوان دستیار نویسنده به کار بگیریم و خروجی انسانی را حفظ کنیم.",
         audience="نویسندگان، فیلم‌نامه‌نویسان و تولیدکنندگان محتوا",
         prerequisites="آشنایی مقدماتی با ابزارهای متنی هوش مصنوعی",
         agenda=["تفاوت دستیار و جایگزین نویسنده", "ساختار پرامپت برای روایت", "تمرین عملی: از ایده تا سکانس", "بازبینی انسانی و حقوق محتوا"],
         outcomes=["یک سکانس روایت کامل", "قالب قابل استفادهٔ پرامپت", "چک‌لیست کنترل کیفیت انسانی"]),
    dict(slug="content-production-bootcamp", title="بوت‌کمپ یک‌روزهٔ تولید محتوای خلاق", kind="بوت‌کمپ یک‌روزه",
         date="۵ دی ۱۴۰۴", time="۰۹:۰۰ تا ۱۸:۰۰", mode="حضوری", place="خانهٔ خلاقیت داما، تهران",
         capacity=40, registered=40, price="۲٬۴۰۰٬۰۰۰ تومان", status="full",
         summary="یک روز فشرده برای تیم‌سازی، تعریف محدودهٔ پروژه و ساخت نمونهٔ اولیهٔ یک محصول محتوایی.",
         audience="تیم‌های تولید، هنرمندان و علاقه‌مندان به تولید محتوا",
         prerequisites="همراه داشتن لپ‌تاپ و نمونه‌کار",
         agenda=["تشکیل تیم و تعریف نقش", "محدودهٔ پروژه و برنامهٔ تولید", "ساخت نمونهٔ اولیه", "ارائه و بازخورد"],
         outcomes=["نمونهٔ اولیهٔ محصول", "برنامهٔ تولید", "بازخورد منتورها"]),
    dict(slug="creative-ip-bootcamp-3day", title="بوت‌کمپ سه‌روزهٔ توسعهٔ دارایی فکری", kind="بوت‌کمپ سه‌روزه",
         date="۱۸ تا ۲۰ دی ۱۴۰۴", time="۱۰:۰۰ تا ۱۷:۰۰", mode="ترکیبی", place="تهران و فضای آنلاین",
         capacity=25, registered=11, price="۵٬۸۰۰٬۰۰۰ تومان", status="open",
         summary="از ایده به پروندهٔ حرفه‌ای: توسعهٔ جهان داستانی، مدل کسب‌وکار و بستهٔ ارائه در سه روز.",
         audience="صاحبان ایده، نویسندگان و تیم‌های دارای نمونهٔ اولیه",
         prerequisites="ارائهٔ خلاصهٔ ایده در فرم ثبت‌نام",
         agenda=["روز اول: ارزیابی و توسعهٔ مفهوم", "روز دوم: جهان داستانی و مدل تجاری", "روز سوم: پرونده و ارائهٔ سرمایه‌گذاری"],
         outcomes=["پروندهٔ پروژه", "بستهٔ ارائه", "جلسهٔ بازخورد اختصاصی"]),
    dict(slug="b2b-creative-market", title="نشست B2B بازار صنایع خلاق", kind="نشست و رویداد شبکه‌سازی",
         date="۲ بهمن ۱۴۰۴", time="۱۴:۰۰ تا ۱۹:۰۰", mode="حضوری", place="مرکز همایش‌های تهران",
         capacity=120, registered=64, price="رایگان با تأیید دعوت", status="open",
         summary="دیدار تیم‌های تولید، برندها، سرمایه‌گذاران و شرکای بین‌المللی در قالب جلسات کوتاه برنامه‌ریزی‌شده.",
         audience="استودیوها، برندها، سرمایه‌گذاران و نهادها",
         prerequisites="تکمیل پروفایل مجموعه و تأیید تیم داماپ",
         agenda=["معرفی فرصت‌ها", "جلسات B2B زمان‌بندی‌شده", "شبکه‌سازی آزاد"],
         outcomes=["ارتباط با شرکای منتخب", "فرصت‌های همکاری", "گزارش کوتاه جلسات"]),
]

ARCHIVE = [
    dict(slug="archive-digital-world-building", title="ورکشاپ جهان‌سازی دیجیتال", date="۱۰ آبان ۱۴۰۴",
         kind="ورکشاپ دو ساعته", participants=26, summary="ساخت جهان داستانی با ابزارهای دیجیتال و آماده‌سازی برای تولید چندرسانه‌ای."),
    dict(slug="archive-talent-discovery-day", title="روز استعدادیابی داماپ", date="۲۲ مهر ۱۴۰۴",
         kind="رویداد استعدادیابی", participants=85, summary="معرفی استعدادهای مدارس و دانشگاه‌ها و اتصال آن‌ها به مسیرهای آموزشی داماپ."),
]

FORM_TYPES = {
    "idea": dict(title="ثبت و توسعهٔ ایده", h1="ایده‌ات را به یک اثر ماندگار تبدیل کن",
        intro="اگر ایده، داستان، شخصیت یا جهان داستانی داری و می‌خواهی امکان توسعه و همکاری آن را بررسی کنیم، این فرم را کامل کن. تیم داما پس از بررسی اولیه با تو ارتباط می‌گیرد.",
        success="درخواست شما با موفقیت ثبت شد. تیم داما پس از بررسی اطلاعات، در صورت وجود زمینهٔ همکاری با شما ارتباط خواهد گرفت.",
        cta="ثبت ایده"),
    "production": dict(title="همکاری در تولید", h1="تخصصت را به جریان تولید متصل کن",
        intro="این فرم برای تشکیل پروفایل تخصصی و ساخت بانک ظرفیت‌های حرفه‌ای داما است. اطلاعات شما برای اتصال به پروژه‌های متناسب با تخصص و تجربه‌تان بررسی می‌شود.",
        success="پروفایل تخصصی شما در داما ثبت شد. پس از بررسی اطلاعات و تناسب تخصص شما با ظرفیت پروژه‌ها، امکان ارتباط و دعوت به همکاری فراهم خواهد شد.",
        cta="ثبت پروفایل"),
    "investor": dict(title="سرمایه‌گذاری و تأمین مالی", h1="فرصت‌ها را با سرمایهٔ خود پیوند بده",
        intro="این فرم برای معرفی سرمایه‌گذاران و فعالان تأمین مالی است تا فرصت‌های متناسب با حوزهٔ علاقه و ظرفیت همکاری‌شان بررسی و معرفی شود.",
        success="اطلاعات شما با موفقیت ثبت شد. کارشناسان داما پس از بررسی زمینه‌های موردعلاقه و ظرفیت همکاری، برای معرفی فرصت‌های متناسب با شما ارتباط خواهند گرفت.",
        cta="ثبت اطلاعات"),
    "organization": dict(title="همکاری سازمانی", h1="همکاری سازمان خود را با داما آغاز کنید",
        intro="برای سفارش تولید، پروژهٔ مشترک، رویداد تخصصی، حمایت یا سرمایه‌گذاری سازمانی این فرم را تکمیل کنید. کارشناسان داما برای بررسی جزئیات با نمایندهٔ مجموعه تماس می‌گیرند.",
        success="درخواست همکاری سازمان شما دریافت شد. کارشناسان داما پس از بررسی اطلاعات، برای بررسی جزئیات و تعیین زمینه‌های همکاری با نمایندهٔ مجموعه تماس خواهند گرفت.",
        cta="ثبت درخواست"),
}

CITIES = ["تهران", "اصفهان", "مشهد", "شیراز", "تبریز", "رشت", "یزد", "کرج", "سایر"]
FIELDS_DIRS = ["انیمیشن", "فیلم و سریال", "بازی و سرگرمی", "داستان و فیلم‌نامه", "محتوای دیجیتال", "هنرهای تجسمی", "سایر"]


def esc(t):
    return html.escape(t, quote=True)


# ---------------------------------------------------------------- قالب مشترک
def nav_items(prefix, active=""):
    out = [f'<a href="{prefix}index.html"{" class=nav-active" if active == "home" else ""}>خانه</a>',
           f'<a href="{prefix}about.html"{" class=nav-active" if active == "about" else ""}>دربارهٔ داما</a>']
    eco_links = "".join(
        (f'<a href="{prefix}up/index.html">' if e["slug"] == "up" else f'<a href="{prefix}ecosystems/{e["slug"]}.html">')
        + f'<span>{esc(e["en"])}</span>{esc(e["fa"])}</a>'
        for e in ECOSYSTEMS)
    out.append(f'''<div class="nav__item">
  <button class="nav__btn" data-menu-trigger aria-expanded="false" aria-haspopup="true">اکوسیستم‌ها ▾</button>
  <div class="nav__menu" data-menu data-open="false">{eco_links}</div>
</div>''')
    out.append(f'<a href="{prefix}contact.html"{" class=nav-active" if active == "contact" else ""}>تماس با ما</a>')
    return "".join(out)


def header(prefix, active=""):
    return f'''<header class="site-header">
  <div class="container site-header__bar">
    <a class="brand" href="{prefix}index.html" aria-label="DAMA — صفحهٔ اصلی">
      <img class="brand__logo" src="{prefix}assets/brand/dama-logo-horizontal-black.png" alt="DAMA — Ai-Augmented Crowd Creative" width="176">
    </a>
    <nav class="nav" aria-label="منوی اصلی">{nav_items(prefix, active)}</nav>
    <div class="header-actions">
      <a class="btn btn--ghost" href="{prefix}contact.html">ارتباط با داما</a>
      <a class="btn btn--primary" href="{prefix}up/index.html">DAMA UP</a>
      <button class="nav-toggle" data-nav-toggle aria-expanded="false" aria-label="باز کردن منو">☰</button>
    </div>
  </div>
  <nav class="mobile-nav container" data-mobile-nav data-open="false" aria-label="منوی موبایل">
    <a href="{prefix}index.html">خانه</a>
    <a href="{prefix}about.html">دربارهٔ داما</a>
    {''.join((f'<a href="{prefix}up/index.html">' if e["slug"] == "up" else f'<a href="{prefix}ecosystems/{e["slug"]}.html">') + f'{esc(e["fa"])} — {esc(e["en"])}</a>' for e in ECOSYSTEMS)}
    <a href="{prefix}contact.html">تماس با ما</a>
    <a href="{prefix}up/index.html">DAMA UP</a>
  </nav>
</header>'''


def social_links(prefix=""):
    return "".join(
        f'<a class="social-chip" href="{x["url"]}" target="_blank" rel="noopener noreferrer me" '
        f'aria-label="{esc(x["fa"])} داما (در تب جدید)">{esc(x["fa"])}</a>' for x in SOCIAL)


def footer(prefix, up_site=False):
    eco_links = "".join(f'<li><a href="{prefix}ecosystems/{e["slug"]}.html">{esc(e["fa"])}</a></li>' for e in ECOSYSTEMS[:7])
    if up_site:
        legal_links = (f'<li><a href="{prefix}up/legal/privacy.html">حریم خصوصی</a></li>'
                       f'<li><a href="{prefix}up/legal/terms.html">قوانین و شرایط استفاده</a></li>'
                       f'<li><a href="{prefix}up/legal/refund.html">لغو ثبت‌نام و بازگشت وجه</a></li>')
        social_note = "شبکه‌های اجتماعی داما"
    else:
        legal_links = (f'<li><a href="{prefix}legal/privacy.html">حریم خصوصی</a></li>'
                       f'<li><a href="{prefix}legal/terms.html">قوانین و شرایط استفاده</a></li>')
        social_note = "شبکه‌های اجتماعی داما"
    return f'''<footer class="site-footer">
  <div class="container footer-grid">
    <div>
      <div class="footer-brand"><img class="brand__logo" src="{prefix}assets/brand/dama-logo-horizontal-white.png" alt="DAMA" width="196"></div>
      <p style="font-size:.9rem;max-width:34ch;color:#aebccd">گروه داما، برند مادر و مدیر زیست‌بوم یکپارچهٔ توسعهٔ ایده، تولید و تجاری‌سازی دارایی‌های فکری در صنایع خلاق است. داما؛ جایی که ایده‌ها بال می‌گیرند.</p>
      <a class="btn btn--gold" style="margin-top:8px" href="{prefix}up/index.html">وب‌سایت DAMA UP</a>
      <p class="footer-social__label">{social_note}</p>
      <div class="footer-social">{social_links()}</div>
    </div>
    <div>
      <h4>اکوسیستم‌ها</h4>
      <ul class="footer-list">{eco_links}<li><a href="{prefix}up/index.html">داماپ</a></li></ul>
    </div>
    <div>
      <h4>ارتباط با ما</h4>
      <ul class="footer-list">
        <li><a class="ltr" href="tel:{CONTACT["phone_tel"]}">{CONTACT["phone_display"]}</a></li>
        <li><a class="ltr" href="mailto:{CONTACT["email"]}">{CONTACT["email"]}</a></li>
        <li>{esc(CONTACT["addr1"])}<br>{esc(CONTACT["addr2"])}</li>
        <li><a href="{prefix}contact.html">مسیرهای درخواست و تماس</a></li>
        <li><a href="{prefix}presentation.html">صفحهٔ معرفی (QR)</a></li>
      </ul>
      <a class="enamad" href="{CONTACT["enamad"]}" target="_blank" rel="noopener noreferrer" aria-label="نماد اعتماد الکترونیکی">
        <span class="enamad__mark" aria-hidden="true">✓</span>
        <span><strong>نماد اعتماد الکترونیکی</strong><small>دارای مجوز رسمی</small></span>
      </a>
      <ul class="footer-legal">{legal_links}</ul>
    </div>
  </div>
  <div class="container footer-bottom">
    <span>© ۱۴۰۴ DAMA GROUP — تمام حقوق محفوظ است.</span>
    <span>نسخهٔ پیش‌نمایش طراحی — محتوا و داده‌های نمونه در حال تکمیل است.</span>
  </div>
</footer>'''


def page(path, title, desc, body, prefix, active="", extra_class="", robots="", jsonld=None):
    full = f'''<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:image" content="{prefix}assets/brand/og-default.png">
{"" if not robots else "<meta name=\"robots\" content=\"noindex, nofollow\">"}
<link rel="preload" href="{prefix}assets/fonts/Vazirmatn-Regular.ttf" as="font" type="font/ttf" crossorigin>
<link rel="icon" href="{prefix}assets/brand/favicon.png" type="image/png">
<link rel="stylesheet" href="{prefix}assets/css/main.css">
{f'<script type="application/ld+json">{jsonld}</script>' if jsonld else ""}
</head>
<body class="{extra_class}">
{header(prefix, active)}
<main>{body}</main>
{footer(prefix)}
<script src="{prefix}assets/js/app.js" defer></script>
</body>
</html>
'''
    out = ROOT / path
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(full, encoding="utf-8")


def eco_cards(prefix, exclude=None):
    cards = []
    for e in ECOSYSTEMS:
        href = f'{prefix}up/index.html' if e["slug"] == "up" else f'{prefix}ecosystems/{e["slug"]}.html'
        cards.append(f'''<a class="card card--link" href="{href}">
  <div class="card__icon">{esc(e["en"].split()[-1][:3])}</div>
  <h3><span class="en">{esc(e["en"])}</span> — {esc(e["fa"])}</h3>
  <p>{esc(e["short"])}</p>
  <div class="card__meta"><span class="tag">{esc("مرحلهٔ " + e["step"])}</span><span class="tag tag--{e["status_tone"]}">{esc(e["status"])}</span></div>
</a>''')
    return "".join(cards)


def chain_block():
    steps = "".join(f'''<div class="chain__step"><span class="chain__num">{i+1}</span><strong>{esc(t)}</strong><small>{esc(owner)}</small></div>''' for i, (t, owner) in enumerate(CHAIN))
    return f'<div class="chain">{steps}</div>'


def breadcrumbs(prefix, parts):
    out = []
    for label, href in parts:
        out.append(f'<a href="{href}">{esc(label)}</a>' if href else f'<span>{esc(label)}</span>')
    return f'<div class="container crumbs">{" ← ".join(out)}</div>'


# ---------------------------------------------------------------- صفحهٔ اصلی
def build_home():
    p = "index.html"
    cards = eco_cards("")
    body = f'''
<section class="hero">
  <div class="container">
    <img class="hero__logo" src="assets/brand/dama-mark-color.png" alt="" width="112">
    <span class="eyebrow">DAMA GROUP · برند مادر</span>
    <h1>جایی که ایده‌ها بال می‌گیرند</h1>
    <p class="lead">داما زیست‌بوم یکپارچهٔ کشف و شتاب‌دهی استعدادها و ایده‌های ارزشمند در عصر هوش مصنوعی است؛ شبکه‌ای از کسب‌وکارها، پلتفرم‌ها و واحدهای تخصصی که زنجیرهٔ کامل ایده تا بازار را پوشش می‌دهد.</p>
    <div class="hero__actions">
      <a class="btn btn--gold" href="about.html">دربارهٔ داما</a>
      <a class="btn btn--ghost" style="border-color:rgba(255,255,255,.3);color:#fff" href="#ecosystems">مشاهدهٔ اکوسیستم‌ها</a>
    </div>
    <div class="hero__badges">
      <span class="chip">۸ اکوسیستم تخصصی</span>
      <span class="chip">زنجیرهٔ ارزش ایده تا بازار</span>
      <span class="chip">زیرساخت دیجیتال مشترک</span>
    </div>
  </div>
</section>

<section class="section section--white" id="about-brief">
  <div class="container split">
    <div>
      <span class="eyebrow">در یک نگاه</span>
      <h2>داما فقط یک استودیوی تولید محتوا نیست</h2>
      <p class="lead">داما گروه و برند مادرِ یک زیست‌بوم یکپارچه در صنایع خلاق و محتوامحور است. مسیر تبدیل ایده و استعداد به محصول، کسب‌وکار و دارایی فکری ارزشمند را طراحی و تسهیل می‌کند و در کنار هشت زیست‌بوم تخصصی، سکوی دیجیتال مشترکی برای اتصال افراد، پروژه‌ها، خدمات و سرمایه دارد.</p>
      <ul class="feature-list">
        <li>کشف و ارزیابی ایده و استعداد در یک شبکهٔ منسجم</li>
        <li>آموزش، تیم‌سازی و تولید حرفه‌ای محصول خلاق</li>
        <li>تأمین مالی، انتشار، تجاری‌سازی و توسعهٔ بازار</li>
      </ul>
      <p style="margin-top:22px"><a class="btn btn--ghost" href="about.html">داستان و مأموریت داما</a></p>
    </div>
    <div class="quote-card">
      <strong>مدل کلان زیست‌بوم</strong>
      <p>ایده و استعداد ← آموزش و توسعه ← تولید ← سرمایه‌گذاری ← توسعهٔ IP ← تجاری‌سازی ← انتشار ← محصول ← تجربه و سرگرمی</p>
      <p style="margin:0;font-size:.86rem">این مسیر برای همهٔ پروژه‌ها یکسان نیست؛ هر پروژه بر اساس ماهیت و نیاز خود از خدمات زیست‌بوم‌های مرتبط استفاده می‌کند.</p>
    </div>
  </div>
</section>

<section class="section" id="ecosystems">
  <div class="container">
    <div class="sec-head">
      <div><span class="eyebrow">هشت اکوسیستم</span><h2>نقشهٔ زیست‌بوم داما</h2></div>
      <p>هر کارت، صفحهٔ معرفی همان اکوسیستم را باز می‌کند.</p>
    </div>
    <div class="grid grid-4">{cards}</div>
  </div>
</section>

<section class="section section--mint">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">جریان ارزش</span><h2>از ایده تا بازار</h2></div><p>هشت مرحله و نقش اکوسیستم‌ها در هر مرحله.</p></div>
    {chain_block()}
  </div>
</section>

<section class="section section--white">
  <div class="container split">
    <div>
      <span class="eyebrow">توانمندی‌های مشترک گروه</span>
      <h2>DAMA PLATFORM</h2>
      <p class="lead">زیرساخت دیجیتال و عملیاتی مشترک برای اتصال اعضا، شرکت‌ها، پروژه‌ها، خدمات، سرمایه، محتوا و مخاطبان؛ با هدف یکپارچه‌سازی تجربه و داده و کاهش اصطکاک همکاری.</p>
      <ul class="feature-list">
        <li>هویت و حساب کاربری واحد برای دسترسی به زیست‌بوم‌ها</li>
        <li>مدیریت پروژه، نقش‌ها، فایل‌ها، نسخه‌ها و بازخورد</li>
        <li>اتصال ابزارهای هوش مصنوعی و مدیریت اعتبار و مصرف</li>
        <li>داشبورد و گزارش عملکرد برای اعضا و مدیران</li>
      </ul>
    </div>
    <div class="card">
      <h3>وضعیت نسخهٔ اول</h3>
      <p>سایت مادر و داماپ با زیرساخت API-first و ماژولار ساخته می‌شوند تا اتصال به DAMA PLATFORM در آینده بدون بازطراحی ممکن باشد. در نسخهٔ اول، پلتفرم معرفی می‌شود و ساخت کامل آن پروژهٔ مستقلی است.</p>
      <div class="card__meta"><span class="tag tag--info">معرفی و آمادگی اتصال</span></div>
    </div>
  </div>
</section>

<section class="section" style="background:var(--navy);color:#eef2f8">
  <div class="container split">
    <div>
      <span class="eyebrow">DAMA UP</span>
      <h2 style="color:#fff">جامعه، رویداد و آموزش</h2>
      <p class="lead">داماپ نقطهٔ اتصال یادگیری، تجربه، استعدادیابی و توسعهٔ مهارت است. ورکشاپ‌ها، بوت‌کمپ‌ها، مسابقات و رویدادهای شبکه‌سازی، مسیر ورود به زیست‌بوم داما را باز می‌کنند.</p>
      <a class="btn btn--gold" href="up/index.html">ورود به وب‌سایت داماپ</a>
    </div>
    <div class="grid" style="gap:14px">
      <div class="card" style="background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.12);color:#eef2f8">
        <h3 style="color:#fff">رویدادهای پیش‌رو</h3><p style="color:#b9c5d8">ورکشاپ دو ساعته، بوت‌کمپ یک‌روزه و سه‌روزه با ثبت‌نام آنلاین.</p>
      </div>
      <div class="card" style="background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.12);color:#eef2f8">
        <h3 style="color:#fff">DAMA ACADEMY</h3><p style="color:#b9c5d8">بازوی آموزشی داماپ؛ مسیرهای یادگیری مبتنی بر پروژه و ارزیابی مهارت.</p>
      </div>
    </div>
  </div>
</section>

<section class="section section--white">
  <div class="container center">
    <span class="eyebrow">دعوت به همکاری</span>
    <h2>برای شروع، مسیر خودت را انتخاب کن</h2>
    <p class="lead center">چهار مسیر مستقل برای ثبت ایده، همکاری در تولید، سرمایه‌گذاری و همکاری سازمانی.</p>
    <div class="grid grid-4" style="margin-top:30px">
      <a class="card card--link" href="forms/idea.html"><h3>ایده دارم</h3><p>ثبت و ارزیابی اولیهٔ ایده برای توسعه و همکاری.</p></a>
      <a class="card card--link" href="forms/production.html"><h3>متخصصم</h3><p>ساخت پروفایل تخصصی و اتصال به پروژه‌های تولید.</p></a>
      <a class="card card--link" href="forms/investor.html"><h3>سرمایه‌گذارم</h3><p>معرفی فرصت‌ها و زمینه‌های سرمایه‌گذاری.</p></a>
      <a class="card card--link" href="forms/organization.html"><h3>سازمان هستم</h3><p>سفارش تولید، پروژهٔ مشترک و حمایت سازمانی.</p></a>
    </div>
  </div>
</section>'''
    page(p, "DAMA GROUP — زیست‌بوم یکپارچهٔ صنایع خلاق",
         "داما گروه و برند مادرِ زیست‌بوم یکپارچهٔ توسعهٔ ایده، تولید و تجاری‌سازی دارایی‌های فکری در صنایع خلاق؛ هشت اکوسیستم تخصصی و زیرساخت دیجیتال مشترک.",
         body, "", "home", jsonld=ORGANIZATION_JSONLD)


# ---------------------------------------------------------------- درباره داما
CONTACT = dict(
    addr1="تهران، خیابان ولیعصر، بعد از پلهٔ دوم",
    addr2="برج سپهر ساعی، طبقهٔ ۸، واحد ۸۰۶",
    phone_display="۰۲۱ ۸۸۷۰۸۲۰۱",
    phone_tel="+982188708201",
    email="info@atlaseco.io",
    enamad="https://trustseal.enamad.ir/?id=7544445&amp;Code=CszfJWwtnSqAPkIoameQla3lcW3drx15",
    atlas="https://atlaseco.io/",
    rezwan="https://rezwanstudio.ir/",
)

ORGANIZATION_JSONLD = """{"@context":"https://schema.org","@type":"Organization",
"name":"DAMA GROUP","alternateName":"گروه داما","url":"https://damagroup.ir",
"logo":"https://damagroup.ir/assets/brand/dama-logo-horizontal-color.png",
"description":"گروه داما؛ زیست‌بوم یکپارچهٔ توسعهٔ ایده، تولید و تجاری‌سازی دارایی‌های فکری در صنایع خلاق.",
"address":{"@type":"PostalAddress","streetAddress":"خیابان ولیعصر، بعد از پلهٔ دوم، برج سپهر ساعی، طبقهٔ ۸، واحد ۸۰۶","addressLocality":"تهران","addressCountry":"IR"},
"telephone":"+982188708201","email":"info@atlaseco.io",
"sameAs":["https://www.instagram.com/damastudio_ir","https://t.me/damastudio_ir","https://eitaa.com/damastudio_ir","https://ble.ir/damastudio_ir","https://rubika.ir/damastudio_ir"]}"""


ABOUT_SECTIONS = [
    ("از ایدهٔ خلاق تا دارایی ماندگار",
     "داما با گردآوردن کسب‌وکارها، تیم‌ها، متخصصان، سرمایه‌گذاران، پلتفرم‌ها و شرکای مستقل، مسیر تبدیل ایده و استعداد به محصول، کسب‌وکار و دارایی فکری ارزشمند را طراحی و تسهیل می‌کند. هدف، ایجاد چرخه‌ای پایدار برای خلق، توسعه و بهره‌برداری از دارایی‌های فکری و محصولات صنایع خلاق است."),
    ("سه جریان، یک مقصد",
     "ایده، استعداد و سرمایه سه عنصر اصلی شکل‌گیری یک محصول خلاق‌اند. داما این سه جریان را در یک شبکهٔ هماهنگ به هم متصل می‌کند تا هر ایده، در صورت داشتن ظرفیت واقعی، مسیر روشنی برای رشد، تولید و رسیدن به بازار داشته باشد."),
    ("داما؛ نقطهٔ اتصال فناوری و خلاقیت هنری",
     "نام داما از گوزن زرد ایرانی گرفته شده است؛ گونه‌ای کمیاب و اصیل که نماد استعدادهای منحصربه‌فرد این سرزمین است. داما به استعدادها بال نمی‌دهد؛ محیطی فراهم می‌کند تا آن‌ها بال‌های خود را باز کنند و سریع‌تر پرواز کنند."),
    ("ویژگی‌های داما",
     "شبکهٔ خالقان و متخصصان، شفافیت مالکیت و مشارکت، تصمیم‌گیری داده‌محور، به‌کارگیری فناوری‌های نوین و ارتباط مستقیم با بازار؛ چهار ویژگی‌ای که داما را از یک مجموعهٔ تولیدی معمولی جدا می‌کند."),
    ("مأموریت و چشم‌انداز",
     "مأموریت: ایجاد زیرساختی هوشمند و مشارکتی برای کشف و توسعهٔ ایده‌ها، شناسایی استعدادها و شکل‌دهی تیم‌های خلاق؛ با هدف تولید محتوای دیجیتال و تبدیل آثار خلاق به دارایی‌های فکری ارزشمند و کسب‌وکارهای پایدار. چشم‌انداز: تبدیل‌شدن به قطب پیشرو تولید مشارکتی و توسعهٔ دارایی‌های فکری در ایران و منطقه؛ مرکزی برای تبدیل استعدادها، ایده‌ها و روایت‌های خلاق به دارایی‌هایی ماندگار، توسعه‌پذیر و رقابت‌پذیر."),
    ("مدل اجرایی داما",
     "مدل اجرایی داما ترکیبی است: گروه، برخی کسب‌وکارها و زیرساخت‌های راهبردی را مالکیت یا راهبری می‌کند؛ در پروژه‌ها و شرکت‌های منتخب مشارکت و سرمایه‌گذاری می‌کند؛ و هم‌زمان شبکه‌ای باز از اعضا، استودیوها و شرکای مستقل را به فرصت‌ها و خدمات متصل می‌سازد."),
]

def build_about():
    p = "about.html"
    secs = "".join(f'''<div class="card"><h3>{i+1}. {esc(t)}</h3><p style="margin:0">{esc(txt)}</p></div>''' for i, (t, txt) in enumerate(ABOUT_SECTIONS))
    paths = f'''<div class="grid grid-2" style="margin-top:26px">
      <div class="card"><h3>تولید تجاری</h3><p>مناسب پروژه‌هایی با ظرفیت اقتصادی و امکان درآمدزایی مشخص. صفحه باید اطلاعات سرمایه‌گذاری و تأمین منابع، تشکیل تیم و پرداخت دستمزد، و تعیین سهم مالکیت و حقوق بر اساس قرارداد را منتقل کند.</p></div>
      <div class="card"><h3>تولید مشارکتی باز</h3><p>مناسب پروژه‌هایی که افراد با منابع مختلف در توسعهٔ آن مشارکت می‌کنند. مشارکت با سرمایه، زمان، تخصص یا تجهیزات ثبت می‌شود و سهم و نحوهٔ تقسیم درآمد احتمالی بر اساس توافق تعیین می‌شود.</p>
        <p style="margin-top:10px;font-size:.82rem;color:#8a5b13">ثبت مشارکت به‌تنهایی مالکیت یا سهام ایجاد نمی‌کند. حقوق، سهم و مجوز بهره‌برداری باید با قرارداد معتبر و شفاف تعیین شوند.</p></div>
    </div>'''
    domains = f'''<div class="grid grid-4" style="margin-top:26px">
      <div class="card"><span class="card__icon">ان</span><h3>انیمیشن</h3></div>
      <div class="card"><span class="card__icon">فی</span><h3>فیلم و سریال</h3></div>
      <div class="card"><span class="card__icon">با</span><h3>بازی</h3></div>
      <div class="card"><span class="card__icon">دی</span><h3>محتوای دیجیتال و تجربه‌های تعاملی</h3></div>
    </div>'''
    body = f'''
<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="index.html">خانه</a> ← <span>دربارهٔ داما</span></nav>
    <img src="assets/brand/dama-logo-fa-horizontal-color.png" alt="داما — هوش مصنوعی، خلاقیت جمعی مبتنی بر اکوسیستم" style="height:64px;width:auto;margin-bottom:18px">
    <span class="eyebrow">DAMA GROUP</span>
    <h1>دربارهٔ داما</h1>
    <p class="lead">داما زیست‌بوم یکپارچهٔ توسعهٔ ایده، استعداد و دارایی فکری در صنایع خلاق است؛ جایی که ایده‌ها با تکیه بر هوش مصنوعی و قدرت یک اکوسیستم خلاق، از مرحلهٔ رؤیا عبور می‌کنند.</p>
  </div>
</section>

<section class="section section--white">
  <div class="container"><div class="grid grid-3">{secs}</div></div>
</section>

<section class="section">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">مدل تولید</span><h2>دو مسیر برای تولید و مشارکت</h2></div><p>انتخاب مسیر بر اساس ماهیت پروژه، منابع و توافق میان طرف‌ها انجام می‌شود.</p></div>
    {paths}
  </div>
</section>

<section class="section section--mint">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">حوزه‌ها</span><h2>حوزه‌های تولید و محصولات خلاقانه</h2></div></div>
    {domains}
    <p style="margin-top:22px;font-size:.86rem;color:var(--muted)">گیت محتوای دیجیتال داما فضای مشترک مدیریت پروژه، فایل‌ها، وظایف، نسخه‌ها و بازخورد است و جریان تولید را برای همهٔ عوامل شفاف می‌کند.</p>
  </div>
</section>

<section class="section section--white">
  <div class="container split">
    <div>
      <span class="eyebrow">فناوری</span>
      <h2>فناوری در خدمت خلاقیت</h2>
      <p class="lead">هوش مصنوعی در داما یک اکوسیستم مستقل نیست؛ قابلیتی فراگیر است که در آموزش، توسعهٔ ایده، تولید، انتشار، بازاریابی و تحلیل به کار می‌رود. استفاده از آن با رعایت مجوز تجاری، حقوق ورودی و خروجی، محرمانگی داده و کنترل کیفیت انسانی همراه است.</p>
    </div>
    <div class="quote-card">
      <strong>اصل اجرایی</strong>
      <p>جامع‌بودن معماری به معنای راه‌اندازی هم‌زمان همهٔ واحدها نیست. توسعه بر اساس تقاضای واقعی، ظرفیت تیم، توان مالی و عبور موفق از نقاط عطف انجام می‌شود.</p>
    </div>
  </div>
</section>

<section class="section section--mint">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">وابستگی سازمانی</span><h2>داما در کجای زیست‌بوم می‌ایستد</h2></div>
      <p>داما با همکاری مؤسسهٔ رسانهٔ خلاق اطلس، به‌عنوان بازوی صنایع خلاق زیست‌بوم فناوری و نوآوری اطلس و شتاب‌دهندهٔ دانش‌بنیان رضوان شکل گرفته است.</p></div>
    <div class="grid grid-3">
      <a class="card partner" href="{CONTACT["atlas"]}" target="_blank" rel="noopener"><span class="card__icon">ا</span><h3>زیست‌بوم نوآوری اطلس</h3><p>بستر فناوری و نوآوری که داما بازوی صنایع خلاق آن است.</p><span class="partner__link">atlaseco.io ↗</span></a>
      <a class="card partner" href="{CONTACT["rezwan"]}" target="_blank" rel="noopener"><span class="card__icon">ر</span><h3>شتاب‌دهندهٔ دانش‌بنیان رضوان</h3><p>مسیر رشد و شتاب‌دهی کسب‌وکارهای خلاق و دانش‌بنیان.</p><span class="partner__link">rezwanstudio.ir ↗</span></a>
      <div class="card"><span class="card__icon">د</span><h3>مؤسسهٔ رسانهٔ خلاق اطلس</h3><p>همکار شکل‌گیری داما در حوزهٔ رسانه و محتوای خلاق.</p></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container center">
    <span class="eyebrow">دعوت به همکاری</span>
    <h2>مسیر همکاری خود را انتخاب کنید</h2>
    <p class="lead center">ایده، تخصص، سرمایه یا ظرفیت سازمانی؛ هر مسیر فرم اختصاصی خود را دارد.</p>
    <div style="margin-top:22px"><a class="btn btn--primary" href="contact.html">تماس با داما</a></div>
  </div>
</section>'''
    page(p, "دربارهٔ داما | DAMA GROUP",
         "معرفی مأموریت، چشم‌انداز، مدل اجرایی و قابلیت‌های گروه داما؛ زیست‌بوم یکپارچهٔ صنایع خلاق.",
         body, "", "about")


# ---------------------------------------------------------------- اکوسیستم‌ها
def build_ecosystems():
    for e in ECOSYSTEMS:
        if e["slug"] == "up":
            continue
        p = f'ecosystems/{e["slug"]}.html'
        areas = "".join(f"<li>{esc(a)}</li>" for a in e["areas"])
        outs = "".join(f"<li>{esc(o)}</li>" for o in e["outputs"])
        aud = "".join(f'<span class="tag">{esc(a)}</span>' for a in e["audience"])
        others = [x for x in ECOSYSTEMS if x["slug"] not in (e["slug"],)]
        rel = "".join(f'''<a class="card card--link" href="{"../up/index.html" if x["slug"]=="up" else x["slug"]+".html"}"><h3>{esc(x["en"])}</h3><p>{esc(x["short"])}</p></a>''' for x in others[:4])
        body = f'''
<section class="hero" style="padding:64px 0 52px">
  <div class="container">
    <nav class="crumbs" style="color:#aebccd"><a href="../index.html" style="color:#fff">خانه</a> ← <a href="../index.html#ecosystems" style="color:#fff">اکوسیستم‌ها</a> ← <span>{esc(e["en"])}</span></nav>
    <span class="eyebrow">{esc(e["en"])}</span>
    <h1>{esc(e["fa"])}</h1>
    <p class="lead">{esc(e["short"])}</p>
    <div class="hero__badges">
      <span class="chip">مرحلهٔ {esc(e["step"])} از جریان ارزش</span>
      <span class="chip">{esc(e["status"])}</span>
    </div>
    <div class="hero__actions">
      <a class="btn btn--gold" href="../{e["cta_href"]}">{esc(e["cta_label"])}</a>
      <a class="btn btn--ghost" style="border-color:rgba(255,255,255,.3);color:#fff" href="../{e["cta_2_href"]}">{esc(e["cta_2"])}</a>
    </div>
  </div>
</section>

<section class="section section--white">
  <div class="container split">
    <div>
      <span class="eyebrow">مأموریت</span>
      <h2>{esc(e["en"])} چه می‌کند؟</h2>
      <p class="lead">{esc(e["mission"])}</p>
    </div>
    <div class="card">
      <h3>وضعیت فعلی</h3>
      <p>{esc(e["status"])}. اطلاعات این صفحه مرجع معرفی است؛ برای بررسی امکان همکاری، از مسیر ارتباطی همین صفحه استفاده کنید.</p>
      <div class="card__meta"><span class="tag tag--{e["status_tone"]}">{esc(e["status"])}</span></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">خدمات و حوزه‌ها</span><h2>حوزه‌های فعالیت</h2></div></div>
    <ul class="feature-list" style="font-size:1.02rem">{areas}</ul>
  </div>
</section>

<section class="section section--mint">
  <div class="container split">
    <div>
      <span class="eyebrow">خروجی</span>
      <h2>چه چیزی از این مسیر بیرون می‌آید؟</h2>
      <ul class="feature-list">{outs}</ul>
    </div>
    <div>
      <span class="eyebrow">مخاطبان</span>
      <h2>برای چه کسانی؟</h2>
      <div class="card__meta">{aud}</div>
    </div>
  </div>
</section>

<section class="section section--white">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">زنجیرهٔ ارزش</span><h2>ارتباط با سایر اکوسیستم‌ها</h2></div><p><a href="../index.html#ecosystems">مشاهدهٔ همهٔ هشت اکوسیستم</a></p></div>
    <div class="grid grid-4">{rel}</div>
  </div>
</section>

<section class="section" style="background:var(--navy);color:#eef2f8">
  <div class="container center">
    <span class="eyebrow">دعوت به همکاری</span>
    <h2 style="color:#fff">{esc(e["cta_label"])}</h2>
    <p class="lead center">فرم اختصاصی این مسیر را تکمیل کنید؛ درخواست شما با شمارهٔ پیگیری ثبت می‌شود.</p>
    <div style="margin-top:20px"><a class="btn btn--gold" href="../{e["cta_href"]}">{esc(e["cta_label"])}</a></div>
  </div>
</section>'''
        page(p, f'{e["en"]} — {e["fa"]} | DAMA GROUP',
             f'{e["en"]}: {e["short"]}. {e["mission"][:150]}...',
             body, "../", "")


# ---------------------------------------------------------------- تماس و فرم‌ها
def contact_card(idx, title, en, desc, href, icon):
    return f'''<a class="card card--link" href="{href}">
  <div class="card__icon">{esc(icon)}</div>
  <h3>{esc(title)}</h3>
  <p>{esc(desc)}</p>
  <div class="card__meta"><span class="tag">مسیر {idx}</span><span class="tag tag--info">فرم اختصاصی</span></div>
</a>'''


def build_contact():
    p = "contact.html"
    cards = "".join([
        contact_card(1, "ثبت و توسعهٔ ایده", "Idea", "ایده، داستان، شخصیت یا جهان داستانی خود را برای ارزیابی و همکاری ثبت کنید.", "forms/idea.html", "۰۱"),
        contact_card(2, "همکاری در تولید", "Production", "پروفایل تخصصی خود را بسازید و به پروژه‌های تولید متصل شوید.", "forms/production.html", "۰۲"),
        contact_card(3, "سرمایه‌گذاری و تأمین مالی", "Investor", "زمینه‌ها و ظرفیت سرمایه‌گذاری خود را معرفی کنید.", "forms/investor.html", "۰۳"),
        contact_card(4, "همکاری سازمانی", "Organization", "سفارش تولید، پروژهٔ مشترک، رویداد تخصصی یا حمایت سازمانی.", "forms/organization.html", "۰۴"),
    ])
    body = f'''
<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="index.html">خانه</a> ← <span>تماس با ما</span></nav>
    <span class="eyebrow">ارتباط</span>
    <h1>تماس با داما</h1>
    <p class="lead">برای هر نوع همکاری، مسیر مستقل خودش را دارد. فرم مناسب را انتخاب کنید تا درخواست شما مستقیم به مسئول همان حوزه برسد.</p>
  </div>
</section>

<section class="section">
  <div class="container"><div class="grid grid-2">{cards}</div></div>
</section>

<section class="section section--white">
  <div class="container split">
    <div>
      <span class="eyebrow">اطلاعات تماس</span>
      <h2>راه‌های ارتباطی</h2>
      <ul class="contact-list">
        <li><span class="contact-list__k">نشانی</span><span>{esc(CONTACT["addr1"])}<br>{esc(CONTACT["addr2"])}</span></li>
        <li><span class="contact-list__k">تلفن</span><a class="ltr" href="tel:{CONTACT["phone_tel"]}">{CONTACT["phone_display"]}</a></li>
        <li><span class="contact-list__k">ایمیل</span><a class="ltr" href="mailto:{CONTACT["email"]}">{CONTACT["email"]}</a></li>
        <li><span class="contact-list__k">شبکه‌ها</span><span>شناسهٔ رسمی <span class="ltr">damastudio_ir</span> در اینستاگرام، تلگرام، ایتا، بله و روبیکا</span></li>
      </ul>
      <p class="footer-social__label" style="color:var(--muted);margin:22px 0 10px">ما را در شبکه‌های اجتماعی دنبال کنید</p>
      <div class="footer-social footer-social--light">{social_links()}</div>
      <p style="margin-top:18px;font-size:.84rem;color:#8a5b13">اطلاعات تماس، آدرس و شناسه‌ها تا تأیید نهایی موقت‌اند.</p>
    </div>
    <div>
      <div class="card">
        <h3>وب‌سایت داماپ</h3>
        <p>رویدادها، آموزش و جامعهٔ داما در وب‌سایت مستقل داماپ میزبانی می‌شوند.</p>
        <a class="btn btn--primary" style="margin-top:10px" href="up/index.html">ورود به داماپ</a>
      </div>
      <div class="card" style="margin-top:16px">
        <h3>وابستگی سازمانی</h3>
        <p>داما بازوی صنایع خلاق زیست‌بوم فناوری و نوآوری اطلس و شتاب‌دهندهٔ دانش‌بنیان رضوان است.</p>
        <p style="margin-top:10px;font-size:.88rem"><a href="{CONTACT["atlas"]}" target="_blank" rel="noopener">زیست‌بوم نوآوری اطلس ↗</a><br><a href="{CONTACT["rezwan"]}" target="_blank" rel="noopener">شتاب‌دهندهٔ رضوان ↗</a></p>
      </div>
    </div>
  </div>
</section>'''
    page(p, "تماس با داما | DAMA GROUP",
         "نشانی، تلفن، ایمیل و شبکه‌های اجتماعی داما و چهار مسیر ارتباط: ثبت ایده، همکاری در تولید، سرمایه‌گذاری و همکاری سازمانی.",
         body, "", "contact", jsonld=ORGANIZATION_JSONLD)


FORM_DEFS = {
  "idea": [
    ("name", "نام و نام خانوادگی", "text", True, "full"),
    ("phone", "شمارهٔ تماس (موبایل)", "tel", True, ""),
    ("email", "ایمیل", "email", False, ""),
    ("city", "شهر محل سکونت", "select", True, "", CITIES),
    ("field", "زمینهٔ تخصصی", "select", True, "", FIELDS_DIRS),
    ("idea_title", "عنوان ایده", "text", True, "full"),
    ("idea_desc", "شرح مختصر ایده", "textarea", True, "full"),
    ("stage", "مرحلهٔ فعلی ایده", "select", True, "", ["ایدهٔ اولیه", "طرح توسعه‌یافته", "دارای فیلمنامه/سناریو", "دارای نمونهٔ اولیه", "آمادهٔ ورود به تولید"]),
    ("collab", "نوع همکاری مورد انتظار", "select", True, "", ["توسعهٔ ایده", "مشارکت در تولید", "جذب سرمایه", "مشاوره/ارزیابی", "توسعه و تجاری‌سازی دارایی‌های فکری", "واگذاری حقوق", "سایر"]),
    ("file", "فایل یا نمونهٔ اولیه (اختیاری)", "file", False, "full"),
  ],
  "production": [
    ("name", "نام و نام خانوادگی", "text", True, ""),
    ("phone", "موبایل", "tel", True, ""),
    ("email", "ایمیل", "email", False, ""),
    ("city", "شهر محل سکونت", "select", True, "", CITIES),
    ("main_field", "حوزهٔ تخصصی اصلی", "select", True, "", ["نویسندگی/فیلم‌نامه", "کارگردانی", "انیمیشن ۲بعدی/۳بعدی", "طراحی کاراکتر/کانسپت", "مدل‌سازی/تکسچر", "موشن‌گرافیک", "تدوین/پس‌تولید", "فیلم‌برداری", "صدا/موسیقی", "گرافیک", "برنامه‌نویسی", "هوش مصنوعی", "مدیریت تولید", "سایر"]),
    ("experience", "میزان سابقهٔ فعالیت", "select", True, "", ["تازه‌کار", "کمتر از ۲ سال", "۲ تا ۵ سال", "۵ تا ۱۰ سال", "بیش از ۱۰ سال"]),
    ("bio", "معرفی کوتاه حرفه‌ای", "textarea", True, "full"),
    ("portfolio", "لینک نمونه‌کار یا رزومه", "url", False, "full"),
    ("collab", "نوع همکاری موردنظر", "select", True, "", ["پروژهٔ تولیدی", "پروژه‌ای/فریلنس", "بلندمدت", "تیم تخصصی", "توسعهٔ فناوری و ابزارها"]),
    ("file", "نمونه‌کار یا رزومه (فایل، اختیاری)", "file", False, "full"),
  ],
  "investor": [
    ("name", "نام و نام مجموعه", "text", True, "full"),
    ("phone", "موبایل", "tel", True, ""),
    ("email", "ایمیل", "email", False, ""),
    ("place", "شهر و کشور محل فعالیت", "select", True, "", ["تهران، ایران", "شهر دیگر ایران", "خارج از ایران"]),
    ("kind", "نوع سرمایه‌گذار", "select", True, "", ["حقیقی", "شرکت/مجموعهٔ حقوقی", "صندوق", "نهاد/سازمان", "سایر"]),
    ("interests", "حوزه‌های موردعلاقه", "select", True, "", ["انیمیشن", "فیلم و سریال", "بازی دیجیتال", "محتوای دیجیتال", "هوش مصنوعی و فناوری", "دارایی‌های فکری", "سایر"]),
    ("range", "محدودهٔ سرمایه‌گذاری", "select", True, "", ["کمتر از ۵۰۰ میلیون تومان", "۵۰۰ میلیون تا ۲ میلیارد", "۲ تا ۵ میلیارد", "۵ تا ۱۰ میلیارد", "بیش از ۱۰ میلیارد", "قابل بررسی بر اساس پروژه"]),
    ("participation", "نوع مشارکت", "select", True, "", ["سرمایه‌گذاری در پروژه", "مشارکت در تولید", "سرمایه‌گذاری در دارایی‌های فکری", "تأمین مالی تولید", "مشارکت راهبردی", "مشاوره و بررسی فرصت"]),
    ("horizon", "افق زمانی", "select", True, "", ["کوتاه‌مدت", "میان‌مدت", "بلندمدت", "وابسته به پروژه"]),
    ("notes", "توضیحات تکمیلی", "textarea", False, "full"),
  ],
  "organization": [
    ("org", "نام سازمان یا شرکت", "text", True, "full"),
    ("rep", "نام نماینده و سمت سازمانی", "text", True, "full"),
    ("phone", "شمارهٔ تماس سازمانی", "tel", True, ""),
    ("email", "ایمیل سازمانی", "email", False, ""),
    ("website", "وب‌سایت مجموعه", "url", False, ""),
    ("field", "حوزهٔ فعالیت مجموعه", "text", False, ""),
    ("collab", "زمینهٔ همکاری موردنظر", "select", True, "full", ["سفارش تولید محتوای دیجیتال", "انیمیشن/آثار تصویری", "پروژهٔ مشترک", "سرمایه‌گذاری", "فناوری و هوش مصنوعی", "دارایی‌های فکری و مجوز بهره‌برداری", "رویداد تخصصی", "سایر"]),
    ("desc", "شرح درخواست همکاری", "textarea", True, "full"),
    ("file", "فایل معرفی مجموعه (اختیاری)", "file", False, "full"),
  ],
}

def field_html(f, form_id):
    name, label, typ, req, span, *rest = f
    options = rest[0] if rest else None
    cls = "field field--full" if span == "full" else "field"
    reqa = "required aria-required=true" if req else ""
    id_ = f"{form_id}-{name}"
    help_txt = ""
    if typ == "tel":
        help_txt = '<span class="hint">مثال: ۰۹۱۲۳۴۵۶۷۸۹</span>'
    if typ == "file":
        help_txt = '<span class="hint">فرمت و حداکثر حجم فایل در تنظیمات سامانه تعیین می‌شود.</span>'
    if typ == "select":
        opts = "".join(f'<option value="{esc(o)}">{esc(o)}</option>' for o in options)
        ctrl = f'<select id="{id_}" name="{name}" {reqa}><option value="">انتخاب کنید…</option>{opts}</select>'
    elif typ == "textarea":
        ctrl = f'<textarea id="{id_}" name="{name}" {reqa} rows="5"></textarea>'
    else:
        ctrl = f'<input id="{id_}" name="{name}" type="{typ}" {reqa} autocomplete="on">'
    return f'''<div class="{cls}"><label for="{id_}">{esc(label)}{"" if not req else " *"}</label>{ctrl}{help_txt}<span class="error" role="alert"></span></div>'''


def build_form(key):
    meta = FORM_TYPES[key]
    defs = FORM_DEFS[key]
    fields = "".join(field_html(f, key) for f in defs)
    p = f"forms/{key}.html"
    body = f'''
<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <a href="../contact.html">تماس با داما</a> ← <span>{esc(meta["title"])}</span></nav>
    <span class="eyebrow">{esc(meta["title"])}</span>
    <h1>{esc(meta["h1"])}</h1>
    <p class="lead">{esc(meta["intro"])}</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <form class="form-shell" data-dama-form novalidate>
      <h2 style="font-size:1.15rem">اطلاعات درخواست</h2>
      <div class="form-grid">{fields}</div>
      <div class="field field--full" style="margin-top:14px">
        <label class="check"><input type="checkbox" name="consent" required aria-required="true"><span>رضایت می‌دهم اطلاعات ارسال‌شده مطابق <a href="../legal/privacy.html">سیاست حریم خصوصی</a> داما برای بررسی این درخواست و ارتباط با من پردازش شود.</span></label>
        <label class="check"><input type="checkbox" name="marketing"><span>مایلم اخبار و فرصت‌های همکاری داما را دریافت کنم. (اختیاری)</span></label>
        <span class="error" role="alert"></span>
      </div>
      <div style="margin-top:19px"><button class="btn btn--primary btn--block" type="submit">{esc(meta["cta"])}</button></div>
      <p class="form-note">درخواست شما با شمارهٔ پیگیری ثبت می‌شود. در صورت وجود زمینهٔ همکاری، کارشناسان داما با شما ارتباط خواهند گرفت؛ ارسال درخواست به‌معنی پذیرش یا تعهد همکاری نیست.</p>
    </form>
    <div class="form-shell success-panel" data-success role="status" aria-live="polite">
      <strong>ثبت موفق</strong>
      <p>{esc(meta["success"])}</p>
      <p>شمارهٔ پیگیری: <span class="tracking" data-tracking>—</span></p>
      <p style="font-size:.8rem">این شماره را برای ارتباط‌های بعدی نزد خود نگه دارید.</p>
    </div>
    <p class="form-note center" style="max-width:640px;margin:18px auto 0">نسخهٔ پیش‌نمایش: ارسال فرم در این نسخهٔ استاتیک شبیه‌سازی می‌شود و داده‌ای ذخیره نمی‌شود. اتصال به سرور، ذخیره‌سازی و اعلان در نسخهٔ عملیاتی فعال می‌شود.</p>
  </div>
</section>'''
    page(p, f'{meta["title"]} | DAMA GROUP', meta["intro"][:160], body, "../", "")


def build_presentation():
    cards = [
        ("catalog", "کاتالوگ", "معرفی گروه، اکوسیستم‌ها و محصولات در یک فایل قابل ارائه."),
        ("sponsorship", "اسپانسرشیپ", "بسته‌های حمایت و همکاری با رویدادها و پروژه‌های داما."),
        ("brochure", "بروشور", "نسخهٔ چاپی معرفی داما برای ارائهٔ حضوری."),
        ("social", "فضای مجازی", "شبکه‌های رسمی داما در ایتا، بله، روبیکا، تلگرام و اینستاگرام."),
        ("media", "چندرسانه‌ای", "گالری عکس و ویدئوهای معرفی داما."),
    ]
    grid = "".join(f'''<a class="pres-card" href="presentation-{slug}.html"><div><h3>{esc(t)}</h3><p>{esc(d)}</p></div><span class="tag">مشاهده</span></a>''' for slug, t, d in cards)
    body = f'''<section class="section">
  <div class="container">
    <div class="center" style="margin-bottom:34px">
      <span class="brand__mark" style="margin:0 auto 12px;width:56px;height:56px">DAMA</span>
      <h1>DAMA GROUP</h1>
      <p class="lead center">صفحهٔ معرفی برای ارائهٔ حضوری و استفاده در بروشور و QR Code.</p>
    </div>
    <div class="pres-grid">{grid}</div>
    <p class="center" style="margin-top:26px;font-size:.8rem;color:var(--muted)">این صفحه در منوی عمومی قرار ندارد و برای موتورهای جست‌وجو ایندکس نمی‌شود.</p>
  </div>
</section>'''
    page("presentation.html", "معرفی داما", "صفحهٔ معرفی داما برای ارائهٔ حضوری، بروشور و QR Code.", body, "", robots="noindex")

    for slug, t, d in cards:
        if slug == "social":
            inner = '''<div class="grid grid-2">
  <div class="card"><h3>ایتا</h3><p>ایتا؛ پیام‌رسان ایرانی برای ارتباط مستقیم با تیم داما.</p></div>
  <div class="card"><h3>بله</h3><p>کانال رسمی داما در پیام‌رسان بله.</p></div>
  <div class="card"><h3>روبیکا</h3><p>محتوای تصویری و ویدیویی داما در روبیکا.</p></div>
  <div class="card"><h3>تلگرام و اینستاگرام</h3><p>اخبار، رویدادها و پشت‌صحنهٔ پروژه‌های داما.</p></div>
</div><p style="margin-top:18px;font-size:.82rem;color:#8a5b13">لینک دقیق هر شبکه پس از تأیید نهایی کارفرما اضافه می‌شود.</p>'''
        elif slug == "media":
            inner = '''<div class="grid grid-3">
  <div class="card"><h3>تیزر معرفی داما</h3><p>ویدئوی کوتاه معرفی زیست‌بوم.</p><span class="tag tag--warn">فایل نهایی در انتظار تحویل</span></div>
  <div class="card"><h3>اینفوگرافیک معماری</h3><p>نقشهٔ هشت اکوسیستم و جریان ارزش.</p><span class="tag tag--ok">موجود</span></div>
  <div class="card"><h3>گالری رویدادها</h3><p>عکس‌های رویدادهای برگزارشده داماپ.</p><span class="tag tag--warn">در حال تکمیل</span></div>
</div>'''
        else:
            inner = f'''<div class="card"><h3>{esc(t)}</h3><p>{esc(d)}</p><p style="margin-top:12px">نسخهٔ نهایی این فایل از پنل مدیریت قابل جایگزینی است. تا زمان تحویل فایل رسمی، این صفحه به‌عنوان جایگاه محتوا نمایش داده می‌شود.</p><span class="tag tag--warn">فایل نهایی در انتظار تحویل</span></div>'''
        b = f'''<section class="section">
  <div class="container" style="max-width:820px">
    <a class="crumbs" href="presentation.html">← بازگشت به صفحهٔ معرفی</a>
    <h1>{esc(t)}</h1>
    {inner}
  </div>
</section>'''
        page(f"presentation-{slug}.html", f"{t} | معرفی داما", d, b, "", robots="noindex")


# ---------------------------------------------------------------- DAMA UP
UP_EVENTS_HTML = ""

def event_card(e, prefix=""):
    tone = {"open": ("tag--ok", "ثبت‌نام باز"), "full": ("tag--warn", "تکمیل ظرفیت"), "soon": ("tag--info", "به‌زودی")}[e["status"]]
    action = "مشاهده و ثبت‌نام" if e["status"] != "full" else "مشاهدهٔ جزئیات"
    disabled = ""
    return f'''<article class="card event-card" data-event data-status="{e["status"]}">
  <div class="event-date"><strong>{esc(e["date"].split(" ")[0])}</strong><small>{esc(" ".join(e["date"].split(" ")[1:]))}</small></div>
  <div class="event-body">
    <h3>{esc(e["title"])}</h3>
    <p>{esc(e["summary"])}</p>
    <div class="event-meta">
      <span class="tag">{esc(e["kind"])}</span>
      <span class="tag">{esc(e["mode"])}</span>
      <span class="tag">{esc(str(e["capacity"]) + " نفر")}</span>
      <span class="tag tag--{tone[0].split("--")[1]}">{esc(tone[1])}</span>
    </div>
  </div>
  <div><a class="btn {"btn--primary" if e["status"]=="open" else "btn--ghost"}" href="{prefix}events/{e["slug"]}.html">{esc(action)}</a></div>
</article>'''


def up_header(prefix, active=""):
    items = [("index.html", "معرفی داماپ", ""), ("index.html#goals", "اهداف و مأموریت", ""),
             ("events.html", "رویدادهای آموزشی", "active" if active == "events" else ""),
             ("index.html#path", "مسیر توسعهٔ استعداد", ""), ("academy.html", "آکادمی", "active" if active == "academy" else ""),
             ("index.html#support", "فرصت‌های همکاری", ""), ("index.html#contact", "تماس با ما", "")]
    links = "".join(f'<a class="{act}" href="{prefix}{href}">{esc(t)}</a>' for href, t, act in items)
    return f'''<header class="site-header">
  <div class="container site-header__bar">
    <a class="brand" href="{prefix}index.html"><img class="brand__logo brand__logo--up" src="{prefix}../assets/brand/damaup-logo-horizontal-color.png" alt="DAMA UP — رویداد، آموزش و جامعه" width="190"></a>
    <nav class="nav" aria-label="منوی داماپ">{links}</nav>
    <div class="header-actions">
      <a class="btn btn--ghost" href="{prefix}../index.html">سایت داما</a>
      <a class="btn btn--primary" href="{prefix}events.html">مشاهدهٔ رویدادها</a>
      <button class="nav-toggle" data-nav-toggle aria-expanded="false" aria-label="باز کردن منو">☰</button>
    </div>
  </div>
  <nav class="mobile-nav container" data-mobile-nav data-open="false">{links}</nav>
</header>'''


def up_page(path, title, desc, body, prefix="", active=""):
    full = f'''<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title><meta name="description" content="{esc(desc)}">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">
<link rel="stylesheet" href="{prefix}../assets/css/main.css">
</head>
<body>
{up_header(prefix, active)}
<main>{body}</main>
{footer(prefix + "../", up_site=True)}
<script src="{prefix}../assets/js/app.js" defer></script>
</body></html>
'''
    out = ROOT / path
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(full, encoding="utf-8")


def build_up():
    # ---- صفحهٔ اصلی داماپ
    upcoming = "".join(event_card(e, "") for e in EVENTS[:2])
    body = f'''
<section class="hero">
  <div class="container">
    <span class="eyebrow">DAMA UP · داماپ</span>
    <h1>نقطهٔ اتصال یادگیری، تجربه و استعدادیابی</h1>
    <p class="lead">داماپ زیست‌بوم رویداد، آموزش و توسعهٔ جامعهٔ داما است؛ جایی که علاقه‌مندان، متخصصان و سازمان‌ها به مسیر حرفه‌ای تولید محتوای هوشمند متصل می‌شوند.</p>
    <div class="hero__actions">
      <a class="btn btn--gold" href="events.html">مشاهدهٔ رویدادها</a>
      <a class="btn btn--ghost" style="border-color:rgba(255,255,255,.3);color:#fff" href="#support">فرصت‌های همکاری</a>
    </div>
  </div>
</section>

<section class="section section--white">
  <div class="container split">
    <div>
      <span class="eyebrow">داماپ چیست؟</span>
      <h2>از یادگیری تا اتصال به صنعت</h2>
      <p class="lead">داماپ مسئول ایجاد و توسعهٔ جامعه پیرامون داما و صنایع خلاق است. رویدادها ابزار اصلی آن هستند؛ اما مأموریت نهایی، ترویج فرهنگ داما، استعدادیابی، جذب مخاطب، ایجاد ارتباط میان بازیگران و تبدیل تعامل به فرصت همکاری و کسب‌وکار است.</p>
      <p>DAMA ACADEMY بازوی آموزشی زیرمجموعهٔ داماپ است و مسیرهای یادگیری تخصصی و مبتنی بر پروژه را طراحی می‌کند.</p>
    </div>
    <div class="quote-card"><strong>مأموریت در یک جمله</strong><p>داماپ استعداد و مخاطب را از مسیر رویداد و آموزش کشف می‌کند، می‌پروراند و به زیست‌بوم داما وصل می‌کند.</p></div>
  </div>
</section>

<section class="section" id="goals">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">اهداف</span><h2>چهار کارت مأموریت</h2></div></div>
    <div class="grid grid-4">
      <div class="card"><span class="card__icon">۰۱</span><h3>جذب و شناسایی ایده‌ها</h3><p>فراخوان، رویداد و شبکه؛ دریافت ایده از مسیرهای مختلف.</p></div>
      <div class="card"><span class="card__icon">۰۲</span><h3>کشف و ارزیابی استعدادها</h3><p>استعدادیابی در مدارس، دانشگاه‌ها و شبکهٔ حرفه‌ای.</p></div>
      <div class="card"><span class="card__icon">۰۳</span><h3>آموزش و توسعهٔ مهارت</h3><p>ورکشاپ، بوت‌کمپ و مسیرهای یادگیری مبتنی بر پروژه.</p></div>
      <div class="card"><span class="card__icon">۰۴</span><h3>شبکه‌سازی و اتصال به صنعت</h3><p>ارتباط با تیم‌ها، برندها، سرمایه‌گذاران و شرکای بین‌المللی.</p></div>
    </div>
  </div>
</section>

<section class="section section--mint">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">قالب‌های آموزشی</span><h2>سه قالب مستقل رویداد</h2></div><p><a href="events.html">مشاهدهٔ همهٔ رویدادها</a></p></div>
    <div class="grid grid-3">
      <div class="card"><span class="card__icon">۲</span><h3>ورکشاپ تخصصی دو ساعته</h3><p>تمرکز بر یک مهارت مشخص، تمرین عملی و خروجی کوتاه.</p><a class="btn btn--ghost" style="margin-top:14px" href="events.html">رویدادهای مرتبط</a></div>
      <div class="card"><span class="card__icon">۱</span><h3>بوت‌کمپ تخصصی یک‌روزه</h3><p>یک روز فشرده برای تیم‌سازی و ساخت نمونهٔ اولیه.</p><a class="btn btn--ghost" style="margin-top:14px" href="events.html">رویدادهای مرتبط</a></div>
      <div class="card"><span class="card__icon">۳</span><h3>بوت‌کمپ تخصصی سه‌روزه</h3><p>از مفهوم تا پرونده و ارائه؛ مناسب تیم‌های دارای ایده.</p><a class="btn btn--ghost" style="margin-top:14px" href="events.html">رویدادهای مرتبط</a></div>
    </div>
  </div>
</section>

<section class="section section--white" id="path">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">مسیر توسعهٔ استعداد</span><h2>شش مرحله، از ورود تا حرفه‌ای شدن</h2></div></div>
    <div class="grid grid-3">
      <div class="card"><h3>۱. کشف و ورود</h3><p>ثبت‌نام در رویداد یا معرفی از مسیر مدارس، دانشگاه‌ها و شبکهٔ حرفه‌ای.</p></div>
      <div class="card"><h3>۲. یادگیری و توسعهٔ مهارت</h3><p>شرکت در ورکشاپ، بوت‌کمپ و مسیرهای آکادمی داماپ.</p></div>
      <div class="card"><h3>۳. تمرین و تولید</h3><p>ساخت نمونه‌کار واقعی با راهنمایی منتورها و تیم‌های داما.</p></div>
      <div class="card"><h3>۴. ارزیابی</h3><p>سنجش مهارت و دریافت بازخورد برای مسیر بعدی.</p></div>
      <div class="card"><h3>۵. ارتباط با زیست‌بوم داما</h3><p>معرفی پروفایل به تیم‌ها، پروژه‌ها و شرکای داما.</p></div>
      <div class="card"><h3>۶. توسعهٔ مسیر حرفه‌ای</h3><p>ورود به پروژه‌های واقعی و ادامهٔ مسیر در صنایع خلاق.</p></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">رویدادهای نزدیک</span><h2>ثبت‌نام رویدادهای پیش‌رو</h2></div><p><a href="events.html">فهرست کامل</a></p></div>
    <div class="grid" style="gap:14px">{upcoming}</div>
  </div>
</section>

<section class="section section--white">
  <div class="container split">
    <div>
      <span class="eyebrow">مخاطبان</span><h2>برای چه کسانی طراحی شده؟</h2>
      <div class="card__meta"><span class="tag">هنرجویان و دانشجویان</span><span class="tag">هنرمندان</span><span class="tag">علاقه‌مندان هوش مصنوعی</span><span class="tag">طراحان</span><span class="tag">نویسندگان</span><span class="tag">تولیدکنندگان محتوا</span><span class="tag">فعالان تبلیغات</span></div>
    </div>
    <div class="card"><h3>همراهان و حامیان</h3><p>لوگو و نام مراکز آموزشی، سازمان‌ها و حامیان تأییدشدهٔ داماپ پس از دریافت فایل‌های رسمی در این بخش نمایش داده می‌شود.</p><span class="tag tag--warn">در انتظار فایل‌های رسمی</span></div>
  </div>
</section>

<section class="section section--mint" id="support">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">فرصت‌های همکاری</span><h2>چگونه با داماپ همراه شویم؟</h2></div></div>
    <div class="grid grid-3">
      <div class="card"><h3>اسپانسرینگ</h3><p>حمایت از رویدادها و برنامه‌های آموزشی با بسته‌های مشخص.</p></div>
      <div class="card"><h3>حمایت تجهیزاتی و فناوری</h3><p>در اختیار گذاشتن فضا، تجهیزات یا ابزارهای تولید.</p></div>
      <div class="card"><h3>حمایت علمی و آموزشی</h3><p>همکاری مدرسان، مراکز آموزشی و طراحی مسیر یادگیری.</p></div>
      <div class="card"><h3>اجرای رویداد مشترک</h3><p>طراحی و اجرای ورکشاپ، بوت‌کمپ یا مسابقهٔ مشترک.</p></div>
      <div class="card"><h3>ارتباط با صنعت</h3><p>اتصال استعدادها به شرکت‌ها، برندها و فرصت‌های واقعی.</p></div>
      <div class="card"><h3>حمایت از استعدادها</h3><p>بورسیه، منتورینگ و پشتیبانی از مسیر حرفه‌ای افراد.</p></div>
    </div>
  </div>
</section>

<section class="section section--white" id="contact">
  <div class="container center">
    <span class="eyebrow">دعوت به مشارکت</span><h2>اولین قدم را بردار</h2>
    <p class="lead center">رویدادهای پیش‌رو را ببین یا برای همکاری با داماپ تماس بگیر.</p>
    <div style="margin-top:20px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
      <a class="btn btn--primary" href="events.html">مشاهدهٔ رویدادها</a>
      <a class="btn btn--ghost" href="../contact.html">تماس با ما</a>
    </div>
  </div>
</section>'''
    up_page("up/index.html", "DAMA UP — رویداد، آموزش و جامعه | DAMA",
            "داماپ؛ زیست‌بوم رویداد، آموزش، استعدادیابی و توسعهٔ جامعهٔ داما. ورکشاپ، بوت‌کمپ و رویدادهای تخصصی صنایع خلاق.", body, "")

    # ---- فهرست رویدادها
    cards = "".join(event_card(e) for e in EVENTS)
    body = f'''<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="index.html">داماپ</a> ← <span>رویدادها</span></nav>
    <span class="eyebrow">رویدادها</span><h1>رویدادهای آموزشی داماپ</h1>
    <p class="lead">ورکشاپ، بوت‌کمپ، مسابقه و رویدادهای شبکه‌سازی؛ با ثبت‌نام و پرداخت آنلاین.</p>
  </div>
</section>
<section class="section">
  <div class="container">
    <div class="filters" data-filters>
      <button data-filter="all" aria-pressed="true">همه</button>
      <button data-filter="open" aria-pressed="false">ثبت‌نام باز</button>
      <button data-filter="full" aria-pressed="false">تکمیل ظرفیت</button>
      <button data-filter="soon" aria-pressed="false">به‌زودی</button>
      <a class="btn btn--ghost" style="margin-inline-start:auto" href="archive.html">آرشیو رویدادهای گذشته</a>
    </div>
    <div class="grid" style="gap:14px">{cards}</div>
    <div class="empty-state" data-empty hidden>رویدادی با این فیلتر وجود ندارد. فیلتر دیگری را امتحان کنید.</div>
    <p style="margin-top:22px;font-size:.82rem;color:#8a5b13">داده‌های رویدادها در این نسخهٔ پیش‌نمایش نمونه‌اند و پس از اتصال پنل مدیریت جایگزین می‌شوند.</p>
  </div>
</section>'''
    up_page("up/events.html", "رویدادهای داماپ | DAMA UP",
            "فهرست رویدادهای آموزشی داماپ: ورکشاپ، بوت‌کمپ و رویدادهای شبکه‌سازی صنایع خلاق.", body, "", "events")

    # ---- جزئیات رویداد
    for e in EVENTS:
        tone = {"open": ("ok", "ثبت‌نام باز"), "full": ("warn", "تکمیل ظرفیت"), "soon": ("info", "به‌زودی")}[e["status"]]
        seats = max(e["capacity"] - e["registered"], 0)
        cta = (f'<a class="btn btn--primary" href="../register-{e["slug"]}.html">ثبت‌نام در رویداد</a>'
               if e["status"] == "open" else
               '<a class="btn btn--ghost" href="#waitlist">اطلاع از ظرفیت خالی</a>')
        agenda = "".join(f"<li>{esc(a)}</li>" for a in e["agenda"])
        outs = "".join(f"<li>{esc(o)}</li>" for o in e["outcomes"])
        b = f'''<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="../events.html">رویدادها</a> ← <span>{esc(e["title"])}</span></nav>
    <div class="card__meta" style="margin-bottom:12px"><span class="tag">{esc(e["kind"])}</span><span class="tag tag--{tone[0]}">{esc(tone[1])}</span><span class="tag">{esc(e["mode"])}</span></div>
    <h1>{esc(e["title"])}</h1>
    <p class="lead">{esc(e["summary"])}</p>
    <div class="hero__actions"><a class="btn btn--primary" href="../events.html">بازگشت به فهرست رویدادها</a></div>
  </div>
</section>
<section class="section">
  <div class="container split">
    <div>
      <h2>دربارهٔ رویداد</h2>
      <p class="lead">{esc(e["summary"])}</p>
      <h3 style="margin-top:26px">برنامهٔ زمان‌بندی</h3><ul class="feature-list">{agenda}</ul>
      <h3 style="margin-top:26px">دستاوردها</h3><ul class="feature-list">{outs}</ul>
      <h3 style="margin-top:26px">پیش‌نیازها</h3><p>{esc(e["prerequisites"])}</p>
      <h3>مخاطبان هدف</h3><p>{esc(e["audience"])}</p>
    </div>
    <aside class="card">
      <h3>اطلاعات ثبت‌نام</h3>
      <ul class="footer-list" style="color:var(--muted)">
        <li><strong>تاریخ:</strong> {esc(e["date"])}</li>
        <li><strong>ساعت:</strong> {esc(e["time"])}</li>
        <li><strong>محل:</strong> {esc(e["place"])}</li>
        <li><strong>هزینه:</strong> {esc(e["price"])}</li>
        <li><strong>ظرفیت:</strong> {e["capacity"]} نفر — {e["registered"]} ثبت‌نام</li>
        <li><strong>ظرفیت باقی‌مانده:</strong> {seats} نفر</li>
      </ul>
      <div style="margin-top:18px">{cta}</div>
      <p style="margin-top:14px;font-size:.78rem;color:var(--muted)">پس از پرداخت، رسید و شناسهٔ ثبت‌نام در داشبورد شما قابل مشاهده است.</p>
      <p style="margin-top:10px;font-size:.82rem"><a href="../legal/refund.html" style="color:#7d5410;text-decoration:underline">سیاست لغو ثبت‌نام و بازگشت وجه</a> · <a href="../legal/terms.html" style="color:#7d5410;text-decoration:underline">قوانین خرید</a></p>
    </aside>
  </div>
</section>'''
        up_page(f'up/events/{e["slug"]}.html', f'{e["title"]} | DAMA UP', e["summary"], b, "../")

    # ---- آرشیو
    acards = "".join(f'''<article class="card">
  <div class="card__meta" style="margin:0 0 10px"><span class="tag">{esc(a["date"])}</span><span class="tag">{esc(a["kind"])}</span></div>
  <h3>{esc(a["title"])}</h3><p>{esc(a["summary"])}</p>
  <p style="font-size:.82rem;color:var(--muted)">تعداد شرکت‌کنندگان: {a["participants"]} نفر</p>
  <a class="btn btn--ghost" href="events.html">رویدادهای مشابه</a>
</article>''' for a in ARCHIVE)
    b = f'''<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="events.html">رویدادها</a> ← <span>آرشیو</span></nav>
    <span class="eyebrow">آرشیو</span><h1>رویدادهای برگزارشده</h1>
    <p class="lead">گزارش، خروجی و رسانه‌های رویدادهای گذشتهٔ داماپ. اطلاعات شخصی شرکت‌کنندگان عمومی نمایش داده نمی‌شود.</p>
  </div>
</section>
<section class="section"><div class="container"><div class="grid grid-2">{acards}</div></div></section>'''
    up_page("up/archive.html", "آرشیو رویدادها | DAMA UP", "آرشیو رویدادهای برگزارشدهٔ داماپ؛ گزارش، خروجی و رسانه‌ها.", b, "")

    # ---- ثبت‌نام هر رویداد
    for e in EVENTS:
        if e["status"] != "open":
            continue
        paid = "رایگان" not in e["price"]
        pay_block = f'''<div class="card" style="margin-top:16px"><h3>پرداخت</h3><p>هزینهٔ رویداد: <strong>{esc(e["price"])}</strong></p><p style="font-size:.86rem;color:var(--muted)">پرداخت از طریق درگاه بانک مهر انجام می‌شود و پس از تأیید سمت سرور، ثبت‌نام قطعی و رسید صادر می‌شود.</p><label class="check"><input type="checkbox" name="pay_terms" required><span><a href="legal/refund.html" target="_blank" rel="noopener">سیاست لغو ثبت‌نام و بازگشت وجه</a> را خوانده‌ام و شرایط این رویداد را می‌پذیرم.</span></label></div>''' if paid else '''<div class="card" style="margin-top:16px"><h3>رویداد رایگان</h3><p>برای این رویداد پرداختی لازم نیست؛ ثبت‌نام پس از ارسال فرم نهایی می‌شود.</p></div>'''
        b = f'''<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="events.html">رویدادها</a> ← <a href="events/{e["slug"]}.html">{esc(e["title"])}</a> ← <span>ثبت‌نام</span></nav>
    <span class="eyebrow">ثبت‌نام</span><h1>ثبت‌نام در {esc(e["title"])}</h1>
    <p class="lead">{esc(e["date"])} · {esc(e["time"])} · {esc(e["place"])} · {esc(e["price"])}</p>
  </div>
</section>
<section class="section"><div class="container">
  <form class="form-shell" data-dama-form novalidate>
    <div class="form-grid">
      <div class="field"><label for="r-name">نام و نام خانوادگی *</label><input id="r-name" name="name" type="text" required autocomplete="name"><span class="error" role="alert"></span></div>
      <div class="field"><label for="r-phone">شمارهٔ موبایل *</label><input id="r-phone" name="phone" type="tel" required autocomplete="tel" placeholder="09xxxxxxxxx"><span class="hint">کد تأیید به همین شماره ارسال می‌شود.</span><span class="error" role="alert"></span></div>
      <div class="field"><label for="r-email">ایمیل</label><input id="r-email" name="email" type="email" autocomplete="email"><span class="error" role="alert"></span></div>
      <div class="field"><label for="r-city">شهر *</label><select id="r-city" name="city" required><option value="">انتخاب کنید…</option>{"".join(f"<option>{c}</option>" for c in CITIES)}</select><span class="error" role="alert"></span></div>
      <div class="field field--full"><label for="r-exp">سابقه و انگیزهٔ شرکت (اختیاری)</label><textarea id="r-exp" name="exp" rows="4"></textarea></div>
      <div class="field field--full checks">
        <label class="check"><input type="checkbox" name="terms" required aria-required="true"><span><a href="legal/terms.html" target="_blank" rel="noopener">قوانین و شرایط ثبت‌نام، خرید و استرداد وجه داماپ</a> را مطالعه کرده‌ام و می‌پذیرم. *</span></label>
        <label class="check"><input type="checkbox" name="consent" required aria-required="true"><span>رضایت می‌دهم اطلاعات من مطابق <a href="legal/privacy.html" target="_blank" rel="noopener">سیاست حریم خصوصی</a> داماپ برای ثبت‌نام و اطلاع‌رسانی این رویداد پردازش شود. *</span></label>
        <label class="check"><input type="checkbox" name="marketing"><span>مایلم اخبار دوره‌ها و پیشنهادهای آموزشی داماپ را دریافت کنم. (اختیاری)</span></label>
        <span class="error" role="alert"></span>
      </div>
    </div>
    {pay_block}
    <div style="margin-top:19px"><button class="btn btn--primary btn--block" type="submit">{"ادامه به پرداخت" if paid else "ثبت‌نام"}</button></div>
    <p class="form-note">ظرفیت باقی‌مانده: {max(e["capacity"]-e["registered"],0)} نفر. در صورت تکمیل ظرفیت، امکان ثبت در فهرست انتظار فراهم می‌شود.</p>
  </form>
  <div class="form-shell success-panel" data-success role="status" aria-live="polite">
    <strong>ثبت‌نام ثبت شد</strong>
    <p>شناسهٔ ثبت‌نام شما ایجاد شد. {"برای تکمیل، به مرحلهٔ پرداخت هدایت می‌شوید." if paid else "جزئیات رویداد به ایمیل/پیامک شما ارسال می‌شود."}</p>
    <p>شناسهٔ ثبت‌نام: <span class="tracking" data-tracking>—</span></p>
  </div>
  <p class="form-note center" style="max-width:640px;margin:18px auto 0">نسخهٔ پیش‌نمایش: ثبت‌نام و پرداخت در این نسخه شبیه‌سازی می‌شوند.</p>
</div></section>'''
        up_page(f'up/register-{e["slug"]}.html', f'ثبت‌نام {e["title"]} | DAMA UP', f'ثبت‌نام در {e["title"]} — {e["date"]}', b, "")

    # ---- آکادمی
    b = '''<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="index.html">داماپ</a> ← <span>DAMA ACADEMY</span></nav>
    <span class="eyebrow">DAMA ACADEMY · زیرمجموعهٔ داماپ</span>
    <h1>آکادمی داما</h1>
    <p class="lead">مسیرهای یادگیری تخصصی و مبتنی بر پروژه؛ از فیلم، انیمیشن، بازی، طراحی، صدا و تولید محتوا تا مدیریت پروژه، کسب‌وکار خلاق و هوش مصنوعی.</p>
  </div>
</section>
<section class="section"><div class="container"><div class="grid grid-3">
  <div class="card"><h3>مسیرهای یادگیری</h3><p>برنامهٔ مرحله‌به‌مرحله با تمرین و پروژهٔ واقعی.</p></div>
  <div class="card"><h3>ارزیابی مهارت</h3><p>سنجش توانایی و ساخت نمونه‌کار قابل ارائه.</p></div>
  <div class="card"><h3>اتصال به بازار کار</h3><p>معرفی دانش‌آموختگان به پروژه‌ها و تیم‌های داما.</p></div>
</div>
<p style="margin-top:24px;font-size:.86rem;color:var(--muted)">آکادمی در منوی اکوسیستم‌های سایت مادر به‌عنوان اکوسیستم نهم نمایش داده نمی‌شود؛ این واحد زیرمجموعهٔ داماپ است.</p>
<div style="margin-top:18px"><a class="btn btn--primary" href="events.html">رویدادهای آموزشی</a></div>
</div></section>'''
    up_page("up/academy.html", "آکادمی داما | DAMA UP", "DAMA ACADEMY؛ بازوی آموزشی داماپ با مسیرهای یادگیری، ارزیابی مهارت و اتصال به بازار کار.", b, "")


# ---------------------------------------------------------------- اسناد حقوقی
def ph(t):
    """جای‌نگهدارهای [ ] را به نشانگر قابل‌تشخیص تبدیل می‌کند."""
    return re.sub(r"\[([^\]]+)\]", r'<span class="ph" title="نیازمند تکمیل پیش از انتشار">\1</span>', esc(t))


def legal_body(doc, prefix, siblings, contact_href="../contact.html"):
    secs = []
    for sec in doc["sections"]:
        inner = "".join(f"<p>{ph(x)}</p>" for x in sec["p"])
        if sec["ul"]:
            inner += "<ul>" + "".join(f"<li>{ph(x)}</li>" for x in sec["ul"]) + "</ul>"
        secs.append(f'<section class="legal-sec" id="s{sec["n"]}"><h2><span class="legal-sec__n">{sec["n"]}</span>{esc(sec["h"])}</h2>{inner}</section>')
    c = doc["contact"]
    rows = "".join(
        f'<li><span>{ph(k)}</span><strong>{ph(v) if v else ""}</strong></li>' if v else f'<li><strong>{ph(k)}</strong></li>'
        for k, v in c["rows"])
    notice = f'<p class="legal-notice">{ph(doc["notice"])}</p>' if doc.get("notice") else ""
    others = "".join(f'<li><a href="{o["href"]}">{esc(o["title"])}</a></li>' for o in siblings)
    return f'''
<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="{prefix}index.html">خانه</a> ← <span>{esc(doc["title"])}</span></nav>
    <span class="eyebrow">{esc(doc["en"])}</span>
    <h1>{esc(doc["title"])}</h1>
    <p class="lead">{ph(doc["intro"])}</p>
    <p class="legal-meta">{esc(doc["org"])} · آخرین به‌روزرسانی: {esc(UPDATED)}</p>
  </div>
</section>
<section class="section">
  <div class="container legal-layout">
    <article class="legal-body">
      {notice}
      {"".join(secs)}
      <section class="legal-sec" id="contact"><h2><span class="legal-sec__n">◈</span>{esc(c["h"])}</h2>
        {f"<p>{ph(c['note'])}</p>" if c["note"] else ""}
        <ul class="legal-contact">{rows}</ul>
      </section>
      <p class="legal-foot">این سند پیش‌نویس آمادهٔ انتشار است؛ موارد نشانه‌گذاری‌شده باید پیش از انتشار تکمیل و با عملکرد واقعی سامانه تطبیق داده شوند. این متن جایگزین بررسی نهایی حقوقی نیست.</p>
    </article>
    <aside class="legal-aside">
      <h3>اسناد مرتبط</h3>
      <ul>{others}</ul>
      <a class="btn btn--ghost btn--block" style="margin-top:12px" href="{contact_href}">تماس با ما</a>
    </aside>
  </div>
</section>'''


def build_legal():
    for doc in LEGAL:
        if doc["scope"] == "dama":
            sib = [dict(title=x["title"], href=x["path"].split("/")[-1]) for x in LEGAL if x["scope"] == "dama" and x["key"] != doc["key"]]
            sib += [dict(title="لغو ثبت‌نام و بازگشت وجه (داماپ)", href="../up/legal/refund.html")]
            body = legal_body(doc, "../", sib)
            page(doc["path"], f'{doc["title"]} | DAMA GROUP', doc["desc"], body, "../")
        else:
            sib = [dict(title=x["title"], href=x["path"].split("/")[-1]) for x in LEGAL if x["scope"] == "up" and x["key"] != doc["key"]]
            sib += [dict(title="حریم خصوصی داما", href="../../legal/privacy.html"),
                    dict(title="قوانین داما", href="../../legal/terms.html")]
            body = legal_body(doc, "../", sib, "../../contact.html")
            up_page(doc["path"], f'{doc["title"]} | DAMA UP', doc["desc"], body, "../")



def main():
    build_home()
    build_about()
    build_ecosystems()
    build_contact()
    for key in FORM_TYPES:
        build_form(key)
    build_presentation()
    build_legal()
    build_up()
    print("ساخته شد:", len(list(ROOT.rglob('*.html'))), "صفحه")


if __name__ == "__main__":
    main()
