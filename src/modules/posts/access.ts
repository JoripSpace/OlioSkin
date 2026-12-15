export type BoardReadAccessError = 'login_required' | 'purchase_required';

export async function boardReadAccess(
  db: D1Database,
  board: { slug: string; member_only: number; paid_access_enabled: number },
  userId: string | null,
  now = Date.now(),
): Promise<BoardReadAccessError | null> {
  if ((board.member_only || board.paid_access_enabled) && !userId) return 'login_required';
  if (!board.paid_access_enabled) return null;
  const entitlement = await db.prepare(
    `SELECT 1 FROM board_entitlements
     WHERE user_id=? AND board_slug=? AND status='active'
       AND starts_at<=? AND (expires_at IS NULL OR expires_at>?) LIMIT 1`,
  ).bind(userId, board.slug, now, now).first();
  return entitlement ? null : 'purchase_required';
}
