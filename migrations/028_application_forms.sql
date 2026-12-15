CREATE TABLE forms (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL CHECK(kind IN ('consultation','event')),
  fields_json TEXT NOT NULL,
  consent_text TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  opens_at INTEGER,
  closes_at INTEGER,
  event_at INTEGER,
  location TEXT NOT NULL DEFAULT '',
  capacity INTEGER CHECK(capacity IS NULL OR capacity BETWEEN 1 AND 100000),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK(closes_at IS NULL OR opens_at IS NULL OR closes_at>opens_at)
);
CREATE INDEX idx_forms_kind_enabled ON forms(kind,enabled,event_at,id);
CREATE TABLE form_submissions (
  id TEXT PRIMARY KEY,
  form_id TEXT NOT NULL REFERENCES forms(id),
  payload_cipher TEXT NOT NULL,
  schema_json TEXT NOT NULL,
  consent_text TEXT NOT NULL,
  consent_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','reviewing','completed','cancelled')),
  internal_note TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(form_id,idempotency_key)
);
CREATE INDEX idx_form_submissions_queue ON form_submissions(form_id,status,created_at DESC,id);
CREATE TABLE form_submission_history (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES form_submissions(id),
  previous_status TEXT NOT NULL,
  next_status TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_form_submission_history ON form_submission_history(submission_id,created_at DESC);
