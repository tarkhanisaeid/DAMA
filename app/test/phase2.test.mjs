import test from "node:test";
import assert from "node:assert/strict";

import {
  validateNews, validateContact, validateCampaign, validateTicket,
  ecosystemsOf, certificateSerial, RX_SERIAL, ECOSYSTEM_SLUGS,
} from "../src/lib/validate.js";
import { can } from "../src/lib/rbac.js";

test("خبر: اعتبارسنجی کد، دامنه و زیست‌بوم", () => {
  assert.equal(validateNews({ slug: "ai-lab-call", title: "فراخوان", scope: "dama", ecosystems: ["lab", "up"] }).length, 0);
  assert.ok(validateNews({ slug: "BAD SLUG", title: "x", scope: "dama" }).some((e) => e[0] === "slug"));
  assert.ok(validateNews({ slug: "ok-slug", title: "", scope: "dama" }).some((e) => e[0] === "title"));
  assert.ok(validateNews({ slug: "ok-slug", title: "x", scope: "other" }).some((e) => e[0] === "scope"));
  assert.ok(validateNews({ slug: "ok-slug", title: "x", scope: "dama", ecosystems: ["unknown"] }).some((e) => e[0] === "ecosystems"));
  assert.ok(validateNews({ slug: "ok-slug", title: "x", scope: "dama", status: "live" }).some((e) => e[0] === "status"));
});

test("خبر: زیست‌بوم‌ها یکتا و معتبر", () => {
  assert.deepEqual(ecosystemsOf(["lab", "LAB", " up ", ""]), ["lab", "up"]);
  assert.throws(() => ecosystemsOf(["academy"]), /معتبر نیست/);
  assert.equal(ECOSYSTEM_SLUGS.length, 9);
});

test("مخاطب CRM: نام، موبایل و ایمیل", () => {
  assert.equal(validateContact({ name: "سارا", phone: "۰۹۱۲ ۳۴۵ ۶۷۸۹" }).length, 0);
  assert.ok(validateContact({ name: "", phone: "09123456789" }).some((e) => e[0] === "name"));
  assert.ok(validateContact({ name: "سارا", phone: "123" }).some((e) => e[0] === "phone"));
  assert.ok(validateContact({ name: "سارا", phone: "09123456789", email: "bad" }).some((e) => e[0] === "email"));
  assert.ok(validateContact({ name: "سارا", phone: "09123456789", lifecycle: "vip" }).some((e) => e[0] === "lifecycle"));
});

test("کمپین: کانال، متن و موضوع ایمیل", () => {
  assert.equal(validateCampaign({ name: "خبرنامه", channel: "email", subject: "تازه‌ها", body: "متن" }).length, 0);
  assert.equal(validateCampaign({ name: "پیامک", channel: "sms", body: "متن" }).length, 0);
  assert.ok(validateCampaign({ name: "ایمیل", channel: "email", body: "متن" }).some((e) => e[0] === "subject"));
  assert.ok(validateCampaign({ name: "x", channel: "fax", body: "متن" }).some((e) => e[0] === "channel"));
  assert.ok(validateCampaign({ name: "x", channel: "sms", body: "" }).some((e) => e[0] === "body"));
});

test("تیکت: تماس عمومی و دسته", () => {
  assert.equal(validateTicket({ subject: "مشکل", body: "شرح", name: "علی", phone: "09123456789" }, { requireContact: true }).length, 0);
  assert.ok(validateTicket({ subject: "", body: "شرح", name: "علی", phone: "09123456789" }, { requireContact: true }).some((e) => e[0] === "subject"));
  assert.ok(validateTicket({ subject: "x", body: "y", name: "", phone: "09123456789" }, { requireContact: true }).some((e) => e[0] === "name"));
  assert.ok(validateTicket({ subject: "x", body: "y", name: "علی", phone: "abc" }, { requireContact: true }).some((e) => e[0] === "phone"));
  assert.ok(validateTicket({ subject: "x", body: "y", category: "داخلی" }, { requireContact: false }).some((e) => e[0] === "category"));
});

test("گواهی: قالب سریال", () => {
  const s = certificateSerial(5, 12);
  assert.equal(s, "DAMA-CERT-05-0012");
  assert.equal(RX_SERIAL.test(s), true);
  assert.equal(RX_SERIAL.test("CERT-12-0001"), false);
});

test("RBAC فاز ۲: خبر، CRM، گواهی", () => {
  assert.equal(can("content_author", "news", "write"), true);
  assert.equal(can("content_author", "news", "publish"), false);
  assert.equal(can("content_editor", "news", "publish"), true);
  assert.equal(can("event_manager", "news", "read"), true);
  assert.equal(can("crm_manager", "crm", "write"), true);
  assert.equal(can("support_agent", "crm", "write"), false);
  assert.equal(can("marketing_manager", "campaign", "send"), true);
  assert.equal(can("academy_admin", "certificate", "issue"), true);
  assert.equal(can("support_agent", "certificate", "issue"), false);
  assert.equal(can("member", "news", "read"), false);
});
