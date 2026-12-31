import React, { useEffect, useState } from 'react';
import { Clock, Share2, TrendingUp, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { categoriesOf, summariseHome } from '../../homeSummary';
import { isRent, shiftMonth, sumOf } from '../../expenseDays';
import { OVERALL, budgetStatus } from '../../budget';
import AnimatedAmount from '../AnimatedAmount';
import PocketMoneyCard from '../PocketMoneyCard';
import { AppUpdateNotice } from './AppUpdateNotice';
import CategoryPie from './CategoryPie';
import ExpenseRow from './ExpenseRow';
import PeriodNav from './PeriodNav';
import ShareMonth from './ShareMonth';

const heading = 'text-lg font-semibold text-slate-900 dark:text-white';
const muted = 'text-sm text-content-muted dark:text-slate-400';
const card = 'rounded-card border border-border-subtle bg-white dark:border-night-line dark:bg-night-raised';

const dayName = (date, options) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, options);

// This month's spending, with the last seven days as bars. Tapping a bar opens that day.
function MonthCard({ home, budget, money, currency, isSyncing, picked, onPick }) {
  const highest = Math.max(1, ...home.days.map((d) => d.total));

  return (
    <section className="rounded-card bg-navy px-5 pb-3 pt-5 text-white">
      <div className="flex justify-between gap-3 text-base text-white/80">
        <h2>Spent in {dayName(home.today, { month: 'long' })}</h2>
        {isSyncing && <span role="status" className="text-sm">Updating</span>}
      </div>
      <p className="mt-1 break-words text-5xl font-semibold leading-tight tracking-tight tabular-nums">
        <AnimatedAmount id="app-month" value={home.spent} prefix={currency} />
      </p>
      {budget && (
        <p className={`mt-1 text-base tabular-nums ${budget.free < 0 ? 'text-forest-amber' : 'text-white/80'}`}>
          {budget.isOver
            ? `${money(-budget.left)} over your budget ${budget.periodName}`
            : `${money(budget.left)} left ${budget.periodName}${budget.perDay > 0 && budget.daysLeft > 1 ? `, about ${money(budget.perDay)} a day` : ''}`}
        </p>
      )}
      <div className="-mx-1 mt-4 flex">
        {home.days.map((d, i) => {
          const isToday = d.date === home.today;
          const color = d.total === 0 ? 'bg-white/20' : isToday ? 'bg-forest-amber' : 'bg-forest-mint';
          return (
            <button
              key={d.date}
              type="button"
              onClick={() => onPick(d.date)}
              aria-pressed={d.date === picked}
              aria-label={`${dayName(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${money(d.total)}`}
              className={`flex min-w-0 flex-1 flex-col items-center rounded-lg px-1 pb-1 pt-2 active:bg-white/10 ${d.date === picked ? 'bg-white/15' : ''}`}
            >
              <span className="flex h-20 w-full items-end">
                <span
                  className={`bar-up w-full rounded-md ${color}`}
                  style={{ height: `${d.total === 0 ? 6 : Math.max(12, (d.total / highest) * 100)}%`, animationDelay: `${i * 45}ms` }}
                />
              </span>
              <span className={`mt-2 text-sm leading-tight ${isToday || d.date === picked ? 'font-semibold text-white' : 'text-white/75'}`}>
                {dayName(d.date, { weekday: 'narrow' })}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-sm text-white/75">Tap a day to see what you spent</p>
    </section>
  );
}

function DayCard({ date, today, expenses, money, onOpenExpense, onClose }) {
  const items = expenses.filter((e) => e.date === date);
  return (
    <section key={date} className={`animate-fade-in overflow-hidden ${card}`} aria-live="polite">
      <div className="flex items-center gap-3 bg-emerald-50 py-2 pl-4 pr-1 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50">
        <span className="text-4xl font-medium tracking-tight tabular-nums" aria-hidden="true">{Number(date.slice(8))}</span>
        <h3 className="min-w-0 flex-1 text-sm leading-snug">
          <span className="block text-base font-semibold">{date === today ? 'Today' : dayName(date, { weekday: 'long' })}</span>
          <span className="sr-only">{Number(date.slice(8))} </span>
          {dayName(date, { month: 'long', year: 'numeric' })}
        </h3>
        <span className="shrink-0 text-xl font-semibold tabular-nums">{money(sumOf(items))}</span>
        <button type="button" onClick={onClose} aria-label="Close this day" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full active:bg-emerald-100 dark:active:bg-emerald-900">
          <X className="h-5 w-5" />
        </button>
      </div>
      {items.length === 0 ? <p className={`${muted} p-4`}>Nothing recorded.</p> : (
        <ul className="divide-y divide-border-subtle px-4 py-1 dark:divide-night-line">
          {items.map((item) => (
            <ExpenseRow key={item.id || item._id} item={item} detail={[item.category, item.time].filter(Boolean).join(', ')} money={money} onOpen={onOpenExpense} />
          ))}
        </ul>
      )}
    </section>
  );
}

function StatBox({ label, value, note, icon: Icon, color }) {
  return (
    <div className={`flex min-w-0 flex-col justify-between gap-2 p-3 ${card}`}>
      <div className="flex items-start justify-between gap-1">
        <span className="text-sm leading-tight text-content-muted dark:text-slate-400">{label}</span>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white" style={{ backgroundColor: color }}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <div>
        <p className="break-words text-lg font-semibold leading-tight tabular-nums text-slate-900 dark:text-white">{value}</p>
        <p className="mt-0.5 text-xs text-content-muted dark:text-slate-400">{note}</p>
      </div>
    </div>
  );
}

function Categories({ expenses, thisMonth, money, onOpenExpense, onShare }) {
  const [month, setMonth] = useState(thisMonth);
  const categories = categoriesOf(expenses, month);
  const monthName = dayName(`${month}-01`, { month: 'long', year: 'numeric' });
  const leavesOutRent = expenses.some((e) => e.date?.startsWith(month) && isRent(e));

  return (
    <section className={`p-4 ${card}`}>
      <div className="flex min-h-[28px] items-center justify-between">
        <h2 className={heading}>Category breakdown</h2>
        {categories.length > 0 && (
          <button type="button" onClick={() => onShare({ monthName, categories, leavesOutRent })} aria-label={`Share ${monthName}`} className="-my-3 -mr-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-night-control">
            <Share2 className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>
      <PeriodNav
        unit="month"
        label={monthName}
        onBack={() => setMonth(shiftMonth(month, -1))}
        onForward={() => setMonth(shiftMonth(month, 1))}
        isLatest={month >= thisMonth}
      />
      {categories.length === 0
        ? <p className={`${muted} py-6 text-center`}>Nothing recorded in this month.</p>
        : <CategoryPie key={month} categories={categories} money={money} onOpenExpense={onOpenExpense} />}
    </section>
  );
}

export default function AppHome({ onOpenExpense, onOpenPocketMoneyModal, onOpenPocketMoneyHistory, backHandler }) {
  const { user, expenses, budgets, settings, isSyncing } = useApp();
  const [picked, setPicked] = useState(null);
  const [sharing, setSharing] = useState(null);
  const firstName = user?.name?.trim().split(/\s+/)[0];
  const home = summariseHome(expenses);
  const overall = budgets.find((b) => b.category === OVERALL);
  const money = (value) => `${settings.currency}${Number(value || 0).toLocaleString()}`;

  // The phone's back button closes the share sheet before leaving the app
  useEffect(() => {
    backHandler.current = () => {
      if (!sharing) return false;
      setSharing(null);
      return true;
    };
    return () => { backHandler.current = null; };
  }, [sharing]);

  return (
    <>
    <div className="stagger space-y-4 pb-4">
      <header>
        <h1 className="truncate text-xl font-semibold text-slate-900 dark:text-white">{firstName ? `Hello, ${firstName}` : 'Hello'}</h1>
        <p className={muted}>{dayName(home.today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </header>
      <AppUpdateNotice />
      <MonthCard
        home={home} budget={overall && budgetStatus(overall, expenses)} money={money} currency={settings.currency} isSyncing={isSyncing}
        picked={picked} onPick={(date) => setPicked(date === picked ? null : date)}
      />
      {picked && <DayCard date={picked} today={home.today} expenses={expenses} money={money} onOpenExpense={onOpenExpense} onClose={() => setPicked(null)} />}
      <div className="grid grid-cols-2 gap-2">
        <StatBox label="This week" value={money(home.week)} note="Since Monday" icon={TrendingUp} color="#2f7de1" />
        <StatBox label="Today" value={money(home.todaySpent)} note={`${home.todayCount} ${home.todayCount === 1 ? 'entry' : 'entries'}`} icon={Clock} color="#f2603c" />
      </div>
      <PocketMoneyCard onAdd={onOpenPocketMoneyModal} onOpenHistory={onOpenPocketMoneyHistory} />
      <Categories expenses={expenses} thisMonth={home.month} money={money} onOpenExpense={onOpenExpense} onShare={setSharing} />
    </div>
    {sharing && <ShareMonth {...sharing} money={money} onClose={() => setSharing(null)} />}
    </>
  );
}
