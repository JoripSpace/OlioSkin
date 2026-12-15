import { videoEmbed } from '../../cms/video.ts';
import { randomHex } from '../../security.ts';
import { optionalTextValue, requiredText } from '../../lib/validation.ts';

export const customFieldTypes = ['text', 'textarea', 'number', 'date', 'select', 'url', 'video'] as const;
export type CustomFieldType = (typeof customFieldTypes)[number];

/**
 * Activity-specific values live in board_fields/post_field_values.  Keep the
 * keys in one place so queries and migration code cannot silently drift apart.
 */
export const activityFieldKeys = {
  category: 'activity_category',
  eventDate: 'event_date',
  externalUrl: 'external_url',
  displayOrder: 'display_order',
} as const;
export type ActivityFieldKey = (typeof activityFieldKeys)[keyof typeof activityFieldKeys];

const activityOptionLabels: Record<string, string> = {
  lecture: '강의',
  publication: '출판',
  column: '칼럼',
  award: '수상·위촉',
};

export type BoardField = {
  id: string;
  board_slug: string;
  field_key: string;
  field_label: string;
  field_type: CustomFieldType;
  required: number;
  options_json: string;
  description: string;
  placeholder: string;
  enabled: number;
  show_public: number;
  sort_order: number;
  created_at: number;
  updated_at: number;
  value_count?: number;
};

export type BoardFieldValue = BoardField & { value: string };

const fieldKeyPattern = /^[a-z][a-z0-9_]{0,63}$/;

function booleanValue(value: unknown, fallback: number) {
  if (value === undefined) return fallback ? 1 : 0;
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0;
}

function readOptions(value: unknown) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // A newline-separated list is convenient in the admin form.
  }
  return value.split(/\r?\n/);
}

