-- هیوارو — موتور کشف مسیر: ابعاد شواهد، مأموریت‌ها، تلمتری و گزارش
-- قاعده: هیچ حکم استعداد یا شغل صادر نمی‌شود؛ فقط شواهد مشاهده‌شده و پیشنهاد چندگانه.

PRAGMA foreign_keys = ON;

/* ---------- ابعاد (سازه‌های قابل مشاهده در رفتار) ---------- */
CREATE TABLE IF NOT EXISTS hivaro_dimensions (
  key TEXT PRIMARY KEY,
  fa TEXT NOT NULL,
  desc TEXT NOT NULL DEFAULT '',
  order_index INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

/* ---------- مأموریت‌ها (تسک‌های تعاملی) ---------- */
CREATE TABLE IF NOT EXISTS hivaro_missions (
  key TEXT PRIMARY KEY,
  fa TEXT NOT NULL,
  desc TEXT NOT NULL DEFAULT '',
  age_min INTEGER NOT NULL DEFAULT 10,
  age_max INTEGER NOT NULL DEFAULT 18,
  minutes INTEGER NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  order_index INTEGER NOT NULL DEFAULT 0,
  config TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_hivaro_missions_status ON hivaro_missions(status, order_index);

/* ---------- یک اجرای مأموریت ---------- */
CREATE TABLE IF NOT EXISTS hivaro_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_key TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done', 'abandoned')),
  device TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_hivaro_runs_user ON hivaro_runs(user_id, started_at DESC);

/* ---------- تلمتری: رویدادهای خام ---------- */
-- kind: start | move | retry | fail | success | rule | idle | finish | quit
CREATE TABLE IF NOT EXISTS hivaro_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL REFERENCES hivaro_runs(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  value REAL,
  meta TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_hivaro_events_run ON hivaro_events(run_id, at);

/* ---------- شواهد استخراج‌شده ---------- */
-- band: low | mid | high — آستانهٔ طراحی‌شده، نه مقایسه با دیگران
CREATE TABLE IF NOT EXISTS hivaro_evidence (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES hivaro_runs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  dimension TEXT NOT NULL,
  indicator TEXT NOT NULL,
  value REAL NOT NULL,
  band TEXT NOT NULL CHECK (band IN ('low', 'mid', 'high')),
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hivaro_evidence_user ON hivaro_evidence(user_id, at DESC);

/* ---------- گزارش توصیفی ---------- */
CREATE TABLE IF NOT EXISTS hivaro_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  run_id TEXT,
  at TEXT NOT NULL,
  body TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hivaro_reports_user ON hivaro_reports(user_id, at DESC);

/* ---------- دادهٔ اولیهٔ ابعاد ---------- */
INSERT OR IGNORE INTO hivaro_dimensions (key, fa, desc, order_index) VALUES
  ('perseverance', 'پایداری در دشواری',
   'ادامه‌دادن تلاش پس از شکست و بازگشت به مسئله.', 1),
  ('planning', 'برنامه‌ریزی',
   'اندیشیدن پیش از اقدام و ساختن مسیر رسیدن به هدف.', 2),
  ('adaptability', 'انطباق‌پذیری',
   'تغییر راهبرد وقتی راه قبلی جواب نمی‌دهد.', 3),
  ('flexibility', 'انعطاف شناختی',
   'تغییر سریع قاعدهٔ ذهنی وقتی شرط مسئله عوض می‌شود.', 4);

/* ---------- مأموریت‌های اولیه ---------- */
INSERT OR IGNORE INTO hivaro_missions (key, fa, desc, age_min, age_max, minutes, status, order_index) VALUES
  ('bridge', 'پل گمشده',
   'مسیری از سنگ‌ها بساز که مسافر را به آن سوی دره برساند.', 10, 18, 5, 'active', 1),
  ('lights', 'چراغ‌های شهر',
   'همهٔ چراغ‌ها را روشن کن؛ هر کلیک، همسایه‌ها را هم عوض می‌کند.', 10, 18, 5, 'active', 2),
  ('sort', 'قانون عوض می‌شود',
   'کارت‌ها را بر اساس قاعده دسته‌بندی کن؛ وسط کار قاعده عوض می‌شود.', 10, 18, 4, 'active', 3);
