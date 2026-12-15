PRAGMA foreign_keys = OFF;

-- 운영 설정과 PG 연결 정보에는 비밀값을 저장하지 않는다. 비밀값은 JoripSpace Secret으로만 관리한다.
CREATE TABLE IF NOT EXISTS shop_payment_provider_configs (
  provider TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  environment TEXT NOT NULL DEFAULT 'test' CHECK(environment IN ('test','live')),
  status TEXT NOT NULL DEFAULT 'disconnected' CHECK(status IN ('disconnected','configured','verified','error')),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  merchant_id TEXT,
  public_client_key TEXT,
  capabilities_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(capabilities_json)),
  last_tested_at INTEGER,
  last_test_status TEXT CHECK(last_test_status IS NULL OR last_test_status IN ('success','failed')),
  last_error_code TEXT,
  last_webhook_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS shipping_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'KR',
  region_codes_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(region_codes_json)),
  postal_patterns_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(postal_patterns_json)),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS shipping_methods (
  id TEXT PRIMARY KEY,
  zone_id TEXT NOT NULL REFERENCES shipping_zones(id) ON DELETE CASCADE,
  method_type TEXT NOT NULL CHECK(method_type IN ('flat_rate','free_shipping','local_pickup')),
  name TEXT NOT NULL,
  fee_amount INTEGER NOT NULL DEFAULT 0 CHECK(fee_amount >= 0),
  free_over_amount INTEGER CHECK(free_over_amount IS NULL OR free_over_amount >= 0),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipping_methods_zone ON shipping_methods(zone_id, enabled, sort_order);

CREATE TABLE IF NOT EXISTS product_option_groups (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS product_option_values (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES product_option_groups(id) ON DELETE CASCADE,
  value TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(group_id, value)
);

CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku TEXT,
  option_signature TEXT NOT NULL,
  option_values_json TEXT NOT NULL CHECK(json_valid(option_values_json)),
  price_adjustment INTEGER NOT NULL DEFAULT 0,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK(stock_quantity >= 0),
  reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK(reserved_quantity >= 0 AND reserved_quantity <= stock_quantity),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','sold_out','archived')),
  image_key TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(product_id, option_signature)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_product_variants_sku ON product_variants(sku) WHERE sku IS NOT NULL AND sku <> '';

CREATE TABLE IF NOT EXISTS return_requests (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  request_type TEXT NOT NULL CHECK(request_type IN ('cancel','return','exchange')),
  status TEXT NOT NULL CHECK(status IN ('requested','approved','rejected','collecting','received','completed','cancelled')),
  reason_code TEXT NOT NULL,
  reason_detail TEXT NOT NULL DEFAULT '',
  return_shipping_fee INTEGER NOT NULL DEFAULT 0 CHECK(return_shipping_fee >= 0),
  requested_by TEXT NOT NULL,
  reviewed_by TEXT,
  rejection_reason TEXT,
  tracking_carrier TEXT,
  tracking_number TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  completed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_return_requests_order_status ON return_requests(order_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS return_request_items (
  id TEXT PRIMARY KEY,
  return_request_id TEXT NOT NULL REFERENCES return_requests(id) ON DELETE CASCADE,
  order_item_id TEXT NOT NULL REFERENCES order_items(id),
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  restock INTEGER NOT NULL DEFAULT 0 CHECK(restock IN (0,1)),
  UNIQUE(return_request_id, order_item_id)
);

ALTER TABLE products ADD COLUMN product_type TEXT NOT NULL DEFAULT 'physical';
ALTER TABLE products ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 5;
ALTER TABLE products ADD COLUMN allow_backorder INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN taxable INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN tax_class TEXT NOT NULL DEFAULT 'standard';

ALTER TABLE orders ADD COLUMN tax_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN payment_method TEXT;

ALTER TABLE payments ADD COLUMN currency TEXT NOT NULL DEFAULT 'KRW';
ALTER TABLE payments ADD COLUMN environment TEXT NOT NULL DEFAULT 'test';
ALTER TABLE payments ADD COLUMN payment_method TEXT;
ALTER TABLE payments ADD COLUMN receipt_url TEXT;
ALTER TABLE payments ADD COLUMN failure_code TEXT;

CREATE INDEX IF NOT EXISTS idx_payment_events_status_created ON payment_events(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status_created ON payments(status, created_at DESC);

PRAGMA foreign_keys = ON;
PRAGMA optimize;
