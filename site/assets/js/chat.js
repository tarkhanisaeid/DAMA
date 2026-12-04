/* پاسخ‌گوی داما — پاسخ فقط از بانک پرسش‌های تأییدشده؛ در نبود پاسخ، ارجاع به تیکت. */
(function () {
  "use strict";
  var base = (document.body && document.body.getAttribute("data-prefix")) || "";
  var lang = new URLSearchParams(location.search).get("lang") || "fa";
  var sessionId = sessionStorage.getItem("dama_chat_session") || "";

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function esc(s) { return String(s === null || s === undefined ? "" : s); }

  function build() {
    var btn = el("button", "chat-fab");
    btn.type = "button";
    btn.setAttribute("aria-label", "پاسخ‌گوی داما");
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = '<span aria-hidden="true">؟</span>';
    var panel = el("section", "chat-panel");
    panel.hidden = true;
    panel.setAttribute("aria-label", "پاسخ‌گوی داما");
    panel.innerHTML =
      '<header class="chat-panel__head"><strong data-i18n="chat_title">پاسخ‌گوی داما</strong>' +
      '<button type="button" class="chat-close" aria-label="بستن">×</button></header>' +
      '<div class="chat-log" data-chat-log role="log" aria-live="polite">' +
      '<div class="chat-msg chat-msg--bot">سلام! دربارهٔ رویدادها، ثبت‌نام، پرداخت، گواهی و همکاری بپرسید.</div></div>' +
      '<form class="chat-form" data-chat-form>' +
      '<input name="message" data-i18n-placeholder="chat_placeholder" placeholder="پرسش خود را بنویسید…" autocomplete="off" required maxlength="1000">' +
      '<button class="btn btn--primary btn--sm" type="submit" data-i18n="chat_send">بفرست</button></form>' +
      '<div class="chat-escalate" data-chat-escalate hidden>' +
      '<p class="small muted" data-i18n="chat_fallback">پاسخ مطمئنی پیدا نشد.</p>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-chat-ticket data-i18n="chat_escalate">ثبت تیکت پشتیبانی</button>' +
      '<form class="chat-form" data-chat-contact hidden>' +
      '<input name="name" placeholder="نام" required><input name="phone" placeholder="09xxxxxxxxx" inputmode="numeric" required dir="ltr">' +
      '<button class="btn btn--primary btn--sm" type="submit">ثبت</button></form></div>' +
      '<p class="chat-note small" data-i18n="chat_note">پاسخ‌ها فقط از پرسش‌های تأییدشدهٔ داما است.</p>';
    document.body.appendChild(btn);
    document.body.appendChild(panel);

    var log = panel.querySelector("[data-chat-log]");
    var form = panel.querySelector("[data-chat-form]");
    var escalate = panel.querySelector("[data-chat-escalate]");

    function add(role, text) {
      var m = el("div", "chat-msg chat-msg--" + role, text);
      log.appendChild(m);
      log.scrollTop = log.scrollHeight;
    }
    function open(state) {
      panel.hidden = !state;
      btn.setAttribute("aria-expanded", String(state));
      if (state) form.message.focus();
    }
    btn.addEventListener("click", function () { open(panel.hidden); });
    panel.querySelector(".chat-close").addEventListener("click", function () { open(false); });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var text = String(form.message.value || "").trim();
      if (!text) return;
      add("user", text);
      form.message.value = "";
      form.message.disabled = true;
      try {
        var res = await fetch(base + "api/v1/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, session_id: sessionId, locale: lang }),
        });
        var j = await res.json();
        if (!res.ok || j.error) throw new Error((j.error && j.error.message) || "خطا");
        sessionId = j.data.session_id || sessionId;
        sessionStorage.setItem("dama_chat_session", sessionId);
        add("bot", j.data.matched ? j.data.answer.answer : "پاسخ مطمئنی در بانک پاسخ‌های تأییدشده پیدا نشد. می‌توانید تیکت ثبت کنید.");
        if (j.data.suggestions && j.data.suggestions.length) {
          var s = el("div", "chat-suggest");
          s.textContent = "پیشنهاد: " + j.data.suggestions.map(function (x) { return x.question; }).join(" • ");
          log.appendChild(s);
        }
        escalate.hidden = !j.data.escalate;
      } catch (err) {
        add("bot", "ارتباط با سامانه برقرار نشد. لطفاً بعداً دوباره تلاش کنید.");
      } finally {
        form.message.disabled = false;
        form.message.focus();
      }
    });

    panel.querySelector("[data-chat-ticket]").addEventListener("click", function () {
      panel.querySelector("[data-chat-contact]").hidden = false;
    });
    panel.querySelector("[data-chat-contact]").addEventListener("submit", async function (e) {
      e.preventDefault();
      var f = e.currentTarget;
      try {
        var res = await fetch(base + "api/v1/chat/" + encodeURIComponent(sessionId) + "/escalate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: f.name.value, phone: f.phone.value }),
        });
        var j = await res.json();
        if (!res.ok || j.error) throw new Error((j.error && j.error.message) || "خطا");
        add("bot", "تیکت ثبت شد. کد پیگیری: " + j.data.ticket_code);
        f.hidden = true;
        escalate.hidden = true;
      } catch (err) {
        add("bot", err.message || "ثبت تیکت ناموفق بود.");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", build);
})();
