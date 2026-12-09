import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const FILES = ["app.js", "app-modules.js", "app-cms.js"].map((n) => path.resolve("site/panel", n));
const CODES = FILES.map((f) => readFileSync(f, "utf8"));
const CODE = CODES.join("\n");

/** DOM ساختگی حداقلی: فقط برای اجرای اسکریپت و دیدن خطای مرجع. */
function makeDom() {
  class El {
    constructor(tag = "div") {
      this.tagName = String(tag).toUpperCase();
      this.children = [];
      this.attrs = {};
      this.style = {};
      this._html = "";
      this.listeners = {};
      this.value = "";
      this.files = null;
      this.classList = { add() {}, remove() {}, contains() { return false; }, toggle() {} };
    }
    set innerHTML(v) { this._html = String(v); }
    get innerHTML() { return this._html; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
    removeEventListener() {}
    appendChild(c) { this.children.push(c); return c; }
    removeChild(c) { this.children = this.children.filter((x) => x !== c); }
    // گره ساختگی برمی‌گرداند تا هندلرهای صفحه هم قابل اجرا باشند
    querySelector() { return new El("div"); }
    querySelectorAll() { return []; }
    closest() { return new El("div"); }
    contains() { return false; }
    focus() {}
    remove() {}
    setPointerCapture() {}
    get firstElementChild() { return this.children[0] || null; }
  }
  const main = new El("main");
  const nodes = new Map();
  const doc = {
    documentElement: new El("html"),
    body: new El("body"),
    // هر شناسه یک گره پایدار دارد تا هندلرهای فرم هم قابل اجرا باشند
    getElementById: (id) => {
      if (id === "main") return main;
      if (!nodes.has(id)) nodes.set(id, new El("div"));
      return nodes.get(id);
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (t) => new El(t),
    addEventListener: (t, f) => { (doc._l ||= {}); (doc._l[t] ||= []).push(f); },
  };
  return { doc, main };
}

async function runPanel({ boot = false, keep = false } = {}) {
  const { doc, main } = makeDom();
  const saved = {
    document: globalThis.document, window: globalThis.window,
    localStorage: globalThis.localStorage, location: globalThis.location,
    fetch: globalThis.fetch, confirm: globalThis.confirm, prompt: globalThis.prompt,
  };
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  globalThis.location = { href: "", pathname: "/login", search: "" };
  globalThis.confirm = () => false;
  globalThis.prompt = () => null;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("/api/v1/me")) {
      return { ok: false, status: 401, json: async () => ({ error: { message: "auth_required" } }) };
    }
    if (u.includes("/api/v1/health")) {
      return { ok: true, status: 200, json: async () => ({ data: { admins: 1 } }) };
    }
    return { ok: true, status: 200, json: async () => ({ data: {} }) };
  };
  let error = null;
  try {
    for (const code of CODES) new Function(code)();
  } catch (e) {
    error = e;
  }
  if (!error && boot) {
    const handlers = (doc._l && doc._l.DOMContentLoaded) || [];
    for (const h of handlers) {
      try { await h(); } catch (e) { error = e; }
    }
  }
  const hv = globalThis.window && globalThis.window.__HV;
  if (!keep) Object.assign(globalThis, saved);
  return { doc, main, error, hvas: () => hv };
}

test("اسکریپت پنل بدون خطای مرجع اجرا می‌شود", async () => {
  const { error } = await runPanel();
  assert.equal(error, null, error && `خطای بارگذاری: ${error.message}`);
});

test("هر تب پس از بارگذاری همهٔ فایل‌ها تابع نمایش دارد", async () => {
  const { error, hvas } = await runPanel({ keep: true });
  assert.equal(error, null, error && error.message);
  const H = hvas();
  assert.ok(H, "سطح مشترک __HV ساخته نشد");
  const missing = H.TABS.map((t) => t.key).filter((k) => typeof H.RENDER[k] !== "function");
  assert.deepEqual(missing, [], "این تب‌ها تابع نمایش ندارند");
  assert.ok(H.TABS.length >= 20, `تعداد تب‌ها کمتر از انتظار: ${H.TABS.length}`);
  assert.ok(typeof H.RENDER.media === "function", "تب رسانه به مدیر محتوا وصل نیست");
  assert.ok(typeof H.RENDER.branding === "function", "تب رنگ به تابع خودش وصل نیست");
});

test("در حالت مهمان، فرم ورود ساخته می‌شود", async () => {
  const { main, error } = await runPanel({ boot: true });
  assert.equal(error, null, error && error.message);
  assert.ok(main.innerHTML.includes("auth-form"), "فرم ورود ساخته نشد");
  assert.ok(main.innerHTML.includes("ورود به هیوانو"));
});
