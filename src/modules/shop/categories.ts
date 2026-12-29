export type ProductCategoryOption = { id: string; name: string };

/** 예약 상품은 서비스 상품의 한 갈래라서 카테고리를 서비스와 함께 쓴다. */
export const categoryScope = (type: string) => type === 'booking' ? 'service' : type;

export function categoryOptionsQuery(db: D1Database, requestedType: string, enabledOnly = true) {
  const type = categoryScope(requestedType);
  return db.prepare(`SELECT id,name FROM product_categories
    WHERE (?='' OR catalog_type IS NULL OR catalog_type=?) AND (?=0 OR enabled=1)
    ORDER BY sort_order,name,id`).bind(type,type,enabledOnly?1:0);
}

export async function readProductCategoryOptions(db: D1Database, requestedType: string, enabledOnly = true) {
  const { results } = await categoryOptionsQuery(db,requestedType,enabledOnly).all<ProductCategoryOption>();
  return results;
}

export async function categoryIdsExist(db: D1Database, ids: string[], requestedType: string) {
  const type = categoryScope(requestedType);
  if (!ids.length) return true;
  const placeholders = ids.map(() => '?').join(',');
  const row = await db.prepare(`SELECT COUNT(*) count FROM product_categories
    WHERE enabled=1 AND (catalog_type IS NULL OR catalog_type=?) AND id IN (${placeholders})`)
    .bind(type,...ids).first<{count:number}>();
  return Number(row?.count || 0) === ids.length;
}
