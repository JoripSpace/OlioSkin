export type MoneyAdjustment = {
  type: 'coupon' | 'points' | 'promotion' | 'shipping_discount';
  label: string;
  amount: number;
  sourceId: string;
  metadata?: Record<string, unknown>;
};

export type PromotionQuoteInput = {
  userId: string | null;
  couponCode?: string;
  subtotal: number;
  shipping: number;
  items: ReadonlyArray<{ productId: string; variantId?: string; quantity: number; unitPrice: number }>;
};

export interface PromotionEngine {
  quote(input: PromotionQuoteInput): Promise<ReadonlyArray<MoneyAdjustment>>;
  reserve(orderId: string, adjustments: ReadonlyArray<MoneyAdjustment>): Promise<void>;
  commit(orderId: string): Promise<void>;
  release(orderId: string): Promise<void>;
}

export interface LoyaltyProvider {
  balance(userId: string): Promise<number>;
  reserve(input: { userId: string; orderId: string; amount: number }): Promise<void>;
  commit(orderId: string): Promise<void>;
  restore(orderId: string, amount: number): Promise<void>;
}

export type ShopNotification = {
  eventType: string;
  orderId?: string;
  recipient: { email?: string; phone?: string };
  variables: Record<string, string | number>;
};

export interface ShopNotificationProvider {
  readonly channel: 'email' | 'sms' | 'kakao';
  send(message: ShopNotification): Promise<{ providerMessageId?: string }>;
}

export interface ShipmentTrackingProvider {
  readonly carrier: string;
  trackingUrl(trackingNumber: string): string;
  lookup(trackingNumber: string): Promise<{
    status: 'preparing' | 'shipped' | 'in_transit' | 'delivered' | 'exception';
    occurredAt?: number;
    description?: string;
  }>;
}
