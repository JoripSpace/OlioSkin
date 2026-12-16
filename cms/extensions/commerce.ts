import { bodyLimit } from 'hono/body-limit'
import type { Hono } from 'hono'
import type { AppEnv } from '../../src/types.ts'
import { consumeRateLimit, isSameOrigin, rateLimitKey } from '../../src/security.ts'
import { createCheckout } from '../../src/modules/shop/service.ts'
import { createBookingOrder } from '../../src/modules/shop/booking/service.ts'

export function registerStorePreview(app:Hono<AppEnv>, stay:boolean) {
  const path=stay?'/api/cms/v1/bookings':'/api/preview/order'
  app.post(path,bodyLimit({maxSize:4096}),async c=>{
    if(!isSameOrigin(c)||c.req.header('Content-Type')!=='application/json')return c.notFound()
    if(!await consumeRateLimit(c.env.DB,await rateLimitKey(c,'preview-order'),12,900000))return c.json({ok:false},429)
    const input=await c.req.json().catch(()=>null)
    if(!input||!c.req.header('Idempotency-Key'))return c.json({ok:false},400)
    const key=c.req.header('Idempotency-Key')!
    const customer={name:'체험 고객',phone:'01000000000',postalCode:'00000',address:'가상 주소',addressDetail:'배송 없음'}
    if(!stay&&(!Array.isArray(input.items)||!input.items.length||input.items.length>10||
      !input.items.every((item:{productId:string;quantity:number})=>item&&/^[123]{32}$/.test(item.productId)&&Number.isInteger(item.quantity)&&item.quantity>=1&&item.quantity<=10)))return c.json({ok:false},400)
    const result=stay
      ?await createBookingOrder(c.env,{product:'sodam',version:input.version,date:input.date,quantity:1,time:'',customer,consent:input.consent===true},key)
      :await createCheckout(c.env,null,{items:input.items.map(({productId,quantity}:{productId:string;quantity:number})=>({productId,quantity})),customer,paymentProvider:'manual'},key,'preview-'+key)
    const {orderId}=result.body as {orderId?:string}
    if(orderId&&result.status<300){
      await c.env.DB.prepare('INSERT OR IGNORE INTO preview_orders(order_id,created_at) SELECT id,created_at FROM orders WHERE id=?').bind(orderId).run()
      return c.json({ok:true},201)
    }
    return c.json({ok:false},409)
  })
}

export async function clearPreviewOrders(db:D1Database, start:number){
  const ids='SELECT order_id FROM preview_orders WHERE created_at<?'
  await db.batch([
    db.prepare("UPDATE inventory_reservations SET status='expired',updated_at=? WHERE status='active' AND order_id IN ("+ids+")").bind(Date.now(),start),
    ...['inventory_reservations','order_item_bookings','order_status_history','payments','order_items'].map(table=>
      db.prepare('DELETE FROM '+table+' WHERE order_id IN ('+ids+')').bind(start)),
    db.prepare('DELETE FROM orders WHERE id IN ('+ids+')').bind(start),
  ])
}
