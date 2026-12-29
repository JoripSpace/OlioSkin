import { orderShortcuts } from './shop/order-filters.ts';
import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from '../lib/password-policy.ts';
import { raw } from 'hono/html';
import { adminHtml as html, adminFormatLocale, adminLocale, formatAdminWon, tAdmin } from './locale.ts';
import { ADMIN_CSS_HREF, ADMIN_JS_HREF } from './asset-urls.ts';
import { displayOrderIds, displayOrderKeys, inDisplayOrder, readDisplayOrder, type DisplayRow, type DisplayOrderScope } from './display-order.ts';
import { adminLandingPages, adminLandingSettingKey, isAdminLandingPageAvailable, parseStoredProductMenuTypes, productMenuSettingKey, courseCatalogHref, adminModules, adminNavigation, adminSettingsSections, configurableProductMenus, defaultProductMenuTypes, coursePassHref, coursePassListHref, productCatalogHref, productCategoriesHref, productRegistrationHref, fixedAdminModules, retainedAdminModules, moduleLabel, moduleRequirements, type AdminNavigationChild, type AdminNavigationItem } from './modules.ts';
import { siteConfig } from '../site-config.ts';
import { accountCaptchaWidget } from '../modules/users/captcha.ts';
import { accountCaptchaModes, accountCaptchaSettings, accountCaptchaStrengths, captchaEnabled, captchaScopeKey, captchaScopes, type CaptchaScope } from '../modules/users/captcha-settings.ts';
import { sanitizeRichText } from '../modules/posts/rich-text.ts';
import type { ActivityRow, AuditLogRow, InquiryRow, InquiryStatus, MediaAssetRow } from '../types.ts';
import type { BoardRow } from '../modules/posts/boards.ts';
import { attachmentBytesToMb, DEFAULT_ATTACHMENT_BYTES, MAX_ATTACHMENT_MB } from '../modules/posts/attachment-size.ts';
import { fieldOptionLabel, fieldOptions, fieldValueMap, type BoardField } from '../modules/posts/fields.ts';
import { defaultMediaPolicy, mediaPolicyFromSettings, mediaPolicyOptions, type MediaPolicy } from './media.ts';

let currentAdminModuleIds: ReadonlySet<string> | undefined;

export function adminListStatus(current: string, label: string, choices: Record<string, string>, endpoint: string, options: {
  method?: 'PATCH' | 'POST';
  field?: string;
  ids?: string[];
  locked?: string[];
  fields?: ReturnType<typeof html>;
  confirm?: Record<string, string>;
  links?: Record<string, string>;
  currentLabel?: string;
  tone?: string;
  form?: boolean;
} = {}) {
  const entries = Object.entries(choices).filter(([value]) => value !== current && !options.locked?.includes(value));
  const currentLabel = options.currentLabel ?? choices[current] ?? current;
  if (!endpoint || !entries.length) return html`<span class=${'publish-state ' + (options.tone ?? 'off')}>${tAdmin(currentLabel)}</span>`;
  return html`<select class="admin-list-status" data-list-status data-current-status=${current}
    data-endpoint=${endpoint} data-method=${options.method ?? 'PATCH'} data-field=${options.field ?? 'status'} aria-label="${label + tAdmin(' 상태')}"
    ${options.ids ? html`data-ids=${JSON.stringify(options.ids)}` : ''}
    ${options.form ? html`data-submit-form` : ''}>
    <option value=${current} selected>${tAdmin(currentLabel)}</option>
    ${entries.map(([value, text]) => html`<option value=${value}
      ${options.confirm?.[value] ? html`data-confirm="${tAdmin(options.confirm[value])}"` : ''}
      ${options.links?.[value] ? html`data-href="${options.links[value]}"` : ''}>${tAdmin(text)}</option>`)}
  </select>${options.fields ? html`<template data-list-status-fields>${options.fields}</template>` : ''}`;
}

export function adminStatusReason() {
  return html`<label class="field">변경 사유<textarea name="reason" minlength="2" maxlength="500" required></textarea></label>`;
}

export function renderAdminPage<T>(enabledIds: ReadonlySet<string>, render: () => T): T {
  const previous = currentAdminModuleIds;
  currentAdminModuleIds = enabledIds;
  try {
    return render();
  } finally {
    currentAdminModuleIds = previous;
  }
}

export const categoryLabels: Record<string, string> = {
  'capital-gains': '양도소득세',
  'inheritance-gift': '상속세·증여세',
  individual: '개인사업자',
  corporate: '법인사업자',
  'tax-audit': '세무조사',
  other: '기타',
};

export const statusLabels: Record<InquiryStatus, string> = {
  received: '접수',
  reviewing: '검토중',
  replied: '답변완료',
  closed: '종결',
};

const activityCategoryLabels: Record<string, string> = {
  lecture: '강의',
  publication: '출판',
  column: '칼럼',
  award: '수상·위촉',
};

function adminActivityCategoryLabel(value: unknown) {
  const code = String(value ?? '').trim();
  return code ? (activityCategoryLabels[code] ?? code) : '분류 미입력';
}

type AdminDateInfo = { label: string; iso: string };

