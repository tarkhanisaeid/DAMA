/* هیوارو — سه مأموریت تعاملی با ثبت تلمتری.
   هیچ داده‌ای بی‌رضایت ثبت نمی‌شود. هیچ برچسب استعداد یا شغلی ساخته نمی‌شود. */
(function () {
  "use strict";

  var root = document.getElementById("hivaro-play");
  if (!root) return;

  var QS = new URLSearchParams(location.search);
  var MISSION = root.getAttribute("data-mission") || QS.get("m") || "";
  var PILOT = (QS.get("p") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
  var state = { csrf: "", runId: null, t0: 0, queue: [], timer: null, done: false, user: null };

  /* ─────────── ارتباط ─────────── */
  function api(path, opts) {
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    if (opts.method && opts.method !== "GET") headers["X-CSRF"] = state.csrf;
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

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  /* ─────────── تلمتری ─────────── */
  function track(kind, target, value, meta) {
    if (!state.runId || state.done) return;
    state.queue.push({
      at: Math.round(performance.now() - state.t0),
      kind: kind, target: target || "",
      value: value === undefined ? null : value,
      meta: meta || "",
    });
  }

  function flush() {
    if (!state.runId || !state.queue.length) return Promise.resolve();
    var batch = state.queue.splice(0, 200);
    return api("/api/v1/me/hivaro/" + state.runId + "/events", {
      method: "POST", body: { events: batch },
    }).catch(function () { /* شبکهٔ قطع: دادهٔ این دسته از دست می‌رود، اجرا ادامه دارد */ });
  }

  function startFlush() {
    if (state.timer) clearInterval(state.timer);
    state.timer = setInterval(flush, 2500);
  }

  /* ─────────── وضعیت‌های صفحه ─────────── */
  function notice(title, body, actions) {
    root.innerHTML = "";
    var box = el("div", "hv-play__card");
    box.appendChild(el("h2", "", title));
    if (body) box.appendChild(el("p", "muted", body));
    if (actions) {
      var row = el("div", "hero__actions");
      actions.forEach(function (a) {
        var b = el("a", "btn " + (a.primary ? "btn--primary" : "btn--ghost"), a.text);
        b.href = a.href;
        row.appendChild(b);
      });
      box.appendChild(row);
    }
    root.appendChild(box);
  }

  function loading(text) {
    root.innerHTML = "";
    root.appendChild(el("p", "muted", text || "در حال آماده‌سازی…"));
  }

  /* ─────────── گزارش ─────────── */
  function showReport(report) {
    state.done = true;
    if (state.timer) clearInterval(state.timer);
    root.innerHTML = "";

    var card = el("div", "hv-play__card hv-report");
    card.appendChild(el("span", "eyebrow", "گزارش این اجرا"));
    card.appendChild(el("h2", "", "آنچه در این مأموریت دیده شد"));
    card.appendChild(el("p", "muted", report.mission_fa + " · " + (report.actions || 0) + " کنش · حدود " + (report.duration_min || 0) + " دقیقه"));

    var list = el("div", "hv-evidence");
    (report.evidence || []).forEach(function (e) {
      var item = el("div", "hv-evidence__item");
      var head = el("div", "hv-evidence__head");
      head.appendChild(el("strong", "", e.dimension_fa));
      head.appendChild(el("span", "tag tag--" + (e.band === "high" ? "ok" : e.band === "low" ? "warn" : "info"),
        e.band === "high" ? "شواهد پررنگ" : e.band === "low" ? "شواهد کم‌رنگ" : "شواهد میانه"));
      item.appendChild(head);
      item.appendChild(el("p", "", e.text));
      list.appendChild(item);
    });
    card.appendChild(list);

    if (report.suggestions && report.suggestions.length) {
      card.appendChild(el("h3", "", "قدم‌های بعدی"));
      var ul = el("ul", "hv-steps");
      report.suggestions.forEach(function (s) {
        var li = el("li");
        li.appendChild(el("strong", "", s.title));
        li.appendChild(el("span", "muted", " · " + s.link));
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    card.appendChild(el("p", "hv-note", report.note));

    var row = el("div", "hero__actions");
    var again = el("button", "btn btn--primary", "یک مأموریت دیگر");
    again.type = "button";
    again.addEventListener("click", function () { location.href = "/hivaro/play/"; });
    row.appendChild(again);
    var mine = el("a", "btn btn--ghost", "همهٔ گزارش‌های من");
    mine.href = "/account/";
    row.appendChild(mine);
    card.appendChild(row);

    root.appendChild(card);
    root.appendChild(criterionCard(report));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ─────────── پرسش‌نامهٔ معیار (اختیاری) ─────────── */
  function criterionCard(report) {
    var wrap = el("div", "hv-play__card hv-criterion");
    wrap.appendChild(el("span", "eyebrow", "یک پرسش کوتاه"));
    wrap.appendChild(el("h3", "", "این چند جمله چقدر دربارهٔ تو درست است؟"));
    wrap.appendChild(el("p", "muted", "برای اینکه بفهمیم بازی واقعاً چیزی را نشان می‌دهد یا نه، به یک پاسخ بیرونی نیاز داریم. این پرسش‌نامه اختیاری است و به گزارش تو اضافه نمی‌شود."));

    var items = [
      ["q1", "وقتی کاری سخت می‌شود، باز هم ادامه می‌دهم."],
      ["q2", "اگر بار اول نشد، رهایش می‌کنم."],
      ["q3", "حتی وقتی نتیجهٔ زودرس نمی‌بینم، تلاش می‌کنم."],
      ["q4", "وقتی در مسئله‌ای گیر می‌کنم، دنبال راه دیگری می‌گردم."],
      ["q5", "ناکامی زود از ادامه‌دادن منصرفم می‌کند."],
      ["q6", "کارهای سخت را تا آخر می‌رسانم."],
    ];
    var answers = {};
    var form = el("div", "hv-likert");

    items.forEach(function (it, idx) {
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
          if (Object.keys(answers).length === items.length) btn.disabled = false;
        });
        opts.appendChild(b);
      });
      row.appendChild(opts);
      form.appendChild(row);
    });

    wrap.appendChild(form);
    wrap.appendChild(el("p", "small muted", "۱ = کاملاً نادرست · ۵ = کاملاً درست"));

    var btn = el("button", "btn btn--primary btn--sm", "ثبت پاسخ");
    btn.type = "button";
    btn.disabled = true;
    btn.addEventListener("click", function () {
      btn.disabled = true;
      api("/api/v1/me/hivaro/criterion", { method: "POST", body: {
        run_id: state.runId, answers: answers, pilot_code: PILOT,
      } }).then(function () {
        wrap.innerHTML = "";
        wrap.appendChild(el("p", "hv-note", "پاسخ ثبت شد. ممنون؛ این داده فقط برای آزمون اینکه بازی سیگنال دارد استفاده می‌شود."));
      }).catch(function (e) {
        wrap.appendChild(el("p", "error", e.message));
        btn.disabled = false;
      });
    });
    wrap.appendChild(btn);
    return wrap;
  }

  /* ─────────── بوت ─────────── */
  function boot() {
    loading();
    api("/api/v1/me").then(function (me) {
      state.user = me.user; state.csrf = me.csrf;
      return api("/api/v1/me/hivaro");
    }).then(function (data) {
      if (!data.consent) {
        notice(
          "برای شروع، رضایت پردازش داده لازم است",
          "هیوارو فقط با اجازهٔ تو داده ثبت می‌کند. این اجازه در حساب کاربری، جدا از بقیهٔ رضایت‌ها، روشن و خاموش می‌شود. هر زمان بخواهی می‌توانی همهٔ داده‌های هیوارو را حذف کنی.",
          [{ text: "رفتن به حساب", href: "/account/", primary: true }]
        );
        return;
      }
      start();
    }).catch(function (e) {
      if (e.status === 401) {
        notice("برای بازی، وارد حساب شو", "هیوارو شواهد را به حساب خودت وصل می‌کند تا گزارش شخصی داشته باشی.",
          [{ text: "ورود یا ساخت حساب", href: "/account/", primary: true }]);
        return;
      }
      notice("مشکلی پیش آمد", e.message);
    });
  }

  function start() {
    loading("در حال آماده‌سازی مأموریت…");
    api("/api/v1/me/hivaro/start", { method: "POST", body: { mission_key: MISSION, device: deviceKind(), pilot_code: PILOT } })
      .then(function (out) {
        state.runId = out.run_id;
        state.t0 = performance.now();
        state.done = false;
        track("start", MISSION);
        startFlush();
        if (MISSION === "bridge") playBridge();
        else if (MISSION === "lights") playLights();
        else if (MISSION === "sort") playSort();
        else notice("این مأموریت پیدا نشد", "به فهرست مأموریت‌ها برگرد.",
          [{ text: "بازگشت", href: "/hivaro/play/", primary: true }]);
      }).catch(function (e) { notice("شروع نشد", e.message); });
  }

  function deviceKind() {
    var w = window.innerWidth;
    if (w < 640) return "mobile";
    if (w < 1024) return "tablet";
    return "desktop";
  }

  function finish() {
    flush().then(function () {
      return api("/api/v1/me/hivaro/" + state.runId + "/finish", { method: "POST", body: {} });
    }).then(function (out) {
      showReport(out.report);
    }).catch(function (e) {
      notice("گزارش ساخته نشد", e.message);
    });
  }

  /* ═════════════ مأموریت ۱: پل گمشده ═════════════ */
  var BRIDGE = {
    size: 5,
    chasms: [[1, 1], [1, 3], [2, 2], [3, 1], [3, 3]],
  };

  function playBridge() {
    var n = BRIDGE.size;
    var pos = { r: n - 1, c: 0 };
    var goal = { r: 0, c: n - 1 };
    var chasms = {};
    BRIDGE.chasms.forEach(function (p) { chasms[p[0] + "," + p[1]] = true; });
    var known = {};           // چاله‌های کشف‌شده
    var steps = 0, fails = 0;

    root.innerHTML = "";
    var card = el("div", "hv-play__card");
    card.appendChild(el("span", "eyebrow", "مأموریت ۱"));
    card.appendChild(el("h2", "", "پل گمشده"));
    card.appendChild(el("p", "muted", "با سنگ‌ها به سمت خانه برو. اگر روی پرتگاه بروی، به ابتدای مسیر برمی‌گردی. خانهٔ کشف‌شده را به خاطر بسپار."));

    var grid = el("div", "hv-grid-puzzle");
    grid.style.gridTemplateColumns = "repeat(" + n + ", 1fr)";
    var cells = [];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        var cell = el("button", "hv-cell");
        cell.type = "button";
        cell.setAttribute("data-r", r);
        cell.setAttribute("data-c", c);
        cell.setAttribute("aria-label", "خانهٔ " + (r + 1) + " و " + (c + 1));
        grid.appendChild(cell);
        cells.push(cell);
      }
    }
    card.appendChild(grid);

    var status = el("p", "hv-play__status", "از خانهٔ پایین‌چپ شروع کن.");
    card.appendChild(status);

    var restart = el("button", "btn btn--ghost btn--sm", "شروع دوباره");
    restart.type = "button";
    card.appendChild(restart);

    function paint() {
      cells.forEach(function (cell) {
        var r = Number(cell.getAttribute("data-r"));
        var c = Number(cell.getAttribute("data-c"));
        cell.className = "hv-cell";
        cell.disabled = true;
        if (known[r + "," + c]) cell.classList.add("hv-cell--chasm");
        if (r === pos.r && c === pos.c) { cell.classList.add("hv-cell--me"); cell.textContent = "●"; }
        else if (r === goal.r && c === goal.c) { cell.classList.add("hv-cell--goal"); cell.textContent = "⌂"; }
        else cell.textContent = "";
        var dist = Math.abs(r - pos.r) + Math.abs(c - pos.c);
        if (dist === 1) { cell.disabled = false; cell.classList.add("hv-cell--next"); }
      });
    }

    grid.addEventListener("click", function (e) {
      var cell = e.target.closest(".hv-cell");
      if (!cell || cell.disabled) return;
      var r = Number(cell.getAttribute("data-r"));
      var c = Number(cell.getAttribute("data-c"));
      steps++;
      track("move", r + "," + c, steps);
      if (chasms[r + "," + c]) {
        fails++;
        known[r + "," + c] = true;
        track("fail", r + "," + c, fails);
        status.textContent = "پرتگاه! به ابتدای مسیر برگشتی.";
        pos = { r: n - 1, c: 0 };
        paint();
        return;
      }
      pos = { r: r, c: c };
      if (pos.r === goal.r && pos.c === goal.c) {
        track("success", "goal", steps);
        status.textContent = "رسیدی!";
        paint();
        setTimeout(finish, 900);
        return;
      }
      status.textContent = "ادامه بده.";
      paint();
    });

    restart.addEventListener("click", function () {
      track("retry", "restart", fails);
      pos = { r: n - 1, c: 0 };
      steps = 0;
      status.textContent = "از نو شروع کن.";
      paint();
    });

    paint();
  }

  /* ═════════════ مأموریت ۲: چراغ‌های شهر ═════════════ */
  function playLights() {
    var n = 3;
    var lit = new Array(n * n).fill(true);
    // یک حالت آشفتهٔ ثابت می‌سازیم تا همه یک شروع داشته باشند
    [[0, 0], [1, 1], [2, 2], [0, 2]].forEach(function (p) { toggle(p[0], p[1], lit, n); });
    var moves = 0;

    function toggle(r, c, arr, size) {
      [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var rr = r + d[0], cc = c + d[1];
        if (rr >= 0 && rr < size && cc >= 0 && cc < size) arr[rr * size + cc] = !arr[rr * size + cc];
      });
    }

    root.innerHTML = "";
    var card = el("div", "hv-play__card");
    card.appendChild(el("span", "eyebrow", "مأموریت ۲"));
    card.appendChild(el("h2", "", "چراغ‌های شهر"));
    card.appendChild(el("p", "muted", "همهٔ چراغ‌ها را روشن کن. هر کلیک، خود خانه و همسایه‌هایش را عوض می‌کند."));

    var grid = el("div", "hv-grid-puzzle hv-grid-puzzle--lights");
    grid.style.gridTemplateColumns = "repeat(" + n + ", 1fr)";
    var cells = [];
    for (var i = 0; i < n * n; i++) {
      var b = el("button", "hv-cell hv-cell--light");
      b.type = "button";
      b.setAttribute("data-i", i);
      grid.appendChild(b);
      cells.push(b);
    }
    card.appendChild(grid);

    var status = el("p", "hv-play__status", "با یک کلیک شروع کن.");
    card.appendChild(status);

    var restart = el("button", "btn btn--ghost btn--sm", "شروع دوباره");
    restart.type = "button";
    card.appendChild(restart);

    function paint() {
      cells.forEach(function (c, idx) {
        c.classList.toggle("is-on", lit[idx]);
        c.setAttribute("aria-pressed", String(lit[idx]));
      });
    }

    grid.addEventListener("click", function (e) {
      var cell = e.target.closest(".hv-cell");
      if (!cell) return;
      var i = Number(cell.getAttribute("data-i"));
      var r = Math.floor(i / n), c = i % n;
      moves++;
      toggle(r, c, lit, n);
      track("move", String(i), moves);
      paint();
      if (lit.every(Boolean)) {
        track("success", "all-on", moves);
        status.textContent = "همه روشن شد!";
        setTimeout(finish, 900);
      } else {
        status.textContent = "ادامه بده.";
      }
    });

    restart.addEventListener("click", function () {
      track("retry", "restart", moves);
      lit = new Array(n * n).fill(true);
      [[0, 0], [1, 1], [2, 2], [0, 2]].forEach(function (p) { toggle(p[0], p[1], lit, n); });
      moves = 0;
      paint();
    });

    paint();
  }

  /* ═════════════ مأموریت ۳: قانون عوض می‌شود ═════════════ */
  var SORT_TRIALS = 16;
  var SORT_SWITCH_AT = 8;

  function playSort() {
    var trials = [];
    var colors = ["blue", "yellow"];
    var shapes = ["circle", "square"];
    for (var i = 0; i < SORT_TRIALS; i++) {
      trials.push({
        color: colors[i % 2],
        shape: shapes[Math.floor(i / 2) % 2],
      });
    }
    // ترتیب ثابت اما غیرقابل‌حدس از پیش برای بازیکن
    var order = [0, 3, 1, 2, 5, 4, 7, 6, 9, 8, 11, 10, 13, 12, 15, 14];
    trials = order.map(function (k) { return trials[k]; });

    var idx = 0, correct = 0;

    root.innerHTML = "";
    var card = el("div", "hv-play__card");
    card.appendChild(el("span", "eyebrow", "مأموریت ۳"));
    card.appendChild(el("h2", "", "قانون عوض می‌شود"));
    card.appendChild(el("p", "muted", "کارت را در دستهٔ درست بگذار. اول بر اساس رنگ؛ وسط کار قاعده عوض می‌شود."));

    var ruleBox = el("p", "hv-rule", "قاعده: رنگ");
    card.appendChild(ruleBox);

    var stage = el("div", "hv-sort-stage");
    var shape = el("div", "hv-shape");
    stage.appendChild(shape);
    card.appendChild(stage);

    var buttons = el("div", "hv-sort-buttons");
    var b1 = el("button", "btn btn--ghost", "دستهٔ ۱");
    var b2 = el("button", "btn btn--ghost", "دستهٔ ۲");
    b1.type = b2.type = "button";
    buttons.appendChild(b1); buttons.appendChild(b2);
    card.appendChild(buttons);

    var status = el("p", "hv-play__status", "آماده‌ای؟");
    card.appendChild(status);

    var rule = "color";
    var labelA = "آبی", labelB = "زرد";

    function setRule(r) {
      rule = r;
      if (r === "color") { labelA = "آبی"; labelB = "زرد"; ruleBox.textContent = "قاعده: رنگ"; }
      else { labelA = "دایره"; labelB = "مربع"; ruleBox.textContent = "قاعده: شکل"; }
      b1.textContent = labelA; b2.textContent = labelB;
      b1.className = "btn btn--ghost hv-sort-" + (r === "color" ? "blue" : "circle");
      b2.className = "btn btn--ghost hv-sort-" + (r === "color" ? "yellow" : "square");
    }

    function renderTrial() {
      var t = trials[idx];
      shape.className = "hv-shape hv-shape--" + t.shape + " hv-shape--" + t.color;
      status.textContent = "کارت " + (idx + 1) + " از " + SORT_TRIALS;
      if (idx === SORT_SWITCH_AT) {
        setRule("shape");
        track("rule", "shape", idx);
        status.textContent = "قاعده عوض شد! حالا بر اساس شکل.";
      }
    }

    function choose(side) {
      var t = trials[idx];
      var answer = rule === "color" ? (t.color === "blue" ? 1 : 2) : (t.shape === "circle" ? 1 : 2);
      var okNow = answer === side;
      track(okNow ? "success" : "fail", String(side), idx);
      if (okNow) correct++;
      idx++;
      if (idx >= SORT_TRIALS) {
        track("success", "done", correct);
        status.textContent = "تمام شد!";
        setTimeout(finish, 700);
        return;
      }
      renderTrial();
    }

    b1.addEventListener("click", function () { choose(1); });
    b2.addEventListener("click", function () { choose(2); });

    setRule("color");
    renderTrial();
  }

  /* ─────────── پایان صفحه ─────────── */
  window.addEventListener("beforeunload", function () { flush(); });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
  });

  if (!MISSION) picker(); else boot();

  /* ─────────── انتخاب مأموریت ─────────── */
  function picker() {
    loading("در حال خواندن مأموریت‌ها…");
    api("/api/v1/hivaro/missions").then(function (data) {
      root.innerHTML = "";
      var wrap = el("div", "hv-picker");
      (data.missions || []).forEach(function (m, i) {
        var a = el("a", "hv-picker__card");
        a.href = "/hivaro/play/?m=" + encodeURIComponent(m.key) + (PILOT ? "&p=" + encodeURIComponent(PILOT) : "");
        a.appendChild(el("span", "eyebrow", "مأموریت " + (i + 1)));
        a.appendChild(el("h3", "", m.fa));
        a.appendChild(el("p", "muted", m.desc));
        a.appendChild(el("span", "small muted", m.minutes + " دقیقه · " + m.age_min + "–" + m.age_max + " سال"));
        wrap.appendChild(a);
      });
      if (!wrap.children.length) {
        wrap.appendChild(el("p", "muted", "مأموریتی فعال نیست."));
      }
      root.appendChild(wrap);
    }).catch(function () {
      notice("مأموریت‌ها خوانده نشد", "کمی بعد دوباره تلاش کن.", []);
    });
  }
})();
