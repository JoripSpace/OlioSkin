import { holdingSql, sharedProductsSql } from './sql.ts';
import { encryptJson, hashOpaqueToken, randomHex } from '../../../security.ts';
import { claimIdempotency, completeIdempotency, releaseIdempotency, validIdempotencyKey } from '../../../lib/idempotency.ts';
import { legacyOrderStatus, type OrderStatus } from '../domain.ts';
import { paymentProvider } from '../payment.ts';
import { readShopSettings } from '../settings.ts';
import { confirmManualPayment, listCheckoutPaymentMethods, orderNumber } from '../service.ts';
import type { AppEnv } from '../../../types.ts';
import {
  addDays, bookingSettingsKey, dayAvailability, isDate, isPhone, isTime, kstDate, monthDays, normalizePhone,
  parseStoredBookingSettings, refundPercent, sessionTimes, slotStartsAt,
  type BookingClosure, type BookingProduct, type BookingSettings, type DayAvailability,
} from './domain.ts';

type Bindings = AppEnv['Bindings'];
type Result = { status: 200 | 201 | 400 | 401 | 404 | 409; body: Record<string, unknown> };
/** 한 연락처가 동시에 잡을 수 있는 입금 대기 예약 수 */
const maxPendingPerPhone = 3;
/** 이용 시작이 가까워도 입금할 시간을 최소 1시간은 준다. */
const minimumDepositWindow = 3_600_000;

const productColumns = `p.id,p.slug,p.name,p.description,p.price,p.compare_at_price,p.status,p.image_key,p.tags_json,p.seo_title,p.seo_description,p.updated_at,
  b.deposit,b.duration_minutes,b.booking_mode,b.session_times,b.capacity,b.capacity_group,b.unit_label,b.min_quantity,b.max_quantity,
  b.weekdays,b.starts_on,b.ends_on,b.min_notice_hours,b.book_ahead_days,b.extra_fields_json`;
const productJoin = `FROM products p JOIN product_booking_details b ON b.product_id=p.id WHERE p.catalog_type='service'`;

export async function loadBookingSettings(db: D1Database) {
  const row = await db.prepare('SELECT setting_value FROM site_settings WHERE setting_key=?').bind(bookingSettingsKey).first<{ setting_value: string }>();
  return parseStoredBookingSettings(row?.setting_value);
}

