-- پایگاه دادهٔ داما — فاز ۲
-- اخبار (زیرمجموعهٔ سایت اصلی با تخصیص زیست‌بوم)، CRM، کمپین، تیکت و گواهی

PRAGMA foreign_keys = ON;

/* ---------- اخبار ---------- */
CREATE TABLE IF NOT EXISTS news (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  scope TEXT NOT NULL DEFAULT 'dama' CHECK (scope IN ('dama', 'up')),
  category TEXT NOT NULL DEFAULT 'اخبار',
  cover_media_id TEXT,
  seo_title TEXT DEFAULT '',
  seo_desc TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_news_scope ON news(scope, status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_status ON news(status, published_at DESC);

-- هر خبر متعلق به یک یا چند زیست‌بوم؛ همین جدول مبنای نمایش «اخبار همان زیست‌بوم» است.
CREATE TABLE IF NOT EXISTS news_ecosystems (
  news_id TEXT NOT NULL REFERENCES news(id) ON DELETE CASCADE,
  ecosystem_slug TEXT NOT NULL,
  PRIMARY KEY (news_id, ecosystem_slug)
);
CREATE INDEX IF NOT EXISTS idx_news_eco ON news_ecosystems(ecosystem_slug);

/* ---------- CRM ---------- */
CREATE TABLE IF NOT EXISTS crm_contacts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT DEFAULT '',
  org_name TEXT DEFAULT '',
  role_title TEXT DEFAULT '',
  lifecycle TEXT NOT NULL DEFAULT 'lead' CHECK (lifecycle IN ('lead', 'member', 'customer', 'alumni', 'partner', 'churned')),
  consent_marketing INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_crm_lifecycle ON crm_contacts(lifecycle);

CREATE TABLE IF NOT EXISTS crm_tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS crm_contact_tags (
  contact_id TEXT NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES crm_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (contact_id, tag_id)
);

CREATE TABLE IF NOT EXISTS crm_leads (
  id TEXT PRIMARY KEY,
  contact_id TEXT NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  org_name TEXT DEFAULT '',
  source TEXT DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')),
  value INTEGER NOT NULL DEFAULT 0,
  owner TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_crm_leads_stage ON crm_leads(stage, created_at DESC);

CREATE TABLE IF NOT EXISTS crm_activities (
  id TEXT PRIMARY KEY,
  contact_id TEXT NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
  lead_id TEXT REFERENCES crm_leads(id) ON DELETE SET NULL,
  kind TEXT NOT NULL DEFAULT 'note' CHECK (kind IN ('note', 'call', 'email', 'meeting', 'ticket')),
  body TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL,
  actor_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_crm_activities_contact ON crm_activities(contact_id, at DESC);

/* ---------- کمپین ---------- */
CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'sms', 'newsletter', 'onsite')),
  subject TEXT DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  segment_tag TEXT DEFAULT '',
  segment_lifecycle TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'sending', 'sent', 'cancelled')),
  scheduled_at TEXT DEFAULT '',
  sent_at TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status, created_at DESC);

CREATE TABLE IF NOT EXISTS campaign_recipients (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  contact_id TEXT NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'opened', 'clicked', 'failed', 'unsubscribed')),
  at TEXT,
  UNIQUE (campaign_id, contact_id)
);
CREATE INDEX IF NOT EXISTS idx_campaign_recipients ON campaign_recipients(campaign_id, status);

/* ---------- پشتیبانی ---------- */
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'عمومی' CHECK (category IN ('فنی', 'رویداد', 'پرداخت', 'همکاری', 'عمومی')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'pending', 'answered', 'resolved', 'closed')),
  requester_name TEXT DEFAULT '',
  requester_phone TEXT DEFAULT '',
  contact_id TEXT REFERENCES crm_contacts(id) ON DELETE SET NULL,
  assignee TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT,
  first_response_at TEXT,
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status, created_at DESC);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  from_role TEXT NOT NULL DEFAULT 'user' CHECK (from_role IN ('user', 'agent', 'system')),
  body TEXT NOT NULL,
  at TEXT NOT NULL,
  actor_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_ticket_messages ON ticket_messages(ticket_id, at);

