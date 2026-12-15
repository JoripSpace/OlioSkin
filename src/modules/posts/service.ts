import { integerValue, optionalTextValue, requiredText, postSlugValue } from '../../lib/validation.ts';
import { randomHex } from '../../security.ts';
import { richTextLength, sanitizeRichText } from './rich-text.ts';

export const postTypes = ['post', 'notice', 'page'] as const;
export const postStatuses = ['draft', 'scheduled', 'published', 'archived'] as const;
export const postBoards = ['notice', 'faq', 'case', 'activity'] as const;
export const activityCategories = ['lecture', 'publication', 'column', 'award'] as const;
export type PostType = (typeof postTypes)[number];
export type PostStatus = (typeof postStatuses)[number];
export type PostBoard = string;
export type ActivityCategory = (typeof activityCategories)[number];

export type PostSnapshot = {
  id: number;
  slug: string;
  type: PostType;
  status: PostStatus;
  board: PostBoard;
  display_order: number;
  title: string;
  excerpt: string;
  body: string;
  published_at: number | null;
  scheduled_at: number | null;
  seo_title: string;
  seo_description: string;
  image_key: string | null;
  image_alt: string;
  visibility?: 'public' | 'members' | 'private';
  category?: string;
  author_user_id?: string | null;
  guest_name?: string;
  guest_email?: string;
  approval_status?: 'pending' | 'approved' | 'rejected' | 'spam';
  source_inquiry_id?: string | null;
};

export type PostInput = Omit<PostSnapshot, 'id' | 'published_at'> & {
  publishedAt: number | null;
  categories: string[];
  tags: string[];
};

function parseKoreaDateTime(value: unknown) {
  if (typeof value !== 'string' || !value) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
    ? `${value}:00+09:00`
    : value;
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function names(value: unknown) {
  if (typeof value !== 'string') return [];
  return [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))].slice(0, 20);
}

export function readPostInput(data: Record<string, unknown>, current?: PostSnapshot): PostInput | null {
  const slug = data.slug === undefined && current ? current.slug : typeof data.slug === 'string' && data.slug.trim() ? postSlugValue(data.slug) : postSlugFromTitle(data.title);
  const title = requiredText(data.title, 2, 150);
  const excerpt = optionalTextValue(data.excerpt, 300);
  const bodySource = requiredText(data.body, 2, 512_000);
  const body = bodySource ? sanitizeRichText(bodySource) : null;
  const type = String(data.type || 'notice') as PostType;
  const status = String(data.status || 'draft') as PostStatus;
  const board = String(data.board || 'notice').trim().toLowerCase() as PostBoard;
  // Activity-specific values are validated and persisted as board metadata.
  // The generic display_order column remains for legacy FAQ/case ordering.
  const displayOrder = integerValue(data.display_order ?? current?.display_order ?? 0, 0, 1_000_000);
  const seoTitle = optionalTextValue(data.seo_title, 100);
  const seoDescription = optionalTextValue(data.seo_description, 200);
  const imageKey = optionalTextValue(data.image_key, 250);
  const imageAlt = optionalTextValue(data.image_alt, 200);
  const category = optionalTextValue(data.category, 80);
  const visibilityValue = String(data.visibility ?? current?.visibility ?? 'public');
  const visibility = ['public', 'members', 'private'].includes(visibilityValue)
    ? visibilityValue as 'public' | 'members' | 'private'
    : null;
  const scheduledAt = status === 'scheduled' ? parseKoreaDateTime(data.scheduled_at) : null;
  if (!slug || !title || excerpt === null || !body || richTextLength(body) > 30_000 || !postTypes.includes(type)
    || !postStatuses.includes(status) || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(board)
    || displayOrder === null || seoTitle === null || seoDescription === null || category === null || !visibility
    || imageKey === null || imageAlt === null || (imageKey && !imageAlt)
    || (status === 'scheduled' && (!scheduledAt || scheduledAt <= Date.now()))) return null;
  return {
    slug,
    type,
    status,
    board,
    display_order: displayOrder,
    title,
    excerpt,
    body,
    scheduled_at: scheduledAt,
    publishedAt: status === 'published' ? current?.published_at ?? Date.now() : null,
    seo_title: seoTitle,
    seo_description: seoDescription,
    image_key: imageKey || null,
    image_alt: imageAlt,
    visibility,
    category,
    categories: names(data.categories),
    tags: names(data.tags),
  };
}

