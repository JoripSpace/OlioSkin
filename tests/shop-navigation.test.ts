import assert from 'node:assert/strict';
import test from 'node:test';
import { adminNavigation, adminModules, adminModuleGroups, adminProductKinds, buildShopNavCounts, formatAdminNavCount } from '../src/admin/modules.ts';
import { orderGroupFilterTabs, productEditorPage, shopPage } from '../src/modules/shop/admin.ts';
import { adminLayout, renderAdminNavigation } from '../src/admin/ui.ts';

test('쇼핑몰 메뉴는 주문 상태별 처리 큐와 건수 키를 제공한다', () => {
  const shop = adminNavigation.find((item) => item.id === 'shop');
  assert.equal(shop?.label, '판매 관리');
  assert.equal(adminModuleGroups.find((group) => group.id === 'commerce')?.label, '판매 관리');
  assert.equal(adminModules.find((module) => module.id === 'shop')?.label, '판매 관리');

  const children = shop?.children ?? [];
  const expected = new Map([
    ['전체 주문', 'all'],
    ['신규 주문', 'paid'],
    ['결제 확인', 'payment_review'],
    ['결제 대기', 'pending_payment'],
    ['배송 전', 'pre_shipping'],
    ['배송 중', 'shipped'],
    ['배송 완료', 'delivery_completed'],
    ['취소', 'cancel_group'],
    ['반품', 'return_group'],
    ['교환', 'exchange_group'],
    ['환불', 'refund_group'],
    ['결제 실패', 'failed'],
  ]);
  for (const [label, countKey] of expected) {
    assert.equal(children.find((item) => item.label === label)?.countKey, countKey, `${label} 건수 키`);
  }
});

test('주문 관리와 결제 설정을 묶고 상품 유형별 메뉴와 주문 상태 선택을 유지한다', () => {
  const output = String(renderAdminNavigation('/admin/shop/orders?group=return&status=return_requested', new Set(['dashboard','shop','lms','users','media']), { boards: [] }));
  assert.match(output, /data-admin-nav-toggle data-module-id=shop[^>]*[^]*<span>배송 상품<\/span>/);
  assert.match(output, /data-admin-nav-toggle data-module-id=shop[^>]*[^]*<span>주문 관리<\/span>/);
  assert.match(output, /data-admin-nav-toggle data-module-id=shop[^>]*[^]*<span>결제 설정<\/span>/);
  assert.match(output, /id=admin-subnav-shop-physical/);
  assert.match(output, /id=admin-subnav-shop-orders/);
  assert.match(output, /id=admin-subnav-shop-settings/);
  assert.ok(output.indexOf('id=admin-subnav-lms-operations') < output.indexOf('id=admin-subnav-shop-orders'));
  const parents = [...output.matchAll(/<div class="admin-nav-group ([^"]*)" data-admin-nav-group[^>]*><button[^>]*aria-controls=admin-subnav-([^> ]+)/g)];
  const order = parents.findIndex(([, , id]) => id === 'shop-orders');
  assert.ok(order >= 0);
  assert.match(parents[order][1], /divider-before/);
  assert.equal(parents[order + 1]?.[2], 'shop-settings');
  assert.doesNotMatch(parents[order + 1][1], /divider-before/);
  assert.doesNotMatch(output, /<span>판매 관리<\/span><span class="admin-nav-chevron-wrap"/);
  assert.doesNotMatch(output, /<span>쇼핑몰 홈<\/span>/);
  assert.doesNotMatch(output, /admin-subnav-section|admin-subnav-subsection|처리 필요|배송 진행|취소·반품·교환/);
  assert.doesNotMatch(output, /<span>(요청 처리|취소 요청|취소 완료|반품 요청|반품 진행|반품 완료|교환 요청|교환 진행|교환 완료|환불 대기|환불 완료|구매 확정)<\/span>/);
  assert.match(output, /data-admin-nav-count=actionable/);
  assert.match(output, /data-admin-nav-group-key=return/);
  assert.match(output, /href=(?:"\/admin\/shop\/orders\?group=return"|\/admin\/shop\/orders\?group=return) aria-current=(?:"page"|page)/);
  assert.match(output, /class=(?:"admin-subnav-link is-active"|admin-subnav-link is-active)/);
  assert.doesNotMatch(output, /admin-subnav-link is-nested/);
  assert.doesNotMatch(output, /href=""/);
  assert.match(output, /<!-- shop-nav-count:all -->/);
  assert.match(output, /<!-- shop-nav-count:return_group -->/);
});

