/* چندزبانهٔ رابط عمومی — فارسی، انگلیسی و عربی.
   محتوای تحریریه از API با lang خوانده می‌شود؛ این فایل فقط رشته‌های رابط را ترجمه می‌کند. */
(function () {
  "use strict";
  var base = (document.body && document.body.getAttribute("data-prefix")) || "";
  var params = new URLSearchParams(location.search);
  var lang = (params.get("lang") || localStorage.getItem("dama_lang") || "fa").slice(0, 2);
  if (["fa", "en", "ar"].indexOf(lang) < 0) lang = "fa";
  var strings = {};

  function apply() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n]"), function (n) {
      var key = n.getAttribute("data-i18n");
      if (strings[key]) n.textContent = strings[key];
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n-placeholder]"), function (n) {
      var key = n.getAttribute("data-i18n-placeholder");
      if (strings[key]) n.placeholder = strings[key];
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-lang]"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === lang));
    });
  }

  function switcher() {
    if (document.querySelector("[data-lang-switch]")) return;
    var host = document.querySelector(".header-actions");
    if (!host) return;
    var box = document.createElement("div");
    box.className = "lang-switch";
    box.setAttribute("data-lang-switch", "");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "زبان");
    [["fa", "فا"], ["en", "EN"], ["ar", "ع"]].forEach(function (x) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-lang", x[0]);
      b.textContent = x[1];
      b.addEventListener("click", function () {
        localStorage.setItem("dama_lang", x[0]);
        var u = new URL(location.href);
        if (x[0] === "fa") u.searchParams.delete("lang"); else u.searchParams.set("lang", x[0]);
        location.href = u.toString();
      });
      box.appendChild(b);
    });
    host.insertBefore(box, host.firstChild);
  }

  document.addEventListener("DOMContentLoaded", function () {
    switcher();
    apply();
    if (lang === "fa") return;
    fetch(base + "api/v1/i18n/" + lang, { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (j) { strings = (j.data && j.data.strings) || {}; apply(); })
      .catch(function () { /* در نبود API، فارسی می‌ماند */ });
  });
})();
