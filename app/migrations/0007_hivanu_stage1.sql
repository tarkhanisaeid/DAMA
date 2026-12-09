-- هیوانو — مرحلهٔ ۱: پاک‌سازی محتوای داما از نمای عمومی و برند جدید
-- داده حذف نمی‌شود؛ فقط از نمای عمومی کنار می‌رود و قابل بازگشت است.

PRAGMA foreign_keys = ON;

/* ---------- برندها ---------- */
UPDATE brands SET fa = 'هیوانو', en = 'HIVANU', domain = 'hivanu.ir', color = '#2aa1a2', active = 1
 WHERE slug = 'dama';
UPDATE brands SET fa = 'هیوانما', en = 'HIVANMA', color = '#2aa1a2', active = 1 WHERE slug = 'see';
UPDATE brands SET fa = 'هیوازی', en = 'HIVAZI', color = '#1f8a72', active = 1 WHERE slug = 'zi';
UPDATE brands SET fa = 'هیوابازار', en = 'HIVA BAZAAR', color = '#c8892f', active = 1 WHERE slug = 'shop';
UPDATE brands SET fa = 'هیواموز', en = 'HIVAMOOZ', color = '#2f6f9e', active = 1 WHERE slug = 'up';
UPDATE brands SET active = 0 WHERE slug IN ('lab', 'studio', 'fund', 'global', 'land');

INSERT OR IGNORE INTO brands (slug, fa, en, domain, color, active, sort_order, created_at) VALUES
  ('hivaro', 'هیوارو', 'HIVARO', '', '#6b5aa8', 1, 10, '2026-12-09T00:00:00Z'),
  ('hivava', 'هیواوا', 'HIVAVA', '', '#25425f', 1, 11, '2026-12-09T00:00:00Z');

/* ---------- اخبار و پرسش‌های داما از نمای عمومی ---------- */
UPDATE news SET status = 'archived', updated_at = '2026-12-09T00:00:00Z';
DELETE FROM faq;

/* ---------- محصولات داما از فروشگاه عمومی ---------- */
UPDATE products SET status = 'archived', updated_at = '2026-12-09T00:00:00Z';

/* ---------- فراخوان‌های داما ---------- */
UPDATE calls SET status = 'closed', updated_at = '2026-12-09T00:00:00Z';

/* ---------- پالت هیوانو ---------- */
INSERT INTO settings (key, value, updated_at) VALUES ('branding', '{"ecosystems":{"hivanma":{"accent":"#2aa1a2","soft":"#e3f5f1"},"hivazi":{"accent":"#1f8a72","soft":"#e3f5f1"},"hivabazaar":{"accent":"#c8892f","soft":"#fdf3d6"},"hivaro":{"accent":"#6b5aa8","soft":"#eeeafa"},"hivamooz":{"accent":"#2f6f9e","soft":"#e6f2f7"},"hivava":{"accent":"#25425f","soft":"#e8eef4"}}}', '2026-12-09T00:00:00Z')
ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;

/* ---------- هویت حقوقی خالی تا تأیید کارفرما ---------- */
INSERT INTO settings (key, value, updated_at) VALUES ('entity', '{"legal_name":"","reg_number":"","national_id":"","address":"","email":"","phone":"","website":"https://hivanu.ir"}', '2026-12-09T00:00:00Z')
ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;
