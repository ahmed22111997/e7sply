// Invoice and quick-entry parser tests: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInvoice, parse, DEFCATS } from '../src/parse.js';
const cats = DEFCATS.map(n => ({ n, b: 0 }));
const R = (text, want) => () => { const r = parseInvoice(text, cats); for (const k in want) assert.equal(r[k], want[k], k + ' in: ' + JSON.stringify(r)); };

test('Carrefour, English, card', R(`MAF CARREFOUR
TRN 100012345600003
Date: 09/12/2026 14:22
RICE BASMATI 5KG 32.00
EGGS 30PCS 22.52
SUB TOTAL 54.52
VAT 5% 2.73
TOTAL AED 57.25
VISA **** 1234 57.25
CHANGE 0.00`, { amount: '57.25', date: '2026-12-09', pay: 'Card', cat: 'Groceries' }));

test('Arabic restaurant, cash with change', R(`مطعم البيك
التاريخ 2026/12/08
المجموع 30.00
ضريبة القيمة المضافة 1.50
الإجمالي شامل الضريبة 31.50
نقدا 50.00
الباقي 18.50`, { amount: '31.5', date: '2026-12-08', pay: 'Cash', cat: 'Restaurants & Takeaway' }));

test('total on the line after its label', R(`ENOC
Date 07-12-2026
Total
45.00
Thank you`, { amount: '45', date: '2026-12-07' }));

test('OCR comma as decimal point', R(`LULU HYPERMARKET
TOTAL 57,25`, { amount: '57.25', cat: 'Groceries' }));

test('month-name dates', () => {
  assert.equal(parseInvoice('Shop\n08 Dec 2026\nTotal 10.00', cats).date, '2026-12-08');
  assert.equal(parseInvoice('Shop\nDec 8, 2026\nTotal 10.00', cats).date, '2026-12-08');
});

test('Arabic digits', R(`صيدلية لايف
الإجمالي ٣٢٫٧٥`, { amount: '32.75', cat: 'Healthcare' }));

test('net amount / amount paid', () => {
  assert.equal(parseInvoice('X\nNet Amount 88.20\nCash 100.00\nChange 11.80', cats).amount, '88.2');
  assert.equal(parseInvoice('X\nItems 3\nAmount Paid: 19.95', cats).amount, '19.95');
});

test('thousands separator', R(`IKEA
Grand Total 1,234.50`, { amount: '1234.5', cat: 'Shopping' }));

test('card words', () => {
  for (const w of ['mada', 'Apple Pay', 'MASTERCARD', 'بطاقة', 'Card Payment'])
    assert.equal(parseInvoice('Shop\nTotal 5.00\n' + w + ' 5.00', cats).pay, 'Card', w);
});

test('loyalty card on a cash receipt stays Cash', R(`LULU\nTotal 20.00\nHappiness Card 1234 points 20\nCash 50.00\nChange 30.00`, { pay: 'Cash', amount: '20' }));

test('Tabby wins over card', R(`noon
Total 300.00
Paid with Tabby`, { pay: 'Tabby' }));

test('quick entry still works', () => {
  const r = parse('rice 15, eggs 8, سمك 12 درهم', cats);
  assert.deepEqual(r.map(x => [x.name, x.amount, x.cat]), [['rice', '15', 'Groceries'], ['eggs', '8', 'Groceries'], ['سمك', '12', 'Fish & Seafood']]);
});
