import { previewUser } from '../cms/extensions/preview-config.ts';
import { isValidNewPassword } from './lib/password-policy.ts';
import { postSlugValue } from './lib/validation.ts';
import { parseAdminLocale, readAdminLocale, saveAdminLocale, tAdmin, withAdminLocale } from './admin/locale.ts';
import { adminCaptchaChallengePath, accountCaptchaModes, accountCaptchaStrengths, captchaEnabled, captchaScopeKey, captchaScopes, captchaSettingsKeys, type CaptchaScope } from './modules/users/captcha-settings.ts';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { CLIENT_JS } from './client.ts';
import { registerCmsUpdates, CMS_UPDATE_JS } from './admin/cms-update.ts';
import { localizedAdminClient } from './admin/client-locale.ts';
import { ADMIN_CSS_HREF, ADMIN_JS_HREF } from './admin/asset-urls.ts';
import { submissionTable, type Entry as FormInboxEntry } from './modules/forms/inbox.ts';
import { registerCmsDeliveryApi } from './cms/delivery.ts';
import { internalCmsRequests } from './cms/internal-request.ts';
import { QUILL_JS } from './vendor/quill.ts';
import {
  adminCasesPage,
  adminCaseEditorPage,
  adminBoardsPage,
  adminBoardEditorPage,
  adminBoardPostsPage,
  adminBoardOrderPage,
  adminCommentsPage,
  adminContentPage,
  adminContentEditorPage,
  adminDashboardPage,
  adminLandingPath,
  adminFavicon,
  adminAuditPage,
  adminInquirySettingsPage,
  adminInquiryDetailPage,
  adminNotFoundPage,
  adminLoginPage,
  adminOnboardingPage,
  adminMediaPage,
  adminModulesPage,
  displayOrderRows,
  adminSetupPage,
  adminSettingsPage,
  categoryLabels,
  formatDate,
  renderAdminPage,
  statusLabels,
  renderAdminNavigation,
} from './admin/ui.ts';
import {
  activitiesPage,
  bookkeepingPage,
  capitalGainsPage,
  caseDetailPage,
  casesPage,
  faqPage,
  inheritancePage,
  inquiryCheckPage,
  inquiryPage,
  notFoundPage,
  noticesPage,
  officePage,
  postPage,
  publicBoardPage,
  publicBoardPostPage,
  publicBoardWritePage,
  privacyPage,
  servicesIndexPage,
  termsPage,
} from './site.ts';
import {
  clearAdminSession,
  consumeRateLimit,
  decryptJson,
  encryptJson,
  hashPassword,
  hashOpaqueToken,
  isSameOrigin,
  issueAdminSession,
  randomHex,
  randomPublicCode,
  rateLimitKey,
  readAdminSession,
  readUserSession,
  requireAdmin,
  verifyPassword,
} from './security.ts';
import { auditFor, auditStatement } from './admin/audit.ts';
import { adminAuthHref, adminReturnTo, redirectToAdminAuth, requireApiPermission, requireEnabledModule, requireModulePage, requirePagePermission } from './admin/access.ts';
import { hasPermission, isSuperAdmin, permissionForModule, type AdminPermission, type AdminRole } from './admin/permissions.ts';
import { adminLandingPages, adminLandingSettingKey, adminNavigation, adminSettingsSections, buildInquiryNavCounts, buildShopNavCounts, formatAdminNavCount, readEnabledModuleIds, validateModuleConfiguration, fixedAdminModules, retainedAdminModules, moduleConfigurationMessage, normalizeModuleIds, parseProductMenuTypes, parseStoredProductMenuTypes, productMenuSettingKey } from './admin/modules.ts';
import { mediaPolicyKeys, mediaPolicyFromSettings, mediaPolicyOptions, mediaStorageKeysFromHtml, mediaTypeAllowed, syncMediaUsage, syncMediaUsageList } from './admin/media.ts';
import { ApiError } from './lib/errors.ts';
import { sanitizeRichText } from './modules/posts/rich-text.ts';
import { displayOrderKeys, readDisplayOrder, updatedDisplayOrder } from './admin/display-order.ts';
import { outboxStatement } from './platform/outbox.ts';
import {
  inquiryEmailReady,
  inquiryEmailSettingsFromSiteSettings,
  parseEmailList,
  processInquiryEmailOutbox,
  readInquiryEmailSettings,
  testInquirySmtpConnection,
} from './platform/email.ts';
import { registerUserAdminApi, registerUserAdminPages } from './modules/users/admin.ts';
import { registerUserPublicRoutes } from './modules/users/public.ts';
import { accountCaptchaStyleHash, captchaChallenge, createAccountCaptcha, readCaptchaSettings, registerAccountCaptchaStyle, verifyAccountCaptcha } from './modules/users/captcha.ts';
import { registerShopAdminApi, registerShopAdminCmsPages, registerShopAdminPages } from './modules/shop/admin.ts';
import { registerBookingAdmin } from './modules/shop/booking/admin.ts';
import { registerShopOperationsApi, registerShopOperationsPages } from './modules/shop/operations-admin.ts';
import { registerShopPublicRoutes } from './modules/shop/public.ts';
import { registerLmsAdminApi, registerLmsAdminCmsPages, registerLmsAdminPages } from './modules/lms/admin.ts';
import { registerLmsPublicRoutes } from './modules/lms/public.ts';
import { registerOperationsAdminApi, registerOperationsAdminPages } from './modules/operations/admin.ts';
import { runMaintenance } from './platform/maintenance.ts';
import {
  canTransitionPostStatus,
  postStatuses,
  postTerms,
  readPostInput,
  saveWithUniquePostSlug,
  revisionStatement,
  syncPostTerms,
  type PostSnapshot,
} from './modules/posts/service.ts';
import {
  boardSettingsInput,
  boardPostOrder,
  getBoard,
  listBoards,
  type BoardRow,
} from './modules/posts/boards.ts';
import {
  fieldSettingsInput,
  fieldValueMap,
  activityFieldValueSql,
  activityCustomFieldPayload,
  getPostFieldValuesBatch,
  getPostFieldValues,
  listBoardFields,
  listAllBoardFields,
  newBoardFieldId,
  restorePostFieldValues,
  savePostFieldValues,
  snapshotPostFieldValues,
  validatePostFieldValues,
  type BoardField,
} from './modules/posts/fields.ts';
import { boardReadAccess } from './modules/posts/access.ts';
import { STYLES } from './styles.ts';
import { ADMIN_STYLES } from './admin/assets.ts';
import type { ActivityRow, AppEnv, AuditLogRow, InquiryRow, InquiryStatus, MediaAssetRow } from './types.ts';

import { registerFrontend } from '../frontend/routes.ts';
const app = new Hono<AppEnv>();
registerFrontend(app);
const categories = new Set(Object.keys(categoryLabels));
const statuses = new Set(Object.keys(statusLabels));
const contentTypes = new Set(['faq', 'post']);

function escapeHtmlAttribute(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));
}

function isUniqueConstraint(error: unknown) {
  return error instanceof Error && /unique constraint|sqlite_constraint_unique|constraint failed/i.test(error.message);
}

function moduleForPath(path: string): string | undefined {
  if (/^\/(?:api\/)?admin\/(?:boards|comments|posts)(?:\/|$)/.test(path)
    || /^\/api\/cms\/v1\/boards(?:\/|$)/.test(path)
    || path.startsWith('/media/attachments/')) return 'posts';
  if (/^\/account\/orders(?:\/|$)/.test(path)) return 'shop';
  if (/^\/account(?:\/|$)/.test(path)) return 'users';
  if (/^\/(?:shop|cart|api\/payments)(?:\/|$)/.test(path)) return 'shop';
  if (/^\/courses(?:\/|$)/.test(path)) return 'lms';
  const content = path.match(/^\/(?:api\/)?admin\/content\/(post|faq|case)(?:\/|$)/)?.[1];
  if (content) return { post:'posts',faq:'faqs',case:'cases' }[content];
  const section = path.match(/^\/(?:api\/)?admin\/(media|inquiries|cases|faqs|settings|modules)(?:\/|$)/)?.[1];
  if (section === 'inquiries') return 'forms';
  return section || (path === '/admin/activity' ? 'audit' : undefined);
}

