import React, { useMemo, useState } from 'react';
import { ChevronDown, LayoutGrid, ScanLine, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { nextRepeat } from '../expenseDays';
import { localDateStr, shortDate } from '../pocketMoney';
import {
  byMostUsed, detailsFor, lastPaymentMethod, matchTitles, pastTitles, toPickerTime, toStoredTime
} from '../expenseSuggestions';
import { budgetName, effectOf } from '../budget';
import CategoryIcon from './CategoryIcon';
import { Switch } from './app/ReminderSettings';

const DEFAULT_PAYMENT_METHODS = ['Cash', 'UPI', 'Credit Card', 'Debit Card', 'Bank Transfer', 'Wallet'];
const TILES_SHOWN = 7;

const chipClass = (selected) => `min-h-[44px] sm:min-h-[36px] px-3.5 rounded-full text-xs font-medium border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
  selected
    ? 'bg-emerald-600 border-emerald-600 text-white'
    : 'border-slate-200 dark:border-night-active text-slate-600 dark:text-slate-300'
}`;

const withCurrent = (options, current) =>
  current && !options.some((o) => o.toLowerCase() === current.toLowerCase()) ? [current, ...options] : options;

const dayBefore = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDateStr(d);
};

const nowTime = () => new Date().toTimeString().slice(0, 5);

export default function ExpenseModal({ isOpen, onClose, initialData = null }) {
  // Mounted fresh on each open, so a background refresh never resets a half-filled form
  if (!isOpen) return null;
  // Without an id it is a new expense that starts with some fields filled in
  const isSaved = Boolean(initialData?.id || initialData?._id);
  return <ExpenseForm expense={isSaved ? initialData : null} start={isSaved ? null : initialData} onClose={onClose} />;
}

