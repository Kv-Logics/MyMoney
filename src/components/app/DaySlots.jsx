import React from 'react';
import { Plus } from 'lucide-react';
import { daySlots, newEntryFor } from '../../expenseDays';
import { useApp } from '../../context/AppContext';

// Breakfast, lunch, snacks, dinner and everything else for one day. Tap an entry to edit it, or + to add one there.
// Without onOpenExpense the day can only be looked at.
export default function DaySlots({ date, expenses, onOpenExpense }) {
  const { categories, settings } = useApp();
  const names = categories.map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean);
  const money = (value) => `${settings.currency}${Number(value || 0).toLocaleString()}`;

  return (
    <div className="grid grid-cols-2 gap-2">
      {daySlots(expenses, date).map((slot) => (
        <section
          key={slot.id}
          aria-label={slot.label}
          className={`min-w-0 rounded-card border border-border-subtle bg-white p-1 dark:border-night-line dark:bg-night-raised ${slot.id === 'other' ? 'col-span-2' : ''}`}
        >
          <button
            type="button"
            disabled={!onOpenExpense}
            onClick={() => onOpenExpense(newEntryFor(slot.id, date, names))}
            aria-label={onOpenExpense ? `Add to ${slot.label.toLowerCase()}` : undefined}
            className="flex min-h-[48px] w-full items-center gap-2 rounded-xl px-2 text-left active:bg-slate-100 dark:active:bg-night-control"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-slate-700 dark:text-slate-300">{slot.label}</span>
              {slot.total > 0 && <span className="block text-base font-semibold tabular-nums text-slate-900 dark:text-white">{money(slot.total)}</span>}
            </span>
            {onOpenExpense && <Plus className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />}
          </button>
          {slot.items.length > 0 && (
            <ul>
              {slot.items.map((item) => (
                <li key={item.id || item._id}>
                  <button
                    type="button"
                    disabled={!onOpenExpense}
                    onClick={() => onOpenExpense(item)}
                    aria-label={onOpenExpense ? `Edit ${item.title}, ${money(item.amount)}` : undefined}
                    className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl px-2 text-left text-sm text-slate-700 active:bg-slate-100 dark:text-slate-300 dark:active:bg-night-control"
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{item.title}</span>
                      {slot.id === 'other' && <span className="block truncate text-xs text-content-muted dark:text-slate-400">{item.category}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums">{money(item.amount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
