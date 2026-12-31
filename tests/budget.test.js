// Run with: node --test tests/*.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { budgetStatus, effectOf, plannedTotal, spentBefore } from '../src/budget.js';

const now = new Date(2026, 11, 22); // Tuesday
const spend = (amount, date, category = 'Food', more = {}) => ({ id: `${date}${amount}`, amount, date, category, ...more });
const overall = { category: 'Overall', amount: 4000, period: 'monthly' };

test('spending reduces what is left, and rent does not', () => {
  const s = budgetStatus(overall, [spend(1000, '2026-12-05'), spend(5000, '2026-12-01', 'Rent'), spend(900, '2026-11-30')], now);
  assert.deepEqual([s.spent, s.left, s.percent, s.daysLeft, s.perDay], [1000, 3000, 25, 10, 300]);
});

test('rent can have its own limit', () => {
  assert.equal(budgetStatus({ category: 'Rent', amount: 5000 }, [spend(5000, '2026-12-01', 'Rent')], now).left, 0);
});

test('a repeat that is still to come is kept aside, once', () => {
  const recharge = [spend(299, '2026-10-28', 'Bills', { repeats: true, id: 'r' }), spend(299, '2026-11-28', 'Bills', { repeats: true, repeat_id: 'r' })];
  const s = budgetStatus(overall, recharge, now);
  assert.deepEqual([s.spent, s.coming, s.left, s.free, s.perDay], [0, 299, 4000, 3701, 370]);
  // Already added this month: nothing more to come
  assert.equal(budgetStatus(overall, [...recharge, spend(299, '2026-12-20', 'Bills', { repeats: true, id: 'x' })], now).coming, 299);
  assert.equal(budgetStatus(overall, [spend(299, '2026-12-20', 'Bills', { repeats: true })], now).coming, 0);
});

test('an entry dated later this month is coming, not spent', () => {
  const s = budgetStatus(overall, [spend(500, '2026-12-30')], now);
  assert.deepEqual([s.spent, s.coming], [0, 500]);
});

test('a repeat on the 31st lands on the last day of a short month', () => {
  const s = budgetStatus(overall, [spend(100, '2026-12-31', 'Bills', { repeats: true })], new Date(2027, 1, 10));
  assert.equal(s.coming, 100);
});

test('weekly limits run Monday to Sunday', () => {
  const s = budgetStatus({ category: 'Food', amount: 700, period: 'weekly' }, [spend(200, '2026-12-21'), spend(90, '2026-12-20')], now);
  assert.deepEqual([s.from, s.to, s.spent, s.daysLeft], ['2026-12-21', '2026-12-27', 200, 6]);
});

test('never 100% while money is left, and over is the real percentage', () => {
  assert.equal(budgetStatus(overall, [spend(3999, '2026-12-05')], now).percent, 99);
  assert.equal(budgetStatus(overall, [spend(6000, '2026-12-05')], now).percent, 150);
  assert.equal(budgetStatus({ category: 'food ', amount: 0.3 }, [spend(0.1, '2026-12-05'), spend(0.2, '2026-12-06')], now).left, 0);
});

test('warns about the budget an expense goes over', () => {
  const food = { category: 'Food', amount: 2000 };
  const before = [spend(3900, '2026-12-05', 'Travel')];
  assert.equal(effectOf(spend(50, '2026-12-22'), [overall, food], before, now).budget, food);
  assert.equal(effectOf(spend(150, '2026-12-22'), [overall, food], before, now).budget, overall);
  assert.equal(effectOf(spend(150, '2026-11-22'), [overall, food], before, now), null);
});

test('helps to choose a limit', () => {
  assert.equal(spentBefore({ category: 'Food' }, [spend(80, '2026-11-01'), spend(20, '2026-11-30'), spend(5, '2026-12-01')], now), 100);
  assert.equal(plannedTotal([overall, { category: 'Food', amount: 100 }, { category: 'Rent', amount: 9000 }]), 100);
});
