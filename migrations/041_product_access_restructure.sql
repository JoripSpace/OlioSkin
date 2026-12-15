-- Normalize older project copies which still restricted a product to one course.
CREATE TABLE course_products_041 (
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
 created_at INTEGER NOT NULL,PRIMARY KEY(course_id,product_id)
);
INSERT INTO course_products_041 SELECT course_id,product_id,created_at FROM course_products;
DROP TABLE course_products;
ALTER TABLE course_products_041 RENAME TO course_products;
CREATE INDEX idx_course_products_product ON course_products(product_id,course_id);
-- Product inheritance and independently sourced learning access.
-- Legacy product columns remain compatibility inputs during this release.
ALTER TABLE products ADD COLUMN catalog_type TEXT NOT NULL DEFAULT 'physical' CHECK(catalog_type IN ('physical','vod','digital','service'));
UPDATE products SET catalog_type=CASE WHEN EXISTS(SELECT 1 FROM course_products cp WHERE cp.product_id=products.id) THEN 'vod' WHEN product_type='physical' THEN 'physical' WHEN product_type='digital' THEN 'digital' ELSE 'service' END;
CREATE TABLE product_physical_details (
 product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
 shipping_class TEXT NOT NULL DEFAULT '',weight_grams INTEGER CHECK(weight_grams IS NULL OR weight_grams>=0),
 length_mm INTEGER CHECK(length_mm IS NULL OR length_mm>=0),width_mm INTEGER CHECK(width_mm IS NULL OR width_mm>=0),height_mm INTEGER CHECK(height_mm IS NULL OR height_mm>=0)
);
CREATE TABLE product_vod_details (
 product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
 duration_days INTEGER CHECK(duration_days IS NULL OR duration_days BETWEEN 1 AND 3650)
);
CREATE TABLE product_digital_details (product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE);
CREATE TABLE product_service_details (product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE);
INSERT INTO product_physical_details SELECT id,shipping_class,weight_grams,length_mm,width_mm,height_mm FROM products WHERE catalog_type='physical';
INSERT INTO product_vod_details(product_id) SELECT id FROM products WHERE catalog_type='vod';
INSERT INTO product_digital_details SELECT id FROM products WHERE catalog_type='digital';
INSERT INTO product_service_details SELECT id FROM products WHERE catalog_type='service';
CREATE TRIGGER product_physical_details_insert_type BEFORE INSERT ON product_physical_details WHEN NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND catalog_type='physical') BEGIN SELECT RAISE(ABORT,'product_subtype_mismatch'); END;
CREATE TRIGGER product_physical_details_update_type BEFORE UPDATE OF product_id ON product_physical_details WHEN NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND catalog_type='physical') BEGIN SELECT RAISE(ABORT,'product_subtype_mismatch'); END;
CREATE TRIGGER product_vod_details_insert_type BEFORE INSERT ON product_vod_details WHEN NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND catalog_type='vod') BEGIN SELECT RAISE(ABORT,'product_subtype_mismatch'); END;
CREATE TRIGGER product_vod_details_update_type BEFORE UPDATE OF product_id ON product_vod_details WHEN NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND catalog_type='vod') BEGIN SELECT RAISE(ABORT,'product_subtype_mismatch'); END;
CREATE TRIGGER product_digital_details_insert_type BEFORE INSERT ON product_digital_details WHEN NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND catalog_type='digital') BEGIN SELECT RAISE(ABORT,'product_subtype_mismatch'); END;
CREATE TRIGGER product_digital_details_update_type BEFORE UPDATE OF product_id ON product_digital_details WHEN NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND catalog_type='digital') BEGIN SELECT RAISE(ABORT,'product_subtype_mismatch'); END;
CREATE TRIGGER product_service_details_insert_type BEFORE INSERT ON product_service_details WHEN NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND catalog_type='service') BEGIN SELECT RAISE(ABORT,'product_subtype_mismatch'); END;
CREATE TRIGGER product_service_details_update_type BEFORE UPDATE OF product_id ON product_service_details WHEN NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND catalog_type='service') BEGIN SELECT RAISE(ABORT,'product_subtype_mismatch'); END;
CREATE TRIGGER products_subtype_insert AFTER INSERT ON products BEGIN UPDATE products SET catalog_type=CASE WHEN product_type='physical' THEN 'physical' WHEN product_type='digital' THEN 'digital' ELSE 'service' END WHERE id=NEW.id; END;
CREATE TRIGGER products_subtype_update AFTER UPDATE OF catalog_type,shipping_class,weight_grams,length_mm,width_mm,height_mm ON products BEGIN DELETE FROM product_physical_details WHERE product_id=NEW.id AND NEW.catalog_type!='physical';
INSERT INTO product_physical_details SELECT NEW.id,NEW.shipping_class,NEW.weight_grams,NEW.length_mm,NEW.width_mm,NEW.height_mm WHERE NEW.catalog_type='physical' ON CONFLICT(product_id) DO UPDATE SET shipping_class=excluded.shipping_class,weight_grams=excluded.weight_grams,length_mm=excluded.length_mm,width_mm=excluded.width_mm,height_mm=excluded.height_mm;
DELETE FROM product_vod_details WHERE product_id=NEW.id AND NEW.catalog_type!='vod';
INSERT INTO product_vod_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='vod' ON CONFLICT(product_id) DO NOTHING;
DELETE FROM product_digital_details WHERE product_id=NEW.id AND NEW.catalog_type!='digital';
INSERT INTO product_digital_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='digital' ON CONFLICT(product_id) DO NOTHING;
DELETE FROM product_service_details WHERE product_id=NEW.id AND NEW.catalog_type!='service';
INSERT INTO product_service_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='service' ON CONFLICT(product_id) DO NOTHING;
 END;
