import test from "node:test";
import assert from "node:assert/strict";
import { computeIndicators, buildReport } from "../src/routes/hivaro.js";

/* ─────────── شبیه‌ساز کوچک D1 برای جریان هیوارو ─────────── */
function makeEnv({ consent = true } = {}) {
  const db = {
    runs: new Map(), events: [], evidence: [], reports: [],
    missions: new Map([
      ["bridge", { key: "bridge", fa: "پل گمشده", desc: "", minutes: 5, age_min: 10, age_max: 18, status: "active", order_index: 1, config: "{}" }],
      ["lights", { key: "lights", fa: "چراغ‌های شهر", desc: "", minutes: 5, age_min: 10, age_max: 18, status: "active", order_index: 2, config: "{}" }],
      ["sort", { key: "sort", fa: "قانون عوض می‌شود", desc: "", minutes: 4, age_min: 10, age_max: 18, status: "active", order_index: 3, config: "{}" }],
    ]),
    consents: new Map([["data", { granted: consent ? 1 : 0, revoked_at: null }]]),
    dims: new Map([["perseverance", "پایداری در دشواری"], ["planning", "برنامه‌ریزی"], ["adaptability", "انطباق‌پذیری"], ["flexibility", "انعطاف شناختی"]]),
  };

  function rowsFor(sql, args) {
    const s = sql.replace(/\s+/g, " ").trim();
    if (s.startsWith("SELECT s.id AS sid")) {
      return [{ sid: "s1", csrf: "csrf", expires_at: "2999-01-01T00:00:00.000Z", id: "u1", name: "نوجوان",
        phone: "09120000001", email: "", role: "member", status: "active", age_group: "13-15", account_kind: "teen" }];
    }
    if (s.startsWith("SELECT granted, revoked_at FROM consents_v2")) {
      const c = db.consents.get("data");
      return c ? [{ granted: c.granted, revoked_at: c.revoked_at }] : [];
    }
    if (s.startsWith("SELECT * FROM hivaro_missions WHERE key = ?")) {
      const m = db.missions.get(args[0]);
      return m ? [{ ...m }] : [];
    }
    if (s.startsWith("SELECT key, fa, desc, age_min")) {
      return [...db.missions.values()].filter((m) => m.status === "active")
        .sort((a, b) => a.order_index - b.order_index)
        .map((m) => ({ key: m.key, fa: m.fa, desc: m.desc, age_min: m.age_min, age_max: m.age_max, minutes: m.minutes, config: m.config }));
    }
    if (s.startsWith("SELECT id FROM hivaro_runs WHERE user_id = ? AND mission_key = ? AND status = 'open'")) {
      for (const r of db.runs.values()) if (r.user_id === args[0] && r.mission_key === args[1] && r.status === "open") return [{ id: r.id }];
      return [];
    }
    if (s.startsWith("SELECT * FROM hivaro_runs WHERE id = ?")) {
      const r = db.runs.get(args[0]);
      return r ? [{ ...r }] : [];
    }
    if (s.startsWith("SELECT COUNT(*) AS n FROM hivaro_events")) {
      return [{ n: db.events.filter((e) => e.run_id === args[0]).length }];
    }
    if (s.startsWith("SELECT at, kind, target, value FROM hivaro_events")) {
      return db.events.filter((e) => e.run_id === args[0]).sort((a, b) => a.at - b.at)
        .map((e) => ({ at: e.at, kind: e.kind, target: e.target, value: e.value }));
    }
    if (s.startsWith("SELECT body FROM hivaro_reports WHERE run_id")) {
      const r = db.reports.find((x) => x.run_id === args[0]);
      return r ? [{ body: r.body }] : [];
    }
    if (s.startsWith("SELECT key, fa FROM hivaro_dimensions")) {
      return [...db.dims.entries()].map(([key, fa]) => ({ key, fa }));
    }
    if (s.startsWith("SELECT fa FROM hivaro_missions WHERE key = ?")) {
      const m = db.missions.get(args[0]);
      return m ? [{ fa: m.fa }] : [];
    }
    if (s.startsWith("SELECT r.id, r.mission_key, m.fa AS mission_fa")) {
      return [...db.runs.values()].filter((r) => r.user_id === args[0]).map((r) => ({ ...r, mission_fa: db.missions.get(r.mission_key)?.fa }));
    }
    if (s.startsWith("SELECT id, run_id, at, body FROM hivaro_reports")) {
      return db.reports.filter((r) => r.user_id === args[0]).map((r) => ({ id: r.id, run_id: r.run_id, at: r.at, body: r.body }));
    }
    throw new Error("SQL ناشناخته: " + s.slice(0, 90));
  }

  function runSql(sql, args) {
    const s = sql.replace(/\s+/g, " ").trim();
    if (s.startsWith("INSERT INTO audit_log")) return { changes: 1 };
    if (s.startsWith("INSERT INTO hivaro_runs")) {
      const [id, user_id, mission_key, started_at, device] = args;
      db.runs.set(id, { id, user_id, mission_key, started_at, finished_at: null, duration_ms: 0, status: "open", device, summary: "{}" });
      return { changes: 1 };
    }
    if (s.startsWith("INSERT INTO hivaro_events")) {
      const [run_id, at, kind, target, value, meta] = args;
      db.events.push({ run_id, at, kind, target, value, meta });
      return { changes: 1 };
    }
    if (s.startsWith("INSERT INTO hivaro_evidence")) {
      const [id, run_id, user_id, dimension, indicator, value, band, at] = args;
      db.evidence.push({ id, run_id, user_id, dimension, indicator, value, band, at });
      return { changes: 1 };
    }
    if (s.startsWith("UPDATE hivaro_runs SET status = 'done'")) {
      const [finished_at, duration_ms, summary, id] = args;
      const r = db.runs.get(id);
      Object.assign(r, { status: "done", finished_at, duration_ms, summary });
      return { changes: 1 };
    }
    if (s.startsWith("INSERT INTO hivaro_reports")) {
      const [id, user_id, run_id, at, body] = args;
      db.reports.push({ id, user_id, run_id, at, body });
      return { changes: 1 };
    }
    if (s.startsWith("DELETE FROM hivaro_reports")) {
      db.reports = db.reports.filter((r) => r.user_id !== args[0]); return { changes: 1 };
    }
    if (s.startsWith("DELETE FROM hivaro_evidence")) {
      db.evidence = db.evidence.filter((r) => r.user_id !== args[0]); return { changes: 1 };
    }
    if (s.startsWith("DELETE FROM hivaro_runs")) {
      for (const [k, r] of [...db.runs]) if (r.user_id === args[0]) db.runs.delete(k);
      return { changes: 1 };
    }
    throw new Error("SQL ناشناخته: " + s.slice(0, 90));
  }

  const env = {
    DB: {
      prepare(sql) {
        let args = [];
        const stmt = {
          bind(...a) { args = a; return stmt; },
          all: async () => ({ results: rowsFor(sql, args) }),
          first: async () => rowsFor(sql, args)[0] || null,
          run: async () => runSql(sql, args),
        };
        return stmt;
      },
    },
    _db: db,
  };
  return env;
}

