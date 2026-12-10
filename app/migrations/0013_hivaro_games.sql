-- هیوارو — فهرست بازی‌ها برای پنل مدیریت
-- محتوای نمایشی و تنظیمات عمومی از پنل مدیریت می‌شود.
-- قواعد سنجش (شاخص‌ها، آستانه‌ها، نگاشت به ابعاد) در کد می‌مانند و از پنل تغییر نمی‌کنند.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS hivaro_games (
  key TEXT PRIMARY KEY,
  fa TEXT NOT NULL DEFAULT '',
  en TEXT NOT NULL DEFAULT '',
  desc TEXT NOT NULL DEFAULT '',
  guide TEXT NOT NULL DEFAULT '',
  poster TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'کشف',
  age_min INTEGER NOT NULL DEFAULT 10,
  age_max INTEGER NOT NULL DEFAULT 18,
  minutes INTEGER NOT NULL DEFAULT 5,
  levels INTEGER NOT NULL DEFAULT 1,
  difficulties TEXT NOT NULL DEFAULT 'easy,normal,hard',
  enabled INTEGER NOT NULL DEFAULT 1,
  order_index INTEGER NOT NULL DEFAULT 0,
  version TEXT NOT NULL DEFAULT '1.0',
  updated_at TEXT NOT NULL DEFAULT ''
);

-- گزارش خطا یا بازخورد از داخل بازی (بدون داده شخصی)
CREATE TABLE IF NOT EXISTS hivaro_feedback (
  id TEXT PRIMARY KEY,
  game_key TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'issue',
  message TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hivaro_feedback_game ON hivaro_feedback(game_key, at DESC);

INSERT OR IGNORE INTO hivaro_games (key, fa, en, desc, guide, category, age_min, age_max, minutes, levels, order_index, version, updated_at) VALUES
  ('bridge', 'پل گمشده', 'Bridge', 'مسیری از سنگ‌ها بساز که مسافر را به آن سوی دره برساند.', 'روی خانه‌های کنار خودت بزن. اگر روی پرتگاه بروی، به ابتدا برمی‌گردی.', 'حل مسئله', 10, 18, 5, 1, 1, '1.0', '2026-12-10'),
  ('lights', 'چراغ‌های شهر', 'City Lights', 'همهٔ چراغ‌ها را روشن کن؛ هر کلیک همسایه‌ها را هم عوض می‌کند.', 'با تعداد کمی کلیک همهٔ چراغ‌ها را روشن کن.', 'پازل', 10, 18, 5, 1, 2, '1.0', '2026-12-10'),
  ('sort', 'قانون عوض می‌شود', 'Rule Shift', 'کارت‌ها را دسته‌بندی کن؛ وسط کار قاعده عوض می‌شود.', 'اول بر اساس رنگ، بعد بر اساس شکل کارت را در دستهٔ درست بگذار.', 'انعطاف', 10, 18, 4, 1, 3, '1.0', '2026-12-10'),
  ('galaxy', 'رمزگشای کهکشان', 'Galaxy Decoder', 'الگوهای پنهان ستاره‌ها را پیدا کن و رمز هر سیاره را بگشا.', 'در هر مرحله، ترتیب ستاره‌ها یک قاعدهٔ پنهان دارد. گزینه‌ای را انتخاب کن که ادامهٔ الگو باشد.', 'کشف الگو', 10, 18, 8, 15, 4, '1.0', '2026-12-10');
