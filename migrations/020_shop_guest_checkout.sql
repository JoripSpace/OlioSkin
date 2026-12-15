PRAGMA foreign_keys = OFF;

CREATE TABLE carts_next_guest (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  guest_token_hash TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK((user_id IS NOT NULL AND guest_token_hash IS NULL) OR (user_id IS NULL AND guest_token_hash IS NOT NULL))
);
INSERT INTO carts_next_guest(id,user_id,guest_token_hash,created_at,updated_at)
SELECT id,user_id,NULL,created_at,updated_at FROM carts;
DROP TABLE carts;
ALTER TABLE carts_next_guest RENAME TO carts;
CREATE UNIQUE INDEX idx_carts_user ON carts(user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX idx_carts_guest ON carts(guest_token_hash) WHERE guest_token_hash IS NOT NULL;

CREATE TABLE guest_order_access (
  order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_guest_order_access_token ON guest_order_access(token_hash,expires_at);

PRAGMA foreign_keys = ON;
PRAGMA optimize;
