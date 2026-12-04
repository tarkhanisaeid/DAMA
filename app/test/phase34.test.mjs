import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeFa, tokens, scoreFaq, answerFaq, sentiment, themes, analyzeFeedback,
  draftNews, forecastCapacity, sequenceDueAt, renderTemplate, templateVars,
} from "../src/lib/text.js";
import { tierFor, purchasePoints, summarizePoints, TIERS } from "../src/lib/loyalty.js";
import {
  normalizeLocale, dirOf, t, panelTitle, withTranslation, TRANSLATABLE, LOCALE_KEYS,
} from "../src/lib/i18n.js";
import {
  validateSequence, validateProduct, validateOrder, validateCall, validateSubmission,
  validateBrand, validateTranslation, validateReport,
} from "../src/lib/validate.js";
import { can } from "../src/lib/rbac.js";

const FAQS = [
  { id: "f1", question: "گواهی حضور چگونه صادر می‌شود؟", answer: "گواهی برای ثبت‌نام تأییدشده صادر می‌شود و با کد استعلام بررسی می‌شود.", keywords: "گواهی استعلام اعتبار حضور" },
  { id: "f2", question: "چگونه در رویداد ثبت‌نام کنم؟", answer: "از صفحهٔ رویدادها فرم ثبت‌نام را تکمیل کنید.", keywords: "ثبت نام رویداد کارگاه" },
  { id: "f3", question: "شرایط بازگشت وجه چیست؟", answer: "شرایط لغو و بازگشت وجه در صفحهٔ مربوط آمده است.", keywords: "لغو بازگشت وجه استرداد" },
];

test("متن فارسی: یکسان‌سازی و توکن", () => {
  assert.equal(normalizeFa("كيفيت  خوب"), "کیفیت خوب");
  assert.deepEqual(tokens("گواهیِ حضور چگونه صادر می‌شود؟"), ["گواهی", "حضور", "صادر"]);
  assert.ok(scoreFaq("گواهی حضور", FAQS[0]) > 0.5);
});

test("پاسخ‌گوی FAQ: تطابق و ارجاع", () => {
  const hit = answerFaq("گواهی حضورم را چطور استعلام کنم؟", FAQS);
  assert.equal(hit.matched, true);
  assert.equal(hit.answer.id, "f1");
  const miss = answerFaq("قیمت بیت‌کوین امروز چند است؟", FAQS);
  assert.equal(miss.matched, false);
  assert.equal(miss.answer, null);
  const reg = answerFaq("ثبت نام کارگاه", FAQS);
  assert.equal(reg.answer.id, "f2");
});

test("تحلیل بازخورد: قطبیت و موضوع", () => {
  assert.equal(sentiment("خیلی خوب و مفید بود").label, "مثبت");
  assert.equal(sentiment("پشتیبانی دیر پاسخ داد و مشکل داشت").label, "منفی");
  assert.ok(themes("درگاه پرداخت خطا داد").includes("ثبت‌نام و پرداخت"));
  const out = analyzeFeedback([
    { id: 1, body: "آموزش عالی بود", at: "2026-12-01" },
    { id: 2, body: "پشتیبانی دیر پاسخ داد", at: "2026-12-02" },
    { id: 3, body: "قیمت گران بود", at: "2026-12-03" },
  ]);
  assert.equal(out.total, 3);
  assert.equal(out.sentiment["مثبت"], 1);
  assert.equal(out.sentiment["منفی"], 2);
  assert.ok(out.themes.length >= 2);
});

test("دستیار محتوا: پیش‌نویس ساختاریافته", () => {
  const d = draftNews({ title: "فراخوان جدید", points: ["مهلت پایان بهمن", "شرکت برای همه آزاد است"], ecosystem: "داما لب", tone: "خبری" });
  assert.equal(d.title, "فراخوان جدید");
  assert.match(d.body, /فراخوان جدید/);
  assert.match(d.body, /مهلت پایان بهمن/);
  assert.ok(d.word_count > 5);
  assert.match(d.note, /بازبینی/);
});

test("پیش‌بینی ظرفیت", () => {
  const f = forecastCapacity([10, 20, 30], 30);
  assert.equal(f.method, "میانگین متحرک سه بازه");
  assert.equal(f.trend, "صعودی");
  assert.equal(f.projected, 30);
  assert.equal(f.fill_rate, 100);
  assert.equal(f.recommend_waitlist, true);
  assert.equal(forecastCapacity([10, 20, 30], 120).recommend_waitlist, false);
  assert.equal(forecastCapacity([], 10).projected, 0);
});

test("توالی پیام: زمان و متغیر", () => {
  assert.equal(sequenceDueAt("2026-12-01T00:00:00Z", 24), "2026-12-02T00:00:00.000Z");
  assert.equal(renderTemplate("سلام {{name}}", { name: "سارا" }), "سلام سارا");
  assert.deepEqual(templateVars("{{name}} و {{event}}").sort(), ["event", "name"]);
});

