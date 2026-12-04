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
