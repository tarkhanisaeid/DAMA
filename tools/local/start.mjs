#!/usr/bin/env node
// راه‌انداز محلی داما — آماده‌سازی و اجرای سایت روی کامپیوتر خودتان.
// حالت کامل: Cloudflare Worker + D1 محلی (نیازمند Node.js ۲۲٫۱۲ یا بالاتر)
// حالت پیش‌نمایش: فقط فایل‌های استاتیک سایت (بدون ورود و پنل)
//
// استفاده:
//   node tools/local/start.mjs            اجرای کامل (اگر Node قدیمی بود، پیش‌نمایش)
//   node tools/local/start.mjs --static   فقط پیش‌نمایش استاتیک
//   node tools/local/start.mjs --full     اجبار اجرای کامل
//   node tools/local/start.mjs --port 8787
//   node tools/local/start.mjs --reset    پاک‌کردن پایگاه دادهٔ محلی و ساخت دوباره
//   node tools/local/start.mjs --no-install   بدون اجرای npm install

import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import path from "node:path";
import { serveStatic } from "./static.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const valueOf = (f, fallback) => {
  const i = argv.indexOf(f);
  return i >= 0 ? argv[i + 1] : fallback;
};

if (has("--help") || has("-h")) {
  console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 14).join("\n"));
  process.exit(0);
}

const MIN_NODE = [22, 12, 0];
const nodeVer = process.versions.node.split(".").map(Number);
const nodeOk = nodeVer[0] > MIN_NODE[0] ||
  (nodeVer[0] === MIN_NODE[0] && (nodeVer[1] > MIN_NODE[1] || (nodeVer[1] === MIN_NODE[1] && nodeVer[2] >= MIN_NODE[2])));

const wantFull = has("--full") || (!has("--static") && nodeOk);
const wantStatic = has("--static") || (!nodeOk && !has("--full"));
let port = Number(valueOf("--port", wantStatic ? 8000 : 8787)) || (wantStatic ? 8000 : 8787);

const isWin = process.platform === "win32";
const npm = isWin ? "npm.cmd" : "npm";
const npx = isWin ? "npx.cmd" : "npx";

function line() { console.log("─".repeat(56)); }
function step(t) { console.log(`\n▸ ${t}`); }
function die(msg) { console.error(`\n✖ ${msg}\n`); process.exit(1); }

async function freePort(start) {
  for (let p = start; p < start + 20; p++) {
    const ok = await new Promise((resolve) => {
      const s = createServer();
      s.once("error", () => resolve(false));
      s.once("listening", () => s.close(() => resolve(true)));
      s.listen(p, "127.0.0.1");
    });
    if (ok) return p;
  }
  die("پورت آزاد پیدا نشد. با --port شمارهٔ دیگری بدهید.");
}

