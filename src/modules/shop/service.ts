import { completeIdempotency, claimIdempotency, releaseIdempotency, requestHash, validIdempotencyKey } from '../../lib/idempotency.ts';
import { outboxStatement } from '../../platform/outbox.ts';
import { decryptJson, encryptJson, hashOpaqueToken, randomHex } from '../../security.ts';
import type { AppEnv } from '../../types.ts';
import { canTransitionOrder, legacyOrderStatus, normalizeCheckoutItems, orderNeedsShipping, orderStatusAfterRefund, orderTotals, type OrderStatus, validRefundAmount } from './domain.ts';
import { confirmNicePayPaymentApi, decryptNicePayCredentials, confirmTossPaymentApi, getTossPaymentApi, PaymentProviderError, paymentProvider, validNicePayClientId, verifyNicePayAuthResult, verifyNicePayResponseSignature } from './payment.ts';
import { ensureShopDatabaseInvariants } from './schema.ts';
import { readShippingAmount, readShopSettings, readTaxQuote } from './settings.ts';

type Bindings = AppEnv['Bindings'];

type Product = {
  id: string;
  sku: string | null;
  slug: string;
  name: string;
  price: number;
  stock_quantity: number;
  reserved_quantity: number;
  status: string;
  taxable: number;
  tax_class: string;
  digital_file_id?:string|null;
  product_type: string;
  catalog_type: string;
  requires_shipping: number;
};

type ProductVariant = {
  id: string;
  product_id: string;
  sku: string | null;
  option_values_json: string;
  price_adjustment: number;
  stock_quantity: number;
  reserved_quantity: number;
  status: string;
};

type OrderPayment = {
  order_id: string;
  order_number: string;
  workflow_status: OrderStatus;
  total_amount: number;
  payment_id: string;
  provider: string;
  provider_payment_id: string;
  payment_status: string;
  refunded_amount: number;
  refund_pending_amount: number;
};

export type CheckoutInput = {
  items: Array<{ productId: string; variantId?: string; quantity: number }>;
  paymentProvider: 'manual' | 'toss_payments_v2' | 'nicepay';
  customer: { name: string; phone: string; postalCode: string; address: string; addressDetail: string };
  evidence?: { type?: string; identifier?: string; email?: string };
};

export type CheckoutPaymentMethod = {
  provider: 'manual' | 'toss_payments_v2' | 'nicepay';
  label: string;
  description: string;
};

export type CheckoutConfig = { provider: string; environment: string; status: string; enabled: number; public_client_key: string | null; credentials_cipher: string | null };
export function checkoutConfigQuery(db: D1Database) {
  return db.prepare(`SELECT provider,environment,status,enabled,public_client_key,credentials_cipher FROM shop_payment_provider_configs WHERE provider IN ('manual','toss_payments_v2','nicepay') ORDER BY sort_order,provider`);
}

export async function listCheckoutPaymentMethods(env: Bindings): Promise<CheckoutPaymentMethod[]> {
  const [settings, configs] = await Promise.all([readShopSettings(env.DB), checkoutConfigQuery(env.DB).all<CheckoutConfig>()]);
  return checkoutMethodsFromRows(env, settings, configs.results);
}

export async function checkoutMethodsFromRows(env: Bindings, settings: Awaited<ReturnType<typeof readShopSettings>>, configs: CheckoutConfig[]) {
  const methods: CheckoutPaymentMethod[] = [];
  for (const config of configs) {
    if (!config.enabled || !['configured', 'verified'].includes(config.status)) continue;
    if (config.provider === 'manual'
      && settings.bankName && settings.bankAccount && settings.bankHolder) {
      methods.push({ provider: 'manual', label: '무통장입금', description: '입금 확인 후 주문이 확정됩니다.' });
    } else if (config.provider === 'toss_payments_v2') {
      if (config.environment !== 'test' && config.environment !== 'live') continue;
      const live = config.environment === 'live';
      const keyMatches = typeof config.public_client_key === 'string'
        && new RegExp(`^${live ? 'live' : 'test'}_(?:g?ck)_`).test(config.public_client_key);
      const secretConfigured = Boolean(live ? env.TOSS_PAYMENTS_LIVE_SECRET_KEY : env.TOSS_PAYMENTS_TEST_SECRET_KEY);
      if (keyMatches && secretConfigured) {
        methods.push({ provider: 'toss_payments_v2', label: '토스페이먼츠', description: '카드와 간편결제를 이용할 수 있습니다.' });
      }
    } else if (config.provider === 'nicepay') {
      try {
        if (config.environment !== 'test' && config.environment !== 'live') continue;
        const credentials = await decryptNicePayCredentials(config.credentials_cipher, env.DATA_ENCRYPTION_KEY);
        const pair = credentials[config.environment];
        if (pair?.clientId && pair.secretKey && validNicePayClientId(config.environment, pair.clientId)) {
          methods.push({ provider: 'nicepay', label: '나이스페이', description: '신용카드 결제를 이용할 수 있습니다.' });
        }
      } catch {
        // Unreadable credentials must never make a provider selectable.
      }
    }
  }
  return methods;
}

function checkoutInput(value: CheckoutInput): NormalizedCheckoutInput | null {
  const items = normalizeCheckoutItems(Array.isArray(value.items) ? value.items : []);
  const customer = value.customer;
  if (!items) return null;
  if (!['manual', 'toss_payments_v2', 'nicepay'].includes(value.paymentProvider)) return null;
  if (!customer || typeof customer !== 'object') return null;
  const name = String(customer.name || '').trim();
  const phone = String(customer.phone || '').trim();
  const postalCode = String(customer.postalCode || '').trim();
  const address = String(customer.address || '').trim();
  const addressDetail = String(customer.addressDetail || '').trim();
  if (name.length < 2 || name.length > 80 || phone.length < 8 || phone.length > 30) return null;
  if (postalCode.length > 20 || address.length > 250 || addressDetail.length > 250) return null;
  const evidenceType=String(value.evidence?.type||'');
  if(evidenceType&&!['cash_receipt','tax_invoice'].includes(evidenceType))return null;
  const identifier=String(value.evidence?.identifier||'').trim(),email=String(value.evidence?.email||'').trim();
  if(evidenceType&&(!/^[0-9-]{6,40}$/.test(identifier)||(evidenceType==='tax_invoice'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))))return null;
  return { items, paymentProvider: value.paymentProvider, customer: { name, phone, postalCode, address, addressDetail }, evidence:evidenceType?{type:evidenceType as 'cash_receipt'|'tax_invoice',identifier,email}:null };
}

type NormalizedCheckoutInput = Omit<CheckoutInput, 'evidence'> & {
  evidence: { type: 'cash_receipt' | 'tax_invoice'; identifier: string; email: string } | null;
};

type CheckoutLine = { product: Product; variant?: ProductVariant; quantity: number; unitPrice: number };
type ReusableCheckout = {
  order_id: string;
  order_number: string;
  total_amount: number;
  currency: string;
  reservation_expires_at: number;
  provider: string;
  provider_payment_id: string;
  environment: 'test' | 'live';
};

function reusableCheckoutBody(order: ReusableCheckout) {
  const providerPath = order.provider === 'nicepay' ? 'nicepay' : order.provider === 'toss_payments_v2' ? 'toss' : null;
  return {
    ok: true,
    orderId: order.order_id,
    provider: order.provider,
    providerPaymentId: order.provider_payment_id,
    ...(providerPath ? { checkoutUrl: '/shop/payments/' + providerPath + '/' + order.order_id } : {}),
    amount: order.total_amount,
    currency: order.currency,
    expiresAt: order.reservation_expires_at,
  };
}

async function expireSameCheckout(db: D1Database, ownerKey: string, fingerprint: string, now: number) {
  const { results } = await db.prepare(
    "SELECT id FROM orders WHERE checkout_owner_key=? AND checkout_fingerprint=? " +
    "AND workflow_status='pending_payment' AND reservation_expires_at<=?",
  ).bind(ownerKey, fingerprint, now).all<{ id: string }>();
  for (const order of results) {
    await db.batch([
      db.prepare("UPDATE inventory_reservations SET status='expired',updated_at=? WHERE order_id=? AND status='active'").bind(now, order.id),
      db.prepare("UPDATE orders SET status='cancelled',workflow_status='cancelled',cancelled_at=?,updated_at=? WHERE id=? AND workflow_status='pending_payment'").bind(now, now, order.id),
      db.prepare("UPDATE payments SET status='cancelled',updated_at=? WHERE order_id=? AND status='requested'").bind(now, order.id),
      db.prepare("INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,created_at) " +
        "VALUES(?,?,'pending_payment','cancelled','reservation_expired','system',?)").bind(randomHex(16), order.id, now),
    ]);
  }
}

