'use client';

import { AlertCircle, UserCheck } from 'lucide-react';
import ModuleErrorFallback from '@/components/ModuleErrorFallback';

export default function ConfirmationsErrorBoundary({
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
      title="Employee Confirmation Error"
      description="Could not load 6-month or 3-year confirmation eligibility rosters. Please try refreshing the view."
      reloadHref="/confirmations"
      reloadLabel="Reload Confirmations"
      icon={<AlertCircle size={32} />}
      secondaryIcon={<UserCheck size={16} />}
      accentBg="bg-indigo-100"
      accentText="text-indigo-600"
    />
  );
}
