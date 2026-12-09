-- هیوانو — مرحلهٔ ۳: حساب نوجوان، گروه سنی، پیوند والد و سه رضایت جدا

PRAGMA foreign_keys = ON;

/* ---------- گروه سنی و نقش حساب ---------- */
ALTER TABLE users ADD COLUMN age_group TEXT DEFAULT '';
ALTER TABLE users ADD COLUMN account_kind TEXT NOT NULL DEFAULT 'adult';

/* ---------- پیوند والد و فرزند ---------- */
CREATE TABLE IF NOT EXISTS guardian_links (
  id TEXT PRIMARY KEY,
  guardian_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  child_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'revoked')),
  code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  accepted_at TEXT,
  revoked_at TEXT,
  UNIQUE (guardian_id, child_id)
);
CREATE INDEX IF NOT EXISTS idx_guardian_links ON guardian_links(guardian_id, status);
CREATE INDEX IF NOT EXISTS idx_guardian_child ON guardian_links(child_id, status);

/* ---------- سه رضایت جدا و قابل لغو ---------- */
-- kind: program (شرکت در برنامه) | data (پردازش داده) | media (تصویر و انتشار)
CREATE TABLE IF NOT EXISTS consents_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('program', 'data', 'media')),
  granted INTEGER NOT NULL DEFAULT 0,
  granted_by TEXT,
  version TEXT NOT NULL DEFAULT '1.0',
  at TEXT NOT NULL,
  revoked_at TEXT,
  UNIQUE (user_id, kind)
);
CREATE INDEX IF NOT EXISTS idx_consents_v2 ON consents_v2(user_id, kind);

/* ---------- پروندهٔ تجربه: تجربه، بازتاب، شاهد ---------- */
CREATE TABLE IF NOT EXISTS experience_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'experience' CHECK (kind IN ('experience', 'reflection', 'evidence', 'next_step')),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  source TEXT DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'guardian', 'shared')),
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_experience_user ON experience_entries(user_id, at DESC);

/* ---------- پیشنهاد توضیح‌پذیر ---------- */
CREATE TABLE IF NOT EXISTS suggestions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  reason TEXT NOT NULL,
  confidence TEXT NOT NULL DEFAULT 'low' CHECK (confidence IN ('low', 'medium', 'high')),
  alternatives TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_suggestions_user ON suggestions(user_id, created_at DESC);

/* ---------- رضایت‌های موجود را به مدل جدید منتقل کن ---------- */
INSERT OR IGNORE INTO consents_v2 (id, user_id, kind, granted, granted_by, version, at)
SELECT 'cv2-' || id, user_id, 'program', 1, user_id, '1.0', at FROM consents WHERE user_id IS NOT NULL;
