// ZERO-01 — «تابِ چوبی»
// چیدمان مرحله‌ها باید تکرارپذیر و قابل‌عبور باشد: فاصلهٔ کافی بین اشیا،
// ارتفاع در باندی که یک تاب به آن می‌رسد، و همه پیش از درِ پایان.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SRC = readFileSync(path.join(ROOT, "site", "assets", "js", "game-swing.js"), "utf8");

function load() {
  const registered = [];
  const HV = {
    el: () => ({ appendChild() {}, addEventListener() {}, classList: { add() {}, remove() {} }, style: {}, setAttribute() {} }),
    track() {},
    state: {},
    register(def) { registered.push(def); },
    progress: { load: () => null, save() {} },
    pause() {}, clear() {}, setLevel() {}, setDifficulty() {},
  };
  const sandbox = {
    window: {},
    localStorage: { getItem: () => null, setItem() {} },
    document: { body: { appendChild() {} }, createElement: () => ({ getContext: () => null, style: {}, setAttribute() {} }) },
    Math, console,
    Image: function () { this.onload = null; },
    requestAnimationFrame() {}, cancelAnimationFrame() {},
  };
  sandbox.window.HV = HV;
  sandbox.window.HVGamesUI = { done() {} };
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);
  return { dbg: sandbox.window.HVGamesDebug, registered };
}

const { dbg, registered } = load();

test("بازی در بانک مشترک هیوارو با کلید swing ثبت می‌شود", () => {
  assert.equal(registered.length, 1);
  assert.equal(registered[0].key, "swing");
  assert.ok(registered[0].fa.includes("تاب"));
});

test("چهار مرحله با مسیر افزایشی وجود دارد", () => {
  assert.equal(dbg.SWING_STAGES, 4);
  const goals = [0, 1, 2, 3].map((i) => dbg.swingStage(i).goal);
  for (let i = 1; i < goals.length; i++) {
    assert.ok(goals[i] > goals[i - 1], "مسیر مرحله‌ها باید بلندتر شود");
  }
});

test("چیدمان هر مرحله تکرارپذیر است", () => {
  for (let i = 0; i < dbg.SWING_STAGES; i++) {
    assert.deepEqual(JSON.stringify(dbg.swingStage(i)), JSON.stringify(dbg.swingStage(i)), `مرحله ${i + 1}`);
  }
});

test("نخستین شیء از نقطهٔ شروع در دسترس است", () => {
  for (let i = 0; i < dbg.SWING_STAGES; i++) {
    const a = dbg.swingStage(i).anchors;
    assert.ok(a.length >= 5, `مرحله ${i + 1} شیءٔ چوبی کافی ندارد`);
    // بازیکن از x=200 با سرعت افقی شروع می‌کند؛ نخستین شیء باید دور از لبه بماند
    assert.ok(a[0].x > 240 && a[0].x < 520, `مرحله ${i + 1}: شیء اول در جای بدی است`);
  }
});

test("فاصلهٔ افقی اشیا نه چسبیده است نه خارج از برد", () => {
  // برد دست ۳۰۰ پیکسل است؛ فاصلهٔ دو شیء هم باید در همین حد بماند تا
  // بازیکن بتواند پیش از افتادن شیء بعدی را بگیرد.
  for (let i = 0; i < dbg.SWING_STAGES; i++) {
    const a = dbg.swingStage(i).anchors;
    for (let k = 1; k < a.length; k++) {
      const gap = a[k].x - a[k - 1].x;
      assert.ok(gap >= 220, `مرحله ${i + 1}: اشیا به هم چسبیده‌اند`);
      assert.ok(gap <= 325, `مرحله ${i + 1}: فاصلهٔ ${gap} از برد دست بیشتر است`);
    }
  }
});

test("ارتفاع اشیا در باند قابل‌گرفتن است و همه پیش از درِ پایان‌اند", () => {
  for (let i = 0; i < dbg.SWING_STAGES; i++) {
    const st = dbg.swingStage(i);
    for (const a of st.anchors) {
      assert.ok(a.y >= 110 && a.y <= 250, `ارتفاع نامناسب: ${a.y}`);
      assert.ok(a.x < st.goal - 100, `شیء پشت درِ پایان: ${a.x}`);
    }
  }
});

test("کارت پایان مرحله به پوشش خودش وصل می‌شود، نه به متغیری از تابع دیگر", () => {
  // رگرسیون: در نسخهٔ اول، complete() به over ارجاع می‌داد که فقط داخل
  // gameOver() تعریف شده بود و پس از پایان مرحله خطا می‌داد.
  const body = SRC.match(/function complete\(\)[\s\S]*?\n        \}/);
  assert.ok(body, "تابع complete پیدا نشد");
  assert.ok(body[0].includes("body.appendChild(next)"));
  assert.ok(!body[0].includes("body.appendChild(over)"));
});

test("هر شیء از فهرست همان مرحله است و دوتای هم‌نوع پشت‌سرهم نمی‌آید", () => {
  for (let i = 0; i < dbg.SWING_STAGES; i++) {
    const kinds = dbg.swingStageKinds(i);
    const a = dbg.swingStage(i).anchors;
    for (let k = 0; k < a.length; k++) {
      assert.ok(kinds.includes(a[k].kind), `نوع ${a[k].kind} به این مرحله تعلق ندارد`);
      if (k && kinds.length > 1) {
        assert.notEqual(a[k].kind, a[k - 1].kind, `مرحله ${i + 1}: شیء تکراری پشت‌سرهم`);
      }
    }
  }
});
