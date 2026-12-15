import { tAdmin, adminHtml as html, withAdminLocale } from '../../admin/locale.ts';
import { accessManagementPage, type AccessGrant, type AccessMember } from './access-admin-view.ts';
import { Hono, type Context } from 'hono';

import { bodyLimit } from 'hono/body-limit';
import { requireModulePage, requirePagePermission, requireEnabledModule, requireApiPermission } from '../../admin/access.ts';
import { hasPermission } from '../../admin/permissions.ts';
import { adminLayout } from '../../admin/ui.ts';
import { auditFor } from '../../admin/audit.ts';
import { isSameOrigin, randomHex } from '../../security.ts';
import { readJson } from '../../lib/validation.ts';
import { grantEnrollment } from '../lms/service.ts';
import { changeGrant } from '../lms/grants.ts';
import { periodInput } from '../lms/access.ts';
import { adminOrderInput, createAdminOrder } from './admin-orders.ts';
import { ENTRY_GRANTS_SQL, ENTRY_PRODUCTS_SQL, emptyEntryValues, entryValues, orderEntryBody, orderEntryErrors, type EntryErrors, type EntryGrant, type EntryProduct, type EntryValues } from './admin-order-entry.ts';
import { processCommerceAccessOutbox } from './entitlements.ts';
import type { AppEnv } from '../../types.ts';

const localTime=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)?Date.parse(value+':00+09:00'):value===''||value===undefined?null:NaN;
const commerceHeading=(title:string,description:string,actions:ReturnType<typeof html>)=>html`<div class="admin-page-heading"><div><h2>${tAdmin(title)}</h2><p class="muted">${tAdmin(description)}</p></div><div class="admin-heading-actions">${actions}</div></div>`;

const memberPageSize = 10;
const canGrantCourses = (c: Context<AppEnv>) => c.get('enabledModuleIds')?.has('lms') === true && hasPermission(c.get('adminActor').role, 'enrollments.manage');

async function memberPage(c: Context<AppEnv>, q: string) {
  const page = Math.max(1, Math.min(10000, Number.parseInt(c.req.query('page') ?? '1', 10) || 1));
  const { results } = await c.env.DB.prepare(
    "SELECT id,name,email FROM users WHERE status='active' AND (?='' OR instr(lower(name), lower(?))>0 OR instr(lower(email), lower(?))>0) ORDER BY name,id LIMIT ? OFFSET ?",
  ).bind(q, q, q, memberPageSize + 1, (page - 1) * memberPageSize).all<AccessMember>();
  return { members: results.slice(0, memberPageSize), nextPage: results.length > memberPageSize && page < 10000 ? page + 1 : null };
}

