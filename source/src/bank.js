// Reading a bank statement (CSV or the first sheets of an Excel file) into records. Pure functions (test/bank.test.mjs).
import { norm, guessCat } from './parse.js';
import { daysBetween } from './core.js';

// Banks save CSV as UTF-8, UTF-16 or the old Arabic Windows encoding.
export function decode(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1256').decode(b); }
}
export function parseCsv(text) {
  const t = text.replace(/^\ufeff/, ''), head = t.split(/\r?\n/).slice(0, 30).join('\n').replace(/"[^"]*"/g, '');
  const sep = [',', ';', '\t', '|'].map(c => [c, head.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell.trim()) { q = true; cell = ''; }
    else if (c === sep) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows.filter(r => r.some(Boolean));
}

const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, يناير: 1, فبراير: 2, مارس: 3, ابريل: 4, أبريل: 4, مايو: 5, يونيو: 6, يوليو: 7, اغسطس: 8, أغسطس: 8, سبتمبر: 9, اكتوبر: 10, أكتوبر: 10, نوفمبر: 11, ديسمبر: 12 };
const mk = (y, m, d) => { y = +y; if (y < 100) y += 2000; m = +m; d = +d; if (!(y > 1999 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate())) return null; return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); };
/** A date in any usual bank format. mdy: the file writes the month first (see monthFirst). */
export function toDate(v, mdy) {
  if (v instanceof Date) return isNaN(v) ? null : v.toISOString().slice(0, 10);
  const s = norm(String(v || '')).trim(); let m;
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/))) return mk(m[1], m[2], m[3]);
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/))) return mdy ? mk(m[3], m[1], m[2]) : mk(m[3], m[2], m[1]);
  if ((m = s.match(/^(\d{1,2})[-\s/]*([^\d\s\-/.,]{3,})[-\s/.,]*(\d{4}|\d{2})(?!\d)/))) { const k = m[2].toLowerCase(), n = MON[k] || MON[k.slice(0, 3)]; return n ? mk(m[3], n, m[1]) : null; }
  if ((m = s.match(/^([a-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/i))) { const n = MON[m[1].toLowerCase().slice(0, 3)]; return n ? mk(m[3], n, m[2]) : null; }
  return null;
}
// 03/25/2026 can only be month first. Day first unless the file proves otherwise.
export const monthFirst = vals => { let a = 0, b = 0; for (const v of vals) { const m = norm(String(v || '')).match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/); if (m) { if (+m[1] > 12) a++; if (+m[2] > 12) b++; } } return b > 0 && a === 0; };
/** "1,234.50", "(20.00)", "AED 15 DR", "-7" -> { n, sign }. sign: -1 out, 1 in, 0 not said. */
export function toAmount(v) {
  if (typeof v === 'number') return isFinite(v) ? { n: Math.abs(v), sign: v < 0 ? -1 : 0 } : null;
  let s = norm(String(v || '')).trim(); if (!/\d/.test(s)) return null;
  const sign = /^\(.*\)$/.test(s) || /[-−]\s*[\d.]/.test(s) || /\d\s*[-−]$/.test(s) || /\bdr\b|debit/i.test(s) ? -1 : /\bcr\b|credit|\+/i.test(s) ? 1 : 0;
  s = s.replace(/[^\d.,]/g, ''); if (/,\d{1,2}$/.test(s) && s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  const n = parseFloat(s); return isFinite(n) ? { n, sign } : null;
}

export const COL = {
  date: /^(transaction |txn |trans\.? |posting |post |value |booking )?date\b|^(ال)?تاريخ|дата/i,
  out: /debit|withdraw|paid out|money out|^dr\b|مدين|سحب|مصروف/i,
  in: /credit(?! card)|deposit|paid in|money in|^cr\b|دائن|(ا|إ)يداع/i,
  bal: /balance|رصيد/i, amount: /amount|^value$|قيمة|مبلغ/i, kind: /^(dr|cr|type|d\/c|dr\/cr|cr\/dr|debit\/credit|indicator)\b|نوع/i,
  desc: /desc|narrat|detail|particular|merchant|payee|remark|transaction$|reference|بيان|وصف|تفاصيل|الوصف/i,
};
/** Finds the heading row and what each column holds. Returns { head, date, desc, amount, out, in, kind } (column numbers, -1 = none) or null. */
export function findColumns(rows) {
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const c = rows[i].map(x => String(x ?? '').trim()), at = (re, not = []) => c.findIndex((x, j) => x && x.length < 50 && re.test(x) && !not.includes(j));
    const kind = at(/^(dr\s*\/\s*cr|cr\s*\/\s*dr|d\s*\/\s*c|debit\s*\/\s*credit|type|transaction type|indicator|نوع.*)$/i), bal = at(COL.bal), date = at(COL.date, [bal]); if (date < 0) continue;
    const no = [date, bal, kind], o = at(COL.out, no), n = at(COL.in, [...no, o]), fx = c.flatMap((x, j) => (/foreign|original|orig\.|transaction currency/i.test(x) ? [j] : [])), am = at(COL.amount, [...no, ...fx]), amount = o >= 0 && n >= 0 ? -1 : am >= 0 ? am : at(COL.amount, [...no]);
    if (amount < 0 && o < 0 && n < 0) continue;
    return { head: i, date, desc: at(COL.desc, [...no, o, n, amount]), amount: amount >= 0 ? amount : -1, out: amount >= 0 ? -1 : o, in: amount >= 0 ? -1 : n, kind, bal };
  }
  return null;
}
const tidy = s => String(s ?? '').replace(/\s+/g, ' ').replace(/^(pos|ecom|card|purchase|debit card)[\s\-:/]*(purchase|transaction|txn)?[\s\-:/]*/i, '').replace(/\b\d{6,}\b|\b[x*]{4,}\d{2,4}\b/gi, '').replace(/\s{2,}/g, ' ').replace(/^[\s\-,:/*]+|[\s\-,:/*]+$/g, '').slice(0, 80);
/** Rows -> [{ date, name, amount, type, cat, dup }]. `flip`: in a one-column file, plain amounts are money in, not spending. */
export function toRecords(rows, map, { cats = [], have = [], flip = false } = {}) {
  const body = rows.slice(map.head + 1), mdy = monthFirst(body.map(r => r[map.date])), out = [];
  const minus = map.amount >= 0 && body.some(r => { const a = toAmount(r[map.amount]); return a && a.sign < 0; });   // then a plain amount is money in; a card file marks only the credits (CR)
  const by = new Map(); have.forEach(x => { if (!x.deleted) { const k = x.type + '|' + (+x.amount).toFixed(2); by.set(k, [...(by.get(k) || []), x.date]); } });
  for (const r of body) {
    const date = toDate(r[map.date], mdy); if (!date) continue;
    let n = 0, type = 'expense';
    if (map.amount >= 0) {
      const a = toAmount(r[map.amount]); if (!a || !a.n) continue; n = a.n;
      const k = map.kind >= 0 ? String(r[map.kind] ?? '') : '';
      if (/^\s*(cr?|credit|deposit|in)\b|دائن|إيداع|ايداع/i.test(k)) type = 'income'; else if (/^\s*(dr?|debit|withdraw\w*|out)\b|مدين|سحب/i.test(k)) type = 'expense';
      else if (a.sign) type = a.sign < 0 ? 'expense' : 'income'; else type = minus || flip ? 'income' : 'expense';
    } else {
      const o = map.out >= 0 ? toAmount(r[map.out]) : null, i = map.in >= 0 ? toAmount(r[map.in]) : null;
      if (o && o.n) n = o.n; else if (i && i.n) { n = i.n; type = 'income'; } else continue;
    }
    n = Math.round(n * 100) / 100; if (!(n > 0) || n > 1e9) continue;
    const name = tidy(map.desc >= 0 ? r[map.desc] : '') || (type === 'income' ? 'Income' : 'Card');
    const same = by.get(type + '|' + n.toFixed(2)) || [], hit = same.findIndex(d => Math.abs(daysBetween(d, date)) <= 2);   // banks often post a day or two later
    if (hit >= 0) by.set(type + '|' + n.toFixed(2), same.filter((_, j) => j !== hit));   // one record explains one line
    out.push({ date, name, amount: n, type, cat: type === 'income' ? 'Other' : guessCat(name, cats), dup: hit >= 0 });
    if (out.length >= 3000) break;
  }
  return out;
}
