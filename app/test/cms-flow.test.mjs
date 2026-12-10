import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { getSitePublic, getSiteAdmin, saveSiteDraft, publishSite, discardSiteDraft, listLibrary, uploadLibrary, deleteLibrary } from "../src/routes/api.js";

/* شبیه‌ساز کوچک D1 — فقط همان دستورهایی را می‌شناسد که مدیریت سایت استفاده می‌کند.
   هدف: آزمون جریان واقعی پیش‌نویس ← انتشار ← خواندن عمومی، بدون شبکه. */
function makeEnv() {
  const db = { blocks: new Map(), library: new Map(), releases: [], audits: [], sections: new Map() };

  function rowsFor(sql, args) {
    const s = sql.replace(/\s+/g, " ").trim();
    if (s.startsWith("SELECT s.id AS sid")) {
      return [{ sid: "s1", csrf: "csrf-token", expires_at: "2999-01-01T00:00:00.000Z",
        id: "u1", name: "مدیر", phone: "09120000000", email: "", role: "super_admin", status: "active",
        age_group: "adult", account_kind: "adult" }];
    }
    if (s.startsWith("SELECT key, published_order, published_visible FROM site_sections")) {
      return [...db.sections.values()]
        .sort((a, b) => a.published_order - b.published_order)
        .map((x) => ({ key: x.key, published_order: x.published_order, published_visible: x.published_visible }));
    }
    if (s.startsWith("SELECT key, draft_order, draft_visible FROM site_sections")) {
      return [...db.sections.values()]
        .sort((a, b) => a.draft_order - b.draft_order)
        .map((x) => ({ key: x.key, draft_order: x.draft_order, draft_visible: x.draft_visible }));
    }
    if (s.startsWith("SELECT * FROM site_sections")) return [...db.sections.values()].map((x) => ({ ...x }));
    if (s.startsWith("SELECT key FROM site_sections WHERE draft_order <> published_order")) {
      return [...db.sections.values()]
        .filter((x) => x.draft_order !== x.published_order || x.draft_visible !== x.published_visible)
        .map((x) => ({ key: x.key }));
    }
    if (s.startsWith("SELECT key, kind, published_value FROM site_blocks")) {
      return [...db.blocks.values()].filter((b) => b.published_value !== "").map((b) => ({ ...b }));
    }
    if (s === "SELECT * FROM site_blocks") return [...db.blocks.values()].map((b) => ({ ...b }));
    if (s.startsWith("SELECT key, kind, draft_value FROM site_blocks")) {
      return [...db.blocks.values()].map((b) => ({ key: b.key, kind: b.kind, draft_value: b.draft_value }));
    }
    if (s.startsWith("SELECT published_at, blocks FROM site_releases")) {
      const last = db.releases[db.releases.length - 1];
      return last ? [{ published_at: last.published_at, blocks: last.blocks }] : [];
    }
    if (s.startsWith("SELECT id FROM media_library WHERE id = ?")) {
      return db.library.has(args[0]) ? [{ id: args[0] }] : [];
    }
    if (s.startsWith("SELECT id, title, alt, mime")) {
      return [...db.library.values()].map(({ data, ...rest }) => ({ ...rest }));
    }
    if (s.startsWith("SELECT * FROM media_library WHERE id = ?")) {
      return db.library.has(args[0]) ? [{ ...db.library.get(args[0]) }] : [];
    }
    if (s.startsWith("SELECT key FROM site_blocks WHERE draft_value = ? OR published_value = ?")) {
      return [...db.blocks.values()]
        .filter((b) => b.draft_value === args[0] || b.published_value === args[1])
        .map((b) => ({ key: b.key }));
    }
    if (s.startsWith("SELECT key FROM site_blocks WHERE draft_value <> published_value")) {
      return [...db.blocks.values()].filter((b) => b.draft_value !== b.published_value).map((b) => ({ key: b.key }));
    }
    throw new Error("SQL ناشناخته: " + s.slice(0, 80));
  }

  function runSql(sql, args) {
    const s = sql.replace(/\s+/g, " ").trim();
    if (s.startsWith("INSERT INTO audit_log")) { db.audits.push(args); return { changes: 1 }; }
    if (s.startsWith("INSERT INTO site_blocks")) {
      const [key, kind, draft, updated_at, updated_by] = args;
      const prev = db.blocks.get(key);
      db.blocks.set(key, { key, kind, draft_value: draft, published_value: prev ? prev.published_value : "",
        updated_at, updated_by });
      return { changes: 1 };
    }
    if (s.startsWith("UPDATE site_blocks SET published_value = draft_value")) {
      let n = 0;
      for (const b of db.blocks.values()) if (b.draft_value !== b.published_value) { b.published_value = b.draft_value; n++; }
      return { changes: n };
    }
    if (s.startsWith("UPDATE site_blocks SET draft_value = published_value")) {
      let n = 0;
      for (const b of db.blocks.values()) if (b.draft_value !== b.published_value) { b.draft_value = b.published_value; n++; }
      return { changes: n };
    }
    if (s.startsWith("INSERT INTO site_sections")) {
      const [key, draft_order, draft_visible, pub_order, pub_visible, updated_at, updated_by] = args;
      const prev = db.sections.get(key);
      db.sections.set(key, { key, page: "index", draft_order, draft_visible,
        published_order: prev ? prev.published_order : pub_order,
        published_visible: prev ? prev.published_visible : pub_visible, updated_at, updated_by });
      return { changes: 1 };
    }
    if (s.startsWith("UPDATE site_sections SET published_order = draft_order")) {
      let n = 0;
      for (const x of db.sections.values()) {
        if (x.draft_order !== x.published_order || x.draft_visible !== x.published_visible) {
          x.published_order = x.draft_order; x.published_visible = x.draft_visible; n++;
        }
      }
      return { changes: n };
    }
    if (s.startsWith("UPDATE site_sections SET draft_order = published_order")) {
      let n = 0;
      for (const x of db.sections.values()) {
        if (x.draft_order !== x.published_order || x.draft_visible !== x.published_visible) {
          x.draft_order = x.published_order; x.draft_visible = x.published_visible; n++;
        }
      }
      return { changes: n };
    }
    if (s.startsWith("INSERT INTO site_releases")) {
      db.releases.push({ id: args[0], blocks: args[1], published_by: args[2], published_at: args[3], note: args[4] });
      return { changes: 1 };
    }
    if (s.startsWith("INSERT INTO media_library")) {
      const [id, title, alt, mime, data, size, tags, created_by, created_at, updated_at] = args;
      db.library.set(id, { id, title, alt, mime, data, url: "", size, focal_x: 0.5, focal_y: 0.5,
        tags, created_by, created_at, updated_at });
      return { changes: 1 };
    }
    if (s.startsWith("UPDATE media_library")) {
      const [title, alt, fx, fy, tags, updated_at, id] = args;
      const m = db.library.get(id);
      if (m) Object.assign(m, { title, alt, focal_x: fx, focal_y: fy, tags, updated_at });
      return { changes: m ? 1 : 0 };
    }
    if (s.startsWith("DELETE FROM media_library")) {
      const had = db.library.delete(args[0]);
      return { changes: had ? 1 : 0 };
    }
    throw new Error("SQL ناشناخته: " + s.slice(0, 80));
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

const TOKEN = "session-token";
const CSRF = "csrf-token";

function req(path, { method = "GET", body, csrf = CSRF } = {}) {
  const headers = { "content-type": "application/json", "X-CSRF": csrf };
  // findSession مقدار کوکی را هش می‌کند؛ شبیه‌ساز هر هشی را به همان نشست مدیر می‌دهد.
  headers.cookie = `dama_sid=${TOKEN}`;
  return new Request("https://hivanu.test" + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
}

const HASH = createHash("sha256").update(TOKEN).digest("base64");
void HASH;

test("پیش‌نویس تا انتشار: تغییر پنل به خواندن عمومی می‌رسد", async () => {
  const env = makeEnv();

  // ۱) قبل از هر تغییری، سایت عمومی خالی است.
  let pub = await (await getSitePublic(env)).json();
  assert.deepEqual(pub.data.media, {});
  assert.deepEqual(pub.data.texts, {});

  // ۲) آپلود یک تصویر کوچک به کتابخانه.
  const png = Buffer.from("89504e470d0a1a0a", "hex").toString("base64");
  const up = await (await uploadLibrary(env, req("/api/v1/admin/library", {
    method: "POST", body: { title: "بنر", alt: "بنر خانه", mime: "image/png", data: png },
  }))).json();
  assert.ok(up.data.id);

  // ۳) ذخیرهٔ پیش‌نویس: تصویر در جایگاه + متن تیتر.
  const saved = await (await saveSiteDraft(env, req("/api/v1/admin/site", {
    method: "POST",
    body: { blocks: { home_hero: "lib:" + up.data.id, home_title: "دنیای تو، تازه شروع شده!" } },
  }))).json();
  assert.equal(saved.data.saved, 2);

  // ۴) هنوز چیزی منتشر نشده: سایت عمومی همان خالی است.
  pub = await (await getSitePublic(env)).json();
  assert.deepEqual(pub.data.media, {});
  assert.deepEqual(pub.data.texts, {});

  // ۵) پنل تغییر منتشرنشده را می‌بیند.
  const admin = await (await getSiteAdmin(env, req("/api/v1/admin/site"))).json();
  assert.deepEqual(admin.data.dirty.sort(), ["home_hero", "home_title"]);
  const hero = admin.data.slots.find((s) => s.key === "home_hero");
  assert.equal(hero.draft, "lib:" + up.data.id);
  assert.equal(hero.draft_src, `/api/v1/media/library/${encodeURIComponent(up.data.id)}`);

  // ۶) انتشار.
  const released = await (await publishSite(env, req("/api/v1/admin/site/publish", { method: "POST", body: {} }))).json();
  assert.equal(released.data.published, 2);

  // ۷) حالا سایت عمومی هر دو را می‌بیند و نشانی تصویر درست است.
  pub = await (await getSitePublic(env)).json();
  assert.equal(pub.data.texts.home_title, "دنیای تو، تازه شروع شده!");
  assert.equal(pub.data.media.home_hero, `/api/v1/media/library/${encodeURIComponent(up.data.id)}`);

  // ۸) بعد از انتشار، دیگر تغییری برای انتشار نیست.
  const again = await (await publishSite(env, req("/api/v1/admin/site/publish", { method: "POST", body: {} }))).json();
  assert.equal(again.data.published, 0);
});

test("دور ریختن پیش‌نویس، سایت منتشرشده را دست نمی‌زند", async () => {
  const env = makeEnv();
  await saveSiteDraft(env, req("/api/v1/admin/site", { method: "POST", body: { blocks: { home_title: "نسخهٔ اول" } } }));
  await publishSite(env, req("/api/v1/admin/site/publish", { method: "POST", body: {} }));
  await saveSiteDraft(env, req("/api/v1/admin/site", { method: "POST", body: { blocks: { home_title: "نسخهٔ دوم" } } }));

  let pub = await (await getSitePublic(env)).json();
  assert.equal(pub.data.texts.home_title, "نسخهٔ اول");

  await discardSiteDraft(env, req("/api/v1/admin/site/discard", { method: "POST", body: {} }));
  const admin = await (await getSiteAdmin(env, req("/api/v1/admin/site"))).json();
  assert.deepEqual(admin.data.dirty, []);
  pub = await (await getSitePublic(env)).json();
  assert.equal(pub.data.texts.home_title, "نسخهٔ اول");
});

test("جایگاه ناشناخته و نشانی نامعتبر رد می‌شوند", async () => {
  const env = makeEnv();
  await assert.rejects(
    () => saveSiteDraft(env, req("/api/v1/admin/site", { method: "POST", body: { blocks: { nope: "x" } } })),
    (e) => e.status === 400,
  );
  await assert.rejects(
    () => saveSiteDraft(env, req("/api/v1/admin/site", { method: "POST", body: { blocks: { home_hero: "javascript:alert(1)" } } })),
    (e) => e.status === 400,
  );
  await assert.rejects(
    () => saveSiteDraft(env, req("/api/v1/admin/site", { method: "POST", body: { blocks: { home_hero: "lib:nope" } } })),
    (e) => e.status === 400,
  );
});

test("تصویر در حال استفاده حذف نمی‌شود", async () => {
  const env = makeEnv();
  const png = Buffer.from("89504e470d0a1a0a", "hex").toString("base64");
  const up = await (await uploadLibrary(env, req("/api/v1/admin/library", {
    method: "POST", body: { title: "x", mime: "image/png", data: png },
  }))).json();
  await saveSiteDraft(env, req("/api/v1/admin/site", { method: "POST", body: { blocks: { home_hero: "lib:" + up.data.id } } }));

  const blocked = await deleteLibrary(env, req("/api/v1/admin/library/" + up.data.id, { method: "DELETE" }), { id: up.data.id });
  assert.equal(blocked.status, 409);

  const list = await (await listLibrary(env, req("/api/v1/admin/library"))).json();
  assert.equal(list.data.length, 1);
});

test("نوشتن بدون توکن CSRF رد می‌شود", async () => {
  const env = makeEnv();
  await assert.rejects(
    () => saveSiteDraft(env, req("/api/v1/admin/site", { method: "POST", csrf: "wrong", body: { blocks: { home_title: "x" } } })),
    (e) => e.status === 403,
  );
});

test("متن دلخواه از manifest ذخیره و منتشر می‌شود", async () => {
  const env = makeEnv();
  // بدون ASSETS، کلیدهای ثابت مجازند؛ کلید ثابت متنی را می‌آزماییم.
  await saveSiteDraft(env, req("/api/v1/admin/site", {
    method: "POST", body: { blocks: { home_lead: "متن تازهٔ صفحهٔ اصلی" } },
  }));
  await publishSite(env, req("/api/v1/admin/site/publish", { method: "POST", body: {} }));
  const pub = await (await getSitePublic(env)).json();
  assert.equal(pub.data.texts.home_lead, "متن تازهٔ صفحهٔ اصلی");
});

test("متن بلندتر از حد مجاز رد می‌شود", async () => {
  const env = makeEnv();
  await assert.rejects(
    () => saveSiteDraft(env, req("/api/v1/admin/site", {
      method: "POST", body: { blocks: { home_title: "ا".repeat(2001) } },
    })),
    (e) => e.status === 400,
  );
});

test("با manifest واقعی، پنل همهٔ متن‌ها را فهرست می‌کند", async () => {
  const { readFileSync } = await import("node:fs");
  const manifest = readFileSync("site/content-manifest.json", "utf8");
  const env = makeEnv();
  env.ASSETS = { fetch: async () => new Response(manifest, { headers: { "content-type": "application/json" } }) };

  const res = await getSiteAdmin(env, req("/api/v1/admin/site"));
  const data = (await res.json()).data;
  assert.ok(data.total > 500, `تعداد جایگاه‌ها: ${data.total}`);
  assert.ok(data.pages.some((p) => p.page === "index"));
  assert.ok(data.pages.some((p) => p.page === "global"));
  const lead = data.slots.find((s) => s.key === "index:p:0" || s.page === "index" && s.kind === "text");
  assert.ok(lead, "هیچ متن صفحهٔ اصلی پیدا نشد");
  // جایگاه تصویر دنیا باید از manifest هم تصویر خوانده شود، نه متن.
  const world = data.slots.find((s) => s.key === "world_ghazgolang");
  assert.ok(world, "جایگاه تصویر غازگُلَنگ در پنل نیست");
  assert.equal(world.kind, "media");
  assert.equal(world.fa, "تصویر دنیای غازگُلَنگ");
  assert.ok(world.default.endsWith("ghaz-hero.webp"));
});

test("ترتیب و پنهان‌سازی بخش‌ها فقط با انتشار به سایت می‌رسد", async () => {
  const { getSectionsAdmin, saveSectionsDraft } = await import("../src/routes/api.js");
  const env = makeEnv();

  const before = await (await getSectionsAdmin(env, req("/api/v1/admin/site/sections"))).json();
  assert.equal(before.data.sections.length, 8);
  assert.equal(before.data.sections[0].key, "hero");

  await saveSectionsDraft(env, req("/api/v1/admin/site/sections", {
    method: "POST",
    body: { sections: [
      { key: "hero", visible: true },
      { key: "worlds", visible: true },
      { key: "doors", visible: false },
      { key: "programs", visible: true },
      { key: "parents", visible: true },
      { key: "sections", visible: true },
      { key: "play", visible: true },
      { key: "gate", visible: true },
    ] },
  }));

  // پیش از انتشار، سایت همان ترتیب و نمایش پیش‌فرض را می‌بیند.
  let pub = await (await getSitePublic(env)).json();
  assert.equal(pub.data.sections[0].key, "hero");
  assert.equal(pub.data.sections[1].key, "doors");

  await publishSite(env, req("/api/v1/admin/site/publish", { method: "POST", body: {} }));
  pub = await (await getSitePublic(env)).json();
  assert.equal(pub.data.sections[0].key, "hero");
  assert.equal(pub.data.sections[1].key, "worlds");
  const doors = pub.data.sections.find((s) => s.key === "doors");
  assert.equal(doors.visible, false);
});

test("بخش قفل‌شده پنهان نمی‌شود و بخش ناشناخته رد می‌شود", async () => {
  const { saveSectionsDraft, getSectionsAdmin } = await import("../src/routes/api.js");
  const env = makeEnv();
  await saveSectionsDraft(env, req("/api/v1/admin/site/sections", {
    method: "POST", body: { sections: [{ key: "hero", visible: false }] },
  }));
  const admin = await (await getSectionsAdmin(env, req("/api/v1/admin/site/sections"))).json();
  const hero = admin.data.sections.find((s) => s.key === "hero");
  assert.equal(hero.draft_visible, true, "بنر آغازین نباید پنهان شود");

  await assert.rejects(
    () => saveSectionsDraft(env, req("/api/v1/admin/site/sections", {
      method: "POST", body: { sections: [{ key: "nope", visible: true }] },
    })),
    (e) => e.status === 400,
  );
});

test("پیش‌نمایش پیش‌نویس فقط با نشست مدیر کار می‌کند", async () => {
  const { getSiteDraftPreview } = await import("../src/routes/api.js");
  const env = makeEnv();
  const res = await getSiteDraftPreview(env, req("/api/v1/admin/site/draft"));
  const data = (await res.json()).data;
  assert.equal(data.draft, true);
  assert.ok(data.media !== undefined && data.texts !== undefined);

  const bad = new Request("https://hivanu.test/api/v1/admin/site/draft");
  await assert.rejects(() => getSiteDraftPreview(env, bad), (e) => e.status === 401);
});
