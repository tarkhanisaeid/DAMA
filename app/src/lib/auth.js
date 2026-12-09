// نشست، ورود، رمز یک‌بارمصرف و محدودسازی نرخ تلاش.
import { cookie, clearCookie, readCookie } from "./http.js";
import { hashPassword, verifyPassword, randomToken, randomCode, sha256, safeEqual } from "./crypto.js";

export const SID = "dama_sid";

export async function findSession(env, request) {
  const token = readCookie(request, SID);
  if (!token) return null;
  const hash = await sha256(token);
  const row = await env.DB.prepare(
    `SELECT s.id AS sid, s.csrf, s.expires_at, u.id, u.name, u.phone, u.email, u.role, u.status, u.age_group, u.account_kind
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.status = 'active'`
  ).bind(hash, new Date().toISOString()).first();
  if (!row) return null;
  return {
    sid: row.sid,
    csrf: row.csrf,
    user: { id: row.id, name: row.name, phone: row.phone, email: row.email, role: row.role, status: row.status, age_group: row.age_group, account_kind: row.account_kind },
  };
}

export async function createSession(env, userId, request, days = 7) {
  const token = randomToken(32);
  const csrf = randomToken(24);
  const now = new Date();
  const expires = new Date(now.getTime() + days * 864e5);
  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, csrf, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(randomToken(12), userId, await sha256(token), csrf, expires.toISOString(), now.toISOString()).run();
  return { token, csrf, expires, setCookie: cookie(SID, token, { maxAge: days * 86400 }) };
}

export async function destroySession(env, request) {
  const token = readCookie(request, SID);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  return clearCookie(SID);
}

export async function login(env, phone, password) {
  const user = await env.DB.prepare("SELECT * FROM users WHERE phone = ?").bind(phone).first();
  if (!user || user.status !== "active") return null;
  const okPw = await verifyPassword(password, user.password_hash || "");
  if (!okPw) return null;
  await env.DB.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").bind(new Date().toISOString(), user.id).run();
  return user;
}

export async function requireAuth(env, request) {
  const s = await findSession(env, request);
  if (!s) {
    const err = new Error("auth_required");
    err.status = 401;
    err.code = "auth_required";
    throw err;
  }
  return s;
}

export function requireCsrf(session, request) {
  const sent = request.headers.get("X-CSRF") || "";
  if (!session?.csrf || !safeEqual(sent, session.csrf)) {
    const err = new Error("csrf");
    err.status = 403;
    err.code = "csrf_failed";
    throw err;
  }
}

/* ---------- رمز یک‌بارمصرف ---------- */
export async function issueOtp(env, phone, purpose = "login") {
  const now = Date.now();
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM otp_codes WHERE phone = ? AND created_at > ?"
  ).bind(phone, new Date(now - 10 * 60e3).toISOString()).first();
  if ((recent?.n || 0) >= 3) return { limited: true };

  const code = randomCode(6);
  await env.DB.prepare(
    "INSERT INTO otp_codes (id, phone, code_hash, purpose, expires_at, tries, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)"
  ).bind(randomToken(10), phone, await sha256(code), purpose, new Date(now + 2 * 60e3).toISOString(), new Date(now).toISOString()).run();

  await sendSms(env, phone, `کد ورود شما به داماپ: ${code}\nاعتبار: ۲ دقیقه`);
  return { sent: true };
}

export async function verifyOtp(env, phone, code) {
  const row = await env.DB.prepare(
    "SELECT * FROM otp_codes WHERE phone = ? AND used_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1"
  ).bind(phone, new Date().toISOString()).first();
  if (!row || row.tries >= 5) return false;
  const ok = safeEqual(await sha256(String(code)), row.code_hash);
  await env.DB.prepare("UPDATE otp_codes SET tries = tries + 1, used_at = CASE WHEN ? THEN ? ELSE used_at END WHERE id = ?")
    .bind(ok ? 1 : 0, ok ? new Date().toISOString() : null, row.id).run();
  return ok;
}

/** آداپتور پیامک — با SMS_DRIVER=console فقط در لاگ Worker چاپ می‌شود. */
export async function sendSms(env, phone, text) {
  if (env.SMS_DRIVER === "console" || !env.SMS_API_KEY) {
    console.log(`[sms:${phone}] ${text.replace(/\n/g, " | ")}`);
    return { driver: "console" };
  }
  const res = await fetch(env.SMS_ENDPOINT || "https://api.sms.local/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.SMS_API_KEY}` },
    body: JSON.stringify({ to: phone, text, sender: env.SMS_SENDER || "" }),
  });
  if (!res.ok) console.error("sms_failed", res.status);
  return { driver: "api", status: res.status };
}

/* ---------- محدودسازی نرخ ---------- */
export async function rateLimit(env, key, limit, windowSec) {
  const now = Date.now();
  const start = new Date(now - windowSec * 1000).toISOString();
  await env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(start).run();
  await env.DB.prepare(
    `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET count = count + 1`
  ).bind(key, new Date(now).toISOString()).run();
  const row = await env.DB.prepare("SELECT count, window_start FROM rate_limits WHERE key = ?").bind(key).first();
  return { allowed: (row?.count || 0) <= limit, count: row?.count || 0 };
}

/** آداپتور ایمیل — با EMAIL_DRIVER=console فقط در لاگ Worker چاپ می‌شود. */
export async function sendEmail(env, to, subject, text) {
  if (env.EMAIL_DRIVER === "console" || !env.EMAIL_API_KEY) {
    console.log(`[email:${to}] ${subject} | ${String(text || "").slice(0, 200)}`);
    return { driver: "console" };
  }
  const res = await fetch(env.EMAIL_ENDPOINT || "https://api.email.local/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.EMAIL_API_KEY}` },
    body: JSON.stringify({ to, subject, text, from: env.EMAIL_FROM || "" }),
  });
  if (!res.ok) console.error("email_failed", res.status);
  return { driver: "api", status: res.status };
}
