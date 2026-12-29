export const shopSettingKeys = [
  'shop_store_name', 'shop_operating_status', 'shop_country_code', 'shop_timezone', 'shop_currency',
  'shop_prices_include_tax', 'shop_guest_checkout', 'shop_minimum_order_amount', 'shop_show_out_of_stock',
  'shop_hold_stock_minutes', 'shop_order_prefix', 'shop_business_name', 'shop_representative_name',
  'shop_business_registration_number', 'shop_ecommerce_registration_number', 'shop_business_address',
  'shop_support_phone', 'shop_support_email', 'shop_privacy_officer', 'shop_terms_url', 'shop_privacy_url',
  'shop_refund_policy_url', 'shop_shipping_fee', 'shop_free_shipping_threshold',
  'shop_auto_complete_days',
  'shop_bank_name', 'shop_bank_account', 'shop_bank_holder', 'shop_bank_deposit_hours',
] as const;

export type ShopSettingKey = (typeof shopSettingKeys)[number];

export type ShopSettings = {
  storeName: string;
  operatingStatus: 'preparing' | 'open' | 'paused';
  countryCode: string;
  timezone: string;
  currency: string;
  pricesIncludeTax: boolean;
  guestCheckout: boolean;
  minimumOrderAmount: number;
  showOutOfStock: boolean;
  holdStockMinutes: number;
  orderPrefix: string;
  businessName: string;
  representativeName: string;
  businessRegistrationNumber: string;
  ecommerceRegistrationNumber: string;
  businessAddress: string;
  supportPhone: string;
  supportEmail: string;
  privacyOfficer: string;
  termsUrl: string;
  privacyUrl: string;
  refundPolicyUrl: string;
  shippingFee: number;
  freeShippingThreshold: number;
  autoCompleteDays: number;
  bankName: string;
  bankAccount: string;
  bankHolder: string;
  bankDepositHours: number;
};

