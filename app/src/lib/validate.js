// اعتبارسنجی ورودی — همان قواعد کنسول، حالا سمت سرور.
const RX = {
  phone: /^09\d{9}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  slug: /^[a-z0-9][a-z0-9-]{1,60}$/,
  path: /^\/(?!\/)[A-Za-z0-9_؀-ۿ\-./]{1,140}$/,
  domain: /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i,
  url: /^https?:\/\/[^\s]+$/i,
};

/** ارقام فارسی/عربی را به لاتین برمی‌گرداند و فاصله‌ها را حذف می‌کند. */
export function normalizePhone(v) {
  return String(v ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[\s\-()]/g, "");
}

export const isPhone = (v) => RX.phone.test(normalizePhone(v));
export const isEmail = (v) => RX.email.test(String(v ?? "").trim());
export const isSlug = (v) => RX.slug.test(String(v ?? "").trim());
export const isPath = (v) => RX.path.test(String(v ?? "").trim());
export const isDomain = (v) => RX.domain.test(String(v ?? "").trim());
export const isUrl = (v) => RX.url.test(String(v ?? "").trim());

export function str(v, { min = 1, max = 500, label = "مقدار" } = {}) {
  const s = String(v ?? "").trim();
  if (s.length < min) throw Object.assign(new Error(`${label} الزامی است.`), { status: 400, code: "validation", field: label });
  if (s.length > max) throw Object.assign(new Error(`${label} بیش از حد طولانی است.`), { status: 400, code: "validation", field: label });
  return s;
}

export function oneOf(v, allowed, label = "مقدار") {
  if (!allowed.includes(v)) throw Object.assign(new Error(`${label} معتبر نیست.`), { status: 400, code: "validation", field: label });
  return v;
}

export function int(v, { min = 0, max = 1e9, label = "عدد" } = {}) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw Object.assign(new Error(`${label} باید عددی بین ${min} و ${max} باشد.`), { status: 400, code: "validation", field: label });
  }
  return n;
}

export function bool(v) {
  return v === true || v === 1 || v === "1" || v === "true";
}

/** مسیرهای حقوقی: بدون تکرار درون هر دامنه. */
export const SITE_LEGAL_KEYS = {
  dama: ["dama_privacy", "dama_terms"],
  up: ["up_privacy", "up_terms", "up_refund", "up_faq"],
};

export function legalPathConflicts(paths) {
  const out = [];
  for (const keys of Object.values(SITE_LEGAL_KEYS)) {
    const seen = {};
    for (const k of keys) {
      const p = String(paths?.[k] || "").trim().replace(/\/+$/, "");
      if (!p) continue;
      if (seen[p]) out.push([k, seen[p], p]);
      else seen[p] = k;
    }
  }
  return out;
}

export function validateLegalSettings(legal) {
  const errs = [];
  const paths = legal?.paths || {};
  const redirects = legal?.redirects || {};
  for (const keys of Object.values(SITE_LEGAL_KEYS)) {
    for (const k of keys) {
      const p = paths[k];
      const r = redirects[k];
      if (!p) { if (k !== "up_faq") errs.push([`legal.paths.${k}`, "مسیر الزامی است."]); continue; }
      if (!isPath(p)) errs.push([`legal.paths.${k}`, "مسیر باید با / شروع شود و فاصله نداشته باشد."]);
      if (r && !isPath(r)) errs.push([`legal.redirects.${k}`, "مسیر ریدایرکت نامعتبر است."]);
      if (r && r === p) errs.push([`legal.redirects.${k}`, "ریدایرکت به همان مسیر معنی ندارد."]);
    }
  }
  for (const [a, b, p] of legalPathConflicts(paths)) {
    errs.push([`legal.paths.${a}`, `مسیر ${p} با ${b} در همین دامنه تکراری است.`]);
  }
  return errs;
}

/* ---------- فاز ۲ ---------- */
export const ECOSYSTEM_SLUGS = ["lab", "studio", "see", "fund", "shop", "zi", "global", "up", "land"];

export const LEAD_STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
export const LIFECYCLES = ["lead", "member", "customer", "alumni", "partner", "churned"];
export const CAMPAIGN_CHANNELS = ["email", "sms", "newsletter", "onsite"];
export const TICKET_CATEGORIES = ["فنی", "رویداد", "پرداخت", "همکاری", "عمومی"];
export const TICKET_PRIORITIES = ["low", "normal", "high", "urgent"];
export const TICKET_STATUSES = ["open", "pending", "answered", "resolved", "closed"];

