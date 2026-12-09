-- هیوانو — مرحلهٔ ۵: ترتیب و نمایش بخش‌های صفحه‌ها از پنل

/* هر بخش صفحه یک ردیف دارد: ترتیب و وضعیت نمایش، در پیش‌نویس و منتشرشده. */
CREATE TABLE IF NOT EXISTS site_sections (
  key TEXT PRIMARY KEY,
  page TEXT NOT NULL DEFAULT 'index',
  draft_order INTEGER NOT NULL DEFAULT 0,
  draft_visible INTEGER NOT NULL DEFAULT 1,
  published_order INTEGER NOT NULL DEFAULT 0,
  published_visible INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_site_sections_page ON site_sections(page, published_order);

/* تصویر برش‌خورده در کتابخانه: منبع برش و کادر آن ثبت می‌شود. */
ALTER TABLE media_library ADD COLUMN source_id TEXT DEFAULT '';
ALTER TABLE media_library ADD COLUMN crop TEXT DEFAULT '';
