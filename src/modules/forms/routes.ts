import { previewUser, midnight } from '../../../cms/extensions/preview-config.ts';
import { tAdmin, adminHtml as html, withAdminLocale } from '../../admin/locale.ts';
import { Hono } from 'hono';

import { bodyLimit } from 'hono/body-limit';
import { adminLayout, adminListStatus, adminListHeading, adminListFilters, adminSearchField, pagination, formatDate } from '../../admin/ui.ts';
import { redirectToAdminAuth, requireEnabledModule, requireModulePage, requireApiPermission } from '../../admin/access.ts';
import { hasPermission } from '../../admin/permissions.ts';
import { auditFor } from '../../admin/audit.ts';
import { requireAdmin, consumeRateLimit, rateLimitKey, isSameOrigin, decryptJson, randomHex } from '../../security.ts';
import { readJson } from '../../lib/validation.ts';
import { periodInput } from '../lms/access.ts';
import { readFields, formAvailability, submitForm, changeSubmissionStatus, submissionStatuses, submissionLabels, type FormField, type FormRow, type SubmissionStatus } from './service.ts';
import type { AppEnv } from '../../types.ts';

const fieldTypes = { text: '한 줄 글', textarea: '여러 줄 글', email: '이메일', tel: '전화번호', select: '선택 목록', number: '숫자', date: '날짜' };

function definitionField(field?: FormField) {
  return html`<div class="application-field" data-definition-field>
    <div class="application-field-main">
      <label class="field">항목 이름<input name="field_label" value="${field?.label ?? ''}" maxlength="80" placeholder="예: 신청자 이름" required /></label>
      <label class="field">입력 형식<select name="field_type">${Object.entries(fieldTypes).map(([value, label]) => html`<option value=${value}${field?.type === value ? html` selected` : ''}>${label}</option>`)}</select></label>
      <label class="application-field-required"><input name="field_required" type="checkbox"${field?.required ? html` checked` : ''} /> 필수 입력</label>
      <button class="button ghost small" type="button" data-definition-remove>삭제</button>
    </div>
    <label class="field application-field-options" data-definition-options${field?.type === 'select' ? '' : html` hidden`}>선택 항목<textarea name="field_options" rows="3" placeholder="선택지를 한 줄에 하나씩 입력하세요.">${field?.options.join('\n') ?? ''}</textarea></label>
    <details class="application-field-key">
      <summary>항목 키</summary>
      <label class="field">항목 키<input name="field_key" value="${field?.key ?? ''}" pattern="[a-z][a-z0-9_]{0,39}" maxlength="40" required /><small>양식 연동에 쓰는 값입니다. 이미 연결된 항목은 키를 유지하세요.</small></label>
    </details>
  </div>`;
}

function definitionDate(name: 'opens_at' | 'closes_at' | 'event_at', label: string, form?: FormRow) {
  const value = form?.[name];
  return html`<label class="field">${label}<input name=${name} type="datetime-local" data-time-value="${value == null ? '' : new Date(value).toISOString()}" /></label>`;
}

