/* تصاویر قابل مدیریت — جایگزینی لوگو و تصاویر صفحه‌ها از داشبورد مدیر */
(function () {
  "use strict";
  var base = (document.body && document.body.getAttribute("data-prefix")) || "";
  var FALLBACK = {
    logo_header: base + "assets/brand/dama-logo-horizontal-black.png",
    logo_header_dark: base + "assets/brand/dama-logo-horizontal-white.png",
    logo_footer: base + "assets/brand/dama-logo-horizontal-white.png",
    logo_up: base + "assets/brand/damaup-logo-horizontal-color.png",
  };

  function apply(map) {
    Array.prototype.forEach.call(document.querySelectorAll("[data-media]"), function (el) {
      var key = el.getAttribute("data-media");
      var url = map[key];
      if (!url) {
        if (el.tagName === "IMG" && FALLBACK[key] && el.getAttribute("src") !== FALLBACK[key]) {
          el.setAttribute("src", FALLBACK[key]);
        }
        return;
      }
      if (el.tagName === "IMG") {
        if (el.getAttribute("src") !== url) el.setAttribute("src", url);
        el.removeAttribute("srcset");
      } else {
        el.style.backgroundImage = 'url("' + url.replace(/"/g, "%22") + '")';
        el.classList.add("has-media");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    fetch(base + "api/v1/media", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.data) apply(j.data); })
      .catch(function () { /* نسخهٔ استاتیک با تصاویر پیش‌فرض */ });
  });
})();
