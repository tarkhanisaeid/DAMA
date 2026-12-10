/* هیوازی — کتابخانهٔ بازی‌ها
   فهرست از همان بانک مشترک هیوارو می‌آید (/api/v1/hivaro/games)؛
   هیچ فهرست دستی یا دادهٔ ساختگی اینجا نیست. */
(function () {
  "use strict";
  var host = document.querySelector("[data-games-host]");
  if (!host) return;

  var filterBox = document.querySelector("[data-hz-filter]");
  var statusEl = document.querySelector("[data-hz-status]");
  var all = [];
  var activeCat = "";
  var base = (document.body.getAttribute("data-prefix") || "../") + "hivaro/play/";

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function setStatus(text, isError) {
    if (!statusEl) {
      statusEl = el("p", "hz-status", "");
      host.appendChild(statusEl);
    }
    statusEl.textContent = text;
    statusEl.className = "hz-status" + (isError ? " hz-status--error" : "");
    statusEl.hidden = false;
    return statusEl;
  }

  function fa(n) {
    return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; });
  }

  function card(g) {
    var a = el("a", "hz-card");
    a.href = base + "?m=" + encodeURIComponent(g.key);
    a.setAttribute("aria-label", "بازی " + g.fa);

    var media = el("span", "hz-card__media");
    if (g.poster) {
      var img = el("img", "hz-card__img");
      img.src = "../" + g.poster;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      media.appendChild(img);
    } else {
      media.appendChild(el("span", "hz-card__fallback", g.fa.slice(0, 1)));
    }
    a.appendChild(media);

    var body = el("span", "hz-card__body");
    var top = el("span", "hz-card__top");
    if (g.category) top.appendChild(el("span", "hz-card__cat", g.category));
    if (g.minutes) top.appendChild(el("span", "hz-card__cat hz-card__cat--soft", fa(g.minutes) + " دقیقه"));
    body.appendChild(top);
    body.appendChild(el("h3", "hz-card__title", g.fa));
    if (g.desc) body.appendChild(el("span", "hz-card__desc", g.desc));

    var meta = el("span", "hz-card__meta");
    if (g.age_min || g.age_max) {
      meta.appendChild(el("span", "hz-card__meta-item", "سن " + fa(g.age_min) + "–" + fa(g.age_max)));
    }
    if (g.levels) meta.appendChild(el("span", "hz-card__meta-item", fa(g.levels) + " مرحله"));
    if (meta.childNodes.length) body.appendChild(meta);

    body.appendChild(el("span", "hz-card__go", "بازی کن ←"));
    a.appendChild(body);
    return a;
  }

  function render() {
    host.innerHTML = "";
    var list = activeCat ? all.filter(function (g) { return g.category === activeCat; }) : all;
    if (!list.length) {
      setStatus("بازی‌ای در این دسته نیست. دستهٔ دیگری را انتخاب کن.");
      return;
    }
    list.forEach(function (g) { host.appendChild(card(g)); });
  }

  function buildFilter() {
    if (!filterBox) return;
    var cats = [];
    all.forEach(function (g) {
      if (g.category && cats.indexOf(g.category) < 0) cats.push(g.category);
    });
    if (cats.length < 2) { filterBox.hidden = true; return; }
    filterBox.innerHTML = "";
    var opts = [{ key: "", fa: "همه" }].concat(cats.map(function (c) { return { key: c, fa: c }; }));
    opts.forEach(function (o) {
      var b = el("button", "hz-chip", o.fa);
      b.type = "button";
      b.setAttribute("aria-pressed", o.key === activeCat ? "true" : "false");
      b.addEventListener("click", function () {
        activeCat = o.key;
        Array.prototype.forEach.call(filterBox.children, function (c) {
          c.setAttribute("aria-pressed", c === b ? "true" : "false");
        });
        render();
      });
      filterBox.appendChild(b);
    });
  }

  fetch("/api/v1/hivaro/games", { headers: { Accept: "application/json" } })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      all = (j && j.data && j.data.games) || [];
      if (!all.length) {
        setStatus("فعلاً بازی فعالی در بانک نیست. بازی تازه از پنل مدیریت اضافه می‌شود.");
        return;
      }
      if (statusEl) statusEl.hidden = true;
      buildFilter();
      render();
    })
    .catch(function () {
      setStatus("فهرست بازی‌ها نیامد. اینترنت را بررسی کن یا دوباره تلاش کن.", true);
    });
})();
