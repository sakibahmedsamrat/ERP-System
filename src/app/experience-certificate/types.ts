import { parseFlexibleDate, DHAKA_TIMEZONE } from '@/lib/formatDate';

export type GenderPronounKey = 'male' | 'female' | 'neutral';

export interface PronounSet {
  subject: string; // He / She / They
  subjectLower: string; // he / she / they
  possessive: string; // his / her / their
  possessiveCap: string; // His / Her / Their
  object: string; // him / her / them
}

export interface ExperienceCertificateData {
  refLabel: string;
  refNo: string;
  dateLabel: string;
  certificateDate: string; // e.g. "19 December 2026"
  title: string;
  // Employee & Employment fields
  name: string;
  workerId: string;
  designation: string;
  articleOverride?: string; // "" = auto ("a" / "an")
  department: string;
  companyName: string;
  startDate: string; // e.g. "June 14, 2026"
  endDate: string; // e.g. "December 14, 2026"
  employmentStatusVerb: string; // default "was employed"
  gender: GenderPronounKey;
  // Optional freeform custom paragraph overrides (leave empty to auto-build from structured fields)
  useCustomBody?: boolean;
  customParagraph1?: string;
  customParagraph2?: string;
  customParagraph3?: string;
  // Signatory
  signatoryName: string;
  signatoryTitle: string;
  signatoryDepartment: string;
  signatoryOrg: string;
  // Status & Print Settings
  status: 'ISSUED' | 'DRAFT';
  padTopMargin: number; // mm (blank top area for official pad)
  showCompanyHeader?: boolean; // toggle MEP logo & company header
  headerCompanyName?: string; // optional override for letterhead company name
}

const MONTH_NAMES = [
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

function getDhakaCalendarParts(dateInput?: string | Date | null): {
  day: number;
  monthIndex: number;
  year: number;
} {
  const baseDate =
    (dateInput ? parseFlexibleDate(dateInput) : null) || new Date();

  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: DHAKA_TIMEZONE,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(baseDate);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    if (
      Number.isFinite(day) &&
      Number.isFinite(month) &&
      month >= 1 &&
      month <= 12 &&
      Number.isFinite(year)
    ) {
      return { day, monthIndex: month - 1, year };
    }
  } catch {
    // Fallback to UTC+6 arithmetic (Asia/Dhaka has no DST)
  }

  const dhaka = new Date(baseDate.getTime() + 6 * 60 * 60 * 1000);
  return {
    day: dhaka.getUTCDate(),
    monthIndex: dhaka.getUTCMonth(),
    year: dhaka.getUTCFullYear(),
  };
}

/**
 * Formats date like "14 December 2026" (matching the top-right Date in the PDF).
 */
export function formatCertificateHeaderDate(
  dateInput?: string | Date | null
): string {
  const { day, monthIndex, year } = getDhakaCalendarParts(dateInput);
  return `${day} ${MONTH_NAMES[monthIndex]} ${year}`;
}

/**
 * Formats date like "June 14, 2026" (matching the body paragraph dates in the PDF).
 */
export function formatCertificateBodyDate(
  dateInput?: string | Date | null
): string {
  const { day, monthIndex, year } = getDhakaCalendarParts(dateInput);
  return `${MONTH_NAMES[monthIndex]} ${day}, ${year}`;
}

export function getCurrentDhakaYear(): number {
  return getDhakaCalendarParts().year;
}

/**
 * Determines "a" vs "an" for an English designation title.
 */
export function getIndefiniteArticle(
  designation?: string | null,
  override?: string | null
): string {
  const cleanOverride = (override || '').trim();
  if (cleanOverride) return cleanOverride;

  const clean = (designation || '').trim();
  if (!clean) return 'a';

  // Common vowel-sound acronyms & silent-H exceptions
  if (/^(hr|it|mis|mto|hse|honest|hour|heir)/i.test(clean)) return 'an';
  // Common consonant-sound vowel-initial words
  if (/^(uni|use|eu|one)/i.test(clean)) return 'a';
  if (/^[aeiou]/i.test(clean)) return 'an';
  return 'a';
}

export function detectGenderFromWorker(
  gender?: string | null
): GenderPronounKey {
  const g = (gender || '').trim().toLowerCase();
  if (g === 'female' || g === 'f' || g === 'woman') return 'female';
  if (g === 'other' || g === 'neutral' || g === 'non-binary') return 'neutral';
  return 'male';
}

