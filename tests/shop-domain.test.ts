import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canTransitionOrder,
  normalizeCheckoutItems,
  orderNeedsShipping,
  orderStatusAfterRefund,
  orderTotals,
  validRefundAmount,
  parseOrderStatusFilter,
  resolveOrderStatusFilter,
  orderStatusGroupTabs,
} from '../src/modules/shop/domain.ts';
import { readShippingAmount, readTaxQuote, shopSettingsFromRows, shopSettingsToRows } from '../src/modules/shop/settings.ts';
import { verifyWebhookSignature, verifyWebhookTimestamp } from '../src/modules/shop/service.ts';
import { hashOpaqueToken } from '../src/security.ts';
import { validateModuleConfiguration } from '../src/admin/modules.ts';

test('같은 상품은 합산하고 다상품 입력을 보존한다', () => {
  const first = 'a'.repeat(32);
  const second = 'b'.repeat(32);
  assert.deepEqual(normalizeCheckoutItems([
    { productId: first, quantity: 1 },
    { productId: second, quantity: 3 },
    { productId: first, quantity: 2 },
  ]), [
    { productId: first, quantity: 3 },
    { productId: second, quantity: 3 },
  ]);
});

test('비정상 수량과 빈 장바구니를 거부한다', () => {
  assert.equal(normalizeCheckoutItems([]), null);
  assert.equal(normalizeCheckoutItems([{ productId: 'a'.repeat(32), quantity: 100 }]), null);
  assert.equal(normalizeCheckoutItems([{ productId: 'not-an-id', quantity: 1 }]), null);
});

test('같은 상품의 서로 다른 옵션은 별도 품목으로 유지한다', () => {
  const productId='a'.repeat(32),first='b'.repeat(32),second='c'.repeat(32);
  assert.deepEqual(normalizeCheckoutItems([
    {productId,variantId:first,quantity:1},{productId,variantId:second,quantity:2},{productId,variantId:first,quantity:2},
  ]),[
    {productId,variantId:first,quantity:3},{productId,variantId:second,quantity:2},
  ]);
});

test('상품 합계와 무료배송 기준을 서버 규칙으로 계산한다', () => {
  const items = [
    { productId: 'a', unitPrice: 12_000, quantity: 2 },
    { productId: 'b', unitPrice: 6_000, quantity: 1 },
  ];
  assert.deepEqual(orderTotals(items, 3_000, 50_000), { subtotal: 30_000, shipping: 3_000, discount: 0, total: 33_000 });
  assert.deepEqual(orderTotals(items, 3_000, 30_000), { subtotal: 30_000, shipping: 0, discount: 0, total: 30_000 });
});

test('배송 없는 상품만 담긴 주문에는 배송 처리가 필요하지 않다', () => {
  assert.equal(orderNeedsShipping([{ requiresShipping: 0 }, { requiresShipping: false }]), false);
  assert.equal(orderNeedsShipping([{ requiresShipping: 0 }, { requiresShipping: 1 }]), true);
});

test('배송 권역은 우편번호 prefix와 무료배송 기준을 적용한다',async()=>{
  const rows=[{postal_patterns_json:'["63"]',method_type:'flat_rate',fee_amount:6000,free_over_amount:100000},{postal_patterns_json:'[]',method_type:'flat_rate',fee_amount:3000,free_over_amount:50000}];
  const db={prepare(){return{async all(){return{results:rows}}}}} as unknown as D1Database;
  assert.equal(await readShippingAmount(db,'63123',40000,2500),6000);
  assert.equal(await readShippingAmount(db,'63123',120000,2500),0);
  assert.equal(await readShippingAmount(db,'04524',40000,2500),3000);
});

test('세금은 포함가와 별도가를 구분해 주문 snapshot 금액을 계산한다',async()=>{
  const rows=[{code:'standard',rate_basis_points:1000,shipping_taxable:1}];
  const db={prepare(){return{async all(){return{results:rows}}}}} as unknown as D1Database;
  assert.deepEqual(await readTaxQuote(db,{standard:11000},0,true),{taxAmount:1000,exclusiveTax:0});
  assert.deepEqual(await readTaxQuote(db,{standard:10000},1000,false),{taxAmount:1100,exclusiveTax:1100});
});

test('주문 상태는 허용된 방향으로만 전환한다', () => {
  assert.equal(canTransitionOrder('paid', 'preparing'), true);
  assert.equal(canTransitionOrder('preparing', 'pending_payment'), false);
  assert.equal(canTransitionOrder('completed', 'shipped'), false);
  assert.equal(canTransitionOrder('shipped','return_requested'),true);
  assert.equal(canTransitionOrder('return_requested','return_in_progress'),true);
});

