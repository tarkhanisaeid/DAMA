// Cloudflare Worker — سایت داما/داماپ + API + پنل مدیریت واقعی.
import { fail, html, redirect, sameOrigin } from "./lib/http.js";
import { createRouter } from "./lib/router.js";
import { findSession } from "./lib/auth.js";
import * as api from "./routes/api.js";

const r = createRouter();

/* ---------- عمومی ---------- */
r.get("/api/v1/health", (env) => api.health(env));
r.get("/api/v1/events", (env) => api.listEventsPublic(env));
r.get("/api/v1/faq", (env) => api.listFaqPublic(env));
r.post("/api/v1/setup", (env, req) => api.setup(env, req));
r.post("/api/v1/auth/login", (env, req) => api.loginHandler(env, req));
r.post("/api/v1/auth/logout", (env, req) => api.logoutHandler(env, req));
r.get("/api/v1/me", (env, req) => api.meHandler(env, req));
r.post("/api/v1/auth/otp/request", (env, req) => api.otpRequest(env, req));
r.post("/api/v1/auth/otp/verify", (env, req) => api.otpVerify(env, req));
r.post("/api/v1/registrations", (env, req) => api.registerPublic(env, req));
r.post("/api/v1/consent", (env, req) => api.recordConsent(env, req));
r.post("/api/v1/payments/callback", (env, req) => api.paymentCallback(env, req));
r.get("/api/v1/news", (env, req) => api.listNewsPublic(env, req));
r.get("/api/v1/news/:slug", (env, req, p) => api.getNewsPublic(env, req, p));
r.post("/api/v1/tickets", (env, req) => api.createTicketPublic(env, req));
r.get("/api/v1/certificates/verify/:code", (env, req, p) => api.verifyCertificate(env, req, p));

/* ---------- مدیریتی ---------- */
r.get("/api/v1/users", (env, req) => api.listUsers(env, req));
r.post("/api/v1/users", (env, req) => api.createUser(env, req));
r.patch("/api/v1/users/:id", (env, req, p) => api.updateUser(env, req, p));
r.del("/api/v1/users/:id", (env, req, p) => api.deleteUser(env, req, p));
r.get("/api/v1/admin/events", (env, req) => api.listEvents(env, req));
r.post("/api/v1/admin/events", (env, req) => api.createEvent(env, req));
r.get("/api/v1/registrations", (env, req) => api.listRegistrations(env, req));
r.patch("/api/v1/registrations/:id", (env, req, p) => api.updateRegistration(env, req, p));
r.post("/api/v1/registrations/:id/pay", (env, req, p) => api.createPayment(env, req, p));
r.get("/api/v1/settings", (env, req) => api.getSettings(env, req));
r.put("/api/v1/settings", (env, req) => api.putSettings(env, req));
r.get("/api/v1/admin/faq", (env, req) => api.listFaq(env, req));
r.post("/api/v1/admin/faq", (env, req) => api.saveFaq(env, req));
r.del("/api/v1/admin/faq/:id", (env, req, p) => api.deleteFaq(env, req, p));
r.get("/api/v1/legal", (env, req) => api.listLegal(env, req));
r.post("/api/v1/legal", (env, req) => api.saveLegal(env, req));
r.post("/api/v1/legal/:id/publish", (env, req, p) => api.publishLegal(env, req, p));
r.get("/api/v1/admin/news", (env, req) => api.listNews(env, req));
r.post("/api/v1/admin/news", (env, req) => api.saveNews(env, req));
r.post("/api/v1/admin/news/:id/publish", (env, req, p) => api.publishNews(env, req, p));
r.del("/api/v1/admin/news/:id", (env, req, p) => api.archiveNews(env, req, p));
r.get("/api/v1/crm/contacts", (env, req) => api.listContacts(env, req));
r.post("/api/v1/crm/contacts", (env, req) => api.saveContact(env, req));
r.del("/api/v1/crm/contacts/:id", (env, req, p) => api.deleteContact(env, req, p));
r.get("/api/v1/crm/leads", (env, req) => api.listLeads(env, req));
r.post("/api/v1/crm/leads", (env, req) => api.saveLead(env, req));
r.patch("/api/v1/crm/leads/:id", (env, req, p) => api.updateLead(env, req, p));
r.get("/api/v1/crm/activities", (env, req) => api.listActivities(env, req));
r.post("/api/v1/crm/activities", (env, req) => api.addActivity(env, req));
r.get("/api/v1/campaigns", (env, req) => api.listCampaigns(env, req));
r.post("/api/v1/campaigns", (env, req) => api.saveCampaign(env, req));
r.post("/api/v1/campaigns/:id/send", (env, req, p) => api.sendCampaign(env, req, p));
r.get("/api/v1/tickets", (env, req) => api.listTickets(env, req));
r.get("/api/v1/tickets/:id", (env, req, p) => api.getTicket(env, req, p));
r.patch("/api/v1/tickets/:id", (env, req, p) => api.updateTicket(env, req, p));
r.post("/api/v1/tickets/:id/messages", (env, req, p) => api.replyTicket(env, req, p));
r.get("/api/v1/certificates", (env, req) => api.listCertificates(env, req));
r.post("/api/v1/certificates", (env, req) => api.issueCertificate(env, req));
r.post("/api/v1/certificates/:id/revoke", (env, req, p) => api.revokeCertificate(env, req, p));
r.get("/api/v1/stats", (env, req) => api.stats(env, req));
r.get("/api/v1/audit", (env, req) => api.listAudit(env, req));

