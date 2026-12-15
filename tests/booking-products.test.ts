import test from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { memoryD1 } from './support/sqlite.ts';
import worker from '../src/index.ts';
import { decryptJson, issueAdminSession } from '../src/security.ts';
import { confirmManualPayment, createCheckout } from '../src/modules/shop/service.ts';
import { addDays, dayAvailability, kstDate, readBookingDetails, refundPercent, type BookingProduct } from '../src/modules/shop/booking/domain.ts';
import { cancelBookingOrder, createBookingOrder, expireBookingOrders, findBookingOrder, recordAttendance } from '../src/modules/shop/booking/service.ts';
import type { AppEnv } from '../src/types.ts';

const ctx = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;
const origin = 'https://cms.example.test';
const productA = 'a'.repeat(32), productB = 'b'.repeat(32);
const customer = { name: '예약자', phone: '010-1234-5678', email: '', depositor: '', memo: '' };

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
      ('${productA}','BK-A','class-a','클래스 A','<p>설명</p>',30000,0,'active','service',1,1),
      ('${productB}','BK-B','class-b','클래스 B','',35000,0,'active','service',1,1);
    INSERT INTO product_booking_details(product_id,deposit,booking_mode,session_times,capacity,capacity_group,unit_label,min_quantity,max_quantity,weekdays,min_notice_hours,book_ahead_days,updated_at) VALUES
      ('${productA}',10000,'session','["11:00","14:00"]',4,'studio','명',1,4,127,24,60,1),
      ('${productB}',10000,'session','["11:00","14:00"]',4,'studio','명',1,4,127,24,60,1);`);
  return { ...memory, env };
}

const order = (product: string, date: string, quantity: number, time = '11:00') => ({ product, version: 1, date, time, quantity, customer, consent: true });
const visit = (days = 5) => addDays(kstDate(Date.now()), days);

test('booking details validate per product and slots respect closures and notice', () => {
  const base = { booking_mode: 'session', booking_session_times: '11:00, 14:00', booking_capacity: '10', booking_weekday_1: '1' };
  assert.equal(readBookingDetails({ ...base, booking_deposit: '50000' }, 30000), null, 'deposit cannot exceed price');
  assert.equal(readBookingDetails({ ...base, booking_session_times: '' }, 30000), null);
  assert.equal(readBookingDetails({ ...base, booking_weekday_1: '' }, 30000), null, 'at least one weekday');
  const details = readBookingDetails({ ...base, booking_deposit: '10000', booking_unit_label: '팀', booking_weekday_6: 'on' }, 30000)!;
  assert.deepEqual([details.weekdays, details.unit_label, details.session_times, details.extra_fields_json], [0b1000010, '팀', '["11:00","14:00"]', '[]']);
  const withExtra = readBookingDetails({ ...base, booking_extra_fields: JSON.stringify([{ label: '장소', value: '본관 2층' }, { label: '', value: '' }]) }, 30000)!;
  assert.equal(withExtra.extra_fields_json, JSON.stringify([{ label: '장소', value: '본관 2층' }]));
  assert.equal(readBookingDetails({ ...base, booking_extra_fields: JSON.stringify([{ label: '장소', value: '' }]) }, 30000), null, 'incomplete extra field rejected');
  const product = { ...details, id: 'p', slug: 'p', name: 'p', description: '', price: 30000, status: 'active', image_key: null, updated_at: 1, weekdays: 127, min_notice_hours: 0 } as BookingProduct;
  const now = Date.parse('2026-12-01T00:00:00+09:00');
  const closed = dayAvailability(product, '2026-12-05', new Map(), [{ id: 'c', product_id: null, closed_on: '2026-12-05', session_time: '14:00', note: '' }], now);
  assert.deepEqual(closed.slots.map(slot => slot.state), ['open', 'closed']);
  assert.equal(dayAvailability({ ...product, status: 'draft' }, '2026-12-05', new Map(), [], now).state, 'unavailable');
  assert.equal(refundPercent([{ daysBefore: 3, percent: 80 }, { daysBefore: 0, percent: 0 }], '2026-12-05', now), 80);
});

test('booking orders hold shared capacity atomically, take only the deposit and expire unpaid seats', async () => {
  const { env, sqlite, close } = setup();
  try {
    const date = visit();
    const first = await createBookingOrder(env, order(productA, date, 3), 'booking-key-000001');
    assert.equal(first.status, 201);
    assert.equal((await createBookingOrder(env, order(productA, date, 3), 'booking-key-000001')).body.number, first.body.number, 'retries replay');
    const shared = await createBookingOrder(env, order(productB, date, 2), 'booking-key-000002');
    assert.deepEqual([shared.status, shared.body.error, shared.body.remaining], [409, 'capacity_exceeded', 1], 'studio group already holds 3 of 4');
    assert.equal((await createBookingOrder(env, order(productB, date, 2, '14:00'), 'booking-key-000003')).status, 201);
    assert.equal((await createBookingOrder(env, { ...order(productA, date, 1), consent: false }, 'booking-key-000004')).status, 400);

    const row = sqlite.prepare(`SELECT o.id,o.total_amount,o.workflow_status,o.reservation_expires_at,p.amount,p.provider,b.list_amount,b.deposit_amount
      FROM orders o JOIN payments p ON p.order_id=o.id JOIN order_item_bookings b ON b.order_id=o.id WHERE o.order_number=?`).get(String(first.body.number)) as Record<string, number | string>;
    assert.deepEqual([row.total_amount, row.amount, row.provider, row.list_amount, row.deposit_amount, row.workflow_status], [30000, 30000, 'manual', 90000, 30000, 'pending_payment']);
    assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM inventory_reservations').get()!.n, 0, 'bookings do not touch stock');

    // 입금 기한이 지나면 자리를 잡지 않고, 만료 작업이 주문을 취소한다.
    const later = Date.now() + 25 * 3_600_000;
    assert.equal((await createBookingOrder(env, order(productB, date, 2), 'booking-key-000005', later)).status, 201);
    assert.equal(await expireBookingOrders(env.DB, later), 2, 'both earlier unpaid bookings passed their deadline');
    assert.equal(sqlite.prepare('SELECT workflow_status FROM orders WHERE id=?').get(String(row.id))!.workflow_status, 'cancelled');
  } finally {
    close();
  }
});

test('deposit confirmation, attendance and guest cancellation use the shop order flow', async () => {
  const { env, sqlite, close } = setup();
  try {
    const unpaid = await createBookingOrder(env, order(productA, visit(10), 1), 'booking-key-000101');
    const unpaidRow = (await findBookingOrder(env, unpaid.body.number, '01012345678'))!;
    assert.equal(await findBookingOrder(env, unpaid.body.number, '010-9999-9999'), null);
    assert.equal((await cancelBookingOrder(env, unpaidRow, null, '일정 변경')).body.status, 'cancelled');

    const paid = await createBookingOrder(env, order(productA, visit(3), 2), 'booking-key-000102');
    const orderId = String(paid.body.orderId);
    assert.equal((await confirmManualPayment(env, orderId, 'admin')).status, 200);
    assert.equal(sqlite.prepare('SELECT workflow_status FROM orders WHERE id=?').get(orderId)!.workflow_status, 'paid');
    const paidRow = (await findBookingOrder(env, paid.body.number, '01012345678'))!;
    assert.equal((await cancelBookingOrder(env, paidRow, null, '')).body.error, 'refund_account_required');
    const refund = { bank: '테스트은행', account: '111-222-333', holder: '예약자' };
    assert.equal((await cancelBookingOrder(env, paidRow, refund, '개인 사정')).body.status, 'cancel_requested');
    const booking = sqlite.prepare('SELECT refund_cipher,refund_suggested FROM order_item_bookings WHERE order_id=?').get(orderId) as { refund_cipher: string; refund_suggested: number };
    assert.equal(booking.refund_suggested, 16000, '3일 전 80%');
    assert.deepEqual(await decryptJson(booking.refund_cipher, env.DATA_ENCRYPTION_KEY), refund);
    assert.equal(sqlite.prepare("SELECT request_type FROM return_requests WHERE order_id=?").get(orderId)!.request_type, 'cancel');

    const attended = await createBookingOrder(env, order(productB, visit(4), 1, '14:00'), 'booking-key-000103');
    assert.equal((await recordAttendance(env.DB, String(attended.body.orderId), 'attended', 'admin')).status, 409, 'unpaid bookings cannot be completed');
    await confirmManualPayment(env, String(attended.body.orderId), 'admin');
    assert.equal((await recordAttendance(env.DB, String(attended.body.orderId), 'no_show', 'admin')).status, 200);
    assert.deepEqual({ ...sqlite.prepare('SELECT o.workflow_status,b.attendance FROM orders o JOIN order_item_bookings b ON b.order_id=o.id WHERE o.id=?').get(String(attended.body.orderId)) }, { workflow_status: 'completed', attendance: 'no_show' });

    sqlite.prepare('UPDATE product_booking_details SET deposit=0 WHERE product_id=?').run(productB);
    const free = await createBookingOrder(env, order(productB, visit(6), 1), 'booking-key-000104');
    assert.equal(sqlite.prepare('SELECT workflow_status FROM orders WHERE id=?').get(String(free.body.orderId))!.workflow_status, 'paid', 'no deposit confirms immediately');

    const cart = await createCheckout(env, null, { items: [{ productId: productA, quantity: 1 }], paymentProvider: 'manual', customer: { name: '구매자', phone: '01012345678', postalCode: '', address: '', addressDetail: '' } }, 'cart-request-key-0001', 'guest');
    assert.equal(cart.body.error, 'booking_requires_slot');
  } finally {
    close();
  }
});

test('admin manages booking products inside the shop and the public API books them', async () => {
  const { env, sqlite, close } = setup();
  const request = (path: string, init?: RequestInit) => worker.fetch(new Request(origin + path, init), env, ctx);
  try {
    sqlite.exec(`INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','x','x',1,'super_admin','active',1)`);
    const app = new Hono<AppEnv>();
    app.get('/', async c => { await issueAdminSession(c, 'admin'); return c.text('ok'); });
    const cookie = (await app.fetch(new Request(origin), env, ctx)).headers.get('Set-Cookie')!.split(';')[0];
    const admin = (path: string, init: RequestInit = {}) => request(path, { ...init, headers: { Origin: origin, Cookie: cookie, ...(init.headers ?? {}) } });

    assert.doesNotMatch(await (await admin('/admin/shop/products/new?type=booking')).text(), /id="product-slug"/);
    assert.match(await (await admin('/admin/shop/products/new?type=physical')).text(), /id="product-slug"/);
    const legacyCreate = await admin('/admin/shop?type=booking&drawer=add');
    assert.equal(legacyCreate.status, 302);
    assert.equal(legacyCreate.headers.get('Location'), '/admin/shop/products/new?type=booking');

    const form = new FormData();
    for (const [key, value] of Object.entries({
      name: '하루 투어', price: '20000', status: 'active', product_type: 'no_shipping', stock_quantity: '0', requires_shipping: '0', description: '<p>투어</p>',
      booking: '1', booking_deposit: '5000', booking_unit_label: '팀', booking_mode: 'daily', booking_session_times: '', booking_capacity: '3',
      booking_min_quantity: '1', booking_max_quantity: '2', booking_min_notice_hours: '0', booking_book_ahead_days: '30', booking_weekday_0: '1', booking_weekday_6: '1',
      booking_weekday_1: '1', booking_weekday_2: '1', booking_weekday_3: '1', booking_weekday_4: '1', booking_weekday_5: '1',
    })) form.set(key, value);
    const created = await admin('/api/admin/shop/products', { method: 'POST', body: form });
    assert.equal(created.status, 201);
    const tourId = String((await created.json() as { id: string }).id);
    assert.equal(sqlite.prepare('SELECT unit_label FROM product_booking_details WHERE product_id=?').get(tourId)!.unit_label, '팀');
    assert.match(await (await admin('/admin/shop?type=booking')).text(), /하루 투어/);
    assert.doesNotMatch(await (await admin('/admin/shop?type=service')).text(), /하루 투어/, 'booking products leave the service list');
    const edit = await (await admin('/admin/shop/products/' + tourId)).text();
    assert.match(edit, /name="booking_capacity"/);
    assert.match(edit, /type="hidden" name="slug" value="product-[a-f0-9]{12}"/);
    assert.doesNotMatch(edit, /id="product-slug"/);

    const badPatch = await admin('/api/admin/shop/products/' + tourId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: '하루 투어', slug: sqlite.prepare('SELECT slug FROM products WHERE id=?').get(tourId)!.slug, price: '20000', status: 'active', product_type: 'no_shipping', stock_quantity: '0', booking_deposit: '50000', booking_mode: 'daily', booking_capacity: '3', booking_weekday_1: '1' }) });
    assert.equal(badPatch.status, 400, 'booking products keep their booking details');

    const listing = await (await request('/api/cms/v1/bookings')).json() as { data: { products: Array<{ slug: string; version: number; unitLabel: string }>; settings: { open: boolean; bank: { account: string } } } };
    assert.equal(listing.data.settings.open, true);
    assert.equal(listing.data.settings.bank.account, '123-456');
    const tour = listing.data.products.find(item => item.unitLabel === '팀')!;
    assert.equal(tour.slug, 'product-' + tourId.slice(0, 12));
    const date = visit(2);
    const month = await (await request(`/api/cms/v1/bookings/products/${tour.slug}/availability?month=${date.slice(0, 7)}`)).json() as { data: { days: Array<{ date: string; state: string }> } };
    assert.equal(month.data.days.find(day => day.date === date)?.state, 'open');
    const post = (path: string, body: object, headers: Record<string, string> = {}) => request(path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    const booked = await post('/api/cms/v1/bookings', { product: tour.slug, version: tour.version, date, quantity: 2, customer, consent: true }, { 'Idempotency-Key': 'booking-key-000201' });
    assert.equal(booked.status, 201);
    const { number, orderId } = await booked.json() as { number: string; orderId: string };
    const found = await (await post('/api/cms/v1/bookings/lookup', { number, phone: '01012345678' })).json() as { data: { depositAmount: number; balanceAmount: number; unitLabel: string; bank: { account: string } } };
    assert.deepEqual([found.data.depositAmount, found.data.balanceAmount, found.data.unitLabel, found.data.bank.account], [10000, 30000, '팀', '123-456']);

    assert.match(await (await admin('/admin/shop/orders?type=booking')).text(), new RegExp(number));
    const detail = await (await admin('/admin/shop/orders/' + orderId)).text();
    assert.match(detail, new RegExp(date));
    assert.match(detail, /30,000원/, 'balance due on site');
    for (const path of ['/admin/shop/bookings/schedule?date=' + date, '/admin/shop/bookings/closures', '/admin/shop/bookings/settings'])
      assert.equal((await admin(path)).status, 200, path);

    const closure = await admin('/admin/shop/bookings/closures', { method: 'POST', body: new URLSearchParams({ closed_on: visit(3), product_id: tourId, session_time: '', note: '정기 휴무' }) });
    assert.equal(closure.headers.get('Location'), '/admin/shop/bookings/closures?saved=1');
    const settings = await admin('/admin/shop/bookings/settings', { method: 'POST', body: new URLSearchParams([['consentText', '동의'], ['notice', ''], ['refund_days', '3'], ['refund_percent', '100'], ['refund_days', '0'], ['refund_percent', '0']]) });
    assert.equal(settings.headers.get('Location'), '/admin/shop/bookings/settings?saved=1');
    await confirmManualPayment(env, orderId, 'admin');
    const attended = await admin('/admin/shop/bookings/orders/' + orderId + '/attendance', { method: 'POST', body: new URLSearchParams({ attendance: 'attended' }) });
    assert.equal(attended.headers.get('Location'), '/admin/shop/orders/' + orderId);
    assert.equal(sqlite.prepare('SELECT attendance FROM order_item_bookings WHERE order_id=?').get(orderId)!.attendance, 'attended');
  } finally {
    close();
  }
});

