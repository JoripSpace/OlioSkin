PRAGMA foreign_keys = ON;

CREATE TABLE order_evidence_requests (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  request_type TEXT NOT NULL CHECK(request_type IN ('cash_receipt','tax_invoice')),
  status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','issued','rejected','cancelled')),
  request_cipher TEXT NOT NULL,
  issued_reference TEXT,
  reviewed_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  issued_at INTEGER,
  UNIQUE(order_id, request_type)
);

CREATE INDEX idx_order_evidence_status
ON order_evidence_requests(status, created_at DESC);

PRAGMA optimize;
