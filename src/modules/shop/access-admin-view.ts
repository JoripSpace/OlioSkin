import { tAdmin, adminHtml as html } from '../../admin/locale.ts';

import { adminLayout, adminListHeading, adminListStatus, adminSearchControls, adminSearchField, adminStatusReason, formatDate } from '../../admin/ui.ts';

export type AccessMember = { id: string; name: string; email: string };
export type AccessGrant = {
  id: string;
  title: string;
  source_type: string;
  starts_at: number | null;
  expires_at: number | null;
  status: string;
  order_number: string | null;
};

const accessPath = '/admin/lms/access';
const sources: Record<string, string> = { order: '구매', admin: '직접 부여', free: '무료 등록', legacy: '이관' };
const localValue = (value: number | null) => value === null ? '' : new Date(value + 9 * 3600000).toISOString().slice(0, 16);

function accessUrl(q: string, userId?: string) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (userId) params.set('userId', userId);
  return accessPath + (params.size ? '?' + params : '');
}

function grantStatus(grant: AccessGrant, now: number) {
  if (grant.status === 'revoked') return { label: '회수됨', tone: 'off' };
  if (grant.starts_at !== null && grant.starts_at > now) return { label: '시작 전', tone: 'pending' };
  if (grant.expires_at !== null && grant.expires_at <= now) return { label: '만료', tone: 'off' };
  return { label: '수강 가능', tone: 'on' };
}

function memberSearchPanel(q: string, members: AccessMember[]) {
  return html`<section class="panel admin-list-panel access-member-search" data-member-picker aria-labelledby="access-search-title">
    <div class="access-section-heading"><h3 id="access-search-title">회원 찾기</h3><p>수강권 목록을 볼 회원의 이름이나 이메일을 검색하세요.</p></div>
    <form class="admin-list-filters" action="${accessPath}" method="get" data-picker-search>
      ${adminSearchControls(adminSearchField('access-member-search', q, tAdmin('회원 이름 또는 이메일'), tAdmin('회원 검색')))}
      ${q ? html`<a class="admin-filter-reset" href="${accessPath}">초기화</a>` : ''}
    </form>
    <div class="access-search-results" data-member-results aria-label="회원 검색 결과" aria-live="polite"${q ? '' : html` hidden`}>
      ${q && members.length ? members.map(member => html`<a class="access-member-result" href="${accessUrl(q, member.id)}">
        <span><strong>${member.name || member.email}</strong>${member.name ? html`<small>${member.email}</small>` : ''}</span>
        <span>수강권 보기 <span aria-hidden="true">›</span></span>
      </a>`) : q ? html`<p class="member-picker-empty">일치하는 회원이 없습니다.</p>` : ''}
    </div>
  </section>`;
}

function accessDates(update: boolean) {
  return html`<div class="field-grid">
    <div class="field"><label for="${update ? 'edit' : 'new'}-access-start">시작 일시</label><input id="${update ? 'edit' : 'new'}-access-start" type="datetime-local" name="starts_at"/>${!update ? html`<small>비워 두면 즉시 시작합니다.</small>` : ''}</div>
    <div class="field"><label for="${update ? 'edit' : 'new'}-access-end">종료 일시</label><input id="${update ? 'edit' : 'new'}-access-end" type="datetime-local" name="expires_at"/><small>${update ? tAdmin('비워 두면 기간 제한이 없습니다.') : tAdmin('비워 두면 강의의 기본 수강 기간을 적용합니다.')}</small></div>
  </div>`;
}

function accessDialog(member: AccessMember, courses: { id: string; title: string }[], requestId: string, q: string, update = false) {
  const mode = update ? 'edit' : 'new';
  const title = update ? tAdmin('수강 기간 변경') : tAdmin('수강권 부여');
  return html`<dialog class="access-dialog" data-access-dialog="${mode}" aria-labelledby="${mode}-access-title">
    <div class="access-dialog-heading"><h3 id="${mode}-access-title">${title}</h3><p class="muted" data-access-subject>${member.name || member.email}</p></div>
    <form method="post" action="${accessPath}" data-access-form>
      <input type="hidden" name="action" value="${update ? 'update' : 'grant'}"/>
      <input type="hidden" name="userId" value="${member.id}"/>
      ${q ? html`<input type="hidden" name="q" value="${q}"/>` : ''}
      ${update ? html`<input type="hidden" name="grantId"/>` : html`
        <input type="hidden" name="requestId" value="${requestId}"/>
        <div class="field"><label for="access-course">강의</label><select id="access-course" name="courseId" required autofocus><option value="">강의 선택</option>${courses.map(course => html`<option value="${course.id}">${course.title}</option>`)}</select></div>`}
      <p class="muted access-timezone">한국 시간 기준</p>
      ${accessDates(update)}
      <div class="field"><label for="${mode}-access-reason">${update ? tAdmin('변경 사유') : tAdmin('부여 사유')}</label><input id="${mode}-access-reason" name="reason" required minlength="2" maxlength="500"/></div>
      <div class="access-dialog-actions"><button class="button ghost" type="button" data-access-close>취소</button><button class="button" type="submit">${update ? tAdmin('변경 저장') : tAdmin('수강권 부여')}</button></div>
    </form>
  </dialog>`;
}

