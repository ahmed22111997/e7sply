// Weekly / monthly PDF report. Loaded only when opened (its own chunk).
// Renders an A4 page (794 x 1123 CSS px) with the app's 3D icons, turns it into a JPEG with
// html-to-image and wraps it in a one-page PDF (report.js). Everything happens on the device.
import { cyc } from './core.js';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { toJpeg } from 'html-to-image';
import { reportRange, reportData, jpegToPdf } from './report.js';
import { RS } from './report-strings.js';
import { locale } from './currency.js';
import { SITE } from '../site.mjs';
const HOST = SITE.replace(/^https?:\/\/|\/$/g, '');

const ICON = { 'Groceries': 'shopping-cart', 'Fish & Seafood': 'fish', 'Vegetables & Fruits': 'red-apple', 'Restaurants & Takeaway': 'hamburger', 'Transportation': 'automobile', 'Housing': 'house', 'Utilities': 'light-bulb', 'Shopping': 'shopping-bags', 'Healthcare': 'pill', 'Entertainment': 'clapper-board', 'Tabby Installments': 'credit-card', 'Family Transfers': 'money-with-wings', 'Other': 'package' };
const I = ({ n, s = 28, style }) => <img src={'icons/3d/' + n + '.webp'} width={s} height={s} alt="" style={style} />;