CREATE TRIGGER products_legacy_type_update AFTER UPDATE OF product_type ON products BEGIN UPDATE products SET catalog_type=CASE WHEN EXISTS(SELECT 1 FROM course_products cp WHERE cp.product_id=NEW.id) THEN 'vod' WHEN NEW.product_type='physical' THEN 'physical' WHEN NEW.product_type='digital' THEN 'digital' ELSE 'service' END WHERE id=NEW.id; END;
CREATE TRIGGER course_product_subtype_insert AFTER INSERT ON course_products BEGIN UPDATE products SET catalog_type='vod',product_type='digital',requires_shipping=0 WHERE id=NEW.product_id; END;

ALTER TABLE order_items ADD COLUMN course_snapshot_recorded INTEGER NOT NULL DEFAULT 0 CHECK(course_snapshot_recorded IN (0,1));
CREATE TABLE order_item_course_snapshots (
 order_item_id TEXT NOT NULL REFERENCES order_items(id),course_id TEXT NOT NULL REFERENCES courses(id),
 duration_days INTEGER CHECK(duration_days IS NULL OR duration_days BETWEEN 1 AND 3650),
 starts_at INTEGER,expires_at INTEGER,
 provenance TEXT NOT NULL CHECK(provenance IN ('checkout','legacy_recorded','legacy_inferred','admin')),
 PRIMARY KEY(order_item_id,course_id),CHECK(starts_at IS NULL OR expires_at IS NULL OR expires_at>starts_at)
);
-- Preserve only recorded historical purchases; do not invent access for paid orders without a grant history.
INSERT OR IGNORE INTO order_item_course_snapshots(order_item_id,course_id,duration_days,provenance)
 SELECT i.id,e.course_id,c.duration_days,'legacy_recorded' FROM enrollments e JOIN order_items i ON i.id=e.source_id JOIN courses c ON c.id=e.course_id WHERE e.source_type='order';
INSERT OR IGNORE INTO order_item_course_snapshots(order_item_id,course_id,duration_days,provenance)
 SELECT i.id,e.course_id,c.duration_days,'legacy_recorded' FROM enrollment_history h JOIN enrollments e ON e.id=h.enrollment_id JOIN order_items i ON i.id=h.source_id JOIN courses c ON c.id=e.course_id WHERE h.source_type='order';
