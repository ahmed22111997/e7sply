// Shared budgets: who paid what and who owes whom. Pure functions (test/groups.test.mjs). Amounts are counted in fils so nothing is lost.
const f = n => Math.round(n * 100);
/** Balance per person: positive = should get money back. Each expense is split equally between the people in `among`. */
export function balances(items) {
  const b = {}, add = (k, v) => { b[k] = (b[k] || 0) + v; };
  for (const x of items) {
    const a = f(+x.amount), to = [...(x.among || [])].sort(); if (!to.length) continue;
    add(x.paid_by, a); const each = Math.floor(a / to.length), rest = a - each * to.length;
    to.forEach((u, i) => add(u, -(each + (i < rest ? 1 : 0))));
  }
  return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v / 100]));
}
/** The fewest simple payments that settle everything: [{ from, to, amount }]. */
export function settleUp(bal) {
  const o = Object.entries(bal).filter(([, v]) => f(v) < 0).map(([k, v]) => [k, -f(v)]).sort((a, b) => b[1] - a[1]), c = Object.entries(bal).filter(([, v]) => f(v) > 0).map(([k, v]) => [k, f(v)]).sort((a, b) => b[1] - a[1]), out = [];
  for (let i = 0, j = 0; i < o.length && j < c.length;) { const n = Math.min(o[i][1], c[j][1]); out.push({ from: o[i][0], to: c[j][0], amount: n / 100 }); o[i][1] -= n; c[j][1] -= n; if (!o[i][1]) i++; if (!c[j][1]) j++; }
  return out;
}
export const spentIn = (items, month) => items.filter(x => x.kind === 'expense' && String(x.date).slice(0, 7) === month).reduce((a, x) => a + f(+x.amount), 0) / 100;
export const inviteCode = s => { const m = String(s || '').match(/[?&]join=([^&\s]+)/); return (m ? m[1] : String(s || '')).trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20); };
