'use client';

import { AlertCircle, Briefcase } from 'lucide-react';
import ModuleErrorFallback from '@/components/ModuleErrorFallback';

export default function RecruitmentErrorBoundary({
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
      title="Recruitment Module Error"
      description="Could not load recruitment data, manpower counts, or job circulars. Please click below to reload the module."
      reloadHref="/recruitment"
      reloadLabel="Recruitment Dashboard"
      icon={<AlertCircle size={32} />}
      secondaryIcon={<Briefcase size={16} />}
      accentBg="bg-purple-100"
      accentText="text-purple-600"
    />
  );
}
