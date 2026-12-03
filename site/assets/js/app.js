/* DAMA — رفتارهای مشترک: منو، فیلتر رویدادها و اعتبارسنجی فرم‌ها.
   فرم‌ها در این نسخهٔ استاتیک فقط سمت کاربر پردازش می‌شوند؛
   ثبت در دیتابیس، اعلان و شماره پیگیری واقعی در نسخهٔ متصل به سرور انجام می‌شود. */
(function () {
  "use strict";

  /* ---------- Dropdown منوی اکوسیستم‌ها ---------- */
  var trigger = document.querySelector("[data-menu-trigger]");
  var menu = document.querySelector("[data-menu]");
  if (trigger && menu) {
    trigger.addEventListener("click", function () {
      var open = menu.getAttribute("data-open") === "true";
      menu.setAttribute("data-open", String(!open));
      trigger.setAttribute("aria-expanded", String(!open));
    });
    document.addEventListener("click", function (e) {
      if (!menu.contains(e.target) && e.target !== trigger) {
        menu.setAttribute("data-open", "false");
        trigger.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        menu.setAttribute("data-open", "false");
        trigger.setAttribute("aria-expanded", "false");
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
    });
  }

  /* ---------- فیلتر سادهٔ فهرست رویدادها ---------- */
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

  /* ---------- اعتبارسنجی و ارسال فرم‌ها ---------- */
  var forms = document.querySelectorAll("form[data-dama-form]");
  forms.forEach(function (form) {
    var success = document.querySelector("[data-success]");
    var submit = form.querySelector("[type=submit]");

    function setError(field, message) {
      var wrap = field.closest(".field");
      if (!wrap) return;
      wrap.classList.add("has-error");
      var err = wrap.querySelector(".error");
      if (err) err.textContent = message;
      field.setAttribute("aria-invalid", "true");
    }

    function clearError(field) {
      var wrap = field.closest(".field");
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

        if (ok && field.type === "tel") ok = /^09\d{9}$/.test(field.value.replace(/\s|-/g, ""));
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
