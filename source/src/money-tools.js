// Budget rollover, subscription detection and spoken-text cleanup. Pure functions (tested in test/money-tools.test.mjs).
import { curPeriod, shiftMonth, inP, sum, today } from './core.js';

/* ---------- budget rollover ----------
   st.budget is the base monthly budget. With st.rollover on, what was left of last salary
   period's budget is stored once per period in st.carry = { p: period, a: amount } and added on top.
   The carry is capped at one month's budget so it can't grow forever. */
const base = st => +((st.budget0 !== undefined ? st.budget0 : st.budget)) || 0;
export function effBudget(st, per) {
  const b = base(st), c = st.rollover && st.carry;
  if (!(b > 0)) return b;
  return b + (c && c.p === (per || curPeriod(st.startDay || 1)) ? +c.a || 0 : 0);
}
// The carry for the current period, or null when nothing needs saving.
export function nextCarry(st, records, per) {
  const b = base(st), sd = st.startDay || 1;
  per = per || curPeriod(sd);
  if (!st.rollover || !(b > 0) || (st.carry && st.carry.p === per)) return null;
  const prev = shiftMonth(per, -1);
  const exp = (records || []).filter(x => !x.deleted && x.type === 'expense' && inP(x.date, prev, sd));
  if (!exp.length) return { p: per, a: 0 };                       // nothing recorded last month: nothing to carry
  const prevBudget = b + (st.carry && st.carry.p === prev ? +st.carry.a || 0 : 0);
  return { p: per, a: Math.round(Math.min(b, Math.max(0, prevBudget - sum(exp))) * 100) / 100 };
}

/* ---------- subscriptions ----------
   The same name paid in 3+ different months of the last 4, about once a month, for about the
   same amount (within 15% of the usual one), that isn't a recurring rule yet. */
const key = s => String(s || '').toLowerCase().replace(/[\d.,]+/g, ' ').replace(/\s+/g, ' ').trim();
export function findSubs(records, rules = [], hidden = [], now = today()) {
  const since = shiftMonth(now.slice(0, 7), -3) + '-01';
  const skip = new Set([...rules.map(r => key(r.name)), ...hidden.map(key)]);
  const groups = {};
  for (const x of records || []) {
    if (x.deleted || x.type !== 'expense' || x.date < since || x.date > now || !(x.amount > 0)) continue;
    const k = key(x.name);
    if (k.length < 2 || skip.has(k)) continue;
    (groups[k] = groups[k] || []).push(x);
  }
  const out = [];
  for (const list of Object.values(groups)) {
    const months = new Set(list.map(x => x.date.slice(0, 7)));
    if (months.size < 3 || list.length > months.size * 1.5) continue;
    const amts = list.map(x => x.amount).sort((a, b) => a - b), med = amts[Math.floor(amts.length / 2)];
    if (amts.some(a => Math.abs(a - med) > med * 0.15)) continue;
    const last = [...list].sort((a, b) => b.date.localeCompare(a.date))[0];
    out.push({ name: last.name, amount: med, cat: last.cat, pay: last.pay || 'Card', day: +last.date.slice(8), months: months.size });
  }
  return out.sort((a, b) => b.amount - a.amount).slice(0, 5);
}

/* ---------- voice ----------
   Speech gives sentences ("I spent 40 dirhams on petrol"); the parser wants "petrol 40".
   Drop the filler words; the parser already ignores currency words. */
const FILL = /(^|\s)(i|i've|i have|spent|paid|pay|bought|buy|for|on|and|then|today|صرفت|دفعت|اشتريت|جبت|على|في|و|بـ|النهارده|اليوم)(?=\s|$)/gi;
export const cleanVoice = s => String(s || '').replace(/\s+(and|و)\s+/gi, ', ').replace(FILL, ' ').replace(FILL, ' ').replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();