export function getPronouns(gender: GenderPronounKey): PronounSet {
  if (gender === 'female') {
    return {
      subject: 'She',
      subjectLower: 'she',
      possessive: 'her',
      possessiveCap: 'Her',
      object: 'her',
    };
  }
  if (gender === 'neutral') {
    return {
      subject: 'They',
      subjectLower: 'they',
      possessive: 'their',
      possessiveCap: 'Their',
      object: 'them',
    };
  }
  return {
    subject: 'He',
    subjectLower: 'he',
    possessive: 'his',
    possessiveCap: 'His',
    object: 'him',
  };
}

export function cleanDepartmentName(department?: string | null): string {
  const clean = (department || '').trim();
  if (!clean) return '';
  return clean.replace(/\s+department\.?$/i, '').trim();
}

export function cleanCompanyDisplayName(companyName?: string | null): string {
  const clean = (companyName || '').trim();
  if (!clean) return 'MEP Group';
  return clean;
}

export function buildExperienceParagraphs(data: ExperienceCertificateData): {
  p1Text: string;
  p2Text: string;
  p3Text: string;
} {
  const p = getPronouns(data.gender || 'male');
  const displayName = (data.name || '').trim() || '[Employee Name]';
  const company = cleanCompanyDisplayName(data.companyName);
  const designation = (data.designation || '').trim() || '[Designation]';
  const article = getIndefiniteArticle(designation, data.articleOverride);
  const dept = cleanDepartmentName(data.department) || '[Department]';
  const verb = (data.employmentStatusVerb || '').trim() || 'was employed';
  const start = (data.startDate || '').trim() || '[Start Date]';
  const end = (data.endDate || '').trim() || '[End Date]';
  const empId = (data.workerId || '').trim() || '[ID]';

  const p1Text = `This is to certify that ${displayName} ${verb} at ${company} as ${article} ${designation} in the ${dept} Department since ${start}, till ${end}. ${p.possessiveCap} Employee ID is ${empId}.`;
  const p2Text =
    data.gender === 'neutral'
      ? `Throughout ${p.possessive} tenure with us, ${displayName} demonstrated professionalism, extensive knowledge in ${p.possessive} field, and a strong work ethic. ${p.subject} maintained a good rapport with ${p.possessive} colleagues, consistently displaying politeness and friendliness toward all members of the company.`
      : `Throughout ${p.possessive} tenure with us, ${displayName} demonstrated professionalism, extensive knowledge in ${p.possessive} field, and a strong work ethic. ${p.subject} maintained a good rapport with ${p.possessive} colleagues, consistently displaying politeness and friendliness toward all members of the company.`;
  const p3Text = `We wish ${p.object} continued success in all ${p.possessive} future endeavors.`;

  return { p1Text, p2Text, p3Text };
}

export function createInitialExperienceCertificateData(): ExperienceCertificateData {
  const year = getCurrentDhakaYear();
  return {
    refLabel: 'Ref:',
    refNo: `MEP/HR/${year}/ `,
    dateLabel: 'Date:',
    certificateDate: formatCertificateHeaderDate(),
    title: 'To Whom It May Concern',
    name: '',
    workerId: '',
    designation: '',
    articleOverride: '',
    department: '',
    companyName: 'MEP Group',
    startDate: '',
    endDate: formatCertificateBodyDate(),
    employmentStatusVerb: 'was employed',
    gender: 'male',
    useCustomBody: false,
    customParagraph1: '',
    customParagraph2: '',
    customParagraph3: '',
    signatoryName: 'Sajjad Hossen',
    signatoryTitle: 'Sr. Deputy Manager',
    signatoryDepartment: 'HR & Admin',
    signatoryOrg: 'MEP Group.',
    status: 'ISSUED',
    padTopMargin: 34,
    showCompanyHeader: false,
    headerCompanyName: 'MEP Group',
  };
}

export function normalizeExperienceCertificateData(
  raw: any
): ExperienceCertificateData {
  const defaults = createInitialExperienceCertificateData();
  if (!raw || typeof raw !== 'object') return defaults;
  const src =
    raw.formData && typeof raw.formData === 'object' ? raw.formData : raw;

  const gender: GenderPronounKey =
    src.gender === 'female' || src.gender === 'neutral' ? src.gender : 'male';

  return {
    ...defaults,
    ...src,
    gender,
    status: src.status === 'DRAFT' ? 'DRAFT' : 'ISSUED',
    padTopMargin:
      typeof src.padTopMargin === 'number' && !Number.isNaN(src.padTopMargin)
        ? src.padTopMargin
        : defaults.padTopMargin,
    showCompanyHeader: Boolean(src.showCompanyHeader),
    useCustomBody: Boolean(src.useCustomBody),
  };
}
