// Cloudflare Worker — سایت هیوانو + API + پنل مدیریت واقعی.
import { fail, html, redirect, sameOrigin } from "./lib/http.js";
import { createRouter } from "./lib/router.js";
import { findSession } from "./lib/auth.js";
import * as api from "./routes/api.js";
import * as hivaro from "./routes/hivaro.js";
import * as pilot from "./routes/hivaro-pilot.js";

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
r.post("/api/v1/auth/register", (env, req) => api.registerMember(env, req));
r.get("/api/v1/me/overview", (env, req) => api.myOverview(env, req));
r.get("/api/v1/me/consents", (env, req) => api.getConsents(env, req));
r.post("/api/v1/me/consents", (env, req) => api.setConsent(env, req));
r.get("/api/v1/me/guardian", (env, req) => api.listGuardianLinks(env, req));
r.post("/api/v1/me/guardian/invite", (env, req) => api.createGuardianLink(env, req));
r.post("/api/v1/me/guardian/accept", (env, req) => api.acceptGuardianLink(env, req));
r.del("/api/v1/me/guardian/:id", (env, req, p) => api.revokeGuardianLink(env, req, p));
r.get("/api/v1/me/guardian/:id/overview", (env, req, p) => api.guardianChildOverview(env, req, p));
r.get("/api/v1/me/guardian/:id/consents", (env, req, p) => api.guardianConsents(env, req, p));
r.get("/api/v1/me/experience", (env, req) => api.listExperience(env, req));
r.post("/api/v1/me/experience", (env, req) => api.addExperience(env, req));
r.del("/api/v1/me/experience/:id", (env, req, p) => api.deleteExperience(env, req, p));
r.get("/api/v1/me/suggestions", (env, req) => api.listSuggestions(env, req));
r.get("/api/v1/hivaro/missions", (env) => hivaro.listMissionsPublic(env));
r.get("/api/v1/hivaro/games", (env) => hivaro.listGamesPublic(env));
r.post("/api/v1/hivaro/feedback", (env, req) => hivaro.postGameFeedback(env, req));
r.get("/api/v1/me/hivaro", (env, req) => hivaro.myHivaro(env, req));
r.post("/api/v1/me/hivaro/start", (env, req) => hivaro.startRun(env, req));
r.post("/api/v1/me/hivaro/:id/events", (env, req, p) => hivaro.postEvents(env, req, p));
r.post("/api/v1/me/hivaro/:id/finish", (env, req, p) => hivaro.finishRun(env, req, p));
r.del("/api/v1/me/hivaro", (env, req) => hivaro.deleteMyHivaro(env, req));
r.get("/api/v1/admin/hivaro/missions", (env, req) => hivaro.adminListMissions(env, req));
r.post("/api/v1/admin/hivaro/missions", (env, req) => hivaro.adminSaveMission(env, req));
r.get("/api/v1/admin/hivaro/stats", (env, req) => hivaro.adminHivaroStats(env, req));
r.get("/api/v1/admin/hivaro/games", (env, req) => hivaro.adminListGames(env, req));
r.post("/api/v1/admin/hivaro/games", (env, req) => hivaro.adminSaveGame(env, req));
r.get("/api/v1/me/hivaro/criterion", (env, req) => pilot.myCriterion(env, req));
r.post("/api/v1/me/hivaro/criterion", (env, req) => pilot.submitCriterion(env, req));
r.get("/api/v1/admin/hivaro/pilot", (env, req) => pilot.pilotReport(env, req));
r.get("/api/v1/admin/hivaro/pilots", (env, req) => pilot.listPilots(env, req));
r.post("/api/v1/admin/hivaro/pilots", (env, req) => pilot.savePilot(env, req));
r.get("/api/v1/me/profile", (env, req) => api.myProfile(env, req));
r.patch("/api/v1/me", (env, req) => api.updateMyProfile(env, req));
r.post("/api/v1/registrations", (env, req) => api.registerPublic(env, req));
r.post("/api/v1/consent", (env, req) => api.recordConsent(env, req));
r.post("/api/v1/payments/callback", (env, req) => api.paymentCallback(env, req));
r.get("/api/v1/news", (env, req) => api.listNewsPublic(env, req));
r.get("/api/v1/news/:slug", (env, req, p) => api.getNewsPublic(env, req, p));
r.post("/api/v1/tickets", (env, req) => api.createTicketPublic(env, req));
r.get("/api/v1/certificates/verify/:code", (env, req, p) => api.verifyCertificate(env, req, p));

