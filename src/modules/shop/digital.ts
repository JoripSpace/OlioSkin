import { tAdmin, adminHtml as html, withAdminLocale } from '../../admin/locale.ts';
import { Hono } from 'hono';

import { bodyLimit } from 'hono/body-limit';
import { requireEnabledModule } from '../../admin/access.ts';
import { auditFor, auditStatement } from '../../admin/audit.ts';
import { formatDate } from '../../admin/ui.ts';
import { layout } from '../../site.ts';
import { randomHex, readUserSession } from '../../security.ts';
import { integerValue } from '../../lib/validation.ts';
import type { AppEnv } from '../../types.ts';

export async function grantDigitalAccessForOrder(db:D1Database,orderId:string){
  await db.prepare(`INSERT INTO digital_access_grants(order_item_id,user_id,file_id,starts_at,expires_at,status)
    SELECT i.id,o.user_id,ds.file_id,p.paid_at,CASE WHEN ds.duration_days IS NULL THEN NULL ELSE p.paid_at+ds.duration_days*86400000 END,'active'
    FROM orders o JOIN order_items i ON i.order_id=o.id JOIN order_item_digital_snapshots ds ON ds.order_item_id=i.id
    JOIN (SELECT order_id,max(paid_at) paid_at FROM payments WHERE status='paid' AND paid_at IS NOT NULL GROUP BY order_id) p ON p.order_id=o.id
    WHERE o.id=? AND o.user_id IS NOT NULL AND o.workflow_status NOT IN ('cancelled','failed','refunded')
    ON CONFLICT(order_item_id) DO NOTHING`).bind(orderId).run();
}
export async function revokeDigitalOrderAccess(db:D1Database,orderId:string){
  await db.prepare("UPDATE digital_access_grants SET status='revoked' WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id=?)").bind(orderId).run();
}
export const digitalFileRequiredMessage = '다운로드 파일을 연결한 뒤 판매를 시작하세요.';
// One rule for every path that can put a product on sale: a download product needs an attached file.
export function digitalSaleNeedsFile(catalogType: string | undefined, status: string, fileAttached: boolean) {
  return catalogType === 'digital' && status === 'active' && !fileAttached;
}
export async function digitalSaleBlocked(db: D1Database, productId: string, status: string) {
  if (status !== 'active') return false;
  const row = await db.prepare('SELECT p.catalog_type,d.file_id FROM products p LEFT JOIN product_digital_details d ON d.product_id=p.id WHERE p.id=?')
    .bind(productId).first<{ catalog_type: string; file_id: string | null }>();
  return Boolean(row && digitalSaleNeedsFile(row.catalog_type, status, Boolean(row.file_id)));
}
export function digitalProductFields(item: { id?: string; digital_file_name?: string; digital_duration_days?: number | null } | undefined, downloadFormId: string) {
  const linkedForm = item ? html` form="${downloadFormId}"` : '';
  return html`<section class="panel product-fulfillment-panel" data-product-download>
    <div class="panel-heading"><h3>다운로드 파일</h3></div>
    ${item ? html`<p>현재 파일: <strong data-digital-file-name>${item.digital_file_name ?? tAdmin('미등록')}</strong></p>` : ''}
    <div class="field">
      <label for="digital-file">PDF 또는 ZIP 파일 · 최대 10MB</label>
      <input id="digital-file" name="${item ? 'file' : 'digital_file'}" type="file" accept=".pdf,.zip"${linkedForm}/>
      ${item ? html`<small>새 파일을 선택하지 않으면 다운로드 기간만 저장합니다.</small>` : ''}
    </div>
    <div class="field">
      <label for="digital-period">다운로드 가능 기간 (일)</label>
      <input id="digital-period" name="duration_days" type="number" min="1" max="3650" value="${item?.digital_duration_days ?? ''}"${linkedForm}/>
      <small>${item ? tAdmin('비우면 기간 제한이 없습니다. 새 구매부터 적용됩니다.') : tAdmin('비우면 기간 제한이 없습니다.')}</small>
    </div>
    ${item ? html`<small>교체 전 구매자는 구매 당시 파일을 받습니다.</small><div class="form-actions"><button class="button" type="submit"${linkedForm} data-digital-submit>다운로드 설정 저장</button><a class="button ghost" href="/account/downloads">구매자 다운로드 화면</a></div>` : ''}
  </section>`;
}
type DigitalUpload = {id:string;key:string;name:string;mime:string;bytes:Uint8Array<ArrayBuffer>;duration:number|null};
const digitalPeriodMessage = '다운로드 가능 기간은 1일에서 3650일 사이로 입력해 주세요.';
// Empty means no limit; undefined means the value is invalid.
export function digitalDuration(value: unknown): number | null | undefined {
  if (value === '' || value === undefined || value === null) return null;
  return integerValue(value, 1, 3650) ?? undefined;
}
export async function digitalUpload(file: unknown, durationDays: unknown): Promise<DigitalUpload | {error:string}> {
  const duration=digitalDuration(durationDays);
  if(duration===undefined)return {error:digitalPeriodMessage} as const;
  if(!(file instanceof File)||!file.size||file.size>10*1024*1024)return {error:'파일 크기와 다운로드 기간을 확인하세요.'} as const;
  const bytes=new Uint8Array(await file.arrayBuffer());
  const pdf=bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45;
  const zip=bytes[0]===80&&bytes[1]===75&&((bytes[2]===3&&bytes[3]===4)||(bytes[2]===5&&bytes[3]===6));
  const extension=pdf&&/\.pdf$/i.test(file.name)?'pdf':zip&&/\.zip$/i.test(file.name)?'zip':'';
  if(!extension)return {error:'PDF 또는 ZIP 파일을 선택하세요.'} as const;
  const id=randomHex(16),key='downloads/'+id+'.'+extension;
  return {id,key,name:file.name.replace(/[\r\n\/\\]/g,'_').slice(0,180),mime:pdf?'application/pdf':'application/zip',bytes,duration};
}

