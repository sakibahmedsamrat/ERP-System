'use client';

import { AlertCircle, ArrowLeft } from 'lucide-react';
import ModuleErrorFallback from '@/components/ModuleErrorFallback';

export default function RecycleBinErrorBoundary({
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
      title="Recycle Bin Error"
      description="Could not load deleted employee records or perform recycle bin operations."
      reloadHref="/workers"
      reloadLabel="Back to Employees"
      icon={<AlertCircle size={32} />}
      secondaryIcon={<ArrowLeft size={16} />}
      accentBg="bg-rose-100"
      accentText="text-rose-600"
      primaryBtnClass="bg-rose-600 hover:bg-rose-700 shadow-rose-500/20"
    />
  );
}
