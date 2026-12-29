import { localDateStr } from './pocketMoney.js';
import { isRent, sumOf } from './expenseDays.js';

const DAYS_SHOWN = 7;

// The figures on the app's home page. Rent is left out, so one payment does not drown the everyday spending.
export function summariseHome(expenses, now = new Date()) {
  const dayBefore = (days) => localDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
  const today = dayBefore(0);
  const month = today.slice(0, 7);
  const monday = dayBefore((now.getDay() + 6) % 7);
  const daily = expenses.filter((e) => e.date && !isRent(e));
  const todays = daily.filter((e) => e.date === today);

  return {
    today,
    month,
    spent: sumOf(daily.filter((e) => e.date.startsWith(month))),
    week: sumOf(daily.filter((e) => e.date >= monday && e.date <= today)),
    todaySpent: sumOf(todays),
    todayCount: todays.length,
    // The last seven days, ending today
    days: Array.from({ length: DAYS_SHOWN }, (_, i) => {
      const date = dayBefore(DAYS_SHOWN - 1 - i);
      return { date, total: sumOf(daily.filter((e) => e.date === date)) };
    })
  };
}

// One month's spending by category, biggest first, without rent
export function categoriesOf(expenses, month) {
  const items = expenses.filter((e) => e.date?.startsWith(month) && !isRent(e));
  const total = sumOf(items);
  const byName = new Map();
  items.forEach((e) => {
    const name = e.category || 'Other';
    byName.set(name, [...(byName.get(name) || []), e]);
  });
  return [...byName]
    .map(([name, own]) => ({
      name,
      total: sumOf(own),
      share: total > 0 ? sumOf(own) / total : 0,
      items: [...own].sort((a, b) => b.date.localeCompare(a.date))
    }))
    .sort((a, b) => b.total - a.total);
}
