/* هیوانو — اتصال صفحه‌های عمومی به محتوای منتشرشده.
   اگر API در دسترس نباشد (پیش‌نمایش استاتیک)، صفحه با همان محتوای پیش‌فرض می‌ماند.
   هیچ داده‌ای از کاربر ذخیره نمی‌شود. */
(function () {
  "use strict";

  var base = document.body.getAttribute("data-prefix") || "";
  if (!base) {
    var depth = location.pathname.split("/").filter(Boolean).length;
    if (location.pathname.endsWith(".html")) depth -= 1;
    base = "../".repeat(Math.max(0, depth));
  }

  function apply(data) {
    if (!data) return;
    var media = data.media || {};
    var texts = data.texts || {};

    Object.keys(media).forEach(function (key) {
      var src = media[key];
      if (!src) return;
      document.querySelectorAll('[data-media="' + key + '"]').forEach(function (el) {
        if (el.tagName === "IMG") {
          // اگر داخل <picture> باشد، نسخه‌های پاسخ‌گرا باید کنار بروند
          var pic = el.closest("picture");
          if (pic) pic.querySelectorAll("source").forEach(function (n) { n.remove(); });
          el.src = src;
          el.removeAttribute("srcset");
          return;
        }
        el.style.backgroundImage = 'url("' + src.replace(/"/g, '\\"') + '")';
        el.classList.add("has-media");
        if (el.parentElement) el.parentElement.classList.add("has-media");
      });
    });

    Object.keys(texts).forEach(function (key) {
      var value = texts[key];
      if (!value) return;
      document.querySelectorAll('[data-text="' + key + '"]').forEach(function (el) {
        el.textContent = value;
      });
    });
  }

  fetch(base + "api/v1/site", { headers: { Accept: "application/json" } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (j && j.data) apply(j.data); })
    .catch(function () { /* پیش‌نمایش استاتیک یا شبکهٔ قطع */ });
})();
