export type EnrollmentPeriod = { status: string; starts_at: number | null; expires_at: number | null; has_access?: number; next_start?:number|null };

export function enrollmentState(enrollment: EnrollmentPeriod | null, now = Date.now()) {
  if (!enrollment) return 'none';
  if (!['active','completed'].includes(enrollment.status)) return 'cancelled';
  if (enrollment.has_access===0) return enrollment.next_start ? 'scheduled' : 'expired';
  if (enrollment.starts_at !== null && enrollment.starts_at > now) return 'scheduled';
  if (enrollment.expires_at !== null && enrollment.expires_at <= now) return 'expired';
  return enrollment.status;
}

export function canLearn(enrollment: EnrollmentPeriod | null, now = Date.now()) {
  return ['active','completed'].includes(enrollmentState(enrollment,now));
}

export function periodInput(starts: unknown, expires: unknown) {
  const parse = (value: unknown) => {
    if (value === '' || value === null || value === undefined) return null;
    const time = typeof value === 'number' ? value : typeof value === 'string' ? Date.parse(value) : NaN;
    return Number.isSafeInteger(time) && time >= 0 && time <= 8_640_000_000_000_000 ? time : NaN;
  };
  const startsAt=parse(starts),expiresAt=parse(expires);
  if (Number.isNaN(startsAt) || Number.isNaN(expiresAt) || (startsAt !== null && expiresAt !== null && expiresAt <= startsAt)) return null;
  return {startsAt,expiresAt};
}
