// همهٔ مسیرهای API نسخهٔ ۱.
import { ok, fail, readJson, clientIp, redirect } from "../lib/http.js";
import {
  requireAuth, requireCsrf, login, createSession, destroySession,
  issueOtp, verifyOtp, rateLimit, sendSms, sendEmail, SID,
} from "../lib/auth.js";
import { can, permissionsOf, isKnownRole, isSuperAdmin, ROLES } from "../lib/rbac.js";
import {
  normalizePhone, isPhone, isEmail, isPath, isDomain, isUrl, str, oneOf, bool,
  validateLegalSettings, SITE_LEGAL_KEYS, validateNews, validateContact, validateCampaign,
  validateTicket, ECOSYSTEM_SLUGS, LEAD_STAGES, LIFECYCLES, CAMPAIGN_CHANNELS, ecosystemsOf,
  TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES, certificateSerial,
  SEQUENCE_TRIGGERS, MESSAGE_CHANNELS, SEQUENCE_AUDIENCES, ORDER_STATUSES, CALL_STATUSES,
  SUBMISSION_STATUSES, PRODUCT_STATUSES, REPORT_KINDS, TRANSLATION_LOCALES,
  validateSequence, validateProduct, validateOrder, validateCall, validateSubmission,
  validateBrand, validateTranslation, validateReport,
} from "../lib/validate.js";
import { answerFaq, analyzeFeedback, draftNews, forecastCapacity, renderTemplate, sequenceDueAt } from "../lib/text.js";
import { tierFor, purchasePoints, summarizePoints, POINT_RULES, TIERS } from "../lib/loyalty.js";
import { LOCALES, LOCALE_KEYS, normalizeLocale, stringsOf, withTranslation, TRANSLATABLE, dirOf } from "../lib/i18n.js";
import { hashPassword, verifyPassword, safeEqual, hmacHex, randomToken } from "../lib/crypto.js";

const now = () => new Date().toISOString();

async function audit(env, actor, action, target, before = null, after = null) {
  await env.DB.prepare(
    "INSERT INTO audit_log (at, actor_id, action, target, before_json, after_json) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(now(), actor?.id || null, action, target, before ? JSON.stringify(before) : null,
         after ? JSON.stringify(after) : null).run();
}

async function guard(env, request, resource, action) {
  const session = await requireAuth(env, request);
  if (!can(session.user.role, resource, action)) {
    const err = new Error("forbidden");
    err.status = 403;
    err.code = "forbidden";
    throw err;
  }
  return session;
}

function failValidation(errs) {
  const err = new Error("validation");
  err.status = 400;
  err.code = "validation";
  err.details = errs;
  throw err;
}

const userView = (u) => ({
  id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role,
  role_fa: ROLES[u.role]?.fa || u.role, status: u.status, created_at: u.created_at, last_login_at: u.last_login_at,
  age_group: u.age_group || "", account_kind: u.account_kind || "adult",
});

/* ─────────────────────────────── ورود و نشست ─────────────────────────────── */
export async function health(env) {
  const [users, admins] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS n FROM users"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'super_admin'"),
  ]);
  return ok({
    status: "ok",
    users: users.results[0].n,
    admins: admins.results[0].n,
    env: env.ENV || "unknown",
  });
}

export async function setup(env, request) {
  const body = await readJson(request);
  if (!env.SETUP_TOKEN) return fail("این سامانه هنوز برای راه‌اندازی پیکربندی نشده است.", 503, "setup_disabled");
  if (!safeEqual(body.token || "", env.SETUP_TOKEN)) return fail("توکن راه‌اندازی معتبر نیست.", 403, "setup_token");
  const existing = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'super_admin'").first();
  if ((existing?.n || 0) > 0) return fail("مدیر سامانه از قبل ساخته شده است.", 409, "already_setup");

  const phone = normalizePhone(body.phone);
  if (!isPhone(phone)) return fail("شمارهٔ موبایل معتبر نیست.", 400, "validation");
  if (!body.password || String(body.password).length < 10) return fail("رمز باید حداقل ۱۰ نویسه باشد.", 400, "validation");
  const id = randomToken(12);
  await env.DB.prepare(
    "INSERT INTO users (id, name, phone, email, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, 'super_admin', 'active', ?)"
  ).bind(id, str(body.name, { label: "نام" }), phone, String(body.email || "").trim(), await hashPassword(String(body.password)), now()).run();
  await audit(env, { id }, "setup", "user", null, { id, phone, role: "super_admin" });
  return ok({ created: true, user: { id, phone, role: "super_admin" } });
}

export async function loginHandler(env, request) {
  const body = await readJson(request);
  const phone = normalizePhone(body.phone);
  const rl = await rateLimit(env, `login:${clientIp(request)}:${phone}`, 8, 900);
  if (!rl.allowed) return fail("تلاش بیش از حد. کمی بعد دوباره امتحان کنید.", 429, "rate_limited");
  if (!isPhone(phone) || !body.password) return fail("شماره و رمز الزامی است.", 400, "validation");
  const user = await login(env, phone, String(body.password));
  if (!user) return fail("شماره یا رمز نادرست است.", 401, "invalid_credentials");
  const s = await createSession(env, user.id, request, Number(env.SESSION_DAYS || 7));
  await audit(env, user, "login", "session", null, { ip: clientIp(request) });
  return jsonWithCookie(ok({ user: userView(user), csrf: s.csrf }), s.setCookie);
}

export async function logoutHandler(env, request) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const clear = await destroySession(env, request);
  return jsonWithCookie(ok({ logged_out: true }), clear);
}

export async function meHandler(env, request) {
  const session = await requireAuth(env, request);
  return ok({ user: userView(session.user), csrf: session.csrf, permissions: permissionsOf(session.user.role) });
}

export async function otpRequest(env, request) {
  const body = await readJson(request);
  const phone = normalizePhone(body.phone);
  if (!isPhone(phone)) return fail("شمارهٔ موبایل معتبر نیست.", 400, "validation");
  const rl = await rateLimit(env, `otp:${clientIp(request)}`, 10, 600);
  if (!rl.allowed) return fail("درخواست بیش از حد. کمی بعد دوباره امتحان کنید.", 429, "rate_limited");
  const r = await issueOtp(env, phone);
  if (r.limited) return fail("برای این شماره کد زیادی فرستاده شده است. چند دقیقه بعد تلاش کنید.", 429, "otp_limited");
  return ok({ sent: true });
}

export async function otpVerify(env, request) {
  const body = await readJson(request);
  const phone = normalizePhone(body.phone);
  const rl = await rateLimit(env, `otpv:${clientIp(request)}:${phone}`, 10, 600);
  if (!rl.allowed) return fail("تلاش بیش از حد.", 429, "rate_limited");
  if (!isPhone(phone)) return fail("شمارهٔ موبایل معتبر نیست.", 400, "validation");
  const okCode = await verifyOtp(env, phone, String(body.code || ""));
  if (!okCode) return fail("کد نادرست یا منقضی است.", 401, "otp_invalid");

  let user = await env.DB.prepare("SELECT * FROM users WHERE phone = ?").bind(phone).first();
  if (!user) {
    const id = randomToken(12);
    await env.DB.prepare(
      "INSERT INTO users (id, name, phone, email, role, status, created_at) VALUES (?, ?, ?, '', 'member', 'active', ?)"
    ).bind(id, str(body.name || "عضو داماپ", { label: "نام" }), phone, now()).run();
    user = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();
  }
  if (user.status !== "active") return fail("حساب شما غیرفعال است.", 403, "inactive");
  const s = await createSession(env, user.id, request, Number(env.SESSION_DAYS || 7));
  await audit(env, user, "login_otp", "session", null, { ip: clientIp(request) });
  return jsonWithCookie(ok({ user: userView(user), csrf: s.csrf }), s.setCookie);
}

function jsonWithCookie(response, setCookie) {
  const headers = new Headers(response.headers);
  headers.append("Set-Cookie", setCookie);
  return new Response(response.body, { status: response.status, headers });
}

export function setCookieOn(response, c) {
  return jsonWithCookie(response, c);
}

/* ─────────────────────────────── کاربران و نقش‌ها ─────────────────────────────── */
export async function listUsers(env, request) {
  await guard(env, request, "user", "list");
  const { results } = await env.DB.prepare(
    "SELECT id, name, phone, email, role, status, created_at, last_login_at FROM users ORDER BY created_at DESC LIMIT 500"
  ).all();
  return ok(results.map(userView), { roles: Object.entries(ROLES).map(([k, v]) => ({ key: k, fa: v.fa })) });
}

export async function createUser(env, request) {
  const session = await guard(env, request, "user", "create");
  requireCsrf(session, request);
  const body = await readJson(request);
  const phone = normalizePhone(body.phone);
  if (!isPhone(phone)) return fail("شمارهٔ موبایل معتبر نیست.", 400, "validation");
  const role = oneOf(body.role, Object.keys(ROLES), "نقش");
  if (!body.password || String(body.password).length < 10) return fail("رمز باید حداقل ۱۰ نویسه باشد.", 400, "validation");
  const dup = await env.DB.prepare("SELECT id FROM users WHERE phone = ?").bind(phone).first();
  if (dup) return fail("کاربری با این شماره از قبل وجود دارد.", 409, "duplicate");
  const id = randomToken(12);
  await env.DB.prepare(
    "INSERT INTO users (id, name, phone, email, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'active', ?)"
  ).bind(id, str(body.name, { label: "نام" }), phone, String(body.email || "").trim(), await hashPassword(String(body.password)), role, now()).run();
  await audit(env, session.user, "user.create", id, null, { phone, role });
  return ok({ id });
}

export async function updateUser(env, request, params) {
  const session = await guard(env, request, "user", "update");
  requireCsrf(session, request);
  const body = await readJson(request);
  const id = params.id;
  const before = await env.DB.prepare("SELECT id, name, phone, email, role, status FROM users WHERE id = ?").bind(id).first();
  if (!before) return fail("کاربر پیدا نشد.", 404, "not_found");

  if (body.role !== undefined && !isKnownRole(body.role)) failValidation([["role", "نقش معتبر نیست."]]);
  if (before.id === session.user.id && body.role && body.role !== "super_admin") {
    return fail("نقش خودتان را نمی‌توانید از مدیر کل پایین‌تر ببرید.", 400, "self_demote");
  }
  if (before.id === session.user.id && body.status === "disabled") return fail("حساب خودتان را نمی‌توانید غیرفعال کنید.", 400, "self_disable");

  const fields = [];
  const vals = [];
  if (body.name !== undefined) { fields.push("name = ?"); vals.push(str(body.name, { label: "نام" })); }
  if (body.email !== undefined) { fields.push("email = ?"); vals.push(String(body.email || "").trim()); }
  if (body.role !== undefined) { fields.push("role = ?"); vals.push(body.role); }
  if (body.status !== undefined) { fields.push("status = ?"); vals.push(oneOf(body.status, ["active", "disabled"], "وضعیت")); }
  if (body.password) {
    if (String(body.password).length < 10) return fail("رمز باید حداقل ۱۰ نویسه باشد.", 400, "validation");
    fields.push("password_hash = ?"); vals.push(await hashPassword(String(body.password)));
  }
  if (!fields.length) return fail("هیچ تغییری ارسال نشده است.", 400, "empty");
  fields.push("updated_at = ?"); vals.push(now());
  await env.DB.prepare(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`).bind(...vals, id).run();
  const after = await env.DB.prepare("SELECT id, name, phone, email, role, status FROM users WHERE id = ?").bind(id).first();
  await audit(env, session.user, "user.update", id, before, after);
  return ok(after);
}

export async function deleteUser(env, request, params) {
  const session = await guard(env, request, "user", "delete");
  requireCsrf(session, request);
  if (params.id === session.user.id) return fail("حساب خودتان را نمی‌توانید حذف کنید.", 400, "self_delete");
  const before = await env.DB.prepare("SELECT id, phone, role FROM users WHERE id = ?").bind(params.id).first();
  if (!before) return fail("کاربر پیدا نشد.", 404, "not_found");
  await env.DB.prepare("UPDATE users SET status = 'disabled', updated_at = ? WHERE id = ?").bind(now(), params.id).run();
  await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(params.id).run();
  await audit(env, session.user, "user.disable", params.id, before, { status: "disabled" });
  return ok({ disabled: true });
}

/* ─────────────────────────────── رویدادها ─────────────────────────────── */
const eventView = (e) => ({
  id: e.id, slug: e.slug, title: e.title, kind: e.kind, capacity: e.capacity, registered: e.registered,
  price: e.price, status: e.status, starts_at: e.starts_at, place: e.place, summary: e.summary,
});

export async function listEventsPublic(env) {
  const { results } = await env.DB.prepare(
    "SELECT * FROM events WHERE status IN ('open','soon','full') ORDER BY starts_at ASC LIMIT 50"
  ).all();
  return ok(results.map(eventView));
}

export async function listEvents(env, request) {
  await guard(env, request, "event", "read");
  const { results } = await env.DB.prepare("SELECT * FROM events ORDER BY starts_at DESC LIMIT 200").all();
  return ok(results.map(eventView));
}

export async function createEvent(env, request) {
  const session = await guard(env, request, "event", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = [];
  if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(String(b.slug || ""))) errs.push(["slug", "کد رویداد باید لاتین، کوچک و با خط تیره باشد."]);
  if (!String(b.title || "").trim()) errs.push(["title", "عنوان الزامی است."]);
  if (errs.length) failValidation(errs);
  const id = randomToken(10);
  try {
    await env.DB.prepare(
      `INSERT INTO events (id, slug, title, kind, capacity, registered, price, status, starts_at, place, summary, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`
    ).bind(id, String(b.slug).trim(), str(b.title, { label: "عنوان" }), String(b.kind || "ورکشاپ"),
           Math.max(0, Number(b.capacity) || 0), Math.max(0, Number(b.price) || 0),
           oneOf(String(b.status || "open"), ["open", "soon", "full", "closed"], "وضعیت"),
           String(b.starts_at || ""), String(b.place || ""), String(b.summary || ""), now()).run();
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) return fail("این کد رویداد تکراری است.", 409, "duplicate");
    throw e;
  }
  await audit(env, session.user, "event.create", id, null, { slug: b.slug, title: b.title });
  return ok({ id });
}

export async function registerPublic(env, request) {
  const b = await readJson(request, 16 * 1024);
  const phone = normalizePhone(b.phone);
  if (!isPhone(phone)) return fail("شمارهٔ موبایل معتبر نیست.", 400, "validation");
  if (b.consent !== true) return fail("پذیرش قوانین و حریم خصوصی الزامی است.", 400, "consent_required");
  const name = str(b.name, { label: "نام و نام خانوادگی" });

  const event = await env.DB.prepare("SELECT * FROM events WHERE slug = ?").bind(String(b.event || "")).first();
  if (!event) return fail("رویداد پیدا نشد.", 404, "not_found");
  if (event.status !== "open") return fail("ثبت‌نام این رویداد باز نیست.", 409, "closed");

  let user = await env.DB.prepare("SELECT * FROM users WHERE phone = ?").bind(phone).first();
  if (!user) {
    const uid = randomToken(12);
    await env.DB.prepare(
      "INSERT INTO users (id, name, phone, email, role, status, created_at) VALUES (?, ?, ?, '', 'member', 'active', ?)"
    ).bind(uid, name, phone, now()).run();
    user = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(uid).first();
  }

  const code = `DAMA-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${randomToken(3).replace(/[-_]/g, "").slice(0, 4).toUpperCase()}`;
  const id = randomToken(12);
  let result;
  try {
    result = await env.DB.prepare(
      `INSERT INTO registrations (id, event_id, user_id, code, status, amount, created_at, org_code)
       SELECT ?, ?, ?, ?, 'pending', ?, ?, ?
        WHERE (SELECT COUNT(*) FROM registrations WHERE event_id = ? AND status IN ('pending','confirmed')) < ?`
    ).bind(id, event.id, user.id, code, event.price, now(), String(b.org_code || "").trim().slice(0, 40),
           event.id, Number(event.capacity) || 0).run();
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) return fail("شما قبلاً در این رویداد ثبت‌نام کرده‌اید.", 409, "duplicate");
    throw e;
  }

  if (!result.meta || result.meta.changes === 0) return fail("ظرفیت این رویداد تکمیل شده است.", 409, "full");
  await env.DB.prepare("UPDATE events SET registered = registered + 1 WHERE id = ?").bind(event.id).run();
  await env.DB.prepare("INSERT INTO consents (id, user_id, doc_key, version, at, ip) VALUES (?, ?, 'terms', '1.0', ?, ?)")
    .bind(randomToken(10), user.id, now(), clientIp(request)).run();
  return ok({ registration_code: code, event: event.slug, status: "pending" });
}

export async function listRegistrations(env, request) {
  const session = await guard(env, request, "registration", "read");
  if (session.user.role === "org_admin") {
    const prof = await env.DB.prepare("SELECT * FROM org_profiles WHERE user_id = ? AND active = 1").bind(session.user.id).first();
    if (!prof) return ok([], { org: null });
    const { results } = await env.DB.prepare(
      `SELECT r.*, e.title AS event, u.name, u.phone FROM registrations r
         JOIN events e ON e.id = r.event_id JOIN users u ON u.id = r.user_id
        WHERE r.org_code = ? ORDER BY r.created_at DESC LIMIT 500`
    ).bind(prof.code).all();
    return ok(results, { org: prof });
  }
  const { results } = await env.DB.prepare(
    `SELECT r.id, r.code, r.status, r.amount, r.created_at, e.title AS event, u.name, u.phone
       FROM registrations r JOIN events e ON e.id = r.event_id JOIN users u ON u.id = r.user_id
      ORDER BY r.created_at DESC LIMIT 500`
  ).all();
  return ok(results);
}

export async function updateRegistration(env, request, params) {
  const session = await guard(env, request, "registration", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const status = oneOf(String(b.status), ["pending", "confirmed", "cancelled", "waitlist"], "وضعیت");
  const before = await env.DB.prepare("SELECT * FROM registrations WHERE id = ?").bind(params.id).first();
  if (!before) return fail("ثبت‌نام پیدا نشد.", 404, "not_found");
  await env.DB.prepare("UPDATE registrations SET status = ? WHERE id = ?").bind(status, params.id).run();
  if (status === "confirmed" && before.status !== "confirmed") await onRegistrationConfirmed(env, params.id);
  await audit(env, session.user, "registration.update", params.id, before, { status });
  return ok({ status });
}

/* ─────────────────────────────── پرداخت ─────────────────────────────── */
export async function createPayment(env, request, params) {
  const session = await guard(env, request, "payment", "read");
  requireCsrf(session, request);
  const reg = await env.DB.prepare("SELECT * FROM registrations WHERE id = ?").bind(params.id).first();
  if (!reg) return fail("ثبت‌نام پیدا نشد.", 404, "not_found");
  if (reg.status !== "pending") return fail("این ثبت‌نام در وضعیت قابل پرداخت نیست.", 409, "state");

  const idem = request.headers.get("Idempotency-Key") || "";
  if (idem.length < 8) return fail("کلید idempotency الزامی است.", 400, "idempotency_required");
  const existing = await env.DB.prepare("SELECT * FROM payments WHERE idempotency_key = ?").bind(idem).first();
  if (existing) return ok({ payment: existing, reused: true });

  const id = randomToken(12);
  await env.DB.prepare(
    "INSERT INTO payments (id, registration_id, provider, ref, amount, status, idempotency_key, created_at) VALUES (?, ?, 'bank-mehr', ?, ?, 'pending', ?, ?)"
  ).bind(id, reg.id, `REF-${randomToken(6)}`, reg.amount, idem, now()).run();
  await audit(env, session.user, "payment.create", id, null, { registration: reg.id, amount: reg.amount });
  return ok({ payment_id: id, amount: reg.amount, redirect_url: `${env.PUBLIC_ORIGIN || ""}/pay/${id}` });
}

export async function paymentCallback(env, request) {
  if (!env.PAYMENT_WEBHOOK_SECRET) return fail("درگاه هنوز پیکربندی نشده است.", 503, "payment_disabled");
  const b = await readJson(request);
  const payload = `${b.ref}|${b.status}|${b.amount}`;
  const expected = await hmacHex(env.PAYMENT_WEBHOOK_SECRET || "", payload);
  if (!safeEqual(expected, String(b.signature || ""))) return fail("امضای callback معتبر نیست.", 403, "signature");
  const p = await env.DB.prepare("SELECT * FROM payments WHERE ref = ?").bind(String(b.ref)).first();
  if (!p) return fail("تراکنش پیدا نشد.", 404, "not_found");
  if (p.status === "paid") return ok({ status: "paid", idempotent: true });
  const status = b.status === "success" ? "paid" : "failed";
  await env.DB.prepare("UPDATE payments SET status = ? WHERE id = ?").bind(status, p.id).run();
  if (status === "paid") {
    await env.DB.prepare("UPDATE registrations SET status = 'confirmed' WHERE id = ?").bind(p.registration_id).run();
    await onRegistrationConfirmed(env, p.registration_id);
  } else {
    await env.DB.prepare("UPDATE events SET registered = MAX(registered - 1, 0) WHERE id = (SELECT event_id FROM registrations WHERE id = ?)")
      .bind(p.registration_id).run();
  }
  return ok({ status });
}


/** تنظیمات عمومی برای اعمال روی سایت — بدون هیچ مقدار محرمانه. */
export async function publicSettings(env) {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
  const raw = {};
  for (const r of results) {
    try { raw[r.key] = JSON.parse(r.value); } catch { raw[r.key] = {}; }
  }
  const legal = raw.legal || {};
  const entity = raw.entity || {};
  const infra = raw.infra || {};
  const messaging = raw.messaging || {};
  return ok({
    legal: { paths: legal.paths || {}, redirects: legal.redirects || {} },
    entity: {
      legal_name: entity.legal_name || "",
      email: entity.email || "",
      phone: entity.phone || "",
      address: entity.address || "",
      website: entity.website || "",
      reg_number: entity.reg_number || "",
    },
    infra: { dama_domain: infra.dama_domain || "", up_domain: infra.up_domain || "" },
    messaging: { email_from: messaging.email_from || "", sms_sender: messaging.sms_sender || "" },
    updated_at: new Date().toISOString(),
  });
}

/* ─────────────────────────────── تنظیمات ─────────────────────────────── */
const SETTINGS_KEYS = ["cms", "legal", "infra", "payment", "messaging", "entity"];

export async function getSettings(env, request) {
  await guard(env, request, "settings", "read");
  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
  const data = {};
  for (const r of results) data[r.key] = JSON.parse(r.value);
  return ok(data);
}

export async function putSettings(env, request) {
  const session = await guard(env, request, "settings", "write");
  requireCsrf(session, request);
  const body = await readJson(request, 128 * 1024);
  const key = oneOf(String(body.section), SETTINGS_KEYS, "بخش");
  const value = body.value;
  if (!value || typeof value !== "object") return fail("مقدار بخش نامعتبر است.", 400, "validation");

  if (key === "legal") {
    const errs = validateLegalSettings(value);
    if (errs.length) failValidation(errs);
  }
  if (key === "infra") {
    const errs = [];
    if (!isDomain(value.dama_domain)) errs.push(["dama_domain", "دامنهٔ اصلی معتبر نیست."]);
    if (!isDomain(value.up_domain)) errs.push(["up_domain", "دامنهٔ داماپ معتبر نیست."]);
    if (!value.host_provider) errs.push(["host_provider", "ارائه‌دهندهٔ هاست الزامی است."]);
    if (!value.server_host) errs.push(["server_host", "میزبان سرور الزامی است."]);
    if (errs.length) failValidation(errs);
  }
  if (key === "entity") {
    const errs = [];
    if (!value.legal_name) errs.push(["legal_name", "نام حقوقی الزامی است."]);
    if (value.email && !isEmail(value.email)) errs.push(["email", "ایمیل معتبر نیست."]);
    if (errs.length) failValidation(errs);
  }

  const before = await env.DB.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first();
  await env.DB.prepare(
    `INSERT INTO settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
  ).bind(key, JSON.stringify(value), now(), session.user.id).run();
  await env.DB.prepare(
    "INSERT INTO settings_versions (key, value, at, by_id) VALUES (?, ?, ?, ?)"
  ).bind(key, JSON.stringify(value), now(), session.user.id).run();
  await audit(env, session.user, "settings.update", key, before ? JSON.parse(before.value) : null, value);
  return ok({ section: key, saved: true });
}

/* ─────────────────────────────── FAQ و اسناد حقوقی ─────────────────────────────── */
export async function listFaqPublic(env) {
  const { results } = await env.DB.prepare(
    "SELECT id, category, question, answer, popular FROM faq WHERE published = 1 ORDER BY category, sort_order"
  ).all();
  return ok(results);
}

export async function listFaq(env, request) {
  await guard(env, request, "faq", "read");
  const { results } = await env.DB.prepare("SELECT * FROM faq ORDER BY category, sort_order").all();
  return ok(results);
}

export async function saveFaq(env, request) {
  const session = await guard(env, request, "faq", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const id = b.id || randomToken(10);
  await env.DB.prepare(
    `INSERT INTO faq (id, category, question, answer, sort_order, published, popular, keywords)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET category = excluded.category, question = excluded.question,
       answer = excluded.answer, sort_order = excluded.sort_order, published = excluded.published,
       popular = excluded.popular, keywords = excluded.keywords`
  ).bind(id, str(b.category || "عمومی", { label: "دسته" }), str(b.question, { label: "پرسش" }),
         str(b.answer, { label: "پاسخ" }), Number(b.sort_order) || 0, bool(b.published) ? 1 : 0,
         bool(b.popular) ? 1 : 0, String(b.keywords || "")).run();
  await audit(env, session.user, "faq.save", id, null, { question: b.question });
  return ok({ id });
}

export async function deleteFaq(env, request, params) {
  const session = await guard(env, request, "faq", "write");
  requireCsrf(session, request);
  await env.DB.prepare("DELETE FROM faq WHERE id = ?").bind(params.id).run();
  await audit(env, session.user, "faq.delete", params.id, null, null);
  return ok({ deleted: true });
}

export async function listLegal(env, request) {
  await guard(env, request, "legal", "read");
  const { results } = await env.DB.prepare("SELECT * FROM legal_docs ORDER BY scope, key").all();
  return ok(results);
}

export async function saveLegal(env, request) {
  const session = await guard(env, request, "legal", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const scope = oneOf(String(b.scope), Object.keys(SITE_LEGAL_KEYS), "دامنه");
  const key = oneOf(String(b.key), SITE_LEGAL_KEYS[scope], "سند");
  if (!isPath(b.path)) return fail("مسیر سند معتبر نیست.", 400, "validation");
  const id = `${scope}:${key}`;
  const version = String(b.version || "1.0");
  await env.DB.prepare(
    `INSERT INTO legal_docs (id, scope, key, title, path, version, body, status, published_at, effective_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, path = excluded.path, version = excluded.version,
       body = excluded.body, status = excluded.status, effective_at = excluded.effective_at`
  ).bind(id, scope, key, str(b.title, { label: "عنوان" }), b.path, version,
         String(b.body || ""), oneOf(String(b.status || "draft"), ["draft", "published"], "وضعیت"),
         String(b.effective_at || "")).run();
  await audit(env, session.user, "legal.save", id, null, { version, status: b.status });
  return ok({ id, version });
}

export async function publishLegal(env, request, params) {
  const session = await guard(env, request, "legal", "publish");
  requireCsrf(session, request);
  const id = decodeURIComponent(params.id);
  await env.DB.prepare("UPDATE legal_docs SET status = 'published', published_at = ? WHERE id = ?").bind(now(), id).run();
  await audit(env, session.user, "legal.publish", id, null, { at: now() });
  return ok({ published: true });
}

export async function recordConsent(env, request) {
  const b = await readJson(request);
  const phone = normalizePhone(b.phone);
  if (!isPhone(phone)) return fail("شمارهٔ موبایل معتبر نیست.", 400, "validation");
  if (!isUrl(b.doc_url || "https://x")) return fail("نشانی سند معتبر نیست.", 400, "validation");
  const user = await env.DB.prepare("SELECT id FROM users WHERE phone = ?").bind(phone).first();
  await env.DB.prepare("INSERT INTO consents (id, user_id, doc_key, version, at, ip) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(randomToken(10), user?.id || null, String(b.doc_key || "terms"), String(b.version || "1.0"), now(), clientIp(request)).run();
  return ok({ recorded: true });
}

/* ─────────────────────────────── آمار و لاگ ─────────────────────────────── */
export async function stats(env, request) {
  await guard(env, request, "report", "read");
  const [users, events, regs, paid, faq, news, contacts, leads, openTickets, certs, seqs, chats, orders, subs] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE status='active'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM events"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM registrations"),
    env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS sum FROM payments WHERE status='paid'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM faq WHERE published=1"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM news WHERE status='published'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM crm_contacts"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM crm_leads WHERE stage NOT IN ('won','lost')"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM tickets WHERE status IN ('open','answered')"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM certificates WHERE revoked_at IS NULL"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM sequence_enrollments WHERE status = 'active'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM chat_sessions WHERE status = 'open'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'pending'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM submissions WHERE status = 'submitted'"),
  ]);
  return ok({
    users: users.results[0].n, events: events.results[0].n, registrations: regs.results[0].n,
    revenue: paid.results[0].sum, faq: faq.results[0].n, news: news.results[0].n,
    contacts: contacts.results[0].n, leads: leads.results[0].n,
    tickets: openTickets.results[0].n, certificates: certs.results[0].n,
    automation: seqs.results[0].n, chats: chats.results[0].n,
    orders: orders.results[0].n, submissions: subs.results[0].n,
  });
}

