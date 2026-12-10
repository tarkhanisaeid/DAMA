// هیوارو — موتور کشف مسیر بر پایهٔ شواهد رفتاری.
// قاعدهٔ قفل‌شده: هیچ حکم استعداد، رشته یا شغل صادر نمی‌شود.
// خروجی فقط «شواهد مشاهده‌شده در این اجرا» با زبان احتمالی و توصیفی است.
import { ok, fail, readJson } from "../lib/http.js";
import { requireAuth, requireCsrf } from "../lib/auth.js";
import { guard } from "./api.js";
import { randomToken } from "../lib/crypto.js";
import { oneOf, str } from "../lib/validate.js";

const now = () => new Date().toISOString();

/** حداکثر رویداد در هر اجرا و در هر درخواست — سقف ضد سوءاستفاده. */
const MAX_EVENTS_PER_RUN = 2000;
const MAX_EVENTS_PER_CALL = 300;

/* رویدادهای مجاز؛ باید هر چیزی را که SDK و بازی‌ها می‌فرستند بپذیرد،
   وگرنه رویداد بی‌صدا دور ریخته می‌شود و شاخص‌ها اشتباه درمی‌آیند. */
const EVENT_KINDS = [
  "start", "move", "choose", "retry", "fail", "success",
  "rule", "idle", "pause", "resume", "finish", "quit",
];

/** آستانه‌های طراحی‌شده. مبنای مقایسه با دیگران نیست؛ فقط برای دسته‌بندی توصیفی. */
const BANDS = {
  first_action_ms: { low: 900, high: 3500 },       // درنگ پیش از اولین حرکت
  post_fail_actions: { low: 2, high: 8 },          // تلاش پس از اولین شکست
  retries: { low: 1, high: 3 },                    // شروع دوباره
  actions: { low: 6, high: 22 },                   // تعداد کنش
  accuracy: { low: 0.5, high: 0.8 },               // نسبت انتخاب درست
  switch_recovery: { low: 0.4, high: 0.75 },       // دقت پس از تغییر قاعده
};

function band(indicator, value) {
  const t = BANDS[indicator];
  if (!t) return "mid";
  if (value < t.low) return "low";
  if (value >= t.high) return "high";
  return "mid";
}

/** هر مأموریت: کدام شاخص‌ها به کدام بُعد وصل‌اند. */
const MISSION_MAP = {
  bridge: [
    { indicator: "first_action_ms", dimension: "planning" },
    { indicator: "post_fail_actions", dimension: "perseverance" },
    { indicator: "retries", dimension: "adaptability" },
  ],
  lights: [
    { indicator: "first_action_ms", dimension: "planning" },
    { indicator: "post_fail_actions", dimension: "perseverance" },
    { indicator: "actions", dimension: "adaptability" },
  ],
  sort: [
    { indicator: "accuracy", dimension: "flexibility" },
    { indicator: "switch_recovery", dimension: "flexibility" },
    { indicator: "actions", dimension: "perseverance" },
  ],
  galaxy: [
    { indicator: "accuracy", dimension: "planning" },
    { indicator: "post_fail_actions", dimension: "perseverance" },
    { indicator: "switch_recovery", dimension: "flexibility" },
  ],
  // GR-01 — دویدن گُرگُر: واکنش سریع و پیگیری هدف
  runner: [
    { indicator: "first_action_ms", dimension: "planning" },
    { indicator: "post_fail_actions", dimension: "perseverance" },
    { indicator: "accuracy", dimension: "adaptability" },
  ],
  // ZERO-01 — تابِ چوبی: هماهنگی، زمان‌بندی و پیگیری هدف
  swing: [
    { indicator: "first_action_ms", dimension: "planning" },
    { indicator: "post_fail_actions", dimension: "perseverance" },
    { indicator: "accuracy", dimension: "adaptability" },
  ],
  // GR-02 — تونل‌های موش کور: مسیریابی و تجسم فضایی
  tunnels: [
    { indicator: "first_action_ms", dimension: "planning" },
    { indicator: "post_fail_actions", dimension: "perseverance" },
    { indicator: "accuracy", dimension: "flexibility" },
  ],
  // GZ-01 — غاز کارآگاه: مقایسهٔ حرف‌ها با سرنخ‌ها و رد کردن حدس نادرست
  ghaz: [
    { indicator: "first_action_ms", dimension: "planning" },
    { indicator: "post_fail_actions", dimension: "perseverance" },
    { indicator: "accuracy", dimension: "flexibility" },
  ],
};

