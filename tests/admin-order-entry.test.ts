import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { Hono } from 'hono';
import { memoryD1 } from './support/sqlite.ts';
import worker from '../src/index.ts';
import { issueAdminSession } from '../src/security.ts';
import { orderEntryErrors } from '../src/modules/shop/admin-order-entry.ts';
import { ADMIN_CLIENT_JS } from '../src/admin/client.ts';
import type { AppEnv } from '../src/types.ts';

const user='a'.repeat(32),product='b'.repeat(32),course='c'.repeat(32),orphan='e'.repeat(32),requestId='d'.repeat(32);
const valid={requestId,userId:user,productId:product,entryType:'external_paid',amount:'15000',starts_at:'',expires_at:'',reason:'계좌이체 입금 확인'};

test('order entry validation reports each invalid field in Korean',()=>{
  assert.deepEqual(orderEntryErrors(valid),{});
  assert.deepEqual(Object.keys(orderEntryErrors({...valid,userId:'',productId:'x',reason:' '})).sort(),['member','product','reason']);
  assert.match(orderEntryErrors({...valid,entryType:'complimentary',amount:'100'}).amount!,/0원/);
  assert.match(orderEntryErrors({...valid,amount:'0'}).amount!,/1원 이상/);
  assert.match(orderEntryErrors({...valid,amount:'1.5'}).amount!,/정수/);
  assert.match(orderEntryErrors({...valid,starts_at:'2026-12-02T10:00',expires_at:'2026-12-01T10:00'}).period!,/이후/);
  assert.match(orderEntryErrors({...valid,expires_at:'2000-01-01T00:00'}).period!,/이후/);
  assert.match(orderEntryErrors({...valid,starts_at:'tomorrow'}).period!,/날짜/);
  assert.match(orderEntryErrors({...valid,starts_at:'2026-12-01T10:00:30'}).period!,/날짜/);
  assert.ok(orderEntryErrors({...valid,requestId:'bad'}).form);
});

test('admin client script with the order entry enhancement parses',()=>{
  assert.ok(ADMIN_CLIENT_JS.includes('[data-order-entry]'));
  assert.doesNotThrow(()=>new Function(ADMIN_CLIENT_JS));
});

test('product search starts empty, shows matches, and keeps the selected product visible', () => {
  const start = ADMIN_CLIENT_JS.indexOf('  const filterProducts = () => {');
  const stop = ADMIN_CLIENT_JS.indexOf("  filter?.addEventListener('input', filterProducts);", start);
  assert.ok(start > 0 && stop > start);
  const filter = { value: '' };
  const noResults = { hidden: true };
  const pass = { dataset: { search: '강의 수강권 sat reading' }, hidden: true, input: { checked: false } };
  const other = { dataset: { search: 'ielts 입문반' }, hidden: true, input: { checked: false } };
  const update = vm.runInNewContext(ADMIN_CLIENT_JS.slice(start, stop) + 'filterProducts', {
    filter, form: {}, all: () => [pass, other], one: (selector: string, option?: typeof pass) => selector === 'input' ? option?.input : noResults,
  }) as () => void;
  update();
  assert.deepEqual([pass.hidden, other.hidden, noResults.hidden], [true, true, true]);
  filter.value = '  SAT Reading  ';
  update();
  assert.deepEqual([pass.hidden, other.hidden, noResults.hidden], [false, true, true]);
  pass.input.checked = true;
  filter.value = '';
  update();
  assert.deepEqual([pass.hidden, other.hidden, noResults.hidden], [false, true, true]);
  filter.value = '없는 강의';
  update();
  assert.deepEqual([pass.hidden, other.hidden, noResults.hidden], [false, true, false]);
});

