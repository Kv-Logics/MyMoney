import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search, SlidersHorizontal, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { localDateStr } from '../../pocketMoney';
import { monthOf, shiftMonth, shortAmount, sumOf } from '../../expenseDays';
import CategoryIcon from '../CategoryIcon';
import SharedTrackerNotice from '../SharedTrackerNotice';
import DaySlots from './DaySlots';
import PeriodNav from './PeriodNav';
import { useSwipe } from './useSwipe';

const PAGE = 30;
const NO_FILTERS = { category: '', method: '', from: '', to: '', min: '', max: '' };
const iconButton = 'relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-night-control';
const muted = 'text-sm text-content-muted dark:text-slate-400';
const say = (date, options) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, options);

// Weekday letters, Monday first (1 January 2024 was a Monday)
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => say(`2024-01-0${i + 1}`, { weekday: 'short' }));

// Darker means more was spent that day, compared with the biggest day of the month
function shade(total, highest) {
  if (!total) return 'text-slate-600 dark:text-slate-400';
  if (total > highest * 0.6) return 'bg-emerald-200 text-emerald-950 dark:bg-emerald-700 dark:text-white';
  if (total > highest * 0.25) return 'bg-emerald-100 text-emerald-950 dark:bg-emerald-900 dark:text-white';
  return 'bg-emerald-50 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50';
}

