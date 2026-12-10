/* GZ-01 — غاز کارآگاه · نخستین بازی دنیای غازگُلَنگ
   مأموریت هیوارو + ردیف بانک بازی. متن و پوستر از پنل قابل ویرایش است. */

INSERT OR IGNORE INTO hivaro_missions (key, fa, desc, age_min, age_max, minutes, status, order_index) VALUES
  ('ghaz', 'غاز کارآگاه',
   'چهار پروندهٔ کوتاه در دهکده: خواندن سرنخ‌ها، مقایسهٔ حرف‌ها و پیدا کردن تنها حرفی که با سرنخ‌ها نمی‌خواند.', 8, 13, 5, 'active', 8);

INSERT OR IGNORE INTO hivaro_games
  (key, fa, en, desc, guide, poster, category, age_min, age_max, minutes, levels, difficulties, enabled, order_index, version, updated_at)
VALUES
  ('ghaz', 'غاز کارآگاه', 'Goose Detective',
   'چهار پرونده در دهکدهٔ حیوانات: سرنخ‌ها را بخوان، حرف چهار نفر را مقایسه کن و بگو کدام یکی دروغ می‌گوید.',
   'هر پرونده چند سرنخ ثابت دارد و چهار حرف. دقیقاً یکی از این حرف‌ها با سرنخ‌ها نمی‌خواند؛ همان را انتخاب کن. اگر حدست اشتباه بود، آن نفر کنار گذاشته می‌شود و دلیلش را می‌خوانی.',
   'assets/img/worlds/ghaz-goose.webp', 'استدلال و توجه', 8, 13, 5, 4, 'easy,normal,normal,hard', 1, 8, '1.0', '2026-12-10');