const CSS = `
.rp{width:794px;height:1123px;box-sizing:border-box;padding:34px 38px 26px;background:#F5F6FA;color:#14213D;font-family:'IBM Plex Sans Arabic',system-ui,'Segoe UI',sans-serif;position:relative;overflow:hidden;display:flex;flex-direction:column;gap:16px}
.rp *{box-sizing:border-box}
.rp>*{flex-shrink:0}
.rp img{max-width:none}
.rp .h{position:relative;border-radius:26px;padding:24px 28px;color:#fff;overflow:hidden;background:radial-gradient(circle at 85% 10%,#2C4A9A 0%,#1B2E66 38%,#0E1B3D 80%);box-shadow:0 18px 40px rgba(14,27,61,.28),inset 0 1px 0 rgba(255,255,255,.12)}
.rp .h:after{content:'';position:absolute;inset:auto -60px -90px auto;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(240,169,58,.35),transparent 70%)}
.rp .brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:20px}.rp .brand b{color:#F0A93A}.rp .brand img{border-radius:10px}
.rp .h h1{margin:14px 0 2px;font-size:34px;letter-spacing:-.5px;line-height:1.15}
.rp .h p{margin:0;color:#B9C4E4;font-size:15px}
.rp .h .big{position:absolute;inset-inline-end:26px;top:22px;filter:drop-shadow(0 12px 18px rgba(0,0,0,.35));z-index:1}
.rp .k{display:grid;grid-template-columns:1.35fr 1fr 1fr 1fr;gap:12px}
.rp .t{background:#fff;border-radius:20px;padding:14px 16px;box-shadow:0 10px 24px rgba(14,27,61,.08),0 1px 0 rgba(14,27,61,.04);position:relative;overflow:hidden}
.rp .t:before{content:'';position:absolute;inset:0 0 auto 0;height:4px;background:linear-gradient(90deg,#F6C46B,#E0982B)}
.rp .t small{display:block;color:#6B7385;font-size:12.5px;font-weight:600;padding-inline-end:34px;line-height:1.3;min-height:33px}
.rp .t b{display:block;font-size:22px;letter-spacing:-.3px;margin-top:4px;white-space:nowrap}
.rp .t.main{background:linear-gradient(135deg,#FFF6E6,#fff 70%)}.rp .t.main b{font-size:27px}
.rp .t img{position:absolute;inset-inline-end:10px;top:12px;opacity:.95}
.rp .t .up{color:#D64550}.rp .t .down{color:#1E9E73}
.rp .c2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.rp .cd{background:#fff;border-radius:22px;padding:16px 18px;box-shadow:0 10px 24px rgba(14,27,61,.07)}
.rp h2{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:16px}
.rp .brs{display:flex;align-items:flex-end;gap:6px;height:150px;padding-top:16px}
.rp .br{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:0}
.rp .br i{display:block;width:100%;max-width:34px;border-radius:9px 9px 4px 4px;background:linear-gradient(180deg,#F6C46B,#E0982B);box-shadow:inset 0 -6px 10px rgba(150,90,0,.18),0 4px 10px rgba(224,152,43,.25);min-height:3px}
.rp .br.z i{background:#E7EAF2;box-shadow:none}.rp .br.f i{background:repeating-linear-gradient(45deg,#EEF0F6 0 4px,#F7F8FB 4px 8px);box-shadow:none}
.rp .br span{font-size:10.5px;color:#6B7385;margin-top:5px;white-space:nowrap}
.rp .br em{font-style:normal;font-size:10px;font-weight:700;color:#8A5A00;margin-bottom:3px;white-space:nowrap}
.rp .ct{display:flex;align-items:center;gap:10px;margin-bottom:9px}
.rp .ct .n{flex:1;min-width:0}.rp .ct .n div{display:flex;justify-content:space-between;font-size:13px;font-weight:600;gap:8px}
.rp .ct .n div span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rp .ct .n .tr{height:8px;border-radius:5px;background:#EEF0F6;margin-top:4px;overflow:hidden}.rp .ct .n .tr i{display:block;height:100%;border-radius:5px}
.rp .rr{display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px dashed #E4E7EF;font-size:13px}.rp .rr:last-child{border-bottom:0}
.rp .rr .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.rp .rr .dt{color:#6B7385;font-size:11.5px;white-space:nowrap}.rp .rr b{white-space:nowrap}
.rp .rg{display:flex;align-items:center;gap:14px;margin-bottom:10px}.rp .rg div small{display:block;color:#6B7385;font-size:12px}.rp .rg div b{font-size:17px}
.rp .nts{background:linear-gradient(135deg,#0E1B3D,#1B2E66);color:#fff;border-radius:22px;padding:16px 20px;box-shadow:0 14px 30px rgba(14,27,61,.22)}
.rp .nts h2{color:#F6C46B}.rp .nts ul{margin:0;padding-inline-start:20px;display:grid;gap:6px;font-size:14px;color:#E3E8F6}
.rp .em0{color:#8A93A8;font-size:13px;padding:10px 0}
.rp .f{margin-top:auto;display:flex;justify-content:space-between;align-items:center;color:#8A93A8;font-size:11.5px;border-top:1px solid #E4E7EF;padding-top:10px}.rp .f b{color:#E0982B}
.rpx-seg{display:flex;gap:6px;background:var(--bg);border:1px solid var(--bd);border-radius:14px;padding:4px;margin-bottom:12px}
.rpx-seg button{flex:1;border:0;background:none;color:var(--mut);font:inherit;font-size:13px;font-weight:600;padding:8px 6px;border-radius:10px;cursor:pointer}
.rpx-seg button.on{background:var(--card);color:var(--tx);box-shadow:var(--sh)}
.rpx-prev{overflow:hidden;border-radius:14px;box-shadow:0 8px 24px rgba(14,27,61,.18);margin:0 auto 14px}
`;

