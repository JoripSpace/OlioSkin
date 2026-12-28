import test from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { memoryD1 } from './support/sqlite.ts';
import worker from '../src/index.ts';
import { issueAdminSession } from '../src/security.ts';
import type { AppEnv } from '../src/types.ts';

test('one catalog includes VOD, free courses and physical goods without duplicate linked courses',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    const baseline=Number(sqlite.prepare('SELECT (SELECT count(*) FROM products)+(SELECT count(*) FROM courses c WHERE NOT EXISTS(SELECT 1 FROM course_products cp WHERE cp.course_id=c.id)) n').get()!.n);
    sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules','["dashboard","users","media","shop","lms","settings"]',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
      INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','fixture','fixture',1,'super_admin','active',1);
      INSERT INTO products(id,slug,name,price,catalog_type,created_at,updated_at) VALUES('p','physical-item','배송 검증',500,'physical',1,1),('v','vod-item','VOD 검증',1000,'digital',2,2);
      INSERT INTO courses(id,slug,title,status,access_type,created_at,updated_at) VALUES('c','paid-course','유료 강의','published','paid',1,1),('f','free-course','무료 강의','published','free',3,3);
      INSERT INTO course_products(course_id,product_id,created_at) VALUES('c','v',1);`);
    const files=new Map<string,Uint8Array>();
    const storage={async put(key:string, bytes:Uint8Array){files.set(key,bytes);},async delete(key:string){files.delete(key);}};
    const env={DB:db,STORAGE:storage as unknown as R2Bucket,SESSION_HASH_SALT:'test',DATA_ENCRYPTION_KEY:'test'};
    const ctx={waitUntil(){},passThroughOnException(){}} as ExecutionContext;
    const login=new Hono<AppEnv>();login.get('/',async c=>{await issueAdminSession(c,'admin');return c.text('ok')});
    const loginResponse=await login.fetch(new Request('https://example.test'),env,ctx);
    const cookie=loginResponse.headers.get('set-cookie')!.split(';')[0];
    const get=(path:string)=>worker.fetch(new Request('https://example.test'+path,{headers:{cookie}}),env,ctx);
    const post=(path:string, body:unknown, session=cookie)=>worker.fetch(new Request('https://example.test'+path,{
      method:'POST',headers:{cookie:session,origin:'https://example.test','content-type':'application/json'},body:JSON.stringify(body),
    }),env,ctx);
    for (const [path, heading, field] of [
      ['/admin/settings', '기본 설정', 'name="phone"'],
      ['/admin/settings/contact', '상담 채널', 'name="kakao_url"'],
      ['/admin/settings/media', '미디어 설정', 'name="media_optimize_max_edge"'],
    ]) {
      const settingsPage = await get(path);
      assert.equal(settingsPage.status, 200, path);
      const html = await settingsPage.text();
      assert.ok(html.includes(`<h2>${heading}</h2>`), path);
      assert.ok(html.includes(field), path);
      assert.doesNotMatch(html, /<nav class="admin-settings-tabs"|data-admin-password/);
    }
    for (const [oldPath, newPath] of [
      ['/admin/settings?tab=contact', '/admin/settings/contact'],
      ['/admin/settings?tab=media', '/admin/settings/media'],
      ['/admin/settings?tab=security', '/admin/settings'],
      ['/admin/settings?section=privacy', '/admin/users/settings?tab=legal'],
    ]) {
      const response = await get(oldPath);
      assert.equal(response.status, 301, oldPath);
      assert.equal(response.headers.get('location'), newPath, oldPath);
    }

    const all=await get('/admin/shop');assert.equal(all.status,200);const allHtml=await all.text();
    assert.match(allHtml,/class="admin-search-controls"[\s\S]*?type="submit">검색<\/button>/);
    assert.doesNotMatch(allHtml, /가격 범위|가격 적용|name="(?:min|max)"/);
    assert.doesNotMatch(allHtml,/catalog-more-filters|추가 필터/);
    assert.match(allHtml, /data-admin-order-scope=\/admin\/shop>[\s\S]*?<div class="admin-heading-actions">\s*<button[^>]+data-admin-order-toggle[^>]*>순서 편집<\/button>[\s\S]*?<section\s+class="panel admin-list-panel"/);
    assert.ok(allHtml.includes('VOD 검증'));assert.ok(allHtml.includes('배송 검증'));assert.ok(allHtml.includes('무료 강의'));
    assert.ok(allHtml.includes('<span class="admin-count">'+(baseline+3)+'</span>'));
    assert.ok(allHtml.includes('/admin/shop/products/v?type=vod'));assert.ok(allHtml.includes('/admin/lms/courses/f'));
    sqlite.exec("UPDATE products SET sku = 'SHIP-420' WHERE id = 'p'");
    const inventory = await get('/admin/shop/inventory?stock=out&q=ship-420');
    assert.equal(inventory.status, 200);
    const inventoryHtml = await inventory.text();
    assert.match(inventoryHtml, /배송 검증/);
    assert.match(inventoryHtml, /data-inventory-open="p" data-product-name="배송 검증"/);
    assert.doesNotMatch(inventoryHtml, /VOD 검증|최근 재고 이력/);
    assert.equal((await post('/api/admin/shop/inventory/p/adjust', { quantityDelta: 3, reason: '교재 입고' })).status, 200);
    const outOfStock = await (await get('/admin/shop/inventory?stock=out&q=ship-420')).text();
    assert.match(outOfStock, /조건에 맞는 배송 상품이 없습니다/);
    const inventoryHistory = await (await get('/admin/shop/inventory?view=history')).text();
    assert.match(inventoryHistory, /교재 입고/);
    assert.doesNotMatch(inventoryHistory, /data-inventory-adjust/);
    for (const type of ['', 'physical', 'digital', 'service']) {
      const list = await (await get('/admin/shop' + (type ? '?type=' + type : ''))).text();
      const legacyQuery = new URLSearchParams({ min: '9999999', max: '0' });
      if (type) legacyQuery.set('type', type);
      const legacyList = await (await get('/admin/shop?' + legacyQuery)).text();
      assert.doesNotMatch(legacyList, /가격 범위|가격 적용|name="(?:min|max)"|catalog-applied/);
      assert.equal(legacyList.match(/<span class="admin-count">\d+<\/span>/)?.[0], list.match(/<span class="admin-count">\d+<\/span>/)?.[0]);
    }
    const vod=await (await get('/admin/shop?type=vod')).text();assert.ok(vod.includes('VOD 검증'));assert.ok(vod.includes('무료 강의'));assert.ok(!vod.includes('배송 검증'));
    const search=await (await get('/admin/shop?type=vod&q=무료')).text();assert.ok(search.includes('무료 강의'));assert.ok(!search.includes('VOD 검증'));
    assert.match(vod, /<div class="admin-heading-actions">\s*<button[^>]+data-admin-order-toggle[^>]*>순서 편집<\/button>/);
    assert.doesNotMatch(vod, /가격 범위|가격 적용/);
    const oldVodPriceFilter = await (await get('/admin/shop?type=vod&min=9999999')).text();
    assert.match(oldVodPriceFilter, /무료 강의/);
    assert.match(oldVodPriceFilter, /VOD 검증/);
    assert.doesNotMatch(oldVodPriceFilter, /필터 지우기/);
    assert.match(vod, /<input type="hidden" name="type" value="vod"/);
    assert.doesNotMatch(vod, /aria-label="상품 유형"|aria-label="재고"/);
    assert.match(vod, /data-course-delete data-id=f/);
    // A course row has one status that drives both the course and its own sale product.
    assert.match(vod, /data-endpoint=\/api\/admin\/lms\/courses\/c\/status/);
    assert.doesNotMatch(vod, /data-endpoint=\/api\/admin\/shop\/products\/v\/status|강의 공개 상태|판매 설정/);
    assert.doesNotMatch(vod, /<th>유형<\/th>|가용 \/ 전체 재고/);
    assert.doesNotMatch(search, /data-admin-order-toggle/);
    const move='/api/admin/shop/catalog/order/product%3Av?type=vod';
    assert.equal((await post(move,{position:1},'')).status,401);
    assert.equal((await post(move,{position:0})).status,400);
    assert.equal((await post(move,{targetId:'product:p',placement:'before'})).status,404);
    assert.equal((await post(move,{position:1})).status,200);
    const reordered=await (await get('/admin/shop?type=vod')).text();
    assert.ok(reordered.indexOf('data-admin-order-id="&quot;product:v&quot;"') < reordered.indexOf('data-admin-order-id="&quot;course:f&quot;"'));
    assert.equal((await post(move,{targetId:'course:f',placement:'after'})).status,200);
    const afterDrop=await (await get('/admin/shop?type=vod')).text();
    assert.ok(afterDrop.indexOf('data-admin-order-id="&quot;product:v&quot;"') > afterDrop.indexOf('data-admin-order-id="&quot;course:f&quot;"'));
    const allAfter=await (await get('/admin/shop')).text();
    assert.equal(allAfter.indexOf('배송 검증') < allAfter.indexOf('무료 강의'), allHtml.indexOf('배송 검증') < allHtml.indexOf('무료 강의'));
    assert.equal((await post('/api/admin/shop/products/v/archive',{})).status,200);
    assert.equal((await post('/api/admin/shop/products/v/archive',{})).status,200);
    assert.equal(sqlite.prepare("SELECT status FROM products WHERE id='v'").get()?.status,'archived');
    assert.ok(sqlite.prepare("SELECT 1 FROM course_products WHERE course_id='c' AND product_id='v'").get());
    const patch=(path:string,status:string)=>worker.fetch(new Request('https://example.test'+path,{
      method:'PATCH',headers:{cookie,origin:'https://example.test','content-type':'application/json'},body:JSON.stringify({status}),
    }),env,ctx);
    assert.equal((await patch('/api/admin/shop/products/v/status','invalid')).status,400);
    assert.equal((await patch('/api/admin/shop/products/v/status','active')).status,200);
    const revived=sqlite.prepare("SELECT status,price,name FROM products WHERE id='v'").get()!;
    assert.equal(revived.status,'active');
    assert.equal(revived.price,1000);
    assert.equal(revived.name,'VOD 검증');
    assert.equal((await patch('/api/admin/lms/courses/f/status','archived')).status,200);
    assert.equal(sqlite.prepare("SELECT status FROM courses WHERE id='f'").get()?.status,'archived');
    assert.ok(sqlite.prepare("SELECT 1 FROM course_products WHERE course_id='c' AND product_id='v'").get());
    const courseList=await get('/admin/lms');assert.equal(courseList.status,200);
    const courseListHtml=await courseList.text();assert.match(courseListHtml,/강의 목록/);assert.match(courseListHtml,/유료 강의/);assert.match(courseListHtml,/무료 강의/);
    const filteredCourses=await (await get('/admin/lms?access=free&q='+encodeURIComponent('무료'))).text();
    assert.match(filteredCourses,/무료 강의/);assert.doesNotMatch(filteredCourses,/유료 강의/);
    const oldEditor=await get('/admin/shop/products/v');assert.equal(oldEditor.headers.get('location'),'/admin/lms/courses/c?from=shop');
    const previousStudents=await get('/admin/lms/courses/c?tab=students');
    assert.equal(previousStudents.headers.get('location'),'/admin/lms/learning?course=c');
    sqlite.prepare("UPDATE courses SET instructor='기존 강사',subject='기존 분류' WHERE id='c'").run();
    const editedCourse=await worker.fetch(new Request('https://example.test/api/admin/lms/courses/c',{
      method:'PATCH', headers:{cookie,origin:'https://example.test','content-type':'application/json'},
      body:JSON.stringify({title:'유료 강의 제목',slug:'paid-course',status:'published',access_type:'paid',sale_price:'1200',sale_status:'active'}),
    }),env,ctx);
    assert.equal(editedCourse.status,200);
    assert.equal(sqlite.prepare("SELECT instructor FROM courses WHERE id='c'").get()?.instructor,'기존 강사');
    assert.equal(sqlite.prepare("SELECT subject FROM courses WHERE id='c'").get()?.subject,'기존 분류');
    assert.equal(sqlite.prepare("SELECT price FROM products WHERE id='v'").get()?.price,1200);
    assert.equal(sqlite.prepare("SELECT count(*) AS count FROM course_products WHERE course_id='c'").get()?.count,1);
    const picker = await get('/admin/shop/products/new');
    assert.equal(picker.headers.get('location'), '/admin/shop');
    for (const type of ['physical','digital','service']) {
      assert.ok(allHtml.includes('id=admin-subnav-product-' + type));
    }
    assert.doesNotMatch(allHtml, /id=admin-subnav-shop-vod/);
    assert.ok(allHtml.indexOf('id=admin-subnav-product-physical') > allHtml.indexOf('id=admin-subnav-shop-orders'));
    assert.ok((await (await get('/admin/lms/learning')).text()).includes('수강생 관리'));
    assert.equal((await get('/admin/lms/enrollments')).headers.get('location'), '/admin/lms/learning');
    const newVod=await get('/admin/shop/products/new?type=vod');assert.equal(newVod.headers.get('location'),'/admin/lms/courses/new?from=shop');
    const vodEditor = await (await get('/admin/lms/courses/new?from=shop')).text();
    assert.match(vodEditor, /<h2>강의 등록<\/h2>/);
    // Access follows the sale price: an empty price means free, so paid registration only asks before opening it for free.
    assert.doesNotMatch(vodEditor, /name="access_type"/);
    assert.match(vodEditor, /name="sale_price"[^>]* placeholder="비우면 무료"/);
    assert.doesNotMatch(vodEditor, /name="sale_price"[^>]* required/);
    assert.match(vodEditor, /data-course-free-confirm="판매 가격이 없어 무료 강의로 공개됩니다\."/);
    assert.match(vodEditor, /href="?\/admin\/shop\?type=vod"?>강의 목록/);
    assert.doesNotMatch(vodEditor, /수강 방식 선택/);
    const freeEditor = await (await get('/admin/lms/courses/new?from=shop&access=free')).text();
    assert.match(freeEditor, /<h2>강의 등록<\/h2>/);
    assert.match(freeEditor, /name="sale_price"/);
    assert.doesNotMatch(freeEditor, /name="access_type"/);
    assert.match(freeEditor, /data-admin-server-navigation/);
    assert.doesNotMatch(freeEditor, /id=admin-subnav-lms(?: |>|&gt;)/);
    const editor=await (await get('/admin/lms/courses/new')).text();
    assert.match(editor,/<h2>강의 등록<\/h2>/);assert.match(editor,/href="?\/admin\/lms"?>강의 목록/);
    assert.doesNotMatch(editor,/name="access_type"|무료 수강/);
    assert.equal((editor.match(/role="tab"/g)||[]).length,2);
    assert.match(editor,/data-lesson-add>새 차시 추가/);
    const digital=await (await get('/admin/shop/products/new?type=digital')).text();assert.match(digital,/name="product_type" value="digital"/);
    assert.match(digital,/name="digital_file"/);
    const service=await (await get('/admin/shop/products/new?type=service')).text();assert.match(service,/name="product_type" value="no_shipping"/);
    assert.match(service,/서비스 제공 안내/);assert.doesNotMatch(service,/name="digital_file"|초기 재고/);
    const category='a'.repeat(32);
    const secondCategory = 'b'.repeat(32);
    sqlite.prepare("INSERT INTO product_categories(id,name,slug,enabled,sort_order,created_at,updated_at) VALUES(?,?,?,1,0,1,1)").run(category,'교재 테스트','books-test');
    sqlite.prepare("INSERT INTO product_categories(id,name,slug,enabled,sort_order,created_at,updated_at) VALUES(?,?,?,1,0,1,1)").run(secondCategory,'자료 테스트','materials-test');
    const vodCategory=await post('/api/admin/shop/categories',{name:'vod 시험 분류',slug:'vod-test',description:'',sortOrder:0,catalogType:'vod'});
    assert.equal(vodCategory.status,201);
    const {id:vodCategoryId}=await vodCategory.json() as {id:string};
    const physicalCategories=await (await get('/admin/shop/categories?type=physical')).text();
    assert.match(physicalCategories,/교재 테스트/);
    assert.doesNotMatch(physicalCategories,/vod 시험 분류/);
    assert.match(await (await get('/admin/shop/categories?type=vod')).text(),/vod 시험 분류/);
    const physicalWithVodCategory=await post('/api/admin/shop/products',{name:'배송 검증',slug:'wrong-category',price:1000,stock_quantity:1,product_type:'physical',status:'draft',category_ids:[vodCategoryId]});
    assert.equal(physicalWithVodCategory.status,400);
    assert.equal((await physicalWithVodCategory.json() as {error:string}).error,'invalid_categories');

    const newCourseBody={title:'차시 포함 강의',status:'draft',access_type:'paid',sale_status:'draft',sale_price:'1200',category_ids:[vodCategoryId]};
    const invalidLesson=await post('/api/admin/lms/courses',{...newCourseBody,lesson:{title:'',sort_order:'1',status:'draft',video_provider:'none'}});
    assert.equal(invalidLesson.status,400);
    assert.equal(sqlite.prepare("SELECT 1 FROM courses WHERE title='차시 포함 강의'").get(),undefined);
    const withLesson=await post('/api/admin/lms/courses',{...newCourseBody,lessons:[
      {title:'첫 차시',sort_order:'1',status:'draft',video_provider:'none',
        quiz:{title:'차시 확인 퀴즈',status:'draft',pass_percent:70,question_count:1}},
      {title:'둘째 차시',sort_order:'2',status:'published',video_provider:'none'},
    ]});
    assert.equal(withLesson.status,201);
    const {id:newCourseId}=await withLesson.json() as {id:string};
    assert.deepEqual(sqlite.prepare("SELECT title FROM lessons WHERE course_id=? ORDER BY sort_order").all(newCourseId).map(row=>row.title),['첫 차시','둘째 차시']);
    assert.equal(sqlite.prepare('SELECT a.title FROM lesson_assessments a JOIN lessons l ON l.id=a.lesson_id WHERE l.course_id=?').get(newCourseId)?.title,'차시 확인 퀴즈');
    assert.equal(sqlite.prepare(`SELECT category_id FROM product_category_assignments a JOIN course_products cp ON cp.product_id=a.product_id
      WHERE cp.course_id=?`).get(newCourseId)?.category_id,vodCategoryId);
    const createProductPage = await get('/admin/shop/products/new?type=digital');
    assert.match(await createProductPage.text(), /data-rich-editor[\s\S]*?name=description/);
    const form=new FormData();
    for(const [key,value] of Object.entries({name:'카탈로그 PDF 검증',sku:'DL-TEST-929',price:'15000',stock_quantity:'0',product_type:'digital',status:'active',category_ids:category,duration_days:'30'}))form.set(key,value);
    form.append('category_ids', secondCategory);
    const create=()=>worker.fetch(new Request('https://example.test/api/admin/shop/products',{method:'POST',headers:{cookie,origin:'https://example.test'},body:form}),env,ctx);
    assert.equal((await create()).status,400);
    assert.equal(files.size,0);
    form.set('description', '<p><strong>자료 소개</strong></p><ul><li>연습 문제</li></ul><script>blocked()</script>');
    form.set('digital_file',new File(['%PDF-1.4'], 'worksheet.pdf', {type:'application/pdf'}));
    const created=await create();
    assert.equal(created.status,201,await created.clone().text());
    const {id}=await created.json() as {id:string};
    assert.equal(files.size,1);
    assert.deepEqual(sqlite.prepare('SELECT category_id FROM product_category_assignments WHERE product_id=? ORDER BY category_id').all(id).map(row => row.category_id), [category, secondCategory]);
    const product = sqlite.prepare('SELECT slug,description FROM products WHERE id=?').get(id)!;
    assert.equal(product.description, '<p><strong>자료 소개</strong></p><ul><li>연습 문제</li></ul>');
    const editProductPage = await get('/admin/shop/products/' + id);
    const digitalEditor = await editProductPage.text();
    assert.match(digitalEditor, /data-rich-editor[\s\S]*?name=description/);
    assert.match(digitalEditor, /id="digital-file" name="file"[^>]*form="product-download-form"/);
    const storefront = await get('/shop/' + product.slug);
    assert.match(await storefront.text(), /<div class="shop-product-description"><p><strong>자료 소개<\/strong><\/p>/);
    assert.equal(sqlite.prepare('SELECT duration_days FROM product_digital_details WHERE product_id=?').get(id)?.duration_days,30);
    const savedList=await (await get('/admin/shop?product='+id+'&created=1')).text();
    assert.match(savedList,/data-product-created/);assert.match(savedList,/카탈로그 PDF 검증/);assert.doesNotMatch(savedList,/배송 검증/);
    const filtered=await (await get('/admin/shop?type=digital&sale=active&category='+category+'&q=DL-TEST-929&sort=price_asc')).text();
    assert.match(filtered,/카탈로그 PDF 검증/);assert.doesNotMatch(filtered,/배송 검증|data-admin-order-toggle/);
    sqlite.exec(`UPDATE site_settings SET setting_value='["dashboard","users","lms"]' WHERE setting_key='enabled_modules'`);
    assert.equal((await get('/admin/lms')).status,200);
    const freeOnlyEditor=await (await get('/admin/lms/courses/new')).text();
    assert.match(freeOnlyEditor, /href=\/admin\/lms\/courses\/new aria-current=page/);
    // Without the shop module there is no sale price, so new courses are free.
    assert.doesNotMatch(freeOnlyEditor,/name="sale_price"|name="access_type"|data-course-free-confirm/);
    assert.equal((await get('/admin/shop')).status,404);
    sqlite.exec(`UPDATE site_settings SET setting_value='["dashboard","modules","settings","cases","shop-lms"]' WHERE setting_key='enabled_modules'`);
    const legacyConfig = await (await get('/api/admin/modules')).json() as { modules: string[] };
    assert.deepEqual(legacyConfig.modules, ['dashboard', 'modules', 'settings', 'cases']);
    const savedModules = await post('/api/admin/modules', { modules: ['media', 'shop', 'users', 'lms', 'shop-lms'] });
    assert.equal(savedModules.status, 200);
    const settingsPage = await (await get('/admin/modules')).text();
    assert.doesNotMatch(settingsPage, /value="shop-lms"/);
    const invalidModules = await post('/api/admin/modules', { modules: ['shop'] });
    assert.equal(invalidModules.status, 400);
    const invalidResponse = await invalidModules.json() as { error: string; message: string };
    assert.equal(invalidResponse.error, 'invalid_module_configuration');
    assert.match(invalidResponse.message, /판매 관리.*미디어.*필요/);
    const storedModules = sqlite.prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'enabled_modules'").get()?.setting_value;
    assert.deepEqual(JSON.parse(String(storedModules)), ['dashboard', 'modules', 'settings', 'cases', 'media', 'shop', 'users', 'lms']);
    const visibleModules = ['media', 'shop', 'users', 'lms'];
    assert.equal((await post('/api/admin/modules', { modules: visibleModules, productMenuTypes: ['digital'] })).status, 200);
    const scopedMenus = await (await get('/admin/shop')).text();
    assert.match(scopedMenus, /id=admin-subnav-product-digital/);
    assert.doesNotMatch(scopedMenus, /id=admin-subnav-product-(physical|service)/);
    assert.match(scopedMenus, /id=admin-subnav-product-vod/);
    const preferences = await (await get('/admin/modules')).text();
    const configurationForm = preferences.match(/<form data-admin-modules>([\s\S]*?)<\/form>/)?.[1] ?? '';
    assert.equal((configurationForm.match(/class="module-grid"/g) ?? []).length, 1);
    const rows = [...configurationForm.matchAll(/<input[^>]*name="(?:modules|productMenuTypes)" value="([^"]+)"/g)].map(match => match[1]);
    const shop = rows.indexOf('shop');
    assert.ok(shop >= 0);
    assert.deepEqual(rows.slice(shop, shop + 6), ['shop', 'booking', 'physical', 'digital', 'service', 'lms']);
    for (const [label, description] of [
      ['배송 상품', '배송이 필요한 상품'],
      ['다운로드 상품', '구매 후 내려받는 파일'],
      ['서비스', '배송 없이 제공하는 서비스'],
    ]) {
      assert.match(configurationForm, new RegExp(`<strong>${label}</strong>\\s*<small>[^<]*${description}</small>`));
    }
    assert.match(preferences, /name="productMenuTypes" value="digital" checked/);
    assert.doesNotMatch(preferences, /name="productMenuTypes" value="physical" checked/);
    assert.equal((await post('/api/admin/modules', { modules: visibleModules, productMenuTypes: ['unknown'] })).status, 400);
    sqlite.exec(`INSERT INTO courses(id,slug,title,status,access_type,created_at,updated_at)
      VALUES('package-course','package-course','패키지 두 번째 강의','published','paid',1,1);
      INSERT INTO course_products(course_id,product_id,created_at) VALUES('package-course','v',1);`);
    const packageList = await (await get('/admin/shop/passes?q=VOD')).text();
    assert.match(packageList, /href="\/admin\/shop\/passes\/v"/);
    assert.doesNotMatch(await (await get('/admin/shop?type=vod&q=VOD')).text(), /\/products\/v\?type=vod/);
    assert.equal((await get('/admin/shop/products/v?type=vod')).headers.get('location'), '/admin/shop/passes/v');
    assert.equal((await get('/admin/shop/products/v?type=vod&details=1')).headers.get('location'), '/admin/shop/passes/v');
    const packagePage = await get('/admin/shop/passes/v');
    assert.equal(packagePage.status, 200);
    const packageHtml = await packagePage.text();
    assert.match(packageHtml, /name="name"\s+value="VOD 검증"/);
    assert.match(packageHtml, /<h3>포함 강의<\/h3>/);
    assert.match(packageHtml, /href="?\/admin\/lms\/courses\/c\?from=shop&amp;tab=lessons"?>유료 강의/);
    assert.match(packageHtml, /href="?\/admin\/lms\/courses\/package-course\?from=shop&amp;tab=lessons"?>패키지 두 번째 강의/);
    const savedPackage = await worker.fetch(new Request('https://example.test/api/admin/shop/products/v', {
      method: 'PATCH',
      headers: { cookie, origin: 'https://example.test', 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'VOD 검증', slug: 'vod-item', price: 19900, status: 'active', stock_quantity: 0, product_type: 'digital' }),
    }), env, ctx);
    assert.equal(savedPackage.status, 200, await savedPackage.clone().text());
    assert.deepEqual({ ...sqlite.prepare("SELECT price,catalog_type FROM products WHERE id='v'").get() }, { price: 19900, catalog_type: 'vod' });
    assert.equal(sqlite.prepare("SELECT COUNT(*) count FROM course_products WHERE product_id='v'").get()?.count, 2);
    sqlite.exec(`DELETE FROM course_products WHERE course_id='package-course' AND product_id='v';
      INSERT INTO products(id,slug,name,price,catalog_type,created_at,updated_at) VALUES('second-vod','second-vod','같은 강의의 별도 상품',20000,'digital',1,1),
        ('third-vod','third-vod','공유 강의의 추가 상품',21000,'digital',1,1);
      INSERT INTO course_products(course_id,product_id,created_at) VALUES('c','second-vod',1),('c','third-vod',1);`);
    const sharedCourseProduct = await get('/admin/shop/products/second-vod?type=vod');
    assert.equal(sharedCourseProduct.status, 200);
    assert.match(await sharedCourseProduct.text(), /name="name"\s+value="같은 강의의 별도 상품"/);

    const disableLms = await post('/api/admin/modules', { modules: ['media', 'shop', 'users'] });
    assert.equal(disableLms.status, 200);
    assert.equal((await get('/admin/lms')).status, 404);
    assert.equal((await get('/admin/shop')).status, 200);
    const shopOnly = await (await get('/admin/shop')).text();
    assert.match(shopOnly, /id=admin-subnav-product-digital/);
    assert.doesNotMatch(shopOnly, /id=admin-subnav-product-(vod|physical|service)/);
    assert.equal((await post('/api/admin/modules', { modules: ['media', 'shop', 'users'], productMenuTypes: [] })).status, 200);
    const noTypeMenus = await (await get('/admin/shop')).text();
    assert.doesNotMatch(noTypeMenus, /id=admin-subnav-product-(physical|digital|service)/);
    assert.match(noTypeMenus, /id=admin-subnav-shop-orders/);
  }finally{close();}
});
