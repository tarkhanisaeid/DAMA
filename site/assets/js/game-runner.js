/* GR-01 — دویدن گُرگُر (دنیای گرگران)
   دوندهٔ کناری: بپر، سکه جمع کن، از تله‌ها رد شو و به درِ خروج برس.
   · مرحله‌ها با بذر ثابت ساخته می‌شوند؛ همه یک چیدمان را می‌بینند
   · تصویر گُرگُر از برگهٔ رسمی شخصیت‌ها بریده شده و بازطراحی نشده است
   · داده فقط با همان SDK هیوارو و با رضایت پردازش داده ثبت می‌شود */
(function () {
  "use strict";
  var HV = window.HV;
  if (!HV) return;

  var el = HV.el, track = HV.track, S = HV.state;

  var W = 960, H = 420, GROUND = H - 74;
  var GRAVITY = 2300, JUMP_V = -780, JUMP2_V = -690;

  /* ────────── مرحله‌ها ────────── */
  var STAGES = [
    {
      key: "cellar", fa: "زیرزمین خانهٔ خان گرگه", tip: "زیرزمین تاریک است؛ بمب‌ها روی زمین‌اند.",
      dist: 1600, speed: 300, gap: [280, 350],
      sky: ["#16242c", "#2c414a"], hills: ["#22322e", "#2e4239"],
      ground: "#6b543a", dark: "#48372b", accent: "#e0a53c",
      hazards: ["bomb"], night: true,
    },
    {
      key: "plain", fa: "دشت گرگران", tip: "تلهٔ خرس و گردباد در راه است.",
      dist: 1700, speed: 330, gap: [280, 360],
      sky: ["#108dd6", "#c9ecf8"], hills: ["#7c8f2a", "#94a63c"],
      ground: "#c79a3c", dark: "#8a6a3e", accent: "#e60a0a",
      hazards: ["trap", "tornado"],
    },
    {
      key: "river", fa: "رودخانهٔ پای صخره", tip: "از مرداب و سیم برق فاصله بگیر.",
      dist: 1900, speed: 360, gap: [260, 340],
      sky: ["#0e8f8c", "#c6eeee"], hills: ["#0b6f6c", "#14938d"],
      ground: "#9b7654", dark: "#5c4630", accent: "#122436",
      hazards: ["marsh", "shock"],
    },
    {
      key: "yard", fa: "حیاط خانهٔ بزها", tip: "همهٔ تله‌ها با هم؛ حواست جمع باشد.",
      dist: 2100, speed: 390, gap: [240, 320],
      sky: ["#8a4fa0", "#f2cfda"], hills: ["#6a430c", "#8a5a14"],
      ground: "#7c8f2a", dark: "#4d5a1a", accent: "#e60a0a",
      hazards: ["trap", "bomb", "marsh", "shock", "tornado"],
    },
  ];

  var HAZARD_FA = {
    bomb: "بمب", trap: "تلهٔ خرس", tornado: "گردباد", shock: "شوک الکتریکی", marsh: "مرداب",
  };

  /* ────────── بذر و ساخت مرحله ────────── */
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** چیدمان تکرارپذیر یک مرحله: تله‌ها و سکه‌ها. */
  function stageLayout(index) {
    var st = STAGES[index];
    var rnd = mulberry(1000 + index * 977);
    var hazards = [], coins = [];
    var x = 620;
    var last = null;
    while (x < st.dist - 220) {
      var kind = st.hazards[Math.floor(rnd() * st.hazards.length)];
      // دو تلهٔ هم‌نوع پشت‌سرهم نیاید تا پرش ممکن بماند
      if (kind === last && st.hazards.length > 1) {
        kind = st.hazards[(st.hazards.indexOf(kind) + 1) % st.hazards.length];
      }
      last = kind;
      hazards.push({ x: Math.round(x), kind: kind });
      // کمان سکه پیش از تله
      var n = 3 + Math.floor(rnd() * 3);
      for (var i = 0; i < n; i++) {
        coins.push({ x: Math.round(x - 120 + i * 42), y: Math.round(GROUND - 96 - Math.sin((i / (n - 1)) * Math.PI) * 54) });
      }
      x += st.gap[0] + rnd() * (st.gap[1] - st.gap[0]);
    }
    return { hazards: hazards, coins: coins, dist: st.dist };
  }

  /* ────────── صدا ────────── */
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
      g.gain.exponentialRampToValueAtTime(gain || 0.05, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(audio.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  var sfx = {
    jump: function () { tone(520, 0.09, "triangle", 0.04); },
    coin: function () { tone(880, 0.07, "sine", 0.05); tone(1180, 0.09, "sine", 0.04, 0.05); },
    hit: function () { tone(150, 0.16, "square", 0.05); },
    win: function () { tone(523, 0.14, "sine", 0.06); tone(659, 0.14, "sine", 0.06, 0.11); tone(784, 0.24, "sine", 0.07, 0.22); },
    over: function () { tone(330, 0.18, "sine", 0.05); tone(220, 0.28, "sine", 0.05, 0.16); },
  };

  /* ────────── تصویر گُرگُر ────────── */
  var sprite = new Image();
  var spriteReady = false;
  sprite.onload = function () { spriteReady = true; };
  sprite.src = "../../assets/img/games/gr01-gorgy.webp";

  HV.register({
    key: "runner",
    fa: "دویدن گُرگُر",
    start: function (host) {
      var stage = 0, hearts = 3, coins = 0, jumps = 0, hits = 0, retries = 0;
      var best = 0;
      var saved = HV.progress.load("runner");
      if (saved && saved.best) best = Math.max(0, Math.min(STAGES.length, saved.best));

      function frame(sub) {
        HV.clear(host);
        var wrap = el("div", "hv-game rg");
        var bar = el("div", "hv-game__bar");
        var left = el("div", "hv-game__title");
        var av = el("span", "rg-avatar");
        av.innerHTML = '<img src="../../assets/img/games/gr01-gorgy.webp" alt="" width="36" height="36">';
        left.appendChild(av);
        left.appendChild(el("strong", "", "دویدن گُرگُر"));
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
        try { seen = localStorage.getItem("hivaro:runner-tutorial") === "1"; } catch (e) {}
        if (seen) { done(); return; }
        var ov = el("div", "rg-tut");
        var card = el("div", "rg-tut__card");
        var pic = el("img", "rg-tut__pic");
        pic.src = "../../assets/img/games/gr01-gorgy.webp";
        pic.alt = "گُرگُر، دوندهٔ گرگران";
        card.appendChild(pic);
        var text = el("div", "rg-tut__text");
        text.appendChild(el("h2", "", "گُرگُر در راه است"));
        var ul = el("ol", "rg-tut__steps");
        [
          "روی صفحه بزن یا دکمهٔ فاصله را بزن تا بپرد.",
          "در هوا یک بار دیگر بزن تا پرش دوم را بزند.",
          "سکه‌ها را جمع کن و از تله‌ها رد شو؛ سه جان داری.",
        ].forEach(function (t) { ul.appendChild(el("li", "", t)); });
        text.appendChild(ul);
        var go = el("button", "btn btn--primary", "باشه، می‌دوم");
        go.type = "button";
        go.addEventListener("click", function () {
          try { localStorage.setItem("hivaro:runner-tutorial", "1"); } catch (e) {}
          ov.remove();
          done();
        });
        text.appendChild(go);
        card.appendChild(text);
        ov.appendChild(card);
        document.body.appendChild(ov);
      }

      /* ────────── یک مرحله ────────── */
      var raf = 0, running = false;

      function playStage() {
        var st = STAGES[stage];
        hearts = 3; // جان‌ها در آغاز هر مرحله پر می‌شوند
        var layout = stageLayout(stage);
        var body = frame("مرحله " + (stage + 1) + " از " + STAGES.length);
        HV.setLevel(stage + 1);
        HV.setDifficulty(["easy", "normal", "hard", "hard"][stage]);

        var hud = el("div", "rg-hud");
        var heartsEl = el("span", "rg-chip rg-chip--lives", "");
        var coinEl = el("span", "rg-chip", "سکه: ۰");
        var stageEl = el("span", "rg-chip rg-chip--soft", st.fa);
        hud.appendChild(heartsEl); hud.appendChild(coinEl); hud.appendChild(stageEl);
        body.appendChild(hud);

        var prog = el("div", "rg-progress");
        var progFill = el("span", "rg-progress__fill");
        prog.appendChild(progFill);
        body.appendChild(prog);

        var stageWrap = el("div", "rg-stage");
        var canvas = document.createElement("canvas");
        canvas.className = "rg-canvas";
        canvas.width = W; canvas.height = H;
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", "صحنهٔ بازی: گُرگُر می‌دود؛ با زدن روی صفحه بپر.");
        stageWrap.appendChild(canvas);
        var hint = el("p", "rg-tip", st.tip);
        stageWrap.appendChild(hint);
        body.appendChild(stageWrap);

        var tools = el("div", "rg-tools");
        var jumpBtn = el("button", "btn btn--primary rg-jump", "بپر");
        jumpBtn.type = "button";
        tools.appendChild(jumpBtn);
        var soundBtn = el("button", "btn btn--ghost btn--sm", muted ? "صدا: خاموش" : "صدا: روشن");
        soundBtn.type = "button";
        soundBtn.addEventListener("click", function () {
          muted = !muted;
          try { localStorage.setItem("hivaro-sound", muted ? "off" : "on"); } catch (e) {}
          soundBtn.textContent = muted ? "صدا: خاموش" : "صدا: روشن";
          if (!muted) sfx.coin();
        });
        tools.appendChild(soundBtn);
        body.appendChild(tools);

        var ctx = canvas.getContext("2d");
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        function fit() {
          var cssW = canvas.clientWidth || W;
          var cssH = cssW * (H / W);
          canvas.style.height = cssH + "px";
          canvas.width = Math.round(cssW * dpr);
          canvas.height = Math.round(cssH * dpr);
          ctx.setTransform(dpr * (cssW / W), 0, 0, dpr * (cssW / W), 0, 0);
        }
        fit();
        var onResize = function () { fit(); };
        window.addEventListener("resize", onResize);

        var player = { y: 0, vy: 0, jumps: 0, x: 190, w: 62, h: 118 };
        var scroll = 0, invuln = 0, done = false, t = 0, last = 0;
        var coinsTaken = {};

        function heartsText() {
          var s = "";
          for (var i = 0; i < 3; i++) s += i < hearts ? "♥" : "♡";
          return s;
        }
        heartsEl.textContent = heartsText();

        function jump() {
          if (done || S.paused) return;
          if (player.y === 0 && player.jumps === 0) {
            player.vy = JUMP_V; player.jumps = 1;
          } else if (player.jumps < 2) {
            player.vy = JUMP2_V; player.jumps = 2;
          } else return;
          jumps++;
          track("move", "jump", jumps);
          sfx.jump();
        }

        jumpBtn.addEventListener("click", jump);
        canvas.addEventListener("pointerdown", function (e) { e.preventDefault(); jump(); });
        var onKey = function (e) {
          if (e.code === "Space" || e.code === "ArrowUp" || e.key === " ") {
            if (document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
            e.preventDefault(); jump();
          }
        };
        window.addEventListener("keydown", onKey);

        function reset() {
          player.y = 0; player.vy = 0; player.jumps = 0;
          scroll = 0; invuln = 0; coinsTaken = {}; coins = 0; hits = 0;
          hearts = 3;
          heartsEl.textContent = heartsText();
          coinEl.textContent = "سکه: ۰";
          progFill.style.width = "0%";
        }

        function hurt(hazard) {
          if (invuln > 0 || done) return;
          hearts--; hits++;
          invuln = 1.4;
          track("fail", hazard.kind, stage + 1);
          sfx.hit();
          heartsEl.textContent = heartsText();
          if (hearts <= 0) { gameOver(); }
        }

        function gameOver() {
          if (done) return;
          done = true; running = false;
          sfx.over();
          track("quit", "hearts", stage + 1);
          var over = el("div", "rg-over");
          var card = el("div", "rg-over__card");
          card.appendChild(el("h3", "", "جان‌ها تمام شد"));
          card.appendChild(el("p", "muted small", "در " + st.fa + " زمین خوردی. دوباره از همین مرحله شروع کن."));
          var row = el("div", "hero__actions");
          var again = el("button", "btn btn--primary", "دوباره");
          again.type = "button";
          again.addEventListener("click", function () {
            retries++;
            track("retry", "stage", stage + 1);
            over.remove();
            reset(); done = false; running = true; last = 0;
            raf = requestAnimationFrame(loop);
          });
          row.appendChild(again);
          card.appendChild(row);
          over.appendChild(card);
          body.appendChild(over);
        }

        function teardown() {
          running = false;
          cancelAnimationFrame(raf);
          window.removeEventListener("keydown", onKey);
          window.removeEventListener("resize", onResize);
        }

        function complete() {
          if (done) return;
          done = true; running = false;
          window.removeEventListener("keydown", onKey);
          window.removeEventListener("resize", onResize);
          sfx.win();
          track("success", st.key, stage + 1);
          best = Math.max(best, stage + 1);
          HV.progress.save("runner", { best: best });
          stage++;
          if (stage >= STAGES.length) { finishAll(); return; }
          var next = el("div", "rg-over");
          var card = el("div", "rg-over__card");
          card.appendChild(el("h3", "", "مرحلهٔ " + (stage) + " تمام شد"));
          card.appendChild(el("p", "muted small", "سکه‌ها: " + coins + " — جان‌های باقی‌مانده: " + hearts));
          var row = el("div", "hero__actions");
          var go = el("button", "btn btn--primary", "مرحلهٔ بعد");
          go.type = "button";
          go.addEventListener("click", function () {
            next.remove();
            playStage();
          });
          row.appendChild(go);
          card.appendChild(row);
          over.appendChild(card);
          body.appendChild(over);
        }

        function finishAll() {
          var summary = { stages: STAGES.length, jumps: jumps, hits: hits, retries: retries, coins: coins };
          if (window.HVGamesUI && window.HVGamesUI.done) {
            window.HVGamesUI.done(host, {
              title: "گُرگُر به حیاط رسید",
              summary: summary,
              lines: [
                { label: "مرحله‌ها", text: STAGES.length + " از " + STAGES.length },
                { label: "پرش‌ها", text: jumps + " پرش" },
                { label: "برخورد با تله", text: hits + " بار" },
                { label: "سکه‌ها", text: coins + " سکه" },
              ],
            });
            return;
          }
          HV.clear(host);
          HV.feedbackCard(host, {
            title: "گُرگُر به حیاط رسید",
            lines: [{ label: "مرحله‌ها", text: STAGES.length + " از " + STAGES.length }],
            note: "این بازی دربارهٔ واکنش سریع است؛ نتیجهٔ یک اجرا را به‌عنوان توانایی ثابت در نظر نگیر.",
          });
        }

        /* ────────── رسم ────────── */
        function hill(yBase, amp, freq, phase, color) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(-10, H);
          for (var x = -10; x <= W + 10; x += 20) {
            var y = yBase + Math.sin((x * freq) + phase) * amp;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(W + 10, H); ctx.closePath(); ctx.fill();
        }

        function drawHazard(h, sx) {
          var y = GROUND;
          ctx.save();
          ctx.translate(sx, y);
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#122436";
          if (h.kind === "bomb") {
            ctx.fillStyle = "#1b1f24";
            ctx.beginPath(); ctx.arc(0, -22, 22, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#0d1114"; ctx.stroke();
            ctx.strokeStyle = "#c79a3c"; ctx.beginPath();
            ctx.moveTo(6, -42); ctx.quadraticCurveTo(16, -56, 26, -50); ctx.stroke();
            var f = 0.6 + Math.abs(Math.sin(t * 8)) * 0.5;
            ctx.fillStyle = "#ffb020";
            ctx.beginPath(); ctx.arc(27, -50, 5 * f, 0, Math.PI * 2); ctx.fill();
          } else if (h.kind === "trap") {
            ctx.fillStyle = "#6b6b6b";
            ctx.beginPath(); ctx.ellipse(0, -8, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#2a2a2a"; ctx.lineWidth = 3;
            for (var i = -3; i <= 3; i++) {
              ctx.beginPath(); ctx.moveTo(i * 7, -14); ctx.lineTo(i * 7 + 3, -28); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(i * 7, -2); ctx.lineTo(i * 7 - 3, 8); ctx.stroke();
            }
          } else if (h.kind === "tornado") {
            ctx.strokeStyle = "#dfe9ee"; ctx.lineWidth = 4;
            for (var k = 0; k < 3; k++) {
              ctx.beginPath();
              for (var a = 0; a < 20; a++) {
                var r = 8 + a * 2.2 + k * 5;
                var ang = a * 0.6 + t * 6 + k;
                var px = Math.cos(ang) * r, py = -a * 3.4 - 10;
                if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
              }
              ctx.stroke();
            }
          } else if (h.kind === "shock") {
            ctx.fillStyle = "#6f8a2c";
            ctx.fillRect(-4, -46, 8, 46);
            ctx.fillStyle = "#f6d34a";
            ctx.beginPath();
            ctx.moveTo(2, -66); ctx.lineTo(-12, -44); ctx.lineTo(0, -44);
            ctx.lineTo(-6, -22); ctx.lineTo(16, -50); ctx.lineTo(4, -50); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = "#122436"; ctx.lineWidth = 2; ctx.stroke();
          } else {
            ctx.fillStyle = "#3c4a3a";
            ctx.beginPath(); ctx.ellipse(0, -6, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#5b6d4e";
            ctx.beginPath(); ctx.ellipse(-8, -9, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }

        function drawGate(sx) {
          ctx.save();
          ctx.translate(sx, GROUND);
          ctx.strokeStyle = "#122436"; ctx.lineWidth = 5;
          ctx.fillStyle = "#c79a3c";
          ctx.fillRect(-38, -132, 76, 132);
          ctx.strokeRect(-38, -132, 76, 132);
          ctx.fillStyle = "#48372b";
          ctx.beginPath(); ctx.moveTo(-46, -132); ctx.lineTo(0, -168); ctx.lineTo(46, -132); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#0e1a20";
          ctx.beginPath();
          ctx.moveTo(-20, 0); ctx.lineTo(-20, -78);
          ctx.quadraticCurveTo(0, -104, 20, -78); ctx.lineTo(20, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#e60a0a";
          ctx.beginPath(); ctx.moveTo(34, -160); ctx.lineTo(72, -148); ctx.lineTo(34, -136); ctx.closePath(); ctx.fill();
          ctx.restore();
        }

        function draw() {
          var st = STAGES[stage];
          var g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, st.sky[0]); g.addColorStop(1, st.sky[1]);
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

          // خورشید یا ماه
          ctx.fillStyle = st.night ? "rgba(246,236,200,.85)" : "rgba(255,244,200,.9)";
          ctx.beginPath(); ctx.arc(790, 92, 40, 0, Math.PI * 2); ctx.fill();

          // ابرهای دور
          ctx.fillStyle = "rgba(255,255,255,.55)";
          for (var c = 0; c < 4; c++) {
            var cx = ((c * 340 - scroll * 0.18) % (W + 260) + W + 260) % (W + 260) - 130;
            var cy = 70 + (c % 2) * 46;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 46, 16, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + 34, cy + 4, 34, 13, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          hill(GROUND - 120, 26, 0.004, scroll * 0.0006, st.hills[0]);
          hill(GROUND - 66, 18, 0.006, scroll * 0.0012 + 2, st.hills[1]);

          // زمین
          ctx.fillStyle = st.ground;
          ctx.fillRect(0, GROUND, W, H - GROUND);
          ctx.fillStyle = st.dark;
          ctx.fillRect(0, GROUND + 18, W, H - GROUND - 18);
          ctx.strokeStyle = "rgba(18,36,54,.35)"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, GROUND + 1); ctx.lineTo(W, GROUND + 1); ctx.stroke();

          // بافت زمین
          ctx.fillStyle = "rgba(18,36,54,.18)";
          for (var d = 0; d < 40; d++) {
            var dx = ((d * 97 - scroll) % (W + 40) + W + 40) % (W + 40) - 20;
            ctx.fillRect(dx, GROUND + 34 + (d % 4) * 10, 10, 3);
          }

          // سکه‌ها
          layout.coins.forEach(function (cn, i) {
            if (coinsTaken[i]) return;
            var sx = cn.x - scroll;
            if (sx < -30 || sx > W + 30) return;
            var bob = Math.sin(t * 3 + i) * 4;
            ctx.beginPath(); ctx.arc(sx, cn.y + bob, 11, 0, Math.PI * 2);
            ctx.fillStyle = "#e8bc4a"; ctx.fill();
            ctx.strokeStyle = "#122436"; ctx.lineWidth = 2.5; ctx.stroke();
            ctx.beginPath(); ctx.arc(sx, cn.y + bob, 5, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(18,36,54,.5)"; ctx.lineWidth = 2; ctx.stroke();
          });

          // تله‌ها
          layout.hazards.forEach(function (h) {
            var sx = h.x - scroll;
            if (sx < -80 || sx > W + 80) return;
            drawHazard(h, sx);
          });

          // درِ خروج
          if (layout.dist - scroll < W - 120) drawGate(layout.dist - scroll);

          // گُرگُر
          var px = player.x;
          var py = GROUND - player.y;
          var hgt = player.h;
          var wid = hgt * 0.59;
          var bob = player.y === 0 ? Math.sin(t * 12) * 2 : 0;
          ctx.save();
          ctx.translate(px, py + bob);
          if (invuln > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.45;
          if (spriteReady) {
            ctx.drawImage(sprite, -wid / 2, -hgt, wid, hgt);
          } else {
            ctx.fillStyle = "#3a4a63";
            ctx.fillRect(-wid / 2, -hgt, wid, hgt);
          }
          ctx.restore();
          if (player.y === 0) {
            ctx.fillStyle = "rgba(18,36,54,.16)";
            ctx.beginPath(); ctx.ellipse(px, GROUND + 4, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
          }
        }

        /* ────────── حلقه ────────── */
        function loop(ts) {
          if (!running) return;
          if (!last) last = ts;
          var dt = Math.min(0.05, (ts - last) / 1000);
          last = ts;
          if (!S.paused && !done) {
            t += dt;
            var st = STAGES[stage];
            scroll += st.speed * dt;
            player.vy += GRAVITY * dt;
            player.y -= player.vy * dt; // y مثبت = ارتفاع از زمین
            if (player.y <= 0) { player.y = 0; player.vy = 0; player.jumps = 0; }

            if (invuln > 0) invuln -= dt;

            // برخورد سکه
            layout.coins.forEach(function (cn, i) {
              if (coinsTaken[i]) return;
              if (Math.abs(cn.x - (scroll + player.x)) < 30 && Math.abs((GROUND - cn.y) - player.y - 46) < 56) {
                coinsTaken[i] = true; coins++;
                coinEl.textContent = "سکه: " + coins;
                sfx.coin();
              }
            });

            // برخورد تله
            layout.hazards.forEach(function (h) {
              var rel = h.x - (scroll + player.x);
              if (Math.abs(rel) < 34 && player.y < 52) hurt(h);
            });

            progFill.style.width = Math.min(100, (scroll / layout.dist) * 100) + "%";
            if (scroll >= layout.dist) { complete(); }
          }
          draw();
          if (running) raf = requestAnimationFrame(loop);
        }

        running = true; last = 0;
        raf = requestAnimationFrame(loop);

        // با بسته‌شدن صفحه، حلقه و شنونده‌ها آزاد می‌شوند
        window.addEventListener("pagehide", teardown, { once: true });
      }

      /* ────────── انتخاب نقطهٔ شروع ────────── */
      function pickStart() {
        if (best <= 0 || best >= STAGES.length) { stage = 0; playStage(); return; }
        var body = frame("ادامه یا شروع تازه");
        var card = el("div", "rg-start");
        card.appendChild(el("h2", "", "از کجا شروع کنیم؟"));
        card.appendChild(el("p", "rg-start__text",
          "دفعهٔ پیش تا مرحلهٔ " + best + " رسیدی. می‌توانی از مرحلهٔ بعد ادامه بدهی یا از اول بدوی."));
        var row = el("div", "rg-start__row");
        var next = el("button", "btn btn--primary", "ادامه از مرحلهٔ " + (best + 1));
        next.type = "button";
        next.addEventListener("click", function () { stage = best; playStage(); });
        row.appendChild(next);
        var fresh = el("button", "btn btn--ghost", "از مرحلهٔ ۱");
        fresh.type = "button";
        fresh.addEventListener("click", function () { stage = 0; playStage(); });
        row.appendChild(fresh);
        card.appendChild(row);
        body.appendChild(card);
      }

      tutorial(pickStart);
    },
  });

  /* ────────── قلاب تست ────────── */
  window.HVGamesDebug = window.HVGamesDebug || {};
  window.HVGamesDebug.runnerStage = stageLayout;
  window.HVGamesDebug.RUNNER_STAGES = STAGES.length;
  window.HVGamesDebug.RUNNER_HAZARDS = Object.keys(HAZARD_FA);
  window.HVGamesDebug.runnerStageHazards = function (i) { return STAGES[i].hazards.slice(); };
})();
