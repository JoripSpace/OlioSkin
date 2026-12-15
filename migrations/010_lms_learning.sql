PRAGMA foreign_keys = ON;

ALTER TABLE lessons ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE lessons ADD COLUMN is_required INTEGER NOT NULL DEFAULT 1;
ALTER TABLE courses ADD COLUMN access_type TEXT NOT NULL DEFAULT 'free';

ALTER TABLE enrollments ADD COLUMN source_type TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE enrollments ADD COLUMN source_id TEXT;
ALTER TABLE enrollments ADD COLUMN updated_at INTEGER;

ALTER TABLE lesson_progress ADD COLUMN started_at INTEGER;
ALTER TABLE lesson_progress ADD COLUMN updated_at INTEGER;
ALTER TABLE lesson_progress ADD COLUMN last_position INTEGER;

CREATE TABLE IF NOT EXISTS course_products (
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL UNIQUE REFERENCES products(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(course_id, product_id)
);

CREATE TABLE IF NOT EXISTS enrollment_history (
  id TEXT PRIMARY KEY,
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  previous_status TEXT,
  next_status TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_id TEXT,
  source_event_id TEXT UNIQUE,
  actor_id TEXT,
  reason TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_enrollment_history_enrollment
ON enrollment_history(enrollment_id, created_at);

CREATE INDEX IF NOT EXISTS idx_lesson_progress_lesson
ON lesson_progress(lesson_id, completed_at);

PRAGMA optimize;
