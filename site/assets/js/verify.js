/* استعلام اصالت گواهی داماپ */
(function () {
  "use strict";
  var base = (document.body && document.body.getAttribute("data-prefix")) || "";
  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("verify-form");
    if (!form) return;
    var box = document.querySelector("[data-verify-result]");
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var err = document.querySelector("[data-verify-error]");
      err.textContent = "";
      var code = String(form.code.value || "").trim();
      if (!code) { err.textContent = "کد استعلام را وارد کنید."; return; }
      try {
        var res = await fetch(base + "api/v1/certificates/verify/" + encodeURIComponent(code), { headers: { Accept: "application/json" }, credentials: "same-origin" });
        var j = await res.json();
        if (!res.ok) throw new Error((j.error && j.error.message) || "استعلام انجام نشد.");
        var d = j.data;
        box.hidden = false;
        if (!d.valid) {
          box.innerHTML = '<h3>گواهی معتبر نیست</h3><p class="muted">کد استعلام یافت نشد یا این گواهی باطل شده است.</p>';
        } else {
          box.innerHTML = '<h3>گواهی معتبر است</h3><ul class="contact-list">' +
            '<li><span class="contact-list__k">سریال</span><strong class="ltr">' + String(d.serial).replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</strong></li>" +
            '<li><span class="contact-list__k">عنوان</span><span>' + String(d.title || "").replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</span></li>" +
            '<li><span class="contact-list__k">رویداد</span><span>' + String(d.event || "").replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</span></li>" +
            '<li><span class="contact-list__k">تاریخ صدور</span><span class="ltr">' + String(d.issued_at || "").slice(0, 10) + "</span></li></ul>";
        }
      } catch (ex) {
        box.hidden = false;
        box.innerHTML = '<h3>در دسترس نیست</h3><p class="muted">' + String(ex.message).replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</p>" +
          '<p class="small muted">در نسخهٔ پیش‌نمایش استاتیک، استعلام گواهی پس از اتصال سامانه فعال می‌شود.</p>';
      }
    });
  });
})();
