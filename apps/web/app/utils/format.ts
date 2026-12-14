const monthYearFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const fullDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Ho_Chi_Minh',
});

/**
 * Format an ISO timestamp into a deterministic UTC `Mon YYYY` label for SSR/CSR hydration safety.
 */
export function formatMonthYear(iso: string | null | undefined): string {
  if (!iso) return '';
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  return monthYearFormatter.format(new Date(time));
}

/**
 * Format an ISO timestamp into a deterministic UTC `Mon DD, YYYY` label for articles.
 */
export function formatFullDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  return fullDateFormatter.format(new Date(time));
}

/**
 * Format a date range such as `Jan 2024 – Present` or `Mar 2022 – Nov 2023`.
 */
export function formatDateRange(
  startDate: string,
  endDate: string | null,
  isCurrent: boolean,
): string {
  const startLabel = formatMonthYear(startDate) || 'Unknown';
  if (isCurrent) {
    return `${startLabel} – Present`;
  }
  const endLabel = formatMonthYear(endDate);
  return endLabel ? `${startLabel} – ${endLabel}` : startLabel;
}

/**
 * Format a deterministic UTC duration label (e.g., `1 yr 2 mos`, `8 mos`, or `Current Role`)
 * without `Date.now()` so SSR and CSR render identically.
 */
export function formatDuration(
  startDate: string,
  endDate: string | null,
  isCurrent: boolean,
): string {
  if (isCurrent || !endDate) {
    return 'Current Role';
  }
  const startMs = Date.parse(startDate);
  const endMs = Date.parse(endDate);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return '';
  }

  const start = new Date(startMs);
  const end = new Date(endMs);
  const rawMonths =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - start.getUTCMonth()) +
    1;
  const totalMonths = Math.max(1, rawMonths);
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  const parts: string[] = [];
  if (years > 0) {
    parts.push(`${years} ${years === 1 ? 'yr' : 'yrs'}`);
  }
  if (months > 0) {
    parts.push(`${months} ${months === 1 ? 'mo' : 'mos'}`);
  }
  return parts.join(' ');
}

/**
 * Format an ISO timestamp into a deterministic Vietnam time (`Asia/Ho_Chi_Minh`, `GMT+7`)
 * date-time string for SSR/CSR hydration safety.
 */
export function formatDateTime(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return iso;
  return `${dateTimeFormatter.format(new Date(time))} GMT+7`;
}

/**
 * Convert an ISO timestamp into `YYYY-MM-DD` for `<input type="date">`.
 */
export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

/**
 * Convert a `YYYY-MM-DD` input string into an ISO midnight UTC timestamp or `null`.
 */
export function toIsoDateOrNull(dateStr: string | null | undefined): string | null {
  const trimmed = (dateStr ?? '').trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T00:00:00.000Z`;
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

/**
 * Convert arbitrary text into lowercase kebab-case matching `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
 */
export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Parse newline-separated textarea lines into trimmed non-empty strings.
 */
export function parseLineList(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Parse comma-separated tag text into trimmed non-empty unique-preserving strings.
 */
export function parseCommaList(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Percentage (0–100, rounded) of items whose status is `PUBLISHED`.
 */
export function publishRatioOf(items: readonly { status: string }[] | null | undefined): number {
  const list = items ?? [];
  if (list.length === 0) return 0;
  const published = list.filter((item) => item.status === 'PUBLISHED').length;
  return Math.round((published / list.length) * 100);
}

const INITIALS_STOP_WORDS = new Set(['of', 'the', 'and', 'for', 'at', 'in', '&', '-']);

/**
 * Up to three uppercase initials from a name, skipping filler words
 * (e.g. "University of Science" → "US"). Used as a logo fallback monogram.
 */
export function getInitials(name: string, max = 3): string {
  const words = name
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((word) => word && !INITIALS_STOP_WORDS.has(word.toLowerCase()));
  return words
    .slice(0, max)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}