app.use('*', async (c, next) => {
  const adminStyleNonce = randomHex(16);
  const path = new URL(c.req.url).pathname;
  const isAdminRequest = path === '/admin' || path.startsWith('/admin/') || path === '/api/admin' || path.startsWith('/api/admin/');
  const isCmsDeliveryRequest = path === '/api/cms/v1' || path.startsWith('/api/cms/v1/');
  const isAdminAsset = path.startsWith('/assets/') || path.startsWith('/media/') || path === '/favicon.svg' || path === '/favicon.ico' || path === '/health';
  const isPublicModuleRequest = /^\/(?:account|shop|cart|courses)(?:\/|$)/.test(path) || /^\/api\/payments(?:\/|$)/.test(path);
  const isAltchaChallenge = path === adminCaptchaChallengePath;
  const isAllowedRequest = isAdminRequest || isCmsDeliveryRequest || isAdminAsset || isPublicModuleRequest || isAltchaChallenge || path === '/';
  const blockedPublicGet = !isAllowedRequest && c.req.method === 'GET' && !path.startsWith('/api/');
  if (!isAllowedRequest && !blockedPublicGet) {
    return c.json({ error: 'not_found' }, 404);
  }
  const needsModuleContext = isAdminRequest || isCmsDeliveryRequest || isAltchaChallenge
    || path.startsWith('/account') || path.startsWith('/shop') || path.startsWith('/cart')
    || path.startsWith('/courses') || path.startsWith('/api/payments') || path.startsWith('/media/attachments/');
  const internal = internalCmsRequests.get(c.req.raw);
  if (internal) c.set('userSession', internal.userSession);
  const [enabledModules, shellActor] = await Promise.all([
    internal ? new Set(internal.enabledModuleIds) : readEnabledModuleIds(needsModuleContext ? c.env?.DB : undefined),
    isAdminRequest ? readAdminSession(c) : Promise.resolve(null),
  ]);
  if (shellActor?.username === previewUser && shellActor.role === 'viewer') {
    const visible = new Set(['dashboard','posts','forms','media','inquiries','shop']);
    for (const id of enabledModules) if (!visible.has(id)) enabledModules.delete(id);
  }
  if (shellActor && !isSuperAdmin(shellActor.role)) enabledModules.delete('modules');
  if (isAdminRequest) c.set('adminLocale', await readAdminLocale(c, shellActor?.username));
  const requiredModule = moduleForPath(path);
  if (requiredModule && !enabledModules.has(requiredModule)) return c.notFound();
  c.set('enabledModuleIds', enabledModules);
  if (shellActor) {
    c.set('adminActor', shellActor);
    c.set('adminSessionHash', shellActor.sessionHash);
  }
  const boardPostLinkRowsPromise = path.startsWith('/admin') && shellActor && enabledModules.has('posts') && hasPermission(shellActor.role, 'content.read')
    ? c.env.DB.prepare(
      'SELECT slug,name FROM boards WHERE enabled=1 AND admin_menu_posts_enabled=1 ORDER BY name,slug',
    ).all<{ slug: string; name: string }>().then((result) => result.results).catch(() => [])
    : Promise.resolve([] as Array<{ slug: string; name: string }>);
  const shopNavCountsPromise = path.startsWith('/admin') && shellActor && enabledModules.has('shop')
    ? c.env.DB.prepare(`SELECT
        (SELECT COUNT(*) FROM orders) AS all_orders,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='pending_payment') AS pending_payment,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='payment_review') AS payment_review,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='paid') AS paid,
        (SELECT COUNT(*) FROM orders WHERE workflow_status IN ('preparing','ready_to_ship')) AS pre_shipping,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='shipped') AS shipped,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='delivered') AS delivered,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='completed') AS completed,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='cancel_requested') AS cancel_requested,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='cancelled') AS cancelled,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='return_requested') AS return_requested,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='return_in_progress') AS return_in_progress,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='returned') AS returned,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='exchange_requested') AS exchange_requested,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='exchange_in_progress') AS exchange_in_progress,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='exchanged') AS exchanged,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='failed') AS failed,
        (SELECT COUNT(*) FROM refunds WHERE status='requested') AS refund_requested,
        (SELECT COUNT(*) FROM refunds WHERE status='completed') AS refund_completed,
        (SELECT COUNT(*) FROM products WHERE status='active' AND catalog_type='physical' AND stock_quantity-reserved_quantity<=low_stock_threshold) AS low_stock`).first<Record<string, number>>().then(buildShopNavCounts).catch(() => buildShopNavCounts(null))
    : Promise.resolve({} as Record<string, number>);
  const inquiryNavCountsPromise = path.startsWith('/admin') && shellActor && enabledModules.has('forms')
    ? c.env.DB.prepare(`SELECT COUNT(*) AS all_inquiries,
        COALESCE(SUM(status='received'),0) AS received,
        COALESCE(SUM(status='reviewing'),0) AS reviewing,
        COALESCE(SUM(status='replied'),0) AS replied,
        COALESCE(SUM(status='closed'),0) AS closed
        FROM form_inbox`).first<Record<string, number>>().then(buildInquiryNavCounts).catch(() => buildInquiryNavCounts(null))
    : Promise.resolve({} as Record<string, number>);
  await next();
  if (blockedPublicGet) {
    c.res = new Response('Not Found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  if (path.startsWith('/admin') && c.res.headers.get('content-type')?.includes('text/html')) {
    const htmlBody = await c.res.text();
    const enabledModules = c.get('enabledModuleIds');
    let boardPostLinks = '';
    const actor = c.get('adminActor');
    const usesUnifiedNavigation = htmlBody.includes('<!-- admin-navigation:start -->');
    const boards = usesUnifiedNavigation || htmlBody.includes('<!-- admin-board-post-links -->')
      ? await boardPostLinkRowsPromise : [];
    if (!usesUnifiedNavigation && boards.length) {
      const results = boards;
      boardPostLinks = results.map((board) => {
        const href = `/admin/posts?board=${encodeURIComponent(board.slug)}`;
        const active = path === '/admin/posts' && c.req.query('board') === board.slug;
        return `<a data-admin-nav-link data-admin-board-post-link="true" data-module-id="posts" class="admin-subnav-link${active ? ' is-active' : ''}" href="${escapeHtmlAttribute(href)}"${active ? ' aria-current="page"' : ''}>${escapeHtmlAttribute(board.name)} 게시글</a>`;
      }).join('');
    }
    const navigationModuleIds = new Set<string>();
    for (const item of adminNavigation) {
      navigationModuleIds.add(item.moduleId);
      for (const child of item.children ?? []) navigationModuleIds.add(child.moduleId);
    }
    const disabledSelectors = [...navigationModuleIds]
      .filter((moduleId) => {
        const permission = permissionForModule(moduleId,'read');
        return !enabledModules.has(moduleId) || Boolean(actor && permission && !hasPermission(actor.role,permission));
      })
      .map((moduleId) => `[data-admin-nav-group][data-module-id="${moduleId}"],[data-module-id="${moduleId}"]`)
      .join(',');
    const restrictedSelectors = actor && !isSuperAdmin(actor.role)
      ? '[data-admin-nav-group][data-module-id="modules"],[data-module-id="modules"]'
      : '';
    const enabledAttribute = ` data-enabled-modules='${JSON.stringify([...enabledModules])}'`;
    const hiddenSelectors = [disabledSelectors, restrictedSelectors].filter(Boolean).join(',');
    const visibleModules = new Set([...enabledModules].filter(id => {
      const permission = permissionForModule(id, 'read');
      if (id === 'modules' && actor && !isSuperAdmin(actor.role)) return false;
      return !actor || !permission || hasPermission(actor.role, permission);
    }));
    const [shopCounts, inquiryCounts, navSettings] = await Promise.all([
      shopNavCountsPromise,
      inquiryNavCountsPromise,
      usesUnifiedNavigation ? settings(c.env.DB, [productMenuSettingKey, displayOrderKeys.menu]) : undefined,
    ]);
    const shopNavCounts: Record<string, number> = { ...shopCounts, ...inquiryCounts };
    let rewrittenBody = htmlBody
      .replace(/<!-- admin-navigation:start -->[\s\S]*?<!-- admin-navigation:end -->/, () => withAdminLocale(c.get('adminLocale'), () => String(renderAdminNavigation(c.req.url, visibleModules, {
        boards,
        productMenuTypes: parseStoredProductMenuTypes(navSettings?.[productMenuSettingKey]),
        menuOrder: readDisplayOrder(navSettings?.[displayOrderKeys.menu]),
        manageForms: Boolean(actor && hasPermission(actor.role, 'inquiries.manage')),
        manageShop: Boolean(actor && hasPermission(actor.role, 'shop.manage')),
        manageCourses: Boolean(actor && hasPermission(actor.role, 'lms.manage')),
        addOrder: Boolean(actor && hasPermission(actor.role, 'payments.manage')),
      }))))
      .replace('<!-- admin-board-post-links -->', boardPostLinks)
      .replace('</head>', `${hiddenSelectors ? `<style nonce="${adminStyleNonce}" data-admin-module-visibility>${hiddenSelectors}{display:none!important}</style>` : ''}${String(adminFavicon())}</head>`)
      .replace('<body class="admin-body"', `<body class="admin-body"${enabledAttribute}`);
    rewrittenBody = rewrittenBody.replace(/<!-- shop-nav-count:([a-z_]+) -->/g, (_token, key: string) => {
      if (key === 'inquiry_actionable' && !shopNavCounts[key]) return '';
      return formatAdminNavCount(shopNavCounts[key]);
    });
    const locale = c.get('adminLocale');
    if (locale === 'en') {
      rewrittenBody = rewrittenBody.replace(/<html lang="ko"/, '<html lang="en"')
        .replace(/(\/assets\/admin\.js\?v=[a-z0-9-]+)(?=["'])/gi, '$1&lang=en');
    }
    const headers = new Headers(c.res.headers);
    headers.delete('content-length');
    headers.set('Content-Language', locale);
    const speculationTarget = path === '/admin/boards'
      ? 'comments'
      : path === '/admin/comments'
        ? 'boards'
        : '';
    headers.set('Speculation-Rules', `"/assets/admin-speculation-rules.json?v=3${speculationTarget ? `&target=${speculationTarget}` : ''}"`);
    c.res = new Response(rewrittenBody, { status: c.res.status, statusText: c.res.statusText, headers });
  }
  if (isAdminRequest && c.get('adminLocale') === 'en' && c.res.status >= 400) {
    const type = c.res.headers.get('content-type') ?? '';
    if (type.includes('application/json')) {
      const response = await c.res.json() as Record<string, unknown>;
      if (typeof response?.message === 'string') response.message = tAdmin(response.message, 'en');
      const headers = new Headers(c.res.headers);
      headers.delete('content-length');
      c.res = new Response(JSON.stringify(response), { status: c.res.status, headers });
    } else if (type.includes('text/plain')) {
      const text = tAdmin(await c.res.text(), 'en');
      const headers = new Headers(c.res.headers);
      headers.delete('content-length');
      c.res = new Response(text, { status: c.res.status, headers });
    }
  }
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  c.header('X-Frame-Options', 'DENY');
  if (isAdminRequest || isCmsDeliveryRequest || isPublicModuleRequest || isAltchaChallenge) {
    const fontSources = path.startsWith('/admin') ? "'self' https://cdn.jsdelivr.net" : "'self'";
    const scriptNonce = randomHex(16);
    const tossCheckout = path.startsWith('/shop/payments/toss/');
    const altchaAccountPage = ['/account/login', '/account/register', '/admin/login', '/cart', '/shop/checkout'].includes(path);
    const scriptSources = [
      "'self'",
      `'nonce-${scriptNonce}'`,
      'https://static.cloudflareinsights.com',
      altchaAccountPage ? 'https://cdn.jsdelivr.net' : '',
      tossCheckout ? 'https://js.tosspayments.com' : '',
    ].filter(Boolean).join(' ');
    c.header(
      'Content-Security-Policy',
      `default-src 'self'; img-src 'self' data:; font-src ${fontSources}; style-src 'self' 'nonce-${adminStyleNonce}'${altchaAccountPage ? ` '${accountCaptchaStyleHash}'` : ''}; script-src ${scriptSources}; ${altchaAccountPage ? "worker-src 'self' blob:; " : ''}connect-src 'self' https://cloudflareinsights.com${tossCheckout ? ' https://api.tosspayments.com https://*.tosspayments.com' : ''}; frame-src ${tossCheckout ? 'https://*.tosspayments.com' : "'none'"}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`,
    );
  }
  if (path.startsWith('/admin') || path.startsWith('/api/admin') || path.startsWith('/api/inquiries')) {
    c.header('Cache-Control', 'private, no-store');
    c.header('Vary', 'Cookie');
  }
});

const FAVICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="14" height="36" x="8" y="20" rx="2" fill="#0b2e56"/><rect width="14" height="48" x="25" y="8" rx="2" fill="#1769d2"/><rect width="14" height="29" x="42" y="27" rx="2" fill="#0b2e56"/></svg>';
registerAccountCaptchaStyle(app);
app.get('/favicon.svg', (c) => {
  c.header('Content-Type', 'image/svg+xml; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=86400');
  return c.body(FAVICON_SVG);
});
app.get('/favicon.ico', (c) => {
  c.header('Content-Type', 'image/svg+xml; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=86400');
  return c.body(FAVICON_SVG);
});

app.get('/assets/site.css', (c) => {
  c.header('Content-Type', 'text/css; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=31536000, immutable');
  return c.body(STYLES);
});
// 빌드가 아래 주소의 버전을 실제 자산 해시로 바꾼다. 배포가 전파되는 동안 이전 워커가 새 버전 주소를
// 받아 응답하면 엣지에 옛 내용이 1년간 고정되므로, 현재 버전이 아닌 요청은 캐시하지 않는다.
function adminAssetCacheControl(requested: string | undefined, href: string) {
  return requested === href.split('?v=')[1] ? 'public, max-age=31536000, immutable' : 'no-store';
}
app.get('/assets/admin.css', (c) => {
  c.header('Content-Type', 'text/css; charset=utf-8');
  c.header('Cache-Control', adminAssetCacheControl(c.req.query('v'), ADMIN_CSS_HREF));
  return c.body(ADMIN_STYLES);
});
app.get('/assets/site.js', (c) => {
  c.header('Content-Type', 'text/javascript; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=31536000, immutable');
  return c.body(CLIENT_JS);
});
app.get('/assets/admin.js', (c) => {
  c.header('Content-Type', 'text/javascript; charset=utf-8');
  c.header('Cache-Control', adminAssetCacheControl(c.req.query('v'), ADMIN_JS_HREF));
  const updates = (c.env as {CMS_MARKET_UPDATES?:string}).CMS_MARKET_UPDATES === 'enabled';
  return c.body(localizedAdminClient(c.req.query('lang') === 'en') + (updates ? CMS_UPDATE_JS : ''));
});
app.get('/assets/admin-speculation-rules.json', (c) => {
  c.header('Content-Type', 'application/speculationrules+json; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=31536000, immutable');
  const target = c.req.query('target');
  const immediateUrl = target === 'comments' ? '/admin/comments' : target === 'boards' ? '/admin/boards' : '';
  return c.body(JSON.stringify({
    prefetch: [
      ...(immediateUrl ? [{ urls: [immediateUrl], eagerness: 'immediate' }] : []),
      {
        where: {
          and: [
            { href_matches: '/admin/*' },
            { not: { href_matches: '/admin/login*' } },
            { not: { selector_matches: '[data-admin-drawer-open],[data-admin-settings-tab],[data-board-settings-tab],[target],[download]' } },
          ],
        },
        eagerness: 'eager',
      },
    ],
  }));
});
app.get('/assets/quill.js', (c) => {
  c.header('Content-Type', 'text/javascript; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=31536000, immutable');
  return c.body(QUILL_JS);
});

registerCmsDeliveryApi(app);
app.use('/boards/*', bodyLimit({ maxSize: 512 * 1024 }));

type CaptchaRow = { id: string; answer_hash: string; expires_at: number; used_at: number | null };

async function issueBoardCaptcha(c: Parameters<typeof readUserSession>[0], purpose: 'post' | 'comment') {
  const left = 2 + (crypto.getRandomValues(new Uint8Array(1))[0] % 8);
  const right = 1 + (crypto.getRandomValues(new Uint8Array(1))[0] % 8);
  const token = randomHex(24);
  const answer = String(left + right);
  const now = Date.now();
  await c.env.DB.prepare('DELETE FROM captcha_challenges WHERE expires_at<? OR used_at<?').bind(now, now - 10 * 60_000).run();
  await c.env.DB.prepare(
    'INSERT INTO captcha_challenges(id,token_hash,answer_hash,purpose,expires_at,created_at) VALUES(?,?,?,?,?,?)',
  ).bind(
    randomHex(16),
    await hashOpaqueToken(token, c.env.SESSION_HASH_SALT),
    await hashOpaqueToken(answer, c.env.SESSION_HASH_SALT),
    purpose,
    now + 10 * 60_000,
    now,
  ).run();
  return { token, question: `${left} + ${right} = ?` };
}

async function verifyBoardCaptcha(
  c: Parameters<typeof readUserSession>[0],
  token: unknown,
  answer: unknown,
  purpose: 'post' | 'comment',
) {
  const tokenValue = typeof token === 'string' ? token.trim() : '';
  const answerValue = typeof answer === 'string' ? answer.trim() : '';
  if (!/^[a-f0-9]{48}$/.test(tokenValue) || !/^\d{1,3}$/.test(answerValue)) return false;
  const tokenHash = await hashOpaqueToken(tokenValue, c.env.SESSION_HASH_SALT);
  const row = await c.env.DB.prepare(
    'SELECT id,answer_hash,expires_at,used_at FROM captcha_challenges WHERE token_hash=? AND purpose=?',
  ).bind(tokenHash, purpose).first<CaptchaRow>();
  if (!row || row.used_at || row.expires_at <= Date.now()) return false;
  const expected = await hashOpaqueToken(answerValue, c.env.SESSION_HASH_SALT);
  if (expected !== row.answer_hash) return false;
  const consumed = await c.env.DB.prepare(
    'UPDATE captcha_challenges SET used_at=? WHERE id=? AND used_at IS NULL AND expires_at>?',
  ).bind(Date.now(), row.id, Date.now()).run();
  return Number(consumed.meta.changes || 0) === 1;
}

async function publicBoardMember(c: Parameters<typeof readUserSession>[0]) {
  return readUserSession(c);
}

function publicBoardLogin(c: Parameters<typeof readUserSession>[0]) {
  return c.redirect(`/account/login?returnTo=${encodeURIComponent(new URL(c.req.url).pathname + new URL(c.req.url).search)}`);
}

async function accessiblePublicBoard(c: Parameters<typeof readUserSession>[0], slug: string) {
  const board = await getBoard(c.env.DB, slug);
  if (!board) return null;
  const actor = await publicBoardMember(c);
  if (board.member_only || board.paid_access_enabled) {
    c.header('Cache-Control', 'private, no-store');
    c.header('Vary', 'Cookie');
  }
  if (await boardReadAccess(c.env.DB, board, actor?.id ?? null)) return null;
  return { board, actor };
}

app.get('/media/attachments/:id', async (c) => {
  const attachmentId = c.req.param('id');
  if (!/^[a-f0-9]{16,64}$/i.test(attachmentId)) return c.notFound();
  const attachment = await c.env.DB.prepare(
    `SELECT a.storage_key,a.original_name,a.mime_type,a.file_size,
       p.visibility,p.author_user_id,p.status,p.published_at,p.scheduled_at,p.approval_status,p.deleted_at,b.enabled,b.slug board_slug,b.member_only,b.paid_access_enabled
     FROM post_attachments a JOIN posts p ON p.id=a.post_id
     JOIN boards b ON b.slug=p.board
     WHERE a.id=? AND a.deleted_at IS NULL`,
  ).bind(attachmentId).first<{
    storage_key: string; original_name: string; mime_type: string; file_size: number;
    visibility: string; author_user_id: string | null; status: string; published_at: number | null; scheduled_at: number | null; approval_status: string; deleted_at: number | null;
    enabled: number; board_slug: string; member_only: number; paid_access_enabled: number;
  }>();
  const publishable = attachment && ((attachment.status === 'published' && (!attachment.published_at || attachment.published_at <= Date.now()))
    || (attachment.status === 'scheduled' && attachment.scheduled_at !== null && attachment.scheduled_at <= Date.now()));
  if (!attachment || !attachment.enabled || attachment.deleted_at) return c.notFound();
  const admin = await readAdminSession(c);
  if (!admin || !hasPermission(admin.role,'content.read')) {
    if (attachment.approval_status !== 'approved' || !publishable) return c.notFound();
    const actor = await publicBoardMember(c);
    if (attachment.visibility === 'private' && (!actor || attachment.author_user_id !== actor.id)) return c.notFound();
    if ((attachment.visibility === 'members' && !actor)
      || await boardReadAccess(c.env.DB, { slug: attachment.board_slug, member_only: attachment.member_only, paid_access_enabled: attachment.paid_access_enabled }, actor?.id ?? null)) return c.notFound();
  }
  const object = await c.env.STORAGE.get(attachment.storage_key);
  if (!object) return c.notFound();
  const headers = new Headers({
    'Content-Type': attachment.mime_type,
    'Content-Length': String(attachment.file_size),
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(attachment.original_name)}`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
  });
  return new Response(object.body, { headers });
});

app.get('/media/*', async (c) => {
  const key = decodeURIComponent(c.req.path.slice('/media/'.length));
  if (!/^site\/[a-z0-9/_-]+\.(?:jpe?g|png|webp|gif|pdf)$/i.test(key)) return c.notFound();
  let privateAsset = false;
  const asset = await c.env.DB.prepare('SELECT id,status FROM media_assets WHERE storage_key=? LIMIT 1').bind(key).first<{ id: string; status: string }>();
  if (asset && asset.status !== 'active') return c.notFound();
  if (asset) {
    const usages = await c.env.DB.prepare(
      `SELECT DISTINCT p.board,p.visibility,p.author_user_id,p.status,p.published_at,p.scheduled_at,p.approval_status,p.deleted_at,
         b.enabled,b.member_only,b.paid_access_enabled
       FROM media_usages u JOIN posts p ON u.owner_type='post' AND u.owner_id=CAST(p.id AS TEXT)
       JOIN boards b ON b.slug=p.board
       WHERE u.media_id=?`,
    ).bind(asset.id).all<{
      board: string; visibility: string; author_user_id: string | null; status: string; published_at: number | null;
      scheduled_at: number | null; approval_status: string; deleted_at: number | null;
      enabled: number; member_only: number; paid_access_enabled: number;
    }>();
    const now = Date.now();
    const usablePostUsages = usages.results.filter((usage) => usage.enabled === 1 && !usage.deleted_at && usage.approval_status === 'approved'
      && ((usage.status === 'published' && (!usage.published_at || usage.published_at <= now))
        || (usage.status === 'scheduled' && usage.scheduled_at !== null && usage.scheduled_at <= now)));
    const publicPostUse = usablePostUsages.some((usage) => usage.visibility === 'public' && !usage.member_only && !usage.paid_access_enabled);
    const [publicProductUse, publicCourseUse] = await Promise.all([
      c.get('enabledModuleIds').has('shop')
        ? c.env.DB.prepare(`SELECT 1 FROM media_usages u JOIN products p ON u.owner_type='product' AND u.owner_id=p.id
            WHERE u.media_id=? AND p.status='active' LIMIT 1`).bind(asset.id).first()
        : null,
      c.get('enabledModuleIds').has('lms')
        ? c.env.DB.prepare(`SELECT 1 FROM media_usages u JOIN courses course ON u.owner_type='course' AND u.owner_id=course.id
            WHERE u.media_id=? AND course.status='published' LIMIT 1`).bind(asset.id).first()
        : null,
    ]);
    if (usages.results.length && !publicPostUse && !publicProductUse && !publicCourseUse) {
      const actor = await readUserSession(c);
      let allowed = false;
      for (const usage of usablePostUsages) {
        if (usage.visibility === 'private' && (!actor || usage.author_user_id !== actor.id)) continue;
        if (usage.visibility === 'members' && !actor) continue;
        if (!await boardReadAccess(c.env.DB, { slug: usage.board, member_only: usage.member_only, paid_access_enabled: usage.paid_access_enabled }, actor?.id ?? null)) {
          allowed = true;
          break;
        }
      }
      if (!allowed) return c.notFound();
      privateAsset = true;
    }
  }
  let object = await c.env.STORAGE.get(key);
  if (!object) return c.notFound();
  const assetId = c.req.query('asset') || '';
  if (c.req.query('variant') === 'thumb' && /^[a-z0-9-]{8,80}$/i.test(assetId)) {
    const thumbnail = await c.env.STORAGE.get(`site/thumbs/${assetId}.webp`);
    if (thumbnail) object = thumbnail;
  }
  const headers = new Headers({
    'Cache-Control': privateAsset ? 'private, no-store' : 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
  });
  if (privateAsset) headers.set('Vary', 'Cookie');
  object.writeHttpMetadata(headers);
  return new Response(object.body, { headers });
});

async function settings(db: D1Database, keys?: readonly string[]) {
  const query = keys?.length
    ? db.prepare(`SELECT setting_key,setting_value FROM site_settings WHERE setting_key IN (${keys.map(() => '?').join(',')})`).bind(...keys)
    : db.prepare('SELECT setting_key,setting_value FROM site_settings');
  const { results } = await query.all<{ setting_key: string; setting_value: string }>();
  return Object.fromEntries(results.map((row) => [row.setting_key, row.setting_value]));
}

async function postSlugConflict(db: D1Database, slug: string, excludeId = 0) {
  const existing = await db.prepare(
    'SELECT id FROM posts WHERE slug=? AND deleted_at IS NULL AND (?=0 OR id<>?) LIMIT 1',
  ).bind(slug, excludeId, excludeId).first<{ id: number }>();
  return Boolean(existing);
}

const inquiryEmailSettingKeys = [
  'inquiry_email_enabled', 'inquiry_notification_email', 'inquiry_subject_prefix',
  'smtp_host', 'smtp_port', 'smtp_security', 'smtp_username', 'smtp_password_cipher',
  'smtp_from_email', 'smtp_from_name',
] as const;

const activityMetaQueryCte = `WITH activity_meta AS (
  SELECT v.post_id,
    MAX(CASE WHEN f.field_key='activity_category' THEN v.value_text END) category,
    MAX(CASE WHEN f.field_key='event_date' THEN v.value_text END) event_date,
    MAX(CASE WHEN f.field_key='external_url' THEN v.value_text END) external_url,
    MAX(CASE WHEN f.field_key='display_order' THEN v.value_text END) display_order
  FROM post_field_values v
  JOIN board_fields f ON f.id=v.field_id
  WHERE f.board_slug='activity'
    AND f.field_key IN ('activity_category','event_date','external_url','display_order')
  GROUP BY v.post_id
)`;

async function publicActivities(db: D1Database, visibilityClause = "p.visibility='public'") {
  const { results } = await db
    .prepare(
      `${activityMetaQueryCte}
       SELECT p.id,
         COALESCE(activity_meta.category, '') category,
         p.title,
         NULLIF(COALESCE(activity_meta.event_date, ''), '') event_date,
         p.excerpt summary,
         p.image_key,
         NULLIF(COALESCE(activity_meta.external_url, ''), '') external_url,
         CASE WHEN p.status='published' OR (p.status='scheduled' AND p.scheduled_at<=?) THEN 1 ELSE 0 END published,
         CAST(COALESCE(activity_meta.display_order, '0') AS INTEGER) sort_order
       FROM posts p
       LEFT JOIN activity_meta ON activity_meta.post_id=p.id
       WHERE p.board='activity' AND ${visibilityClause} AND p.deleted_at IS NULL AND p.approval_status='approved' AND (
         (p.status='published' AND (p.published_at IS NULL OR p.published_at<=?))
         OR (p.status='scheduled' AND p.scheduled_at<=?)
       ) ORDER BY sort_order,p.id`,
    )
    .bind(Date.now(), Date.now(), Date.now())
    .all<ActivityRow>();
  return results;
}

app.get('/cases', async (c) => {
  const access = await accessiblePublicBoard(c, 'case');
  if (!access) return c.html(notFoundPage(), 404);
  const visibilityClause = access.board.member_only || access.board.paid_access_enabled ? "visibility IN ('public','members')" : "visibility='public'";
  const { results } = await c.env.DB.prepare(
    `SELECT id,slug,category,title,excerpt summary,image_key
     FROM posts WHERE board='case' AND deleted_at IS NULL AND approval_status='approved'
       AND ${visibilityClause} AND status='published' AND (published_at IS NULL OR published_at<=?)
     ORDER BY display_order,id DESC LIMIT 60`,
  ).bind(Date.now()).all<Record<string, unknown>>();
  return c.html(casesPage(results));
});
app.get('/cases/:slug', async (c) => {
  const access = await accessiblePublicBoard(c, 'case');
  if (!access) return c.html(notFoundPage(), 404);
  const visibilityClause = access.board.member_only || access.board.paid_access_enabled ? "visibility IN ('public','members')" : "visibility='public'";
  const slug = postSlugValue(c.req.param('slug'));
  if (!slug) return c.html(notFoundPage(), 404);
  const item = await c.env.DB.prepare(
    `SELECT id,slug,category,title,excerpt summary,body FROM posts
     WHERE slug=? AND board='case' AND deleted_at IS NULL AND approval_status='approved'
       AND ${visibilityClause} AND status='published' AND (published_at IS NULL OR published_at<=?)`,
  )
    .bind(slug, Date.now())
    .first<Record<string, unknown>>();
  return item ? c.html(caseDetailPage(item)) : c.html(notFoundPage(), 404);
});
app.get('/services', (c) => c.html(servicesIndexPage()));
app.get('/services/capital-gains', (c) => c.html(capitalGainsPage()));
app.get('/services/inheritance-gift', (c) => c.html(inheritancePage()));
app.get('/services/bookkeeping', (c) => c.html(bookkeepingPage()));
app.get('/inquiry', (c) => c.html(inquiryPage()));
app.get('/inquiry/check', (c) => c.html(inquiryCheckPage()));
app.get('/faq', async (c) => {
  const access = await accessiblePublicBoard(c, 'faq');
  if (!access) return c.html(notFoundPage(), 404);
  const visibilityClause = access.board.member_only || access.board.paid_access_enabled ? "visibility IN ('public','members')" : "visibility='public'";
  const { results } = await c.env.DB.prepare(
    `SELECT id,title question,body answer FROM posts
     WHERE board='faq' AND deleted_at IS NULL AND approval_status='approved'
       AND ${visibilityClause} AND status='published' AND (published_at IS NULL OR published_at<=?)
     ORDER BY display_order,id`,
  ).bind(Date.now()).all<Record<string, unknown>>();
  return c.html(faqPage(results));
});
app.get('/activities', async (c) => {
  const access = await accessiblePublicBoard(c, 'activity');
  if (!access) return c.html(notFoundPage(), 404);
  const visibilityClause = access.board.member_only || access.board.paid_access_enabled ? "p.visibility IN ('public','members')" : "p.visibility='public'";
  const type = c.req.query('type') || 'lecture';
  const allowed = new Set(['lecture', 'publication', 'column', 'award']);
  return c.html(activitiesPage(await publicActivities(c.env.DB, visibilityClause), allowed.has(type) ? type : 'lecture'));
});
app.get('/office', async (c) => c.html(officePage(safeHttpUrl((await settings(c.env.DB, ['map_url'])).map_url) || '')));
app.get('/notices', async (c) => {
  const access = await accessiblePublicBoard(c, 'notice');
  if (!access) return c.html(notFoundPage(), 404);
  const visibilityClause = access.board.member_only || access.board.paid_access_enabled ? "visibility IN ('public','members')" : "visibility='public'";
  const now = Date.now();
  const { results } = await c.env.DB.prepare(
    `SELECT id,slug,title,excerpt,COALESCE(published_at,scheduled_at,created_at) published_at
     FROM posts WHERE board='notice' AND ${visibilityClause} AND deleted_at IS NULL AND approval_status='approved' AND type IN ('notice','post') AND (
       (status='published' AND (published_at IS NULL OR published_at<=?))
       OR (status='scheduled' AND scheduled_at<=?)
     ) ORDER BY COALESCE(published_at,scheduled_at,created_at) DESC,id DESC LIMIT 50`,
  ).bind(now, now).all<Record<string, unknown>>();
  return c.html(noticesPage(results));
});
app.get('/notices/:slug', async (c) => {
  const access = await accessiblePublicBoard(c, 'notice');
  if (!access) return c.html(notFoundPage(), 404);
  const visibilityClause = access.board.member_only || access.board.paid_access_enabled ? "visibility IN ('public','members')" : "visibility='public'";
  const slug = postSlugValue(c.req.param('slug'));
  if (!slug) return c.html(notFoundPage(), 404);
  const post = await c.env.DB.prepare(
    `SELECT id,slug,title,excerpt,body,seo_title,seo_description,image_key,image_alt,
       COALESCE(published_at,scheduled_at,created_at) published_at
      FROM posts WHERE slug=? AND board='notice' AND ${visibilityClause} AND deleted_at IS NULL AND approval_status='approved' AND type IN ('notice','post') AND (
       (status='published' AND (published_at IS NULL OR published_at<=?))
       OR (status='scheduled' AND scheduled_at<=?)
     )`,
  )
    .bind(slug, Date.now(), Date.now())
    .first<Record<string, unknown>>();
  return post ? c.html(postPage(post)) : c.html(notFoundPage(), 404);
});
app.get('/api/boards/:slug/captcha', async (c) => {
  const purpose = c.req.query('purpose') === 'comment' ? 'comment' : 'post';
  const board = await getBoard(c.env.DB, c.req.param('slug'));
  if (!board || !board.captcha_enabled) return c.json({ error: 'not_found' }, 404);
  const actor = await publicBoardMember(c);
  if (board.member_only || board.paid_access_enabled) { c.header('Cache-Control', 'private, no-store'); c.header('Vary', 'Cookie'); }
  const accessError = await boardReadAccess(c.env.DB, board, actor?.id ?? null);
  if (accessError) return c.json({ error: accessError }, accessError === 'login_required' ? 401 : 403);
  if (!(await consumeRateLimit(c.env.DB, await rateLimitKey(c, `captcha-${purpose}`), 20, 10 * 60_000))) {
    return c.json({ error: 'too_many_requests', message: '잠시 후 다시 시도해 주세요.' }, 429);
  }
  return c.json(await issueBoardCaptcha(c, purpose));
});
app.get('/api/boards/:slug/posts', async (c) => {
  const board = await getBoard(c.env.DB, c.req.param('slug'));
  if (!board) return c.json({ error: 'not_found' }, 404);
  const actor = await publicBoardMember(c);
  if (board.member_only || board.paid_access_enabled) { c.header('Cache-Control', 'private, no-store'); c.header('Vary', 'Cookie'); }
  const accessError = await boardReadAccess(c.env.DB, board, actor?.id ?? null);
  if (accessError) return c.json({ error: accessError }, accessError === 'login_required' ? 401 : 403);
  const page = Math.max(1, Math.min(1000, Number.parseInt(c.req.query('page') || '1', 10) || 1));
  const clauses = ["board=?", "deleted_at IS NULL", "approval_status='approved'", "((status='published' AND (published_at IS NULL OR published_at<=?)) OR (status='scheduled' AND scheduled_at<=?))"];
  const values: Array<string | number> = [board.slug, Date.now(), Date.now()];
  clauses.push(actor ? "visibility IN ('public','members')" : "visibility='public'");
  const where = ` WHERE ${clauses.join(' AND ')}`;
  const postListSql = board.slug === 'activity'
    ? `${activityMetaQueryCte}
       SELECT posts.id,posts.slug,posts.title,posts.excerpt,posts.category,posts.visibility,
         posts.status,posts.published_at,posts.created_at
       FROM posts posts LEFT JOIN activity_meta ON activity_meta.post_id=posts.id${where}
       ORDER BY ${boardPostOrder(board, 'posts', 'activity_meta')} LIMIT ? OFFSET ?`
    : `SELECT id,slug,title,excerpt,category,visibility,status,published_at,created_at
       FROM posts${where} ORDER BY ${boardPostOrder(board)} LIMIT ? OFFSET ?`;
  const { results } = await c.env.DB.prepare(postListSql)
    .bind(...values, board.posts_per_page, (page - 1) * board.posts_per_page)
    .all<Record<string, unknown>>();
  const fieldValues = await getPostFieldValuesBatch(c.env.DB, results.map((post) => Number(post.id)), board.slug, false);
  const items = results.map((post) => ({
    ...post,
    custom_fields: (fieldValues.get(Number(post.id)) ?? []).map((field) => ({ key: field.field_key, label: field.field_label, type: field.field_type, value: field.value })),
  }));
  return c.json({ items, page, pageSize: board.posts_per_page });
});
app.get('/api/boards/:slug/posts/:postSlug', async (c) => {
  const board = await getBoard(c.env.DB, c.req.param('slug'));
  if (!board) return c.json({ error: 'not_found' }, 404);
  const actor = await publicBoardMember(c);
  if (board.member_only || board.paid_access_enabled) { c.header('Cache-Control', 'private, no-store'); c.header('Vary', 'Cookie'); }
  const accessError = await boardReadAccess(c.env.DB, board, actor?.id ?? null);
  if (accessError) return c.json({ error: accessError }, accessError === 'login_required' ? 401 : 403);
  const post = await c.env.DB.prepare(
    `SELECT id,slug,title,excerpt,body,image_key,image_alt,category,visibility,author_user_id,status,approval_status,published_at,created_at
     FROM posts WHERE board=? AND slug=? AND deleted_at IS NULL AND approval_status='approved'
       AND ((status='published' AND (published_at IS NULL OR published_at<=?)) OR (status='scheduled' AND scheduled_at<=?))`,
  ).bind(board.slug, c.req.param('postSlug'), Date.now(), Date.now()).first<Record<string, unknown>>();
  if (!post || (String(post.visibility) === 'members' && !actor)
    || (String(post.visibility) === 'private' && (!actor || post.author_user_id !== actor.id))) return c.json({ error: 'not_found' }, 404);
  const customFields = (await getPostFieldValues(c.env.DB, Number(post.id), board.slug, false)).map((field) => ({ key: field.field_key, label: field.field_label, type: field.field_type, value: field.value }));
  return c.json({ ...post, custom_fields: customFields });
});
app.get('/boards/:slug', async (c) => {
  const board = await getBoard(c.env.DB, c.req.param('slug'));
  if (!board) return c.html(notFoundPage(), 404);
  const actor = await publicBoardMember(c);
  if (board.member_only || board.paid_access_enabled) { c.header('Cache-Control', 'private, no-store'); c.header('Vary', 'Cookie'); }
  const accessError = await boardReadAccess(c.env.DB, board, actor?.id ?? null);
  if (accessError === 'login_required') return publicBoardLogin(c);
  if (accessError) return c.html(notFoundPage(), 404);
  const search = board.search_enabled ? (c.req.query('q') || '').trim().slice(0, 100) : '';
  const page = Math.max(1, Math.min(1000, Number.parseInt(c.req.query('page') || '1', 10) || 1));
  const clauses = [
    "board=?", "deleted_at IS NULL", "approval_status='approved'",
    "((status='published' AND (published_at IS NULL OR published_at<=?)) OR (status='scheduled' AND scheduled_at<=?))",
  ];
  const values: Array<string | number> = [board.slug, Date.now(), Date.now()];
  clauses.push(actor ? "visibility IN ('public','members')" : "visibility='public'");
  if (search) { clauses.push('(instr(title,?)>0 OR instr(body,?)>0 OR instr(excerpt,?)>0)'); values.push(search, search, search); }
  const where = ` WHERE ${clauses.join(' AND ')}`;
  const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) count FROM posts${where}`).bind(...values).first<{ count: number }>();
  const { results } = await c.env.DB.prepare(
    `SELECT id,slug,title,excerpt,category,visibility,status,published_at,created_at
     FROM posts${where} ORDER BY ${boardPostOrder(board)} LIMIT ? OFFSET ?`,
  ).bind(...values, board.posts_per_page, (page - 1) * board.posts_per_page).all<Record<string, unknown>>();
  return c.html(publicBoardPage(board, results, { page, total: Number(totalRow?.count || 0), search, member: Boolean(actor) }));
});
app.get('/boards/:slug/write', async (c) => {
  const board = await getBoard(c.env.DB, c.req.param('slug'));
  if (!board) return c.html(notFoundPage(), 404);
  const actor = await publicBoardMember(c);
  if (board.member_only || board.paid_access_enabled) { c.header('Cache-Control', 'private, no-store'); c.header('Vary', 'Cookie'); }
  const accessError = await boardReadAccess(c.env.DB, board, actor?.id ?? null);
  if (accessError === 'login_required') return publicBoardLogin(c);
  if (accessError) return c.html(notFoundPage(), 404);
  if (board.write_access === 'disabled' || board.write_access === 'admin' || (board.write_access === 'members' && !actor)) {
    return c.html(notFoundPage(), 404);
  }
  const captcha = !actor && board.captcha_enabled ? await issueBoardCaptcha(c, 'post') : null;
  const fields = await listBoardFields(c.env.DB, board.slug, false);
  return c.html(publicBoardWritePage(board, captcha, Boolean(actor), fields));
});
app.post('/boards/:slug/write', async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'invalid_origin' }, 403);
  const board = await getBoard(c.env.DB, c.req.param('slug'));
  if (!board) return c.json({ error: 'not_found' }, 404);
  const actor = await publicBoardMember(c);
  const accessError = await boardReadAccess(c.env.DB, board, actor?.id ?? null);
  if (accessError) return c.json({ error: accessError }, accessError === 'login_required' ? 401 : 403);
  if (board.write_access === 'disabled' || board.write_access === 'admin' || (board.write_access === 'members' && !actor)) return c.json({ error: 'write_forbidden' }, 403);
  if (!(await consumeRateLimit(c.env.DB, await rateLimitKey(c, `board-post-${board.slug}`), 5, 10 * 60_000))) {
    return c.json({ error: 'too_many_requests', message: '잠시 후 다시 시도해 주세요.' }, 429);
  }
  const data = await jsonBody(c);
  const title = text(data.title, 2, 150);
  const body = text(data.body, 2, 30_000);
  const excerpt = optionalText(data.excerpt, 300);
  const category = optionalText(data.category, 80);
  const customFields = await validatePostFieldValues(c.env.DB, board.slug, activityCustomFieldPayload(data));
  if (!customFields.ok) return c.json({ error: 'invalid_custom_fields', message: customFields.message }, 400);
  const guestName = actor ? '' : text(data.guest_name, 1, 50);
  const guestEmail = actor ? '' : optionalText(data.guest_email, 254);
  const password = actor ? '' : text(data.password, 8, 72);
  if (!title || !body || excerpt === null || category === null || guestName === null || guestEmail === null || password === null) {
    return c.json({ error: 'invalid_input', message: '필수 입력값을 확인해 주세요.' }, 400);
  }
  if (guestEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) return c.json({ error: 'invalid_email' }, 400);
  if (!actor && board.captcha_enabled && !(await verifyBoardCaptcha(c, data.captcha_token, data.captcha_answer, 'post'))) {
    return c.json({ error: 'captcha_failed', message: '자동 입력 방지 답변을 확인해 주세요.' }, 400);
  }
  const now = Date.now();
  const pending = board.approval_policy === 'all' || (!actor && board.approval_policy === 'guest');
  const passwordData = actor ? null : await hashPassword(password);
  const idSlug = `post-${randomHex(8)}`;
  const visibility = board.private_enabled && (data.private === true || data.private === 'true') ? 'private' : 'public';
  await c.env.DB.prepare(
    `INSERT INTO posts(
      slug,title,body,published,created_at,updated_at,type,status,board,display_order,
      excerpt,published_at,scheduled_at,seo_title,seo_description,image_key,image_alt,
      visibility,author_user_id,guest_name,guest_email,guest_password_salt,guest_password_hash,
      category,approval_status,approved_at,approved_by
    ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).bind(
    idSlug,title,body,pending ? 0 : 1,now,now,'post',pending ? 'draft' : 'published',board.slug,0,
    excerpt, pending ? null : now, null, title, excerpt, null, title, visibility, actor?.id || null,
    guestName, guestEmail, passwordData?.salt || null, passwordData?.hash || null, category,
    pending ? 'pending' : 'approved', pending ? null : now, pending ? null : actor?.id || 'public',
  ).run();
  const created = await c.env.DB.prepare('SELECT id FROM posts WHERE slug=? AND board=?').bind(idSlug, board.slug).first<{ id: number }>();
  if (!created) return c.json({ error: 'create_failed' }, 500);
  await savePostFieldValues(c.env.DB, created.id, board.slug, customFields.values);
  await auditStatement(c.env.DB, 'post.public.create', 'post', String(created.id), { board: board.slug, pending }, actor?.id || 'guest').run();
  return c.json({ ok: true, id: created.id, slug: idSlug, pending });
});
app.get('/boards/:slug/:postSlug', async (c) => {
  const board = await getBoard(c.env.DB, c.req.param('slug'));
  if (!board) return c.html(notFoundPage(), 404);
  const actor = await publicBoardMember(c);
  if (board.member_only || board.paid_access_enabled) { c.header('Cache-Control', 'private, no-store'); c.header('Vary', 'Cookie'); }
  const accessError = await boardReadAccess(c.env.DB, board, actor?.id ?? null);
  if (accessError === 'login_required') return publicBoardLogin(c);
  if (accessError) return c.html(notFoundPage(), 404);
  const post = await c.env.DB.prepare(
    `SELECT id,slug,title,excerpt,body,image_key,image_alt,category,visibility,author_user_id,status,approval_status,published_at,created_at
     FROM posts WHERE board=? AND slug=? AND deleted_at IS NULL AND approval_status='approved'
       AND ((status='published' AND (published_at IS NULL OR published_at<=?)) OR (status='scheduled' AND scheduled_at<=?))`,
  ).bind(board.slug, c.req.param('postSlug'), Date.now(), Date.now()).first<Record<string, unknown>>();
  if (!post || (String(post.visibility) === 'members' && !actor)
    || (String(post.visibility) === 'private' && (!actor || post.author_user_id !== actor.id))) return c.html(notFoundPage(), 404);
  if (String(post.visibility) !== 'public') { c.header('Cache-Control', 'private, no-store'); c.header('Vary', 'Cookie'); }
  const { results: comments } = await c.env.DB.prepare(
    `SELECT c.id,c.body,c.guest_name,c.created_at,u.name user_name
     FROM post_comments c LEFT JOIN users u ON u.id=c.user_id
     WHERE c.post_id=? AND c.status='approved' ORDER BY c.created_at,c.id`,
  ).bind(post.id).all<Record<string, unknown>>();
  const captcha = !actor && board.captcha_enabled ? await issueBoardCaptcha(c, 'comment') : null;
  return c.html(publicBoardPostPage(board, post, comments, { member: Boolean(actor), captcha }));
});
app.post('/boards/:slug/:postSlug/comments', async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'invalid_origin' }, 403);
  const board = await getBoard(c.env.DB, c.req.param('slug'));
  if (!board) return c.json({ error: 'not_found' }, 404);
  const actor = await publicBoardMember(c);
  const accessError = await boardReadAccess(c.env.DB, board, actor?.id ?? null);
  if (accessError) return c.json({ error: accessError }, accessError === 'login_required' ? 401 : 403);
  if (!board.comments_enabled || board.comment_access === 'disabled' || (board.comment_access === 'members' && !actor)) return c.json({ error: 'comment_forbidden' }, 403);
  const post = await c.env.DB.prepare(
    `SELECT id,visibility,author_user_id FROM posts WHERE board=? AND slug=? AND deleted_at IS NULL AND approval_status='approved'
     AND status='published' AND (published_at IS NULL OR published_at<=?)`,
  ).bind(board.slug, c.req.param('postSlug'), Date.now()).first<{ id: number; visibility: string; author_user_id: string | null }>();
  if (!post || (post.visibility === 'members' && !actor)
    || (post.visibility === 'private' && (!actor || post.author_user_id !== actor.id))) return c.json({ error: 'not_found' }, 404);
  if ((board.member_only || board.paid_access_enabled) || post.visibility !== 'public') { c.header('Cache-Control', 'private, no-store'); c.header('Vary', 'Cookie'); }
  const data = await jsonBody(c);
  const body = text(data.body, 1, 5000);
  const guestName = actor ? '' : text(data.guest_name, 1, 50);
  const password = actor ? '' : text(data.password, 8, 72);
  if (!body || guestName === null || password === null) return c.json({ error: 'invalid_input' }, 400);
  if (!actor && board.captcha_enabled && !(await verifyBoardCaptcha(c, data.captcha_token, data.captcha_answer, 'comment'))) return c.json({ error: 'captcha_failed', message: '자동 입력 방지 답변을 확인해 주세요.' }, 400);
  const passwordData = actor ? null : await hashPassword(password);
  const now = Date.now();
  const pending = board.approval_policy === 'all' || (!actor && board.approval_policy !== 'none');
  const id = randomHex(16);
  await c.env.DB.prepare(
    `INSERT INTO post_comments(id,post_id,user_id,guest_name,password_salt,password_hash,body,status,created_at,updated_at)
     VALUES(?,?,?,?,?,?,?,?,?,?)`,
  ).bind(id,post.id,actor?.id || null,guestName,passwordData?.salt || null,passwordData?.hash || null,body,pending ? 'pending' : 'approved',now,now).run();
  return c.json({ ok: true, pending });
});
app.get('/terms', async (c) => {
  const current = await settings(c.env.DB, ['terms_title', 'terms_content']);
  return c.html(termsPage(current.terms_title || '이용약관', current.terms_content || ''));
});
app.get('/privacy', async (c) => {
  const current = await settings(c.env.DB, ['privacy_retention', 'privacy_content', 'privacy_title']);
  return c.html(privacyPage(current.privacy_retention || '', current.privacy_content || '', current.privacy_title || '개인정보처리방침'));
});
app.get('/api/public-settings', async (c) => {
  const current = await settings(c.env.DB, ['phone', 'email', 'kakao_url', 'office_hours']);
  return c.json({
    phone: current.phone || '',
    email: current.email || '',
    kakaoUrl: safeHttpUrl(current.kakao_url) || '',
    officeHours: current.office_hours || '',
  });
});

app.use('/api/inquiries', bodyLimit({ maxSize: 32 * 1024 }));
app.post('/api/inquiries', async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'invalid_origin' }, 403);
  if (!(await consumeRateLimit(c.env.DB, await rateLimitKey(c, 'inquiry'), 5, 10 * 60_000))) {
    return c.json({ error: 'too_many_requests', message: '잠시 후 다시 시도해 주세요.' }, 429);
  }
  const data = await jsonBody(c);
  const name = text(data.name, 2, 50);
  const phone = text(data.phone, 7, 30);
  const email = optionalText(data.email, 254);
  const category = String(data.category || '');
  const subject = text(data.subject, 2, 100);
  const body = text(data.body, 10, 5000);
  const password = text(data.password, 8, 72);
  if (!name || !phone || !subject || !body || !password || !categories.has(category)) {
    return c.json({ error: 'invalid_input', message: '필수 입력값을 확인해 주세요.' }, 400);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ error: 'invalid_email', message: '이메일 형식을 확인해 주세요.' }, 400);
  }
  if (data.privacyConsent !== true || String(data.website || '')) {
    return c.json({ error: 'invalid_input', message: '개인정보 동의와 입력값을 확인해 주세요.' }, 400);
  }
  const idempotencyKey = (c.req.header('X-Idempotency-Key') || '').trim();
  if (idempotencyKey && !/^[A-Za-z0-9._:-]{16,100}$/.test(idempotencyKey)) {
    return c.json({ error: 'invalid_idempotency_key' }, 400);
  }
  if (idempotencyKey) {
    const existing = await c.env.DB.prepare('SELECT public_code FROM inquiries WHERE idempotency_key=?')
      .bind(idempotencyKey)
      .first<{ public_code: string }>();
    if (existing) return c.json({ ok: true, code: existing.public_code });
  }
  const id = crypto.randomUUID();
  const code = randomPublicCode();
  const passwordData = await hashPassword(password);
  const contactCipher = await encryptJson({ name, phone, email }, c.env.DATA_ENCRYPTION_KEY);
  const now = Date.now();
  const currentSettings = await settings(c.env.DB, inquiryEmailSettingKeys);
  const inquiryEmailSettings = await inquiryEmailSettingsFromSiteSettings(currentSettings, c.env.DATA_ENCRYPTION_KEY);
  const notificationOutbox = inquiryEmailReady(inquiryEmailSettings)
    ? outboxStatement(c.env.DB, {
      eventType: 'email.inquiry_received',
      aggregateType: 'inquiry',
      aggregateId: id,
    })
    : null;
  try {
    const statements = [c.env.DB.prepare(
      `INSERT INTO inquiries(id,public_code,password_salt,password_hash,contact_cipher,category,subject,body,publish_consent,status,created_at,updated_at,idempotency_key)
       VALUES(?,?,?,?,?,?,?,?,?,'received',?,?,?)`,
    )
      .bind(
        id,
        code,
        passwordData.salt,
        passwordData.hash,
        contactCipher,
        category,
        subject,
        body,
        data.publishConsent === true ? 1 : 0,
        now,
        now,
        idempotencyKey || null,
      ), ...(notificationOutbox ? [notificationOutbox] : [])];
    await c.env.DB.batch(statements);
  } catch (error) {
    if (idempotencyKey && isUniqueConstraint(error)) {
      const existing = await c.env.DB.prepare('SELECT public_code FROM inquiries WHERE idempotency_key=?')
        .bind(idempotencyKey)
        .first<{ public_code: string }>();
      if (existing) return c.json({ ok: true, code: existing.public_code });
    }
    throw error;
  }
  if (notificationOutbox) c.executionCtx.waitUntil(processInquiryEmailOutbox(c.env).catch(() => undefined));
  return c.json({ ok: true, code }, 201);
});

app.use('/api/inquiries/check', bodyLimit({ maxSize: 8 * 1024 }));
app.post('/api/inquiries/check', async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'invalid_origin' }, 403);
  if (!(await consumeRateLimit(c.env.DB, await rateLimitKey(c, 'inquiry-check'), 10, 10 * 60_000))) {
    return c.json({ error: 'not_found' }, 404);
  }
  const data = await jsonBody(c);
  const code = String(data.code || '').trim().toUpperCase();
  const password = String(data.password || '');
  if (!/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test(code)) {
    return c.json({ error: 'not_found' }, 404);
  }
  const inquiry = await c.env.DB.prepare(
    'SELECT id,public_code,password_salt,password_hash,category,subject,body,status,created_at FROM inquiries WHERE public_code=?',
  )
    .bind(code)
    .first<InquiryRow>();
  if (!inquiry || !(await verifyPassword(password, inquiry.password_salt, inquiry.password_hash))) {
    return c.json({ error: 'not_found' }, 404);
  }
  const { results } = await c.env.DB.prepare(
    'SELECT body,created_at FROM inquiry_replies WHERE inquiry_id=? ORDER BY created_at,id',
  )
    .bind(inquiry.id)
    .all<{ body: string; created_at: number }>();
  return c.json({
    subject: inquiry.subject,
    body: inquiry.body,
    category: categoryLabels[inquiry.category] ?? inquiry.category,
    status: statusLabels[inquiry.status],
    replies: results.map((reply) => ({ body: reply.body, createdAt: formatDate(reply.created_at) })),
  });
});

async function requireAdminPage(
  c: Parameters<typeof readAdminSession>[0],
  permission: AdminPermission,
) {
  const actor = c.get('adminActor') || await readAdminSession(c);
  if (!actor) return redirectToAdminAuth(c);
  if (actor.setupCompleted !== 1) return redirectToAdminAuth(c, '/admin/onboarding');
  c.set('adminActor', actor);
  if (!hasPermission(actor.role, permission)) {
    return c.text('이 기능을 사용할 권한이 없습니다.', 403);
  }
  return null;
}

app.post('/admin/language', async (c) => {
  const current = c.get('adminLocale');
  if (!isSameOrigin(c)) return c.text(tAdmin('요청 출처를 확인해 주세요.', current), 403);
  const body = await c.req.parseBody();
  const locale = parseAdminLocale(body.locale);
  if (!locale) return c.text(tAdmin('언어를 선택해 주세요.', current), 400);
  await saveAdminLocale(c, locale, c.get('adminActor')?.username);

  const requested = typeof body.returnTo === 'string' ? body.returnTo : '';
  const auth = requested.match(/^\/admin\/(login|setup|onboarding)(?:\?|$)/)?.[1];
  if (auth) {
    const returnTo = new URL(requested, 'https://admin.local').searchParams.get('returnTo');
    if (auth === 'setup') return c.redirect('/admin/setup', 303);
    return c.redirect(adminAuthHref(`/admin/${auth === 'login' ? 'login' : 'onboarding'}`, returnTo), 303);
  }
  return c.redirect(adminReturnTo(requested), 303);
});
app.get('/admin/', (c) => c.redirect('/admin', 301));
function isLoopbackSetup(url: string) {
  const { protocol, hostname } = new URL(url);
  return protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}

function adminSetupToken(value: unknown) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(value) ? value : '';
}

function matchesSetupToken(input: unknown, expected: string) {
  const actual = adminSetupToken(input);
  if (!actual || actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index++) difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  return difference === 0;
}

app.get('/admin/login', async (c) => {
  const returnTo = adminReturnTo(c.req.query('returnTo'));
  const actor = c.get('adminActor') || await readAdminSession(c);
  if (actor) return c.redirect(actor.setupCompleted === 1 ? returnTo : adminAuthHref('/admin/onboarding', returnTo));
  const configured = Boolean(
    await c.env.DB.prepare('SELECT username FROM admin_accounts LIMIT 1').first(),
  );
  const captchaSettings = await readCaptchaSettings(c.env.DB);
  captchaSettings[captchaScopeKey('admin_login')] ??= c.env.ALTCHA_SECRET?.trim() ? '1' : '0';
  return c.html(withAdminLocale(c.get('adminLocale'), () => adminLoginPage(configured, returnTo, captchaSettings)));
});
app.get('/admin/setup', async (c) => {
  const configured = Boolean(await c.env.DB.prepare('SELECT username FROM admin_accounts LIMIT 1').first());
  if (configured) return c.redirect('/admin/login');
  const requiresToken = !isLoopbackSetup(c.req.url);
  if (requiresToken && !adminSetupToken(c.env.ADMIN_SETUP_TOKEN)) return c.notFound();
  return c.html(withAdminLocale(c.get('adminLocale'), () => adminSetupPage(requiresToken)));
});
app.get('/admin/onboarding', async (c) => {
  const actor = c.get('adminActor') || await readAdminSession(c);
  const returnTo = adminReturnTo(c.req.query('returnTo'));
  if (!actor) return c.redirect(adminAuthHref('/admin/login', returnTo));
  const account = await c.env.DB.prepare('SELECT display_name FROM admin_accounts WHERE username=?')
    .bind(actor.username).first<{ display_name: string }>();
  if (!account || actor.setupCompleted) return c.redirect(returnTo);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminOnboardingPage(c.get('enabledModuleIds'), account.display_name, isSuperAdmin(actor.role), returnTo))));
});
app.get('/admin', async (c) => {
  const denied = await requireAdminPage(c, 'dashboard.read');
  if (denied) return denied;
  const role = c.get('adminActor').role;
  const visibleModules = new Set([...c.get('enabledModuleIds')].filter(id => {
    const permission = permissionForModule(id, 'read');
    return !permission || hasPermission(role, permission);
  }));
  const landingSettings = await settings(c.env.DB, [adminLandingSettingKey, productMenuSettingKey]);
  return c.redirect(adminLandingPath(visibleModules, landingSettings[adminLandingSettingKey], parseStoredProductMenuTypes(landingSettings[productMenuSettingKey])));
});
app.get('/admin/dashboard', async (c) => {
  const denied = await requireAdminPage(c, 'dashboard.read');
  if (denied) return denied;
  const since = Date.now() - 24 * 60 * 60_000;
  const moduleIds = new Set(c.get('enabledModuleIds'));
  const actor = c.get('adminActor');
  if (!hasPermission(actor.role,'inquiries.read')) moduleIds.delete('forms');
  const [countResult, recentResult, newUsers, newPosts, newOrders, contentResult] = await Promise.all([
    moduleIds.has('forms') ? c.env.DB.prepare('SELECT status,COUNT(*) count FROM form_inbox GROUP BY status').all<{ status: string; count: number }>() : {results:[]},
    moduleIds.has('forms') ? c.env.DB.prepare('SELECT * FROM form_inbox ORDER BY created_at DESC,id DESC,source LIMIT 8').all<FormInboxEntry>() : {results:[]},
    c.env.DB.prepare('SELECT COUNT(*) count FROM users WHERE created_at>=?').bind(since).first<{ count: number }>(),
    c.env.DB.prepare('SELECT COUNT(*) count FROM posts WHERE created_at>=? AND deleted_at IS NULL').bind(since).first<{ count: number }>(),
    moduleIds.has('shop')
      ? c.env.DB.prepare('SELECT COUNT(*) count FROM orders WHERE created_at>=?').bind(since).first<{ count: number }>()
      : Promise.resolve(null),
    c.env.DB.prepare(
      `SELECT CASE board WHEN 'case' THEN 'cases' WHEN 'faq' THEN 'faqs' WHEN 'activity' THEN 'activities' ELSE 'posts' END kind,
         COUNT(*) count,
         SUM(CASE WHEN status='published' OR (status='scheduled' AND scheduled_at<=?) THEN 1 ELSE 0 END) published
       FROM posts WHERE deleted_at IS NULL GROUP BY board`,
    ).bind(Date.now()).all<{ kind: string; count: number; published: number }>(),
  ]);
  const countRows = countResult.results;
  const counts = Object.fromEntries(countRows.map((row) => [row.status, row.count]));
  counts.newUsers = Number(newUsers?.count || 0);
  counts.newPosts = Number(newPosts?.count || 0);
  counts.newOrders = Number(newOrders?.count || 0);
  const contentRows = contentResult.results;
  const contentCounts = Object.fromEntries(
    contentRows.flatMap((row) => [[row.kind, Number(row.count)], [`published${row.kind[0].toUpperCase()}${row.kind.slice(1)}`, Number(row.published || 0)]]),
  );
  if (moduleIds.has('shop')) {
    const shop = await c.env.DB.prepare(
      `SELECT
        (SELECT COUNT(*) FROM orders WHERE created_at>=?) shop_today_orders,
        (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status IN ('paid','refunded') AND paid_at>=?) shop_today_sales,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='pending_payment') shop_pending,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='paid') shop_preparing,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='preparing') shop_shipping,
        (SELECT COUNT(*) FROM refunds WHERE status='requested') shop_refunds,
        (SELECT COUNT(*) FROM products WHERE status='active' AND catalog_type='physical' AND stock_quantity-reserved_quantity<=5) shop_low_stock`,
    ).bind(since, since).first<Record<string, number>>();
    counts.shopTodayOrders = Number(shop?.shop_today_orders || 0);
    counts.shopTodaySales = Number(shop?.shop_today_sales || 0);
    counts.shopPending = Number(shop?.shop_pending || 0);
    counts.shopPreparing = Number(shop?.shop_preparing || 0);
    counts.shopShipping = Number(shop?.shop_shipping || 0);
    counts.shopRefunds = Number(shop?.shop_refunds || 0);
    counts.shopLowStock = Number(shop?.shop_low_stock || 0);
  }
  const dashboardBoards = moduleIds.has('posts') && hasPermission(c.get('adminActor').role,'content.read') ? await listBoards(c.env.DB) : [];
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminDashboardPage(counts, submissionTable(recentResult.results,hasPermission(actor.role,'inquiries.manage')), contentCounts, moduleIds, dashboardBoards))));
});
app.get('/admin/inquiries', c => c.redirect('/admin/forms/submissions' + new URL(c.req.url).search));
app.get('/admin/inquiries/settings', async (c) => {
  const denied = await requireAdminPage(c, 'settings.read');
  if (denied) return denied;
  const current = await settings(c.env.DB, inquiryEmailSettingKeys);
  const emailSettings = await inquiryEmailSettingsFromSiteSettings(current, c.env.DATA_ENCRYPTION_KEY);
  const visibleSettings: Record<string, string> = { ...current, smtp_password_configured: emailSettings.smtpPassword ? '1' : '0' };
  delete visibleSettings['smtp_password_cipher'];
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminInquirySettingsPage(visibleSettings))));
});
app.get('/admin/inquiries/:id', async (c) => {
  const denied = await requireAdminPage(c, 'inquiries.read');
  if (denied) return denied;
  const item = await c.env.DB.prepare(
    `SELECT id,public_code,password_salt,password_hash,contact_cipher,category,subject,body,
       publish_consent,status,internal_note,created_at,updated_at
     FROM inquiries WHERE id=?`,
  )
    .bind(c.req.param('id'))
    .first<InquiryRow>();
  if (!item) return c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
  const contact = await decryptJson<{ name: string; phone: string; email: string }>(
    item.contact_cipher,
    c.env.DATA_ENCRYPTION_KEY,
  );
  const [replyResult, historyResult] = await Promise.all([
    c.env.DB.prepare(
      'SELECT id,body,created_at FROM inquiry_replies WHERE inquiry_id=? ORDER BY created_at,id',
    ).bind(item.id).all<{ id: number; body: string; created_at: number }>(),
    c.env.DB.prepare(
      'SELECT previous_status,next_status,actor_id,created_at FROM inquiry_status_history WHERE inquiry_id=? ORDER BY created_at DESC,id DESC',
    ).bind(item.id).all<{ previous_status: InquiryStatus; next_status: InquiryStatus; actor_id: string; created_at: number }>(),
  ]);
  const modules = c.get('enabledModuleIds');
  const role = c.get('adminActor').role;
  const showCases = modules.has('cases') && hasPermission(role, 'content.read');
  const canDraft = showCases && hasPermission(role, 'content.manage') && hasPermission(role, 'inquiries.manage');
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(modules, () =>
    adminInquiryDetailPage(item, contact, replyResult.results, historyResult.results, { showCases, canDraft }))));
});
app.get('/admin/boards', async (c) => {
  const drawer = c.req.query('drawer') || '';
  const denied = await requireAdminPage(c, drawer === 'settings' ? 'content.manage' : 'content.read');
  if (denied) return denied;
  const canManageBoards = hasPermission(c.get('adminActor')!.role, 'content.manage');
  const [boards, allSettingsFields] = await Promise.all([
    listBoards(c.env.DB, true),
    canManageBoards ? listAllBoardFields(c.env.DB, true) : Promise.resolve([] as BoardField[]),
  ]);
  const boardSearch = (c.req.query('q') || '').trim().slice(0, 100);
  const boardStatus = c.req.query('status') || '';
  let settingsBoard: BoardRow | undefined;
  let settingsFields: BoardField[] = [];
  if (drawer === 'settings') {
    settingsBoard = boards.find((board) => board.slug === (c.req.query('board') || ''));
    if (!settingsBoard) return c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
  }
  const settingsFieldsByBoard = Object.fromEntries(boards.map((board) => [
    board.slug,
    allSettingsFields.filter((field) => field.board_slug === board.slug),
  ]));
  if (settingsBoard) settingsFields = settingsFieldsByBoard[settingsBoard.slug] ?? [];
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminBoardsPage(boards, drawer === 'add', settingsBoard, settingsFields, c.req.query('tab') || 'basic', { search: boardSearch, status: boardStatus }, settingsFieldsByBoard, canManageBoards))));
});
app.get('/admin/boards/new', async (c) => {
  const denied = await requireAdminPage(c, 'content.manage');
  if (denied) return denied;
  return c.redirect('/admin/boards?drawer=add', 301);
});
app.get('/admin/boards/settings', async (c) => {
  const denied = await requireAdminPage(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.query('board') || 'notice', true);
  if (!board) return c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
  const tab = c.req.query('tab') || 'basic';
  const fields = await listBoardFields(c.env.DB, board.slug, true);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminBoardEditorPage(board, true, tab, fields))));
});
app.get('/admin/boards/:slug/settings', async (c) => {
  const denied = await requireAdminPage(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
  const tab = c.req.query('tab') || 'basic';
  if (tab === 'access') {
    const shopDenied = await requireModulePage(c, 'shop') || await requirePagePermission(c, 'shop.manage');
    if (shopDenied) return shopDenied;
  }
  const [fields, products, mappings] = await Promise.all([
    listBoardFields(c.env.DB, board.slug, true),
    tab === 'access' ? c.env.DB.prepare("SELECT id,name,status,price FROM products WHERE status<>'archived' ORDER BY name,id").all<{ id: string; name: string; status: string; price: number }>() : Promise.resolve({ results: [] }),
    tab === 'access' ? c.env.DB.prepare(`SELECT bpa.product_id,p.name product_name,p.status product_status,bpa.duration_days,bpa.enabled
      FROM board_product_access bpa JOIN products p ON p.id=bpa.product_id WHERE bpa.board_slug=? ORDER BY p.name,p.id`).bind(board.slug).all<{ product_id: string; product_name: string; product_status: string; duration_days: number | null; enabled: number }>() : Promise.resolve({ results: [] }),
  ]);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminBoardEditorPage(board, true, tab, fields, products.results, mappings.results))));
});
app.post('/admin/boards/:slug/access-products', async (c) => {
  const denied = await requireAdminPage(c, 'content.manage');
  if (denied) return denied;
  const shopDenied = await requireModulePage(c, 'shop') || await requirePagePermission(c, 'shop.manage');
  if (shopDenied) return shopDenied;
  if (!isSameOrigin(c)) return c.text('요청 출처를 확인해 주세요.', 403);
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.notFound();
  const form = await c.req.parseBody();
  const productId = typeof form.product_id === 'string' ? form.product_id.trim() : '';
  const durationRaw = typeof form.duration_days === 'string' ? form.duration_days.trim() : '';
  const durationDays = durationRaw ? Number(durationRaw) : null;
  if (!productId || productId.length > 128 || (durationDays !== null && (!Number.isSafeInteger(durationDays) || durationDays < 1 || durationDays > 3650))) {
    return c.text('상품과 이용 기간을 확인해 주세요. 이용 기간은 1~3,650일 또는 무제한으로 설정할 수 있습니다.', 400);
  }
  const product = await c.env.DB.prepare("SELECT id FROM products WHERE id=? AND status<>'archived'").bind(productId).first<{ id: string }>();
  if (!product) return c.text('상품을 찾을 수 없거나 보관된 상품입니다.', 404);
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare(`INSERT INTO board_product_access(board_slug,product_id,duration_days,enabled,created_at,updated_at)
      VALUES(?,?,?,1,?,?) ON CONFLICT(board_slug,product_id) DO UPDATE SET duration_days=excluded.duration_days,enabled=1,updated_at=excluded.updated_at`)
      .bind(board.slug, productId, durationDays, now, now),
    c.env.DB.prepare('UPDATE boards SET paid_access_enabled=1,updated_at=? WHERE slug=?').bind(now, board.slug),
    auditFor(c, 'board.access_product.enable', 'board', board.slug, { productId, durationDays }),
  ]);
  return c.redirect(`/admin/boards/${encodeURIComponent(board.slug)}/settings?tab=access`, 303);
});
app.patch('/api/admin/boards/:slug/access-products/:productId/status', async (c) => {
  const denied = requireApiPermission(c, 'content.manage') || requireEnabledModule(c, 'shop');
  if (denied) return denied;
  const board = c.req.param('slug');
  const product = c.req.param('productId');
  const status = String((await jsonBody(c)).status);
  if (!['0', '1'].includes(status)) return c.json({ error: 'invalid_status' }, 400);
  const now = Date.now();
  const results = await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE board_product_access SET enabled=?,updated_at=? WHERE board_slug=? AND product_id=?
      AND (?=0 OR EXISTS(SELECT 1 FROM products WHERE id=? AND status<>'archived'))`)
      .bind(Number(status), now, board, product, Number(status), product),
    c.env.DB.prepare('UPDATE boards SET paid_access_enabled=1,updated_at=? WHERE slug=? AND ?=1 AND changes()>0')
      .bind(now, board, Number(status)),
  ]);
  if (!results[0].meta.changes) return c.json({ error: 'not_found', message:'상품을 찾을 수 없거나 보관된 상품입니다.' }, 404);
  await auditFor(c, 'board.access_product.status', 'board', board, { product, enabled:status==='1' }).run();
  return c.json({ ok: true });
});
app.post('/admin/boards/:slug/access-products/:productId/disable', async (c) => {
  const denied = await requireAdminPage(c, 'content.manage');
  if (denied) return denied;
  const shopDenied = await requireModulePage(c, 'shop') || await requirePagePermission(c, 'shop.manage');
  if (shopDenied) return shopDenied;
  if (!isSameOrigin(c)) return c.text('요청 출처를 확인해 주세요.', 403);
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.notFound();
  const productId = c.req.param('productId');
  const now = Date.now();
  const result = await c.env.DB.prepare('UPDATE board_product_access SET enabled=0,updated_at=? WHERE board_slug=? AND product_id=? AND enabled=1')
    .bind(now, board.slug, productId).run();
  if (!result.meta.changes) return c.notFound();
  await auditFor(c, 'board.access_product.disable', 'board', board.slug, { productId }).run();
  return c.redirect(`/admin/boards/${encodeURIComponent(board.slug)}/settings?tab=access`, 303);
});
app.get('/admin/boards/:slug/new', async (c) => {
  const denied = await requireAdminPage(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
  const fields = await listBoardFields(c.env.DB, board.slug, false);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminContentEditorPage('post', undefined, [], board.slug, fields, {}, board.name))));
});
app.get('/admin/boards/:slug/order', async (c) => {
  const denied = await requireAdminPage(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board || board.slug === 'activity') return c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
  const posts = await c.env.DB.prepare(`SELECT id,title FROM posts WHERE board=? AND deleted_at IS NULL ORDER BY ${boardPostOrder(board)}`)
    .bind(board.slug).all<{ id: number; title: string }>();
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminBoardOrderPage(board, posts.results))));
});
app.get('/admin/boards/:slug/:id', async (c) => {
  const denied = await requireAdminPage(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  const id = Number(c.req.param('id'));
  if (!board || !Number.isSafeInteger(id) || id < 1) return c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
  const item = await c.env.DB.prepare(
    `SELECT id,slug,type,status,board,category,display_order,
      title,excerpt,body,published_at,scheduled_at,seo_title,seo_description,image_key,image_alt,
      visibility,approval_status,created_at,updated_at
     FROM posts WHERE id=? AND board=? AND deleted_at IS NULL`,
  ).bind(id, board.slug).first<Record<string, unknown>>();
  if (!item) return c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
  const terms = await postTerms(c.env.DB, id);
  const fieldValues = await getPostFieldValues(c.env.DB, id, board.slug, true);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminContentEditorPage('post', { ...item, categories: terms.categories.join(', '), tags: terms.tags.join(', ') }, [], board.slug, fieldValues, fieldValueMap(fieldValues), board.name))));
});
async function renderAdminPostList(c: Context<AppEnv>, boardSlug = c.req.query('board') || '') {
  const settingsDrawerOpen = c.req.query('drawer') === 'settings';
  const denied = await requireAdminPage(c, settingsDrawerOpen ? 'content.manage' : 'content.read');
  if (denied) return denied;
  const [boards, board] = await Promise.all([
    c.env.DB.prepare('SELECT slug,name FROM boards ORDER BY name,slug').all<{ slug: string; name: string }>(),
    boardSlug ? getBoard(c.env.DB, boardSlug, true) : null,
  ]);
  if (boardSlug && !board) return c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
  if (board && settingsDrawerOpen) {
    const params = new URLSearchParams({ drawer: 'settings', board: board.slug, tab: c.req.query('tab') || 'basic' });
    return c.redirect('/admin/boards?' + params.toString());
  }
  const search = (c.req.query('q') || '').trim().slice(0, 100);
  const status = c.req.query('status') || '';
  const page = Math.max(1, Math.min(1000, Number.parseInt(c.req.query('page') || '1', 10) || 1));
  const defaultPageSize = board?.posts_per_page ?? 20;
  const pageSize = Math.max(1, Math.min(100, Number.parseInt(c.req.query('pageSize') || '', 10) || defaultPageSize));
  const clauses = ['deleted_at IS NULL'];
  const values: Array<string | number> = [];
  if (board) { clauses.push('board=?'); values.push(board.slug); }
  else clauses.push('board IN (SELECT slug FROM boards)');
  if (search) { clauses.push('(instr(title,?)>0 OR instr(slug,?)>0 OR instr(body,?)>0 OR instr(excerpt,?)>0)'); values.push(search, search, search, search); }
  if (postStatuses.includes(status as (typeof postStatuses)[number])) { clauses.push('status=?'); values.push(status); }
  const where = ` WHERE ${clauses.join(' AND ')}`;
  const listSql = board?.slug === 'activity'
    ? `${activityMetaQueryCte}
       SELECT posts.id,posts.slug,posts.type,posts.status,posts.board,posts.category,posts.display_order,
         COALESCE(activity_meta.category, '') activity_category,
         NULLIF(COALESCE(activity_meta.event_date, ''), '') event_date,
         posts.title,posts.excerpt,posts.body,posts.approval_status,posts.created_at,posts.updated_at
       FROM posts posts LEFT JOIN activity_meta ON activity_meta.post_id=posts.id${where}
       ORDER BY ${boardPostOrder(board, 'posts', 'activity_meta')} LIMIT ? OFFSET ?`
    : `SELECT id,slug,status,board,category,title,excerpt,approval_status,created_at,updated_at
       FROM posts${where} ORDER BY ${board ? boardPostOrder(board) : 'updated_at DESC,id DESC'} LIMIT ? OFFSET ?`;
  const canManagePosts = hasPermission(c.get('adminActor')!.role, 'content.manage');
  const [totalRow, result] = await Promise.all([
    c.env.DB.prepare(`SELECT COUNT(*) count FROM posts${where}`).bind(...values).first<{ count: number }>(),
    c.env.DB.prepare(listSql).bind(...values, pageSize, (page - 1) * pageSize).all<Record<string, unknown>>(),
  ]);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminBoardPostsPage(board, boards.results, result.results, { canManagePosts, canPublish: hasPermission(c.get('adminActor').role, 'content.publish'), page, pageSize, total: Number(totalRow?.count || 0), search, filter: status }))));
}
app.get('/admin/posts', (c) => renderAdminPostList(c));
app.get('/admin/boards/:slug', (c) => renderAdminPostList(c, c.req.param('slug')));
app.get('/admin/comments', async (c) => {
  const denied = await requireAdminPage(c, 'content.read');
  if (denied) return denied;
  const filter = c.req.query('status') || '';
  const search = (c.req.query('q') || '').trim().slice(0, 100);
  const board = (c.req.query('board') || '').trim().slice(0, 64);
  const page = Math.max(1, Math.min(1000, Number.parseInt(c.req.query('page') || '1', 10) || 1));
  const requestedPageSize = Number.parseInt(c.req.query('pageSize') || '30', 10);
  const pageSize = [20, 30, 50].includes(requestedPageSize) ? requestedPageSize : 30;
  const where = ['1=1'];
  const values: Array<string | number> = [];
  if (['pending', 'approved', 'rejected', 'spam'].includes(filter)) { where.push('c.status=?'); values.push(filter); }
  if (board) { where.push('p.board=?'); values.push(board); }
  if (search) {
    where.push('(instr(COALESCE(c.body,\'\'),?)>0 OR instr(COALESCE(c.guest_name,\'\'),?)>0 OR instr(COALESCE(u.name,\'\'),?)>0 OR instr(COALESCE(p.title,\'\'),?)>0)');
    values.push(search, search, search, search);
  }
  const base = `FROM post_comments c JOIN posts p ON p.id=c.post_id JOIN boards b ON b.slug=p.board LEFT JOIN users u ON u.id=c.user_id WHERE ${where.join(' AND ')}`;
  const [list, totalRow, boards] = await Promise.all([
    c.env.DB.prepare(`SELECT c.id,c.post_id,c.body,c.status,c.guest_name,c.created_at,p.board,p.title post_title,b.name board_name,u.name user_name ${base} ORDER BY c.created_at DESC,c.id DESC LIMIT ? OFFSET ?`).bind(...values, pageSize, (page - 1) * pageSize).all<Record<string, unknown>>(),
    c.env.DB.prepare(`SELECT COUNT(*) count ${base}`).bind(...values).first<{ count: number }>(),
    c.env.DB.prepare('SELECT slug,name FROM boards WHERE enabled=1 ORDER BY name').all<{ slug: string; name: string }>(),
  ]);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminCommentsPage(list.results, { page, total: Number(totalRow?.count || 0), pageSize, filter, search, commentsBoard: board, commentsBoards: boards.results, canManageStatus: hasPermission(c.get('adminActor').role, 'content.manage'), canPublish: hasPermission(c.get('adminActor').role, 'content.publish') }))));
});
app.get('/admin/cases', async (c) => {
  const query = new URL(c.req.url).search;
  return c.redirect(`/admin/boards/case${query}`, 301);
});
app.get('/admin/cases/new', async (c) => {
  return c.redirect('/admin/boards/case/new', 301);
});
app.get('/admin/cases/:id', async (c) => {
  return c.redirect(`/admin/boards/case/${encodeURIComponent(c.req.param('id'))}`, 301);
});
app.get('/admin/content', async (c) => {
  const requestedType = c.req.query('type') || '';
  const board = requestedType === 'faq' ? 'faq' : requestedType === 'activity' || c.req.query('board') === 'activity' ? 'activity' : 'notice';
  return c.redirect(`/admin/boards/${board}${new URL(c.req.url).search}`, 301);
});
app.get('/admin/content/:type/new', async (c) => {
  const type = c.req.param('type');
  const board = type === 'faq' ? 'faq' : type === 'activity' || c.req.query('board') === 'activity' ? 'activity' : type === 'case' ? 'case' : 'notice';
  return c.redirect(`/admin/boards/${board}/new`, 301);
});
app.get('/admin/content/:type/:id', async (c) => {
  const type = c.req.param('type');
  const board = type === 'faq' ? 'faq' : type === 'activity' || c.req.query('board') === 'activity' ? 'activity' : type === 'case' ? 'case' : 'notice';
  return c.redirect(`/admin/boards/${board}/${encodeURIComponent(c.req.param('id'))}`, 301);
});
app.get('/admin/posts/:id/preview', async (c) => {
  const denied = await requireAdminPage(c, 'content.read');
  if (denied) return denied;
  const id = Number(c.req.param('id'));
  if (!Number.isSafeInteger(id) || id < 1) return c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
  const post = await c.env.DB.prepare(
    `SELECT id,slug,title,excerpt,body,seo_title,seo_description,image_key,image_alt,
     COALESCE(published_at,scheduled_at,created_at) published_at FROM posts WHERE id=?`,
  ).bind(id).first<Record<string, unknown>>();
  return post ? c.html(withAdminLocale(c.get('adminLocale'), () => postPage(post))) : c.html(withAdminLocale(c.get('adminLocale'), () => adminNotFoundPage()), 404);
});
app.get('/admin/settings/:section?', async (c) => {
  const sectionId = c.req.param('section');
  const denied = await requireAdminPage(c, sectionId === 'language' ? 'dashboard.read' : 'settings.read');
  if (denied) return denied;
  if (sectionId === 'language') {
    const section = adminSettingsSections.find(item => item.id === 'language')!;
    const saved = c.req.query('saved') === '1';
    return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminSettingsPage({ language_saved: saved ? '1' : '' }, section))));
  }
  if (!sectionId) {
    const tab = c.req.query('tab');
    const legacySection = c.req.query('section');
    if (tab === 'privacy' || legacySection === 'privacy') {
      return c.redirect('/admin/users/settings?tab=legal', 301);
    }
    const legacyPage = tab || legacySection;
    if (legacyPage) {
      const destination = adminSettingsSections.find(section => section.id === legacyPage);
      return c.redirect(destination?.href ?? '/admin/settings', 301);
    }
  }
  const section = adminSettingsSections.find(section => section.id === (sectionId || 'general'));
  if (!section || (sectionId && section.id === 'general')) return c.notFound();
  if (section.id === 'media' && !c.get('enabledModuleIds').has('media')) return c.notFound();
  const currentSettings = await settings(c.env.DB, [
    adminLandingSettingKey,
    productMenuSettingKey,
    'phone', 'email', 'kakao_url', 'office_hours', 'map_url', 'privacy_retention',
    'registration_enabled', 'registration_message', 'registration_email_verification_required', 'terms_title', 'terms_version', 'terms_content',
    'privacy_title', 'privacy_version', 'privacy_content',
    ...mediaPolicyKeys,
    ...captchaSettingsKeys,
  ]);
  currentSettings[captchaScopeKey('admin_login')] ??= c.env.ALTCHA_SECRET?.trim() ? '1' : '0';
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminSettingsPage(currentSettings, section, c.get('enabledModuleIds')))));
});
app.get('/admin/media', async (c) => {
  const denied = await requireAdminPage(c, 'media.read');
  if (denied) return denied;
  const page=Math.max(1,Number.parseInt(c.req.query('page')||'1',10)||1),pageSize=30;
  const search=(c.req.query('q')||'').trim().slice(0,100);
  const mediaType=['image','pdf'].includes(c.req.query('type') || '') ? c.req.query('type')! : '';
  const usageFilter=['used','unused'].includes(c.req.query('usage')||'') ? c.req.query('usage')! : '';
  const clauses=['m.status=?'];
  const params:Array<string|number>=['active'];
  if(search){
    clauses.push("(instr(lower(COALESCE(m.original_name,'')),lower(?))>0 OR instr(lower(m.storage_key),lower(?))>0)");
    params.push(search,search);
  }
  if(mediaType==='image') clauses.push("m.mime_type LIKE 'image/%'");
  if(mediaType==='pdf') clauses.push("m.mime_type='application/pdf'");
  if(usageFilter==='used') clauses.push('EXISTS (SELECT 1 FROM media_usages uf WHERE uf.media_id=m.id)');
  if(usageFilter==='unused') clauses.push('NOT EXISTS (SELECT 1 FROM media_usages uf WHERE uf.media_id=m.id)');
  const where=clauses.join(' AND ');
  const [list,count,mediaSettings] = await Promise.all([c.env.DB.prepare(
    `SELECT m.id,m.storage_key,m.original_name,m.mime_type,m.file_size,m.width,m.height,m.sha256,
       m.status,m.uploaded_by,m.created_at,m.deleted_at,
       (SELECT COUNT(*) FROM media_usages u WHERE u.media_id=m.id) usage_count
     FROM media_assets m
     WHERE ${where}
     ORDER BY m.created_at DESC LIMIT ? OFFSET ?`,
  ).bind(...params,pageSize,(page-1)*pageSize).all<MediaAssetRow>(),c.env.DB.prepare(`SELECT COUNT(*) count FROM media_assets m WHERE ${where}`).bind(...params).first<{count:number}>(), settings(c.env.DB, [
    ...mediaPolicyKeys,
  ])]);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminMediaPage(list.results,{page,total:Number(count?.count||0),pageSize,search,mediaType,mediaUsage:usageFilter,mediaPolicy:mediaPolicyFromSettings(mediaSettings),mediaUploadOpen:c.req.query('drawer') === 'upload'}))));
});
app.get('/admin/media/upload', async (c) => {
  const denied = await requireAdminPage(c, 'media.read');
  if (denied) return denied;
  return c.redirect('/admin/media?drawer=upload', 301);
});
app.get('/admin/activity', async (c) => {
  const denied = await requireAdminPage(c, 'audit.read');
  if (denied) return denied;
  const page=Math.max(1,Number.parseInt(c.req.query('page')||'1',10)||1),pageSize=30;
  const [list,count]=await Promise.all([c.env.DB.prepare(
    'SELECT id,actor_id,action,target_type,target_id,details_json,created_at FROM audit_logs ORDER BY created_at DESC LIMIT ? OFFSET ?',
  ).bind(pageSize,(page-1)*pageSize).all<AuditLogRow>(),c.env.DB.prepare('SELECT COUNT(*) count FROM audit_logs').first<{count:number}>()]);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminAuditPage(list.results,{page,total:Number(count?.count||0),pageSize}))));
});
app.get('/admin/modules', async (c) => {
  const denied = await requireAdminPage(c, 'modules.read');
  if (denied) return denied;
  if (!isSuperAdmin(c.get('adminActor').role)) return c.text('최고 관리자만 기능 구성을 변경할 수 있습니다.', 403);
  const tab = c.req.query('order');
  const scope = tab === 'menu' || tab === 'features' ? tab : undefined;
  const stored = await settings(c.env.DB, [productMenuSettingKey, ...Object.values(displayOrderKeys)]);
  const productMenuTypes = parseStoredProductMenuTypes(stored[productMenuSettingKey]);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => adminModulesPage(c.get('enabledModuleIds'), productMenuTypes, scope, stored))));
});
registerUserAdminPages(app);
registerShopOperationsPages(app);
registerShopAdminPages(app);
registerShopAdminCmsPages(app);
registerLmsAdminPages(app);
registerLmsAdminCmsPages(app);
registerOperationsAdminPages(app);
registerUserPublicRoutes(app);
registerShopPublicRoutes(app);
registerLmsPublicRoutes(app);

