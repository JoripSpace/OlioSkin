import { siteConfig } from "../site-config.ts";

export const adminProductKinds = [
  { key: 'physical', label: '배송 상품', description: '교재나 굿즈처럼 배송이 필요한 상품' },
  { key: 'digital', label: '다운로드 상품', description: 'PDF 교재나 학습 자료처럼 구매 후 내려받는 파일' },
  { key: 'service', label: '서비스', description: '상담이나 첨삭처럼 배송 없이 제공하는 서비스' },
  { key: 'booking', label: '예약 상품', description: '체험·수업·객실처럼 날짜와 회차를 골라 예약하는 상품' },
  { key: 'vod', label: '강의' },
] as const;

export const configurableProductMenus = adminProductKinds.filter(kind => kind.key !== 'vod');
export const defaultProductMenuTypes = configurableProductMenus.map(kind => kind.key);
export const productMenuSettingKey = 'admin_product_menu_types';

export function parseProductMenuTypes(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some(type => !configurableProductMenus.some(kind => kind.key === type))) return null;
  return defaultProductMenuTypes.filter(type => value.includes(type));
}

export function parseStoredProductMenuTypes(raw: string | null | undefined): readonly string[] {
  if (!raw) return defaultProductMenuTypes;
  try {
    return parseProductMenuTypes(JSON.parse(raw)) ?? defaultProductMenuTypes;
  } catch {
    return defaultProductMenuTypes;
  }
}

export async function readProductMenuTypes(db: D1Database): Promise<readonly string[]> {
  const row = await db.prepare('SELECT setting_value FROM site_settings WHERE setting_key=?')
    .bind(productMenuSettingKey).first<{ setting_value: string }>();
  return parseStoredProductMenuTypes(row?.setting_value);
}

export function productCatalogHref(type: string) {
  return '/admin/shop?type=' + encodeURIComponent(type);
}

export function productCategoriesHref(type: string) {
  return '/admin/shop/categories?type=' + encodeURIComponent(type);
}

export const courseCatalogHref = productCatalogHref('vod');
export const coursePassListHref = '/admin/shop/passes';
export function coursePassHref(id = 'new') {
  return coursePassListHref + '/' + encodeURIComponent(id);
}

export function courseCatalogEditorHref(courseId: string) {
  return '/admin/lms/courses/' + encodeURIComponent(courseId) + '?from=shop';
}

export const courseCatalogCreateHref = courseCatalogEditorHref('new');
export const freeCourseCatalogCreateHref = courseCatalogCreateHref + '&access=free';

export function productRegistrationHref(type: string) {
  return type === 'vod' ? courseCatalogCreateHref : '/admin/shop/products/new?type=' + encodeURIComponent(type);
}

export type AdminModuleGroup =
  | "overview"
  | "customers"
  | "content"
  | "commerce"
  | "learning"
  | "system";

export type AdminModule = {
  id: string;
  label: string;
  description: string;
  group: AdminModuleGroup;
  adminHref?: string;
  enabled: boolean;
};

export type AdminNavigationChild = {
  label: string;
  href: string;
  match: string;
  moduleId: string;
  kind?: "link" | "section" | "subsection";
  nested?: boolean;
  boardFilter?: string;
  catalogType?: string;
  exact?: boolean;
  status?: string;
  group?: string;
  countKey?: string;
  countTone?: "neutral" | "progress" | "warning" | "danger";
};

export const adminLandingSettingKey = 'admin_landing_page';

export type AdminLandingPageOption = {
  id: string;
  moduleId: string;
  label: string;
  href: string;
  productType?: string;
  legacy?: boolean;
};

