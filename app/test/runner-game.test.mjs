// GR-01 — «دویدن گُرگُر»
// چیدمان مرحله‌ها باید تکرارپذیر و منصفانه باشد: فاصلهٔ کافی برای پرش، تله‌های هم‌نوع پشت‌سرهم نه.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SRC = readFileSync(path.join(ROOT, "site", "assets", "js", "game-runner.js"), "utf8");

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

test("بازی در بانک مشترک هیوارو با کلید runner ثبت می‌شود", () => {
  assert.equal(registered.length, 1);
  assert.equal(registered[0].key, "runner");
  assert.ok(registered[0].fa.includes("گُرگُر"));
});

test("چهار مرحله با فاصلهٔ افزایشی وجود دارد", () => {
  assert.equal(dbg.RUNNER_STAGES, 4);
  const dists = [0, 1, 2, 3].map((i) => dbg.runnerStage(i).dist);
  for (let i = 1; i < dists.length; i++) {
    assert.ok(dists[i] > dists[i - 1], "فاصلهٔ مرحله‌ها باید بیشتر شود");
  }
});

test("چیدمان هر مرحله تکرارپذیر است", () => {
  for (let i = 0; i < dbg.RUNNER_STAGES; i++) {
    assert.deepEqual(JSON.stringify(dbg.runnerStage(i)), JSON.stringify(dbg.runnerStage(i)), `مرحله ${i + 1}`);
  }
});

test("نخستین تله دور از شروع است و هیچ تله‌ای پس از درِ خروج نمی‌آید", () => {
  for (let i = 0; i < dbg.RUNNER_STAGES; i++) {
    const st = dbg.runnerStage(i);
    assert.ok(st.hazards.length >= 3, `مرحله ${i + 1} تلهٔ کافی ندارد`);
    assert.ok(st.hazards[0].x > 500, `مرحله ${i + 1}: تلهٔ اول خیلی نزدیک شروع است`);
    for (const h of st.hazards) assert.ok(h.x < st.dist - 200, `مرحله ${i + 1}: تله پس از درِ خروج`);
  }
});

test("فاصلهٔ تله‌ها برای پرش کافی است", () => {
  // با سرعت و پرش فعلی، کمترین فاصلهٔ دو تله نباید از ۲۲۰ پیکسل کمتر شود
  for (let i = 0; i < dbg.RUNNER_STAGES; i++) {
    const hs = dbg.runnerStage(i).hazards;
    for (let k = 1; k < hs.length; k++) {
      assert.ok(hs[k].x - hs[k - 1].x >= 220, `مرحله ${i + 1}: تله‌ها به هم چسبیده‌اند`);
    }
  }
});

test("هر تله از فهرست شناخته‌شده است و دو تلهٔ هم‌نوع پشت‌سرهم نمی‌آید", () => {
  const known = new Set(dbg.RUNNER_HAZARDS);
  for (let i = 0; i < dbg.RUNNER_STAGES; i++) {
    const hs = dbg.runnerStage(i).hazards;
    const kinds = dbg.runnerStageHazards(i);
    for (let k = 0; k < hs.length; k++) {
      assert.ok(known.has(hs[k].kind), `نوع ناشناخته: ${hs[k].kind}`);
      assert.ok(kinds.includes(hs[k].kind), `نوع ${hs[k].kind} به این مرحله تعلق ندارد`);
      if (k && kinds.length > 1) {
        assert.notEqual(hs[k].kind, hs[k - 1].kind, `مرحله ${i + 1}: تلهٔ تکراری پشت‌سرهم`);
      }
    }
  }
});

test("کارت پایان مرحله به پوشش خودش وصل می‌شود، نه به متغیری از تابع دیگر", () => {
  // رگرسیون: complete() به over ارجاع می‌داد که فقط داخل gameOver() تعریف شده بود.
  const body = SRC.match(/function complete\(\)[\s\S]*?\n        \}/);
  assert.ok(body, "تابع complete پیدا نشد");
  assert.ok(body[0].includes("body.appendChild(next)"));
  assert.ok(!body[0].includes("body.appendChild(over)"));
});

test("هر تله سکهٔ همراه دارد و سکه‌ها بالای زمین‌اند", () => {
  for (let i = 0; i < dbg.RUNNER_STAGES; i++) {
    const st = dbg.runnerStage(i);
    assert.ok(st.coins.length >= st.hazards.length * 2, `مرحله ${i + 1} سکهٔ کافی ندارد`);
    for (const c of st.coins) {
      assert.ok(c.y > 180 && c.y < 360, `سکه در ارتفاع نامناسب: ${c.y}`);
    }
  }
});
