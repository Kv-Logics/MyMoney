import { localDateStr } from './pocketMoney.js';
import { isRent, nextRepeat, sumOf } from './expenseDays.js';

export const OVERALL = 'Overall';
const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
const cents = (value) => Math.round(value * 100) / 100;

// ChatGPT used to save a limit under this name; it covers all everyday spending too
const coversAll = (category) => same(category, OVERALL) || same(category, 'Weekly Allowance');

export const budgetName = (budget) => (same(budget.category, OVERALL) ? 'everything' : budget.category);

// The overall budget leaves rent out, like every other total in the app. Rent can have its own limit.
const counts = (budget, expense) => (coversAll(budget.category) ? !isRent(expense) : same(budget.category, expense.category));

function rangeOf(budget, now) {
  const day = (offset) => localDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
  const weekday = (now.getDay() + 6) % 7;
  if (budget.period === 'weekly') return { from: day(-weekday), to: day(6 - weekday), daysLeft: 7 - weekday };
  const length = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return { from: day(1 - now.getDate()), to: day(length - now.getDate()), daysLeft: length - now.getDate() + 1 };
}

// Repeating expenses that will be added by themselves after today, one per rule
function comingRepeats(expenses, today) {
  const rules = new Map();
  expenses.filter((e) => e.repeats && e.date).forEach((e) => {
    const id = e.repeat_id || e.id || e._id;
    rules.set(id, [...(rules.get(id) || []), e]);
  });
  return [...rules.values()].map((entries) => {
    const latest = entries.reduce((a, b) => (b.date > a.date ? b : a));
    // A repeat on the 31st falls on the 28th in February, so the highest day is the real one
    const anchor = entries.reduce((a, b) => (b.date.slice(8) > a.date.slice(8) ? b : a));
    return { ...latest, date: nextRepeat(anchor.date, today > latest.date ? today : latest.date) };
  });
}

// Everything the screens show about one budget. `coming` is money already promised: repeats due
// and entries dated later in the same month or week.
export function budgetStatus(budget, expenses, now = new Date()) {
  const today = localDateStr(now);
  const range = rangeOf(budget, now);
  const own = expenses.filter((e) => e.date && counts(budget, e));
  const isLater = (e) => e.date > today && e.date <= range.to;

  const limit = Number(budget.amount) || 0;
  const spent = cents(sumOf(own.filter((e) => e.date >= range.from && e.date <= today)));
  const coming = cents(sumOf([...own, ...comingRepeats(own, today)].filter(isLater)));
  const left = cents(limit - spent);
  const free = cents(left - coming);
  const used = limit > 0 ? (spent / limit) * 100 : 0;

  return {
    ...range,
    limit,
    spent,
    coming,
    left,
    free,
    isOver: left < 0,
    isTight: left >= 0 && (free < 0 || used >= 80),
    // Never says 100% while something is left
    percent: left > 0 ? Math.min(99, Math.round(used)) : Math.round(used),
    perDay: free > 0 ? Math.floor(free / range.daysLeft) : 0,
    periodName: budget.period === 'weekly' ? 'this week' : 'this month'
  };
}

// What an expense would do to the budgets it belongs to. Returns the one worth telling about:
// a budget it goes over, else the category's own, else the overall one.
export function effectOf(expense, budgets, otherExpenses, now = new Date()) {
  const hit = budgets
    .filter((b) => counts(b, expense))
    .map((budget) => ({ budget, ...budgetStatus(budget, [...otherExpenses, expense], now) }))
    .filter((b) => expense.date >= b.from && expense.date <= b.to)
    .sort((a, b) => coversAll(a.budget.category) - coversAll(b.budget.category));
  return hit.find((b) => b.free < 0) || hit[0] || null;
}

// Total of the monthly category limits that share the overall budget
export const plannedTotal = (budgets) => sumOf(budgets.filter((b) => !coversAll(b.category) && !isRent(b) && b.period !== 'weekly'));

// Helps to pick a limit: what was spent on it in the last full month or week
export function spentBefore(budget, expenses, now = new Date()) {
  const lastDay = budget.period === 'weekly'
    ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - 1)
    : new Date(now.getFullYear(), now.getMonth(), 0);
  return budgetStatus({ ...budget, amount: 0 }, expenses, lastDay).spent;
}
