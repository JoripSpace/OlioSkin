import test from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { memoryD1 } from './support/sqlite.ts';
import worker from '../src/index.ts';
import { issueAdminSession } from '../src/security.ts';
import { bookingExpiredMessage, confirmManualPayment, createCheckout, requestRefund, transitionOrder } from '../src/modules/shop/service.ts';
import { addDays, kstDate } from '../src/modules/shop/booking/domain.ts';
import { availability, bookingProduct, cancelBookingOrder, createBookingOrder, findBookingOrder } from '../src/modules/shop/booking/service.ts';
import type { AppEnv } from '../src/types.ts';

const ctx = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;
const origin = 'https://cms.example.test';
const productA = 'a'.repeat(32), productB = 'b'.repeat(32), serviceProduct = 'c'.repeat(32);
const customer = { name: '홍길동', phone: '010-2222-3333', email: 'guest@example.test', depositor: '홍입금', memo: '창가 자리 부탁드려요' };
const refundAccount = { bank: '테스트은행', account: '111-222-333', holder: '홍길동' };

function setup() {
  const memory = memoryD1();
  const env = { DB: memory.db, STORAGE: {} as R2Bucket, SESSION_HASH_SALT: 'booking-salt', DATA_ENCRYPTION_KEY: 'booking-key' } as AppEnv['Bindings'];
  memory.sqlite.exec(`
    INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules','["dashboard","users","posts","media","shop","settings","modules","audit"]',1)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
    INSERT INTO shop_payment_provider_configs(provider,display_name,enabled,status,created_at,updated_at) VALUES('manual','무통장',1,'configured',1,1)
      ON CONFLICT(provider) DO UPDATE SET enabled=1,status='configured';
    INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('shop_bank_name','테스트은행',1),('shop_bank_account','123-456',1),('shop_bank_holder','예금주',1),('shop_operating_status','open',1),('shop_bank_deposit_hours','24',1)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
    UPDATE site_settings SET setting_value=json_set(setting_value,'$.consentText','테스트 동의 안내') WHERE setting_key='booking_settings';
    INSERT INTO products(id,sku,slug,name,description,price,stock_quantity,status,catalog_type,created_at,updated_at) VALUES
      ('${productA}','BK-A','class-a','클래스 A','',30000,0,'active','service',1,1),
      ('${productB}','BK-B','class-b','클래스 B','',35000,0,'active','service',1,1),
      ('${serviceProduct}','SV-1','consult','상담 서비스','',50000,10,'active','service',1,1);
    INSERT INTO product_booking_details(product_id,deposit,booking_mode,session_times,capacity,capacity_group,unit_label,min_quantity,max_quantity,weekdays,min_notice_hours,book_ahead_days,updated_at) VALUES
      ('${productA}',10000,'session','["11:00","14:00"]',4,'studio','명',1,4,127,0,60,1),
      ('${productB}',10000,'session','["15:00"]',4,'studio','명',1,4,127,0,60,1);
    INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','x','x',1,'super_admin','active',1);`);
  return { ...memory, env };
}

async function adminClient(env: AppEnv['Bindings']) {
  const app = new Hono<AppEnv>();
  app.get('/', async c => { await issueAdminSession(c, 'admin'); return c.text('ok'); });
  const cookie = (await app.fetch(new Request(origin), env, ctx)).headers.get('Set-Cookie')!.split(';')[0];
  return (path: string, init: RequestInit = {}) => worker.fetch(new Request(origin + path, { ...init, headers: { Origin: origin, Cookie: cookie, ...(init.headers ?? {}) } }), env, ctx);
}

const book = (product: string, date: string, quantity: number, time: string, key: string, env: AppEnv['Bindings']) =>
  createBookingOrder(env, { product, version: 1, date, time, quantity, customer, consent: true }, key);
const visit = (days: number) => addDays(kstDate(Date.now()), days);
const json = (body: object) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });

