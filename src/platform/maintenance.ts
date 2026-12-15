import { auditStatement } from '../admin/audit.ts';
import { processCommerceAccessOutbox } from '../modules/shop/entitlements.ts';
import { autoCompleteShippedOrders, expireReservations } from '../modules/shop/service.ts';
import { processAccountEmailOutbox } from '../modules/users/public.ts';
import { expireBookingOrders } from '../modules/shop/booking/service.ts';
import { processInquiryEmailOutbox } from './email.ts';
import { processOutboxBatch, outboxStatement } from './outbox.ts';
import { randomHex } from '../security.ts';
import type { AppEnv } from '../types.ts';

type Bindings = AppEnv['Bindings'];
export type MaintenanceTrigger = 'scheduled' | 'manual';

async function deleteOrphanMedia(env: Bindings, now: number) {
  const cutoff = now - 30 * 24 * 60 * 60_000;
  const { results } = await env.DB.prepare(
    `SELECT m.id,m.storage_key FROM media_assets m
     WHERE m.status='active' AND m.created_at<?
       AND NOT EXISTS(SELECT 1 FROM media_usages u WHERE u.media_id=m.id)
     ORDER BY m.created_at LIMIT 50`,
  ).bind(cutoff).all<{ id: string; storage_key: string }>();
  let marked = 0;
  for (const item of results) {
    const claimed = await env.DB.prepare(
      `UPDATE media_assets SET status='deleted',deleted_at=?
       WHERE id=? AND status='active'
         AND NOT EXISTS(SELECT 1 FROM media_usages WHERE media_id=?)`,
    ).bind(now, item.id, item.id).run();
    if (!claimed.meta.changes) continue;
    await env.DB.batch([
      outboxStatement(env.DB, {
        eventType: 'media.object.delete',
        aggregateType: 'media',
        aggregateId: item.id,
        payload: { storageKey: item.storage_key },
      }),
      auditStatement(env.DB, 'media.orphan.cleanup', 'media', item.id, {}, 'system'),
    ]);
    marked += 1;
  }
  return marked;
}

async function processMediaOutbox(env: Bindings) {
  return processOutboxBatch(env.DB, {
    'media.object.delete': async (event) => {
      const storageKey = String(event.payload.storageKey || '');
      if (!/^site\/[a-z0-9/_-]+\.(?:jpe?g|png|webp)$/i.test(storageKey)) throw new Error('invalid_storage_key');
      await env.STORAGE.delete(storageKey);
    },
  }, 50);
}

export async function runMaintenance(env: Bindings, trigger: MaintenanceTrigger, actorId = 'system') {
  const now = Date.now();
  const active = await env.DB.prepare(
    `SELECT id FROM maintenance_runs WHERE status='running' AND started_at>? LIMIT 1`,
  ).bind(now - 10 * 60_000).first<{ id: string }>();
  if (active) return { skipped: true, reason: 'already_running', runId: active.id };

  const runId = randomHex(16);
  await env.DB.prepare(
    `INSERT INTO maintenance_runs(id,trigger_type,status,started_at) VALUES(?,?,'running',?)`,
  ).bind(runId, trigger, now).run();
  try {
    const expiredReservations = await expireReservations(env.DB, now);
    const completedOrders = await autoCompleteShippedOrders(env.DB, now);
    const expiredBookings = await expireBookingOrders(env.DB, now);
    const [adminSessions, userSessions, authTokens, idempotencyKeys, rateLimits] = await env.DB.batch([
      env.DB.prepare(`DELETE FROM admin_sessions WHERE expires_at<=?`).bind(now),
      env.DB.prepare(`DELETE FROM user_sessions WHERE expires_at<=?`).bind(now),
      env.DB.prepare(`DELETE FROM user_auth_tokens WHERE expires_at<=? OR consumed_at<?`).bind(now, now - 7 * 24 * 60 * 60_000),
      env.DB.prepare(`DELETE FROM idempotency_keys WHERE expires_at<=?`).bind(now),
      env.DB.prepare(`DELETE FROM request_limits WHERE window_start<?`).bind(now - 24 * 60 * 60_000),
    ]);
    const orphanMedia = await deleteOrphanMedia(env, now);
    const mediaEvents = await processMediaOutbox(env);
    const commerceAccessEvents = await processCommerceAccessOutbox(env);
    const emailEvents = await processAccountEmailOutbox(env);
    const inquiryEmailEvents = await processInquiryEmailOutbox(env);
    const oldEvents = await env.DB.prepare(
      `DELETE FROM outbox_events WHERE status='completed' AND completed_at<?`,
    ).bind(now - 90 * 24 * 60 * 60_000).run();
    const metrics = {
      expiredReservations,
      completedOrders,
      expiredBookings,
      deletedAdminSessions: adminSessions.meta.changes,
      deletedUserSessions: userSessions.meta.changes,
      deletedAuthTokens: authTokens.meta.changes,
      deletedIdempotencyKeys: idempotencyKeys.meta.changes,
      deletedRateLimits: rateLimits.meta.changes,
      orphanMedia,
      mediaEvents: mediaEvents.completed,
      commerceAccessEvents: commerceAccessEvents.completed,
      emailEvents: emailEvents?.completed ?? 0,
      inquiryEmailEvents: inquiryEmailEvents.completed,
      deletedOldEvents: oldEvents.meta.changes,
    };
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE maintenance_runs SET status='completed',metrics_json=?,completed_at=? WHERE id=?`,
      ).bind(JSON.stringify(metrics), Date.now(), runId),
      auditStatement(env.DB, 'operations.maintenance', 'maintenance_run', runId, metrics, actorId),
    ]);
    return { skipped: false, runId, metrics };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : 'maintenance_failed';
    await env.DB.prepare(
      `UPDATE maintenance_runs SET status='failed',error_message=?,completed_at=? WHERE id=?`,
    ).bind(message, Date.now(), runId).run();
    throw error;
  }
}

export async function retryOutboxEvent(db: D1Database, id: string) {
  const result = await db.prepare(
    `UPDATE outbox_events SET status='pending',attempts=0,available_at=?,locked_at=NULL,
     last_error=NULL WHERE id=? AND status='failed'`,
  ).bind(Date.now(), id).run();
  return Boolean(result.meta.changes);
}
