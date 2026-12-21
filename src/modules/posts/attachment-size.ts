const BYTES_PER_MB = 1024 * 1024;

export const DEFAULT_ATTACHMENT_BYTES = 10 * BYTES_PER_MB;
export const MAX_ATTACHMENT_MB = 50;
export const MAX_ATTACHMENT_BYTES = MAX_ATTACHMENT_MB * BYTES_PER_MB;

/** Megabytes shown in the admin form, rounded to one decimal place. */
export function attachmentBytesToMb(bytes: number): number {
  return Math.round((bytes / BYTES_PER_MB) * 10) / 10;
}

/**
 * Resolves the attachment limit in bytes from admin input.
 * `max_attachment_mb` (admin form) wins over `max_attachment_bytes` (API compatibility).
 * Returns null for invalid input so callers can reject the request.
 */
export function resolveAttachmentBytes(data: Record<string, unknown>, currentBytes?: number | null): number | null {
  if (data.max_attachment_mb !== undefined) {
    const raw = data.max_attachment_mb;
    if (raw === null || (typeof raw === 'string' && raw.trim() === '')) return null;
    const mb = Number(raw);
    if (!Number.isFinite(mb) || mb < 0 || mb > MAX_ATTACHMENT_MB) return null;
    // Saving the unchanged displayed value must not silently rewrite an uneven stored limit.
    if (currentBytes != null && attachmentBytesToMb(currentBytes) === mb) return currentBytes;
    return Math.round(mb * BYTES_PER_MB);
  }
  const bytes = Number(data.max_attachment_bytes ?? currentBytes ?? DEFAULT_ATTACHMENT_BYTES);
  return Number.isInteger(bytes) && bytes >= 0 && bytes <= MAX_ATTACHMENT_BYTES ? bytes : null;
}
