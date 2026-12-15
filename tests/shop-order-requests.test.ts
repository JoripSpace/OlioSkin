import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import worker from '../src/index.ts';
import { paymentStatusLabel, refundStatusLabels, returnRequestStatusLabels } from '../src/modules/shop/domain.ts';
import { returnsPage } from '../src/modules/shop/operations.ts';
import { transitionOrder } from '../src/modules/shop/service.ts';
import { memoryD1 } from './support/sqlite.ts';

const context = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;

function seedMemberOrder(sqlite: ReturnType<typeof memoryD1>['sqlite']) {
  const now = Date.now();
  const orderId = 'a'.repeat(32);
  const paymentId = 'b'.repeat(32);
  const itemId = 'c'.repeat(32);
  const token = 'd'.repeat(64);
  sqlite.prepare("UPDATE site_settings SET setting_value=? WHERE setting_key='enabled_modules'")
    .run(JSON.stringify(['dashboard', 'users', 'shop', 'settings']));
  sqlite.prepare('INSERT INTO users(id,email,name,created_at,updated_at) VALUES(?,?,?,?,?)')
    .run('member-orders', 'orders@example.test', '주문 회원', now, now);
  sqlite.prepare('INSERT INTO user_sessions(session_hash,user_id,expires_at,last_used_at,created_at) VALUES(?,?,?,?,?)')
    .run(createHmac('sha256', 'order-test-salt').update(token).digest('hex'), 'member-orders', now + 3_600_000, now, now);
  sqlite.prepare(`INSERT INTO orders(id,order_number,user_id,status,workflow_status,subtotal_amount,shipping_amount,discount_amount,total_amount,created_at,updated_at)
    VALUES(?,?,?,'pending','pending_payment',10000,0,0,10000,?,?)`)
    .run(orderId, 'EP-ORDER-001', 'member-orders', now, now);
  sqlite.prepare(`INSERT INTO order_items(id,order_id,product_name,unit_price,quantity)
    VALUES(?,?,?,10000,1)`)
    .run(itemId, orderId, '샘플 온라인 강의');
  sqlite.prepare(`INSERT INTO payments(id,order_id,provider,provider_payment_id,status,amount,created_at,updated_at)
    VALUES(?,?,'manual',?,'requested',10000,?,?)`)
    .run(paymentId, orderId, `bank_${orderId}`, now, now);
  return { orderId, token };
}

test('무통장 주문 내역은 입금 대기로 표시하고 고객 취소 요청을 관리자 큐에 기록한다', async () => {
  const { db, sqlite, close } = memoryD1();
  try {
    const { orderId, token } = seedMemberOrder(sqlite);
    const env = { DB: db, STORAGE: {} as R2Bucket, SESSION_HASH_SALT: 'order-test-salt', DATA_ENCRYPTION_KEY: 'test-key' };
    const headers = { Cookie: `__Host-user_session=${token}` };
    const dashboard = await worker.fetch(new Request('https://example.test/account', { headers }), env, context);
    assert.equal(dashboard.status, 200);
    assert.match(await dashboard.text(), /href="\/account\/orders"/);
    const list = await worker.fetch(new Request('https://example.test/account/orders', { headers }), env, context);
    assert.equal(list.status, 200, await list.clone().text());
    assert.match(await list.text(), /입금 대기/);

    const request = await worker.fetch(new Request(`https://example.test/account/orders/${orderId}/requests`, {
      method: 'POST',
      headers: { ...headers, Origin: 'https://example.test', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ reasonCode: 'customer_change', reasonDetail: '주문을 취소하고 싶습니다.' }),
    }), env, context);
    assert.equal(request.status, 303);
    assert.equal(request.headers.get('Location'), `/account/orders/${orderId}?request=received`);
    assert.equal((sqlite.prepare('SELECT workflow_status FROM orders WHERE id=?').get(orderId) as { workflow_status: string }).workflow_status, 'cancel_requested');
    const savedRequest = sqlite.prepare('SELECT request_type,status,requested_by FROM return_requests WHERE order_id=?').get(orderId) as { request_type: string; status: string; requested_by: string };
    assert.equal(savedRequest.request_type, 'cancel');
    assert.equal(savedRequest.status, 'requested');
    assert.equal(savedRequest.requested_by, 'member-orders');
    assert.equal((sqlite.prepare('SELECT COUNT(*) count FROM return_request_items').get() as { count: number }).count, 1);
    assert.equal((sqlite.prepare('SELECT COUNT(*) count FROM refunds').get() as { count: number }).count, 0);
    assert.equal((sqlite.prepare('SELECT status FROM payments WHERE id=?').get('b'.repeat(32)) as { status: string }).status, 'requested');

    const detail = await worker.fetch(new Request(`https://example.test/account/orders/${orderId}?request=received`, { headers }), env, context);
    const detailHtml = await detail.text();
    assert.equal(detail.status, 200);
    assert.match(detailHtml, /취소·환불 신청/);
    assert.match(detailHtml, /검토 대기/);
    assert.match(detailHtml, /요청을 접수했습니다/);
  } finally {
    close();
  }
});

test('결제 상태와 취소·반품 처리 상태를 고객용 한국어로 표시한다', () => {
  assert.equal(paymentStatusLabel('manual', 'requested'), '입금 대기');
  assert.equal(paymentStatusLabel('nicepay', 'requested'), '결제 대기');
  assert.equal(paymentStatusLabel('toss_payments_v2', 'paid'), '결제 완료');
  assert.equal(paymentStatusLabel('manual', 'paid', 5000), '환불 처리 중');
  assert.equal(returnRequestStatusLabels.requested, '검토 대기');
  assert.equal(returnRequestStatusLabels.completed, '처리 완료');
  assert.equal(refundStatusLabels.requested, '환불 처리 중');
  assert.equal(refundStatusLabels.completed, '환불 완료');
});

test('관리자 요청 큐는 무통장 입금 대기, 요청 상태, 사유를 한국어로 표시한다', () => {
  const page = returnsPage([], [], [{
    id: 'a'.repeat(32), order_id: 'b'.repeat(32), order_number: 'EP-ORDER-002',
    request_type: 'cancel', status: 'requested', reason_code: 'customer_change',
    reason_detail: '취소하고 싶습니다.', return_shipping_fee: 0, item_summary: '강의 × 1',
    provider: 'manual', payment_status: 'requested', refund_pending_amount: 0, created_at: Date.now(),
  }]);
  assert.match(String(page), /입금 대기/);
  assert.match(String(page), /검토 대기/);
  assert.match(String(page), /고객 변심 · 취소하고 싶습니다\./);
});

test('결제된 주문은 취소 요청 없이 관리자 직접 취소할 수 없다', async () => {
  const { db, sqlite, close } = memoryD1();
  try {
    const { orderId } = seedMemberOrder(sqlite);
    sqlite.prepare("UPDATE orders SET status='paid',workflow_status='paid' WHERE id=?").run(orderId);
    sqlite.prepare("UPDATE payments SET status='paid',paid_at=? WHERE order_id=?").run(Date.now(), orderId);
    const result = await transitionOrder(db, orderId, 'cancelled', 'admin');
    assert.equal(result.status, 409);
    assert.equal((result.body as { error: string }).error, 'refund_required');
    assert.equal((sqlite.prepare('SELECT workflow_status FROM orders WHERE id=?').get(orderId) as { workflow_status: string }).workflow_status, 'paid');
    assert.equal((sqlite.prepare('SELECT status FROM payments WHERE order_id=?').get(orderId) as { status: string }).status, 'paid');
  } finally {
    close();
  }
});