/* ─────────────── کمکی ─────────────── */

async function hasDataConsent(env, userId) {
  const row = await env.DB.prepare(
    "SELECT granted, revoked_at FROM consents_v2 WHERE user_id = ? AND kind = 'data'"
  ).bind(userId).first();
  return Boolean(row && row.granted && !row.revoked_at);
}

async function auditHivaro(env, actorId, action, target, after = null) {
  await env.DB.prepare(
    "INSERT INTO audit_log (at, actor_id, action, target, before_json, after_json) VALUES (?, ?, ?, ?, NULL, ?)"
  ).bind(now(), actorId || null, action, target, after ? JSON.stringify(after) : null).run();
}

/** محاسبهٔ شاخص‌های خام از تلمتری یک اجرا. */
export function computeIndicators(events, missionKey) {
  const list = [...events].sort((a, b) => a.at - b.at);
  const moves = list.filter((e) => e.kind === "move" || e.kind === "choose");
  const fails = list.filter((e) => e.kind === "fail");
  const retries = list.filter((e) => e.kind === "retry");
  const firstMove = moves[0];
  const firstFail = fails[0];
  const lastEvent = list[list.length - 1];

  const firstActionMs = firstMove ? Math.max(0, firstMove.at) : 0;
  const postFailActions = firstFail
    ? moves.filter((m) => m.at > firstFail.at).length
    : moves.length;

  const out = {
    first_action_ms: firstActionMs,
    post_fail_actions: postFailActions,
    retries: retries.length,
    actions: moves.length,
    fails: fails.length,
    duration_ms: lastEvent ? Math.max(0, lastEvent.at) : 0,
  };

  // مأموریت مسیریابی: نسبت مرحله‌های کامل‌شده به مرحله‌های رهاشده
  if (missionKey === "runner") {
    // دونده: نسبت مرحله‌های رسیده به کل برخوردهای تله و پایان‌ها
    const cleared = list.filter((e) => e.kind === "success").length;
    const lost = list.filter((e) => e.kind === "fail").length;
    out.accuracy = cleared + lost ? cleared / (cleared + lost) : 0;
  }

  if (missionKey === "tunnels" || missionKey === "swing") {
    // مسیریابی و تاب: نسبت مرحله‌های رسیده به مجموع موفقیت و افتادن
    const solved = list.filter((e) => e.kind === "success").length;
    const dropped = list.filter((e) => e.kind === "fail").length;
    out.accuracy = solved + dropped ? solved / (solved + dropped) : 0;
  }

  if (missionKey === "ghaz") {
    // کارآگاه: نسبت پرونده‌های درست‌بسته به مجموع حدس درست و نادرست
    const solved = list.filter((e) => e.kind === "success").length;
    const wrongPicks = list.filter((e) => e.kind === "fail").length;
    out.accuracy = solved + wrongPicks ? solved / (solved + wrongPicks) : 0;
  }

  // مأموریت‌های انتخابی: دقت کل و دقت پس از تغییر سختی/قاعده
  if (missionKey === "sort" || missionKey === "galaxy") {
    const graded = list.filter((e) => e.kind === "success" || e.kind === "fail");
    out.accuracy = graded.length ? graded.filter((e) => e.kind === "success").length / graded.length : 0;

    const ruleAt = list.find((e) => e.kind === "rule");
    if (ruleAt) {
      const after = graded.filter((e) => e.at >= ruleAt.at);
      out.switch_recovery = after.length
        ? after.filter((e) => e.kind === "success").length / after.length
        : 0;
    } else {
      out.switch_recovery = out.accuracy;
    }
  }

  return out;
}

/* ─────────────── عمومی ─────────────── */

