import type { Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { consumeRateLimit, isSameOrigin, rateLimitKey } from '../../../security.ts';
import { readJson } from '../../../lib/validation.ts';
import { readShopSettings } from '../settings.ts';
import { listCheckoutPaymentMethods } from '../service.ts';
import { sanitizeRichText } from '../../posts/rich-text.ts';
import type { AppEnv } from '../../../types.ts';
import { isMonth, kstDate, parseExtraFields, sessionTimes, type BookingProduct, type BookingSettings } from './domain.ts';
import {
  bookingProduct, cancelBookingOrder, createBookingOrder, expireBookingOrders, findBookingOrder, listBookingCategories, listBookingProducts,
  loadBookingSettings, monthAvailability, publicBookingOrder, type BookingCategory,
} from './service.ts';

const base = '/api/cms/v1/bookings';
const plainText = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
function parseTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(item => String(item).trim()).filter(Boolean).slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function publicBookingProduct(product: BookingProduct, categories: BookingCategory[] = []) {
  return {
    id: product.id, slug: product.slug, title: product.name, summary: plainText(product.description),
    descriptionHtml: sanitizeRichText(product.description),
    imageUrl: product.image_key ? '/media/' + product.image_key : null,
    price: product.price, compareAtPrice: product.compare_at_price ?? null, deposit: product.deposit,
    durationMinutes: product.duration_minutes, bookingMode: product.booking_mode, sessionTimes: sessionTimes(product).filter(Boolean),
    capacity: product.capacity, unitLabel: product.unit_label, minParty: product.min_quantity, maxParty: product.max_quantity,
    weekdays: product.weekdays, startsOn: product.starts_on, endsOn: product.ends_on,
    bookAheadDays: product.book_ahead_days,
    tags: parseTags(product.tags_json),
    categories,
    extraFields: parseExtraFields(product.extra_fields_json),
    seoTitle: product.seo_title || '',
    seoDescription: product.seo_description || '',
    version: product.updated_at,
  };
}

/** open 은 예약 신청 저장과 같은 조건(무통장 입금 사용·계좌 정보 완비)으로 계산한다. */
async function publicSettings(env: AppEnv['Bindings'], settings: BookingSettings) {
  const [shop, methods] = await Promise.all([readShopSettings(env.DB), listCheckoutPaymentMethods(env)]);
  return {
    open: Boolean(settings.consentText) && shop.operatingStatus === 'open' && methods.some(method => method.provider === 'manual'),
    depositHours: shop.bankDepositHours, expiryAction: 'auto_cancel',
    bank: { name: shop.bankName, account: shop.bankAccount, holder: shop.bankHolder },
    refundRules: settings.refundRules, consentText: settings.consentText, notice: settings.notice, cancelNotice: settings.cancelNotice ?? '',
  };
}

export function registerBookingDelivery(app: Hono<AppEnv>) {
  app.use(base + '*', bodyLimit({ maxSize: 16000 }));
  app.use(base + '*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store');
    if (!c.get('enabledModuleIds')?.has('shop')) return c.json({ error: 'module_disabled' }, 404);
    await next();
  });

  app.get(base, async c => {
    const [products, settings] = await Promise.all([listBookingProducts(c.env.DB, true), loadBookingSettings(c.env.DB)]);
    const { categories, byProduct } = await listBookingCategories(c.env.DB, products.map(item => item.id));
    return c.json({
      data: {
        products: products.map(item => publicBookingProduct(item, byProduct.get(item.id) ?? [])),
        categories,
        settings: await publicSettings(c.env, settings),
        today: kstDate(Date.now()),
      },
      meta: { apiVersion: 'v1' },
    });
  });

  app.get(base + '/products/:slug/availability', async c => {
    const month = c.req.query('month') ?? kstDate(Date.now()).slice(0, 7);
    if (!isMonth(month)) return c.json({ error: 'invalid_month' }, 400);
    const product = await bookingProduct(c.env.DB, c.req.param('slug') ?? '');
    if (!product) return c.json({ error: 'not_found' }, 404);
    const [days, catMap] = await Promise.all([
      monthAvailability(c.env.DB, product, month),
      listBookingCategories(c.env.DB, [product.id]),
    ]);
    return c.json({ data: { product: publicBookingProduct(product, catMap.byProduct.get(product.id) ?? []), month, days }, meta: { apiVersion: 'v1' } });
  });

  app.post(base, async c => {
    if (!isSameOrigin(c)) return c.json({ error: 'invalid_origin' }, 403);
    if (!await consumeRateLimit(c.env.DB, await rateLimitKey(c, 'booking-create'), 10, 15 * 60_000)) return c.json({ error: 'rate_limited' }, 429);
    const result = await createBookingOrder(c.env, await readJson(c.req), c.req.header('Idempotency-Key') || '');
    return c.json(result.body, result.status);
  });

  async function lookup(c: Context<AppEnv>) {
    if (!isSameOrigin(c)) return { error: c.json({ error: 'invalid_origin' }, 403) };
    if (!await consumeRateLimit(c.env.DB, await rateLimitKey(c, 'booking-lookup'), 30, 15 * 60_000)) return { error: c.json({ error: 'rate_limited' }, 429) };
    const input = await readJson(c.req);
    await expireBookingOrders(c.env.DB);
    const row = await findBookingOrder(c.env, input.number, input.phone);
    if (!row) return { error: c.json({ error: 'not_found' }, 404) };
    return { input, row };
  }

  app.post(base + '/lookup', async c => {
    const found = await lookup(c);
    if (found.error) return found.error;
    return c.json({ data: await publicBookingOrder(c.env, found.row, await loadBookingSettings(c.env.DB)), meta: { apiVersion: 'v1' } });
  });

  app.post(base + '/cancel', async c => {
    const found = await lookup(c);
    if (found.error) return found.error;
    const text = (key: string) => typeof found.input[key] === 'string' ? String(found.input[key]).trim() : '';
    const account = { bank: text('refund_bank'), account: text('refund_account'), holder: text('refund_holder') };
    const refund = account.bank && /^[\d-]{6,40}$/.test(account.account) && account.holder && account.bank.length <= 50 && account.holder.length <= 50 ? account : null;
    const result = await cancelBookingOrder(c.env, found.row, refund, text('reason'));
    return c.json(result.body, result.status);
  });
}
