/* هیوانو — اتصال صفحه‌های عمومی به محتوای منتشرشده.
   در حالت عادی فقط مقدار منتشرشده را می‌خواند. با ?draft=1 و نشست مدیر،
   پیش‌نویس را برای پیش‌نمایش می‌آورد. در نبود API، صفحه با پیش‌فرض می‌ماند. */
(function () {
  "use strict";

  var base = document.body.getAttribute("data-prefix") || "";
  if (!base) {
    var depth = location.pathname.split("/").filter(Boolean).length;
    if (location.pathname.endsWith(".html")) depth -= 1;
    base = "../".repeat(Math.max(0, depth));
  }

  var params = new URLSearchParams(location.search);
  var isDraft = params.get("draft") === "1";
  var endpoint = isDraft ? base + "api/v1/admin/site/draft" : base + "api/v1/site";

  function applyMedia(media) {
    Object.keys(media).forEach(function (key) {
      var src = media[key];
      if (!src) return;
      document.querySelectorAll('[data-media="' + key + '"]').forEach(function (el) {
        if (el.tagName === "IMG") {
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
  }

  function applyTexts(texts) {
    Object.keys(texts).forEach(function (key) {
      var value = texts[key];
      if (!value) return;
      document.querySelectorAll('[data-text="' + key + '"]').forEach(function (el) {
        el.textContent = value;
      });
    });
  }

  /* ترتیب و نمایش بخش‌ها: عناصر را جابه‌جا می‌کند، DOM را بازنویسی نمی‌کند. */
  function applySections(sections) {
    if (!sections || !sections.length) return;
    var byKey = {};
    sections.forEach(function (s) { byKey[s.key] = s; });
    var nodes = {};
    document.querySelectorAll("[data-section]").forEach(function (el) {
      nodes[el.getAttribute("data-section")] = el;
    });
    var parent = null;
    sections.forEach(function (s) {
      var el = nodes[s.key];
      if (!el) return;
      if (!parent) parent = el.parentNode;
      if (s.visible === false) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      if (parent && el.parentNode === parent) parent.appendChild(el);
    });
    // بخش‌هایی که در تنظیمات نیامده‌اند، در جای خود می‌مانند.
    void byKey;
  }

  function apply(data) {
    if (!data) return;
    applyMedia(data.media || {});
    applyTexts(data.texts || {});
    applySections(data.sections);
    if (isDraft) {
      document.documentElement.setAttribute("data-preview", "draft");
      var bar = document.createElement("div");
      bar.className = "draft-bar";
      bar.innerHTML = "<strong>پیش‌نمایش پیش‌نویس</strong><span>این نسخه منتشر نشده است.</span>" +
        '<a href="' + location.pathname.replace(/\?.*$/, "") + '">دیدن نسخهٔ منتشرشده</a>';
      document.body.appendChild(bar);
    }
  }

  fetch(endpoint, { headers: { Accept: "application/json" }, credentials: "same-origin" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (j && j.data) apply(j.data); })
    .catch(function () { /* پیش‌نمایش استاتیک یا شبکهٔ قطع */ });
})();
