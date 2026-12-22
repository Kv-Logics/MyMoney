import React from 'react';
import { Gift, Plus, CalendarClock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { shortDate, summarisePocketMoney } from '../pocketMoney';
import AnimatedAmount from './AnimatedAmount';

export default function PocketMoneyCard({ onAdd, onOpenHistory }) {
  const { pocketMoneyData, expenses, settings } = useApp();
  const deposits = pocketMoneyData?.deposits || [];
  const box = summarisePocketMoney(deposits, expenses);
  const money = (value) => `${settings.currency}${Math.abs(value).toLocaleString()}`;
  const isOver = box.available < 0;
  const usedPct = box.received > 0 ? Math.min(100, Math.round((box.spent / box.received) * 100)) : 0;

  return (
    <section className="app-card" aria-labelledby="pocket-money-title">
      <div className="flex items-center gap-3">
        <span className="icon-chip w-10 h-10 bg-[#4f5bd5] text-white">
          <Gift className="w-5 h-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 id="pocket-money-title" className="section-title">Pocket money</h3>
          <p className="text-xs text-content-muted dark:text-slate-400">
            {deposits.length === 0
              ? 'Add what you get from family and see what is left'
              : isOver ? 'Overspent by' : 'Left to spend'}
          </p>
        </div>
        <button type="button" onClick={onAdd} className="btn-secondary shrink-0">
          <Plus className="w-4 h-4" /> Add
        </button>
      </div>

      {deposits.length > 0 && (
        <>
          <p className={`mt-4 text-3xl leading-none font-bold tracking-tight tabular-nums ${isOver ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
            <AnimatedAmount id="pocket-money" value={Math.abs(box.available)} prefix={settings.currency} />
          </p>

          <div className="mt-4 h-2 rounded-full bg-slate-100 dark:bg-night-control overflow-hidden">
            <div
              className={`bar-right h-full rounded-full ${isOver ? 'bg-rose-500' : usedPct > 80 ? 'bg-amber-500' : 'bg-[#4f5bd5]'}`}
              style={{ width: `${usedPct}%` }}
            />
          </div>

          <p className="mt-2 text-xs text-content-muted dark:text-slate-400 tabular-nums">
            {box.since
              ? `${money(box.spent)} spent of ${money(box.received)} since ${shortDate(box.since)}. Rent not counted.`
              : 'Nothing to spend yet.'}
          </p>

          {box.upcomingTotal > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 tabular-nums">
              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
              {money(box.upcomingTotal)} more coming, next on {shortDate(box.nextDate)}
            </p>
          )}

          <button
            type="button"
            onClick={onOpenHistory}
            className="mt-1 -mb-2 min-h-[44px] text-xs font-semibold text-emerald-700 dark:text-emerald-400"
          >
            {deposits.length === 1 ? 'View deposit' : `View ${deposits.length} deposits`}
          </button>
        </>
      )}
    </section>
  );
}
