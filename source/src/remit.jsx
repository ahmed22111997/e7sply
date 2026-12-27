// "Send home": calculator, offer comparison, transfer log and a monthly reminder. Loaded when opened.
import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Plus, X, Trash2, Check } from 'lucide-react';
import { Ctx, Ico3, PageHead, Modal, IconBtn, Empty } from './ui.jsx';
import { today } from './core.js';
import { uid } from './parse.js';
import { CURS, curName, getRates, convert, moneyFmt, locale } from './currency.js';
import { compareOffers, remitLog } from './remit.js';
import { remitText } from './remit-strings.js';

const CAT = 'Family Transfers';
const blank = () => ({ n: '', rate: '', fee: '' });

function LogForm({ L, base, init, people, onSave, onClose }) {
  const [f, setF] = useState(init);
  const s = k => e => setF({ ...f, [k]: e.target.value });
  const ok = f.to.trim() && +f.paid > 0 && /^\d{4}-\d\d-\d\d$/.test(f.date);
  return <Modal onClose={onClose}><h3>{L.logTitle}</h3><div className="grid">
    <div><label className="mut rl" htmlFor="rwho">{L.who}</label><input id="rwho" list="rpeople" maxLength={60} value={f.to} onChange={s('to')} /><datalist id="rpeople">{people.map(p => <option key={p} value={p} />)}</datalist></div>
    <div><label className="mut rl" htmlFor="rpaid">{L.paid}</label><input id="rpaid" type="number" min="0" step="0.01" inputMode="decimal" value={f.paid} onChange={s('paid')} /></div>
    <div><label className="mut rl" htmlFor="rgot">{L.got}</label><input id="rgot" type="number" min="0" step="0.01" inputMode="decimal" value={f.got} onChange={s('got')} /></div>
    <div className="row"><input aria-label={L.co} placeholder={L.co} maxLength={60} value={f.co} onChange={s('co')} /><input type="date" aria-label="date" value={f.date} onChange={s('date')} /></div>
    <button className="btn" disabled={!ok} onClick={() => onSave(f)}><Check size={16} /> {L.save}</button></div></Modal>;
}

