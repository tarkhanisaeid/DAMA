/* ثبت‌نام عمومی رویدادهای داماپ */
(function () {
  "use strict";
  var root = document.getElementById("main");

  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fa(n) { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }

  async function go() {
    var events = [];
    try { events = (await (await fetch("/api/v1/events")).json()).data || []; } catch (e) {}
    if (!events.length) {
      root.innerHTML = '<div class="panel-card"><h1>ثبت‌نام رویداد</h1><p class="muted">در حال حاضر رویداد باز برای ثبت‌نام وجود ندارد.</p><a class="btn btn--ghost" href="/up/">بازگشت به داماپ</a></div>';
      return;
    }
    root.innerHTML =
      '<div class="panel-card">' +
      '<div class="panel-brand"><img src="/assets/brand/damaup-logo-horizontal-color.png" alt="DAMA UP" height="40"></div>' +
      "<h1>ثبت‌نام در رویداد</h1>" +
      '<p class="muted small">این ارزیابی برای طراحی آموزش است، نه پذیرش. ثبت‌نام پس از تأیید پرداخت قطعی می‌شود.</p>' +
      '<form class="panel-form" id="join-form">' +
      '<label>رویداد<select name="event">' + events.map(function (e) {
        var seats = Math.max(0, e.capacity - e.registered);
        return '<option value="' + esc(e.slug) + '"' + (seats <= 0 ? " disabled" : "") + ">" + esc(e.title) + " — " + fa(seats) + " صندلی</option>";
      }).join("") + "</select></label>" +
      '<label>نام و نام خانوادگی<input name="name" required autocomplete="name"></label>' +
      '<label>شمارهٔ موبایل<input name="phone" required inputmode="numeric" placeholder="09xxxxxxxxx" dir="ltr" autocomplete="tel"></label>' +
      '<label class="check-login"><input type="checkbox" name="consent" required> <span>قوانین و سیاست حریم خصوصی داماپ را مطالعه کرده‌ام و می‌پذیرم.</span></label>' +
      '<button class="btn btn--primary btn--block" type="submit">ثبت‌نام</button>' +
      '<p class="error" data-err role="alert"></p>' +
      "</form></div>";

    var f = document.getElementById("join-form");
    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      var err = f.querySelector("[data-err]");
      err.textContent = "";
      try {
        var res = await fetch("/api/v1/registrations", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: f.event.value, name: f.name.value, phone: f.phone.value, consent: f.consent.checked }),
        });
        var j = await res.json();
        if (!res.ok) throw new Error((j.error && j.error.message) || "خطا");
        root.querySelector(".panel-card").innerHTML =
          '<div class="panel-brand"><img src="/assets/brand/damaup-logo-horizontal-color.png" alt="DAMA UP" height="40"></div>' +
          "<h1>ثبت‌نام ثبت شد</h1>" +
          '<p>کد پیگیری شما: <strong class="ltr">' + esc(j.data.registration_code) + "</strong></p>" +
          '<p class="small muted">این کد را نگه دارید. برای تکمیل ثبت‌نام، لینک پرداخت به شمارهٔ شما ارسال می‌شود.</p>' +
          '<a class="btn btn--ghost" href="/up/events.html">بازگشت به رویدادها</a>';
      } catch (ex) { err.textContent = ex.message; }
    });
  }

  document.addEventListener("DOMContentLoaded", go);
})();
