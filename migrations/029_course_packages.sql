-- One product can grant several courses, while the same mapping remains unique.
CREATE TABLE course_products_next (
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(course_id,product_id)
);
INSERT INTO course_products_next(course_id,product_id,created_at)
SELECT course_id,product_id,created_at FROM course_products;
DROP TABLE course_products;
ALTER TABLE course_products_next RENAME TO course_products;
CREATE INDEX idx_course_products_product ON course_products(product_id,course_id);
