// پردازش متن فارسی — بدون هیچ وابستگی و بدون فراخوانی مدل بیرونی.
// همهٔ توابع قطعی‌اند تا نتیجه قابل آزمون و قابل توضیح باشد.

const STOPWORDS = new Set([
  "و", "در", "به", "از", "که", "این", "آن", "را", "با", "برای", "است", "هست", "بود", "شد", "می", "شود",
  "های", "ها", "یک", "تا", "هم", "یا", "بر", "اما", "اگر", "چه", "چی", "کدام", "چگونه", "آیا", "من", "ما",
  "شما", "او", "آنها", "خود", "خیلی", "بسیار", "همه", "هر", "نه", "بله", "دیگر", "باید", "می‌شود", "کرد",
  "کنم", "کنید", "کردم", "دارد", "دارم", "داشته", "باشد", "باشم", "شدن", "کردن", "درباره", "مورد", "طور",
  "میخوام", "میخواهم", "میخواستم", "بگیرم", "بدهم", "بدم", "ببینم", "میشه", "می‌شه", "هستش", "کجا", "چیه", "چطوره",
]);

const RX_DIACRITICS = /[ً-ٰٟـ]/g;
const RX_NON_WORD = /[^\p{L}\p{N}\s]/gu;

/** یکسان‌سازی فارسی/عربی: ی و ک، حذف اعراب و نیم‌فاصله، حذف نشانه‌ها. */
export function normalizeFa(value) {
  return String(value ?? "")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/[أإآ]/g, "ا")
    .replace(RX_DIACRITICS, "")
    .replace(/‌/g, " ")
    .replace(RX_NON_WORD, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** توکن‌های معنادار متن (بدون ایست‌واژه و تک‌حرفی). */
export function tokens(value) {
  return normalizeFa(value)
    .split(" ")
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/** رشتهٔ یکتا از توکن‌ها برای مقایسهٔ سریع. */
export function tokenSet(value) {
  return new Set(tokens(value));
}

/* ─────────────────────────── جست‌وجوی FAQ ─────────────────────────── */

/**
 * امتیاز تطابق پرسش کاربر با یک پرسش متداول (۰ تا ۱).
 * تطابق با پرسش/کلیدواژه‌ها دو برابر وزن دارد.
 */
export function scoreFaq(query, item) {
  const q = tokenSet(query);
  if (!q.size) return 0;
  const question = tokenSet(item.question || "");
  const keywords = tokenSet(item.keywords || "");
  const answer = tokenSet(item.answer || "");
  let hit = 0;
  for (const token of q) {
    if (question.has(token)) hit += 3;
    else if (keywords.has(token)) hit += 2;
    else if (answer.has(token)) hit += 1;
  }
  return hit / (q.size * 3);
}

/**
 * وزن واژه بر اساس کمیابی: واژه‌ای که در پرسش‌های زیادی تکرار شده
 * ارزش کمتری دارد تا «داما» باعث تطابق نادرست نشود.
 */
function idfWeights(queryTokens, items) {
  const n = Math.max(1, items.length);
  const df = {};
  for (const t of queryTokens) df[t] = 0;
  for (const item of items) {
    const doc = tokenSet(`${item.question || ""} ${item.keywords || ""} ${item.answer || ""}`);
    for (const t of queryTokens) if (doc.has(t)) df[t] += 1;
  }
  const out = {};
  for (const t of queryTokens) out[t] = Math.log(1 + n / Math.max(1, df[t]));
  return out;
}

/** رتبه‌بندی پرسش‌ها با وزن کمیابی و وزن بیشتر برای تطابق پرسش. */
export function rankFaq(query, items) {
  const q = [...tokenSet(query)];
  if (!q.length) return [];
  const w = idfWeights(q, items);
  return (items || [])
    .map((item) => {
      const question = tokenSet(item.question || "");
      const keywords = tokenSet(item.keywords || "");
      const answer = tokenSet(item.answer || "");
      let got = 0, total = 0;
      for (const t of q) {
        const weight = w[t] || 0;
        total += weight;
        if (question.has(t) || keywords.has(t)) got += weight;
        else if (answer.has(t)) got += weight * 0.35;
      }
      return { item, score: total ? got / total : 0 };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score ||
      String(a.item.question || "").length - String(b.item.question || "").length);
}

/**
 * بهترین پاسخ از بانک پرسش‌های تأییدشده.
 * اگر امتیاز کمتر از آستانه باشد، پاسخ ساخته نمی‌شود و مسیر ارجاع به تیکت برمی‌گردد.
 */
export function answerFaq(query, items, { minScore = 0.34, limit = 3 } = {}) {
  const scored = rankFaq(query, items);

  if (!scored.length || scored[0].score < minScore) {
    return {
      matched: false,
      answer: null,
      score: scored[0]?.score || 0,
      suggestions: scored.slice(0, limit).map((x) => x.item),
    };
  }
  return {
    matched: true,
    answer: scored[0].item,
    score: scored[0].score,
    suggestions: scored.slice(1, limit).map((x) => x.item),
  };
}

/* ─────────────────────────── تحلیل بازخورد ─────────────────────────── */

const POSITIVE = ["خوب", "عالی", "راضی", "مفید", "ارزش", "تشکر", "ممنون", "دوست", "پیشنهاد", "کیفیت", "لذت", "بهترین", "کامل", "روان"];
const NEGATIVE = ["بد", "ضعیف", "ناراضی", "مشکل", "خطا", "کند", "گران", "ناقص", "ناراحت", "انتظار", "دیر", "شلوغ", "سردرگم", "نامشخص", "قطع"];

const THEMES = {
  "ثبت‌نام و پرداخت": ["ثبت نام", "ثبت‌نام", "پرداخت", "درگاه", "فاکتور", "هزینه", "مبلغ", "بازگشت وجه", "لغو"],
  "پشتیبانی و پاسخ‌گویی": ["پشتیبانی", "پاسخ", "تیکت", "تماس", "پیگیری", "انتظار"],
  "محتوا و آموزش": ["محتوا", "آموزش", "مدرس", "دوره", "کارگاه", "ورکشاپ", "تمرین", "سرفصل"],
  "کیفیت و امکانات": ["کیفیت", "امکانات", "تجهیزات", "فضا", "صدا", "تصویر", "اینترنت"],
  "زمان‌بندی و برگزاری": ["زمان", "ساعت", "تاریخ", "تعطیل", "دیر", "لغو", "برنامه"],
  "قیمت و ارزش": ["قیمت", "گران", "ارزان", "تخفیف", "ارزش", "هزینه"],
};

/** قطبیت ساده بر پایهٔ واژگان — برای گزارش روند، نه داوری دقیق. */
export function sentiment(value) {
  const text = normalizeFa(value);
  let score = 0;
  for (const w of POSITIVE) if (text.includes(w)) score += 1;
  for (const w of NEGATIVE) if (text.includes(w)) score -= 1;
  const label = score > 0 ? "مثبت" : score < 0 ? "منفی" : "خنثی";
  return { score, label };
}

/** برچسب موضوعی متن بر اساس واژگان هر حوزه. */
export function themes(value) {
  const text = normalizeFa(value);
  const out = [];
  for (const [name, words] of Object.entries(THEMES)) {
    if (words.some((w) => text.includes(normalizeFa(w)))) out.push(name);
  }
  return out;
}

/**
 * تحلیل مجموعه‌ای از بازخوردها.
 * items: [{ id, body, at, source }]
 */
export function analyzeFeedback(items) {
  const rows = (items || []).filter((x) => String(x.body || "").trim());
  const counts = { "مثبت": 0, "خنثی": 0, "منفی": 0 };
  const themeCount = {};
  const scored = [];
  for (const row of rows) {
    const s = sentiment(row.body);
    counts[s.label] += 1;
    for (const t of themes(row.body)) themeCount[t] = (themeCount[t] || 0) + 1;
    scored.push({ id: row.id, at: row.at || null, source: row.source || "", label: s.label, score: s.score, themes: themes(row.body), excerpt: String(row.body).slice(0, 160) });
  }
  const topThemes = Object.entries(themeCount).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
  const negatives = scored.filter((x) => x.label === "منفی").sort((a, b) => a.score - b.score).slice(0, 5);
  return {
    total: rows.length,
    sentiment: counts,
    positive_rate: rows.length ? Math.round((counts["مثبت"] / rows.length) * 100) : 0,
    negative_rate: rows.length ? Math.round((counts["منفی"] / rows.length) * 100) : 0,
    themes: topThemes,
    priorities: negatives,
    rows: scored,
  };
}

/* ─────────────────────────── دستیار پیش‌نویس ─────────────────────────── */

const TONES = {
  خبری: { lead: "در ادامهٔ مسیر توسعهٔ زیست‌بوم‌های داما", verb: "اعلام شد" },
  آموزشی: { lead: "برای همراهی با مسیر یادگیری داما", verb: "معرفی شد" },
  رویدادی: { lead: "در تقویم رویدادهای داما", verb: "برگزار می‌شود" },
};

/**
 * ساخت پیش‌نویس ساختاریافته از نکات ورودی — بدون تولید ادعای جدید.
 * خروجی همیشه پیش‌نویس است و انتشار با انسان.
 */
export function draftNews({ title, points, ecosystem, tone = "خبری", audience = "" } = {}) {
  const cleanTitle = String(title || "").trim();
  const list = (Array.isArray(points) ? points : String(points || "").split(/\n+/))
    .map((p) => String(p).trim().replace(/^[-•*]\s*/, ""))
    .filter(Boolean)
    .slice(0, 8);
  const t = TONES[tone] || TONES["خبری"];
  const eco = String(ecosystem || "").trim();
  const summary = list[0] || cleanTitle;
  const intro = [eco ? `${t.lead} ${eco}،` : `${t.lead}،`, cleanTitle ? `«${cleanTitle}» ${t.verb}.` : ""].join(" ").trim();
  const body = [
    intro,
    ...list.map((p) => `• ${p}`),
    audience ? `این خبر برای ${audience} اهمیت دارد.` : "",
  ].filter(Boolean).join("\n\n");

  return {
    title: cleanTitle,
    summary: summary.slice(0, 180),
    body,
    seo_title: cleanTitle ? `${cleanTitle} | داما` : "",
    seo_desc: summary.slice(0, 155),
    tags: [eco, tone].filter(Boolean),
    word_count: body.split(/\s+/).filter(Boolean).length,
    note: "پیش‌نویس خودکار از نکات ورودی؛ پیش از انتشار بازبینی انسانی لازم است.",
  };
}

/* ─────────────────────────── پیش‌بینی ظرفیت ─────────────────────────── */

/**
 * پیش‌بینی تقاضای رویداد بعدی از تاریخ ثبت‌نام‌ها.
 * counts: تعداد ثبت‌نام در بازه‌های مساوی (قدیمی به جدید)
 */
export function forecastCapacity(counts, capacity) {
  const series = (counts || []).map((n) => Math.max(0, Number(n) || 0));
  if (!series.length) return { method: "none", projected: 0, confidence: "کم", trend: "نامشخص" };
  const window = series.slice(-3);
  const avg = window.reduce((a, b) => a + b, 0) / window.length;
  const first = window[0];
  const last = window[window.length - 1];
  const slope = window.length > 1 ? (last - first) / (window.length - 1) : 0;
  const projected = Math.max(0, Math.round(avg + slope));
  const cap = Math.max(0, Number(capacity) || 0);
  const fill = cap ? Math.min(100, Math.round((projected / cap) * 100)) : 0;
  return {
    method: "میانگین متحرک سه بازه",
    projected,
    capacity: cap,
    fill_rate: fill,
    trend: slope > 0.5 ? "صعودی" : slope < -0.5 ? "نزولی" : "ثابت",
    confidence: series.length >= 3 ? "متوسط" : "کم",
    recommend_waitlist: cap > 0 && projected >= cap * 0.9,
  };
}

/** زمان اجرای مرحلهٔ بعدی یک توالی. */
export function sequenceDueAt(enrolledAt, delayHours) {
  const base = new Date(enrolledAt).getTime();
  if (!Number.isFinite(base)) return null;
  return new Date(base + Math.max(0, Number(delayHours) || 0) * 3600e3).toISOString();
}

/** جای‌گذاری متغیرهای ساده در متن پیام. */
export function renderTemplate(text, vars = {}) {
  return String(text ?? "").replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_, key) => {
    const v = vars[key];
    return v === undefined || v === null ? "" : String(v);
  });
}

/** بررسی اینکه متن توالی متغیر ناشناخته نداشته باشد. */
export function templateVars(text) {
  const out = new Set();
  const rx = /\{\{\s*([a-z_]+)\s*\}\}/gi;
  let m;
  while ((m = rx.exec(String(text || "")))) out.add(m[1].toLowerCase());
  return [...out];
}
