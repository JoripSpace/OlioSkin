ALTER TABLE courses ADD COLUMN subject TEXT NOT NULL DEFAULT '';
ALTER TABLE courses ADD COLUMN level TEXT NOT NULL DEFAULT '';
ALTER TABLE courses ADD COLUMN instructor TEXT NOT NULL DEFAULT '';
ALTER TABLE courses ADD COLUMN duration_days INTEGER CHECK(duration_days IS NULL OR duration_days BETWEEN 1 AND 3650);
ALTER TABLE courses ADD COLUMN price_label TEXT NOT NULL DEFAULT '';
ALTER TABLE lessons ADD COLUMN video_url TEXT NOT NULL DEFAULT '';
ALTER TABLE lessons ADD COLUMN duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK(duration_seconds BETWEEN 0 AND 86400);
ALTER TABLE lessons ADD COLUMN is_preview INTEGER NOT NULL DEFAULT 0 CHECK(is_preview IN (0,1));
ALTER TABLE enrollments ADD COLUMN starts_at INTEGER;
ALTER TABLE enrollments ADD COLUMN expires_at INTEGER;
CREATE INDEX idx_enrollments_user_period ON enrollments(user_id,status,expires_at,course_id);
CREATE INDEX idx_courses_public_filter ON courses(status,subject,level,created_at DESC,id);
CREATE TABLE enrollment_period_history (
  id TEXT PRIMARY KEY,
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id),
  starts_at INTEGER,
  expires_at INTEGER,
  actor_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_enrollment_period_history ON enrollment_period_history(enrollment_id,created_at DESC);