export const adminLandingPages: readonly AdminLandingPageOption[] = [
  { id: 'shop-home', moduleId: 'shop', label: '운영 홈', href: '/admin/shop/dashboard' },
  { id: 'booking-products', moduleId: 'shop', productType: 'booking', label: '예약 상품', href: '/admin/shop?type=booking' },
  { id: 'booking-schedule', moduleId: 'shop', productType: 'booking', label: '예약 현황', href: '/admin/shop/bookings/schedule' },
  { id: 'physical-products', moduleId: 'shop', productType: 'physical', label: '배송 상품', href: '/admin/shop?type=physical' },
  { id: 'digital-products', moduleId: 'shop', productType: 'digital', label: '디지털 상품', href: '/admin/shop?type=digital' },
  { id: 'service-products', moduleId: 'shop', productType: 'service', label: '서비스', href: '/admin/shop?type=service' },
  { id: 'orders', moduleId: 'shop', label: '주문 관리', href: '/admin/shop/orders' },
  { id: 'payments', moduleId: 'shop', label: '결제 설정', href: '/admin/shop/payments' },
  { id: 'courses', moduleId: 'lms', label: '강의 목록', href: '/admin/lms' },
  { id: 'students', moduleId: 'lms', label: '수강생 관리', href: '/admin/lms/learning' },
  { id: 'posts', moduleId: 'posts', label: '게시글 관리', href: '/admin/posts' },
  { id: 'boards', moduleId: 'posts', label: '게시판 관리', href: '/admin/boards' },
  { id: 'members', moduleId: 'users', label: '회원 목록', href: '/admin/users' },
  { id: 'forms', moduleId: 'forms', label: '신청 접수', href: '/admin/forms' },
  { id: 'inquiries', moduleId: 'inquiries', label: '고객 문의', href: '/admin/inquiries' },
  { id: 'media', moduleId: 'media', label: '미디어 목록', href: '/admin/media' },
  { id: 'settings', moduleId: 'settings', label: '기본 설정', href: '/admin/settings' },
  { id: 'dashboard', moduleId: 'dashboard', label: '대시보드', href: '/admin/dashboard', legacy: true },
];

export function isAdminLandingPageAvailable(
  page: AdminLandingPageOption,
  enabledIds: ReadonlySet<string>,
  productMenuTypes: readonly string[] = defaultProductMenuTypes,
) {
  if (page.legacy) return false;
  if (!enabledIds.has(page.moduleId)) return false;
  if (page.productType && !productMenuTypes.includes(page.productType)) return false;
  return true;
}

export const adminSettingsSections = [
  { id: "general", label: "기본 설정", href: "/admin/settings", description: "관리자 첫 페이지와 연락처를 설정합니다." },
  { id: "language", label: "언어 설정", href: "/admin/settings/language", description: "관리자 화면에 표시할 언어를 선택합니다." },
  { id: "contact", label: "상담 채널", href: "/admin/settings/contact", description: "카카오톡과 방문 안내" },
  { id: "media", label: "미디어 설정", href: "/admin/settings/media", description: "업로드 형식, 최적화와 파일 제한" },
  { id: "captcha", label: "보안 설정", href: "/admin/settings/captcha", description: "ALTCHA 적용 구간과 검증 방식을 설정합니다." },
] as const;

export type AdminNavigationItem = {
  id: string;
  label: string;
  href: string;
  match: string;
  moduleId: string;
  dividerBefore?: boolean;
  children?: AdminNavigationChild[];
};

export function formatAdminNavCount(value: unknown) {
  const numeric = Number(value);
  const count = Number.isFinite(numeric) ? Math.max(0, Math.trunc(numeric)) : 0;
  return count > 99 ? "99+" : String(count);
}

export function buildShopNavCounts(row: Record<string, unknown> | null | undefined): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const [key, value] of Object.entries(row ?? {})) {
    const numeric = Number(value);
    counts[key] = Number.isFinite(numeric) ? Math.max(0, Math.trunc(numeric)) : 0;
  }
  const count = (key: string) => counts[key] ?? 0;
  return {
    ...counts,
    all: count("all_orders"),
    delivery_completed: count("delivered") + count("completed"),
    cancel_group: count("cancel_requested") + count("cancelled"),
    return_group: count("return_requested") + count("return_in_progress") + count("returned"),
    exchange_group: count("exchange_requested") + count("exchange_in_progress") + count("exchanged"),
    refund_group: count("refund_requested") + count("refund_completed"),
    actionable:
      count("payment_review") +
      count("paid") +
      count("pre_shipping") +
      count("cancel_requested") +
      count("return_requested") +
      count("exchange_requested") +
      count("refund_requested") +
      count("failed"),
  };
}