export async function saveBookingSettings(db: D1Database, settings: BookingSettings) {
  await db.prepare(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,?)
    ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at`)
    .bind(bookingSettingsKey, JSON.stringify(settings), Date.now()).run();
}

export type BookingCategory = { id: string; slug: string; name: string };

export function bookingProductsQuery(db: D1Database, activeOnly: boolean) {
  return db.prepare(`SELECT ${productColumns} ${productJoin}${activeOnly ? " AND p.status='active'" : " AND p.status<>'archived'"}
      ORDER BY p.created_at,p.id LIMIT 200`);
}

export async function listBookingProducts(db: D1Database, activeOnly: boolean) {
  const [rows, orderRow] = await Promise.all([
    bookingProductsQuery(db,activeOnly).all<BookingProduct>(),
    db.prepare("SELECT setting_value FROM site_settings WHERE setting_key='admin_catalog_order'").first<{ setting_value: string }>(),
  ]);
  return sortBookingProducts(rows.results, orderRow?.setting_value);
}

export function sortBookingProducts(products: BookingProduct[], storedOrder?: string) {
  if (!storedOrder) return products;
  try {
    const order = JSON.parse(storedOrder);
    if (!Array.isArray(order) || !order.length) return products;
    const rank = new Map(order.map((key, index) => [String(key), index]));
    return [...products].sort((a, b) => {
      const ra = rank.get('product:' + a.id);
      const rb = rank.get('product:' + b.id);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return 0;
    });
  } catch {
    return products;
  }
}

export async function listBookingCategories(db: D1Database, productIds: readonly string[]) {
  const categories = (await db.prepare(
    `SELECT id,slug,name FROM product_categories WHERE enabled=1 AND catalog_type='service' ORDER BY sort_order,name LIMIT 100`,
  ).all<BookingCategory>()).results;
  const byProduct = new Map<string, BookingCategory[]>();
  if (!productIds.length || !categories.length) return { categories: [] as BookingCategory[], byProduct };
  const placeholders = productIds.map(() => '?').join(',');
  const links = (await db.prepare(
    `SELECT a.product_id,c.id,c.slug,c.name FROM product_category_assignments a
     JOIN product_categories c ON c.id=a.category_id
     WHERE a.product_id IN (${placeholders}) AND c.enabled=1 AND c.catalog_type='service'
     ORDER BY a.is_primary DESC,c.sort_order,c.name`,
  ).bind(...productIds).all<{ product_id: string; id: string; slug: string; name: string }>()).results;
  const usedIds = new Set<string>();
  for (const link of links) {
    usedIds.add(link.id);
    const list = byProduct.get(link.product_id) ?? [];
    list.push({ id: link.id, slug: link.slug, name: link.name });
    byProduct.set(link.product_id, list);
  }
  return { categories: categories.filter(cat => usedIds.has(cat.id)), byProduct };
}

export function bookingProduct(db: D1Database, idOrSlug: string, activeOnly = true) {
  return db.prepare(`SELECT ${productColumns} ${productJoin} AND (p.id=? OR p.slug=?)${activeOnly ? " AND p.status='active'" : ''}`)
    .bind(idOrSlug, idOrSlug).first<BookingProduct>();
}

export async function availability(db: D1Database, product: BookingProduct, from: string, to: string, now = Date.now()): Promise<DayAvailability[]> {
  const [booked, closures] = await Promise.all([
    db.prepare(`SELECT b.visit_date,b.session_time,SUM(b.quantity) booked FROM order_item_bookings b JOIN orders o ON o.id=b.order_id
      WHERE b.product_id IN ${sharedProductsSql('?')} AND b.visit_date BETWEEN ? AND ? AND ${holdingSql} GROUP BY b.visit_date,b.session_time`)
      .bind(product.id, from, to, now).all<{ visit_date: string; session_time: string; booked: number }>(),
    db.prepare(`SELECT id,product_id,closed_on,session_time,note FROM booking_closures WHERE closed_on BETWEEN ? AND ? AND (product_id IS NULL OR product_id=?)`)
      .bind(from, to, product.id).all<BookingClosure>(),
  ]);
  const counts = new Map(booked.results.map(row => [`${row.visit_date} ${row.session_time}`, Number(row.booked)]));
  const days: DayAvailability[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) days.push(dayAvailability(product, date, counts, closures.results, now));
  return days;
}

export function monthAvailability(db: D1Database, product: BookingProduct, month: string, now = Date.now()) {
  const days = monthDays(month);
  return availability(db, product, days[0], days[days.length - 1], now);
}

export type BookingOrderInput = {
  product?: unknown; version?: unknown; date?: unknown; time?: unknown; quantity?: unknown; consent?: unknown; website?: unknown;
  customer?: { name?: unknown; phone?: unknown; email?: unknown; depositor?: unknown; memo?: unknown };
};

/**
 * 예약 주문을 만든다. 무통장 예약금만 주문 금액으로 받고, 정가와 현장 결제 잔금은 order_item_bookings 에 남긴다.
 * 정원 확인은 같은 묶음 안의 capacity_checked 계산으로 하므로 동시에 들어온 예약이 정원을 넘지 않는다.
 */
export async function createBookingOrder(env: Bindings, input: BookingOrderInput, idempotencyKey: string, now = Date.now()): Promise<Result> {
  if (!validIdempotencyKey(idempotencyKey)) return { status: 400, body: { error: 'invalid_idempotency_key' } };
  const customer = input.customer ?? {};
  const text = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max + 1) : '';
  const name = text(customer.name, 80), phone = text(customer.phone, 30), email = text(customer.email, 200);
  const depositor = text(customer.depositor, 80), memo = text(customer.memo, 1000);
  const scope = 'booking:' + await hashOpaqueToken(normalizePhone(phone), env.SESSION_HASH_SALT);
  const hash = await hashOpaqueToken(JSON.stringify([input.product, input.version, input.date, input.time, input.quantity, name, phone, email, depositor, memo, input.consent]), env.SESSION_HASH_SALT);
  const claim = await claimIdempotency(env.DB, scope, idempotencyKey, hash);
  if (claim.kind === 'replay') return { status: claim.status as Result['status'], body: claim.body as Record<string, unknown> };
  if (claim.kind === 'conflict') return { status: 409, body: { error: 'idempotency_conflict' } };
  if (claim.kind === 'in_progress') return { status: 409, body: { error: 'request_in_progress' } };
  let committed = false;
  // 저장 전에 거절한 요청은 키를 풀어 둔다. 예약자가 동의 체크 등을 고쳐 같은 화면에서 다시 보낼 수 있다.
  const finish = async (result: Result) => {
    await releaseIdempotency(env.DB, scope, idempotencyKey);
    return result;
  };
  try {
    const settings = await loadBookingSettings(env.DB);
    if (input.website) return finish({ status: 400, body: { error: 'invalid_input' } });
    if (!settings.consentText || input.consent !== true) return finish({ status: 400, body: { error: 'consent_required' } });
    if (name.length < 2 || name.length > 80 || !isPhone(phone) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || depositor.length > 80 || memo.length > 1000)
      return finish({ status: 400, body: { error: 'invalid_customer' } });
    const product = typeof input.product === 'string' ? await bookingProduct(env.DB, input.product) : null;
    if (!product) return finish({ status: 404, body: { error: 'product_unavailable' } });
    if (input.version !== product.updated_at) return finish({ status: 409, body: { error: 'product_changed' } });
    const date = input.date, time = product.booking_mode === 'daily' ? '' : input.time, quantity = typeof input.quantity === 'number' ? input.quantity : Number.NaN;
    if (!isDate(date) || (product.booking_mode === 'session' && !isTime(time)) || !sessionTimes(product).includes(String(time)))
      return finish({ status: 400, body: { error: 'invalid_slot' } });
    if (!Number.isSafeInteger(quantity) || quantity < product.min_quantity || quantity > product.max_quantity)
      return finish({ status: 400, body: { error: 'invalid_quantity' } });

    const shop = await readShopSettings(env.DB);
    if (shop.operatingStatus !== 'open') return finish({ status: 409, body: { error: 'shop_not_accepting_orders' } });
    if (!(await listCheckoutPaymentMethods(env)).some(method => method.provider === 'manual'))
      return finish({ status: 409, body: { error: 'payment_not_ready' } });
    const config = await env.DB.prepare(`SELECT environment FROM shop_payment_provider_configs WHERE provider='manual'`).first<{ environment: 'test' | 'live' }>();

    const phoneHash = await hashOpaqueToken(normalizePhone(phone), env.SESSION_HASH_SALT);
    const pending = await env.DB.prepare(`SELECT COUNT(*) count FROM order_item_bookings b JOIN orders o ON o.id=b.order_id
      WHERE b.phone_hash=? AND o.workflow_status='pending_payment' AND o.reservation_expires_at>?`).bind(phoneHash, now).first<{ count: number }>();
    if (Number(pending?.count ?? 0) >= maxPendingPerPhone) return finish({ status: 409, body: { error: 'too_many_pending' } });
    const [day] = await availability(env.DB, product, date, date, now);
    const slot = day.slots.find(item => item.time === time);
    if (!slot || slot.state !== 'open') return finish({ status: 409, body: { error: 'slot_unavailable' } });
    if (slot.remaining < quantity) return finish({ status: 409, body: { error: 'capacity_exceeded', remaining: slot.remaining } });

    const deposit = product.deposit * quantity, listAmount = product.price * quantity;
    const startsAt = slotStartsAt(date, String(time));
    const expiresAt = Math.max(Math.min(now + shop.bankDepositHours * 3_600_000, startsAt), now + minimumDepositWindow);
    const orderId = randomHex(16), itemId = randomHex(16), paymentId = randomHex(16), number = orderNumber(now, shop.orderPrefix);
    const environment = config?.environment ?? 'test';
    const intent = await paymentProvider('manual', env, environment).createIntent({ orderId, orderNumber: number, amount: deposit, currency: shop.currency });
    const normalizedPhone = normalizePhone(phone);
    const snapshot = await encryptJson({ name, phone: normalizedPhone, postalCode: '', address: '', addressDetail: '', email, depositor, memo }, env.DATA_ENCRYPTION_KEY);
    try {
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO orders(id,order_number,user_id,status,workflow_status,subtotal_amount,shipping_amount,discount_amount,tax_amount,total_amount,currency,
            customer_snapshot_cipher,reservation_expires_at,created_at,updated_at) VALUES(?,?,NULL,'pending','pending_payment',?,0,0,0,?,?,?,?,?,?)`)
          .bind(orderId, number, deposit, deposit, shop.currency, snapshot, expiresAt, now, now),
        env.DB.prepare(`INSERT INTO order_items(id,order_id,product_id,variant_id,product_sku,product_name,variant_name,unit_price,quantity,product_type,requires_shipping,course_snapshot_recorded)
            SELECT ?,?,p.id,NULL,p.sku,p.name,?,?,?,'no_shipping',0,1 FROM products p WHERE p.id=?`)
          .bind(itemId, orderId, `${date} ${time || '하루'}`, product.deposit, quantity, product.id),
        env.DB.prepare(`INSERT INTO order_item_bookings(order_item_id,order_id,product_id,visit_date,session_time,quantity,unit_label,list_unit_price,deposit_unit_price,
            list_amount,deposit_amount,phone_hash,capacity_checked,created_at)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,(SELECT CASE WHEN me.capacity>=?+COALESCE((SELECT SUM(b.quantity) FROM order_item_bookings b JOIN orders o ON o.id=b.order_id
              WHERE b.product_id IN ${sharedProductsSql('me.product_id')} AND b.visit_date=? AND b.session_time=? AND b.order_id<>? AND ${holdingSql}),0) THEN 1 END
            FROM product_booking_details me WHERE me.product_id=?),?)`)
          .bind(itemId, orderId, product.id, date, time, quantity, product.unit_label, product.price, product.deposit, listAmount, deposit, phoneHash,
            quantity, date, time, orderId, now, product.id, now),
        env.DB.prepare(`INSERT INTO payments(id,order_id,provider,provider_payment_id,status,amount,currency,environment,created_at,updated_at) VALUES(?,?,?,?,'requested',?,?,?,?,?)`)
          .bind(paymentId, orderId, intent.provider, intent.providerPaymentId, deposit, shop.currency, environment, now, now),
        env.DB.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,created_at) VALUES(?,?,NULL,'pending_payment','booking','user',?)`)
          .bind(randomHex(16), orderId, now),
      ]);
    } catch (error) {
      if (/capacity_checked/i.test(String(error) + String((error as { cause?: unknown })?.cause ?? ''))) return finish({ status: 409, body: { error: 'slot_unavailable' } });
      throw error;
    }
    committed = true;
    // 예약금이 없는 상품은 입금 확인 없이 바로 확정한다.
    const confirmed = deposit === 0 ? await confirmManualPayment(env, orderId, 'system').catch(() => null) : null;
    const result: Result = { status: 201, body: { ok: true, orderId, number, amount: deposit, expiresAt: deposit ? expiresAt : null, confirmed: deposit === 0 ? confirmed?.status === 200 : false } };
    // 저장된 주문의 응답 기록이 실패해도 같은 키로 주문이 또 생기지 않도록 키는 남겨 둔다.
    await completeIdempotency(env.DB, scope, idempotencyKey, result.status, result.body).catch(() => undefined);
    return result;
  } catch (error) {
    if (!committed) await releaseIdempotency(env.DB, scope, idempotencyKey);
    throw error;
  }
}

/** 입금 대기 예약 취소. 결제·이력 갱신은 이 호출로 주문이 취소됐을 때만 일어난다. */
function cancelPendingStatements(db: D1Database, orderId: string, reason: string, actor: 'system' | 'user', now: number) {
  const cancelledNow = `EXISTS(SELECT 1 FROM orders WHERE id=? AND workflow_status='cancelled' AND cancelled_at=?)`;
  return [
    db.prepare(`UPDATE orders SET status='cancelled',workflow_status='cancelled',cancelled_at=?,updated_at=? WHERE id=? AND workflow_status='pending_payment'`).bind(now, now, orderId),
    db.prepare(`UPDATE payments SET status='cancelled',updated_at=? WHERE order_id=? AND status='requested' AND ${cancelledNow}`).bind(now, orderId, orderId, now),
    db.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,created_at)
      SELECT ?,?,'pending_payment','cancelled',?,?,? WHERE ${cancelledNow} AND NOT EXISTS(SELECT 1 FROM order_status_history WHERE order_id=? AND next_status='cancelled' AND created_at=?)`)
      .bind(randomHex(16), orderId, reason, actor, now, orderId, now, orderId, now),
  ];
}

