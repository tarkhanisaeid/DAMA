/* GR-02 — تونل‌های موش کور · نخستین بازی دنیای گرگران
   مأموریت هیوارو + ردیف بانک بازی. متن و پوستر از پنل قابل ویرایش است. */

INSERT OR IGNORE INTO hivaro_missions (key, fa, desc, age_min, age_max, minutes, status, order_index) VALUES
  ('tunnels', 'تونل‌های موش کور',
   'قطعات تونل را بچرخان تا موش کور از ورودی به زیر موزه برسد.', 7, 18, 6, 'active', 5);

INSERT OR IGNORE INTO hivaro_games
  (key, fa, en, desc, guide, poster, category, age_min, age_max, minutes, levels, difficulties, enabled, order_index, version, updated_at)
VALUES
  ('tunnels', 'تونل‌های موش کور', 'Mole Tunnels',
   'مسیر زیرزمینی به هم ریخته است. تکه‌های تونل را بچرخان تا موش کور به زیر موزه برسد.',
   'روی هر تکه بزن تا نود درجه بچرخد. دهانهٔ ورودی باید به دهانهٔ تکهٔ کنارش برسد. سه راهنما در هر مرحله داری.',
   'assets/img/games/gr02-mole-sheet.webp', 'مسیریابی', 7, 18, 6, 9, 'easy,normal,hard', 1, 5, '1.0', '2026-12-10');
