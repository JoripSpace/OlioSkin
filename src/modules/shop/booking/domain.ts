/** 예약 상품: 날짜·회차를 골라 예약하는 서비스 상품의 규칙 */
export type BookingMode = 'session' | 'daily';
export type RefundRule = { daysBefore: number; percent: number };
export type BookingSettings = { consentText: string; notice: string; cancelNotice?: string; refundRules: RefundRule[] };

export type BookingExtraField = { label: string; value: string };
export type BookingDetails = {
  deposit: number; duration_minutes: number | null; booking_mode: BookingMode; session_times: string; capacity: number;
  capacity_group: string; unit_label: string; min_quantity: number; max_quantity: number; weekdays: number;
  starts_on: string | null; ends_on: string | null; min_notice_hours: number; book_ahead_days: number;
  extra_fields_json: string;
};
/** 판매 상품 정보와 예약 정보를 합친 행 */
export type BookingProduct = BookingDetails & {
  id: string; slug: string; name: string; description: string; price: number; compare_at_price: number | null;
  status: string; image_key: string | null; tags_json: string; seo_title: string; seo_description: string; updated_at: number;
};
export type BookingClosure = { id: string; product_id: string | null; closed_on: string; session_time: string | null; note: string };

export const bookingSettingsKey = 'booking_settings';
export const defaultRefundRules: RefundRule[] = [
  { daysBefore: 4, percent: 100 }, { daysBefore: 3, percent: 80 }, { daysBefore: 2, percent: 70 },
  { daysBefore: 1, percent: 50 }, { daysBefore: 0, percent: 0 },
];
export const defaultBookingSettings: BookingSettings = { consentText: '', notice: '', cancelNotice: '', refundRules: defaultRefundRules };
export const bookingAttendanceLabels = { pending: '이용 전', attended: '이용 완료', no_show: '노쇼' } as const;
export type BookingAttendance = keyof typeof bookingAttendanceLabels;

const DAY_MS = 86_400_000;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isTime = (value: unknown): value is string => typeof value === 'string' && TIME.test(value);
export function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
export const isMonth = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

const integer = (value: unknown, min: number, max: number) => {
  const number = typeof value === 'string' && value.trim() ? Number(value) : value;
  return typeof number === 'number' && Number.isSafeInteger(number) && number >= min && number <= max ? number : null;
};

export function readRefundRules(input: unknown): RefundRule[] | null {
  if (!Array.isArray(input) || !input.length || input.length > 10) return null;
  const rules: RefundRule[] = [];
  for (const item of input) {
    const daysBefore = integer(item?.daysBefore, 0, 365), percent = integer(item?.percent, 0, 100);
    if (daysBefore === null || percent === null || rules.some(rule => rule.daysBefore === daysBefore)) return null;
    rules.push({ daysBefore, percent });
  }
  return rules.sort((a, b) => b.daysBefore - a.daysBefore);
}

// Some SQLite builds store the seeded refund rules as a JSON string instead of an array.
const storedJson = (value: unknown) => {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return null; }
};

export function readBookingSettings(input: unknown): BookingSettings | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const source = input as Record<string, unknown>;
  const text = (key: string, max: number) => {
    const value = source[key] ?? '';
    return typeof value === 'string' && value.trim().length <= max ? value.trim() : null;
  };
  const consentText = text('consentText', 5000), notice = text('notice', 3000), cancelNotice = text('cancelNotice', 1000), refundRules = readRefundRules(storedJson(source.refundRules));
  return consentText === null || notice === null || cancelNotice === null || !refundRules ? null : { consentText, notice, cancelNotice, refundRules };
}

export function parseStoredBookingSettings(value: string | null | undefined): BookingSettings {
  if (!value) return defaultBookingSettings;
  try {
    return readBookingSettings(JSON.parse(value)) ?? defaultBookingSettings;
  } catch {
    return defaultBookingSettings;
  }
}

