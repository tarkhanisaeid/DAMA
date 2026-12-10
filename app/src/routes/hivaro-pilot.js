// هیوارو — پایلوت و معیار مستقل.
// این ماژول فقط «دادهٔ آزمون» را نگه می‌دارد و رابطهٔ آماری را نشان می‌دهد.
// هیچ خروجی‌ای در آن ادعای اعتبارسنجی نمی‌کند؛ ادعا فقط با نمونهٔ بزرگ‌تر ممکن است.
import { ok, fail, readJson } from "../lib/http.js";
import { requireAuth, requireCsrf } from "../lib/auth.js";
import { guard } from "./api.js";
import { randomToken } from "../lib/crypto.js";

const now = () => new Date().toISOString();

/* ─────────────── پرسش‌نامهٔ معیار ───────────────
   نسخهٔ داخلی برای آزمون اولیه. ابزار استاندارد روان‌سنجی نیست،
   پس نتیجه فقط نشان می‌دهد «آیا سیگنالی هست یا نه»، نه اعتبار نهایی. */

export const CRITERION_INSTRUMENT = "internal-v1";
export const CRITERION_CONSTRUCT = "perseverance";

export const CRITERION_ITEMS = [
  { key: "q1", fa: "وقتی کاری سخت می‌شود، باز هم ادامه می‌دهم.", reverse: false },
  { key: "q2", fa: "اگر بار اول نشد، رهایش می‌کنم.", reverse: true },
  { key: "q3", fa: "حتی وقتی نتیجهٔ زودرس نمی‌بینم، تلاش می‌کنم.", reverse: false },
  { key: "q4", fa: "وقتی در مسئله‌ای گیر می‌کنم، دنبال راه دیگری می‌گردم.", reverse: false },
  { key: "q5", fa: "ناکامی زود از ادامه‌دادن منصرفم می‌کند.", reverse: true },
  { key: "q6", fa: "کارهای سخت را تا آخر می‌رسانم.", reverse: false },
];

/** نمرهٔ ۱ تا ۵ از پاسخ‌های ۱ تا ۵؛ موارد معکوس برعکس می‌شوند. */
export function criterionScore(answers) {
  const parts = [];
  for (const item of CRITERION_ITEMS) {
    const raw = Number(answers[item.key]);
    if (!Number.isFinite(raw) || raw < 1 || raw > 5) {
      const err = new Error(`پاسخ «${item.fa}» باید بین ۱ تا ۵ باشد.`);
      err.status = 400;
      err.code = "validation";
      throw err;
    }
    parts.push(item.reverse ? 6 - raw : raw);
  }
  return Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100) / 100;
}

/* ─────────────── آمار ─────────────── */

/** رتبه‌دهی با میانگین رتبه برای مقادیر تکراری. */
export function ranks(values) {
  const idx = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const out = new Array(values.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[idx[k][1]] = avg;
    i = j + 1;
  }
  return out;
}

