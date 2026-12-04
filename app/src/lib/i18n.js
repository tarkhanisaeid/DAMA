// چندزبانه — فهرست زبان‌ها، رشته‌های رابط و ترجمهٔ محتوا.
// فارسی زبان پایه است؛ هر زبان دیگر باید ترجمهٔ تأییدشده داشته باشد، وگرنه متن پایه نمایش داده می‌شود.

export const LOCALES = {
  fa: { key: "fa", fa: "فارسی", en: "Persian", native: "فارسی", dir: "rtl", short: "FA" },
  en: { key: "en", fa: "انگلیسی", en: "English", native: "English", dir: "ltr", short: "EN" },
  ar: { key: "ar", fa: "عربی", en: "Arabic", native: "العربية", dir: "rtl", short: "AR" },
};

export const LOCALE_KEYS = Object.keys(LOCALES);
export const DEFAULT_LOCALE = "fa";

export function normalizeLocale(v) {
  const key = String(v || "").trim().toLowerCase().slice(0, 2);
  return LOCALES[key] ? key : DEFAULT_LOCALE;
}

export function dirOf(locale) {
  return LOCALES[normalizeLocale(locale)].dir;
}

/* رشته‌های رابط عمومی */
const PUBLIC = {
  fa: {
    nav_home: "خانه", nav_about: "دربارهٔ داما", nav_news: "اخبار", nav_ecosystems: "زیست‌بوم‌ها",
    nav_contact: "تماس با ما", nav_shop: "فروشگاه", nav_calls: "فراخوان‌ها",
    chat_title: "پاسخ‌گوی داما", chat_placeholder: "پرسش خود را بنویسید…", chat_send: "بفرست",
    chat_escalate: "ثبت تیکت پشتیبانی", chat_fallback: "پاسخ مطمئنی برای این پرسش در بانک پاسخ‌های تأییدشده پیدا نشد. می‌توانید تیکت ثبت کنید تا کارشناس پاسخ دهد.",
    chat_note: "پاسخ‌ها فقط از پرسش‌های تأییدشدهٔ داما است.",
    shop_title: "فروشگاه داما", shop_add: "افزودن به سبد", shop_cart: "سبد خرید", shop_empty: "سبد خالی است.",
    shop_checkout: "ثبت سفارش", shop_total: "جمع", shop_order_ok: "سفارش ثبت شد.",
    calls_title: "فراخوان‌ها", calls_deadline: "مهلت ارسال", calls_submit: "ارسال اثر", calls_closed: "بسته",
  },
  en: {
    nav_home: "Home", nav_about: "About DAMA", nav_news: "News", nav_ecosystems: "Ecosystems",
    nav_contact: "Contact", nav_shop: "Shop", nav_calls: "Open Calls",
    chat_title: "DAMA Answers", chat_placeholder: "Type your question…", chat_send: "Send",
    chat_escalate: "Open a support ticket", chat_fallback: "No confident answer was found in the approved answer bank. You can open a support ticket.",
    chat_note: "Answers come only from DAMA's approved questions.",
    shop_title: "DAMA Shop", shop_add: "Add to cart", shop_cart: "Cart", shop_empty: "Your cart is empty.",
    shop_checkout: "Place order", shop_total: "Total", shop_order_ok: "Order placed.",
    calls_title: "Open Calls", calls_deadline: "Deadline", calls_submit: "Submit work", calls_closed: "Closed",
  },
  ar: {
    nav_home: "الرئيسية", nav_about: "عن داما", nav_news: "الأخبار", nav_ecosystems: "المنظومات",
    nav_contact: "اتصل بنا", nav_shop: "المتجر", nav_calls: "الدعوات",
    chat_title: "مساعد داما", chat_placeholder: "اكتب سؤالك…", chat_send: "إرسال",
    chat_escalate: "فتح تذكرة دعم", chat_fallback: "لم يتم العثور على إجابة موثوقة في بنك الإجابات المعتمدة. يمكنك فتح تذكرة دعم.",
    chat_note: "الإجابات مأخوذة فقط من أسئلة داما المعتمدة.",
    shop_title: "متجر داما", shop_add: "أضف إلى السلة", shop_cart: "السلة", shop_empty: "السلة فارغة.",
    shop_checkout: "تأكيد الطلب", shop_total: "المجموع", shop_order_ok: "تم تسجيل الطلب.",
    calls_title: "الدعوات المفتوحة", calls_deadline: "آخر موعد", calls_submit: "إرسال العمل", calls_closed: "مغلق",
  },
};

