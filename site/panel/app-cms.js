/* پنل هیوانو — رسانه و مدیریت محتوا (فایل سوم) */
(function () {
  "use strict";
  var H = window.__HV;
  if (!H) return;
  var state = H.state, esc = H.esc, can = H.can, toast = H.toast, api = H.api,
      render = H.render, FA = H.FA;

  var SITE_STATE = { slots: [], library: [], dirty: [], last: null, sections: [] };
  var SITE_FILTER = { q: "", page: "" };
  var PAGE_FA = {
    index: "صفحهٔ اصلی", hivanu: "هیوانو چیست", hivanma: "هیوانما", hivazi: "هیوازی",
    hivabazaar: "هیوابازار", hivaro: "هیوارو", hivamooz: "هیواموز",
    "hivamooz/programs": "برنامه‌ها", hivava: "هیواوا", worlds: "دنیاها",
    "worlds/zero": "دنیای زیرو", "worlds/gorgaran": "دنیای گرگران",
    "worlds/ghazgolang": "دنیای غازگُلَنگ", collab: "همکاری", shop: "فروشگاه",
    support: "پشتیبانی", verify: "استعلام گواهی", account: "حساب کاربری",
    "legal/privacy": "حریم خصوصی", "legal/terms": "قوانین", 404: "صفحهٔ ۴۰۴",
    global: "سربرگ و فوتر (مشترک)", site: "عمومی سایت",
  };
  var CROP_RATIOS = { "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1, "3:4": 3 / 4 };

  function mediaCard(slot) {
    var src = slot.draft_src || "";
    var isText = slot.kind === "text";
    if (isText) {
      return '<div class="panel-card media-slot" data-slot="' + esc(slot.key) + '">' +
        '<h3>' + esc(slot.fa) + '</h3>' +
        '<label class="small">متن<textarea data-text-input rows="2" data-key="' + esc(slot.key) + '">' + esc(slot.draft) + '</textarea></label>' +
        '<p class="small muted ltr">' + esc(slot.key) + '</p></div>';
    }
    return '<div class="panel-card media-slot" data-slot="' + esc(slot.key) + '">' +
      '<div class="media-slot__preview">' +
      (src ? '<img src="' + esc(src) + '" alt="' + esc(slot.fa) + '" loading="lazy">' : '<span class="small muted">بدون تصویر</span>') +
      '</div>' +
      '<h3>' + esc(slot.fa) + '</h3>' +
      '<p class="small muted">' + esc(slot.hint || "") + ' <span class="ltr">' + esc(slot.key) + '</span></p>' +
      '<div class="media-actions">' +
      '<label class="btn btn--ghost btn--sm">آپلود<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" data-upload="' + esc(slot.key) + '" hidden></label>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-pick="' + esc(slot.key) + '">از کتابخانه</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-url="' + esc(slot.key) + '">نشانی</button>' +
      (slot.draft ? '<button type="button" class="btn btn--ghost btn--sm" data-clear="' + esc(slot.key) + '">پاک‌کردن</button>' : "") +
      '</div></div>';
  }


  function libCard(m) {
    return '<div class="lib-item" data-lib="' + esc(m.id) + '">' +
      '<img src="' + esc(m.src) + '" alt="' + esc(m.alt || m.title || "") + '" loading="lazy">' +
      '<input data-lib-title value="' + esc(m.title || "") + '" placeholder="نام تصویر">' +
      '<input data-lib-alt value="' + esc(m.alt || "") + '" placeholder="متن جایگزین (alt)">' +
      '<div class="lib-row">' +
      '<label>کانون X<input data-lib-fx type="number" min="0" max="1" step="0.05" value="' + esc(String(m.focal_x)) + '"></label>' +
      '<label>کانون Y<input data-lib-fy type="number" min="0" max="1" step="0.05" value="' + esc(String(m.focal_y)) + '"></label>' +
      '</div>' +
      '<div class="lib-row">' +
      '<button type="button" class="btn btn--ghost btn--sm" data-lib-save>ذخیره</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-lib-crop>برش</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-lib-del>حذف</button>' +
      '<span class="small muted ltr">' + FA(Math.round((m.size || 0) / 1024)) + ' KB</span>' +
      '</div></div>';
  }


  function pageFa(p) { return PAGE_FA[p] || p; }


  function textRow(slot) {
    var shown = slot.draft || slot.default || "";
    var changed = slot.draft && slot.draft !== slot.default;
    return '<div class="txt-row" data-key="' + esc(slot.key) + '" data-page="' + esc(slot.page) + '">' +
      '<div class="txt-row__meta"><span class="tag">' + esc(slot.tag || "متن") + '</span>' +
      '<span class="small muted ltr">' + esc(slot.key) + '</span>' +
      (changed ? '<span class="tag tag--warn">ویرایش‌شده</span>' : "") + '</div>' +
      '<textarea data-txt rows="' + (shown.length > 90 ? 3 : 1) + '">' + esc(shown) + '</textarea>' +
      (slot.default && shown !== slot.default
        ? '<button type="button" class="btn btn--ghost btn--sm" data-reset="' + esc(slot.key) + '">بازگشت به متن اصلی</button>'
        : "") +
      '</div>';
  }


  function mediaRow(slot) {
    var src = slot.draft_src || slot.published_src || "";
    return '<div class="panel-card media-slot" data-slot="' + esc(slot.key) + '">' +
      '<div class="media-slot__preview">' +
      (src ? '<img src="' + esc(src) + '" alt="" loading="lazy">' : '<span class="small muted">بدون تصویر</span>') +
      '</div>' +
      '<h3>' + esc(slot.fa || slot.key) + '</h3>' +
      '<p class="small muted ltr">' + esc(slot.key) + '</p>' +
      '<div class="media-actions">' +
      '<label class="btn btn--ghost btn--sm">آپلود<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" data-upload="' + esc(slot.key) + '" hidden></label>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-pick="' + esc(slot.key) + '">از کتابخانه</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-url="' + esc(slot.key) + '">نشانی</button>' +
      (slot.draft ? '<button type="button" class="btn btn--ghost btn--sm" data-clear="' + esc(slot.key) + '">پاک‌کردن</button>' : "") +
      '</div></div>';
  }


  function siteList() {
    var q = SITE_FILTER.q.trim().toLowerCase();
    var page = SITE_FILTER.page;
    return SITE_STATE.slots.filter(function (s) {
      if (page && s.page !== page) return false;
      if (!q) return true;
      return (s.key + " " + (s.draft || "") + " " + (s.default || "") + " " + (s.fa || "")).toLowerCase().indexOf(q) >= 0;
    });
  }


  function renderSiteList() {
    var list = siteList();
    var media = list.filter(function (s) { return s.kind === "media"; });
    var texts = list.filter(function (s) { return s.kind === "text"; });
    var box = document.getElementById("site-list");
    if (!box) return;
    box.innerHTML =
      (media.length ? '<h3>تصاویر</h3><div class="media-grid">' + media.map(mediaRow).join("") + '</div>' : "") +
      (texts.length
        ? '<h3 style="margin-top:24px">متن‌ها <span class="small muted">(' + FA(texts.length) + ')</span></h3>' +
          '<div class="txt-list">' + texts.map(textRow).join("") + '</div>'
        : '<p class="muted">موردی با این فیلتر پیدا نشد.</p>');
    var count = document.getElementById("site-count");
    if (count) count.textContent = FA(list.length) + " مورد";
  }



  function sectionsPanel() {
    var list = SITE_STATE.sections || [];
    if (!list.length) return "";
    return '<div class="panel-card sections-card">' +
      '<div class="sec-head" style="margin-bottom:10px"><div><span class="eyebrow">صفحهٔ اصلی</span><h3>ترتیب و نمایش بخش‌ها</h3></div>' +
      '<button type="button" class="btn btn--primary btn--sm" data-save-sections>ذخیرهٔ ترتیب</button></div>' +
      '<p class="small muted">با دکمه‌های بالا و پایین جابه‌جا کن. بخش پنهان روی سایت دیده نمی‌شود ولی محتوایش می‌ماند.</p>' +
      '<ol class="sec-list">' + list.map(function (x, i) {
        return '<li class="sec-item" data-sec="' + esc(x.key) + '" data-visible="' + (x.draft_visible ? "1" : "0") + '">' +
          '<span class="sec-item__name">' + esc(x.fa || x.key) +
          (x.locked ? ' <span class="tag tag--info">همیشه اول</span>' : "") +
          (x.dirty ? ' <span class="tag tag--warn">تغییر</span>' : "") + '</span>' +
          '<span class="sec-item__actions">' +
          '<button type="button" class="btn btn--ghost btn--sm" data-move="up" data-i="' + i + '"' + (i === 0 ? " disabled" : "") + ' aria-label="بالا">↑</button>' +
          '<button type="button" class="btn btn--ghost btn--sm" data-move="down" data-i="' + i + '"' + (i === list.length - 1 ? " disabled" : "") + ' aria-label="پایین">↓</button>' +
          (x.locked ? "" : '<button type="button" class="btn btn--ghost btn--sm" data-toggle-sec="' + esc(x.key) + '">' +
            (x.draft_visible ? "پنهان کن" : "نمایش بده") + '</button>') +
          '</span></li>';
      }).join("") + '</ol></div>';
  }


  function bindSections(box) {
    box.addEventListener("click", function (e) {
      var mv = e.target.closest("[data-move]");
      var tg = e.target.closest("[data-toggle-sec]");
      var sv = e.target.closest("[data-save-sections]");
      if (mv) {
        var i = Number(mv.getAttribute("data-i"));
        var dir = mv.getAttribute("data-move");
        var arr = SITE_STATE.sections;
        var j = dir === "up" ? i - 1 : i + 1;
        if (j < 0 || j >= arr.length) return;
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        // بخش قفل‌شده همیشه اول می‌ماند
        var lockedIdx = arr.findIndex(function (x) { return x.locked; });
        if (lockedIdx > 0) { var l = arr.splice(lockedIdx, 1)[0]; arr.unshift(l); }
        rerenderSections();
      }
      if (tg) {
        var key = tg.getAttribute("data-toggle-sec");
        var sec = SITE_STATE.sections.find(function (x) { return x.key === key; });
        if (sec) sec.draft_visible = !sec.draft_visible;
        rerenderSections();
      }
      if (sv) saveSections();
    });
  }


  function rerenderSections() {
    var card = document.querySelector(".sections-card");
    if (!card) return;
    var tmp = document.createElement("div");
    tmp.innerHTML = sectionsPanel();
    card.replaceWith(tmp.firstElementChild);
  }


  async function saveSections() {
    try {
      await api("/api/v1/admin/site/sections", { method: "POST", body: {
        sections: SITE_STATE.sections.map(function (x) { return { key: x.key, visible: x.draft_visible }; }),
      } });
      toast("ترتیب در پیش‌نویس ذخیره شد");
      await siteAdmin();
    } catch (ex) { toast(ex.message, false); }
  }


  function openPreview(page) {
    var url = "/" + (page && page !== "index" ? page + "/" : "") + "?draft=1";
    var wrap = document.createElement("div");
    wrap.className = "preview-modal";
    wrap.innerHTML = '<div class="preview-modal__bar">' +
      '<strong>پیش‌نمایش پیش‌نویس</strong>' +
      '<span class="small muted">آنچه مدیر می‌بیند، پیش از انتشار</span>' +
      '<span class="preview-modal__spacer"></span>' +
      '<a class="btn btn--ghost btn--sm" href="' + url + '" target="_blank" rel="noopener">باز کردن در تب تازه</a>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-close>بستن</button></div>' +
      '<div class="preview-modal__frame"><iframe src="' + url + '" title="پیش‌نمایش پیش‌نویس"></iframe></div>';
    document.body.appendChild(wrap);
    wrap.addEventListener("click", function (e) {
      if (e.target === wrap || e.target.closest("[data-close]")) wrap.remove();
    });
  }


  function openCrop(media) {
    if (!media || !media.src) { toast("اول تصویر را انتخاب کن", false); return; }
    var state = { ratio: 16 / 9, zoom: 1, x: 0.5, y: 0.5 };
    var wrap = document.createElement("div");
    wrap.className = "crop-modal";
    wrap.innerHTML = '<div class="crop-modal__panel">' +
      '<div class="sec-head" style="margin-bottom:10px"><h3>برش تصویر</h3>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-close>بستن</button></div>' +
      '<div class="crop-stage"><canvas width="640" height="360"></canvas>' +
      '<div class="crop-box" tabindex="0" aria-label="کادر برش"></div></div>' +
      '<div class="crop-controls">' +
      '<label>نسبت<select data-ratio>' + Object.keys(CROP_RATIOS).map(function (k) {
        return '<option value="' + k + '"' + (k === "16:9" ? " selected" : "") + '>' + k + '</option>';
      }).join("") + '</select></label>' +
      '<label>بزرگ‌نمایی<input type="range" data-zoom min="1" max="3" step="0.05" value="1"></label>' +
      '<button type="button" class="btn btn--primary btn--sm" data-apply>ساخت تصویر برش‌خورده</button>' +
      '</div><p class="small muted">کادر را با کشیدن جابه‌جا کن. خروجی یک تصویر تازه در کتابخانه است؛ اصل تصویر دست‌نخورده می‌ماند.</p>' +
      '</div>';
    document.body.appendChild(wrap);

    var canvas = wrap.querySelector("canvas");
    var box = wrap.querySelector(".crop-box");
    var img = new Image();
    img.crossOrigin = "anonymous";
    var ready = false;

    function draw() {
      if (!ready) return;
      var ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight) * state.zoom;
      var w = img.naturalWidth * scale, h = img.naturalHeight * scale;
      var dx = (canvas.width - w) * state.x;
      var dy = (canvas.height - h) * state.y;
      ctx.drawImage(img, dx, dy, w, h);
      positionBox();
    }

    function positionBox() {
      var r = CROP_RATIOS[state.ratio];
      var cw = canvas.clientWidth, ch = canvas.clientHeight;
      var bw, bh;
      if (cw / ch > r) { bh = ch * 0.86; bw = bh * r; } else { bw = cw * 0.86; bh = bw / r; }
      box.style.width = bw + "px"; box.style.height = bh + "px";
      box.style.left = ((cw - bw) / 2) + "px"; box.style.top = ((ch - bh) / 2) + "px";
    }

    img.onload = function () { ready = true; draw(); };
    img.src = media.src;

    wrap.querySelector("[data-ratio]").addEventListener("change", function (e) {
      state.ratio = e.target.value; positionBox();
    });
    wrap.querySelector("[data-zoom]").addEventListener("input", function (e) {
      state.zoom = Number(e.target.value); draw();
    });

    var drag = null;
    box.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY }; box.setPointerCapture(e.pointerId); });
    box.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = (e.clientX - drag.x) / canvas.clientWidth;
      var dy = (e.clientY - drag.y) / canvas.clientHeight;
      drag = { x: e.clientX, y: e.clientY };
      state.x = Math.min(1, Math.max(0, state.x - dx));
      state.y = Math.min(1, Math.max(0, state.y - dy));
      draw();
    });
    box.addEventListener("pointerup", function () { drag = null; });
    box.addEventListener("pointercancel", function () { drag = null; });

    wrap.addEventListener("click", function (e) {
      if (e.target === wrap || e.target.closest("[data-close]")) wrap.remove();
    });

    wrap.querySelector("[data-apply]").addEventListener("click", async function () {
      var r = CROP_RATIOS[state.ratio];
      var cw = canvas.clientWidth, ch = canvas.clientHeight;
      var bw, bh;
      if (cw / ch > r) { bh = ch * 0.86; bw = bh * r; } else { bw = cw * 0.86; bh = bw / r; }
      var left = (cw - bw) / 2, top = (ch - bh) / 2;
      var sx = (left / cw) * canvas.width, sy = (top / ch) * canvas.height;
      var sw = (bw / cw) * canvas.width, sh = (bh / ch) * canvas.height;
      var outW = Math.min(1920, Math.round(sw));
      var out = document.createElement("canvas");
      out.width = outW; out.height = Math.round(outW / r);
      out.getContext("2d").drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
      try {
        var dataUrl = out.toDataURL("image/webp", 0.85);
        if (dataUrl.indexOf("image/webp") < 0) dataUrl = out.toDataURL("image/jpeg", 0.85);
        var made = await api("/api/v1/admin/library/crop", { method: "POST", body: {
          source_id: media.id, mime: "image/webp", data: dataUrl,
          title: (media.title || "تصویر") + " — برش",
          crop: { ratio: state.ratio, x: state.x, y: state.y, zoom: state.zoom },
        } });
        toast("تصویر برش‌خورده به کتابخانه اضافه شد");
        wrap.remove();
        SITE_STATE.library = await api("/api/v1/admin/library").catch(function () { return SITE_STATE.library; });
        render();
        return made;
      } catch (ex) { toast(ex.message, false); }
    });
  }



  /* ─────────── هیوارو: مأموریت‌ها و آمار ─────────── */


  function gamesPanel(list) {
    if (!list || !list.length) return "";
    return '<h3>بازی‌ها</h3>' +
      '<p class="small muted">پوستر، توضیح، گروه سنی و ترتیب نمایش از همین‌جا مدیریت می‌شود. ' +
      'قواعد سنجش (شاخص‌ها، آستانه‌ها و نگاشت به ابعاد) عمداً از این جدول قابل تغییر نیست.</p>' +
      '<div class="table-wrap" style="margin-top:12px"><table class="atable"><thead><tr>' +
      '<th>بازی</th><th>توضیح</th><th>سن</th><th>دقیقه</th><th>ترتیب</th><th>آمار</th><th>نمایش</th><th>اقدام</th></tr></thead><tbody>' +
      list.map(function (g) {
        return '<tr data-game="' + esc(g.key) + '">' +
          '<td><strong>' + esc(g.fa) + '</strong><br><span class="small muted ltr">' + esc(g.key) + ' · v' + esc(g.version) + '</span></td>' +
          '<td><textarea data-g-desc rows="2" style="min-width:180px">' + esc(g.desc) + '</textarea>' +
            '<input data-g-poster placeholder="نشانی پوستر (اختیاری)" value="' + esc(g.poster || "") + '" dir="ltr" style="margin-top:4px">' +
            '<input data-g-guide placeholder="راهنمای کوتاه" value="' + esc(g.guide || "") + '" style="margin-top:4px"></td>' +
          '<td class="ltr small"><input class="score-input" type="number" data-g-amin value="' + esc(String(g.age_min)) + '">–' +
            '<input class="score-input" type="number" data-g-amax value="' + esc(String(g.age_max)) + '"></td>' +
          '<td><input class="score-input" type="number" data-g-min value="' + esc(String(g.minutes)) + '"></td>' +
          '<td><input class="score-input" type="number" data-g-order value="' + esc(String(g.order_index)) + '"></td>' +
          '<td class="small">' + FA(g.runs) + ' اجرا<br>' + FA(g.done) + ' کامل<br>' + FA(g.reports) + ' گزارش</td>' +
          '<td>' + (g.enabled ? '<span class="tag tag--ok">فعال</span>' : '<span class="tag tag--warn">خاموش</span>') + '</td>' +
          '<td><button class="btn btn--ghost btn--sm" data-g-save>ذخیره</button> ' +
            '<button class="btn btn--ghost btn--sm" data-g-toggle>' + (g.enabled ? "خاموش" : "فعال") + '</button> ' +
            '<a class="btn btn--ghost btn--sm" href="/hivaro/play/?m=' + esc(g.key) + '" target="_blank" rel="noopener">پیش‌نمایش</a></td>' +
          '</tr>';
      }).join("") + '</tbody></table></div>';
  }

  async function saveGameRow(row, extra) {
    var key = row.getAttribute("data-game");
    var body = {
      key: key,
      desc: row.querySelector("[data-g-desc]").value,
      poster: row.querySelector("[data-g-poster]").value,
      guide: row.querySelector("[data-g-guide]").value,
      age_min: Number(row.querySelector("[data-g-amin]").value),
      age_max: Number(row.querySelector("[data-g-amax]").value),
      minutes: Number(row.querySelector("[data-g-min]").value),
      order_index: Number(row.querySelector("[data-g-order]").value),
    };
    Object.assign(body, extra || {});
    await api("/api/v1/admin/hivaro/games", { method: "POST", body: body });
    toast("ذخیره شد");
    await hivaroAdmin();
  }

  function pilotPanel(p) {
    if (!p) return '<p class="small muted">گزارش پایلوت خوانده نشد.</p>';
    var indFa = { post_fail_actions: "حرکت پس از اولین شکست", retries: "شروع دوباره" };
    var levelTag = { insufficient: "warn", very_early: "warn", none: "info", signal: "ok" };
    var levelFa = { insufficient: "داده کافی نیست", very_early: "بسیار اولیه", none: "سیگنالی دیده نشد", signal: "سیگنال مقدماتی" };

    function row(name, x) {
      return '<tr><td>' + esc(name) + '</td><td class="num">' + FA(x.n) + '</td>' +
        '<td class="num ltr">' + (x.rho === null ? "—" : x.rho.toFixed(2)) + '</td>' +
        '<td><span class="tag tag--' + (levelTag[x.verdict.level] || "info") + '">' + esc(levelFa[x.verdict.level] || x.verdict.level) + '</span></td>' +
        '<td class="small">' + esc(x.verdict.fa) + '</td></tr>';
    }

    return '<p class="small muted">' + esc(p.note) + '</p>' +
      '<div class="kpis">' +
      '<div class="kpi"><span class="kpi__k">جفت داده</span><strong class="kpi__v">' + FA(p.total.pairs) + '</strong></div>' +
      '<div class="kpi"><span class="kpi__k">نوجوان</span><strong class="kpi__v">' + FA(p.total.teens) + '</strong></div>' +
      '<div class="kpi"><span class="kpi__k">سازه</span><strong class="kpi__v" style="font-size:1rem">' + esc(p.construct) + '</strong></div>' +
      '</div>' +
      '<div class="table-wrap"><table class="atable"><thead><tr>' +
      '<th>شاخص بازی</th><th>n</th><th>rho</th><th>وضعیت</th><th>تفسیر</th></tr></thead><tbody>' +
      Object.keys(p.byIndicator).map(function (k) { return row(indFa[k] || k, p.byIndicator[k]); }).join("") +
      row("سازگاری بین دو مأموریت", p.consistency) +
      '</tbody></table></div>' +
      '<p class="small muted" style="margin-top:10px">' + esc(p.privacy) + '</p>' +
      '<p class="small muted">ابزار معیار: ' + esc(p.instrument) + ' — ابزار داخلی و اعتبارسنجی‌نشده.</p>';
  }

  async function hivaroAdmin() {
    var missions = await api("/api/v1/admin/hivaro/missions");
    var stats = await api("/api/v1/admin/hivaro/stats").catch(function () { return { byMission: [], byDim: [], totals: {} }; });
    var pilot = await api("/api/v1/admin/hivaro/pilot").catch(function () { return null; });
    var gameList = await api("/api/v1/admin/hivaro/games").catch(function () { return []; });
    var box = document.getElementById("panel-body");
    var st = {};
    (stats.byMission || []).forEach(function (m) { st[m.mission_key] = m; });

    box.innerHTML =
      '<div class="sec-head"><div><span class="eyebrow">هیوارو</span><h2>مأموریت‌ها و آمار شواهد</h2></div></div>' +
      '<p class="small muted">وضعیت هر مأموریت را می‌توانی فعال، پیش‌نویس یا آرشیو کنی. فقط مأموریت «فعال» در سایت دیده می‌شود. آمار فقط تجمیعی است و پاسخ فردی نشان داده نمی‌شود.</p>' +
      '<div class="kpis" style="margin-top:16px">' +
      '<div class="kpi"><span class="kpi__k">کل اجراها</span><strong class="kpi__v">' + FA(stats.totals?.runs || 0) + '</strong></div>' +
      '<div class="kpi"><span class="kpi__k">نوجوانان</span><strong class="kpi__v">' + FA(stats.totals?.teens || 0) + '</strong></div>' +
      '<div class="kpi"><span class="kpi__k">مأموریت فعال</span><strong class="kpi__v">' + FA((missions || []).filter(function (m) { return m.status === "active"; }).length) + '</strong></div>' +
      '</div>' +
      gamesPanel(gameList) +

      '<h3 style="margin-top:28px">وضعیت موتور سنجش</h3>' +
      '<div class="table-wrap"><table class="atable"><thead><tr>' +
      '<th>مأموریت</th><th>وضعیت</th><th>اجرا</th><th>تکمیل</th><th>ترتیب</th><th>اقدام</th></tr></thead><tbody>' +
      (missions || []).map(function (m) {
        var s = st[m.key] || { runs: 0, done: 0 };
        var badge = m.status === "active" ? '<span class="tag tag--ok">فعال</span>'
          : m.status === "draft" ? '<span class="tag tag--warn">پیش‌نویس</span>'
          : '<span class="tag">آرشیو</span>';
        return '<tr data-mission="' + esc(m.key) + '"><td><strong>' + esc(m.fa) + '</strong><br><span class="small muted ltr">' + esc(m.key) + '</span></td>' +
          '<td>' + badge + '</td><td class="num">' + FA(s.runs || 0) + '</td><td class="num">' + FA(s.done || 0) + '</td>' +
          '<td><input class="score-input" type="number" data-order value="' + esc(String(m.order_index)) + '"></td>' +
          '<td><button class="btn btn--ghost btn--sm" data-mstatus="active">فعال</button> ' +
          '<button class="btn btn--ghost btn--sm" data-mstatus="draft">پیش‌نویس</button> ' +
          '<button class="btn btn--ghost btn--sm" data-mstatus="archived">آرشیو</button></td></tr>';
      }).join("") + '</tbody></table></div>' +


      '<h3 style="margin-top:30px">آزمون پایلوت: آیا سیگنالی هست؟</h3>' +
      pilotPanel(pilot),

      '<h3 style="margin-top:28px">توزیع شواهد</h3>' +
      ((stats.byDim || []).length
        ? '<div class="table-wrap"><table class="atable"><thead><tr><th>بُعد</th><th>شاخص</th><th>سطح</th><th>تعداد</th></tr></thead><tbody>' +
          stats.byDim.map(function (r) {
            var bf = { low: "کم", mid: "میانه", high: "پررنگ" }[r.band] || r.band;
            return '<tr><td>' + esc(r.dimension) + '</td><td class="ltr small">' + esc(r.indicator) + '</td><td>' + esc(bf) + '</td><td class="num">' + FA(r.n) + '</td></tr>';
          }).join("") + '</tbody></table></div>'
        : '<p class="small muted">هنوز شواهدی ثبت نشده است.</p>');

    box.addEventListener("click", async function (e) {
      var gsave = e.target.closest("[data-g-save]");
      var gtog = e.target.closest("[data-g-toggle]");
      try {
        if (gsave) { await saveGameRow(gsave.closest("[data-game]")); return; }
        if (gtog) {
          var grow = gtog.closest("[data-game]");
          var enabled = gtog.textContent.trim() === "فعال";
          await saveGameRow(grow, { enabled: enabled });
          return;
        }
      } catch (ex) { toast(ex.message, false); return; }
      var btn = e.target.closest("[data-mstatus]");
      if (!btn) return;
      var row = btn.closest("[data-mission]");
      var key = row.getAttribute("data-mission");
      try {
        await api("/api/v1/admin/hivaro/missions", { method: "POST", body: {
          key: key, status: btn.getAttribute("data-mstatus"),
          order_index: Number(row.querySelector("[data-order]").value) || 0,
        } });
        toast("ذخیره شد"); render();
      } catch (ex) { toast(ex.message, false); }
    });
  }

  async function siteAdmin() {
    var data = await api("/api/v1/admin/site");
    SITE_STATE.slots = data.slots || [];
    SITE_STATE.dirty = data.dirty || [];
    SITE_STATE.last = data.last_release;
    var lib = await api("/api/v1/admin/library").catch(function () { return []; });
    SITE_STATE.library = lib || [];
    var sec = await api("/api/v1/admin/site/sections").catch(function () { return { sections: [] }; });
    SITE_STATE.sections = sec.sections || [];

    var box = document.getElementById("panel-body");
    var dirty = SITE_STATE.dirty.length;
    var pages = data.pages || [];

    box.innerHTML =
      '<div class="sec-head"><div><span class="eyebrow">مدیریت سایت</span><h2>متن‌ها و تصاویر</h2></div>' +
      '<div class="panel-actions">' +
      (dirty ? '<span class="tag tag--warn">' + FA(dirty) + ' تغییر منتشرنشده</span>' : '<span class="tag tag--ok">همه‌چیز منتشر شده</span>') +
      '<button type="button" class="btn btn--ghost btn--sm" data-preview>پیش‌نمایش پیش‌نویس</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-discard' + (dirty ? "" : " disabled") + '>دور ریختن</button>' +
      '<button type="button" class="btn btn--primary btn--sm" data-publish' + (dirty && can("content", "publish") ? "" : " disabled") + '>انتشار تغییرات</button>' +
      '</div></div>' +
      '<p class="small muted">هر متن و تصویر صفحه از همین‌جا قابل تغییر است. تغییرها اول در پیش‌نویس می‌نشینند و با «انتشار تغییرات» روی سایت دیده می‌شوند.' +
      (SITE_STATE.last ? ' آخرین انتشار: ' + esc(String(SITE_STATE.last.published_at).slice(0, 16).replace("T", " ")) : "") + '</p>' +

      sectionsPanel() +

      '<div class="site-toolbar">' +
      '<input type="search" data-site-q placeholder="جست‌وجو در متن‌ها…" value="' + esc(SITE_FILTER.q) + '">' +
      '<select data-site-page><option value="">همهٔ صفحه‌ها</option>' +
      pages.map(function (p) {
        return '<option value="' + esc(p.page) + '"' + (SITE_FILTER.page === p.page ? " selected" : "") + '>' +
          esc(pageFa(p.page)) + ' (' + FA(p.count) + ')</option>';
      }).join("") + '</select>' +
      '<span class="small muted" id="site-count"></span>' +
      '<button type="button" class="btn btn--primary btn--sm" data-save-visible>ذخیرهٔ تغییرهای این فهرست</button>' +
      '</div>' +
      '<div id="site-list"></div>' +

      '<div class="sec-head" style="margin-top:34px"><div><span class="eyebrow">کتابخانه</span><h3>تصاویر آپلودشده</h3></div>' +
      '<label class="btn btn--ghost btn--sm">افزودن تصویر<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" data-lib-upload hidden></label></div>' +
      (SITE_STATE.library.length
        ? '<div class="lib-grid">' + SITE_STATE.library.map(libCard).join("") + '</div>'
        : '<p class="small muted">هنوز تصویری آپلود نشده است.</p>');

    renderSiteList();
    bindSiteEvents(box);
    bindToolbar(box);
    bindSections(box);
    box.querySelector("[data-preview]")?.addEventListener("click", function () { openPreview("index"); });
  }


  function bindToolbar(box) {
    var q = box.querySelector("[data-site-q]");
    var pg = box.querySelector("[data-site-page]");
    if (q) q.addEventListener("input", function () { SITE_FILTER.q = q.value; renderSiteList(); });
    if (pg) pg.addEventListener("change", function () { SITE_FILTER.page = pg.value; renderSiteList(); });
    var save = box.querySelector("[data-save-visible]");
    if (save) save.addEventListener("click", async function () {
      var blocks = {};
      document.querySelectorAll("#site-list [data-txt]").forEach(function (t) {
        var row = t.closest("[data-key]");
        blocks[row.getAttribute("data-key")] = t.value;
      });
      try {
        await saveDraft(blocks);
        toast("پیش‌نویس ذخیره شد");
        await siteAdmin();
      } catch (ex) { toast(ex.message, false); }
    });
  }


  async function saveDraft(blocks) {
    await api("/api/v1/admin/site", { method: "POST", body: { blocks: blocks } });
  }


  function readFile(file) {
    return new Promise(function (resolve, reject) {
      if (file.size > 700 * 1024) return reject(new Error("حجم فایل باید کمتر از ۷۰۰ کیلوبایت باشد."));
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(new Error("خواندن فایل ناموفق بود.")); };
      r.readAsDataURL(file);
    });
  }


  function pickFromLibrary(slotKey) {
    var wrap = document.createElement("div");
    wrap.className = "lib-picker";
    wrap.innerHTML = '<div class="lib-picker__panel"><div class="sec-head"><h3>انتخاب تصویر</h3>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-close>بستن</button></div>' +
      (SITE_STATE.library.length
        ? '<div class="lib-grid">' + SITE_STATE.library.map(function (m) {
            return '<button type="button" class="lib-pick" data-use="' + esc(m.id) + '"><img src="' + esc(m.src) + '" alt="" loading="lazy">' +
              '<span>' + esc(m.title || "بدون نام") + '</span></button>';
          }).join("") + '</div>'
        : '<p class="muted">کتابخانه خالی است؛ اول تصویری آپلود کن.</p>') +
      '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener("click", async function (e) {
      if (e.target === wrap || e.target.closest("[data-close]")) { wrap.remove(); return; }
      var use = e.target.closest("[data-use]");
      if (!use) return;
      try {
        await saveDraft({ [slotKey]: "lib:" + use.getAttribute("data-use") });
        toast("پیش‌نویس ذخیره شد"); wrap.remove(); render();
      } catch (ex) { toast(ex.message, false); }
    });
  }


  function bindSiteEvents(box) {
    box.querySelector("[data-publish]")?.addEventListener("click", async function () {
      try {
        var out = await api("/api/v1/admin/site/publish", { method: "POST", body: {} });
        toast(out.published ? FA(out.published) + " تغییر منتشر شد" : "تغییری نبود"); render();
      } catch (ex) { toast(ex.message, false); }
    });
    box.querySelector("[data-discard]")?.addEventListener("click", async function () {
      if (!confirm("پیش‌نویس دور ریخته شود و به نسخهٔ منتشرشده برگردد؟")) return;
      try { await api("/api/v1/admin/site/discard", { method: "POST", body: {} }); toast("پیش‌نویس دور ریخته شد"); render(); }
      catch (ex) { toast(ex.message, false); }
    });

    box.addEventListener("change", async function (e) {
      var up = e.target.closest("input[data-upload]");
      var libUp = e.target.closest("input[data-lib-upload]");
      try {
        if (up && up.files && up.files[0]) {
          var slotKey = up.getAttribute("data-upload");
          var dataUrl = await readFile(up.files[0]);
          var made = await api("/api/v1/admin/library", { method: "POST", body: {
            title: up.files[0].name.replace(/\.[^.]+$/, ""), mime: up.files[0].type, data: dataUrl } });
          await saveDraft({ [slotKey]: "lib:" + made.id });
          toast("تصویر آپلود و در پیش‌نویس نشست"); render();
        }
        if (libUp && libUp.files && libUp.files[0]) {
          var d = await readFile(libUp.files[0]);
          await api("/api/v1/admin/library", { method: "POST", body: {
            title: libUp.files[0].name.replace(/\.[^.]+$/, ""), mime: libUp.files[0].type, data: d } });
          toast("تصویر به کتابخانه اضافه شد"); render();
        }
      } catch (ex) { toast(ex.message, false); }
    });

    box.addEventListener("click", async function (e) {
      var pick = e.target.closest("[data-pick]");
      var urlBtn = e.target.closest("[data-url]");
      var clear = e.target.closest("[data-clear]");
      var libSave = e.target.closest("[data-lib-save]");
      var libDel = e.target.closest("[data-lib-del]");
      var libCrop = e.target.closest("[data-lib-crop]");
      var reset = e.target.closest("[data-reset]");
      try {
        if (reset) {
          var rk = reset.getAttribute("data-reset");
          var row = reset.closest("[data-key]");
          var slot = SITE_STATE.slots.find(function (x) { return x.key === rk; });
          if (slot && row) row.querySelector("[data-txt]").value = slot.default || "";
          await saveDraft({ [rk]: (slot && slot.default) || "" });
          toast("به متن اصلی برگشت"); return render();
        }
        if (pick) return pickFromLibrary(pick.getAttribute("data-pick"));
        if (urlBtn) {
          var u = prompt("نشانی کامل تصویر (https://…):");
          if (!u) return;
          await saveDraft({ [urlBtn.getAttribute("data-url")]: u.trim() });
          toast("پیش‌نویس ذخیره شد"); return render();
        }
        if (clear) {
          await saveDraft({ [clear.getAttribute("data-clear")]: "" });
          toast("جایگاه خالی شد"); return render();
        }
        if (libSave) {
          var card = libSave.closest("[data-lib]");
          var id = card.getAttribute("data-lib");
          await api("/api/v1/admin/library/" + encodeURIComponent(id), { method: "PATCH", body: {
            title: card.querySelector("[data-lib-title]").value,
            alt: card.querySelector("[data-lib-alt]").value,
            focal_x: Number(card.querySelector("[data-lib-fx]").value),
            focal_y: Number(card.querySelector("[data-lib-fy]").value),
          } });
          toast("ذخیره شد"); return render();
        }
        if (libCrop) {
          var cid = libCrop.closest("[data-lib]").getAttribute("data-lib");
          var cm = SITE_STATE.library.find(function (x) { return x.id === cid; });
          return openCrop(cm);
        }
        if (libDel) {
          var id2 = libDel.closest("[data-lib]").getAttribute("data-lib");
          if (!confirm("این تصویر از کتابخانه حذف شود؟")) return;
          await api("/api/v1/admin/library/" + encodeURIComponent(id2), { method: "DELETE" });
          toast("حذف شد"); return render();
        }
      } catch (ex) { toast(ex.message, false); }
    });


  }


  Object.assign(H.RENDER, { media: siteAdmin, hivaro: hivaroAdmin });
})();
