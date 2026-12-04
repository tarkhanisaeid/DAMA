/* پنل مدیریت داما — کلاینت بدون وابستگی */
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
    return j.data;
  }

  var TABS = [
    { key: "dashboard", title: "داشبورد", res: "report", act: "read" },
    { key: "users", title: "کاربران و نقش‌ها", res: "user", act: "list" },
    { key: "events", title: "رویدادها", res: "event", act: "read" },
    { key: "registrations", title: "ثبت‌نام‌ها", res: "registration", act: "read" },
    { key: "settings", title: "تنظیمات مدیر کل", res: "settings", act: "read" },
    { key: "faq", title: "پرسش‌های متداول", res: "faq", act: "read" },
    { key: "legal", title: "اسناد حقوقی", res: "legal", act: "read" },
    { key: "audit", title: "لاگ تغییرات", res: "audit", act: "read" }
  ];

  /* ---------------- ورود / راه‌اندازی ---------------- */
  function loginView(setup) {
    root.innerHTML =
      '<div class="panel-card">' +
      '<div class="panel-brand"><img src="/assets/brand/dama-logo-horizontal-black.png" alt="DAMA" height="38"></div>' +
      "<h1>" + (setup ? "راه‌اندازی اولیه" : "ورود به داماپ") + "</h1>" +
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
      '<a class="brand" href="/"><img src="/assets/brand/dama-logo-horizontal-black.png" alt="DAMA" height="34"></a>' +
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
      kpi("درآمد تأییدشده (ریال)", FA(s.revenue)) + "</div>";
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
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">داماپ</span><h2>رویدادها</h2></div></div>' +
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
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">داماپ</span><h2>ثبت‌نام‌ها</h2></div></div>' +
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
    infra: [["dama_domain", "دامنهٔ اصلی", "text"], ["up_domain", "دامنهٔ داماپ", "text"], ["host_provider", "ارائه‌دهندهٔ هاست", "select", ["self", "domestic", "foreign", "undecided"]], ["server_host", "میزبان سرور", "text"], ["ssh_user", "کاربر SSH", "text"], ["tls", "گواهی TLS", "select", ["managed", "self-signed", "pending", "none"]], ["env", "محیط", "select", ["staging", "production"]]],
    payment: [["provider", "درگاه", "select", ["bank-mehr", "other"]], ["merchant_id", "شناسهٔ پذیرنده", "text"], ["docs_url", "مستندات", "text"], ["sandbox_url", "sandbox", "text"], ["callback_url", "نشانی callback", "text"], ["acquiring_status", "وضعیت پذیرندگی", "select", ["pending", "approved", "rejected"]], ["refund_days", "مهلت بازگشت (روز)", "number"]],
    messaging: [["sms_provider", "ارائه‌دهندهٔ پیامک", "text"], ["sms_sender", "شمارهٔ فرستنده", "text"], ["email_provider", "ارائه‌دهندهٔ ایمیل", "text"], ["email_from", "ایمیل فرستنده", "text"], ["templates_ready", "قالب پیام‌ها", "select", ["yes", "no"]], ["notes", "یادداشت", "textarea"]],
    entity: [["legal_name", "نام کامل و ثبت‌شده", "text", "full"], ["reg_number", "شمارهٔ ثبت", "text"], ["national_id", "شناسهٔ ملی", "text"], ["address", "نشانی قانونی", "textarea", "full"], ["email", "ایمیل رسمی", "text"], ["phone", "تلفن", "text"], ["website", "وب‌سایت", "text"]]
  };
  var LEGAL_KEYS = [["dama_privacy", "حریم خصوصی داما"], ["dama_terms", "قوانین داما"], ["up_privacy", "حریم خصوصی داماپ"], ["up_terms", "قوانین داماپ"], ["up_refund", "لغو و بازگشت وجه"], ["up_faq", "پرسش‌های متداول"]];
  var SECTION_FA = { cms: "تصمیم CMS", infra: "دامنه و سرور", payment: "بانک مهر", messaging: "پیامک و ایمیل", entity: "هویت حقوقی", legal: "مسیرهای حقوقی" };

  async function settings() {
    var data = await api("/api/v1/settings");
    state.data = data;
    var box = document.getElementById("panel-body");
    var secs = ["cms", "legal", "infra", "payment", "messaging", "entity"];
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">مدیر کل</span><h2>تنظیمات</h2></div></div>' +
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
        toast("ذخیره شد");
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
        await api("/api/v1/admin/faq", { method: "POST", body: { category: f.category.value, question: f.question.value, answer: f.answer.value, sort_order: Number(f.sort_order.value), published: f.published.checked } });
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

  var RENDER = { dashboard: dashboard, users: users, events: events, registrations: registrations, settings: settings, faq: faq, legal: legal, audit: audit };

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
          loginView((h.data && h.data.users) === 0);
        } catch (e) { loginView(false); }
      } else loginView(false);
    }
  });
})();