app.use('/api/admin/*', bodyLimit({ maxSize: 55 * 1024 * 1024 }));
app.get(adminCaptchaChallengePath, async c => {
  const scope = c.req.query('scope');
  if (scope !== 'admin_login' && scope !== 'order') return c.notFound();
  if (scope === 'order' && !c.get('enabledModuleIds').has('shop')) return c.notFound();
  return captchaChallenge(c, await readCaptchaSettings(c.env.DB), scope);
});

async function adminLogin(c: Context<AppEnv>, native: boolean) {
  const captchaSettings = await readCaptchaSettings(c.env.DB);
  const secretConfigured = Boolean(c.env.ALTCHA_SECRET?.trim());
  captchaSettings[captchaScopeKey('admin_login')] ??= secretConfigured ? '1' : '0';
  let returnTo = '/admin';
  const fail = (error: string, message: string, status: 400 | 401 | 403 | 503) => native
    ? c.html(withAdminLocale(c.get('adminLocale'), () => adminLoginPage(true, returnTo, captchaSettings, message)), status)
    : c.json({ error, ...(error.startsWith('captcha_') ? { message } : {}) }, status);
  if (!isSameOrigin(c)) return fail('invalid_origin', '요청 출처를 확인할 수 없습니다.', 403);
  const data = native ? await c.req.parseBody() : await jsonBody(c);
  returnTo = adminReturnTo(data.returnTo);
  if (captchaEnabled(captchaSettings, 'admin_login', secretConfigured)) {
    const captcha = await createAccountCaptcha(c.env, captchaSettings, 'admin_login');
    if (!captcha) return fail('captcha_unavailable', 'ALTCHA 연결을 확인해 주세요.', 503);
    if (!(await verifyAccountCaptcha(c, captcha, data.altcha))) return fail('captcha_failed', '자동 로그인 방지 확인을 완료해 주세요.', 400);
  }
  const badCredentials = () => fail('login_failed', '아이디 또는 비밀번호를 확인해 주세요.', 401);
  if (!(await consumeRateLimit(c.env.DB, await rateLimitKey(c, 'admin-login'), 5, 15 * 60_000))) return badCredentials();
  const account = await c.env.DB.prepare(
    'SELECT username,password_salt,password_hash,role,status,setup_completed FROM admin_accounts WHERE username=?',
  ).bind(String(data.username || '')).first<{ username: string; password_salt: string; password_hash: string; role: AdminRole; status: 'active' | 'disabled'; setup_completed: number }>();
  if (!account) return badCredentials();
  if (account.status !== 'active') return fail('account_disabled', '중지된 관리자 계정입니다.', 403);
  if (!(await verifyPassword(String(data.password || ''), account.password_salt, account.password_hash))) return badCredentials();
  if (!(await issueAdminSession(c, account.username, account.password_hash))) return badCredentials();
  await c.env.DB.prepare('UPDATE admin_accounts SET last_login_at=?,interface_locale=COALESCE(interface_locale,?) WHERE username=?').bind(Date.now(), c.get('adminLocale'), account.username).run();
  const onboardingRequired = account.setup_completed !== 1;
  const redirectTo = onboardingRequired ? adminAuthHref('/admin/onboarding', returnTo) : returnTo;
  return native ? c.redirect(redirectTo, 303) : c.json({ ok: true, onboardingRequired, redirectTo });
}
app.post('/admin/login', bodyLimit({ maxSize: 16 * 1024 }), c => adminLogin(c, true));
app.post('/api/admin/login', bodyLimit({ maxSize: 16 * 1024 }), c => adminLogin(c, false));

