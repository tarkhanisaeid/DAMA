import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function fakeEnv() {
  const stmt = { bind: () => stmt, all: async () => ({ results: [] }), first: async () => null, run: async () => ({}) };
  return {
    DB: { prepare: () => stmt, batch: async (list) => list.map(() => ({ results: [{ n: 0 }] })) },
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

test("مسیرهای عمومی فاز ۳ و ۴ پاسخ می‌دهند", async () => {
  const locales = await call("/api/v1/locales");
  assert.equal(locales.status, 200);
  assert.equal((await locales.json()).data.default, "fa");

  const i18n = await call("/api/v1/i18n/en");
  assert.equal((await i18n.json()).data.strings.nav_shop, "Shop");

  const products = await call("/api/v1/shop/products");
  assert.equal(products.status, 200);
  assert.ok(Array.isArray((await products.json()).data));

  const calls = await call("/api/v1/calls");
  assert.equal(calls.status, 200);

  const chat = await call("/api/v1/chat", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://damagroup.ir" },
    body: JSON.stringify({ message: "سلام" }),
  });
  assert.equal(chat.status, 200);
  assert.equal((await chat.json()).data.matched, false);
});

test("مسیرهای مدیریتی فاز ۳ بدون ورود بسته‌اند", async () => {
  for (const path of ["/api/v1/admin/sequences", "/api/v1/loyalty", "/api/v1/admin/products", "/api/v1/admin/calls", "/api/v1/admin/brands"]) {
    const res = await call(path);
    assert.equal(res.status, 401, path);
  }
});

test("مسیرهای حساب هیوانو بدون ورود بسته‌اند", async () => {
  for (const path of [
    "/api/v1/me/consents",
    "/api/v1/me/experience",
    "/api/v1/me/suggestions",
    "/api/v1/me/guardian",
  ]) {
    const res = await call(path);
    assert.equal(res.status, 401, path);
  }
  const invite = await call("/api/v1/me/guardian/invite", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ child_phone: "09120000002" }),
  });
  assert.equal(invite.status, 401);
});

test("خروجی سایت برای صفحات عمومی بدون ورود خوانده می‌شود", async () => {
  const res = await call("/api/v1/site");
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.deepEqual(j.data.media, {});
  assert.deepEqual(j.data.texts, {});
});

test("مسیرهای مدیریت سایت و کتابخانه بدون ورود بسته‌اند", async () => {
  for (const [method, path] of [
    ["GET", "/api/v1/admin/site"],
    ["POST", "/api/v1/admin/site"],
    ["POST", "/api/v1/admin/site/publish"],
    ["POST", "/api/v1/admin/site/discard"],
    ["GET", "/api/v1/admin/library"],
    ["POST", "/api/v1/admin/library"],
  ]) {
    const res = await call(path, { method, headers: { "content-type": "application/json" }, body: method === "GET" ? undefined : "{}" });
    assert.equal(res.status, 401, `${method} ${path}`);
  }
});

test("فایل کتابخانهٔ ناموجود ۴۰۴ است", async () => {
  const res = await call("/api/v1/media/library/missing");
  assert.equal(res.status, 404);
});

test("مسیرهای بخش‌ها، پیش‌نمایش و برش بدون ورود بسته‌اند", async () => {
  for (const [method, path] of [
    ["GET", "/api/v1/admin/site/sections"],
    ["POST", "/api/v1/admin/site/sections"],
    ["GET", "/api/v1/admin/site/draft"],
    ["POST", "/api/v1/admin/library/crop"],
  ]) {
    const res = await call(path, { method, headers: { "content-type": "application/json" }, body: method === "GET" ? undefined : "{}" });
    assert.equal(res.status, 401, `${method} ${path}`);
  }
});

test("فهرست بازی‌های هیوارو عمومی است و مدیریتش بسته", async () => {
  const pub = await call("/api/v1/hivaro/games");
  assert.equal(pub.status, 200);
  assert.ok(Array.isArray((await pub.json()).data.games));

  for (const [method, path] of [["GET", "/api/v1/admin/hivaro/games"], ["POST", "/api/v1/admin/hivaro/games"]]) {
    const res = await call(path, { method, headers: { "content-type": "application/json" }, body: method === "GET" ? undefined : "{}" });
    assert.equal(res.status, 401, `${method} ${path}`);
  }

  const empty = await call("/api/v1/hivaro/feedback", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ game_key: "galaxy", message: "" }),
  });
  assert.equal(empty.status, 400, "گزارش خالی رد می‌شود");
});
