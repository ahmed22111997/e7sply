// "Your year": the numbers behind the year-in-review cards. Pure functions (tested in test/year.test.mjs).
import { today, daysBetween, sum } from './core.js';

// Offered from 15 December to the end of January; the year it is about, or null outside that window.
export function reviewYear(now = today()) {
  const y = +now.slice(0, 4), md = now.slice(5);
  return md >= '12-15' ? y : md <= '01-31' ? y - 1 : null;
}
export const MIN_EXPENSES = 10;   // fewer than this says nothing about a year

const key = s => String(s || '').toLowerCase().replace(/[\d.,]+/g, ' ').replace(/\s+/g, ' ').trim();
const NOT_A_VISIT = new Set(['Housing', 'Utilities', 'Tabby Installments', 'Family Transfers']);

export function yearData(records, year, now = today()) {
  const from = year + '-01-01', end = year + '-12-31', upto = now < end ? now : end;
  const all = (records || []).filter(x => !x.deleted && x.amount > 0 && x.date >= from && x.date <= upto);
  const exp = all.filter(x => x.type === 'expense'), income = sum(all.filter(x => x.type === 'income'));
  if (exp.length < MIN_EXPENSES) return null;
  const total = sum(exp);

  const byCat = {}; for (const x of exp) byCat[x.cat || 'Other'] = (byCat[x.cat || 'Other'] || 0) + x.amount;
  const cats = Object.entries(byCat).map(([c, amt]) => ({ c, amt, pct: amt / total * 100 })).sort((a, b) => b.amt - a.amt);

  const months = Array.from({ length: 12 }, (_, i) => ({ m: year + '-' + String(i + 1).padStart(2, '0'), amt: 0 }));
  for (const x of exp) months[+x.date.slice(5, 7) - 1].amt += x.amount;
  const used = months.filter(m => m.amt > 0);
  const peak = used.length > 1 ? used.reduce((a, m) => (m.amt > a.amt ? m : a)) : null;

  // most visited: by name, leaving out bills, installments and automatic recurring entries
  const g = {};
  for (const x of exp) {
    const k = key(x.name);
    if (k.length < 2 || NOT_A_VISIT.has(x.cat) || String(x.id || '').startsWith('rec-')) continue;
    const e = g[k] = g[k] || { name: x.name, n: 0, amt: 0, last: '' };
    e.n++; e.amt += x.amount; if (x.date >= e.last) { e.last = x.date; e.name = x.name; }
  }
  const place = Object.values(g).sort((a, b) => b.n - a.n || b.amt - a.amt)[0];

  // longest run of days without an expense, counted only between two recorded expenses
  const days = [...new Set(exp.map(x => x.date))].sort();
  let rest = null;
  for (let i = 1; i < days.length; i++) { const n = daysBetween(days[i - 1], days[i]) - 1; if (n > (rest ? rest.n : 0)) rest = { n, after: days[i - 1], before: days[i] }; }

  const big = exp.reduce((a, x) => (x.amount > a.amount ? x : a));
  return {
    year, total, income, count: exp.length, first: days[0], cats, months, peak,
    place: place && place.n >= 3 ? { name: place.name, n: place.n, amt: place.amt } : null,
    rest: rest && rest.n >= 2 ? rest : null,
    big: { name: big.name, amount: big.amount, date: big.date, cat: big.cat },
    savedPct: income > total ? Math.round((income - total) / income * 100) : null,
  };
}