export function attachDigitalUpload(db: D1Database, productId: string, upload: DigitalUpload) {
  return [
    db.prepare('INSERT INTO digital_files(id,storage_key,original_name,mime_type,file_size,created_at) VALUES(?,?,?,?,?,?)')
      .bind(upload.id,upload.key,upload.name,upload.mime,upload.bytes.byteLength,Date.now()),
    db.prepare('UPDATE product_digital_details SET file_id=?,duration_days=? WHERE product_id=?').bind(upload.id,upload.duration,productId),
  ];
}
export function registerDigitalAdminApi(app:Hono<AppEnv>){
  app.post('/api/admin/shop/products/:id/file',bodyLimit({
    maxSize:11*1024*1024,
    onError:c=>c.json({error:'file_too_large',message:tAdmin('다운로드 파일은 10MB 이하여야 합니다.',c.get('adminLocale'))},413),
  }),async c=>{
    const denied=requireEnabledModule(c,'shop');if(denied)return denied;
    const locale=c.get('adminLocale');
    const product=await c.env.DB.prepare("SELECT id FROM products WHERE id=? AND catalog_type='digital'").bind(c.req.param('id')).first<{id:string}>();
    if(!product)return c.json({error:'not_found',message:tAdmin('다운로드 상품을 찾을 수 없습니다.',locale)},404);
    const body=await c.req.parseBody(),file=body.file;
    // Without a new file only the download period changes; the attached file stays.
    if(!(file instanceof File)||!(file.name||file.size)){
      const duration=digitalDuration(body.duration_days);
      if(duration===undefined)return c.json({error:'invalid_duration',message:tAdmin(digitalPeriodMessage,locale)},400);
      await c.env.DB.batch([
        c.env.DB.prepare('UPDATE product_digital_details SET duration_days=? WHERE product_id=?').bind(duration,product.id),
        auditFor(c,'product.download-period','product',product.id,{durationDays:duration}),
      ]);
      return c.json({ok:true,durationDays:duration,message:tAdmin('다운로드 기간을 저장했습니다.',locale)});
    }
    const upload=await digitalUpload(file,body.duration_days);
    if('error' in upload)return c.json({error:'invalid_digital_file',message:tAdmin(upload.error,locale)},400);
    await c.env.STORAGE.put(upload.key,upload.bytes,{httpMetadata:{contentType:upload.mime}});
    try{await c.env.DB.batch([
      ...attachDigitalUpload(c.env.DB,product.id,upload),
      auditFor(c,'product.file-upload','product',product.id,{fileId:upload.id,size:upload.bytes.byteLength}),
    ]);}catch(error){await c.env.STORAGE.delete(upload.key);throw error;}
    return c.json({ok:true,fileName:upload.name,durationDays:upload.duration,message:tAdmin('다운로드 파일을 저장했습니다.',locale)});
  });
}
const downloadsSql=`SELECT g.order_item_id,g.starts_at,g.expires_at,g.status,f.original_name,i.product_name FROM digital_access_grants g JOIN digital_files f ON f.id=g.file_id JOIN order_items i ON i.id=g.order_item_id WHERE g.user_id=? ORDER BY g.starts_at DESC`;
export function registerDigitalPublicRoutes(app:Hono<AppEnv>){
  app.get('/api/cms/v1/me/downloads',async c=>{
    if(!c.get('enabledModuleIds')?.has('shop'))return c.notFound();
    const user=await readUserSession(c);if(!user)return c.json({error:'login_required'},401);
    const rows=await c.env.DB.prepare(downloadsSql).bind(user.id).all();c.header('Cache-Control','private, no-store');return c.json({data:rows.results});
  });
  app.get('/account/downloads',async c=>{
    if(!c.get('enabledModuleIds')?.has('shop'))return c.notFound();
    const user=await readUserSession(c);if(!user)return c.redirect('/account/login');
    const rows=await c.env.DB.prepare(downloadsSql).bind(user.id).all<{order_item_id:string;product_name:string;original_name:string;starts_at:number;expires_at:number|null;status:string}>();
    c.header('Cache-Control','private, no-store');
    return c.html(withAdminLocale(c.get('adminLocale'), () => layout('구매한 파일',html`<section class="section"><div class="container"><h1>구매한 파일</h1><p>구매한 디지털 상품의 파일을 다운로드하세요.</p>${rows.results.length?rows.results.map(r=>{const available=r.status==='active'&&r.starts_at<=Date.now()&&(r.expires_at===null||r.expires_at>Date.now());return html`<article class="panel"><h2>${r.product_name}</h2><p>${r.original_name}</p><p>${r.expires_at?tAdmin('이용 기한: ')+formatDate(r.expires_at):tAdmin('기간 제한 없음')}</p>${available?html`<a class="button" href="${`/account/downloads/${r.order_item_id}`}">다운로드</a>`:html`<p>이용기간이 지났거나 권한이 회수되었습니다.</p>`}</article>`}):html`<p>구매한 파일이 없습니다.</p>`}<a href="/account/orders">주문 내역</a></div></section>`)));
  });
  app.get('/account/downloads/:itemId',async c=>{
    if(!c.get('enabledModuleIds')?.has('shop'))return c.notFound();
    const user=await readUserSession(c);if(!user)return c.text('로그인이 필요합니다.',401);
    const now=Date.now();const file=await c.env.DB.prepare(`SELECT f.storage_key,f.original_name,f.mime_type FROM digital_access_grants g JOIN digital_files f ON f.id=g.file_id WHERE g.order_item_id=? AND g.user_id=? AND g.status='active' AND g.starts_at<=? AND (g.expires_at IS NULL OR g.expires_at>?)`).bind(c.req.param('itemId'),user.id,now,now).first<{storage_key:string;original_name:string;mime_type:string}>();
    if(!file||!file.storage_key.startsWith('downloads/'))return c.notFound();
    const object=await c.env.STORAGE.get(file.storage_key);if(!object)return c.notFound();
    // Record a served file only, without storing its URL or file contents.
    if (c.req.method === 'GET') {
      await auditStatement(c.env.DB,'digital.download','order_item',c.req.param('itemId'),{},user.id)
        .run().catch(()=>console.warn('download_history_unavailable'));
    }
    return new Response(object.body,{headers:{'Content-Type':file.mime_type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(file.original_name),'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
  });
}