function Calendar({ month, view, picked, today, money, onPick }) {
  return (
    <div>
      <div className="grid grid-cols-7 text-center text-xs text-content-muted dark:text-slate-400" aria-hidden="true">
        {WEEKDAYS.map((name) => <span key={name} className="pb-1">{name}</span>)}
      </div>
      <div key={month} className="animate-fade-in grid grid-cols-7 gap-1">
        {Array.from({ length: view.blanks }, (_, i) => <span key={i} />)}
        {view.days.map(({ date, total, count }) => {
          const isPicked = date === picked;
          return (
            <button
              key={date}
              type="button"
              disabled={date > today && count === 0}
              aria-pressed={isPicked}
              aria-label={`${say(date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${count ? money(total) : 'nothing recorded'}`}
              onClick={() => onPick(date)}
              className={`flex min-h-[48px] min-w-0 flex-col items-center justify-center rounded-lg active:opacity-70 disabled:opacity-35 ${shade(total, view.highest)} ${
                isPicked ? 'ring-2 ring-emerald-700 dark:ring-emerald-300' : ''}`}
            >
              <span className={`text-sm tabular-nums ${date === today ? 'font-bold underline underline-offset-2' : ''}`}>{Number(date.slice(8))}</span>
              {count > 0 && <span className="text-xs tabular-nums">{shortAmount(total)}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Results({ items, money, onOpenExpense }) {
  const [shown, setShown] = useState(PAGE);
  if (items.length === 0) return <p className={`py-10 text-center ${muted}`}>Nothing matches. Try a shorter word or fewer filters.</p>;
  return (
    <section>
      <p className={`${muted} tabular-nums`} role="status">{items.length} found, {money(sumOf(items))} in all</p>
      <ul className="mt-1">
        {items.slice(0, shown).map((item) => (
          <li key={item.id || item._id}>
            <button type="button" disabled={!onOpenExpense} onClick={() => onOpenExpense(item)} className="flex min-h-[60px] w-full items-center gap-3 text-left active:opacity-60">
              <CategoryIcon name={item.category} className="h-9 w-9" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base text-slate-900 dark:text-white">{item.title}</span>
                <span className={`block truncate ${muted}`}>{item.date ? say(item.date, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No date'} · {item.category}</span>
              </span>
              <span className="shrink-0 text-base font-medium tabular-nums text-slate-900 dark:text-white">{money(item.amount)}</span>
            </button>
          </li>
        ))}
      </ul>
      {items.length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)} className="min-h-[48px] w-full text-sm font-medium text-emerald-800 active:opacity-60 dark:text-emerald-300">
          Show more
        </button>
      )}
    </section>
  );
}

function FilterSheet({ filters, onChange, onClose, categoryNames, methods }) {
  const field = (name) => ({
    id: `filter-${name}`,
    value: filters[name],
    onChange: (e) => onChange({ ...filters, [name]: e.target.value }),
    className: 'form-input min-h-[48px] dark:[color-scheme:dark]'
  });
  const label = (name, text) => <label htmlFor={`filter-${name}`} className="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">{text}</label>;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="filter-title" className="glass-modal sheet" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 id="filter-title" className="text-lg font-semibold text-slate-900 dark:text-white">Filter</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={`${iconButton} -mr-3`}><X className="h-6 w-6" /></button>
        </div>
        <div>
          {label('category', 'Category')}
          <select {...field('category')}>
            <option value="">All categories</option>
            {categoryNames.map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
        <div>
          {label('method', 'Paid with')}
          <select {...field('method')}>
            <option value="">Any way</option>
            {methods.map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">{label('from', 'From')}<input type="date" {...field('from')} /></div>
          <div className="min-w-0">{label('to', 'To')}<input type="date" {...field('to')} /></div>
          <div className="min-w-0">{label('min', 'Lowest amount')}<input type="number" inputMode="decimal" placeholder="0" {...field('min')} /></div>
          <div className="min-w-0">{label('max', 'Highest amount')}<input type="number" inputMode="decimal" placeholder="Any" {...field('max')} /></div>
        </div>
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={() => { onChange(NO_FILTERS); onClose(); }} className="min-h-[48px] flex-1 rounded-xl bg-slate-100 text-base font-medium text-slate-800 active:opacity-70 dark:bg-night-control dark:text-slate-100">Clear</button>
          <button type="button" onClick={onClose} className="min-h-[48px] flex-1 rounded-xl bg-emerald-700 text-base font-semibold text-white active:opacity-80">Show expenses</button>
        </div>
      </div>
    </div>
  );
}

const contains = (expense, words) => {
  const text = [expense.title, expense.category, expense.location, expense.notes, expense.description, expense.amount]
    .filter(Boolean).join(' ').toLowerCase();
  return words.every((word) => text.includes(word));
};

export default function AppExpenses({ onOpenExpense, backHandler }) {
  const { expenses: ownExpenses, tracker, categories, paymentMethods, settings } = useApp();
  const expenses = tracker ? tracker.expenses : ownExpenses;
  const today = localDateStr();
  const [picked, setPicked] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [query, setQuery] = useState(null); // null while search is closed
  const [filters, setFilters] = useState(NO_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const money = (value) => `${settings.currency}${Number(value || 0).toLocaleString()}`;
  const view = useMemo(() => monthOf(expenses, month), [expenses, month]);
  const activeFilters = Object.values(filters).filter(Boolean).length;
  const words = (query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const isListing = words.length > 0 || activeFilters > 0;
  const isSearching = query !== null;

  const results = useMemo(() => (!isListing ? [] : expenses
    .filter((e) => contains(e, words)
      && (!filters.category || e.category === filters.category)
      && (!filters.method || (e.payment_method || 'Cash') === filters.method)
      && (!filters.from || e.date >= filters.from)
      && (!filters.to || e.date <= filters.to)
      && (!filters.min || e.amount >= Number(filters.min))
      && (!filters.max || e.amount <= Number(filters.max)))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))), [expenses, query, filters]);

  const leaveList = () => {
    setQuery(null);
    setFilters(NO_FILTERS);
  };

  // The phone's back button closes the filter sheet, then the search, before leaving the page
  useEffect(() => {
    backHandler.current = () => {
      if (isFilterOpen) setIsFilterOpen(false);
      else if (isSearching || isListing) leaveList();
      else return false;
      return true;
    };
    return () => { backHandler.current = null; };
  }, [isFilterOpen, isSearching, isListing]);

  const latestMonth = [today.slice(0, 7), ...expenses.map((e) => (e.date || '').slice(0, 7))].reduce((a, b) => (a > b ? a : b));
  const isLatest = month >= latestMonth;
  const goTo = (by) => {
    if (by > 0 && isLatest) return;
    const next = shiftMonth(month, by);
    setMonth(next);
    // Open on a day worth seeing: today, or the last day with something in it
    const used = monthOf(expenses, next).days.filter((d) => d.count > 0).pop();
    setPicked(next === today.slice(0, 7) ? today : used?.date || `${next}-01`);
  };
  const swipe = useSwipe({ onBack: () => goTo(-1), onForward: () => goTo(1) });
  const monthName = say(`${month}-01`, { month: 'long' });
  const pickedTotal = view.days.find((d) => d.date === picked)?.total || 0;

  const filterButton = (
    <button type="button" onClick={() => setIsFilterOpen(true)} aria-label={activeFilters ? `Filter, ${activeFilters} on` : 'Filter'} className={iconButton}>
      <SlidersHorizontal className="h-6 w-6" />
      {activeFilters > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />}
    </button>
  );

  return (
    <div className="space-y-4 pb-4">
      <SharedTrackerNotice />
      {isSearching || isListing ? (
        <div className="-mx-3 flex items-center">
          <button type="button" onClick={leaveList} aria-label="Back to calendar" className={iconButton}><ArrowLeft className="h-6 w-6" /></button>
          <input
            type="search"
            enterKeyHint="search"
            autoFocus={isSearching}
            aria-label="Search expenses"
            placeholder="Name, place or amount"
            value={query || ''}
            onChange={(e) => setQuery(e.target.value)}
            className="form-input min-h-[48px] min-w-0 flex-1"
          />
          {filterButton}
        </div>
      ) : (
        <div className="flex items-center justify-between">
          <PeriodNav unit="month" label={say(`${month}-01`, { month: 'short', year: 'numeric' })} onBack={() => goTo(-1)} onForward={() => goTo(1)} isLatest={isLatest} />
          <div className="-mr-3 flex">
            <button type="button" onClick={() => setQuery('')} aria-label="Search expenses" className={iconButton}><Search className="h-6 w-6" /></button>
            {filterButton}
          </div>
        </div>
      )}

      {isListing && <Results key={`${query}${JSON.stringify(filters)}`} items={results} money={money} onOpenExpense={tracker ? null : onOpenExpense} />}
      {!isListing && isSearching && <p className={`py-10 text-center ${muted}`}>Type what you bought, where, or how much.</p>}
      {!isListing && !isSearching && (
        <>
          <div {...swipe} className="space-y-3">
            <p className={`${muted} tabular-nums`}>{view.total > 0 ? `${money(view.total)} in ${monthName}` : `Nothing recorded in ${monthName}`}</p>
            <Calendar month={month} view={view} picked={picked} today={today} money={money} onPick={setPicked} />
          </div>
          <section className="space-y-3 pt-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {picked === today ? 'Today' : say(picked, { weekday: 'long', day: 'numeric', month: 'short' })}
              </h2>
              <span className="text-lg font-medium tabular-nums text-slate-900 dark:text-white">{money(pickedTotal)}</span>
            </div>
            <DaySlots date={picked} expenses={expenses} onOpenExpense={tracker ? null : onOpenExpense} />
          </section>
        </>
      )}

      {isFilterOpen && (
        <FilterSheet
          filters={filters}
          onChange={setFilters}
          onClose={() => setIsFilterOpen(false)}
          categoryNames={[...new Set((tracker ? expenses.map((e) => e.category) : categories.map((c) => (typeof c === 'string' ? c : c.name))).filter(Boolean))]}
          methods={paymentMethods?.length > 0 ? paymentMethods : ['Cash', 'UPI', 'Credit Card', 'Debit Card', 'Bank Transfer', 'Wallet']}
        />
      )}
    </div>
  );
}
