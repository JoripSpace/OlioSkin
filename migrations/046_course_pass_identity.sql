ALTER TABLE product_vod_details ADD COLUMN is_pass INTEGER NOT NULL DEFAULT 0 CHECK(is_pass IN (0,1));

UPDATE product_vod_details SET is_pass=1
WHERE product_id IN (SELECT product_id FROM course_products GROUP BY product_id HAVING COUNT(*)>1);

CREATE TRIGGER course_products_mark_pass AFTER INSERT ON course_products
WHEN (SELECT COUNT(*) FROM course_products WHERE product_id=NEW.product_id)>1
BEGIN
  UPDATE product_vod_details SET is_pass=1 WHERE product_id=NEW.product_id AND is_pass=0;
END;
