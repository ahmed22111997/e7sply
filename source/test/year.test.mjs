import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewYear, yearData } from '../src/year.js';
import { YS } from '../src/year-strings.js';

const e = (date, amount, name = 'Lulu', cat = 'Groceries', x = {}) => ({ id: name + date, type: 'expense', date, amount, name, cat, ...x });

test('the review is offered from 15 December to 31 January', () => {
  assert.equal(reviewYear('2026-12-14'), null);
  assert.equal(reviewYear('2026-12-15'), 2026);
  assert.equal(reviewYear('2027-01-31'), 2026);
  assert.equal(reviewYear('2027-02-01'), null);
});

test('year numbers: totals, top category, place, month, break and biggest expense', () => {
  const recs = [
    ...[1, 2, 3, 4].map(n => e('2026-03-0' + n, 50)), e('2026-03-20', 60, 'LULU 2'),
    ...[1, 2, 3, 4, 5, 6].map(n => e('2026-0' + (n + 3) + '-01', 1000, 'Rent', 'Housing', { id: 'rec-r-' + n })),
    e('2026-05-10', 900, 'Phone', 'Shopping'),
    { id: 's', type: 'income', date: '2026-04-01', amount: 14320 },
    e('2025-12-31', 9999, 'Old'), e('2026-12-30', 9999, 'Future'), e('2026-03-05', 9999, 'Gone', 'Other', { deleted: true }),
  ];
  const d = yearData(recs, 2026, '2026-12-24');
  assert.equal(d.count, 12); assert.equal(d.total, 7160); assert.equal(d.savedPct, 50);
  assert.equal(d.cats[0].c, 'Housing');
  assert.deepEqual([d.place.name, d.place.n, d.place.amt], ['LULU 2', 5, 260]);   // rent is not a visit; names match without numbers
  assert.equal(d.peak.m, '2026-05'); assert.equal(d.first, '2026-03-01');
  assert.equal(d.big.amount, 1000);
  assert.deepEqual(d.rest, { n: 30, after: '2026-07-01', before: '2026-08-01' });   // time since the last expense is not counted
});

test('no review with too little data; no "kept" card when more was spent than earned', () => {
  assert.equal(yearData([e('2026-01-01', 5)], 2026, '2026-12-24'), null);
  const many = Array.from({ length: 10 }, (_, i) => e('2026-01-' + (10 + i), 5));
  assert.equal(yearData([...many, { type: 'income', date: '2026-01-01', amount: 10 }], 2026, '2026-12-24').savedPct, null);
  assert.equal(yearData(many, 2026, '2026-12-24').peak, null);
});

test('every language has all the card texts', () => {
  for (const l of Object.keys(YS)) for (const k of Object.keys(YS.en)) assert.equal(typeof YS[l][k], typeof YS.en[k], l + '.' + k);
});

test('Arabic counts use the right plural', () => {
  assert.deepEqual([2, 5, 11].map(n => YS.ar.days(String(n))), ['يومين', '5 أيام', '11 يوم']);
  assert.deepEqual([3, 68].map(n => YS.ar.times(String(n))), ['3 مرات', '68 مرة']);
});
