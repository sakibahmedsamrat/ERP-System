import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function UnpaidSalaryRedirectPage() {
  redirect('/payroll/unpaid-salary');
}
