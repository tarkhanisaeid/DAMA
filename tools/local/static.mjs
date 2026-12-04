// سرور سادهٔ فایل‌های استاتیک برای پیش‌نمایش محلی سایت — بدون هیچ وابستگی.
// استفاده: node tools/local/static.mjs [--port 8000]
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** اگر مسیر به فایل موجود اشاره نکند، معادل‌های رایج Pages را امتحان می‌کند. */
function resolveFile(root, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    rel = pathname;
  }
  const target = path.resolve(root, "." + rel);
  if (target !== root && !target.startsWith(root + path.sep)) return null; // جلوگیری از خروج از پوشه

  const candidates = [];
  if (existsSync(target) && statSync(target).isDirectory()) {
    candidates.push(path.join(target, "index.html"));
  } else {
    candidates.push(target);
    if (!path.extname(rel)) {
      candidates.push(target + ".html", path.join(target, "index.html"));
    }
  }
  for (const c of candidates) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

export function serveStatic({ root, port = 8000, host = "127.0.0.1", quiet = false } = {}) {
  const base = path.resolve(root);
  const server = createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("فقط GET");
    }
    let pathname = "/";
    try {
      pathname = new URL(req.url, "http://local").pathname;
    } catch {
      /* مسیر نامعتبر */
    }
    const file = resolveFile(base, pathname);
    if (!file) {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end("<!doctype html><html lang='fa' dir='rtl'><meta charset='utf-8'><title>۴۰۴</title>" +
        "<body style='font-family:sans-serif;padding:40px'><h1>صفحه پیدا نشد</h1>" +
        "<p>این مسیر در پیش‌نمایش استاتیک وجود ندارد. <a href='/'>بازگشت به خانه</a></p></body></html>");
    }
    const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": statSync(file).size,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") return res.end();
    createReadStream(file).pipe(res);
  });
  server.on("error", (e) => {
    if (e.code === "EADDRINUSE") console.error(`پورت ${port} در حال استفاده است. پورت دیگری با --port بدهید.`);
    else console.error(e.message);
    process.exit(1);
  });
  server.listen(port, host, () => {
    if (!quiet) console.log(`پیش‌نمایش استاتیک روی http://localhost:${port} بالا آمد.`);
  });
  return server;
}

/* اجرای مستقیم به‌صورت CLI */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const portArg = args.indexOf("--port");
  const port = portArg >= 0 ? Number(args[portArg + 1]) || 8000 : 8000;
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..", "site");
  serveStatic({ root, port });
  console.log("برای توقف: Ctrl+C");
}
