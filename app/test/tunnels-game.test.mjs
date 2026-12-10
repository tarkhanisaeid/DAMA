// GR-02 — «تونل‌های موش کور»
// سازندهٔ مرحله‌ها باید تکرارپذیر، همیشه راه‌حل‌دار و در حالت اولیه حل‌نشده باشد.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SRC = readFileSync(path.join(ROOT, "site", "assets", "js", "game-tunnels.js"), "utf8");

function load() {
  const registered = [];
  const HV = {
    el: () => ({ appendChild() {}, addEventListener() {}, classList: { add() {}, remove() {} }, style: {} }),
    track() {},
    state: {},
    register(def) { registered.push(def); },
    progress: { load: () => null, save() {} },
    pause() {}, clear() {}, setLevel() {}, setDifficulty() {},
  };
  const sandbox = {
    window: {},
    localStorage: { getItem: () => null, setItem() {} },
    document: { body: { appendChild() {} } },
    Math,
    console,
  };
  sandbox.window.HV = HV;
  sandbox.window.HVGamesUI = { done() {} };
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);
  return { dbg: sandbox.window.HVGamesDebug, registered, HV };
}

const { dbg, registered } = load();

test("بازی در بانک مشترک هیوارو با کلید tunnels ثبت می‌شود", () => {
  assert.equal(registered.length, 1);
  assert.equal(registered[0].key, "tunnels");
  assert.ok(registered[0].fa.includes("تونل"));
});

test("۹ مرحله وجود دارد و اندازهٔ شبکه ۴، ۵ و ۶ است", () => {
  assert.equal(dbg.TUNNEL_LEVELS, 9);
  const sizes = [];
  for (let lv = 1; lv <= dbg.TUNNEL_LEVELS; lv++) sizes.push(dbg.tunnelLevel(lv).size);
  assert.deepEqual(sizes, [4, 4, 4, 5, 5, 5, 6, 6, 6]);
});

test("هر مرحله تکرارپذیر است (بذر ثابت)", () => {
  for (let lv = 1; lv <= dbg.TUNNEL_LEVELS; lv++) {
    const a = dbg.tunnelLevel(lv);
    const b = dbg.tunnelLevel(lv);
    assert.equal(JSON.stringify(a.tiles), JSON.stringify(b.tiles), `مرحله ${lv}`);
  }
});

test("هر مرحله در شروع حل‌نشده و پس از چرخاندن قطعه‌ها حل می‌شود", () => {
  for (let lv = 1; lv <= dbg.TUNNEL_LEVELS; lv++) {
    const st = dbg.tunnelLevel(lv);
    assert.equal(dbg.tunnelConnected(st), false, `مرحله ${lv} از اول حل‌شده است`);
    dbg.tunnelSolve(st);
    assert.equal(dbg.tunnelConnected(st), true, `مرحله ${lv} راه‌حل ندارد`);
  }
});

test("ورودی از غرب و خروجی به شمال (زیر موزه) است", () => {
  const N = 1, W = 8;
  for (let lv = 1; lv <= dbg.TUNNEL_LEVELS; lv++) {
    const st = dbg.tunnelLevel(lv);
    dbg.tunnelSolve(st);
    const s = st.size - 1;
    const start = st.tiles[s][0], goal = st.tiles[0][s];
    assert.ok(start.onPath && goal.onPath);
    // در حالت حل، ماسک تکهٔ ورودی باید دهانهٔ غرب و مقصد دهانهٔ شمال داشته باشد
    assert.ok((start.base & W) === W, `مرحله ${lv}: ورودی دهانهٔ غرب ندارد`);
    assert.ok((goal.base & N) === N, `مرحله ${lv}: مقصد دهانهٔ شمال ندارد`);
  }
});

test("تکه‌های غیرمسیر در حالت حل به مسیر وصل نمی‌شوند", () => {
  // اگر تکه‌ای خارج از مسیر اصلی با مسیر هم‌دهانه باشد، میان‌بر یا بن‌بست کاذب می‌شود.
  const N = 1, E = 2, Sd = 4, W = 8;
  const bit = { N, E, Sd, W };
  const dirs = [
    [N, -1, 0, Sd], [E, 0, 1, W], [Sd, 1, 0, N], [W, 0, -1, E],
  ];
  for (let lv = 1; lv <= dbg.TUNNEL_LEVELS; lv++) {
    const st = dbg.tunnelLevel(lv);
    dbg.tunnelSolve(st);
    for (let r = 0; r < st.size; r++) {
      for (let c = 0; c < st.size; c++) {
        const t = st.tiles[r][c];
        if (t.onPath) continue;
        for (const [b, dr, dc, opp] of dirs) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= st.size || nc >= st.size) continue;
          const nb = st.tiles[nr][nc];
          if (!nb.onPath) continue;
          const opens = (t.base & b) === b;
          const nbOpens = (nb.base & opp) === opp;
          assert.equal(opens && nbOpens, false, `مرحله ${lv}: تکهٔ ${r},${c} به مسیر وصل است`);
        }
      }
    }
  }
});
