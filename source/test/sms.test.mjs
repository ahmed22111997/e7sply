import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSms, looksLikeSms } from '../src/sms.js';
import { DEFCATS } from '../src/parse.js';
import { today } from '../src/core.js';

const cats = DEFCATS.map(n => ({ n, b: 0 }));
const one = s => { const r = parseSms(s, cats); assert.equal(r.length, 1, 'one transaction from: ' + s); return r[0]; };

test('English card purchase, balance ignored', () => {
  const r = one('Purchase of AED 45.50 with Debit Card ending 1234 at CARREFOUR DUBAI on 12-DEC-2026. Avl Bal AED 2,310.00');
  assert.equal(r.amount, 45.5); assert.equal(r.type, 'expense'); assert.equal(r.name, 'Carrefour');
  assert.equal(r.date, '2026-12-12'); assert.equal(r.pay, 'Card'); assert.match(r.note, /1234/); assert.equal(r.cat, 'Groceries');
});
test('"was used for" format with slashes and limit', () => {
  const r = one('Your Cr.Card XXX5678 was used for AED52.00 on 11/12/2026 10:22:33 at NOON.COM,AE. Avl.Cr.limit is AED 9,948.00');
  assert.equal(r.amount, 52); assert.equal(r.name, 'Noon.com'); assert.equal(r.date, '2026-12-11');
});
test('Arabic purchase', () => {
  const r = one('تم استخدام بطاقتك المنتهية بـ 4321 بمبلغ 120.75 درهم لدى لولو هايبرماركت بتاريخ 10/12/2026. الرصيد المتاح 3,000.00 درهم');
  assert.equal(r.amount, 120.75); assert.equal(r.name, 'لولو هايبرماركت'); assert.equal(r.date, '2026-12-10'); assert.match(r.note, /4321/);
});
test('Arabic digits', () => {
  const r = one('شراء بمبلغ ٣٥٫٥٠ درهم لدى طلبات في ٠٩/١٢/٢٠٢٦ ببطاقتك');
  assert.equal(r.amount, 35.5); assert.equal(r.name, 'طلبات');
});
test('refund and salary are income', () => {
  assert.equal(one('A refund of AED 99.00 from AMAZON has been credited to your card ending 1111').type, 'income');
  const s = one('Your salary of AED 12,500.00 has been credited to your account XXXX9876 on 01/12/2026');
  assert.equal(s.type, 'income'); assert.equal(s.amount, 12500); assert.equal(s.name, 'Salary');
});
test('ATM withdrawal', () => {
  const r = one('Cash withdrawal of AED 500.00 from ATM using card ending 2222 on 05-Dec-2026');
  assert.equal(r.name, 'ATM'); assert.equal(r.pay, 'Cash'); assert.equal(r.amount, 500);
});
test('foreign currency is kept in the note', () => {
  const r = one('Purchase of USD 20.00 at NETFLIX.COM with card ending 3333 on 03-Dec-2026');
  assert.equal(r.amount, 20); assert.equal(r.cur, 'USD'); assert.match(r.note, /USD 20/);
});
test('codes, declined payments and balance-only messages give nothing', () => {
  assert.deepEqual(parseSms('Your OTP for AED 45.00 purchase at NOON is 123456. Do not share it.', cats), []);
  assert.deepEqual(parseSms('Your transaction of AED 300.00 at ZARA was declined due to insufficient funds', cats), []);
  assert.deepEqual(parseSms('Your available balance is AED 5,000.00', cats), []);
});
test('several messages, one per line or separated by blank lines', () => {
  const t = 'Purchase of AED 10.00 at STARBUCKS on 01-DEC-2026 card ending 1234\nPurchase of AED 25.00 at CAREEM on 02-DEC-2026 card ending 1234\n\nتم خصم 15.00 درهم لدى ادنوك بتاريخ 03/12/2026 من بطاقتك';
  const r = parseSms(t, cats);
  assert.equal(r.length, 3); assert.deepEqual(r.map(x => x.amount), [10, 25, 15]);
  assert.equal(r[1].cat, 'Transportation');
});
test('future or missing dates become today', () => {
  assert.equal(one('Purchase of AED 9.00 at KFC card ending 1234').date, today());
  assert.equal(one('Purchase of AED 9.00 at KFC on 01-JAN-2099 card ending 1234').date, today());
});
test('looksLikeSms tells bank messages from typed lists', () => {
  assert.equal(looksLikeSms('Purchase of AED 45.50 at CARREFOUR'), true);
  assert.equal(looksLikeSms('rice 15, eggs 8'), false);
  assert.equal(looksLikeSms('rice 15 AED'), false);
});