async function memberSearch(c:Context<AppEnv>){
  const q=(c.req.query('q')??'').trim().slice(0,100),userId=c.req.query('userId')??'';
  const selected=/^[a-f0-9]{32}$/.test(userId)?await c.env.DB.prepare("SELECT id,name,email FROM users WHERE id=? AND status='active'").bind(userId).first<AccessMember>():null;
  const members = q && !selected ? (await memberPage(c, q)).members : [];
  return {q,members,selected};
}
export function registerCommerceAdminPages(app:Hono<AppEnv>){
  app.use('/admin/shop/orders/new',bodyLimit({maxSize:16384}));
  app.use('/admin/lms/access',bodyLimit({maxSize:16384}));
  const orderEntryDenied=async(c:Context<AppEnv>)=>await requireModulePage(c,'shop')||await requirePagePermission(c,'payments.manage');
  const renderOrderEntry=async(c:Context<AppEnv>,member:{q:string;members:AccessMember[];selected:AccessMember|null},values:EntryValues,errors:EntryErrors,requestId:string,status:200|400|409=200)=>{
    const [products,grants]=await Promise.all([
      c.env.DB.prepare(ENTRY_PRODUCTS_SQL).bind(Number(canGrantCourses(c))).all<EntryProduct>(),
      member.selected&&canGrantCourses(c)?c.env.DB.prepare(ENTRY_GRANTS_SQL).bind(member.selected.id,Date.now()).all<EntryGrant>():Promise.resolve({results:[] as EntryGrant[]}),
    ]);
    return c.html(withAdminLocale(c.get('adminLocale'), () => adminLayout(tAdmin('주문 추가'),html`${commerceHeading('주문 추가','외부에서 결제받았거나 무료로 제공한 상품을 주문으로 기록합니다.',html`<a class="button ghost" href="/admin/shop/orders">주문 목록</a>${canGrantCourses(c)?html`<a class="button ghost" href="/admin/lms/learning">수강생 관리</a>`:''}`)}${orderEntryBody({...member,grants:grants.results,products:products.results,values,errors,requestId})}`,'/admin/shop/orders/new')),status);
  };
  app.get('/admin/shop/orders/new',async c=>{
    const denied=await orderEntryDenied(c);if(denied)return denied;
    return renderOrderEntry(c,await memberSearch(c),emptyEntryValues,{},randomHex(16));
  });
  app.post('/admin/shop/orders/new',async c=>{
    const denied=await orderEntryDenied(c);if(denied)return denied;
    if(!isSameOrigin(c))return c.text('요청 출처를 확인할 수 없습니다.',403);
    const data=await c.req.parseBody(),values=entryValues(data),userId=String(data.userId??''),requestId=String(data.requestId??'');
    const selected=/^[a-f0-9]{32}$/.test(userId)?await c.env.DB.prepare("SELECT id,name,email FROM users WHERE id=? AND status='active'").bind(userId).first<AccessMember>():null;
    const member={q:'',members:[] as AccessMember[],selected};
    const retry=(errors:EntryErrors,status:400|409,freshRequest=false)=>renderOrderEntry(c,member,values,errors,freshRequest||!/^[a-f0-9]{32}$/.test(requestId)?randomHex(16):requestId,status);
    const errors=orderEntryErrors(data);
    if(!selected&&!errors.member)errors.member='선택한 회원을 찾을 수 없습니다. 다시 검색해 선택하세요.';
    const input=adminOrderInput({...data,starts_at:localTime(data.starts_at),expires_at:localTime(data.expires_at)});
    if(Object.keys(errors).length||!input)return retry(Object.keys(errors).length?errors:{form:'입력값을 다시 확인하세요.'},400);
    const result=await createAdminOrder(c.env.DB,c.env.DATA_ENCRYPTION_KEY,input,c.get('adminActor').username,canGrantCourses(c));
    if(!result.body.ok)return result.status===409?retry({form:result.body.message??'이미 처리된 요청입니다.'},409,true):retry({product:result.body.message??'주문을 등록할 수 없습니다.'},400);
    await processCommerceAccessOutbox(c.env);
    await auditFor(c,'order.admin-create','order',result.body.id!,{entryType:input.entryType}).run();
    return c.redirect(`/admin/shop/orders/${result.body.id}`,303);
  });
  app.get('/admin/lms/access',async c=>{
    const denied=await requireModulePage(c,'lms')||await requirePagePermission(c,'enrollments.manage');if(denied)return denied;
    const {q,members,selected}=await memberSearch(c);
    const courses=selected ? (await c.env.DB.prepare("SELECT id,title FROM courses WHERE status!='archived' ORDER BY title LIMIT 500").all<{id:string;title:string}>()).results : [];
    const grants=selected?await c.env.DB.prepare(`SELECT g.id,g.source_type,g.starts_at,g.expires_at,g.status,c.title,o.order_number FROM course_access_grants g JOIN courses c ON c.id=g.course_id LEFT JOIN order_items i ON g.source_type='order' AND i.id=g.source_id LEFT JOIN orders o ON o.id=i.order_id WHERE g.user_id=? ORDER BY g.created_at DESC,g.id LIMIT 200`).bind(selected.id).all<AccessGrant>():{results:[] as AccessGrant[]};
    const saved=c.req.query('saved')==='1';
    const canRegisterOrder=!(await orderEntryDenied(c));
    return c.html(withAdminLocale(c.get('adminLocale'), () => accessManagementPage({ q, members, selected, courses, grants: grants.results, saved, canRegisterOrder, requestId: randomHex(16) })));
  });
  app.post('/admin/lms/access',async c=>{
    const denied=await requireModulePage(c,'lms')||await requirePagePermission(c,'enrollments.manage');if(denied)return denied;
    if(!isSameOrigin(c))return c.text('요청 출처를 확인할 수 없습니다.',403);
    const wantsJson = c.req.header('accept')?.includes('application/json');
    const invalid = (message: string) => wantsJson ? c.json({ error: 'invalid_input', message }, 400) : c.text(message, 400);
    const data=await c.req.parseBody(),userId=String(data.userId??''),reason=String(data.reason??'').trim();
    const period=periodInput(localTime(data.starts_at),localTime(data.expires_at));
    if(!/^[a-f0-9]{32}$/.test(userId)||reason.length<2||reason.length>500||!period)return invalid('회원, 기간과 사유를 확인하세요.');
    if(data.action==='grant'){
      const courseId=String(data.courseId??''),requestId=String(data.requestId??'');
      const user=await c.env.DB.prepare("SELECT id FROM users WHERE id=? AND status='active'").bind(userId).first();
      const course=await c.env.DB.prepare("SELECT id,duration_days FROM courses WHERE id=? AND status!='archived'").bind(courseId).first<{id:string;duration_days:number|null}>();
      if(!user||!course||!/^[a-f0-9]{32}$/.test(requestId))return invalid('유효한 회원과 강의를 선택하세요.');
      const startsAt=period.startsAt??Date.now(),expiresAt=period.expiresAt??(course.duration_days?startsAt+course.duration_days*86400000:null);
      if(!periodInput(startsAt,expiresAt))return invalid('종료일시는 시작일시 이후로 입력하세요.');
      const result=await grantEnrollment(c.env.DB,userId,course.id,'admin',requestId,c.get('adminActor').username,null,course.duration_days,{startsAt,expiresAt});
      if(result.created)await auditFor(c,'enrollment.grant','enrollment',result.id,{reason,courseId}).run();
    }else if(data.action==='update'){
      const grantId=String(data.grantId??''),status=String(data.status??'');
      if(status&&!['active','revoked'].includes(status))return invalid('권한 상태를 확인하세요.');
      const grant=await c.env.DB.prepare('SELECT id FROM course_access_grants WHERE id=? AND user_id=?').bind(grantId,userId).first();if(!grant)return wantsJson ? c.json({ error: 'not_found', message: '수강권을 찾을 수 없습니다.' }, 404) : c.notFound();
      const result=await changeGrant(c.env.DB,grantId,c.get('adminActor').username,reason,period.startsAt,period.expiresAt,status ? status as 'active'|'revoked' : undefined);
      if(result.status!==200)return invalid('기간과 변경 사유를 확인하세요.');
      await auditFor(c,'enrollment.grant-update','course_access_grant',grantId,{reason,status}).run();
    }else return invalid('처리 항목을 확인하세요.');
    const query = new URLSearchParams({ userId, saved: '1' });
    if (typeof data.q === 'string' && data.q.trim()) query.set('q', data.q.trim().slice(0, 100));
    const redirect = '/admin/lms/access?' + query;
    return wantsJson ? c.json({ redirect }) : c.redirect(redirect, 303);
  });
}

