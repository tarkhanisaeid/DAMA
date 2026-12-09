/* DAMA — موتور تنظیمات مدیر کل
   شش تصمیم زیرساختی در یک فروشگاه واحد نگه‌داری می‌شوند و روی صفحات سایت اعمال می‌شوند:
   CMS، مسیرهای حقوقی، دامنه و سرور، بانک مهر، پیامک و ایمیل، هویت حقوقی.
   نسخهٔ نمایشی: localStorage. نسخهٔ عملیاتی: همین ساختار روی API و پایگاه داده.
   هیچ رمز، کلید یا توکنی در این فروشگاه ذخیره نمی‌شود. */
(function (g) {
  "use strict";

  var KEY = "dama-admin-settings-v1";

  var DEFAULTS = {
    cms: { model: "", owner: "", decided_at: "", notes: "" },
    legal: {
      paths: {
        dama_privacy: "/legal/privacy.html",
        dama_terms: "/legal/terms.html",
        up_privacy: "/up/legal/privacy.html",
        up_terms: "/up/legal/terms.html",
        up_refund: "/up/legal/refund.html",
        up_faq: ""
      },
      redirects: {
        dama_privacy: "", dama_terms: "",
        up_privacy: "", up_terms: "", up_refund: "", up_faq: ""
      }
    },
    infra: {
      dama_domain: "damagroup.ir", up_domain: "up.damagroup.ir",
      host_provider: "", server_host: "", ssh_user: "", tls: "", env: ""
    },
    payment: {
      provider: "bank-mehr", merchant_id: "", docs_url: "", sandbox_url: "",
      callback_url: "", acquiring_status: "", refund_days: ""
    },
    messaging: {
      sms_provider: "", sms_sender: "", email_provider: "", email_from: "",
      templates_ready: ""
    },
    entity: {
      legal_name: "", reg_number: "", national_id: "", address: "",
      email: "info@atlaseco.io", phone: "۰۲۱ ۸۸۷۰۸۲۰۱", website: "https://damastudio.ir"
    },
    audit: []
  };

  var LEGAL_LABELS = {
    dama_privacy: "سیاست حریم خصوصی داما",
    dama_terms: "قوانین و شرایط استفاده داما",
    up_privacy: "سیاست حریم خصوصی داماپ",
    up_terms: "قوانین و شرایط استفاده داماپ",
    up_refund: "لغو ثبت‌نام و بازگشت وجه داماپ",
    up_faq: "پرسش‌های متداول داماپ"
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function fa(n) {
    if (n === null || n === undefined || n === "") return "—";
    return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; });
  }

  function isPlain(o) { return o && typeof o === "object" && !Array.isArray(o); }

  function deepMerge(base, saved) {
    var out = clone(base);
    if (!isPlain(saved)) return out;
    Object.keys(saved).forEach(function (k) {
      if (k === "audit") {
        if (Array.isArray(saved.audit)) out.audit = saved.audit.slice(-200);
      } else if (isPlain(out[k]) && isPlain(saved[k])) {
        out[k] = deepMerge(out[k], saved[k]);
      } else if (saved[k] !== undefined) {
        out[k] = saved[k];
      }
    });
    return out;
  }

  function merge(base, saved) { return deepMerge(base, saved); }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      return merge(DEFAULTS, raw ? JSON.parse(raw) : null);
    } catch (e) { return clone(DEFAULTS); }
  }

  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    current = clone(DEFAULTS);
    save(current);
    return current;
  }

  function nowIso() { return new Date().toISOString(); }

  function log(state, action, target, before, after) {
    state.audit.push({
      at: nowIso(), action: action, target: target,
      before: before === undefined ? null : before,
      after: after === undefined ? null : after
    });
    if (state.audit.length > 200) state.audit = state.audit.slice(-200);
  }

  /* ---------- اعتبارسنجی ---------- */
  var RX = {
    path: /^\/(?!\/)[A-Za-z0-9_؀-ۿ\-./]{1,140}$/,
    domain: /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    url: /^https?:\/\/[^\s]+$/i,
    phone: /^[0-9۰-۹+()\-\s]{7,20}$/
  };

  function isPath(v) { return RX.path.test(String(v || "").trim()); }
  function isDomain(v) { return RX.domain.test(String(v || "").trim()); }
  function isEmail(v) { return RX.email.test(String(v || "").trim()); }
  function isUrl(v) { return RX.url.test(String(v || "").trim()); }
  function isPhone(v) { return RX.phone.test(String(v || "").trim()); }

  var SITE_KEYS = {
    dama: ["dama_privacy", "dama_terms"],
    up: ["up_privacy", "up_terms", "up_refund", "up_faq"]
  };

  /* یکتایی مسیر فقط درون هر دامنه بررسی می‌شود؛ /privacy-policy روی دو دامنه مجاز است. */
  function pathConflicts(paths, keys) {
    var seen = {}, out = [];
    (keys || Object.keys(paths)).forEach(function (k) {
      var p = String(paths[k] || "").trim().replace(/\/+$/, "") || "/";
      if (!p || p === "/") return;
      if (seen[p]) out.push([k, seen[p], p]);
      else seen[p] = k;
    });
    return out;
  }

  /* ---------- آمادگی ---------- */
  function readiness(s) {
    var items = [];

    var cmsMissing = [];
    if (!s.cms.model) cmsMissing.push("انتخاب مدل CMS");
    if (!s.cms.owner) cmsMissing.push("مسئول تصمیم");
    if (!s.cms.decided_at) cmsMissing.push("تاریخ تصمیم");
    items.push({ key: "cms", title: "تصمیم CMS", missing: cmsMissing });

    var legalMissing = [];
    Object.keys(LEGAL_LABELS).forEach(function (k) {
      var p = s.legal.paths[k];
      if (!p) { if (k !== "up_faq") legalMissing.push("مسیر " + LEGAL_LABELS[k]); return; }
      if (!isPath(p)) legalMissing.push("مسیر نامعتبر: " + LEGAL_LABELS[k]);
    });
    Object.keys(SITE_KEYS).forEach(function (site) {
      pathConflicts(s.legal.paths, SITE_KEYS[site]).forEach(function (c) {
        legalMissing.push("مسیر تکراری: " + LEGAL_LABELS[c[0]] + " و " + LEGAL_LABELS[c[1]]);
      });
    });
    Object.keys(s.legal.paths).forEach(function (k) {
      var r = s.legal.redirects[k];
      if (r && !isPath(r)) legalMissing.push("مسیر ریدایرکت نامعتبر: " + LEGAL_LABELS[k]);
      if (r && r === s.legal.paths[k]) legalMissing.push("ریدایرکت به همان مسیر: " + LEGAL_LABELS[k]);
    });
    items.push({ key: "legal", title: "مسیر صفحات حقوقی", missing: legalMissing });

    var infraMissing = [];
    if (!isDomain(s.infra.dama_domain)) infraMissing.push("دامنهٔ اصلی");
    if (!isDomain(s.infra.up_domain)) infraMissing.push("دامنهٔ داماپ");
    if (!s.infra.host_provider) infraMissing.push("ارائه‌دهندهٔ هاست");
    if (!s.infra.server_host) infraMissing.push("میزبان سرور");
    if (s.infra.tls !== "managed") infraMissing.push("گواهی TLS مدیریت‌شده");
    if (!s.infra.env) infraMissing.push("محیط (staging/production)");
    items.push({ key: "infra", title: "دامنه و سرور", missing: infraMissing });

    var payMissing = [];
    if (!s.payment.merchant_id) payMissing.push("شناسهٔ پذیرنده");
    if (!isUrl(s.payment.docs_url)) payMissing.push("مستندات پذیرندگی");
    if (!isUrl(s.payment.sandbox_url)) payMissing.push("sandbox");
    if (!isUrl(s.payment.callback_url)) payMissing.push("نشانی callback");
    if (s.payment.acquiring_status !== "approved") payMissing.push("تأیید پذیرندگی بانک مهر");
    items.push({ key: "payment", title: "بانک مهر", missing: payMissing });

    var msgMissing = [];
    if (!s.messaging.sms_provider) msgMissing.push("ارائه‌دهندهٔ پیامک");
    if (!s.messaging.sms_sender) msgMissing.push("شمارهٔ فرستندهٔ پیامک");
    if (!s.messaging.email_provider) msgMissing.push("ارائه‌دهندهٔ ایمیل");
    if (!isEmail(s.messaging.email_from)) msgMissing.push("ایمیل فرستنده");
    if (!s.messaging.templates_ready) msgMissing.push("تأیید قالب پیام‌ها");
    items.push({ key: "messaging", title: "پیامک و ایمیل", missing: msgMissing });

    var entMissing = [];
    if (!s.entity.legal_name) entMissing.push("نام کامل شخصیت حقوقی");
    if (!s.entity.reg_number) entMissing.push("شمارهٔ ثبت");
    if (!s.entity.address) entMissing.push("نشانی قانونی");
    if (!isEmail(s.entity.email)) entMissing.push("ایمیل رسمی");
    items.push({ key: "entity", title: "هویت حقوقی", missing: entMissing });

    var done = items.filter(function (i) { return !i.missing.length; }).length;
    return {
      items: items, done: done, total: items.length,
      percent: Math.round(done / items.length * 100),
      ready: done === items.length
    };
  }

  /* ---------- اعمال روی صفحه ---------- */
  function resolve(path) {
    var root = (document.body && document.body.getAttribute("data-prefix")) || "";
    var p = String(path || "").trim();
    if (!p) return "";
    if (/^https?:\/\//i.test(p)) return p;
    return root + p.replace(/^\/+/, "");
  }

  function apply(state) {
    state = state || load();
    var links = document.querySelectorAll("[data-legal-link]");
    Array.prototype.forEach.call(links, function (a) {
      var key = a.getAttribute("data-legal-link");
      var p = state.legal.paths[key];
      var optional = a.hasAttribute("data-legal-optional");
      if (p && isPath(p)) {
        a.setAttribute("href", resolve(p));
        if (optional) a.hidden = false;
      } else if (optional) {
        a.hidden = true;
      }
    });

    var texts = document.querySelectorAll("[data-setting-text]");
    Array.prototype.forEach.call(texts, function (n) {
      var key = n.getAttribute("data-setting-text") || "";
      var parts = key.split(".");
      var v = state;
      parts.forEach(function (p) { v = v && v[p] !== undefined ? v[p] : undefined; });
      var original = n.getAttribute("data-original") || n.textContent;
      if (!n.hasAttribute("data-original")) n.setAttribute("data-original", original);
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        n.textContent = String(v);
        n.classList.add("is-set");
      } else {
        n.textContent = original;
        n.classList.remove("is-set");
      }
    });
  }

  var current = load();

  g.DAMA_SETTINGS = {
    KEY: KEY, DEFAULTS: DEFAULTS, LEGAL_LABELS: LEGAL_LABELS,
    load: load, save: save, reset: reset, log: log, clone: clone, merge: merge,
    fa: fa, esc: function (t) {
      return String(t === null || t === undefined ? "" : t)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    },
    isPath: isPath, isDomain: isDomain, isEmail: isEmail, isUrl: isUrl, isPhone: isPhone,
    pathConflicts: pathConflicts, SITE_KEYS: SITE_KEYS, readiness: readiness, apply: apply, resolve: resolve,
    get: function () { return current; },
    set: function (s) { current = s; },
    reload: function () { current = load(); return current; }
  };

  /* نسخهٔ عملیاتی: تنظیمات ذخیره‌شده در پایگاه داده بر تنظیمات محلی مقدم است. */
  function hydrate() {
    var base = (document.body && document.body.getAttribute("data-prefix")) || "";
    fetch(base + "api/v1/settings/public", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.data) return;
        var live = merge(current, {
          legal: { paths: j.data.legal.paths, redirects: j.data.legal.redirects },
          entity: j.data.entity,
          infra: j.data.infra,
          messaging: j.data.messaging,
        });
        current = live;
        apply(live);
        document.documentElement.setAttribute("data-settings-source", "server");
      })
      .catch(function () { /* نسخهٔ استاتیک: همان تنظیمات محلی */ });
  }

  document.addEventListener("DOMContentLoaded", function () {
    apply(current);
    hydrate();
  });
})(window);
