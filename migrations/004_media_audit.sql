PRAGMA foreign_keys = ON;

CREATE TABLE media_assets (
  id TEXT PRIMARY KEY,
  storage_key TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK(file_size > 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','deleted')),
  uploaded_by TEXT NOT NULL DEFAULT 'admin',
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX idx_media_assets_status_created ON media_assets(status,created_at DESC);

CREATE TABLE media_usages (
  media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  owner_type TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  field_name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(media_id,owner_type,owner_id,field_name)
);
CREATE INDEX idx_media_usages_owner ON media_usages(owner_type,owner_id);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_target ON audit_logs(target_type,target_id,created_at DESC);
