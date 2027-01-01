// A PDF bank statement has no columns, only words at positions. This turns those words into the same table a CSV gives
// (Date, Description, Debit, Credit, Balance), then bank.js does the rest. Pure functions (test/bank-pdf.test.mjs).
// Where the statement prints a running balance, it decides money in or out and proves that each amount was read right.
import { norm } from './parse.js';
import { toDate, toAmount, findColumns, COL } from './bank.js';

const clean = s => norm(String(s).normalize('NFKC'));
const MONEY = /^[-−+(]?(?:(?:AED|DHS?|SAR|QAR|USD|EUR|GBP|EGP|KWD|BHD|OMR)\.?)?[-−+]?(?:\d{1,3}(?:,\d{2,3})+|\d+)\.\d{2,3}\)?[-−+]?(?:CR|DR|C|D)?$/i;
const MARK = /^(cr|dr|c|d|[-−+])\.?$/i, CUR = /^(AED|DHS?|SAR|QAR|USD|EUR|GBP|EGP|KWD|BHD|OMR)\.?$/i;
const SUMMARY = /opening balance|closing balance|brought forward|carried forward|balance b\/?f|balance c\/?f|previous balance|^total|رصيد (افتتاحي|سابق|ختامي)|الرصيد (الافتتاحي|السابق|الختامي)/i;
const OPENING = /opening balance|brought forward|balance b\/?f|previous balance|الرصيد (الافتتاحي|السابق)|رصيد (افتتاحي|سابق)/i;
const JUNK = /\bpage\b|صفحة|^\d+ (of|\/) \d+|www\.|statement|account (number|no)|iban|generated|^total/i;
const FULL = /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.](?:\d{4}|\d{2})|\d{1,2}[-/\s]?[a-z]{3,9}[-/\s,]*(?:\d{4}|\d{2})|[a-z]{3,9}\s\d{1,2},?\s\d{4})$/i;
const SHORT = /^(\d{1,2}[-/]\d{1,2}|\d{1,2}[-/\s]?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)$/i;

/** items: [{ s, x, y, w, h, p }] (y grows downwards, p = page) -> lines of words, top to bottom. */
export function toLines(items) {
  const words = [];
  for (const it of items) {
    const s = clean(it.s); if (!s.trim()) continue;
    const u = it.w / Math.max(1, s.length);   // a word's place inside a longer piece of text is estimated from its letters
    for (const m of s.matchAll(/\S+/g)) words.push({ s: m[0], x: it.x + m.index * u, r: it.x + (m.index + m[0].length) * u, y: it.y, h: it.h || 9, p: it.p });
  }
  words.sort((a, b) => a.p - b.p || a.y - b.y || a.x - b.x);
  const lines = [];
  for (const w of words) { const l = lines.at(-1); if (l && l.p === w.p && Math.abs(l.y - w.y) < Math.max(2, .35 * Math.min(l.h, w.h))) l.w.push(w); else lines.push({ p: w.p, y: w.y, h: w.h, w: [w] }); }
  for (const l of lines) {
    l.w.sort((a, b) => a.x - b.x); const out = [];
    for (const w of l.w) { const q = out.at(-1); if (q && w.x - q.r < .12 * w.h) { q.s += w.s; q.r = Math.max(q.r, w.r); } else out.push({ ...w }); }   // some files store every letter alone
    l.w = out; l.t = out.map(w => w.s).join(' ');
  }
  return lines;
}
// words -> heading cells: a gap wider than a letter or so starts a new cell
const cellsOf = ws => { const c = []; for (const w of ws) { const q = c.at(-1); if (q && w.x - q.r < .8 * w.h) { q.s += ' ' + w.s; q.r = Math.max(q.r, w.r); } else c.push({ s: w.s, x: w.x, r: w.r }); } return c; };
function heading(lines, i) {
  let best = null, cells = [];
  for (let k = 0; k < 3 && lines[i + k] && lines[i + k].p === lines[i].p && (!k || lines[i + k].y - lines[i + k - 1].y < 2.2 * lines[i].h) && !lines[i + k].w.some(w => MONEY.test(w.s)); k++) {
    for (const c of cellsOf(lines[i + k].w)) { const o = cells.find(q => Math.min(q.r, c.r) - Math.max(q.x, c.x) > 0); if (o) { o.s += ' ' + c.s; o.x = Math.min(o.x, c.x); o.r = Math.max(o.r, c.r); } else cells.push({ ...c }); }
    cells.sort((a, b) => a.x - b.x);
    const m = findColumns([cells.map(c => c.s)]); if (!m) continue;
    const n = ['date', 'desc', 'amount', 'out', 'in', 'bal', 'kind'].filter(f => m[f] >= 0).length;
    if (!best || n > best.n) best = { n, end: i + k, m, cells: cells.map(c => ({ ...c })) };
  }
  return best;
}
// The dates a line starts with (transaction date, then maybe the posting date), wherever the date column is.
function dateAt(ws, from) {
  for (let n = 3; n > 0; n--) { const q = ws.slice(from, from + n); if (q.length < n) continue; const s = q.map(w => w.s).join(' '); if (FULL.test(s) && (toDate(s) || toDate(s, true))) return { s, n }; if (SHORT.test(s)) return { s, n, short: true }; }
  return null;
}
const near = (w, c) => Math.min(Math.abs(w.x - c.x), Math.abs(w.r - c.r), Math.abs((w.x + w.r) / 2 - (c.x + c.r) / 2));