app.post('/api/admin/setup', async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'invalid_origin' }, 403);
  const requiresToken = !isLoopbackSetup(c.req.url);
  const expectedToken = adminSetupToken(c.env.ADMIN_SETUP_TOKEN);
  if (requiresToken && !expectedToken) return c.json({error:'setup_unavailable'},403);
  const existing = await c.env.DB.prepare('SELECT username FROM admin_accounts LIMIT 1').first();
  if (existing) return c.json({ error: 'already_configured' }, 409);
  if (!(await consumeRateLimit(c.env.DB, await rateLimitKey(c, 'admin-setup'), 5, 15 * 60_000))) {
    return c.json({ error: 'rate_limited' }, 429);
  }
  const data = await jsonBody(c);
  if(requiresToken && !matchesSetupToken(data.setupToken,expectedToken)) return c.json({error:'invalid_setup_token',message:'관리자 등록 키를 확인해 주세요.'},403);
  const username = text(data.username, 3, 40);
  const displayName = text(data.displayName, 1, 80);
  const password = data.password;
  if (!username || !/^[a-zA-Z0-9._-]+$/.test(username) || !displayName || !isValidNewPassword(password) || password !== data.passwordConfirm) {
    return c.json({ error: 'invalid_input', message: '아이디, 표시 이름과 8자 이상 비밀번호를 확인해 주세요.' }, 400);
  }
  const passwordHash = await hashPassword(password);
  const now = Date.now();
  const inserted = await c.env.DB.prepare(
    `INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,display_name,status,setup_completed,created_at)
     SELECT ?,?,?,?, 'super_admin',?,'active',0,?
     WHERE NOT EXISTS (SELECT 1 FROM admin_accounts)`,
  ).bind(username, passwordHash.salt, passwordHash.hash, now, displayName, now).run();
  if (inserted.meta.changes !== 1) return c.json({ error: 'already_configured' }, 409);
  await issueAdminSession(c, username);
  return c.json({ ok: true, onboardingRequired: true });
});

