export function localDateStr(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function shortDate(dateStr) {
  const date = new Date(`${dateStr}T00:00:00`);
  if (isNaN(date)) return dateStr;
  const options = { day: 'numeric', month: 'short' };
  if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric';
  return date.toLocaleDateString(undefined, options);
}

// Same rules as compute_pocket_money_summary on the server. Worked out here too so the
// balance follows every expense change straight away, in the phone's own time zone.
export function summarisePocketMoney(deposits, expenses, today = localDateStr()) {
  const sum = (list) => list.reduce((total, item) => total + (Number(item.amount) || 0), 0);
  const startOf = (deposit) => deposit.start_date || today;

  const active = deposits.filter((d) => startOf(d) <= today);
  const upcoming = deposits.filter((d) => startOf(d) > today);
  const since = active.map(startOf).sort()[0] || null;
  const spent = since
    ? sum(expenses.filter((e) => e.date >= since && e.date <= today && (e.category || '').toLowerCase() !== 'rent'))
    : 0;

  const received = sum(active);
  return {
    received,
    spent,
    available: received - spent,
    since,
    upcomingTotal: sum(upcoming),
    nextDate: upcoming.map(startOf).sort()[0] || null
  };
}
