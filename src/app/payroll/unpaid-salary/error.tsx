'use client';

import { AlertCircle, Wallet } from 'lucide-react';
import ModuleErrorFallback from '@/components/ModuleErrorFallback';

export default function UnpaidSalaryErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ModuleErrorFallback
      error={error}
      reset={reset}
      title="Unpaid Salary Format Error"
      description="Could not load the unpaid salary module or render the format view. Please try reloading the page."
      reloadHref="/payroll/unpaid-salary"
      reloadLabel="Reload Unpaid Salary"
      icon={<AlertCircle size={32} />}
      secondaryIcon={<Wallet size={16} />}
      accentBg="bg-amber-100"
      accentText="text-amber-700"
    />
  );
}
