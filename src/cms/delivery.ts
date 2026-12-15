import { registerLearningDelivery } from '../modules/lms/delivery.ts';
import { registerApplicationForms } from '../modules/forms/routes.ts';
import { registerBookingDelivery } from '../modules/shop/booking/public-routes.ts';
import { boardReadAccess } from '../modules/posts/access.ts';
import { readUserSession } from '../security.ts';
import { getPostFieldValuesBatch, listBoardFields } from '../modules/posts/fields.ts';
import type { Hono } from 'hono';
import { boardPostOrder, getBoard, listBoards, publicPostClause } from '../modules/posts/boards.ts';
import { sanitizeRichText } from '../modules/posts/rich-text.ts';
import { siteConfig } from '../site-config.ts';
import type { AppEnv } from '../types.ts';
import {
  CMS_API_VERSION,
  type CmsBoard,
  type CmsPaginatedResponse,
  type CmsPost,
  type CmsPostSummary,
  type CmsProduct,
  type CmsProductDetail,
  type CmsProductVariant,
  type CmsResponse,
  type CmsSite,
} from './contracts.ts';

const PUBLIC_SETTING_KEYS = [
  'phone',
  'email',
  'kakao_url',
  'office_hours',
  'map_url',
  'terms_title',
  'terms_version',
  'terms_content',
  'privacy_title',
  'privacy_version',
  'privacy_content',
] as const;

type PublicPostRow = {
  id: number;
  slug: string;
  board: string;
  type: string;
  category: string | null;
  title: string;
  excerpt: string | null;
  body: string;
  image_key: string | null;
  image_alt: string | null;
  seo_title: string | null;
  seo_description: string | null;
  published_at: number | null;
  scheduled_at: number | null;
  created_at: number;
  updated_at: number;
};

function withDeliveryCache(c: { header(name: string, value: string): void }) {
  c.header('Cache-Control', 'public, max-age=30, s-maxage=300, stale-while-revalidate=600');
}

function withPrivateDeliveryCache(c: { header(name: string, value: string): void }) {
  c.header('Cache-Control', 'private, no-store');
  c.header('Vary', 'Cookie');
}

function response<T>(data: T): CmsResponse<T> {
  return { data, meta: { apiVersion: CMS_API_VERSION } };
}

function positiveInteger(value: string | undefined, fallback: number, maximum: number) {
  const parsed = Number.parseInt(value || '', 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, maximum) : fallback;
}