/* ─────────────────────────── پیش‌نمایش استاتیک ─────────────────────────── */
if (wantStatic) {
  line();
  console.log("DAMA — پیش‌نمایش محلی سایت (حالت استاتیک)");
  line();
  if (!nodeOk) {
    console.log(`\nتوجه: نسخهٔ Node.js شما ${process.versions.node} است؛ اجرای کامل به ۲۲٫۱۲+ نیاز دارد.`);
    console.log("پس فقط پیش‌نمایش استاتیک اجرا می‌شود (ورود، پنل و ذخیرهٔ داده غیرفعال‌اند).\n");
  }
  const siteDir = path.join(ROOT, "site");
  if (!existsSync(path.join(siteDir, "index.html"))) {
    die("پوشهٔ site/ ساخته نشده است. اگر Python دارید، یک بار `python3 tools/build_site.py` را اجرا کنید.");
  }
  port = await freePort(port);
  serveStatic({ root: siteDir, port });
  console.log(`
صفحه‌های پیشنهادی برای بررسی:
  خانه            http://localhost:${port}/
  زیست‌بوم‌ها      http://localhost:${port}/ecosystems/
  اخبار           http://localhost:${port}/news/
  داماپ           http://localhost:${port}/up/
  پشتیبانی        http://localhost:${port}/support/
  استعلام گواهی   http://localhost:${port}/verify/
  اسناد حقوقی     http://localhost:${port}/legal/privacy.html

توجه: در این حالت ورود و پنل مدیریت کار نمی‌کنند و فرم‌ها چیزی ذخیره نمی‌کنند.
برای بررسی کامل، Node.js ۲۲٫۱۲+ نصب کنید و همین اسکریپت را بدون --static اجرا کنید.
برای توقف: Ctrl+C
`);
  // سرور تا Ctrl+C باز می‌ماند؛ اینجا exit نمی‌کنیم.
} else {

/* ─────────────────────────── اجرای کامل ─────────────────────────── */
if (!nodeOk) {
  die(`نسخهٔ Node.js شما ${process.versions.node} است، ولی اجرای کامل به ۲۲٫۱۲ یا بالاتر نیاز دارد.
  Node.js جدید را از https://nodejs.org نصب کنید (یا با nvm)، بعد دوباره اجرا کنید.
  تا آن موقع می‌توانید فقط ظاهر سایت را ببینید:  node tools/local/start.mjs --static`);
}

line();
console.log("DAMA — آماده‌سازی و اجرای کامل سایت روی این کامپیوتر");
line();
console.log(`نسخهٔ Node.js: ${process.versions.node}`);

/* ۱) نصب وابستگی‌ها */
const wranglerBin = [
  path.join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js"),
  path.join(ROOT, "node_modules", "wrangler", "bin", "wrangler"),
].find((p) => existsSync(p));

if (!wranglerBin && !has("--no-install")) {
  step("نصب ابزارهای لازم (یک بار)…");
  const r = spawnSync(npm, ["install"], { cwd: ROOT, stdio: "inherit", shell: isWin });
  if (r.status !== 0) die("نصب وابستگی‌ها ناموفق بود. اتصال اینترنت و npm را بررسی کنید.");
} else if (!wranglerBin) {
  die("wrangler نصب نیست و --no-install داده شده است. بدون این گزینه اجرا کنید.");
}

const localWrangler = existsSync(wranglerBin) ? wranglerBin : path.join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js");
const runWrangler = (args, opts = {}) =>
  spawnSync(process.execPath, [localWrangler, ...args], { cwd: ROOT, stdio: "inherit", ...opts });

/* ۲) فایل تنظیمات محلی */
const devVars = path.join(ROOT, ".dev.vars");
if (!existsSync(devVars)) {
  step("ساخت فایل تنظیمات محلی (.dev.vars)…");
  const token = randomBytes(18).toString("hex");
  writeFileSync(devVars, [
    "# تنظیمات فقط برای اجرای محلی — این فایل به گیت نمی‌رود.",
    `SETUP_TOKEN=${token}`,
    "PAYMENT_WEBHOOK_SECRET=local-dev",
    "SMS_DRIVER=console",
    "EMAIL_DRIVER=console",
    "",
  ].join("\n"), "utf8");
  console.log("ساخته شد. توکن ساخت مدیر کل داخل همین فایل در خط SETUP_TOKEN است.");
} else {
  console.log("\nفایل .dev.vars از قبل وجود دارد؛ دست نمی‌زنیم.");
}

/* ۳) پایگاه دادهٔ محلی */
if (has("--reset")) {
  step("پاک‌کردن پایگاه دادهٔ محلی قبلی…");
  rmSync(path.join(ROOT, ".wrangler", "state"), { recursive: true, force: true });
  console.log("پاک شد؛ از صفر ساخته می‌شود.");
}

step("ساخت/به‌روزرسانی پایگاه دادهٔ محلی و اجرای مهاجرت‌ها…");
const mig = runWrangler(["d1", "migrations", "apply", "dama", "--local"]);
if (mig.status !== 0) {
  die("اجرای مهاجرت‌ها ناموفق بود. خروجی بالا را ببینید (معمولاً مشکل پیکربندی wrangler.toml).");
}

/* ۴) اجرا */
port = await freePort(port);
line();
console.log("آماده است. سامانه بالا می‌آید…");
line();
console.log(`
صفحه‌های پیشنهادی برای بررسی:
  سایت              http://localhost:${port}/
  زیست‌بوم‌ها        http://localhost:${port}/ecosystems/
  اخبار             http://localhost:${port}/news/
  داماپ             http://localhost:${port}/up/
  پشتیبانی/تیکت     http://localhost:${port}/support/
  استعلام گواهی     http://localhost:${port}/verify/

پنل مدیریت (مرحلهٔ اول):
  ۱) یک بار http://localhost:${port}/setup را باز کنید و اولین مدیر کل را بسازید.
     نام، شمارهٔ موبایل (مثل 09121234567)، رمز حداقل ۱۰ نویسه و توکن SETUP_TOKEN را از فایل .dev.vars بردارید.
  ۲) ورود:  http://localhost:${port}/login
     اگر «کد پیامکی» را زدید، کد در همین پنجرهٔ ترمینال چاپ می‌شود.
  ۳) پنل:   http://localhost:${port}/panel/

برای توقف: Ctrl+C
`);

let child = spawn(
  process.execPath,
  [localWrangler, "dev", "--port", String(port), "--local"],
  { cwd: ROOT, stdio: "inherit" }
);
const stop = () => { try { child.kill("SIGINT"); } catch { /* */ } };
process.on("SIGINT", () => { stop(); });
process.on("SIGTERM", () => { stop(); });
child.on("exit", (code) => process.exit(code ?? 0));
}
