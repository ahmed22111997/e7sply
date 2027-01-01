import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, findColumns, toRecords, toDate, toAmount, monthFirst, decode } from '../src/bank.js';
import * as bt from '../src/bank-strings.js';
import * as gt from '../src/groups-strings.js';
import { MORE } from '../src/more-strings.js';
const read = (csv, o) => { const r = parseCsv(csv), m = findColumns(r); assert.ok(m, 'columns'); return toRecords(r, m, o); };
test('debit and credit columns, with lines above the table', () => {
  const r = read('Account Statement\nAccount,1234\n\nTransaction Date,Description,Debit,Credit,Balance\n05/12/2026,"POS PURCHASE LULU HYPERMARKET, DUBAI","1,234.50",,8000.00\n06/12/2026,SALARY,,"9,000.00",17000.00\n,,,,\nClosing balance,,,,17000');
  assert.deepEqual(r.map(x => [x.date, x.name, x.amount, x.type]), [['2026-12-05', 'LULU HYPERMARKET, DUBAI', 1234.5, 'expense'], ['2026-12-06', 'SALARY', 9000, 'income']]);
});
test('one signed amount column', () => { const r = read('Date;Details;Amount\n2026-12-01;Carrefour;-50,25\n2026-12-02;Refund;20,00'); assert.deepEqual(r.map(x => [x.amount, x.type]), [[50.25, 'expense'], [20, 'income']]); });
test('amount with a DR/CR column', () => { const r = read('Posting Date,Narration,Amount,DR/CR\n01-Dec-2026,Taxi,30.00,DR\n02-Dec-2026,Transfer in,100.00,CR'); assert.deepEqual(r.map(x => x.type), ['expense', 'income']); });
test('credit card file: plain amounts are spending, unless told otherwise', () => { const c = 'Date,Merchant,Amount (AED)\n01/12/2026,Noon,99'; assert.equal(read(c)[0].type, 'expense'); assert.equal(read(c, { flip: true })[0].type, 'income'); });
test('Arabic headings and digits', () => { const r = read('التاريخ,الوصف,مدين,دائن,الرصيد\n٠٥/١٢/٢٠٢٦,بقالة,"٢٥٫٥٠",,100'); assert.deepEqual([r[0].date, r[0].amount], ['2026-12-05', 25.5]); });
test('old Arabic Windows files', () => { assert.equal(decode(new Uint8Array([0xc7, 0xe1, 0xca]).buffer), 'الت'); });
test('dates: day first unless the file proves month first', () => {
  assert.equal(monthFirst(['01/02/2026', '12/25/2026']), true); assert.equal(monthFirst(['01/02/2026', '03/04/2026']), false);
  assert.equal(toDate('12/25/2026', true), '2026-12-25'); assert.equal(toDate('5 Dec 26'), '2026-12-05'); assert.equal(toDate('Dec 5, 2026'), '2026-12-05'); assert.equal(toDate('31/02/2026'), null); assert.equal(toDate(new Date(Date.UTC(2026, 11, 5))), '2026-12-05'); assert.equal(toDate('5/12/2026 14:22'), '2026-12-05');
});
test('amounts', () => { assert.deepEqual(toAmount('(20.00)'), { n: 20, sign: -1 }); assert.deepEqual(toAmount('AED 1,015.00 Cr'), { n: 1015, sign: 1 }); assert.deepEqual(toAmount('1.234,56'), { n: 1234.56, sign: 0 }); assert.equal(toAmount('—'), null); });
test('what is already recorded is found once, also a day or two apart', () => {
  const r = read('Date,Description,Amount\n05/12/2026,A,50\n05/12/2026,B,50\n09/12/2026,C,50', { have: [{ type: 'expense', amount: 50, date: '2026-12-04' }] });
  assert.deepEqual(r.map(x => x.dup), [true, false, false]);
});
test('a file without a table', () => { assert.equal(findColumns(parseCsv('hello\nworld')), null); });
test('texts: every language complete, same placeholders', () => {
  const ph = s => (s.match(/\{\w\}/g) || []).sort().join();
  for (const m of [bt._all, gt._all]) for (const [l, a] of Object.entries(m.T)) { assert.equal(a.length, m.K.length, l); a.forEach((s, i) => assert.equal(ph(s), ph(m.T.en[i]), l + ' ' + m.K[i])); }
  for (const [l, o] of Object.entries(MORE)) { assert.deepEqual(Object.keys(o).sort(), Object.keys(MORE.en).sort(), l); for (const k in o) assert.equal(ph(o[k]), ph(MORE.en[k]), l + ' ' + k); }
});