function grantsTable(grants: AccessGrant[]) {
  const now = Date.now();
  return html`<div class="admin-table-wrap"><table class="admin-table access-table">
    <thead><tr><th class="admin-title-cell">강의</th><th>수강 기간</th><th>상태</th><th><span class="skip">관리</span></th></tr></thead>
    <tbody>${grants.map(grant => {
      const state = grantStatus(grant, now);
      return html`<tr><td data-label="강의" class="admin-title-cell"><div class="table-title"><strong>${grant.title}</strong><small>${sources[grant.source_type] ?? grant.source_type}${grant.order_number ? ' · ' + grant.order_number : ''}</small></div></td>
        <td data-label="수강 기간"><div class="access-period"><span>${grant.starts_at === null ? tAdmin('즉시 시작') : formatDate(grant.starts_at)}</span><span>${grant.expires_at === null ? tAdmin('종료일 없음') : '~ ' + formatDate(grant.expires_at)}</span></div></td>
        <td data-label="상태">${adminListStatus(grant.status,grant.title,{active:'사용',revoked:'회수'},'/api/admin/lms/access/'+encodeURIComponent(grant.id)+'/status',{ currentLabel:state.label,tone:state.tone,fields:adminStatusReason() })}</td>
        <td data-label="관리"><button class="table-action" type="button" data-access-open="edit" aria-haspopup="dialog" aria-label="${grant.title} 수강 기간 변경" data-grant-id="${grant.id}" data-grant-title="${grant.title}" data-starts-at="${localValue(grant.starts_at)}" data-expires-at="${localValue(grant.expires_at)}">기간 편집</button></td></tr>`;
    })}</tbody>
  </table></div>`;
}

export function accessManagementPage({ q, members, selected, courses, grants, saved, canRegisterOrder, requestId }: {
  q: string; members: AccessMember[]; selected: AccessMember | null; courses: { id: string; title: string }[];
  grants: AccessGrant[]; saved: boolean; canRegisterOrder: boolean; requestId: string;
}) {
  return adminLayout(tAdmin('수강 권한 관리'), html`<div class="access-management">
    ${adminListHeading(tAdmin('수강 권한 관리'), tAdmin('회원별 수강권 상태와 이용 기간을 관리합니다.'), selected ? grants.length : null, html`
      <a class="button ghost" href="/admin/lms/learning">수강생 관리</a>
      ${canRegisterOrder ? html`<a class="button ghost" href="/admin/shop/orders/new">수동 주문 등록</a>` : ''}`)}
    ${saved ? html`<span data-access-saved hidden></span>` : ''}
    ${selected ? html`<section class="panel admin-list-panel access-rights" aria-labelledby="access-rights-title">
      <header class="access-member-summary"><div><h3 id="access-rights-title">${selected.name || selected.email}님의 수강권</h3>${selected.name ? html`<p>${selected.email}</p>` : ''}</div>
        <div class="access-member-actions"><a class="button ghost" href="${accessUrl(q)}">회원 변경</a>
        ${courses.length ? html`<button class="button" type="button" data-access-open="new" aria-haspopup="dialog">수강권 부여</button>` : ''}</div>
      </header>
      ${grants.length ? grantsTable(grants) : html`<div class="empty admin-empty"><strong>부여된 수강권이 없습니다.</strong>${courses.length ? '' : html`<p>등록된 강의가 있어야 수강권을 부여할 수 있습니다.</p>`}</div>`}
      ${grants.length && !courses.length ? html`<p class="access-unavailable muted">새 수강권을 부여할 수 있는 강의가 없습니다.</p>` : ''}
    </section>
    ${courses.length ? accessDialog(selected, courses, requestId, q) : ''}
    ${grants.length ? accessDialog(selected, [], '', q, true) : ''}` : memberSearchPanel(q, members)}
  </div>`, accessPath);
}
