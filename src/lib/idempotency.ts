export type IdempotencyClaim =
  | { kind: 'acquired' }
  | { kind: 'replay'; status: number; body: unknown }
  | { kind: 'conflict' }
  | { kind: 'in_progress' };

function bytesToHex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function validIdempotencyKey(value: string) {
  return /^[A-Za-z0-9._:-]{16,100}$/.test(value);
}

export async function requestHash(value: unknown) {
  const encoded = new TextEncoder().encode(JSON.stringify(value));
  return bytesToHex(await crypto.subtle.digest('SHA-256', encoded));
}

export async function claimIdempotency(
  db: D1Database,
  scope: string,
  key: string,
  hash: string,
  ttlMs = 24 * 60 * 60_000,
): Promise<IdempotencyClaim> {
  const now = Date.now();
  const result = await db.prepare(
    `INSERT OR IGNORE INTO idempotency_keys(
       scope,idempotency_key,request_hash,expires_at,created_at,updated_at
     ) VALUES(?,?,?,?,?,?)`,
  ).bind(scope, key, hash, now + ttlMs, now, now).run();
  if (result.meta.changes) return { kind: 'acquired' };

  const row = await db.prepare(
    `SELECT request_hash,response_status,response_json,expires_at
     FROM idempotency_keys WHERE scope=? AND idempotency_key=?`,
  ).bind(scope, key).first<{
    request_hash: string;
    response_status: number | null;
    response_json: string | null;
    expires_at: number;
  }>();

  if (!row) return { kind: 'in_progress' };
  if (row.expires_at <= now) {
    const reclaimed = await db.prepare(
      `UPDATE idempotency_keys SET request_hash=?,response_status=NULL,response_json=NULL,
       expires_at=?,updated_at=? WHERE scope=? AND idempotency_key=? AND expires_at<=?`,
    ).bind(hash, now + ttlMs, now, scope, key, now).run();
    return reclaimed.meta.changes ? { kind: 'acquired' } : { kind: 'in_progress' };
  }
  if (row.request_hash !== hash) return { kind: 'conflict' };
  if (row.response_status !== null && row.response_json !== null) {
    return { kind: 'replay', status: row.response_status, body: JSON.parse(row.response_json) };
  }
  return { kind: 'in_progress' };
}

export async function completeIdempotency(
  db: D1Database,
  scope: string,
  key: string,
  status: number,
  body: unknown,
) {
  await db.prepare(
    `UPDATE idempotency_keys SET response_status=?,response_json=?,updated_at=?
     WHERE scope=? AND idempotency_key=?`,
  ).bind(status, JSON.stringify(body), Date.now(), scope, key).run();
}

export async function releaseIdempotency(db: D1Database, scope: string, key: string) {
  await db.prepare(
    'DELETE FROM idempotency_keys WHERE scope=? AND idempotency_key=? AND response_status IS NULL',
  ).bind(scope, key).run();
}
