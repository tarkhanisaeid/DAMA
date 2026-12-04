// همهٔ مسیرهای API نسخهٔ ۱.
import { ok, fail, readJson, clientIp } from "../lib/http.js";
import { requireAuth, requireCsrf, login, createSession, destroySession, issueOtp, verifyOtp, rateLimit, SID } from "../lib/auth.js";
import { can, permissionsOf, isKnownRole, isSuperAdmin, ROLES } from "../lib/rbac.js";
import {
  normalizePhone, isPhone, isEmail, isPath, isDomain, isUrl, str, oneOf, bool,
  validateLegalSettings, SITE_LEGAL_KEYS,
} from "../lib/validate.js";
import { hashPassword, safeEqual, hmacHex, randomToken } from "../lib/crypto.js";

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
});

/* ─────────────────────────────── ورود و نشست ─────────────────────────────── */
export async function health(env) {
  const row = await env.DB.prepare("SELECT COUNT(*) AS users FROM users").first();
  return ok({ status: "ok", users: row?.users ?? 0, env: env.ENV || "unknown" });
}

export async function setup(env, request) {
  const body = await readJson(request);
  if (!env.SETUP_TOKEN) return fail("این سامانه هنوز برای راه‌اندازی پیکربندی نشده است.", 503, "setup_disabled");
  if (!safeEqual(body.token || "", env.SETUP_TOKEN)) return fail("توکن راه‌اندازی معتبر نیست.", 403, "setup_token");
  const existing = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first();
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
      `INSERT INTO registrations (id, event_id, user_id, code, status, amount, created_at)
       SELECT ?, ?, ?, ?, 'pending', ?, ?
        WHERE (SELECT COUNT(*) FROM registrations WHERE event_id = ? AND status IN ('pending','confirmed')) < ?`
    ).bind(id, event.id, user.id, code, event.price, now(), event.id, Number(event.capacity) || 0).run();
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
  await guard(env, request, "registration", "read");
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
  } else {
    await env.DB.prepare("UPDATE events SET registered = MAX(registered - 1, 0) WHERE id = (SELECT event_id FROM registrations WHERE id = ?)")
      .bind(p.registration_id).run();
  }
  return ok({ status });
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
    `INSERT INTO faq (id, category, question, answer, sort_order, published, popular)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET category = excluded.category, question = excluded.question,
       answer = excluded.answer, sort_order = excluded.sort_order, published = excluded.published, popular = excluded.popular`
  ).bind(id, str(b.category || "عمومی", { label: "دسته" }), str(b.question, { label: "پرسش" }),
         str(b.answer, { label: "پاسخ" }), Number(b.sort_order) || 0, bool(b.published) ? 1 : 0, bool(b.popular) ? 1 : 0).run();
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
  const [users, events, regs, paid, faq] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE status='active'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM events"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM registrations"),
    env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS sum FROM payments WHERE status='paid'"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM faq WHERE published=1"),
  ]);
  return ok({
    users: users.results[0].n, events: events.results[0].n, registrations: regs.results[0].n,
    revenue: paid.results[0].sum, faq: faq.results[0].n,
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
