/* هیوارو — پرسش کوتاه معیار پایلوت
   بعد از گزارش بازی نمایش داده می‌شود؛ اختیاری و بی‌اثر روی گزارش. */
(function () {
  "use strict";
  var HV = window.HV;
  if (!HV) return;
  var el = HV.el;

  var ITEMS = [
    ["q1", "وقتی کاری سخت می‌شود، باز هم ادامه می‌دهم."],
    ["q2", "اگر بار اول نشد، رهایش می‌کنم."],
    ["q3", "حتی وقتی نتیجهٔ زودرس نمی‌بینم، تلاش می‌کنم."],
    ["q4", "وقتی در مسئله‌ای گیر می‌کنم، دنبال راه دیگری می‌گردم."],
    ["q5", "ناکامی زود از ادامه‌دادن منصرفم می‌کند."],
    ["q6", "کارهای سخت را تا آخر می‌رسانم."],
  ];

  var QS = new URLSearchParams(location.search);
  var PILOT = (QS.get("p") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);

  document.addEventListener("hivaro:report", function () {
    if (!HV.state.user) return;
    var host = document.getElementById("hivaro-play");
    if (!host || host.querySelector(".hv-criterion")) return;

    var wrap = el("div", "hv-play__card hv-criterion");
    wrap.appendChild(el("span", "eyebrow", "یک پرسش کوتاه"));
    wrap.appendChild(el("h3", "", "این چند جمله چقدر دربارهٔ تو درست است؟"));
    wrap.appendChild(el("p", "muted", "این پرسش اختیاری است و به گزارش تو اضافه نمی‌شود. فقط برای آزمون این است که بازی واقعاً چیزی نشان می‌دهد یا نه."));

    var answers = {};
    var form = el("div", "hv-likert");
    var btn = el("button", "btn btn--primary btn--sm", "ثبت پاسخ");
    btn.type = "button";
    btn.disabled = true;

    ITEMS.forEach(function (it) {
      var row = el("div", "hv-likert__row");
      row.appendChild(el("span", "hv-likert__q", it[1]));
      var opts = el("div", "hv-likert__opts");
      [1, 2, 3, 4, 5].forEach(function (v) {
        var b = el("button", "hv-likert__dot", String(v));
        b.type = "button";
        b.setAttribute("aria-label", it[1] + " — " + v + " از ۵");
        b.addEventListener("click", function () {
          answers[it[0]] = v;
          row.querySelectorAll(".hv-likert__dot").forEach(function (d) { d.classList.remove("is-on"); });
          b.classList.add("is-on");
          btn.disabled = Object.keys(answers).length !== ITEMS.length;
        });
        opts.appendChild(b);
      });
      row.appendChild(opts);
      form.appendChild(row);
    });

    wrap.appendChild(form);
    wrap.appendChild(el("p", "small muted", "۱ = کاملاً نادرست · ۵ = کاملاً درست"));

    btn.addEventListener("click", function () {
      btn.disabled = true;
      HV.api("/api/v1/me/hivaro/criterion", {
        method: "POST",
        body: { run_id: HV.state.runId, answers: answers, pilot_code: PILOT },
      }).then(function () {
        wrap.innerHTML = "";
        wrap.appendChild(el("p", "hv-note", "پاسخ ثبت شد. ممنون."));
      }).catch(function (e) {
        btn.disabled = false;
        HV.toast(e.message || "ثبت نشد", 2600);
      });
    });
    wrap.appendChild(btn);
    host.appendChild(wrap);
  });
})();
