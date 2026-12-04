import test from "node:test";
import assert from "node:assert/strict";
import { answerFaq, rankFaq, normalizeFa } from "../src/lib/text.js";

const ITEMS = [
  { id: "a", category: "عضویت", question: "چگونه عضو شوم؟", answer: "از گزینهٔ ثبت‌نام استفاده کنید.", keywords: "چطور ثبت نام کنم عضویت حساب" },
  { id: "b", category: "عضویت", question: "افراد زیر سن قانونی می‌توانند ثبت‌نام کنند؟", answer: "با رضایت ولی.", keywords: "سن قانونی رضایت" },
  { id: "c", category: "پرداخت", question: "اگر پول کسر شد چه کنم؟", answer: "شناسهٔ تراکنش را نگه دارید.", keywords: "پرداخت پول کسر تراکنش" },
  { id: "d", category: "رویداد", question: "اگر ظرفیت پر شود چه کنم؟", answer: "در فهرست انتظار عضو شوید.", keywords: "ظرفیت پر فهرست انتظار" },
];

test("پاسخ‌گو: پرسش پرتکرار درست انتخاب می‌شود", () => {
  assert.equal(answerFaq("چطور ثبت نام کنم", ITEMS).answer.id, "a");
  assert.equal(answerFaq("پول کسر شد", ITEMS).answer.id, "c");
  assert.equal(answerFaq("ظرفیت پر شد", ITEMS).answer.id, "d");
});

test("پاسخ‌گو: پرسش بی‌ربط پاسخ نمی‌گیرد", () => {
  const out = answerFaq("قیمت بیت‌کوین امروز چند است", ITEMS);
  assert.equal(out.matched, false);
  assert.equal(out.answer, null);
});

test("رتبه‌بندی: وزن واژه‌های کمیاب بیشتر است", () => {
  const ranked = rankFaq("ثبت نام", ITEMS);
  assert.ok(ranked.length >= 1);
  assert.equal(ranked[0].item.id, "a");
  assert.ok(ranked[0].score <= 1);
});

test("یکسان‌سازی عربی/فارسی در جست‌وجو", () => {
  assert.equal(normalizeFa("ثبت‌نام"), "ثبت نام");
  assert.equal(normalizeFa("كيفيت"), "کیفیت");
});
