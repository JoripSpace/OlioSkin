import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import app from '../cms/extensions/preview.ts'
import { memoryD1 } from './support/sqlite.ts'
import { midnight } from '../cms/extensions/preview-config.ts'

test('체험판 접수, 조회 권한, 중복 예약 방지 및 자정 초기화', async () => {
 const {db,sqlite,close}=memoryD1(true)
 sqlite.exec(readFileSync('cms/extensions/preview.sql','utf8'))
 const env={DB:db,SESSION_HASH_SALT:crypto.randomUUID(),DATA_ENCRYPTION_KEY:crypto.randomUUID()}
 const ctx={waitUntil(){}}
 const origin='https://example.test'
 let cookie=''
 const call=(path,body)=>app.request(origin+path,{method:body?'POST':'GET',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},body:body&&JSON.stringify(body)},env,ctx)
 const q=s=>sqlite.prepare(s).get()
 const stay=!!q('SELECT product_id FROM product_booking_details LIMIT 1')
 const shop=!stay&&!!q('SELECT id FROM products LIMIT 1')
 try{
 const login=await call('/admin',{})
 assert.equal(login.status,303)
 cookie=login.headers.get('set-cookie').split(';')[0]
 assert.equal(q('SELECT role FROM admin_accounts').role,'viewer')
 assert.equal((await call('/api/admin/modules')).status,404)
 if(!stay){
  const {data}=await (await call('/api/cms/v1/forms/consultation')).json()
  const r=await call('/api/cms/v1/forms/consultation/submissions',{version:data.version,consent:true,values:Object.fromEntries(data.fields.map(f=>[f.key,f.options[0]]))})
  assert.equal(r.status,201)
  const {id}=await r.json()
  assert.equal((await call('/admin/forms/submissions/'+id)).status,200)
  sqlite.exec('UPDATE form_submissions SET created_at=1')
 }
 if(stay||shop){
 const path=stay?'/api/cms/v1/bookings':'/api/preview/order'
 const date=new Date(Date.now()+5*86400000).toISOString().slice(0,10)
 const data=stay?{date,version:q('SELECT updated_at FROM products').updated_at,consent:true}:{items:[{productId:'1'.repeat(32),quantity:1}]}
 const r=await call(path,data)
 assert.equal(r.status,201,await r.text())
 if(stay)assert.equal((await call(path,data)).status,409)
 const admin=await call(stay?'/admin/shop/bookings/schedule?date='+date:'/admin/shop/orders')
 assert.equal(admin.status,200,admin.headers.get('location')||'관리자')
 assert.ok((await admin.text()).includes(q('SELECT order_number FROM orders').order_number))
 sqlite.exec('UPDATE preview_orders SET created_at=1')
 }
 const reset=await app.request('https://joripspace-cron.internal/jobs/cleanup',{method:'POST'},env,ctx)
 assert.equal(reset.status,200)
 assert.equal(q('SELECT count(*) n FROM form_submissions').n,0)
 assert.equal(q('SELECT count(*) n FROM orders').n,0)
 if(shop)assert.equal(q('SELECT reserved_quantity FROM products WHERE id='+"'"+'1'.repeat(32)+"'").reserved_quantity,0)
 if(stay){
 const date=new Date(Date.now()+5*86400000).toISOString().slice(0,10)
 const {data}=await (await call('/api/cms/v1/bookings/products/sodam/availability?month='+date.slice(0,7))).json()
 assert.equal(data.days.find(day=>day.date===date).state,'open')
 }
 assert.equal(midnight(Date.parse('2026-12-14T15:00:00Z')),Date.parse('2026-12-14T15:00:00Z'))
 }finally{close()}
})
