import { randomHex } from '../security.ts';

export type OutboxEventInput = {
  id?: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload?: Record<string, unknown>;
  availableAt?: number;
};

export function outboxStatement(db: D1Database, event: OutboxEventInput) {
  const now = Date.now();
  return db.prepare(
    `INSERT INTO outbox_events(
       id,event_type,aggregate_type,aggregate_id,payload_json,status,attempts,
       available_at,created_at
     ) VALUES(?,?,?,?,?,'pending',0,?,?)`,
  ).bind(
    event.id ?? randomHex(16),
    event.eventType,
    event.aggregateType,
    event.aggregateId,
    JSON.stringify(event.payload ?? {}),
    event.availableAt ?? now,
    now,
  );
}

export type OutboxHandler = (event: {
  id: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
}) => Promise<void>;

export async function processOutboxBatch(
  db: D1Database,
  handlers: Record<string, OutboxHandler>,
  limit = 20,
) {
  const now = Date.now();
  const eventTypes = Object.keys(handlers);
  if (!eventTypes.length) return { examined: 0, completed: 0 };
  const staleLock = now - 5 * 60_000;
  await db.prepare(
    `UPDATE outbox_events SET status='failed',locked_at=NULL,last_error='stale_lock'
     WHERE status='processing' AND locked_at<?`,
  ).bind(staleLock).run();

  const placeholders = eventTypes.map(() => '?').join(',');
  const { results } = await db.prepare(
    `SELECT id,event_type,aggregate_type,aggregate_id,payload_json
     FROM outbox_events
     WHERE status IN ('pending','failed') AND event_type IN (${placeholders})
       AND available_at<=? AND attempts<10
     ORDER BY created_at LIMIT ?`,
  ).bind(...eventTypes, now, Math.max(1, Math.min(limit, 100))).all<{
    id: string;
    event_type: string;
    aggregate_type: string;
    aggregate_id: string;
    payload_json: string;
  }>();

  let completed = 0;
  for (const row of results) {
    const claimed = await db.prepare(
      `UPDATE outbox_events SET status='processing',attempts=attempts+1,locked_at=?,last_error=NULL
       WHERE id=? AND status IN ('pending','failed')`,
    ).bind(Date.now(), row.id).run();
    if (!claimed.meta.changes) continue;
    const handler = handlers[row.event_type];
    if (!handler) {
      await db.prepare(
        `UPDATE outbox_events SET status='pending',attempts=attempts-1,locked_at=NULL WHERE id=?`,
      ).bind(row.id).run();
      continue;
    }
    try {
      await handler({
        id: row.id,
        eventType: row.event_type,
        aggregateType: row.aggregate_type,
        aggregateId: row.aggregate_id,
        payload: JSON.parse(row.payload_json) as Record<string, unknown>,
      });
      await db.prepare(
        `UPDATE outbox_events SET status='completed',locked_at=NULL,completed_at=? WHERE id=?`,
      ).bind(Date.now(), row.id).run();
      completed += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 300) : 'handler_failed';
      await db.prepare(
        `UPDATE outbox_events SET status='failed',locked_at=NULL,last_error=?,
         available_at=? WHERE id=?`,
      ).bind(message, Date.now() + 60_000, row.id).run();
    }
  }
  return { examined: results.length, completed };
}
