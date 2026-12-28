export const orderStatuses = [
  'pending_payment',
  'payment_review',
  'paid',
  'preparing',
  'ready_to_ship',
  'shipped',
  'delivered',
  'completed',
  'cancel_requested',
  'cancelled',
  'return_requested',
  'return_in_progress',
  'returned',
  'exchange_requested',
  'exchange_in_progress',
  'exchanged',
  'partially_refunded',
  'refunded',
  'failed',
] as const;

export type OrderStatus = (typeof orderStatuses)[number];

export const orderStatusLabels: Record<OrderStatus, string> = {
  pending_payment: '결제 대기',
  payment_review: '결제 확인 중',
  paid: '결제 완료',
  preparing: '상품 준비',
  ready_to_ship: '배송 준비',
  shipped: '배송 중',
  delivered: '배송 완료',
  completed: '구매 확정',
  cancel_requested: '취소 요청',
  cancelled: '취소 완료',
  return_requested: '반품 요청',
  return_in_progress: '반품 진행',
  returned: '반품 완료',
  exchange_requested: '교환 요청',
  exchange_in_progress: '교환 진행',
  exchanged: '교환 완료',
  partially_refunded: '부분 환불',
  refunded: '환불 완료',
  failed: '결제 실패',
};

export function paymentStatusLabel(provider: string, status: string, refundPendingAmount = 0) {
  if (refundPendingAmount > 0) return '환불 처리 중';
  if (provider === 'manual' && status === 'requested') return '입금 대기';
  const labels: Record<string, string> = {
    requested: '결제 대기',
    paid: '결제 완료',
    failed: '결제 실패',
    cancelled: '결제 취소',
    refunded: '환불 완료',
  };
  return labels[status] ?? '상태 확인 필요';
}

export function paymentProviderLabel(provider: string) {
  const labels: Record<string, string> = {
    manual: '무통장 입금',
    toss_payments_v2: '토스페이먼츠',
    nicepay: '나이스페이',
    webhook: '개발 결제',
  };
  return labels[provider] ?? '기타 결제';
}

export const returnStatusTransitions: Record<string, readonly string[]> = {
  requested: ['approved', 'rejected', 'cancelled'],
  approved: ['collecting', 'completed'],
  collecting: ['received'],
  received: ['completed'],
};

export const returnRequestStatusLabels: Record<string, string> = {
  requested: '검토 대기',
  approved: '승인',
  rejected: '거절',
  collecting: '수거 중',
  received: '입고·검수',
  completed: '처리 완료',
  cancelled: '신청 철회',
};

export const returnRequestReasonLabels: Record<string, string> = {
  customer_change: '고객 변심',
  damaged: '파손·불량',
  wrong_item: '오배송',
  other: '기타',
};

export const refundStatusLabels: Record<string, string> = {
  requested: '환불 처리 중',
  completed: '환불 완료',
  failed: '환불 실패',
  cancelled: '환불 취소',
};

const transitions: Record<OrderStatus, ReadonlySet<OrderStatus>> = {
  pending_payment: new Set(['payment_review','paid','cancel_requested','cancelled','failed']),
  payment_review: new Set(['paid','cancelled','failed']),
  // paid→completed is only for orders without shipping items; transitionOrder enforces that.
  paid: new Set(['preparing','completed','cancel_requested','cancelled','partially_refunded','refunded']),
  preparing: new Set(['ready_to_ship','shipped','cancel_requested','cancelled','partially_refunded','refunded']),
  ready_to_ship: new Set(['shipped','cancel_requested','cancelled','partially_refunded','refunded']),
  shipped: new Set(['delivered','completed','return_requested','exchange_requested','partially_refunded','refunded']),
  delivered: new Set(['completed','return_requested','exchange_requested','partially_refunded','refunded']),
  completed: new Set(['return_requested','exchange_requested','partially_refunded','refunded']),
  cancel_requested: new Set(['cancelled','paid','preparing']),
  cancelled: new Set(),
  return_requested: new Set(['return_in_progress','completed']),
  return_in_progress: new Set(['returned','completed']),
  returned: new Set(['partially_refunded','refunded']),
  exchange_requested: new Set(['exchange_in_progress','completed']),
  exchange_in_progress: new Set(['exchanged','completed']),
  exchanged: new Set(['completed']),
  partially_refunded: new Set(['refunded']),
  refunded: new Set(),
  failed: new Set(),
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (orderStatuses as readonly string[]).includes(value);
}

export function parseOrderStatusFilter(value: string): OrderStatus[] {
  if (!value) return [];
  const values = value.split(',');
  return values.every(isOrderStatus) && new Set(values).size === values.length
    ? values
    : [];
}

