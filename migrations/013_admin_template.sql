PRAGMA foreign_keys = ON;

-- The exported platform has the generic post table, while the reusable admin
-- template also needs board policies, moderation and contact-form data.
ALTER TABLE posts ADD COLUMN board TEXT NOT NULL DEFAULT 'notice';
ALTER TABLE posts ADD COLUMN display_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE posts ADD COLUMN category TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE posts ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'approved';
ALTER TABLE posts ADD COLUMN author_user_id TEXT;
ALTER TABLE posts ADD COLUMN guest_name TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN guest_email TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN guest_password_salt TEXT;
ALTER TABLE posts ADD COLUMN guest_password_hash TEXT;
ALTER TABLE posts ADD COLUMN source_inquiry_id TEXT;
ALTER TABLE posts ADD COLUMN approved_at INTEGER;
ALTER TABLE posts ADD COLUMN approved_by TEXT;
ALTER TABLE posts ADD COLUMN deleted_at INTEGER;
CREATE INDEX IF NOT EXISTS idx_posts_board_status ON posts(board,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_board_public ON posts(board,approval_status,deleted_at,published_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_inquiry ON posts(source_inquiry_id);

ALTER TABLE post_revisions ADD COLUMN board TEXT NOT NULL DEFAULT 'notice';
ALTER TABLE post_revisions ADD COLUMN display_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE post_revisions ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE post_revisions ADD COLUMN category TEXT NOT NULL DEFAULT '';
ALTER TABLE post_revisions ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'approved';

CREATE TABLE IF NOT EXISTS boards (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  board_type TEXT NOT NULL DEFAULT 'post',
  description TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  admin_menu_posts_enabled INTEGER NOT NULL DEFAULT 1 CHECK(admin_menu_posts_enabled IN (0,1)),
  categories_enabled INTEGER NOT NULL DEFAULT 1 CHECK(categories_enabled IN (0,1)),
  comments_enabled INTEGER NOT NULL DEFAULT 0 CHECK(comments_enabled IN (0,1)),
  attachments_enabled INTEGER NOT NULL DEFAULT 1 CHECK(attachments_enabled IN (0,1)),
  private_enabled INTEGER NOT NULL DEFAULT 0 CHECK(private_enabled IN (0,1)),
  member_only INTEGER NOT NULL DEFAULT 0 CHECK(member_only IN (0,1)),
  search_enabled INTEGER NOT NULL DEFAULT 1 CHECK(search_enabled IN (0,1)),
  write_access TEXT NOT NULL DEFAULT 'admin',
  comment_access TEXT NOT NULL DEFAULT 'disabled',
  approval_policy TEXT NOT NULL DEFAULT 'guest',
  posts_per_page INTEGER NOT NULL DEFAULT 20,
  default_sort TEXT NOT NULL DEFAULT 'updated_desc',
  date_format TEXT NOT NULL DEFAULT 'YYYY.MM.DD',
  editor_type TEXT NOT NULL DEFAULT 'plain',
  max_attachment_bytes INTEGER NOT NULL DEFAULT 10485760,
  captcha_enabled INTEGER NOT NULL DEFAULT 1 CHECK(captcha_enabled IN (0,1)),
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS board_fields (
  id TEXT PRIMARY KEY,
  board_slug TEXT NOT NULL REFERENCES boards(slug) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  field_label TEXT NOT NULL,
  field_type TEXT NOT NULL,
  required INTEGER NOT NULL DEFAULT 0 CHECK(required IN (0,1)),
  options_json TEXT NOT NULL DEFAULT '[]',
  description TEXT NOT NULL DEFAULT '',
  placeholder TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  show_public INTEGER NOT NULL DEFAULT 1 CHECK(show_public IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(board_slug,field_key)
);
CREATE INDEX IF NOT EXISTS idx_board_fields_board_order ON board_fields(board_slug,enabled,sort_order,created_at);

CREATE TABLE IF NOT EXISTS post_field_values (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  field_id TEXT NOT NULL REFERENCES board_fields(id) ON DELETE CASCADE,
  value_text TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(post_id,field_id)
);
CREATE INDEX IF NOT EXISTS idx_post_field_values_field ON post_field_values(field_id,post_id);

CREATE TABLE IF NOT EXISTS post_comments (
  id TEXT PRIMARY KEY,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  guest_name TEXT NOT NULL DEFAULT '',
  password_salt TEXT,
  password_hash TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','spam')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_post_comments_post_status ON post_comments(post_id,status,created_at);
CREATE INDEX IF NOT EXISTS idx_post_comments_status_created ON post_comments(status,created_at DESC);

CREATE TABLE IF NOT EXISTS post_attachments (
  id TEXT PRIMARY KEY,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  uploaded_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_post_attachments_post ON post_attachments(post_id,created_at);

CREATE TABLE IF NOT EXISTS captcha_challenges (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  answer_hash TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK(purpose IN ('post','comment')),
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_captcha_challenges_expiry ON captcha_challenges(expires_at,used_at);

CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY,
  public_code TEXT NOT NULL UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  contact_cipher TEXT NOT NULL,
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  publish_consent INTEGER NOT NULL DEFAULT 0 CHECK(publish_consent IN (0,1)),
  status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','reviewing','replied','closed')),
  internal_note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  idempotency_key TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_inquiries_status_created ON inquiries(status,created_at DESC);

CREATE TABLE IF NOT EXISTS inquiry_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inquiry_id TEXT NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inquiry_replies_inquiry ON inquiry_replies(inquiry_id,created_at,id);

CREATE TABLE IF NOT EXISTS inquiry_status_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inquiry_id TEXT NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
  previous_status TEXT NOT NULL,
  next_status TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inquiry_status_history_inquiry ON inquiry_status_history(inquiry_id,created_at DESC,id DESC);

-- Board rows are intentionally empty. Each site creates only the boards it uses.

INSERT OR IGNORE INTO site_settings(setting_key,setting_value,updated_at)
VALUES('enabled_modules','["dashboard","users","inquiries","posts","media","shop","lms","shop-lms","operations","modules","settings"]',0);

PRAGMA optimize;
