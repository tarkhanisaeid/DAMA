/* ثبت تیکت پشتیبانی داما */
(function () {
  "use strict";
  var base = (document.body && document.body.getAttribute("data-prefix")) || "";
  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("ticket-form");
    if (!form) return;
    var success = document.querySelector("[data-ticket-success]");
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var err = document.querySelector("[data-ticket-error]");
      err.textContent = "";
      if (form.consent && !form.consent.checked) { err.textContent = "برای ثبت، رضایت پردازش اطلاعات را تأیید کنید."; return; }
      var btn = form.querySelector("[type=submit]");
      btn.disabled = true;
      try {
        var res = await fetch(base + "api/v1/tickets", {
          method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
          body: JSON.stringify({
            name: form.name.value, phone: form.phone.value, email: form.email.value,
            category: form.category.value, priority: form.priority.value,
            subject: form.subject.value, body: form.body.value,
          }),
        });
        var j = await res.json();
        if (!res.ok) throw new Error((j.error && j.error.message) || "ثبت تیکت انجام نشد.");
        form.hidden = true;
        if (success) {
          success.style.display = "block";
          var code = success.querySelector("[data-ticket-code]");
          if (code) code.textContent = j.data.ticket_code;
          success.focus();
        }
      } catch (ex) {
        err.textContent = ex.message;
      } finally {
        btn.disabled = false;
      }
    });
  });
})();
