PRAGMA foreign_keys=ON;

CREATE TABLE lesson_assessments (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL UNIQUE REFERENCES lessons(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),
  pass_percent INTEGER NOT NULL DEFAULT 70 CHECK(pass_percent BETWEEN 0 AND 100),
  max_attempts INTEGER CHECK(max_attempts IS NULL OR max_attempts BETWEEN 1 AND 50),
  required_to_pass INTEGER NOT NULL DEFAULT 0 CHECK(required_to_pass IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_lesson_assessments_status ON lesson_assessments(status,required_to_pass,lesson_id);

CREATE TABLE lesson_assessment_questions (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES lesson_assessments(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK(question_type IN ('single','multiple')),
  explanation TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL,
  UNIQUE(assessment_id,sort_order)
);
CREATE INDEX idx_lesson_assessment_questions_order ON lesson_assessment_questions(assessment_id,sort_order,id);

CREATE TABLE lesson_assessment_options (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES lesson_assessment_questions(id) ON DELETE CASCADE,
  option_text TEXT NOT NULL,
  is_correct INTEGER NOT NULL DEFAULT 0 CHECK(is_correct IN (0,1)),
  sort_order INTEGER NOT NULL,
  UNIQUE(question_id,sort_order)
);
CREATE INDEX idx_lesson_assessment_options_order ON lesson_assessment_options(question_id,sort_order,id);

CREATE TABLE lesson_assessment_attempts (
  id TEXT PRIMARY KEY,
  assessment_id TEXT REFERENCES lesson_assessments(id) ON DELETE SET NULL,
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
  passed INTEGER NOT NULL CHECK(passed IN (0,1)),
  answers_json TEXT NOT NULL,
  review_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_lesson_assessment_attempts_recent ON lesson_assessment_attempts(assessment_id,enrollment_id,created_at DESC,id DESC);
CREATE INDEX idx_lesson_assessment_attempts_user ON lesson_assessment_attempts(user_id,created_at DESC);
