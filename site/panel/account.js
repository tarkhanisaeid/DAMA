/* حساب کاربری داما — ثبت‌نام، ورود و پروفایل اعضا */
(function () {
  "use strict";

  var root = document.getElementById("main");
  var state = { user: null, csrf: "", overview: null };

  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fa(n) {
    return String(n === null || n === undefined ? "—" : n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; });
  }
  function faDate(v) {
    var s = String(v || "").slice(0, 10);
    return s ? s.replace(/-/g, "/").replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }) : "—";
  }
  function toast(msg, bad) {
    var t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
    t.className = "toast " + (bad ? "toast--bad" : "toast--ok");
    t.textContent = msg; t.hidden = false;
    clearTimeout(t._h); t._h = setTimeout(function () { t.hidden = true; }, 3200);
  }
  async function api(path, opts) {
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    if (opts.method && opts.method !== "GET") headers["X-CSRF"] = state.csrf;
    var res = await fetch(path, {
      method: opts.method || "GET", headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: "same-origin",
    });
    var j = null;
    try { j = await res.json(); } catch (e) {}
    if (!res.ok) {
      var msg = (j && j.error && j.error.message) || "خطا در ارتباط با سرور";
      if (j && j.error && j.error.details) msg += " (" + j.error.details.map(function (d) { return d[1]; }).join("؛ ") + ")";
      var err = new Error(msg); err.status = res.status; throw err;
    }
    if (j.data && typeof j.data === "object" && j.meta) j.data.meta = j.meta;
    return j.data;
  }

  var STATUS = {
    pending: ["warn", "در انتظار پرداخت"], confirmed: ["ok", "تأییدشده"],
    cancelled: ["warn", "لغو‌شده"], waitlist: ["info", "فهرست انتظار"],
  };
  var TICKET = { open: "باز", pending: "در انتظار", answered: "پاسخ داده‌شده", resolved: "حل‌شده", closed: "بسته" };
  var TIER = { bronze: "برنزی", silver: "نقره‌ای", gold: "طلایی", platinum: "پلاتینیوم" };

  /* ---------------- مهمان: ثبت‌نام / ورود ---------------- */
  function guest(mode) {
    var isSignup = mode === "signup";
    root.innerHTML =
      '<div class="panel-card account-card">' +
      '<div class="panel-brand"><img src="/assets/brand/dama-logo-horizontal-black.png" alt="DAMA" height="38"></div>' +
      "<h1>" + (isSignup ? "ساخت حساب کاربری" : "ورود به حساب") + "</h1>" +
      '<p class="muted small">' + (isSignup
        ? "با ساخت حساب، ثبت‌نام‌های خود را پیگیری کنید، گواهی‌ها را ببینید و امتیاز باشگاه مشتریان بگیرید."
        : "برای دیدن ثبت‌نام‌ها، گواهی‌ها و امتیاز خود وارد شوید.") + "</p>" +
      '<div class="login-modes"><button type="button" data-mode="login" aria-pressed="' + (!isSignup) + '">ورود</button>' +
      '<button type="button" data-mode="signup" aria-pressed="' + isSignup + '">ثبت‌نام</button></div>' +
      '<form id="account-form" class="panel-form">' +
      (isSignup ? '<label>نام و نام خانوادگی<input name="name" required autocomplete="name"></label>' : "") +
      '<label>شمارهٔ موبایل<input name="phone" required inputmode="numeric" placeholder="09xxxxxxxxx" dir="ltr" autocomplete="tel"></label>' +
      (isSignup ? '<label>ایمیل (اختیاری)<input name="email" type="email" dir="ltr" autocomplete="email"></label>' : "") +
      '<label>رمز عبور<input name="password" type="password" required autocomplete="' + (isSignup ? "new-password" : "current-password") + '"></label>' +
      (isSignup ? '<label class="check-login"><input type="checkbox" name="consent" required><span>قوانین و سیاست حریم خصوصی داما را خوانده‌ام و می‌پذیرم.</span></label>' : "") +
      (isSignup ? '<label class="check-login"><input type="checkbox" name="marketing"><span>مایلم اخبار و پیشنهادهای داما را دریافت کنم. (اختیاری)</span></label>' : "") +
      '<button class="btn btn--primary btn--block" type="submit">' + (isSignup ? "ساخت حساب" : "ورود") + "</button>" +
      '<p class="error" data-err role="alert"></p></form>' +
      '<p class="small muted" style="margin-top:14px"><a href="/legal/privacy.html">حریم خصوصی</a> · <a href="/legal/terms.html">قوانین و شرایط استفاده</a> · <a href="/login">ورود کارکنان</a></p>' +
      "</div>";

    root.querySelector(".login-modes").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-mode]"); if (!b) return;
      guest(b.getAttribute("data-mode"));
    });

    document.getElementById("account-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var f = e.currentTarget, err = f.querySelector("[data-err]");
      err.textContent = "";
      var btn = f.querySelector("[type=submit]");
      btn.disabled = true;
      try {
        if (isSignup) {
          var out = await api("/api/v1/auth/register", { method: "POST", body: {
            name: f.name.value, phone: f.phone.value, email: f.email.value,
            password: f.password.value, consent: f.consent.checked, marketing: f.marketing.checked,
          } });
          state.user = out.user; state.csrf = out.csrf;
        } else {
          var res = await api("/api/v1/auth/login", { method: "POST", body: { phone: f.phone.value, password: f.password.value } });
          state.user = res.user; state.csrf = res.csrf;
        }
        await load();
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
      }
    });
  }

  /* ---------------- عضو: پروفایل ---------------- */
  function profile() {
    var o = state.overview || {};
    var u = o.user || state.user;
    var pts = o.points || { total: 0, tier: { key: "bronze", next: null } };
    var regs = o.registrations || [];
    var certs = o.certificates || [];
    var tickets = o.tickets || [];

    root.innerHTML =
      '<div class="panel-card account-card">' +
      '<div class="account-head"><div><span class="eyebrow">حساب کاربری</span><h1>' + esc(u.name) + "</h1>" +
      '<p class="small muted ltr">' + esc(u.phone) + (u.email ? " · " + esc(u.email) : "") + "</p></div>" +
      '<button class="btn btn--ghost btn--sm" id="logout">خروج</button></div>' +

      '<div class="kpis">' +
      '<div class="kpi"><span class="kpi__k">امتیاز باشگاه</span><strong class="kpi__v">' + fa(pts.total) + "</strong></div>" +
      '<div class="kpi"><span class="kpi__k">سطح</span><strong class="kpi__v">' + esc(TIER[pts.tier.key] || pts.tier.key) + "</strong></div>" +
      '<div class="kpi"><span class="kpi__k">ثبت‌نام‌ها</span><strong class="kpi__v">' + fa(regs.length) + "</strong></div>" +
      '<div class="kpi"><span class="kpi__k">گواهی‌ها</span><strong class="kpi__v">' + fa(certs.length) + "</strong></div></div>" +
      (pts.tier.next ? '<p class="small muted">' + fa(pts.tier.next.remaining) + " امتیاز تا سطح " + esc(TIER[pts.tier.next.key] || pts.tier.next.key) + "</p>" : "") +

      '<h2 style="margin-top:26px">ثبت‌نام‌های من</h2>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>رویداد</th><th>کد</th><th>وضعیت</th><th>تاریخ</th></tr></thead><tbody>' +
      (regs.length ? regs.map(function (r) {
        var st = STATUS[r.status] || ["", r.status];
        return "<tr><td>" + esc(r.event) + "</td><td class='ltr small'>" + esc(r.code) + "</td><td><span class='tag tag--" + st[0] + "'>" + st[1] +
          "</span></td><td class='small'>" + faDate(r.created_at) + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">هنوز در رویدادی ثبت‌نام نکرده‌اید. <a href="/up/events.html">رویدادها</a></td></tr>') + "</tbody></table></div>" +

      '<h2 style="margin-top:26px">گواهی‌های من</h2>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>عنوان</th><th>سریال</th><th>تاریخ</th><th>استعلام</th></tr></thead><tbody>' +
      (certs.length ? certs.map(function (c) {
        return "<tr><td>" + esc(c.title) + "</td><td class='ltr small'>" + esc(c.serial) + "</td><td class='small'>" + faDate(c.issued_at) +
          "</td><td>" + (c.revoked_at ? '<span class="tag tag--warn">باطل</span>' : '<a class="link-arrow" href="/verify/?code=' + encodeURIComponent(c.verify_code) + '">استعلام</a>') + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">هنوز گواهی‌ای صادر نشده است.</td></tr>') + "</tbody></table></div>" +

      '<h2 style="margin-top:26px">تیکت‌های من</h2>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>کد</th><th>موضوع</th><th>وضعیت</th><th>تاریخ</th></tr></thead><tbody>' +
      (tickets.length ? tickets.map(function (t) {
        return "<tr><td class='ltr small'>" + esc(t.code) + "</td><td>" + esc(t.subject) + "</td><td>" + esc(TICKET[t.status] || t.status) +
          "</td><td class='small'>" + faDate(t.created_at) + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">تیکتی ثبت نکرده‌اید. <a href="/support/">ثبت تیکت</a></td></tr>') + "</tbody></table></div>" +

      '<h2 style="margin-top:26px">ویرایش پروفایل</h2>' +
      '<form class="panel-form" id="profile-form"><div class="form-grid">' +
      '<label>نام و نام خانوادگی<input name="name" value="' + esc(u.name) + '" required></label>' +
      '<label>ایمیل<input name="email" type="email" dir="ltr" value="' + esc(u.email || "") + '"></label>' +
      '<div class="field field--full" style="justify-content:end"><button class="btn btn--primary" type="submit">ذخیره</button></div></div>' +
      '<p class="error" data-err role="alert"></p></form>' +

      '<h2 style="margin-top:22px">تغییر رمز</h2>' +
      '<form class="panel-form" id="pass-form"><div class="form-grid">' +
      '<label>رمز فعلی<input name="current_password" type="password" autocomplete="current-password" required></label>' +
      '<label>رمز جدید (حداقل ۱۰ نویسه)<input name="new_password" type="password" autocomplete="new-password" required></label>' +
      '<div class="field field--full" style="justify-content:end"><button class="btn btn--primary" type="submit">تغییر رمز</button></div></div>' +
      '<p class="error" data-err role="alert"></p></form>' +
      "</div>";

    document.getElementById("logout").addEventListener("click", async function () {
      try { await api("/api/v1/auth/logout", { method: "POST", body: {} }); } catch (e) {}
      state.user = null; state.overview = null; guest("login");
    });

    document.getElementById("profile-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var f = e.currentTarget;
      try {
        await api("/api/v1/me", { method: "PATCH", body: { name: f.name.value, email: f.email.value } });
        toast("پروفایل ذخیره شد"); await load();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });

    document.getElementById("pass-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var f = e.currentTarget;
      try {
        var out = await api("/api/v1/me", { method: "PATCH", body: {
          current_password: f.current_password.value, new_password: f.new_password.value,
        } });
        if (out.csrf) state.csrf = out.csrf;
        f.reset(); toast("رمز تغییر کرد");
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
  }

  async function load() {
    try {
      var me = await api("/api/v1/me");
      if (me.user.role !== "member") { location.href = "/panel/"; return; }
      state.user = me.user; state.csrf = me.csrf;
      state.overview = await api("/api/v1/me/overview");
      profile();
    } catch (ex) {
      if (ex.status === 401) { guest("login"); return; }
      root.innerHTML = '<div class="panel-card account-card"><h1>خطا</h1><p>' + esc(ex.message) + "</p></div>";
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var mode = new URLSearchParams(location.search).get("mode");
    load().then(function () { if (mode === "signup" && !state.user) guest("signup"); });
  });
})();
