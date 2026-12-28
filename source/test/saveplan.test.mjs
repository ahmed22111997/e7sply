import test from 'node:test';
import assert from 'node:assert/strict';
import { usual, buildPlan, applyPlan, stopPlan, progress, monthsTo } from '../src/saveplan.js';
import * as txt from '../src/saveplan-strings.js';
import { today, curPeriod, shiftMonth } from '../src/core.js';
import { goalFund } from '../src/money-tools.js';

const e = (date, amount, cat, type = 'expense') => ({ id: date + cat + amount, type, date, amount, cat, name: 'x' });
const by = { Housing: 1500, Groceries: 600, 'Restaurants & Takeaway': 500, Shopping: 400 };   // 3000

test('usual spending: average of finished months, the part month at the start is left out', () => {
  const r = [e('2026-09-20', 999, 'Other'), e('2026-10-02', 100, 'Shopping'), e('2026-11-03', 300, 'Shopping'), e('2026-11-04', 5000, 'Other', 'income'), e('2026-12-01', 900, 'Shopping')];
  const u = usual({ startDay: 1, cats: [] }, r, '2026-12');
  assert.equal(u.src, 'history'); assert.equal(u.months, 2); assert.deepEqual(u.by, { Shopping: 200 }); assert.equal(u.income, 2500);
});
test('no history: category budgets; nothing at all: none', () => {
  assert.deepEqual(usual({ cats: [{ n: 'Shopping', b: 300 }, { n: 'Other', b: 0 }] }, [], '2026-12').by, { Shopping: 300 });
  assert.equal(usual({ cats: [] }, [], '2026-12').src, 'none');
});
test('the plan fits the limit and never touches rent', () => {
  const p = buildPlan({ budget: 3000, save: 300, by });
  assert.equal(p.limit, 2700); assert.equal(p.short, 0);
  assert.ok(p.rows.reduce((a, x) => a + x.to, 0) <= 2700); assert.equal(p.rows.find(x => x.n === 'Housing').cut, 0);
  assert.ok(p.rows.every(x => x.to >= x.from * .49));
});
test('already spending less than the limit: no cuts', () => { const p = buildPlan({ budget: 4000, save: 400, by }); assert.equal(p.need, 0); assert.ok(p.rows.every(x => x.cut === 0)); });
test('too much to save: says how much is possible', () => {
  const p = buildPlan({ budget: 3000, save: 1000, by });   // room = 90 + 250 + 200
  assert.equal(p.short, 460); assert.equal(p.best, 540); assert.equal(buildPlan({ budget: 3000, save: p.best, by }).short, 0);
});
test('a locked category stays as it is', () => { const p = buildPlan({ budget: 3000, save: 200, by, lock: ['Shopping'] }); assert.equal(p.rows.find(x => x.n === 'Shopping').cut, 0); assert.ok(p.rows.reduce((a, x) => a + x.to, 0) <= 2800); });
test('apply, change and stop put everything back', () => {
  const st = { budget: 3000, rollover: true, goals: [{ id: 'g', target: 1000, saved: 100 }], cats: [{ n: 'Shopping', b: 450 }, { n: 'Groceries', b: 0 }] };
  const on = applyPlan(st, { amt: 300, goal: 'g', lock: [], rows: buildPlan({ budget: 3000, save: 300, by }).rows });
  assert.ok(on.cats[0].b < 400); assert.equal(on.autoGoal, 'g'); assert.equal(on.rollover, false); assert.equal(on.budget, 3000);
  const again = applyPlan(on, { amt: 100, goal: '', lock: [], rows: buildPlan({ budget: 3000, save: 100, by }).rows });
  const off = stopPlan(again); assert.deepEqual(off.cats, st.cats); assert.equal(off.rollover, true); assert.equal(off.savePlan, null);
  const mine = stopPlan({ ...on, cats: [{ n: 'Shopping', b: 77 }, on.cats[1]] }); assert.equal(mine.cats[0].b, 77);
});
test('starting a plan does not move last month\'s leftover into the goal', () => {
  const st = { budget: 3000, startDay: 1, goals: [{ id: 'g', target: 1000, saved: 0 }], cats: [] }, on = applyPlan(st, { amt: 300, goal: 'g', lock: [], rows: [] });
  const r = [e(shiftMonth(curPeriod(1), -1) + '-05', 100, 'Other')];
  assert.equal(goalFund(on, r), null); assert.ok(goalFund(on, [e(curPeriod(1) + '-05', 100, 'Other')], shiftMonth(curPeriod(1), 1)).a > 0);
});
test('progress and months to the goal', () => {
  const p = progress({ budget: 3000, startDay: 1, savePlan: { amt: 300 } }, [e(today(), 700, 'Other')]);
  assert.equal(p.limit, 2700); assert.equal(p.left, 2000); assert.equal(p.over, false); assert.ok(p.perDay > 0);
  assert.equal(monthsTo({ target: 1000, saved: 100 }, 300), 3); assert.equal(monthsTo({ target: 100, saved: 100 }, 300), 0);
});
test('all languages have every text and placeholder', () => {
  for (const [l, a] of Object.entries(txt._all.T)) { assert.equal(a.length, txt._all.K.length, l);
    a.forEach((s, i) => assert.deepEqual((s.match(/\{\w\}/g) || []).sort(), (txt._all.T.en[i].match(/\{\w\}/g) || []).sort(), l + ' ' + txt._all.K[i])); }
});
