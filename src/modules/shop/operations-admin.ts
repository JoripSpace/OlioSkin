import { readBatch } from '../../admin/read-batch.ts';
import { withAdminLocale, tAdmin } from '../../admin/locale.ts';
import { Hono } from 'hono';
import { auditFor } from '../../admin/audit.ts';
import { requireApiPermission, requireModulePage, requirePagePermission } from '../../admin/access.ts';
import { integerValue, optionalTextValue, readJson } from '../../lib/validation.ts';
import { decryptJson, encryptJson, isSameOrigin, randomHex } from '../../security.ts';
import type { AppEnv } from '../../types.ts';
import { hasPermission } from '../../admin/permissions.ts';
import { returnStatusTransitions, legacyOrderStatus, type OrderStatus } from './domain.ts';
import { confirmManualPayment, listCheckoutPaymentMethods, checkoutConfigQuery, checkoutMethodsFromRows, type CheckoutConfig } from './service.ts';
import { decryptNicePayCredentials, validNicePayClientId } from './payment.ts';
import { processCommerceAccessOutbox } from './entitlements.ts';
import { paymentsPage, returnsPage, shippingPage, shopDashboardPage, shopSettingsPage, taxesPage, variantsPage, type EvidenceRequestRow, type PaymentEventRow, type PaymentProviderConfigRow, type ReturnOrderItemRow, type ReturnOrderRow, type ReturnRequestRow, type ShippingMethodRow, type TaxRateRow, type VariantAdminRow, type VariantProductRow } from './operations.ts';
import { readShopSettings, shopSettingsQuery, shopSettingsFromRows, shopSettingKeys, shopSettingsToRows, type ShopSettings } from './settings.ts';

function checkbox(value: unknown) {
  return value === true || value === 'on' || value === '1';
}

function optionValues(value: unknown) {
  const pairs = String(value || '').split(',').map((part) => part.trim()).filter(Boolean);
  if (!pairs.length || pairs.length > 5) return null;
  const entries: Array<[string,string]> = [];
  for (const pair of pairs) {
    const separator = pair.indexOf('=');
    const key = pair.slice(0, separator).trim();
    const itemValue = pair.slice(separator + 1).trim();
    if (separator < 1 || key.length > 40 || !itemValue || itemValue.length > 80 || entries.some(([name]) => name === key)) return null;
    entries.push([key, itemValue]);
  }
  entries.sort(([left], [right]) => left.localeCompare(right, 'ko'));
  return Object.fromEntries(entries) as Record<string,string>;
}

function shopSettingsInput(data: Record<string, unknown>): ShopSettings | null {
  const storeName = optionalTextValue(data.storeName, 100);
  const businessName = optionalTextValue(data.businessName, 100);
  const representativeName = optionalTextValue(data.representativeName, 80);
  const businessRegistrationNumber = optionalTextValue(data.businessRegistrationNumber, 20);
  const ecommerceRegistrationNumber = optionalTextValue(data.ecommerceRegistrationNumber, 40);
  const businessAddress = optionalTextValue(data.businessAddress, 250);
  const supportPhone = optionalTextValue(data.supportPhone, 30);
  const supportEmail = optionalTextValue(data.supportEmail, 254);
  const privacyOfficer = optionalTextValue(data.privacyOfficer, 80);
  const termsUrl = optionalTextValue(data.termsUrl, 500);
  const privacyUrl = optionalTextValue(data.privacyUrl, 500);
  const refundPolicyUrl = optionalTextValue(data.refundPolicyUrl, 500);
  const bankName = optionalTextValue(data.bankName, 40);
  const bankAccount = optionalTextValue(data.bankAccount, 80);
  const bankHolder = optionalTextValue(data.bankHolder, 80);
  const textValues = [storeName, businessName, representativeName, businessRegistrationNumber,
    ecommerceRegistrationNumber, businessAddress, supportPhone, supportEmail, privacyOfficer,
    termsUrl, privacyUrl, refundPolicyUrl, bankName, bankAccount, bankHolder];
  const operatingStatus = String(data.operatingStatus || '');
  const orderPrefix = String(data.orderPrefix || '').trim().toUpperCase();
  const countryCode = String(data.countryCode || '');
  const timezone = String(data.timezone || '');
  const currency = String(data.currency || '');
  const minimumOrderAmount = integerValue(data.minimumOrderAmount, 0, 1_000_000_000);
  const holdStockMinutes = integerValue(data.holdStockMinutes, 5, 1_440);
  const shippingFee = integerValue(data.shippingFee, 0, 10_000_000);
  const freeShippingThreshold = integerValue(data.freeShippingThreshold, 0, 1_000_000_000);
  const autoCompleteDays = integerValue(data.autoCompleteDays, 1, 90);
  const bankDepositHours = integerValue(data.bankDepositHours, 1, 168);
  const validUrl = (value: string) => !value || value.startsWith('/') || /^https:\/\//.test(value);
  if (textValues.some((value) => value === null)
    || !['preparing', 'open', 'paused'].includes(operatingStatus)
    || !/^[A-Z0-9-]{1,12}$/.test(orderPrefix)
    || countryCode !== 'KR' || timezone !== 'Asia/Seoul' || currency !== 'KRW'
    || minimumOrderAmount === null || holdStockMinutes === null
    || shippingFee === null || freeShippingThreshold === null || autoCompleteDays === null || bankDepositHours === null) return null;
  if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) return null;
  if (!validUrl(termsUrl!) || !validUrl(privacyUrl!) || !validUrl(refundPolicyUrl!)) return null;
  return {
    storeName: storeName!, operatingStatus: operatingStatus as ShopSettings['operatingStatus'],
    countryCode, timezone, currency, pricesIncludeTax: checkbox(data.pricesIncludeTax),
    guestCheckout: checkbox(data.guestCheckout), minimumOrderAmount,
    showOutOfStock: checkbox(data.showOutOfStock), holdStockMinutes, orderPrefix,
    businessName: businessName!, representativeName: representativeName!,
    businessRegistrationNumber: businessRegistrationNumber!,
    ecommerceRegistrationNumber: ecommerceRegistrationNumber!, businessAddress: businessAddress!,
    supportPhone: supportPhone!, supportEmail: supportEmail!, privacyOfficer: privacyOfficer!,
    termsUrl: termsUrl!, privacyUrl: privacyUrl!, refundPolicyUrl: refundPolicyUrl!,
    shippingFee, freeShippingThreshold,
    autoCompleteDays, bankName:bankName!, bankAccount:bankAccount!, bankHolder:bankHolder!, bankDepositHours,
  };
}

