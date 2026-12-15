import { grantDigitalAccessForOrder, revokeDigitalOrderAccess } from './digital.ts';
import { processOutboxBatch } from '../../platform/outbox.ts';
import { randomHex } from '../../security.ts';
import type { AppEnv } from '../../types.ts';
import { grantCourseEnrollmentsForOrder } from '../lms/service.ts';
import { revokeOrderAccess } from '../lms/grants.ts';

export async function processCommerceAccessOutbox(env: AppEnv['Bindings']) {
  return processOutboxBatch(env.DB, {
    'order.paid': async (event) => {
      await grantCourseEnrollmentsForOrder(env.DB, event.aggregateId, event.id);
      await grantDigitalAccessForOrder(env.DB,event.aggregateId);
      const { results } = await env.DB.prepare(
        `SELECT o.user_id,COALESCE((SELECT MAX(p.paid_at) FROM payments p WHERE p.order_id=o.id AND p.status='paid'),o.updated_at) paid_at,
           oi.id order_item_id,iba.board_slug,iba.duration_days
         FROM orders o JOIN order_items oi ON oi.order_id=o.id
         JOIN order_item_board_access iba ON iba.order_item_id=oi.id
         WHERE o.id=? AND o.user_id IS NOT NULL`,
      ).bind(event.aggregateId).all<{
        user_id: string; paid_at: number; order_item_id: string; board_slug: string; duration_days: number | null;
      }>();
      const statements = results.map((row) => {
        const startsAt = Number(row.paid_at);
        const expiresAt = row.duration_days === null ? null : startsAt + row.duration_days * 86_400_000;
        return env.DB.prepare(
          `INSERT INTO board_entitlements(id,user_id,board_slug,source_order_item_id,status,starts_at,expires_at,granted_at,updated_at)
           VALUES(?,?,?,?,'active',?,?,?,?) ON CONFLICT(source_order_item_id,board_slug) DO NOTHING`,
        ).bind(randomHex(16), row.user_id, row.board_slug, row.order_item_id, startsAt, expiresAt, Date.now(), Date.now());
      });
      if (statements.length) await env.DB.batch(statements);
    },
    'order.refunded': async (event) => {
      if (event.payload.full !== true) return;
      await revokeOrderAccess(env.DB,event.aggregateId,event.id);
      await revokeDigitalOrderAccess(env.DB,event.aggregateId);
      const now = Date.now();
      await env.DB.prepare(
        `UPDATE board_entitlements SET status='revoked',revoked_at=?,updated_at=?
         WHERE status='active' AND source_order_item_id IN (SELECT id FROM order_items WHERE order_id=?)`,
      ).bind(now, now, event.aggregateId).run();
    },
  }, 20);
}
