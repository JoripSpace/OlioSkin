import { readBatch } from '../../../admin/read-batch.ts';
import { readSchedule, type Schedule } from './schedule.ts';
import type { Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { tAdmin, adminHtml as html, adminLocale, formatAdminWon as won, withAdminLocale } from '../../../admin/locale.ts';
import { adminCreateDrawer, adminCreateDrawerHref, adminDrawerActions, adminLayout, adminListHeading, formatDate } from '../../../admin/ui.ts';
import { requireModulePage } from '../../../admin/access.ts';
import { hasPermission } from '../../../admin/permissions.ts';
import { auditFor } from '../../../admin/audit.ts';
import { decryptJson, isSameOrigin, randomHex } from '../../../security.ts';
import type { AppEnv } from '../../../types.ts';
import { productCatalogHref } from '../../../admin/modules.ts';
import {
  addDays, bookingSettingsKey, parseStoredBookingSettings, bookingAttendanceLabels, isDate, isTime, kstDate, readBookingSettings, refundPercent,
  type BookingAttendance, type BookingClosure, type BookingProduct, type BookingSettings,
} from './domain.ts';
import {
  bookingOrderSql, bookingProductsQuery, sortBookingProducts, expiredBookingQuery, expireSelectedBookings, loadBookingSettings, recordAttendance, saveBookingSettings,
  type BookingOrderRow, type RefundAccount,
} from './service.ts';

type AdminContext = Context<AppEnv>;
type Bindings = AppEnv['Bindings'];
const base = '/admin/shop/bookings';
const english = () => adminLocale() === 'en';
const quantity = (count: number, unit = '명') => unit === '명' && english() ? `${count} ${count === 1 ? 'person' : 'people'}` : `${count}${unit}`;
function slotOrders(date: string, productId: string, time: string, count = 0) {
  if (!count) return '—';
  const params = new URLSearchParams({
    type:'booking', dateBy:'visit', from:date, to:date, slotProduct:productId, slotTime:time || 'daily',
  });
  const label = english() ? `View ${count} order${count===1?'':'s'}` : `주문 ${count}건 보기`;
  return html`<a class="table-action" href="${'/admin/shop/orders?' + params}">${label}</a>`;
}
const slotLabel = (time: string) => time || tAdmin('하루 단위');

const errorMessages: Record<string, string> = {
  invalid_settings: '예약 설정을 확인해 주세요. 환불 규정은 일수와 비율을 숫자로 입력합니다.',
  invalid_closure: '휴무 날짜와 시간을 확인해 주세요.',
  invalid_transition: '이 예약은 이용 완료로 바꿀 수 없습니다. 예약금 입금이 확인된 예약만 처리할 수 있습니다.',
};

function notice(c: AdminContext) {
  const error = c.req.query('error');
  if (error) return html`<div hidden data-admin-form-error="${tAdmin(errorMessages[error] ?? '입력값을 확인해 주세요.')}"></div>`;
  return c.req.query('saved') ? html`<p class="form-message" role="status">${tAdmin('저장했습니다.')}</p>` : '';
}

function page(c: AdminContext, title: string, active: string, body: () => ReturnType<typeof html>) {
  return c.html(withAdminLocale(c.get('adminLocale'), () => adminLayout(tAdmin(title), html`<div class="admin-page">${notice(c)}${body()}</div>`, active)));
}

function field(id: string, label: string, control: ReturnType<typeof html>, help = '', full = false) {
  return html`<div class="${full ? 'field full' : 'field'}">${label ? html`<label for="${id}">${tAdmin(label)}</label>` : ''}${control}${help ? html`<small>${tAdmin(help)}</small>` : ''}</div>`;
}

function section(title: string, description: string, body: ReturnType<typeof html>) {
  return html`<section class="settings-section settings-fields-section"><div class="settings-section-heading"><div><h3>${tAdmin(title)}</h3>${description ? html`<p>${tAdmin(description)}</p>` : ''}</div></div>${body}</section>`;
}

/** 주문 상세 화면의 예약 정보 패널 */
export type BookingOrderPanel = { row: BookingOrderRow; settings: BookingSettings; refund: RefundAccount | null };
/** 예약 신청 때 암호화해 둔 예약자 입력값 */
export type BookingCustomer = { email?: string; depositor?: string; memo?: string };

export async function loadBookingOrderPanel(env: Bindings, orderId: string): Promise<BookingOrderPanel | null> {
  const row = await env.DB.prepare(`SELECT booking.*,
    (SELECT refund_cipher FROM order_item_bookings WHERE order_id=booking.order_id LIMIT 1) refund_cipher,
    (SELECT setting_value FROM site_settings WHERE setting_key=?) booking_settings
    FROM (${bookingOrderSql} WHERE o.id=? LIMIT 1) booking`)
    .bind(bookingSettingsKey,orderId).first<BookingOrderRow & { refund_cipher: string | null; booking_settings: string | null }>();
  if (!row) return null;
  let refund: RefundAccount | null = null;
  if (row.refund_cipher) {
    try { refund = await decryptJson<RefundAccount>(row.refund_cipher, env.DATA_ENCRYPTION_KEY); } catch { refund = null; }
  }
  return { row, settings: parseStoredBookingSettings(row.booking_settings), refund };
}

export function renderBookingOrderPanel({ row, settings, refund }: BookingOrderPanel, customer: BookingCustomer = {}) {
  const percent = refundPercent(settings.refundRules, row.visit_date, Date.now());
  const suggested = row.refund_suggested ?? Math.floor(row.deposit_amount * percent / 100);
  const canRecord = ['paid', 'preparing'].includes(row.workflow_status);
  return html`<section class="panel"><div class="panel-heading"><div><h3>${tAdmin('예약 정보')}</h3></div><span class="publish-state ${row.attendance === 'attended' ? 'on' : row.attendance === 'no_show' ? 'off' : 'pending'}">${tAdmin(bookingAttendanceLabels[row.attendance as BookingAttendance] ?? row.attendance)}</span></div>
    <dl class="contact-list">
      <div><dt>${tAdmin('이용 일시')}</dt><dd><strong>${row.visit_date} ${slotLabel(row.session_time)}</strong></dd></div>
      <div><dt>${tAdmin('수량')}</dt><dd>${quantity(row.quantity, row.unit_label)}</dd></div>
      <div><dt>${tAdmin('이용 금액')}</dt><dd>${won(row.list_amount)}</dd></div>
      <div><dt>${tAdmin('예약금')}</dt><dd>${won(row.deposit_amount)}</dd></div>
      <div><dt>${tAdmin('현장 잔금')}</dt><dd>${won(row.list_amount - row.deposit_amount)}</dd></div>
      <div><dt>${tAdmin('입금자명')}</dt><dd>${customer.depositor || '—'}</dd></div>
      <div><dt>${tAdmin('이메일')}</dt><dd>${customer.email || '—'}</dd></div>
      <div><dt>${tAdmin('요청 사항')}</dt><dd>${customer.memo || '—'}</dd></div>
      ${row.workflow_status === 'cancel_requested' || refund ? html`<div><dt>${tAdmin('환불 안내 금액')}</dt><dd>${won(suggested)} <span class="muted">(${tAdmin('환불 규정')} ${percent}%)</span></dd></div>
        <div><dt>${tAdmin('환불 계좌')}</dt><dd>${refund ? `${refund.bank} ${refund.account} (${refund.holder})` : '—'}</dd></div>` : ''}
    </dl>
    ${canRecord ? html`<form class="booking-order-actions" method="post" action="${base + '/orders/' + row.order_id + '/attendance'}">
      <button class="button" type="submit" name="attendance" value="attended">${tAdmin('이용 완료')}</button>
      <button class="button ghost" type="submit" name="attendance" value="no_show">${tAdmin('노쇼')}</button>
    </form>` : ''}
  </section>`;
}

const schedulePath = base + '/schedule';
const scheduleDate = (date:string) => schedulePath+'?date='+date;
const dateLabel = (date:string, monthOnly=false) => new Intl.DateTimeFormat(english()?'en-US':'ko-KR',{
  year:'numeric', month:'long', ...(!monthOnly?{day:'numeric',weekday:'short'} as const:{}),timeZone:'UTC',
}).format(new Date(date+'T00:00:00Z'));

function calendarView({selected,today,days}:Schedule) {
  const first=days[0].date;
  const prev=addDays(first,-1).slice(0,7),next=addDays(days[days.length-1].date,1).slice(0,7);
  const offset=new Date(first+'T00:00:00Z').getUTCDay();
  const weekdays=english()?['Sun','Mon','Tue','Wed','Thu','Fri','Sat']:['일','월','화','수','목','금','토'];
  const states={closed:'휴무',full:'정원 마감',ended:'예약 마감',early:'오픈 전',off:'',open:'예약 가능'};
  const spacer=(count:number)=>Array.from({length:count},()=>html`<span class="bc-blank" aria-hidden="true"></span>`);
  return html`<section class="booking-calendar" aria-labelledby="booking-month">
    <div class="bc-toolbar">
      <div class="bc-month">
        <a class="bc-arrow" href="${schedulePath+'?month='+prev}" aria-label="${tAdmin('이전 달')}">${monthArrow(false)}</a>
        <h3 id="booking-month">${dateLabel(first,true)}</h3>
        <a class="bc-arrow" href="${schedulePath+'?month='+next}" aria-label="${tAdmin('다음 달')}">${monthArrow(true)}</a>
      </div>
      <div class="bc-actions">
        <a class="button ghost small" href="${scheduleDate(today)}">${tAdmin('오늘')}</a>
        <a class="button ghost small" href="${schedulePath}">${tAdmin('가까운 운영일')}</a>
      </div>
    </div>
    <div class="bc-grid">
      ${weekdays.map(label=>html`<span class="bc-weekday">${label}</span>`)}
      ${spacer(offset)}
      ${days.map(day=>{
        const active=day.date===selected;
        const available=day.state==='open';
        const state=day.date<today && day.state==='ended'?'':states[day.state];
        const left=available && !day.mixed ? `${tAdmin('잔여')} ${quantity(day.remaining,day.unit)}` : state?tAdmin(state):'';
        const held=day.booked ? day.mixed?tAdmin('예약 있음'):`${tAdmin('예약')} ${quantity(day.booked,day.unit)}` : '';
        return html`<a class="bc-day bc-${day.state}${active?' is-selected':''}${day.date===today?' is-today':''}" href="${scheduleDate(day.date)}"
          aria-label="${[dateLabel(day.date),day.date===today?tAdmin('오늘'):'',held,left].filter(Boolean).join(', ')}"${active?html` aria-current="date"`:''}>
          <time datetime="${day.date}">${Number(day.date.slice(8))}</time>
          ${held?html`<span class="bc-held">${held}</span>`:''}
          ${left?html`<span class="bc-left">${left}</span>`:''}
        </a>`;
      })}
      ${spacer((7-(offset+days.length)%7)%7)}
    </div>
  </section>`;
}

function monthArrow(next:boolean) {
  return html`<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${next?'M6 3l5 5-5 5':'M10 3L5 8l5 5'}"/></svg>`;
}

function scheduleView(schedule:Schedule) {
  const {selected:date,groups}=schedule;
  const jump=html`<form class="bc-jump" method="get" action="${schedulePath}">
    <input class="date-filter" aria-label="${tAdmin('날짜')}" type="date" name="date" value="${date}" required/>
    <button class="button ghost small" type="submit">${tAdmin('이동')}</button></form>`;
  return html`${adminListHeading('예약 현황', '날짜를 선택하면 회차별 예약과 정원을 확인할 수 있습니다. 입금 대기 중인 예약도 정원에 포함됩니다.', null, jump)}
    ${calendarView(schedule)}
    <section class="panel admin-list-panel booking-day-panel">
      <div class="bc-detail-heading">
        <div class="bc-month">
          <a class="bc-arrow" href="${scheduleDate(addDays(date,-1))}" aria-label="${tAdmin('이전 날')}">${monthArrow(false)}</a>
          <h3>${dateLabel(date)}</h3>
          <a class="bc-arrow" href="${scheduleDate(addDays(date,1))}" aria-label="${tAdmin('다음 날')}">${monthArrow(true)}</a>
        </div>
        <a class="button ghost small" href="${'/admin/shop/orders?type=booking&dateBy=visit&from=' + date + '&to=' + date}">${tAdmin('이날 예약 주문 보기')}</a>
      </div>
      ${groups.size ? html`<div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th class="admin-title-cell">예약 상품</th><th>회차</th><th>예약/정원</th><th>상태</th><th class="admin-title-cell">예약</th></tr></thead>
        <tbody>${[...groups.values()].flatMap(group => [...group.slots.values()].sort((a,b)=>a.time.localeCompare(b.time)).map(slot => html`<tr>
          <td data-label="예약 상품" class="admin-title-cell"><div class="table-title"><strong>${group.titles.join(' · ')}</strong>${group.titles.length > 1 ? html`<small>${tAdmin('정원 공유')}</small>` : group.enabled ? '' : html`<small>${tAdmin('판매 중지')}</small>`}</div></td>
          <td data-label="회차">${slotLabel(slot.time)}</td>
          <td data-label="예약/정원">${slot.booked} / ${quantity(slot.capacity, group.unit)}</td>
          <td data-label="상태"><span class="${'publish-state ' + (slot.state === 'open' ? 'on' : slot.state === 'full' ? 'pending' : 'off')}">${tAdmin(slot.label)}</span></td>
          <td data-label="예약" class="admin-title-cell">${slotOrders(date,group.productId,slot.time,group.orderCounts.get(slot.time))}</td>
        </tr>`))}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>${tAdmin('등록된 예약 상품이 없습니다.')}</strong><p>${tAdmin('예약 상품을 등록하면 날짜별 예약 현황을 볼 수 있습니다.')}</p><a class="button small" href="${productCatalogHref('booking')}">${tAdmin('예약 상품 목록')}</a></div>`}
    </section>`;
}

function closureView(closures: Array<BookingClosure & { product_name: string | null }>, products: BookingProduct[], today: string, drawerOpen = false) {
  const create = adminCreateDrawer({ id: 'closure-create', label: tAdmin('휴무 추가'), href: adminCreateDrawerHref(base + '/closures'), open: drawerOpen, body: html`<form method="post" action="${base}/closures">
      <p class="drawer-form-note">${tAdmin('쉬는 요일이 정해져 있다면 예약 상품의 운영 요일을 사용하세요.')}</p>
      <div class="field-grid">
        ${field('closed-on', '날짜', html`<input id="closed-on" type="date" name="closed_on" min="${today}" required/>`)}
        ${field('closed-product', '대상 상품', html`<select id="closed-product" name="product_id"><option value="">${tAdmin('모든 상품')}</option>${products.map(product => html`<option value="${product.id}">${product.name}</option>`)}</select>`)}
        ${field('closed-time', '회차 시간', html`<input id="closed-time" name="session_time" pattern="([01]\\d|2[0-3]):[0-5]\\d" placeholder="14:00"/>`, '비우면 하루 전체를 막습니다.')}
        ${field('closed-note', '메모', html`<input id="closed-note" name="note" maxlength="200" placeholder="${tAdmin('예: 정기 휴무')}"/>`)}
      </div>
      ${adminDrawerActions(tAdmin('휴무 추가'))}
    </form>` });
  return html`${adminListHeading('휴무일', '특정 날짜나 회차의 예약을 막습니다. 이미 받은 예약은 그대로 유지됩니다.', closures.length, create.trigger)}
    <section class="panel admin-list-panel">${closures.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>날짜</th><th>대상</th><th>회차</th><th class="admin-title-cell">메모</th><th><span class="skip">관리</span></th></tr></thead><tbody>
      ${closures.map(item => html`<tr><td data-label="날짜">${item.closed_on}</td><td data-label="대상">${item.product_name ?? tAdmin('모든 상품')}</td><td data-label="회차">${item.session_time ?? tAdmin('하루 전체')}</td><td data-label="메모" class="admin-title-cell">${item.note || '—'}</td>
        <td data-label="관리"><form method="post" action="${base + '/closures/' + item.id + '/delete'}"><button class="button ghost small" type="submit">${tAdmin('삭제')}</button></form></td></tr>`)}
    </tbody></table></div>` : html`<div class="empty admin-empty"><strong>${tAdmin('예정된 휴무가 없습니다.')}</strong>${create.emptyAction}</div>`}</section>
    ${create.drawer}`;
}

function settingsView(settings: BookingSettings) {
  return html`${adminListHeading('예약 설정', '예약 화면 안내, 개인정보 동의, 예약자 취소 시 환불 규정을 정합니다.', null)}
    <p class="notice">${tAdmin('입금 계좌와 입금 기한은 결제 설정의 무통장 입금에서 관리합니다.')} <a class="text-link" href="/admin/shop/payments">${tAdmin('결제 설정 열기')}</a></p>
    <section class="panel editor-panel"><form method="post" action="${base}/settings">
      ${section('취소·환불', '예약자가 직접 취소할 때 남은 일수에 따른 환불 비율입니다. 빈 줄은 무시합니다.', html`<div class="booking-refund-rules">${Array.from({ length: 6 }, (_, index) => settings.refundRules[index]).map((rule, index) => html`<div class="booking-refund-rule">
        <span class="booking-refund-rule__label">${tAdmin('이용일')}</span>
        <input id="${'refund-days-' + index}" type="number" name="refund_days" min="0" max="365" inputmode="numeric" value="${rule?.daysBefore ?? ''}" aria-label="${tAdmin('이용일 기준 며칠 전부터') + ' ' + (index + 1)}"/>
        <span>${tAdmin('일 전부터')}</span>
        <input id="${'refund-percent-' + index}" type="number" name="refund_percent" min="0" max="100" inputmode="numeric" value="${rule?.percent ?? ''}" aria-label="${tAdmin('예약금 환불 비율(%)') + ' ' + (index + 1)}"/>
        <span>${tAdmin('% 환불')}</span>
      </div>`)}</div><p class="field-hint">${tAdmin('예: 4일 전부터 100%, 3일 전부터 80% … 0일 전(당일) 0%. 가장 가까운 규정을 적용합니다.')}</p>`)}
      ${section('안내 문구', '', html`
        ${field('booking-consent', '개인정보 수집·이용 동의 안내', html`<textarea id="booking-consent" name="consentText" maxlength="5000">${settings.consentText}</textarea>`, '비어 있으면 홈페이지에서 예약을 받지 않습니다.')}
        ${field('booking-page-notice', '예약 화면 안내', html`<textarea id="booking-page-notice" name="notice" maxlength="3000">${settings.notice}</textarea>`, '예약 화면 맨 위에 보입니다. 비워도 됩니다.')}
        ${field('booking-cancel-notice', '예약 취소 안내', html`<textarea id="booking-cancel-notice" name="cancelNotice" maxlength="1000">${settings.cancelNotice ?? ''}</textarea>`, '예약 조회 페이지의 취소 영역에 보입니다. 비워 두면 기본 안내 문구를 표시합니다.')}`)}
      <div class="form-actions"><button class="button" type="submit">${tAdmin('설정 저장')}</button></div>
    </form></section>`;
}

const canManage = (c: AdminContext) => hasPermission(c.get('adminActor').role, 'shop.manage');
function guardPost(c: AdminContext, permission: 'shop.manage' | 'orders.fulfill' = 'shop.manage') {
  if (!isSameOrigin(c)) return c.text('요청 출처를 확인할 수 없습니다.', 403);
  if (!hasPermission(c.get('adminActor').role, permission)) return c.text('이 작업을 수행할 권한이 없습니다.', 403);
  return null;
}
const formValue = (body: Record<string, string | File | (string | File)[]>, key: string) => {
  const item = body[key];
  return typeof item === 'string' ? item : Array.isArray(item) && typeof item[0] === 'string' ? item[0] : '';
};
const formValues = (body: Record<string, string | File | (string | File)[]>, key: string) => {
  const item = body[key];
  return (Array.isArray(item) ? item : item === undefined ? [] : [item]).filter((entry): entry is string => typeof entry === 'string');
};

export function registerBookingAdmin(app: Hono<AppEnv>) {
  app.use(base + '*', bodyLimit({ maxSize: 32000 }));
  app.use(base + '*', async (c, next) => {
    const denied = await requireModulePage(c, 'shop');
    if (denied) return denied;
    await next();
  });

  app.get(base + '/schedule', async c => {
    const now = Date.now();
    const [rows,expired] = await readBatch<[BookingProduct,{id:string}]>(c, [
      bookingProductsQuery(c.env.DB,false), expiredBookingQuery(c.env.DB,now),
    ]);
    await expireSelectedBookings(c.env.DB,expired.results,now);
    const products = sortBookingProducts(rows.results,c.get('adminSettings').admin_catalog_order);
    const schedule = await readSchedule(c.env.DB,products,c.req.query());
    return page(c, '예약 현황', schedulePath, () => scheduleView(schedule));
  });

  app.get(base + '/closures', async c => {
    const today = kstDate(Date.now());
    const [{ results }, rows] = await readBatch<[BookingClosure & {product_name:string|null},BookingProduct]>(c, [
      c.env.DB.prepare(`SELECT c.*,p.name product_name FROM booking_closures c LEFT JOIN products p ON p.id=c.product_id WHERE c.closed_on>=? ORDER BY c.closed_on,c.session_time LIMIT 200`)
        .bind(today),
      bookingProductsQuery(c.env.DB,false),
    ]);
    const products = sortBookingProducts(rows.results,c.get('adminSettings').admin_catalog_order);
    return page(c, '휴무일', base + '/closures', () => closureView(results, products, today, c.req.query('drawer') === 'add'));
  });
  app.post(base + '/closures', async c => {
    const denied = guardPost(c);
    if (denied) return denied;
    const body = await c.req.parseBody();
    const date = formValue(body, 'closed_on'), time = formValue(body, 'session_time').trim(), product = formValue(body, 'product_id'), note = formValue(body, 'note').trim();
    if (!isDate(date) || (time && !isTime(time)) || note.length > 200 || (product && !await c.env.DB.prepare('SELECT 1 FROM product_booking_details WHERE product_id=?').bind(product).first()))
      return c.redirect(base + '/closures?error=invalid_closure', 303);
    const id = randomHex(12);
    await c.env.DB.prepare('INSERT INTO booking_closures(id,product_id,closed_on,session_time,note,created_at) VALUES(?,?,?,?,?,?)').bind(id, product || null, date, time || null, note, Date.now()).run();
    await auditFor(c, 'booking.closure.create', 'booking_closure', id, { date, time }).run();
    return c.redirect(base + '/closures?saved=1', 303);
  });
  app.post(base + '/closures/:id/delete', async c => {
    const denied = guardPost(c);
    if (denied) return denied;
    const id = c.req.param('id') ?? '';
    await c.env.DB.prepare('DELETE FROM booking_closures WHERE id=?').bind(id).run();
    await auditFor(c, 'booking.closure.delete', 'booking_closure', id).run();
    return c.redirect(base + '/closures?saved=1', 303);
  });

  app.get(base + '/settings', async c => {
    if (!canManage(c)) return c.text('이 기능을 사용할 권한이 없습니다.', 403);
    const settings = await loadBookingSettings(c.env.DB);
    return page(c, '예약 설정', base + '/settings', () => settingsView(settings));
  });
  app.post(base + '/settings', async c => {
    const denied = guardPost(c);
    if (denied) return denied;
    const body = await c.req.parseBody({ all: true });
    const days = formValues(body, 'refund_days'), percents = formValues(body, 'refund_percent');
    const refundRules = days.map((daysBefore, index) => ({ daysBefore: daysBefore.trim(), percent: (percents[index] ?? '').trim() }))
      .filter(rule => rule.daysBefore !== '' || rule.percent !== '');
    const settings = readBookingSettings({ consentText: formValue(body, 'consentText'), notice: formValue(body, 'notice'), cancelNotice: formValue(body, 'cancelNotice'), refundRules });
    if (!settings) return c.redirect(base + '/settings?error=invalid_settings', 303);
    await saveBookingSettings(c.env.DB, settings);
    await auditFor(c, 'booking.settings.save', 'settings', 'booking_settings').run();
    return c.redirect(base + '/settings?saved=1', 303);
  });

  app.post(base + '/orders/:id/attendance', async c => {
    const denied = guardPost(c, 'orders.fulfill');
    if (denied) return denied;
    const id = c.req.param('id') ?? '';
    if (!/^[a-f0-9]{32}$/.test(id)) return c.notFound();
    const attendance = formValue(await c.req.parseBody(), 'attendance');
    if (attendance !== 'attended' && attendance !== 'no_show') return c.text('처리 값을 확인해 주세요.', 400);
    const result = await recordAttendance(c.env.DB, id, attendance, c.get('adminActor').username);
    if (result.status !== 200) return c.redirect(`/admin/shop/orders/${id}?error=invalid_transition`, 303);
    await auditFor(c, 'booking.attendance', 'order', id, { attendance }).run();
    return c.redirect(`/admin/shop/orders/${id}`, 303);
  });
}
