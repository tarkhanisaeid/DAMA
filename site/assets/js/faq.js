/* پرسش‌های متداول — جست‌وجوی زنده روی پرسش و پاسخ + هم‌گام‌سازی با بانک پرسش پویا */
(function () {
  "use strict";
  var base = (document.body && document.body.getAttribute("data-prefix")) || "";
  var input = document.querySelector("[data-faq-search]");
  var empty = document.querySelector("[data-faq-empty]");

  function norm(s) {
    return String(s || "")
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
      .replace(/[ً-ٰٟـ]/g, "").replace(/‌/g, " ")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ").trim().toLowerCase();
  }

  function filter() {
    var q = norm(input ? input.value : "");
    var shown = 0;
    Array.prototype.forEach.call(document.querySelectorAll("[data-faq-group]"), function (group) {
      var visible = 0;
      Array.prototype.forEach.call(group.querySelectorAll(".faq-item"), function (item) {
        var hit = !q || norm(item.textContent).indexOf(q) >= 0;
        item.hidden = !hit;
        if (hit) visible++;
      });
      group.hidden = visible === 0;
      shown += visible;
      if (q && visible) {
        // باز کردن نتیجه‌ها برای دیدن سریع پاسخ
        Array.prototype.forEach.call(group.querySelectorAll(".faq-item:not([hidden])"), function (i) { i.open = true; });
      }
    });
    if (empty) empty.hidden = shown !== 0;
  }

  if (input) input.addEventListener("input", filter);

  /* اگر بانک پرسش پویا در دسترس بود، پرسش‌های تازه/ویرایش‌شده را جایگزین می‌کند. */
  async function sync() {
    try {
      var res = await fetch(base + "api/v1/faq", { headers: { Accept: "application/json" } });
      if (!res.ok) return;
      var j = await res.json();
      var items = (j.data || []).filter(function (x) { return x.published !== 0; });
      if (!items.length) return;
      var host = document.querySelector("[data-faq-list]");
      if (!host) return;
      var groups = {};
      items.forEach(function (x) { (groups[x.category] = groups[x.category] || []).push(x); });
      var html = Object.keys(groups).map(function (cat) {
        var rows = groups[cat].map(function (x) {
          return '<details class="faq-item"><summary><span class="faq-item__q">' + esc(x.question) +
            '</span></summary><div class="faq-item__a"><p>' + esc(x.answer) + "</p></div></details>";
        }).join("");
        return '<section class="faq-group" data-faq-group data-category="' + esc(cat) + '"><h2>' + esc(cat) +
          '</h2><div class="faq-list">' + rows + "</div></section>";
      }).join("");
      host.innerHTML = html;
      filter();
    } catch (e) { /* نسخهٔ استاتیک کافی است */ }
  }
  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  document.addEventListener("DOMContentLoaded", sync);
})();
