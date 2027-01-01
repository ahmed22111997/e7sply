// Made-up statements in the layouts banks commonly use, drawn as real PDFs and read back with the same PDF reader the app loads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';
import { pdfItems, pdfTable } from '../src/bank-pdf.js';
import { findColumns, toRecords } from '../src/bank.js';
const lib = createRequire(import.meta.url)('pdfjs-dist/legacy/build/pdf.js');

export const makePdf = (draw, opt = {}) => new Promise(ok => { const d = new PDFDocument({ size: 'A4', margin: 30, ...opt }), b = []; d.on('data', x => b.push(x)); d.on('end', () => ok(new Uint8Array(Buffer.concat(b)))); d.fontSize(9); draw(d, (s, x, y, o = {}) => { const w = d.widthOfString(s); d.text(s, o.r ? x - w : x, y, { lineBreak: false }); }); d.end(); });
const open = async (bytes, password) => pdfItems(await lib.getDocument({ data: bytes.slice(), password, isEvalSupported: false, verbosity: 0 }).promise, lib);
const read = async (draw, o = {}) => { const t = pdfTable(await open(await makePdf(draw, o.pdf)), '2027-01-02'); assert.ok(t, 'table'); const m = findColumns(t.rows); assert.ok(m, 'columns'); return { ...t, recs: toRecords(t.rows, m).map(x => [x.date, x.name, x.amount, x.type]) }; };
const E = 'expense', I = 'income';

