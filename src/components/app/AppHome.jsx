import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { summariseHome } from '../../homeSummary';
import { sumOf, weekOf } from '../../expenseDays';
import { shortDate, summarisePocketMoney } from '../../pocketMoney';
import { categoryStyle } from '../CategoryIcon';
import AnimatedAmount from '../AnimatedAmount';
import { AppUpdateNotice } from './AppUpdateNotice';
import DaySlots from './DaySlots';
import PeriodNav from './PeriodNav';
import { useSwipe } from './useSwipe';

const SHOWN_CATEGORIES = 5;
const SHOWN_GOALS = 3;
const textButton = 'min-h-[48px] text-sm font-medium text-emerald-800 active:opacity-60 dark:text-emerald-300';
const heading = 'text-lg font-semibold text-slate-900 dark:text-white';
const muted = 'text-sm text-content-muted dark:text-slate-400';

const dayName = (date, options) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, options);

// Counts the habit, not income: a day you write down is a day won, whatever was spent.
function MonthCard({ home, money, isSyncing, onOpenGoals }) {
  const month = dayName(home.today, { month: 'long' });
  const wins = [
    home.setAside > 0 && `${money(home.setAside)} set aside for what you are building.`,
    home.lighter > 0 && `${money(home.lighter)} lighter than this point last month.`
  ].filter(Boolean);

  return (
    <section className="rounded-card bg-forest p-5 text-white">
      <div className="flex justify-between gap-3 text-sm text-white/80">
        <h2>Money days in {month}</h2>
        {isSyncing && <span role="status">Updating</span>}
      </div>
      <p className="mt-1 text-5xl font-medium leading-tight tracking-tight tabular-nums">
        <AnimatedAmount id="app-days" value={home.tracked} prefix="" />
      </p>
      <div className="mt-3 flex gap-[3px]" aria-hidden="true">
        {Array.from({ length: home.daysInMonth }, (_, i) => (
          <span key={i} className={`h-6 flex-1 rounded-sm ${home.trackedDays[i] ? 'bg-forest-mint' : i < home.trackedDays.length ? 'bg-white/25' : 'bg-white/10'}`} />
        ))}
      </div>
      <p className="mt-4 text-base">
        {home.tracked === 0
          ? 'Big money starts with knowing the small money. Write down one thing today.'
          : 'You know where your money went on each of these days. That is how wealth is run.'}
      </p>
      {wins.map((win) => <p key={win} className="mt-2 text-base text-forest-mint tabular-nums">{win}</p>)}
      <button type="button" onClick={onOpenGoals} className="mt-5 min-h-[48px] w-full rounded-xl bg-white px-4 text-base font-semibold text-forest active:opacity-80">
        Put money towards a goal
      </button>
    </section>
  );
}

function Today({ home, money, onOpenExpense }) {
  const { expenses } = useApp();
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className={heading}>Today</h2>
        <span className="text-lg font-medium tabular-nums text-slate-900 dark:text-white">{money(sumOf(expenses.filter((e) => e.date === home.today)))}</span>
      </div>
      <DaySlots date={home.today} expenses={expenses} onOpenExpense={onOpenExpense} />
    </section>
  );
}

