import { buildInquiryNavCounts, buildShopNavCounts } from './modules.ts';
import { hasPermission, type AdminRole } from './permissions.ts';

const shopCountsSql = `SELECT
        (SELECT COUNT(*) FROM orders) AS all_orders,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='pending_payment') AS pending_payment,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='payment_review') AS payment_review,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='paid') AS paid,
        (SELECT COUNT(*) FROM orders WHERE workflow_status IN ('preparing','ready_to_ship')) AS pre_shipping,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='shipped') AS shipped,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='delivered') AS delivered,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='completed') AS completed,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='cancel_requested') AS cancel_requested,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='cancelled') AS cancelled,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='return_requested') AS return_requested,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='return_in_progress') AS return_in_progress,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='returned') AS returned,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='exchange_requested') AS exchange_requested,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='exchange_in_progress') AS exchange_in_progress,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='exchanged') AS exchanged,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='failed') AS failed,
        (SELECT COUNT(*) FROM refunds WHERE status='requested') AS refund_requested,
        (SELECT COUNT(*) FROM refunds WHERE status='completed') AS refund_completed,
        (SELECT COUNT(*) FROM products WHERE status='active' AND catalog_type='physical' AND stock_quantity-reserved_quantity<=low_stock_threshold) AS low_stock`;
const formCountsSql = `SELECT COUNT(*) AS all_inquiries,
        COALESCE(SUM(status='received'),0) AS received,
        COALESCE(SUM(status='reviewing'),0) AS reviewing,
        COALESCE(SUM(status='replied'),0) AS replied,
        COALESCE(SUM(status='closed'),0) AS closed
        FROM form_inbox`;
type Board = { slug: string; name: string };
export type NavigationData = { boards: Board[]; counts: Record<string, number> };

export function navigationQueries(db: D1Database, modules: ReadonlySet<string>, role: AdminRole) {
  const queries: D1PreparedStatement[] = [];
  const boards = modules.has('posts') && hasPermission(role, 'content.read')
    ? queries.push(db.prepare('SELECT slug,name FROM boards WHERE enabled=1 AND admin_menu_posts_enabled=1 ORDER BY name,slug')) - 1 : -1;
  const shop = modules.has('shop') && hasPermission(role, 'shop.read')
    ? queries.push(db.prepare(shopCountsSql)) - 1 : -1;
  const forms = modules.has('forms') && hasPermission(role, 'inquiries.read')
    ? queries.push(db.prepare(formCountsSql)) - 1 : -1;
  function render(data: { results: Record<string,unknown>[] }[]): NavigationData {
    return {
      boards: (data[boards]?.results ?? []) as Board[],
      counts: {
        ...(shop >= 0 ? buildShopNavCounts(data[shop]?.results[0]) : {}),
        ...(forms >= 0 ? buildInquiryNavCounts(data[forms]?.results[0]) : {}),
      },
    };
  }
  async function standalone() {
    if (!queries.length) return render([]);
    // A missing optional module must not hide another module's badges.
    const data = await db.batch<Record<string, unknown>>(queries).catch(() =>
      Promise.all(queries.map(q => q.all<Record<string, unknown>>().catch(() => ({ results: [] })))));
    return render(data);
  }
  return { queries, render, standalone };
}
