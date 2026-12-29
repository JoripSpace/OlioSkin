import { readBatch } from '../../admin/read-batch.ts';
import { courseFreeConfirm, courseStatusLabels } from '../lms/sales.ts';
import { courseTitleWithPasses, coursePassNamesSql } from './course-passes.ts';
import { tAdmin, adminHtml as html, withAdminLocale, formatAdminWon } from '../../admin/locale.ts';
import { registerInventoryPage } from './inventory-admin.ts';
import { attachDigitalUpload, digitalFileRequiredMessage, digitalProductFields, digitalSaleBlocked, digitalSaleNeedsFile, digitalUpload, registerDigitalAdminApi } from './digital.ts';
import { registerCommerceAdminPages, registerCommerceAdminApi } from './commerce-admin.ts';
import { Hono, type Context } from "hono";

import { bodyLimit } from 'hono/body-limit';
import { categoryOptionsQuery, type ProductCategoryOption, categoryIdsExist, categoryScope, readProductCategoryOptions } from './categories.ts';
import { bookingDetailsStatement, bookingFieldsSection } from './booking/admin-fields.ts';
import { normalizePhone, readBookingDetails, type BookingDetails } from './booking/domain.ts';
import { expireBookingOrders } from './booking/service.ts';
import { availableOrderActions, bulkOrders, orderActions } from '../../admin/shop/order-bulk.ts';
import { sharedProductsSql } from './booking/sql.ts';
import { orderTypes, orderShortcuts, parseOrderFilters } from '../../admin/shop/order-filters.ts';
import { parseStoredProductMenuTypes, productMenuSettingKey } from '../../admin/modules.ts';
import { loadBookingOrderPanel, renderBookingOrderPanel } from './booking/admin.ts';
import { adminProductKinds, courseCatalogCreateHref, courseCatalogEditorHref, freeCourseCatalogCreateHref, coursePassHref, coursePassListHref, productCatalogHref, productCategoriesHref, productRegistrationHref } from '../../admin/modules.ts';
import { auditFor } from "../../admin/audit.ts";
import {
  requireApiPermission,
  requireEnabledModule,
  requireModulePage,
  requirePagePermission,
} from "../../admin/access.ts";
import { richTextLength, sanitizeRichText } from "../posts/rich-text.ts";
import { coursePassHasUnavailableCourses, registerCoursePassApi, registerCoursePassPages } from './course-passes.ts';
import { syncMediaUsage } from "../../admin/media.ts";
import { hasPermission } from "../../admin/permissions.ts";
import {
  integerValue,
  optionalTextValue,
  readJson,
  requiredText,
  slugValue,
} from "../../lib/validation.ts";
import { decryptJson, hashOpaqueToken, randomHex } from "../../security.ts";
import {
  adminLayout,
  adminListFilters,
  adminListHeading,
  adminListStatus,
  adminCreateDrawer,
  adminCreateDrawerHref,
  adminDrawerActions,
  adminOrderControls,
  adminOrderHelp,
  adminOrderToggle,
  adminSearchField,
  adminSearchControls,
  formatDate,
  pagination,
  featuredImageField,
  richDocumentEditor,
  adminViewOnSiteLink,
} from "../../admin/ui.ts";
import type { AppEnv } from "../../types.ts";
import {
  orderStatusGroupTabs,
  orderStatusGroups,
  orderStatusLabels,
  paymentProviderLabel,
  paymentStatusLabel,
  refundStatusLabels,
  type OrderStatus,
  type OrderStatusGroup,
} from "./domain.ts";
import {
  bookingExpiredMessage,
  processPaymentWebhook,
  requestRefund,
  transitionOrder,
} from "./service.ts";
import { processCommerceAccessOutbox } from "./entitlements.ts";
import { ensureShopDatabaseInvariants } from "./schema.ts";
import {
  readShopSettings,
  shopSettingKeys,
  type ShopSettings,
} from "./settings.ts";

type ProductRow = {
  id: string;
  course_count?: number;
  is_pass?: number;
  pass_names?: string;
  sku: string | null;
  slug: string;
  name: string;
  description: string;
  price: number;
  compare_at_price: number | null;
  stock_quantity: number;
  reserved_quantity: number;
  status: "draft" | "active" | "archived";
  image_key: string | null;
  product_type: string;
  catalog_type?: string;
  digital_file_id?:string|null;
  digital_file_name?:string;
  digital_duration_days?:number|null;
  course_only?:number;
  course_id?:string|null;
  course_status?:string|null;
  lesson_count?: number;
  course_access_type?:string;
  requires_shipping: number;
  shipping_class: string;
  weight_grams: number | null;
  length_mm: number | null;
  width_mm: number | null;
  height_mm: number | null;
  seo_title: string;
  seo_description: string;
  tags_json: string;
  created_at: number;
  updated_at: number;
};
type OrderRow = {
  id: string;
  order_number: string;
  workflow_status: OrderStatus;
  total_amount: number;
  created_at: number;
  item_count: number;
  item_preview?: string;
  requires_shipping?: number;
  user_id?: string | null;
  user_email?: string | null;
  /** 비회원 주문(예약 포함)의 주문자 이름. 목록 화면에서 암호화된 주문 정보를 풀어 채운다. */
  customer_name?: string | null;
  booking_slot?: string | null;
  booking_attendance?: string | null;
  provider: string;
  payment_status: string;
  refund_pending_amount: number;
};
type OrderItemRow = {
  requires_shipping?:number;
  catalog_type?: string | null;
  has_course?: number;
  has_digital?: number;
  product_name: string;
  product_sku: string | null;
  unit_price: number;
  quantity: number;
};
type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string;
  enabled: number;
  sort_order: number;
  product_count?: number;
};
type OrderNoteRow = {
  id: string;
  visibility: "internal" | "customer";
  body: string;
  author_id: string;
  created_at: number;
};
const catalogTypes: Record<string,string> = Object.fromEntries(adminProductKinds.map(kind => [kind.key, kind.label]));
const catalogOrderKey = 'admin_catalog_order';
const catalogRowKey = (item: Pick<ProductRow, 'id' | 'course_only'>) => (item.course_only ? 'course:' : 'product:') + item.id;
const catalogSql = (learningEnabled: boolean) => `
  SELECT p.id,p.sku,p.slug,p.name,p.description,p.price,p.stock_quantity,p.reserved_quantity,p.status,p.image_key,p.created_at,p.updated_at,
    CASE WHEN p.catalog_type='service' AND EXISTS(SELECT 1 FROM product_booking_details bd WHERE bd.product_id=p.id) THEN 'booking' ELSE p.catalog_type END catalog_type,
    0 course_only,${learningEnabled ? 'linked_course.access_type' : 'NULL'} course_access_type,0 lesson_count,'product:'||p.id row_key,
    (SELECT COUNT(*) FROM course_products cp WHERE cp.product_id=p.id) course_count,COALESCE(v.is_pass,0) is_pass,
    ${learningEnabled ? `CASE WHEN p.catalog_type='vod' AND COALESCE(v.is_pass,0)=0 THEN ${coursePassNamesSql('SELECT link.course_id FROM course_products link WHERE link.product_id=p.id')} ELSE '[]' END` : "'[]'"} pass_names,
    ${learningEnabled ? 'linked_course.id' : 'NULL'} course_id,${learningEnabled ? 'linked_course.status' : 'NULL'} course_status
    FROM products p LEFT JOIN product_vod_details v ON v.product_id=p.id
  ${learningEnabled ? `LEFT JOIN courses linked_course ON p.catalog_type='vod' AND COALESCE(v.is_pass,0)=0
    AND linked_course.id=(SELECT CASE WHEN COUNT(*)=1 THEN MIN(cp.course_id) END FROM course_products cp WHERE cp.product_id=p.id)
  UNION ALL SELECT c.id,NULL,c.slug,c.title,c.description,0,0,0,CASE c.status WHEN 'published' THEN 'active' WHEN 'archived' THEN 'archived' ELSE 'draft' END,c.image_key,c.created_at,c.updated_at,'vod',1,c.access_type,
    (SELECT count(*) FROM lessons l WHERE l.course_id=c.id),'course:'||c.id,0,0,${coursePassNamesSql('c.id')},c.id,c.status FROM courses c WHERE NOT EXISTS(
      SELECT 1 FROM course_products cp LEFT JOIN product_vod_details v ON v.product_id=cp.product_id
      WHERE cp.course_id=c.id AND COALESCE(v.is_pass,0)=0)` : ''}`;
const catalogOrderJoin = `LEFT JOIN json_each(?) AS positions ON positions.value=catalog.row_key`;
const catalogOrderBy = 'ORDER BY positions.key IS NULL,positions.key,catalog.created_at DESC,catalog.id,catalog.row_key';
const readCatalogOrder = (db: D1Database) => db.prepare('SELECT setting_value FROM site_settings WHERE setting_key=?').bind(catalogOrderKey).first<string>('setting_value');
type ProductCourseLink = { id: string; title: string; product_count: number };
// A course row without its own sale product is either sold through a course pass or free.
const coursePassOnly = (item: ProductRow) => Boolean(item.course_only && item.course_access_type === 'paid' && item.pass_names && item.pass_names !== '[]');
const courseBecomesFree = (item: ProductRow) => Boolean(item.course_only && item.course_access_type === 'paid' && !coursePassOnly(item));
const productEditHref = (item: ProductRow) => item.course_only
  ? courseCatalogEditorHref(item.id)
  : `/admin/shop/products/${encodeURIComponent(item.id)}?type=${item.catalog_type || 'physical'}`;
const productStatusLabels = {
  draft: "판매 준비",
  active: "판매 중",
  archived: "판매 종료",
} as const;
// Physical goods and plain services sell from a counted quantity; booking, download and VOD products do not.
const stockTracked = (catalogType?: string) => !catalogType || catalogType === 'physical' || catalogType === 'service';
const won = formatAdminWon;

type ShopFilters = {
  enabledTypes?: readonly string[];
  visit?: boolean;
  slot?: { product: string; time: string };
  slotNames?: string;
  canAddOrder?: boolean;
  catalogType?: string;
  learningEnabled?: boolean;
  canManageShop?: boolean;
  canFulfillOrders?: boolean;
  canManageCourses?: boolean;
  search?: string;
  status?: string;
  group?: OrderStatusGroup | "";
  from?: string;
  to?: string;
  catalogQuery?: Record<string,string>;
  passList?: boolean;
  categories?: {id:string;name:string}[];
  created?: boolean;
};

function catalogControls(filters: ShopFilters) {
  const queries = filters.catalogQuery ?? {};
  const choices = [
    ['type','상품 유형',Object.entries(catalogTypes).filter(([key])=>key!=='vod'||filters.learningEnabled!==false)],
    ['sale','판매 상태',Object.entries(productStatusLabels)],
    ['category','카테고리',(filters.categories??[]).map(item=>[item.id,item.name])],
    ['sort','정렬',[['updated','최근 수정순'],['price_asc','가격 낮은 순'],['price_desc','가격 높은 순']]],
    ['stock','재고',[['out','품절'],['low','재고 부족']]],
  ] as const;
  const select = (key: string, label: string, items: readonly (readonly string[])[]) => html`
    <select name="${key}" aria-label="${tAdmin(label)}"><option value="">${tAdmin(label)} · ${key==='sort'?tAdmin('목록 순서'):tAdmin('전체')}</option>
      ${items.map(([value,name])=>html`<option value="${value}"${value===queries[key]?html` selected`:''}>${key === 'category' ? name : tAdmin(name)}</option>`)}
    </select>`;
  if (filters.catalogType === 'vod') {
    const narrowed = Object.entries(queries).some(([key, value]) => key !== 'type' && value);
    const listHref = filters.passList ? coursePassListHref : productCatalogHref('vod');
    return adminListFilters(filters.passList ? coursePassListHref : '/admin/shop',
      adminSearchField('catalog-search',queries.q??'',tAdmin(filters.passList ? '수강권 이름, SKU 또는 주소' : '강의명, SKU 또는 주소'),tAdmin(filters.passList ? '수강권 검색' : '강의 검색')),
      html`${filters.passList ? '' : html`<input type="hidden" name="type" value="vod"/>`}
        ${queries.product ? html`<input type="hidden" name="product" value="${queries.product}"/>` : ''}
        ${filters.passList ? '' : select('status','상태',Object.entries(courseStatusLabels))}
        ${choices.slice(filters.passList ? 1 : 2,4).map(([key,label,items])=>select(key,label,items))}
        ${filters.passList ? '' : select('pass','수강권',[['included','수강권에 포함된 강의']])}`,
      narrowed ? listHref : '');
  }
  const selected = Object.entries(queries).filter(([key,value])=>value && key !== 'type');
  const resetHref = filters.catalogType ? productCatalogHref(filters.catalogType) : '/admin/shop';
  return html`<div class="catalog-controls">
    <form class="admin-list-filters catalog-filter-form" method="get" action="/admin/shop" data-admin-filters>
      ${filters.catalogType ? html`<input type="hidden" name="type" value="${filters.catalogType}"/>` : ''}
      ${queries.product?html`<input type="hidden" name="product" value="${queries.product}"/>`:''}
      <div class="catalog-filter-row">
        ${adminSearchControls(adminSearchField('catalog-search',queries.q??'',tAdmin('상품명, SKU 또는 주소'),tAdmin('상품 검색')))}
        ${choices.slice(filters.catalogType ? 1 : 0,4).map(([key,label,items])=>select(key,label,items))}
        ${!filters.catalogType || filters.catalogType === 'physical' ? select(...choices[4]) : ''}
      </div>
    </form>
    ${selected.length?html`<div class="catalog-applied" aria-label="적용된 필터">
      ${selected.map(([key,value])=>{
        const next=new URLSearchParams(queries);
        next.delete(key);
        const name=key==='product'?'방금 등록한 상품':choices.find(option=>option[0]===key)?.[2].find(option=>option[0]===value)?.[1]??value;
        return html`<a href="${'/admin/shop'+(next.size?'?'+next:'')}" aria-label="${name} 필터 지우기">${name} <span aria-hidden="true">×</span></a>`;
      })}
      <a class="catalog-clear" href="${resetHref}">초기화</a>
    </div>`:''}
  </div>`;
}

const orderSearchClause = `(instr(o.order_number,?)>0 OR instr(COALESCE(u.email,''),?)>0
  OR EXISTS (SELECT 1 FROM order_items searched WHERE searched.order_id=o.id AND instr(searched.product_name,?)>0))`;
/** 이름 검색 때 풀어 보는 최근 예약 주문 수 */
const bookingNameScanLimit = 500;
type CustomerSnapshot = { name?: unknown; depositor?: unknown };
const readSnapshot = (env: AppEnv['Bindings'], cipher: string) => decryptJson<CustomerSnapshot>(cipher, env.DATA_ENCRYPTION_KEY).catch(() => null);

/** 주문 검색 조건. 예약자 연락처는 저장된 해시로, 이름·입금자명은 최근 예약 주문의 암호화된 주문 정보를 풀어 찾는다. */
async function orderSearchFilter(env: AppEnv['Bindings'], search: string) {
  const digits = normalizePhone(search);
  const phone = digits.length >= 9 ? await hashOpaqueToken(digits, env.SESSION_HASH_SALT) : '';
  const { results } = await env.DB.prepare(`SELECT o.id,o.customer_snapshot_cipher FROM orders o WHERE o.customer_snapshot_cipher IS NOT NULL
    AND EXISTS(SELECT 1 FROM order_item_bookings b WHERE b.order_id=o.id) ORDER BY o.created_at DESC LIMIT ${bookingNameScanLimit}`).all<{ id: string; customer_snapshot_cipher: string }>();
  const needle = search.toLowerCase();
  const snapshots = await Promise.all(results.map(async row => ({ id: row.id, customer: await readSnapshot(env, row.customer_snapshot_cipher) })));
  const named = snapshots.filter(({ customer }) => [customer?.name, customer?.depositor].some(value => typeof value === 'string' && value.toLowerCase().includes(needle))).map(row => row.id);
  const clauses = [orderSearchClause, ...(phone ? ['EXISTS(SELECT 1 FROM order_item_bookings sb WHERE sb.order_id=o.id AND sb.phone_hash=?)'] : []), ...(named.length ? ['o.id IN (SELECT value FROM json_each(?))'] : [])];
  return { clause: `(${clauses.join(' OR ')})`, values: [search, search, search, ...(phone ? [phone] : []), ...(named.length ? [JSON.stringify(named)] : [])] };
}