INSERT OR IGNORE INTO order_item_course_snapshots(order_item_id,course_id,duration_days,provenance)
 SELECT i.id,cp.course_id,c.duration_days,'legacy_inferred' FROM order_items i JOIN orders o ON o.id=i.order_id JOIN course_products cp ON cp.product_id=i.product_id JOIN courses c ON c.id=cp.course_id WHERE o.workflow_status IN ('pending_payment','payment_review');
UPDATE order_items SET course_snapshot_recorded=1;
CREATE TABLE course_access_grants (
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),course_id TEXT NOT NULL REFERENCES courses(id),
 enrollment_id TEXT NOT NULL REFERENCES enrollments(id),
 source_type TEXT NOT NULL CHECK(source_type IN ('order','admin','free','legacy')),source_id TEXT NOT NULL,
 starts_at INTEGER,expires_at INTEGER,status TEXT NOT NULL CHECK(status IN ('active','revoked')),
 created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,
 UNIQUE(user_id,course_id,source_type,source_id),CHECK(starts_at IS NULL OR expires_at IS NULL OR expires_at>starts_at)
);
CREATE INDEX idx_course_access_user_period ON course_access_grants(user_id,course_id,status,starts_at,expires_at);
CREATE INDEX idx_course_access_source ON course_access_grants(source_type,source_id,status);
CREATE TABLE course_access_history (
 id TEXT PRIMARY KEY,grant_id TEXT NOT NULL REFERENCES course_access_grants(id),actor_id TEXT,reason TEXT NOT NULL,
 previous_json TEXT NOT NULL,next_json TEXT NOT NULL,created_at INTEGER NOT NULL
);
CREATE INDEX idx_course_access_history ON course_access_history(grant_id,created_at);
INSERT INTO course_access_grants(id,user_id,course_id,enrollment_id,source_type,source_id,starts_at,expires_at,status,created_at,updated_at)
 SELECT lower(hex(randomblob(16))),user_id,course_id,id,
 CASE WHEN source_type='order' AND EXISTS(SELECT 1 FROM order_items i WHERE i.id=enrollments.source_id) THEN 'order' ELSE 'legacy' END,
 CASE WHEN source_type='order' AND EXISTS(SELECT 1 FROM order_items i WHERE i.id=enrollments.source_id) THEN source_id ELSE id END,
 starts_at,expires_at,CASE WHEN status='cancelled' THEN 'revoked' ELSE 'active' END,enrolled_at,COALESCE(updated_at,enrolled_at) FROM enrollments;
CREATE TRIGGER grant_enrollment_identity BEFORE INSERT ON course_access_grants WHEN NOT EXISTS(SELECT 1 FROM enrollments e WHERE e.id=NEW.enrollment_id AND e.user_id=NEW.user_id AND e.course_id=NEW.course_id) BEGIN SELECT RAISE(ABORT,'grant_enrollment_mismatch'); END;
CREATE TRIGGER grant_identity_immutable BEFORE UPDATE OF user_id,course_id,enrollment_id,source_type,source_id ON course_access_grants BEGIN SELECT RAISE(ABORT,'grant_identity_immutable'); END;
CREATE TABLE admin_order_entries (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),request_id TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,
 entry_type TEXT NOT NULL CHECK(entry_type IN ('external_paid','complimentary')),
 actor_id TEXT NOT NULL,reason TEXT NOT NULL CHECK(length(reason) BETWEEN 2 AND 500),created_at INTEGER NOT NULL
);
CREATE TABLE commerce_migration_notes (key TEXT PRIMARY KEY,details_json TEXT NOT NULL,created_at INTEGER NOT NULL);
INSERT INTO commerce_migration_notes VALUES('041_legacy_access',json_object('preserved_enrollments',(SELECT count(*) FROM enrollments),'paid_items_without_recorded_access',(SELECT count(*) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.workflow_status='paid' AND EXISTS(SELECT 1 FROM course_products cp WHERE cp.product_id=i.product_id) AND NOT EXISTS(SELECT 1 FROM order_item_course_snapshots s WHERE s.order_item_id=i.id))),CAST(strftime('%s','now') AS INTEGER)*1000);
CREATE TRIGGER course_access_summary_insert AFTER INSERT ON course_access_grants BEGIN UPDATE enrollments SET
 status=CASE WHEN EXISTS(SELECT 1 FROM course_access_grants g WHERE g.enrollment_id=NEW.enrollment_id AND g.status='active') THEN CASE WHEN completed_at IS NULL THEN 'active' ELSE 'completed' END ELSE 'cancelled' END,
 starts_at=(SELECT CASE WHEN count(*)=count(starts_at) THEN min(starts_at) ELSE NULL END FROM course_access_grants g WHERE g.enrollment_id=NEW.enrollment_id AND g.status='active'),
 expires_at=(SELECT CASE WHEN count(*)=count(expires_at) THEN max(expires_at) ELSE NULL END FROM course_access_grants g WHERE g.enrollment_id=NEW.enrollment_id AND g.status='active'),
 updated_at=NEW.updated_at WHERE id=NEW.enrollment_id; END;
