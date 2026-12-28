import assert from 'node:assert/strict';
import test from 'node:test';
import { renderAdminNavigation } from '../src/admin/ui.ts';

const modules = ['shop', 'users', 'forms', 'media', 'posts', 'settings'];
const render = (path: string, types = ['booking'], enabled = modules) =>
  String(renderAdminNavigation(path, new Set(enabled), { boards: [], productMenuTypes: types }));
const headings = (html: string) => [...html.matchAll(/class="admin-nav-section-title">([^<]+)/g)].map(m => m[1]);
const parents = (html: string) => [...html.matchAll(/class="admin-nav-parent [^>]*>.*?<\/svg><span>([^<]+)/g)].map(m => m[1]);

test('navigation puts daily tasks first, separates bookings and products and keeps counts', () => {
  const nav = render('/admin/shop/orders');
  assert.deepEqual(headings(nav), ['판매 관리', '고객 관리', '콘텐츠 관리', '환경 설정']);
  assert.deepEqual(parents(nav), ['운영 홈', '주문 관리', '예약 상품', '폼 관리', '회원 관리', '게시글 관리', '게시판 관리', '미디어', '결제 설정', '기본 설정']);
  assert.doesNotMatch(nav, /예약 관리/);
  assert.match(nav, /주문 관리[\s\S]*입금 대기[\s\S]*예약 현황[\s\S]*예약 상품[\s\S]*휴무일[\s\S]*예약 설정/);
  assert.doesNotMatch(nav, /배송 설정|배송 전|교환|반품|신청 접수|강의 관리/);
  assert.match(nav, /inquiry_actionable/);
  assert.match(nav, /\bactionable\b/);
});

test('only the current menu opens on direct navigation', () => {
  for (const [path, id] of [
    ['/admin/shop/bookings/schedule?date=2027-01-02', 'shop-orders'],
    ['/admin/shop/bookings/closures', 'product-booking'],
    ['/admin/shop/bookings/settings', 'product-booking'],
    ['/admin/shop/refunds', 'shop-orders'],
    ['/admin/shop/orders?type=booking&status=pending_payment', 'shop-orders'],
    ['/admin/shop?type=booking', 'product-booking'],
    ['/admin/shop/products/new?type=booking', 'product-booking'],
    ['/admin/shop/categories?type=booking', 'product-booking'],
    ['/admin/shop/orders?status=paid', 'shop-orders'],
    ['/admin/shop/payments', 'shop-settings'],
  ]) {
    const nav = render(path);
    assert.deepEqual([...nav.matchAll(/aria-expanded=true aria-controls=admin-subnav-([\w-]+)/g)].map(m => m[1]), [id], path);
    assert.equal((nav.match(/aria-current=page/g) ?? []).length, 1, path);
  }
});

test('navigation skips empty sections and respects product types and permissions', () => {
  assert.deepEqual(headings(render('/admin/forms', [], ['forms'])), ['고객 관리']);
  assert.deepEqual(headings(render('/admin/media', [], ['media'])), ['콘텐츠 관리']);
  assert.deepEqual(headings(render('/admin/lms', [], ['lms'])), ['고객 관리', '콘텐츠 관리']);
  assert.deepEqual(parents(render('/admin/shop/orders', [], ['shop'])), ['운영 홈', '주문 관리', '결제 설정']);
  const nav = String(renderAdminNavigation('/admin/shop?type=digital', new Set(modules), {
    boards: [], productMenuTypes: ['physical', 'digital'], manageShop: false, addOrder: false,
  }));
  assert.deepEqual(parents(nav).slice(1,4), ['주문 관리','배송 상품','다운로드 상품']);
  assert.doesNotMatch(nav, /상품 관리|서비스 목록/);
  assert.match(nav, /배송 설정/);
  assert.match(nav, /다운로드 상품 목록/);
  assert.doesNotMatch(nav, /예약 관리|예약 현황|휴무일|예약 설정|상품 등록|주문 추가/);
});

test('course products belong to sales and learner management is a direct customer link', () => {
  const enabled = [...modules, 'forms', 'lms'];
  const nav = render('/admin/shop?type=vod', ['booking','physical','digital','service'], enabled);
  assert.deepEqual(headings(nav), ['판매 관리','고객 관리','콘텐츠 관리','환경 설정']);
  assert.deepEqual(parents(nav).slice(1,10), ['주문 관리','예약 상품','배송 상품','다운로드 상품','서비스','강의 상품','폼 관리','회원 관리','수강생 관리']);
  assert.doesNotMatch(nav, /강의·수강생|강의 관리/);
  const courseMenu = nav.split('id=admin-subnav-product-vod')[1].split('</div>')[0];
  assert.deepEqual([...courseMenu.matchAll(/<span>([^<]+)<\/span>/g)].map(m => m[1]), ['강의 목록','강의 등록','수강권 목록','수강권 등록','카테고리']);
  for (const path of ['/admin/shop?type=vod','/admin/lms/courses/new?from=shop','/admin/lms/courses/123','/admin/shop/passes','/admin/shop/passes/new','/admin/shop/passes/123','/admin/shop/categories?type=vod']) {
    const html = render(path, [], enabled);
    assert.match(html, /aria-expanded=true aria-controls=admin-subnav-product-vod/, path);
    assert.equal((html.match(/aria-current=page/g) ?? []).length, 1, path);
  }
  for (const path of ['/admin/lms/learning?course=123','/admin/lms/access','/admin/lms/enrollments/new']) {
    const html = render(path, [], enabled);
    assert.match(html, /href=\/admin\/lms\/learning aria-current=page/, path);
    assert.doesNotMatch(html, /aria-expanded=true/);
  }
});

test('course links honor standalone LMS, disabled modules and read-only access', () => {
  const instructor = render('/admin/lms', [], ['users','lms']);
  assert.match(instructor, /강의 목록/);
  assert.match(instructor, /수강생 관리/);
  assert.doesNotMatch(instructor, /판매 관리|강의 상품|수강권 목록/);
  assert.doesNotMatch(render('/admin/shop/orders'), /강의 상품|수강생 관리/);
  const viewer = String(renderAdminNavigation('/admin/shop?type=vod', new Set(['shop','lms']), {
    boards: [], manageShop: false, manageCourses: false, productMenuTypes: [],
  }));
  assert.match(viewer, /강의 상품/);
  assert.doesNotMatch(viewer, /강의 등록|수강권 등록/);
});

test('each catalog has independent navigation and physical options stay with shipping', () => {
  const types = ['booking','physical','digital','service'];
  for (const type of types) {
    for (const path of ['/admin/shop','/admin/shop/categories','/admin/shop/products/new','/admin/shop/products/123']) {
      const nav = render(path + '?type=' + type, types);
      assert.deepEqual(parents(nav).slice(2,6), ['예약 상품','배송 상품','다운로드 상품','서비스']);
      assert.deepEqual([...nav.matchAll(/aria-expanded=true aria-controls=admin-subnav-([\w-]+)/g)].map(m => m[1]), ['product-' + type]);
    }
  }
  assert.match(render('/admin/shop/inventory', types), /aria-expanded=true aria-controls=admin-subnav-product-physical/);
});

test('forms own the existing inquiry links and use one active menu entry', () => {
  for (const path of ['/admin/forms','/admin/forms/new','/admin/forms/1/edit','/admin/forms/submissions','/admin/forms/submissions/a','/admin/inquiries/a','/admin/inquiries/settings']) {
    const nav = render(path);
    assert.match(nav, /aria-expanded=true aria-controls=admin-subnav-forms/,path);
    assert.equal((nav.match(/aria-current=page/g) ?? []).length, 1, path);
    assert.doesNotMatch(nav,/신청 접수|고객 문의|문의 관리/);
  }
});

test('order links appear for enabled product types and select only the matching shortcut',()=>{
  const booking=render('/admin/shop/orders?type=booking&status=attended');
  assert.match(booking,/예약 현황[\s\S]*이용 완료[\s\S]*노쇼/);
  assert.doesNotMatch(booking,/배송 준비|서비스 진행 중|다운로드 내역|수강권 발급 내역/);
  const types=['booking','physical','service','digital'];
  for (const [type,status,label] of [
    ['booking','attended','이용 완료'], ['booking','no_show','노쇼'],
    ['physical','preparing%2Cready_to_ship','배송 준비'],['physical','shipped','배송 중'],
    ['physical','delivered%2Ccompleted','배송 완료'],['service','completed','서비스 완료'],
    ['service','paid%2Cpreparing','서비스 진행 중'], ['digital','downloaded','다운로드 내역'],['vod','issued','수강권 발급 내역'],
  ]){
    const nav=render('/admin/shop/orders?type='+type+'&status='+status,types,[...modules,'lms']);
    assert.equal((nav.match(/aria-current=page/g)??[]).length,1);
    assert.ok(nav.includes('aria-current=page><span>'+label+'</span>'),label);
    assert.doesNotMatch(nav,/type=[a-z]+&amp;status=[^ >]+&amp;type=/);
  }
});
