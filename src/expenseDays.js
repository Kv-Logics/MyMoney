import { localDateStr } from './pocketMoney.js';
import { toPickerTime } from './expenseSuggestions.js';

// The five boxes of a day. `time` is what a new entry gets when it is added from that box.
export const SLOTS = [
  { id: 'breakfast', label: 'Breakfast', from: '04:00', time: '08:30', words: /\b(breakfast|tiffin)\b/i },
  { id: 'lunch', label: 'Lunch', from: '11:00', time: '13:00', words: /\blunch\b/i },
  { id: 'snacks', label: 'Snacks', from: '15:30', time: '17:00', words: /\b(snacks?|tea|coffee|chai|juice)\b/i },
  { id: 'dinner', label: 'Dinner', from: '19:00', time: '20:30', words: /\b(dinner|supper)\b/i },
  { id: 'other', label: 'Everything else' }
];

export const isRent = (expense) => (expense.category || '').toLowerCase() === 'rent';
const isMeal = (category) => /food|dining|restaurant|snack|meal/i.test(category || '');
const amountOf = (expense) => Number(expense.amount) || 0;
export const sumOf = (list) => list.reduce((total, item) => total + amountOf(item), 0);

function slotAt(time) {
  // Midnight to 4 belongs to the night before
  if (time < SLOTS[0].from) return 'dinner';
  return SLOTS.filter((slot) => slot.from && slot.from <= time).pop().id;
}

// A name like "Lunch" wins over the clock. Food with neither stays under everything else.
export function slotOf(expense) {
  if (!isMeal(expense.category)) return 'other';
  const named = SLOTS.find((slot) => slot.words?.test(expense.title || ''));
  if (named) return named.id;
  const time = toPickerTime(expense.time);
  return time ? slotAt(time) : 'other';
}

export function daySlots(expenses, date) {
  const items = expenses.filter((e) => e.date === date);
  return SLOTS.map((slot) => {
    const own = items.filter((e) => slotOf(e) === slot.id);
    return { ...slot, items: own, total: sumOf(own) };
  });
}

// What the add form starts with when opened from a box
export function newEntryFor(slotId, date, categoryNames, now = new Date()) {
  const slot = SLOTS.find((s) => s.id === slotId);
  if (!slot.time) return { date };
  const clock = now.toTimeString().slice(0, 5);
  const isNow = date === localDateStr(now) && slotAt(clock) === slotId;
  return { date, time: isNow ? clock : slot.time, category: categoryNames.find(isMeal) };
}

const totalsByDate = (expenses) => {
  const totals = new Map();
  expenses.forEach((e) => {
    if (!e.date) return;
    const day = totals.get(e.date) || { total: 0, count: 0 };
    totals.set(e.date, { total: day.total + amountOf(e), count: day.count + 1 });
  });
  return totals;
};

// Biggest day without rent, so one rent payment does not make every other day look empty
const highestOf = (expenses, days) => {
  const daily = totalsByDate(expenses.filter((e) => !isRent(e)));
  return Math.max(0, ...days.map((d) => daily.get(d.date)?.total || 0));
};

const dayEntry = (totals, date) => ({ date, ...(totals.get(date) || { total: 0, count: 0 }) });

// Weeks run Monday to Sunday. offset 0 is this week, -1 last week.
export function weekOf(expenses, offset = 0, now = new Date()) {
  const totals = totalsByDate(expenses);
  const monday = now.getDate() - ((now.getDay() + 6) % 7) + offset * 7;
  const days = Array.from({ length: 7 }, (_, i) =>
    dayEntry(totals, localDateStr(new Date(now.getFullYear(), now.getMonth(), monday + i))));
  return { days, total: sumOf(days.map((d) => ({ amount: d.total }))), highest: highestOf(expenses, days) };
}

export const shiftMonth = (month, by) => {
  const [year, number] = month.split('-').map(Number);
  return localDateStr(new Date(year, number - 1 + by, 1)).slice(0, 7);
};

// `blanks` is how many empty cells come before the 1st in a Monday-first grid
export function monthOf(expenses, month) {
  const [year, number] = month.split('-').map(Number);
  const totals = totalsByDate(expenses);
  const length = new Date(year, number, 0).getDate();
  const days = Array.from({ length }, (_, i) => dayEntry(totals, `${month}-${String(i + 1).padStart(2, '0')}`));
  return {
    days,
    blanks: (new Date(year, number - 1, 1).getDay() + 6) % 7,
    total: sumOf(days.map((d) => ({ amount: d.total }))),
    highest: highestOf(expenses, days)
  };
}

// Short enough for a calendar cell: 85, 940, 4.5k, 12k, 1.2L
export function shortAmount(value) {
  const trim = (n) => String(Math.floor(n * 10) / 10);
  if (value < 1000) return String(Math.round(value));
  if (value < 10000) return `${trim(value / 1000)}k`;
  if (value < 100000) return `${Math.floor(value / 1000)}k`;
  return value < 10000000 ? `${trim(value / 100000)}L` : `${trim(value / 10000000)}Cr`;
}
