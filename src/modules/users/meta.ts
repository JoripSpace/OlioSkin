import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';

export const userMetaFieldTypes = ['text', 'textarea', 'number', 'date', 'select'] as const;
export type UserMetaFieldType = (typeof userMetaFieldTypes)[number];
export type UserMetaTargetScope = 'member' | 'admin' | 'both';
export type UserMetaSubjectType = 'member' | 'admin';

export type UserMetaField = {
  id: string;
  field_key: string;
  field_label: string;
  field_type: UserMetaFieldType;
  target_scope: UserMetaTargetScope;
  show_on_registration: number;
  required_on_registration: number;
  options_json: string;
  description: string;
  placeholder: string;
  enabled: number;
  system_field: number;
  sort_order: number;
  created_at: number;
  updated_at: number;
  value_count?: number;
};

export type UserMetaValue = {
  field_id: string;
  field_key: string;
  field_label: string;
  field_type: UserMetaFieldType;
  target_scope: UserMetaTargetScope;
  enabled: number;
  system_field: number;
  value: string;
};

export type NormalizedUserMetaValue = {
  field: UserMetaField;
  value: string;
  valueText: string;
  valueNumber: number | null;
  valueDate: string | null;
  valueJson: string | null;
};

export type UserMetaValidation = {
  values: NormalizedUserMetaValue[];
  errors: string[];
};

export const userMetaFieldTypeLabels: Record<UserMetaFieldType, string> = {
  text: '한 줄 문자',
  textarea: '긴 글',
  number: '숫자',
  date: '날짜',
  select: '단일 선택',
};

export const userMetaTargetLabels: Record<UserMetaTargetScope, string> = {
  member: '회원',
  admin: '관리자',
  both: '회원·관리자',
};

export function fieldOptions(field: Pick<UserMetaField, 'options_json'>) {
  try {
    const value = JSON.parse(field.options_json || '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((option): option is string => typeof option === 'string' && option.trim().length > 0);
  } catch {
    return [];
  }
}

export function fieldAppliesTo(field: Pick<UserMetaField, 'target_scope'>, subjectType: UserMetaSubjectType) {
  return field.target_scope === subjectType || field.target_scope === 'both';
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function stringValue(raw: unknown) {
  if (Array.isArray(raw)) return typeof raw.at(-1) === 'string' ? String(raw.at(-1)) : '';
  return typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '';
}

export function normalizeUserMetaValues(
  fields: UserMetaField[],
  rawValues: Record<string, unknown>,
  requiredOnRegistration = false,
): UserMetaValidation {
  const values: NormalizedUserMetaValue[] = [];
  const errors: string[] = [];
  for (const field of fields) {
    if (!fieldAppliesTo(field, 'member') && !fieldAppliesTo(field, 'admin')) continue;
    const raw = stringValue(rawValues[field.field_key]);
    const value = raw.trim();
    const required = requiredOnRegistration && Boolean(field.required_on_registration) && Boolean(field.show_on_registration);
    if (!value) {
      if (required) errors.push(`${field.field_label}을(를) 입력해 주세요.`);
      continue;
    }
    const maxLength = field.field_type === 'textarea' ? 20_000 : 500;
    if (value.length > maxLength) {
      errors.push(`${field.field_label}의 입력 길이를 확인해 주세요.`);
      continue;
    }
    let valueNumber: number | null = null;
    let valueDate: string | null = null;
    let valueJson: string | null = null;
    if (field.field_type === 'number') {
      if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(value) || !Number.isFinite(Number(value))) {
        errors.push(`${field.field_label}은(는) 숫자로 입력해 주세요.`);
        continue;
      }
      valueNumber = Number(value);
    } else if (field.field_type === 'date') {
      if (!validDate(value)) {
        errors.push(`${field.field_label}의 날짜 형식을 확인해 주세요.`);
        continue;
      }
      valueDate = value;
    } else if (field.field_type === 'select') {
      if (!fieldOptions(field).includes(value)) {
        errors.push(`${field.field_label}의 선택값을 확인해 주세요.`);
        continue;
      }
    }
    values.push({ field, value, valueText: field.field_type === 'number' || field.field_type === 'date' ? '' : value, valueNumber, valueDate, valueJson });
  }
  return { values, errors };
}

export function rawUserMetaValues(data: Record<string, unknown>) {
  const result: Record<string, unknown> = {};
  const nested = data.values;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    Object.assign(result, nested as Record<string, unknown>);
  }
  for (const [key, value] of Object.entries(data)) {
    if (key.startsWith('meta_')) result[key.slice(5)] = value;
  }
  return result;
}

export function unknownUserMetaKeys(fields: UserMetaField[], rawValues: Record<string, unknown>) {
  const allowed = new Set(fields.map((field) => field.field_key));
  return Object.keys(rawValues).filter((key) => !allowed.has(key));
}

