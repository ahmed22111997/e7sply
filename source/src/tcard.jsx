// The Tabby Card tab: limit, bill, payments and purchases. Loaded when opened.
import React, { useContext, useMemo, useState } from 'react';
import { Ctx, Ico3, Bar, Modal, IconBtn, Empty } from './ui.jsx';
import { today } from './core.js';
import { uid } from './parse.js';
import { locale } from './currency.js';
import { cardState } from './tcard.js';
import { tcardText } from './tcard-strings.js';

function Setup({ L, card, onSave, onCancel, onRemove }) {
  const [f, setF] = useState(card ? { limit: card.limit, bill: card.bill, due: card.due } : { limit: '', bill: '', due: '', open: '' });
  const s = k => e => setF({ ...f, [k]: e.target.value });
  const ok = +f.limit > 0 && +f.bill > 0 && +f.due > 0;
  const day = k => <select id={'tc' + k} value={f[k]} onChange={s(k)}><option value="">—</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{L.days} {i + 1}</option>)}</select>;
  const go = () => onSave({ limit: +f.limit, bill: +f.bill, due: +f.due, ...(card ? {} : { open: Math.max(0, +f.open || 0), since: today(), at: Date.now(), pays: [] }) });
  return <div className="grid">
    <div><label className="mut rl" htmlFor="tclimit">{L.limit}</label><input id="tclimit" type="number" min="0" inputMode="decimal" value={f.limit} onChange={s('limit')} /></div>
    <div className="row"><div><label className="mut rl" htmlFor="tcbill">{L.bill}</label>{day('bill')}</div><div><label className="mut rl" htmlFor="tcdue">{L.due}</label>{day('due')}</div></div>
    {!card && <div><label className="mut rl" htmlFor="tcopen">{L.open}</label><input id="tcopen" type="number" min="0" inputMode="decimal" placeholder="0" value={f.open} onChange={s('open')} /><small className="mut">{L.openHint}</small></div>}
    <button className="btn" disabled={!ok} onClick={go}>{L.save}</button>
    {card && <><button className="btn sec" onClick={onRemove}><Ico3 n="wastebasket" s={20} /> {L.remove}</button><button className="btn sec" onClick={onCancel}>{onCancel.label}</button></>}</div>;
}

