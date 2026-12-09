/* پنل مدیریت هیوانو — کلاینت بدون وابستگی */
(function () {
  "use strict";

  var root = document.getElementById("main");
  var state = { me: null, csrf: "", perms: {}, tab: "dashboard", data: {}, roles: [] };
  var FA = function (n) {
    return String(n === null || n === undefined ? "—" : n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; });
  };
  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function can(res, act) { return (state.perms[res] || []).indexOf(act) >= 0; }
  function toast(msg, ok) {
    var t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
    t.className = "toast " + (ok === false ? "toast--bad" : "toast--ok");
    t.textContent = msg; t.hidden = false;
    clearTimeout(t._h); t._h = setTimeout(function () { t.hidden = true; }, 2600);
  }
  async function api(path, opts) {
    opts = opts || {};
    var headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    if (opts.method && opts.method !== "GET") headers["X-CSRF"] = state.csrf;
    var res = await fetch(path, { method: opts.method || "GET", headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: "same-origin" });
    var j = null;
    try { j = await res.json(); } catch (e) {}
    if (!res.ok) {
      var msg = (j && j.error && j.error.message) || "خطا در ارتباط با سرور";
      if (j && j.error && j.error.details) msg += " (" + j.error.details.map(function (d) { return d[1]; }).join("؛ ") + ")";
      var err = new Error(msg); err.status = res.status; throw err;
    }
    var data = j.data;
    // meta پاسخ (نقش‌ها، کانال‌ها، وضعیت‌ها) را روی داده نگه می‌داریم تا فهرست‌ها خالی نشوند.
    if (j.meta && data && typeof data === "object") {
      if (Array.isArray(data)) {
        Object.keys(j.meta).forEach(function (k) { if (!(k in data)) data[k] = j.meta[k]; });
      } else {
        data.meta = j.meta;
      }
    }
    return data;
  }

  var TABS = [
    { key: "dashboard", title: "داشبورد", res: "report", act: "read" },
    { key: "users", title: "کاربران و نقش‌ها", res: "user", act: "list" },
    { key: "events", title: "رویدادها", res: "event", act: "read" },
    { key: "registrations", title: "ثبت‌نام‌ها", res: "registration", act: "read" },
    { key: "news", title: "اخبار", res: "news", act: "read" },
    { key: "crm", title: "مخاطبان و CRM", res: "crm", act: "read" },
    { key: "campaigns", title: "کمپین‌ها", res: "campaign", act: "read" },
    { key: "tickets", title: "تیکت‌های پشتیبانی", res: "ticket", act: "read" },
    { key: "certificates", title: "گواهی‌ها", res: "certificate", act: "read" },
    { key: "automation", title: "اتوماسیون پیام", res: "automation", act: "read" },
    { key: "loyalty", title: "باشگاه مشتریان", res: "loyalty", act: "read" },
    { key: "assistant", title: "دستیار محتوا", res: "assistant", act: "read" },
    { key: "analysis", title: "تحلیل بازخورد", res: "analysis", act: "read" },
    { key: "reports", title: "گزارش‌های زمان‌بندی‌شده", res: "report", act: "read" },
    { key: "shop", title: "فروشگاه و سفارش‌ها", res: "shop", act: "read" },
    { key: "calls", title: "فراخوان و داوری", res: "call", act: "read" },
    { key: "orgs", title: "نمایندگان سازمان", res: "org", act: "read" },
    { key: "media", title: "رسانه و صفحه‌ها", res: "media", act: "read" },
    { key: "branding", title: "رنگ زیست‌بوم‌ها", res: "brand", act: "read" },
    { key: "brands", title: "برندها و زبان", res: "brand", act: "read" },
    { key: "settings", title: "تنظیمات مدیر کل", res: "settings", act: "read" },
    { key: "faq", title: "پرسش‌های متداول", res: "faq", act: "read" },
    { key: "legal", title: "اسناد حقوقی", res: "legal", act: "read" },
    { key: "audit", title: "لاگ تغییرات", res: "audit", act: "read" }
  ];

  /* ---------------- ورود / راه‌اندازی ---------------- */
  function loginView(setup) {
    root.innerHTML =
      '<div class="panel-card">' +
      '<div class="panel-brand"><img src="/assets/brand/hivanu/logo-horizontal.png" alt="HIVANU" height="38"></div>' +
      "<h1>" + (setup ? "راه‌اندازی اولیه" : "ورود به هیوانو") + "</h1>" +
      '<p class="muted small">' + (setup ? "اولین مدیر کل سامانه را بسازید. این فرم فقط یک بار کار می‌کند." : "با رمز یا کد پیامکی وارد شوید.") + "</p>" +
      (setup ? "" :
        '<div class="login-modes"><button type="button" data-mode="pw" aria-pressed="true">رمز</button>' +
        '<button type="button" data-mode="otp" aria-pressed="false">کد پیامکی</button></div>') +
      '<form id="auth-form" class="panel-form" data-mode="pw">' +
      (setup ? '<label>نام<input name="name" required autocomplete="name"></label>' : "") +
      '<label>شمارهٔ موبایل<input name="phone" required inputmode="numeric" placeholder="09xxxxxxxxx" dir="ltr"></label>' +
      '<label data-row="pw">رمز عبور<input name="password" type="password" autocomplete="' + (setup ? "new-password" : "current-password") + '"></label>' +
      (setup ? '<label>توکن راه‌اندازی (SETUP_TOKEN)<input name="token" type="password" required dir="ltr"></label>' : "") +
      (setup ? "" :
        '<div data-row="otp" hidden><label>کد پیامکی<input name="code" inputmode="numeric" dir="ltr" autocomplete="one-time-code"></label>' +
        '<button class="btn btn--ghost btn--sm" type="button" id="otp-send">ارسال کد</button><span class="small muted" id="otp-state"></span></div>') +
      '<button class="btn btn--primary btn--block" type="submit">' + (setup ? "ساخت مدیر" : "ورود") + "</button>" +
      '<p class="error" data-auth-error role="alert"></p>' +
      "</form></div>";

    var form = document.getElementById("auth-form");
    var mode = "pw";
    if (!setup) {
      root.querySelector(".login-modes").addEventListener("click", function (e) {
        var b = e.target.closest("button[data-mode]"); if (!b) return;
        mode = b.getAttribute("data-mode");
        Array.prototype.forEach.call(root.querySelectorAll(".login-modes button"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        form.setAttribute("data-mode", mode);
        form.querySelector('[data-row="pw"]').hidden = mode !== "pw";
        form.querySelector('[data-row="otp"]').hidden = mode !== "otp";
        form.querySelector("[type=submit]").textContent = mode === "pw" ? "ورود" : "تأیید کد";
      });
      document.getElementById("otp-send").addEventListener("click", async function () {
        var st = document.getElementById("otp-state");
        st.textContent = "در حال ارسال…";
        try {
          await api("/api/v1/auth/otp/request", { method: "POST", body: { phone: form.phone.value } });
          st.textContent = "کد ارسال شد (۲ دقیقه اعتبار).";
        } catch (ex) { st.textContent = ex.message; }
      });
    }
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var err = root.querySelector("[data-auth-error]");
      err.textContent = "";
      try {
        if (setup) {
          await api("/api/v1/setup", { method: "POST", body: { phone: form.phone.value, password: form.password.value, name: form.name.value, token: form.token.value } });
          await api("/api/v1/auth/login", { method: "POST", body: { phone: form.phone.value, password: form.password.value } });
        } else if (mode === "pw") {
          await api("/api/v1/auth/login", { method: "POST", body: { phone: form.phone.value, password: form.password.value } });
        } else {
          await api("/api/v1/auth/otp/verify", { method: "POST", body: { phone: form.phone.value, code: form.code.value } });
        }
        location.href = "/panel/";
      } catch (ex) { err.textContent = ex.message; }
    });
  }

  /* ---------------- پوسته ---------------- */
  function shell() {
    var tabs = TABS.filter(function (t) { return can(t.res, t.act); });
    root.innerHTML =
      '<header class="panel-top"><div class="container panel-top__in">' +
      '<a class="brand" href="/"><img src="/assets/brand/hivanu/logo-horizontal.png" alt="HIVANU" height="34"></a>' +
      '<strong class="panel-top__title">پنل مدیریت</strong>' +
      '<div class="panel-top__actions"><span class="small muted">' + esc(state.me.name) + " · " + esc(state.me.role_fa) + "</span>" +
      '<a class="btn btn--ghost btn--sm" href="/">سایت</a>' +
      '<button class="btn btn--ghost btn--sm" id="logout">خروج</button></div></div></header>' +
      '<div class="container panel-layout"><aside class="panel-side"><nav id="tabs">' +
      tabs.map(function (t) { return '<button type="button" data-tab="' + t.key + '">' + t.title + "</button>"; }).join("") +
      "</nav></aside><section class='panel-body' id='panel-body'></section></div>";
    document.getElementById("logout").addEventListener("click", async function () {
      try { await api("/api/v1/auth/logout", { method: "POST", body: {} }); } catch (e) {}
      location.href = "/login";
    });
    document.getElementById("tabs").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-tab]"); if (!b) return;
      state.tab = b.getAttribute("data-tab"); render();
    });
  }

  function setTab() {
    Array.prototype.forEach.call(document.querySelectorAll("#tabs button"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-tab") === state.tab));
    });
  }

  /* ---------------- داشبورد ---------------- */
  async function dashboard() {
    var s = await api("/api/v1/stats");
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">نمای کلی</span><h2>داشبورد مدیریت</h2></div></div>' +
      '<div class="kpis">' +
      kpi("کاربران فعال", FA(s.users)) + kpi("رویدادها", FA(s.events)) + kpi("ثبت‌نام‌ها", FA(s.registrations)) +
      kpi("درآمد تأییدشده (ریال)", FA(s.revenue)) +
      kpi("اخبار منتشرشده", FA(s.news)) + kpi("مخاطبان CRM", FA(s.contacts)) +
      kpi("فرصت‌های باز", FA(s.leads)) + kpi("تیکت‌های باز", FA(s.tickets)) +
      kpi("گواهی‌های معتبر", FA(s.certificates)) +
      kpi("در توالی پیام", FA(s.automation)) + kpi("گفتگوهای باز", FA(s.chats)) +
      kpi("سفارش‌های در انتظار", FA(s.orders)) + kpi("آثار فراخوان", FA(s.submissions)) + "</div>";
  }
  function kpi(k, v) { return '<div class="kpi"><span class="kpi__k">' + k + '</span><strong class="kpi__v">' + v + "</strong></div>"; }

  /* ---------------- کاربران ---------------- */
  async function users() {
    var r = await api("/api/v1/users");
    state.roles = r.roles || [];
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">دسترسی</span><h2>کاربران و نقش‌ها</h2></div></div>' +
      (can("user", "create") ?
        '<form class="panel-card" id="user-form"><h3>کاربر جدید</h3><div class="form-grid">' +
        '<label>نام<input name="name" required></label>' +
        '<label>موبایل<input name="phone" required dir="ltr" placeholder="09xxxxxxxxx"></label>' +
        '<label>ایمیل<input name="email" type="email" dir="ltr"></label>' +
        '<label>نقش<select name="role">' + state.roles.map(function (x) { return '<option value="' + x.key + '">' + esc(x.fa) + "</option>"; }).join("") + "</select></label>" +
        '<label>رمز (حداقل ۱۰ نویسه)<input name="password" type="password" required></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ساخت کاربر</button></div></div>' +
        '<p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>نام</th><th>موبایل</th><th>نقش</th><th>وضعیت</th><th>آخرین ورود</th><th>اقدام</th></tr></thead><tbody>' +
      r.map(function (u) { return userRow(u); }).join("") + "</tbody></table></div>";

    var f = document.getElementById("user-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/users", { method: "POST", body: { name: f.name.value, phone: f.phone.value, email: f.email.value, role: f.role.value, password: f.password.value } });
        toast("کاربر ساخته شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });

    box.querySelector("tbody").addEventListener("change", async function (e) {
      var sel = e.target.closest("select[data-role]"); if (!sel) return;
      try { await api("/api/v1/users/" + sel.getAttribute("data-role"), { method: "PATCH", body: { role: sel.value } }); toast("نقش به‌روز شد"); }
      catch (ex) { toast(ex.message, false); render(); }
    });
    box.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-act]"); if (!b) return;
      var id = b.getAttribute("data-id"), act = b.getAttribute("data-act");
      try {
        if (act === "disable") { if (!confirm("این کاربر غیرفعال شود؟")) return; await api("/api/v1/users/" + id, { method: "DELETE" }); toast("کاربر غیرفعال شد"); }
        if (act === "enable") { await api("/api/v1/users/" + id, { method: "PATCH", body: { status: "active" } }); toast("کاربر فعال شد"); }
        if (act === "pw") { var p = prompt("رمز جدید (حداقل ۱۰ نویسه):"); if (!p) return; await api("/api/v1/users/" + id, { method: "PATCH", body: { password: p } }); toast("رمز تغییر کرد"); }
        render();
      } catch (ex) { toast(ex.message, false); }
    });
  }
  function userRow(u) {
    var roleSel = can("user", "update")
      ? '<select data-role="' + u.id + '">' + state.roles.map(function (x) { return '<option value="' + x.key + '"' + (x.key === u.role ? " selected" : "") + ">" + esc(x.fa) + "</option>"; }).join("") + "</select>"
      : esc(u.role_fa);
    var acts = can("user", "update")
      ? '<button class="btn btn--ghost btn--sm" data-act="pw" data-id="' + u.id + '">رمز</button>' +
        (u.status === "active" ? '<button class="btn btn--ghost btn--sm" data-act="disable" data-id="' + u.id + '">غیرفعال</button>' : '<button class="btn btn--ghost btn--sm" data-act="enable" data-id="' + u.id + '">فعال</button>')
      : "—";
    return "<tr><td>" + esc(u.name) + "</td><td class='ltr'>" + esc(u.phone) + "</td><td>" + roleSel + "</td><td>" +
      (u.status === "active" ? '<span class="tag tag--ok">فعال</span>' : '<span class="tag tag--warn">غیرفعال</span>') +
      "</td><td class='small muted'>" + esc(u.last_login_at ? u.last_login_at.slice(0, 16).replace("T", " ") : "—") + "</td><td>" + acts + "</td></tr>";
  }

  /* ---------------- رویدادها ---------------- */
  async function events() {
    var r = await api("/api/v1/admin/events");
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">هیواموز</span><h2>رویدادها</h2></div></div>' +
      (can("event", "write") ?
        '<form class="panel-card" id="event-form"><h3>رویداد جدید</h3><div class="form-grid">' +
        '<label>کد (لاتین)<input name="slug" required dir="ltr" placeholder="ai-workshop-2"></label>' +
        '<label>عنوان<input name="title" required></label>' +
        '<label>نوع<input name="kind" value="ورکشاپ"></label>' +
        '<label>ظرفیت<input name="capacity" type="number" min="0" value="30"></label>' +
        '<label>هزینه (ریال)<input name="price" type="number" min="0" value="0"></label>' +
        '<label>تاریخ<input name="starts_at" placeholder="۱۴۰۴-۱۰-۰۵"></label>' +
        '<label>محل<input name="place"></label>' +
        '<label>خلاصه<input name="summary"></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ثبت رویداد</button></div></div>' +
        '<p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>عنوان</th><th>کد</th><th>ظرفیت</th><th>ثبت‌نام</th><th>هزینه</th><th>وضعیت</th></tr></thead><tbody>' +
      r.map(function (e) {
        return "<tr><td>" + esc(e.title) + "</td><td class='ltr small'>" + esc(e.slug) + "</td><td class='num'>" + FA(e.capacity) +
          "</td><td class='num'>" + FA(e.registered) + "</td><td class='num'>" + FA(e.price) + "</td><td>" + statusTag(e.status) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
    var f = document.getElementById("event-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/admin/events", { method: "POST", body: {
          slug: f.slug.value, title: f.title.value, kind: f.kind.value, capacity: Number(f.capacity.value),
          price: Number(f.price.value), starts_at: f.starts_at.value, place: f.place.value, summary: f.summary.value } });
        toast("رویداد ثبت شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
  }
  function statusTag(s) {
    var m = { open: ["ok", "ثبت‌نام باز"], soon: ["info", "به‌زودی"], full: ["warn", "تکمیل ظرفیت"], closed: ["warn", "بسته"] }[s] || ["", s];
    return '<span class="tag tag--' + m[0] + '">' + m[1] + "</span>";
  }

  /* ---------------- ثبت‌نام‌ها ---------------- */
  async function registrations() {
    var r = await api("/api/v1/registrations");
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">هیواموز</span><h2>ثبت‌نام‌ها</h2></div></div>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>کد</th><th>رویداد</th><th>نام</th><th>موبایل</th><th>مبلغ</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>' +
      (r.length ? r.map(function (x) {
        var sel = can("registration", "write")
          ? '<select data-reg="' + x.id + '">' + [["pending", "در انتظار"], ["confirmed", "قطعی"], ["waitlist", "فهرست انتظار"], ["cancelled", "لغو"]].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === x.status ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>"
          : esc(x.status);
        return "<tr><td class='ltr small'>" + esc(x.code) + "</td><td>" + esc(x.event) + "</td><td>" + esc(x.name) +
          "</td><td class='ltr'>" + esc(x.phone) + "</td><td class='num'>" + FA(x.amount) + "</td><td>" + sel + "</td><td>" +
          (can("payment", "read") ? '<button class="btn btn--ghost btn--sm" data-pay="' + x.id + '">لینک پرداخت</button>' : "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="7" class="muted">هنوز ثبت‌نامی وجود ندارد.</td></tr>') +
      "</tbody></table></div>";
    box.querySelector("tbody").addEventListener("change", async function (e) {
      var s = e.target.closest("select[data-reg]"); if (!s) return;
      try { await api("/api/v1/registrations/" + s.getAttribute("data-reg"), { method: "PATCH", body: { status: s.value } }); toast("وضعیت به‌روز شد"); }
      catch (ex) { toast(ex.message, false); }
    });
    box.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-pay]"); if (!b) return;
      try {
        var key = "idem-" + b.getAttribute("data-pay") + "-" + Date.now();
        var r2 = await api("/api/v1/registrations/" + b.getAttribute("data-pay") + "/pay", { method: "POST", headers: { "Idempotency-Key": key }, body: {} });
        prompt("شناسهٔ پرداخت:", r2.payment_id);
      } catch (ex) { toast(ex.message, false); }
    });
  }

  /* ---------------- تنظیمات ---------------- */
  var FIELDS = {
    cms: [["model", "مدل CMS", "select", ["directus", "custom", "hybrid"]], ["owner", "مسئول تصمیم", "text"], ["decided_at", "تاریخ تصمیم", "text"], ["notes", "یادداشت", "textarea"]],
    infra: [["dama_domain", "دامنهٔ اصلی", "text"], ["up_domain", "دامنهٔ هیواموز", "text"], ["host_provider", "ارائه‌دهندهٔ هاست", "select", ["self", "domestic", "foreign", "undecided"]], ["server_host", "میزبان سرور", "text"], ["ssh_user", "کاربر SSH", "text"], ["tls", "گواهی TLS", "select", ["managed", "self-signed", "pending", "none"]], ["env", "محیط", "select", ["staging", "production"]]],
    payment: [["provider", "درگاه", "select", ["bank-mehr", "other"]], ["merchant_id", "شناسهٔ پذیرنده", "text"], ["docs_url", "مستندات", "text"], ["sandbox_url", "sandbox", "text"], ["callback_url", "نشانی callback", "text"], ["acquiring_status", "وضعیت پذیرندگی", "select", ["pending", "approved", "rejected"]], ["refund_days", "مهلت بازگشت (روز)", "number"]],
    messaging: [["sms_provider", "ارائه‌دهندهٔ پیامک", "text"], ["sms_sender", "شمارهٔ فرستنده", "text"], ["email_provider", "ارائه‌دهندهٔ ایمیل", "text"], ["email_from", "ایمیل فرستنده", "text"], ["templates_ready", "قالب پیام‌ها", "select", ["yes", "no"]], ["notes", "یادداشت", "textarea"]],
    entity: [["legal_name", "نام کامل و ثبت‌شده", "text", "full"], ["reg_number", "شمارهٔ ثبت", "text"], ["national_id", "شناسهٔ ملی", "text"], ["address", "نشانی قانونی", "textarea", "full"], ["email", "ایمیل رسمی", "text"], ["phone", "تلفن", "text"], ["website", "وب‌سایت", "text"]]
  };
  var LEGAL_KEYS = [["dama_privacy", "حریم خصوصی"], ["dama_terms", "قوانین استفاده"], ["up_privacy", "حریم خصوصی برنامه‌ها"], ["up_terms", "قوانین برنامه‌ها"], ["up_refund", "لغو و بازگشت وجه"], ["up_faq", "پرسش‌های متداول"]];
  var SECTION_FA = { cms: "تصمیم CMS", infra: "دامنه و سرور", payment: "بانک مهر", messaging: "پیامک و ایمیل", entity: "هویت حقوقی", legal: "مسیرهای حقوقی" };

  async function settings() {
    var data = await api("/api/v1/settings");
    state.data = data;
    var box = document.getElementById("panel-body");
    var secs = ["cms", "legal", "infra", "payment", "messaging", "entity"];
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">مدیر کل</span><h2>تنظیمات</h2></div></div>' +
      '<p class="small muted">هر بخش را که ذخیره کنید، بلافاصله روی سایت منتشر می‌شود؛ نیازی به مرحلهٔ جداگانه نیست. تغییرات در پایگاه داده ذخیره و در بازدید بعدی صفحات اعمال می‌شوند.</p>' +
      secs.map(function (k) {
        var v = data[k] || {};
        if (k === "legal") return legalForm(v);
        return '<form class="panel-card" data-section="' + k + '"><h3>' + SECTION_FA[k] + "</h3><div class='form-grid'>" +
          FIELDS[k].map(function (f) { return field(f, v[f[0]]); }).join("") +
          '</div><div class="panel-actions"><button class="btn btn--primary btn--sm" type="submit">ذخیره</button><span class="error" data-err></span></div></form>';
      }).join("");

    box.addEventListener("submit", async function (e) {
      var f = e.target.closest("form[data-section]"); if (!f) return;
      e.preventDefault();
      var k = f.getAttribute("data-section"), val = {};
      Array.prototype.forEach.call(f.querySelectorAll("[data-field]"), function (i) {
        var name = i.getAttribute("data-field");
        if (k === "legal") {
          val.paths = val.paths || {}; val.redirects = val.redirects || {};
          if (name.indexOf("paths.") === 0) val.paths[name.slice(6)] = i.value;
          if (name.indexOf("redirects.") === 0) val.redirects[name.slice(10)] = i.value;
        } else val[name] = i.value;
      });
      try {
        await api("/api/v1/settings", { method: "PUT", body: { section: k, value: val } });
        toast("ذخیره شد و روی سایت منتشر شد");
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; toast(ex.message, false); }
    });
  }
  function field(f, value) {
    var name = f[0], label = f[1], type = f[2], opts = f[3], full = f[4] === "full";
    var v = value === undefined || value === null ? "" : String(value);
    var ctrl;
    if (type === "select") {
      ctrl = '<select data-field="' + name + '"><option value="">انتخاب کنید…</option>' + opts.map(function (o) { return '<option value="' + o + '"' + (o === v ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select>";
    } else if (type === "textarea") {
      ctrl = '<textarea data-field="' + name + '" rows="2">' + esc(v) + "</textarea>";
    } else {
      ctrl = '<input data-field="' + name + '" type="' + (type === "number" ? "number" : "text") + '" value="' + esc(v) + '"' + (name.indexOf("url") >= 0 || name.indexOf("domain") >= 0 || name === "phone" ? ' dir="ltr"' : "") + ">";
    }
    return '<label class="' + (full ? "field--full" : "") + '">' + label + ctrl + "</label>";
  }
  function legalForm(v) {
    return '<form class="panel-card" data-section="legal"><h3>مسیرهای صفحات حقوقی</h3><p class="small muted">مسیرها از ریشهٔ سایت گروه؛ یکتا در هر دامنه.</p><div class="table-wrap"><table class="atable atable--plain"><thead><tr><th>سند</th><th>مسیر نهایی</th><th>مسیر قدیمی</th></tr></thead><tbody>' +
      LEGAL_KEYS.map(function (k) {
        return "<tr><td>" + k[1] + '</td><td><input data-field="paths.' + k[0] + '" dir="ltr" value="' + esc((v.paths || {})[k[0]] || "") + '"></td><td><input data-field="redirects.' + k[0] + '" dir="ltr" value="' + esc((v.redirects || {})[k[0]] || "") + '"></td></tr>';
      }).join("") + '</tbody></table></div><div class="panel-actions"><button class="btn btn--primary btn--sm" type="submit">ذخیره</button><span class="error" data-err></span></div></form>';
  }

  /* ---------------- FAQ ---------------- */
  async function faq() {
    var r = await api("/api/v1/admin/faq");
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">محتوای کمک</span><h2>پرسش‌های متداول</h2></div></div>' +
      (can("faq", "write") ?
        '<form class="panel-card" id="faq-form"><h3>افزودن پرسش</h3><div class="form-grid">' +
        '<label>دسته<input name="category" required value="عمومی"></label>' +
        '<label>ترتیب<input name="sort_order" type="number" value="0"></label>' +
        '<label class="field--full">پرسش<input name="question" required></label>' +
        '<label class="field--full">پاسخ<textarea name="answer" rows="3" required></textarea></label>' +
        '<label class="field--full">کلیدواژه‌های پاسخ‌گو (با فاصله)<input name="keywords" placeholder="ثبت نام عضویت حساب"></label>' +
        '<label class="check"><input type="checkbox" name="published" checked> منتشر شود</label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیره</button></div></div>' +
        '<p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>دسته</th><th>پرسش</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>' +
      r.map(function (x) {
        return "<tr><td>" + esc(x.category) + "</td><td>" + esc(x.question) + "</td><td>" +
          (x.published ? '<span class="tag tag--ok">منتشر</span>' : '<span class="tag">پیش‌نویس</span>') + "</td><td>" +
          (can("faq", "write") ? '<button class="btn btn--ghost btn--sm" data-del="' + x.id + '">حذف</button>' : "—") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
    var f = document.getElementById("faq-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/admin/faq", { method: "POST", body: { category: f.category.value, question: f.question.value, answer: f.answer.value, keywords: f.keywords.value, sort_order: Number(f.sort_order.value), published: f.published.checked } });
        toast("ذخیره شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
    box.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-del]"); if (!b) return;
      if (!confirm("این پرسش حذف شود؟")) return;
      try { await api("/api/v1/admin/faq/" + b.getAttribute("data-del"), { method: "DELETE" }); toast("حذف شد"); render(); }
      catch (ex) { toast(ex.message, false); }
    });
  }

  /* ---------------- اسناد حقوقی ---------------- */
  async function legal() {
    var r = await api("/api/v1/legal");
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">حقوقی</span><h2>اسناد حقوقی</h2></div></div>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>سند</th><th>دامنه</th><th>مسیر</th><th>نسخه</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>' +
      (r.length ? r.map(function (x) {
        return "<tr><td>" + esc(x.title) + "</td><td class='ltr small'>" + esc(x.scope) + "</td><td class='ltr small'>" + esc(x.path) +
          "</td><td class='num'>" + esc(x.version) + "</td><td>" + (x.status === "published" ? '<span class="tag tag--ok">منتشر</span>' : '<span class="tag">پیش‌نویس</span>') +
          "</td><td>" + (can("legal", "publish") && x.status !== "published" ? '<button class="btn btn--ghost btn--sm" data-pub="' + encodeURIComponent(x.id) + '">انتشار</button>' : "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="6" class="muted">سندی ثبت نشده است.</td></tr>') + "</tbody></table></div>";
    box.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-pub]"); if (!b) return;
      try { await api("/api/v1/legal/" + b.getAttribute("data-pub") + "/publish", { method: "POST", body: {} }); toast("منتشر شد"); render(); }
      catch (ex) { toast(ex.message, false); }
    });
  }

  /* ---------------- لاگ ---------------- */
  async function audit() {
    var r = await api("/api/v1/audit");
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">ردپا</span><h2>لاگ تغییرات</h2></div></div>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>زمان</th><th>کاربر</th><th>اقدام</th><th>هدف</th></tr></thead><tbody>' +
      (r.length ? r.map(function (x) {
        return "<tr><td class='small ltr'>" + esc(x.at.slice(0, 16).replace("T", " ")) + "</td><td>" + esc(x.actor || "—") +
          "</td><td class='small ltr'>" + esc(x.action) + "</td><td class='small ltr'>" + esc(x.target || "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">هنوز تغییری ثبت نشده است.</td></tr>') + "</tbody></table></div>";
  }


  /* ---------------- اخبار ---------------- */
  var ECO_FA = { lab: "همکاری", studio: "همکاری", see: "هیوانما", fund: "همکاری", shop: "هیوابازار", zi: "هیوازی", global: "همکاری", up: "هیواموز", land: "همکاری" };

  async function newsAdmin() {
    var r = await api("/api/v1/admin/news");
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">محتوای سایت اصلی</span><h2>اخبار</h2></div></div>' +
      '<p class="small muted">هر خبر زیرمجموعهٔ سایت اصلی است و به یک یا چند زیست‌بوم تخصیص می‌یابد؛ در صفحه هر زیست‌بوم، فقط اخبار همان زیست‌بوم نمایش داده می‌شود.</p>' +
      (can("news", "write") ?
        '<form class="panel-card" id="news-form"><h3>خبر جدید</h3><div class="form-grid">' +
        '<label>کد (لاتین)<input name="slug" required dir="ltr" placeholder="new-idea-call"></label>' +
        '<label>عنوان<input name="title" required></label>' +
        '<label>دامنه<select name="scope"><option value="dama">سایت هیوانو</option><option value="up">هیواموز</option></select></label>' +
        '<label>دسته<input name="category" value="اخبار"></label>' +
        '<label class="field--full">زیست‌بوم‌های مرتبط</label>' +
        '<div class="field field--full opts--wrap">' + Object.keys(ECO_FA).map(function (k) {
          return '<label class="opt opt--check"><input type="checkbox" name="ecosystems" value="' + k + '"><span>' + esc(ECO_FA[k]) + "</span></label>";
        }).join("") + "</div>" +
        '<label class="field--full">خلاصه<input name="summary"></label>' +
        '<label class="field--full">متن<textarea name="body" rows="4"></textarea></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیرهٔ پیش‌نویس</button></div></div>' +
        '<p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>عنوان</th><th>دامنه</th><th>زیست‌بوم‌ها</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>' +
      (r.length ? r.map(function (n) {
        var acts = "";
        if (can("news", "publish") && n.status !== "published") acts += '<button class="btn btn--ghost btn--sm" data-npub="' + n.id + '">انتشار</button> ';
        if (can("news", "publish") && n.status !== "archived") acts += '<button class="btn btn--ghost btn--sm" data-narc="' + n.id + '">بایگانی</button>';
        return "<tr><td>" + esc(n.title) + "</td><td>" + (n.scope === "up" ? "هیواموز" : "هیوانو") + "</td><td class='small'>" +
          esc(n.ecosystems.map(function (k) { return ECO_FA[k] || k; }).join("، ") || "—") + "</td><td>" + newsTag(n.status) +
          "</td><td>" + (acts || "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="5" class="muted">هنوز خبری ثبت نشده است.</td></tr>') + "</tbody></table></div>";
    var f = document.getElementById("news-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/admin/news", { method: "POST", body: {
          slug: f.slug.value, title: f.title.value, scope: f.scope.value, category: f.category.value,
          summary: f.summary.value, body: f.body.value, status: "draft",
          ecosystems: els('input[name="ecosystems"]:checked', f).map(function (x) { return x.value; }),
        } });
        toast("پیش‌نویس ذخیره شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
    box.addEventListener("click", async function (e) {
      var p = e.target.closest("[data-npub]"), a = e.target.closest("[data-narc]");
      try {
        if (p) { await api("/api/v1/admin/news/" + p.getAttribute("data-npub") + "/publish", { method: "POST", body: {} }); toast("منتشر شد"); render(); }
        if (a) { if (!confirm("این خبر بایگانی شود؟")) return; await api("/api/v1/admin/news/" + a.getAttribute("data-narc"), { method: "DELETE" }); toast("بایگانی شد"); render(); }
      } catch (ex) { toast(ex.message, false); }
    });
  }
  function newsTag(s) {
    var m = { draft: ["", "پیش‌نویس"], published: ["ok", "منتشرشده"], archived: ["warn", "بایگانی"] }[s] || ["", s];
    return '<span class="tag tag--' + m[0] + '">' + m[1] + "</span>";
  }

  /* ---------------- CRM ---------------- */
  async function crm() {
    var c = await api("/api/v1/crm/contacts");
    var leads = await api("/api/v1/crm/leads");
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">مدیریت ارتباط</span><h2>مخاطبان و CRM</h2></div></div>' +
      (can("crm", "write") ?
        '<form class="panel-card" id="contact-form"><h3>مخاطب جدید</h3><div class="form-grid">' +
        '<label>نام<input name="name" required></label>' +
        '<label>موبایل<input name="phone" required dir="ltr" placeholder="09xxxxxxxxx"></label>' +
        '<label>ایمیل<input name="email" type="email" dir="ltr"></label>' +
        '<label>سازمان<input name="org_name"></label>' +
        '<label>چرخهٔ حیات<select name="lifecycle">' + c.lifecycles.map(function (x) { return '<option value="' + x + '">' + x + "</option>"; }).join("") + "</select></label>" +
        '<label>برچسب‌ها (با کاما)<input name="tags" dir="rtl"></label>' +
        '<label class="check-login"><input type="checkbox" name="consent_marketing"><span>رضایت دریافت پیام تبلیغاتی</span></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ثبت مخاطب</button></div></div>' +
        '<p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>نام</th><th>موبایل</th><th>سازمان</th><th>چرخه</th><th>برچسب</th><th>رضایت</th><th>اقدام</th></tr></thead><tbody>' +
      (c.length ? c.map(function (x) {
        return "<tr><td>" + esc(x.name) + "</td><td class='ltr'>" + esc(x.phone) + "</td><td class='small'>" + esc(x.org_name || "—") +
          "</td><td>" + esc(x.lifecycle) + "</td><td class='small'>" + esc(x.tags.join("، ") || "—") + "</td><td>" +
          (x.consent_marketing ? '<span class="tag tag--ok">دارد</span>' : '<span class="tag">ندارد</span>') + "</td><td>" +
          (can("crm", "delete") ? '<button class="btn btn--ghost btn--sm" data-cdel="' + x.id + '">حذف</button>' : "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="7" class="muted">هنوز مخاطبی ثبت نشده است.</td></tr>') + "</tbody></table></div>" +
      '<div class="sec-head" style="margin-top:30px"><div><span class="eyebrow">پایپ‌لاین</span><h2>سرنخ‌ها و فرصت‌ها</h2></div></div>' +
      (can("crm", "write") ?
        '<form class="panel-card" id="lead-form"><h3>فرصت جدید</h3><div class="form-grid">' +
        '<label>مخاطب<select name="contact_id">' + c.map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + " — " + esc(x.phone) + "</option>"; }).join("") + "</select></label>" +
        '<label>عنوان<input name="title" required placeholder="کارگاه مدرسه"></label>' +
        '<label>سازمان<input name="org_name"></label>' +
        '<label>ارزش (ریال)<input name="value" type="number" min="0" value="0"></label>' +
        '<label>مرحله<select name="stage">' + (leads.stages || []).map(function (x) { return '<option value="' + x + '">' + stageFa(x) + "</option>"; }).join("") + "</select></label>" +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ثبت فرصت</button></div></div>' +
        '<p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>عنوان</th><th>مخاطب</th><th>ارزش</th><th>مرحله</th></tr></thead><tbody>' +
      (leads.length ? leads.map(function (x) {
        var sel = can("crm", "write")
          ? '<select data-lead="' + x.id + '">' + (leads.stages || []).map(function (s) { return '<option value="' + s + '"' + (s === x.stage ? " selected" : "") + ">" + stageFa(s) + "</option>"; }).join("") + "</select>"
          : stageFa(x.stage);
        return "<tr><td>" + esc(x.title) + "</td><td>" + esc(x.contact_name) + "</td><td class='num'>" + FA(x.value) + "</td><td>" + sel + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">هنوز فرصتی ثبت نشده است.</td></tr>') + "</tbody></table></div>";

    var cf = document.getElementById("contact-form");
    if (cf) cf.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/crm/contacts", { method: "POST", body: {
          name: cf.name.value, phone: cf.phone.value, email: cf.email.value, org_name: cf.org_name.value,
          lifecycle: cf.lifecycle.value, consent_marketing: cf.consent_marketing.checked,
          tags: String(cf.tags.value || "").split(",").map(function (t) { return t.trim(); }).filter(Boolean),
        } });
        toast("مخاطب ثبت شد"); render();
      } catch (ex) { cf.querySelector("[data-err]").textContent = ex.message; }
    });
    var lf = document.getElementById("lead-form");
    if (lf) lf.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/crm/leads", { method: "POST", body: {
          contact_id: lf.contact_id.value, title: lf.title.value, org_name: lf.org_name.value,
          value: Number(lf.value.value) || 0, stage: lf.stage.value,
        } });
        toast("فرصت ثبت شد"); render();
      } catch (ex) { lf.querySelector("[data-err]").textContent = ex.message; }
    });
    box.addEventListener("change", async function (e) {
      var s = e.target.closest("select[data-lead]"); if (!s) return;
      try { await api("/api/v1/crm/leads/" + s.getAttribute("data-lead"), { method: "PATCH", body: { stage: s.value } }); toast("مرحله به‌روز شد"); }
      catch (ex) { toast(ex.message, false); render(); }
    });
    box.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-cdel]"); if (!b) return;
      if (!confirm("این مخاطب حذف شود؟")) return;
      try { await api("/api/v1/crm/contacts/" + b.getAttribute("data-cdel"), { method: "DELETE" }); toast("حذف شد"); render(); }
      catch (ex) { toast(ex.message, false); }
    });
  }
  function stageFa(s) {
    return ({ new: "جدید", qualified: "واجد شرایط", proposal: "پیشنهاد", negotiation: "مذاکره", won: "برنده", lost: "بازنده" })[s] || s;
  }

  /* ---------------- کمپین ---------------- */
  async function campaigns() {
    var r = await api("/api/v1/campaigns");
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">بازاریابی</span><h2>کمپین‌ها</h2></div></div>' +
      '<p class="small muted">ارسال فقط به مخاطبان دارای رضایت تبلیغاتی. تا تنظیم ارائه‌دهنده، پیام‌ها در لاگ Worker ثبت می‌شوند.</p>' +
      (can("campaign", "write") ?
        '<form class="panel-card" id="camp-form"><h3>کمپین جدید</h3><div class="form-grid">' +
        '<label>نام<input name="name" required></label>' +
        '<label>کانال<select name="channel">' + (r.channels || []).map(function (x) { return '<option value="' + x + '">' + x + "</option>"; }).join("") + "</select></label>" +
        '<label>موضوع (ایمیل)<input name="subject"></label>' +
        '<label>بخش چرخهٔ حیات<select name="segment_lifecycle"><option value="">همه</option>' + (r.lifecycles || []).map(function (x) { return '<option value="' + x + '">' + x + "</option>"; }).join("") + "</select></label>" +
        '<label>برچسب بخش<input name="segment_tag" placeholder="دانش‌آموز"></label>' +
        '<label class="field--full">متن<textarea name="body" rows="4" required></textarea></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیرهٔ پیش‌نویس</button></div></div>' +
        '<p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>نام</th><th>کانال</th><th>مخاطب</th><th>ارسال‌شده</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>' +
      (r.length ? r.map(function (c) {
        return "<tr><td>" + esc(c.name) + "</td><td class='ltr small'>" + esc(c.channel) + "</td><td class='num'>" + FA(c.total) +
          "</td><td class='num'>" + FA(c.delivered) + "</td><td>" + campaignTag(c.status) + "</td><td>" +
          (can("campaign", "send") && (c.status === "draft" || c.status === "scheduled") ? '<button class="btn btn--ghost btn--sm" data-csend="' + c.id + '">ارسال</button>' : "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="6" class="muted">هنوز کمپینی ثبت نشده است.</td></tr>') + "</tbody></table></div>";
    var f = document.getElementById("camp-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/campaigns", { method: "POST", body: {
          name: f.name.value, channel: f.channel.value, subject: f.subject.value,
          segment_lifecycle: f.segment_lifecycle.value, segment_tag: f.segment_tag.value,
          body: f.body.value, status: "draft",
        } });
        toast("کمپین ذخیره شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
    box.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-csend]"); if (!b) return;
      if (!confirm("این کمپین برای همهٔ مخاطبان واجد شرایط ارسال شود؟")) return;
      try {
        var out = await api("/api/v1/campaigns/" + b.getAttribute("data-csend") + "/send", { method: "POST", body: {} });
        toast("ارسال شد — موفق: " + FA(out.sent) + "، ناموفق: " + FA(out.failed)); render();
      } catch (ex) { toast(ex.message, false); }
    });
  }
  function campaignTag(s) {
    var m = { draft: ["", "پیش‌نویس"], scheduled: ["info", "زمان‌بندی‌شده"], sending: ["info", "در حال ارسال"], sent: ["ok", "ارسال‌شده"], cancelled: ["warn", "لغو"] }[s] || ["", s];
    return '<span class="tag tag--' + m[0] + '">' + m[1] + "</span>";
  }

  /* ---------------- تیکت ---------------- */
  async function tickets() {
    var r = await api("/api/v1/tickets");
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">پشتیبانی</span><h2>تیکت‌ها</h2></div></div>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>کد</th><th>موضوع</th><th>دسته</th><th>اولویت</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>' +
      (r.length ? r.map(function (t) {
        var st = can("ticket", "write")
          ? '<select data-tst="' + t.id + '">' + (r.statuses || []).map(function (s) { return '<option value="' + s + '"' + (s === t.status ? " selected" : "") + ">" + ticketFa(s) + "</option>"; }).join("") + "</select>"
          : ticketFa(t.status);
        return "<tr><td class='ltr small'>" + esc(t.code) + "</td><td>" + esc(t.subject) + "</td><td>" + esc(t.category) +
          "</td><td>" + esc(t.priority) + "</td><td>" + st + "</td><td>" +
          (can("ticket", "write") ? '<button class="btn btn--ghost btn--sm" data-treply="' + t.id + '">پاسخ</button>' : "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="6" class="muted">هنوز تیکتی ثبت نشده است.</td></tr>') + "</tbody></table></div>";
    box.addEventListener("change", async function (e) {
      var s = e.target.closest("select[data-tst]"); if (!s) return;
      try { await api("/api/v1/tickets/" + s.getAttribute("data-tst"), { method: "PATCH", body: { status: s.value } }); toast("وضعیت به‌روز شد"); }
      catch (ex) { toast(ex.message, false); render(); }
    });
    box.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-treply]"); if (!b) return;
      var body = prompt("متن پاسخ:");
      if (!body) return;
      try { await api("/api/v1/tickets/" + b.getAttribute("data-treply") + "/messages", { method: "POST", body: { body: body } }); toast("پاسخ ثبت شد"); render(); }
      catch (ex) { toast(ex.message, false); }
    });
  }
  function ticketFa(s) {
    return ({ open: "باز", pending: "در انتظار", answered: "پاسخ داده‌شده", resolved: "حل‌شده", closed: "بسته" })[s] || s;
  }

  /* ---------------- گواهی ---------------- */
  async function certificates() {
    var r = await api("/api/v1/certificates");
    var regs = await api("/api/v1/registrations");
    var confirmed = regs.filter(function (x) { return x.status === "confirmed"; });
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">آکادمی</span><h2>گواهی‌ها</h2></div></div>' +
      (can("certificate", "issue") ?
        '<form class="panel-card" id="cert-form"><h3>صدور گواهی</h3><div class="form-grid">' +
        '<label class="field--full">ثبت‌نام تأییدشده<select name="registration_id">' + (confirmed.length ? confirmed.map(function (x) {
          return '<option value="' + x.id + '">' + esc(x.name) + " — " + esc(x.event) + " — " + esc(x.code) + "</option>";
        }).join("") : '<option value="">ثبت‌نام تأییدشده‌ای وجود ندارد</option>') + "</select></label>" +
        '<label class="field--full">عنوان گواهی (اختیاری)<input name="title"></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">صدور</button></div></div>' +
        '<p class="error" data-err role="alert"></p>' +
        '<p class="small muted">گواهی فقط برای ثبت‌نام با پرداخت تأییدشده صادر می‌شود؛ برای هر ثبت‌نام یک گواهی.</p></form>' : "") +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>سریال</th><th>نام</th><th>رویداد</th><th>تاریخ صدور</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>' +
      (r.length ? r.map(function (c) {
        return "<tr><td class='ltr small'>" + esc(c.serial) + "</td><td>" + esc(c.name) + "</td><td>" + esc(c.event) +
          "</td><td class='small ltr'>" + esc(String(c.issued_at).slice(0, 10)) + "</td><td>" +
          (c.revoked_at ? '<span class="tag tag--warn">باطل</span>' : '<span class="tag tag--ok">معتبر</span>') + "</td><td>" +
          (can("certificate", "revoke") && !c.revoked_at ? '<button class="btn btn--ghost btn--sm" data-crev="' + c.id + '">ابطال</button>' : "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="6" class="muted">هنوز گواهی صادر نشده است.</td></tr>') + "</tbody></table></div>";
    var f = document.getElementById("cert-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        var out = await api("/api/v1/certificates", { method: "POST", body: { registration_id: f.registration_id.value, title: f.title.value } });
        toast("گواهی صادر شد — سریال " + out.serial); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
    box.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-crev]"); if (!b) return;
      var reason = prompt("دلیل ابطال:");
      if (reason === null) return;
      try { await api("/api/v1/certificates/" + b.getAttribute("data-crev") + "/revoke", { method: "POST", body: { reason: reason } }); toast("گواهی باطل شد"); render(); }
      catch (ex) { toast(ex.message, false); }
    });
  }


  /* ═══════════════════════ فاز ۳: اتوماسیون پیام ═══════════════════════ */
  async function automation() {
    var r = await api("/api/v1/admin/sequences");
    var msgs = await api("/api/v1/admin/automation/messages");
    var contacts = can("crm", "read") ? await api("/api/v1/crm/contacts") : [];
    var box = document.getElementById("panel-body");
    var trigFa = { lead_created: "ایجاد سرنخ", registration_confirmed: "تأیید ثبت‌نام", ticket_created: "ثبت تیکت", manual: "دستی" };
    var chFa = { email: "ایمیل", sms: "پیامک", onsite: "درون‌سایتی" };
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">اتوماسیون</span><h2>توالی پیام</h2></div></div>' +
      '<p class="small muted">هر توالی از چند مرحله با تأخیر ساعتی ساخته می‌شود. اجرای واقعی با دکمهٔ «اجرای سررسیدها» یا Cron Trigger انجام می‌شود؛ متن پیام از متغیرهای <span class="ltr">{{name}}</span> و <span class="ltr">{{phone}}</span> پشتیبانی می‌کند.</p>' +
      (can("automation", "write") ?
        '<form class="panel-card" id="seq-form"><h3>توالی جدید</h3><div class="form-grid">' +
        '<label>نام<input name="name" required placeholder="خوش‌آمد تازه‌واردها"></label>' +
        '<label>رویداد شروع<select name="trigger">' + (r.triggers || []).map(function (x) { return '<option value="' + x + '">' + (trigFa[x] || x) + "</option>"; }).join("") + "</select></label>" +
        '<label>کانال<select name="channel">' + (r.channels || []).map(function (x) { return '<option value="' + x + '">' + (chFa[x] || x) + "</option>"; }).join("") + "</select></label>" +
        '<label>مخاطب<select name="audience"><option value="consented">فقط دارندگان رضایت</option><option value="all">همه</option></select></label>' +
        '<label class="check-login"><input type="checkbox" name="active" checked><span>فعال</span></label>' +
        '<label class="field--full">مراحل — هر خط: تأخیر ساعت | موضوع | متن<textarea name="steps" rows="4" dir="rtl" required placeholder="0 | خوش آمدید | سلام {{name}}، به هیوانو خوش آمدید."></textarea></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیرهٔ توالی</button></div></div>' +
        '<p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>نام</th><th>رویداد</th><th>کانال</th><th>مراحل</th><th>فعال/در جریان</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>' +
      (r.length ? r.map(function (x) {
        var acts = "";
        if (can("automation", "run")) acts += '<button class="btn btn--ghost btn--sm" data-seq-run="' + x.id + '">اجرا</button> ';
        if (can("automation", "write")) acts += '<button class="btn btn--ghost btn--sm" data-seq-del="' + x.id + '">حذف</button>';
        return "<tr><td>" + esc(x.name) + "</td><td>" + esc(trigFa[x.trigger] || x.trigger) + "</td><td>" + esc(chFa[x.channel] || x.channel) +
          "</td><td class='num'>" + FA(x.steps.length) + "</td><td class='num'>" + FA(x.active_enrollments) + "</td><td>" +
          (x.active ? '<span class="tag tag--ok">فعال</span>' : '<span class="tag">غیرفعال</span>') + "</td><td>" + (acts || "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="7" class="muted">هنوز توالی‌ای ساخته نشده است.</td></tr>') + "</tbody></table></div>" +
      (can("automation", "run") ? '<div class="panel-card" style="margin-top:18px"><h3>اجرای سررسیدها</h3><p class="small muted">مراحل سررسیدهٔ توالی‌های فعال را اجرا می‌کند. «آزمایشی» چیزی ارسال نمی‌کند و فقط تعداد را نشان می‌دهد.</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--primary" id="run-real">اجرای واقعی</button><button class="btn btn--ghost" id="run-dry">اجرای آزمایشی</button></div></div>' : "") +
      (can("automation", "write") && contacts.length ? '<form class="panel-card" id="enroll-form" style="margin-top:18px"><h3>ثبت دستی مخاطب در توالی</h3><div class="form-grid">' +
        '<label>توالی<select name="sequence_id">' + r.map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + "</option>"; }).join("") + "</select></label>" +
        '<label>مخاطب<select name="contact_id">' + contacts.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + " — " + esc(c.phone) + "</option>"; }).join("") + "</select></label>" +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ثبت</button></div></div><p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="sec-head" style="margin-top:30px"><div><span class="eyebrow">ارسال‌ها</span><h2>آخرین پیام‌های خودکار</h2></div></div>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>زمان</th><th>توالی</th><th>مخاطب</th><th>کانال</th><th>وضعیت</th></tr></thead><tbody>' +
      (msgs.length ? msgs.map(function (m) {
        return "<tr><td class='small ltr'>" + esc(String(m.at).slice(0, 16).replace("T", " ")) + "</td><td>" + esc(m.sequence_name) +
          "</td><td>" + esc(m.contact_name) + "</td><td class='small'>" + esc(chFa[m.channel] || m.channel) + "</td><td>" +
          (m.status === "sent" ? '<span class="tag tag--ok">ارسال‌شده</span>' : m.status === "failed" ? '<span class="tag tag--warn">ناموفق</span>' : '<span class="tag">در صف</span>') +
          "</td></tr>";
      }).join("") : '<tr><td colspan="5" class="muted">هنوز پیامی ارسال نشده است.</td></tr>') + "</tbody></table></div>";

    var f = document.getElementById("seq-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      var steps = String(f.steps.value || "").split("\n").map(function (line) {
        if (!line.trim()) return null;
        var parts = line.split("|");
        return { delay_hours: Number(parts[0]) || 0, subject: (parts[1] || "").trim(), body: (parts.slice(2).join("|") || parts[1] || "").trim() };
      }).filter(Boolean);
      try {
        await api("/api/v1/admin/sequences", { method: "POST", body: {
          name: f.name.value, trigger: f.trigger.value, channel: f.channel.value,
          audience: f.audience.value, active: f.active.checked, steps: steps,
        } });
        toast("توالی ذخیره شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
    var ef = document.getElementById("enroll-form");
    if (ef) ef.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/admin/sequences/" + ef.sequence_id.value + "/enroll", { method: "POST", body: { contact_id: ef.contact_id.value } });
        toast("مخاطب در توالی ثبت شد"); render();
      } catch (ex) { ef.querySelector("[data-err]").textContent = ex.message; }
    });
    var run = async function (dry) {
      try {
        var out = await api("/api/v1/admin/automation/run", { method: "POST", body: { dry_run: dry } });
        toast((dry ? "آزمایشی: " : "") + "سررسیده " + FA(out.due) + "، ارسال " + FA(out.sent) + "، ناموفق " + FA(out.failed));
        if (!dry) render();
      } catch (ex) { toast(ex.message, false); }
    };
    var rr = document.getElementById("run-real"); if (rr) rr.addEventListener("click", function () { run(false); });
    var rd = document.getElementById("run-dry"); if (rd) rd.addEventListener("click", function () { run(true); });
    box.addEventListener("click", async function (e) {
      var del = e.target.closest("[data-seq-del]"), rn = e.target.closest("[data-seq-run]");
      if (del) {
        if (!confirm("این توالی و سابقهٔ آن حذف شود؟")) return;
        try { await api("/api/v1/admin/sequences/" + del.getAttribute("data-seq-del"), { method: "DELETE" }); toast("حذف شد"); render(); }
        catch (ex) { toast(ex.message, false); }
      }
      if (rn) run(false);
    });
  }

  /* ═══════════════════════ فاز ۳: باشگاه مشتریان ═══════════════════════ */
  async function loyalty() {
    var r = await api("/api/v1/loyalty");
    var box = document.getElementById("panel-body");
    var tierFa = { bronze: "برنزی", silver: "نقره‌ای", gold: "طلایی", platinum: "پلاتینیوم" };
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">باشگاه</span><h2>باشگاه مشتریان</h2></div></div>' +
      '<p class="small muted">امتیاز از ثبت‌نام تأییدشده، حضور در رویداد، خرید و معرفی محاسبه می‌شود. سطح هر مخاطب از جمع امتیازها تعیین می‌شود.</p>' +
      '<div class="kpis">' + (r.tiers || []).map(function (t) {
        return '<div class="kpi"><span class="kpi__k">' + esc(t.fa) + '</span><strong class="kpi__v">' + FA(t.min) + '+</strong><span class="small muted">' + esc((t.perks || []).join("، ")) + "</span></div>";
      }).join("") + "</div>" +
      (can("loyalty", "write") && r.length ? '<form class="panel-card" id="award-form" style="margin-top:18px"><h3>اعطای امتیاز دستی</h3><div class="form-grid">' +
        '<label>مخاطب<select name="contact_id">' + r.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + " — " + esc(c.phone) + "</option>"; }).join("") + "</select></label>" +
        '<label>امتیاز<input name="points" type="number" required value="50"></label>' +
        '<label class="field--full">یادداشت<input name="note"></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">اعطا</button></div></div><p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap" style="margin-top:18px"><table class="atable"><thead><tr><th>مخاطب</th><th>موبایل</th><th>امتیاز</th><th>سطح</th><th>تا سطح بعد</th></tr></thead><tbody>' +
      (r.length ? r.map(function (c) {
        return "<tr><td>" + esc(c.name) + "</td><td class='ltr'>" + esc(c.phone) + "</td><td class='num'>" + FA(c.points) +
          "</td><td>" + esc(tierFa[c.tier.key] || c.tier.key) + "</td><td class='small'>" +
          (c.tier.next ? FA(c.tier.next.remaining) + " امتیاز تا " + esc(tierFa[c.tier.next.key]) : "بالاترین سطح") + "</td></tr>";
      }).join("") : '<tr><td colspan="5" class="muted">هنوز مخاطبی وجود ندارد.</td></tr>') + "</tbody></table></div>";
    var f = document.getElementById("award-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/loyalty/award", { method: "POST", body: { contact_id: f.contact_id.value, points: Number(f.points.value), note: f.note.value } });
        toast("امتیاز اعطا شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
  }

  /* ═══════════════════════ فاز ۳: دستیار محتوا ═══════════════════════ */
  async function assistant() {
    var drafts = await api("/api/v1/admin/drafts");
    var box = document.getElementById("panel-body");
    var pv = state.data.preview;
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">دستیار</span><h2>دستیار محتوا</h2></div></div>' +
      '<p class="small muted">پیش‌نویس از نکات شما ساخته می‌شود و هیچ ادعای تازه‌ای اضافه نمی‌کند. خروجی همیشه پیش‌نویس است و انتشار با انسان.</p>' +
      (can("assistant", "write") ?
        '<form class="panel-card" id="draft-form"><h3>پیش‌نویس جدید</h3><div class="form-grid">' +
        '<label>نوع<select name="kind"><option value="news">خبر</option><option value="campaign">کمپین</option><option value="call">فراخوان</option><option value="product">محصول</option></select></label>' +
        '<label>عنوان<input name="title" required></label>' +
        '<label>زیست‌بوم<input name="ecosystem" placeholder="هیوانما"></label>' +
        '<label>لحن<select name="tone"><option value="خبری">خبری</option><option value="آموزشی">آموزشی</option><option value="رویدادی">رویدادی</option></select></label>' +
        '<label class="field--full">نکات (هر خط یک نکته)<textarea name="points" rows="4" required placeholder="مهلت ارسال پایان بهمن است&#10;شرکت برای همه آزاد است"></textarea></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ساخت پیش‌نویس</button></div></div><p class="error" data-err role="alert"></p></form>' : "") +
      (pv ? '<div class="panel-card" style="margin-top:18px"><h3>پیش‌نویس ساخته‌شده</h3><p><strong>' + esc(pv.title) + "</strong></p>" +
        '<p class="small muted">' + esc(pv.summary) + '</p><pre class="draft-preview">' + esc(pv.body) + "</pre>" +
        '<p class="small muted">' + esc(pv.note) + " — " + FA(pv.word_count) + " واژه</p></div>" : "") +
      '<div class="table-wrap" style="margin-top:18px"><table class="atable"><thead><tr><th>عنوان</th><th>نوع</th><th>وضعیت</th><th>سازنده</th><th>اقدام</th></tr></thead><tbody>' +
      (drafts.length ? drafts.map(function (d) {
        var acts = "";
        if (can("assistant", "write") && d.status === "draft") acts = '<button class="btn btn--ghost btn--sm" data-dok="' + d.id + '">تأیید</button> <button class="btn btn--ghost btn--sm" data-dno="' + d.id + '">رد</button>';
        return "<tr><td>" + esc(d.title) + "</td><td class='small'>" + esc(d.kind) + "</td><td>" + draftTag(d.status) +
          "</td><td class='small'>" + esc(d.author || "—") + "</td><td>" + (acts || "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="5" class="muted">هنوز پیش‌نویسی ساخته نشده است.</td></tr>') + "</tbody></table></div>";
    var f = document.getElementById("draft-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        var out = await api("/api/v1/admin/drafts", { method: "POST", body: {
          kind: f.kind.value, title: f.title.value, ecosystem: f.ecosystem.value, tone: f.tone.value, points: f.points.value,
        } });
        state.data.preview = out; toast("پیش‌نویس ساخته شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
    box.addEventListener("click", async function (e) {
      var ok = e.target.closest("[data-dok]"), no = e.target.closest("[data-dno]");
      var btn = ok || no; if (!btn) return;
      try {
        await api("/api/v1/admin/drafts/" + btn.getAttribute(ok ? "data-dok" : "data-dno"), { method: "PATCH", body: { status: ok ? "approved" : "discarded" } });
        toast(ok ? "تأیید شد" : "رد شد"); render();
      } catch (ex) { toast(ex.message, false); }
    });
  }
  function draftTag(s) {
    var m = { draft: ["", "پیش‌نویس"], approved: ["ok", "تأییدشده"], discarded: ["warn", "ردشده"] }[s] || ["", s];
    return '<span class="tag tag--' + m[0] + '">' + m[1] + "</span>";
  }

  /* ═══════════════════════ فاز ۳: تحلیل بازخورد ═══════════════════════ */
  async function analysis() {
    var runs = await api("/api/v1/admin/analysis");
    var out = state.data.analysis;
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">تحلیل</span><h2>تحلیل بازخورد</h2></div></div>' +
      '<p class="small muted">متن پیام‌های کاربران در تیکت‌ها و یادداشت‌های CRM را دسته‌بندی و قطبیت‌سنجی می‌کند. این تحلیل واژه‌محور است و جای بازبینی انسانی را نمی‌گیرد.</p>' +
      '<form class="panel-card" id="ana-form"><div class="form-grid">' +
      '<label>منبع<select name="source"><option value="all">همه</option><option value="tickets">پیام‌های تیکت</option><option value="notes">یادداشت‌های CRM</option></select></label>' +
      '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">اجرای تحلیل</button></div></div></form>' +
      (out ? '<div class="kpis" style="margin-top:18px">' +
        '<div class="kpi"><span class="kpi__k">کل متن‌ها</span><strong class="kpi__v">' + FA(out.total) + "</strong></div>" +
        '<div class="kpi"><span class="kpi__k">مثبت</span><strong class="kpi__v">' + FA(out.sentiment["مثبت"]) + "</strong></div>" +
        '<div class="kpi"><span class="kpi__k">منفی</span><strong class="kpi__v">' + FA(out.sentiment["منفی"]) + "</strong></div>" +
        '<div class="kpi"><span class="kpi__k">نرخ مثبت</span><strong class="kpi__v">' + FA(out.positive_rate) + "٪</strong></div></div>" +
        '<div class="panel-card" style="margin-top:18px"><h3>موضوع‌های پرتکرار</h3>' +
        (out.themes.length ? '<ul class="feature-list">' + out.themes.map(function (t) { return "<li>" + esc(t.name) + " — " + FA(t.count) + " مورد</li>"; }).join("") + "</ul>" : '<p class="muted">موضوع مشخصی پیدا نشد.</p>') +
        '<h3 style="margin-top:16px">اولویت‌های منفی</h3>' +
        (out.priorities.length ? '<ul class="feature-list">' + out.priorities.map(function (p) { return "<li>" + esc(p.excerpt) + "</li>"; }).join("") + "</ul>" : '<p class="muted">مورد منفی‌ای پیدا نشد.</p>') + "</div>" : "") +
      '<div class="sec-head" style="margin-top:30px"><div><span class="eyebrow">سابقه</span><h2>تحلیل‌های قبلی</h2></div></div>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>زمان</th><th>منبع</th><th>تعداد</th><th>مثبت/منفی</th></tr></thead><tbody>' +
      (runs.length ? runs.map(function (x) {
        var s = x.summary || {};
        var sen = s.sentiment || {};
        return "<tr><td class='small ltr'>" + esc(String(x.created_at).slice(0, 16).replace("T", " ")) + "</td><td>" + esc(x.source) +
          "</td><td class='num'>" + FA(x.total) + "</td><td class='small'>" + FA(sen["مثبت"] || 0) + " / " + FA(sen["منفی"] || 0) + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">هنوز تحلیلی اجرا نشده است.</td></tr>') + "</tbody></table></div>";
    var f = document.getElementById("ana-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        state.data.analysis = await api("/api/v1/admin/analysis/run", { method: "POST", body: { source: f.source.value } });
        toast("تحلیل انجام شد"); render();
      } catch (ex) { toast(ex.message, false); }
    });
  }

  /* ═══════════════════════ فاز ۳: گزارش زمان‌بندی‌شده ═══════════════════════ */
  async function reports() {
    var r = await api("/api/v1/admin/reports");
    var out = state.data.report;
    var box = document.getElementById("panel-body");
    var kindFa = { daily: "روزانه", weekly: "هفتگی", monthly: "ماهانه" };
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">گزارش</span><h2>گزارش‌های زمان‌بندی‌شده</h2></div></div>' +
      '<p class="small muted">اجرای خودکار دوره‌ای به Cron Trigger نیاز دارد؛ فعلاً هر گزارش را می‌توانید دستی اجرا کنید و خروجی در سابقه ذخیره می‌شود.</p>' +
      (can("report", "write") ?
        '<form class="panel-card" id="rep-form"><h3>گزارش جدید</h3><div class="form-grid">' +
        '<label>نام<input name="name" required placeholder="گزارش هفتگی مدیریت"></label>' +
        '<label>دوره<select name="kind">' + (r.meta && r.meta.kinds || ["daily", "weekly", "monthly"]).map(function (k) { return '<option value="' + k + '">' + (kindFa[k] || k) + "</option>"; }).join("") + "</select></label>" +
        '<label>گیرندگان (با کاما)<input name="recipients" dir="ltr" placeholder="manager@example.ir"></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیره</button></div></div><p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap" style="margin-top:18px"><table class="atable"><thead><tr><th>نام</th><th>دوره</th><th>گیرندگان</th><th>آخرین اجرا</th><th>اقدام</th></tr></thead><tbody>' +
      (r.schedules.length ? r.schedules.map(function (s) {
        return "<tr><td>" + esc(s.name) + "</td><td>" + esc(kindFa[s.kind] || s.kind) + "</td><td class='small ltr'>" + esc(s.recipients || "—") +
          "</td><td class='small ltr'>" + esc(s.last_run_at ? String(s.last_run_at).slice(0, 16).replace("T", " ") : "—") + "</td><td>" +
          (can("report", "run") ? '<button class="btn btn--ghost btn--sm" data-rep-run="' + s.id + '">اجرا</button>' : "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="5" class="muted">هنوز گزارشی تعریف نشده است.</td></tr>') + "</tbody></table></div>" +
      (out ? '<div class="panel-card" style="margin-top:18px"><h3>خروجی گزارش</h3><pre class="draft-preview">' + esc(JSON.stringify(out, null, 2)) + "</pre></div>" : "") +
      '<div class="sec-head" style="margin-top:30px"><div><span class="eyebrow">سابقه</span><h2>اجراهای قبلی</h2></div></div>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>زمان</th><th>دوره</th><th>درآمد</th><th>ثبت‌نام تأییدشده</th></tr></thead><tbody>' +
      (r.runs.length ? r.runs.map(function (x) {
        var p = x.payload || {};
        return "<tr><td class='small ltr'>" + esc(String(x.created_at).slice(0, 16).replace("T", " ")) + "</td><td>" + esc(kindFa[x.kind] || x.kind) +
          "</td><td class='num'>" + FA(p.revenue || 0) + "</td><td class='num'>" + FA(p.confirmed_registrations || 0) + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">هنوز گزارشی اجرا نشده است.</td></tr>') + "</tbody></table></div>";
    var f = document.getElementById("rep-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/admin/reports", { method: "POST", body: { name: f.name.value, kind: f.kind.value, recipients: f.recipients.value, active: true } });
        toast("گزارش ذخیره شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
    box.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-rep-run]"); if (!b) return;
      try { state.data.report = await api("/api/v1/admin/reports/" + b.getAttribute("data-rep-run") + "/run", { method: "POST", body: {} }); toast("گزارش اجرا شد"); render(); }
      catch (ex) { toast(ex.message, false); }
    });
  }

  /* ═══════════════════════ فاز ۴: فروشگاه ═══════════════════════ */
  async function shop() {
    var products = await api("/api/v1/admin/products");
    var orders = await api("/api/v1/admin/orders");
    var box = document.getElementById("panel-body");
    var stFa = { draft: "پیش‌نویس", active: "فعال", archived: "بایگانی" };
    var ordFa = { pending: "در انتظار پرداخت", paid: "پرداخت‌شده", fulfilled: "تحویل‌شده", cancelled: "لغو" };
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">فروشگاه</span><h2>محصولات و سفارش‌ها</h2></div></div>' +
      (can("shop", "write") ?
        '<form class="panel-card" id="prod-form"><h3>محصول جدید</h3><div class="form-grid">' +
        '<label>کد (لاتین)<input name="slug" required dir="ltr" placeholder="hiva-poster"></label>' +
        '<label>عنوان<input name="title" required></label>' +
        '<label>قیمت (ریال)<input name="price" type="number" min="0" value="0"></label>' +
        '<label>موجودی<input name="stock" type="number" min="0" value="0"></label>' +
        '<label>وضعیت<select name="status">' + (products.statuses || []).map(function (s) { return '<option value="' + s + '"' + (s === "active" ? " selected" : "") + ">" + (stFa[s] || s) + "</option>"; }).join("") + "</select></label>" +
        '<label class="field--full">توضیح<textarea name="description" rows="2"></textarea></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیرهٔ محصول</button></div></div><p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap" style="margin-top:18px"><table class="atable"><thead><tr><th>محصول</th><th>قیمت</th><th>موجودی</th><th>وضعیت</th></tr></thead><tbody>' +
      (products.length ? products.map(function (p) {
        return "<tr><td>" + esc(p.title) + "</td><td class='num'>" + FA(p.price) + "</td><td class='num'>" + FA(p.stock) + "</td><td>" +
          (p.status === "active" ? '<span class="tag tag--ok">فعال</span>' : '<span class="tag">' + esc(stFa[p.status] || p.status) + "</span>") + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">هنوز محصولی ثبت نشده است.</td></tr>') + "</tbody></table></div>" +
      '<div class="sec-head" style="margin-top:30px"><div><span class="eyebrow">سفارش‌ها</span><h2>سفارش‌های ثبت‌شده</h2></div></div>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>کد</th><th>مشتری</th><th>اقلام</th><th>مبلغ</th><th>وضعیت</th></tr></thead><tbody>' +
      (orders.length ? orders.map(function (o) {
        var items = (o.items || []).map(function (i) { return i.title + " ×" + i.qty; }).join("، ");
        var sel = can("order", "write")
          ? '<select data-ord="' + o.id + '">' + (orders.statuses || []).map(function (s) { return '<option value="' + s + '"' + (s === o.status ? " selected" : "") + ">" + (ordFa[s] || s) + "</option>"; }).join("") + "</select>"
          : esc(ordFa[o.status] || o.status);
        return "<tr><td class='ltr small'>" + esc(o.code) + "</td><td>" + esc(o.contact_name) + "<br><span class='small ltr'>" + esc(o.contact_phone) +
          "</span></td><td class='small'>" + esc(items) + "</td><td class='num'>" + FA(o.total) + "</td><td>" + sel + "</td></tr>";
      }).join("") : '<tr><td colspan="5" class="muted">هنوز سفارشی ثبت نشده است.</td></tr>') + "</tbody></table></div>";
    var f = document.getElementById("prod-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/admin/products", { method: "POST", body: {
          slug: f.slug.value, title: f.title.value, price: Number(f.price.value) || 0,
          stock: Number(f.stock.value) || 0, status: f.status.value, description: f.description.value,
        } });
        toast("محصول ذخیره شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
    box.addEventListener("change", async function (e) {
      var s = e.target.closest("select[data-ord]"); if (!s) return;
      try { await api("/api/v1/admin/orders/" + s.getAttribute("data-ord"), { method: "PATCH", body: { status: s.value } }); toast("وضعیت سفارش به‌روز شد"); }
      catch (ex) { toast(ex.message, false); render(); }
    });
  }

  /* ═══════════════════════ فاز ۴: فراخوان و داوری ═══════════════════════ */
  async function callsAdmin() {
    var calls = await api("/api/v1/admin/calls");
    var subs = await api("/api/v1/admin/submissions");
    var box = document.getElementById("panel-body");
    var stFa = { open: "باز", closed: "بسته", judging: "در داوری", results: "اعلام نتایج" };
    var subFa = { submitted: "ارسال‌شده", shortlisted: "منتخب", rejected: "ردشده", winner: "برنده" };
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">فراخوان</span><h2>فراخوان‌ها و داوری</h2></div></div>' +
      (can("call", "write") ?
        '<form class="panel-card" id="call-form"><h3>فراخوان جدید</h3><div class="form-grid">' +
        '<label>کد (لاتین)<input name="slug" required dir="ltr" placeholder="short-animation-2027"></label>' +
        '<label>عنوان<input name="title" required></label>' +
        '<label>مهلت<input name="deadline" type="date" dir="ltr"></label>' +
        '<label>وضعیت<select name="status">' + (calls.statuses || []).map(function (s) { return '<option value="' + s + '">' + (stFa[s] || s) + "</option>"; }).join("") + "</select></label>" +
        '<label class="field--full">شرح و شرایط<textarea name="brief" rows="3"></textarea></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیرهٔ فراخوان</button></div></div><p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap" style="margin-top:18px"><table class="atable"><thead><tr><th>عنوان</th><th>مهلت</th><th>وضعیت</th><th>آثار</th></tr></thead><tbody>' +
      (calls.length ? calls.map(function (c) {
        var n = subs.filter(function (s) { return s.call_id === c.id; }).length;
        return "<tr><td>" + esc(c.title) + "</td><td class='ltr small'>" + esc(c.deadline || "—") + "</td><td>" + esc(stFa[c.status] || c.status) +
          "</td><td class='num'>" + FA(n) + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">هنوز فراخوانی ثبت نشده است.</td></tr>') + "</tbody></table></div>" +
      '<div class="sec-head" style="margin-top:30px"><div><span class="eyebrow">داوری</span><h2>آثار ارسال‌شده</h2></div></div>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>کد</th><th>اثر</th><th>خالق</th><th>میانگین</th><th>امتیاز من</th><th>وضعیت</th></tr></thead><tbody>' +
      (subs.length ? subs.map(function (s) {
        var score = can("call", "judge")
          ? '<input class="score-input" type="number" min="0" max="100" value="' + (s.my_score === null ? "" : s.my_score) + '" data-score="' + s.id + '" aria-label="امتیاز">'
          : (s.avg_score === null ? "—" : FA(s.avg_score));
        var sel = can("call", "judge")
          ? '<select data-subst="' + s.id + '">' + (subs.statuses || []).map(function (x) { return '<option value="' + x + '"' + (x === s.status ? " selected" : "") + ">" + (subFa[x] || x) + "</option>"; }).join("") + "</select>"
          : esc(subFa[s.status] || s.status);
        return "<tr><td class='ltr small'>" + esc(s.code) + "</td><td>" + esc(s.title) + "<br><span class='small muted'>" + esc(s.call_title) +
          "</span></td><td>" + esc(s.name) + "</td><td class='num'>" + (s.avg_score === null ? "—" : FA(s.avg_score)) + "</td><td>" + score + "</td><td>" + sel + "</td></tr>";
      }).join("") : '<tr><td colspan="6" class="muted">هنوز اثری ارسال نشده است.</td></tr>') + "</tbody></table></div>";
    var f = document.getElementById("call-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/admin/calls", { method: "POST", body: { slug: f.slug.value, title: f.title.value, deadline: f.deadline.value, status: f.status.value, brief: f.brief.value } });
        toast("فراخوان ذخیره شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
    box.addEventListener("change", async function (e) {
      var sc = e.target.closest("input[data-score]"), st = e.target.closest("select[data-subst]");
      try {
        if (sc) {
          var v = Number(sc.value);
          if (!sc.value || v < 0 || v > 100) return;
          await api("/api/v1/admin/submissions/" + sc.getAttribute("data-score") + "/score", { method: "POST", body: { score: v } });
          toast("امتیاز ثبت شد");
        }
        if (st) {
          await api("/api/v1/admin/submissions/" + st.getAttribute("data-subst"), { method: "PATCH", body: { status: st.value } });
          toast("وضعیت اثر به‌روز شد");
        }
      } catch (ex) { toast(ex.message, false); }
    });
  }

  /* ═══════════════════════ فاز ۴: نمایندگان سازمان ═══════════════════════ */
  async function orgs() {
    var list = await api("/api/v1/admin/orgs");
    var users = can("user", "list") ? await api("/api/v1/users") : [];
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">سازمانی</span><h2>نمایندگان سازمان</h2></div></div>' +
      '<p class="small muted">هر نماینده با کد سازمان به ثبت‌نام‌ها متصل می‌شود و فقط ثبت‌نام‌های همان سازمان را می‌بیند. کد سازمان را در فرم ثبت‌نام عمومی وارد کنید.</p>' +
      (can("org", "write") && users.length ?
        '<form class="panel-card" id="org-form"><h3>تعریف نماینده</h3><div class="form-grid">' +
        '<label>کاربر<select name="user_id">' + users.map(function (u) { return '<option value="' + u.id + '">' + esc(u.name) + " — " + esc(u.phone) + " (" + esc(u.role_fa || u.role) + ")</option>"; }).join("") + "</select></label>" +
        '<label>کد سازمان<input name="code" required dir="ltr" placeholder="school-tehran-1"></label>' +
        '<label>نام سازمان<input name="org_name" required></label>' +
        '<label>سهمیه<input name="quota" type="number" min="0" value="0"></label>' +
        '<label>تلفن<input name="phone" dir="ltr"></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیره</button></div></div><p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap" style="margin-top:18px"><table class="atable"><thead><tr><th>سازمان</th><th>کد</th><th>نماینده</th><th>سهمیه</th><th>وضعیت</th></tr></thead><tbody>' +
      (list.length ? list.map(function (o) {
        return "<tr><td>" + esc(o.org_name) + "</td><td class='ltr small'>" + esc(o.code) + "</td><td>" + esc(o.name || o.contact_name || "—") +
          "</td><td class='num'>" + FA(o.quota) + "</td><td>" + (o.active ? '<span class="tag tag--ok">فعال</span>' : '<span class="tag">غیرفعال</span>') + "</td></tr>";
      }).join("") : '<tr><td colspan="5" class="muted">هنوز سازمانی تعریف نشده است.</td></tr>') + "</tbody></table></div>";
    var f = document.getElementById("org-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/admin/orgs", { method: "POST", body: {
          user_id: f.user_id.value, code: f.code.value, org_name: f.org_name.value,
          quota: Number(f.quota.value) || 0, phone: f.phone.value, active: true,
        } });
        toast("نماینده ذخیره شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
  }

  /* ═══════════════════════ فاز ۴: برندها و ترجمه ═══════════════════════ */
  async function brands() {
    var list = await api("/api/v1/admin/brands");
    var news = can("news", "read") ? await api("/api/v1/admin/news") : [];
    var box = document.getElementById("panel-body");
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">چندبرندی و چندزبانه</span><h2>برندها و ترجمهٔ محتوا</h2></div></div>' +
      '<p class="small muted">برندها پایهٔ گسترش به زیست‌بوم‌های جدیدند. ترجمهٔ انگلیسی و عربی روی خبر، محصول و فراخوان اعمال می‌شود؛ اگر ترجمه‌ای نباشد، متن فارسی نمایش داده می‌شود.</p>' +
      (can("brand", "write") ?
        '<form class="panel-card" id="brand-form"><h3>برند جدید یا ویرایش</h3><div class="form-grid">' +
        '<label>کد (لاتین)<input name="slug" required dir="ltr" placeholder="new-brand"></label>' +
        '<label>نام فارسی<input name="fa" required></label>' +
        '<label>نام لاتین<input name="en" dir="ltr"></label>' +
        '<label>دامنه<input name="domain" dir="ltr" placeholder="brand.ir"></label>' +
        '<label>ترتیب<input name="sort_order" type="number" min="0" value="0"></label>' +
        '<label class="check-login"><input type="checkbox" name="active" checked><span>فعال</span></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیرهٔ برند</button></div></div><p class="error" data-err role="alert"></p></form>' : "") +
      '<div class="table-wrap" style="margin-top:18px"><table class="atable"><thead><tr><th>برند</th><th>لاتین</th><th>دامنه</th><th>وضعیت</th></tr></thead><tbody>' +
      (list.length ? list.map(function (b) {
        return "<tr><td>" + esc(b.fa) + "</td><td class='ltr small'>" + esc(b.en || "—") + "</td><td class='ltr small'>" + esc(b.domain || "—") +
          "</td><td>" + (b.active ? '<span class="tag tag--ok">فعال</span>' : '<span class="tag">غیرفعال</span>') + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">برندی ثبت نشده است.</td></tr>') + "</tbody></table></div>" +
      (can("brand", "write") ?
        '<form class="panel-card" id="tr-form" style="margin-top:18px"><h3>افزودن ترجمه</h3><div class="form-grid">' +
        '<label>نوع محتوا<select name="entity"><option value="news">خبر</option><option value="product">محصول</option><option value="call">فراخوان</option></select></label>' +
        '<label>شناسهٔ محتوا<input name="entity_id" required dir="ltr" list="news-ids" placeholder="news-1"></label>' +
        '<datalist id="news-ids">' + news.map(function (n) { return '<option value="' + esc(n.id) + '">' + esc(n.title) + "</option>"; }).join("") + "</datalist>" +
        '<label>زبان<select name="locale"><option value="en">انگلیسی</option><option value="ar">عربی</option></select></label>' +
        '<label>فیلد<select name="field"><option value="title">عنوان</option><option value="summary">خلاصه</option><option value="body">متن</option><option value="description">توضیح</option><option value="brief">شرح</option></select></label>' +
        '<label class="field--full">ترجمه<textarea name="value" rows="3" dir="ltr" required></textarea></label>' +
        '<div class="field" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیرهٔ ترجمه</button></div></div><p class="error" data-err role="alert"></p>' +
        '<p class="small muted">شناسهٔ خبر را می‌توانید از فهرست برگهٔ اخبار بردارید.</p></form>' : "");
    var bf = document.getElementById("brand-form");
    if (bf) bf.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/admin/brands", { method: "POST", body: {
          slug: bf.slug.value, fa: bf.fa.value, en: bf.en.value, domain: bf.domain.value,
          sort_order: Number(bf.sort_order.value) || 0, active: bf.active.checked,
        } });
        toast("برند ذخیره شد"); render();
      } catch (ex) { bf.querySelector("[data-err]").textContent = ex.message; }
    });
    var tf = document.getElementById("tr-form");
    if (tf) tf.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/admin/translations", { method: "POST", body: {
          entity: tf.entity.value, entity_id: tf.entity_id.value, locale: tf.locale.value, field: tf.field.value, value: tf.value.value,
        } });
        toast("ترجمه ذخیره شد"); tf.value.value = "";
      } catch (ex) { tf.querySelector("[data-err]").textContent = ex.message; }
    });
  }


  /* ═══════════════════════ تصاویر و رسانه ═══════════════════════ */
  /* ═══════════════ رسانه و صفحه‌ها (مرحلهٔ ۳) ═══════════════ */
  var SITE_STATE = { slots: [], library: [], dirty: [], last: null, sections: [] };

  function mediaCard(slot) {
    var src = slot.draft_src || "";
    var isText = slot.kind === "text";
    if (isText) {
      return '<div class="panel-card media-slot" data-slot="' + esc(slot.key) + '">' +
        '<h3>' + esc(slot.fa) + '</h3>' +
        '<label class="small">متن<textarea data-text-input rows="2" data-key="' + esc(slot.key) + '">' + esc(slot.draft) + '</textarea></label>' +
        '<p class="small muted ltr">' + esc(slot.key) + '</p></div>';
    }
    return '<div class="panel-card media-slot" data-slot="' + esc(slot.key) + '">' +
      '<div class="media-slot__preview">' +
      (src ? '<img src="' + esc(src) + '" alt="' + esc(slot.fa) + '" loading="lazy">' : '<span class="small muted">بدون تصویر</span>') +
      '</div>' +
      '<h3>' + esc(slot.fa) + '</h3>' +
      '<p class="small muted">' + esc(slot.hint || "") + ' <span class="ltr">' + esc(slot.key) + '</span></p>' +
      '<div class="media-actions">' +
      '<label class="btn btn--ghost btn--sm">آپلود<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" data-upload="' + esc(slot.key) + '" hidden></label>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-pick="' + esc(slot.key) + '">از کتابخانه</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-url="' + esc(slot.key) + '">نشانی</button>' +
      (slot.draft ? '<button type="button" class="btn btn--ghost btn--sm" data-clear="' + esc(slot.key) + '">پاک‌کردن</button>' : "") +
      '</div></div>';
  }

  function libCard(m) {
    return '<div class="lib-item" data-lib="' + esc(m.id) + '">' +
      '<img src="' + esc(m.src) + '" alt="' + esc(m.alt || m.title || "") + '" loading="lazy">' +
      '<input data-lib-title value="' + esc(m.title || "") + '" placeholder="نام تصویر">' +
      '<input data-lib-alt value="' + esc(m.alt || "") + '" placeholder="متن جایگزین (alt)">' +
      '<div class="lib-row">' +
      '<label>کانون X<input data-lib-fx type="number" min="0" max="1" step="0.05" value="' + esc(String(m.focal_x)) + '"></label>' +
      '<label>کانون Y<input data-lib-fy type="number" min="0" max="1" step="0.05" value="' + esc(String(m.focal_y)) + '"></label>' +
      '</div>' +
      '<div class="lib-row">' +
      '<button type="button" class="btn btn--ghost btn--sm" data-lib-save>ذخیره</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-lib-crop>برش</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-lib-del>حذف</button>' +
      '<span class="small muted ltr">' + FA(Math.round((m.size || 0) / 1024)) + ' KB</span>' +
      '</div></div>';
  }

  var SITE_FILTER = { q: "", page: "" };

  var PAGE_FA = {
    index: "صفحهٔ اصلی", hivanu: "هیوانو چیست", hivanma: "هیوانما", hivazi: "هیوازی",
    hivabazaar: "هیوابازار", hivaro: "هیوارو", hivamooz: "هیواموز",
    "hivamooz/programs": "برنامه‌ها", hivava: "هیواوا", worlds: "دنیاها",
    "worlds/zero": "دنیای زیرو", "worlds/gorgaran": "دنیای گرگران",
    "worlds/ghazgolang": "دنیای غازگُلَنگ", collab: "همکاری", shop: "فروشگاه",
    support: "پشتیبانی", verify: "استعلام گواهی", account: "حساب کاربری",
    "legal/privacy": "حریم خصوصی", "legal/terms": "قوانین", 404: "صفحهٔ ۴۰۴",
    global: "سربرگ و فوتر (مشترک)", site: "عمومی سایت",
  };

  function pageFa(p) { return PAGE_FA[p] || p; }

  function textRow(slot) {
    var shown = slot.draft || slot.default || "";
    var changed = slot.draft && slot.draft !== slot.default;
    return '<div class="txt-row" data-key="' + esc(slot.key) + '" data-page="' + esc(slot.page) + '">' +
      '<div class="txt-row__meta"><span class="tag">' + esc(slot.tag || "متن") + '</span>' +
      '<span class="small muted ltr">' + esc(slot.key) + '</span>' +
      (changed ? '<span class="tag tag--warn">ویرایش‌شده</span>' : "") + '</div>' +
      '<textarea data-txt rows="' + (shown.length > 90 ? 3 : 1) + '">' + esc(shown) + '</textarea>' +
      (slot.default && shown !== slot.default
        ? '<button type="button" class="btn btn--ghost btn--sm" data-reset="' + esc(slot.key) + '">بازگشت به متن اصلی</button>'
        : "") +
      '</div>';
  }

  function mediaRow(slot) {
    var src = slot.draft_src || slot.published_src || "";
    return '<div class="panel-card media-slot" data-slot="' + esc(slot.key) + '">' +
      '<div class="media-slot__preview">' +
      (src ? '<img src="' + esc(src) + '" alt="" loading="lazy">' : '<span class="small muted">بدون تصویر</span>') +
      '</div>' +
      '<h3>' + esc(slot.fa || slot.key) + '</h3>' +
      '<p class="small muted ltr">' + esc(slot.key) + '</p>' +
      '<div class="media-actions">' +
      '<label class="btn btn--ghost btn--sm">آپلود<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" data-upload="' + esc(slot.key) + '" hidden></label>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-pick="' + esc(slot.key) + '">از کتابخانه</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-url="' + esc(slot.key) + '">نشانی</button>' +
      (slot.draft ? '<button type="button" class="btn btn--ghost btn--sm" data-clear="' + esc(slot.key) + '">پاک‌کردن</button>' : "") +
      '</div></div>';
  }

  function siteList() {
    var q = SITE_FILTER.q.trim().toLowerCase();
    var page = SITE_FILTER.page;
    return SITE_STATE.slots.filter(function (s) {
      if (page && s.page !== page) return false;
      if (!q) return true;
      return (s.key + " " + (s.draft || "") + " " + (s.default || "") + " " + (s.fa || "")).toLowerCase().indexOf(q) >= 0;
    });
  }

  function renderSiteList() {
    var list = siteList();
    var media = list.filter(function (s) { return s.kind === "media"; });
    var texts = list.filter(function (s) { return s.kind === "text"; });
    var box = document.getElementById("site-list");
    if (!box) return;
    box.innerHTML =
      (media.length ? '<h3>تصاویر</h3><div class="media-grid">' + media.map(mediaRow).join("") + '</div>' : "") +
      (texts.length
        ? '<h3 style="margin-top:24px">متن‌ها <span class="small muted">(' + FA(texts.length) + ')</span></h3>' +
          '<div class="txt-list">' + texts.map(textRow).join("") + '</div>'
        : '<p class="muted">موردی با این فیلتر پیدا نشد.</p>');
    var count = document.getElementById("site-count");
    if (count) count.textContent = FA(list.length) + " مورد";
  }


  /* ─────────── ترتیب و نمایش بخش‌های صفحهٔ اصلی ─────────── */
  function sectionsPanel() {
    var list = SITE_STATE.sections || [];
    if (!list.length) return "";
    return '<div class="panel-card sections-card">' +
      '<div class="sec-head" style="margin-bottom:10px"><div><span class="eyebrow">صفحهٔ اصلی</span><h3>ترتیب و نمایش بخش‌ها</h3></div>' +
      '<button type="button" class="btn btn--primary btn--sm" data-save-sections>ذخیرهٔ ترتیب</button></div>' +
      '<p class="small muted">با دکمه‌های بالا و پایین جابه‌جا کن. بخش پنهان روی سایت دیده نمی‌شود ولی محتوایش می‌ماند.</p>' +
      '<ol class="sec-list">' + list.map(function (x, i) {
        return '<li class="sec-item" data-sec="' + esc(x.key) + '" data-visible="' + (x.draft_visible ? "1" : "0") + '">' +
          '<span class="sec-item__name">' + esc(x.fa || x.key) +
          (x.locked ? ' <span class="tag tag--info">همیشه اول</span>' : "") +
          (x.dirty ? ' <span class="tag tag--warn">تغییر</span>' : "") + '</span>' +
          '<span class="sec-item__actions">' +
          '<button type="button" class="btn btn--ghost btn--sm" data-move="up" data-i="' + i + '"' + (i === 0 ? " disabled" : "") + ' aria-label="بالا">↑</button>' +
          '<button type="button" class="btn btn--ghost btn--sm" data-move="down" data-i="' + i + '"' + (i === list.length - 1 ? " disabled" : "") + ' aria-label="پایین">↓</button>' +
          (x.locked ? "" : '<button type="button" class="btn btn--ghost btn--sm" data-toggle-sec="' + esc(x.key) + '">' +
            (x.draft_visible ? "پنهان کن" : "نمایش بده") + '</button>') +
          '</span></li>';
      }).join("") + '</ol></div>';
  }

  function bindSections(box) {
    box.addEventListener("click", function (e) {
      var mv = e.target.closest("[data-move]");
      var tg = e.target.closest("[data-toggle-sec]");
      var sv = e.target.closest("[data-save-sections]");
      if (mv) {
        var i = Number(mv.getAttribute("data-i"));
        var dir = mv.getAttribute("data-move");
        var arr = SITE_STATE.sections;
        var j = dir === "up" ? i - 1 : i + 1;
        if (j < 0 || j >= arr.length) return;
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        // بخش قفل‌شده همیشه اول می‌ماند
        var lockedIdx = arr.findIndex(function (x) { return x.locked; });
        if (lockedIdx > 0) { var l = arr.splice(lockedIdx, 1)[0]; arr.unshift(l); }
        rerenderSections();
      }
      if (tg) {
        var key = tg.getAttribute("data-toggle-sec");
        var sec = SITE_STATE.sections.find(function (x) { return x.key === key; });
        if (sec) sec.draft_visible = !sec.draft_visible;
        rerenderSections();
      }
      if (sv) saveSections();
    });
  }

  function rerenderSections() {
    var card = document.querySelector(".sections-card");
    if (!card) return;
    var tmp = document.createElement("div");
    tmp.innerHTML = sectionsPanel();
    card.replaceWith(tmp.firstElementChild);
  }

  async function saveSections() {
    try {
      await api("/api/v1/admin/site/sections", { method: "POST", body: {
        sections: SITE_STATE.sections.map(function (x) { return { key: x.key, visible: x.draft_visible }; }),
      } });
      toast("ترتیب در پیش‌نویس ذخیره شد");
      await siteAdmin();
    } catch (ex) { toast(ex.message, false); }
  }

  /* ─────────── پیش‌نمایش پیش‌نویس ─────────── */
  function openPreview(page) {
    var url = "/" + (page && page !== "index" ? page + "/" : "") + "?draft=1";
    var wrap = document.createElement("div");
    wrap.className = "preview-modal";
    wrap.innerHTML = '<div class="preview-modal__bar">' +
      '<strong>پیش‌نمایش پیش‌نویس</strong>' +
      '<span class="small muted">آنچه مدیر می‌بیند، پیش از انتشار</span>' +
      '<span class="preview-modal__spacer"></span>' +
      '<a class="btn btn--ghost btn--sm" href="' + url + '" target="_blank" rel="noopener">باز کردن در تب تازه</a>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-close>بستن</button></div>' +
      '<div class="preview-modal__frame"><iframe src="' + url + '" title="پیش‌نمایش پیش‌نویس"></iframe></div>';
    document.body.appendChild(wrap);
    wrap.addEventListener("click", function (e) {
      if (e.target === wrap || e.target.closest("[data-close]")) wrap.remove();
    });
  }

  /* ─────────── برش تصویر در پنل ─────────── */
  var CROP_RATIOS = { "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1, "3:4": 3 / 4 };

  function openCrop(media) {
    if (!media || !media.src) { toast("اول تصویر را انتخاب کن", false); return; }
    var state = { ratio: 16 / 9, zoom: 1, x: 0.5, y: 0.5 };
    var wrap = document.createElement("div");
    wrap.className = "crop-modal";
    wrap.innerHTML = '<div class="crop-modal__panel">' +
      '<div class="sec-head" style="margin-bottom:10px"><h3>برش تصویر</h3>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-close>بستن</button></div>' +
      '<div class="crop-stage"><canvas width="640" height="360"></canvas>' +
      '<div class="crop-box" tabindex="0" aria-label="کادر برش"></div></div>' +
      '<div class="crop-controls">' +
      '<label>نسبت<select data-ratio>' + Object.keys(CROP_RATIOS).map(function (k) {
        return '<option value="' + k + '"' + (k === "16:9" ? " selected" : "") + '>' + k + '</option>';
      }).join("") + '</select></label>' +
      '<label>بزرگ‌نمایی<input type="range" data-zoom min="1" max="3" step="0.05" value="1"></label>' +
      '<button type="button" class="btn btn--primary btn--sm" data-apply>ساخت تصویر برش‌خورده</button>' +
      '</div><p class="small muted">کادر را با کشیدن جابه‌جا کن. خروجی یک تصویر تازه در کتابخانه است؛ اصل تصویر دست‌نخورده می‌ماند.</p>' +
      '</div>';
    document.body.appendChild(wrap);

    var canvas = wrap.querySelector("canvas");
    var box = wrap.querySelector(".crop-box");
    var img = new Image();
    img.crossOrigin = "anonymous";
    var ready = false;

    function draw() {
      if (!ready) return;
      var ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight) * state.zoom;
      var w = img.naturalWidth * scale, h = img.naturalHeight * scale;
      var dx = (canvas.width - w) * state.x;
      var dy = (canvas.height - h) * state.y;
      ctx.drawImage(img, dx, dy, w, h);
      positionBox();
    }

    function positionBox() {
      var r = CROP_RATIOS[state.ratio];
      var cw = canvas.clientWidth, ch = canvas.clientHeight;
      var bw, bh;
      if (cw / ch > r) { bh = ch * 0.86; bw = bh * r; } else { bw = cw * 0.86; bh = bw / r; }
      box.style.width = bw + "px"; box.style.height = bh + "px";
      box.style.left = ((cw - bw) / 2) + "px"; box.style.top = ((ch - bh) / 2) + "px";
    }

    img.onload = function () { ready = true; draw(); };
    img.src = media.src;

    wrap.querySelector("[data-ratio]").addEventListener("change", function (e) {
      state.ratio = e.target.value; positionBox();
    });
    wrap.querySelector("[data-zoom]").addEventListener("input", function (e) {
      state.zoom = Number(e.target.value); draw();
    });

    var drag = null;
    box.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY }; box.setPointerCapture(e.pointerId); });
    box.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = (e.clientX - drag.x) / canvas.clientWidth;
      var dy = (e.clientY - drag.y) / canvas.clientHeight;
      drag = { x: e.clientX, y: e.clientY };
      state.x = Math.min(1, Math.max(0, state.x - dx));
      state.y = Math.min(1, Math.max(0, state.y - dy));
      draw();
    });
    box.addEventListener("pointerup", function () { drag = null; });
    box.addEventListener("pointercancel", function () { drag = null; });

    wrap.addEventListener("click", function (e) {
      if (e.target === wrap || e.target.closest("[data-close]")) wrap.remove();
    });

    wrap.querySelector("[data-apply]").addEventListener("click", async function () {
      var r = CROP_RATIOS[state.ratio];
      var cw = canvas.clientWidth, ch = canvas.clientHeight;
      var bw, bh;
      if (cw / ch > r) { bh = ch * 0.86; bw = bh * r; } else { bw = cw * 0.86; bh = bw / r; }
      var left = (cw - bw) / 2, top = (ch - bh) / 2;
      var sx = (left / cw) * canvas.width, sy = (top / ch) * canvas.height;
      var sw = (bw / cw) * canvas.width, sh = (bh / ch) * canvas.height;
      var outW = Math.min(1920, Math.round(sw));
      var out = document.createElement("canvas");
      out.width = outW; out.height = Math.round(outW / r);
      out.getContext("2d").drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
      try {
        var dataUrl = out.toDataURL("image/webp", 0.85);
        if (dataUrl.indexOf("image/webp") < 0) dataUrl = out.toDataURL("image/jpeg", 0.85);
        var made = await api("/api/v1/admin/library/crop", { method: "POST", body: {
          source_id: media.id, mime: "image/webp", data: dataUrl,
          title: (media.title || "تصویر") + " — برش",
          crop: { ratio: state.ratio, x: state.x, y: state.y, zoom: state.zoom },
        } });
        toast("تصویر برش‌خورده به کتابخانه اضافه شد");
        wrap.remove();
        SITE_STATE.library = await api("/api/v1/admin/library").catch(function () { return SITE_STATE.library; });
        render();
        return made;
      } catch (ex) { toast(ex.message, false); }
    });
  }

  async function siteAdmin() {
    var data = await api("/api/v1/admin/site");
    SITE_STATE.slots = data.slots || [];
    SITE_STATE.dirty = data.dirty || [];
    SITE_STATE.last = data.last_release;
    var lib = await api("/api/v1/admin/library").catch(function () { return []; });
    SITE_STATE.library = lib || [];
    var sec = await api("/api/v1/admin/site/sections").catch(function () { return { sections: [] }; });
    SITE_STATE.sections = sec.sections || [];

    var box = document.getElementById("panel-body");
    var dirty = SITE_STATE.dirty.length;
    var pages = data.pages || [];

    box.innerHTML =
      '<div class="sec-head"><div><span class="eyebrow">مدیریت سایت</span><h2>متن‌ها و تصاویر</h2></div>' +
      '<div class="panel-actions">' +
      (dirty ? '<span class="tag tag--warn">' + FA(dirty) + ' تغییر منتشرنشده</span>' : '<span class="tag tag--ok">همه‌چیز منتشر شده</span>') +
      '<button type="button" class="btn btn--ghost btn--sm" data-preview>پیش‌نمایش پیش‌نویس</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-discard' + (dirty ? "" : " disabled") + '>دور ریختن</button>' +
      '<button type="button" class="btn btn--primary btn--sm" data-publish' + (dirty && can("content", "publish") ? "" : " disabled") + '>انتشار تغییرات</button>' +
      '</div></div>' +
      '<p class="small muted">هر متن و تصویر صفحه از همین‌جا قابل تغییر است. تغییرها اول در پیش‌نویس می‌نشینند و با «انتشار تغییرات» روی سایت دیده می‌شوند.' +
      (SITE_STATE.last ? ' آخرین انتشار: ' + esc(String(SITE_STATE.last.published_at).slice(0, 16).replace("T", " ")) : "") + '</p>' +

      sectionsPanel() +

      '<div class="site-toolbar">' +
      '<input type="search" data-site-q placeholder="جست‌وجو در متن‌ها…" value="' + esc(SITE_FILTER.q) + '">' +
      '<select data-site-page><option value="">همهٔ صفحه‌ها</option>' +
      pages.map(function (p) {
        return '<option value="' + esc(p.page) + '"' + (SITE_FILTER.page === p.page ? " selected" : "") + '>' +
          esc(pageFa(p.page)) + ' (' + FA(p.count) + ')</option>';
      }).join("") + '</select>' +
      '<span class="small muted" id="site-count"></span>' +
      '<button type="button" class="btn btn--primary btn--sm" data-save-visible>ذخیرهٔ تغییرهای این فهرست</button>' +
      '</div>' +
      '<div id="site-list"></div>' +

      '<div class="sec-head" style="margin-top:34px"><div><span class="eyebrow">کتابخانه</span><h3>تصاویر آپلودشده</h3></div>' +
      '<label class="btn btn--ghost btn--sm">افزودن تصویر<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" data-lib-upload hidden></label></div>' +
      (SITE_STATE.library.length
        ? '<div class="lib-grid">' + SITE_STATE.library.map(libCard).join("") + '</div>'
        : '<p class="small muted">هنوز تصویری آپلود نشده است.</p>');

    renderSiteList();
    bindSiteEvents(box);
    bindToolbar(box);
    bindSections(box);
    box.querySelector("[data-preview]")?.addEventListener("click", function () { openPreview("index"); });
  }

  function bindToolbar(box) {
    var q = box.querySelector("[data-site-q]");
    var pg = box.querySelector("[data-site-page]");
    if (q) q.addEventListener("input", function () { SITE_FILTER.q = q.value; renderSiteList(); });
    if (pg) pg.addEventListener("change", function () { SITE_FILTER.page = pg.value; renderSiteList(); });
    var save = box.querySelector("[data-save-visible]");
    if (save) save.addEventListener("click", async function () {
      var blocks = {};
      document.querySelectorAll("#site-list [data-txt]").forEach(function (t) {
        var row = t.closest("[data-key]");
        blocks[row.getAttribute("data-key")] = t.value;
      });
      try {
        await saveDraft(blocks);
        toast("پیش‌نویس ذخیره شد");
        await siteAdmin();
      } catch (ex) { toast(ex.message, false); }
    });
  }

  async function saveDraft(blocks) {
    await api("/api/v1/admin/site", { method: "POST", body: { blocks: blocks } });
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      if (file.size > 700 * 1024) return reject(new Error("حجم فایل باید کمتر از ۷۰۰ کیلوبایت باشد."));
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(new Error("خواندن فایل ناموفق بود.")); };
      r.readAsDataURL(file);
    });
  }

  function pickFromLibrary(slotKey) {
    var wrap = document.createElement("div");
    wrap.className = "lib-picker";
    wrap.innerHTML = '<div class="lib-picker__panel"><div class="sec-head"><h3>انتخاب تصویر</h3>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-close>بستن</button></div>' +
      (SITE_STATE.library.length
        ? '<div class="lib-grid">' + SITE_STATE.library.map(function (m) {
            return '<button type="button" class="lib-pick" data-use="' + esc(m.id) + '"><img src="' + esc(m.src) + '" alt="" loading="lazy">' +
              '<span>' + esc(m.title || "بدون نام") + '</span></button>';
          }).join("") + '</div>'
        : '<p class="muted">کتابخانه خالی است؛ اول تصویری آپلود کن.</p>') +
      '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener("click", async function (e) {
      if (e.target === wrap || e.target.closest("[data-close]")) { wrap.remove(); return; }
      var use = e.target.closest("[data-use]");
      if (!use) return;
      try {
        await saveDraft({ [slotKey]: "lib:" + use.getAttribute("data-use") });
        toast("پیش‌نویس ذخیره شد"); wrap.remove(); render();
      } catch (ex) { toast(ex.message, false); }
    });
  }

  function bindSiteEvents(box) {
    box.querySelector("[data-publish]")?.addEventListener("click", async function () {
      try {
        var out = await api("/api/v1/admin/site/publish", { method: "POST", body: {} });
        toast(out.published ? FA(out.published) + " تغییر منتشر شد" : "تغییری نبود"); render();
      } catch (ex) { toast(ex.message, false); }
    });
    box.querySelector("[data-discard]")?.addEventListener("click", async function () {
      if (!confirm("پیش‌نویس دور ریخته شود و به نسخهٔ منتشرشده برگردد؟")) return;
      try { await api("/api/v1/admin/site/discard", { method: "POST", body: {} }); toast("پیش‌نویس دور ریخته شد"); render(); }
      catch (ex) { toast(ex.message, false); }
    });

    box.addEventListener("change", async function (e) {
      var up = e.target.closest("input[data-upload]");
      var libUp = e.target.closest("input[data-lib-upload]");
      try {
        if (up && up.files && up.files[0]) {
          var slotKey = up.getAttribute("data-upload");
          var dataUrl = await readFile(up.files[0]);
          var made = await api("/api/v1/admin/library", { method: "POST", body: {
            title: up.files[0].name.replace(/\.[^.]+$/, ""), mime: up.files[0].type, data: dataUrl } });
          await saveDraft({ [slotKey]: "lib:" + made.id });
          toast("تصویر آپلود و در پیش‌نویس نشست"); render();
        }
        if (libUp && libUp.files && libUp.files[0]) {
          var d = await readFile(libUp.files[0]);
          await api("/api/v1/admin/library", { method: "POST", body: {
            title: libUp.files[0].name.replace(/\.[^.]+$/, ""), mime: libUp.files[0].type, data: d } });
          toast("تصویر به کتابخانه اضافه شد"); render();
        }
      } catch (ex) { toast(ex.message, false); }
    });

    box.addEventListener("click", async function (e) {
      var pick = e.target.closest("[data-pick]");
      var urlBtn = e.target.closest("[data-url]");
      var clear = e.target.closest("[data-clear]");
      var libSave = e.target.closest("[data-lib-save]");
      var libDel = e.target.closest("[data-lib-del]");
      var libCrop = e.target.closest("[data-lib-crop]");
      var reset = e.target.closest("[data-reset]");
      try {
        if (reset) {
          var rk = reset.getAttribute("data-reset");
          var row = reset.closest("[data-key]");
          var slot = SITE_STATE.slots.find(function (x) { return x.key === rk; });
          if (slot && row) row.querySelector("[data-txt]").value = slot.default || "";
          await saveDraft({ [rk]: (slot && slot.default) || "" });
          toast("به متن اصلی برگشت"); return render();
        }
        if (pick) return pickFromLibrary(pick.getAttribute("data-pick"));
        if (urlBtn) {
          var u = prompt("نشانی کامل تصویر (https://…):");
          if (!u) return;
          await saveDraft({ [urlBtn.getAttribute("data-url")]: u.trim() });
          toast("پیش‌نویس ذخیره شد"); return render();
        }
        if (clear) {
          await saveDraft({ [clear.getAttribute("data-clear")]: "" });
          toast("جایگاه خالی شد"); return render();
        }
        if (libSave) {
          var card = libSave.closest("[data-lib]");
          var id = card.getAttribute("data-lib");
          await api("/api/v1/admin/library/" + encodeURIComponent(id), { method: "PATCH", body: {
            title: card.querySelector("[data-lib-title]").value,
            alt: card.querySelector("[data-lib-alt]").value,
            focal_x: Number(card.querySelector("[data-lib-fx]").value),
            focal_y: Number(card.querySelector("[data-lib-fy]").value),
          } });
          toast("ذخیره شد"); return render();
        }
        if (libCrop) {
          var cid = libCrop.closest("[data-lib]").getAttribute("data-lib");
          var cm = SITE_STATE.library.find(function (x) { return x.id === cid; });
          return openCrop(cm);
        }
        if (libDel) {
          var id2 = libDel.closest("[data-lib]").getAttribute("data-lib");
          if (!confirm("این تصویر از کتابخانه حذف شود؟")) return;
          await api("/api/v1/admin/library/" + encodeURIComponent(id2), { method: "DELETE" });
          toast("حذف شد"); return render();
        }
      } catch (ex) { toast(ex.message, false); }
    });


  }

  var RENDER = { dashboard: dashboard, users: users, events: events, registrations: registrations, settings: settings, faq: faq, legal: legal, audit: audit, news: newsAdmin, crm: crm, campaigns: campaigns, tickets: tickets, certificates: certificates, automation: automation, loyalty: loyalty, assistant: assistant, analysis: analysis, reports: reports, shop: shop, calls: callsAdmin, orgs: orgs, brands: brands, media: siteAdmin, branding: brandingAdmin };

  async function render() {
    if (!document.getElementById("panel-body")) shell();
    setTab();
    var box = document.getElementById("panel-body");
    box.innerHTML = '<p class="muted">در حال بارگذاری…</p>';
    try { await RENDER[state.tab](); }
    catch (ex) {
      if (ex.status === 401) { location.href = "/login"; return; }
      box.innerHTML = '<div class="card"><h3>دسترسی یا خطا</h3><p>' + esc(ex.message) + "</p></div>";
    }
  }

  document.addEventListener("DOMContentLoaded", async function () {
    try {
      var me = await api("/api/v1/me");
      state.me = me.user; state.csrf = me.csrf; state.perms = me.permissions || {};
      var first = TABS.filter(function (t) { return can(t.res, t.act); })[0];
      state.tab = (first || TABS[0]).key;
      shell(); render();
    } catch (ex) {
      if (ex.status === 401) {
        try {
          var h = await (await fetch("/api/v1/health")).json();
          loginView((h.data && h.data.admins) === 0);
        } catch (e) { loginView(false); }
      } else loginView(false);
    }
  });
})();
