PRAGMA foreign_keys = ON;

ALTER TABLE users ADD COLUMN admin_note TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN status_reason TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS user_sessions (
  session_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user
  ON user_sessions(user_id, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expiry
  ON user_sessions(expires_at, session_hash);

CREATE TABLE IF NOT EXISTS user_auth_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  purpose TEXT NOT NULL CHECK(purpose IN ('verify_email','reset_password')),
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_auth_tokens_user_purpose
  ON user_auth_tokens(user_id, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_auth_tokens_expiry
  ON user_auth_tokens(expires_at);

CREATE TABLE IF NOT EXISTS user_consents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL,
  consent_version TEXT NOT NULL,
  agreed_at INTEGER NOT NULL,
  withdrawn_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_user_consents_user
  ON user_consents(user_id, agreed_at DESC);

ALTER TABLE posts ADD COLUMN type TEXT NOT NULL DEFAULT 'post'
  CHECK(type IN ('post','notice','page'));
ALTER TABLE posts ADD COLUMN status TEXT NOT NULL DEFAULT 'draft'
  CHECK(status IN ('draft','scheduled','published','archived'));
ALTER TABLE posts ADD COLUMN excerpt TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN published_at INTEGER;
ALTER TABLE posts ADD COLUMN scheduled_at INTEGER;
ALTER TABLE posts ADD COLUMN seo_title TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN seo_description TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN image_key TEXT;
ALTER TABLE posts ADD COLUMN image_alt TEXT NOT NULL DEFAULT '';

UPDATE posts
SET type='notice',
    status=CASE WHEN published=1 THEN 'published' ELSE 'draft' END,
    published_at=CASE WHEN published=1 THEN created_at ELSE NULL END;

CREATE INDEX IF NOT EXISTS idx_posts_status_schedule
  ON posts(status, scheduled_at, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_type_status
  ON posts(type, status, updated_at DESC);

CREATE TABLE IF NOT EXISTS post_revisions (
  id TEXT PRIMARY KEY,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  slug TEXT NOT NULL,
  type TEXT NOT NULL,
  status TEXT NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  body TEXT NOT NULL,
  published_at INTEGER,
  scheduled_at INTEGER,
  seo_title TEXT NOT NULL,
  seo_description TEXT NOT NULL,
  image_key TEXT,
  image_alt TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(post_id, revision_number)
);
CREATE INDEX IF NOT EXISTS idx_post_revisions_post
  ON post_revisions(post_id, revision_number DESC);

CREATE TABLE IF NOT EXISTS terms (
  id TEXT PRIMARY KEY,
  taxonomy TEXT NOT NULL CHECK(taxonomy IN ('category','tag')),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(taxonomy, slug)
);

CREATE TABLE IF NOT EXISTS post_terms (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  term_id TEXT NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  PRIMARY KEY(post_id, term_id)
);
CREATE INDEX IF NOT EXISTS idx_post_terms_term ON post_terms(term_id, post_id);

ALTER TABLE media_assets ADD COLUMN width INTEGER;
ALTER TABLE media_assets ADD COLUMN height INTEGER;
ALTER TABLE media_assets ADD COLUMN sha256 TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_media_assets_sha256_active
  ON media_assets(sha256) WHERE status='active' AND sha256 IS NOT NULL;
ALTER TABLE media_usages ADD COLUMN alt_text TEXT NOT NULL DEFAULT '';

PRAGMA optimize;
