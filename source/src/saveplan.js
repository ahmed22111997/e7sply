// Saving plan: how much to keep from the monthly budget, and which categories to trim to get there.
// Pure functions (tested in test/saveplan.test.mjs).
import { cyc, curPeriod, shiftMonth, inP, pStart, pEnd, sum, today, daysBetween } from './core.js';

// The most each category may be cut. 0 = left alone (rent, bills, health, installments, money for family).
const MAX = { Groceries: .15, 'Fish & Seafood': .2, 'Vegetables & Fruits': .1, 'Restaurants & Takeaway': .5, Transportation: .15, Housing: 0, Utilities: 0, Shopping: .5, Healthcare: 0, Entertainment: .5, 'Tabby Installments': 0, 'Family Transfers': 0 };
export const maxCut = n => (MAX[n] !== undefined ? MAX[n] : .2);
const r2 = n => Math.round(n * 100) / 100;

// Usual spending per category: the average of up to three finished salary months, or the category budgets when there is no history yet.
export function usual(st, records, per) {
  const sd = cyc(st), all = (records || []).filter(x => !x.deleted), out = { src: 'none', by: {}, total: 0, income: 0, months: 0 };
  per = per || curPeriod(sd);
  const first = all.reduce((a, x) => (!a || x.date < a ? x.date : a), '');
  const ms = [1, 2, 3].map(i => shiftMonth(per, -i)).filter(m => first && daysBetween(pStart(m, sd), first) <= 6   // the month someone started in is only part of a month
    && all.some(x => x.type === 'expense' && inP(x.date, m, sd)));
  if (ms.length) {
    const rows = all.filter(x => ms.some(m => inP(x.date, m, sd)));
    for (const x of rows) if (x.type === 'expense') out.by[x.cat] = (out.by[x.cat] || 0) + x.amount / ms.length;
    Object.assign(out, { src: 'history', months: ms.length, income: r2(sum(rows.filter(x => x.type === 'income')) / ms.length) });
  } else for (const c of st.cats || []) if (c.b > 0) { out.by[c.n] = +c.b; out.src = 'budgets'; }
  for (const k in out.by) out.by[k] = r2(out.by[k]);
  out.total = r2(Object.values(out.by).reduce((a, b) => a + b, 0));
  return out;
}

// limit = budget - save. What usual spending is above that limit is shared over the categories that can be cut.
export function buildPlan({ budget, save, by = {}, lock = [] }) {
  const limit = r2(budget - save), total = Object.values(by).reduce((a, b) => a + b, 0), need = Math.max(0, r2(total - limit));
  const rows = Object.entries(by).filter(([, v]) => v > 0).map(([n, from]) => ({ n, from, fixed: maxCut(n) === 0, lock: lock.includes(n), room: lock.includes(n) ? 0 : from * maxCut(n) }));
  const room = rows.reduce((a, x) => a + x.room, 0), share = room > 0 ? Math.min(1, need / room) : 0;
  for (const x of rows) { const v = x.from - x.room * share; x.to = x.room && share ? (v >= 20 ? Math.floor(v) : r2(v)) : x.from; x.cut = r2(x.from - x.to); }
  rows.sort((a, b) => b.cut - a.cut || b.from - a.from);
  const short = Math.max(0, r2(need - room));
  return { limit, need, rows, short, best: Math.max(0, Math.floor(save - short)) };
}

export function progress(st, records, now = today()) {
  const p = st.savePlan, sd = cyc(st), per = curPeriod(sd), limit = r2((+(st.budget0 !== undefined ? st.budget0 : st.budget) || 0) - p.amt);
  const spent = r2(sum((records || []).filter(x => !x.deleted && x.type === 'expense' && inP(x.date, per, sd))));
  const days = Math.max(1, daysBetween(now, pEnd(per, sd)) + 1), left = r2(limit - spent);
  return { limit, spent, left, days, from: pStart(per, sd), to: pEnd(per, sd), perDay: r2(Math.max(0, left) / days), over: left < 0 };
}
export const monthsTo = (goal, amt) => (goal && amt > 0 ? Math.ceil(Math.max(0, (+goal.target || 0) - (+goal.saved || 0)) / amt) : null);

const hasGoal = (st, id) => (st.goals || []).some(g => g.id === id);
// Turn the plan on: category budgets become the plan's limits, and the goal (if one is picked) gets what is left each month.
export function applyPlan(st0, { amt, goal, lock, rows, since = today() }) {
  const st = stopPlan(st0), cut = rows.filter(x => x.cut > 0), g = hasGoal(st, goal) ? goal : '';
  const cats = st.cats.map(c => { const x = cut.find(y => y.n === c.n); return x ? { ...c, b: x.to } : c; });
  const savePlan = { amt, goal: g, lock, since, set: cut.map(x => [x.n, +(st.cats.find(c => c.n === x.n) || {}).b || 0, x.to]), prev: { autoGoal: st.autoGoal || '', rollover: !!st.rollover } };
  const per = curPeriod(cyc(st)), fresh = g && st.autoGoal !== g && !(st.funded && st.funded.p >= per);   // starting now must not move last month's leftover
  return { ...st, cats, savePlan, ...(g ? { autoGoal: g, rollover: false } : {}), ...(fresh ? { funded: { p: per, a: 0, g } } : {}) };
}
// Turn it off: put back what the plan changed, except what was edited by hand since.
export function stopPlan(st) {
  const p = st.savePlan; if (!p) return st;
  const { savePlan, ...n } = st;
  n.cats = st.cats.map(c => { const s = (p.set || []).find(x => x[0] === c.n); return s && +c.b === s[2] ? { ...c, b: s[1] } : c; });
  if (p.goal && st.autoGoal === p.goal) { n.autoGoal = hasGoal(st, p.prev.autoGoal) ? p.prev.autoGoal : ''; if (!st.rollover) n.rollover = p.prev.rollover; }
  return { ...n, savePlan: null };
}
