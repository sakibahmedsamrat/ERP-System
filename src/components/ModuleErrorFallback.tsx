'use client';

import React, { useEffect } from 'react';
import { RotateCcw } from 'lucide-react';

interface ModuleErrorFallbackProps {
  error: Error & { digest?: string };
  reset?: () => void;
  title: string;
  description: string;
  reloadHref: string;
  reloadLabel: string;
  icon: React.ReactNode;
  secondaryIcon?: React.ReactNode;
  accentBg?: string;
  accentText?: string;
  primaryBtnClass?: string;
}

/**
 * Unified, reliable error fallback for Next.js route error boundaries.
 * Forces real full-page HTTP reloads instead of no-op client-router Links or stale reset() calls.
 */
export default function ModuleErrorFallback({
  error,
  title,
  description,
  reloadHref,
  reloadLabel,
  icon,
  secondaryIcon,
  accentBg = 'bg-rose-100',
  accentText = 'text-rose-600',
  primaryBtnClass = 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20',
}: ModuleErrorFallbackProps) {
  useEffect(() => {
    console.error(`${title}:`, error);
  }, [title, error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center animate-fade-in">
      <div className={`w-16 h-16 ${accentBg} ${accentText} rounded-2xl flex items-center justify-center mb-4 shadow-sm`}>
        {icon}
      </div>
      <h2 className="text-2xl font-bold text-gray-800 mb-2">{title}</h2>
      <p className="text-gray-600 mb-6 max-w-md text-sm leading-relaxed">
        {description}
      </p>
      <div className="flex items-center gap-3 flex-wrap justify-center">
        <button
          type="button"
          onClick={() => {
            window.location.reload();
          }}
          className={`px-5 py-2.5 text-white rounded-xl font-medium transition flex items-center gap-2 shadow-sm active:scale-95 cursor-pointer ${primaryBtnClass}`}
        >
          <RotateCcw size={16} /> Try Again
        </button>
        <button
          type="button"
          onClick={() => {
            window.location.href = reloadHref;
          }}
          className="px-5 py-2.5 bg-white text-gray-700 border border-gray-200 rounded-xl font-medium hover:bg-gray-50 transition flex items-center gap-2 shadow-sm cursor-pointer active:scale-95"
        >
          {secondaryIcon}
          <span>{reloadLabel}</span>
        </button>
      </div>
    </div>
  );
}