/** 재고 예약이 없는 예약 주문은 상점 공통 만료 작업이 찾지 못하므로 따로 만료시킨다. */
export function expiredBookingQuery(db: D1Database, now: number) {
  return db.prepare(`SELECT o.id FROM orders o
    WHERE o.workflow_status='pending_payment' AND o.reservation_expires_at<=?
      AND EXISTS (SELECT 1 FROM order_item_bookings b WHERE b.order_id=o.id)
    ORDER BY o.reservation_expires_at LIMIT 100`).bind(now);
}

export async function expireBookingOrders(db: D1Database, now = Date.now()) {
  const { results } = await expiredBookingQuery(db,now).all<{id:string}>();
  return expireSelectedBookings(db,results,now);
}

export async function expireSelectedBookings(db: D1Database, results: {id:string}[], now:number) {
  for (const { id } of results) {
    await db.batch(cancelPendingStatements(db, id, 'reservation_expired', 'system', now));
  }
  return results.length;
}

export type BookingOrderRow = {
  order_id: string; order_number: string; workflow_status: OrderStatus; total_amount: number; reservation_expires_at: number | null; created_at: number;
  payment_status: string; payment_amount: number; refunded_amount: number; refund_pending_amount: number;
  product_id: string; product_name: string; visit_date: string; session_time: string; quantity: number; unit_label: string;
  list_amount: number; deposit_amount: number; phone_hash: string; attendance: string; refund_suggested: number | null;
};

