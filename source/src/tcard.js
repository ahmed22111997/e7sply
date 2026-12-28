// Tabby Card: a card with a limit and one monthly bill (Tabby installments by link are st.plans, in core.js).
// st.tcard = { limit, bill: closing day, due: last day to pay, open: owed when set up, since: date, at: ms, pays: [{ id, a, date, w: wallet }] }
// A purchase is an expense with pay = 'Tabby Card' and counts as spending on the day it is made. Paying the bill is NOT
// another expense: it only frees the limit (and leaves the wallet it was paid from).
import { recDate, shiftMonth, addDays2, today } from './core.js';

export const TCARD = 'Tabby Card';
const r2 = n => Math.round(n * 100) / 100;

// The bill a purchase made on `date` goes into: the first closing day on or after it.
export function closeOf(date, bill) { const m = date.slice(0, 7), c = recDate(m, bill); return c >= date ? c : recDate(shiftMonth(m, 1), bill); }
// Last day to pay the bill that closed on `close`: the first due day after it.
export function dueOf(close, due) { const m = close.slice(0, 7), d = recDate(m, due); return d > close ? d : recDate(shiftMonth(m, 1), due); }

// Purchases the card counts: after it was set up. Older ones are already inside "owed when set up".
export const cardPurchases = (c, records) => (records || []).filter(x => !x.deleted && x.type === 'expense' && x.pay === TCARD && x.amount > 0 && (x.date > c.since || (x.createdAt || 0) >= (c.at || 0)));

export function cardState(c, records, now = today()) {
  if (!c || !(c.limit > 0)) return null;
  const by = {}, add = (k, a) => { by[k] = r2((by[k] || 0) + a); };
  if (c.open > 0) {   // an unpaid bill that is still in its payment window comes first, otherwise the next bill
    const next = closeOf(c.since, c.bill), prev = recDate(shiftMonth(next.slice(0, 7), -1), c.bill);
    add(dueOf(prev, c.due) >= c.since ? prev : next, +c.open);
  }
  const buys = cardPurchases(c, records);
  for (const x of buys) {
    const n = Math.max(1, +x.tsplit || 1), part = Math.floor(x.amount / n * 100) / 100, first = closeOf(x.date, c.bill);
    for (let i = 0; i < n; i++) add(i ? recDate(shiftMonth(first.slice(0, 7), i), c.bill) : first, i === n - 1 ? r2(x.amount - part * (n - 1)) : part);
  }
  const total = r2(Object.values(by).reduce((a, b) => a + b, 0)), paid = r2((c.pays || []).reduce((a, p) => a + (+p.a || 0), 0));
  let pool = paid;   // payments settle the oldest bill first
  const bills = Object.keys(by).sort().map(close => { const t = by[close], p = Math.min(t, pool); pool = r2(pool - p); return { close, due: dueOf(close, c.due), total: t, left: r2(t - p), closed: close <= now }; });
  const unpaid = bills.filter(b => b.closed && b.left > 0), used = r2(total - paid);
  return { used, free: r2(c.limit - used), bills, unpaid, owedNow: r2(unpaid.reduce((a, b) => a + b.left, 0)), bill: unpaid[0] || null, next: bills.find(b => !b.closed && b.left > 0) || null, buys };
}

// Bills whose due date is worth a warning: within `days`, or already late.
export const cardDue = (c, records, days, now = today()) => { const s = cardState(c, records, now); return s ? s.unpaid.filter(b => b.due <= addDays2(now, days)) : []; };
