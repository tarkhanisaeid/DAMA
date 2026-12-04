/* رنگ اختصاصی هر زیست‌بوم — از تنظیمات داشبورد می‌آید و روی صفحه اعمال می‌شود */
(function () {
  "use strict";
  var base = (document.body && document.body.getAttribute("data-prefix")) || "";
  var eco = document.body.getAttribute("data-eco") || "";

  function hexToRgb(hex) {
    var m = /^#([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function apply(map) {
    var list = (map && map.ecosystems) || {};
    // متغیرهای سراسری برای کارت‌ها و نشانه‌ها
    Object.keys(list).forEach(function (slug) {
      var c = list[slug] || {};
      if (!hexToRgb(c.accent)) return;
      document.documentElement.style.setProperty("--eco-" + slug, c.accent);
      if (hexToRgb(c.soft)) document.documentElement.style.setProperty("--eco-" + slug + "-soft", c.soft);
    });
    if (!eco || !list[eco]) return;
    var c = list[eco];
    var rgb = hexToRgb(c.accent);
    if (!rgb) return;
    var root = document.documentElement.style;
    root.setProperty("--eco", c.accent);
    if (hexToRgb(c.soft)) root.setProperty("--eco-soft", c.soft);
    root.setProperty("--eco-rgb", rgb.join(", "));
    document.body.classList.add("eco-themed");
  }

  document.addEventListener("DOMContentLoaded", function () {
    fetch(base + "api/v1/branding", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.data) apply(j.data); })
      .catch(function () { /* رنگ‌های پیش‌فرض CSS */ });
  });
})();