export const bookingOrderSql = `SELECT o.id order_id,o.order_number,o.workflow_status,o.total_amount,o.reservation_expires_at,o.created_at,
    p.status payment_status,p.amount payment_amount,p.refunded_amount,p.refund_pending_amount,
    b.product_id,i.product_name,b.visit_date,b.session_time,b.quantity,b.unit_label,b.list_amount,b.deposit_amount,b.phone_hash,b.attendance,b.refund_suggested
  FROM orders o JOIN order_item_bookings b ON b.order_id=o.id JOIN order_items i ON i.id=b.order_item_id
  JOIN payments p ON p.id=(SELECT id FROM payments WHERE order_id=o.id ORDER BY created_at DESC LIMIT 1)`;

export async function findBookingOrder(env: Bindings, number: unknown, phone: unknown) {
  if (typeof number !== 'string' || !/^[A-Z0-9-]{6,40}$/.test(number) || typeof phone !== 'string' || normalizePhone(phone).length < 9) return null;
  const row = await env.DB.prepare(`${bookingOrderSql} WHERE o.order_number=?`).bind(number).first<BookingOrderRow>();
  if (!row || row.phone_hash !== await hashOpaqueToken(normalizePhone(phone), env.SESSION_HASH_SALT)) return null;
  return row;
}

