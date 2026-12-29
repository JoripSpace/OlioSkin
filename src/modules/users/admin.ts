import { readBatch } from '../../admin/read-batch.ts';
import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, isValidNewPassword } from '../../lib/password-policy.ts';
import { tAdmin, adminHtml as html, withAdminLocale } from '../../admin/locale.ts';
import { Hono } from 'hono';

import { auditFor } from '../../admin/audit.ts';
import { requireApiPermission, requireEnabledModule, requireModulePage } from '../../admin/access.ts';
import { adminRoles, hasPermission, isSuperAdmin, type AdminRole } from '../../admin/permissions.ts';
import { adminDrawer, adminListStatus, adminStatusReason, adminLayout, adminListFilters, adminListHeading, adminSearchField, adminToggle, formatAdminDate as formatDate, pagination, renderAdminPage, richDocumentEditor } from '../../admin/ui.ts';
import { readJson } from '../../lib/validation.ts';
import { hashPassword, randomHex } from '../../security.ts';
import type { AppEnv } from '../../types.ts';
import {
  fieldAppliesTo,
  fieldOptions,
  getUserMetaField,
  listUserMetaFields,
  readUserMeta,
  rawUserMetaValues,
  unknownUserMetaKeys,
  userMetaFieldTypes,
  userMetaFieldTypeLabels,
  userMetaTargetLabels,
  userMetaValueStatement,
  userMetaWriteStatements,
  type UserMetaField,
  type UserMetaFieldType,
  type UserMetaSubjectType,
  type UserMetaTargetScope,
} from './meta.ts';

type UserRow = {
  id: string;
  email: string;
  name: string;
  status: 'active' | 'blocked' | 'withdrawn';
  email_verified_at: number | null;
  last_login_at: number | null;
  created_at: number;
};

const userStatusLabels = { active: '정상', blocked: '차단', withdrawn: '탈퇴' } as const;
const adminRoleLabels: Record<AdminRole, string> = {
  super_admin: '최고 관리자', owner: '최고 관리자(이전 역할)', manager: '운영 관리자', editor: '콘텐츠 운영', support: '문의·회원 운영', commerce: '상품·주문 운영', instructor: '강의 운영', viewer: '조회 전용',
};

type MemberListRow = {
  kind: 'member' | 'admin';
  id: string;
  username: string | null;
  name: string;
  email: string;
  role: AdminRole | null;
  status: 'active' | 'blocked' | 'withdrawn' | 'disabled';
  email_verified_at: number | null;
  setup_completed: number | null;
  last_login_at: number | null;
  created_at: number;
};

const adminStatusLabels = { active: '사용 중', disabled: '중지됨' } as const;
const memberSettingsTabs = [
  ['registration', '회원가입', '가입 허용과 안내 문구'],
  ['legal', '약관·개인정보', '이용약관과 개인정보처리방침'],
  ['fields', '사용자 필드', '회원·관리자 확장 입력 항목'],
] as const;

function booleanInput(value: unknown, fallback = false) {
  if (value === undefined) return fallback;
  return value === true || value === 1 || value === '1' || value === 'true' || value === 'on';
}

function parseOptions(value: unknown, type: UserMetaFieldType) {
  if (type !== 'select') return [];
  const values = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? (() => {
        try {
          const parsed = JSON.parse(value);
          return Array.isArray(parsed) ? parsed : value.split(/\r?\n/);
        } catch {
          return value.split(/\r?\n/);
        }
      })()
      : [];
  return [...new Set(values.map((item) => typeof item === 'string' ? item.trim() : '').filter(Boolean))].slice(0, 100);
}

function parseMetaFieldInput(data: Record<string, unknown>, current?: UserMetaField) {
  const fieldLabel = typeof data.label === 'string' ? data.label.trim() : current?.field_label ?? '';
  const fieldKey = typeof data.key === 'string' ? data.key.trim().toLowerCase() : current?.field_key ?? '';
  const fieldType = String(data.type ?? current?.field_type ?? 'text') as UserMetaFieldType;
  const targetScope = String(data.target_scope ?? current?.target_scope ?? 'member') as UserMetaTargetScope;
  const showOnRegistration = targetScope === 'admin' ? false : booleanInput(data.show_on_registration, Boolean(current?.show_on_registration));
  const requiredOnRegistration = showOnRegistration && booleanInput(data.required_on_registration, Boolean(current?.required_on_registration));
  const options = parseOptions(data.options ?? current?.options_json, fieldType);
  const description = typeof data.description === 'string' ? data.description.trim() : current?.description ?? '';
  const placeholder = typeof data.placeholder === 'string' ? data.placeholder.trim() : current?.placeholder ?? '';
  const sortOrderRaw = data.sort_order ?? current?.sort_order ?? 0;
  const sortOrder = Number(sortOrderRaw);
  const enabled = booleanInput(data.enabled, current ? Boolean(current.enabled) : true);
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(fieldKey)) return { error: '고유 키는 영문 소문자로 시작하고 영문 소문자·숫자·밑줄만 사용할 수 있습니다.' } as const;
  if (fieldLabel.length < 1 || fieldLabel.length > 100) return { error: '필드명을 확인해 주세요.' } as const;
  if (!userMetaFieldTypes.includes(fieldType)) return { error: '지원하지 않는 입력 유형입니다.' } as const;
  if (!['member', 'admin', 'both'].includes(targetScope)) return { error: '적용 대상을 확인해 주세요.' } as const;
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 1_000_000) return { error: '표시 순서를 확인해 주세요.' } as const;
  if (description.length > 500 || placeholder.length > 200) return { error: '설명 또는 입력 안내 문구 길이를 확인해 주세요.' } as const;
  if (fieldType === 'select' && !options.length) return { error: '단일 선택 필드는 선택지를 하나 이상 입력해 주세요.' } as const;
  if (requiredOnRegistration && !showOnRegistration) return { error: '회원가입 표시를 켠 필드만 필수로 설정할 수 있습니다.' } as const;
  return {
    value: {
      field_key: fieldKey,
      field_label: fieldLabel,
      field_type: fieldType,
      target_scope: targetScope,
      show_on_registration: showOnRegistration ? 1 : 0,
      required_on_registration: requiredOnRegistration ? 1 : 0,
      options_json: JSON.stringify(options),
      description,
      placeholder,
      sort_order: sortOrder,
      enabled: enabled ? 1 : 0,
    },
  } as const;
}

async function readSiteSettings(db: D1Database) {
  const keys = [
    'registration_enabled', 'registration_message', 'registration_email_verification_required',
    'terms_title', 'terms_version', 'terms_content',
    'privacy_title', 'privacy_version', 'privacy_content', 'privacy_retention',
  ];
  const { results } = await db.prepare(
    `SELECT setting_key,setting_value FROM site_settings WHERE setting_key IN (${keys.map(() => '?').join(',')})`,
  ).bind(...keys).all<{ setting_key: string; setting_value: string }>();
  return Object.fromEntries(results.map((row) => [row.setting_key, row.setting_value]));
}

function memberSettingsTabNav(selected: string) {
  return html`<nav class="admin-settings-tabs" aria-label="회원 설정">${memberSettingsTabs.map(([value, label]) => html`<a class="admin-settings-tab ${selected === value ? 'is-active' : ''}" data-admin-settings-tab data-tab=${value} href=${`/admin/users/settings?tab=${value}`} aria-current=${selected === value ? 'page' : undefined}>${tAdmin(label)}</a>`)}</nav>`;
}

