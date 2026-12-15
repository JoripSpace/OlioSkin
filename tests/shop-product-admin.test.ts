import test from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { memoryD1 } from './support/sqlite.ts';
import worker from '../src/index.ts';
import { issueAdminSession } from '../src/security.ts';
import { ADMIN_PRODUCT_FORM_JS } from '../src/admin/product-form-client.ts';
import type { AppEnv } from '../src/types.ts';

const origin = 'https://example.test';
const physicalId = 'a'.repeat(32), digitalId = 'b'.repeat(32), serviceId = 'c'.repeat(32);

async function adminFixture() {
  const fixture = memoryD1();
  fixture.sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules','["dashboard","users","media","shop"]',1)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
    INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','fixture','fixture',1,'super_admin','active',1);
    INSERT INTO products(id,slug,name,price,stock_quantity,status,catalog_type,tags_json,created_at,updated_at) VALUES
      ('${physicalId}','box','배송 교재',1000,10,'active','physical','["교재"]',1,1),
      ('${digitalId}','sheet','다운로드 자료',2000,0,'draft','digital','[]',1,1),
      ('${serviceId}','lesson','상담 서비스',3000,4,'active','service','[]',1,1);
    UPDATE product_physical_details SET shipping_class='large',weight_grams=500,length_mm=20 WHERE product_id='${physicalId}';`);
  const env = { DB: fixture.db, STORAGE: { async put() {}, async delete() {} } as unknown as R2Bucket, SESSION_HASH_SALT: 'test', DATA_ENCRYPTION_KEY: 'test' };
  const ctx = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;
  const login = new Hono<AppEnv>();
  login.get('/', async c => { await issueAdminSession(c, 'admin'); return c.text('ok'); });
  const cookie = (await login.fetch(new Request(origin), env, ctx)).headers.get('set-cookie')!.split(';')[0];
  const call = (method: string, path: string, body?: unknown) => worker.fetch(new Request(origin + path, {
    method, headers: { cookie, origin, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
  }), env, ctx);
  const get = async (path: string) => (await worker.fetch(new Request(origin + path, { headers: { cookie } }), env, ctx)).text();
  const form = (path: string, values: Record<string, string>) => {
    const body = new FormData();
    for (const [key, value] of Object.entries(values)) body.set(key, value);
    return worker.fetch(new Request(origin + path, { method: 'POST', headers: { cookie, origin }, body }), env, ctx);
  };
  return { ...fixture, call, get, form };
}

const productBody = (overrides: Record<string, unknown> = {}) => ({ name: '배송 교재', slug: 'box', price: '1000', stock_quantity: '10', original_stock_quantity: '10', status: 'active', ...overrides });
const errorOf = async (response: Response) => response.json() as Promise<{ error: string; message?: string; stock?: number }>;

test('download products cannot go on sale without a file through create, edit or the list status', async () => {
  const { sqlite, call, close } = await adminFixture();
  try {
    const created = await call('POST', '/api/admin/shop/products', { name: '새 자료', slug: 'new-sheet', price: 1000, stock_quantity: 0, product_type: 'digital', status: 'active' });
    assert.equal(created.status, 400);
    assert.deepEqual(await errorOf(created), { error: 'digital_file_required', message: '다운로드 파일을 연결한 뒤 판매를 시작하세요.' });
    const edit = await call('PATCH', '/api/admin/shop/products/' + digitalId, { name: '다운로드 자료', slug: 'sheet', price: '2000', stock_quantity: '0', status: 'active' });
    assert.equal(edit.status, 400);
    assert.equal((await errorOf(edit)).error, 'digital_file_required');
    const listStatus = await call('PATCH', `/api/admin/shop/products/${digitalId}/status`, { status: 'active' });
    assert.equal(listStatus.status, 400);
    assert.equal((await errorOf(listStatus)).message, '다운로드 파일을 연결한 뒤 판매를 시작하세요.');
    assert.equal(sqlite.prepare('SELECT status FROM products WHERE id=?').get(digitalId)!.status, 'draft');
    sqlite.exec(`INSERT INTO digital_files(id,storage_key,original_name,mime_type,file_size,created_at) VALUES('${'f'.repeat(32)}','downloads/f.pdf','f.pdf','application/pdf',4,1);
      UPDATE product_digital_details SET file_id='${'f'.repeat(32)}' WHERE product_id='${digitalId}';`);
    assert.equal((await call('PATCH', `/api/admin/shop/products/${digitalId}/status`, { status: 'active' })).status, 200);
  } finally { close(); }
});

test('editing keeps the stored product type and its file link', async () => {
  const { sqlite, call, close } = await adminFixture();
  try {
    sqlite.exec(`INSERT INTO digital_files(id,storage_key,original_name,mime_type,file_size,created_at) VALUES('${'f'.repeat(32)}','downloads/f.pdf','f.pdf','application/pdf',4,1);
      UPDATE product_digital_details SET file_id='${'f'.repeat(32)}' WHERE product_id='${digitalId}';`);
    const saved = await call('PATCH', '/api/admin/shop/products/' + digitalId, { name: '다운로드 자료', slug: 'sheet', price: '2000', stock_quantity: '0', status: 'draft', product_type: 'physical' });
    assert.equal(saved.status, 200, await saved.clone().text());
    assert.equal(sqlite.prepare('SELECT catalog_type FROM products WHERE id=?').get(digitalId)!.catalog_type, 'digital');
    assert.equal(sqlite.prepare('SELECT file_id FROM product_digital_details WHERE product_id=?').get(digitalId)!.file_id, 'f'.repeat(32));
  } finally { close(); }
});

test('invalid product saves explain the problem in Korean', async () => {
  const { call, close } = await adminFixture();
  try {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ compare_at_price: '900' }, '정상가는 판매가보다 커야 합니다. 할인 표시가 필요 없으면 비워 두세요.'],
      [{ name: 'A' }, '상품명을 2자 이상 150자 이하로 입력해 주세요.'],
      [{ slug: 'Bad Slug' }, '상품 주소는 영문 소문자, 숫자, 하이픈으로 100자 이하로 입력해 주세요.'],
      [{ price: '' }, '판매가를 0원 이상 10억 원 이하의 정수로 입력해 주세요.'],
      [{ stock_quantity: '' }, '재고를 0 이상 1,000,000 이하의 정수로 입력해 주세요.'],
      [{ status: 'gone' }, '판매 상태를 다시 선택해 주세요.'],
    ];
    for (const [overrides, message] of cases) {
      const response = await call('PATCH', '/api/admin/shop/products/' + physicalId, productBody(overrides));
      assert.equal(response.status, 400, message);
      assert.deepEqual(await errorOf(response), { error: 'invalid_input', message });
    }
    const category = await call('PATCH', '/api/admin/shop/products/' + physicalId, productBody({ category_ids: ['d'.repeat(32)] }));
    assert.deepEqual(await errorOf(category), { error: 'invalid_categories', message: '선택한 카테고리를 다시 확인해 주세요.' });
    const serviceCreate = await call('POST', '/api/admin/shop/products', { name: '새 상담', slug: 'new-lesson', price: '1000', stock_quantity: '', product_type: 'no_shipping', status: 'draft' });
    assert.deepEqual(await errorOf(serviceCreate), { error: 'invalid_input', message: '판매 가능 수량을 0 이상 1,000,000 이하의 정수로 입력해 주세요.' });
  } finally { close(); }
});

test('service products show their quantity in the list and editor', async () => {
  const { get, close } = await adminFixture();
  try {
    const list = await get('/admin/shop?type=service');
    assert.match(list, /가용 \/ 전체 재고/);
    assert.match(list, /data-label="재고">4 \/ 4</);
    const editor = await get('/admin/shop/products/' + serviceId);
    assert.match(editor, /<label for="product-stock">판매 가능 수량<\/label>[^>]*value="4" required/);
  } finally { close(); }
});

test('product saves and inventory adjustments apply only the stock difference atomically', async () => {
  const { sqlite, call, close } = await adminFixture();
  try {
    // An order consumed 3 units after the editor loaded 10.
    sqlite.prepare('UPDATE products SET stock_quantity=7 WHERE id=?').run(physicalId);
    const saved = await call('PATCH', '/api/admin/shop/products/' + physicalId, productBody({ stock_quantity: '12', original_stock_quantity: '10' }));
    assert.equal(saved.status, 200, await saved.clone().text());
    assert.equal((await errorOf(saved)).stock, 9);
    assert.equal(sqlite.prepare("SELECT quantity_delta FROM inventory_movements WHERE product_id=? AND reason='admin_adjustment'").get(physicalId)!.quantity_delta, 2);
    const unchanged = await call('PATCH', '/api/admin/shop/products/' + physicalId, productBody({ stock_quantity: '9', original_stock_quantity: '9' }));
    assert.equal(unchanged.status, 200);
    assert.equal(sqlite.prepare('SELECT stock_quantity FROM products WHERE id=?').get(physicalId)!.stock_quantity, 9);
    sqlite.prepare('UPDATE products SET reserved_quantity=6 WHERE id=?').run(physicalId);
    const belowReserved = await call('PATCH', '/api/admin/shop/products/' + physicalId, productBody({ stock_quantity: '5', original_stock_quantity: '9' }));
    assert.equal(belowReserved.status, 409);
    assert.equal((await errorOf(belowReserved)).message, '예약된 수량보다 재고를 적게 설정할 수 없습니다.');
    assert.equal(sqlite.prepare('SELECT stock_quantity FROM products WHERE id=?').get(physicalId)!.stock_quantity, 9);

    const adjusted = await call('POST', `/api/admin/shop/inventory/${physicalId}/adjust`, { quantityDelta: 3, reason: '입고' });
    assert.equal(adjusted.status, 200);
    assert.equal((await errorOf(adjusted)).stock, 12);
    const tooLow = await call('POST', `/api/admin/shop/inventory/${physicalId}/adjust`, { quantityDelta: -7, reason: '파손' });
    assert.equal(tooLow.status, 409);
    assert.equal((await errorOf(tooLow)).message, '예약 수량보다 재고를 낮출 수 없습니다.');
    assert.equal(sqlite.prepare('SELECT stock_quantity FROM products WHERE id=?').get(physicalId)!.stock_quantity, 12);
    const invalid = await call('POST', `/api/admin/shop/inventory/${physicalId}/adjust`, { quantityDelta: 0, reason: '없음' });
    assert.equal((await errorOf(invalid)).message, '0이 아닌 증감 수량과 2자 이상의 조정 사유를 입력해 주세요.');
  } finally { close(); }
});

test('saving without the removed shipping and tag fields keeps their stored values', async () => {
  const { sqlite, call, get, close } = await adminFixture();
  try {
    const saved = await call('PATCH', '/api/admin/shop/products/' + physicalId, productBody({ name: '배송 교재 개정판' }));
    assert.equal(saved.status, 200, await saved.clone().text());
    assert.deepEqual({ ...sqlite.prepare('SELECT requires_shipping,shipping_class,weight_grams,length_mm FROM product_physical_details WHERE product_id=?').get(physicalId) },
      { requires_shipping: 1, shipping_class: 'large', weight_grams: 500, length_mm: 20 });
    assert.equal(sqlite.prepare('SELECT tags_json FROM products WHERE id=?').get(physicalId)!.tags_json, '["교재"]');
    const created = await call('POST', '/api/admin/shop/products', { name: '새 교재', slug: 'new-box', price: '1000', stock_quantity: '3', product_type: 'physical', status: 'draft' });
    assert.equal(created.status, 201, await created.clone().text());
    const { id } = await created.json() as { id: string };
    assert.deepEqual({ ...sqlite.prepare('SELECT requires_shipping,shipping_class,weight_grams FROM product_physical_details WHERE product_id=?').get(id) },
      { requires_shipping: 1, shipping_class: '', weight_grams: null });
    assert.equal(sqlite.prepare('SELECT tags_json FROM products WHERE id=?').get(id)!.tags_json, '[]');
    const editor = await get('/admin/shop/products/' + physicalId);
    assert.doesNotMatch(editor, /name="(?:product_type|requires_shipping|shipping_class|weight_grams|tags)"/);
  } finally { close(); }
});

test('options are offered and accepted only for shipped products', async () => {
  const { form, get, close } = await adminFixture();
  try {
    const page = await get('/admin/shop/variants');
    assert.match(page, new RegExp(`<option value="${physicalId}">`));
    assert.doesNotMatch(page, new RegExp(`value="(?:${digitalId}|${serviceId})"`));
    const rejected = await form('/admin/shop/variants', { productId: serviceId, options: '색상=빨강', sku: '', priceAdjustment: '0', stockQuantity: '1', status: 'active' });
    assert.equal(rejected.status, 400);
    assert.equal(await rejected.text(), '옵션은 배송 상품에만 추가할 수 있습니다.');
  } finally { close(); }
});

test('the product editor saves download settings and stock through the admin modal flow', () => {
  const download = ADMIN_PRODUCT_FORM_JS.slice(ADMIN_PRODUCT_FORM_JS.indexOf("downloadForm.addEventListener('submit'"), ADMIN_PRODUCT_FORM_JS.indexOf("form.addEventListener('invalid'"));
  assert.match(download, /event\.preventDefault\(\)/);
  assert.match(download, /request\(downloadForm\.action, \{method:'POST', body:new FormData\(downloadForm\)\}\)/);
  assert.match(download, /showFormStatusModal\(null, result\.message/);
  assert.match(download, /showFormErrorModal\(null, error\.message\)/);
  assert.match(download, /syncSaleWithFile\(true\)/);
  assert.match(ADMIN_PRODUCT_FORM_JS, /stock\.value = originalStock\.value = String\(result\.stock\)/);
});

test('settings drop the unused insufficient-stock switch and the list uses one sale label set', async () => {
  const { get, close } = await adminFixture();
  try {
    assert.doesNotMatch(await get('/admin/shop/settings'), /blockInsufficientStock|재고 부족 (?:상품의 )?주문 차단/);
    const list = await get('/admin/shop?type=physical');
    assert.match(list, /data-confirm="상품 판매를 종료하시겠습니까\?"/);
    assert.match(list, /<option value="archived"[^>]*>판매 종료<\/option>/);
    assert.doesNotMatch(list, />보관</);
  } finally { close(); }
});