export async function listUserMetaFields(db: D1Database, includeDisabled = true) {
  const filter = includeDisabled ? '' : ' WHERE enabled=1';
  const { results } = await db.prepare(
    `SELECT f.*,
      (SELECT COUNT(*) FROM user_meta v WHERE v.field_id=f.id) value_count
     FROM user_meta_fields f${filter}
     ORDER BY f.sort_order,f.created_at,f.id`,
  ).all<UserMetaField>();
  return results;
}

export async function listRegistrationMetaFields(db: D1Database) {
  const { results } = await db.prepare(
    `SELECT * FROM user_meta_fields
     WHERE enabled=1 AND system_field=0
       AND show_on_registration=1
       AND target_scope IN ('member','both')
     ORDER BY sort_order,created_at,id`,
  ).all<UserMetaField>();
  return results;
}

export async function getUserMetaField(db: D1Database, fieldKey: string) {
  return db.prepare('SELECT * FROM user_meta_fields WHERE field_key=?').bind(fieldKey).first<UserMetaField>();
}

export async function readUserMeta(db: D1Database, subjectType: UserMetaSubjectType, subjectId: string, includeDisabled = true) {
  const enabledFilter = includeDisabled ? '' : ' AND f.enabled=1';
  const { results } = await db.prepare(
    `SELECT f.id AS field_id,f.field_key,f.field_label,f.field_type,f.target_scope,
      f.enabled,f.system_field,
      CASE f.field_type
        WHEN 'number' THEN COALESCE(CAST(v.value_number AS TEXT),'')
        WHEN 'date' THEN COALESCE(v.value_date,'')
        ELSE COALESCE(v.value_text,'')
      END AS value
     FROM user_meta_fields f
     LEFT JOIN user_meta v
       ON v.field_id=f.id AND v.subject_type=? AND v.subject_id=?
     WHERE (f.target_scope=? OR f.target_scope='both')${enabledFilter}
     ORDER BY f.sort_order,f.created_at,f.id`,
  ).bind(subjectType, subjectId, subjectType).all<UserMetaValue>();
  return results;
}

export async function readUserMetaMap(db: D1Database, subjectType: UserMetaSubjectType, subjectId: string) {
  const values = await readUserMeta(db, subjectType, subjectId, true);
  return Object.fromEntries(values.map((item) => [item.field_key, item.value]));
}

export function userMetaWriteStatements(
  db: D1Database,
  subjectType: UserMetaSubjectType,
  subjectId: string,
  fields: UserMetaField[],
  rawValues: Record<string, unknown>,
  requiredOnRegistration = false,
) {
  const applicable = fields.filter((field) => !field.system_field && field.enabled && fieldAppliesTo(field, subjectType));
  const validation = normalizeUserMetaValues(applicable, rawValues, requiredOnRegistration);
  const statements: D1PreparedStatement[] = [];
  const now = Date.now();
  for (const entry of validation.values) {
    statements.push(db.prepare(
      `INSERT INTO user_meta(subject_type,subject_id,field_id,value_text,value_number,value_date,value_json,updated_at)
       VALUES(?,?,?,?,?,?,?,?)
       ON CONFLICT(subject_type,subject_id,field_id) DO UPDATE SET
         value_text=excluded.value_text,value_number=excluded.value_number,
         value_date=excluded.value_date,value_json=excluded.value_json,updated_at=excluded.updated_at`,
    ).bind(subjectType, subjectId, entry.field.id, entry.valueText, entry.valueNumber, entry.valueDate, entry.valueJson, now));
  }
  for (const field of applicable) {
    if (Object.prototype.hasOwnProperty.call(rawValues, field.field_key) && !validation.values.some((entry) => entry.field.id === field.id)) {
      statements.push(db.prepare('DELETE FROM user_meta WHERE subject_type=? AND subject_id=? AND field_id=?').bind(subjectType, subjectId, field.id));
    }
  }
  return { validation, statements };
}

export function userMetaValueStatement(
  db: D1Database,
  subjectType: UserMetaSubjectType,
  subjectId: string,
  field: UserMetaField,
  value: string,
) {
  const normalized = normalizeUserMetaValues([field], { [field.field_key]: value }).values[0];
  if (!normalized) return db.prepare('DELETE FROM user_meta WHERE subject_type=? AND subject_id=? AND field_id=?').bind(subjectType, subjectId, field.id);
  return db.prepare(
    `INSERT INTO user_meta(subject_type,subject_id,field_id,value_text,value_number,value_date,value_json,updated_at)
     VALUES(?,?,?,?,?,?,?,?)
     ON CONFLICT(subject_type,subject_id,field_id) DO UPDATE SET
       value_text=excluded.value_text,value_number=excluded.value_number,
       value_date=excluded.value_date,value_json=excluded.value_json,updated_at=excluded.updated_at`,
  ).bind(subjectType, subjectId, field.id, normalized.valueText, normalized.valueNumber, normalized.valueDate, normalized.valueJson, Date.now());
}