app.use('/api/admin/*', requireAdmin);
registerCmsUpdates(app);
app.get('/api/admin/media/policy', async (c) => {
  const denied = requireApiPermission(c, 'media.read');
  if (denied) return denied;
  const policy = mediaPolicyFromSettings(await settings(c.env.DB, mediaPolicyKeys));
  return c.json({ ...policy, maxEdge: policy.optimizeMaxEdge, quality: policy.optimizeQuality });
});
app.get('/api/admin/media/library', async (c) => {
  const denied = requireApiPermission(c, 'media.read');
  if (denied) return denied;
  const query = (c.req.query('q') || '').trim().slice(0, 100);
  const sort = c.req.query('sort') || 'newest';
  const kind = c.req.query('kind') || 'all';
  const offset = Math.max(0, Number.parseInt(c.req.query('offset') || '0', 10) || 0);
  const requestedLimit = Number.parseInt(c.req.query('limit') || '11', 10) || 11;
  const limit = Math.min(60, Math.max(1, requestedLimit));
  const orderBy = ({
    newest: 'm.created_at DESC,m.id DESC',
    oldest: 'm.created_at ASC,m.id ASC',
    name_asc: 'lower(COALESCE(m.original_name,m.storage_key)) ASC,m.id ASC',
    name_desc: 'lower(COALESCE(m.original_name,m.storage_key)) DESC,m.id DESC',
    size_desc: 'm.file_size DESC,m.id DESC',
    size_asc: 'm.file_size ASC,m.id ASC',
  } as Record<string, string>)[sort] || 'm.created_at DESC,m.id DESC';
  const typeClause = kind === 'image'
    ? ` AND m.mime_type IN ('image/jpeg','image/png','image/webp','image/gif')`
    : kind === 'attachment'
      ? ` AND m.mime_type IN ('image/jpeg','image/png','image/webp','image/gif','application/pdf')`
      : '';
  const where = `m.status='active'${typeClause}${query ? ' AND (instr(lower(m.original_name),lower(?))>0 OR instr(lower(m.storage_key),lower(?))>0)' : ''}`;
  const bindings = query ? [query, query] : [];
  const result = await c.env.DB.prepare(
    `SELECT m.id,m.storage_key,m.original_name,m.mime_type,m.file_size,m.width,m.height,m.created_at,COUNT(u.media_id) usage_count
     FROM media_assets m LEFT JOIN media_usages u ON u.media_id=m.id
     WHERE ${where}
     GROUP BY m.id ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
  ).bind(...bindings, limit + 1, offset).all<MediaAssetRow & { usage_count: number }>();
  const total = await c.env.DB.prepare(`SELECT COUNT(*) count FROM media_assets m WHERE ${where}`).bind(...bindings).first<{ count: number }>();
  const items = result.results.slice(0, limit);
  return c.json({
    total: Number(total?.count || 0),
    offset,
    limit,
    hasMore: result.results.length > limit,
    sort,
    items: items.map((item) => ({
      id: item.id,
      key: item.storage_key,
      name: item.original_name || item.storage_key.split('/').pop() || item.storage_key,
      mimeType: item.mime_type,
      fileSize: item.file_size,
      width: item.width,
      height: item.height,
      usageCount: Number(item.usage_count || 0),
      url: `/media/${item.storage_key}`,
      thumbUrl: `/media/${item.storage_key}?variant=thumb&asset=${encodeURIComponent(item.id)}`,
    })),
  });
});
app.get('/api/admin/media/:id/details', async (c) => {
  const denied = requireApiPermission(c, 'media.read');
  if (denied) return denied;
  const asset = await c.env.DB.prepare(
    `SELECT m.*,COUNT(u.media_id) usage_count
     FROM media_assets m LEFT JOIN media_usages u ON u.media_id=m.id
     WHERE m.id=? AND m.status='active' GROUP BY m.id`,
  ).bind(c.req.param('id')).first<MediaAssetRow & { usage_count: number }>();
  if (!asset) return c.json({ error: 'not_found' }, 404);
  const usageResult = await c.env.DB.prepare(
    `SELECT u.owner_type,u.owner_id,u.field_name,u.sort_order,u.alt_text,
      p.title post_title,p.board post_board,p.slug post_slug,p.status post_status,p.deleted_at post_deleted_at,b.name board_name,
      pr.name product_name,pr.status product_status,c.title course_title,c.status course_status
     FROM media_usages u
     LEFT JOIN posts p ON u.owner_type='post' AND CAST(p.id AS TEXT)=u.owner_id
     LEFT JOIN boards b ON b.slug=p.board
     LEFT JOIN products pr ON u.owner_type='product' AND pr.id=u.owner_id
     LEFT JOIN courses c ON u.owner_type='course' AND c.id=u.owner_id
     WHERE u.media_id=?
     ORDER BY u.owner_type,u.owner_id,u.field_name,u.sort_order`,
  ).bind(asset.id).all<{
    owner_type: string;
    owner_id: string;
    field_name: string;
    sort_order: number;
    alt_text: string;
    post_title: string | null;
    post_board: string | null;
    post_slug: string | null;
    post_status: string | null;
    post_deleted_at: number | null;
    board_name: string | null;
    product_name: string | null;
    product_status: string | null;
    course_title: string | null;
    course_status: string | null;
  }>();
  const usages = usageResult.results.map((usage) => {
    const isPost = usage.owner_type === 'post';
    const isProduct = usage.owner_type === 'product';
    const isCourse = usage.owner_type === 'course';
    const fieldLabel = isPost
      ? usage.field_name === 'featured' ? '대표 이미지' : usage.field_name === 'body' ? '본문 이미지' : usage.field_name
      : isProduct ? '상품 이미지'
        : isCourse ? '강의 이미지'
          : usage.field_name;
    const title = usage.post_title || usage.product_name || usage.course_title || `${usage.owner_type} #${usage.owner_id}`;
    const context = isPost
      ? `${usage.board_name || usage.post_board || '게시판'} · ${fieldLabel}${usage.post_deleted_at ? ' · 삭제됨' : ''}`
      : `${fieldLabel}${(usage.product_status || usage.course_status) === 'archived' ? ' · 보관됨' : ''}`;
    const href = isPost && usage.post_board
      ? `/admin/boards/${encodeURIComponent(usage.post_board)}/${encodeURIComponent(usage.owner_id)}`
      : isProduct ? `/admin/shop/products/${encodeURIComponent(usage.owner_id)}`
        : isCourse ? `/admin/lms/courses/${encodeURIComponent(usage.owner_id)}`
          : null;
    return { ownerType: usage.owner_type, ownerId: usage.owner_id, fieldName: usage.field_name, fieldLabel, title, context, href };
  });
  return c.json({
    asset: {
      id: asset.id,
      key: asset.storage_key,
      name: asset.original_name || asset.storage_key.split('/').pop() || asset.storage_key,
      mimeType: asset.mime_type,
      fileSize: asset.file_size,
      width: asset.width,
      height: asset.height,
      createdAt: asset.created_at,
      uploadedBy: asset.uploaded_by,
      sha256: asset.sha256,
      usageCount: Number(asset.usage_count || 0),
      url: `/media/${asset.storage_key}`,
    },
    usages,
  });
});
app.get('/api/admin/modules', async (c) => {
  return c.json({ modules: [...(await readEnabledModuleIds(c.env.DB))] });
});
app.post('/api/admin/onboarding', async (c) => {
  const actor = c.get('adminActor');
  const data = await jsonBody(c);
  const displayName = text(data.displayName, 1, 80);
  const modules = Array.isArray(data.modules) ? data.modules.filter((value): value is string => typeof value === 'string') : [];
  if (!isSuperAdmin(actor.role) && modules.length) return c.json({ error:'permission_denied' },403);
  const selected = isSuperAdmin(actor.role)
    ? [...new Set(['dashboard','modules','settings',...normalizeModuleIds(modules)])]
    : [...await readEnabledModuleIds(c.env.DB)];
  if (!displayName || validateModuleConfiguration(selected).length) {
    return c.json({ error: 'invalid_input', message: '관리자 이름과 기능 구성을 확인해 주세요.' }, 400);
  }
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE admin_accounts SET display_name=?,setup_completed=1,updated_at=? WHERE username=?').bind(displayName, Date.now(), actor.username),
    ...(isSuperAdmin(actor.role) ? [c.env.DB.prepare("INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules',?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at").bind(JSON.stringify(selected), Date.now())] : []),
    auditFor(c, 'admin.onboarding.complete', 'admin', actor.username, { modules: selected }),
  ]);
  return c.json({ ok: true, redirectTo: adminReturnTo(data.returnTo) });
});
app.post('/api/admin/boards', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const data = await jsonBody(c);
  const input = boardSettingsInput(data);
  if (!input) return c.json({ error: 'invalid_input', message: '게시판 설정을 확인해 주세요.' }, 400);
  if (input.paid_access_enabled) return c.json({ error: 'access_product_required', message: '게시판을 만든 뒤 상품을 연결해 유료 접근을 설정해 주세요.' }, 400);
  const existing = await getBoard(c.env.DB, input.slug, true);
  if (existing) return c.json({ error: 'duplicate_slug', message: '이미 사용 중인 게시판 ID입니다.' }, 409);
  const now = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO boards(
      slug,name,board_type,description,enabled,admin_menu_posts_enabled,categories_enabled,comments_enabled,attachments_enabled,
      private_enabled,member_only,paid_access_enabled,search_enabled,write_access,comment_access,approval_policy,
      posts_per_page,default_sort,date_format,editor_type,max_attachment_bytes,captcha_enabled,
      seo_title,seo_description,created_at,updated_at
    ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).bind(
    input.slug,input.name,input.board_type,input.description,input.enabled,input.admin_menu_posts_enabled,input.categories_enabled,
    input.comments_enabled,input.attachments_enabled,input.private_enabled,input.member_only,input.paid_access_enabled,
    input.search_enabled,input.write_access,input.comment_access,input.approval_policy,
    input.posts_per_page,input.default_sort,input.date_format,input.editor_type,input.max_attachment_bytes,
    input.captcha_enabled,input.seo_title,input.seo_description,now,now,
  ).run();
  await auditFor(c, 'board.create', 'board', input.slug, { boardType: input.board_type }).run();
  return c.json({ ok: true, slug: input.slug }, 201);
});
app.patch('/api/admin/boards/:slug/status', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const slug = c.req.param('slug');
  const status = String((await jsonBody(c)).status);
  if (!['0', '1'].includes(status)) return c.json({ error: 'invalid_status' }, 400);
  const result = await c.env.DB.prepare('UPDATE boards SET enabled=?,updated_at=? WHERE slug=?').bind(Number(status), Date.now(), slug).run();
  if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
  await auditFor(c, 'board.status', 'board', slug, { enabled: status === '1' }).run();
  return c.json({ ok: true });
});
app.patch('/api/admin/boards/:slug', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const current = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!current) return c.json({ error: 'not_found' }, 404);
  const input = boardSettingsInput(await jsonBody(c), current);
  if (!input || input.slug !== current.slug) return c.json({ error: 'invalid_input', message: '게시판 설정을 확인해 주세요.' }, 400);
  if (input.paid_access_enabled !== current.paid_access_enabled) {
    const commerceDenied = requireApiPermission(c, 'shop.manage');
    if (commerceDenied) return commerceDenied;
  }
  if (input.paid_access_enabled && !current.paid_access_enabled) {
    const mapping = await c.env.DB.prepare('SELECT 1 FROM board_product_access WHERE board_slug=? AND enabled=1 LIMIT 1').bind(current.slug).first();
    if (!mapping) return c.json({ error: 'access_product_required', message: '유료 접근을 켜려면 먼저 상품·유료 접근 탭에서 상품을 연결해 주세요.' }, 400);
  }
  const now = Date.now();
  const statements = [c.env.DB.prepare(
    `UPDATE boards SET name=?,board_type=?,description=?,enabled=?,categories_enabled=?,comments_enabled=?,
      admin_menu_posts_enabled=?,
      attachments_enabled=?,private_enabled=?,member_only=?,paid_access_enabled=?,search_enabled=?,write_access=?,comment_access=?,
      approval_policy=?,posts_per_page=?,default_sort=?,date_format=?,editor_type=?,max_attachment_bytes=?,
      captcha_enabled=?,seo_title=?,seo_description=?,updated_at=? WHERE slug=?`,
  ).bind(
    input.name,input.board_type,input.description,input.enabled,input.categories_enabled,input.comments_enabled,
    input.admin_menu_posts_enabled,input.attachments_enabled,input.private_enabled,input.member_only,input.paid_access_enabled,input.search_enabled,input.write_access,
    input.comment_access,input.approval_policy,input.posts_per_page,input.default_sort,input.date_format,
    input.editor_type,input.max_attachment_bytes,input.captcha_enabled,input.seo_title,input.seo_description,
    now,current.slug,
  )];
  if (!input.paid_access_enabled && current.paid_access_enabled) {
    statements.push(c.env.DB.prepare('UPDATE board_product_access SET enabled=0,updated_at=? WHERE board_slug=? AND enabled=1').bind(now, current.slug));
  }
  statements.push(auditFor(c, 'board.update', 'board', current.slug, { fields: Object.keys(input) }));
  await c.env.DB.batch(statements);
  return c.json({ ok: true });
});
app.get('/api/admin/boards/:slug/fields', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.json({ error: 'not_found' }, 404);
  return c.json({ fields: await listBoardFields(c.env.DB, board.slug, true) });
});
app.post('/api/admin/boards/:slug/fields', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.json({ error: 'not_found' }, 404);
  const input = fieldSettingsInput(await jsonBody(c));
  if (!input) return c.json({ error: 'invalid_field', message: '필드 설정을 확인해 주세요.' }, 400);
  const now = Date.now();
  const id = newBoardFieldId();
  try {
    await c.env.DB.prepare(
      `INSERT INTO board_fields(id,board_slug,field_key,field_label,field_type,required,options_json,description,placeholder,enabled,show_public,sort_order,created_at,updated_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).bind(id, board.slug, input.field_key, input.field_label, input.field_type, input.required, input.options_json, input.description, input.placeholder, input.enabled, input.show_public, input.sort_order, now, now).run();
  } catch (error) {
    if (isUniqueConstraint(error)) return c.json({ error: 'duplicate_field_key', message: '이미 사용 중인 필드 키입니다.' }, 409);
    throw error;
  }
  await auditFor(c, 'board.field.create', 'board_field', id, { board: board.slug, key: input.field_key }).run();
  return c.json({ ok: true, id }, 201);
});
app.patch('/api/admin/boards/:slug/fields/:id', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.json({ error: 'not_found' }, 404);
  const current = await c.env.DB.prepare('SELECT * FROM board_fields WHERE id=? AND board_slug=?').bind(c.req.param('id'), board.slug).first<BoardField>();
  if (!current) return c.json({ error: 'not_found' }, 404);
  const input = fieldSettingsInput(await jsonBody(c), current);
  if (!input) return c.json({ error: 'invalid_field', message: '필드 설정을 확인해 주세요.' }, 400);
  const valueCount = await c.env.DB.prepare("SELECT COUNT(*) count FROM post_field_values WHERE field_id=? AND value_text<>''").bind(current.id).first<{ count: number }>();
  if (Number(valueCount?.count || 0) > 0 && (input.field_key !== current.field_key || input.field_type !== current.field_type)) {
    return c.json({ error: 'field_locked', message: '이미 저장된 값이 있는 필드는 키와 입력 유형을 변경할 수 없습니다.' }, 409);
  }
  try {
    await c.env.DB.prepare(
      `UPDATE board_fields SET field_key=?,field_label=?,field_type=?,required=?,options_json=?,description=?,placeholder=?,enabled=?,show_public=?,sort_order=?,updated_at=? WHERE id=? AND board_slug=?`,
    ).bind(input.field_key, input.field_label, input.field_type, input.required, input.options_json, input.description, input.placeholder, input.enabled, input.show_public, input.sort_order, Date.now(), current.id, board.slug).run();
  } catch (error) {
    if (isUniqueConstraint(error)) return c.json({ error: 'duplicate_field_key', message: '이미 사용 중인 필드 키입니다.' }, 409);
    throw error;
  }
  await auditFor(c, 'board.field.update', 'board_field', current.id, { board: board.slug, key: input.field_key }).run();
  return c.json({ ok: true });
});
app.delete('/api/admin/boards/:slug/fields/:id', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.json({ error: 'not_found' }, 404);
  const result = await c.env.DB.prepare('UPDATE board_fields SET enabled=0,updated_at=? WHERE id=? AND board_slug=?').bind(Date.now(), c.req.param('id'), board.slug).run();
  if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
  await auditFor(c, 'board.field.disable', 'board_field', c.req.param('id'), { board: board.slug }).run();
  return c.json({ ok: true });
});
app.post('/api/admin/boards/:slug/fields/reorder', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.json({ error: 'not_found' }, 404);
  const data = await jsonBody(c);
  const ids = Array.isArray(data.ids) ? data.ids.map((value) => String(value)) : [];
  const fields = await listBoardFields(c.env.DB, board.slug, true);
  const allowed = new Set(fields.map((field) => field.id));
  if (!ids.length || ids.length !== new Set(ids).size || ids.some((id) => !allowed.has(id))) return c.json({ error: 'invalid_order' }, 400);
  await c.env.DB.batch(ids.map((id, index) => c.env.DB.prepare('UPDATE board_fields SET sort_order=?,updated_at=? WHERE id=? AND board_slug=?').bind(index, Date.now(), id, board.slug)));
  await auditFor(c, 'board.field.reorder', 'board', board.slug, { ids }).run();
  return c.json({ ok: true });
});
app.post('/api/admin/boards/:slug/posts/reorder', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const db = c.env.DB;
  const board = await getBoard(db, c.req.param('slug'), true);
  if (!board || board.slug === 'activity') return c.json({ error: 'not_found' }, 404);
  const { ids, previousIds } = await jsonBody(c);
  const validIds = (value: unknown): value is number[] => Array.isArray(value)
    && value.every(id => Number.isSafeInteger(id) && id > 0) && new Set(value).size === value.length;
  if (!validIds(ids) || !validIds(previousIds) || ids.length !== previousIds.length || ids.length < 2) {
    return c.json({ error: 'invalid_order', message: '게시물 순서를 다시 확인해 주세요.' }, 400);
  }
  const previous = new Set(previousIds);
  if (!ids.every(id => previous.has(id))) return c.json({ error: 'invalid_order', message: '게시물 순서를 다시 확인해 주세요.' }, 400);
  const orderedPosts = `SELECT id FROM posts WHERE board=? AND deleted_at IS NULL ORDER BY ${boardPostOrder(board)}`;
  const target = JSON.stringify(ids);
  const original = JSON.stringify(previousIds);
  const snapshot = `SELECT json_group_array(id) AS ids FROM (${orderedPosts})`;
  const [updated] = await db.batch([
    db.prepare(`WITH snapshot AS MATERIALIZED (${snapshot})
      UPDATE posts SET display_order=position.key FROM json_each(?) AS position
      WHERE posts.id=position.value AND posts.board=? AND posts.deleted_at IS NULL
        AND (SELECT ids FROM snapshot)=?
        AND EXISTS (SELECT 1 FROM boards WHERE slug=? AND default_sort=?)`)
      .bind(board.slug, target, board.slug, original, board.slug, board.default_sort),
    db.prepare("UPDATE boards SET default_sort='display_asc',updated_at=? WHERE slug=? AND changes()=?")
      .bind(Date.now(), board.slug, ids.length),
  ]);
  if (updated.meta.changes !== ids.length) {
    const latestBoard = await getBoard(db, board.slug, true);
    if (!latestBoard) return c.json({ error: 'not_found' }, 404);
    const latest = await db.prepare(`SELECT json_group_array(id) AS ids FROM (
      SELECT id FROM posts WHERE board=? AND deleted_at IS NULL ORDER BY ${boardPostOrder(latestBoard)}
    )`).bind(board.slug).first<{ ids: string }>();
    if (latest?.ids === target) return c.json({ ok: true });
    return c.json({ error: 'order_conflict', message: '게시물이나 순서가 다른 곳에서 변경됐습니다. 화면을 새로고침한 뒤 다시 편집해 주세요.' }, 409);
  }
  await auditFor(c, 'board.post.reorder', 'board', board.slug, { count: ids.length }).run();
  return c.json({ ok: true });
});
app.post('/api/admin/boards/:slug/posts/:id/move', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board || board.slug === 'activity') return c.json({ error: 'not_found' }, 404);
  const id = Number(c.req.param('id'));
  const data = await jsonBody(c);
  if (!Number.isSafeInteger(id) || id < 1 || !(['up', 'down'].includes(String(data.direction)) || (Number.isSafeInteger(data.position) && Number(data.position) > 0) || (Number.isSafeInteger(data.targetId) && Number(data.targetId) > 0 && ['before', 'after'].includes(String(data.placement))))) return c.json({ error: 'invalid_input' }, 400);
  const result = await c.env.DB.prepare(`SELECT id FROM posts WHERE board=? AND deleted_at IS NULL ORDER BY ${boardPostOrder(board)}`).bind(board.slug).all<{id:number}>();
  const ids = result.results.map(row => row.id);
  const at = ids.indexOf(id);
  if (at < 0) return c.json({ error: 'not_found' }, 404);
  let other: number;
  if (data.direction === 'up' || data.direction === 'down') {
    other = at + (data.direction === 'up' ? -1 : 1);
    if (other < 0 || other >= ids.length) return c.json({ ok: true });
  } else if (Number.isSafeInteger(data.position)) {
    other = Number(data.position) - 1;
    if (other < 0 || other >= ids.length) return c.json({ error: 'invalid_position' }, 400);
  } else {
    const target = ids.indexOf(Number(data.targetId));
    if (target < 0) return c.json({ error: 'invalid_target' }, 400);
    if (target === at) return c.json({ ok: true });
    other = target + (data.placement === 'after' ? 1 : 0) - (at < target ? 1 : 0);
  }
  if (other === at) return c.json({ ok: true });
  ids.splice(at, 1);
  ids.splice(other, 0, id);
  const now = Date.now();
  await c.env.DB.batch([...ids.map((postId, index) => c.env.DB.prepare('UPDATE posts SET display_order=? WHERE id=? AND board=? AND deleted_at IS NULL').bind(index, postId, board.slug)), c.env.DB.prepare("UPDATE boards SET default_sort='display_asc',updated_at=? WHERE slug=?").bind(now, board.slug), auditFor(c, 'board.post.reorder', 'board', board.slug, { id, direction: data.direction, position: data.position, targetId: data.targetId, placement: data.placement })]);
  return c.json({ ok: true });
});
app.get('/api/admin/boards/:slug/posts', async (c) => {
  const denied = requireApiPermission(c, 'content.read');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.json({ error: 'not_found' }, 404);
  const page = Math.max(1, Number.parseInt(c.req.query('page') || '1', 10) || 1);
  const pageSize = Math.max(1, Math.min(100, Number.parseInt(c.req.query('pageSize') || String(board.posts_per_page), 10) || board.posts_per_page));
  const search = (c.req.query('q') || '').trim().slice(0, 100);
  const clauses = ['board=?', 'deleted_at IS NULL'];
  const values: Array<string | number> = [board.slug];
  if (search) { clauses.push('(instr(title,?)>0 OR instr(body,?)>0 OR instr(excerpt,?)>0)'); values.push(search, search, search); }
  const where = ` WHERE ${clauses.join(' AND ')}`;
  const listSql = board.slug === 'activity'
    ? `${activityMetaQueryCte}
       SELECT posts.id,posts.slug,posts.type,posts.status,posts.board,posts.title,posts.excerpt,posts.category,posts.display_order,
         COALESCE(activity_meta.category, '') activity_category,
         NULLIF(COALESCE(activity_meta.event_date, ''), '') event_date,
         posts.approval_status,posts.created_at,posts.updated_at
       FROM posts posts LEFT JOIN activity_meta ON activity_meta.post_id=posts.id${where}
       ORDER BY ${boardPostOrder(board, 'posts', 'activity_meta')} LIMIT ? OFFSET ?`
    : `SELECT id,slug,type,status,board,title,excerpt,category,display_order,
         COALESCE(${activityFieldValueSql('activity_category')}, '') activity_category,
         NULLIF(COALESCE(${activityFieldValueSql('event_date')}, ''), '') event_date,
         approval_status,created_at,updated_at FROM posts${where}
       ORDER BY ${boardPostOrder(board)} LIMIT ? OFFSET ?`;
  const [list, total] = await Promise.all([
    c.env.DB.prepare(listSql).bind(...values, pageSize, (page - 1) * pageSize).all<Record<string, unknown>>(),
    c.env.DB.prepare(`SELECT COUNT(*) count FROM posts${where}`).bind(...values).first<{ count: number }>(),
  ]);
  return c.json({ items: list.results, page, pageSize, total: Number(total?.count || 0) });
});
type MediaAttachmentSource = {
  id: string;
  storage_key: string;
  original_name: string;
  mime_type: string;
  file_size: number;
  sha256: string | null;
};

async function copyMediaAssetToPost(
  db: D1Database,
  storage: R2Bucket,
  postId: number,
  asset: MediaAttachmentSource,
  username: string,
  limit: number,
) {
  const source = await storage.get(asset.storage_key);
  if (!source) throw new ApiError(404, 'not_found', '미디어 파일을 불러오지 못했습니다.');
  const bytes = new Uint8Array(await source.arrayBuffer());
  if (!bytes.length || bytes.length > limit) throw new ApiError(400, 'invalid_file', '게시판의 첨부파일 용량 제한을 초과하는 파일입니다.');
  const id = randomHex(16);
  const extension = asset.mime_type === 'image/jpeg'
    ? 'jpg'
    : asset.mime_type === 'image/png'
      ? 'png'
      : asset.mime_type === 'image/gif'
        ? 'gif'
        : asset.mime_type === 'application/pdf'
          ? 'pdf'
          : 'webp';
  const key = `site/attachments/${id}.${extension}`;
  const originalName = String(asset.original_name || asset.storage_key.split('/').pop() || 'attachment').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180) || `attachment.${extension}`;
  const sha256 = asset.sha256 || await digestHex(bytes);
  const existing = await db.prepare('SELECT id FROM post_attachments WHERE post_id=? AND sha256=? AND deleted_at IS NULL').bind(postId, sha256).first();
  if (existing) throw new ApiError(409, 'attachment_exists', '이미 첨부된 파일입니다.');
  await storage.put(key, bytes, { httpMetadata: { contentType: asset.mime_type } });
  try {
    await db.prepare('INSERT INTO post_attachments(id,post_id,storage_key,original_name,mime_type,file_size,sha256,uploaded_by,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(id, postId, key, originalName, asset.mime_type, bytes.length, sha256, username, Date.now()).run();
  } catch (error) {
    await storage.delete(key);
    throw error;
  }
  return { id, key, url: '/media/attachments/' + id, originalName, mimeType: asset.mime_type, fileSize: bytes.length };
}

app.post('/api/admin/boards/:slug/posts/:id/copy', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  const sourceId = Number(c.req.param('id'));
  if (!board || !Number.isSafeInteger(sourceId) || sourceId < 1) return c.json({ error: 'not_found' }, 404);
  const original = await c.env.DB.prepare('SELECT * FROM posts WHERE id=? AND board=? AND deleted_at IS NULL').bind(sourceId, board.slug).first<Record<string, any>>();
  if (!original) return c.json({ error: 'not_found' }, 404);
  const files = await c.env.DB.prepare('SELECT id,storage_key,original_name,mime_type,file_size,sha256 FROM post_attachments WHERE post_id=? AND deleted_at IS NULL ORDER BY created_at,id').bind(sourceId).all<{id:string;storage_key:string;original_name:string;mime_type:string;file_size:number;sha256:string}>();
  const slug = 'copy-' + randomHex(16);
  const now = Date.now();
  const copied: Array<{id:string;key:string;source:typeof files.results[number]}> = [];
  let body = String(original.body);
  try {
    for (const file of files.results) {
      const object = await c.env.STORAGE.get(file.storage_key);
      if (!object) throw new Error('첨부파일 원본을 찾을 수 없습니다.');
      const bytes = new Uint8Array(await object.arrayBuffer());
      if (bytes.length !== file.file_size) throw new Error('첨부파일 크기가 일치하지 않습니다.');
      const id = randomHex(16);
      const suffix = /\.[a-z0-9]{1,8}$/i.exec(file.storage_key)?.[0] || '';
      const key = `site/attachments/${id}${suffix}`;
      await c.env.STORAGE.put(key, bytes, { httpMetadata: { contentType: file.mime_type } });
      copied.push({id,key,source:file});
      body = body.replaceAll('/media/attachments/' + file.id, '/media/attachments/' + id);
    }
    const statements = [
      c.env.DB.prepare(`INSERT INTO posts(slug,title,body,published,created_at,updated_at,type,status,board,display_order,excerpt,published_at,scheduled_at,seo_title,seo_description,image_key,image_alt,visibility,category,approval_status) VALUES(?,?,?,0,?,?,?,'draft',?,?,?,NULL,NULL,?,?,?,?,?,?,'approved')`).bind(slug,(String(original.title)+' (복사)').slice(0,200),body,now,now,original.type,board.slug,original.display_order,original.excerpt,original.seo_title,original.seo_description,copied.find(file => file.source.storage_key === original.image_key)?.key ?? original.image_key,original.image_alt,original.visibility,original.category),
      c.env.DB.prepare('INSERT INTO post_field_values(post_id,field_id,value_text,updated_at) SELECT (SELECT id FROM posts WHERE slug=?),field_id,value_text,? FROM post_field_values WHERE post_id=?').bind(slug,now,sourceId),
      c.env.DB.prepare('INSERT INTO post_terms(post_id,term_id) SELECT (SELECT id FROM posts WHERE slug=?),term_id FROM post_terms WHERE post_id=?').bind(slug,sourceId),
      ...copied.map(file => c.env.DB.prepare('INSERT INTO post_attachments(id,post_id,storage_key,original_name,mime_type,file_size,sha256,uploaded_by,created_at) VALUES(?,(SELECT id FROM posts WHERE slug=?),?,?,?,?,?,?,?)').bind(file.id,slug,file.key,file.source.original_name,file.source.mime_type,file.source.file_size,file.source.sha256,c.get('adminActor').username,now)),
    ];
    await c.env.DB.batch(statements);
  } catch (error) {
    await Promise.allSettled(copied.map(file => c.env.STORAGE.delete(file.key)));
    throw error;
  }
  const created = await c.env.DB.prepare('SELECT id,slug,type,status,board,display_order,title,excerpt,body,published_at,scheduled_at,seo_title,seo_description,image_key,image_alt,visibility,category,approval_status FROM posts WHERE slug=?').bind(slug).first<PostSnapshot>();
  if (!created) return c.json({ error: 'create_failed' }, 500);
  await c.env.DB.batch([revisionStatement(c.env.DB, created, c.get('adminActor').username), auditFor(c, 'content.copy', 'post', String(created.id), { board: board.slug, sourceId })]);
  await snapshotPostFieldValues(c.env.DB, created.id);
  return c.json({ ok: true, id: created.id }, 201);
});
app.post('/api/admin/boards/:slug/posts', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.json({ error: 'not_found' }, 404);
  const data = await jsonBody(c);
  const input = readPostInput({ ...data, board: board.slug });
  if (!input) return c.json({ error: 'invalid_input', message: '게시물 입력값과 예약 시간을 확인해 주세요.' }, 400);
  const customFields = await validatePostFieldValues(c.env.DB, board.slug, activityCustomFieldPayload(data));
  if (!customFields.ok) return c.json({ error: 'invalid_custom_fields', message: customFields.message }, 400);
  const attachmentMediaIds = Array.isArray(data.attachment_media_ids)
    ? [...new Set(data.attachment_media_ids.map((value) => String(value)).filter((value) => /^[a-f0-9]{16,64}$/i.test(value)))].slice(0, 30)
    : [];
  const attachmentAssets = attachmentMediaIds.length && board.attachments_enabled && board.max_attachment_bytes > 0
    ? (await c.env.DB.prepare(
      `SELECT id,storage_key,original_name,mime_type,file_size,sha256 FROM media_assets
       WHERE status='active' AND id IN (${attachmentMediaIds.map(() => '?').join(',')})`,
    ).bind(...attachmentMediaIds).all<{ id: string; storage_key: string; original_name: string; mime_type: string; file_size: number; sha256: string | null }>()).results
    : [];
  if (attachmentMediaIds.length && attachmentAssets.length !== attachmentMediaIds.length) {
    return c.json({ error: 'invalid_file_type', message: '첨부하려는 미디어 파일을 찾지 못했습니다.' }, 400);
  }
  const attachmentLimit = Math.min(board.max_attachment_bytes, 50 * 1024 * 1024);
  const allowedAttachmentTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']);
  if (attachmentAssets.some((asset) => !allowedAttachmentTypes.has(asset.mime_type))) {
    return c.json({ error: 'invalid_file_type', message: '첨부할 수 없는 미디어 형식이 포함되어 있습니다.' }, 400);
  }
  if (attachmentAssets.some((asset) => asset.file_size > attachmentLimit)) {
    return c.json({ error: 'invalid_file', message: '게시판의 첨부파일 용량 제한을 초과하는 파일이 포함되어 있습니다.' }, 400);
  }
  if (['published', 'scheduled'].includes(input.status)) {
    const publishDenied = requireApiPermission(c, 'content.publish');
    if (publishDenied) return publishDenied;
  }
  const now = Date.now();
  const result = await saveWithUniquePostSlug(c.env.DB, input, 0, () => c.env.DB.prepare(
    `INSERT INTO posts(slug,title,body,published,created_at,updated_at,type,status,board,display_order,
      excerpt,published_at,scheduled_at,seo_title,seo_description,
      image_key,image_alt,visibility,category,approval_status)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).bind(input.slug,input.title,input.body,input.status === 'published' ? 1 : 0,now,now,input.type,input.status,
    board.slug,board.slug === 'activity' ? 0 : input.display_order,input.excerpt,
    input.publishedAt,input.scheduled_at,input.seo_title,input.seo_description,input.image_key,input.image_alt,
    input.visibility,input.category,'approved').run());
  const id = Number(result.meta.last_row_id);
  const created = await c.env.DB.prepare(
    `SELECT id,slug,type,status,board,display_order,title,excerpt,body,
      published_at,scheduled_at,seo_title,seo_description,image_key,image_alt,visibility,category,approval_status
     FROM posts WHERE id=?`,
  ).bind(id).first<PostSnapshot>();
  if (!created) return c.json({ error: 'create_failed' }, 500);
  await savePostFieldValues(c.env.DB, id, board.slug, customFields.values);
  await c.env.DB.batch([revisionStatement(c.env.DB, created, c.get('adminActor').username), auditFor(c, 'content.create', 'post', String(id), { board: board.slug, status: input.status })]);
  for (const asset of attachmentAssets) {
    const attached = await copyMediaAssetToPost(c.env.DB, c.env.STORAGE, id, asset, c.get('adminActor').username, attachmentLimit);
    await auditFor(c, 'post.attachment.reuse', 'post', String(id), { attachmentId: attached.id, mediaId: asset.id, mimeType: attached.mimeType, fileSize: attached.fileSize }).run();
  }
  await snapshotPostFieldValues(c.env.DB, id);
  await Promise.all([
    syncPostTerms(c.env.DB, id, input.categories, input.tags),
    syncMediaUsage(c.env.DB, input.image_key, 'post', String(id), 'featured', input.image_alt),
    syncMediaUsageList(c.env.DB, mediaStorageKeysFromHtml(input.body || ''), 'post', String(id), 'body'),
  ]);
  return c.json({ ok: true, id, slug: input.slug }, 201);
});
app.patch('/api/admin/boards/:slug/posts/:id', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  const id = Number(c.req.param('id'));
  if (!board || !Number.isSafeInteger(id) || id < 1) return c.json({ error: 'not_found' }, 404);
  const current = await c.env.DB.prepare(
    `SELECT id,slug,type,status,board,display_order,title,excerpt,body,
      published_at,scheduled_at,seo_title,seo_description,image_key,image_alt,visibility,category,approval_status
     FROM posts WHERE id=? AND board=? AND deleted_at IS NULL`,
  ).bind(id, board.slug).first<PostSnapshot>();
  if (!current) return c.json({ error: 'not_found' }, 404);
  const data = await jsonBody(c);
  const input = readPostInput({ ...data, board: board.slug }, current);
  if (!input) return c.json({ error: 'invalid_input', message: '게시물 입력값과 예약 시간을 확인해 주세요.' }, 400);
  const customFields = await validatePostFieldValues(c.env.DB, board.slug, activityCustomFieldPayload(data));
  if (!customFields.ok) return c.json({ error: 'invalid_custom_fields', message: customFields.message }, 400);
  if (!canTransitionPostStatus(current.status, input.status)) return c.json({ error: 'invalid_transition' }, 409);
  if (['published', 'scheduled'].includes(input.status)) {
    const publishDenied = requireApiPermission(c, 'content.publish');
    if (publishDenied) return publishDenied;
  }
  const now = Date.now();
  const result = await saveWithUniquePostSlug(c.env.DB, input, id, () => c.env.DB.prepare(
    `UPDATE posts SET slug=?,type=?,status=?,title=?,excerpt=?,body=?,published=?,display_order=?,published_at=?,scheduled_at=?,
      seo_title=?,seo_description=?,image_key=?,image_alt=?,
      visibility=?,category=?,approval_status='approved',approved_at=?,approved_by=?,updated_at=?
      WHERE id=? AND board=?`,
  ).bind(input.slug,input.type,input.status,input.title,input.excerpt,input.body,input.status === 'published' ? 1 : 0,
    board.slug === 'activity' ? 0 : input.display_order,input.publishedAt,input.scheduled_at,
    input.seo_title,input.seo_description,input.image_key,input.image_alt,input.visibility,input.category,
    input.status === 'published' ? now : null,c.get('adminActor').username,now,id,board.slug).run());
  if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
  const updated: PostSnapshot = { ...current, ...input, id, board: board.slug, display_order: board.slug === 'activity' ? 0 : input.display_order, published_at: input.publishedAt, approval_status: 'approved' };
  await savePostFieldValues(c.env.DB, id, board.slug, customFields.values);
  await c.env.DB.batch([revisionStatement(c.env.DB, updated, c.get('adminActor').username), auditFor(c, 'content.update', 'post', String(id), { board: board.slug, status: input.status })]);
  await snapshotPostFieldValues(c.env.DB, id);
  await Promise.all([
    syncPostTerms(c.env.DB, id, input.categories, input.tags),
    syncMediaUsage(c.env.DB, input.image_key, 'post', String(id), 'featured', input.image_alt),
    syncMediaUsageList(c.env.DB, mediaStorageKeysFromHtml(input.body || ''), 'post', String(id), 'body'),
  ]);
  return c.json({ ok: true, slug: input.slug });
});
app.delete('/api/admin/boards/:slug/posts/:id', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const id = Number(c.req.param('id'));
  if (!Number.isSafeInteger(id) || id < 1) return c.json({ error: 'invalid_id' }, 400);
  const result = await c.env.DB.prepare("UPDATE posts SET deleted_at=?,status='archived',published=0,updated_at=? WHERE id=? AND board=? AND deleted_at IS NULL")
    .bind(Date.now(), Date.now(), id, c.req.param('slug')).run();
  if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
  await c.env.DB.batch([c.env.DB.prepare('DELETE FROM media_usages WHERE owner_type=? AND owner_id=?').bind('post', String(id)), auditFor(c, 'content.delete', 'post', String(id), { board: c.req.param('slug') })]);
  return c.json({ ok: true });
});
app.post('/api/admin/boards/:slug/posts/bulk', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  if (!board) return c.json({ error: 'not_found' }, 404);
  const data = await jsonBody(c);
  const ids = Array.isArray(data.ids) ? data.ids.map((value) => Number(value)).filter((value) => Number.isSafeInteger(value) && value > 0) : [];
  const action = String(data.action || '');
  if (!ids.length || !['published', 'draft', 'archived', 'delete'].includes(action)) return c.json({ error: 'invalid_input' }, 400);
  if (action === 'published') {
    const publishDenied = requireApiPermission(c, 'content.publish');
    if (publishDenied) return publishDenied;
  }
  const now = Date.now();
  const status = action === 'published' ? 'published' : action === 'draft' ? 'draft' : 'archived';
  const statements = ids.map((id) => c.env.DB.prepare(
    `UPDATE posts SET status=?,published=?,published_at=?,deleted_at=?,updated_at=?
     WHERE id=? AND board=? AND deleted_at IS NULL`,
  ).bind(status, action === 'published' ? 1 : 0, action === 'published' ? now : null, action === 'delete' ? now : null, now, id, board.slug));
  statements.push(...ids.map((id) => auditFor(c, `board.post.bulk.${action}`, 'post', String(id), { board: board.slug })));
  const results = await c.env.DB.batch(statements);
  const updated = results.slice(0, ids.length).reduce((sum, result) => sum + Number(result.meta.changes || 0), 0);
  return c.json({ ok: true, updated, deleted: action === 'delete' ? updated : 0 });
});
app.post('/api/admin/comments/bulk', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const data = await jsonBody(c);
  const ids = Array.isArray(data.ids) ? data.ids.map((value) => String(value)).filter((value) => /^[a-f0-9]{16,64}$/i.test(value)) : [];
  const action = String(data.action || '');
  if (!ids.length || !['approved', 'rejected', 'spam', 'delete'].includes(action)) return c.json({ error: 'invalid_input' }, 400);
  if (action === 'approved') {
    const publishDenied = requireApiPermission(c, 'content.publish');
    if (publishDenied) return publishDenied;
  }
  const statements = action === 'delete'
    ? ids.map((id) => c.env.DB.prepare('DELETE FROM post_comments WHERE id=?').bind(id))
    : ids.map((id) => c.env.DB.prepare('UPDATE post_comments SET status=?,updated_at=? WHERE id=?').bind(action, Date.now(), id));
  statements.push(...ids.map((id) => auditFor(c, `comment.bulk.${action}`, 'comment', id)));
  const results = await c.env.DB.batch(statements);
  const updated = results.slice(0, ids.length).reduce((sum, result) => sum + Number(result.meta.changes || 0), 0);
  return c.json({ ok: true, updated, deleted: action === 'delete' ? updated : 0 });
});
app.post('/api/admin/boards/:slug/posts/:id/attachments/media', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  const postId = Number(c.req.param('id'));
  if (!board || !Number.isSafeInteger(postId) || postId < 1 || !board.attachments_enabled || board.max_attachment_bytes < 1) return c.json({ error: 'not_found' }, 404);
  const post = await c.env.DB.prepare('SELECT id FROM posts WHERE id=? AND board=? AND deleted_at IS NULL').bind(postId, board.slug).first();
  if (!post) return c.json({ error: 'not_found' }, 404);
  const data = await jsonBody(c);
  const mediaId = String(data.mediaId || '').trim();
  const asset = mediaId
    ? await c.env.DB.prepare("SELECT id,storage_key,original_name,mime_type,file_size,sha256 FROM media_assets WHERE id=? AND status='active'").bind(mediaId).first<{
      id: string; storage_key: string; original_name: string; mime_type: string; file_size: number; sha256: string | null;
    }>()
    : null;
  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']);
  if (!asset || !allowedTypes.has(asset.mime_type)) return c.json({ error: 'invalid_file_type', message: '첨부할 수 있는 미디어 파일을 찾지 못했습니다.' }, 400);
  const limit = Math.min(board.max_attachment_bytes, 50 * 1024 * 1024);
  if (asset.file_size > limit) return c.json({ error: 'invalid_file', message: '게시판의 첨부파일 용량 제한을 초과하는 파일입니다.' }, 400);
  const source = await c.env.STORAGE.get(asset.storage_key);
  if (!source) return c.json({ error: 'not_found', message: '미디어 파일을 불러오지 못했습니다.' }, 404);
  const bytes = new Uint8Array(await source.arrayBuffer());
  if (!bytes.length || bytes.length > limit) return c.json({ error: 'invalid_file', message: '게시판의 첨부파일 용량 제한을 초과하는 파일입니다.' }, 400);
  const id = randomHex(16);
  const extension = asset.mime_type === 'image/jpeg'
    ? 'jpg'
    : asset.mime_type === 'image/png'
      ? 'png'
      : asset.mime_type === 'image/gif'
        ? 'gif'
        : asset.mime_type === 'application/pdf'
          ? 'pdf'
          : 'webp';
  const key = 'site/attachments/' + id + '.' + extension;
  const originalName = String(asset.original_name || asset.storage_key.split('/').pop() || 'attachment').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180) || 'attachment.' + extension;
  const sha256 = asset.sha256 || await digestHex(bytes);
  const existing = await c.env.DB.prepare('SELECT id FROM post_attachments WHERE post_id=? AND sha256=? AND deleted_at IS NULL').bind(postId, sha256).first();
  if (existing) return c.json({ error: 'attachment_exists', message: '이미 첨부된 파일입니다.' }, 409);
  await c.env.STORAGE.put(key, bytes, { httpMetadata: { contentType: asset.mime_type } });
  try {
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO post_attachments(id,post_id,storage_key,original_name,mime_type,file_size,sha256,uploaded_by,created_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, postId, key, originalName, asset.mime_type, bytes.length, sha256, c.get('adminActor').username, Date.now()),
      auditFor(c, 'post.attachment.reuse', 'post', String(postId), { attachmentId: id, mediaId: asset.id, mimeType: asset.mime_type, fileSize: bytes.length }),
    ]);
  } catch (error) {
    await c.env.STORAGE.delete(key);
    throw error;
  }
  return c.json({ ok: true, id, key, url: '/media/attachments/' + id, originalName, mimeType: asset.mime_type, fileSize: bytes.length }, 201);
});
app.get('/api/admin/boards/:slug/posts/:id/attachments', async (c) => {
  const denied = requireApiPermission(c, 'content.read');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  const postId = Number(c.req.param('id'));
  if (!board || !Number.isSafeInteger(postId) || postId < 1) return c.json({ error: 'not_found' }, 404);
  const post = await c.env.DB.prepare('SELECT id FROM posts WHERE id=? AND board=? AND deleted_at IS NULL').bind(postId, board.slug).first();
  if (!post) return c.json({ error: 'not_found' }, 404);
  const result = await c.env.DB.prepare(
    `SELECT id,original_name,mime_type,file_size,created_at
     FROM post_attachments WHERE post_id=? AND deleted_at IS NULL ORDER BY created_at ASC`,
  ).bind(postId).all<{ id: string; original_name: string; mime_type: string; file_size: number; created_at: number }>();
  return c.json({ items: result.results.map((item) => ({
    id: item.id,
    originalName: item.original_name,
    mimeType: item.mime_type,
    fileSize: item.file_size,
    createdAt: item.created_at,
    url: `/media/attachments/${item.id}`,
  })) });
});
app.delete('/api/admin/boards/:slug/posts/:id/attachments/:attachmentId', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  const postId = Number(c.req.param('id'));
  if (!board || !Number.isSafeInteger(postId) || postId < 1) return c.json({ error: 'not_found' }, 404);
  const attachmentId = c.req.param('attachmentId');
  const attachment = await c.env.DB.prepare(
    `SELECT a.id,a.storage_key FROM post_attachments a
     JOIN posts p ON p.id=a.post_id
     WHERE a.id=? AND a.post_id=? AND p.board=? AND a.deleted_at IS NULL AND p.deleted_at IS NULL`,
  ).bind(attachmentId, postId, board.slug).first<{ id: string; storage_key: string }>();
  if (!attachment) return c.json({ error: 'not_found' }, 404);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE post_attachments SET deleted_at=? WHERE id=?').bind(Date.now(), attachment.id),
    auditFor(c, 'post.attachment.delete', 'post', String(postId), { attachmentId: attachment.id }),
  ]);
  await c.env.STORAGE.delete(attachment.storage_key);
  return c.json({ ok: true });
});
app.post('/api/admin/boards/:slug/posts/:id/attachments', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const board = await getBoard(c.env.DB, c.req.param('slug'), true);
  const postId = Number(c.req.param('id'));
  if (!board || !Number.isSafeInteger(postId) || postId < 1 || !board.attachments_enabled || board.max_attachment_bytes < 1) return c.json({ error: 'not_found' }, 404);
  const post = await c.env.DB.prepare('SELECT id FROM posts WHERE id=? AND board=? AND deleted_at IS NULL').bind(postId, board.slug).first();
  if (!post) return c.json({ error: 'not_found' }, 404);
  const parsed = await c.req.parseBody();
  const file = parsed.file;
  if (!(file instanceof File)) return c.json({ error: 'invalid_file', message: '첨부파일을 선택해 주세요.' }, 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const hardLimit = 50 * 1024 * 1024;
  const limit = Math.min(board.max_attachment_bytes, hardLimit);
  if (!bytes.length || bytes.length > limit) return c.json({ error: 'invalid_file', message: `첨부파일은 ${Math.floor(limit / 1024 / 1024)}MB 이하만 업로드할 수 있습니다.` }, 400);
  const isPdf = bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
  const detectedImage = imageType(bytes);
  const mimeType = isPdf ? 'application/pdf' : detectedImage?.contentType || '';
  if (!mimeType || (isPdf && bytes.length > 10 * 1024 * 1024)) return c.json({ error: 'invalid_file_type', message: 'JPG, PNG, WebP, GIF 또는 PDF 파일만 업로드할 수 있습니다.' }, 400);
  const extension = isPdf ? 'pdf' : detectedImage?.extension || 'bin';
  const id = randomHex(16);
  const key = `site/attachments/${id}.${extension}`;
  const originalName = String(file.name || 'attachment').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180) || `attachment.${extension}`;
  const sha256 = await digestHex(bytes);
  await c.env.STORAGE.put(key, bytes, { httpMetadata: { contentType: mimeType } });
  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO post_attachments(id,post_id,storage_key,original_name,mime_type,file_size,sha256,uploaded_by,created_at)
         VALUES(?,?,?,?,?,?,?,?,?)`,
      ).bind(id, postId, key, originalName, mimeType, bytes.length, sha256, c.get('adminActor').username, Date.now()),
      auditFor(c, 'post.attachment.upload', 'post', String(postId), { attachmentId: id, mimeType, fileSize: bytes.length }),
    ]);
  } catch (error) {
    await c.env.STORAGE.delete(key);
    throw error;
  }
  return c.json({ ok: true, id, key, url: `/media/attachments/${id}`, originalName, mimeType, fileSize: bytes.length }, 201);
});
app.post('/api/admin/modules/order/:scope', async (c) => {
  if (!isSuperAdmin(c.get('adminActor').role)) return c.json({ error: 'permission_denied' }, 403);
  const scope = c.req.param('scope');
  if (scope !== 'menu' && scope !== 'features') return c.json({ error: 'invalid_scope' }, 400);
  const key = displayOrderKeys[scope];
  const data = await jsonBody(c);
  const stored = await settings(c.env.DB, [productMenuSettingKey, ...Object.values(displayOrderKeys)]);
  const order = readDisplayOrder(stored[key]);
  const menuOrder = readDisplayOrder(stored[displayOrderKeys.menu]);
  const productTypes = parseStoredProductMenuTypes(stored[productMenuSettingKey]);
  const rowsFor = (ids: string[]) => displayOrderRows(scope, c.get('enabledModuleIds'), productTypes, ids, menuOrder);
  const next = updatedDisplayOrder(rowsFor(order), order, data.previousIds, data.ids, data.reset === true ? rowsFor([]) : undefined);
  if (!next) return c.json({ error: 'invalid_order', message: '목록을 새로고침한 뒤 순서를 다시 확인해 주세요.' }, 409);
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at')
      .bind(key, JSON.stringify(next), Date.now()),
    auditFor(c, 'modules.reorder', 'settings', key, { order: next }),
  ]);
  return c.json({ ok: true });
});
app.post('/api/admin/modules', async (c) => {
  const actor = c.get('adminActor');
  if (!isSuperAdmin(actor.role)) return c.json({ error: 'permission_denied' }, 403);
  const data = await jsonBody(c);
  const modules = Array.isArray(data.modules) ? data.modules.filter((value): value is string => typeof value === 'string') : [];
  const productMenuTypes = data.productMenuTypes === undefined ? undefined : parseProductMenuTypes(data.productMenuTypes);
  if (productMenuTypes === null) return c.json({ error: 'invalid_product_menu', message: '상품 메뉴 선택을 확인해 주세요.' }, 400);
  const current = await readEnabledModuleIds(c.env.DB);
  const retained = retainedAdminModules.filter(id => current.has(id));
  const selected = [...new Set([...fixedAdminModules, ...retained, ...normalizeModuleIds(modules)])];
  const errors = validateModuleConfiguration(selected);
  if (errors.length) return c.json({ error: 'invalid_module_configuration', message: moduleConfigurationMessage(errors), details: errors }, 400);
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules',?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at").bind(JSON.stringify(selected), Date.now()),
    ...(productMenuTypes === undefined ? [] : [
      c.env.DB.prepare("INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at")
        .bind(productMenuSettingKey, JSON.stringify(productMenuTypes), Date.now()),
    ]),
    auditFor(c, 'modules.update', 'settings', 'enabled_modules', { modules: selected, productMenuTypes }),
  ]);
  return c.json({ ok: true });
});
registerUserAdminApi(app);
registerShopOperationsApi(app);
registerShopAdminApi(app);
registerBookingAdmin(app);
registerLmsAdminApi(app);
registerOperationsAdminApi(app);
app.post('/api/admin/logout', async (c) => {
  await clearAdminSession(c);
  return c.json({ ok: true });
});
app.post('/api/admin/media', async (c) => {
  const denied = requireApiPermission(c, 'media.manage');
  if (denied) return denied;
  const mediaSettings = await settings(c.env.DB, [
    ...mediaPolicyKeys,
  ]);
  const mediaPolicy = mediaPolicyFromSettings(mediaSettings);
  const locale = c.get('adminLocale');
  const allowedFormats = [
    mediaPolicy.allowJpeg ? 'JPG' : '',
    mediaPolicy.allowPng ? 'PNG' : '',
    mediaPolicy.allowWebp ? 'WebP' : '',
    mediaPolicy.allowGif ? 'GIF (애니메이션 유지)' : '',
    mediaPolicy.allowPdf ? 'PDF' : '',
  ].filter(Boolean).join(', ');
  const bytes = new Uint8Array(await c.req.arrayBuffer());
  if (bytes.length < 1) {
    return c.json({ error: 'invalid_file', message: tAdmin('업로드할 파일을 선택해 주세요.', locale) }, 400);
  }
  const isPdf = bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
  const detected = isPdf
    ? { extension: 'pdf', contentType: 'application/pdf', width: null, height: null }
    : imageType(bytes);
  if (!detected || !mediaTypeAllowed(mediaPolicy, detected.contentType)) {
    return c.json({ error: 'invalid_file_type', message: tAdmin('허용 파일 형식은 {formats}입니다.', locale).replace('{formats}', allowedFormats) }, 400);
  }
  if (detected.width !== null && detected.height !== null && detected.width * detected.height > mediaPolicy.maxPixels) {
    return c.json({ error: 'image_too_large', message: tAdmin('이미지 최대 픽셀은 {limit}MP입니다.', locale).replace('{limit}', String(mediaPolicy.maxPixels / 1_000_000)) }, 400);
  }
  const sha256 = await digestHex(bytes);
  const duplicate = await c.env.DB.prepare(
    `SELECT id,storage_key FROM media_assets
     WHERE sha256=? AND status='active' LIMIT 1`,
  ).bind(sha256).first<{ id: string; storage_key: string }>();
  if (duplicate && mediaPolicy.duplicatePolicy === 'reject') {
    return c.json({ error: 'duplicate_file', message: '같은 파일이 이미 미디어 라이브러리에 있습니다.' }, 409);
  }
  if (duplicate) {
    await auditFor(c, 'media.reuse', 'media', duplicate.id, { sha256 }).run();
    return c.json({ ok: true, id: duplicate.id, key: duplicate.storage_key, url: `/media/${duplicate.storage_key}`, reused: true });
  }
  const now = Date.now();
  const assetId = randomHex(16);
  const key = `site/uploads/${now}-${randomHex(8)}.${detected.extension}`;
  let originalName = '';
  try {
    originalName = decodeURIComponent(c.req.header('X-File-Name') || '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180);
  } catch {
    originalName = '';
  }
  await c.env.STORAGE.put(key, bytes, { httpMetadata: { contentType: detected.contentType } });
  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO media_assets(
           id,storage_key,original_name,mime_type,file_size,status,uploaded_by,created_at,width,height,sha256
         ) VALUES(?,?,?,?,?,'active',?,?,?,?,?)`,
      ).bind(assetId, key, originalName, detected.contentType, bytes.length, c.get('adminActor').username, now, detected.width, detected.height, sha256),
      auditFor(c, 'media.upload', 'media', assetId, { mimeType: detected.contentType, fileSize: bytes.length, width: detected.width, height: detected.height }),
    ]);
  } catch (error) {
    await c.env.STORAGE.delete(key);
    throw error;
  }
  return c.json({ ok: true, id: assetId, key, url: `/media/${key}` }, 201);
});
app.post('/api/admin/media/:id/thumbnail', async (c) => {
  const denied = requireApiPermission(c, 'media.manage');
  if (denied) return denied;
  const policy = mediaPolicyFromSettings(await settings(c.env.DB, mediaPolicyKeys));
  if (!policy.generateThumbnails) return c.json({ error: 'thumbnail_disabled', message: '썸네일 생성이 꺼져 있습니다.' }, 409);
  const contentLength = Number(c.req.header('Content-Length') || '0');
  if (contentLength > 512 * 1024) return c.json({ error: 'invalid_thumbnail', message: '목록용 미리보기는 512KB 이하이어야 합니다.' }, 400);
  const asset = await c.env.DB.prepare("SELECT id FROM media_assets WHERE id=? AND status='active'").bind(c.req.param('id')).first<{ id: string }>();
  if (!asset) return c.json({ error: 'not_found' }, 404);
  const bytes = new Uint8Array(await c.req.arrayBuffer());
  const detected = imageType(bytes);
  if (bytes.length > 512 * 1024 || !detected || detected.contentType !== 'image/webp' || Math.max(detected.width, detected.height) > policy.thumbnailMaxEdge) {
    return c.json({ error: 'invalid_thumbnail', message: '목록용 미리보기 형식이나 크기를 확인해 주세요.' }, 400);
  }
  await c.env.STORAGE.put(`site/thumbs/${asset.id}.webp`, bytes, { httpMetadata: { contentType: 'image/webp' } });
  return c.json({ ok: true, url: `/media/site/thumbs/${asset.id}.webp` });
});
app.delete('/api/admin/media/:id', async (c) => {
  const denied = requireApiPermission(c, 'media.manage');
  if (denied) return denied;
  const item = await c.env.DB.prepare(
    `SELECT m.id,m.storage_key,COUNT(u.media_id) usage_count
     FROM media_assets m LEFT JOIN media_usages u ON u.media_id=m.id
     WHERE m.id=? AND m.status='active' GROUP BY m.id`,
  ).bind(c.req.param('id')).first<{ id: string; storage_key: string; usage_count: number }>();
  if (!item) return c.json({ error: 'not_found' }, 404);
  if (Number(item.usage_count) > 0) {
    return c.json({ error: 'media_in_use', message: '사용 중인 파일은 삭제할 수 없습니다.' }, 409);
  }
  const outboxId = randomHex(16);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE media_assets SET status='deleted',deleted_at=? WHERE id=?").bind(Date.now(), item.id),
    auditFor(c, 'media.delete', 'media', item.id),
    outboxStatement(c.env.DB, {
      id: outboxId,
      eventType: 'media.object.delete',
      aggregateType: 'media',
      aggregateId: item.id,
      payload: { storageKey: item.storage_key },
    }),
  ]);
  try {
    await c.env.STORAGE.delete(item.storage_key);
    await c.env.DB.prepare(
      "UPDATE outbox_events SET status='completed',completed_at=? WHERE id=?",
    ).bind(Date.now(), outboxId).run();
    return c.json({ ok: true });
  } catch {
    await c.env.DB.prepare(
      "UPDATE outbox_events SET status='failed',last_error='r2_delete_failed',available_at=? WHERE id=?",
    ).bind(Date.now() + 60_000, outboxId).run();
    return c.json({ ok: true, cleanupPending: true });
  }
});
app.post('/api/admin/inquiries/:id/reply', async (c) => {
  const denied = requireApiPermission(c, 'inquiries.manage');
  if (denied) return denied;
  const data = await jsonBody(c);
  const body = text(data.body, 1, 5000);
  if (!body) return c.json({ error: 'invalid_input' }, 400);
  const now = Date.now();
  const inquiry = await c.env.DB.prepare('SELECT id,status FROM inquiries WHERE id=?')
    .bind(c.req.param('id'))
    .first<{ id: string; status: InquiryStatus }>();
  if (!inquiry) return c.json({ error: 'not_found' }, 404);
  const statements = [
    c.env.DB.prepare(
      'INSERT INTO inquiry_replies(inquiry_id,body,created_at,updated_at) VALUES(?,?,?,?)',
    ).bind(c.req.param('id'), body, now, now),
    c.env.DB.prepare("UPDATE inquiries SET status='replied',updated_at=? WHERE id=?").bind(
      now,
      c.req.param('id'),
    ),
    auditFor(c, 'inquiry.reply.create', 'inquiry', inquiry.id),
  ];
  if (inquiry.status !== 'replied') {
    statements.push(c.env.DB.prepare(
      'INSERT INTO inquiry_status_history(inquiry_id,previous_status,next_status,actor_id,created_at) VALUES(?,?,?,?,?)',
    ).bind(inquiry.id, inquiry.status, 'replied', c.get('adminActor').username, now));
  }
  await c.env.DB.batch(statements);
  return c.json({ ok: true });
});
app.patch('/api/admin/inquiries/:id/replies/:replyId', async (c) => {
  const denied = requireApiPermission(c, 'inquiries.manage');
  if (denied) return denied;
  const replyId = Number(c.req.param('replyId'));
  const data = await jsonBody(c);
  const body = text(data.body, 1, 5000);
  if (!Number.isSafeInteger(replyId) || replyId < 1 || !body) {
    return c.json({ error: 'invalid_input' }, 400);
  }
  const result = await c.env.DB.prepare(
    'UPDATE inquiry_replies SET body=?,updated_at=? WHERE id=? AND inquiry_id=?',
  ).bind(body, Date.now(), replyId, c.req.param('id')).run();
  if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
  await auditFor(c, 'inquiry.reply.update', 'inquiry', c.req.param('id'), { replyId }).run();
  return c.json({ ok: true });
});
app.post('/api/admin/inquiries/:id/status', async (c) => {
  const denied = requireApiPermission(c, 'inquiries.manage');
  if (denied) return denied;
  const status = String((await jsonBody(c)).status || '');
  if (!statuses.has(status)) return c.json({ error: 'invalid_status' }, 400);
  const inquiry = await c.env.DB.prepare('SELECT id,status FROM inquiries WHERE id=?')
    .bind(c.req.param('id')).first<{ id: string; status: InquiryStatus }>();
  if (!inquiry) return c.json({ error: 'not_found' }, 404);
  if (inquiry.status === status) return c.json({ ok: true });
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE inquiries SET status=?,updated_at=? WHERE id=?').bind(status, now, inquiry.id),
    c.env.DB.prepare(
      'INSERT INTO inquiry_status_history(inquiry_id,previous_status,next_status,actor_id,created_at) VALUES(?,?,?,?,?)',
    ).bind(inquiry.id, inquiry.status, status, c.get('adminActor').username, now),
    auditFor(c, 'inquiry.status.update', 'inquiry', inquiry.id, { from: inquiry.status, to: status }),
  ]);
  return c.json({ ok: true });
});
app.post('/api/admin/inquiries/:id/note', async (c) => {
  const denied = requireApiPermission(c, 'inquiries.manage');
  if (denied) return denied;
  const note = optionalText((await jsonBody(c)).note, 2000);
  if (note === null) return c.json({ error: 'invalid_input' }, 400);
  const result = await c.env.DB.prepare('UPDATE inquiries SET internal_note=?,updated_at=? WHERE id=?')
    .bind(note, Date.now(), c.req.param('id'))
    .run();
  if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
  await auditFor(c, 'inquiry.note.update', 'inquiry', c.req.param('id'), { hasNote: Boolean(note) }).run();
  return c.json({ ok: true });
});

