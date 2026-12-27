// Salary months that start on the real pay day, and the "Send home" page: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cyc, setPayday, payLabel, pStart, pEnd, pDays, periodOf, inP, today, recDate, addDays2 } from '../src/core.js';
import { effBudget, nextCarry, goalFund } from '../src/money-tools.js';
import { dueReminders } from '../src/reminders.js';
import { compareOffers, remitLog } from '../src/remit.js';
import { _all } from '../src/remit-strings.js';

test('without pay days nothing changes', () => {
  for (const [d, sd, m] of [['2026-12-24', 25, '2026-11'], ['2026-12-25', 25, '2026-12'], ['2027-01-01', 1, '2027-01'], ['2027-01-03', 25, '2026-12']]) assert.equal(periodOf(d, cyc({ startDay: sd })), m);
  assert.equal(pEnd('2027-02', 1), '2027-02-28');
  assert.equal(pEnd('2026-12', 25), '2027-01-24');
  assert.equal(pDays('2026-12', 1), 31);
});

test('salary on the 23rd or the 27th instead of the 25th', () => {
  for (const [d, end] of [['2026-12-23', '2026-12-22'], ['2026-12-27', '2026-12-26']]) {
    const c = cyc(setPayday({ startDay: 25 }, d));
    assert.equal(pStart('2026-12', c), d);
    assert.equal(pEnd('2026-11', c), end);
    assert.equal(pEnd('2026-12', c), '2027-01-24');
    assert.equal(periodOf(d, c), '2026-12');
    assert.equal(periodOf(end, c), '2026-11');
  }
});

test('calendar-month user paid on 28 December opens January', () => {
  const c = cyc(setPayday({}, '2026-12-28'));
  assert.equal(periodOf('2026-12-28', c), '2027-01');
  assert.equal(pEnd('2027-01', c), '2027-01-31');
});

test('every day belongs to exactly one salary month', () => {
  for (const day of [1, 10, 25, 28]) {
    let st = { startDay: day };
    for (const p of ['2026-09-23', '2026-10-27', '2026-11-25', '2026-12-21', '2027-02-26']) st = setPayday(st, p);
    const c = cyc(st);
    for (let d = '2026-08-01'; d < '2027-04-30'; d = addDays2(d, 1)) {
      const m = periodOf(d, c);
      assert.ok(inP(d, m, c), day + ' ' + d);
      assert.ok(!inP(d, m.slice(0, 5) + String((+m.slice(5) % 12) + 1).padStart(2, '0'), c));
    }
  }
});

test('correcting and undoing a pay day; settings stay stable for memo', () => {
  let st = setPayday(setPayday({ startDay: 25 }, '2026-12-23'), '2026-12-24');
  assert.deepEqual(st.paydays, ['2026-12-24']);
  assert.equal(cyc(st), cyc({ ...st }));
  st = setPayday(st, '2026-12-24', true);
  assert.equal(cyc(st), 25);
  assert.equal(payLabel('2026-12-23', 25), '2026-12');
});

test('carry-over is worked out again when the pay day moves', () => {
  const e = (date, amount) => ({ type: 'expense', date, amount, cat: 'Other' });
  const tx = [e('2026-11-26', 600), e('2026-12-26', 100)];
  let st = { startDay: 25, budget: 1000, rollover: true, carry: { p: '2026-11', a: 200 } };
  st = { ...st, carry: nextCarry(st, tx, '2026-12') };
  assert.equal(effBudget(st, '2026-12'), 1600);
  assert.equal(effBudget(st, '2026-11'), 1200);
  st = setPayday(st, '2026-12-27');                       // the 100 on the 26th now belongs to the old month
  assert.deepEqual(st.carry, { p: '2026-11', a: 200 });
  assert.equal(nextCarry(st, tx, '2026-12').a, 500);
});

test('undoing a pay day does not fund a goal twice', () => {
  assert.equal(goalFund({ startDay: 25, budget: 100, autoGoal: 'g', goals: [{ id: 'g' }], funded: { p: '2026-12', a: 5 } }, [], '2026-11'), null);
});

test('offers: fee and rate together decide, reversed rates never win', () => {
  const r = compareOffers(1000, 13, [{ n: 'A', rate: '12.9', fee: '20' }, { n: 'B', rate: '12.8', fee: '' }, { n: 'C', rate: '0.077', fee: '0' }, { n: '', rate: '', fee: '5' }, { n: 'D', rate: '130', fee: 0 }]);
  assert.deepEqual(r.map(x => x.n), ['D', 'B', 'A', 'C']);
  assert.ok(r[0].odd && r[3].inv);
  assert.equal(Math.round(r[1].got), 12800);
  assert.equal(r[1].loss.toFixed(2), '15.38');
  assert.equal(compareOffers(10, 13, [{ rate: 13, fee: 50 }])[0].got, 0);
  assert.equal(compareOffers(10, null, [{ rate: 13 }])[0].loss, null);
});

test('transfer log and monthly reminder', () => {
  const d = today(), x = { type: 'expense', name: 'Mom', amount: 500, date: d, cat: 'Family Transfers', remit: { to: 'Mom', cur: 'EGP' } };
  const H = remitLog([x, { ...x, amount: 100, remit: { to: 'Ali' } }, { ...x, deleted: true }, { ...x, remit: undefined }], d.slice(0, 4));
  assert.equal(H.total, 600); assert.equal(H.count, 2); assert.equal(H.people[0][0], 'Mom');
  const st = { lang: 'ar', remit: { day: +d.slice(8) } }, has = tx => dueReminders(st, tx).some(r => r.id === 'remit:' + d.slice(0, 7));
  assert.equal(recDate(d.slice(0, 7), st.remit.day), d);
  assert.ok(has([])); assert.ok(!has([x]));
});

test('all languages have every text and placeholder', () => {
  for (const [l, a] of Object.entries(_all.T)) {
    assert.equal(a.length, _all.K.length, l);
    a.forEach((s, i) => assert.deepEqual((s.match(/\{\w\}/g) || []).sort(), (_all.T.en[i].match(/\{\w\}/g) || []).sort(), l + ' ' + _all.K[i]));
  }
});
