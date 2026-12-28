// Tabby Card: limit, bills, payments: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closeOf, dueOf, cardState, cardDue, TCARD } from '../src/tcard.js';
import { _all } from '../src/tcard-strings.js';
import { walletBalances } from '../src/money-tools.js';
import { dueReminders } from '../src/reminders.js';
import { merge3 } from '../src/merge.js';
import { today, addDays2 } from '../src/core.js';

const C = { limit: 5000, bill: 20, due: 5, open: 0, since: '2026-10-01', at: 1000, pays: [] };
const e = (date, amount, x) => ({ id: date + amount, type: 'expense', pay: TCARD, date, amount, createdAt: 2000, ...x });

test('closing and due days, also at the end of short months', () => {
  assert.equal(closeOf('2026-12-20', 20), '2026-12-20');
  assert.equal(closeOf('2026-12-21', 20), '2027-01-20');
  assert.equal(closeOf('2027-02-10', 31), '2027-02-28');
  assert.equal(dueOf('2026-12-20', 5), '2027-01-05');
  assert.equal(dueOf('2026-12-05', 25), '2026-12-25');
  assert.equal(dueOf('2027-02-28', 28), '2027-03-28');
});

test('limit, bill to pay and next bill', () => {
  const s = cardState(C, [e('2026-10-10', 300), e('2026-10-25', 200), e('2026-10-11', 50, { deleted: true }), e('2026-10-12', 70, { pay: 'Card' })], '2026-10-28');
  assert.equal(s.used, 500); assert.equal(s.free, 4500);
  assert.equal(s.owedNow, 300); assert.equal(s.bill.due, '2026-11-05');
  assert.equal(s.next.left, 200); assert.equal(s.next.close, '2026-11-20');
});

test('payments settle the oldest bill first, partly or in advance', () => {
  const tx = [e('2026-10-10', 300), e('2026-10-25', 200)], pay = a => cardState({ ...C, pays: [{ id: 'p', a, date: '2026-10-28' }] }, tx, '2026-10-28');
  assert.equal(pay(100).owedNow, 200);
  assert.equal(pay(300).bill, null); assert.equal(pay(300).free, 4800);
  assert.equal(pay(450).next.left, 50);
  assert.equal(pay(600).used, -100);
});

test('split in 4: whole amount uses the limit, each bill gets a part', () => {
  const s = cardState(C, [e('2026-10-10', 100.01, { tsplit: 4 })], '2026-10-28');
  assert.equal(s.used, 100.01); assert.equal(s.owedNow, 25);
  assert.deepEqual(s.bills.map(b => b.total), [25, 25, 25, 25.01]);
  assert.deepEqual(s.bills.map(b => b.close), ['2026-10-20', '2026-11-20', '2026-12-20', '2027-01-20']);
});

test('what was owed at set-up: earlier purchases are not counted twice', () => {
  const c = { ...C, open: 400, since: '2026-10-25' };
  const s = cardState(c, [e('2026-10-25', 90, { createdAt: 500 }), e('2026-10-25', 10)], '2026-10-26');
  assert.equal(s.used, 410); assert.equal(s.owedNow, 400);              // the 20 October bill is still payable until 5 November
  assert.equal(cardState({ ...c, since: '2026-10-10' }, [], '2026-10-11').bill, null);
  assert.equal(cardState({ limit: 0 }, []), null); assert.deepEqual(cardDue(undefined, [], 5), []);
});

test('wallet: the purchase does not touch it, the bill payment does', () => {
  const st = { wallets: [{ id: 'b', start: 1000 }], tcard: { ...C, pays: [{ id: 'p', a: 300, date: '2026-10-28', w: 'b' }] } };
  assert.equal(walletBalances(st, [e('2026-10-10', 300)]).b, 700);
});

test('reminders: tomorrow, then overdue; silent once paid', () => {
  const d = today(), close = addDays2(d, -20), c = { limit: 1000, bill: +close.slice(8), due: +addDays2(d, 1).slice(8), open: 0, since: addDays2(d, -60), at: 0, pays: [] }, tx = [e(addDays2(d, -21), 100, { cat: 'Other' })];
  const ids = v => dueReminders({ lang: 'ar', tcard: v }, tx).map(r => r.id).filter(i => i.startsWith('tcard'));
  assert.equal(ids(c).length, 1); assert.ok(ids(c)[0].endsWith(':0'));
  assert.ok(ids({ ...c, due: +addDays2(d, -1).slice(8) })[0].endsWith(':2'));
  assert.deepEqual(ids({ ...c, pays: [{ id: 'p', a: 100, date: d }] }), []);
});

test('payments made on two devices are both kept', () => {
  const b = { tcard: C, updatedAt: 1 }, p = id => ({ tcard: { ...C, pays: [{ id, a: 10, date: '2026-10-28' }] }, updatedAt: 2 });
  assert.equal(merge3(b, p('x'), p('y')).tcard.pays.length, 2);
});

test('all languages have every text and placeholder', () => {
  for (const [l, a] of Object.entries(_all.T)) { assert.equal(a.length, _all.K.length, l); a.forEach((s, i) => assert.deepEqual((s.match(/\{\w\}/g) || []).sort(), (_all.T.en[i].match(/\{\w\}/g) || []).sort(), l + _all.K[i])); }
});