test("باشگاه مشتریان: سطح و امتیاز", () => {
  assert.equal(tierFor(0).key, "bronze");
  assert.equal(tierFor(300).key, "silver");
  assert.equal(tierFor(5000).key, "platinum");
  assert.equal(tierFor(200).next.remaining, 100);
  assert.equal(purchasePoints(250000), 25);
  const s = summarizePoints([{ points: 100, reason: "registration_confirmed" }, { points: 200, reason: "event_attended" }]);
  assert.equal(s.total, 300);
  assert.equal(s.tier.key, "silver");
  assert.equal(TIERS.length, 4);
});

test("چندزبانه: زبان، رشته و ترجمه", () => {
  assert.equal(normalizeLocale("EN"), "en");
  assert.equal(normalizeLocale("zz"), "fa");
  assert.equal(dirOf("ar"), "rtl");
  assert.equal(dirOf("en"), "ltr");
  assert.equal(t("en", "nav_shop"), "Shop");
  assert.equal(panelTitle("ar", "shop"), "المتجر والطلبات");
  assert.equal(LOCALE_KEYS.length, 3);
  const row = { id: "n1", title: "عنوان فارسی", summary: "خلاصه" };
  const tr = withTranslation(row, [{ locale: "en", field: "title", value: "English title" }], "en", TRANSLATABLE.news);
  assert.equal(tr.title, "English title");
  assert.equal(tr.summary, "خلاصه");
  assert.equal(tr.translated, true);
  const empty = withTranslation(row, [], "en", TRANSLATABLE.news);
  assert.equal(empty.title, "عنوان فارسی");
  assert.equal(empty.translated, false);
});

test("اعتبارسنجی فاز ۳", () => {
  assert.equal(validateSequence({ name: "خوش‌آمد", trigger: "lead_created", channel: "email", steps: [{ subject: "سلام", body: "متن", delay_hours: 0 }] }).length, 0);
  assert.ok(validateSequence({ name: "", steps: [] }).length >= 2);
  assert.ok(validateSequence({ name: "x", channel: "email", steps: [{ body: "متن", delay_hours: 0 }] }).some((e) => e[0] === "steps.0.subject"));
  assert.ok(validateSequence({ name: "x", steps: [{ body: "متن", delay_hours: -1 }] }).some((e) => e[0] === "steps.0.delay_hours"));
  assert.equal(validateReport({ name: "هفتگی", kind: "weekly", recipients: "a@b.ir" }).length, 0);
  assert.ok(validateReport({ name: "x", recipients: "bad" }).some((e) => e[0] === "recipients"));
});

test("اعتبارسنجی فاز ۴", () => {
  assert.equal(validateProduct({ slug: "dama-book", title: "کتاب", price: 1000, stock: 2 }).length, 0);
  assert.ok(validateProduct({ slug: "BAD SLUG", title: "" }).length >= 2);
  assert.equal(validateOrder({ name: "سارا", phone: "09123456789", items: [{ product_id: "p1", qty: 2 }] }).length, 0);
  assert.ok(validateOrder({ name: "سارا", phone: "09123456789", items: [] }).some((e) => e[0] === "items"));
  assert.ok(validateOrder({ name: "سارا", phone: "09123456789", items: [{ product_id: "p1", qty: 0 }] }).some((e) => e[0] === "items.0.qty"));
  assert.equal(validateCall({ slug: "call-2027", title: "فراخوان", deadline: "2027-01-01" }).length, 0);
  assert.ok(validateCall({ slug: "call", title: "x", deadline: "2027/01/01" }).some((e) => e[0] === "deadline"));
  assert.equal(validateSubmission({ name: "علی", phone: "09123456789", title: "اثر", description: "توضیح" }).length, 0);
  assert.equal(validateBrand({ slug: "dama", fa: "داما", domain: "damagroup.ir" }).length, 0);
  assert.ok(validateBrand({ slug: "dama", fa: "داما", domain: "bad_domain" }).length === 1);
  assert.equal(validateTranslation({ entity: "news", entity_id: "n1", locale: "en", field: "title", value: "Title" }).length, 0);
  assert.ok(validateTranslation({ entity: "news", entity_id: "n1", locale: "fa", field: "title", value: "x" }).some((e) => e[0] === "locale"));
});

test("RBAC فاز ۳ و ۴", () => {
  assert.equal(can("marketing_manager", "automation", "run"), true);
  assert.equal(can("crm_manager", "automation", "write"), false);
  assert.equal(can("crm_manager", "loyalty", "write"), true);
  assert.equal(can("content_author", "assistant", "write"), true);
  assert.equal(can("support_agent", "analysis", "read"), true);
  assert.equal(can("finance_manager", "order", "write"), true);
  assert.equal(can("content_editor", "shop", "write"), true);
  assert.equal(can("event_manager", "call", "judge"), true);
  assert.equal(can("org_admin", "registration", "read"), true);
  assert.equal(can("org_admin", "registration", "write"), false);
  assert.equal(can("org_admin", "org", "read"), true);
  assert.equal(can("org_admin", "org", "write"), false);
  assert.equal(can("content_editor", "brand", "write"), true);
  assert.equal(can("support_agent", "brand", "read"), false);
});
