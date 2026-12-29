import React, { useEffect, useRef, useState } from 'react';
import { Share2, X } from 'lucide-react';
import { HEIGHT, WIDTH, drawMonth, fontReady, shareMonth, wasCancelled } from '../../monthImage';
import { withSlices } from './CategoryPie';
import { Switch } from './ReminderSettings';

// A picture of one month, ready to send to a friend
export default function ShareMonth({ monthName, categories, money, leavesOutRent, onClose }) {
  const canvas = useRef(null);
  const [showsAmounts, setShowsAmounts] = useState(true);
  const [isFontReady, setIsFontReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { fontReady().then(() => setIsFontReady(true)); }, []);
  useEffect(() => {
    drawMonth(canvas.current, { monthName, slices: withSlices(categories), money, showsAmounts, leavesOutRent });
  }, [monthName, categories, showsAmounts, leavesOutRent, isFontReady]);

  const share = async () => {
    setError('');
    try {
      await shareMonth(canvas.current, monthName);
    } catch (err) {
      if (wasCancelled(err)) return;
      console.error('Sharing failed:', err);
      setError('Could not share the picture. Try again.');
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="share-title" className="glass-modal sheet" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 id="share-title" className="text-lg font-semibold text-slate-900 dark:text-white">Share your month</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-3 flex h-12 w-12 items-center justify-center rounded-full text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-night-control">
            <X className="h-6 w-6" />
          </button>
        </div>
        <canvas ref={canvas} width={WIDTH} height={HEIGHT} role="img" aria-label={`Picture of your spending in ${monthName}`} className="mx-auto block w-full max-w-[260px] rounded-card" />
        <button type="button" role="switch" aria-checked={showsAmounts} onClick={() => setShowsAmounts(!showsAmounts)} className="flex min-h-[48px] w-full items-center gap-3 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-base text-slate-900 dark:text-white">Show amounts</span>
            <span className="block text-sm text-content-muted dark:text-slate-400">Turn off to share only percentages</span>
          </span>
          <Switch isOn={showsAmounts} />
        </button>
        {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">{error}</p>}
        <button type="button" onClick={share} className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-base font-semibold text-white active:opacity-80">
          <Share2 className="h-5 w-5" aria-hidden="true" /> Share picture
        </button>
      </div>
    </div>
  );
}
