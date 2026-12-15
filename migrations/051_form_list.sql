DROP INDEX idx_consultations_recent;
CREATE INDEX idx_consultations_recent ON form_submissions(form_id,created_at DESC,id,status);
