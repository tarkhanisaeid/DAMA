import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function fakeEnv() {
  const stmt = { bind: () => stmt, all: async () => ({ results: [] }), first: async () => null, run: async () => ({}) };
  return {
    DB: { prepare: () => stmt },
    ASSETS: { fetch: async () => new Response("static", { status: 200 }) },
    ENV: "test",
  };
}

async function call(path, init = {}) {
  return worker.fetch(new Request("https://damagroup.ir" + path, init), fakeEnv(), {});
}

test("health و اخبار عمومی از Worker پاسخ می‌دهند", async () => {
  const h = await call("/api/v1/health");
  assert.equal(h.status, 200);
  const n = await call("/api/v1/news?ecosystem=lab");
  assert.equal(n.status, 200);
  const j = await n.json();
  assert.ok(Array.isArray(j.data));
  const v = await call("/api/v1/certificates/verify/DAMA-CERT-05-0001");
  assert.equal(v.status, 200);
  assert.equal((await v.json()).data.valid, false);
});

test("فیلتر نامعتبر رد می‌شود و مسیر ناشناخته ۴۰۴ است", async () => {
  const bad = await call("/api/v1/news?ecosystem=unknown");
  assert.equal(bad.status, 400);
  const missing = await call("/api/v1/nope");
  assert.equal(missing.status, 404);
  const newsMissing = await call("/api/v1/news/missing-slug");
  assert.equal(newsMissing.status, 404);
});

test("تیکت عمومی بدون شماره معتبر رد می‌شود", async () => {
  const res = await call("/api/v1/tickets", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://damagroup.ir" },
    body: JSON.stringify({ subject: "x", body: "y", name: "علی", phone: "123" }),
  });
  assert.equal(res.status, 400);
});
