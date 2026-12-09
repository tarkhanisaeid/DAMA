/* پنل هیوانو — تب‌های فاز ۳ و ۴ (فایل دوم) */
(function () {
  "use strict";
  var H = window.__HV;
  if (!H) return;
  var state = H.state, esc = H.esc, can = H.can, toast = H.toast, api = H.api,
      render = H.render, FA = H.FA;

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



  async function brandingAdmin() {
    var map = await api("/api/v1/branding");
    var box = document.getElementById("panel-body");
    var eco = map.ecosystems || {};
    box.innerHTML = '<div class="sec-head"><div><span class="eyebrow">هویت بصری</span><h2>رنگ اختصاصی زیست‌بوم‌ها</h2></div></div>' +
      '<p class="small muted">هر زیست‌بوم رنگ تأکید خودش را دارد. این رنگ روی عنوان، دکمه‌ها، نشانه‌ها و پس‌زمینهٔ ملایم صفحهٔ همان زیست‌بوم اعمال می‌شود.</p>' +
      '<form class="panel-card" id="branding-form"><div class="branding-grid">' +
      Object.keys(eco).map(function (k) {
        var v = eco[k] || {};
        return '<div class="branding-row"><strong>' + esc(ECO_FA[k] || k) + "</strong>" +
          '<label>رنگ اصلی<input type="color" name="accent_' + k + '" value="' + esc(v.accent || "#FCC026") + '"></label>' +
          '<label>رنگ ملایم<input type="color" name="soft_' + k + '" value="' + esc(v.soft || "#FDE3C2") + '"></label>' +
          '<span class="branding-swatch" style="background:' + esc(v.accent || "#FCC026") + '"></span></div>';
      }).join("") + "</div>" +
      (can("brand", "write") ? '<div style="margin-top:16px"><button class="btn btn--primary" type="submit">ذخیرهٔ رنگ‌ها</button></div>' : "") +
      '<p class="error" data-err role="alert"></p></form>';
    var f = document.getElementById("branding-form");
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault();
      var payload = { ecosystems: {} };
      Object.keys(eco).forEach(function (k) {
        payload.ecosystems[k] = { accent: f["accent_" + k].value, soft: f["soft_" + k].value };
      });
      try {
        await api("/api/v1/admin/branding", { method: "POST", body: payload });
        toast("رنگ‌ها ذخیره شد"); render();
      } catch (ex) { f.querySelector("[data-err]").textContent = ex.message; }
    });
    box.addEventListener("input", function (e) {
      var c = e.target.closest("input[type=color]"); if (!c) return;
      var sw = c.closest(".branding-row").querySelector(".branding-swatch");
      var acc = c.closest(".branding-row").querySelector("input[name^=accent_]");
      if (sw && acc) sw.style.background = acc.value;
    });
  }


  Object.assign(H.RENDER, {
    automation: automation, loyalty: loyalty, assistant: assistant, analysis: analysis,
    reports: reports, shop: shop, calls: callsAdmin, orgs: orgs, brands: brands,
    branding: brandingAdmin,
  });
})();