export const orderStatusGroups = {
  pre_shipping: ['preparing', 'ready_to_ship'],
  delivery_completed: ['delivered', 'completed'],
  cancel: ['cancel_requested', 'cancelled', 'partially_refunded', 'refunded'],
  return: ['return_requested', 'return_in_progress', 'returned'],
  exchange: ['exchange_requested', 'exchange_in_progress', 'exchanged'],
} as const satisfies Record<string, readonly OrderStatus[]>;

export type OrderStatusGroup = keyof typeof orderStatusGroups;

export const orderStatusGroupTabs: Partial<Record<OrderStatusGroup, ReadonlyArray<{ label: string; status: OrderStatus | '' }>>> = {
  delivery_completed: [
    { label: '전체', status: '' },
    { label: '배송 완료', status: 'delivered' },
    { label: '구매 확정', status: 'completed' },
  ],
  cancel: [
    { label: '전체', status: '' },
    { label: '취소 요청', status: 'cancel_requested' },
    { label: '취소 완료', status: 'cancelled' },
    { label: '부분 환불', status: 'partially_refunded' },
    { label: '환불 완료', status: 'refunded' },
  ],
  return: [
    { label: '전체', status: '' },
    { label: '요청', status: 'return_requested' },
    { label: '진행', status: 'return_in_progress' },
    { label: '완료', status: 'returned' },
  ],
  exchange: [
    { label: '전체', status: '' },
    { label: '요청', status: 'exchange_requested' },
    { label: '진행', status: 'exchange_in_progress' },
    { label: '완료', status: 'exchanged' },
  ],
};

export function isOrderStatusGroup(value: unknown): value is OrderStatusGroup {
  return typeof value === 'string' && Object.hasOwn(orderStatusGroups, value);
}

export function resolveOrderStatusFilter(statusValue: string, groupValue: string) {
  if (isOrderStatusGroup(groupValue)) {
    const groupStatuses: OrderStatus[] = [...orderStatusGroups[groupValue]];
    if (!statusValue) return { group: groupValue, status: '', statuses: groupStatuses };
    const selected = parseOrderStatusFilter(statusValue);
    if (selected.length && selected.every((status) => groupStatuses.includes(status))) {
      return { group: groupValue, status: selected.join(','), statuses: selected };
    }
    return { group: groupValue, status: '', statuses: groupStatuses };
  }
  const statuses = parseOrderStatusFilter(statusValue);
  return { group: '' as const, status: statuses.length ? statuses.join(',') : '', statuses };
}

export function canTransitionOrder(previous: OrderStatus, next: OrderStatus) {
  return transitions[previous].has(next);
}

export function orderStatusAfterRefund(current: OrderStatus, paid: number, refunded: number) {
  if (refunded >= paid) return 'refunded' as const;
  if (refunded > 0) return 'partially_refunded' as const;
  return current;
}

export function validRefundAmount(paid: number, refunded: number, pending: number, amount: number) {
  return Number.isInteger(amount) && amount > 0 && amount <= paid - refunded - pending;
}

export type PricedItem = { productId: string; unitPrice: number; quantity: number };

export function orderTotals(items: readonly PricedItem[], shippingFee: number, freeShippingThreshold: number) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const shipping = shippingFee > 0 && (freeShippingThreshold <= 0 || subtotal < freeShippingThreshold)
    ? shippingFee
    : 0;
  return { subtotal, shipping, discount: 0, total: subtotal + shipping };
}

export function orderNeedsShipping(items: readonly { requiresShipping: boolean | number }[]) {
  return items.some((item) => Boolean(item.requiresShipping));
}

export function normalizeCheckoutItems(items: readonly { productId: string; variantId?: string; quantity: number }[]) {
  const quantities = new Map<string, number>();
  for (const item of items) {
    const productId = String(item.productId || '');
    const variantId = item.variantId ? String(item.variantId) : '';
    const quantity = Number(item.quantity);
    if (!/^[a-f0-9]{32}$/.test(productId) || (variantId && !/^[a-f0-9]{32}$/.test(variantId)) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) return null;
    const key = `${productId}:${variantId}`;
    const combined = (quantities.get(key) ?? 0) + quantity;
    if (combined > 99) return null;
    quantities.set(key, combined);
  }
  if (!quantities.size || quantities.size > 50) return null;
  return [...quantities].map(([key, quantity]) => {
    const [productId, variantId] = key.split(':');
    return variantId ? { productId, variantId, quantity } : { productId, quantity };
  });
}

export function legacyOrderStatus(status: OrderStatus) {
  if (['pending_payment','payment_review'].includes(status)) return 'pending';
  if (['cancel_requested','return_requested','return_in_progress','returned','exchange_requested','exchange_in_progress','partially_refunded'].includes(status)) return 'paid';
  if (status === 'ready_to_ship') return 'preparing';
  if (status === 'delivered') return 'shipped';
  if (status === 'exchanged') return 'completed';
  if (status === 'failed') return 'cancelled';
  return status;
}