export function fieldOptions(field: Pick<BoardField, 'options_json'>) {
  try {
    const parsed = JSON.parse(field.options_json || '[]');
    return Array.isArray(parsed) ? parsed.map((value) => String(value).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function fieldOptionLabel(field: Pick<BoardField, 'field_key'>, option: string) {
  return field.field_key === activityFieldKeys.category
    ? activityOptionLabels[option] ?? option
    : option;
}

/**
 * SQL expression for a value stored in the activity board's metadata.
 * `postAlias` is always supplied by our own query builders, never by a
 * request parameter.
 */
export function activityFieldValueSql(fieldKey: ActivityFieldKey, postAlias = 'posts') {
  return `(SELECT v.value_text FROM post_field_values v JOIN board_fields f ON f.id=v.field_id WHERE v.post_id=${postAlias}.id AND f.board_slug='activity' AND f.field_key='${fieldKey}' LIMIT 1)`;
}

/**
 * Accept the former activity payload once more at the API boundary. This
 * keeps integrations using activity_category/event_date/external_url/
 * display_order working while the database write goes exclusively through
 * custom fields.
 */
export function activityCustomFieldPayload(data: Record<string, unknown>) {
  const supplied = data.custom_fields && typeof data.custom_fields === 'object' && !Array.isArray(data.custom_fields)
    ? { ...(data.custom_fields as Record<string, unknown>) }
    : {};
  for (const key of Object.values(activityFieldKeys)) {
    if (supplied[key] === undefined && data[key] !== undefined) supplied[key] = data[key];
  }
  return supplied;
}

export function fieldSettingsInput(data: Record<string, unknown>, current?: Partial<BoardField>) {
  const label = requiredText(data.label ?? data.field_label ?? current?.field_label, 1, 100);
  const key = requiredText(data.key ?? data.field_key ?? current?.field_key, 1, 64)?.toLowerCase() ?? null;
  const type = String(data.type ?? data.field_type ?? current?.field_type ?? 'text') as CustomFieldType;
  const description = optionalTextValue(data.description ?? current?.description ?? '', 500);
  const placeholder = optionalTextValue(data.placeholder ?? current?.placeholder ?? '', 200);
  const options = [...new Set(readOptions(data.options ?? current?.options_json).map((value) => String(value).trim()).filter(Boolean))].slice(0, 100);
  const sortOrder = Number(data.sort_order ?? current?.sort_order ?? 0);
  if (!label || !key || !fieldKeyPattern.test(key) || !customFieldTypes.includes(type)
    || description === null || placeholder === null || !Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 1_000_000
    || (type === 'select' && !options.length)) return null;
  return {
    field_label: label,
    field_key: key,
    field_type: type,
    required: booleanValue(data.required, Number(current?.required ?? 0)),
    options_json: JSON.stringify(type === 'select' ? options : []),
    description,
    placeholder,
    enabled: booleanValue(data.enabled, Number(current?.enabled ?? 1)),
    show_public: booleanValue(data.show_public, Number(current?.show_public ?? 1)),
    sort_order: sortOrder,
  };
}

export async function listBoardFields(db: D1Database, boardSlug: string, includeDisabled = true) {
  const filter = includeDisabled ? '' : ' AND f.enabled=1';
  const { results } = await db.prepare(
    `SELECT f.*,(SELECT COUNT(*) FROM post_field_values v WHERE v.field_id=f.id AND v.value_text<>'') value_count
     FROM board_fields f WHERE f.board_slug=?${filter} ORDER BY f.sort_order,f.created_at,f.id`,
  ).bind(boardSlug).all<BoardField>();
  return results;
}

export async function listAllBoardFields(db: D1Database, includeDisabled = true) {
  const filter = includeDisabled ? '' : ' AND f.enabled=1';
  const { results } = await db.prepare(
    `SELECT f.*,(SELECT COUNT(*) FROM post_field_values v WHERE v.field_id=f.id AND v.value_text<>'') value_count
     FROM board_fields f WHERE 1=1${filter}
     ORDER BY f.board_slug,f.sort_order,f.created_at,f.id`,
  ).all<BoardField>();
  return results;
}

export async function getPostFieldValues(db: D1Database, postId: number, boardSlug: string, includeDisabled = true) {
  const filter = includeDisabled ? '' : ' AND f.enabled=1 AND f.show_public=1';
  const { results } = await db.prepare(
    `SELECT f.*,COALESCE(v.value_text,'') value FROM board_fields f
     LEFT JOIN post_field_values v ON v.field_id=f.id AND v.post_id=?
     WHERE f.board_slug=?${filter} ORDER BY f.sort_order,f.created_at,f.id`,
  ).bind(postId, boardSlug).all<BoardFieldValue>();
  return results;
}

/**
 * Load the field definitions once and the values for the whole page once.
 * Public board lists used to issue one query per post, which made the request
 * cost grow with the page size.
 */
export async function getPostFieldValuesBatch(
  db: D1Database,
  postIds: number[],
  boardSlug: string,
  includeDisabled = true,
) {
  const ids = [...new Set(postIds.filter((id) => Number.isSafeInteger(id) && id > 0))];
  const filter = includeDisabled ? '' : ' AND f.enabled=1 AND f.show_public=1';
  const { results: fields } = await db.prepare(
    `SELECT f.* FROM board_fields f
     WHERE f.board_slug=?${filter} ORDER BY f.sort_order,f.created_at,f.id`,
  ).bind(boardSlug).all<BoardField>();
  const result = new Map<number, BoardFieldValue[]>();
  for (const id of ids) result.set(id, []);
  if (!ids.length || !fields.length) return result;
  const postPlaceholders = ids.map(() => '?').join(',');
  const fieldPlaceholders = fields.map(() => '?').join(',');
  const { results: values } = await db.prepare(
    `SELECT post_id,field_id,COALESCE(value_text,'') value
     FROM post_field_values
     WHERE post_id IN (${postPlaceholders}) AND field_id IN (${fieldPlaceholders})`,
  ).bind(...ids, ...fields.map((field) => field.id)).all<{ post_id: number; field_id: string; value: string }>();
  const valueMap = new Map(values.map((value) => [`${value.post_id}:${value.field_id}`, value.value]));
  for (const id of ids) {
    result.set(id, fields.map((field) => ({
      ...field,
      value: valueMap.get(`${id}:${field.id}`) ?? '',
    })));
  }
  return result;
}

export function fieldValueMap(values: Array<Pick<BoardFieldValue, 'field_key' | 'value'>>) {
  return Object.fromEntries(values.map((field) => [field.field_key, field.value]));
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return date.toISOString().slice(0, 10) === value;
}

function validHttpUrl(value: string) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function validatePostFieldValues(
  db: D1Database,
  boardSlug: string,
  raw: unknown,
) {
  const values = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const fields = await listBoardFields(db, boardSlug, false);
  const allowed = new Set(fields.map((field) => field.field_key));
  const unknown = Object.keys(values).filter((key) => !allowed.has(key));
  if (unknown.length) return { ok: false as const, message: `사용하지 않는 필드입니다: ${unknown[0]}` };
  const normalized: Record<string, string> = {};
  for (const field of fields) {
    const rawValue = values[field.field_key];
    const value = rawValue === undefined || rawValue === null ? '' : String(rawValue).trim();
    if (field.required && !value) return { ok: false as const, message: `${field.field_label}은(는) 필수입니다.` };
    if (value.length > (field.field_type === 'textarea' ? 20_000 : 500)) {
      return { ok: false as const, message: `${field.field_label}의 입력 길이를 확인해 주세요.` };
    }
    if (value) {
      if (field.field_type === 'number' && (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(value) || !Number.isFinite(Number(value)))) {
        return { ok: false as const, message: `${field.field_label}은(는) 숫자로 입력해 주세요.` };
      }
      if (field.field_type === 'date' && !validDate(value)) {
        return { ok: false as const, message: `${field.field_label}의 날짜를 확인해 주세요.` };
      }
      if (field.field_key === activityFieldKeys.externalUrl && !validHttpUrl(value)) {
        return { ok: false as const, message: `${field.field_label}은(는) http 또는 https 주소를 입력해 주세요.` };
      }
      if (field.field_type === 'select' && !fieldOptions(field).includes(value)) {
        return { ok: false as const, message: `${field.field_label}의 선택값을 확인해 주세요.` };
      }
    }
    if (value && field.field_type === 'url' && !validHttpUrl(value)) {
      return { ok: false as const, message: `${field.field_label}은(는) 올바른 http 또는 https 주소를 입력해 주세요.` };
    }
    if (value && field.field_type === 'video' && !videoEmbed(value)) {
      return { ok: false as const, message: `${field.field_label}은(는) 재생 가능한 YouTube 또는 Vimeo 영상의 https 주소를 입력해 주세요.` };
    }
    normalized[field.field_key] = value;
  }
  return { ok: true as const, fields, values: normalized };
}

export async function savePostFieldValues(db: D1Database, postId: number, boardSlug: string, values: Record<string, string>) {
  const fields = await listBoardFields(db, boardSlug, false);
  if (!fields.length) return;
  const now = Date.now();
  await db.batch(fields.map((field) => db.prepare(
    `INSERT INTO post_field_values(post_id,field_id,value_text,updated_at) VALUES(?,?,?,?)
     ON CONFLICT(post_id,field_id) DO UPDATE SET value_text=excluded.value_text,updated_at=excluded.updated_at`,
  ).bind(postId, field.id, values[field.field_key] ?? '', now)));
}

export async function snapshotPostFieldValues(db: D1Database, postId: number) {
  const revision = await db.prepare('SELECT MAX(revision_number) revision FROM post_revisions WHERE post_id=?').bind(postId).first<{ revision: number | null }>();
  if (!revision?.revision) return;
  await db.batch([
    db.prepare('DELETE FROM post_revision_field_values WHERE post_id=? AND revision_number=?').bind(postId, revision.revision),
    db.prepare(
      `INSERT INTO post_revision_field_values(post_id,revision_number,field_id,value_text)
       SELECT post_id,?,field_id,value_text FROM post_field_values WHERE post_id=?`,
    ).bind(revision.revision, postId),
  ]);
}

export async function restorePostFieldValues(db: D1Database, postId: number, revisionNumber: number) {
  const { results } = await db.prepare(
    'SELECT field_id,value_text FROM post_revision_field_values WHERE post_id=? AND revision_number=?',
  ).bind(postId, revisionNumber).all<{ field_id: string; value_text: string }>();
  await db.prepare('DELETE FROM post_field_values WHERE post_id=?').bind(postId).run();
  if (results.length) {
    await db.batch(results.map((value) => db.prepare(
      'INSERT INTO post_field_values(post_id,field_id,value_text,updated_at) VALUES(?,?,?,?)',
    ).bind(postId, value.field_id, value.value_text, Date.now())));
  }
}

export function newBoardFieldId() {
  return randomHex(16);
}
