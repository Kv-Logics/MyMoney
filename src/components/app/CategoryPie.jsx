import React, { useState } from 'react';
import { X } from 'lucide-react';
import CategoryIcon, { categoryStyle } from '../CategoryIcon';
import { shortDate } from '../../pocketMoney';
import ExpenseRow from './ExpenseRow';

const SHOWN_ITEMS = 6;
const SPARE_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#14b8a6', '#6366f1', '#ef4444'];
const AROUND = 2 * Math.PI * 40;
const percent = (share) => (share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`);

// Two slices never share a colour, even for categories people make themselves
export function withSlices(categories) {
  const used = new Set();
  let start = 0;
  return categories.map((category) => {
    const own = categoryStyle(category.name).color;
    const color = used.has(own) ? SPARE_COLORS.find((c) => !used.has(c)) || own : own;
    used.add(color);
    const slice = { ...category, color, start };
    start += category.share;
    return slice;
  });
}

// Tap a slice, or its name, to see what was bought
export default function CategoryPie({ categories, money, onOpenExpense }) {
  const [openName, setOpenName] = useState(null);
  const [showsAll, setShowsAll] = useState(false);
  const slices = withSlices(categories);
  const open = slices.find((s) => s.name === openName);
  const total = categories.reduce((sum, c) => sum + c.total, 0);

  const pick = (name) => {
    setOpenName(name === openName ? null : name);
    setShowsAll(false);
  };

  return (
    <div>
      <div className="relative mx-auto mt-4 w-full max-w-[248px]">
        <svg viewBox="0 0 100 100" className="block w-full -rotate-90" aria-hidden="true">
          {slices.map(({ name, share, start, color }) => (
            <circle
              key={name}
              cx="50" cy="50" r="40" fill="none"
              stroke={color}
              strokeWidth={name === openName ? 19 : 15}
              strokeDasharray={`${Math.max(share * AROUND - (slices.length > 1 ? 0.8 : 0), 0.6)} ${AROUND}`}
              transform={`rotate(${start * 360} 50 50)`}
              onClick={() => pick(name)}
              className={`arc-draw cursor-pointer transition-[stroke-width,opacity] duration-200 ${open && name !== openName ? 'opacity-35' : ''}`}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-[24%] flex flex-col items-center justify-center text-center" aria-live="polite">
          <span className="line-clamp-2 break-words text-sm leading-tight text-content-muted dark:text-slate-400">{open ? open.name : 'Total spent'}</span>
          <span className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{money(open ? open.total : total)}</span>
          <span className="text-sm tabular-nums text-content-muted dark:text-slate-400">
            {open ? percent(open.share) : `${slices.length} ${slices.length === 1 ? 'category' : 'categories'}`}
          </span>
        </div>
      </div>

      {!open && (
        <ul className="mt-4">
          {slices.map(({ name, share, color, total: amount }) => (
            <li key={name}>
              <button type="button" onClick={() => pick(name)} className="flex min-h-[56px] w-full items-center gap-3 py-2 text-left active:opacity-60">
                <CategoryIcon name={name} color={color} className="h-9 w-9" />
                <span className="min-w-0 flex-1 truncate text-base text-slate-900 dark:text-white">{name}</span>
                <span className="shrink-0 text-base font-medium tabular-nums text-slate-900 dark:text-white">{money(amount)}</span>
                <span className="w-9 shrink-0 text-right text-sm tabular-nums text-content-muted dark:text-slate-400">{percent(share)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <div key={open.name} className="animate-fade-in mt-4">
          <div className="flex items-center gap-2 border-b border-border-subtle py-1 dark:border-night-line">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: open.color }} aria-hidden="true" />
            <h3 className="min-w-0 flex-1 truncate text-base font-semibold text-slate-900 dark:text-white">{open.name}</h3>
            <button type="button" onClick={() => pick(null)} aria-label="Back to all categories" className="-mr-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-night-control">
              <X className="h-5 w-5" />
            </button>
          </div>
          <ul className="divide-y divide-border-subtle dark:divide-night-line">
            {open.items.slice(0, showsAll ? undefined : SHOWN_ITEMS).map((item) => (
              <ExpenseRow key={item.id || item._id} item={item} detail={shortDate(item.date)} money={money} onOpen={onOpenExpense} />
            ))}
          </ul>
          {!showsAll && open.items.length > SHOWN_ITEMS && (
            <button type="button" onClick={() => setShowsAll(true)} className="min-h-[48px] w-full text-sm font-medium text-emerald-800 active:opacity-60 dark:text-emerald-300">
              Show all {open.items.length}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
