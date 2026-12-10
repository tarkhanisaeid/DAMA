/* هیوارو — بازی‌ها روی زیرساخت مشترک HIVARO Game SDK */
(function () {
  "use strict";
  var HV = window.HV;
  if (!HV) return;

  var el = HV.el, track = HV.track, S = HV.state;

  /* ────────── قاب مشترک بازی ────────── */
  function chrome(host, title, sub, extra) {
    HV.clear(host);
    var wrap = el("div", "hv-game");
    var bar = el("div", "hv-game__bar");
    var left = el("div", "hv-game__title");
    left.appendChild(el("strong", "", title));
    if (sub) left.appendChild(el("span", "hv-game__sub", sub));
    bar.appendChild(left);
    var right = el("div", "hv-game__tools");
    if (extra) right.appendChild(extra);
    var pause = el("button", "hv-game__btn", "توقف");
    pause.type = "button";
    pause.addEventListener("click", HV.pause);
    right.appendChild(pause);
    var exit = el("a", "hv-game__btn", "خروج");
    exit.href = "/hivaro/play/";
    right.appendChild(exit);
    bar.appendChild(right);
    wrap.appendChild(bar);
    var body = el("div", "hv-game__body");
    wrap.appendChild(body);
    host.appendChild(wrap);
    return body;
  }

  function levelBadge(n, total) {
    return el("span", "tag", "مرحله " + n + " از " + total);
  }

  function done(host, opts) {
    return HV.finish(opts.summary || {}).then(function (out) {
      if (out && out.report) {
        showReport(host, out.report);
      } else {
        HV.clear(host);
        HV.feedbackCard(host, {
          title: opts.title || "بازی تمام شد",
          lines: opts.lines || [],
          note: S.assess
            ? "گزارش این بازی ساخته نشد؛ داده برای سنجش ثبت نشده است."
            : "این بازی بدون ثبت داده انجام شد. برای دیدن گزارش، رضایت «پردازش داده» را در حساب روشن کن.",
        });
      }
    });
  }

  function showReport(host, report) {
    HV.clear(host);
    var card = el("div", "hv-play__card hv-report");
    card.appendChild(el("span", "eyebrow", "گزارش این بازی"));
    card.appendChild(el("h2", "", "آنچه در این بازی دیده شد"));
    card.appendChild(el("p", "muted", report.mission_fa + " · " + (report.actions || 0) + " کنش"));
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
    var again = el("button", "btn btn--primary", "بازی دیگر");
    again.type = "button";
    again.addEventListener("click", function () { location.href = "/hivaro/play/"; });
    row.appendChild(again);
    var mine = el("a", "btn btn--ghost", "همهٔ گزارش‌های من");
    mine.href = "/account/";
    row.appendChild(mine);
    card.appendChild(row);
    host.appendChild(card);
    document.dispatchEvent(new CustomEvent("hivaro:report", { detail: { report: report } }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ══════════ بازی ۱: پل گمشده ══════════ */
  var BRIDGE = { size: 5, chasms: [[1, 1], [1, 3], [2, 2], [3, 1], [3, 3]] };

  HV.register({
    key: "bridge",
    fa: "پل گمشده",
    start: function (host) {
      var n = BRIDGE.size;
      var pos = { r: n - 1, c: 0 }, goal = { r: 0, c: n - 1 };
      var chasms = {}, known = {}, steps = 0, fails = 0;

      BRIDGE.chasms.forEach(function (p) { chasms[p[0] + "," + p[1]] = true; });
      var body = chrome(host, "پل گمشده", "با سنگ‌ها به خانه برس");
      body.appendChild(el("p", "muted small", "روی خانهٔ کنار خودت بزن. پرتگاه را به خاطر بسپار."));

      var grid = el("div", "hv-grid-puzzle");
      grid.style.gridTemplateColumns = "repeat(" + n + ", 1fr)";
      var cells = [];
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var cell = el("button", "hv-cell");
          cell.type = "button";
          cell.setAttribute("data-r", r); cell.setAttribute("data-c", c);
          cell.setAttribute("aria-label", "خانهٔ " + (r + 1) + " و " + (c + 1));
          grid.appendChild(cell); cells.push(cell);
        }
      }
      body.appendChild(grid);
      var status = el("p", "hv-play__status", "از خانهٔ پایین‌چپ شروع کن.");
      body.appendChild(status);

      function paint() {
        cells.forEach(function (cell) {
          var r = Number(cell.getAttribute("data-r")), c = Number(cell.getAttribute("data-c"));
          cell.className = "hv-cell";
          cell.disabled = true;
          cell.textContent = "";
          if (known[r + "," + c]) cell.classList.add("hv-cell--chasm");
          if (r === pos.r && c === pos.c) { cell.classList.add("hv-cell--me"); cell.textContent = "●"; }
          else if (r === goal.r && c === goal.c) { cell.classList.add("hv-cell--goal"); cell.textContent = "⌂"; }
          if (Math.abs(r - pos.r) + Math.abs(c - pos.c) === 1) { cell.disabled = false; cell.classList.add("hv-cell--next"); }
        });
      }

      grid.addEventListener("click", function (e) {
        if (S.paused) return;
        var cell = e.target.closest(".hv-cell");
        if (!cell || cell.disabled) return;
        var r = Number(cell.getAttribute("data-r")), c = Number(cell.getAttribute("data-c"));
        steps++;
        track("move", r + "," + c, steps);
        if (chasms[r + "," + c]) {
          fails++; known[r + "," + c] = true;
          track("fail", r + "," + c, fails);
          status.textContent = "پرتگاه! به ابتدا برگشتی.";
          pos = { r: n - 1, c: 0 }; paint(); return;
        }
        pos = { r: r, c: c };
        if (pos.r === goal.r && pos.c === goal.c) {
          track("success", "goal", steps);
          status.textContent = "رسیدی!";
          paint();
          setTimeout(function () {
            HV.clear(host);
            HV.feedbackCard(host, {
              title: "رسیدی!",
              lines: [
                { label: "حرکت‌ها", text: steps + " حرکت" },
                { label: "پرتگاه‌ها", text: fails + " بار" },
              ],
            });
          }, 800);
          return;
        }
        status.textContent = "ادامه بده.";
        paint();
      });
      paint();
    },
  });

  /* ══════════ بازی ۲: چراغ‌های شهر ══════════ */
  HV.register({
    key: "lights",
    fa: "چراغ‌های شهر",
    start: function (host) {
      var n = 3, moves = 0;
      var lit = new Array(n * n).fill(true);
      function toggle(r, c) {
        [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          var rr = r + d[0], cc = c + d[1];
          if (rr >= 0 && rr < n && cc >= 0 && cc < n) lit[rr * n + cc] = !lit[rr * n + cc];
        });
      }
      function reset() {
        lit = new Array(n * n).fill(true);
        [[0, 0], [1, 1], [2, 2], [0, 2]].forEach(function (p) { toggle(p[0], p[1]); });
      }
      reset();

      var body = chrome(host, "چراغ‌های شهر", "همه را روشن کن");
      body.appendChild(el("p", "muted small", "هر کلیک، خانه و همسایه‌هایش را عوض می‌کند."));
      var grid = el("div", "hv-grid-puzzle hv-grid-puzzle--lights");
      grid.style.gridTemplateColumns = "repeat(" + n + ", 1fr)";
      var cells = [];
      for (var i = 0; i < n * n; i++) {
        var b = el("button", "hv-cell hv-cell--light");
        b.type = "button"; b.setAttribute("data-i", i);
        b.setAttribute("aria-label", "چراغ " + (i + 1));
        grid.appendChild(b); cells.push(b);
      }
      body.appendChild(grid);
      var status = el("p", "hv-play__status", "با یک کلیک شروع کن.");
      body.appendChild(status);

      function paint() {
        cells.forEach(function (c, idx) {
          c.classList.toggle("is-on", lit[idx]);
          c.setAttribute("aria-pressed", String(lit[idx]));
        });
      }

      grid.addEventListener("click", function (e) {
        if (S.paused) return;
        var cell = e.target.closest(".hv-cell");
        if (!cell) return;
        var idx = Number(cell.getAttribute("data-i"));
        moves++;
        toggle(Math.floor(idx / n), idx % n);
        track("move", String(idx), moves);
        paint();
        if (lit.every(Boolean)) {
          track("success", "all-on", moves);
          status.textContent = "همه روشن شد!";
          setTimeout(function () {
            HV.clear(host);
            HV.feedbackCard(host, {
              title: "شهر روشن شد",
              lines: [{ label: "کلیک‌ها", text: moves + " کلیک" }],
            });
          }, 800);
        } else status.textContent = "ادامه بده.";
      });
      paint();
    },
  });

  /* ══════════ بازی ۳: قانون عوض می‌شود ══════════ */
  HV.register({
    key: "sort",
    fa: "قانون عوض می‌شود",
    start: function (host) {
      var trials = [];
      var colors = ["blue", "yellow"], shapes = ["circle", "square"];
      for (var i = 0; i < 16; i++) trials.push({ color: colors[i % 2], shape: shapes[Math.floor(i / 2) % 2] });
      var order = [0, 3, 1, 2, 5, 4, 7, 6, 9, 8, 11, 10, 13, 12, 15, 14];
      trials = order.map(function (k) { return trials[k]; });

      var idx = 0, correct = 0, rule = "color";

      var body = chrome(host, "قانون عوض می‌شود", "دستهٔ درست را انتخاب کن");
      var ruleBox = el("p", "hv-rule", "قاعده: رنگ");
      body.appendChild(ruleBox);
      var stage = el("div", "hv-sort-stage");
      var shape = el("div", "hv-shape");
      stage.appendChild(shape);
      body.appendChild(stage);

      var buttons = el("div", "hv-sort-buttons");
      var b1 = el("button", "btn btn--ghost", "آبی");
      var b2 = el("button", "btn btn--ghost", "زرد");
      b1.type = b2.type = "button";
      buttons.appendChild(b1); buttons.appendChild(b2);
      body.appendChild(buttons);
      var status = el("p", "hv-play__status", "کارت ۱ از ۱۶");
      body.appendChild(status);

      function setRule(r) {
        rule = r;
        if (r === "color") { b1.textContent = "آبی"; b2.textContent = "زرد"; ruleBox.textContent = "قاعده: رنگ"; }
        else { b1.textContent = "دایره"; b2.textContent = "مربع"; ruleBox.textContent = "قاعده: شکل"; }
        b1.className = "btn btn--ghost hv-sort-blue"; b2.className = "btn btn--ghost hv-sort-yellow";
      }
      function render() {
        var t = trials[idx];
        shape.className = "hv-shape hv-shape--" + t.shape + " hv-shape--" + t.color;
        status.textContent = "کارت " + (idx + 1) + " از ۱۶";
        if (idx === 8) { setRule("shape"); track("rule", "shape", idx); status.textContent = "قاعده عوض شد! حالا بر اساس شکل."; }
      }
      function choose(side) {
        if (S.paused) return;
        var t = trials[idx];
        var answer = rule === "color" ? (t.color === "blue" ? 1 : 2) : (t.shape === "circle" ? 1 : 2);
        var ok = answer === side;
        track(ok ? "success" : "fail", String(side), idx);
        if (ok) correct++;
        idx++;
        if (idx >= 16) {
          track("success", "done", correct);
          HV.clear(host);
          HV.feedbackCard(host, { title: "تمام شد", lines: [{ label: "درست", text: correct + " از ۱۶" }] });
          return;
        }
        render();
      }
      b1.addEventListener("click", function () { choose(1); });
      b2.addEventListener("click", function () { choose(2); });
      setRule("color");
      render();
    },
  });

  /* ══════════ بازی ۴: رمزگشای کهکشان ══════════ */
  var STARS = [
    { s: "star", c: "#fcca46" },
    { s: "moon", c: "#c8b7ff" },
    { s: "planet", c: "#35c4c4" },
    { s: "comet", c: "#ff9a76" },
  ];
  var TOTAL_LEVELS = 15;

  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** الگوی هر مرحله را با قائدهٔ مشخص می‌سازد؛ پاسخ همیشه یکتاست. */
  function galaxyLevel(level, difficulty) {
    var rnd = mulberry(level * 977 + (difficulty === "easy" ? 1 : difficulty === "normal" ? 2 : 3));
    var kindPool = difficulty === "easy" ? ["alt", "cycle"]
      : difficulty === "normal" ? ["alt", "cycle", "repeat"]
      : ["cycle", "repeat", "step"];
    var kind = kindPool[Math.floor(rnd() * kindPool.length)];
    var set = STARS.slice(0, difficulty === "easy" ? 3 : 4)
      .sort(function () { return rnd() - 0.5; });
    var shown = difficulty === "easy" ? 4 : difficulty === "normal" ? 5 : 6;
    var seq = [];
    var i;
    if (kind === "alt") {
      for (i = 0; i < shown; i++) seq.push(set[i % 2]);
    } else if (kind === "cycle") {
      for (i = 0; i < shown; i++) seq.push(set[i % 3]);
    } else if (kind === "repeat") {
      var p = [set[0], set[0], set[1]];
      for (i = 0; i < shown; i++) seq.push(p[i % 3]);
    } else {
      // step: اندازهٔ ستاره‌ها یک‌مرحله‌ای بزرگ‌تر می‌شود
      for (i = 0; i < shown; i++) seq.push({ s: "star", c: set[0].c, size: i % 3 });
    }
    var answer;
    if (kind === "alt") answer = set[shown % 2];
    else if (kind === "cycle") answer = set[shown % 3];
    else if (kind === "repeat") answer = [set[0], set[0], set[1]][shown % 3];
    else answer = { s: "star", c: set[0].c, size: shown % 3 };

    var options = [answer];
    var guard = 0;
    while (options.length < 3 && guard++ < 50) {
      var cand = kind === "step"
        ? { s: "star", c: set[Math.floor(rnd() * set.length)].c, size: Math.floor(rnd() * 3) }
        : set[Math.floor(rnd() * set.length)];
      var same = options.some(function (o) {
        return o.s === cand.s && o.c === cand.c && (o.size || 0) === (cand.size || 0);
      });
      if (!same) options.push(cand);
    }
    options.sort(function () { return rnd() - 0.5; });
    return {
      kind: kind, seq: seq, answer: answer,
      options: options,
      correct: options.indexOf(answer),
    };
  }

  function starNode(spec, small) {
    var n = el("span", "hv-star hv-star--" + spec.s + (small ? " hv-star--sm" : ""));
    n.style.setProperty("--sc", spec.c);
    if (spec.size !== undefined) n.style.setProperty("--sz", (0.7 + spec.size * 0.28).toFixed(2));
    return n;
  }

  window.HVGamesDebug = { galaxyLevel: galaxyLevel, TOTAL_LEVELS: TOTAL_LEVELS };

  HV.register({
    key: "galaxy",
    fa: "رمزگشای کهکشان",
    start: function (host) {
      var level = 1, correct = 0, tries = 0;
      var difficulty = "easy";
      var last = null;

      function currentDifficulty(lv) { return lv <= 5 ? "easy" : lv <= 10 ? "normal" : "hard"; }

      function renderLevel() {
        HV.setLevel(level);
        var d = currentDifficulty(level);
        if (d !== difficulty) { difficulty = d; HV.setDifficulty(d); }
        var lv = galaxyLevel(level, difficulty);
        last = lv;

        var body = chrome(host, "رمزگشای کهکشان", "مرحله " + level + " از " + TOTAL_LEVELS,
          levelBadge(level, TOTAL_LEVELS));
        body.appendChild(el("p", "muted small", "کدام ستاره ادامهٔ الگو است؟"));

        var sky = el("div", "hv-sky");
        lv.seq.forEach(function (sp) { sky.appendChild(starNode(sp)); });
        var q = el("span", "hv-sky__q", "؟");
        sky.appendChild(q);
        body.appendChild(sky);

        var opts = el("div", "hv-galaxy-options");
        lv.options.forEach(function (sp, i) {
          var b = el("button", "hv-galaxy-opt");
          b.type = "button";
          b.setAttribute("aria-label", "گزینهٔ " + (i + 1));
          b.appendChild(starNode(sp, true));
          b.addEventListener("click", function () {
            if (S.paused || body.querySelector(".hv-locked")) return;
            tries++;
            track("choose", String(i), level);
            if (i === lv.correct) {
              correct++;
              track("success", "level-" + level, tries);
              b.classList.add("is-ok");
              body.classList.add("hv-locked");
              var next = HV.progress.load("galaxy");
              next.level = Math.min(TOTAL_LEVELS, level + 1);
              HV.progress.save("galaxy", next);
              setTimeout(function () {
                if (level >= TOTAL_LEVELS) return finishGame();
                level++;
                renderLevel();
              }, 620);
            } else {
              track("fail", "level-" + level, tries);
              b.classList.add("is-bad");
              b.disabled = true;
              var st = body.querySelector(".hv-game__hint") || el("p", "hv-play__status hv-game__hint", "");
              st.textContent = "این یکی نه. یک بار دیگر نگاه کن.";
              if (!st.parentNode) body.appendChild(st);
            }
          });
          opts.appendChild(b);
        });
        body.appendChild(opts);

        var hint = el("div", "hv-game__hintbar");
        var hintBtn = el("button", "hv-game__btn", "یک راهنما");
        hintBtn.type = "button";
        hintBtn.addEventListener("click", function () {
          track("idle", "hint", level);
          hint.appendChild(el("p", "small muted", hintText(lv.kind)));
          hintBtn.disabled = true;
        });
        hint.appendChild(hintBtn);
        body.appendChild(hint);
      }

      function hintText(kind) {
        return {
          alt: "ستاره‌ها یکی در میان تکرار می‌شوند.",
          cycle: "سه ستاره به‌ترتیب تکرار می‌شوند.",
          repeat: "یک ستاره دو بار می‌آید، بعد ستارهٔ دیگر.",
          step: "اندازهٔ ستاره‌ها به‌ترتیب تغییر می‌کند.",
        }[kind] || "به ترتیب نگاه کن.";
      }

      function finishGame() {
        var stored = HV.progress.load("galaxy");
        stored.level = TOTAL_LEVELS;
        HV.progress.save("galaxy", stored);
        HV.clear(host);
        HV.feedbackCard(host, {
          title: "همهٔ سیاره‌ها رمزگشایی شد",
          lines: [
            { label: "مرحله‌ها", text: TOTAL_LEVELS + " از " + TOTAL_LEVELS },
            { label: "تلاش‌ها", text: tries + " انتخاب" },
          ],
          note: "این بازی دربارهٔ کشف الگوست؛ نتیجه‌اش را به‌عنوان توانایی ثابت در نظر نگیر.",
        });
      }

      renderLevel();
    },
  });
  /* قاب مشترک برای بازی‌هایی که فایل جدا دارند (مثل بازی‌های دنیاها) */
  window.HVGamesUI = { done: done, chrome: chrome };

})();
