import React from 'react';
import { numberToWords, parseFlexibleDate } from '@/lib/formatDate';

export interface StatementCustomRow {
  id: string;
  labels: [string, string, string];
  types: [('deduction' | 'addition'), ('deduction' | 'addition'), ('deduction' | 'addition')];
  amounts: [number, number, number];
}

export interface MonthBreakdown {
  monthName: string;
  grossLabel?: string;
  grossSalary: number;
  basicLabel?: string;
  basicSalary: number;
  houseRentLabel?: string;
  houseRent: number;
  medicalLabel?: string;
  medical: number;
  conveyanceLabel?: string;
  conveyance: number;
  pfLabel?: string;
  pfType?: 'deduction' | 'addition';
  pfDeduction: number;
  overtimeLabel?: string;
  overtimeType?: 'deduction' | 'addition';
  overtime: number;
  incomeTaxLabel?: string;
  incomeTaxType?: 'deduction' | 'addition';
  incomeTax: number;
  netPayableLabel?: string;
  netPayable: number;
}

export interface StatementData {
  refNo: string;
  p1RefNo?: string;
  p2RefNo?: string;
  date: string;
  p1Date?: string;
  p2Date?: string;
  workerId: string;
  name: string;
  salutation: string;
  genderPronoun: 'He' | 'She' | 'He/She';
  designation: string;
  department: string;
  companyName: string;
  companyAddress: string;
  joiningDate: string;
  purpose: string;
  months: [MonthBreakdown, MonthBreakdown, MonthBreakdown];
  customRows?: StatementCustomRow[];
  // Page 2 specific
  structureBasicLabel?: string;
  structureBasic: number;
  structureHouseRentLabel?: string;
  structureHouseRent: number;
  structureMedicalLabel?: string;
  structureMedical: number;
  structureConveyanceLabel?: string;
  structureConveyance: number;
  structureTotalLabel?: string;
  structureTotal: number;
  amountInWords: string;
  bankName: string;
  bankAccountNo: string;
  monthlyPayableAmount: number;
  monthlyPayableInWords: string;
  p2Item2Label?: string;
  pfDeductionPage2: number;
  p2Item3Label?: string;
  incomeTaxPage2?: number;
  disclaimer: string;
  // Signatory
  signatoryName: string;
  signatoryTitle: string;
  signatoryDepartment: string;
  signatoryOrg: string;
  // Optional custom freeform paragraph overrides
  p1Title?: string;
  p1IntroText?: string;
  p1CustomParagraph?: string;
  p1CustomClosing?: string;
  p2Title?: string;
  p2CustomParagraph?: string;
}

export function getRowMultiplier(
  explicitType?: 'deduction' | 'addition',
  defaultType: 'deduction' | 'addition' = 'deduction',
  label?: string
): number {
  if (explicitType === 'addition') return 1;
  if (explicitType === 'deduction') return -1;
  const l = (label || '').toLowerCase();
  if (
    l.includes('(less)') ||
    l.includes('less') ||
    l.includes('deduct') ||
    l.includes('tax') ||
    l.includes('loan') ||
    l.includes('advance') ||
    l.includes('stamp') ||
    l.includes('fine')
  ) {
    return -1;
  }
  if (
    l.includes('bonus') ||
    l.includes('over time') ||
    l.includes('overtime') ||
    l.includes('allowance') ||
    l.includes('arrear') ||
    l.includes('incentive') ||
    l.includes('reward')
  ) {
    return 1;
  }
  return defaultType === 'addition' ? 1 : -1;
}

export function createDefaultCustomRows(): StatementCustomRow[] {
  return [
    {
      id: 'pf',
      labels: ['(Less) PF', '(Less) PF', '(Less) PF'],
      types: ['deduction', 'deduction', 'deduction'],
      amounts: [1848, 1848, 1848],
    },
    {
      id: 'overtime',
      labels: ['Over Time', 'Over Time', 'Over Time'],
      types: ['addition', 'addition', 'addition'],
      amounts: [2933, 14986, 4400],
    },
    {
      id: 'incomeTax',
      labels: ['Income Tax', 'Income Tax', 'Income Tax'],
      types: ['deduction', 'deduction', 'deduction'],
      amounts: [1000, 1000, 417],
    },
  ];
}

