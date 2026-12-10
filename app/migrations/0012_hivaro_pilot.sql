-- هیوارو — پایلوت و معیار مستقل
-- هدف: آزمودن اینکه آیا شاخص‌های بازی با یک معیار بیرونی رابطه دارند یا نه.
-- این جدول‌ها ادعای اعتبار نمی‌سازند؛ فقط دادهٔ آزمون را نگه می‌دارند.

PRAGMA foreign_keys = ON;

/* ---------- هم‌گروه‌های پایلوت (مدرسه، مرکز، دوره) ---------- */
CREATE TABLE IF NOT EXISTS hivaro_pilots (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

/* ---------- پاسخ معیار مستقل ---------- */
-- سازه در نسخهٔ اول فقط «پایداری در دشواری» است.
CREATE TABLE IF NOT EXISTS hivaro_criterion (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  run_id TEXT,
  construct TEXT NOT NULL DEFAULT 'perseverance',
  score REAL NOT NULL,
  answers TEXT NOT NULL DEFAULT '{}',
  instrument TEXT NOT NULL DEFAULT 'internal-v1',
  pilot_code TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL,
  UNIQUE (user_id, run_id, construct)
);
CREATE INDEX IF NOT EXISTS idx_hivaro_criterion_user ON hivaro_criterion(user_id, at DESC);
CREATE INDEX IF NOT EXISTS idx_hivaro_criterion_pilot ON hivaro_criterion(pilot_code);

/* ---------- کد پایلوت روی اجرا ---------- */
ALTER TABLE hivaro_runs ADD COLUMN pilot_code TEXT NOT NULL DEFAULT '';

-- یک هم‌گروه نمونه برای شروع کار
INSERT OR IGNORE INTO hivaro_pilots (code, name, active, created_at)
VALUES ('pilot-1', 'پایلوت اول', 1, '2026-12-10');