test('상품 등록·편집 상태 옵션의 value에는 상태 키만 저장한다', () => {
  for (const kind of adminProductKinds.filter(kind => kind.key !== 'vod')) {
    const productType = kind.key === 'booking' || kind.key === 'service' ? 'no_shipping' : kind.key;
    const create = String(productEditorPage(undefined, [], [], productType, undefined, undefined, kind.key));
    assert.match(create, /value="draft" selected/);
    assert.doesNotMatch(create, /value="draft selected"|data-product-review|검토 및 등록/);
    assert.match(create, /form=product-editor-form data-product-submit>상품 등록/);
    assert.match(create, /class="admin-editor-main"[\s\S]*?class="admin-inspector"/);
  }

  const edit = String(productEditorPage({ id: 'qa', slug: 'qa', name: 'QA', status: 'draft' } as never));
  assert.match(edit, /value="draft" selected/);
  assert.doesNotMatch(edit, /value="draft selected"/);
});

test('관리자 메뉴 건수는 0을 포함해 표시하고 99를 초과하면 축약한다', () => {
  assert.equal(formatAdminNavCount(undefined), '0');
  assert.equal(formatAdminNavCount(0), '0');
  assert.equal(formatAdminNavCount(27), '27');
  assert.equal(formatAdminNavCount(100), '99+');
});

test('주문 메뉴 묶음 건수와 처리 필요 합계를 DB 상태별 집계에서 계산한다', () => {
  const counts = buildShopNavCounts({
    all_orders: 30,
    paid: 2,
    payment_review: 1,
    pre_shipping: 3,
    delivered: 4,
    completed: 5,
    cancel_requested: 1,
    cancelled: 2,
    return_requested: 1,
    return_in_progress: 2,
    returned: 3,
    exchange_requested: 2,
    exchange_in_progress: 1,
    exchanged: 4,
    refund_requested: 2,
    refund_completed: 5,
    failed: 1,
  });
  assert.equal(counts.all, 30);
  assert.equal(counts.delivery_completed, 9);
  assert.equal(counts.cancel_group, 3);
  assert.equal(counts.return_group, 6);
  assert.equal(counts.exchange_group, 7);
  assert.equal(counts.refund_group, 7);
  assert.equal(counts.actionable, 13);
});

test('묶음 주문 목록은 세부 상태 탭과 묶음 키를 함께 유지한다', () => {
  const tabs = String(orderGroupFilterTabs({ group: 'return', status: 'return_in_progress', search: 'ORD-1' }));
  assert.match(tabs, /aria-label="묶음 상세 상태"/);
  assert.match(tabs, /group=return(?:&amp;|&)status=return_requested/);
  assert.match(tabs, /group=return(?:&amp;|&)status=return_in_progress/);
  assert.match(tabs, /filter-chip active[^>]*>진행<\/a>/);
  assert.match(tabs, /q=ORD-1/);
  const page = String(shopPage([], [], 'orders', 1, 0, 30, { group: 'return', status: 'return_in_progress' }));
  assert.match(page, /<input type="hidden" name="group" value=(?:"return"|return)\s+\/?>/);
  assert.match(page, /<option value="return_in_progress" selected>반품 진행<\/option>/);
});

test('게시판 하위 메뉴는 상태가 없어도 CSS 클래스를 유지한다', () => {
  const output = String(adminLayout('게시판 목록', '본문' as never, '/admin/boards'));
  assert.match(output, /data-module-id=posts\s+class=(?:"admin-subnav-link is-active"|admin-subnav-link is-active)/);
  assert.doesNotMatch(output, /data-admin-nav-status=["']class=admin-subnav-link/);
});