test('manual order page renders steps, member APIs, and preserves input on failure',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    sqlite.exec(`INSERT INTO users(id,email,name,created_at,updated_at) VALUES('${user}','member@example.test','김"회원<b>',1,1);
      INSERT INTO products(id,slug,name,price,stock_quantity,catalog_type,created_at,updated_at) VALUES('${product}','vod','영어 VOD',15000,0,'digital',1,1),('${orphan}','orphan','강의 없는 VOD',9000,0,'digital',1,1);
      UPDATE products SET catalog_type='vod';
      INSERT INTO courses(id,slug,title,status,duration_days,created_at,updated_at) VALUES('${course}','course','기초 회화','published',90,1,1);
      INSERT INTO course_products(course_id,product_id,created_at) VALUES('${course}','${product}',1);
      INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules','["dashboard","users","media","shop","lms"]',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
      INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','fixture','fixture',1,'super_admin','active',1),('viewer','fixture','fixture',1,'viewer','active',1);`);
    const env={DB:db,STORAGE:{} as R2Bucket,SESSION_HASH_SALT:'test',DATA_ENCRYPTION_KEY:'test'};
    const ctx={waitUntil(){},passThroughOnException(){}} as ExecutionContext;
    async function cookie(username:string){const app=new Hono<AppEnv>();app.get('/',async c=>{await issueAdminSession(c,username);return c.text('ok')});const r=await app.fetch(new Request('https://example.test/'),env,ctx);return r.headers.get('set-cookie')!.split(';')[0];}
    const admin=await cookie('admin'),viewer=await cookie('viewer');
    const request=(path:string,init:RequestInit={})=>worker.fetch(new Request('https://example.test'+path,init),env,ctx);

    const page=await (await request('/admin/shop/orders/new',{headers:{cookie:admin}})).text();
    for(const text of ['회원','상품','결제 구분','이용 기간','등록 사유','등록 요약','15,000원','기본 90일','연결된 강의 없음'])assert.ok(page.includes(text),text);
    assert.ok(page.includes('form="order-entry-form"'));
    assert.match(page, /aria-label="상품명 또는 강의명으로 찾기"[^>]*data-product-filter/);
    assert.match(page, /data-search="영어 vod 기초 회화" hidden/);
    assert.match(page, /class="order-entry-product-courses">기초 회화<\/span>/);
    assert.match(page,new RegExp(`value="${orphan}"\\s+disabled`));

    assert.equal((await request('/api/admin/commerce/members?q=member',{headers:{cookie:viewer}})).status,403);
    const search=await (await request("/api/admin/commerce/members?q=member",{headers:{cookie:admin}})).json() as {members:{id:string}[]};
    assert.deepEqual(search.members.map(m=>m.id),[user]);
    for (let i = 0; i < 12; i++) {
      sqlite.prepare("INSERT INTO users(id,email,name,created_at,updated_at) VALUES(?,?,?,1,1)").run((100 + i).toString(16).padStart(32, '0'), 'page' + i + '@example.test', '목록 시험 ' + i);
    }
    assert.equal((await request('/api/admin/lms/member-picker',{headers:{cookie:viewer}})).status,403);
    const first = await (await request('/api/admin/lms/member-picker',{headers:{cookie:admin}})).json() as { members: {id:string}[]; nextPage: number };
    const second = await (await request('/api/admin/lms/member-picker?page=2',{headers:{cookie:admin}})).json() as { members: {id:string}[]; nextPage: number | null };
    assert.equal(first.members.length,10);
    assert.equal(first.nextPage,2);
    assert.equal(second.members.length,3);
    assert.equal(second.nextPage,null);
    assert.equal(new Set([...first.members,...second.members].map(member=>member.id)).size,13);
    const noGrants=await (await request(`/api/admin/commerce/members/${user}`,{headers:{cookie:admin}})).json() as {grants:unknown[]};
    assert.deepEqual(noGrants.grants,[]);
    assert.equal((await request('/api/admin/commerce/members/nope',{headers:{cookie:admin}})).status,400);

    const searchPage=await (await request('/admin/shop/orders/new?q=member',{headers:{cookie:admin}})).text();
    assert.ok(searchPage.includes('data-name="김&quot;회원&lt;b&gt;"'),'member data attributes must be escaped');

    const failed=await request('/admin/shop/orders/new',{method:'POST',headers:{cookie:admin,origin:'https://example.test'},body:new URLSearchParams({...valid,entryType:'complimentary',amount:'500',reason:'이벤트 제공 메모'})});
    assert.equal(failed.status,400);
    const failedHtml=await failed.text();
    assert.ok(failedHtml.includes('role="alert"'));
    assert.ok(failedHtml.includes('무료 제공은 0원으로 등록합니다.'));
    assert.ok(failedHtml.includes('이벤트 제공 메모'),'reason is preserved');
    assert.match(failedHtml,new RegExp(`value="${product}"\\s+checked`),'product stays selected');
    assert.ok(failedHtml.includes(`name="requestId" value="${requestId}"`),'request id is reused for an idempotent retry');
    assert.ok(failedHtml.includes(`name="userId" value="${user}"`));
    assert.equal(sqlite.prepare('SELECT count(*) n FROM orders').get()!.n,0);

    const created=await request('/admin/shop/orders/new',{method:'POST',headers:{cookie:admin,origin:'https://example.test'},body:new URLSearchParams(valid)});
    assert.equal(created.status,303,await created.text());
    const grants=await (await request(`/api/admin/commerce/members/${user}`,{headers:{cookie:admin}})).json() as {grants:{courseId:string;title:string}[]};
    assert.deepEqual(grants.grants.map(g=>[g.courseId,g.title]),[[course,'기초 회화']]);
    const selectedPage=await (await request(`/admin/shop/orders/new?userId=${user}`,{headers:{cookie:admin}})).text();
    assert.ok(selectedPage.includes('이용 중인 수강권 1건'));
    assert.ok(selectedPage.includes(`data-course-id="${course}"`));

    const shippingOrder = 'f'.repeat(32);
    sqlite.prepare(`INSERT INTO orders(id,order_number,user_id,workflow_status,status,total_amount,created_at,updated_at)
      VALUES(?,'ORD-SHIP',?,'paid','paid',25000,2,2)`).run(shippingOrder, user);
    const addItem = sqlite.prepare(`INSERT INTO order_items(id,order_id,product_name,unit_price,quantity,requires_shipping)
      VALUES(?,?,?,100,?,1)`);
    for (const [index, title] of ['수학 워크북', '기출 해설집', '모의고사', '추가 상품'].entries()) {
      addItem.run('shipping-' + index, shippingOrder, title, index + 1);
    }
    const searchOrder = async (query: string, session = admin) => {
      const response = await request('/admin/shop/orders?q=' + encodeURIComponent(query), { headers: { cookie: session } });
      assert.equal(response.status, 200);
      return response.text();
    };
    const digitalOrder = sqlite.prepare("SELECT order_number FROM orders WHERE id<>?").get(shippingOrder)?.order_number;
    const digitalOrderHtml = await searchOrder('영어 VOD');
    assert.match(digitalOrderHtml, /<th class="admin-title-cell">주문 상품<\/th>/);
    assert.match(digitalOrderHtml, /<td data-label="주문 상품" class="admin-title-cell">/);
    assert.match(digitalOrderHtml, /<th class="order-list-amount">결제 금액<\/th>/);
    assert.match(digitalOrderHtml, /<td data-label="결제 금액" class="admin-number order-list-amount">/);
    assert.match(digitalOrderHtml, /<strong>영어 VOD <span class="muted">× 1<\/span><\/strong>/);
    assert.ok(digitalOrderHtml.includes(`<small class="order-list-number">${digitalOrder}</small>`));
    assert.equal((digitalOrderHtml.split('<tbody>').at(-1)!.match(/>결제 완료<\/span>/g) ?? []).length, 1);
    assert.doesNotMatch(digitalOrderHtml, /data-order-transition/);

    const shippingHtml = await searchOrder('추가 상품');
    assert.match(shippingHtml, /수학 워크북 <span class="muted">× 1/);
    assert.match(shippingHtml, /기출 해설집 <span class="muted">× 2/);
    assert.match(shippingHtml, /외 1개 상품/);
    assert.match(shippingHtml, /data-list-status[^]*?<option value=preparing/);
    assert.doesNotMatch(await searchOrder('수학 워크북', viewer), /data-list-status|data-admin-select-all/);

    const moved = await request('/api/admin/shop/orders/' + shippingOrder + '/transition', {
      method: 'POST', headers: { cookie: admin, origin: 'https://example.test', 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'preparing' }),
    });
    assert.equal(moved.status, 200, await moved.clone().text());
    assert.match(await searchOrder('수학 워크북'), /#order-fulfillment"?>운송장 등록/);
  }finally{close();}
});
