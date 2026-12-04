import test from "node:test";
import assert from "node:assert/strict";

import { hashPassword, verifyPassword, safeEqual, hmacHex, randomCode } from "../src/lib/crypto.js";
import { can, permissionsOf, isKnownRole } from "../src/lib/rbac.js";
import {
  normalizePhone, isPhone, isDomain, isPath, isUrl, isEmail, oneOf, validateLegalSettings, legalPathConflicts,
} from "../src/lib/validate.js";
import { createRouter } from "../src/lib/router.js";

test("رمز عبور: هش و بررسی", async () => {
  const h = await hashPassword("correct horse battery staple", 10000);
  assert.match(h, /^pbkdf2\$10000\$/);
  assert.equal(await verifyPassword("correct horse battery staple", h), true);
  assert.equal(await verifyPassword("wrong password", h), false);
  assert.equal(await verifyPassword("x", "corrupt"), false);
});

test("safeEqual زمان‌ثابت", () => {
  assert.equal(safeEqual("abc", "abc"), true);
  assert.equal(safeEqual("abc", "abd"), false);
  assert.equal(safeEqual("abc", "abcd"), false);
});

test("HMAC callback", async () => {
  const a = await hmacHex("secret", "REF-1|success|1000");
  const b = await hmacHex("secret", "REF-1|success|1000");
  const c = await hmacHex("secret", "REF-1|success|2000");
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test("RBAC: حداقل دسترسی", () => {
  assert.equal(can("super_admin", "settings", "write"), true);
  assert.equal(can("content_author", "content", "write"), true);
  assert.equal(can("content_author", "content", "publish"), false);
  assert.equal(can("event_manager", "user", "list"), false);
  assert.equal(can("finance_manager", "payment", "refund"), true);
  assert.equal(can("member", "report", "read"), false);
  assert.equal(can("unknown", "settings", "read"), false);
  assert.equal(isKnownRole("member"), true);
  assert.equal(isKnownRole("root"), false);
  const p = permissionsOf("support_agent");
  assert.ok(p.ticket.includes("write"));
  assert.equal(p.settings, undefined);
});

test("شمارهٔ موبایل: ارقام فارسی و فاصله", () => {
  assert.equal(normalizePhone("۰۹۱۲ ۳۴۵ ۶۷۸۹"), "09123456789");
  assert.equal(normalizePhone("0912-345-6789"), "09123456789");
  assert.equal(isPhone("09123456789"), true);
  assert.equal(isPhone("08123456789"), false);
  assert.equal(isPhone("0912345678"), false);
});

test("اعتبارسنجی دامنه، مسیر، ایمیل و URL", () => {
  assert.equal(isDomain("damagroup.ir"), true);
  assert.equal(isDomain("up.damagroup.ir"), true);
  assert.equal(isDomain("bad_domain"), false);
  assert.equal(isPath("/up/legal/faq.html"), true);
  assert.equal(isPath("/privacy-policy"), true);
  assert.equal(isPath("privacy-policy"), false);
  assert.equal(isPath("//evil.com"), false);
  assert.equal(isUrl("https://bank.example/cb"), true);
  assert.equal(isUrl("javascript:alert(1)"), false);
  assert.equal(isEmail("info@atlaseco.io"), true);
  assert.throws(() => oneOf("root", ["admin", "member"], "نقش"));
});

test("مسیر حقوقی: یکتایی فقط درون هر دامنه", () => {
  const paths = {
    dama_privacy: "/privacy-policy",
    dama_terms: "/terms",
    up_privacy: "/privacy-policy",
    up_terms: "/terms",
    up_refund: "/refund-policy",
    up_faq: "/faq",
  };
  assert.equal(legalPathConflicts(paths).length, 0);
  assert.equal(validateLegalSettings({ paths, redirects: {} }).length, 0);

  const bad = { ...paths, up_terms: "/privacy-policy" };
  const conflicts = legalPathConflicts(bad);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0][2], "/privacy-policy");

  const invalid = validateLegalSettings({ paths: { ...paths, dama_privacy: "privacy-policy" }, redirects: {} });
  assert.ok(invalid.some((e) => e[0] === "legal.paths.dama_privacy"));

  const selfRedirect = validateLegalSettings({ paths, redirects: { up_faq: "/faq" } });
  assert.ok(selfRedirect.some((e) => e[0] === "legal.redirects.up_faq"));

  const missing = validateLegalSettings({ paths: { ...paths, up_refund: "" }, redirects: {} });
  assert.ok(missing.some((e) => e[0] === "legal.paths.up_refund"));
});

test("روتر: پارامتر و روش", () => {
  const r = createRouter();
  r.get("/api/v1/me", () => "me");
  r.patch("/api/v1/users/:id", () => "patch");
  const a = r.match("GET", "/api/v1/me");
  assert.equal(a.handler(), "me");
  const b = r.match("PATCH", "/api/v1/users/abc-123");
  assert.equal(b.params.id, "abc-123");
  assert.equal(r.match("POST", "/api/v1/me"), null);
  assert.equal(r.match("GET", "/api/v1/users"), null);
});
