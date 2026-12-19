'use client';

import { AlertCircle, Award } from 'lucide-react';
import ModuleErrorFallback from '@/components/ModuleErrorFallback';

export default function ExperienceCertificateErrorBoundary({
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
      title="Experience Certificate Error"
      description="Could not load the Experience Certificate generator. Please try reloading the page."
      reloadHref="/experience-certificate"
      reloadLabel="Reload Experience Certificate"
      icon={<AlertCircle size={32} />}
      secondaryIcon={<Award size={16} />}
      accentBg="bg-amber-100"
      accentText="text-amber-700"
    />
  );
}