/** فهرست بازی‌های فعال برای صفحهٔ بازی — از جدول پنل، نه از کد. */
export async function listGamesPublic(env) {
  const { results } = await env.DB.prepare(
    "SELECT key, fa, en, desc, poster, category, age_min, age_max, minutes, levels, difficulties, version FROM hivaro_games WHERE enabled = 1 ORDER BY order_index, key"
  ).all();
  return ok({ games: results });
}

/** گزارش خطا یا بازخورد از داخل بازی؛ بدون داده شخصی و با سقف طول. */
export async function postGameFeedback(env, request) {
  const b = await readJson(request, 4 * 1024);
  const gameKey = String(b.game_key || "").slice(0, 40);
  const message = String(b.message || "").slice(0, 500).trim();
  if (!message) return fail("متن گزارش خالی است.", 400, "validation");
  const id = randomToken(10);
  await env.DB.prepare(
    "INSERT INTO hivaro_feedback (id, game_key, kind, message, at) VALUES (?, ?, ?, ?, ?)"
  ).bind(id, gameKey, String(b.kind || "issue").slice(0, 20), message, now()).run();
  return ok({ sent: true });
}

/** فهرست مأموریت‌های فعال برای صفحهٔ هیوارو. */
export async function listMissionsPublic(env) {
  const { results } = await env.DB.prepare(
    "SELECT key, fa, desc, age_min, age_max, minutes, config FROM hivaro_missions WHERE status = 'active' ORDER BY order_index"
  ).all();
  const { results: dims } = await env.DB.prepare(
    "SELECT key, fa, desc FROM hivaro_dimensions WHERE active = 1 ORDER BY order_index"
  ).all();
  return ok({ missions: results, dimensions: dims });
}

/* ─────────────── نوجوان ─────────────── */

export async function startRun(env, request) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const b = await readJson(request, 8 * 1024);
  const missionKey = oneOf(String(b.mission_key || ""), Object.keys(MISSION_MAP), "مأموریت");

  if (!(await hasDataConsent(env, session.user.id))) {
    return fail(
      "برای ثبت شواهد، اول رضایت «پردازش داده» را در حساب خودت روشن کن. بدون آن هیچ داده‌ای ذخیره نمی‌شود.",
      403,
      "no_data_consent"
    );
  }

  const mission = await env.DB.prepare(
    "SELECT * FROM hivaro_missions WHERE key = ? AND status = 'active'"
  ).bind(missionKey).first();
  if (!mission) return fail("این مأموریت در دسترس نیست.", 404, "mission_not_found");

  const open = await env.DB.prepare(
    "SELECT id FROM hivaro_runs WHERE user_id = ? AND mission_key = ? AND status = 'open'"
  ).bind(session.user.id, missionKey).first();
  if (open) {
    return ok({ run_id: open.id, resumed: true, mission: publicMission(mission) });
  }

  const id = randomToken(12);
  const device = String(b.device || "").slice(0, 40);
  // کد هم‌گروه پایلوت از مدرسه یا مرکز می‌آید؛ اگر معتبر نباشد، خالی می‌ماند.
  let pilotCode = "";
  const wanted = String(b.pilot_code || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
  if (wanted) {
    const row = await env.DB.prepare("SELECT code FROM hivaro_pilots WHERE code = ? AND active = 1").bind(wanted).first();
    if (row) pilotCode = row.code;
  }
  await env.DB.prepare(
    "INSERT INTO hivaro_runs (id, user_id, mission_key, started_at, status, device, pilot_code) VALUES (?, ?, ?, ?, 'open', ?, ?)"
  ).bind(id, session.user.id, missionKey, now(), device, pilotCode).run();

  await env.DB.prepare(
    "INSERT INTO hivaro_events (run_id, at, kind, target, value, meta) VALUES (?, 0, 'start', '', NULL, '')"
  ).bind(id).run();

  await auditHivaro(env, session.user.id, "hivaro.start", id, { mission: missionKey });
  return ok({ run_id: id, resumed: false, mission: publicMission(mission) });
}

