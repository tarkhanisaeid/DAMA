/* HIVANU — رفتارهای مشترک: تم، منو، تب‌ها، فیلتر و اعتبارسنجی فرم‌ها.
   فرم‌ها در نسخهٔ استاتیک فقط سمت کاربر پردازش می‌شوند؛
   ثبت در پایگاه داده، اعلان و شماره پیگیری واقعی در نسخهٔ متصل به سرور انجام می‌شود. */
(function () {
  "use strict";

  /* ---------- حالت روشن / تیره ---------- */
  var root = document.documentElement;
  function applyTheme(t) {
    root.setAttribute("data-theme", t);
    try { localStorage.setItem("hivanu-theme", t); } catch (e) {}
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(t === "dark"));
      b.setAttribute("aria-label", t === "dark" ? "تغییر به حالت روشن" : "تغییر به حالت تیره");
    });
  }
  applyTheme(root.getAttribute("data-theme") || "light");
  document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });
  });

  /* ---------- مگامنوی زیست‌بوم‌ها ---------- */
  var trigger = document.querySelector("[data-menu-trigger]");
  var menu = document.querySelector("[data-menu]");
  function setMenu(open) {
    if (!menu || !trigger) return;
    menu.setAttribute("data-open", String(open));
    trigger.setAttribute("aria-expanded", String(open));
  }
  if (trigger && menu) {
    trigger.addEventListener("click", function (e) {
      e.stopPropagation();
      setMenu(menu.getAttribute("data-open") !== "true");
    });
    document.addEventListener("click", function (e) {
      if (!menu.contains(e.target) && !trigger.contains(e.target)) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.getAttribute("data-open") === "true") {
        setMenu(false);
        trigger.focus();
      }
    });
  }

  /* ---------- منوی موبایل ---------- */
  var toggle = document.querySelector("[data-nav-toggle]");
  var mobile = document.querySelector("[data-mobile-nav]");
  if (toggle && mobile) {
    toggle.addEventListener("click", function () {
      var open = mobile.getAttribute("data-open") === "true";
      mobile.setAttribute("data-open", String(!open));
      toggle.setAttribute("aria-expanded", String(!open));
      toggle.setAttribute("aria-label", !open ? "بستن منو" : "بازکردن منو");
      toggle.textContent = !open ? "✕" : "☰";
    });
  }

  /* ---------- تب‌های صفحهٔ رویداد ---------- */
  var tablist = document.querySelector("[data-tabs]");
  if (tablist) {
    var tabs = Array.prototype.slice.call(tablist.querySelectorAll("[role=tab]"));
    function select(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
    }
    tabs.forEach(function (t) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var i = tabs.indexOf(t), n = null;
        if (e.key === "ArrowLeft") n = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowRight") n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (n) { e.preventDefault(); n.focus(); select(n); }
      });
    });
  }

  /* ---------- زنجیرهٔ ارزش: انتخاب مرحله ---------- */
  var chain = document.querySelector("[data-chain]");
  if (chain) {
    var note = document.querySelector("[data-chain-note]");
    var steps = Array.prototype.slice.call(chain.querySelectorAll(".chain__step"));
    steps.forEach(function (step) {
      step.addEventListener("click", function () {
        var on = step.getAttribute("aria-pressed") === "true";
        steps.forEach(function (s) { s.setAttribute("aria-pressed", "false"); });
        step.setAttribute("aria-pressed", String(!on));
        if (note) note.textContent = on ? "" : (step.getAttribute("data-note") || "");
      });
    });
  }

  /* ---------- فیلتر فهرست رویدادها ---------- */
  var filterBar = document.querySelector("[data-filters]");
  if (filterBar) {
    var items = Array.prototype.slice.call(document.querySelectorAll("[data-event]"));
    var empty = document.querySelector("[data-empty]");
    filterBar.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-filter]");
      if (!btn) return;
      filterBar.querySelectorAll("button[data-filter]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      var filter = btn.getAttribute("data-filter");
      var visible = 0;
      items.forEach(function (item) {
        var show = filter === "all" || item.getAttribute("data-status") === filter;
        item.hidden = !show;
        if (show) visible++;
      });
      if (empty) empty.hidden = visible !== 0;
    });
  }

  /* ---------- انیمیشن ورود هنگام اسکرول ---------- */
  var reveals = document.querySelectorAll(".reveal");
  if (reveals.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ---------- اعتبارسنجی و ارسال فرم‌ها ---------- */
  var forms = document.querySelectorAll("form[data-dama-form]");
  forms.forEach(function (form) {
    var success = document.querySelector("[data-success]");
    var submit = form.querySelector("[type=submit]");

    function setError(field, message) {
      var wrap = field.closest(".field") || field.closest(".checks");
      if (!wrap) return;
      wrap.classList.add("has-error");
      var err = wrap.querySelector(".error");
      if (err) err.textContent = message;
      field.setAttribute("aria-invalid", "true");
    }

    function clearError(field) {
      var wrap = field.closest(".field") || field.closest(".checks");
      if (!wrap) return;
      wrap.classList.remove("has-error");
      field.removeAttribute("aria-invalid");
    }

    form.addEventListener("input", function (e) {
      if (e.target.matches("input, select, textarea")) clearError(e.target);
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var valid = true;
      var firstInvalid = null;

      form.querySelectorAll("[required]").forEach(function (field) {
        var ok = true;
        if (field.type === "checkbox") ok = field.checked;
        else ok = String(field.value || "").trim().length > 0;

        if (ok && field.type === "tel") ok = /^09\d{9}$/.test(field.value.replace(/[\s\-۰-۹]/g, function (d) {
          return d === "۰" ? "0" : d === "۱" ? "1" : d === "۲" ? "2" : d === "۳" ? "3" : d === "۴" ? "4" :
                 d === "۵" ? "5" : d === "۶" ? "6" : d === "۷" ? "7" : d === "۸" ? "8" : d === "۹" ? "9" : "";
        }));
        if (ok && field.type === "email") ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value);

        if (!ok) {
          valid = false;
          setError(field, field.type === "tel" ? "شماره موبایل را با ۱۱ رقم و با ۰۹ شروع کنید." :
                          field.type === "email" ? "ایمیل واردشده معتبر نیست." :
                          field.type === "checkbox" ? "برای ادامه، این مورد را تأیید کنید." :
                          "این فیلد الزامی است.");
          if (!firstInvalid) firstInvalid = field;
        }
      });

      if (!valid) {
        if (firstInvalid) firstInvalid.focus({ preventScroll: false });
        return;
      }

      if (submit) { submit.disabled = true; submit.dataset.label = submit.textContent; submit.textContent = "در حال ارسال…"; }

      // نسخهٔ استاتیک: شبیه‌سازی ارسال. در نسخهٔ متصل، POST به API جایگزین می‌شود.
      window.setTimeout(function () {
        var stamp = new Date();
        var id = "DAMA-" + String(stamp.getFullYear()).slice(2) +
          String(stamp.getMonth() + 1).padStart(2, "0") +
          String(stamp.getDate()).padStart(2, "0") + "-" +
          String(Math.floor(1000 + Math.random() * 9000));
        form.hidden = true;
        if (success) {
          success.style.display = "block";
          var code = success.querySelector("[data-tracking]");
          if (code) code.textContent = id;
          success.setAttribute("tabindex", "-1");
          success.focus();
        }
        if (submit) { submit.disabled = false; submit.textContent = submit.dataset.label || "ارسال"; }
      }, 650);
    });
  });
})();
