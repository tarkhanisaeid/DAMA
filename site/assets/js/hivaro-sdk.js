/* HIVARO Game SDK — زیرساخت مشترک بازی‌ها
   شروع/توقف/ادامه/پایان، سطح و دشواری، تلمتری اختیاری، پیشرفت محلی،
   بازخورد از اتفاقات واقعی بازی و اتصال به گزارش هیوارو. */
(function () {
  "use strict";

  var S = {
    user: null, csrf: "", runId: null, pilot: "", assess: true,
    queue: [], t0: 0, timer: null, paused: false, pausedAt: 0,
    game: null, level: 0, difficulty: "normal", host: null, finished: false,
  };

  var games = {};

  /* ────────── ارتباط ────────── */
  function api(path, opts) {
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    if (opts.method && opts.method !== "GET") headers["X-CSRF"] = S.csrf;
    return fetch(path, {
      method: opts.method || "GET", headers: headers, credentials: "same-origin",
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) {
          var e = new Error((j && j.error && j.error.message) || "خطا در ارتباط");
          e.status = r.status; e.code = j && j.error && j.error.code;
          throw e;
        }
        return j && j.data;
      });
    });
  }

  /* ────────── عناصر ────────── */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function toast(msg, ms) {
    var t = document.querySelector(".hv-toast");
    if (!t) { t = el("div", "hv-toast"); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.classList.remove("is-on"); }, ms || 2200);
  }

  /* ────────── صفحه ────────── */
  function notice(host, title, body, actions) {
    clear(host);
    var box = el("div", "hv-play__card");
    box.appendChild(el("h2", "", title));
    if (body) box.appendChild(el("p", "muted", body));
    if (actions && actions.length) {
      var row = el("div", "hero__actions");
      actions.forEach(function (a) {
        var b = el(a.href ? "a" : "button", "btn " + (a.primary ? "btn--primary" : "btn--ghost"), a.text);
        if (a.href) b.href = a.href; else b.type = "button";
        if (a.onClick) b.addEventListener("click", a.onClick);
        row.appendChild(b);
      });
      box.appendChild(row);
    }
    host.appendChild(box);
  }

  /* ────────── پیشرفت محلی ────────── */
  function progressKey(game) { return "hivaro:" + game; }
  var progress = {
    load: function (game) {
      try { return JSON.parse(localStorage.getItem(progressKey(game)) || "{}"); } catch (e) { return {}; }
    },
    save: function (game, data) {
      try { localStorage.setItem(progressKey(game), JSON.stringify(data)); } catch (e) {}
    },
    clear: function (game) {
      try { localStorage.removeItem(progressKey(game)); } catch (e) {}
    },
  };

  /* ────────── تلمتری ────────── */
  function track(kind, target, value, meta) {
    if (!S.assess || !S.runId || S.finished) return;
    S.queue.push({
      at: Math.round(performance.now() - S.t0),
      kind: kind, target: target || "",
      value: value === undefined ? null : value,
      meta: meta || "",
    });
    if (S.queue.length >= 120) flush();
  }

  function flush() {
    if (!S.runId || !S.queue.length) return Promise.resolve();
    var batch = S.queue.splice(0, 200);
    return api("/api/v1/me/hivaro/" + S.runId + "/events", {
      method: "POST", body: { events: batch },
    }).catch(function () {});
  }

  /* ────────── اجرا ────────── */
  function startRun(opts) {
    S.game = opts.game;
    S.pilot = opts.pilot || "";
    return api("/api/v1/me").then(function (me) {
      S.user = me.user; S.csrf = me.csrf;
      return api("/api/v1/me/hivaro");
    }).then(function (data) {
      var consent = Boolean(data && data.consent);
      S.assess = opts.assess !== false && consent;
      if (!S.assess) return { local: true, consent: consent };
      return api("/api/v1/me/hivaro/start", { method: "POST", body: {
        mission_key: S.game, device: deviceKind(), pilot_code: S.pilot,
      } }).then(function (out) {
        S.runId = out.run_id;
        S.t0 = performance.now();
        S.queue = [];
        track("start", S.game);
        stopTimer();
        S.timer = setInterval(flush, 2500);
        return { local: false, consent: true };
      });
    }).catch(function (e) {
      if (e.status === 401) return { needLogin: true };
      return { local: true, consent: false };
    });
  }

  function deviceKind() {
    var w = window.innerWidth;
    if (w < 640) return "mobile";
    if (w < 1024) return "tablet";
    return "desktop";
  }

  function stopTimer() { if (S.timer) { clearInterval(S.timer); S.timer = null; } }

  function finish(summary) {
    if (S.finished) return Promise.resolve(null);
    S.finished = true;
    stopTimer();
    if (!S.assess || !S.runId) {
      return Promise.resolve({ local: true, summary: summary || {} });
    }
    return flush().then(function () {
      return api("/api/v1/me/hivaro/" + S.runId + "/finish", { method: "POST", body: {} });
    }).then(function (out) {
      return { local: false, report: out && out.report };
    }).catch(function () { return { local: true, summary: summary || {} }; });
  }

  /* ────────── توقف ────────── */
  function pause() {
    if (S.paused || S.finished) return;
    S.paused = true;
    S.pausedAt = performance.now();
    track("pause", "", null);
    var ov = document.querySelector(".hv-pause");
    if (!ov) {
      ov = el("div", "hv-pause");
      ov.innerHTML = '<div class="hv-pause__box"><h3>بازی متوقف شد</h3>' +
        '<p class="muted small">هر وقت خواستی ادامه بده.</p>' +
        '<div class="hv-pause__actions">' +
        '<button type="button" class="btn btn--primary" data-resume>ادامه</button>' +
        '<button type="button" class="btn btn--ghost" data-exit>خروج</button></div></div>';
      document.body.appendChild(ov);
      ov.querySelector("[data-resume]").addEventListener("click", resume);
      ov.querySelector("[data-exit]").addEventListener("click", function () {
        resume(); location.href = "/hivaro/play/";
      });
    }
    ov.hidden = false;
  }

  function resume() {
    if (!S.paused) return;
    S.paused = false;
    track("resume", "", null);
    var ov = document.querySelector(".hv-pause");
    if (ov) ov.hidden = true;
    if (S.game && games[S.game] && games[S.game].onResume) games[S.game].onResume();
  }

  /* ────────── بازخورد ────────── */
  function feedbackCard(host, opts) {
    var box = el("div", "hv-play__card hv-feedback");
    box.appendChild(el("span", "eyebrow", "بازخورد این بازی"));
    box.appendChild(el("h3", "", opts.title || "چه چیزی دیدیم؟"));
    var ul = el("ul", "hv-steps");
    (opts.lines || []).forEach(function (l) {
      var li = el("li");
      li.appendChild(el("strong", "", l.label));
      if (l.text) li.appendChild(el("span", "muted", " — " + l.text));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    if (opts.note) box.appendChild(el("p", "hv-note", opts.note));
    var row = el("div", "hero__actions");
    var again = el("button", "btn btn--primary", "بازی دیگر");
    again.type = "button";
    again.addEventListener("click", function () { location.href = "/hivaro/play/"; });
    row.appendChild(again);
    var log = el("a", "btn btn--ghost", "دفترچهٔ کشف من");
    log.href = "/account/";
    row.appendChild(log);
    box.appendChild(row);
    host.appendChild(box);
    return box;
  }

  /* ────────── ثبت بازی ────────── */
  function register(def) { games[def.key] = def; }

  window.HV = {
    api: api, el: el, clear: clear, toast: toast, notice: notice,
    track: track, flush: flush,
    startRun: startRun, finish: finish, pause: pause, resume: resume,
    progress: progress, feedbackCard: feedbackCard, register: register,
    games: games,
    get state() { return S; },
    setLevel: function (n) { S.level = n; },
    setDifficulty: function (d) { if (d !== S.difficulty) { S.difficulty = d; track("rule", d, S.level); } },
  };
})();