const statusLabels: Partial<Record<OrderStatus, string>> = {
  pending_payment: '입금 대기', paid: '예약 확정', payment_review: '입금 확인 중', preparing: '예약 확정', cancel_requested: '취소 요청',
  cancelled: '취소', completed: '이용 완료', refunded: '환불 완료', partially_refunded: '부분 환불',
};

export async function publicBookingOrder(env: Bindings, row: BookingOrderRow, settings: BookingSettings, now = Date.now()) {
  const shop = await readShopSettings(env.DB);
  const paid = row.payment_status === 'paid' && row.deposit_amount > 0;
  const percent = refundPercent(settings.refundRules, row.visit_date, now);
  const status = row.workflow_status === 'completed' && row.attendance === 'no_show' ? 'no_show' : row.workflow_status;
  return {
    number: row.order_number, programTitle: row.product_name, date: row.visit_date, time: row.session_time,
    partySize: row.quantity, unitLabel: row.unit_label, totalAmount: row.list_amount, depositAmount: row.deposit_amount,
    balanceAmount: row.list_amount - row.deposit_amount, status, statusLabel: status === 'no_show' ? '노쇼' : statusLabels[row.workflow_status] ?? row.workflow_status,
    depositDueAt: row.workflow_status === 'pending_payment' ? row.reservation_expires_at : null, createdAt: row.created_at,
    bank: row.workflow_status === 'pending_payment' && row.deposit_amount > 0 ? { name: shop.bankName, account: shop.bankAccount, holder: shop.bankHolder } : null,
    cancellable: ['pending_payment', 'paid', 'preparing'].includes(row.workflow_status) && row.visit_date >= kstDate(now),
    refundRequired: paid,
    refundPreview: paid ? { percent, amount: Math.floor(row.deposit_amount * percent / 100) } : null,
    refundAmount: row.refunded_amount || row.refund_suggested, refundStatus: row.refunded_amount ? 'completed' : row.workflow_status === 'cancel_requested' ? 'pending' : 'none',
  };
}

export type RefundAccount = { bank: string; account: string; holder: string };