export function pearson(x, y) {
  const n = x.length;
  if (n < 3 || n !== y.length) return null;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx, dy = y[i] - my;
    sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

export function spearman(x, y) {
  if (x.length !== y.length || x.length < 3) return null;
  return pearson(ranks(x), ranks(y));
}

/** مقدار بحرانی تقریبی برای آلفای ۰٫۰۵ (دوطرفه). */
export function criticalR(n) {
  const table = {
    5: 1.0, 6: 0.886, 7: 0.786, 8: 0.738, 9: 0.7, 10: 0.648,
    12: 0.587, 14: 0.538, 16: 0.503, 18: 0.472, 20: 0.447,
    22: 0.425, 24: 0.409, 26: 0.394, 28: 0.382, 30: 0.373,
  };
  if (n < 5) return 1;
  if (table[n]) return table[n];
  if (n < 30) {
    const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
    let lo = keys[0], hi = keys[keys.length - 1];
    for (const k of keys) { if (k <= n) lo = k; if (k >= n) { hi = k; break; } }
    if (lo === hi) return table[lo];
    const t = (n - lo) / (hi - lo);
    return table[lo] + (table[hi] - table[lo]) * t;
  }
  return 1.96 / Math.sqrt(n - 1);
}

/** توصیف ساده و صادقانهٔ نتیجه. هیچ واژهٔ «اعتبارسنجی شد» در آن نیست. */
export function interpret(n, rho) {
  if (n < 5) return { level: "insufficient", fa: "داده کافی نیست. دست‌کم پنج جفت داده لازم است." };
  if (n < 20) return { level: "very_early", fa: `فقط ${n} جفت داده داریم؛ نتیجه بسیار اولیه است و نباید به آن تکیه کرد.` };
  const crit = criticalR(n);
  if (rho === null) return { level: "insufficient", fa: "پراکندگی داده کافی نیست؛ همهٔ پاسخ‌ها یکسان‌اند." };
  const abs = Math.abs(rho);
  if (abs < crit) {
    return {
      level: "none",
      fa: `با ${n} جفت داده، رابطهٔ معناداری بین شاخص بازی و پاسخ پرسش‌نامه دیده نشد (rho = ${rho.toFixed(2)}). این یعنی یا سیگنال ضعیف است یا نمونه کوچک.`,
    };
  }
  const strength = abs >= 0.7 ? "قوی" : abs >= 0.5 ? "متوسط" : "ملایم";
  return {
    level: "signal",
    fa: `با ${n} جفت داده، یک رابطهٔ ${strength} دیده می‌شود (rho = ${rho.toFixed(2)}). این نتیجه مقدماتی است و برای ادعای اعتبار کافی نیست؛ نمونهٔ بزرگ‌تر و ابزار مستقل استاندارد لازم است.`,
  };
}

/* ─────────────── ذخیرهٔ پاسخ معیار ─────────────── */

export async function submitCriterion(env, request) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const b = await readJson(request, 16 * 1024);
  const runId = b.run_id ? String(b.run_id) : null;

  if (runId) {
    const run = await env.DB.prepare("SELECT * FROM hivaro_runs WHERE id = ?").bind(runId).first();
    if (!run || run.user_id !== session.user.id) return fail("اجرا پیدا نشد.", 404, "not_found");
  }

  const answers = b.answers && typeof b.answers === "object" ? b.answers : {};
  let score;
  try { score = criterionScore(answers); }
  catch (e) { return fail(e.message, 400, "validation"); }

  const id = randomToken(12);
  const pilot = String(b.pilot_code || "").slice(0, 40);
  try {
    await env.DB.prepare(
      `INSERT INTO hivaro_criterion (id, user_id, run_id, construct, score, answers, instrument, pilot_code, at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, run_id, construct) DO UPDATE SET score = excluded.score,
         answers = excluded.answers, at = excluded.at, pilot_code = excluded.pilot_code`
    ).bind(id, session.user.id, runId, CRITERION_CONSTRUCT, score, JSON.stringify(answers),
           CRITERION_INSTRUMENT, pilot, now()).run();
  } catch (e) {
    return fail("ذخیرهٔ پاسخ ممکن نشد.", 500, "save_failed");
  }

  await env.DB.prepare(
    "INSERT INTO audit_log (at, actor_id, action, target, before_json, after_json) VALUES (?, ?, 'hivaro.criterion', ?, NULL, ?)"
  ).bind(now(), session.user.id, String(runId || ""), JSON.stringify({ score })).run();

  return ok({ saved: true, score });
}

/* ─────────────── تحلیل پایلوت (پنل) ─────────────── */

/** شاخص‌های بازی که به سازهٔ پایداری وصل‌اند. */
const PERSIST_INDICATORS = ["post_fail_actions", "retries"];

