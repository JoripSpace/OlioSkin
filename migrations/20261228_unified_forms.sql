-- Preserve all legacy slugs, categories and foreign keys. New forms have no required category.
ALTER TABLE forms ADD COLUMN form_kind TEXT NOT NULL DEFAULT 'generic';
UPDATE forms SET form_kind=kind;
DROP INDEX idx_forms_kind_enabled;
ALTER TABLE forms DROP COLUMN kind;
ALTER TABLE forms RENAME COLUMN form_kind TO kind;
CREATE INDEX idx_forms_kind_enabled ON forms(kind,enabled,event_at,id);
ALTER TABLE forms ADD COLUMN reply_enabled INTEGER NOT NULL DEFAULT 0 CHECK(reply_enabled IN (0,1));
ALTER TABLE forms ADD COLUMN notify_enabled INTEGER NOT NULL DEFAULT 0 CHECK(notify_enabled IN (0,1));

-- Optional lookup credentials belong to a submission, never to a reusable form.
ALTER TABLE form_submissions ADD COLUMN password_salt TEXT;
ALTER TABLE form_submissions ADD COLUMN password_hash TEXT;
CREATE TABLE form_submission_replies (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES form_submissions(id),
  body TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_form_replies_submission ON form_submission_replies(submission_id,created_at,id);
CREATE INDEX idx_form_submissions_recent ON form_submissions(created_at DESC,id DESC);
CREATE INDEX idx_form_submissions_status ON form_submissions(status,created_at DESC,id DESC);
CREATE INDEX idx_inquiries_recent ON inquiries(created_at DESC,id DESC);

-- Read model only. Replies and contact details stay behind their original access checks.
CREATE VIEW form_inbox AS
  SELECT 'form' AS source,s.id AS id,f.id AS form_id,f.title AS title,f.title AS subject,
    s.id AS reference,s.status AS status,s.created_at AS created_at
  FROM form_submissions s JOIN forms f ON f.id=s.form_id
  UNION ALL
  SELECT 'inquiry',i.id,NULL,i.category,i.subject,i.public_code,i.status,i.created_at FROM inquiries i;