app.post('/api/admin/inquiries/:id/case-draft', async (c) => {
  const inquiryDenied = requireApiPermission(c, 'inquiries.manage');
  if (inquiryDenied) return inquiryDenied;
  const contentDenied = requireApiPermission(c, 'content.manage');
  if (contentDenied) return contentDenied;
  const inquiry = await c.env.DB.prepare(
    'SELECT id,category,subject,body,publish_consent FROM inquiries WHERE id=?',
  ).bind(c.req.param('id')).first<Pick<InquiryRow, 'id' | 'category' | 'subject' | 'body' | 'publish_consent'>>();
  if (!inquiry) return c.json({ error: 'not_found' }, 404);
  if (!inquiry.publish_consent) {
    return c.json({ error: 'consent_required', message: '사례 활용에 동의하지 않은 문의입니다.' }, 409);
  }
  const existing = await c.env.DB.prepare(
    "SELECT id FROM posts WHERE source_inquiry_id=? AND board='case' AND deleted_at IS NULL",
  ).bind(inquiry.id).first();
  if (existing) {
    return c.json({ error: 'already_created', message: '이미 사례 초안이 생성되었습니다.' }, 409);
  }
  const now = Date.now();
  const slug = `inquiry-${inquiry.id.replace(/-/g, '').slice(0, 16)}`;
  const result = await c.env.DB.prepare(
    `INSERT INTO posts(
       slug,category,title,excerpt,body,published,created_at,updated_at,type,status,board,
       display_order,seo_title,seo_description,image_alt,visibility,source_inquiry_id,
       approval_status
     ) VALUES(?,?,?,?,?,0,?,?, 'post','draft','case',0,?,?,?,'public',?,'approved')`,
  ).bind(
    slug,
    inquiry.category,
    inquiry.subject,
    '문의 내용을 바탕으로 생성된 비공개 초안입니다. 공개 전 개인정보 삭제와 사실관계를 확인하세요.',
    inquiry.body,
    now,
    now,
    inquiry.subject,
    '문의 내용을 바탕으로 생성된 비공개 초안입니다.',
    inquiry.subject,
    inquiry.id,
  ).run();
  await auditFor(c, 'case.create_from_inquiry', 'case', String(result.meta.last_row_id), { inquiryId: inquiry.id }).run();
  return c.json({ ok: true, id: result.meta.last_row_id, slug }, 201);
});