function postSummary(row: PublicPostRow, fields: Record<string,string> = {}): CmsPostSummary {
  return {
    fields,
    id: row.id,
    slug: row.slug,
    board: row.board,
    type: row.type,
    category: row.category || '',
    title: row.title,
    excerpt: row.excerpt || '',
    imageKey: row.image_key || '',
    imageAlt: row.image_alt || '',
    publishedAt: Number(row.published_at || row.scheduled_at || row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function postDetail(row: PublicPostRow): CmsPost {
  return {
    ...postSummary(row),
    bodyHtml: sanitizeRichText(row.body),
    seoTitle: row.seo_title || '',
    seoDescription: row.seo_description || '',
  };
}

function boardContract(board: Awaited<ReturnType<typeof getBoard>> & object): CmsBoard {
  return {
    slug: board.slug,
    name: board.name,
    type: board.board_type,
    description: board.description,
    accessMode: board.paid_access_enabled ? 'paid' : board.member_only ? 'members' : 'public',
    categoriesEnabled: board.categories_enabled === 1,
    commentsEnabled: board.comments_enabled === 1,
    searchEnabled: board.search_enabled === 1,
    postsPerPage: board.posts_per_page,
    seoTitle: board.seo_title,
    seoDescription: board.seo_description,
  };
}

type PublicProductRow = {
  id: string;
  sku: string | null;
  slug: string;
  name: string;
  description: string;
  price: number;
  compare_at_price: number | null;
  product_type: string;
  requires_shipping: number;
  stock_quantity: number;
  reserved_quantity: number;
  image_key: string | null;
  seo_title: string | null;
};

function productContract(item: PublicProductRow): CmsProduct {
  return {
    id: item.id,
    sku: item.sku || '',
    slug: item.slug,
    name: item.name,
    description: item.description,
    price: item.price,
    compareAtPrice: item.compare_at_price,
    productType: item.product_type,
    requiresShipping: item.requires_shipping === 1,
    availableQuantity: Math.max(0, item.stock_quantity - item.reserved_quantity),
    imageKey: item.image_key || '',
    seoTitle: item.seo_title || '',
  };
}

export function registerCmsDeliveryApi(app: Hono<AppEnv>) {
  registerLearningDelivery(app);
  registerApplicationForms(app);
  registerBookingDelivery(app);
  app.get('/api/cms/v1', (c) => {
    withDeliveryCache(c);
    return c.json(response({
      version: CMS_API_VERSION,
      resources: ['site', 'boards', 'boards/me', 'board-access', 'posts', 'products', 'courses', 'samples', 'me/courses', 'forms', 'bookings'],
    }));
  });

  app.get('/api/cms/v1/site', async (c) => {
    const placeholders = PUBLIC_SETTING_KEYS.map(() => '?').join(',');
    const result = await c.env.DB.prepare(
      `SELECT setting_key,setting_value FROM site_settings WHERE setting_key IN (${placeholders})`,
    ).bind(...PUBLIC_SETTING_KEYS).all<{ setting_key: string; setting_value: string }>();
    const settings = Object.fromEntries(result.results.map((item) => [item.setting_key, item.setting_value]));
    const data: CmsSite = { id: siteConfig.id, name: siteConfig.name, settings };
    withDeliveryCache(c);
    return c.json(response(data));
  });

  app.get('/api/cms/v1/boards', async (c) => {
    if (!c.get('enabledModuleIds').has('posts')) return c.notFound();
    const boards = (await listBoards(c.env.DB, false))
      .filter((board) => board.member_only !== 1 && board.paid_access_enabled !== 1)
      .map(boardContract);
    withDeliveryCache(c);
    return c.json(response(boards));
  });

  app.get('/api/cms/v1/boards/me', async (c) => {
    if (!c.get('enabledModuleIds').has('posts')) return c.notFound();
    withPrivateDeliveryCache(c);
    const actor = await readUserSession(c);
    if (!actor) return c.json({ error: 'login_required' }, 401);
    const boards = (await listBoards(c.env.DB, false)).filter((board) => board.member_only || board.paid_access_enabled);
    const accessible = [];
    for (const board of boards) {
      if (!await boardReadAccess(c.env.DB, board, actor.id)) accessible.push(boardContract(board));
    }
    return c.json(response(accessible));
  });

  app.get('/api/cms/v1/board-access', async (c) => {
    if (!c.get('enabledModuleIds').has('posts') || !c.get('enabledModuleIds').has('shop')) return c.notFound();
    const { results } = await c.env.DB.prepare(
      `SELECT b.slug board_slug,b.name board_name,b.description board_description,p.id product_id,p.slug product_slug,
         p.name product_name,p.description product_description,p.price,duration_days
       FROM board_product_access bpa JOIN boards b ON b.slug=bpa.board_slug JOIN product_catalog p ON p.id=bpa.product_id
       WHERE b.enabled=1 AND b.paid_access_enabled=1 AND bpa.enabled=1 AND p.status='active'
       ORDER BY b.name,p.name,p.id`,
    ).all<{ board_slug:string; board_name:string; board_description:string; product_id:string; product_slug:string; product_name:string; product_description:string; price:number; duration_days:number|null }>();
    c.header('Cache-Control', 'no-store');
    return c.json(response(results.map((item) => ({
      board: { slug: item.board_slug, name: item.board_name, description: item.board_description, accessMode: 'paid' as const },
      product: { id: item.product_id, slug: item.product_slug, name: item.product_name, description: item.product_description, price: item.price },
      durationDays: item.duration_days,
    }))));
  });

  app.get('/api/cms/v1/boards/:slug/posts', async (c) => {
    if (!c.get('enabledModuleIds').has('posts')) return c.notFound();
    const board = await getBoard(c.env.DB,c.req.param('slug'));
    if (!board) return c.json({ error:'not_found' },404);
    const protectedBoard = Boolean(board.member_only || board.paid_access_enabled);
    const actor = protectedBoard ? await readUserSession(c) : null;
    if (protectedBoard) withPrivateDeliveryCache(c);
    const accessError = await boardReadAccess(c.env.DB, board, actor?.id ?? null);
    if (accessError) return c.json({ error: accessError }, accessError === 'login_required' ? 401 : 403);
    const fields = (await listBoardFields(c.env.DB,board.slug,false)).filter(field=>field.show_public);
    const fieldMap = new Map(fields.map(field=>[field.field_key,field]));
    const page = positiveInteger(c.req.query('page'),1,10_000);
    const pageSize = positiveInteger(c.req.query('pageSize'),board.posts_per_page,100);
    const clause = publicPostClause(board.slug);
    const visibilityClause = protectedBoard ? "visibility IN ('public','members')" : "visibility='public'";
    const where = [clause.sql,visibilityClause];
    const values: Array<string|number> = [...clause.values];
    const q = board.search_enabled ? (c.req.query('q')||'').trim().slice(0,100) : '';
    if (q) {
      where.push(`(instr(lower(title||' '||COALESCE(excerpt,'')||' '||body),lower(?))>0
        OR EXISTS (SELECT 1 FROM post_field_values v JOIN board_fields f ON f.id=v.field_id
        WHERE v.post_id=posts.id AND f.enabled=1 AND f.show_public=1 AND instr(lower(v.value_text),lower(?))>0))`);
      values.push(q,q);
    }
    for (const [key,value] of Object.entries(c.req.query()).filter(([key])=>key.startsWith('field.'))) {
      const field = fieldMap.get(key.slice(6));
      if (!field || value.length>500) return c.json({error:'invalid_field_filter'},400);
      if (!value) continue;
      where.push('EXISTS (SELECT 1 FROM post_field_values v WHERE v.post_id=posts.id AND v.field_id=? AND v.value_text=?)');
      values.push(field.id,value);
    }
    const facetKeys = [...new Set((c.req.query('facets')||'').split(',').filter(Boolean))];
    if (facetKeys.length>8 || facetKeys.some(key=>!fieldMap.has(key))) return c.json({error:'invalid_facets'},400);
    const sortKey = c.req.query('sortField');
    const sortField = sortKey ? fieldMap.get(sortKey) : undefined;
    if (sortKey && !sortField) return c.json({error:'invalid_sort_field'},400);
    const direction = c.req.query('sortDirection') === 'asc' ? 'ASC' : 'DESC';
    const order = sortField
      ? `(SELECT ${sortField.field_type==='number'?'CAST(v.value_text AS REAL)':'v.value_text'} FROM post_field_values v WHERE v.post_id=posts.id AND v.field_id=?) ${direction},display_order ASC,id ASC`
      : boardPostOrder(board);
    const predicate = where.join(' AND ');
    const [rows,count,facetRows] = await Promise.all([
      c.env.DB.prepare(`SELECT * FROM posts WHERE ${predicate} ORDER BY ${order} LIMIT ? OFFSET ?`)
        .bind(...values,...(sortField?[sortField.id]:[]),pageSize,(page-1)*pageSize).all<PublicPostRow>(),
      c.env.DB.prepare(`SELECT COUNT(*) count FROM posts WHERE ${predicate}`).bind(...values).first<{count:number}>(),
      Promise.all(facetKeys.map(async key=>{
        const rows=await c.env.DB.prepare(`SELECT DISTINCT v.value_text FROM post_field_values v JOIN posts ON posts.id=v.post_id
          WHERE ${clause.sql} AND ${visibilityClause} AND v.field_id=? AND v.value_text<>'' AND length(v.value_text)<=200
          ORDER BY v.value_text LIMIT 200`).bind(...clause.values,fieldMap.get(key)!.id).all<{value_text:string}>();
        return [key,rows.results.map(row=>row.value_text)] as const;
      })),
    ]);
    const postFields = await getPostFieldValuesBatch(c.env.DB,rows.results.map(row=>row.id),board.slug,false);
    const attachmentCounts = rows.results.length
      ? await c.env.DB.prepare(`SELECT post_id,COUNT(*) AS count FROM post_attachments WHERE deleted_at IS NULL AND post_id IN (${rows.results.map(()=>'?').join(',')}) GROUP BY post_id`).bind(...rows.results.map(row=>row.id)).all<{post_id:number;count:number}>()
      : {results:[]};
    const attachmentsByPost = new Map(attachmentCounts.results.map(row=>[row.post_id,Number(row.count)]));
    const total=Number(count?.count||0);
    const payload: CmsPaginatedResponse<CmsPostSummary> = {
      data:rows.results.map(row=>({...postSummary(row,Object.fromEntries((postFields.get(row.id)||[]).map(field=>[field.field_key,field.value]))),attachmentCount:attachmentsByPost.get(row.id)||0})),
      meta:{apiVersion:CMS_API_VERSION,page,pageSize,total,totalPages:Math.max(1,Math.ceil(total/pageSize)),facets:Object.fromEntries(facetRows)},
    };
    if (!protectedBoard) c.header('Cache-Control','public, max-age=0, must-revalidate');
    return c.json(payload);
  });

  app.get('/api/cms/v1/boards/:slug/posts/:postSlug', async (c) => {
    if (!c.get('enabledModuleIds').has('posts')) return c.notFound();
    const board=await getBoard(c.env.DB,c.req.param('slug'));
    if (!board) return c.json({error:'not_found'},404);
    const protectedBoard = Boolean(board.member_only || board.paid_access_enabled);
    const actor = protectedBoard ? await readUserSession(c) : null;
    if (protectedBoard) withPrivateDeliveryCache(c);
    const accessError = await boardReadAccess(c.env.DB, board, actor?.id ?? null);
    if (accessError) return c.json({error:accessError},accessError==='login_required'?401:403);
    const clause=publicPostClause(board.slug);
    const visibilityClause = protectedBoard ? "visibility IN ('public','members')" : "visibility='public'";
    const row=await c.env.DB.prepare(`SELECT * FROM posts WHERE ${clause.sql} AND ${visibilityClause} AND slug=? LIMIT 1`)
      .bind(...clause.values,c.req.param('postSlug')).first<PublicPostRow>();
    if (!row) return c.json({error:'not_found'},404);
    const [fields,attachments]=await Promise.all([
      getPostFieldValuesBatch(c.env.DB,[row.id],board.slug,false),
      c.env.DB.prepare('SELECT id,original_name,mime_type,file_size FROM post_attachments WHERE post_id=? AND deleted_at IS NULL ORDER BY created_at,id')
        .bind(row.id).all<{id:string;original_name:string;mime_type:string;file_size:number}>(),
    ]);
    if (!protectedBoard) c.header('Cache-Control','public, max-age=0, must-revalidate');
    return c.json(response({...postDetail(row),fields:Object.fromEntries((fields.get(row.id)||[]).map(field=>[field.field_key,field.value])),attachments:attachments.results.map(file=>({name:file.original_name,url:'/media/attachments/'+encodeURIComponent(file.id),mimeType:file.mime_type,size:file.file_size}))}));
  });

  app.get('/api/cms/v1/products', async (c) => {
    if (!c.get('enabledModuleIds').has('shop')) return c.json({ error: 'not_found' }, 404);
    const rows = await c.env.DB.prepare(
      `SELECT id,sku,slug,name,description,price,compare_at_price,product_type,requires_shipping,
        CASE WHEN catalog_type IN ('vod','digital') THEN 1 ELSE stock_quantity END stock_quantity,CASE WHEN catalog_type IN ('vod','digital') THEN 0 ELSE reserved_quantity END reserved_quantity,image_key,seo_title
       FROM product_catalog WHERE status='active' ORDER BY created_at DESC`,
    ).all<PublicProductRow>();
    const products: CmsProduct[] = rows.results.map(productContract);
    withDeliveryCache(c);
    return c.json(response(products));
  });

  app.get('/api/cms/v1/products/:slug', async (c) => {
    if (!c.get('enabledModuleIds').has('shop')) return c.json({ error: 'not_found' }, 404);
    const item = await c.env.DB.prepare(
      `SELECT id,sku,slug,name,description,price,compare_at_price,product_type,requires_shipping,
        CASE WHEN catalog_type IN ('vod','digital') THEN 1 ELSE stock_quantity END stock_quantity,CASE WHEN catalog_type IN ('vod','digital') THEN 0 ELSE reserved_quantity END reserved_quantity,image_key,seo_title
       FROM product_catalog WHERE slug=? AND status='active' LIMIT 1`,
    ).bind(c.req.param('slug')).first<PublicProductRow>();
    if (!item) return c.json({ error: 'not_found' }, 404);
    const variants = await c.env.DB.prepare(
      `SELECT id,sku,option_values_json,price_adjustment,stock_quantity,reserved_quantity
       FROM product_variants WHERE product_id=? AND status='active' ORDER BY created_at`,
    ).bind(item.id).all<{
      id: string; sku: string | null; option_values_json: string; price_adjustment: number;
      stock_quantity: number; reserved_quantity: number;
    }>();
    const publicVariants: CmsProductVariant[] = variants.results.map((variant) => ({
      id: variant.id,
      sku: variant.sku || '',
      options: JSON.parse(variant.option_values_json) as Record<string, string>,
      priceAdjustment: variant.price_adjustment,
      availableQuantity: Math.max(0, variant.stock_quantity - variant.reserved_quantity),
    }));
    const data: CmsProductDetail = { ...productContract(item), variants: publicVariants };
    withDeliveryCache(c);
    return c.json(response(data));
  });
}
