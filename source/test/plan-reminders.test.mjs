import test from 'node:test';
import assert from 'node:assert/strict';
import { planReminders } from '../src/reminders.js';
import { schedule, today, addDays2 } from '../src/core.js';
const m = n => n + ' AED', cn = c => c, D = n => addDays2(today(), n);
test('phone reminders: ahead of time, once each, at 9 in the morning', () => {
  const st = { lang: 'en', startDay: 1, cats: [], debts: [{ id: 'd', name: 'Ali', amount: 100, paid: 0, due: D(10), dir: 'lent' }], budget: 100, plans: [] };
  const p = planReminders(st, [{ id: 'x', type: 'expense', amount: 95, date: today(), cat: 'Other' }], cn, m);
  const debt = p.filter(x => x.id.startsWith('debt:')); assert.equal(debt.length, 3);
  assert.equal(new Date(debt[0].at).getHours(), 9); assert.ok(debt[0].at < debt[1].at && debt[1].at < debt[2].at);
  assert.equal(p.filter(x => x.id.startsWith('b90:')).length, 1); assert.equal(p.find(x => x.id.startsWith('b90:')).at, 0);   // budgets: only as they are now
  assert.equal(new Set(p.map(x => x.id)).size, p.length);
});
test('phone reminders: paid or empty = nothing', () => {
  assert.deepEqual(planReminders({ lang: 'ar', cats: [], plans: [], debts: [{ id: 'd', name: 'A', amount: 5, paid: 5, due: D(3) }] }, [], cn, m), []);
});
test('phone reminders: Tabby installments', () => {
  const plan = { id: 'p', name: 'Phone', n: 4, total: 400, first: today(), paid: {} };
  let list; try { list = schedule(plan); } catch (e) { }
  const p = planReminders({ lang: 'en', cats: [], plans: [plan] }, [], cn, m, 120);
  assert.ok(p.filter(x => x.id.startsWith('tabby:')).length >= 6, JSON.stringify([list, p.map(x => x.id)]));
  const late = p.filter(x => x.id.startsWith('late:')); assert.ok(late.length <= 4, String(late.length));
});
