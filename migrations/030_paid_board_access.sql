PRAGMA foreign_keys = ON;

ALTER TABLE boards ADD COLUMN paid_access_enabled INTEGER NOT NULL DEFAULT 0 CHECK(paid_access_enabled IN (0,1));

CREATE TABLE board_product_access (
  board_slug TEXT NOT NULL REFERENCES boards(slug) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  duration_days INTEGER CHECK(duration_days IS NULL OR duration_days BETWEEN 1 AND 3650),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(board_slug,product_id)
);
CREATE INDEX idx_board_product_access_product
  ON board_product_access(product_id,enabled,board_slug);

CREATE TABLE order_item_board_access (
  order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  board_slug TEXT NOT NULL REFERENCES boards(slug),
  duration_days INTEGER CHECK(duration_days IS NULL OR duration_days BETWEEN 1 AND 3650),
  PRIMARY KEY(order_item_id,board_slug)
);
CREATE INDEX idx_order_item_board_access_board
  ON order_item_board_access(board_slug,order_item_id);

CREATE TABLE board_entitlements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  board_slug TEXT NOT NULL REFERENCES boards(slug),
  source_order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','revoked')),
  starts_at INTEGER NOT NULL,
  expires_at INTEGER,
  granted_at INTEGER NOT NULL,
  revoked_at INTEGER,
  updated_at INTEGER NOT NULL,
  UNIQUE(source_order_item_id,board_slug)
);
CREATE INDEX idx_board_entitlements_user_board
  ON board_entitlements(user_id,board_slug,status,starts_at,expires_at);
CREATE INDEX idx_board_entitlements_order_item
  ON board_entitlements(source_order_item_id,status);

-- Preserve the offer terms for unpaid checkouts created before this migration.
INSERT INTO order_item_board_access(order_item_id,board_slug,duration_days)
SELECT oi.id,bpa.board_slug,bpa.duration_days
FROM order_items oi
JOIN orders o ON o.id=oi.order_id AND o.workflow_status='pending_payment'
JOIN board_product_access bpa ON bpa.product_id=oi.product_id AND bpa.enabled=1;