function Pay({ L, st, amount, onSave, onClose }) {
  const ws = st.wallets || [], [a, setA] = useState(amount > 0 ? String(amount) : ''), [d, setD] = useState(today()), [w, setW] = useState(st.defWallet || (ws[0] && ws[0].id) || '');
  const ok = +a > 0 && /^\d{4}-\d\d-\d\d$/.test(d);
  return <Modal onClose={onClose}><h3>{L.payTitle}</h3><p className="mut" style={{ marginTop: 0 }}>{L.payHint}</p><div className="grid">
    <div><label className="mut rl" htmlFor="tcpay">{L.payAmt}</label><input id="tcpay" type="number" min="0" step="0.01" inputMode="decimal" value={a} onChange={e => setA(e.target.value)} /></div>
    <div className="row"><input type="date" aria-label="date" max={today()} value={d} onChange={e => setD(e.target.value)} />{ws.length > 0 && <select aria-label={L.payFrom} value={w} onChange={e => setW(e.target.value)}>{ws.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}</div>
    <button className="btn" disabled={!ok} onClick={() => onSave({ id: uid(), a: Math.round(+a * 100) / 100, date: d, ...(w ? { w } : {}) })}>{L.save}</button></div></Modal>;
}

export default function TabbyCard() {
  const { t, st, setSt, live, money, saveTx, notify, lang } = useContext(Ctx), L = useMemo(() => tcardText(lang), [lang]);
  const c = st.tcard, [edit, setEdit] = useState(false), [pay, setPay] = useState(false), [rm, setRm] = useState(false), [all, setAll] = useState(false);
  const S = useMemo(() => cardState(c, live), [c, live]);
  const put = v => setSt({ ...st, tcard: v });
  const day = d => new Date(d + 'T00:00:00').toLocaleDateString(locale(lang), { day: 'numeric', month: 'short' });
  const fill = (s, b) => s.replace('{c}', day(b.close)).replace('{d}', day(b.due));
  if (!c || !S) return <div className="card"><h3 style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Ico3 n="credit-card" s={34} /> {t('p_Tabby Card')}</h3><p className="mut" style={{ marginTop: 0 }}>{L.intro}</p><Setup L={L} onSave={put} /></div>;
  const buys = [...S.buys].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0)), pays = [...(c.pays || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const cancel = Object.assign(() => setEdit(false), { label: t('cancel') });
  return <div>
    <div className="hero"><div className="hero-top"><div><small>{L.free}</small><b className="big">{money(S.free)}</b></div><Ico3 n="credit-card" s={60} /></div>
      <Bar pct={Math.max(0, S.used / c.limit * 100)} /><div className="hero-foot"><span>{L.used} {money(Math.max(0, S.used))}</span><span>{L.limit} <b>{money(c.limit)}</b></span></div>
      {S.free < 0 && <div className="hero-fc bad">{L.over}</div>}</div>
    <div className="grid two" style={{ margin: '14px 0' }}>
      <div className="card"><small className="mut">{L.billNow}</small>{S.bill ? <><b className="tcb">{money(S.owedNow)}</b><div className={S.bill.due < today() ? 'tclate' : 'mut'}>{fill(S.bill.due < today() ? L.late : L.payBy, S.bill)}</div></> : <div style={{ margin: '8px 0' }}>{L.noBill}</div>}
        {S.used > 0 && <button className="btn" style={{ marginTop: 10 }} onClick={() => setPay(true)}>{L.payBtn}</button>}</div>
      <div className="card"><small className="mut">{L.next}</small>{S.next ? <><b className="tcb">{money(S.next.left)}</b><div className="mut">{fill(L.closes, S.next)}</div></> : <div style={{ margin: '8px 0' }}>{L.nextNone}</div>}</div></div>
    <div className="card" style={{ marginBottom: 14 }}><h3>{L.buys}</h3>{buys.length === 0 ? <Empty txt={L.noBuys} icon="shopping-bags" /> : <div className="fxlist">{(all ? buys : buys.slice(0, 6)).map(x => <div key={x.id} className="rlog"><div className="rlog-t"><b>{x.name}</b><small className="mut">{day(x.date)}{x.tsplit > 1 ? ' · ' + L.inFour : ''}</small></div>
      <div className="rlog-a"><b>{money(x.amount)}</b></div><button className="btn sec sm" onClick={() => saveTx([{ ...x, tsplit: x.tsplit > 1 ? 0 : 4 }])}>{x.tsplit > 1 ? L.unsplit : L.split}</button></div>)}</div>}
      {!all && buys.length > 6 && <button className="btn sec" style={{ marginTop: 10 }} onClick={() => setAll(true)}>{t('showMore')}</button>}
      <p className="mut" style={{ fontSize: 13, marginBottom: 0 }}>{L.howto}</p></div>
    {pays.length > 0 && <div className="card" style={{ marginBottom: 14 }}><h3>{L.pays}</h3><div className="fxlist">{pays.map(p => <div key={p.id} className="rlog"><div className="rlog-t">{day(p.date)}</div><b>{money(p.a)}</b><IconBtn label={t('del')} onClick={() => put({ ...c, pays: c.pays.filter(x => x.id !== p.id) })}><Ico3 n="wastebasket" s={20} /></IconBtn></div>)}</div></div>}
    <button className="btn sec" onClick={() => setEdit(true)}><Ico3 n="gear" s={20} /> {L.edit}</button>
    {edit && <Modal onClose={cancel}><h3>{L.edit}</h3><Setup L={L} card={c} onSave={v => { put({ ...c, ...v }); setEdit(false); }} onCancel={cancel} onRemove={() => { setEdit(false); setRm(true); }} /></Modal>}
    {rm && <Modal onClose={() => setRm(false)}><h3>{L.remove}</h3><p className="mut">{L.removeMsg}</p><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setRm(false)}>{t('cancel')}</button><button className="btn red" onClick={() => { put(null); setRm(false); }}>{L.remove}</button></div></Modal>}
    {pay && <Pay L={L} st={st} amount={S.owedNow || S.used} onClose={() => setPay(false)} onSave={p => { put({ ...c, pays: [...(c.pays || []), p] }); setPay(false); notify(L.paidMsg); }} />}</div>;
}