export function registerShopOperationsPages(app: Hono<AppEnv>) {
  app.use('/admin/shop/*',async(c,next)=>{if(!['GET','HEAD','OPTIONS'].includes(c.req.method)&&!isSameOrigin(c))return c.text('요청 출처를 확인할 수 없습니다.',403);await next();});
  app.get('/admin/shop/dashboard', async (c) => {
    const denied = await requireModulePage(c, 'shop');
    if (denied) return denied;
    const seoulDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const dayStart = new Date(`${seoulDate}T00:00:00+09:00`).getTime();
    const [summary, store, configs] = await readBatch<[Record<string,number>, {setting_key:string;setting_value:string}, CheckoutConfig]>(c, [
      c.env.DB.prepare(`SELECT
        (SELECT COUNT(*) FROM orders WHERE created_at>=?) todayOrders,
        (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='paid' AND paid_at>=?) todaySales,
        (SELECT COUNT(*) FROM orders WHERE workflow_status='pending_payment') pendingPayments,
        (SELECT COUNT(*) FROM orders WHERE workflow_status IN ('paid','preparing')) preparing,
        (SELECT COUNT(*) FROM refunds WHERE status='requested') refundRequests,
        (SELECT COUNT(*) FROM return_requests WHERE status IN ('requested','approved','collecting','received')) serviceRequests,
        (SELECT COUNT(*) FROM products WHERE catalog_type='physical' AND stock_quantity-reserved_quantity<=MAX(0, low_stock_threshold)) lowStock,
        (SELECT COUNT(*) FROM payments WHERE status='failed') failedPayments,
        (SELECT COUNT(*) FROM payment_events WHERE status='rejected') rejectedWebhooks`).bind(dayStart, dayStart),
      shopSettingsQuery(c.env.DB),
      checkoutConfigQuery(c.env.DB),
    ]);
    const metrics = summary.results[0];
    const settings = shopSettingsFromRows(Object.fromEntries(store.results.map(r => [r.setting_key,r.setting_value])));
    const paymentMethods = await checkoutMethodsFromRows(c.env, settings, configs.results);
    return c.html(withAdminLocale(c.get('adminLocale'), () => shopDashboardPage({
      todayOrders: Number(metrics?.todayOrders || 0), todaySales: Number(metrics?.todaySales || 0),
      pendingPayments: Number(metrics?.pendingPayments || 0), preparing: Number(metrics?.preparing || 0),
      refundRequests: Number(metrics?.refundRequests || 0), serviceRequests: Number(metrics?.serviceRequests || 0), lowStock: Number(metrics?.lowStock || 0),
      failedPayments: Number(metrics?.failedPayments || 0), rejectedWebhooks: Number(metrics?.rejectedWebhooks || 0),
    }, settings, paymentMethods.length > 0)));
  });

  app.get('/admin/shop/payments', async (c) => {
    const denied = await requireModulePage(c, 'shop') || await requirePagePermission(c, 'payments.read');
    if (denied) return denied;
    type Provider = PaymentProviderConfigRow & { credentials_cipher?: string | null };
    const [store, configs, events] = await readBatch<[{setting_key:string;setting_value:string},Provider,PaymentEventRow]>(c, [
      shopSettingsQuery(c.env.DB),
      c.env.DB.prepare(`SELECT provider,environment,status,enabled,public_client_key,last_tested_at,last_test_status,last_error_code,last_webhook_at,credentials_cipher FROM shop_payment_provider_configs WHERE provider IN ('manual','webhook','toss_payments_v2','nicepay') ORDER BY sort_order,provider`),
      c.env.DB.prepare(`SELECT provider,provider_event_id,event_type,amount,status,rejection_reason,created_at FROM payment_events ORDER BY created_at DESC LIMIT 100`),
    ]);
    const settings = shopSettingsFromRows(Object.fromEntries(store.results.map(r => [r.setting_key,r.setting_value])));
    const state=c.req.query('status');
    const nicepayConfig = configs.results.find((row) => row.provider === 'nicepay');
    let nicepayCredentials: Awaited<ReturnType<typeof decryptNicePayCredentials>> = {};
    try {
      nicepayCredentials = await decryptNicePayCredentials(nicepayConfig?.credentials_cipher, c.env.DATA_ENCRYPTION_KEY);
    } catch { /* The form will show the keys as missing and allow re-entry. */ }
    return c.html(withAdminLocale(c.get('adminLocale'), () => paymentsPage(settings, {
      webhook: Boolean(c.env.PAYMENT_WEBHOOK_SECRET),
      tossTest: Boolean(c.env.TOSS_PAYMENTS_TEST_SECRET_KEY),
      tossLive: Boolean(c.env.TOSS_PAYMENTS_LIVE_SECRET_KEY),
      nicepayTest: Boolean(nicepayCredentials.test?.secretKey),
      nicepayLive: Boolean(nicepayCredentials.live?.secretKey),
      nicepayTestClientId: nicepayCredentials.test?.clientId,
      nicepayLiveClientId: nicepayCredentials.live?.clientId,
    }, configs.results, events.results,state==='saved'?'결제 연결 설정을 저장했습니다.':state==='secret'?'선택한 환경의 Secret Key를 입력해 주세요.':state==='key'?'선택한 환경의 NICEPAY Client ID 형식을 확인해 주세요.':'',c.req.url)));
  });

  app.post('/admin/shop/payments/webhook/config',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'payments.manage');
    if(denied)return denied;
    const body=await c.req.parseBody(),environment=String(body.environment||''),enabled=String(body.enabled||'')==='1';
    if(!['test','live'].includes(environment))return c.text('결제 환경을 확인해 주세요.',400);
    if(enabled&&!c.env.PAYMENT_WEBHOOK_SECRET)return c.redirect('/admin/shop/payments?status=secret',303);
    const now=Date.now(),status=enabled?'configured':'disconnected';
    await c.env.DB.batch([
      c.env.DB.prepare(`INSERT INTO shop_payment_provider_configs(provider,display_name,environment,status,enabled,capabilities_json,created_at,updated_at) VALUES('webhook','Webhook 개발 연결',?,?,?,?,?,?) ON CONFLICT(provider) DO UPDATE SET environment=excluded.environment,status=excluded.status,enabled=excluded.enabled,updated_at=excluded.updated_at`).bind(environment,status,enabled?1:0,JSON.stringify(['refunds','webhook']),now,now),
      auditFor(c,'payment.provider.configure','payment_provider','webhook',{environment,status,enabled}),
    ]);
    return c.redirect('/admin/shop/payments?status=saved',303);
  });

  app.post('/admin/shop/payments/toss/config',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'payments.manage');
    if(denied)return denied;
    const body=await c.req.parseBody(),environment=String(body.environment||'') as 'test'|'live',enabled=String(body.enabled||'')==='1',clientKey=String(body.clientKey||'').trim();
    if(!['test','live'].includes(environment))return c.text('결제 환경을 확인해 주세요.',400);
    const prefixOk=environment==='test'?/^test_(?:g?ck)_/.test(clientKey):/^live_(?:g?ck)_/.test(clientKey);
    if(!prefixOk)return c.redirect('/admin/shop/payments?status=key',303);
    const secretConfigured=environment==='test'?Boolean(c.env.TOSS_PAYMENTS_TEST_SECRET_KEY):Boolean(c.env.TOSS_PAYMENTS_LIVE_SECRET_KEY);
    if(enabled&&!secretConfigured)return c.redirect('/admin/shop/payments?status=secret',303);
    const now=Date.now(),status=enabled?'configured':'disconnected';
    await c.env.DB.batch([
      c.env.DB.prepare(`INSERT INTO shop_payment_provider_configs(provider,display_name,environment,status,enabled,sort_order,public_client_key,capabilities_json,created_at,updated_at) VALUES('toss_payments_v2','토스페이먼츠 V2',?,?,?,?,?, ?,?,?) ON CONFLICT(provider) DO UPDATE SET environment=excluded.environment,status=excluded.status,enabled=excluded.enabled,public_client_key=excluded.public_client_key,updated_at=excluded.updated_at`).bind(environment,status,enabled?1:0,10,clientKey,JSON.stringify(['payments','partial_refunds','webhook']),now,now),
      auditFor(c,'payment.provider.configure','payment_provider','toss_payments_v2',{environment,status,enabled}),
    ]);
    return c.redirect('/admin/shop/payments?status=saved',303);
  });

  app.post('/admin/shop/payments/nicepay/config',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'payments.manage');
    if(denied)return denied;
    const body=await c.req.parseBody(),environment=String(body.environment||'') as 'test'|'live',enabled=String(body.enabled||'')==='1';
    if(!['test','live'].includes(environment))return c.text('결제 환경을 확인해 주세요.',400);
    const current=await c.env.DB.prepare(`SELECT credentials_cipher FROM shop_payment_provider_configs WHERE provider='nicepay'`).first<{credentials_cipher:string|null}>();
    let previous: Awaited<ReturnType<typeof decryptNicePayCredentials>>;
    try { previous=await decryptNicePayCredentials(current?.credentials_cipher,c.env.DATA_ENCRYPTION_KEY); }
    catch { return c.text('저장된 나이스페이 키를 복호화하지 못했습니다. 설정을 덮어쓰지 않았습니다.',409); }
    const credentials: Awaited<ReturnType<typeof decryptNicePayCredentials>> = {};
    for (const target of ['test','live'] as const) {
      const clientIdField=body[`${target}ClientId`],secretKeyField=body[`${target}SecretKey`];
      const submittedClientId=typeof clientIdField==='string'?clientIdField.trim():'';
      const submittedSecretKey=typeof secretKeyField==='string'?secretKeyField:'';
      if (submittedClientId && !validNicePayClientId(target,submittedClientId)) return c.redirect('/admin/shop/payments?status=key',303);
      if (submittedSecretKey && (submittedSecretKey.length<8 || submittedSecretKey.length>512 || /[\r\n\0]/.test(submittedSecretKey))) return c.redirect('/admin/shop/payments?status=key',303);
      const pair={clientId:submittedClientId||previous[target]?.clientId||'',secretKey:submittedSecretKey||previous[target]?.secretKey||''};
      if(pair.clientId||pair.secretKey)credentials[target]=pair;
    }
    const selected=credentials[environment];
    if(enabled&&(!selected?.clientId||!validNicePayClientId(environment,selected.clientId)))return c.redirect('/admin/shop/payments?status=key',303);
    if(enabled&&!selected?.secretKey)return c.redirect('/admin/shop/payments?status=secret',303);
    const now=Date.now(),status=enabled?'configured':'disconnected';
    const credentialsCipher=Object.keys(credentials).length?await encryptJson(credentials,c.env.DATA_ENCRYPTION_KEY):null;
    await c.env.DB.batch([
      c.env.DB.prepare(`INSERT INTO shop_payment_provider_configs(provider,display_name,environment,status,enabled,sort_order,public_client_key,credentials_cipher,capabilities_json,created_at,updated_at) VALUES('nicepay','나이스페이',?,?,?,?,?,?,?,?,?) ON CONFLICT(provider) DO UPDATE SET environment=excluded.environment,status=excluded.status,enabled=excluded.enabled,public_client_key=excluded.public_client_key,credentials_cipher=excluded.credentials_cipher,last_tested_at=NULL,last_test_status=NULL,last_error_code=NULL,updated_at=excluded.updated_at`).bind(environment,status,enabled?1:0,15,selected?.clientId||null,credentialsCipher,JSON.stringify(['payments','partial_refunds']),now,now),
      auditFor(c,'payment.provider.configure','payment_provider','nicepay',{environment,status,enabled,clientId:selected?.clientId||null}),
    ]);
    return c.redirect('/admin/shop/payments?status=saved',303);
  });

  app.post('/admin/shop/payments/manual/config',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'payments.manage');
    if(denied)return denied;
    const body=await c.req.parseBody(),enabled=String(body.enabled||'')==='1',bankName=optionalTextValue(body.bankName,40),bankAccount=optionalTextValue(body.bankAccount,80),bankHolder=optionalTextValue(body.bankHolder,80),depositHours=integerValue(body.depositHours,1,168);
    if(!bankName||!bankAccount||!bankHolder||depositHours===null)return c.text('입금 계좌와 입금 기한을 확인해 주세요.',400);
    const now=Date.now(),status=enabled?'configured':'disconnected';
    await c.env.DB.batch([
      c.env.DB.prepare(`INSERT INTO shop_payment_provider_configs(provider,display_name,environment,status,enabled,sort_order,capabilities_json,created_at,updated_at) VALUES('manual','무통장입금','live',?,?,20,?,?,?) ON CONFLICT(provider) DO UPDATE SET status=excluded.status,enabled=excluded.enabled,updated_at=excluded.updated_at`).bind(status,enabled?1:0,JSON.stringify(['manual_confirmation']),now,now),
      ...[['shop_bank_name',bankName],['shop_bank_account',bankAccount],['shop_bank_holder',bankHolder],['shop_bank_deposit_hours',String(depositHours)]].map(([key,value])=>c.env.DB.prepare(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at`).bind(key,value,now)),
      auditFor(c,'payment.provider.configure','payment_provider','manual',{status,enabled,depositHours}),
    ]);
    return c.redirect('/admin/shop/payments?status=saved',303);
  });

  app.post('/admin/shop/orders/:id/payment-confirm',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'payments.manage');
    if(denied)return denied;
    const result=await confirmManualPayment(c.env,c.req.param('id'),c.get('adminActor').username);
    // 실패 사유는 주문 상세가 ?error 코드로 관리자 모달에 띄운다.
    if(result.status!==200){
      const error=String((result.body as {error?:unknown}).error??'');
      return c.redirect(`/admin/shop/orders/${encodeURIComponent(c.req.param('id'))}?error=${['payment_not_found','booking_expired'].includes(error)?error:'invalid_payment_state'}`,303);
    }
    await processCommerceAccessOutbox(c.env);
    await auditFor(c,'payment.manual.confirm','order',c.req.param('id'),{}).run();
    return c.redirect(`/admin/shop/orders/${c.req.param('id')}?payment=confirmed`,303);
  });

  app.get('/admin/shop/variants', async (c) => {
    const denied = await requireModulePage(c, 'shop');
    if (denied) return denied;
    const [products, variants] = await readBatch<[VariantProductRow,VariantAdminRow]>(c, [
      // Checkout supports option combinations only for shipped goods.
      c.env.DB.prepare(`SELECT id,name,stock_quantity FROM products WHERE status<>'archived' AND catalog_type='physical' ORDER BY name`),
      c.env.DB.prepare(`SELECT v.id,v.product_id,p.name product_name,v.sku,v.option_values_json,v.price_adjustment,v.stock_quantity,v.reserved_quantity,v.status FROM product_variants v JOIN products p ON p.id=v.product_id ORDER BY p.name,v.created_at`),
    ]);
    const status = c.req.query('status');
    const message = status === 'created' ? '옵션을 추가했습니다.' : status === 'archived' ? '옵션을 보관했습니다.' : status === 'stock' ? '옵션 재고 합계는 상품 총 재고를 넘을 수 없습니다.' : '';
    return c.html(withAdminLocale(c.get('adminLocale'), () => variantsPage(products.results, variants.results, message, hasPermission(c.get('adminActor').role,'inventory.manage'))));
  });

  app.post('/admin/shop/variants', async (c) => {
    const denied = await requireModulePage(c, 'shop') || await requirePagePermission(c, 'inventory.manage');
    if (denied) return denied;
    const body = await c.req.parseBody();
    const productId = String(body.productId || '');
    const values = optionValues(body.options);
    const sku = optionalTextValue(body.sku, 80);
    const priceAdjustment = integerValue(body.priceAdjustment, -1_000_000_000, 1_000_000_000);
    const stockQuantity = integerValue(body.stockQuantity, 0, 1_000_000);
    const status = String(body.status || '');
    if (!/^[a-f0-9]{32}$/.test(productId) || !values || sku === null || priceAdjustment === null || stockQuantity === null || !['active','sold_out'].includes(status)) return c.text('옵션 값을 확인해 주세요.', 400);
    const product = await c.env.DB.prepare(`SELECT catalog_type,stock_quantity,(SELECT COALESCE(SUM(stock_quantity),0) FROM product_variants WHERE product_id=products.id AND status<>'archived') variant_stock FROM products WHERE id=? AND status<>'archived'`).bind(productId).first<{catalog_type:string;stock_quantity:number;variant_stock:number}>();
    if (!product) return c.notFound();
    if (product.catalog_type !== 'physical') return c.text(tAdmin('옵션은 배송 상품에만 추가할 수 있습니다.', c.get('adminLocale')), 400);
    if (Number(product.variant_stock) + stockQuantity > product.stock_quantity) return c.redirect('/admin/shop/variants?status=stock', 303);
    const id = randomHex(16), now = Date.now(), optionJson = JSON.stringify(values);
    try {
      await c.env.DB.batch([
        c.env.DB.prepare(`INSERT INTO product_variants(id,product_id,sku,option_signature,option_values_json,price_adjustment,stock_quantity,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)`).bind(id,productId,sku?.toUpperCase()||null,optionJson,optionJson,priceAdjustment,stockQuantity,status,now,now),
        auditFor(c,'product.variant.create','product_variant',id,{productId,stockQuantity,status}),
      ]);
    } catch (error) {
      if (error instanceof Error && /unique/i.test(error.message)) return c.text('같은 옵션 조합 또는 SKU가 이미 있습니다.', 409);
      throw error;
    }
    return c.redirect('/admin/shop/variants?status=created', 303);
  });

  app.post('/admin/shop/variants/:id/archive', async (c) => {
    const denied = await requireModulePage(c, 'shop') || await requirePagePermission(c, 'inventory.manage');
    if (denied) return denied;
    const variant = await c.env.DB.prepare(`SELECT id,reserved_quantity FROM product_variants WHERE id=?`).bind(c.req.param('id')).first<{id:string;reserved_quantity:number}>();
    if (!variant) return c.notFound();
    if (variant.reserved_quantity > 0) return c.text('예약 재고가 있는 옵션은 보관할 수 없습니다.', 409);
    await c.env.DB.batch([
      c.env.DB.prepare(`UPDATE product_variants SET status='archived',updated_at=? WHERE id=?`).bind(Date.now(),variant.id),
      auditFor(c,'product.variant.archive','product_variant',variant.id),
    ]);
    return c.redirect('/admin/shop/variants?status=archived', 303);
  });

  app.get('/admin/shop/shipping', async (c) => {
    const denied = await requireModulePage(c,'shop');
    if (denied) return denied;
    const {results}=await c.env.DB.prepare(`SELECT m.id,m.zone_id,z.name zone_name,z.postal_patterns_json,m.method_type,m.name,m.fee_amount,m.free_over_amount,m.enabled FROM shipping_methods m JOIN shipping_zones z ON z.id=m.zone_id ORDER BY z.sort_order,m.sort_order,m.created_at`).all<ShippingMethodRow>();
    const status=c.req.query('status');
    return c.html(withAdminLocale(c.get('adminLocale'), () => shippingPage(results,status==='created'?'배송 방법을 추가했습니다.':status==='disabled'?'배송 방법을 중지했습니다.':'',hasPermission(c.get('adminActor').role,'shop.settings.manage'),c.req.query('drawer')==='add')));
  });

  app.post('/admin/shop/shipping',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'shop.settings.manage');
    if(denied)return denied;
    const body=await c.req.parseBody(),zoneName=optionalTextValue(body.zoneName,80),name=optionalTextValue(body.name,80),methodType=String(body.methodType||''),feeAmount=integerValue(body.feeAmount,0,10_000_000),freeOver=integerValue(body.freeOverAmount||0,0,1_000_000_000);
    const prefixes=String(body.postalPrefixes||'').split(',').map(value=>value.trim()).filter(Boolean);
    if(!zoneName||!name||!['flat_rate','free_shipping','local_pickup'].includes(methodType)||feeAmount===null||freeOver===null||prefixes.length>100||prefixes.some(value=>!/^[0-9A-Za-z -]{1,20}$/.test(value)))return c.text('배송 설정값을 확인해 주세요.',400);
    const zoneId=randomHex(16),methodId=randomHex(16),now=Date.now();
    await c.env.DB.batch([
      c.env.DB.prepare(`INSERT INTO shipping_zones(id,name,country_code,postal_patterns_json,created_at,updated_at) VALUES(?,?,'KR',?,?,?)`).bind(zoneId,zoneName,JSON.stringify(prefixes),now,now),
      c.env.DB.prepare(`INSERT INTO shipping_methods(id,zone_id,method_type,name,fee_amount,free_over_amount,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)`).bind(methodId,zoneId,methodType,name,feeAmount,freeOver||null,now,now),
      auditFor(c,'shipping.method.create','shipping_method',methodId,{zoneId,methodType}),
    ]);
    return c.redirect('/admin/shop/shipping?status=created',303);
  });

  app.post('/admin/shop/shipping/:id/disable',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'shop.settings.manage');
    if(denied)return denied;
    const result=await c.env.DB.prepare(`UPDATE shipping_methods SET enabled=0,updated_at=? WHERE id=? AND enabled=1`).bind(Date.now(),c.req.param('id')).run();
    if(!result.meta.changes)return c.notFound();
    await auditFor(c,'shipping.method.disable','shipping_method',c.req.param('id')).run();
    return c.redirect('/admin/shop/shipping?status=disabled',303);
  });

  app.get('/admin/shop/returns',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'returns.manage');
    if(denied)return denied;
    const [orders,orderItems,requests]=await Promise.all([
      c.env.DB.prepare(`SELECT id,order_number,workflow_status FROM orders WHERE workflow_status IN ('pending_payment','paid','preparing','ready_to_ship','shipped','delivered','completed') ORDER BY created_at DESC LIMIT 200`).all<ReturnOrderRow>(),
      c.env.DB.prepare(`SELECT i.id,i.order_id,o.order_number,i.product_name,i.variant_name,i.quantity FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.workflow_status IN ('pending_payment','paid','preparing','ready_to_ship','shipped','delivered','completed') ORDER BY o.created_at DESC,i.rowid LIMIT 1000`).all<ReturnOrderItemRow>(),
      c.env.DB.prepare(`SELECT r.id,r.order_id,o.order_number,r.request_type,r.status,r.reason_code,r.reason_detail,r.return_shipping_fee,
        (SELECT p.provider FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1) provider,
        (SELECT p.status FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1) payment_status,
        (SELECT p.refund_pending_amount FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1) refund_pending_amount,
        group_concat(i.product_name||CASE WHEN i.variant_name IS NULL THEN '' ELSE ' ('||i.variant_name||')' END||' × '||ri.quantity,' / ') item_summary,r.created_at
        FROM return_requests r JOIN orders o ON o.id=r.order_id LEFT JOIN return_request_items ri ON ri.return_request_id=r.id LEFT JOIN order_items i ON i.id=ri.order_item_id
        GROUP BY r.id ORDER BY CASE WHEN r.status IN ('requested','approved','collecting','received') THEN 0 ELSE 1 END,r.created_at DESC LIMIT 500`).all<ReturnRequestRow>(),
    ]);
    const state=c.req.query('status');
    return c.html(withAdminLocale(c.get('adminLocale'), () => returnsPage(orders.results,orderItems.results,requests.results,state==='created'?'요청을 등록했습니다.':state==='updated'?'처리 상태를 변경했습니다.':'')));
  });

  app.post('/admin/shop/returns',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'returns.manage');
    if(denied)return denied;
    const body=await c.req.parseBody(),orderId=String(body.orderId||''),orderItemId=String(body.orderItemId||''),quantity=integerValue(body.quantity,1,99),requestType=String(body.requestType||''),reasonCode=String(body.reasonCode||''),reasonDetail=optionalTextValue(body.reasonDetail,1000),returnShippingFee=integerValue(body.returnShippingFee,0,10_000_000);
    if(!/^[a-f0-9]{32}$/.test(orderId)||(orderItemId&&!/^[a-f0-9]{32}$/.test(orderItemId))||quantity===null||!['cancel','return','exchange'].includes(requestType)||!['customer_change','damaged','wrong_item','other'].includes(reasonCode)||!reasonDetail||returnShippingFee===null)return c.text('요청 정보를 확인해 주세요.',400);
    const order=await c.env.DB.prepare(`SELECT workflow_status FROM orders WHERE id=?`).bind(orderId).first<{workflow_status:OrderStatus}>();
    if(!order)return c.notFound();
    const eligible=requestType==='cancel'?['pending_payment','paid','preparing','ready_to_ship'].includes(order.workflow_status):['shipped','delivered','completed'].includes(order.workflow_status);
    if(!eligible)return c.text('현재 주문 상태에서는 해당 요청을 만들 수 없습니다.',409);
    const existing=await c.env.DB.prepare(`SELECT id FROM return_requests WHERE order_id=? AND status NOT IN ('completed','rejected','cancelled')`).bind(orderId).first();
    if(existing)return c.text('처리 중인 요청이 이미 있습니다.',409);
    const{results:items}=await c.env.DB.prepare(`SELECT id,quantity FROM order_items WHERE order_id=? ORDER BY rowid`).bind(orderId).all<{id:string;quantity:number}>();
    const selected=orderItemId?items.filter(item=>item.id===orderItemId).map(item=>({...item,quantity:Math.min(item.quantity,quantity)})):items;
    if(!selected.length||(orderItemId&&selected[0].quantity!==quantity))return c.text('반품 품목과 수량을 확인해 주세요.',400);
    const id=randomHex(16),now=Date.now(),next=({cancel:'cancel_requested',return:'return_requested',exchange:'exchange_requested'} as const)[requestType as 'cancel'|'return'|'exchange'];
    await c.env.DB.batch([
      c.env.DB.prepare(`INSERT INTO return_requests(id,order_id,request_type,status,reason_code,reason_detail,return_shipping_fee,requested_by,created_at,updated_at) VALUES(?,? ,?,'requested',?,?,?,?,?,?)`).bind(id,orderId,requestType,reasonCode,reasonDetail,returnShippingFee,c.get('adminActor').username,now,now),
      ...selected.map(item=>c.env.DB.prepare(`INSERT INTO return_request_items(id,return_request_id,order_item_id,quantity,restock) VALUES(?,?,?,?,0)`).bind(randomHex(16),id,item.id,item.quantity)),
      c.env.DB.prepare(`UPDATE orders SET status=?,workflow_status=?,updated_at=? WHERE id=?`).bind(legacyOrderStatus(next),next,now,orderId),
      c.env.DB.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,actor_id,created_at) VALUES(?,?,?,?,?,'admin',?,?)`).bind(randomHex(16),orderId,order.workflow_status,next,reasonCode,c.get('adminActor').username,now),
      auditFor(c,'return.request.create','return_request',id,{orderId,requestType}),
    ]);
    return c.redirect('/admin/shop/returns?status=created',303);
  });

  app.post('/admin/shop/returns/:id/status',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'returns.manage');
    if(denied)return denied;
    const body=await c.req.parseBody(),nextStatus=String(body.status||''),reason=optionalTextValue(body.reason,500),restock=String(body.restock||'')==='1';
    if(reason===null)return c.text('처리 메모를 확인해 주세요.',400);
    const request=await c.env.DB.prepare(`SELECT r.id,r.order_id,r.request_type,r.status,o.workflow_status,
      (SELECT p.status FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1) payment_status,
      (SELECT p.amount FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1) payment_amount,
      (SELECT p.refunded_amount FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1) refunded_amount,
      (SELECT p.refund_pending_amount FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1) refund_pending_amount,
      (SELECT b.refund_suggested FROM order_item_bookings b WHERE b.order_id=o.id LIMIT 1) refund_suggested,
      (SELECT h.previous_status FROM order_status_history h WHERE h.order_id=o.id AND h.next_status IN ('cancel_requested','return_requested','exchange_requested') ORDER BY h.created_at DESC LIMIT 1) original_status
      FROM return_requests r JOIN orders o ON o.id=r.order_id WHERE r.id=?`).bind(c.req.param('id')).first<{id:string;order_id:string;request_type:'cancel'|'return'|'exchange';status:string;workflow_status:OrderStatus;payment_status:string;payment_amount:number;refunded_amount:number;refund_pending_amount:number|null;refund_suggested:number|null;original_status:OrderStatus|null}>();
    if(!request)return c.notFound();
    if(!returnStatusTransitions[request.status]?.includes(nextStatus))return c.text('허용되지 않은 상태 변경입니다.',409);
    let orderStatus:OrderStatus=request.workflow_status;
    if(['rejected','cancelled'].includes(nextStatus))orderStatus=request.original_status??(request.request_type==='cancel'?'pending_payment':'completed');
    if(nextStatus==='collecting'||nextStatus==='received')orderStatus=request.request_type==='return'?'return_in_progress':'exchange_in_progress';
    if(nextStatus==='completed') {
      // 예약 취소는 규정 환불액(0원 포함)을 돌려준 뒤 마감한다. 남은 예약금은 취소 수수료로 남는다.
      const bookingRefundSettled=request.refund_suggested!==null&&request.refunded_amount>=request.refund_suggested&&!request.refund_pending_amount;
      if(request.request_type==='cancel'&&request.payment_status==='paid'&&request.refunded_amount<request.payment_amount&&!bookingRefundSettled)return c.text(request.refund_suggested!==null?'환불 안내 금액만큼 환불을 완료한 뒤 취소 요청을 마감해 주세요.':'결제 환불을 완료한 뒤 취소 요청을 마감해 주세요.',409);
      orderStatus=request.request_type==='cancel'?(request.payment_status==='refunded'?'refunded':'cancelled'):request.request_type==='return'?'returned':'exchanged';
    }
    const now=Date.now(),statements=[
      c.env.DB.prepare(`UPDATE return_requests SET status=?,reviewed_by=?,rejection_reason=?,updated_at=?,completed_at=? WHERE id=?`).bind(nextStatus,c.get('adminActor').username,nextStatus==='rejected'?reason||'거절':null,now,nextStatus==='completed'?now:null,request.id),
      c.env.DB.prepare(`UPDATE orders SET status=?,workflow_status=?,cancelled_at=CASE WHEN ?='cancelled' THEN ? ELSE cancelled_at END,updated_at=? WHERE id=?`).bind(legacyOrderStatus(orderStatus),orderStatus,orderStatus,now,now,request.order_id),
      c.env.DB.prepare(`INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,actor_id,created_at) VALUES(?,?,?,?,?,'admin',?,?)`).bind(randomHex(16),request.order_id,request.workflow_status,orderStatus,reason||`return_${nextStatus}`,c.get('adminActor').username,now),
      auditFor(c,'return.request.status','return_request',request.id,{from:request.status,to:nextStatus,orderStatus}),
    ];
    if(orderStatus==='cancelled')statements.push(c.env.DB.prepare(`UPDATE inventory_reservations SET status='released',updated_at=? WHERE order_id=? AND status='active'`).bind(now,request.order_id),c.env.DB.prepare(`UPDATE payments SET status='cancelled',updated_at=? WHERE order_id=? AND status='requested'`).bind(now,request.order_id));
    if(nextStatus==='completed'&&restock&&request.request_type!=='cancel')statements.push(
      c.env.DB.prepare(`UPDATE return_request_items SET restock=1 WHERE return_request_id=?`).bind(request.id),
      c.env.DB.prepare(`UPDATE products SET stock_quantity=stock_quantity+COALESCE((SELECT SUM(ri.quantity) FROM return_request_items ri JOIN order_items oi ON oi.id=ri.order_item_id WHERE ri.return_request_id=? AND oi.product_id=products.id),0),updated_at=? WHERE id IN (SELECT oi.product_id FROM return_request_items ri JOIN order_items oi ON oi.id=ri.order_item_id WHERE ri.return_request_id=? AND oi.product_id IS NOT NULL)`).bind(request.id,now,request.id),
      c.env.DB.prepare(`UPDATE product_variants SET stock_quantity=stock_quantity+COALESCE((SELECT SUM(ri.quantity) FROM return_request_items ri JOIN order_items oi ON oi.id=ri.order_item_id WHERE ri.return_request_id=? AND oi.variant_id=product_variants.id),0),updated_at=? WHERE id IN (SELECT oi.variant_id FROM return_request_items ri JOIN order_items oi ON oi.id=ri.order_item_id WHERE ri.return_request_id=? AND oi.variant_id IS NOT NULL)`).bind(request.id,now,request.id),
      c.env.DB.prepare(`INSERT INTO inventory_movements(id,product_id,variant_id,quantity_delta,reason,reference_type,reference_id,created_at) SELECT lower(hex(randomblob(16))),oi.product_id,oi.variant_id,ri.quantity,'return_restock','return_request',ri.return_request_id,? FROM return_request_items ri JOIN order_items oi ON oi.id=ri.order_item_id WHERE ri.return_request_id=?`).bind(now,request.id),
    );
    await c.env.DB.batch(statements);
    return c.req.header('accept')?.includes('application/json') ? c.json({ok:true}) : c.redirect('/admin/shop/returns?status=updated',303);
  });

  app.get('/admin/shop/taxes',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'shop.settings.manage')||await requirePagePermission(c,'customer_data.read');
    if(denied)return denied;
    type Evidence = {id:string;order_id:string;order_number:string;request_type:string;status:string;request_cipher:string;issued_reference:string|null;created_at:number};
    const [store,rates,evidenceRows]=await readBatch<[{setting_key:string;setting_value:string},TaxRateRow,Evidence]>(c,[
      shopSettingsQuery(c.env.DB),
      c.env.DB.prepare(`SELECT r.id,c.name class_name,c.code,r.rate_basis_points,r.prices_include_tax,r.shipping_taxable,r.enabled FROM tax_rates r JOIN tax_classes c ON c.id=r.tax_class_id ORDER BY r.priority,r.created_at`),
      c.env.DB.prepare(`SELECT e.id,e.order_id,o.order_number,e.request_type,e.status,e.request_cipher,e.issued_reference,e.created_at FROM order_evidence_requests e JOIN orders o ON o.id=e.order_id ORDER BY e.created_at DESC LIMIT 500`),
    ]);
    const settings = shopSettingsFromRows(Object.fromEntries(store.results.map(r => [r.setting_key,r.setting_value])));
    const evidence:EvidenceRequestRow[]=[];for(const row of evidenceRows.results){try{const request=await decryptJson<{identifier?:string;email?:string}>(row.request_cipher,c.env.DATA_ENCRYPTION_KEY);evidence.push({...row,identifier:request.identifier??'',email:request.email??''});}catch{evidence.push({...row,identifier:'복호화 오류',email:''});}}
    const state=c.req.query('status');
    return c.html(withAdminLocale(c.get('adminLocale'), () => taxesPage(settings,rates.results,evidence,state==='created'?'세율을 추가했습니다.':state==='evidence'?'증빙 상태를 변경했습니다.':'',c.req.query('drawer')==='add')));
  });

  app.post('/admin/shop/taxes',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'shop.settings.manage');
    if(denied)return denied;
    const body=await c.req.parseBody(),name=optionalTextValue(body.name,80),code=String(body.code||'').trim(),percent=Number(body.ratePercent),shippingTaxable=String(body.shippingTaxable||'')==='1';
    const rateBasisPoints=Math.round(percent*100);
    if(!name||!/^[a-z0-9_-]{2,40}$/.test(code)||!Number.isFinite(percent)||percent<0||percent>100||!Number.isInteger(rateBasisPoints))return c.text('세율 설정값을 확인해 주세요.',400);
    const classId=randomHex(16),rateId=randomHex(16),now=Date.now(),settings=await readShopSettings(c.env.DB);
    try{
      await c.env.DB.batch([
        c.env.DB.prepare(`INSERT INTO tax_classes(id,name,code,created_at,updated_at) VALUES(?,?,?,?,?)`).bind(classId,name,code,now,now),
        c.env.DB.prepare(`INSERT INTO tax_rates(id,tax_class_id,country_code,rate_basis_points,prices_include_tax,shipping_taxable,created_at,updated_at) VALUES(?,?,'KR',?,?,?,?,?)`).bind(rateId,classId,rateBasisPoints,settings.pricesIncludeTax?1:0,shippingTaxable?1:0,now,now),
        auditFor(c,'tax.rate.create','tax_rate',rateId,{code,rateBasisPoints,shippingTaxable}),
      ]);
    }catch(error){if(error instanceof Error&&/unique/i.test(error.message))return c.text('같은 세금 코드가 이미 있습니다.',409);throw error;}
    return c.redirect('/admin/shop/taxes?status=created',303);
  });

  app.post('/admin/shop/taxes/evidence/:id/status',async c=>{
    const denied=await requireModulePage(c,'shop')||await requirePagePermission(c,'shop.settings.manage')||await requirePagePermission(c,'customer_data.read');
    if(denied)return denied;
    const body=await c.req.parseBody(),status=String(body.status||''),reference=optionalTextValue(body.reference,200);
    if(!['issued','rejected','cancelled'].includes(status)||reference===null)return c.text('처리 값을 확인해 주세요.',400);
    const now=Date.now(),result=await c.env.DB.prepare(`UPDATE order_evidence_requests SET status=?,issued_reference=?,reviewed_by=?,updated_at=?,issued_at=? WHERE id=? AND status='requested'`).bind(status,reference||null,c.get('adminActor').username,now,status==='issued'?now:null,c.req.param('id')).run();
    if(!result.meta.changes)return c.text('이미 처리되었거나 존재하지 않는 신청입니다.',409);
    await auditFor(c,'evidence.status.update','order_evidence_request',c.req.param('id'),{status}).run();
    return c.req.header('accept')?.includes('application/json') ? c.json({ok:true}) : c.redirect('/admin/shop/taxes?status=evidence',303);
  });

  app.get('/admin/shop/settings', async (c) => {
    const denied = await requireModulePage(c, 'shop') || await requirePagePermission(c, 'shop.settings.manage');
    if (denied) return denied;
    const shopSettings = await readShopSettings(c.env.DB);
    return c.html(withAdminLocale(c.get('adminLocale'), () => shopSettingsPage(shopSettings)));
  });
}