export function ecosystemsOf(v) {
  const arr = Array.isArray(v) ? v : [];
  const out = [];
  for (const x of arr) {
    const s = String(x || "").trim().toLowerCase();
    if (!s) continue;
    if (!ECOSYSTEM_SLUGS.includes(s)) {
      throw Object.assign(new Error(`زیست‌بوم «${s}» معتبر نیست.`), { status: 400, code: "validation", field: "ecosystems" });
    }
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

export function validateNews(b) {
  const errs = [];
  if (!isSlug(b.slug)) errs.push(["slug", "کد خبر باید لاتین، کوچک و با خط تیره باشد."]);
  if (!String(b.title || "").trim()) errs.push(["title", "عنوان الزامی است."]);
  const scope = String(b.scope || "dama");
  if (!["dama", "up"].includes(scope)) errs.push(["scope", "دامنهٔ خبر باید dama یا up باشد."]);
  if (String(b.summary || "").length > 400) errs.push(["summary", "خلاصه حداکثر ۴۰۰ نویسه است."]);
  if (String(b.body || "").length > 40000) errs.push(["body", "متن خبر بیش از حد طولانی است."]);
  const eco = b.ecosystems === undefined ? [] : (Array.isArray(b.ecosystems) ? b.ecosystems : [b.ecosystems]);
  for (const x of eco) {
    if (!ECOSYSTEM_SLUGS.includes(String(x).trim().toLowerCase())) errs.push(["ecosystems", `زیست‌بوم «${x}» معتبر نیست.`]);
  }
  if (b.status !== undefined && !["draft", "published", "archived"].includes(String(b.status))) {
    errs.push(["status", "وضعیت خبر معتبر نیست."]);
  }
  return errs;
}

export function validateContact(b) {
  const errs = [];
  if (!String(b.name || "").trim()) errs.push(["name", "نام الزامی است."]);
  if (!isPhone(b.phone)) errs.push(["phone", "شمارهٔ موبایل معتبر نیست."]);
  if (b.email && !isEmail(b.email)) errs.push(["email", "ایمیل معتبر نیست."]);
  if (b.lifecycle && !LIFECYCLES.includes(String(b.lifecycle))) errs.push(["lifecycle", "وضعیت چرخهٔ حیات معتبر نیست."]);
  return errs;
}

export function validateCampaign(b) {
  const errs = [];
  if (!String(b.name || "").trim()) errs.push(["name", "نام کمپین الزامی است."]);
  if (!CAMPAIGN_CHANNELS.includes(String(b.channel || "email"))) errs.push(["channel", "کانال کمپین معتبر نیست."]);
  if (!String(b.body || "").trim()) errs.push(["body", "متن پیام الزامی است."]);
  if (String(b.body || "").length > 20000) errs.push(["body", "متن پیام بیش از حد طولانی است."]);
  if (String(b.channel || "email") === "email" && !String(b.subject || "").trim()) {
    errs.push(["subject", "برای کمپین ایمیلی، موضوع الزامی است."]);
  }
  if (b.segment_lifecycle && !LIFECYCLES.includes(String(b.segment_lifecycle))) {
    errs.push(["segment_lifecycle", "بخش مخاطب معتبر نیست."]);
  }
  return errs;
}

export function validateTicket(b, { requireContact = false } = {}) {
  const errs = [];
  if (!String(b.subject || "").trim()) errs.push(["subject", "موضوع الزامی است."]);
  if (!String(b.body || "").trim()) errs.push(["body", "متن پیام الزامی است."]);
  if (String(b.body || "").length > 8000) errs.push(["body", "متن پیام بیش از حد طولانی است."]);
  if (b.category && !TICKET_CATEGORIES.includes(String(b.category))) errs.push(["category", "دستهٔ تیکت معتبر نیست."]);
  if (b.priority && !TICKET_PRIORITIES.includes(String(b.priority))) errs.push(["priority", "اولویت تیکت معتبر نیست."]);
  if (requireContact) {
    if (!String(b.name || "").trim()) errs.push(["name", "نام الزامی است."]);
    if (!isPhone(b.phone)) errs.push(["phone", "شمارهٔ موبایل معتبر نیست."]);
  }
  return errs;
}

export const RX_SERIAL = /^DAMA-CERT-\d{2}-\d{4}$/;

export function certificateSerial(year2, n) {
  return `DAMA-CERT-${String(year2).padStart(2, "0")}-${String(n % 10000).padStart(4, "0")}`;
}