test('late deposits cannot revive an expired booking and one phone cannot hold every seat', async () => {
  const { env, sqlite, close } = setup();
  try {
    sqlite.prepare('UPDATE product_booking_details SET capacity=10,max_quantity=10 WHERE product_id IN (?,?)').run(productA, productB);
    const date = visit(7);
    const first = await createBookingOrder(env, order(productA, date, 1), 'booking-key-000301');
    sqlite.prepare('UPDATE orders SET reservation_expires_at=? WHERE id=?').run(Date.now() - 1, String(first.body.orderId));
    const late = await confirmManualPayment(env, String(first.body.orderId), 'admin');
    assert.deepEqual([late.status, late.body.error], [409, 'booking_expired']);
    assert.equal(sqlite.prepare('SELECT workflow_status FROM orders WHERE id=?').get(String(first.body.orderId))!.workflow_status, 'pending_payment');

    for (let index = 2; index <= 4; index += 1)
      assert.equal((await createBookingOrder(env, order(productA, date, 1, '14:00'), `booking-key-00030${index}`)).status, 201);
    const blocked = await createBookingOrder(env, order(productA, date, 1, '14:00'), 'booking-key-000305');
    assert.deepEqual([blocked.status, blocked.body.error], [409, 'too_many_pending']);
    assert.equal((await createBookingOrder(env, { ...order(productA, date, 1, '14:00'), quantity: '1' }, 'booking-key-000306')).body.error, 'invalid_quantity');
  } finally {
    close();
  }
});

