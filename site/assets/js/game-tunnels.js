/* GR-02 — تونل‌های موش کور (دنیای گرگران)
   بازی مسیریابی: قطعات تونل را بچرخان تا ورودی به زیر موزه وصل شود.
   · مرحله‌ها تکرارپذیرند (بذر ثابت برای هر مرحله)
   · هر مرحله با ساخت مسیر و سپس به‌هم‌ریختن چرخش‌ها ساخته می‌شود؛ پس همیشه راه‌حل دارد
   · ثبت داده فقط با همان SDK هیوارو و رضایت پردازش داده */
(function () {
  "use strict";
  var HV = window.HV;
  if (!HV) return;

  var el = HV.el, track = HV.track, S = HV.state;

  /* ────────── قطعات تونل ────────── */
  var N = 1, E = 2, Sd = 4, W = 8;
  var DIRS = [
    { bit: N, dr: -1, dc: 0, opp: Sd },
    { bit: E, dr: 0, dc: 1, opp: W },
    { bit: Sd, dr: 1, dc: 0, opp: N },
    { bit: W, dr: 0, dc: -1, opp: E },
  ];
  var SHAPES = [E | W, E | Sd, E | Sd | W, E]; // مستقیم، زاویه، سه‌راه، بن‌بست

  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** چرخش ساعت‌گرد یک ماسک بازشو. */
  function rotMask(m, k) {
    k = ((k % 4) + 4) % 4;
    for (var i = 0; i < k; i++) {
      var nm = 0;
      if (m & N) nm |= E;
      if (m & E) nm |= Sd;
      if (m & Sd) nm |= W;
      if (m & W) nm |= N;
      m = nm;
    }
    return m;
  }

  function dirBetween(a, b) {
    if (b[0] === a[0] - 1) return N;
    if (b[0] === a[0] + 1) return Sd;
    if (b[1] === a[1] + 1) return E;
    if (b[1] === a[1] - 1) return W;
    return 0;
  }

  function inGrid(size, r, c) { return r >= 0 && c >= 0 && r < size && c < size; }

  /** مسیری تصادفی و بدون تکرار از ورودی تا مقصد با DFS بذردار. */
  function randomPath(size, rnd) {
    var start = [size - 1, 0], goal = [0, size - 1];
    var seen = {}, parent = {}, stack = [start], path = null;
    seen[start.join()] = 1;
    var guard = 0;
    while (stack.length && guard++ < size * size * 16) {
      var cur = stack[stack.length - 1];
      if (cur[0] === goal[0] && cur[1] === goal[1]) {
        path = [];
        var k = cur;
        while (k) { path.push(k); k = parent[k.join()]; }
        path.reverse();
        break;
      }
      var nbrs = [];
      for (var d = 0; d < 4; d++) {
        var nr = cur[0] + DIRS[d].dr, nc = cur[1] + DIRS[d].dc;
        if (inGrid(size, nr, nc) && !seen[[nr, nc].join()]) nbrs.push([nr, nc]);
      }
      // کمی سوگیری به سمت مقصد، با تصادفی‌شدن کافی
      nbrs.sort(function (a, b) {
        var da = a[0] + a[1], db = b[0] + b[1];
        return (da - db) + (rnd() - 0.5) * 2.4;
      });
      if (nbrs.length) {
        var nx = nbrs[0];
        seen[nx.join()] = 1; parent[nx.join()] = cur; stack.push(nx);
      } else {
        stack.pop();
      }
    }
    return path;
  }

  /** ساخت یک مرحلهٔ کامل و تکرارپذیر. */
  function tunnelsLevel(level) {
    var size = level <= 3 ? 4 : level <= 6 ? 5 : 6;
    var attempt = 0, path = null, rnd;
    while (attempt < 8) {
      rnd = mulberry(level * 7919 + size * 131 + attempt * 17);
      path = randomPath(size, rnd);
      if (path && path.length >= size + 1) break;
      attempt++;
    }
    if (!path) { path = []; }
    var onPath = {};
    path.forEach(function (p) { onPath[p.join()] = true; });

    var sol = [], need = {};
    var i, r, c;
    for (r = 0; r < size; r++) {
      sol.push([]);
      for (c = 0; c < size; c++) {
        sol[r].push(path[0] && (path[0][0] === r && path[0][1] === c) ? W : 0);
      }
    }
    // بازشوهای مسیر اصلی
    for (i = 0; i < path.length; i++) {
      var m = 0;
      if (i > 0) m |= dirBetween(path[i], path[i - 1]);
      if (i < path.length - 1) m |= dirBetween(path[i], path[i + 1]);
      if (i === 0) m |= W;                       // دهانهٔ ورودی از بیرون
      if (i === path.length - 1) m |= N;         // خروج به زیر موزه
      sol[path[i][0]][path[i][1]] = m;
      need[path[i].join()] = m;
    }

    // پرکردن بقیه با تکه‌هایی که به مسیر وصل نمی‌شوند تا راه میان‌بر نباشد
    var tiles = [];
    for (r = 0; r < size; r++) {
      tiles.push([]);
      for (c = 0; c < size; c++) {
        if (onPath[[r, c].join()]) {
          tiles[r][c] = { base: sol[r][c], sol: 0, rot: 0, onPath: true, need: need[[r, c].join()] };
          continue;
        }
        var pick = null;
        for (var t = 0; t < 24 && !pick; t++) {
          var base = SHAPES[Math.floor(rnd() * SHAPES.length)];
          var rot = Math.floor(rnd() * 4);
          var mask = rotMask(base, rot);
          var ok = true;
          for (var d = 0; d < 4; d++) {
            if (!(mask & DIRS[d].bit)) continue;
            var nr = r + DIRS[d].dr, nc = c + DIRS[d].dc;
            if (inGrid(size, nr, nc) && onPath[[nr, nc].join()]) { ok = false; break; }
          }
          if (ok) pick = { base: base, sol: 0, rot: rot };
        }
        if (!pick) pick = { base: E, sol: 0, rot: Math.floor(rnd() * 4) };
        tiles[r][c] = pick;
      }
    }

    // به‌هم‌ریختن: چرخش هر تکه تصادفی می‌شود، نه چرخش راه‌حل
    var st = { size: size, start: [size - 1, 0], goal: [0, size - 1], tiles: tiles, path: path.map(function (p) { return p.slice(); }) };
    var sc = 0;
    do {
      for (r = 0; r < size; r++) {
        for (c = 0; c < size; c++) tiles[r][c].rot = Math.floor(rnd() * 4);
      }
      sc++;
    } while (tunnelsConnected(st) && sc < 20);

    st.solution = path.map(function (p) { return [p[0], p[1]]; });
    return st;
  }

  /** بازشوی هر تکه پس از چرخش فعلی. */
  function maskAt(st, r, c) {
    var t = st.tiles[r][c];
    return rotMask(t.base, t.rot + (t.sol || 0));
  }

  /** جست‌وجوی پیوسته از ورودی به مقصد؛ مسیر بازگشتی هم می‌دهد. */
  function walk(st) {
    var size = st.size;
    var from = st.start.join(), seen = {}, parent = {}, q = [st.start];
    seen[from] = 1;
    if (!(maskAt(st, st.start[0], st.start[1]) & W)) return null; // دهانهٔ ورودی بسته است
    while (q.length) {
      var cur = q.shift();
      if (cur[0] === st.goal[0] && cur[1] === st.goal[1]) {
        if (!(maskAt(st, cur[0], cur[1]) & N)) return null; // خروج بسته است
        var chain = [], k = cur;
        while (k) { chain.push(k); k = parent[k.join()]; }
        return chain.reverse();
      }
      var m = maskAt(st, cur[0], cur[1]);
      for (var d = 0; d < 4; d++) {
        if (!(m & DIRS[d].bit)) continue;
        var nr = cur[0] + DIRS[d].dr, nc = cur[1] + DIRS[d].dc;
        if (!inGrid(size, nr, nc)) continue;
        if (!(maskAt(st, nr, nc) & DIRS[d].opp)) continue;
        var key = [nr, nc].join();
        if (seen[key]) continue;
        seen[key] = 1; parent[key] = cur; q.push([nr, nc]);
      }
    }
    return null;
  }

  function tunnelsConnected(st) { return Boolean(walk(st)); }

  window.HVGamesDebug = window.HVGamesDebug || {};
  window.HVGamesDebug.tunnelLevel = tunnelsLevel;
  window.HVGamesDebug.tunnelConnected = tunnelsConnected;
  window.HVGamesDebug.tunnelSolve = function (st) {
    for (var r = 0; r < st.size; r++) for (var c = 0; c < st.size; c++) st.tiles[r][c].rot = 0;
    return st;
  };
  window.HVGamesDebug.TUNNEL_LEVELS = 9;

  /* ────────── صدا (بدون فایل بیرونی) ────────── */
  var audio = null, muted = false;
  try { muted = localStorage.getItem("hivaro-sound") === "off"; } catch (e) {}

  function tone(freq, dur, type, gain, delay) {
    if (muted) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio = audio || new AC();
      if (audio.state === "suspended") audio.resume();
      var t0 = audio.currentTime + (delay || 0);
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.06, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(audio.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  var sfx = {
    turn: function () { tone(420, 0.06, "triangle", 0.05); },
    hint: function () { tone(660, 0.12, "sine", 0.05); },
    win: function () { tone(523, 0.16, "sine", 0.06); tone(659, 0.16, "sine", 0.06, 0.12); tone(784, 0.22, "sine", 0.07, 0.24); },
    miss: function () { tone(190, 0.1, "square", 0.03); },
  };

  /* ────────── رسم یک تکه ────────── */
  function tileSvg(mask) {
    var paths = "";
    for (var d = 0; d < 4; d++) {
      if (!(mask & DIRS[d].bit)) continue;
      var x = 50 + DIRS[d].dc * 50, y = 50 + DIRS[d].dr * 50;
      paths += "M50 50 L" + x + " " + y + " ";
    }
    return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
      '<rect x="2" y="2" width="96" height="96" rx="14" class="tg-tile__ground"/>' +
      '<path d="' + paths + '" class="tg-tile__wall"/>' +
      '<path d="' + paths + '" class="tg-tile__floor"/>' +
      "</svg>";
  }

  /* ────────── قاب بازی ────────── */
  var LEVELS = 9;
  var DIFF_FA = ["ساده", "عادی", "سخت"];

  function difficultyOf(level) { return level <= 3 ? 0 : level <= 6 ? 1 : 2; }

  HV.register({
    key: "tunnels",
    fa: "تونل‌های موش کور",
    start: function (host) {
      var level = 1, best = 1, hints = 3, rotates = 0, totalRot = 0, totalReset = 0;
      var saved = HV.progress.load("tunnels");
      if (saved && saved.best) { best = Math.max(1, Math.min(LEVELS, saved.best)); }

      function frame(sub) {
        HV.clear(host);
        var wrap = el("div", "hv-game tg");
        var bar = el("div", "hv-game__bar");
        var left = el("div", "hv-game__title");
        var avatar = el("span", "tg-avatar");
        avatar.innerHTML = '<img src="../../assets/img/games/gr02-mole-portrait.webp" alt="" width="34" height="34">';
        left.appendChild(avatar);
        left.appendChild(el("strong", "", "تونل‌های موش کور"));
        if (sub) left.appendChild(el("span", "hv-game__sub", sub));
        bar.appendChild(left);
        var right = el("div", "hv-game__tools");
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

      /* ────────── آموزش ────────── */
      function tutorial(done) {
        var seen = false;
        try { seen = localStorage.getItem("hivaro:tunnels-tutorial") === "1"; } catch (e) {}
        if (seen) { done(); return; }
        var ov = el("div", "tg-tut");
        var card = el("div", "tg-tut__card");
        var pic = el("img", "tg-tut__pic");
        pic.src = "../../assets/img/games/gr02-mole-portrait.webp";
        pic.alt = "موش کور، راهنمای تونل‌ها";
        card.appendChild(pic);
        var text = el("div", "tg-tut__text");
        text.appendChild(el("h2", "", "موش کور راه را گم کرده"));
        var ul = el("ol", "tg-tut__steps");
        [
          "روی هر تکه از تونل بزن تا ۹۰ درجه بچرخد.",
          "دهانهٔ ورودی باید به دهانهٔ تکهٔ کنارش برسد.",
          "راه را تا درِ زیر موزه ادامه بده تا موش کور برسد.",
        ].forEach(function (t) { ul.appendChild(el("li", "", t)); });
        text.appendChild(ul);
        var go = el("button", "btn btn--primary", "باشه، شروع می‌کنم");
        go.type = "button";
        go.addEventListener("click", function () {
          try { localStorage.setItem("hivaro:tunnels-tutorial", "1"); } catch (e) {}
          ov.remove();
          done();
        });
        text.appendChild(go);
        card.appendChild(text);
        ov.appendChild(card);
        document.body.appendChild(ov);
      }

      /* ────────── یک مرحله ────────── */
      function renderLevel() {
        HV.setLevel(level);
        var d = difficultyOf(level);
        HV.setDifficulty(["easy", "normal", "hard"][d]);
        var st = tunnelsLevel(level);
        hints = 3;
        rotates = 0;

        var body = frame("مرحله " + level + " از " + LEVELS);
        var hud = el("div", "tg-hud");
        hud.appendChild(el("span", "tg-chip tg-chip--step", "مرحله " + level + " از " + LEVELS));
        hud.appendChild(el("span", "tg-chip", "سختی: " + DIFF_FA[d]));
        hud.appendChild(el("span", "tg-chip tg-chip--soft", st.size + "×" + st.size));
        hud.appendChild(el("span", "tg-chip tg-chip--soft", "بهترین: " + best));
        body.appendChild(hud);

        var stage = el("div", "tg-stage");
        var goalTag = el("span", "tg-marker tg-marker--goal", "زیر موزه");
        stage.appendChild(goalTag);
        var entryTag = el("span", "tg-marker tg-marker--entry", "ورودی");
        stage.appendChild(entryTag);
        var grid = el("div", "tg-grid");
        grid.setAttribute("dir", "ltr");
        grid.style.setProperty("--n", st.size);
        stage.appendChild(grid);
        body.appendChild(stage);

        var status = el("p", "tg-status", "تکه‌ها را بچرخان تا راه ورودی به زیر موزه وصل شود.");
        status.setAttribute("aria-live", "polite");
        body.appendChild(status);

        var locked = false;
        var cells = [];
        for (var r = 0; r < st.size; r++) {
          for (var c = 0; c < st.size; c++) {
            (function (r, c) {
              var b = el("button", "tg-tile");
              b.type = "button";
              b.setAttribute("data-r", r);
              b.setAttribute("data-c", c);
              b.setAttribute("aria-label", "تکهٔ تونل، ردیف " + (r + 1) + " ستون " + (c + 1));
              if (r === st.start[0] && c === st.start[1]) b.classList.add("tg-tile--start");
              if (r === st.goal[0] && c === st.goal[1]) b.classList.add("tg-tile--goal");
              b.addEventListener("click", function () {
                if (locked || S.paused) return;
                st.tiles[r][c].rot = (st.tiles[r][c].rot + 1) % 4;
                rotates++; totalRot++;
                track("move", "rotate", rotates);
                sfx.turn();
                paint();
                check();
              });
              grid.appendChild(b);
              cells.push(b);
            })(r, c);
          }
        }

        function paint() {
          cells.forEach(function (b) {
            var r = Number(b.getAttribute("data-r")), c = Number(b.getAttribute("data-c"));
            b.innerHTML = tileSvg(maskAt(st, r, c));
          });
          var path = walk(st);
          if (path) {
            var on = {};
            path.forEach(function (p) { on[p.join()] = 1; });
            cells.forEach(function (b) {
              var key = b.getAttribute("data-r") + "," + b.getAttribute("data-c");
              b.classList.toggle("is-on", Boolean(on[key]));
            });
          } else {
            cells.forEach(function (b) { b.classList.remove("is-on"); });
          }
        }

        function check() {
          var path = walk(st);
          if (!path) return;
          locked = true;
          sfx.win();
          track("success", "level-" + level, rotates);
          best = Math.max(best, Math.min(LEVELS, level + 1));
          HV.progress.save("tunnels", { best: best });
          status.textContent = "رسید! موش کور از تونل رد شد.";
          setTimeout(function () {
            if (level >= LEVELS) return finish();
            level++;
            renderLevel();
          }, 950);
        }

        /* ────────── ابزارها ────────── */
        var tools = el("div", "tg-tools");

        var hintBtn = el("button", "btn btn--ghost btn--sm", "راهنما");
        hintBtn.type = "button";
        hintBtn.addEventListener("click", function () {
          if (locked || hints <= 0) return;
          hints--;
          track("idle", "hint", level);
          sfx.hint();
          // تکه‌ای که هنوز چرخش راه‌حل را ندارد را نشان بده
          var pool = [];
          for (var r = 0; r < st.size; r++) for (var c = 0; c < st.size; c++) {
            var t = st.tiles[r][c];
            if (!t.onPath) continue;
            if ((maskAt(st, r, c) & t.need) !== t.need) pool.push([r, c]);
          }
          pool.sort(function (a, b) {
            var ya = Math.abs(a[0] - st.goal[0]) + Math.abs(a[1] - st.goal[1]);
            var yb = Math.abs(b[0] - st.goal[0]) + Math.abs(b[1] - st.goal[1]);
            return yb - ya;
          });
          if (!pool.length) { status.textContent = "این مرحله حل شده است."; return; }
          var pick = pool[0];
          var cell = cells[pick[0] * st.size + pick[1]];
          cell.classList.add("is-hint");
          setTimeout(function () { cell.classList.remove("is-hint"); }, 2200);
          hintBtn.setAttribute("data-left", String(hints));
          hintBtn.textContent = hints > 0 ? "راهنما (" + hints + ")" : "راهنما (۰)";
          if (hints === 0) hintBtn.disabled = true;
          status.textContent = "یکی از تکه‌های نشان‌داده‌شده هنوز درست نچرخیده است.";
        });
        hintBtn.textContent = "راهنما (" + hints + ")";
        tools.appendChild(hintBtn);

        var resetBtn = el("button", "btn btn--ghost btn--sm", "چیدمان اولیه");
        resetBtn.type = "button";
        resetBtn.addEventListener("click", function () {
          if (locked) return;
          totalReset++;
          track("fail", "reset", level);
          track("retry", "reset", level);
          renderLevel();
        });
        tools.appendChild(resetBtn);

        var tutBtn = el("button", "btn btn--ghost btn--sm", "آموزش");
        tutBtn.type = "button";
        tutBtn.addEventListener("click", function () {
          try { localStorage.removeItem("hivaro:tunnels-tutorial"); } catch (e) {}
          tutorial(function () {});
        });
        tools.appendChild(tutBtn);

        var soundBtn = el("button", "btn btn--ghost btn--sm", muted ? "صدا: خاموش" : "صدا: روشن");
        soundBtn.type = "button";
        soundBtn.addEventListener("click", function () {
          muted = !muted;
          try { localStorage.setItem("hivaro-sound", muted ? "off" : "on"); } catch (e) {}
          soundBtn.textContent = muted ? "صدا: خاموش" : "صدا: روشن";
          if (!muted) sfx.hint();
        });
        tools.appendChild(soundBtn);

        body.appendChild(tools);
        paint();
      }

      function finish() {
        HV.progress.save("tunnels", { best: LEVELS });
        var host2 = host;
        var summary = { levels: LEVELS, rotations: totalRot, resets: totalReset };
        if (window.HVGamesUI && window.HVGamesUI.done) {
          window.HVGamesUI.done(host2, {
            title: "همهٔ تونل‌ها به هم وصل شد",
            summary: summary,
            lines: [
              { label: "مرحله‌ها", text: LEVELS + " از " + LEVELS },
              { label: "چرخش‌ها", text: totalRot + " چرخش" },
              { label: "شروع دوباره", text: totalReset + " بار" },
            ],
          });
          return;
        }
        HV.clear(host2);
        HV.feedbackCard(host2, {
          title: "همهٔ تونل‌ها به هم وصل شد",
          lines: [{ label: "مرحله‌ها", text: LEVELS + " از " + LEVELS }],
          note: "این بازی دربارهٔ مسیریابی است؛ نتیجهٔ یک اجرا را به‌عنوان توانایی ثابت در نظر نگیر.",
        });
      }

      /* ────────── انتخاب نقطهٔ شروع ──────────
         بازیکن برگشتی لازم نیست از مرحلهٔ ۱ آغاز کند. */
      function pickStart() {
        if (best <= 1) { level = 1; renderLevel(); return; }
        var body = frame("ادامه یا شروع تازه");
        var card = el("div", "tg-start");
        card.appendChild(el("h2", "", "از کجا شروع کنیم؟"));
        card.appendChild(el("p", "tg-start__text",
          "دفعهٔ پیش تا مرحلهٔ " + best + " رسیدی. می‌توانی همان‌جا ادامه بدهی یا از اول بازی کنی."));
        var row = el("div", "tg-start__row");
        var resume = el("button", "btn btn--primary", "ادامه از مرحلهٔ " + best);
        resume.type = "button";
        resume.addEventListener("click", function () {
          level = best;
          track("start", "resume", level);
          renderLevel();
        });
        row.appendChild(resume);
        var fresh = el("button", "btn btn--ghost", "از مرحلهٔ ۱");
        fresh.type = "button";
        fresh.addEventListener("click", function () {
          level = 1;
          renderLevel();
        });
        row.appendChild(fresh);
        card.appendChild(row);
        body.appendChild(card);
      }

      tutorial(pickStart);
    },
  });
})();
