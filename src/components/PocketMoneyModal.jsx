import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchWithAuth, API_BASE } from '../api';
import { localDateStr, shortDate } from '../pocketMoney';

const SOURCES = ['From Dad', 'From Mom', 'Gift', 'Festival'];

export default function PocketMoneyModal({ deposit, onClose }) {
  const { settings, refreshPocketMoney } = useApp();
  const today = localDateStr();
  const [amount, setAmount] = useState(deposit ? String(deposit.amount) : '');
  const [startDate, setStartDate] = useState(deposit?.start_date || today);
  const [note, setNote] = useState(deposit?.note || '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (!(parsedAmount > 0)) {
      setError('Enter an amount more than zero.');
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      const res = await fetchWithAuth(`${API_BASE}/pocket-money${deposit ? `/${deposit.id}` : ''}`, {
        method: deposit ? 'PUT' : 'POST',
        body: JSON.stringify({
          amount: parsedAmount,
          start_date: startDate || today,
          note: note.trim() || 'Pocket money'
        })
      });
      if (res.status === 401) {
        setError('Sign in to save pocket money.');
        return;
      }
      if (!res.ok) throw new Error(`Save failed: ${res.status}`);
      await refreshPocketMoney();
      onClose();
    } catch (err) {
      console.error('Error saving pocket money:', err);
      setError('Could not save. Check your connection and try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const dateHint = startDate > today
    ? `Kept aside until ${shortDate(startDate)}.`
    : startDate < today
      ? `Spending since ${shortDate(startDate)} comes out of it.`
      : 'Spending from today comes out of it.';

  return (
    <div className="sheet-backdrop animate-fade-in" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="pocket-form-title" onClick={(e) => e.stopPropagation()} className="glass-modal sheet sm:max-w-sm">
        <div className="flex items-center justify-between">
          <h3 id="pocket-form-title" className="section-title !text-base">
            {deposit ? 'Edit pocket money' : 'Add pocket money'}
          </h3>
          <button type="button" onClick={onClose} aria-label="Close" className="icon-btn -mr-2">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="pm-amount" className="form-label">Amount</label>
            <div className="flex items-baseline gap-1 border-b-2 border-slate-200 dark:border-night-active focus-within:border-emerald-500 transition-colors pb-1">
              <span className="text-2xl font-semibold text-content-muted dark:text-slate-400">{settings.currency}</span>
              <input
                id="pm-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                autoFocus
                placeholder="0"
                value={amount}
                onChange={(e) => { setAmount(e.target.value); setError(''); }}
                className="w-full bg-transparent text-3xl font-bold tabular-nums text-slate-900 dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pm-note" className="form-label">Who gave it?</label>
            <input
              id="pm-note"
              type="text"
              placeholder="From Dad"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="form-input"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {SOURCES.map((source) => (
                <button
                  key={source}
                  type="button"
                  aria-pressed={note === source}
                  onClick={() => setNote(source)}
                  className={`min-h-[36px] px-3 rounded-full text-xs font-medium border transition-colors ${
                    note === source
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-200 dark:border-night-active text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {source}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="pm-date" className="form-label">Use it from</label>
            <input
              id="pm-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="form-input tabular-nums"
            />
            <p className="mt-1.5 text-xs text-content-muted dark:text-slate-400">{dateHint}</p>
          </div>

          {error && <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}

          <button type="submit" disabled={isSaving} className="btn-primary w-full">
            {isSaving ? 'Saving…' : deposit ? 'Save changes' : 'Add pocket money'}
          </button>
        </form>
      </div>
    </div>
  );
}
