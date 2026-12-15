import { optionalTextValue, requiredText, slugValue } from '../../lib/validation.ts';
import { activityFieldValueSql } from './fields.ts';

export const boardTypes = ['post', 'faq', 'case', 'activity'] as const;
export const boardAccess = ['disabled', 'admin', 'members', 'public'] as const;
export const commentAccess = ['disabled', 'members', 'public'] as const;
export const approvalPolicies = ['none', 'guest', 'all'] as const;
export const boardSorts = ['updated_desc', 'created_desc', 'display_asc', 'event_desc'] as const;
export const editorTypes = ['plain', 'rich'] as const;

export type BoardType = (typeof boardTypes)[number];
export type BoardAccess = (typeof boardAccess)[number];
export type CommentAccess = (typeof commentAccess)[number];
export type ApprovalPolicy = (typeof approvalPolicies)[number];

export type BoardRow = {
  slug: string;
  name: string;
  board_type: BoardType;
  description: string;
  enabled: number;
  admin_menu_posts_enabled: number;
  categories_enabled: number;
  comments_enabled: number;
  attachments_enabled: number;
  private_enabled: number;
  member_only: number;
  paid_access_enabled: number;
  search_enabled: number;
  write_access: BoardAccess;
  comment_access: CommentAccess;
  approval_policy: ApprovalPolicy;
  posts_per_page: number;
  default_sort: string;
  date_format: string;
  editor_type: 'plain' | 'rich';
  max_attachment_bytes: number;
  captcha_enabled: number;
  seo_title: string;
  seo_description: string;
  post_count?: number;
  created_at: number;
  updated_at: number;
};

export function boardSettingsInput(data: Record<string, unknown>, current?: Partial<BoardRow>) {
  const name = requiredText(data.name ?? current?.name, 1, 100);
  const slug = slugValue(data.slug ?? current?.slug);
  const boardType = String(data.board_type ?? current?.board_type ?? 'post') as BoardType;
  const description = optionalTextValue(data.description ?? current?.description ?? '', 500);
  const defaultSort = String(data.default_sort ?? current?.default_sort ?? 'updated_desc');
  const editorType = String(data.editor_type ?? current?.editor_type ?? 'plain');
  const writeAccess = String(data.write_access ?? current?.write_access ?? 'admin') as BoardAccess;
  const commentAccessValue = String(data.comment_access ?? current?.comment_access ?? 'disabled') as CommentAccess;
  const approvalPolicy = String(data.approval_policy ?? current?.approval_policy ?? 'guest') as ApprovalPolicy;
  const postsPerPage = Number(data.posts_per_page ?? current?.posts_per_page ?? 20);
  const maxAttachmentBytes = Number(data.max_attachment_bytes ?? current?.max_attachment_bytes ?? 10 * 1024 * 1024);
  if (!name || !slug || !boardTypes.includes(boardType) || description === null
    || !boardSorts.includes(defaultSort as (typeof boardSorts)[number])
    || !editorTypes.includes(editorType as (typeof editorTypes)[number])
    || !boardAccess.includes(writeAccess)
    || !commentAccess.includes(commentAccessValue)
    || !approvalPolicies.includes(approvalPolicy)
    || !Number.isInteger(postsPerPage) || postsPerPage < 1 || postsPerPage > 100
    || !Number.isInteger(maxAttachmentBytes) || maxAttachmentBytes < 0 || maxAttachmentBytes > 50 * 1024 * 1024) {
    return null;
  }
  return {
    slug,
    name,
    board_type: boardType,
    description,
    enabled: data.enabled === undefined ? Number(current?.enabled ?? 1) : data.enabled ? 1 : 0,
    admin_menu_posts_enabled: data.admin_menu_posts_enabled === undefined ? Number(current?.admin_menu_posts_enabled ?? 0) : data.admin_menu_posts_enabled ? 1 : 0,
    categories_enabled: data.categories_enabled === undefined ? Number(current?.categories_enabled ?? 1) : data.categories_enabled ? 1 : 0,
    comments_enabled: data.comments_enabled === undefined ? Number(current?.comments_enabled ?? 0) : data.comments_enabled ? 1 : 0,
    attachments_enabled: data.attachments_enabled === undefined ? Number(current?.attachments_enabled ?? 1) : data.attachments_enabled ? 1 : 0,
    private_enabled: data.private_enabled === undefined ? Number(current?.private_enabled ?? 0) : data.private_enabled ? 1 : 0,
    member_only: data.member_only === undefined ? Number(current?.member_only ?? 0) : data.member_only ? 1 : 0,
    paid_access_enabled: data.paid_access_enabled === undefined ? Number(current?.paid_access_enabled ?? 0) : data.paid_access_enabled ? 1 : 0,
    search_enabled: data.search_enabled === undefined ? Number(current?.search_enabled ?? 1) : data.search_enabled ? 1 : 0,
    write_access: writeAccess,
    comment_access: commentAccessValue,
    approval_policy: approvalPolicy,
    posts_per_page: postsPerPage,
    default_sort: defaultSort,
    date_format: String(data.date_format ?? current?.date_format ?? 'YYYY.MM.DD').slice(0, 30),
    editor_type: editorType,
    max_attachment_bytes: maxAttachmentBytes,
    captcha_enabled: data.captcha_enabled === undefined ? Number(current?.captcha_enabled ?? 1) : data.captcha_enabled ? 1 : 0,
    seo_title: String(data.seo_title ?? current?.seo_title ?? '').slice(0, 100),
    seo_description: String(data.seo_description ?? current?.seo_description ?? '').slice(0, 200),
  };
}