export function computeNetPayable(
  gross: number,
  mIdx: 0 | 1 | 2,
  customRows?: StatementCustomRow[]
): number {
  if (customRows && customRows.length > 0) {
    let net = Number(gross) || 0;
    for (const r of customRows) {
      const amt = Number(r.amounts[mIdx]) || 0;
      const type = r.types[mIdx] || 'deduction';
      if (type === 'addition') {
        net += amt;
      } else {
        net -= amt;
      }
    }
    return Math.max(0, net);
  }
  return Math.max(0, Number(gross) || 0);
}

export function calculateMonthNetPayable(
  month: MonthBreakdown,
  mIdx?: 0 | 1 | 2,
  customRows?: StatementCustomRow[]
): number {
  const gross = Number(month.grossSalary) || 0;
  if (customRows && customRows.length > 0 && mIdx !== undefined) {
    return computeNetPayable(gross, mIdx, customRows);
  }
  const pf = Number(month.pfDeduction) || 0;
  const overtime = Number(month.overtime) || 0;
  const incomeTax = Number(month.incomeTax) || 0;
  const pfMult = getRowMultiplier(month.pfType, 'deduction', month.pfLabel);
  const otMult = getRowMultiplier(month.overtimeType, 'addition', month.overtimeLabel);
  const itMult = getRowMultiplier(month.incomeTaxType, 'deduction', month.incomeTaxLabel);
  return Math.max(0, gross + pfMult * pf + otMult * overtime + itMult * incomeTax);
}

export function getDefault3Months(): [string, string, string] {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = new Date();
  const res: string[] = [];
  for (let i = 3; i >= 1; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const mName = months[d.getMonth()];
    const yStr = String(d.getFullYear()).slice(-2);
    res.push(`${mName}-${yStr}`);
  }
  return [res[0] || 'May-26', res[1] || 'Jun-26', res[2] || 'Jul-26'];
}

