-- پایگاه دادهٔ داما — نسخهٔ ۱
-- اجرا: npx wrangler d1 migrations apply dama --remote

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT DEFAULT '',
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'member',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  mfa INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT,
  last_login_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS otp_codes (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'login',
  expires_at TEXT NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  used_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_codes(phone, created_at);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  window_start TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  kind TEXT DEFAULT 'ورکشاپ',
  capacity INTEGER NOT NULL DEFAULT 0,
  registered INTEGER NOT NULL DEFAULT 0,
  price INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'soon', 'full', 'closed')),
  starts_at TEXT DEFAULT '',
  place TEXT DEFAULT '',
  summary TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'waitlist')),
  amount INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE (event_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reg_event ON registrations(event_id, status);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  registration_id TEXT NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'bank-mehr',
  ref TEXT NOT NULL UNIQUE,
  amount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS settings_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  at TEXT NOT NULL,
  by_id TEXT
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  actor_id TEXT,
  action TEXT NOT NULL,
  target TEXT,
  before_json TEXT,
  after_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_log(at DESC);

CREATE TABLE IF NOT EXISTS faq (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'عمومی',
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 0,
  popular INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS legal_docs (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  key TEXT NOT NULL,
  title TEXT NOT NULL,
  path TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '1.0',
  body TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at TEXT,
  effective_at TEXT DEFAULT '',
  UNIQUE (scope, key)
);

CREATE TABLE IF NOT EXISTS consents (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  doc_key TEXT NOT NULL,
  version TEXT NOT NULL,
  at TEXT NOT NULL,
  ip TEXT
);
CREATE INDEX IF NOT EXISTS idx_consents_user ON consents(user_id);

-- دادهٔ اولیهٔ رویدادها
INSERT OR IGNORE INTO events (id, slug, title, kind, capacity, registered, price, status, starts_at, place, summary, created_at)
VALUES
  ('ev-ai-story', 'ai-storytelling-workshop', 'ورکشاپ روایت‌گری با هوش مصنوعی', 'ورکشاپ دو ساعته', 30, 22, 950000, 'open', '۱۴۰۴-۰۹-۲۵', 'خانهٔ خلاقیت داما، تهران', 'از ایده تا یک سکانس روایت کامل با ابزارهای هوش مصنوعی.', '2026-12-03T00:00:00Z'),
  ('ev-ip-boot', 'creative-ip-bootcamp-3day', 'بوت‌کمپ سه‌روزهٔ توسعهٔ دارایی فکری', 'بوت‌کمپ سه‌روزه', 25, 11, 5800000, 'open', '۱۴۰۴-۱۰-۱۸', 'تهران و فضای آنلاین', 'از ایده به پروندهٔ حرفه‌ای: جهان داستانی، مدل کسب‌وکار و بستهٔ ارائه.', '2026-12-03T00:00:00Z'),
  ('ev-b2b', 'b2b-creative-market', 'نشست B2B بازار صنایع خلاق', 'نشست و رویداد شبکه‌سازی', 120, 64, 0, 'open', '۱۴۰۴-۱۱-۰۲', 'مرکز همایش‌های تهران', 'دیدار تیم‌های تولید، برندها، سرمایه‌گذاران و شرکای بین‌المللی.', '2026-12-03T00:00:00Z');

INSERT OR IGNORE INTO faq (id, category, question, answer, sort_order, published, popular)
VALUES ('faq-1', 'آشنایی با داماپ', 'داماپ چیست؟', 'داماپ زیست‌بوم آموزش، رویداد، کشف استعداد و توسعه جامعه صنایع خلاق گروه داما است.', 1, 1, 1),
       ('faq-2', 'ثبت‌نام و پرداخت', 'اگر پول کسر شد اما ثبت‌نام تأیید نشد چه کنم؟', 'شناسه تراکنش را نگه دارید و با پشتیبانی پیگیری کنید؛ تا تعیین وضعیت پرداخت مجدد نکنید.', 2, 1, 1),
       ('faq-3', 'ورکشاپ‌ها و رویدادها', 'اگر ظرفیت پر شود چه کنم؟', 'در صورت فعال بودن فهرست انتظار عضو شوید یا رویدادهای دیگر را بررسی کنید.', 3, 1, 0);

INSERT OR IGNORE INTO legal_docs (id, scope, key, title, path, version, body, status)
VALUES ('dama:dama_privacy', 'dama', 'dama_privacy', 'سیاست حفظ حریم خصوصی داما', '/legal/privacy.html', '1.0', '', 'published'),
       ('dama:dama_terms', 'dama', 'dama_terms', 'قوانین و شرایط استفاده داما', '/legal/terms.html', '1.0', '', 'published'),
       ('up:up_privacy', 'up', 'up_privacy', 'سیاست حفظ حریم خصوصی داماپ', '/up/legal/privacy.html', '1.0', '', 'published'),
       ('up:up_terms', 'up', 'up_terms', 'قوانین و شرایط استفاده داماپ', '/up/legal/terms.html', '1.0', '', 'published'),
       ('up:up_refund', 'up', 'up_refund', 'لغو ثبت‌نام و بازگشت وجه داماپ', '/up/legal/refund.html', '1.0', '', 'published'),
       ('up:up_faq', 'up', 'up_faq', 'پرسش‌های متداول داماپ', '/up/faq.html', '1.0', '', 'published');

INSERT OR IGNORE INTO settings (key, value, updated_at)
VALUES ('cms', '{"model":"","owner":"","decided_at":"","notes":""}', '2026-12-04T00:00:00Z'),
       ('legal', '{"paths":{"dama_privacy":"/legal/privacy.html","dama_terms":"/legal/terms.html","up_privacy":"/up/legal/privacy.html","up_terms":"/up/legal/terms.html","up_refund":"/up/legal/refund.html","up_faq":"/up/faq.html"},"redirects":{"dama_privacy":"","dama_terms":"","up_privacy":"","up_terms":"","up_refund":"","up_faq":""}}', '2026-12-04T00:00:00Z'),
       ('infra', '{"dama_domain":"damagroup.ir","up_domain":"up.damagroup.ir","host_provider":"","server_host":"","ssh_user":"","tls":"","env":"staging"}', '2026-12-04T00:00:00Z'),
       ('payment', '{"provider":"bank-mehr","merchant_id":"","docs_url":"","sandbox_url":"","callback_url":"","acquiring_status":"pending","refund_days":""}', '2026-12-04T00:00:00Z'),
       ('messaging', '{"sms_provider":"","sms_sender":"","email_provider":"","email_from":"","templates_ready":""}', '2026-12-04T00:00:00Z'),
       ('entity', '{"legal_name":"","reg_number":"","national_id":"","address":"","email":"info@atlaseco.io","phone":"۰۲۱ ۸۸۷۰۸۲۰۱","website":"https://damastudio.ir"}', '2026-12-04T00:00:00Z');