function userMetaFieldForm(field?: UserMetaField) {
  const prefix = `user-meta-${field?.id ?? 'new'}`;
  const options = field ? fieldOptions(field).join('\n') : '';
  const hasValues = Boolean(field?.value_count);
  return html`<form class="board-field-editor" data-user-meta-field-form data-id="${field?.id ?? ''}">
    <div class="field-grid board-field-editor-grid">
      <div class="field"><label for="${`${prefix}-label`}">필드명</label><input id="${`${prefix}-label`}" name="label" value="${field?.field_label ?? ''}" maxlength="100" required /></div>
      <div class="field"><label for="${`${prefix}-key`}">고유 키</label><input id="${`${prefix}-key`}" name="key" value="${field?.field_key ?? ''}" pattern="[a-z][a-z0-9_]{0,63}" maxlength="64" ${field ? 'readonly' : ''} required />${field ? html`<small>저장된 값과 연결된 키는 변경할 수 없습니다.</small>` : html`<small>영문 소문자, 숫자, 밑줄을 사용합니다.</small>`}</div>
      <div class="field"><label for="${`${prefix}-target`}">적용 대상</label><select id="${`${prefix}-target`}" name="target_scope">${Object.entries(userMetaTargetLabels).map(([value, label]) => html`<option value="${value}"${field?.target_scope === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select></div>
      <div class="field"><label for="${`${prefix}-type`}">입력 유형</label><select id="${`${prefix}-type`}" name="type" ${hasValues ? 'disabled' : ''}>${Object.entries(userMetaFieldTypeLabels).map(([value, label]) => html`<option value="${value}"${field?.field_type === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select>${hasValues ? html`<input type="hidden" name="type" value="${field?.field_type ?? 'text'}" /><small>저장된 값이 있어 입력 유형을 변경할 수 없습니다.</small>` : ''}</div>
      <div class="field"><label for="${`${prefix}-sort`}">표시 순서</label><input id="${`${prefix}-sort`}" name="sort_order" type="number" min="0" max="1000000" value="${String(field?.sort_order ?? 0)}" required /></div>
      <div class="field full"><label for="${`${prefix}-description`}">설명</label><input id="${`${prefix}-description`}" name="description" value="${field?.description ?? ''}" maxlength="500" placeholder="필드의 용도와 입력 조건을 안내합니다." /></div>
      <div class="field full"><label for="${`${prefix}-placeholder`}">입력 안내 문구</label><input id="${`${prefix}-placeholder`}" name="placeholder" value="${field?.placeholder ?? ''}" maxlength="200" /></div>
      <div class="field full"><label for=${`${prefix}-options`}>선택지</label><textarea id=${`${prefix}-options`} name="options" rows="4" placeholder="단일 선택 유형에서 한 줄에 하나씩 입력">${options}</textarea><small>단일 선택 유형에서만 사용합니다.</small></div>
    </div>
    <div class="board-field-editor-options">${adminToggle('show_on_registration', Boolean(field?.show_on_registration), tAdmin('회원가입 화면에 표시'))}${adminToggle('required_on_registration', Boolean(field?.required_on_registration), tAdmin('회원가입 시 필수'))}${adminToggle('enabled', field ? Boolean(field.enabled) : true, tAdmin('필드 사용'))}</div>
    <div class="form-actions"><button class="button" type="submit">${field ? tAdmin('필드 저장') : tAdmin('필드 추가')}</button>${field && !field.system_field ? html`<button class="button ghost small" type="button" data-user-meta-field-disable data-id=${field.id} ${field.enabled ? '' : 'disabled'}>${field.enabled ? tAdmin('사용 안 함') : tAdmin('사용 중지됨')}</button>` : ''}<div class="form-message" data-form-message></div></div>
  </form>`;
}

function userMetaFieldsPanel(fields: UserMetaField[]) {
  const customFields = fields.filter((field) => !field.system_field);
  return html`<section class="user-meta-fields-panel"><div class="board-settings-section-head"><div><h3>사용자 정의 필드</h3><p class="muted">회원가입에서 받을 회원 정보와 관리자 계정의 확장 정보를 관리합니다. 저장된 값이 있는 필드는 키와 입력 유형을 바꿀 수 없습니다.</p></div></div>${customFields.length ? html`<div class="board-field-list" data-user-meta-field-list>${customFields.map((field, index) => html`<article class="${`board-field-row ${field.enabled ? '' : 'is-disabled'}`.trim()}" draggable=${field.enabled ? 'true' : 'false'} data-user-meta-field-id=${field.id}><div class="board-field-row-head"><div class="board-field-row-title"><strong>${field.field_label}</strong><code>${field.field_key}</code><span class="${`status-badge ${field.enabled ? 'is-on' : 'is-off'}`}">${field.enabled ? tAdmin('사용') : tAdmin('사용 안 함')}</span></div><div class="board-field-row-actions"><button class="button ghost small" type="button" data-user-meta-field-move="up" data-field-id=${field.id} ${index === 0 ? 'disabled' : ''}>위</button><button class="button ghost small" type="button" data-user-meta-field-move="down" data-field-id=${field.id} ${index === customFields.length - 1 ? 'disabled' : ''}>아래</button></div></div><div class="board-field-row-meta"><span>${tAdmin(userMetaFieldTypeLabels[field.field_type])}</span><span>${tAdmin(userMetaTargetLabels[field.target_scope])}</span><span>${field.show_on_registration ? tAdmin('회원가입 표시') : tAdmin('관리자 입력')}</span>${field.required_on_registration ? html`<span>가입 시 필수</span>` : ''}${field.value_count ? html`<span>저장된 값 ${field.value_count}개</span>` : ''}</div><details class="board-field-details"><summary>필드 편집</summary>${userMetaFieldForm(field)}</details></article>`)}</div>` : html`<div class="empty board-field-empty"><strong>등록된 사용자 정의 필드가 없습니다.</strong><p>아래에서 회원·관리자 확장 필드를 추가할 수 있습니다.</p></div>`}<section class="board-field-new"><h4>필드 추가</h4>${userMetaFieldForm()}</section></section>`;
}

export function memberSettingsPage(settings: Record<string, string>, section = 'registration', fields: UserMetaField[] = []) {
  const selected = memberSettingsTabs.some(([value]) => value === section) ? section : 'registration';
  const panels = memberSettingsTabs.filter(([value]) => value === selected).map(([value, label, description]) => {
    const body = value === 'registration'
      ? html`<section class="panel editor-panel"><div class="settings-section-heading"><div><p class="eyebrow">회원가입</p><h3>${tAdmin(label)}</h3><p class="muted">${tAdmin(description)}</p></div></div><form data-admin-settings><div class="field-grid admin-settings-grid"><div class="field full">${adminToggle('registration_enabled', settings.registration_enabled === '1', tAdmin('회원가입 사용'))}<small>이용약관과 개인정보처리방침을 등록하고 버전을 입력해야 활성화할 수 있습니다.</small></div><div class="field full">${adminToggle('registration_email_verification_required', settings.registration_email_verification_required !== '0', tAdmin('이메일 인증 필수'))}<small>끄면 이메일 확인 없이 가입할 수 있습니다.</small></div><div class="field full"><label for="registration_message">회원가입 안내 문구</label><textarea id="registration_message" name="registration_message" maxlength="1000">${settings.registration_message ?? ''}</textarea><small>회원가입 화면에 표시할 안내입니다.</small></div></div><div class="form-actions"><button class="button" type="submit">변경사항 저장</button><div class="form-message" data-form-message></div></div></form></section>`
      : value === 'legal'
        ? html`<section class="panel editor-panel member-legal-settings"><div class="settings-section-heading"><div><p class="eyebrow">약관·개인정보</p><h3>${tAdmin(label)}</h3><p class="muted">${tAdmin(description)}</p></div></div><form data-admin-settings><section class="member-legal-document" data-legal-document="terms"><div class="panel-heading"><div><h3>이용약관</h3><p class="muted">회원가입 시 필수 동의 문서로 표시됩니다.</p></div></div><div class="field-grid admin-settings-grid"><div class="field"><label for="terms_title">문서 제목</label><input id="terms_title" name="terms_title" value="${settings.terms_title ?? tAdmin('이용약관')}" maxlength="100" required /></div><div class="field"><label for="terms_version">문서 버전</label><input id="terms_version" name="terms_version" value="${settings.terms_version ?? ''}" maxlength="50" placeholder="예: 2026-09-22" required /></div><div class="field full"><label for="terms_content">본문</label>${richDocumentEditor(settings.terms_content, 'terms_content', 'terms-content', '이용약관')}</div></div></section><section class="member-legal-document" data-legal-document="privacy"><div class="panel-heading"><div><h3>개인정보처리방침</h3><p class="muted">회원가입과 문의 처리에 적용할 개인정보 안내입니다.</p></div></div><div class="field-grid admin-settings-grid"><div class="field"><label for="privacy_title">문서 제목</label><input id="privacy_title" name="privacy_title" value="${settings.privacy_title ?? tAdmin('개인정보처리방침')}" maxlength="100" required /></div><div class="field"><label for="privacy_version">문서 버전</label><input id="privacy_version" name="privacy_version" value="${settings.privacy_version ?? ''}" maxlength="50" placeholder="예: 2026-09-22" required /></div><div class="field full"><label for="privacy_retention">개인정보 보유기간</label><input id="privacy_retention" name="privacy_retention" value="${settings.privacy_retention ?? ''}" maxlength="500" placeholder="예: 문의 처리 후 3년" /></div><div class="field full"><label for="privacy_content">본문</label>${richDocumentEditor(settings.privacy_content, 'privacy_content', 'privacy-content', '개인정보처리방침')}</div></div></section><div class="form-actions"><button class="button" type="submit">변경사항 저장</button><div class="form-message" data-form-message></div></div></form></section>`
        : html`<section class="panel editor-panel">${userMetaFieldsPanel(fields)}</section>`;
    return html`<div class="admin-settings-panel" data-admin-settings-panel data-tab=${value} aria-hidden="false">${body}</div>`;
  });
  return adminLayout(tAdmin('회원 설정'), html`<div class="admin-page-heading"><div><p class="eyebrow">회원 설정</p><h2>회원 설정</h2><p class="muted">회원가입과 약관·개인정보 문서를 관리합니다.</p></div></div>${memberSettingsTabNav(selected)}<div class="settings-content">${panels}</div>`, '/admin/users/settings');
}

function membersPage(items: MemberListRow[], search: string, status: string, kind: string, page: number, total: number, pageSize: number, actorUsername: string, canManageAdmins: boolean) {
  const createRoles = adminRoles.filter((role) => role !== 'super_admin' && role !== 'owner');
  const statusOptions = [...Object.entries(userStatusLabels), ...Object.entries(adminStatusLabels)] as Array<[string, string]>;
  const uniqueStatuses = [...new Map(statusOptions).entries()];
  return adminLayout(tAdmin('회원 관리'), html`<div class="admin-page-heading"><div><h2>회원 관리</h2><p class="muted">가입 회원과 관리자 계정을 한 목록에서 확인합니다.</p></div><div class="admin-heading-actions"><div class="admin-heading-meta"><strong>${total}</strong><span>검색 결과</span></div><a class="button ghost small" href="/admin/users/settings">회원 설정</a></div></div>${canManageAdmins ? html`<section class="panel editor-panel"><div class="panel-heading"><div><h3>운영자 추가</h3><p class="muted">새 운영자는 첫 로그인 후 본인 표시 이름과 기능 설정을 확인합니다.</p></div></div><form data-admin-account-create><div class="field-grid"><div class="field"><label for="admin-account-username">아이디</label><input id="admin-account-username" name="username" pattern="[a-zA-Z0-9._\\-]{3,40}" required /></div><div class="field"><label for="admin-account-display-name">표시 이름</label><input id="admin-account-display-name" name="displayName" maxlength="80" required /></div><div class="field"><label for="admin-account-role">역할</label><select id="admin-account-role" name="role">${createRoles.map((role) => html`<option value=${role}>${tAdmin(adminRoleLabels[role])}</option>`)}</select></div><div class="field"><label for="admin-account-password">초기 비밀번호</label><input id="admin-account-password" name="password" type="password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" autocomplete="new-password" required /><small>8자 이상. 저장 후 다시 표시하지 않습니다.</small></div></div><div class="form-actions"><button class="button" type="submit">운영자 계정 만들기</button><div class="form-message" data-form-message></div></div></form></section>` : ''}<section class="panel admin-list-panel" data-admin-list><form class="admin-toolbar" method="get"><div class="admin-search"><label class="skip" for="user-search">회원 검색</label><input id="user-search" name="q" value="${search}" placeholder="이름·이메일·관리자 아이디 검색"/><button class="button small" type="submit">검색</button></div><select name="kind" aria-label="목록 구분"><option value=""${kind === '' ? html` selected` : ''}>회원·관리자 전체</option><option value="member"${kind === 'member' ? html` selected` : ''}>회원만</option><option value="admin"${kind === 'admin' ? html` selected` : ''}>관리자만</option></select><select name="status" aria-label="상태"><option value=""${status === '' ? html` selected` : ''}>전체 상태</option>${uniqueStatuses.map(([value, label]) => html`<option value=${value}${status === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select><a class="button ghost small" href="/admin/users">초기화</a></form>${items.length ? html`<div class="admin-table-wrap"><table class="admin-table admin-members-table"><thead><tr><th>구분</th><th class="admin-title-cell">회원·계정</th><th>역할·인증</th><th>상태</th><th>최근 로그인</th><th>가입·생성일</th><th>동작</th></tr></thead><tbody>${items.map((item) => { const isAdmin = item.kind === 'admin'; const displayStatus = isAdmin ? adminStatusLabels[item.status as keyof typeof adminStatusLabels] : userStatusLabels[item.status as keyof typeof userStatusLabels]; const action = isAdmin ? item.username === actorUsername ? html`<span class="muted">내 계정</span>` : canManageAdmins ? html`<button class="button ghost small" type="button" data-admin-account-status data-username=${item.username} data-status=${item.status === 'active' ? 'disabled' : 'active'}>${item.status === 'active' ? tAdmin('중지') : tAdmin('활성화')}</button>` : html`<span class="muted">관리자</span>` : html`<a class="table-action" href=${`/admin/users/${item.id}`}>상세</a>`; return html`<tr><td data-label="구분"><span class="status-badge">${isAdmin ? tAdmin('관리자') : tAdmin('회원')}</span></td><td data-label="회원·계정" class="admin-title-cell"><${isAdmin ? 'div' : 'a'} class="table-title"${isAdmin ? '' : html` href=${`/admin/users/${item.id}`}`}><strong>${item.name}</strong><small>${isAdmin ? `아이디 · ${item.username}` : item.email}</small></${isAdmin ? 'div' : 'a'}></td><td data-label="역할·인증">${isAdmin ? tAdmin(adminRoleLabels[item.role as AdminRole]) : item.email_verified_at ? tAdmin('이메일 인증 완료') : tAdmin('이메일 미인증')}</td><td data-label="상태"><span class="${`publish-state ${item.status === 'active' ? 'on' : 'off'}`}">${tAdmin(displayStatus)}</span></td><td data-label="최근 로그인">${item.last_login_at ? formatDate(item.last_login_at) : tAdmin('기록 없음')}</td><td data-label="가입·생성일">${formatDate(item.created_at)}</td><td data-label="동작">${action}</td></tr>`; })}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>조건에 맞는 회원이 없습니다.</strong><p>검색어나 필터를 바꾸어 다시 확인해 보세요.</p></div>`}${pagination('/admin/users', { page, total, pageSize, q: search, status, kind })}</section>`, '/admin/users');
}

function userMetaCreateFields(fields: UserMetaField[], subjectType: UserMetaSubjectType, disabled: boolean) {
  const applicable = fields.filter((field) => !field.system_field && field.enabled && fieldAppliesTo(field, subjectType));
  if (!applicable.length) return '';
  return html`<div class="drawer-meta-fields" data-admin-account-fields=${subjectType}>${applicable.map((field) => {
    const required = subjectType === 'member' && Boolean(field.required_on_registration) && Boolean(field.show_on_registration) && !disabled;
    const id = `${subjectType}-create-meta-${field.field_key}`;
    return html`<div class="${`field ${field.field_type === 'textarea' ? 'full' : ''}`}"><label for=${id}>${field.field_label}${required ? ' *' : ''}</label>${userMetaValueControl(field, '', `${subjectType}-create`, disabled, required)}${field.description ? html`<small>${field.description}</small>` : ''}</div>`;
  })}</div>`;
}

function userCreateDrawer(fields: UserMetaField[], open: boolean, entity: 'member' | 'admin', canManageAdmins: boolean) {
  const selectedEntity = canManageAdmins && entity === 'admin' ? 'admin' : 'member';
  const createRoles = adminRoles.filter((role) => role !== 'super_admin' && role !== 'owner');
  return adminDrawer('user-create', tAdmin('회원 추가'), html`<form data-admin-user-create>
    <p class="drawer-form-note">회원 또는 운영자 계정을 목록에서 바로 추가합니다.</p>
    ${canManageAdmins
      ? html`<div class="field"><label for="admin-create-entity">계정 유형</label><select id="admin-create-entity" name="entity" data-admin-account-kind><option value="member"${selectedEntity === 'member' ? html` selected` : ''}>일반 회원</option><option value="admin"${selectedEntity === 'admin' ? html` selected` : ''}>운영자</option></select></div>`
      : html`<input type="hidden" name="entity" value="member" />`}
    <section data-admin-account-panel="member"${selectedEntity === 'member' ? '' : ' hidden'}>
      <div class="field"><label for="member-create-name">이름</label><input id="member-create-name" name="name" maxlength="80" autocomplete="name" required /></div>
      <div class="field"><label for="member-create-email">이메일</label><input id="member-create-email" name="email" type="email" maxlength="254" autocomplete="email" required /></div>
      <div class="field"><label for="member-create-password">비밀번호</label><input id="member-create-password" name="password" type="password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" autocomplete="new-password" required /><small>8자 이상 입력하세요.</small></div>
      <div class="field"><label for="member-create-password-confirm">비밀번호 확인</label><input id="member-create-password-confirm" name="passwordConfirm" type="password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" autocomplete="new-password" required /></div>
      ${userMetaCreateFields(fields, 'member', selectedEntity !== 'member')}
    </section>
    ${canManageAdmins ? html`<section data-admin-account-panel="admin"${selectedEntity === 'admin' ? '' : ' hidden'}>
      <div class="field"><label for="admin-create-username">아이디</label><input id="admin-create-username" name="username" pattern="[a-zA-Z0-9._\\-]{3,40}" required /></div>
      <div class="field"><label for="admin-create-display-name">표시 이름</label><input id="admin-create-display-name" name="displayName" maxlength="80" required /></div>
      <div class="field"><label for="admin-create-role">역할</label><select id="admin-create-role" name="role">${createRoles.map((role) => html`<option value=${role}>${tAdmin(adminRoleLabels[role])}</option>`)}</select></div>
      <div class="field"><label for="admin-create-password">초기 비밀번호</label><input id="admin-create-password" name="password" type="password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" autocomplete="new-password" required /><small>8자 이상. 저장 후 다시 표시하지 않습니다.</small></div>
      ${userMetaCreateFields(fields, 'admin', selectedEntity !== 'admin')}
    </section>` : ''}
    <div class="form-actions"><button class="button" type="submit" data-admin-create-submit>${selectedEntity === 'admin' ? tAdmin('운영자 계정 만들기') : tAdmin('회원 만들기')}</button><button class="button ghost" type="button" data-admin-drawer-close>취소</button><div class="form-message" data-form-message></div></div>
  </form>`, open, '회원');
}

function memberListState(search: string, status: string, kind: string, page: number, pageSize: number) {
  const params = new URLSearchParams();
  if (search) params.set('q', search);
  if (status) params.set('status', status);
  if (kind) params.set('kind', kind);
  if (page > 1) params.set('page', String(page));
  if (pageSize !== 30) params.set('pageSize', String(pageSize));
  return params;
}

function memberEditHref(search: string, status: string, kind: string, page: number, pageSize: number, entity: 'member' | 'admin', id: string) {
  const params = memberListState(search, status, kind, page, pageSize);
  params.set('drawer', 'edit');
  params.set('entity', entity);
  if (entity === 'admin') params.set('username', id);
  else params.set('id', id);
  return `/admin/users?${params.toString()}`;
}

function newPasswordFields(prefix: string, required = false) {
  return html`<div class="field-grid">
    <div class="field"><label for="${prefix}-password">새 비밀번호</label><input id="${prefix}-password" name="newPassword" type="password" autocomplete="new-password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}"${required ? html` required` : ''} /><small>${required ? tAdmin('8자 이상 입력하세요.') : tAdmin('변경할 때만 8자 이상 입력하세요.')}</small></div>
    <div class="field"><label for="${prefix}-password-confirm">새 비밀번호 확인</label><input id="${prefix}-password-confirm" name="passwordConfirm" type="password" autocomplete="new-password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}"${required ? html` required` : ''} /></div>
  </div>`;
}

function passwordInput(data: Record<string, unknown>) {
  const value = data.newPassword;
  return isValidNewPassword(value) && value === data.passwordConfirm ? value : null;
}

function memberEditDrawer(
  item: UserRow,
  consents: Array<{ consent_type: string; consent_version: string; agreed_at: number; withdrawn_at: number | null }>,
  counts: { sessions: number; orders: number; enrollments: number },
  metaFields: UserMetaField[],
  metaValues: Array<{ field_key: string; value: string }>,
  open: boolean,
  canManage: boolean,
  canManageAccess: boolean,
) {
  const values = metaValueMap(metaValues);
  const canEditProfile = canManage && item.status !== 'withdrawn';
  return adminDrawer('user-edit', tAdmin('회원 편집'), html`
    <div class="drawer-profile"><div><strong>${item.name}</strong><span>${item.email}</span></div><span class="${`publish-state ${item.status === 'active' ? 'on' : 'off'}`}">${userStatusLabels[item.status]}</span></div>
    ${canEditProfile ? html`<section class="drawer-section">
      <div class="panel-heading"><h4>회원 정보</h4></div>
      <form data-member-profile data-id=${item.id} autocomplete="off">
        <div class="field-grid">
          <div class="field"><label for="member-edit-name">이름</label><input id="member-edit-name" name="name" value="${item.name}" minlength="2" maxlength="80" required /></div>
          <div class="field"><label for="member-edit-email">로그인 아이디 (이메일)</label><input id="member-edit-email" name="email" type="email" value="${item.email}" maxlength="254" required${canManageAccess ? '' : html` readonly`} /></div>
        </div>
        <div class="drawer-section-actions"><button class="button small" type="submit">회원 정보 저장</button></div>
      </form>
    </section>` : ''}
    ${canEditProfile && canManageAccess ? html`<section class="drawer-section">
      <div class="panel-heading"><h4>이메일 인증 상태 및 비밀번호</h4></div>
      <form method="post" data-account-security data-member-security data-email="${item.email}" data-initial-verified="${String(Boolean(item.email_verified_at))}" data-url="${'/api/admin/users/' + encodeURIComponent(item.id) + '/security'}">
        <div class="field"><label for="member-edit-verification">이메일 인증 상태</label><select id="member-edit-verification" name="verified"><option value="true"${item.email_verified_at ? html` selected` : ''}>인증 완료</option><option value="false"${!item.email_verified_at ? html` selected` : ''}>미인증</option></select><small>미인증 상태에서는 로그인할 수 없습니다.</small></div>
        ${newPasswordFields('member-edit')}
        <div class="drawer-section-actions"><button class="button small" type="submit">인증 상태 및 비밀번호 저장</button></div>
      </form>
    </section>` : ''}
    <section class="drawer-section admin-account-info">
      <div class="panel-heading"><h4>가입 및 이용 현황</h4></div>
      <dl class="contact-list">
        <div><dt>계정 구분</dt><dd>일반 회원</dd></div>
        <div><dt>이메일 인증</dt><dd>${item.email_verified_at ? formatDate(item.email_verified_at) : '미인증'}</dd></div>
        <div><dt>가입일</dt><dd>${formatDate(item.created_at)}</dd></div>
        <div><dt>최근 로그인</dt><dd>${item.last_login_at ? formatDate(item.last_login_at) : '기록 없음'}</dd></div>
        <div><dt>활성 세션</dt><dd>${counts.sessions}개</dd></div>
        <div><dt>주문</dt><dd>${counts.orders}건</dd></div>
        <div><dt>수강</dt><dd>${counts.enrollments}건</dd></div>
      </dl>
      ${canManage && counts.sessions ? html`<div class="drawer-section-actions"><button class="button ghost small" type="button" data-user-revoke-sessions data-id=${item.id}>모든 로그인 세션 종료</button></div>` : ''}
    </section>
    ${hasUserMetaFields(metaFields, 'member') ? html`<section class="drawer-section admin-extra-info"><div class="panel-heading"><div><h4>추가 정보</h4><p class="muted">회원가입에서 받은 값과 관리자 입력 값을 관리합니다.</p></div></div>${userMetaValueForm('member', item.id, metaFields, metaValues, !canManage)}</section>` : ''}
    ${canManage ? html`<section class="drawer-section"><div class="panel-heading"><div><h4>회원 상태</h4></div></div><form data-user-status data-id=${item.id}><div class="field"><label for="drawer-user-status">상태</label><select id="drawer-user-status" name="status">${Object.entries(userStatusLabels).map(([value, label]) => html`<option value=${value}${item.status === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select></div><div class="field"><label for="drawer-status-reason">변경 사유</label><textarea id="drawer-status-reason" name="reason" maxlength="500" required>${values.status_reason ?? ''}</textarea><small>차단·탈퇴 시 기존 로그인 세션이 모두 종료됩니다.</small></div><div class="drawer-section-actions"><button class="button small" type="submit">상태 저장</button></div></form></section><section class="drawer-section"><div class="panel-heading"><div><h4>관리자 메모</h4></div></div><form data-user-note data-id=${item.id}><div class="field"><label class="skip" for="drawer-user-note">관리자 메모</label><textarea id="drawer-user-note" name="note" maxlength="2000">${values.admin_note ?? ''}</textarea></div><div class="drawer-section-actions"><button class="button ghost small" type="submit">메모 저장</button></div></form></section>${item.status !== 'withdrawn' ? html`<section class="drawer-section account-danger-zone"><div class="panel-heading"><div><h4>계정 삭제</h4><p class="muted">로그인 정보와 개인정보를 영구 제거합니다. 주문과 수강 기록은 운영 기록으로 보존됩니다.</p></div></div><button class="button danger small" type="button" data-user-delete data-id=${item.id} data-name=${item.name}>회원 계정 삭제</button></section>` : ''}` : ''}
    <section class="drawer-section"><div class="panel-heading"><div><h4>동의 이력</h4></div><span class="panel-count">${consents.length}건</span></div>${consents.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>종류</th><th>버전</th><th>동의일</th></tr></thead><tbody>${consents.map((entry) => html`<tr><td data-label="종류">${entry.consent_type}</td><td data-label="버전">${entry.consent_version}</td><td data-label="동의일">${formatDate(entry.agreed_at)}</td></tr>`)}</tbody></table></div>` : html`<div class="empty compact-empty">기록된 동의가 없습니다.</div>`}</section>
  `, open, '회원', 'edit');
}

function adminEditDrawer(item: AdminDetailRow, fields: UserMetaField[], values: Array<{ field_key: string; value: string }>, open: boolean, actorUsername: string) {
  const editRoles = adminRoles.filter((role) => role !== 'owner');
  const self = item.username === actorUsername;
  return adminDrawer('user-edit', tAdmin('관리자 편집'), html`
    <div class="drawer-profile"><div><strong>${item.display_name}</strong><span>아이디 · ${item.username}</span></div><span class="${`publish-state ${item.status === 'active' ? 'on' : 'off'}`}">${adminStatusLabels[item.status]}</span></div>
    <section class="drawer-section admin-account-info"><div class="panel-heading"><div><h4>관리자 정보</h4><p class="muted">로그인 아이디, 표시 이름과 역할을 변경합니다.</p></div></div><form data-admin-account-edit data-username="${item.username}" autocomplete="off"><div class="field"><label for="admin-edit-username">아이디</label><input id="admin-edit-username" name="accountUsername" value="${item.username}" autocomplete="off" pattern="[a-zA-Z0-9._\\-]{3,40}" readonly required /></div><div class="field"><label for="admin-edit-display-name">표시 이름</label><input id="admin-edit-display-name" name="displayName" value="${item.display_name}" autocomplete="off" maxlength="80" required /></div><div class="field"><label for="admin-edit-role">역할</label><select id="admin-edit-role" name="role">${editRoles.map((role) => html`<option value="${role}"${item.role === role ? html` selected` : ''}>${tAdmin(adminRoleLabels[role])}</option>`)}</select><small>마지막 최고 관리자는 다른 역할로 변경할 수 없습니다.</small></div><div class="drawer-section-actions"><button class="button small" type="submit">관리자 정보 저장</button></div></form><dl class="contact-list admin-account-history"><div><dt>첫 설정</dt><dd>${item.setup_completed ? '완료' : '미완료'}</dd></div><div><dt>최근 로그인</dt><dd>${item.last_login_at ? formatDate(item.last_login_at) : '기록 없음'}</dd></div><div><dt>생성일</dt><dd>${formatDate(item.created_at)}</dd></div></dl></section>
    <section class="drawer-section">
      <div class="panel-heading"><h4>비밀번호 변경</h4></div>
      <form method="post" data-account-security data-url="${self ? '/api/admin/password' : '/api/admin/admins/' + encodeURIComponent(item.username) + '/password'}"${self ? html` data-own-password` : ''}>
        ${self ? html`<div class="field"><label for="admin-edit-current-password">현재 비밀번호</label><input id="admin-edit-current-password" type="password" name="currentPassword" autocomplete="current-password" required /></div>` : ''}
        ${newPasswordFields('admin-edit', true)}
        <div class="drawer-section-actions"><button class="button small" type="submit">비밀번호 저장</button></div>
      </form>
    </section>
    ${hasUserMetaFields(fields, 'admin') ? html`<section class="drawer-section admin-extra-info"><div class="panel-heading"><div><h4>추가 정보</h4><p class="muted">관리자 계정에 연결된 확장 정보를 관리합니다.</p></div></div>${userMetaValueForm('admin', item.username, fields, values)}</section>` : ''}
    <section class="drawer-section"><div class="panel-heading"><div><h4>계정 상태</h4></div></div><p class="muted">${item.username === actorUsername ? '현재 로그인한 계정입니다.' : '관리자 계정의 사용 상태를 변경합니다.'}</p>${item.username === actorUsername ? '' : html`<button class="button ghost small" type="button" data-admin-account-status data-username=${item.username} data-status=${item.status === 'active' ? 'disabled' : 'active'}>${item.status === 'active' ? '계정 중지' : '계정 활성화'}</button>`}</section>
    ${item.username === actorUsername ? '' : html`<section class="drawer-section account-danger-zone"><div class="panel-heading"><div><h4>계정 삭제</h4><p class="muted">관리자 로그인 세션과 확장정보를 포함해 계정을 영구 삭제합니다.</p></div></div><button class="button danger small" type="button" data-admin-account-delete data-username=${item.username} data-name=${item.display_name}>관리자 계정 삭제</button></section>`}
  `, open, '관리자', 'edit');
}

function integratedMembersPage(
  items: MemberListRow[],
  search: string,
  status: string,
  kind: string,
  page: number,
  total: number,
  pageSize: number,
  canManageAdmins: boolean,
  canManageUsers: boolean,
  metaFields: UserMetaField[],
  drawerMarkup: ReturnType<typeof adminDrawer> | '',
  actorUsername: string,
) {
  const rows = items.map((item) => {
    const isAdmin = item.kind === 'admin';
    const displayStatus = isAdmin
      ? adminStatusLabels[item.status as keyof typeof adminStatusLabels]
      : userStatusLabels[item.status as keyof typeof userStatusLabels];
    const identity = isAdmin
      ? canManageAdmins
        ? html`<a class="table-title" href=${memberEditHref(search, status, kind, page, pageSize, 'admin', String(item.username))}><strong>${item.name}</strong><small>아이디 · ${item.username}</small></a>`
        : html`<div class="table-title"><strong>${item.name}</strong><small>아이디 · ${item.username}</small></div>`
      : html`<a class="table-title" href=${memberEditHref(search, status, kind, page, pageSize, 'member', item.id)}><strong>${item.name}</strong><small>${item.email}</small></a>`;
    const action = isAdmin
      ? canManageAdmins
        ? html`<a class="table-action" href=${memberEditHref(search, status, kind, page, pageSize, 'admin', String(item.username))}>편집</a>`
        : html`<span class="muted">관리자</span>`
      : html`<a class="table-action" href=${memberEditHref(search, status, kind, page, pageSize, 'member', item.id)}>상세</a>`;
    return html`<tr><td data-label="구분"><span class="status-badge">${isAdmin ? tAdmin('관리자') : tAdmin('회원')}</span></td><td data-label="회원·계정" class="admin-title-cell">${identity}</td><td data-label="역할·인증">${isAdmin ? tAdmin(adminRoleLabels[item.role as AdminRole]) : item.email_verified_at ? tAdmin('이메일 인증 완료') : tAdmin('이메일 미인증')}</td><td data-label="상태">${adminListStatus(item.status, item.name, isAdmin ? adminStatusLabels : userStatusLabels, isAdmin ? canManageAdmins && item.username !== actorUsername ? '/api/admin/admins/' + encodeURIComponent(item.id) + '/status' : '' : canManageUsers && item.status !== 'withdrawn' ? '/api/admin/users/' + encodeURIComponent(item.id) + '/status' : '', { currentLabel: displayStatus, tone: item.status === 'active' ? 'on' : 'off', fields: isAdmin ? undefined : adminStatusReason(), confirm: isAdmin ? { disabled: '관리자 계정을 중지할까요?' } : undefined })}</td><td data-label="최근 로그인">${item.last_login_at ? formatDate(item.last_login_at) : tAdmin('기록 없음')}</td><td data-label="가입·생성일">${formatDate(item.created_at)}</td><td data-label="동작">${action}</td></tr>`;
  });
  const statuses: Array<[string, string]> = [['', '전체 상태'], ['active', '활성'], ['blocked', '차단'], ['withdrawn', '탈퇴'], ['disabled', '중지']];
  const hasFilters = Boolean(search || status || kind || pageSize !== 30);
  return adminLayout(tAdmin('회원 관리'), html`
    ${adminListHeading(tAdmin('회원 관리'), tAdmin('가입 회원과 관리자 계정을 한 목록에서 확인합니다.'), total, html`<a class="button ghost" href="/admin/users/settings">회원 설정</a>${canManageUsers ? html`<a class="button" href="/admin/users?drawer=add&entity=member" data-admin-drawer-open="user-create" data-drawer-entity="member" aria-haspopup="dialog">회원 추가</a>` : ''}`)}
    <section class="panel admin-list-panel" data-admin-list>${adminListFilters('/admin/users', adminSearchField('user-search', search, tAdmin('이름·이메일·관리자 아이디 검색'), tAdmin('회원 검색')), html`<select name="kind" aria-label="목록 구분"><option value=""${kind === '' ? html` selected` : ''}>회원·관리자 전체</option><option value="member"${kind === 'member' ? html` selected` : ''}>회원만</option><option value="admin"${kind === 'admin' ? html` selected` : ''}>관리자만</option></select><select name="status" aria-label="상태">${statuses.map(([value, label]) => html`<option value="${value}"${status === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select><select name="pageSize" aria-label="페이지당 표시 수">${[20, 30, 50].map((value) => html`<option value="${value}"${pageSize === value ? html` selected` : ''}>${value}개씩</option>`)}</select>`, hasFilters ? '/admin/users' : '')}${items.length ? html`<div class="admin-table-wrap"><table class="admin-table admin-members-table"><thead><tr><th>구분</th><th class="admin-title-cell">회원·계정</th><th>역할·인증</th><th>상태</th><th>최근 로그인</th><th>가입·생성일</th><th>동작</th></tr></thead><tbody>${rows}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>조건에 맞는 회원이 없습니다.</strong><p>검색어나 필터를 바꾸어 다시 확인해 보세요.</p></div>`}${pagination('/admin/users', { page, total, pageSize, q: search, status, kind })}</section>${drawerMarkup}`, '/admin/users');
}

function metaValueMap(values: Array<{ field_key: string; value: string }>) {
  return Object.fromEntries(values.map((value) => [value.field_key, value.value]));
}

function userMetaValueControl(field: UserMetaField, value: string, prefix: string, disabled = false, required = false) {
  const id = `${prefix}-${field.field_key}`;
  const name = `meta_${field.field_key}`;
  const disabledAttribute = disabled ? 'disabled' : '';
  const requiredAttribute = required ? 'required' : '';
  if (field.field_type === 'textarea') return html`<textarea id="${id}" name="${name}" maxlength="20000" placeholder="${field.placeholder ?? ''}" ${disabledAttribute} ${requiredAttribute}>${value}</textarea>`;
  if (field.field_type === 'select') return html`<select id="${id}" name="${name}" ${disabledAttribute} ${requiredAttribute}><option value="">선택하세요</option>${fieldOptions(field).map((option) => html`<option value="${option}"${value === option ? html` selected` : ''}>${option}</option>`)}</select>`;
  return html`<input id="${id}" name="${name}" type="${field.field_type}" value="${value}" maxlength="500" placeholder="${field.placeholder ?? ''}" ${disabledAttribute} ${requiredAttribute}/>`;
}

// 추가 정보 칸은 입력할 필드가 있을 때만 보여 준다(빈 안내만 있는 영역을 만들지 않는다).
function hasUserMetaFields(fields: UserMetaField[], subjectType: UserMetaSubjectType) {
  return fields.some((field) => !field.system_field && fieldAppliesTo(field, subjectType));
}

function userMetaValueForm(subjectType: UserMetaSubjectType, subjectId: string, fields: UserMetaField[], values: Array<{ field_key: string; value: string }>, readOnly = false) {
  const valueMap = metaValueMap(values);
  const applicable = fields.filter((field) => !field.system_field && fieldAppliesTo(field, subjectType));
  if (!applicable.length) return html`<p class="muted compact-empty-note">추가 입력 필드가 없습니다.</p>`;
  return html`<form data-user-meta-values data-subject-type=${subjectType} data-subject-id=${subjectId}><div class="field-grid custom-fields-grid">${applicable.map((field) => html`<div class="${`field ${field.field_type === 'textarea' ? 'full' : ''}`}"><label for=${`${subjectType}-meta-${field.field_key}`}>${field.field_label}${field.enabled ? '' : tAdmin(' (사용 안 함)')}</label>${userMetaValueControl(field, valueMap[field.field_key] ?? '', `${subjectType}-meta`, readOnly || !field.enabled)}${field.description ? html`<small>${field.description}</small>` : ''}</div>`)}</div>${readOnly ? '' : html`<div class="form-actions"><button class="button" type="submit">추가 정보 저장</button><div class="form-message" data-form-message></div></div>`}</form>`;
}

type AdminDetailRow = {
  username: string;
  display_name: string;
  role: AdminRole;
  status: 'active' | 'disabled';
  setup_completed: number;
  last_login_at: number | null;
  created_at: number;
};

function adminDetailPage(item: AdminDetailRow, fields: UserMetaField[], values: Array<{ field_key: string; value: string }>) {
  return adminLayout(tAdmin('관리자 상세'), html`<div class="admin-breadcrumb"><a href="/admin/users">회원 관리</a><span>/</span><span>${item.display_name}</span></div><div class="admin-detail-heading"><div><h2>${item.display_name}</h2><p class="muted">관리자 아이디 · ${item.username}</p></div><span class="${`publish-state ${item.status === 'active' ? 'on' : 'off'}`}">${tAdmin(adminStatusLabels[item.status])}</span></div><div class="inquiry-detail"><div><section class="panel"><div class="panel-heading"><div><h3>관리자 정보</h3></div></div><dl class="contact-list"><div><dt>역할</dt><dd>${tAdmin(adminRoleLabels[item.role])}</dd></div><div><dt>첫 설정</dt><dd>${item.setup_completed ? tAdmin('완료') : tAdmin('미완료')}</dd></div><div><dt>최근 로그인</dt><dd>${item.last_login_at ? formatDate(item.last_login_at) : tAdmin('기록 없음')}</dd></div><div><dt>생성일</dt><dd>${formatDate(item.created_at)}</dd></div></dl></section><section class="panel"><div class="panel-heading"><div><h3>추가 정보</h3><p class="muted">관리자 필드의 값은 관리자 계정에만 연결됩니다.</p></div></div>${userMetaValueForm('admin', item.username, fields, values)}</section></div><aside><section class="panel"><div class="panel-heading"><div><h3>계정 상태</h3></div></div><p class="muted">비밀번호 변경과 계정 중지는 회원 관리 목록의 관리자 작업에서 처리합니다.</p><a class="button ghost small full-button" href="/admin/users">회원 관리로 돌아가기</a></section></aside></div>`, '/admin/users');
}

function userDetailPage(
  item: UserRow,
  consents: Array<{ consent_type: string; consent_version: string; agreed_at: number; withdrawn_at: number | null }>,
  counts: { sessions: number; orders: number; enrollments: number },
  metaFields: UserMetaField[],
  metaValues: Array<{ field_key: string; value: string }>,
) {
  const values = metaValueMap(metaValues);
  return adminLayout(tAdmin('회원 상세'), html`<div class="admin-breadcrumb"><a href="/admin/users">회원 관리</a><span>/</span><span>${item.name}</span></div><div class="admin-detail-heading"><div><h2>${item.name}</h2><p class="muted">${item.email}</p></div><span class="${`publish-state ${item.status==='active'?'on':'off'}`}">${tAdmin(userStatusLabels[item.status])}</span></div><div class="inquiry-detail"><div><section class="panel"><div class="panel-heading"><div><h3>회원 정보</h3></div></div><dl class="contact-list"><div><dt>이메일 인증</dt><dd>${item.email_verified_at ? formatDate(item.email_verified_at) : tAdmin('미인증')}</dd></div><div><dt>가입일</dt><dd>${formatDate(item.created_at)}</dd></div><div><dt>최근 로그인</dt><dd>${item.last_login_at ? formatDate(item.last_login_at) : tAdmin('기록 없음')}</dd></div><div><dt>활성 세션</dt><dd>${counts.sessions}개</dd></div><div><dt>주문</dt><dd>${counts.orders}건</dd></div><div><dt>수강</dt><dd>${counts.enrollments}건</dd></div></dl>${counts.sessions ? html`<button class="button ghost small" type="button" data-user-revoke-sessions data-id=${item.id}>모든 로그인 세션 종료</button><div class="form-message" data-form-message></div>` : ''}</section><section class="panel"><div class="panel-heading"><div><h3>추가 정보</h3><p class="muted">회원가입에서 받은 값과 관리자 입력 값을 관리합니다.</p></div></div>${userMetaValueForm('member', item.id, metaFields, metaValues)}</section><section class="panel"><div class="panel-heading"><div><h3>동의 이력</h3></div><span class="panel-count">${consents.length}건</span></div>${consents.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>종류</th><th>버전</th><th>동의일</th><th>철회</th></tr></thead><tbody>${consents.map(entry=>html`<tr><td data-label="종류">${entry.consent_type}</td><td data-label="버전">${entry.consent_version}</td><td data-label="동의일">${formatDate(entry.agreed_at)}</td><td data-label="철회">${entry.withdrawn_at ? formatDate(entry.withdrawn_at) : tAdmin('유지')}</td></tr>`)}</tbody></table></div>` : html`<div class="empty compact-empty">기록된 동의가 없습니다.</div>`}</section></div><aside><section class="panel"><div class="panel-heading"><div><h3>회원 상태</h3></div></div><form data-user-status data-id=${item.id}><div class="field"><label for="user-status">상태</label><select id="user-status" name="status">${Object.entries(userStatusLabels).map(([value,label])=>html`<option value=${value}${item.status===value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select></div><div class="field"><label for="status-reason">변경 사유</label><textarea id="status-reason" name="reason" maxlength="500" required>${values.status_reason ?? ''}</textarea><small>차단·탈퇴 시 기존 로그인 세션이 모두 종료됩니다.</small></div><button class="button small full-button" type="submit">상태 저장</button><div class="form-message" data-form-message></div></form></section><section class="panel"><div class="panel-heading"><div><h3>관리자 메모</h3></div></div><form data-user-note data-id=${item.id}><div class="field"><label class="skip" for="user-note">관리자 메모</label><textarea id="user-note" name="note" maxlength="2000">${values.admin_note ?? ''}</textarea></div><button class="button ghost small full-button" type="submit">메모 저장</button><div class="form-message" data-form-message></div></form></section></aside></div>`,'/admin/users');
}

export function registerUserAdminPages(app: Hono<AppEnv>) {
  app.get('/admin/users/settings', async (c) => {
    const denied = await requireModulePage(c, 'users');
    if (denied) return denied;
    const actor = c.get('adminActor');
    if (!hasPermission(actor.role, 'settings.read')) return c.text('이 설정을 볼 권한이 없습니다.', 403);
    const [settings, fields] = await Promise.all([
      readSiteSettings(c.env.DB),
      listUserMetaFields(c.env.DB),
    ]);
    return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => memberSettingsPage(settings, c.req.query('tab') || 'registration', fields))));
  });
  app.get('/admin/users', async (c) => {
    const denied = await requireModulePage(c, 'users');
    if (denied) return denied;
    if (c.req.query('view') === 'admins') return c.redirect('/admin/users?kind=admin', 301);
    const actor = c.get('adminActor');
    const canManageUsers = hasPermission(actor.role, 'users.manage');
    const search = (c.req.query('q') || '').trim().slice(0, 100);
    const status = c.req.query('status') || '';
    const kind = ['member', 'admin'].includes(c.req.query('kind') || '') ? c.req.query('kind') || '' : '';
    const page = Math.max(1, Number.parseInt(c.req.query('page') || '1', 10) || 1);
    const requestedPageSize = Number.parseInt(c.req.query('pageSize') || '30', 10);
    const pageSize = [20, 30, 50].includes(requestedPageSize) ? requestedPageSize : 30;
    const drawerQuery = c.req.query('drawer') || '';
    const clauses: string[] = [];
    const values: string[] = [];
    if (search) { clauses.push('(instr(name,?)>0 OR instr(COALESCE(email,\'\'),?)>0 OR instr(COALESCE(username,\'\'),?)>0)'); values.push(search, search, search); }
    if (kind) { clauses.push('kind=?'); values.push(kind); }
    if (status && (status in userStatusLabels || status in adminStatusLabels)) { clauses.push('status=?'); values.push(status); }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const members = `SELECT 'member' AS kind,id,NULL AS username,name,email,NULL AS role,status,email_verified_at,NULL AS setup_completed,last_login_at,created_at FROM users`;
    const admins = `SELECT 'admin' AS kind,username AS id,username,display_name AS name,'' AS email,role,status,NULL AS email_verified_at,setup_completed,last_login_at,created_at FROM admin_accounts`;
    const records = `(${members} UNION ALL ${admins})`;
    const end = page * pageSize;
    // The first N rows of the merged list can only come from the first N of each source.
    const recent = `(SELECT * FROM (${members} ORDER BY created_at DESC,id LIMIT ?)
      UNION ALL SELECT * FROM (${admins} ORDER BY created_at DESC,username LIMIT ?))`;
    const [result,total,fields] = await readBatch<[MemberListRow,{count:number},UserMetaField]>(c, [
      c.env.DB.prepare(
        `SELECT kind,id,username,name,email,role,status,email_verified_at,setup_completed,last_login_at,created_at FROM ${where ? records : recent} AS records${where} ORDER BY created_at DESC,kind ASC,id ASC LIMIT ? OFFSET ?`,
      ).bind(...(where ? values : [end,end]), pageSize, (page - 1) * pageSize),
      where ? c.env.DB.prepare(`SELECT COUNT(*) count FROM ${records} AS records${where}`).bind(...values)
        : c.env.DB.prepare('SELECT (SELECT count(*) FROM users)+(SELECT count(*) FROM admin_accounts) count'),
      canManageUsers
        ? c.env.DB.prepare('SELECT f.*,0 AS value_count FROM user_meta_fields f WHERE enabled=1 ORDER BY f.sort_order,f.created_at,f.id')
        : c.env.DB.prepare('SELECT 1 WHERE 0'),
    ]);
    const totalRow = total.results[0], metaFields = fields.results;
    const drawerEntity = c.req.query('entity') === 'admin' && isSuperAdmin(actor.role) ? 'admin' : 'member';
    let drawerMarkup: ReturnType<typeof adminDrawer> | '' = canManageUsers
      ? withAdminLocale(c.get('adminLocale'), () => userCreateDrawer(metaFields, drawerQuery === 'add', drawerEntity, isSuperAdmin(actor.role)))
      : '';
    if (drawerQuery === 'edit') {
      if (drawerEntity === 'admin' && isSuperAdmin(actor.role)) {
        const username = c.req.query('username') || '';
        if (username) {
          const adminItem = await c.env.DB.prepare(
            `SELECT username,display_name,role,status,setup_completed,last_login_at,created_at
             FROM admin_accounts WHERE username=?`,
          ).bind(username).first<AdminDetailRow>();
          if (adminItem) {
            const [fields, metaValues] = await Promise.all([
              listUserMetaFields(c.env.DB),
              readUserMeta(c.env.DB, 'admin', adminItem.username, true),
            ]);
            drawerMarkup = withAdminLocale(c.get('adminLocale'), () => html`${drawerMarkup}${adminEditDrawer(adminItem, fields, metaValues, true, actor.username)}`);
          }
        }
      } else {
        const id = c.req.query('id') || '';
        if (id) {
          const memberItem = await c.env.DB.prepare(
            `SELECT id,email,name,status,email_verified_at,last_login_at,created_at
             FROM users WHERE id=?`,
          ).bind(id).first<UserRow>();
          if (memberItem) {
            const [consentResult, sessions, orders, enrollments, metaValues, fields] = await Promise.all([
              c.env.DB.prepare(
                `SELECT consent_type,consent_version,agreed_at,withdrawn_at
                 FROM user_consents WHERE user_id=? ORDER BY agreed_at DESC`,
              ).bind(memberItem.id).all<{ consent_type: string; consent_version: string; agreed_at: number; withdrawn_at: number | null }>(),
              c.env.DB.prepare('SELECT COUNT(*) count FROM user_sessions WHERE user_id=? AND expires_at>?').bind(memberItem.id, Date.now()).first<{ count: number }>(),
              c.env.DB.prepare('SELECT COUNT(*) count FROM orders WHERE user_id=?').bind(memberItem.id).first<{ count: number }>(),
              c.env.DB.prepare('SELECT COUNT(*) count FROM enrollments WHERE user_id=?').bind(memberItem.id).first<{ count: number }>(),
              readUserMeta(c.env.DB, 'member', memberItem.id, true),
              listUserMetaFields(c.env.DB),
            ]);
            drawerMarkup = withAdminLocale(c.get('adminLocale'), () => html`${drawerMarkup}${memberEditDrawer(memberItem, consentResult.results, {
              sessions: Number(sessions?.count || 0),
              orders: Number(orders?.count || 0),
              enrollments: Number(enrollments?.count || 0),
            }, fields, metaValues, true, canManageUsers, hasPermission(actor.role, 'admins.manage'))}`);
          }
        }
      }
    }
    return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => integratedMembersPage(
      result.results,
      search,
      status,
      kind,
      page,
      Number(totalRow?.count || 0),
      pageSize,
      isSuperAdmin(actor.role),
      canManageUsers,
      metaFields,
      drawerMarkup,
      actor.username,
    ))));
  });
  app.get('/admin/users/admins', async (c) => {
    const denied = await requireModulePage(c, 'users');
    if (denied) return denied;
    return c.redirect('/admin/users?kind=admin', 301);
  });
  app.get('/admin/users/admin/:username', async (c) => {
    const denied = await requireModulePage(c, 'users');
    if (denied) return denied;
    const actor = c.get('adminActor');
    if (!isSuperAdmin(actor.role)) return c.text('관리자 계정을 볼 권한이 없습니다.', 403);
    const username = c.req.param('username');
    const item = await c.env.DB.prepare('SELECT username FROM admin_accounts WHERE username=?').bind(username).first<{ username: string }>();
    if (!item) return c.notFound();
    return c.redirect(`/admin/users?drawer=edit&entity=admin&username=${encodeURIComponent(item.username)}`);
  });
  app.get('/admin/users/:id', async (c) => {
    const denied = await requireModulePage(c, 'users');
    if (denied) return denied;
    const id = c.req.param('id');
    const item = await c.env.DB.prepare('SELECT id FROM users WHERE id=?').bind(id).first<{ id: string }>();
    if (!item) return c.notFound();
    return c.redirect(`/admin/users?drawer=edit&entity=member&id=${encodeURIComponent(item.id)}`);
  });
}

export function registerUserAdminApi(app: Hono<AppEnv>) {
  app.post('/api/admin/users', async (c) => {
    const denied = requireApiPermission(c, 'users.manage');
    if (denied) return denied;
    const data = await readJson(c.req);
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const password = typeof data.password === 'string' ? data.password : '';
    const passwordConfirm = typeof data.passwordConfirm === 'string' ? data.passwordConfirm : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || name.length < 2 || name.length > 80
      || !isValidNewPassword(password) || password !== passwordConfirm) {
      return c.json({ error: 'invalid_input', message: '이름, 이메일과 8자 이상 비밀번호를 확인해 주세요.' }, 400);
    }
    const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
    if (existing) return c.json({ error: 'duplicate_email', message: '이미 가입된 이메일입니다.' }, 409);
    const fields = (await listUserMetaFields(c.env.DB)).filter((field) => !field.system_field && field.enabled && fieldAppliesTo(field, 'member'));
    const rawValues = rawUserMetaValues(data);
    if (unknownUserMetaKeys(fields, rawValues).length) return c.json({ error: 'unknown_field', message: '허용되지 않은 사용자 필드가 포함되어 있습니다.' }, 400);
    const validation = userMetaWriteStatements(c.env.DB, 'member', 'pending', fields, rawValues, true).validation;
    if (validation.errors.length) return c.json({ error: 'invalid_field_value', message: validation.errors[0] }, 400);
    const id = randomHex(16);
    const now = Date.now();
    const passwordHash = await hashPassword(password);
    const metaWrites = userMetaWriteStatements(c.env.DB, 'member', id, fields, rawValues, true);
    try {
      await c.env.DB.batch([
        c.env.DB.prepare(
          `INSERT INTO users(id,email,name,password_salt,password_hash,status,email_verified_at,created_at,updated_at)
           VALUES(?,?,?,?,?,'active',?,?,?)`,
        ).bind(id, email, name, passwordHash.salt, passwordHash.hash, now, now, now),
        ...metaWrites.statements,
        auditFor(c, 'user.account.create', 'user', id, { source: 'admin' }),
      ]);
    } catch (error) {
      if (String(error).toLowerCase().includes('unique')) return c.json({ error: 'duplicate_email', message: '이미 가입된 이메일입니다.' }, 409);
      throw error;
    }
    return c.json({ ok: true, id }, 201);
  });

  app.get('/api/admin/users/fields', async (c) => {
    const denied = requireApiPermission(c, 'settings.read');
    if (denied) return denied;
    const fields = (await listUserMetaFields(c.env.DB)).filter((field) => !field.system_field);
    return c.json({ items: fields });
  });

  app.post('/api/admin/users/fields', async (c) => {
    const denied = requireApiPermission(c, 'settings.manage');
    if (denied) return denied;
    const parsed = parseMetaFieldInput(await readJson(c.req));
    if ('error' in parsed) return c.json({ error: 'invalid_field', message: parsed.error }, 400);
    const now = Date.now();
    const id = randomHex(16);
    try {
      await c.env.DB.prepare(
        `INSERT INTO user_meta_fields(
          id,field_key,field_label,field_type,target_scope,show_on_registration,
          required_on_registration,options_json,description,placeholder,enabled,
          system_field,sort_order,created_at,updated_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,0,?,?,?)`,
      ).bind(
        id,
        parsed.value.field_key,
        parsed.value.field_label,
        parsed.value.field_type,
        parsed.value.target_scope,
        parsed.value.show_on_registration,
        parsed.value.required_on_registration,
        parsed.value.options_json,
        parsed.value.description,
        parsed.value.placeholder,
        parsed.value.enabled,
        parsed.value.sort_order,
        now,
        now,
      ).run();
    } catch (error) {
      if (String(error).toLowerCase().includes('unique')) return c.json({ error: 'duplicate_field_key', message: '이미 사용 중인 필드 키입니다.' }, 409);
      throw error;
    }
    await auditFor(c, 'user.meta_field.create', 'user_meta_field', id, { key: parsed.value.field_key }).run();
    return c.json({ ok: true, id }, 201);
  });

  app.patch('/api/admin/users/fields/:id', async (c) => {
    const denied = requireApiPermission(c, 'settings.manage');
    if (denied) return denied;
    const current = await c.env.DB.prepare('SELECT * FROM user_meta_fields WHERE id=?').bind(c.req.param('id')).first<UserMetaField>();
    if (!current) return c.json({ error: 'not_found' }, 404);
    if (current.system_field) return c.json({ error: 'system_field_locked' }, 409);
    const parsed = parseMetaFieldInput(await readJson(c.req), current);
    if ('error' in parsed) return c.json({ error: 'invalid_field', message: parsed.error }, 400);
    const valueCount = Number(current.value_count || 0) || Number((await c.env.DB.prepare('SELECT COUNT(*) count FROM user_meta WHERE field_id=?').bind(current.id).first<{ count: number }>())?.count || 0);
    if (valueCount > 0 && (parsed.value.field_key !== current.field_key || parsed.value.field_type !== current.field_type)) {
      return c.json({ error: 'field_identity_locked', message: '저장된 값이 있는 필드는 키와 입력 유형을 변경할 수 없습니다.' }, 409);
    }
    try {
      await c.env.DB.prepare(
        `UPDATE user_meta_fields SET field_key=?,field_label=?,field_type=?,target_scope=?,
         show_on_registration=?,required_on_registration=?,options_json=?,description=?,
         placeholder=?,enabled=?,sort_order=?,updated_at=? WHERE id=?`,
      ).bind(
        parsed.value.field_key,
        parsed.value.field_label,
        parsed.value.field_type,
        parsed.value.target_scope,
        parsed.value.show_on_registration,
        parsed.value.required_on_registration,
        parsed.value.options_json,
        parsed.value.description,
        parsed.value.placeholder,
        parsed.value.enabled,
        parsed.value.sort_order,
        Date.now(),
        current.id,
      ).run();
    } catch (error) {
      if (String(error).toLowerCase().includes('unique')) return c.json({ error: 'duplicate_field_key', message: '이미 사용 중인 필드 키입니다.' }, 409);
      throw error;
    }
    await auditFor(c, 'user.meta_field.update', 'user_meta_field', current.id, { key: parsed.value.field_key }).run();
    return c.json({ ok: true });
  });

  app.post('/api/admin/users/fields/reorder', async (c) => {
    const denied = requireApiPermission(c, 'settings.manage');
    if (denied) return denied;
    const data = await readJson(c.req);
    const ids = Array.isArray(data.ids) ? data.ids.filter((id): id is string => typeof id === 'string') : [];
    const fields = (await listUserMetaFields(c.env.DB)).filter((field) => !field.system_field);
    const known = new Set(fields.map((field) => field.id));
    if (ids.length !== known.size || new Set(ids).size !== ids.length || ids.some((id) => !known.has(id))) {
      return c.json({ error: 'invalid_order' }, 400);
    }
    await c.env.DB.batch(ids.map((id, index) => c.env.DB.prepare('UPDATE user_meta_fields SET sort_order=?,updated_at=? WHERE id=?').bind(index, Date.now(), id)));
    await auditFor(c, 'user.meta_field.reorder', 'user_meta_field', 'all', { count: ids.length }).run();
    return c.json({ ok: true });
  });

  app.get('/api/admin/users/:id/meta', async (c) => {
    const denied = requireApiPermission(c, 'users.read');
    if (denied) return denied;
    const user = await c.env.DB.prepare('SELECT id FROM users WHERE id=?').bind(c.req.param('id')).first();
    if (!user) return c.json({ error: 'not_found' }, 404);
    const items = (await readUserMeta(c.env.DB, 'member', c.req.param('id'), true)).filter((item) => !item.system_field);
    return c.json({ items: items.map((item) => ({ key: item.field_key, label: item.field_label, type: item.field_type, value: item.value })) });
  });

  app.patch('/api/admin/users/:id/meta', async (c) => {
    const denied = requireApiPermission(c, 'users.manage');
    if (denied) return denied;
    const userId = c.req.param('id');
    const user = await c.env.DB.prepare('SELECT id FROM users WHERE id=?').bind(userId).first();
    if (!user) return c.json({ error: 'not_found' }, 404);
    const fields = (await listUserMetaFields(c.env.DB)).filter((field) => !field.system_field && field.enabled && fieldAppliesTo(field, 'member'));
    const data = await readJson(c.req);
    const rawValues = rawUserMetaValues(data);
    if (unknownUserMetaKeys(fields, rawValues).length) return c.json({ error: 'unknown_field' }, 400);
    const writes = userMetaWriteStatements(c.env.DB, 'member', userId, fields, rawValues);
    if (writes.validation.errors.length) return c.json({ error: 'invalid_field_value', message: writes.validation.errors[0] }, 400);
    await c.env.DB.batch(writes.statements);
    await auditFor(c, 'user.meta.update', 'user', userId, { keys: writes.validation.values.map((value) => value.field.field_key) }).run();
    return c.json({ ok: true });
  });

  app.get('/api/admin/admins/:username/meta', async (c) => {
    const denied = requireApiPermission(c, 'admins.manage');
    if (denied) return denied;
    const username = c.req.param('username');
    const admin = await c.env.DB.prepare('SELECT username FROM admin_accounts WHERE username=?').bind(username).first();
    if (!admin) return c.json({ error: 'not_found' }, 404);
    const items = (await readUserMeta(c.env.DB, 'admin', username, true)).filter((item) => !item.system_field);
    return c.json({ items: items.map((item) => ({ key: item.field_key, label: item.field_label, type: item.field_type, value: item.value })) });
  });

  app.patch('/api/admin/admins/:username/meta', async (c) => {
    const denied = requireApiPermission(c, 'admins.manage');
    if (denied) return denied;
    const username = c.req.param('username');
    const admin = await c.env.DB.prepare('SELECT username FROM admin_accounts WHERE username=?').bind(username).first();
    if (!admin) return c.json({ error: 'not_found' }, 404);
    const fields = (await listUserMetaFields(c.env.DB)).filter((field) => !field.system_field && field.enabled && fieldAppliesTo(field, 'admin'));
    const data = await readJson(c.req);
    const rawValues = rawUserMetaValues(data);
    if (unknownUserMetaKeys(fields, rawValues).length) return c.json({ error: 'unknown_field' }, 400);
    const writes = userMetaWriteStatements(c.env.DB, 'admin', username, fields, rawValues);
    if (writes.validation.errors.length) return c.json({ error: 'invalid_field_value', message: writes.validation.errors[0] }, 400);
    await c.env.DB.batch(writes.statements);
    await auditFor(c, 'admin.meta.update', 'admin', username, { keys: writes.validation.values.map((value) => value.field.field_key) }).run();
    return c.json({ ok: true });
  });

  app.post('/api/admin/admins', async (c) => {
    const actor = c.get('adminActor');
    if (!isSuperAdmin(actor.role)) return c.json({ error: 'permission_denied' }, 403);
    const data = await readJson(c.req);
    const username = typeof data.username === 'string' ? data.username.trim() : '';
    const displayName = typeof data.displayName === 'string' ? data.displayName.trim() : '';
    const role = String(data.role || '') as AdminRole;
    const password = typeof data.password === 'string' ? data.password : '';
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username) || displayName.length < 1 || displayName.length > 80
      || !adminRoles.includes(role) || role === 'super_admin' || role === 'owner' || !isValidNewPassword(password)) {
      return c.json({ error: 'invalid_input', message: '아이디, 표시 이름, 역할과 8자 이상 비밀번호를 확인해 주세요.' }, 400);
    }
    const fields = (await listUserMetaFields(c.env.DB)).filter((field) => !field.system_field && field.enabled && fieldAppliesTo(field, 'admin'));
    const rawValues = rawUserMetaValues(data);
    if (unknownUserMetaKeys(fields, rawValues).length) return c.json({ error: 'unknown_field', message: '허용되지 않은 사용자 필드가 포함되어 있습니다.' }, 400);
    const validation = userMetaWriteStatements(c.env.DB, 'admin', username, fields, rawValues).validation;
    if (validation.errors.length) return c.json({ error: 'invalid_field_value', message: validation.errors[0] }, 400);
    const passwordHash = await hashPassword(password);
    const now = Date.now();
    const metaWrites = userMetaWriteStatements(c.env.DB, 'admin', username, fields, rawValues);
    try {
      await c.env.DB.batch([
        c.env.DB.prepare(
          `INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,display_name,role,status,setup_completed,created_at)
           VALUES(?,?,?,?,?,?,'active',0,?)`,
        ).bind(username, passwordHash.salt, passwordHash.hash, now, displayName, role, now),
        ...metaWrites.statements,
        auditFor(c, 'admin.account.create', 'admin', username, { role }),
      ]);
    } catch (error) {
      if (String(error).toLowerCase().includes('unique')) return c.json({ error: 'duplicate_username', message: '이미 사용 중인 관리자 아이디입니다.' }, 409);
      throw error;
    }
    return c.json({ ok: true }, 201);
  });

  app.patch('/api/admin/admins/:username', async (c) => {
    const actor = c.get('adminActor');
    if (!isSuperAdmin(actor.role)) return c.json({ error: 'permission_denied' }, 403);
    const currentUsername = c.req.param('username');
    const data = await readJson(c.req);
    const username = typeof data.username === 'string' ? data.username.trim() : '';
    const displayName = typeof data.displayName === 'string' ? data.displayName.trim() : '';
    const role = String(data.role || '') as AdminRole;
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username) || displayName.length < 1 || displayName.length > 80
      || !adminRoles.includes(role) || role === 'owner') {
      return c.json({ error: 'invalid_input', message: '아이디, 표시 이름과 역할을 확인해 주세요.' }, 400);
    }
    const current = await c.env.DB.prepare('SELECT username,role,status FROM admin_accounts WHERE username=?')
      .bind(currentUsername).first<{ username: string; role: AdminRole; status: string }>();
    if (!current) return c.json({ error: 'not_found' }, 404);
    if (username !== currentUsername) {
      const duplicate = await c.env.DB.prepare('SELECT username FROM admin_accounts WHERE username=?').bind(username).first();
      if (duplicate) return c.json({ error: 'duplicate_username', message: '이미 사용 중인 관리자 아이디입니다.' }, 409);
    }
    if (current.role === 'super_admin' && role !== 'super_admin' && current.status === 'active') {
      const count = await c.env.DB.prepare("SELECT COUNT(*) count FROM admin_accounts WHERE role='super_admin' AND status='active'").first<{ count: number }>();
      if (Number(count?.count || 0) <= 1) return c.json({ error: 'last_super_admin', message: '마지막 최고 관리자는 다른 역할로 변경할 수 없습니다.' }, 409);
    }
    const now = Date.now();
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE admin_accounts SET username=?,display_name=?,role=?,updated_at=? WHERE username=?')
        .bind(username, displayName, role, now, currentUsername),
      ...(username !== currentUsername ? [
        c.env.DB.prepare('UPDATE admin_sessions SET admin_username=? WHERE admin_username=?').bind(username, currentUsername),
        c.env.DB.prepare("UPDATE user_meta SET subject_id=? WHERE subject_type='admin' AND subject_id=?").bind(username, currentUsername),
      ] : []),
      auditFor(c, 'admin.account.update', 'admin', username, { fromUsername: currentUsername, role }),
    ]);
    return c.json({ ok: true, username });
  });

  app.patch('/api/admin/admins/:username/password', async (c) => {
    const actor = c.get('adminActor');
    if (!isSuperAdmin(actor.role)) return c.json({ error: 'permission_denied', message: '최고 관리자만 변경할 수 있습니다.' }, 403);
    const username = c.req.param('username');
    if (username === actor.username) return c.json({ error: 'current_password_required', message: '내 계정은 현재 비밀번호를 확인한 뒤 변경할 수 있습니다.' }, 400);
    const password = passwordInput(await readJson(c.req));
    if (!password) return c.json({ error: 'invalid_password', message: '새 비밀번호와 확인값을 확인해 주세요. 8자 이상 입력해야 합니다.' }, 400);
    const db = c.env.DB;
    const account = await db.prepare('SELECT username FROM admin_accounts WHERE username=?').bind(username).first();
    if (!account) return c.json({ error: 'not_found', message: '관리자 계정을 찾을 수 없습니다.' }, 404);
    const { salt, hash } = await hashPassword(password);
    const [updated] = await db.batch([
      db.prepare('UPDATE admin_accounts SET password_salt=?,password_hash=?,updated_at=? WHERE username=?')
        .bind(salt, hash, Date.now(), username),
      db.prepare('DELETE FROM admin_sessions WHERE admin_username=?').bind(username),
      auditFor(c, 'admin.password.update', 'admin', username),
    ]);
    if (!updated.meta.changes) return c.json({ error: 'not_found', message: '관리자 계정을 찾을 수 없습니다.' }, 404);
    return c.json({ ok: true });
  });

  app.patch('/api/admin/admins/:username/status', async (c) => {
    const actor = c.get('adminActor');
    if (!isSuperAdmin(actor.role)) return c.json({ error: 'permission_denied' }, 403);
    const username = c.req.param('username');
    const status = String((await readJson(c.req)).status || '');
    if (!['active', 'disabled'].includes(status)) return c.json({ error: 'invalid_status' }, 400);
    if (username === actor.username) return c.json({ error: 'self_change_forbidden', message: '현재 로그인한 계정은 여기서 중지할 수 없습니다.' }, 409);
    const target = await c.env.DB.prepare('SELECT username,role,status FROM admin_accounts WHERE username=?').bind(username).first<{ username: string; role: AdminRole; status: string }>();
    if (!target) return c.json({ error: 'not_found' }, 404);
    if (status === 'disabled' && target.role === 'super_admin') {
      const count = await c.env.DB.prepare("SELECT COUNT(*) count FROM admin_accounts WHERE role='super_admin' AND status='active'").first<{ count: number }>();
      if (Number(count?.count || 0) <= 1) return c.json({ error: 'last_super_admin', message: '최고 관리자는 최소 한 명 이상 활성 상태여야 합니다.' }, 409);
    }
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE admin_accounts SET status=?,updated_at=? WHERE username=?').bind(status, Date.now(), username),
      ...(status === 'disabled' ? [c.env.DB.prepare('DELETE FROM admin_sessions WHERE admin_username=?').bind(username)] : []),
      auditFor(c, 'admin.account.status', 'admin', username, { status }),
    ]);
    return c.json({ ok: true });
  });

  app.delete('/api/admin/admins/:username', async (c) => {
    const actor = c.get('adminActor');
    if (!isSuperAdmin(actor.role)) return c.json({ error: 'permission_denied' }, 403);
    const username = c.req.param('username');
    if (username === actor.username) return c.json({ error: 'self_delete_forbidden', message: '현재 로그인한 관리자 계정은 삭제할 수 없습니다.' }, 409);
    const target = await c.env.DB.prepare('SELECT username,role,status FROM admin_accounts WHERE username=?')
      .bind(username).first<{ username: string; role: AdminRole; status: string }>();
    if (!target) return c.json({ error: 'not_found' }, 404);
    if (target.role === 'super_admin' && target.status === 'active') {
      const count = await c.env.DB.prepare("SELECT COUNT(*) count FROM admin_accounts WHERE role='super_admin' AND status='active'").first<{ count: number }>();
      if (Number(count?.count || 0) <= 1) return c.json({ error: 'last_super_admin', message: '마지막 최고 관리자 계정은 삭제할 수 없습니다.' }, 409);
    }
    await c.env.DB.batch([
      c.env.DB.prepare('DELETE FROM admin_sessions WHERE admin_username=?').bind(username),
      c.env.DB.prepare("DELETE FROM user_meta WHERE subject_type='admin' AND subject_id=?").bind(username),
      c.env.DB.prepare('DELETE FROM admin_accounts WHERE username=?').bind(username),
      auditFor(c, 'admin.account.delete', 'admin', username, { role: target.role }),
    ]);
    return c.json({ ok: true });
  });

  app.patch('/api/admin/users/:id', async (c) => {
    const denied = requireEnabledModule(c, 'users');
    if (denied) return denied;
    const data = await readJson(c.req);
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    const email = data.email === undefined ? null : typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    if (name.length < 2 || name.length > 80 || (email !== null && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))) {
      return c.json({ error: 'invalid_input', message: '이름과 이메일 주소를 확인해 주세요.' }, 400);
    }
    if (email !== null) {
      const emailDenied = requireApiPermission(c, 'admins.manage');
      if (emailDenied) return emailDenied;
    }

    const id = c.req.param('id');
    const db = c.env.DB;
    const member = await db.prepare('SELECT email,status FROM users WHERE id=?').bind(id).first<Pick<UserRow, 'email' | 'status'>>();
    if (!member) return c.json({ error: 'not_found', message: '회원을 찾을 수 없습니다.' }, 404);
    if (member.status === 'withdrawn') return c.json({ error: 'account_withdrawn', message: '탈퇴한 회원의 정보는 변경할 수 없습니다.' }, 409);
    const newEmail = email !== member.email ? email : null;
    const now = Date.now();
    try {
      const [updated] = await db.batch([
        db.prepare(
          `UPDATE users SET name=?,email=COALESCE(?,email),
           email_verified_at=COALESCE(?,email_verified_at),updated_at=? WHERE id=? AND status<>'withdrawn'`,
        ).bind(name, newEmail, newEmail === null ? null : now, now, id),
        ...(newEmail === null ? [] : [
          db.prepare('DELETE FROM user_sessions WHERE user_id=?').bind(id),
          db.prepare('DELETE FROM user_auth_tokens WHERE user_id=?').bind(id),
        ]),
        auditFor(c, 'user.account.update', 'user', id, { emailChanged: newEmail !== null }),
      ]);
      if (!updated.meta.changes) return c.json({ error: 'account_withdrawn', message: '탈퇴한 회원의 정보는 변경할 수 없습니다.' }, 409);
    } catch (error) {
      if (String(error).includes('UNIQUE constraint failed: users.email')) {
        return c.json({ error: 'duplicate_email', message: '이미 가입된 이메일입니다.' }, 409);
      }
      throw error;
    }
    return c.json({ ok: true, emailChanged: newEmail !== null });
  });

  app.patch('/api/admin/users/:id/security', async (c) => {
    const denied = requireEnabledModule(c, 'users') ?? requireApiPermission(c, 'admins.manage');
    if (denied) return denied;
    const data = await readJson(c.req);
    const changingPassword = data.newPassword !== undefined || data.passwordConfirm !== undefined;
    const password = changingPassword ? passwordInput(data) : null;
    if (changingPassword && !password) {
      return c.json({ error: 'invalid_password', message: '새 비밀번호와 확인값을 확인해 주세요. 8자 이상 입력해야 합니다.' }, 400);
    }
    if ((data.verified !== undefined && typeof data.verified !== 'boolean') || typeof data.email !== 'string') {
      return c.json({ error: 'invalid_input', message: '이메일과 인증 상태를 확인해 주세요.' }, 400);
    }
    const id = c.req.param('id');
    const db = c.env.DB;
    const member = await db.prepare('SELECT email,status,email_verified_at FROM users WHERE id=?').bind(id)
      .first<Pick<UserRow, 'email' | 'status' | 'email_verified_at'>>();
    if (!member) return c.json({ error: 'not_found', message: '회원을 찾을 수 없습니다.' }, 404);
    if (member.status === 'withdrawn') return c.json({ error: 'account_withdrawn', message: '탈퇴한 회원의 정보는 변경할 수 없습니다.' }, 409);
    if (member.email !== data.email) return c.json({ error: 'email_changed', message: '로그인 이메일이 변경됐습니다. 화면을 새로고침해 주세요.' }, 409);
    const verificationChanged = typeof data.verified === 'boolean' && data.verified !== Boolean(member.email_verified_at);
    if (!verificationChanged && !password) return c.json({ ok: true });
    const next = password ? await hashPassword(password) : null;
    const now = Date.now();
    const [updated] = await db.batch([
      db.prepare(
        `UPDATE users SET email_verified_at=CASE WHEN ? THEN ? ELSE email_verified_at END,
         password_salt=COALESCE(?,password_salt),password_hash=COALESCE(?,password_hash),updated_at=?
         WHERE id=? AND email=? AND status<>'withdrawn'`,
      ).bind(verificationChanged ? 1 : 0, data.verified ? now : null, next?.salt ?? null, next?.hash ?? null, now, id, member.email),
      db.prepare('DELETE FROM user_sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM users WHERE id=? AND email=?)')
        .bind(id, id, member.email),
      db.prepare(
        `DELETE FROM user_auth_tokens WHERE user_id=? AND (purpose='reset_password' OR ?)
         AND EXISTS (SELECT 1 FROM users WHERE id=? AND email=?)`,
      ).bind(id, verificationChanged ? 1 : 0, id, member.email),
      auditFor(c, 'user.account.security', 'user', id, { passwordChanged: Boolean(next), ...(verificationChanged ? { verified: data.verified } : {}) }),
    ]);
    if (!updated.meta.changes) return c.json({ error: 'account_changed', message: '회원 정보가 변경됐습니다. 화면을 새로고침해 주세요.' }, 409);
    return c.json({ ok: true });
  });

  app.delete('/api/admin/users/:id', async (c) => {
    const denied = requireApiPermission(c, 'users.manage');
    if (denied) return denied;
    const userId = c.req.param('id');
    const user = await c.env.DB.prepare('SELECT id,status FROM users WHERE id=?').bind(userId).first<{ id: string; status: string }>();
    if (!user) return c.json({ error: 'not_found' }, 404);
    if (user.status === 'withdrawn') return c.json({ error: 'already_deleted', message: '이미 삭제된 회원 계정입니다.' }, 409);
    const now = Date.now();
    await c.env.DB.batch([
      c.env.DB.prepare('DELETE FROM user_sessions WHERE user_id=?').bind(userId),
      c.env.DB.prepare('DELETE FROM user_auth_tokens WHERE user_id=?').bind(userId),
      c.env.DB.prepare('DELETE FROM carts WHERE user_id=?').bind(userId),
      c.env.DB.prepare("DELETE FROM user_meta WHERE subject_type='member' AND subject_id=?").bind(userId),
      c.env.DB.prepare('UPDATE user_consents SET withdrawn_at=COALESCE(withdrawn_at,?) WHERE user_id=?').bind(now, userId),
      c.env.DB.prepare('UPDATE posts SET author_user_id=NULL WHERE author_user_id=?').bind(userId),
      c.env.DB.prepare('UPDATE post_comments SET user_id=NULL WHERE user_id=?').bind(userId),
      c.env.DB.prepare(
        `UPDATE users SET email='deleted-'||id||'@invalid.local',name='삭제된 회원',password_salt=NULL,password_hash=NULL,
         status='withdrawn',email_verified_at=NULL,last_login_at=NULL,admin_note='',status_reason='관리자 계정 삭제',updated_at=? WHERE id=?`,
      ).bind(now, userId),
      auditFor(c, 'user.account.delete', 'user', userId),
    ]);
    return c.json({ ok: true, anonymized: true });
  });

  app.patch('/api/admin/users/:id/status', async (c) => {
    const denied = requireEnabledModule(c, 'users');
    if (denied) return denied;
    const data = await readJson(c.req);
    const status = String(data.status || '');
    const reason = typeof data.reason === 'string' ? data.reason.trim() : '';
    if (!(status in userStatusLabels)) return c.json({ error: 'invalid_status' }, 400);
    if (reason.length < 2 || reason.length > 500) return c.json({ error: 'reason_required', message: '변경 사유를 2자 이상 입력해 주세요.' }, 400);
    const current = await c.env.DB.prepare('SELECT status FROM users WHERE id=?')
      .bind(c.req.param('id')).first<{ status: string }>();
    if (!current) return c.json({ error: 'not_found' }, 404);
    if (current.status === 'withdrawn' && status !== 'withdrawn') {
      return c.json({ error: 'invalid_transition', message: '탈퇴 회원은 다시 활성화할 수 없습니다.' }, 409);
    }
    const [reasonField, noteField] = await Promise.all([
      getUserMetaField(c.env.DB, 'status_reason'),
      getUserMetaField(c.env.DB, 'admin_note'),
    ]);
    if (!reasonField || !noteField) return c.json({ error: 'meta_not_ready' }, 500);
    const now = Date.now();
    const statements = [
      status === 'withdrawn'
        ? c.env.DB.prepare(
          `UPDATE users SET status='withdrawn',name='탈퇴 회원',
           email='withdrawn-'||id||'@invalid.local',password_salt=NULL,password_hash=NULL,
           email_verified_at=NULL,updated_at=? WHERE id=?`,
        ).bind(now, c.req.param('id'))
        : c.env.DB.prepare('UPDATE users SET status=?,updated_at=? WHERE id=?')
          .bind(status, now, c.req.param('id')),
      userMetaValueStatement(c.env.DB, 'member', c.req.param('id'), reasonField, reason),
      auditFor(c, 'user.status.update', 'user', c.req.param('id'), { from: current.status, to: status, reason }),
    ];
    if (status !== 'active') statements.push(
      c.env.DB.prepare('DELETE FROM user_sessions WHERE user_id=?').bind(c.req.param('id')),
    );
    if (status === 'withdrawn') statements.push(
      c.env.DB.prepare('DELETE FROM user_auth_tokens WHERE user_id=?').bind(c.req.param('id')),
      c.env.DB.prepare('UPDATE user_consents SET withdrawn_at=COALESCE(withdrawn_at,?) WHERE user_id=?')
        .bind(now, c.req.param('id')),
      userMetaValueStatement(c.env.DB, 'member', c.req.param('id'), noteField, ''),
    );
    await c.env.DB.batch(statements);
    return c.json({ ok: true });
  });
  app.patch('/api/admin/users/:id/note', async (c) => {
    const denied = requireEnabledModule(c, 'users');
    if (denied) return denied;
    const value = (await readJson(c.req)).note;
    const note = typeof value === 'string' ? value.trim() : '';
    if (note.length > 2000) return c.json({ error: 'invalid_note' }, 400);
    const user = await c.env.DB.prepare('SELECT id FROM users WHERE id=?').bind(c.req.param('id')).first();
    if (!user) return c.json({ error: 'not_found' }, 404);
    const noteField = await getUserMetaField(c.env.DB, 'admin_note');
    if (!noteField) return c.json({ error: 'meta_not_ready' }, 500);
    await c.env.DB.batch([
      userMetaValueStatement(c.env.DB, 'member', c.req.param('id'), noteField, note),
      c.env.DB.prepare('UPDATE users SET updated_at=? WHERE id=?').bind(Date.now(), c.req.param('id')),
    ]);
    await auditFor(c, 'user.note.update', 'user', c.req.param('id'), { hasNote: Boolean(note) }).run();
    return c.json({ ok: true });
  });
  app.post('/api/admin/users/:id/revoke-sessions', async (c) => {
    const denied = requireEnabledModule(c, 'users');
    if (denied) return denied;
    const user = await c.env.DB.prepare('SELECT id FROM users WHERE id=?')
      .bind(c.req.param('id')).first();
    if (!user) return c.json({ error: 'not_found' }, 404);
    const result = await c.env.DB.prepare('DELETE FROM user_sessions WHERE user_id=?')
      .bind(c.req.param('id')).run();
    await auditFor(c, 'user.sessions.revoke', 'user', c.req.param('id'), {
      count: result.meta.changes,
    }).run();
    return c.json({ ok: true, count: result.meta.changes });
  });
}
