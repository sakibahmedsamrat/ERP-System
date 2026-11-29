'use client';

import { AlertCircle, CalendarCheck } from 'lucide-react';
import ModuleErrorFallback from '@/components/ModuleErrorFallback';

export default function AttendanceErrorBoundary({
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
      title="Attendance Log Error"
      description="Could not load attendance logs or filter attendance records for the selected date."
      reloadHref="/attendance"
      reloadLabel="Daily Attendance"
      icon={<AlertCircle size={32} />}
      secondaryIcon={<CalendarCheck size={16} />}
      accentBg="bg-purple-100"
      accentText="text-purple-600"
    />
  );
}
