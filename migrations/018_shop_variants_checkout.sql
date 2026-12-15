PRAGMA foreign_keys = OFF;

DROP TRIGGER IF EXISTS trg_inventory_reservation_before_insert;
DROP TRIGGER IF EXISTS trg_inventory_reservation_after_insert;
DROP TRIGGER IF EXISTS trg_inventory_reservation_consume;
DROP TRIGGER IF EXISTS trg_inventory_reservation_release;
DROP TRIGGER IF EXISTS trg_products_stock_not_below_reserved;

CREATE TABLE cart_items_next (
  id TEXT PRIMARY KEY,
  cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  variant_id TEXT REFERENCES product_variants(id),
  quantity INTEGER NOT NULL CHECK(quantity > 0 AND quantity <= 99),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
INSERT INTO cart_items_next(id,cart_id,product_id,variant_id,quantity,created_at,updated_at)
SELECT id,cart_id,product_id,NULL,quantity,created_at,updated_at FROM cart_items;
DROP TABLE cart_items;
ALTER TABLE cart_items_next RENAME TO cart_items;
CREATE INDEX idx_cart_items_cart ON cart_items(cart_id, created_at);
CREATE UNIQUE INDEX idx_cart_items_product_variant ON cart_items(cart_id,product_id,COALESCE(variant_id,''));

CREATE TABLE inventory_reservations_next_v2 (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  variant_id TEXT REFERENCES product_variants(id),
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  status TEXT NOT NULL CHECK(status IN ('active','consumed','released','expired')),
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
INSERT INTO inventory_reservations_next_v2(id,order_id,product_id,variant_id,quantity,status,expires_at,created_at,updated_at)
SELECT id,order_id,product_id,NULL,quantity,status,expires_at,created_at,updated_at FROM inventory_reservations;
DROP TABLE inventory_reservations;
ALTER TABLE inventory_reservations_next_v2 RENAME TO inventory_reservations;
CREATE INDEX idx_inventory_reservations_expiry ON inventory_reservations(status, expires_at);
CREATE INDEX idx_inventory_reservations_order ON inventory_reservations(order_id, status);
CREATE UNIQUE INDEX idx_inventory_reservation_item ON inventory_reservations(order_id,product_id,COALESCE(variant_id,''));

ALTER TABLE order_items ADD COLUMN variant_id TEXT REFERENCES product_variants(id);
ALTER TABLE order_items ADD COLUMN variant_name TEXT;
ALTER TABLE inventory_movements ADD COLUMN variant_id TEXT REFERENCES product_variants(id);

PRAGMA foreign_keys = ON;
PRAGMA optimize;