async function findReusableCheckout(
  env: Bindings,
  userId: string | null,
  guestActorKey: string | undefined,
  input: NormalizedCheckoutInput,
  pricedItems: CheckoutLine[],
  amount: number,
  currency: string,
  environment: 'test' | 'live',
  ownerKey: string,
  fingerprint: string,
  now: number,
): Promise<ReusableCheckout | null> {
  const select = [
    'SELECT o.id order_id,o.order_number,o.total_amount,o.currency,o.reservation_expires_at,',
    'p.provider,p.provider_payment_id,p.environment',
    'FROM orders o JOIN payments p ON p.order_id=o.id',
    "WHERE o.checkout_owner_key=? AND o.checkout_fingerprint=? AND o.workflow_status='pending_payment'",
    "AND o.reservation_expires_at>? AND p.status='requested' AND p.provider=? AND p.environment=?",
    'AND o.total_amount=? AND o.currency=? ORDER BY o.created_at DESC LIMIT 1',
  ].join('\n');
  const existing = await env.DB.prepare(select)
    .bind(ownerKey, fingerprint, now, input.paymentProvider, environment, amount, currency)
    .first<ReusableCheckout>();
  if (existing) return existing;

  const legacySelect = [
    'SELECT o.id order_id,o.order_number,o.total_amount,o.currency,o.reservation_expires_at,',
    'o.customer_snapshot_cipher,p.provider,p.provider_payment_id,p.environment',
    'FROM orders o JOIN payments p ON p.order_id=o.id',
    'LEFT JOIN guest_order_access g ON g.order_id=o.id AND g.expires_at>?',
    "WHERE o.checkout_fingerprint IS NULL AND o.workflow_status='pending_payment'",
    "AND o.reservation_expires_at>? AND p.status='requested' AND p.provider=? AND p.environment=?",
    'AND o.total_amount=? AND o.currency=? AND (o.user_id=? OR g.token_hash=?)',
    'ORDER BY o.created_at DESC',
  ].join('\n');
  const { results: legacyOrders } = await env.DB.prepare(legacySelect)
    .bind(now, now, input.paymentProvider, environment, amount, currency, userId, guestActorKey ?? null)
    .all<ReusableCheckout & { customer_snapshot_cipher: string | null }>();

  const expectedItems = [...pricedItems].sort((a, b) =>
    (a.product.id + ':' + (a.variant?.id ?? '')).localeCompare(b.product.id + ':' + (b.variant?.id ?? '')));
  for (const order of legacyOrders) {
    if (!order.customer_snapshot_cipher) continue;
    try {
      const customer = await decryptJson<CheckoutInput['customer']>(order.customer_snapshot_cipher, env.DATA_ENCRYPTION_KEY);
      if (customer.name !== input.customer.name || customer.phone !== input.customer.phone
        || customer.postalCode !== input.customer.postalCode || customer.address !== input.customer.address
        || customer.addressDetail !== input.customer.addressDetail) continue;
      const [{ results: items }, { results: evidence }] = await Promise.all([
        env.DB.prepare("SELECT product_id,variant_id,quantity,unit_price FROM order_items WHERE order_id=?")
          .bind(order.order_id).all<{ product_id: string | null; variant_id: string | null; quantity: number; unit_price: number }>(),
        env.DB.prepare("SELECT request_type,request_cipher FROM order_evidence_requests WHERE order_id=?")
          .bind(order.order_id).all<{ request_type: string; request_cipher: string }>(),
      ]);
      if (items.length !== expectedItems.length || evidence.length !== (input.evidence ? 1 : 0)) continue;
      const actualItems = [...items].sort((a, b) =>
        ((a.product_id ?? '') + ':' + (a.variant_id ?? '')).localeCompare((b.product_id ?? '') + ':' + (b.variant_id ?? '')));
      if (actualItems.some((item, index) => {
        const expected = expectedItems[index];
        return item.product_id !== expected.product.id || item.variant_id !== (expected.variant?.id ?? null)
          || item.quantity !== expected.quantity || item.unit_price !== expected.unitPrice;
      })) continue;
      if (input.evidence) {
        if (evidence[0].request_type !== input.evidence.type) continue;
        const request = await decryptJson<{ identifier?: string; email?: string }>(evidence[0].request_cipher, env.DATA_ENCRYPTION_KEY);
        if (request.identifier !== input.evidence.identifier || request.email !== input.evidence.email) continue;
      }
      return order;
    } catch {
      // An unreadable legacy snapshot cannot be safely matched to a new checkout.
    }
  }
  return null;
}

function isPendingCheckoutConflict(error: unknown) {
  return error instanceof Error && /UNIQUE constraint failed:\s*orders\.checkout_owner_key,\s*orders\.checkout_fingerprint/i.test(error.message);
}
export function orderNumber(now: number, prefix = 'ORD') {
  const date = new Date(now).toISOString().slice(0, 10).replaceAll('-', '');
  return `${prefix}-${date}-${randomHex(4).toUpperCase()}`;
}

function isStockError(error: unknown) {
  return error instanceof Error && /insufficient_stock|stock_below_reserved/i.test(error.message);
}

