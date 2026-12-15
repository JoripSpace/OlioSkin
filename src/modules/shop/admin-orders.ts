import { encryptJson, randomHex } from '../../security.ts';
import { requestHash } from '../../lib/idempotency.ts';
import { integerValue, optionalTextValue } from '../../lib/validation.ts';
import { periodInput } from '../lms/access.ts';
import { outboxStatement } from '../../platform/outbox.ts';

export type AdminOrderInput={requestId:string;userId:string;productId:string;entryType:'external_paid'|'complimentary';amount:number;reason:string;startsAt:number|null;expiresAt:number|null;fulfillment?:AdminOrderFulfillment};
type AdminOrderFulfillment = { quantity: number; variantId: string; shippingAmount: number; recipient: string; phone: string; postalCode: string; address: string };
const defaultFulfillment: AdminOrderFulfillment = {quantity:1,variantId:'',shippingAmount:0,recipient:'',phone:'',postalCode:'',address:''};
export function adminOrderInput(data:Record<string,unknown>):AdminOrderInput|null {
  const requestId=String(data.requestId??''),userId=String(data.userId??''),productId=String(data.productId??''),entryType=String(data.entryType??'');
  const amount=data.amount===''?NaN:Number(data.amount),reason=String(data.reason??'').trim(),period=periodInput(data.starts_at,data.expires_at);
  if(!/^[a-f0-9]{32}$/.test(requestId)||!/^[a-f0-9]{32}$/.test(userId)||!/^[a-f0-9]{32}$/.test(productId)||!['external_paid','complimentary'].includes(entryType)||!Number.isSafeInteger(amount)||amount<0||amount>1_000_000_000||reason.length<2||reason.length>500||!period)return null;
  if(entryType==='complimentary'&&amount!==0||entryType==='external_paid'&&amount<1||!periodInput(period.startsAt??Date.now(),period.expiresAt))return null;
  const input: AdminOrderInput = {requestId,userId,productId,entryType:entryType as AdminOrderInput['entryType'],amount,reason,...period};
  if (['quantity','variantId','shippingAmount','recipient','phone','postalCode','address'].some(key => data[key] !== undefined && data[key] !== '')) {
    const quantity = integerValue(data.quantity || 1, 1, 999);
    const shippingAmount = integerValue(data.shippingAmount || 0, 0, amount);
    const variantId = optionalTextValue(data.variantId,32);
    const recipient = optionalTextValue(data.recipient,100);
    const phone = optionalTextValue(data.phone,40);
    const postalCode = optionalTextValue(data.postalCode,20);
    const address = optionalTextValue(data.address,300);
    if (quantity === null || shippingAmount === null || variantId === null || (variantId && !/^[a-f0-9]{32}$/.test(variantId)) ||
      recipient === null || phone === null || postalCode === null || address === null) return null;
    input.fulfillment = {quantity,variantId,shippingAmount,recipient,phone,postalCode,address};
  }
  return input;
}