function publicMission(m) {
  let config = {};
  try { config = JSON.parse(m.config || "{}"); } catch { config = {}; }
  return {
    key: m.key, fa: m.fa, desc: m.desc, minutes: m.minutes,
    age_min: m.age_min, age_max: m.age_max, config,
  };
}

/** ثبت دسته‌ای رویدادها. سقف دارد تا دادهٔ بی‌پایان ذخیره نشود. */
export async function postEvents(env, request, params) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const b = await readJson(request, 64 * 1024);
  const run = await env.DB.prepare("SELECT * FROM hivaro_runs WHERE id = ?").bind(params.id).first();
  if (!run || run.user_id !== session.user.id) return fail("اجرا پیدا نشد.", 404, "not_found");
  if (run.status !== "open") return fail("این اجرا بسته شده است.", 409, "run_closed");

  const incoming = Array.isArray(b.events) ? b.events : [];
  if (!incoming.length) return ok({ saved: 0 });
  if (incoming.length > MAX_EVENTS_PER_CALL) {
    return fail("تعداد رویدادها در یک درخواست زیاد است.", 413, "too_many_events");
  }

  const countRow = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM hivaro_events WHERE run_id = ?"
  ).bind(params.id).first();
  const existing = countRow?.n || 0;
  const room = Math.max(0, MAX_EVENTS_PER_RUN - existing);
  const slice = incoming.slice(0, room);

  let inserted = 0;
  for (const e of slice) {
    const kind = EVENT_KINDS.includes(e.kind) ? e.kind : null;
    if (!kind) continue;
    const at = Math.max(0, Math.min(60 * 60 * 1000, Number(e.at) || 0));
    const value = e.value === undefined || e.value === null ? null : Number(e.value);
    await env.DB.prepare(
      "INSERT INTO hivaro_events (run_id, at, kind, target, value, meta) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(params.id, Math.round(at), kind, String(e.target || "").slice(0, 60),
           Number.isFinite(value) ? value : null, String(e.meta || "").slice(0, 120)).run();
    inserted++;
  }
  return ok({ saved: inserted, skipped: slice.length - inserted, full: room === 0 });
}

/** بستن اجرا: استخراج شواهد، ساخت گزارش و پیشنهاد. */
export async function finishRun(env, request, params) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const run = await env.DB.prepare("SELECT * FROM hivaro_runs WHERE id = ?").bind(params.id).first();
  if (!run || run.user_id !== session.user.id) return fail("اجرا پیدا نشد.", 404, "not_found");

  if (run.status === "done") {
    const existing = await env.DB.prepare(
      "SELECT body FROM hivaro_reports WHERE run_id = ? ORDER BY at DESC LIMIT 1"
    ).bind(params.id).first();
    return ok({ already: true, report: existing ? JSON.parse(existing.body) : null });
  }

  const { results: events } = await env.DB.prepare(
    "SELECT at, kind, target, value FROM hivaro_events WHERE run_id = ? ORDER BY at"
  ).bind(params.id).all();

  const ind = computeIndicators(events, run.mission_key);
  const map = MISSION_MAP[run.mission_key] || [];

  const evidence = map.map(({ indicator, dimension }) => {
    const value = Number(ind[indicator] ?? 0);
    return { dimension, indicator, value, band: band(indicator, value) };
  });

  for (const e of evidence) {
    await env.DB.prepare(
      "INSERT INTO hivaro_evidence (id, run_id, user_id, dimension, indicator, value, band, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(randomToken(10), params.id, session.user.id, e.dimension, e.indicator,
           Math.round(e.value * 100) / 100, e.band, now()).run();
  }

  const dims = await env.DB.prepare("SELECT key, fa FROM hivaro_dimensions").all();
  const dimFa = Object.fromEntries(dims.results.map((d) => [d.key, d.fa]));

  const report = buildReport({
    missionKey: run.mission_key,
    missionFa: (await env.DB.prepare("SELECT fa FROM hivaro_missions WHERE key = ?").bind(run.mission_key).first())?.fa || run.mission_key,
    evidence, dimFa, indicators: ind,
  });

  await env.DB.prepare(
    "UPDATE hivaro_runs SET status = 'done', finished_at = ?, duration_ms = ?, summary = ? WHERE id = ?"
  ).bind(now(), Math.round(ind.duration_ms), JSON.stringify({ evidence: evidence.length }), params.id).run();

  await env.DB.prepare(
    "INSERT INTO hivaro_reports (id, user_id, run_id, at, body) VALUES (?, ?, ?, ?, ?)"
  ).bind(randomToken(12), session.user.id, params.id, now(), JSON.stringify(report)).run();

  await auditHivaro(env, session.user.id, "hivaro.finish", params.id, { mission: run.mission_key });
  return ok({ report });
}

