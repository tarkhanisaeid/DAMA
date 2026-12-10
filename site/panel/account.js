/* حساب کاربری هیوانو — ثبت‌نام، ورود و پروفایل اعضا */
(function () {
  "use strict";

  var root = document.getElementById("main");
  var globalBound = false;
  var state = { user: null, csrf: "", overview: null, consents: null, experience: [], guardian: null, suggestions: [] };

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


  /* ─────────── بلوک رضایت ثبت‌نام ───────────
     هر رضایت با تیک روشن، توضیح یک‌خطی و لینک شرایط. هیچ تیکی از پیش زده نیست. */
  function consentRow(name, title, desc, required) {
    return '<label class="consent-line">' +
      '<input type="checkbox" name="' + name + '"' + (required ? " required" : "") + '>' +
      '<span class="consent-line__body">' +
      '<span class="consent-line__title">' + esc(title) +
      (required ? ' <span class="tag tag--warn">لازم</span>' : ' <span class="tag">اختیاری</span>') +
      "</span>" +
      '<span class="consent-line__desc">' + esc(desc) + "</span>" +
      '<span class="consent-line__links"><a href="/legal/terms.html" target="_blank" rel="noopener">قوانین استفاده</a> · ' +
      '<a href="/legal/privacy.html" target="_blank" rel="noopener">حریم خصوصی</a></span>' +
      "</span></label>";
  }

  function consentBlock() {
    return '<div class="consent-block">' +
      '<p class="consent-block__title">پیش از ساخت حساب</p>' +
      consentRow("consent", "قوانین و حریم خصوصی",
        "شرایط استفاده و شیوهٔ نگهداری اطلاعات را خوانده‌ام و می‌پذیرم.", true) +
      '<p class="consent-block__hint">سه رضایت زیر جدا هستند. هر کدام را هر زمان از حساب خودت می‌توانی روشن یا خاموش کنی.</p>' +
      consentRow("consent_program", "شرکت در برنامه‌ها",
        "برای ثبت‌نام در کارگاه و رویداد لازم است.", false) +
      consentRow("consent_data", "پردازش داده",
        "برای گزارش‌های هیوارو و پیشنهاد مسیر لازم است.", false) +
      consentRow("consent_media", "تصویر و صدا",
        "برای استفاده از عکس و ویدئو در گزارش‌ها و انتشار.", false) +
      "</div>";
  }

  /* ---------------- مهمان: ثبت‌نام / ورود ---------------- */
  function guest(mode) {
    var isSignup = mode === "signup";
    root.innerHTML =
      '<div class="panel-card account-card">' +
      '<div class="panel-brand"><img src="/assets/brand/hivanu/logo-horizontal.png" alt="HIVANU" height="38"></div>' +
      "<h1>" + (isSignup ? "ساخت حساب کاربری" : "ورود به حساب") + "</h1>" +
      '<p class="muted small">' + (isSignup
        ? "یک حساب برای همهٔ بخش‌های هیوانو. با ساخت حساب، برنامه‌ها و مسیر علاقه‌ات را پیگیری می‌کنی."
        : "برای دیدن برنامه‌ها، مسیر علاقه و رضایت‌هایت وارد شو.") + "</p>" +
      '<div class="login-modes"><button type="button" data-mode="login" aria-pressed="' + (!isSignup) + '">ورود</button>' +
      '<button type="button" data-mode="signup" aria-pressed="' + isSignup + '">ثبت‌نام</button></div>' +
      '<form id="account-form" class="panel-form">' +
      (isSignup ? '<label>نام و نام خانوادگی<input name="name" required autocomplete="name"></label>' : "") +
      '<label>شمارهٔ موبایل<input name="phone" required inputmode="numeric" placeholder="09xxxxxxxxx" dir="ltr" autocomplete="tel"></label>' +
      (isSignup ? '<label>ایمیل (اختیاری)<input name="email" type="email" dir="ltr" autocomplete="email"></label>' : "") +
      (isSignup ? '<label>سال تولد (برای گروه سنی)<input name="birth_year" type="number" min="1920" max="2026" dir="ltr" placeholder="2012"></label>' : "") +
      '<label>رمز عبور<input name="password" type="password" required autocomplete="' + (isSignup ? "new-password" : "current-password") + '"></label>' +
      (isSignup ? consentBlock() : "") +
      (isSignup ? '<label class="check-login"><input type="checkbox" name="marketing"><span>مایلم خبرها و پیشنهادهای هیوانو را دریافت کنم. (اختیاری)</span></label>' : "") +
      '<button class="btn btn--primary btn--block" type="submit">' + (isSignup ? "ساخت حساب" : "ورود") + "</button>" +
      '<p class="error" data-err role="alert"></p></form>' +
      '<p class="small muted" style="margin-top:14px"><a href="/legal/privacy.html">حریم خصوصی</a> · <a href="/legal/terms.html">قوانین و شرایط استفاده</a></p>' +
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
            birth_year: f.birth_year.value ? Number(f.birth_year.value) : null,
            consent_program: f.consent_program.checked,
            consent_data: f.consent_data.checked, consent_media: f.consent_media.checked,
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
    var exp = state.experience || [];

    root.innerHTML =
      '<div class="panel-card account-card">' +
      '<div class="account-head"><div><span class="eyebrow">حساب کاربری</span><h1>' + esc(u.name) + "</h1>" +
      '<p class="small muted ltr">' + esc(u.phone) + (u.email ? " · " + esc(u.email) : "") + "</p></div>" +
      '<button class="btn btn--ghost btn--sm" id="logout">خروج</button></div>' +

      '<div class="kpis">' +
      '<div class="kpi"><span class="kpi__k">گروه سنی</span><strong class="kpi__v">' + esc(AGE_FA[u.age_group] || "—") + "</strong></div>" +
      '<div class="kpi"><span class="kpi__k">برنامه‌ها</span><strong class="kpi__v">' + fa(regs.length) + "</strong></div>" +
      '<div class="kpi"><span class="kpi__k">تجربه‌های ثبت‌شده</span><strong class="kpi__v">' + fa(exp.length) + "</strong></div>" +
      '<div class="kpi"><span class="kpi__k">گواهی‌ها</span><strong class="kpi__v">' + fa(certs.length) + "</strong></div></div>" +

      hivaroBlock() +
      experienceBlock() +
      consentsBlock() +
      guardianBlock() +
      suggestionsBlock() +

      '<h2 style="margin-top:26px">برنامه‌های من</h2>' +
      '<div class="table-wrap"><table class="atable"><thead><tr><th>رویداد</th><th>کد</th><th>وضعیت</th><th>تاریخ</th></tr></thead><tbody>' +
      (regs.length ? regs.map(function (r) {
        var st = STATUS[r.status] || ["", r.status];
        return "<tr><td>" + esc(r.event) + "</td><td class='ltr small'>" + esc(r.code) + "</td><td><span class='tag tag--" + st[0] + "'>" + st[1] +
          "</span></td><td class='small'>" + faDate(r.created_at) + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">هنوز در رویدادی ثبت‌نام نکرده‌اید. <a href="/hivamooz/programs/">برنامه‌ها</a></td></tr>') + "</tbody></table></div>" +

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

    bindAccountHandlers();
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


  var AGE_FA = { "10-12": "۱۰–۱۲", "13-15": "۱۳–۱۵", "16-18": "۱۶–۱۸", adult: "بزرگ‌سال" };
  var CONSENT_FA = {
    program: ["شرکت در برنامه‌ها", "برای ثبت‌نام در کارگاه و رویداد."],
    data: ["پردازش داده", "برای گزارش هیوارو و پیشنهاد مسیر؛ بدون فروش داده."],
    media: ["تصویر و صدا", "برای استفاده از عکس و ویدئو در گزارش و انتشار."],
  };


  function hivaroBlock() {
    var h = state.hivaro || { runs: [], reports: [], consent: false };
    var reports = h.reports || [];
    var latest = reports.length ? reports[0].report : null;

    if (!h.consent) {
      return '<h2 style="margin-top:26px">هیوارو</h2>' +
        '<div class="consent-row"><div><strong>پردازش داده برای هیوارو خاموش است</strong>' +
        '<p class="small muted">تا این رضایت را روشن نکنی، هیچ شاهد یا گزارشی ثبت نمی‌شود. ' +
        '<a href="/legal/privacy.html" target="_blank" rel="noopener">حریم خصوصی</a></p></div>' +
        '<button class="btn btn--primary btn--sm" data-consent="data" data-on="1">روشن می‌کنم</button></div>';
    }

    var ev = latest ? (latest.evidence || []).map(function (e) {
      return '<li><strong>' + esc(e.dimension_fa) + '</strong> — ' + esc(e.text) + '</li>';
    }).join("") : "";

    return '<h2 style="margin-top:26px">هیوارو</h2>' +
      '<p class="small muted">شواهد مأموریت‌ها. این‌ها استعداد یا شغل را تعیین نمی‌کنند و مقایسه با دیگران نیست.</p>' +
      (latest
        ? '<div class="hv-principle" style="margin-top:12px"><h3>آخرین گزارش · ' + esc(latest.mission_fa) + '</h3>' +
          '<p class="small muted">' + faDate(reports[0].at) + ' · ' + fa(latest.actions || 0) + ' کنش</p>' +
          '<ul class="footer-list" style="margin-top:8px">' + ev + '</ul>' +
          '<p class="small muted" style="margin-top:8px">' + esc(latest.note) + '</p></div>'
        : '<p class="small muted" style="margin-top:10px">هنوز مأموریتی کامل نکرده‌ای.</p>') +
      '<div class="hero__actions" style="margin-top:12px">' +
      '<a class="btn btn--primary btn--sm" href="/hivaro/play/">شروع یک مأموریت</a>' +
      '<button class="btn btn--ghost btn--sm" data-hivaro-purge>حذف همهٔ دادهٔ هیوارو</button></div>' +
      (h.runs && h.runs.length ? '<p class="small muted" style="margin-top:8px">' + fa(h.runs.length) + ' اجرا ثبت شده است.</p>' : "");
  }

  function experienceBlock() {
    var exp = state.experience || [];
    var rows = exp.length ? exp.map(function (x) {
      var kindFa = { experience: "تجربه", reflection: "بازتاب", evidence: "شاهد", next_step: "قدم بعدی" }[x.kind] || x.kind;
      return "<tr><td><span class='tag'>" + esc(kindFa) + "</span></td><td>" + esc(x.title) + "</td><td class='small'>" + faDate(x.at) + "</td></tr>";
    }).join("") : '<tr><td colspan="3" class="muted">هنوز تجربه‌ای ثبت نکرده‌ای.</td></tr>';
    return '<h2 style="margin-top:26px">پروندهٔ تجربه</h2>' +
      '<p class="small muted">تجربه، بازتاب و شاهد را اینجا ثبت کن. هر مورد می‌تواند خصوصی بماند یا برای والد نمایش داده شود.</p>' +
      '<form class="panel-form" id="exp-form" style="margin-top:10px"><div class="form-grid">' +
      '<label>نوع<select name="kind"><option value="experience">تجربه</option><option value="reflection">بازتاب</option><option value="evidence">شاهد</option><option value="next_step">قدم بعدی</option></select></label>' +
      '<label>عنوان<input name="title" required></label>' +
      '<label>نمایش برای<select name="visibility"><option value="private">فقط خودم</option><option value="guardian">والد</option><option value="shared">اشتراک</option></select></label>' +
      '<label class="field--full">توضیح<textarea name="body" rows="2"></textarea></label>' +
      '<div class="field" style="justify-content:end"><button class="btn btn--primary btn--sm" type="submit">ثبت</button></div></div></form>' +
      '<div class="table-wrap" style="margin-top:10px"><table class="atable"><thead><tr><th>نوع</th><th>عنوان</th><th>تاریخ</th></tr></thead><tbody>' + rows + "</tbody></table></div>";
  }

  function consentsBlock() {
    var c = (state.consents && state.consents.consents) || {};
    return '<h2 style="margin-top:26px">رضایت‌های من</h2>' +
      '<p class="small muted">هر سه جدا هستند و اثرشان فوری است. اگر رضایت «پردازش داده» خاموش باشد، ' +
      'هیوارو هیچ شاهدی ثبت نمی‌کند. <a href="/legal/privacy.html" target="_blank" rel="noopener">حریم خصوصی</a> · ' +
      '<a href="/legal/terms.html" target="_blank" rel="noopener">قوانین</a></p>' +
      '<div class="consent-list">' + Object.keys(CONSENT_FA).map(function (k) {
        var on = c[k] && c[k].granted;
        return '<div class="consent-row"><div>' +
          '<strong>' + esc(CONSENT_FA[k][0]) + '</strong>' +
          '<p class="small muted">' + esc(CONSENT_FA[k][1]) + ' ' +
          '<a href="/legal/privacy.html" target="_blank" rel="noopener">جزئیات</a></p></div>' +
          '<span class="consent-row__state">' + (on ? "روشن" : "خاموش") + '</span>' +
          '<button class="btn btn--' + (on ? "ghost" : "primary") + ' btn--sm" data-consent="' + k + '" data-on="' + (on ? "0" : "1") + '">' +
          (on ? "پس می‌گیرم" : "روشن می‌کنم") + "</button></div>";
      }).join("") + "</div>";
  }

  function guardianBlock() {
    var g = state.guardian || { children: [], guardians: [] };
    var kids = (g.children || []).filter(function (x) { return x.status !== "revoked"; }).map(function (x) {
      var st = x.status === "active" ? '<span class="tag tag--ok">فعال</span>' : '<span class="tag tag--warn">در انتظار</span>';
      return "<tr><td>" + esc(x.name) + "</td><td>" + st + "</td><td class='ltr small'>" + (x.status === "pending" ? esc(x.code) : "—") + "</td>" +
        "<td><button class='btn btn--ghost btn--sm' data-overview='" + x.id + "'" + (x.status === "active" ? "" : " disabled") + ">گزارش</button> " +
        '<button class="btn btn--ghost btn--sm" data-unlink="' + x.id + '">قطع</button></td></tr>';
    }).join("");
    var parents = (g.guardians || []).filter(function (x) { return x.status !== "revoked"; }).map(function (x) {
      return "<li>" + esc(x.name) + " — " + (x.status === "active" ? "فعال" : "در انتظار") + "</li>";
    }).join("");
    return '<h2 style="margin-top:26px">پیوند والد و فرزند</h2>' +
      '<p class="small muted">والد گزارش و رضایت‌ها را می‌بیند، نه پاسخ خام و یادداشت خصوصی.</p>' +
      '<div class="form-grid" style="margin-top:10px">' +
      '<form class="panel-form" id="invite-form"><label>شمارهٔ موبایل فرزند<input name="child_phone" required dir="ltr" placeholder="09xxxxxxxxx"></label>' +
      '<button class="btn btn--primary btn--sm" type="submit" style="margin-top:8px">ساخت کد پیوند</button></form>' +
      '<form class="panel-form" id="accept-form"><label>کد پیوند (اگر فرزند هستی)<input name="code" dir="ltr" placeholder="XXXXXX"></label>' +
      '<button class="btn btn--ghost btn--sm" type="submit" style="margin-top:8px">پذیرش پیوند</button></form></div>' +
      (kids ? '<div class="table-wrap" style="margin-top:10px"><table class="atable"><thead><tr><th>فرزند</th><th>وضعیت</th><th>کد</th><th></th></tr></thead><tbody>' + kids + "</tbody></table></div>" : "") +
      (parents ? '<p class="small" style="margin-top:10px"><strong>والد من:</strong></p><ul class="footer-list">' + parents + "</ul>" : "") +
      '<div id="child-overview"></div>';
  }

  function childOverview(d) {
    var c = d.child || {};
    var cf = { program: "شرکت در برنامه", data: "پردازش داده", media: "تصویر و انتشار" };
    var cs = (d.consents || []).map(function (x) {
      var on = x.granted && !x.revoked_at;
      return "<li>" + esc(cf[x.kind] || x.kind) + ": " + (on ? "داده شده" : "لغو شده") + "</li>";
    }).join("");
    var sh = (d.shared_entries || []).map(function (x) {
      var kf = { experience: "تجربه", reflection: "بازتاب", evidence: "شاهد", next_step: "قدم بعدی" }[x.kind] || x.kind;
      return "<tr><td>" + esc(kf) + "</td><td>" + esc(x.title) + "</td><td class='small'>" + faDate(x.at) + "</td></tr>";
    }).join("");
    var r = d.registrations || {};
    return '<div class="hv-principle" style="margin-top:14px"><h3>گزارش ' + esc(c.name) + " · گروه " + esc(AGE_FA[c.age_group] || "—") + "</h3>" +
      '<p class="small muted">پاسخ خام و یادداشت خصوصی نوجوان نمایش داده نمی‌شود.</p>' +
      "<p>برنامه‌ها: " + fa(r.total || 0) + " ثبت‌نام · " + fa(r.confirmed || 0) + " تأییدشده</p>" +
      (cs ? '<p class="small"><strong>رضایت‌ها:</strong></p><ul class="footer-list">' + cs + "</ul>" : "") +
      (sh ? '<div class="table-wrap" style="margin-top:10px"><table class="atable"><thead><tr><th>نوع</th><th>عنوان</th><th>تاریخ</th></tr></thead><tbody>' + sh + "</tbody></table></div>"
          : '<p class="small muted">هنوز موردی برای اشتراک با والد ثبت نشده است.</p>') + "</div>";
  }

  function suggestionsBlock() {
    var list = state.suggestions || [];
    if (!list.length) return "";
    return '<h2 style="margin-top:26px">پیشنهاد بعدی</h2>' +
      '<p class="small muted">پیشنهادها احتمالی‌اند و جای آزمون تشخیصی یا تعیین شغل را نمی‌گیرند.</p>' +
      list.slice(0, 3).map(function (s) {
        var alts = Array.isArray(s.alternatives) ? s.alternatives : [];
        return '<div class="hv-principle" style="margin-top:10px"><h3>' + esc(s.title) + "</h3><p>" + esc(s.reason) + "</p>" +
          '<p class="small muted">اطمینان: ' + esc({ low: "کم", medium: "متوسط", high: "بالا" }[s.confidence] || s.confidence) +
          (alts.length ? " · گزینه‌های دیگر: " + esc(alts.join("، ")) : "") + "</p></div>";
      }).join("");
  }

  function bindAccountHandlers() {
    var expForm = document.getElementById("exp-form");
    if (expForm) expForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/me/experience", { method: "POST", body: {
          kind: expForm.kind.value, title: expForm.title.value, body: expForm.body.value, visibility: expForm.visibility.value,
        } });
        toast("ثبت شد"); await load();
      } catch (ex) { toast(ex.message, false); }
    });
    var inv = document.getElementById("invite-form");
    if (inv) inv.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        var out = await api("/api/v1/me/guardian/invite", { method: "POST", body: { child_phone: inv.child_phone.value } });
        toast("کد پیوند: " + (out.code || "—")); await load();
      } catch (ex) { toast(ex.message, false); }
    });
    var acc = document.getElementById("accept-form");
    if (acc) acc.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        await api("/api/v1/me/guardian/accept", { method: "POST", body: { code: acc.code.value } });
        toast("پیوند برقرار شد"); await load();
      } catch (ex) { toast(ex.message, false); }
    });
    if (globalBound) return;
    globalBound = true;
    root.addEventListener("click", async function (e) {
      var c = e.target.closest("[data-consent]");
      var u = e.target.closest("[data-unlink]");
      var ov = e.target.closest("[data-overview]");
      try {
        if (c) {
          await api("/api/v1/me/consents", { method: "POST", body: { kind: c.getAttribute("data-consent"), granted: c.getAttribute("data-on") === "1" } });
          toast("رضایت به‌روز شد"); await load();
        }
        if (u) {
          await api("/api/v1/me/guardian/" + u.getAttribute("data-unlink"), { method: "DELETE" });
          toast("پیوند قطع شد"); await load();
        }
        if (e.target.closest("[data-hivaro-purge]")) {
          if (!confirm("همهٔ اجراها، شواهد و گزارش‌های هیوارو پاک شوند؟ این کار برگشت‌پذیر نیست.")) return;
          await api("/api/v1/me/hivaro", { method: "DELETE" });
          toast("دادهٔ هیوارو پاک شد"); await load();
          return;
        }
        if (ov) {
          var d = await api("/api/v1/me/guardian/" + ov.getAttribute("data-overview") + "/overview");
          document.getElementById("child-overview").innerHTML = childOverview(d);
        }
      } catch (ex) { toast(ex.message, false); }
    });
  }

  async function load() {
    try {
      var me = await api("/api/v1/me");
      if (me.user.role !== "member") { location.href = "/panel/"; return; }
      state.user = me.user; state.csrf = me.csrf;
      state.overview = await api("/api/v1/me/overview");
      state.consents = await api("/api/v1/me/consents").catch(function () { return null; });
      state.experience = await api("/api/v1/me/experience").catch(function () { return []; });
      state.guardian = await api("/api/v1/me/guardian").catch(function () { return { children: [], guardians: [] }; });
      state.suggestions = await api("/api/v1/me/suggestions").catch(function () { return []; });
      state.hivaro = await api("/api/v1/me/hivaro").catch(function () { return null; });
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
