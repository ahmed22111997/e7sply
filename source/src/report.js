// Weekly / monthly report: the numbers (pure, tested) and a tiny one-page PDF writer.
import { cardDue } from './tcard.js';
import { cyc, today, addDays2, daysBetween, sum, pStart, pEnd, curPeriod, shiftMonth, pending, recDate } from './core.js';
import { effBudget } from './money-tools.js';

const dow = d => new Date(d + 'T00:00:00').getDay();          // 0 = Sunday
const monday = d => addDays2(d, -((dow(d) + 6) % 7));

// kind: 'last' (last Monday–Sunday), 'this' (this week so far), 'month' (this salary period so far)
export function reportRange(kind, startDay = 1, now = today()) {
  if (kind === 'month') {
    const m = curPeriod(startDay), from = pStart(m, startDay), to = pEnd(m, startDay);
    const pm = shiftMonth(m, -1), pFrom = pStart(pm, startDay), el = daysBetween(from, now);
    return { kind, from, to, upto: now < to ? now : to, prevFrom: pFrom, prevTo: addDays2(pFrom, el) };
  }
  const mon = monday(now);
  if (kind === 'this') return { kind, from: mon, to: addDays2(mon, 6), upto: now, prevFrom: addDays2(mon, -7), prevTo: addDays2(now, -7) };
  return { kind: 'last', from: addDays2(mon, -7), to: addDays2(mon, -1), upto: addDays2(mon, -1), prevFrom: addDays2(mon, -14), prevTo: addDays2(mon, -8) };
}

const between = (x, a, b) => x.date >= a && x.date <= b;

export function reportData(records, r, st = {}, now = today()) {
  const live = (records || []).filter(x => !x.deleted);
  const exp = live.filter(x => x.type === 'expense' && between(x, r.from, r.upto));
  const inc = live.filter(x => x.type === 'income' && between(x, r.from, r.upto));
  const prev = sum(live.filter(x => x.type === 'expense' && between(x, r.prevFrom, r.prevTo)));
  const total = sum(exp), nDays = Math.max(1, daysBetween(r.from, r.upto) + 1);
  const byDay = {}; exp.forEach(x => { byDay[x.date] = (byDay[x.date] || 0) + x.amount; });
  const days = [];
  for (let d = r.from; d <= r.to && days.length < 31; d = addDays2(d, 1)) days.push({ d, amt: byDay[d] || 0, future: d > r.upto });
  const byCat = {}; exp.forEach(x => { byCat[x.cat] = (byCat[x.cat] || 0) + x.amount; });
  const cats = Object.entries(byCat).map(([c, amt]) => ({ c, amt, pct: total ? amt / total * 100 : 0 })).sort((a, b) => b.amt - a.amt);
  const top = [...exp].sort((a, b) => b.amount - a.amount).slice(0, 5);
  const noSpend = days.filter(x => !x.future && !x.amt).length;
  const peak = days.reduce((a, x) => (x.amt > (a ? a.amt : 0) ? x : a), null);

  // the salary period the report ends in, against the monthly budget
  let budget = null;
  const sd0 = cyc(st), lim = effBudget(st, curPeriod(sd0));
  if (lim > 0) {
    const sd = sd0, m = curPeriod(sd), from = pStart(m, sd), to = pEnd(m, sd);
    const spent = sum(live.filter(x => x.type === 'expense' && between(x, from, to)));
    budget = { spent, limit: lim, pct: spent / lim * 100, left: Math.max(0, daysBetween(now, to)) };
  }

  // next 7 days: Tabby installments and recurring payments
  const end = addDays2(now, 7), soon = [];
  for (const b of cardDue(st.tcard, records, 7, now)) if (b.due >= now) soon.push({ date: b.due, name: 'Tabby Card', amount: b.left, kind: 'tabby' });
  for (const x of pending(st.plans || [])) if (x.date <= end) soon.push({ date: x.date, name: x.plan.name + ' (' + (x.i + 1) + '/' + x.plan.n + ')', amount: x.amount, kind: 'tabby' });
  for (const rr of (st.rec || []).filter(q => q.active && (q.type || 'expense') === 'expense')) {
    const m = now.slice(0, 7);
    for (const d of [recDate(m, rr.day), recDate(shiftMonth(m, 1), rr.day)]) if (d > now && d <= end) soon.push({ date: d, name: rr.name, amount: rr.amount, kind: 'rec' });
  }
  soon.sort((a, b) => a.date.localeCompare(b.date));

  return {
    total, income: sum(inc), count: exp.length, avg: total / nDays, nDays, prev,
    change: prev > 0 ? (total - prev) / prev * 100 : null, days, cats, top, noSpend, peak: peak && peak.amt ? peak : null,
    budget, soon: soon.slice(0, 5),
  };
}

// One A4 page holding one JPEG (the rendered report). bytes: Uint8Array of a JPEG file.
export function jpegToPdf(bytes, w, h, title = 'SpendWise report') {
  const enc = new TextEncoder(), parts = [], offs = [];
  let len = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; put(n + ' 0 obj\n'); body(); put('\nendobj\n'); };
  const W = 595.28, H = 841.89, content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
  const safe = title.replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, '');
  put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => put('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
  obj(3, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
  obj(4, () => { put(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`); put(bytes); put('\nendstream'); });
  obj(5, () => put(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  obj(6, () => put(`<< /Title (${safe}) /Producer (SpendWise) >>`));
  const x = len;
  put('xref\n0 7\n0000000000 65535 f \n' + offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
  put(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