export default function RemitPage() {
  const { t, st, setSt, live, lang, saveTx, delTx, notify, go } = useContext(Ctx);
  const base = st.cur || 'AED', r0 = st.remit || {};
  const L0 = useMemo(() => remitText(lang), [lang]);
  const [amt, setAmt] = useState(r0.amt || '1000');
  const [cur, setCur] = useState(r0.cur && r0.cur !== base ? r0.cur : base === 'EGP' ? 'AED' : 'EGP');
  const [offers, setOffers] = useState(r0.offers && r0.offers.length ? r0.offers : [blank(), blank()]);
  const [r, setR] = useState(null), [busy, setBusy] = useState(true), [log, setLog] = useState(null), [all, setAll] = useState(false);
  useEffect(() => { let on = true; getRates().then(v => { if (on) { setR(v); setBusy(false); } }); return () => { on = false; }; }, []);

  const fill = s => s.replace('{a}', base).replace('{b}', cur);
  const L = useMemo(() => Object.fromEntries(Object.entries(L0).map(([k, v]) => [k, fill(v)])), [L0, base, cur]);
  const f = (n, c) => moneyFmt(lang, c).format(n);
  const a = Math.max(0, +amt || 0), mid = convert(r && r.rates, 1, base, cur);
  const res = compareOffers(a, mid, offers), good = res.filter(x => !x.inv), best = good.length > 1 ? good[0] : null, by = Object.fromEntries(res.map(x => [x.i, x]));
  const year = today().slice(0, 4), H = useMemo(() => remitLog(live, year), [live, year]);
  const names = [...new Set(H.all.map(x => x.remit.to).filter(Boolean))].slice(0, 20);

  const now = () => ({ ...(st.remit || {}), amt, cur, offers });
  const keep = p => { const v = { ...now(), ...p }; if (JSON.stringify(v) !== JSON.stringify(st.remit || {})) setSt({ ...st, remit: v }); };
  const setO = (i, k) => e => setOffers(offers.map((o, j) => (j === i ? { ...o, [k]: e.target.value } : o)));
  const drop = i => { const v = offers.filter((_, j) => j !== i), n = v.length ? v : [blank()]; setOffers(n); keep({ offers: n }); };
  const open = o => setLog({ to: names[0] || '', paid: a ? String(a) : '', got: o ? o.got.toFixed(2) : '', co: o ? o.n : '', date: today() });
  const save = v => {
    if (!st.cats.some(c => c.n === CAT)) setSt({ ...st, remit: now(), cats: [...st.cats, { n: CAT, b: 0 }] });
    const to = v.to.trim(), co = v.co.trim(), ws = st.wallets || [];
    saveTx([{ id: uid(), type: 'expense', name: to, amount: Math.round(+v.paid * 100) / 100, qty: '', cat: CAT, date: v.date, note: co, pay: 'Bank transfer', ...(ws.length ? { wallet: st.defWallet || ws[0].id } : {}), remit: { to, cur, got: +v.got > 0 ? +v.got : null, co } }]);
    setLog(null); notify(L.saved);
  };
  const opts = CURS.filter(c => c !== base).map(c => <option key={c} value={c}>{c} · {curName(c, lang)}</option>);
  const day = +r0.day || 0;

  return <div><PageHead icon="money-with-wings" title={t('remit')} sub={L.sub} />
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="row"><div><label className="mut rl" htmlFor="ramt">{L.amt}</label><input id="ramt" type="number" min="0" inputMode="decimal" value={amt} onChange={e => setAmt(e.target.value)} onBlur={() => keep()} /></div>
        <div><label className="mut rl" htmlFor="rcur">{L.cur}</label><select id="rcur" value={cur} onChange={e => { const o = offers.map(x => ({ ...x, rate: '' })); setCur(e.target.value); setOffers(o); keep({ cur: e.target.value, offers: o }); }}>{opts}</select></div></div>
      <div className="fxres"><small>{L.get}</small><b>{mid != null ? f(a * mid, cur) : busy ? '…' : '—'}</b>{mid != null && <span dir="ltr">1 {base} = {mid.toLocaleString('en', { maximumFractionDigits: mid < 1 ? 6 : 4 })} {cur}</span>}</div>
      <p className="mut" style={{ fontSize: 12.5, margin: '10px 0 0' }}>{mid == null && !busy ? L.noRate : <>{L.mid} <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">Rates By Exchange Rate API</a></>}</p></div>

    <div className="card" style={{ marginBottom: 14 }}><h3>{L.compare}</h3><p className="mut" style={{ fontSize: 13, marginTop: 0 }}>{L.compareHint}</p>
      {offers.map((o, i) => { const x = by[i], top = best && best.i === i; return <div key={i} className={'offer' + (top ? ' top' : '')}>
        <div className="offer-in"><label className="ol"><small className="mut">{L.co}</small><input maxLength={60} value={o.n} onChange={setO(i, 'n')} onBlur={() => keep()} /></label>
          <label className="ol"><small className="mut">{L.rate}</small><input type="number" min="0" step="any" inputMode="decimal" value={o.rate} onChange={setO(i, 'rate')} onBlur={() => keep()} /></label>
          <label className="ol"><small className="mut">{L.fee}</small><input type="number" min="0" step="any" inputMode="decimal" value={o.fee} onChange={setO(i, 'fee')} onBlur={() => keep()} /></label>
          <IconBtn label={L.remove} onClick={() => drop(i)}><X size={16} /></IconBtn></div>
        {x && (x.inv ? <div className="alert w" style={{ margin: '10px 0 0' }}>{L.inv}</div> : <div className="offer-out"><div><small className="mut">{L.arrives}</small><b>{f(x.got, cur)}</b>
          {x.loss != null && <small className="mut">{(x.loss >= 0 ? L.loss : L.gain).replace('{x}', f(Math.abs(x.loss), base))}</small>}
          {x.odd && <small className="bad">{L.odd}</small>}
          {top && good[0].got > good[good.length - 1].got && <small className="good">{L.more.replace('{x}', f(good[0].got - good[good.length - 1].got, cur))}</small>}</div>
          {top && <span className="tag">{L.best}</span>}
          <button className="btn sec" onClick={() => open(x)}>{L.logThis}</button></div>)}</div>; })}
      {offers.length < 8 && <button className="btn sec" onClick={() => setOffers([...offers, blank()])}><Plus size={16} /> {L.add}</button>}
      <p className="mut" style={{ fontSize: 12.5, marginBottom: 0 }}>{L.only}</p></div>

    <div className="card" style={{ marginBottom: 14 }}><div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><h3 style={{ margin: 0 }}>{L.hist}</h3><button className="btn" style={{ flex: '0 0 auto' }} onClick={() => open(null)}><Plus size={16} /> {L.log}</button></div>
      {H.all.length === 0 ? <Empty txt={L.none} icon="money-with-wings" /> : <>
        <div className="fxres" style={{ marginTop: 0 }}><small>{L.year.replace('{y}', year)}</small><b>{f(H.total, base)}</b><span>{L.times.replace('{n}', H.count)}</span></div>
        {H.people.length > 1 && <div className="rpeople">{H.people.map(([n, v]) => <span key={n}>{n} <b>{f(v, base)}</b></span>)}</div>}
        <div className="fxlist" style={{ marginTop: 12 }}>{(all ? H.all : H.all.slice(0, 6)).map(x => <div key={x.id} className="rlog"><Ico3 n="money-with-wings" s={28} />
          <div className="rlog-t"><b>{x.remit.to || x.name}</b><small className="mut">{new Date(x.date + 'T00:00:00').toLocaleDateString(locale(lang), { dateStyle: 'medium' })}{x.remit.co ? ' · ' + x.remit.co : ''}</small></div>
          <div className="rlog-a"><b>{f(x.amount, base)}</b>{x.remit.got > 0 && <small className="mut">{f(x.remit.got, x.remit.cur)}</small>}</div>
          <IconBtn label={t('del')} onClick={() => delTx(x)}><Trash2 size={16} /></IconBtn></div>)}</div>
        {!all && H.all.length > 6 && <button className="btn sec" style={{ marginTop: 10 }} onClick={() => setAll(true)}>{t('showMore')}</button>}</>}</div>

    <div className="card"><h3 style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Ico3 n="bell" s={26} /> {L.remind}</h3><p className="mut" style={{ fontSize: 13, marginTop: 0 }}>{L.remindHint}</p>
      <select aria-label={L.remind} value={day} onChange={e => keep({ day: +e.target.value })}><option value={0}>{L.off}</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{L.day.replace('{d}', i + 1)}</option>)}</select>
      {day > 0 && !st.notify && <div className="alert w" style={{ margin: '10px 0 0' }}>{L.notifOff} <button className="btn sec" style={{ marginTop: 8 }} onClick={() => go('settings')}>{L.openSet}</button></div>}</div>
    {log && <LogForm L={L} base={base} init={log} people={names} onSave={save} onClose={() => setLog(null)} />}</div>;
}
