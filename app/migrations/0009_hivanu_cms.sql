-- هیوانو — مرحلهٔ ۳: کتابخانهٔ رسانه و مدیریت محتوای صفحه‌ها با پیش‌نویس و انتشار

/* ---------- کتابخانهٔ رسانه ---------- */
-- هر تصویر یک شناسهٔ مستقل دارد و می‌تواند در چند جایگاه استفاده شود.
CREATE TABLE IF NOT EXISTS media_library (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  alt TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL DEFAULT '',
  data TEXT DEFAULT '',
  url TEXT DEFAULT '',
  size INTEGER NOT NULL DEFAULT 0,
  focal_x REAL NOT NULL DEFAULT 0.5,
  focal_y REAL NOT NULL DEFAULT 0.5,
  tags TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_media_library_at ON media_library(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_library_tags ON media_library(tags);

/* ---------- بلوک‌های سایت: پیش‌نویس جدا از منتشرشده ---------- */
-- kind: media (نشانی تصویر یا lib:<id>) | text (متن ساده)
CREATE TABLE IF NOT EXISTS site_blocks (
  key TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('media', 'text')),
  draft_value TEXT NOT NULL DEFAULT '',
  published_value TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_site_blocks_kind ON site_blocks(kind);

/* ---------- تاریخچهٔ انتشار ---------- */
CREATE TABLE IF NOT EXISTS site_releases (
  id TEXT PRIMARY KEY,
  blocks INTEGER NOT NULL DEFAULT 0,
  published_by TEXT,
  published_at TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_site_releases_at ON site_releases(published_at DESC);

/* ---------- جایگاه‌های قدیمی رسانه به بلوک منتقل نمی‌شوند ----------
   جدول media_assets برای سازگاری می‌ماند؛ داده حذف نمی‌شود. */
