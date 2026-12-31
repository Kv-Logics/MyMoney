import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { API_BASE, fetchWithAuth } from '../api';
import { saveToCache } from '../expenseSync';
import { OVERALL, budgetStatus, plannedTotal, spentBefore } from '../budget';
import CategoryIcon from './CategoryIcon';

const muted = 'text-sm text-content-muted dark:text-slate-400';
const idOf = (budget) => budget.id || budget._id;
const titleOf = (category) => (category === OVERALL ? 'Everything' : category);

// Solid for money spent, striped for money already promised
function Bar({ status }) {
  const share = (value) => `${Math.min(100, status.limit > 0 ? (value / status.limit) * 100 : 0)}%`;
  const color = status.isOver ? 'bg-rose-500' : status.isTight ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="relative h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-night-control" aria-hidden="true">
      <div className="absolute inset-y-0 left-0 rounded-full bg-slate-300 dark:bg-slate-600" style={{ width: share(status.spent + status.coming) }} />
      <div className={`bar-right absolute inset-y-0 left-0 rounded-full ${color}`} style={{ width: share(status.spent) }} />
    </div>
  );
}

function advice(status, money) {
  const days = status.daysLeft === 1 ? 'today' : `a day for ${status.daysLeft} days`;
  if (status.isOver) return `Nothing left for ${status.periodName}.`;
  if (status.free < 0) return `${money(-status.free)} short once the coming expenses are added.`;
  if (status.perDay > 0) return `You can spend about ${money(status.perDay)} ${days}.`;
  return `Almost nothing left for ${status.periodName}.`;
}

