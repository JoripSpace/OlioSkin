PRAGMA foreign_keys = ON;

ALTER TABLE products ADD COLUMN compare_at_price INTEGER CHECK(compare_at_price IS NULL OR compare_at_price >= 0);
ALTER TABLE products ADD COLUMN requires_shipping INTEGER NOT NULL DEFAULT 1 CHECK(requires_shipping IN (0,1));
ALTER TABLE products ADD COLUMN shipping_class TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN weight_grams INTEGER CHECK(weight_grams IS NULL OR weight_grams >= 0);
ALTER TABLE products ADD COLUMN length_mm INTEGER CHECK(length_mm IS NULL OR length_mm >= 0);
ALTER TABLE products ADD COLUMN width_mm INTEGER CHECK(width_mm IS NULL OR width_mm >= 0);
ALTER TABLE products ADD COLUMN height_mm INTEGER CHECK(height_mm IS NULL OR height_mm >= 0);
ALTER TABLE products ADD COLUMN seo_title TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN seo_description TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN tags_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(tags_json));

ALTER TABLE order_items ADD COLUMN product_type TEXT NOT NULL DEFAULT 'physical';
ALTER TABLE order_items ADD COLUMN requires_shipping INTEGER NOT NULL DEFAULT 1 CHECK(requires_shipping IN (0,1));

PRAGMA optimize;