CREATE TRIGGER course_access_summary_update AFTER UPDATE OF starts_at,expires_at,status ON course_access_grants BEGIN UPDATE enrollments SET
 status=CASE WHEN EXISTS(SELECT 1 FROM course_access_grants g WHERE g.enrollment_id=NEW.enrollment_id AND g.status='active') THEN CASE WHEN completed_at IS NULL THEN 'active' ELSE 'completed' END ELSE 'cancelled' END,
 starts_at=(SELECT CASE WHEN count(*)=count(starts_at) THEN min(starts_at) ELSE NULL END FROM course_access_grants g WHERE g.enrollment_id=NEW.enrollment_id AND g.status='active'),
 expires_at=(SELECT CASE WHEN count(*)=count(expires_at) THEN max(expires_at) ELSE NULL END FROM course_access_grants g WHERE g.enrollment_id=NEW.enrollment_id AND g.status='active'),
 updated_at=NEW.updated_at WHERE id=NEW.enrollment_id; END;
CREATE TRIGGER product_physical_details_required BEFORE DELETE ON product_physical_details WHEN EXISTS(SELECT 1 FROM products WHERE id=OLD.product_id AND catalog_type='physical') BEGIN SELECT RAISE(ABORT,'product_subtype_required'); END;
CREATE TRIGGER product_vod_details_required BEFORE DELETE ON product_vod_details WHEN EXISTS(SELECT 1 FROM products WHERE id=OLD.product_id AND catalog_type='vod') BEGIN SELECT RAISE(ABORT,'product_subtype_required'); END;
CREATE TRIGGER product_digital_details_required BEFORE DELETE ON product_digital_details WHEN EXISTS(SELECT 1 FROM products WHERE id=OLD.product_id AND catalog_type='digital') BEGIN SELECT RAISE(ABORT,'product_subtype_required'); END;
CREATE TRIGGER product_service_details_required BEFORE DELETE ON product_service_details WHEN EXISTS(SELECT 1 FROM products WHERE id=OLD.product_id AND catalog_type='service') BEGIN SELECT RAISE(ABORT,'product_subtype_required'); END;
CREATE TRIGGER order_course_snapshot_immutable BEFORE UPDATE ON order_item_course_snapshots BEGIN SELECT RAISE(ABORT,'order_course_snapshot_immutable'); END;
CREATE TRIGGER vod_shipping_guard BEFORE UPDATE OF requires_shipping,product_type ON products WHEN EXISTS(SELECT 1 FROM course_products cp WHERE cp.product_id=NEW.id) AND (NEW.requires_shipping<>0 OR NEW.product_type='physical') BEGIN SELECT RAISE(ABORT,'vod_requires_digital_type'); END;
