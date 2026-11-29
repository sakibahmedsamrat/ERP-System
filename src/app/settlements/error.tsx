'use client';

import { AlertCircle, CreditCard } from 'lucide-react';
import ModuleErrorFallback from '@/components/ModuleErrorFallback';

export default function SettlementsErrorBoundary({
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
      title="Settlements Module Error"
      description="An error occurred while loading settlement records or computing final benefits. Please try refreshing the settlement data."
      reloadHref="/settlements"
      reloadLabel="Settlements Overview"
      icon={<AlertCircle size={32} />}
      secondaryIcon={<CreditCard size={16} />}
      accentBg="bg-amber-100"
      accentText="text-amber-600"
    />
  );
}