export function sessionTimes(details: Pick<BookingDetails, 'booking_mode' | 'session_times'>): string[] {
  if (details.booking_mode === 'daily') return [''];
  try {
    const times = JSON.parse(details.session_times);
    return Array.isArray(times) ? times.filter(isTime).sort() : [];
  } catch {
    return [];
  }
}

export function parseExtraFields(raw: string | null | undefined): BookingExtraField[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const fields: BookingExtraField[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const label = typeof item.label === 'string' ? item.label.trim() : '';
      const value = typeof item.value === 'string' ? item.value.trim() : '';
      if (label && value && label.length <= 40 && value.length <= 300) fields.push({ label, value });
      if (fields.length >= 20) break;
    }
    return fields;
  } catch {
    return [];
  }
}

export function readExtraFields(input: unknown): BookingExtraField[] | null {
  if (input === undefined || input === null || input === '') return [];
  let parsed: unknown = input;
  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(parsed) || parsed.length > 20) return null;
  const fields: BookingExtraField[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') return null;
    const record = item as Record<string, unknown>;
    const label = typeof record.label === 'string' ? record.label.trim() : '';
    const value = typeof record.value === 'string' ? record.value.trim() : '';
    if (!label && !value) continue;
    if (!label || !value || label.length > 40 || value.length > 300) return null;
    fields.push({ label, value });
  }
  return fields;
}

/**
 * 상품 등록·수정 폼의 booking_* 값을 읽는다. 요일은 편집 화면이 같은 이름의 값을 하나로 합치므로
 * booking_weekday_0 ~ booking_weekday_6 처럼 요일마다 따로 받는다.
 */