/** 예약자 취소: 입금 전이면 바로 취소하고, 입금 후면 환불 계좌를 받아 취소 요청으로 넘긴다. */
export async function cancelBookingOrder(env: Bindings, row: BookingOrderRow, refund: RefundAccount | null, reason: string, now = Date.now()): Promise<Result> {
  const settings = await loadBookingSettings(env.DB), view = await publicBookingOrder(env, row, settings, now);
  if (!view.cancellable) return { status: 409, body: { error: 'not_cancellable' } };
  const detail = (reason.trim() || '예약자 직접 취소').slice(0, 500);
  if (row.workflow_status === 'pending_payment') {
    const [update] = await env.DB.batch(cancelPendingStatements(env.DB, row.order_id, 'customer_cancel', 'user', now));
    return update.meta.changes ? { status: 200, body: { ok: true, status: 'cancelled' } } : { status: 409, body: { error: 'status_changed' } };
  }
  if (view.refundRequired && !refund) return { status: 400, body: { error: 'refund_account_required' } };
  const requestId = randomHex(16), next: OrderStatus = 'cancel_requested';
  const items = await env.DB.prepare('SELECT id,quantity FROM order_items WHERE order_id=?').bind(row.order_id).all<{ id: string; quantity: number }>();
  const [request] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO return_requests(id,order_id,request_type,status,reason_code,reason_detail,return_shipping_fee,requested_by,created_at,updated_at)
        SELECT ?,o.id,'cancel','requested','customer_change',?,0,'booking-customer',?,? FROM orders o WHERE o.id=? AND o.workflow_status=?
        AND NOT EXISTS(SELECT 1 FROM return_requests r WHERE r.order_id=o.id AND r.status NOT IN ('completed','rejected','cancelled'))`)
      .bind(requestId, detail, now, now, row.order_id, row.workflow_status),
    ...items.results.map(item => env.DB.prepare(`INSERT INTO return_request_items(id,return_request_id,order_item_id,quantity,restock) SELECT ?,?,?,?,0 WHERE EXISTS(SELECT 1 FROM return_requests WHERE id=?)`)
      .bind(randomHex(16), requestId, item.id, item.quantity, requestId)),
    env.DB.prepare(`UPDATE order_item_bookings SET refund_cipher=?,refund_suggested=? WHERE order_id=? AND EXISTS(SELECT 1 FROM return_requests WHERE id=?)`)
      .bind(refund ? await encryptJson(refund, env.DATA_ENCRYPTION_KEY) : null, view.refundPreview?.amount ?? 0, row.order_id, requestId),
    env.DB.prepare(`UPDATE orders SET status=?,workflow_status=?,updated_at=? WHERE id=? AND workflow_status=? AND EXISTS(SELECT 1 FROM return_requests WHERE id=?)`)
      .bind(legacyOrderStatus(next), next, now, row.order_id, row.workflow_status, requestId),
    env.DB.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,created_at) SELECT ?,?,?,?,'customer_cancel','user',? WHERE EXISTS(SELECT 1 FROM return_requests WHERE id=?)`)
      .bind(randomHex(16), row.order_id, row.workflow_status, next, now, requestId),
  ]);
  return request.meta.changes ? { status: 200, body: { ok: true, status: next } } : { status: 409, body: { error: 'status_changed' } };
}

/** 이용 완료·노쇼 기록. 결제된 예약만 완료로 넘긴다. */
export async function recordAttendance(db: D1Database, orderId: string, attendance: 'attended' | 'no_show', actorId: string, now = Date.now()): Promise<Result> {
  const current = await db.prepare(`SELECT o.workflow_status FROM orders o WHERE o.id=? AND EXISTS(SELECT 1 FROM order_item_bookings WHERE order_id=o.id)`)
    .bind(orderId).first<{ workflow_status: OrderStatus }>();
  if (!current || !['paid', 'preparing'].includes(current.workflow_status)) return { status: 409, body: { error: 'invalid_transition' } };
  const [update] = await db.batch([
    db.prepare(`UPDATE orders SET status=?,workflow_status='completed',completed_at=?,updated_at=? WHERE id=? AND workflow_status=? AND NOT EXISTS(SELECT 1 FROM payments WHERE order_id=orders.id AND refund_pending_amount>0)`)
      .bind(legacyOrderStatus('completed'), now, now, orderId, current.workflow_status),
    db.prepare(`UPDATE order_item_bookings SET attendance=? WHERE order_id=? AND changes()>0`).bind(attendance, orderId),
    db.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,actor_id,created_at) SELECT ?,?,?,'completed',?,'admin',?,? WHERE changes()>0`)
      .bind(randomHex(16), orderId, current.workflow_status, 'booking_' + attendance, actorId, now),
  ]);
  return update.meta.changes ? { status: 200, body: { ok: true } } : { status: 409, body: { error: 'invalid_transition' } };
}