export function buildInquiryNavCounts(row: Record<string, unknown> | null | undefined): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const [key, value] of Object.entries(row ?? {})) {
    const numeric = Number(value);
    counts[key] = Number.isFinite(numeric) ? Math.max(0, Math.trunc(numeric)) : 0;
  }
  const count = (key: string) => counts[key] ?? 0;
  return {
    ...counts,
    inquiry_all: count("all_inquiries"),
    inquiry_received: count("received"),
    inquiry_reviewing: count("reviewing"),
    inquiry_replied: count("replied"),
    inquiry_closed: count("closed"),
    inquiry_actionable: count("received") + count("reviewing"),
  };
}

export const adminModuleGroups: Array<{ id: AdminModuleGroup; label: string }> =
  [
    { id: "overview", label: "운영" },
    { id: "customers", label: "고객" },
    { id: "content", label: "콘텐츠" },
    { id: "commerce", label: "판매 관리" },
    { id: "learning", label: "교육" },
    { id: "system", label: "시스템" },
  ];

// 실제 업무 기능을 1차 메뉴로 노출한다. moduleId는 기존 기능 구성과 권한의 기준을 그대로 사용한다.
export const adminNavigation: AdminNavigationItem[] = [
  {id:"forms",label:"신청 접수",href:"/admin/forms",match:"/admin/forms",moduleId:"forms"},
  {
    id: "posts",
    label: "게시글 관리",
    href: "/admin/posts",
    match: "/admin/posts",
    moduleId: "posts",
    children: [{ label: "전체 글 목록", href: "/admin/posts", match: "/admin/posts", moduleId: "posts", boardFilter: "" }],
  },
  {
    id: "boards",
    label: "게시판 관리",
    href: "/admin/boards",
    match: "/admin/boards",
    moduleId: "posts",
    dividerBefore: true,
    children: [
      {
        label: "게시판 목록",
        href: "/admin/boards",
        match: "/admin/boards",
        moduleId: "posts",
      },
      {
        label: "댓글 목록",
        href: "/admin/comments",
        match: "/admin/comments",
        moduleId: "posts",
      },
    ],
  },
  {
    id: "media",
    label: "미디어",
    href: "/admin/media",
    match: "/admin/media",
    moduleId: "media",
    children: [
      {
        label: "미디어 목록",
        href: "/admin/media",
        match: "/admin/media",
        moduleId: "media",
      },
      { label: "미디어 설정", href: "/admin/settings/media", match: "/admin/settings/media", moduleId: "settings", exact: true },
    ],
  },
  {
    id: "users",
    label: "회원",
    href: "/admin/users",
    match: "/admin/users",
    moduleId: "users",
    dividerBefore: true,
    children: [
      {
        label: "회원 목록",
        href: "/admin/users",
        match: "/admin/users",
        moduleId: "users",
      },
      {
        label: "회원 설정",
        href: "/admin/users/settings",
        match: "/admin/users/settings",
        moduleId: "users",
      },
    ],
  },
  {
    id: "inquiries",
    label: "고객 문의",
    href: "/admin/inquiries",
    match: "/admin/inquiries",
    moduleId: "inquiries",
    children: [
      {
        label: "전체 문의",
        href: "/admin/inquiries",
        match: "/admin/inquiries",
        moduleId: "inquiries",
        exact: true,
        countKey: "inquiry_all",
      },
      {
        label: "신규 접수",
        href: "/admin/inquiries?status=received",
        match: "/admin/inquiries",
        moduleId: "inquiries",
        status: "received",
        countKey: "inquiry_received",
        countTone: "danger",
      },
      {
        label: "검토 중",
        href: "/admin/inquiries?status=reviewing",
        match: "/admin/inquiries",
        moduleId: "inquiries",
        status: "reviewing",
        countKey: "inquiry_reviewing",
        countTone: "progress",
      },
      {
        label: "답변 완료",
        href: "/admin/inquiries?status=replied",
        match: "/admin/inquiries",
        moduleId: "inquiries",
        status: "replied",
        countKey: "inquiry_replied",
      },
      {
        label: "종결",
        href: "/admin/inquiries?status=closed",
        match: "/admin/inquiries",
        moduleId: "inquiries",
        status: "closed",
        countKey: "inquiry_closed",
      },
      {
        label: "문의 설정",
        href: "/admin/inquiries/settings",
        match: "/admin/inquiries/settings",
        moduleId: "settings",
      },
    ],
  },
  {
    id: "shop",
    label: "판매 관리",
    href: "/admin/shop",
    match: "/admin/shop",
    moduleId: "shop",
    dividerBefore: true,
    children: [
      {
        label: "쇼핑몰 홈",
        href: "/admin/shop/dashboard",
        match: "/admin/shop/dashboard",
        moduleId: "shop",
      },
      {
        kind: "section",
        label: "상품 관리",
        href: "",
        match: "",
        moduleId: "shop",
      },
      {
        label: "상품 목록",
        href: "/admin/shop",
        match: "/admin/shop",
        moduleId: "shop",
        nested: true,
        exact: true,
      },
      {
        label: "카테고리",
        href: "/admin/shop/categories",
        match: "/admin/shop/categories",
        moduleId: "shop",
        nested: true,
      },
      {
        label: "옵션",
        href: "/admin/shop/variants",
        match: "/admin/shop/variants",
        moduleId: "shop",
        nested: true,
      },
      {
        label: "재고 관리",
        href: "/admin/shop/inventory",
        match: "/admin/shop/inventory",
        moduleId: "shop",
        nested: true,
        countKey: "low_stock",
        countTone: "warning",
      },
      {
        kind: "section",
        label: "주문 관리",
        href: "",
        match: "",
        moduleId: "shop",
        countKey: "actionable",
        countTone: "danger",
      },
      {
        label: "전체 주문",
        href: "/admin/shop/orders",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        exact: true,
        countKey: "all",
      },
      { label: "수동 주문 등록", href: "/admin/shop/orders/new", match: "/admin/shop/orders/new", moduleId: "shop" },
      {
        label: "신규 주문",
        href: "/admin/shop/orders?status=paid",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        status: "paid",
        countKey: "paid",
        countTone: "progress",
      },
      {
        label: "결제 확인",
        href: "/admin/shop/orders?status=payment_review",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        status: "payment_review",
        countKey: "payment_review",
        countTone: "danger",
      },
      {
        label: "결제 대기",
        href: "/admin/shop/orders?status=pending_payment",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        status: "pending_payment",
        countKey: "pending_payment",
      },
      {
        label: "배송 전",
        href: "/admin/shop/orders?group=pre_shipping",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        group: "pre_shipping",
        countKey: "pre_shipping",
        countTone: "progress",
      },
      {
        label: "배송 중",
        href: "/admin/shop/orders?status=shipped",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        status: "shipped",
        countKey: "shipped",
      },
      {
        label: "배송 완료",
        href: "/admin/shop/orders?group=delivery_completed",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        group: "delivery_completed",
        countKey: "delivery_completed",
      },
      {
        label: "취소",
        href: "/admin/shop/orders?group=cancel",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        group: "cancel",
        countKey: "cancel_group",
        countTone: "danger",
      },
      {
        label: "반품",
        href: "/admin/shop/orders?group=return",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        group: "return",
        countKey: "return_group",
        countTone: "danger",
      },
      {
        label: "교환",
        href: "/admin/shop/orders?group=exchange",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        group: "exchange",
        countKey: "exchange_group",
        countTone: "danger",
      },
      {
        label: "환불",
        href: "/admin/shop/refunds",
        match: "/admin/shop/refunds",
        moduleId: "shop",
        nested: true,
        countKey: "refund_group",
        countTone: "danger",
      },
      {
        label: "결제 실패",
        href: "/admin/shop/orders?status=failed",
        match: "/admin/shop/orders",
        moduleId: "shop",
        nested: true,
        status: "failed",
        countKey: "failed",
        countTone: "danger",
      },
      {
        kind: "section",
        label: "쇼핑몰 설정",
        href: "",
        match: "",
        moduleId: "shop",
      },
      {
        label: "결제·PG",
        href: "/admin/shop/payments",
        match: "/admin/shop/payments",
        moduleId: "shop",
        nested: true,
      },
      {
        label: "배송 설정",
        href: "/admin/shop/shipping",
        match: "/admin/shop/shipping",
        moduleId: "shop",
        nested: true,
      },
      {
        label: "세금·증빙",
        href: "/admin/shop/taxes",
        match: "/admin/shop/taxes",
        moduleId: "shop",
        nested: true,
      },
      {
        label: "쇼핑몰 설정",
        href: "/admin/shop/settings",
        match: "/admin/shop/settings",
        moduleId: "shop",
        nested: true,
      },
    ],
  },
  {
    id: "lms",
    label: "강의 관리",
    href: "/admin/lms",
    match: "/admin/lms",
    moduleId: "lms",
    dividerBefore: true,
    children: [
      {
        label: "강의·판매",
        href: "/admin/lms",
        match: "/admin/lms",
        moduleId: "lms",
      },
      { label: "수강 권한 관리", href: "/admin/lms/access", match: "/admin/lms/access", moduleId: "lms" },
      {
        label: "수강 현황",
        href: "/admin/lms/enrollments",
        match: "/admin/lms/enrollments",
        moduleId: "lms",
      },
      { label: "학습 현황", href: "/admin/lms/learning", match: "/admin/lms/learning", moduleId: "lms" },
    ],
  },
  {
    id: "settings",
    label: "설정",
    href: "/admin/settings",
    match: "/admin/settings",
    moduleId: "settings",
    children: [
      ...adminSettingsSections.filter(({ id }) => id !== "media").map(({ id, label, href }) => ({
        label,
        href,
        match: href,
        moduleId: "settings",
        exact: true,
      })),
      { label: "운영 상태", href: "/admin/operations", match: "/admin/operations", moduleId: "operations" },
      { label: "기능 구성", href: "/admin/modules", match: "/admin/modules", moduleId: "modules" },
    ],
  },
];

