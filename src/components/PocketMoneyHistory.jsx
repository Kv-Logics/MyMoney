import React, { useState } from 'react';
import { Trash2, X, Plus, Gift, CalendarClock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchWithAuth, API_BASE } from '../api';
import { localDateStr, shortDate, summarisePocketMoney } from '../pocketMoney';

export default function PocketMoneyHistory({ onClose, onAdd, onEdit }) {
  const { pocketMoneyData, setPocketMoneyData, expenses, settings, showConfirm } = useApp();
  const [error, setError] = useState('');
  const deposits = pocketMoneyData?.deposits || [];
  const box = summarisePocketMoney(deposits, expenses);
  const today = localDateStr();
  const money = (value) => `${value < 0 ? '-' : ''}${settings.currency}${Math.abs(value).toLocaleString()}`;

  const handleDelete = async (deposit) => {
    const confirmed = await showConfirm(
      `Delete ${money(Number(deposit.amount))} (${deposit.note || 'Pocket money'})? This cannot be undone.`,
      'Delete deposit',
      'Delete'
    );
    if (!confirmed) return;
    setError('');
    try {
      const res = await fetchWithAuth(`${API_BASE}/pocket-money/${deposit.id}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 404) throw new Error(`Delete failed: ${res.status}`);
      setPocketMoneyData((prev) => ({ ...prev, deposits: prev.deposits.filter((d) => d.id !== deposit.id) }));
    } catch (err) {
      console.error('Error deleting pocket money:', err);
      setError('Could not delete that deposit. Check your connection and try again.');
    }
  };

  return (
    <div className="sheet-backdrop animate-fade-in" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="pocket-history-title" onClick={(e) => e.stopPropagation()} className="glass-modal sheet sm:max-w-md">
        <div className="flex items-center justify-between">
          <h3 id="pocket-history-title" className="section-title !text-base">Pocket money</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="icon-btn -mr-2">
            <X className="w-5 h-5" />
          </button>
        </div>

        <dl className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-night-control p-3 text-center">
          {[['Received', box.received], ['Spent', box.spent], ['Left', box.available]].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[11px] font-medium text-content-muted dark:text-slate-400">{label}</dt>
              <dd className={`text-sm font-semibold tabular-nums ${value < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                {money(value)}
              </dd>
            </div>
          ))}
        </dl>

        {error && <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}

        {deposits.length === 0 ? (
          <p className="py-6 text-center text-sm text-content-muted dark:text-slate-400">No deposits yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-night-line">
            {deposits.map((deposit) => {
              const isUpcoming = deposit.start_date > today;
              return (
                <li key={deposit.id} className="flex items-center gap-1">
                  <button type="button" onClick={() => onEdit(deposit)} className="flex flex-1 min-w-0 items-center gap-3 py-3 text-left rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40">
                    <span className={`icon-chip w-10 h-10 text-white ${isUpcoming ? 'bg-amber-600' : 'bg-[#4f5bd5]'}`}>
                      {isUpcoming ? <CalendarClock className="w-5 h-5" /> : <Gift className="w-5 h-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{deposit.note || 'Pocket money'}</span>
                      <span className="block text-xs text-content-muted dark:text-slate-400">
                        {isUpcoming ? 'Starts' : 'From'} {shortDate(deposit.start_date)}
                      </span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">{money(Number(deposit.amount))}</span>
                  </button>
                  <button type="button" onClick={() => handleDelete(deposit)} aria-label={`Delete ${deposit.note || 'deposit'}`} className="icon-btn icon-btn-danger -mr-2">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <button type="button" onClick={onAdd} className="btn-primary w-full">
          <Plus className="w-4 h-4" /> Add pocket money
        </button>
      </div>
    </div>
  );
}
