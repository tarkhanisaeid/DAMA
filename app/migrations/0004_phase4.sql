-- پایگاه دادهٔ داما — فاز ۴: چندبرندی، چندزبانه، فروشگاه، فراخوان و پنل سازمانی

PRAGMA foreign_keys = ON;

/* ---------- برندها ---------- */
CREATE TABLE IF NOT EXISTS brands (
  slug TEXT PRIMARY KEY,
  fa TEXT NOT NULL,
  en TEXT NOT NULL DEFAULT '',
  domain TEXT DEFAULT '',
  color TEXT DEFAULT '#FCC026',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

/* ---------- ترجمهٔ محتوا ---------- */
CREATE TABLE IF NOT EXISTS content_translations (
  id TEXT PRIMARY KEY,
  entity TEXT NOT NULL CHECK (entity IN ('news', 'product', 'call')),
  entity_id TEXT NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('en', 'ar')),
  field TEXT NOT NULL,
  value TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  UNIQUE (entity, entity_id, locale, field)
);
CREATE INDEX IF NOT EXISTS idx_tr_entity ON content_translations(entity, entity_id, locale);

/* ---------- فروشگاه ---------- */
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  brand_slug TEXT NOT NULL DEFAULT 'shop',
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  cover_url TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status, sort_order);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  contact_email TEXT DEFAULT '',
  total INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'fulfilled', 'cancelled')),
  note TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  unit_price INTEGER NOT NULL DEFAULT 0,
  qty INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_order_items ON order_items(order_id);

/* ---------- فراخوان و داوری ---------- */
CREATE TABLE IF NOT EXISTS calls (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  brief TEXT DEFAULT '',
  brand_slug TEXT NOT NULL DEFAULT 'lab',
  deadline TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'judging', 'results')),
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  call_id TEXT NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT DEFAULT '',
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  file_url TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'shortlisted', 'rejected', 'winner')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_submissions_call ON submissions(call_id, status);

CREATE TABLE IF NOT EXISTS submission_scores (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  judge_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL DEFAULT 0,
  note TEXT DEFAULT '',
  at TEXT NOT NULL,
  UNIQUE (submission_id, judge_id)
);

/* ---------- نمایندگان سازمان ---------- */
ALTER TABLE registrations ADD COLUMN org_code TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS org_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  org_name TEXT NOT NULL,
  contact_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  quota INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

/* ---------- دادهٔ نمونه ---------- */
INSERT OR IGNORE INTO brands (slug, fa, en, domain, color, active, sort_order, created_at) VALUES
  ('dama', 'گروه داما', 'DAMA GROUP', 'damagroup.ir', '#FCC026', 1, 0, '2026-12-01T00:00:00Z'),
  ('lab', 'داما لب', 'DAMA LAB', '', '#FC9E59', 1, 1, '2026-12-01T00:00:00Z'),
  ('studio', 'داما استودیو', 'DAMA STUDIO', '', '#FDE3C2', 1, 2, '2026-12-01T00:00:00Z'),
  ('see', 'داما سی', 'DAMA SEE', '', '#C8AED2', 1, 3, '2026-12-01T00:00:00Z'),
  ('fund', 'داما فاند', 'DAMA FUND', '', '#9DCFC6', 1, 4, '2026-12-01T00:00:00Z'),
  ('shop', 'داما شاپ', 'DAMA SHOP', '', '#8A946C', 1, 5, '2026-12-01T00:00:00Z'),
  ('zi', 'داما زی', 'DAMA ZI', '', '#C8AED2', 1, 6, '2026-12-01T00:00:00Z'),
  ('global', 'داما گلوبال', 'DAMA GLOBAL', '', '#9DCFC6', 1, 7, '2026-12-01T00:00:00Z'),
  ('up', 'داماپ', 'DAMA UP', 'up.damagroup.ir', '#FC9E59', 1, 8, '2026-12-01T00:00:00Z'),
  ('land', 'داما لند', 'DAMA LAND', '', '#FDE3C2', 1, 9, '2026-12-01T00:00:00Z');

INSERT OR IGNORE INTO products (id, slug, brand_slug, title, description, price, stock, status, sort_order, created_at) VALUES
  ('pr-1', 'dama-sketchbook', 'shop', 'دفتر طراحی داما', 'دفتر طراحی جلد سخت با کاغذ مناسب طراحی و شخصیت‌پردازی.', 450000, 40, 'active', 1, '2026-12-01T00:00:00Z'),
  ('pr-2', 'dama-character-poster', 'shop', 'پوستر شخصیت‌های داما', 'پوستر چاپی با کیفیت از شخصیت‌های جهان داستانی داما.', 250000, 60, 'active', 2, '2026-12-01T00:00:00Z'),
  ('pr-3', 'up-workshop-kit', 'shop', 'بستهٔ کارگاه داماپ', 'بستهٔ ابزار و راهنمای تمرین برای کارگاه‌های مقدماتی داماپ.', 890000, 25, 'active', 3, '2026-12-01T00:00:00Z');

INSERT OR IGNORE INTO calls (id, slug, title, brief, brand_slug, deadline, status, created_at) VALUES
  ('call-1', 'short-animation-2027', 'فراخوان انیمیشن کوتاه ۱۴۰۶', 'اثر کوتاه حداکثر سه دقیقه با محوریت یکی از شخصیت‌های جهان داستانی داما. اثر باید اصیل باشد و حقوق آن متعلق به خالق اثر بماند.', 'lab', '2027-02-28', 'open', '2026-12-01T00:00:00Z');

INSERT OR IGNORE INTO content_translations (id, entity, entity_id, locale, field, value, updated_at) VALUES
  ('tr-1', 'news', 'news-1', 'en', 'title', 'DAMA LAB opens its first call for ideas', '2026-12-01T00:00:00Z'),
  ('tr-2', 'news', 'news-1', 'en', 'summary', 'Ideas with narrative and market potential enter evaluation, development and production preparation.', '2026-12-01T00:00:00Z'),
  ('tr-3', 'product', 'pr-1', 'en', 'title', 'DAMA Sketchbook', '2026-12-01T00:00:00Z'),
  ('tr-4', 'product', 'pr-1', 'en', 'description', 'Hardcover sketchbook with paper suited for drawing and character design.', '2026-12-01T00:00:00Z');
