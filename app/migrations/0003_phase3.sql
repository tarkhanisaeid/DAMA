-- پایگاه دادهٔ داما — فاز ۳: اتوماسیون، باشگاه مشتریان و دستیارها

PRAGMA foreign_keys = ON;

/* ---------- توالی پیام خودکار ---------- */
CREATE TABLE IF NOT EXISTS message_sequences (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  trigger TEXT NOT NULL DEFAULT 'lead_created'
    CHECK (trigger IN ('lead_created', 'registration_confirmed', 'ticket_created', 'manual')),
  channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'sms', 'onsite')),
  audience TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'consented')),
  active INTEGER NOT NULL DEFAULT 0,
  description TEXT DEFAULT '',
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_seq_trigger ON message_sequences(trigger, active);

CREATE TABLE IF NOT EXISTS sequence_steps (
  id TEXT PRIMARY KEY,
  sequence_id TEXT NOT NULL REFERENCES message_sequences(id) ON DELETE CASCADE,
  step_no INTEGER NOT NULL,
  delay_hours INTEGER NOT NULL DEFAULT 0,
  subject TEXT DEFAULT '',
  body TEXT NOT NULL,
  UNIQUE (sequence_id, step_no)
);

CREATE TABLE IF NOT EXISTS sequence_enrollments (
  id TEXT PRIMARY KEY,
  sequence_id TEXT NOT NULL REFERENCES message_sequences(id) ON DELETE CASCADE,
  contact_id TEXT NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'done', 'stopped')),
  current_step INTEGER NOT NULL DEFAULT 0,
  next_at TEXT,
  enrolled_at TEXT NOT NULL,
  completed_at TEXT,
  UNIQUE (sequence_id, contact_id)
);
CREATE INDEX IF NOT EXISTS idx_enroll_due ON sequence_enrollments(status, next_at);

CREATE TABLE IF NOT EXISTS sequence_messages (
  id TEXT PRIMARY KEY,
  enrollment_id TEXT NOT NULL REFERENCES sequence_enrollments(id) ON DELETE CASCADE,
  step_no INTEGER NOT NULL,
  channel TEXT NOT NULL,
  subject TEXT DEFAULT '',
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'skipped')),
  at TEXT,
  error TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_seqmsg_enroll ON sequence_messages(enrollment_id, step_no);

/* ---------- باشگاه مشتریان ---------- */
CREATE TABLE IF NOT EXISTS loyalty_points (
  id TEXT PRIMARY KEY,
  contact_id TEXT NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
  points INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT 'manual',
  ref TEXT DEFAULT '',
  note TEXT DEFAULT '',
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_loyalty_contact ON loyalty_points(contact_id, at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_loyalty_ref ON loyalty_points(reason, ref) WHERE ref <> '';

/* ---------- پاسخ‌گوی FAQ ---------- */
ALTER TABLE faq ADD COLUMN keywords TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS chat_sessions (
  id TEXT PRIMARY KEY,
  ip_hash TEXT DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'fa',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'escalated', 'closed')),
  ticket_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_chat_at ON chat_sessions(created_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'bot', 'system')),
  body TEXT NOT NULL,
  faq_id TEXT,
  score REAL DEFAULT 0,
  matched INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chatmsg_session ON chat_messages(session_id, at);

/* ---------- دستیار محتوا ---------- */
CREATE TABLE IF NOT EXISTS content_drafts (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'news' CHECK (kind IN ('news', 'campaign', 'call', 'product')),
  title TEXT DEFAULT '',
  summary TEXT DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  seo_title TEXT DEFAULT '',
  seo_desc TEXT DEFAULT '',
  source_notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'discarded')),
  created_by TEXT,
  created_at TEXT NOT NULL,
  reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_drafts_at ON content_drafts(created_at DESC);

/* ---------- تحلیل بازخورد ---------- */
CREATE TABLE IF NOT EXISTS analysis_runs (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'tickets',
  total INTEGER NOT NULL DEFAULT 0,
  summary_json TEXT NOT NULL DEFAULT '{}',
  created_by TEXT,
  created_at TEXT NOT NULL
);