// 사이트별 템플릿에서는 enabled만 바꿔 같은 관리자 셸을 재사용한다.
const enabledModuleIds = new Set(normalizeModuleIds(siteConfig.modules));

const moduleDependencies: Record<string, readonly string[]> = {
  shop: ["media"],
  lms: ["users"],
};

const moduleCatalog: Array<Omit<AdminModule, "enabled">> = [
  {id:"forms",label:"신청 접수",description:"상담·행사 양식, 신청자와 처리 이력",group:"customers",adminHref:"/admin/forms"},
  {
    id: "dashboard",
    label: "대시보드",
    description: "운영 현황과 우선 처리 업무",
    group: "overview",
    adminHref: "/admin",
  },
  {
    id: "users",
    label: "회원 관리",
    description: "회원, 프로필, 상태와 권한",
    group: "customers",
    adminHref: "/admin/users",
  },
  {
    id: "inquiries",
    label: "문의 관리",
    description: "문의 접수, 답변과 처리 이력",
    group: "customers",
    adminHref: "/admin/inquiries",
  },
  {
    id: "cases",
    label: "상담사례",
    description: "익명화된 상담사례 발행",
    group: "content",
    adminHref: "/admin/cases",
  },
  {
    id: "faqs",
    label: "FAQ",
    description: "자주 묻는 질문과 답변",
    group: "content",
    adminHref: "/admin/content?type=faq",
  },
  {
    id: "posts",
    label: "게시판",
    description: "게시판·게시글과 댓글",
    group: "content",
    adminHref: "/admin/boards",
  },
  {
    id: "shop",
    label: "판매 관리",
    description: "상품, 재고, 주문, 결제와 환불",
    group: "commerce",
    adminHref: "/admin/shop",
  },
  {
    id: "lms",
    label: "강의 관리",
    description: "강의, 차시, 수강과 진도",
    group: "learning",
    adminHref: "/admin/lms",
  },
  {
    id: "media",
    label: "미디어",
    description: "이미지와 첨부파일 보관함",
    group: "system",
    adminHref: "/admin/media",
  },
  {
    id: "operations",
    label: "운영 상태",
    description: "실패 이벤트와 정기 정리 작업",
    group: "system",
    adminHref: "/admin/operations",
  },
  {
    id: "modules",
    label: "기능 구성",
    description: "사이트에서 사용하는 기능 모듈",
    group: "system",
    adminHref: "/admin/modules",
  },
  {
    id: "settings",
    label: "설정",
    description: "사이트 정보와 운영 설정",
    group: "system",
    adminHref: "/admin/settings",
  },
];

