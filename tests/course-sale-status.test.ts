import assert from 'node:assert/strict';
import test from 'node:test';
import { Hono } from 'hono';
import { issueAdminSession, issueUserSession } from '../src/security.ts';
import { grantEnrollment } from '../src/modules/lms/service.ts';
import type { AppEnv } from '../src/types.ts';
import worker from '../src/index.ts';
import { memoryD1 } from './support/sqlite.ts';

test('one course status drives visibility and the own sale product, and an empty price means free', async () => {
  const { db, sqlite, close } = memoryD1();
  const learner = 'a'.repeat(32);
  try {
    sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES ('enabled_modules','["dashboard","users","media","shop","lms","settings"]',1)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
      INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES ('admin','fixture','fixture',1,'super_admin','active',1);
      INSERT INTO users(id,email,name,created_at,updated_at) VALUES ('${learner}','learner@example.test','Learner',1,1);
      INSERT INTO courses(id,slug,title,status,access_type,created_at,updated_at) VALUES
        ('sold','sold','개별 판매 강의','published','paid',1,1),
        ('unpriced','unpriced','가격 없는 강의','draft','paid',1,1),
        ('passonly','passonly','수강권 전용 강의','draft','paid',1,1),
        ('ended','ended','판매 종료 강의','archived','paid',1,1);
      INSERT INTO products(id,slug,name,price,catalog_type,status,created_at,updated_at) VALUES
        ('own','own','개별 판매 강의',12000,'vod','active',1,1),
        ('pass','pass','묶음 수강권',9900,'vod','active',1,1);
      UPDATE product_vod_details SET is_pass=1 WHERE product_id='pass';
      INSERT INTO course_products(course_id,product_id,created_at) VALUES ('sold','own',1),('passonly','pass',1);
      INSERT INTO lessons(id,course_id,title,content,sort_order,status,is_required,created_at,updated_at,is_preview)
        VALUES ('lesson','ended','차시','<p>본문</p>',1,'published',1,1,1,1);`);
    await grantEnrollment(db, learner, 'ended', 'admin', null, 'admin', null);
    const env = { DB: db, STORAGE: {} as R2Bucket, SESSION_HASH_SALT: 'test', DATA_ENCRYPTION_KEY: 'test' };
    const ctx = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;
    const login = new Hono<AppEnv>();
    login.get('/admin', async c => { await issueAdminSession(c, 'admin'); return c.text('ok'); });
    login.get('/member', async c => { await issueUserSession(c, learner); return c.text('ok'); });
    const cookieFor = async (path: string) => (await login.fetch(new Request('https://example.test' + path), env, ctx)).headers.get('set-cookie')!.split(';')[0];
    const admin = await cookieFor('/admin');
    const member = await cookieFor('/member');
    const get = (path: string, cookie = '') => worker.fetch(new Request('https://example.test' + path, cookie ? { headers: { cookie } } : {}), env, ctx);
    const write = (path: string, method: string, data: object) => worker.fetch(new Request('https://example.test' + path, {
      method, headers: { cookie: admin, origin: 'https://example.test', 'content-type': 'application/json' }, body: JSON.stringify(data),
    }), env, ctx);
    const course = (id: string) => sqlite.prepare('SELECT status,access_type FROM courses WHERE id=?').get(id) as { status: string; access_type: string };
    const productStatus = (id: string) => (sqlite.prepare('SELECT status FROM products WHERE id=?').get(id) as { status: string }).status;

    for (const [status, sale] of [['draft', 'draft'], ['archived', 'archived'], ['published', 'active']]) {
      assert.equal((await write('/api/admin/lms/courses/sold/status', 'PATCH', { status })).status, 200);
      assert.equal(productStatus('own'), sale, status);
    }
    assert.equal((await write('/api/admin/lms/courses/unpriced/status', 'PATCH', { status: 'published' })).status, 200);
    assert.deepEqual({ ...course('unpriced') }, { status: 'published', access_type: 'free' });
    assert.equal((await write('/api/admin/lms/courses/passonly/status', 'PATCH', { status: 'published' })).status, 200);
    assert.deepEqual({ ...course('passonly') }, { status: 'published', access_type: 'paid' });
    assert.equal(productStatus('pass'), 'active');

    const list = await (await get('/admin/shop?type=vod', admin)).text();
    assert.match(list, /data-endpoint=\/api\/admin\/lms\/courses\/sold\/status/);
    assert.match(list, /수강권 전용/);
    assert.doesNotMatch(list, /판매 설정|강의 공개 상태/);

    const base = { title: '개별 판매 강의', slug: 'sold', status: 'published', description: '' };
    assert.equal((await write('/api/admin/lms/courses/sold', 'PATCH', { ...base, sale_price: '' })).status, 200);
    assert.equal(course('sold').access_type, 'free');
    assert.equal(productStatus('own'), 'archived');
    assert.equal(sqlite.prepare("SELECT count(*) n FROM course_products WHERE course_id='sold'").get()!.n, 0);
    assert.equal((await write('/api/admin/lms/courses/sold', 'PATCH', { ...base, sale_price: '15000' })).status, 200);
    const created = sqlite.prepare("SELECT p.price,p.status FROM course_products cp JOIN products p ON p.id=cp.product_id WHERE cp.course_id='sold'").get() as { price: number; status: string };
    assert.deepEqual({ ...created }, { price: 15000, status: 'active' });
    assert.equal(course('sold').access_type, 'paid');
    assert.equal((await write('/api/admin/lms/courses/passonly', 'PATCH', { ...base, title: '수강권 전용 강의', slug: 'passonly', sale_price: '' })).status, 200);
    assert.equal(course('passonly').access_type, 'paid');

    // A course in a pass keeps paid access when its own price is cleared, and taking it off sale pauses the pass.
    sqlite.exec("INSERT INTO course_products(course_id,product_id,created_at) VALUES ('sold','pass',1)");
    assert.equal((await write('/api/admin/lms/courses/sold', 'PATCH', { ...base, sale_price: '' })).status, 200);
    assert.equal(course('sold').access_type, 'paid');
    assert.equal((await write('/api/admin/lms/courses/sold/status', 'PATCH', { status: 'archived' })).status, 200);
    assert.equal(productStatus('pass'), 'draft');
    sqlite.exec("UPDATE courses SET status='published' WHERE id='sold'; UPDATE products SET status='active' WHERE id='pass'");

    const storefront = await (await get('/api/cms/v1/courses?catalog=storefront')).json() as { data: { id: string }[] };
    assert.deepEqual(storefront.data.map(item => item.id).sort(), ['passonly', 'sold', 'unpriced']);
    // The public price follows the current sale rather than the stored price note.
    const prices = Object.fromEntries((storefront.data as { id: string; price_label: string }[]).map(item => [item.id, item.price_label]));
    assert.deepEqual(prices, { passonly: '수강권으로 수강', sold: '수강권으로 수강', unpriced: '무료' });
    sqlite.exec("INSERT INTO products(id,slug,name,price,catalog_type,status,created_at,updated_at) VALUES ('own2','own2','개별',23000,'vod','active',1,1); INSERT INTO course_products(course_id,product_id,created_at) VALUES ('sold','own2',1)");
    assert.equal((await (await get('/api/cms/v1/courses/sold')).json() as { data: { price_label: string } }).data.price_label, '23,000원');
    sqlite.exec("DELETE FROM course_products WHERE product_id='own2'");
    assert.equal((await get('/api/cms/v1/courses/ended/lessons/lesson')).status, 404);
    assert.equal((await get('/api/cms/v1/courses/ended/lessons/lesson', member)).status, 200);
    const mine = await (await get('/api/cms/v1/me/courses', member)).json() as { data: { slug: string }[] };
    assert.deepEqual(mine.data.map(item => item.slug), ['ended']);
  } finally {
    close();
  }
});