app.post('/api/admin/content/:type', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const type = c.req.param('type');
  const data = await jsonBody(c);
  const now = Date.now();
  if (type === 'case') {
    const slug = postSlugValue(data.slug);
    const category = String(data.category || '');
    const title = text(data.title, 2, 100);
    const summary = text(data.summary, 2, 300);
    const body = text(data.body, 2, 10000);
    if (!postSlugValue(slug) || !categories.has(category) || !title || !summary || !body)
      return c.json({ error: 'invalid_input' }, 400);
    if (data.published === true && data.anonymizedConfirmed !== true) {
      return c.json({ error: 'anonymization_required', message: '공개 전 익명화 확인이 필요합니다.' }, 400);
    }
    const sortOrder = integer(data.sortOrder, 0, 1_000_000);
    if (sortOrder === null) return c.json({ error: 'invalid_input' }, 400);
    const result = await c.env.DB.prepare(
      `INSERT INTO posts(slug,category,title,excerpt,body,published,created_at,updated_at,type,status,board,
        display_order,seo_title,seo_description,image_alt,visibility,approval_status)
       VALUES(?,?,?,?,?, ?,?,?, 'post',?,?, ?,?,?,?,'public','approved')`,
    ).bind(slug, category, title, summary, body, data.published === true ? 1 : 0, now, now,
      data.published === true ? 'published' : 'draft', 'case', sortOrder, title, summary, title).run();
    await auditFor(c, 'content.create', 'case', String(result.meta.last_row_id), { published: data.published === true }).run();
    return c.json({ ok: true, id: result.meta.last_row_id }, 201);
  } else if (type === 'faq') {
    const question = text(data.question, 2, 200);
    const answer = text(data.answer, 2, 3000);
    if (!question || !answer) return c.json({ error: 'invalid_input' }, 400);
    const sortOrder = integer(data.sortOrder, 0, 1_000_000);
    if (sortOrder === null) return c.json({ error: 'invalid_input' }, 400);
    const faqSlug = `faq-${randomHex(8)}`;
    const result = await c.env.DB.prepare(
      `INSERT INTO posts(slug,title,body,excerpt,published,created_at,updated_at,type,status,board,
        display_order,seo_title,seo_description,visibility,approval_status)
       VALUES(?,?,?,?,?,?,?,'post',?,?,?, ?,?,?, 'public','approved')`,
    ).bind(faqSlug, question, answer, answer.slice(0, 300), data.published === true ? 1 : 0, now, now,
      data.published === true ? 'published' : 'draft', 'faq', sortOrder, question, answer.slice(0, 200)).run();
    await auditFor(c, 'content.create', 'faq', String(result.meta.last_row_id), { published: data.published === true }).run();
    return c.json({ ok: true, id: result.meta.last_row_id }, 201);
  } else if (type === 'post') {
    const input = readPostInput(data);
    if (!input) return c.json({ error: 'invalid_input', message: '게시물 입력값과 예약 시간을 확인해 주세요.' }, 400);
      const customFields = await validatePostFieldValues(c.env.DB, input.board, activityCustomFieldPayload(data));
    if (!customFields.ok) return c.json({ error: 'invalid_custom_fields', message: customFields.message }, 400);
    if (['published', 'scheduled'].includes(input.status)) {
      const publishDenied = requireApiPermission(c, 'content.publish');
      if (publishDenied) return publishDenied;
    }
    const result = await saveWithUniquePostSlug(c.env.DB, input, 0, () => c.env.DB.prepare(
      `INSERT INTO posts(
         slug,title,body,published,created_at,updated_at,type,status,board,display_order,excerpt,published_at,scheduled_at,seo_title,
         seo_description,image_key,image_alt,visibility,category,approval_status
       ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).bind(
      input.slug, input.title, input.body, input.status === 'published' ? 1 : 0, now, now,
      input.type, input.status, input.board, input.board === 'activity' ? 0 : input.display_order, input.excerpt, input.publishedAt,
      input.scheduled_at, input.seo_title, input.seo_description, input.image_key, input.image_alt,
      input.visibility, input.category, 'approved',
    ).run());
    const postId = Number(result.meta.last_row_id);
    const created = await c.env.DB.prepare(
      `SELECT id,slug,type,status,board,display_order,
       title,excerpt,body,published_at,scheduled_at,seo_title,seo_description,image_key,image_alt,visibility,category,approval_status
       FROM posts WHERE id=?`,
    ).bind(postId).first<PostSnapshot>();
    if (!created) throw new Error('post_create_read_failed');
    await savePostFieldValues(c.env.DB, postId, input.board, customFields.values);
    await c.env.DB.batch([
      revisionStatement(c.env.DB, created, c.get('adminActor').username),
      auditFor(c, 'content.create', 'post', String(postId), { status: input.status }),
    ]);
    await snapshotPostFieldValues(c.env.DB, postId);
    await Promise.all([
      syncPostTerms(c.env.DB, postId, input.categories, input.tags),
      syncMediaUsage(c.env.DB, input.image_key, 'post', String(postId), 'featured', input.image_alt),
      syncMediaUsageList(c.env.DB, mediaStorageKeysFromHtml(input.body || ''), 'post', String(postId), 'body'),
    ]);
    return c.json({ ok: true, id: result.meta.last_row_id, slug: input.slug }, 201);
  } else return c.json({ error: 'invalid_type' }, 404);
  return c.json({ ok: true }, 201);
});

app.get('/api/admin/posts/slug-available', async (c) => {
  const denied = requireApiPermission(c, 'content.read');
  if (denied) return denied;
  const slug = postSlugValue(c.req.query('slug'));
  const excludeValue = Number(c.req.query('exclude') || '0');
  const exclude = Number.isSafeInteger(excludeValue) && excludeValue > 0 ? excludeValue : 0;
  if (!slug) return c.json({ error: 'invalid_slug' }, 400);
  return c.json({ available: !(await postSlugConflict(c.env.DB, slug, exclude)) });
});

app.patch('/api/admin/content/:type/:id', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const type = c.req.param('type');
  const id = Number(c.req.param('id'));
  if (!Number.isSafeInteger(id) || id < 1) return c.json({ error: 'invalid_id' }, 400);
  const data = await jsonBody(c);
  const now = Date.now();
  if (type === 'case') {
    const slug = postSlugValue(data.slug);
    const category = String(data.category || '');
    const title = text(data.title, 2, 100);
    const summary = text(data.summary, 2, 300);
    const body = text(data.body, 2, 10000);
    if (!postSlugValue(slug) || !categories.has(category) || !title || !summary || !body)
      return c.json({ error: 'invalid_input' }, 400);
    if (data.published === true && data.anonymizedConfirmed !== true) {
      return c.json({ error: 'anonymization_required', message: '공개 전 익명화 확인이 필요합니다.' }, 400);
    }
    const sortOrder = integer(data.sortOrder, 0, 1_000_000);
    if (sortOrder === null) return c.json({ error: 'invalid_input' }, 400);
    const result = await c.env.DB.prepare(
      `UPDATE posts SET slug=?,category=?,title=?,excerpt=?,body=?,published=?,status=?,
       display_order=?,updated_at=?,published_at=?,seo_title=?,seo_description=?,image_alt=?
       WHERE id=? AND board='case' AND deleted_at IS NULL`,
    ).bind(slug, category, title, summary, body, data.published === true ? 1 : 0,
      data.published === true ? 'published' : 'draft', sortOrder, now,
      data.published === true ? now : null, title, summary, title, id).run();
    if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
  } else if (type === 'faq') {
    const question = text(data.question, 2, 200);
    const answer = text(data.answer, 2, 3000);
    if (!question || !answer) return c.json({ error: 'invalid_input' }, 400);
    const sortOrder = integer(data.sortOrder, 0, 1_000_000);
    if (sortOrder === null) return c.json({ error: 'invalid_input' }, 400);
    const result = await c.env.DB.prepare(
      `UPDATE posts SET title=?,body=?,excerpt=?,published=?,status=?,display_order=?,updated_at=?,
       published_at=?,seo_title=?,seo_description=? WHERE id=? AND board='faq' AND deleted_at IS NULL`,
    ).bind(question, answer, answer.slice(0, 300), data.published === true ? 1 : 0,
      data.published === true ? 'published' : 'draft', sortOrder, now,
      data.published === true ? now : null, question, answer.slice(0, 200), id).run();
    if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
  } else if (type === 'post') {
    const current = await c.env.DB.prepare(
      `SELECT id,slug,type,status,board,display_order,
       title,excerpt,body,published_at,scheduled_at,seo_title,seo_description,image_key,image_alt,visibility,category,approval_status
       FROM posts WHERE id=?`,
    ).bind(id).first<PostSnapshot>();
    if (!current) return c.json({ error: 'not_found' }, 404);
    const input = readPostInput(data, current);
    if (!input) return c.json({ error: 'invalid_input', message: '게시물 입력값과 예약 시간을 확인해 주세요.' }, 400);
      const customFields = await validatePostFieldValues(c.env.DB, input.board, activityCustomFieldPayload(data));
    if (!customFields.ok) return c.json({ error: 'invalid_custom_fields', message: customFields.message }, 400);
    if (!canTransitionPostStatus(current.status, input.status)) {
      return c.json({ error: 'invalid_transition', message: '현재 상태에서 선택한 상태로 변경할 수 없습니다.' }, 409);
    }
    if (['published', 'scheduled'].includes(input.status)) {
      const publishDenied = requireApiPermission(c, 'content.publish');
      if (publishDenied) return publishDenied;
    }
    const result = await saveWithUniquePostSlug(c.env.DB, input, id, () => c.env.DB.prepare(
      `UPDATE posts SET slug=?,type=?,status=?,title=?,excerpt=?,body=?,published=?,
       board=?,display_order=?,published_at=?,
       scheduled_at=?,seo_title=?,seo_description=?,image_key=?,image_alt=?,visibility=?,category=?,
       approval_status=?,approved_at=?,approved_by=?,updated_at=?
       WHERE id=?`,
    ).bind(
      input.slug, input.type, input.status, input.title, input.excerpt, input.body,
      input.status === 'published' ? 1 : 0, input.board, input.board === 'activity' ? 0 : input.display_order, input.publishedAt,
      input.scheduled_at, input.seo_title, input.seo_description, input.image_key,
      input.image_alt, input.visibility, input.category, input.status === 'published' ? 'approved' : 'approved',
      input.status === 'published' ? now : null, c.get('adminActor').username, now, id,
    ).run());
    if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
    const updated: PostSnapshot = {
      id,
      slug: input.slug,
      type: input.type,
      status: input.status,
      board: input.board,
      display_order: input.board === 'activity' ? 0 : input.display_order,
      title: input.title,
      excerpt: input.excerpt,
      body: input.body,
      published_at: input.publishedAt,
      scheduled_at: input.scheduled_at,
      seo_title: input.seo_title,
      seo_description: input.seo_description,
      image_key: input.image_key,
      image_alt: input.image_alt,
      visibility: input.visibility,
      category: input.category,
      approval_status: 'approved',
    };
    await savePostFieldValues(c.env.DB, id, input.board, customFields.values);
    await revisionStatement(c.env.DB, updated, c.get('adminActor').username).run();
    await snapshotPostFieldValues(c.env.DB, id);
    await Promise.all([
      syncPostTerms(c.env.DB, id, input.categories, input.tags),
      syncMediaUsage(c.env.DB, input.image_key, 'post', String(id), 'featured', input.image_alt),
      syncMediaUsageList(c.env.DB, mediaStorageKeysFromHtml(input.body || ''), 'post', String(id), 'body'),
    ]);
    await auditFor(c, 'content.update', type, String(id), { status: data.status }).run();
    return c.json({ ok: true, slug: input.slug });
  } else return c.json({ error: 'invalid_type' }, 404);
  await auditFor(c, 'content.update', type, String(id), { published: data.published === true }).run();
  return c.json({ ok: true });
});

app.post('/api/admin/posts/:id/revisions/:revision/restore', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const id = Number(c.req.param('id'));
  const revisionNumber = Number(c.req.param('revision'));
  if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(revisionNumber) || revisionNumber < 1) {
    return c.json({ error: 'invalid_id' }, 400);
  }
  const revision = await c.env.DB.prepare(
    `SELECT post_id,slug,type,status,board,display_order,
       title,excerpt,body,published_at,scheduled_at,seo_title,seo_description,image_key,image_alt,visibility,category,approval_status
     FROM post_revisions WHERE post_id=? AND revision_number=?`,
  ).bind(id, revisionNumber).first<PostSnapshot & { post_id: number }>();
  if (!revision) return c.json({ error: 'not_found' }, 404);
  if (['published', 'scheduled'].includes(revision.status)) {
    const publishDenied = requireApiPermission(c, 'content.publish');
    if (publishDenied) return publishDenied;
  }
  const now = Date.now();
  await c.env.DB.prepare(
    `UPDATE posts SET slug=?,type=?,status=?,title=?,excerpt=?,body=?,published=?,
     board=?,display_order=?,published_at=?,
     scheduled_at=?,seo_title=?,seo_description=?,image_key=?,image_alt=?,visibility=?,category=?,
     approval_status=?,approved_at=?,approved_by=?,updated_at=?
     WHERE id=?`,
  ).bind(
    revision.slug, revision.type, revision.status, revision.title, revision.excerpt,
    revision.body, revision.status === 'published' ? 1 : 0, revision.board,
    revision.display_order, revision.published_at, revision.scheduled_at,
    revision.seo_title, revision.seo_description, revision.image_key,
    revision.image_alt, revision.visibility ?? 'public', revision.category ?? '', revision.approval_status ?? 'approved',
    revision.approval_status === 'approved' && revision.status === 'published' ? now : null,
    revision.approval_status === 'approved' ? c.get('adminActor').username : null, now, id,
  ).run();
  await restorePostFieldValues(c.env.DB, id, revisionNumber);
  await c.env.DB.batch([
    revisionStatement(c.env.DB, { ...revision, id }, c.get('adminActor').username),
    auditFor(c, 'post.revision.restore', 'post', String(id), { revision: revisionNumber }),
  ]);
  await snapshotPostFieldValues(c.env.DB, id);
  await Promise.all([
    syncMediaUsage(c.env.DB, revision.image_key, 'post', String(id), 'featured', revision.image_alt),
    syncMediaUsageList(c.env.DB, mediaStorageKeysFromHtml(revision.body || ''), 'post', String(id), 'body'),
  ]);
  return c.json({ ok: true });
});

app.delete('/api/admin/content/:type/:id', async (c) => {
  const denied = requireApiPermission(c, 'content.manage');
  if (denied) return denied;
  const id = Number(c.req.param('id'));
  if (!Number.isSafeInteger(id) || id < 1) return c.json({ error: 'invalid_id' }, 400);
  const type = c.req.param('type');
  if (!['case', 'faq', 'post'].includes(type)) return c.json({ error: 'invalid_type' }, 404);
  const result = await c.env.DB.prepare('UPDATE posts SET deleted_at=?,status=\'archived\',published=0,updated_at=? WHERE id=? AND deleted_at IS NULL')
    .bind(Date.now(), Date.now(), id).run();
  if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
  await c.env.DB.prepare('DELETE FROM media_usages WHERE owner_type=? AND owner_id=?')
    .bind(type === 'case' ? 'case' : 'post', String(id)).run();
  await auditFor(c, 'content.delete', type, String(id)).run();
  return c.json({ ok: true });
});

app.post('/api/admin/inquiries/settings', async (c) => {
  const denied = requireApiPermission(c, 'settings.manage');
  if (denied) return denied;
  const data = await jsonBody(c);
  const current = await settings(c.env.DB, inquiryEmailSettingKeys);
  const currentEmailSettings = await inquiryEmailSettingsFromSiteSettings(current, c.env.DATA_ENCRYPTION_KEY);
  const values: Record<string, string> = {};
  const has = (key: string) => Object.prototype.hasOwnProperty.call(data, key);
  const booleanValue = (value: unknown, fallback: boolean) => {
    if (typeof value === 'boolean') return value;
    if (['1', 'true', 'on'].includes(String(value ?? '').toLowerCase())) return true;
    if (['0', 'false', 'off', ''].includes(String(value ?? '').toLowerCase())) return false;
    return fallback;
  };
  if (has('inquiry_email_enabled')) values.inquiry_email_enabled = booleanValue(data.inquiry_email_enabled, currentEmailSettings.enabled) ? '1' : '0';
  if (has('inquiry_notification_email')) {
    const raw = optionalText(data.inquiry_notification_email, 2_600);
    if (raw === null) return c.json({ error: 'invalid_email', message: '알림 수신 이메일을 확인해 주세요.' }, 400);
    const recipients = raw ? parseEmailList(raw) : [];
    if (raw && !recipients) return c.json({ error: 'invalid_email', message: '알림 수신 이메일을 쉼표나 줄바꿈으로 구분해 입력해 주세요.' }, 400);
    values.inquiry_notification_email = raw;
  }
  for (const key of ['inquiry_subject_prefix', 'smtp_host', 'smtp_username', 'smtp_from_name']) {
    if (!has(key)) continue;
    const value = optionalText(data[key], key === 'inquiry_subject_prefix' ? 100 : key === 'smtp_host' ? 253 : 254);
    if (value === null || /[\r\n]/.test(value)) return c.json({ error: 'invalid_input', message: '문의 메일 설정 입력값을 확인해 주세요.' }, 400);
    values[key] = value;
  }
  if (has('smtp_from_email')) {
    const value = optionalText(data.smtp_from_email, 254);
    if (value === null || (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      return c.json({ error: 'invalid_email', message: '보내는 이메일 형식을 확인해 주세요.' }, 400);
    }
    values.smtp_from_email = value.toLowerCase();
  }
  if (has('smtp_port')) {
    const value = integer(data.smtp_port, 1, 65_535);
    if (value === null || ![465, 587, 2525].includes(value)) {
      return c.json({ error: 'invalid_smtp_port', message: 'SMTP 포트는 465, 587 또는 2525만 사용할 수 있습니다.' }, 400);
    }
    values.smtp_port = String(value);
  }
  if (has('smtp_security')) {
    const value = String(data.smtp_security || '');
    if (!['ssl', 'starttls'].includes(value)) return c.json({ error: 'invalid_smtp_security', message: 'SMTP 보안 방식을 확인해 주세요.' }, 400);
    values.smtp_security = value;
  }
  const passwordInput = typeof data.smtp_password === 'string' ? data.smtp_password : '';
  const clearPassword = booleanValue(data.smtp_password_clear, false);
  if (clearPassword) values.smtp_password_cipher = '';
  else if (passwordInput) {
    if (passwordInput.length > 300) return c.json({ error: 'invalid_input', message: 'SMTP 비밀번호를 확인해 주세요.' }, 400);
    values.smtp_password_cipher = await encryptJson({ value: passwordInput }, c.env.DATA_ENCRYPTION_KEY);
  }
  const nextRaw = { ...current, ...values };
  const next = await inquiryEmailSettingsFromSiteSettings(nextRaw, c.env.DATA_ENCRYPTION_KEY);
  if (next.enabled && (!next.recipients.length || !next.smtpHost || !next.smtpFromEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.smtpFromEmail))) {
    return c.json({ error: 'smtp_config_incomplete', message: '메일 알림을 사용하려면 수신 이메일, SMTP 서버, 보내는 이메일을 입력해 주세요.' }, 400);
  }
  if (next.enabled && next.smtpUsername && !next.smtpPassword) {
    return c.json({ error: 'smtp_credentials_missing', message: 'SMTP 사용자명을 입력한 경우 비밀번호도 입력해 주세요.' }, 400);
  }
  if (next.smtpHost && /[\s<>]/.test(next.smtpHost)) return c.json({ error: 'invalid_smtp_host', message: 'SMTP 서버 주소를 확인해 주세요.' }, 400);
  const saveFields = Object.entries(values);
  if (saveFields.length) {
    const now = Date.now();
    await c.env.DB.batch([
      ...saveFields.map(([key, value]) => c.env.DB.prepare(
        'INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at',
      ).bind(key, value, now)),
      auditFor(c, 'settings.update', 'settings', 'inquiry-email', {
        fields: saveFields.map(([key]) => key),
        smtpPasswordChanged: Boolean(passwordInput || clearPassword),
      }),
    ]);
  }
  return c.json({ ok: true, passwordConfigured: Boolean(next.smtpPassword) });
});

app.post('/api/admin/inquiries/settings/test', async (c) => {
  const denied = requireApiPermission(c, 'settings.manage');
  if (denied) return denied;
  const data = await jsonBody(c);
  const current = await settings(c.env.DB, inquiryEmailSettingKeys);
  const currentEmailSettings = await inquiryEmailSettingsFromSiteSettings(current, c.env.DATA_ENCRYPTION_KEY);
  const testSettings = { ...currentEmailSettings };
  if (typeof data.smtp_host === 'string') testSettings.smtpHost = data.smtp_host.trim();
  if (typeof data.smtp_username === 'string') testSettings.smtpUsername = data.smtp_username.trim();
  if (typeof data.smtp_password === 'string' && data.smtp_password) testSettings.smtpPassword = data.smtp_password;
  if (typeof data.smtp_from_email === 'string') testSettings.smtpFromEmail = data.smtp_from_email.trim().toLowerCase();
  if (typeof data.smtp_from_name === 'string') testSettings.smtpFromName = data.smtp_from_name.trim();
  if (typeof data.smtp_port === 'string' || typeof data.smtp_port === 'number') testSettings.smtpPort = Number(data.smtp_port);
  if (data.smtp_security === 'ssl' || data.smtp_security === 'starttls') testSettings.smtpSecurity = data.smtp_security;
  if (!testSettings.smtpHost || ![465, 587, 2525].includes(testSettings.smtpPort) || (testSettings.smtpUsername && !testSettings.smtpPassword)) {
    return c.json({ error: 'smtp_config_incomplete', message: 'SMTP 서버, 포트, 보안 방식과 인증 정보를 확인해 주세요.' }, 400);
  }
  try {
    await testInquirySmtpConnection(testSettings);
    return c.json({ ok: true });
  } catch {
    return c.json({ error: 'smtp_test_failed', message: 'SMTP 연결에 실패했습니다. 서버·포트·보안 방식·인증 정보를 확인해 주세요.' }, 502);
  }
});

app.post('/api/admin/settings', async (c) => {
  const denied = requireApiPermission(c, 'settings.manage');
  if (denied) return denied;
  const data = await jsonBody(c);
  const allowed = [
    adminLandingSettingKey,
    'phone', 'email', 'kakao_url', 'office_hours', 'map_url', 'privacy_retention',
    'registration_enabled', 'registration_message', 'registration_email_verification_required', 'terms_title', 'terms_version', 'terms_content',
    'privacy_title', 'privacy_version', 'privacy_content',
    ...mediaPolicyKeys,
    ...captchaSettingsKeys,
  ];
  const fields = allowed.filter((key) => Object.prototype.hasOwnProperty.call(data, key));
  if (!fields.length) return c.json({ ok: true });
  const current = await settings(c.env.DB, allowed);
  const values: Record<string, string> = {};
  if (fields.includes(adminLandingSettingKey)) {
    const page = data[adminLandingSettingKey];
    if (typeof page !== 'string' || (page !== '' && !adminLandingPages.some(option => option.id === page))) {
      return c.json({ error: 'invalid_admin_landing_page', message: tAdmin('관리자 첫 페이지를 다시 선택해 주세요.', c.get('adminLocale')) }, 400);
    }
    values[adminLandingSettingKey] = page;
  }
  for (const [key, options] of Object.entries({ account_captcha_mode: accountCaptchaModes, account_captcha_strength: accountCaptchaStrengths })) {
    if (!fields.includes(key)) continue;
    const value = data[key];
    if (typeof value !== 'string' || !Object.hasOwn(options, value)) {
      return c.json({ error: 'invalid_input', message: 'ALTCHA 검증 방식과 강도를 확인해 주세요.' }, 400);
    }
    values[key] = value;
  }
  for (const name of Object.keys(captchaScopes)) {
    const key = captchaScopeKey(name as CaptchaScope);
    if (!fields.includes(key)) continue;
    const raw = data[key];
    const value = raw === true || raw === '1' ? '1' : raw === false || raw === '0' ? '0' : null;
    if (value === null) return c.json({ error: 'invalid_input' }, 400);
    if (value === '1' && !c.env.ALTCHA_SECRET?.trim()) return c.json({ error: 'captcha_unavailable', message: 'ALTCHA 연결을 확인해 주세요.' }, 409);
    values[key] = value;
  }
  const email = fields.includes('email') ? optionalText(data.email, 254) : '';
  if (email === null || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return c.json({ error: 'invalid_email', message: '이메일 형식을 확인해 주세요.' }, 400);
  }
  if (fields.includes('email')) values.email = email || '';
  for (const key of ['kakao_url', 'map_url']) {
    if (!fields.includes(key)) continue;
    const value = optionalText(data[key], 500);
    if (value === null || (value && !safeHttpUrl(value))) {
      return c.json({ error: 'invalid_url', message: '링크는 http 또는 https 주소만 입력해 주세요.' }, 400);
    }
    values[key] = value || '';
  }
  for (const key of ['phone', 'office_hours', 'privacy_retention']) {
    if (fields.includes(key)) {
      const value = optionalText(data[key], key === 'privacy_retention' ? 500 : 300);
      if (value === null) return c.json({ error: 'invalid_input', message: '입력값의 길이를 확인해 주세요.' }, 400);
      values[key] = value;
    }
  }
  if (fields.includes('registration_enabled')) {
    const raw = data.registration_enabled;
    const enabled = typeof raw === 'boolean' ? raw : ['1', 'true', 'on'].includes(String(raw).toLowerCase())
      ? true : ['0', 'false', 'off', ''].includes(String(raw).toLowerCase()) ? false : null;
    if (enabled === null) return c.json({ error: 'invalid_input', message: '회원가입 사용 여부를 확인해 주세요.' }, 400);
    values.registration_enabled = enabled ? '1' : '0';
  }
  if (fields.includes('registration_email_verification_required')) {
    const raw = data.registration_email_verification_required;
    const required = typeof raw === 'boolean' ? raw : ['1', 'true', 'on'].includes(String(raw).toLowerCase())
      ? true : ['0', 'false', 'off', ''].includes(String(raw).toLowerCase()) ? false : null;
    if (required === null) return c.json({ error: 'invalid_input', message: '이메일 인증 설정을 확인해 주세요.' }, 400);
    values.registration_email_verification_required = required ? '1' : '0';
  }
  for (const key of ['registration_message', 'terms_title', 'terms_version', 'privacy_title', 'privacy_version']) {
    if (!fields.includes(key)) continue;
    const max = key === 'registration_message' ? 1000 : key.endsWith('_version') ? 50 : 100;
    const value = optionalText(data[key], max);
    if (value === null) return c.json({ error: 'invalid_input', message: '회원 설정 입력값의 길이를 확인해 주세요.' }, 400);
    values[key] = value;
  }
  for (const key of ['terms_content', 'privacy_content']) {
    if (!fields.includes(key)) continue;
    if (typeof data[key] !== 'string' || data[key].length > 30000) {
      return c.json({ error: 'invalid_input', message: '문서 본문은 30,000자 이내로 입력해 주세요.' }, 400);
    }
    values[key] = sanitizeRichText(data[key]).replace(/<img\b[^>]*>/gi, '');
  }
  const mediaFields = fields.filter((key) => key.startsWith('media_'));
  if (mediaFields.length) {
    const currentMediaPolicy = mediaPolicyFromSettings(current);
    const parseMediaBoolean = (key: string, fallback: boolean) => {
      if (!fields.includes(key)) return fallback;
      const raw = data[key];
      if (typeof raw === 'boolean') return raw;
      const normalized = String(raw ?? '').toLowerCase();
      if (['1', 'true', 'on'].includes(normalized)) return true;
      if (['0', 'false', 'off', ''].includes(normalized)) return false;
      return null;
    };
    const formats = [
      ['media_allow_jpeg', currentMediaPolicy.allowJpeg],
      ['media_allow_png', currentMediaPolicy.allowPng],
      ['media_allow_webp', currentMediaPolicy.allowWebp],
      ['media_allow_gif', currentMediaPolicy.allowGif],
      ['media_allow_pdf', currentMediaPolicy.allowPdf],
    ] as const;
    const toggles = [
      ...formats,
      ['media_convert_webp', currentMediaPolicy.convertToWebp],
      ['media_generate_thumbnails', currentMediaPolicy.generateThumbnails],
    ] as const;
    for (const [key, fallback] of toggles) {
      if (!fields.includes(key)) continue;
      const enabled = parseMediaBoolean(key, fallback);
      if (enabled === null) return c.json({ error: 'invalid_input', message: '미디어 업로드 설정을 확인해 주세요.' }, 400);
      values[key] = enabled ? '1' : '0';
    }
    if (!formats.some(([key, fallback]) => parseMediaBoolean(key, fallback))) {
      return c.json({ error: 'invalid_input', message: '하나 이상의 미디어 형식을 허용해야 합니다.' }, 400);
    }
    if (fields.includes('media_max_file_size_mb')) {
      const value = Number(data.media_max_file_size_mb);
      if (![1, 2, 5, 10].includes(value)) return c.json({ error: 'invalid_input', message: '파일당 최대 용량을 확인해 주세요.' }, 400);
      values.media_max_file_size_mb = String(value);
    }
    if (fields.includes('media_max_pixels')) {
      const value = Number(data.media_max_pixels);
      if (![5_000_000, 10_000_000, 20_000_000, 40_000_000].includes(value)) return c.json({ error: 'invalid_input', message: '이미지 최대 픽셀을 확인해 주세요.' }, 400);
      values.media_max_pixels = String(value);
    }
    if (fields.includes('media_optimize_max_edge')) {
      const value = Number(data.media_optimize_max_edge);
      if (!(mediaPolicyOptions().optimizeMaxEdges as readonly number[]).includes(value)) return c.json({ error: 'invalid_input', message: '이미지 변환 크기를 확인해 주세요.' }, 400);
      values.media_optimize_max_edge = String(value);
    }
    if (fields.includes('media_optimize_quality')) {
      const value = Number(data.media_optimize_quality);
      if (!(mediaPolicyOptions().optimizeQualities as readonly number[]).includes(value)) return c.json({ error: 'invalid_input', message: 'WebP 품질을 확인해 주세요.' }, 400);
      values.media_optimize_quality = String(value);
    }
    if (fields.includes('media_thumbnail_max_edge')) {
      const value = Number(data.media_thumbnail_max_edge);
      if (!(mediaPolicyOptions().thumbnailEdges as readonly number[]).includes(value)) return c.json({ error: 'invalid_input', message: '썸네일 크기를 확인해 주세요.' }, 400);
      values.media_thumbnail_max_edge = String(value);
    }
    if (fields.includes('media_duplicate_policy')) {
      if (data.media_duplicate_policy !== 'reuse' && data.media_duplicate_policy !== 'reject') {
        return c.json({ error: 'invalid_input', message: '중복 파일 처리 방식을 확인해 주세요.' }, 400);
      }
      values.media_duplicate_policy = data.media_duplicate_policy;
    }
  }
  const resultValue = (key: string) => Object.prototype.hasOwnProperty.call(values, key) ? values[key] : current[key] || '';
  const registrationEnabled = resultValue('registration_enabled') === '1';
  const hasDocumentText = (value: string) => value.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').trim().length > 0;
  if (registrationEnabled && (!resultValue('terms_version').trim() || !hasDocumentText(resultValue('terms_content'))
    || !resultValue('privacy_version').trim() || !hasDocumentText(resultValue('privacy_content')))) {
    return c.json({ error: 'legal_documents_required', message: '회원가입을 사용하려면 이용약관과 개인정보처리방침의 본문·버전을 먼저 등록해 주세요.' }, 400);
  }
  const now = Date.now();
  await c.env.DB.batch(
    fields.map((key) =>
      c.env.DB.prepare(
        'INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at',
      ).bind(key, values[key] ?? '', now),
    ),
  );
  await auditFor(c, 'settings.update', 'settings', 'site', { fields }).run();
  return c.json({ ok: true });
});

app.post('/api/admin/password', async (c) => {
  const actor = c.get('adminActor');
  const data = await jsonBody(c);
  const currentPassword = String(data.currentPassword || '');
  const newPassword = typeof data.newPassword === 'string' ? data.newPassword : '';
  if (!isValidNewPassword(newPassword) || (data.passwordConfirm !== undefined && data.passwordConfirm !== newPassword)) {
    return c.json({ error: 'invalid_password', message: '새 비밀번호와 확인값을 확인해 주세요. 8자 이상 입력해야 합니다.' }, 400);
  }
  const account = await c.env.DB.prepare(
    'SELECT password_salt,password_hash FROM admin_accounts WHERE username=?',
  )
    .bind(actor.username)
    .first<{ password_salt: string; password_hash: string }>();
  if (!account || !(await verifyPassword(currentPassword, account.password_salt, account.password_hash))) {
    return c.json({ error: 'password_mismatch', message: '현재 비밀번호가 일치하지 않습니다.' }, 401);
  }
  const next = await hashPassword(newPassword);
  await c.env.DB.batch([
    c.env.DB.prepare(
      'UPDATE admin_accounts SET password_salt=?,password_hash=?,updated_at=? WHERE username=?',
    ).bind(next.salt, next.hash, Date.now(), actor.username),
    c.env.DB.prepare('DELETE FROM admin_sessions WHERE admin_username=?').bind(actor.username),
    auditFor(c, 'admin.password.update', 'admin', actor.username),
  ]);
  await clearAdminSession(c);
  return c.json({ ok: true });
});

app.get('/health', (c) => c.json({ ok: true }));
app.notFound((c) => {
  const path = new URL(c.req.url).pathname;
  const adminPage = (path === '/admin' || path.startsWith('/admin/')) && Boolean(c.get('adminActor'));
  return c.html(withAdminLocale(c.get('adminLocale'), () => adminPage ? adminNotFoundPage() : notFoundPage()), 404);
});
app.onError((error, c) => {
  if (error instanceof ApiError) {
    return new Response(JSON.stringify({
      error: error.code,
      message: error.message,
      ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
    }), {
      status: error.status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
  if (error instanceof HTTPException) return error.getResponse();
  if (isUniqueConstraint(error)) {
    return c.json({ error: 'conflict', message: '이미 사용 중인 값입니다. 다른 값을 입력해 주세요.' }, 409);
  }
  const errorId = crypto.randomUUID();
  if (new URL(c.req.url).hostname === 'localhost' || new URL(c.req.url).hostname === '127.0.0.1') {
    console.error('request_failed', errorId, error instanceof Error ? error.message : 'unknown_error');
  } else {
    console.error('request_failed', errorId);
  }
  return c.json({ error: 'internal_error', requestId: errorId }, 500);
});

async function jsonBody(c: { req: { json: () => Promise<unknown> } }) {
  try {
    const value = await c.req.json();
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  } catch {
    throw new HTTPException(400, { message: 'invalid_json' });
  }
}

function text(value: unknown, min: number, max: number) {
  const normalized = typeof value === 'string' ? value.trim() : '';
  return normalized.length >= min && normalized.length <= max ? normalized : null;
}

function optionalText(value: unknown, max: number) {
  if (value === undefined || value === null) return '';
  const normalized = typeof value === 'string' ? value.trim() : '';
  return normalized.length <= max ? normalized : null;
}

function integer(value: unknown, min: number, max: number) {
  const parsed = typeof value === 'number' ? value : Number(String(value ?? '0'));
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

function safeHttpUrl(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

async function digestHex(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
}

function imageType(bytes: Uint8Array) {
  if (bytes.length >= 10) {
    const signature = String.fromCharCode(...bytes.slice(0, 6));
    if (signature === 'GIF87a' || signature === 'GIF89a') {
      const width = bytes[6] | (bytes[7] << 8);
      const height = bytes[8] | (bytes[9] << 8);
      return width && height ? { extension: 'gif', contentType: 'image/gif', width, height } : null;
    }
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    let offset = 2;
    while (offset + 8 < bytes.length) {
      if (bytes[offset] !== 0xff) { offset += 1; continue; }
      const marker = bytes[offset + 1];
      if (marker === 0xd8 || marker === 0xd9) { offset += 2; continue; }
      const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
      if (length < 2 || offset + 2 + length > bytes.length) break;
      if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
        const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
        const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
        return width && height ? { extension: 'jpg', contentType: 'image/jpeg', width, height } : null;
      }
      offset += 2 + length;
    }
    return null;
  }
  if (bytes.length >= 8 && [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((value,index)=>bytes[index]===value)) {
    if (bytes.length < 24) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16);
    const height = view.getUint32(20);
    return width && height ? { extension: 'png', contentType: 'image/png', width, height } : null;
  }
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP') {
    const chunk = String.fromCharCode(...bytes.slice(12, 16));
    let width = 0;
    let height = 0;
    if (chunk === 'VP8X' && bytes.length >= 30) {
      width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16);
      height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16);
    } else if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
      width = 1 + bytes[21] + ((bytes[22] & 0x3f) << 8);
      height = 1 + ((bytes[22] >> 6) | (bytes[23] << 2) | ((bytes[24] & 0x0f) << 10));
    } else if (chunk === 'VP8 ' && bytes.length >= 30
      && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
    }
    return width && height ? { extension: 'webp', contentType: 'image/webp', width, height } : null;
  }
  return null;
}

const worker = Object.assign(app, {
  scheduled(_controller: ScheduledController, env: AppEnv['Bindings'], ctx: ExecutionContext) {
    ctx.waitUntil(runMaintenance(env, 'scheduled'));
  },
});

export default worker;