/* ---------- عمومی فاز ۳ و ۴ ---------- */
r.post("/api/v1/chat", (env, req) => api.chatAsk(env, req));
r.post("/api/v1/chat/:id/escalate", (env, req, p) => api.chatEscalate(env, req, p));
r.get("/api/v1/locales", (env) => api.publicLocales(env));
r.get("/api/v1/media", (env) => api.listMediaPublic(env));
r.get("/api/v1/media/file/:key", (env, req, p) => api.getMediaFile(env, req, p));
r.get("/api/v1/site", (env) => api.getSitePublic(env));
r.get("/api/v1/media/library/:id", (env, req, p) => api.getLibraryFile(env, p));
r.get("/api/v1/admin/site", (env, req) => api.getSiteAdmin(env, req));
r.post("/api/v1/admin/site", (env, req) => api.saveSiteDraft(env, req));
r.post("/api/v1/admin/site/publish", (env, req) => api.publishSite(env, req));
r.post("/api/v1/admin/site/discard", (env, req) => api.discardSiteDraft(env, req));
r.get("/api/v1/admin/site/sections", (env, req) => api.getSectionsAdmin(env, req));
r.post("/api/v1/admin/site/sections", (env, req) => api.saveSectionsDraft(env, req));
r.get("/api/v1/admin/site/draft", (env, req) => api.getSiteDraftPreview(env, req));
r.post("/api/v1/admin/library/crop", (env, req) => api.cropLibrary(env, req));
r.get("/api/v1/admin/library", (env, req) => api.listLibrary(env, req));
r.post("/api/v1/admin/library", (env, req) => api.uploadLibrary(env, req));
r.patch("/api/v1/admin/library/:id", (env, req, p) => api.updateLibrary(env, req, p));
r.del("/api/v1/admin/library/:id", (env, req, p) => api.deleteLibrary(env, req, p));
r.get("/api/v1/branding", (env) => api.getBrandingPublic(env));
r.get("/api/v1/i18n/:locale", (env, req, p) => api.publicStrings(env, req, p));
r.get("/api/v1/shop/products", (env, req) => api.listProductsPublic(env, req));
r.get("/api/v1/shop/products/:slug", (env, req, p) => api.getProductPublic(env, req, p));
r.post("/api/v1/shop/orders", (env, req) => api.createOrderPublic(env, req));
r.get("/api/v1/calls", (env, req) => api.listCallsPublic(env, req));
r.get("/api/v1/calls/:slug", (env, req, p) => api.getCallPublic(env, req, p));
r.post("/api/v1/calls/:slug/submissions", (env, req, p) => api.submitToCall(env, req, p));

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
r.get("/api/v1/settings/public", (env) => api.publicSettings(env));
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
/* ---------- مدیریتی فاز ۳ و ۴ ---------- */
r.get("/api/v1/admin/sequences", (env, req) => api.listSequences(env, req));
r.post("/api/v1/admin/sequences", (env, req) => api.saveSequence(env, req));
r.del("/api/v1/admin/sequences/:id", (env, req, p) => api.deleteSequence(env, req, p));
r.post("/api/v1/admin/sequences/:id/enroll", (env, req, p) => api.enrollInSequence(env, req, p));
r.post("/api/v1/admin/automation/run", (env, req) => api.runAutomation(env, req));
r.get("/api/v1/admin/automation/messages", (env, req) => api.listAutomationMessages(env, req));
r.get("/api/v1/loyalty", (env, req) => api.listLoyalty(env, req));
r.post("/api/v1/loyalty/award", (env, req) => api.awardLoyaltyPoints(env, req));
r.get("/api/v1/loyalty/:id", (env, req, p) => api.loyaltyContact(env, req, p));
r.get("/api/v1/admin/chat", (env, req) => api.listChatSessions(env, req));
r.get("/api/v1/admin/drafts", (env, req) => api.listDrafts(env, req));
r.post("/api/v1/admin/drafts", (env, req) => api.assistantDraft(env, req));
r.patch("/api/v1/admin/drafts/:id", (env, req, p) => api.reviewDraft(env, req, p));
r.get("/api/v1/admin/analysis", (env, req) => api.listAnalysis(env, req));
r.post("/api/v1/admin/analysis/run", (env, req) => api.runAnalysis(env, req));
r.get("/api/v1/admin/reports", (env, req) => api.listReports(env, req));
r.post("/api/v1/admin/reports", (env, req) => api.saveReport(env, req));
r.post("/api/v1/admin/reports/:id/run", (env, req, p) => api.runReport(env, req, p));
r.get("/api/v1/admin/forecast", (env, req) => api.forecastEvents(env, req));
r.get("/api/v1/admin/media", (env, req) => api.listMediaAdmin(env, req));
r.get("/api/v1/admin/media/slots", (env, req) => api.listMediaSlots(env, req));
r.post("/api/v1/admin/media", (env, req) => api.saveMedia(env, req));
r.del("/api/v1/admin/media/:key", (env, req, p) => api.deleteMedia(env, req, p));
r.post("/api/v1/admin/branding", (env, req) => api.saveBranding(env, req));
r.get("/api/v1/admin/brands", (env, req) => api.listBrands(env, req));
r.post("/api/v1/admin/brands", (env, req) => api.saveBrand(env, req));
r.get("/api/v1/admin/translations", (env, req) => api.listTranslations(env, req));
r.post("/api/v1/admin/translations", (env, req) => api.saveTranslation(env, req));
r.get("/api/v1/admin/products", (env, req) => api.listProducts(env, req));
r.post("/api/v1/admin/products", (env, req) => api.saveProduct(env, req));
r.get("/api/v1/admin/orders", (env, req) => api.listOrders(env, req));
r.patch("/api/v1/admin/orders/:id", (env, req, p) => api.updateOrder(env, req, p));
r.get("/api/v1/admin/calls", (env, req) => api.listCalls(env, req));
r.post("/api/v1/admin/calls", (env, req) => api.saveCall(env, req));
r.get("/api/v1/admin/submissions", (env, req) => api.listSubmissions(env, req));
r.post("/api/v1/admin/submissions/:id/score", (env, req, p) => api.scoreSubmission(env, req, p));
r.patch("/api/v1/admin/submissions/:id", (env, req, p) => api.setSubmissionStatus(env, req, p));
r.get("/api/v1/admin/orgs", (env, req) => api.listOrgs(env, req));
r.post("/api/v1/admin/orgs", (env, req) => api.saveOrg(env, req));
r.get("/api/v1/admin/orgs/dashboard", (env, req) => api.orgDashboard(env, req));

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
<script src="/panel/app-modules.js" defer></script>
<script src="/panel/app-cms.js" defer></script>
</body></html>`;
}

async function panelGate(env, request) {
  const session = await findSession(env, request);
  if (!session) return null;
  // اعضای عادی به پنل مدیریت راه ندارند؛ فقط نقش‌های کارکنان.
  if (session.user.role === "member") return null;
  return session;
}

r.get("/login", async (env, request) => {
  const s = await findSession(env, request);
  if (s) return redirect(s.user.role === "member" ? "/account/" : "/panel/");
  return html(shell("ورود به پنل مدیریت | HIVANU", "panel-login"));
});

r.get("/setup", async (env) => {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'super_admin'").first();
  if ((row?.n || 0) > 0) return redirect("/login");
  return html(shell("راه‌اندازی اولیه | HIVANU", "panel-login"));
});

r.get("/join", async () => html(shell("ثبت‌نام برنامه | هیوانو", "panel-login", "/panel/join.js")));

r.get("/account/", async () => html(shell("حساب کاربری | هیوانو", "panel-login", "/panel/account.js")));
r.get("/account", async () => redirect("/account/"));

r.get("/panel", async (env, request) => {
  if (!(await panelGate(env, request))) return redirect("/login");
  return html(shell("پنل مدیریت هیوانو", "panel-admin"));
});

r.get("/panel/", async (env, request) => {
  if (!(await panelGate(env, request))) return redirect("/login");
  return html(shell("پنل مدیریت هیوانو", "panel-admin"));
});

const SEC = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
};

export default {
  /** Cron Trigger: توالی پیام‌های سررسیده و گزارش‌های دوره‌ای. */
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      api.scheduledTick(env).catch((e) => console.error("scheduled_error", e.stack || e.message))
    );
  },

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