export function revisionStatement(db: D1Database, post: PostSnapshot, actorId: string) {
  return db.prepare(
    `INSERT INTO post_revisions(
       id,post_id,revision_number,slug,type,status,board,display_order,title,excerpt,body,published_at,scheduled_at,seo_title,
       seo_description,image_key,image_alt,visibility,category,approval_status,actor_id,created_at
     ) SELECT
       ?, ?, COALESCE(MAX(revision_number),0)+1,
       ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
       FROM post_revisions WHERE post_id=?`,
  ).bind(
    randomHex(16), post.id, post.slug, post.type, post.status, post.board, post.display_order,
    post.title, post.excerpt, post.body, post.published_at, post.scheduled_at,
    post.seo_title, post.seo_description, post.image_key, post.image_alt,
    post.visibility ?? 'public', post.category ?? '', post.approval_status ?? 'approved',
    actorId, Date.now(), post.id,
  );
}

function termSlug(value: string) {
  return value.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 80);
}

export async function syncPostTerms(
  db: D1Database,
  postId: number,
  categories: string[],
  tags: string[],
) {
  const entries = [
    ...categories.map((name) => ({ taxonomy: 'category', name })),
    ...tags.map((name) => ({ taxonomy: 'tag', name })),
  ];
  const termIds: string[] = [];
  for (const entry of entries) {
    const slug = termSlug(entry.name);
    if (!slug) continue;
    const id = randomHex(16);
    await db.prepare(
      `INSERT INTO terms(id,taxonomy,slug,name,created_at) VALUES(?,?,?,?,?)
       ON CONFLICT(taxonomy,slug) DO UPDATE SET name=excluded.name`,
    ).bind(id, entry.taxonomy, slug, entry.name, Date.now()).run();
    const term = await db.prepare('SELECT id FROM terms WHERE taxonomy=? AND slug=?')
      .bind(entry.taxonomy, slug).first<{ id: string }>();
    if (term) termIds.push(term.id);
  }
  await db.prepare('DELETE FROM post_terms WHERE post_id=?').bind(postId).run();
  if (termIds.length) {
    await db.batch(termIds.map((termId) => db.prepare(
      'INSERT OR IGNORE INTO post_terms(post_id,term_id) VALUES(?,?)',
    ).bind(postId, termId)));
  }
}

export async function postTerms(db: D1Database, postId: number) {
  const { results } = await db.prepare(
    `SELECT t.taxonomy,t.name FROM terms t JOIN post_terms pt ON pt.term_id=t.id
     WHERE pt.post_id=? ORDER BY t.taxonomy,t.name`,
  ).bind(postId).all<{ taxonomy: 'category' | 'tag'; name: string }>();
  return {
    categories: results.filter((term) => term.taxonomy === 'category').map((term) => term.name),
    tags: results.filter((term) => term.taxonomy === 'tag').map((term) => term.name),
  };
}

export function effectivePostStatus(post: Pick<PostSnapshot, 'status' | 'scheduled_at'>, now = Date.now()) {
  return post.status === 'scheduled' && post.scheduled_at !== null && post.scheduled_at <= now
    ? 'published'
    : post.status;
}

const postTransitions: Record<PostStatus, readonly PostStatus[]> = {
  draft: ['draft', 'scheduled', 'published'],
  scheduled: ['draft', 'scheduled', 'published'],
  published: ['published', 'archived'],
  archived: ['archived', 'draft'],
};

export function canTransitionPostStatus(from: PostStatus, to: PostStatus) {
  return postTransitions[from].includes(to);
}

export function postSlugFromTitle(value: unknown) {
  return String(value ?? '').toLowerCase().normalize('NFC')
    .replace(/[^a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ_-]+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100) || 'post';
}

export async function uniquePostSlug(db: D1Database, base: string, excludeId = 0) {
  // Deleted rows retain their unique slug until physically removed.
  const { results } = await db.prepare('SELECT slug FROM posts WHERE id<>? AND substr(slug,1,?)=?')
    .bind(excludeId, Math.min(base.length, 80), base.slice(0, 80)).all<{ slug: string }>();
  const used = new Set(results.map(row => row.slug));
  if (!used.has(base)) return base;
  for (let suffix = 1; ; suffix += 1) {
    const ending = '-' + suffix;
    const candidate = base.slice(0, 100 - ending.length) + ending;
    if (!used.has(candidate)) return candidate;
  }
}

/** Retry only a slug uniqueness collision, including simultaneous saves. */
export async function saveWithUniquePostSlug<T>(db: D1Database, input: { slug: string }, excludeId: number, save: () => Promise<T>) {
  const base = input.slug;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    input.slug = await uniquePostSlug(db, base, excludeId);
    try { return await save(); } catch (error) {
      const message = String(error) + String((error as { cause?: unknown })?.cause ?? '');
      if (!/UNIQUE constraint failed: posts\.slug/i.test(message) || attempt === 4) throw error;
    }
  }
  throw new Error('post_slug_save_failed');
}
