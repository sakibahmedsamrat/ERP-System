'use client';

import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  label?: string;
  className?: string;
}

export default function SyncPendingButton({
  label = 'Refresh & Sync',
  className = '',
}: Props) {
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = () => {
    setRefreshing(true);
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  return (
    <button
      type="button"
      onClick={handleRefresh}
      disabled={refreshing}
      className={
        className ||
        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold transition shadow-xs shrink-0'
      }
    >
      <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
      <span>{refreshing ? 'Syncing...' : label}</span>
    </button>
  );
}
