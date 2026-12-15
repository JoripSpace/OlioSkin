ALTER TABLE product_categories ADD COLUMN catalog_type TEXT
  CHECK (catalog_type IN ('physical','digital','service','vod'));
CREATE INDEX IF NOT EXISTS idx_product_categories_catalog_type
  ON product_categories(catalog_type,enabled,sort_order);
