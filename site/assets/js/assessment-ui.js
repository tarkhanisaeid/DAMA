/* DAMAUp Smart Assessment — رابط کاربری پنل، داشبورد، بریف و فرم‌ها */
(function () {
  "use strict";
  var A = window.DAMA_ASSESS;
  if (!A) return;

  function esc(s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function el(sel, root) { return (root || document).querySelector(sel); }
  function els(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function state() { return A.getState(); }
  function current() { var st = state(); return A.activeAssessment(st); }
  function currentRows() { return A.rowsOf(current().id); }

  function bar(value, max, tone) {
    var p = max ? Math.max(0, Math.min(100, value / max * 100)) : 0;
    return '<span class="abar"><span class="abar__fill ' + (tone || "") + '" style="width:' + p.toFixed(1) + '%"></span></span>';
  }

  /* =========================================================
     داشبورد
     ========================================================= */
  function renderDashboard(root) {
    var a = current(), rows = currentRows();
    var agg = A.aggregate(rows, a.settings);

    var kpi = [
      ["ثبت‌نام اعلام‌شده", A.fa(agg.declared), ""],
      ["پاسخ معتبر", A.fa(agg.responses), ""],
      ["نرخ پوشش", A.pct(agg.coverage), agg.coverage !== null && agg.coverage >= 70 ? "ok" : "warn"],
      ["گروه‌بندی‌شده", A.fa(agg.groupTotal), ""]
    ];
    el("[data-kpis]", root).innerHTML = kpi.map(function (k) {
      return '<div class="kpi"><span class="kpi__k">' + k[0] + '</span><strong class="kpi__v ' + k[2] + '">' + k[1] + '</strong></div>';
    }).join("");

    el("[data-indicators]", root).innerHTML = agg.indicators.map(function (i) {
      return '<tr><td>' + i.label + '</td><td class="num">' + (i.mean === null ? "—" : A.fa(i.mean)) + '</td>' +
        '<td>' + bar(i.mean || 0, 100, (i.mean || 0) >= 60 ? "ok" : "") + '</td>' +
        '<td class="num muted">' + A.fa(i.count) + '</td></tr>';
    }).join("");

    el("[data-groups]", root).innerHTML = ["A", "B", "C", "D"].map(function (g) {
      var info = A.GROUP_INFO[g];
      var share = agg.groupShare[g];
      return '<div class="grp"><div class="grp__head"><span class="grp__badge grp__badge--' + g + '">' + g + '</span>' +
        '<strong>' + info.fa + '</strong><span class="muted num">' + A.fa(agg.groups[g]) + ' نفر · ' + A.pct(share) + '</span></div>' +
        bar(share || 0, 100, "g" + g) + '<p class="small muted">' + info.rec + '</p></div>';
    }).join("") + (agg.insufficient > 0
      ? '<div class="grp grp--na"><div class="grp__head"><span class="grp__badge">—</span><strong>دادهٔ ناکافی</strong>' +
        '<span class="muted num">' + A.fa(agg.insufficient) + ' نفر</span></div>' +
        '<p class="small muted">ارزیابی کوتاه در شروع رویداد برای این افراد برگزار شود.</p></div>' : "");

    var top = agg.priority.filter(function (p) { return p.weighted > 0; }).slice(0, 6);
    el("[data-priorities]", root).innerHTML = top.length ? top.map(function (p, i) {
      return '<tr><td class="num">' + A.fa(i + 1) + '</td><td>' + p.title + '</td>' +
        '<td class="num">' + A.fa(p.c1) + '</td><td class="num">' + A.fa(p.c2) + '</td><td class="num">' + A.fa(p.c3) + '</td>' +
        '<td>' + bar(p.weighted, top[0].weighted, "ok") + '</td><td class="num"><strong>' + A.fa(p.weighted) + '</strong></td></tr>';
    }).join("") : '<tr><td colspan="7" class="muted">هنوز اولویتی ثبت نشده است.</td></tr>';

    var post = [
      ["تغییر دانش هوش مصنوعی", agg.dAI, agg.dAIcount, "pt"],
      ["تغییر دانش محتوا", agg.dC, agg.dCcount, "pt"],
      ["تغییر تمرین عملی", agg.dPractical, agg.dPracticalCount, "pt"],
      ["رضایت کلی (از ۵)", agg.sat, agg.satCount, "of5"],
      ["نرخ تکمیل پروژه", agg.doneRate, agg.doneCount, "pct"]
    ];
    el("[data-post]", root).innerHTML = post.map(function (p) {
      var v = p[1] === null ? "—" : (p[3] === "pct" ? A.pct(p[1]) : A.fa(p[1]));
      var tone = p[1] === null ? "" : (p[3] === "pt" ? (p[1] > 0 ? "ok" : p[1] < 0 ? "bad" : "") : "");
      return '<tr><td>' + p[0] + '</td><td class="num ' + tone + '"><strong>' + v + '</strong></td>' +
        '<td class="num muted">' + A.fa(p[2]) + '</td></tr>';
    }).join("");

    el("[data-quality]", root).innerHTML = [
      ["دادهٔ ناقص مهارت", A.fa(agg.evidence["ناقص"]), "بدون هر ۹ مهارت، امتیاز ابزار محاسبه نمی‌شود"],
      ["خوداظهاری (بدون تمرین)", A.fa(agg.evidence["خوداظهاری"]), "پایهٔ امتیاز فقط خودارزیابی است"],
      ["همراه تمرین عملی", A.fa(agg.evidence["همراه تمرین"]), "اعتماد بیشتر به امتیاز مهارت"],
      ["بدون دستگاه یا فقط گوشی", A.fa(agg.deviceWeak), "تمرین گروهی یا ابزار موبایلی لازم است"],
      ["دسترسی محدود به حساب", A.fa(agg.accessWeak), "پیش از رویداد حساب‌ها آماده شود"]
    ].map(function (r) {
      return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td><td class="muted small">' + r[2] + '</td></tr>';
    }).join("");

    var recs = A.recommendations(agg);
    el("[data-recs]", root).innerHTML = recs.length ? recs.map(function (r) {
      return '<div class="card card--flat rec"><h3>' + esc(r.title) + '</h3>' +
        '<p class="small"><strong>شاهد:</strong> ' + esc(r.why) + '</p>' +
        '<p class="small"><strong>اقدام:</strong> ' + esc(r.action) + '</p></div>';
    }).join("") : '<p class="muted">برای این داده‌ها قاعدهٔ تصمیم فعالی برانگیخته نشد. تفسیر نهایی با مدیر آموزشی است.</p>';

    var titleEl = el("[data-ctx-title]", root);
    if (titleEl) titleEl.textContent = a.title;
    var metaEl = el("[data-ctx-meta]", root);
    if (metaEl) metaEl.textContent = a.org + " · " + a.date + " · " + a.module;
  }

  /* =========================================================
     پنل مدیریت
     ========================================================= */
  function renderAdmin(root) {
    var st = state(), a = current(), rows = currentRows();
    var agg = A.aggregate(rows, a.settings);

    el("[data-ctx-title]", root).textContent = a.title;
    el("[data-ctx-meta]", root).textContent = a.org + " · " + a.date;

    // انتخابگر رویداد
    var sel = el("[data-assessment-select]", root);
    if (sel) {
      sel.innerHTML = st.assessments.map(function (x) {
        return '<option value="' + esc(x.id) + '"' + (x.id === a.id ? " selected" : "") + '>' + esc(x.title) + '</option>';
      }).join("");
      sel.onchange = function () {
        var s = state(); s.activeId = sel.value; A.save(s); renderAdmin(root);
      };
    }

    // تنظیمات
    var s = a.settings;
    el("[data-setting-expected]", root).value = s.expected;
    el("[data-setting-threshold]", root).value = s.threshold;
    el("[data-setting-wk]", root).value = s.w_knowledge;
    el("[data-setting-ws]", root).value = s.w_self;
    el("[data-setting-wp]", root).value = s.w_practical;
    el("[data-setting-wt]", root).value = s.w_self_tool;

    // جدول پاسخ‌ها
    var tbody = el("[data-responses]", root);
    var sorted = agg.rows.slice().sort(function (x, y) {
      var gx = "ABCD".indexOf(x.d.group) < 0 ? 9 : "ABCD".indexOf(x.d.group);
      var gy = "ABCD".indexOf(y.d.group) < 0 ? 9 : "ABCD".indexOf(y.d.group);
      return gx - gy || (y.d.toolSkill || 0) - (x.d.toolSkill || 0);
    });
    tbody.innerHTML = sorted.map(function (x) {
      var d = x.d, r = x.r;
      var g = d.group === "NA" ? "—" : d.group;
      return '<tr>' +
        '<td class="ltr small">' + esc(r.id) + '</td>' +
        '<td><span class="grp__badge grp__badge--' + (d.group === "NA" ? "na" : d.group) + '">' + g + '</span></td>' +
        '<td class="num">' + A.fa(d.aiLit) + '</td>' +
        '<td class="num">' + A.fa(d.toolSkill) + '</td>' +
        '<td class="num">' + A.fa(d.contentKnow) + '</td>' +
        '<td class="num">' + A.fa(d.tech) + '</td>' +
        '<td class="small">' + esc(d.evidence) + '</td>' +
        '<td class="num">' + A.fa(d.sat) + '</td>' +
        '</tr>';
    }).join("") || '<tr><td colspan="8" class="muted">هنوز پاسخی ثبت نشده است.</td></tr>';

    el("[data-count]", root).textContent = A.fa(rows.length);
    el("[data-coverage]", root).textContent = A.pct(agg.coverage);
    el("[data-grouped]", root).textContent = A.fa(agg.groupTotal);

    var link = location.origin + location.pathname.replace(/admin\.html$/, "form.html") + "?a=" + encodeURIComponent(a.id);
    var linkEl = el("[data-form-link]", root);
    if (linkEl) linkEl.textContent = link;
    var copyBtn = el("[data-copy-link]", root);
    if (copyBtn) copyBtn.onclick = function () {
      if (navigator.clipboard) navigator.clipboard.writeText(link);
      copyBtn.textContent = "کپی شد";
      setTimeout(function () { copyBtn.textContent = "کپی لینک فرم"; }, 1600);
    };

    var csvBtn = el("[data-export]", root);
    if (csvBtn) csvBtn.onclick = function () { exportCsv(a, agg); };
  }

  function exportCsv(a, agg) {
    var head = ["id", "group", "ai_literacy", "tool_skill", "content_knowledge", "experience", "tech_readiness",
      "evidence", "priority_valid", "pre_ai", "pre_content", "post_ai", "post_content", "delta_ai", "delta_content",
      "practical_before", "practical_after", "delta_practical", "satisfaction", "project_done"];
    var lines = [head.join(",")];
    agg.rows.forEach(function (x) {
      var d = x.d, r = x.r;
      lines.push([r.id, d.group, d.aiLit, d.toolSkill, d.contentKnow, d.experience, d.tech, d.evidence,
        d.priorityValid, d.preAI, d.preC, d.postAI, d.postC, d.dAI, d.dC,
        r.PRACTICAL, (r.post || {}).PRACTICAL, d.dPractical, d.sat, d.done]
        .map(function (v) { return v === null || v === undefined ? "" : v; }).join(","));
    });
    var blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "damaup-assessment-" + a.id + ".csv";
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  /* =========================================================
     بریف مدرس
     ========================================================= */
  function renderBrief(root) {
    var a = current(), rows = currentRows();
    var agg = A.aggregate(rows, a.settings);
    var recs = A.recommendations(agg);

    el("[data-b-title]", root).textContent = a.title;
    el("[data-b-org]", root).textContent = a.org;
    el("[data-b-date]", root).textContent = a.date;
    el("[data-b-module]", root).textContent = a.module;
    el("[data-b-coverage]", root).textContent =
      A.fa(agg.declared) + " ثبت‌نام · " + A.fa(agg.responses) + " پاسخ · " + A.pct(agg.coverage);

    el("[data-b-indicators]", root).innerHTML = agg.indicators.map(function (i) {
      var verdict = i.mean === null ? "دادهٔ کافی نیست" :
        i.mean >= 70 ? "نقطهٔ قوت نسبی" : i.mean >= 50 ? "نیازمند تقویت" : "ضعف؛ اولویت آموزش";
      return '<tr><td>' + i.label + '</td><td class="num">' + A.fa(i.mean) + '</td><td>' + verdict + '</td></tr>';
    }).join("");

    el("[data-b-groups]", root).innerHTML = ["A", "B", "C", "D"].map(function (g) {
      return '<tr><td><strong>' + g + '</strong> — ' + A.GROUP_INFO[g].fa + '</td>' +
        '<td class="num">' + A.fa(agg.groups[g]) + '</td><td>' + A.GROUP_INFO[g].rec + '</td></tr>';
    }).join("") + (agg.insufficient
      ? '<tr><td>دادهٔ ناکافی</td><td class="num">' + A.fa(agg.insufficient) + '</td><td>ارزیابی کوتاه در شروع</td></tr>' : "");

    var top = agg.priority.filter(function (p) { return p.weighted > 0; }).slice(0, 3);
    el("[data-b-priorities]", root).innerHTML = top.length ? top.map(function (p, i) {
      return '<tr><td>اولویت ' + A.fa(i + 1) + '</td><td>' + p.title + '</td>' +
        '<td>امتیاز وزنی ' + A.fa(p.weighted) + ' — در برنامهٔ آموزشی زمان و تمرین اختصاصی بگیرد.</td></tr>';
    }).join("") : '<tr><td colspan="3" class="muted">اولویتی ثبت نشده است.</td></tr>';

    el("[data-b-recs]", root).innerHTML = recs.length ? recs.map(function (r) {
      return '<tr><td><strong>' + esc(r.title) + '</strong><br><span class="small muted">' + esc(r.why) + '</span></td>' +
        '<td>' + esc(r.action) + '</td></tr>';
    }).join("") : '<tr><td colspan="2" class="muted">قاعدهٔ تصمیم فعالی برانگیخته نشد.</td></tr>';

    el("[data-b-post]", root).innerHTML = [
      ["دانش هوش مصنوعی", agg.dAI, agg.dAIcount],
      ["دانش محتوا", agg.dC, agg.dCcount],
      ["تمرین عملی", agg.dPractical, agg.dPracticalCount]
    ].map(function (p) {
      return '<tr><td>' + p[0] + '</td><td class="num">' + (p[1] === null ? "—" : (p[1] > 0 ? "+" : "") + A.fa(p[1])) + '</td>' +
        '<td class="num muted">' + A.fa(p[2]) + ' جفت معتبر</td></tr>';
    }).join("") + '<tr><td>رضایت کلی</td><td class="num">' + A.fa(agg.sat) + ' از ۵</td><td class="num muted">' + A.fa(agg.satCount) + ' پاسخ</td></tr>' +
      '<tr><td>تکمیل پروژه</td><td class="num">' + A.pct(agg.doneRate) + '</td><td class="num muted">' + A.fa(agg.doneCount) + ' معتبر</td></tr>';

    var printBtn = el("[data-print]", root);
    if (printBtn) printBtn.onclick = function () { window.print(); };
  }

  /* =========================================================
     فرم‌ها
     ========================================================= */
  function formValue(form, name) {
    var checked = form.querySelector('input[type="radio"][name="' + name + '"]:checked');
    if (checked) return Number(checked.value);
    var f = form.elements[name];
    if (!f || f.type === "radio" || f.length > 1 && f.type === undefined) return null;
    var v = String(f.value || "").trim();
    if (v === "") return null;
    return isNaN(Number(v)) ? v : Number(v);
  }

  function collectPre(form) {
    var row = { id: A.uid("P") };
    ["AGE", "FIELD", "FREQ", "LIT_SELF", "CONTENT_SELF", "EXP", "DEVICE", "ACCESS", "INTERNET",
      "N1", "N2", "N3", "PRACTICAL"].forEach(function (k) { row[k] = formValue(form, k); });
    A.S_CODES.forEach(function (c) { row[c] = formValue(form, c); });
    ["A1", "A2", "A3", "A4", "C1", "C2", "C3", "C4"].forEach(function (k) { row[k] = formValue(form, k); });
    var barriers = els('input[name="BARRIERS"]:checked', form).map(function (x) { return x.value; });
    row.BARRIERS = barriers.join("، ");
    row.GOAL = formValue(form, "GOAL");
    row.ROLE = formValue(form, "ROLE");
    row.CREATED = new Date().toISOString();
    return row;
  }

  function collectPost(form) {
    var post = {};
    ["PA1", "PA2", "PA3", "PA4", "PC1", "PC2", "PC3", "PC4", "SAT", "DONE", "PRACTICAL"].forEach(function (k) {
      post[k] = formValue(form, k);
    });
    return post;
  }

  function bindForm(form, kind) {
    var success = el("[data-success]", form.parentNode) || el("[data-success]");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var errBox = el("[data-form-error]", form);
      var consent = form.querySelector('input[name="consent"]');
      if (consent && !consent.checked) {
        if (errBox) { errBox.textContent = "برای ثبت، رضایت پردازش اطلاعات را تأیید کنید."; errBox.hidden = false; }
        consent.focus();
        return;
      }
      var a = current();
      if (kind === "pre") {
        var row = collectPre(form);
        var need = [row.N1, row.N2, row.N3];
        if (need.some(function (x) { return x === null; })) {
          if (errBox) { errBox.textContent = "سه اولویت آموزشی را انتخاب کنید."; errBox.hidden = false; }
          return;
        }
        A.addResponse(a.id, row);
        form.hidden = true;
        if (success) {
          success.style.display = "block";
          var code = el("[data-participant-code]", success);
          if (code) code.textContent = row.id;
          success.setAttribute("tabindex", "-1");
          success.focus();
        }
      } else {
        var pid = formValue(form, "PARTICIPANT_ID");
        var post = collectPost(form);
        var st = state();
        var list = st.responses[a.id] || [];
        var target = list.filter(function (r) { return String(r.id).toLowerCase() === String(pid || "").toLowerCase(); })[0];
        if (target) {
          target.post = post;
          A.save(st);
          form.hidden = true;
          if (success) { success.style.display = "block"; success.focus(); }
        } else {
          if (errBox) {
            errBox.textContent = "کد شرکت‌کننده پیدا نشد. همان کدی را وارد کنید که در فرم پیش از رویداد دریافت کردید.";
            errBox.hidden = false;
          }
        }
      }
    });
  }

  /* =========================================================
     راه‌اندازی
     ========================================================= */
  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.getAttribute("data-assess-page");

    if (page === "dashboard") renderDashboard(document);
    if (page === "admin") {
      renderAdmin(document);
      var form = el("[data-settings-form]");
      if (form) form.addEventListener("submit", function (e) {
        e.preventDefault();
        var st = state(), a = A.activeAssessment(st);
        a.settings.expected = Number(el("[data-setting-expected]").value) || 0;
        a.settings.threshold = Number(el("[data-setting-threshold]").value) || 60;
        a.settings.w_knowledge = Number(el("[data-setting-wk]").value);
        a.settings.w_self = Number(el("[data-setting-ws]").value);
        a.settings.w_practical = Number(el("[data-setting-wp]").value);
        a.settings.w_self_tool = Number(el("[data-setting-wt]").value);
        A.save(st);
        renderAdmin(document);
        var msg = el("[data-saved]");
        if (msg) { msg.hidden = false; setTimeout(function () { msg.hidden = true; }, 2200); }
      });
      var reset = el("[data-reset]");
      if (reset) reset.onclick = function () {
        if (confirm("همهٔ پاسخ‌های نمایشی بازنشانی شود؟")) { A.resetDemo(); renderAdmin(document); }
      };
      var newBtn = el("[data-new-assessment]");
      if (newBtn) newBtn.onclick = function () {
        var title = prompt("عنوان رویداد جدید:");
        if (!title) return;
        var st = state();
        var id = A.uid("EV");
        st.assessments.push({
          id: id, title: title, org: "داماپ", module: "عمومی", date: "—",
          settings: Object.assign({}, A.DEFAULT_SETTINGS), status: "open"
        });
        st.responses[id] = [];
        st.activeId = id;
        A.save(st);
        renderAdmin(document);
      };
    }
    if (page === "brief") renderBrief(document);

    var pre = el("form[data-pre-form]");
    if (pre) bindForm(pre, "pre");
    var post = el("form[data-post-form]");
    if (post) bindForm(post, "post");

    // نمایش کد رویداد فعال در فرم‌ها
    els("[data-event-id]").forEach(function (n) { n.textContent = current().id; });
    els("[data-event-title]").forEach(function (n) { n.textContent = current().title; });
  });
})();
