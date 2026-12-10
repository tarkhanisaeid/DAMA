/* فروشگاه داما — محصولات از API، سبد خرید در مرورگر، ثبت سفارش سمت سرور. */
(function () {
  "use strict";
  var base = (document.body && document.body.getAttribute("data-prefix")) || "";
  var lang = new URLSearchParams(location.search).get("lang") || "fa";
  var CART_KEY = "dama_cart";
  var products = [];

  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fa(n) { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function money(n) { return fa(Number(n || 0).toLocaleString("en-US")); }
  function cart() { try { return JSON.parse(localStorage.getItem(CART_KEY) || "{}"); } catch (e) { return {}; } }
  function saveCart(c) { localStorage.setItem(CART_KEY, JSON.stringify(c)); }

  function renderCart() {
    var c = cart();
    var box = document.querySelector("[data-cart-body]");
    var total = 0;
    var lines = Object.keys(c).map(function (id) {
      var p = products.find(function (x) { return x.id === id; });
      if (!p) return "";
      total += p.price * c[id];
      return '<tr><td>' + esc(p.title) + "</td><td>" + fa(c[id]) + "</td><td>" + money(p.price * c[id]) + "</td></tr>";
    }).filter(Boolean);
    if (box) {
      box.innerHTML = lines.length
        ? '<table class="atable"><thead><tr><th>محصول</th><th>تعداد</th><th>مبلغ</th></tr></thead><tbody>' + lines.join("") + "</tbody></table>"
        : '<p class="muted">سبد خرید خالی است.</p>';
    }
    var t = document.querySelector("[data-cart-total]");
    if (t) t.textContent = money(total) + " ریال";
    var count = document.querySelector("[data-cart-count]");
    if (count) count.textContent = fa(Object.keys(c).reduce(function (s, k) { return s + c[k]; }, 0));
    var co = document.querySelector("[data-checkout]");
    if (co) co.disabled = !lines.length;
  }

  function card(p) {
    return '<article class="card product-card"><div class="product-card__media">' +
      (p.cover_url ? '<img src="' + esc(p.cover_url) + '" alt="' + esc(p.title) + '" loading="lazy">' : '<div class="media-panel mp--gold" style="height:100%"><span class="media-panel__latin">DAMA</span><span class="media-panel__tag">SHOP</span></div>') +
      '</div><div class="product-card__body"><h3>' + esc(p.title) + "</h3><p>" + esc(p.description || "") + "</p>" +
      '<div class="product-card__foot"><strong>' + money(p.price) + " ریال</strong>" +
      (p.stock > 0
        ? '<button class="btn btn--primary btn--sm" type="button" data-add="' + p.id + '">افزودن به سبد</button>'
        : '<span class="tag tag--warn">ناموجود</span>') + "</div></div></article>";
  }

  async function load() {
    var grid = document.querySelector("[data-products]");
    if (!grid) return;
    try {
      var res = await fetch(base + "api/v1/shop/products?lang=" + encodeURIComponent(lang), { headers: { Accept: "application/json" } });
      var j = await res.json();
      if (!res.ok || j.error) throw new Error();
      products = j.data || [];
      grid.innerHTML = products.length ? products.map(card).join("")
        : '<div class="empty-state" style="grid-column:1/-1">هنوز محصولی برای فروش عرضه نشده است.</div>';
    } catch (e) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">فروشگاه پس از اتصال سامانهٔ فروش نمایش داده می‌شود.</div>';
    }
    renderCart();
  }

  document.addEventListener("DOMContentLoaded", function () {
    load();
    document.addEventListener("click", function (e) {
      var add = e.target.closest("[data-add]");
      if (!add) return;
      var c = cart();
      var id = add.getAttribute("data-add");
      c[id] = (c[id] || 0) + 1;
      saveCart(c);
      renderCart();
      add.textContent = "افزوده شد ✓";
      setTimeout(function () { add.textContent = "افزودن به سبد"; }, 1200);
    });
    var form = document.querySelector("[data-order-form]");
    if (form) form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var c = cart();
      var items = Object.keys(c).map(function (id) { return { product_id: id, qty: c[id] }; });
      var err = form.querySelector("[data-order-error]");
      if (err) err.textContent = "";
      if (!items.length) { if (err) err.textContent = "سبد خرید خالی است."; return; }
      if (!form.consent.checked) { if (err) err.textContent = "برای ثبت سفارش، پذیرش قوانین لازم است."; return; }
      var btn = form.querySelector("[type=submit]");
      if (btn) btn.disabled = true;
      try {
        var res = await fetch(base + "api/v1/shop/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name.value, phone: form.phone.value, email: form.email.value,
            note: form.note.value, items: items, consent: true,
          }),
        });
        var j = await res.json();
        if (!res.ok || j.error) throw new Error((j.error && j.error.message) || "خطا");
        saveCart({});
        renderCart();
        var ok = document.querySelector("[data-order-ok]");
        if (ok) { ok.hidden = false; ok.innerHTML = "<h3>سفارش ثبت شد</h3><p>کد پیگیری: <strong class=\"ltr\">" + esc(j.data.order_code) + "</strong></p><p class=\"small muted\">" + esc(j.data.payment_note || "") + "</p>"; }
        form.hidden = true;
      } catch (ex) {
        if (err) err.textContent = ex.message;
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  });
})();
