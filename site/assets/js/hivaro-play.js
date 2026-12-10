/* هیوارو — میزبان بازی‌ها: فهرست و شروع
   · بدون ورود: فقط دیدن فهرست
   · با ورود و بدون رضایت: بازی بدون ثبت داده هم ممکن است
   · با رضایت: تلمتری و گزارش واقعی */
(function () {
  "use strict";
  var HV = window.HV;
  var root = document.getElementById("hivaro-play");
  if (!HV || !root) return;

  var el = HV.el;
  var QS = new URLSearchParams(location.search);
  var GAME = QS.get("m") || "";
  var PILOT = (QS.get("p") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);

  function titleFor(key) {
    var g = HV.games[key];
    return g ? g.fa : key;
  }

  /* ────────── فهرست بازی‌ها ────────── */
  function catalog() {
    HV.clear(root);
    root.appendChild(el("p", "muted", "در حال آوردن بازی‌ها…"));
    fetch("/api/v1/hivaro/games", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var games = (j && j.data && j.data.games) || [];
        HV.clear(root);
        if (!games.length) {
          HV.notice(root, "بازی‌ای فعال نیست", "مدیر سایت می‌تواند بازی‌ها را فعال کند.");
          return;
        }
        var wrap = el("div", "hv-catalog");
        games.forEach(function (g) {
          var a = el("a", "hv-gamecard");
          a.href = "/hivaro/play/?m=" + encodeURIComponent(g.key) + (PILOT ? "&p=" + PILOT : "");
          var art = el("div", "hv-gamecard__art");
          if (g.poster) art.style.backgroundImage = 'url("' + g.poster.replace(/"/g, "") + '")';
          else art.setAttribute("data-key", g.key);
          art.appendChild(el("span", "hv-gamecard__badge", g.category || "بازی"));
          a.appendChild(art);
          var body = el("div", "hv-gamecard__body");
          body.appendChild(el("h3", "", g.fa));
          body.appendChild(el("p", "", g.desc));
          var meta = el("div", "hv-gamecard__meta");
          meta.appendChild(el("span", "", (g.minutes || 5) + " دقیقه"));
          meta.appendChild(el("span", "", (g.levels || 1) + " مرحله"));
          meta.appendChild(el("span", "", (g.age_min || 10) + "–" + (g.age_max || 18) + " سال"));
          body.appendChild(meta);
          body.appendChild(el("span", "btn btn--primary btn--sm", "شروع"));
          a.appendChild(body);
          wrap.appendChild(a);
        });
        root.appendChild(wrap);

        var prog = el("div", "hv-catalog__note");
        prog.appendChild(el("p", "small muted",
          "پیشرفت هر بازی روی همین دستگاه ذخیره می‌شود. گزارش، فقط اگر رضایت پردازش داده روشن باشد ساخته می‌شود."));
        root.appendChild(prog);
      })
      .catch(function () {
        HV.notice(root, "بازی‌ها خوانده نشد", "کمی بعد دوباره تلاش کن.");
      });
  }

  /* ────────── شروع یک بازی ────────── */
  function begin(assess) {
    var host = root;
    HV.clear(host);
    host.appendChild(el("p", "muted", "در حال آماده‌سازی…"));
    HV.startRun({ game: GAME, pilot: PILOT, assess: assess }).then(function (info) {
      if (info.needLogin) {
        HV.notice(host, "برای بازی وارد حساب شو",
          "بدون حساب هم می‌توانی بازی کنی، اما پیشرفت و گزارش ذخیره نمی‌شود.",
          [
            { text: "ورود یا ساخت حساب", href: "/account/", primary: true },
            { text: "بازی بدون حساب", onClick: function () { startLocal(); } },
          ]);
        return;
      }
      if (info.local && !info.consent) {
        // کاربر وارد شده ولی رضایت ندارد
        HV.notice(host, "رضایت پردازش داده خاموش است",
          "می‌توانی بازی کنی؛ فقط داده ثبت نمی‌شود و گزارش ساخته نمی‌شود.",
          [
            { text: "روشن کردن رضایت", href: "/account/", primary: true },
            { text: "بازی بدون ثبت", onClick: function () { startGame(); } },
          ]);
        return;
      }
      startGame();
    }).catch(function () { startLocal(); });
  }

  function startLocal() {
    // بدون حساب: همان بازی، بدون تلمتری
    HV.state.assess = false;
    startGame();
  }

  function startGame() {
    var g = HV.games[GAME];
    if (!g) { catalog(); return; }
    document.documentElement.setAttribute("data-game", GAME);
    g.start(root);
  }

  if (GAME && HV.games[GAME]) begin(true);
  else catalog();

  /* ────────── گزارش خطا از داخل بازی ────────── */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-report-issue]");
    if (!b) return;
    var msg = prompt("چه چیزی درست کار نکرد؟ (بدون اطلاعات شخصی بنویس)");
    if (!msg) return;
    fetch("/api/v1/hivaro/feedback", {
      method: "POST", headers: { "Content-Type": "application/json", "X-CSRF": HV.state.csrf || "" },
      credentials: "same-origin",
      body: JSON.stringify({ game_key: GAME || "catalog", kind: "issue", message: msg }),
    }).then(function () { HV.toast("گزارش ثبت شد"); }).catch(function () { HV.toast("ثبت نشد", 2500); });
  });
})();
