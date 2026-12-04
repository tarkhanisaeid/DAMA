/* فراخوان‌های داما — فهرست از API و فرم ارسال اثر. */
(function () {
  "use strict";
  var base = (document.body && document.body.getAttribute("data-prefix")) || "";
  var lang = new URLSearchParams(location.search).get("lang") || "fa";
  var calls = [];

  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function faDate(v) {
    var s = String(v || "").slice(0, 10);
    return s ? s.replace(/-/g, "/").replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }) : "—";
  }
  function statusFa(s) {
    return ({ open: "باز", closed: "بسته", judging: "در داوری", results: "اعلام نتایج" })[s] || s;
  }

  function card(c) {
    return '<article class="card call-card"><div class="card__meta"><span class="tag tag--' + (c.status === "open" ? "ok" : "warn") + '">' + esc(statusFa(c.status)) +
      '</span><span class="tag">مهلت: ' + faDate(c.deadline) + "</span></div><h3>" + esc(c.title) + "</h3><p>" + esc(c.brief || "") + "</p>" +
      (c.status === "open" ? '<button class="btn btn--primary btn--sm" type="button" data-submit="' + esc(c.slug) + '">ارسال اثر</button>' : "") + "</article>";
  }

  async function load() {
    var grid = document.querySelector("[data-calls]");
    if (!grid) return;
    try {
      var res = await fetch(base + "api/v1/calls?lang=" + encodeURIComponent(lang), { headers: { Accept: "application/json" } });
      var j = await res.json();
      if (!res.ok || j.error) throw new Error();
      calls = j.data || [];
      grid.innerHTML = calls.length ? calls.map(card).join("")
        : '<div class="empty-state" style="grid-column:1/-1">در حال حاضر فراخوان باز وجود ندارد.</div>';
    } catch (e) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">فراخوان‌ها پس از اتصال سامانه نمایش داده می‌شوند.</div>';
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    load();
    var form = document.querySelector("[data-submission-form]");
    var title = document.querySelector("[data-submission-title]");
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-submit]");
      if (!b || !form) return;
      var slug = b.getAttribute("data-submit");
      var c = calls.find(function (x) { return x.slug === slug; });
      form.call.value = slug;
      if (title) title.textContent = c ? "ارسال اثر برای «" + c.title + "»" : "ارسال اثر";
      form.hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    if (form) form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var err = form.querySelector("[data-sub-error]");
      if (err) err.textContent = "";
      try {
        var res = await fetch(base + "api/v1/calls/" + encodeURIComponent(form.call.value) + "/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            call: form.call.value, name: form.name.value, phone: form.phone.value, email: form.email.value,
            title: form.art_title.value, description: form.description.value, file_url: form.file_url.value,
          }),
        });
        var j = await res.json();
        if (!res.ok || j.error) throw new Error((j.error && j.error.message) || "خطا");
        var ok = document.querySelector("[data-sub-ok]");
        if (ok) { ok.hidden = false; ok.innerHTML = "<h3>اثر ثبت شد</h3><p>کد پیگیری: <strong class=\"ltr\">" + esc(j.data.submission_code) + "</strong></p>"; }
        form.reset();
        form.hidden = true;
      } catch (ex) {
        if (err) err.textContent = ex.message;
      }
    });
  });
})();
