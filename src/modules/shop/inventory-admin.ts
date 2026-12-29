import { readBatch } from '../../admin/read-batch.ts';
import { tAdmin, adminHtml as html, withAdminLocale } from '../../admin/locale.ts';

import type { Hono } from 'hono';
import { requireModulePage } from '../../admin/access.ts';
import { hasPermission } from '../../admin/permissions.ts';
import { adminLayout, adminListFilters, adminListHeading, adminSearchField, formatDate, pagination } from '../../admin/ui.ts';
import type { AppEnv } from '../../types.ts';

const inventoryPath = '/admin/shop/inventory';
const pageSize = 30;
const availableStock = '(stock_quantity - reserved_quantity)';

type InventoryItem = {
  id: string;
  name: string;
  sku: string | null;
  stock_quantity: number;
  reserved_quantity: number;
  low_stock_threshold: number;
};

type InventoryMovement = {
  product_name: string;
  quantity_delta: number;
  reason: string;
  created_at: number;
};

const stockFilters = {
  out: `${availableStock} <= 0`,
  low: `${availableStock} BETWEEN 1 AND low_stock_threshold`,
  attention: `${availableStock} <= MAX(0, low_stock_threshold)`,
};

function adjustmentDialog() {
  return html`<dialog class="inventory-dialog" data-inventory-dialog aria-labelledby="inventory-adjust-title">
    <h3 id="inventory-adjust-title">재고 조정</h3>
    <p class="muted" data-inventory-product></p>
    <form data-inventory-adjust>
      <div class="field">
        <label for="inventory-delta">증감 수량</label>
        <input id="inventory-delta" name="quantityDelta" type="number" max="1000000" required autofocus aria-describedby="inventory-delta-help"/>
        <small id="inventory-delta-help" class="muted">5개 추가는 5, 5개 차감은 -5를 입력하세요.</small>
      </div>
      <div class="field">
        <label for="inventory-reason">조정 사유</label>
        <input id="inventory-reason" name="reason" minlength="2" maxlength="200" required/>
      </div>
      <div class="form-message" data-form-message role="status"></div>
      <div class="inventory-dialog-actions">
        <button type="button" class="button ghost" data-inventory-close>취소</button>
        <button type="submit" class="button">재고 조정 저장</button>
      </div>
    </form>
  </dialog>`;
}

function inventoryTable(items: InventoryItem[], canAdjust: boolean) {
  return html`<div class="admin-table-wrap"><table class="admin-table inventory-table">
    <thead><tr><th class="admin-title-cell">상품</th><th>재고 상태</th><th class="admin-number">판매 가능</th><th class="admin-number">예약</th><th class="admin-number">총 재고</th>${canAdjust ? html`<th><span class="skip">관리</span></th>` : ''}</tr></thead>
    <tbody>${items.map(item => {
      const available = item.stock_quantity - item.reserved_quantity;
      const state = available <= 0 ? '품절' : available <= item.low_stock_threshold ? '부족' : '정상';
      return html`<tr>
        <td data-label="상품" class="admin-title-cell"><a class="table-title" href=${'/admin/shop/products/' + encodeURIComponent(item.id)}><strong>${item.name}</strong>${item.sku ? html`<small>SKU ${item.sku}</small>` : ''}</a></td>
        <td data-label="재고 상태"><span class=${`inventory-status ${available <= 0 ? 'out' : available <= item.low_stock_threshold ? 'low' : ''}`}>${state}</span></td>
        <td data-label="판매 가능" class="admin-number"><strong>${available}</strong></td>
        <td data-label="예약" class="admin-number">${item.reserved_quantity}</td>
        <td data-label="총 재고" class="admin-number">${item.stock_quantity}</td>
        ${canAdjust ? html`<td data-label="관리"><button type="button" class="button ghost small" aria-haspopup="dialog" aria-label="${item.name + tAdmin(' 재고 조정')}" data-inventory-open="${item.id}" data-product-name="${item.name}" data-available=${available}>재고 조정</button></td>` : ''}
      </tr>`;
    })}</tbody>
  </table></div>`;
}

function movementTable(movements: InventoryMovement[]) {
  if (!movements.length) return html`<div class="empty admin-empty"><strong>재고 이력이 없습니다.</strong><p>재고가 변경되면 이 화면에서 변경 수량과 사유를 확인할 수 있습니다.</p></div>`;
  return html`<div class="admin-table-wrap"><table class="admin-table inventory-table">
    <thead><tr><th class="admin-title-cell">상품</th><th class="admin-number">증감</th><th>사유</th><th>처리일</th></tr></thead>
    <tbody>${movements.map(row => html`<tr><td data-label="상품" class="admin-title-cell"><strong>${row.product_name}</strong></td><td data-label="증감" class="admin-number">${row.quantity_delta > 0 ? '+' : ''}${row.quantity_delta}</td><td data-label="사유">${row.reason}</td><td data-label="처리일">${formatDate(row.created_at)}</td></tr>`)}</tbody>
  </table></div>`;
}

