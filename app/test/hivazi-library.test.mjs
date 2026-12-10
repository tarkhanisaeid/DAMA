// هیوازی — کتابخانهٔ بازی‌ها باید از همان بانک مشترک هیوارو بخواند، نه فهرست دستی.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(path.join(ROOT, p), "utf8");

test("صفحهٔ هیوازی میزبان فهرست بازی‌ها است و به‌زودی برچسب نمی‌خورد", () => {
  const html = read("site/hivazi/index.html");
  assert.match(html, /data-games-host/);
  assert.match(html, /hivazi-library\.js/);
  assert.match(html, /assets\/css\/hivazi\.css/);
  const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
  assert.ok(!/به‌زودی/.test(main), "هیوازی نباید در محتوای اصلی «به‌زودی» نشان دهد");
});

test("کتابخانه از API بانک مشترک هیوارو می‌خواند", () => {
  const js = read("site/assets/js/hivazi-library.js");
  assert.match(js, /\/api\/v1\/hivaro\/games/);
  assert.match(js, /hivaro\/play\//, "کارت‌ها باید به صفحهٔ بازی هیوارو وصل شوند");
});

test("هیوازی و هیوارو از یک کلید بازی استفاده می‌کنند", () => {
  const js = read("site/assets/js/hivazi-library.js");
  assert.match(js, /\?m=/);
  const play = read("site/hivaro/play/index.html");
  assert.match(play, /hivaro-play\.js/);
});