export async function createCheckout(
  env: Bindings,
  userId: string | null,
  rawInput: CheckoutInput,
  idempotencyKey: string,
  guestActorKey?: string,
) {
  await ensureShopDatabaseInvariants(env.DB);
  const input = checkoutInput(rawInput);
  if (!input) return { status: 400, body: { error: 'invalid_input', message: '주문 정보를 확인해 주세요.' } };
  if (!validIdempotencyKey(idempotencyKey)) return { status: 400, body: { error: 'invalid_idempotency_key' } };
  const scope = `checkout:${userId ?? guestActorKey ?? 'guest'}`;
  const hash = await requestHash(input);
  const claim = await claimIdempotency(env.DB, scope, idempotencyKey, hash);
  if (claim.kind === 'replay') return { status: claim.status, body: claim.body };
  if (claim.kind === 'conflict') return { status: 409, body: { error: 'idempotency_conflict' } };
  if (claim.kind === 'in_progress') return { status: 409, body: { error: 'request_in_progress' } };

  try {
    const productIds = [...new Set(input.items.map((item) => item.productId))];
    const placeholders = productIds.map(() => '?').join(',');
    const [{ results: products }, { results: variants }] = await Promise.all([env.DB.prepare(
      `SELECT id,sku,slug,name,price,stock_quantity,reserved_quantity,status,taxable,tax_class,product_type,catalog_type,requires_shipping,digital_file_id FROM product_catalog WHERE id IN (${placeholders})`,
    ).bind(...productIds).all<Product>(), env.DB.prepare(
      `SELECT id,product_id,sku,option_values_json,price_adjustment,stock_quantity,reserved_quantity,status FROM product_variants WHERE product_id IN (${placeholders}) AND status<>'archived'`,
    ).bind(...productIds).all<ProductVariant>()]);
    const productsById = new Map(products.map((product) => [product.id, product]));
    const variantsById = new Map(variants.map((variant) => [variant.id, variant]));
    const productsWithVariants = new Set(variants.map((variant) => variant.product_id));
    if (products.length !== productIds.length || products.some((product) => product.status !== 'active')) {
      const result = { error: 'product_unavailable', message: '현재 구매할 수 없는 상품입니다.' };
      await completeIdempotency(env.DB, scope, idempotencyKey, 409, result);
      return { status: 409, body: result };
    }
    const { results: accessMappings } = await env.DB.prepare(
      `SELECT bpa.product_id,bpa.board_slug,bpa.duration_days FROM board_product_access bpa
       JOIN boards b ON b.slug=bpa.board_slug
       WHERE bpa.enabled=1 AND b.paid_access_enabled=1 AND bpa.product_id IN (${placeholders})`,
    ).bind(...productIds).all<{ product_id: string; board_slug: string; duration_days: number | null }>();
    if (accessMappings.length && !userId) {
      const result = { error: 'login_required', message: '게시판 이용권 상품은 회원 로그인 후 구매할 수 있습니다.' };
      await completeIdempotency(env.DB, scope, idempotencyKey, 401, result);
      return { status: 401, body: result };
    }
    const bookingItem=await env.DB.prepare(`SELECT 1 FROM product_booking_details WHERE product_id IN (${placeholders}) LIMIT 1`).bind(...productIds).first();
    if(bookingItem){const result={error:'booking_requires_slot',message:'예약 상품은 예약 화면에서 날짜와 회차를 골라 신청해 주세요.'};await completeIdempotency(env.DB,scope,idempotencyKey,409,result);return {status:409,body:result};}
    const {results:courseMappings}=await env.DB.prepare(`SELECT cp.product_id,c.status FROM course_products cp JOIN courses c ON c.id=cp.course_id WHERE cp.product_id IN (${placeholders})`).bind(...productIds).all<{product_id:string;status:string}>();
    if(products.some(product=>product.catalog_type==='vod'&&(!courseMappings.some(mapping=>mapping.product_id===product.id)||courseMappings.some(mapping=>mapping.product_id===product.id&&mapping.status!=='published')))){
      const result={error:'course_unavailable',message:'판매 강의의 공개 상태를 확인해 주세요.'};await completeIdempotency(env.DB,scope,idempotencyKey,409,result);return {status:409,body:result};
    }
    const accessProductIds = new Set(accessMappings.map((mapping) => mapping.product_id));
    if (input.items.some((item) => accessProductIds.has(item.productId)
      && (item.quantity !== 1 || Boolean(item.variantId)))) {
      const result = { error: 'invalid_access_product_quantity', message: '게시판 이용권 상품은 옵션 없이 한 개씩 주문해 주세요.' };
      await completeIdempotency(env.DB, scope, idempotencyKey, 400, result);
      return { status: 400, body: result };
    }
    const digitalProducts=products.filter(product=>product.catalog_type==='digital');
    if(digitalProducts.some(product=>!product.digital_file_id)||digitalProducts.length&&(!userId||input.items.some(item=>digitalProducts.some(p=>p.id===item.productId)&&(item.quantity!==1||item.variantId)))){
      const result={error:'digital_product_unavailable',message:'파일 연결 상태를 확인하고 로그인 후 디지털 상품을 한 개씩 주문해 주세요.'};await completeIdempotency(env.DB,scope,idempotencyKey,409,result);return {status:409,body:result};
    }
    const vodIds=new Set(products.filter(product=>product.catalog_type==='vod').map(product=>product.id));
    if(vodIds.size&&!userId){const result={error:'login_required',message:'VOD 상품은 회원 로그인 후 구매할 수 있습니다.'};await completeIdempotency(env.DB,scope,idempotencyKey,401,result);return {status:401,body:result};}
    if(input.items.some(item=>vodIds.has(item.productId)&&(item.quantity!==1||item.variantId))){const result={error:'invalid_vod_quantity',message:'VOD 상품은 옵션 없이 한 개씩 주문해 주세요.'};await completeIdempotency(env.DB,scope,idempotencyKey,400,result);return {status:400,body:result};}
    const pricedItems = input.items.map((item) => {
      const product = productsById.get(item.productId)!;
      const variant = item.variantId ? variantsById.get(item.variantId) : undefined;
      return { ...item, product, variant, orderItemId: randomHex(16), unitPrice: product.price + (variant?.price_adjustment ?? 0) };
    });
    if (pricedItems.some((item) => (productsWithVariants.has(item.productId) && !item.variant)
      || (item.variant && (item.variant.product_id !== item.productId || item.variant.status !== 'active')))) {
      const result = { error: 'variant_unavailable', message: '상품 옵션을 다시 선택해 주세요.' };
      await completeIdempotency(env.DB, scope, idempotencyKey, 409, result);
      return { status: 409, body: result };
    }
    const needsShipping = orderNeedsShipping(pricedItems.map((item) => ({ requiresShipping: item.product.requires_shipping })));
    if (needsShipping && (!input.customer.postalCode || !input.customer.address)) {
      const result = { error: 'shipping_address_required', message: '배송 상품의 우편번호와 주소를 입력해 주세요.' };
      await completeIdempotency(env.DB, scope, idempotencyKey, 400, result);
      return { status: 400, body: result };
    }
    const shopSettings = await readShopSettings(env.DB);
    if (shopSettings.operatingStatus !== 'open') {
      const result = { error: 'shop_not_accepting_orders', message: shopSettings.operatingStatus === 'paused' ? '현재 주문 접수가 일시 중지되었습니다.' : '쇼핑몰 운영 준비 중입니다.' };
      await completeIdempotency(env.DB, scope, idempotencyKey, 409, result);
      return { status: 409, body: result };
    }
    const availableMethods = await listCheckoutPaymentMethods(env);
    if (!availableMethods.some((method) => method.provider === input.paymentProvider)) {
      const result = { error: 'payment_not_ready', message: '선택한 결제수단을 사용할 수 없습니다. 결제수단을 다시 선택해 주세요.' };
      await completeIdempotency(env.DB, scope, idempotencyKey, 409, result);
      return { status: 409, body: result };
    }
    const providerConfig = await env.DB.prepare(
      `SELECT environment,enabled,status,credentials_cipher FROM shop_payment_provider_configs WHERE provider=?`,
    ).bind(input.paymentProvider).first<{ environment: 'test' | 'live'; enabled: number; status: string; credentials_cipher: string | null }>();
    if (!providerConfig?.enabled || !['configured', 'verified'].includes(providerConfig.status)) {
      const result = { error: 'payment_not_ready', message: '현재 결제 연결을 사용할 수 없습니다.' };
      await completeIdempotency(env.DB, scope, idempotencyKey, 409, result);
      return { status: 409, body: result };
    }
    if (input.paymentProvider === 'nicepay') {
      try {
        const credentials = await decryptNicePayCredentials(providerConfig.credentials_cipher, env.DATA_ENCRYPTION_KEY);
        const pair = credentials[providerConfig.environment];
        if (!pair?.clientId || !pair.secretKey) throw new Error('nicepay_credentials_missing');
      } catch {
        const result = { error: 'payment_not_ready', message: '나이스페이 Client ID와 Secret Key 설정을 확인해 주세요.' };
        await completeIdempotency(env.DB, scope, idempotencyKey, 409, result);
        return { status: 409, body: result };
      }
    }
    const now = Date.now();
    const orderId = randomHex(16);
    const paymentId = randomHex(16);
    const holdMinutes = input.paymentProvider === 'manual' ? shopSettings.bankDepositHours * 60 : shopSettings.holdStockMinutes;
    const expiresAt = now + holdMinutes * 60_000;
    const baseTotals = orderTotals(pricedItems, shopSettings.shippingFee, shopSettings.freeShippingThreshold);
    const shipping = needsShipping
      ? await readShippingAmount(env.DB,input.customer.postalCode,baseTotals.subtotal,baseTotals.shipping)
      : 0;
    const taxBases=pricedItems.reduce<Record<string,number>>((bases,item)=>{if(item.product.taxable)bases[item.product.tax_class]=(bases[item.product.tax_class]||0)+item.unitPrice*item.quantity;return bases;},{});
    const tax=await readTaxQuote(env.DB,taxBases,shipping,shopSettings.pricesIncludeTax);
    const totals = { ...baseTotals, shipping, tax:tax.taxAmount, total: baseTotals.subtotal + shipping + tax.exclusiveTax - baseTotals.discount };
    if (totals.total < shopSettings.minimumOrderAmount) {
      const result = { error: 'minimum_order_amount', message: `최소 주문금액은 ${shopSettings.minimumOrderAmount}원입니다.` };
      await completeIdempotency(env.DB, scope, idempotencyKey, 409, result);
      return { status: 409, body: result };
    }
    const ownerKey = await hashOpaqueToken('checkout-owner:' + scope, env.DATA_ENCRYPTION_KEY);
    const fingerprint = await hashOpaqueToken(JSON.stringify({
      input: { ...input, items: [...input.items].sort((a, b) =>
        (a.productId + ':' + (a.variantId ?? '')).localeCompare(b.productId + ':' + (b.variantId ?? ''))) },
      items: pricedItems.map((item) => [item.product.id, item.variant?.id ?? '', item.quantity, item.unitPrice])
        .sort((a, b) => (String(a[0]) + ':' + String(a[1])).localeCompare(String(b[0]) + ':' + String(b[1]))),
      amount: totals.total,
      currency: shopSettings.currency,
      environment: providerConfig.environment,
    }), env.DATA_ENCRYPTION_KEY);
    await expireSameCheckout(env.DB, ownerKey, fingerprint, now);
    const reusable = await findReusableCheckout(
      env, userId, guestActorKey, input, pricedItems, totals.total, shopSettings.currency,
      providerConfig.environment, ownerKey, fingerprint, now,
    );
    if (reusable) {
      const body = reusableCheckoutBody(reusable);
      await completeIdempotency(env.DB, scope, idempotencyKey, 201, body);
      return { status: 201, body };
    }

    const freshProducts = await env.DB.prepare(
      'SELECT id,stock_quantity,reserved_quantity FROM product_catalog WHERE id IN (' + placeholders + ')',
    ).bind(...productIds).all<{ id: string; stock_quantity: number; reserved_quantity: number }>();
    const freshVariants = await env.DB.prepare(
      "SELECT id,stock_quantity,reserved_quantity FROM product_variants WHERE product_id IN (" + placeholders + ") AND status<>'archived'",
    ).bind(...productIds).all<{ id: string; stock_quantity: number; reserved_quantity: number }>();
    const stockByProduct = new Map(freshProducts.results.map((item) => [item.id, item]));
    const stockByVariant = new Map(freshVariants.results.map((item) => [item.id, item]));
    if (pricedItems.some((item) => {
      const product = stockByProduct.get(item.product.id);
      const variant = item.variant ? stockByVariant.get(item.variant.id) : null;
      return !product || (!['vod','digital'].includes(item.product.catalog_type) && item.quantity > product.stock_quantity - product.reserved_quantity)
        || (item.variant && (!variant || item.quantity > variant.stock_quantity - variant.reserved_quantity));
    })) {
      const concurrentCheckout = await findReusableCheckout(
        env, userId, guestActorKey, input, pricedItems, totals.total, shopSettings.currency,
        providerConfig.environment, ownerKey, fingerprint, Date.now(),
      );
      if (concurrentCheckout) {
        const body = reusableCheckoutBody(concurrentCheckout);
        await completeIdempotency(env.DB, scope, idempotencyKey, 201, body);
        return { status: 201, body };
      }
      const result = { error: 'insufficient_stock', message: '재고가 부족한 상품이 있습니다.' };
      await completeIdempotency(env.DB, scope, idempotencyKey, 409, result);
      return { status: 409, body: result };
    }
    const number = orderNumber(now, shopSettings.orderPrefix);
    const intent = await paymentProvider(input.paymentProvider, env, providerConfig.environment).createIntent({
      orderId,
      orderNumber: number,
      amount: totals.total,
      currency: shopSettings.currency,
    });
    const snapshot = await encryptJson(
      { ...input.customer, phone: input.customer.phone.replace(/\D/g, "") },
      env.DATA_ENCRYPTION_KEY,
    );
    const evidenceCipher=input.evidence?await encryptJson({identifier:input.evidence.identifier,email:input.evidence.email},env.DATA_ENCRYPTION_KEY):null;
    const statements = [
      env.DB.prepare(
        `INSERT INTO orders(id,order_number,user_id,status,workflow_status,subtotal_amount,shipping_amount,discount_amount,tax_amount,total_amount,currency,
         customer_snapshot_cipher,checkout_owner_key,checkout_fingerprint,reservation_expires_at,created_at,updated_at)
         VALUES(?,?,?,'pending','pending_payment',?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).bind(orderId, number, userId, totals.subtotal, totals.shipping, totals.discount, totals.tax, totals.total, shopSettings.currency, snapshot, ownerKey, fingerprint, expiresAt, now, now),
      ...(input.evidence&&evidenceCipher?[env.DB.prepare(`INSERT INTO order_evidence_requests(id,order_id,request_type,status,request_cipher,created_at,updated_at) VALUES(?,?,?,'requested',?,?,?)`).bind(randomHex(16),orderId,input.evidence.type,evidenceCipher,now,now)]:[]),
      ...pricedItems.map((item) => env.DB.prepare(
        `INSERT INTO order_items(id,order_id,product_id,variant_id,product_sku,product_name,variant_name,unit_price,quantity,product_type,requires_shipping,course_snapshot_recorded)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,1)`,
      ).bind(item.orderItemId, orderId, item.product.id, item.variant?.id ?? null, item.variant?.sku ?? item.product.sku, item.product.name,
        item.variant ? Object.values(JSON.parse(item.variant.option_values_json) as Record<string,string>).join(' / ') : null, item.unitPrice, item.quantity,item.product.product_type,item.product.requires_shipping)),
      ...pricedItems.map((item) => env.DB.prepare(
        `INSERT INTO order_item_course_snapshots(order_item_id,course_id,duration_days,provenance)
         SELECT ?,cp.course_id,COALESCE(v.duration_days,c.duration_days),'checkout' FROM course_products cp
         JOIN courses c ON c.id=cp.course_id JOIN product_vod_details v ON v.product_id=cp.product_id WHERE cp.product_id=?`,
      ).bind(item.orderItemId, item.product.id)),
      ...pricedItems.map(item=>env.DB.prepare(`INSERT INTO order_item_digital_snapshots(order_item_id,file_id,duration_days) SELECT ?,d.file_id,d.duration_days FROM product_digital_details d JOIN products p ON p.id=d.product_id WHERE d.product_id=? AND p.catalog_type='digital' AND d.file_id IS NOT NULL`).bind(item.orderItemId,item.product.id)),
      ...pricedItems.flatMap((item) => accessMappings.filter((mapping) => mapping.product_id === item.product.id).map((mapping) => env.DB.prepare(
        `INSERT INTO order_item_board_access(order_item_id,board_slug,duration_days) VALUES(?,?,?)`,
      ).bind(item.orderItemId, mapping.board_slug, mapping.duration_days))),
      env.DB.prepare(
        `INSERT INTO payments(id,order_id,provider,provider_payment_id,status,amount,currency,environment,created_at,updated_at)
         VALUES(?,?,?,?, 'requested',?,?,?,?,?)`,
      ).bind(paymentId, orderId, intent.provider, intent.providerPaymentId, totals.total, shopSettings.currency, providerConfig.environment, now, now),
      ...pricedItems.filter(item=>!['vod','digital'].includes(item.product.catalog_type)).map((item) => env.DB.prepare(
        `INSERT INTO inventory_reservations(id,order_id,product_id,variant_id,quantity,status,expires_at,created_at,updated_at)
         VALUES(?,?,?,?,?,'active',?,?,?)`,
      ).bind(randomHex(16), orderId, item.product.id, item.variant?.id ?? null, item.quantity, expiresAt, now, now)),
      env.DB.prepare(
        `INSERT INTO order_status_history(id,order_id,previous_status,next_status,actor_type,actor_id,created_at)
         VALUES(?,?,NULL,'pending_payment','user',?,?)`,
      ).bind(randomHex(16), orderId, userId, now),

    ];
    try {
      await env.DB.batch(statements);
    } catch (error) {
      if (isPendingCheckoutConflict(error) || isStockError(error)) {
        const duplicate = await findReusableCheckout(
          env, userId, guestActorKey, input, pricedItems, totals.total, shopSettings.currency,
          providerConfig.environment, ownerKey, fingerprint, Date.now(),
        );
        if (duplicate) {
          const body = reusableCheckoutBody(duplicate);
          await completeIdempotency(env.DB, scope, idempotencyKey, 201, body);
          return { status: 201, body };
        }
      }
      throw error;
    }
    const body = {
      ok: true,
      orderId,
      provider: intent.provider,
      providerPaymentId: intent.providerPaymentId,
      checkoutUrl: intent.checkoutUrl,
      amount: totals.total,
      currency: shopSettings.currency,
      expiresAt,
    };
    await completeIdempotency(env.DB, scope, idempotencyKey, 201, body);
    return { status: 201, body };
  } catch (error) {
    await releaseIdempotency(env.DB, scope, idempotencyKey);
    if (isStockError(error)) return { status: 409, body: { error: 'insufficient_stock', message: '재고가 부족합니다.' } };
    throw error;
  }
}

export async function expireReservations(db: D1Database, now = Date.now()) {
  await ensureShopDatabaseInvariants(db);
  const { results } = await db.prepare(
    `SELECT DISTINCT r.order_id FROM inventory_reservations r
     JOIN orders o ON o.id=r.order_id
     WHERE r.status='active' AND r.expires_at<=? AND o.workflow_status='pending_payment'
     ORDER BY r.expires_at LIMIT 100`,
  ).bind(now).all<{ order_id: string }>();
  for (const row of results) {
    await db.batch([
      db.prepare(`UPDATE inventory_reservations SET status='expired',updated_at=? WHERE order_id=? AND status='active'`).bind(now, row.order_id),
      db.prepare(`UPDATE orders SET status='cancelled',workflow_status='cancelled',cancelled_at=?,updated_at=? WHERE id=? AND workflow_status='pending_payment'`).bind(now, now, row.order_id),
      db.prepare(`UPDATE payments SET status='cancelled',updated_at=? WHERE order_id=? AND status='requested'`).bind(now, row.order_id),
      db.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,created_at) VALUES(?,?,'pending_payment','cancelled','reservation_expired','system',?)`).bind(randomHex(16), row.order_id, now),
    ]);
  }
  return results.length;
}

