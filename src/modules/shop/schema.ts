const SHOP_TRIGGER_NAMES = [
  'trg_inventory_reservation_before_insert_v2',
  'trg_inventory_reservation_after_insert_v2',
  'trg_inventory_reservation_consume_v2',
  'trg_inventory_reservation_release_v2',
  'trg_products_stock_not_below_reserved_v2',
  'trg_variants_stock_not_below_reserved_v2',
  'trg_refund_before_insert',
  'trg_refund_after_insert',
  'trg_refund_complete',
  'trg_refund_release',
] as const;

const SHOP_TRIGGER_SQL = [
  `CREATE TRIGGER IF NOT EXISTS trg_inventory_reservation_before_insert_v2
   BEFORE INSERT ON inventory_reservations WHEN NEW.status = 'active'
   BEGIN
     SELECT CASE WHEN NOT EXISTS (
       SELECT 1 FROM products WHERE id = NEW.product_id AND status = 'active'
         AND stock_quantity - reserved_quantity >= NEW.quantity
     ) THEN RAISE(ABORT, 'insufficient_stock') END;
     SELECT CASE WHEN NEW.variant_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM product_variants WHERE id = NEW.variant_id AND product_id = NEW.product_id
         AND status = 'active' AND stock_quantity - reserved_quantity >= NEW.quantity
     ) THEN RAISE(ABORT, 'insufficient_variant_stock') END;
   END`,
  `CREATE TRIGGER IF NOT EXISTS trg_inventory_reservation_after_insert_v2
   AFTER INSERT ON inventory_reservations WHEN NEW.status = 'active'
   BEGIN
     UPDATE products SET reserved_quantity = reserved_quantity + NEW.quantity
     WHERE id = NEW.product_id;
     UPDATE product_variants SET reserved_quantity = reserved_quantity + NEW.quantity, updated_at = NEW.updated_at
     WHERE id = NEW.variant_id;
   END`,
  `CREATE TRIGGER IF NOT EXISTS trg_inventory_reservation_consume_v2
   AFTER UPDATE OF status ON inventory_reservations
   WHEN OLD.status = 'active' AND NEW.status = 'consumed'
   BEGIN
     UPDATE products
     SET reserved_quantity = reserved_quantity - NEW.quantity,
         stock_quantity = stock_quantity - NEW.quantity,
         updated_at = NEW.updated_at
     WHERE id = NEW.product_id;
     UPDATE product_variants
     SET reserved_quantity = reserved_quantity - NEW.quantity,
         stock_quantity = stock_quantity - NEW.quantity,
         updated_at = NEW.updated_at
     WHERE id = NEW.variant_id;
   END`,
  `CREATE TRIGGER IF NOT EXISTS trg_inventory_reservation_release_v2
   AFTER UPDATE OF status ON inventory_reservations
   WHEN OLD.status = 'active' AND NEW.status IN ('released','expired')
   BEGIN
     UPDATE products
     SET reserved_quantity = reserved_quantity - NEW.quantity,
         updated_at = NEW.updated_at
     WHERE id = NEW.product_id;
     UPDATE product_variants
     SET reserved_quantity = reserved_quantity - NEW.quantity,
         updated_at = NEW.updated_at
     WHERE id = NEW.variant_id;
   END`,
  `CREATE TRIGGER IF NOT EXISTS trg_products_stock_not_below_reserved_v2
   BEFORE UPDATE OF stock_quantity ON products
   WHEN NEW.stock_quantity < NEW.reserved_quantity
   BEGIN
     SELECT RAISE(ABORT, 'stock_below_reserved');
   END`,
  `CREATE TRIGGER IF NOT EXISTS trg_variants_stock_not_below_reserved_v2
   BEFORE UPDATE OF stock_quantity ON product_variants
   WHEN NEW.stock_quantity < NEW.reserved_quantity
   BEGIN
     SELECT RAISE(ABORT, 'variant_stock_below_reserved');
   END`,
  `CREATE TRIGGER IF NOT EXISTS trg_refund_before_insert
   BEFORE INSERT ON refunds WHEN NEW.status = 'requested'
   BEGIN
     SELECT CASE WHEN NOT EXISTS (
       SELECT 1 FROM payments WHERE id = NEW.payment_id AND status = 'paid'
         AND amount - refunded_amount - refund_pending_amount >= NEW.amount
     ) THEN RAISE(ABORT, 'refund_exceeds_paid_amount') END;
   END`,
  `CREATE TRIGGER IF NOT EXISTS trg_refund_after_insert
   AFTER INSERT ON refunds WHEN NEW.status = 'requested'
   BEGIN
     UPDATE payments
     SET refund_pending_amount = refund_pending_amount + NEW.amount,
         updated_at = NEW.updated_at
     WHERE id = NEW.payment_id;
   END`,
  `CREATE TRIGGER IF NOT EXISTS trg_refund_complete
   AFTER UPDATE OF status ON refunds
   WHEN OLD.status = 'requested' AND NEW.status = 'completed'
   BEGIN
     UPDATE payments
     SET refund_pending_amount = refund_pending_amount - NEW.amount,
         refunded_amount = refunded_amount + NEW.amount,
         status = CASE WHEN refunded_amount + NEW.amount = amount THEN 'refunded' ELSE status END,
         updated_at = NEW.updated_at
     WHERE id = NEW.payment_id;
   END`,
  `CREATE TRIGGER IF NOT EXISTS trg_refund_release
   AFTER UPDATE OF status ON refunds
   WHEN OLD.status = 'requested' AND NEW.status IN ('failed','cancelled')
   BEGIN
     UPDATE payments
     SET refund_pending_amount = refund_pending_amount - NEW.amount,
         updated_at = NEW.updated_at
     WHERE id = NEW.payment_id;
   END`,
] as const;

let schemaReady: Promise<void> | undefined;

// JoripSpace's migration endpoint currently splits trigger bodies at inner semicolons.
// This fixed, idempotent fallback installs only the invariant triggers declared above.
export function ensureShopDatabaseInvariants(db: D1Database) {
  schemaReady ??= (async () => {
    const placeholders = SHOP_TRIGGER_NAMES.map(() => '?').join(',');
    const row = await db
      .prepare(`SELECT COUNT(*) count FROM sqlite_schema WHERE type='trigger' AND name IN (${placeholders})`)
      .bind(...SHOP_TRIGGER_NAMES)
      .first<{ count: number }>();
    if (Number(row?.count ?? 0) === SHOP_TRIGGER_NAMES.length) return;
    for (const sql of SHOP_TRIGGER_SQL) await db.prepare(sql).run();
  })().catch((error) => {
    schemaReady = undefined;
    throw error;
  });
  return schemaReady;
}
