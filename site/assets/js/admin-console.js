/* DAMA — کنسول مدیر کل: فرم‌ها، اعتبارسنجی، آمادگی، لاگ و خروجی */
(function () {
  "use strict";
  var A = window.DAMA_SETTINGS;
  if (!A) return;

  var state = A.load();
  var labels = A.LEGAL_LABELS;
  var LEGAL_KEYS = Object.keys(labels);

  function el(s, r) { return (r || document).querySelector(s); }
  function els(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function getPath(obj, path) {
    return path.split(".").reduce(function (o, k) { return o ? o[k] : undefined; }, obj);
  }
  function setPath(obj, path, value) {
    var parts = path.split("."), cur = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function fillForm(form) {
    els("[data-field]", form).forEach(function (f) {
      var v = getPath(state, f.getAttribute("data-field"));
      f.value = v === undefined || v === null ? "" : String(v);
      clearError(f);
    });
  }

  function fieldWrap(input) { return input.closest(".field") || input.closest("td"); }

  function setError(input, msg) {
    var w = fieldWrap(input);
    if (!w) return;
    w.classList.add("has-error");
    var e = w.querySelector(".error") || w.querySelector(".hint");
    if (e) { e.textContent = msg; e.classList.add("error"); }
    input.setAttribute("aria-invalid", "true");
  }
  function clearError(input) {
    var w = fieldWrap(input);
    if (!w) return;
    w.classList.remove("has-error");
    input.removeAttribute("aria-invalid");
    var e = w.querySelector(".error");
    if (e) e.textContent = "";
  }

  function collect(form) {
    var out = {};
    els("[data-field]", form).forEach(function (f) {
      var path = f.getAttribute("data-field");
      var v = String(f.value || "").trim();
      setPath(out, path, v);
    });
    return out;
  }

  function showSaved(key) {
    var s = el('[data-saved="' + key + '"]');
    if (!s) return;
    s.hidden = false;
    setTimeout(function () { s.hidden = true; }, 2000);
  }

  function errorBox(form) { return el("[data-form-error]", form); }

  /* ---------- اعتبارسنجی هر بخش ---------- */
  function validate(key, data) {
    var errs = [];
    function need(path, label) {
      var v = getPath(data, path);
      if (!v) errs.push([path, label + " الزامی است."]);
    }
    function check(path, label, fn, msg) {
      var v = getPath(data, path);
      if (v && !fn(v)) errs.push([path, label + " " + msg]);
    }

    if (key === "cms") {
      need("cms.model", "مدل CMS"); need("cms.owner", "مسئول تصمیم"); need("cms.decided_at", "تاریخ تصمیم");
    }
    if (key === "legal") {
      Object.keys(A.SITE_KEYS).forEach(function (site) {
        var used = {};
        A.SITE_KEYS[site].forEach(function (k) {
          var p = getPath(data, "legal.paths." + k);
          var r = getPath(data, "legal.redirects." + k);
          if (k !== "up_faq" && !p) { errs.push(["legal.paths." + k, "مسیر " + labels[k] + " الزامی است."]); return; }
          if (p && !A.isPath(p)) errs.push(["legal.paths." + k, "مسیر باید با / شروع شود و فاصله نداشته باشد."]);
          if (p) {
            var norm = p.replace(/\/+$/, "");
            if (used[norm]) errs.push(["legal.paths." + k, "این مسیر در همین دامنه با «" + labels[used[norm]] + "» تکراری است."]);
            else used[norm] = k;
          }
          if (r && !A.isPath(r)) errs.push(["legal.redirects." + k, "مسیر ریدایرکت نامعتبر است."]);
          if (r && r === p) errs.push(["legal.redirects." + k, "ریدایرکت به همان مسیر معنی ندارد."]);
        });
      });
    }
    if (key === "infra") {
      need("infra.dama_domain", "دامنهٔ اصلی"); need("infra.up_domain", "دامنهٔ داماپ");
      need("infra.host_provider", "ارائه‌دهندهٔ هاست"); need("infra.server_host", "میزبان سرور");
      need("infra.tls", "گواهی TLS"); need("infra.env", "محیط");
      check("infra.dama_domain", "دامنهٔ اصلی", A.isDomain, "معتبر نیست.");
      check("infra.up_domain", "دامنهٔ داماپ", A.isDomain, "معتبر نیست.");
      if (getPath(data, "infra.tls") && getPath(data, "infra.tls") !== "managed")
        errs.push(["infra.tls", "برای انتشار نهایی گواهی مدیریت‌شده لازم است."]);
    }
    if (key === "payment") {
      ["merchant_id", "provider", "acquiring_status"].forEach(function (f) {
        need("payment." + f, { merchant_id: "شناسهٔ پذیرنده", provider: "درگاه", acquiring_status: "وضعیت پذیرندگی" }[f]);
      });
      ["docs_url", "sandbox_url", "callback_url"].forEach(function (f) {
        need("payment." + f, { docs_url: "مستندات", sandbox_url: "sandbox", callback_url: "نشانی callback" }[f]);
        check("payment." + f, { docs_url: "مستندات", sandbox_url: "sandbox", callback_url: "callback" }[f], A.isUrl, "باید با http یا https شروع شود.");
      });
      if (getPath(data, "payment.acquiring_status") && getPath(data, "payment.acquiring_status") !== "approved")
        errs.push(["payment.acquiring_status", "تا تأیید بانک مهر، پرداخت واقعی فعال نمی‌شود."]);
    }
    if (key === "messaging") {
      ["sms_provider", "sms_sender", "email_provider", "email_from", "templates_ready"].forEach(function (f) {
        need("messaging." + f, { sms_provider: "ارائه‌دهندهٔ پیامک", sms_sender: "شمارهٔ فرستنده", email_provider: "ارائه‌دهندهٔ ایمیل", email_from: "ایمیل فرستنده", templates_ready: "تأیید قالب" }[f]);
      });
      check("messaging.email_from", "ایمیل فرستنده", A.isEmail, "معتبر نیست.");
    }
    if (key === "entity") {
      need("entity.legal_name", "نام حقوقی"); need("entity.reg_number", "شمارهٔ ثبت");
      need("entity.address", "نشانی قانونی"); need("entity.email", "ایمیل"); need("entity.phone", "شمارهٔ تماس");
      check("entity.email", "ایمیل", A.isEmail, "معتبر نیست.");
      check("entity.phone", "شمارهٔ تماس", A.isPhone, "معتبر نیست.");
      check("entity.website", "وب‌سایت", A.isUrl, "معتبر نیست.");
    }
    return errs;
  }

  function saveSection(key, form) {
    var data = collect(form);
    els("[data-field]", form).forEach(clearError);
    var box = errorBox(form);
    if (box) { box.textContent = ""; box.hidden = true; }
    var errs = validate(key, data);
    if (errs.length) {
      errs.forEach(function (e) {
        var f = form.querySelector('[data-field="' + e[0] + '"]');
        if (f) setError(f, e[1]);
      });
      var first = form.querySelector('[data-field="' + errs[0][0] + '"]');
      if (first) first.focus();
      if (box) { box.textContent = errs.length + " مورد نیازمند اصلاح است."; box.hidden = false; }
      return false;
    }

    var before = A.clone(state[key]);
    Object.keys(data[key]).forEach(function (k) {
      if (data[key][k] && typeof data[key][k] === "object") {
        state[key][k] = Object.assign({}, state[key][k], data[key][k]);
      } else state[key][k] = data[key][k];
    });
    A.log(state, "save", key, before, A.clone(state[key]));
    A.save(state);
    A.set(state);
    A.apply(state);
    renderAll();
    showSaved(key);
    return true;
  }

  /* ---------- نمایش وضعیت ---------- */
  function renderReadiness() {
    var r = A.readiness(state);
    var fill = el("[data-readiness-fill]");
    if (fill) fill.style.width = r.percent + "%";
    var txt = el("[data-readiness-text]");
    if (txt) txt.textContent = A.fa(r.done) + " از " + A.fa(r.total) + " بخش کامل — " + A.fa(r.percent) + "٪";
    var note = el("[data-readiness-note]");
    if (note) {
      note.textContent = r.ready
        ? "همهٔ موارد تکمیل است؛ انتشار نهایی از نظر این کنسول بلامانع است."
        : "انتشار نهایی مسدود است تا موارد ناقص تکمیل شوند.";
    }
    var banner = el("[data-readiness]");
    if (banner) banner.classList.toggle("is-ready", r.ready);

    r.items.forEach(function (i) {
      var chip = el('[data-status="' + i.key + '"]');
      if (!chip) return;
      if (!i.missing.length) {
        chip.textContent = "کامل";
        chip.className = "tag tag--ok";
      } else {
        chip.textContent = A.fa(i.missing.length) + " نیازمند تکمیل";
        chip.className = "tag tag--warn";
      }
      chip.title = i.missing.join(" · ");
    });
  }

  function renderLegalStates() {
    LEGAL_KEYS.forEach(function (k) {
      var chip = el('[data-path-state="' + k + '"]');
      var input = el('[data-field="legal.paths.' + k + '"]');
      if (!chip || !input) return;
      var v = String(input.value || "").trim();
      if (!v) { chip.textContent = k === "up_faq" ? "اختیاری" : "خالی"; chip.className = "tag"; }
      else if (!A.isPath(v)) { chip.textContent = "نامعتبر"; chip.className = "tag tag--warn"; }
      else { chip.textContent = "معتبر"; chip.className = "tag tag--ok"; }
    });

    var preview = el("[data-legal-preview]");
    if (preview) {
      preview.innerHTML = LEGAL_KEYS.map(function (k) {
        var p = getPath(state, "legal.paths." + k);
        var r = getPath(state, "legal.redirects." + k);
        return '<li><a class="ltr" href="' + A.esc(p || "#") + '">' + A.esc(p || "—") + "</a> — " + A.esc(labels[k]) +
          (r ? ' <span class="small muted">(از ' + A.esc(r) + ")</span>" : "") + "</li>";
      }).join("");
    }
  }

  function renderAudit() {
    var tb = el("[data-audit]");
    var count = el("[data-audit-count]");
    if (count) count.textContent = A.fa(state.audit.length) + " رکورد";
    if (!tb) return;
    if (!state.audit.length) {
      tb.innerHTML = '<tr><td colspan="5" class="muted">هنوز تغییری ثبت نشده است.</td></tr>';
      return;
    }
    tb.innerHTML = state.audit.slice().reverse().map(function (a) {
      function short(v) {
        if (v === null || v === undefined) return "—";
        var s = typeof v === "string" ? v : JSON.stringify(v);
        return s.length > 60 ? s.slice(0, 57) + "…" : s;
      }
      return "<tr><td class='num small ltr'>" + A.esc(a.at.slice(0, 16).replace("T", " ")) + "</td><td>" +
        A.esc(a.action) + "</td><td>" + A.esc(a.target) + "</td><td class='small muted'>" +
        A.esc(short(a.before)) + "</td><td class='small'>" + A.esc(short(a.after)) + "</td></tr>";
    }).join("");
  }

  function renderAll() {
    renderReadiness();
    renderLegalStates();
    renderAudit();
  }

  /* ---------- ناوبری ---------- */
  function goto(key) {
    els("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== key; });
    els("[data-goto]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-goto") === key)); });
    if (history.replaceState) history.replaceState(null, "", "#" + key);
  }

  /* ---------- آزمون مسیرها ---------- */
  function testPaths() {
    var out = el("[data-path-result]");
    var jobs = [];
    LEGAL_KEYS.forEach(function (k) {
      var p = getPath(state, "legal.paths." + k);
      var chip = el('[data-path-state="' + k + '"]');
      if (!p || !A.isPath(p)) return;
      jobs.push(fetch(p, { method: "HEAD" }).then(function (r) {
        return { k: k, status: r.status };
      }).catch(function () { return { k: k, status: 0 }; }));
    });
    if (!jobs.length) { if (out) out.textContent = "مسیر معتبری برای آزمون وجود ندارد."; return; }
    if (out) out.textContent = "در حال آزمون…";
    Promise.all(jobs).then(function (res) {
      var ok = 0;
      res.forEach(function (r) {
        var chip = el('[data-path-state="' + r.k + '"]');
        if (chip) {
          if (r.status >= 200 && r.status < 400) { chip.textContent = "دسترسی دارد"; chip.className = "tag tag--ok"; ok++; }
          else { chip.textContent = r.status ? "پاسخ " + A.fa(r.status) : "بدون پاسخ"; chip.className = "tag tag--warn"; }
        }
      });
      if (out) out.textContent = A.fa(ok) + " از " + A.fa(res.length) + " مسیر پاسخ داد. مسیرهای ۴۰۴ باید پیش از تغییر در سایت ساخته شوند.";
    });
  }

  /* ---------- خروجی و ورودی ---------- */
  function exportJson() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "dama-admin-settings.json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function importJson(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result || "{}"));
        if (!data || typeof data !== "object") throw new Error("bad");
        state = A.merge(A.DEFAULTS, data);
        A.log(state, "import", "all", null, "بازگردانی از فایل");
        A.save(state); A.set(state); A.apply(state);
        els("[data-section]").forEach(fillForm);
        renderAll();
        goto("audit");
      } catch (e) {
        alert("فایل JSON معتبر نیست.");
      }
    };
    reader.readAsText(file);
  }

  /* ---------- راه‌اندازی ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    els("[data-section]").forEach(function (form) {
      fillForm(form);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        saveSection(form.getAttribute("data-section"), form);
      });
      form.addEventListener("input", function (e) {
        if (e.target.matches("[data-field]")) { clearError(e.target); renderLegalStates(); }
      });
      form.addEventListener("change", function (e) {
        if (e.target.matches("[data-field]")) renderLegalStates();
      });
    });

    els("[data-goto]").forEach(function (b) {
      b.addEventListener("click", function () { goto(b.getAttribute("data-goto")); });
    });

    var test = el("[data-test-paths]");
    if (test) test.addEventListener("click", testPaths);
    var exp = el("[data-export]");
    if (exp) exp.addEventListener("click", exportJson);
    var impBtn = el("[data-import-btn]");
    var imp = el("[data-import]");
    if (impBtn && imp) {
      impBtn.addEventListener("click", function () { imp.click(); });
      imp.addEventListener("change", function () { if (imp.files && imp.files[0]) importJson(imp.files[0]); });
    }
    var reset = el("[data-reset]");
    if (reset) reset.addEventListener("click", function () {
      if (!confirm("همهٔ تنظیمات به مقدار پیش‌فرض بازگردد؟ لاگ تغییرات هم پاک می‌شود.")) return;
      state = A.reset();
      A.set(state); A.apply(state);
      els("[data-section]").forEach(fillForm);
      renderAll();
    });

    var start = (location.hash || "").replace("#", "");
    goto(el('[data-panel="' + start + '"]') ? start : "cms");
    renderAll();
  });
})();