function Sheet({ d, r, L, lang, money, cn, catCol, email, dir }) {
  const loc = locale(lang);
  const df = (s, o) => new Date(s + 'T00:00:00').toLocaleDateString(loc, o);
  const range = df(r.from, { day: 'numeric', month: 'short' }) + ' – ' + df(r.kind === 'last' ? r.to : r.upto, { day: 'numeric', month: 'short', year: 'numeric' });
  const max = Math.max(1, ...d.days.map(x => x.amt));
  const many = d.days.length > 10;
  const ch = d.change, up = ch != null && ch > 0;
  const notes = [];
  if (ch != null && Math.abs(ch) >= 1) notes.push((up ? L.nMore : L.nLess)(Math.round(Math.abs(ch)), L.prevName[r.kind]));
  if (d.cats[0]) notes.push(L.nTop(cn(d.cats[0].c), money(d.cats[0].amt), Math.round(d.cats[0].pct)));
  if (d.peak) notes.push(L.nPeak(df(d.peak.d, { weekday: 'long', day: 'numeric', month: 'short' }), money(d.peak.amt)));
  if (d.noSpend) notes.push(L.nNoSpend(d.noSpend));
  if (d.budget) notes.push(L.nBudget(Math.round(d.budget.pct), d.budget.left));
  if (!notes.length) notes.push(L.nNone);
  const bp = d.budget ? Math.min(100, d.budget.pct) : 0, R = 30, C = 2 * Math.PI * R;
  return <div className="rp" dir={dir}>
    <div className="h">
      <div className="brand"><img src="icon-192.png" width="34" height="34" alt="" /><span>Spend<b>Wise</b></span></div>
      <I n="page-facing-up" s={92} style={{ position: 'absolute', insetInlineEnd: 26, top: 22, filter: 'drop-shadow(0 12px 18px rgba(0,0,0,.35))', zIndex: 1 }} />
      <h1>{L.title[r.kind]}</h1>
      <p>{range}{email ? ' · ' + email : ''}</p>
    </div>
    <div className="k">
      <div className="t main"><I n="money-bag" s={40} /><small>{L.spent}</small><b>{money(d.total)}</b></div>
      <div className="t"><I n={up ? 'chart-increasing' : 'chart-decreasing'} s={30} /><small>{L.vs[r.kind]}</small><b className={ch == null ? '' : up ? 'up' : 'down'}>{ch == null ? '—' : (up ? '▲ ' : '▼ ') + Math.round(Math.abs(ch)) + '%'}</b></div>
      <div className="t"><I n="calendar" s={30} /><small>{L.avg}</small><b>{money(d.avg)}</b></div>
      <div className="t"><I n="receipt" s={30} /><small>{L.count}</small><b>{d.count}</b></div>
    </div>
    <div className="c2">
      <div className="cd"><h2><I n="bar-chart" s={22} />{L.byDay}</h2>
        <div className="brs">{d.days.map(x => <div key={x.d} className={'br' + (x.future ? ' f' : !x.amt ? ' z' : '')}>
          {!many && x.amt > 0 && <em>{Math.round(x.amt)}</em>}
          <i style={{ height: (x.future ? 8 : Math.max(2, x.amt / max * 100)) + '%' }} />
          <span>{many ? (+x.d.slice(8) % 5 === 1 ? +x.d.slice(8) : '') : df(x.d, { weekday: 'short' })}</span></div>)}</div></div>
      <div className="cd"><h2><I n="shopping-bags" s={22} />{L.byCat}</h2>
        {d.cats.length ? d.cats.slice(0, 6).map(c => <div key={c.c} className="ct"><I n={ICON[c.c] || 'package'} s={30} />
          <div className="n"><div><span>{cn(c.c)}</span><span>{money(c.amt)} · {Math.round(c.pct)}%</span></div><div className="tr"><i style={{ width: Math.max(2, c.pct) + '%', background: catCol(c.c) }} /></div></div></div>)
          : <div className="em0">{L.noExp}</div>}</div>
    </div>
    <div className="c2">
      <div className="cd"><h2><I n="gem-stone" s={22} />{L.top}</h2>
        {d.top.length ? d.top.map(x => <div key={x.id} className="rr"><I n={ICON[x.cat] || 'package'} s={24} /><span className="nm" dir="auto">{x.name}</span><span className="dt">{df(x.date, { day: 'numeric', month: 'short' })}</span><b>{money(x.amount)}</b></div>)
          : <div className="em0">{L.noExp}</div>}</div>
      <div className="cd"><h2><I n="bell" s={22} />{d.budget ? L.budget : L.soon}</h2>
        {d.budget && <div className="rg"><svg width="76" height="76" viewBox="0 0 76 76"><circle cx="38" cy="38" r={R} fill="none" stroke="#EEF0F6" strokeWidth="10" />
          <circle cx="38" cy="38" r={R} fill="none" stroke={d.budget.pct >= 100 ? '#D64550' : d.budget.pct >= 90 ? '#E0982B' : '#1E9E73'} strokeWidth="10" strokeLinecap="round" strokeDasharray={(bp / 100 * C) + ' ' + C} transform="rotate(-90 38 38)" />
          <text x="38" y="43" textAnchor="middle" fontSize="15" fontWeight="700" fill="#14213D">{Math.round(d.budget.pct)}%</text></svg>
          <div><small>{L.used}</small><b>{money(d.budget.spent)}</b><small>{L.of} {money(d.budget.limit)} · {L.daysLeft(d.budget.left)}</small></div></div>}
        {d.budget && <h2 style={{ fontSize: 14, margin: '4px 0 6px' }}>{L.soon}</h2>}
        {d.soon.length ? d.soon.slice(0, d.budget ? 3 : 5).map((x, i) => <div key={i} className="rr"><I n={x.kind === 'tabby' ? 'credit-card' : 'repeat-button'} s={22} /><span className="nm" dir="auto">{x.name}</span><span className="dt">{df(x.date, { weekday: 'short', day: 'numeric' })}</span><b>{money(x.amount)}</b></div>)
          : <div className="em0">{L.noSoon}</div>}</div>
    </div>
    <div className="nts"><h2><I n="sparkles" s={22} />{L.notes}</h2><ul>{notes.slice(0, 5).map((n, i) => <li key={i}>{n}</li>)}</ul></div>
    <div className="f"><span>{L.made} <b>SpendWise</b> · {HOST}</span><span>{new Date().toLocaleString(loc, { dateStyle: 'medium', timeStyle: 'short' })}</span></div>
  </div>;
}

