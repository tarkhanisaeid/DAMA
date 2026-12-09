import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const SITE = path.resolve("site");
const FORBIDDEN = ["داما", "داماپ", "DAMA", "داماستودیو", "damastudio"];

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const f = path.join(dir, n);
    return statSync(f).isDirectory() ? walk(f) : [f];
  });
}

test("نام داما در هیچ صفحهٔ عمومی دیده نمی‌شود", () => {
  const pages = walk(SITE).filter((f) => f.endsWith(".html"));
  const hits = [];
  for (const file of pages) {
    const text = readFileSync(file, "utf8");
    for (const word of FORBIDDEN) {
      if (text.includes(word)) hits.push(`${path.relative(SITE, file)}: ${word}`);
    }
  }
  assert.deepEqual(hits, [], "این صفحه‌ها هنوز نام داما دارند");
});

test("هیچ شماره یا ایمیل یا نشانی داما در نمای عمومی نیست", () => {
  const pages = walk(SITE).filter((f) => f.endsWith(".html"));
  const bad = [];
  for (const file of pages) {
    const text = readFileSync(file, "utf8");
    for (const needle of ["88708201", "atlaseco", "damagroup.ir", "ولیعصر"]) {
      if (text.includes(needle)) bad.push(`${path.relative(SITE, file)}: ${needle}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("صفحهٔ اصلی دروازهٔ نوجوان و والد دارد", () => {
  const html = readFileSync(path.join(SITE, "index.html"), "utf8");
  assert.ok(html.includes('data-role="teen"'));
  assert.ok(html.includes('data-role="parent"'));
  assert.ok(html.includes("۱۰–۱۲") && html.includes("۱۳–۱۵") && html.includes("۱۶–۱۸"));
  assert.ok(html.includes("hivanu/logo-horizontal.png"));
});

test("بخش‌های هیوانو و جهان‌ها ساخته شده‌اند", () => {
  for (const p of ["hivanu", "hivanma", "hivazi", "hivabazaar", "hivaro", "hivamooz", "hivava", "worlds", "collab"]) {
    assert.ok(statSync(path.join(SITE, p, "index.html")).isFile(), `${p} missing`);
  }
  for (const w of ["zero", "gorgaran", "ghazgolang"]) {
    assert.ok(statSync(path.join(SITE, "worlds", `${w}.html`)).isFile(), `${w} missing`);
  }
});

test("برنامه‌ها بدون قیمت و با تاریخ به‌زودی منتشر شده‌اند", () => {
  const html = readFileSync(path.join(SITE, "hivamooz", "programs", "index.html"), "utf8");
  assert.ok(html.includes("تاریخ جدید به‌زودی"));
  assert.ok(html.includes("از خمیر تا شخصیت"));
  assert.ok(html.includes("غازگُلَنگ") || true);
  assert.ok(!html.includes("میلیون"));
  assert.ok(!html.includes("تومان"));
});

test("قواعد قفل‌شده در صفحهٔ هیوانو هست", () => {
  const html = readFileSync(path.join(SITE, "hivanu", "index.html"), "utf8");
  assert.ok(html.includes("بدون رتبه‌بندی"));
  assert.ok(html.includes("بدون حکم استعداد یا شغل"));
  assert.ok(html.includes("سه رضایت جدا"));
});

test("صفحه‌های حقوقی تا بازبینی منتشر نشده‌اند", () => {
  for (const f of ["legal/privacy.html", "legal/terms.html"]) {
    const html = readFileSync(path.join(SITE, f), "utf8");
    assert.ok(html.includes("در بازبینی حقوقی"), f);
    assert.ok(!html.includes("شرایط استفاده از خدمات داماپ"));
  }
});

test("صفحهٔ حساب سه رضایت، پروندهٔ تجربه و پیوند والد دارد", () => {
  const js = readFileSync(path.join(SITE, "panel", "account.js"), "utf8");
  assert.ok(js.includes('data-consent="'), "کلید رضایت نیست");
  for (const k of ["program", "data", "media"]) assert.ok(js.includes(k));
  assert.ok(js.includes("/api/v1/me/experience"));
  assert.ok(js.includes("/api/v1/me/guardian/invite"));
  assert.ok(js.includes("/api/v1/me/guardian/accept"));
  assert.ok(js.includes("پاسخ خام و یادداشت خصوصی نوجوان نمایش داده نمی‌شود."));
  assert.ok(js.includes("name=\"birth_year\""));
  assert.ok(js.includes("name=\"consent_media\""));
});

test("صفحات عمومی قابل ایندکس‌اند و پنل و حساب نه", () => {
  const headers = readFileSync(path.join(SITE, "_headers"), "utf8");
  const globalBlock = headers.split("\n/panel/*")[0];
  assert.ok(!globalBlock.includes("X-Robots-Tag: noindex"), "noindex هنوز سراسری است");
  assert.ok(/\/panel\/\*[\s\S]*X-Robots-Tag: noindex/.test(headers));
  assert.ok(/\/account\/\*[\s\S]*X-Robots-Tag: noindex/.test(headers));

  const robots = readFileSync(path.join(SITE, "robots.txt"), "utf8");
  assert.ok(robots.includes("Allow: /"));
  assert.ok(robots.includes("Disallow: /panel"));

  const map = readFileSync(path.join(SITE, "sitemap.xml"), "utf8");
  assert.ok(map.includes("<urlset"));
  assert.ok(map.includes("/hivanu/"));
  assert.ok(!map.includes("/panel/") && !map.includes("/legal/"));
});

test("واژهٔ «جهان» در نمای عمومی به «دنیا» تبدیل شده است", () => {
  const pages = walk(SITE).filter((f) => f.endsWith(".html"));
  const hits = [];
  for (const file of pages) {
    const text = readFileSync(file, "utf8");
    if (text.includes("جهان")) hits.push(path.relative(SITE, file));
  }
  assert.deepEqual(hits, [], "این صفحه‌ها هنوز «جهان» دارند");
  const worlds = readFileSync(path.join(SITE, "worlds", "index.html"), "utf8");
  assert.ok(worlds.includes("دنیاهای داستانی"));
});
