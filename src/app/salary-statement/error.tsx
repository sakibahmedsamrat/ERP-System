'use client';

import { AlertCircle, FileSpreadsheet } from 'lucide-react';
import ModuleErrorFallback from '@/components/ModuleErrorFallback';

export default function StandaloneSalaryStatementErrorBoundary({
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
      title="Salary Statement Error"
      description="Could not load the salary statement generator or render the statement view. Please try reloading the form."
      reloadHref="/salary-statement"
      reloadLabel="Reload Statement Form"
      icon={<AlertCircle size={32} />}
      secondaryIcon={<FileSpreadsheet size={16} />}
      accentBg="bg-blue-100"
      accentText="text-blue-600"
    />
  );
}