/* ─────────────── ساخت گزارش ─────────────── */

const BAND_TEXT = {
  first_action_ms: {
    low: "پیش از اولین حرکت، درنگ کوتاهی داشتی و سریع شروع کردی.",
    mid: "پیش از اولین حرکت، کمی به مسئله نگاه کردی و بعد شروع کردی.",
    high: "پیش از اولین حرکت، وقت گذاشتی و مسئله را بررسی کردی.",
  },
  post_fail_actions: {
    low: "پس از اولین ناکامی، تعداد کمی حرکت دیگر انجام شد.",
    mid: "پس از اولین ناکامی، چند حرکت دیگر امتحان کردی.",
    high: "پس از اولین ناکامی، ادامه دادی و راه‌های تازه را امتحان کردی.",
  },
  retries: {
    low: "شروع دوباره در این اجرا کم بود.",
    mid: "یک یا چند بار از نو شروع کردی.",
    high: "چند بار از نو شروع کردی و هر بار مسیر تازه‌ای را آزمودی.",
  },
  actions: {
    low: "تعداد حرکت‌های این اجرا کم بود.",
    mid: "حرکت‌های این اجرا در محدودهٔ میانه بود.",
    high: "حرکت‌های زیادی انجام دادی؛ نشانهٔ درگیری طولانی با مسئله.",
  },
  accuracy: {
    low: "در این اجرا، بخشی از انتخاب‌ها با قاعدهٔ جاری هم‌خوان نبود.",
    mid: "بیشتر انتخاب‌ها با قاعدهٔ جاری هم‌خوان بود.",
    high: "تقریباً همهٔ انتخاب‌ها با قاعدهٔ جاری هم‌خوان بود.",
  },
  switch_recovery: {
    low: "بعد از عوض‌شدن قاعده، مدتی طول کشید تا با شرط تازه هماهنگ شوی.",
    mid: "بعد از عوض‌شدن قاعده، با چند تلاش با شرط تازه هماهنگ شدی.",
    high: "بعد از عوض‌شدن قاعده، سریع با شرط تازه هماهنگ شدی.",
  },
};

const SUGGESTIONS = {
  perseverance: [
    ["پروژهٔ کوچک با مراحل روشن", "کارگاه «از گیم‌بازی تا گیم‌سازی»"],
    ["تمرین شکست امن", "کارگاه «از خمیر تا شخصیت»"],
  ],
  planning: [
    ["تمرین نقشه‌کشی پیش از ساخت", "کارگاه «از قاب تا قصه»"],
    ["بازی‌های معمایی چندمرحله‌ای", "بازی‌های هیوازی"],
  ],
  adaptability: [
    ["تجربهٔ کوتاه در رشتهٔ تازه", "کارگاه «هنر به انگلیسی»"],
    ["پروژهٔ گروهی با نقش متغیر", "مأموریت‌های هیوازی"],
  ],
  flexibility: [
    ["تمرین تغییر قاعده", "بازی‌های هیوازی"],
    ["داستان‌سازی با شرط متغیر", "کارگاه «قصه در فیکا»"],
  ],
};

