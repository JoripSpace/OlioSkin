import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync,readdirSync } from 'node:fs';
import { Hono } from 'hono';
import { memoryD1 } from './support/sqlite.ts';
import worker from '../src/index.ts';
import { issueAdminSession,issueUserSession } from '../src/security.ts';
import { createCheckout } from '../src/modules/shop/service.ts';
import { processCommerceAccessOutbox } from '../src/modules/shop/entitlements.ts';
import { grantDigitalAccessForOrder,revokeDigitalOrderAccess } from '../src/modules/shop/digital.ts';
import type { AppEnv } from '../src/types.ts';

test('expand and contract preserve shipping and common data while removing duplicate columns',()=>{
 const db=new DatabaseSync(':memory:');try{
  for(const file of readdirSync('migrations').filter(f=>f.endsWith('.sql')&&f<'042_').sort()){
   db.exec(readFileSync('migrations/'+file,'utf8'));
  }
  db.exec(`INSERT INTO products(id,slug,name,price,product_type,requires_shipping,shipping_class,weight_grams,length_mm,created_at,updated_at) VALUES('norm','norm','배송 검증',123,'physical',0,'large',1800,30,1,1)`);
  db.exec(readFileSync('migrations/042_product_catalog_expand.sql','utf8'));
  const before=db.prepare('SELECT * FROM product_catalog WHERE id=\'norm\'').get();
  assert.equal(before!.requires_shipping,0);assert.equal(before!.shipping_class,'large');
  db.exec(readFileSync('migrations/043_product_catalog_contract.sql','utf8'));
  assert.deepEqual(db.prepare('SELECT * FROM product_catalog WHERE id=\'norm\'').get(),before);
  const columns=db.prepare('PRAGMA table_info(products)').all().map(r=>r.name);
  for(const column of ['product_type','requires_shipping','shipping_class','weight_grams','length_mm','width_mm','height_mm'])assert.ok(!columns.includes(column));
  db.exec(`UPDATE product_physical_details SET weight_grams=2200 WHERE product_id=\'norm\'`);
  assert.equal(db.prepare('SELECT weight_grams FROM product_catalog WHERE id=\'norm\'').get()!.weight_grams,2200);
  assert.equal(db.prepare("SELECT count(*) n FROM sqlite_schema WHERE type='trigger' AND name IN ('products_legacy_type_update','vod_shipping_guard')").get()!.n,0);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 }finally{db.close()}
});

