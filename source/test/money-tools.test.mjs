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
  assert.deepEqual(nextCarry({ ...st, carry: { p: '2026-11', a: 900 } }, [e('2026-11-02', 100)], '2026-12'), { p: '2026-12', a: 1000, prev: { p: '2026-11', a: 900 } });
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

import { walletBalances, debtSummary, debtLeft, challengeStatus, noSpendStreak, goalFund } from '../src/money-tools.js';

test('wallet balances: opening balance, default wallet, transfers', () => {
  const st = { wallets: [{ id: 'c', name: 'Cash', start: 100, since: '2026-12-01' }, { id: 'b', name: 'Bank', start: 1000, since: '2026-12-01' }], defWallet: 'c',
    moves: [{ id: 'm', from: 'b', to: 'c', amount: 200, date: '2026-12-05' }] };
  const recs = [
    { id: 1, type: 'expense', amount: 30, date: '2026-12-02' },                 // no wallet → default (cash)
    { id: 2, type: 'expense', amount: 50, date: '2026-12-03', wallet: 'b' },
    { id: 3, type: 'income', amount: 500, date: '2026-12-04', wallet: 'b' },
    { id: 4, type: 'expense', amount: 999, date: '2026-11-30', wallet: 'b' },   // before the wallet existed
    { id: 5, type: 'expense', amount: 10, date: '2026-12-06', wallet: 'c', deleted: true },
  ];
  assert.deepEqual(walletBalances(st, recs), { c: 270, b: 1250 });
});

test('debts: what is left and the totals', () => {
  const d = [{ id: 1, dir: 'lent', amount: 200, paid: 50 }, { id: 2, dir: 'borrowed', amount: 500 }, { id: 3, dir: 'lent', amount: 100, closed: true }, { id: 4, dir: 'lent', amount: 80, paid: 80 }];
  assert.equal(debtLeft(d[0]), 150);
  assert.deepEqual(debtSummary(d), { lent: 150, borrowed: 500, open: 2 });
});

test('challenges: active, won, lost', () => {
  const recs = [{ type: 'expense', amount: 40, cat: 'Restaurants & Takeaway', date: '2026-12-03' }, { type: 'expense', amount: 20, cat: 'Groceries', date: '2026-12-04' }];
  const nocat = { kind: 'nocat', cat: 'Restaurants & Takeaway', days: 7, start: '2026-12-05' };
  assert.equal(challengeStatus(nocat, recs, '2026-12-08').state, 'active');
  assert.equal(challengeStatus(nocat, recs, '2026-12-08').day, 4);
  assert.equal(challengeStatus(nocat, recs, '2026-12-12').state, 'won');
  assert.equal(challengeStatus({ ...nocat, start: '2026-12-01' }, recs, '2026-12-05').state, 'lost');
  const cap = { kind: 'cap', limit: 50, days: 7, start: '2026-12-01' };
  assert.equal(challengeStatus(cap, recs, '2026-12-05').state, 'lost');
  assert.equal(challengeStatus({ ...cap, limit: 100 }, recs, '2026-12-05').spent, 60);
  assert.equal(challengeStatus({ kind: 'nospend', days: 3, start: '2026-12-05' }, recs, '2026-12-08').state, 'won');
});

test('no-spend streak counts days back from today', () => {
  const recs = [{ type: 'expense', amount: 5, date: '2026-12-01' }, { type: 'income', amount: 5, date: '2026-12-03' }, { type: 'expense', amount: 5, date: '2026-12-04' }];
  assert.equal(noSpendStreak(recs, '2026-12-07'), 3);   // 5, 6, 7
  assert.equal(noSpendStreak(recs, '2026-12-04'), 0);
  assert.equal(noSpendStreak([], '2026-12-07'), 0);
});

test('goal funding takes what was left of last period, once, and never with rollover', () => {
  const st = { budget: 3000, startDay: 1, autoGoal: 'g', goals: [{ id: 'g', name: 'Car', target: 5000, saved: 0 }] };
  const recs = [{ type: 'expense', amount: 2400, date: '2026-11-10' }];
  assert.deepEqual(goalFund(st, recs, '2026-12'), { p: '2026-12', a: 600 });
  assert.equal(goalFund({ ...st, funded: { p: '2026-12', a: 600 } }, recs, '2026-12'), null);
  assert.equal(goalFund({ ...st, rollover: true }, recs, '2026-12'), null);
  assert.equal(goalFund({ ...st, autoGoal: 'gone' }, recs, '2026-12'), null);
  assert.deepEqual(goalFund(st, [{ type: 'expense', amount: 3500, date: '2026-11-10' }], '2026-12'), { p: '2026-12', a: 0 });
});

test('challenge: spending earlier on the start day does not break it', () => {
  const d = new Date().toLocaleDateString('en-CA'), at = Date.now();
  const ch = { kind: 'nocat', cat: 'Restaurants & Takeaway', days: 7, start: d, at };
  assert.equal(challengeStatus(ch, [{ type: 'expense', cat: 'Restaurants & Takeaway', date: d, amount: 15, createdAt: at - 1000 }]).state, 'active');
  assert.equal(challengeStatus(ch, [{ type: 'expense', cat: 'Restaurants & Takeaway', date: d, amount: 15, createdAt: at + 1000 }]).state, 'lost');
});