export function buildReport({ missionKey, missionFa, evidence, dimFa, indicators }) {
  const lines = evidence.map((e) => ({
    dimension: e.dimension,
    dimension_fa: dimFa[e.dimension] || e.dimension,
    indicator: e.indicator,
    band: e.band,
    text: (BAND_TEXT[e.indicator] || {})[e.band] || "",
  }));

  // پیشنهادها فقط از ابعادی که شواهد دارند و بدون تکرار
  const dims = [...new Set(evidence.map((e) => e.dimension))];
  const suggestions = dims.slice(0, 3).flatMap((d) =>
    (SUGGESTIONS[d] || []).slice(0, 1).map(([title, link]) => ({
      dimension: d, dimension_fa: dimFa[d] || d, title, link,
    }))
  );

  return {
    mission: missionKey,
    mission_fa: missionFa,
    at: now(),
    duration_min: Math.round((indicators.duration_ms || 0) / 60000 * 10) / 10,
    actions: indicators.actions || 0,
    evidence: lines,
    suggestions,
    note:
      "این گزارش شواهد همین یک اجرا را توصیف می‌کند، نه استعداد یا شخصیت تو را. " +
      "هیچ رشته یا شغلی تعیین نمی‌شود و هیچ مقایسه‌ای با دیگران در آن نیست. " +
      "برای شناخت بهتر، چند تجربهٔ متفاوت لازم است.",
    consent_note: "دادهٔ این اجرا فقط با رضایت «پردازش داده» ثبت شده و هر زمان قابل حذف است.",
  };
}

/* ─────────────── خواندن برای نوجوان ─────────────── */

export async function myHivaro(env, request) {
  const session = await requireAuth(env, request);
  const { results: runs } = await env.DB.prepare(
    `SELECT r.id, r.mission_key, m.fa AS mission_fa, r.started_at, r.finished_at, r.duration_ms, r.status
       FROM hivaro_runs r LEFT JOIN hivaro_missions m ON m.key = r.mission_key
      WHERE r.user_id = ? ORDER BY r.started_at DESC LIMIT 30`
  ).bind(session.user.id).all();

  const { results: reports } = await env.DB.prepare(
    "SELECT id, run_id, at, body FROM hivaro_reports WHERE user_id = ? ORDER BY at DESC LIMIT 10"
  ).bind(session.user.id).all();

  return ok({
    runs,
    reports: reports.map((r) => {
      let body = null;
      try { body = JSON.parse(r.body); } catch { body = null; }
      return { id: r.id, run_id: r.run_id, at: r.at, report: body };
    }),
    consent: await hasDataConsent(env, session.user.id),
  });
}

/** حذف کامل دادهٔ هیواروِ خود کاربر — حق حذف. */
export async function deleteMyHivaro(env, request) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  await env.DB.prepare("DELETE FROM hivaro_reports WHERE user_id = ?").bind(session.user.id).run();
  await env.DB.prepare("DELETE FROM hivaro_evidence WHERE user_id = ?").bind(session.user.id).run();
  await env.DB.prepare("DELETE FROM hivaro_runs WHERE user_id = ?").bind(session.user.id).run();
  await auditHivaro(env, session.user.id, "hivaro.purge", session.user.id, null);
  return ok({ deleted: true });
}

/* ─────────────── پنل ─────────────── */

export async function adminListMissions(env, request) {
  await guard(env, request, "content", "read");
  const { results } = await env.DB.prepare("SELECT * FROM hivaro_missions ORDER BY order_index").all();
  return ok(results);
}

export async function adminSaveMission(env, request) {
  const session = await guard(env, request, "content", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 16 * 1024);
  const key = oneOf(String(b.key || ""), Object.keys(MISSION_MAP), "مأموریت");
  const row = await env.DB.prepare("SELECT * FROM hivaro_missions WHERE key = ?").bind(key).first();
  if (!row) return fail("مأموریت پیدا نشد.", 404, "not_found");

  const status = oneOf(String(b.status || row.status), ["draft", "active", "archived"], "وضعیت");
  await env.DB.prepare(
    "UPDATE hivaro_missions SET fa = ?, desc = ?, minutes = ?, status = ?, order_index = ?, updated_at = ? WHERE key = ?"
  ).bind(
    b.fa === undefined ? row.fa : str(b.fa, { max: 80, label: "نام" }),
    b.desc === undefined ? row.desc : str(b.desc, { max: 400, label: "توضیح" }),
    b.minutes === undefined ? row.minutes : Math.min(30, Math.max(1, Number(b.minutes) || row.minutes)),
    status,
    b.order_index === undefined ? row.order_index : Number(b.order_index) || 0,
    now(), key
  ).run();
  await auditHivaro(env, session.user.id, "hivaro.mission.save", key, { status });
  return ok({ saved: true });
}

