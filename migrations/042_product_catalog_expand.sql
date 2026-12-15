-- Expand first: safe for the deployed worker, before the normalized writer is deployed.
ALTER TABLE product_physical_details ADD COLUMN requires_shipping INTEGER NOT NULL DEFAULT 1 CHECK(requires_shipping IN (0,1));
UPDATE product_physical_details SET requires_shipping=(SELECT requires_shipping FROM products WHERE id=product_id);
CREATE TABLE digital_files (
 id TEXT PRIMARY KEY,storage_key TEXT NOT NULL UNIQUE CHECK(storage_key LIKE 'downloads/%'),
 original_name TEXT NOT NULL,mime_type TEXT NOT NULL,file_size INTEGER NOT NULL CHECK(file_size>0),created_at INTEGER NOT NULL
);
ALTER TABLE product_digital_details ADD COLUMN file_id TEXT REFERENCES digital_files(id);
ALTER TABLE product_digital_details ADD COLUMN duration_days INTEGER CHECK(duration_days IS NULL OR duration_days BETWEEN 1 AND 3650);
CREATE TABLE order_item_digital_snapshots (
 order_item_id TEXT PRIMARY KEY REFERENCES order_items(id),file_id TEXT NOT NULL REFERENCES digital_files(id),
 duration_days INTEGER CHECK(duration_days IS NULL OR duration_days BETWEEN 1 AND 3650)
);
CREATE TRIGGER order_digital_snapshot_immutable BEFORE UPDATE ON order_item_digital_snapshots BEGIN SELECT RAISE(ABORT,'order_digital_snapshot_immutable'); END;
CREATE TABLE digital_access_grants (
 order_item_id TEXT PRIMARY KEY REFERENCES order_items(id),user_id TEXT NOT NULL REFERENCES users(id),file_id TEXT NOT NULL REFERENCES digital_files(id),
 starts_at INTEGER NOT NULL,expires_at INTEGER,status TEXT NOT NULL CHECK(status IN ('active','revoked')),
 CHECK(expires_at IS NULL OR expires_at>starts_at)
);
CREATE INDEX idx_digital_access_user ON digital_access_grants(user_id,status,expires_at);
CREATE TRIGGER digital_grant_identity BEFORE INSERT ON digital_access_grants WHEN NOT EXISTS(
 SELECT 1 FROM order_items i JOIN orders o ON o.id=i.order_id JOIN order_item_digital_snapshots ds ON ds.order_item_id=i.id
 WHERE i.id=NEW.order_item_id AND o.user_id=NEW.user_id AND ds.file_id=NEW.file_id
) BEGIN SELECT RAISE(ABORT,'digital_grant_identity_mismatch'); END;
CREATE TRIGGER digital_grant_identity_immutable BEFORE UPDATE OF order_item_id,user_id,file_id ON digital_access_grants BEGIN SELECT RAISE(ABORT,'digital_grant_identity_immutable'); END;
CREATE VIEW product_catalog AS SELECT p.id,p.sku,p.slug,p.name,p.description,p.price,p.compare_at_price,p.stock_quantity,p.reserved_quantity,p.status,p.image_key,p.created_at,p.updated_at,p.catalog_type,p.low_stock_threshold,p.allow_backorder,p.taxable,p.tax_class,p.seo_title,p.seo_description,p.tags_json,CASE p.catalog_type WHEN 'physical' THEN 'physical' WHEN 'service' THEN 'no_shipping' ELSE 'digital' END product_type,CASE WHEN p.catalog_type='physical' THEN d.requires_shipping ELSE 0 END requires_shipping,COALESCE(d.shipping_class,'') shipping_class,d.weight_grams,d.length_mm,d.width_mm,d.height_mm,dg.file_id digital_file_id,f.original_name digital_file_name,dg.duration_days digital_duration_days FROM products p LEFT JOIN product_physical_details d ON d.product_id=p.id LEFT JOIN product_digital_details dg ON dg.product_id=p.id LEFT JOIN digital_files f ON f.id=dg.file_id;