export function formatDocDate(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

export function formatOrdinalDate(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '';
  const d = parseFlexibleDate(dateInput);
  if (!d) return String(dateInput);
  const day = d.getDate();
  const getOrdinalSuffix = (n: number) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
  };
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${day}${getOrdinalSuffix(day)} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDepartment(dept: string): string {
  const trimmed = (dept || '').trim();
  if (trimmed.toLowerCase().endsWith('department')) {
    return trimmed.slice(0, -10).trim();
  }
  return trimmed;
}

export function formatWordsOnly(num: number): string {
  if (!num || isNaN(num) || num <= 0) return 'Zero Taka Only.';
  const words = numberToWords(Math.round(num));
  return `${words} Taka Only.`;
}

export function renderOrdinalDateText(text: string): React.ReactNode {
  if (!text) return '';
  const match = text.match(/^(\d+)(st|nd|rd|th)(\s+.+)$/i);
  if (match) {
    return React.createElement(
      React.Fragment,
      null,
      match[1],
      React.createElement('sup', { className: 'text-[10px] leading-none' }, match[2].toLowerCase()),
      match[3]
    );
  }
  return text;
}

export function createInitialDefaultData(
  currentYear: number = new Date().getFullYear(),
  todayFormatted: string = formatDocDate(new Date()),
  defaultMonths: [string, string, string] = getDefault3Months()
): StatementData {
  return {
    refNo: `MEPG/HR&ADMIN/309/${currentYear}`,
    p1RefNo: `MEPG/HR&ADMIN/309/${currentYear}`,
    p2RefNo: `MEPG/HR&ADMIN/309/${currentYear}`,
    date: todayFormatted,
    p1Date: todayFormatted,
    p2Date: todayFormatted,
    workerId: '4917',
    name: 'Sakib Ahmed Samrat',
    salutation: 'Mr.',
    genderPronoun: 'He',
    designation: 'Executive',
    department: 'HR & Admin',
    companyName: 'Mohammadi Electric Wires and Multi Products (MEP) Limited',
    companyAddress: 'Head Office: MEP Group, 161 Sadar Road, Barishal, Bangladesh.',
    joiningDate: '14th June 2009',
    purpose: 'personal loan from Bank',
    months: [
      {
        monthName: defaultMonths[0],
        grossLabel: 'Gross Salary',
        grossSalary: 44000,
        basicLabel: 'Basic',
        basicSalary: 22000,
        houseRentLabel: 'House Rent',
        houseRent: 13200,
        medicalLabel: 'Medical',
        medical: 4400,
        conveyanceLabel: 'Conveyance',
        conveyance: 4400,
        pfLabel: '(Less) PF',
        pfDeduction: 1848,
        overtimeLabel: 'Over Time',
        overtime: 2933,
        incomeTaxLabel: 'Income Tax',
        incomeTax: 1000,
        netPayableLabel: 'Net Payable=',
        netPayable: 44085,
      },
      {
        monthName: defaultMonths[1],
        grossLabel: 'Gross Salary',
        grossSalary: 44000,
        basicLabel: 'Basic',
        basicSalary: 22000,
        houseRentLabel: 'House Rent',
        houseRent: 13200,
        medicalLabel: 'Medical',
        medical: 4400,
        conveyanceLabel: 'Conveyance',
        conveyance: 4400,
        pfLabel: '(Less) PF',
        pfDeduction: 1848,
        overtimeLabel: 'Over Time',
        overtime: 14986,
        incomeTaxLabel: 'Income Tax',
        incomeTax: 1000,
        netPayableLabel: 'Net Payable=',
        netPayable: 56138,
      },
      {
        monthName: defaultMonths[2],
        grossLabel: 'Gross Salary',
        grossSalary: 44000,
        basicLabel: 'Basic',
        basicSalary: 22000,
        houseRentLabel: 'House Rent',
        houseRent: 13200,
        medicalLabel: 'Medical',
        medical: 4400,
        conveyanceLabel: 'Conveyance',
        conveyance: 4400,
        pfLabel: '(Less) PF',
        pfDeduction: 1848,
        overtimeLabel: 'Over Time',
        overtime: 4400,
        incomeTaxLabel: 'Income Tax',
        incomeTax: 417,
        netPayableLabel: 'Net Payable=',
        netPayable: 46135,
      },
    ],
    // Page 2 specific
    structureBasicLabel: 'Basic',
    structureBasic: 22000,
    structureHouseRentLabel: 'House Rent',
    structureHouseRent: 13200,
    structureMedicalLabel: 'Medical Allowance',
    structureMedical: 4400,
    structureConveyanceLabel: 'Conveyance',
    structureConveyance: 4400,
    structureTotalLabel: 'Total Salary',
    structureTotal: 44000,
    amountInWords: 'Forty-Four Thousand Taka Only.',
    bankName: 'Prime Bank',
    bankAccountNo: '2111212026612',
    monthlyPayableAmount: 41735,
    monthlyPayableInWords: 'Forty- One Thousand Seven Hundred Thirty-Five Taka Only.',
    p2Item2Label: 'Total deduction amount (PF purpose Tk.',
    pfDeductionPage2: 417,
    p2Item3Label: 'Monthly Income Tax (Tk.',
    incomeTaxPage2: 0,
    disclaimer:
      'This certificate is issued at the request of the mentioned employee with no responsibility borne either on the signatory or the company for any kind of financial transactions.',
    // Signatory
    signatoryName: 'Sajjad Hosen',
    signatoryTitle: 'Senior Deputy Manager',
    signatoryDepartment: 'HR & Admin',
    signatoryOrg: 'MEP Group.',
    customRows: createDefaultCustomRows(),
  };
}
