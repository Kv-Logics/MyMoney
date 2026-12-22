// Auto-fill for the expense form, worked out from the person's own past expenses.

// Used only for a title with no history. Whole words, so "parent" is not "rent".
const FIRST_GUESSES = [
  { words: /\b(petrol|diesel|fuel|cng)\b/i, category: /fuel|petrol/i },
  { words: /\b(grocery|groceries|vegetables?|milk|rice|fruits?|supermarket)\b/i, category: /grocer|provision/i },
  { words: /\b(tea|coffee|lunch|dinner|breakfast|snacks?|juice|biryani|dosa|pizza|burger|restaurant|swiggy|zomato)\b/i, category: /food|dining|meal/i },
  { words: /\b(bus|train|metro|taxi|cab|auto|uber|ola|rapido|flight|parking|toll)\b/i, category: /travel|transport/i },
  { words: /\b(rent)\b/i, category: /rent/i },
  { words: /\b(medicines?|doctor|hospital|pharmacy|tablets?|clinic)\b/i, category: /medic|health/i },
  { words: /\b(electricity|recharge|internet|wifi|broadband|gas cylinder|water bill)\b/i, category: /utilit|bill|electric/i },
  { words: /\b(movie|cinema|netflix|spotify|game)\b/i, category: /entertain|movie/i },
  { words: /\b(shirt|shoes|dress|clothes|amazon|flipkart|myntra)\b/i, category: /shop|cloth/i },
  { words: /\b(books?|tuition|college|school|exam|course)\b/i, category: /educat|school|college/i }
];

const keyOf = (title) => (title || '').trim().toLowerCase();

const newestFirst = (a, b) =>
  (b.date || '').localeCompare(a.date || '') || (b.created_at || '').localeCompare(a.created_at || '');

// One entry per title, most used first, holding the details from its latest use.
export function pastTitles(expenses) {
  const byTitle = new Map();
  [...expenses].sort(newestFirst).forEach((e) => {
    const key = keyOf(e.title);
    if (!key) return;
    const known = byTitle.get(key);
    if (known) known.count += 1;
    else {
      byTitle.set(key, {
        key,
        title: e.title.trim(),
        amount: e.amount,
        category: e.category,
        paymentMethod: e.payment_method,
        count: 1
      });
    }
  });
  return [...byTitle.values()].sort((a, b) => b.count - a.count);
}

export function matchTitles(past, typed, limit = 4) {
  const query = keyOf(typed);
  if (!query) return past.slice(0, limit);
  const starts = past.filter((p) => p.key !== query && p.key.startsWith(query));
  const contains = past.filter((p) => p.key.includes(` ${query}`) && !p.key.startsWith(query));
  return [...starts, ...contains].slice(0, limit);
}

// What to fill in for a typed title: the last use of that title, else a guess from its words.
export function detailsFor(past, title, categoryNames) {
  const known = past.find((p) => p.key === keyOf(title));
  if (known) return { category: known.category, paymentMethod: known.paymentMethod };
  const guess = FIRST_GUESSES.find((g) => g.words.test(title));
  return { category: guess && categoryNames.find((name) => guess.category.test(name)) };
}

export function lastPaymentMethod(expenses) {
  return [...expenses].sort(newestFirst).find((e) => e.payment_method)?.payment_method;
}

export function byMostUsed(categoryNames, expenses) {
  const uses = {};
  expenses.forEach((e) => { uses[e.category] = (uses[e.category] || 0) + 1; });
  return [...categoryNames].sort((a, b) => (uses[b] || 0) - (uses[a] || 0));
}

// Times are stored as "09:05 AM"; the time picker needs "09:05".
export function toPickerTime(stored) {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i.exec((stored || '').trim());
  if (!match) return '';
  let hours = Number(match[1]);
  const half = match[3]?.toLowerCase();
  if (half) hours = (hours % 12) + (half === 'pm' ? 12 : 0);
  return hours < 24 && Number(match[2]) < 60 ? `${String(hours).padStart(2, '0')}:${match[2]}` : '';
}

export function toStoredTime(picked) {
  if (!picked) return '';
  const [hours, minutes] = picked.split(':');
  const h = Number(hours);
  return `${String(h % 12 || 12).padStart(2, '0')}:${minutes} ${h < 12 ? 'AM' : 'PM'}`;
}