export async function pilotReport(env, request) {
  await guard(env, request, "report", "read");

  // همهٔ جفت‌های (اجرا، پاسخ معیار) که هر دو را دارند
  const { results: pairs } = await env.DB.prepare(
    `SELECT c.user_id, c.run_id, c.score, c.pilot_code, r.mission_key
       FROM hivaro_criterion c JOIN hivaro_runs r ON r.id = c.run_id
      WHERE r.status = 'done'`
  ).all();

  const rows = [];
  for (const p of pairs) {
    const { results: ev } = await env.DB.prepare(
      "SELECT indicator, value FROM hivaro_evidence WHERE run_id = ? AND indicator IN (?, ?)"
    ).bind(p.run_id, PERSIST_INDICATORS[0], PERSIST_INDICATORS[1]).all();
    for (const e of ev) {
      rows.push({ user_id: p.user_id, run_id: p.run_id, mission: p.mission_key,
        pilot: p.pilot_code || "", indicator: e.indicator, value: Number(e.value), criterion: Number(p.score) });
    }
  }

  // همبستگی به تفکیک شاخص (برای هر شاخص جدا، نه مخلوط)
  const byIndicator = {};
  for (const ind of PERSIST_INDICATORS) {
    const set = rows.filter((r) => r.indicator === ind);
    const rho = spearman(set.map((r) => r.value), set.map((r) => r.criterion));
    byIndicator[ind] = {
      n: set.length,
      rho: rho === null ? null : Math.round(rho * 1000) / 1000,
      verdict: interpret(set.length, rho),
    };
  }

  // سازگاری بین دو مأموریت برای کسانی که هر دو را انجام داده‌اند
  const byUser = {};
  for (const r of rows.filter((x) => x.indicator === "post_fail_actions")) {
    (byUser[r.user_id] = byUser[r.user_id] || {})[r.mission] = r.value;
  }
  const both = Object.values(byUser).filter((u) => u.bridge !== undefined && u.lights !== undefined);
  const consistency = spearman(both.map((u) => u.bridge), both.map((u) => u.lights));

  // شمارش کلی
  const total = await env.DB.prepare(
    "SELECT COUNT(*) AS n, COUNT(DISTINCT user_id) AS teens FROM hivaro_criterion"
  ).first();
  const pilots = await env.DB.prepare("SELECT code, name, active FROM hivaro_pilots ORDER BY created_at").all();

  return ok({
    total: { pairs: total?.n || 0, teens: total?.teens || 0 },
    byIndicator,
    consistency: {
      n: both.length,
      rho: consistency === null ? null : Math.round(consistency * 1000) / 1000,
      verdict: interpret(both.length, consistency),
    },
    pilots: pilots.results,
    construct: "پایداری در دشواری",
    instrument: CRITERION_INSTRUMENT,
    note:
      "این گزارش فقط یک نشانهٔ اولیه است. پرسش‌نامهٔ فعلی ابزار استاندارد روان‌سنجی نیست، " +
      "پس حتی رابطهٔ قوی هم ادعای اعتبار نمی‌سازد. برای ادعای اعتبار، ابزار مستقل استاندارد " +
      "و نمونهٔ بزرگ‌تر لازم است.",
    privacy: "داده فقط تجمیعی نمایش داده می‌شود؛ پاسخ فردی در این گزارش نیست.",
  });
}

/* ─────────────── هم‌گروه‌ها (پنل) ─────────────── */

export async function listPilots(env, request) {
  await guard(env, request, "report", "read");
  const { results } = await env.DB.prepare("SELECT * FROM hivaro_pilots ORDER BY created_at").all();
  return ok(results);
}

export async function savePilot(env, request) {
  const session = await guard(env, request, "report", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 8 * 1024);
  const code = String(b.code || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
  if (code.length < 3) return fail("کد هم‌گروه دست‌کم سه نویسه باشد.", 400, "validation");
  const name = String(b.name || code).slice(0, 80);
  const active = b.active === false ? 0 : 1;
  await env.DB.prepare(
    `INSERT INTO hivaro_pilots (code, name, active, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(code) DO UPDATE SET name = excluded.name, active = excluded.active`
  ).bind(code, name, active, now()).run();
  await env.DB.prepare(
    "INSERT INTO audit_log (at, actor_id, action, target, before_json, after_json) VALUES (?, ?, 'hivaro.pilot', ?, NULL, ?)"
  ).bind(now(), session.user.id, code, JSON.stringify({ name, active })).run();
  return ok({ saved: true, code });
}

/** پاسخ معیار خود کاربر — برای صفحهٔ حساب. */
export async function myCriterion(env, request) {
  const session = await requireAuth(env, request);
  const { results } = await env.DB.prepare(
    "SELECT run_id, score, at FROM hivaro_criterion WHERE user_id = ? ORDER BY at DESC LIMIT 10"
  ).bind(session.user.id).all();
  return ok({ responses: results, items: CRITERION_ITEMS });
}