function Building({ home, money, onOpenGoals }) {
  return (
    <section>
      <h2 className={heading}>What you are building</h2>
      {home.goals.length === 0 ? (
        <p className={muted}>Name one thing worth building, and put money towards it each month.</p>
      ) : (
        <ul className="mt-3 space-y-4">
          {home.goals.slice(0, SHOWN_GOALS).map((goal) => (
            <li key={goal.id}>
              <div className="flex items-baseline justify-between gap-3 text-base text-slate-900 dark:text-white">
                <span className="min-w-0 truncate">{goal.title}</span>
                <span className="font-medium tabular-nums">{goal.share >= 1 ? 'Done' : `${Math.floor(goal.share * 100)}%`}</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/70 dark:bg-night-control" aria-hidden="true">
                <div className="bar-right h-full rounded-full bg-emerald-600 dark:bg-emerald-400" style={{ width: `${goal.share * 100}%` }} />
              </div>
              <p className={`mt-1 ${muted} tabular-nums`}>{money(goal.saved)} built towards {money(goal.target)}</p>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={onOpenGoals} className={textButton}>
        {home.goals.length === 0 ? 'Start a goal' : 'Add to a goal'}
      </button>
    </section>
  );
}

// Swipe or use the arrows to change week. Tap a day to see everything recorded on it.
function Week({ money, today, onOpenExpense }) {
  const { expenses } = useApp();
  const [offset, setOffset] = useState(0);
  const [picked, setPicked] = useState(today);
  const week = weekOf(expenses, offset);
  const items = expenses.filter((e) => e.date === picked);

  const goTo = (by) => {
    if (offset + by > 0) return;
    const { days } = weekOf(expenses, offset + by);
    setOffset(offset + by);
    setPicked(offset + by === 0 ? today : (days.filter((d) => d.count > 0).pop() || days[6]).date);
  };
  const swipe = useSwipe({ onBack: () => goTo(-1), onForward: () => goTo(1) });
  const name = offset === 0 ? 'This week' : offset === -1 ? 'Last week' : `${shortDate(week.days[0].date)} to ${shortDate(week.days[6].date)}`;

  return (
    <section>
      <div {...swipe}>
        <div className="flex items-center justify-between gap-2">
          <PeriodNav unit="week" label={name} onBack={() => goTo(-1)} onForward={() => goTo(1)} isLatest={offset === 0} />
          <span className="shrink-0 text-lg font-medium tabular-nums text-slate-900 dark:text-white">{money(week.total)}</span>
        </div>
        <div key={offset} className="mt-2 flex gap-1">
          {week.days.map((d) => {
            const isPicked = d.date === picked;
            return (
              <button
                key={d.date}
                type="button"
                disabled={d.date > today && d.count === 0}
                onClick={() => setPicked(d.date)}
                aria-pressed={isPicked}
                aria-label={`${dayName(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${money(d.total)}`}
                className="flex min-w-0 flex-1 flex-col items-center rounded-lg pb-1 pt-2 active:bg-slate-100 disabled:opacity-40 dark:active:bg-night-control"
              >
                <span className="flex h-24 w-full items-end px-1.5">
                  <span
                    className={`bar-up w-full rounded-md ${isPicked ? 'bg-emerald-700 dark:bg-emerald-400' : 'bg-emerald-700/25 dark:bg-emerald-400/30'}`}
                    style={{ height: `${Math.min(100, Math.max(4, (d.total / (week.highest || d.total || 1)) * 100))}%` }}
                  />
                </span>
                <span className={`mt-2 text-xs ${isPicked ? 'font-semibold text-slate-900 dark:text-white' : 'text-content-muted dark:text-slate-400'}`}>
                  {dayName(d.date, { weekday: 'short' })}
                </span>
                <span className={`text-xs tabular-nums ${isPicked ? 'font-semibold text-slate-900 dark:text-white' : 'text-content-muted dark:text-slate-400'}`}>{Number(d.date.slice(8))}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div key={picked} className="animate-fade-in mt-3" aria-live="polite">
        <h3 className="flex items-baseline justify-between gap-3 text-base font-semibold text-slate-900 dark:text-white">
          <span>{picked === today ? 'Today' : dayName(picked, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <span className="font-medium tabular-nums">{money(sumOf(items))}</span>
        </h3>
        {items.length === 0 && <p className={`${muted} py-2`}>Nothing recorded.</p>}
        <ul>
          {items.map((item) => (
            <li key={item.id || item._id}>
              <button type="button" onClick={() => onOpenExpense(item)} className="flex min-h-[48px] w-full items-center gap-3 text-left text-base text-slate-900 active:opacity-60 dark:text-white">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{item.title}</span>
                  <span className={`block truncate ${muted}`}>{item.category}{item.time ? `, ${item.time}` : ''}</span>
                </span>
                <span className="shrink-0 tabular-nums">{money(item.amount)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Categories({ home, money, onOpenReports }) {
  const [openName, setOpenName] = useState(null);

  return (
    <section>
      <h2 className={heading}>Where your money works</h2>
      <ul className="mt-2">
        {home.categories.slice(0, SHOWN_CATEGORIES).map(({ name, total, share, items }) => {
          const isOpen = openName === name;
          return (
            <li key={name}>
              <button
                type="button"
                onClick={() => setOpenName(isOpen ? null : name)}
                aria-expanded={isOpen}
                className="block min-h-[56px] w-full py-2 text-left active:opacity-60"
              >
                <span className="flex items-center gap-3 text-base text-slate-900 dark:text-white">
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  <span className={`${muted} tabular-nums`}>{Math.round(share * 100)}%</span>
                  <span className="font-medium tabular-nums">{money(total)}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </span>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-200/70 dark:bg-night-control">
                  <span className="bar-right block h-full rounded-full" style={{ width: `${share * 100}%`, backgroundColor: categoryStyle(name).color }} />
                </span>
              </button>
              {isOpen && (
                <ul className="animate-fade-in pb-3 pt-1">
                  {items.map((item) => (
                    <li key={item.id || item._id} className="flex items-baseline gap-3 py-1.5 text-sm text-slate-700 dark:text-slate-300">
                      <span className="w-14 shrink-0 text-content-muted dark:text-slate-400">{shortDate(item.date)}</span>
                      <span className="min-w-0 flex-1 truncate">{item.title || name}</span>
                      <span className="tabular-nums">{money(item.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={onOpenReports} className={textButton}>
        {home.categories.length > SHOWN_CATEGORIES ? `See all ${home.categories.length} in reports` : 'Open reports'}
      </button>
    </section>
  );
}

function PocketMoney({ money, onAdd, onOpenHistory }) {
  const { pocketMoneyData, expenses } = useApp();
  const deposits = pocketMoneyData?.deposits || [];
  const box = summarisePocketMoney(deposits, expenses);

  return (
    <section className="border-t border-border-subtle pt-5 dark:border-night-line">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={heading}>Pocket money</h2>
        {box.available > 0 && (
          <span className="text-lg font-medium tabular-nums text-slate-900 dark:text-white">{money(box.available)} ready</span>
        )}
      </div>
      <p className={`${muted} tabular-nums`}>
        {deposits.length === 0
          ? 'Record what you receive from family.'
          : box.since
            ? `${money(box.received)} received, ${money(box.spent)} used since ${shortDate(box.since)}`
            : 'Nothing to spend yet'}
      </p>
      {box.upcomingTotal > 0 && (
        <p className={`${muted} tabular-nums`}>{money(box.upcomingTotal)} more coming, next on {shortDate(box.nextDate)}</p>
      )}
      <div className="flex gap-6">
        <button type="button" onClick={onAdd} className={textButton}>Add pocket money</button>
        {deposits.length > 0 && <button type="button" onClick={onOpenHistory} className={textButton}>History</button>}
      </div>
    </section>
  );
}

export default function AppHome({ onOpenExpense, onOpenPocketMoneyModal, onOpenPocketMoneyHistory }) {
  const { user, expenses, savingsGoals, settings, setActiveTab, isSyncing } = useApp();
  const firstName = user?.name?.trim().split(/\s+/)[0];
  const home = summariseHome({ expenses, goals: savingsGoals });
  const money = (value) => `${settings.currency}${Number(value || 0).toLocaleString()}`;
  const openGoals = () => setActiveTab('budgets');

  return (
    <div className="stagger space-y-7 pb-4">
      <header className="!-mb-3">
        <h1 className="truncate text-xl font-semibold text-slate-900 dark:text-white">{firstName ? `Hello, ${firstName}` : 'Hello'}</h1>
        <p className={muted}>{dayName(home.today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </header>
      <AppUpdateNotice />
      <MonthCard home={home} money={money} isSyncing={isSyncing} onOpenGoals={openGoals} />
      <Today home={home} money={money} onOpenExpense={onOpenExpense} />
      <Building home={home} money={money} onOpenGoals={openGoals} />
      {expenses.length > 0 && <Week money={money} today={home.today} onOpenExpense={onOpenExpense} />}
      {home.categories.length > 0 && <Categories home={home} money={money} onOpenReports={() => setActiveTab('reports')} />}
      <PocketMoney money={money} onAdd={onOpenPocketMoneyModal} onOpenHistory={onOpenPocketMoneyHistory} />
    </div>
  );
}