test('digital files use paid immutable snapshots, member checks, expiry and source-specific refund revocation',async()=>{
 const {db,sqlite,close}=memoryD1();try{
  const user='a'.repeat(32),other='e'.repeat(32),product='b'.repeat(32);
  sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules','["dashboard","users","media","shop","lms"]',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
  INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','fixture','fixture',1,'super_admin','active',1);
  INSERT INTO users(id,email,name,status,created_at,updated_at,email_verified_at) VALUES('${user}','buyer@example.test','구매자','active',1,1,1),('${other}','other@example.test','다른 회원','active',1,1,1);
  INSERT INTO products(id,slug,name,price,status,catalog_type,created_at,updated_at) VALUES('${product}','digital-test','다운로드 상품',100,'active','digital',1,1);
  INSERT INTO shop_payment_provider_configs(provider,display_name,enabled,status,created_at,updated_at) VALUES('manual','무통장',1,'configured',1,1) ON CONFLICT(provider) DO UPDATE SET enabled=1,status='configured';
  INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('shop_bank_name','은행',1),('shop_bank_account','test-account',1),('shop_bank_holder','테스트',1),('shop_operating_status','open',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;`);
  const objects=new Map<string,Uint8Array>();const storage={async put(key:string,bytes:Uint8Array){objects.set(key,bytes)},async delete(key:string){objects.delete(key)},async get(key:string){const b=objects.get(key);return b?{body:new Blob([b]).stream()}:null}} as unknown as R2Bucket;
  const env={DB:db,STORAGE:storage,SESSION_HASH_SALT:'test',DATA_ENCRYPTION_KEY:'test'};
  const ctx={waitUntil(){},passThroughOnException(){}} as ExecutionContext;
  async function cookie(id:string,admin=false){const login=new Hono<AppEnv>();login.get('/',async c=>{if(admin)await issueAdminSession(c,id);else await issueUserSession(c,id);return c.text('ok')});const r=await login.fetch(new Request('https://example.test'),env,ctx);return r.headers.get('set-cookie')!.split(';')[0]}
  const admin=await cookie('admin',true),buyer=await cookie(user),stranger=await cookie(other);
  const request=(path:string,init:RequestInit={})=>worker.fetch(new Request('https://example.test'+path,init),env,ctx);
  const physical={sku:'BOX',slug:'box-test',name:'배송 상품',description:'설명',price:200,stock_quantity:5,status:'active',image_key:'',product_type:'physical',requires_shipping:0,shipping_class:'large',weight_grams:500,length_mm:20,width_mm:30,height_mm:40};
  const create=await request('/api/admin/shop/products',{method:'POST',headers:{cookie:admin,origin:'https://example.test','content-type':'application/json'},body:JSON.stringify(physical)});assert.equal(create.status,201,await create.clone().text());const physicalId=(await create.json() as {id:string}).id;
  assert.equal(sqlite.prepare('SELECT requires_shipping FROM product_physical_details WHERE product_id=?').get(physicalId)!.requires_shipping,0);
  const edit=await request('/api/admin/shop/products/'+physicalId,{method:'PATCH',headers:{cookie:admin,origin:'https://example.test','content-type':'application/json'},body:JSON.stringify({...physical,requires_shipping:1,weight_grams:800})});assert.equal(edit.status,200,await edit.clone().text());
  assert.equal(sqlite.prepare('SELECT weight_grams FROM product_catalog WHERE id=?').get(physicalId)!.weight_grams,800);
  const upload=async(name:string,content:string,origin='https://example.test')=>{const body=new FormData();body.set('file',new File([content],name,{type:'application/pdf'}));body.set('duration_days','3');return request('/api/admin/shop/products/'+product+'/file',{method:'POST',headers:{cookie:admin,origin},body})};
  const badUpload=await upload('bad.pdf','not pdf');assert.equal(badUpload.status,400);
  assert.equal((await badUpload.json() as {message:string}).message,'PDF 또는 ZIP 파일을 선택하세요.');
  assert.equal((await upload('guide.pdf','%PDF-1.7 guide','https://evil.test')).status,403);
  const saved=await upload('guide.pdf','%PDF-1.7 guide');assert.equal(saved.status,200);
  assert.deepEqual(await saved.json(),{ok:true,fileName:'guide.pdf',durationDays:3,message:'다운로드 파일을 저장했습니다.'});
  const original=sqlite.prepare('SELECT file_id FROM product_digital_details WHERE product_id=?').get(product)!.file_id;
  const input={items:[{productId:product,quantity:1}],customer:{name:'구매자',email:'buyer@example.test',phone:'01012345678',postalCode:'',address:'',addressDetail:''},paymentProvider:'manual'};
  assert.equal((await createCheckout(env,null,input,'guest-digital-12345')).status,409);
  const checkout=await createCheckout(env,user,input,'buyer-digital-12345');assert.equal(checkout.status,201,JSON.stringify(checkout.body));
  const order=sqlite.prepare('SELECT id FROM orders WHERE user_id=?').get(user)!.id;
  const item=sqlite.prepare('SELECT id FROM order_items WHERE order_id=?').get(order)!.id;
  assert.equal(sqlite.prepare('SELECT count(*) n FROM inventory_reservations WHERE order_id=?').get(order)!.n,0);
  await grantDigitalAccessForOrder(db,String(order));assert.equal(sqlite.prepare('SELECT count(*) n FROM digital_access_grants WHERE order_item_id=?').get(item)!.n,0);
  assert.equal((await upload('replacement.pdf','%PDF-1.7 replacement')).status,200);
  // The download period can change without uploading the file again.
  const replacementFile=sqlite.prepare('SELECT file_id FROM product_digital_details WHERE product_id=?').get(product)!.file_id;
  const period=(days:string)=>{const body=new FormData();body.set('duration_days',days);body.set('file',new File([],''));return request('/api/admin/shop/products/'+product+'/file',{method:'POST',headers:{cookie:admin,origin:'https://example.test'},body})};
  const invalidPeriod=await period('0');assert.equal(invalidPeriod.status,400);
  assert.equal((await invalidPeriod.json() as {message:string}).message,'다운로드 가능 기간은 1일에서 3650일 사이로 입력해 주세요.');
  const periodOnly=await period('7');assert.equal(periodOnly.status,200);
  assert.equal((await periodOnly.json() as {message:string}).message,'다운로드 기간을 저장했습니다.');
  assert.deepEqual({...sqlite.prepare('SELECT file_id,duration_days FROM product_digital_details WHERE product_id=?').get(product)},{file_id:replacementFile,duration_days:7});
  assert.equal((await period('')).status,200);
  assert.equal(sqlite.prepare('SELECT duration_days FROM product_digital_details WHERE product_id=?').get(product)!.duration_days,null);
  assert.equal((await period('3')).status,200);
  assert.equal((await request('/api/admin/shop/products/'+physicalId+'/file',{method:'POST',headers:{cookie:admin,origin:'https://example.test'},body:new FormData()})).status,404);
  assert.throws(()=>sqlite.prepare('UPDATE order_item_digital_snapshots SET file_id=? WHERE order_item_id=?').run(original,item),/immutable/);
  const now=Date.now();sqlite.prepare("UPDATE orders SET workflow_status='paid' WHERE id=?").run(order);sqlite.prepare("UPDATE payments SET status='paid',paid_at=? WHERE order_id=?").run(now,order);
  await grantDigitalAccessForOrder(db,String(order));await grantDigitalAccessForOrder(db,String(order));
  const grant=sqlite.prepare('SELECT * FROM digital_access_grants WHERE order_item_id=?').get(item)!;assert.equal(grant.file_id,original);assert.equal(grant.expires_at,now+3*86400000);
  const path='/account/downloads/'+item;
  assert.equal((await request(path)).status,401);assert.equal((await request(path,{headers:{cookie:stranger}})).status,404);
  const ordersPage=await request('/account/orders',{headers:{cookie:buyer}});assert.ok((await ordersPage.text()).includes('/account/downloads'));
  const file=await request(path,{headers:{cookie:buyer}});assert.equal(file.status,200);assert.equal(await file.text(),'%PDF-1.7 guide');assert.equal(file.headers.get('cache-control'),'private, no-store');
  const privateKey=[...objects.keys()][0];assert.equal((await request('/media/'+privateKey)).status,404);
  sqlite.prepare('UPDATE digital_access_grants SET starts_at=?,expires_at=? WHERE order_item_id=?').run(now-1000,now-1,item);assert.equal((await request(path,{headers:{cookie:buyer}})).status,404);
  sqlite.prepare('UPDATE digital_access_grants SET expires_at=NULL WHERE order_item_id=?').run(item);
  const second=await createCheckout(env,user,input,'buyer-digital-second-12345');assert.equal(second.status,201);
  const secondOrder=sqlite.prepare('SELECT id FROM orders WHERE user_id=? AND id<>?').get(user,order)!.id;
  const secondItem=sqlite.prepare('SELECT id FROM order_items WHERE order_id=?').get(secondOrder)!.id;
  sqlite.prepare("UPDATE orders SET workflow_status='paid' WHERE id=?").run(secondOrder);sqlite.prepare("UPDATE payments SET status='paid',paid_at=? WHERE order_id=?").run(now,secondOrder);await grantDigitalAccessForOrder(db,String(secondOrder));
  await revokeDigitalOrderAccess(db,String(order));await grantDigitalAccessForOrder(db,String(order));assert.equal((await request(path,{headers:{cookie:buyer}})).status,404);
  const replacement=await request('/account/downloads/'+secondItem,{headers:{cookie:buyer}});assert.equal(replacement.status,200);assert.equal(await replacement.text(),'%PDF-1.7 replacement');
 }finally{close()}
});