/* ---------- گزارش زمان‌بندی‌شده ---------- */
CREATE TABLE IF NOT EXISTS report_schedules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'weekly' CHECK (kind IN ('daily', 'weekly', 'monthly')),
  recipients TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  last_run_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS report_runs (
  id TEXT PRIMARY KEY,
  schedule_id TEXT,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_report_runs ON report_runs(created_at DESC);

/* ---------- دادهٔ نمونهٔ فاز ۳ ---------- */
INSERT OR IGNORE INTO message_sequences (id, name, trigger, channel, audience, active, description, created_at)
VALUES
  ('seq-welcome', 'خوش‌آمد تازه‌واردها', 'lead_created', 'email', 'consented', 1, 'سه پیام کوتاه برای آشنایی با داما و دعوت به رویداد.', '2026-12-01T00:00:00Z'),
  ('seq-post-event', 'پیگیری پس از رویداد', 'registration_confirmed', 'email', 'consented', 0, 'تشکر، گواهی و دعوت به رویداد بعدی.', '2026-12-01T00:00:00Z');

INSERT OR IGNORE INTO sequence_steps (id, sequence_id, step_no, delay_hours, subject, body) VALUES
  ('step-w1', 'seq-welcome', 1, 0, 'به داما خوش آمدید', 'سلام {{name}}، خوشحالیم که با داما آشنا شدید. مسیرهای آموزشی و رویدادهای ما را ببینید.'),
  ('step-w2', 'seq-welcome', 2, 72, 'اولین قدم در داما', 'سلام {{name}}، پیشنهاد می‌کنیم با رویدادهای داماپ شروع کنید و مسیر یادگیری خود را انتخاب کنید.'),
  ('step-w3', 'seq-welcome', 3, 168, 'فرصت‌های این هفته', 'سلام {{name}}، تازه‌ترین رویدادها و فراخوان‌های داما در سایت منتشر شد.'),
  ('step-p1', 'seq-post-event', 1, 2, 'ممنون که همراه بودید', 'سلام {{name}}، از حضور شما در {{event}} سپاسگزاریم. گواهی حضور شما پس از تأیید در دسترس است.'),
  ('step-p2', 'seq-post-event', 2, 120, 'رویداد بعدی داما', 'سلام {{name}}، رویداد بعدی داماپ را ببینید و جای خود را رزرو کنید.');

INSERT OR IGNORE INTO faq (id, category, question, answer, sort_order, published, popular, keywords) VALUES
  ('faq-chat-1', 'رویدادها', 'چگونه در رویدادهای داماپ ثبت‌نام کنم؟', 'از صفحهٔ رویدادها، رویداد موردنظر را انتخاب کنید و فرم ثبت‌نام را تکمیل کنید. پس از تأیید پرداخت، ثبت‌نام قطعی می‌شود.', 10, 1, 1, 'ثبت نام رویداد کارگاه ورکشاپ رزرو'),
  ('faq-chat-2', 'پرداخت', 'اگر پرداخت انجام شد ولی ثبت‌نام تأیید نشد چه کنم؟', 'شناسهٔ تراکنش را نگه دارید و از صفحهٔ پشتیبانی تیکت ثبت کنید. تا تعیین وضعیت، پرداخت دوباره انجام ندهید.', 11, 1, 1, 'پرداخت تراکنش پول کسر تایید نشد'),
  ('faq-chat-3', 'گواهی', 'گواهی حضور چگونه صادر می‌شود؟', 'گواهی فقط برای ثبت‌نام تأییدشده صادر می‌شود. کد استعلام گواهی را در صفحهٔ استعلام وارد کنید تا اعتبار آن بررسی شود.', 12, 1, 1, 'گواهی استعلام اعتبار حضور'),
  ('faq-chat-4', 'لغو', 'شرایط لغو ثبت‌نام و بازگشت وجه چیست؟', 'شرایط کامل در صفحهٔ «لغو ثبت‌نام و بازگشت وجه» داماپ آمده است؛ پیش از ثبت‌نام آن را بخوانید.', 13, 1, 0, 'لغو ثبت نام بازگشت وجه استرداد'),
  ('faq-chat-5', 'همکاری', 'چگونه با داما همکاری کنیم؟', 'از صفحهٔ تماس، مسیر همکاری سازمانی، تولید یا سرمایه‌گذاری را انتخاب کنید و درخواست خود را ثبت کنید.', 14, 1, 0, 'همکاری سازمانی سرمایه گذاری تولید شریک'),
  ('faq-chat-6', 'آموزش', 'دوره‌های داماپ برای چه کسانی است؟', 'دوره‌ها برای هنرجویان، دانشجویان، هنرمندان و علاقه‌مندان صنایع خلاق طراحی شده است؛ هر مسیر پیش‌نیاز خود را دارد.', 15, 1, 0, 'دوره آموزش هنرجو دانشجو مسیر یادگیری');

INSERT OR IGNORE INTO report_schedules (id, name, kind, recipients, active, created_at)
VALUES ('rep-weekly', 'گزارش هفتگی مدیریت', 'weekly', 'manager@example.ir', 1, '2026-12-01T00:00:00Z');

INSERT OR IGNORE INTO loyalty_points (id, contact_id, points, reason, ref, note, at)
VALUES ('lp-1', 'ct-1', 300, 'registration_confirmed', 'seed-1', 'امتیاز نمونهٔ ثبت‌نام تأییدشده', '2026-11-10T00:00:00Z'),
       ('lp-2', 'ct-1', 200, 'event_attended', 'seed-2', 'امتیاز نمونهٔ حضور', '2026-11-20T00:00:00Z');