export function registerInventoryPage(app: Hono<AppEnv>) {
  app.get(inventoryPath, async c => {
    const denied = await requireModulePage(c, 'shop');
    if (denied) return denied;
    const history = c.req.query('view') === 'history';
    const tabs = html`<nav class="inventory-tabs" aria-label="재고 관리 화면">
      <a href=${inventoryPath} aria-current=${history ? 'false' : 'page'}>재고 현황</a>
      <a href=${inventoryPath + '?view=history'} aria-current=${history ? 'page' : 'false'}>변동 이력</a>
    </nav>`;

    if (history) {
      const { results } = await c.env.DB.prepare(`
        SELECT p.name AS product_name, m.quantity_delta, m.reason, m.created_at
        FROM inventory_movements m JOIN products p ON p.id = m.product_id
        ORDER BY m.created_at DESC, m.id DESC LIMIT 100
      `).all<InventoryMovement>();
      return c.html(withAdminLocale(c.get('adminLocale'), () => adminLayout(tAdmin('재고 관리'), html`
        ${adminListHeading(tAdmin('재고 관리'), tAdmin('최근 재고 변동 100건의 수량과 사유를 확인합니다.'), results.length)}
        <section class="panel admin-list-panel">${tabs}${movementTable(results)}</section>
      `, inventoryPath)));
    }

    const search = (c.req.query('q') ?? '').trim().slice(0, 100);
    const requestedStock = c.req.query('stock');
    const stock = requestedStock === 'out' || requestedStock === 'low' || requestedStock === 'attention' ? requestedStock : '';
    const conditions = ["catalog_type = 'physical'"];
    const bindings: string[] = [];
    if (search) {
      conditions.push("(instr(lower(name), lower(?)) > 0 OR instr(lower(coalesce(sku, '')), lower(?)) > 0)");
      bindings.push(search, search);
    }
    if (stock) conditions.push(stockFilters[stock]);
    const where = conditions.join(' AND ');
    const requested = Number(c.req.query('page'));
    const requestedPage = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
    const list = (page:number) => c.env.DB.prepare(`
      SELECT id, name, sku, stock_quantity, reserved_quantity, low_stock_threshold FROM products
      WHERE ${where} ORDER BY ${availableStock}, name, id LIMIT ? OFFSET ?
    `).bind(...bindings, pageSize, (page - 1) * pageSize);
    const [counts, rows] = await readBatch<[{count:number},InventoryItem]>(c, [
      c.env.DB.prepare(`SELECT COUNT(*) AS count FROM products WHERE ${where}`).bind(...bindings),
      list(requestedPage),
    ]);
    const total = counts.results[0]?.count ?? 0;
    const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / pageSize)));
    const { results } = page === requestedPage ? rows : await list(page).all<InventoryItem>();
    const canAdjust = hasPermission(c.get('adminActor').role, 'shop.manage');
    const filtered = Boolean(search || stock);
    return c.html(withAdminLocale(c.get('adminLocale'), () => adminLayout(tAdmin('재고 관리'), html`
      ${adminListHeading(tAdmin('재고 관리'), tAdmin('배송 상품의 판매 가능 수량과 주문에 예약된 수량을 확인합니다.'), total)}
      <section class="panel admin-list-panel">
        ${tabs}
        ${adminListFilters(inventoryPath, adminSearchField('inventory-search', search, tAdmin('상품명 또는 SKU'), tAdmin('재고 상품 검색')), html`
          <select name="stock" aria-label="재고 상태">
            <option value="">전체 재고 상태</option>
            <option value="out"${stock === 'out' ? html` selected` : ''}>품절</option>
            <option value="low"${stock === 'low' ? html` selected` : ''}>재고 부족</option>
            <option value="attention"${stock === 'attention' ? html` selected` : ''}>품절 및 재고 부족</option>
          </select>`, filtered ? inventoryPath : '')}
        ${results.length ? inventoryTable(results, canAdjust) : html`<div class="empty admin-empty">
          <strong>${filtered ? tAdmin('조건에 맞는 배송 상품이 없습니다.') : tAdmin('등록된 배송 상품이 없습니다.')}</strong>
          <p>${filtered ? tAdmin('검색어나 재고 상태를 바꾸거나 초기화해 보세요.') : tAdmin('배송 상품을 등록하면 판매 가능 수량과 주문 예약 수량을 이곳에서 확인할 수 있습니다.')}</p>
          ${filtered ? html`<a class="button ghost small" href=${inventoryPath}>필터 초기화</a>` : html`<a class="button small" href="/admin/shop/products/new?type=physical">배송 상품 등록</a>`}
        </div>`}
        ${pagination(inventoryPath, { page, total, pageSize, q: search, stock })}
      </section>
      ${canAdjust && results.length ? adjustmentDialog() : ''}
    `, inventoryPath)));
  });
}
