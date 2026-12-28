/** 정원을 차지하는 주문. 입금 대기는 입금 기한이 남아 있을 때만 자리를 잡는다. 취소 요청은 마감(취소 완료)될 때까지 자리를 지킨다. */
export const holdingSql = `(o.workflow_status IN ('paid','payment_review','preparing','cancel_requested','partially_refunded','completed')
  OR (o.workflow_status='pending_payment' AND o.reservation_expires_at>?))`;
/** 같은 정원 공유 그룹에 속한 상품 id 목록. productSql 은 기준 상품 id 를 돌려주는 SQL 식이다. */
export const sharedProductsSql = (productSql: string) => `(SELECT g.product_id FROM product_booking_details g, product_booking_details me
  WHERE me.product_id=${productSql} AND (g.product_id=me.product_id OR (me.capacity_group<>'' AND g.capacity_group=me.capacity_group)))`;
