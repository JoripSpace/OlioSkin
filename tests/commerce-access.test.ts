import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryD1 } from './support/sqlite.ts';
import { adminOrderInput, createAdminOrder } from '../src/modules/shop/admin-orders.ts';
import { grantCourseEnrollmentsForOrder, grantEnrollment, updateLessonProgress } from '../src/modules/lms/service.ts';
import { readLearningAccess, revokeOrderAccess, changeGrant } from '../src/modules/lms/grants.ts';
import { canLearn } from '../src/modules/lms/access.ts';
import { courseSalePlan } from '../src/modules/lms/sales.ts';
import { createCheckout } from '../src/modules/shop/service.ts';
import { Hono } from 'hono';
import worker from '../src/index.ts';
import { issueAdminSession } from '../src/security.ts';
import type { AppEnv } from '../src/types.ts';

const user='a'.repeat(32),product='b'.repeat(32),course='c'.repeat(32);
function fixture(sqlite:ReturnType<typeof memoryD1>['sqlite']){
  sqlite.exec(`INSERT INTO users(id,email,name,created_at,updated_at) VALUES('${user}','member@example.test','회원',1,1);
    INSERT INTO products(id,slug,name,price,stock_quantity,catalog_type,created_at,updated_at) VALUES('${product}','vod','VOD',100,0,'digital',1,1);
    INSERT INTO courses(id,slug,title,status,duration_days,created_at,updated_at) VALUES('${course}','course','강의','published',30,1,1);
    INSERT INTO course_products(course_id,product_id,created_at) VALUES('${course}','${product}',1);
    INSERT INTO lessons(id,course_id,title,status,created_at,updated_at) VALUES('lesson','${course}','차시','published',1,1);`);
}
function order(requestId='d'.repeat(32),starts=Date.now()-1000,ends=Date.now()+86400000){return adminOrderInput({requestId,userId:user,productId:product,entryType:'complimentary',amount:0,reason:'테스트 제공',starts_at:starts,expires_at:ends})!;}

