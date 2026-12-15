PRAGMA foreign_keys = ON;

ALTER TABLE products ADD COLUMN reserved_quantity INTEGER NOT NULL DEFAULT 0;

ALTER TABLE orders ADD COLUMN workflow_status TEXT NOT NULL DEFAULT 'pending_payment';
ALTER TABLE orders ADD COLUMN currency TEXT NOT NULL DEFAULT 'KRW';
ALTER TABLE orders ADD COLUMN customer_snapshot_cipher TEXT;
ALTER TABLE orders ADD COLUMN reservation_expires_at INTEGER;
ALTER TABLE orders ADD COLUMN cancelled_at INTEGER;
ALTER TABLE orders ADD COLUMN completed_at INTEGER;

ALTER TABLE payments ADD COLUMN refunded_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE payments ADD COLUMN refund_pending_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE payments ADD COLUMN paid_at INTEGER;
ALTER TABLE payments ADD COLUMN failure_reason TEXT;

CREATE TABLE IF NOT EXISTS carts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cart_items (
  id TEXT PRIMARY KEY,
  cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK(quantity > 0 AND quantity <= 99),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(cart_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON cart_items(cart_id, created_at);

CREATE TABLE IF NOT EXISTS inventory_reservations (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  status TEXT NOT NULL CHECK(status IN ('active','consumed','released','expired')),
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inventory_reservations_expiry
ON inventory_reservations(status, expires_at);

CREATE TRIGGER IF NOT EXISTS trg_inventory_reservation_before_insert
BEFORE INSERT ON inventory_reservations
WHEN NEW.status = 'active'
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM products
    WHERE id = NEW.product_id AND status = 'active'
      AND stock_quantity - reserved_quantity >= NEW.quantity
  ) THEN RAISE(ABORT, 'insufficient_stock') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_inventory_reservation_after_insert
AFTER INSERT ON inventory_reservations
WHEN NEW.status = 'active'
BEGIN
  UPDATE products SET reserved_quantity = reserved_quantity + NEW.quantity
  WHERE id = NEW.product_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_inventory_reservation_consume
AFTER UPDATE OF status ON inventory_reservations
WHEN OLD.status = 'active' AND NEW.status = 'consumed'
BEGIN
  UPDATE products
  SET reserved_quantity = reserved_quantity - NEW.quantity,
      stock_quantity = stock_quantity - NEW.quantity,
      updated_at = NEW.updated_at
  WHERE id = NEW.product_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_inventory_reservation_release
AFTER UPDATE OF status ON inventory_reservations
WHEN OLD.status = 'active' AND NEW.status IN ('released','expired')
BEGIN
  UPDATE products
  SET reserved_quantity = reserved_quantity - NEW.quantity,
      updated_at = NEW.updated_at
  WHERE id = NEW.product_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_products_stock_not_below_reserved
BEFORE UPDATE OF stock_quantity ON products
WHEN NEW.stock_quantity < NEW.reserved_quantity
BEGIN
  SELECT RAISE(ABORT, 'stock_below_reserved');
END;

CREATE TABLE IF NOT EXISTS order_status_history (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  previous_status TEXT,
  next_status TEXT NOT NULL,
  reason TEXT,
  actor_type TEXT NOT NULL CHECK(actor_type IN ('user','admin','payment','system')),
  actor_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_status_history_order
ON order_status_history(order_id, created_at);

CREATE TABLE IF NOT EXISTS payment_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  provider_payment_id TEXT,
  event_type TEXT NOT NULL,
  amount INTEGER,
  payload_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('received','processed','rejected')),
  rejection_reason TEXT,
  created_at INTEGER NOT NULL,
  processed_at INTEGER,
  UNIQUE(provider, provider_event_id)
);
CREATE INDEX IF NOT EXISTS idx_payment_events_payment
ON payment_events(provider, provider_payment_id, created_at);

CREATE TABLE IF NOT EXISTS refunds (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  payment_id TEXT NOT NULL REFERENCES payments(id),
  amount INTEGER NOT NULL CHECK(amount > 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('requested','completed','failed','cancelled')),
  provider_refund_id TEXT,
  requested_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  completed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_refunds_payment_status
ON refunds(payment_id, status, created_at);

CREATE TRIGGER IF NOT EXISTS trg_refund_before_insert
BEFORE INSERT ON refunds
WHEN NEW.status = 'requested'
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM payments
    WHERE id = NEW.payment_id AND status = 'paid'
      AND amount - refunded_amount - refund_pending_amount >= NEW.amount
  ) THEN RAISE(ABORT, 'refund_exceeds_paid_amount') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_refund_after_insert
AFTER INSERT ON refunds
WHEN NEW.status = 'requested'
BEGIN
  UPDATE payments
  SET refund_pending_amount = refund_pending_amount + NEW.amount,
      updated_at = NEW.updated_at
  WHERE id = NEW.payment_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_refund_complete
AFTER UPDATE OF status ON refunds
WHEN OLD.status = 'requested' AND NEW.status = 'completed'
BEGIN
  UPDATE payments
  SET refund_pending_amount = refund_pending_amount - NEW.amount,
      refunded_amount = refunded_amount + NEW.amount,
      status = CASE WHEN refunded_amount + NEW.amount = amount THEN 'refunded' ELSE status END,
      updated_at = NEW.updated_at
  WHERE id = NEW.payment_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_refund_release
AFTER UPDATE OF status ON refunds
WHEN OLD.status = 'requested' AND NEW.status IN ('failed','cancelled')
BEGIN
  UPDATE payments
  SET refund_pending_amount = refund_pending_amount - NEW.amount,
      updated_at = NEW.updated_at
  WHERE id = NEW.payment_id;
END;

CREATE TABLE IF NOT EXISTS shipments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
  carrier TEXT,
  tracking_number TEXT,
  status TEXT NOT NULL CHECK(status IN ('preparing','shipped','delivered','returned')),
  shipped_at INTEGER,
  delivered_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_workflow_created ON orders(workflow_status, created_at DESC);

PRAGMA optimize;