function editor(form?: FormRow) {
  const title = form?.title || tAdmin('신청 양식 만들기');
  const fields = form ? readFields(JSON.parse(form.fields_json)) ?? [] : [];
  const eventDetails = form?.kind === 'event' || Boolean(form?.event_at || form?.location);
  return adminLayout(title, html`<div class="admin-page application-editor-page">
    <div class="admin-breadcrumb"><a href="/admin/forms">신청 접수</a><span>/</span><span>${form ? tAdmin('양식 편집') : tAdmin('양식 추가')}</span></div>
    <form data-definition-form data-id="${form?.id ?? ''}" data-version="${form?.updated_at ?? 0}" novalidate>
      <div class="admin-page-heading">
        <h2>${title}</h2>
        <div class="admin-heading-actions">
          <a class="button ghost" href="/admin/forms">${tAdmin('목록으로')}</a>
          ${form ? html`<a class="button ghost" href=${'/admin/forms/'+ encodeURIComponent(form.id) + '/submissions'}>신청 내역</a>` : ''}
          <button class="button" type="submit">양식 저장</button>
        </div>
      </div>
      <div class="application-editor-layout">
        <div class="application-editor-stack">
          <section class="panel application-editor-section" aria-labelledby="application-basics">
            <h3 id="application-basics">양식 기본 정보</h3>
            <div class="field-grid">
              <label class="field">양식 이름<input name="title" maxlength="150" value="${form?.title ?? ''}" required /></label>
              <label class="field">신청 유형<select name="kind"><option value="consultation">상담 신청</option><option value="event"${form?.kind === 'event' ? html` selected` : ''}>행사·설명회</option></select></label>
              <label class="field full">신청 안내<textarea name="description" maxlength="3000" rows="3">${form?.description ?? ''}</textarea></label>
            </div>
            <details class="application-editor-details"${form ? '' : html` open`}>
              <summary>양식 주소</summary>
              <label class="field">주소 이름<input name="slug" value="${form?.slug ?? ''}" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxlength="80" placeholder="consultation-form" required /><small>영문 소문자, 숫자, 하이픈을 사용합니다.${form ? tAdmin(' 주소를 바꾸면 홈페이지에 연결된 주소도 바꿔야 합니다.') : ''}</small></label>
            </details>
          </section>
          <section class="panel application-editor-section" aria-labelledby="application-inputs">
            <div class="application-fields-heading">
              <h3 id="application-inputs">신청자가 입력할 항목</h3>
              <button class="button ghost small" type="button" data-definition-add${fields.length >= 16 ? html` disabled` : ''}>항목 추가</button>
            </div>
            <div data-definition-fields>${fields.map(definitionField)}</div>
            <p class="muted application-fields-empty" data-definition-empty${fields.length ? html` hidden` : ''}>항목을 추가해 신청자에게 받을 정보를 정하세요.</p>
            <template data-definition-template>${definitionField()}</template>
          </section>
          <section class="panel application-editor-section" aria-labelledby="application-consent">
            <h3 id="application-consent">개인정보 수집·이용 동의</h3>
            <label class="field">동의 안내<textarea name="consent_text" maxlength="5000" rows="5">${form?.consent_text ?? ''}</textarea><small>접수를 열기 전에 수집 항목, 이용 목적, 보유 기간, 동의 거부 시 안내를 입력하세요.</small></label>
          </section>
        </div>
        <aside class="panel application-editor-section" aria-labelledby="application-intake">
          <h3 id="application-intake">접수 설정</h3>
          <label class="field">접수 상태<select name="enabled"><option value="0">접수 닫기</option><option value="1"${form?.enabled ? html` selected` : ''}>접수 열기</option></select></label>
          ${definitionDate('opens_at', '접수 시작', form)}
          ${definitionDate('closes_at', '접수 종료', form)}
          <label class="field">모집 정원<input name="capacity" type="number" min="1" max="100000" value="${form?.capacity ?? ''}" /><small>비워두면 정원 제한 없이 접수합니다.</small></label>
          <div class="application-event-settings" data-definition-event${eventDetails ? '' : html` hidden`}>
            ${definitionDate('event_at', '행사 일시', form)}
            <label class="field">행사 장소<input name="location" maxlength="300" value="${form?.location ?? ''}" /></label>
          </div>
        </aside>
      </div>
    </form>
  </div>`, '/admin/forms');
}

