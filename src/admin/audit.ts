import { randomHex } from '../security.ts';
import type { Context } from 'hono';
import type { AppEnv } from '../types.ts';

export function auditStatement(
  db: D1Database,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown> = {},
  actorId = 'system',
) {
  return db.prepare(
    `INSERT INTO audit_logs(id,actor_id,action,target_type,target_id,details_json,created_at)
     VALUES(?,?,?,?,?,?,?)`,
  ).bind(
    randomHex(16),
    actorId,
    action,
    targetType,
    targetId,
    JSON.stringify(details),
    Date.now(),
  );
}

export function auditFor(
  c: Context<AppEnv>,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown> = {},
) {
  return auditStatement(c.env.DB, action, targetType, targetId, details, c.get('adminActor').username);
}