export async function listAudit(env, request) {
  await guard(env, request, "audit", "read");
  const { results } = await env.DB.prepare(
    "SELECT a.*, u.name AS actor FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.at DESC LIMIT 200"
  ).all();
  return ok(results);
}

export { audit, guard, jsonWithCookie };

/* ═══════════════════════════ فاز ۲: اخبار ═══════════════════════════ */
const newsView = (n) => {
  const { ecos, ...rest } = n;
  return { ...rest, ecosystems: String(ecos || "").split(",").filter(Boolean) };
};

const NEWS_SELECT = `SELECT n.*, (SELECT GROUP_CONCAT(ne.ecosystem_slug, ',') FROM news_ecosystems ne WHERE ne.news_id = n.id) AS ecos FROM news n`;

export async function listNewsPublic(env, request) {
  const url = new URL(request.url);
  const scope = url.searchParams.get("scope");
  const ecosystem = url.searchParams.get("ecosystem");
  const limit = Math.min(Number(url.searchParams.get("limit")) || 30, 50);
  const errs = [];
  if (scope && !["dama", "up"].includes(scope)) errs.push(["scope", "دامنهٔ خبر معتبر نیست."]);
  if (ecosystem && !ECOSYSTEM_SLUGS.includes(ecosystem)) errs.push(["ecosystem", "زیست‌بوم معتبر نیست."]);
  if (errs.length) failValidation(errs);

  const where = ["n.status = 'published'"];
  const binds = [];
  if (scope) { where.push("n.scope = ?"); binds.push(scope); }
  if (ecosystem) {
    where.push("EXISTS (SELECT 1 FROM news_ecosystems x WHERE x.news_id = n.id AND x.ecosystem_slug = ?)");
    binds.push(ecosystem);
  }
  const { results } = await env.DB.prepare(
    `${NEWS_SELECT} WHERE ${where.join(" AND ")} ORDER BY n.published_at DESC, n.created_at DESC LIMIT ?`
  ).bind(...binds, limit).all();
  const rows = results.map(newsView);
  const lang = normalizeLocale(url.searchParams.get("lang"));
  if (lang === "fa" || !rows.length) return ok(rows);
  const { results: trs } = await env.DB.prepare(
    `SELECT * FROM content_translations WHERE entity = 'news' AND locale = ? AND entity_id IN (${rows.map(() => "?").join(",")})`
  ).bind(lang, ...rows.map((r) => r.id)).all();
  return ok(rows.map((r) => withTranslation(r, trs.filter((t) => t.entity_id === r.id), lang, TRANSLATABLE.news)));
}

export async function getNewsPublic(env, request, params) {
  const row = await env.DB.prepare(`${NEWS_SELECT} WHERE n.slug = ? AND n.status = 'published'`).bind(params.slug).first();
  if (!row) return fail("خبر پیدا نشد.", 404, "not_found");
  const view = newsView(row);
  const lang = normalizeLocale(new URL(request.url).searchParams.get("lang"));
  if (lang === "fa") return ok(view);
  const { results: trs } = await env.DB.prepare(
    "SELECT * FROM content_translations WHERE entity = 'news' AND entity_id = ? AND locale = ?"
  ).bind(view.id, lang).all();
  return ok(withTranslation(view, trs, lang, TRANSLATABLE.news));
}

export async function listNews(env, request) {
  await guard(env, request, "news", "read");
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const scope = url.searchParams.get("scope");
  const where = ["1 = 1"];
  const binds = [];
  if (status && ["draft", "published", "archived"].includes(status)) { where.push("n.status = ?"); binds.push(status); }
  if (scope && ["dama", "up"].includes(scope)) { where.push("n.scope = ?"); binds.push(scope); }
  const { results } = await env.DB.prepare(
    `${NEWS_SELECT} WHERE ${where.join(" AND ")} ORDER BY n.created_at DESC LIMIT 300`
  ).bind(...binds).all();
  return ok(results.map(newsView), { ecosystems: ECOSYSTEM_SLUGS });
}

export async function saveNews(env, request) {
  const session = await guard(env, request, "news", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 128 * 1024);
  const errs = validateNews(b);
  if (errs.length) failValidation(errs);
  const ecos = ecosystemsOf(b.ecosystems || []);
  const id = b.id || randomToken(12);
  const status = oneOf(String(b.status || "draft"), ["draft", "published", "archived"], "وضعیت");
  if (status === "published" && !can(session.user.role, "news", "publish")) {
    return fail("برای انتشار خبر مجوز ندارید.", 403, "forbidden");
  }
  try {
    await env.DB.prepare(
      `INSERT INTO news (id, slug, title, summary, body, scope, category, seo_title, seo_desc, status, sort_order, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, title = excluded.title, summary = excluded.summary,
         body = excluded.body, scope = excluded.scope, category = excluded.category, seo_title = excluded.seo_title,
         seo_desc = excluded.seo_desc, status = excluded.status, sort_order = excluded.sort_order,
         published_at = excluded.published_at, updated_at = excluded.updated_at`
    ).bind(id, String(b.slug).trim(), str(b.title, { label: "عنوان" }), String(b.summary || ""),
           String(b.body || ""), String(b.scope || "dama"), str(b.category || "اخبار", { label: "دسته" }),
           String(b.seo_title || ""), String(b.seo_desc || ""), status, Number(b.sort_order) || 0,
           status === "published" ? (b.published_at || now()) : null, now(), now()).run();
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) return fail("این کد خبر تکراری است.", 409, "duplicate");
    throw e;
  }
  await env.DB.prepare("DELETE FROM news_ecosystems WHERE news_id = ?").bind(id).run();
  for (const s of ecos) {
    await env.DB.prepare("INSERT OR IGNORE INTO news_ecosystems (news_id, ecosystem_slug) VALUES (?, ?)").bind(id, s).run();
  }
  await audit(env, session.user, b.id ? "news.update" : "news.create", id, null, { slug: b.slug, status, ecosystems: ecos });
  return ok({ id, slug: b.slug, status, ecosystems: ecos });
}

export async function publishNews(env, request, params) {
  const session = await guard(env, request, "news", "publish");
  requireCsrf(session, request);
  const before = await env.DB.prepare("SELECT id, status, published_at FROM news WHERE id = ?").bind(params.id).first();
  if (!before) return fail("خبر پیدا نشد.", 404, "not_found");
  await env.DB.prepare("UPDATE news SET status = 'published', published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ?")
    .bind(now(), now(), params.id).run();
  await audit(env, session.user, "news.publish", params.id, before, { status: "published" });
  return ok({ published: true });
}

export async function archiveNews(env, request, params) {
  const session = await guard(env, request, "news", "publish");
  requireCsrf(session, request);
  const before = await env.DB.prepare("SELECT id, status FROM news WHERE id = ?").bind(params.id).first();
  if (!before) return fail("خبر پیدا نشد.", 404, "not_found");
  await env.DB.prepare("UPDATE news SET status = 'archived', updated_at = ? WHERE id = ?").bind(now(), params.id).run();
  await audit(env, session.user, "news.archive", params.id, before, { status: "archived" });
  return ok({ archived: true });
}

/* ═══════════════════════════ فاز ۲: CRM ═══════════════════════════ */
const contactView = (c) => ({ ...c, tags: String(c.tags || "").split(",").filter(Boolean) });

export async function listContacts(env, request) {
  await guard(env, request, "crm", "read");
  const url = new URL(request.url);
  const q = String(url.searchParams.get("q") || "").trim();
  const where = ["1 = 1"];
  const binds = [];
  if (q) {
    where.push("(c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR c.org_name LIKE ?)");
    const like = `%${q}%`;
    binds.push(like, like, like, like);
  }
  const { results } = await env.DB.prepare(
    `SELECT c.*, (SELECT GROUP_CONCAT(t.name, ',') FROM crm_contact_tags ct JOIN crm_tags t ON t.id = ct.tag_id WHERE ct.contact_id = c.id) AS tags
       FROM crm_contacts c WHERE ${where.join(" AND ")} ORDER BY c.created_at DESC LIMIT 500`
  ).bind(...binds).all();
  return ok(results.map(contactView), { lifecycles: LIFECYCLES, stages: LEAD_STAGES });
}

export async function saveContact(env, request) {
  const session = await guard(env, request, "crm", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = validateContact(b);
  if (errs.length) failValidation(errs);
  const phone = normalizePhone(b.phone);
  const id = b.id || randomToken(12);
  const lifecycle = oneOf(String(b.lifecycle || "lead"), LIFECYCLES, "وضعیت چرخهٔ حیات");
  try {
    await env.DB.prepare(
      `INSERT INTO crm_contacts (id, name, phone, email, org_name, role_title, lifecycle, consent_marketing, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, phone = excluded.phone, email = excluded.email,
         org_name = excluded.org_name, role_title = excluded.role_title, lifecycle = excluded.lifecycle,
         consent_marketing = excluded.consent_marketing, notes = excluded.notes, updated_at = excluded.updated_at`
    ).bind(id, str(b.name, { label: "نام" }), phone, String(b.email || "").trim(), String(b.org_name || ""),
           String(b.role_title || ""), lifecycle, bool(b.consent_marketing) ? 1 : 0,
           String(b.notes || ""), now(), now()).run();
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) return fail("مخاطبی با این شماره از قبل وجود دارد.", 409, "duplicate");
    throw e;
  }
  if (Array.isArray(b.tags)) {
    await env.DB.prepare("DELETE FROM crm_contact_tags WHERE contact_id = ?").bind(id).run();
    for (const name of b.tags) {
      const tag = String(name || "").trim();
      if (!tag) continue;
      const tid = randomToken(10);
      await env.DB.prepare("INSERT OR IGNORE INTO crm_tags (id, name) VALUES (?, ?)").bind(tid, tag).run();
      const row = await env.DB.prepare("SELECT id FROM crm_tags WHERE name = ?").bind(tag).first();
      await env.DB.prepare("INSERT OR IGNORE INTO crm_contact_tags (contact_id, tag_id) VALUES (?, ?)").bind(id, row.id).run();
    }
  }
  await audit(env, session.user, b.id ? "crm.contact.update" : "crm.contact.create", id, null, { phone, lifecycle });
  return ok({ id });
}

