import type { Context } from 'hono';
import type { AppEnv } from '../../types.ts';
import { requireApiPermission } from '../access.ts';
import { auditFor } from '../audit.ts';
import { readJson } from '../../lib/validation.ts';
import { confirmManualPayment, transitionOrder } from '../../modules/shop/service.ts';
import { recordAttendance } from '../../modules/shop/booking/service.ts';
import { processCommerceAccessOutbox } from '../../modules/shop/entitlements.ts';

export const orderActions = {
  confirm_payment: '무통장 입금 확인',
  attended: '예약 이용 완료',
  no_show: '예약 노쇼 처리',
  preparing: '상품 준비 시작',
  completed: '배송 완료',
  complete_service: '비배송 주문 완료',
  cancelled: '결제 전 취소',
};
type Action = keyof typeof orderActions;
type State = {
  workflow_status: string; provider: string; payment_status: string;
  requires_shipping?: number; booking_slot?: string | null; refund_pending_amount: number;
};

export function availableOrderActions(row: State, canConfirm: boolean): Action[] {
  if (row.refund_pending_amount > 0) return [];
  const state = row.workflow_status;
  if (state === 'pending_payment') {
    if (row.payment_status === 'paid') return [];
    return canConfirm && row.provider === 'manual' && row.payment_status === 'requested'
      ? ['confirm_payment','cancelled'] : ['cancelled'];
  }
  if (row.requires_shipping) {
    if (state === 'paid') return ['preparing'];
    if (state === 'shipped' || state === 'delivered') return ['completed'];
    return [];
  }
  if (row.booking_slot) return ['paid','preparing'].includes(state) ? ['attended','no_show'] : [];
  return state === 'paid' ? ['complete_service'] : [];
}

export async function bulkOrders(c: Context<AppEnv>) {
  if (!c.get('enabledModuleIds')?.has('shop')) return c.json({error:'module_disabled'},404);
  const denied = requireApiPermission(c,'orders.fulfill');
  if (denied) return denied;
  const data = await readJson(c.req);
  const ids = [...new Set<string>(Array.isArray(data.ids) ? data.ids.map(String) : [])];
  const action = String(data.action || '') as Action;
  if (!ids.length || ids.length > 100 || ids.some(id => !/^[a-f0-9]{32}$/.test(id)) || !Object.hasOwn(orderActions,action))
    return c.json({error:'invalid_input'},400);
  if (action === 'confirm_payment') {
    const permission = requireApiPermission(c,'payments.manage');
    if (permission) return permission;
  }
  const db = c.env.DB, actor = c.get('adminActor').username;
  const rows = await db.prepare(
    `SELECT o.id,o.workflow_status,p.provider,p.status payment_status,p.refund_pending_amount,
       EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id AND i.requires_shipping=1) requires_shipping,
       (SELECT b.visit_date FROM order_item_bookings b WHERE b.order_id=o.id LIMIT 1) booking_slot
     FROM orders o LEFT JOIN payments p ON p.id=(SELECT id FROM payments WHERE order_id=o.id ORDER BY created_at DESC LIMIT 1)
     WHERE o.id IN (${ids.map(()=>'?').join(',')})`
  ).bind(...ids).all<State & {id:string}>();
  const byId = new Map(rows.results.map(row=>[row.id,row]));
  const skipped: string[] = [], reasons: Record<string,number> = {};
  let updated = 0;
  const skip = (id:string, reason:string) => {
    skipped.push(id);
    reasons[reason] = (reasons[reason] || 0) + 1;
  };
  for (const id of ids) {
    const row = byId.get(id);
    if (!row || !availableOrderActions(row,true).includes(action)) {
      skip(id, '주문 상태 또는 상품 유형이 맞지 않음');
      continue;
    }
    try {
      const result = action === 'confirm_payment' ? await confirmManualPayment(c.env,id,actor)
        : action === 'attended' || action === 'no_show' ? await recordAttendance(db,id,action,actor)
        : await transitionOrder(db,id,action === 'complete_service' ? 'completed' : action,actor,undefined,{completeUnshipped:action==='complete_service'});
      if (result.status !== 200 || ('duplicate' in result.body && result.body.duplicate)) {
        skip(id, 'message' in result.body && typeof result.body.message === 'string' ? result.body.message : '이미 처리됐거나 상태가 변경됨');
        continue;
      }
      updated++;
    } catch {
      skip(id,'처리 결과 확인 필요');
      continue;
    }
    const audit = action === 'confirm_payment' ? 'payment.manual.confirm' : ['attended','no_show'].includes(action) ? 'booking.attendance' : 'order.transition.bulk';
    await auditFor(c,audit,'order',id,{action,bulk:true}).run();
  }
  if (action === 'confirm_payment' && updated) await processCommerceAccessOutbox(c.env);
  return c.json({ok:true,updated,skipped,reasons});
}
