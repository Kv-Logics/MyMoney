import { localDateStr } from './pocketMoney.js';

const isRent = (expense) => (expense.category || '').toLowerCase() === 'rent';
const total = (list) => list.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

// Money in is earnings (losses count against it) plus pocket money received. Money out is every expense.
function flowOf(month, { expenses, profits, deposits }) {
  const moneyIn = total(profits.filter((p) => p.date?.startsWith(month)))
    + total(deposits.filter((d) => d.start_date?.startsWith(month)));
  const moneyOut = total(expenses.filter((e) => e.date?.startsWith(month)));
  return { moneyIn, moneyOut, kept: moneyIn - moneyOut };
}

// Everything the app's home page says: what came in, what was kept, what is being built, where money goes.
export function summariseHome({ expenses, profits = [], deposits = [], goals = [] }, now = new Date()) {
  const today = localDateStr(now);
  const month = today.slice(0, 7);
  const lastMonth = localDateStr(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7);
  // A deposit dated later this month has not arrived yet
  const records = {
    expenses,
    profits: profits.filter((p) => p.date <= today),
    deposits: deposits.map((d) => ({ ...d, start_date: d.start_date || today })).filter((d) => d.start_date <= today)
  };
  const flow = flowOf(month, records);
  const lastFlow = flowOf(lastMonth, records);

  const daily = expenses.filter((e) => e.date && !isRent(e));
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = localDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i)));
    const items = daily.filter((e) => e.date === date);
    return { date, total: total(items), count: items.length };
  });

  const byCategory = new Map();
  expenses.filter((e) => e.date?.startsWith(month)).forEach((e) => {
    const name = e.category || 'Other';
    byCategory.set(name, [...(byCategory.get(name) || []), e]);
  });
  const categories = [...byCategory]
    .map(([name, items]) => ({
      name,
      total: total(items),
      share: flow.moneyOut > 0 ? total(items) / flow.moneyOut : 0,
      items: [...items].sort((a, b) => b.date.localeCompare(a.date))
    }))
    .sort((a, b) => b.total - a.total);

  return {
    today,
    ...flow,
    // Only a real gain on a month that had money in is worth comparing
    growth: flow.kept > 0 && lastFlow.moneyIn > 0 && flow.kept > lastFlow.kept ? flow.kept - lastFlow.kept : 0,
    days,
    weekTotal: days.reduce((sum, day) => sum + day.total, 0),
    categories,
    goals: goals.map((goal) => {
      const saved = Number(goal.saved_amount) || 0;
      const target = Number(goal.target_amount) || 0;
      return { id: goal.id || goal._id, title: goal.title, saved, target, share: target ? Math.min(1, saved / target) : 0 };
    })
  };
}
