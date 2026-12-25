import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const arrow = 'flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-slate-700 active:bg-slate-100 disabled:opacity-30 dark:text-slate-200 dark:active:bg-night-control';

export default function PeriodNav({ unit, label, onBack, onForward, isLatest }) {
  return (
    <div className="flex min-w-0 items-center">
      <button type="button" onClick={onBack} aria-label={`Previous ${unit}`} className={`${arrow} -ml-3`}>
        <ChevronLeft className="h-6 w-6" />
      </button>
      <span aria-live="polite" className="min-w-0 text-center text-base leading-tight font-semibold text-slate-900 dark:text-white">{label}</span>
      <button type="button" onClick={onForward} disabled={isLatest} aria-label={`Next ${unit}`} className={arrow}>
        <ChevronRight className="h-6 w-6" />
      </button>
    </div>
  );
}
