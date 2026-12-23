import { DHAKA_TIMEZONE } from '@/lib/formatDate';

export interface TrainingCatalogItem {
  title: string;
  description: string;
}

export const CUSTOM_TRAINING_VALUE = '__CUSTOM__';

/**
 * Fixed training curriculum catalog with auto-fill descriptions & objectives.
 */
export const TRAINING_CATALOG: TrainingCatalogItem[] = [
  {
    title: 'New Joiner Induction',
    description:
      'New Joiner Induction: Company rules, safety, benefits, and policies.',
  },
  {
    title: 'Company Policy Awareness',
    description:
      'Labor Law: Work hours, overtime, leave, pay, and bonuses.',
  },
  {
    title: 'Fire Safety Training',
    description:
      'First Aid: Basic care and life-saving help in an emergency.',
  },
  {
    title: 'Hazard Identification & Risk Assessment',
    description:
      'Hazard Identification & Risk Assessment: Finding dangers early and checking how risky they are.',
  },
  {
    title: 'Quality Awareness Management',
    description:
      'Q.M.S: Fewer defects, getting it right the first time, following SOPs, and basic checks.',
  },
  {
    title: 'Machine Maintenance',
    description:
      'Machine Maintenance: Basic upkeep and operator checks on machines.',
  },
  {
    title: 'On-the-Job Training (OJT)',
    description:
      'On-the-Job Training (OJT): Skill charts, learning multiple tasks, and hands-on training.',
  },
  {
    title: 'Teamwork, Communication, Productivity & Conflict Resolution',
    description:
      'Working together with respect and clear communication, staying disciplined and focused on output, and resolving workplace disagreements calmly and positively.',
  },
  {
    title: 'Disciplinary Procedure & Grievance Handling',
    description:
      'Disciplinary Procedure & Misconduct Management: Show cause, enquiry, and documentation.',
  },
  {
    title:
      'Worker Welfare Facilities & Entitlements (Drinking Water, Hygiene & Sanitation)',
    description:
      'Awareness of workplace welfare facilities, drinking water, sanitation, washing facilities, rest areas, and access to available support.',
  },
];

export function findCatalogItemByTitle(
  title?: string | null
): TrainingCatalogItem | undefined {
  const clean = (title || '').trim().toLowerCase();
  if (!clean) return undefined;
  return TRAINING_CATALOG.find((item) => item.title.toLowerCase() === clean);
}

/**
 * Parses a datetime-local value (e.g. "2026-12-23T09:30") as Asia/Dhaka (UTC+06:00).
 * Falls back gracefully for full ISO strings containing Z or timezone offset.
 */
export function parseDhakaDateTimeInput(
  raw: string | null | undefined
): Date | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  // Already has explicit timezone offset or Z
  if (/[zZ]$/.test(trimmed) || /[+-]\d{2}:\d{2}$/.test(trimmed)) {
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
  }

  // Standard HTML datetime-local: YYYY-MM-DDTHH:mm(:ss)?
  const match = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/
  );
  if (match) {
    const seconds = match[6] || '00';
    const isoDhaka = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${seconds}+06:00`;
    const d = new Date(isoDhaka);
    return isNaN(d.getTime()) ? null : d;
  }

  const fallback = new Date(trimmed);
  return isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Formats a Date or ISO string to "YYYY-MM-DDTHH:mm" in Asia/Dhaka timezone
 * for pre-filling HTML `<input type="datetime-local" />`.
 */
export function formatToDhakaDateTimeInput(
  dateInput: string | Date | null | undefined
): string {
  if (!dateInput) return '';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return '';

  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: DHAKA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    let hour = get('hour');
    if (hour === '24') hour = '00';
    const minute = get('minute');
    if (year && month && day && hour && minute) {
      return `${year}-${month}-${day}T${hour}:${minute}`;
    }
  } catch {
    // Fallback below
  }

  const dhaka = new Date(d.getTime() + 6 * 60 * 60 * 1000);
  return dhaka.toISOString().slice(0, 16);
}

/**
 * Calculates exact training duration in hours (rounded to 2 decimal places).
 */
export function calculateDurationHours(
  startDate: Date | string | null | undefined,
  endDate: Date | string | null | undefined
): number {
  if (!startDate || !endDate) return 0;
  const start = startDate instanceof Date ? startDate : new Date(startDate);
  const end = endDate instanceof Date ? endDate : new Date(endDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs <= 0) return 0;
  return Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100;
}

/**
 * Formats hours like 2.5 -> "2 hrs 30 min", 1 -> "1 hr", 0.75 -> "45 min".
 */
export function formatDurationLabel(hours: number | null | undefined): string {
  const safeHours = Number(hours) || 0;
  if (safeHours <= 0) return '—';
  const totalMinutes = Math.round(safeHours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min`;
  const hText = `${h} ${h === 1 ? 'hr' : 'hrs'}`;
  return m === 0 ? hText : `${hText} ${m} min`;
}

