import type { Context } from 'hono';
import type { AppEnv } from '../types.ts';

// These GET handlers issue a page batch immediately after checking permission.
// Other handlers start navigation in parallel with their normal work.
export const batchedPages = new Set([
  '/admin/shop', '/admin/shop/passes', '/admin/shop/orders', '/admin/lms/learning',
  '/admin/shop/bookings/schedule', '/admin/shop/bookings/closures',
  '/admin/shop/inventory', '/admin/shop/variants', '/admin/shop/payments', '/admin/shop/taxes',
  '/admin/forms', '/admin/forms/submissions', '/admin/posts', '/admin/comments',
  '/admin/media', '/admin/users', '/admin/operations', '/admin/shop/dashboard',
]);

/** Read-only. Never include writes here: a failed optional badge can trigger a separate read. */
export async function readBatch<Rows extends unknown[]>(
  c: Context<AppEnv>,
  statements: { [I in keyof Rows]: D1PreparedStatement },
) {
  const db = c.env.DB;
  const plan = c.get('navigationPlan');
  type Results = { [I in keyof Rows]: D1Result<Rows[I]> };
  if (plan?.queries.length && !c.get('adminNavigation')) {
    try {
      const data = await db.batch<Record<string,unknown>>([...statements, ...plan.queries]);
      c.set('adminNavigation', Promise.resolve(plan.render(data.slice(statements.length))));
      return data.slice(0, statements.length) as Results;
    } catch {
      c.set('adminNavigation', plan.standalone());
    }
  }
  return await db.batch(statements) as Results;
}
