import { adminHtml as html } from './admin/locale.ts';
import { raw } from 'hono/html';

import { adminModules, adminNavigation, type AdminNavigationChild, type AdminNavigationItem } from './admin/modules.ts';
import { siteConfig } from './site-config.ts';
import { sanitizeRichText } from './modules/posts/rich-text.ts';
import type { ActivityRow, AuditLogRow, InquiryListRow, InquiryRow, InquiryStatus, MediaAssetRow } from './types.ts';
import type { BoardRow } from './modules/posts/boards.ts';
import { fieldOptionLabel, fieldOptions, fieldValueMap, type BoardField } from './modules/posts/fields.ts';
import { defaultMediaPolicy, mediaPolicyFromSettings, mediaPolicyOptions, type MediaPolicy } from './admin/media.ts';

type PageOptions = {
  active?: string;
  description?: string;
  phone?: string;
  kakaoUrl?: string;
};

let currentAdminModuleIds: ReadonlySet<string> | undefined;

export function renderAdminPage<T>(enabledIds: ReadonlySet<string>, render: () => T): T {
  const previous = currentAdminModuleIds;
  currentAdminModuleIds = enabledIds;
  try {
    return render();
  } finally {
    currentAdminModuleIds = previous;
  }
}

const nav = [
  ['/', '홈'],
  ['/cases', '상담사례'],
  ['/services', '업무분야'],
  ['/inquiry', '상담 문의'],
  ['/faq', '자주 묻는 질문'],
  ['/activities', '대외활동'],
  ['/office', '사무소소개'],
] as const;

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
    label: new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(date),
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

function brand() {
  return html`<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>
    <span><strong>세무사 이재홍 사무소</strong><small>양도·상속과 사업자 세무 상담</small></span>`;
}

const ADMIN_ICON_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADQAAAA2CAYAAACIsLrgAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAabSURBVGhDzZk/jFVFFMa/My+70MCyBFZFJCEsCmsw8U8oQCuiwWBlbLSgwNhvYYh2NoZOiQUkEEqwozLRhFgZGoIx0UTNgtlg0EIXsyw0y/LusTjnzJyZe+97b1+WfXs2s/fOzJmZ7zdnZt5999Hk03sZ/YxaMy3Wz6f/kJnPIO7qFMrizMi02U0p1Je3+TRZ6d/UzpU3VddMHOpAsZ+mgXoIKKsGTT07KcqpHxwVQGT/GjrzZeW42QBlRVvq4d5YWZRlfskEKLZpaFhmWwckgAPANGAK9fZN3dYKXb4sAhCkwNe0dF4WqPjsj1aZ3F8dss/4/t7Vh9y7raMGCBUFEBhBE0kiS6FIWm5+2g5+MtrgGsHcvWbdHipg4o0MIBAAkQkx8UE3q6Wg3TYtKS0v2jC5/hAUDgmuBItWh9IIOWcP46KBOKOleBVKdaG9k/obuGtrYLDIZWANOmPGn3KlA8ssCYgslSgmQliZa1cKriXfh7aNZQanYAoHXR2DRIsmn9knbaywAEli9UoEGt+GsPsd0NRRhIkDwKYdOttDGFfA8gKq+7+D/7mO6u434EeLAHN6RGC5EqSMGQD5+tQdTe7ap9kmmBwEADoHZ9HZ/+HwAP2MK3RvXUL3t7Oaz8H6QSlQG4wmAmjLNDqvnkGYmJGWT9iq+7+i++On4Ae3VayK7wMlh0IbDCnM1mmMHbm4bjAAECZmMHbkImjrtM5r0tS8r+QSesJAOuq8cgbYPOXHWx/bPCVjOy39oEI7DAEU0Dk4u66RKS1MzKBzcDZ9RLRBmX87DIHGJ9GZPuX7H4l1pk+BxicbNRqURSnUYRDz4dkTT+40W41REC0NGg3Kll790cccQaCnjqTqEZtoKSbeNOs9ERASaQ4DBIStL7gGozXR4p4PSTW7KCE++hQgQkvyBLCGduww8O5h4MTzZc0AtmlHfKasgUGzdiikAnEio1/j/fPZSeDcSeCL42XNAEYiNUFZhBDzDHJLzsPE/EazJo1+T0nsVHvuwGscnbWw+N0r02q1oltVe/KU33iWdNVXklx1D3li991no1mmrdQtLvqSpDRPvpGsRVcsohSh2nLjhoajtuIba33Z2aEg1S6kzRMxcotz3bQl4qFQqi/zG828vp4RQqrwX5qGtT3A6ztd/gCwyWWHM78VCn2adcd2UVM2GNR2AudOA3dOA5dOAse0ePYtYI/e/3nX+a/KmrTlOgPcFyS2m6Ylugqb2i7RmNgLXP4KuPMl8Ik9vz0Erl4tGgxo8QxwWuWSKtKSa4Ifxv4F3jsHfH9P8wHYNCa3y/eA85eB895/GOuhlSafe4lJHymYOvFtJlHA2NvXS/9V2aFDwAcvAxMA5n4Czv5SeqzOVr49CuYKQAVwBeIuwJyX9QQ6/sOaP3EPbVxh5bs3+gL1VvvI1s0GsAG1JCB7nepeq1ZLt1NmxJZpadBqFuIbSABkN/KCErxwI3MepfHCjeytsGmVS6rQCHnUhM9/XZOX6aM2rkRLY2jyMBV7KOIL0MoiqvkrucsIrJq/Al5ZFH3UBJWyIYXLO6b77twF8NKcNVt346U5dOcutOrL8vKy3hmzrE31kTXL6P78ObC8kLmuiy0vyNis+1yTaDQoM6mMEeLoEFvJ2Q4GP5zH45sfo1rHSFVLc3h882Pww3nVVLmfTkSraE55AKDJ3S+y/zCNL0i0LJVLXdj/ETp7339yH7hcoTv/NapbF/WordIHZ/xArTRqXYFhmXh5Utg9kwOBAP0Z3t74J6CODDq2DWHXm6AdryFs2QeMbx8ekCvg0X+oHvwBXriJ6u9rwMqi1nUdkApmgZJVlSAlSBGIimjYayxN5KG0ngU8TQL0qk++bV/hbdnYcmEkcVyByD4EJS/ltvx9dHzUUn8yrdppTMzSEBVAbjZiYpDODPtBnRCgmwaMSWbc+jBhESaKczBg1ZBgcq02U9JfKB38RkuniauLghGh6mC5sBxCrh4kwgCuv3KCmzVavZmeclqXCU95AWAAuQiLFMWZ74K5q2Lt6lOqs/1B6LZERseMY4umHNQwJE9pyXliW2I2M/WOBSpfPgJmKQHmKQFYyiMpwEmw3Kd9k2sUH6XSS1py3AxWh7LOy2hpqpoAC4Cq3i5bsraUHUwjCCuJ+6nfnbVGmqDibClUOjKt47SM8oj5+zLlfnEJuj6hY3mYPHKq1TTrPTMQKDr48OVQtvziSRNnMEUu2yeVCa8nrvL9ZZHwfaYxZJk1wjjNpDAgxv9VUG8a9c9d1gAAAABJRU5ErkJggg==';

export function adminFavicon() {
  return html`<link rel="icon" type="image/png" sizes="52x54" href=${ADMIN_ICON_DATA_URL} />`;
}

function adminBrand() {
  return html`<img class="admin-brand-symbol" src=${ADMIN_ICON_DATA_URL} width="36" height="37" alt="" aria-hidden="true"/><span class="admin-brand-copy"><strong>${siteConfig.adminTitle}</strong></span>`;
}

const adminNavIconPaths: Record<string, string> = {
  dashboard: '<path d="M3.5 9.5 10 4l6.5 5.5"/><path d="M5.5 8.5V16h9V8.5"/><path d="M8 16v-4h4v4"/>',
  boards: '<rect x="3.5" y="3.5" width="13" height="13" rx="2"/><path d="M6.5 7h7M6.5 10h7M6.5 13h4.5"/>',
  media: '<rect x="3.5" y="4.5" width="13" height="11" rx="2"/><circle cx="7.2" cy="8" r="1"/><path d="m5.5 14 3.2-3 2.4 2 1.8-1.7 2.1 2.7"/>',
  users: '<circle cx="10" cy="7" r="2.8"/><path d="M4 16.5c.7-2.4 2.7-3.8 6-3.8s5.3 1.4 6 3.8"/>',
  inquiries: '<path d="M4 5.5h12v7.5H8l-4 3v-3H4z"/><path d="M7 8.5h6M7 11h4"/>',
  shop: '<path d="M4 7h12l-1 9H5L4 7Z"/><path d="M7 7a3 3 0 0 1 6 0"/>',
  'shop-products': '<path d="M4 5h12v11H4z"/><path d="M7 8h6M7 11h4"/>',
  'shop-orders': '<path d="M4 4.5h12v11H4z"/><path d="M7 8h6M7 11h6M7 14h3"/>',
  'shop-operations': '<circle cx="10" cy="10" r="6.5"/><path d="M10 6.5v3.8l2.5 1.5"/>',
  'shop-settings': '<path d="M8.7 3.3h2.6l.5 2a5.8 5.8 0 0 1 1.3.8l1.9-.7 1.3 2.2-1.5 1.4a5.5 5.5 0 0 1 0 1.6l1.5 1.4-1.3 2.2-1.9-.7a5.8 5.8 0 0 1-1.3.8l-.5 2H8.7l-.5-2a5.8 5.8 0 0 1-1.3-.8l-1.9.7-1.3-2.2 1.5-1.4a5.5 5.5 0 0 1 0-1.6L3.7 7.6 5 5.4l1.9.7a5.8 5.8 0 0 1 1.3-.8l.5-2Z"/><circle cx="10" cy="10" r="2.3"/>',
  lms: '<path d="m3.5 6 6.5-2.7L16.5 6 10 8.7 3.5 6Z"/><path d="M5.5 8v4.5c2.5 1.8 6.5 1.8 9 0V8"/>',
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
    ? html`<span class="${`admin-nav-count is-${tone}`}" data-admin-nav-count=${key}><!-- shop-nav-count:${key} --></span>`
    : '';
}

function adminChildIsActive(itemId: string, child: AdminNavigationChild, activePath: string, activeSearch: URLSearchParams) {
  if (child.kind === 'section' || child.kind === 'subsection') return false;
  if (child.group !== undefined) return activePath === child.match && (activeSearch.get('group') ?? '') === child.group;
  if (child.status !== undefined) return activePath === child.match && (activeSearch.get('status') ?? '') === child.status;
  if ((itemId === 'shop' || itemId === 'shop-products') && child.match === '/admin/shop') {
    return activePath === '/admin/shop' || activePath.startsWith('/admin/shop/products/');
  }
  if (child.exact) return activePath === child.match && !activeSearch.get('status') && !activeSearch.get('group');
  if (itemId !== 'boards') return activePath === child.match || activePath.startsWith(`${child.match}/`);
  if (child.match === '/admin/boards') return activePath === '/admin/boards' || /^\/admin\/boards\/[^/]+(?:\/\d+)?$/.test(activePath);
  if (child.match === '/admin/boards/new') return activePath === child.match;
  if (child.match === '/admin/boards/settings') return activePath === child.match || /^\/admin\/boards\/[^/]+\/settings$/.test(activePath);
  return activePath === child.match || activePath.startsWith(`${child.match}/`);
}

function adminSubnav(itemId: string, children: AdminNavigationChild[], activePath: string, activeSearch: URLSearchParams) {
  return raw(children.map((child) => {
    if (child.kind === 'section') return String(html`<div class="admin-subnav-section"><span>${child.label}</span>${adminNavCount(child.countKey, child.countTone)}</div>`);
    if (child.kind === 'subsection') return String(html`<div class="admin-subnav-subsection">${child.label}</div>`);
    const active = adminChildIsActive(itemId, child, activePath, activeSearch);
    const classes = ['admin-subnav-link', child.nested ? 'is-nested' : '', active ? 'is-active' : ''].filter(Boolean).join(' ');
    const statusAttribute = child.status
      ? html` data-admin-nav-status=${child.status}`
      : '';
    const groupAttribute = child.group
      ? html` data-admin-nav-group-key=${child.group}`
      : '';
    return String(html`<a data-admin-nav-link data-module-id=${child.moduleId}${statusAttribute}${groupAttribute} class=${classes} href=${child.href} aria-current=${active ? 'page' : undefined}><span>${child.label}</span>${adminNavCount(child.countKey, child.countTone)}</a>`);
  }).join(''));
}

function adminNavigationForRender() {
  const shop = adminNavigation.find((item) => item.id === 'shop');
  if (!shop) return adminNavigation;

  const grouped: Record<'products' | 'orders' | 'settings', AdminNavigationChild[]> = {
    products: [],
    orders: [],
    settings: [],
  };
  let currentGroup: keyof typeof grouped | undefined;
  const sectionGroups: Record<string, keyof typeof grouped> = {
    '상품 관리': 'products',
    '주문 관리': 'orders',
    '쇼핑몰 설정': 'settings',
  };
  for (const child of shop.children ?? []) {
    if (child.kind === 'section') {
      currentGroup = sectionGroups[child.label];
      continue;
    }
    if (!currentGroup || child.kind === 'subsection' || child.label === '요청 처리') continue;
    grouped[currentGroup].push({ ...child, nested: false });
  }

  const shopItems: AdminNavigationItem[] = [
    {
      id: 'shop-products',
      label: '상품 관리',
      href: '/admin/shop',
      match: '/admin/shop/products',
      moduleId: 'shop',
      dividerBefore: shop.dividerBefore,
      children: grouped.products,
    },
    {
      id: 'shop-orders',
      label: '주문 관리',
      href: '/admin/shop/orders',
      match: '/admin/shop/orders',
      moduleId: 'shop',
      children: grouped.orders,
    },
    {
      id: 'shop-settings',
      label: '쇼핑몰 설정',
      href: '/admin/shop/settings',
      match: '/admin/shop/settings',
      moduleId: 'shop',
      children: grouped.settings.map((child) => child.label === '쇼핑몰 설정' ? { ...child, label: '기본 설정' } : child),
    },
  ];
  return adminNavigation.flatMap((item) => item.id === 'shop' ? shopItems : [item]);
}

function adminNavigationMarkup(
  items: AdminNavigationItem[],
  activePath: string,
  activeSearch: URLSearchParams,
  enabledIds: ReadonlySet<string>,
  isActive: (id: string, match: string) => boolean,
) {
  return raw(items.filter((item) => enabledIds.has(item.moduleId)).map((item) => {
    const childActive = (child: AdminNavigationChild) => adminChildIsActive(item.id, child, activePath, activeSearch);
    const activeItem = item.children?.length
      ? isActive(item.id, item.match) || item.children.some(childActive)
      : isActive(item.id, item.match);
    const open = Boolean(item.children?.length && activeItem);
    const submenuId = `admin-subnav-${item.id}`;
    const parentCount = item.id === 'shop-orders' ? adminNavCount('actionable', 'danger') : '';
    return String(html`<div class="admin-nav-group ${item.dividerBefore ? 'divider-before' : ''} ${open ? 'is-open' : ''}" data-admin-nav-group data-module-id=${item.moduleId}>${item.children?.length ? html`<button class="admin-nav-parent admin-nav-toggle ${activeItem ? 'is-active' : ''}" type="button" data-admin-nav-toggle data-module-id=${item.moduleId} aria-expanded=${open ? 'true' : 'false'} aria-controls=${submenuId}>${adminNavIcon(item.id)}<span>${item.label}</span>${parentCount}<span class="admin-nav-chevron-wrap">${adminChevron()}</span></button>` : html`<a class="admin-nav-parent ${activeItem ? 'is-active' : ''}" data-admin-nav-link data-module-id=${item.moduleId} href=${item.href} aria-current=${activeItem ? 'page' : undefined}>${adminNavIcon(item.id)}<span>${item.label}</span></a>`}${item.children?.length ? html`<div class="admin-subnav" id=${submenuId} data-admin-subnav>${adminSubnav(item.id, item.children, activePath, activeSearch)}${item.id === 'boards' ? html`<!-- admin-board-post-links -->` : ''}</div>` : ''}</div>`);
  }).join(''));
}

