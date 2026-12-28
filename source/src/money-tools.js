// Budget rollover, subscription detection and spoken-text cleanup. Pure functions (tested in test/money-tools.test.mjs).
import { cyc, curPeriod, shiftMonth, inP, sum, today, addDays2 as addDays, daysBetween } from './core.js';

/* ---------- budget rollover ----------
   st.budget is the base monthly budget. With st.rollover on, what was left of last salary
   period's budget is stored once per period in st.carry = { p: period, a: amount } and added on top.
   The carry is capped at one month's budget so it can't grow forever. */
const base = st => +((st.budget0 !== undefined ? st.budget0 : st.budget)) || 0;
export function effBudget(st, per) {
  const b = base(st), c = st.rollover && st.carry;
  if (!(b > 0)) return b;
  return b + (c && c.p === (per || curPeriod(cyc(st))) ? +c.a || 0 : c && c.prev && c.prev.p === per ? +c.prev.a || 0 : 0);
}
// The carry for the current period, or null when nothing needs saving.
export function nextCarry(st, records, per) {
  const b = base(st), sd = cyc(st);
  per = per || curPeriod(sd);
  if (!st.rollover || !(b > 0) || (st.carry && st.carry.p === per)) return null;
  const prev = shiftMonth(per, -1);
  const exp = (records || []).filter(x => !x.deleted && x.type === 'expense' && inP(x.date, prev, sd));
  const old = st.carry ? { prev: { p: st.carry.p, a: st.carry.a } } : {};   // kept so a changed salary date can be worked out again
  if (!exp.length) return { p: per, a: 0, ...old };               // nothing recorded last month: nothing to carry
  const prevBudget = b + (st.carry && st.carry.p === prev ? +st.carry.a || 0 : 0);
  return { p: per, a: Math.round(Math.min(b, Math.max(0, prevBudget - sum(exp))) * 100) / 100, ...old };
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

/* ---------- wallets ----------
   st.wallets = [{ id, name, ic, start, since }]: opening balance `start` on date `since`.
   A transaction belongs to its `wallet`, or to the default wallet when it has none.
   st.moves = [{ id, from, to, amount, date }] are transfers between wallets. */
export function walletBalances(st, records) {
  const ws = st.wallets || [], def = st.defWallet || (ws[0] && ws[0].id), out = {};
  for (const w of ws) out[w.id] = +w.start || 0;
  for (const x of records || []) {
    if (x.deleted || !(x.amount > 0) || (x.pay === 'Tabby Card' && x.type === 'expense')) continue;   // card purchases leave the wallet when the bill is paid
    const id = x.wallet && out[x.wallet] !== undefined ? x.wallet : def, w = ws.find(v => v.id === id);
    if (!w || (w.since && x.date < w.since)) continue;
    out[id] += x.type === 'income' ? +x.amount : -x.amount;
  }
  for (const p of (st.tcard && st.tcard.pays) || []) { const id = out[p.w] !== undefined ? p.w : def, w = ws.find(v => v.id === id); if (w && !(w.since && p.date < w.since)) out[id] -= +p.a || 0; }
  for (const m of st.moves || []) {
    if (out[m.from] !== undefined) out[m.from] -= +m.amount || 0;
    if (out[m.to] !== undefined) out[m.to] += +m.amount || 0;
  }
  for (const k in out) out[k] = Math.round(out[k] * 100) / 100;
  return out;
}

/* ---------- debts ----------
   st.debts = [{ id, name, dir: 'lent' | 'borrowed', amount, paid, date, due, note, closed }] */
export const debtLeft = d => Math.max(0, Math.round(((+d.amount || 0) - (+d.paid || 0)) * 100) / 100);
export function debtSummary(debts) {
  const open = (debts || []).filter(d => !d.closed && debtLeft(d) > 0);
  const tot = dir => Math.round(open.filter(d => d.dir === dir).reduce((a, d) => a + debtLeft(d), 0) * 100) / 100;
  return { lent: tot('lent'), borrowed: tot('borrowed'), open: open.length };
}

/* ---------- challenges ----------
   st.challenges = [{ id, kind: 'nospend' | 'nocat' | 'cap', cat, limit, days, start, result }]
   nospend: no expenses at all; nocat: nothing in one category; cap: spend at most `limit`. */
export function challengeStatus(ch, records, now = today()) {
  const end = addDays(ch.start, ch.days - 1);
  const exp = (records || []).filter(x => !x.deleted && x.type === 'expense' && x.date >= ch.start && x.date <= end && x.date <= now
    && !(ch.at && x.date === ch.start && (x.createdAt || 0) < ch.at)   // spending recorded before the challenge began does not count
    && (ch.kind !== 'nocat' || x.cat === ch.cat));
  const spent = Math.round(sum(exp) * 100) / 100;
  const broken = ch.kind === 'cap' ? spent > (+ch.limit || 0) : exp.length > 0;
  const day = Math.min(ch.days, Math.max(0, daysBetween(ch.start, now) + 1));
  const state = broken ? 'lost' : now > end ? 'won' : 'active';
  return { state, day, days: ch.days, spent, end };
}
// Days in a row, ending today, without any expense (counted only from the first record).
export function noSpendStreak(records, now = today()) {
  const days = new Set(), all = (records || []).filter(x => !x.deleted);
  if (!all.length) return 0;
  const first = all.reduce((a, x) => (x.date < a ? x.date : a), now);
  for (const x of all) if (x.type === 'expense') days.add(x.date);
  let n = 0, d = now;
  while (d >= first && !days.has(d) && n < 366) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------- goal funding ----------
   With st.autoGoal set, what was left of last salary period's budget goes into that goal,
   once per period (st.funded = { p, a }). Like the rollover (and never together with it). */
export function goalFund(st, records, per) {
  const b = base(st), sd = cyc(st);
  per = per || curPeriod(sd);
  if (!st.autoGoal || st.rollover || !(b > 0) || (st.funded && st.funded.p >= per)) return null;
  if (!(st.goals || []).some(g => g.id === st.autoGoal)) return null;
  const prev = shiftMonth(per, -1);
  const exp = (records || []).filter(x => !x.deleted && x.type === 'expense' && inP(x.date, prev, sd));
  if (!exp.length) return { p: per, a: 0 };
  return { p: per, a: Math.round(Math.max(0, b - sum(exp)) * 100) / 100 };
}
