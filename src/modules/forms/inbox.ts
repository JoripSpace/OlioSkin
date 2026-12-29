import { previewUser } from '../../../cms/extensions/preview-config.ts';
import { readBatch } from '../../admin/read-batch.ts';
import type { Context } from 'hono';
import type { AppEnv } from '../../types.ts';
import { adminHtml as html, tAdmin, withAdminLocale } from '../../admin/locale.ts';
import { hasPermission } from '../../admin/permissions.ts';
import { adminLayout, adminListHeading, adminListFilters, adminListStatus, adminSearchField, categoryLabels, formatDate, pagination } from '../../admin/ui.ts';
import { submissionLabels } from './service.ts';

const path = '/admin/forms/submissions';
const legacyLabels = { received: '신규', reviewing: '처리 중', replied: '답변 완료', closed: '종결' };
const labels = { ...submissionLabels, ...legacyLabels };
export type Entry = { source: 'form' | 'inquiry'; id: string; reference: string; title: string; subject: string; status: string; created_at: number };
export const categoryName = (title: string) => Object.hasOwn(categoryLabels, title) ? categoryLabels[title] : title;


function entryRow(item: Entry, manage: boolean, preview: boolean) {
  const legacy = item.source === 'inquiry';
  const id = encodeURIComponent(item.id);
  const href = legacy ? '/admin/inquiries/'+id : manage || preview ? path+'/'+id : '';
  const content = html`<span class="code-small">${legacy ? item.reference : item.reference.slice(0,12)}</span><strong>${legacy ? item.subject : item.title}</strong>`;
  return html`<tr>
    <td data-label="제출 내역" class="admin-title-cell">${href ? html`<a class="table-title" href=${href}>${content}</a>` : html`<div class="table-title">${content}</div>`}</td>
    <td data-label="폼 이름">${legacy ? categoryName(item.title) : item.title}</td>
    <td data-label="상태">${legacy
      ? adminListStatus(item.status, item.subject, legacyLabels, manage ? '/api/admin/inquiries/'+id+'/status' : '', {method:'POST'})
      : adminListStatus(item.status, item.title, submissionLabels, manage && item.status !== 'cancelled' ? '/api/admin/forms/submissions/'+id : '', {confirm:{cancelled:'접수를 취소할까요? 취소 후에는 다시 제출해야 합니다.'}})}</td>
    <td data-label="접수일">${formatDate(item.created_at)}</td>
    <td data-label="상세">${href ? html`<a class="table-action" href=${href}>열기</a>` : '권한 필요'}</td>
  </tr>`;
}

export async function formInbox(c: Context<AppEnv>) {
  const db = c.env.DB;
  const manage = hasPermission(c.get('adminActor').role, 'inquiries.manage');
  const preview = c.get('adminActor').username===previewUser && c.get('adminActor').role==='viewer';
  const q = (c.req.query('q') || '').trim().slice(0,100);
  const status = c.req.query('status') || '';
  const form = c.req.query('form') || '';
  const page = Math.min(100000, Math.max(1, parseInt(c.req.query('page') || '1', 10) || 1)), pageSize = 30;
  const conditions: string[] = [], values: string[] = [];
  if (preview) {
    const allowed = ["consultation"];
    conditions.push("form_id IN ("+allowed.map(()=>'?').join(',')+")");
    values.push(...allowed);
  }
  if (status) {
    if (!Object.hasOwn(labels, status)) return c.notFound();
    conditions.push('status=?');
    values.push(status);
  }
  const multi = form.startsWith('multi:');
  if (form) {
    let keys: unknown = [form];
    if (multi) {
      try { keys = JSON.parse(form.slice(6)); } catch { return c.notFound(); }
    }
    if (!Array.isArray(keys) || keys.length < 1 || keys.length > 30 || keys.some(key => typeof key !== 'string')) return c.notFound();
    conditions.push('('+keys.map(key => {
      const site = key.startsWith('site:');
      values.push(site ? key.slice(5) : key);
      return site ? "(source='inquiry' AND title=?)" : 'form_id=?';
    }).join(' OR ')+')');
  }
  if (q) {
    conditions.push('(reference LIKE ? OR subject LIKE ? OR title LIKE ?)');
    values.push(...Array(3).fill('%'+q+'%'));
  }
  const where = conditions.length ? ' WHERE '+conditions.join(' AND ') : '';
  const [rows,count,options] = await readBatch<[Entry,{count:number},{id:string;title:string}]>(c, [
    db.prepare('SELECT * FROM form_inbox'+where+' ORDER BY created_at DESC,id DESC,source LIMIT ? OFFSET ?').bind(...values,pageSize,(page-1)*pageSize),
    db.prepare('SELECT COUNT(*) count FROM form_inbox'+where).bind(...values),
    db.prepare("SELECT id,title FROM forms UNION SELECT 'site:'||category,category FROM inquiries ORDER BY title"),
  ]);
  const total = count.results[0]?.count || 0;
  const title = status === 'received' ? '신규 접수' : status === 'reviewing' ? '처리 중' : '전체 제출 내역';
  return c.html(withAdminLocale(c.get('adminLocale'), () => adminLayout(tAdmin(title), html`
    ${adminListHeading(title,'홈페이지에서 받은 문의와 신청을 접수 순서대로 확인합니다.',total)}
    <section class="panel admin-list-panel">
      ${adminListFilters(path,adminSearchField('submission-search',q,tAdmin('접수번호, 제목, 폼 이름'),tAdmin('제출 내역 검색')),html`
        <select name="form" aria-label="폼 이름"><option value="">전체 폼</option>${multi ? html`<option selected value="${form}">선택한 폼</option>` : ''}${options.results.map(row=>html`<option value="${row.id}"${row.id===form?html` selected`:''}>${row.id.startsWith('site:') ? categoryName(row.title) : row.title}</option>`)}</select>
        <select name="status" aria-label="처리 상태"><option value="">전체 상태</option>${Object.entries(labels).map(([key,label])=>html`<option value="${key}"${key===status?html` selected`:''}>${tAdmin(label)}</option>`)}</select>`,where?path:'')}
      ${rows.results.length ? html`<div class="admin-bulk-bar" data-list-actions="submissions"></div>` : ''}
      ${submissionTable(rows.results,manage,Boolean(where),preview)}
      ${pagination(path,{page,total,pageSize,q,form,status})}
    </section>`,status ? path+'?status='+status : path)));
}

export function submissionTable(entries: Entry[], manage: boolean, filtered = false, preview = false) {
  return entries.length ? html`<div class="admin-table-wrap"><table class="admin-table admin-inquiry-table">
        <thead><tr><th class="admin-title-cell">제출 내역</th><th>폼 이름</th><th>상태</th><th>접수일</th><th>상세</th></tr></thead>
        <tbody>${entries.map(item=>entryRow(item,manage,preview))}</tbody></table></div>` :
        html`<div class="empty admin-empty"><strong>${tAdmin(filtered?'조건에 맞는 제출 내역이 없습니다.':'아직 제출 내역이 없습니다.')}</strong></div>`;
}