/**
 * Returns formatted time-only string in Asia/Dhaka, e.g. "09:30 AM".
 */
export function formatDhakaTime(
  dateInput: Date | string | null | undefined
): string {
  if (!dateInput) return '';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return '';

  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: DHAKA_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).formatToParts(d);
    const rawHour = parseInt(parts.find((p) => p.type === 'hour')?.value || '12', 10);
    const hour = String(Number.isNaN(rawHour) ? 12 : rawHour === 0 ? 12 : rawHour).padStart(2, '0');
    const minute = (parts.find((p) => p.type === 'minute')?.value || '00').padStart(2, '0');
    const ampm = (parts.find((p) => p.type === 'dayPeriod')?.value || 'AM').toUpperCase();
    return `${hour}:${minute} ${ampm}`;
  } catch {
    const dhaka = new Date(d.getTime() + 6 * 60 * 60 * 1000);
    let hours = dhaka.getUTCHours();
    const minutes = String(dhaka.getUTCMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  }
}

/**
 * Returns UTC range covering an entire Dhaka calendar month (1..12) or year.
 */
export function getDhakaReportDateRange(
  mode: 'monthly' | 'yearly',
  year: number,
  month?: number
): { start: Date; end: Date } {
  if (mode === 'monthly' && month && month >= 1 && month <= 12) {
    const mm = String(month).padStart(2, '0');
    const start = new Date(`${year}-${mm}-01T00:00:00+06:00`);
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextMm = String(nextMonth).padStart(2, '0');
    const end = new Date(`${nextYear}-${nextMm}-01T00:00:00+06:00`);
    return { start, end };
  }
  const start = new Date(`${year}-01-01T00:00:00+06:00`);
  const end = new Date(`${year + 1}-01-01T00:00:00+06:00`);
  return { start, end };
}

export function getDhakaMonthIndex(dateInput: Date | string): number {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return 0;
  try {
    const m = new Intl.DateTimeFormat('en-GB', {
      timeZone: DHAKA_TIMEZONE,
      month: 'numeric',
    }).format(d);
    const num = Number(m);
    if (num >= 1 && num <= 12) return num - 1;
  } catch {
    // Fallback
  }
  return new Date(d.getTime() + 6 * 60 * 60 * 1000).getUTCMonth();
}

export const REPORT_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function getCurrentDhakaYearMonth(): { year: number; month: number } {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: DHAKA_TIMEZONE,
      year: 'numeric',
      month: 'numeric',
    }).formatToParts(now);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    if (year > 2000 && month >= 1 && month <= 12) {
      return { year, month };
    }
  } catch {
    // Fallback
  }
  const dhaka = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  return { year: dhaka.getUTCFullYear(), month: dhaka.getUTCMonth() + 1 };
}

/**
 * Splits a raw string of comma, semicolon, pipe, space, or newline separated employee IDs
 * into a deduplicated array preserving original casing of the first occurrence.
 */
export function parsePendingWorkerIdList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of String(raw).split(/[,;|\s\n\r]+/)) {
    const clean = part.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

/**
 * Normalizes a workerId for loose matching (lowercase + stripped leading zeros).
 */
export function normalizeWorkerCode(code: string): string {
  const lower = String(code || '').trim().toLowerCase();
  return lower.replace(/^0+/, '') || lower;
}