test('debit, credit and balance; long descriptions; heading on two lines; second page', async () => {
  const head = (T, y) => { T('Transaction', 40, y); T('Date', 40, y + 11); T('Value Date', 110, y); T('Description', 175, y); T('Debit', 400, y, { r: 1 }); T('(AED)', 400, y + 11, { r: 1 }); T('Credit', 470, y, { r: 1 }); T('(AED)', 470, y + 11, { r: 1 }); T('Balance', 550, y, { r: 1 }); T('(AED)', 550, y + 11, { r: 1 }); };
  const line = (T, y, a) => { T(a[0], 40, y); T(a[0], 110, y); T(a[1], 175, y); if (a[2]) T(a[2], 400, y, { r: 1 }); if (a[3]) T(a[3], 470, y, { r: 1 }); T(a[4], 550, y, { r: 1 }); if (a[5]) T(a[5], 175, y + 11); };
  const r = await read((d, T) => {
    T('ACCOUNT STATEMENT', 40, 40); T('Statement Date 31/12/2026', 40, 55); T('Account Number 101234567890', 40, 70); T('From 01/12/2026 to 31/12/2026', 300, 70);
    head(T, 100); T('Opening Balance', 175, 130); T('8,000.00', 550, 130, { r: 1 });
    line(T, 150, ['05/12/2026', 'LULU HYPERMARKET AED 234.50', '234.50', '', '7,765.50', 'DUBAI ARE']); line(T, 180, ['06/12/2026', 'SALARY TRANSFER', '', '9,000.00', '16,765.50', 'DECEMBER']);
    T('Page 1 of 2', 280, 800, 0); d.addPage(); d.fontSize(9); head(T, 60); line(T, 100, ['28/12/2026', 'DEWA', '1,015.25', '', '15,750.25']); T('Closing Balance', 175, 130); T('15,750.25', 550, 130, { r: 1 }); T('Total', 175, 150); T('1,249.75', 400, 150, { r: 1 }); T('9,000.00', 470, 150, { r: 1 });
  });
  assert.deepEqual(r.recs, [['2026-12-05', 'LULU HYPERMARKET DUBAI ARE', 234.5, E], ['2026-12-06', 'SALARY TRANSFER DECEMBER', 9000, I], ['2026-12-28', 'DEWA', 1015.25, E]]);
  assert.deepEqual([r.checked, r.off], [3, 0]);
});
test('an amount written inside the description does not turn income into spending', async () => {
  const r = await read((d, T) => { T('Date', 40, 80); T('Description', 120, 80); T('Debit', 400, 80, { r: 1 }); T('Credit', 500, 80, { r: 1 }); T('01/12/2026', 40, 100); T('INWARD TRANSFER FROM ALI HASSAN AED 750.00', 120, 100); T('750.00', 500, 100, { r: 1 }); T('02/12/2026', 40, 116); T('SHOP', 120, 116); T('20.00', 400, 116, { r: 1 }); });
  assert.deepEqual(r.recs.map(x => [x[2], x[3]]), [[750, I], [20, E]]);
});
test('one amount column: the balance tells money in from money out, newest first', async () => {
  const r = await read((d, T) => { ['Date', 'Narration'].forEach((s, i) => T(s, [40, 120][i], 80)); T('Amount', 440, 80, { r: 1 }); T('Running Balance', 550, 80, { r: 1 });
    [['31 Dec 2026', 'NOON.COM', '99.00', '4,901.00'], ['30 Dec 2026', 'REFUND', '500.00', '5,000.00'], ['29 Dec 2026', 'CAREEM', '35.15', '4,500.00']].forEach((a, i) => { const y = 100 + i * 16; T(a[0], 40, y); T(a[1], 120, y); T(a[2], 440, y, { r: 1 }); T(a[3], 550, y, { r: 1 }); }); });
  assert.deepEqual(r.recs, [['2026-12-31', 'NOON.COM', 99, E], ['2026-12-30', 'REFUND', 500, I], ['2026-12-29', 'CAREEM', 35.15, E]]);
});
test('credit card: two dates without a year, credits marked CR, foreign amounts', async () => {
  const r = await read((d, T) => { T('Statement Date: 05 Jan 2026', 40, 40); T('Minimum Amount Due 100.00', 300, 40); T('Transaction Date', 40, 80); T('Posting Date', 130, 80); T('Description', 210, 80); T('Foreign Amount', 440, 80, { r: 1 }); T('Amount (AED)', 550, 80, { r: 1 });
    [['28/12', '30/12', 'NETFLIX.COM', 'USD 12.00', '44.10'], ['02/01', '03/01', 'PAYMENT RECEIVED', '', '1,500.00 CR'], ['03/01', '04/01', 'CARREFOUR', '', '88.00']].forEach((a, i) => { const y = 100 + i * 16; T(a[0], 40, y); T(a[1], 130, y); T(a[2], 210, y); if (a[3]) T(a[3], 440, y, { r: 1 }); T(a[4], 550, y, { r: 1 }); }); });
  assert.deepEqual(r.recs.map(x => [x[0], x[2], x[3]]), [['2025-12-28', 44.1, E], ['2026-01-02', 1500, I], ['2026-01-03', 88, E]]); assert.match(r.recs[0][1], /^NETFLIX\.COM/);
});
test('no usable heading, but a balance that adds up', async () => {
  const r = await read((d, T) => { T('Your activity and balance', 40, 60); [['1', '01-12-2026', 'ATM WITHDRAWAL', '200.00', '800.00'], ['2', '02-12-2026', 'GROCERY', '50.50', '749.50'], ['3', '03-12-2026', 'FROM ALI', '100.00', '849.50']].forEach((a, i) => { const y = 100 + i * 16; T(a[0], 30, y); T(a[1], 50, y); T(a[2], 130, y); T(a[3], 440, y, { r: 1 }); T(a[4], 550, y, { r: 1 }); }); });
  assert.deepEqual(r.recs, [['2026-12-01', 'ATM WITHDRAWAL', 200, E], ['2026-12-02', 'GROCERY', 50.5, E], ['2026-12-03', 'FROM ALI', 100, I]]);
});
test('minus signs, no balance', async () => {
  const r = await read((d, T) => { T('Date', 40, 80); T('Details', 120, 80); T('Amount', 550, 80, { r: 1 }); [['2026-12-01', 'Taxi', '- AED 20.00'], ['2026-12-02', 'Top up', 'AED 300.00']].forEach((a, i) => { const y = 100 + i * 16; T(a[0], 40, y); T(a[1], 120, y); T(a[2], 550, y, { r: 1 }); }); });
  assert.deepEqual(r.recs, [['2026-12-01', 'Taxi', 20, E], ['2026-12-02', 'Top up', 300, I]]);
});
test('a line that does not add up is reported, not hidden', () => {
  const L = (y, a) => a.map(([s, x]) => ({ s, x, y, w: s.length * 5, h: 9, p: 1 }));
  const t = pdfTable([...L(10, [['Date', 10], ['Description', 80], ['Debit', 300], ['Credit', 380], ['Balance', 460]]), ...L(30, [['01/12/2026', 10], ['A', 80], ['10.00', 300], ['90.00', 460]]), ...L(45, [['02/12/2026', 10], ['B', 80], ['10.00', 300], ['80.00', 460]]), ...L(60, [['03/12/2026', 10], ['C', 80], ['10.00', 300], ['65.00', 460]]), ...L(75, [['04/12/2026', 10], ['D', 80], ['5.00', 300], ['60.00', 460]])], '2027-01-02');
  assert.deepEqual([t.checked, t.off], [2, 1]);
});
test('Arabic table, right to left', () => {
  const L = (y, a) => a.map(([s, x]) => ({ s, x, y, w: s.length * 5, h: 9, p: 1 }));
  const t = pdfTable([...L(10, [['الرصيد', 20], ['دائن', 110], ['مدين', 190], ['البيان', 330], ['التاريخ', 500]]), ...L(30, [['900.00', 20], ['100.00', 190], ['بقالة', 330], ['٠١/١٢/٢٠٢٦', 490]]), ...L(45, [['1,400.00', 20], ['500.00', 110], ['تحويل', 330], ['02/12/2026', 490]])], '2027-01-02');
  assert.deepEqual(toRecords(t.rows, findColumns(t.rows)).map(x => [x.date, x.name, x.amount, x.type]), [['2026-12-01', 'بقالة', 100, E], ['2026-12-02', 'تحويل', 500, I]]);
});
test('a locked file asks for its password; other PDFs give nothing', async () => {
  const b = await makePdf((d, T) => { T('Hello 12.50', 40, 40); }, { userPassword: '1234', pdfVersion: '1.7' });
  await assert.rejects(open(b), e => e.name === 'PasswordException' && e.code === 1); await assert.rejects(open(b, 'no'), e => e.code === 2);
  assert.equal(pdfTable(await open(b, '1234')), null);
});
test('card file in CSV: only the credits are marked', () => { const rows = [['Date', 'Details', 'Amount'], ['01/12/2026', 'Shop', '50.00'], ['02/12/2026', 'Payment', '500.00 CR']]; assert.deepEqual(toRecords(rows, findColumns(rows)).map(x => x.type), [E, I]); });
