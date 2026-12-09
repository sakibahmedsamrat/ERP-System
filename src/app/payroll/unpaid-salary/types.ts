import { numberToWords } from '@/lib/formatDate';

export interface UnpaidSalaryRow {
  id: string;
  label: string;
  count: string;
  amount: number;
  amountText?: string;
  type: 'addition' | 'deduction';
  remarks: string;
}

export interface UnpaidSalarySignatureBlock {
  line1: string;
  line2: string;
}

export interface UnpaidSalaryData {
  refLabel: string;
  refNo: string;
  dateLabel: string;
  date: string;
  salaryMonth: string;
  salaryMonthFull: string;
  title: string;
  introText: string;
  // Employee details
  name: string;
  workerId: string;
  designation: string;
  department: string;
  section: string;
  subSection: string;
  salary: string;
  basicSalary: string;
  companyPrefix: string;
  companyName: string;
  companySuffix: string;
  // Table headers & rows
  colSl: string;
  colLegend: string;
  colCount: string;
  colAmount: string;
  colRemarks: string;
  totalLabel: string;
  rows: UnpaidSalaryRow[];
  manualTotal?: string;
  // Summary & Bank
  inWordsLabel: string;
  inWords: string;
  isInWordsManual?: boolean;
  bankAccountLabel: string;
  bankAccountNo: string;
  // Receipt & Signatures
  declarationText: string;
  employeeSignatureLabel: string;
  approvals: [
    UnpaidSalarySignatureBlock,
    UnpaidSalarySignatureBlock,
    UnpaidSalarySignatureBlock,
    UnpaidSalarySignatureBlock
  ];
  status: 'PENDING' | 'APPROVED' | 'PAID';
  padTopMargin: number;
  showCompanyHeader?: boolean;
}

export function getDefaultTodaySlashDate(): string {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const dd = parts.find((p) => p.type === 'day')?.value;
    const mm = parts.find((p) => p.type === 'month')?.value;
    const yyyy = parts.find((p) => p.type === 'year')?.value;
    if (dd && mm && yyyy) return `${dd}/${mm}/${yyyy}`;
  } catch {
    // fallback below
  }
  const dhaka = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const dd = String(dhaka.getUTCDate()).padStart(2, '0');
  const mm = String(dhaka.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = dhaka.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatMonthShort(monthFull: string): string {
  const clean = (monthFull || '').trim();
  const match = clean.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return clean || "November'26";
  return `${match[1]}'${match[2].slice(-2)}`;
}

export function createDefaultUnpaidSalaryRows(
  monthFull: string = 'November 2026'
): UnpaidSalaryRow[] {
  return [
    {
      id: 'row-salary',
      label: `${monthFull} Salary`,
      count: '26 Days',
      amount: 0,
      type: 'addition',
      remarks: '',
    },
    {
      id: 'row-ot',
      label: 'OT',
      count: '88 Hours',
      amount: 0,
      type: 'addition',
      remarks: '',
    },
    {
      id: 'row-att-bonus',
      label: 'Attendance Bonus',
      count: '',
      amount: 0,
      type: 'addition',
      remarks: '',
    },
    {
      id: 'row-night-att-bonus',
      label: 'Night Att. Bonus',
      count: '',
      amount: 0,
      type: 'addition',
      remarks: '',
    },
    {
      id: 'row-night-bill',
      label: 'Night Bill',
      count: '',
      amount: 0,
      type: 'addition',
      remarks: '',
    },
    {
      id: 'row-risk-allowance',
      label: 'Risk Allowance',
      count: '',
      amount: 0,
      type: 'addition',
      remarks: '',
    },
    {
      id: 'row-tiffin-bill',
      label: 'Tiffin Bill',
      count: '',
      amount: 0,
      type: 'addition',
      remarks: '',
    },
    {
      id: 'row-pf',
      label: 'PF (-)',
      count: '',
      amount: 0,
      type: 'deduction',
      remarks: '',
    },
    {
      id: 'row-late-early',
      label: 'Late & Early Min (-)',
      count: '',
      amount: 0,
      type: 'deduction',
      remarks: '',
    },
    {
      id: 'row-other-deduction',
      label: 'Other Deduction',
      count: '',
      amount: 0,
      type: 'deduction',
      remarks: '',
    },
  ];
}

export function computeUnpaidSalaryTotal(rows: UnpaidSalaryRow[]): number {
  if (!Array.isArray(rows)) return 0;
  let total = 0;
  for (const r of rows) {
    const val = Number(r?.amount) || 0;
    if (r?.type === 'deduction') {
      total -= val;
    } else {
      total += val;
    }
  }
  return Math.round(total);
}

export function formatTakaAmount(amount: number): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (num === 0) return '00/= Taka';
  const sign = num < 0 ? '-' : '';
  return `${sign}${Math.abs(num).toLocaleString('en-US')}/= Taka`;
}

