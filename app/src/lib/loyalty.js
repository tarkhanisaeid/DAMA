// باشگاه مشتریان — امتیاز، سطح و مزایا.
// همهٔ قواعد قطعی و قابل آزمون‌اند؛ امتیاز فقط از رویدادهای ثبت‌شده در دفتر امتیاز محاسبه می‌شود.

export const TIERS = [
  { key: "bronze", fa: "برنزی", min: 0, perks: ["دسترسی به آرشیو خبرنامه", "گواهی دیجیتال رویدادها"] },
  { key: "silver", fa: "نقره‌ای", min: 300, perks: ["تخفیف ۵٪ رویدادها", "اولویت در فهرست انتظار"] },
  { key: "gold", fa: "طلایی", min: 900, perks: ["تخفیف ۱۰٪ رویدادها", "دعوت به رویدادهای ویژه"] },
  { key: "platinum", fa: "پلاتینیوم", min: 2000, perks: ["تخفیف ۱۵٪", "منتورینگ اختصاصی", "دسترسی زودهنگام به فراخوان‌ها"] },
];

export const POINT_RULES = {
  registration_confirmed: 100,
  event_attended: 200,
  purchase: 1, // به ازای هر ۱۰٬۰۰۰ ریال
  referral: 150,
  profile_complete: 50,
  manual: 0,
};

export function tierFor(points) {
  const p = Math.max(0, Number(points) || 0);
  let tier = TIERS[0];
  for (const t of TIERS) if (p >= t.min) tier = t;
  const next = TIERS.find((t) => t.min > p) || null;
  return {
    ...tier,
    points: p,
    next: next ? { key: next.key, fa: next.fa, min: next.min, remaining: next.min - p } : null,
  };
}

/** امتیاز خرید: هر ۱۰٬۰۰۰ ریال یک امتیاز. */
export function purchasePoints(amountRial) {
  return Math.max(0, Math.floor((Number(amountRial) || 0) / 10000));
}

/** جمع امتیازها با تفکیک منبع. */
export function summarizePoints(rows) {
  let total = 0;
  const byReason = {};
  for (const row of rows || []) {
    const n = Number(row.points) || 0;
    total += n;
    byReason[row.reason] = (byReason[row.reason] || 0) + n;
  }
  return { total, byReason, tier: tierFor(total) };
}