test('a rejected booking can be corrected and resent with the same request key', async () => {
  const { env, close } = setup();
  try {
    const date = visit(8);
    assert.equal((await createBookingOrder(env, { ...order(productA, date, 1), consent: false }, 'booking-key-000401')).status, 400);
    assert.equal((await createBookingOrder(env, order(productA, date, 1), 'booking-key-000401')).status, 201);
  } finally {
    close();
  }
});

test('the public booking API returns categories, extra detail fields and the cancellation notice', async () => {
  const { env, sqlite, close } = setup();
  try {
    sqlite.exec(`
      INSERT INTO product_categories(id,name,slug,enabled,sort_order,catalog_type,created_at,updated_at) VALUES
        ('cat-class','원데이 클래스','one-day',1,0,'service',1,1),('cat-unused','미사용','unused',1,1,'service',1,1),('cat-goods','굿즈','goods',1,0,'physical',1,1);
      INSERT INTO product_category_assignments(product_id,category_id,is_primary,created_at) VALUES('${productA}','cat-class',1,1),('${productA}','cat-goods',0,1);
      UPDATE product_booking_details SET extra_fields_json='[{"label":"장소","value":"본관 2층"}]' WHERE product_id='${productA}';
      UPDATE site_settings SET setting_value=json_set(setting_value,'$.cancelNotice','취소는 하루 전까지 가능합니다.') WHERE setting_key='booking_settings';`);
    const listing = await (await worker.fetch(new Request(origin + '/api/cms/v1/bookings'), env, ctx)).json() as { data: {
      products: Array<{ slug: string; categories: Array<{ slug: string }>; extraFields: Array<{ label: string; value: string }> }>;
      categories: Array<{ slug: string }>; settings: { cancelNotice: string };
    } };
    assert.deepEqual(listing.data.categories.map(category => category.slug), ['one-day'], 'only used booking categories are listed');
    const classA = listing.data.products.find(item => item.slug === 'class-a')!;
    const classB = listing.data.products.find(item => item.slug === 'class-b')!;
    assert.deepEqual(classA.categories.map(category => category.slug), ['one-day']);
    assert.deepEqual(classA.extraFields, [{ label: '장소', value: '본관 2층' }]);
    assert.deepEqual([classB.categories, classB.extraFields], [[], []]);
    assert.equal(listing.data.settings.cancelNotice, '취소는 하루 전까지 가능합니다.');
  } finally {
    close();
  }
});