function integer(value: string | undefined, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

function text(value: string | undefined, fallback = '', max = 250) {
  return typeof value === 'string' && value.length <= max ? value : fallback;
}

function option<T extends string>(value: string | undefined, values: readonly T[], fallback: T): T {
  return typeof value === 'string' && (values as readonly string[]).includes(value) ? value as T : fallback;
}

export function shopSettingsFromRows(rows: Record<string, string>): ShopSettings {
  return {
    storeName: text(rows.shop_store_name, '', 100),
    operatingStatus: option(rows.shop_operating_status, ['preparing', 'open', 'paused'] as const, 'preparing'),
    countryCode: option(rows.shop_country_code, ['KR'] as const, 'KR'),
    timezone: option(rows.shop_timezone, ['Asia/Seoul'] as const, 'Asia/Seoul'),
    currency: option(rows.shop_currency, ['KRW'] as const, 'KRW'),
    pricesIncludeTax: rows.shop_prices_include_tax !== '0',
    guestCheckout: rows.shop_guest_checkout === '1',
    minimumOrderAmount: integer(rows.shop_minimum_order_amount, 0, 0, 1_000_000_000),
    showOutOfStock: rows.shop_show_out_of_stock !== '0',
    holdStockMinutes: integer(rows.shop_hold_stock_minutes, 15, 5, 1_440),
    orderPrefix: /^[A-Z0-9-]{1,12}$/.test(rows.shop_order_prefix || '') ? rows.shop_order_prefix : 'ORD',
    businessName: text(rows.shop_business_name, '', 100),
    representativeName: text(rows.shop_representative_name, '', 80),
    businessRegistrationNumber: text(rows.shop_business_registration_number, '', 20),
    ecommerceRegistrationNumber: text(rows.shop_ecommerce_registration_number, '', 40),
    businessAddress: text(rows.shop_business_address, '', 250),
    supportPhone: text(rows.shop_support_phone, '', 30),
    supportEmail: text(rows.shop_support_email, '', 254),
    privacyOfficer: text(rows.shop_privacy_officer, '', 80),
    termsUrl: text(rows.shop_terms_url, '', 500),
    privacyUrl: text(rows.shop_privacy_url, '', 500),
    refundPolicyUrl: text(rows.shop_refund_policy_url, '', 500),
    shippingFee: integer(rows.shop_shipping_fee, 0, 0, 10_000_000),
    freeShippingThreshold: integer(rows.shop_free_shipping_threshold, 0, 0, 1_000_000_000),
    autoCompleteDays: integer(rows.shop_auto_complete_days, 7, 1, 90),
    bankName: text(rows.shop_bank_name, '', 40),
    bankAccount: text(rows.shop_bank_account, '', 80),
    bankHolder: text(rows.shop_bank_holder, '', 80),
    bankDepositHours: integer(rows.shop_bank_deposit_hours, 24, 1, 168),
  };
}

export function shopSettingsToRows(settings: ShopSettings): Record<ShopSettingKey, string> {
  return {
    shop_store_name: settings.storeName, shop_operating_status: settings.operatingStatus,
    shop_country_code: settings.countryCode, shop_timezone: settings.timezone, shop_currency: settings.currency,
    shop_prices_include_tax: settings.pricesIncludeTax ? '1' : '0', shop_guest_checkout: settings.guestCheckout ? '1' : '0',
    shop_minimum_order_amount: String(settings.minimumOrderAmount), shop_show_out_of_stock: settings.showOutOfStock ? '1' : '0',
    shop_hold_stock_minutes: String(settings.holdStockMinutes), shop_order_prefix: settings.orderPrefix,
    shop_business_name: settings.businessName, shop_representative_name: settings.representativeName,
    shop_business_registration_number: settings.businessRegistrationNumber,
    shop_ecommerce_registration_number: settings.ecommerceRegistrationNumber, shop_business_address: settings.businessAddress,
    shop_support_phone: settings.supportPhone, shop_support_email: settings.supportEmail, shop_privacy_officer: settings.privacyOfficer,
    shop_terms_url: settings.termsUrl, shop_privacy_url: settings.privacyUrl, shop_refund_policy_url: settings.refundPolicyUrl,
    shop_shipping_fee: String(settings.shippingFee), shop_free_shipping_threshold: String(settings.freeShippingThreshold),
    shop_auto_complete_days: String(settings.autoCompleteDays),
    shop_bank_name: settings.bankName, shop_bank_account: settings.bankAccount,
    shop_bank_holder: settings.bankHolder, shop_bank_deposit_hours: String(settings.bankDepositHours),
  };
}

export function shopSettingsQuery(db: D1Database) {
  const placeholders = shopSettingKeys.map(() => '?').join(',');
  return db.prepare(
    `SELECT setting_key,setting_value FROM site_settings WHERE setting_key IN (${placeholders})`,
  ).bind(...shopSettingKeys);
}

export async function readShopSettings(db: D1Database) {
  const { results } = await shopSettingsQuery(db).all<{ setting_key: string; setting_value: string }>();
  return shopSettingsFromRows(Object.fromEntries(results.map((row) => [row.setting_key, row.setting_value])));
}

export async function readShippingAmount(db:D1Database,postalCode:string,subtotal:number,fallback:number) {
  const {results}=await db.prepare(`SELECT z.postal_patterns_json,m.method_type,m.fee_amount,m.free_over_amount FROM shipping_zones z JOIN shipping_methods m ON m.zone_id=z.id WHERE z.enabled=1 AND m.enabled=1 AND z.country_code='KR' ORDER BY z.sort_order,m.sort_order,m.created_at`).all<{postal_patterns_json:string;method_type:string;fee_amount:number;free_over_amount:number|null}>();
  for(const row of results){
    const patterns=JSON.parse(row.postal_patterns_json) as string[];
    if(patterns.length&&!patterns.some(pattern=>postalCode.startsWith(pattern)))continue;
    if(row.method_type==='local_pickup')continue;
    if(row.method_type==='free_shipping'){
      if(row.free_over_amount===null||subtotal>=row.free_over_amount)return 0;
      continue;
    }
    return row.free_over_amount!==null&&subtotal>=row.free_over_amount?0:row.fee_amount;
  }
  return fallback;
}

export async function readTaxQuote(db:D1Database,bases:Record<string,number>,shipping:number,pricesIncludeTax:boolean) {
  const {results}=await db.prepare(`SELECT c.code,r.rate_basis_points,r.shipping_taxable FROM tax_rates r JOIN tax_classes c ON c.id=r.tax_class_id WHERE c.enabled=1 AND r.enabled=1 AND r.country_code='KR' ORDER BY r.priority,r.created_at`).all<{code:string;rate_basis_points:number;shipping_taxable:number}>();
  let taxAmount=0,exclusiveTax=0,shippingApplied=false;
  for(const row of results){
    const base=Number(bases[row.code]||0)+(!shippingApplied&&row.shipping_taxable?shipping:0);
    if(!base)continue;
    const tax=pricesIncludeTax?Math.round(base*row.rate_basis_points/(10_000+row.rate_basis_points)):Math.round(base*row.rate_basis_points/10_000);
    taxAmount+=tax;
    if(!pricesIncludeTax)exclusiveTax+=tax;
    if(row.shipping_taxable)shippingApplied=true;
  }
  return {taxAmount,exclusiveTax};
}
