/* ZERO-01 — تابِ چوبی (دنیای زیرو)
   رو روی شهر اشیا تاب می‌خورد: دکمه را نگه دار تا به شیء چوبی نزدیک بچسبد،
   رها کن تا پرواز کند و به درِ موزه برسد.
   · مرحله‌ها با بذر ثابت ساخته می‌شوند؛ همه یک چیدمان را می‌بینند
   · تصویر رو از برگهٔ رسمی شخصیت‌های دنیا بریده شده و بازطراحی نشده است
   · داده فقط با همان SDK هیوارو و با رضایت پردازش داده ثبت می‌شود */
(function () {
  "use strict";
  var HV = window.HV;
  if (!HV) return;

  var el = HV.el, track = HV.track, S = HV.state;

  var W = 960, H = 420;
  var GROUND = 392;          // خیابان؛ افتادن روی آن یعنی باختن جان
  var GRAVITY = 1500;
  var GRAB = 300;            // برد دست برای گرفتن طناب
  var PUMP = 150;            // کمک کوچک برای تاب‌خوردن رو به جلو
  var RELEASE_BOOST = 60;

  /* ────────── مرحله‌ها ────────── */
  var STAGES = [
    {
      key: "roofs", fa: "پشت‌بام‌های محله", tip: "نگه دار تا به تابلو بچسبد؛ رها کن تا بپرد.",
      goal: 2600, gap: [230, 290],
      sky: ["#8ac1bb", "#f2f6de"], far: "#6fa9a3", near: "#3e8f5b",
      street: "#1d3b3f", accent: "#b23a30", night: false,
      kinds: ["sign", "plank"],
    },
    {
      key: "market", fa: "بازار شبانه", tip: "جعبه‌ها و تابلوها بلندترند؛ با فاصله بگیر.",
      goal: 3000, gap: [245, 305],
      sky: ["#22474c", "#8ac1bb"], far: "#2c5b5e", near: "#c4457e",
      street: "#12252a", accent: "#f2c23a", night: true,
      kinds: ["sign", "box", "plank"],
    },
    {
      key: "museum", fa: "حیاط موزه", tip: "شاخه‌های زی هم اینجاست؛ بالا بچسب و دور بزن.",
      goal: 3400, gap: [255, 305],
      sky: ["#2c8c8f", "#d9efe6"], far: "#1f666a", near: "#3e8f5b",
      street: "#142c2e", accent: "#c4457e", night: false,
      kinds: ["sign", "branch", "box"],
    },
    {
      key: "home", fa: "خیابان خانه", tip: "همه‌چیز با هم؛ تا درِ خانهٔ زی و رو ادامه بده.",
      goal: 3800, gap: [270, 315],
      sky: ["#5e3a6b", "#f0b7a5"], far: "#7a3d62", near: "#b23a30",
      street: "#1d1a24", accent: "#f2c23a", night: true,
      kinds: ["sign", "box", "plank", "branch"],
    },
  ];

  /* ────────── بذر و ساخت مرحله ────────── */
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** چیدمان تکرارپذیر یک مرحله: اشیای چوبی و درِ پایان. */
  function stageLayout(index) {
    var st = STAGES[index];
    var rnd = mulberry(3000 + index * 811);
    var anchors = [];
    var x = 360, last = null;
    while (x < st.goal - 140) {
      var kind = st.kinds[Math.floor(rnd() * st.kinds.length)];
      if (kind === last && st.kinds.length > 1) {
        kind = st.kinds[(st.kinds.indexOf(kind) + 1) % st.kinds.length];
      }
      last = kind;
      // ارتفاع‌ها در باندی می‌مانند که با یک تاب قابل گرفتن باشد
      var y = Math.round(130 + rnd() * 120);
      anchors.push({ x: Math.round(x), y: y, kind: kind });
      x += st.gap[0] + rnd() * (st.gap[1] - st.gap[0]);
    }
    return { anchors: anchors, goal: st.goal };
  }

  /* ────────── صدا ────────── */
  var audio = null;
  function tone(freq, dur, type, gain, delay) {
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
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
    grab: function () { tone(620, 0.07, "triangle", 0.04); },
    fly: function () { tone(760, 0.09, "sine", 0.04); },
    fall: function () { tone(140, 0.18, "square", 0.05); },
    win: function () { tone(523, 0.13, "sine", 0.06); tone(659, 0.13, "sine", 0.06, 0.1); tone(784, 0.24, "sine", 0.07, 0.2); },
    over: function () { tone(300, 0.18, "sine", 0.05); tone(200, 0.28, "sine", 0.05, 0.16); },
  };

  /* ────────── تصویر رو ────────── */
  var sprite = new Image();
  var spriteReady = false;
  sprite.onload = function () { spriteReady = true; };
  sprite.src = "../../assets/img/worlds/zero-ro.webp";

  HV.register({
    key: "swing",
    fa: "تابِ چوبی",
    start: function (host) {
      var stage = 0, hearts = 3, grabs = 0, falls = 0, retries = 0;
      var best = 0;
      var saved = HV.progress.load("swing");
      if (saved && saved.best) best = Math.max(0, Math.min(STAGES.length, saved.best));

      function frame(sub) {
        HV.clear(host);
        var wrap = el("div", "hv-game sw");
        var bar = el("div", "hv-game__bar");
        var left = el("div", "hv-game__title");
        var av = el("span", "sw-avatar");
        av.innerHTML = '<img src="../../assets/img/worlds/zero-ro.webp" alt="" width="36" height="36">';
        left.appendChild(av);
        left.appendChild(el("strong", "", "تابِ چوبی"));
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
        try { seen = localStorage.getItem("hivaro:swing-tutorial") === "1"; } catch (e) {}
        if (seen) { done(); return; }
        var ov = el("div", "sw-tut");
        var card = el("div", "sw-tut__card");
        var pic = el("img", "sw-tut__pic");
        pic.src = "../../assets/img/worlds/zero-ro.webp";
        pic.alt = "رو، ابرقهرمان شهر زیرو";
        card.appendChild(pic);
        var text = el("div", "sw-tut__text");
        text.appendChild(el("h2", "", "رو روی شهر تاب می‌خورد"));
        var ul = el("ol", "sw-tut__steps");
        [
          "دکمه را نگه دار تا طناب به نزدیک‌ترین شیء چوبی بچسبد.",
          "همان‌طور که تاب می‌خوری، دکمه را رها کن تا به جلو پرواز کنی.",
          "اگر روی خیابان بیفتی یک جان از دست می‌دهی؛ سه جان داری.",
        ].forEach(function (t) { ul.appendChild(el("li", "", t)); });
        text.appendChild(ul);
        var go = el("button", "btn btn--primary", "باشه، می‌تابم");
        go.type = "button";
        go.addEventListener("click", function () {
          try { localStorage.setItem("hivaro:swing-tutorial", "1"); } catch (e) {}
          ov.remove();
          done();
        });
        text.appendChild(go);
        card.appendChild(text);
        ov.appendChild(card);
        document.body.appendChild(ov);
      }

      /* ────────── یک مرحله ────────── */
      var raf = 0, running = false, muted = false;

      function playStage() {
        var st = STAGES[stage];
        var layout = stageLayout(stage);
        hearts = 3;
        var body = frame("مرحله " + (stage + 1) + " از " + STAGES.length);
        HV.setLevel(stage + 1);
        HV.setDifficulty(["easy", "normal", "hard", "hard"][stage]);

        var hud = el("div", "sw-hud");
        var heartsEl = el("span", "sw-chip sw-chip--lives", "");
        var grabEl = el("span", "sw-chip", "تاب: ۰");
        var stageEl = el("span", "sw-chip sw-chip--soft", st.fa);
        hud.appendChild(heartsEl); hud.appendChild(grabEl); hud.appendChild(stageEl);
        body.appendChild(hud);

        var prog = el("div", "sw-progress");
        var progFill = el("span", "sw-progress__fill");
        prog.appendChild(progFill);
        body.appendChild(prog);

        var stageWrap = el("div", "sw-stage");
        var canvas = document.createElement("canvas");
        canvas.className = "sw-canvas";
        canvas.width = W; canvas.height = H;
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", "صحنهٔ بازی: رو با نگه‌داشتن دکمه به شیء چوبی می‌چسبد و تاب می‌خورد.");
        stageWrap.appendChild(canvas);
        var hint = el("p", "sw-tip", st.tip);
        stageWrap.appendChild(hint);
        body.appendChild(stageWrap);

        var tools = el("div", "sw-tools");
        var holdBtn = el("button", "btn btn--primary sw-hold", "نگه دار / رها کن");
        holdBtn.type = "button";
        tools.appendChild(holdBtn);
        var soundBtn = el("button", "btn btn--ghost btn--sm", muted ? "صدا: خاموش" : "صدا: روشن");
        soundBtn.type = "button";
        soundBtn.addEventListener("click", function () {
          muted = !muted;
          try { localStorage.setItem("hivaro-sound", muted ? "off" : "on"); } catch (e) {}
          soundBtn.textContent = muted ? "صدا: خاموش" : "صدا: روشن";
          if (!muted) sfx.grab();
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

        var player = { x: 200, y: 215, vx: 330, vy: -40, w: 34, h: 66 };
        var rope = null, ropeLen = 0;  // شیء چوبی که طناب به آن بسته است
        var holding = false, armed = false;
        var respawn = null;            // آخرین نقطهٔ امن بعد از تاب
        var done = false, t = 0, last = 0, cam = 0, invuln = 0;

        function heartsText() {
          var s = "";
          for (var i = 0; i < 3; i++) s += i < hearts ? "♥" : "♡";
          return s;
        }
        heartsEl.textContent = heartsText();
        grabEl.textContent = "تاب: ۰";

        function nearestAnchor() {
          var bestA = null, bestD = Infinity;
          for (var i = 0; i < layout.anchors.length; i++) {
            var a = layout.anchors[i];
            var dx = a.x - player.x;
            if (dx < -90 || dx > GRAB) continue;    // فقط رو به جلو و در برد
            if (a.y > player.y + 30) continue;      // شیء باید بالاتر باشد
            var d = Math.hypot(dx, a.y - player.y);
            if (d < GRAB && d < bestD) { bestD = d; bestA = a; }
          }
          return bestA;
        }

        function grab() {
          if (done || S.paused || rope) return;
          var a = nearestAnchor();
          if (!a) return;
          rope = a;
          ropeLen = Math.max(96, Math.min(230, Math.hypot(player.x - a.x, player.y - a.y)));
          grabs++;
          grabEl.textContent = "تاب: " + grabs;
          respawn = { x: a.x + 10, y: a.y + 60 };
          track("move", "grab", grabs);
          if (!muted) sfx.grab();
        }

        function release() {
          if (!rope) return;
          var ax = rope.x, ay = rope.y;
          rope = null;
          // رهاکردن یک تکان کوچک رو به جلو می‌دهد تا پرش همیشه ممکن باشد
          player.vx = Math.max(player.vx, 300) + RELEASE_BOOST;
          player.vy = Math.min(player.vy, 160) - 40;
          // از مرکز طناب کمی فاصله بده تا تکان به سمت داخل نباشد
          if (player.x < ax) player.vx = Math.max(player.vx, 300);
          if (!muted) sfx.fly();
        }

        function press() {
          if (done || S.paused) return;
          holding = true;
          armed = true;   // نخستین لمس، بازی را شروع می‌کند
          grab();
        }
        function lift() {
          holding = false;
          release();
        }

        holdBtn.addEventListener("pointerdown", function (e) { e.preventDefault(); press(); });
        ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
          holdBtn.addEventListener(ev, lift);
        });
        canvas.addEventListener("pointerdown", function (e) { e.preventDefault(); press(); });
        ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
          canvas.addEventListener(ev, lift);
        });
        var onKey = function (e) {
          if (e.code === "Space" || e.code === "ArrowUp" || e.key === " ") {
            if (document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
            e.preventDefault();
            if (!e.repeat) press();
          }
        };
        var onKeyUp = function (e) {
          if (e.code === "Space" || e.code === "ArrowUp" || e.key === " ") lift();
        };
        window.addEventListener("keydown", onKey);
        window.addEventListener("keyup", onKeyUp);

        function reset() {
          player.x = 200; player.y = 215; player.vx = 330; player.vy = -40;
          rope = null; ropeLen = 0; holding = false; armed = false; respawn = null;
          cam = 0; invuln = 0; grabs = 0;
          hearts = 3;
          heartsEl.textContent = heartsText();
          grabEl.textContent = "تاب: ۰";
          progFill.style.width = "0%";
        }

        function hurt() {
          if (invuln > 0 || done) return;
          hearts--; falls++;
          invuln = 1.2;
          track("fail", "fall", stage + 1);
          if (!muted) sfx.fall();
          heartsEl.textContent = heartsText();
          if (hearts <= 0) { gameOver(); return; }
          var at = respawn || { x: 200, y: 215 };
          player.x = Math.max(50, at.x);
          player.y = at.y;
          player.vx = 300; player.vy = -260;
          rope = null; ropeLen = 0;
        }

        function gameOver() {
          if (done) return;
          done = true; running = false;
          if (!muted) sfx.over();
          track("quit", "hearts", stage + 1);
          var over = el("div", "sw-over");
          var card = el("div", "sw-over__card");
          card.appendChild(el("h3", "", "جان‌ها تمام شد"));
          card.appendChild(el("p", "muted small", "در " + st.fa + " روی خیابان افتادی. دوباره از همین مرحله شروع کن."));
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
          window.removeEventListener("keyup", onKeyUp);
          window.removeEventListener("resize", onResize);
        }

        function complete() {
          if (done) return;
          done = true; running = false;
          window.removeEventListener("keydown", onKey);
          window.removeEventListener("keyup", onKeyUp);
          window.removeEventListener("resize", onResize);
          if (!muted) sfx.win();
          track("success", st.key, stage + 1);
          best = Math.max(best, stage + 1);
          HV.progress.save("swing", { best: best });
          stage++;
          if (stage >= STAGES.length) { finishAll(); return; }
          var next = el("div", "sw-over");
          var card = el("div", "sw-over__card");
          card.appendChild(el("h3", "", "مرحلهٔ " + stage + " تمام شد"));
          card.appendChild(el("p", "muted small", "تاب‌ها: " + grabs + " — جان‌های باقی‌مانده: " + hearts));
          var row = el("div", "hero__actions");
          var go = el("button", "btn btn--primary", "مرحلهٔ بعد");
          go.type = "button";
          go.addEventListener("click", function () {
            next.remove();
            playStage();
          });
          row.appendChild(go);
          card.appendChild(row);
          next.appendChild(card);
          body.appendChild(next);
        }

        function finishAll() {
          var summary = { stages: STAGES.length, grabs: grabs, falls: falls, retries: retries };
          if (window.HVGamesUI && window.HVGamesUI.done) {
            window.HVGamesUI.done(host, {
              title: "رو به خانه رسید",
              summary: summary,
              lines: [
                { label: "مرحله‌ها", text: STAGES.length + " از " + STAGES.length },
                { label: "تاب‌ها", text: grabs + " تاب" },
                { label: "افتادن", text: falls + " بار" },
              ],
            });
            return;
          }
          HV.clear(host);
          HV.feedbackCard(host, {
            title: "رو به خانه رسید",
            lines: [{ label: "مرحله‌ها", text: STAGES.length + " از " + STAGES.length }],
            note: "این بازی دربارهٔ زمان‌بندی و هماهنگی است؛ نتیجهٔ یک اجرا را به‌عنوان توانایی ثابت در نظر نگیر.",
          });
        }

        /* ────────── رسم ────────── */
        function skyline(color, offset, baseY, seed) {
          ctx.fillStyle = color;
          var step = 92;
          var start = Math.floor((cam * offset) / step) * step;
          for (var x = start - step; x < cam * offset + W + step; x += step) {
            var n = Math.abs(Math.sin((x + seed) * 0.013)) * 60 + 40;
            var sx = x - cam * offset;
            ctx.fillRect(sx, baseY - n, step - 8, n);
            ctx.fillRect(sx + 14, baseY - n - 12, step - 36, 12);
          }
        }

        function drawAnchor(a, sx) {
          ctx.save();
          ctx.translate(sx, a.y);
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#1d3b3f";
          if (a.kind === "branch") {
            ctx.strokeStyle = "#3e8f5b"; ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(-26, -10); ctx.quadraticCurveTo(0, 14, 26, -10); ctx.stroke();
            ctx.fillStyle = "#c4457e";
            for (var i = -1; i <= 1; i++) {
              ctx.beginPath(); ctx.arc(i * 16, -6 - Math.abs(i) * 4, 5, 0, Math.PI * 2); ctx.fill();
            }
          } else if (a.kind === "box") {
            ctx.fillStyle = "#c9a07a";
            ctx.fillRect(-24, -16, 48, 32);
            ctx.strokeRect(-24, -16, 48, 32);
            ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(24, 0); ctx.stroke();
          } else if (a.kind === "plank") {
            ctx.fillStyle = "#a9743f";
            ctx.fillRect(-34, -9, 68, 18);
            ctx.strokeRect(-34, -9, 68, 18);
            ctx.strokeStyle = "rgba(29,59,63,.35)"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-24, -9); ctx.lineTo(-24, 9); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(24, -9); ctx.lineTo(24, 9); ctx.stroke();
          } else {
            ctx.fillStyle = "#b23a30";
            ctx.beginPath();
            ctx.moveTo(-30, -18); ctx.lineTo(30, -18); ctx.lineTo(30, 16); ctx.lineTo(-30, 16);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#f2f6de";
            ctx.fillRect(-22, -10, 44, 14);
            ctx.fillStyle = "#1d3b3f";
            ctx.fillRect(-16, -6, 24, 4);
          }
          ctx.restore();
        }

        function drawGate(sx) {
          ctx.save();
          ctx.translate(sx, GROUND);
          ctx.fillStyle = "#2c8c8f";
          ctx.fillRect(-44, -150, 88, 150);
          ctx.strokeStyle = "#1d3b3f"; ctx.lineWidth = 4;
          ctx.strokeRect(-44, -150, 88, 150);
          ctx.fillStyle = "#f2f6de";
          ctx.fillRect(-30, -136, 60, 18);
          ctx.fillStyle = "#1d3b3f";
          ctx.beginPath();
          ctx.moveTo(-20, 0); ctx.lineTo(-20, -96);
          ctx.quadraticCurveTo(0, -122, 20, -96);
          ctx.lineTo(20, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#f2c23a";
          ctx.beginPath(); ctx.arc(12, -52, 4, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        function drawPlayer() {
          var x = player.x - cam, y = player.y;
          ctx.save();
          if (invuln > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.45;
          if (spriteReady) {
            ctx.drawImage(sprite, x - 27, y - 60, 54, 66);
          } else {
            ctx.fillStyle = "#2c8c8f";
            ctx.fillRect(x - 16, y - 56, 32, 56);
            ctx.fillStyle = "#c4457e";
            ctx.beginPath(); ctx.arc(x, y - 62, 14, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }

        function draw() {
          var st = STAGES[stage];
          var g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, st.sky[0]); g.addColorStop(1, st.sky[1]);
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

          ctx.fillStyle = st.night ? "rgba(246,236,200,.8)" : "rgba(255,247,210,.95)";
          ctx.beginPath(); ctx.arc(790 - (cam * 0.05) % 200, 84, 42, 0, Math.PI * 2); ctx.fill();

          skyline(st.far, 0.35, GROUND - 20, 11);
          skyline(st.near, 0.6, GROUND, 71);

          // خیابان
          ctx.fillStyle = st.street;
          ctx.fillRect(0, GROUND, W, H - GROUND);
          ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 3;
          ctx.setLineDash([26, 22]);
          ctx.beginPath(); ctx.moveTo(0, GROUND + 16); ctx.lineTo(W, GROUND + 16); ctx.stroke();
          ctx.setLineDash([]);

          // اشیای چوبی
          layout.anchors.forEach(function (a) {
            var sx = a.x - cam;
            if (sx < -60 || sx > W + 60) return;
            drawAnchor(a, sx);
          });

          // طناب
          if (rope) {
            ctx.strokeStyle = "#7a4b22"; ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(rope.x - cam, rope.y);
            ctx.lineTo(player.x - cam, player.y - 30);
            ctx.stroke();
          }

          if (layout.goal - cam < W + 80) drawGate(layout.goal - cam);

          drawPlayer();
        }

        /* ────────── حلقه ────────── */
        function loop(ts) {
          if (!running) return;
          if (!last) last = ts;
          var dt = Math.min(0.05, (ts - last) / 1000);
          last = ts;
          if (!S.paused && !done && armed) {
            t += dt;
            if (invuln > 0) invuln -= dt;

            player.vy += GRAVITY * dt;
            player.x += player.vx * dt;
            player.y += player.vy * dt;

            if (rope) {
              var dx = player.x - rope.x, dy = player.y - rope.y;
              var len = Math.hypot(dx, dy);
              if (len > 0) {
                var nx = dx / len, ny = dy / len;
                // اگر از طناب دور شد، روی دایرهٔ طناب برگردانده می‌شود
                var limit = ropeLen;
                if (len > limit) {
                  player.x = rope.x + nx * limit;
                  player.y = rope.y + ny * limit;
                  var radial = player.vx * nx + player.vy * ny;
                  player.vx -= radial * nx;
                  player.vy -= radial * ny;
                }
              }
              // کمک کوچک رو به جلو، تا هر تاب بازیکن را جلو ببرد
              player.vx += PUMP * dt;
              if (!holding) release();
            } else {
              player.vx *= (1 - 0.25 * dt);
            }

            // سقف سرعت: تاب‌های پشت‌سرهم نباید بازیکن را از میدان بیرون ببرند
            if (player.vx > 950) player.vx = 950;
            if (player.vx < -180) player.vx = -180;

            if (player.x >= layout.goal - 10) { complete(); }
            else if (player.y >= GROUND - 6) { hurt(); }

            cam = Math.max(0, player.x - 260);
            progFill.style.width = Math.min(100, (player.x / layout.goal) * 100) + "%";
          }
          draw();
          if (running) raf = requestAnimationFrame(loop);
        }

        running = true; last = 0;
        raf = requestAnimationFrame(loop);
        window.addEventListener("pagehide", teardown, { once: true });
      }

      /* ────────── انتخاب نقطهٔ شروع ────────── */
      function pickStart() {
        if (best <= 0 || best >= STAGES.length) { stage = 0; playStage(); return; }
        var body = frame("ادامه یا شروع تازه");
        var card = el("div", "sw-start");
        card.appendChild(el("h2", "", "از کجا شروع کنیم؟"));
        card.appendChild(el("p", "sw-start__text",
          "دفعهٔ پیش تا مرحلهٔ " + best + " رسیدی. می‌توانی از مرحلهٔ بعد ادامه بدهی یا از اول بتابی."));
        var row = el("div", "sw-start__row");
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
  window.HVGamesDebug.swingStage = stageLayout;
  window.HVGamesDebug.SWING_STAGES = STAGES.length;
  window.HVGamesDebug.swingStageKinds = function (i) { return STAGES[i].kinds.slice(); };
})();