export default function WeeklyReport({ ctx, Modal, notify, initial = 'last' }) {
  const { t, lang, live, st, money, cn, catCol, user } = ctx;
  const L = { ...RS.en, ...(RS[lang] || {}) };
  const [kind, setKind] = useState(initial);
  const [busy, setBusy] = useState(false);
  const r = useMemo(() => reportRange(kind, cyc(st)), [kind, cyc(st)]);
  const d = useMemo(() => reportData(live, r, st), [live, r, st]);
  const ref = useRef(), box = useRef(); const [k, setK] = useState(0.4);
  useEffect(() => { const f = () => box.current && setK(Math.min(0.62, box.current.clientWidth / 794)); f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const name = 'SpendWise-' + (kind === 'month' ? 'month' : 'week') + '-' + r.from + '.pdf';

  const make = async () => {
    const node = ref.current;
    const opt = { pixelRatio: 2, quality: 0.92, backgroundColor: '#F5F6FA', width: 794, height: 1123, style: { transform: 'none' } };
    await document.fonts.ready;
    let url = await toJpeg(node, opt);
    if (/iphone|ipad|ipod|safari/i.test(navigator.userAgent) && !/chrome|android/i.test(navigator.userAgent)) url = await toJpeg(node, opt);   // Safari draws images only on the second pass
    const bytes = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
    return new File([jpegToPdf(bytes, 794 * 2, 1123 * 2, 'SpendWise ' + r.from)], name, { type: 'application/pdf' });
  };
  const run = async share => {
    setBusy(true);
    try {
      const f = await make();
      if (share && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: L.title[kind] }).catch(() => {}); }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    } catch (e) { console.error(e); notify(L.fail); }
    setBusy(false);
  };
  const canShare = typeof navigator.canShare === 'function';
  return <Modal onClose={ctx.onClose}><style>{CSS}</style>
    <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 0 }}><I n="page-facing-up" s={28} />{L.pdfTitle}</h3>
    <div className="rpx-seg" role="tablist">{['last', 'this', 'month'].map(x => <button key={x} role="tab" aria-selected={kind === x} className={kind === x ? 'on' : ''} onClick={() => setKind(x)}>{L.tab[x]}</button>)}</div>
    <div ref={box} style={{ width: '100%' }}>
      <div className="rpx-prev" dir="ltr" style={{ width: 794 * k, height: 1123 * k }}>
        <div style={{ transform: 'scale(' + k + ')', transformOrigin: '0 0', width: 794, height: 1123 }}>
          <div ref={ref}><Sheet d={d} r={r} L={L} lang={lang} money={money} cn={cn} catCol={catCol} email={user && user.email} dir={dir} /></div>
        </div></div></div>
    <div className="row" style={{ justifyContent: 'flex-end' }}>
      {canShare && <button className="btn sec" disabled={busy} onClick={() => run(true)}>{L.share}</button>}
      <button className="btn" disabled={busy} onClick={() => run(false)}>{busy ? L.making : L.download}</button></div>
  </Modal>;
}
