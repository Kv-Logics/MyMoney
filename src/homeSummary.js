import { localDateStr } from './pocketMoney.js';
import { isRent, sumOf } from './expenseDays.js';

// Everything the app's home page says. Nothing here depends on earning, so it works for a student with no income.
export function summariseHome({ expenses, goals = [] }, now = new Date()) {
  const today = localDateStr(now);
  const month = today.slice(0, 7);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = localDateStr(lastMonthStart).slice(0, 7);
  const daysInLastMonth = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  const sameDayLastMonth = `${lastMonth}-${String(Math.min(now.getDate(), daysInLastMonth)).padStart(2, '0')}`;

  const past = expenses.filter((e) => e.date && e.date <= today);
  const thisMonth = past.filter((e) => e.date.startsWith(month));
  const lastSoFar = past.filter((e) => e.date.startsWith(lastMonth) && e.date <= sameDayLastMonth);
  const daily = (list) => sumOf(list.filter((e) => !isRent(e)));
  const trackedDates = new Set(thisMonth.map((e) => e.date));
  const lastTracked = new Set(lastSoFar.map((e) => e.date)).size;
  const total = sumOf(thisMonth);

  const byCategory = new Map();
  thisMonth.forEach((e) => {
    const name = e.category || 'Other';
    byCategory.set(name, [...(byCategory.get(name) || []), e]);
  });

  return {
    today,
    tracked: trackedDates.size,
    trackedDays: Array.from({ length: now.getDate() }, (_, i) => trackedDates.has(`${month}-${String(i + 1).padStart(2, '0')}`)),
    daysInMonth: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
    // Only fair when this month is recorded at least as fully as last month was
    lighter: lastTracked > 0 && trackedDates.size >= lastTracked ? Math.max(0, daily(lastSoFar) - daily(thisMonth)) : 0,
    categories: [...byCategory]
      .map(([name, items]) => ({
        name,
        total: sumOf(items),
        share: total > 0 ? sumOf(items) / total : 0,
        items: [...items].sort((a, b) => b.date.localeCompare(a.date))
      }))
      .sort((a, b) => b.total - a.total),
    setAside: goals.reduce((sum, goal) => sum + (Number(goal.saved_amount) || 0), 0),
    goals: goals.map((goal) => {
      const saved = Number(goal.saved_amount) || 0;
      const target = Number(goal.target_amount) || 0;
      return { id: goal.id || goal._id, title: goal.title, saved, target, share: target ? Math.min(1, saved / target) : 0 };
    })
  };
}
