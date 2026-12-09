/* دروازهٔ صفحهٔ اول هیوانو — انتخاب نقش و گروه سنی، بدون ذخیرهٔ دادهٔ حساس */
(function () {
  "use strict";

  var RECO = {
    teen: {
      "۱۰–۱۲": [
        ["hivazi/", "بازی و تعامل"],
        ["worlds/zero.html", "جهان زیرو"],
        ["hivamooz/programs/", "کارگاه قصه و مجسمه"],
      ],
      "۱۳–۱۵": [
        ["hivanma/", "تماشا"],
        ["hivamooz/programs/", "کارگاه عکاسی و بازی‌سازی"],
        ["worlds/", "جهان‌ها"],
      ],
      "۱۶–۱۸": [
        ["hivaro/", "کشف علاقه و مسیر"],
        ["hivamooz/programs/", "برنامه‌ها"],
        ["hivabazaar/", "هیوابازار"],
      ],
    },
    parent: {
      "۱۰–۱۲": [
        ["hivava/", "بخش والدین"],
        ["hivamooz/programs/", "برنامهٔ استعدادیابی تجربه‌محور"],
        ["hivanu/", "هیوانو چیست"],
      ],
      "۱۳–۱۵": [
        ["hivava/", "بخش والدین"],
        ["hivamooz/programs/", "برنامه‌ها"],
        ["hivanu/", "قواعد و رضایت‌ها"],
      ],
      "۱۶–۱۸": [
        ["hivava/", "بخش والدین"],
        ["hivaro/", "کشف علاقه و مسیر"],
        ["collab/", "همکاری با هیوانو"],
      ],
    },
  };

  var TONE = {
    teen: "این مسیر برای خودت است: اول تجربه کن، بعد ببین چه چیزی برایت جذاب‌تر است.",
    parent: "شما گزارش و رضایت‌ها را می‌بینید؛ پاسخ خام و یادداشت خصوصی نوجوان نمایش داده نمی‌شود.",
  };

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  ready(function () {
    var roles = document.querySelectorAll("[data-role]");
    var agebox = document.querySelector("[data-agebox]");
    var result = document.querySelector("[data-gate-result]");
    if (!roles.length || !agebox || !result) return;

    var role = "";
    var age = "";

    function esc(s) {
      return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    function render() {
      if (!role || !age) return;
      var list = (RECO[role] || {})[age] || [];
      var links = list.map(function (x) {
        return '<a class="btn btn--ghost btn--sm" href="' + x[0] + '">' + esc(x[1]) + "</a>";
      }).join("");
      result.innerHTML =
        "<h3>" + (role === "parent" ? "برای فرزند " : "برای گروه سنی ") + esc(age) + "</h3>" +
        '<p class="small muted">' + esc(TONE[role]) + "</p>" +
        '<div class="hv-result__links">' + links + "</div>" +
        '<p class="small muted" style="margin-top:12px">اگر آماده‌ای، <a href="account/">حساب بساز</a>؛ یک حساب برای همهٔ بخش‌ها.</p>';
      result.hidden = false;
    }

    Array.prototype.forEach.call(roles, function (b) {
      b.addEventListener("click", function () {
        role = b.getAttribute("data-role");
        Array.prototype.forEach.call(roles, function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        agebox.hidden = false;
        result.hidden = true;
        var first = agebox.querySelector("[data-age]");
        if (first) first.focus();
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll("[data-age]"), function (b) {
      b.addEventListener("click", function () {
        age = b.getAttribute("data-age");
        Array.prototype.forEach.call(document.querySelectorAll("[data-age]"), function (x) {
          x.setAttribute("aria-pressed", String(x === b));
        });
        render();
      });
    });
  });
})();
