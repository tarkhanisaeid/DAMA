/* اخبار داما — خواندن از بانک مرکزی محتوا با بازگشت امن در نسخهٔ استاتیک */
(function () {
  "use strict";
  var base = (document.body && document.body.getAttribute("data-prefix")) || "";
  var lang = new URLSearchParams(location.search).get("lang") || "";
  var ECO_FA = { lab: "داما لب", studio: "داما استودیو", see: "داما سی", fund: "داما فاند", shop: "داما شاپ", zi: "داما زی", global: "داما گلوبال", up: "داماپ", land: "داما لند" };
  var TONE = { "فراخوان": "gold", "رویداد": "info", "بین‌المللی": "ok", "محصول": "mint", "مسابقه": "mauve", "تجربه": "sage" };

  function esc(s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function faDate(v) {
    var s = String(v || "").slice(0, 10);
    return s ? s.replace(/-/g, "/").replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }) : "";
  }
  function card(n) {
    var ecos = (n.ecosystems || []).map(function (k) { return ECO_FA[k] || k; }).join("، ");
    var tone = TONE[n.category] || "info";
    var media = n.cover_url
      ? '<img src="' + esc(n.cover_url) + '" alt="' + esc(n.title) + '" loading="lazy">'
      : '<div class="media-panel mp--gold" style="height:100%"><span class="media-panel__latin">DAMA</span><span class="media-panel__tag">' + esc(n.category || "خبر") + "</span></div>";
    return '<a class="news-card reveal is-in" href="' + base + 'news/article.html?slug=' + encodeURIComponent(n.slug) + '">' +
      '<div class="news-card__media">' + media + "</div>" +
      '<div class="news-card__body"><div class="card__meta"><span class="tag tag--' + tone + '">' + esc(n.category || "خبر") + "</span>" +
      (faDate(n.published_at) ? '<span class="tag">' + faDate(n.published_at) + "</span>" : "") + "</div>" +
      "<h3>" + esc(n.title) + "</h3><p>" + esc(n.summary || "") + "</p>" +
      (ecos ? '<p class="small muted">' + esc(ecos) + "</p>" : "") +
      '<span class="link-arrow">ادامهٔ مطلب</span></div></a>';
  }

  async function getJson(url) {
    var res = await fetch(url, { headers: { Accept: "application/json" }, credentials: "same-origin" });
    if (!res.ok) throw new Error("http");
    var j = await res.json();
    if (j.error) throw new Error(j.error.message || "error");
    return j.data;
  }

  function fallback(box, ecosystem) {
    var name = ecosystem ? (ECO_FA[ecosystem] || ecosystem) : "داما";
    box.innerHTML = '<div class="empty-state" style="grid-column:1/-1">' +
      "<p>اخبار " + esc(name) + " پس از اتصال سامانهٔ محتوا در همین بخش نمایش داده می‌شود.</p>" +
      '<p class="small muted">این صفحه در نسخهٔ پیش‌نمایش استاتیک است؛ بانک اخبار در پنل مدیریت، برگهٔ «اخبار» مدیریت می‌شود.</p></div>';
  }

  async function list(box, ecosystem, limit) {
    var q = [];
    if (ecosystem) q.push("ecosystem=" + encodeURIComponent(ecosystem));
    if (limit) q.push("limit=" + limit);
    if (lang) q.push("lang=" + encodeURIComponent(lang));
    try {
      var data = await getJson(base + "api/v1/news" + (q.length ? "?" + q.join("&") : ""));
      if (!data.length) {
        box.innerHTML = '<div class="empty-state" style="grid-column:1/-1">هنوز خبر منتشرشده‌ای در این بخش وجود ندارد.</div>';
        return;
      }
      box.innerHTML = data.map(card).join("");
    } catch (e) {
      fallback(box, ecosystem);
    }
  }

  async function article(box) {
    var slug = new URLSearchParams(location.search).get("slug") || "";
    if (!slug) { box.innerHTML = '<div class="empty-state">کد خبر در آدرس وجود ندارد.</div>'; return; }
    try {
      var n = await getJson(base + "api/v1/news/" + encodeURIComponent(slug) + (lang ? "?lang=" + encodeURIComponent(lang) : ""));
      var crumb = document.querySelector("[data-news-crumb]");
      if (crumb) crumb.textContent = n.title;
      var ecos = (n.ecosystems || []).map(function (k) { return ECO_FA[k] || k; }).join("، ");
      box.innerHTML = '<div class="card__meta"><span class="tag tag--' + (TONE[n.category] || "info") + '">' + esc(n.category || "خبر") + "</span>" +
        (faDate(n.published_at) ? '<span class="tag">' + faDate(n.published_at) + "</span>" : "") +
        (ecos ? '<span class="tag">' + esc(ecos) + "</span>" : "") + "</div>" +
        "<h1>" + esc(n.title) + "</h1>" +
        '<p class="lead">' + esc(n.summary || "") + "</p>" +
        '<div class="prose">' + (String(n.body || "").split(/\n{2,}/).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") || '<p class="muted">متن کامل این خبر هنوز منتشر نشده است.</p>') + "</div>";
      document.title = n.title + " | DAMA GROUP";
    } catch (e) {
      box.innerHTML = '<div class="empty-state"><p>این خبر در دسترس نیست.</p><p class="small muted">ممکن است هنوز منتشر نشده باشد یا سامانهٔ محتوا متصل نیست.</p></div>';
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var ecosystem = new URLSearchParams(location.search).get("ecosystem") || "";

    Array.prototype.forEach.call(document.querySelectorAll("[data-ecosystem-news]"), function (box) {
      list(box, box.getAttribute("data-ecosystem-news"), 3);
    });
    var all = document.querySelector("[data-news-list]");
    if (all) {
      list(all, ecosystem, 30);
      if (ecosystem) {
        Array.prototype.forEach.call(document.querySelectorAll("[data-news-filters] .chip"), function (c) {
          var href = c.getAttribute("href") || "";
          c.setAttribute("aria-pressed", String(href.indexOf("ecosystem=" + ecosystem) >= 0));
        });
      } else {
        var first = document.querySelector("[data-news-all]");
        if (first) first.setAttribute("aria-pressed", "true");
      }
    }
    var single = document.querySelector("[data-news-article]");
    if (single) article(single);
  });
})();
