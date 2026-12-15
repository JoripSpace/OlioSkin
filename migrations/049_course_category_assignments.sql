CREATE TABLE IF NOT EXISTS course_category_assignments (
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES product_categories(id) ON DELETE CASCADE,
  PRIMARY KEY (course_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_course_category_assignments_category
  ON course_category_assignments(category_id, course_id);

INSERT OR IGNORE INTO course_category_assignments (course_id, category_id)
SELECT cp.course_id, a.category_id
FROM course_products cp
JOIN product_category_assignments a ON a.product_id = cp.product_id
JOIN product_categories c ON c.id = a.category_id
LEFT JOIN product_vod_details v ON v.product_id = cp.product_id
WHERE COALESCE(v.is_pass, 0) = 0 AND (c.catalog_type IS NULL OR c.catalog_type = 'vod');