/* ---------- صفحات پنل ---------- */
function shell(title, bodyClass, script = "/panel/app.js") {
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl" data-theme="light">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
<link rel="stylesheet" href="/assets/css/main.css">
<link rel="stylesheet" href="/panel/panel.css">
</head>
<body class="${bodyClass}" data-prefix="../">
<main id="main"></main>
<script src="${script}" defer></script>
</body></html>`;
}

async function panelGate(env, request) {
  const session = await findSession(env, request);
  if (!session) return null;
  return session;
}

r.get("/login", async (env, request) => {
  const s = await findSession(env, request);
  if (s) return redirect("/admin/");
  return html(shell("ورود به پنل مدیریت | DAMA", "panel-login"));
});

r.get("/setup", async (env) => {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first();
  if ((row?.n || 0) > 0) return redirect("/login");
  return html(shell("راه‌اندازی اولیه | DAMA", "panel-login"));
});

r.get("/join", async () => html(shell("ثبت‌نام رویداد | داماپ", "panel-login", "/panel/join.js")));

r.get("/panel", async (env, request) => {
  if (!(await panelGate(env, request))) return redirect("/login");
  return html(shell("پنل مدیریت DAMA", "panel-admin"));
});

r.get("/panel/", async (env, request) => {
  if (!(await panelGate(env, request))) return redirect("/login");
  return html(shell("پنل مدیریت DAMA", "panel-admin"));
});

const SEC = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method === "HEAD" ? "GET" : request.method;

    try {
      if (method !== "GET" && !sameOrigin(request)) {
        return fail("درخواست از مبدأ نامعتبر رد شد.", 403, "bad_origin");
      }

      const hit = r.match(method, url.pathname);
      if (hit) {
        const res = await hit.handler(env, request, hit.params);
        for (const [k, v] of Object.entries(SEC)) if (!res.headers.has(k)) res.headers.set(k, v);
        return res;
      }

      if (url.pathname.startsWith("/api/")) return fail("مسیر API پیدا نشد.", 404, "not_found");

      // همهٔ مسیرهای دیگر: فایل‌های استاتیک سایت
      return env.ASSETS.fetch(request);
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error("worker_error", e.stack || e.message);
      return fail(status >= 500 ? "خطای داخلی سامانه." : e.message, status, e.code || "internal", e.details);
    }
  },
};