function adminDateInfo(value: unknown): AdminDateInfo {
  if (value === null || value === undefined || String(value).trim() === '' || Number(value) === 0) {
    return { label: '등록일 없음', iso: '' };
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return { label: '날짜 확인 필요', iso: '' };
  const milliseconds = numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
  const date = new Date(milliseconds);
  if (Number.isNaN(date.getTime())) return { label: '날짜 확인 필요', iso: '' };
  return {
    label: new Intl.DateTimeFormat(adminFormatLocale(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(date),
    iso: date.toISOString(),
  };
}

function adminDateFrom(...values: unknown[]) {
  let hasInvalidValue = false;
  for (const value of values) {
    if (value === null || value === undefined || String(value).trim() === '' || Number(value) === 0) continue;
    const info = adminDateInfo(value);
    if (info.iso) return info.label;
    hasInvalidValue = true;
  }
  return hasInvalidValue ? '날짜 확인 필요' : '등록일 없음';
}

export function formatAdminDate(value: unknown) {
  return adminDateInfo(value).label;
}

function adminTime(value: unknown) {
  const info = adminDateInfo(value);
  return info.iso
    ? html`<time datetime=${info.iso}>${info.label}</time>`
    : html`<span class="admin-date-muted">${info.label}</span>`;
}

const ADMIN_ICON_DATA_URL = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="11" fill="#246bfe"/><path d="M22 10v11a5 5 0 0 1-10 0" fill="none" stroke="white" stroke-width="3.2" stroke-linecap="round"/></svg>');

export function adminFavicon() {
  return html`<link rel="icon" type="image/svg+xml" href=${ADMIN_ICON_DATA_URL} />`;
}

function adminBrand() {
  return html`<img class="admin-brand-symbol" src=${ADMIN_ICON_DATA_URL} width="36" height="36" alt="" aria-hidden="true"/><span class="admin-brand-copy"><strong>JoripCMS</strong><small>${siteConfig.name}</small></span>`;
}

const adminNavIconPaths: Record<string, string> = {
  dashboard: '<path d="M3.5 9.5 10 4l6.5 5.5"/><path d="M5.5 8.5V16h9V8.5"/><path d="M8 16v-4h4v4"/>',
  forms: '<rect x="4.5" y="4.5" width="11" height="13" rx="1.6"/><path d="M8 4.5v-.7a1.3 1.3 0 0 1 1.3-1.3h1.4A1.3 1.3 0 0 1 12 3.8v.7"/><path d="m6.5 9.5 1 1 1.7-2M10.5 10h3m-7 3.5 1 1 1.7-2M10.5 14h3"/>',
  posts: '<path d="M5 3.5h7l3 3v10H5zM8 9h4M8 12h4"/><path d="M12 3.5v3h3"/>',
  boards: '<rect x="3.5" y="3.5" width="13" height="13" rx="2"/><path d="M6.5 7h7M6.5 10h7M6.5 13h4.5"/>',
  media: '<rect x="3.5" y="4.5" width="13" height="11" rx="2"/><circle cx="7.2" cy="8" r="1"/><path d="m5.5 14 3.2-3 2.4 2 1.8-1.7 2.1 2.7"/>',
  users: '<circle cx="10" cy="7" r="2.8"/><path d="M4 16.5c.7-2.4 2.7-3.8 6-3.8s5.3 1.4 6 3.8"/>',
  inquiries: '<path d="M4 5.5h12v7.5H8l-4 3v-3H4z"/><path d="M7 8.5h6M7 11h4"/>',
  shop: '<path d="M4 7h12l-1 9H5L4 7Z"/><path d="M7 7a3 3 0 0 1 6 0"/>',
  'product-physical': '<path d="M3 6.5 10 3l7 3.5v7L10 17l-7-3.5zM3 6.5l7 3.6 7-3.6M10 10v7M6.5 4.8l7 3.5"/>',
  'product-digital': '<path d="M10 3v9m-4-4 4 4 4-4M3.5 12v4.5h13V12"/>',
  'product-booking': '<path d="M3 4.5h14V8a2 2 0 0 0 0 4v3.5H3V12a2 2 0 0 0 0-4zM12 5v1m0 3v2m0 3v1"/>',
  'product-service': '<path d="M4 8a6 6 0 1 1 12 0v5a3 3 0 0 1-3 3h-2"/><rect x="3" y="8" width="3.5" height="5.5" rx="1"/><rect x="13.5" y="8" width="3.5" height="5.5" rx="1"/>',
  'shop-orders': '<path d="M4 4.5h12v11H4z"/><path d="M7 8h6M7 11h6M7 14h3"/>',
  'shop-operations': '<circle cx="10" cy="10" r="6.5"/><path d="M10 6.5v3.8l2.5 1.5"/>',
  'shop-settings': '<rect x="2.5" y="4.5" width="15" height="11" rx="2"/><path d="M3 8h14M6 12h3"/>',
  lms: '<path d="m3.5 6 6.5-2.7L16.5 6 10 8.7 3.5 6Z"/><path d="M5.5 8v4.5c2.5 1.8 6.5 1.8 9 0V8"/>',
  'product-vod': '<rect x="2.5" y="3.5" width="15" height="11" rx="2"/><path d="m8.5 7 4 2.1-4 2.1zM7 17h6"/>',
  'lms-students': '<path d="M2.5 6.5 10 3l7.5 3.5L10 10zM5 8v4c2 2.5 8 2.5 10 0V8M17.5 6.5V12"/>',
  audit: '<rect x="5" y="3.5" width="10" height="13" rx="1.5"/><path d="M7.5 7.5h5M7.5 10.5h5M7.5 13.5h3"/>',
  operations: '<path d="M4 6h12M4 10h12M4 14h8"/>',
  modules: '<circle cx="10" cy="10" r="6.5"/><path d="M10 6.5v7M6.5 10h7"/>',
  settings: '<path d="M8.7 3.3h2.6l.5 2a5.8 5.8 0 0 1 1.3.8l1.9-.7 1.3 2.2-1.5 1.4a5.5 5.5 0 0 1 0 1.6l1.5 1.4-1.3 2.2-1.9-.7a5.8 5.8 0 0 1-1.3.8l-.5 2H8.7l-.5-2a5.8 5.8 0 0 1-1.3-.8l-1.9.7-1.3-2.2 1.5-1.4a5.5 5.5 0 0 1 0-1.6L3.7 7.6 5 5.4l1.9.7a5.8 5.8 0 0 1 1.3-.8l.5-2Z"/><circle cx="10" cy="10" r="2.3"/>',
};

function adminNavIcon(id: string) {
  return html`<svg class="admin-nav-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${raw(adminNavIconPaths[id] ?? adminNavIconPaths.dashboard)}</svg>`;
}

function adminChevron() {
  return html`<svg class="admin-nav-chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg>`;
}

/** Opens the public page of an item that is on sale; drafts have no public page yet. */
export function adminViewOnSiteLink(href?: string | null) {
  return href ? html`<a class="button ghost admin-view-on-site" href="${href}" target="_blank" rel="noopener">${tAdmin('사이트에서 보기')}${adminExternalIcon()}</a>` : '';
}

function adminExternalIcon() {
  return html`<svg class="admin-external-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 3H13v4.5"/><path d="m13 3-6 6"/><path d="M11 9.5V13H3V5h3.5"/></svg>`;
}

function adminMenuIcon() {
  return html`<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 6h12M4 10h12M4 14h12"/></svg>`;
}

function adminCloseIcon() {
  return html`<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="m5 5 10 10M15 5 5 15"/></svg>`;
}

function adminNavCount(key: string | undefined, tone = 'neutral') {
  return key
    ? html`<span class="${`admin-nav-count is-${tone}`}" data-admin-nav-count=${key}${key === 'inquiry_actionable' ? html` title="${tAdmin('신규 접수 + 처리 중')}"` : ''}><!-- shop-nav-count:${key} --></span>`
    : '';
}

const bookingProductSettings: AdminNavigationChild[] = [
  { label: '휴무일', href: '/admin/shop/bookings/closures', match: '/admin/shop/bookings/closures', moduleId: 'shop' },
  { label: '예약 설정', href: '/admin/shop/bookings/settings', match: '/admin/shop/bookings/settings', moduleId: 'shop' },
];

function adminChildIsActive(itemId: string, child: AdminNavigationChild, activePath: string, activeSearch: URLSearchParams) {
  if (child.kind === 'section' || child.kind === 'subsection') return false;
  if (itemId === 'forms') {
    if (activePath.startsWith('/admin/inquiries/') && activePath !== '/admin/inquiries/settings') return child.match === '/admin/forms/submissions' && !child.status;
    if (activePath.startsWith('/admin/forms/') && activePath.endsWith('/edit')) return child.match === '/admin/forms';
  }
  if (itemId === 'shop-orders' && activePath === '/admin/shop/orders/new') return child.href === '/admin/shop/orders';
  if (itemId === 'shop-orders' && child.group === 'cancel' && activePath === '/admin/shop/refunds') return true;
  if (itemId === 'shop-orders' && child.catalogType !== undefined) {
    return activePath === child.match && activeSearch.get('type') === child.catalogType &&
      !activeSearch.get('group') && activeSearch.get('status') === child.status;
  }
  if (child.group !== undefined) return activePath === child.match && (activeSearch.get('group') ?? '') === child.group;
  if (child.boardFilter !== undefined) return activePath === child.match && (activeSearch.get('board') ?? '') === child.boardFilter;
  if (child.status !== undefined) return activePath === child.match && (activeSearch.get('status') ?? '') === child.status;
  if (child.catalogType !== undefined) {
    const type = activeSearch.get('type') ?? '';
    if (type !== child.catalogType) return false;
    return activePath === child.match || (child.match === '/admin/shop' && activePath.startsWith('/admin/shop/products/') && activePath !== '/admin/shop/products/new');
  }
  if (itemId === 'shop' && child.match === '/admin/shop') {
    return activePath === '/admin/shop' || activePath.startsWith('/admin/shop/products/');
  }
  if (itemId === 'lms' && child.match === '/admin/lms') {
    return activePath === '/admin/lms' || activePath.startsWith('/admin/lms/courses/') || activePath === '/admin/lms/video-settings';
  }
  if (child.exact) return activePath === child.match && !activeSearch.get('status') && !activeSearch.get('group');
  if (itemId !== 'boards') return activePath === child.match || activePath.startsWith(`${child.match}/`);
  if (child.match === '/admin/boards') return activePath === '/admin/boards' || /^\/admin\/boards\/[^/]+(?:\/\d+)?$/.test(activePath);
  if (child.match === '/admin/boards/new') return activePath === child.match;
  if (child.match === '/admin/boards/settings') return activePath === child.match || /^\/admin\/boards\/[^/]+\/settings$/.test(activePath);
  return activePath === child.match || activePath.startsWith(`${child.match}/`);
}

function adminSubnav(children: AdminNavigationChild[], selectedChild?: AdminNavigationChild) {
  return raw(children.map((child) => {
    if (child.kind === 'section') return String(html`<div class="admin-subnav-section"><span>${child.boardFilter ? child.label : tAdmin(child.label)}</span>${adminNavCount(child.countKey, child.countTone)}</div>`);
    if (child.kind === 'subsection') return String(html`<div class="admin-subnav-subsection">${tAdmin(child.label)}</div>`);
    const active = child === selectedChild;
    const classes = ['admin-subnav-link', child.nested ? 'is-nested' : '', active ? 'is-active' : ''].filter(Boolean).join(' ');
    const statusAttribute = child.status
      ? html` data-admin-nav-status=${child.status}`
      : '';
    const groupAttribute = child.group
      ? html` data-admin-nav-group-key=${child.group}`
      : '';
    return String(html`<a data-admin-nav-link data-module-id=${child.moduleId}${statusAttribute}${groupAttribute}${child.boardFilter ? html` data-admin-board-post-link="true"` : ''} class="${classes}" href=${child.href} aria-current=${active ? 'page' : undefined}><span>${child.boardFilter ? child.label : tAdmin(child.label)}</span>${adminNavCount(child.countKey, child.countTone)}</a>`);
  }).join(''));
}

type NavigationOptions = { formLinks?: AdminNavigationChild[]; manageForms?: boolean; manageShop?: boolean; manageCourses?: boolean; addOrder?: boolean; productMenuTypes?: readonly string[]; menuOrder?: readonly string[] };

function navigationSections(useCourseCatalog: boolean, boardLinks: AdminNavigationChild[], enabledIds: ReadonlySet<string>, permissions?: NavigationOptions) {
  const shop = adminNavigation.find(item => item.id === 'shop');
  const lms = adminNavigation.find(item => item.id === 'lms');
  const grouped: Record<'products' | 'settings', AdminNavigationChild[]> = { products: [], settings: [] };
  const sections: Record<string, keyof typeof grouped> = { '상품 관리': 'products', '쇼핑몰 설정': 'settings' };
  let group: keyof typeof grouped | undefined;
  for (const child of shop?.children ?? []) {
    if (child.kind === 'section') { group = sections[child.label]; continue; }
    if (!group || child.kind === 'subsection' || child.label === '요청 처리') continue;
    grouped[group].push({ ...child, nested: false });
  }
  const types = permissions?.productMenuTypes ?? defaultProductMenuTypes;
  const productKinds = configurableProductMenus.filter(kind => types.includes(kind.key))
    .sort((a, b) => Number(b.key === 'booking') - Number(a.key === 'booking'));
  if (!types.includes('physical')) {
    grouped.settings = grouped.settings.filter(child => child.href !== '/admin/shop/shipping');
  }
  const orderLinks: AdminNavigationChild[] = [
    { label: '전체 주문', href: '/admin/shop/orders', match: '/admin/shop/orders', moduleId: 'shop', exact: true, countKey: 'all' },
    { label: '입금 대기', href: '/admin/shop/orders?status=pending_payment', match: '/admin/shop/orders', moduleId: 'shop', status: 'pending_payment', countKey: 'pending_payment' },
    { label: '결제 완료', href: '/admin/shop/orders?status=paid', match: '/admin/shop/orders', moduleId: 'shop', status: 'paid', countKey: 'paid', countTone: 'progress' },
    { label: '취소·환불', href: '/admin/shop/orders?group=cancel', match: '/admin/shop/orders', moduleId: 'shop', group: 'cancel', countKey: 'cancel_refund_pending', countTone: 'danger' },
  ];
  if (types.includes('booking')) {
    orderLinks.push({ label: '예약 현황', href: '/admin/shop/bookings/schedule', match: '/admin/shop/bookings/schedule', moduleId: 'shop' });
  }
  for (const [type,status,label] of orderShortcuts) {
    if (type === 'vod' ? !useCourseCatalog : !types.includes(type)) continue;
    const params = new URLSearchParams({type,status});
    orderLinks.push({label,href:'/admin/shop/orders?'+params,match:'/admin/shop/orders',moduleId:'shop',catalogType:type,status});
  }
  const sales: AdminNavigationItem[] = [{
    id: 'shop-orders', label: '주문 관리', href: '/admin/shop/orders', match: '/admin/shop/orders', moduleId: 'shop', children: orderLinks,
  }];
  for (const kind of productKinds) {
    const list = productCatalogHref(kind.key);
    const create = productRegistrationHref(kind.key);
    const canCreate = permissions?.manageShop !== false;
    const children: AdminNavigationChild[] = [
      { label: kind.label + ' 목록', href: list, match: '/admin/shop', moduleId: 'shop', catalogType: kind.key },
      ...(canCreate ? [{ label: kind.label + ' 등록', href: create, match: new URL(create, 'https://admin.local').pathname, moduleId: 'shop', catalogType: kind.key }] : []),
      { label: '카테고리', href: productCategoriesHref(kind.key), match: '/admin/shop/categories', moduleId: 'shop', catalogType: kind.key },
      ...(kind.key === 'physical' ? grouped.products.filter(child => ['/admin/shop/variants','/admin/shop/inventory'].includes(child.href)) : []),
      ...(kind.key === 'booking' ? bookingProductSettings : []),
    ];
    sales.push({
      id: 'product-' + kind.key, label: kind.label, href: list,
      match: list, moduleId: 'shop', children,
    });
  }
  const canCreateCourse = permissions?.manageCourses !== false && (!useCourseCatalog || permissions?.manageShop !== false);
  if (useCourseCatalog) {
    sales.push({
      id: 'product-vod', label: '강의 상품', href: courseCatalogHref, match: '/admin/lms', moduleId: 'lms',
      children: [
        { label: '강의 목록', href: courseCatalogHref, match: '/admin/shop', moduleId: 'lms', catalogType: 'vod' },
        ...(canCreateCourse ? [{ label: '강의 등록', href: productRegistrationHref('vod'), match: '/admin/lms/courses/new', moduleId: 'lms', catalogType: 'vod' }] : []),
        { label: '수강권 목록', href: coursePassListHref, match: coursePassListHref, moduleId: 'lms', exact: true },
        ...(canCreateCourse ? [{ label: '수강권 등록', href: coursePassHref(), match: coursePassHref(), moduleId: 'lms' }] : []),
        { label: '카테고리', href: productCategoriesHref('vod'), match: '/admin/shop/categories', moduleId: 'shop', catalogType: 'vod' },
      ],
    });
  }
  const shopSettings: AdminNavigationItem = {
    id: 'shop-settings', label: '결제 설정', href: '/admin/shop/payments', match: '/admin/shop/payments', moduleId: 'shop',
    children: grouped.settings,
  };
  const customerIds = ['forms', 'users'];
  const customerMenus = customerIds.flatMap(id => adminNavigation.filter(item => item.id === id))
    .map(item => item.id !== 'forms' ? item : {
      ...item, children: [...(item.children ?? []), ...(permissions?.formLinks ?? [])]
        .filter(child => child.href !== '/admin/forms/new' || permissions?.manageForms !== false),
    });
  customerMenus.push({ id: 'lms-students', label: '수강생 관리', href: '/admin/lms/learning', match: '/admin/lms/learning', moduleId: 'lms' });
  const remaining = adminNavigation
    .filter(item => !['shop', 'lms', ...customerIds].includes(item.id) && (item.id !== 'settings' || enabledIds.has('settings')))
    .map(item => {
      if (item.id === 'posts') return { ...item, children: [...(item.children ?? []), ...boardLinks] };
      if (item.id === 'settings' && !enabledIds.has('settings')) {
        const href = '/admin/settings/language';
        return { ...item, href, match: href, moduleId: 'dashboard', children: [{ label: '언어 설정', href, match: href, moduleId: 'dashboard' }] };
      }
      return item;
    });
  // Instructors without shop access still need a route to course content.
  if (!useCourseCatalog && lms) {
    remaining.push({ ...lms, label: '강의', children: [
      { label: '강의 목록', href: '/admin/lms', match: '/admin/lms', moduleId: 'lms' },
      ...(canCreateCourse ? [{ label: '강의 등록', href: '/admin/lms/courses/new', match: '/admin/lms/courses/new', moduleId: 'lms' }] : []),
    ] });
  }
  const home: AdminNavigationItem[] = [{ id: 'home', label: '운영 홈', href: '/admin/shop/dashboard', match: '/admin/shop/dashboard', moduleId: 'shop' }];
  const menuSections = [
    { id: 'group-home', label: '', items: home },
    { id: 'group-sales', label: '판매 관리', items: sales },
    { id: 'group-customers', label: '고객 관리', items: customerMenus },
    { id: 'group-content', label: '콘텐츠 관리', items: remaining.filter(item => item.id !== 'settings') },
    { id: 'group-settings', label: '환경 설정', items: [shopSettings, ...remaining.filter(item => item.id === 'settings')] },
  ];
  const order = (permissions?.menuOrder ?? []).flatMap(id => id === 'shop-products'
    ? productKinds.map(kind => 'product-' + kind.key) : [id]);
  return inDisplayOrder(menuSections, order).map(section => ({
    ...section, items: inDisplayOrder(section.items.filter(item => enabledIds.has(item.moduleId)), order),
  })).filter(section => section.items.length);
}

function adminNavigationForRender(useCourseCatalog: boolean, boardLinks: AdminNavigationChild[], enabledIds: ReadonlySet<string>, permissions?: NavigationOptions) {
  return navigationSections(useCourseCatalog, boardLinks, enabledIds, permissions).flatMap(section =>
    section.items.map((item, index) => ({ ...item, sectionTitle: index === 0 ? section.label : '' })));
}


export function adminLandingPath(
  enabledIds: ReadonlySet<string>,
  preferredPage?: string,
  productMenuTypes?: readonly string[],
) {
  const preferred = adminLandingPages.find(page => page.id === preferredPage);
  if (preferred && (isAdminLandingPageAvailable(preferred, enabledIds, productMenuTypes) || (preferred.legacy && enabledIds.has(preferred.moduleId)))) {
    return preferred.id === 'courses' && enabledIds.has('shop') ? courseCatalogHref : preferred.href;
  }
  if (enabledIds.has('shop')) return '/admin/shop/orders';
  return adminNavigationForRender(false, [], enabledIds)[0]?.href ?? '/admin/dashboard';
}

function adminNavigationMarkup(
  items: AdminNavigationItem[],
  activePath: string,
  activeSearch: URLSearchParams,
  enabledIds: ReadonlySet<string>,
  isActive: (id: string, match: string) => boolean,
) {
  const visibleItems = items.filter((item) => enabledIds.has(item.moduleId)).map(item => ({
    ...item, children: item.children?.filter(child => enabledIds.has(child.moduleId)),
  }));
  // Only the most specific destination owns the current page, including filtered lists.
  const selected = visibleItems.flatMap(item => (item.children ?? []).filter(child =>
    adminChildIsActive(item.id, child, activePath, activeSearch)
  ).map(child => ({ item, child, score: child.match.length + (child.group !== undefined ? 2000 : child.status !== undefined ? 1000 : 0) })))
    .sort((a, b) => b.score - a.score)[0]
    // A filtered list without its own menu link (e.g. a board hidden from the menu) falls back to the unfiltered list link.
    ?? visibleItems.flatMap(item => (item.children ?? []).filter(child => child.boardFilter === '' && child.match === activePath)
      .map(child => ({ item, child, score: 0 })))[0];
  const selectedItem = selected?.item ?? visibleItems.filter(item => isActive(item.id, item.match))
    .sort((a, b) => b.match.length - a.match.length)[0];
  return raw(visibleItems.map((item) => {
    const activeItem = item === selectedItem;
    const open = Boolean(item.children?.length && activeItem);
    const submenuId = `admin-subnav-${item.id}`;
    const parentCount = item.id === 'shop-orders'
      ? adminNavCount('actionable', 'danger')
      : item.id === 'forms'
        ? adminNavCount('inquiry_actionable', 'danger')
        : '';
    const heading = item.sectionTitle ? html`<h2 class="admin-nav-section-title">${tAdmin(item.sectionTitle)}</h2>` : '';
    return String(html`${heading}<div class="admin-nav-group ${open ? 'is-open' : ''}" data-admin-nav-group data-module-id=${item.moduleId}>${item.children?.length ? html`<button class="admin-nav-parent admin-nav-toggle ${activeItem ? 'is-active' : ''}" type="button" data-admin-nav-toggle data-module-id=${item.moduleId} aria-expanded=${open ? 'true' : 'false'} aria-controls=${submenuId}>${adminNavIcon(item.id)}<span>${tAdmin(item.label)}</span>${parentCount}<span class="admin-nav-chevron-wrap">${adminChevron()}</span></button>` : html`<a class="admin-nav-parent ${activeItem ? 'is-active' : ''}" data-admin-nav-link data-module-id=${item.moduleId} href=${item.href} aria-current=${activeItem ? 'page' : undefined}>${adminNavIcon(item.id)}<span>${tAdmin(item.label)}</span></a>`}${item.children?.length ? html`<div class="admin-subnav" id=${submenuId} data-admin-subnav>${adminSubnav(item.children, selected?.item === item ? selected.child : undefined)}${item.id === 'posts' ? html`<!-- admin-board-post-links -->` : ''}</div>` : ''}</div>`);
  }).join(''));
}

type AdminContentType = 'case' | 'faq' | 'post';

const contentLabels: Record<AdminContentType, string> = {
  case: '상담사례',
  faq: 'FAQ',
  post: '게시판',
};

const postStatusLabels: Record<string, string> = {
  draft: '임시저장',
  scheduled: '예약',
  published: '공개',
  archived: '보관',
};

const postTypeLabels: Record<string, string> = {
  post: '일반글',
  notice: '공지',
  page: '페이지',
};

function legacyAdminLayout(title: string, body: ReturnType<typeof html>, active: string, enabledIds: ReadonlySet<string> = new Set(siteConfig.modules)) {
  enabledIds = currentAdminModuleIds ?? enabledIds;
  const needsRichEditor = String(body).includes('data-rich-editor');
  const activePath = active.split('?')[0];
  const isActive = (id: string, match: string) => {
    if (id === 'dashboard') return activePath === '/admin';
    if (id === 'boards' && (activePath === '/admin/cases' || activePath.startsWith('/admin/content') || activePath.startsWith('/admin/comments'))) return true;
    return activePath === match || activePath.startsWith(`${match}/`);
  };
  const visible = (item: typeof adminNavigation[number]) => enabledIds.has(item.moduleId);
  return html`<!doctype html><html lang="${adminLocale()}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ${siteConfig.adminTitle}</title><link rel="stylesheet" href="/assets/site.css?v=20260922-20"/>${needsRichEditor ? html`<script src="/assets/quill.js?v=2.0.3" defer></script>` : ''}<script src="/assets/site.js?v=20261021-1" defer></script></head><body class="admin-body"><a class="skip" href="#admin-main">본문 바로가기</a><div class="admin-nav-backdrop" data-admin-nav-backdrop></div><div class="admin-shell"><aside class="admin-side" data-admin-side><div class="admin-side-head"><a class="admin-brand" href="/admin" aria-label="${siteConfig.adminTitle + " " + tAdmin('홈')}">${adminBrand()}</a><div class="admin-side-head-actions"><a class="admin-site-link" href="/" target="_blank" rel="noopener"><span>사이트 보기</span>${adminExternalIcon()}</a><button class="admin-side-close" type="button" data-admin-nav-close aria-label="메뉴 닫기">${adminCloseIcon()}</button></div></div><nav class="admin-nav" aria-label="관리자 메뉴">${adminNavigation.filter(visible).map(item => { const activeItem = isActive(item.id, item.match); const open = Boolean(item.children?.length && activeItem); const submenuId = `admin-subnav-${item.id}`; const childActive = (child: { match: string }) => { if (item.id === 'shop' && child.match === '/admin/shop') return activePath === '/admin/shop' || activePath.startsWith('/admin/shop/products/'); if (item.id !== 'boards') return activePath === child.match || activePath.startsWith(`${child.match}/`); if (child.match === '/admin/boards') return activePath === '/admin/boards' || /^\/admin\/boards\/[^/]+(?:\/\d+)?$/.test(activePath); if (child.match === '/admin/boards/new') return activePath === child.match; if (child.match === '/admin/boards/settings') return activePath === child.match || /^\/admin\/boards\/[^/]+\/settings$/.test(activePath); return activePath === child.match || activePath.startsWith(`${child.match}/`); }; return html`<div class="admin-nav-group ${item.dividerBefore ? 'divider-before' : ''} ${open ? 'is-open' : ''}" data-admin-nav-group data-module-id=${item.moduleId}>${item.children?.length ? html`<button class="admin-nav-parent admin-nav-toggle ${activeItem ? 'is-active' : ''}" type="button" data-admin-nav-toggle data-module-id=${item.moduleId} aria-expanded=${open ? 'true' : 'false'} aria-controls=${submenuId}>${adminNavIcon(item.id)}<span>${tAdmin(item.label)}</span><span class="admin-nav-chevron-wrap">${adminChevron()}</span></button>` : html`<a class="admin-nav-parent ${activeItem ? 'is-active' : ''}" data-admin-nav-link data-module-id=${item.moduleId} href=${item.href} aria-current=${activeItem ? 'page' : undefined}>${adminNavIcon(item.id)}<span>${tAdmin(item.label)}</span></a>`}${item.children?.length ? html`<div class="admin-subnav" id=${submenuId} data-admin-subnav>${item.children.map(child => html`<a data-admin-nav-link data-module-id=${child.moduleId} class="admin-subnav-link ${childActive(child) ? 'is-active' : ''}" href=${child.href} aria-current=${childActive(child) ? 'page' : undefined}>${tAdmin(child.label)}</a>`)}${item.id === 'boards' ? html`<!-- admin-board-post-links -->` : ''}</div>` : ''}</div>`; })}</nav><div class="admin-side-footer"><button class="admin-side-logout" type="button" data-admin-logout>로그아웃</button></div></aside><main class="admin-main" id="admin-main"><button class="admin-menu-button admin-mobile-menu-button" type="button" data-admin-nav-open aria-label="관리자 메뉴 열기">${adminMenuIcon()}</button><div class="admin-content-frame">${body}</div></main></div></body></html>`;
  return html`<!doctype html><html lang="${adminLocale()}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ${siteConfig.adminTitle}</title><link rel="stylesheet" href="/assets/site.css?v=20260921-6"/><script src="/assets/site.js?v=20260921-6" defer></script></head><body class="admin-body"><a class="skip" href="#admin-main">본문 바로가기</a><div class="admin-nav-backdrop" data-admin-nav-backdrop></div><div class="admin-shell"><aside class="admin-side" data-admin-side><div class="admin-side-head"><a class="admin-brand" href="/admin" aria-label="${siteConfig.adminTitle + " " + tAdmin('홈')}">${adminBrand()}</a><button class="admin-side-close" type="button" data-admin-nav-close aria-label="메뉴 닫기">${adminCloseIcon()}</button></div><nav class="admin-nav" aria-label="관리자 메뉴">${adminNavigation.filter(visible).map(item => { const activeItem = isActive(item.id, item.match); const open = Boolean(item.children?.length && activeItem); const submenuId = `admin-subnav-${item.id}`; const childActive = (child: { match: string }) => (child.match === '/admin/boards' ? activePath === child.match : activePath === child.match || activePath.startsWith(`${child.match}/`)) || (item.id === 'boards' && (activePath === '/admin/cases' || activePath.startsWith('/admin/content'))); return html`<div class="admin-nav-group ${item.dividerBefore ? 'divider-before' : ''} ${open ? 'is-open' : ''}" data-admin-nav-group data-module-id=${item.moduleId}>${item.children?.length ? html`<button class="admin-nav-parent admin-nav-toggle ${activeItem ? 'is-active' : ''}" type="button" data-admin-nav-toggle data-module-id=${item.moduleId} aria-expanded=${open ? 'true' : 'false'} aria-controls=${submenuId}>${adminNavIcon(item.id)}<span>${tAdmin(item.label)}</span><span class="admin-nav-chevron-wrap">${adminChevron()}</span></button>` : html`<a class="admin-nav-parent ${activeItem ? 'is-active' : ''}" data-admin-nav-link data-module-id=${item.moduleId} href=${item.href} aria-current=${activeItem ? 'page' : undefined}>${adminNavIcon(item.id)}<span>${tAdmin(item.label)}</span></a>`}${item.children?.length ? html`<div class="admin-subnav" id=${submenuId} data-admin-subnav>${item.children.map(child => html`<a data-admin-nav-link data-module-id=${child.moduleId} class="admin-subnav-link ${childActive(child) ? 'is-active' : ''}" href=${child.href} aria-current=${childActive(child) ? 'page' : undefined}>${tAdmin(child.label)}</a>`)}</div>` : ''}</div>`; })}</nav><a class="admin-site-link" href="/" target="_blank" rel="noopener"><span>사이트 보기</span>${adminExternalIcon()}</a></aside><main class="admin-main" id="admin-main"><div class="admin-top"><div class="admin-top-title"><button class="admin-menu-button" type="button" data-admin-nav-open aria-label="관리자 메뉴 열기">${adminMenuIcon()}</button><span class="admin-top-context">${siteConfig.adminTitle}</span></div><div class="admin-top-actions"><a class="button ghost small" href="/" target="_blank" rel="noopener">사이트 보기</a><button class="button ghost small" type="button" data-admin-logout>로그아웃</button></div></div>${body}</main></div></body></html>`;
}

export function renderAdminNavigation(active: string, enabledIds: ReadonlySet<string>, request?: NavigationOptions & { boards: ReadonlyArray<{ slug: string; name: string }> }) {
  const useCourseCatalog = enabledIds.has('shop') && enabledIds.has('lms');
  const boardLinks = (request?.boards ?? []).map(board => {
    const href = '/admin/posts?board=' + encodeURIComponent(board.slug);
    return { label: board.name, href, match: '/admin/posts', moduleId: 'posts', boardFilter: board.slug };
  });
  const activeUrl = new URL(active, 'https://admin.local');
  const path = activeUrl.pathname.length > 1 ? activeUrl.pathname.replace(/\/+$/, '') : activeUrl.pathname;
  const coursePage = path === '/admin/lms' || path.startsWith('/admin/lms/courses/');
  const legacyBoard = path.match(/^\/admin\/boards\/(?!new$|settings$)([a-z0-9-]+)(?:\/(?:new|order|\d+))?$/)?.[1];
  if (legacyBoard) activeUrl.searchParams.set('board', legacyBoard);
  const passEditor = path.startsWith(coursePassListHref + '/') && path !== coursePassHref();
  const activePath = legacyBoard ? '/admin/posts' : passEditor ? coursePassListHref : useCourseCatalog && coursePage && path !== '/admin/lms/courses/new' ? '/admin/shop'
    : ['/admin/lms/access','/admin/lms/enrollments','/admin/lms/enrollments/new'].includes(path) ? '/admin/lms/learning' : path;
  if (useCourseCatalog && coursePage) activeUrl.searchParams.set('type', 'vod');
  const isActive = (id: string, match: string) => {
    if (id === 'dashboard') return activePath === '/admin';
    if (id === 'boards' && (activePath === '/admin/cases' || activePath.startsWith('/admin/content') || activePath.startsWith('/admin/comments'))) return true;
    return activePath === match || activePath.startsWith(`${match}/`);
  };
  const items = adminNavigationForRender(useCourseCatalog, boardLinks, enabledIds, request);
  if (activePath === '/admin/shop/orders') {
    const type = activeUrl.searchParams.get('type');
    const enabled = type === 'vod' ? useCourseCatalog : type && (request?.productMenuTypes ?? defaultProductMenuTypes).includes(type);
    if (type && enabled) {
      const orders = items.find(item => item.id === 'shop-orders');
      if (orders) orders.children = orders.children?.map(child =>
        !child.catalogType && (child.status || child.group) ? { ...child, href: child.href + '&type=' + encodeURIComponent(type) } : child);
    }
  }
  return html`<nav class="admin-nav" aria-label="관리자 메뉴"${request ? html` data-admin-server-navigation` : ''}>${adminNavigationMarkup(items, activePath, activeUrl.searchParams, enabledIds, isActive)}</nav>`;
}

// The response middleware fills the navigation marker once with the authenticated
// role, actual URL, enabled modules, saved order and current counts.
function unifiedAdminLayout(title: string, body: ReturnType<typeof html>, active: string, enabledIds?: ReadonlySet<string>) {
  // Standalone layouts have no response middleware to insert their menu.
  const navigation = currentAdminModuleIds ? '' : renderAdminNavigation(active, enabledIds ?? new Set(siteConfig.modules));
  const needsRichEditor = String(body).includes('data-rich-editor');
  return html`<!doctype html><html lang="${adminLocale()}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ${siteConfig.adminTitle}</title><link rel="stylesheet" href="/assets/site.css?v=20260922-20"/>${needsRichEditor ? html`<script src="/assets/quill.js?v=2.0.3" defer></script>` : ''}<script src="/assets/site.js?v=20260924-3" defer></script></head><body class="admin-body"><a class="skip" href="#admin-main">본문 바로가기</a><div class="admin-nav-backdrop" data-admin-nav-backdrop></div><div class="admin-shell"><aside class="admin-side" id="admin-side" data-admin-side><div class="admin-side-head"><a class="admin-brand" href="/admin" aria-label="${siteConfig.adminTitle + " " + tAdmin('홈')}">${adminBrand()}</a><div class="admin-side-head-actions"><a class="admin-site-link" href="/" target="_blank" rel="noopener"><span>사이트 보기</span>${adminExternalIcon()}</a><button class="admin-side-close" type="button" data-admin-nav-close aria-label="메뉴 닫기">${adminCloseIcon()}</button></div></div><!-- admin-navigation:start -->${navigation}<!-- admin-navigation:end --><div class="admin-side-footer"><button class="admin-side-logout" type="button" data-admin-logout>로그아웃</button></div></aside><main class="admin-main" id="admin-main" tabindex="-1"><button class="admin-menu-button admin-mobile-menu-button" type="button" data-admin-nav-open aria-expanded="false" aria-controls="admin-side" aria-label="관리자 메뉴 열기">${adminMenuIcon()}</button><div class="admin-content-frame">${body}</div></main></div></body></html>`;
}

export function adminLayout(title: string, body: ReturnType<typeof html>, active: string, enabledIds?: ReadonlySet<string>) {
  return String(unifiedAdminLayout(title, body, active, enabledIds))
    .replaceAll('<span>사이트 보기</span>', '')
    .replaceAll('class="admin-site-link" href="/"', 'class="admin-site-link" aria-label="사이트 보기" href="/"')
    .replaceAll('/assets/site.css?v=20260922-20', ADMIN_CSS_HREF)
    .replaceAll('/assets/site.js?v=20260924-3', ADMIN_JS_HREF);
}

export function adminDrawer(id: string, title: string, body: ReturnType<typeof html>, open = false, kicker = '관리자', queryKey = 'add', board = '') {
  const titleId = `${id}-title`;
  const hiddenAttribute = open ? raw('') : raw(' hidden');
  const boardAttribute = board ? html` data-admin-drawer-board=${board}` : '';
  return html`<aside class="admin-drawer" data-admin-drawer=${id} data-admin-drawer-query=${queryKey}${boardAttribute}${hiddenAttribute}>
    <div class="admin-drawer-backdrop" data-admin-drawer-close></div>
    <section class="admin-drawer-panel" role="dialog" aria-modal="true" aria-labelledby=${titleId}>
      <header class="admin-drawer-head">
        <div><p class="eyebrow">${tAdmin(kicker)}</p><h3 id=${titleId}>${title}</h3></div>
        <button class="admin-drawer-close" type="button" data-admin-drawer-close aria-label="닫기">${adminCloseIcon()}</button>
      </header>
      <div class="admin-drawer-body">${body}</div>
    </section>
  </aside>`;
}

/**
 * "Add item" action shared by list pages: a heading button, an empty-state button and a drawer
 * holding the create form. `href` opens the drawer without JavaScript (`?drawer=add`).
 */
export function adminCreateDrawer(options: { id: string; label: string; href: string; open: boolean; body: ReturnType<typeof html> }) {
  const link = (className: string) => html`<a class=${className} href=${options.href} data-admin-drawer-open=${options.id} aria-haspopup="dialog">${options.label}</a>`;
  return {
    trigger: link('button'),
    emptyAction: link('button small'),
    drawer: adminDrawer(options.id, options.label, options.body, options.open),
  };
}

/** Sticky drawer footer: submit, cancel (closes and resets the drawer form) and the form message. */
export function adminDrawerActions(submitLabel: string) {
  return html`<div class="form-actions"><button class="button" type="submit">${submitLabel}</button><button class="button ghost" type="button" data-admin-drawer-close>${tAdmin('취소')}</button><div class="form-message" data-form-message></div></div>`;
}

/** Adds `drawer=add` to a list URL while keeping its existing query. */
export function adminCreateDrawerHref(path: string) {
  return path + (path.includes('?') ? '&' : '?') + 'drawer=add';
}

export function adminAuthPage(title: string, description: string, form: ReturnType<typeof html>) {
  return html`<!doctype html><html lang="${adminLocale()}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ${siteConfig.adminTitle}</title><link rel="stylesheet" href="${ADMIN_CSS_HREF}"/><script src="${ADMIN_JS_HREF}" defer></script></head><body class="admin-body admin-auth-body"><div class="admin-auth-shell"><main class="admin-auth-main"><div class="admin-auth-form"><div class="admin-auth-brand"><img src=${ADMIN_ICON_DATA_URL} width="32" height="32" alt=""/><span>JoripCMS</span></div><h1>${title}</h1><p class="admin-auth-description">${description}</p>${form}</div></main></div></body></html>`;
}

export function adminLoginPage(configured: boolean, returnTo = '/admin', captchaSettings: Record<string,string> = {}, error = '') {
  return adminAuthPage(tAdmin('관리자 로그인'), tAdmin('등록한 관리자 계정으로 로그인해 주세요.'), html`<form method="post" action="/admin/login" data-admin-login><input type="hidden" name="returnTo" value="${returnTo}"/>${configured ? '' : html`<div class="admin-auth-notice">아직 등록된 관리자가 없습니다.<br/><a href="/admin/setup">첫 관리자 계정 등록하기</a></div>`}<div class="field"><label for="admin-username">아이디</label><input id="admin-username" name="username" autocomplete="username" required ${configured ? undefined : 'disabled'} /></div><div class="field"><label for="admin-password">비밀번호</label><input id="admin-password" name="password" type="password" autocomplete="current-password" required ${configured ? undefined : 'disabled'} /></div>${configured ? accountCaptchaWidget(captchaSettings, 'admin_login', adminLocale()) : ''}<button class="button full-button" type="submit" ${configured ? undefined : 'disabled'}>로그인</button>${error ? html`<span data-admin-login-error=${tAdmin(error)} hidden></span>` : ''}<div class="form-message" data-form-message role="status" aria-live="polite"></div></form><p class="admin-auth-footer"><a href="/">홈페이지로 돌아가기</a></p>`);
}

export function adminSetupPage(requiresToken = false) {
  const tokenField = requiresToken ? html`<div class="field"><label for="setup-token">관리자 등록 키</label><input id="setup-token" name="setupToken" type="password" minlength="32" maxlength="128" autocomplete="off" required /></div>` : '';
  return adminAuthPage(tAdmin('첫 관리자 등록'), tAdmin('사이트를 운영할 첫 관리자 계정을 만들어 주세요. 최고 관리자 권한으로 등록됩니다.'), html`<form data-admin-setup>${tokenField}<div class="field"><label for="setup-username">아이디</label><input id="setup-username" name="username" autocomplete="username" pattern="[a-zA-Z0-9._\\-]{3,40}" placeholder="영문, 숫자 등 3자 이상" aria-describedby="setup-username-help" required /><small id="setup-username-help">영문·숫자와 마침표(.), 밑줄(_), 하이픈(-)을 사용할 수 있습니다.</small></div><div class="field"><label for="setup-display-name">표시 이름</label><input id="setup-display-name" name="displayName" maxlength="80" placeholder="예: 관리자" required /></div><div class="field"><label for="setup-password">비밀번호</label><input id="setup-password" name="password" type="password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" autocomplete="new-password" placeholder="8자 이상 입력" required /></div><div class="field"><label for="setup-password-confirm">비밀번호 확인</label><input id="setup-password-confirm" name="passwordConfirm" type="password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" autocomplete="new-password" placeholder="비밀번호 다시 입력" required /></div><button class="button full-button" type="submit">관리자 계정 만들기</button><div class="form-message" data-form-message role="status" aria-live="polite"></div></form>`);
}

export function adminOnboardingPage(enabledIds: ReadonlySet<string>, displayName: string, canConfigure = true, returnTo = '/admin') {
  const selectable = adminModules.filter((module) => !['dashboard', 'modules', 'settings'].includes(module.id));
  return adminLayout(tAdmin('첫 설정'), html`<div class="admin-page admin-onboarding-page"><div class="admin-page-heading"><div><p class="eyebrow">첫 설정</p><h2>관리자 첫 설정</h2><p class="muted">${displayName || tAdmin('관리자')}님, 운영에 필요한 정보와 기능을 확인해 주세요.</p></div></div><section class="panel editor-panel admin-onboarding-panel"><form class="admin-onboarding-form" data-admin-onboarding><input type="hidden" name="returnTo" value="${returnTo}"/><div class="field admin-onboarding-profile"><label for="onboarding-display-name">관리자 표시 이름</label><input id="onboarding-display-name" name="displayName" value="${displayName}" maxlength="80" required /></div>${canConfigure ? html`<section class="admin-onboarding-features" aria-labelledby="onboarding-features-title"><div class="admin-onboarding-section-heading"><h3 id="onboarding-features-title">사용할 기능</h3><p>운영할 메뉴만 켜두면 관리자 화면을 더 단순하게 사용할 수 있습니다.</p></div><div class="module-check-grid">${selectable.map((module) => adminModuleToggle('modules', enabledIds.has(module.id), tAdmin(module.label), tAdmin(module.description), module.id))}</div><p class="admin-onboarding-note">쇼핑몰은 미디어, 강의는 회원 기능이 함께 필요합니다. 기능을 끄면 관련 화면과 API도 함께 비활성화됩니다.</p></section>` : ''}<div class="form-actions"><button class="button" type="submit">설정 완료</button><div class="form-message" data-form-message role="status"></div></div></form></section></div>`,'/admin/onboarding', enabledIds);
}

export function adminDashboardPage(counts: Record<string, number>, recent: ReturnType<typeof html>, contentCounts: Record<string, number> = {}, enabledIds: ReadonlySet<string> = new Set(siteConfig.modules), boards: Array<Pick<BoardRow,'slug'|'name'|'description'>> = []) {
  const inquiryEnabled = enabledIds.has('forms');
  const contentEnabled = enabledIds.has('posts');
  const shopEnabled = enabledIds.has('shop');
  const openCount = (counts.received ?? 0) + (counts.reviewing ?? 0);
  const inquiryStats = Object.entries({ received:'신규', reviewing:'처리 중', completed:'처리 완료', replied:'답변 완료', closed:'종결', cancelled:'취소' })
    .filter(([key]) => ['received','reviewing'].includes(key) || counts[key]);
  const welcome = shopEnabled
    ? html`<section class="admin-welcome"><div><p class="eyebrow">판매 운영</p><h2>처리할 주문과 환불을 확인하세요.</h2><p>결제, 상품 준비, 배송과 재고 상태를 한눈에 확인할 수 있습니다.</p></div><div class="admin-welcome-actions"><a class="button" href="/admin/shop/orders">주문 관리 <span class="button-count">${counts.shopPending ?? 0}</span></a><a class="button secondary" href="/admin/shop">상품 관리</a></div></section>`
    : inquiryEnabled
      ? html`<section class="admin-welcome"><div><p class="eyebrow">오늘 할 일</p><h2>새 제출 내역을 확인하세요.</h2><p>접수된 내용을 확인하고 답변과 처리 상태를 관리하세요.</p></div><div class="admin-welcome-actions"><a class="button" href="/admin/forms/submissions">제출 내역 보기 <span class="button-count">${openCount}</span></a>${contentEnabled ? html`<a class="button secondary" href="/admin/boards">게시판 관리</a>` : ''}</div></section>`
      : contentEnabled
        ? html`<section class="admin-welcome"><div><h2>콘텐츠 관리</h2><p>게시글과 자료를 정리하고 홈페이지에 게시하세요.</p></div><div class="admin-welcome-actions"><a class="button" href="/admin/boards">게시물 관리</a><a class="button secondary" href="/" target="_blank" rel="noopener">홈페이지 보기</a></div></section>`
        : html`<section class="admin-welcome"><div><h2>사용할 기능을 구성해 주세요.</h2><p>기능 구성에서 필요한 모듈만 켜고 운영할 수 있습니다.</p></div><div class="admin-welcome-actions"><a class="button" href="/admin/modules">기능 구성</a></div></section>`;
  const shopSection = shopEnabled ? html`
    <section class="dashboard-priority" aria-labelledby="shop-dashboard-title">
      <div class="dashboard-section-heading"><div><p class="eyebrow">쇼핑몰</p><h2 id="shop-dashboard-title">판매 운영 현황</h2></div><a class="text-link" href="/admin/shop/orders">주문 전체 보기</a></div>
      <div class="stats dashboard-status-stats">
        <a class="stat stat-link" href="/admin/shop/orders"><span class="stat-label">오늘 주문</span><strong>${counts.shopTodayOrders ?? 0}</strong><small>오늘 생성된 주문</small></a>
        <a class="stat stat-link" href="/admin/shop/orders"><span class="stat-label">오늘 결제</span><strong>${formatAdminWon(counts.shopTodaySales ?? 0)}</strong><small>결제 완료 금액</small></a>
        <a class="stat stat-link" href="/admin/shop/orders?status=paid"><span class="stat-label">상품 준비 필요</span><strong>${counts.shopPreparing ?? 0}</strong><small>결제 완료 주문</small></a>
        <a class="stat stat-link" href="/admin/shop/refunds"><span class="stat-label">환불 요청</span><strong>${counts.shopRefunds ?? 0}</strong><small>처리 대기 환불</small></a>
      </div>
      <div class="stats dashboard-status-stats shop-secondary-stats">
        <a class="stat stat-link" href="/admin/shop/orders?status=pending_payment"><span class="stat-label">결제 대기</span><strong>${counts.shopPending ?? 0}</strong><small>결제 전 주문</small></a>
        <a class="stat stat-link" href="/admin/shop/orders?status=preparing"><span class="stat-label">배송 처리 필요</span><strong>${counts.shopShipping ?? 0}</strong><small>상품 준비 중</small></a>
        <a class="stat stat-link" href="/admin/shop/inventory"><span class="stat-label">재고 부족</span><strong>${counts.shopLowStock ?? 0}</strong><small>판매 가능 5개 이하</small></a>
      </div>
    </section>` : '';
  const inquirySection = inquiryEnabled ? html`
    <section class="dashboard-priority" aria-labelledby="dashboard-priority-title"><div class="dashboard-section-heading"><div><p class="eyebrow">폼 관리</p><h2 id="dashboard-priority-title">처리 상태</h2></div><a class="text-link" href="/admin/forms/submissions">상태별 보기</a></div><div class="stats dashboard-status-stats">${inquiryStats.map(([status, label]) => html`<a class="stat stat-link" href=${`/admin/forms/submissions?status=${status}`}><span class="stat-label">${tAdmin(label)}</span><strong>${counts[status] ?? 0}</strong></a>`)}</div></section>` : '';
  const detailPanels = inquiryEnabled || contentEnabled ? html`
    <div class="admin-dashboard-grid">
      ${inquiryEnabled ? html`<section class="panel dashboard-recent-panel"><div class="panel-heading"><div><p class="eyebrow">최근 변화</p><h2>최근 제출 내역</h2></div><a class="text-link" href="/admin/forms/submissions">모두 보기</a></div>${recent}</section>` : ''}
      ${contentEnabled ? html`<section class="panel dashboard-content-panel"><div class="panel-heading"><div><p class="eyebrow">공개 콘텐츠</p><h2>콘텐츠 현황</h2></div><a class="text-link" href="/admin/boards">콘텐츠 관리</a></div><div class="content-metrics"><a class="content-metric" href="/admin/boards"><span class="content-metric-name">게시글</span><span class="content-metric-total"><small>전체</small><strong>${contentCounts.posts ?? 0}</strong></span><span class="content-metric-published"><small>공개</small><b>${contentCounts.publishedPosts ?? 0}</b></span></a><a class="content-metric" href="/admin/boards"><span class="content-metric-name">오늘 작성</span><span class="content-metric-total"><small>게시글</small><strong>${counts.newPosts ?? 0}</strong></span></a></div></section>` : ''}
    </div>` : '';
  const boardShortcuts = contentEnabled && boards.length ? html`<section class="admin-board-shortcuts" aria-label="게시판 바로가기">${boards.map(board => html`<a href=${`/admin/boards/${encodeURIComponent(board.slug)}`}><span><strong>${board.name}</strong><small>${board.description}</small></span><span aria-hidden="true">↗</span></a>`)}</section>` : '';
  return adminLayout(tAdmin('대시보드'), html`${welcome}${boardShortcuts}${shopSection}${inquirySection}${detailPanels}`, '/admin', enabledIds);
}
type ListOptions = { page?: number; total?: number; pageSize?: number; search?: string; filter?: string; mediaType?: string; mediaUsage?: string; mediaUploadOpen?: boolean; mediaPolicy?: MediaPolicy; commentsBoard?: string; commentsBoards?: Array<{ slug: string; name: string }>; enabledModuleIds?: ReadonlySet<string>; canManagePosts?: boolean; canManageStatus?: boolean; canPublish?: boolean };


export function adminInquirySettingsPage(settings: Record<string, string>) {
  const passwordConfigured = settings.smtp_password_configured === '1';
  const emailEnabled = settings.inquiry_email_enabled === '1';
  return adminLayout(tAdmin('알림 설정'), html`<div class="admin-page-heading"><div><h2>알림 설정</h2><p class="muted">이메일 알림을 켠 폼의 새 제출을 받습니다. 사이트에서 별도로 보내는 알림은 기존 설정을 따릅니다.</p></div></div><section class="panel editor-panel inquiry-settings-panel"><form data-inquiry-email-settings><section class="settings-section"><div class="settings-section-heading"><div><h3>이메일 알림</h3><p class="muted">알림을 켠 뒤 수신 주소와 메일 연결을 설정합니다.</p></div></div>${adminToggle('inquiry_email_enabled', emailEnabled, tAdmin('새 제출 이메일 알림 사용'))}<p class="settings-state-note ${emailEnabled ? 'is-enabled' : ''}" data-inquiry-email-state role="status">${emailEnabled ? tAdmin('새 제출 알림이 켜져 있습니다.') : tAdmin('현재 꺼져 있습니다. 필요한 경우 토글을 켜고 SMTP 세부 설정을 펼쳐 주세요.')}</p><div class="field"><label for="inquiry-notification-email">알림 수신 이메일</label><input id="inquiry-notification-email" name="inquiry_notification_email" type="text" value="${settings.inquiry_notification_email ?? ''}" placeholder="office@example.com" /><small>여러 주소는 쉼표나 줄바꿈으로 구분합니다.</small></div><div class="field"><label for="inquiry-subject-prefix">메일 제목 앞머리</label><input id="inquiry-subject-prefix" name="inquiry_subject_prefix" value="${settings.inquiry_subject_prefix ?? ''}" maxlength="100" placeholder="[새 문의]" /></div></section><details class="settings-section admin-conditional-settings" data-inquiry-smtp-details${emailEnabled ? html` open` : ''}><summary><span><strong>SMTP 연결 세부 설정</strong><small data-inquiry-smtp-summary>${emailEnabled ? tAdmin('알림을 보내는 데 필요한 연결 정보') : tAdmin('이메일 알림을 켜면 설정할 수 있습니다.')}</small></span><span class="settings-summary-action">${emailEnabled ? tAdmin('접기') : tAdmin('펼치기')}</span></summary><div class="settings-section-content"><div class="field"><label for="smtp-host">SMTP 서버</label><input id="smtp-host" name="smtp_host" value="${settings.smtp_host ?? ''}" maxlength="253" placeholder="smtp.example.com" autocomplete="off" /></div><div class="field"><label for="smtp-port">SMTP 포트</label><select id="smtp-port" name="smtp_port"><option value="465"${settings.smtp_port === '465' ? html` selected` : ''}>465 · SSL</option><option value="587"${settings.smtp_port === '587' || !settings.smtp_port ? html` selected` : ''}>587 · STARTTLS</option><option value="2525"${settings.smtp_port === '2525' ? html` selected` : ''}>2525 · STARTTLS</option></select><small>Worker 환경에서는 SMTP 25번 포트를 사용할 수 없습니다.</small></div><div class="field"><label for="smtp-security">보안 방식</label><select id="smtp-security" name="smtp_security"><option value="ssl"${settings.smtp_security === 'ssl' ? html` selected` : ''}>SSL</option><option value="starttls"${settings.smtp_security !== 'ssl' ? html` selected` : ''}>STARTTLS</option></select></div><div class="field"><label for="smtp-username">SMTP 사용자명</label><input id="smtp-username" name="smtp_username" value="${settings.smtp_username ?? ''}" autocomplete="username" /></div><div class="field"><label for="smtp-password">SMTP 비밀번호</label><input id="smtp-password" name="smtp_password" type="password" placeholder="${passwordConfigured ? tAdmin('저장된 비밀번호 유지 · 변경 시 새로 입력') : tAdmin('SMTP 비밀번호')}" autocomplete="new-password" /><small>${passwordConfigured ? tAdmin('비밀번호는 다시 표시하지 않습니다.') : tAdmin('저장 시 암호화됩니다.')}</small></div>${passwordConfigured ? html`<div class="field">${adminToggle('smtp_password_clear', false, tAdmin('저장된 SMTP 비밀번호 삭제'))}</div>` : ''}<div class="field"><label for="smtp-from-email">보내는 이메일</label><input id="smtp-from-email" name="smtp_from_email" type="email" value="${settings.smtp_from_email ?? ''}" placeholder="no-reply@example.com" /></div><div class="field"><label for="smtp-from-name">보내는 이름</label><input id="smtp-from-name" name="smtp_from_name" value="${settings.smtp_from_name ?? ''}" maxlength="100" placeholder="회사 또는 서비스 이름" /></div><p class="notice compact-notice">SMTP 연결 테스트는 메일을 발송하지 않고 서버 연결과 인증만 확인합니다.</p></div></details><div class="form-actions"><button class="button" type="submit">변경사항 저장</button><button class="button ghost" type="button" data-inquiry-smtp-test>SMTP 연결 테스트</button><div class="form-message" data-form-message></div></div></form></section>`,'/admin/inquiries');
}

export function adminInquiryDetailPage(item: InquiryRow, contact: { name: string; phone: string; email: string }, replies: Array<{ id: number; body: string; created_at: number }>, history: Array<{ previous_status: InquiryStatus; next_status: InquiryStatus; actor_id: string; created_at: number }>, cases: { showCases: boolean; canDraft: boolean }) {
  return adminLayout(`문의 ${item.public_code}`, html`
    <div class="admin-breadcrumb"><a href="/admin/forms/submissions">전체 제출 내역</a><span aria-hidden="true">/</span><span>${item.public_code}</span></div>
    <div class="admin-detail-heading inquiry-heading">
      <div><h2>${item.subject}</h2><p class="muted">${tAdmin(categoryLabels[item.category] ?? item.category)} · 받은 시각 ${formatAdminDate(item.created_at)}</p></div>
      <form data-admin-status data-id=${item.id}>
        <label for="inquiry-status">현재 상태</label>
        <div class="field"><select id="inquiry-status" name="status">${Object.entries(statusLabels).map(([value, label]) => html`<option value="${value}"${item.status === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select></div>
        <button class="button" type="submit">상태 저장</button>
        <div class="form-message" data-form-message role="status"></div>
      </form>
    </div>
    <div class="inquiry-detail">
      <div>
        <section class="panel inquiry-content-panel"><div class="panel-heading"><div><h3>문의 내용</h3></div><button class="button ghost small" type="button" data-copy=${item.body}>내용 복사</button></div><div class="message-box">${item.body}</div></section>
        <section class="panel inquiry-reply-panel">
          ${replies.length ? html`<div class="panel-heading"><div><h3>답변 이력</h3></div><span class="panel-count">${replies.length}건</span></div>` : ''}
          ${replies.map(reply => html`<form class="reply reply-editor" data-admin-reply-edit data-id=${item.id} data-reply-id=${reply.id}><div class="reply-meta"><span>답변 ${adminTime(reply.created_at)}</span><span>고객에게 공개됨</span></div><div class="field"><label for=${`reply-${reply.id}`}>답변 내용</label><textarea id=${`reply-${reply.id}`} name="body" maxlength="5000" required>${reply.body}</textarea></div><div class="row-actions"><button class="button ghost small" type="submit">답변 수정</button></div><div class="form-message" data-form-message></div></form>`)}
          <form class="reply-new" data-admin-reply data-id=${item.id}><div class="field"><label for="reply-body">새 답변 작성</label><small>답변 등록 시 ‘답변완료’로 변경됩니다.</small><textarea id="reply-body" name="body" maxlength="5000" required></textarea></div><button class="button" type="submit">답변 등록</button><div class="form-message" data-form-message></div></form>
        </section>
      </div>
      <aside>
        <section class="panel inquiry-process-panel">
          <form data-admin-note data-id=${item.id}><div class="field"><label for="internal-note">내부 메모</label><small>고객에게 공개되지 않습니다.</small><textarea id="internal-note" name="note" maxlength="2000">${item.internal_note}</textarea></div><button class="button ghost small full-button" type="submit">메모 저장</button><div class="form-message" data-form-message></div></form>
        </section>
        <section class="panel inquiry-client-panel"><div class="panel-heading"><div><h3>제출자 정보</h3></div></div><dl class="contact-list"><div><dt>이름</dt><dd>${contact.name}</dd></div><div><dt>연락처</dt><dd><a class="text-link" href=${`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}>${contact.phone}</a></dd></div><div><dt>이메일</dt><dd>${contact.email ? html`<a class="text-link" href=${`mailto:${contact.email}`}>${contact.email}</a>` : tAdmin('입력하지 않음')}</dd></div>
          ${cases.showCases ? html`<div><dt>사례 활용</dt><dd>${item.publish_consent ? tAdmin('공개 동의') : tAdmin('미동의')}</dd></div>` : ''}
        </dl>
        ${cases.canDraft && item.publish_consent ? html`<button class="button secondary small full-button" type="button" data-case-draft data-id=${item.id}>상담사례 초안 만들기</button><div class="form-message" data-form-message></div>` : ''}
        </section>
        ${history.length ? html`<section class="panel"><div class="panel-heading"><div><h3>처리 이력</h3></div><span class="panel-count">${history.length}건</span></div><ol class="status-history">${history.map(entry => html`<li><strong>${tAdmin(statusLabels[entry.previous_status])} → ${tAdmin(statusLabels[entry.next_status])}</strong><span>${adminTime(entry.created_at)} · ${entry.actor_id}</span></li>`)}</ol></section>` : ''}
      </aside>
    </div>
  `,'/admin/inquiries');
}

export function adminCasesPage(items: Array<Record<string, unknown>>, options: ListOptions = {}) {
  const page = options.page ?? 1;
  const total = options.total ?? items.length;
  const pageSize = options.pageSize ?? 20;
  const search = options.search ?? '';
  const filter = options.filter ?? '';
  return adminLayout(tAdmin('상담사례'), html`<div class="admin-page-heading"><div><h2>상담사례</h2><p class="muted">동의와 익명화 검토가 끝난 사례만 홈페이지에 공개합니다.</p></div>${items.length ? html`<a class="button" href="/admin/cases/new">사례 등록</a>` : ''}</div><section class="panel admin-list-panel"><form class="admin-toolbar" method="get"><div class="admin-search"><label class="skip" for="case-admin-search">사례 검색</label><input id="case-admin-search" name="q" value="${search}" maxlength="100" placeholder="제목·요약·슬러그 검색"/><button class="button small" type="submit">검색</button></div><select name="published" aria-label="공개 상태"><option value="">전체 상태</option><option value="1"${filter === '1' ? html` selected` : ''}>공개</option><option value="0"${filter === '0' ? html` selected` : ''}>비공개</option></select><a class="button ghost small" href="/admin/cases">초기화</a></form>${adminCaseTable(items)}${pagination('/admin/cases', { page, total, pageSize, q: search, published: filter })}</section>`,'/admin/cases');
}

function adminCaseTable(items: Array<Record<string, unknown>>) {
  return items.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">사례</th><th>분류</th><th>공개 상태</th><th>정렬</th><th>동작</th></tr></thead><tbody>${items.map(item => html`<tr><td data-label="사례" class="admin-title-cell"><a class="table-title" href=${`/admin/cases/${item.id}`}><span class="code-small">/${String(item.slug)}</span><strong>${String(item.title)}</strong><small>${String(item.summary)}</small></a></td><td data-label="분류">${tAdmin(categoryLabels[String(item.category)] ?? String(item.category))}</td><td data-label="공개 상태"><span class="${`publish-state ${item.published ? 'on' : 'off'}`}">${item.published ? tAdmin('공개') : tAdmin('비공개')}</span></td><td data-label="정렬">${String(item.sort_order ?? 0)}</td><td data-label="동작"><a class="table-action" href=${`/admin/cases/${item.id}`}>편집</a></td></tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>등록된 상담사례가 없습니다.</strong><p>문의 상세에서 동의한 문의를 사례 초안으로 만들거나 새 사례를 등록할 수 있습니다.</p><a class="button small" href="/admin/cases/new">첫 사례 등록</a></div>`;
}

export function adminCaseEditorPage(item?: Record<string, unknown>) {
  const editing = Boolean(item);
  return adminLayout(editing ? tAdmin('상담사례 편집') : tAdmin('상담사례 등록'), html`<div class="admin-breadcrumb"><a href="/admin/cases">상담사례</a><span aria-hidden="true">/</span><span>${editing ? String(item?.title) : tAdmin('새 사례')}</span></div><div class="admin-editor-heading"><div><h2>${editing ? tAdmin('상담사례를 편집합니다.') : tAdmin('새 상담사례를 등록합니다.')}</h2><p class="muted">고객을 식별할 수 있는 정보가 없는지 확인한 뒤 공개하세요.</p></div><a class="button ghost small" href="/admin/cases">목록으로</a></div><section class="panel editor-panel">${caseForm(item)}</section>`,'/admin/cases');
}

export function adminContentPage(type: string, items: Array<Record<string, unknown>>, options: ListOptions = {}, board = 'notice') {
  const selected = (['faq', 'post'] as string[]).includes(type) ? type as AdminContentType : 'faq';
  const selectedBoard = selected === 'post' && board === 'activity' ? 'activity' : 'notice';
  const label = contentLabels[selected];
  const page = options.page ?? 1;
  const total = options.total ?? items.length;
  const pageSize = options.pageSize ?? 20;
  const search = options.search ?? '';
  const filter = options.filter ?? '';
  const listQuery = selected === 'post' ? `type=post&board=${selectedBoard}` : 'type=faq';
  return adminLayout(label, html`<div class="admin-page-heading"><div><h2>${selectedBoard === 'activity' ? tAdmin('대외활동') : label}</h2><p class="muted">${selected === 'faq' ? tAdmin('자주 묻는 질문과 답변을 관리합니다.') : selectedBoard === 'activity' ? tAdmin('강의·출판·칼럼·수상 자료를 게시판의 한 갈래로 관리합니다.') : tAdmin('공지와 일반 게시물의 공개 상태와 예약 시각을 관리합니다.')}</p></div>${items.length ? html`<a class="button" href=${`/admin/content/${selected}/new${selected === 'post' ? `?board=${selectedBoard}` : ''}`}>${selectedBoard === 'activity' ? tAdmin('대외활동') : label} 등록</a>` : ''}</div><nav class="content-tabs admin-content-tabs" aria-label="콘텐츠 종류"><a class="content-tab ${selected === 'faq' ? 'active' : ''}" href="/admin/content?type=faq">FAQ</a><a class="content-tab ${selected === 'post' ? 'active' : ''}" href="/admin/content?type=post&board=notice">게시판</a></nav>${selected === 'post' ? html`<nav class="content-tabs admin-content-subtabs" aria-label="게시판 종류"><a class="content-tab ${selectedBoard === 'notice' ? 'active' : ''}" href="/admin/content?type=post&board=notice">일반 게시판</a><a class="content-tab ${selectedBoard === 'activity' ? 'active' : ''}" href="/admin/content?type=post&board=activity">대외활동</a></nav>` : ''}<section class="panel admin-list-panel"><form class="admin-toolbar" method="get"><input type="hidden" name="type" value="${selected}"/>${selected === 'post' ? html`<input type="hidden" name="board" value="${selectedBoard}"/>` : ''}<div class="admin-search"><label class="skip" for="content-admin-search">콘텐츠 검색</label><input id="content-admin-search" name="q" value="${search}" maxlength="100" placeholder="${selected === 'faq' ? tAdmin('질문·답변 검색') : tAdmin('제목·내용 검색')}"/><button class="button small" type="submit">검색</button></div>${selected === 'post' ? html`<select name="status" aria-label="게시 상태"><option value="">전체 상태</option>${Object.entries(postStatusLabels).map(([value,stateLabel])=>html`<option value="${value}"${filter === value ? html` selected` : ''}>${tAdmin(stateLabel)}</option>`)}</select>` : html`<select name="published" aria-label="공개 상태"><option value="">전체 상태</option><option value="1"${filter === '1' ? html` selected` : ''}>공개</option><option value="0"${filter === '0' ? html` selected` : ''}>비공개</option></select>`}<a class="button ghost small" href=${`/admin/content?${listQuery}`}>초기화</a></form>${adminContentTable(selected, items, selectedBoard)}${pagination('/admin/content', { page, total, pageSize, type: selected, board: selected === 'post' ? selectedBoard : '', q: search, [selected === 'post' ? 'status' : 'published']: filter })}</section>` ,`/admin/content?${listQuery}`);
}

function adminContentTable(type: AdminContentType, items: Array<Record<string, unknown>>, board = 'notice') {
  const activity = type === 'post' && board === 'activity';
  const listHref = type === 'post' ? `/admin/content?type=post&board=${board}` : '/admin/content?type=faq';
  const newHref = type === 'post' ? `/admin/content/post/new?board=${board}` : '/admin/content/faq/new';
  if (!items.length) return html`<div class="empty admin-empty"><strong>등록된 ${activity ? tAdmin('대외활동') : contentLabels[type]}이(가) 없습니다.</strong><p>새 항목을 등록하면 이 목록에서 편집하고 공개할 수 있습니다.</p><a class="button small" href=${newHref}>${activity ? tAdmin('대외활동') : contentLabels[type]} 등록</a></div>`;
  return html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">${type === 'faq' ? tAdmin('질문') : tAdmin('콘텐츠')}</th><th>${activity ? tAdmin('분류') : type === 'post' ? tAdmin('유형') : tAdmin('상태')}</th><th>${type === 'faq' ? tAdmin('정렬') : activity ? tAdmin('행사일') : tAdmin('상태·시각')}</th><th>동작</th></tr></thead><tbody>${items.map(item => html`<tr><td class="admin-title-cell" data-label=${type === 'faq' ? tAdmin('질문') : tAdmin('콘텐츠')}><a class="table-title" href=${type === 'post' ? `/admin/content/post/${item.id}?board=${board}` : `/admin/content/faq/${item.id}`} >${type === 'faq' ? html`<strong>${String(item.question)}</strong><small>${String(item.answer)}</small>` : html`<span class="code-small">${activity ? String(item.event_date ?? '날짜 미입력') : `/${String(item.slug)}`}</span><strong>${String(item.title)}</strong><small>${String(item.excerpt ?? item.body ?? '')}</small>`}</a></td><td data-label=${activity ? tAdmin('분류') : type === 'post' ? tAdmin('유형') : tAdmin('상태')}>${activity ? adminActivityCategoryLabel(item.activity_category) : type === 'post' ? String(postTypeLabels[String(item.type)] ?? item.type) : html`<span class="${`publish-state ${item.published ? 'on' : 'off'}`}">${item.published ? tAdmin('공개') : tAdmin('비공개')}</span>`}</td><td data-label=${type === 'faq' ? tAdmin('정렬') : activity ? tAdmin('행사일') : tAdmin('상태·시각')}>${type === 'faq' ? String(item.sort_order ?? 0) : activity ? String(item.event_date ?? '날짜 미입력') : html`<span class="${`publish-state ${item.status === 'published' ? 'on' : 'off'}`}">${tAdmin(postStatusLabels[String(item.status)] ?? item.status)}</span><small class="code-small">${item.status === 'scheduled' && item.scheduled_at ? adminDateFrom(item.scheduled_at) : adminDateFrom(item.updated_at, item.created_at)}</small>`}</td><td data-label="동작"><a class="table-action" href=${type === 'post' ? `/admin/content/post/${item.id}?board=${board}` : `/admin/content/faq/${item.id}`}>편집</a></td></tr>`)}</tbody></table></div>`;
}

export function adminContentEditorPage(type: string, item?: Record<string, unknown>, _revisions: Array<Record<string, unknown>> = [], board = 'notice', customFields: BoardField[] = [], customValues: Record<string, string> = {}, boardName = '') {
  const selected = (['faq', 'post'] as string[]).includes(type) ? type as AdminContentType : 'faq';
  const selectedBoard = selected === 'post' ? String(item?.board ?? board ?? 'notice') : 'notice';
  const editing = Boolean(item);
  const label = contentLabels[selected];
  const editorEntity = boardName || (selected === 'faq' || selectedBoard === 'faq' ? '자주 묻는 질문' : selectedBoard === 'activity' ? '대외활동' : selectedBoard === 'column' ? '칼럼' : selectedBoard === 'case' ? '상담사례' : '공지사항');
  const listHref = selected === 'post' ? `/admin/posts?board=${encodeURIComponent(selectedBoard)}` : '/admin/boards/faq';
  const editorDescription = selectedBoard === 'case'
    ? tAdmin('사례의 핵심 내용과 익명화 상태를 확인한 뒤 저장하세요.')
    : selected === 'faq'
      ? tAdmin('질문과 답변을 입력한 뒤 공개 상태를 확인하세요.')
      : selectedBoard === 'activity'
        ? tAdmin('활동 내용을 입력한 뒤 공개 상태와 행사 정보를 확인하세요.')
        : selectedBoard === 'column'
          ? tAdmin('칼럼 본문과 요약, 공개 상태를 입력하고 기고일과 원문 URL을 관리하세요.')
        : tAdmin('제목과 본문을 입력한 뒤 게시 상태를 확인하세요.');
  const adminActive = listHref;
  const editorFormId = 'admin-content-form';
  return adminLayout(editing ? editorEntity + ' ' + tAdmin('수정') : editorEntity + ' ' + tAdmin('등록'), html`<div class="admin-breadcrumb"><a href=${listHref}>${editorEntity}</a><span aria-hidden="true">/</span><span>${editing ? String(item?.title ?? item?.question) : tAdmin('새') + ' ' + editorEntity}</span></div><div class="admin-editor-heading"><div><h2>${editing ? editorEntity + ' ' + tAdmin('수정') : tAdmin('새') + ' ' + editorEntity + ' ' + tAdmin('등록')}</h2><p class="muted">${tAdmin(editorDescription)}</p></div><div class="admin-editor-heading-actions"><a class="button ghost" href=${listHref}>목록으로</a>${editing && selected === 'post' ? html`<a class="button ghost" href="/admin/posts/${String(item?.id)}/preview" target="_blank" rel="noopener">미리보기</a>` : ''}${selected === 'post' ? html`<button class="button admin-editor-mobile-save" type="submit" form=${editorFormId}>${editing ? tAdmin('변경사항 저장') : tAdmin('등록하기')}</button>` : ''}</div></div><section class="panel editor-panel">${contentForm(selected, item, selectedBoard, customFields, customValues, editorFormId)}</section>`, adminActive);
}

const boardTypeLabels: Record<string, string> = { post: '일반', faq: 'FAQ', case: '상담사례', activity: '대외활동' };
const boardAccessLabels: Record<string, string> = { disabled: '사용 안 함', admin: '관리자만', members: '회원', public: '회원·비회원' };

export function adminToggle(name: string, checked: boolean, label: string, className = '') {
  return html`<label class="${`admin-toggle ${className}`.trim()}"><input type="checkbox" name="${name}"${checked ? html` checked` : ''} /><span class="admin-toggle-track" aria-hidden="true"><span class="admin-toggle-thumb"></span></span><span class="admin-toggle-label">${tAdmin(label)}</span></label>`;
}

export function adminModuleToggle(name: string, checked: boolean, label: string, description: string, value: string) {
  return html`<label class="admin-toggle admin-module-toggle"><span class="admin-toggle-label"><strong>${tAdmin(label)}</strong><small>${tAdmin(description)}</small></span><input type="checkbox" name="${name}" value="${value}"${checked ? html` checked` : ''} /><span class="admin-toggle-track" aria-hidden="true"><span class="admin-toggle-thumb"></span></span></label>`;
}

function boardCheck(name: string, checked: boolean) {
  const label = name === 'show_public' ? '공개 API에 표시' : name === 'categories_enabled' ? '카테고리 사용' : name === 'comments_enabled' ? '댓글 사용' : name === 'attachments_enabled' ? '첨부파일 사용' : name === 'private_enabled' ? '비밀글 사용' : name === 'member_only' ? '회원 전용' : name === 'paid_access_enabled' ? '상품 구매 회원만 접근' : name === 'search_enabled' ? '검색 사용' : name === 'captcha_enabled' ? '비회원 CAPTCHA 사용' : name === 'admin_menu_posts_enabled' ? '관리자 메뉴에 게시글 표시' : name === 'enabled' ? '게시판 사용' : name === 'required' ? '필수 입력' : '사용';
  return adminToggle(name, checked, label);
}

export function adminBoardsPage(boards: BoardRow[], drawerOpen = false, settingsBoard?: BoardRow, settingsFields: BoardField[] = [], settingsTab = 'basic', options: { search?: string; status?: string } = {}, settingsFieldsByBoard: Readonly<Record<string, BoardField[]>> = {}, canManageBoards = true) {
  const createDrawer = adminDrawer('board-create', tAdmin('게시판 추가'), html`<form class="admin-board-create-form" data-admin-board-form data-id="">
    <p class="drawer-form-note">게시판을 만든 뒤 상세 설정에서 권한과 기능을 조정할 수 있습니다.</p>
    <div class="field-grid">
      <div class="field"><label for="board-drawer-name">게시판 이름</label><input id="board-drawer-name" name="name" maxlength="100" required /></div>
      <div class="field"><label for="board-drawer-slug">게시판 ID / slug</label><input id="board-drawer-slug" name="slug" pattern="[a-z0-9\\-]+" maxlength="64" required /><small>영문 소문자, 숫자, 하이픈만 사용합니다.</small></div>
      <div class="field full"><label for="board-drawer-description">게시판 설명</label><textarea id="board-drawer-description" name="description" maxlength="500"></textarea></div>
    </div>
    <input type="hidden" name="enabled" value="true" />
    <div class="form-actions"><button class="button" type="submit">게시판 만들기</button><button class="button ghost" type="button" data-admin-drawer-close>취소</button><div class="form-message" data-form-message></div></div>
  </form>`, drawerOpen, '게시판');
  const settingsDrawers = canManageBoards ? boards.map((board) => boardSettingsDrawer(
    board,
    settingsFieldsByBoard[board.slug] ?? (settingsBoard?.slug === board.slug ? settingsFields : []),
    settingsBoard?.slug === board.slug ? settingsTab : 'basic',
    settingsBoard?.slug === board.slug,
  )) : [];
  const search = (options.search ?? '').trim();
  const status = options.status === 'enabled' || options.status === 'disabled' ? options.status : '';
  const normalizedSearch = search.toLocaleLowerCase();
  const filteredBoards = boards.filter((board) => {
    const matchesSearch = !normalizedSearch || [board.name, board.slug, board.description].some((value) => String(value ?? '').toLocaleLowerCase().includes(normalizedSearch));
    const matchesStatus = !status || (status === 'enabled' ? Boolean(board.enabled) : !board.enabled);
    return matchesSearch && matchesStatus;
  });
  const hasFilters = Boolean(search || status);
  return adminLayout(tAdmin('게시판 관리'), html`
    ${adminListHeading(tAdmin('게시판 관리'), tAdmin('게시판을 만들고 글쓰기 권한과 입력 항목을 설정합니다.'), filteredBoards.length, canManageBoards ? html`<button class="button" type="button" data-admin-drawer-open="board-create" aria-haspopup="dialog">게시판 추가</button>` : html``)}
    <section class="panel admin-list-panel">${adminListFilters('/admin/boards', adminSearchField('board-search', search, tAdmin('게시판 이름·ID·설명 검색'), tAdmin('게시판 검색')), html`<select name="status" aria-label="게시판 상태"><option value=""${!status ? html` selected` : ''}>전체 상태</option><option value="enabled"${status === 'enabled' ? html` selected` : ''}>사용 중</option><option value="disabled"${status === 'disabled' ? html` selected` : ''}>중지</option></select>`, hasFilters ? '/admin/boards' : '')}<div class="admin-table-wrap"><table class="admin-table admin-board-table"><thead><tr><th class="admin-title-cell">게시판</th><th>게시물</th><th>상태</th>${canManageBoards ? html`<th><span class="skip">관리</span></th>` : ""}</tr></thead><tbody>${filteredBoards.map(board => html`<tr><td data-label="게시판" class="admin-title-cell"><a class="table-title" href="${`/admin/posts?board=${encodeURIComponent(board.slug)}`}"><span class="board-title-line"><strong>${board.name}</strong><code class="board-slug">${board.slug}</code></span><small class="board-description">${board.description}</small></a></td><td data-label="게시물"><a class="board-post-count" href="${`/admin/posts?board=${encodeURIComponent(board.slug)}`}"><strong>${Number(board.post_count ?? 0)}</strong><span>개 게시물 보기</span></a></td><td data-label="상태">${adminListStatus(board.enabled?'1':'0',board.name,{'1':'사용 중','0':'중지'},canManageBoards ? '/api/admin/boards/'+encodeURIComponent(board.slug)+'/status' : '',{tone:board.enabled?'on':'off',confirm:{'0':'게시판을 중지할까요?'}})}</td>${canManageBoards ? html`<td data-label="관리"><a class="button ghost small board-settings-link" href=${`/admin/boards?drawer=settings&board=${encodeURIComponent(board.slug)}&tab=basic`} data-admin-drawer-open=${canManageBoards ? `board-settings-${board.slug}` : undefined} data-drawer-query=${canManageBoards ? 'settings' : undefined} data-drawer-board=${canManageBoards ? board.slug : undefined} data-drawer-tab=${canManageBoards ? 'basic' : undefined} aria-haspopup=${canManageBoards ? 'dialog' : undefined}>설정</a></td>` : ""}</tr>`)}</tbody></table></div>${!filteredBoards.length ? html`<div class="empty admin-empty"><strong>${hasFilters ? tAdmin('조건에 맞는 게시판이 없습니다.') : tAdmin('등록된 게시판이 없습니다.')}</strong><p>${hasFilters ? tAdmin('검색어나 상태 필터를 바꾸거나 초기화해 보세요.') : tAdmin('새 게시판을 만들면 게시물과 설정을 함께 관리할 수 있습니다.')}</p>${hasFilters ? html`<a class="button ghost small" href="/admin/boards">필터 초기화</a>` : ''}</div>` : ''}</section>${createDrawer}${settingsDrawers}`,'/admin/boards');
}

export function adminBoardPostsPage(board: BoardRow | null, boards: Array<{ slug: string; name: string }>, items: Array<Record<string, unknown>>, options: ListOptions = {}) {
  const page = options.page ?? 1;
  const total = options.total ?? items.length;
  const pageSize = options.pageSize ?? board?.posts_per_page ?? 20;
  const search = options.search ?? '';
  const filter = options.filter ?? '';
  const boardNames = new Map(boards.map(({ slug, name }) => [slug, name]));
  const activity = board?.slug === 'activity';
  const hasCategory = activity || (Boolean(board?.categories_enabled) && items.some((item) => String(item.category ?? '').trim() !== ''));
  const canManagePosts = options.canManagePosts ?? false;
  const canReorder = Boolean(board && canManagePosts && !activity && total > 1);
  const boardPath = board ? '/admin/boards/' + encodeURIComponent(board.slug) : '';
  const listPath = '/admin/posts';
  const boardFilter = board?.slug ?? '';
  const canBulkEdit = Boolean(board && canManagePosts);
  const newPostHref = (slug: string) => '/admin/boards/' + encodeURIComponent(slug) + '/new';
  const writeAction = !canManagePosts ? ''
    : board ? html`<a class="button" href=${boardPath + '/new'}>글 작성</a>`
    : boards.length === 1 ? html`<a class="button" href=${newPostHref(boards[0].slug)}>글 작성</a>`
    : boards.length > 1 ? html`<details class="admin-action-menu"><summary class="button">글 작성</summary><div class="admin-menu-list" role="menu">${boards.map(({ slug, name }) => html`<a role="menuitem" href=${newPostHref(slug)}>${name}</a>`)}</div></details>`
    : html`<a class="button" href="/admin/boards">게시판 만들기</a>`;
  const actions = html`
    ${board && canManagePosts && canReorder ? html`<a class="button ghost" href=${boardPath + '/order'}>순서 편집</a>` : ''}
    ${writeAction}`;
  return adminLayout(tAdmin('게시글 관리'), html`
    ${adminListHeading(tAdmin('게시글 관리'), tAdmin('게시판과 게시 상태로 글을 찾습니다.'), total, actions)}
    <section class="panel admin-list-panel" data-admin-list>
      ${adminListFilters(listPath, adminSearchField('board-post-search', search, tAdmin('제목·내용·슬러그 검색'), tAdmin('게시물 검색')), html`<select name="board" aria-label="게시판"><option value="">전체 게시판</option>${boards.map(({ slug, name }) => html`<option value=${slug}${slug === boardFilter ? html` selected` : ''}>${name}</option>`)}</select><select name="status" aria-label="게시 상태"><option value=""${!filter ? html` selected` : ''}>전체 상태</option><option value="draft"${filter === 'draft' ? html` selected` : ''}>임시저장</option><option value="scheduled"${filter === 'scheduled' ? html` selected` : ''}>예약</option><option value="published"${filter === 'published' ? html` selected` : ''}>공개</option><option value="archived"${filter === 'archived' ? html` selected` : ''}>보관</option></select>`, search || filter || boardFilter ? listPath : '')}
      ${board && canBulkEdit ? html`<form class="admin-bulk-bar" data-admin-bulk data-endpoint=${'/api/admin/boards/' + board.slug + '/posts/bulk'} hidden><span class="admin-bulk-summary" role="status" aria-live="polite"><strong data-admin-selected-count>0</strong>개 게시물 선택됨</span><select name="action" aria-label="선택한 게시물 작업"><option value="">선택 작업</option><option value="published">공개</option><option value="draft">비공개</option><option value="archived">보관</option><option value="delete">삭제</option></select><button class="button ghost small" type="submit">일괄 적용</button></form>` : ''}
      ${items.length ? html`<div class="admin-table-wrap"><table class="admin-table admin-board-posts-table"><thead><tr>${canBulkEdit ? html`<th data-label="선택"><input class="admin-row-check" type="checkbox" data-admin-select-all aria-label="전체 선택"/></th>` : ''}<th class="admin-title-cell">게시물</th>${!board ? html`<th data-label="게시판" class="admin-title-cell">게시판</th>` : ''}${hasCategory ? html`<th data-label="분류">분류</th>` : ''}<th data-label="상태">상태</th><th data-label="수정일">수정일</th>${canManagePosts ? html`<th data-label="동작">동작</th>` : ''}</tr></thead><tbody>${items.map(item => {
        const id = String(item.id);
        const title = String(item.title);
        const itemBoard = String(item.board);
        const itemPath = '/admin/boards/' + encodeURIComponent(itemBoard) + '/' + id;
        const status = String(item.status);
        const pendingApproval = item.approval_status === 'pending';
        const statusOptions = { draft: '임시저장', published: '공개', archived: '보관', scheduled: '예약' };
        const statusLabel = statusOptions[status as keyof typeof statusOptions] ?? status;
        const statusControl = adminListStatus(status, title, statusOptions, canManagePosts ? '/api/admin/boards/' + encodeURIComponent(itemBoard) + '/posts/bulk' : '', {
          method: 'POST', ids: [id], locked: options.canPublish === false ? ['scheduled', 'published'] : ['scheduled'],
          currentLabel: pendingApproval ? (canManagePosts ? tAdmin(statusLabel) + ' · ' + tAdmin('승인 대기') : tAdmin('승인 대기')) : statusLabel,
          tone: status === 'published' ? 'on' : pendingApproval ? 'pending' : 'off',
        });
        return html`<tr data-post-row=${id}>${canBulkEdit ? html`<td data-label="선택"><input class="admin-row-check" type="checkbox" value=${id} data-admin-row-select aria-label=${title + tAdmin(' 선택')} /></td>` : ''}<td data-label="게시물" class="admin-title-cell"><a class="table-title" href=${canManagePosts ? itemPath : undefined}><strong>${title}</strong><small class="post-slug">/${String(item.slug)}</small>${String(item.excerpt ?? '').trim() ? html`<small class="post-excerpt">${String(item.excerpt)}</small>` : ''}</a></td>${!board ? html`<td data-label="게시판" class="admin-title-cell"><a href="${listPath + '?board=' + encodeURIComponent(itemBoard)}">${boardNames.get(itemBoard) ?? itemBoard}</a></td>` : ''}${hasCategory ? html`<td data-label="분류">${activity ? adminActivityCategoryLabel(item.activity_category ?? item.category) : String(item.category ?? '')}</td>` : ''}<td data-label="상태">${statusControl}</td><td data-label="수정일">${adminDateFrom(item.updated_at, item.created_at)}</td>${canManagePosts ? html`<td data-label="동작"><div class="table-row-actions"><button class="table-action" type="button" data-board-post-copy data-board=${itemBoard} data-id=${id} aria-label="${title + tAdmin(' 게시글 복사')}">복사</button><button class="table-action danger" type="button" data-board-post-delete data-board=${itemBoard} data-id=${id} aria-label="${title + tAdmin(' 게시글 삭제')}">삭제</button></div></td>` : ''}</tr>`;
      })}</tbody></table></div>` : (search || filter) && boards.length ? html`<div class="empty admin-empty"><strong>${tAdmin(activity ? '조건에 맞는 대외활동이 없습니다.' : '조건에 맞는 게시물이 없습니다.')}</strong><p>${tAdmin('검색어나 상태 필터를 바꾸거나 초기화해 보세요.')}</p><a class="button ghost small" href=${listPath}>필터 초기화</a></div>` : html`<div class="empty admin-empty"><strong>${activity ? tAdmin('등록된 대외활동이 없습니다.') : tAdmin('등록된 게시물이 없습니다.')}</strong><p>${activity ? tAdmin('대외활동 자료를 등록하면 이 목록에서 관리할 수 있습니다.') : (boards.length ? tAdmin('첫 게시물을 작성하면 이 목록에서 관리할 수 있습니다.') : tAdmin('게시판을 먼저 만들면 글을 작성할 수 있습니다.'))}</p>${!boards.length && canManagePosts ? html`<a class="button" href="/admin/boards">게시판 만들기</a>` : ''}</div>`}
      ${pagination(listPath, { page, total, pageSize, board: boardFilter, q: search, status: filter })}
    </section>`, listPath);
}
function orderControls(label: string, index: number, count: number) {
  return html`
    <button class="board-order-handle" type="button" draggable="true" data-board-order-handle
      aria-label="${label + tAdmin(' 순서 이동')}" aria-describedby="board-order-keyboard">
      <svg width="16" height="20" viewBox="0 0 16 20" aria-hidden="true" fill="currentColor">
        <circle cx="5" cy="4" r="1.6"/><circle cx="11" cy="4" r="1.6"/>
        <circle cx="5" cy="10" r="1.6"/><circle cx="11" cy="10" r="1.6"/>
        <circle cx="5" cy="16" r="1.6"/><circle cx="11" cy="16" r="1.6"/>
      </svg>
    </button>
    <span class="board-order-position" data-board-order-position>${index + 1}</span>
    <strong>${label}</strong>
    <div class="board-order-actions">
      <button class="board-order-arrow" type="button" data-board-order-move="up"${index === 0 ? html` disabled` : ''} aria-label="${label + tAdmin(' 위로 이동')}"><span aria-hidden="true"></span></button>
      <button class="board-order-arrow" type="button" data-board-order-move="down"${index === count - 1 ? html` disabled` : ''} aria-label="${label + tAdmin(' 아래로 이동')}"><span aria-hidden="true"></span></button>
    </div>`;
}

export function adminBoardOrderPage(board: BoardRow, posts: Array<{ id: number; title: string }>) {
  const path = '/admin/boards/' + encodeURIComponent(board.slug);
  const listPath = '/admin/posts?board=' + encodeURIComponent(board.slug);
  return adminLayout(tAdmin('순서 편집'), html`<div class="admin-page board-order-page">
    <div class="admin-breadcrumb"><a href="/admin/posts">게시글 관리</a><span>/</span><a href="${listPath}">${board.name}</a></div>
    <div class="admin-page-heading"><div><h2>게시글 순서 편집</h2><p class="muted">끌거나 화살표로 순서를 바꾼 뒤 저장하세요.</p></div></div>
    <form data-board-order-form data-endpoint=${'/api' + path + '/posts/reorder'} data-return="${listPath}">
      <div class="board-order-grid">
        <div class="board-order-columns" aria-hidden="true"><span></span><span>순서</span><span>게시글 제목</span><span>이동</span></div>
        <ol class="board-order-list" data-board-order-list aria-label="게시글 순서">
          ${posts.map((post, index) => html`<li class="board-order-row" data-board-order-id=${post.id}>
            ${orderControls(post.title, index, posts.length)}
          </li>`)}
        </ol>
      </div>
      ${posts.length < 2 ? html`<p class="muted">게시물이 두 개 이상일 때 순서를 바꿀 수 있습니다.</p>` : ''}
      <p class="skip" id="board-order-keyboard">손잡이를 선택한 뒤 위아래 화살표 키로 이동할 수 있습니다.</p>
      <span class="skip" role="status" data-board-order-announcement></span>
      <div class="board-order-footer">
        <span class="muted" data-admin-dirty-state hidden>저장되지 않은 변경사항</span>
        <div class="board-order-footer-actions">
          <button class="button ghost" type="button" data-board-order-cancel>취소</button>
          <button class="button" type="submit" disabled>순서 저장</button>
        </div>
      </div>
    </form>
  </div>`, path + '/order');
}

export function adminCommentsPage(items: Array<Record<string, unknown>>, options: ListOptions = {}) {
  const page = options.page ?? 1;
  const total = options.total ?? items.length;
  const pageSize = options.pageSize ?? 30;
  const filter = options.filter ?? '';
  const search = options.search ?? '';
  const board = options.commentsBoard ?? '';
  const boards = options.commentsBoards ?? [];
  return adminLayout(tAdmin('댓글 목록'), html`<div class="admin-breadcrumb"><a href="/admin/boards">게시판</a><span>/</span><span>댓글 목록</span></div>${adminListHeading(tAdmin('댓글 목록'), tAdmin('게시판 댓글을 승인·거절·스팸 처리합니다.'), total)}<section class="panel admin-list-panel" data-admin-list>${adminListFilters('/admin/comments', adminSearchField('comment-search', search, tAdmin('댓글 내용·작성자·게시글 검색'), tAdmin('댓글 검색')), html`<select name="status" aria-label="댓글 상태"><option value="">전체 상태</option>${[['pending','승인 대기'],['approved','승인'],['rejected','거절'],['spam','스팸']].map(([value,label]) => html`<option value="${value}"${filter === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select><select name="board" aria-label="게시판"><option value="">전체 게시판</option>${boards.map(item => html`<option value="${item.slug}"${board === item.slug ? html` selected` : ''}>${item.name}</option>`)}</select>`, search || filter || board ? '/admin/comments' : '')}<form class="admin-bulk-bar" data-admin-bulk data-endpoint="/api/admin/comments/bulk" hidden><span class="admin-bulk-summary" role="status" aria-live="polite"><strong data-admin-selected-count>0</strong>개 댓글 선택됨</span><select name="action" aria-label="댓글 일괄 작업"><option value="">선택 작업</option><option value="approved">승인</option><option value="rejected">거절</option><option value="spam">스팸</option><option value="delete">삭제</option></select><button class="button ghost small" type="submit">적용</button></form>${items.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th><input class="admin-row-check" type="checkbox" data-admin-select-all aria-label="전체 선택"/></th><th class="admin-title-cell">댓글</th><th class="admin-title-cell">게시판·게시글</th><th>상태</th><th>작성일</th></tr></thead><tbody>${items.map(item => html`<tr><td data-label="선택"><input class="admin-row-check" type="checkbox" value="${String(item.id)}" data-admin-row-select aria-label="댓글 선택"/></td><td data-label="댓글" class="admin-title-cell"><div class="table-title"><strong>${String(item.guest_name || item.user_name || '회원')}</strong><small>${String(item.body)}</small></div></td><td data-label="게시판·게시글" class="admin-title-cell"><a class="table-action" href=${`/admin/boards/${item.board}/${item.post_id}`}>${String(item.board_name || item.board)}</a><small>${String(item.post_title)}</small></td><td data-label="상태">${adminListStatus(String(item.status), String(item.guest_name || item.user_name || item.post_title), { pending: '승인 대기', approved: '승인', rejected: '거절', spam: '스팸' }, options.canManageStatus ? '/api/admin/comments/bulk' : '', { method: 'POST', ids: [String(item.id)], locked: options.canPublish ? ['pending'] : ['pending', 'approved'], tone: item.status === 'approved' ? 'on' : item.status === 'pending' ? 'pending' : 'off' })}</td><td data-label="작성일">${formatAdminDate(item.created_at)}</td></tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>${search || filter || board ? tAdmin('조건에 맞는 댓글이 없습니다.') : tAdmin('댓글이 없습니다.')}</strong><p>${search || filter || board ? tAdmin('검색어나 필터를 바꾸거나 초기화해 다시 확인해 주세요.') : tAdmin('새 댓글이 등록되면 이곳에서 확인할 수 있습니다.')}</p>${search || filter || board ? html`<a class="button ghost small" href="/admin/comments">필터 초기화</a>` : ''}</div>`}${pagination('/admin/comments', { page, total, pageSize, q: search, status: filter, board })}</section>`,'/admin/comments');
}

function legacyAdminBoardEditorPage(board?: BoardRow, settings = false) {
  const editing = Boolean(board);
  const item = board ?? {} as BoardRow;
  return adminLayout(editing ? (board?.name || "") + " " + tAdmin("설정") : tAdmin('게시판 추가'), html`<div class="admin-breadcrumb"><a href="/admin/boards">게시판</a><span>/</span><span>${editing ? board?.name : tAdmin('새 게시판')}</span></div><div class="admin-editor-heading"><div><h2>${editing ? (settings ? (board?.name || "") + " " + tAdmin("설정") : tAdmin('게시판 설정')) : tAdmin('새 게시판 추가')}</h2><p class="muted">게시판의 기본 정보와 공개·작성 정책을 설정합니다.</p></div><a class="button ghost small" href=${editing ? `/admin/boards/${board?.slug}` : '/admin/boards'}>목록으로</a></div><section class="panel editor-panel"><form data-admin-board-form data-id=${editing ? board?.slug : ''}><div class="field-grid"><div class="field"><label for="board-name">게시판 이름</label><input id="board-name" name="name" value="${String(item.name ?? '')}" maxlength="100" required/></div><div class="field"><label for="board-slug">게시판 ID / slug</label><input id="board-slug" name="slug" value="${String(item.slug ?? '')}" pattern="[a-z0-9\\-]+" maxlength="64" ${editing ? 'readonly' : ''} required/><small>영문 소문자, 숫자, 하이픈만 사용합니다.</small></div><div class="field"><label for="board-write-access">글 작성 권한</label><select id="board-write-access" name="write_access">${Object.entries(boardAccessLabels).map(([value,label]) => html`<option value="${value}"${item.write_access === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select></div><div class="field full"><label for="board-description">설명</label><textarea id="board-description" name="description" maxlength="500">${String(item.description ?? '')}</textarea></div><div class="field"><label for="board-comment-access">댓글 작성 권한</label><select id="board-comment-access" name="comment_access"><option value="disabled"${item.comment_access === 'disabled' ? html` selected` : ''}>사용 안 함</option><option value="members"${item.comment_access === 'members' ? html` selected` : ''}>회원</option><option value="public"${item.comment_access === 'public' ? html` selected` : ''}>회원·비회원</option></select></div><div class="field"><label for="board-approval-policy">승인 정책</label><select id="board-approval-policy" name="approval_policy"><option value="none"${item.approval_policy === 'none' ? html` selected` : ''}>자동 승인</option><option value="guest"${item.approval_policy === 'guest' ? html` selected` : ''}>비회원만 승인</option><option value="all"${item.approval_policy === 'all' ? html` selected` : ''}>모두 승인 대기</option></select></div><div class="field"><label for="board-page-size">페이지당 게시물</label><input id="board-page-size" name="posts_per_page" type="number" min="1" max="100" value="${String(item.posts_per_page ?? 20)}" required/></div><div class="field"><label for="board-sort">기본 정렬</label><select id="board-sort" name="default_sort"><option value="updated_desc"${item.default_sort === 'updated_desc' ? html` selected` : ''}>최근 수정순</option><option value="created_desc"${item.default_sort === 'created_desc' ? html` selected` : ''}>최신 작성순</option><option value="display_asc"${item.default_sort === 'display_asc' ? html` selected` : ''}>정렬 순서순</option><option value="event_desc"${item.default_sort === 'event_desc' ? html` selected` : ''}>행사일 최신순</option></select></div><div class="field"><label for="board-editor">에디터</label><select id="board-editor" name="editor_type"><option value="plain"${item.editor_type !== 'rich' ? html` selected` : ''}>기본 입력</option><option value="rich"${item.editor_type === 'rich' ? html` selected` : ''}>서식 입력</option></select></div>${boardAttachmentField('board-max-file', item.max_attachment_bytes)}<div class="field full"><label>사용 기능</label><div class="checkbox-grid">${boardCheck('categories_enabled', Boolean(item.categories_enabled ?? 1))}${boardCheck('comments_enabled', Boolean(item.comments_enabled))}${boardCheck('attachments_enabled', Boolean(item.attachments_enabled ?? 1))}${boardCheck('private_enabled', Boolean(item.private_enabled))}${boardCheck('member_only', Boolean(item.member_only))}${boardCheck('search_enabled', Boolean(item.search_enabled ?? 1))}${boardCheck('captcha_enabled', Boolean(item.captcha_enabled ?? 1))}</div></div><div class="field"><label for="board-seo-title">SEO 제목</label><input id="board-seo-title" name="seo_title" value="${String(item.seo_title ?? '')}" maxlength="100"/></div><div class="field"><label for="board-date-format">날짜 형식</label><input id="board-date-format" name="date_format" value="${String(item.date_format ?? 'YYYY.MM.DD')}" maxlength="30"/></div><div class="field full"><label for="board-seo-description">SEO 설명</label><textarea id="board-seo-description" name="seo_description" maxlength="200">${String(item.seo_description ?? '')}</textarea></div></div>${boardCheck('enabled', item.enabled === undefined || Boolean(item.enabled))}<div class="form-actions"><button class="button" type="submit">${editing ? tAdmin('변경사항 저장') : tAdmin('게시판 만들기')}</button><div class="form-message" data-form-message></div></div></form></section>`,'/admin/boards');
}

const boardSettingsTabs = [
  ['basic', '기본 설정'],
  ['permissions', '권한 설정'],
  ['access', '상품·유료 접근'],
  ['features', '기능 설정'],
  ['display', '표시·정렬'],
  ['fields', '입력 필드'],
  ['seo', 'SEO 설정'],
] as const;

const customFieldTypeLabels: Record<string, string> = {
  text: '한 줄 문자',
  textarea: '긴 글',
  number: '숫자',
  date: '날짜',
  select: '단일 선택',
  url: '웹 주소',
  video: '영상 주소 (YouTube·Vimeo)',
};

function boardAttachmentField(id: string, bytes: number | null | undefined) {
  const value = attachmentBytesToMb(bytes ?? DEFAULT_ATTACHMENT_BYTES);
  return html`<div class="field"><label for=${id}>첨부파일 최대 용량 (MB)</label><input id=${id} name="max_attachment_mb" type="number" min="0" max=${String(MAX_ATTACHMENT_MB)} step="0.1" inputmode="decimal" value=${String(value)} required/><small>최대 50MB. 0이면 첨부파일을 사용하지 않습니다.</small></div>`;
}

function boardSettingsTabNav(slug: string, tab: string, drawer = false) {
  return html`<nav class="board-settings-tabs" aria-label="게시판 설정" role="tablist">${boardSettingsTabs.map(([value, label]) => {
    const href = drawer
      ? `?drawer=settings&board=${encodeURIComponent(slug)}&tab=${value}`
      : `/admin/boards/${encodeURIComponent(slug)}/settings?tab=${value}`;
    return html`<a class="${`board-settings-tab ${tab === value ? 'is-active' : ''}`}" data-board-settings-tab="true" data-tab=${value} href=${href} role="tab" aria-selected=${tab === value ? 'true' : 'false'}>${tAdmin(label)}</a>`;
  })}</nav>`;
}

function boardProductAccessPanel(
  board: BoardRow,
  products?: Array<{ id: string; name: string; status: string; price: number }>,
  mappings: Array<{ product_id: string; product_name: string; product_status: string; duration_days: number | null; enabled: number }> = [],
) {
  if (!products) return html`<div class="notice compact-notice">상품 연결은 게시판 설정 전체 화면에서 관리할 수 있습니다. <a href=${`/admin/boards/${encodeURIComponent(board.slug)}/settings?tab=access`}>전체 화면 열기</a></div>`;
  const available = products.filter((product) => !mappings.some((mapping) => mapping.product_id === product.id && mapping.enabled));
  return html`<div class="board-access-panel">
    <div class="board-settings-section-head"><div><h3>상품 구매로 게시판 이용권 발급</h3><p class="muted">상품을 결제한 회원 계정에 이 게시판의 이용권을 발급합니다. 결제 검증 후 적용되며, 전액 환불 시 회수합니다.</p></div></div>
    <p class="notice compact-notice">${board.paid_access_enabled ? tAdmin('유료 접근이 켜져 있습니다. 활성 상품 연결을 해제해도 이미 발급된 이용권은 만료 또는 전액 환불 전까지 유지됩니다.') : tAdmin('상품을 연결하면 유료 접근이 자동으로 켜집니다.')} 이용권 상품은 로그인한 회원이 옵션 없이 한 개씩 구매해야 합니다.</p>
    ${mappings.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">상품</th><th>상태</th><th>이용 기간</th></tr></thead><tbody>${mappings.map((mapping) => html`<tr>
      <td data-label="상품" class="admin-title-cell"><div class="table-title"><strong>${mapping.product_name}</strong><small>${mapping.product_status === 'active' ? tAdmin('판매 중') : mapping.product_status === 'draft' ? tAdmin('준비 중') : tAdmin('판매 중지')}</small></div></td>
      <td data-label="상태">${adminListStatus(mapping.enabled?'1':'0',mapping.product_name,{'1':'연결 중','0':'연결 해제'},
        '/api/admin/boards/'+encodeURIComponent(board.slug)+'/access-products/'+encodeURIComponent(mapping.product_id)+'/status',
        {tone:mapping.enabled?'on':'off',locked:mapping.product_status==='archived'?['1']:[],confirm:{'1':'상품을 연결하고 유료 접근을 켤까요?'}})}</td>
      <td data-label="이용 기간">${mapping.enabled && mapping.product_status!=='archived' ? html`<form class="table-row-actions" method="post" action=${`/admin/boards/${encodeURIComponent(board.slug)}/access-products`}><input type="hidden" name="product_id" value=${mapping.product_id} /><input aria-label="${mapping.product_name} 이용 기간(일)" name="duration_days" type="number" min="1" max="3650" value=${mapping.duration_days ?? ''} placeholder="무제한"/><button class="button ghost small" type="submit">기간 저장</button></form>` : mapping.duration_days ?? tAdmin('무제한')}</td>
    </tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>연결한 상품이 없습니다.</strong><p>상품을 연결하면 결제 완료 후 이용권을 자동으로 발급합니다.</p></div>`}
    <form class="panel editor-panel" method="post" action=${`/admin/boards/${encodeURIComponent(board.slug)}/access-products`}>
      <h4>상품 연결 추가</h4>
      <div class="field-grid board-settings-grid"><div class="field"><label for=${`board-access-product-${board.slug}`}>상품</label><select id=${`board-access-product-${board.slug}`} name="product_id" required><option value="">상품 선택</option>${available.map((product) => html`<option value=${product.id}>${product.name} · ${product.price.toLocaleString('ko-KR')}원</option>`)}</select></div>
        <div class="field"><label for=${`board-access-duration-${board.slug}`}>이용 기간(일)</label><input id=${`board-access-duration-${board.slug}`} name="duration_days" type="number" min="1" max="3650" placeholder="비워두면 무제한"/><small>구매 시점부터 1~3,650일. 비우면 기간 제한이 없습니다.</small></div></div>
      <div class="form-actions"><button class="button" type="submit" ${available.length ? '' : 'disabled'}>상품 연결</button>${available.length ? '' : html`<span class="muted">연결할 수 있는 상품이 없습니다. 상품을 먼저 등록하거나 기존 연결을 해제해 주세요.</span>`}</div>
    </form>
  </div>`;
}

function boardSettingsForm(
  board: BoardRow,
  tab: string,
  products?: Array<{ id: string; name: string; status: string; price: number }>,
  mappings: Array<{ product_id: string; product_name: string; product_status: string; duration_days: number | null; enabled: number }> = [],
) {
  const actions = html`<div class="form-actions board-settings-actions"><button class="button" type="submit">변경사항 저장</button><div class="form-message" data-form-message></div></div>`;
  const formStart = html`<form data-admin-board-form data-id=${board.slug} data-tab=${tab}>`;
  const controlId = (name: string) => `board-${board.slug}-${tab}-${name}`;
  if (tab === 'access') return boardProductAccessPanel(board, products, mappings);
  if (tab === 'permissions') return html`${formStart}<div class="field-grid board-settings-grid"><div class="field"><label for=${controlId('write-access')}>글 작성 권한</label><select id=${controlId('write-access')} name="write_access">${Object.entries(boardAccessLabels).map(([value, label]) => html`<option value="${value}"${board.write_access === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select></div><div class="field"><label for=${controlId('comment-access')}>댓글 작성 권한</label><select id=${controlId('comment-access')} name="comment_access"><option value="disabled"${board.comment_access === 'disabled' ? html` selected` : ''}>사용 안 함</option><option value="members"${board.comment_access === 'members' ? html` selected` : ''}>회원</option><option value="public"${board.comment_access === 'public' ? html` selected` : ''}>회원·비회원</option></select></div><div class="field"><label for=${controlId('approval-policy')}>승인 정책</label><select id=${controlId('approval-policy')} name="approval_policy"><option value="none"${board.approval_policy === 'none' ? html` selected` : ''}>자동 승인</option><option value="guest"${board.approval_policy === 'guest' ? html` selected` : ''}>비회원만 승인 대기</option><option value="all"${board.approval_policy === 'all' ? html` selected` : ''}>모두 승인 대기</option></select></div><div class="field field-checkbox-stack"><label>작성 보안</label>${boardCheck('captcha_enabled', Boolean(board.captcha_enabled ?? 1))}<small>비회원 글 작성 시 산술 CAPTCHA를 요구합니다.</small></div><div class="field full field-checkbox-stack"><label>게시판 접근</label>${boardCheck('member_only', Boolean(board.member_only))}${boardCheck('paid_access_enabled', Boolean(board.paid_access_enabled))}${boardCheck('private_enabled', Boolean(board.private_enabled))}<small>유료 접근을 끄면 게시판 글이 공개됩니다. 상품 연결은 ‘상품·유료 접근’ 탭에서 관리합니다.</small></div></div>${actions}</form>`;
  if (tab === 'features') return html`${formStart}<div class="field-grid board-settings-grid">${boardCheck('categories_enabled', Boolean(board.categories_enabled ?? 1))}${boardCheck('comments_enabled', Boolean(board.comments_enabled))}${boardCheck('attachments_enabled', Boolean(board.attachments_enabled ?? 1))}${boardCheck('search_enabled', Boolean(board.search_enabled ?? 1))}<div class="field">${boardCheck('admin_menu_posts_enabled', Boolean(board.admin_menu_posts_enabled))}</div><div class="field"><label for=${controlId('editor')}>에디터 유형</label><select id=${controlId('editor')} name="editor_type"><option value="plain"${board.editor_type !== 'rich' ? html` selected` : ''}>기본 입력</option><option value="rich"${board.editor_type === 'rich' ? html` selected` : ''}>서식 입력</option></select></div>${boardAttachmentField(controlId('max-file'), board.max_attachment_bytes)}</div>${actions}</form>`;
  if (tab === 'display') return html`${formStart}<div class="field-grid board-settings-grid"><div class="field"><label for=${controlId('page-size')}>페이지당 게시글 수</label><input id=${controlId('page-size')} name="posts_per_page" type="number" min="1" max="100" value="${String(board.posts_per_page ?? 20)}" required/></div><div class="field"><label for=${controlId('sort')}>기본 정렬</label><select id=${controlId('sort')} name="default_sort"><option value="updated_desc"${board.default_sort === 'updated_desc' ? html` selected` : ''}>최근 수정순</option><option value="created_desc"${board.default_sort === 'created_desc' ? html` selected` : ''}>최신 작성순</option><option value="display_asc"${board.default_sort === 'display_asc' ? html` selected` : ''}>정렬 순서순</option><option value="event_desc"${board.default_sort === 'event_desc' ? html` selected` : ''}>행사일 최신순</option></select></div><div class="field"><label for=${controlId('date-format')}>날짜 표시 형식</label><input id=${controlId('date-format')} name="date_format" value="${String(board.date_format ?? 'YYYY.MM.DD')}" maxlength="30"/><small>예: YYYY.MM.DD</small></div></div>${actions}</form>`;
  if (tab === 'seo') return html`${formStart}<div class="field-grid board-settings-grid"><div class="field"><label for=${controlId('seo-title')}>SEO 제목</label><input id=${controlId('seo-title')} name="seo_title" value="${String(board.seo_title ?? '')}" maxlength="100"/></div><div class="field full"><label for=${controlId('seo-description')}>SEO 설명</label><textarea id=${controlId('seo-description')} name="seo_description" maxlength="200">${String(board.seo_description ?? '')}</textarea></div></div>${actions}</form>`;
  return html`${formStart}<div class="field-grid board-settings-grid"><div class="field"><label for=${controlId('name')}>게시판 이름</label><input id=${controlId('name')} name="name" value="${String(board.name ?? '')}" maxlength="100" required/></div><div class="field"><label for=${controlId('slug')}>게시판 ID / slug</label><input id=${controlId('slug')} name="slug" value="${String(board.slug ?? '')}" maxlength="64" readonly/><small>기존 게시판의 ID는 호환성을 위해 변경할 수 없습니다.</small></div><div class="field full"><label for=${controlId('description')}>게시판 설명</label><textarea id=${controlId('description')} name="description" maxlength="500">${String(board.description ?? '')}</textarea></div><div class="field full field-checkbox-stack"><label>상태</label>${boardCheck('enabled', Boolean(board.enabled))}</div></div>${actions}</form>`;
}

function boardFieldForm(boardSlug: string, field?: BoardField) {
  const prefix = field ? `board-field-${boardSlug}-${field.id}` : `board-field-${boardSlug}-new`;
  const options = field ? fieldOptions(field).join('\n') : '';
  return html`<form class="board-field-editor" data-board-field-form data-board="${boardSlug}" data-id="${field?.id ?? ''}"><div class="field-grid board-field-editor-grid"><div class="field"><label for="${prefix}-label">필드명</label><input id="${prefix}-label" name="label" value="${field?.field_label ?? ''}" maxlength="100" required/></div><div class="field"><label for="${prefix}-key">고유 키</label><input id="${prefix}-key" name="key" value="${field?.field_key ?? ''}" pattern="[a-z][a-z0-9_]{0,63}" maxlength="64" ${field ? 'readonly' : ''} required/><small>영문 소문자, 숫자, 밑줄을 사용합니다.</small></div><div class="field"><label for="${prefix}-type">입력 유형</label><select id="${prefix}-type" name="type" ${field?.value_count ? 'disabled' : ''}>${Object.entries(customFieldTypeLabels).map(([value, label]) => html`<option value="${value}"${field?.field_type === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select>${field?.value_count ? html`<input type="hidden" name="type" value="${field.field_type}"/><small>저장된 값이 있어 입력 유형을 변경할 수 없습니다.</small>` : ''}</div><div class="field"><label for="${prefix}-sort">표시 순서</label><input id="${prefix}-sort" name="sort_order" type="number" min="0" max="1000000" value="${String(field?.sort_order ?? 0)}" required/></div><div class="field full"><label for="${prefix}-description">설명</label><input id="${prefix}-description" name="description" value="${field?.description ?? ''}" maxlength="500" placeholder="필드의 용도와 입력 조건을 안내합니다."/></div><div class="field full"><label for="${prefix}-placeholder">입력 안내 문구</label><input id="${prefix}-placeholder" name="placeholder" value="${field?.placeholder ?? ''}" maxlength="200"/></div><div class="field full"><label for="${prefix}-options">선택지</label><textarea id="${prefix}-options" name="options" rows="4" placeholder="단일 선택 유형에서 한 줄에 하나씩 입력">${options}</textarea><small>단일 선택 유형에서만 사용합니다.</small></div></div><div class="board-field-editor-options">${boardCheck('required', Boolean(field?.required))}${boardCheck('show_public', field ? Boolean(field.show_public) : true)}${adminToggle('enabled', field ? Boolean(field.enabled) : true, tAdmin('필드 사용'))}</div><div class="form-actions"><button class="button" type="submit">${field ? tAdmin('필드 저장') : tAdmin('필드 추가')}</button>${field ? html`<button class="button ghost small" type="button" data-board-field-disable data-id="${field.id}" ${field.enabled ? '' : 'disabled'}>${field.enabled ? tAdmin('사용 안 함') : tAdmin('사용 중지됨')}</button>` : ''}<div class="form-message" data-form-message></div></div></form>`;
}

function boardFieldsPanel(board: BoardRow, fields: BoardField[]) {
  return html`<section class="board-fields-panel"><div class="board-settings-section-head"><div><h3>사용자 정의 필드</h3><p class="muted">게시판마다 필요한 입력 항목을 추가합니다. 이미 값이 저장된 필드는 키와 유형을 바꿀 수 없고, 삭제 대신 사용 중지됩니다.</p></div></div><section class="board-field-locked"><h4>공통 필드</h4><div class="board-field-locked-list"><span>제목</span><span>본문</span><span>게시 상태</span><span>대표 이미지</span></div></section><div class="board-field-list" data-board-field-list>${fields.length ? fields.map((field, index) => html`<article class="${`board-field-row ${field.enabled ? '' : 'is-disabled'}`}" draggable=${field.enabled ? 'true' : 'false'} data-field-id=${field.id}><div class="board-field-row-head"><div class="board-field-row-title"><strong>${field.field_label}</strong><code>${field.field_key}</code><span class="${`status-badge ${field.enabled ? 'is-on' : 'is-off'}`}">${field.enabled ? tAdmin('사용') : tAdmin('사용 안 함')}</span></div><div class="board-field-row-actions"><button class="button ghost small" type="button" data-board-field-move="up" data-field-id=${field.id} ${index === 0 ? 'disabled' : ''}>위</button><button class="button ghost small" type="button" data-board-field-move="down" data-field-id=${field.id} ${index === fields.length - 1 ? 'disabled' : ''}>아래</button></div></div><div class="board-field-row-meta"><span>${tAdmin(customFieldTypeLabels[field.field_type] ?? field.field_type)}</span><span>${field.required ? tAdmin('필수') : tAdmin('선택')}</span>${field.value_count ? html`<span>사용 중인 값 ${field.value_count}개</span>` : ''}</div><details class="board-field-details"><summary>필드 편집</summary>${boardFieldForm(board.slug, field)}</details></article>`) : html`<div class="empty board-field-empty"><strong>추가한 사용자 정의 필드가 없습니다.</strong><p>아래에서 첫 번째 필드를 추가할 수 있습니다.</p></div>`}</div><section class="board-field-new"><h4>필드 추가</h4>${boardFieldForm(board.slug)}</section></section>`;
}

function boardSettingsPanels(
  board: BoardRow,
  selectedTab: string,
  fields: BoardField[],
  renderAll = false,
  products?: Array<{ id: string; name: string; status: string; price: number }>,
  mappings: Array<{ product_id: string; product_name: string; product_status: string; duration_days: number | null; enabled: number }> = [],
) {
  const tabs = renderAll ? boardSettingsTabs.map(([value]) => value) : [selectedTab];
  return html`${tabs.map((value) => {
    const active = value === selectedTab;
    return html`<div class="${`board-settings-panel ${active ? '' : 'is-hidden'}`}" data-board-settings-panel data-tab=${value} role="tabpanel" aria-hidden=${active ? 'false' : 'true'}>${value === 'fields' ? html`<section class="panel editor-panel">${boardFieldsPanel(board, fields)}</section>` : value === 'access' ? html`<section class="panel editor-panel">${boardProductAccessPanel(board, products, mappings)}</section>` : html`<section class="panel editor-panel">${boardSettingsForm(board, value, products, mappings)}</section>`}</div>`;
  })}`;
}

function boardSettingsDrawer(board: BoardRow, fields: BoardField[], tab = 'basic', open = false) {
  const selectedTab = boardSettingsTabs.some(([value]) => value === tab) ? tab : 'basic';
  return adminDrawer(`board-settings-${board.slug}`, board.name + " " + tAdmin("설정"), html`${boardSettingsTabNav(board.slug, selectedTab, true)}<div class="board-settings-drawer-panels">${boardSettingsPanels(board, selectedTab, fields, true)}</div>`, open, '게시판', 'settings', board.slug);
}

export function adminBoardEditorPage(
  board?: BoardRow,
  _settings = false,
  tab = 'basic',
  fields: BoardField[] = [],
  products?: Array<{ id: string; name: string; status: string; price: number }>,
  mappings: Array<{ product_id: string; product_name: string; product_status: string; duration_days: number | null; enabled: number }> = [],
) {
  const editing = Boolean(board);
  const selectedTab = boardSettingsTabs.some(([value]) => value === tab) ? tab : 'basic';
  const body = !editing
    ? html`<section class="panel editor-panel"><form data-admin-board-form data-id=""><div class="field-grid board-settings-grid"><div class="field"><label for="board-name">게시판 이름</label><input id="board-name" name="name" maxlength="100" required/></div><div class="field"><label for="board-slug">게시판 ID / slug</label><input id="board-slug" name="slug" pattern="[a-z0-9\\-]+" maxlength="64" required/><small>영문 소문자, 숫자, 하이픈만 사용합니다.</small></div><div class="field full"><label for="board-description">게시판 설명</label><textarea id="board-description" name="description" maxlength="500"></textarea></div></div><input type="hidden" name="enabled" value="true"/><div class="form-actions"><button class="button" type="submit">게시판 만들기</button><div class="form-message" data-form-message></div></div></form></section>`
    : boardSettingsPanels(board as BoardRow, selectedTab, fields, false, products, mappings);
  const adminActive = editing ? `/admin/boards/${board?.slug}/settings` : '/admin/boards/new';
  return adminLayout(editing ? (board?.name || "") + " " + tAdmin("설정") : tAdmin('게시판 추가'), html`<div class="admin-breadcrumb"><a href="/admin/boards">게시판</a><span>/</span><span>${editing ? board?.name : tAdmin('새 게시판')}</span></div><div class="admin-page-heading"><div><p class="eyebrow">${editing ? tAdmin('게시판 설정') : tAdmin('게시판 관리')}</p><h2>${editing ? (board?.name || "") + " " + tAdmin("설정") : tAdmin('새 게시판 추가')}</h2><p class="muted">${editing ? tAdmin('게시판의 기능을 영역별로 나누어 관리합니다.') : tAdmin('게시판을 만든 뒤 권한·기능·입력 필드를 설정할 수 있습니다.')}</p></div><a class="button ghost small" href=${editing ? `/admin/boards/${board?.slug}` : '/admin/boards'}>목록으로</a></div>${editing ? boardSettingsTabNav(board?.slug || '', selectedTab) : ''}${body}`, adminActive);
}

/* 목록 화면 공통 골격: 제목 옆 건수 → 우측 액션, 그리고 한 장의 목록 카드 안에 필터·표·페이지 이동을 둔다. */
export function adminListHeading(title: string, description: string, total: number | null, actions: unknown = '') {
  return html`<div class="admin-page-heading"><div><div class="admin-list-title"><h2>${tAdmin(title)}</h2>${total === null ? '' : html`<span class="admin-count">${total}</span>`}</div>${description ? html`<p class="muted">${tAdmin(description)}</p>` : ''}</div>${actions ? html`<div class="admin-heading-actions">${actions}</div>` : ''}</div>`;
}
export function adminNotFoundPage() {
  return adminLayout(tAdmin('페이지를 찾을 수 없습니다'), html`${adminListHeading('페이지를 찾을 수 없습니다', '주소가 바뀌었거나 삭제된 항목입니다. 관리자 메뉴에서 다시 찾아 주세요.', null, html`<a class="button" href="/admin">${tAdmin('관리자 홈으로')}</a>`)}`, '');
}
export function adminOrderToggle() {
  return html`<button class="button ghost admin-order-toggle" type="button" data-admin-order-toggle aria-pressed="false">순서 편집</button>`;
}
export function adminOrderHelp(note = '') {
  return html`<p class="post-order-help" data-admin-order-help hidden>끌어서 옮기거나 화살표를 누르세요. 원하는 순번을 입력한 뒤 ‘이동’을 눌러도 됩니다. 순서는 즉시 저장됩니다. ${tAdmin(note)} <strong data-admin-order-status role="status"></strong></p>`;
}
export function adminOrderControls(endpoint: string, title: string, position: number, total: number) {
  return html`<div class="post-order-controls" data-admin-order-controls data-endpoint="${endpoint}" hidden>
    <span class="post-drag-handle" draggable="true" title="끌어서 이동" aria-hidden="true">⠿</span>
    <button class="post-order-arrow" type="button" data-admin-order-move="up" aria-label="${title + tAdmin(' 위로 이동')}" ${position === 1 ? raw('disabled') : ''}>↑</button>
    <button class="post-order-arrow" type="button" data-admin-order-move="down" aria-label="${title + tAdmin(' 아래로 이동')}" ${position === total ? raw('disabled') : ''}>↓</button>
    <input type="number" inputmode="numeric" min="1" max=${total} value=${position} required data-admin-order-position aria-label="${title + tAdmin(' 순번')}"/>
    <button class="post-order-apply" type="button" data-admin-order-save aria-label="${title + tAdmin(' 입력한 순번으로 이동')}">이동</button>
  </div>`;
}
const adminSearchIcon = raw('<svg class="admin-search-icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.25" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m13 13 3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>');
export function adminSearchField(id: string, value: string, placeholder: string, label: string, name = 'q') {
  return html`<label class="admin-search-field" for="${id}"><span class="skip">${label}</span>${adminSearchIcon}<input id="${id}" type="search" name="${name}" value="${value}" maxlength="100" placeholder="${placeholder}"/></label>`;
}
export function adminSearchControls(search: unknown) {
  return html`<div class="admin-search-controls">${search}<button class="button ghost small admin-filter-submit" type="submit">검색</button></div>`;
}

export function adminListFilters(action: string, search: unknown, fields: unknown = '', resetHref = '', actions: unknown = '') {
  return html`<form class="admin-list-filters" method="get" action="${action}" data-admin-filters>${adminSearchControls(search)}${fields}${resetHref ? html`<a class="admin-filter-reset" href="${resetHref}">필터 초기화</a>` : ''}${actions ? html`<div class="admin-list-tools">${actions}</div>` : ''}</form>`;
}

export function pagination(path: string, options: { page: number; total: number; pageSize: number; [key: string]: string | number }) {
  const pages = Math.ceil(options.total / options.pageSize);
  if (pages <= 1) return '';
  const makeHref = (page: number) => {
    const params = new URLSearchParams();
    const includePageSize = path !== '/admin/media' || Boolean(options.preservePageSize);
    Object.entries(options).forEach(([key, value]) => {
      if (key !== 'page' && key !== 'total' && key !== 'preservePageSize' && (key !== 'pageSize' || includePageSize) && value !== '') params.set(key, String(value));
    });
    params.set('page', String(page));
    return `${path}?${params.toString()}`;
  };
  const visible = Array.from({ length: pages }, (_, index) => index + 1).filter(page => page === 1 || page === pages || Math.abs(page - options.page) <= 2);
  return html`<nav class="pagination" aria-label="페이지 이동">${options.page > 1 ? html`<a href=${makeHref(options.page - 1)}>이전</a>` : html`<span class="disabled">이전</span>`}${visible.map((page, index) => html`${index > 0 && visible[index - 1] !== page - 1 ? html`<span class="ellipsis">…</span>` : ''}<a class="${page === options.page ? 'active' : ''}" href=${makeHref(page)} aria-current=${page === options.page ? 'page' : undefined}>${page}</a>`)}${options.page < pages ? html`<a href=${makeHref(options.page + 1)}>다음</a>` : html`<span class="disabled">다음</span>`}</nav>`;
}

function formAttrs(type: string, item?: Record<string, unknown>) { return { type, id: item ? String(item.id) : undefined }; }
function editorFeedback() { return html`<div class="form-message admin-editor-top-message" data-form-message role="status" aria-live="polite"></div>`; }
function formActions(type: string, item?: Record<string, unknown>) { return html`<div class="row-actions"><button class="button" type="submit">${item ? tAdmin('변경사항 저장') : tAdmin('등록하기')}</button>${type === 'post' && item ? html`<a class="button ghost small" href=${`/admin/posts/${String(item.id)}/preview`} target="_blank" rel="noopener">미리보기</a>` : ''}${item ? html`<button class="button danger small" type="button" data-admin-delete data-type=${type} data-id=${String(item.id)} data-board=${String(item.board ?? 'notice')}>삭제</button>` : ''}</div><div class="form-message" data-form-message></div>`; }
function editorStatusActions(_item: Record<string, unknown> | undefined, _board: string) {
  return html`<div class="editor-status-actions"><div class="form-message" data-form-message></div></div>`;
}
function editorDeleteAction(item: Record<string, unknown> | undefined, board: string) {
  if (!item) return '';
  return html`<button class="button danger editor-delete-button" type="button" data-admin-delete data-type="post" data-id=${String(item.id)} data-board=${board}>삭제</button>`;
}
function customFieldInputs(fields: BoardField[], values: Record<string, string>, scope = 'post') {
  const activeFields = fields.filter((field) => field.enabled);
  if (!activeFields.length) return '';
  return html`<section class="custom-fields-section"><div class="section-head"><div><h3>추가 입력 항목</h3><p class="muted">게시판 설정에서 관리하는 항목입니다.</p></div></div><div class="custom-fields-grid">${activeFields.map((field) => { const id = `${scope}-custom-${field.field_key}`; const value = values[field.field_key] ?? ''; const name = `custom_${field.field_key}`; const required = field.required ? 'required' : ''; return html`<div class="${`field ${field.field_type === 'textarea' ? 'full' : ''}`}"><label for="${id}">${field.field_label}${field.required ? ' *' : ''}</label>${field.field_type === 'textarea' ? html`<textarea id="${id}" name="${name}" data-custom-field-key="${field.field_key}" maxlength="20000" placeholder="${field.placeholder}" ${required}>${value}</textarea>` : field.field_type === 'select' ? html`<select id="${id}" name="${name}" data-custom-field-key="${field.field_key}" ${required}><option value="">선택하세요</option>${fieldOptions(field).map((option) => html`<option value="${option}"${value === option ? html` selected` : ''}>${fieldOptionLabel(field, option)}</option>`)}</select>` : html`<input id="${id}" name="${name}" data-custom-field-key="${field.field_key}" type="${field.field_type === 'number' ? 'number' : field.field_type === 'date' ? 'date' : ['url','video'].includes(field.field_type) || field.field_key === 'external_url' ? 'url' : 'text'}" value="${value}" placeholder="${field.placeholder}" ${required}/>`}${field.description ? html`<small>${field.description}</small>` : ''}</div>`; })}</div></section>`;
}
const editorIconPaths: Record<string, string> = {
  bold: '<path d="M5 4h5.5a3 3 0 0 1 0 6H5m0-6v12m0-6h6a3 3 0 0 1 0 6H5"/>',
  italic: '<path d="M9 4h7M7 16h7M12 4 8 16"/>',
  underline: '<path d="M6 4v5a4 4 0 0 0 8 0V4M4 17h12"/>',
  strike: '<path d="M4 10h12M14 5.5c-1.8-2-7-1.5-7 1.1 0 3 7 1.5 7 4.8 0 2.7-5.7 3.2-7.5.9"/>',
  bullet: '<circle cx="4" cy="5" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="15" r="1" fill="currentColor" stroke="none"/><path d="M8 5h9M8 10h9M8 15h9"/>',
  ordered: '<path d="M3.5 5h2v4M3.5 9h2M3.5 12.5c.2-1 2.7-1 2.7.3 0 1.1-2.7 1.6-2.7 3.2h3M9 5h8M9 10h8M9 15h8"/>',
  'indent-out': '<path d="M8 5h9M8 10h9M8 15h9M3 10h7M6 7l-3 3 3 3"/>',
  'indent-in': '<path d="M8 5h9M8 10h9M8 15h9M3 10h7M7 7l3 3-3 3"/>',
  'align-left': '<path d="M3 5h12M3 10h8M3 15h12"/>',
  'align-center': '<path d="M4 5h12M6 10h8M4 15h12"/>',
  'align-right': '<path d="M5 5h12M9 10h8M5 15h12"/>',
  'align-justify': '<path d="M3 5h14M3 10h14M3 15h14"/>',
  subscript: '<path d="M3 5l6 6M9 5l-6 6M11 13h6l-3 3h3"/>',
  superscript: '<path d="M3 5l6 6M9 5l-6 6M12 8l1.5-3h2.5l-2 3h2"/>',
  direction: '<path d="M4 5h8M8 5v11M4 16h8M14 8h3m0 0-2-2m2 2-2 2M14 13h3m0 0-2-2m2 2-2 2"/>',
  color: '<path d="M5 15 10 4l5 11M7 11h6M4 17h12"/>',
  background: '<path d="M5 14 10 4l5 10M7 11h6M3 17h14v1H3z"/>',
  blockquote: '<path d="M4 8h4v4H5.5A2.5 2.5 0 0 1 3 9.5V8a4 4 0 0 1 4-4M12 8h4v4h-2.5a2.5 2.5 0 0 1-2.5-2.5V8a4 4 0 0 1 4-4"/>',
  code: '<path d="m7 5-4 5 4 5M13 5l4 5-4 5"/>',
  link: '<path d="m8 12-1.5 1.5A3 3 0 0 1 2 11.4a3 3 0 0 1 .9-2.1L5 7.2a3 3 0 0 1 4.2 0M12 8l1.5-1.5A3 3 0 0 1 18 8.6a3 3 0 0 1-.9 2.1L15 12.8a3 3 0 0 1-4.2 0M6.5 10h7"/>',
  image: '<rect x="3" y="4" width="14" height="12" rx="1.5"/><circle cx="7" cy="8" r="1.2"/><path d="m4 14 3.5-3.5 2.5 2 2-2 4 3.5"/>',
  clean: '<path d="m3 12 7.5-7.5a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L9 18H5.5L3 15.5a2 2 0 0 1 0-3.5Z"/><path d="M8 13h8"/>',
  undo: '<path d="M5 7H2l3-3M2 7c1.8-2.4 4.5-3.5 7.3-2.6 2.3.7 3.7 2.6 3.7 5.1 0 2.5-1.7 4.5-4.5 5"/>',
  redo: '<path d="M15 7h3l-3-3M18 7c-1.8-2.4-4.5-3.5-7.3-2.6C8.4 5.1 7 7 7 9.5c0 2.5 1.7 4.5 4.5 5"/>',
};

function editorIcon(id: string) {
  return html`<svg class="rich-editor-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${raw(editorIconPaths[id] ?? editorIconPaths.code)}</svg>`;
}

function postBodyEditor(value: unknown) {
  const body = sanitizeRichText(String(value ?? ''));
  return html`<div class="rich-editor" data-rich-editor data-rich-media="true">
    <div class="rich-editor-toolbar ql-toolbar" data-rich-toolbar role="toolbar" aria-label="본문 서식 도구">
      <span class="ql-formats rich-editor-toolbar-selects rich-editor-advanced"><select class="ql-font" aria-label="글꼴"><option selected value="">기본 글꼴</option><option value="serif">명조</option><option value="monospace">고정폭</option></select><select class="ql-size" aria-label="글자 크기"><option selected value="">기본 크기</option><option value="12px">12px</option><option value="14px">14px</option><option value="16px">16px</option><option value="18px">18px</option><option value="24px">24px</option><option value="32px">32px</option></select><select class="ql-header" aria-label="문단 형식"><option selected value="">본문</option><option value="2">제목 2</option><option value="3">제목 3</option><option value="4">제목 4</option></select></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-basic"><button class="rich-editor-button ql-bold" type="button" aria-label="굵게" title="굵게">${editorIcon('bold')}</button><button class="rich-editor-button ql-italic" type="button" aria-label="기울임" title="기울임">${editorIcon('italic')}</button><button class="rich-editor-button ql-underline" type="button" aria-label="밑줄" title="밑줄">${editorIcon('underline')}</button><button class="rich-editor-button ql-strike" type="button" aria-label="취소선" title="취소선">${editorIcon('strike')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><select class="ql-color" aria-label="글자 색상" title="글자 색상"><option selected value="">글자 색상</option><option value="#1f2933">검정</option><option value="#17304f">남색</option><option value="#1769d2">파랑</option><option value="#15803d">초록</option><option value="#c2410c">주황</option><option value="#b91c1c">빨강</option><option value="#6b7280">회색</option></select><select class="ql-background" aria-label="배경 색상" title="배경 색상"><option selected value="">배경 색상</option><option value="#fff4cc">노랑</option><option value="#dbeafe">하늘</option><option value="#dcfce7">연두</option><option value="#fee2e2">연빨강</option><option value="#f3f4f6">연회색</option></select></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button ql-script" value="sub" type="button" aria-label="아래 첨자" title="아래 첨자">${editorIcon('subscript')}</button><button class="rich-editor-button ql-script" value="super" type="button" aria-label="위 첨자" title="위 첨자">${editorIcon('superscript')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-basic"><button class="rich-editor-button ql-list" value="bullet" type="button" aria-label="글머리 목록" title="글머리 목록">${editorIcon('bullet')}</button><button class="rich-editor-button ql-list" value="ordered" type="button" aria-label="번호 목록" title="번호 목록">${editorIcon('ordered')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button ql-indent" value="-1" type="button" aria-label="내어쓰기" title="내어쓰기">${editorIcon('indent-out')}</button><button class="rich-editor-button ql-indent" value="+1" type="button" aria-label="들여쓰기" title="들여쓰기">${editorIcon('indent-in')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button ql-align" value="" type="button" aria-label="왼쪽 정렬" title="왼쪽 정렬">${editorIcon('align-left')}</button><button class="rich-editor-button ql-align" value="center" type="button" aria-label="가운데 정렬" title="가운데 정렬">${editorIcon('align-center')}</button><button class="rich-editor-button ql-align" value="right" type="button" aria-label="오른쪽 정렬" title="오른쪽 정렬">${editorIcon('align-right')}</button><button class="rich-editor-button ql-align" value="justify" type="button" aria-label="양쪽 정렬" title="양쪽 정렬">${editorIcon('align-justify')}</button><button class="rich-editor-button ql-direction" value="rtl" type="button" aria-label="오른쪽에서 왼쪽 방향" title="오른쪽에서 왼쪽 방향">${editorIcon('direction')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button ql-blockquote" type="button" aria-label="인용" title="인용">${editorIcon('blockquote')}</button><button class="rich-editor-button ql-code-block" type="button" aria-label="코드 블록" title="코드 블록">${editorIcon('code')}</button></span>
      <span class="ql-formats rich-editor-basic"><button class="rich-editor-button ql-link" type="button" aria-label="링크" title="링크">${editorIcon('link')}</button></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button" type="button" data-rich-media aria-label="미디어 라이브러리에서 이미지 삽입" title="미디어 라이브러리에서 이미지 삽입">${editorIcon('image')}</button><button class="rich-editor-button ql-clean" type="button" aria-label="서식 지우기" title="서식 지우기">${editorIcon('clean')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button" type="button" data-rich-command="undo" aria-label="실행 취소" title="실행 취소">${editorIcon('undo')}</button><button class="rich-editor-button" type="button" data-rich-command="redo" aria-label="다시 실행" title="다시 실행">${editorIcon('redo')}</button><button class="rich-editor-button" type="button" data-rich-source-toggle aria-label="HTML 보기" title="HTML 보기" aria-pressed="false">${editorIcon('code')}</button></span>

    </div>
    <div id="post-body-editor" class="rich-editor-surface" data-rich-content aria-label="본문 입력"></div>
    <textarea class="rich-editor-source" data-rich-source aria-label="본문 HTML 원본" spellcheck="false" hidden></textarea>
    <textarea id="post-body" name="body" class="rich-editor-value" maxlength="512000" hidden>${body}</textarea>
    <div class="rich-editor-footer"><span data-rich-count>0자</span><span data-rich-status>서식 입력</span></div>
    ${mediaLibraryDialog("rich-media-dialog")}
  </div>`;
}

function mediaLibraryDialog(id: string) {
  return html`<div class="media-library-dialog" data-rich-media-dialog hidden>
      <div class="media-library-dialog-backdrop" data-rich-media-close></div>
      <section class="media-library-dialog-panel" role="dialog" aria-modal="true" aria-labelledby=${`${id}-title`}>
        <header class="media-library-dialog-head"><div><h3 id=${`${id}-title`} data-rich-media-title>미디어 라이브러리</h3><p data-rich-media-description>본문에 넣을 이미지를 선택하거나 첫 타일에 끌어다 놓으세요.</p></div><button class="button ghost" type="button" data-rich-media-close>닫기</button></header>
        <div class="media-library-dialog-toolbar"><input type="search" data-rich-media-search placeholder="파일명 검색" aria-label="미디어 검색"/><select data-rich-media-sort aria-label="미디어 정렬"><option value="newest">최신순</option><option value="oldest">오래된순</option><option value="name_asc">이름순</option><option value="name_desc">이름 역순</option><option value="size_desc">큰 파일순</option><option value="size_asc">작은 파일순</option></select><button class="button ghost" type="button" data-rich-media-refresh>검색</button></div>
        <input id=${`${id}-file`} class="file-picker-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" data-rich-media-upload-file tabindex="-1" aria-label="파일 추가" multiple/>
        <p class="media-library-dialog-status" data-rich-media-status role="status"></p>
        <div class="media-library-picker-grid" data-rich-media-list></div>
        <footer class="media-library-dialog-foot"><span data-rich-media-selection-status>선택된 파일 없음</span><button class="button" type="button" data-rich-media-confirm disabled>선택</button></footer>
      </section>
    </div>`;
}

export function featuredImageField(imageKey?: string | null) {
  return html`<div class="image-preview-box ${imageKey ? '' : 'is-empty'}" data-image-preview>
    ${imageKey ? html`<img class="image-preview" src=${'/media/' + imageKey} alt="현재 대표 이미지"/>` : ''}
    <span class="image-preview-empty">대표 이미지 없음</span>
  </div>
  <input type="hidden" name="image_key" value="${imageKey ?? ''}"/>
  <div class="upload-row">
    <button class="button ghost small" type="button" data-rich-media-open="featured">미디어에서 선택</button>
    <button class="button ghost small" type="button" data-image-remove ${imageKey ? '' : html`hidden`}>대표 이미지 제거</button>
  </div>`;
}

export function richDocumentEditor(value: unknown, name: string, id: string, label: string, {
  allowImages = false, featuredImage = false,
}: { allowImages?: boolean; featuredImage?: boolean } = {}) {
  const sanitized = sanitizeRichText(String(value ?? ''));
  const body = allowImages ? sanitized : sanitized.replace(/<img\b[^>]*>/gi, '');
  return html`<div class="rich-editor" data-rich-editor>
    <div class="rich-editor-toolbar ql-toolbar" data-rich-toolbar role="toolbar" aria-label="${tAdmin(label)} ${tAdmin('서식 도구')}">
      <span class="ql-formats rich-editor-toolbar-selects rich-editor-advanced"><select class="ql-font" aria-label="글꼴"><option selected value="">기본 글꼴</option><option value="serif">명조</option><option value="monospace">고정폭</option></select><select class="ql-size" aria-label="글자 크기"><option selected value="">기본 크기</option><option value="12px">12px</option><option value="14px">14px</option><option value="16px">16px</option><option value="18px">18px</option><option value="24px">24px</option><option value="32px">32px</option></select><select class="ql-header" aria-label="문단 형식"><option selected value="">본문</option><option value="2">제목 2</option><option value="3">제목 3</option><option value="4">제목 4</option></select></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-basic"><button class="rich-editor-button ql-bold" type="button" aria-label="굵게" title="굵게">${editorIcon('bold')}</button><button class="rich-editor-button ql-italic" type="button" aria-label="기울임" title="기울임">${editorIcon('italic')}</button><button class="rich-editor-button ql-underline" type="button" aria-label="밑줄" title="밑줄">${editorIcon('underline')}</button><button class="rich-editor-button ql-strike" type="button" aria-label="취소선" title="취소선">${editorIcon('strike')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><select class="ql-color" aria-label="글자 색상" title="글자 색상"><option selected value="">글자 색상</option><option value="#1f2933">검정</option><option value="#17304f">남색</option><option value="#1769d2">파랑</option><option value="#15803d">초록</option><option value="#c2410c">주황</option><option value="#b91c1c">빨강</option><option value="#6b7280">회색</option></select><select class="ql-background" aria-label="배경 색상" title="배경 색상"><option selected value="">배경 색상</option><option value="#fff4cc">노랑</option><option value="#dbeafe">하늘</option><option value="#dcfce7">연두</option><option value="#fee2e2">연빨강</option><option value="#f3f4f6">연회색</option></select></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-basic"><button class="rich-editor-button ql-list" value="bullet" type="button" aria-label="글머리 목록" title="글머리 목록">${editorIcon('bullet')}</button><button class="rich-editor-button ql-list" value="ordered" type="button" aria-label="번호 목록" title="번호 목록">${editorIcon('ordered')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button ql-indent" value="-1" type="button" aria-label="내어쓰기" title="내어쓰기">${editorIcon('indent-out')}</button><button class="rich-editor-button ql-indent" value="+1" type="button" aria-label="들여쓰기" title="들여쓰기">${editorIcon('indent-in')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button ql-align" value="" type="button" aria-label="왼쪽 정렬" title="왼쪽 정렬">${editorIcon('align-left')}</button><button class="rich-editor-button ql-align" value="center" type="button" aria-label="가운데 정렬" title="가운데 정렬">${editorIcon('align-center')}</button><button class="rich-editor-button ql-align" value="right" type="button" aria-label="오른쪽 정렬" title="오른쪽 정렬">${editorIcon('align-right')}</button><button class="rich-editor-button ql-align" value="justify" type="button" aria-label="양쪽 정렬" title="양쪽 정렬">${editorIcon('align-justify')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button ql-blockquote" type="button" aria-label="인용" title="인용">${editorIcon('blockquote')}</button></span>
      <span class="ql-formats rich-editor-basic"><button class="rich-editor-button ql-link" type="button" aria-label="링크" title="링크">${editorIcon('link')}</button></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button ql-clean" type="button" aria-label="서식 지우기" title="서식 지우기">${editorIcon('clean')}</button></span>
      <span class="rich-editor-divider" aria-hidden="true"></span>
      <span class="ql-formats rich-editor-advanced"><button class="rich-editor-button" type="button" data-rich-command="undo" aria-label="실행 취소" title="실행 취소">${editorIcon('undo')}</button><button class="rich-editor-button" type="button" data-rich-command="redo" aria-label="다시 실행" title="다시 실행">${editorIcon('redo')}</button><button class="rich-editor-button" type="button" data-rich-source-toggle aria-label="HTML 보기" title="HTML 보기" aria-pressed="false">${editorIcon('code')}</button></span>

    </div>
    <div id=${`${id}-editor`} class="rich-editor-surface" data-rich-content aria-label="${tAdmin(label)} ${tAdmin('입력')}"></div>
    <textarea class="rich-editor-source" data-rich-source aria-label="${tAdmin(label)} ${tAdmin('HTML 원본')}" spellcheck="false" hidden></textarea>
    <textarea id=${id} name=${name} class="rich-editor-value" data-rich-value maxlength="30000" hidden>${body}</textarea>
    <div class="rich-editor-footer"><span data-rich-count>0자</span><span data-rich-status>서식 입력</span></div>
    ${featuredImage ? mediaLibraryDialog(id + "-media") : ""}
  </div>`;
}
function caseForm(item?: Record<string, unknown>) { const attrs = formAttrs('case', item); return html`<form data-admin-content-form data-type=${attrs.type} data-id=${attrs.id}><div class="editor-note"><strong>공개 전 체크</strong><span>이름·연락처·주소 등 개인을 알아볼 수 있는 정보는 본문과 요약에서 제거해 주세요.</span></div><div class="field-grid"><div class="field"><label for="case-slug">슬러그</label><input id="case-slug" name="slug" value="${String(item?.slug ?? '')}" pattern="[a-z0-9\\-]+" placeholder="example-case" required /><small>영문 소문자, 숫자, 하이픈만 사용할 수 있습니다.</small></div><div class="field"><label for="case-category">분류</label><select id="case-category" name="category">${Object.entries(categoryLabels).map(([value, label]) => html`<option value=${value}${item?.category === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select></div><div class="field"><label for="case-sort">정렬 순서</label><input id="case-sort" name="sortOrder" type="number" min="0" max="1000000" value="${String(item?.sort_order ?? 0)}" required /><small>숫자가 작을수록 먼저 표시됩니다.</small></div><div class="field full"><label for="case-title">제목</label><input id="case-title" name="title" value="${String(item?.title ?? '')}" maxlength="100" required /></div><div class="field full"><label for="case-summary">요약</label><textarea id="case-summary" name="summary" maxlength="300" required>${String(item?.summary ?? '')}</textarea><small>목록 카드에 표시되는 짧은 설명입니다.</small></div><div class="field full"><label for="case-body">본문</label><textarea id="case-body" name="body" maxlength="10000" required>${String(item?.body ?? '')}</textarea></div></div>${adminToggle('published', Boolean(item?.published), tAdmin('홈페이지에 공개'))}${adminToggle('anonymizedConfirmed', Boolean(item?.published), tAdmin('개인정보 및 식별 가능한 사실을 제거했음을 확인합니다.'))}${formActions('case', item)}</form>`; }
function contentForm(type: string, item?: Record<string, unknown>, board = 'notice', customFields: BoardField[] = [], customValues: Record<string, string> = {}, formId = 'admin-content-form') {
  const attrs = formAttrs(type, item);
  if (type === 'faq') return html`<form id=${formId} class="admin-editor-form" data-admin-content-form data-type="faq" data-id=${attrs.id}>${editorFeedback()}<div class="admin-editor-layout"><div class="admin-editor-main"><div class="field"><label for="faq-question">질문</label><input id="faq-question" name="question" value="${String(item?.question ?? '')}" maxlength="200" required /></div><div class="field"><label for="faq-answer">답변</label><textarea id="faq-answer" name="answer" maxlength="3000" required>${String(item?.answer ?? '')}</textarea></div></div><aside class="admin-inspector"><section class="panel editor-status-panel"><div class="editor-status-head"><h3>게시 설정</h3><button class="button" type="submit" form=${formId} data-admin-editor-submit>${item ? tAdmin('변경사항 저장') : tAdmin('등록하기')}</button></div><div class="field"><label for="faq-sort">정렬 순서</label><input id="faq-sort" name="sortOrder" type="number" min="0" max="1000000" value="${String(item?.sort_order ?? 0)}" required /><small>숫자가 작을수록 먼저 표시됩니다.</small></div>${adminToggle('published', !item || Boolean(item.published), tAdmin('홈페이지에 공개'))}</section></aside></div>${formActions('faq', item)}</form>`;
  if (type === 'post') {
    const scheduledValue = item?.scheduled_at
      ? new Date(Number(item.scheduled_at) + 9 * 60 * 60_000).toISOString().slice(0, 16)
      : '';
    const activity = board === 'activity';
    const column = board === 'column';
    const faq = board === 'faq';
    const caseBoard = board === 'case';
    const editorNotice = caseBoard
      ? html`<div class="editor-note editor-note-inline"><strong>개인정보 확인</strong><span>이름·연락처·주소처럼 개인을 식별할 수 있는 정보가 없는지 확인하세요.</span></div>`
      : '';
    const primaryFields = faq
      ? html`<div class="field editor-title-field"><label for="post-title">질문</label><input id="post-title" name="title" value="${String(item?.title ?? item?.question ?? '')}" maxlength="150" placeholder="질문을 입력하세요" required/></div><div class="field editor-body-field"><label for="post-body">답변</label>${postBodyEditor(item?.body ?? item?.answer)}</div>`
      : html`<div class="field editor-title-field"><label for="post-title">제목</label><input id="post-title" name="title" value="${String(item?.title ?? '')}" maxlength="150" placeholder="제목을 입력하세요" required/></div><div class="field editor-excerpt-field"><label for="post-excerpt">${activity ? tAdmin('설명') : tAdmin('요약')}</label><textarea id="post-excerpt" name="excerpt" class="editor-excerpt" maxlength=${activity ? '1000' : '300'} placeholder="${activity ? tAdmin('목록 카드에 보일 활동 설명') : tAdmin('목록과 검색 결과에 보일 짧은 요약')}">${String(item?.excerpt ?? '')}</textarea></div><div class="field editor-body-field"><label for="post-body">본문</label>${postBodyEditor(item?.body)}</div>`;
    const auxiliaryFields = faq
      ? html`<details class="editor-secondary-settings"><summary>목록에 표시할 요약 <span>선택</span></summary><div class="field"><label for="post-excerpt">답변 요약</label><textarea id="post-excerpt" name="excerpt" class="editor-excerpt" maxlength="300">${String(item?.excerpt ?? item?.answer ?? '')}</textarea><small>FAQ 목록에서 질문 아래에 표시할 짧은 답변입니다.</small></div></details>`
      : activity
        ? html`<details class="editor-secondary-settings"><summary>검색 노출 설정 <span>선택</span></summary><div class="field-grid editor-inline-fields"><div class="field"><label for="post-seo-title">검색 제목</label><input id="post-seo-title" name="seo_title" value="${String(item?.seo_title ?? '')}" maxlength="100" placeholder="비우면 게시글 제목을 사용합니다."/><small>검색 결과와 링크 공유에 표시됩니다.</small></div><div class="field"><label for="post-seo-description">검색 설명</label><textarea id="post-seo-description" name="seo_description" maxlength="200" placeholder="비우면 게시글 설명을 사용합니다.">${String(item?.seo_description ?? '')}</textarea><small>검색 결과와 링크 공유에 표시할 간단한 설명입니다.</small></div></div></details>`
        : html`<details class="editor-secondary-settings"><summary>검색·분류 설정 <span>선택</span></summary><div class="field-grid editor-inline-fields"><div class="field"><label for="post-categories">카테고리</label><input id="post-categories" name="categories" value="${String(item?.categories ?? '')}" placeholder="세무 일정, 사무소 안내"/><small>여러 항목은 쉼표로 구분합니다.</small></div><div class="field"><label for="post-tags">태그</label><input id="post-tags" name="tags" value="${String(item?.tags ?? '')}" placeholder="양도소득세, 신고기한"/><small>여러 항목은 쉼표로 구분합니다.</small></div></div><div class="field-grid editor-inline-fields"><div class="field"><label for="post-seo-title">검색 제목</label><input id="post-seo-title" name="seo_title" value="${String(item?.seo_title ?? '')}" maxlength="100"/></div><div class="field"><label for="post-seo-description">검색 설명</label><textarea id="post-seo-description" name="seo_description" maxlength="200">${String(item?.seo_description ?? '')}</textarea></div></div></details>`;
    const statusValue = String(item?.status ?? (activity ? 'published' : 'draft'));
    const scheduleVisible = statusValue === 'scheduled';
    const showTypeField = !activity && !column && !faq && !caseBoard;
    return html`<form id=${formId} class="admin-editor-form" data-admin-content-form data-type="post" data-board=${board} data-id=${attrs.id}>${editorFeedback()}<input type="hidden" name="board" value="${board}"/><div class="admin-editor-layout"><div class="admin-editor-main"><div class="editor-primary-fields">${editorNotice}${primaryFields}</div>${auxiliaryFields}${customFieldInputs(customFields, customValues)}</div><aside class="admin-inspector"><section class="panel editor-status-panel"><div class="field editor-status-field"><div class="editor-status-head"><label for="post-status">상태</label><button class="button" type="submit" form=${formId} data-admin-editor-submit>${item ? tAdmin('변경사항 저장') : tAdmin('등록하기')}</button></div><div class="editor-status-control-row"><select id="post-status" name="status">${Object.entries(postStatusLabels).map(([value, stateLabel]) => html`<option value="${value}"${statusValue === value ? html` selected` : html``}>${tAdmin(stateLabel)}</option>`)}</select>${editorDeleteAction(item, board)}</div>${!item && (activity || caseBoard) ? html`<small>${activity ? tAdmin('새 대외활동은 기본값이 공개입니다.') : tAdmin('새 상담사례는 기본값이 임시저장입니다.')}</small>` : ''}</div>${showTypeField ? html`<div class="field editor-type-field"><label for="post-type">게시물 유형</label><select id="post-type" name="type">${Object.entries(postTypeLabels).map(([value, typeLabel]) => html`<option value="${value}"${String(item?.type ?? 'post') === value ? html` selected` : html``}>${tAdmin(typeLabel)}</option>`)}</select></div>` : html`<input type="hidden" name="type" value="post"/>`}${!activity ? html`<div class="field post-schedule-field" data-schedule-field aria-hidden=${scheduleVisible ? 'false' : 'true'}${scheduleVisible ? '' : ' hidden'}><label for="post-schedule">예약 공개 시각</label><input id="post-schedule" name="scheduled_at" type="datetime-local" value="${scheduledValue}"/><small>예약 상태일 때만 사용합니다.</small></div>` : ''}${editorStatusActions(item, board)}</section><section class="panel"><div class="panel-heading"><h3>게시 정보</h3></div><div class="field"><label for="post-slug">슬러그</label><input id="post-slug" name="slug" value="${String(item?.slug ?? '')}" pattern="[a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ_\\-]+" placeholder="비워 두면 제목으로 자동 생성"/><small>한글, 영문 소문자, 숫자, 하이픈(-), 밑줄(_)을 입력하세요.</small></div></section><section class="panel media-panel"><div class="panel-heading"><h3>미디어</h3><span class="panel-caption">이미지 · PDF</span></div><div class="media-role-block"><div class="media-role-heading"><strong>대표 이미지</strong><span>게시글 카드에 표시</span></div><button class="media-preview-button image-selection-control" type="button" data-rich-media-open="featured" aria-label="대표 이미지 선택"><div class="image-preview-box ${item?.image_key ? "" : "is-empty"}" data-image-preview>${item?.image_key ? html`<img class="image-preview" src=${"/media/" + String(item.image_key)} alt="현재 대표 이미지"/>` : ""}<span class="image-preview-empty">대표 이미지 없음</span></div></button><input id="post-image-key" name="image_key" type="hidden" value="${String(item?.image_key ?? "")}"/><div class="image-panel-actions"><button class="button ghost" type="button" data-image-remove${item?.image_key ? "" : " hidden"}>대표 이미지 제거</button></div><div class="field"><label for="post-image-alt">대체 텍스트</label><input id="post-image-alt" name="image_alt" value="${String(item?.image_alt ?? "")}" maxlength="200"/><small>이미지를 설명하는 텍스트를 입력하세요.</small></div></div><div class="media-role-block media-attachment-role attachment-pdf-control"><div class="media-role-heading"><strong>첨부파일</strong><span data-post-attachment-count>첨부된 파일 없음</span></div><div class="media-attachment-list" data-post-attachment-list><p class="media-attachments-empty">첨부된 파일이 없습니다.</p></div><button class="button ghost media-add-button" type="button" data-rich-media-open="attachment"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>파일 추가</button><small>미디어 라이브러리에서 이미지 선택 · GIF 애니메이션 유지 · PDF도 같은 곳에서 선택</small></div></section></aside></div></form>`;
  }
  return '';
}

function legacyContentForm() {
  // Legacy content pages now redirect to the board editor routes.
  return '';
}

function adminSettingsForm(settings: Record<string, string>, tab: string, enabledIds?: ReadonlySet<string>) {
  if (tab === 'language') {
    const locale = adminLocale();
    return html`${settings.language_saved === '1' ? html`<span data-admin-language-saved hidden></span>` : ''}
      <form method="post" action="/admin/language"><input type="hidden" name="returnTo" value="/admin/settings/language?saved=1"/>
      <section class="settings-section settings-fields-section"><div class="field"><label for="interface-language">관리자 화면 언어</label>
        <select id="interface-language" name="locale"><option value="ko" lang="ko"${locale === 'ko' ? html` selected` : ''}>한국어</option><option value="en" lang="en"${locale === 'en' ? html` selected` : ''}>English</option></select>
      </div></section><div class="form-actions"><button class="button" type="submit">변경사항 저장</button></div></form>`;
  }
  if (tab === 'captcha') {
    const { mode, strength } = accountCaptchaSettings(settings);
    return html`<form data-admin-settings>
      <section class="settings-section settings-fields-section">
        <div class="settings-section-heading"><div><h3>적용 구간</h3><p>자동 입력을 차단할 화면을 선택하세요.</p></div></div>
        <div class="admin-toggle-list">${Object.entries(captchaScopes).map(([id,label]) => adminToggle(captchaScopeKey(id as CaptchaScope), captchaEnabled(settings,id as CaptchaScope), label))}</div>
      </section>
      <section class="settings-section settings-fields-section">
        <div class="settings-section-heading"><div><h3>검증 설정</h3></div></div>
        <div class="field-grid admin-settings-grid">
          <div class="field"><label for="account_captcha_mode">회원가입·주문 검증 방식</label>
            <select id="account_captcha_mode" name="account_captcha_mode">${Object.entries(accountCaptchaModes).map(([value, label]) => html`<option value="${value}"${mode === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select>
            <small>관리자와 회원 로그인에서는 직접 체크해야 검증이 시작됩니다. 회원가입과 주문에서는 선택한 방식에 따라 화면을 열거나 제출할 때 시작됩니다.</small>
          </div>
          <div class="field"><label for="account_captcha_strength">작업증명 강도</label>
            <select id="account_captcha_strength" name="account_captcha_strength">${Object.entries(accountCaptchaStrengths).map(([value, option]) => html`<option value="${value}"${strength === value ? html` selected` : ''}>${tAdmin(option.label)}</option>`)}</select>
            <small>강도가 높을수록 검증 시간이 길어집니다. 걸리는 시간은 기기에 따라 달라집니다.</small>
          </div>
        </div>
      </section>
      <div class="form-actions"><button class="button" type="submit">변경사항 저장</button></div>
    </form>`;
  }
  if (tab === 'media') {
    const policy = mediaPolicyFromSettings(settings);
    const options = mediaPolicyOptions();
    const formatToggles = [
      ['media_allow_jpeg', 'JPG', policy.allowJpeg],
      ['media_allow_png', 'PNG', policy.allowPng],
      ['media_allow_webp', 'WebP', policy.allowWebp],
      ['media_allow_gif', 'GIF (애니메이션 유지)', policy.allowGif],
      ['media_allow_pdf', 'PDF', policy.allowPdf],
    ] as const;
    return html`<form data-admin-settings>
      <section class="settings-section">
        <div class="settings-section-heading"><div><h3>이미지 최적화</h3><p class="muted">WebP가 허용된 경우, JPG·PNG를 변환해 원본보다 작아질 때 적용합니다.</p></div></div>
        ${adminToggle("media_convert_webp", policy.convertToWebp, tAdmin("업로드 시 WebP 변환"))}
        <div class="field-grid admin-settings-grid">
          <div class="field"><label for="media_optimize_max_edge">WebP 리사이즈 기준</label><select id="media_optimize_max_edge" name="media_optimize_max_edge">${options.optimizeMaxEdges.map(value => html`<option value=${value}${policy.optimizeMaxEdge === value ? html` selected` : ''}>긴 변 ${value}px</option>`)}</select><small>JPG/PNG는 이 크기를 넘지 않도록 줄여 WebP 후보를 만들고, 더 작을 때만 사용합니다.</small></div>
          <div class="field"><label for="media_optimize_quality">WebP 품질</label><select id="media_optimize_quality" name="media_optimize_quality">${options.optimizeQualities.map(value => html`<option value=${value}${policy.optimizeQuality === value ? html` selected` : ''}>${Math.round(value * 100)}%${value === 0.82 ? tAdmin(' · 권장') : ''}</option>`)}</select><small>높을수록 선명하지만 파일 용량이 커집니다.</small></div>
        </div>
      </section>
      <section class="settings-section">
        <div class="settings-section-heading"><div><h3>목록 썸네일</h3><p class="muted">미디어 목록과 선택 창에서 빠르게 불러올 작은 이미지를 만듭니다.</p></div></div>
        ${adminToggle("media_generate_thumbnails", policy.generateThumbnails, tAdmin("업로드 시 썸네일 생성"))}
        <div class="field-grid admin-settings-grid"><div class="field"><label for="media_thumbnail_max_edge">썸네일 최대 크기</label><select id="media_thumbnail_max_edge" name="media_thumbnail_max_edge">${options.thumbnailEdges.map(value => html`<option value=${value}${policy.thumbnailMaxEdge === value ? html` selected` : ''}>${value}px</option>`)}</select><small>새로 올리는 정지 이미지에 목록용 썸네일을 만듭니다.</small></div></div>
      </section>
      <section class="settings-section">
        <div class="settings-section-heading"><div><h3>허용 확장자</h3><p class="muted">실제 파일 형식을 서버에서 다시 확인합니다.</p></div></div>
        <div class="admin-toggle-list">${formatToggles.map(([name, label, checked]) => adminToggle(name, checked, tAdmin(label)))}</div>
      </section>
      <section class="settings-section">
        <div class="settings-section-heading"><div><h3>중복 파일</h3><p class="muted">서버에 올라온 파일의 내용으로 SHA-256 해시를 계산해 미디어 목록에 있는 파일과 비교합니다.</p></div></div>
        <div class="field-grid admin-settings-grid"><div class="field"><label for="media_duplicate_policy">중복 파일 처리</label><select id="media_duplicate_policy" name="media_duplicate_policy" aria-describedby="media-duplicate-rule media-duplicate-result"><option value="reuse"${policy.duplicatePolicy === 'reuse' ? html` selected` : ''}>기존 파일 재사용</option><option value="reject"${policy.duplicatePolicy === 'reject' ? html` selected` : ''}>업로드 차단</option></select><small id="media-duplicate-rule">이름이 달라도 내용이 같으면 중복입니다. WebP로 최적화해 올린 경우에는 변환된 파일을 기준으로 비교합니다.</small><small id="media-duplicate-result">재사용하면 기존 파일의 주소를 돌려줍니다. 차단하면 업로드가 취소됩니다. 두 경우 모두 새 파일을 저장하지 않습니다.</small></div></div>
      </section>
      <div class="form-actions"><button class="button" type="submit">변경사항 저장</button><div class="form-message" data-form-message></div></div>
    </form>`;
  }
  const fields = tab === 'contact'
    ? html`<div class="field-grid admin-settings-grid"><div class="field"><label for="kakao_url">카카오톡 채널 URL</label><input id="kakao_url" name="kakao_url" type="url" value="${settings.kakao_url ?? ''}" placeholder="https://pf.kakao.com/..." /><small>카카오톡 상담 버튼에 연결할 주소입니다.</small></div><div class="field"><label for="map_url">지도 URL</label><input id="map_url" name="map_url" type="url" value="${settings.map_url ?? ''}" placeholder="https://map.naver.com/..." /><small>사무소 위치 안내 버튼에 연결할 주소입니다.</small></div></div>`
      : html`<div class="settings-section-heading"><div><h3>고객 연락처</h3><p class="muted">사이트에 표시되는 대표 연락처입니다.</p></div></div><div class="field-grid admin-settings-grid"><div class="field"><label for="phone">전화번호</label><input id="phone" name="phone" value="${settings.phone ?? ''}" placeholder="02-0000-0000" /></div><div class="field"><label for="email">이메일</label><input id="email" name="email" type="email" value="${settings.email ?? ''}" placeholder="office@example.com" /></div><div class="field full"><label for="office_hours">상담 가능 시간</label><input id="office_hours" name="office_hours" value="${settings.office_hours ?? ''}" placeholder="평일 09:00~18:00" /></div></div>`;
  const landingPage = settings[adminLandingSettingKey] === 'inquiries' ? 'forms' : settings[adminLandingSettingKey] ?? '';
  const productMenuTypes = parseStoredProductMenuTypes(settings[productMenuSettingKey]);
  const landingField = tab === 'general' && enabledIds ? html`<section class="settings-section settings-fields-section">
    <div class="field">
      <label for="admin-landing-page">관리자 첫 페이지</label>
      <select id="admin-landing-page" name="${adminLandingSettingKey}" aria-describedby="admin-landing-help">
        <option value="">자동 선택</option>
        ${adminLandingPages
          .filter(page => isAdminLandingPageAvailable(page, enabledIds, productMenuTypes) || page.id === landingPage)
          .map(page => {
            const available = isAdminLandingPageAvailable(page, enabledIds, productMenuTypes);
            return html`<option value="${page.id}"${page.id === landingPage ? html` selected` : ''}>${tAdmin(page.label)}${available ? '' : tAdmin(' · 현재 사용 불가')}</option>`;
          })}
      </select>
      <small id="admin-landing-help">관리자 홈과 일반 로그인에 적용됩니다. 선택한 화면에 접근할 수 없으면 사용 가능한 메뉴가 열립니다.</small>
    </div>
  </section>` : '';
  return html`<form data-admin-settings>${landingField}<section class="settings-section settings-fields-section">${fields}</section><div class="form-actions"><button class="button" type="submit">변경사항 저장</button><div class="form-message" data-form-message></div></div></form>`;
}

export function adminSettingsPage(settings: Record<string, string>, section: typeof adminSettingsSections[number], enabledIds?: ReadonlySet<string>) {
  const { id, label, href, description } = section;
  return adminLayout(tAdmin(label), html`<div class="admin-page admin-settings-page">
    <div class="admin-page-heading"><div><h2>${tAdmin(label)}</h2><p class="muted">${tAdmin(description)}</p></div></div>
    <section class="panel editor-panel settings-panel">${adminSettingsForm(settings, id, enabledIds)}</section>
  </div>`, href);
}

function moduleConfigRow(
  name: 'modules' | 'productMenuTypes',
  id: string,
  label: string,
  enabled: boolean,
  description?: string,
  adminHref?: string,
) {
  const isModule = name === 'modules';
  const dependencies = isModule ? moduleRequirements(id) : [];
  const inputAttributes = isModule ? html` data-module-toggle="true" data-module-label="${tAdmin(label)}" data-module-requires="${dependencies.join(' ')}"` : '';
  return html`<div class="module-card module-toggle module-toggle-row ${enabled ? 'enabled' : 'disabled'}" data-module-row="true">
    <label class="module-toggle-label">
      <span class="module-toggle-copy">
        <strong>${tAdmin(label)}</strong>
        ${description ? html`<small>${tAdmin(description)}</small>` : ''}
        ${dependencies.length ? html`<small>${tAdmin('필요한 기능')}: ${dependencies.map(id => tAdmin(moduleLabel(id))).join(' · ')}</small>` : ''}
      </span>
      <span class="module-toggle-control">
        <input${inputAttributes} aria-label="${tAdmin(label) + (isModule ? tAdmin(' 기능 사용') : tAdmin(' 메뉴 표시'))}" type="checkbox" name="${name}" value="${id}"${enabled ? html` checked` : ''}/>
        <span class="module-state" data-module-state="true" data-state=${enabled ? 'enabled' : 'disabled'}>
          <span class="module-state-label module-state-on">${isModule ? tAdmin('사용 중') : tAdmin('표시 중')}</span>
          <span class="module-state-label module-state-off">${isModule ? tAdmin('사용 안 함') : tAdmin('숨김')}</span>
        </span>
        <span class="module-switch-track" aria-hidden="true"><span class="module-switch-thumb"></span></span>
      </span>
    </label>
    <div class="module-row-action">
      ${enabled && adminHref ? html`<a class="button ghost small module-open-link" href=${adminHref} aria-label="${tAdmin(label) + ' ' + tAdmin('바로가기')}">${tAdmin('바로가기')}</a>` : isModule ? html`<span class="module-ready">비활성화됨</span>` : ''}
    </div>
  </div>`;
}

function featureRows(enabledIds: ReadonlySet<string>, productMenuTypes: readonly string[], menuOrder: readonly string[]) {
  const hidden = new Set<string>([...fixedAdminModules, ...retainedAdminModules]);
  const rows = adminModules.filter(module => !hidden.has(module.id)).flatMap(module => [
    { id: module.id, label: module.label, render: () => moduleConfigRow('modules', module.id, module.label, enabledIds.has(module.id), module.description, module.adminHref) },
    ...(module.id === 'shop' ? configurableProductMenus.map(kind => ({
      id: 'product-' + kind.key, label: kind.label, render: () => moduleConfigRow(
        'productMenuTypes', kind.key, kind.label, productMenuTypes.includes(kind.key),
        kind.description, enabledIds.has('shop') ? productCatalogHref(kind.key) : undefined,
      ),
    })) : []),
  ]);
  // Include disabled features in their normal menu positions so they can be turned back on.
  const sections = navigationSections(true, [], new Set(adminModules.map(module => module.id)), { menuOrder });
  const featureIds = sections.flatMap(section => {
    if (section.id === 'group-home') return [];
    if (section.id === 'group-sales') return ['shop', ...section.items.filter(item => item.id.startsWith('product-')).map(item => item.id === 'product-vod' ? 'lms' : item.id)];
    if (section.id === 'group-settings') return ['operations'];
    return section.items.filter(item => item.id !== 'lms-students').map(item => item.moduleId);
  });
  return inDisplayOrder(rows, [...new Set(featureIds)]);
}

export function displayOrderRows(scope: DisplayOrderScope, enabledIds: ReadonlySet<string>, productMenuTypes: readonly string[], order: string[], menuOrder: string[]): DisplayRow[] {
  if (scope === 'features') return inDisplayOrder(featureRows(enabledIds, productMenuTypes, menuOrder), order);
  return navigationSections(enabledIds.has('shop') && enabledIds.has('lms'), [], enabledIds, { productMenuTypes, menuOrder: order })
    .map(({ id, label, items }) => label ? { id, label, items } : { id, label: items[0].label });
}

function displayOrderList(rows: DisplayRow[], label: string, nested = false): ReturnType<typeof html> {
  return html`<ol class="board-order-list" aria-label="${tAdmin(label)}"${nested ? '' : html` data-board-order-list`}>
    ${rows.map((row, index) => html`<li data-board-order-id="${row.id}">
      <div class="board-order-row">${orderControls(tAdmin(row.label), index, rows.length)}</div>
      ${row.items ? displayOrderList(row.items, row.label, true) : ''}
    </li>`)}
  </ol>`;
}

export function adminModulesPage(enabledIds: ReadonlySet<string> = new Set(adminModules.filter(module => module.enabled).map(module => module.id)), productMenuTypes: readonly string[] = defaultProductMenuTypes, scope?: DisplayOrderScope, stored: Record<string, string> = {}) {
  const order = readDisplayOrder(stored[displayOrderKeys[scope ?? 'features']]);
  const menuOrder = readDisplayOrder(stored[displayOrderKeys.menu]);
  const tabs = [
    ['', '기능 설정'], ['menu', '관리자 메뉴 순서'], ['features', '기능 구성 순서'],
  ] as const;
  const title = tabs.find(([key]) => key === scope)?.[1] ?? '기능 구성';
  const heading = html`<div class="admin-page-heading"><div><h2>기능 구성</h2></div></div>
    <nav class="admin-settings-tabs" aria-label="기능 구성">${tabs.map(([key, label]) => html`<a
      class="admin-settings-tab ${key === (scope ?? '') ? 'is-active' : ''}"
      href="${key ? '/admin/modules?order=' + key : '/admin/modules'}"${key === (scope ?? '') ? html` aria-current="page"` : ''}>${tAdmin(label)}</a>`)}</nav>`;
  if (scope) {
    const rows = displayOrderRows(scope, enabledIds, productMenuTypes, order, menuOrder);
    const defaults = displayOrderIds(displayOrderRows(scope, enabledIds, productMenuTypes, [], menuOrder));
    const hint = scope === 'menu' ? '그룹 전체 또는 그룹 안의 메뉴를 끌거나 화살표로 옮기세요.' : '기본 순서는 관리자 메뉴를 따릅니다. 순서를 따로 저장하면 기능 설정 목록에만 적용됩니다.';
    return adminLayout(tAdmin(title), html`<div class="admin-page admin-modules-page board-order-page">
      ${heading}
      <p class="muted">${tAdmin(hint)}</p>
      <form data-board-order-form data-display-order="${scope}" data-saved-message="${tAdmin('순서를 저장했습니다.')}" data-endpoint="${'/api/admin/modules/order/' + scope}" data-return="/admin/modules">
        <div class="board-order-grid">${displayOrderList(rows, title)}</div>
        <p class="skip" id="board-order-keyboard">손잡이를 선택한 뒤 위아래 화살표 키로 이동할 수 있습니다.</p>
        <span class="skip" role="status" data-board-order-announcement></span>
        <div class="board-order-footer">
          <button class="button ghost" type="button" data-order-reset data-default-order="${defaults.join(' ')}" data-custom-order="${order.length ? 'yes' : 'no'}">순서 초기화</button>
          <span class="muted" data-admin-dirty-state hidden>저장되지 않은 변경사항</span>
          <div class="board-order-footer-actions">
            <button class="button ghost" type="button" data-board-order-cancel>취소</button>
            <button class="button" type="submit" disabled>순서 저장</button>
          </div>
        </div>
      </form>
    </div>`, '/admin/modules');
  }
  return adminLayout(tAdmin('기능 구성'), html`<div class="admin-page admin-modules-page">
    ${heading}
    <p class="muted">기능을 끄면 공개 화면과 관리자 API가 함께 비활성화됩니다. 상품 종류별 스위치는 관리자 메뉴 표시를 설정합니다.</p>
    <section class="panel editor-panel module-config-panel"><form data-admin-modules>
      <div class="module-grid">
        ${inDisplayOrder(featureRows(enabledIds, productMenuTypes, menuOrder), order).map(row => row.render())}
      </div>
      <div class="form-actions"><button class="button" type="submit">기능 구성 저장</button></div>
    </form></section>
  </div>`, '/admin/modules');
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function adminMediaThumbUrl(item: Pick<MediaAssetRow, 'id' | 'storage_key'>) {
  return `/media/${item.storage_key}?variant=thumb&asset=${encodeURIComponent(item.id)}`;
}

export function adminMediaPage(items: MediaAssetRow[], options: ListOptions = {}) {
  const page = options.page ?? 1;
  const total = options.total ?? items.length;
  const pageSize = options.pageSize ?? 30;
  const search = options.search ?? '';
  const mediaType = options.mediaType === 'image' || options.mediaType === 'pdf' ? options.mediaType : '';
  const mediaUsage = options.mediaUsage === 'used' || options.mediaUsage === 'unused' ? options.mediaUsage : '';
  const hasFilters = Boolean(search || mediaType || mediaUsage);
  const policy = options.mediaPolicy ?? defaultMediaPolicy;
  const acceptedTypes = [
    policy.allowJpeg ? 'image/jpeg' : '',
    policy.allowPng ? 'image/png' : '',
    policy.allowWebp ? 'image/webp' : '',
    policy.allowGif ? 'image/gif' : '',
    policy.allowPdf ? 'application/pdf' : '',
  ].filter(Boolean);
  const acceptedLabel = [
    policy.allowJpeg ? 'JPG' : '',
    policy.allowPng ? 'PNG' : '',
    policy.allowWebp ? 'WebP' : '',
    policy.allowGif ? 'GIF (애니메이션 유지)' : '',
    policy.allowPdf ? 'PDF' : '',
  ].filter(Boolean).join(', ') || tAdmin('허용된 형식 없음');
  const uploadDrawer = adminDrawer('media-upload', tAdmin('미디어 추가'), html`<form data-media-library-upload>
    <p class="drawer-form-note">게시물과 페이지에서 사용할 파일을 업로드합니다. 미디어 화면에 파일을 끌어다 놓아도 됩니다.</p>
    <div class="field"><label for="media-library-file">미디어 파일</label><input id="media-library-file" type="file" accept=${acceptedTypes.join(',')} data-media-upload-file required/><small>${tAdmin(acceptedLabel)} · 이미지 최대 ${policy.maxPixels / 1_000_000}MP</small><p class="upload-file-state" data-media-upload-file-name role="status">선택된 파일 없음</p></div>
    <div class="form-actions"><button class="button" type="submit">업로드</button><button class="button ghost" type="button" data-admin-drawer-close>취소</button><div class="form-message" data-form-message role="status"></div></div>
  </form>`, options.mediaUploadOpen === true, '미디어', 'upload');
  return adminLayout(tAdmin('미디어'), html`
    ${adminListHeading(tAdmin('미디어'), tAdmin('게시물, 활동, 상품과 강의에서 함께 사용할 파일을 관리합니다.'), total, html`<a class="button ghost" href="/admin/settings/media">미디어 설정</a><button class="button" type="button" data-admin-drawer-open="media-upload" aria-haspopup="dialog">미디어 추가</button>`)}
    <section class="panel admin-list-panel media-list-panel">
      ${adminListFilters('/admin/media', adminSearchField('media-search', search, tAdmin('파일명 또는 저장 경로 검색'), tAdmin('미디어 검색')), html`<select name="type" aria-label="파일 유형"><option value=""${!mediaType ? html` selected` : ''}>전체 유형</option><option value="image"${mediaType === 'image' ? html` selected` : ''}>이미지</option><option value="pdf"${mediaType === 'pdf' ? html` selected` : ''}>PDF</option></select><select name="usage" aria-label="사용 여부"><option value=""${!mediaUsage ? html` selected` : ''}>전체 사용처</option><option value="used"${mediaUsage === 'used' ? html` selected` : ''}>사용 중</option><option value="unused"${mediaUsage === 'unused' ? html` selected` : ''}>미사용</option></select>`, hasFilters ? '/admin/media' : '')}
      ${items.length ? html`<div class="media-library" data-media-library>${items.map((item) => {
        const name = item.original_name || item.storage_key.split('/').pop() || item.storage_key;
        return html`<article class="media-card">
          <button class="media-card-open" type="button" data-media-select data-id=${item.id} aria-label="${`${name} 미디어 정보 열기`}">
            <span class="media-card-preview">${item.mime_type === 'application/pdf' ? html`<span class="media-card-file-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M6 3.5h8l4 4V20.5H6zM14 3.5v4h4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 13h7M8.5 16h5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><strong>PDF</strong></span>` : html`<img src=${adminMediaThumbUrl(item)} alt="${name}" loading="lazy" decoding="async" fetchpriority="low"${item.width && item.height ? html` width="${item.width}" height="${item.height}"` : ''}/>`}</span>
            <span class="media-card-body"><strong title="${name}">${name}</strong><span>${formatBytes(item.file_size)} · ${item.mime_type === 'application/pdf' ? 'PDF' : item.mime_type.replace('image/', '').toUpperCase()}${item.width && item.height ? ` · ${item.width}×${item.height}` : ''}</span><span class="media-card-status${item.usage_count ? ' is-used' : ''}">${item.usage_count ? `사용 중 · ${item.usage_count}곳` : tAdmin('미사용')}</span></span>
          </button>
          <div class="row-actions"><button class="button ghost small" type="button" data-copy=${`/media/${item.storage_key}`}>주소 복사</button><button class="button ghost small" type="button" data-media-delete data-id="${item.id}" data-title="${item.original_name}" ${item.usage_count ? html`disabled title="사용 중인 곳이 있어 삭제할 수 없습니다." aria-label="사용 중인 미디어는 삭제할 수 없음"` : html`aria-label="미디어 삭제"`}>삭제</button></div>
        </article>`;
      })}</div>` : html`<div class="empty admin-empty media-empty-state"><strong>${hasFilters ? tAdmin('조건에 맞는 미디어가 없습니다.') : tAdmin('업로드한 미디어가 없습니다.')}</strong><p>${hasFilters ? tAdmin('검색어나 필터를 바꾸거나 초기화해 다시 확인해 주세요.') : tAdmin('파일을 이 화면에 끌어다 놓거나 아래 버튼으로 추가하세요.')}</p>${hasFilters ? html`<a class="button ghost small" href="/admin/media">필터 초기화</a>` : html`<button class="button small" type="button" data-admin-drawer-open="media-upload">첫 미디어 추가</button>`}</div>`}
      ${pagination('/admin/media', { page, total, pageSize, q: search, type: mediaType, usage: mediaUsage })}
    </section>
    <aside class="media-detail-drawer" data-media-detail hidden>
      <div class="media-detail-backdrop" data-media-detail-close></div>
      <section class="media-detail-panel" role="dialog" aria-modal="true" aria-labelledby="media-detail-title">
        <header class="media-detail-head"><div><p class="eyebrow">미디어 정보</p><h3 id="media-detail-title" data-media-detail-name>미디어 정보</h3></div><div class="media-detail-head-actions"><button class="button ghost" type="button" data-media-detail-expand aria-pressed="false">전체 화면</button><button class="button ghost" type="button" data-media-detail-close>닫기</button></div></header>
        <div class="media-detail-content"><div class="media-detail-preview" data-media-detail-preview><span class="media-detail-image-placeholder">미리보기를 불러오는 중입니다.</span></div><dl class="media-detail-meta" data-media-detail-meta></dl><section class="media-detail-usages"><div class="panel-heading"><h4>연결된 곳</h4><span data-media-detail-usage-count></span></div><div data-media-detail-usages></div></section></div>
      </section>
    </aside>
    ${uploadDrawer}
  `, '/admin/media');
}

export function adminMediaUploadPage(policy: MediaPolicy = defaultMediaPolicy) {
  const acceptedTypes = [policy.allowJpeg ? 'image/jpeg' : '', policy.allowPng ? 'image/png' : '', policy.allowWebp ? 'image/webp' : '', policy.allowGif ? 'image/gif' : '', 'application/pdf'].filter(Boolean);
  const acceptedLabel = [policy.allowJpeg ? 'JPG' : '', policy.allowPng ? 'PNG' : '', policy.allowWebp ? 'WebP' : '', policy.allowGif ? 'GIF (애니메이션 유지)' : '', 'PDF'].filter(Boolean).join(', ') || tAdmin('허용된 형식 없음');
  return adminLayout(tAdmin('미디어 추가'), html`<div class="admin-breadcrumb"><a href="/admin/media">미디어</a><span aria-hidden="true">/</span><span>미디어 추가</span></div><div class="admin-page-heading"><div><h2>미디어 추가</h2><p class="muted">게시물과 페이지에서 사용할 파일을 업로드합니다.</p></div><a class="button ghost small" href="/admin/media">목록으로</a></div><section class="panel editor-panel media-upload-panel"><form data-media-library-upload><div class="field"><label for="media-library-file">미디어 파일</label><input id="media-library-file" type="file" accept=${acceptedTypes.join(',')} required/><small>${tAdmin(acceptedLabel)} · JPG/PNG는 더 작을 때만 WebP로 최적화 · GIF/WebP/PDF 원본 유지 · 이미지 최대 ${policy.maxPixels / 1_000_000}MP</small></div><div class="form-actions"><button class="button" type="submit">업로드</button><div class="form-message" data-form-message role="status"></div></div></form></section>`,'/admin/media/upload');
}

const auditActionLabels: Record<string, string> = {
  'media.upload': '미디어 업로드',
  'media.delete': '미디어 삭제',
  'media.reuse': '기존 미디어 재사용',
  'inquiry.reply.create': '문의 답변 등록',
  'inquiry.reply.update': '문의 답변 수정',
  'inquiry.status.update': '문의 상태 변경',
  'inquiry.note.update': '내부 메모 수정',
  'case.create_from_inquiry': '상담사례 초안 생성',
  'content.create': '콘텐츠 등록',
  'content.update': '콘텐츠 수정',
  'content.delete': '콘텐츠 삭제',
  'board.field.create': '게시판 필드 추가',
  'board.field.update': '게시판 필드 수정',
  'board.field.disable': '게시판 필드 사용 중지',
  'board.field.reorder': '게시판 필드 순서 변경',
  'settings.update': '설정 변경',
  'admin.password.update': '비밀번호 변경',
  'user.account.update': '회원 정보 변경',
  'user.account.security': '회원 로그인 및 인증 변경',
  'user.status.update': '회원 상태 변경',
  'user.note.update': '회원 메모 변경',
  'user.sessions.revoke': '회원 세션 종료',
  'post.revision.restore': '게시물 버전 복원',
  'product.create': '상품 등록',
  'product.update': '상품 수정',
  'course.create': '강의 등록',
  'course.update': '강의 수정',
  'lesson.create': '차시 등록',
  'lesson.update': '차시 수정',
  'lesson.delete': '차시 삭제',
};

const auditTargetLabels: Record<string, string> = {
  board: '게시판',
  post: '게시물',
  inquiry: '문의',
  media: '미디어',
  member: '회원',
  user: '회원',
  admin: '관리자 계정',
  settings: '설정',
};

function auditTargetLabel(item: AuditLogRow) {
  return `${auditTargetLabels[item.target_type] ?? item.target_type} ${item.target_id}`;
}

export function adminAuditPage(items: AuditLogRow[], options: ListOptions = {}) {
  const page=options.page??1,total=options.total??items.length,pageSize=options.pageSize??30;
  return adminLayout(tAdmin('작업 기록'), html`${adminListHeading(tAdmin('작업 기록'), tAdmin('관리자에서 변경한 주요 작업을 최근 순서로 확인합니다.'), total)}<section class="panel admin-list-panel">${items.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">작업</th><th>대상</th><th>관리자</th><th>처리 시각</th></tr></thead><tbody>${items.map(item => html`<tr><td data-label="작업" class="admin-title-cell"><strong>${tAdmin(auditActionLabels[item.action] ?? item.action)}</strong><small class="code-small">원본 코드 · ${item.action}</small></td><td data-label="대상"><strong>${tAdmin(auditTargetLabel(item))}</strong><small class="code-small">원본 대상 · ${item.target_type} · ${item.target_id}</small></td><td data-label="관리자">${item.actor_id}</td><td data-label="처리 시각">${adminDateFrom(item.created_at)}</td></tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>기록된 관리자 작업이 없습니다.</strong><p>새로운 변경부터 이곳에 안전하게 기록됩니다.</p></div>`}${pagination('/admin/activity',{page,total,pageSize})}</section>`,'/admin/activity');
}

export function formatDate(value: number) { return new Intl.DateTimeFormat(adminFormatLocale(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(new Date(value)); }
