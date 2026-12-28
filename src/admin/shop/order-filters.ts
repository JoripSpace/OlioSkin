import { holdingSql, sharedProductsSql } from '../../modules/shop/booking/sql.ts';
import { isDate, isTime } from '../../modules/shop/booking/domain.ts';
import { resolveOrderStatusFilter } from '../../modules/shop/domain.ts';

export const orderTypes = [
  ['booking', '예약'], ['physical', '배송'], ['digital', '다운로드'], ['service', '서비스'], ['vod', '강의'],
] as const;

// Product-specific shortcuts reuse the order list, including search, pagination and export.
export const orderShortcuts = [
  ['booking','attended','이용 완료'],
  ['booking','no_show','노쇼'],
  ['physical','preparing,ready_to_ship','배송 준비'],
  ['physical','shipped','배송 중'],
  ['physical','delivered,completed','배송 완료'],
  ['physical','exchange_requested,exchange_in_progress,exchanged,return_requested,return_in_progress,returned','교환·반품'],
  ['digital','downloaded','다운로드 내역'],
  ['service','paid,preparing','서비스 진행 중'],
  ['service','completed','서비스 완료'],
  ['vod','issued','수강권 발급 내역'],
] as const;

export function parseOrderFilters(query: Record<string, string>, enabledTypes: readonly string[]) {
  const catalogType = orderTypes.find(([key]) => key === query.type && enabledTypes.includes(key))?.[0];
  const visit = catalogType === 'booking' && query.dateBy === 'visit';
  const slot = catalogType === 'booking' && query.slotProduct && (query.slotTime === 'daily' || isTime(query.slotTime))
    ? { product: query.slotProduct, time: query.slotTime } : undefined;
  const from = isDate(query.from) ? query.from : '';
  const to = isDate(query.to) ? query.to : '';
  const resolved = resolveOrderStatusFilter(query.status ?? '', query.group ?? '');
  const { group, statuses } = resolved;
  const shortcut = !group && orderShortcuts.find(([type,value])=>type===catalogType && value===query.status);
  const status = shortcut ? shortcut[1] : resolved.status;
  const clauses: string[] = [];
  const values: (number | string)[] = [];
  if (catalogType === 'booking') {
    const booking = ['b.order_id=o.id'];
    if (status === 'attended' || status === 'no_show') {
      booking.push("o.workflow_status='completed'",'b.attendance=?');
      values.push(status);
    }
    if (slot) {
      // The schedule counts only orders still occupying seats in this capacity group.
      booking.push('b.product_id IN ' + sharedProductsSql('?'), 'b.session_time=?', holdingSql);
      values.push(slot.product, slot.time === 'daily' ? '' : slot.time, Date.now());
    }
    if (visit && from) { booking.push('b.visit_date>=?'); values.push(from); }
    if (visit && to) { booking.push('b.visit_date<=?'); values.push(to); }
    clauses.push('EXISTS(SELECT 1 FROM order_item_bookings b WHERE ' + booking.join(' AND ') + ')');
  } else if (catalogType) {
    // Filter the purchased items, not the current catalog. Booking and service share
    // a product type, and a course can have the same product type as a download.
    const activity = status === 'issued'
      ? "AND EXISTS(SELECT 1 FROM course_access_grants g WHERE g.source_type='order' AND g.source_id=i.id)"
      : status === 'downloaded'
        ? "AND EXISTS(SELECT 1 FROM audit_logs l WHERE l.target_type='order_item' AND l.target_id=i.id AND l.action='digital.download')"
        : '';
    clauses.push(`EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id ${activity} AND
      CASE
        WHEN EXISTS(SELECT 1 FROM order_item_bookings b WHERE b.order_item_id=i.id) THEN 'booking'
        WHEN EXISTS(SELECT 1 FROM order_item_course_snapshots s WHERE s.order_item_id=i.id) THEN 'vod'
        WHEN i.product_type='digital' THEN 'digital'
        WHEN i.requires_shipping=1 THEN 'physical'
        ELSE 'service'
      END=?)`);
    values.push(catalogType);
  }
  if (statuses.length) {
    const selected = 'o.workflow_status IN (' + statuses.map(() => '?').join(',') + ')';
    clauses.push(group === 'cancel' && !status
      ? '(' + selected + " OR EXISTS(SELECT 1 FROM refunds r WHERE r.order_id=o.id AND r.status='requested'))"
      : selected);
    values.push(...statuses);
  }
  if (!visit && from) { clauses.push('o.created_at>=?'); values.push(Date.parse(from + 'T00:00:00+09:00')); }
  if (!visit && to) { clauses.push('o.created_at<?'); values.push(Date.parse(to + 'T00:00:00+09:00') + 86400000); }
  const filters = { catalogType, slot, enabledTypes, group, status, from, to, visit, search: (query.q ?? '').trim().slice(0, 100) };
  return { filters, clauses, values };
}