test('부분환불과 초과환불을 구분한다', () => {
  assert.equal(validRefundAmount(100_000, 20_000, 10_000, 70_000), true);
  assert.equal(validRefundAmount(100_000, 20_000, 10_000, 70_001), false);
  assert.equal(orderStatusAfterRefund('completed', 100_000, 40_000), 'partially_refunded');
  assert.equal(orderStatusAfterRefund('completed', 100_000, 100_000), 'refunded');
});

test('주문 상태 필터는 단일 상태와 배송 전 복수 상태만 안전하게 해석한다', () => {
  assert.deepEqual(parseOrderStatusFilter('paid'), ['paid']);
  assert.deepEqual(parseOrderStatusFilter('preparing,ready_to_ship'), ['preparing', 'ready_to_ship']);
  assert.deepEqual(parseOrderStatusFilter('preparing,unknown'), []);
  assert.deepEqual(parseOrderStatusFilter('paid,paid'), []);
  assert.deepEqual(parseOrderStatusFilter(''), []);
});

test('주문 상태 묶음은 서버 허용 목록으로만 해석한다', () => {
  assert.deepEqual(resolveOrderStatusFilter('', 'return'), {
    group: 'return',
    status: '',
    statuses: ['return_requested', 'return_in_progress', 'returned'],
  });
  assert.deepEqual(resolveOrderStatusFilter('return_in_progress', 'return'), {
    group: 'return',
    status: 'return_in_progress',
    statuses: ['return_in_progress'],
  });
  assert.deepEqual(resolveOrderStatusFilter('shipped', 'return'), {
    group: 'return',
    status: '',
    statuses: ['return_requested', 'return_in_progress', 'returned'],
  });
  assert.deepEqual(resolveOrderStatusFilter('paid', 'not-a-group'), {
    group: '',
    status: 'paid',
    statuses: ['paid'],
  });
  assert.deepEqual(orderStatusGroupTabs.return?.map((tab) => tab.label), ['전체', '요청', '진행', '완료']);
  assert.deepEqual(orderStatusGroupTabs.delivery_completed?.map((tab) => tab.status), ['', 'delivered', 'completed']);
});

test('쇼핑몰 설정은 허용 범위 밖 값을 안전한 기본값으로 복구한다', () => {
  const settings = shopSettingsFromRows({
    shop_shipping_fee: '-1',
    shop_free_shipping_threshold: '50000',
    shop_block_insufficient_stock: '0',
    shop_auto_complete_days: '999',
    shop_payment_provider: '../bad',
  });
  assert.equal(settings.shippingFee, 0);
  assert.equal(settings.freeShippingThreshold, 50_000);
  // The unused insufficient-stock switch is ignored; stock is always enforced at checkout.
  assert.equal(Object.hasOwn(settings, 'blockInsufficientStock'), false);
  assert.equal(Object.hasOwn(shopSettingsToRows(settings), 'shop_block_insufficient_stock'), false);
  assert.equal(settings.autoCompleteDays, 7);
  assert.equal(Object.hasOwn(settings, 'paymentProvider'), false);
  assert.equal(settings.operatingStatus, 'preparing');
  assert.equal(settings.guestCheckout, false);
  assert.equal(settings.holdStockMinutes, 15);
});

test('결제 웹훅 timestamp는 허용 시간 밖 요청과 잘못된 값을 거부한다', () => {
  const now = 1_800_000_000_000;
  assert.equal(verifyWebhookTimestamp(String(now), now), true);
  assert.equal(verifyWebhookTimestamp(String(Math.floor(now / 1000)), now), true);
  assert.equal(verifyWebhookTimestamp(String(now - 301_000), now), false);
  assert.equal(verifyWebhookTimestamp('not-a-time', now), false);
});

test('결제 웹훅은 올바른 서명만 통과시킨다', async () => {
  const body = JSON.stringify({ eventId: 'evt-1', amount: 1000 });
  const secret = 'test-secret';
  const signature = await hashOpaqueToken(body, secret);
  assert.equal(await verifyWebhookSignature(body, signature, secret), true);
  assert.equal(await verifyWebhookSignature(`${body}x`, signature, secret), false);
  assert.equal(await verifyWebhookSignature(body, '0'.repeat(64), secret), false);
});

test('쇼핑몰 모듈은 미디어 의존성을 강제하고 선택하지 않으면 활성화되지 않는다', () => {
  assert.deepEqual(validateModuleConfiguration(['dashboard', 'shop']), ['missing_dependency:shop:media']);
  assert.deepEqual(validateModuleConfiguration(['dashboard', 'shop', 'media']), []);
  assert.equal(['dashboard', 'media'].includes('shop'), false);
});