export async function adminListGames(env, request) {
  await guard(env, request, "content", "read");
  const { results } = await env.DB.prepare("SELECT * FROM hivaro_games ORDER BY order_index, key").all();
  const { results: stats } = await env.DB.prepare(
    "SELECT mission_key, COUNT(*) AS runs, SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done FROM hivaro_runs GROUP BY mission_key"
  ).all();
  const byKey = Object.fromEntries(stats.map((r) => [r.mission_key, r]));
  const { results: errors } = await env.DB.prepare(
    "SELECT game_key, COUNT(*) AS n FROM hivaro_feedback GROUP BY game_key"
  ).all();
  const errBy = Object.fromEntries(errors.map((r) => [r.game_key, r.n]));
  return ok(results.map((g) => ({ ...g, runs: byKey[g.key]?.runs || 0, done: byKey[g.key]?.done || 0,
    reports: errBy[g.key] || 0 })));
}

export async function adminSaveGame(env, request) {
  const session = await guard(env, request, "content", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 16 * 1024);
  const key = String(b.key || "").trim();
  const row = await env.DB.prepare("SELECT * FROM hivaro_games WHERE key = ?").bind(key).first();
  if (!row) return fail("بازی پیدا نشد.", 404, "not_found");

  const clip = (v, n) => String(v === undefined ? "" : v).slice(0, n);
  const num = (v, def, lo, hi) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : def;
  };
  await env.DB.prepare(
    `UPDATE hivaro_games SET fa = ?, en = ?, desc = ?, guide = ?, poster = ?, category = ?,
       age_min = ?, age_max = ?, minutes = ?, difficulties = ?, enabled = ?, order_index = ?,
       version = ?, updated_at = ? WHERE key = ?`
  ).bind(
    b.fa === undefined ? row.fa : clip(b.fa, 80),
    b.en === undefined ? row.en : clip(b.en, 60),
    b.desc === undefined ? row.desc : clip(b.desc, 400),
    b.guide === undefined ? row.guide : clip(b.guide, 600),
    b.poster === undefined ? row.poster : clip(b.poster, 400),
    b.category === undefined ? row.category : clip(b.category, 40),
    b.age_min === undefined ? row.age_min : num(b.age_min, row.age_min, 6, 18),
    b.age_max === undefined ? row.age_max : num(b.age_max, row.age_max, 6, 18),
    b.minutes === undefined ? row.minutes : num(b.minutes, row.minutes, 1, 60),
    b.difficulties === undefined ? row.difficulties : clip(b.difficulties, 40),
    b.enabled === undefined ? row.enabled : (b.enabled ? 1 : 0),
    b.order_index === undefined ? row.order_index : num(b.order_index, row.order_index, 0, 999),
    b.version === undefined ? row.version : clip(b.version, 20),
    now(), key
  ).run();
  await auditHivaro(env, session.user.id, "hivaro.game.save", key, { enabled: b.enabled });
  return ok({ saved: true });
}

/** خلاصهٔ آماری برای پنل — بدون نمایش پاسخ خام فردی. */
export async function adminHivaroStats(env, request) {
  await guard(env, request, "report", "read");
  const { results: byMission } = await env.DB.prepare(
    `SELECT mission_key, COUNT(*) AS runs,
            SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done
       FROM hivaro_runs GROUP BY mission_key`
  ).all();
  const { results: byDim } = await env.DB.prepare(
    `SELECT dimension, indicator, band, COUNT(*) AS n
       FROM hivaro_evidence GROUP BY dimension, indicator, band`
  ).all();
  const totals = await env.DB.prepare(
    "SELECT COUNT(*) AS runs, COUNT(DISTINCT user_id) AS teens FROM hivaro_runs"
  ).first();
  return ok({ byMission, byDim, totals });
}
