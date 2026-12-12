import test from 'node:test';
import assert from 'node:assert/strict';
import { reportRange, reportData, jpegToPdf } from '../src/report.js';
import { convert } from '../src/currency.js';

test('last week is the previous Monday–Sunday', () => {
  const r = reportRange('last', 1, '2026-12-10');   // a Thursday
  assert.equal(r.from, '2026-11-30'); assert.equal(r.to, '2026-12-06');
  assert.equal(r.prevFrom, '2026-11-23'); assert.equal(r.prevTo, '2026-11-29');
});

test('this week runs from Monday to today, compared with the same days last week', () => {
  const r = reportRange('this', 1, '2026-12-10');
  assert.equal(r.from, '2026-12-07'); assert.equal(r.upto, '2026-12-10'); assert.equal(r.prevTo, '2026-12-03');
});

test('a Monday belongs to its own week', () => {
  assert.equal(reportRange('this', 1, '2026-12-07').from, '2026-12-07');
  assert.equal(reportRange('last', 1, '2026-12-07').from, '2026-11-30');
});

test('report numbers: totals, change, categories, days without spending', () => {
  const rec = (date, amount, cat = 'Groceries', type = 'expense') => ({ id: date + amount, date, amount, cat, type, name: 'x' });
  const records = [rec('2026-12-01', 100), rec('2026-12-03', 50, 'Transportation'), rec('2026-12-03', 30),
    rec('2026-11-25', 200), rec('2026-12-02', 999, 'Groceries', 'income'), { ...rec('2026-12-04', 70), deleted: true }];
  const d = reportData(records, reportRange('last', 1, '2026-12-10'), {}, '2026-12-10');
  assert.equal(d.total, 180); assert.equal(d.count, 3); assert.equal(d.income, 999);
  assert.equal(d.prev, 200); assert.equal(Math.round(d.change), -10);
  assert.equal(d.cats[0].c, 'Groceries'); assert.equal(d.cats[0].amt, 130);
  assert.equal(d.days.length, 7); assert.equal(d.noSpend, 5);
  assert.equal(d.peak.d, '2026-12-01');
});

test('coming up: Tabby installments within 7 days', () => {
  const st = { plans: [{ id: 'p', name: 'Laptop', total: 300, n: 3, first: '2026-12-12', every: '14', paid: {} }] };
  const d = reportData([], reportRange('last', 1, '2026-12-10'), st, '2026-12-10');
  assert.equal(d.soon.length, 1); assert.equal(d.soon[0].date, '2026-12-12'); assert.equal(d.soon[0].amount, 100);
});

test('PDF is a valid one-page file with the image inside', async () => {
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const b = jpegToPdf(jpg, 10, 20, 'Test');
  const txt = Buffer.from(await b.arrayBuffer()).toString('latin1');
  assert.ok(txt.startsWith('%PDF-1.4'));
  assert.match(txt, /\/Width 10 \/Height 20/);
  const x = +txt.match(/startxref\n(\d+)/)[1];
  assert.equal(txt.slice(x, x + 4), 'xref');
  // every object offset in the xref table points at "N 0 obj"
  const offs = txt.slice(x).match(/(\d{10}) 00000 n/g).map(s => +s.slice(0, 10));
  offs.forEach((o, i) => assert.equal(txt.slice(o, o + 8), (i + 1) + ' 0 obj\n'));
});

test('currency conversion through USD rates', () => {
  const rates = { USD: 1, AED: 3.6725, EGP: 54.25 };
  assert.equal(Math.round(convert(rates, 100, 'EGP', 'AED') * 100) / 100, 6.77);
  assert.equal(convert(rates, 1, 'AED', 'XXX'), null);
});