export async function autoCompleteShippedOrders(db: D1Database, now = Date.now()) {
  const settings = await readShopSettings(db);
  const cutoff = now - settings.autoCompleteDays * 24 * 60 * 60_000;
  const { results } = await db.prepare(
    `SELECT o.id FROM orders o JOIN shipments s ON s.order_id=o.id
     WHERE o.workflow_status='shipped' AND s.status='shipped' AND s.shipped_at<=?
     ORDER BY s.shipped_at LIMIT 100`,
  ).bind(cutoff).all<{ id: string }>();
  for (const order of results) {
    await db.batch([
      db.prepare(`UPDATE orders SET status='completed',workflow_status='completed',completed_at=?,updated_at=? WHERE id=? AND workflow_status='shipped'`).bind(now, now, order.id),
      db.prepare(`UPDATE shipments SET status='delivered',delivered_at=?,updated_at=? WHERE order_id=? AND status='shipped'`).bind(now, now, order.id),
      db.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,created_at) VALUES(?,?,'shipped','completed','auto_complete','system',?)`).bind(randomHex(16), order.id, now),
    ]);
  }
  return results.length;
}

async function paymentOrder(db: D1Database, provider: string, providerPaymentId: string) {
  return db.prepare(
    `SELECT o.id order_id,o.order_number,o.workflow_status,o.total_amount,
      p.id payment_id,p.provider,p.provider_payment_id,p.status payment_status,
      p.refunded_amount,p.refund_pending_amount
     FROM payments p JOIN orders o ON o.id=p.order_id
     WHERE p.provider=? AND p.provider_payment_id=?`,
  ).bind(provider, providerPaymentId).first<OrderPayment>();
}

async function recordRejectedEvent(db: D1Database, event: PaymentWebhook, payloadHash: string, reason: string) {
  try {
    await db.prepare(
      `INSERT INTO payment_events(id,provider,provider_event_id,provider_payment_id,event_type,amount,payload_hash,status,rejection_reason,created_at,processed_at)
       VALUES(?,?,?,?,?,?,?,'rejected',?,?,?)`,
    ).bind(randomHex(16), event.provider, event.eventId, event.paymentId, event.type, event.amount, payloadHash, reason, Date.now(), Date.now()).run();
  } catch (error) {
    if (!(error instanceof Error && /unique/i.test(error.message))) throw error;
  }
  return { status: 422, body: { error: reason } };
}

export type PaymentWebhook = {
  provider: string;
  eventId: string;
  paymentId: string;
  type: 'payment.paid' | 'payment.failed' | 'refund.completed' | 'refund.failed';
  amount: number;
  refundId?: string;
  providerRefundId?: string;
};

export async function verifyWebhookSignature(rawBody: string, signature: string, secret: string) {
  if (!secret || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = await hashOpaqueToken(rawBody, secret);
  let difference = expected.length ^ signature.length;
  for (let index = 0; index < expected.length && index < signature.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ signature.charCodeAt(index);
  }
  return difference === 0;
}

export function verifyWebhookTimestamp(value: string, now = Date.now(), toleranceMs = 5 * 60_000) {
  if (!/^\d{10,13}$/.test(value)) return false;
  const parsed = Number(value);
  const timestamp = value.length === 10 ? parsed * 1000 : parsed;
  return Number.isSafeInteger(timestamp) && Math.abs(now - timestamp) <= toleranceMs;
}

export async function processPaymentWebhook(env: Bindings, event: PaymentWebhook, rawBody: string) {
  await ensureShopDatabaseInvariants(env.DB);
  const eventTypes = new Set(['payment.paid', 'payment.failed', 'refund.completed', 'refund.failed']);
  if (!event || !event.provider || !event.eventId || !event.paymentId || !eventTypes.has(event.type)
    || !Number.isInteger(event.amount) || event.amount < 0) {
    return { status: 400, body: { error: 'invalid_event' } };
  }
  const payloadHash = await requestHash(JSON.parse(rawBody) as unknown);
  const existing = await env.DB.prepare(
    'SELECT status,rejection_reason FROM payment_events WHERE provider=? AND provider_event_id=?',
  ).bind(event.provider, event.eventId).first<{ status: string; rejection_reason: string | null }>();
  if (existing) return { status: 200, body: { ok: true, duplicate: true, eventStatus: existing.status } };

  await env.DB.prepare(`INSERT INTO shop_payment_provider_configs(provider,display_name,environment,status,enabled,capabilities_json,last_webhook_at,created_at,updated_at) VALUES(?,?,'test','configured',0,'[]',?,?,?) ON CONFLICT(provider) DO UPDATE SET last_webhook_at=excluded.last_webhook_at,updated_at=excluded.updated_at`).bind(event.provider,event.provider,Date.now(),Date.now(),Date.now()).run();

  const order = await paymentOrder(env.DB, event.provider, event.paymentId);
  if (!order) return recordRejectedEvent(env.DB, event, payloadHash, 'payment_not_found');
  const now = Date.now();

  if (event.type === 'payment.paid') {
    if (event.amount !== order.total_amount) return recordRejectedEvent(env.DB, event, payloadHash, 'amount_mismatch');
    if (order.workflow_status !== 'pending_payment' || order.payment_status !== 'requested') {
      return recordRejectedEvent(env.DB, event, payloadHash, 'invalid_payment_state');
    }
    try {
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO payment_events(id,provider,provider_event_id,provider_payment_id,event_type,amount,payload_hash,status,created_at,processed_at) VALUES(?,?,?,?,?,?,?,'processed',?,?)`).bind(randomHex(16), event.provider, event.eventId, event.paymentId, event.type, event.amount, payloadHash, now, now),
        env.DB.prepare(`UPDATE payments SET status='paid',paid_at=?,updated_at=? WHERE id=? AND status='requested'`).bind(now, now, order.payment_id),
        env.DB.prepare(`UPDATE inventory_reservations SET status='consumed',updated_at=? WHERE order_id=? AND status='active'`).bind(now, order.order_id),
        env.DB.prepare(`UPDATE orders SET status='paid',workflow_status='paid',updated_at=? WHERE id=? AND workflow_status='pending_payment'`).bind(now, order.order_id),
        env.DB.prepare(`INSERT INTO inventory_movements(id,product_id,variant_id,quantity_delta,reason,reference_type,reference_id,created_at) SELECT lower(hex(randomblob(16))),product_id,variant_id,-quantity,'order_paid','order',order_id,? FROM inventory_reservations WHERE order_id=?`).bind(now, order.order_id),
        env.DB.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,actor_type,actor_id,created_at) VALUES(?,?,'pending_payment','paid','payment',?,?)`).bind(randomHex(16), order.order_id, event.provider, now),
        outboxStatement(env.DB, { eventType: 'order.paid', aggregateType: 'order', aggregateId: order.order_id, payload: { orderId: order.order_id, orderNumber: order.order_number } }),
      ]);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      if (error instanceof Error && /unique/i.test(error.message)) return { status: 200, body: { ok: true, duplicate: true } };
      throw error;
    }
  }

  if (event.type === 'payment.failed') {
    if (order.workflow_status !== 'pending_payment') return recordRejectedEvent(env.DB, event, payloadHash, 'invalid_payment_state');
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO payment_events(id,provider,provider_event_id,provider_payment_id,event_type,amount,payload_hash,status,created_at,processed_at) VALUES(?,?,?,?,?,?,?,'processed',?,?)`).bind(randomHex(16), event.provider, event.eventId, event.paymentId, event.type, event.amount, payloadHash, now, now),
      env.DB.prepare(`UPDATE payments SET status='failed',failure_reason='provider_failed',updated_at=? WHERE id=? AND status='requested'`).bind(now, order.payment_id),
      env.DB.prepare(`UPDATE inventory_reservations SET status='released',updated_at=? WHERE order_id=? AND status='active'`).bind(now, order.order_id),
      env.DB.prepare(`UPDATE orders SET status='cancelled',workflow_status='failed',cancelled_at=?,updated_at=? WHERE id=?`).bind(now, now, order.order_id),
      env.DB.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,actor_id,created_at) VALUES(?,?,'pending_payment','failed','payment_failed','payment',?,?)`).bind(randomHex(16), order.order_id, event.provider, now),
    ]);
    return { status: 200, body: { ok: true } };
  }

  if (!event.refundId) return recordRejectedEvent(env.DB, event, payloadHash, 'refund_not_found');
  const refund = await env.DB.prepare(
    `SELECT id,amount,status FROM refunds WHERE id=? AND payment_id=?`,
  ).bind(event.refundId, order.payment_id).first<{ id: string; amount: number; status: string }>();
  if (!refund || refund.status !== 'requested') return recordRejectedEvent(env.DB, event, payloadHash, 'invalid_refund_state');
  if (refund.amount !== event.amount) return recordRejectedEvent(env.DB, event, payloadHash, 'amount_mismatch');
  const refundStatus = event.type === 'refund.completed' ? 'completed' : 'failed';
  const refundedTotal = order.refunded_amount + (refundStatus === 'completed' ? refund.amount : 0);
  const nextStatus = orderStatusAfterRefund(order.workflow_status, order.total_amount, refundedTotal);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO payment_events(id,provider,provider_event_id,provider_payment_id,event_type,amount,payload_hash,status,created_at,processed_at) VALUES(?,?,?,?,?,?,?,'processed',?,?)`).bind(randomHex(16), event.provider, event.eventId, event.paymentId, event.type, event.amount, payloadHash, now, now),
    env.DB.prepare(`UPDATE refunds SET status=?,provider_refund_id=?,updated_at=?,completed_at=? WHERE id=? AND status='requested'`).bind(refundStatus, event.providerRefundId ?? null, now, refundStatus === 'completed' ? now : null, refund.id),
    ...(refundStatus === 'completed' ? [
      env.DB.prepare(`UPDATE orders SET status=?,workflow_status=?,updated_at=? WHERE id=?`).bind(legacyOrderStatus(nextStatus), nextStatus, now, order.order_id),
      env.DB.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,actor_id,created_at) VALUES(?,?,?,?,?,'payment',?,?)`).bind(randomHex(16), order.order_id, order.workflow_status, nextStatus, 'refund_completed', event.provider, now),
      outboxStatement(env.DB, { eventType: 'order.refunded', aggregateType: 'order', aggregateId: order.order_id, payload: { orderId: order.order_id, refundId: refund.id, amount: refund.amount, full: nextStatus === 'refunded' } }),
    ] : []),
  ]);
  return { status: 200, body: { ok: true } };
}

export async function confirmTossPayment(
  env: Bindings,
  input: { paymentKey: string; orderNumber: string; amount: number },
) {
  if (!/^.{6,200}$/.test(input.paymentKey) || !/^[A-Za-z0-9_-]{6,64}$/.test(input.orderNumber)
    || !Number.isSafeInteger(input.amount) || input.amount < 1) {
    return { status: 400, body: { error: 'invalid_payment_result' } };
  }
  const row = await env.DB.prepare(
    `SELECT o.id order_id,o.total_amount,o.workflow_status,p.id payment_id,p.status payment_status,p.provider_payment_id,
      p.environment FROM orders o JOIN payments p ON p.order_id=o.id
     WHERE o.order_number=? AND p.provider='toss_payments_v2' ORDER BY p.created_at DESC LIMIT 1`,
  ).bind(input.orderNumber).first<{
    order_id: string; total_amount: number; workflow_status: OrderStatus; payment_id: string;
    payment_status: string; provider_payment_id: string; environment: 'test' | 'live';
  }>();
  if (!row) return { status: 404, body: { error: 'payment_not_found' } };
  if (row.payment_status === 'paid' && row.provider_payment_id === input.paymentKey) {
    return { status: 200, body: { ok: true, duplicate: true, orderId: row.order_id } };
  }
  if (row.total_amount !== input.amount) return { status: 409, body: { error: 'amount_mismatch' } };
  if (row.workflow_status !== 'pending_payment' || row.payment_status !== 'requested') {
    return { status: 409, body: { error: 'invalid_payment_state' } };
  }
  try {
    const payment = await confirmTossPaymentApi(env, row.environment, {
      paymentKey: input.paymentKey,
      orderId: input.orderNumber,
      amount: input.amount,
    });
    if (payment.paymentKey !== input.paymentKey || payment.orderId !== input.orderNumber
      || payment.totalAmount !== input.amount || payment.status !== 'DONE') {
      return { status: 422, body: { error: 'provider_result_mismatch' } };
    }
    const now = Date.now();
    await env.DB.prepare(
      `UPDATE payments SET provider_payment_id=?,payment_method=?,receipt_url=?,updated_at=?
       WHERE id=? AND status='requested'`,
    ).bind(payment.paymentKey, payment.method ?? null, payment.receipt?.url ?? null, now, row.payment_id).run();
    const event: PaymentWebhook = {
      provider: 'toss_payments_v2', eventId: `confirm:${payment.paymentKey}`,
      paymentId: payment.paymentKey, type: 'payment.paid', amount: payment.totalAmount,
    };
    const processed = await processPaymentWebhook(env, event, JSON.stringify(payment));
    await env.DB.prepare(
      `UPDATE shop_payment_provider_configs SET status='verified',last_tested_at=?,last_test_status='success',last_error_code=NULL,updated_at=? WHERE provider='toss_payments_v2'`,
    ).bind(now, now).run();
    return processed.status === 200
      ? { status: 200, body: { ok: true, orderId: row.order_id } }
      : processed;
  } catch (error) {
    const code = error instanceof PaymentProviderError ? error.code : 'provider_unavailable';
    const now = Date.now();
    await env.DB.prepare(
      `UPDATE shop_payment_provider_configs SET last_tested_at=?,last_test_status='failed',last_error_code=?,updated_at=? WHERE provider='toss_payments_v2'`,
    ).bind(now, code, now).run();
    return { status: error instanceof PaymentProviderError ? Math.max(400, Math.min(503, error.status)) : 503, body: { error: code } };
  }
}

export async function confirmNicePayPayment(env: Bindings, input: {
  authResultCode: string; authToken: string; clientId: string; orderNumber: string; amount: string;
  transactionId: string; signature: string;
}) {
  const amount = Number(input.amount);
  if (input.authResultCode !== '0000' || !/^[A-Za-z0-9_-]{1,40}$/.test(input.authToken)
    || !/^[A-Za-z0-9_-]{1,30}$/.test(input.transactionId) || !/^.{1,64}$/.test(input.orderNumber)
    || !Number.isSafeInteger(amount) || amount < 1 || !/^[a-f0-9]{64}$/i.test(input.signature)) {
    return { status: 400, body: { error: 'invalid_payment_result' } };
  }
  const row = await env.DB.prepare(
    `SELECT o.id order_id,o.total_amount,o.workflow_status,p.id payment_id,p.status payment_status,
      p.provider_payment_id,p.environment,pc.credentials_cipher
     FROM orders o JOIN payments p ON p.order_id=o.id
     LEFT JOIN shop_payment_provider_configs pc ON pc.provider=p.provider
     WHERE o.order_number=? AND p.provider='nicepay' ORDER BY p.created_at DESC LIMIT 1`,
  ).bind(input.orderNumber).first<{
    order_id: string; total_amount: number; workflow_status: OrderStatus; payment_id: string;
    payment_status: string; provider_payment_id: string; environment: 'test' | 'live'; credentials_cipher: string | null;
  }>();
  if (!row) return { status: 404, body: { error: 'payment_not_found' } };
  if (row.payment_status === 'paid' && row.provider_payment_id === input.transactionId) {
    return { status: 200, body: { ok: true, duplicate: true, orderId: row.order_id } };
  }
  if (!validNicePayClientId(row.environment, input.clientId) || amount !== row.total_amount) {
    return { status: 409, body: { error: 'payment_result_mismatch' } };
  }
  if (row.workflow_status !== 'pending_payment' || row.payment_status !== 'requested') {
    return { status: 409, body: { error: 'invalid_payment_state' } };
  }
  let credentials: Awaited<ReturnType<typeof decryptNicePayCredentials>>['test'] | undefined;
  let approvedTransactionId = '';
  try {
    const storedCredentials = await decryptNicePayCredentials(row.credentials_cipher, env.DATA_ENCRYPTION_KEY);
    credentials = storedCredentials[row.environment];
    if (!credentials?.clientId || !credentials.secretKey) throw new PaymentProviderError('secret_not_configured', 503, '나이스페이 결제 키가 설정되지 않았습니다.');
    if (credentials.clientId !== input.clientId) return { status: 409, body: { error: 'payment_result_mismatch' } };
    if (!await verifyNicePayAuthResult(credentials.secretKey, {
      authToken: input.authToken, clientId: input.clientId, amount: input.amount, signature: input.signature,
    })) return { status: 422, body: { error: 'invalid_provider_signature' } };
    const payment = await confirmNicePayPaymentApi(row.environment, credentials, input.transactionId, amount);
    approvedTransactionId = payment.resultCode === '0000' && payment.tid === input.transactionId ? payment.tid : '';
    const resultValid = payment.resultCode === '0000' && payment.tid === input.transactionId
      && payment.orderId === input.orderNumber && Number(payment.amount) === row.total_amount
      && payment.status === 'paid' && payment.payMethod === 'card';
    const signatureValid = resultValid && Boolean(payment.ediDate && payment.signature)
      && await verifyNicePayResponseSignature(credentials.secretKey, {
        transactionId: payment.tid!, amount: String(payment.amount), ediDate: payment.ediDate!, signature: payment.signature!,
      });
    if (!resultValid || !signatureValid) {
      if (approvedTransactionId) await paymentProvider('nicepay', undefined, row.environment, { nicePayCredentials: credentials }).requestRefund({
        paymentId: approvedTransactionId, refundId: `comp_${randomHex(16)}`, amount: row.total_amount,
        reason: '주문 결제 검증 실패', isFullRefund: true,
      });
      return { status: 422, body: { error: 'provider_result_mismatch' } };
    }
    const now = Date.now();
    await env.DB.prepare(
      `UPDATE payments SET provider_payment_id=?,payment_method='card',updated_at=? WHERE id=? AND status='requested'`,
    ).bind(input.transactionId, now, row.payment_id).run();
    const processed = await processPaymentWebhook(env, {
      provider: 'nicepay', eventId: `confirm:${input.transactionId}`,
      paymentId: input.transactionId, type: 'payment.paid', amount: row.total_amount,
    }, JSON.stringify(payment));
    if (processed.status !== 200) {
      await paymentProvider('nicepay', undefined, row.environment, { nicePayCredentials: credentials }).requestRefund({
        paymentId: input.transactionId, refundId: `comp_${randomHex(16)}`, amount: row.total_amount,
        reason: '주문 결제 반영 실패', isFullRefund: true,
      });
      return processed;
    }
    await env.DB.prepare(
      `UPDATE shop_payment_provider_configs SET status='verified',last_tested_at=?,last_test_status='success',last_error_code=NULL,updated_at=? WHERE provider='nicepay'`,
    ).bind(now, now).run();
    return { status: 200, body: { ok: true, orderId: row.order_id } };
  } catch (error) {
    if (approvedTransactionId && credentials) await paymentProvider('nicepay', undefined, row.environment, { nicePayCredentials: credentials }).requestRefund({
      paymentId: approvedTransactionId, refundId: `comp_${randomHex(16)}`, amount: row.total_amount,
      reason: '주문 결제 처리 오류', isFullRefund: true,
    });
    const code = error instanceof PaymentProviderError ? error.code : 'provider_unavailable';
    const now = Date.now();
    await env.DB.prepare(
      `UPDATE shop_payment_provider_configs SET last_tested_at=?,last_test_status='failed',last_error_code=?,updated_at=? WHERE provider='nicepay'`,
    ).bind(now, code, now).run();
    return { status: error instanceof PaymentProviderError ? Math.max(400, Math.min(503, error.status)) : 503, body: { error: code } };
  }
}

export const bookingExpiredMessage = '입금 기한이 지난 예약입니다. 자리가 다른 예약으로 넘어갔을 수 있으니 예약을 새로 받아 주세요.';

export async function confirmManualPayment(env: Bindings, orderId: string, actorId: string) {
  const row = await env.DB.prepare(
    `SELECT o.id,o.total_amount,p.id payment_id,p.provider_payment_id,p.status
     FROM orders o JOIN payments p ON p.order_id=o.id
     WHERE o.id=? AND p.provider='manual' ORDER BY p.created_at DESC LIMIT 1`,
  ).bind(orderId).first<{ id:string; total_amount:number; payment_id:string; provider_payment_id:string; status:string }>();
  if (!row) return { status: 404, body: { error: 'payment_not_found' } };
  if (row.status === 'paid') return { status: 200, body: { ok: true, duplicate: true } };
  if (row.status !== 'requested') return { status: 409, body: { error: 'invalid_payment_state' } };
  const expiredBooking = await env.DB.prepare(`SELECT 1 FROM orders o WHERE o.id=? AND o.reservation_expires_at<=? AND EXISTS(SELECT 1 FROM order_item_bookings b WHERE b.order_id=o.id)`)
    .bind(orderId, Date.now()).first();
  if (expiredBooking) return { status: 409, body: { error: 'booking_expired', message: bookingExpiredMessage } };
  await env.DB.prepare(`UPDATE payments SET payment_method='bank_transfer',updated_at=? WHERE id=?`).bind(Date.now(),row.payment_id).run();
  const event:PaymentWebhook={provider:'manual',eventId:`manual-confirm:${row.payment_id}`,paymentId:row.provider_payment_id,type:'payment.paid',amount:row.total_amount};
  const result=await processPaymentWebhook(env,event,JSON.stringify({...event,actorId}));
  return result.status===200?{status:200,body:{ok:true}}:result;
}

export async function processTossWebhook(env: Bindings, transmissionId: string, rawBody: string) {
  if (!/^[A-Za-z0-9_-]{6,200}$/.test(transmissionId)) return { status: 400, body: { error: 'invalid_event_id' } };
  let payload: { eventType?: string; data?: { paymentKey?: string } };
  try { payload = JSON.parse(rawBody) as typeof payload; } catch { return { status: 400, body: { error: 'invalid_json' } }; }
  const paymentKey = String(payload.data?.paymentKey || '');
  if (!paymentKey || !['PAYMENT_STATUS_CHANGED', 'CANCEL_STATUS_CHANGED', 'DEPOSIT_CALLBACK'].includes(String(payload.eventType || ''))) {
    return { status: 400, body: { error: 'unsupported_event' } };
  }
  const local = await env.DB.prepare(
    `SELECT environment FROM payments WHERE provider='toss_payments_v2' AND provider_payment_id=?`,
  ).bind(paymentKey).first<{ environment: 'test' | 'live' }>();
  if (!local) return { status: 404, body: { error: 'payment_not_found' } };
  try {
    const payment = await getTossPaymentApi(env, local.environment, paymentKey);
    if (payment.status === 'DONE') {
      return processPaymentWebhook(env, {
        provider: 'toss_payments_v2', eventId: transmissionId, paymentId: payment.paymentKey,
        type: 'payment.paid', amount: payment.totalAmount,
      }, JSON.stringify(payment));
    }
    if (['ABORTED', 'EXPIRED'].includes(payment.status)) {
      return processPaymentWebhook(env, {
        provider: 'toss_payments_v2', eventId: transmissionId, paymentId: payment.paymentKey,
        type: 'payment.failed', amount: payment.totalAmount,
      }, JSON.stringify(payment));
    }
    return { status: 200, body: { ok: true, ignored: true } };
  } catch (error) {
    return { status: error instanceof PaymentProviderError ? 502 : 503, body: { error: 'provider_verification_failed' } };
  }
}

export async function transitionOrder(
  db: D1Database,
  orderId: string,
  next: OrderStatus,
  actorId: string,
  shipment?: { carrier: string; trackingNumber: string },
  options: { completeUnshipped?: boolean } = {},
) {
  await ensureShopDatabaseInvariants(db);
  const current = await db.prepare(`SELECT workflow_status,EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=orders.id AND i.requires_shipping=1) needs_shipping FROM orders WHERE id=?`)
    .bind(orderId).first<{ workflow_status: OrderStatus; needs_shipping: number }>();
  if (!current) return { status: 404, body: { error: 'not_found' } };
  if (!canTransitionOrder(current.workflow_status, next) || !['preparing', 'shipped', 'completed', 'cancelled'].includes(next)) {
    return { status: 409, body: { error: 'invalid_transition' } };
  }
  if (next === 'preparing' && !current.needs_shipping) return { status:409, body:{error:'invalid_transition'} };
  // Non-shipping completion must be requested explicitly.
  if (current.workflow_status === 'paid' && next === 'completed' && (!options.completeUnshipped || current.needs_shipping)) {
    return { status: 409, body: { error: 'invalid_transition', message: current.needs_shipping ? '배송 상품이 있는 주문은 배송 절차로 완료해 주세요.' : '이 주문은 주문 상세에서 완료 처리해 주세요.' } };
  }
  if (next === 'cancelled' && current.workflow_status !== 'pending_payment') {
    return { status: 409, body: { error: 'refund_required', message: '결제된 주문은 취소·환불 요청 절차로 처리해 주세요.' } };
  }
  if (next === 'shipped' && (!shipment?.carrier.trim() || !shipment.trackingNumber.trim())) {
    return { status: 400, body: { error: 'shipment_required' } };
  }
  const now = Date.now(), historyId = randomHex(16);
  const statements = [
    db.prepare(`UPDATE orders SET status=?,workflow_status=?,updated_at=?,cancelled_at=CASE WHEN ?='cancelled' THEN ? ELSE cancelled_at END,completed_at=CASE WHEN ?='completed' THEN ? ELSE completed_at END WHERE id=? AND workflow_status=? AND NOT EXISTS(SELECT 1 FROM payments WHERE order_id=orders.id AND refund_pending_amount>0)`).bind(legacyOrderStatus(next), next, now, next, now, next, now, orderId, current.workflow_status),
    db.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,actor_type,actor_id,created_at) SELECT ?,?,?,?, 'admin',?,? WHERE changes()>0`).bind(historyId, orderId, current.workflow_status, next, actorId, now),
  ];
  if (next === 'cancelled') {
    statements.push(db.prepare(`UPDATE inventory_reservations SET status='released',updated_at=? WHERE order_id=? AND status='active' AND EXISTS(SELECT 1 FROM order_status_history WHERE id=?)`).bind(now, orderId, historyId));
    statements.push(db.prepare(`UPDATE payments SET status='cancelled',updated_at=? WHERE order_id=? AND status='requested' AND EXISTS(SELECT 1 FROM order_status_history WHERE id=?)`).bind(now, orderId, historyId));
  }
  if (next === 'preparing') {
    statements.push(db.prepare(`INSERT INTO shipments(id,order_id,status,created_at,updated_at) SELECT ?,?,'preparing',?,? WHERE changes()>0 ON CONFLICT(order_id) DO UPDATE SET status='preparing',updated_at=excluded.updated_at`).bind(randomHex(16), orderId, now, now));
  }
  if (next === 'shipped' && shipment) {
    statements.push(db.prepare(`INSERT INTO shipments(id,order_id,carrier,tracking_number,status,shipped_at,created_at,updated_at) SELECT ?,?,?,?, 'shipped',?,?,? WHERE changes()>0 ON CONFLICT(order_id) DO UPDATE SET carrier=excluded.carrier,tracking_number=excluded.tracking_number,status='shipped',shipped_at=excluded.shipped_at,updated_at=excluded.updated_at`).bind(randomHex(16), orderId, shipment.carrier.trim(), shipment.trackingNumber.trim(), now, now, now));
  }
  if (next === 'completed') statements.push(db.prepare(`UPDATE shipments SET status='delivered',delivered_at=?,updated_at=? WHERE order_id=? AND changes()>0`).bind(now, now, orderId));
  const [changed] = await db.batch(statements);
  if (!changed.meta.changes) return {status:409,body:{error:'invalid_transition'}};
  return { status: 200, body: { ok: true } };
}