export function layout(title: string, body: ReturnType<typeof html>, options: PageOptions = {}) {
  const description =
    options.description ?? '집을 팔거나 상속을 준비할 때 필요한 세금 상담과 사업자 기장을 안내합니다.';
  return html`<!doctype html>
    <html lang="ko">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>${title} | 세무사 이재홍 사무소</title>
        <meta name="description" content="${description}" />
        <link rel="stylesheet" href="/assets/site.css?v=20260930-5" />
        <script src="/assets/site.js?v=20260924-3" defer></script>
      </head>
      <body>
        <a class="skip" href="#main">본문 바로가기</a>
        <header class="header">
          <div class="container header-row">
            <a class="brand" href="/" aria-label="세무사 이재홍 사무소 홈">${brand()}</a>
            <button class="menu-button" type="button" data-menu aria-label="메뉴 열기" aria-expanded="false">☰</button>
            <nav class="nav" aria-label="주요 메뉴" data-nav>
              ${nav.map(([href, label]) => html`<a href=${href} aria-current=${options.active === href ? 'page' : undefined}>${label}</a>`)}
            </nav>
            <a class="header-cta" href="/inquiry">온라인 상담</a>
          </div>
        </header>
        <main id="main">${body}</main>
        <footer class="footer">
          <div class="container footer-grid">
            <div>
              <a class="brand" href="/">${brand()}</a>
              <p>서울시 성동구 광나루로 303-1 1층 · 성동세무서 옆 건물</p><p data-contact-details hidden></p>
            </div>
            <div class="footer-links">
              <div class="footer-menu"><a href="/notices">사무소 소식</a><a href="/terms">이용약관</a><a href="/privacy">개인정보처리방침</a></div>
              <a class="footer-credit" href="https://joripspace.com/" target="_blank" rel="noopener">Powered by JoripSpace</a>
            </div>
          </div>
        </footer>
        <!-- 모바일 하단 상담 바 임시 비활성화
        <nav class="mobile-actions" aria-label="빠른 상담">
          ${options.phone
            ? html`<a href=${`tel:${options.phone}`}><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.2 3.5 8 7.3 6.6 8.7a9.6 9.6 0 0 0 4.7 4.7l1.4-1.4 3.8 1.8-.6 2.6c-.2.6-.7 1-1.3 1C8.3 17.1 2.9 11.7 3.1 5.4c0-.6.4-1.1 1-1.3z"/></svg><span>전화 상담</span></a>`
            : html`<a class="disabled" aria-disabled="true" data-phone-action><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.2 3.5 8 7.3 6.6 8.7a9.6 9.6 0 0 0 4.7 4.7l1.4-1.4 3.8 1.8-.6 2.6c-.2.6-.7 1-1.3 1C8.3 17.1 2.9 11.7 3.1 5.4c0-.6.4-1.1 1-1.3z"/></svg><span>전화 준비중</span></a>`}
          ${options.kakaoUrl
            ? html`<a href=${options.kakaoUrl} rel="noopener"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.8c-3.9 0-7 2.4-7 5.4 0 1.9 1.2 3.5 3.1 4.5l-.6 2.6 3-1.8c.5.1 1 .1 1.5.1 3.9 0 7-2.4 7-5.4s-3.1-5.4-7-5.4z"/></svg><span>카카오톡</span></a>`
            : html`<a class="disabled" aria-disabled="true" data-kakao-action><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.8c-3.9 0-7 2.4-7 5.4 0 1.9 1.2 3.5 3.1 4.5l-.6 2.6 3-1.8c.5.1 1 .1 1.5.1 3.9 0 7-2.4 7-5.4s-3.1-5.4-7-5.4z"/></svg><span>카카오 준비중</span></a>`}
          <a href="/inquiry"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16h12"/><path d="m12.8 3.7 2.5 2.5-7.6 7.6-3.2.7.7-3.2z"/></svg><span>온라인 문의</span></a>
        </nav>
        -->
        ${options.active !== '/inquiry'
          ? html`<a class="inquiry-fab" href="mailto:princetax@naver.com" aria-label="온라인 문의"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12.8 3.7 2.5 2.5-7.6 7.6-3.2.7.7-3.2z"/><path d="m11.4 5.1 2.5 2.5"/><path d="M4 16h12"/></svg><span>온라인 문의</span></a>`
          : ''}
      </body>
    </html>`;
}

function pageTitle(eyebrow: string, title: string, description = '') {
  return html`<section class="page-title"><div class="container"><p class="eyebrow">${eyebrow}</p><h1>${title}</h1>${description ? html`<p>${description}</p>` : ''}</div></section>`;
}

const activityLabels: Record<string, string> = { lecture: '강의', publication: '출판', column: '칼럼', award: '수상·위촉' };

function activityDate(value: string | null) {
  return value ? value.replaceAll('-', '.') : '';
}

function byRecentActivity(a: ActivityRow, b: ActivityRow) {
  return String(b.event_date ?? '').localeCompare(String(a.event_date ?? '')) || b.id - a.id;
}

function lectureFigure(item: ActivityRow) {
  return html`<figure class="lecture-figure"><img src=${`/media/${item.image_key}`} alt="${item.title}" loading="lazy" /><figcaption>${item.event_date ? html`<time datetime=${item.event_date}>${activityDate(item.event_date)}</time>` : ''}<strong>${item.title}</strong>${item.summary ? html`<span>${item.summary}</span>` : ''}</figcaption></figure>`;
}

export function homePage(activities: ActivityRow[]) {
  const byCategory = (category: string) => activities.filter((item) => item.category === category);
  const lectures = byCategory('lecture').filter((item) => item.image_key).sort(byRecentActivity);
  const books = byCategory('publication').filter((item) => item.image_key).sort((a, b) => String(a.event_date ?? '').localeCompare(String(b.event_date ?? '')));
  const counts = (['lecture', 'publication', 'column', 'award'] as const)
    .map((category) => ({ category, count: byCategory(category).length }))
    .filter((entry) => entry.count > 0);
  const [latest, ...recent] = lectures;
  const firstBook = books[0]?.event_date?.slice(0, 4);
  const lastBook = books[books.length - 1]?.event_date?.slice(0, 4);
  return layout(
    '홈',
    html`<div class="home">
      <section class="home-hero">
        <div class="container home-hero-grid">
          <div class="home-hero-copy">
            <p class="home-place">서울 성동구 광나루로 · 성동세무서 옆</p>
            <h1>집을 팔거나 상속을 앞두고,<br />세금이 걱정되시나요?</h1>
            <p class="home-lead">양도소득세 실무서를 함께 쓰고 세무사들에게 강의하는 세무사가 직접 살펴봅니다. 취득 과정과 보유 기간, 가족관계에 따라 필요한 자료와 신고 준비를 함께 확인해 보세요.</p>
            <div class="home-actions"><a class="home-button" href="/inquiry">상담 문의하기</a><a class="home-more" href="/inquiry/check">접수한 문의 확인</a></div>
          </div>
          ${latest ? html`<a class="home-hero-photo" href="/activities?type=lecture" aria-label="최근 강의 사진 모두 보기">${lectureFigure(latest)}</a>` : ''}
        </div>
      </section>
      ${counts.length ? html`<section class="home-section home-work" id="activities" aria-labelledby="home-work-title">
        <div class="container">
          <div class="home-work-head">
            <div><h2 id="home-work-title">강의와 집필</h2><p>세무사 보수교육과 세무서·세무사회 특강에서 양도소득세 실무를 강의하고, ${firstBook ? `${firstBook}년부터 ` : ''}매년 양도소득세 실무 교재를 함께 집필하고 있습니다.</p></div>
            <ul class="home-counts">${counts.map(({ category, count }) => html`<li><a href=${`/activities?type=${category}`}><strong>${count}</strong><span>${activityLabels[category]}</span></a></li>`)}</ul>
          </div>
          ${recent.length ? html`<ul class="home-lectures">${recent.slice(0, 6).map((item) => html`<li><a href="/activities?type=lecture">${lectureFigure(item)}</a></li>`)}</ul>
          <a class="home-more" href="/activities?type=lecture">강의 ${lectures.length}건 모두 보기</a>` : ''}
          ${books.length ? html`<div class="home-books">
            <div class="home-books-head"><h3>양도소득세 실무서</h3><p>${firstBook && lastBook && firstBook !== lastBook ? `${firstBook}–${lastBook}년판 · ` : ''}한국세무사회 세무연수원 교재</p><a class="home-more" href="/activities?type=publication">출판 전체</a></div>
            <ol class="home-book-list">${books.map((item) => html`<li><img src=${`/media/${item.image_key}`} alt="${item.title}" loading="lazy" /><span>${item.event_date?.slice(0, 4) ?? item.title}</span></li>`)}</ol>
          </div>` : ''}
        </div>
      </section>` : ''}
      <section class="home-section home-paper" aria-labelledby="home-profile-title">
        <div class="container home-split">
          <div class="home-split-head"><h2 id="home-profile-title">대표 세무사 이재홍</h2><p>양도·상속 세금은 대표 세무사가 직접 검토하고, 기장은 25년 이상 경력의 실장급 직원이 관리합니다.</p><a class="home-more" href="/office">사무소 소개</a></div>
          <dl class="home-ledger">
            <div><dt>집필</dt><dd>양도소득세 실무서 공동 저자<span>안수남 외 2인</span></dd></div>
            <div><dt>교육</dt><dd>한국세무사회 세무연수원 교수</dd></div>
            <div><dt>위원</dt><dd>서울지방세무사회 연수위원·조세제도연구위원</dd></div>
            <div><dt>심사</dt><dd>성동세무서 국세심사위원 역임</dd></div>
            <div><dt>학위</dt><dd>서울시립대학교 세무전문대학원 석사<span>세무회계</span></dd></div>
          </dl>
        </div>
      </section>
      <section class="home-section" aria-labelledby="home-services-title">
        <div class="container home-split">
          <div class="home-split-head"><h2 id="home-services-title">주요 업무분야</h2><p>집을 팔 때, 상속이 시작됐을 때, 사업을 운영할 때 필요한 세금 신고를 돕습니다.</p><a class="home-more" href="/services">업무분야 전체</a></div>
          ${serviceList()}
        </div>
      </section>
      <section class="home-closing">
        <div class="container home-closing-row">
          <div><h2>집을 팔기 전, 상속 신고 전에<br />먼저 물어보세요.</h2><p>양도소득세 실무서를 쓰고 세무사들을 가르치는 대표 세무사가 직접 답변합니다.</p></div>
          <div class="home-actions"><a class="home-button inverse" href="/inquiry">내 상황 문의하기</a></div>
        </div>
      </section>
    </div>`,
    { active: '/' },
  );
}

function serviceList() {
  return html`<ol class="home-services">
    <li><a href="/services/capital-gains"><h3>양도소득세</h3><p>집·상가·토지를 팔 때 예상 세금과 신고에 필요한 근거를 정리합니다.</p><span class="home-topics">주택 · 상가·오피스텔 · 비사업용 토지 · 재개발·재건축 · 부담부증여 · 수용·협의매수</span></a></li>
    <li><a href="/services/inheritance-gift"><h3>상속세·증여세</h3><p>재산 평가와 상속인별 분배를 살피고, 상속받은 자산을 팔 때의 양도소득세까지 함께 검토합니다.</p><span class="home-topics">상속재산 조회 · 감정평가 · 사전 증여 검토 · 상속 후 양도</span></a></li>
    <li class="home-service-pair"><h3>사업자 기장</h3><p>매출·매입 자료와 비용 증빙을 정리하고 부가세·소득세·법인세 신고와 급여 원천징수를 챙깁니다.</p><span class="home-pair-links"><a href="/services/bookkeeping#individual">개인사업자</a><a href="/services/bookkeeping#corporate">법인사업자</a></span></li>
  </ol>`;
}

export function casesPage(cases: Array<Record<string, unknown>>) {
  const hasCases = cases.length > 0;
  return layout(
    '상담사례',
    html`${pageTitle('상담 주제', '상담사례', hasCases ? '집을 팔거나 상속을 준비할 때 어떤 점을 확인했는지 살펴보세요.' : '내 상황에 맞는 세금 상담이 필요하신가요?')}
      <div class="container"><div class="chips" aria-label="상담사례 분류"><button class="chip active" data-case-filter="all">전체</button>${Object.entries(categoryLabels).map(([key,label])=>html`<button class="chip" data-case-filter=${key}>${label}</button>`)}</div></div>
      <section class="section cases-section"><div class="container content-with-aside"><div><div class="toolbar"><div class="search"><label class="skip" for="case-search">상담사례 검색</label><input id="case-search" data-case-search placeholder="제목과 내용 검색" /><button type="button">검색</button></div><select aria-label="정렬"><option>최신순</option></select></div><div class="grid cols-3" data-case-list>${hasCases ? cases.map(caseCard) : html`<div class="empty case-empty"><strong>아직 공개된 상담사례가 없습니다.</strong><p>집을 팔거나 상속을 준비하며 궁금한 점이 있다면 문의해 주세요.</p><a class="button" href="/inquiry">상담 문의하기</a></div>`}</div></div><aside class="aside"><div class="cta-panel"><h3>내 상황은 어떻게 살펴봐야 할까요?</h3><a class="button" href="/inquiry">상담 문의하기</a></div><div class="cta-panel"><h3>같은 세금, 내 경우도 같을까요?</h3><p>같은 세목이라도 보유기간, 자산 종류, 가족관계와 거래 과정에 따라 판단이 달라질 수 있습니다.</p></div></aside></div></section>`,
    { active: '/cases' },
  );
}

function caseCard(item: Record<string, unknown>) {
  return html`<a class="card case-card" href=${`/cases/${encodeURIComponent(String(item.slug))}`} data-category=${String(item.category)} data-search="${`${item.title} ${item.summary}`.toLowerCase()}"><div class="card-body"><div class="meta"><span class="tag">${categoryLabels[String(item.category)] ?? item.category}</span></div><h3>${String(item.title)}</h3><p>${String(item.summary)}</p></div></a>`;
}

export function caseDetailPage(item: Record<string, unknown>) {
  return layout(String(item.title), html`${pageTitle('상담사례', String(item.title), String(item.summary))}<section class="section"><div class="container prose"><p><span class="tag">${categoryLabels[String(item.category)] ?? item.category}</span></p><div class="message-box rich-content">${raw(sanitizeRichText(String(item.body)))}</div><div class="notice">이 사례는 일반적인 참고 자료이며, 구체적인 세무 판단은 개별 사실관계와 적용 시점의 법령을 확인해야 합니다.</div></div></section>`, { active: '/cases' });
}

export function servicesIndexPage() {
  return layout('업무분야', html`${pageTitle('업무분야', '어떤 세금 문제로 고민하고 계신가요?')}<section class="section"><div class="container services-index">${serviceList()}</div></section>`, { active: '/services' });
}

export function capitalGainsPage() {
  return layout('양도소득세', html`${pageTitle('집·토지 매각', '양도소득세', '집·상가·토지를 팔 때 예상 세금과 신고 준비가 궁금하신가요?')}<section class="section"><div class="container prose"><p>집이나 상가, 토지를 팔기 전이라면 취득 과정과 보유 기간, 필요경비를 먼저 확인해야 합니다. 계약서와 비용 증빙을 살펴 예상 세금과 신고에 필요한 근거를 정리합니다.</p><h2>전문 분야</h2><ul class="check-list"><li>주택(아파트·빌라·단독주택) 계산</li><li>상가·오피스텔 계산</li><li>비사업용 토지</li><li>재개발·재건축 계산</li><li>부담부증여 계산</li><li>수용·협의매수 계산</li></ul><h2>양도소득세 신고 준비 서류</h2><ol><li>양도계약서</li><li>양도 시 중개보수 영수증</li><li>취득계약서</li><li>취득세 영수증</li><li>법무사비 영수증</li><li>취득 시 중개보수 영수증</li><li>자본적 지출에 해당하는 공사비 증빙</li></ol><div class="notice">거래 유형에 따라 준비할 서류가 달라질 수 있습니다. 상담 후 필요한 서류를 확인해 주세요.</div></div></section>`, { active: '/services' });
}

export function inheritancePage() {
  return layout('상속세·증여세', html`${pageTitle('상속·증여', '상속세·증여세', '상속이 시작됐거나 가족에게 재산을 넘길 계획이라면, 세금과 절차를 함께 살펴보세요.')}<section class="section"><div class="container prose"><p>상속받을 재산이 무엇인지, 미리 증여한 재산이 있는지에 따라 준비와 세금 계산이 달라집니다. 재산 평가와 상속인별 분배를 살피고, 상속 후 자산을 팔 때의 양도소득세도 함께 검토합니다.</p><h2>상속 절차</h2><ol><li>사망신고 후 상속재산을 조회합니다</li><li>세무사 사전 상담</li><li>필요한 경우 법무사와 상속등기 및 취득세 신고·납부를 진행합니다.</li><li>필요한 경우 상속재산 감정평가를 진행합니다.</li><li>상속세 신고</li></ol><h2>상속세 신고 준비서류</h2><ul class="check-list"><li>사망진단서</li><li>피상속인과 상속인이 표시된 가족관계증명서</li><li>사망일 현재 부동산 내역</li><li>사망일 기준 은행별 예금 잔액증명서</li><li>사망일 전 10년간 은행 거래 내역</li><li>상속 부동산의 임대차계약서</li><li>사망일 기준 은행 대출 잔액증명서와 미납 공과금·병원비 내역</li><li>보험금 수령 내역</li><li>퇴직금 및 급여 내역</li><li>자동차등록증 및 구청 자동차 과세표준 확인서</li><li>장례비·납골당 영수증</li></ul><div class="notice">상속세 신고기한은 일반적으로 상속개시일이 속한 달의 말일부터 6개월 이내입니다. 피상속인이나 상속인 전원이 비거주자인 경우 등에는 기한이 달라질 수 있으므로 실제 상황을 확인해 주세요.</div></div></section>`, { active: '/services' });
}

export function bookkeepingPage() {
  return layout('개인·법인사업자 기장', html`${pageTitle('사업자 세무', '개인·법인사업자 기장', '사업을 운영하며 장부와 세금 신고를 제때 챙기기 어려우신가요?')}<section class="section"><div class="container prose"><p>사업 형태에 맞춰 매출·매입 자료와 비용 증빙을 살피고, 장부와 신고에 필요한 내용을 정리합니다.</p><h2 id="individual">개인사업자</h2><h3>부가가치세 신고</h3><p>개인 일반과세자는 부가가치세를 반기별로 신고합니다.</p><div class="data-table-wrap"><table class="data-table"><thead><tr><th>구분</th><th>과세기간</th><th>신고기한</th></tr></thead><tbody><tr><td>1기</td><td>1월 1일~6월 30일</td><td>7월 1일~25일</td></tr><tr><td>2기</td><td>7월 1일~12월 31일</td><td>다음 연도 1월 1일~25일</td></tr></tbody></table></div><h4>예정고지</h4><p>개인 일반과세자 중 예정고지 대상자는 4월·10월에 고지된 세액을 납부합니다. 이 금액은 다음 확정신고 때 기납부세액으로 차감됩니다.</p><h4>부가가치세 계산과 준비 서류</h4><p>부가가치세는 매출세액에서 매입세액을 차감해 계산합니다.</p><ul><li>매출: 매출세금계산서, 매출계산서, 신용카드 및 현금영수증 매출전표</li><li>매입: 매입세금계산서, 매입계산서, 신용카드 매입전표, 현금영수증 매입전표</li><li>휴대전화·일반전화·인터넷·전기료 등은 해당 기관에 사업자번호로 청구를 요청해 공제 증빙을 갖춥니다.</li></ul><h4>항목별 부가세 공제·경비 처리</h4>${deductionTable('소득세 경비')}<h3>종합소득세 신고</h3><div class="data-table-wrap"><table class="data-table"><tbody><tr><th>과세기간</th><td>1월 1일~12월 31일</td></tr><tr><th>확정신고 기한</th><td>다음 연도 5월 31일까지</td></tr></tbody></table></div><p>종합소득세는 총수입에서 필요경비를 차감해 소득금액을 계산합니다. 중간예납 여부와 납부액은 납세자별 상황에 따라 확인합니다.</p><h3>급여 원천징수·4대보험</h3><p>상용근로자와 일용근로자의 급여에 대한 소득세 원천징수 신고를 대행합니다. 원활한 신고를 위해 전월 급여 자료를 매월 초에 보내 주세요. 일용근로자는 노무비 지급대장을 준비해 주세요. 4대 보험 지원 범위는 상담 시 안내해 드립니다.</p><h3>연말정산</h3><p>상용근로자의 급여와 원천징수액을 정산해 환급 또는 추가 납부할 세액을 계산합니다. 일용근로자는 연말정산 대상이 아닙니다. 부양가족 정보와 홈택스 간소화 자료, 기부금 내역 등 필요한 서류를 안내된 기간에 제출해 주세요.</p><h3>자료 제출</h3><p>기장에 필요한 자료는 매월 또는 사업 특성에 따라 2~3개월 단위로 보내 주세요. 매출·매입 세금계산서와 계산서, 카드전표와 그 밖의 지출 증빙을 준비해 주세요.</p><h3>기타 주의사항</h3><ul><li>사업용계좌 개설·신고 대상자는 계좌를 개설·신고하고 사업 관련 거래에 사용해야 합니다.</li><li>직전 연도 사업장별 과세 공급가액과 면세 수입금액의 합계가 8천만 원 이상인 개인사업자는 다음 해 7월 1일부터 전자(세금)계산서 발급 의무가 적용됩니다.</li></ul><h2 id="corporate">법인사업자</h2><h3>부가가치세 신고</h3><p>법인사업자는 분기별로 부가가치세를 예정신고 또는 확정신고합니다. 일부 소규모 법인은 예정고지 대상이 될 수 있습니다.</p><div class="data-table-wrap"><table class="data-table"><thead><tr><th>과세기간</th><th>1~3월</th><th>4~6월</th><th>7~9월</th><th>10~12월</th></tr></thead><tbody><tr><th>신고기한</th><td>4월 1일~25일</td><td>7월 1일~25일</td><td>10월 1일~25일</td><td>다음 연도 1월 1일~25일</td></tr></tbody></table></div><p>부가가치세 계산 방식과 기본 제출 서류는 개인 일반과세자와 같습니다.</p><h4>항목별 부가세 공제·경비 처리</h4>${deductionTable('법인세 경비')}<h3>법인세 신고</h3><div class="data-table-wrap"><table class="data-table"><tbody><tr><th>과세기간</th><td>1월 1일~12월 31일</td></tr><tr><th>확정신고 기한</th><td>다음 연도 3월 31일까지</td></tr></tbody></table></div><p>법인세 신고 시 세무조정을 거쳐 과세표준과 세액을 계산하고 법인 계좌 거래 내역도 확인합니다. 중간예납 대상 여부와 납부액은 사업연도와 직전 연도 납부 실적 등에 따라 달라집니다.</p><h3>급여·연말정산과 자료 제출</h3><p>급여 원천징수, 4대 보험 지원 범위와 상용근로자 연말정산은 개인사업자 안내와 같습니다. 기장 자료는 매월 또는 2~3개월 단위로 제출하며 세금계산서·계산서·카드전표·간이영수증과 법인통장 사용내역 등을 준비합니다.</p><h3>법인계좌와 주주변동</h3><ul><li>법인 자금과 개인 자금을 구분해 관리해야 합니다. 혼용하면 가지급금·가수금 등 세무상 문제가 생길 수 있습니다.</li><li>주주변동이 있으면 양도소득세와 증권거래세 신고 여부를 확인하고, 법인세 신고 때 주주변동상황명세서를 제출해야 합니다.</li></ul><div class="notice">신고기한과 공제 기준은 사업자 유형과 회계연도, 개별 상황에 따라 달라질 수 있습니다. 실제 적용 기준을 확인해 주세요.</div></div></section>`, { active: '/services' });
}

function deductionTable(expenseLabel:string){const rows=[['비영업용 소형승용차 관련 매입세액','불공제','경비 인정'],['접대비 관련 매입세액','불공제','경비 인정'],['직원이 없는 경우의 식대','불공제','불인정'],['인건비','불공제','경비 인정'],['간이영수증 매입액','불공제','경비 인정'],['간이과세자로부터 신용카드 매입액','불공제','경비 인정'],['가사 관련 경비','불공제','불인정']];return html`<div class="data-table-wrap"><table class="data-table"><thead><tr><th>항목</th><th>부가세 공제</th><th>${expenseLabel}</th></tr></thead><tbody>${rows.map(row=>html`<tr>${row.map(cell=>html`<td>${cell}</td>`)}</tr>`)}</tbody></table></div>`}

export function inquiryPage() {
  return layout('상담 문의', html`${pageTitle('상담 문의', '온라인 상담', '집을 팔거나 상속을 준비하며 궁금한 점을 남겨 주세요. 사업자 세금 문의도 받습니다.')}
    <section class="section"><div class="container"><form class="form-card inquiry-form" data-inquiry-form><div class="field-grid"><div class="field"><label for="name">이름 *</label><input id="name" name="name" minlength="2" maxlength="50" required autocomplete="name" /></div><div class="field"><label for="phone">연락처 *</label><input id="phone" name="phone" minlength="7" maxlength="30" required autocomplete="tel" /></div><div class="field"><label for="email">이메일</label><input id="email" name="email" type="email" maxlength="254" autocomplete="email" /></div><div class="field"><label for="category">상담 분야 *</label><select id="category" name="category" required>${Object.entries(categoryLabels).map(([value,label])=>html`<option value="${value}">${label}</option>`)}</select></div><div class="field full"><label for="subject">제목 *</label><input id="subject" name="subject" minlength="2" maxlength="100" required /></div><div class="field full"><label for="body">문의 내용 *</label><textarea id="body" name="body" minlength="10" maxlength="5000" required></textarea><small>주민등록번호, 계좌 비밀번호 등 불필요한 민감정보는 입력하지 마세요.</small></div><div class="field full"><label for="password">문의 확인 비밀번호 *</label><input id="password" name="password" type="password" minlength="8" maxlength="72" required autocomplete="new-password" /><small>답변 확인에 사용합니다.</small></div><div class="honeypot" aria-hidden="true"><label for="website">웹사이트</label><input id="website" name="website" tabindex="-1" autocomplete="off" /></div></div><label class="checkbox"><input name="privacyConsent" type="checkbox" required /><span>문의 처리에 필요한 이름·연락처·상담 분야·제목·내용·문의 확인 비밀번호를 수집·이용합니다. 이메일은 선택 항목입니다. 보유기간은 문의 접수일부터 5년입니다. 동의를 거부할 수 있으나, 동의하지 않으면 문의를 접수할 수 없습니다. *</span></label><label class="checkbox"><input name="publishConsent" type="checkbox" /><span>제 문의 내용을 이름·연락처 등 개인을 알아볼 수 있는 정보를 뺀 상담사례로 소개하는 데 동의합니다. 선택 항목이며 동의하지 않아도 문의 접수에 불이익이 없습니다.</span></label><button class="button" type="submit">문의 접수</button><div class="form-message" role="status" aria-live="polite" data-form-message></div><div data-receipt></div></form><p class="inquiry-followup"><a class="text-link" href="/inquiry/check">이미 접수한 문의 확인 →</a></p></div></section>`, { active: '/inquiry' });
}

export function inquiryCheckPage() {
  return layout('문의 확인', html`${pageTitle('접수 내역', '문의 및 답변 확인', '접수번호와 직접 설정한 비밀번호를 입력하세요.')}<section class="section"><div class="container"><form class="form-card inquiry-form" data-inquiry-check><div class="field"><label for="code">접수번호</label><input id="code" name="code" class="code" maxlength="14" required autocomplete="off" /></div><div class="field"><label for="check-password">비밀번호</label><input id="check-password" name="password" type="password" minlength="8" maxlength="72" required autocomplete="current-password" /></div><button class="button" type="submit">확인하기</button><div class="form-message" role="status" aria-live="polite" data-form-message></div><div data-check-result></div></form></div></section>`, { active: '/inquiry' });
}

export function faqPage(faqs: Array<Record<string, unknown>>) {
  return layout('자주 묻는 질문', html`${pageTitle('세금 질문', '자주 묻는 질문', '양도 신고 서류부터 상속 절차까지, 궁금한 내용을 먼저 살펴보세요.')}<section class="section"><div class="container faq-list">${faqs.map(item=>html`<details><summary>${String(item.question)}</summary><p>${String(item.answer)}</p></details>`)}</div></section>`, { active: '/faq' });
}

export function activitiesPage(items: ActivityRow[], filter = 'lecture') {
  const labels: Record<string,string>={lecture:'강의활동',publication:'출판',column:'칼럼',award:'수상·위촉 내역'};
  const visible=items.filter(item=>item.category===filter);
  const sorted=filter==='lecture'?[...visible].sort(byRecentActivity):visible;
  const list=filter==='column'
    ? html`<ol class="activity-list">${sorted.map(item=>html`<li><a href=${item.external_url ?? '/activities?type=column'} target="_blank" rel="noopener noreferrer"><span>${item.title}</span><small>${item.summary}</small></a></li>`)}</ol>`
    : html`<div class="${`gallery gallery-${filter}`}">${sorted.map(activityCard)}</div>`;
  return layout('대외활동', html`${pageTitle('실무와 교육', '대외활동', '상담을 맡기기 전, 양도소득세 실무와 교육 경험을 살펴보세요.')}<section class="section"><div class="container"><nav class="activity-tabs" aria-label="대외활동 분류">${Object.entries(labels).map(([key,label])=>html`<a class="${`chip ${filter===key?'active':''}`}" href=${`/activities?type=${key}`} aria-current=${filter===key?'page':undefined}>${label}<span class="chip-count">${items.filter(item=>item.category===key).length}</span></a>`)}</nav>${list}</div></section>`, { active: '/activities' });
}

function activityCard(item: ActivityRow) {
  const content=html`${item.image_key?html`<img src=${`/media/${item.image_key}`} alt="${item.title}" loading="lazy" />`:''}<div class="gallery-copy"><h3>${item.title}</h3><p>${[activityDate(item.event_date),item.summary].filter(Boolean).join(' · ')}</p></div>`;
  return item.external_url?html`<a class="gallery-item" href=${item.external_url} target="_blank" rel="noopener noreferrer">${content}</a>`:html`<article class="${`gallery-item ${item.category==='publication'?'publication':''}`}">${content}</article>`;
}

export function officePage(mapUrl = '') {
  return layout('사무소 소개', html`${pageTitle('사무소 소개', '세무사 이재홍 사무소')}<section class="section"><div class="container profile"><div class="profile-panel"><h2>대표 프로필</h2><ul><li>세무사 이재홍 사무소 대표</li><li>양도소득세 실무서 공동 저자(안수남 외 2인)</li><li>한국세무사회 세무연수원 교수</li><li>서울지방세무사회 연수위원·조세제도연구위원</li><li>성동세무서 국세심사위원 역임</li><li>서울시립대학교 세무전문대학원 석사(세무회계)</li></ul></div><div><p class="eyebrow">상담 방향</p><h2>집을 팔거나 상속을 앞둔 분의 상황부터 살펴봅니다.</h2><p>양도소득세와 상속·증여세는 축적된 실무 경험을 바탕으로 검토합니다. 법인·개인사업자 기장은 25년 이상 경력의 실장급 직원이 관리합니다.</p><div class="location"><h3>찾아오시는 길</h3><p>서울시 성동구 광나루로 303-1 1층<br />성동세무서 옆 건물입니다.</p>${mapUrl?html`<a class="button secondary" href=${mapUrl} target="_blank" rel="noopener">지도에서 보기</a>`:html``}</div></div></div></section>`, { active: '/office' });
}

export function noticesPage(posts: Array<Record<string, unknown>>) {
  return layout('게시판', html`${pageTitle('신고 일정', '사무소 소식', '신고 일정과 사무소 소식을 확인하세요.')}<section class="section"><div class="container">${posts.length?html`<div class="grid cols-3">${posts.map(post=>html`<a class="card" href=${`/notices/${encodeURIComponent(String(post.slug))}`}><div class="card-body"><div class="meta">${formatDate(Number(post.published_at))}</div><h3>${String(post.title)}</h3><p>${String(post.excerpt || '자세히 보기')}</p></div></a>`)}</div>`:html`<div class="empty">아직 새 소식이 없습니다.</div>`}</div></section>`);
}

export function postPage(post: Record<string, unknown>) {
  return layout(String(post.seo_title || post.title), html`${pageTitle('사무소 소식', String(post.title), String(post.excerpt || ''))}<section class="section"><div class="container prose">${post.image_key ? html`<img class="post-featured" src=${`/media/${String(post.image_key)}`} alt="${String(post.image_alt || '')}"/>` : ''}<div class="meta">${formatDate(Number(post.published_at))}</div><div class="message-box rich-content">${raw(sanitizeRichText(String(post.body)))}</div></div></section>`, { description: String(post.seo_description || post.excerpt || '세무사 이재홍 사무소 업무 안내') });
}

type PublicCaptcha = { token: string; question: string } | null;

function boardPublicStatus(post: Record<string, unknown>) {
  if (String(post.approval_status || 'approved') === 'pending') return '검토 중';
  if (String(post.status) === 'scheduled') return '예약 공개';
  return String(post.status) === 'published' ? '공개' : '비공개';
}

export function publicBoardPage(
  board: BoardRow,
  posts: Array<Record<string, unknown>>,
  options: { page: number; total: number; search: string; member: boolean },
) {
  const base = `/boards/${board.slug}`;
  const canWrite = board.write_access === 'public' || (options.member && board.write_access === 'members');
  return layout(
    board.name,
    html`${pageTitle('게시판', board.name, board.description || '글을 읽고 궁금한 점을 남겨 주세요.')}
      <section class="section"><div class="container">
        <div class="board-public-toolbar">
          ${board.search_enabled ? html`<form class="search" method="get" action=${base}><label class="skip" for="public-board-search">게시물 검색</label><input id="public-board-search" name="q" value="${options.search}" maxlength="100" placeholder="제목과 내용 검색"/><button type="submit">검색</button></form>` : ''}
          ${canWrite ? html`<a class="button" href=${`${base}/write`}>글 작성</a>` : ''}
        </div>
        ${posts.length ? html`<div class="board-public-list">${posts.map(post => html`<a class="board-public-row" href=${`${base}/${encodeURIComponent(String(post.slug))}`}><div><div class="meta"><span>${String(post.category || '')}</span><span>${formatDate(Number(post.published_at || post.created_at || Date.now()))}</span></div><h2>${String(post.title)}</h2><p>${String(post.excerpt || '')}</p></div><span aria-hidden="true">→</span></a>`)}</div>` : html`<div class="empty"><strong>${options.search ? '검색 결과가 없습니다.' : '아직 글이 없습니다.'}</strong><p>${options.search ? '검색어를 바꿔 보세요.' : '궁금한 내용은 상담 문의에서 남겨 주세요.'}</p></div>`}
        ${pagination(base, { page: options.page, total: options.total, pageSize: board.posts_per_page, q: options.search })}
      </div></section>`,
    { active: '/notices', description: board.seo_description || board.description || undefined },
  );
}

export function publicBoardPostPage(
  board: BoardRow,
  post: Record<string, unknown>,
  comments: Array<Record<string, unknown>>,
  options: { member: boolean; captcha: PublicCaptcha },
) {
  const base = `/boards/${board.slug}`;
  const canComment = board.comments_enabled && (board.comment_access === 'public' || (options.member && board.comment_access === 'members'));
  return layout(
    String(post.title),
    html`<section class="section"><div class="container board-public-detail">
      <p class="admin-breadcrumb"><a href=${base}>${board.name}</a><span aria-hidden="true">/</span><span>게시글</span></p>
      <div class="board-public-detail-head"><div><p class="eyebrow">${board.name}</p><h1>${String(post.title)}</h1><p class="muted">${formatDate(Number(post.published_at || post.created_at || Date.now()))} · ${boardPublicStatus(post)}</p></div><a class="button ghost small" href=${base}>목록</a></div>
      ${post.image_key ? html`<img class="post-featured" src=${`/media/${String(post.image_key)}`} alt="${String(post.image_alt || post.title)}" />` : ''}
      ${post.excerpt ? html`<p class="board-public-excerpt">${String(post.excerpt)}</p>` : ''}
      <div class="prose board-public-body rich-content">${raw(sanitizeRichText(String(post.body)))}</div>
      ${comments.length || canComment ? html`<section class="board-comments"><div class="section-head"><div><h2>댓글</h2><p>댓글은 확인 후 표시됩니다.</p></div></div>${comments.length ? html`<div class="comment-list">${comments.map(comment => html`<article class="comment"><div class="comment-meta"><strong>${String(comment.guest_name || comment.user_name || '회원')}</strong><time>${formatDate(Number(comment.created_at))}</time></div><p>${String(comment.body)}</p></article>`)}</div>` : html`<div class="empty compact-empty">아직 댓글이 없습니다.</div>`}${canComment ? html`<form class="form-card comment-form" data-board-comment-form data-board=${board.slug} data-post=${String(post.id)}><h3>댓글 작성</h3><textarea name="body" maxlength="5000" required placeholder="댓글을 입력하세요."></textarea>${options.member ? '' : html`<div class="field-grid"><div class="field"><label>이름</label><input name="guest_name" maxlength="50" required /></div><div class="field"><label>비밀번호</label><input name="password" type="password" minlength="8" maxlength="72" required /></div></div>`}${options.captcha ? html`<div class="field captcha-field"><label>자동 입력 방지</label><div><strong>${options.captcha.question}</strong><input name="captcha_answer" inputmode="numeric" maxlength="4" required /><input type="hidden" name="captcha_token" value="${options.captcha.token}"/></div></div>` : ''}<button class="button" type="submit">댓글 등록</button><div class="form-message" data-form-message></div></form>` : ''}</section>` : ''}
    </div></section>`,
    { active: '/notices', description: board.seo_description || board.description || undefined },
  );
}

export function publicBoardWritePage(board: BoardRow, captcha: PublicCaptcha, member: boolean, customFields: BoardField[] = []) {
  const base = `/boards/${board.slug}`;
  return layout(
    `${board.name} 글 작성`,
    html`<section class="section"><div class="container narrow"><p class="admin-breadcrumb"><a href=${base}>${board.name}</a><span aria-hidden="true">/</span><span>글 작성</span></p><div class="section-head"><div><p class="eyebrow">${board.name}</p><h1>글 작성</h1><p>작성한 글은 바로 보이지 않을 수 있습니다.</p></div></div><form class="form-card board-write-form" data-board-post-form data-board=${board.slug}><div class="field"><label for="public-board-title">제목 *</label><input id="public-board-title" name="title" maxlength="150" required /></div><div class="field"><label for="public-board-excerpt">요약</label><textarea id="public-board-excerpt" name="excerpt" maxlength="300"></textarea></div>${board.categories_enabled ? html`<div class="field"><label for="public-board-category">분류</label><input id="public-board-category" name="category" maxlength="80" /></div>` : ''}${customFieldInputs(customFields, {}, 'public-board')}<div class="field"><label for="public-board-body">내용 *</label><textarea id="public-board-body" name="body" maxlength="30000" required></textarea></div>${board.private_enabled ? html`<label class="checkbox"><input type="checkbox" name="private" value="true"/><span>비밀글로 작성</span></label>` : ''}${member ? '' : html`<div class="field-grid"><div class="field"><label for="public-guest-name">이름 *</label><input id="public-guest-name" name="guest_name" maxlength="50" required /></div><div class="field"><label for="public-guest-email">이메일</label><input id="public-guest-email" name="guest_email" type="email" maxlength="254" /></div><div class="field"><label for="public-guest-password">확인 비밀번호 *</label><input id="public-guest-password" name="password" type="password" minlength="8" maxlength="72" required /><small>작성글 확인과 수정에 사용할 수 있습니다.</small></div></div>${captcha ? html`<div class="field captcha-field"><label for="public-captcha-answer">자동 입력 방지 *</label><div><strong>${captcha.question}</strong><input id="public-captcha-answer" name="captcha_answer" inputmode="numeric" maxlength="4" required /><input type="hidden" name="captcha_token" value="${captcha.token}"/></div></div>` : ''}` }<button class="button" type="submit">등록하기</button><div class="form-message" data-form-message></div></form></div></section>`,
    { active: '/notices', description: board.seo_description || board.description || undefined },
  );
}

export function termsPage(title = '이용약관', content = '') {
  const safeContent = sanitizeRichText(content);
  return layout(title, html`${pageTitle('이용 안내', title, '회원가입과 서비스 이용에 적용되는 약관입니다.')}<section class="section"><div class="container prose">${safeContent ? raw(safeContent) : html`<div class="notice"><strong>현재 이용약관을 확인할 수 없습니다.</strong><p>서비스 이용에 관한 문의는 사무소에 남겨 주세요.</p></div>`}</div></section>`);
}

export function privacyPage(retention = '', content = '', title = '개인정보처리방침') {
  const safeContent = sanitizeRichText(content);
  return layout(title, html`${pageTitle('개인정보 안내', title, '온라인 문의 접수와 답변에 필요한 정보를 안내합니다.')}<section class="section"><div class="container prose">${safeContent ? raw(safeContent) : html`<h2>수집 항목 및 목적</h2><p>필수 항목은 이름, 연락처, 상담 분야·제목·내용, 문의 확인 비밀번호입니다. 이메일은 선택 항목이며 문의 접수와 답변, 접수 내역 확인에 이용합니다.</p><h2>보유기간</h2><p>${retention || '문의 접수일부터 5년'}</p><h2>안전조치</h2><p>연락처는 암호화해 저장하며 인증된 관리자만 확인할 수 있습니다. 문의 확인 비밀번호는 원문 그대로 저장하지 않습니다.</p><h2>상담사례 활용</h2><p>별도로 동의한 경우에만 개인정보를 삭제해 문의 내용을 상담사례로 활용합니다. 동의하지 않아도 문의 접수와 답변에 불이익이 없습니다.</p>`}</div></section>`);
}

export function notFoundPage() {
  return layout('페이지를 찾을 수 없습니다', html`<section class="section"><div class="container empty"><h1>페이지를 찾을 수 없습니다.</h1><p>주소를 확인하거나 홈으로 이동해 주세요.</p><a class="button" href="/">홈으로</a></div></section>`);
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
    if (id === 'boards' && (activePath === '/admin/cases' || activePath.startsWith('/admin/content') || activePath.startsWith('/admin/posts') || activePath.startsWith('/admin/comments'))) return true;
    return activePath === match || activePath.startsWith(`${match}/`);
  };
  const visible = (item: typeof adminNavigation[number]) => enabledIds.has(item.moduleId);
  return html`<!doctype html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ${siteConfig.adminTitle}</title><link rel="stylesheet" href="/assets/site.css?v=20260922-20"/>${needsRichEditor ? html`<script src="/assets/quill.js?v=2.0.3" defer></script>` : ''}<script src="/assets/site.js?v=20260922-14" defer></script></head><body class="admin-body"><a class="skip" href="#admin-main">본문 바로가기</a><div class="admin-nav-backdrop" data-admin-nav-backdrop></div><div class="admin-shell"><aside class="admin-side" data-admin-side><div class="admin-side-head"><a class="admin-brand" href="/admin" aria-label="${`${siteConfig.adminTitle} 홈`}">${adminBrand()}</a><div class="admin-side-head-actions"><a class="admin-site-link" href="/" target="_blank" rel="noopener"><span>사이트 보기</span>${adminExternalIcon()}</a><button class="admin-side-close" type="button" data-admin-nav-close aria-label="메뉴 닫기">${adminCloseIcon()}</button></div></div><nav class="admin-nav" aria-label="관리자 메뉴">${adminNavigation.filter(visible).map(item => { const activeItem = isActive(item.id, item.match); const open = Boolean(item.children?.length && activeItem); const submenuId = `admin-subnav-${item.id}`; const childActive = (child: { match: string }) => { if (item.id === 'shop' && child.match === '/admin/shop') return activePath === '/admin/shop' || activePath.startsWith('/admin/shop/products/'); if (item.id !== 'boards') return activePath === child.match || activePath.startsWith(`${child.match}/`); if (child.match === '/admin/boards') return activePath === '/admin/boards' || /^\/admin\/boards\/[^/]+(?:\/\d+)?$/.test(activePath); if (child.match === '/admin/boards/new') return activePath === child.match; if (child.match === '/admin/boards/settings') return activePath === child.match || /^\/admin\/boards\/[^/]+\/settings$/.test(activePath); return activePath === child.match || activePath.startsWith(`${child.match}/`); }; return html`<div class="admin-nav-group ${item.dividerBefore ? 'divider-before' : ''} ${open ? 'is-open' : ''}" data-admin-nav-group data-module-id=${item.moduleId}>${item.children?.length ? html`<button class="admin-nav-parent admin-nav-toggle ${activeItem ? 'is-active' : ''}" type="button" data-admin-nav-toggle data-module-id=${item.moduleId} aria-expanded=${open ? 'true' : 'false'} aria-controls=${submenuId}>${adminNavIcon(item.id)}<span>${item.label}</span><span class="admin-nav-chevron-wrap">${adminChevron()}</span></button>` : html`<a class="admin-nav-parent ${activeItem ? 'is-active' : ''}" data-admin-nav-link data-module-id=${item.moduleId} href=${item.href} aria-current=${activeItem ? 'page' : undefined}>${adminNavIcon(item.id)}<span>${item.label}</span></a>`}${item.children?.length ? html`<div class="admin-subnav" id=${submenuId} data-admin-subnav>${item.children.map(child => html`<a data-admin-nav-link data-module-id=${child.moduleId} class="admin-subnav-link ${childActive(child) ? 'is-active' : ''}" href=${child.href} aria-current=${childActive(child) ? 'page' : undefined}>${child.label}</a>`)}${item.id === 'boards' ? html`<!-- admin-board-post-links -->` : ''}</div>` : ''}</div>`; })}</nav><div class="admin-side-footer"><button class="admin-side-logout" type="button" data-admin-logout>로그아웃</button></div></aside><main class="admin-main" id="admin-main"><button class="admin-menu-button admin-mobile-menu-button" type="button" data-admin-nav-open aria-label="관리자 메뉴 열기">${adminMenuIcon()}</button><div class="admin-content-frame">${body}</div></main></div></body></html>`;
  return html`<!doctype html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ${siteConfig.adminTitle}</title><link rel="stylesheet" href="/assets/site.css?v=20260921-6"/><script src="/assets/site.js?v=20260921-6" defer></script></head><body class="admin-body"><a class="skip" href="#admin-main">본문 바로가기</a><div class="admin-nav-backdrop" data-admin-nav-backdrop></div><div class="admin-shell"><aside class="admin-side" data-admin-side><div class="admin-side-head"><a class="admin-brand" href="/admin" aria-label="${`${siteConfig.adminTitle} 홈`}">${adminBrand()}</a><button class="admin-side-close" type="button" data-admin-nav-close aria-label="메뉴 닫기">${adminCloseIcon()}</button></div><nav class="admin-nav" aria-label="관리자 메뉴">${adminNavigation.filter(visible).map(item => { const activeItem = isActive(item.id, item.match); const open = Boolean(item.children?.length && activeItem); const submenuId = `admin-subnav-${item.id}`; const childActive = (child: { match: string }) => (child.match === '/admin/boards' ? activePath === child.match : activePath === child.match || activePath.startsWith(`${child.match}/`)) || (item.id === 'boards' && (activePath === '/admin/cases' || activePath.startsWith('/admin/content'))); return html`<div class="admin-nav-group ${item.dividerBefore ? 'divider-before' : ''} ${open ? 'is-open' : ''}" data-admin-nav-group data-module-id=${item.moduleId}>${item.children?.length ? html`<button class="admin-nav-parent admin-nav-toggle ${activeItem ? 'is-active' : ''}" type="button" data-admin-nav-toggle data-module-id=${item.moduleId} aria-expanded=${open ? 'true' : 'false'} aria-controls=${submenuId}>${adminNavIcon(item.id)}<span>${item.label}</span><span class="admin-nav-chevron-wrap">${adminChevron()}</span></button>` : html`<a class="admin-nav-parent ${activeItem ? 'is-active' : ''}" data-admin-nav-link data-module-id=${item.moduleId} href=${item.href} aria-current=${activeItem ? 'page' : undefined}>${adminNavIcon(item.id)}<span>${item.label}</span></a>`}${item.children?.length ? html`<div class="admin-subnav" id=${submenuId} data-admin-subnav>${item.children.map(child => html`<a data-admin-nav-link data-module-id=${child.moduleId} class="admin-subnav-link ${childActive(child) ? 'is-active' : ''}" href=${child.href} aria-current=${childActive(child) ? 'page' : undefined}>${child.label}</a>`)}</div>` : ''}</div>`; })}</nav><a class="admin-site-link" href="/" target="_blank" rel="noopener"><span>사이트 보기</span>${adminExternalIcon()}</a></aside><main class="admin-main" id="admin-main"><div class="admin-top"><div class="admin-top-title"><button class="admin-menu-button" type="button" data-admin-nav-open aria-label="관리자 메뉴 열기">${adminMenuIcon()}</button><span class="admin-top-context">${siteConfig.adminTitle}</span></div><div class="admin-top-actions"><a class="button ghost small" href="/" target="_blank" rel="noopener">사이트 보기</a><button class="button ghost small" type="button" data-admin-logout>로그아웃</button></div></div>${body}</main></div></body></html>`;
}

function unifiedAdminLayout(title: string, body: ReturnType<typeof html>, active: string, enabledIds: ReadonlySet<string>) {
  enabledIds = currentAdminModuleIds ?? enabledIds;
  const needsRichEditor = String(body).includes('data-rich-editor');
  const activeUrl = new URL(active, 'https://admin.local');
  const activePath = activeUrl.pathname.length > 1 ? activeUrl.pathname.replace(/\/+$/, '') : activeUrl.pathname;
  const isActive = (id: string, match: string) => {
    if (id === 'dashboard') return activePath === '/admin';
    if (id === 'boards' && (activePath === '/admin/cases' || activePath.startsWith('/admin/content') || activePath.startsWith('/admin/posts') || activePath.startsWith('/admin/comments'))) return true;
    return activePath === match || activePath.startsWith(`${match}/`);
  };
  return html`<!doctype html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ${siteConfig.adminTitle}</title><link rel="stylesheet" href="/assets/site.css?v=20260922-20"/>${needsRichEditor ? html`<script src="/assets/quill.js?v=2.0.3" defer></script>` : ''}<script src="/assets/site.js?v=20260924-3" defer></script></head><body class="admin-body"><a class="skip" href="#admin-main">본문 바로가기</a><div class="admin-nav-backdrop" data-admin-nav-backdrop></div><div class="admin-shell"><aside class="admin-side" data-admin-side><div class="admin-side-head"><a class="admin-brand" href="/admin" aria-label="${`${siteConfig.adminTitle} 홈`}">${adminBrand()}</a><div class="admin-side-head-actions"><a class="admin-site-link" href="/" target="_blank" rel="noopener"><span>사이트 보기</span>${adminExternalIcon()}</a><button class="admin-side-close" type="button" data-admin-nav-close aria-label="메뉴 닫기">${adminCloseIcon()}</button></div></div><nav class="admin-nav" aria-label="관리자 메뉴">${adminNavigationMarkup(adminNavigationForRender(), activePath, activeUrl.searchParams, enabledIds, isActive)}</nav><div class="admin-side-footer"><button class="admin-side-logout" type="button" data-admin-logout>로그아웃</button></div></aside><main class="admin-main" id="admin-main"><button class="admin-menu-button admin-mobile-menu-button" type="button" data-admin-nav-open aria-label="관리자 메뉴 열기">${adminMenuIcon()}</button><div class="admin-content-frame">${body}</div></main></div></body></html>`;
}

export function adminLayout(title: string, body: ReturnType<typeof html>, active: string, enabledIds: ReadonlySet<string> = new Set(siteConfig.modules)) {
  return String(unifiedAdminLayout(title, body, active, enabledIds))
    .replace(/<a class="admin-site-link"[^>]*>[\s\S]*?<\/a>/, '')
    .replaceAll('<span>사이트 보기</span>', '')
    .replaceAll('class="admin-site-link" href="/"', 'class="admin-site-link" aria-label="사이트 보기" href="/"')
    .replaceAll('/assets/site.css?v=20260922-20', '/assets/admin.css?v=20261006-12')
    .replaceAll('/assets/site.js?v=20260924-3', '/assets/admin.js?v=20261006-10');
}

export function adminDrawer(id: string, title: string, body: ReturnType<typeof html>, open = false, kicker = '관리자', queryKey = 'add', board = '') {
  const titleId = `${id}-title`;
  const hiddenAttribute = open ? raw('') : raw(' hidden');
  const boardAttribute = board ? html` data-admin-drawer-board=${board}` : '';
  return html`<aside class="admin-drawer" data-admin-drawer=${id} data-admin-drawer-query=${queryKey}${boardAttribute}${hiddenAttribute}>
    <div class="admin-drawer-backdrop" data-admin-drawer-close></div>
    <section class="admin-drawer-panel" role="dialog" aria-modal="true" aria-labelledby=${titleId}>
      <header class="admin-drawer-head">
        <div><p class="eyebrow">${kicker}</p><h3 id=${titleId}>${title}</h3></div>
        <button class="admin-drawer-close" type="button" data-admin-drawer-close aria-label="닫기">${adminCloseIcon()}</button>
      </header>
      <div class="admin-drawer-body">${body}</div>
    </section>
  </aside>`;
}

export function adminLoginPage(configured: boolean) {
  return html`<!doctype html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>관리자 로그인 | ${siteConfig.adminTitle}</title><link rel="stylesheet" href="/assets/admin.css?v=20261006-12"/><script src="/assets/admin.js?v=20261006-10" defer></script></head><body class="admin-body"><main class="admin-login"><form class="form-card admin-login-form" data-admin-login><h1>관리자 로그인</h1>${configured ? '' : html`<div class="notice">첫 관리자 계정을 설정해 주세요.</div><p><a class="button secondary full-button" href="/admin/setup">첫 관리자 설정</a></p>`}<div class="field"><label for="admin-username">아이디</label><input id="admin-username" name="username" autocomplete="username" required ${configured ? undefined : 'disabled'} /></div><div class="field"><label for="admin-password">비밀번호</label><input id="admin-password" name="password" type="password" autocomplete="current-password" required ${configured ? undefined : 'disabled'} /></div><button class="button full-button" type="submit" ${configured ? undefined : 'disabled'}>로그인</button><div class="form-message" data-form-message role="status"></div><p class="admin-login-home"><a href="/">홈페이지</a></p></form></main></body></html>`;
}

export function adminSetupPage() {
  return html`<!doctype html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>첫 관리자 설정 | ${siteConfig.adminTitle}</title><link rel="stylesheet" href="/assets/admin.css?v=20261006-12"/><script src="/assets/admin.js?v=20261006-10" defer></script></head><body class="admin-body"><main class="admin-login"><form class="form-card" data-admin-setup><div class="admin-brand">${adminBrand()}</div><p class="admin-kicker">첫 설정</p><h1>첫 관리자 설정</h1><p class="muted">첫 계정은 최고 관리자로 등록되며, 이후 운영자 계정과 기능을 관리할 수 있습니다.</p><div class="field"><label for="setup-username">아이디</label><input id="setup-username" name="username" autocomplete="username" pattern="[a-zA-Z0-9._\\-]{3,40}" required /></div><div class="field"><label for="setup-display-name">표시 이름</label><input id="setup-display-name" name="displayName" maxlength="80" placeholder="관리자" required /></div><div class="field"><label for="setup-password">비밀번호</label><input id="setup-password" name="password" type="password" minlength="12" maxlength="72" autocomplete="new-password" required /><small>12자 이상 입력하세요.</small></div><div class="field"><label for="setup-password-confirm">비밀번호 확인</label><input id="setup-password-confirm" name="passwordConfirm" type="password" minlength="12" maxlength="72" autocomplete="new-password" required /></div><button class="button full-button" type="submit">최고 관리자 만들기</button><div class="form-message" data-form-message role="status"></div><p><a class="text-link" href="/admin/login">로그인으로 돌아가기</a></p></form></main></body></html>`;
}

export function adminOnboardingPage(enabledIds: ReadonlySet<string>, displayName: string) {
  const selectable = adminModules.filter((module) => !['dashboard', 'modules', 'settings'].includes(module.id));
  return adminLayout('첫 설정', html`<div class="admin-page admin-onboarding-page"><div class="admin-page-heading"><div><p class="eyebrow">첫 설정</p><h2>관리자 첫 설정</h2><p class="muted">${displayName || '관리자'}님, 운영에 필요한 정보와 기능을 확인해 주세요.</p></div></div><section class="panel editor-panel admin-onboarding-panel"><form class="admin-onboarding-form" data-admin-onboarding><div class="field admin-onboarding-profile"><label for="onboarding-display-name">관리자 표시 이름</label><input id="onboarding-display-name" name="displayName" value="${displayName}" maxlength="80" required /></div><section class="admin-onboarding-features" aria-labelledby="onboarding-features-title"><div class="admin-onboarding-section-heading"><h3 id="onboarding-features-title">사용할 기능</h3><p>운영할 메뉴만 켜두면 관리자 화면을 더 단순하게 사용할 수 있습니다.</p></div><div class="module-check-grid">${selectable.map((module) => adminModuleToggle('modules', enabledIds.has(module.id), module.label, module.description))}</div><p class="admin-onboarding-note">쇼핑몰은 미디어, 강의는 회원 기능이 함께 필요합니다. 기능을 끄면 관련 화면과 API도 함께 비활성화됩니다.</p></section><div class="form-actions"><button class="button" type="submit">설정 완료</button><div class="form-message" data-form-message role="status"></div></div></form></section></div>`,'/admin/onboarding', enabledIds);
}

export function adminDashboardPage(counts: Record<string, number>, recent: InquiryListRow[], contentCounts: Record<string, number> = {}, enabledIds: ReadonlySet<string> = new Set(siteConfig.modules)) {
  const inquiryEnabled = enabledIds.has('inquiries');
  const contentEnabled = enabledIds.has('posts');
  const shopEnabled = enabledIds.has('shop');
  const openCount = (counts.received ?? 0) + (counts.reviewing ?? 0);
  const inquiryStats: Array<[InquiryStatus, string]> = [
    ['received', '새로 접수된 문의'],
    ['reviewing', '검토 중인 문의'],
    ['replied', '답변 완료 문의'],
    ['closed', '종결된 문의'],
  ];
  const welcome = shopEnabled
    ? html`<section class="admin-welcome"><div><p class="eyebrow">판매 운영</p><h2>처리할 주문과 환불을 확인하세요.</h2><p>결제, 상품 준비, 배송과 재고 상태를 한눈에 확인할 수 있습니다.</p></div><div class="admin-welcome-actions"><a class="button" href="/admin/shop/orders">주문 관리 <span class="button-count">${counts.shopPending ?? 0}</span></a><a class="button secondary" href="/admin/shop">상품 관리</a></div></section>`
    : inquiryEnabled
      ? html`<section class="admin-welcome"><div><p class="eyebrow">오늘 할 일</p><h2>처리할 문의부터 확인하세요.</h2><p>문의 상태를 먼저 정리한 뒤 공개 콘텐츠를 관리할 수 있습니다.</p></div><div class="admin-welcome-actions"><a class="button" href="/admin/inquiries">처리할 문의 보기 <span class="button-count">${openCount}</span></a>${contentEnabled ? html`<a class="button secondary" href="/admin/boards">게시판 관리</a>` : ''}</div></section>`
      : html`<section class="admin-welcome"><div><p class="eyebrow">관리자</p><h2>사용할 기능을 구성해 주세요.</h2><p>기능 구성에서 필요한 모듈만 켜고 운영할 수 있습니다.</p></div><div class="admin-welcome-actions"><a class="button" href="/admin/modules">기능 구성</a></div></section>`;
  const shopSection = shopEnabled ? html`
    <section class="dashboard-priority" aria-labelledby="shop-dashboard-title">
      <div class="dashboard-section-heading"><div><p class="eyebrow">쇼핑몰</p><h2 id="shop-dashboard-title">판매 운영 현황</h2></div><a class="text-link" href="/admin/shop/orders">주문 전체 보기</a></div>
      <div class="stats dashboard-status-stats">
        <a class="stat stat-link" href="/admin/shop/orders"><span class="stat-label">오늘 주문</span><strong>${counts.shopTodayOrders ?? 0}</strong><small>오늘 생성된 주문</small></a>
        <a class="stat stat-link" href="/admin/shop/orders"><span class="stat-label">오늘 결제</span><strong>${new Intl.NumberFormat('ko-KR').format(counts.shopTodaySales ?? 0)}원</strong><small>결제 완료 금액</small></a>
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
    <section class="dashboard-priority" aria-labelledby="dashboard-priority-title"><div class="dashboard-section-heading"><div><p class="eyebrow">문의 처리</p><h2 id="dashboard-priority-title">문의 상태</h2></div><a class="text-link" href="/admin/inquiries">상태별 보기</a></div><div class="stats dashboard-status-stats">${inquiryStats.map(([status, hint]) => html`<a class="stat stat-link" href=${`/admin/inquiries?status=${status}`}><span class="stat-label">${statusLabels[status]}</span><strong>${counts[status] ?? 0}</strong><small>${hint}</small></a>`)}</div></section>` : '';
  const detailPanels = inquiryEnabled || contentEnabled ? html`
    <div class="admin-dashboard-grid">
      ${inquiryEnabled ? html`<section class="panel dashboard-recent-panel"><div class="panel-heading"><div><p class="eyebrow">최근 변화</p><h2>최근 문의</h2></div><a class="text-link" href="/admin/inquiries">모두 보기</a></div>${adminInquiryTable(recent)}</section>` : ''}
      ${contentEnabled ? html`<section class="panel dashboard-content-panel"><div class="panel-heading"><div><p class="eyebrow">공개 콘텐츠</p><h2>콘텐츠 현황</h2></div><a class="text-link" href="/admin/boards">콘텐츠 관리</a></div><div class="content-metrics"><a class="content-metric" href="/admin/boards"><span class="content-metric-name">게시판</span><span class="content-metric-total"><small>전체</small><strong>${contentCounts.posts ?? 0}</strong></span><span class="content-metric-published"><small>공개</small><b>${contentCounts.publishedPosts ?? 0}</b></span></a><a class="content-metric" href="/admin/comments"><span class="content-metric-name">오늘 작성</span><span class="content-metric-total"><small>게시글</small><strong>${counts.newPosts ?? 0}</strong></span></a></div></section>` : ''}
    </div>` : '';
  return adminLayout('대시보드', html`${welcome}${shopSection}${inquirySection}${detailPanels}`, '/admin', enabledIds);
}
type ListOptions = { page?: number; total?: number; pageSize?: number; search?: string; filter?: string; mediaType?: string; mediaUsage?: string; mediaUploadOpen?: boolean; mediaPolicy?: MediaPolicy; commentsBoard?: string; commentsBoards?: Array<{ slug: string; name: string }>; enabledModuleIds?: ReadonlySet<string>; boardSettings?: { open: boolean; tab: string; fields: BoardField[] } };

export function adminInquiriesPage(items: InquiryListRow[], filter = '', search = '', options: ListOptions = {}) {
  const page = options.page ?? 1;
  const total = options.total ?? items.length;
  const pageSize = options.pageSize ?? 20;
  return adminLayout('문의 관리', html`${adminListHeading('문의 관리', '고객 문의를 확인하고 답변과 처리 상태를 관리합니다.', total)}<section class="panel admin-list-panel"><div class="filter-chips"><a class="${`filter-chip ${!filter ? 'active' : ''}`}" href="/admin/inquiries">전체</a>${(Object.entries(statusLabels) as [InquiryStatus, string][]).map(([value, label]) => html`<a class="${`filter-chip ${filter === value ? 'active' : ''}`}" href=${`/admin/inquiries?status=${value}`}>${label}</a>`)}</div>${adminListFilters('/admin/inquiries', html`${adminSearchField('inquiry-search', search, '제목 또는 접수번호로 검색', '문의 검색')}${filter ? html`<input type="hidden" name="status" value="${filter}"/>` : ''}`, search || filter ? '/admin/inquiries' : '')}${adminInquiryTable(items)}${pagination('/admin/inquiries', { page, total, pageSize, q: search, status: filter })}</section>`,'/admin/inquiries');
}

function adminInquiryTable(items: InquiryListRow[]) {
  return items.length ? html`<div class="admin-table-wrap"><table class="admin-table admin-inquiry-table"><thead><tr><th>문의</th><th>분류</th><th>상태</th><th>접수일</th><th><span class="skip">동작</span></th></tr></thead><tbody>${items.map(item => html`<tr><td data-label="문의"><a class="table-title" href=${`/admin/inquiries/${item.id}`}><span class="code-small">${item.public_code}</span><strong>${item.subject}</strong></a></td><td data-label="분류">${categoryLabels[item.category] ?? item.category}</td><td data-label="상태"><span class="${`status ${item.status}`}">${statusLabels[item.status]}</span></td><td data-label="접수일">${adminTime(item.created_at)}</td><td data-label="동작"><a class="table-action" href=${`/admin/inquiries/${item.id}`}>열기</a></td></tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>${'검색 조건에 맞는 문의가 없습니다.'}</strong><p>새 문의가 접수되면 이곳에서 바로 확인할 수 있습니다.</p><a class="button ghost small" href="/admin/inquiries">전체 문의 보기</a></div>`;
}

export function adminInquirySettingsPage(settings: Record<string, string>) {
  const passwordConfigured = settings.smtp_password_configured === '1';
  const emailEnabled = settings.inquiry_email_enabled === '1';
  return adminLayout('문의 설정', html`<div class="admin-page-heading"><div><h2>문의 설정</h2><p class="muted">새 상담문의가 접수되면 지정한 이메일로 알림을 보냅니다.</p></div></div><section class="panel editor-panel inquiry-settings-panel"><form data-inquiry-email-settings><section class="settings-section"><div class="settings-section-heading"><div><h3>이메일 알림</h3><p class="muted">알림을 켠 뒤 수신 주소와 메일 연결을 설정합니다.</p></div></div>${adminToggle('inquiry_email_enabled', emailEnabled, '새 문의 이메일 알림 사용')}<p class="settings-state-note ${emailEnabled ? 'is-enabled' : ''}" data-inquiry-email-state role="status">${emailEnabled ? '새 문의 알림이 켜져 있습니다.' : '현재 꺼져 있습니다. 필요한 경우 토글을 켜고 SMTP 세부 설정을 펼쳐 주세요.'}</p><div class="field"><label for="inquiry-notification-email">알림 수신 이메일</label><input id="inquiry-notification-email" name="inquiry_notification_email" type="text" value="${settings.inquiry_notification_email ?? ''}" placeholder="office@example.com" /><small>여러 주소는 쉼표나 줄바꿈으로 구분합니다.</small></div><div class="field"><label for="inquiry-subject-prefix">메일 제목 앞머리</label><input id="inquiry-subject-prefix" name="inquiry_subject_prefix" value="${settings.inquiry_subject_prefix ?? ''}" maxlength="100" placeholder="[세무사 이재홍]" /></div></section><details class="settings-section admin-conditional-settings" data-inquiry-smtp-details${emailEnabled ? html` open` : ''}><summary><span><strong>SMTP 연결 세부 설정</strong><small data-inquiry-smtp-summary>${emailEnabled ? '알림을 보내는 데 필요한 연결 정보' : '이메일 알림을 켜면 설정할 수 있습니다.'}</small></span><span class="settings-summary-action">${emailEnabled ? '접기' : '펼치기'}</span></summary><div class="settings-section-content"><div class="field"><label for="smtp-host">SMTP 서버</label><input id="smtp-host" name="smtp_host" value="${settings.smtp_host ?? ''}" maxlength="253" placeholder="smtp.example.com" autocomplete="off" /></div><div class="field"><label for="smtp-port">SMTP 포트</label><select id="smtp-port" name="smtp_port"><option value="465"${settings.smtp_port === '465' ? html` selected` : ''}>465 · SSL</option><option value="587"${settings.smtp_port === '587' || !settings.smtp_port ? html` selected` : ''}>587 · STARTTLS</option><option value="2525"${settings.smtp_port === '2525' ? html` selected` : ''}>2525 · STARTTLS</option></select><small>Worker 환경에서는 SMTP 25번 포트를 사용할 수 없습니다.</small></div><div class="field"><label for="smtp-security">보안 방식</label><select id="smtp-security" name="smtp_security"><option value="ssl"${settings.smtp_security === 'ssl' ? html` selected` : ''}>SSL</option><option value="starttls"${settings.smtp_security !== 'ssl' ? html` selected` : ''}>STARTTLS</option></select></div><div class="field"><label for="smtp-username">SMTP 사용자명</label><input id="smtp-username" name="smtp_username" value="${settings.smtp_username ?? ''}" autocomplete="username" /></div><div class="field"><label for="smtp-password">SMTP 비밀번호</label><input id="smtp-password" name="smtp_password" type="password" placeholder="${passwordConfigured ? '저장된 비밀번호 유지 · 변경 시 새로 입력' : 'SMTP 비밀번호'}" autocomplete="new-password" /><small>${passwordConfigured ? '비밀번호는 다시 표시하지 않습니다.' : '저장 시 암호화됩니다.'}</small></div>${passwordConfigured ? html`<div class="field">${adminToggle('smtp_password_clear', false, '저장된 SMTP 비밀번호 삭제')}</div>` : ''}<div class="field"><label for="smtp-from-email">보내는 이메일</label><input id="smtp-from-email" name="smtp_from_email" type="email" value="${settings.smtp_from_email ?? ''}" placeholder="no-reply@example.com" /></div><div class="field"><label for="smtp-from-name">보내는 이름</label><input id="smtp-from-name" name="smtp_from_name" value="${settings.smtp_from_name ?? ''}" maxlength="100" placeholder="세무사 이재홍 사무소" /></div><p class="notice compact-notice">SMTP 연결 테스트는 메일을 발송하지 않고 서버 연결과 인증만 확인합니다.</p></div></details><div class="form-actions"><button class="button" type="submit">변경사항 저장</button><button class="button ghost" type="button" data-inquiry-smtp-test>SMTP 연결 테스트</button><div class="form-message" data-form-message></div></div></form></section>`,'/admin/inquiries');
}

export function adminInquiryDetailPage(item: InquiryRow, contact: { name: string; phone: string; email: string }, replies: Array<{ id: number; body: string; created_at: number }>, history: Array<{ previous_status: InquiryStatus; next_status: InquiryStatus; actor_id: string; created_at: number }> = []) {
  const flow: InquiryStatus[] = ['received', 'reviewing', 'replied', 'closed'];
  const currentIndex = Math.max(0, flow.indexOf(item.status));
  const nextStatus = flow[currentIndex + 1];
  return adminLayout(`문의 ${item.public_code}`, html`
    <div class="admin-breadcrumb"><a href="/admin/inquiries">문의 관리</a><span aria-hidden="true">/</span><span>${item.public_code}</span></div>
    <div class="admin-detail-heading"><div><h2>${item.subject}</h2><p class="muted">${categoryLabels[item.category] ?? item.category} · 받은 시각 ${formatAdminDate(item.created_at)}</p></div></div>
    <section class="status-flow" aria-label="문의 처리 단계">
      <div class="status-flow-summary"><span>현재 단계</span><strong>${statusLabels[item.status]}</strong><p>${nextStatus ? `다음 가능한 상태는 ‘${statusLabels[nextStatus]}’입니다.` : '마지막 처리 단계입니다.'}</p></div>
      <ol class="status-flow-steps">${flow.map((status, index) => html`<li class="${`status-step ${index < currentIndex ? 'done' : ''} ${status === item.status ? 'current' : ''}`.trim()}" aria-label="${`${index + 1}단계 ${statusLabels[status]}${status === item.status ? ' 현재 단계' : index < currentIndex ? ' 완료' : ''}`}" aria-current=${status === item.status ? 'step' : undefined}><i aria-hidden="true">${index + 1}</i><b>${statusLabels[status]}</b></li>`)}</ol>
    </section>
    <div class="inquiry-detail">
      <div>
        <section class="panel inquiry-content-panel"><div class="panel-heading"><div><h3>문의 내용</h3></div><button class="button ghost small" type="button" data-copy=${item.body}>내용 복사</button></div><div class="message-box">${item.body}</div></section>
        <section class="panel inquiry-reply-panel"><div class="panel-heading"><div><h3>답변 이력</h3></div><span class="panel-count">${replies.length}건</span></div>
          ${replies.length ? replies.map(reply => html`<form class="reply reply-editor" data-admin-reply-edit data-id=${item.id} data-reply-id=${reply.id}><div class="reply-meta"><span>답변 ${adminTime(reply.created_at)}</span><span>고객에게 공개됨</span></div><div class="field"><label for=${`reply-${reply.id}`}>답변 내용</label><textarea id=${`reply-${reply.id}`} name="body" maxlength="5000" required>${reply.body}</textarea></div><div class="row-actions"><button class="button ghost small" type="submit">답변 수정</button></div><div class="form-message" data-form-message></div></form>`) : html`<p class="inquiry-reply-empty">아직 답변이 없습니다. 아래에서 첫 답변을 작성하세요.</p>`}
          <form class="reply-new" data-admin-reply data-id=${item.id}><div class="field"><label for="reply-body">새 답변 작성</label><small>답변을 등록하면 문의 상태가 자동으로 ‘답변 완료’로 변경됩니다.</small><textarea id="reply-body" name="body" maxlength="5000" placeholder="고객이 이해하기 쉬운 말로 답변을 작성해 주세요." required></textarea></div><button class="button" type="submit">답변 등록</button><div class="form-message" data-form-message></div></form>
        </section>
      </div>
      <aside>
        <section class="panel inquiry-process-panel"><div class="panel-heading"><div><h3>처리 관리</h3><p class="muted">답변과 메모는 서로 다른 공개 범위를 가집니다.</p></div></div>
          <form data-admin-status data-id=${item.id}><div class="field"><label for="inquiry-status">현재 상태</label><select id="inquiry-status" name="status" aria-label="처리 상태">${(Object.entries(statusLabels) as [InquiryStatus, string][]).map(([value, label]) => html`<option value="${value}"${item.status === value ? html` selected` : ''}>${label}</option>`)}</select></div><button class="button small full-button" type="submit">상태 저장</button><div class="form-message" data-form-message></div></form>
          <form data-admin-note data-id=${item.id}><div class="field"><label for="internal-note">내부 메모</label><small>고객에게 공개되지 않습니다.</small><textarea id="internal-note" name="note" maxlength="2000" placeholder="통화 내용이나 다음 확인 사항을 기록하세요.">${item.internal_note}</textarea></div><button class="button ghost small full-button" type="submit">메모 저장</button><div class="form-message" data-form-message></div></form>
        </section>
        <section class="panel inquiry-client-panel"><div class="panel-heading"><div><h3>의뢰인 정보</h3><p class="muted">문의 내용을 확인한 뒤 필요한 경우 연락처를 사용하세요.</p></div></div><dl class="contact-list"><div><dt>이름</dt><dd>${contact.name}</dd></div><div><dt>연락처</dt><dd><a class="text-link" href=${`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}>${contact.phone}</a></dd></div><div><dt>이메일</dt><dd>${contact.email ? html`<a class="text-link" href=${`mailto:${contact.email}`}>${contact.email}</a>` : '입력하지 않음'}</dd></div><div><dt>사례 활용</dt><dd><span class="${`consent ${item.publish_consent ? 'yes' : 'no'}`}">${item.publish_consent ? '공개 동의' : '미동의'}</span></dd></div></dl>${item.publish_consent ? html`<button class="button secondary small full-button" type="button" data-case-draft data-id=${item.id}>상담사례 초안 만들기</button><div class="form-message" data-form-message></div>` : html`<p class="notice compact-notice">사례 활용 미동의 문의는 공개 사례로 전환할 수 없습니다.</p>`}</section>
        ${history.length ? html`<section class="panel"><div class="panel-heading"><div><h3>처리 이력</h3></div><span class="panel-count">${history.length}건</span></div><ol class="status-history">${history.map(entry => html`<li><strong>${statusLabels[entry.previous_status]} → ${statusLabels[entry.next_status]}</strong><span>${adminTime(entry.created_at)} · ${entry.actor_id}</span></li>`)}</ol></section>` : ''}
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
  return adminLayout('상담사례', html`<div class="admin-page-heading"><div><h2>상담사례</h2><p class="muted">동의와 익명화 검토가 끝난 사례만 홈페이지에 공개합니다.</p></div>${items.length ? html`<a class="button" href="/admin/cases/new">사례 등록</a>` : ''}</div><section class="panel admin-list-panel"><form class="admin-toolbar" method="get"><div class="admin-search"><label class="skip" for="case-admin-search">사례 검색</label><input id="case-admin-search" name="q" value="${search}" maxlength="100" placeholder="제목·요약·슬러그 검색"/><button class="button small" type="submit">검색</button></div><select name="published" aria-label="공개 상태"><option value="">전체 상태</option><option value="1"${filter === '1' ? html` selected` : ''}>공개</option><option value="0"${filter === '0' ? html` selected` : ''}>비공개</option></select><a class="button ghost small" href="/admin/cases">초기화</a></form>${adminCaseTable(items)}${pagination('/admin/cases', { page, total, pageSize, q: search, published: filter })}</section>`,'/admin/cases');
}

function adminCaseTable(items: Array<Record<string, unknown>>) {
  return items.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>사례</th><th>분류</th><th>공개 상태</th><th>정렬</th><th>동작</th></tr></thead><tbody>${items.map(item => html`<tr><td data-label="사례"><a class="table-title" href=${`/admin/cases/${item.id}`}><span class="code-small">/${String(item.slug)}</span><strong>${String(item.title)}</strong><small>${String(item.summary)}</small></a></td><td data-label="분류">${categoryLabels[String(item.category)] ?? String(item.category)}</td><td data-label="공개 상태"><span class="${`publish-state ${item.published ? 'on' : 'off'}`}">${item.published ? '공개' : '비공개'}</span></td><td data-label="정렬">${String(item.sort_order ?? 0)}</td><td data-label="동작"><a class="table-action" href=${`/admin/cases/${item.id}`}>편집</a></td></tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>등록된 상담사례가 없습니다.</strong><p>문의 상세에서 동의한 문의를 사례 초안으로 만들거나 새 사례를 등록할 수 있습니다.</p><a class="button small" href="/admin/cases/new">첫 사례 등록</a></div>`;
}

export function adminCaseEditorPage(item?: Record<string, unknown>) {
  const editing = Boolean(item);
  return adminLayout(editing ? '상담사례 편집' : '상담사례 등록', html`<div class="admin-breadcrumb"><a href="/admin/cases">상담사례</a><span aria-hidden="true">/</span><span>${editing ? String(item?.title) : '새 사례'}</span></div><div class="admin-editor-heading"><div><h2>${editing ? '상담사례를 편집합니다.' : '새 상담사례를 등록합니다.'}</h2><p class="muted">고객을 식별할 수 있는 정보가 없는지 확인한 뒤 공개하세요.</p></div><a class="button ghost small" href="/admin/cases">목록으로</a></div><section class="panel editor-panel">${caseForm(item)}</section>`,'/admin/cases');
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
  return adminLayout(label, html`<div class="admin-page-heading"><div><h2>${selectedBoard === 'activity' ? '대외활동' : label}</h2><p class="muted">${selected === 'faq' ? '자주 묻는 질문과 답변을 관리합니다.' : selectedBoard === 'activity' ? '강의·출판·칼럼·수상 자료를 게시판의 한 갈래로 관리합니다.' : '공지와 일반 게시물의 공개 상태와 예약 시각을 관리합니다.'}</p></div>${items.length ? html`<a class="button" href=${`/admin/content/${selected}/new${selected === 'post' ? `?board=${selectedBoard}` : ''}`}>${selectedBoard === 'activity' ? '대외활동' : label} 등록</a>` : ''}</div><nav class="content-tabs admin-content-tabs" aria-label="콘텐츠 종류"><a class="content-tab ${selected === 'faq' ? 'active' : ''}" href="/admin/content?type=faq">FAQ</a><a class="content-tab ${selected === 'post' ? 'active' : ''}" href="/admin/content?type=post&board=notice">게시판</a></nav>${selected === 'post' ? html`<nav class="content-tabs admin-content-subtabs" aria-label="게시판 종류"><a class="content-tab ${selectedBoard === 'notice' ? 'active' : ''}" href="/admin/content?type=post&board=notice">일반 게시판</a><a class="content-tab ${selectedBoard === 'activity' ? 'active' : ''}" href="/admin/content?type=post&board=activity">대외활동</a></nav>` : ''}<section class="panel admin-list-panel"><form class="admin-toolbar" method="get"><input type="hidden" name="type" value="${selected}"/>${selected === 'post' ? html`<input type="hidden" name="board" value="${selectedBoard}"/>` : ''}<div class="admin-search"><label class="skip" for="content-admin-search">콘텐츠 검색</label><input id="content-admin-search" name="q" value="${search}" maxlength="100" placeholder="${selected === 'faq' ? '질문·답변 검색' : '제목·내용 검색'}"/><button class="button small" type="submit">검색</button></div>${selected === 'post' ? html`<select name="status" aria-label="게시 상태"><option value="">전체 상태</option>${Object.entries(postStatusLabels).map(([value,stateLabel])=>html`<option value="${value}"${filter === value ? html` selected` : ''}>${stateLabel}</option>`)}</select>` : html`<select name="published" aria-label="공개 상태"><option value="">전체 상태</option><option value="1"${filter === '1' ? html` selected` : ''}>공개</option><option value="0"${filter === '0' ? html` selected` : ''}>비공개</option></select>`}<a class="button ghost small" href=${`/admin/content?${listQuery}`}>초기화</a></form>${adminContentTable(selected, items, selectedBoard)}${pagination('/admin/content', { page, total, pageSize, type: selected, board: selected === 'post' ? selectedBoard : '', q: search, [selected === 'post' ? 'status' : 'published']: filter })}</section>` ,`/admin/content?${listQuery}`);
}

function adminContentTable(type: AdminContentType, items: Array<Record<string, unknown>>, board = 'notice') {
  const activity = type === 'post' && board === 'activity';
  const listHref = type === 'post' ? `/admin/content?type=post&board=${board}` : '/admin/content?type=faq';
  const newHref = type === 'post' ? `/admin/content/post/new?board=${board}` : '/admin/content/faq/new';
  if (!items.length) return html`<div class="empty admin-empty"><strong>등록된 ${activity ? '대외활동' : contentLabels[type]}이(가) 없습니다.</strong><p>새 항목을 등록하면 이 목록에서 편집하고 공개할 수 있습니다.</p><a class="button small" href=${newHref}>${activity ? '대외활동' : contentLabels[type]} 등록</a></div>`;
  return html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>${type === 'faq' ? '질문' : '콘텐츠'}</th><th>${activity ? '분류' : type === 'post' ? '유형' : '상태'}</th><th>${type === 'faq' ? '정렬' : activity ? '행사일' : '상태·시각'}</th><th>동작</th></tr></thead><tbody>${items.map(item => html`<tr><td data-label=${type === 'faq' ? '질문' : '콘텐츠'}><a class="table-title" href=${type === 'post' ? `/admin/content/post/${item.id}?board=${board}` : `/admin/content/faq/${item.id}`} >${type === 'faq' ? html`<strong>${String(item.question)}</strong><small>${String(item.answer)}</small>` : html`<span class="code-small">${activity ? String(item.event_date ?? '날짜 미입력') : `/${String(item.slug)}`}</span><strong>${String(item.title)}</strong><small>${String(item.excerpt ?? item.body ?? '')}</small>`}</a></td><td data-label=${activity ? '분류' : type === 'post' ? '유형' : '상태'}>${activity ? adminActivityCategoryLabel(item.activity_category) : type === 'post' ? String(postTypeLabels[String(item.type)] ?? item.type) : html`<span class="${`publish-state ${item.published ? 'on' : 'off'}`}">${item.published ? '공개' : '비공개'}</span>`}</td><td data-label=${type === 'faq' ? '정렬' : activity ? '행사일' : '상태·시각'}>${type === 'faq' ? String(item.sort_order ?? 0) : activity ? String(item.event_date ?? '날짜 미입력') : html`<span class="${`publish-state ${item.status === 'published' ? 'on' : 'off'}`}">${postStatusLabels[String(item.status)] ?? item.status}</span><small class="code-small">${item.status === 'scheduled' && item.scheduled_at ? adminDateFrom(item.scheduled_at) : adminDateFrom(item.updated_at, item.created_at)}</small>`}</td><td data-label="동작"><a class="table-action" href=${type === 'post' ? `/admin/content/post/${item.id}?board=${board}` : `/admin/content/faq/${item.id}`}>편집</a></td></tr>`)}</tbody></table></div>`;
}

export function adminContentEditorPage(type: string, item?: Record<string, unknown>, _revisions: Array<Record<string, unknown>> = [], board = 'notice', customFields: BoardField[] = [], customValues: Record<string, string> = {}) {
  const selected = (['faq', 'post'] as string[]).includes(type) ? type as AdminContentType : 'faq';
  const selectedBoard = selected === 'post' ? String(item?.board ?? board ?? 'notice') : 'notice';
  const editing = Boolean(item);
  const label = contentLabels[selected];
  const editorEntity = selected === 'faq' || selectedBoard === 'faq' ? '자주 묻는 질문' : selectedBoard === 'activity' ? '대외활동' : selectedBoard === 'case' ? '상담사례' : '공지사항';
  const listHref = selected === 'post' ? `/admin/boards/${encodeURIComponent(selectedBoard)}` : '/admin/boards/faq';
  const editorDescription = selectedBoard === 'case'
    ? '사례의 핵심 내용과 익명화 상태를 확인한 뒤 저장하세요.'
    : selected === 'faq'
      ? '질문과 답변을 입력한 뒤 공개 상태를 확인하세요.'
      : selectedBoard === 'activity'
        ? '활동 내용을 입력한 뒤 공개 상태와 행사 정보를 확인하세요.'
        : '제목과 본문을 입력한 뒤 게시 상태를 확인하세요.';
  const adminActive = listHref;
  const editorFormId = 'admin-content-form';
  return adminLayout(editing ? `${editorEntity} 수정` : `${editorEntity} 등록`, html`<div class="admin-breadcrumb"><a href=${listHref}>${editorEntity}</a><span aria-hidden="true">/</span><span>${editing ? String(item?.title ?? item?.question) : `새 ${editorEntity}`}</span></div><div class="admin-editor-heading"><div><h2>${editing ? `${editorEntity} 수정` : `새 ${editorEntity} 등록`}</h2><p class="muted">${editorDescription}</p></div><div class="admin-editor-heading-actions"><a class="button ghost small" href=${listHref}>목록으로</a>${editing && selected === 'post' ? html`<a class="button ghost" href="/admin/posts/${String(item?.id)}/preview" target="_blank" rel="noopener">미리보기</a>` : ''}<button class="button" type="submit" form=${editorFormId} data-admin-editor-submit>${editing ? '변경사항 저장' : '등록하기'}</button></div></div><section class="panel editor-panel">${contentForm(selected, item, selectedBoard, customFields, customValues, editorFormId)}</section>`, adminActive);
}

const boardTypeLabels: Record<string, string> = { post: '일반', faq: 'FAQ', case: '상담사례', activity: '대외활동' };
const boardAccessLabels: Record<string, string> = { disabled: '사용 안 함', admin: '관리자만', members: '회원', public: '회원·비회원' };

export function adminToggle(name: string, checked: boolean, label: string, className = '') {
  return html`<label class="${`admin-toggle ${className}`.trim()}"><input type="checkbox" name="${name}"${checked ? html` checked` : ''} /><span class="admin-toggle-track" aria-hidden="true"><span class="admin-toggle-thumb"></span></span><span class="admin-toggle-label">${label}</span></label>`;
}

export function adminModuleToggle(name: string, checked: boolean, label: string, description: string) {
  return html`<label class="admin-toggle admin-module-toggle"><span class="admin-toggle-label"><strong>${label}</strong><small>${description}</small></span><input type="checkbox" name="${name}"${checked ? html` checked` : ''} /><span class="admin-toggle-track" aria-hidden="true"><span class="admin-toggle-thumb"></span></span></label>`;
}

function boardCheck(name: string, checked: boolean) {
  const label = name === 'categories_enabled' ? '카테고리 사용' : name === 'comments_enabled' ? '댓글 사용' : name === 'attachments_enabled' ? '첨부파일 사용' : name === 'private_enabled' ? '비밀글 사용' : name === 'member_only' ? '회원 전용' : name === 'search_enabled' ? '검색 사용' : name === 'captcha_enabled' ? '비회원 CAPTCHA 사용' : name === 'admin_menu_posts_enabled' ? '관리자 메뉴에 게시글 표시' : name === 'enabled' ? '게시판 사용' : name === 'required' ? '필수 입력' : '사용';
  return adminToggle(name, checked, label);
}

export function adminBoardsPage(boards: BoardRow[], drawerOpen = false, settingsBoard?: BoardRow, settingsFields: BoardField[] = [], settingsTab = 'basic', options: { search?: string; status?: string } = {}, settingsFieldsByBoard: Readonly<Record<string, BoardField[]>> = {}, canManageBoards = true) {
  const createDrawer = adminDrawer('board-create', '게시판 추가', html`<form class="admin-board-create-form" data-admin-board-form data-id="">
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
  return adminLayout('게시판', html`
    ${adminListHeading('게시판', '공지, FAQ, 상담사례와 대외활동을 같은 게시물 관리 흐름으로 운영합니다.', filteredBoards.length, html`<button class="button" type="button" data-admin-drawer-open="board-create" aria-haspopup="dialog">게시판 추가</button>`)}
    <section class="panel admin-list-panel">${adminListFilters('/admin/boards', html`${adminSearchField('board-search', search, '게시판 이름·ID·설명 검색', '게시판 검색')}<select name="status" aria-label="게시판 상태"><option value=""${!status ? html` selected` : ''}>전체 상태</option><option value="enabled"${status === 'enabled' ? html` selected` : ''}>사용 중</option><option value="disabled"${status === 'disabled' ? html` selected` : ''}>중지</option></select>`, hasFilters ? '/admin/boards' : '')}<div class="admin-table-wrap"><table class="admin-table admin-board-table"><thead><tr><th>게시판</th><th>게시물</th><th><span class="skip">관리</span></th></tr></thead><tbody>${filteredBoards.map(board => html`<tr><td data-label="게시판"><a class="table-title" href=${`/admin/boards/${board.slug}`}><span class="board-title-line"><strong>${board.name}</strong><code class="board-slug">${board.slug}</code>${!board.enabled ? html`<span class="board-disabled-state">중지</span>` : ''}</span><small class="board-description">${board.description}</small></a></td><td data-label="게시물"><a class="board-post-count" href=${`/admin/boards/${board.slug}`}><strong>${Number(board.post_count ?? 0)}</strong><span>개<span class="skip"> 게시물 보기</span></span></a></td><td data-label="관리"><a class="button ghost small board-settings-link" href=${`/admin/boards?drawer=settings&board=${encodeURIComponent(board.slug)}&tab=basic`} data-admin-drawer-open=${canManageBoards ? `board-settings-${board.slug}` : undefined} data-drawer-query=${canManageBoards ? 'settings' : undefined} data-drawer-board=${canManageBoards ? board.slug : undefined} data-drawer-tab=${canManageBoards ? 'basic' : undefined} aria-haspopup=${canManageBoards ? 'dialog' : undefined}>설정</a></td></tr>`)}</tbody></table></div>${!filteredBoards.length ? html`<div class="empty admin-empty"><strong>${hasFilters ? '조건에 맞는 게시판이 없습니다.' : '등록된 게시판이 없습니다.'}</strong><p>${hasFilters ? '검색어나 상태 필터를 바꾸거나 초기화해 보세요.' : '새 게시판을 만들면 게시물과 설정을 함께 관리할 수 있습니다.'}</p>${hasFilters ? html`<a class="button ghost small" href="/admin/boards">필터 초기화</a>` : ''}</div>` : ''}</section>${createDrawer}${settingsDrawers}`,'/admin/boards');
}

export function adminBoardPostsPage(board: BoardRow, items: Array<Record<string, unknown>>, options: ListOptions = {}) {
  const page = options.page ?? 1;
  const total = options.total ?? items.length;
  const pageSize = options.pageSize ?? board.posts_per_page;
  const search = options.search ?? '';
  const filter = options.filter ?? '';
  const activity = board.slug === 'activity';
  const hasCategory = activity || (Boolean(board.categories_enabled) && items.some((item) => String(item.category ?? '').trim() !== ''));
  const settingsDrawer = options.boardSettings ? boardSettingsDrawer(board, options.boardSettings.fields, options.boardSettings.tab, options.boardSettings.open) : '';
  return adminLayout(board.name, html`
    <div class="admin-breadcrumb"><a href="/admin/boards">게시판</a><span>/</span><span>${board.name}</span></div>
    ${adminListHeading(board.name, board.description || '게시판 게시물을 관리합니다.', total, html`<a class="button ghost" href=${`/admin/boards/${encodeURIComponent(board.slug)}?drawer=settings&tab=basic`} data-admin-drawer-open=${options.boardSettings ? `board-settings-${board.slug}` : undefined} data-drawer-query=${options.boardSettings ? 'settings' : undefined} data-drawer-board=${options.boardSettings ? board.slug : undefined} data-drawer-tab=${options.boardSettings ? 'basic' : undefined} aria-haspopup=${options.boardSettings ? 'dialog' : undefined}>게시판 설정</a><a class="button" href=${`/admin/boards/${encodeURIComponent(board.slug)}/new`}>글 작성</a>`)}
    <section class="panel admin-list-panel" data-admin-list>
      ${adminListFilters(`/admin/boards/${encodeURIComponent(board.slug)}`, html`${adminSearchField('board-post-search', search, '제목·내용·슬러그 검색', '게시물 검색')}<select name="status" aria-label="게시 상태"><option value="">전체 상태</option><option value="draft"${filter === 'draft' ? html` selected` : ''}>임시저장</option><option value="scheduled"${filter === 'scheduled' ? html` selected` : ''}>예약</option><option value="published"${filter === 'published' ? html` selected` : ''}>공개</option><option value="archived"${filter === 'archived' ? html` selected` : ''}>보관</option></select>`, search || filter ? `/admin/boards/${encodeURIComponent(board.slug)}` : '')}
      <form class="admin-bulk-bar" data-admin-bulk data-endpoint=${`/api/admin/boards/${board.slug}/posts/bulk`} hidden><span class="admin-bulk-summary" role="status" aria-live="polite"><strong data-admin-selected-count>0</strong>개 게시물 선택됨</span><select name="action" aria-label="선택한 게시물 작업"><option value="">선택 작업</option><option value="published">공개</option><option value="draft">비공개</option><option value="archived">보관</option><option value="delete">삭제</option></select><button class="button ghost small" type="submit">일괄 적용</button></form>
       ${items.length ? html`<div class="admin-table-wrap"><table class="admin-table admin-board-posts-table ${hasCategory ? 'has-category' : 'without-category'}"><thead><tr><th><input class="admin-row-check" type="checkbox" data-admin-select-all aria-label="전체 선택"/></th><th>게시물</th>${hasCategory ? html`<th>분류</th>` : ''}<th>상태</th><th>작성일</th></tr></thead><tbody>${items.map(item => html`<tr><td data-label="선택"><input class="admin-row-check" type="checkbox" value="${String(item.id)}" data-admin-row-select aria-label="${`${String(item.title)} 선택`}"/></td><td data-label="게시물"><a class="table-title" href=${`/admin/boards/${board.slug}/${item.id}`}><strong>${String(item.title)}</strong><small class="post-slug">/${String(item.slug)}</small>${String(item.excerpt ?? '').trim() ? html`<small class="post-excerpt">${String(item.excerpt)}</small>` : ''}</a></td>${hasCategory ? html`<td data-label="분류">${activity ? adminActivityCategoryLabel(item.activity_category ?? item.category) : String(item.category ?? '')}</td>` : ''}<td data-label="상태"><span class="${`publish-state ${item.status === 'published' ? 'on' : item.approval_status === 'pending' ? 'pending' : 'off'}`} ">${item.approval_status === 'pending' ? '승인 대기' : ({ draft: '임시저장', scheduled: '예약', published: '공개', archived: '보관' } as Record<string,string>)[String(item.status)] ?? String(item.status)}</span></td><td data-label="작성일">${adminDateFrom(item.updated_at, item.created_at)}</td></tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>${activity ? '등록된 대외활동이 없습니다.' : '등록된 게시물이 없습니다.'}</strong><p>${activity ? '대외활동 자료를 등록하면 이 목록에서 관리할 수 있습니다.' : '첫 게시물을 작성하면 이 목록에서 관리할 수 있습니다.'}</p></div>`}
      ${pagination(`/admin/boards/${board.slug}`, { page, total, pageSize, q: search, status: filter })}
    </section>${settingsDrawer}`,'/admin/boards');
}

export function adminCommentsPage(items: Array<Record<string, unknown>>, options: ListOptions = {}) {
  const page = options.page ?? 1;
  const total = options.total ?? items.length;
  const pageSize = options.pageSize ?? 30;
  const filter = options.filter ?? '';
  const search = options.search ?? '';
  const board = options.commentsBoard ?? '';
  const boards = options.commentsBoards ?? [];
  return adminLayout('댓글 목록', html`<div class="admin-breadcrumb"><a href="/admin/boards">게시판</a><span>/</span><span>댓글 목록</span></div>${adminListHeading('댓글 목록', '게시판 댓글을 승인·거절·스팸 처리합니다.', total)}<section class="panel admin-list-panel" data-admin-list>${adminListFilters('/admin/comments', html`${adminSearchField('comment-search', search, '댓글 내용·작성자·게시글 검색', '댓글 검색')}<select name="status" aria-label="댓글 상태"><option value="">전체 상태</option>${[['pending','승인 대기'],['approved','승인'],['rejected','거절'],['spam','스팸']].map(([value,label]) => html`<option value="${value}"${filter === value ? html` selected` : ''}>${label}</option>`)}</select><select name="board" aria-label="게시판"><option value="">전체 게시판</option>${boards.map(item => html`<option value="${item.slug}"${board === item.slug ? html` selected` : ''}>${item.name}</option>`)}</select>`, search || filter || board ? '/admin/comments' : '')}<form class="admin-bulk-bar" data-admin-bulk data-endpoint="/api/admin/comments/bulk" hidden><span class="admin-bulk-summary" role="status" aria-live="polite"><strong data-admin-selected-count>0</strong>개 댓글 선택됨</span><select name="action" aria-label="댓글 일괄 작업"><option value="">선택 작업</option><option value="approved">승인</option><option value="rejected">거절</option><option value="spam">스팸</option><option value="delete">삭제</option></select><button class="button ghost small" type="submit">적용</button></form>${items.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th><input class="admin-row-check" type="checkbox" data-admin-select-all aria-label="전체 선택"/></th><th>댓글</th><th>게시판·게시글</th><th>상태</th><th>작성일</th></tr></thead><tbody>${items.map(item => html`<tr><td data-label="선택"><input class="admin-row-check" type="checkbox" value="${String(item.id)}" data-admin-row-select aria-label="댓글 선택"/></td><td data-label="댓글"><div class="table-title"><strong>${String(item.guest_name || item.user_name || '회원')}</strong><small>${String(item.body)}</small></div></td><td data-label="게시판·게시글"><a class="table-action" href=${`/admin/boards/${item.board}/${item.post_id}`}>${String(item.board_name || item.board)}</a><small>${String(item.post_title)}</small></td><td data-label="상태"><span class="${`publish-state ${item.status === 'approved' ? 'on' : item.status === 'pending' ? 'pending' : 'off'}`}">${({ pending: '승인 대기', approved: '승인', rejected: '거절', spam: '스팸' } as Record<string,string>)[String(item.status)] ?? item.status}</span></td><td data-label="작성일">${formatAdminDate(item.created_at)}</td></tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>${search || filter || board ? '조건에 맞는 댓글이 없습니다.' : '댓글이 없습니다.'}</strong><p>${search || filter || board ? '검색어나 필터를 바꾸거나 초기화해 다시 확인해 주세요.' : '새 댓글이 등록되면 이곳에서 확인할 수 있습니다.'}</p>${search || filter || board ? html`<a class="button ghost small" href="/admin/comments">필터 초기화</a>` : ''}</div>`}${pagination('/admin/comments', { page, total, pageSize, q: search, status: filter, board })}</section>`,'/admin/comments');
}

function legacyAdminBoardEditorPage(board?: BoardRow, settings = false) {
  const editing = Boolean(board);
  const item = board ?? {} as BoardRow;
  return adminLayout(editing ? `${board?.name} 설정` : '게시판 추가', html`<div class="admin-breadcrumb"><a href="/admin/boards">게시판</a><span>/</span><span>${editing ? board?.name : '새 게시판'}</span></div><div class="admin-editor-heading"><div><h2>${editing ? (settings ? `${board?.name} 설정` : '게시판 설정') : '새 게시판 추가'}</h2><p class="muted">게시판의 기본 정보와 공개·작성 정책을 설정합니다.</p></div><a class="button ghost small" href=${editing ? `/admin/boards/${board?.slug}` : '/admin/boards'}>목록으로</a></div><section class="panel editor-panel"><form data-admin-board-form data-id=${editing ? board?.slug : ''}><div class="field-grid"><div class="field"><label for="board-name">게시판 이름</label><input id="board-name" name="name" value="${String(item.name ?? '')}" maxlength="100" required/></div><div class="field"><label for="board-slug">게시판 ID / slug</label><input id="board-slug" name="slug" value="${String(item.slug ?? '')}" pattern="[a-z0-9\\-]+" maxlength="64" ${editing ? 'readonly' : ''} required/><small>영문 소문자, 숫자, 하이픈만 사용합니다.</small></div><div class="field"><label for="board-write-access">글 작성 권한</label><select id="board-write-access" name="write_access">${Object.entries(boardAccessLabels).map(([value,label]) => html`<option value="${value}"${item.write_access === value ? html` selected` : ''}>${label}</option>`)}</select></div><div class="field full"><label for="board-description">설명</label><textarea id="board-description" name="description" maxlength="500">${String(item.description ?? '')}</textarea></div><div class="field"><label for="board-comment-access">댓글 작성 권한</label><select id="board-comment-access" name="comment_access"><option value="disabled"${item.comment_access === 'disabled' ? html` selected` : ''}>사용 안 함</option><option value="members"${item.comment_access === 'members' ? html` selected` : ''}>회원</option><option value="public"${item.comment_access === 'public' ? html` selected` : ''}>회원·비회원</option></select></div><div class="field"><label for="board-approval-policy">승인 정책</label><select id="board-approval-policy" name="approval_policy"><option value="none"${item.approval_policy === 'none' ? html` selected` : ''}>자동 승인</option><option value="guest"${item.approval_policy === 'guest' ? html` selected` : ''}>비회원만 승인</option><option value="all"${item.approval_policy === 'all' ? html` selected` : ''}>모두 승인 대기</option></select></div><div class="field"><label for="board-page-size">페이지당 게시물</label><input id="board-page-size" name="posts_per_page" type="number" min="1" max="100" value="${String(item.posts_per_page ?? 20)}" required/></div><div class="field"><label for="board-sort">기본 정렬</label><select id="board-sort" name="default_sort"><option value="updated_desc"${item.default_sort === 'updated_desc' ? html` selected` : ''}>최근 수정순</option><option value="created_desc"${item.default_sort === 'created_desc' ? html` selected` : ''}>최신 작성순</option><option value="display_asc"${item.default_sort === 'display_asc' ? html` selected` : ''}>정렬 순서순</option><option value="event_desc"${item.default_sort === 'event_desc' ? html` selected` : ''}>행사일 최신순</option></select></div><div class="field"><label for="board-editor">에디터</label><select id="board-editor" name="editor_type"><option value="plain"${item.editor_type !== 'rich' ? html` selected` : ''}>기본 입력</option><option value="rich"${item.editor_type === 'rich' ? html` selected` : ''}>서식 입력</option></select></div><div class="field"><label for="board-max-file">첨부 최대 용량</label><input id="board-max-file" name="max_attachment_bytes" type="number" min="0" max="52428800" value="${String(item.max_attachment_bytes ?? 10485760)}" required/><small>바이트 단위. 0이면 첨부를 사용하지 않습니다.</small></div><div class="field full"><label>사용 기능</label><div class="checkbox-grid">${boardCheck('categories_enabled', Boolean(item.categories_enabled ?? 1))}${boardCheck('comments_enabled', Boolean(item.comments_enabled))}${boardCheck('attachments_enabled', Boolean(item.attachments_enabled ?? 1))}${boardCheck('private_enabled', Boolean(item.private_enabled))}${boardCheck('member_only', Boolean(item.member_only))}${boardCheck('search_enabled', Boolean(item.search_enabled ?? 1))}${boardCheck('captcha_enabled', Boolean(item.captcha_enabled ?? 1))}</div></div><div class="field"><label for="board-seo-title">SEO 제목</label><input id="board-seo-title" name="seo_title" value="${String(item.seo_title ?? '')}" maxlength="100"/></div><div class="field"><label for="board-date-format">날짜 형식</label><input id="board-date-format" name="date_format" value="${String(item.date_format ?? 'YYYY.MM.DD')}" maxlength="30"/></div><div class="field full"><label for="board-seo-description">SEO 설명</label><textarea id="board-seo-description" name="seo_description" maxlength="200">${String(item.seo_description ?? '')}</textarea></div></div>${boardCheck('enabled', item.enabled === undefined || Boolean(item.enabled))}<div class="form-actions"><button class="button" type="submit">${editing ? '변경사항 저장' : '게시판 만들기'}</button><div class="form-message" data-form-message></div></div></form></section>`,'/admin/boards');
}

const boardSettingsTabs = [
  ['basic', '기본 설정'],
  ['permissions', '권한 설정'],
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
};

function boardSettingsTabNav(slug: string, tab: string, drawer = false) {
  return html`<nav class="board-settings-tabs" aria-label="게시판 설정" role="tablist">${boardSettingsTabs.map(([value, label]) => {
    const href = drawer
      ? `?drawer=settings&board=${encodeURIComponent(slug)}&tab=${value}`
      : `/admin/boards/${encodeURIComponent(slug)}/settings?tab=${value}`;
    return html`<a class="${`board-settings-tab ${tab === value ? 'is-active' : ''}`}" data-board-settings-tab="true" data-tab=${value} href=${href} role="tab" aria-selected=${tab === value ? 'true' : 'false'}>${label}</a>`;
  })}</nav>`;
}

function boardSettingsForm(board: BoardRow, tab: string) {
  const actions = html`<div class="form-actions board-settings-actions"><button class="button" type="submit">변경사항 저장</button><div class="form-message" data-form-message></div></div>`;
  const formStart = html`<form data-admin-board-form data-id=${board.slug} data-tab=${tab}>`;
  const controlId = (name: string) => `board-${board.slug}-${tab}-${name}`;
  if (tab === 'permissions') return html`${formStart}<div class="field-grid board-settings-grid"><div class="field"><label for=${controlId('write-access')}>글 작성 권한</label><select id=${controlId('write-access')} name="write_access">${Object.entries(boardAccessLabels).map(([value, label]) => html`<option value="${value}"${board.write_access === value ? html` selected` : ''}>${label}</option>`)}</select></div><div class="field"><label for=${controlId('comment-access')}>댓글 작성 권한</label><select id=${controlId('comment-access')} name="comment_access"><option value="disabled"${board.comment_access === 'disabled' ? html` selected` : ''}>사용 안 함</option><option value="members"${board.comment_access === 'members' ? html` selected` : ''}>회원</option><option value="public"${board.comment_access === 'public' ? html` selected` : ''}>회원·비회원</option></select></div><div class="field"><label for=${controlId('approval-policy')}>승인 정책</label><select id=${controlId('approval-policy')} name="approval_policy"><option value="none"${board.approval_policy === 'none' ? html` selected` : ''}>자동 승인</option><option value="guest"${board.approval_policy === 'guest' ? html` selected` : ''}>비회원만 승인 대기</option><option value="all"${board.approval_policy === 'all' ? html` selected` : ''}>모두 승인 대기</option></select></div><div class="field field-checkbox-stack"><label>게시판 접근</label>${boardCheck('member_only', Boolean(board.member_only))}${boardCheck('private_enabled', Boolean(board.private_enabled))}</div><div class="field field-checkbox-stack"><label>작성 보안</label>${boardCheck('captcha_enabled', Boolean(board.captcha_enabled ?? 1))}<small>비회원 글 작성 시 산술 CAPTCHA를 요구합니다.</small></div></div>${actions}</form>`;
  if (tab === 'features') return html`${formStart}<div class="field-grid board-settings-grid">${boardCheck('categories_enabled', Boolean(board.categories_enabled ?? 1))}${boardCheck('comments_enabled', Boolean(board.comments_enabled))}${boardCheck('attachments_enabled', Boolean(board.attachments_enabled ?? 1))}${boardCheck('search_enabled', Boolean(board.search_enabled ?? 1))}<div class="field">${boardCheck('admin_menu_posts_enabled', Boolean(board.admin_menu_posts_enabled))}</div><div class="field"><label for=${controlId('editor')}>에디터 유형</label><select id=${controlId('editor')} name="editor_type"><option value="plain"${board.editor_type !== 'rich' ? html` selected` : ''}>기본 입력</option><option value="rich"${board.editor_type === 'rich' ? html` selected` : ''}>서식 입력</option></select></div><div class="field"><label for=${controlId('max-file')}>첨부파일 최대 용량</label><input id=${controlId('max-file')} name="max_attachment_bytes" type="number" min="0" max="52428800" value="${String(board.max_attachment_bytes ?? 10485760)}" required/><small>바이트 단위. 0이면 첨부파일을 사용하지 않습니다.</small></div></div>${actions}</form>`;
  if (tab === 'display') return html`${formStart}<div class="field-grid board-settings-grid"><div class="field"><label for=${controlId('page-size')}>페이지당 게시글 수</label><input id=${controlId('page-size')} name="posts_per_page" type="number" min="1" max="100" value="${String(board.posts_per_page ?? 20)}" required/></div><div class="field"><label for=${controlId('sort')}>기본 정렬</label><select id=${controlId('sort')} name="default_sort"><option value="updated_desc"${board.default_sort === 'updated_desc' ? html` selected` : ''}>최근 수정순</option><option value="created_desc"${board.default_sort === 'created_desc' ? html` selected` : ''}>최신 작성순</option><option value="display_asc"${board.default_sort === 'display_asc' ? html` selected` : ''}>정렬 순서순</option><option value="event_desc"${board.default_sort === 'event_desc' ? html` selected` : ''}>행사일 최신순</option></select></div><div class="field"><label for=${controlId('date-format')}>날짜 표시 형식</label><input id=${controlId('date-format')} name="date_format" value="${String(board.date_format ?? 'YYYY.MM.DD')}" maxlength="30"/><small>예: YYYY.MM.DD</small></div></div>${actions}</form>`;
  if (tab === 'seo') return html`${formStart}<div class="field-grid board-settings-grid"><div class="field"><label for=${controlId('seo-title')}>SEO 제목</label><input id=${controlId('seo-title')} name="seo_title" value="${String(board.seo_title ?? '')}" maxlength="100"/></div><div class="field full"><label for=${controlId('seo-description')}>SEO 설명</label><textarea id=${controlId('seo-description')} name="seo_description" maxlength="200">${String(board.seo_description ?? '')}</textarea></div></div>${actions}</form>`;
  return html`${formStart}<div class="field-grid board-settings-grid"><div class="field"><label for=${controlId('name')}>게시판 이름</label><input id=${controlId('name')} name="name" value="${String(board.name ?? '')}" maxlength="100" required/></div><div class="field"><label for=${controlId('slug')}>게시판 ID / slug</label><input id=${controlId('slug')} name="slug" value="${String(board.slug ?? '')}" maxlength="64" readonly/><small>기존 게시판의 ID는 호환성을 위해 변경할 수 없습니다.</small></div><div class="field full"><label for=${controlId('description')}>게시판 설명</label><textarea id=${controlId('description')} name="description" maxlength="500">${String(board.description ?? '')}</textarea></div><div class="field full field-checkbox-stack"><label>상태</label>${boardCheck('enabled', Boolean(board.enabled))}</div></div>${actions}</form>`;
}

function boardFieldForm(boardSlug: string, field?: BoardField) {
  const prefix = field ? `board-field-${boardSlug}-${field.id}` : `board-field-${boardSlug}-new`;
  const options = field ? fieldOptions(field).join('\n') : '';
  return html`<form class="board-field-editor" data-board-field-form data-board="${boardSlug}" data-id="${field?.id ?? ''}"><div class="field-grid board-field-editor-grid"><div class="field"><label for="${prefix}-label">필드명</label><input id="${prefix}-label" name="label" value="${field?.field_label ?? ''}" maxlength="100" required/></div><div class="field"><label for="${prefix}-key">고유 키</label><input id="${prefix}-key" name="key" value="${field?.field_key ?? ''}" pattern="[a-z][a-z0-9_]{0,63}" maxlength="64" ${field ? 'readonly' : ''} required/><small>영문 소문자, 숫자, 밑줄을 사용합니다.</small></div><div class="field"><label for="${prefix}-type">입력 유형</label><select id="${prefix}-type" name="type" ${field?.value_count ? 'disabled' : ''}>${Object.entries(customFieldTypeLabels).map(([value, label]) => html`<option value="${value}"${field?.field_type === value ? html` selected` : ''}>${label}</option>`)}</select>${field?.value_count ? html`<input type="hidden" name="type" value="${field.field_type}"/><small>저장된 값이 있어 입력 유형을 변경할 수 없습니다.</small>` : ''}</div><div class="field"><label for="${prefix}-sort">표시 순서</label><input id="${prefix}-sort" name="sort_order" type="number" min="0" max="1000000" value="${String(field?.sort_order ?? 0)}" required/></div><div class="field full"><label for="${prefix}-description">설명</label><input id="${prefix}-description" name="description" value="${field?.description ?? ''}" maxlength="500" placeholder="필드의 용도와 입력 조건을 안내합니다."/></div><div class="field full"><label for="${prefix}-placeholder">입력 안내 문구</label><input id="${prefix}-placeholder" name="placeholder" value="${field?.placeholder ?? ''}" maxlength="200"/></div><div class="field full"><label for="${prefix}-options">선택지</label><textarea id="${prefix}-options" name="options" rows="4" placeholder="단일 선택 유형에서 한 줄에 하나씩 입력">${options}</textarea><small>단일 선택 유형에서만 사용합니다.</small></div></div><div class="board-field-editor-options">${boardCheck('required', Boolean(field?.required))}${boardCheck('enabled', field ? Boolean(field.enabled) : true)}</div><div class="form-actions"><button class="button" type="submit">${field ? '필드 저장' : '필드 추가'}</button>${field ? html`<button class="button ghost small" type="button" data-board-field-disable data-id="${field.id}" ${field.enabled ? '' : 'disabled'}>${field.enabled ? '사용 안 함' : '사용 중지됨'}</button>` : ''}<div class="form-message" data-form-message></div></div></form>`;
}

function boardFieldsPanel(board: BoardRow, fields: BoardField[]) {
  return html`<section class="board-fields-panel"><div class="board-settings-section-head"><div><h3>사용자 정의 필드</h3><p class="muted">게시판마다 필요한 입력 항목을 추가합니다. 이미 값이 저장된 필드는 키와 유형을 바꿀 수 없고, 삭제 대신 사용 중지됩니다.</p></div></div><section class="board-field-locked"><h4>공통 필드</h4><div class="board-field-locked-list"><span>제목</span><span>본문</span><span>게시 상태</span><span>대표 이미지</span></div></section><div class="board-field-list" data-board-field-list>${fields.length ? fields.map((field, index) => html`<article class="${`board-field-row ${field.enabled ? '' : 'is-disabled'}`}" draggable=${field.enabled ? 'true' : 'false'} data-field-id=${field.id}><div class="board-field-row-head"><div class="board-field-row-title"><strong>${field.field_label}</strong><code>${field.field_key}</code><span class="${`status-badge ${field.enabled ? 'is-on' : 'is-off'}`}">${field.enabled ? '사용' : '사용 안 함'}</span></div><div class="board-field-row-actions"><button class="button ghost small" type="button" data-board-field-move="up" data-field-id=${field.id} ${index === 0 ? 'disabled' : ''}>위</button><button class="button ghost small" type="button" data-board-field-move="down" data-field-id=${field.id} ${index === fields.length - 1 ? 'disabled' : ''}>아래</button></div></div><div class="board-field-row-meta"><span>${customFieldTypeLabels[field.field_type] ?? field.field_type}</span><span>${field.required ? '필수' : '선택'}</span>${field.value_count ? html`<span>사용 중인 값 ${field.value_count}개</span>` : ''}</div><details class="board-field-details"><summary>필드 편집</summary>${boardFieldForm(board.slug, field)}</details></article>`) : html`<div class="empty board-field-empty"><strong>추가한 사용자 정의 필드가 없습니다.</strong><p>아래에서 첫 번째 필드를 추가할 수 있습니다.</p></div>`}</div><section class="board-field-new"><h4>필드 추가</h4>${boardFieldForm(board.slug)}</section></section>`;
}

function boardSettingsPanels(board: BoardRow, selectedTab: string, fields: BoardField[], renderAll = false) {
  const tabs = renderAll ? boardSettingsTabs.map(([value]) => value) : [selectedTab];
  return html`${tabs.map((value) => {
    const active = value === selectedTab;
    return html`<div class="${`board-settings-panel ${active ? '' : 'is-hidden'}`}" data-board-settings-panel data-tab=${value} role="tabpanel" aria-hidden=${active ? 'false' : 'true'}>${value === 'fields' ? html`<section class="panel editor-panel">${boardFieldsPanel(board, fields)}</section>` : html`<section class="panel editor-panel">${boardSettingsForm(board, value)}</section>`}</div>`;
  })}`;
}

function boardSettingsDrawer(board: BoardRow, fields: BoardField[], tab = 'basic', open = false) {
  const selectedTab = boardSettingsTabs.some(([value]) => value === tab) ? tab : 'basic';
  return adminDrawer(`board-settings-${board.slug}`, `${board.name} 설정`, html`${boardSettingsTabNav(board.slug, selectedTab, true)}<div class="board-settings-drawer-panels">${boardSettingsPanels(board, selectedTab, fields, true)}</div>`, open, '게시판', 'settings', board.slug);
}

export function adminBoardEditorPage(board?: BoardRow, _settings = false, tab = 'basic', fields: BoardField[] = []) {
  const editing = Boolean(board);
  const selectedTab = boardSettingsTabs.some(([value]) => value === tab) ? tab : 'basic';
  const body = !editing
    ? html`<section class="panel editor-panel"><form data-admin-board-form data-id=""><div class="field-grid board-settings-grid"><div class="field"><label for="board-name">게시판 이름</label><input id="board-name" name="name" maxlength="100" required/></div><div class="field"><label for="board-slug">게시판 ID / slug</label><input id="board-slug" name="slug" pattern="[a-z0-9\\-]+" maxlength="64" required/><small>영문 소문자, 숫자, 하이픈만 사용합니다.</small></div><div class="field full"><label for="board-description">게시판 설명</label><textarea id="board-description" name="description" maxlength="500"></textarea></div></div><input type="hidden" name="enabled" value="true"/><div class="form-actions"><button class="button" type="submit">게시판 만들기</button><div class="form-message" data-form-message></div></div></form></section>`
    : boardSettingsPanels(board as BoardRow, selectedTab, fields);
  const adminActive = editing ? `/admin/boards/${board?.slug}/settings` : '/admin/boards/new';
  return adminLayout(editing ? `${board?.name} 설정` : '게시판 추가', html`<div class="admin-breadcrumb"><a href="/admin/boards">게시판</a><span>/</span><span>${editing ? board?.name : '새 게시판'}</span></div><div class="admin-page-heading"><div><p class="eyebrow">${editing ? '게시판 설정' : '게시판 관리'}</p><h2>${editing ? `${board?.name} 설정` : '새 게시판 추가'}</h2><p class="muted">${editing ? '게시판의 기능을 영역별로 나누어 관리합니다.' : '게시판을 만든 뒤 권한·기능·입력 필드를 설정할 수 있습니다.'}</p></div><a class="button ghost small" href=${editing ? `/admin/boards/${board?.slug}` : '/admin/boards'}>목록으로</a></div>${editing ? boardSettingsTabNav(board?.slug || '', selectedTab) : ''}${body}`, adminActive);
}

/* 목록 화면 공통 골격: 제목 옆 건수 → 우측 액션, 그리고 한 장의 목록 카드 안에 필터·표·페이지 이동을 둔다. */
export function adminListHeading(title: string, description: string, total: number, actions: unknown = '') {
  return html`<div class="admin-page-heading"><div><h2>${title}<span class="admin-count">${total}</span></h2><p class="muted">${description}</p></div>${actions ? html`<div class="admin-heading-actions">${actions}</div>` : ''}</div>`;
}
const adminSearchIcon = raw('<svg class="admin-search-icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.25" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m13 13 3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>');
export function adminSearchField(id: string, value: string, placeholder: string, label: string, name = 'q') {
  return html`<label class="admin-search-field" for="${id}"><span class="skip">${label}</span>${adminSearchIcon}<input id="${id}" type="search" name="${name}" value="${value}" maxlength="100" placeholder="${placeholder}"/></label>`;
}
export function adminListFilters(action: string, fields: unknown, resetHref = '') {
  return html`<form class="admin-list-filters" method="get" action="${action}" data-admin-filters>${fields}<button class="skip" type="submit">검색</button>${resetHref ? html`<a class="admin-filter-reset" href="${resetHref}">필터 초기화</a>` : ''}</form>`;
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
function formActions(type: string, item?: Record<string, unknown>) { return html`<div class="row-actions"><button class="button" type="submit">${item ? '변경사항 저장' : '등록하기'}</button>${type === 'post' && item ? html`<a class="button ghost small" href=${`/admin/posts/${String(item.id)}/preview`} target="_blank" rel="noopener">미리보기</a>` : ''}${item ? html`<button class="button danger small" type="button" data-admin-delete data-type=${type} data-id=${String(item.id)} data-board=${String(item.board ?? 'notice')}>삭제</button>` : ''}</div><div class="form-message" data-form-message></div>`; }
function editorStatusActions(_item: Record<string, unknown> | undefined, _board: string) {
  return html`<div class="editor-status-actions"><div class="form-message" data-form-message></div></div>`;
}
function editorDeleteAction(item: Record<string, unknown> | undefined, board: string) {
  if (!item) return '';
  return html`<div class="editor-danger-actions"><button class="button danger-text small" type="button" data-admin-delete data-type="post" data-id=${String(item.id)} data-board=${board}>삭제</button></div>`;
}
function customFieldInputs(fields: BoardField[], values: Record<string, string>, scope = 'post') {
  const activeFields = fields.filter((field) => field.enabled);
  if (!activeFields.length) return '';
  return html`<section class="custom-fields-section"><div class="section-head"><div><h3>추가 입력 항목</h3><p class="muted">게시판 설정에서 관리하는 항목입니다.</p></div></div><div class="custom-fields-grid">${activeFields.map((field) => { const id = `${scope}-custom-${field.field_key}`; const value = values[field.field_key] ?? ''; const name = `custom_${field.field_key}`; const required = field.required ? 'required' : ''; return html`<div class="${`field ${field.field_type === 'textarea' ? 'full' : ''}`}"><label for="${id}">${field.field_label}${field.required ? ' *' : ''}</label>${field.field_type === 'textarea' ? html`<textarea id="${id}" name="${name}" data-custom-field-key="${field.field_key}" maxlength="20000" placeholder="${field.placeholder}" ${required}>${value}</textarea>` : field.field_type === 'select' ? html`<select id="${id}" name="${name}" data-custom-field-key="${field.field_key}" ${required}><option value="">선택하세요</option>${fieldOptions(field).map((option) => html`<option value="${option}"${value === option ? html` selected` : ''}>${fieldOptionLabel(field, option)}</option>`)}</select>` : html`<input id="${id}" name="${name}" data-custom-field-key="${field.field_key}" type="${field.field_type === 'number' ? 'number' : field.field_type === 'date' ? 'date' : field.field_key === 'external_url' ? 'url' : 'text'}" value="${value}" placeholder="${field.placeholder}" ${required}/>`}${field.description ? html`<small>${field.description}</small>` : ''}</div>`; })}</div></section>`;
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
    <textarea id="post-body" name="body" class="rich-editor-value" maxlength="512000" required hidden>${body}</textarea>
    <div class="rich-editor-footer"><span data-rich-count>0자</span><span data-rich-status>서식 입력</span></div>
    <div class="media-library-dialog" data-rich-media-dialog hidden>
      <div class="media-library-dialog-backdrop" data-rich-media-close></div>
      <section class="media-library-dialog-panel" role="dialog" aria-modal="true" aria-labelledby="rich-media-dialog-title">
        <header class="media-library-dialog-head"><div><h3 id="rich-media-dialog-title" data-rich-media-title>미디어 라이브러리</h3><p data-rich-media-description>본문에 넣을 이미지를 선택하거나 첫 타일에 끌어다 놓으세요.</p></div><button class="button ghost" type="button" data-rich-media-close>닫기</button></header>
        <div class="media-library-dialog-toolbar"><input type="search" data-rich-media-search placeholder="파일명 검색" aria-label="미디어 검색"/><select data-rich-media-sort aria-label="미디어 정렬"><option value="newest">최신순</option><option value="oldest">오래된순</option><option value="name_asc">이름순</option><option value="name_desc">이름 역순</option><option value="size_desc">큰 파일순</option><option value="size_asc">작은 파일순</option></select><button class="button ghost" type="button" data-rich-media-refresh>검색</button></div>
        <input id="rich-media-upload-file" class="file-picker-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" data-rich-media-upload-file tabindex="-1" aria-label="파일 추가" multiple/>
        <p class="media-library-dialog-status" data-rich-media-status role="status"></p>
        <div class="media-library-picker-grid" data-rich-media-list></div>
        <footer class="media-library-dialog-foot"><span data-rich-media-selection-status>선택된 파일 없음</span><button class="button" type="button" data-rich-media-confirm disabled>선택</button></footer>
      </section>
    </div>
  </div>`;
}

export function richDocumentEditor(value: unknown, name: string, id: string, label: string) {
  const body = sanitizeRichText(String(value ?? '')).replace(/<img\b[^>]*>/gi, '');
  return html`<div class="rich-editor" data-rich-editor>
    <div class="rich-editor-toolbar ql-toolbar" data-rich-toolbar role="toolbar" aria-label="${`${label} 서식 도구`}">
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
    <div id=${`${id}-editor`} class="rich-editor-surface" data-rich-content aria-label="${`${label} 입력`}"></div>
    <textarea class="rich-editor-source" data-rich-source aria-label="${`${label} HTML 원본`}" spellcheck="false" hidden></textarea>
    <textarea id=${id} name=${name} class="rich-editor-value" data-rich-value maxlength="30000" hidden>${body}</textarea>
    <div class="rich-editor-footer"><span data-rich-count>0자</span><span data-rich-status>서식 입력</span></div>
  </div>`;
}
function caseForm(item?: Record<string, unknown>) { const attrs = formAttrs('case', item); return html`<form data-admin-content-form data-type=${attrs.type} data-id=${attrs.id}><div class="editor-note"><strong>공개 전 체크</strong><span>이름·연락처·주소 등 개인을 알아볼 수 있는 정보는 본문과 요약에서 제거해 주세요.</span></div><div class="field-grid"><div class="field"><label for="case-slug">슬러그</label><input id="case-slug" name="slug" value="${String(item?.slug ?? '')}" pattern="[a-z0-9\\-]+" placeholder="example-case" required /><small>영문 소문자, 숫자, 하이픈만 사용할 수 있습니다.</small></div><div class="field"><label for="case-category">분류</label><select id="case-category" name="category">${Object.entries(categoryLabels).map(([value, label]) => html`<option value=${value}${item?.category === value ? html` selected` : ''}>${label}</option>`)}</select></div><div class="field"><label for="case-sort">정렬 순서</label><input id="case-sort" name="sortOrder" type="number" min="0" max="1000000" value="${String(item?.sort_order ?? 0)}" required /><small>숫자가 작을수록 먼저 표시됩니다.</small></div><div class="field full"><label for="case-title">제목</label><input id="case-title" name="title" value="${String(item?.title ?? '')}" maxlength="100" required /></div><div class="field full"><label for="case-summary">요약</label><textarea id="case-summary" name="summary" maxlength="300" required>${String(item?.summary ?? '')}</textarea><small>목록 카드에 표시되는 짧은 설명입니다.</small></div><div class="field full"><label for="case-body">본문</label><textarea id="case-body" name="body" maxlength="10000" required>${String(item?.body ?? '')}</textarea></div></div>${adminToggle('published', Boolean(item?.published), '홈페이지에 공개')}${adminToggle('anonymizedConfirmed', Boolean(item?.published), '개인정보 및 식별 가능한 사실을 제거했음을 확인합니다.')}${formActions('case', item)}</form>`; }
function contentForm(type: string, item?: Record<string, unknown>, board = 'notice', customFields: BoardField[] = [], customValues: Record<string, string> = {}, formId = 'admin-content-form') {
  const attrs = formAttrs(type, item);
  if (type === 'faq') return html`<form id=${formId} class="admin-editor-form" data-admin-content-form data-type="faq" data-id=${attrs.id}>${editorFeedback()}<div class="admin-editor-layout"><div class="admin-editor-main"><div class="field"><label for="faq-question">질문</label><input id="faq-question" name="question" value="${String(item?.question ?? '')}" maxlength="200" required /></div><div class="field"><label for="faq-answer">답변</label><textarea id="faq-answer" name="answer" maxlength="3000" required>${String(item?.answer ?? '')}</textarea></div></div><aside class="admin-inspector"><section class="panel"><div class="panel-heading"><h3>게시 설정</h3></div><div class="field"><label for="faq-sort">정렬 순서</label><input id="faq-sort" name="sortOrder" type="number" min="0" max="1000000" value="${String(item?.sort_order ?? 0)}" required /><small>숫자가 작을수록 먼저 표시됩니다.</small></div>${adminToggle('published', !item || Boolean(item.published), '홈페이지에 공개')}</section></aside></div>${formActions('faq', item)}</form>`;
  if (type === 'post') {
    const scheduledValue = item?.scheduled_at
      ? new Date(Number(item.scheduled_at) + 9 * 60 * 60_000).toISOString().slice(0, 16)
      : '';
    const activity = board === 'activity';
    const faq = board === 'faq';
    const caseBoard = board === 'case';
    const editorNotice = caseBoard
      ? html`<div class="editor-note editor-note-inline"><strong>개인정보 확인</strong><span>이름·연락처·주소처럼 개인을 식별할 수 있는 정보가 없는지 확인하세요.</span></div>`
      : '';
    const primaryFields = faq
      ? html`<div class="field editor-title-field"><label for="post-title">질문</label><input id="post-title" name="title" value="${String(item?.title ?? item?.question ?? '')}" maxlength="150" placeholder="질문을 입력하세요" required/></div><div class="field editor-body-field"><label for="post-body">답변</label>${postBodyEditor(item?.body ?? item?.answer)}</div>`
      : html`<div class="field editor-title-field"><label for="post-title">제목</label><input id="post-title" name="title" value="${String(item?.title ?? '')}" maxlength="150" placeholder="제목을 입력하세요" required/></div><div class="field editor-excerpt-field"><label for="post-excerpt">${activity ? '설명' : '요약'}</label><textarea id="post-excerpt" name="excerpt" class="editor-excerpt" maxlength=${activity ? '1000' : '300'} placeholder="${activity ? '목록 카드에 보일 활동 설명' : '목록과 검색 결과에 보일 짧은 요약'}">${String(item?.excerpt ?? '')}</textarea></div><div class="field editor-body-field"><label for="post-body">본문</label>${postBodyEditor(item?.body)}</div>`;
    const auxiliaryFields = faq
      ? html`<details class="editor-secondary-settings"><summary>목록에 표시할 요약 <span>선택</span></summary><div class="field"><label for="post-excerpt">답변 요약</label><textarea id="post-excerpt" name="excerpt" class="editor-excerpt" maxlength="300">${String(item?.excerpt ?? item?.answer ?? '')}</textarea><small>FAQ 목록에서 질문 아래에 표시할 짧은 답변입니다.</small></div></details>`
      : activity ? '' : html`<details class="editor-secondary-settings"><summary>검색·분류 설정 <span>선택</span></summary><div class="field-grid editor-inline-fields"><div class="field"><label for="post-categories">카테고리</label><input id="post-categories" name="categories" value="${String(item?.categories ?? '')}" placeholder="세무 일정, 사무소 안내"/><small>여러 항목은 쉼표로 구분합니다.</small></div><div class="field"><label for="post-tags">태그</label><input id="post-tags" name="tags" value="${String(item?.tags ?? '')}" placeholder="양도소득세, 신고기한"/><small>여러 항목은 쉼표로 구분합니다.</small></div></div><div class="field-grid editor-inline-fields"><div class="field"><label for="post-seo-title">검색 제목</label><input id="post-seo-title" name="seo_title" value="${String(item?.seo_title ?? '')}" maxlength="100"/></div><div class="field"><label for="post-seo-description">검색 설명</label><textarea id="post-seo-description" name="seo_description" maxlength="200">${String(item?.seo_description ?? '')}</textarea></div></div></details>`;
    const statusValue = String(item?.status ?? (activity ? 'published' : 'draft'));
    const scheduleVisible = statusValue === 'scheduled';
    const showTypeField = !activity && !faq && !caseBoard;
    return html`<form id=${formId} class="admin-editor-form" data-admin-content-form data-type="post" data-board=${board} data-id=${attrs.id}>${editorFeedback()}<input type="hidden" name="board" value="${board}"/><div class="admin-editor-layout"><div class="admin-editor-main"><div class="editor-primary-fields">${editorNotice}${primaryFields}</div>${auxiliaryFields}${customFieldInputs(customFields, customValues)}</div><aside class="admin-inspector"><section class="panel editor-status-panel">${showTypeField ? html`<div class="field editor-type-field"><label for="post-type">게시물 유형</label><select id="post-type" name="type">${Object.entries(postTypeLabels).map(([value, typeLabel]) => html`<option value="${value}"${String(item?.type ?? 'notice') === value ? html` selected` : html``}>${typeLabel}</option>`)}</select></div>` : html`<input type="hidden" name="type" value="post"/>`}<div class="field"><label for="post-status">상태</label><select id="post-status" name="status">${Object.entries(postStatusLabels).map(([value, stateLabel]) => html`<option value="${value}"${statusValue === value ? html` selected` : html``}>${stateLabel}</option>`)}</select>${!item && (activity || caseBoard) ? html`<small>${activity ? '새 대외활동은 기본값이 공개입니다.' : '새 상담사례는 기본값이 임시저장입니다.'}</small>` : ''}</div>${!activity ? html`<div class="field post-schedule-field" data-schedule-field aria-hidden=${scheduleVisible ? 'false' : 'true'}${scheduleVisible ? '' : ' hidden'}><label for="post-schedule">예약 공개 시각</label><input id="post-schedule" name="scheduled_at" type="datetime-local" value="${scheduledValue}"/><small>예약 상태일 때만 사용합니다.</small></div>` : ''}${editorStatusActions(item, board)}${editorDeleteAction(item, board)}</section><section class="panel"><div class="panel-heading"><h3>게시 정보</h3></div><div class="field"><label for="post-slug">슬러그</label><input id="post-slug" name="slug" value="${String(item?.slug ?? '')}" pattern="[a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ_\\-]+" placeholder="비워 두면 제목으로 자동 생성"/><small>한글, 영문 소문자, 숫자, 하이픈(-), 밑줄(_)을 입력하세요.</small></div></section><section class="panel media-panel"><div class="panel-heading"><h3>미디어</h3><span class="panel-caption">이미지 · PDF</span></div><div class="media-role-block"><div class="media-role-heading"><strong>대표 이미지</strong><span>게시글 카드에 표시</span></div><button class="media-preview-button image-selection-control" type="button" data-rich-media-open="featured" aria-label="대표 이미지 선택"><div class="image-preview-box ${item?.image_key ? "" : "is-empty"}" data-image-preview>${item?.image_key ? html`<img class="image-preview" src=${"/media/" + String(item.image_key)} alt="현재 대표 이미지"/>` : ""}<span class="image-preview-empty">대표 이미지 없음</span></div></button><input id="post-image-key" name="image_key" type="hidden" value="${String(item?.image_key ?? "")}"/><div class="image-panel-actions"><button class="button ghost small" type="button" data-image-remove${item?.image_key ? "" : " hidden"}>대표 이미지 제거</button></div><div class="field"><label for="post-image-alt">대체 텍스트</label><input id="post-image-alt" name="image_alt" value="${String(item?.image_alt ?? "")}" maxlength="200"/><small>이미지를 설명하는 텍스트를 입력하세요.</small></div></div><div class="media-role-block media-attachment-role attachment-pdf-control"><div class="media-role-heading"><strong>첨부파일</strong><span data-post-attachment-count>첨부된 파일 없음</span></div><div class="media-attachment-list" data-post-attachment-list><p class="media-attachments-empty">첨부된 파일이 없습니다.</p></div><button class="button ghost small media-add-button" type="button" data-rich-media-open="attachment"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>파일 추가</button><small>미디어 라이브러리에서 이미지 선택 · GIF 애니메이션 유지 · PDF도 같은 곳에서 선택</small></div></section></aside></div></form>`;
  }
  return '';
}

function legacyContentForm() {
  // Legacy content pages now redirect to the board editor routes.
  return '';
}

const adminSettingsTabs = [
  ['general', '기본 설정', '연락처와 상담 운영 정보'],
  ['contact', '상담 채널', '카카오톡과 방문 안내'],
  ['media', '미디어', '업로드 형식, 최적화와 파일 제한'],
  ['security', '보안', '관리자 계정과 로그인'],
] as const;

function adminSettingsTabNav(selected: string) {
  return html`<nav class="admin-settings-tabs" aria-label="관리자 설정">${adminSettingsTabs.map(([value, label]) => html`<a class="${`admin-settings-tab ${selected === value ? 'is-active' : ''}`}" data-admin-settings-tab="true" data-tab=${value} href=${`/admin/settings?tab=${value}`} aria-current=${selected === value ? 'page' : undefined}>${label}</a>`)}</nav>`;
}

function adminSettingsForm(settings: Record<string, string>, tab: string) {
  if (tab === 'media') {
    const policy = mediaPolicyFromSettings(settings);
    const options = mediaPolicyOptions();
    const formatToggles = [
      ['media_allow_jpeg', 'JPG', policy.allowJpeg],
      ['media_allow_png', 'PNG', policy.allowPng],
      ['media_allow_webp', 'WebP', policy.allowWebp],
      ['media_allow_gif', 'GIF (애니메이션 유지)', policy.allowGif],
    ] as const;
    return html`<form data-admin-settings>
      <section class="settings-section">
        <div class="settings-section-heading"><div><p class="eyebrow">업로드</p><h3>업로드 제한</h3></div></div>
        <div class="field"><label for="media_max_file_size_mb">파일당 최대 용량</label><select id="media_max_file_size_mb" name="media_max_file_size_mb">${options.fileSizes.map(value => html`<option value=${value}${policy.maxFileSizeMb === value ? html` selected` : ''}>${value}MB</option>`)}</select><small>서버에서도 같은 기준으로 업로드를 차단합니다.</small></div>
        <div class="field"><label for="media_max_pixels">이미지 최대 픽셀</label><select id="media_max_pixels" name="media_max_pixels">${options.pixels.map(value => html`<option value=${value}${policy.maxPixels === value ? html` selected` : ''}>${value / 1_000_000}MP</option>`)}</select><small>가로×세로 픽셀 수 기준입니다.</small></div>
      </section>
      <section class="settings-section">
        <div class="settings-section-heading"><div><p class="eyebrow">최적화</p><h3>이미지 최적화</h3></div></div>
        <div class="field"><label for="media_optimize_max_edge">최대 변환 크기</label><select id="media_optimize_max_edge" name="media_optimize_max_edge">${options.optimizeMaxEdges.map(value => html`<option value=${value}${policy.optimizeMaxEdge === value ? html` selected` : ''}>긴 변 ${value}px</option>`)}</select><small>JPG/PNG는 이 크기를 넘지 않도록 줄여 WebP 후보를 만들고, 더 작을 때만 사용합니다.</small></div>
        <div class="field"><label for="media_optimize_quality">WebP 품질</label><select id="media_optimize_quality" name="media_optimize_quality">${options.optimizeQualities.map(value => html`<option value=${value}${policy.optimizeQuality === value ? html` selected` : ''}>${Math.round(value * 100)}%${value === 0.82 ? ' · 권장' : ''}</option>`)}</select><small>높을수록 선명하지만 파일 용량이 커집니다.</small></div>
      </section>
      <section class="settings-section">
        <div class="settings-section-heading"><div><p class="eyebrow">파일 형식</p><h3>허용 형식</h3></div></div>
        <div class="admin-toggle-list">${formatToggles.map(([name, label, checked]) => adminToggle(name, checked, label))}</div>
        <small class="settings-hint">실제 파일 형식을 서버에서 다시 확인합니다.</small>
      </section>
      <section class="settings-section">
        <div class="settings-section-heading"><div><p class="eyebrow">중복 처리</p><h3>중복 파일</h3></div></div>
        <div class="field"><label for="media_duplicate_policy">중복 파일 처리</label><select id="media_duplicate_policy" name="media_duplicate_policy"><option value="reuse"${policy.duplicatePolicy === 'reuse' ? html` selected` : ''}>기존 파일 재사용</option><option value="reject"${policy.duplicatePolicy === 'reject' ? html` selected` : ''}>업로드 차단</option></select><small>같은 파일을 다시 올렸을 때의 처리 방식입니다.</small></div>
      </section>
      <div class="form-actions"><button class="button" type="submit">변경사항 저장</button><div class="form-message" data-form-message></div></div>
    </form>`;
  }
  const fields = tab === 'contact'
    ? html`<div class="field-grid admin-settings-grid"><div class="field"><label for="kakao_url">카카오톡 채널 URL</label><input id="kakao_url" name="kakao_url" type="url" value="${settings.kakao_url ?? ''}" placeholder="https://pf.kakao.com/..." /><small>카카오톡 상담 버튼에 연결할 주소입니다.</small></div><div class="field"><label for="map_url">지도 URL</label><input id="map_url" name="map_url" type="url" value="${settings.map_url ?? ''}" placeholder="https://map.naver.com/..." /><small>사무소 위치 안내 버튼에 연결할 주소입니다.</small></div></div>`
      : html`<div class="field-grid admin-settings-grid"><div class="field"><label for="phone">전화번호</label><input id="phone" name="phone" value="${settings.phone ?? ''}" placeholder="02-0000-0000" /></div><div class="field"><label for="email">이메일</label><input id="email" name="email" type="email" value="${settings.email ?? ''}" placeholder="office@example.com" /></div><div class="field full"><label for="office_hours">상담 가능 시간</label><input id="office_hours" name="office_hours" value="${settings.office_hours ?? ''}" placeholder="평일 09:00~18:00" /></div></div>`;
  return html`<form data-admin-settings><section class="settings-section settings-fields-section">${fields}</section><div class="form-actions"><button class="button" type="submit">변경사항 저장</button><div class="form-message" data-form-message></div></div></form>`;
}

export function adminSettingsPage(settings: Record<string, string>, section = 'general') {
  const selected = adminSettingsTabs.some(([value]) => value === section) ? section : 'general';
  const tab = adminSettingsTabs.find(([value]) => value === selected) ?? adminSettingsTabs[0];
  const panels = adminSettingsTabs.filter(([value]) => value === selected).map(([value, label, description]) => {
    const panelBody = value === 'security'
      ? html`<section class="panel editor-panel settings-panel"><div class="settings-section-heading"><div><p class="eyebrow">계정 보안</p><h3>관리자 비밀번호</h3><p class="muted">비밀번호를 변경하면 현재 로그인된 모든 세션이 종료됩니다.</p></div></div><form data-admin-password><section class="settings-section settings-fields-section"><div class="field-grid admin-settings-grid"><div class="field"><label for="current-password">현재 비밀번호</label><input id="current-password" name="currentPassword" type="password" autocomplete="current-password" required /></div><div class="field"><label for="new-password">새 비밀번호</label><input id="new-password" name="newPassword" type="password" minlength="12" maxlength="72" autocomplete="new-password" required /><small>12자 이상 입력하세요.</small></div></div></section><div class="form-actions"><button class="button" type="submit">비밀번호 변경</button><div class="form-message" data-form-message></div></div></form></section>`
      : html`<section class="panel editor-panel settings-panel"><div class="settings-section-heading"><div><h3>${label === '기본 설정' ? '사무소 기본 정보' : label}</h3><p class="muted">${description}</p></div></div>${adminSettingsForm(settings, value)}</section>`;
    return html`<div class="admin-settings-panel" data-admin-settings-panel data-tab=${value} aria-hidden="false">${panelBody}</div>`;
  });
  return adminLayout(tab[1], html`<div class="admin-page admin-settings-page"><div class="admin-page-heading"><div><p class="eyebrow">운영 설정</p><h2>설정</h2><p class="muted">기능별 탭에서 홈페이지 운영에 필요한 값을 관리합니다.</p></div></div>${adminSettingsTabNav(selected)}<div class="settings-content">${panels}</div></div>`, '/admin/settings');
}

export function adminModulesPage(enabledIds: ReadonlySet<string> = new Set(adminModules.filter((module) => module.enabled).map((module) => module.id))) {
  const modules = adminModules.filter(module => !['dashboard', 'modules', 'cases', 'faqs'].includes(module.id));
  return adminLayout('기능 구성', html`<div class="admin-page admin-modules-page"><div class="admin-page-heading"><div><p class="eyebrow">기능 구성</p><h2>기능 구성</h2><p class="muted">사용하지 않는 기능은 끌 수 있습니다. 끈 기능은 공개 화면과 관리자 API에서 함께 비활성화됩니다.</p></div></div><section class="panel editor-panel module-config-panel"><form data-admin-modules><div class="module-grid">${modules.map(module => { const enabled = enabledIds.has(module.id); return html`<div class="${`module-card module-toggle module-toggle-row ${enabled ? 'enabled' : 'disabled'}`}" data-module-row="true"><label class="module-toggle-label"><span class="module-toggle-copy"><strong>${module.label}</strong><small>${module.description}</small></span><span class="module-toggle-control"><input data-module-toggle="true" aria-label="${`${module.label} 기능 사용`}" type="checkbox" name="modules" value="${module.id}"${enabled ? html` checked` : ''}/><span class="module-state" data-module-state="true" data-state=${enabled ? 'enabled' : 'disabled'}><span class="module-state-label module-state-on">사용 중</span><span class="module-state-label module-state-off">사용 안 함</span></span><span class="module-switch-track" aria-hidden="true"><span class="module-switch-thumb"></span></span></span></label><div class="module-row-action">${enabled && module.adminHref ? html`<a class="button ghost small" href=${module.adminHref}>관리</a>` : html`<span class="module-ready">비활성화됨</span>`}</div></div>`; })}</div><div class="form-actions"><button class="button" type="submit">기능 구성 저장</button><div class="form-message" data-form-message></div></div></form></section></div>`,'/admin/modules');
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
    'application/pdf',
  ].filter(Boolean);
  const acceptedLabel = [
    policy.allowJpeg ? 'JPG' : '',
    policy.allowPng ? 'PNG' : '',
    policy.allowWebp ? 'WebP' : '',
    policy.allowGif ? 'GIF (애니메이션 유지)' : '',
    'PDF',
  ].filter(Boolean).join(', ') || '허용된 형식 없음';
  const uploadDrawer = adminDrawer('media-upload', '미디어 추가', html`<form data-media-library-upload>
    <p class="drawer-form-note">게시물과 페이지에서 사용할 파일을 업로드합니다. JPG/PNG는 WebP가 더 작을 때만 변환하고, GIF·WebP·PDF는 원본을 유지합니다.</p>
    <div class="field"><label for="media-library-file">미디어 파일</label><input id="media-library-file" type="file" accept=${acceptedTypes.join(',')} data-media-upload-file required/><small>${acceptedLabel} · 이미지 최대 ${policy.maxPixels / 1_000_000}MP</small><p class="upload-file-state" data-media-upload-file-name role="status">선택된 파일 없음</p></div>
    <div class="form-actions"><button class="button" type="submit">업로드</button><button class="button ghost" type="button" data-admin-drawer-close>취소</button><div class="form-message" data-form-message role="status"></div></div>
  </form>`, options.mediaUploadOpen === true, '미디어', 'upload');
  return adminLayout('미디어', html`
    ${adminListHeading('미디어', '게시물, 활동, 상품과 강의에서 함께 사용할 파일을 관리합니다.', total, html`<a class="button ghost" href="/admin/settings?tab=media">미디어 설정</a><button class="button" type="button" data-admin-drawer-open="media-upload" aria-haspopup="dialog">미디어 추가</button>`)}
    ${adminListFilters('/admin/media', html`${adminSearchField('media-search', search, '파일명 또는 저장 경로 검색', '미디어 검색')}<select name="type" aria-label="파일 유형"><option value=""${!mediaType ? html` selected` : ''}>전체 유형</option><option value="image"${mediaType === 'image' ? html` selected` : ''}>이미지</option><option value="pdf"${mediaType === 'pdf' ? html` selected` : ''}>PDF</option></select><select name="usage" aria-label="사용 여부"><option value=""${!mediaUsage ? html` selected` : ''}>전체 사용처</option><option value="used"${mediaUsage === 'used' ? html` selected` : ''}>사용 중</option><option value="unused"${mediaUsage === 'unused' ? html` selected` : ''}>미사용</option></select>`, hasFilters ? '/admin/media' : '')}
    ${items.length ? html`<div class="media-library" data-media-library>${items.map((item) => {
      const name = item.original_name || item.storage_key.split('/').pop() || item.storage_key;
      return html`<article class="media-card">
        <button class="media-card-open" type="button" data-media-select data-id=${item.id} aria-label="${`${name} 미디어 정보 열기`}">
          <span class="media-card-preview">${item.mime_type === 'application/pdf' ? html`<span class="media-card-file-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M6 3.5h8l4 4V20.5H6zM14 3.5v4h4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 13h7M8.5 16h5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><strong>PDF</strong></span>` : html`<img src=${adminMediaThumbUrl(item)} alt="${name}" loading="lazy" decoding="async" fetchpriority="low"${item.width && item.height ? html` width="${item.width}" height="${item.height}"` : ''}/>`}</span>
          <span class="media-card-body"><strong title="${name}">${name}</strong><span>${formatBytes(item.file_size)} · ${item.mime_type === 'application/pdf' ? 'PDF' : item.mime_type.replace('image/', '').toUpperCase()}${item.width && item.height ? ` · ${item.width}×${item.height}` : ''}</span><span class="media-card-status${item.usage_count ? ' is-used' : ''}">${item.usage_count ? `사용 중 · ${item.usage_count}곳` : '미사용'}</span></span>
        </button>
        <div class="row-actions"><button class="button ghost small" type="button" data-copy=${`/media/${item.storage_key}`}>주소 복사</button><button class="button ghost small" type="button" data-media-delete data-id=${item.id} ${item.usage_count ? html`disabled title="사용 중인 곳이 있어 삭제할 수 없습니다." aria-label="사용 중인 미디어는 삭제할 수 없음"` : html`aria-label="미디어 삭제"`}>삭제</button></div>
      </article>`;
    })}</div>` : html`<div class="empty admin-empty media-empty-state"><strong>${hasFilters ? '조건에 맞는 미디어가 없습니다.' : '업로드한 미디어가 없습니다.'}</strong><p>${hasFilters ? '검색어나 필터를 바꾸거나 초기화해 다시 확인해 주세요.' : '미디어를 추가하면 이곳에서 사용처와 파일 정보를 확인할 수 있습니다.'}</p>${hasFilters ? html`<a class="button ghost small" href="/admin/media">필터 초기화</a>` : html`<button class="button small" type="button" data-admin-drawer-open="media-upload">첫 미디어 추가</button>`}</div>`}
    ${pagination('/admin/media', { page, total, pageSize, q: search, type: mediaType, usage: mediaUsage })}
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
  const acceptedLabel = [policy.allowJpeg ? 'JPG' : '', policy.allowPng ? 'PNG' : '', policy.allowWebp ? 'WebP' : '', policy.allowGif ? 'GIF (애니메이션 유지)' : '', 'PDF'].filter(Boolean).join(', ') || '허용된 형식 없음';
  return adminLayout('미디어 추가', html`<div class="admin-breadcrumb"><a href="/admin/media">미디어</a><span aria-hidden="true">/</span><span>미디어 추가</span></div><div class="admin-page-heading"><div><h2>미디어 추가</h2><p class="muted">게시물과 페이지에서 사용할 파일을 업로드합니다.</p></div><a class="button ghost small" href="/admin/media">목록으로</a></div><section class="panel editor-panel media-upload-panel"><form data-media-library-upload><div class="field"><label for="media-library-file">미디어 파일</label><input id="media-library-file" type="file" accept=${acceptedTypes.join(',')} required/><small>${acceptedLabel} · JPG/PNG는 더 작을 때만 WebP로 최적화 · GIF/WebP/PDF 원본 유지 · 이미지 최대 ${policy.maxPixels / 1_000_000}MP</small></div><div class="form-actions"><button class="button" type="submit">업로드</button><div class="form-message" data-form-message role="status"></div></div></form></section>`,'/admin/media/upload');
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
  return adminLayout('작업 기록', html`${adminListHeading('작업 기록', '관리자에서 변경한 주요 작업을 최근 순서로 확인합니다.', total)}<section class="panel admin-list-panel">${items.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>작업</th><th>대상</th><th>관리자</th><th>처리 시각</th></tr></thead><tbody>${items.map(item => html`<tr><td data-label="작업"><strong>${auditActionLabels[item.action] ?? item.action}</strong><small class="code-small">원본 코드 · ${item.action}</small></td><td data-label="대상"><strong>${auditTargetLabel(item)}</strong><small class="code-small">원본 대상 · ${item.target_type} · ${item.target_id}</small></td><td data-label="관리자">${item.actor_id}</td><td data-label="처리 시각">${adminDateFrom(item.created_at)}</td></tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>기록된 관리자 작업이 없습니다.</strong><p>새로운 변경부터 이곳에 안전하게 기록됩니다.</p></div>`}${pagination('/admin/activity',{page,total,pageSize})}</section>`,'/admin/activity');
}

export function formatDate(value: number) { return new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(new Date(value)); }