export async function createAdminOrder(db:D1Database,encryptionKey:string,input:AdminOrderInput,actorId:string,canGrantCourses=true){
  const hash=await requestHash(input);
  const replay=async()=>{
    const prior=await db.prepare('SELECT order_id,request_hash FROM admin_order_entries WHERE request_id=?').bind(input.requestId).first<{order_id:string;request_hash:string}>();
    if(!prior)return null;
    return prior.request_hash===hash?{status:200,body:{ok:true,id:prior.order_id}}:{status:409,body:{error:'request_conflict',message:'같은 요청으로 다른 주문을 등록할 수 없습니다. 화면을 새로 열어 주세요.'}};
  };
  const prior=await replay();if(prior)return prior;
  const [user,product,courses]=await Promise.all([
    db.prepare("SELECT id,name,email FROM users WHERE id=? AND status='active'").bind(input.userId).first<{id:string;name:string;email:string}>(),
    db.prepare("SELECT id,name,sku,catalog_type,product_type,requires_shipping,status,digital_file_id,digital_duration_days FROM product_catalog WHERE id=? AND status!='archived'").bind(input.productId)
      .first<{id:string;name:string;sku:string|null;catalog_type:string;product_type:string;requires_shipping:number;status:string;digital_file_id:string|null;digital_duration_days:number|null}>(),
    db.prepare('SELECT cp.course_id,COALESCE(v.duration_days,c.duration_days) AS duration_days FROM course_products cp JOIN courses c ON c.id=cp.course_id LEFT JOIN product_vod_details v ON v.product_id=cp.product_id WHERE cp.product_id=?').bind(input.productId).all<{course_id:string;duration_days:number|null}>(),
  ]);
  const invalid = (message: string) => ({status:400,body:{ok:false,id:undefined,error:'invalid_order',message}});
  if (!user || !product) return invalid('활성 회원과 주문할 상품을 선택해 주세요.');
  const learning = product.catalog_type === 'vod';
  if (learning && !canGrantCourses) return invalid('수강 권한을 지급할 권한이 없습니다.');
  if (learning && courses.results.length === 0) return invalid('강의가 연결된 상품을 선택해 주세요.');
  const physical = product.catalog_type === 'physical';
  const downloads = product.catalog_type === 'digital';
  if (downloads && !product.digital_file_id) return invalid('다운로드 파일이 연결된 상품을 선택해 주세요.');
  const fulfillment = input.fulfillment ?? defaultFulfillment;
  const quantity = physical ? fulfillment.quantity : 1;
  const shipping = Boolean(product.requires_shipping);
  if (shipping && (!fulfillment.recipient || !fulfillment.phone || !fulfillment.postalCode || !fulfillment.address)) {
    return invalid('받는 분, 연락처, 우편번호와 배송 주소를 입력해 주세요.');
  }
  const shippingAmount = shipping ? fulfillment.shippingAmount : 0;
  const variant = physical ? await db.prepare("SELECT id,sku,option_values_json FROM product_variants WHERE id=? AND product_id=? AND status='active'")
    .bind(fulfillment.variantId, product.id).first<{id:string;sku:string|null;option_values_json:string}>() : null;
  if (physical && ((fulfillment.variantId && !variant) || (!variant && await db.prepare("SELECT 1 FROM product_variants WHERE product_id=? AND status='active' LIMIT 1").bind(product.id).first()))) {
    return invalid('주문할 상품 옵션을 선택해 주세요.');
  }
  const now=Date.now(),id=randomHex(16),itemId=randomHex(16),number=`ADM-${now}-${id.slice(0,6)}`;
  const customer=await encryptJson({
    name:shipping ? fulfillment.recipient : user.name, email:user.email,
    phone:shipping ? fulfillment.phone.replace(/\D/g, '') : '', postalCode:shipping ? fulfillment.postalCode : '', address:shipping ? fulfillment.address : '',
  },encryptionKey);
  const unitPrice = Math.ceil((input.amount - shippingAmount) / quantity);
  const subtotal = unitPrice * quantity;
  const discount = subtotal + shippingAmount - input.amount;
  try{
    await db.batch([
      db.prepare(`INSERT INTO orders(id,order_number,user_id,status,workflow_status,subtotal_amount,shipping_amount,discount_amount,total_amount,customer_snapshot_cipher,created_at,updated_at) VALUES(?,?,?,'paid','paid',?,?,?,?,?,?,?)`)
        .bind(id,number,input.userId,subtotal,shippingAmount,discount,input.amount,customer,now,now),
      db.prepare(`INSERT INTO admin_order_entries(order_id,request_id,request_hash,entry_type,actor_id,reason,created_at) VALUES(?,?,?,?,?,?,?)`).bind(id,input.requestId,hash,input.entryType,actorId,input.reason,now),
      db.prepare(`INSERT INTO order_items(id,order_id,product_id,variant_id,product_name,product_sku,variant_name,unit_price,quantity,product_type,requires_shipping,course_snapshot_recorded) VALUES(?,?,?,?,?,?,?,?,?,?,?,1)`)
        .bind(itemId,id,product.id,variant?.id ?? null,product.name,variant?.sku ?? product.sku,variant ? Object.values(JSON.parse(variant.option_values_json) as Record<string,string>).join(' / ') : null,unitPrice,quantity,product.product_type,Number(shipping)),
      ...(physical ? [
        db.prepare(`INSERT INTO inventory_reservations(id,order_id,product_id,variant_id,quantity,status,expires_at,created_at,updated_at) VALUES(?,?,?,?,?,'active',?,?,?)`)
          .bind(randomHex(16),id,product.id,variant?.id ?? null,quantity,now+60_000,now,now),
        db.prepare("UPDATE inventory_reservations SET status='consumed',updated_at=? WHERE order_id=? AND status='active'").bind(now,id),
        db.prepare(`INSERT INTO inventory_movements(id,product_id,variant_id,quantity_delta,reason,reference_type,reference_id,created_at) VALUES(?,?,?,?,'order_paid','order',?,?)`)
          .bind(randomHex(16),product.id,variant?.id ?? null,-quantity,id,now),
      ] : []),
      ...(downloads ? [db.prepare('INSERT INTO order_item_digital_snapshots(order_item_id,file_id,duration_days) VALUES(?,?,?)')
        .bind(itemId,product.digital_file_id,product.digital_duration_days)] : []),
      db.prepare(`INSERT INTO order_item_board_access(order_item_id,board_slug,duration_days)
        SELECT ?,a.board_slug,a.duration_days FROM board_product_access a JOIN boards b ON b.slug=a.board_slug
        WHERE a.product_id=? AND a.enabled=1 AND b.paid_access_enabled=1`).bind(itemId,product.id),
      ...(learning ? courses.results : []).map(course=>db.prepare(`INSERT INTO order_item_course_snapshots(order_item_id,course_id,duration_days,starts_at,expires_at,provenance) VALUES(?,?,?,?,?,'admin')`).bind(itemId,course.course_id,input.expiresAt===null?course.duration_days:null,input.startsAt??now,input.expiresAt)),
      db.prepare(`INSERT INTO payments(id,order_id,provider,provider_payment_id,status,amount,currency,environment,paid_at,created_at,updated_at) VALUES(?,?,'manual',?,'paid',?,'KRW','live',?,?,?)`).bind(randomHex(16),id,'admin:'+input.requestId,input.amount,now,now,now),
      db.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,actor_id,created_at) VALUES(?,?,NULL,'paid',?,'admin',?,?)`).bind(randomHex(16),id,input.reason,actorId,now),
      outboxStatement(db,{eventType:'order.paid',aggregateType:'order',aggregateId:id,payload:{orderId:id,adminEntry:true}}),
    ]);
  }catch(error){
    if(error instanceof Error&&/UNIQUE constraint failed: admin_order_entries.request_id/.test(error.message)){const duplicate=await replay();if(duplicate)return duplicate;}
    if (/insufficient_(?:variant_)?stock/.test(String(error) + String((error as {cause?:unknown})?.cause ?? ''))) return invalid('상품 재고 또는 판매 상태를 다시 확인해 주세요.');
    throw error;
  }
  return {status:201,body:{ok:true,id}};
}
