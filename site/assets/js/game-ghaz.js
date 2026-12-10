/* GZ-01 — غاز کارآگاه (دنیای غازگُلَنگ)
   پروندهٔ استدلالی: چند سرنخ، چهار حرف، و دقیقاً یک دروغ.
   · همه‌چیز با متن و همان کارت‌های سایت ساخته می‌شود؛ تصویر تازه لازم نیست
   · تصویر غاز از تصویرهای رسمی دنیا آمده و بازطراحی نشده است
   · داده فقط با همان SDK هیوارو و با رضایت پردازش داده ثبت می‌شود */
(function () {
  "use strict";
  var HV = window.HV;
  if (!HV) return;

  var el = HV.el, track = HV.track, S = HV.state;

  /* ────────── پرونده‌ها ──────────
     قاعدهٔ هر پرونده: چند سرنخ ثابت + چهار حرف؛ فقط یکی با سرنخ‌ها نمی‌خواند. */
  var CASES = [
    {
      key: "honey",
      fa: "کوزهٔ عسلِ شهردار",
      from: "نامه از کلانتری",
      brief: "کوزهٔ عسلِ شهردار از مغازهٔ بازار ناپدید شده. در سالم است و کسی چیزی ندیده. " +
        "سوسمار سرنخ‌ها را جمع کرده و مطمئن است دقیقاً یکی از این چهار نفر دروغ می‌گوید.",
      facts: [
        "کوزه بین ۲ تا ۳ بعدازظهر از مغازه برداشته شده.",
        "درِ مغازه سالم و قفل است؛ دزد از پنجرهٔ پشتی وارد شده.",
        "اسب ساعت ۲:۳۰ نامه‌ای در کلانتری تحویل داده و کلانتر آن را در دفتر ثبت کرده است.",
        "شهردار ساعت ۲ تا ۳ در جلسهٔ شورا بوده و دفترش خالی بوده است.",
      ],
      suspects: [
        { name: "اسب", say: "ساعت ۲:۳۰ در کلانتری بودم و نامه را تحویل دادم.",
          why: "دفتر کلانتری همین را ثبت کرده؛ حرفش با سرنخ ۳ می‌خواند." },
        { name: "خرس", say: "تمام آن ساعت توی بازار دنبال عسل بودم.",
          why: "هیچ سرنخی او را از بازار بیرون نمی‌کند؛ حرفش با سرنخ‌ها نمی‌جنگد." },
        { name: "خر", say: "من آن ساعت توی طویله بودم و کسی را ندیدم.",
          why: "طویله در سرنخ‌ها نیامده؛ چیزی حرفش را رد نمی‌کند." },
        { name: "ببر", guilty: true, say: "ساعت ۲:۳۰ توی دفتر شهردار بودم و با او حرف می‌زدم.",
          why: "شهردار ساعت ۲ تا ۳ در جلسهٔ شورا بود و دفترش خالی بود؛ ببر نمی‌توانست آن‌جا باشد." },
      ],
      reveal: "ببر دروغ گفت تا جای خودش را پنهان کند. سوسمار ردِ پنجرهٔ پشتی را تا خانهٔ ببر دنبال کرد و کوزه همان‌جا بود.",
    },
    {
      key: "letter",
      fa: "نامهٔ گم‌شده",
      from: "نامه از کلانتری",
      brief: "نامه‌ای که مأموریت این هفته را تعیین می‌کرد، از میز کلانتری ناپدید شده. " +
        "کلانتر قسم می‌خورد در را قفل کرده بود. چهار نفر آن روز صبح آن اطراف بودند.",
      facts: [
        "نامه ساعت ۹ صبح روی میز بود و ساعت ۱۰ نبود.",
        "توری پنجرهٔ اتاق سالم است و سوراخی ندارد.",
        "درِ اتاق از بیرون با کلید قفل می‌شود؛ کلید یدکی در کشوی میز نگهبانی است و درِ نگهبانی قفل نمی‌شود.",
        "کلانتر ساعت ۹:۱۵ در خیابان اصلی بود و با شهردار حرف می‌زد.",
      ],
      suspects: [
        { name: "کلانتر", say: "ساعت ۹:۱۵ در خیابان اصلی با شهردار حرف می‌زدم.",
          why: "شهردار هم همین را می‌گوید؛ با سرنخ ۴ می‌خواند." },
        { name: "اسب", say: "ساعت ۹ نامه را روی میز گذاشتم و رفتم.",
          why: "سرنخ ۱ می‌گوید نامه ساعت ۹ روی میز بوده؛ حرفش می‌خواند." },
        { name: "خرس", guilty: true, say: "از پنجرهٔ اتاق دستم را کردم و نامه را برداشتم.",
          why: "توری پنجره سالم است و سوراخی ندارد؛ هیچ دستی از آن‌جا داخل نشده." },
        { name: "خر", say: "من آن روز صبح به کلانتری نرفتم.",
          why: "هیچ سرنخی او را در کلانتری نمی‌گذارد؛ حرفش را رد نمی‌کند." },
      ],
      reveal: "خرس دروغ گفت. توری سالم بود، پس از پنجره راهی نبود؛ سوسمار کلید یدکیِ کشوی نگهبانی را دنبال کرد و نامه در آخور خرس پیدا شد.",
    },
    {
      key: "lights",
      fa: "چراغ‌های خیابان",
      from: "نامه از کلانتری",
      brief: "دیشب چراغ‌های خیابان اصلی خاموش شد و سه مغازه در تاریکی ماند. " +
        "کابل برق عمداً بریده شده است؛ کسی هم صدایی نشنیده.",
      facts: [
        "چراغ‌ها ساعت ۱۱ شب خاموش شده‌اند.",
        "کابل از داخل جعبهٔ فیوز با یک ابزار تیز بریده شده.",
        "درِ جعبهٔ فیوز با یک تکه سیم بسته شده؛ قفلش ماه پیش شکسته و تعمیر نشده.",
        "ببر ساعت ۱۰:۳۰ شب از دهکده بیرون رفته و صبح برگشته.",
        "کلاغ ساعت ۱۱ شب در جنگل دیده شده است.",
      ],
      suspects: [
        { name: "اسب", say: "کلید جعبه دست من است؛ ساعت ۱۱ رفتم فیوز را عوض کنم.",
          why: "سرنخ‌ها او را از جعبه دور نمی‌کنند؛ حرفش را رد نمی‌کند." },
        { name: "ببر", guilty: true, say: "من ساعت ۱۱ شب توی دهکده بودم.",
          why: "ببر ساعت ۱۰:۳۰ دهکده را ترک کرده بود؛ ساعت ۱۱ نمی‌توانست در دهکده باشد." },
        { name: "کلاغ", say: "من ساعت ۱۱ در جنگل بودم.",
          why: "سرنخ ۵ همین را می‌گوید؛ حرفش می‌خواند." },
        { name: "خرس", say: "تمام شب توی خانه خواب بودم.",
          why: "هیچ سرنخی خانهٔ او را نقض نمی‌کند." },
      ],
      reveal: "ببر دروغ گفت. جعبهٔ فیوز قفل نداشت، پس کابل را خودش برید تا شبِ تاریک به کارش بیاید و صبح برگشت.",
    },
    {
      key: "feather",
      fa: "پرِ سیاه",
      from: "پروندهٔ آخر",
      brief: "زیر پنجرهٔ هر سه خرابکاری یک پرِ سیاه و بلند پیدا شده. " +
        "سوسمار می‌گوید این بار کار آدیوام است و یکی از دارودسته‌اش در دهکده بوده.",
      facts: [
        "زیر هر سه پنجره یک پرِ سیاه و بلند مانده است.",
        "کلاغ دیشب پرهایش را عوض کرده و دیگر پرِ سیاه ندارد.",
        "آدیوام هیچ‌وقت خودش به دهکده نمی‌آید؛ کارها را دارودسته‌اش انجام می‌دهند.",
        "ردِ پا از هر سه جا به خانهٔ روباه می‌رسد.",
        "همسایهٔ روباه می‌گوید دیشب هیچ‌کس از آن خانه بیرون نیامده و کسی هم داخل نرفته.",
      ],
      suspects: [
        { name: "کلاغ", say: "پرِ سیاه مال من نبود؛ دیشب پرم را عوض کردم.",
          why: "سرنخ ۲ همین را می‌گوید؛ حرفش می‌خواند." },
        { name: "روباه", say: "من دیشب تا صبح در خانه بودم.",
          why: "همسایه هم می‌گوید کسی از خانه بیرون نیامده؛ حرفش می‌خواند." },
        { name: "گرگ", guilty: true, say: "من دیشب تا صبح در خانهٔ روباه بودم.",
          why: "همسایه می‌گوید هیچ‌کس وارد آن خانه نشده؛ پس گرگ نمی‌توانست آن‌جا باشد." },
        { name: "خر", say: "من دیشب خواب بودم و صدایی نشنیدم.",
          why: "هیچ سرنخی حرفش را رد نمی‌کند." },
      ],
      reveal: "گرگ دروغ گفت. ردِ پا را خودش به خانهٔ روباه رسانده بود تا تقصیر به گردن او بیفتد؛ پرِ سیاه هم زیر هر سه پنجره از خودش بود.",
    },
  ];

  var TOTAL = CASES.length;

  window.HVGamesDebug = window.HVGamesDebug || {};
  window.HVGamesDebug.ghazCases = CASES;
  window.HVGamesDebug.GHAZ_TOTAL = TOTAL;

  HV.register({
    key: "ghaz",
    fa: "غاز کارآگاه",
    start: function (host) {
      var caseIdx = 0, picks = 0, wrong = 0, caught = 0;

      function frame(sub) {
        var body = window.HVGamesUI.chrome(host, "غاز کارآگاه", sub);
        var head = el("div", "gzg-head");
        var av = el("span", "gzg-avatar");
        var img = el("img");
        img.src = "../../assets/img/worlds/ghaz-goose.webp";
        img.alt = "";
        img.width = 44; img.height = 44;
        av.appendChild(img);
        head.appendChild(av);
        head.appendChild(el("p", "gzg-head__line", "غاز اول حرف می‌زند، بعد فکر می‌کند — این بار نوبت فکر کردن است."));
        body.appendChild(head);
        return body;
      }

      function renderCase() {
        var c = CASES[caseIdx];
        HV.setLevel(caseIdx + 1);
        HV.setDifficulty(caseIdx === 0 ? "easy" : caseIdx < 3 ? "normal" : "hard");

        var body = frame("پروندهٔ " + (caseIdx + 1) + " از " + TOTAL);

        var hud = el("div", "gzg-hud");
        hud.appendChild(el("span", "gzg-chip", "پروندهٔ " + (caseIdx + 1) + " از " + TOTAL));
        var wrongChip = el("span", "gzg-chip gzg-chip--soft", wrong === 0 ? "بدون حدس اشتباه" : "حدس اشتباه: " + wrong);
        hud.appendChild(wrongChip);
        body.appendChild(hud);

        var prog = el("div", "gzg-progress");
        var fill = el("span", "gzg-progress__fill");
        fill.style.width = Math.round((caseIdx / TOTAL) * 100) + "%";
        prog.appendChild(fill);
        body.appendChild(prog);

        var card = el("article", "gzg-case");
        card.appendChild(el("span", "gzg-case__from", c.from));
        card.appendChild(el("h2", "gzg-case__title", c.fa));
        card.appendChild(el("p", "gzg-case__brief", c.brief));
        body.appendChild(card);

        var cols = el("div", "gzg-cols");

        var factsBox = el("section", "gzg-facts");
        factsBox.appendChild(el("h3", "", "سرنخ‌های سوسمار"));
        var fl = el("ol", "gzg-facts__list");
        c.facts.forEach(function (f) { fl.appendChild(el("li", "", f)); });
        factsBox.appendChild(fl);
        cols.appendChild(factsBox);

        var saysBox = el("section", "gzg-says");
        saysBox.appendChild(el("h3", "", "حرف‌های چهار نفر"));
        var ul = el("ul", "gzg-says__list");
        var status = el("p", "gzg-status", "حرفی را انتخاب کن که با سرنخ‌ها نمی‌خواند.");
        status.setAttribute("aria-live", "polite");
        var locked = false;

        c.suspects.forEach(function (s) {
          var li = el("li", "gzg-say");
          var btn = el("button", "gzg-say__btn");
          btn.type = "button";
          btn.appendChild(el("strong", "gzg-say__name", s.name));
          btn.appendChild(el("span", "gzg-say__text", "«" + s.say + "»"));
          var note = el("p", "gzg-say__note");
          li.appendChild(btn);
          li.appendChild(note);

          btn.addEventListener("click", function () {
            if (S.paused || locked) return;
            picks++;
            track("choose", "case-" + (caseIdx + 1), s.name);
            if (s.guilty) {
              locked = true;
              caught++;
              track("success", "case-" + (caseIdx + 1), picks);
              btn.classList.add("is-caught");
              note.textContent = s.why;
              note.classList.add("is-on");
              status.textContent = "همین بود. حالا چرا؟";
              reveal(body);
            } else {
              wrong++;
              wrongChip.textContent = "حدس اشتباه: " + wrong;
              track("fail", "case-" + (caseIdx + 1), s.name);
              btn.classList.add("is-out");
              btn.disabled = true;
              note.textContent = s.why;
              note.classList.add("is-on");
              status.textContent = s.name + " کنار گذاشته شد. یکی از سه نفر دیگر.";
            }
          });

          ul.appendChild(li);
        });

        saysBox.appendChild(ul);
        cols.appendChild(saysBox);
        body.appendChild(cols);
        body.appendChild(status);
      }

      function reveal(body) {
        var box = el("div", "gzg-reveal");
        box.appendChild(el("span", "gzg-reveal__tag", "پرونده بسته شد"));
        box.appendChild(el("h3", "", CASES[caseIdx].fa));
        box.appendChild(el("p", "", CASES[caseIdx].reveal));
        var row = el("div", "hero__actions");
        var next = el("button", "btn btn--primary", caseIdx + 1 >= TOTAL ? "پروندهٔ آخر تمام شد" : "پروندهٔ بعد");
        next.type = "button";
        next.addEventListener("click", function () {
          caseIdx++;
          if (caseIdx >= TOTAL) finish();
          else renderCase();
        });
        row.appendChild(next);
        box.appendChild(row);
        body.appendChild(box);
        box.scrollIntoView({ block: "nearest" });
      }

      function finish() {
        var summary = { cases: TOTAL, picks: picks, wrong: wrong, caught: caught };
        window.HVGamesUI.done(host, {
          title: "غاز کارآگاه همهٔ پرونده‌ها را بست",
          summary: summary,
          lines: [
            { label: "پرونده‌ها", text: caught + " از " + TOTAL },
            { label: "حدس‌ها", text: picks + " بار انتخاب کردی" },
            { label: "حدس اشتباه", text: wrong + " بار" },
          ],
        });
      }

      renderCase();
    },
  });
})();