export const adminModules: AdminModule[] = moduleCatalog.map((module) => ({
  ...module,
  enabled: enabledModuleIds.has(module.id),
}));

export const fixedAdminModules = ['dashboard', 'modules', 'settings'] as const;
export const retainedAdminModules = ['cases', 'faqs', 'audit'] as const;

export function moduleRequirements(id: string) {
  return Object.hasOwn(moduleDependencies, id) ? moduleDependencies[id] : [];
}

export function moduleLabel(id: string) {
  return adminModules.find(module => module.id === id)?.label ?? id;
}

export function moduleConfigurationMessage(errors: string[]) {
  const missing = errors.filter(error => error.startsWith('missing_dependency:'));
  if (!missing.length) return '기능 목록이 변경되었습니다. 페이지를 새로고침한 뒤 다시 저장해 주세요.';
  return missing.map(error => {
    const [, id, dependency] = error.split(':');
    return `‘${moduleLabel(id)}’에 ‘${moduleLabel(dependency)}’ 기능이 필요합니다.`;
  }).join(' ');
}

export function normalizeModuleIds(ids: readonly string[]) {
  // Old configurations can still contain the retired purchase enrollment switch.
  return ids.filter(id => id !== 'shop-lms');
}

export function validateModuleConfiguration(moduleIds: readonly string[]) {
  const selected = new Set(normalizeModuleIds(moduleIds));
  const known = new Set([...moduleCatalog.map((module) => module.id), "audit"]);
  const errors: string[] = [];
  for (const id of selected) {
    if (!known.has(id))
      errors.push(`unknown_module:${id}`);
    for (const dependency of moduleRequirements(id)) {
      if (!selected.has(dependency))
        errors.push(`missing_dependency:${id}:${dependency}`);
    }
  }
  return errors;
}

