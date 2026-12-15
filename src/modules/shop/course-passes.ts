import type { Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { requireEnabledModule, requireModulePage, requirePagePermission } from '../../admin/access.ts';
import { auditFor } from '../../admin/audit.ts';
import { syncMediaUsage } from '../../admin/media.ts';
import { tAdmin, adminHtml as html, withAdminLocale } from '../../admin/locale.ts';
import { courseCatalogEditorHref, coursePassHref, coursePassListHref } from '../../admin/modules.ts';
import { adminLayout, adminViewOnSiteLink, featuredImageField, richDocumentEditor } from '../../admin/ui.ts';
import { integerValue, optionalTextValue, readJson, requiredText, slugValue } from '../../lib/validation.ts';
import { randomHex } from '../../security.ts';
import type { AppEnv } from '../../types.ts';
import { richTextLength, sanitizeRichText } from '../posts/rich-text.ts';
import { categoryIdsExist, readProductCategoryOptions, type ProductCategoryOption } from './categories.ts';

export const coursePassNamesSql = (courseIds: string) => `(SELECT json_group_array(name) FROM (
  SELECT DISTINCT pass_product.id,pass_product.name FROM course_products pass_link
  JOIN product_vod_details pass_detail ON pass_detail.product_id=pass_link.product_id AND pass_detail.is_pass=1
  JOIN products pass_product ON pass_product.id=pass_link.product_id
  WHERE pass_link.course_id IN (${courseIds}) ORDER BY pass_product.name,pass_product.id
))`;

export function courseTitleWithPasses(title: string, names?: string) {
  const passes: string[] = names ? JSON.parse(names) : [];
  if (!passes.length) return html`<strong>${title}</strong>`;
  return html`<span class="course-pass-title"><strong>${title}</strong>${passes.map(name =>
    html`<span class="course-pass-list-label">${tAdmin('수강권')} · ${name}</span>`)}</span>`;
}

const statuses = { draft: '판매 준비', active: '판매 중', archived: '판매 종료' } as const;
type Pass = {
  id: string; name: string; description: string; price: number; status: keyof typeof statuses; duration_days: number | null;
  slug: string; sku: string | null; image_key: string | null; tags_json: string; seo_title: string; seo_description: string;
  compare_at_price: number | null;
};
type CourseOption = { id: string; title: string; included: number; eligible: number };

function passPage(courses: CourseOption[], categories: ProductCategoryOption[], selectedCategories: Set<string>, pass?: Pass) {
  const heading = pass ? '수강권 편집' : '수강권 등록';
  const formId = 'course-pass-form';
  return adminLayout(tAdmin(heading), html`
    <div class="admin-breadcrumb"><a href=${coursePassListHref}>수강권 목록</a><span aria-hidden="true">/</span><span>${tAdmin(heading)}</span></div>
    <div class="admin-editor-heading"><div><h2>${tAdmin(heading)}</h2><p class="muted">선택한 강의를 한 번의 결제로 수강할 수 있게 합니다.</p></div>
      <div class="admin-editor-heading-actions product-editor-actions">
        <a class="button ghost" href=${coursePassListHref}>목록으로</a>
        ${adminViewOnSiteLink(pass?.status === 'active' ? '/shop/' + encodeURIComponent(pass.slug) : null)}
        <button class="button" type="submit" form=${formId}>${tAdmin(pass ? '변경사항 저장' : '수강권 등록')}</button>
      </div></div>
    <form id=${formId} class="admin-editor-form product-registration product-pass-form" method="post" data-course-pass-form data-id="${pass?.id ?? ''}">
      <div class="admin-editor-layout">
      <div class="admin-editor-main">
      <div class="field editor-title-field"><label for="pass-name">수강권 이름</label><input id="pass-name" name="name" value="${pass?.name ?? ''}" placeholder="수강권 이름을 입력하세요" required minlength="2" maxlength="150"/></div>
      <div class="field editor-description-field"><label for="pass-description">상품 설명</label>${richDocumentEditor(pass?.description, 'description', 'pass-description', '상품 설명', { featuredImage: true })}</div>
      <section class="panel">
        <div class="panel-heading"><h3>포함 강의</h3></div>
        <div class="field course-pass-picker">
          <label for="pass-course-search">강의 검색</label>
          <ul class="course-pass-tags" data-pass-tags aria-label="선택한 강의">
            ${courses.filter(course => course.included).map(course => html`<li data-pass-tag>
              <input type="hidden" name="course_ids" value="${course.id}"/>
              <a href="${courseCatalogEditorHref(course.id) + '&tab=lessons'}">${course.title}</a>
              ${course.eligible ? '' : html`<small>판매 불가</small>`}
              <button type="button" data-pass-remove aria-label="${course.title + ' · ' + tAdmin('선택 해제')}">×</button>
            </li>`)}
          </ul>
          <input id="pass-course-search" type="search" maxlength="100" autocomplete="off" placeholder="강의명으로 검색" data-pass-course-search/>
          <ul class="course-pass-results" data-pass-results hidden>
            ${courses.filter(course => course.eligible).map(course => html`<li hidden><button type="button" data-pass-option
              data-id="${course.id}" data-lesson-url="${courseCatalogEditorHref(course.id) + '&tab=lessons'}">${course.title}</button></li>`)}
          </ul>
          <p class="muted" data-pass-no-results role="status" hidden>선택할 수 있는 강의가 없습니다.</p>
          <template data-pass-tag-template><li data-pass-tag><input type="hidden" name="course_ids"/><a></a>
            <button type="button" data-pass-remove aria-label="선택 해제">×</button></li></template>
        </div>
      </section>
      <section class="panel">
        <div class="panel-heading"><h3>판매 정보</h3></div>
        <div class="field-grid">
          <div class="field"><label for="pass-compare-price">정상가</label><input id="pass-compare-price" type="number" name="compare_at_price" min="0" max="1000000000" value="${pass?.compare_at_price ?? ''}"/></div>
          <div class="field"><label for="pass-tags">태그</label><input id="pass-tags" name="tags" maxlength="820" placeholder="쉼표로 구분" value="${(JSON.parse(pass?.tags_json || '[]') as string[]).join(', ')}"/></div>
          ${categories.length ? html`<div class="field"><label for="pass-categories">카테고리</label><select id="pass-categories" name="category_ids" multiple>
            ${categories.map(category => html`<option value="${category.id}" ${selectedCategories.has(category.id) ? html`selected` : ''}>${category.name}</option>`)}
          </select></div>` : ''}
        </div>
      </section>
      <section class="panel">
        <div class="panel-heading"><h3>검색 노출</h3></div>
        <div class="field"><label for="pass-seo-title">SEO 제목</label><input id="pass-seo-title" name="seo_title" maxlength="150" value="${pass?.seo_title ?? ''}"/></div>
        <div class="field"><label for="pass-seo-description">SEO 설명</label><textarea id="pass-seo-description" name="seo_description" maxlength="320">${pass?.seo_description ?? ''}</textarea></div>
      </section>
      </div>
      <aside class="admin-inspector">
        <section class="panel editor-status-panel learning-sale-panel">
          <div class="field-grid">
            <div class="field"><label for="pass-status">판매 상태</label><select id="pass-status" name="status">${Object.entries(statuses).filter(([key]) => pass || key !== 'archived').map(([key, label]) => html`<option value="${key}"${key === (pass?.status ?? 'draft') ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select></div>
            <div class="field"><label for="pass-price">판매 가격 (원)</label><input id="pass-price" name="price" type="number" min="0" max="1000000000" value="${pass?.price ?? ''}" aria-describedby="pass-price-note" required/><small id="pass-price-note">이 수강권은 한 주문에 1개만 구매할 수 있습니다.</small></div>
            <div class="field"><label for="pass-duration">수강 기간 (일)</label><input id="pass-duration" name="duration_days" type="number" min="1" max="3650" value="${pass?.duration_days ?? ''}" aria-describedby="pass-duration-note"/><small id="pass-duration-note">비워 두면 강의별 수강 기간을 적용합니다. 변경한 구성과 기간은 새 주문부터 적용됩니다.</small></div>
          </div>
        </section>
        <section class="panel">
          <div class="panel-heading"><h3>상품 식별 정보</h3></div>
          <div class="field"><label for="pass-sku">SKU</label><input id="pass-sku" name="sku" maxlength="80" value="${pass?.sku ?? ''}" placeholder="선택 입력"/></div>
          <div class="field"><label for="pass-slug">상품 주소 (영문)</label><input id="pass-slug" name="slug" pattern="[a-z0-9\\-]+" maxlength="100" value="${pass?.slug ?? ''}"${pass ? html` required` : html` placeholder="비우면 자동 생성"`}/>
            <small>${pass ? '주소를 바꾸면 기존 상품 링크도 바뀝니다.' : '비워 두면 상품 주소가 자동으로 생성됩니다.'}</small>
          </div>
        </section>
        <section class="panel image-panel">
          <div class="panel-heading"><h3>대표 이미지</h3></div>
          ${featuredImageField(pass?.image_key)}
        </section>
      </aside>
      </div>
    </form>`, pass ? coursePassListHref : coursePassHref());
}

const passCheck = 'EXISTS (SELECT 1 FROM product_vod_details v WHERE v.product_id=p.id AND v.is_pass=1)';

export async function coursePassHasUnavailableCourses(db: D1Database, id: string) {
  return Boolean(await db.prepare(`SELECT p.id FROM products p WHERE p.id=? AND p.catalog_type='vod' AND ${passCheck}
    AND EXISTS (SELECT 1 FROM course_products cp JOIN courses c ON c.id=cp.course_id
      WHERE cp.product_id=p.id AND (c.status<>'published' OR c.access_type<>'paid'))`).bind(id).first());
}

async function renderCoursePass(c: Context<AppEnv>, id?: string) {
  const denied = await requireModulePage(c, 'shop') || await requireModulePage(c, 'lms')
    || await requirePagePermission(c, 'shop.manage') || await requirePagePermission(c, 'lms.manage');
  if (denied) return denied;
  const db = c.env.DB;
  const pass = id ? await db.prepare(`SELECT p.*,v.duration_days
    FROM products p JOIN product_vod_details v ON v.product_id=p.id
    WHERE p.id=? AND p.catalog_type='vod' AND ${passCheck}`).bind(id).first<Pass>() : undefined;
  if (id && !pass) return c.notFound();
  // Any course except one already open for free can join a pass; it then sells only through passes.
  const passable = `NOT (c.access_type='free' AND c.status='published')`;
  const { results } = await db.prepare(`SELECT c.id,c.title,cp.course_id IS NOT NULL AS included,(${passable}) AS eligible
    FROM courses c LEFT JOIN course_products cp ON cp.course_id=c.id AND cp.product_id=?
    WHERE ${passable} OR cp.course_id IS NOT NULL
    ORDER BY included DESC,c.title,c.id`).bind(id ?? '').all<CourseOption>();
  const [categories, assigned] = await Promise.all([
    readProductCategoryOptions(db, 'vod'),
    id ? db.prepare('SELECT category_id FROM product_category_assignments WHERE product_id=?').bind(id).all<{category_id: string}>() : undefined,
  ]);
  return c.html(withAdminLocale(c.get('adminLocale'), () => passPage(results, categories, new Set(assigned?.results.map(row => row.category_id)), pass ?? undefined)));
}

export function registerCoursePassPages(app: Hono<AppEnv>) {
  app.get(coursePassHref(), c => renderCoursePass(c));
  app.get('/admin/shop/passes/:id', c => renderCoursePass(c, c.req.param('id')));
}

async function saveCoursePass(c: Context<AppEnv>, existingId?: string) {
  const denied = requireEnabledModule(c, 'shop') || requireEnabledModule(c, 'lms');
  if (denied) return denied;
  const db = c.env.DB;
  const data = await readJson(c.req);
  const name = requiredText(data.name, 2, 150);
  const description = optionalTextValue(data.description, 30_000);
  const price = (typeof data.price === 'number' || (typeof data.price === 'string' && data.price.trim())) ? integerValue(data.price, 0, 1_000_000_000) : null;
  const useCourseDuration = data.duration_days === '' || data.duration_days == null;
  const duration = useCourseDuration ? null : integerValue(data.duration_days, 1, 3650);
  const status = String(data.status ?? '');
  const rawIds = data.course_ids;
  const id = existingId ?? randomHex(16);
  if (!name || description === null || price === null || (!useCourseDuration && duration === null)
    || !Object.hasOwn(statuses, status) || (!existingId && status === 'archived')) {
    return c.json({ error: 'invalid_pass', message: tAdmin('수강권 이름, 가격, 기간과 판매 상태를 확인해 주세요.', c.get('adminLocale')) }, 400);
  }
  const formatted = sanitizeRichText(description).replace(/<img\b[^>]*>/gi, '');
  if (richTextLength(formatted) > 10_000) return c.json({ error: 'invalid_description', message: tAdmin('상품 설명은 10,000자 이하로 입력해 주세요.', c.get('adminLocale')) }, 400);
  const ids = Array.isArray(rawIds) && rawIds.length <= 50 && rawIds.every(value => typeof value === 'string' && value.length > 0 && value.length <= 128)
    ? [...new Set<string>(rawIds)] : [];
  if (!ids.length) return c.json({ error: 'invalid_courses', message: tAdmin('포함할 강의를 선택해 주세요.', c.get('adminLocale')) }, 400);
  if (existingId && !await db.prepare(`SELECT p.id FROM products p WHERE p.id=? AND p.catalog_type='vod' AND ${passCheck}`).bind(id).first()) {
    return c.json({ error: 'not_found', message: tAdmin('수강권을 찾을 수 없습니다.', c.get('adminLocale')) }, 404);
  }
  const { results: selected } = await db.prepare(`SELECT c.id,c.status,c.access_type,cp.course_id IS NOT NULL AS included
    FROM courses c LEFT JOIN course_products cp ON cp.course_id=c.id AND cp.product_id=? WHERE c.id IN (${ids.map(() => '?').join(',')})`)
    .bind(id, ...ids).all<{ id: string; status: string; access_type: string; included: number }>();
  if (selected.length !== ids.length || selected.some(course => !course.included && course.access_type === 'free' && course.status === 'published')) {
    return c.json({ error: 'invalid_courses', message: tAdmin('포함할 수 없는 강의가 있습니다. 목록을 다시 확인해 주세요.', c.get('adminLocale')) }, 400);
  }
  if (status === 'active' && selected.some(course => course.status !== 'published')) {
    return c.json({ error: 'courses_not_published', message: tAdmin('판매를 시작하려면 포함 강의를 모두 판매 중으로 바꿔 주세요.', c.get('adminLocale')) }, 400);
  }
  const rawSlug = String(data.slug ?? '').trim();
  const slug = rawSlug ? slugValue(rawSlug) : null;
  const sku = optionalTextValue(data.sku, 80);
  const image = optionalTextValue(data.image_key, 250);
  const seoTitle = optionalTextValue(data.seo_title, 150);
  const seoDescription = optionalTextValue(data.seo_description, 320);
  const tags = [...new Set(String(data.tags ?? '').split(',').map(tag => tag.trim()).filter(Boolean))];
  const comparePrice = String(data.compare_at_price ?? '').trim() ? integerValue(data.compare_at_price, 0, 1_000_000_000) : null;
  if ((rawSlug && !slug) || sku === null || image === null || seoTitle === null || seoDescription === null
    || tags.length > 20 || tags.some(tag => tag.length > 40) || (String(data.compare_at_price ?? '').trim() && comparePrice === null)) {
    return c.json({error:'invalid_product_details',message:tAdmin('상품 주소, 이미지와 추가 정보를 확인해 주세요.', c.get('adminLocale'))},400);
  }
  const categoryIds = Array.isArray(data.category_ids) && data.category_ids.length <= 50
    && data.category_ids.every(value => typeof value === 'string') ? [...new Set<string>(data.category_ids)] : undefined;
  if (data.category_ids !== undefined && (!categoryIds || !(await categoryIdsExist(db, categoryIds, 'vod')))) {
    return c.json({error:'invalid_categories',message:tAdmin('선택한 카테고리를 다시 확인해 주세요.', c.get('adminLocale'))},400);
  }
  const now = Date.now();
  try {
    await db.batch([
      existingId
        ? db.prepare("UPDATE products SET name=?,description=?,price=?,status=?,slug=COALESCE(?,slug),sku=CASE WHEN ? THEN NULLIF(?,'') ELSE sku END,image_key=CASE WHEN ? THEN NULLIF(?,'') ELSE image_key END,seo_title=COALESCE(?,seo_title),seo_description=COALESCE(?,seo_description),tags_json=COALESCE(?,tags_json),compare_at_price=CASE WHEN ? THEN ? ELSE compare_at_price END,updated_at=? WHERE id=? AND catalog_type='vod'")
          .bind(name, formatted, price, status, slug, Number(data.sku !== undefined), sku, Number(data.image_key !== undefined), image, data.seo_title === undefined ? null : seoTitle,
            data.seo_description === undefined ? null : seoDescription, data.tags === undefined ? null : JSON.stringify(tags), Number(data.compare_at_price !== undefined), comparePrice, now, id)
        : db.prepare("INSERT INTO products(id,sku,slug,name,description,price,status,catalog_type,image_key,seo_title,seo_description,tags_json,compare_at_price,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'vod',?,?,?,?,?,?,?)")
          .bind(id, sku || 'PASS-' + id.slice(0, 12).toUpperCase(), slug ?? 'pass-' + id, name, formatted, price, status, image || null, seoTitle, seoDescription, JSON.stringify(tags), comparePrice, now, now),
      db.prepare('UPDATE product_vod_details SET duration_days=?,is_pass=1 WHERE product_id=?').bind(duration, id),
      ...(existingId ? [db.prepare(`DELETE FROM course_products WHERE product_id=? AND course_id NOT IN (${ids.map(() => '?').join(',')})`).bind(id, ...ids)] : []),
      ...ids.map(courseId => db.prepare('INSERT INTO course_products(course_id,product_id,created_at) VALUES(?,?,?) ON CONFLICT(course_id,product_id) DO NOTHING').bind(courseId, id, now)),
      db.prepare(`UPDATE courses SET access_type='paid' WHERE access_type='free' AND status<>'published' AND id IN (${ids.map(() => '?').join(',')})`).bind(...ids),
      ...(categoryIds ? [
        db.prepare(`DELETE FROM product_category_assignments WHERE product_id=? AND category_id IN
          (SELECT id FROM product_categories WHERE enabled=1 AND (catalog_type IS NULL OR catalog_type='vod'))`).bind(id),
        ...categoryIds.map((categoryId, index) => db.prepare(
          'INSERT INTO product_category_assignments(product_id,category_id,is_primary,created_at) VALUES(?,?,?,?)',
        ).bind(id, categoryId, index === 0 ? 1 : 0, now)),
      ] : []),
      auditFor(c, existingId ? 'product.update' : 'product.create', 'product', id, { type: 'vod', courseIds: ids, duration, status }),
    ]);
  } catch (error) {
    if (/UNIQUE constraint failed: products\.(?:sku|slug)/i.test(String(error))) {
      return c.json({error:'product_conflict',message:tAdmin('이미 사용 중인 SKU 또는 상품 주소입니다.', c.get('adminLocale'))},409);
    }
    throw error;
  }
  if (data.image_key !== undefined) await syncMediaUsage(db, image, 'product', id, 'image');
  return c.json({ ok: true, id }, existingId ? 200 : 201);
}

export function registerCoursePassApi(app: Hono<AppEnv>) {
  app.use('/api/admin/shop/passes/*', bodyLimit({ maxSize: 128 * 1024 }));
  app.post('/api/admin/shop/passes/new', c => saveCoursePass(c));
  app.patch('/api/admin/shop/passes/:id', c => saveCoursePass(c, c.req.param('id')));
}