/** -> { rows, checked, off } or null. rows: a table with a heading row. checked: lines the balance proves. off: lines it contradicts. */
export function pdfTable(items, now = new Date().toISOString().slice(0, 10)) {
  const lines = toLines(items), tx = []; let H = null, hp = -1, opening = null, skip = -1;
  const full = lines.flatMap(l => l.w.map((_, i) => dateAt(l.w, i)).filter(d => d && !d.short).map(d => toDate(d.s))).filter(d => d && d <= now).sort(), last = full.at(-1) || now;
  const year = s => { const t = s.replace(/^(\d{1,2})[-/](\d{1,2})$/, '$1/$2/'); for (const y of [+last.slice(0, 4), +last.slice(0, 4) - 1]) { const d = toDate(t.endsWith('/') ? t + y : t + ' ' + y); if (d && d <= last) return d; } return null; };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; if (i <= skip) continue;
    const h = heading(lines, i); if (h && (!H || h.n >= H.n || l.p !== hp)) { H = h; hp = l.p; skip = h.end; continue; }
    // amounts, each with its CR / DR mark if that is a word of its own
    const used = new Set(), money = [];
    l.w.forEach((w, j) => { if (!MONEY.test(w.s)) return; const c = { s: w.s, x: w.x, r: w.r, j }; used.add(j); const a = l.w[j + 1], b = l.w[j - 1];
      if (a && MARK.test(a.s) && a.x - w.r < 1.2 * w.h) { c.s += a.s === '+' ? '+' : /^[-−]$/.test(a.s) ? '-' : ' ' + a.s; used.add(j + 1); }
      if (b && CUR.test(b.s) && w.x - b.r < 1.2 * w.h) { used.add(j - 1); c.cur = b.s; if (l.w[j - 2] && /^[-−]$/.test(l.w[j - 2].s)) { c.s = '-' + c.s; used.add(j - 2); } } else if (b && /^[-−]$/.test(b.s) && w.x - b.r < .8 * w.h) { c.s = '-' + c.s; used.add(j - 1); }
      money.push(c); });
    if (OPENING.test(l.t) && money.length) { if (opening === null) opening = toAmount(money.at(-1).s); continue; }
    if (SUMMARY.test(l.t) && money.length) continue;
    const dc = H && H.m.date >= 0 ? H.cells[H.m.date] : null;
    let at = -1, d = null; for (let j = 0; j < l.w.length && at < 0; j++) { if (j > 1 && !(dc && near(l.w[j], dc) < 12)) continue; d = dateAt(l.w, j); if (d) at = j; }   // a serial number may come first; Arabic tables have the date on the right
    if (d && money.length) {
      const drop = new Set(); for (let k = 0; k < d.n; k++) drop.add(at + k);
      const d2 = dateAt(l.w, at + d.n); if (d2) for (let k = 0; k < d2.n; k++) drop.add(at + d.n + k);
      if (at === 1 && /^\d{1,4}$/.test(l.w[0].s)) drop.add(0);
      const date = d.short ? year(d.s) : d.s; if (!date) continue;
      const v = { out: null, in: null, amount: null, bal: null, kind: '' }; let list = money;
      if (H) {
        const role = {}; for (const k of ['out', 'in', 'amount', 'bal', 'desc', 'date']) if (H.m[k] >= 0) role[H.m[k]] = k;
        list = []; const loose = [];
        for (const c of money) { const k = H.cells.map((q, n) => [near(c, q), n]).sort((a, b) => a[0] - b[0])[0], r = role[k[1]]; c.d = k[0]; if (['out', 'in', 'amount', 'bal'].includes(r)) { if (!v[r] || c.d < v[r].d) v[r] = c; list.push(c); } else loose.push(c); }
        if (v.out && v.in && toAmount(v.out.s).n && toAmount(v.in.s).n) v[v.out.d > v.in.d ? 'out' : 'in'] = null;   // one of them was a number inside the description
        if (!v.out && !v.in && !v.amount && loose.length) { v.amount = loose.at(-1); list.push(v.amount); }
        for (const c of loose) if (c !== v.amount) { used.delete(c.j); }
        if (H.m.kind >= 0) { const q = H.cells[H.m.kind]; l.w.forEach((w, j) => { if (!used.has(j) && !drop.has(j) && /^(cr|dr|credit|debit|c|d)$/i.test(w.s) && near(w, q) < 14) { v.kind = w.s; used.add(j); } }); }
      }
      const desc = l.w.filter((_, j) => !used.has(j) && !drop.has(j)).map(w => w.s).join(' ');
      tx.push({ date, desc, v, money: list, hd: !!H, l, more: [], i });
    } else if (!money.length && !d && l.w.length) tx.length && (l.p === tx.at(-1).l.p) ? tx.at(-1).more.push(l) : 0;
  }
  if (!tx.length) return null;
  // Longer descriptions run over the next lines, or sit around the date line when the table centres its text.
  const top = tx.filter(t => t.desc).length >= tx.length / 2;
  const add = (t, l, before) => { if (!JUNK.test(l.t) && t.extra < 2) { t.desc = before ? l.t + ' ' + t.desc : t.desc + ' ' + l.t; t.extra++; } };
  tx.forEach(t => { t.extra = 0; });
  tx.forEach((t, k) => { let y = t.l.y; for (const l of t.more) { const nx = tx[k + 1]; if (!top && nx && nx.l.p === l.p && nx.l.y - l.y < l.y - t.l.y && nx.l.y - l.y < 2 * l.h) add(nx, l, true); else if (l.y - y < 1.9 * l.h) { add(t, l); y = l.y; } else break; } });
  // Without a heading: the last number is the balance if the numbers add up, or if the page speaks of a balance.
  const num = c => { const a = c && toAmount(c.s); return a ? a.n * (a.sign < 0 ? -1 : 1) : null; }, two = tx.filter(t => !t.hd && t.money.length > 1).length, free = tx.filter(t => !t.hd).length;
  const hasBal = free && two >= .7 * free && lines.some(l => COL.bal.test(l.t));
  for (const t of tx) if (!t.hd) { const m = t.money; if (m.length > 1 && hasBal) { t.v.bal = m.at(-1); t.v.amount = m.at(-2); } else t.v.amount = m.at(-1); }
  // The balance chain, oldest first or newest first
  for (const t of tx) { const c = t.v.out && num(t.v.out) ? t.v.out : t.v.in && num(t.v.in) ? t.v.in : t.v.amount; t.c = c; t.n = c ? Math.abs(num(c)) : 0; t.b = num(t.v.bal); }
  const ok = (a, b) => Math.abs(a - b) < .006, step = (t, prev) => (prev == null || t.b == null || !t.n ? 0 : ok(t.b - prev, t.n) ? 1 : ok(prev - t.b, t.n) ? -1 : 0);
  const op = opening ? opening.n * (opening.sign < 0 ? -1 : 1) : null, fwd = tx.map((t, k) => step(t, k ? tx[k - 1].b : op)), back = tx.map((t, k) => step(t, k < tx.length - 1 ? tx[k + 1].b : op));
  const cnt = a => a.filter(Boolean).length, dir = cnt(back) > cnt(fwd) ? back : fwd, can = tx.filter((t, k) => t.b != null && (dir === fwd ? (k ? tx[k - 1].b : op) : k < tx.length - 1 ? tx[k + 1].b : op) != null).length;
  const trust = cnt(dir) >= 2 || (cnt(dir) === 1 && can === 1); let checked = 0, off = 0; const signs = [];
  tx.forEach((t, k) => { const s = trust ? dir[k] : 0; if (s) checked++; else if (trust && t.b != null && (dir === fwd ? k > 0 || op != null : k < tx.length - 1 || op != null)) off++;
    const a = t.c ? toAmount(t.c.s) : null, kd = /^c/i.test(t.v.kind) ? 1 : /^d/i.test(t.v.kind) ? -1 : 0;
    signs.push(s || (t.c === t.v.out && t.c ? -1 : t.c === t.v.in && t.c ? 1 : kd || (a && a.sign) || 0)); });
  const neg = tx.some((t, k) => signs[k] < 0 && !dir[k] && t.c === t.v.amount && t.c && toAmount(t.c.s).sign < 0), known = signs.every(Boolean);
  const body = tx.map((t, k) => { const s = signs[k] || (neg ? 1 : 0), n = t.n.toFixed(t.n * 100 % 1 > 1e-6 ? 3 : 2), b = t.b == null ? '' : t.b.toFixed(2); return known || trust ? [t.date, t.desc.trim(), s > 0 ? '' : n, s > 0 ? n : '', b] : [t.date, t.desc.trim(), s > 0 ? n + ' CR' : s < 0 ? '-' + n : n, b]; });
  return { rows: [known || trust ? ['Date', 'Description', 'Debit', 'Credit', 'Balance'] : ['Date', 'Description', 'Amount', 'Balance'], ...body], checked, off };
}

/** The words of an opened PDF (pdf.js document) with their places. */
export async function pdfItems(pdf, lib) {
  const out = [];
  for (let p = 1; p <= Math.min(pdf.numPages, 80); p++) {
    const pg = await pdf.getPage(p), v = pg.getViewport({ scale: 1 }), c = await pg.getTextContent();
    for (const it of c.items) if (it.str && it.str.trim()) { const m = lib.Util.transform(v.transform, it.transform); out.push({ s: it.str, x: m[4], y: m[5], w: it.width, h: Math.hypot(m[2], m[3]) || it.height || 9, p }); }
  }
  return out;
}