export function registerShopOperationsApi(app: Hono<AppEnv>) {
  app.use('/api/admin/shop/*',async(c,next)=>{if(!isSameOrigin(c))return c.json({error:'invalid_origin'},403);await next();});
  app.patch('/api/admin/shop/variants/:id/status',async c=>{
    const denied=await requireModulePage(c,'shop')||requireApiPermission(c,'inventory.manage');if(denied)return denied;
    const id=c.req.param('id'),status=String((await readJson(c.req)).status);
    if(!['active','sold_out','archived'].includes(status))return c.json({error:'invalid_status'},400);
    const result=await c.env.DB.prepare(`UPDATE product_variants SET status=?,updated_at=? WHERE id=? AND (?<>'archived' OR reserved_quantity=0)`).bind(status,Date.now(),id,status).run();
    if(!result.meta.changes){
      if(!await c.env.DB.prepare('SELECT id FROM product_variants WHERE id=?').bind(id).first())return c.json({error:'not_found'},404);
      return c.json({error:'reserved_stock',message:'예약 재고가 있는 옵션은 보관할 수 없습니다.'},409);
    }
    await auditFor(c,'product.variant.status','product_variant',id,{status}).run();
    return c.json({ok:true});
  });
  app.patch('/api/admin/shop/shipping/:id/status',async c=>{
    const denied=await requireModulePage(c,'shop')||requireApiPermission(c,'shop.settings.manage');if(denied)return denied;
    const id=c.req.param('id'),status=String((await readJson(c.req)).status);
    if(!['0','1'].includes(status))return c.json({error:'invalid_status'},400);
    const result=await c.env.DB.prepare('UPDATE shipping_methods SET enabled=?,updated_at=? WHERE id=?').bind(Number(status),Date.now(),id).run();
    if(!result.meta.changes)return c.json({error:'not_found'},404);
    await auditFor(c,'shipping.method.status','shipping_method',id,{enabled:status==='1'}).run();
    return c.json({ok:true});
  });
  app.patch('/api/admin/shop/taxes/rates/:id/status',async c=>{
    const denied=await requireModulePage(c,'shop')||requireApiPermission(c,'shop.settings.manage');if(denied)return denied;
    const id=c.req.param('id'),status=String((await readJson(c.req)).status);
    if(!['0','1'].includes(status))return c.json({error:'invalid_status'},400);
    const result=await c.env.DB.prepare('UPDATE tax_rates SET enabled=?,updated_at=? WHERE id=?').bind(Number(status),Date.now(),id).run();
    if(!result.meta.changes)return c.json({error:'not_found'},404);
    await auditFor(c,'tax.rate.status','tax_rate',id,{enabled:status==='1'}).run();
    return c.json({ok:true});
  });
  app.post('/api/admin/shop/settings', async (c) => {
    const denied = requireApiPermission(c, 'shop.settings.manage');
    if (denied) return denied;
    const settings = shopSettingsInput(await readJson(c.req));
    if (!settings) return c.json({ error: 'invalid_input', message: '설정값을 확인해 주세요.' }, 400);
    if(settings.operatingStatus==='open'){
      const required=[settings.storeName,settings.businessName,settings.representativeName,settings.businessRegistrationNumber,settings.termsUrl,settings.privacyUrl,settings.refundPolicyUrl];
      if(required.some(value=>!value))return c.json({error:'setup_incomplete',message:'운영 전환 전에 기본 정보, 사업자 정보와 정책 연결을 모두 입력해 주세요.'},409);
      const paymentMethods = await listCheckoutPaymentMethods(c.env);
      if(!paymentMethods.length)return c.json({error:'payment_not_ready',message:'운영 전환 전에 결제·PG에서 연결된 결제수단을 하나 이상 활성화해 주세요.'},409);
    }
    const values = shopSettingsToRows(settings);
    const now = Date.now();
    await c.env.DB.batch([
      ...shopSettingKeys.map((key) => c.env.DB.prepare(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at`).bind(key, values[key], now)),
      auditFor(c, 'shop.settings.update', 'settings', 'shop', { changedKeys: shopSettingKeys }),
    ]);
    return c.json({ ok: true });
  });
}
