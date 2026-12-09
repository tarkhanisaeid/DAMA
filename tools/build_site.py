#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""تولید نسخهٔ استاتیک سایت DAMA و DAMA UP از داده‌های ساختاریافته.
اجرا: python3 tools/build_site.py
خروجی در پوشهٔ site/ ساخته می‌شود؛ فایل‌های دستی (css/js/fonts) دست نمی‌خورند.
"""
import os, html, json, pathlib, re
from faq_content import FAQ, CATEGORIES
from legal_content import LEGAL, SOCIAL, UPDATED
from assessment_pages import build_assessment
from admin_pages import build_admin

ROOT = pathlib.Path(__file__).resolve().parent.parent / "site"
SITE_NAME = "DAMA"
DOMAIN = "https://damagroup.ir"
UP_DOMAIN = "https://up.damagroup.ir"

THEME_INIT = ('<script>(function(){try{var t=localStorage.getItem("dama-theme");'
              'if(!t){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}'
              'document.documentElement.setAttribute("data-theme",t);}'
              'catch(e){document.documentElement.setAttribute("data-theme","light");}})();</script>')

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
    dict(slug="land", en="DAMA LAND", fa="داما لند",
         short="سرگرمی و تجربه‌های حضوری مبتنی بر شخصیت‌ها و جهان‌های داستانی",
         status="در حال برنامه‌ریزی", status_tone="info",
         mission="DAMA LAND زیست‌بوم تجربه‌های حضوری و فیزیکی داما است؛ جایی که شخصیت‌ها، جهان‌های داستانی و دارایی‌های فکری از صفحه و پرده بیرون می‌آیند و به تجربه‌های قابل لمس تبدیل می‌شوند: نمایشگاه، پارک موضوعی، اتاق فرار، رویداد خانوادگی و فروشگاه تجربه‌محور. مأموریت آن تبدیل مخاطب دیجیتال به مخاطب حاضر و ساخت درآمد تکرارشدنی از دارایی‌های فکری است.",
         areas=["طراحی و اجرای نمایشگاه‌ها و تجربه‌های موضوعی مبتنی بر IP داما",
                "تجربه‌های تعاملی حضوری: اتاق فرار، ماجراجویی روایی و بازی محیطی",
                "رویدادهای خانوادگی، جشنواره‌ها و کمپین‌های حضور برند",
                "همکاری با مراکز تفریحی، شهرداری‌ها و مجموعه‌های فرهنگی برای میزبانی"],
         outputs=["تجربهٔ حضوری طراحی‌شده و اجراشده",
                  "جریان بازدیدکننده و درآمد بلیت",
                  "دادهٔ تعامل مخاطب برای توسعهٔ IP"],
         audience=["خانواده‌ها و مخاطبان کودک و نوجوان", "مراکز تفریحی و فرهنگی", "برندهای دارای جهان داستانی"],
         cta_label="درخواست همکاری تجاری", cta_href="forms/organization.html", cta_2="ارتباط با داما", cta_2_href="contact.html",
         step="۷–۸"),
]

# ترتیب نمایش مطابق ساختار مصوب: ۹ زیست‌بوم
_ECO_ORDER = ["up", "studio", "fund", "global", "see", "shop", "land", "lab", "zi"]
ECOSYSTEMS.sort(key=lambda e: _ECO_ORDER.index(e["slug"]))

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


def esc(t):
    return html.escape(t, quote=True)


# ---------------------------------------------------------------- قالب مشترک
def eco_href(e, prefix):
    return f'{prefix}up/index.html' if e["slug"] == "up" else f'{prefix}ecosystems/{e["slug"]}.html'


def theme_toggle():
    return ('<button class="icon-btn theme-toggle" type="button" data-theme-toggle '
            'aria-label="تغییر حالت روشن و تیره" title="حالت روشن / تیره">'
            '<span class="theme-icon-sun" aria-hidden="true">☀</span>'
            '<span class="theme-icon-moon" aria-hidden="true">☾</span></button>')


def nav_items(prefix, active=""):
    eco_links = "".join(
        f'<a href="{eco_href(e, prefix)}"><strong>{esc(e["fa"])}</strong>'
        f'<span><span class="en">{esc(e["en"])}</span> — {esc(e["short"].split("؛")[0])}</span></a>'
        for e in ECOSYSTEMS)
    eco_links += (f'<a class="nav__all" href="{prefix}ecosystems/index.html">'
                  'همهٔ زیست‌بوم‌ها و نقشهٔ زنجیرهٔ ارزش ←</a>')
    home = " active" if active == "home" else ""
    about = " active" if active == "about" else ""
    contact = " active" if active == "contact" else ""
    eco = " active" if active == "ecosystems" else ""
    news = " active" if active == "news" else ""
    shop = " active" if active == "shop" else ""
    calls = " active" if active == "calls" else ""
    faq = " active" if active == "faq" else ""
    return f'''<a class="{home.strip()}" href="{prefix}index.html">خانه</a>
<a class="{about.strip()}" href="{prefix}about.html">دربارهٔ داما</a>
<a class="{news.strip()}" href="{prefix}news/index.html">اخبار</a>
<a class="{faq.strip()}" href="{prefix}faq/index.html">پرسش‌های متداول</a>
<a class="{shop.strip()}" href="{prefix}shop/index.html">فروشگاه</a>
<a class="{calls.strip()}" href="{prefix}calls/index.html">فراخوان‌ها</a>
<div class="nav__item{eco}">
  <button type="button" data-menu-trigger aria-expanded="false" aria-haspopup="true" aria-controls="eco-menu">زیست‌بوم‌ها <span aria-hidden="true">▾</span></button>
  <div class="nav__menu" id="eco-menu" data-menu data-open="false">{eco_links}</div>
</div>
<a class="{contact.strip()}" href="{prefix}contact.html">تماس با ما</a>'''


def header(prefix, active=""):
    mobile_eco = "".join(
        f'<a href="{eco_href(e, prefix)}">{esc(e["fa"])} — <span class="en">{esc(e["en"])}</span></a>'
        for e in ECOSYSTEMS)
    return f'''<a class="skip-link" href="#main">رفتن به محتوای اصلی</a>
<header class="site-header">
  <div class="container site-header__bar">
    <a class="brand" href="{prefix}index.html" aria-label="DAMA — صفحهٔ اصلی">
      <img class="brand__logo logo-on-light" data-media="logo_header" src="{prefix}assets/brand/dama-logo-horizontal-black.png" alt="DAMA GROUP" width="180" height="42">
      <img class="brand__logo logo-on-dark" data-media="logo_header_dark" src="{prefix}assets/brand/dama-logo-horizontal-white.png" alt="" width="180" height="42" aria-hidden="true">
    </a>
    <nav class="nav" aria-label="منوی اصلی">{nav_items(prefix, active)}</nav>
    <div class="header-actions">
      {theme_toggle()}
      <a class="btn btn--ghost btn--sm header-account" href="/account/">حساب کاربری</a>
      <a class="btn btn--primary btn--up" href="{prefix}up/index.html">داماپ <span aria-hidden="true">↗</span></a>
      <button class="icon-btn nav-toggle" type="button" data-nav-toggle aria-expanded="false" aria-controls="mobile-nav" aria-label="باز کردن منو">☰</button>
    </div>
  </div>
  <nav class="mobile-nav container" id="mobile-nav" data-mobile-nav data-open="false" aria-label="منوی موبایل">
    <a href="{prefix}index.html">خانه</a>
    <a href="{prefix}about.html">دربارهٔ داما</a>
    <a href="{prefix}news/index.html">اخبار</a>
    <a href="{prefix}shop/index.html">فروشگاه</a>
    <a href="{prefix}calls/index.html">فراخوان‌ها</a>
    <a href="{prefix}faq/index.html">پرسش‌های متداول</a>
    <a href="/account/">حساب کاربری</a>
    <a href="{prefix}ecosystems/index.html">زیست‌بوم‌ها</a>
    <div class="mobile-sub">{mobile_eco}</div>
    <a href="{prefix}contact.html">تماس با ما</a>
    <a class="btn btn--primary" href="{prefix}up/index.html">ورود به داماپ</a>
  </nav>
</header>'''


def social_links(prefix=""):
    return "".join(
        f'<a class="social-chip" href="{x["url"]}" target="_blank" rel="noopener noreferrer me" '
        f'aria-label="{esc(x["fa"])} داما (در تب جدید)">{esc(x["fa"])}</a>' for x in SOCIAL)


def footer(prefix, up_site=False):
    eco_links = "".join(f'<li><a href="{eco_href(e, prefix)}">{esc(e["fa"])}</a></li>' for e in ECOSYSTEMS)
    if up_site:
        legal_links = (f'<li><a href="{prefix}up/legal/privacy.html" data-legal-link="up_privacy">حریم خصوصی</a></li>'
                       f'<li><a href="{prefix}up/legal/terms.html" data-legal-link="up_terms">قوانین و شرایط استفاده</a></li>'
                       f'<li><a href="{prefix}up/legal/refund.html" data-legal-link="up_refund">لغو ثبت‌نام و بازگشت وجه</a></li>'
                       f'<li><a href="#" data-legal-link="up_faq" data-legal-optional hidden>پرسش‌های متداول</a></li>')
    else:
        legal_links = (f'<li><a href="{prefix}legal/privacy.html" data-legal-link="dama_privacy">حریم خصوصی</a></li>'
                       f'<li><a href="{prefix}legal/terms.html" data-legal-link="dama_terms">قوانین و شرایط استفاده</a></li>')
    return f'''<footer class="site-footer">
  <div class="container footer-grid">
    <div>
      <div class="footer-brand"><img class="brand__logo" data-media="logo_footer" src="{prefix}assets/brand/dama-logo-horizontal-white.png" alt="DAMA GROUP" width="196" height="46"></div>
      <p style="font-size:.88rem;max-width:34ch;color:#aab4bf">گروه داما، برند مادر و مدیر زیست‌بوم یکپارچهٔ توسعهٔ ایده، تولید و تجاری‌سازی دارایی‌های فکری در صنایع خلاق است. داما؛ جایی که ایده‌ها بال می‌گیرند.</p>
      <p class="footer-social__label">شبکه‌های اجتماعی داما</p>
      <div class="footer-social">{social_links()}</div>
      <a class="enamad" href="{CONTACT["enamad"]}" target="_blank" rel="noopener noreferrer" aria-label="نماد اعتماد الکترونیکی">
        <span class="enamad__mark" aria-hidden="true">✓</span>
        <span><strong>نماد اعتماد الکترونیکی</strong><small>دارای مجوز رسمی</small></span>
      </a>
    </div>
    <div>
      <h4>زیست‌بوم‌های داما</h4>
      <ul class="footer-list">{eco_links}</ul>
    </div>
    <div>
      <h4>دسترسی سریع</h4>
      <ul class="footer-list">
        <li><a href="{prefix}index.html">خانه</a></li>
        <li><a href="{prefix}about.html">دربارهٔ داما</a></li>
        <li><a href="{prefix}news/index.html">اخبار</a></li>
        <li><a href="{prefix}shop/index.html">فروشگاه داما</a></li>
        <li><a href="{prefix}calls/index.html">فراخوان‌ها</a></li>
        <li><a href="{prefix}faq/index.html">پرسش‌های متداول</a></li>
        <li><a href="/account/">حساب کاربری</a></li>
        <li><a href="{prefix}ecosystems/index.html">نقشهٔ زیست‌بوم‌ها</a></li>
        <li><a href="{prefix}support/index.html">پشتیبانی و تیکت</a></li>
        <li><a href="{prefix}verify/index.html">استعلام گواهی</a></li>
        <li><a href="{prefix}contact.html">تماس و همکاری</a></li>
        <li><a href="{prefix}up/index.html">وب‌سایت داماپ</a></li>
        <li><a href="{prefix}presentation.html">صفحهٔ معرفی (QR)</a></li>
      </ul>
    </div>
    <div>
      <h4>ارتباط با ما</h4>
      <ul class="footer-list">
        <li><a class="ltr" href="tel:{CONTACT["phone_tel"]}">{CONTACT["phone_display"]}</a></li>
        <li><a class="ltr" href="mailto:{CONTACT["email"]}">{CONTACT["email"]}</a></li>
        <li>{esc(CONTACT["addr1"])}<br>{esc(CONTACT["addr2"])}</li>
      </ul>
      <ul class="footer-legal">{legal_links}</ul>
    </div>
  </div>
  <div class="container footer-bottom">
    <span>© ۱۴۰۴ DAMA GROUP — تمام حقوق محفوظ است.</span>
    <span>نسخهٔ پیش‌نمایش طراحی — محتوا و داده‌های نمونه در حال تکمیل است.</span>
    <a href="/panel/">پنل مدیریت</a>
  </div>
</footer>'''


def page(path, title, desc, body, prefix, active="", extra_class="", robots="", jsonld=None, scripts="", eco="", refresh=""):
    up_prefix = "../" * path.count("/")
    full = f'''<!DOCTYPE html>
<html lang="fa" dir="rtl" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{THEME_INIT}
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:image" content="{prefix}assets/brand/og-default.png">
{"" if not robots else "<meta name=\"robots\" content=\"noindex, nofollow\">"}
{f'<meta http-equiv="refresh" content="0; url={refresh}">' if refresh else ""}
<link rel="preload" href="{prefix}assets/fonts/Vazirmatn-Regular.ttf" as="font" type="font/ttf" crossorigin>
<link rel="icon" href="{prefix}assets/brand/favicon.png" type="image/png">
<link rel="stylesheet" href="{prefix}assets/css/main.css">
{f'<script type="application/ld+json">{jsonld}</script>' if jsonld else ""}
</head>
<body class="{extra_class}" data-prefix="{up_prefix}"{f' data-eco="{eco}"' if eco else ""}>
{header(prefix, active)}
<main id="main">{body}</main>
{footer(prefix)}
<script src="{prefix}assets/js/settings.js" defer></script>
<script src="{prefix}assets/js/app.js" defer></script>
<script src="{prefix}assets/js/news.js" defer></script>
<script src="{prefix}assets/js/i18n.js" defer></script>
<script src="{prefix}assets/js/media.js" defer></script>
<script src="{prefix}assets/js/branding.js" defer></script>
<script src="{prefix}assets/js/chat.js" defer></script>
{scripts}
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


# ---------------------------------------------------------------- محتوای صفحهٔ اصلی و درباره
AUDIENCES = [
    ("هنرمندان و متخصصان", "پروفایل حرفه‌ای بساز و به تیم‌های پروژه‌محور بپیوند.", "forms/production.html", "ثبت پروفایل"),
    ("استودیوها و شرکت‌ها", "ظرفیت تولید، توزیع و توسعهٔ محصول را با داما شریک شو.", "forms/organization.html", "درخواست همکاری"),
    ("صاحبان ایده و پروژه", "ایده، داستان یا جهان داستانی را برای ارزیابی و توسعه ثبت کن.", "forms/idea.html", "ثبت ایده"),
    ("سرمایه‌گذاران", "فرصت‌های ارزیابی‌شدهٔ صنایع خلاق را بررسی کن.", "forms/investor.html", "معرفی ظرفیت"),
    ("مدارس و دانشگاه‌ها", "مسیرهای آموزشی، استعدادیابی و رویدادهای داماپ.", "up/index.html", "مشاهدهٔ داماپ"),
    ("سازمان‌ها و برندها", "سفارش تولید، پروژهٔ مشترک، رویداد یا حمایت سازمانی.", "forms/organization.html", "درخواست سازمانی"),
    ("شرکای بین‌المللی", "تولید مشترک، توزیع، لایسنس و حضور در بازارهای منطقه.", "forms/organization.html", "همکاری بین‌المللی"),
]

NEWS = [
    dict(title="آغاز پذیرش ایده برای دورهٔ نخست DAMA LAB",
         summary="ایده‌های دارای پتانسیل روایی و بازار، وارد مسیر ارزیابی، توسعهٔ پرونده و آماده‌سازی برای تولید می‌شوند.",
         tag="فراخوان", tone="gold", date="آذر ۱۴۰۴"),
    dict(title="گزارش رویداد استعدادیابی داماپ",
         summary="معرفی استعدادهای مدارس و دانشگاه‌ها و اتصال آن‌ها به مسیرهای آموزشی و تیم‌های تولید.",
         tag="رویداد", tone="info", date="مهر ۱۴۰۴"),
    dict(title="همکاری تولید مشترک با شریک منطقه‌ای",
         summary="مذاکرات DAMA GLOBAL برای تولید مشترک و توزیع منطقه‌ای یک عنوان انیمیشن در جریان است.",
         tag="بین‌المللی", tone="ok", date="آبان ۱۴۰۴"),
]

VALUES = [
    ("خلاقیت و نوآوری", "جست‌وجوی مداوم برای روایت، فرم و مدل تازه."),
    ("همکاری و هم‌آفرینی", "اثر بزرگ حاصل شبکه است، نه یک نفر."),
    ("احترام به مالکیت", "سهم، حق و مجوز هر مشارکت شفاف ثبت می‌شود."),
    ("یادگیری و توانمندسازی", "استعداد بدون مسیر یادگیری رشد نمی‌کند."),
    ("فناوری مسئولانه", "هوش مصنوعی دستیار خلاقیت است، نه جایگزین آن."),
    ("نگاه بین‌المللی", "ساخت برای بازار منطقه و جهان، از روز اول."),
]

_MP = {"lab": "mp--gold", "studio": "mp--orange", "see": "mp--ink", "fund": "mp--mint",
       "shop": "mp--mauve", "zi": "mp--sage", "global": "mp--gold", "up": "mp--orange", "land": "mp--mint"}


def media_panel(e, cls="", label=None, ratio=None):
    """پنل تصویری موقت تا رسیدن عکس واقعی؛ با رنگ برند و نام لاتین."""
    style = f' style="aspect-ratio:{ratio}"' if ratio else ""
    return (f'<div class="media-panel {_MP.get(e["slug"], "mp--gold")} {cls}" data-media="eco_{e["slug"]}"{style}>'
            f'<span class="media-panel__latin">{esc(e["en"])}</span>'
            f'<span class="media-panel__tag">{esc(label or e["fa"])}</span></div>')


def build_home():
    p = "index.html"
    ecos = "".join(f'''<a class="eco-card reveal" href="{eco_href(e, '')}">
  {media_panel(e, "eco-card__media", ratio="16/10")}
  <div class="eco-card__body">
    <span class="eco-card__arrow" aria-hidden="true">←</span>
    <span class="eco-card__title"><strong>{esc(e["fa"])}</strong><span class="en">{esc(e["en"])}</span></span>
  </div>
  <p class="eco-card__desc">{esc(e["short"])}</p>
</a>''' for e in ECOSYSTEMS)

    chain_steps = "".join(f'''<button class="chain__step" type="button" aria-pressed="false" data-note="{esc(t)} — {esc(owner)}">
  <span class="chain__num">{i+1:02d}</span><strong>{esc(t)}</strong><span>{esc(owner)}</span></button>''' for i, (t, owner) in enumerate(CHAIN))
    chain_tabs = "".join(f'<a class="chip" href="{eco_href(e, "")}">{esc(e["fa"])}</a>' for e in ECOSYSTEMS)

    auds = "".join(f'''<a class="aud-card reveal" href="{href}">
  {media_panel(ECOSYSTEMS[i % len(ECOSYSTEMS)], "aud-card__media", ratio="4/3")}
  <div class="aud-card__body"><strong>{esc(t)}</strong><p>{esc(d)}</p><span class="link-arrow">{esc(cta)}</span></div>
</a>''' for i, (t, d, href, cta) in enumerate(AUDIENCES))

    news = "".join(f'''<article class="news-card reveal">
  {media_panel(ECOSYSTEMS[i % len(ECOSYSTEMS)], "news-card__media", ratio="16/10")}
  <div class="news-card__body">
    <div class="card__meta"><span class="tag tag--{n["tone"]}">{esc(n["tag"])}</span><span class="tag">{esc(n["date"])}</span></div>
    <h3>{esc(n["title"])}</h3><p>{esc(n["summary"])}</p>
    <a class="link-arrow" href="news/index.html">ادامهٔ مطلب</a>
  </div>
</article>''' for i, n in enumerate(NEWS))

    up = ECOSYSTEMS[0]
    body = f'''
<section class="hero">
  <div class="hero__media" data-media="home_hero"><div class="hero__pattern"></div></div>
  <div class="container hero__inner">
    <div class="hero__content">
      <span class="eyebrow">DAMA GROUP · زیست‌بوم صنایع خلاق</span>
      <h1>از ایده تا بازار</h1>
      <p class="lead">زیست‌بوم یکپارچهٔ صنایع خلاق محتوامحور؛ جایی که استعداد، خلاقیت، فناوری، سرمایه و بازار به هم متصل می‌شوند تا اثر ماندگار ساخته شود.</p>
      <div class="hero__actions">
        <a class="btn btn--primary" href="ecosystems/index.html">کشف زیست‌بوم‌های داما</a>
        <a class="btn btn--ghost" href="about.html">آشنایی با داما</a>
      </div>
      <div class="hero__badges">
        <span class="chip">۹ زیست‌بوم تخصصی</span>
        <span class="chip">زنجیرهٔ کامل ارزش</span>
        <span class="chip">همکاری داخلی و بین‌المللی</span>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">DAMA GROUP</span>
      <h2>داما چیست؟</h2>
      <p class="lead">داما گروه و سکوی یکپارچهٔ صنایع خلاق محتوامحور است که با اتصال استعدادها، ایده‌ها، سرمایه، تولید، توزیع و بازار، مسیر تبدیل خلاقیت به محصولات، کسب‌وکارها و دارایی‌های فکری ارزشمند را فراهم می‌کند.</p>
      <p>هر زیست‌بوم داما یک حلقهٔ مشخص از این زنجیره را می‌گرداند و همه در یک ساختار، یک زبان و یک استاندارد کار می‌کنند.</p>
      <a class="link-arrow" href="about.html">بیشتر دربارهٔ داما</a>
    </div>
    <div class="reveal" style="border-radius:var(--radius-lg);overflow:hidden">
      {media_panel(ECOSYSTEMS[1], "", label="DAMA GROUP", ratio="4/3")}
    </div>
  </div>
</section>

<section class="section section--alt">
  <div class="container">
    <div class="sec-head sec-head--center">
      <span class="eyebrow">۹ زیست‌بوم، یک زنجیرهٔ ارزش</span>
      <h2>زیست‌بوم‌های داما</h2>
      <p>هر زیست‌بوم یک تخصص مستقل دارد و در کنار بقیه، مسیر کامل ایده تا بازار را می‌سازد.</p>
    </div>
    <div class="eco-grid">{ecos}</div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="sec-head sec-head--center">
      <span class="eyebrow">معماری داما</span>
      <h2>از خلاقیت تا خلق ارزش</h2>
      <p>هشت گام زنجیرهٔ ارزش داما؛ روی هر گام بزنید تا زیست‌بوم‌های مسئول آن را ببینید.</p>
    </div>
    <div class="chain" data-chain>{chain_steps}</div>
    <p class="chain-note" data-chain-note role="status" aria-live="polite"></p>
    <div class="chain-tabs">{chain_tabs}</div>
  </div>
</section>

<section class="section section--alt">
  <div class="container">
    <div class="sec-head">
      <div><span class="eyebrow">فرصت‌های همکاری</span><h2>با داما همراه شوید</h2></div>
      <p>فرصت‌های همکاری متناسب با نقش شما؛ هر مسیر به یک اقدام مشخص ختم می‌شود.</p>
    </div>
    <div class="aud-grid">{auds}</div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="sec-head">
      <div><span class="eyebrow">اخبار و رویدادها</span><h2>تازه‌های داما</h2></div>
      <a class="link-arrow" href="news/index.html">همهٔ اخبار و فراخوان‌ها</a>
    </div>
    <div class="news-grid">{news}</div>
  </div>
</section>

<section class="section section--alt">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">DAMA UP</span>
      <h2>رویدادها و برنامه‌های داماپ</h2>
      <p class="lead">داماپ بازوی آموزش، رویداد و جامعهٔ داما است: کارگاه، بوت‌کمپ، مسابقه و مسیر استعدادیابی. ثبت‌نام و پرداخت به‌صورت کامل در وب‌سایت مستقل داماپ انجام می‌شود.</p>
      <ul class="feature-list">
        <li>کارگاه‌ها و بوت‌کمپ‌های تخصصی تولید محتوا</li>
        <li>مسابقات و فراخوان‌های استعدادیابی</li>
        <li>آکادمی و مسیرهای یادگیری مرحله‌به‌مرحله</li>
      </ul>
      <div class="hero__actions"><a class="btn btn--primary" href="up/index.html">مشاهدهٔ رویدادها و دوره‌ها</a></div>
    </div>
    <div class="reveal" style="border-radius:var(--radius-lg);overflow:hidden">
      {media_panel(up, "", label="DAMA UP", ratio="4/3")}
    </div>
  </div>
</section>

<section class="section section--navy">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">دعوت به همکاری</span>
      <h2 style="font-size:clamp(1.7rem,3.4vw,2.6rem)">آیندهٔ صنایع خلاق را با هم بسازیم</h2>
      <p class="lead">اگر ایده، استعداد، سرمایه یا ظرفیت سازمانی دارید، جای شما در شبکهٔ داما خالی است.</p>
      <div class="hero__actions">
        <a class="btn btn--primary" href="contact.html">شروع همکاری با داما</a>
        <a class="btn btn--ghost" href="ecosystems/index.html">کشف زیست‌بوم‌ها</a>
      </div>
    </div>
    <div class="reveal" style="display:grid;place-items:center">
      <img src="assets/brand/dama-mark-color.png" alt="" width="220" style="max-height:220px;width:auto;opacity:.95">
    </div>
  </div>
</section>'''
    page(p, "DAMA GROUP — زیست‌بوم یکپارچهٔ صنایع خلاق",
         "داما گروه و برند مادرِ زیست‌بوم یکپارچهٔ توسعهٔ ایده، تولید و تجاری‌سازی دارایی‌های فکری در صنایع خلاق؛ ۹ زیست‌بوم تخصصی و زیرساخت دیجیتال مشترک.",
         body, "", "home", jsonld=ORGANIZATION_JSONLD)


def build_about():
    p = "about.html"
    why = "".join(f'''<div class="card reveal"><span class="card__icon">{i+1:02d}</span><h3>{esc(t)}</h3><p>{esc(d)}</p></div>''' for i, (t, d) in enumerate([
        ("پراکندگی فعالیت‌های خلاق", "استعداد، سرمایه و بازار در جزیره‌های جدا کار می‌کنند و اثر بزرگ شکل نمی‌گیرد."),
        ("فاصلهٔ ایده تا بازار", "بسیاری از ایده‌های خوب، مسیر روشن تولید و تجاری‌سازی ندارند."),
        ("دسترسی محدود به سرمایه و فناوری", "تیم‌های کوچک به ابزار، سرمایه و زیرساخت حرفه‌ای دسترسی کافی ندارند."),
        ("ضرورت توسعهٔ بازار", "محصول خلاق برای رشد، به بازار منطقه و جهان نیاز دارد."),
    ]))

    values = "".join(f'''<div class="card card--flat reveal"><h3>{esc(t)}</h3><p>{esc(d)}</p></div>''' for t, d in VALUES)

    sats = "".join(f'''<a class="sat sat--{i}" href="{eco_href(e, '')}"><span class="en">{esc(e["en"].replace("DAMA ", ""))}</span><small>{esc(e["fa"])}</small></a>'''
                   for i, e in enumerate(ECOSYSTEMS))

    tech = "".join(f"<li>{esc(x)}</li>" for x in [
        "تحلیل، توسعه و ارزیابی ایده‌ها",
        "توسعهٔ داستان، شخصیت و جهان روایی",
        "طراحی مفهومی، استوری‌بورد و مقایسهٔ اتودها",
        "پشتیبانی از تولید تصویر، انیمیشن، صدا، موسیقی و تدوین",
        "برنامه‌ریزی، هماهنگی تیم و کنترل نسخه‌ها",
        "تحلیل مخاطب، کیفیت، هزینه و ظرفیت بازار",
    ])
    formats = "".join(f"<li>{esc(x)}</li>" for x in [
        "فیلم، سریال و آثار کوتاه", "انیمیشن دوبعدی و سه‌بعدی", "بازی رایانه‌ای و موبایلی",
        "کتاب، کمیک و رمان گرافیکی", "موسیقی و پادکست", "محتوای آموزشی",
        "تبلیغات و محتوای برند", "تجربه‌های تعاملی و فراگیر", "محصولات جانبی و لایسنس",
    ])
    auds = "".join(f'<span class="chip">{esc(t)}</span>' for t, *_ in AUDIENCES)

    body = f'''
<section class="hero hero--compact">
  <div class="hero__media" data-media="about_hero"><div class="hero__pattern"></div></div>
  <div class="container hero__inner">
    <div class="hero__content">
      <span class="eyebrow">ABOUT DAMA GROUP</span>
      <h1>دربارهٔ داما</h1>
      <p class="lead">خلاقیت، فناوری و بازار؛ در یک زیست‌بوم یکپارچه. داما، پویندهٔ ظرفیت‌ها و فرصت‌ها در صنایع خلاق محتوامحور.</p>
    </div>
  </div>
</section>

<section class="section">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">چیستی</span>
      <h2>داما چیست؟</h2>
      <p class="lead">داما گروه و سکوی یکپارچهٔ صنایع خلاق محتوامحور است که با اتصال زیست‌بوم‌های تخصصی، مسیر تبدیل ایده و استعداد به محصولات، کسب‌وکارها و دارایی‌های فکری ارزشمند را فراهم می‌کند.</p>
      <p>داما یک استودیوی تولید یا یک آژانس نیست؛ ساختاری است که کشف، آموزش، تولید، تأمین مالی، انتشار، تجاری‌سازی و توسعهٔ بازار را در یک زنجیرهٔ منسجم سازمان می‌دهد.</p>
    </div>
    <div class="reveal" style="border-radius:var(--radius-lg);overflow:hidden">
      {media_panel(ECOSYSTEMS[1], "", label="DAMA GROUP", ratio="4/3")}
    </div>
  </div>
</section>

<section class="section section--alt">
  <div class="container">
    <div class="sec-head sec-head--center"><span class="eyebrow">چرایی</span><h2>چرا داما؟</h2><p>از ظرفیت‌های پراکنده تا فرصت‌های مشترک.</p></div>
    <div class="grid grid-4">{why}</div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="grid grid-2">
      <div class="card reveal">
        <span class="eyebrow">مأموریت</span>
        <h3>از کشف ایده تا تولید، توسعه و تجاری‌سازی</h3>
        <p>ایجاد زیرساختی هوشمند و مشارکتی برای کشف و توسعهٔ ایده‌ها، شناسایی استعدادها و شکل‌دهی تیم‌های خلاق؛ با هدف تولید محتوای دیجیتال و تبدیل آثار خلاق به دارایی‌های فکری ارزشمند و کسب‌وکارهای پایدار.</p>
      </div>
      <div class="card reveal">
        <span class="eyebrow">چشم‌انداز</span>
        <h3>مرجع منطقه‌ای تولید مشارکتی و توسعهٔ IP</h3>
        <p>تبدیل‌شدن به قطب پیشرو تولید مشارکتی و توسعهٔ دارایی‌های فکری در ایران و منطقه؛ مرکزی برای تبدیل استعدادها، ایده‌ها و روایت‌های خلاق به دارایی‌هایی ماندگار، توسعه‌پذیر و رقابت‌پذیر.</p>
      </div>
    </div>
  </div>
</section>

<section class="section section--alt">
  <div class="container">
    <div class="sec-head sec-head--center"><span class="eyebrow">ساختار</span><h2>معماری زیست‌بوم داما</h2><p>۹ زیست‌بوم تخصصی، یک ساختار یکپارچه. داما گرد هم آوردن این زیست‌بوم‌هاست، نه جمع سادهٔ آن‌ها.</p></div>
    <div class="orbit" role="img" aria-label="نمودار معماری ۹ زیست‌بوم داما حول برند مادر">
      <div class="orbit__core"><img src="assets/brand/dama-mark-color.png" alt="" width="64"><strong class="en">DAMA</strong><small>GROUP</small></div>
      {sats}
    </div>
    <div class="orbit-list">{''.join(f'<a class="chip" href="{eco_href(e, "")}">{esc(e["fa"])}</a>' for e in ECOSYSTEMS)}</div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">ارزش‌ها</span><h2>ارزش‌هایی که به آن‌ها باور داریم</h2></div></div>
    <div class="grid grid-3">{values}</div>
  </div>
</section>

<section class="section section--alt">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">فناوری</span>
      <h2>هوش مصنوعی در خدمت خلاقیت</h2>
      <p class="lead">در داما فناوری بخشی از تمام مسیر تولید است؛ هوش مصنوعی به تیم‌های خلاق برای توسعهٔ ایده، ساخت اثر، مدیریت پروژه و شناخت بازار کمک می‌کند.</p>
      <ul class="feature-list">{tech}</ul>
    </div>
    <div class="reveal">
      <div class="quote-card">
        <strong>اصل اجرایی</strong>
        <p>هوش مصنوعی جایگزین خلاقیت انسانی نیست؛ دستیار و تقویت‌کنندهٔ توان تیم‌های خلاق است. استفاده از آن با رعایت مجوز تجاری، حقوق ورودی و خروجی، محرمانگی داده و کنترل کیفیت انسانی همراه است.</p>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container split split--reverse">
    <div class="reveal">
      <span class="eyebrow">دارایی فکری</span>
      <h2>از محتوا تا دارایی فکری</h2>
      <p class="lead">داما توسعه و مدیریت دارایی‌های فکری را برای خلق برندها، شخصیت‌ها و جهان‌های داستانی در بازارهای داخلی و جهانی دنبال می‌کند.</p>
      <h3 style="margin-top:22px;font-size:1rem">قالب‌های تولید</h3>
      <ul class="feature-list">{formats}</ul>
    </div>
    <div class="reveal" style="border-radius:var(--radius-lg);overflow:hidden">
      {media_panel(ECOSYSTEMS[3], "", label="IP & MARKET", ratio="4/3")}
    </div>
  </div>
</section>

<section class="section section--alt">
  <div class="container center">
    <span class="eyebrow">مخاطبان</span>
    <h2>داما برای چه کسانی است؟</h2>
    <p class="lead" style="margin-inline:auto">از خالقان و متخصصان تا سرمایه‌گذاران، نهادها و شرکای بین‌المللی.</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:22px">{auds}</div>
    <div style="margin-top:28px"><a class="btn btn--primary" href="contact.html">انتخاب مسیر همکاری</a></div>
  </div>
</section>'''
    page(p, "دربارهٔ داما | DAMA GROUP",
         "معرفی مأموریت، چشم‌انداز، مدل اجرایی و معماری زیست‌بوم‌های گروه داما؛ زیست‌بوم یکپارچهٔ صنایع خلاق.",
         body, "", "about")


# ---------------------------------------------------------------- اکوسیستم‌ها
def build_ecosystems():
    # ---- فهرست زیست‌بوم‌ها
    cards = "".join(f'''<a class="eco-card reveal" href="{eco_href(e, "../").replace("../ecosystems/", "")}">
  {media_panel(e, "eco-card__media", ratio="16/10")}
  <div class="eco-card__body"><span class="eco-card__arrow" aria-hidden="true">←</span>
    <span class="eco-card__title"><strong>{esc(e["fa"])}</strong><span class="en">{esc(e["en"])}</span></span></div>
  <p class="eco-card__desc">{esc(e["short"])}</p>
</a>''' for e in ECOSYSTEMS)
    steps = "".join(f'''<div class="chain__step"><span class="chain__num">{i+1:02d}</span><strong>{esc(t)}</strong><span>{esc(o)}</span></div>''' for i, (t, o) in enumerate(CHAIN))
    body = f'''
<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span aria-current="page">زیست‌بوم‌ها</span></nav>
    <span class="eyebrow">۹ زیست‌بوم، یک زنجیرهٔ ارزش</span>
    <h1>زیست‌بوم‌های داما</h1>
    <p class="lead">هر زیست‌بوم یک تخصص مستقل دارد و در کنار بقیه، مسیر کامل ایده تا بازار را می‌سازد. برای شناخت مأموریت، خدمات و مسیر همکاری هرکدام، وارد صفحهٔ آن شوید.</p>
  </div>
</section>
<section class="section"><div class="container"><div class="eco-grid">{cards}</div></div></section>
<section class="section section--alt"><div class="container">
  <div class="sec-head sec-head--center"><span class="eyebrow">معماری</span><h2>از خلاقیت تا خلق ارزش</h2></div>
  <div class="chain">{steps}</div>
</div></section>'''
    page("ecosystems/index.html", "زیست‌بوم‌های داما | DAMA GROUP",
         "۹ زیست‌بوم تخصصی داما و جایگاه هرکدام در زنجیرهٔ ارزش صنایع خلاق.",
         body, "../", "ecosystems")

    for e in ECOSYSTEMS:
        if e["slug"] == "up":
            continue
        p = f'ecosystems/{e["slug"]}.html'
        areas = "".join(f'''<div class="card card--flat reveal"><h3>{esc(a.split("،")[0] if "،" in a else a[:46])}</h3><p>{esc(a)}</p></div>''' for a in e["areas"])
        outs = "".join(f"<li>{esc(o)}</li>" for o in e["outputs"])
        aud = "".join(f'<span class="tag">{esc(a)}</span>' for a in e["audience"])
        others = [x for x in ECOSYSTEMS if x["slug"] != e["slug"]]
        rel = "".join(f'''<a class="card card--link" href="{eco_href(x, "../").replace("../ecosystems/", "")}"><h3>{esc(x["fa"])}</h3><p>{esc(x["short"])}</p></a>''' for x in others[:3])
        idx = ECOSYSTEMS.index(e)
        prev_e = ECOSYSTEMS[(idx - 1) % len(ECOSYSTEMS)]
        next_e = ECOSYSTEMS[(idx + 1) % len(ECOSYSTEMS)]
        body = f'''
<section class="hero hero--compact">
  <div class="hero__media"><div class="hero__pattern"></div></div>
  <div class="container hero__inner">
    <div class="hero__content">
      <nav class="crumbs"><a href="../index.html">خانه</a> ← <a href="index.html">زیست‌بوم‌ها</a> ← <span>{esc(e["en"])}</span></nav>
      <span class="eyebrow">{esc(e["en"])}</span>
      <h1>{esc(e["fa"])}</h1>
      <p class="lead">{esc(e["short"])}</p>
      <div class="hero__badges">
        <span class="chip">گام {esc(e["step"])} از زنجیرهٔ ارزش</span>
        <span class="chip">{esc(e["status"])}</span>
      </div>
      <div class="hero__actions">
        <a class="btn btn--primary" href="../{e["cta_href"]}">{esc(e["cta_label"])}</a>
        <a class="btn btn--ghost" href="../{e["cta_2_href"]}">{esc(e["cta_2"])}</a>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">مأموریت</span>
      <h2>{esc(e["en"])} چه می‌کند؟</h2>
      <p class="lead">{esc(e["mission"])}</p>
      <div class="card__meta" style="margin-top:16px">{aud}</div>
    </div>
    <div class="reveal" style="border-radius:var(--radius-lg);overflow:hidden">
      {media_panel(e, "", label=e["en"], ratio="4/3")}
    </div>
  </div>
</section>

<section class="section section--alt">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">خدمات</span><h2>حوزه‌های فعالیت</h2></div><p>خدمات این زیست‌بوم در چارچوب زنجیرهٔ ارزش داما ارائه می‌شود.</p></div>
    <div class="grid grid-3">{areas}</div>
  </div>
</section>

<section class="section">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">خروجی</span>
      <h2>چه چیزی از این مسیر بیرون می‌آید؟</h2>
      <ul class="feature-list">{outs}</ul>
    </div>
    <div class="reveal card">
      <h3>وضعیت فعلی</h3>
      <p>{esc(e["status"])}. این صفحه مرجع معرفی است؛ برای بررسی امکان همکاری، از مسیر ارتباطی همین صفحه استفاده کنید.</p>
      <div class="card__meta" style="margin-top:12px"><span class="tag tag--{e["status_tone"]}">{esc(e["status"])}</span></div>
    </div>
  </div>
</section>

<section class="section" id="news">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">اخبار</span><h2>اخبار {esc(e["fa"])}</h2></div>
      <a class="link-arrow" href="../news/index.html?ecosystem={e["slug"]}">همهٔ اخبار این زیست‌بوم</a></div>
    <div class="news-grid" data-ecosystem-news="{e["slug"]}">
      <p class="muted small">در حال بارگذاری اخبار…</p>
    </div>
  </div>
</section>

<section class="section section--alt">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">زنجیرهٔ ارزش</span><h2>ارتباط با سایر زیست‌بوم‌ها</h2></div><a class="link-arrow" href="index.html">همهٔ زیست‌بوم‌ها</a></div>
    <div class="grid grid-3">{rel}</div>
    <div style="display:flex;justify-content:space-between;gap:12px;margin-top:28px;flex-wrap:wrap">
      <a class="link-arrow" href="{eco_href(prev_e, "../").replace("../ecosystems/", "")}">قبلی: {esc(prev_e["fa"])}</a>
      <a class="link-arrow" href="{eco_href(next_e, "../").replace("../ecosystems/", "")}">بعدی: {esc(next_e["fa"])}</a>
    </div>
  </div>
</section>

<section class="section section--navy">
  <div class="container center">
    <span class="eyebrow">دعوت به همکاری</span>
    <h2>{esc(e["cta_label"])}</h2>
    <p class="lead" style="margin-inline:auto">فرم اختصاصی این مسیر را تکمیل کنید؛ درخواست شما با شمارهٔ پیگیری ثبت می‌شود.</p>
    <div style="margin-top:22px"><a class="btn btn--primary" href="../{e["cta_href"]}">{esc(e["cta_label"])}</a></div>
  </div>
</section>'''
        page(p, f'{e["en"]} — {e["fa"]} | DAMA GROUP',
             f'{e["en"]}: {e["short"]}. {e["mission"][:150]}',
             body, "../", "ecosystems", eco=e["slug"])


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
    items = [("index.html", "خانه", "home"), ("events.html", "رویدادها", "events"),
             ("academy.html", "آکادمی", "academy"), ("assessment/index.html", "ارزیابی هوشمند", "assessment"),
             ("index.html#path", "مسیر یادگیری", ""),
             ("index.html#contact", "تماس با ما", "")]
    links = "".join(f'<a class="{"active" if active == k else ""}" href="{prefix}{href}">{esc(t)}</a>'
                    for href, t, k in items)
    return f'''<a class="skip-link" href="#main">رفتن به محتوای اصلی</a>
<header class="site-header">
  <div class="container site-header__bar">
    <a class="brand" href="{prefix}index.html" aria-label="داماپ — صفحهٔ اصلی">
      <img class="brand__logo brand__logo--up logo-on-light" data-media="logo_up" src="{prefix}../assets/brand/damaup-logo-horizontal-color.png" alt="DAMA UP" width="190" height="40">
      <img class="brand__logo brand__logo--up logo-on-dark" src="{prefix}../assets/brand/damaup-logo-horizontal-white.png" alt="" width="190" height="40" aria-hidden="true">
    </a>
    <nav class="nav" aria-label="منوی داماپ">{links}</nav>
    <div class="header-actions">
      {theme_toggle()}
      <a class="btn btn--ghost btn--sm" href="{prefix}../index.html">سایت داما</a>
      <a href="/account/">حساب کاربری</a>
    <a class="btn btn--primary" href="{prefix}events.html">ثبت‌نام رویداد</a>
      <button class="icon-btn nav-toggle" type="button" data-nav-toggle aria-expanded="false" aria-controls="mobile-nav" aria-label="باز کردن منو">☰</button>
    </div>
  </div>
  <nav class="mobile-nav container" id="mobile-nav" data-mobile-nav data-open="false" aria-label="منوی موبایل">
    {links}
    <a href="{prefix}../index.html">وب‌سایت داما</a>
    <a href="/account/">حساب کاربری</a>
    <a class="btn btn--primary" href="{prefix}events.html">ثبت‌نام رویداد</a>
  </nav>
</header>'''


def up_page(path, title, desc, body, prefix="", active="", extra_class="", scripts="", eco="up"):
    up_prefix = "../" * path.count("/")
    full = f'''<!DOCTYPE html>
<html lang="fa" dir="rtl" data-theme="light">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
{THEME_INIT}
<title>{esc(title)}</title><meta name="description" content="{esc(desc)}">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">
<link rel="stylesheet" href="{prefix}../assets/css/main.css">
</head>
<body class="{extra_class}" data-prefix="{up_prefix}" data-eco="{eco}"{f' data-assess-page="{scripts}"' if scripts else ""}>
{up_header(prefix, active)}
<main id="main">{body}</main>
{footer(prefix + "../", up_site=True)}
<script src="{prefix}../assets/js/settings.js" defer></script>
<script src="{prefix}../assets/js/app.js" defer></script>
<script src="{prefix}../assets/js/news.js" defer></script>
<script src="{prefix}../assets/js/i18n.js" defer></script>
<script src="{prefix}../assets/js/media.js" defer></script>
<script src="{prefix}../assets/js/branding.js" defer></script>
<script src="{prefix}../assets/js/chat.js" defer></script>
{f'<script src="{prefix}../assets/js/assessment.js" defer></script><script src="{prefix}../assets/js/assessment-ui.js" defer></script>' if scripts else ""}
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
  <div class="hero__media" data-media="up_hero"><div class="hero__pattern"></div></div>
  <div class="container hero__inner">
    <div class="hero__content">
      <span class="eyebrow">DAMA UP · داماپ</span>
      <h1>آینده را خلق کن</h1>
      <p class="lead">از کشف استعداد تا ورود به دنیای حرفه‌ای صنایع خلاق؛ با داماپ یاد بگیر، تجربه کن، خلق کن و به جامعهٔ افراد خلاق و حرفه‌ای بپیوند.</p>
      <div class="hero__actions">
        <a class="btn btn--primary" href="events.html">کشف رویدادها و دوره‌ها</a>
        <a class="btn btn--ghost" href="#about">آشنایی با داماپ</a>
      </div>
      <div class="hero__badges">
        <span class="chip">کارگاه و بوت‌کمپ</span>
        <span class="chip">مسابقه و فراخوان</span>
        <span class="chip">آکادمی و مسیر یادگیری</span>
      </div>
    </div>
  </div>
</section>

<section class="section section--tight">
  <div class="container">
    <div class="sec-head sec-head--center">
      <span class="eyebrow">مسیرها</span>
      <h2>مسیر خلاقانهٔ خودت را پیدا کن</h2>
      <p>شش حوزهٔ تخصصی؛ هر کدام با دوره، کارگاه و مسیر یادگیری مستقل.</p>
    </div>
    <div class="grid grid-3">
      <a class="card card--link" href="events.html"><span class="card__icon">فی</span><h3>فیلم‌سازی و انیمیشن</h3><p>از ایده و فیلم‌نامه تا تولید و تدوین.</p></a>
      <a class="card card--link" href="events.html"><span class="card__icon">هو</span><h3>هوش مصنوعی و تولید محتوا</h3><p>ابزارهای هوش مصنوعی در خدمت تولید حرفه‌ای.</p></a>
      <a class="card card--link" href="events.html"><span class="card__icon">با</span><h3>بازی‌سازی و محتوای تعاملی</h3><p>طراحی تجربه، روایت تعاملی و توسعهٔ بازی.</p></a>
      <a class="card card--link" href="events.html"><span class="card__icon">دا</span><h3>داستان‌پردازی و طراحی جهان</h3><p>شخصیت، جهان داستانی و ساختار روایت.</p></a>
      <a class="card card--link" href="events.html"><span class="card__icon">هن</span><h3>هنرهای دیجیتال و طراحی</h3><p>طراحی بصری، تصویرسازی و هویت.</p></a>
      <a class="card card--link" href="events.html"><span class="card__icon">کا</span><h3>کارآفرینی و کسب‌وکار خلاق</h3><p>مدل کسب‌وکار، بازار و توسعهٔ محصول خلاق.</p></a>
    </div>
  </div>
</section>

<section class="section section--alt" id="about">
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

<section class="section" id="news">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">اخبار</span><h2>اخبار داماپ</h2></div>
      <a class="link-arrow" href="../news/index.html?ecosystem=up">همهٔ اخبار داماپ</a></div>
    <div class="news-grid" data-ecosystem-news="up">
      <p class="muted small">در حال بارگذاری اخبار…</p>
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
        is_open = e["status"] == "open"
        cta = (f'<a class="btn btn--primary btn--block" href="../register-{e["slug"]}.html">ثبت‌نام در رویداد</a>'
               if is_open else '<a class="btn btn--ghost btn--block" href="#waitlist">اطلاع از ظرفیت خالی</a>')
        agenda = "".join(f"<li><strong>{esc(a)}</strong></li>" for a in e["agenda"])
        outs = "".join(f"<li>{esc(o)}</li>" for o in e["outcomes"])
        related = "".join(f'''<a class="news-card" href="{x["slug"]}.html">
  {media_panel(ECOSYSTEMS[0], "news-card__media", ratio="16/10")}
  <div class="news-card__body"><span class="tag">{esc(x["kind"])}</span><h3>{esc(x["title"])}</h3><p>{esc(x["date"])}</p></div>
</a>''' for x in EVENTS if x["slug"] != e["slug"])
        b = f'''
<section class="event-hero">
  <div class="hero__media"><div class="hero__pattern"></div></div>
  <div class="container event-hero__inner">
    <nav class="crumbs"><a href="../events.html">رویدادها</a> ← <span>{esc(e["title"])}</span></nav>
    <div class="card__meta"><span class="tag tag--gold">{esc(e["kind"])}</span><span class="tag tag--{tone[0]}">{esc(tone[1])}</span><span class="tag">{esc(e["mode"])}</span></div>
    <h1>{esc(e["title"])}</h1>
    <p class="lead" style="color:#d9e0e8">{esc(e["summary"])}</p>
    <div class="event-meta-strip">
      <div><span>تاریخ</span><strong>{esc(e["date"])}</strong></div>
      <div><span>ساعت</span><strong>{esc(e["time"])}</strong></div>
      <div><span>محل برگزاری</span><strong>{esc(e["place"])}</strong></div>
      <div><span>هزینه</span><strong>{esc(e["price"])}</strong></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container event-layout">
    <aside class="event-aside" aria-label="اطلاعات ثبت‌نام">
      {media_panel(ECOSYSTEMS[0], "event-aside__media", label=e["title"], ratio="4/3")}
      <div class="event-aside__body">
        <dl>
          <div><dt>نوع رویداد</dt><dd>{esc(e["kind"])}</dd></div>
          <div><dt>برگزارکننده</dt><dd>DAMA UP</dd></div>
          <div><dt>مدت</dt><dd>{esc(e["time"])}</dd></div>
          <div><dt>شیوهٔ برگزاری</dt><dd>{esc(e["mode"])}</dd></div>
          <div><dt>ظرفیت</dt><dd>{e["capacity"]} نفر</dd></div>
          <div><dt>هزینه</dt><dd>{esc(e["price"])}</dd></div>
        </dl>
        {cta}
        <div class="event-aside__links">
          <a href="../legal/terms.html">قوانین و شرایط ثبت‌نام</a>
          <a href="../legal/refund.html">سیاست لغو و بازگشت وجه</a>
          <a href="../index.html#contact">پشتیبانی</a>
        </div>
      </div>
    </aside>

    <div>
      <div class="tabs" role="tablist" data-tabs aria-label="بخش‌های رویداد">
        <button role="tab" id="t-about" aria-controls="p-about" aria-selected="true">معرفی رویداد</button>
        <button role="tab" id="t-agenda" aria-controls="p-agenda" aria-selected="false" tabindex="-1">سرفصل‌ها و برنامه</button>
        <button role="tab" id="t-teacher" aria-controls="p-teacher" aria-selected="false" tabindex="-1">مدرس</button>
        <button role="tab" id="t-faq" aria-controls="p-faq" aria-selected="false" tabindex="-1">پرسش‌های متداول</button>
      </div>

      <div class="prose" id="p-about" role="tabpanel" aria-labelledby="t-about">
        <h2>دربارهٔ این رویداد</h2>
        <p>{esc(e["summary"])}</p>
        <h2>آنچه در این رویداد به دست می‌آورید</h2>
        <ul class="check-list">{outs}</ul>
        <h2>برای چه کسانی مناسب است؟</h2>
        <p>{esc(e["audience"])}</p>
        <h2>پیش‌نیازها</h2>
        <p>{esc(e["prerequisites"])}</p>
      </div>

      <div class="prose" id="p-agenda" role="tabpanel" aria-labelledby="t-agenda" hidden>
        <h2>سرفصل‌ها</h2>
        <ul>{agenda}</ul>
        <h2>برنامهٔ زمانی</h2>
        <ul class="timeline">
          <li><strong>{esc(e["time"].split("تا")[0].strip())}</strong><span>شروع رویداد و آشنایی</span></li>
          <li><strong>ادامهٔ برنامه</strong><span>مطابق سرفصل‌های اعلام‌شده</span></li>
          <li><strong>{esc(e["time"].split("تا")[-1].strip())}</strong><span>جمع‌بندی و پرسش و پاسخ</span></li>
        </ul>
      </div>

      <div class="prose" id="p-teacher" role="tabpanel" aria-labelledby="t-teacher" hidden>
        <h2>مدرس و سخنران</h2>
        <p>مشخصات مدرس این رویداد پس از نهایی‌شدن قرارداد و تأیید کارفرما در همین بخش منتشر می‌شود. برای جلوگیری از انتشار اطلاعات نادرست، نام و سابقهٔ مدرس به‌صورت نمونه درج نمی‌شود.</p>
      </div>

      <div class="prose faq" id="p-faq" role="tabpanel" aria-labelledby="t-faq" hidden>
        <h2>پرسش‌های متداول</h2>
        <details><summary>آیا برای شرکت در رویداد پیش‌نیاز تخصصی لازم است؟</summary><p>{esc(e["prerequisites"])}</p></details>
        <details><summary>ظرفیت باقی‌مانده چقدر است؟</summary><p>در حال حاضر {seats} صندلی خالی است. ظرفیت نمایش‌داده‌شده فقط زمانی معتبر است که از سامانهٔ ثبت‌نام خوانده شود.</p></details>
        <details><summary>در صورت لغو، وجه چگونه بازگردانده می‌شود؟</summary><p>شرایط کامل در <a href="../legal/refund.html">سیاست لغو ثبت‌نام و بازگشت وجه</a> آمده است.</p></details>
        <details><summary>گواهی حضور صادر می‌شود؟</summary><p>در رویدادهایی که گواهی اعلام شده باشد، صدور گواهی تابع حداقل حضور و انجام تمرین‌ها است.</p></details>
      </div>
    </div>
  </div>
</section>

<section class="section section--alt">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">رویدادهای مرتبط</span><h2>شاید این‌ها هم برایتان مناسب باشد</h2></div><a class="link-arrow" href="../events.html">همهٔ رویدادها</a></div>
    <div class="news-grid">{related}</div>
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
        pay_block = f'''<div class="card card--flat" style="margin-top:6px"><h3>پرداخت</h3>
          <p>هزینهٔ رویداد: <strong>{esc(e["price"])}</strong></p>
          <p class="small">پرداخت از طریق درگاه بانک مهر انجام می‌شود و پس از تأیید سمت سرور، ثبت‌نام قطعی و رسید صادر می‌شود. ثبت درخواست پرداخت به‌تنهایی به معنای تکمیل ثبت‌نام نیست.</p>
          <label class="check"><input type="checkbox" name="pay_terms" required><span><a href="legal/refund.html" target="_blank" rel="noopener">سیاست لغو ثبت‌نام و بازگشت وجه</a> را خوانده‌ام و شرایط این رویداد را می‌پذیرم. *</span></label>
          <span class="error" role="alert"></span></div>''' if paid else '''<div class="card card--flat" style="margin-top:6px"><h3>رویداد رایگان</h3><p>برای این رویداد پرداختی لازم نیست؛ ثبت‌نام پس از ارسال فرم نهایی می‌شود.</p></div>'''
        b = f'''
<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="events.html">رویدادها</a> ← <a href="events/{e["slug"]}.html">{esc(e["title"])}</a> ← <span aria-current="page">ثبت‌نام</span></nav>
    <span class="eyebrow">ثبت‌نام</span>
    <h1>ثبت‌نام در {esc(e["title"])}</h1>
    <p class="lead">{esc(e["date"])} · {esc(e["time"])} · {esc(e["place"])}</p>
  </div>
</section>
<section class="section"><div class="container">
  <div class="event-layout">
    <aside class="event-aside" aria-label="خلاصهٔ سفارش">
      <div class="event-aside__body">
        <h3 style="font-size:1rem">خلاصهٔ ثبت‌نام</h3>
        <dl>
          <div><dt>رویداد</dt><dd style="max-width:60%">{esc(e["title"])}</dd></div>
          <div><dt>تاریخ</dt><dd>{esc(e["date"])}</dd></div>
          <div><dt>شیوه</dt><dd>{esc(e["mode"])}</dd></div>
          <div><dt>مبلغ قابل پرداخت</dt><dd>{esc(e["price"])}</dd></div>
        </dl>
        <p class="small">ظرفیت باقی‌مانده: {max(e["capacity"]-e["registered"],0)} نفر. در صورت تکمیل ظرفیت، امکان ثبت در فهرست انتظار فراهم می‌شود.</p>
        <div class="event-aside__links">
          <a href="legal/terms.html" target="_blank" rel="noopener">قوانین و شرایط</a>
          <a href="legal/refund.html" target="_blank" rel="noopener">لغو و بازگشت وجه</a>
          <a href="legal/privacy.html" target="_blank" rel="noopener">حریم خصوصی</a>
        </div>
      </div>
    </aside>

    <div>
      <form class="form-shell" data-dama-form novalidate style="max-width:none">
        <h2 style="font-size:1.05rem">۱. اطلاعات فردی</h2>
        <div class="form-grid">
          <div class="field"><label for="r-name">نام و نام خانوادگی *</label><input id="r-name" name="name" type="text" required autocomplete="name"><span class="error" role="alert"></span></div>
          <div class="field"><label for="r-phone">شمارهٔ موبایل *</label><input id="r-phone" name="phone" type="tel" required autocomplete="tel" inputmode="numeric" placeholder="09xxxxxxxxx"><span class="hint">کد تأیید به همین شماره ارسال می‌شود.</span><span class="error" role="alert"></span></div>
          <div class="field"><label for="r-email">ایمیل</label><input id="r-email" name="email" type="email" autocomplete="email" inputmode="email"><span class="error" role="alert"></span></div>
          <div class="field"><label for="r-city">شهر *</label><select id="r-city" name="city" required><option value="">انتخاب کنید…</option>{"".join(f"<option>{c}</option>" for c in CITIES)}</select><span class="error" role="alert"></span></div>
        </div>

        <h2 style="font-size:1.05rem;margin-top:26px">۲. اطلاعات تکمیلی</h2>
        <div class="form-grid">
          <div class="field field--full"><label for="r-exp">سابقه و انگیزهٔ شرکت (اختیاری)</label><textarea id="r-exp" name="exp" rows="4"></textarea></div>
        </div>

        <h2 style="font-size:1.05rem;margin-top:26px">۳. تأییدها</h2>
        <div class="checks" style="margin-top:8px">
          <label class="check"><input type="checkbox" name="terms" required aria-required="true"><span><a href="legal/terms.html" target="_blank" rel="noopener">قوانین و شرایط ثبت‌نام، خرید و استرداد وجه داماپ</a> را مطالعه کرده‌ام و می‌پذیرم. *</span></label>
          <label class="check"><input type="checkbox" name="consent" required aria-required="true"><span>رضایت می‌دهم اطلاعات من مطابق <a href="legal/privacy.html" target="_blank" rel="noopener">سیاست حریم خصوصی</a> داماپ برای ثبت‌نام و اطلاع‌رسانی این رویداد پردازش شود. *</span></label>
          <label class="check"><input type="checkbox" name="marketing"><span>مایلم اخبار دوره‌ها و پیشنهادهای آموزشی داماپ را دریافت کنم. (اختیاری)</span></label>
          <span class="error" role="alert"></span>
        </div>

        {pay_block}

        <div style="margin-top:20px"><button class="btn btn--primary btn--block" type="submit">{"ادامه به پرداخت" if paid else "ثبت‌نام"}</button></div>
        <p class="form-note">پس از ثبت، رسید و شناسهٔ ثبت‌نام در داشبورد شما قابل مشاهده است. نسخهٔ پیش‌نمایش: ثبت‌نام و پرداخت در این نسخه شبیه‌سازی می‌شوند.</p>
      </form>
      <div class="form-shell success-panel" data-success role="status" aria-live="polite">
        <strong>ثبت‌نام ثبت شد</strong>
        <p>شناسهٔ ثبت‌نام شما ایجاد شد. {"برای تکمیل، به مرحلهٔ پرداخت هدایت می‌شوید." if paid else "جزئیات رویداد به ایمیل/پیامک شما ارسال می‌شود."}</p>
        <p>شناسهٔ ثبت‌نام: <span class="tracking" data-tracking>—</span></p>
      </div>
    </div>
  </div>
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


SETTING_TOKENS = {
    "نام کامل و ثبت‌شده شرکت": "entity.legal_name",
    "ایمیل رسمی": "entity.email",
    "شماره تماس رسمی": "entity.phone",
    "شماره رسمی": "entity.phone",
    "نشانی قانونی شرکت": "entity.address",
    "نشانی قانونی": "entity.address",
}


def ph_set(t):
    """مثل ph، ولی جای‌نگهدارهای هویتی به تنظیمات مدیر کل وصل می‌شوند."""
    def rep(m):
        token = m.group(1)
        key = SETTING_TOKENS.get(token)
        if key:
            return (f'<span class="ph" data-setting-text="{key}" '
                    f'title="از کنسول مدیر کل تنظیم می‌شود">{esc(token)}</span>')
        return f'<span class="ph" title="نیازمند تکمیل پیش از انتشار">{esc(token)}</span>'
    return re.sub(r"\[([^\]]+)\]", rep, esc(t))


def legal_body(doc, prefix, siblings, contact_href="../contact.html"):
    secs = []
    for sec in doc["sections"]:
        inner = "".join(f"<p>{ph_set(x)}</p>" for x in sec["p"])
        if sec["ul"]:
            inner += "<ul>" + "".join(f"<li>{ph_set(x)}</li>" for x in sec["ul"]) + "</ul>"
        secs.append(f'<section class="legal-sec" id="s{sec["n"]}"><h2><span class="legal-sec__n">{sec["n"]}</span>{esc(sec["h"])}</h2>{inner}</section>')
    c = doc["contact"]
    rows = "".join(
        f'<li><span>{ph_set(k)}</span><strong>{ph_set(v) if v else ""}</strong></li>' if v else f'<li><strong>{ph_set(k)}</strong></li>'
        for k, v in c["rows"])
    notice = f'<p class="legal-notice">{ph_set(doc["notice"])}</p>' if doc.get("notice") else ""
    others = "".join(f'<li><a href="{o["href"]}">{esc(o["title"])}</a></li>' for o in siblings)
    return f'''
<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="{prefix}index.html">خانه</a> ← <span>{esc(doc["title"])}</span></nav>
    <span class="eyebrow">{esc(doc["en"])}</span>
    <h1>{esc(doc["title"])}</h1>
    <p class="lead">{ph_set(doc["intro"])}</p>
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




def build_faq():
    """پرسش‌های متداول — محتوای کامل ۵۲ پرسش، قابل جست‌وجو، با بازگشت به بانک پرسش پویا."""
    groups = []
    for cat in CATEGORIES:
        items = [x for x in FAQ if x["category"] == cat]
        rows = "".join(
            f'''<details class="faq-item">
  <summary><span class="faq-item__q">{esc(it["question"])}</span></summary>
  <div class="faq-item__a"><p>{esc(it["answer"])}</p></div>
</details>'''
            for it in items)
        groups.append(f'''<section class="faq-group" data-faq-group data-category="{esc(cat)}">
  <h2>{esc(cat)}</h2>
  <div class="faq-list">{rows}</div>
</section>''')
    body = f'''<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span aria-current="page">پرسش‌های متداول</span></nav>
    <span class="eyebrow">FAQ</span>
    <h1>پرسش‌های متداول</h1>
    <p class="lead">۵۲ پرسش پرتکرار دربارهٔ داماپ، ثبت‌نام، پرداخت، گواهی و همکاری. اگر پاسخ خود را پیدا نکردید، از پاسخ‌گوی سایت یا فرم تیکت استفاده کنید.</p>
    <div class="faq-search"><input type="search" data-faq-search placeholder="جست‌وجو در پرسش‌ها…" aria-label="جست‌وجو در پرسش‌های متداول"></div>
  </div>
</section>
<section class="section"><div class="container">
  <div class="faq-wrap" data-faq-list>{''.join(groups)}</div>
  <p class="empty-state" data-faq-empty hidden>پرسشی با این عبارت پیدا نشد. عبارت دیگری امتحان کنید یا تیکت ثبت کنید.</p>
  <div class="card" style="margin-top:26px">
    <h3>پاسخ خود را پیدا نکردید؟</h3>
    <p>از پاسخ‌گوی سایت (آیکن گوشهٔ صفحه) بپرسید یا از صفحهٔ پشتیبانی تیکت ثبت کنید.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">
      <a class="btn btn--primary" href="../support/index.html">ثبت تیکت پشتیبانی</a>
      <a class="btn btn--ghost" href="../contact.html">تماس با داما</a>
    </div>
  </div>
</div></section>
<script src="../assets/js/faq.js" defer></script>'''
    page("faq/index.html", "پرسش‌های متداول | DAMA GROUP",
         "۵۲ پرسش متداول دربارهٔ داماپ، ثبت‌نام، پرداخت، گواهی و همکاری سازمانی.",
         body, "../", "")

    up_body = body.replace('../index.html', '../index.html').replace('../support/index.html', '../support/index.html')
    up_page("up/faq.html", "پرسش‌های متداول داماپ | DAMA UP",
            "پاسخ ۵۲ پرسش پرتکرار دربارهٔ داماپ، ثبت‌نام، پرداخت و گواهی.",
            up_body.replace('src="../assets/js/faq.js"', 'src="../assets/js/faq.js"'), "")



def build_account():
    body = '''<section class="section"><div class="container">
  <div class="panel-card account-card" id="account-fallback">
    <span class="eyebrow">حساب کاربری</span>
    <h1>ورود و ثبت‌نام اعضا</h1>
    <p class="lead">با ساخت حساب، ثبت‌نام‌های خود را پیگیری کنید، گواهی‌ها را ببینید و امتیاز باشگاه مشتریان بگیرید.</p>
    <p class="small muted">این صفحه در نسخهٔ اصلی سایت فعال است. اگر فرم را نمی‌بینید، سامانه در دسترس نیست یا از نسخهٔ پیش‌نمایش استاتیک استفاده می‌کنید.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
      <a class="btn btn--primary" href="../support/index.html">پشتیبانی و تیکت</a>
      <a class="btn btn--ghost" href="../contact.html">تماس با داما</a>
    </div>
  </div>
</div></section>
<script src="/panel/account.js" defer></script>'''
    page("account/index.html", "حساب کاربری | داما",
         "ورود و ثبت‌نام اعضای داما؛ پیگیری ثبت‌نام‌ها، گواهی‌ها و امتیاز باشگاه مشتریان.",
         body, "../", "")


def build_404():
    body = f'''<section class="page-hero">
  <div class="container">
    <span class="eyebrow">۴۰۴</span>
    <h1>این صفحه پیدا نشد</h1>
    <p class="lead">نشانی واردشده وجود ندارد یا جابه‌جا شده است. از مسیرهای زیر ادامه بدهید.</p>
  </div>
</section>
<section class="section"><div class="container">
  <div class="grid grid-3">
    <a class="card card--link" href="index.html"><h3>صفحهٔ اصلی</h3><p>معرفی گروه داما و زیست‌بوم‌ها.</p><span class="link-arrow">بازگشت به خانه</span></a>
    <a class="card card--link" href="news/index.html"><h3>اخبار</h3><p>تازه‌ترین خبرها و فراخوان‌ها.</p><span class="link-arrow">مشاهدهٔ اخبار</span></a>
    <a class="card card--link" href="contact.html"><h3>تماس با ما</h3><p>مسیرهای همکاری و پشتیبانی.</p><span class="link-arrow">تماس</span></a>
  </div>
</div></section>'''
    page("404.html", "صفحه پیدا نشد | DAMA GROUP",
         "نشانی موردنظر در سایت داما پیدا نشد.", body, "", "", robots="1")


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




# ---------------------------------------------------------------- اخبار
def build_news():
    chips = "".join(f'<a class="chip" href="index.html?ecosystem={e["slug"]}">{esc(e["fa"])}</a>' for e in ECOSYSTEMS)
    body = f'''<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span aria-current="page">اخبار</span></nav>
    <span class="eyebrow">NEWS · DAMA GROUP</span>
    <h1>اخبار و رویدادهای داما</h1>
    <p class="lead">تازه‌ترین خبرها، فراخوان‌ها و گزارش‌های گروه داما؛ هر زیست‌بوم، اخبار مرتبط خودش را در صفحهٔ اختصاصی دارد.</p>
  </div>
</section>
<section class="section section--tight">
  <div class="container">
    <div class="filters" data-news-filters aria-label="فیلتر زیست‌بوم">
      <a class="chip" href="index.html" data-news-all>همه</a>{chips}
    </div>
    <div class="news-grid" data-news-list><p class="muted small">در حال بارگذاری اخبار…</p></div>
    <p class="empty-state" data-news-empty hidden>هنوز خبر منتشرشده‌ای در این بخش وجود ندارد.</p>
    <p class="form-note">اخبار از بانک مرکزی محتوا خوانده می‌شوند؛ این صفحه نسخهٔ پیش‌نمایش است و پس از اتصال سامانه، محتوای واقعی نمایش داده می‌شود.</p>
  </div>
</section>'''
    page("news/index.html", "اخبار داما | DAMA GROUP",
         "تازه‌ترین اخبار، فراخوان‌ها و گزارش‌های گروه داما و زیست‌بوم‌های آن.",
         body, "../", "news")

    article = '''<section class="section" style="padding-top:40px">
  <div class="container" style="max-width:900px">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <a href="index.html">اخبار</a> ← <span data-news-crumb>خبر</span></nav>
    <article data-news-article><p class="muted">در حال بارگذاری خبر…</p></article>
    <p class="form-note"><a class="link-arrow" href="index.html">بازگشت به اخبار</a></p>
  </div>
</section>'''
    page("news/article.html", "خبر | DAMA GROUP",
         "متن خبر منتشرشدهٔ گروه داما.", article, "../", "news", robots="noindex, nofollow")



# ---------------------------------------------------------------- پشتیبانی و استعلام گواهی
def build_support():
    support = '''<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span aria-current="page">پشتیبانی</span></nav>
    <span class="eyebrow">SUPPORT</span>
    <h1>پشتیبانی و ثبت تیکت</h1>
    <p class="lead">پرسش، مشکل یا پیشنهاد خود را ثبت کنید؛ تیم پشتیبانی داما در اولین فرصت پاسخ می‌دهد. برای پیگیری، کد تیکت را نگه دارید.</p>
  </div>
</section>
<section class="section"><div class="container">
  <form class="form-shell" id="ticket-form" style="max-width:820px">
    <div class="form-grid">
      <div class="field"><label for="t-name">نام و نام خانوادگی *</label><input id="t-name" name="name" required autocomplete="name"></div>
      <div class="field"><label for="t-phone">شمارهٔ موبایل *</label><input id="t-phone" name="phone" type="tel" required dir="ltr" inputmode="numeric" placeholder="09xxxxxxxxx" autocomplete="tel"></div>
      <div class="field"><label for="t-email">ایمیل (اختیاری)</label><input id="t-email" name="email" type="email" dir="ltr"></div>
      <div class="field"><label for="t-cat">دسته *</label><select id="t-cat" name="category" required><option value="عمومی">عمومی</option><option value="فنی">فنی</option><option value="رویداد">رویداد</option><option value="پرداخت">پرداخت</option><option value="همکاری">همکاری</option></select></div>
      <div class="field"><label for="t-pri">اولویت *</label><select id="t-pri" name="priority" required><option value="normal">عادی</option><option value="low">کم</option><option value="high">زیاد</option><option value="urgent">فوری</option></select></div>
      <div class="field field--full"><label for="t-sub">موضوع *</label><input id="t-sub" name="subject" required></div>
      <div class="field field--full"><label for="t-body">متن پیام *</label><textarea id="t-body" name="body" rows="5" required></textarea></div>
    </div>
    <div class="checks" style="margin-top:16px"><label class="check"><input type="checkbox" name="consent" required><span>رضایت می‌دهم اطلاعات من مطابق <a href="../legal/privacy.html">سیاست حریم خصوصی</a> برای پاسخ به این تیکت پردازش شود. *</span></label></div>
    <div style="margin-top:18px"><button class="btn btn--primary btn--block" type="submit">ثبت تیکت</button></div>
    <p class="error" data-ticket-error role="alert"></p>
    <p class="form-note">اطلاعات حساس، رمز و اطلاعات کارت بانکی را ارسال نکنید.</p>
  </form>
  <div class="form-shell success-panel" data-ticket-success role="status" aria-live="polite">
    <strong>تیکت ثبت شد</strong>
    <p>کد پیگیری تیکت شما: <span class="tracking" data-ticket-code>—</span></p>
    <p class="small muted">این کد را برای پیگیری نزد خود نگه دارید.</p>
  </div>
  <p class="form-note center" style="max-width:640px;margin:18px auto 0">نسخهٔ پیش‌نمایش استاتیک: ثبت تیکت فقط پس از اتصال سامانه فعال می‌شود.</p>
</div></section>
<script src="../assets/js/support.js" defer></script>'''
    page("support/index.html", "پشتیبانی و ثبت تیکت | DAMA GROUP",
         "ثبت تیکت پشتیبانی گروه داما برای پرسش‌های فنی، رویداد، پرداخت و همکاری.",
         support, "../", "")

    verify = '''<section class="page-hero page-hero--compact">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span aria-current="page">استعلام گواهی</span></nav>
    <span class="eyebrow">CERTIFICATE VERIFY</span>
    <h1>استعلام اصالت گواهی</h1>
    <p class="lead">کد استعلام روی گواهی را وارد کنید تا وضعیت اعتبار آن مشخص شود.</p>
  </div>
</section>
<section class="section"><div class="container">
  <form class="form-shell" id="verify-form" style="max-width:640px">
    <div class="field"><label for="v-code">کد استعلام گواهی *</label><input id="v-code" name="code" required dir="ltr" placeholder="XXXXXXXXXXXX"></div>
    <div style="margin-top:16px"><button class="btn btn--primary btn--block" type="submit">استعلام</button></div>
    <p class="error" data-verify-error role="alert"></p>
  </form>
  <div class="form-shell" data-verify-result role="status" aria-live="polite" hidden style="max-width:640px"></div>
  <p class="form-note">گواهی‌های داماپ صرفاً دارای اعتبار اعلام‌شده در مشخصات دوره هستند و معادل مدارک رسمی دانشگاهی یا حرفه‌ای نیستند.</p>
</div></section>
<script src="../assets/js/verify.js" defer></script>'''
    page("verify/index.html", "استعلام گواهی | DAMA GROUP",
         "استعلام اصالت گواهی‌های صادرشده توسط داماپ با کد استعلام.",
         verify, "../", "")



def build_shop():
    body = f'''<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span aria-current="page">فروشگاه</span></nav>
    <span class="eyebrow">DAMA SHOP</span>
    <h1>فروشگاه داما</h1>
    <p class="lead">محصولات و بسته‌های مرتبط با جهان داستانی و کارگاه‌های داما. سبد خرید در مرورگر شما نگه داشته می‌شود و سفارش در سامانه ثبت می‌شود.</p>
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
      <button class="btn btn--primary btn--block" type="submit">ثبت سفارش</button>
      <p class="error" data-order-error role="alert"></p>
    </form>
    <div class="form-shell" data-order-ok hidden role="status" aria-live="polite"></div>
    <p class="small muted">پرداخت آنلاین فروشگاه پس از اتصال درگاه فعال می‌شود؛ سفارش فعلاً در وضعیت «در انتظار پرداخت» ثبت می‌شود.</p>
  </aside>
</div></section>
<script src="../assets/js/shop.js" defer></script>'''
    page("shop/index.html", "فروشگاه داما | DAMA GROUP",
         "محصولات و بسته‌های داما شاپ؛ سبد خرید و ثبت سفارش.", body, "../", "shop")


def build_calls():
    body = f'''<section class="page-hero">
  <div class="container">
    <nav class="crumbs"><a href="../index.html">خانه</a> ← <span aria-current="page">فراخوان‌ها</span></nav>
    <span class="eyebrow">OPEN CALLS</span>
    <h1>فراخوان‌های داما</h1>
    <p class="lead">فراخوان‌های تولید، ایده و استعداد. اثر خود را ثبت کنید و کد پیگیری بگیرید؛ داوری در پنل مدیریت انجام می‌شود.</p>
  </div>
</section>
<section class="section"><div class="container">
  <div class="grid grid-3" data-calls><p class="muted small">در حال بارگذاری فراخوان‌ها…</p></div>
  <h2 style="margin-top:34px" data-submission-title>ارسال اثر</h2>
  <form class="form-shell" data-submission-form hidden style="max-width:680px">
    <input type="hidden" name="call">
    <div class="field"><label>نام و نام خانوادگی *</label><input name="name" required></div>
    <div class="field"><label>موبایل *</label><input name="phone" required dir="ltr" inputmode="numeric" placeholder="09xxxxxxxxx"></div>
    <div class="field"><label>ایمیل</label><input name="email" type="email" dir="ltr"></div>
    <div class="field"><label>عنوان اثر *</label><input name="art_title" required></div>
    <div class="field"><label>توضیح اثر *</label><textarea name="description" rows="4" required></textarea></div>
    <div class="field"><label>نشانی فایل یا نمونهٔ اثر</label><input name="file_url" dir="ltr" placeholder="https://…"></div>
    <button class="btn btn--primary" type="submit">ارسال اثر</button>
    <p class="error" data-sub-error role="alert"></p>
  </form>
  <div class="form-shell" data-sub-ok hidden role="status" aria-live="polite" style="max-width:680px"></div>
</div></section>
<script src="../assets/js/calls.js" defer></script>'''
    page("calls/index.html", "فراخوان‌های داما | DAMA GROUP",
         "فراخوان‌های باز داما و ارسال اثر با کد پیگیری.", body, "../", "calls")



def sync_csp_hash():
    """هش اسکریپت درون‌خطی تم را با مقدار واقعی هم‌گام می‌کند.

    اگر اسکریپت تم تغییر کند و هش _headers به‌روز نشود، مرورگر آن را مسدود می‌کند
    و حالت تیرهٔ ذخیره‌شده اعمال نمی‌شود.
    """
    import base64
    import hashlib
    import re as _re

    body = THEME_INIT.replace("<script>", "", 1)
    body = body[: body.rfind("</script>")]
    digest = base64.b64encode(hashlib.sha256(body.encode("utf-8")).digest()).decode()
    new_hash = f"sha256-{digest}"

    headers = ROOT / "_headers"
    if not headers.exists():
        return None
    text = headers.read_text(encoding="utf-8")
    updated, count = _re.subn(r"(script-src 'self') 'sha256-[A-Za-z0-9+/=]+'", rf"\1 '{new_hash}'", text, count=1)
    if count == 0:
        return None
    if updated != text:
        headers.write_text(updated, encoding="utf-8")
    return new_hash


def main():
    import os
    if os.environ.get("LEGACY_DAMA_BUILD") != "1":
        raise SystemExit(
            "این سازنده متعلق به نسخهٔ پیشین (داما) است و دیگر خروجی پیش‌فرض نیست.\n"
            "سایت فعال با «python3 tools/hivanu/build.py» ساخته می‌شود.\n"
            "برای بازسازی آرشیوی داما: LEGACY_DAMA_BUILD=1 python3 tools/build_site.py"
        )
    build_home()
    build_about()
    build_ecosystems()
    build_contact()
    for key in FORM_TYPES:
        build_form(key)
    build_presentation()
    build_404()
    build_account()
    build_faq()
    build_news()
    build_shop()
    build_calls()
    build_support()
    build_legal()
    build_up()
    build_assessment(page, up_page, esc, media_panel, ECOSYSTEMS)
    build_admin(page, esc)
    sync_csp_hash()
    print("ساخته شد:", len(list(ROOT.rglob('*.html'))), "صفحه")


if __name__ == "__main__":
    main()
