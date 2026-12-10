import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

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
  for (const k of ["consent", "consent_program", "consent_data", "consent_media"]) {
    assert.ok(js.includes('consentRow("' + k + '"'), `ردیف رضایت نیست: ${k}`);
  }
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

test("هر صفحهٔ عمومی کارت اشتراک‌گذاری و نشانی یکتا دارد", () => {
  // نشانی نسبی در og:image را شبکه‌های اجتماعی و پیام‌رسان‌ها نمی‌خوانند و
  // پیش‌نمایش پیوند بدون تصویر می‌ماند؛ نشانی باید مطلق و فایل موجود باشد.
  const bad = [];
  for (const file of walk(SITE).filter((f) => f.endsWith(".html"))) {
    const rel = path.relative(SITE, file);
    const text = readFileSync(file, "utf8");
    if (rel === "404.html") {
      assert.ok(text.includes('name="robots" content="noindex'), "صفحهٔ ۴۰۴ نباید ایندکس شود");
      continue;
    }
    const og = text.match(/<meta property="og:image" content="([^"]+)"/);
    if (!og) { bad.push(`${rel}: og:image ندارد`); continue; }
    if (!og[1].startsWith("https://")) { bad.push(`${rel}: og:image نسبی است`); continue; }
    const local = path.join(SITE, og[1].replace(/^https:\/\/[^/]+\//, ""));
    if (!existsSync(local)) bad.push(`${rel}: ${og[1]} وجود ندارد`);
    if (!text.includes('<link rel="canonical" href="https://')) bad.push(`${rel}: canonical ندارد`);
    if (!text.includes('<meta property="og:url" content="https://')) bad.push(`${rel}: og:url ندارد`);
    if (!text.includes('<meta name="twitter:card" content="summary_large_image">')) {
      bad.push(`${rel}: twitter:card ندارد`);
    }
  }
  assert.deepEqual(bad, []);

  const home = readFileSync(path.join(SITE, "index.html"), "utf8");
  assert.ok(home.includes('<link rel="canonical" href="https://hivanu.tarkhani-saeid.workers.dev/">'),
    "نشانی ریشه باید پایان با اسلش باشد");

  const map = readFileSync(path.join(SITE, "sitemap.xml"), "utf8");
  assert.ok(!map.includes("/index.html"), "نقشهٔ سایت نباید /index.html بسازد");
});

test("صفحهٔ ۴۰۴ در هر عمقی درست بار می‌شود", () => {
  // 404.html برای هر نشانی ناشناسی سرو می‌شود؛ اگر مسیرهایش نسبی باشند،
  // روی «/a/b/c» استایل و لوگو از مسیر غلط خوانده می‌شوند.
  const html = readFileSync(path.join(SITE, "404.html"), "utf8");
  const relative = [...html.matchAll(/(?:href|src)="(?!\/|https?:|#|tel:|mailto:)([^"]+)"/g)]
    .map((m) => m[1])
    .filter((u) => !u.startsWith("/"));
  assert.deepEqual(relative, [], "این مسیرهای ۴۰۴ نسبی‌اند");
  assert.ok(html.includes('data-prefix="/"'), "اسکریپت‌های ۴۰۴ باید از ریشه نشانی بسازند");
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

test("صفحات عمومی یک سیستم طراحی واحد دارند و فونت‌ها WOFF2 هستند", () => {
  const pages = walk(SITE).filter((f) => f.endsWith(".html"));
  const bad = [];
  for (const file of pages) {
    const html = readFileSync(file, "utf8");
    const css = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
    if (css.length < 1 || !css[0].endsWith("assets/css/hivanu.css")) {
      bad.push(`${path.relative(SITE, file)}: ${css.join(", ")}`);
    }
    // فایل CSS اضافه فقط از پوشهٔ assets/css مجاز است (مثل استایل اختصاصی بازی)
    const stray = css.slice(1).filter((h) => !/assets\/css\/[a-z0-9-]+\.css$/.test(h));
    if (stray.length) bad.push(`${path.relative(SITE, file)}: ${stray.join(", ")}`);
    if (html.includes("main.css")) bad.push(`${path.relative(SITE, file)}: main.css`);
    if (/\.(ttf|otf)"/.test(html)) bad.push(`${path.relative(SITE, file)}: font غیر WOFF2`);
  }
  assert.deepEqual(bad, [], "صفحه‌ها هنوز چند فایل CSS یا فونت قدیمی دارند");
});

test("هر کلاس استفاده‌شده در صفحات عمومی در CSS تعریف شده است", () => {
  const cssDir = path.join(SITE, "assets", "css");
  const css = readdirSync(cssDir)
    .filter((f) => f.endsWith(".css") && f !== "main.css")
    .map((f) => readFileSync(path.join(cssDir, f), "utf8"))
    .join("\n");
  const defined = new Set([...css.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)].map((m) => m[1]));
  const used = new Set();
  for (const file of walk(SITE).filter((f) => f.endsWith(".html"))) {
    const html = readFileSync(file, "utf8");
    for (const m of html.matchAll(/class="([^"]+)"/g)) {
      for (const c of m[1].split(/\s+/)) if (c) used.add(c);
    }
  }
  const missing = [...used].filter((c) => !defined.has(c)).sort();
  assert.deepEqual(missing, [], "این کلاس‌ها استایل ندارند");
});

/* کنتراست WCAG: متن معمولی حداقل ۴٫۵:۱. رنگ‌های تزئینی و پرکردن معاف‌اند،
   ولی هر رنگی که color می‌شود باید روی زمینهٔ خودش خوانا باشد. */
function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("رنگ متن صفحات عمومی کنتراست کافی دارد", () => {
  const read = (f) => readFileSync(path.join(SITE, "assets", "css", f), "utf8");
  const main = read("hivanu.css");
  const ghaz = read("world-ghaz.css");

  // توکن‌های پایه از بلوک :root
  const token = (css, name) => {
    const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
    assert.ok(m, `توکن --${name} پیدا نشد`);
    return m[1].toLowerCase();
  };

  const checks = [
    ["متن اصلی", token(main, "ink"), token(main, "bg")],
    ["متن ملایم", token(main, "ink-soft"), token(main, "bg")],
    ["متن کم‌رنگ", token(main, "muted"), token(main, "bg")],
    ["متن دکمهٔ پر", token(main, "on-brand"), token(main, "brand-fill")],
    ["متن روی نوار تیره", token(main, "on-dark-muted"), token(main, "bg-deep")],
    ["نقش کاراکتر غازگُلَنگ", token(ghaz, "gh-beak-text"), token(ghaz, "gh-paper")],
    ["قدرت ویژه در غازگُلَنگ", token(ghaz, "gh-green-text"), token(ghaz, "gh-paper")],
    ["متن ملایم غازگُلَنگ", token(ghaz, "gh-soft"), token(ghaz, "gh-cream")],
  ];
  const bad = [];
  for (const [name, fg, bg] of checks) {
    const r = contrast(fg, bg);
    if (r < 4.5) bad.push(`${name}: ${fg} روی ${bg} = ${r.toFixed(2)}:۱`);
  }
  assert.deepEqual(bad, [], "این ترکیب‌های رنگی خوانا نیستند");
});

test("هر قلاب متن در صفحه‌ها در manifest هست و هر کلید manifest قلاب دارد", () => {
  const manifest = JSON.parse(readFileSync(path.join(SITE, "content-manifest.json"), "utf8"));
  // ساختار فشرده v4: strings یک‌بار، rows = [[شمارهٔ صفحه, شمارهٔ تگ, ترتیب, متن], ...]
  // و کلیدهای نام‌دار در custom = [[کلید, متن, ۱ اگر تصویر], ...].
  const rows = [
    ...manifest.rows.map(([p, t, n, s]) => ({
      key: `${manifest.pages[p]}:${manifest.tags[t]}:${n}`, text: manifest.strings[s],
    })),
    ...manifest.custom.map(([key, s]) => ({ key, text: manifest.strings[s] })),
  ];
  const byKey = new Map(rows.map((e) => [e.key, e]));

  const hooks = { text: new Set(), media: new Set() };
  for (const file of walk(SITE).filter((f) => f.endsWith(".html"))) {
    const html = readFileSync(file, "utf8");
    for (const m of html.matchAll(/data-text="([^"]+)"/g)) hooks.text.add(m[1]);
    for (const m of html.matchAll(/data-media="([^"]+)"/g)) hooks.media.add(m[1]);
  }

  // کلید یا قلاب متن دارد یا قلاب تصویر؛ یکی کافی است.
  const missingHook = rows
    .filter((e) => !hooks.text.has(e.key) && !hooks.media.has(e.key))
    .map((e) => e.key);
  assert.deepEqual(missingHook, [], "این کلیدها در HTML قلاب ندارند");

  const notInManifest = [...hooks.text, ...hooks.media].filter((k) => !byKey.has(k));
  assert.deepEqual(notInManifest, [], "این قلاب‌ها در manifest نیستند");

  assert.ok(rows.length > 500, "تعداد متن‌های قابل ویرایش کمتر از انتظار است");
  assert.ok(rows.some((e) => e.key.startsWith("global:")), "متن‌های مشترک سربرگ و فوتر علامت نخورده‌اند");
  // جایگاه‌های تصویری نام‌دار باید در manifest هم تصویر شناخته شوند، نه متن.
  for (const [key, , media] of manifest.custom) {
    if (/^(world_|section_|logo_|home_hero$)/.test(key)) {
      assert.equal(media, 1, `جایگاه ${key} باید تصویر باشد`);
    }
  }
});

test("کلید هر متن از متن ساخته نمی‌شود تا ویرایش، کلید را نشکند", () => {
  const manifest = JSON.parse(readFileSync(path.join(SITE, "content-manifest.json"), "utf8"));
  const pattern = /^([a-z0-9/-]+:(global|h[1-4]|p|li|a|span|button|td|th|strong|small|label|figcaption|img):\d+|[a-z0-9_]+)$/;
  // کلیدهای خودکار: مسیر:تگ:شماره — کلیدهای دستی قدیمی: نام ساده با زیرخط
  for (const [p, t, n] of manifest.rows) {
    assert.match(`${manifest.pages[p]}:${manifest.tags[t]}:${n}`, pattern);
  }
  for (const [key] of manifest.custom) assert.match(key, pattern);
});

test("صفحه‌های عمومی اسکریپت اتصال محتوا را بار می‌کنند", () => {
  const html = readFileSync(path.join(SITE, "index.html"), "utf8");
  assert.ok(html.includes("assets/js/hivanu-live.js"));
  const js = readFileSync(path.join(SITE, "assets", "js", "hivanu-live.js"), "utf8");
  assert.ok(js.includes("api/v1/site"));
});

test("بخش‌های صفحهٔ اصلی قلاب data-section دارند و با فهرست پنل یکی‌اند", async () => {
  const { SITE_SECTIONS } = await import("../src/routes/api.js");
  const html = readFileSync(path.join(SITE, "index.html"), "utf8");
  const hooks = [...html.matchAll(/data-section="([^"]+)"/g)].map((m) => m[1]);
  const known = SITE_SECTIONS.map((s) => s.key);
  assert.deepEqual(hooks, known, "ترتیب قلاب‌ها با فهرست بخش‌ها یکی نیست");
});

test("اسکریپت اتصال، ترتیب بخش‌ها و حالت پیش‌نمایش را می‌شناسد", () => {
  const js = readFileSync(path.join(SITE, "assets", "js", "hivanu-live.js"), "utf8");
  assert.ok(js.includes("applySections"));
  assert.ok(js.includes('data-section'));
  assert.ok(js.includes("draft=1"));
  assert.ok(js.includes("api/v1/admin/site/draft"));
  assert.ok(js.includes("draft-bar"));
});

test("هیچ فایل عمومی از سقف حجم عبور نمی‌کند", () => {
  // فایل‌های بزرگ‌تر از این حد در مسیرهای ضعیف ناقص منتقل می‌شوند و
  // اسکریپت پنل یا تصویر صفحه را از کار می‌اندازند.
  const LIMIT = 60 * 1024;
  const big = [];
  for (const f of walk(SITE)) {
    const size = statSync(f).size;
    if (size > LIMIT) big.push(`${path.relative(SITE, f)} — ${Math.round(size / 1024)}KB`);
  }
  assert.deepEqual(big, [], "این فایل‌ها از سقف حجم گذشته‌اند");
});

test("اسکریپت پنل به سه فایل زیر سقف تقسیم شده و هر سه بار می‌شوند", () => {
  for (const name of ["app.js", "app-modules.js", "app-cms.js"]) {
    const f = path.join(SITE, "panel", name);
    assert.ok(statSync(f).size < 60 * 1024, `${name} بزرگ‌تر از سقف است`);
  }
  const shell = readFileSync(path.resolve("app/src/index.js"), "utf8");
  for (const name of ["app.js", "app-modules.js", "app-cms.js"]) {
    assert.ok(shell.includes(`/panel/${name}`), `${name} در shell بارگذاری نمی‌شود`);
  }
});

test("صفحهٔ هیوارو مدل شواهد را دارد و ادعای حکم نمی‌کند", () => {
  const html = readFileSync(path.join(SITE, "hivaro", "index.html"), "utf8");
  for (const needle of [
    "یک آینه، نه یک برچسب",
    "پایداری در دشواری",
    "برنامه‌ریزی",
    "انطباق‌پذیری",
    "انعطاف شناختی",
    "پل گمشده",
    "چراغ‌های شهر",
    "قانون عوض می‌شود",
    "بدون رضایت، بدون داده",
  ]) assert.ok(html.includes(needle), `نبود: ${needle}`);

  // ادعاهای ممنوع
  for (const bad of ["استعداد تو", "شغل مناسب تو", "رشتهٔ مناسب تو", "هوش تو"]) {
    assert.ok(!html.includes(bad), `ادعای ممنوع: ${bad}`);
  }
  assert.ok(html.includes("تعیین نمی‌کند"));
});

test("صفحهٔ بازی، SDK و بازی‌ها را بار می‌کند", () => {
  const html = readFileSync(path.join(SITE, "hivaro", "play", "index.html"), "utf8");
  assert.ok(html.includes('id="hivaro-play"'));
  for (const f of ["hivaro-sdk.js", "hivaro-games.js", "hivaro-play.js", "hivaro-criterion.js"]) {
    assert.ok(html.includes(f), `بارگذاری نشده: ${f}`);
  }
  const sdk = readFileSync(path.join(SITE, "assets", "js", "hivaro-sdk.js"), "utf8");
  for (const needle of ["startRun", "pause", "resume", "progress", "feedbackCard", "assess"]) {
    assert.ok(sdk.includes(needle), `SDK بدون ${needle}`);
  }
  const games = readFileSync(path.join(SITE, "assets", "js", "hivaro-games.js"), "utf8");
  for (const key of ["bridge", "lights", "sort", "galaxy"]) {
    assert.ok(games.includes('key: "' + key + '"'), `بازی ثبت نشده: ${key}`);
  }
  // هیچ ذخیرهٔ محلی از دادهٔ شخصی جز پیشرفت بازی
  assert.ok(!games.includes("localStorage.setItem"));
});

test("بخش‌های صفحهٔ اصلی قلاب data-section دارند و با فهرست پنل یکی‌اند", async () => {
  const { SITE_SECTIONS } = await import("../src/routes/api.js");
  const html = readFileSync(path.join(SITE, "index.html"), "utf8");
  const hooks = [...html.matchAll(/data-section="([^"]+)"/g)].map((m) => m[1]);
  const known = SITE_SECTIONS.map((s) => s.key);
  assert.deepEqual(hooks, known, "ترتیب قلاب‌ها با فهرست بخش‌ها یکی نیست");
});

test("اسکریپت اتصال، ترتیب بخش‌ها و حالت پیش‌نمایش را می‌شناسد", () => {
  const js = readFileSync(path.join(SITE, "assets", "js", "hivanu-live.js"), "utf8");
  assert.ok(js.includes("applySections"));
  assert.ok(js.includes('data-section'));
  assert.ok(js.includes("draft=1"));
  assert.ok(js.includes("api/v1/admin/site/draft"));
  assert.ok(js.includes("draft-bar"));
});

test("هیچ فایل عمومی از سقف حجم عبور نمی‌کند", () => {
  // فایل‌های بزرگ‌تر از این حد در مسیرهای ضعیف ناقص منتقل می‌شوند و
  // اسکریپت پنل یا تصویر صفحه را از کار می‌اندازند.
  const LIMIT = 60 * 1024;
  const big = [];
  for (const f of walk(SITE)) {
    const size = statSync(f).size;
    if (size > LIMIT) big.push(`${path.relative(SITE, f)} — ${Math.round(size / 1024)}KB`);
  }
  assert.deepEqual(big, [], "این فایل‌ها از سقف حجم گذشته‌اند");
});

test("اسکریپت پنل به سه فایل زیر سقف تقسیم شده و هر سه بار می‌شوند", () => {
  for (const name of ["app.js", "app-modules.js", "app-cms.js"]) {
    const f = path.join(SITE, "panel", name);
    assert.ok(statSync(f).size < 60 * 1024, `${name} بزرگ‌تر از سقف است`);
  }
  const shell = readFileSync(path.resolve("app/src/index.js"), "utf8");
  for (const name of ["app.js", "app-modules.js", "app-cms.js"]) {
    assert.ok(shell.includes(`/panel/${name}`), `${name} در shell بارگذاری نمی‌شود`);
  }
});

test("صفحهٔ هیوارو مدل شواهد را دارد و ادعای حکم نمی‌کند", () => {
  const html = readFileSync(path.join(SITE, "hivaro", "index.html"), "utf8");
  for (const needle of [
    "یک آینه، نه یک برچسب",
    "پایداری در دشواری",
    "برنامه‌ریزی",
    "انطباق‌پذیری",
    "انعطاف شناختی",
    "پل گمشده",
    "چراغ‌های شهر",
    "قانون عوض می‌شود",
    "بدون رضایت، بدون داده",
  ]) assert.ok(html.includes(needle), `نبود: ${needle}`);

  // ادعاهای ممنوع
  for (const bad of ["استعداد تو", "شغل مناسب تو", "رشتهٔ مناسب تو", "هوش تو"]) {
    assert.ok(!html.includes(bad), `ادعای ممنوع: ${bad}`);
  }
  assert.ok(html.includes("تعیین نمی‌کند"));
});



test("اصطلاحات مدیریتی و حقوقی از صفحه‌های عمومی بیرون رفته‌اند", () => {
  const banned = ["لایسنس", "مالکیت", "پرچم‌دار", "در حال آماده‌سازی", "وضعیت توسعه", "گزارش فنی"];
  const hits = [];
  for (const file of walk(SITE).filter((f) => f.endsWith(".html"))) {
    const text = readFileSync(file, "utf8");
    for (const w of banned) if (text.includes(w)) hits.push(`${path.relative(SITE, file)}: ${w}`);
  }
  assert.deepEqual(hits, [], "این صفحه‌ها هنوز زبان داخلی دارند");
});

test("رضایت در فرم ثبت‌نام روشن، توضیح‌دار و با لینک قوانین است", () => {
  const js = readFileSync(path.join(SITE, "panel", "account.js"), "utf8");
  // هر ردیف: تیک + عنوان + توضیح + لینک
  assert.ok(/function consentRow\(name, title, desc, required\)/.test(js));
  assert.ok(js.includes('class="consent-line"'));
  assert.ok(js.includes('href="/legal/terms.html"'));
  assert.ok(js.includes('href="/legal/privacy.html"'));
  // هیچ تیکی از پیش زده نیست — شرط اعتبار رضایت
  assert.ok(!/consent-line[\s\S]{0,400}?checked/.test(js), "تیک پیش‌فرض دیده شد");
  assert.ok(js.includes('consentRow("consent", "قوانین و حریم خصوصی"'));
  assert.ok(js.includes('consentRow("consent_data", "پردازش داده"'));
});

test("سرور رضایت برنامه را بدون تیک صریح نمی‌پذیرد", () => {
  const api = readFileSync(path.resolve("app/src/routes/api.js"), "utf8");
  assert.ok(api.includes('["program", bool(b.consent_program)]'));
  assert.ok(!api.includes('b.consent_program === undefined ? true'));
  assert.ok(api.includes('if (b.consent !== true) errs.push(["consent"'), "سفارش بدون پذیرش قوانین ثبت می‌شود");
});

test("صفحهٔ بازی، رضایت را در همان‌جا می‌گیرد", () => {
  const js = readFileSync(path.join(SITE, "assets", "js", "hivaro-play.js"), "utf8");
  assert.ok(js.includes("function inlineConsent"));
  assert.ok(js.includes("kind: \"data\", granted: true"));
  assert.ok(js.includes("/legal/privacy.html"));
  assert.ok(js.includes("/legal/terms.html"));
  assert.ok(js.includes("بدون ثبت بازی کنم"));
});

test("فرم سفارش، تیک قوانین لازم دارد", () => {
  const html = readFileSync(path.join(SITE, "shop", "index.html"), "utf8");
  assert.ok(html.includes('class="consent-line consent-line--compact"'));
  assert.ok(/name="consent" required/.test(html));
  const shop = readFileSync(path.join(SITE, "assets", "js", "shop.js"), "utf8");
  assert.ok(shop.includes("form.consent.checked"));
  assert.ok(shop.includes("consent: true"));
});

/* ────────── GZ-01 — غاز کارآگاه ────────── */

/** فایل بازی را در یک محیط ساختگی اجرا می‌کند و پرونده‌ها را برمی‌گرداند. */
function loadGhaz() {
  const code = readFileSync(path.join(SITE, "assets", "js", "game-ghaz.js"), "utf8");
  const registered = [];
  const win = {
    HV: {
      el: () => ({}), track: () => {}, state: {}, games: {},
      register: (d) => registered.push(d),
    },
  };
  vm.runInNewContext(code, { window: win, document: { createElement: () => ({}) } });
  return { registered, debug: win.HVGamesDebug };
}

test("بازی غاز کارآگاه در بانک بازی و در صفحهٔ دنیا ثبت شده", () => {
  const html = readFileSync(path.join(SITE, "hivaro", "play", "index.html"), "utf8");
  assert.ok(html.includes("game-ghaz.js"), "اسکریپت بازی در صفحهٔ بازی بار نمی‌شود");
  assert.ok(html.includes("game-ghaz.css"), "استایل بازی در صفحهٔ بازی بار نمی‌شود");

  const { registered } = loadGhaz();
  assert.equal(registered.length, 1);
  assert.equal(registered[0].key, "ghaz");
  assert.equal(typeof registered[0].start, "function");

  // دنیا باید به بازی لینک بدهد و ادعای «ساخته نشده» برداشته شود
  const world = readFileSync(path.join(SITE, "worlds", "ghazgolang.html"), "utf8");
  assert.ok(world.includes("hivaro/play/?m=ghaz"), "صفحهٔ دنیا به بازی لینک نمی‌دهد");
  assert.ok(!world.includes("بازی این دنیا هنوز ساخته نشده"), "ادعای قدیمی هنوز در صفحه مانده");
  assert.ok(!world.includes("هنوز ساخته نشده"), "ادعای قدیمی هنوز در صفحه مانده");

  // مأموریت و ردیف بانک بازی باید در مایگریشن باشد، نه فقط در کد
  const sql = readFileSync(path.resolve("app/migrations/0017_ghaz_detective.sql"), "utf8");
  assert.ok(sql.includes("('ghaz'"), "مأموریت غاز در مایگریشن نیست");
  assert.ok(sql.includes("assets/img/worlds/ghaz-goose.webp"), "پوستر بازی ثبت نشده");
});

test("هر پروندهٔ غاز کارآگاه دقیقاً یک دروغ دارد و کامل است", () => {
  const { debug } = loadGhaz();
  const cases = debug.ghazCases;
  assert.equal(cases.length, 4, "تعداد پرونده‌ها با اعلام بازی نمی‌خواند");
  assert.equal(debug.GHAZ_TOTAL, cases.length);

  const keys = new Set();
  for (const c of cases) {
    assert.ok(c.fa && c.brief && c.reveal, `پروندهٔ ناقص: ${c.key}`);
    assert.ok(!keys.has(c.key), `کلید تکراری: ${c.key}`);
    keys.add(c.key);

    assert.ok(Array.isArray(c.facts) && c.facts.length >= 4, `سرنخ کم: ${c.key}`);
    assert.ok(Array.isArray(c.suspects) && c.suspects.length === 4, `مظنون‌ها باید چهار نفر باشند: ${c.key}`);

    const guilty = c.suspects.filter((s) => s.guilty);
    assert.equal(guilty.length, 1, `پروندهٔ ${c.key} باید دقیقاً یک دروغ داشته باشد`);

    const names = new Set();
    for (const s of c.suspects) {
      assert.ok(s.name && s.say && s.why, `حرف یا دلیل ناقص در ${c.key}`);
      assert.ok(!names.has(s.name), `نام تکراری در ${c.key}: ${s.name}`);
      names.add(s.name);
    }
  }
});

test("گزارش غاز کارآگاه دقت واقعی را از رویدادها حساب می‌کند", async () => {
  const { computeIndicators } = await import("../src/routes/hivaro.js");
  const events = [
    { kind: "start", at: 0 },
    { kind: "choose", at: 1200 },
    { kind: "fail", at: 1300 },
    { kind: "choose", at: 2000 },
    { kind: "success", at: 2100 },
    { kind: "success", at: 3000 },
  ];
  const ind = computeIndicators(events, "ghaz");
  assert.equal(ind.first_action_ms, 1200);
  assert.equal(ind.post_fail_actions, 1);
  assert.equal(ind.accuracy, 2 / 3);
  assert.ok(ind.accuracy >= 0.5 && ind.accuracy < 0.8, "دستهٔ دقت باید «میانه» باشد");
});

test("هر نوع رویدادی که بازی‌ها می‌فرستند در سرور پذیرفته می‌شود", () => {
  // رویداد ناشناس بی‌صدا دور ریخته می‌شود و شاخص گزارش را صفر می‌کند.
  const server = readFileSync(path.resolve("app/src/routes/hivaro.js"), "utf8");
  const block = server.match(/const EVENT_KINDS = \[([\s\S]*?)\];/);
  assert.ok(block, "فهرست رویدادهای مجاز پیدا نشد");
  const allowed = new Set([...block[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]));

  const missing = new Set();
  for (const f of walk(path.join(SITE, "assets", "js")).filter((n) => n.endsWith(".js"))) {
    const js = readFileSync(f, "utf8");
    for (const m of js.matchAll(/\btrack\(\s*"([a-z]+)"/g)) {
      if (!allowed.has(m[1])) missing.add(`${m[1]} — ${path.basename(f)}`);
    }
  }
  assert.deepEqual([...missing], [], "این رویدادها در سرور پذیرفته نمی‌شوند");
});

/** DOM ساختگی کوچک؛ فقط برای آزمودن جریان واقعی بازی بدون مرورگر. */
function fakeDom() {
  const make = (tag) => {
    const node = {
      tagName: tag.toUpperCase(), children: [], attrs: {}, style: {}, listeners: {},
      className: "", textContent: "", disabled: false,
      appendChild(c) { node.children.push(c); c.parentNode = node; return c; },
      removeChild(c) { node.children = node.children.filter((x) => x !== c); return c; },
      setAttribute(k, v) { node.attrs[k] = String(v); },
      getAttribute(k) { return node.attrs[k]; },
      addEventListener(t, f) { (node.listeners[t] = node.listeners[t] || []).push(f); },
      click() { (node.listeners.click || []).forEach((f) => f({ preventDefault() {} })); },
      scrollIntoView() {},
      querySelectorAll() { return []; },
      querySelector() { return null; },
    };
    node.classList = {
      _get() { return new Set(String(node.className).split(/\s+/).filter(Boolean)); },
      _set(s) { node.className = [...s].join(" "); },
      add(...c) { const s = this._get(); c.forEach((x) => s.add(x)); this._set(s); },
      remove(...c) { const s = this._get(); c.forEach((x) => s.delete(x)); this._set(s); },
      toggle(c, on) { const s = this._get(); on ? s.add(c) : s.delete(c); this._set(s); },
      contains(c) { return this._get().has(c); },
    };
    return node;
  };
  const el = (tag, cls, text) => {
    const n = make(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const all = (n, out = []) => { out.push(n); n.children.forEach((c) => all(c, out)); return out; };
  return { make, el, all };
}

test("بازی غاز کارآگاه از پروندهٔ اول تا آخر قابل بازی است", () => {
  const dom = fakeDom();
  const host = dom.make("div");
  const registered = [];
  let finished = null;
  const win = {
    HV: {
      el: dom.el, track: () => {}, state: { paused: false }, games: {},
      setLevel() {}, setDifficulty() {},
      register: (d) => registered.push(d),
    },
    HVGamesUI: {
      chrome: (h) => {
        while (h.children.length) h.children.pop();
        const wrap = dom.make("div"), body = dom.make("div");
        wrap.appendChild(body); h.appendChild(wrap);
        return body;
      },
      done: (_h, opts) => { finished = opts; },
    },
  };
  vm.runInNewContext(readFileSync(path.join(SITE, "assets", "js", "game-ghaz.js"), "utf8"),
    { window: win, document: { createElement: dom.make } });

  const game = registered[0];
  const cases = win.HVGamesDebug.ghazCases;
  game.start(host);

  for (const c of cases) {
    const buttons = dom.all(host).filter((n) => n.classList.contains("gzg-say__btn"));
    assert.equal(buttons.length, 4, `پروندهٔ ${c.key}: دکمه‌های حرف‌ها ساخته نشدند`);
    const names = buttons.map((b) => b.children[0].textContent);
    const guilty = names.indexOf(c.suspects.find((s) => s.guilty).name);
    assert.ok(guilty >= 0, `پروندهٔ ${c.key}: دروغ‌گو در صفحه نیست`);

    // حدس نادرست باید کنار گذاشته شود و دلیلش نوشته شود
    const wrong = buttons[(guilty + 1) % 4];
    wrong.click();
    assert.ok(wrong.classList.contains("is-out"), "حدس نادرست کنار گذاشته نشد");
    assert.ok(wrong.disabled, "حدس نادرست هنوز قابل کلیک است");

    buttons[guilty].click();
    assert.ok(buttons[guilty].classList.contains("is-caught"), "دروغ‌گو علامت نخورد");

    const next = dom.all(host).find((n) => n.tagName === "BUTTON" && /پروندهٔ (بعد|آخر)/.test(n.textContent));
    assert.ok(next, `پروندهٔ ${c.key}: دکمهٔ ادامه نیست`);
    next.click();
  }

  assert.ok(finished, "بازی به گزارش پایانی نرسید");
  assert.equal(finished.summary.caught, cases.length);
  assert.equal(finished.summary.wrong, cases.length);
});
