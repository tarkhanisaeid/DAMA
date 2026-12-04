import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";

const SITE = path.resolve("site");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test("هش CSP با اسکریپت‌های درون‌خطی هم‌خوان است", () => {
  const headers = readFileSync(path.join(SITE, "_headers"), "utf8");
  const m = headers.match(/sha256-[A-Za-z0-9+/=]+/);
  assert.ok(m, "هش sha256 در _headers پیدا نشد");
  const expected = m[0];

  const files = walk(SITE).filter((f) => f.endsWith(".html"));
  let checked = 0;
  const bad = [];
  for (const file of files) {
    const html = readFileSync(file, "utf8");
    const rx = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g;
    let hit;
    while ((hit = rx.exec(html))) {
      const attrs = hit[1] || "";
      if (/application\/ld\+json/.test(attrs)) continue; // داده، نه اسکریپت اجرایی
      checked++;
      const digest = createHash("sha256").update(hit[2], "utf8").digest("base64");
      if (`sha256-${digest}` !== expected) bad.push(path.relative(SITE, file));
    }
  }
  assert.ok(checked > 0, "اسکریپت درون‌خطی پیدا نشد");
  assert.deepEqual(bad, [], "این صفحه‌ها هش CSP متفاوت دارند");
});
