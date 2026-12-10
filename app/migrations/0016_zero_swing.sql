/* ZERO-01 — تابِ چوبی · نخستین بازی دنیای زیرو
   مأموریت هیوارو + ردیف بانک بازی. متن و پوستر از پنل قابل ویرایش است. */

INSERT OR IGNORE INTO hivaro_missions (key, fa, desc, age_min, age_max, minutes, status, order_index) VALUES
  ('swing', 'تابِ چوبی',
   'رو باید در چهار مرحلهٔ شهر زیرو به اشیای چوبی بچسبد، تاب بخورد و به درِ موزه برسد.', 7, 12, 5, 'active', 7);

INSERT OR IGNORE INTO hivaro_games
  (key, fa, en, desc, guide, poster, category, age_min, age_max, minutes, levels, difficulties, enabled, order_index, version, updated_at)
VALUES
  ('swing', 'تابِ چوبی', 'Wooden Swing',
   'رو روی شهر زیرو تاب می‌خورد؛ دکمه را نگه دار تا به شیء چوبی بچسبد و رها کن تا به جلو پرواز کند.',
   'دکمه را نگه دار تا طناب به نزدیک‌ترین شیء چوبی بچسبد؛ همان‌طور که تاب می‌خوری رها کن تا بپری. افتادن روی خیابان یک جان کم می‌کند؛ سه جان داری.',
   'assets/img/games/zero01-swing-poster.webp', 'هماهنگی و زمان‌بندی', 7, 12, 5, 4, 'easy,normal,hard,hard', 1, 7, '1.0', '2026-12-10');