function ExpenseForm({ expense, start, onClose }) {
  const { categories, paymentMethods, expenses, saveExpense, deleteExpense, isGuest, settings, showConfirm, budgets } = useApp();
  const editingId = expense?.id || expense?._id;
  const today = localDateStr();
  const yesterday = dayBefore();

  const past = useMemo(() => pastTitles(expenses), [expenses]);
  const categoryNames = useMemo(
    () => byMostUsed(categories.map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean), expenses),
    [categories, expenses]
  );
  const knownMethods = paymentMethods?.length > 0 ? paymentMethods : DEFAULT_PAYMENT_METHODS;
  const [usualMethod] = useState(() => lastPaymentMethod(expenses) || knownMethods[0]);

  const [amount, setAmount] = useState(expense?.amount ? String(expense.amount) : '');
  const [amountFilled, setAmountFilled] = useState(false);
  const [title, setTitle] = useState(expense?.title || '');
  const [category, setCategory] = useState(expense?.category || start?.category || '');
  const [paymentMethod, setPaymentMethod] = useState(expense?.payment_method || usualMethod);
  const [date, setDate] = useState(expense?.date || start?.date || today);
  const [time, setTime] = useState(() => {
    if (expense) return toPickerTime(expense.time);
    return start?.time || (!start?.date || start.date === today ? nowTime() : '');
  });
  const [location, setLocation] = useState(expense?.location || '');
  const [notes, setNotes] = useState(expense?.notes || expense?.description || '');

  // Fields the person set themselves are never auto-filled over
  const [chosen, setChosen] = useState({
    category: Boolean(expense || start?.category), paymentMethod: !!expense, time: Boolean(expense || start?.time)
  });
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showDetails, setShowDetails] = useState(Boolean(expense?.location || expense?.notes || expense?.description));
  const [repeats, setRepeats] = useState(Boolean(expense?.repeats));
  const [error, setError] = useState('');

  // What this expense leaves in its budget, before it is saved
  const effect = useMemo(() => {
    const value = parseFloat(amount);
    if (!(value > 0) || !category || !date) return null;
    const others = expenses.filter((e) => (e.id || e._id) !== editingId);
    return effectOf({ ...expense, amount: value, category, date, repeats }, budgets, others);
  }, [amount, category, date, repeats, budgets, expenses, expense, editingId]);
  const plain = (value) => `${settings.currency}${Math.abs(value).toLocaleString()}`;

  const suggestions = expense ? [] : matchTitles(past, title);
  const locations = useMemo(() => [...new Set(expenses.map((e) => e.location).filter(Boolean))], [expenses]);
  const methods = withCurrent(knownMethods, paymentMethod);
  const allCategories = withCurrent(categoryNames, category);
  const fitsAll = allCategories.length <= TILES_SHOWN + 1;
  let tiles = allCategories;
  if (!showAllCategories && !fitsAll) {
    tiles = allCategories.slice(0, TILES_SHOWN);
    if (category && !tiles.includes(category)) tiles = [...tiles.slice(0, -1), category];
  }

  const changeTitle = (value) => {
    setTitle(value);
    setError('');
    if (expense) return;
    const details = detailsFor(past, value, categoryNames);
    if (!chosen.category) setCategory(details.category || '');
    if (!chosen.paymentMethod) setPaymentMethod(details.paymentMethod || usualMethod);
    // An amount filled from another title does not belong to this one
    if (amountFilled) {
      setAmount('');
      setAmountFilled(false);
    }
  };

  const pickSuggestion = (item) => {
    changeTitle(item.title);
    if (!amount || amountFilled) {
      setAmount(String(item.amount));
      setAmountFilled(true);
    }
  };

  const changeDate = (value) => {
    setDate(value);
    // The current time only makes sense for something bought today
    if (!chosen.time) setTime(value === today ? nowTime() : '');
  };

  // Saved on this device at once; sending it to the server happens behind the scenes
  const handleSave = (e) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (isGuest) return setError('Sign in to save expenses.');
    if (!(parsedAmount > 0)) return setError('Enter an amount more than zero.');
    if (!title.trim()) return setError('Say what it was for.');
    if (!category) return setError('Pick a category.');

    // Keep an old hand-typed time the picker cannot show, unless it was changed
    const storedTime = time === toPickerTime(expense?.time) && expense ? expense.time || '' : toStoredTime(time);
    try {
      saveExpense(editingId, {
        title: title.trim(),
        amount: parsedAmount,
        category,
        payment_method: paymentMethod,
        date: date || today,
        time: storedTime,
        location: location.trim(),
        description: notes.trim(),
        notes: notes.trim(),
        ...(repeats || expense?.repeats ? { repeats } : {})
      });
      onClose();
    } catch (err) {
      console.error('Error saving expense:', err);
      setError('This device has no space left to save it. Free some up and try again.');
    }
  };

  const handleDelete = async () => {
    if (isGuest) return setError('Sign in to change expenses.');
    const question = `Delete "${expense.title}"?${expense.repeats ? ' It will also stop repeating every month.' : ''}`;
    if (!(await showConfirm(question, 'Delete expense', 'Delete', true))) return;
    deleteExpense(editingId);
    onClose();
  };

  return (
    <div className="sheet-backdrop">
      <div role="dialog" aria-modal="true" aria-labelledby="expense-form-title" className="glass-modal sheet sm:max-w-lg">
        <div className="flex items-center justify-between">
          <h3 id="expense-form-title" className="section-title !text-base">
            {expense ? 'Edit expense' : 'Add expense'}
          </h3>
          <button type="button" onClick={onClose} aria-label="Close" className="icon-btn -mr-2">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scan Bill/Receipt Banner */}
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-center space-y-1">
          <ScanLine className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <h4 className="text-xs font-bold text-slate-800 dark:text-white">Scan Bill / Receipt</h4>
          <p className="text-[10px] text-slate-500">Log instantly or type details below</p>
        </div>

        <form onSubmit={handleSave} noValidate className="space-y-5 !-mb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div>
            <label htmlFor="ex-amount" className="form-label">Amount</label>
            <div className="flex items-baseline gap-1 border-b-2 border-slate-200 dark:border-night-active focus-within:border-emerald-500 transition-colors pb-1">
              <span className="text-2xl font-semibold text-content-muted dark:text-slate-400">{settings.currency}</span>
              <input
                id="ex-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                autoFocus={!expense}
                placeholder="0"
                value={amount}
                onChange={(e) => { setAmount(e.target.value); setAmountFilled(false); setError(''); }}
                className="w-full bg-transparent text-3xl font-bold tabular-nums text-slate-900 dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ex-title" className="form-label">What was it for?</label>
            <input
              id="ex-title"
              type="text"
              autoComplete="off"
              autoCapitalize="sentences"
              placeholder="Tea, bus ticket, groceries"
              value={title}
              onChange={(e) => changeTitle(e.target.value)}
              className="form-input"
            />
            {suggestions.length > 0 && (
              <div role="group" aria-label="From your past expenses" className="mt-2 flex flex-wrap gap-2">
                {suggestions.map((item) => (
                  <button key={item.key} type="button" onClick={() => pickSuggestion(item)} className={`${chipClass(false)} max-w-full inline-flex items-center gap-1.5`}>
                    <span className="truncate">{item.title}</span>
                    <span className="tabular-nums text-content-muted dark:text-slate-400 shrink-0">{settings.currency}{Number(item.amount).toLocaleString()}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div role="group" aria-labelledby="ex-category-label">
            <p id="ex-category-label" className="form-label">Category</p>
            <div className="grid grid-cols-4 gap-2">
              {tiles.map((name) => {
                const selected = name === category;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => { setCategory(name); setChosen((c) => ({ ...c, category: true })); setError(''); }}
                    className={`min-w-0 flex flex-col items-center gap-1.5 px-1 py-2 rounded-xl border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                      selected ? 'border-emerald-600 bg-emerald-500/10' : 'border-transparent'
                    }`}
                  >
                    <CategoryIcon name={name} className="w-9 h-9" />
                    <span className={`w-full truncate text-center text-[11px] ${selected ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>{name}</span>
                  </button>
                );
              })}
              {!fitsAll && !showAllCategories && (
                <button
                  type="button"
                  onClick={() => setShowAllCategories(true)}
                  className="flex flex-col items-center gap-1.5 px-1 py-2 rounded-xl border border-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                >
                  <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-night-control text-slate-600 dark:text-slate-300">
                    <LayoutGrid className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] text-slate-600 dark:text-slate-300">More</span>
                </button>
              )}
            </div>
          </div>

          <div role="group" aria-labelledby="ex-method-label">
            <p id="ex-method-label" className="form-label">Paid with</p>
            <div className="flex flex-wrap gap-2">
              {methods.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={name === paymentMethod}
                  onClick={() => { setPaymentMethod(name); setChosen((c) => ({ ...c, paymentMethod: true })); }}
                  className={chipClass(name === paymentMethod)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="ex-date" className="form-label">Date</label>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" aria-pressed={date === today} onClick={() => changeDate(today)} className={chipClass(date === today)}>Today</button>
              <button type="button" aria-pressed={date === yesterday} onClick={() => changeDate(yesterday)} className={chipClass(date === yesterday)}>Yesterday</button>
              <div className="flex-1 min-w-[140px]">
                <input id="ex-date" type="date" value={date} onChange={(e) => changeDate(e.target.value)} className="form-input tabular-nums dark:[color-scheme:dark]" />
              </div>
            </div>
          </div>

          <button type="button" role="switch" aria-checked={repeats} onClick={() => setRepeats(!repeats)} className="flex min-h-[48px] w-full items-center gap-3 text-left">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-slate-900 dark:text-white">Repeat every month</span>
              <span className="block text-xs text-content-muted dark:text-slate-400">
                {repeats ? `Added again by itself, next on ${shortDate(nextRepeat(date || today))}` : 'For rent, recharge or subscriptions'}
              </span>
            </span>
            <Switch isOn={repeats} />
          </button>

          <div>
            <button
              type="button"
              aria-expanded={showDetails}
              onClick={() => setShowDetails((open) => !open)}
              className="min-h-[44px] -my-2 inline-flex items-center gap-1.5 text-xs font-medium text-content-muted dark:text-slate-400 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              Time, place and note
              <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${showDetails ? 'rotate-180' : ''}`} />
            </button>
            {showDetails && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ex-time" className="form-label">Time</label>
                    <input id="ex-time" type="time" value={time} onChange={(e) => { setTime(e.target.value); setChosen((c) => ({ ...c, time: true })); }} className="form-input tabular-nums dark:[color-scheme:dark]" />
                  </div>
                  <div>
                    <label htmlFor="ex-location" className="form-label">Place</label>
                    <input id="ex-location" type="text" list="ex-locations" placeholder="Shop or city" value={location} onChange={(e) => setLocation(e.target.value)} className="form-input" />
                    <datalist id="ex-locations">
                      {locations.map((name) => <option key={name} value={name} />)}
                    </datalist>
                  </div>
                </div>
                <div>
                  <label htmlFor="ex-notes" className="form-label">Note</label>
                  <input id="ex-notes" type="text" placeholder="Snacks with friends" value={notes} onChange={(e) => setNotes(e.target.value)} className="form-input" />
                </div>
              </div>
            )}
          </div>

          <div className="sticky bottom-[calc(-1*max(1.25rem,env(safe-area-inset-bottom)))] -mx-5 sm:-mx-6 px-5 sm:px-6 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2 bg-white dark:bg-night-raised border-t border-slate-100 dark:border-night-line">
            {effect && !error && (
              <p aria-live="polite" className={`text-sm font-medium tabular-nums ${effect.free < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}`}>
                {effect.free < 0
                  ? `This goes ${plain(effect.free)} over your budget for ${budgetName(effect.budget)} ${effect.periodName}${effect.coming > 0 ? ', counting what is still to come' : ''}.`
                  : `Leaves ${plain(effect.free)} for ${budgetName(effect.budget)} ${effect.periodName}${effect.coming > 0 ? ', after what is still to come' : ''}.`}
              </p>
            )}
            {error && <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
            <button type="submit" className="btn-primary w-full">
              {expense ? 'Save changes' : 'Add expense'}
            </button>
            {expense && (
              <button type="button" onClick={handleDelete} className="min-h-[44px] w-full text-sm font-medium text-rose-700 active:opacity-60 dark:text-rose-400">
                Delete expense
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
