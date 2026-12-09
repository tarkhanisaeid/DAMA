import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const CSS = readFileSync(path.resolve("site/assets/css/hivanu.css"), "utf8");

function lum(hex) {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(a, b) {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** مقدار یک توکن را از بلوک انتخابگر می‌خواند. */
function token(selector, name) {
  const start = CSS.search(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{`));
  assert.ok(start >= 0, `بلوک ${selector} پیدا نشد`);
  const block = CSS.slice(start);
  const m = block.slice(0, block.indexOf("}")).match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  assert.ok(m, `توکن ${name} در ${selector} پیدا نشد`);
  return m[1];
}

test("کنتراست متن و دکمه‌ها در تم روشن حداقل ۴٫۵ است", () => {
  const pairs = [
    ["--ink", "--bg"],
    ["--ink-soft", "--bg"],
    ["--muted", "--bg"],
    ["--on-brand", "--brand-fill"],
    ["--on-brand", "--brand-fill-hover"],
    ["--ink", "--accent"],
  ];
  for (const [fg, bg] of pairs) {
    const ratio = contrast(token(":root", fg), token(":root", bg));
    assert.ok(ratio >= 4.5, `${fg} روی ${bg}: ${ratio.toFixed(2)}`);
  }
});

test("کنتراست متن و دکمه‌ها در تم تیره حداقل ۴٫۵ است", () => {
  const pairs = [
    ["--ink", "--bg"],
    ["--muted", "--bg"],
    ["--on-brand", "--brand-fill"],
  ];
  for (const [fg, bg] of pairs) {
    const ratio = contrast(token('[data-theme="dark"]', fg), token('[data-theme="dark"]', bg));
    assert.ok(ratio >= 4.5, `${fg} روی ${bg}: ${ratio.toFixed(2)}`);
  }
});

test("سیستم طراحی یک فایل است و فونت‌های قدیمی را بار نمی‌کند", () => {
  assert.ok(!/\.(ttf|otf)\b/.test(CSS), "CSS هنوز فونت TTF/OTF دارد");
  assert.ok(CSS.includes("Vazirmatn-Regular.woff2"));
  assert.ok(!CSS.includes("assets/css/main.css"));
});