export async function getBoard(db: D1Database, slug: string, includeDisabled = false) {
  return db.prepare(
    `SELECT slug,name,board_type,description,enabled,admin_menu_posts_enabled,categories_enabled,comments_enabled,
      attachments_enabled,private_enabled,member_only,paid_access_enabled,search_enabled,write_access,
      comment_access,approval_policy,posts_per_page,default_sort,date_format,editor_type,
      max_attachment_bytes,captcha_enabled,seo_title,seo_description,created_at,updated_at
     FROM boards WHERE slug=?${includeDisabled ? '' : ' AND enabled=1'}`,
  ).bind(slug).first<BoardRow>();
}

export async function listBoards(db: D1Database, includeDisabled = true) {
  const filter = includeDisabled ? '' : ' WHERE b.enabled=1';
  const result = await db.prepare(
    `SELECT b.slug,b.name,b.board_type,b.description,b.enabled,b.admin_menu_posts_enabled,
       b.categories_enabled,b.comments_enabled,b.attachments_enabled,b.private_enabled,b.member_only,b.paid_access_enabled,
       b.search_enabled,b.write_access,b.comment_access,b.approval_policy,b.posts_per_page,
       b.default_sort,b.date_format,b.editor_type,b.max_attachment_bytes,b.captcha_enabled,
       b.seo_title,b.seo_description,b.created_at,b.updated_at,COALESCE(pc.post_count,0) post_count
     FROM boards b
     LEFT JOIN (
       SELECT board,COUNT(*) post_count FROM posts WHERE deleted_at IS NULL GROUP BY board
     ) pc ON pc.board=b.slug${filter} ORDER BY b.created_at,b.slug`,
  ).all<BoardRow>();
  return result.results;
}

export function boardPostOrder(
  board: Pick<BoardRow, 'default_sort'> & Partial<Pick<BoardRow, 'slug'>>,
  postAlias = 'posts',
  activityMetaAlias = '',
) {
  if (board.slug === 'activity') {
    const displayOrder = activityMetaAlias
      ? `CAST(COALESCE(${activityMetaAlias}.display_order, '0') AS INTEGER)`
      : `CAST(COALESCE(${activityFieldValueSql('display_order', postAlias)}, '0') AS INTEGER)`;
    const eventDate = activityMetaAlias
      ? `COALESCE(${activityMetaAlias}.event_date, '')`
      : `COALESCE(${activityFieldValueSql('event_date', postAlias)}, '')`;
    if (board.default_sort === 'display_asc') return `${displayOrder} ASC,${postAlias}.id ASC`;
    if (board.default_sort === 'event_desc') return `${eventDate} DESC,${displayOrder} ASC,${postAlias}.id DESC`;
  }
  if (board.default_sort === 'created_desc') return 'created_at DESC,id DESC';
  if (board.default_sort === 'display_asc') return 'display_order ASC,id ASC';
  // event_desc is meaningful only for the activity board. A custom board
  // using that legacy setting falls back to a stable generic order instead of
  // referencing the removed activity columns.
  if (board.default_sort === 'event_desc') return 'updated_at DESC,id DESC';
  return 'updated_at DESC,id DESC';
}

export function publicPostClause(board: string, now = Date.now()) {
  return {
    sql: `board=? AND deleted_at IS NULL AND approval_status='approved' AND (
      (status='published' AND (published_at IS NULL OR published_at<=?))
      OR (status='scheduled' AND scheduled_at<=?)
    )`,
    values: [board, now, now] as Array<string | number>,
  };
}