test('product parent owns exactly one subtype and rejects mismatched children',()=>{
  const {sqlite,close}=memoryD1();try{
    fixture(sqlite);
    assert.equal(sqlite.prepare('SELECT catalog_type FROM products WHERE id=?').get(product)!.catalog_type,'vod');
    assert.equal(sqlite.prepare('SELECT count(*) n FROM product_vod_details').get()!.n,1);
    assert.equal(sqlite.prepare('SELECT count(*) n FROM product_digital_details').get()!.n,0);
    assert.throws(()=>sqlite.prepare('INSERT INTO product_physical_details(product_id) VALUES(?)').run(product),/product_subtype_mismatch/);
  }finally{close();}
});
test('manual order is atomic, replay safe, and grants fixed periods without a PG call',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    fixture(sqlite);const input=order();
    const first=await createAdminOrder(db,'test-key',input,'admin');assert.equal(first.status,201);
    const second=await createAdminOrder(db,'test-key',input,'admin');assert.equal(second.status,200);assert.equal(first.body.id,second.body.id);
    assert.equal(sqlite.prepare('SELECT count(*) n FROM orders').get()!.n,1);
    assert.equal((await createAdminOrder(db,'test-key',{...input,reason:'changed reason'},'admin')).status,409);
    await grantCourseEnrollmentsForOrder(db,first.body.id!,'event');
    await grantCourseEnrollmentsForOrder(db,first.body.id!,'event');
    assert.equal(sqlite.prepare('SELECT count(*) n FROM course_access_grants').get()!.n,1);
    const grant=sqlite.prepare('SELECT starts_at,expires_at FROM course_access_grants').get()!;
    assert.equal(grant.starts_at,input.startsAt);assert.equal(grant.expires_at,input.expiresAt);
    assert.ok(canLearn(await readLearningAccess(db,user,course)));
  }finally{close();}
});
test('refund revokes only its order and replay cannot restore refunded access',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    fixture(sqlite);const first=await createAdminOrder(db,'test',order(),'admin');
    const second=await createAdminOrder(db,'test',order('e'.repeat(32)),'admin');
    await grantCourseEnrollmentsForOrder(db,first.body.id!,'event1');await grantCourseEnrollmentsForOrder(db,second.body.id!,'event2');
    assert.equal(sqlite.prepare('SELECT count(*) n FROM enrollments').get()!.n,1);
    sqlite.prepare("UPDATE payments SET status='refunded' WHERE order_id=?").run(first.body.id!);
    sqlite.prepare("UPDATE orders SET workflow_status='refunded' WHERE id=?").run(first.body.id!);
    await revokeOrderAccess(db,first.body.id!,'refund1');await revokeOrderAccess(db,first.body.id!,'refund1');
    assert.ok(canLearn(await readLearningAccess(db,user,course)));
    await grantCourseEnrollmentsForOrder(db,first.body.id!,'replayed-paid');
    assert.equal(sqlite.prepare("SELECT count(*) n FROM course_access_grants WHERE status='active'").get()!.n,1);
    await revokeOrderAccess(db,second.body.id!,'refund2');
    assert.equal(canLearn(await readLearningAccess(db,user,course)),false);
    assert.equal(sqlite.prepare('SELECT count(*) n FROM course_access_history').get()!.n,2);
  }finally{close();}
});
test('gaps between grants do not permit watching or saving progress',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    fixture(sqlite);const now=Date.now();
    await grantEnrollment(db,user,course,'admin','old','admin',null,null,{startsAt:now-5000,expiresAt:now-1000});
    await grantEnrollment(db,user,course,'admin','future','admin',null,null,{startsAt:now+86400000,expiresAt:now+172800000});
    assert.equal(canLearn(await readLearningAccess(db,user,course)),false);
    assert.equal((await updateLessonProgress(db,user,course,'lesson',true,0)).status,403);
    const g=sqlite.prepare("SELECT id FROM course_access_grants WHERE source_id='future'").get()!;
    assert.equal((await changeGrant(db,String(g.id),'admin','기간 변경',now-1000,now+10000,'active')).status,200);
    assert.ok(canLearn(await readLearningAccess(db,user,course)));
    assert.equal((await changeGrant(db,String(g.id),'admin','기간 오류',now+2000,now+1000,'active')).status,400);
  }finally{close();}
});
test('paid course sale plan creates a shared parent and a VOD child atomically',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    fixture(sqlite);
    const plan=await courseSalePlan(db,{title:'새 강의',description:'설명',imageKey:'',productId:'',accessType:'paid'},{sale_price:'20000',sale_status:'active'});
    assert.ok(!plan.error);await db.batch([...plan.statements!,db.prepare('INSERT INTO course_products(course_id,product_id,created_at) VALUES(?,?,?)').bind(course,plan.productId!,1)]);
    const p=sqlite.prepare('SELECT price,catalog_type,requires_shipping FROM product_catalog WHERE id=?').get(plan.productId!)!;
    assert.equal(p.price,20000);assert.equal(p.catalog_type,'vod');assert.equal(p.requires_shipping,0);
    assert.equal(sqlite.prepare('SELECT count(*) n FROM product_vod_details WHERE product_id=?').get(plan.productId!)!.n,1);
    assert.equal(adminOrderInput({...order(),requestId:'bad',starts_at:0,expires_at:1}),null);
  }finally{close();}
});

test('VOD checkout requires membership and snapshots content without consuming physical stock',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    fixture(sqlite);
    sqlite.exec(`UPDATE products SET status='active';
      INSERT INTO shop_payment_provider_configs(provider,display_name,enabled,status,created_at,updated_at) VALUES('manual','무통장',1,'configured',1,1) ON CONFLICT(provider) DO UPDATE SET enabled=1,status='configured';
      INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('shop_bank_name','테스트은행',1),('shop_bank_account','test-account',1),('shop_bank_holder','테스트',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
      INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('shop_operating_status','open',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value='open';`);
    const env={DB:db,DATA_ENCRYPTION_KEY:'test-key'} as AppEnv['Bindings'];
    const input={items:[{productId:product,quantity:1}],customer:{name:'회원',email:'member@example.test',phone:'01012345678',postalCode:'',address:'',addressDetail:''},paymentProvider:'manual'};
    assert.equal((await createCheckout(env,null,input,'guest-request-key-123','guest')).status,401);
    const result=await createCheckout(env,user,input,'member-request-key-123');assert.equal(result.status,201,JSON.stringify(result.body));
    assert.equal(sqlite.prepare('SELECT count(*) n FROM order_item_course_snapshots').get()!.n,1);
    assert.equal(sqlite.prepare('SELECT count(*) n FROM inventory_reservations').get()!.n,0);
    assert.equal(sqlite.prepare('SELECT stock_quantity FROM products WHERE id=?').get(product)!.stock_quantity,0);
  }finally{close();}
});

