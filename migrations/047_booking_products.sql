-- 예약 상품: 판매 관리의 서비스 상품에 날짜·회차 예약 정보를 붙인다.
-- 주문·결제·환불은 기존 주문 테이블을 쓰고, 주문 항목마다 이용일·회차·수량을 남긴다.
-- 이미 같은 테이블을 만든 사이트에서도 안전하도록 IF NOT EXISTS 로 작성한다.
CREATE TABLE IF NOT EXISTS product_booking_details (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  deposit INTEGER NOT NULL DEFAULT 0 CHECK(deposit >= 0),
  duration_minutes INTEGER CHECK(duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 1440),
  booking_mode TEXT NOT NULL DEFAULT 'session' CHECK(booking_mode IN ('session','daily')),
  session_times TEXT NOT NULL DEFAULT '[]',
  capacity INTEGER NOT NULL DEFAULT 1 CHECK(capacity BETWEEN 1 AND 10000),
  capacity_group TEXT NOT NULL DEFAULT '',
  unit_label TEXT NOT NULL DEFAULT '명',
  min_quantity INTEGER NOT NULL DEFAULT 1 CHECK(min_quantity BETWEEN 1 AND 10000),
  max_quantity INTEGER NOT NULL DEFAULT 10 CHECK(max_quantity BETWEEN 1 AND 10000),
  weekdays INTEGER NOT NULL DEFAULT 127 CHECK(weekdays BETWEEN 1 AND 127),
  starts_on TEXT,
  ends_on TEXT,
  min_notice_hours INTEGER NOT NULL DEFAULT 24 CHECK(min_notice_hours BETWEEN 0 AND 8760),
  book_ahead_days INTEGER NOT NULL DEFAULT 60 CHECK(book_ahead_days BETWEEN 1 AND 730),
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_product_booking_details_group ON product_booking_details(capacity_group);

CREATE TABLE IF NOT EXISTS booking_closures (
  id TEXT PRIMARY KEY,
  product_id TEXT REFERENCES products(id) ON DELETE CASCADE,
  closed_on TEXT NOT NULL,
  session_time TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_booking_closures_date ON booking_closures(closed_on, product_id);

-- capacity_checked 는 정원 확인 결과다. 정원이 부족하면 NULL 이 되어 주문 생성 묶음 전체가 실패한다.
CREATE TABLE IF NOT EXISTS order_item_bookings (
  order_item_id TEXT PRIMARY KEY REFERENCES order_items(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  visit_date TEXT NOT NULL,
  session_time TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10000),
  unit_label TEXT NOT NULL DEFAULT '명',
  list_unit_price INTEGER NOT NULL,
  deposit_unit_price INTEGER NOT NULL,
  list_amount INTEGER NOT NULL,
  deposit_amount INTEGER NOT NULL,
  phone_hash TEXT NOT NULL,
  refund_cipher TEXT,
  refund_suggested INTEGER,
  attendance TEXT NOT NULL DEFAULT 'pending' CHECK(attendance IN ('pending','attended','no_show')),
  capacity_checked INTEGER NOT NULL CHECK(capacity_checked = 1),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_item_bookings_slot ON order_item_bookings(product_id, visit_date, session_time);
CREATE INDEX IF NOT EXISTS idx_order_item_bookings_order ON order_item_bookings(order_id);
CREATE INDEX IF NOT EXISTS idx_order_item_bookings_visit ON order_item_bookings(visit_date, session_time);
CREATE INDEX IF NOT EXISTS idx_order_item_bookings_phone ON order_item_bookings(phone_hash);

INSERT INTO site_settings (setting_key, setting_value, updated_at)
VALUES (
  'booking_settings',
  json_object(
    'consentText', '',
    'notice', '',
    'refundRules', json('[{"daysBefore":4,"percent":100},{"daysBefore":3,"percent":80},{"daysBefore":2,"percent":70},{"daysBefore":1,"percent":50},{"daysBefore":0,"percent":0}]')
  ),
  CAST(strftime('%s', 'now') AS INTEGER) * 1000
)
ON CONFLICT(setting_key) DO NOTHING;