/** 회원이 아닌 주문(예약 포함)은 암호화된 주문 정보에서 주문자 이름만 꺼내 목록에 보여 준다. */
function withCustomerNames(env: AppEnv['Bindings'], rows: Array<OrderRow & { customer_snapshot_cipher?: string | null }>): Promise<OrderRow[]> {
  return Promise.all(rows.map(async ({ customer_snapshot_cipher: cipher, ...row }) => {
    if (row.user_email || row.user_id || !cipher) return row;
    const customer = await readSnapshot(env, cipher);
    return { ...row, customer_name: typeof customer?.name === 'string' ? customer.name : null };
  }));
}

/** 예약 신청 목록에서 고를 수 있는 주문 상태(배송 단계 제외) */
const bookingOrderStatuses: OrderStatus[] = ['pending_payment', 'payment_review', 'paid', 'cancel_requested', 'cancelled', 'completed', 'partially_refunded', 'refunded'];

function orderListStatus(item: OrderRow) {
  if (item.refund_pending_amount > 0) return { label: '환불 처리 중', tone: 'pending' };
  if (item.workflow_status === 'pending_payment' && item.provider === 'manual' && item.payment_status === 'requested') {
    return { label: '입금 대기', tone: 'pending' };
  }
  if (item.booking_slot && item.workflow_status === 'completed') return { label:item.booking_attendance==='no_show'?'노쇼':'이용 완료', tone:'on' };
  const tone = ['paid', 'preparing', 'ready_to_ship', 'shipped', 'delivered', 'completed'].includes(item.workflow_status) ? 'on' : 'off';
  return { label: orderStatusLabels[item.workflow_status], tone };
}

function orderListState(item: OrderRow, href: string, canFulfill: boolean) {
  const current = orderListStatus(item);
  const choices: Record<string, string> = {};
  if (canFulfill && item.workflow_status === 'pending_payment') choices.cancelled = '주문 취소';
  if (canFulfill && item.requires_shipping && !item.refund_pending_amount) {
    if (item.workflow_status === 'paid') choices.preparing = '상품 준비 시작';
    if (['preparing', 'ready_to_ship'].includes(item.workflow_status)) choices.shipped = '운송장 등록';
    if (item.workflow_status === 'shipped') choices.completed = '배송 완료';
  }
  return adminListStatus(item.workflow_status, item.order_number, choices, '/api/admin/shop/orders/' + encodeURIComponent(item.id) + '/transition', {
    method: 'POST', currentLabel: current.label, tone: current.tone,
    links: { shipped: href + '#order-fulfillment' },
    confirm: { completed: '배송을 완료할까요?', cancelled: '결제 전 주문을 취소할까요?' },
  });
}

async function orderQuery(c: Context<AppEnv>) {
  const types = [...parseStoredProductMenuTypes(c.get('adminSettings')[productMenuSettingKey])];
  if (c.get('enabledModuleIds').has('lms')) types.push('vod');
  const { filters, clauses, values } = parseOrderFilters(c.req.query(), types);
  if (filters.search) {
    const match = await orderSearchFilter(c.env, filters.search);
    clauses.push(match.clause);
    values.push(...match.values);
  }
  return { filters, values, where: clauses.length ? ' WHERE ' + clauses.join(' AND ') : '' };
}

function orderParams(filters: ShopFilters) {
  const query = new URLSearchParams();
  if (filters.catalogType) query.set("type", filters.catalogType);
  if (filters.group) query.set("group", filters.group);
  if (filters.status) query.set("status", filters.status);
  if (filters.search) query.set('q', filters.search);
  if (filters.from) query.set('from', filters.from);
  if (filters.to) query.set('to', filters.to);
  if (filters.visit) query.set('dateBy', 'visit');
  if (filters.catalogType === 'booking' && filters.slot) {
    query.set('slotProduct', filters.slot.product);
    query.set('slotTime', filters.slot.time);
  }
  return query;
}

function orderListUrl(filters: ShopFilters) {
  const query = orderParams(filters);
  return `/admin/shop/orders${query.size ? `?${query.toString()}` : ""}`;
}

function orderTypeTabs(filters: ShopFilters) {
  const types = orderTypes.filter(([key]) => filters.enabledTypes?.includes(key));
  if (!types.length) return '';
  return html`<nav class="filter-chips order-type-tabs" aria-label="상품 유형">
    ${[['', '전체'], ...types].map(([type, label]) => {
      const active = (filters.catalogType ?? '') === type;
      const changeDate = filters.visit && type !== 'booking';
      const switchingShortcut = type !== filters.catalogType && orderShortcuts.some(([kind,status]) => kind === filters.catalogType && status === filters.status);
      const incompatible = switchingShortcut || type === 'booking' && (
        (filters.group && filters.group !== 'cancel') ||
        (filters.status && !bookingOrderStatuses.includes(filters.status as OrderStatus))
      );
      const href = orderListUrl({ ...filters, catalogType: type,
        ...(changeDate ? { visit: false, from: '', to: '' } : {}),
        ...(incompatible ? { status: '', group: '' } : {}),
      });
      return html`<a class="filter-chip ${active ? 'active' : ''}" href="${href}"${active ? html` aria-current="page"` : ''}>${tAdmin(label)}</a>`;
    })}
  </nav>`;
}

export function orderGroupFilterTabs(filters: ShopFilters) {
  if (!filters.group) return "";
  const tabs = orderStatusGroupTabs[filters.group];
  if (!tabs?.length) return "";
  return html`<nav class="filter-chips" aria-label="묶음 상세 상태">
    ${tabs.map((tab) => {
      const query = orderParams({ ...filters, status: tab.status });
      return html`<a class="${`filter-chip ${(filters.status ?? "") === tab.status ? "active" : ""}`}" href="${`/admin/shop/orders?${query.toString()}`}">${tAdmin(tab.label)}</a>`;
    })}
  </nav>`;
}