export function t(locale, key) {
  const l = normalizeLocale(locale);
  return PUBLIC[l]?.[key] ?? PUBLIC[DEFAULT_LOCALE][key] ?? key;
}

/** همهٔ رشته‌های یک زبان (برای ارسال به کلاینت). */
export function stringsOf(locale) {
  return { ...PUBLIC[DEFAULT_LOCALE], ...(PUBLIC[normalizeLocale(locale)] || {}) };
}

/* عنوان برگه‌های پنل */
const PANEL = {
  fa: {
    dashboard: "داشبورد", users: "کاربران و نقش‌ها", events: "رویدادها", registrations: "ثبت‌نام‌ها",
    news: "اخبار", crm: "مخاطبان و CRM", campaigns: "کمپین‌ها", tickets: "تیکت‌های پشتیبانی",
    certificates: "گواهی‌ها", automation: "اتوماسیون پیام", loyalty: "باشگاه مشتریان",
    assistant: "دستیار محتوا", analysis: "تحلیل بازخورد", reports: "گزارش‌های زمان‌بندی‌شده",
    shop: "فروشگاه و سفارش‌ها", calls: "فراخوان و داوری", orgs: "نمایندگان سازمان",
    brands: "برندها و زبان", settings: "تنظیمات مدیر کل", faq: "پرسش‌های متداول",
    legal: "اسناد حقوقی", audit: "لاگ تغییرات",
  },
  en: {
    dashboard: "Dashboard", users: "Users & Roles", events: "Events", registrations: "Registrations",
    news: "News", crm: "Contacts & CRM", campaigns: "Campaigns", tickets: "Support Tickets",
    certificates: "Certificates", automation: "Message Automation", loyalty: "Loyalty Club",
    assistant: "Content Assistant", analysis: "Feedback Analysis", reports: "Scheduled Reports",
    shop: "Shop & Orders", calls: "Calls & Judging", orgs: "Organization Reps",
    brands: "Brands & Languages", settings: "Super Admin Settings", faq: "FAQ",
    legal: "Legal Documents", audit: "Audit Log",
  },
  ar: {
    dashboard: "لوحة التحكم", users: "المستخدمون والأدوار", events: "الفعاليات", registrations: "التسجيلات",
    news: "الأخبار", crm: "جهات الاتصال", campaigns: "الحملات", tickets: "تذاكر الدعم",
    certificates: "الشهادات", automation: "أتمتة الرسائل", loyalty: "نادي العملاء",
    assistant: "مساعد المحتوى", analysis: "تحليل الملاحظات", reports: "التقارير المجدولة",
    shop: "المتجر والطلبات", calls: "الدعوات والتحكيم", orgs: "ممثلو المؤسسات",
    brands: "العلامات واللغات", settings: "إعدادات المدير", faq: "الأسئلة الشائعة",
    legal: "المستندات القانونية", audit: "سجل التغييرات",
  },
};

export function panelTitle(locale, key) {
  const l = normalizeLocale(locale);
  return PANEL[l]?.[key] ?? PANEL[DEFAULT_LOCALE][key] ?? key;
}

export function panelTitles(locale) {
  const l = normalizeLocale(locale);
  return { ...PANEL[DEFAULT_LOCALE], ...(PANEL[l] || {}) };
}

/* ترجمهٔ محتوا */

/**
 * اعمال ترجمه روی یک رکورد.
 * translations: [{ entity, entity_id, locale, field, value }]
 * اگر ترجمهٔ یک فیلد خالی باشد، متن پایه می‌ماند.
 */
export function withTranslation(row, translations, locale, fields) {
  const l = normalizeLocale(locale);
  if (l === DEFAULT_LOCALE || !row) return { ...row, locale: l, translated: false };
  const out = { ...row, locale: l, translated: false };
  for (const tr of translations || []) {
    if (tr.locale !== l) continue;
    if (!fields.includes(tr.field)) continue;
    if (String(tr.value || "").trim()) {
      out[tr.field] = tr.value;
      out.translated = true;
    }
  }
  return out;
}

/** فیلدهایی که ترجمه می‌شوند. */
export const TRANSLATABLE = {
  news: ["title", "summary", "body", "seo_title", "seo_desc"],
  product: ["title", "description"],
  call: ["title", "brief"],
};