export async function requestRefund(env: Bindings, orderId: string, amount: number, reason: string, actorId: string) {
  const db = env.DB;
  await ensureShopDatabaseInvariants(db);
  const row = await db.prepare(
    `SELECT p.id payment_id,p.provider,p.provider_payment_id,p.amount,p.refunded_amount,p.refund_pending_amount,p.environment,p.status,o.workflow_status,pc.credentials_cipher
     FROM payments p JOIN orders o ON o.id=p.order_id LEFT JOIN shop_payment_provider_configs pc ON pc.provider=p.provider WHERE o.id=? ORDER BY p.created_at DESC LIMIT 1`,
  ).bind(orderId).first<{ payment_id: string; provider: string; provider_payment_id: string; amount: number; refunded_amount: number; refund_pending_amount: number; environment: 'test' | 'live'; status: string; workflow_status: OrderStatus; credentials_cipher: string | null }>();
  if (!row) return { status: 404, body: { error: 'not_found' } };
  if (row.status !== 'paid' || !validRefundAmount(row.amount, row.refunded_amount, row.refund_pending_amount, amount)) {
    return { status: 409, body: { error: 'invalid_refund_amount', message: '환불 가능 금액을 확인해 주세요.' } };
  }
  if (['shipped', 'completed'].includes(row.workflow_status) && reason.trim().length < 10) {
    return { status: 400, body: { error: 'return_policy_review_required', message: '배송 후 환불 사유와 반품 확인 내용을 10자 이상 입력해 주세요.' } };
  }
  if (reason.trim().length < 2 || reason.length > 500) return { status: 400, body: { error: 'invalid_reason' } };
  const id = randomHex(16);
  const now = Date.now();
  try {
    await db.batch([
      db.prepare(`INSERT INTO refunds(id,order_id,payment_id,amount,reason,status,requested_by,created_at,updated_at) VALUES(?,?,?,?,?,'requested',?,?,?)`).bind(id, orderId, row.payment_id, amount, reason.trim(), actorId, now, now),
      outboxStatement(db, { eventType: 'payment.refund_requested', aggregateType: 'refund', aggregateId: id, payload: { refundId: id, orderId, paymentId: row.payment_id, amount } }),
    ]);
    let nicePayCredentials: Awaited<ReturnType<typeof decryptNicePayCredentials>>['test'] | undefined;
    if (row.provider === 'nicepay') {
      try {
        const credentials = await decryptNicePayCredentials(row.credentials_cipher, env.DATA_ENCRYPTION_KEY);
        nicePayCredentials = credentials[row.environment];
      } catch {
        nicePayCredentials = undefined;
      }
    }
    const providerResult = await paymentProvider(row.provider, env, row.environment, { nicePayCredentials }).requestRefund({
      paymentId: row.provider_payment_id,
      refundId: id,
      amount,
      reason: reason.trim(),
      isFullRefund: amount === row.amount - row.refunded_amount - row.refund_pending_amount,
    });
    if (!providerResult.accepted) {
      await db.prepare(`UPDATE refunds SET status='failed',provider_error_code=?,updated_at=? WHERE id=? AND status='requested'`).bind(providerResult.errorCode ?? 'provider_rejected',Date.now(), id).run();
      return { status: 409, body: { error: 'refund_provider_rejected', code: providerResult.errorCode } };
    }
    if (providerResult.completed) {
      await processPaymentWebhook(env, {
        provider: row.provider,
        eventId: `refund:${id}`,
        paymentId: row.provider_payment_id,
        type: 'refund.completed',
        amount,
        refundId: id,
        providerRefundId: providerResult.providerRefundId,
      }, JSON.stringify({ refundId: id, paymentId: row.provider_payment_id, amount }));
    }
    return { status: 201, body: { ok: true, id } };
  } catch (error) {
    if (error instanceof Error && /refund_exceeds_paid_amount/i.test(error.message)) return { status: 409, body: { error: 'invalid_refund_amount' } };
    throw error;
  }
}