function req(path, { method = "GET", body, csrf = "csrf" } = {}) {
  return new Request("https://hivanu.test" + path, {
    method,
    headers: { "content-type": "application/json", "X-CSRF": csrf, cookie: "dama_sid=t" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

/* ─────────── آزمون‌های محاسبه ─────────── */

test("شاخص‌ها از تلمتری درست محاسبه می‌شوند", () => {
  const events = [
    { at: 0, kind: "start" },
    { at: 2000, kind: "move", target: "4,1" },
    { at: 3000, kind: "fail", target: "3,1" },
    { at: 3500, kind: "move", target: "4,1" },
    { at: 4000, kind: "move", target: "4,2" },
    { at: 5000, kind: "retry", target: "restart" },
    { at: 6000, kind: "move", target: "3,0" },
    { at: 7000, kind: "success", target: "goal" },
  ];
  const ind = computeIndicators(events, "bridge");
  assert.equal(ind.first_action_ms, 2000, "درنگ پیش از اولین حرکت");
  assert.equal(ind.post_fail_actions, 3, "حرکت پس از اولین شکست");
  assert.equal(ind.retries, 1);
  assert.equal(ind.actions, 4);
  assert.equal(ind.fails, 1);
  assert.equal(ind.duration_ms, 7000);
});

test("دقت و بازیابی پس از تغییر قاعده محاسبه می‌شود", () => {
  const events = [
    { at: 0, kind: "start" },
    { at: 1000, kind: "success" }, { at: 1500, kind: "success" },
    { at: 2000, kind: "fail" }, { at: 2500, kind: "success" },
    { at: 3000, kind: "rule" },
    { at: 3500, kind: "fail" }, { at: 4000, kind: "success" },
    { at: 4500, kind: "success" }, { at: 5000, kind: "success" },
  ];
  const ind = computeIndicators(events, "sort");
  assert.equal(ind.accuracy, 0.75, "۳ از ۴ درست");
  assert.equal(ind.switch_recovery, 0.75, "۳ از ۴ پس از تغییر قاعده");
});

test("گزارش زبان توصیفی دارد و هیچ نمره یا رتبه‌ای نمی‌سازد", () => {
  const evidence = [
    { dimension: "planning", indicator: "first_action_ms", value: 5000, band: "high" },
    { dimension: "perseverance", indicator: "post_fail_actions", value: 9, band: "high" },
  ];
  const report = buildReport({
    missionKey: "bridge", missionFa: "پل گمشده", evidence,
    dimFa: { planning: "برنامه‌ریزی", perseverance: "پایداری در دشواری" },
    indicators: { duration_ms: 120000, actions: 12 },
  });
  assert.equal(report.evidence.length, 2);
  assert.equal(report.evidence[0].dimension_fa, "برنامه‌ریزی");
  assert.ok(report.evidence[0].text.length > 10);
  assert.ok(report.suggestions.length > 0);
  assert.ok(report.note.includes("نه استعداد"));
  // هیچ عددی به‌عنوان نمره یا درصد در متن گزارش نمی‌آید
  const all = JSON.stringify(report);
  assert.ok(!/نمره\s*[:=]\s*\d/.test(all));
  assert.ok(!all.includes("رتبه"));
});

/* ─────────── آزمون‌های جریان ─────────── */

test("بدون رضایت پردازش داده، اجرا شروع نمی‌شود", async () => {
  const { startRun } = await import("../src/routes/hivaro.js");
  const env = makeEnv({ consent: false });
  const res = await startRun(env, req("/api/v1/me/hivaro/start", { method: "POST", body: { mission_key: "bridge" } }));
  assert.equal(res.status, 403);
  const j = await res.json();
  assert.equal(j.error.code, "no_data_consent");
  assert.equal(env._db.runs.size, 0, "هیچ اجرایی ساخته نشد");
});

test("جریان کامل: شروع، ثبت رویداد، پایان و گزارش", async () => {
  const { startRun, postEvents, finishRun } = await import("../src/routes/hivaro.js");
  const env = makeEnv();

  const started = await (await startRun(env, req("/start", { method: "POST", body: { mission_key: "bridge", device: "desktop" } }))).json();
  const runId = started.data.run_id;
  assert.ok(runId);

  const ev = await (await postEvents(env, req("/events", {
    method: "POST",
    body: { events: [
      { at: 1500, kind: "move", target: "4,1" },
      { at: 2200, kind: "fail", target: "3,1" },
      { at: 2600, kind: "move", target: "4,1" },
      { at: 3000, kind: "move", target: "4,2" },
      { at: 4000, kind: "success", target: "goal" },
    ] },
  }), { id: runId })).json();
  assert.equal(ev.data.saved, 5);

  const fin = await (await finishRun(env, req("/finish", { method: "POST", body: {} }), { id: runId })).json();
  assert.ok(fin.data.report);
  assert.equal(fin.data.report.mission, "bridge");
  assert.ok(fin.data.report.evidence.length >= 2);
  assert.equal(env._db.runs.get(runId).status, "done");
  assert.ok(env._db.evidence.length >= 2);

  // اجرای دوبارهٔ پایان، گزارش موجود را برمی‌گرداند و دادهٔ تکراری نمی‌سازد
  const again = await (await finishRun(env, req("/finish", { method: "POST", body: {} }), { id: runId })).json();
  assert.equal(again.data.already, true);
  assert.equal(env._db.evidence.length, fin.data.report.evidence.length);
});

test("رویداد نوع ناشناخته ذخیره نمی‌شود و اجرای دیگران قابل نوشتن نیست", async () => {
  const { startRun, postEvents } = await import("../src/routes/hivaro.js");
  const env = makeEnv();
  const runId = (await (await startRun(env, req("/start", { method: "POST", body: { mission_key: "lights" } }))).json()).data.run_id;

  const out = await (await postEvents(env, req("/events", {
    method: "POST", body: { events: [{ at: 10, kind: "hack" }, { at: 20, kind: "move", target: "1" }] },
  }), { id: runId })).json();
  assert.equal(out.data.saved, 1, "فقط رویداد معتبر ذخیره شد");

  const foreign = await postEvents(env, req("/events", {
    method: "POST", body: { events: [{ at: 30, kind: "move" }] },
  }), { id: "other-run" });
  assert.equal(foreign.status, 404);
});

test("سقف رویداد در یک درخواست رعایت می‌شود", async () => {
  const { startRun, postEvents } = await import("../src/routes/hivaro.js");
  const env = makeEnv();
  const runId = (await (await startRun(env, req("/start", { method: "POST", body: { mission_key: "sort" } }))).json()).data.run_id;
  const many = Array.from({ length: 400 }, (_, i) => ({ at: i, kind: "choose" }));
  const res = await postEvents(env, req("/events", { method: "POST", body: { events: many } }), { id: runId });
  assert.equal(res.status, 413);
});

test("حذف داده، اجرا و شواهد و گزارش را پاک می‌کند", async () => {
  const { startRun, postEvents, finishRun, deleteMyHivaro } = await import("../src/routes/hivaro.js");
  const env = makeEnv();
  const runId = (await (await startRun(env, req("/start", { method: "POST", body: { mission_key: "bridge" } }))).json()).data.run_id;
  await postEvents(env, req("/events", { method: "POST", body: { events: [{ at: 100, kind: "move" }, { at: 200, kind: "success" }] } }), { id: runId });
  await finishRun(env, req("/finish", { method: "POST", body: {} }), { id: runId });
  assert.ok(env._db.reports.length > 0);

  await deleteMyHivaro(env, req("/purge", { method: "DELETE" }));
  assert.equal(env._db.runs.size, 0);
  assert.equal(env._db.reports.length, 0);
  assert.equal(env._db.evidence.length, 0);
});

test("مسیرهای هیوارو بدون ورود بسته‌اند", async () => {
  const { startRun, myHivaro, postEvents } = await import("../src/routes/hivaro.js");
  const env = makeEnv();
  const bare = new Request("https://hivanu.test/api/v1/me/hivaro");
  await assert.rejects(() => myHivaro(env, bare), (e) => e.status === 401);
  await assert.rejects(() => startRun(env, bare), (e) => e.status === 401);
  await assert.rejects(() => postEvents(env, bare, { id: "x" }), (e) => e.status === 401);
});
