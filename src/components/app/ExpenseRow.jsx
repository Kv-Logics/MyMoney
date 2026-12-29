import React from 'react';
import CategoryIcon from '../CategoryIcon';

export default function ExpenseRow({ item, detail, money, onOpen }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(item)} className="flex min-h-[64px] w-full items-center gap-3 py-3 text-left active:opacity-60">
        <CategoryIcon name={item.category} className="h-9 w-9" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words text-base leading-snug text-slate-900 dark:text-white">{item.title || item.category}</span>
          <span className="block truncate text-sm text-content-muted dark:text-slate-400">{detail}</span>
        </span>
        <span className="shrink-0 text-base font-medium tabular-nums text-slate-900 dark:text-white">{money(item.amount)}</span>
      </button>
    </li>
  );
}
