-- The reviewed JoripCMS runtime uses these tables, but its exported migration
-- snapshot omits them. Install the missing shared runtime tables without changing existing records.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS post_revision_field_values (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  field_id TEXT NOT NULL REFERENCES board_fields(id) ON DELETE CASCADE,
  value_text TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(post_id,revision_number,field_id)
);
CREATE INDEX IF NOT EXISTS idx_post_revision_field_values_revision ON post_revision_field_values(post_id,revision_number);

CREATE TABLE IF NOT EXISTS user_meta_fields (
  id TEXT PRIMARY KEY,
  field_key TEXT NOT NULL UNIQUE,
  field_label TEXT NOT NULL,
  field_type TEXT NOT NULL CHECK(field_type IN ('text','textarea','number','date','select')),
  target_scope TEXT NOT NULL DEFAULT 'member' CHECK(target_scope IN ('member','admin','both')),
  show_on_registration INTEGER NOT NULL DEFAULT 0 CHECK(show_on_registration IN (0,1)),
  required_on_registration INTEGER NOT NULL DEFAULT 0 CHECK(required_on_registration IN (0,1)),
  options_json TEXT NOT NULL DEFAULT '[]',
  description TEXT NOT NULL DEFAULT '',
  placeholder TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  system_field INTEGER NOT NULL DEFAULT 0 CHECK(system_field IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_meta_fields_scope_order ON user_meta_fields(target_scope,enabled,sort_order,id);
CREATE TABLE IF NOT EXISTS user_meta (
  subject_type TEXT NOT NULL CHECK(subject_type IN ('member','admin')),
  subject_id TEXT NOT NULL,
  field_id TEXT NOT NULL REFERENCES user_meta_fields(id) ON DELETE RESTRICT,
  value_text TEXT NOT NULL DEFAULT '',
  value_number REAL,
  value_date TEXT,
  value_json TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(subject_type,subject_id,field_id)
);
CREATE INDEX IF NOT EXISTS idx_user_meta_subject ON user_meta(subject_type,subject_id,field_id);
CREATE INDEX IF NOT EXISTS idx_user_meta_field_text ON user_meta(field_id,value_text);
CREATE INDEX IF NOT EXISTS idx_user_meta_field_number ON user_meta(field_id,value_number);
CREATE INDEX IF NOT EXISTS idx_user_meta_field_date ON user_meta(field_id,value_date);
INSERT OR IGNORE INTO user_meta_fields(id,field_key,field_label,field_type,target_scope,system_field,sort_order,created_at,updated_at) VALUES
  ('system-user-admin-note','admin_note','관리자 메모','textarea','member',1,-2,0,0),
  ('system-user-status-reason','status_reason','상태 변경 사유','textarea','member',1,-1,0,0);