export function readBookingDetails(source: Record<string, unknown>, price: number): BookingDetails | null {
  const text = (key: string) => typeof source[key] === 'string' ? (source[key] as string).trim() : '';
  const mode = text('booking_mode') === 'daily' ? 'daily' : text('booking_mode') === 'session' ? 'session' : null;
  const times = [...new Set(text('booking_session_times').split(/[\s,]+/).filter(Boolean))].sort();
  const deposit = integer(text('booking_deposit') || '0', 0, 100_000_000);
  const durationText = text('booking_duration_minutes'), duration = durationText ? integer(durationText, 1, 1440) : null;
  const capacity = integer(text('booking_capacity'), 1, 10_000);
  const minQuantity = integer(text('booking_min_quantity') || '1', 1, 10_000), maxQuantity = integer(text('booking_max_quantity') || '10', 1, 10_000);
  const notice = integer(text('booking_min_notice_hours') || '0', 0, 8760), ahead = integer(text('booking_book_ahead_days') || '60', 1, 730);
  const group = text('booking_capacity_group'), unit = text('booking_unit_label') || '명';
  const startsOn = text('booking_starts_on') || null, endsOn = text('booking_ends_on') || null;
  const extraFields = readExtraFields(source.booking_extra_fields);
  let weekdays = 0;
  for (let day = 0; day < 7; day += 1) if (['1', 'on', 'true'].includes(text('booking_weekday_' + day))) weekdays |= 1 << day;
  if (!mode || deposit === null || deposit > price || (durationText && duration === null) || capacity === null || minQuantity === null
    || maxQuantity === null || minQuantity > maxQuantity || notice === null || ahead === null || weekdays < 1 || extraFields === null
    || (group && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(group)) || group.length > 40 || unit.length > 10 || /[<>"']/.test(unit)
    || (startsOn !== null && !isDate(startsOn)) || (endsOn !== null && !isDate(endsOn)) || (startsOn && endsOn && startsOn > endsOn)) return null;
  if (mode === 'session' && (!times.length || times.length > 24 || !times.every(isTime))) return null;
  return {
    deposit, duration_minutes: duration, booking_mode: mode, session_times: JSON.stringify(mode === 'session' ? times : []),
    capacity, capacity_group: group, unit_label: unit, min_quantity: minQuantity, max_quantity: maxQuantity, weekdays,
    starts_on: startsOn, ends_on: endsOn, min_notice_hours: notice, book_ahead_days: ahead,
    extra_fields_json: JSON.stringify(extraFields),
  };
}

/** 한국 표준시(KST) 기준 날짜·시각 */
export const kstDate = (now: number) => new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
export const slotStartsAt = (date: string, time: string) => Date.parse(`${date}T${time || '00:00'}:00+09:00`);
export const addDays = (date: string, days: number) => new Date(Date.parse(date + 'T00:00:00Z') + days * DAY_MS).toISOString().slice(0, 10);
export function monthDays(month: string) {
  const days: string[] = [];
  for (let date = month + '-01'; date.startsWith(month); date = addDays(date, 1)) days.push(date);
  return days;
}
const weekday = (date: string) => new Date(date + 'T00:00:00Z').getUTCDay();

export type SlotState = 'open' | 'full' | 'closed' | 'unavailable';
export type SlotAvailability = { time: string; capacity: number; booked: number; remaining: number; state: SlotState };
export type DayAvailability = { date: string; state: SlotState; slots: SlotAvailability[] };

/** Separate the date restrictions from the session cutoff, so the admin can explain both. */
export function bookingDayRestriction(product: BookingProduct, date: string, today?: string) {
  if (product.status !== 'active') return '판매 중지';
  if (product.starts_on && date < product.starts_on) return '운영 시작 전';
  if (product.ends_on && date > product.ends_on) return '운영 종료';
  if (!(product.weekdays & (1 << weekday(date)))) return '운영 요일 아님';
  if (!today) return null;
  if (date < today) return '지난 날짜';
  if (date > addDays(today, product.book_ahead_days)) return '예약 오픈 전';
  return null;
}

/** 날짜·회차별 예약 가능 여부. booked 는 `${date} ${time}` → 예약 수량 */
export function dayAvailability(product: BookingProduct, date: string, booked: ReadonlyMap<string, number>, closures: readonly BookingClosure[], now: number): DayAvailability {
  const dayOpen = !bookingDayRestriction(product, date, kstDate(now));
  const matches = (item: BookingClosure) => item.closed_on === date && (item.product_id === null || item.product_id === product.id);
  const closedDay = closures.some(item => matches(item) && item.session_time === null);
  const slots = sessionTimes(product).map<SlotAvailability>(time => {
    const count = booked.get(`${date} ${time}`) ?? 0, remaining = Math.max(0, product.capacity - count);
    const closed = closedDay || closures.some(item => matches(item) && time !== '' && item.session_time === time);
    const tooSoon = slotStartsAt(date, time) < now + product.min_notice_hours * 3_600_000;
    const state: SlotState = !dayOpen || tooSoon ? 'unavailable' : closed ? 'closed' : remaining < product.min_quantity ? 'full' : 'open';
    return { time, capacity: product.capacity, booked: count, remaining, state };
  });
  const state: SlotState = slots.some(slot => slot.state === 'open') ? 'open'
    : !dayOpen || slots.every(slot => slot.state === 'unavailable') ? 'unavailable'
      : closedDay || slots.every(slot => slot.state === 'closed' || slot.state === 'unavailable') ? 'closed' : 'full';
  return { date, state, slots };
}

/** 이용일 기준 남은 일수로 예약금 환불 비율을 정한다. */
export function refundPercent(rules: readonly RefundRule[], visitDate: string, now: number) {
  const daysBefore = Math.round((Date.parse(visitDate + 'T00:00:00Z') - Date.parse(kstDate(now) + 'T00:00:00Z')) / DAY_MS);
  return [...rules].sort((a, b) => b.daysBefore - a.daysBefore).find(rule => daysBefore >= rule.daysBefore)?.percent ?? 0;
}

export const normalizePhone = (value: string) => value.replace(/\D/g, '');
export const isPhone = (value: unknown): value is string => typeof value === 'string' && /^[+\d() .-]{8,30}$/.test(value.trim()) && normalizePhone(value).length >= 9;