/* ---------- گواهی ---------- */
CREATE TABLE IF NOT EXISTS certificates (
  id TEXT PRIMARY KEY,
  registration_id TEXT NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  serial TEXT NOT NULL UNIQUE,
  verify_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  issued_at TEXT NOT NULL,
  issued_by TEXT,
  revoked_at TEXT,
  revoke_reason TEXT DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_certificates_reg ON certificates(registration_id);

-- اخبار نمونه: زیرمجموعهٔ سایت اصلی، با تخصیص به زیست‌بوم‌های مرتبط
INSERT OR IGNORE INTO news (id, slug, title, summary, body, scope, category, status, sort_order, published_at, created_at)
VALUES
  ('news-1', 'ai-lab-open-call', 'آغاز پذیرش ایده برای دورهٔ نخست DAMA LAB', 'ایده‌های دارای پتانسیل روایی و بازار، وارد مسیر ارزیابی، توسعهٔ پرونده و آماده‌سازی برای تولید می‌شوند.', '', 'dama', 'فراخوان', 'published', 1, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z'),
  ('news-2', 'up-talent-day-report', 'گزارش رویداد استعدادیابی داماپ', 'معرفی استعدادهای مدارس و دانشگاه‌ها و اتصال آن‌ها به مسیرهای آموزشی و تیم‌های تولید.', '', 'up', 'رویداد', 'published', 2, '2026-11-20T00:00:00Z', '2026-11-20T00:00:00Z'),
  ('news-3', 'global-co-production', 'همکاری تولید مشترک با شریک منطقه‌ای', 'مذاکرات DAMA GLOBAL برای تولید مشترک و توزیع منطقه‌ای یک عنوان انیمیشن در جریان است.', '', 'dama', 'بین‌المللی', 'published', 3, '2026-11-10T00:00:00Z', '2026-11-10T00:00:00Z'),
  ('news-4', 'studio-ai-studio-launch', 'AI Studio در دسترس تیم‌های تولید قرار گرفت', 'محیط یکپارچهٔ ابزارها و مدل‌های هوش مصنوعی داما استودیو برای تیم‌های پروژه‌محور فعال شد.', '', 'dama', 'محصول', 'published', 4, '2026-10-28T00:00:00Z', '2026-10-28T00:00:00Z'),
  ('news-5', 'zi-game-builders', 'مسابقهٔ بازی‌سازان داما زی اعلام شد', 'فراخوان ساخت بازی کوتاه با محوریت شخصیت‌های جهان داستانی داما.', '', 'dama', 'مسابقه', 'published', 5, '2026-10-12T00:00:00Z', '2026-10-12T00:00:00Z'),
  ('news-6', 'land-experience-days', 'روزهای تجربهٔ حضوری داما لند', 'نخستین سری تجربه‌های حضوری مبتنی بر شخصیت‌ها و جهان‌های داستانی داما.', '', 'dama', 'تجربه', 'published', 6, '2026-09-30T00:00:00Z', '2026-09-30T00:00:00Z');

INSERT OR IGNORE INTO news_ecosystems (news_id, ecosystem_slug) VALUES
  ('news-1', 'lab'), ('news-1', 'up'),
  ('news-2', 'up'),
  ('news-3', 'global'), ('news-3', 'see'),
  ('news-4', 'studio'),
  ('news-5', 'zi'),
  ('news-6', 'land');

INSERT OR IGNORE INTO crm_tags (id, name) VALUES
  ('tag-student', 'دانش‌آموز'), ('tag-teacher', 'مدرس'), ('tag-school', 'مدرسه'),
  ('tag-investor', 'سرمایه‌گذار'), ('tag-partner', 'شریک تجاری');

INSERT OR IGNORE INTO crm_contacts (id, name, phone, email, org_name, role_title, lifecycle, consent_marketing, created_at)
VALUES
  ('ct-1', 'نمونهٔ هنرجو', '09120000001', '', 'هنرستان نمونه', 'هنرجو', 'member', 1, '2026-11-01T00:00:00Z'),
  ('ct-2', 'نمونهٔ مدیر مدرسه', '09120000002', 'school@example.ir', 'مدرسهٔ نمونه', 'مدیر', 'lead', 1, '2026-11-02T00:00:00Z');

INSERT OR IGNORE INTO crm_contact_tags (contact_id, tag_id) VALUES
  ('ct-1', 'tag-student'), ('ct-2', 'tag-school');
