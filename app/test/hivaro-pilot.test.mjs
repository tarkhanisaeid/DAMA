import test from "node:test";
import assert from "node:assert/strict";
import {
  ranks, pearson, spearman, criticalR, interpret,
  criterionScore, CRITERION_ITEMS,
} from "../src/routes/hivaro-pilot.js";

/* ─────────── آمار ─────────── */

test("رتبه‌دهی با تساوی درست کار می‌کند", () => {
  assert.deepEqual(ranks([3, 1, 2]), [3, 1, 2]);
  assert.deepEqual(ranks([10, 10, 20]), [1.5, 1.5, 3]);
  assert.deepEqual(ranks([5, 5, 5]), [2, 2, 2]);
});

test("پیرسون برای رابطهٔ خطی کامل یک است", () => {
  assert.equal(Math.round(pearson([1, 2, 3, 4], [2, 4, 6, 8]) * 1000) / 1000, 1);
  assert.equal(Math.round(pearson([1, 2, 3, 4], [8, 6, 4, 2]) * 1000) / 1000, -1);
});

test("پیرسون برای سری ثابت نال برمی‌گرداند", () => {
  assert.equal(pearson([1, 1, 1, 1], [1, 2, 3, 4]), null);
});

test("اسپیرمن برای رابطهٔ یکنوا حتی غیرخطی بالا می‌ماند", () => {
  // رابطهٔ یکنوا اما غیرخطی
  const x = [1, 2, 3, 4, 5];
  const y = [1, 4, 9, 16, 25];
  assert.equal(Math.round(spearman(x, y) * 1000) / 1000, 1);
});

test("مقدار بحرانی با بزرگ‌شدن نمونه کم می‌شود", () => {
  assert.ok(criticalR(10) > criticalR(20));
  assert.ok(criticalR(20) > criticalR(50));
  assert.ok(criticalR(5) === 1);
});

test("تفسیر هیچ‌گاه ادعای اعتبار نمی‌کند", () => {
  for (const [n, rho] of [[3, 0.9], [12, 0.95], [25, 0.1], [25, 0.8], [80, 0.6]]) {
    const v = interpret(n, rho);
    assert.ok(!v.fa.includes("اعتبارسنجی شد"), "ادعای اعتبار در تفسیر");
    assert.ok(!v.fa.includes("معتبر"), "واژهٔ معتبر در تفسیر");
  }
});

test("نمونهٔ کوچک، نتیجهٔ قطعی نمی‌دهد", () => {
  assert.equal(interpret(3, 0.9).level, "insufficient");
  assert.equal(interpret(12, 0.95).level, "very_early");
  assert.equal(interpret(40, 0.1).level, "none");
  assert.equal(interpret(40, 0.8).level, "signal");
});

/* ─────────── پرسش‌نامه ─────────── */

test("نمرهٔ معیار از ۱ تا ۵ محاسبه و معکوس‌ها درست می‌شوند", () => {
  // همه ۵ → موارد مستقیم ۵، معکوس‌ها ۱
  const all5 = Object.fromEntries(CRITERION_ITEMS.map((i) => [i.key, 5]));
  const s = criterionScore(all5);
  const reverses = CRITERION_ITEMS.filter((i) => i.reverse).length;
  const expected = ((CRITERION_ITEMS.length - reverses) * 5 + reverses * 1) / CRITERION_ITEMS.length;
  assert.equal(s, Math.round(expected * 100) / 100);
});

test("پاسخ ناقص یا خارج از بازه رد می‌شود", () => {
  assert.throws(() => criterionScore({ q1: 3 }), (e) => e.status === 400);
  assert.throws(() => criterionScore({ ...Object.fromEntries(CRITERION_ITEMS.map((i) => [i.key, 3])), q1: 9 }), (e) => e.status === 400);
});

test("پرسش‌نامه شش گویه دارد و همه فارسی‌اند", () => {
  assert.equal(CRITERION_ITEMS.length, 6);
  for (const i of CRITERION_ITEMS) assert.match(i.fa, /[؀-ۿ]/);
});
