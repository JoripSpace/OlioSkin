import assert from 'node:assert/strict';
import test from 'node:test';
import { Hono } from 'hono';
import { createAdminOrder } from '../src/modules/shop/admin-orders.ts';
import { issueAdminSession } from '../src/security.ts';
import type { AppEnv } from '../src/types.ts';
import worker from '../src/index.ts';
import { memoryD1 } from './support/sqlite.ts';

test('course passes validate sales, preserve standalone prices and snapshot each ordered course', async () => {
  const { db, sqlite, close } = memoryD1();
  const user = 'a'.repeat(32);
  try {
    sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES ('enabled_modules','["dashboard","users","media","shop","lms","settings"]',1)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
      INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed)
        VALUES ('admin','fixture','fixture',1,'super_admin','active',1),('viewer','fixture','fixture',1,'viewer','active',1);
      INSERT INTO users(id,email,name,created_at,updated_at) VALUES ('${user}','member@example.test','Member',1,1);
      INSERT INTO courses(id,slug,title,status,access_type,duration_days,created_at,updated_at) VALUES
        ('one','one','강의 하나','published','paid',30,1,1),
        ('two','two','강의 둘','published','paid',NULL,1,1),
        ('three','three','강의 셋','draft','paid',90,1,1),
        ('free','free','무료 강의','published','free',NULL,1,1);
      INSERT INTO products(id,slug,name,price,catalog_type,status,created_at,updated_at)
        VALUES ('standalone','standalone','개별 수강권',11000,'vod','active',1,1);
      INSERT INTO course_products(course_id,product_id,created_at) VALUES ('one','standalone',1);`);
    const env = { DB: db, STORAGE: {} as R2Bucket, SESSION_HASH_SALT: 'test', DATA_ENCRYPTION_KEY: 'test' };
    const ctx = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;
    const login = new Hono<AppEnv>();
    login.get('/:username', async c => { await issueAdminSession(c, c.req.param('username')); return c.text('ok'); });
    const cookieFor = async (username: string) => (await login.fetch(new Request('https://example.test/' + username), env, ctx)).headers.get('set-cookie')!.split(';')[0];
    const admin = await cookieFor('admin');
    const viewer = await cookieFor('viewer');
    const get = (path: string, cookie = admin) => worker.fetch(new Request('https://example.test' + path, { headers: { cookie } }), env, ctx);
    const write = (path: string, method: string, data: object, cookie = admin) => worker.fetch(new Request('https://example.test' + path, {
      method, headers: { cookie, origin: 'https://example.test', 'content-type': 'application/json' }, body: JSON.stringify(data),
    }), env, ctx);
    const page = '/admin/shop/passes/new';
    const api = '/api/admin/shop/passes/';
    const form = { name: '강의 묶음', description: '<p><strong>강의 안내</strong></p>', price: '9900', duration_days: '60', status: 'active', course_ids: ['one','two'] };
    assert.equal((await get(page, viewer)).status, 403);
    assert.equal((await write(api + 'new', 'POST', form, viewer)).status, 403);
    const formMarkup = await (await get(page)).text();
    assert.match(formMarkup, /수강권 등록/);
    assert.match(formMarkup, /data-pass-option\s+data-id="one"/);
    // A course still being prepared can join a pass; a course already open for free cannot.
    assert.match(formMarkup, /data-pass-option\s+data-id="three"/);
    assert.doesNotMatch(formMarkup, /data-pass-option\s+data-id="free"/);
    assert.match(formMarkup, /data-rich-editor/);
    for (const invalid of [{course_ids:[]}, {course_ids:['one','free']}, {course_ids:['one','three']}, {course_ids:['one','missing']}, {duration_days:'0'}]) {
      assert.equal((await write(api + 'new', 'POST', { ...form, ...invalid })).status, 400);
    }
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM products WHERE name='강의 묶음'").get()?.n, 0);
    const created = await write(api + 'new', 'POST', form);
    assert.equal(created.status, 201, await created.clone().text());
    const { id } = await created.json() as { id: string };
    sqlite.exec("INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('shop_guest_checkout','1',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value='1'");
    const addToCart = (quantity: number, cookie = '') => worker.fetch(new Request('https://example.test/cart/items', {
      method: 'POST', headers: { cookie, origin: 'https://example.test' },
      body: new URLSearchParams({ productId: id, quantity: String(quantity) }),
    }), env, ctx);
    const added = await addToCart(1);
    assert.equal(added.status, 303);
    assert.equal(added.headers.get('location'), '/cart');
    const guestCartCookie = added.headers.get('set-cookie')!.split(';')[0];
    const duplicate = await addToCart(1, guestCartCookie);
    assert.equal(duplicate.status, 200);
    const duplicateHtml = await duplicate.text();
    assert.match(duplicateHtml, /이미 장바구니에 담겨 있습니다/);
    assert.match(duplicateHtml, /href="\/cart">장바구니로 이동/);
    assert.doesNotMatch(duplicateHtml, /옵션, 수량 또는 재고를 확인해 주세요/);
    assert.equal(sqlite.prepare('SELECT quantity FROM cart_items WHERE product_id=?').get(id)?.quantity, 1);
    const invalidCartQuantity = await addToCart(2, guestCartCookie);
    assert.equal(invalidCartQuantity.status, 409);
    assert.match(await invalidCartQuantity.text(), /옵션, 수량 또는 재고를 확인해 주세요/);
    assert.deepEqual(Object.values(sqlite.prepare('SELECT catalog_type,price FROM products WHERE id=?').get(id)!), ['vod', 9900]);
    assert.equal(sqlite.prepare('SELECT duration_days FROM product_vod_details WHERE product_id=?').get(id)?.duration_days, 60);
    assert.equal((await get('/admin/shop/products/' + id + '?type=vod')).headers.get('location'), '/admin/shop/passes/' + id);
    const storefront = async (query = '') => (await (await get('/api/cms/v1/courses?catalog=storefront' + query)).json()) as {
      data: { id: string }[]; meta: { total: number; totalPages: number };
    };
    // Every course on sale is listed, including courses sold only through a pass.
    const available = await storefront();
    assert.deepEqual(available.data.map(course => course.id).sort(),['free','one','two']);
    assert.equal(available.meta.total,3);
    assert.equal(available.meta.totalPages,1);
    const passOnly = await storefront('&q=' + encodeURIComponent('강의 둘'));
    assert.deepEqual(passOnly.data.map(course => course.id),['two']);
    assert.equal((await get('/api/cms/v1/courses/two')).status,200);
    sqlite.exec("UPDATE courses SET status='archived' WHERE id='two'");
    assert.deepEqual((await storefront()).data.map(course => course.id).sort(),['free','one']);
    sqlite.exec("UPDATE courses SET status='published' WHERE id='two'");
    const orderEntry = await (await get('/admin/shop/orders/new')).text();
    assert.match(orderEntry, /data-search="강의 묶음(?=[^"]*강의 하나)(?=[^"]*강의 둘)[^"]*"/);
    const edit = await (await get('/admin/shop/passes/' + id)).text();
    assert.match(edit, /name="course_ids" value="one"/);
    assert.match(edit, /name="course_ids" value="two"/);
    // Same layout as the product editor: SEO in the main card, price, identifiers and image in the sidebar.
    assert.match(edit, /<div class="admin-editor-main">[\s\S]*?id="pass-name"[\s\S]*?<h3>검색 노출<\/h3>[\s\S]*?id="pass-seo-title"[\s\S]*?<aside class="admin-inspector">[\s\S]*?id="pass-price"[\s\S]*?<h3>상품 식별 정보<\/h3>[\s\S]*?id="pass-sku"[\s\S]*?<h3>대표 이미지<\/h3>[\s\S]*?<\/aside>/);
    assert.match(edit, /data-rich-media-open="featured">미디어에서 선택/);
    const passes = await (await get('/admin/shop/passes?created=1')).text();
    assert.match(passes, /data-course-pass-created/);
    assert.match(passes, /<h2>수강권 목록<\/h2>/);
    assert.match(passes, /강의 묶음/);
    assert.doesNotMatch(passes, /개별 수강권/);
    for (const [listPath, standaloneName] of [['/admin/shop?type=vod','개별 수강권'],['/admin/lms','강의 하나']]) {
      const courses = await (await get(listPath)).text();
      const rows = [...courses.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/g)].map(([row]) => row);
      for (const name of [standaloneName, '강의 둘']) {
        const row = rows.find(row => row.includes('<strong>' + name + '</strong'));
        assert.ok(row, name);
        assert.match(row, /<\/strong><span class="course-pass-list-label">수강권 · 강의 묶음<\/span><\/span><small>/);
      }
      assert.doesNotMatch(courses, /<strong>강의 묶음<\/strong\s*>/);
      const filteredPath = listPath + (listPath.includes('?') ? '&' : '?') + 'pass=included';
      const filtered = await (await get(filteredPath)).text();
      assert.match(filtered, /name="pass"[^>]*>[\s\S]*?<option value="included" selected>/);
      assert.match(filtered, /<strong>강의 둘<\/strong>/);
      assert.doesNotMatch(filtered, /<strong>(강의 셋|무료 강의)<\/strong>/);
      const searched = await (await get(filteredPath + '&q=two')).text();
      assert.match(searched, /<strong>강의 둘<\/strong>/);
      assert.ok(!searched.includes('<strong>' + standaloneName + '</strong>'));
    }
    assert.equal((await get('/admin/shop/products/standalone?type=vod')).headers.get('location'), '/admin/lms/courses/one?from=shop');
    assert.match(edit, /href=\/admin\/shop\/passes aria-current=page/);
    assert.match(formMarkup, /href=\/admin\/shop\/passes\/new aria-current=page/);
    assert.match(formMarkup, /href=\/admin\/shop\/passes>목록으로/);
    assert.equal((await write('/api/admin/shop/catalog/order/product%3A' + id + '?type=vod','POST',{position:1})).status,404);
    assert.equal((await write('/api/admin/shop/catalog/order/product%3A' + id + '?type=vod&scope=passes','POST',{position:1})).status,200);
    const standalone = await (await get('/admin/lms/courses/one')).text();
    assert.match(standalone, /name="sale_price"[^>]*value="11000"/);
    const bundledCourse = await (await get('/admin/lms/courses/two')).text();
    assert.match(bundledCourse, /class="[^"]*editor-note course-bundle-note"><strong>이 강의는 묶음 수강권으로 판매됩니다\.<\/strong>/);
    assert.doesNotMatch(bundledCourse, /name="sale_price"/);
    assert.ok(bundledCourse.includes('/admin/shop/passes/' + id));
    assert.match(standalone, /data-rich-editor[\s\S]*?name=description/);
    const savedCourse = await write('/api/admin/lms/courses/one', 'PATCH', {title:'강의 하나',slug:'one',status:'published',access_type:'paid',description:'<p><strong>강의 소개</strong></p>',duration_days:30});
    assert.equal(savedCourse.status, 200);
    const courseResponse = await get('/api/cms/v1/courses/one');
    const courseData = (await courseResponse.json() as {data:{description:string;descriptionHtml:string}}).data;
    assert.equal(courseData.description, '강의 소개');
    assert.equal(courseData.descriptionHtml, '<p><strong>강의 소개</strong></p>');

    const first = await createAdminOrder(db, env.DATA_ENCRYPTION_KEY, {
      requestId: 'b'.repeat(32), userId: user, productId: id, entryType: 'external_paid', amount: 9900, reason: '확인',
      startsAt: null, expiresAt: null,
    }, 'admin');
    assert.equal(first.status, 201);
    const blockedDelete = await write('/api/admin/lms/courses/two', 'DELETE', {});
    assert.equal(blockedDelete.status,409);
    assert.equal((await blockedDelete.json() as {error:string}).error,'course_has_orders');
    assert.equal(sqlite.prepare('SELECT count(*) AS total FROM course_products WHERE product_id=?').get(id)?.total,2);
    const snapshot = (orderId: unknown) => sqlite.prepare(`SELECT course_id,duration_days FROM order_item_course_snapshots s
      JOIN order_items i ON i.id=s.order_item_id WHERE i.order_id=? ORDER BY course_id`).all(String(orderId)).map(Object.values);
    assert.deepEqual(snapshot(first.body.id), [['one', 60], ['two', 60]]);

    sqlite.exec("UPDATE courses SET status='published' WHERE id='three'");
    assert.equal((await write(api + id, 'PATCH', { ...form, price:'12900', duration_days:'', course_ids:['one','three'] })).status, 200);
    assert.deepEqual(snapshot(first.body.id), [['one', 60], ['two', 60]]);
    const single = await write(api + id, 'PATCH', { ...form, course_ids:['one'] });
    assert.equal(single.status, 200);
    assert.equal((await get('/admin/shop/products/' + id + '?type=vod')).headers.get('location'), '/admin/shop/passes/' + id);
    const singlePass = await (await get('/admin/shop/passes')).text();
    assert.match(singlePass, /강의 묶음/);
    assert.doesNotMatch(await (await get('/admin/shop?type=vod')).text(), /<strong>강의 묶음<\/strong>/);
    assert.equal((await write(api + id, 'PATCH', { ...form, price:'12900', duration_days:'', course_ids:['one','three'] })).status, 200);
    const second = await createAdminOrder(db, env.DATA_ENCRYPTION_KEY, {
      requestId: 'c'.repeat(32), userId: user, productId: id, entryType: 'external_paid', amount: 12900, reason: '확인',
      startsAt: null, expiresAt: null,
    }, 'admin');
    assert.equal(second.status, 201);
    assert.deepEqual(snapshot(second.body.id), [['one', 30], ['three', 90]]);
    const singleCreate = await write(api + 'new', 'POST', {...form,name:'단일 강의 수강권',course_ids:['one']});
    assert.equal(singleCreate.status, 201);
    const singleCreated = await singleCreate.json() as {id:string};
    assert.equal(sqlite.prepare('SELECT is_pass FROM product_vod_details WHERE product_id=?').get(singleCreated.id)?.is_pass, 1);
    const multipleMemberships = await (await get('/admin/lms?pass=included&q=one')).text();
    assert.match(multipleMemberships, /<strong>강의 하나<\/strong><span class="course-pass-list-label">수강권 · 강의 묶음<\/span><span class="course-pass-list-label">수강권 · 단일 강의 수강권<\/span>/);
    sqlite.exec(`INSERT INTO courses(id,slug,title,status,access_type,created_at,updated_at)
      VALUES ('remove','remove','삭제할 강의','published','paid',1,1);
      INSERT INTO lessons(id,course_id,title,created_at,updated_at) VALUES ('remove-lesson','remove','삭제할 차시',1,1);`);
    const lastPassResponse = await write(api + 'new','POST',{...form,name:'마지막 강의 수강권',course_ids:['remove']});
    assert.equal(lastPassResponse.status,201);
    const lastPass = await lastPassResponse.json() as {id:string};
    const multiPassResponse = await write(api + 'new','POST',{...form,name:'강의가 남는 수강권',course_ids:['remove','three']});
    assert.equal(multiPassResponse.status,201);
    const multiPass = await multiPassResponse.json() as {id:string};
    assert.equal((await write('/api/admin/lms/courses/remove','DELETE',{})).status,200);
    assert.equal(sqlite.prepare("SELECT id FROM courses WHERE id='remove'").get(),undefined);
    assert.equal(sqlite.prepare("SELECT id FROM lessons WHERE id='remove-lesson'").get(),undefined);
    assert.deepEqual(sqlite.prepare('SELECT course_id FROM course_products WHERE product_id=?').all(lastPass.id),[]);
    assert.deepEqual(sqlite.prepare('SELECT course_id FROM course_products WHERE product_id=?').all(multiPass.id).map(row=>row.course_id),['three']);
    assert.equal(sqlite.prepare('SELECT status FROM products WHERE id=?').get(lastPass.id)?.status,'draft');
    assert.equal(sqlite.prepare('SELECT status FROM products WHERE id=?').get(multiPass.id)?.status,'active');
    assert.deepEqual(snapshot(first.body.id),[['one',60],['two',60]]);
  } finally {
    close();
  }
});