export function registerCommerceAdminApi(app:Hono<AppEnv>){
  const entryApiDenied=(c:Context<AppEnv>)=>requireEnabledModule(c,'shop')||requireApiPermission(c,'payments.manage');
  app.patch('/api/admin/lms/access/:id/status',async c=>{
    const denied=await requireModulePage(c,'lms')||requireApiPermission(c,'enrollments.manage');if(denied)return denied;
    const id=c.req.param('id'),data=await readJson(c.req),status=data.status;
    if(status!=='active'&&status!=='revoked')return c.json({error:'invalid_status'},400);
    const result=await changeGrant(c.env.DB,id,c.get('adminActor').username,String(data.reason??''),undefined,undefined,status);
    if(result.status===200)await auditFor(c,'enrollment.grant-update','course_access_grant',id,{reason:data.reason,status}).run();
    return c.json(result.body,result.status as 200|400|404|409);
  });
  app.get('/api/admin/commerce/members',async c=>{
    const denied=entryApiDenied(c);if(denied)return denied;
    const q = (c.req.query('q') ?? '').trim().slice(0, 100);
    return c.json(await memberPage(c, q));
  });
  app.get('/api/admin/lms/member-picker', async c => {
    const denied = requireEnabledModule(c, 'lms') || requireApiPermission(c, 'enrollments.manage');
    if (denied) return denied;
    const q = (c.req.query('q') ?? '').trim().slice(0, 100);
    return c.json(await memberPage(c, q), 200, { 'Cache-Control': 'no-store' });
  });
  app.get('/api/admin/commerce/members/:id',async c=>{
    const denied=entryApiDenied(c);if(denied)return denied;
    const id=c.req.param('id');if(!/^[a-f0-9]{32}$/.test(id))return c.json({error:'invalid_member'},400);
    const member=await c.env.DB.prepare("SELECT id,name,email FROM users WHERE id=? AND status='active'").bind(id).first<AccessMember>();
    if(!member)return c.json({error:'member_not_found',message:'활성 회원을 찾을 수 없습니다.'},404);
    const grants=canGrantCourses(c)?await c.env.DB.prepare(ENTRY_GRANTS_SQL).bind(id,Date.now()).all<EntryGrant>():{results:[] as EntryGrant[]};
    return c.json({member,grants:grants.results.map(g=>({courseId:g.course_id,title:g.title,startsAt:g.starts_at,expiresAt:g.expires_at}))});
  });
  app.post('/api/admin/shop/admin-orders',async c=>{
    const denied=entryApiDenied(c);if(denied)return denied;
    const input=adminOrderInput(await readJson(c.req));if(!input)return c.json({error:'invalid_input'},400);
    const result=await createAdminOrder(c.env.DB,c.env.DATA_ENCRYPTION_KEY,input,c.get('adminActor').username,canGrantCourses(c));
    if(result.body.ok)await processCommerceAccessOutbox(c.env);
    return c.json(result.body,result.status as 200|201|400|409);
  });
}
