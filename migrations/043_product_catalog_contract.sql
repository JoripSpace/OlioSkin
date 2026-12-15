-- Contract only after the new worker passes production verification.
DROP TRIGGER products_subtype_insert;
DROP TRIGGER products_subtype_update;
DROP TRIGGER products_legacy_type_update;
DROP TRIGGER course_product_subtype_insert;
DROP TRIGGER vod_shipping_guard;
ALTER TABLE products DROP COLUMN product_type;
ALTER TABLE products DROP COLUMN requires_shipping;
ALTER TABLE products DROP COLUMN shipping_class;
ALTER TABLE products DROP COLUMN weight_grams;
ALTER TABLE products DROP COLUMN length_mm;
ALTER TABLE products DROP COLUMN width_mm;
ALTER TABLE products DROP COLUMN height_mm;
CREATE TRIGGER products_subtype_insert AFTER INSERT ON products BEGIN
INSERT INTO product_physical_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='physical' ON CONFLICT(product_id) DO NOTHING;
INSERT INTO product_vod_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='vod' ON CONFLICT(product_id) DO NOTHING;
INSERT INTO product_digital_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='digital' ON CONFLICT(product_id) DO NOTHING;
INSERT INTO product_service_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='service' ON CONFLICT(product_id) DO NOTHING;
END;
CREATE TRIGGER products_subtype_update AFTER UPDATE OF catalog_type ON products BEGIN
DELETE FROM product_physical_details WHERE product_id=NEW.id AND NEW.catalog_type!='physical';
DELETE FROM product_vod_details WHERE product_id=NEW.id AND NEW.catalog_type!='vod';
DELETE FROM product_digital_details WHERE product_id=NEW.id AND NEW.catalog_type!='digital';
DELETE FROM product_service_details WHERE product_id=NEW.id AND NEW.catalog_type!='service';
INSERT INTO product_physical_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='physical' ON CONFLICT(product_id) DO NOTHING;
INSERT INTO product_vod_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='vod' ON CONFLICT(product_id) DO NOTHING;
INSERT INTO product_digital_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='digital' ON CONFLICT(product_id) DO NOTHING;
INSERT INTO product_service_details(product_id) SELECT NEW.id WHERE NEW.catalog_type='service' ON CONFLICT(product_id) DO NOTHING;
END;
CREATE TRIGGER course_product_subtype_insert AFTER INSERT ON course_products BEGIN UPDATE products SET catalog_type='vod' WHERE id=NEW.product_id; END;
CREATE TRIGGER vod_catalog_type_guard BEFORE UPDATE OF catalog_type ON products WHEN NEW.catalog_type!='vod' AND EXISTS(SELECT 1 FROM course_products WHERE product_id=NEW.id) BEGIN SELECT RAISE(ABORT,'vod_product_type_locked'); END;