export function registerApplicationForms(app:Hono<AppEnv>){
  app.use('/api/cms/v1/forms*',bodyLimit({maxSize:24000}));
  app.use('/api/cms/v1/forms*',async(c,next)=>{
    c.header('Cache-Control','private, no-store');
    if(!c.get('enabledModuleIds')?.has('forms'))return c.json({error:'module_disabled'},404);
    await next();
  });
  app.get('/api/cms/v1/forms',async c=>{
    const kind=c.req.query('kind');
    if(kind&&!['consultation','event'].includes(kind))return c.json({error:'invalid_filter'},400);
    const {results}=await c.env.DB.prepare(`SELECT id,slug,title,description,kind,event_at,location,opens_at,closes_at,capacity,enabled,updated_at FROM forms WHERE enabled=1${kind?' AND kind=?':''} ORDER BY event_at,id LIMIT 100`).bind(...(kind?[kind]:[])).all<FormRow>();
    return c.json({data:results.map(row=>({...row,state:formAvailability(row)})),meta:{apiVersion:'v1'}});
  });
  app.get('/api/cms/v1/forms/:slug',async c=>{
    const row=await c.env.DB.prepare('SELECT * FROM forms WHERE slug=? AND enabled=1').bind(c.req.param('slug')).first<FormRow>();
    if(!row)return c.json({error:'not_found'},404);
    const count=await c.env.DB.prepare(`SELECT COUNT(*) count FROM form_submissions WHERE form_id=? AND status!='cancelled'`).bind(row.id).first<{count:number}>();
    return c.json({data:{slug:row.slug,title:row.title,description:row.description,kind:row.kind,fields:JSON.parse(row.fields_json),consentText:row.consent_text,version:row.updated_at,eventAt:row.event_at,location:row.location,state:formAvailability(row),remaining:row.capacity===null?null:Math.max(0,row.capacity-(count?.count||0))},meta:{apiVersion:'v1'}});
  });
  app.post('/api/cms/v1/forms/:slug/submissions',async c=>{
    if(!isSameOrigin(c))return c.json({error:'invalid_origin'},403);
    if(!await consumeRateLimit(c.env.DB,await rateLimitKey(c,'application-submit'),20,15*60000))return c.json({error:'rate_limited'},429);
    const form=await c.env.DB.prepare('SELECT * FROM forms WHERE slug=?').bind(c.req.param('slug')).first<FormRow>();
    if(!form)return c.json({error:'not_found'},404);
    const input=await readJson(c.req);
    const result=await submitForm(c.env.DB,form,input,c.req.header('Idempotency-Key')||'',c.env.DATA_ENCRYPTION_KEY,c.env.SESSION_HASH_SALT);
    return c.json(result.body,result.status as 200|201|400|409);
  });
  app.use('/api/admin/forms*',bodyLimit({maxSize:64000}));
  app.use('/api/admin/forms*',requireAdmin);
  app.use('/api/admin/forms*',async(c,next)=>{const denied=requireEnabledModule(c,'forms');if(denied)return denied;if(!c.get('adminActor').setupCompleted)return c.json({error:'onboarding_required'},403);await next();});
  app.use('/admin/forms*',async(c,next)=>{const denied=await requireModulePage(c,'forms');if(denied)return denied;if(!c.get('adminActor').setupCompleted)return redirectToAdminAuth(c, '/admin/onboarding');await next();});
  app.get('/admin/forms',async c=>{
    const denied=await requireModulePage(c,'forms');if(denied)return denied;
    const q=(c.req.query('q')||'').trim().slice(0,100),page=Math.max(1,parseInt(c.req.query('page')||'1',10)||1),size=30;
    const [rows,count]=await Promise.all([
      c.env.DB.prepare(`SELECT f.*, (SELECT COUNT(*) FROM form_submissions s WHERE s.form_id=f.id) submission_count FROM forms f WHERE title LIKE ? ORDER BY created_at DESC,id LIMIT ? OFFSET ?`).bind(`%${q}%`,size,(page-1)*size).all<FormRow & {submission_count:number}>(),
      c.env.DB.prepare('SELECT COUNT(*) count FROM forms WHERE title LIKE ?').bind(`%${q}%`).first<{count:number}>(),
    ]);
    const canManage=hasPermission(c.get('adminActor').role,'inquiries.manage');
    return c.html(withAdminLocale(c.get('adminLocale'), () => adminLayout(tAdmin('신청 접수'), html`
      ${adminListHeading(tAdmin('신청 접수'), tAdmin('상담·설명회 양식을 만들고 양식별 신청자를 관리합니다.'), count?.count || 0, canManage ? html`<a class="button" href="/admin/forms/new">양식 추가</a>` : html``)}
      <section class="panel admin-list-panel">
        ${adminListFilters('/admin/forms', adminSearchField('form-search', q, tAdmin('양식명 검색'), tAdmin('양식 검색')), '', q ? '/admin/forms' : '')}
        ${rows.results.length ? html`<div class="admin-table-wrap"><table class="admin-table">
          <thead><tr><th class="admin-title-cell">양식</th><th>종류</th><th>상태</th><th>신청</th>${canManage ? html`<th>관리</th>` : ""}</tr></thead>
          <tbody>${rows.results.map(row => html`<tr>
            <td data-label="양식" class="admin-title-cell"><div class="table-title"><strong>${row.title}</strong><small>/${row.slug}</small></div></td>
            <td data-label="종류">${row.kind === 'event' ? tAdmin('행사') : tAdmin('상담')}</td>
            <td data-label="상태">${adminListStatus(String(row.enabled ? 1 : 0), row.title, { '0': '접수 닫기', '1': '접수 열기' }, hasPermission(c.get('adminActor').role, 'inquiries.manage') ? '/api/admin/forms/' + encodeURIComponent(row.id) + '/status' : '', { tone: row.enabled ? 'on' : 'off' })}</td>
            <td data-label="신청"><a class="table-action" href="/admin/forms/${row.id}/submissions">${row.submission_count}건 보기</a></td>
            ${canManage ? html`<td data-label="관리"><a class="button ghost small" href="/admin/forms/${row.id}/edit">편집</a></td>` : ""}
          </tr>`)}</tbody>
        </table></div>` : q ? html`<div class="empty admin-empty"><strong>${tAdmin('조건에 맞는 양식이 없습니다.')}</strong><p>${tAdmin('검색어를 바꾸거나 초기화해 보세요.')}</p><a class="button ghost small" href="/admin/forms">${tAdmin('필터 초기화')}</a></div>` : html`<div class="empty admin-empty"><strong>등록된 양식이 없습니다.</strong><p>새 양식을 추가해 상담·행사 접수를 시작할 수 있습니다.</p></div>`}
        ${pagination('/admin/forms', { page, total: count?.count || 0, pageSize: size })}
      </section>`, '/admin/forms')));
  });
  for(const route of ['/admin/forms/new','/admin/forms/:id/edit'])app.get(route,async c=>{
    const denied=await requireModulePage(c,'forms');if(denied)return denied;
    const permission=requireApiPermission(c,'inquiries.manage');if(permission)return permission;
    const id=c.req.param('id'),form=id?await c.env.DB.prepare('SELECT * FROM forms WHERE id=?').bind(id).first<FormRow>():null;
    if(id&&!form)return c.notFound();
    return c.html(withAdminLocale(c.get('adminLocale'), () => editor(form||undefined)));
  });
  async function save(c:Parameters<typeof requireEnabledModule>[0]){
    const input=await readJson(c.req),fields=readFields(input.fields),period=periodInput(input.opens_at,input.closes_at),event=periodInput(input.event_at,null);
    const title=typeof input.title==='string'?input.title.trim():'',slug=typeof input.slug==='string'?input.slug.trim():'',description=String(input.description||'').trim(),consent=String(input.consent_text||'').trim(),location=String(input.location||'').trim(),kind=String(input.kind||''),enabled=input.enabled===true||input.enabled==='1';
    const capacity=input.capacity===undefined||input.capacity===null||input.capacity===''?null:Number(input.capacity);
    if(!title||title.length>150||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>80||description.length>3000||consent.length>5000||location.length>300||!fields||!period||!event||!['consultation','event'].includes(kind)||enabled&&!consent||capacity!==null&&(!Number.isSafeInteger(capacity)||capacity<1||capacity>100000))return c.json({error:'invalid_input',message:'입력 항목과 동의 안내·접수기간을 확인해 주세요.'},400);
    if(c.req.param('id')&&(!Number.isSafeInteger(input.version)||Number(input.version)<0))return c.json({error:'invalid_version'},400);
    const id=c.req.param('id')||randomHex(16),now=Math.max(Date.now(),Number(input.version||0)+1);
    if(c.req.param('id')){
      const previous=await c.env.DB.prepare('SELECT updated_at FROM forms WHERE id=?').bind(id).first<{updated_at:number}>();
      if(!previous)return c.json({error:'not_found'},404);
      if(previous.updated_at!==input.version)return c.json({error:'version_conflict',message:'다른 곳에서 양식이 변경됐습니다. 수정 내용을 확인한 뒤 화면을 새로고침해 주세요.'},409);
      const result=await c.env.DB.prepare(`UPDATE forms SET slug=?,title=?,description=?,kind=?,fields_json=?,consent_text=?,enabled=?,opens_at=?,closes_at=?,event_at=?,location=?,capacity=?,updated_at=? WHERE id=? AND updated_at=?`).bind(slug,title,description,kind,JSON.stringify(fields),consent,enabled?1:0,period.startsAt,period.expiresAt,event.startsAt,location,capacity,now,id,input.version).run();
      if(!result.meta.changes)return c.json({error:'version_conflict',message:'다른 곳에서 양식이 변경됐습니다. 수정 내용을 확인한 뒤 화면을 새로고침해 주세요.'},409);
    }else await c.env.DB.prepare(`INSERT INTO forms(id,slug,title,description,kind,fields_json,consent_text,enabled,opens_at,closes_at,event_at,location,capacity,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,slug,title,description,kind,JSON.stringify(fields),consent,enabled?1:0,period.startsAt,period.expiresAt,event.startsAt,location,capacity,now,now).run();
    await auditFor(c,'form.save','form',id).run();
    return c.json({ok:true,id,version:now});
  }
  app.post('/api/admin/forms',save);
  app.patch('/api/admin/forms/:id',save);
  app.patch('/api/admin/forms/:id/status',async c=>{
    const id=c.req.param('id'),status=String((await readJson(c.req)).status);
    if(!['0','1'].includes(status))return c.json({error:'invalid_status'},400);
    const result=await c.env.DB.prepare(`UPDATE forms SET enabled=?,updated_at=MAX(?,updated_at+1) WHERE id=? AND (?=0 OR TRIM(consent_text)<>'')`).bind(Number(status),Date.now(),id,Number(status)).run();
    if(!result.meta.changes){
      if(!await c.env.DB.prepare('SELECT id FROM forms WHERE id=?').bind(id).first())return c.json({error:'not_found'},404);
      return c.json({error:'consent_required',message:'접수를 열려면 개인정보 수집·이용 동의 안내를 입력해 주세요.'},409);
    }
    await auditFor(c,'form.status','form',id,{enabled:status==='1'}).run();
    return c.json({ok:true});
  });
  app.patch('/api/admin/forms/submissions/:id',async c=>{
    const input=await readJson(c.req);
    const result=await changeSubmissionStatus(c.env.DB,c.req.param('id'),String(input.status) as SubmissionStatus,input.note === undefined ? null : String(input.note || ''),c.get('adminActor').username);
    if(result.status===200)await auditFor(c,'submission.status','submission',c.req.param('id'),{status:input.status}).run();
    return c.json(result.body,result.status as 200|400|404|409);
  });
  app.get('/admin/forms/:id/submissions',async c=>{
    const denied=await requireModulePage(c,'forms');if(denied)return denied;
    const form=await c.env.DB.prepare('SELECT * FROM forms WHERE id=?').bind(c.req.param('id')).first<FormRow>();if(!form)return c.notFound();
    const status=c.req.query('status')||'',page=Math.max(1,parseInt(c.req.query('page')||'1',10)||1),size=30;
    if(status&&!submissionStatuses.includes(status as SubmissionStatus))return c.notFound();
    const where=`form_id=?${status?' AND status=?':''}`,values=status?[form.id,status]:[form.id];
    const [rows,count]=await Promise.all([c.env.DB.prepare(`SELECT id,status,created_at FROM form_submissions WHERE ${where} ORDER BY created_at DESC,id LIMIT ? OFFSET ?`).bind(...values,size,(page-1)*size).all<{id:string;status:SubmissionStatus;created_at:number}>(),c.env.DB.prepare(`SELECT COUNT(*) count FROM form_submissions WHERE ${where}`).bind(...values).first<{count:number}>()]);
    return c.html(withAdminLocale(c.get('adminLocale'), () => adminLayout(tAdmin('신청 내역'),html`<div class="admin-breadcrumb"><a href="/admin/forms">신청 접수</a><span aria-hidden="true">/</span><span>신청 내역</span></div>${adminListHeading(form.title,tAdmin('연락처와 신청 내용은 권한을 확인한 상세 화면에서 표시합니다.'),count?.count||0,html`${hasPermission(c.get('adminActor').role,'inquiries.manage')?html`<a href=${'/admin/forms/'+encodeURIComponent(form.id)+'/edit'} class="button ghost">양식 편집</a>`:''}`)}<section class="panel admin-list-panel"><form class="admin-list-filters" method="get" data-admin-filters><select name="status" aria-label="${tAdmin('상태')}"><option value="">전체 상태</option>${submissionStatuses.map(value=>html`<option value="${value}"${value===status?html` selected`:''}>${tAdmin(submissionLabels[value])}</option>`)}</select><button class="button ghost small" type="submit">조회</button>${status?html`<a class="admin-filter-reset" href="/admin/forms/${form.id}/submissions">필터 초기화</a>`:''}</form>${rows.results.length?html`<table class="admin-table"><thead><tr><th>접수번호</th><th>상태</th><th>접수일</th></tr></thead><tbody>${rows.results.map(row=>html`<tr><td data-label="접수번호"><a href="/admin/forms/submissions/${row.id}">${row.id.slice(0,12)}</a></td><td data-label="상태">${adminListStatus(row.status, row.id.slice(0,12), submissionLabels, row.status !== 'cancelled' && hasPermission(c.get('adminActor').role, 'inquiries.manage') ? '/api/admin/forms/submissions/' + encodeURIComponent(row.id) : '', { confirm: { cancelled: '신청을 취소할까요?' } })}</td><td data-label="접수일">${formatDate(row.created_at)}</td></tr>`)}</tbody></table>`:html`<div class="empty admin-empty"><strong>${status?tAdmin('이 상태의 신청이 없습니다.'):tAdmin('아직 접수된 신청이 없습니다.')}</strong></div>`}${pagination(`/admin/forms/${form.id}/submissions`,{page,total:count?.count||0,pageSize:size})}</section>`,'/admin/forms')));
  });
  app.get('/admin/forms/submissions/:id',async c=>{
    const denied=await requireModulePage(c,'forms');if(denied)return denied;
    const actor = c.get('adminActor');
    const preview = actor.username === previewUser && actor.role === 'viewer';
    if(!preview){const permission=requireApiPermission(c,'inquiries.manage');if(permission)return permission;}
    const row=await c.env.DB.prepare(`SELECT s.*,f.title form_title FROM form_submissions s JOIN forms f ON f.id=s.form_id WHERE s.id=?`).bind(c.req.param('id')).first<{id:string;form_id:string;form_title:string;payload_cipher:string;schema_json:string;consent_text:string;consent_at:number;status:SubmissionStatus;internal_note:string}>();
    if(!row)return c.notFound();
    if(preview && (row.form_id !== 'consultation' || row.consent_at < midnight()
      || !readFields(JSON.parse(row.schema_json))?.every(field=>field.type==='select')))return c.notFound();
    const payload=await decryptJson<Record<string,string>>(row.payload_cipher,c.env.DATA_ENCRYPTION_KEY),fields=readFields(JSON.parse(row.schema_json))||[];
    const history=await c.env.DB.prepare('SELECT previous_status,next_status,actor_id,created_at FROM form_submission_history WHERE submission_id=? ORDER BY created_at DESC,id LIMIT 100').bind(row.id).all<{previous_status:SubmissionStatus;next_status:SubmissionStatus;actor_id:string;created_at:number}>();
    return c.html(withAdminLocale(c.get('adminLocale'), () => adminLayout(tAdmin('신청 상세'),html`<div class="admin-page-heading"><h2>${row.form_title}</h2><a href="/admin/forms/${row.form_id}/submissions">목록으로</a></div><section class="panel"><dl>${fields.map(field=>html`<dt>${field.label}</dt><dd style="white-space:pre-wrap">${payload[field.key]||'—'}</dd>`)}</dl><details><summary>신청 시 동의 안내</summary><p>${row.consent_text}</p><small>${formatDate(row.consent_at)}</small></details></section>${preview?'':html`<form class="panel" data-submission-form data-id="${row.id}"><label>처리 상태<select name="status">${submissionStatuses.map(value=>html`<option value="${value}"${value===row.status?html` selected`:''}>${tAdmin(submissionLabels[value])}</option>`)}</select></label><label class="field">내부 메모<textarea name="note" maxlength="5000">${row.internal_note}</textarea></label><button class="button">처리 저장</button><div data-form-message></div></form>`}<section class="panel"><h3>처리 이력</h3>${history.results.map(item=>html`<p>${tAdmin(submissionLabels[item.previous_status])} → ${tAdmin(submissionLabels[item.next_status])} · ${item.actor_id} · ${formatDate(item.created_at)}</p>`)}</section>`,'/admin/forms')));
  });
}
