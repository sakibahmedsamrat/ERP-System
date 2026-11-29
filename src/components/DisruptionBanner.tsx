import React from 'react';
import { AlertCircle } from 'lucide-react';
import ReconnectButton from './ReconnectButton';

interface DisruptionBannerProps {
  message?: string;
}

export default function DisruptionBanner({
  message = 'We encountered a delay communicating with the database. Some records may be incomplete until reconnected.',
}: DisruptionBannerProps) {
  return (
    <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-4 flex items-start gap-3 shadow-xs animate-fade-in text-amber-900 print:hidden">
      <div className="p-2 rounded-xl bg-amber-100 text-amber-700 shrink-0">
        <AlertCircle size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="font-bold text-sm">Temporary Network or Database Disruption</h3>
          <ReconnectButton
            className="text-xs bg-amber-600 hover:bg-amber-700 text-white font-medium px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
            label="Reconnect"
            iconSize={13}
          />
        </div>
        <p className="text-xs text-amber-700/90 mt-1 leading-relaxed">{message}</p>
      </div>
    </div>
  );
}
