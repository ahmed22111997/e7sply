import test from 'node:test';
import assert from 'node:assert/strict';
import { effBudget, nextCarry, findSubs, cleanVoice } from '../src/money-tools.js';
import { parse } from '../src/parse.js';

const e = (date, amount, name = 'x') => ({ id: date + name + amount, type: 'expense', date, amount, name, cat: 'Other' });

test('rollover: carries what was left last period, capped at one budget', () => {
  const st = { budget: 1000, rollover: true, startDay: 1 };
  const c = nextCarry(st, [e('2026-11-03', 700)], '2026-12');
  assert.deepEqual(c, { p: '2026-12', a: 300 });
  assert.equal(effBudget({ ...st, carry: c }, '2026-12'), 1300);
  assert.equal(effBudget({ ...st, carry: c }, '2026-11'), 1000);          // other months: base only
  assert.equal(effBudget({ ...st, rollover: false, carry: c }, '2026-12'), 1000);
  // chained: Nov had a 300 carry too, spent nothing extra -> capped at 1000
  assert.deepEqual(nextCarry({ ...st, carry: { p: '2026-11', a: 900 } }, [e('2026-11-02', 100)], '2026-12'), { p: '2026-12', a: 1000 });
  // overspent -> 0, no records -> 0, already done -> null
  assert.equal(nextCarry(st, [e('2026-11-02', 1500)], '2026-12').a, 0);
  assert.equal(nextCarry(st, [], '2026-12').a, 0);
  assert.equal(nextCarry({ ...st, carry: c }, [], '2026-12'), null);
  // the app passes budget0 (base) next to the effective budget: no double counting
  assert.equal(effBudget({ ...st, budget: 1300, budget0: 1000, carry: c }, '2026-12'), 1300);
});

test('subscriptions: monthly, steady amount, not already a rule', () => {
  const recs = [e('2026-09-05', 45, 'Netflix'), e('2026-10-05', 45, 'Netflix'), e('2026-11-05', 45, 'Netflix'), e('2026-12-05', 49, 'Netflix'),
    e('2026-10-01', 8, 'Coffee'), e('2026-10-02', 8, 'Coffee'), e('2026-10-03', 8, 'Coffee'), e('2026-11-01', 8, 'Coffee'), e('2026-12-01', 8, 'Coffee'),
    e('2026-10-09', 120, 'Lulu'), e('2026-11-09', 310, 'Lulu'), e('2026-12-09', 95, 'Lulu'),
    e('2026-10-20', 99, 'du'), e('2026-11-20', 99, 'du'), e('2026-12-01', 99, 'du')];
  const s = findSubs(recs, [{ name: 'DU' }], [], '2026-12-12');
  assert.deepEqual(s.map(x => x.name), ['Netflix']);
  assert.equal(s[0].months, 4); assert.equal(s[0].day, 5);
  assert.deepEqual(findSubs(recs, [], ['netflix', 'du'], '2026-12-12'), []);
});

test('voice: spoken sentences become parser input', () => {
  const cats = [{ n: 'Transportation' }, { n: 'Groceries' }, { n: 'Other' }];
  const p = s => parse(cleanVoice(s), cats).map(r => [r.name, +r.amount]);
  assert.deepEqual(p('I spent 40 dirhams on petrol'), [['petrol', 40]]);
  assert.deepEqual(p('صرفت 40 درهم على بنزين'), [['بنزين', 40]]);
  assert.deepEqual(p('rice 15 and eggs 8'), [['rice', 15], ['eggs', 8]]);
  assert.deepEqual(p('رز 15 و بيض 8'), [['رز', 15], ['بيض', 8]]);
});
