ALTER TABLE orders ADD COLUMN checkout_owner_key TEXT;
ALTER TABLE orders ADD COLUMN checkout_fingerprint TEXT;

CREATE UNIQUE INDEX idx_orders_pending_checkout_fingerprint
ON orders(checkout_owner_key,checkout_fingerprint)
WHERE workflow_status='pending_payment'
  AND checkout_owner_key IS NOT NULL
  AND checkout_fingerprint IS NOT NULL;

PRAGMA optimize;