test('paid booking cancellations close once the rule-based refund (including 0%) is done', async () => {
  const { env, sqlite, close } = setup();
  try {
    const admin = await adminClient(env);
    const closeRequest = async (orderId: string) => {
      const requestId = String(sqlite.prepare('SELECT id FROM return_requests WHERE order_id=?').get(orderId)!.id);
      const step = (status: string) => admin('/admin/shop/returns/' + requestId + '/status', { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams({ status, reason: '' }) });
      return { approve: () => step('approved'), complete: () => step('completed') };
    };

    // 3일 전 취소: 80% 환불
    const partial = await book(productA, visit(3), 2, '11:00', 'booking-key-001001', env);
    const partialId = String(partial.body.orderId);
    await confirmManualPayment(env, partialId, 'admin');
    await cancelBookingOrder(env, (await findBookingOrder(env, partial.body.number, customer.phone))!, refundAccount, '개인 사정');
    assert.equal(sqlite.prepare('SELECT refund_suggested FROM order_item_bookings WHERE order_id=?').get(partialId)!.refund_suggested, 16000);
    const partialRequest = await closeRequest(partialId);
    assert.equal((await partialRequest.approve()).status, 200);
    const blocked = await partialRequest.complete();
    assert.equal(blocked.status, 409, 'the suggested refund must be paid first');
    assert.match(await blocked.text(), /환불 안내 금액/);
    const refund = await requestRefund(env, partialId, 16000, '예약 취소 환불', 'admin');
    assert.equal(refund.status, 201);
    assert.equal((await admin('/api/admin/shop/refunds/' + String(refund.body.id) + '/manual-status', json({ action: 'completed' }))).status, 200);
    assert.equal(sqlite.prepare('SELECT workflow_status FROM orders WHERE id=?').get(partialId)!.workflow_status, 'partially_refunded');
    assert.equal((await partialRequest.complete()).status, 200);
    assert.deepEqual({ ...sqlite.prepare(`SELECT o.workflow_status,r.status FROM orders o JOIN return_requests r ON r.order_id=o.id WHERE o.id=?`).get(partialId) }, { workflow_status: 'cancelled', status: 'completed' });

    // 환불 0% 구간 취소는 환불 없이 마감한다.
    sqlite.prepare(`UPDATE site_settings SET setting_value=json_set(setting_value,'$.refundRules',json('[{"daysBefore":0,"percent":0}]')) WHERE setting_key='booking_settings'`).run();
    const noRefund = await book(productA, visit(3), 1, '14:00', 'booking-key-001002', env);
    const noRefundId = String(noRefund.body.orderId);
    await confirmManualPayment(env, noRefundId, 'admin');
    assert.equal((await cancelBookingOrder(env, (await findBookingOrder(env, noRefund.body.number, customer.phone))!, refundAccount, '')).status, 200);
    assert.equal(sqlite.prepare('SELECT refund_suggested FROM order_item_bookings WHERE order_id=?').get(noRefundId)!.refund_suggested, 0);
    const zero = await closeRequest(noRefundId);
    assert.equal((await zero.approve()).status, 200);
    assert.equal((await zero.complete()).status, 200);
    assert.equal(sqlite.prepare('SELECT workflow_status FROM orders WHERE id=?').get(noRefundId)!.workflow_status, 'cancelled');
  } finally {
    close();
  }
});

