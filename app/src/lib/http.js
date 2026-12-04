// پاسخ‌های HTTP، کوکی امن و هدرهای پایه.
const SEC_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SEC_HEADERS, ...extra },
  });
}

export function ok(data, meta = undefined) {
  const body = { data, error: null };
  if (meta !== undefined) body.meta = meta;
  return json(body, 200);
}

export function fail(message, status = 400, code = "bad_request", details = undefined) {
  const error = { code, message };
  if (details !== undefined) error.details = details;
  return json({ data: null, error }, status);
}

export function html(body, status = 200, extra = {}) {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...SEC_HEADERS, ...extra },
  });
}

export function redirect(location, status = 302, extra = {}) {
  return new Response(null, { status, headers: { Location: location, "Cache-Control": "no-store", ...SEC_HEADERS, ...extra } });
}

export function readCookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export function cookie(name, value, { maxAge, path = "/", httpOnly = true, sameSite = "Lax", secure = true } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`];
  if (httpOnly) parts.push("HttpOnly");
  if (secure) parts.push("Secure");
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  return parts.join("; ");
}

export function clearCookie(name, path = "/") {
  return `${name}=; Path=${path}; Max-Age=0; SameSite=Lax; HttpOnly; Secure`;
}

export async function readJson(request, limit = 64 * 1024) {
  const type = request.headers.get("Content-Type") || "";
  if (!type.includes("application/json")) {
    const err = new Error("content_type");
    err.status = 415;
    err.code = "unsupported_media_type";
    throw err;
  }
  const text = await request.text();
  if (text.length > limit) {
    const err = new Error("payload_too_large");
    err.status = 413;
    err.code = "payload_too_large";
    throw err;
  }
  try {
    const v = JSON.parse(text);
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error();
    return v;
  } catch {
    const err = new Error("invalid_json");
    err.status = 400;
    err.code = "invalid_json";
    throw err;
  }
}

/** بررسی Origin برای درخواست‌های تغییردهنده — دفاع در برابر CSRF. */
export function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true; // درخواست‌های غیرمرورگری (CLI) Origin ندارند
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export function clientIp(request) {
  return request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || "unknown";
}
