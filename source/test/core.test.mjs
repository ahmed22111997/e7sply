// Dates, recurring days, reminders and monthly notes: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recDate, today, addDays2, curPeriod, shiftMonth, pStart } from '../src/core.js';
import { dueReminders } from '../src/reminders.js';
import { insights } from '../src/insights.js';

test('recurring day 29-31 falls on the last day of short months', () => {
  assert.equal(recDate('2026-04', 31), '2026-04-30');
  assert.equal(recDate('2027-02', 30), '2027-02-28');
  assert.equal(recDate('2028-02', 31), '2028-02-29');
  assert.equal(recDate('2026-12', 31), '2026-12-31');
  assert.equal(recDate('2026-12', 5), '2026-12-05');
});

test('reminders: Tabby tomorrow and overdue, budget 90%', () => {
  const d = today();
  const st = { lang: 'en', budget: 1000, cats: [{ n: 'Groceries', b: 0 }],
    plans: [{ id: 'a', name: 'TV', total: 300, n: 3, first: addDays2(d, 1), every: 'month', paid: {} },
            { id: 'b', name: 'Bike', total: 200, n: 2, first: addDays2(d, -3), every: 'month', paid: {} }] };
  const ids = dueReminders(st, [{ type: 'expense', amount: 920, cat: 'Groceries', date: d }]).map(r => r.id);
  assert.ok(ids.includes('tabby:a:0:t'));
  assert.ok(ids.includes('late:' + d));
  assert.ok(ids.includes('b90:' + curPeriod(1) + ':all'));
  assert.ok(!ids.some(i => i.startsWith('b100')));
});

test('monthly notes from the user\'s numbers', () => {
  const now = today(), m = curPeriod(1), s = pStart(m, 1), p = pStart(shiftMonth(m, -1), 1);
  const day = +now.slice(8);
  const rec = [];
  // this period: restaurants 300 vs 100 at the same point last month, 3 visits to Lulu
  for (let i = 0; i < 3; i++) rec.push({ type: 'expense', name: 'Lulu – food', amount: 20, cat: 'Groceries', date: s });
  rec.push({ type: 'expense', name: 'Dinner', amount: 300, cat: 'Restaurants & Takeaway', date: s });
  rec.push({ type: 'expense', name: 'Dinner', amount: 100, cat: 'Restaurants & Takeaway', date: p });
  rec.push({ type: 'expense', name: 'later last month', amount: 999, cat: 'Restaurants & Takeaway', date: addDays2(p, 27) });
  const out = insights({ records: rec, month: m, now, money: n => n.toFixed(0) });
  const txt = out.map(o => o.text).join('\n');
  if (day <= 27) assert.match(txt, /Restaurants & Takeaway is up 200%.*\+200/);
  assert.match(txt, /Biggest expense: Dinner — 300/);
  assert.match(txt, /Most visited: Lulu, 3 times \(60\)/);
  if (day >= 7) assert.match(txt, new RegExp((day - 1) + ' of ' + day + ' days without spending'));
});

test('no notes for an empty month', () => {
  assert.deepEqual(insights({ records: [], month: curPeriod(1) }), []);
});

test('debt reminders: tomorrow, today, overdue; not for settled ones', () => {
  const d = today(), tmr = addDays2(d, 1), yday = addDays2(d, -1);
  const st = { lang: 'en', cats: [], debts: [
    { id: 'a', dir: 'lent', name: 'Ali', amount: 200, paid: 50, due: tmr },
    { id: 'b', dir: 'borrowed', name: 'Sara', amount: 100, paid: 0, due: d },
    { id: 'c', dir: 'lent', name: 'Omar', amount: 80, paid: 0, due: yday },
    { id: 'e', dir: 'lent', name: 'Done', amount: 80, paid: 80, due: d, closed: true },
  ] };
  const r = dueReminders(st, [], c => c, n => n + ' AED').filter(x => x.id.startsWith('debt:'));
  assert.deepEqual(r.map(x => x.id.split(':').slice(1, 3).join(':')), ['a:t', 'b:d', 'c:l']);
  assert.match(r[0].body, /Ali — 150 AED \(owes you\)/);
});