export function formatTakaInWords(amount: number): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (num <= 0) return 'Zero Taka only.';
  return `${numberToWords(num)} Taka only.`;
}

export function createInitialUnpaidSalaryData(): UnpaidSalaryData {
  const monthFull = 'November 2026';
  const monthShort = formatMonthShort(monthFull);
  return {
    refLabel: 'Ref:',
    refNo: 'MEP/HR&Admin/Settlement/_____',
    dateLabel: 'Date:',
    date: getDefaultTodaySlashDate(),
    salaryMonth: monthShort,
    salaryMonthFull: monthFull,
    title: `Regarding payment of salary for the month of ${monthShort}.`,
    introText: 'It is hereby certified that,',
    name: '',
    workerId: '',
    designation: '',
    department: '',
    section: '',
    subSection: '',
    salary: '',
    basicSalary: '',
    companyPrefix: 'employed at',
    companyName: 'Mohammadi Electric Works and Multi Products (MEP) Ltd.',
    companySuffix: 'has the following dues remaining payable by the company:',
    colSl: 'SL',
    colLegend: 'Lagend',
    colCount: 'Count',
    colAmount: 'Amount',
    colRemarks: 'Remarks',
    totalLabel: 'Total',
    rows: createDefaultUnpaidSalaryRows(monthFull),
    manualTotal: '',
    inWordsLabel: 'In words (Taka)',
    inWords: 'Zero Taka only.',
    isInWordsManual: false,
    bankAccountLabel: 'Bank account number',
    bankAccountNo: '',
    declarationText: 'I have received all my dues in full understanding.',
    employeeSignatureLabel: 'Signature',
    approvals: [
      { line1: 'Executive', line2: 'HR & Admin' },
      { line1: 'Audit Dept.', line2: '' },
      { line1: 'Senior Deputy Manager', line2: 'HR & Admin' },
      { line1: 'Approved By', line2: '' },
    ],
    status: 'PENDING',
    padTopMargin: 14,
    showCompanyHeader: true,
  };
}

export function normalizeUnpaidSalaryData(raw: any): UnpaidSalaryData {
  const defaults = createInitialUnpaidSalaryData();
  if (!raw || typeof raw !== 'object') return defaults;
  const src = raw.formData && typeof raw.formData === 'object' ? raw.formData : raw;

  const rows: UnpaidSalaryRow[] = Array.isArray(src.rows) && src.rows.length > 0
    ? src.rows.map((r: any, idx: number) => ({
        id: String(r?.id || `row-${idx + 1}`),
        label: String(r?.label ?? ''),
        count: String(r?.count ?? ''),
        amount: Number(r?.amount) || 0,
        amountText: typeof r?.amountText === 'string' ? r.amountText : undefined,
        type: r?.type === 'deduction' ? 'deduction' : 'addition',
        remarks: String(r?.remarks ?? ''),
      }))
    : defaults.rows;

  const approvals: [
    UnpaidSalarySignatureBlock,
    UnpaidSalarySignatureBlock,
    UnpaidSalarySignatureBlock,
    UnpaidSalarySignatureBlock
  ] = Array.isArray(src.approvals) && src.approvals.length === 4
    ? [
        { line1: String(src.approvals[0]?.line1 ?? ''), line2: String(src.approvals[0]?.line2 ?? '') },
        { line1: String(src.approvals[1]?.line1 ?? ''), line2: String(src.approvals[1]?.line2 ?? '') },
        { line1: String(src.approvals[2]?.line1 ?? ''), line2: String(src.approvals[2]?.line2 ?? '') },
        { line1: String(src.approvals[3]?.line1 ?? ''), line2: String(src.approvals[3]?.line2 ?? '') },
      ]
    : defaults.approvals;

  return {
    ...defaults,
    ...src,
    rows,
    approvals,
    showCompanyHeader: src.showCompanyHeader !== false,
    status: src.status === 'APPROVED' || src.status === 'PAID' ? src.status : 'PENDING',
    padTopMargin: typeof src.padTopMargin === 'number' && !Number.isNaN(src.padTopMargin)
      ? src.padTopMargin
      : defaults.padTopMargin,
  };
}