test('booking list shows the booker, visit slot and searches by name or phone with the type kept', async () => {
  const { env, close } = setup();
  try {
    const admin = await adminClient(env);
    const date = visit(5);
    const created = await book(productA, date, 1, '11:00', 'booking-key-002001', env);
    const list = await (await admin('/admin/shop/orders?type=booking')).text();
    assert.match(list, /홍길동<span class="order-guest">비회원<\/span>/);
    assert.doesNotMatch(list, /탈퇴 회원/);
    assert.ok(list.includes(`이용 일시 ${date} 11:00`));
    assert.match(list, /export\.csv\?[^"]*type=booking"/, 'export keeps the booking type');
    assert.doesNotMatch(list, /<option value="preparing">/, 'no shipping bulk action');
    assert.doesNotMatch(list, /value="preparing,ready_to_ship"/, 'no shipping status filter');
    for (const query of ['홍길동', '홍입금', '01022223333', '010-2222-3333'])
      assert.ok((await (await admin('/admin/shop/orders?type=booking&q=' + encodeURIComponent(query))).text()).includes(String(created.body.number)), query);
    assert.ok(!(await (await admin('/admin/shop/orders?type=booking&q=' + encodeURIComponent('김철수'))).text()).includes(String(created.body.number)));
    const filtered = await (await admin('/admin/shop/orders?type=booking&group=cancel&q=x')).text();
    assert.match(filtered, /href="\/admin\/shop\/orders\?type=booking&amp;group=cancel&amp;status=cancel_requested&amp;q=x"/, 'group tabs keep the type');
    assert.match(filtered, /href="\/admin\/shop\/orders\?type=booking&amp;group=cancel&amp;q=x"/, 'booking tab preserves current search');
    const csv = await (await admin('/admin/shop/orders/export.csv?type=booking&q=' + encodeURIComponent('홍길동'))).text();
    assert.ok(csv.includes(String(created.body.number)));
  } finally {
    close();
  }
});

test('order detail shows booking contact details, expires overdue deposits and reports errors in the modal', async () => {
  const { env, sqlite, close } = setup();
  try {
    const admin = await adminClient(env);
    const created = await book(productA, visit(6), 1, '11:00', 'booking-key-003001', env);
    const orderId = String(created.body.orderId);
    const detail = await (await admin('/admin/shop/orders/' + orderId)).text();
    for (const text of ['홍입금', 'guest@example.test', '창가 자리 부탁드려요']) assert.ok(detail.includes(text), text);
    assert.ok(detail.includes('입금 확인'));
    assert.doesNotMatch(detail, /수강 권한/, 'bookings are not course orders');
    assert.doesNotMatch(detail, /완료 처리/, 'bookings complete through attendance');

    const attendance = await admin('/admin/shop/bookings/orders/' + orderId + '/attendance', { method: 'POST', body: new URLSearchParams({ attendance: 'attended' }) });
    assert.equal(attendance.headers.get('Location'), `/admin/shop/orders/${orderId}?error=invalid_transition`);
    assert.match(await (await admin(attendance.headers.get('Location')!)).text(), /data-admin-form-error="이 예약은 이용 완료로 바꿀 수 없습니다/);

    sqlite.prepare('UPDATE orders SET reservation_expires_at=? WHERE id=?').run(Date.now() - 1, orderId);
    const late = await admin('/admin/shop/orders/' + orderId + '/payment-confirm', { method: 'POST' });
    assert.equal(late.status, 303);
    assert.equal(late.headers.get('Location'), `/admin/shop/orders/${orderId}?error=booking_expired`);
    const expired = await (await admin(late.headers.get('Location')!)).text();
    assert.ok(expired.includes(`data-admin-form-error="${bookingExpiredMessage}"`));
    assert.equal(sqlite.prepare('SELECT workflow_status FROM orders WHERE id=?').get(orderId)!.workflow_status, 'cancelled', 'viewing the order expires it');
    assert.doesNotMatch(expired, /payment-confirm/, 'expired bookings hide the deposit button');
  } finally {
    close();
  }
});

test('public booking is closed unless the manual payment method is usable', async () => {
  const { env, sqlite, close } = setup();
  try {
    const open = async () => ((await (await worker.fetch(new Request(origin + '/api/cms/v1/bookings'), env, ctx)).json()) as { data: { settings: { open: boolean } } }).data.settings.open;
    assert.equal(await open(), true);
    sqlite.prepare("UPDATE site_settings SET setting_value='' WHERE setting_key='shop_bank_holder'").run();
    assert.equal(await open(), false, 'bank holder is required');
    sqlite.prepare("UPDATE site_settings SET setting_value='예금주' WHERE setting_key='shop_bank_holder'").run();
    sqlite.prepare("UPDATE shop_payment_provider_configs SET enabled=0 WHERE provider='manual'").run();
    assert.equal(await open(), false, 'manual payment must be enabled');
  } finally {
    close();
  }
});

test('schedule counts and lists the same holding bookings and shows every slot of a shared group', async () => {
  const { env, sqlite, close } = setup();
  try {
    const admin = await adminClient(env);
    const date = visit(4);
    const first = await book(productA, date, 1, '11:00', 'booking-key-004001', env);
    const second = await book(productB, date, 2, '15:00', 'booking-key-004002', env);
    sqlite.prepare("UPDATE orders SET workflow_status='partially_refunded',status='paid' WHERE id=?").run(String(first.body.orderId));
    const [day] = await availability(env.DB, (await bookingProduct(env.DB, productA))!, date, date);
    assert.equal(day.slots.find(slot => slot.time === '11:00')!.booked, 1, 'partially refunded bookings keep their seat');
    const schedule = await (await admin('/admin/shop/bookings/schedule?date=' + date)).text();
    const links=[...schedule.matchAll(/href="([^"]+slotProduct=[^"]+)">주문 1건 보기/g)];
    assert.equal(links.length,2);
    for (const [index,order] of [first,second].entries()) {
      assert.ok(!schedule.includes(String(order.body.number)));
      const page=await (await admin(links[index][1].replaceAll('&amp;','&'))).text();
      assert.ok(page.includes(String(order.body.number)));
    }
    assert.match(schedule, /data-label="회차">15:00</);
  } finally {
    close();
  }
});

test('orders without shipping can be completed from the detail page only', async () => {
  const { env, sqlite, close } = setup();
  try {
    const admin = await adminClient(env);
    const checkout = (key: string) => createCheckout(env, null, { items: [{ productId: serviceProduct, quantity: 1 }], paymentProvider: 'manual', customer: { name: '구매자', phone: '01012345678', postalCode: '', address: '', addressDetail: '' } }, key, 'guest-' + key);
    const service = await checkout('service-request-key-0001');
    const serviceId = String(service.body.orderId);
    await confirmManualPayment(env, serviceId, 'admin');
    const detail = await (await admin('/admin/shop/orders/' + serviceId)).text();
    assert.ok(detail.includes('완료 처리'));
    assert.ok(detail.includes('주문 처리'));
    assert.doesNotMatch(detail, /수강 권한/);
    const bulk = await admin('/api/admin/shop/orders/bulk', json({ ids: [serviceId], action: 'completed' }));
    assert.equal((await bulk.json() as { updated: number }).updated, 0, 'bulk 배송 완료 keeps its shipping meaning');
    const completed = await admin('/api/admin/shop/orders/' + serviceId + '/transition', json({ status: 'completed' }));
    assert.equal(completed.status, 200);
    assert.equal(sqlite.prepare('SELECT workflow_status FROM orders WHERE id=?').get(serviceId)!.workflow_status, 'completed');

    const shipped = await checkout('service-request-key-0002');
    const shippedId = String(shipped.body.orderId);
    await confirmManualPayment(env, shippedId, 'admin');
    sqlite.prepare('UPDATE order_items SET requires_shipping=1 WHERE order_id=?').run(shippedId);
    assert.equal((await transitionOrder(env.DB, shippedId, 'completed', 'admin', undefined, { completeUnshipped: true })).status, 409, 'shipping orders still need the shipping steps');

    sqlite.prepare("UPDATE products SET catalog_type='digital' WHERE id=?").run(serviceProduct);
    const digital = await (await admin('/admin/shop/orders/' + serviceId)).text();
    assert.ok(digital.includes('다운로드 권한'));
    assert.ok(digital.includes('결제 확인 후 지급됩니다.'));
  } finally {
    close();
  }
});
