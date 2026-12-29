import React, { useEffect, useState } from 'react';
import { CloudOff } from 'lucide-react';
import { useApp } from '../context/AppContext';

const NORMAL_WAIT = 4000;

// Says when expenses are still only on this device. A quick save never shows it.
export default function SyncNotice({ onOpenExpense }) {
  const { expenses, waitingCount, isOffline } = useApp();
  const [isSlow, setIsSlow] = useState(false);
  const rejected = expenses.find((e) => e.rejected);
  const isWaiting = waitingCount > 0;

  useEffect(() => {
    if (!isWaiting) {
      setIsSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setIsSlow(true), NORMAL_WAIT);
    return () => clearTimeout(timer);
  }, [isWaiting]);

  const strip = 'flex w-full shrink-0 items-center gap-3 px-5 py-2.5 text-left text-sm';
  if (rejected) {
    return (
      <button type="button" onClick={() => onOpenExpense(rejected)} className={`${strip} min-h-[48px] bg-rose-50 text-rose-900 dark:bg-rose-950 dark:text-rose-100`}>
        <CloudOff className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">"{rejected.title}" could not be saved. Tap to check it.</span>
      </button>
    );
  }
  if (!isWaiting || !(isOffline || isSlow)) return null;
  const what = waitingCount === 1 ? '1 change is' : `${waitingCount} changes are`;
  return (
    <p role="status" className={`${strip} bg-slate-200 text-slate-800 dark:bg-night-active dark:text-slate-100`}>
      <CloudOff className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span>{what} saved on this device and will be sent {isOffline ? 'when you are online' : 'when the server answers'}.</span>
    </p>
  );
}