export async function deleteContact(env, request, params) {
  const session = await guard(env, request, "crm", "delete");
  requireCsrf(session, request);
  const before = await env.DB.prepare("SELECT id, name, phone FROM crm_contacts WHERE id = ?").bind(params.id).first();
  if (!before) return fail("مخاطب پیدا نشد.", 404, "not_found");
  await env.DB.prepare("DELETE FROM crm_contacts WHERE id = ?").bind(params.id).run();
  await audit(env, session.user, "crm.contact.delete", params.id, before, null);
  return ok({ deleted: true });
}

export async function listLeads(env, request) {
  await guard(env, request, "crm", "read");
  const { results } = await env.DB.prepare(
    `SELECT l.*, c.name AS contact_name, c.phone FROM crm_leads l JOIN crm_contacts c ON c.id = l.contact_id
      ORDER BY l.updated_at DESC, l.created_at DESC LIMIT 300`
  ).all();
  return ok(results, { stages: LEAD_STAGES });
}

export async function saveLead(env, request) {
  const session = await guard(env, request, "crm", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = [];
  if (!b.contact_id) errs.push(["contact_id", "انتخاب مخاطب الزامی است."]);
  if (!String(b.title || "").trim()) errs.push(["title", "عنوان فرصت الزامی است."]);
  const stage = oneOf(String(b.stage || "new"), LEAD_STAGES, "مرحله");
  if (errs.length) failValidation(errs);
  const contact = await env.DB.prepare("SELECT id FROM crm_contacts WHERE id = ?").bind(b.contact_id).first();
  if (!contact) return fail("مخاطب پیدا نشد.", 404, "not_found");
  const id = b.id || randomToken(12);
  await env.DB.prepare(
    `INSERT INTO crm_leads (id, contact_id, title, org_name, source, stage, value, owner, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, org_name = excluded.org_name, source = excluded.source,
       stage = excluded.stage, value = excluded.value, owner = excluded.owner, updated_at = excluded.updated_at`
  ).bind(id, b.contact_id, str(b.title, { label: "عنوان" }), String(b.org_name || ""), String(b.source || ""),
         stage, Math.max(0, Number(b.value) || 0), String(b.owner || ""), now(), now()).run();
  if (!b.id) await enrollForTrigger(env, "lead_created", b.contact_id);
  await audit(env, session.user, b.id ? "crm.lead.update" : "crm.lead.create", id, null, { stage });
  return ok({ id, stage });
}

export async function updateLead(env, request, params) {
  const session = await guard(env, request, "crm", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const before = await env.DB.prepare("SELECT * FROM crm_leads WHERE id = ?").bind(params.id).first();
  if (!before) return fail("فرصت پیدا نشد.", 404, "not_found");
  const stage = b.stage !== undefined ? oneOf(String(b.stage), LEAD_STAGES, "مرحله") : before.stage;
  const value = b.value !== undefined ? Math.max(0, Number(b.value) || 0) : before.value;
  await env.DB.prepare("UPDATE crm_leads SET stage = ?, value = ?, updated_at = ? WHERE id = ?").bind(stage, value, now(), params.id).run();
  await audit(env, session.user, "crm.lead.update", params.id, before, { stage, value });
  return ok({ stage, value });
}

export async function listActivities(env, request) {
  await guard(env, request, "crm", "read");
  const url = new URL(request.url);
  const contact = url.searchParams.get("contact_id");
  const where = contact ? "WHERE a.contact_id = ?" : "";
  const binds = contact ? [contact] : [];
  const { results } = await env.DB.prepare(
    `SELECT a.*, u.name AS actor_name FROM crm_activities a LEFT JOIN users u ON u.id = a.actor_id
      ${where} ORDER BY a.at DESC LIMIT 300`
  ).bind(...binds).all();
  return ok(results);
}

export async function addActivity(env, request) {
  const session = await guard(env, request, "crm", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = [];
  if (!b.contact_id) errs.push(["contact_id", "انتخاب مخاطب الزامی است."]);
  if (!String(b.body || "").trim()) errs.push(["body", "متن یادداشت الزامی است."]);
  const kind = oneOf(String(b.kind || "note"), ["note", "call", "email", "meeting", "ticket"], "نوع فعالیت");
  if (errs.length) failValidation(errs);
  const id = randomToken(12);
  await env.DB.prepare(
    "INSERT INTO crm_activities (id, contact_id, lead_id, kind, body, at, actor_id) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(id, b.contact_id, b.lead_id || null, kind, String(b.body), now(), session.user.id).run();
  await audit(env, session.user, "crm.activity.create", id, null, { contact_id: b.contact_id, kind });
  return ok({ id });
}

/* ═══════════════════════════ فاز ۲: کمپین ═══════════════════════════ */
export async function listCampaigns(env, request) {
  await guard(env, request, "campaign", "read");
  const { results } = await env.DB.prepare(
    `SELECT c.*,
      (SELECT COUNT(*) FROM campaign_recipients r WHERE r.campaign_id = c.id) AS total,
      (SELECT COUNT(*) FROM campaign_recipients r WHERE r.campaign_id = c.id AND r.status IN ('sent','opened','clicked')) AS delivered,
      (SELECT COUNT(*) FROM campaign_recipients r WHERE r.campaign_id = c.id AND r.status = 'opened') AS opened,
      (SELECT COUNT(*) FROM campaign_recipients r WHERE r.campaign_id = c.id AND r.status = 'clicked') AS clicked
     FROM campaigns c ORDER BY c.created_at DESC LIMIT 200`
  ).all();
  return ok(results, { channels: CAMPAIGN_CHANNELS, lifecycles: LIFECYCLES });
}

export async function saveCampaign(env, request) {
  const session = await guard(env, request, "campaign", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = validateCampaign(b);
  if (errs.length) failValidation(errs);
  const id = b.id || randomToken(12);
  const channel = oneOf(String(b.channel || "email"), CAMPAIGN_CHANNELS, "کانال");
  const status = oneOf(String(b.status || "draft"), ["draft", "scheduled", "cancelled"], "وضعیت");
  await env.DB.prepare(
    `INSERT INTO campaigns (id, name, channel, subject, body, segment_tag, segment_lifecycle, status, scheduled_at, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, channel = excluded.channel, subject = excluded.subject,
       body = excluded.body, segment_tag = excluded.segment_tag, segment_lifecycle = excluded.segment_lifecycle,
       status = excluded.status, scheduled_at = excluded.scheduled_at`
  ).bind(id, str(b.name, { label: "نام" }), channel, String(b.subject || ""), String(b.body || ""),
         String(b.segment_tag || ""), String(b.segment_lifecycle || ""), status, String(b.scheduled_at || ""),
         session.user.id, now()).run();
  await audit(env, session.user, b.id ? "campaign.update" : "campaign.create", id, null, { channel, status });
  return ok({ id, status });
}

export async function sendCampaign(env, request, params) {
  const session = await guard(env, request, "campaign", "send");
  requireCsrf(session, request);
  const c = await env.DB.prepare("SELECT * FROM campaigns WHERE id = ?").bind(params.id).first();
  if (!c) return fail("کمپین پیدا نشد.", 404, "not_found");
  if (c.status === "sent" || c.status === "sending") return fail("این کمپین قبلاً ارسال شده است.", 409, "already_sent");

  const where = ["c.consent_marketing = 1"];
  const binds = [];
  let join = "";
  if (c.segment_tag) {
    join = "JOIN crm_contact_tags ct ON ct.contact_id = c.id JOIN crm_tags t ON t.id = ct.tag_id";
    where.push("t.name = ?");
    binds.push(c.segment_tag);
  }
  if (c.segment_lifecycle) { where.push("c.lifecycle = ?"); binds.push(c.segment_lifecycle); }
  const { results: audience } = await env.DB.prepare(
    `SELECT DISTINCT c.* FROM crm_contacts c ${join} WHERE ${where.join(" AND ")} LIMIT 200`
  ).bind(...binds).all();

  await env.DB.prepare("UPDATE campaigns SET status = 'sending' WHERE id = ?").bind(c.id).run();
  let sent = 0, failed = 0;
  for (const person of audience) {
    const rid = randomToken(10);
    await env.DB.prepare(
      "INSERT OR IGNORE INTO campaign_recipients (id, campaign_id, contact_id, status) VALUES (?, ?, ?, 'queued')"
    ).bind(rid, c.id, person.id).run();
    try {
      if (c.channel === "email" || c.channel === "newsletter") {
        if (!person.email) throw new Error("no_email");
        await sendEmail(env, person.email, c.subject || c.name, c.body);
      } else if (c.channel === "sms") {
        await sendSms(env, person.phone, c.body);
      }
      await env.DB.prepare("UPDATE campaign_recipients SET status = 'sent', at = ? WHERE campaign_id = ? AND contact_id = ?")
        .bind(now(), c.id, person.id).run();
      sent++;
    } catch (e) {
      await env.DB.prepare("UPDATE campaign_recipients SET status = 'failed', at = ? WHERE campaign_id = ? AND contact_id = ?")
        .bind(now(), c.id, person.id).run();
      failed++;
    }
  }
  await env.DB.prepare("UPDATE campaigns SET status = 'sent', sent_at = ? WHERE id = ?").bind(now(), c.id).run();
  await audit(env, session.user, "campaign.send", c.id, null, { sent, failed });
  return ok({ sent, failed, audience: audience.length });
}

/* ═══════════════════════════ فاز ۲: تیکت ═══════════════════════════ */
export async function createTicketPublic(env, request) {
  const rl = await rateLimit(env, `ticket:${clientIp(request)}`, 5, 600);
  if (!rl.allowed) return fail("درخواست بیش از حد. کمی بعد دوباره امتحان کنید.", 429, "rate_limited");
  const b = await readJson(request, 32 * 1024);
  const errs = validateTicket(b, { requireContact: true });
  if (errs.length) failValidation(errs);
  const phone = normalizePhone(b.phone);
  let contact = await env.DB.prepare("SELECT id FROM crm_contacts WHERE phone = ?").bind(phone).first();
  if (!contact) {
    const cid = randomToken(12);
    await env.DB.prepare(
      "INSERT INTO crm_contacts (id, name, phone, email, lifecycle, consent_marketing, created_at) VALUES (?, ?, ?, ?, 'lead', 0, ?)"
    ).bind(cid, str(b.name, { label: "نام" }), phone, String(b.email || "").trim(), now()).run();
    contact = { id: cid };
  }
  const category = oneOf(String(b.category || "عمومی"), TICKET_CATEGORIES, "دسته");
  const priority = oneOf(String(b.priority || "normal"), TICKET_PRIORITIES, "اولویت");
  const id = randomToken(12);
  const code = `TKT-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${randomToken(3).replace(/[-_]/g, "").slice(0, 4).toUpperCase()}`;
  await env.DB.prepare(
    `INSERT INTO tickets (id, code, subject, category, priority, status, requester_name, requester_phone, contact_id, created_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)`
  ).bind(id, code, str(b.subject, { label: "موضوع" }), category, priority, str(b.name, { label: "نام" }), phone, contact.id, now()).run();
  await env.DB.prepare("INSERT INTO ticket_messages (id, ticket_id, from_role, body, at) VALUES (?, ?, 'user', ?, ?)")
    .bind(randomToken(12), id, String(b.body), now()).run();
  await enrollForTrigger(env, "ticket_created", contact.id);
  await audit(env, null, "ticket.create", id, null, { code, category });
  return ok({ ticket_code: code, status: "open" });
}

export async function listTickets(env, request) {
  await guard(env, request, "ticket", "read");
  const { results } = await env.DB.prepare(
    `SELECT t.*, (SELECT COUNT(*) FROM ticket_messages m WHERE m.ticket_id = t.id) AS messages
       FROM tickets t ORDER BY t.created_at DESC LIMIT 300`
  ).all();
  return ok(results, { categories: TICKET_CATEGORIES, priorities: TICKET_PRIORITIES, statuses: TICKET_STATUSES });
}

export async function getTicket(env, request, params) {
  await guard(env, request, "ticket", "read");
  const t = await env.DB.prepare("SELECT * FROM tickets WHERE id = ?").bind(params.id).first();
  if (!t) return fail("تیکت پیدا نشد.", 404, "not_found");
  const { results } = await env.DB.prepare("SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY at ASC").bind(params.id).all();
  return ok({ ticket: t, messages: results });
}

export async function updateTicket(env, request, params) {
  const session = await guard(env, request, "ticket", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const before = await env.DB.prepare("SELECT * FROM tickets WHERE id = ?").bind(params.id).first();
  if (!before) return fail("تیکت پیدا نشد.", 404, "not_found");
  const status = b.status !== undefined ? oneOf(String(b.status), TICKET_STATUSES, "وضعیت") : before.status;
  const priority = b.priority !== undefined ? oneOf(String(b.priority), TICKET_PRIORITIES, "اولویت") : before.priority;
  const assignee = b.assignee !== undefined ? String(b.assignee) : before.assignee;
  const firstResponse = before.first_response_at || (status !== "open" ? now() : null);
  const resolved = before.resolved_at || (status === "resolved" || status === "closed" ? now() : null);
  await env.DB.prepare(
    "UPDATE tickets SET status = ?, priority = ?, assignee = ?, first_response_at = ?, resolved_at = ?, updated_at = ? WHERE id = ?"
  ).bind(status, priority, assignee, firstResponse, resolved, now(), params.id).run();
  await audit(env, session.user, "ticket.update", params.id, before, { status, priority });
  return ok({ status, priority, assignee });
}

export async function replyTicket(env, request, params) {
  const session = await guard(env, request, "ticket", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  if (!String(b.body || "").trim()) failValidation([["body", "متن پاسخ الزامی است."]]);
  const t = await env.DB.prepare("SELECT * FROM tickets WHERE id = ?").bind(params.id).first();
  if (!t) return fail("تیکت پیدا نشد.", 404, "not_found");
  await env.DB.prepare("INSERT INTO ticket_messages (id, ticket_id, from_role, body, at, actor_id) VALUES (?, ?, 'agent', ?, ?, ?)")
    .bind(randomToken(12), params.id, String(b.body), now(), session.user.id).run();
  const firstResponse = t.first_response_at || now();
  await env.DB.prepare("UPDATE tickets SET status = 'answered', first_response_at = ?, updated_at = ? WHERE id = ?")
    .bind(firstResponse, now(), params.id).run();
  await audit(env, session.user, "ticket.reply", params.id, null, { at: now() });
  return ok({ replied: true });
}

/* ═══════════════════════════ فاز ۲: گواهی ═══════════════════════════ */
export async function listCertificates(env, request) {
  await guard(env, request, "certificate", "read");
  const { results } = await env.DB.prepare(
    `SELECT c.*, r.code AS registration_code, e.title AS event, u.name
       FROM certificates c JOIN registrations r ON r.id = c.registration_id
       JOIN events e ON e.id = r.event_id JOIN users u ON u.id = r.user_id
      ORDER BY c.issued_at DESC LIMIT 300`
  ).all();
  return ok(results, { events: [] });
}

export async function issueCertificate(env, request) {
  const session = await guard(env, request, "certificate", "issue");
  requireCsrf(session, request);
  const b = await readJson(request);
  if (!b.registration_id) failValidation([["registration_id", "انتخاب ثبت‌نام الزامی است."]]);
  const reg = await env.DB.prepare(
    `SELECT r.*, e.title AS event FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.id = ?`
  ).bind(b.registration_id).first();
  if (!reg) return fail("ثبت‌نام پیدا نشد.", 404, "not_found");
  if (reg.status !== "confirmed") return fail("گواهی فقط برای ثبت‌نام تأییدشده صادر می‌شود.", 409, "not_confirmed");
  const existing = await env.DB.prepare("SELECT * FROM certificates WHERE registration_id = ?").bind(reg.id).first();
  if (existing) return fail("برای این ثبت‌نام قبلاً گواهی صادر شده است.", 409, "duplicate");

  const y2 = String(new Date().getFullYear()).slice(2);
  const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM certificates").first();
  const serial = certificateSerial(y2, Number(n) + 1);
  const verify = randomToken(10);
  const id = randomToken(12);
  await env.DB.prepare(
    "INSERT INTO certificates (id, registration_id, serial, verify_code, title, issued_at, issued_by) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(id, reg.id, serial, verify, String(b.title || `گواهی حضور در ${reg.event}`), now(), session.user.id).run();
  await audit(env, session.user, "certificate.issue", id, null, { serial, registration_id: reg.id });
  return ok({ id, serial, verify_code: verify });
}

export async function revokeCertificate(env, request, params) {
  const session = await guard(env, request, "certificate", "revoke");
  requireCsrf(session, request);
  const before = await env.DB.prepare("SELECT * FROM certificates WHERE id = ?").bind(params.id).first();
  if (!before) return fail("گواهی پیدا نشد.", 404, "not_found");
  await env.DB.prepare("UPDATE certificates SET revoked_at = ?, revoke_reason = ? WHERE id = ?")
    .bind(now(), String((await readJson(request)).reason || ""), params.id).run();
  await audit(env, session.user, "certificate.revoke", params.id, before, { revoked_at: now() });
  return ok({ revoked: true });
}

export async function verifyCertificate(env, request, params) {
  const row = await env.DB.prepare(
    `SELECT c.*, e.title AS event, u.name FROM certificates c
       JOIN registrations r ON r.id = c.registration_id JOIN events e ON e.id = r.event_id
       JOIN users u ON u.id = r.user_id WHERE c.verify_code = ?`
  ).bind(params.code).first();
  if (!row) return ok({ valid: false });
  return ok({
    valid: !row.revoked_at, serial: row.serial, title: row.title, event: row.event,
    name: row.name, issued_at: row.issued_at, revoked_at: row.revoked_at,
  });
}

/* ═══════════════════════════ فاز ۳: اتوماسیون پیام ═══════════════════════════ */

/** ثبت مخاطب در توالی‌های فعال یک رویداد؛ تکراری ثبت نمی‌شود. */
async function enrollForTrigger(env, trigger, contactId, vars = {}) {
  if (!contactId) return [];
  const { results: seqs } = await env.DB.prepare(
    "SELECT * FROM message_sequences WHERE trigger = ? AND active = 1"
  ).bind(trigger).all();
  const enrolled = [];
  for (const seq of seqs) {
    const contact = await env.DB.prepare("SELECT * FROM crm_contacts WHERE id = ?").bind(contactId).first();
    if (!contact) continue;
    if (seq.audience === "consented" && !contact.consent_marketing) continue;
    const first = await env.DB.prepare(
      "SELECT delay_hours FROM sequence_steps WHERE sequence_id = ? ORDER BY step_no ASC LIMIT 1"
    ).bind(seq.id).first();
    if (!first) continue;
    const at = now();
    const nextAt = sequenceDueAt(at, first.delay_hours);
    const res = await env.DB.prepare(
      `INSERT OR IGNORE INTO sequence_enrollments (id, sequence_id, contact_id, status, current_step, next_at, enrolled_at)
       VALUES (?, ?, ?, 'active', 0, ?, ?)`
    ).bind(randomToken(12), seq.id, contactId, nextAt, at).run();
    if (res.meta && res.meta.changes > 0) enrolled.push({ sequence_id: seq.id, next_at: nextAt, vars });
  }
  return enrolled;
}

async function deliverMessage(env, channel, contact, subject, body) {
  if (channel === "email") {
    if (!contact.email) return { ok: false, error: "no_email" };
    await sendEmail(env, contact.email, subject || "داما", body);
    return { ok: true };
  }
  if (channel === "sms") {
    await sendSms(env, contact.phone, body);
    return { ok: true };
  }
  return { ok: true }; // onsite: فقط در صندوق داخلی ثبت می‌شود
}

/** امتیاز باشگاه مشتریان با کلید یکتا برای جلوگیری از تکرار. */
async function awardPoints(env, contactId, points, reason, ref = "", note = "") {
  const p = Math.max(0, Math.floor(Number(points) || 0));
  if (!contactId || !p) return false;
  const res = await env.DB.prepare(
    "INSERT OR IGNORE INTO loyalty_points (id, contact_id, points, reason, ref, note, at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(randomToken(12), contactId, p, reason, ref, note, now()).run();
  return Boolean(res.meta && res.meta.changes > 0);
}

async function contactIdForUser(env, userId) {
  const u = await env.DB.prepare("SELECT phone FROM users WHERE id = ?").bind(userId).first();
  if (!u || !u.phone) return null;
  const c = await env.DB.prepare("SELECT id FROM crm_contacts WHERE phone = ?").bind(u.phone).first();
  return c ? c.id : null;
}

/** پس از تأیید ثبت‌نام: امتیاز باشگاه و شروع توالی پیام. */
async function onRegistrationConfirmed(env, registrationId) {
  const reg = await env.DB.prepare("SELECT * FROM registrations WHERE id = ?").bind(registrationId).first();
  if (!reg) return;
  const cid = await contactIdForUser(env, reg.user_id);
  if (!cid) return;
  await awardPoints(env, cid, POINT_RULES.registration_confirmed, "registration_confirmed", reg.id, "ثبت‌نام تأییدشده");
  await enrollForTrigger(env, "registration_confirmed", cid, { event: reg.event_id });
}

export async function listSequences(env, request) {
  await guard(env, request, "automation", "read");
  const { results: seqs } = await env.DB.prepare("SELECT * FROM message_sequences ORDER BY created_at DESC LIMIT 100").all();
  const { results: steps } = await env.DB.prepare("SELECT * FROM sequence_steps ORDER BY sequence_id, step_no").all();
  const { results: counts } = await env.DB.prepare(
    `SELECT sequence_id, status, COUNT(*) AS n FROM sequence_enrollments GROUP BY sequence_id, status`
  ).all();
  const out = seqs.map((s) => {
    const c = counts.filter((x) => x.sequence_id === s.id);
    const count = (st) => c.filter((x) => x.status === st).reduce((a, b) => a + b.n, 0);
    return {
      ...s,
      active: Boolean(s.active),
      steps: steps.filter((x) => x.sequence_id === s.id),
      enrolled: count("active") + count("done") + count("stopped"),
      active_enrollments: count("active"),
      done: count("done"),
    };
  });
  return ok(out, { triggers: SEQUENCE_TRIGGERS, channels: MESSAGE_CHANNELS, audiences: SEQUENCE_AUDIENCES });
}

export async function saveSequence(env, request) {
  const session = await guard(env, request, "automation", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 64 * 1024);
  const errs = validateSequence(b);
  if (errs.length) failValidation(errs);
  const id = b.id || randomToken(12);
  const trigger = oneOf(String(b.trigger || "manual"), SEQUENCE_TRIGGERS, "رویداد شروع");
  const channel = oneOf(String(b.channel || "email"), MESSAGE_CHANNELS, "کانال");
  const audience = oneOf(String(b.audience || "consented"), SEQUENCE_AUDIENCES, "مخاطب");
  const exists = b.id ? await env.DB.prepare("SELECT id FROM message_sequences WHERE id = ?").bind(id).first() : null;
  await env.DB.prepare(
    `INSERT INTO message_sequences (id, name, trigger, channel, audience, active, description, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, trigger = excluded.trigger, channel = excluded.channel,
       audience = excluded.audience, active = excluded.active, description = excluded.description, updated_at = excluded.updated_at`
  ).bind(id, str(b.name, { label: "نام" }), trigger, channel, audience, bool(b.active) ? 1 : 0,
         String(b.description || ""), session.user.id, now(), now()).run();
  if (exists) await env.DB.prepare("DELETE FROM sequence_steps WHERE sequence_id = ?").bind(id).run();
  const steps = (b.steps || []).slice(0, 10);
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    await env.DB.prepare(
      "INSERT INTO sequence_steps (id, sequence_id, step_no, delay_hours, subject, body) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(randomToken(10), id, i + 1, Math.max(0, Math.floor(Number(st.delay_hours) || 0)),
           String(st.subject || ""), String(st.body || "")).run();
  }
  await audit(env, session.user, exists ? "automation.update" : "automation.create", id, null, { trigger, channel, steps: steps.length });
  return ok({ id, steps: steps.length });
}

export async function deleteSequence(env, request, params) {
  const session = await guard(env, request, "automation", "write");
  requireCsrf(session, request);
  const before = await env.DB.prepare("SELECT * FROM message_sequences WHERE id = ?").bind(params.id).first();
  if (!before) return fail("توالی پیدا نشد.", 404, "not_found");
  await env.DB.prepare("DELETE FROM message_sequences WHERE id = ?").bind(params.id).run();
  await audit(env, session.user, "automation.delete", params.id, before, null);
  return ok({ deleted: true });
}

export async function enrollInSequence(env, request, params) {
  const session = await guard(env, request, "automation", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const contactId = String(b.contact_id || "").trim();
  if (!contactId) failValidation([["contact_id", "انتخاب مخاطب الزامی است."]]);
  const seq = await env.DB.prepare("SELECT * FROM message_sequences WHERE id = ?").bind(params.id).first();
  if (!seq) return fail("توالی پیدا نشد.", 404, "not_found");
  const contact = await env.DB.prepare("SELECT * FROM crm_contacts WHERE id = ?").bind(contactId).first();
  if (!contact) return fail("مخاطب پیدا نشد.", 404, "not_found");
  if (seq.audience === "consented" && !contact.consent_marketing) {
    return fail("این مخاطب رضایت دریافت پیام بازاریابی ندارد.", 409, "no_consent");
  }
  const first = await env.DB.prepare(
    "SELECT delay_hours FROM sequence_steps WHERE sequence_id = ? ORDER BY step_no ASC LIMIT 1"
  ).bind(seq.id).first();
  const at = now();
  const nextAt = sequenceDueAt(at, first?.delay_hours || 0);
  await env.DB.prepare(
    `INSERT INTO sequence_enrollments (id, sequence_id, contact_id, status, current_step, next_at, enrolled_at)
     VALUES (?, ?, ?, 'active', 0, ?, ?)
     ON CONFLICT(sequence_id, contact_id) DO UPDATE SET status = 'active', current_step = 0, next_at = excluded.next_at,
       enrolled_at = excluded.enrolled_at, completed_at = NULL`
  ).bind(randomToken(12), seq.id, contactId, nextAt, at).run();
  await audit(env, session.user, "automation.enroll", seq.id, null, { contact_id: contactId });
  return ok({ enrolled: true, next_at: nextAt });
}

/** اجرای مراحل سررسیده — مشترک بین دکمهٔ پنل و Cron Trigger. */
async function processDueAutomation(env, dryRun = false) {
  const at = now();
  const { results: due } = await env.DB.prepare(
    `SELECT e.*, s.channel, s.trigger, c.name AS contact_name, c.phone, c.email, c.consent_marketing
       FROM sequence_enrollments e
       JOIN message_sequences s ON s.id = e.sequence_id
       JOIN crm_contacts c ON c.id = e.contact_id
      WHERE e.status = 'active' AND e.next_at IS NOT NULL AND e.next_at <= ? AND s.active = 1
      ORDER BY e.next_at ASC LIMIT 50`
  ).bind(at).all();

  let sent = 0, failed = 0, advanced = 0;
  for (const row of due) {
    if (row.audience === "consented" && !row.consent_marketing) {
      await env.DB.prepare("UPDATE sequence_enrollments SET status = 'stopped' WHERE id = ?").bind(row.id).run();
      continue;
    }
    const { results: steps } = await env.DB.prepare(
      "SELECT * FROM sequence_steps WHERE sequence_id = ? ORDER BY step_no ASC"
    ).bind(row.sequence_id).all();
    const step = steps[row.current_step];
    if (!step) {
      await env.DB.prepare("UPDATE sequence_enrollments SET status = 'done', completed_at = ? WHERE id = ?").bind(at, row.id).run();
      continue;
    }
    const vars = { name: row.contact_name, phone: row.phone, email: row.email };
    const body = renderTemplate(step.body, vars);
    const subject = renderTemplate(step.subject, vars);
    if (dryRun) { advanced++; continue; }
    const out = await deliverMessage(env, row.channel, row, subject, body);
    await env.DB.prepare(
      "INSERT INTO sequence_messages (id, enrollment_id, step_no, channel, subject, body, status, at, error) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(randomToken(12), row.id, step.step_no, row.channel, subject, body, out.ok ? "sent" : "failed", at, out.error || "").run();
    out.ok ? sent++ : failed++;
    const nextStep = steps[row.current_step + 1];
    if (nextStep) {
      const nextAt = sequenceDueAt(row.enrolled_at, nextStep.delay_hours);
      await env.DB.prepare("UPDATE sequence_enrollments SET current_step = current_step + 1, next_at = ? WHERE id = ?")
        .bind(nextAt, row.id).run();
    } else {
      await env.DB.prepare("UPDATE sequence_enrollments SET current_step = current_step + 1, status = 'done', completed_at = ? WHERE id = ?")
        .bind(at, row.id).run();
    }
    advanced++;
  }
  return { due: due.length, sent, failed, advanced, dry_run: dryRun };
}

export async function runAutomation(env, request) {
  const session = await guard(env, request, "automation", "run");
  requireCsrf(session, request);
  const b = await readJson(request);
  const out = await processDueAutomation(env, bool(b.dry_run));
  await audit(env, session.user, "automation.run", "sequence", null, { due: out.due, sent: out.sent, failed: out.failed, dry_run: out.dry_run });
  return ok(out);
}

/** گزارش‌های دوره‌ای سررسیده را می‌سازد و برای گیرندگان ایمیل می‌کند. */
async function processDueReports(env) {
  const { results: schedules } = await env.DB.prepare("SELECT * FROM report_schedules WHERE active = 1").all();
  const at = Date.now();
  const windowMs = { daily: 864e5, weekly: 7 * 864e5, monthly: 30 * 864e5 };
  const ran = [];
  for (const sch of schedules) {
    const last = sch.last_run_at ? new Date(sch.last_run_at).getTime() : 0;
    if (last && at - last < (windowMs[sch.kind] || windowMs.weekly)) continue;
    const payload = await buildDigest(env);
    await env.DB.prepare("INSERT INTO report_runs (id, schedule_id, kind, payload_json, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(randomToken(12), sch.id, sch.kind, JSON.stringify(payload), now()).run();
    await env.DB.prepare("UPDATE report_schedules SET last_run_at = ? WHERE id = ?").bind(now(), sch.id).run();
    for (const to of String(sch.recipients || "").split(/[,;\s]+/).filter(Boolean)) {
      try {
        await sendEmail(env, to, `گزارش ${sch.name}`, JSON.stringify(payload, null, 2));
      } catch { /* ارسال ایمیل نباید اجرای گزارش را متوقف کند */ }
    }
    ran.push(sch.id);
  }
  return ran;
}

/** نقطهٔ ورود Cron: توالی پیام و گزارش‌های سررسیده. */
export async function scheduledTick(env) {
  const automation = await processDueAutomation(env, false);
  const reports = await processDueReports(env);
  return { automation, reports };
}

export async function listAutomationMessages(env, request) {
  await guard(env, request, "automation", "read");
  const { results } = await env.DB.prepare(
    `SELECT m.*, c.name AS contact_name, s.name AS sequence_name
       FROM sequence_messages m
       JOIN sequence_enrollments e ON e.id = m.enrollment_id
       JOIN crm_contacts c ON c.id = e.contact_id
       JOIN message_sequences s ON s.id = e.sequence_id
      ORDER BY m.at DESC LIMIT 100`
  ).all();
  return ok(results);
}

/* ═══════════════════════════ فاز ۳: باشگاه مشتریان ═══════════════════════════ */
export async function listLoyalty(env, request) {
  await guard(env, request, "loyalty", "read");
  const { results: contacts } = await env.DB.prepare(
    "SELECT id, name, phone, email, lifecycle, consent_marketing FROM crm_contacts ORDER BY created_at DESC LIMIT 500"
  ).all();
  const { results: rows } = await env.DB.prepare("SELECT contact_id, points, reason FROM loyalty_points").all();
  const list = contacts.map((c) => {
    const mine = rows.filter((r) => r.contact_id === c.id);
    const sum = summarizePoints(mine);
    return { ...c, points: sum.total, tier: sum.tier, by_reason: sum.byReason };
  }).sort((a, b) => b.points - a.points);
  return ok(list, { tiers: TIERS, rules: POINT_RULES });
}

export async function awardLoyaltyPoints(env, request) {
  const session = await guard(env, request, "loyalty", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = [];
  if (!String(b.contact_id || "").trim()) errs.push(["contact_id", "انتخاب مخاطب الزامی است."]);
  const points = Number(b.points);
  if (!Number.isInteger(points) || points === 0 || Math.abs(points) > 100000) errs.push(["points", "امتیاز باید عدد صحیح غیرصفر و حداکثر ۱۰۰٬۰۰۰ باشد."]);
  if (errs.length) failValidation(errs);
  const contact = await env.DB.prepare("SELECT id, name FROM crm_contacts WHERE id = ?").bind(b.contact_id).first();
  if (!contact) return fail("مخاطب پیدا نشد.", 404, "not_found");
  await env.DB.prepare(
    "INSERT INTO loyalty_points (id, contact_id, points, reason, ref, note, at) VALUES (?, ?, ?, 'manual', '', ?, ?)"
  ).bind(randomToken(12), b.contact_id, points, String(b.note || ""), now()).run();
  await audit(env, session.user, "loyalty.award", b.contact_id, null, { points });
  return ok({ awarded: points });
}

export async function loyaltyContact(env, request, params) {
  await guard(env, request, "loyalty", "read");
  const contact = await env.DB.prepare("SELECT id, name, phone, email FROM crm_contacts WHERE id = ?").bind(params.id).first();
  if (!contact) return fail("مخاطب پیدا نشد.", 404, "not_found");
  const { results } = await env.DB.prepare(
    "SELECT * FROM loyalty_points WHERE contact_id = ? ORDER BY at DESC LIMIT 200"
  ).bind(params.id).all();
  return ok({ contact, ...summarizePoints(results), history: results });
}

/* ═══════════════════════════ فاز ۳: پاسخ‌گوی FAQ ═══════════════════════════ */
export async function chatAsk(env, request) {
  const rl = await rateLimit(env, `chat:${clientIp(request)}`, 30, 600);
  if (!rl.allowed) return fail("درخواست بیش از حد. کمی بعد دوباره امتحان کنید.", 429, "rate_limited");
  const b = await readJson(request, 8 * 1024);
  const message = String(b.message || "").trim();
  if (!message) failValidation([["message", "متن پرسش الزامی است."]]);
  if (message.length > 1000) failValidation([["message", "پرسش بیش از حد طولانی است."]]);

  const { results: faqs } = await env.DB.prepare(
    "SELECT id, category, question, answer, keywords FROM faq WHERE published = 1 ORDER BY popular DESC, sort_order ASC LIMIT 200"
  ).all();
  const result = answerFaq(message, faqs);

  let sessionId = String(b.session_id || "").trim();
  if (sessionId) {
    const exists = await env.DB.prepare("SELECT id FROM chat_sessions WHERE id = ?").bind(sessionId).first();
    if (!exists) sessionId = "";
  }
  if (!sessionId) {
    sessionId = randomToken(12);
    await env.DB.prepare("INSERT INTO chat_sessions (id, locale, status, created_at) VALUES (?, ?, 'open', ?)")
      .bind(sessionId, normalizeLocale(b.locale), now()).run();
  }
  await env.DB.prepare("INSERT INTO chat_messages (id, session_id, role, body, at) VALUES (?, ?, 'user', ?, ?)")
    .bind(randomToken(12), sessionId, message, now()).run();
  const botBody = result.matched
    ? result.answer.answer
    : "پاسخ مطمئنی برای این پرسش در بانک پاسخ‌های تأییدشده پیدا نشد. می‌توانید تیکت ثبت کنید تا کارشناس پاسخ دهد.";
  await env.DB.prepare(
    "INSERT INTO chat_messages (id, session_id, role, body, faq_id, score, matched, at) VALUES (?, ?, 'bot', ?, ?, ?, ?, ?)"
  ).bind(randomToken(12), sessionId, botBody, result.matched ? result.answer.id : null, result.score, result.matched ? 1 : 0, now()).run();
  await env.DB.prepare("UPDATE chat_sessions SET updated_at = ? WHERE id = ?").bind(now(), sessionId).run();

  return ok({
    session_id: sessionId,
    matched: result.matched,
    answer: result.matched ? { question: result.answer.question, answer: result.answer.answer, category: result.answer.category } : null,
    suggestions: result.suggestions.map((x) => ({ id: x.id, question: x.question })),
    escalate: !result.matched,
  });
}

export async function chatEscalate(env, request, params) {
  const rl = await rateLimit(env, `chat-esc:${clientIp(request)}`, 5, 600);
  if (!rl.allowed) return fail("درخواست بیش از حد. کمی بعد دوباره امتحان کنید.", 429, "rate_limited");
  const b = await readJson(request);
  const phone = normalizePhone(b.phone);
  if (!String(b.name || "").trim()) failValidation([["name", "نام الزامی است."]]);
  if (!isPhone(phone)) failValidation([["phone", "شمارهٔ موبایل معتبر نیست."]]);
  const session = await env.DB.prepare("SELECT * FROM chat_sessions WHERE id = ?").bind(params.id).first();
  if (!session) return fail("گفتگو پیدا نشد.", 404, "not_found");
  if (session.ticket_id) return ok({ ticket_code: null, already: true });

  const { results: msgs } = await env.DB.prepare("SELECT body FROM chat_messages WHERE session_id = ? ORDER BY at ASC LIMIT 20").bind(session.id).all();
  let contact = await env.DB.prepare("SELECT id FROM crm_contacts WHERE phone = ?").bind(phone).first();
  if (!contact) {
    const cid = randomToken(12);
    await env.DB.prepare(
      "INSERT INTO crm_contacts (id, name, phone, email, lifecycle, consent_marketing, created_at) VALUES (?, ?, ?, '', 'lead', 0, ?)"
    ).bind(cid, str(b.name, { label: "نام" }), phone, now()).run();
    contact = { id: cid };
  }
  const code = `TKT-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${randomToken(3).replace(/[-_]/g, "").slice(0, 4).toUpperCase()}`;
  const id = randomToken(12);
  await env.DB.prepare(
    `INSERT INTO tickets (id, code, subject, category, priority, status, requester_name, requester_phone, contact_id, created_at)
     VALUES (?, ?, ?, 'عمومی', 'normal', 'open', ?, ?, ?, ?)`
  ).bind(id, code, "پرسش از پاسخ‌گوی سایت", str(b.name, { label: "نام" }), phone, contact.id, now()).run();
  const transcript = msgs.map((m) => m.body).join("\n");
  await env.DB.prepare("INSERT INTO ticket_messages (id, ticket_id, from_role, body, at) VALUES (?, ?, 'user', ?, ?)")
    .bind(randomToken(12), id, transcript.slice(0, 8000), now()).run();
  await env.DB.prepare("UPDATE chat_sessions SET status = 'escalated', ticket_id = ?, updated_at = ? WHERE id = ?").bind(id, now(), session.id).run();
  await enrollForTrigger(env, "ticket_created", contact.id);
  await audit(env, null, "chat.escalate", id, null, { session_id: session.id });
  return ok({ ticket_code: code, status: "open" });
}

export async function listChatSessions(env, request) {
  await guard(env, request, "chat", "read");
  const { results: sessions } = await env.DB.prepare(
    "SELECT * FROM chat_sessions ORDER BY created_at DESC LIMIT 100"
  ).all();
  const { results: messages } = await env.DB.prepare(
    "SELECT * FROM chat_messages ORDER BY at ASC LIMIT 2000"
  ).all();
  return ok(sessions.map((s) => ({ ...s, messages: messages.filter((m) => m.session_id === s.id) })));
}

/* ═══════════════════════════ فاز ۳: دستیار محتوا ═══════════════════════════ */
export async function assistantDraft(env, request) {
  const session = await guard(env, request, "assistant", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 32 * 1024);
  const kind = oneOf(String(b.kind || "news"), ["news", "campaign", "call", "product"], "نوع محتوا");
  if (!String(b.title || "").trim()) failValidation([["title", "عنوان یا موضوع الزامی است."]]);
  if (!String(b.points || "").trim()) failValidation([["points", "حداقل یک نکته برای پیش‌نویس لازم است."]]);
  const draft = draftNews({
    title: b.title, points: b.points, ecosystem: b.ecosystem, tone: b.tone, audience: b.audience,
  });
  const id = randomToken(12);
  await env.DB.prepare(
    `INSERT INTO content_drafts (id, kind, title, summary, body, seo_title, seo_desc, source_notes, status, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`
  ).bind(id, kind, draft.title, draft.summary, draft.body, draft.seo_title, draft.seo_desc,
         String(b.points || "").slice(0, 4000), session.user.id, now()).run();
  await audit(env, session.user, "assistant.draft", id, null, { kind });
  return ok({ id, ...draft });
}

export async function listDrafts(env, request) {
  await guard(env, request, "assistant", "read");
  const { results } = await env.DB.prepare(
    `SELECT d.*, u.name AS author FROM content_drafts d LEFT JOIN users u ON u.id = d.created_by
      ORDER BY d.created_at DESC LIMIT 100`
  ).all();
  return ok(results);
}

export async function reviewDraft(env, request, params) {
  const session = await guard(env, request, "assistant", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const status = oneOf(String(b.status || ""), ["approved", "discarded", "draft"], "وضعیت");
  const before = await env.DB.prepare("SELECT * FROM content_drafts WHERE id = ?").bind(params.id).first();
  if (!before) return fail("پیش‌نویس پیدا نشد.", 404, "not_found");
  await env.DB.prepare("UPDATE content_drafts SET status = ?, reviewed_at = ? WHERE id = ?").bind(status, now(), params.id).run();
  await audit(env, session.user, "assistant.review", params.id, { status: before.status }, { status });
  return ok({ status });
}

/* ═══════════════════════════ فاز ۳: تحلیل بازخورد ═══════════════════════════ */
export async function runAnalysis(env, request) {
  const session = await guard(env, request, "analysis", "read");
  const b = await readJson(request);
  const source = oneOf(String(b.source || "tickets"), ["tickets", "notes", "all"], "منبع");
  const rows = [];
  if (source === "tickets" || source === "all") {
    const { results } = await env.DB.prepare(
      `SELECT m.id, m.body, m.at, 'تیکت' AS source FROM ticket_messages m WHERE m.from_role = 'user' ORDER BY m.at DESC LIMIT 500`
    ).all();
    rows.push(...results);
  }
  if (source === "notes" || source === "all") {
    const { results } = await env.DB.prepare(
      `SELECT id, body, at, 'یادداشت CRM' AS source FROM crm_activities WHERE kind IN ('note','call','meeting') ORDER BY at DESC LIMIT 300`
    ).all();
    rows.push(...results);
  }
  const summary = analyzeFeedback(rows);
  const id = randomToken(12);
  await env.DB.prepare(
    "INSERT INTO analysis_runs (id, source, total, summary_json, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(id, source, summary.total, JSON.stringify({ sentiment: summary.sentiment, themes: summary.themes, priorities: summary.priorities }), session.user.id, now()).run();
  await audit(env, session.user, "analysis.run", id, null, { source, total: summary.total });
  return ok({ id, ...summary });
}

export async function listAnalysis(env, request) {
  await guard(env, request, "analysis", "read");
  const { results } = await env.DB.prepare("SELECT * FROM analysis_runs ORDER BY created_at DESC LIMIT 30").all();
  return ok(results.map((r) => ({ ...r, summary: safeJson(r.summary_json) })));
}

function safeJson(text) {
  try { return JSON.parse(text); } catch { return {}; }
}

/* ═══════════════════════════ فاز ۳: گزارش زمان‌بندی‌شده ═══════════════════════════ */
export async function listReports(env, request) {
  await guard(env, request, "report", "read");
  const { results: schedules } = await env.DB.prepare("SELECT * FROM report_schedules ORDER BY created_at DESC").all();
  const { results: runs } = await env.DB.prepare("SELECT * FROM report_runs ORDER BY created_at DESC LIMIT 30").all();
  return ok({ schedules, runs: runs.map((r) => ({ ...r, payload: safeJson(r.payload_json) })) }, { kinds: REPORT_KINDS });
}

export async function saveReport(env, request) {
  const session = await guard(env, request, "report", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = validateReport(b);
  if (errs.length) failValidation(errs);
  const id = b.id || randomToken(12);
  const kind = oneOf(String(b.kind || "weekly"), REPORT_KINDS, "دوره");
  await env.DB.prepare(
    `INSERT INTO report_schedules (id, name, kind, recipients, active, created_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, kind = excluded.kind, recipients = excluded.recipients, active = excluded.active`
  ).bind(id, str(b.name, { label: "نام" }), kind, String(b.recipients || ""), bool(b.active) ? 1 : 0, now()).run();
  await audit(env, session.user, b.id ? "report.update" : "report.create", id, null, { kind });
  return ok({ id, kind });
}

export async function runReport(env, request, params) {
  const session = await guard(env, request, "report", "run");
  requireCsrf(session, request);
  const schedule = await env.DB.prepare("SELECT * FROM report_schedules WHERE id = ?").bind(params.id).first();
  if (!schedule) return fail("گزارش پیدا نشد.", 404, "not_found");
  const payload = await buildDigest(env);
  await env.DB.prepare("INSERT INTO report_runs (id, schedule_id, kind, payload_json, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(randomToken(12), schedule.id, schedule.kind, JSON.stringify(payload), now()).run();
  await env.DB.prepare("UPDATE report_schedules SET last_run_at = ? WHERE id = ?").bind(now(), schedule.id).run();
  await audit(env, session.user, "report.run", schedule.id, null, { kind: schedule.kind });
  return ok(payload);
}

/** خلاصهٔ مدیریتی مشترک بین گزارش دوره‌ای و پیش‌بینی. */
async function buildDigest(env) {
  const [users, regs, paid, contacts, leads, tickets, news, certs, orders] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE status = 'active'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM registrations WHERE status = 'confirmed'"),
    env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE status = 'paid'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM crm_contacts"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM crm_leads WHERE stage NOT IN ('won','lost')"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM tickets WHERE status IN ('open','answered')"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM news WHERE status = 'published'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM certificates WHERE revoked_at IS NULL"),
    env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS s FROM orders WHERE status <> 'cancelled'"),
  ]);
  return {
    generated_at: now(),
    users: users.results[0].n, confirmed_registrations: regs.results[0].n, revenue: paid.results[0].s,
    contacts: contacts.results[0].n, open_leads: leads.results[0].n, open_tickets: tickets.results[0].n,
    published_news: news.results[0].n, valid_certificates: certs.results[0].n,
    orders: orders.results[0].n, order_value: orders.results[0].s,
  };
}

export async function forecastEvents(env, request) {
  await guard(env, request, "report", "read");
  const { results: events } = await env.DB.prepare("SELECT * FROM events ORDER BY starts_at ASC LIMIT 50").all();
  const { results: regs } = await env.DB.prepare(
    "SELECT event_id, created_at FROM registrations WHERE status IN ('pending','confirmed')"
  ).all();
  const out = events.map((e) => {
    const mine = regs.filter((r) => r.event_id === e.id).map((r) => new Date(r.created_at).getTime()).filter(Number.isFinite).sort((a, b) => a - b);
    const buckets = [0, 0, 0];
    if (mine.length) {
      const last = mine[mine.length - 1];
      const week = 7 * 864e5;
      for (const t of mine) {
        const diff = last - t;
        if (diff < week) buckets[2]++;
        else if (diff < 2 * week) buckets[1]++;
        else buckets[0]++;
      }
    }
    return { id: e.id, slug: e.slug, title: e.title, capacity: e.capacity, registered: e.registered, ...forecastCapacity(buckets, e.capacity) };
  });
  return ok(out, { method: "سه بازهٔ هفت‌روزه، میانگین متحرک" });
}

/* ═══════════════════════════ فاز ۴: برندها و چندزبانه ═══════════════════════════ */
export async function listBrands(env, request) {
  await guard(env, request, "brand", "read");
  const { results } = await env.DB.prepare("SELECT * FROM brands ORDER BY sort_order ASC, fa ASC").all();
  return ok(results.map((b) => ({ ...b, active: Boolean(b.active) })), { locales: LOCALE_KEYS, locale_names: LOCALES });
}

export async function saveBrand(env, request) {
  const session = await guard(env, request, "brand", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = validateBrand(b);
  if (errs.length) failValidation(errs);
  await env.DB.prepare(
    `INSERT INTO brands (slug, fa, en, domain, color, active, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(slug) DO UPDATE SET fa = excluded.fa, en = excluded.en, domain = excluded.domain,
       color = excluded.color, active = excluded.active, sort_order = excluded.sort_order`
  ).bind(String(b.slug).trim(), str(b.fa, { label: "نام فارسی" }), String(b.en || ""), String(b.domain || ""),
         String(b.color || "#FCC026"), bool(b.active) ? 1 : 0, Number(b.sort_order) || 0, now()).run();
  await audit(env, session.user, "brand.save", b.slug, null, { active: bool(b.active) });
  return ok({ slug: b.slug });
}

export async function listTranslations(env, request) {
  await guard(env, request, "brand", "read");
  const url = new URL(request.url);
  const entity = url.searchParams.get("entity");
  const entityId = url.searchParams.get("entity_id");
  if (!entity || !entityId) failValidation([["entity", "نوع و شناسهٔ محتوا الزامی است."]]);
  if (!["news", "product", "call"].includes(entity)) failValidation([["entity", "نوع محتوا معتبر نیست."]]);
  const { results } = await env.DB.prepare(
    "SELECT * FROM content_translations WHERE entity = ? AND entity_id = ? ORDER BY locale, field"
  ).bind(entity, entityId).all();
  return ok(results, { fields: TRANSLATABLE[entity], locales: ["en", "ar"] });
}

export async function saveTranslation(env, request) {
  const session = await guard(env, request, "brand", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 128 * 1024);
  const errs = validateTranslation(b);
  if (errs.length) failValidation(errs);
  const fields = TRANSLATABLE[b.entity] || [];
  if (!fields.includes(String(b.field))) failValidation([["field", "این فیلد برای ترجمه مجاز نیست."]]);
  await env.DB.prepare(
    `INSERT INTO content_translations (id, entity, entity_id, locale, field, value, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(entity, entity_id, locale, field) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).bind(randomToken(12), b.entity, b.entity_id, b.locale, b.field, String(b.value), now()).run();
  await audit(env, session.user, "translation.save", `${b.entity}:${b.entity_id}`, null, { locale: b.locale, field: b.field });
  return ok({ saved: true });
}

export async function publicLocales(env) {
  return ok({ locales: LOCALES, default: "fa" });
}

export async function publicStrings(env, request, params) {
  const locale = normalizeLocale(params.locale);
  return ok({ locale, dir: dirOf(locale), strings: stringsOf(locale) });
}

/* ═══════════════════════════ فاز ۴: فروشگاه ═══════════════════════════ */
export async function listProductsPublic(env, request) {
  const url = new URL(request.url);
  const lang = normalizeLocale(url.searchParams.get("lang"));
  const { results } = await env.DB.prepare(
    "SELECT * FROM products WHERE status = 'active' ORDER BY sort_order ASC, created_at DESC LIMIT 100"
  ).all();
  let rows = results;
  if (lang !== "fa" && rows.length) {
    const { results: trs } = await env.DB.prepare(
      `SELECT * FROM content_translations WHERE entity = 'product' AND locale = ? AND entity_id IN (${rows.map(() => "?").join(",")})`
    ).bind(lang, ...rows.map((r) => r.id)).all();
    rows = rows.map((r) => withTranslation(r, trs.filter((t) => t.entity_id === r.id), lang, TRANSLATABLE.product));
  }
  return ok(rows);
}

export async function getProductPublic(env, request, params) {
  const row = await env.DB.prepare("SELECT * FROM products WHERE slug = ? AND status = 'active'").bind(params.slug).first();
  if (!row) return fail("محصول پیدا نشد.", 404, "not_found");
  const lang = normalizeLocale(new URL(request.url).searchParams.get("lang"));
  if (lang === "fa") return ok(row);
  const { results: trs } = await env.DB.prepare(
    "SELECT * FROM content_translations WHERE entity = 'product' AND entity_id = ? AND locale = ?"
  ).bind(row.id, lang).all();
  return ok(withTranslation(row, trs, lang, TRANSLATABLE.product));
}

export async function createOrderPublic(env, request) {
  const rl = await rateLimit(env, `order:${clientIp(request)}`, 10, 600);
  if (!rl.allowed) return fail("درخواست بیش از حد. کمی بعد دوباره امتحان کنید.", 429, "rate_limited");
  const b = await readJson(request, 32 * 1024);
  const errs = validateOrder(b);
  if (b.consent !== true) errs.push(["consent", "پذیرش قوانین برای ثبت سفارش لازم است."]);
  if (errs.length) failValidation(errs);

  const items = [];
  for (const it of b.items) {
    const p = await env.DB.prepare("SELECT * FROM products WHERE id = ? AND status = 'active'").bind(it.product_id).first();
    if (!p) return fail("یکی از محصولات در دسترس نیست.", 409, "product_unavailable");
    const qty = Math.max(1, Math.min(20, Number(it.qty) || 1));
    if (p.stock < qty) return fail(`موجودی «${p.title}» کافی نیست.`, 409, "out_of_stock");
    items.push({ product: p, qty });
  }
  const total = items.reduce((sum, x) => sum + x.product.price * x.qty, 0);
  const code = `DAMA-ORD-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${randomToken(3).replace(/[-_]/g, "").slice(0, 4).toUpperCase()}`;
  const id = randomToken(12);
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO orders (id, code, contact_name, contact_phone, contact_email, total, status, note, created_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)"
    ).bind(id, code, str(b.name, { label: "نام" }), normalizePhone(b.phone), String(b.email || "").trim(), total, String(b.note || ""), now()),
    ...items.map((x) => env.DB.prepare(
      "INSERT INTO order_items (id, order_id, product_id, title, unit_price, qty) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(randomToken(12), id, x.product.id, x.product.title, x.product.price, x.qty)),
    env.DB.prepare(
      "INSERT INTO consents (id, user_id, doc_key, version, at, ip) VALUES (?, NULL, 'terms', '1.0', ?, ?)"
    ).bind(randomToken(10), now(), clientIp(request)),
    ...items.map((x) => env.DB.prepare(
      "UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?"
    ).bind(x.qty, x.product.id, x.qty)),
  ]);
  await audit(env, null, "order.create", id, null, { code, total, items: items.length });
  return ok({ order_code: code, total, status: "pending", payment_note: "پرداخت آنلاین فروشگاه پس از اتصال درگاه فعال می‌شود؛ سفارش در وضعیت در انتظار پرداخت ثبت شد." });
}

export async function listProducts(env, request) {
  await guard(env, request, "shop", "read");
  const { results } = await env.DB.prepare("SELECT * FROM products ORDER BY sort_order ASC, created_at DESC LIMIT 200").all();
  return ok(results, { statuses: PRODUCT_STATUSES });
}

export async function saveProduct(env, request) {
  const session = await guard(env, request, "shop", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = validateProduct(b);
  if (errs.length) failValidation(errs);
  const id = b.id || randomToken(12);
  const status = oneOf(String(b.status || "draft"), PRODUCT_STATUSES, "وضعیت");
  try {
    await env.DB.prepare(
      `INSERT INTO products (id, slug, brand_slug, title, description, price, stock, cover_url, status, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, brand_slug = excluded.brand_slug, title = excluded.title,
         description = excluded.description, price = excluded.price, stock = excluded.stock,
         cover_url = excluded.cover_url, status = excluded.status, sort_order = excluded.sort_order, updated_at = excluded.updated_at`
    ).bind(id, String(b.slug).trim(), String(b.brand_slug || "shop"), str(b.title, { label: "عنوان" }),
           String(b.description || ""), Math.max(0, Number(b.price) || 0), Math.max(0, Number(b.stock) || 0),
           String(b.cover_url || ""), status, Number(b.sort_order) || 0, now(), now()).run();
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) return fail("این کد محصول تکراری است.", 409, "duplicate");
    throw e;
  }
  await audit(env, session.user, b.id ? "product.update" : "product.create", id, null, { slug: b.slug, status });
  return ok({ id, status });
}

export async function listOrders(env, request) {
  await guard(env, request, "order", "read");
  const { results: orders } = await env.DB.prepare("SELECT * FROM orders ORDER BY created_at DESC LIMIT 200").all();
  const { results: items } = await env.DB.prepare("SELECT * FROM order_items LIMIT 2000").all();
  return ok(orders.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id) })), { statuses: ORDER_STATUSES });
}

export async function updateOrder(env, request, params) {
  const session = await guard(env, request, "order", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const status = oneOf(String(b.status || ""), ORDER_STATUSES, "وضعیت سفارش");
  const before = await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(params.id).first();
  if (!before) return fail("سفارش پیدا نشد.", 404, "not_found");
  await env.DB.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").bind(status, now(), params.id).run();
  if (status === "paid" && before.status !== "paid") {
    const contact = await env.DB.prepare("SELECT id FROM crm_contacts WHERE phone = ?").bind(before.contact_phone).first();
    if (contact) await awardPoints(env, contact.id, purchasePoints(before.total), "purchase", before.id, "امتیاز خرید فروشگاه");
  }
  await audit(env, session.user, "order.update", params.id, { status: before.status }, { status });
  return ok({ status });
}

/* ═══════════════════════════ فاز ۴: فراخوان و داوری ═══════════════════════════ */
export async function listCallsPublic(env, request) {
  const lang = normalizeLocale(new URL(request.url).searchParams.get("lang"));
  const { results } = await env.DB.prepare(
    "SELECT * FROM calls WHERE status <> 'closed' ORDER BY deadline ASC LIMIT 50"
  ).all();
  let rows = results;
  if (lang !== "fa" && rows.length) {
    const { results: trs } = await env.DB.prepare(
      `SELECT * FROM content_translations WHERE entity = 'call' AND locale = ? AND entity_id IN (${rows.map(() => "?").join(",")})`
    ).bind(lang, ...rows.map((r) => r.id)).all();
    rows = rows.map((r) => withTranslation(r, trs.filter((t) => t.entity_id === r.id), lang, TRANSLATABLE.call));
  }
  return ok(rows);
}

export async function getCallPublic(env, request, params) {
  const row = await env.DB.prepare("SELECT * FROM calls WHERE slug = ?").bind(params.slug).first();
  if (!row) return fail("فراخوان پیدا نشد.", 404, "not_found");
  return ok(row);
}

export async function submitToCall(env, request) {
  const rl = await rateLimit(env, `submit:${clientIp(request)}`, 5, 600);
  if (!rl.allowed) return fail("درخواست بیش از حد. کمی بعد دوباره امتحان کنید.", 429, "rate_limited");
  const b = await readJson(request, 64 * 1024);
  const errs = validateSubmission(b);
  if (errs.length) failValidation(errs);
  const call = await env.DB.prepare("SELECT * FROM calls WHERE slug = ?").bind(String(b.call || "")).first();
  if (!call) return fail("فراخوان پیدا نشد.", 404, "not_found");
  if (call.status !== "open") return fail("ارسال اثر برای این فراخوان بسته است.", 409, "closed");
  const code = `DAMA-SUB-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${randomToken(3).replace(/[-_]/g, "").slice(0, 4).toUpperCase()}`;
  const id = randomToken(12);
  await env.DB.prepare(
    `INSERT INTO submissions (id, code, call_id, name, phone, email, title, description, file_url, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`
  ).bind(id, code, call.id, str(b.name, { label: "نام" }), normalizePhone(b.phone), String(b.email || "").trim(),
         str(b.title, { label: "عنوان اثر" }), str(b.description, { label: "توضیح اثر", max: 5000 }), String(b.file_url || ""), now()).run();
  await audit(env, null, "call.submit", id, null, { call: call.slug, code });
  return ok({ submission_code: code, status: "submitted" });
}

export async function listCalls(env, request) {
  await guard(env, request, "call", "read");
  const { results } = await env.DB.prepare("SELECT * FROM calls ORDER BY created_at DESC LIMIT 100").all();
  return ok(results, { statuses: CALL_STATUSES });
}

export async function saveCall(env, request) {
  const session = await guard(env, request, "call", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = validateCall(b);
  if (errs.length) failValidation(errs);
  const id = b.id || randomToken(12);
  const status = oneOf(String(b.status || "open"), CALL_STATUSES, "وضعیت");
  try {
    await env.DB.prepare(
      `INSERT INTO calls (id, slug, title, brief, brand_slug, deadline, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, title = excluded.title, brief = excluded.brief,
         brand_slug = excluded.brand_slug, deadline = excluded.deadline, status = excluded.status, updated_at = excluded.updated_at`
    ).bind(id, String(b.slug).trim(), str(b.title, { label: "عنوان" }), String(b.brief || ""),
           String(b.brand_slug || "lab"), String(b.deadline || ""), status, now(), now()).run();
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) return fail("این کد فراخوان تکراری است.", 409, "duplicate");
    throw e;
  }
  await audit(env, session.user, b.id ? "call.update" : "call.create", id, null, { slug: b.slug, status });
  return ok({ id, status });
}

export async function listSubmissions(env, request) {
  const session = await guard(env, request, "call", "read");
  const url = new URL(request.url);
  const callId = url.searchParams.get("call_id");
  const where = callId ? "WHERE s.call_id = ?" : "";
  const binds = callId ? [callId] : [];
  const { results } = await env.DB.prepare(
    `SELECT s.*, c.title AS call_title,
       (SELECT COUNT(*) FROM submission_scores x WHERE x.submission_id = s.id) AS score_count,
       (SELECT ROUND(AVG(x.score), 1) FROM submission_scores x WHERE x.submission_id = s.id) AS avg_score
       FROM submissions s JOIN calls c ON c.id = s.call_id ${where} ORDER BY s.created_at DESC LIMIT 300`
  ).bind(...binds).all();
  const { results: mine } = await env.DB.prepare(
    "SELECT * FROM submission_scores WHERE judge_id = ?"
  ).bind(session.user.id).all();
  return ok(results.map((s) => ({ ...s, my_score: mine.find((m) => m.submission_id === s.id)?.score ?? null })), { statuses: SUBMISSION_STATUSES });
}

export async function scoreSubmission(env, request, params) {
  const session = await guard(env, request, "call", "judge");
  requireCsrf(session, request);
  const b = await readJson(request);
  const score = Number(b.score);
  if (!Number.isInteger(score) || score < 0 || score > 100) failValidation([["score", "امتیاز باید عددی بین ۰ تا ۱۰۰ باشد."]]);
  const sub = await env.DB.prepare("SELECT id FROM submissions WHERE id = ?").bind(params.id).first();
  if (!sub) return fail("اثر پیدا نشد.", 404, "not_found");
  await env.DB.prepare(
    `INSERT INTO submission_scores (id, submission_id, judge_id, score, note, at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(submission_id, judge_id) DO UPDATE SET score = excluded.score, note = excluded.note, at = excluded.at`
  ).bind(randomToken(12), params.id, session.user.id, score, String(b.note || ""), now()).run();
  await audit(env, session.user, "call.score", params.id, null, { score });
  return ok({ score });
}

export async function setSubmissionStatus(env, request, params) {
  const session = await guard(env, request, "call", "judge");
  requireCsrf(session, request);
  const b = await readJson(request);
  const status = oneOf(String(b.status || ""), SUBMISSION_STATUSES, "وضعیت اثر");
  const before = await env.DB.prepare("SELECT * FROM submissions WHERE id = ?").bind(params.id).first();
  if (!before) return fail("اثر پیدا نشد.", 404, "not_found");
  await env.DB.prepare("UPDATE submissions SET status = ? WHERE id = ?").bind(status, params.id).run();
  await audit(env, session.user, "call.status", params.id, { status: before.status }, { status });
  return ok({ status });
}

/* ═══════════════════════════ فاز ۴: نمایندگان سازمان ═══════════════════════════ */
export async function listOrgs(env, request) {
  const session = await guard(env, request, "org", "read");
  if (session.user.role === "org_admin") {
    const prof = await env.DB.prepare("SELECT * FROM org_profiles WHERE user_id = ?").bind(session.user.id).first();
    return ok(prof ? [prof] : []);
  }
  const { results } = await env.DB.prepare(
    `SELECT p.*, u.name, u.phone AS user_phone, u.status AS user_status
       FROM org_profiles p JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 200`
  ).all();
  return ok(results);
}

export async function saveOrg(env, request) {
  const session = await guard(env, request, "org", "write");
  requireCsrf(session, request);
  const b = await readJson(request);
  const errs = [];
  if (!String(b.user_id || "").trim()) errs.push(["user_id", "انتخاب کاربر الزامی است."]);
  if (!String(b.org_name || "").trim()) errs.push(["org_name", "نام سازمان الزامی است."]);
  const code = String(b.code || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{2,30}$/.test(code)) errs.push(["code", "کد سازمان باید لاتین، کوچک و ۳ تا ۳۱ نویسه باشد."]);
  if (errs.length) failValidation(errs);
  const user = await env.DB.prepare("SELECT id, role FROM users WHERE id = ?").bind(b.user_id).first();
  if (!user) return fail("کاربر پیدا نشد.", 404, "not_found");
  await env.DB.prepare(
    `INSERT INTO org_profiles (user_id, code, org_name, contact_name, phone, quota, active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET code = excluded.code, org_name = excluded.org_name,
       contact_name = excluded.contact_name, phone = excluded.phone, quota = excluded.quota, active = excluded.active`
  ).bind(b.user_id, code, str(b.org_name, { label: "نام سازمان" }), String(b.contact_name || ""),
         normalizePhone(b.phone || ""), Math.max(0, Number(b.quota) || 0),
         b.active === undefined ? 1 : (bool(b.active) ? 1 : 0), now()).run();
  await audit(env, session.user, "org.save", b.user_id, null, { code });
  return ok({ user_id: b.user_id, code });
}

export async function orgDashboard(env, request) {
  const session = await guard(env, request, "org", "read");
  let prof;
  if (session.user.role === "org_admin") {
    prof = await env.DB.prepare("SELECT * FROM org_profiles WHERE user_id = ? AND active = 1").bind(session.user.id).first();
  } else {
    const uid = new URL(request.url).searchParams.get("user_id");
    prof = uid ? await env.DB.prepare("SELECT * FROM org_profiles WHERE user_id = ?").bind(uid).first() : null;
  }
  if (!prof) return fail("پروفایل سازمان پیدا نشد.", 404, "not_found");
  const { results: regs } = await env.DB.prepare(
    `SELECT r.id, r.code, r.status, r.created_at, e.title AS event FROM registrations r
       JOIN events e ON e.id = r.event_id WHERE r.org_code = ? ORDER BY r.created_at DESC LIMIT 200`
  ).bind(prof.code).all();
  return ok({
    org: prof,
    registrations: regs,
    used: regs.filter((r) => r.status !== "cancelled").length,
    remaining: Math.max(0, (prof.quota || 0) - regs.filter((r) => r.status !== "cancelled").length),
  });
}

/* ═══════════════════════════ حساب کاربران عمومی ═══════════════════════════ */

export async function registerMember(env, request) {
  const rl = await rateLimit(env, `signup:${clientIp(request)}`, 6, 900);
  if (!rl.allowed) return fail("درخواست بیش از حد. کمی بعد دوباره امتحان کنید.", 429, "rate_limited");
  const b = await readJson(request, 16 * 1024);
  const phone = normalizePhone(b.phone);
  const errs = [];
  if (!String(b.name || "").trim()) errs.push(["name", "نام و نام خانوادگی الزامی است."]);
  if (!isPhone(phone)) errs.push(["phone", "شمارهٔ موبایل معتبر نیست."]);
  if (b.email && !isEmail(b.email)) errs.push(["email", "ایمیل معتبر نیست."]);
  if (!b.password || String(b.password).length < 10) errs.push(["password", "رمز باید حداقل ۱۰ نویسه باشد."]);
  if (b.consent !== true) errs.push(["consent", "پذیرش قوانین و حریم خصوصی الزامی است."]);
  if (errs.length) failValidation(errs);

  const dup = await env.DB.prepare("SELECT id, role FROM users WHERE phone = ?").bind(phone).first();
  if (dup) {
    if (dup.role !== "member") return fail("این شماره متعلق به حساب کارکنان است؛ از صفحهٔ ورود پنل استفاده کنید.", 409, "staff_account");
    return fail("با این شماره قبلاً ثبت‌نام شده است. وارد شوید.", 409, "duplicate");
  }

  const id = randomToken(12);
  const ageGroup = b.birth_year ? ageGroupFromYear(b.birth_year) : (AGE_GROUPS.includes(String(b.age_group || "")) ? String(b.age_group) : "");
  const accountKind = ["teen", "adult"].includes(String(b.account_kind || "")) ? String(b.account_kind) : (ageGroup && ageGroup !== "adult" ? "teen" : "adult");
  await env.DB.prepare(
    "INSERT INTO users (id, name, phone, email, password_hash, role, status, created_at, age_group, account_kind) VALUES (?, ?, ?, ?, ?, 'member', 'active', ?, ?, ?)"
  ).bind(id, str(b.name, { label: "نام" }), phone, String(b.email || "").trim(),
         await hashPassword(String(b.password)), now(), ageGroup, accountKind).run();

  // سه رضایت جدا: شرکت در برنامه با ثبت‌نام، داده و تصویر فقط با تیک صریح.
  const grants = [
    ["program", bool(b.consent_program)],
    ["data", bool(b.consent_data)],
    ["media", bool(b.consent_media)],
  ];
  for (const [kind, granted] of grants) {
    await env.DB.prepare(
      "INSERT OR IGNORE INTO consents_v2 (id, user_id, kind, granted, granted_by, version, at, revoked_at) VALUES (?, ?, ?, ?, ?, '1.0', ?, ?)"
    ).bind(randomToken(12), id, kind, granted ? 1 : 0, id, now(), granted ? null : now()).run();
  }

  await env.DB.prepare("INSERT INTO consents (id, user_id, doc_key, version, at, ip) VALUES (?, ?, 'terms', '1.0', ?, ?)")
    .bind(randomToken(10), id, now(), clientIp(request)).run();

  let contact = await env.DB.prepare("SELECT id FROM crm_contacts WHERE phone = ?").bind(phone).first();
  if (!contact) {
    const cid = randomToken(12);
    await env.DB.prepare(
      "INSERT INTO crm_contacts (id, name, phone, email, lifecycle, consent_marketing, created_at) VALUES (?, ?, ?, ?, 'member', ?, ?)"
    ).bind(cid, str(b.name, { label: "نام" }), phone, String(b.email || "").trim(), bool(b.marketing) ? 1 : 0, now()).run();
    contact = { id: cid };
    await awardPoints(env, cid, 50, "profile_complete", `signup:${id}`, "تکمیل ثبت‌نام");
    await enrollForTrigger(env, "lead_created", cid);
  }

  const session = await createSession(env, id, request, Number(env.SESSION_DAYS || 7));
  await audit(env, { id }, "member.register", id, null, { phone });
  return jsonWithCookie(ok({ user: { id, name: str(b.name, { label: "نام" }), phone, email: String(b.email || "").trim(), role: "member" }, csrf: session.csrf }), session.setCookie);
}

/** نمایی از حساب کاربر: ثبت‌نام‌ها، گواهی‌ها، امتیاز و تیکت‌ها. */
export async function myOverview(env, request) {
  const session = await requireAuth(env, request);
  const uid = session.user.id;
  const { results: regs } = await env.DB.prepare(
    `SELECT r.id, r.code, r.status, r.amount, r.created_at, e.title AS event, e.slug AS event_slug, e.starts_at
       FROM registrations r JOIN events e ON e.id = r.event_id
      WHERE r.user_id = ? ORDER BY r.created_at DESC LIMIT 100`
  ).bind(uid).all();
  const { results: certs } = await env.DB.prepare(
    `SELECT c.serial, c.verify_code, c.title, c.issued_at, c.revoked_at, e.title AS event
       FROM certificates c JOIN registrations r ON r.id = c.registration_id
       JOIN events e ON e.id = r.event_id WHERE r.user_id = ? ORDER BY c.issued_at DESC LIMIT 50`
  ).bind(uid).all();
  const { results: tickets } = await env.DB.prepare(
    `SELECT id, code, subject, status, created_at FROM tickets WHERE requester_phone = ? ORDER BY created_at DESC LIMIT 20`
  ).bind(session.user.phone).all();
  const contact = await env.DB.prepare("SELECT id FROM crm_contacts WHERE phone = ?").bind(session.user.phone).first();
  let points = { total: 0, tier: tierFor(0), byReason: {} };
  if (contact) {
    const { results: rows } = await env.DB.prepare("SELECT points, reason FROM loyalty_points WHERE contact_id = ?").bind(contact.id).all();
    points = summarizePoints(rows);
  }
  return ok({ user: userView(session.user), registrations: regs, certificates: certs, tickets, points });
}

export async function updateMyProfile(env, request) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const b = await readJson(request, 16 * 1024);
  const errs = [];
  if (b.name !== undefined && !String(b.name).trim()) errs.push(["name", "نام الزامی است."]);
  if (b.email && !isEmail(b.email)) errs.push(["email", "ایمیل معتبر نیست."]);
  if (errs.length) failValidation(errs);

  if (b.new_password) {
    if (String(b.new_password).length < 10) failValidation([["new_password", "رمز جدید باید حداقل ۱۰ نویسه باشد."]]);
    const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(session.user.id).first();
    if (!row || !(await verifyPassword(String(b.current_password || ""), row.password_hash || ""))) {
      return fail("رمز فعلی درست نیست.", 403, "wrong_password");
    }
    await env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
      .bind(await hashPassword(String(b.new_password)), now(), session.user.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(session.user.id).run();
    const fresh = await createSession(env, session.user.id, request, Number(env.SESSION_DAYS || 7));
    await env.DB.prepare("UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email), updated_at = ? WHERE id = ?")
      .bind(b.name !== undefined ? String(b.name).trim() : null, b.email !== undefined ? String(b.email).trim() : null, now(), session.user.id).run();
    await audit(env, session.user, "member.password", session.user.id, null, null);
    return jsonWithCookie(ok({ updated: true, csrf: fresh.csrf }), fresh.setCookie);
  }

  await env.DB.prepare("UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email), updated_at = ? WHERE id = ?")
    .bind(b.name !== undefined ? String(b.name).trim() : null, b.email !== undefined ? String(b.email).trim() : null, now(), session.user.id).run();
  if (b.city !== undefined || b.bio !== undefined || b.birth_year !== undefined || b.interests !== undefined) {
    await env.DB.prepare(
      `INSERT INTO member_profiles (user_id, city, birth_year, interests, bio, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET city = excluded.city, birth_year = excluded.birth_year,
         interests = excluded.interests, bio = excluded.bio, updated_at = excluded.updated_at`
    ).bind(session.user.id, String(b.city || ""), b.birth_year ? Number(b.birth_year) : null,
           String(b.interests || ""), String(b.bio || ""), now(), now()).run();
  }
  await audit(env, session.user, "member.update", session.user.id, null, { fields: Object.keys(b) });
  return ok({ updated: true });
}

export async function myProfile(env, request) {
  const session = await requireAuth(env, request);
  const prof = await env.DB.prepare("SELECT * FROM member_profiles WHERE user_id = ?").bind(session.user.id).first();
  return ok({ user: userView(session.user), profile: prof || null });
}

/* ═══════════════════════════ تصاویر و رسانه ═══════════════════════════ */

export async function listMediaPublic(env) {
  const { results } = await env.DB.prepare("SELECT key, url, updated_at FROM media_assets ORDER BY key").all();
  const out = {};
  for (const r of results) out[r.key] = r.url || `/api/v1/media/file/${encodeURIComponent(r.key)}`;
  return ok(out);
}

export async function getMediaFile(env, request, params) {
  const row = await env.DB.prepare("SELECT mime, data, url FROM media_assets WHERE key = ?").bind(params.key).first();
  if (!row) return fail("تصویر پیدا نشد.", 404, "not_found");
  if (row.url) return redirect(row.url, 302);
  if (!row.data) return fail("فایل خالی است.", 404, "not_found");
  const bin = Uint8Array.from(atob(row.data), (c) => c.charCodeAt(0));
  return new Response(bin, {
    status: 200,
    headers: {
      "Content-Type": row.mime || "application/octet-stream",
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function listMediaAdmin(env, request) {
  await guard(env, request, "media", "read");
  const { results } = await env.DB.prepare(
    "SELECT key, title, url, mime, size, updated_at FROM media_assets ORDER BY key"
  ).all();
  return ok(results.map((r) => ({ ...r, src: r.url || `/api/v1/media/file/${encodeURIComponent(r.key)}` })));
}

const MEDIA_SLOTS = {
  logo_header: "لوگوی سربرگ (روشن)",
  logo_header_dark: "لوگوی سربرگ (تیره)",
  logo_footer: "لوگوی فوتر",
  logo_up: "لوگوی داماپ",
  home_hero: "تصویر اصلی خانه",
  about_hero: "تصویر صفحهٔ درباره",
  up_hero: "تصویر اصلی داماپ",
  eco_lab: "تصویر داما لب",
  eco_studio: "تصویر داما استودیو",
  eco_see: "تصویر داما سی",
  eco_fund: "تصویر داما فاند",
  eco_shop: "تصویر داما شاپ",
  eco_zi: "تصویر داما زی",
  eco_global: "تصویر داما گلوبال",
  eco_up: "تصویر داماپ",
  eco_land: "تصویر داما لند",
};

export async function saveMedia(env, request) {
  const session = await guard(env, request, "media", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 900 * 1024);
  const key = String(b.key || "").trim();
  if (!Object.prototype.hasOwnProperty.call(MEDIA_SLOTS, key)) {
    failValidation([["key", "جایگاه تصویر معتبر نیست."]]);
  }
  const title = String(b.title || MEDIA_SLOTS[key]);
  if (b.url) {
    if (!isUrl(b.url)) failValidation([["url", "نشانی تصویر باید با http یا https شروع شود."]]);
    await env.DB.prepare(
      `INSERT INTO media_assets (key, title, url, mime, data, size, updated_by, updated_at)
       VALUES (?, ?, ?, '', '', 0, ?, ?)
       ON CONFLICT(key) DO UPDATE SET title = excluded.title, url = excluded.url, mime = '', data = '', size = 0,
         updated_by = excluded.updated_by, updated_at = excluded.updated_at`
    ).bind(key, title, String(b.url).trim(), session.user.id, now()).run();
    await audit(env, session.user, "media.url", key, null, { url: String(b.url).trim() });
    return ok({ key, url: String(b.url).trim() });
  }

  const mime = String(b.mime || "").toLowerCase();
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(mime)) {
    failValidation([["mime", "فقط تصویر PNG، JPEG، WebP، GIF یا SVG مجاز است."]]);
  }
  const data = String(b.data || "").replace(/^data:[^;]+;base64,/, "");
  if (!data) failValidation([["data", "فایل تصویر خالی است."]]);
  const bytes = Math.floor((data.length * 3) / 4);
  if (bytes > 700 * 1024) failValidation([["data", "حجم تصویر باید کمتر از ۷۰۰ کیلوبایت باشد."]]);
  await env.DB.prepare(
    `INSERT INTO media_assets (key, title, url, mime, data, size, updated_by, updated_at)
     VALUES (?, ?, '', ?, ?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET title = excluded.title, url = '', mime = excluded.mime,
       data = excluded.data, size = excluded.size, updated_by = excluded.updated_by, updated_at = excluded.updated_at`
  ).bind(key, title, mime, data, bytes, session.user.id, now()).run();
  await audit(env, session.user, "media.upload", key, null, { mime, size: bytes });
  return ok({ key, url: `/api/v1/media/file/${encodeURIComponent(key)}`, size: bytes });
}

export async function deleteMedia(env, request, params) {
  const session = await guard(env, request, "media", "write");
  requireCsrf(session, request);
  const before = await env.DB.prepare("SELECT key, title FROM media_assets WHERE key = ?").bind(params.key).first();
  if (!before) return fail("تصویر پیدا نشد.", 404, "not_found");
  await env.DB.prepare("DELETE FROM media_assets WHERE key = ?").bind(params.key).run();
  await audit(env, session.user, "media.reset", params.key, before, null);
  return ok({ deleted: true });
}

/* ═══════════════════════════ رنگ برند و زیست‌بوم ═══════════════════════════ */

const DEFAULT_BRANDING = {
  ecosystems: {
    lab: { accent: "#E07A2F", soft: "#FDE3C2" },
    studio: { accent: "#9B7BB0", soft: "#EFE6F3" },
    see: { accent: "#3A6B8F", soft: "#E4EEF6" },
    fund: { accent: "#6E7A52", soft: "#EDF0E4" },
    shop: { accent: "#B98A16", soft: "#FBF0D2" },
    zi: { accent: "#7A5FA0", soft: "#EDE6F5" },
    global: { accent: "#2F7D63", soft: "#E4F2EC" },
    up: { accent: "#E39A1E", soft: "#FDF1DA" },
    land: { accent: "#4E8F84", soft: "#E3F2EF" },
  },
};

export async function getBrandingPublic(env) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'branding'").first();
  let saved = {};
  try { saved = row ? JSON.parse(row.value) : {}; } catch { saved = {}; }
  const merged = { ...DEFAULT_BRANDING, ...saved, ecosystems: { ...DEFAULT_BRANDING.ecosystems, ...(saved.ecosystems || {}) } };
  return ok(merged);
}

export async function saveBranding(env, request) {
  const session = await guard(env, request, "brand", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 32 * 1024);
  const eco = b.ecosystems || {};
  const hex = /^#[0-9a-fA-F]{6}$/;
  const errs = [];
  for (const [slug, v] of Object.entries(eco)) {
    if (!ECOSYSTEM_SLUGS.includes(slug)) { errs.push([`ecosystems.${slug}`, "زیست‌بوم معتبر نیست."]); continue; }
    if (!hex.test(String(v.accent || ""))) errs.push([`ecosystems.${slug}.accent`, "رنگ اصلی باید به شکل #RRGGBB باشد."]);
    if (v.soft && !hex.test(String(v.soft))) errs.push([`ecosystems.${slug}.soft`, "رنگ ملایم باید به شکل #RRGGBB باشد."]);
  }
  if (errs.length) failValidation(errs);
  const value = { ecosystems: eco };
  const before = await env.DB.prepare("SELECT value FROM settings WHERE key = 'branding'").first();
  await env.DB.prepare(
    `INSERT INTO settings (key, value, updated_at, updated_by) VALUES ('branding', ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
  ).bind(JSON.stringify(value), now(), session.user.id).run();
  await env.DB.prepare("INSERT INTO settings_versions (key, value, at, by_id) VALUES ('branding', ?, ?, ?)")
    .bind(JSON.stringify(value), now(), session.user.id).run();
  await audit(env, session.user, "branding.update", "branding", before ? JSON.parse(before.value) : null, value);
  return ok({ saved: true });
}

export async function listMediaSlots(env, request) {
  await guard(env, request, "media", "read");
  return ok(MEDIA_SLOTS);
}

/* ═══════════════════════════ هیوانو: گروه سنی و رضایت‌ها ═══════════════════════════ */

const AGE_GROUPS = ["10-12", "13-15", "16-18", "adult"];
const CONSENT_KINDS = ["program", "data", "media"];

/** گروه سنی از سال تولد؛ برای والد «adult». */
function ageGroupFromYear(year) {
  const y = Number(year);
  if (!Number.isInteger(y) || y < 1920 || y > new Date().getFullYear()) return "";
  const age = new Date().getFullYear() - y;
  if (age < 13) return "10-12";
  if (age < 16) return "13-15";
  if (age < 18) return "16-18";
  return "adult";
}

export async function getConsents(env, request) {
  const session = await requireAuth(env, request);
  const { results } = await env.DB.prepare(
    "SELECT kind, granted, version, at, revoked_at FROM consents_v2 WHERE user_id = ?"
  ).bind(session.user.id).all();
  const map = {};
  for (const k of CONSENT_KINDS) map[k] = { granted: false, at: null };
  for (const r of results) {
    map[r.kind] = { granted: Boolean(r.granted) && !r.revoked_at, at: r.at, version: r.version };
  }
  return ok({ consents: map, kinds: CONSENT_KINDS });
}

export async function setConsent(env, request) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const b = await readJson(request);
  const kind = oneOf(String(b.kind || ""), CONSENT_KINDS, "نوع رضایت");
  const granted = bool(b.granted);
  const at = now();
  await env.DB.prepare(
    `INSERT INTO consents_v2 (id, user_id, kind, granted, granted_by, version, at, revoked_at)
     VALUES (?, ?, ?, ?, ?, '1.0', ?, ?)
     ON CONFLICT(user_id, kind) DO UPDATE SET granted = excluded.granted, granted_by = excluded.granted_by,
       at = excluded.at, revoked_at = excluded.revoked_at`
  ).bind(randomToken(12), session.user.id, kind, granted ? 1 : 0, session.user.id, at, granted ? null : at).run();
  await audit(env, session.user, granted ? "consent.grant" : "consent.revoke", session.user.id, null, { kind });
  return ok({ kind, granted });
}

/** والد: رضایت فرزند را می‌بیند و در صورت نیاز تأیید یا لغو می‌کند. */
export async function guardianConsents(env, request, params) {
  const session = await requireAuth(env, request);
  const link = await env.DB.prepare(
    "SELECT * FROM guardian_links WHERE guardian_id = ? AND child_id = ? AND status = 'active'"
  ).bind(session.user.id, params.id).first();
  if (!link) return fail("این فرزند به حساب شما پیوند ندارد.", 403, "not_guardian");
  const { results } = await env.DB.prepare(
    "SELECT kind, granted, version, at, revoked_at FROM consents_v2 WHERE user_id = ?"
  ).bind(params.id).all();
  return ok(results);
}

/* ═══════════════════════════ هیوانو: پیوند والد و فرزند ═══════════════════════════ */

/** کد پیوند ۸ نویسه‌ای، بدون حروف شبیه‌به‌هم (O/0، I/1). */
function linkCode() {
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** والد کد پیوند می‌سازد؛ فرزند با کد آن را می‌پذیرد. */
export async function createGuardianLink(env, request) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const b = await readJson(request);
  const childPhone = normalizePhone(b.child_phone || "");
  if (!isPhone(childPhone)) failValidation([["child_phone", "شمارهٔ موبایل فرزند معتبر نیست."]]);
  if (childPhone === session.user.phone) return fail("نمی‌توانید به خودتان پیوند بزنید.", 400, "self");
  const child = await env.DB.prepare("SELECT id, name, role FROM users WHERE phone = ?").bind(childPhone).first();
  if (!child) return fail("حسابی با این شماره وجود ندارد. اول حساب فرزند ساخته شود.", 404, "no_child");
  if (child.role !== "member") return fail("این شماره متعلق به حساب کارکنان است.", 409, "staff");
  const existing = await env.DB.prepare(
    "SELECT * FROM guardian_links WHERE guardian_id = ? AND child_id = ?"
  ).bind(session.user.id, child.id).first();
  if (existing && existing.status === "active") return ok({ link: existing, already: true });

  const code = linkCode();
  const id = randomToken(12);
  await env.DB.prepare(
    `INSERT INTO guardian_links (id, guardian_id, child_id, status, code, created_at)
     VALUES (?, ?, ?, 'pending', ?, ?)
     ON CONFLICT(guardian_id, child_id) DO UPDATE SET status = 'pending', code = excluded.code, created_at = excluded.created_at`
  ).bind(id, session.user.id, child.id, code, now()).run();
  await audit(env, session.user, "guardian.invite", child.id, null, null);
  return ok({ link_id: id, code, child_name: child.name, status: "pending" });
}

export async function acceptGuardianLink(env, request) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const b = await readJson(request);
  const code = String(b.code || "").trim().toUpperCase();
  if (!code) failValidation([["code", "کد پیوند الزامی است."]]);
  const link = await env.DB.prepare(
    "SELECT * FROM guardian_links WHERE code = ? AND child_id = ? AND status = 'pending'"
  ).bind(code, session.user.id).first();
  if (!link) return fail("کد پیوند معتبر نیست یا قبلاً استفاده شده است.", 404, "bad_code");
  await env.DB.prepare("UPDATE guardian_links SET status = 'active', accepted_at = ? WHERE id = ?").bind(now(), link.id).run();
  await audit(env, session.user, "guardian.accept", session.user.id, null, { guardian: link.guardian_id });
  return ok({ linked: true });
}

export async function listGuardianLinks(env, request) {
  const session = await requireAuth(env, request);
  const { results: asGuardian } = await env.DB.prepare(
    `SELECT l.id, l.status, l.code, l.created_at, l.accepted_at, u.name, u.phone, u.age_group
       FROM guardian_links l JOIN users u ON u.id = l.child_id
      WHERE l.guardian_id = ? ORDER BY l.created_at DESC`
  ).bind(session.user.id).all();
  const { results: asChild } = await env.DB.prepare(
    `SELECT l.id, l.status, l.created_at, u.name, u.phone
       FROM guardian_links l JOIN users u ON u.id = l.guardian_id
      WHERE l.child_id = ? ORDER BY l.created_at DESC`
  ).bind(session.user.id).all();
  return ok({ children: asGuardian, guardians: asChild });
}

export async function revokeGuardianLink(env, request, params) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const link = await env.DB.prepare(
    "SELECT * FROM guardian_links WHERE id = ? AND (guardian_id = ? OR child_id = ?)"
  ).bind(params.id, session.user.id, session.user.id).first();
  if (!link) return fail("پیوند پیدا نشد.", 404, "not_found");
  await env.DB.prepare("UPDATE guardian_links SET status = 'revoked', revoked_at = ? WHERE id = ?").bind(now(), params.id).run();
  await audit(env, session.user, "guardian.revoke", params.id, null, null);
  return ok({ revoked: true });
}

/* ═══════════════════════════ هیوانو: پروندهٔ تجربه و پیشنهاد ═══════════════════════════ */

export async function listExperience(env, request) {
  const session = await requireAuth(env, request);
  const { results } = await env.DB.prepare(
    "SELECT * FROM experience_entries WHERE user_id = ? ORDER BY at DESC LIMIT 100"
  ).bind(session.user.id).all();
  return ok(results);
}

export async function addExperience(env, request) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const b = await readJson(request, 16 * 1024);
  const kind = oneOf(String(b.kind || "experience"), ["experience", "reflection", "evidence", "next_step"], "نوع");
  const visibility = oneOf(String(b.visibility || "private"), ["private", "guardian", "shared"], "سطح اشتراک");
  if (!String(b.title || "").trim()) failValidation([["title", "عنوان الزامی است."]]);
  const id = randomToken(12);
  await env.DB.prepare(
    "INSERT INTO experience_entries (id, user_id, kind, title, body, source, visibility, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(id, session.user.id, kind, str(b.title, { label: "عنوان" }), String(b.body || ""),
         String(b.source || ""), visibility, now()).run();
  await audit(env, session.user, "experience.add", id, null, { kind });
  return ok({ id, kind });
}

export async function deleteExperience(env, request, params) {
  const session = await requireAuth(env, request);
  requireCsrf(session, request);
  const row = await env.DB.prepare("SELECT * FROM experience_entries WHERE id = ? AND user_id = ?")
    .bind(params.id, session.user.id).first();
  if (!row) return fail("مورد پیدا نشد.", 404, "not_found");
  await env.DB.prepare("DELETE FROM experience_entries WHERE id = ?").bind(params.id).run();
  await audit(env, session.user, "experience.delete", params.id, null, null);
  return ok({ deleted: true });
}

/** پیشنهاد توضیح‌پذیر: چندگانه، احتمالی و همراه دلیل — بدون حکم استعداد. */
export async function listSuggestions(env, request) {
  const session = await requireAuth(env, request);
  const { results: mine } = await env.DB.prepare(
    "SELECT * FROM suggestions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20"
  ).bind(session.user.id).all();
  if (mine.length) return ok(mine.map((s) => ({ ...s, alternatives: safeJson(s.alternatives) })));

  // پیشنهاد اولیه از پروندهٔ تجربه؛ هیچ حکم قطعی صادر نمی‌شود.
  const { results: exp } = await env.DB.prepare(
    "SELECT kind, title FROM experience_entries WHERE user_id = ? ORDER BY at DESC LIMIT 20"
  ).bind(session.user.id).all();
  const kinds = new Set(exp.map((e) => e.kind));
  const out = [];
  if (kinds.has("reflection") || kinds.has("experience")) {
    out.push({
      id: "sug-1", title: "یک تجربهٔ دیگر را امتحان کن",
      reason: "در پروندهٔ تو بازتاب و تجربه ثبت شده است؛ تجربهٔ دوم به شناخت بهتر علاقه کمک می‌کند.",
      confidence: "medium", alternatives: ["کارگاه کوتاه", "تماشای یک اثر", "گفت‌وگو با مشاور"],
    });
  }
  if (!out.length) {
    out.push({
      id: "sug-0", title: "اول یک تجربهٔ کوتاه",
      reason: "با یک کارگاه یا بازی کوتاه شروع کن؛ بعد از آن بازتاب و شاهد ثبت می‌شود.",
      confidence: "low", alternatives: ["کارگاه کوتاه", "بازی", "تماشا"],
    });
  }
  return ok(out, { note: "پیشنهادها احتمالی‌اند و جای آزمون تشخیصی یا تعیین شغل را نمی‌گیرند." });
}

/** والد: خلاصهٔ فعالیت فرزند بدون پاسخ خام و یادداشت خصوصی. */
export async function guardianChildOverview(env, request, params) {
  const session = await requireAuth(env, request);
  const link = await env.DB.prepare(
    "SELECT * FROM guardian_links WHERE guardian_id = ? AND child_id = ? AND status = 'active'"
  ).bind(session.user.id, params.id).first();
  if (!link) return fail("این فرزند به حساب شما پیوند ندارد.", 403, "not_guardian");
  const child = await env.DB.prepare("SELECT id, name, age_group FROM users WHERE id = ?").bind(params.id).first();
  if (!child) return fail("حساب فرزند پیدا نشد.", 404, "not_found");
  const { results: shared } = await env.DB.prepare(
    "SELECT kind, title, at FROM experience_entries WHERE user_id = ? AND visibility IN ('guardian','shared') ORDER BY at DESC LIMIT 30"
  ).bind(params.id).all();
  const { results: consents } = await env.DB.prepare(
    "SELECT kind, granted, at, revoked_at FROM consents_v2 WHERE user_id = ?"
  ).bind(params.id).all();
  const { results: regs } = await env.DB.prepare(
    "SELECT status, created_at FROM registrations WHERE user_id = ? ORDER BY created_at DESC LIMIT 20"
  ).bind(params.id).all();

  // هیوارو: فقط گزارش توصیفی؛ رویداد خام و لاگ بازی هرگز به والد نمی‌رسد.
  const { results: hivaroReports } = await env.DB.prepare(
    "SELECT at, body FROM hivaro_reports WHERE user_id = ? ORDER BY at DESC LIMIT 3"
  ).bind(params.id).all();
  const hivaro = hivaroReports.map((r) => {
    let body = null;
    try { body = JSON.parse(r.body); } catch { body = null; }
    return {
      at: r.at,
      mission_fa: body ? body.mission_fa : "",
      evidence: body ? (body.evidence || []).map((e) => ({ dimension_fa: e.dimension_fa, text: e.text })) : [],
      note: body ? body.note : "",
    };
  });
  return ok({
    child: { id: child.id, name: child.name, age_group: child.age_group },
    shared_entries: shared,
    consents,
    registrations: { total: regs.length, confirmed: regs.filter((r) => r.status === "confirmed").length },
    hivaro,
    note: "پاسخ خام و یادداشت خصوصی نوجوان نمایش داده نمی‌شود.",
  });
}

/* ═══════════════════════════ هیوانو: مدیریت سایت (مرحلهٔ ۳) ═══════════════════════════ */

/**
 * جایگاه‌های محتوای سایت. کلید هر جایگاه در HTML با data-media یا data-text
 * می‌آید؛ مقدار منتشرشده از /api/v1/site خوانده می‌شود.
 */
export const SITE_SLOTS = {
  home_hero: { kind: "media", fa: "بنر صفحهٔ خانه", hint: "۱۶:۹ — عریض" },
  home_title: { kind: "text", fa: "تیتر صفحهٔ خانه", hint: "" },
  home_lead: { kind: "text", fa: "متن زیر تیتر خانه", hint: "" },

  logo_header: { kind: "media", fa: "لوگوی سربرگ", hint: "PNG با پس‌زمینهٔ شفاف" },
  logo_footer: { kind: "media", fa: "لوگوی فوتر", hint: "نسخهٔ روشن" },

  world_zero: { kind: "media", fa: "تصویر دنیای زیرو", hint: "۴:۳" },
  world_gorgaran: { kind: "media", fa: "تصویر دنیای گرگران", hint: "۴:۳" },
  world_ghazgolang: { kind: "media", fa: "تصویر دنیای غازگُلَنگ", hint: "۴:۳" },

  section_hivanma: { kind: "media", fa: "تصویر هیوانما", hint: "۱۶:۹" },
  section_hivazi: { kind: "media", fa: "تصویر هیوازی", hint: "۱۶:۹" },
  section_hivabazaar: { kind: "media", fa: "تصویر هیوابازار", hint: "۱۶:۹" },
  section_hivaro: { kind: "media", fa: "تصویر هیوارو", hint: "۱۶:۹" },
  section_hivamooz: { kind: "media", fa: "تصویر هیواموز", hint: "۱۶:۹" },
  section_hivava: { kind: "media", fa: "تصویر هیواوا", hint: "۱۶:۹" },

  footer_note: { kind: "text", fa: "متن پایین فوتر", hint: "" },
};

const LIB_PREFIX = "lib:";
const MEDIA_MAX_BYTES = 700 * 1024;
const MEDIA_MIME = /^image\/(png|jpeg|webp|gif|svg\+xml)$/;

function slotOf(key) {
  return Object.prototype.hasOwnProperty.call(SITE_SLOTS, key) ? SITE_SLOTS[key] : null;
}

export function mediaSrcOf(value) {
  const v = String(value || "").trim();
  if (!v) return "";
  if (v.startsWith(LIB_PREFIX)) return `/api/v1/media/library/${encodeURIComponent(v.slice(LIB_PREFIX.length))}`;
  return v;
}

/** فهرست کلیدهای قابل ویرایش، از manifest ساخته‌شده در زمان بیلد. */
let MANIFEST_CACHE = null;
async function loadManifest(env) {
  if (MANIFEST_CACHE) return MANIFEST_CACHE;
  const map = new Map();
  let loaded = false;
  try {
    const res = await env.ASSETS.fetch(new Request("https://assets.local/content-manifest.json"));
    if (res.ok) {
      const json = await res.json();
      const rows = json.rows || [];
      // v3/v4 متن‌ها را در جدول مشترک نگه می‌دارند؛ v2 خود متن را کنار کلید داشت.
      const strings = Array.isArray(json.strings) ? json.strings : null;
      const textOf = (s) => (strings ? (strings[s] ?? "") : s);
      if (json.version === 4 && Array.isArray(json.pages) && Array.isArray(json.tags)) {
        // v4: ردیف = [شمارهٔ صفحه, شمارهٔ تگ, شمارهٔ ترتیب, شمارهٔ متن, ۱ اگر تصویر]
        for (const [p, t, n, s, media] of rows) {
          const page = json.pages[p] ?? "site";
          const tag = json.tags[t] ?? "";
          const key = `${page}:${tag}:${n}`;
          map.set(key, { key, page, tag, kind: media || tag === "img" ? "media" : "text", default: textOf(s) });
        }
        for (const [key, s, media] of json.custom || []) {
          map.set(key, { key, page: "site", tag: "", kind: media ? "media" : "text", default: textOf(s) });
        }
      } else {
        for (const [key, ref] of rows) {
          const text = textOf(ref);
          const parts = String(key).split(":");
          const tag = parts.length >= 2 ? parts[parts.length - 2] : "";
          const page = parts.length >= 3 ? parts.slice(0, -2).join(":") : "site";
          map.set(key, { key, page, tag, kind: tag === "img" ? "media" : "text", default: text });
        }
      }
      loaded = map.size > 0;
    }
  } catch { /* بدون manifest: فقط جایگاه‌های ثابت */ }
  // جایگاه‌های نام‌دار مرجع‌اند: نوع و برچسبشان از فهرست ثابت می‌آید، نه از حدس کلید.
  for (const [key, def] of Object.entries(SITE_SLOTS)) {
    const cur = map.get(key);
    if (cur) {
      cur.kind = def.kind;
      cur.fa = def.fa;
      cur.hint = def.hint || "";
    } else {
      map.set(key, { key, page: "site", tag: "", kind: def.kind, default: "", fa: def.fa, hint: def.hint || "" });
    }
  }
  if (loaded) MANIFEST_CACHE = map;
  return map;
}

/** عمومی: فقط مقدار منتشرشده. اگر چیزی منتشر نشده باشد، آرایه‌های خالی. */
export async function getSitePublic(env) {
  const { results } = await env.DB.prepare(
    "SELECT key, kind, published_value FROM site_blocks WHERE published_value <> ''"
  ).all();
  const media = {};
  const texts = {};
  for (const r of results) {
    if (r.kind === "media") media[r.key] = mediaSrcOf(r.published_value);
    else texts[r.key] = r.published_value;
  }
  const { results: secs } = await env.DB.prepare(
    "SELECT key, published_order, published_visible FROM site_sections WHERE page = 'index' ORDER BY published_order"
  ).all();
  return ok({
    media, texts,
    sections: secs.map((r) => ({ key: r.key, order: r.published_order, visible: Boolean(r.published_visible) })),
  });
}

/** پنل: همهٔ جایگاه‌ها با پیش‌نویس، منتشرشده و وضعیت تغییر. */
export async function getSiteAdmin(env, request) {
  await guard(env, request, "media", "read");
  const manifest = await loadManifest(env);
  const { results } = await env.DB.prepare("SELECT * FROM site_blocks").all();
  const byKey = {};
  for (const r of results) byKey[r.key] = r;

  const pages = {};
  const slots = [];
  for (const [key, def] of manifest) {
    const row = byKey[key];
    const draft = row ? row.draft_value : "";
    const published = row ? row.published_value : "";
    const item = {
      key, kind: def.kind, page: def.page || "site", tag: def.tag || "",
      fa: def.fa || "",
      default: def.default || "",
      draft, published,
      draft_src: def.kind === "media" ? mediaSrcOf(draft) : "",
      published_src: def.kind === "media" ? mediaSrcOf(published) : "",
      dirty: Boolean(row) && draft !== published,
      updated_at: row ? row.updated_at : null,
    };
    slots.push(item);
    (pages[item.page] = pages[item.page] || []).push(key);
  }
  slots.sort((a, b) => (a.page === b.page ? a.key.localeCompare(b.key) : a.page.localeCompare(b.page)));

  const last = await env.DB.prepare(
    "SELECT published_at, blocks FROM site_releases ORDER BY published_at DESC LIMIT 1"
  ).first();

  return ok({
    slots,
    pages: Object.keys(pages).sort().map((p) => ({ page: p, count: pages[p].length })),
    total: slots.length,
    dirty: slots.filter((s) => s.dirty).map((s) => s.key),
    last_release: last || null,
    limits: { max_bytes: MEDIA_MAX_BYTES, max_text: 2000 },
  });
}

/** پنل: ذخیرهٔ پیش‌نویس. هیچ‌چیز تا انتشار روی سایت دیده نمی‌شود. */
export async function saveSiteDraft(env, request) {
  const session = await guard(env, request, "media", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 96 * 1024);
  const blocks = b.blocks && typeof b.blocks === "object" ? b.blocks : null;
  if (!blocks) failValidation([["blocks", "فهرست تغییرها خالی است."]]);

  const manifest = await loadManifest(env);
  const errs = [];
  const rows = [];
  for (const [key, raw] of Object.entries(blocks)) {
    const def = manifest.get(key);
    if (!def) { errs.push([key, "جایگاه ناشناخته است."]); continue; }
    const value = String(raw == null ? "" : raw).trim();
    if (def.kind === "media" && value) {
      if (value.startsWith(LIB_PREFIX)) {
        const id = value.slice(LIB_PREFIX.length);
        const found = await env.DB.prepare("SELECT id FROM media_library WHERE id = ?").bind(id).first();
        if (!found) { errs.push([key, "تصویر انتخاب‌شده در کتابخانه نیست."]); continue; }
      } else if (!isUrl(value) && !value.startsWith("assets/") && !value.startsWith("/")) {
        errs.push([key, "نشانی تصویر باید با http، https یا assets/ شروع شود."]);
        continue;
      }
    }
    if (def.kind === "text" && value.length > 2000) {
      errs.push([key, "متن حداکثر ۲۰۰۰ نویسه است."]);
      continue;
    }
    rows.push([key, def.kind, value, now(), session.user.id]);
  }
  if (errs.length) failValidation(errs);

  for (const r of rows) {
    await env.DB.prepare(
      `INSERT INTO site_blocks (key, kind, draft_value, published_value, updated_at, updated_by)
       VALUES (?, ?, ?, '', ?, ?)
       ON CONFLICT(key) DO UPDATE SET draft_value = excluded.draft_value,
         updated_at = excluded.updated_at, updated_by = excluded.updated_by`
    ).bind(...r).run();
  }
  await audit(env, session.user, "site.draft", "site_blocks", null, { keys: rows.map((r) => r[0]) });
  return ok({ saved: rows.length });
}

/** پنل: انتشار پیش‌نویس روی سایت. */
export async function publishSite(env, request) {
  const session = await guard(env, request, "content", "publish");
  requireCsrf(session, request);
  const b = await readJson(request, 8 * 1024).catch(() => ({}));
  const { results } = await env.DB.prepare(
    "SELECT key FROM site_blocks WHERE draft_value <> published_value"
  ).all();
  const secCount = await publishSections(env);
  if (!results.length && !secCount) return ok({ published: 0, note: "تغییری برای انتشار نبود." });

  await env.DB.prepare(
    "UPDATE site_blocks SET published_value = draft_value, updated_at = ? WHERE draft_value <> published_value"
  ).bind(now()).run();
  const total = results.length + secCount;
  await env.DB.prepare(
    "INSERT INTO site_releases (id, blocks, published_by, published_at, note) VALUES (?, ?, ?, ?, ?)"
  ).bind(randomToken(12), total, session.user.id, now(), String(b.note || "")).run();
  await audit(env, session.user, "site.publish", "site_blocks", null, { count: results.length, sections: secCount });
  return ok({ published: total, sections: secCount });
}

/** پنل: دور ریختن پیش‌نویس و بازگشت به نسخهٔ منتشرشده. */
export async function discardSiteDraft(env, request) {
  const session = await guard(env, request, "media", "write");
  requireCsrf(session, request);
  await env.DB.prepare(
    "UPDATE site_blocks SET draft_value = published_value WHERE draft_value <> published_value"
  ).run();
  await env.DB.prepare(
    "UPDATE site_sections SET draft_order = published_order, draft_visible = published_visible WHERE draft_order <> published_order OR draft_visible <> published_visible"
  ).run();
  await audit(env, session.user, "site.discard", "site_blocks", null, null);
  return ok({ discarded: true });
}

/* ─────────────── کتابخانهٔ رسانه ─────────────── */

export async function listLibrary(env, request) {
  await guard(env, request, "media", "read");
  const { results } = await env.DB.prepare(
    "SELECT id, title, alt, mime, url, size, focal_x, focal_y, tags, created_at, updated_at FROM media_library ORDER BY created_at DESC LIMIT 200"
  ).all();
  return ok(results.map((r) => ({ ...r, src: r.url || `/api/v1/media/library/${encodeURIComponent(r.id)}` })));
}

export async function uploadLibrary(env, request) {
  const session = await guard(env, request, "media", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 1000 * 1024);
  const mime = String(b.mime || "").toLowerCase();
  if (!MEDIA_MIME.test(mime)) failValidation([["mime", "فقط تصویر PNG، JPEG، WebP، GIF یا SVG مجاز است."]]);
  const data = String(b.data || "").replace(/^data:[^;]+;base64,/, "");
  if (!data) failValidation([["data", "فایل تصویر خالی است."]]);
  const bytes = Math.floor((data.length * 3) / 4);
  if (bytes > MEDIA_MAX_BYTES) failValidation([["data", "حجم تصویر باید کمتر از ۷۰۰ کیلوبایت باشد."]]);

  const id = randomToken(10);
  await env.DB.prepare(
    `INSERT INTO media_library (id, title, alt, mime, data, url, size, focal_x, focal_y, tags, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, '', ?, 0.5, 0.5, ?, ?, ?, ?)`
  ).bind(id, String(b.title || "").trim().slice(0, 120), String(b.alt || "").trim().slice(0, 200),
         mime, data, bytes, String(b.tags || "").trim().slice(0, 200), session.user.id, now(), now()).run();
  await audit(env, session.user, "library.upload", id, null, { mime, size: bytes });
  return ok({ id, src: `/api/v1/media/library/${encodeURIComponent(id)}`, size: bytes });
}

export async function updateLibrary(env, request, params) {
  const session = await guard(env, request, "media", "write");
  requireCsrf(session, request);
  const row = await env.DB.prepare("SELECT * FROM media_library WHERE id = ?").bind(params.id).first();
  if (!row) return fail("تصویر پیدا نشد.", 404, "not_found");
  const b = await readJson(request, 16 * 1024);
  const clamp = (v) => Math.min(1, Math.max(0, Number(v)));
  await env.DB.prepare(
    "UPDATE media_library SET title = ?, alt = ?, focal_x = ?, focal_y = ?, tags = ?, updated_at = ? WHERE id = ?"
  ).bind(
    b.title === undefined ? row.title : String(b.title).trim().slice(0, 120),
    b.alt === undefined ? row.alt : String(b.alt).trim().slice(0, 200),
    b.focal_x === undefined ? row.focal_x : clamp(b.focal_x),
    b.focal_y === undefined ? row.focal_y : clamp(b.focal_y),
    b.tags === undefined ? row.tags : String(b.tags).trim().slice(0, 200),
    now(), params.id
  ).run();
  await audit(env, session.user, "library.update", params.id, null, null);
  return ok({ updated: true });
}

export async function deleteLibrary(env, request, params) {
  const session = await guard(env, request, "media", "write");
  requireCsrf(session, request);
  const used = await env.DB.prepare(
    "SELECT key FROM site_blocks WHERE draft_value = ? OR published_value = ?"
  ).bind(LIB_PREFIX + params.id, LIB_PREFIX + params.id).all();
  if (used.results.length) {
    return fail("این تصویر در جایگاه‌های سایت استفاده شده است؛ اول جایگاه را عوض کنید.", 409, "in_use");
  }
  await env.DB.prepare("DELETE FROM media_library WHERE id = ?").bind(params.id).run();
  await audit(env, session.user, "library.delete", params.id, null, null);
  return ok({ deleted: true });
}

/** عمومی: فایل تصویر کتابخانه. */
export async function getLibraryFile(env, params) {
  const row = await env.DB.prepare("SELECT mime, data, url FROM media_library WHERE id = ?").bind(params.id).first();
  if (!row) return fail("تصویر پیدا نشد.", 404, "not_found");
  if (row.url) return redirect(row.url);
  const bin = Uint8Array.from(atob(row.data || ""), (c) => c.charCodeAt(0));
  return new Response(bin, {
    headers: {
      "Content-Type": row.mime || "application/octet-stream",
      "Cache-Control": "public, max-age=3600, must-revalidate",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/* ═══════════════════════════ هیوانو: ترتیب بخش‌ها و پیش‌نمایش ═══════════════════════════ */

/** بخش‌های شناخته‌شدهٔ صفحهٔ اصلی؛ ترتیب پیش‌فرض همان ترتیب ساخت است. */
export const SITE_SECTIONS = [
  { key: "hero", fa: "بنر آغازین", locked: true },
  { key: "doors", fa: "چهار در اصلی" },
  { key: "worlds", fa: "دنیاها" },
  { key: "programs", fa: "کارگاه‌های پیش‌رو" },
  { key: "parents", fa: "نوار والدین" },
  { key: "sections", fa: "شبکهٔ بخش‌ها" },
  { key: "play", fa: "بازی‌های آماده" },
  { key: "gate", fa: "انتخاب نقش و سن" },
];

function defaultSections() {
  return SITE_SECTIONS.map((s, i) => ({
    key: s.key, page: "index", order: i, visible: true, locked: Boolean(s.locked), fa: s.fa,
  }));
}

export async function getSectionsAdmin(env, request) {
  await guard(env, request, "media", "read");
  const { results } = await env.DB.prepare("SELECT * FROM site_sections WHERE page = 'index'").all();
  const byKey = {};
  for (const r of results) byKey[r.key] = r;
  const sections = defaultSections().map((d) => {
    const row = byKey[d.key];
    return {
      ...d,
      draft_order: row ? row.draft_order : d.order,
      draft_visible: row ? Boolean(row.draft_visible) : true,
      published_order: row ? row.published_order : d.order,
      published_visible: row ? Boolean(row.published_visible) : true,
      dirty: Boolean(row) && (row.draft_order !== row.published_order || row.draft_visible !== row.published_visible),
    };
  }).sort((a, b) => a.draft_order - b.draft_order);
  return ok({ sections, dirty: sections.filter((s) => s.dirty).map((s) => s.key) });
}

export async function saveSectionsDraft(env, request) {
  const session = await guard(env, request, "media", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 16 * 1024);
  const list = Array.isArray(b.sections) ? b.sections : null;
  if (!list) failValidation([["sections", "فهرست بخش‌ها خالی است."]]);

  const known = new Map(SITE_SECTIONS.map((s) => [s.key, s]));
  // ترتیب پیش‌فرض، مبنای نسخهٔ منتشرشدهٔ اولیه است تا ذخیرهٔ پیش‌نویس
  // بدون انتشار، ترتیب سایت را عوض نکند.
  const defaultOrder = new Map(SITE_SECTIONS.map((s, i) => [s.key, i]));
  const errs = [];
  const rows = [];
  const seen = new Set();
  list.forEach((item, i) => {
    const def = known.get(String(item.key || ""));
    if (!def) { errs.push([String(item.key || "?"), "بخش ناشناخته است."]); return; }
    if (seen.has(def.key)) { errs.push([def.key, "بخش تکراری است."]); return; }
    seen.add(def.key);
    const visible = def.locked ? true : Boolean(item.visible);
    rows.push([def.key, i, visible ? 1 : 0, now(), session.user.id]);
  });
  if (errs.length) failValidation(errs);

  for (const r of rows) {
    await env.DB.prepare(
      `INSERT INTO site_sections (key, page, draft_order, draft_visible, published_order, published_visible, updated_at, updated_by)
       VALUES (?, 'index', ?, ?, ?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET draft_order = excluded.draft_order,
         draft_visible = excluded.draft_visible, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
    ).bind(r[0], r[1], r[2], defaultOrder.get(r[0]), 1, r[3], r[4]).run();
  }
  await audit(env, session.user, "site.sections", "site_sections", null, { count: rows.length });
  return ok({ saved: rows.length });
}

/** بخش‌ها را با انتشار سایت یک‌جا منتشر می‌کند. */
async function publishSections(env) {
  const { results } = await env.DB.prepare(
    "SELECT key FROM site_sections WHERE draft_order <> published_order OR draft_visible <> published_visible"
  ).all();
  if (!results.length) return 0;
  await env.DB.prepare(
    "UPDATE site_sections SET published_order = draft_order, published_visible = draft_visible WHERE draft_order <> published_order OR draft_visible <> published_visible"
  ).run();
  return results.length;
}

/** عمومی: ترتیب و نمایش بخش‌های منتشرشده. */
export async function getSectionsPublic(env) {
  const { results } = await env.DB.prepare(
    "SELECT key, published_order, published_visible FROM site_sections WHERE page = 'index' ORDER BY published_order"
  ).all();
  if (!results.length) return ok({ sections: [] });
  return ok({
    sections: results.map((r) => ({ key: r.key, order: r.published_order, visible: Boolean(r.published_visible) })),
  });
}

/** پنل: پیش‌نویس کامل برای پیش‌نمایش زنده. فقط با نشست معتبر. */
export async function getSiteDraftPreview(env, request) {
  await guard(env, request, "media", "read");
  const { results } = await env.DB.prepare("SELECT key, kind, draft_value FROM site_blocks").all();
  const media = {};
  const texts = {};
  for (const r of results) {
    if (!r.draft_value) continue;
    if (r.kind === "media") media[r.key] = mediaSrcOf(r.draft_value);
    else texts[r.key] = r.draft_value;
  }
  const { results: secs } = await env.DB.prepare(
    "SELECT key, draft_order, draft_visible FROM site_sections WHERE page = 'index' ORDER BY draft_order"
  ).all();
  return ok({
    media, texts,
    sections: secs.map((r) => ({ key: r.key, order: r.draft_order, visible: Boolean(r.draft_visible) })),
    draft: true,
  });
}

/** پنل: ذخیرهٔ تصویر برش‌خورده به‌عنوان تصویر تازهٔ کتابخانه. */
export async function cropLibrary(env, request) {
  const session = await guard(env, request, "media", "write");
  requireCsrf(session, request);
  const b = await readJson(request, 1000 * 1024);
  const sourceId = String(b.source_id || "");
  const src = await env.DB.prepare("SELECT * FROM media_library WHERE id = ?").bind(sourceId).first();
  if (!src) return fail("تصویر مبدأ پیدا نشد.", 404, "not_found");
  const mime = String(b.mime || src.mime || "").toLowerCase();
  if (!MEDIA_MIME.test(mime)) failValidation([["mime", "فقط تصویر PNG، JPEG، WebP، GIF یا SVG مجاز است."]]);
  const data = String(b.data || "").replace(/^data:[^;]+;base64,/, "");
  if (!data) failValidation([["data", "خروجی برش خالی است."]]);
  const bytes = Math.floor((data.length * 3) / 4);
  if (bytes > MEDIA_MAX_BYTES) failValidation([["data", "حجم تصویر باید کمتر از ۷۰۰ کیلوبایت باشد."]]);

  const id = randomToken(10);
  await env.DB.prepare(
    `INSERT INTO media_library (id, title, alt, mime, data, url, size, focal_x, focal_y, tags, created_by, created_at, updated_at, source_id, crop)
     VALUES (?, ?, ?, ?, ?, '', ?, 0.5, 0.5, ?, ?, ?, ?, ?, ?)`
  ).bind(id, String(b.title || src.title || "برش تصویر").slice(0, 120), String(b.alt || src.alt || "").slice(0, 200),
         mime, data, bytes, String(src.tags || "").slice(0, 200), session.user.id, now(), now(),
         sourceId, JSON.stringify(b.crop || {})).run();
  await audit(env, session.user, "library.crop", id, null, { source: sourceId });
  return ok({ id, src: `/api/v1/media/library/${encodeURIComponent(id)}`, size: bytes });
}
