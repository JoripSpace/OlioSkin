PRAGMA foreign_keys = ON;

-- P1 확장 지점. 어떤 레코드도 기본 생성하지 않으며 기능 활성화 전에는 동작하지 않는다.
CREATE TABLE IF NOT EXISTS tax_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tax_rates (
  id TEXT PRIMARY KEY,
  tax_class_id TEXT NOT NULL REFERENCES tax_classes(id) ON DELETE CASCADE,
  country_code TEXT NOT NULL DEFAULT 'KR',
  region_code TEXT,
  rate_basis_points INTEGER NOT NULL CHECK(rate_basis_points >= 0 AND rate_basis_points <= 10000),
  prices_include_tax INTEGER NOT NULL DEFAULT 1 CHECK(prices_include_tax IN (0,1)),
  shipping_taxable INTEGER NOT NULL DEFAULT 1 CHECK(shipping_taxable IN (0,1)),
  priority INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tax_rates_lookup ON tax_rates(country_code,region_code,enabled,priority);

CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  discount_type TEXT NOT NULL CHECK(discount_type IN ('fixed','percent','free_shipping')),
  discount_value INTEGER NOT NULL CHECK(discount_value >= 0),
  maximum_discount_amount INTEGER,
  minimum_order_amount INTEGER NOT NULL DEFAULT 0,
  starts_at INTEGER,
  ends_at INTEGER,
  total_usage_limit INTEGER,
  per_user_usage_limit INTEGER,
  combinable INTEGER NOT NULL DEFAULT 0 CHECK(combinable IN (0,1)),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id TEXT PRIMARY KEY,
  coupon_id TEXT NOT NULL REFERENCES coupons(id),
  order_id TEXT NOT NULL REFERENCES orders(id),
  user_id TEXT REFERENCES users(id),
  discount_amount INTEGER NOT NULL CHECK(discount_amount >= 0),
  status TEXT NOT NULL CHECK(status IN ('reserved','applied','released')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(coupon_id, order_id)
);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user ON coupon_redemptions(coupon_id,user_id,status);

CREATE TABLE IF NOT EXISTS point_accounts (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  available_balance INTEGER NOT NULL DEFAULT 0 CHECK(available_balance >= 0),
  pending_balance INTEGER NOT NULL DEFAULT 0 CHECK(pending_balance >= 0),
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS point_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id TEXT REFERENCES orders(id),
  entry_type TEXT NOT NULL CHECK(entry_type IN ('earn_pending','earn_confirmed','use','restore','expire','admin_adjustment')),
  amount INTEGER NOT NULL CHECK(amount <> 0),
  reason TEXT NOT NULL,
  expires_at INTEGER,
  actor_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_point_ledger_user_created ON point_ledger(user_id,created_at DESC);

CREATE TABLE IF NOT EXISTS order_adjustments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  adjustment_type TEXT NOT NULL CHECK(adjustment_type IN ('coupon','points','promotion','shipping_discount','manual')),
  label TEXT NOT NULL,
  amount INTEGER NOT NULL,
  source_id TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json)),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_adjustments_order ON order_adjustments(order_id,created_at);

CREATE TABLE IF NOT EXISTS shop_notification_templates (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN ('email','sms','kakao')),
  name TEXT NOT NULL,
  subject_template TEXT,
  body_template TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(event_type,channel)
);

CREATE TABLE IF NOT EXISTS shop_notification_deliveries (
  id TEXT PRIMARY KEY,
  template_id TEXT REFERENCES shop_notification_templates(id),
  order_id TEXT REFERENCES orders(id),
  recipient_cipher TEXT NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN ('email','sms','kakao')),
  status TEXT NOT NULL CHECK(status IN ('queued','sending','sent','failed','cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error_code TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  sent_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_shop_notification_status ON shop_notification_deliveries(status,created_at);

PRAGMA optimize;
