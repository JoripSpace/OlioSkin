PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS maintenance_runs (
  id TEXT PRIMARY KEY,
  trigger_type TEXT NOT NULL CHECK(trigger_type IN ('scheduled','manual')),
  status TEXT NOT NULL CHECK(status IN ('running','completed','failed')),
  metrics_json TEXT NOT NULL DEFAULT '{}',
  error_message TEXT,
  started_at INTEGER NOT NULL,
  completed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_maintenance_runs_started
ON maintenance_runs(started_at DESC);

CREATE INDEX IF NOT EXISTS idx_media_orphan_candidates
ON media_assets(status, created_at);

PRAGMA optimize;
