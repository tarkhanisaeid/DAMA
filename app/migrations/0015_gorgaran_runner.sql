/* GR-01 — دویدن گُرگُر · دومین بازی دنیای گرگران
   مأموریت هیوارو + ردیف بانک بازی. متن و پوستر از پنل قابل ویرایش است. */

INSERT OR IGNORE INTO hivaro_missions (key, fa, desc, age_min, age_max, minutes, status, order_index) VALUES
  ('runner', 'دویدن گُرگُر',
   'گُرگُر باید در چهار مرحله بدود، سکه جمع کند و از تله‌ها رد شود.', 7, 18, 5, 'active', 6);

INSERT OR IGNORE INTO hivaro_games
  (key, fa, en, desc, guide, poster, category, age_min, age_max, minutes, levels, difficulties, enabled, order_index, version, updated_at)
VALUES
  ('runner', 'دویدن گُرگُر', 'Gorgy Runner',
   'گُرگُر در چهار مرحله می‌دود؛ سکه جمع کن، از بمب و تله و مرداب رد شو و به درِ خروج برس.',
   'با زدن روی صفحه یا دکمهٔ فاصله بپر. در هوا یک بار دیگر بزن تا پرش دوم را بزنی. سه جان داری و در هر مرحله یک درِ خروج هست.',
   'assets/img/games/gr01-gorgy-poster.webp', 'واکنش و تمرکز', 7, 18, 5, 4, 'easy,normal,hard,hard', 1, 6, '1.0', '2026-12-10');