function BudgetCard({ budget, status, money, onEdit, onDelete }) {
  const isOverall = budget.category === OVERALL;
  return (
    <div className={`app-card flex flex-col gap-3 ${isOverall ? 'md:col-span-2 lg:col-span-3' : ''}`}>
      <div className="flex items-center gap-3">
        {!isOverall && <CategoryIcon name={budget.category} />}
        <div className="min-w-0 flex-1">
          <h4 className="truncate text-base font-semibold text-slate-900 dark:text-white">{titleOf(budget.category)}</h4>
          <p className={muted}>{isOverall ? 'All spending except rent' : budget.period === 'weekly' ? 'Every week' : 'Every month'}{isOverall && budget.period === 'weekly' ? ', every week' : ''}</p>
        </div>
        <div className="-mr-2 flex shrink-0">
          <button type="button" onClick={onEdit} aria-label={`Change the ${titleOf(budget.category)} budget`} className="icon-btn"><Pencil className="h-4 w-4" /></button>
          <button type="button" onClick={onDelete} aria-label={`Delete the ${titleOf(budget.category)} budget`} className="icon-btn icon-btn-danger"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>

      <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
        <span className={`font-semibold tracking-tight ${isOverall ? 'text-4xl' : 'text-2xl'} ${status.isOver ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
          {money(Math.abs(status.left))}
        </span>
        <span className="text-base text-slate-600 dark:text-slate-300">{status.isOver ? 'over' : 'left'} {status.periodName}</span>
      </p>
      <Bar status={status} />
      <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums">
        {[['Limit', status.limit], ['Spent', status.spent], ...(status.coming > 0 ? [['Still to come', status.coming]] : [])].map(([name, value]) => (
          <div key={name} className="flex gap-1.5">
            <dt className="text-content-muted dark:text-slate-400">{name}</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{money(value)}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-slate-700 dark:text-slate-300">{advice(status, money)}</p>
    </div>
  );
}

function BudgetForm({ start, budgets, categories, expenses, money, currency, isGuest, onSaved, onClose }) {
  const find = (name) => budgets.find((b) => b.category === name);
  const names = [...new Set([OVERALL, ...categories.map((c) => c.name), ...(start ? [start.category] : [])])];
  const [category, setCategory] = useState(start?.category || names.find((name) => !find(name)) || OVERALL);
  const existing = find(category);
  const [amount, setAmount] = useState(start ? String(start.amount) : '');
  const [period, setPeriod] = useState(start?.period === 'weekly' ? 'weekly' : 'monthly');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const before = spentBefore({ category, period }, expenses);
  const unit = period === 'weekly' ? 'week' : 'month';

  // A category has one limit, so choosing one that is already set opens that limit
  const pick = (name) => {
    const saved = find(name);
    setCategory(name);
    setAmount(saved ? String(saved.amount) : '');
    if (saved) setPeriod(saved.period === 'weekly' ? 'weekly' : 'monthly');
    setError('');
  };

  const save = async (e) => {
    e.preventDefault();
    const value = parseFloat(amount);
    if (isGuest) return setError('Sign in to set a budget.');
    if (!(value > 0)) return setError('Enter an amount more than zero.');
    setIsSaving(true);
    setError('');
    try {
      const res = await fetchWithAuth(`${API_BASE}/budgets`, {
        method: 'POST',
        body: JSON.stringify({ category, amount: value, period })
      });
      if (!res.ok) throw new Error(`Status ${res.status}`);
      onSaved(await res.json());
    } catch (err) {
      console.error('Error saving budget:', err);
      setError(navigator.onLine ? 'Could not save it. Try again in a moment.' : 'You are offline. Budgets need internet to save.');
      setIsSaving(false);
    }
  };

  return (
    <div className="sheet-backdrop">
      <div role="dialog" aria-modal="true" aria-labelledby="budget-form-title" className="glass-modal sheet sm:max-w-md">
        <div className="flex items-center justify-between">
          <h3 id="budget-form-title" className="text-lg font-semibold text-slate-900 dark:text-white">{existing ? 'Change budget' : 'Set a budget'}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="icon-btn -mr-2"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} noValidate className="space-y-4">
          <div>
            <label htmlFor="budget-category" className="form-label">Budget for</label>
            <select id="budget-category" value={category} onChange={(e) => pick(e.target.value)} disabled={Boolean(start)} className="form-input">
              {names.map((name) => (
                <option key={name} value={name}>{name === OVERALL ? 'Everything except rent' : name}{!start && find(name) ? ' (already set)' : ''}</option>
              ))}
            </select>
          </div>
          <div role="group" aria-label="How often it starts again" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-night-control">
            {[['monthly', 'Every month'], ['weekly', 'Every week']].map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={period === id}
                onClick={() => setPeriod(id)}
                className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                  period === id ? 'bg-white text-slate-900 shadow-sm dark:bg-night-active dark:text-white' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div>
            <label htmlFor="budget-amount" className="form-label">Limit for each {unit} ({currency})</label>
            <input
              id="budget-amount" type="number" inputMode="decimal" step="any" min="0" autoFocus placeholder="0"
              value={amount} onChange={(e) => { setAmount(e.target.value); setError(''); }}
              className="form-input tabular-nums"
            />
            {before > 0 && <p className={`mt-2 ${muted}`}>You spent {money(before)} on this last {unit}.</p>}
          </div>
          {error && <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          <button type="submit" disabled={isSaving} className="btn-primary w-full disabled:opacity-60">{isSaving ? 'Saving' : 'Save budget'}</button>
        </form>
      </div>
    </div>
  );
}

export default function Budgets() {
  const { budgets, setBudgets, categories, expenses, settings, showConfirm, isGuest } = useApp();
  // null when closed, {} for a new budget, { budget } when changing one
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const money = (value) => `${settings.currency}${Number(value || 0).toLocaleString()}`;

  const overall = budgets.find((b) => b.category === OVERALL);
  const planned = plannedTotal(budgets);
  const isOverplanned = overall && overall.period !== 'weekly' && planned > overall.amount;
  const cards = budgets
    .map((budget) => ({ budget, status: budgetStatus(budget, expenses) }))
    // The overall one first, then whichever is closest to its limit
    .sort((a, b) => (b.budget.category === OVERALL) - (a.budget.category === OVERALL) || b.status.percent - a.status.percent);

  const keep = (list) => {
    setBudgets(list);
    if (!isGuest) saveToCache({ budgets: list });
  };

  const remove = async (budget) => {
    setError('');
    if (isGuest) return setError('Sign in to change budgets.');
    if (!(await showConfirm(`Delete the ${titleOf(budget.category)} budget? Your expenses stay.`, 'Delete budget', 'Delete', true))) return;
    try {
      const res = await fetchWithAuth(`${API_BASE}/budgets/${idOf(budget)}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 404) throw new Error(`Status ${res.status}`);
      keep(budgets.filter((b) => idOf(b) !== idOf(budget)));
    } catch (err) {
      console.error('Error deleting budget:', err);
      setError(navigator.onLine ? 'Could not delete it. Try again in a moment.' : 'You are offline. Budgets need internet to change.');
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Budgets</h3>
        {budgets.length > 0 && (
          <button type="button" onClick={() => setForm({})} className="btn-primary shrink-0"><Plus className="h-4 w-4" /> Set a budget</button>
        )}
      </div>
      {error && <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>}

      {budgets.length === 0 ? (
        <div className="app-card space-y-3">
          <h4 className="text-base font-semibold text-slate-900 dark:text-white">How much do you want to spend this month?</h4>
          <p className={muted}>Set one limit for everything, or one for food, travel or anything else. You then see what is left and how much you can spend each day.</p>
          <button type="button" onClick={() => setForm({})} className="btn-primary"><Plus className="h-4 w-4" /> Set a budget</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ budget, status }) => (
            <BudgetCard key={idOf(budget)} budget={budget} status={status} money={money} onEdit={() => setForm({ budget })} onDelete={() => remove(budget)} />
          ))}
        </div>
      )}
      {isOverplanned && (
        <p className={muted}>
          Your category limits add up to {money(planned)}, which is more than your {money(overall.amount)} for everything.
        </p>
      )}

      {form && (
        <BudgetForm
          start={form.budget} budgets={budgets} categories={categories} expenses={expenses}
          money={money} currency={settings.currency} isGuest={isGuest}
          onSaved={(saved) => {
            keep([...budgets.filter((b) => b.category !== saved.category), saved]);
            setForm(null);
          }}
          onClose={() => setForm(null)}
        />
      )}
    </section>
  );
}
