PRAGMA foreign_keys = ON;

-- PG 오류 코드는 운영자가 원인을 확인할 수 있도록 비밀값 없이 보관한다.
ALTER TABLE refunds ADD COLUMN provider_error_code TEXT;

CREATE INDEX IF NOT EXISTS idx_provider_configs_enabled
ON shop_payment_provider_configs(enabled, provider);

PRAGMA optimize;
