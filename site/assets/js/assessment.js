/* DAMAUp Smart Assessment — موتور امتیازدهی و دادهٔ نمایشی
   فرمول‌ها عیناً از فایل 03_Assessment_Analytics.xlsx (شیت Responses و Dashboard) پیاده شده‌اند.
   این نسخه بدون سرور کار می‌کند و داده را در localStorage مرورگر نگه می‌دارد. */
(function (global) {
  "use strict";

  /* ================= ثابت‌ها ================= */
  var PRE_KEYS = { A1: 2, A2: 3, A3: 1, A4: 4, C1: 2, C2: 1, C3: 4, C4: 3 };
  var POST_KEYS = { PA1: 2, PA2: 3, PA3: 1, PA4: 4, PC1: 2, PC2: 1, PC3: 4, PC4: 3 };
  var S_CODES = ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9"];
  var NEED_TITLES = {
    1: "ایده‌پردازی و داستان", 2: "پرامپت‌نویسی", 3: "تولید تصویر", 4: "طراحی شخصیت",
    5: "ثبات شخصیت", 6: "کنترل سبک بصری", 7: "تولید ویدئو", 8: "انیمیشن",
    9: "صداگذاری و دوبله", 10: "تدوین", 11: "فیلم کوتاه", 12: "محتوای تبلیغاتی", 13: "درآمدزایی"
  };
  var GROUP_INFO = {
    A: { fa: "نوآموز", rec: "مبانی و تمرین هدایت‌شده" },
    B: { fa: "ابزارشناس", rec: "داستان، زبان تصویر، راکورد" },
    C: { fa: "هنرمند", rec: "گردش کار و ابزارهای هوشمند" },
    D: { fa: "پیشرفته", rec: "پروژه و تمرین تکمیلی" },
    NA: { fa: "دادهٔ ناکافی", rec: "ارزیابی کوتاه در شروع" }
  };

  var DEFAULT_SETTINGS = {
    expected: 48, threshold: 60,
    w_knowledge: 0.7, w_self: 0.3, w_practical: 0.5, w_self_tool: 0.5
  };

  /* ================= ابزار ================= */
  function num(v) {
    if (v === null || v === undefined || v === "") return null;
    var n = Number(v);
    return isNaN(n) ? null : n;
  }
  function round1(n) { return Math.round(n * 10) / 10; }
  function isNum(v) { return typeof v === "number" && isFinite(v); }

  /* ================= موتور امتیازدهی ================= */
  function testScore(ans, keys) {
    // ۲۵ امتیاز برای هر پاسخ درست؛ فقط اگر هر چهار سؤال پاسخ داده شده باشد
    var codes = Object.keys(keys), correct = 0;
    for (var i = 0; i < codes.length; i++) {
      var v = num(ans[codes[i]]);
      if (v === null) return null;
      if (v === keys[codes[i]]) correct++;
    }
    return 25 * correct;
  }

  function compute(r, s) {
    s = s || DEFAULT_SETTINGS;
    var o = {};

    o.preAI = testScore(r, { A1: PRE_KEYS.A1, A2: PRE_KEYS.A2, A3: PRE_KEYS.A3, A4: PRE_KEYS.A4 });
    o.preC = testScore(r, { C1: PRE_KEYS.C1, C2: PRE_KEYS.C2, C3: PRE_KEYS.C3, C4: PRE_KEYS.C4 });

    var litSelf = num(r.LIT_SELF), contentSelf = num(r.CONTENT_SELF), exp = num(r.EXP);

    // سواد هوش مصنوعی = آزمون دانش × وزن + خودارزیابی × ۲۵ × وزن
    o.aiLit = (o.preAI !== null && litSelf !== null)
      ? round1(o.preAI * s.w_knowledge + litSelf * 25 * s.w_self) : null;

    // دانش محتوا
    o.contentKnow = (o.preC !== null && contentSelf !== null)
      ? round1(o.preC * s.w_knowledge + contentSelf * 25 * s.w_self) : null;

    // مهارت ابزار: میانگین ۹ مهارت × ۲۵، ترکیب‌شده با تمرین عملی
    var vals = S_CODES.map(function (c) { return num(r[c]); });
    var completeS = vals.every(function (v) { return v !== null; });
    var avgS = completeS ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : null;
    var practical = num(r.PRACTICAL);
    if (avgS !== null) {
      o.toolSkill = (practical !== null)
        ? round1(avgS * 25 * s.w_self_tool + practical * s.w_practical)
        : round1(avgS * 25);
    } else { o.toolSkill = null; }

    o.experience = exp !== null ? exp * 25 : null;

    // آمادگی فنی = (دستگاه/۳ + حساب/۲ + اینترنت/۲) / ۳ × ۱۰۰
    var dev = num(r.DEVICE), acc = num(r.ACCESS), net = num(r.INTERNET);
    o.tech = (dev !== null && acc !== null && net !== null)
      ? round1(((dev / 3) + (acc / 2) + (net / 2)) / 3 * 100) : null;

    // وضعیت شواهد
    if (!completeS) o.evidence = "ناقص";
    else if (practical !== null) o.evidence = "همراه تمرین";
    else o.evidence = "خوداظهاری";

    // گروه‌بندی
    if (o.toolSkill === null || o.contentKnow === null) o.group = "NA";
    else if (o.toolSkill >= s.threshold && o.contentKnow >= s.threshold) o.group = "D";
    else if (o.toolSkill >= s.threshold) o.group = "B";
    else if (o.contentKnow >= s.threshold) o.group = "C";
    else o.group = "A";

    // اعتبار اولویت‌ها
    var n1 = num(r.N1), n2 = num(r.N2), n3 = num(r.N3);
    if (n1 === null || n2 === null || n3 === null) o.priorityValid = "ناقص";
    else if (n1 === n2 || n1 === n3 || n2 === n3) o.priorityValid = "تکراری";
    else o.priorityValid = "معتبر";

    // پس از رویداد
    var post = r.post || {};
    o.postAI = testScore(post, { PA1: POST_KEYS.PA1, PA2: POST_KEYS.PA2, PA3: POST_KEYS.PA3, PA4: POST_KEYS.PA4 });
    o.postC = testScore(post, { PC1: POST_KEYS.PC1, PC2: POST_KEYS.PC2, PC3: POST_KEYS.PC3, PC4: POST_KEYS.PC4 });
    o.dAI = (o.preAI !== null && o.postAI !== null) ? o.postAI - o.preAI : null;
    o.dC = (o.preC !== null && o.postC !== null) ? o.postC - o.preC : null;
    var practicalAfter = num(post.PRACTICAL);
    o.dPractical = (practical !== null && practicalAfter !== null) ? practicalAfter - practical : null;
    o.sat = num(post.SAT);
    o.done = num(post.DONE);
    return o;
  }

  function mean(arr) {
    var v = arr.filter(isNum);
    if (!v.length) return null;
    return round1(v.reduce(function (a, b) { return a + b; }, 0) / v.length);
  }

  /* ================= تجمیع ================= */
  function aggregate(rows, s) {
    s = s || DEFAULT_SETTINGS;
    var withCode = rows.filter(function (r) { return r.id; });
    var derived = withCode.map(function (r) { return { r: r, d: compute(r, s) }; });
    var valid = derived.filter(function (x) { return x.d.group !== "NA"; });

    var groups = { A: 0, B: 0, C: 0, D: 0 };
    valid.forEach(function (x) { groups[x.d.group]++; });
    var groupTotal = groups.A + groups.B + groups.C + groups.D;

    var indicators = [
      { key: "aiLit", label: "سواد هوش مصنوعی" },
      { key: "toolSkill", label: "مهارت ابزار" },
      { key: "contentKnow", label: "دانش محتوا" },
      { key: "experience", label: "تجربهٔ پروژه" },
      { key: "tech", label: "آمادگی فنی" }
    ].map(function (ind) {
      var vals = derived.map(function (x) { return x.d[ind.key]; }).filter(isNum);
      return { key: ind.key, label: ind.label, mean: mean(vals), count: vals.length };
    });

    var priority = [];
    for (var k = 1; k <= 13; k++) {
      var c1 = 0, c2 = 0, c3 = 0;
      derived.forEach(function (x) {
        if (x.d.priorityValid !== "معتبر") return;
        if (num(x.r.N1) === k) c1++;
        if (num(x.r.N2) === k) c2++;
        if (num(x.r.N3) === k) c3++;
      });
      priority.push({ code: k, title: NEED_TITLES[k], c1: c1, c2: c2, c3: c3, weighted: 3 * c1 + 2 * c2 + c3 });
    }
    priority.sort(function (a, b) { return b.weighted - a.weighted; });

    var evidence = { "همراه تمرین": 0, "خوداظهاری": 0, "ناقص": 0 };
    derived.forEach(function (x) { evidence[x.d.evidence] = (evidence[x.d.evidence] || 0) + 1; });

    var deviceWeak = derived.filter(function (x) {
      var v = num(x.r.DEVICE); return v !== null && v < 2;
    }).length;
    var accessWeak = derived.filter(function (x) {
      var v = num(x.r.ACCESS); return v !== null && v < 2;
    }).length;

    return {
      declared: s.expected,
      responses: withCode.length,
      coverage: s.expected > 0 ? round1(withCode.length / s.expected * 100) : null,
      groupTotal: groupTotal,
      groups: groups,
      groupShare: {
        A: groupTotal ? round1(groups.A / groupTotal * 100) : null,
        B: groupTotal ? round1(groups.B / groupTotal * 100) : null,
        C: groupTotal ? round1(groups.C / groupTotal * 100) : null,
        D: groupTotal ? round1(groups.D / groupTotal * 100) : null
      },
      insufficient: withCode.length - groupTotal,
      indicators: indicators,
      priority: priority,
      evidence: evidence,
      deviceWeak: deviceWeak,
      accessWeak: accessWeak,
      dAI: mean(derived.map(function (x) { return x.d.dAI; })),
      dAIcount: derived.filter(function (x) { return isNum(x.d.dAI); }).length,
      dC: mean(derived.map(function (x) { return x.d.dC; })),
      dCcount: derived.filter(function (x) { return isNum(x.d.dC); }).length,
      dPractical: mean(derived.map(function (x) { return x.d.dPractical; })),
      dPracticalCount: derived.filter(function (x) { return isNum(x.d.dPractical); }).length,
      sat: mean(derived.map(function (x) { return x.d.sat; })),
      satCount: derived.filter(function (x) { return isNum(x.d.sat); }).length,
      doneRate: (function () {
        var v = derived.map(function (x) { return x.d.done; }).filter(isNum);
        if (!v.length) return null;
        return round1(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 100);
      })(),
      doneCount: derived.filter(function (x) { return isNum(x.d.done); }).length,
      rows: derived
    };
  }

  /* ================= تصمیم‌های آموزشی ================= */
  function recommendations(agg) {
    var out = [];
    var n = agg.groupTotal || 0;
    if (!n) return out;
    var share = function (g) { return agg.groups[g] / n * 100; };
    if (share("A") >= 30) out.push({
      title: "افزایش زمان مبانی و آماده‌سازی",
      why: "دست‌کم ۳۰٪ گروه در سطح نوآموز هستند.",
      action: "۳۵ دقیقهٔ مبانی هوش مصنوعی را به ۵۰ دقیقه برسانید و یک تمرین هدایت‌شده اضافه کنید."
    });
    if (agg.deviceWeak > 0 && agg.deviceWeak / Math.max(agg.responses, 1) >= 0.25) out.push({
      title: "بازطراحی تمرین برای دستگاه ضعیف",
      why: "دست‌کم ۲۵٪ بدون دستگاه مناسب یا فقط با گوشی هستند.",
      action: "تمرین‌های گروهی و ابزار قابل استفاده با گوشی را جایگزین تمرین‌های سنگین کنید."
    });
    if (share("D") >= 20) out.push({
      title: "تمرین تکمیلی برای گروه پیشرفته",
      why: "دست‌کم ۲۰٪ گروه در سطح پیشرفته هستند.",
      action: "یک مسیر پروژهٔ موازی با تمرین دشوارتر و منتور اختصاصی طراحی کنید."
    });
    if (agg.dAI !== null && agg.dAI < 20) out.push({
      title: "بازبینی روش آموزش مفاهیم هوش مصنوعی",
      why: "میانگین تغییر دانش هوش مصنوعی کمتر از ۲۰ امتیاز است.",
      action: "مثال‌های عملی بیشتر و آزمون کوتاه میان‌رویداد اضافه کنید."
    });
    if (agg.dPractical !== null && agg.dPractical < 0) out.push({
      title: "بررسی افت مهارت عملی",
      why: "میانگین تغییر تمرین عملی منفی است.",
      action: "زمان تمرین را افزایش دهید و معیارهای ارزیابی تمرین را یکسان کنید."
    });
    if (agg.insufficient > 0) out.push({
      title: "تکمیل داده‌های ناقص",
      why: agg.insufficient + " پاسخ‌دهنده دادهٔ کافی برای گروه‌بندی ندارد.",
      action: "در شروع رویداد یک ارزیابی کوتاه برای این افراد برگزار کنید."
    });
    return out;
  }

  /* ================= ذخیره‌سازی ================= */
  var KEY = "dama-assess-v1";

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return null;
  }
  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  function uid(prefix) {
    return (prefix || "ID") + "-" + Date.now().toString(36).toUpperCase().slice(-5) +
      Math.random().toString(36).toUpperCase().slice(2, 5);
  }

  /* ================= دادهٔ نمایشی ================= */
  function prng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function demoRows(settings) {
    var rnd = prng(20261203);
    var rows = [];
    var fields = ["انیمیشن", "فیلم و سریال", "بازی و سرگرمی", "داستان و فیلم‌نامه", "محتوای دیجیتال", "هنرهای تجسمی"];
    var ages = ["زیر ۱۲", "۱۲–۱۵", "۱۶–۱۸", "۱۹–۲۴", "۲۵–۳۴", "۳۵–۴۴", "۴۵+"];
    var needsPool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

    for (var i = 0; i < 42; i++) {
      var tier = rnd();                       // 0.30 نوآموز، 0.35 میانی، 0.25 پیشرفته، 0.10 ناقص
      var level = tier < 0.30 ? 0 : tier < 0.65 ? 1 : tier < 0.90 ? 2 : -1;
      var base = level === 0 ? 1 : level === 1 ? 2 : 3;
      var jitter = function (b) { return Math.max(0, Math.min(4, b + (rnd() < 0.35 ? (rnd() < 0.5 ? -1 : 1) : 0))); };
      // مهارت ابزار: سطح پایین ۱–۲، میانی ۲–۳، پیشرفته ۳–۴
      var skillVal = function () {
        if (level === 0) return rnd() < 0.65 ? 1 : 2;
        if (level === 1) return rnd() < 0.45 ? 2 : 3;
        return rnd() < 0.5 ? 3 : 4;
      };
      var pickCorrect = function (p) {
        var r = rnd();
        if (r < 0.05) return 5; // نمی‌دانم
        return r < p ? null : null; // placeholder, تعیین در پایین
      };

      var ansA = {}, ansC = {};
      ["A1", "A2", "A3", "A4"].forEach(function (k) {
        var p = level === 0 ? 0.30 : level === 1 ? 0.55 : 0.82;
        var r = rnd();
        ansA[k] = r < 0.04 ? 5 : (r < p ? PRE_KEYS[k] : 1 + Math.floor(rnd() * 4));
      });
      ["C1", "C2", "C3", "C4"].forEach(function (k) {
        var p = level === 0 ? 0.28 : level === 1 ? 0.52 : 0.80;
        var r = rnd();
        ansC[k] = r < 0.04 ? 5 : (r < p ? PRE_KEYS[k] : 1 + Math.floor(rnd() * 4));
      });

      var row = {
        id: "P-" + String(1000 + i),
        AGE: ages[Math.floor(rnd() * ages.length)],
        FIELD: fields[Math.floor(rnd() * fields.length)],
        FREQ: ["هرگز", "۱–۳ بار", "هفتگی", "روزانه"][Math.min(3, base - 1 + Math.floor(rnd() * 2))],
        LIT_SELF: Math.max(0, Math.min(4, skillVal() - (rnd() < 0.3 ? 1 : 0))),
        CONTENT_SELF: Math.max(0, Math.min(4, skillVal() - (rnd() < 0.35 ? 1 : 0))),
        EXP: Math.max(0, Math.min(4, base - 1 + Math.floor(rnd() * 2))),
        N1: 0, N2: 0, N3: 0,
        DEVICE: Math.min(3, base),
        ACCESS: Math.min(2, base - 1 + Math.floor(rnd() * 2)),
        INTERNET: Math.min(2, base - 1 + Math.floor(rnd() * 2)),
        PRACTICAL: null
      };
      S_CODES.forEach(function (c) { row[c] = skillVal(); });
      Object.keys(ansA).forEach(function (k) { row[k] = ansA[k]; });
      Object.keys(ansC).forEach(function (k) { row[k] = ansC[k]; });

      // ۱۰٪ دادهٔ ناقص (بدون بخشی از مهارت‌ها)
      if (level === -1) { delete row.S7; delete row.S8; delete row.S9; }

      // اولویت‌ها
      var shuffled = needsPool.slice().sort(function () { return rnd() - 0.5; });
      row.N1 = shuffled[0]; row.N2 = shuffled[1]; row.N3 = shuffled[2];
      if (rnd() < 0.06) row.N2 = row.N1; // تکراری برای آزمون اعتبار

      // تمرین عملی برای بخشی
      if (level >= 1 && rnd() < 0.55) row.PRACTICAL = Math.round((base * 14 + rnd() * 20));

      // پس از رویداد برای ~۷۰٪
      if (rnd() < 0.70) {
        var post = {};
        ["PA1", "PA2", "PA3", "PA4"].forEach(function (k) {
          var p = level === 0 ? 0.62 : level === 1 ? 0.75 : 0.88;
          post[k] = rnd() < p ? POST_KEYS[k] : 1 + Math.floor(rnd() * 4);
        });
        ["PC1", "PC2", "PC3", "PC4"].forEach(function (k) {
          var p = level === 0 ? 0.60 : level === 1 ? 0.74 : 0.88;
          post[k] = rnd() < p ? POST_KEYS[k] : 1 + Math.floor(rnd() * 4);
        });
        if (row.PRACTICAL !== null && rnd() < 0.75) {
          post.PRACTICAL = Math.max(0, Math.min(100, row.PRACTICAL + Math.round(rnd() * 30 - 6)));
        }
        post.SAT = 3 + Math.round(rnd() * 2);
        post.DONE = rnd() < (level === 0 ? 0.55 : level === 1 ? 0.72 : 0.86) ? 1 : 0;
        row.post = post;
      }
      rows.push(row);
    }
    return rows;
  }

  function defaultState() {
    var id = "EV-1404-AI-01";
    return {
      version: 1,
      activeId: id,
      assessments: [{
        id: id,
        title: "ورکشاپ روایت‌گری با هوش مصنوعی",
        org: "داماپ — رویداد نمونه",
        module: "فیلم‌سازی و انیمیشن با هوش مصنوعی",
        date: "۲۵ آذر ۱۴۰۴",
        settings: Object.assign({}, DEFAULT_SETTINGS),
        status: "open",
        demo: true
      }],
      responses: (function () { var o = {}; o[id] = demoRows(); return o; })()
    };
  }

  function getState() {
    var st = load();
    if (!st || !st.assessments || !st.assessments.length) {
      st = defaultState();
      save(st);
    }
    return st;
  }
  function activeAssessment(st) {
    st = st || getState();
    return st.assessments.filter(function (a) { return a.id === st.activeId; })[0] || st.assessments[0];
  }
  function rowsOf(id) {
    var st = getState();
    return (st.responses && st.responses[id]) || [];
  }
  function addResponse(id, row) {
    var st = getState();
    st.responses[id] = st.responses[id] || [];
    st.responses[id].push(row);
    save(st);
  }
  function resetDemo() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    return getState();
  }

  /* ================= قالب‌بندی ================= */
  function fa(n) {
    if (n === null || n === undefined || n === "") return "—";
    return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; });
  }
  function pct(n) { return n === null || n === undefined ? "—" : fa(n) + "٪"; }

  global.DAMA_ASSESS = {
    PRE_KEYS: PRE_KEYS, POST_KEYS: POST_KEYS, S_CODES: S_CODES,
    NEED_TITLES: NEED_TITLES, GROUP_INFO: GROUP_INFO, DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    compute: compute, aggregate: aggregate, mean: mean, testScore: testScore,
    recommendations: recommendations,
    getState: getState, save: save, activeAssessment: activeAssessment, rowsOf: rowsOf,
    addResponse: addResponse, resetDemo: resetDemo, uid: uid,
    fa: fa, pct: pct, round1: round1, num: num
  };
})(window);