test('new admin flows enforce login, roles and same-origin writes',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    fixture(sqlite);
    sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules','["dashboard","users","media","shop","lms"]',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
      INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','fixture','fixture',1,'super_admin','active',1),('viewer','fixture','fixture',1,'viewer','active',1);`);
    const env={DB:db,STORAGE:{} as R2Bucket,SESSION_HASH_SALT:'test',DATA_ENCRYPTION_KEY:'test'};
    const ctx={waitUntil(){},passThroughOnException(){}} as ExecutionContext;
    async function cookie(username:string){const app=new Hono<AppEnv>();app.get('/',async c=>{await issueAdminSession(c,username);return c.text('ok')});const r=await app.fetch(new Request('https://example.test/'),env,ctx);return r.headers.get('set-cookie')!.split(';')[0];}
    const admin=await cookie('admin'),viewer=await cookie('viewer');
    const request=(path:string,init:RequestInit={})=>worker.fetch(new Request('https://example.test'+path,init),env,ctx);
    sqlite.prepare("UPDATE products SET status='active' WHERE id=?").run(product);
    const productPage=await request('/shop/vod');
    assert.equal(productPage.status,200);
    const productHtml=await productPage.text();
    assert.ok(productHtml.includes('action="/cart/items"'));
    assert.ok(!productHtml.includes('현재 품절입니다.'));
    assert.equal((await request('/api/admin/shop/admin-orders',{method:'POST',headers:{origin:'https://example.test','content-type':'application/json'},body:JSON.stringify(order())})).status,401);
    assert.equal((await request('/admin/lms/access',{headers:{cookie:viewer}})).status,403);
    assert.equal((await request('/admin/shop/orders/new',{headers:{cookie:admin}})).status,200);
    const initialAccess = await request('/admin/lms/access',{headers:{cookie:admin}});
    assert.equal(initialAccess.status,200);
    const initialAccessHtml = await initialAccess.text();
    assert.match(initialAccessHtml,/회원 찾기/);
    assert.match(initialAccessHtml,/class="[^"]*access-member-search"/);
    assert.match(initialAccessHtml,/type="search" name="q"/);
    assert.doesNotMatch(initialAccessHtml,/access-rights-title|name="courseId"/);
    const selectedAccess = await request('/admin/lms/access?userId='+user+'&q='+encodeURIComponent('member@example.test'),{headers:{cookie:admin}});
    assert.equal(selectedAccess.status,200);
    const selectedAccessHtml = await selectedAccess.text();
    assert.match(selectedAccessHtml,/access-rights-title/);
    assert.match(selectedAccessHtml,/name="courseId"/);
    assert.match(selectedAccessHtml,/data-access-dialog="new"/);
    assert.doesNotMatch(selectedAccessHtml,/access-search-results/);
    assert.equal((await request('/admin/lms/access',{method:'POST',headers:{cookie:admin,origin:'https://evil.test'},body:new URLSearchParams({action:'grant'})})).status,403);
    assert.equal((await request('/api/admin/shop/admin-orders',{method:'POST',headers:{cookie:viewer,origin:'https://example.test','content-type':'application/json'},body:JSON.stringify(order())})).status,403);
    assert.equal(sqlite.prepare('SELECT count(*) n FROM orders').get()!.n,0);
    const formHtml=await (await request('/admin/shop/orders/new?userId='+user,{headers:{cookie:admin}})).text();
    const renderedRequestId=formHtml.match(/name="requestId" value="([a-f0-9]{32})"/)?.[1];
    assert.ok(renderedRequestId,'native form must preserve the request ID without a trailing slash');
    assert.ok(formHtml.includes(`name="userId" value="${user}"`));
    const native=await request('/admin/shop/orders/new',{method:'POST',headers:{cookie:admin,origin:'https://example.test'},body:new URLSearchParams({requestId:renderedRequestId,userId:user,productId:product,entryType:'complimentary',amount:'0',starts_at:'',expires_at:'',reason:'native form test'})});
    assert.equal(native.status,303,await native.text());
    assert.equal(sqlite.prepare('SELECT count(*) n FROM orders').get()!.n,1);
    const detail=await request(native.headers.get('location')!,{headers:{cookie:admin}});
    assert.equal(detail.status,200);
    const detailHtml=await detail.text();
    assert.ok(detailHtml.includes('무료 제공'));
    assert.ok(detailHtml.includes('수강 권한 관리'));
    assert.ok(!detailHtml.includes('상품 준비 시작'));
  }finally{close();}
});