const moduleConfigurationErrors = validateModuleConfiguration(
  siteConfig.modules,
);
if (moduleConfigurationErrors.length) {
  throw new Error(
    `invalid_module_configuration:${moduleConfigurationErrors.join(",")}`,
  );
}

export function enabledAdminModules() {
  return adminModules.filter((module) => module.enabled && module.adminHref);
}

export function moduleIsEnabled(id: string) {
  return enabledModuleIds.has(id);
}

export async function readEnabledModuleIds(db?: D1Database) {
  if (!db) return new Set(enabledModuleIds);
  const row = await db
    .prepare(
      "SELECT setting_value FROM site_settings WHERE setting_key='enabled_modules'",
    )
    .first<{ setting_value: string }>();
  if (!row) return new Set(enabledModuleIds);
  try {
    const value = JSON.parse(row.setting_value);
    if (
      !Array.isArray(value) ||
      value.some((item) => typeof item !== "string")
    ) {
      return new Set(enabledModuleIds);
    }
    const selected = normalizeModuleIds(value);
    return validateModuleConfiguration(selected).length
      ? new Set(enabledModuleIds)
      : new Set<string>(selected);
  } catch {
    return new Set(enabledModuleIds);
  }
}

export async function moduleIsEnabledFor(db: D1Database, id: string) {
  return (await readEnabledModuleIds(db)).has(id);
}