export function shopPage(
  products: ProductRow[],
  orders: OrderRow[],
  view: string,
  page: number,
  total: number,
  pageSize: number,
  filters: ShopFilters = {},
) {
  const selected = view === "orders" ? "orders" : "products";
  const narrowedCatalog = Object.keys(filters.catalogQuery??{}).some(key=>key!=='type'&&filters.catalogQuery?.[key]);
  const canEditPass = filters.canManageShop && filters.canManageCourses;
  const canReorder = Boolean(selected === "products" && filters.canManageShop && (!filters.passList || canEditPass) && !filters.search && !narrowedCatalog && total > 1);
  const courseList = filters.catalogType === 'vod' && !filters.passList;
  const showType = !filters.catalogType;
  const showStock = showType || filters.catalogType === 'physical' || filters.catalogType === 'service';
  const catalogListUrl = filters.passList ? coursePassListHref : filters.catalogType ? '/admin/shop?type=' + filters.catalogType : '/admin/shop';
  const productCreateUrl = filters.catalogType ? productRegistrationHref(filters.catalogType) : '';
  const listTitle = filters.passList ? tAdmin('수강권 목록') : filters.catalogType === 'vod' ? tAdmin('강의 목록')
    : filters.catalogType ? tAdmin(catalogTypes[filters.catalogType]) + ' ' + tAdmin('목록') : tAdmin('상품 목록');
  const narrowedList = narrowedCatalog || Boolean(filters.search);
  const canCreateFromEmpty = filters.passList ? canEditPass : Boolean(productCreateUrl && filters.canManageShop && (filters.catalogType !== 'vod' || filters.canManageCourses));
  const emptyCreateAction = canCreateFromEmpty
    ? html`<a class="button" href=${filters.passList ? coursePassHref() : productCreateUrl}>${filters.passList ? tAdmin('첫 수강권 등록') : courseList ? tAdmin('첫 강의 등록') : tAdmin('첫 상품 등록')}</a>`
    : '';
  const itemEditorHref = (item: ProductRow) => filters.passList && canEditPass ? coursePassHref(item.id) : productEditHref(item);
  const exportQuery = orderParams(filters).toString();
  const hasOrderFilters = Boolean(exportQuery);
  const statusOptions = filters.group
    ? orderStatusGroups[filters.group]
    : [];
  const bookingOrders = filters.catalogType === 'booking';
  const shortcuts = filters.group ? [] : orderShortcuts.filter(([type]) => type === filters.catalogType);
  const currentShortcut = shortcuts.find(([,value]) => value === filters.status);
  const orderTitle = tAdmin(currentShortcut?.[2] ?? '주문 관리');
  const orderHint = filters.slot
    ? [filters.slotNames || tAdmin('예약 상품'), filters.slot.time === 'daily' ? tAdmin('하루 단위') : filters.slot.time].join(' · ')
    : filters.status === 'downloaded' ? '파일 전송 기록이 있는 주문입니다. 기록 기능을 적용한 이후의 요청부터 표시합니다.'
    : filters.status === 'issued' ? '주문으로 수강권을 발급한 내역입니다. 이후 회수된 수강권도 포함합니다.'
    : bookingOrders ? '예약 신청을 확인하고 무통장 입금 확인, 취소·환불, 이용 완료를 처리합니다.'
    : '상태별 처리 대기 주문을 확인하고 다음 작업을 진행합니다.';
  const orderFilters = adminListFilters('/admin/shop/orders', adminSearchField('shop-order-search', filters.search ?? '', tAdmin(bookingOrders ? '상품명, 주문번호, 예약자 이름 또는 연락처' : '상품명, 주문번호 또는 구매자 이메일'), tAdmin('주문 검색')), html`
    ${filters.catalogType ? html`<input type="hidden" name="type" value="${filters.catalogType}" />` : ''}
    ${filters.slot ? html`<input type="hidden" name="slotProduct" value="${filters.slot.product}"/><input type="hidden" name="slotTime" value="${filters.slot.time}"/>` : ''}
    ${filters.group ? html`<input type="hidden" name="group" value=${filters.group} />` : ""}
    <select name="status" aria-label="주문 상태">
      <option value="">${tAdmin("전체 상태")}</option>
      ${shortcuts.map(([,value,label])=>html`<option value="${value}"${value===filters.status?html` selected`:''}>${tAdmin(label)}</option>`)}
      ${filters.group
        ? statusOptions.map((value) => html`<option value="${value}"${filters.status === value ? html` selected` : ""}>${tAdmin(orderStatusLabels[value])}</option>`)
        : bookingOrders
          ? bookingOrderStatuses.map((value) => html`<option value="${value}"${filters.status === value ? html` selected` : ''}>${tAdmin(value === 'pending_payment' ? '입금 대기' : value === 'completed' ? '전체 완료' : orderStatusLabels[value])}</option>`)
          : html`${filters.catalogType === 'physical' ? '' : html`<option value="preparing,ready_to_ship"${filters.status === "preparing,ready_to_ship" ? html` selected` : ""}>배송 전</option>`}
          ${Object.entries(orderStatusLabels).filter(([key])=>!shortcuts.some(([,value])=>value===key)).map(([value, label]) => html`<option value="${value}"${filters.status === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}`}
    </select>
    ${bookingOrders ? html`<select name="dateBy" aria-label="날짜 기준">
      <option value="order">주문일</option><option value="visit"${filters.visit ? html` selected` : ''}>이용일</option>
    </select>` : ''}
    <div class="order-date-range">
    <label class="date-filter">시작일<input name="from" type="date" value="${filters.from ?? ''}"/></label>
    <label class="date-filter">종료일<input name="to" type="date" value="${filters.to ?? ''}"/></label></div>
    <button class="button small" type="submit">조회</button>
    `, hasOrderFilters ? '/admin/shop/orders' : '', html`<a class="button ghost small" href="${`/admin/shop/orders/export.csv?${exportQuery}`}" download>CSV 내려받기</a>`);
  const productTable = products.length
    ? html`<div class="admin-table-wrap">
        <table class="admin-table admin-catalog-table">
          <thead>
            <tr>
              <th class="admin-title-cell">${filters.passList ? tAdmin("수강권") : tAdmin("상품")}</th>
              ${filters.passList ? html`<th>포함 강의</th>` : ''}
              ${showType ? html`<th>유형</th>` : ''}
              <th class="admin-number">판매가</th>
              ${showStock ? html`<th class="admin-number">가용 / 전체 재고</th>` : ''}
              <th>상태</th>
              <th>수정일</th>
              <th>동작</th>
            </tr>
          </thead>
          <tbody>
            ${products.map(
              (item, index) =>
                html`<tr data-admin-order-id="${JSON.stringify(catalogRowKey(item))}"${filters.created&&filters.catalogQuery?.product===item.id&&!item.course_only?html` data-product-created`:''}>
                  <td data-label="상품" class="admin-title-cell"><div class="admin-order-title">
                    ${canReorder ? adminOrderControls('/api/admin/shop/catalog/order/' + encodeURIComponent(catalogRowKey(item)) + (filters.passList ? '?type=vod&scope=passes' : filters.catalogType ? '?type=' + filters.catalogType : ''), item.name, (page - 1) * pageSize + index + 1, total) : ''}
                    <a
                      class="table-title"
                      href="${itemEditorHref(item)}"
                      >${courseTitleWithPasses(item.name,filters.catalogType==='vod' && !filters.passList ? item.pass_names : undefined)}<small>${!filters.passList && item.is_pass ? html`<span class="admin-catalog-sku">수강권</span> · ` : ''}/${item.slug}${item.sku ? html` <span class="admin-catalog-sku">SKU ${item.sku}</span>` : ''}</small></a
                    >
                  </div></td>
                  ${filters.passList ? html`<td data-label="포함 강의">${item.course_count}</td>` : ''}
                  ${showType ? html`<td data-label="유형">${tAdmin(catalogTypes[item.catalog_type ?? 'physical'] ?? '상품')}</td>` : ''}
                  <td class="admin-number" data-label="판매가">${item.course_only?(coursePassOnly(item)?tAdmin('수강권 전용'):tAdmin('무료')):won(item.price)}</td>
                  ${showStock ? html`<td class="admin-number" data-label="재고">${stockTracked(item.catalog_type) ? `${item.stock_quantity-item.reserved_quantity} / ${item.stock_quantity}` : '—'}</td>` : ''}
                  <td data-label="상태">
                    ${courseList || item.course_id
                      ? item.course_id && item.course_status ? adminListStatus(item.course_status,item.name,courseStatusLabels,
                        filters.canManageCourses ? '/api/admin/lms/courses/' + encodeURIComponent(item.course_id) + '/status' : '',
                        {tone:item.course_status==='published'?'on':'off',confirm:{archived:'강의 판매를 종료하시겠습니까?',...(courseBecomesFree(item)?{published:courseFreeConfirm}:{})}}) : '—'
                      : adminListStatus(item.status, item.name, productStatusLabels,
                        (filters.passList ? canEditPass : filters.canManageShop) ? '/api/admin/shop/products/' + encodeURIComponent(item.id) + '/status' : '',
                        {tone:item.status==='active'?'on':item.status==='draft'?'pending':'off', confirm:{archived:'상품 판매를 종료하시겠습니까?'}})}
                  </td>
                  <td data-label="수정일">${formatDate(item.updated_at)}</td>
                  <td data-label="동작">
                    <div class="table-row-actions">
                      <a class="table-action" href=${itemEditorHref(item)} aria-label="${item.name + tAdmin(' 편집')}">편집</a>
                      ${item.course_only && filters.canManageCourses ? html`<button class="table-action danger" type="button" data-course-delete data-id=${item.id} data-title="${item.name}" data-lessons=${item.lesson_count ?? 0} aria-label="${item.name + tAdmin(' 삭제')}">삭제</button>` : ''}

                    </div>
                  </td>
                </tr>`,
            )}
          </tbody>
        </table>
      </div>`
    : html`<div class="empty admin-empty">
        <strong>${filters.passList ? tAdmin(narrowedList ? '조건에 맞는 수강권이 없습니다.' : '등록된 수강권이 없습니다.') : narrowedList ? tAdmin(courseList ? '조건에 맞는 강의가 없습니다.' : '조건에 맞는 상품이 없습니다.') : tAdmin(courseList ? '등록된 강의가 없습니다.' : '등록된 상품이 없습니다.')}</strong>
        ${narrowedList ? html`<p>필터를 초기화하거나 다른 조건으로 검색하세요.</p>` : html`<p>${tAdmin(filters.passList ? '수강권을 등록하면 가격과 판매 상태를 이곳에서 관리할 수 있습니다.' : courseList ? '강의를 등록하면 차시와 수강생을 이곳에서 관리할 수 있습니다.' : '상품을 등록하면 가격, 판매 상태와 재고를 이곳에서 관리할 수 있습니다.')}</p>${emptyCreateAction}`}
      </div>`;
  const orderBulk = html`<div class="admin-bulk-bar" data-list-actions="orders" data-endpoint="/api/admin/shop/orders/bulk">
    ${Object.entries(orderActions).map(([action,label])=>html`<span hidden data-bulk-choice="${action}">${tAdmin(label)}</span>`)}
  </div>`;
  const orderTable = orders.length
    ? html`<div class="admin-table-wrap">
        <table class="admin-table admin-orders-table">
          <thead><tr>
            ${filters.canFulfillOrders ? html`<th><input class="admin-row-check" type="checkbox" data-admin-select-all aria-label="전체 선택" /></th>` : ''}
            <th class="admin-title-cell">주문 상품</th><th>구매자</th><th>주문 상태</th><th class="order-list-amount">결제 금액</th><th>주문일</th>
          </tr></thead>
          <tbody>${orders.map(item => {
            const href = '/admin/shop/orders/' + encodeURIComponent(item.id);
            const items = JSON.parse(item.item_preview ?? '[]') as Pick<OrderItemRow, 'product_name' | 'quantity'>[];
            const remaining = item.item_count - items.length;
            return html`<tr>
              ${filters.canFulfillOrders ? html`<td data-label="선택"><input class="admin-row-check" type="checkbox" value="${item.id}" data-admin-row-select data-allowed="${availableOrderActions(item,Boolean(filters.canAddOrder)).join(' ')}" aria-label="${item.order_number + tAdmin(' 선택')}" /></td>` : ''}
              <td data-label="주문 상품" class="admin-title-cell">
                <a class="table-title" href="${href}">
                  ${items.length ? items.map(product => html`<strong>${product.product_name} <span class="muted">× ${product.quantity}</span></strong>`)
                    : html`<strong>상품 정보 없음</strong>`}
                  ${remaining > 0 ? html`<small>외 ${remaining}개 상품</small>` : ''}
                  ${item.booking_slot ? html`<small>${tAdmin('이용 일시')} ${item.booking_slot}</small>` : ''}
                  <small class="order-list-number">${item.order_number}</small>
                </a>
              </td>
              <td data-label="구매자"><span class="order-buyer">${item.user_email ?? (item.user_id ? tAdmin('탈퇴 회원') : html`${item.customer_name || ''}<span class="order-guest">${tAdmin('비회원')}</span>`)}</span></td>
              <td data-label="주문 상태" data-order-state="${item.refund_pending_amount > 0 ? 'refund_pending' : item.booking_attendance === 'no_show' ? 'failed' : item.workflow_status}">
                ${orderListState(item, href, Boolean(filters.canFulfillOrders))}
              </td>
              <td data-label="결제 금액" class="admin-number order-list-amount">${won(item.total_amount)}</td>
              <td data-label="주문일">${formatDate(item.created_at)}</td>
            </tr>`;
          })}</tbody>
        </table>
      </div>`
    : filters.search || filters.from || filters.to || filters.catalogType
      ? html`<div class="empty admin-empty">
        <strong>검색 조건에 맞는 주문이 없습니다.</strong>
        <p>조건을 초기화하거나 다른 기간을 선택해 주세요.</p>
      </div>`
      : html`<div class="empty admin-empty">
        <strong>${hasOrderFilters ? tAdmin('이 상태의 주문이 없습니다.') : tAdmin('아직 들어온 주문이 없습니다.')}</strong>
        <p>${hasOrderFilters ? tAdmin('다른 상태 탭을 선택하거나 전체 주문에서 확인해 주세요.') : tAdmin('고객이 결제하거나 주문을 직접 추가하면 이곳에 표시됩니다.')}</p>
      </div>`;
  return adminLayout(
    selected === "orders" ? orderTitle : listTitle,
    html`<div${canReorder ? html` data-admin-order-scope=${catalogListUrl}` : ''}>
      ${adminListHeading(
        selected === "orders" ? orderTitle : listTitle,
        selected === "orders" ? tAdmin(orderHint) : filters.passList ? tAdmin('수강권의 판매 상태와 포함 강의를 확인합니다.') : filters.catalogType === 'vod' ? tAdmin('강의 가격과 판매 상태를 확인합니다.') : tAdmin("판매 상품을 찾고 가격, 판매 상태와 재고를 확인합니다."),
        total,
        selected === "products"
          ? html`${canReorder ? adminOrderToggle() : ''}
              ${filters.passList ? (canEditPass ? html`<a class="button" href=${coursePassHref()}>수강권 등록</a>` : '') : html`${productCreateUrl && filters.canManageShop && (filters.catalogType !== 'vod' || filters.canManageCourses) ? html`<a class="button" href=${productCreateUrl}>${filters.catalogType === 'vod' ? tAdmin('강의 등록') : tAdmin('상품 등록')}</a>` : ''}`}`
          : html`${filters.group === 'cancel' ? html`<a class="button ghost" href="/admin/shop/refunds">환불 관리</a>` : ''}
            ${bookingOrders ? html`<a class="button ghost" href="${'/admin/shop/bookings/schedule' + (filters.visit && filters.from ? '?date=' + filters.from : '')}">예약 현황</a>` : ''}
            ${filters.canAddOrder ? html`<a class="button" href="/admin/shop/orders/new">주문 추가</a>` : ''}`,
      )}
      <section
        class="panel admin-list-panel"
        ${selected === "orders" ? html` data-admin-list` : ""}
      >
        ${selected === "orders"
          ? html`${orderTypeTabs(filters)}${orderGroupFilterTabs(filters)}${orderFilters}${orders.length && filters.canFulfillOrders ? orderBulk : ''}`
          : html`${catalogControls(filters)}
            ${canReorder ? adminOrderHelp(filters.passList ? '관리자 수강권 목록에 적용됩니다.' : '관리자 상품 목록에 적용됩니다.') : ''}`}${selected === "products"
          ? productTable
          : orderTable}${pagination(selected === "orders" ? "/admin/shop/orders" : filters.passList ? coursePassListHref : "/admin/shop", {
          page,
          total,
          pageSize,
          q: filters.search ?? "",
          type: filters.passList ? "" : filters.catalogType ?? "",
          status: filters.status ?? "",
          group: filters.group ?? "",
          from: filters.from ?? "",
          to: filters.to ?? "",
          dateBy: filters.visit ? 'visit' : '',
          slotProduct: filters.slot?.product ?? '',
          slotTime: filters.slot?.time ?? '',
          ...filters.catalogQuery,
        })}
      </section>
      </div>
      ${filters.passList && filters.created ? html`<div data-course-pass-created hidden></div>` : ""}`,
    selected === "orders" ? orderListUrl(filters) : filters.passList ? coursePassListHref : "/admin/shop",
  );
}
export function productEditorPage(
  item?: ProductRow,
  categories: (Pick<CategoryRow, 'id' | 'name'> & Partial<CategoryRow>)[] = [],
  selectedCategoryIds: string[] = [],
  initialType = 'physical',
  linkedCourses?: ProductCourseLink[],
  booking?: BookingDetails | null,
  creationKind?: Exclude<(typeof adminProductKinds)[number]['key'], 'vod'>,
) {
  const editing = Boolean(item);
  const vod = item?.catalog_type === 'vod';
  const bookable = Boolean(booking) || creationKind === 'booking';
  const productType = bookable ? 'no_shipping' : vod ? 'digital' : item?.product_type ?? initialType;
  const kind = bookable ? 'booking' : item?.catalog_type ?? creationKind ?? (productType === 'no_shipping' ? 'service' : productType);
  const digital = kind === 'digital';
  const catalogHref = item?.is_pass ? coursePassListHref : productCatalogHref(kind);
  const kindLabel = tAdmin(catalogTypes[kind] ?? '상품');
  const title = editing ? tAdmin('상품 편집') : kindLabel + ' ' + tAdmin('등록');
  const descriptionLabel = kind === 'service' ? '서비스 제공 안내' : '상품 설명';
  const selectedStatus = item?.status ?? 'draft';
  // A download product cannot go on sale until a file is attached; a legacy active row keeps its current choice.
  const fileMissing = digital && !item?.digital_file_id;
  const stockHidden = bookable || productType === 'digital';
  const formId = 'product-editor-form';
  const downloadFormId = 'product-download-form';

  return adminLayout(title, html`
    <div class="admin-breadcrumb"><a href=${catalogHref}>${item?.is_pass ? tAdmin('수강권 목록') : kindLabel + ' ' + tAdmin('목록')}</a><span aria-hidden="true">/</span><span>${item?.name ?? title}</span></div>
    <div class="admin-editor-heading">
      <div><h2>${title}</h2></div>
      <div class="admin-editor-heading-actions">
        <a class="button ghost" href=${catalogHref}>목록으로</a>
        ${adminViewOnSiteLink(item?.status === 'active' && !bookable && !vod ? '/shop/' + encodeURIComponent(item.slug) : null)}
        <button class="button admin-editor-mobile-save" type="submit" form=${formId} data-product-submit>${editing ? tAdmin('변경사항 저장') : tAdmin('상품 등록')}</button>
      </div>
    </div>
    <section class="panel editor-panel">
      <form id=${formId} class="admin-editor-form" data-product-form data-catalog-type=${kind} data-id="${item?.id ?? ''}">
        <div class="form-message admin-editor-top-message" data-form-message role="status" aria-live="polite"></div>
        <div class="admin-editor-layout">
          <div class="admin-editor-main">
            <div class="field editor-title-field">
              <label for="product-name">상품명</label><input id="product-name" name="name" value="${item?.name ?? ''}" minlength="2" maxlength="150" placeholder="상품명을 입력하세요" required/>
            </div>
            <div class="field editor-description-field">
              <label for="product-description">${tAdmin(descriptionLabel)}</label>${richDocumentEditor(item?.description, 'description', 'product-description', descriptionLabel, { featuredImage: true })}
            </div>
            ${bookable ? bookingFieldsSection(booking) : ''}
            ${digital ? digitalProductFields(item, downloadFormId) : ''}
            <section class="panel product-fulfillment-panel">
              <div class="panel-heading"><h3>판매 정보</h3></div>
              ${editing ? '' : html`<input type="hidden" name="product_type" value="${productType}"/>`}
              <div class="field-grid">
                <div class="field"><label for="product-compare-price">정상가</label><input id="product-compare-price" name="compare_at_price" type="number" min="0" max="1000000000" value="${item?.compare_at_price ?? ''}" placeholder="판매가보다 큰 경우 표시"/></div>
              </div>
              ${categories.length ? html`<div class="field">
                <label for="product-categories">카테고리</label>
                <select id="product-categories" name="category_ids" multiple size=${String(Math.min(6, Math.max(3, categories.length)))}>
                  ${categories.map(category => html`<option value="${category.id}"${selectedCategoryIds.includes(category.id) ? html` selected` : ''}>${category.name}</option>`)}
                </select>
                <small>여러 개를 선택할 수 있습니다. <a href=${productCategoriesHref(kind)}>카테고리 관리</a></small>
              </div>` : html`<div class="field">
                <label>카테고리</label>
                <small>등록된 카테고리가 없습니다. <a href=${productCategoriesHref(kind)}>카테고리 추가</a></small>
              </div>`}
            </section>
            <section class="panel">
              <div class="panel-heading"><h3>검색 노출</h3></div>
              <div class="field"><label for="product-seo-title">SEO 제목</label><input id="product-seo-title" name="seo_title" value="${item?.seo_title ?? ''}" maxlength="150"/></div>
              <div class="field"><label for="product-seo-description">SEO 설명</label><textarea id="product-seo-description" name="seo_description" maxlength="320">${item?.seo_description ?? ''}</textarea></div>
            </section>
          </div>
          <aside class="admin-inspector">
            <section class="panel editor-status-panel">
              <div class="field">
                <div class="editor-status-head">
                  <label for="product-status">판매 상태</label>
                  <button class="button" type="submit" form=${formId} data-product-submit>${editing ? tAdmin('변경사항 저장') : tAdmin('상품 등록')}</button>
                </div>
                <select id="product-status" name="status"${fileMissing ? html` aria-describedby="product-sale-hint"` : ''}>
                  ${Object.entries(productStatusLabels).filter(([value]) => editing || value !== 'archived').map(([value, label]) => html`<option value="${value}"${selectedStatus === value ? html` selected` : ''}${fileMissing && value === 'active' && selectedStatus !== 'active' ? html` disabled` : ''}>${tAdmin(label)}</option>`)}
                </select>
                ${fileMissing ? html`<small id="product-sale-hint" data-product-sale-hint>파일을 연결해야 판매할 수 있습니다.</small>` : ''}
              </div>
              <div class="field-grid editor-inline-pair">
                <div class="field"><label for="product-price">판매가</label><input id="product-price" name="price" type="number" min="0" max="1000000000" value="${item?.price ?? ''}" required/></div>
                <div class="field"${stockHidden ? html` hidden` : ''}>
                  <label for="product-stock">${kind === 'service' ? tAdmin('판매 가능 수량') : tAdmin('재고')}</label><input id="product-stock" name="stock_quantity" type="number" min="0" max="1000000" value="${item?.stock_quantity ?? (stockHidden ? 0 : '')}" required/>
                  ${item ? html`<input type="hidden" name="original_stock_quantity" value="${item.stock_quantity}" data-product-original-stock/>` : ''}
                </div>
              </div>
            </section>
            <section class="panel">
              <div class="panel-heading"><h3>상품 식별 정보</h3></div>
              <div class="field"><label for="product-sku">SKU</label><input id="product-sku" name="sku" value="${item?.sku ?? ''}" maxlength="80" placeholder="선택 입력"/></div>
              ${bookable ? (item ? html`<input type="hidden" name="slug" value="${item.slug}"/>` : '') : html`
                <div class="field">
                  <label for="product-slug">상품 주소 (영문)</label><input id="product-slug" name="slug" value="${item?.slug ?? ''}" pattern="[a-z0-9\\-]+"${editing ? html` required` : html` maxlength="100" placeholder="비우면 자동 생성"`}/>
                  <small>영문 소문자, 숫자, 하이픈만 입력하세요.</small>
                </div>`}
            </section>
            <section class="panel image-panel">
              <div class="panel-heading"><h3>대표 이미지</h3></div>
              ${featuredImageField(item?.image_key)}
            </section>
          </aside>
        </div>
      </form>
    </section>
    ${vod && linkedCourses ? html`<section class="panel">
      <div class="panel-heading"><h3>연결 강의</h3></div>
      ${linkedCourses.length ? html`<ul>${linkedCourses.map(course => html`<li><a href=${courseCatalogEditorHref(course.id) + '&tab=lessons'}>${course.title}</a></li>`)}</ul>` : html`<p class="muted">연결된 강의가 없습니다.</p>`}
    </section>` : ''}
    ${item && digital ? html`<form id=${downloadFormId} method="post" action=${'/api/admin/shop/products/' + encodeURIComponent(item.id) + '/file'} enctype="multipart/form-data" data-product-download-form></form>` : ''}
    <noscript><p class="notice">상품을 등록하려면 브라우저에서 자바스크립트를 켜 주세요.</p></noscript>`, editing ? catalogHref : '/admin/shop/products/new');
}

type OrderDetail = OrderRow & {
  user_id?:string|null;
  admin_entry_type?:string|null;
  admin_reason?:string|null;
  admin_actor?:string|null;
  user_email: string | null;
  subtotal_amount: number;
  shipping_amount: number;
  discount_amount: number;
  customer_snapshot_cipher: string | null;
  payment_id: string;
  payment_status: string;
  refunded_amount: number;
  refund_pending_amount: number;
  provider: string;
  provider_payment_id: string | null;
  carrier: string | null;
  tracking_number: string | null;
};

type DigitalGrantRow = { product_name: string; expires_at: number | null; status: string | null };
type OrderDetailExtras = { error?: string; booking?: boolean; bookingExpired?: boolean; digitalGrants?: DigitalGrantRow[] };
/** 주문 상세로 돌아온 ?error 코드의 안내 문구. 관리자 모달로 띄운다. */
const orderDetailErrors: Record<string, string> = {
  invalid_transition: '이 예약은 이용 완료로 바꿀 수 없습니다. 예약금 입금이 확인된 예약만 처리할 수 있습니다.',
  booking_expired: bookingExpiredMessage,
  payment_not_found: '결제 정보를 찾을 수 없습니다.',
  invalid_payment_state: '현재 상태에서는 입금 확인을 처리할 수 없습니다.',
};

function digitalGrantLabel(grant: DigitalGrantRow) {
  if (grant.status === 'revoked') return tAdmin('권한 회수됨');
  if (grant.status !== 'active') return tAdmin('결제 확인 후 지급됩니다.');
  if (!grant.expires_at) return tAdmin('기간 제한 없음');
  return grant.expires_at <= Date.now() ? tAdmin('기간 만료') : `${tAdmin('다운로드 기한')} ${formatDate(grant.expires_at)}`;
}

function orderDetailPage(
  item: OrderDetail,
  items: OrderItemRow[],
  customer: {
    name?: string;
    phone?: string;
    email?: string;
    depositor?: string;
    memo?: string;
    postalCode?: string;
    address?: string;
    addressDetail?: string;
  },
  history: Array<{
    previous_status: string | null;
    next_status: string;
    reason: string | null;
    actor_type: string;
    created_at: number;
  }>,
  refunds: Array<{
    id: string;
    amount: number;
    reason: string;
    status: string;
    created_at: number;
  }>,
  notes: OrderNoteRow[],
  bookingPanel: unknown = '',
  extras: OrderDetailExtras = {},
) {
  const isBookingOrder = Boolean(bookingPanel);
  const needsShipping=items.some(row=>row.requires_shipping!==0);
  const hasCourse = items.some(row => row.catalog_type === 'vod' || Boolean(row.has_course));
  const hasDigital = items.some(row => row.catalog_type === 'digital' || Boolean(row.has_digital));
  const canPrepare = needsShipping && item.workflow_status === "paid";
  const canShip = needsShipping && ["preparing", "ready_to_ship"].includes(item.workflow_status);
  const canComplete = needsShipping && item.workflow_status === "shipped";
  // 배송 없는 주문의 완료 처리. 예약은 예약 정보의 이용 완료·노쇼로 마감한다.
  const canCompleteUnshipped = !needsShipping && !extras.booking && item.workflow_status === "paid" && !item.refund_pending_amount;
  const canCancel = item.workflow_status === "pending_payment";
  const hasActions = canPrepare || canShip || canComplete || canCompleteUnshipped || canCancel;
  const fulfillmentTitle = needsShipping ? '배송 처리' : isBookingOrder ? '예약 취소' : hasCourse ? '수강 권한' : hasDigital ? '다운로드 권한' : '주문 처리';
  const errorMessage = extras.error ? orderDetailErrors[extras.error] ?? '요청을 처리하지 못했습니다.' : '';
  const refundable =
    item.payment_status === "paid" &&
    item.total_amount - item.refunded_amount - item.refund_pending_amount > 0;
  const canConfirmBank =
    item.provider === "manual" &&
    item.payment_status === "requested" &&
    item.workflow_status === "pending_payment" &&
    !extras.bookingExpired;
  return adminLayout(
    tAdmin("주문 상세"),
    html`${errorMessage ? html`<div hidden data-admin-form-error="${tAdmin(errorMessage)}"></div>` : ''}<div class="admin-breadcrumb">
        <a href="/admin/shop?view=orders">주문</a><span>/</span
        ><span>${item.order_number}</span>
      </div>
      <div class="admin-detail-heading">
        <div>
          <h2>${item.order_number}</h2>
          <p class="muted">${formatDate(item.created_at)}</p>
        </div>
        <span
          class="publish-state order-detail-state" data-order-state="${item.refund_pending_amount > 0 ? 'refund_pending' : item.workflow_status}"
          >${tAdmin(orderStatusLabels[item.workflow_status])}</span
        >
      </div>
      <div class="inquiry-detail">
        <div>
          ${bookingPanel}
          <section class="panel">
            <div class="panel-heading">
              <h3>주문 품목</h3>
              <span class="panel-count">${items.length}종</span>
            </div>
            <div class="order-item-list">
              ${items.map(
                (orderItem) =>
                  html`<div>
                    <div class="order-item-main">
                      <strong>${orderItem.product_name}</strong>
                      ${orderItem.product_sku
                        ? html`<small>SKU ${orderItem.product_sku}</small>`
                        : ""}
                    </div>
                    <span class="order-item-price"
                      >${won(orderItem.unit_price)} ×
                      ${orderItem.quantity}</span
                    >
                  </div>`,
              )}
            </div>
            <dl class="contact-list">
              <div>
                <dt>상품 금액</dt>
                <dd>${won(item.subtotal_amount)}</dd>
              </div>
              ${needsShipping
                ? html`<div>
                    <dt>배송비</dt>
                    <dd>
                      ${item.shipping_amount ? won(item.shipping_amount) : tAdmin("무료")}
                    </dd>
                  </div>`
                : ""}
              ${item.discount_amount
                ? html`<div>
                    <dt>할인</dt>
                    <dd>-${won(item.discount_amount)}</dd>
                  </div>`
                : ""}
              <div>
                <dt>주문 금액</dt>
                <dd><strong>${won(item.total_amount)}</strong></dd>
              </div>
              <div>
                <dt>결제</dt>
                <dd>
                  ${item.admin_entry_type
                    ? html`관리자 등록 · ${item.admin_entry_type==='complimentary'?tAdmin('무료 제공'):tAdmin('외부 결제 확인')}`
                    : html`${tAdmin(paymentProviderLabel(item.provider))} · ${tAdmin(paymentStatusLabel(item.provider, item.payment_status, item.refund_pending_amount))}${item.provider_payment_id ? html`<small class="order-payment-ref">${item.provider_payment_id}</small>` : ''}`}
                </dd>
              </div>
              <div>
                <dt>환불 완료 / 요청</dt>
                <dd>
                  ${won(item.refunded_amount)} /
                  ${won(item.refund_pending_amount)}
                </dd>
              </div>
            </dl>
          </section>
          <section class="panel">
            <div class="panel-heading"><h3>${needsShipping?tAdmin('구매자·배송지'):isBookingOrder?tAdmin('예약자 정보'):tAdmin('구매 회원')}</h3></div>${item.admin_entry_type?html`<p class="notice">${item.admin_actor} · ${item.admin_reason}</p>`:''}
            <dl class="contact-list">
              <div>
                <dt>회원</dt>
                <dd>${item.user_email ?? (item.user_id ? tAdmin("탈퇴 회원") : tAdmin("비회원"))}</dd>
              </div>
              <div>
                <dt>${isBookingOrder ? tAdmin("예약자") : tAdmin("받는 분")}</dt>
                <dd>${customer.name ?? "-"}</dd>
              </div>
              <div>
                <dt>연락처</dt>
                <dd>${customer.phone ?? "-"}</dd>
              </div>
              ${customer.email ? html`<div><dt>이메일</dt><dd>${customer.email}</dd></div>` : ""}
              ${customer.depositor ? html`<div><dt>입금자명</dt><dd>${customer.depositor}</dd></div>` : ""}
              ${customer.memo ? html`<div><dt>요청사항</dt><dd>${customer.memo}</dd></div>` : ""}
              ${needsShipping
                ? html`<div>
                    <dt>주소</dt>
                    <dd>
                      ${customer.postalCode ?? ""} ${customer.address ?? ""}
                      ${customer.addressDetail ?? ""}
                    </dd>
                  </div>
                  <div>
                    <dt>배송</dt>
                    <dd>
                      ${item.tracking_number
                        ? `${item.carrier} ${item.tracking_number}`
                        : tAdmin("미등록")}
                    </dd>
                  </div>`
                : ""}
            </dl>
          </section>
          <section class="panel">
            <div class="panel-heading"><h3>주문 메모</h3></div>
            <form data-order-note data-id="${item.id}">
              <div class="field">
                <label>공개 범위</label>
                <select name="visibility">
                  <option value="internal">관리자 전용</option>
                  <option value="customer">고객 공개</option>
                </select>
              </div>
              <div class="field">
                <label>메모</label
                ><textarea name="body" maxlength="2000" required></textarea>
              </div>
              <button class="button ghost" type="submit">
                메모 추가
              </button>
              <div class="form-message" data-form-message></div>
            </form>
            ${notes.length
              ? html`<div class="history-list">
                  ${notes.map(
                    (note) =>
                      html`<div>
                        <strong
                          >${note.visibility === "internal"
                            ? tAdmin("관리자 전용")
                            : tAdmin("고객 공개")}</strong
                        ><span>${note.body}</span
                        ><small
                          >${note.author_id} ·
                          ${formatDate(note.created_at)}</small
                        >
                      </div>`,
                  )}
                </div>`
              : html`<p class="muted">등록된 메모가 없습니다.</p>`}
          </section>
          <section class="panel">
            <div class="panel-heading"><h3>처리 이력</h3></div>
            <div class="history-list">
              ${history.map(
                (entry) => {
                  const prevLabel = entry.previous_status
                    ? tAdmin(orderStatusLabels[entry.previous_status as OrderStatus] ?? entry.previous_status)
                    : "";
                  const nextLabel = tAdmin(orderStatusLabels[entry.next_status as OrderStatus] ?? entry.next_status);
                  const actorLabel = entry.actor_type === "user" ? tAdmin("고객") : entry.actor_type === "admin" ? tAdmin("관리자") : entry.actor_type === "system" ? tAdmin("시스템") : entry.actor_type;
                  return html`<div>
                    <strong
                      >${prevLabel ? `${prevLabel} → ` : ""}${nextLabel}</strong
                    ><span
                      >${actorLabel}${entry.reason ? ` · ${entry.reason}` : ""}</span
                    ><small>${formatDate(entry.created_at)}</small>
                  </div>`;
                },
              )}
            </div>
          </section>
        </div>
        <aside>
          ${canConfirmBank
            ? html`<section class="panel">
                <div class="panel-heading"><h3>무통장입금</h3></div>
                <p class="muted">실제 입금 내역을 확인한 뒤 처리하세요.</p>
                <form
                  method="post"
                  action="${`/admin/shop/orders/${item.id}/payment-confirm`}"
                >
                  <button class="button full-button" type="submit">
                    입금 확인
                  </button>
                </form>
              </section>`
            : ""}
          ${needsShipping || hasCourse || hasDigital || hasActions ? html`<section class="panel" id="order-fulfillment">
            <div class="panel-heading"><h3>${tAdmin(fulfillmentTitle)}</h3></div>
            ${canPrepare
              ? html`<form data-order-transition data-id="${item.id}">
                  <input type="hidden" name="status" value="preparing" /><button
                    class="button full-button"
                    type="submit"
                  >
                    상품 준비 시작
                  </button>
                  <div class="form-message" data-form-message></div>
                </form>`
              : ""}${canShip
              ? html`<form data-order-transition data-id="${item.id}">
                  <input type="hidden" name="status" value="shipped" />
                  <div class="field">
                    <label>택배사</label
                    ><input name="carrier" maxlength="80" required />
                  </div>
                  <div class="field">
                    <label>운송장 번호</label
                    ><input name="trackingNumber" maxlength="100" required />
                  </div>
                  <button class="button full-button" type="submit">
                    발송 처리
                  </button>
                  <div class="form-message" data-form-message></div>
                </form>`
              : ""}${canComplete
              ? html`<form data-order-transition data-id="${item.id}">
                  <input type="hidden" name="status" value="completed" /><button
                    class="button full-button"
                    type="submit"
                  >
                    배송 완료
                  </button>
                  <div class="form-message" data-form-message></div>
                </form>`
              : ""}${canCompleteUnshipped
              ? html`<form data-order-transition data-id="${item.id}">
                  <input type="hidden" name="status" value="completed" /><button
                    class="button full-button"
                    type="submit"
                  >
                    완료 처리
                  </button>
                  <div class="form-message" data-form-message></div>
                </form>`
              : ""}${canCancel
              ? html`<form data-order-transition data-id="${item.id}">
                  <input type="hidden" name="status" value="cancelled" /><button
                    class="button ghost full-button"
                    type="submit"
                  >
                    결제 전 주문 취소
                  </button>
                  <div class="form-message" data-form-message></div>
                </form>`
              : ""}${needsShipping && !hasActions
              ? html`<p class="muted">${tAdmin('현재 단계에서 처리할 배송 작업이 없습니다.')}</p>`
              : ""}${hasCourse && !needsShipping
              ? html`<p class="muted">${tAdmin('배송이 없는 상품입니다. 결제 후 지급된 수강권과 기간을 확인하세요.')}</p>
                ${item.user_id
                  ? html`<div><a class="button ghost" href=${`/admin/lms/access?userId=${item.user_id}`}>수강 권한 관리</a></div>`
                  : ''}`
              : ""}${hasDigital && extras.digitalGrants?.length
              ? html`<div class="history-list">${extras.digitalGrants.map(grant => html`<div><strong>${grant.product_name}</strong><small>${digitalGrantLabel(grant)}</small></div>`)}</div>`
              : ""}
          </section>` : ""}
          <section class="panel">
            <div class="panel-heading"><h3>환불 요청</h3></div>
            ${refundable
              ? html`<form data-refund-request data-id="${item.id}">
                  <div class="field">
                    <label>환불 금액</label
                    ><input
                      name="amount"
                      type="number"
                      min="1"
                      max=${String(
                        item.total_amount -
                          item.refunded_amount -
                          item.refund_pending_amount,
                      )}
                      required
                    />
                  </div>
                  <div class="field">
                    <label
                      >사유${["shipped", "completed"].includes(
                        item.workflow_status,
                      )
                        ? tAdmin("·반품 확인")
                        : ""}</label
                    ><textarea
                      name="reason"
                      maxlength="500"
                      required
                    ></textarea>
                  </div>
                  <button class="button ghost full-button" type="submit">
                    환불 요청 생성
                  </button>
                  <div class="form-message" data-form-message></div>
                </form>`
              : html`<p class="muted">
                  환불 가능한 결제 금액이 없습니다.
                </p>`}${refunds.length
              ? html`<div class="history-list">
                  ${refunds.map(
                    (refund) =>
                      html`<div>
                        <strong>${won(refund.amount)} · ${tAdmin(refundStatusLabels[refund.status as keyof typeof refundStatusLabels] ?? refund.status)}</strong
                        ><span>${refund.reason}</span
                        ><small>${formatDate(refund.created_at)}</small>
                      </div>`,
                  )}
                </div>`
              : ""}
          </section>
        </aside>
      </div>`,
    "/admin/shop",
  );
}

function categoriesPage(items: CategoryRow[], kind: typeof adminProductKinds[number] | undefined, canManage = false, drawerOpen = false) {
  const title = kind ? tAdmin(kind.label) + ' ' + tAdmin('카테고리') : tAdmin('상품 카테고리');
  const listHref = kind ? productCategoriesHref(kind.key) : "/admin/shop/categories";
  const create = canManage ? adminCreateDrawer({ id: "category-create", label: tAdmin("카테고리 추가"), href: adminCreateDrawerHref(listHref), open: drawerOpen, body: html`<form data-shop-category>
          ${kind ? html`<input type="hidden" name="catalogType" value="${kind.key}" />` : ''}
          <div class="field-grid">
            <div class="field">
              <label for="category-name">이름</label><input id="category-name" name="name" maxlength="100" required />
            </div>
            <div class="field">
              <label for="category-slug">슬러그</label
              ><input id="category-slug" name="slug" pattern="[a-z0-9\\-]+" maxlength="100" />
              <small>비우면 카테고리 주소를 자동으로 만듭니다.</small>
            </div>
            <div class="field">
              <label for="category-sort">정렬 순서</label
              ><input
                id="category-sort"
                name="sortOrder"
                type="number"
                min="0"
                max="100000"
                value="0"
                required
              />
            </div>
          </div>
          <div class="field">
            <label for="category-description">설명</label
            ><textarea id="category-description" name="description" maxlength="1000"></textarea>
          </div>
          ${adminDrawerActions(tAdmin("카테고리 추가"))}
        </form>` }) : null;
  return adminLayout(
    title,
    html`${adminListHeading(
        title,
        tAdmin("상품을 분류하고 공개 여부와 정렬 순서를 관리합니다."),
        items.length,
        create?.trigger,
      )}
      <section class="panel admin-list-panel">
        ${items.length
          ? html`<div class="admin-table-wrap">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th class="admin-title-cell">이름</th>
                    <th>슬러그</th>
                    <th>${kind?.key === 'vod' ? tAdmin('강의') : tAdmin('상품')}</th>
                    <th>상태</th>
                    <th>정렬</th>
                  </tr>
                </thead>
                <tbody>
                  ${items.map(
                    (item) =>
                      html`<tr>
                        <td data-label="이름" class="admin-title-cell">
                          <strong>${item.name}</strong
                          ><small>${item.description}</small>
                        </td>
                        <td data-label="슬러그">${item.slug}</td>
                        <td data-label="${kind?.key === 'vod' ? tAdmin('강의') : tAdmin('상품')}" class="admin-number">${item.product_count ?? 0}</td>
                        <td data-label="상태">${adminListStatus(item.enabled ? '1' : '0', item.name, {'1':'사용','0':'숨김'}, canManage ? '/api/admin/shop/categories/'+encodeURIComponent(item.id)+'/status' : '', {tone:item.enabled?'on':'off'})}</td>
                        <td data-label="정렬" class="admin-number">${item.sort_order}</td>
                      </tr>`,
                  )}
                </tbody>
              </table>
            </div>`
          : html`<div class="empty admin-empty">
              <strong>등록된 카테고리가 없습니다.</strong>
              <p>
                필요할 때 직접 추가하세요. 기본 카테고리는 생성하지 않습니다.
              </p>
              ${create?.emptyAction ?? ''}
            </div>`}
      </section>
      ${create?.drawer ?? ''}`,
    listHref,
  );
}

function refundsPage(
  items: Array<{
    id: string;
    order_id: string;
    order_number: string;
    amount: number;
    reason: string;
    status: string;
    provider: string;
    created_at: number;
  }>,
  filter = "",
  canRefund = false,
) {
  return adminLayout(
    tAdmin("취소·환불"),
    html`${adminListHeading(
        tAdmin("취소·환불"),
        tAdmin("PG 환불 결과와 무통장 환불 처리를 확인합니다. 무통장 환불은 실제 계좌 반환 후 완료로 표시하세요."),
        items.length,
        html`<a class="button ghost" href="/admin/shop/orders?group=cancel">취소 목록</a>`,
      )}
      <section class="panel admin-list-panel">
        <nav class="filter-chips">
          <a class="${`filter-chip ${!filter ? "active" : ""}`}" href="/admin/shop/refunds">전체</a
          ><a class="${`filter-chip ${filter === "requested" ? "active" : ""}`}" href="/admin/shop/refunds?status=requested">환불 대기</a
          ><a class="${`filter-chip ${filter === "completed" ? "active" : ""}`}" href="/admin/shop/refunds?status=completed">환불 완료</a>
        </nav>
        ${items.length
          ? html`<div class="admin-table-wrap">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th class="admin-title-cell">주문번호</th>
                    <th>금액</th>
                    <th>결제수단</th><th>환불 상태</th>
                    <th>사유</th>
                    <th>요청일</th>
                  </tr>
                </thead>
                <tbody>
                  ${items.map(
                    (item) =>
                      html`<tr>
                        <td data-label="주문번호" class="admin-title-cell">
                          <a
                            class="table-title"
                            href="${`/admin/shop/orders/${item.order_id}`}"
                            ><strong>${item.order_number}</strong></a
                          >
                        </td>
                        <td data-label="금액">${won(item.amount)}</td>
                        <td data-label="결제수단">${tAdmin(paymentProviderLabel(item.provider))}</td>
                        <td data-label="환불 상태">${adminListStatus(item.status, item.order_number, {completed:"환불 완료",failed:"환불 실패"},
                                                  canRefund && item.provider === "manual" && item.status === "requested" ? "/api/admin/shop/refunds/"+encodeURIComponent(item.id)+"/manual-status" : "",
                                                  {method:"POST",field:"action",currentLabel:refundStatusLabels[item.status],confirm:{completed:"실제 계좌 반환을 완료했나요?",failed:"환불 실패로 처리할까요?"}})}</td>
                        <td data-label="사유">${item.reason}</td>
                        <td data-label="요청일">
                          ${formatDate(item.created_at)}
                        </td>
                      </tr>`,
                  )}
                </tbody>
              </table>
            </div>`
          : html`<div class="empty admin-empty">
              <strong>환불 요청이 없습니다.</strong>
              <p>환불 요청을 만들면 이곳에서 처리 상태를 확인할 수 있습니다.</p>
            </div>`}
      </section>`,
    `/admin/shop/refunds${filter ? `?status=${filter}` : ""}`,
  );
}

function shopSettingsPage(settings: ShopSettings) {
  return adminLayout(
    tAdmin("쇼핑몰 설정"),
    html`<div class="admin-page-heading">
        <div>
          <h2>쇼핑몰 설정</h2>
          <p class="muted">배송, 재고와 주문 처리 기본값을 관리합니다.</p>
        </div>
      </div>
      <section class="panel editor-panel">
        <form data-shop-settings>
          <section class="settings-section">
            <div class="settings-section-heading">
              <div>
                <h3>배송 정책</h3>
                <p class="muted">
                  주문 생성 시 서버가 이 설정으로 최종 금액을 계산합니다.
                </p>
              </div>
            </div>
            <div class="field-grid">
              <div class="field">
                <label for="shop-shipping-fee">기본 배송비</label
                ><input
                  id="shop-shipping-fee"
                  name="shippingFee"
                  type="number"
                  min="0"
                  max="10000000"
                  value="${String(settings.shippingFee)}"
                  required
                />
              </div>
              <div class="field">
                <label for="shop-free-shipping">무료배송 기준</label
                ><input
                  id="shop-free-shipping"
                  name="freeShippingThreshold"
                  type="number"
                  min="0"
                  max="1000000000"
                  value="${String(settings.freeShippingThreshold)}"
                  required
                /><small>0이면 무료배송 기준을 사용하지 않습니다.</small>
              </div>
            </div>
          </section>
          <section class="settings-section">
            <div class="settings-section-heading">
              <div><h3>재고·주문</h3></div>
            </div>
            <div class="field">
              <label for="shop-auto-complete">배송 후 자동완료 기간</label
              ><input
                id="shop-auto-complete"
                name="autoCompleteDays"
                type="number"
                min="1"
                max="90"
                value="${String(settings.autoCompleteDays)}"
                required
              /><small>일 단위로 입력합니다.</small>
            </div>
          </section>
          <div class="form-actions">
            <button class="button" type="submit">변경사항 저장</button>
            <div class="form-message" data-form-message></div>
          </div>
        </form>
      </section>`,
    "/admin/shop/settings",
  );
}

export function registerShopAdminPages(app: Hono<AppEnv>) {
  registerCoursePassPages(app);
  registerCommerceAdminPages(app);
  const renderShopList = async (c: Context<AppEnv>, forcedView?: "orders" | "passes") => {
    const passList = forcedView === "passes";
    const denied = await requireModulePage(c, "shop") || (passList ? await requireModulePage(c, "lms") : null);
    if (denied) return denied;
    const view = forcedView === "orders" || (!passList && c.req.query("view") === "orders") ? "orders" : "products";
    const page = Math.max(
        1,
        Number.parseInt(c.req.query("page") || "1", 10) || 1,
      ),
      pageSize = 30,
      offset = (page - 1) * pageSize;
    if (view === "orders") {
      const { where, values, filters } = await orderQuery(c);
      const [[items, count], slotProducts] = await Promise.all([
        readBatch<[OrderRow & { customer_snapshot_cipher: string | null }, {count:number}]>(c, [
          c.env.DB.prepare(
            `SELECT o.id,o.order_number,o.workflow_status,o.total_amount,o.created_at,u.email user_email,o.user_id,o.customer_snapshot_cipher,
              (SELECT b.visit_date||CASE WHEN b.session_time<>'' THEN ' '||b.session_time ELSE '' END FROM order_item_bookings b WHERE b.order_id=o.id ORDER BY b.visit_date,b.session_time LIMIT 1) booking_slot,
              (SELECT b.attendance FROM order_item_bookings b WHERE b.order_id=o.id ORDER BY b.visit_date,b.session_time LIMIT 1) booking_attendance,
              (SELECT COUNT(*) FROM order_items i WHERE i.order_id=o.id) item_count,
              (SELECT json_group_array(json_object('product_name',summary.product_name,'quantity',summary.quantity))
                FROM (SELECT product_name,quantity FROM order_items WHERE order_id=o.id ORDER BY rowid LIMIT 3) summary) item_preview,
              EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id AND i.requires_shipping=1) requires_shipping,
              payment.provider,payment.status payment_status,payment.refund_pending_amount
             FROM orders o LEFT JOIN users u ON u.id=o.user_id
             LEFT JOIN payments payment ON payment.id=(SELECT p.id FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1)
             ${where} ORDER BY o.created_at DESC,o.id DESC LIMIT ? OFFSET ?`,
          )
            .bind(...values, pageSize, offset),
          c.env.DB.prepare(
            `SELECT COUNT(*) count FROM orders o${filters.search ? ' LEFT JOIN users u ON u.id=o.user_id' : ''}${where}`,
          )
            .bind(...values),
        ]),
        filters.slot ? c.env.DB.prepare(`SELECT name FROM products WHERE id IN ${sharedProductsSql('?')} AND status<>'archived' ORDER BY name`)
          .bind(filters.slot.product).all<{name:string}>() : undefined,
      ]);
      const orders = await withCustomerNames(c.env, items.results);
      return c.html(
        withAdminLocale(c.get('adminLocale'), () => shopPage(
          [],
          orders,
          view,
          page,
          Number(count.results[0]?.count || 0),
          pageSize,
          { ...filters, slotNames: slotProducts?.results.map(p => p.name).join(' · '), canFulfillOrders: hasPermission(c.get("adminActor").role, "orders.fulfill"), canAddOrder: hasPermission(c.get("adminActor").role, "payments.manage") },
        )),
      );
    }
    const learningEnabled=c.get('enabledModuleIds')?.has('lms')??false;
    const requestedType=passList ? 'vod' : c.req.query('type')??'';
    const catalogType=Object.hasOwn(catalogTypes, requestedType) && (requestedType!=='vod'||learningEnabled)?requestedType:'';
    if (!passList && c.req.query('drawer') === 'add' && hasPermission(c.get('adminActor').role, 'shop.manage')) {
      return c.redirect(productRegistrationHref(catalogType || 'physical'), 302);
    }
    const search=(c.req.query('q')??'').trim().slice(0,100);
    const sale=c.req.query('sale')??'';
    const category=c.req.query('category')??'';
    const product=c.req.query('product')??'';
    const sort=c.req.query('sort')??'';
    const stock=c.req.query('stock')??'';
    const catalogQuery:Record<string,string>={};
    const add=(key:string,value:string,clause:string,parameters=[value])=>{
      catalogQuery[key]=value;
      clauses.push(clause);
      values.push(...parameters);
    };
    const catalog = catalogSql(learningEnabled && (!catalogType || catalogType === 'vod'));
    const clauses:string[]=[],values:string[]=[];
    if (passList) {
      clauses.push("catalog.catalog_type='vod'");
    } else if (catalogType) add('type',catalogType,'catalog.catalog_type=?');
    if (catalogType === 'vod') clauses.push(passList ? 'catalog.is_pass=1' : 'catalog.is_pass=0');
    if (catalogType==='vod' && !passList && c.req.query('pass')==='included') add('pass','included','json_array_length(catalog.pass_names)>0',[]);
    if(search)add('q',search,'(catalog.name LIKE ? OR catalog.slug LIKE ? OR catalog.sku LIKE ?)',Array(3).fill('%'+search+'%'));
    const courseList = catalogType === 'vod' && !passList;
    const status = c.req.query('status') ?? '';
    if (courseList && Object.hasOwn(courseStatusLabels,status)) add('status',status,'catalog.course_status=?');
    if (!courseList && Object.hasOwn(productStatusLabels,sale)) add('sale',sale,'catalog.course_only=0 AND catalog.status=?');
    if(/^[a-f0-9]{32}$/.test(category))add('category',category,courseList
      ? 'EXISTS(SELECT 1 FROM course_category_assignments a WHERE a.course_id=catalog.course_id AND a.category_id=?)'
      : 'catalog.course_only=0 AND EXISTS(SELECT 1 FROM product_category_assignments a WHERE a.product_id=catalog.id AND a.category_id=?)');
    if(/^[a-f0-9]{32}$/.test(product))add('product',product,'catalog.course_only=0 AND catalog.id=?');
    if(!passList && (stock==='out'||stock==='low'))add('stock',stock,`catalog.catalog_type='physical' AND catalog.stock_quantity-catalog.reserved_quantity ${stock==='out'?'<=0':'>0 AND catalog.stock_quantity-catalog.reserved_quantity <= COALESCE((SELECT p.low_stock_threshold FROM products p WHERE p.id=catalog.id),0)'}`,[]);
    const sortOptions = {updated:'catalog.updated_at DESC',price_asc:'catalog.price ASC',price_desc:'catalog.price DESC'};
    const sortKey=Object.hasOwn(sortOptions,sort)?sort as keyof typeof sortOptions:null;
    if(sortKey)catalogQuery.sort=sortKey;
    const where=clauses.length?' WHERE '+clauses.join(' AND '):'';
    const order = sortKey ? null : c.get('adminSettings')[catalogOrderKey];
    const positions = !sortKey && order && order !== '[]' ? catalogOrderJoin : '';
    const ordering = sortKey ? 'ORDER BY '+sortOptions[sortKey]+',catalog.row_key' : positions ? catalogOrderBy : 'ORDER BY catalog.created_at DESC,catalog.id,catalog.row_key';
    const [items,total,categoryRows]=await readBatch<[ProductRow,{count:number},ProductCategoryOption]>(c, [
      c.env.DB.prepare(`SELECT catalog.* FROM (${catalog}) catalog ${positions}${where} ${ordering} LIMIT ? OFFSET ?`).bind(...(positions?[order]:[]),...values,pageSize,offset),
      c.env.DB.prepare(`SELECT count(*) count FROM (${catalog}) catalog${where}`).bind(...values),
      categoryOptionsQuery(c.env.DB,catalogType,false),
    ]);
    const count=total.results[0], categories=categoryRows.results;
    const { role } = c.get('adminActor');
    return c.html(withAdminLocale(c.get('adminLocale'), () => shopPage(items.results,[],view,page,Number(count?.count??0),pageSize,{
      catalogType, passList, search, learningEnabled, catalogQuery, categories, created:c.req.query('created')==='1',
      canManageShop: hasPermission(role, 'shop.manage'),
      canManageCourses: hasPermission(role, 'lms.manage'),
    })));
  };
  app.get("/admin/shop", (c) => renderShopList(c));
  app.get("/admin/shop/orders", (c) => renderShopList(c, "orders"));
  app.get(coursePassListHref, c => renderShopList(c, "passes"));
  app.get("/admin/shop/products/new", async (c) => {
    const denied = await requireModulePage(c, "shop") || await requirePagePermission(c, "shop.manage");
    if (denied) return denied;
    const type=c.req.query('type')??'';
    if(type==='vod'){
      const denied=await requireModulePage(c,'lms');if(denied)return denied;
      return c.redirect(courseCatalogCreateHref,302);
    }
    const kind=adminProductKinds.find(item=>item.key===type);
    if(kind && kind.key!=='vod'){
      const categories=await readProductCategoryOptions(c.env.DB,kind.key);
      return c.html(withAdminLocale(c.get('adminLocale'), () => productEditorPage(undefined, categories, [], kind.key === 'booking' || kind.key === 'service' ? 'no_shipping' : kind.key, undefined, undefined, kind.key)));
    }
    return c.redirect('/admin/shop', 302);
  });
  app.get("/admin/shop/orders/export.csv", async (c) => {
    const denied =
      (await requireModulePage(c, "shop")) ||
      (await requirePagePermission(c, "orders.export")) ||
      (await requirePagePermission(c, "customer_data.read"));
    if (denied) return denied;
    const { where, values, filters } = await orderQuery(c);
    const { results } = await c.env.DB.prepare(
      `SELECT o.order_number,o.workflow_status,o.total_amount,o.currency,o.created_at,COALESCE(u.email,'') user_email,p.provider,p.status payment_status,
        (SELECT GROUP_CONCAT(TRIM(b.visit_date||' '||b.session_time),', ') FROM order_item_bookings b WHERE b.order_id=o.id) booking_slot
        FROM orders o LEFT JOIN users u ON u.id=o.user_id
        LEFT JOIN payments p ON p.id=(SELECT latest.id FROM payments latest WHERE latest.order_id=o.id ORDER BY latest.created_at DESC,latest.id DESC LIMIT 1)
        ${where} ORDER BY o.created_at DESC,o.id DESC LIMIT 5000`,
    )
      .bind(...values)
      .all<{
        order_number: string;
        booking_slot: string | null;
        workflow_status: string;
        total_amount: number;
        currency: string;
        created_at: number;
        user_email: string;
        provider: string;
        payment_status: string;
      }>();
    const cell = (value: unknown) =>
      `"${String(value ?? "").replaceAll('"', '""')}"`;
    const lines = [
      [
        "주문번호",
        "주문상태",
        "결제상태",
        "결제사",
        "구매자 이메일",
        "금액",
        "통화",
        "주문일",
        ...(filters.catalogType === 'booking' ? ['이용 일시'] : []),
      ],
      ...results.map((row) => [
        row.order_number,
        row.workflow_status,
        row.payment_status,
        row.provider,
        row.user_email,
        row.total_amount,
        row.currency,
        new Date(row.created_at).toISOString(),
        ...(filters.catalogType === 'booking' ? [row.booking_slot ?? ''] : []),
      ]),
    ];
    c.header("Content-Type", "text/csv; charset=utf-8");
    c.header(
      "Content-Disposition",
      `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    c.header("Cache-Control", "private, no-store");
    return c.body(
      `\uFEFF${lines.map((row) => row.map(cell).join(",")).join("\r\n")}`,
    );
  });
  app.get("/admin/shop/products/:id", async (c) => {
    const denied = await requireModulePage(c, "shop");
    if (denied) return denied;
    const [item, categoryResult, assignmentResult, booking] = await Promise.all([
      c.env.DB.prepare("SELECT p.*,COALESCE(v.is_pass,0) is_pass FROM product_catalog p LEFT JOIN product_vod_details v ON v.product_id=p.id WHERE p.id=?")
        .bind(c.req.param("id"))
        .first<ProductRow>(),
      c.env.DB.prepare(
        "SELECT id,name,slug,description,enabled,sort_order,catalog_type FROM product_categories WHERE enabled=1 ORDER BY sort_order,name",
      ).all<CategoryRow & {catalog_type:string|null}>(),
      c.env.DB.prepare(
        "SELECT category_id FROM product_category_assignments WHERE product_id=?",
      )
        .bind(c.req.param("id"))
        .all<{ category_id: string }>(),
      c.env.DB.prepare('SELECT * FROM product_booking_details WHERE product_id=?').bind(c.req.param("id")).first<BookingDetails>(),
    ]);
    let linkedCourses: ProductCourseLink[] | undefined;
    if (item?.catalog_type === 'vod' && c.get('enabledModuleIds').has('lms') && hasPermission(c.get('adminActor').role, 'lms.read')) {
      const { results } = await c.env.DB.prepare(`SELECT course.id,course.title,
        (SELECT COUNT(*) FROM course_products other LEFT JOIN product_vod_details detail ON detail.product_id=other.product_id WHERE other.course_id=course.id AND COALESCE(detail.is_pass,0)=0) AS product_count
        FROM course_products link JOIN courses course ON course.id=link.course_id
        WHERE link.product_id=? ORDER BY course.title,course.id`).bind(item.id).all<ProductCourseLink>();
      linkedCourses = results;
      const role = c.get('adminActor').role;
      if (item.is_pass && hasPermission(role, 'shop.manage') && hasPermission(role, 'lms.manage')) {
        return c.redirect(coursePassHref(item.id), 302);
      }
      if (item.catalog_type === 'vod' && !item.is_pass && results.length === 1 && results[0].product_count === 1) {
        return c.redirect(courseCatalogEditorHref(results[0].id),302);
      }
    }
    return item
      ? c.html(
          withAdminLocale(c.get('adminLocale'), () => productEditorPage(
            item,
            categoryResult.results.filter(category => !category.catalog_type || category.catalog_type === item?.catalog_type),
            assignmentResult.results.map((row) => row.category_id),
            undefined,
            linkedCourses,
            booking,
          )),
        )
      : c.notFound();
  });
  app.get("/admin/shop/orders/:id", async (c) => {
    const denied = await requireModulePage(c, "shop");
    if (denied) return denied;
    // 입금 기한이 지난 예약은 먼저 취소해 두어야 입금 확인 버튼이 보이지 않는다.
    await expireBookingOrders(c.env.DB);
    const item = await c.env.DB.prepare(
      `SELECT o.id,o.order_number,o.workflow_status,o.reservation_expires_at,o.subtotal_amount,o.shipping_amount,o.discount_amount,o.total_amount,o.created_at,o.customer_snapshot_cipher,o.user_id,ae.entry_type admin_entry_type,ae.reason admin_reason,ae.actor_id admin_actor,u.email user_email,p.id payment_id,p.status payment_status,p.refunded_amount,p.refund_pending_amount,p.provider,p.provider_payment_id,s.carrier,s.tracking_number,(SELECT COUNT(*) FROM order_items WHERE order_id=o.id) item_count FROM orders o LEFT JOIN users u ON u.id=o.user_id JOIN payments p ON p.order_id=o.id LEFT JOIN shipments s ON s.order_id=o.id LEFT JOIN admin_order_entries ae ON ae.order_id=o.id WHERE o.id=?`,
    )
      .bind(c.req.param("id"))
      .first<OrderDetail & { reservation_expires_at: number | null }>();
    if (!item) return c.notFound();
    type HistoryRow = { previous_status: string | null; next_status: string; reason: string | null; actor_type: string; created_at: number };
    type RefundRow = { id: string; amount: number; reason: string; status: string; created_at: number };
    const [[itemResult, historyResult, refundResult, noteResult, grantResult], bookingPanel] = await Promise.all([
      readBatch<[OrderItemRow, HistoryRow, RefundRow, OrderNoteRow, DigitalGrantRow]>(c, [
        c.env.DB.prepare(
          `SELECT i.product_name,i.product_sku,i.unit_price,i.quantity,i.requires_shipping,p.catalog_type,
            EXISTS(SELECT 1 FROM order_item_course_snapshots cs WHERE cs.order_item_id=i.id) has_course,
            EXISTS(SELECT 1 FROM order_item_digital_snapshots ds WHERE ds.order_item_id=i.id) has_digital
           FROM order_items i LEFT JOIN products p ON p.id=i.product_id WHERE i.order_id=? ORDER BY i.rowid`,
        )
          .bind(item.id),
        c.env.DB.prepare(
          `SELECT previous_status,next_status,reason,actor_type,created_at FROM order_status_history WHERE order_id=? ORDER BY created_at DESC`,
        )
          .bind(item.id),
        c.env.DB.prepare(
          `SELECT id,amount,reason,status,created_at FROM refunds WHERE order_id=? ORDER BY created_at DESC`,
        )
          .bind(item.id),
        c.env.DB.prepare(
          `SELECT id,visibility,body,author_id,created_at FROM order_notes WHERE order_id=? ORDER BY created_at DESC`,
        )
          .bind(item.id),
        c.env.DB.prepare(
          `SELECT i.product_name,g.expires_at,g.status FROM order_items i LEFT JOIN products p ON p.id=i.product_id LEFT JOIN digital_access_grants g ON g.order_item_id=i.id
           WHERE i.order_id=? AND (p.catalog_type='digital' OR EXISTS(SELECT 1 FROM order_item_digital_snapshots ds WHERE ds.order_item_id=i.id)) ORDER BY i.rowid`,
        )
          .bind(item.id),
      ]),
      loadBookingOrderPanel(c.env, item.id),
    ]);
    let customer: Record<string, string> = {};
    if (item.customer_snapshot_cipher) {
      try {
        customer = await decryptJson(
          item.customer_snapshot_cipher,
          c.env.DATA_ENCRYPTION_KEY,
        );
      } catch {
        customer = {};
      }
    }
    return c.html(
      withAdminLocale(c.get('adminLocale'), () => orderDetailPage(
        item,
        itemResult.results,
        customer,
        historyResult.results,
        refundResult.results,
        noteResult.results,
        bookingPanel ? renderBookingOrderPanel(bookingPanel, customer) : '',
        {
          error: c.req.query("error"),
          booking: Boolean(bookingPanel),
          bookingExpired: Boolean(bookingPanel && item.reservation_expires_at !== null && item.reservation_expires_at <= Date.now()),
          digitalGrants: grantResult.results,
        },
      )),
    );
  });
  registerInventoryPage(app);
  app.get("/admin/shop/categories", async (c) => {
    const denied = await requireModulePage(c, "shop");
    if (denied) return denied;
    const requested = c.req.query('type');
    const kind = adminProductKinds.find(item => item.key === requested);
    if (requested && !kind) return c.notFound();
    if (kind?.key === 'vod' && !c.get('enabledModuleIds').has('lms')) return c.notFound();
    const type = categoryScope(kind?.key ?? '');
    const count = kind?.key === 'vod' ? '(SELECT COUNT(*) FROM course_category_assignments ca WHERE ca.category_id=c.id)' : 'COUNT(p.id)';
    const { results } = await c.env.DB.prepare(`SELECT c.id,c.name,c.slug,c.description,c.enabled,c.sort_order,${count} product_count
      FROM product_categories c LEFT JOIN product_category_assignments a ON a.category_id=c.id
      LEFT JOIN products p ON p.id=a.product_id AND (?='' OR p.catalog_type=?)
      WHERE (?='' OR c.catalog_type IS NULL OR c.catalog_type=?) GROUP BY c.id ORDER BY c.sort_order,c.name`)
      .bind(type,type,type,type).all<CategoryRow>();
    return c.html(withAdminLocale(c.get('adminLocale'), () => categoriesPage(results, kind, hasPermission(c.get('adminActor').role, 'shop.manage'), c.req.query('drawer') === 'add')));
  });
  app.get("/admin/shop/refunds", async (c) => {
    const denied = await requireModulePage(c, "shop");
    if (denied) return denied;
    const requestedFilter = c.req.query("status") || "";
    const filter = ["requested", "completed", "failed"].includes(requestedFilter) ? requestedFilter : "";
    const { results } = await c.env.DB.prepare(
      `SELECT r.id,r.order_id,o.order_number,r.amount,r.reason,r.status,r.created_at,p.provider FROM refunds r JOIN orders o ON o.id=r.order_id JOIN payments p ON p.id=r.payment_id${filter ? " WHERE r.status=?" : ""} ORDER BY r.created_at DESC LIMIT 500`,
    ).bind(...(filter ? [filter] : [])).all<{
      id: string;
      order_id: string;
      order_number: string;
      amount: number;
      reason: string;
      status: string;
      provider: string;
      created_at: number;
    }>();
    return c.html(withAdminLocale(c.get('adminLocale'), () => refundsPage(results, filter, hasPermission(c.get('adminActor').role, 'payments.refund'))));
  });
  app.get("/admin/shop/settings", async (c) => {
    const denied = await requireModulePage(c, "shop");
    if (denied) return denied;
    const shopSettings = await readShopSettings(c.env.DB);
    return c.html(withAdminLocale(c.get('adminLocale'), () => shopSettingsPage(shopSettings)));
  });
}

// Shipping details and tags are no longer edited in the product form; when a request omits them the stored values stay.
const physicalDetailLimits = { weight_grams: 10_000_000, length_mm: 1_000_000, width_mm: 1_000_000, height_mm: 1_000_000 } as const;
type PhysicalDetailColumn = 'requires_shipping' | 'shipping_class' | keyof typeof physicalDetailLimits;
type ProductInput = {
  sku: string; slug: string; name: string; description: string; price: number; compareAtPrice: number | null;
  stock: number; status: string; imageKey: string; productType: string; seoTitle: string; seoDescription: string;
  tagsJson: string | null; categoryIds: string[]; physical: Partial<Record<PhysicalDetailColumn, string | number | null>>;
};

/** Validates the product form and returns either the normalized input or a Korean message for the admin modal. */
function productInput(data: Record<string, unknown>): ProductInput | string {
  const has = (key: string) => Object.hasOwn(data, key);
  // Empty numeric inputs are missing values, not zero.
  const optionalInteger = (value: unknown, max: number): number | null | undefined => {
    if (String(value ?? "").trim() === "") return null;
    return integerValue(value, 0, max) ?? undefined;
  };
  const productType = String(data.product_type || "physical");
  if (!["physical", "no_shipping", "digital"].includes(productType)) return '상품 유형을 확인해 주세요.';
  const name = requiredText(data.name, 2, 150);
  if (!name) return '상품명을 2자 이상 150자 이하로 입력해 주세요.';
  const slug = slugValue(data.slug);
  if (!slug) return '상품 주소는 영문 소문자, 숫자, 하이픈으로 100자 이하로 입력해 주세요.';
  const sku = optionalTextValue(data.sku, 80);
  if (sku === null) return 'SKU는 80자 이하로 입력해 주세요.';
  const price = optionalInteger(data.price, 1_000_000_000);
  if (typeof price !== 'number') return '판매가를 0원 이상 10억 원 이하의 정수로 입력해 주세요.';
  const compareAtPrice = optionalInteger(data.compare_at_price, 1_000_000_000);
  if (compareAtPrice === undefined) return '정상가를 0원 이상 10억 원 이하의 정수로 입력해 주세요.';
  if (compareAtPrice !== null && compareAtPrice <= price) return '정상가는 판매가보다 커야 합니다. 할인 표시가 필요 없으면 비워 두세요.';
  const stock = optionalInteger(data.stock_quantity, 1_000_000);
  if (typeof stock !== 'number') {
    return productType === 'no_shipping' ? '판매 가능 수량을 0 이상 1,000,000 이하의 정수로 입력해 주세요.' : '재고를 0 이상 1,000,000 이하의 정수로 입력해 주세요.';
  }
  const status = String(data.status || "");
  if (!Object.hasOwn(productStatusLabels, status)) return '판매 상태를 다시 선택해 주세요.';
  const imageKey = optionalTextValue(data.image_key, 250);
  if (imageKey === null) return '대표 이미지를 다시 선택해 주세요.';
  const seoTitle = optionalTextValue(data.seo_title, 150), seoDescription = optionalTextValue(data.seo_description, 320);
  if (seoTitle === null || seoDescription === null) return 'SEO 제목은 150자, SEO 설명은 320자 이하로 입력해 주세요.';
  const description = optionalTextValue(data.description, 30000);
  const formattedDescription = description === null ? null : sanitizeRichText(description).replace(/<img\b[^>]*>/gi, '');
  if (formattedDescription === null || richTextLength(formattedDescription) > 10000) return '상품 설명은 10,000자 이하로 입력해 주세요.';
  const tags = [...new Set(String(data.tags || "").split(",").map((value) => value.trim()).filter(Boolean))];
  if (tags.length > 20 || tags.some((tag) => tag.length > 40)) return '태그는 40자 이하로 20개까지 입력할 수 있습니다.';
  const categoryIds = [...new Set(Array.isArray(data.category_ids) ? data.category_ids.map(String) : [])];
  if (categoryIds.length > 20) return '카테고리는 20개까지 선택할 수 있습니다.';
  if (categoryIds.some((id) => !/^[a-f0-9]{32}$/.test(id))) return '선택한 카테고리를 다시 확인해 주세요.';
  const physical: ProductInput['physical'] = {};
  if (has('requires_shipping')) physical.requires_shipping = String(data.requires_shipping) === '0' ? 0 : 1;
  if (has('shipping_class')) {
    const shippingClass = optionalTextValue(data.shipping_class, 80);
    if (shippingClass === null) return '배송 정보(배송 클래스, 무게, 크기)를 확인해 주세요.';
    physical.shipping_class = shippingClass;
  }
  for (const [column, max] of Object.entries(physicalDetailLimits) as [keyof typeof physicalDetailLimits, number][]) {
    if (!has(column)) continue;
    const value = optionalInteger(data[column], max);
    if (value === undefined) return '배송 정보(배송 클래스, 무게, 크기)를 확인해 주세요.';
    physical[column] = value;
  }
  return {
    sku: sku.toUpperCase(), slug, name, description: formattedDescription, price, compareAtPrice, stock, status, imageKey,
    productType, seoTitle, seoDescription, tagsJson: has('tags') ? JSON.stringify(tags) : null, categoryIds, physical,
  };
}

/** Writes only the shipping details present in the request; the subtype trigger already created the row with defaults. */
function physicalProductStatements(db:D1Database,id:string,input:ProductInput) {
  // Column names come from the fixed PhysicalDetailColumn keys parsed in productInput.
  const columns = Object.keys(input.physical) as PhysicalDetailColumn[];
  if (!columns.length) return [];
  return [db.prepare(`INSERT INTO product_physical_details(product_id,${columns.join(',')})
    SELECT id,${columns.map(() => '?').join(',')} FROM products WHERE id=? AND catalog_type='physical'
    ON CONFLICT(product_id) DO UPDATE SET ${columns.map(column => `${column}=excluded.${column}`).join(',')}`)
    .bind(...columns.map(column => input.physical[column] ?? null), id)];
}
const inputCatalogType=(input:ProductInput)=>input.productType==='physical'?'physical':input.productType==='digital'?'digital':'service';
const storedProductType=(catalogType:string)=>catalogType==='physical'?'physical':catalogType==='service'?'no_shipping':'digital';
const stockConflict=(error:unknown)=>/stock_below_reserved|CHECK constraint failed: stock_quantity/i.test(String(error)+String((error as {cause?:unknown})?.cause??''));
const stockBelowReservedMessage='예약된 수량보다 재고를 적게 설정할 수 없습니다.';

export function registerShopAdminApi(app: Hono<AppEnv>) {
  registerCoursePassApi(app);
  registerDigitalAdminApi(app);
  app.post('/api/admin/shop/catalog/order/:id', async c => {
    const denied = requireEnabledModule(c, 'shop');
    if (denied) return denied;
    const db = c.env.DB;
    const type = c.req.query('type') ?? '';
    const learningEnabled = c.get('enabledModuleIds')?.has('lms') ?? false;
    const passes = c.req.query('scope') === 'passes';
    if (passes) {
      const denied = requireEnabledModule(c, 'lms');
      if (denied) return denied;
      if (type !== 'vod') return c.json({ error: 'invalid_type' }, 400);
    }
    const { direction, position, targetId, placement } = await readJson(c.req);
    if ((type && !Object.hasOwn(catalogTypes, type)) || (type === 'vod' && !learningEnabled)) {
      return c.json({ error: 'invalid_type' }, 400);
    }
    const order = await readCatalogOrder(db);
    const { results } = await db.prepare(`SELECT catalog.row_key,catalog.catalog_type,catalog.is_pass FROM (${catalogSql(learningEnabled)}) catalog ${catalogOrderJoin} ${catalogOrderBy}`)
      .bind(order ?? '[]').all<{ row_key: string; catalog_type: string; is_pass: number }>();
    const inScope = (item: typeof results[number]) => (!type || item.catalog_type === type)
      && (type !== 'vod' || Boolean(item.is_pass) === passes);
    const ids = results.filter(inScope).map(item => item.row_key);
    const id = c.req.param('id');
    const from = ids.indexOf(id);
    if (from === -1) return c.json({ error: 'not_found' }, 404);
    let to: number;
    if (direction === 'up' || direction === 'down') {
      to = Math.min(ids.length - 1, Math.max(0, from + (direction === 'up' ? -1 : 1)));
    } else if (typeof position === 'number' && Number.isSafeInteger(position) && position >= 1 && position <= ids.length) {
      to = position - 1;
    } else if (typeof targetId === 'string' && (placement === 'before' || placement === 'after')) {
      const target = ids.indexOf(targetId);
      if (target === -1) return c.json({ error: 'not_found' }, 404);
      to = target === from ? from : target + Number(placement === 'after') - Number(from < target);
    } else {
      return c.json({ error: 'invalid_input' }, 400);
    }
    if (from === to) return c.json({ ok: true });
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    // Replace only the slots belonging to the selected type.
    let next = 0;
    const keys = results.map(item => inScope(item) ? ids[next++] : item.row_key);
    const updated = JSON.stringify(keys);
    const now = Date.now();
    const write = order === null
      ? db.prepare('INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,?) ON CONFLICT(setting_key) DO NOTHING').bind(catalogOrderKey, updated, now)
      : db.prepare('UPDATE site_settings SET setting_value=?,updated_at=? WHERE setting_key=? AND setting_value=?').bind(updated, now, catalogOrderKey, order);
    if (!(await write.run()).meta.changes) {
      return c.json({ error: 'order_changed', message: '목록 순서가 변경되었습니다. 새로고침 후 다시 시도하세요.' }, 409);
    }
    return c.json({ ok: true });
  });
  app.patch('/api/admin/shop/products/:id/status', async c => {
    const denied = requireEnabledModule(c, 'shop');
    if (denied) return denied;
    const id = c.req.param('id');
    const status = String((await readJson(c.req)).status);
    if (!Object.hasOwn(productStatusLabels, status)) return c.json({ error: 'invalid_status' }, 400);
    if (status === 'active' && await coursePassHasUnavailableCourses(c.env.DB, id)) {
      return c.json({ error: 'courses_not_published', message: tAdmin('판매를 시작하려면 포함 강의를 모두 유료 공개 상태로 설정해 주세요.', c.get('adminLocale')) }, 400);
    }
    if (await digitalSaleBlocked(c.env.DB, id, status)) {
      return c.json({ error: 'digital_file_required', message: tAdmin(digitalFileRequiredMessage, c.get('adminLocale')) }, 400);
    }
    const result = await c.env.DB.prepare('UPDATE products SET status=?,updated_at=? WHERE id=?').bind(status,Date.now(),id).run();
    if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
    await auditFor(c, 'product.status', 'product', id, { status }).run();
    return c.json({ ok: true });
  });
  app.post('/api/admin/shop/products/:id/archive', async c => {
    const denied = requireEnabledModule(c, 'shop');
    if (denied) return denied;
    const id = c.req.param('id');
    const result = await c.env.DB.prepare("UPDATE products SET status='archived',updated_at=? WHERE id=? AND status<>'archived'")
      .bind(Date.now(), id).run();
    if (result.meta.changes) {
      await auditFor(c, 'product.archive', 'product', id).run();
    } else if (!await c.env.DB.prepare('SELECT id FROM products WHERE id=?').bind(id).first()) {
      return c.json({ error: 'not_found' }, 404);
    }
    return c.json({ ok: true });
  });
  registerCommerceAdminApi(app);
  app.post("/api/admin/shop/products", bodyLimit({
    maxSize:11*1024*1024,
    onError:c=>c.json({error:'file_too_large',message:'다운로드 파일은 10MB 이하여야 합니다.'},413),
  }), async (c) => {
    const denied = requireEnabledModule(c, "shop");
    if (denied) return denied;
    const multipart=c.req.header('content-type')?.toLowerCase().startsWith('multipart/form-data')??false;
    const data=multipart?await c.req.parseBody({ all: true }):await readJson(c.req);
    const id=randomHex(16),now=Date.now();
    if(multipart){
      const prefix=data.product_type==='digital'?'DL':data.product_type==='no_shipping'?'SVC':'PHY';
      const nameSlug=String(data.name??'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70).replace(/-+$/,'');
      data.slug=String(data.slug??'').trim()||(nameSlug||'product')+'-'+id.slice(0,12);
      data.sku=String(data.sku??'').trim()||prefix+'-'+id.slice(0,12).toUpperCase();
      if(typeof data.category_ids==='string')data.category_ids=data.category_ids?[data.category_ids]:[];
    }
    const locale = c.get('adminLocale');
    const input = productInput(data);
    if (typeof input === 'string') return c.json({ error: "invalid_input", message: tAdmin(input, locale) }, 400);
    const booking = data.booking === '1' ? readBookingDetails(data as Record<string, unknown>, input.price) : null;
    if (data.booking === '1' && (!booking || input.productType !== 'no_shipping'))
      return c.json({ error: 'invalid_booking', message: tAdmin('예약 정보를 확인해 주세요. 회차 방식은 시간(HH:MM)을 하나 이상 입력하고, 예약금은 판매 가격 이하여야 합니다.', locale) }, 400);
    if (!(await categoryIdsExist(c.env.DB,input.categoryIds,inputCatalogType(input))))
      return c.json({ error: "invalid_categories", message: tAdmin('선택한 카테고리를 다시 확인해 주세요.', locale) }, 400);
    const digital=multipart&&input.productType==='digital';
    const file=data.digital_file;
    const upload=digital&&file instanceof File&&(file.name||file.size)?await digitalUpload(file,data.duration_days):null;
    if(upload&&'error' in upload)return c.json({error:'invalid_digital_file',message:tAdmin(upload.error,locale)},400);
    if(digitalSaleNeedsFile(inputCatalogType(input),input.status,Boolean(upload)))return c.json({error:'digital_file_required',message:tAdmin(digitalFileRequiredMessage,locale)},400);
    if(upload)await c.env.STORAGE.put(upload.key,upload.bytes,{httpMetadata:{contentType:upload.mime}});
    try {
      await c.env.DB.batch([
      c.env.DB.prepare(
        "INSERT INTO products(id,sku,slug,name,description,price,compare_at_price,stock_quantity,status,image_key,catalog_type,seo_title,seo_description,tags_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      ).bind(
        id,
        input.sku || null,
        input.slug,
        input.name,
        input.description,
        input.price,
        input.compareAtPrice ?? null,
        input.stock,
        input.status,
        input.imageKey || null,
        inputCatalogType(input),
        input.seoTitle,
        input.seoDescription,
        input.tagsJson ?? '[]',
        now,
        now,
      ),
      c.env.DB.prepare('UPDATE products SET catalog_type=? WHERE id=?').bind(inputCatalogType(input),id),
      ...physicalProductStatements(c.env.DB,id,input),
      ...(booking?[bookingDetailsStatement(c.env.DB,id,booking,now)]:[]),
      ...(upload?attachDigitalUpload(c.env.DB,id,upload):[]),
      c.env.DB.prepare(
        "INSERT INTO inventory_movements(id,product_id,quantity_delta,reason,created_at) VALUES(?,?,?,?,?)",
      ).bind(randomHex(16), id, input.stock, "initial_stock", now),
      auditFor(c, "product.create", "product", id, {
        status: input.status,
        stock: input.stock,
      }),
      ...input.categoryIds.map((categoryId, index) =>
        c.env.DB.prepare(
          `INSERT INTO product_category_assignments(product_id,category_id,is_primary,created_at) VALUES(?,?,?,?)`,
        ).bind(id, categoryId, index === 0 ? 1 : 0, now),
      ),
      ]);
    } catch(error) {
      if(upload)await c.env.STORAGE.delete(upload.key).catch(()=>undefined);
      if(/unique constraint failed: products\.(?:sku|slug)/i.test(String(error)+String((error as {cause?:unknown})?.cause??''))){
        return c.json({error:'product_conflict',message:tAdmin('이미 사용 중인 SKU 또는 상품 주소입니다.',locale)},409);
      }
      throw error;
    }
    await syncMediaUsage(c.env.DB, input.imageKey, "product", id, "image");
    return c.json({ ok: true, id }, 201);
  });
  app.patch("/api/admin/shop/products/:id", async (c) => {
    const denied = requireEnabledModule(c, "shop");
    if (denied) return denied;
    const locale = c.get('adminLocale');
    const data = await readJson(c.req);
    const current = await c.env.DB.prepare(
      "SELECT p.stock_quantity,p.reserved_quantity,p.catalog_type,d.file_id digital_file_id FROM products p LEFT JOIN product_digital_details d ON d.product_id=p.id WHERE p.id=?",
    )
      .bind(c.req.param("id"))
      .first<{ stock_quantity: number; reserved_quantity: number; catalog_type: string; digital_file_id: string | null }>();
    if (!current) return c.json({ error: "not_found" }, 404);
    // The product type is fixed after creation: switching it would drop subtype details such as the download file.
    const input = productInput({ ...data, product_type: storedProductType(current.catalog_type) });
    if (typeof input === 'string') return c.json({ error: "invalid_input", message: tAdmin(input, locale) }, 400);
    const bookingProduct = data.booking === '1' || Boolean(await c.env.DB.prepare('SELECT 1 FROM product_booking_details WHERE product_id=?').bind(c.req.param("id")).first());
    const booking = bookingProduct ? readBookingDetails(data, input.price) : null;
    if (bookingProduct && (!booking || input.productType !== 'no_shipping'))
      return c.json({ error: 'invalid_booking', message: tAdmin('예약 정보를 확인해 주세요. 회차 방식은 시간(HH:MM)을 하나 이상 입력하고, 예약금은 판매 가격 이하여야 합니다.', locale) }, 400);
    // Apply only the change made in the form so stock used by orders after the page loaded is kept.
    const hasOriginal = data.original_stock_quantity !== undefined && String(data.original_stock_quantity).trim() !== '';
    const originalStock = hasOriginal ? integerValue(data.original_stock_quantity, 0, 1_000_000) : current.stock_quantity;
    if (originalStock === null) return c.json({ error: "invalid_input", message: tAdmin('재고 정보를 확인하지 못했습니다. 화면을 새로고침한 뒤 다시 저장해 주세요.', locale) }, 400);
    const delta = input.stock - originalStock;
    if (current.stock_quantity + delta < Math.max(0, current.reserved_quantity))
      return c.json({ error: "stock_below_reserved", message: tAdmin(stockBelowReservedMessage, locale) }, 409);
    const linkedCourse=await c.env.DB.prepare('SELECT 1 FROM course_products WHERE product_id=? LIMIT 1').bind(c.req.param("id")).first();
    const vod = current.catalog_type === 'vod' || Boolean(linkedCourse);
    if (!(await categoryIdsExist(c.env.DB,input.categoryIds,vod?'vod':inputCatalogType(input))))
      return c.json({ error: 'invalid_categories', message: tAdmin('선택한 카테고리를 다시 확인해 주세요.', locale) }, 400);
    if (vod && input.status === 'active' && await coursePassHasUnavailableCourses(c.env.DB, c.req.param('id'))) {
      return c.json({ error: 'courses_not_published', message: tAdmin('판매를 시작하려면 포함 강의를 모두 유료 공개 상태로 설정해 주세요.', locale) }, 400);
    }
    if (digitalSaleNeedsFile(current.catalog_type, input.status, Boolean(current.digital_file_id)))
      return c.json({ error: 'digital_file_required', message: tAdmin(digitalFileRequiredMessage, locale) }, 400);
    const now = Date.now();
    const statements = [
      c.env.DB.prepare(
        "UPDATE products SET sku=?,slug=?,name=?,description=?,price=?,compare_at_price=?,stock_quantity=stock_quantity+?,status=?,image_key=?,seo_title=?,seo_description=?,tags_json=COALESCE(?,tags_json),updated_at=? WHERE id=?",
      ).bind(
        input.sku || null,
        input.slug,
        input.name,
        input.description,
        input.price,
        input.compareAtPrice ?? null,
        delta,
        input.status,
        input.imageKey || null,
        input.seoTitle,
        input.seoDescription,
        input.tagsJson,
        now,
        c.req.param("id"),
      ),
      ...physicalProductStatements(c.env.DB,c.req.param('id'),input),
      ...(booking?[bookingDetailsStatement(c.env.DB,c.req.param('id'),booking,now)]:[]),
      auditFor(c, "product.update", "product", c.req.param("id"), {
        status: input.status,
        stockDelta: delta,
        productType: input.productType,
      }),
      c.env.DB.prepare(
        `DELETE FROM product_category_assignments WHERE product_id=?`,
      ).bind(c.req.param("id")),
      ...input.categoryIds.map((categoryId, index) =>
        c.env.DB.prepare(
          `INSERT INTO product_category_assignments(product_id,category_id,is_primary,created_at) VALUES(?,?,?,?)`,
        ).bind(c.req.param("id"), categoryId, index === 0 ? 1 : 0, now),
      ),
    ];
    if (delta)
      statements.push(
        c.env.DB.prepare(
          "INSERT INTO inventory_movements(id,product_id,quantity_delta,reason,created_at) VALUES(?,?,?,?,?)",
        ).bind(
          randomHex(16),
          c.req.param("id"),
          delta,
          "admin_adjustment",
          now,
        ),
      );
    // The stock invariant triggers abort the whole batch if an order reserved the stock in the meantime.
    if (delta) await ensureShopDatabaseInvariants(c.env.DB);
    try {
      await c.env.DB.batch(statements);
    } catch (error) {
      if (stockConflict(error)) return c.json({ error: "stock_below_reserved", message: tAdmin(stockBelowReservedMessage, locale) }, 409);
      if (/unique constraint failed: products\.(?:sku|slug)/i.test(String(error)+String((error as {cause?:unknown})?.cause??''))) {
        return c.json({ error: 'product_conflict', message: tAdmin('이미 사용 중인 SKU 또는 상품 주소입니다.', locale) }, 409);
      }
      throw error;
    }
    await syncMediaUsage(
      c.env.DB,
      input.imageKey,
      "product",
      c.req.param("id"),
      "image",
    );
    const stock = await c.env.DB.prepare('SELECT stock_quantity FROM products WHERE id=?').bind(c.req.param("id")).first<number>('stock_quantity');
    return c.json({ ok: true, stock });
  });
  app.patch('/api/admin/shop/categories/:id/status', async c => {
    const denied = requireEnabledModule(c, 'shop');
    if (denied) return denied;
    const id = c.req.param('id');
    const status = String((await readJson(c.req)).status);
    if (!['0', '1'].includes(status)) return c.json({ error: 'invalid_status' }, 400);
    const result = await c.env.DB.prepare('UPDATE product_categories SET enabled=?,updated_at=? WHERE id=?').bind(Number(status),Date.now(),id).run();
    if (!result.meta.changes) return c.json({ error: 'not_found' }, 404);
    await auditFor(c, 'product_category.status', 'product_category', id, { enabled: status === '1' }).run();
    return c.json({ ok: true });
  });
  app.post("/api/admin/shop/categories", async (c) => {
    const denied = requireApiPermission(c, "shop.manage");
    if (denied) return denied;
    const data = await readJson(c.req);
    const name = requiredText(data.name, 1, 100);
    const rawSlug = data.slug ?? '';
    const manualSlug = rawSlug === '' ? '' : slugValue(rawSlug);
    const description = optionalTextValue(data.description, 1000);
    const sortOrder = integerValue(data.sortOrder ?? 0, 0, 100000);
    const catalogType = data.catalogType === undefined ? null : adminProductKinds.find(item => item.key === data.catalogType)?.key;
    const locale = c.get('adminLocale');
    if (!name || manualSlug === null || description === null || sortOrder === null || catalogType === undefined)
      return c.json({ error: "invalid_input", message: tAdmin('카테고리 이름, 주소와 정렬 순서를 확인해 주세요.', locale) }, 400);
    const id = randomHex(16),
      now = Date.now();
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-+|-+$/g, '');
    const slug = manualSlug || `${base || 'category'}-${id.slice(0, 12)}`;
    try {
      await c.env.DB.batch([
        c.env.DB.prepare(
          `INSERT INTO product_categories(id,name,slug,description,enabled,sort_order,created_at,updated_at,catalog_type) VALUES(?,?,?,?,1,?,?,?,?)`,
        ).bind(id, name, slug, description, sortOrder, now, now, catalogType === 'booking' ? 'service' : catalogType),
        auditFor(c, "product_category.create", "product_category", id, {
          name,
          slug,
        }),
      ]);
    } catch (error) {
      if (!/UNIQUE constraint failed: product_categories\.slug/i.test(String(error) + String((error as Error)?.cause ?? ''))) throw error;
      return c.json(
        { error: "category_conflict", message: tAdmin('이미 사용 중인 슬러그입니다.', locale) },
        409,
      );
    }
    return c.json({ ok: true, id }, 201);
  });
  app.post("/api/admin/shop/inventory/:id/adjust", async (c) => {
    const denied = requireApiPermission(c, "shop.manage");
    if (denied) return denied;
    const data = await readJson(c.req),
      delta = integerValue(data.quantityDelta, -1000000, 1000000),
      reason = requiredText(data.reason, 2, 200);
    const locale = c.get("adminLocale");
    if (delta === null || delta === 0 || !reason)
      return c.json({ error: "invalid_input", message: tAdmin("0이 아닌 증감 수량과 2자 이상의 조정 사유를 입력해 주세요.", locale) }, 400);
    const product = await c.env.DB.prepare(
      `SELECT stock_quantity,reserved_quantity FROM products WHERE id=?`,
    )
      .bind(c.req.param("id"))
      .first<{ stock_quantity: number; reserved_quantity: number }>();
    if (!product) return c.json({ error: "not_found" }, 404);
    const belowReserved = () => c.json({ error: "stock_below_reserved", message: tAdmin("예약 수량보다 재고를 낮출 수 없습니다.", locale) }, 409);
    const projected = product.stock_quantity + delta;
    if (projected < product.reserved_quantity || projected < 0) return belowReserved();
    const now = Date.now();
    // Add the delta in SQL so orders placed between the read and the write are not undone.
    await ensureShopDatabaseInvariants(c.env.DB);
    try { await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE products SET stock_quantity=stock_quantity+?,updated_at=? WHERE id=?`,
      ).bind(delta, now, c.req.param("id")),
      c.env.DB.prepare(
        `INSERT INTO inventory_movements(id,product_id,quantity_delta,reason,reference_type,reference_id,created_at) VALUES(?,?,?,?,?,?,?)`,
      ).bind(
        randomHex(16),
        c.req.param("id"),
        delta,
        reason,
        "admin",
        c.get("adminActor").username,
        now,
      ),
      auditFor(c, "inventory.adjust", "product", c.req.param("id"), {
        delta,
        reason,
      }),
    ]); } catch (error) {
      if (stockConflict(error)) return belowReserved();
      throw error;
    }
    const stock = await c.env.DB.prepare('SELECT stock_quantity FROM products WHERE id=?').bind(c.req.param("id")).first<number>('stock_quantity');
    return c.json({ ok: true, stock });
  });
  app.post("/api/admin/shop/orders/:id/notes", async (c) => {
    const denied = requireApiPermission(c, "orders.fulfill");
    if (denied) return denied;
    const data = await readJson(c.req),
      visibility = String(data.visibility || ""),
      body = requiredText(data.body, 1, 2000);
    if (!["internal", "customer"].includes(visibility) || !body)
      return c.json({ error: "invalid_input" }, 400);
    const order = await c.env.DB.prepare(`SELECT id FROM orders WHERE id=?`)
      .bind(c.req.param("id"))
      .first();
    if (!order) return c.json({ error: "not_found" }, 404);
    const id = randomHex(16),
      now = Date.now(),
      actor = c.get("adminActor").username;
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO order_notes(id,order_id,visibility,body,author_id,created_at) VALUES(?,?,?,?,?,?)`,
      ).bind(id, c.req.param("id"), visibility, body, actor, now),
      auditFor(c, "order.note.create", "order", c.req.param("id"), {
        visibility,
        noteId: id,
      }),
    ]);
    return c.json({ ok: true, id }, 201);
  });
  app.post("/api/admin/shop/orders/bulk", bulkOrders);
  app.post("/api/admin/shop/orders/:id/transition", async (c) => {
    const denied = requireApiPermission(c, "orders.fulfill");
    if (denied) return denied;
    const data = await readJson(c.req);
    const status = String(data.status || "") as OrderStatus;
    if (!["preparing", "shipped", "completed", "cancelled"].includes(status))
      return c.json({ error: "invalid_status" }, 400);
    const actor = c.get("adminActor");
    const result = await transitionOrder(
      c.env.DB,
      c.req.param("id"),
      status,
      actor.username,
      {
        carrier: String(data.carrier || ""),
        trackingNumber: String(data.trackingNumber || ""),
      },
      { completeUnshipped: true },
    );
    if (result.status === 200)
      await auditFor(c, "order.transition", "order", c.req.param("id"), {
        status,
      }).run();
    return c.json(result.body, result.status as 200 | 400 | 404 | 409);
  });
  app.post("/api/admin/shop/orders/:id/refunds", async (c) => {
    const denied = requireApiPermission(c, "payments.refund");
    if (denied) return denied;
    const data = await readJson(c.req);
    const amount = integerValue(data.amount, 1, 1_000_000_000);
    if (amount === null) return c.json({ error: "invalid_amount" }, 400);
    const result = await requestRefund(
      c.env,
      c.req.param("id"),
      amount,
      String(data.reason || ""),
      c.get("adminActor").username,
    );
    if (result.status === 201)
      await auditFor(c, "refund.request", "order", c.req.param("id"), {
        amount,
      }).run();
    return c.json(result.body, result.status as 201 | 400 | 404 | 409);
  });
  app.post("/api/admin/shop/refunds/:id/manual-status", async (c) => {
    const denied = requireApiPermission(c, "payments.refund");
    if (denied) return denied;
    const data = await readJson(c.req),
      action = String(data.action || "");
    if (!["completed", "failed"].includes(action))
      return c.json({ error: "invalid_input" }, 400);
    const row = await c.env.DB.prepare(
      `SELECT r.id,r.amount,r.status,p.provider,p.provider_payment_id FROM refunds r JOIN payments p ON p.id=r.payment_id WHERE r.id=?`,
    )
      .bind(c.req.param("id"))
      .first<{
        id: string;
        amount: number;
        status: string;
        provider: string;
        provider_payment_id: string;
      }>();
    if (!row) return c.json({ error: "not_found" }, 404);
    if (row.provider !== "manual" || row.status !== "requested")
      return c.json({ error: "invalid_refund_state" }, 409);
    const event = {
      provider: "manual",
      eventId: `manual-refund:${row.id}:${action}`,
      paymentId: row.provider_payment_id,
      type: (action === "completed" ? "refund.completed" : "refund.failed") as
        | "refund.completed"
        | "refund.failed",
      amount: row.amount,
      refundId: row.id,
      providerRefundId: action === "completed" ? `manual_${row.id}` : undefined,
    };
    const result = await processPaymentWebhook(
      c.env,
      event,
      JSON.stringify(event),
    );
    if (result.status === 200) {
      await processCommerceAccessOutbox(c.env);
      await auditFor(c, `refund.manual.${action}`, "refund", row.id, {
        amount: row.amount,
      }).run();
    }
    return c.json(result.body, result.status as 200 | 400 | 422);
  });
  app.post("/api/admin/shop/settings", async (c) => {
    const denied = requireApiPermission(c, "shop.manage");
    if (denied) return denied;
    const data = await readJson(c.req);
    const shippingFee = integerValue(data.shippingFee, 0, 10_000_000),
      freeShippingThreshold = integerValue(
        data.freeShippingThreshold,
        0,
        1_000_000_000,
      ),
      autoCompleteDays = integerValue(data.autoCompleteDays, 1, 90);
    if (
      shippingFee === null ||
      freeShippingThreshold === null ||
      autoCompleteDays === null
    )
      return c.json({ error: "invalid_input" }, 400);
    const values: Record<string, string> = {
      shop_shipping_fee: String(shippingFee),
      shop_free_shipping_threshold: String(freeShippingThreshold),
      shop_auto_complete_days: String(autoCompleteDays),
    };
    const now = Date.now();
    await c.env.DB.batch([
      ...shopSettingKeys
        .filter((key) => key in values)
        .map((key) =>
          c.env.DB.prepare(
            `INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at`,
          ).bind(key, values[key], now),
        ),
      auditFor(c, "shop.settings.update", "settings", "shop", values),
    ]);
    return c.json({ ok: true });
  });
}

export function registerShopAdminCmsPages(app: Hono<AppEnv>) {
  app.get("/admin/shop/orders/refunds", (c) =>
    c.redirect("/admin/shop/refunds", 301),
  );
}
