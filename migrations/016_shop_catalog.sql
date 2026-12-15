PRAGMA foreign_keys = OFF;

ALTER TABLE products ADD COLUMN sku TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_sku_unique
ON products(sku) WHERE sku IS NOT NULL AND sku <> '';

ALTER TABLE orders ADD COLUMN subtotal_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN shipping_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN discount_amount INTEGER NOT NULL DEFAULT 0;
UPDATE orders SET subtotal_amount = total_amount WHERE subtotal_amount = 0;

ALTER TABLE order_items ADD COLUMN product_sku TEXT;

DROP TRIGGER IF EXISTS trg_inventory_reservation_before_insert;
DROP TRIGGER IF EXISTS trg_inventory_reservation_after_insert;
DROP TRIGGER IF EXISTS trg_inventory_reservation_consume;
DROP TRIGGER IF EXISTS trg_inventory_reservation_release;

CREATE TABLE inventory_reservations_next (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  status TEXT NOT NULL CHECK(status IN ('active','consumed','released','expired')),
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(order_id, product_id)
);

INSERT INTO inventory_reservations_next
  (id,order_id,product_id,quantity,status,expires_at,created_at,updated_at)
SELECT id,order_id,product_id,quantity,status,expires_at,created_at,updated_at
FROM inventory_reservations;

DROP TABLE inventory_reservations;
ALTER TABLE inventory_reservations_next RENAME TO inventory_reservations;
CREATE INDEX IF NOT EXISTS idx_inventory_reservations_expiry
ON inventory_reservations(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_inventory_reservations_order
ON inventory_reservations(order_id, status);

INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES
  ('shop_shipping_fee','0',CAST(strftime('%s','now') AS INTEGER) * 1000),
  ('shop_free_shipping_threshold','0',CAST(strftime('%s','now') AS INTEGER) * 1000),
  ('shop_block_insufficient_stock','1',CAST(strftime('%s','now') AS INTEGER) * 1000),
  ('shop_auto_complete_days','7',CAST(strftime('%s','now') AS INTEGER) * 1000),
  ('shop_payment_provider','webhook',CAST(strftime('%s','now') AS INTEGER) * 1000)
ON CONFLICT(setting_key) DO NOTHING;

PRAGMA foreign_keys = ON;
PRAGMA optimize;
