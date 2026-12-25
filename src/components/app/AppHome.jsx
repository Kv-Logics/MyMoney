import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { summariseHome } from '../../homeSummary';
import { shortDate, summarisePocketMoney } from '../../pocketMoney';
import { categoryStyle } from '../CategoryIcon';
import AnimatedAmount from '../AnimatedAmount';
import { AppUpdateNotice } from './AppUpdateNotice';

const SHOWN_CATEGORIES = 5;
const SHOWN_GOALS = 3;
const textButton = 'min-h-[48px] text-sm font-medium text-emerald-800 active:opacity-60 dark:text-emerald-300';
const heading = 'text-lg font-semibold text-slate-900 dark:text-white';
const muted = 'text-sm text-content-muted dark:text-slate-400';

const dayName = (date, options) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, options);

function FlowRow({ label, amount, share, colour }) {
  return (
    <div>
      <div className="flex justify-between gap-3 text-sm">
        <span className="text-white/80">{label}</span>
        <span className="font-medium tabular-nums">{amount}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
        <div className={`bar-right h-full rounded-full ${colour}`} style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}

// Leads with what was kept. Until money in is recorded, it shows what moved and asks for the other half.
function MonthCard({ home, money, isSyncing, onAddEarnings }) {
  const month = dayName(home.today, { month: 'long' });
  const hasKept = home.kept > 0;
  const amount = hasKept ? home.kept : home.moneyOut;
  const widest = Math.max(home.moneyIn, home.moneyOut, 1);
  // Long amounts step down in size so the number stays on one line
  const { length } = money(amount);
  const amountSize = length > 10 ? 'text-3xl' : length > 8 ? 'text-4xl' : 'text-5xl';

  return (
    <section className="rounded-card bg-forest p-5 text-white">
      <div className="flex justify-between gap-3 text-sm text-white/80">
        <h2>{hasKept ? `Kept in ${month}` : `Moved in ${month}`}</h2>
        {isSyncing && <span role="status">Updating</span>}
      </div>
      <p className={`mt-1 ${amountSize} font-medium leading-tight tracking-tight tabular-nums`}>
        <AnimatedAmount id="app-month" value={amount} prefix={money.currency} />
      </p>
      {hasKept && (
        <p className="mt-1 text-base">
          {home.growth > 0
            ? `${money(home.growth)} more than last month`
            : `${Math.floor((home.kept / home.moneyIn) * 100)}% of what came in is still yours`}
        </p>
      )}

      {home.moneyIn > 0 && (
        <div className="mt-6 space-y-4">
          <FlowRow label="Money in" amount={money(home.moneyIn)} share={home.moneyIn / widest} colour="bg-forest-mint" />
          <FlowRow label="Money out" amount={money(home.moneyOut)} share={home.moneyOut / widest} colour="bg-white/70" />
        </div>
      )}
      {home.moneyIn <= 0 && <p className="mt-1 text-base text-white/90">Record what came in to see what you keep.</p>}
      <button type="button" onClick={onAddEarnings} className="mt-5 min-h-[48px] w-full rounded-xl bg-white px-4 text-base font-semibold text-forest active:opacity-80">
        Record earnings
      </button>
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

function Week({ home, money }) {
  const [picked, setPicked] = useState(home.today);
  const day = home.days.find((d) => d.date === picked) || home.days[6];
  const highest = Math.max(1, ...home.days.map((d) => d.total));

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={heading}>Last 7 days</h2>
        <span className="text-lg font-medium tabular-nums text-slate-900 dark:text-white">{money(home.weekTotal)}</span>
      </div>
      <p className={`${muted} tabular-nums`}>{money(Math.round(home.weekTotal / 7))} a day on average, without rent</p>

      <div className="mt-3 flex gap-1">
        {home.days.map((d) => {
          const isPicked = d.date === day.date;
          return (
            <button
              key={d.date}
              type="button"
              onClick={() => setPicked(d.date)}
              aria-pressed={isPicked}
              aria-label={`${dayName(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${money(d.total)}`}
              className="flex flex-1 flex-col items-center rounded-lg pb-1 pt-2 active:bg-slate-100 dark:active:bg-night-control"
            >
              <span className="flex h-24 w-full items-end px-1.5">
                <span
                  className={`bar-up w-full rounded-md ${isPicked ? 'bg-emerald-700 dark:bg-emerald-400' : 'bg-emerald-700/25 dark:bg-emerald-400/30'}`}
                  style={{ height: `${Math.max(4, (d.total / highest) * 100)}%` }}
                />
              </span>
              <span className={`mt-2 text-xs ${isPicked ? 'font-semibold text-slate-900 dark:text-white' : 'text-content-muted dark:text-slate-400'}`}>
                {dayName(d.date, { weekday: 'short' })}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-sm text-slate-700 tabular-nums dark:text-slate-300" aria-live="polite">
        {day.date === home.today ? 'Today' : dayName(day.date, { weekday: 'long' })}: {day.count === 0
          ? 'nothing spent'
          : `${money(day.total)} in ${day.count} ${day.count === 1 ? 'entry' : 'entries'}`}
      </p>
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
        {deposits.length > 0 && (
          <span className="text-lg font-medium tabular-nums text-slate-900 dark:text-white">
            {box.available > 0 ? `${money(box.available)} ready` : 'All used'}
          </span>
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

export default function AppHome({ onAddExpense, onAddEarnings, onOpenPocketMoneyModal, onOpenPocketMoneyHistory }) {
  const { user, expenses, dailyProfits, savingsGoals, pocketMoneyData, settings, setActiveTab, isSyncing } = useApp();
  const firstName = user?.name?.trim().split(/\s+/)[0];
  const home = summariseHome({ expenses, profits: dailyProfits, deposits: pocketMoneyData?.deposits, goals: savingsGoals });
  const money = (value) => `${settings.currency}${Number(value || 0).toLocaleString()}`;
  money.currency = settings.currency;

  return (
    <div className="stagger space-y-7 pb-4">
      <header className="!-mb-3">
        <h1 className="truncate text-xl font-semibold text-slate-900 dark:text-white">{firstName ? `Hello, ${firstName}` : 'Hello'}</h1>
        <p className={muted}>{dayName(home.today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </header>
      <AppUpdateNotice />
      <MonthCard home={home} money={money} isSyncing={isSyncing} onAddEarnings={onAddEarnings} />
      <Building home={home} money={money} onOpenGoals={() => setActiveTab('budgets')} />
      {expenses.length === 0 ? (
        <section>
          <h2 className={heading}>Where your money works</h2>
          <p className={muted}>Add an expense and you will see where your money goes.</p>
          <button type="button" onClick={onAddExpense} className={textButton}>Add your first expense</button>
        </section>
      ) : (
        <>
          {home.categories.length > 0 && <Categories home={home} money={money} onOpenReports={() => setActiveTab('reports')} />}
          <Week home={home} money={money} />
        </>
      )}
      <PocketMoney money={money} onAdd={onOpenPocketMoneyModal} onOpenHistory={onOpenPocketMoneyHistory} />
    </div>
  );
}
