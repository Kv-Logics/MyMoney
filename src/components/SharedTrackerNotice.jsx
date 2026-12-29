import React from 'react';
import { useApp } from '../context/AppContext';

// Says whose expenses are on screen, with a way back to your own
export default function SharedTrackerNotice() {
  const { tracker } = useApp();
  if (!tracker) return null;

  const { name, status, retry, close } = tracker;
  const message = {
    loading: 'Loading…',
    ready: 'You can look, but not change anything.',
    denied: 'These expenses are no longer shared with you.',
    error: 'Could not load these expenses. Check your connection.'
  }[status];
  const button = 'min-h-[44px] shrink-0 rounded-lg px-3 text-sm font-medium text-emerald-800 active:opacity-60 dark:text-emerald-300';

  return (
    <div className="flex flex-wrap items-center gap-x-3 rounded-card border border-emerald-200 bg-emerald-50 px-4 py-2 dark:border-emerald-900 dark:bg-emerald-950">
      <div className="min-w-0 flex-1 basis-40 py-1" role="status">
        <p className="break-words text-sm font-semibold text-slate-900 dark:text-white">Expenses shared by {name}</p>
        <p className="text-sm text-slate-700 dark:text-slate-300">{message}</p>
      </div>
      {status === 'error' && <button type="button" onClick={retry} className={button}>Try again</button>}
      <button type="button" onClick={close} className={button}>Back to mine</button>
    </div>
  );
}
