import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const FILE = path.resolve("site/assets/js/hivaro-games.js");
const CODE = readFileSync(FILE, "utf8");

/** بارگذاری بازی‌ها با یک HV ساختگی تا مولد مرحله‌ها قابل آزمون باشد. */
function load() {
  const registered = {};
  const HV = {
    el: () => ({ appendChild() {}, setAttribute() {}, addEventListener() {}, style: { setProperty() {} }, children: [] }),
    track() {}, clear() {}, notice() {}, toast() {},
    state: { paused: false, assess: true, runId: null, user: null },
    setLevel() {}, setDifficulty() {},
    progress: { load: () => ({}), save() {}, clear() {} },
    feedbackCard() {}, finish: async () => ({ local: true }),
    register(def) { registered[def.key] = def; },
  };
  const sandbox = { window: { HV }, document: { dispatchEvent() {}, addEventListener() {} } };
  sandbox.HVGamesDebug = undefined;
  const fn = new Function("window", "document", "CustomEvent", CODE + "\nreturn window.HVGamesDebug;");
  const dbg = fn(sandbox.window, sandbox.document, function () {});
  sandbox.window.HVGamesDebug = dbg;
  return { registered, dbg };
}

test("چهار بازی در SDK ثبت می‌شوند", () => {
  const { registered } = load();
  assert.deepEqual(Object.keys(registered).sort(), ["bridge", "galaxy", "lights", "sort"]);
  for (const g of Object.values(registered)) {
    assert.equal(typeof g.start, "function");
    assert.ok(typeof g.key === "string" && g.key.length > 2);
  }
});

test("هر ۱۵ مرحله در سه دشواری، پاسخ و گزینه‌های یکتا دارد", () => {
  const { dbg } = load();
  assert.ok(dbg && typeof dbg.galaxyLevel === "function");
  for (const d of ["easy", "normal", "hard"]) {
    for (let level = 1; level <= dbg.TOTAL_LEVELS; level++) {
      const lv = dbg.galaxyLevel(level, d);
      assert.equal(lv.options.length, 3, `${d} ${level}: سه گزینه`);
      assert.ok(lv.correct >= 0 && lv.correct < 3, `${d} ${level}: اندیس پاسخ`);
      assert.equal(lv.options[lv.correct], lv.answer, `${d} ${level}: گزینهٔ درست`);
      // گزینه‌ها نباید تکراری باشند، وگرنه چند پاسخ درست پیدا می‌شود
      const keys = lv.options.map((o) => `${o.s}|${o.c}|${o.size ?? ""}`);
      assert.equal(new Set(keys).size, 3, `${d} ${level}: گزینهٔ تکراری`);
      assert.ok(lv.seq.length >= 4, `${d} ${level}: دنبالهٔ کوتاه`);
    }
  }
});

test("همان مرحله همیشه همان خروجی را می‌دهد (تولید تکرارپذیر)", () => {
  const { dbg } = load();
  for (const d of ["easy", "normal", "hard"]) {
    for (const lv of [1, 5, 9, 15]) {
      const a = JSON.stringify(dbg.galaxyLevel(lv, d));
      const b = JSON.stringify(dbg.galaxyLevel(lv, d));
      assert.equal(a, b, `${d} ${lv}: خروجی ناپایدار`);
    }
  }
});

test("دشواری‌های مختلف، الگوهای متفاوت می‌سازند", () => {
  const { dbg } = load();
  const seen = new Set();
  for (const d of ["easy", "normal", "hard"]) {
    for (let l = 1; l <= 15; l++) seen.add(dbg.galaxyLevel(l, d).kind);
  }
  assert.ok(seen.has("alt") && seen.has("cycle"), "الگوهای پایه دیده نشد");
  assert.ok(seen.size >= 3, "تنوع الگو کم است");
});

test("نشانه‌گذاری صریح ایمنی: بدون نمره، رتبه و برچسب", () => {
  for (const bad of ["نمرهٔ هوش", "ضریب هوشی", "رتبه‌بندی", "استعداد تو"]) {
    assert.ok(!CODE.includes(bad), `نبودِ لازم: ${bad}`);
  }
  assert.ok(CODE.includes("بدون ثبت داده"));
});
