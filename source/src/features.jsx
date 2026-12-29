// Debts, wallets, challenges, app lock, feedback and crash reports.
import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { FingerprintPattern as Fingerprint, Delete } from 'lucide-react';   // keypad keys
import { guessIcon, CATPICK } from './icons.js';
import { NATIVE, bioReady, bioAsk, openUrl } from './native.js';
import { Ctx, Ico3, PageHead, Empty, Bar, Modal, IconBtn } from './ui.jsx';
import { uid } from './parse.js';
import { today, addDays } from './core.js';
import { walletBalances, debtSummary, debtLeft, challengeStatus, noSpendStreak } from './money-tools.js';
import { sb } from './cloud.js';

const daysTo = d => Math.round((new Date(d + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 864e5);

/* ======================= debts ======================= */
export function DebtsPage() {
  const { t, st, setSt, money, notify } = useContext(Ctx);
  const debts = st.debts || [];
  const blank = { dir: 'lent', name: '', amount: '', due: '', note: '' };
  const [f, setF] = useState(blank); const [pay, setPay] = useState(null); const [amt, setAmt] = useState(''); const [del, setDel] = useState(null); const [showDone, setShowDone] = useState(false);
  const sm = debtSummary(debts);
  const bad = !f.name.trim() || !(+f.amount > 0);
  const save = list => setSt({ ...st, debts: list });
  const add = () => { save([{ id: uid(), dir: f.dir, name: f.name.trim(), amount: +f.amount, paid: 0, date: today(), due: f.due || '', note: f.note.trim(), pays: [] }, ...debts]); setF({ ...blank, dir: f.dir }); notify(t('saved2')); };
  const upd = (id, fn) => save(debts.map(d => (d.id === id ? fn(d) : d)));
  const record = (d, v) => upd(d.id, x => { const paid = Math.min(+x.amount, Math.round(((+x.paid || 0) + v) * 100) / 100); return { ...x, paid, pays: [...(x.pays || []), { a: v, d: today() }], closed: paid >= +x.amount }; });
  const wa = d => { const msg = t(d.dir === 'lent' ? 'debtWaLent' : 'debtWaOwe').replace('{name}', d.name).replace('{a}', money(debtLeft(d))); openUrl('https://wa.me/?text=' + encodeURIComponent(msg)); };
  const open = debts.filter(d => !d.closed && debtLeft(d) > 0), done = debts.filter(d => d.closed || debtLeft(d) <= 0);
  const Item = ({ d }) => {
    const left = debtLeft(d), p = d.amount > 0 ? (d.paid || 0) / d.amount * 100 : 0, dn = d.due ? daysTo(d.due) : null, isDone = d.closed || left <= 0;
    return <div className={'card debt ' + d.dir}>
      <div className="row" style={{ alignItems: 'flex-start' }}><span className="itm" style={{ flex: 3, minWidth: 0 }}><Ico3 n={d.dir === 'lent' ? 'handshake' : 'money-with-wings'} s={34} /><span style={{ minWidth: 0 }}><b style={{ overflowWrap: 'anywhere' }}>{d.name}</b><small className="mut" style={{ display: 'block' }}>{t(d.dir === 'lent' ? 'debtLentTo' : 'debtOweTo')} · {d.date}</small></span></span>
        <b className={'amt ' + d.dir} style={{ flex: '0 0 auto' }}>{money(isDone ? d.amount : left)}</b><IconBtn label={t('del')} onClick={() => setDel(d)}><Ico3 n="wastebasket" s={22}/></IconBtn></div>
      {d.note && <p className="mut" style={{ margin: '6px 0 0', fontSize: 13 }}>{d.note}</p>}
      {!isDone && d.paid > 0 && <><div style={{ margin: '10px 0 4px' }}><Bar pct={p} /></div><small className="mut" style={{ display: 'block' }}>{money(d.paid)} / {money(d.amount)} {t('debtPaidSoFar')}</small></>}
      {!isDone && dn !== null && <div className={'pill ' + (dn < 0 ? 'b' : dn <= 2 ? 'w' : '')} style={{ marginTop: 8 }}>{dn < 0 ? t('overdue') : dn === 0 ? t('dueToday') : t('dueIn') + ' ' + dn + ' ' + t('days')} · {d.due}</div>}
      {isDone ? <div className="pill ok" style={{ marginTop: 8 }}><Ico3 n="check-mark-button" s={18}/> {t('debtSettled')}</div>
        : <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}><button className="btn" onClick={() => { setPay(d); setAmt(String(left)); }}>{t(d.dir === 'lent' ? 'debtGotBack' : 'debtPaidBack')}</button>
          <button className="btn sec" onClick={() => wa(d)}><Ico3 n="speech-balloon" s={20}/> {t('debtRemind')}</button></div>}
    </div>;
  };
  return <div><PageHead icon="handshake" title={t('debts')} sub={t('debtsSub')} />
    <div className="grid two" style={{ marginBottom: 14 }}>
      <div className="card kpi"><Ico3 n="handshake" s={30} /><div><small>{t('debtOwedToMe')}</small><b style={{ color: 'var(--ok)' }}>{money(sm.lent)}</b></div></div>
      <div className="card kpi"><Ico3 n="money-with-wings" s={30} /><div><small>{t('debtIOwe')}</small><b style={{ color: 'var(--bad)' }}>{money(sm.borrowed)}</b></div></div></div>
    <div className="card grid" style={{ marginBottom: 14 }}><h3>{t('debtNew')}</h3>
      <div className="seg"><button className={f.dir === 'lent' ? 'on' : ''} onClick={() => setF({ ...f, dir: 'lent' })}>{t('debtILent')}</button><button className={f.dir === 'borrowed' ? 'on' : ''} onClick={() => setF({ ...f, dir: 'borrowed' })}>{t('debtIBorrowed')}</button></div>
      <div className="row"><input placeholder={t('debtWho')} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} dir="auto" style={{ flex: 2 }} /><input type="number" min="0" placeholder={st.cur || 'AED'} value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></div>
      <div className="row"><label style={{ flex: 1 }}><small className="mut">{t('debtDue')}</small><input type="date" value={f.due} onChange={e => setF({ ...f, due: e.target.value })} /></label><label style={{ flex: 2 }}><small className="mut">{t('note')}</small><input value={f.note} onChange={e => setF({ ...f, note: e.target.value })} dir="auto" /></label></div>
      <button className="btn" disabled={bad} style={{ opacity: bad ? .5 : 1 }} onClick={add}>{t('add')}</button></div>
    {!debts.length && <div className="card"><Empty txt={t('debtEmpty')} icon="handshake" /></div>}
    <div className="grid two">{open.map(d => <Item key={d.id} d={d} />)}</div>
    {done.length > 0 && <><button className="btn sec" style={{ margin: '14px 0' }} onClick={() => setShowDone(!showDone)}>{t('debtDone')} ({done.length})</button>
      {showDone && <div className="grid two">{done.map(d => <Item key={d.id} d={d} />)}</div>}</>}
    {pay && <Modal onClose={() => setPay(null)}><h3>{t(pay.dir === 'lent' ? 'debtGotBack' : 'debtPaidBack')}</h3><p className="mut">{pay.name} · {t('remainingOf')} {money(debtLeft(pay))}</p>
      <input type="number" min="0" value={amt} onChange={e => setAmt(e.target.value)} autoFocus />
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button className="btn sec" onClick={() => setPay(null)}>{t('cancel')}</button><button className="btn" disabled={!(+amt > 0)} onClick={() => { record(pay, Math.min(+amt, debtLeft(pay))); setPay(null); }}>{t('save')}</button></div></Modal>}
    {del && <Modal onClose={() => setDel(null)}><h3>{t('debtDel')}</h3><p className="mut">{del.name} · {money(del.amount)}</p><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setDel(null)}>{t('cancel')}</button><button className="btn red" onClick={() => { save(debts.filter(x => x.id !== del.id)); setDel(null); }}>{t('del')}</button></div></Modal>}
  </div>;
}

/* ======================= wallets ======================= */
export const WICONS = ['purse', 'bank', 'credit-card', 'dollar-banknote', 'mobile-phone', 'coin', 'gem-stone'];
export function WalletsPage() {
  const { t, st, setSt, money, tx, notify } = useContext(Ctx);
  const ws = st.wallets || [], def = st.defWallet || (ws[0] && ws[0].id);
  const bal = useMemo(() => walletBalances(st, tx), [st, tx]);
  const total = Object.values(bal).reduce((a, b) => a + b, 0);
  const [f, setF] = useState({ name: '', ic: 'purse', start: '' }); const [mv, setMv] = useState(null); const [edit, setEdit] = useState(null); const [del, setDel] = useState(null);
  const add = () => { const w = { id: uid(), name: f.name.trim(), ic: f.ic, start: +f.start || 0, since: today() }; setSt({ ...st, wallets: [...ws, w], defWallet: def || w.id }); setF({ name: '', ic: 'purse', start: '' }); };
  const moves = (st.moves || []).slice(-8).reverse();
  const wName = id => (ws.find(w => w.id === id) || {}).name || '—';
  return <div><PageHead icon="purse" title={t('wallets')} sub={t('walletsSub')} />
    {ws.length > 0 && <div className="hero" style={{ marginBottom: 14 }}><div className="hero-top"><div><small>{t('walletTotal')}</small><b className="big">{money(total)}</b></div><Ico3 n="purse" s={64} /></div></div>}
    {!ws.length && <div className="card" style={{ marginBottom: 14 }}><Empty txt={t('walletEmpty')} icon="purse" /></div>}
    <div className="grid two" style={{ marginBottom: 14 }}>{ws.map(w => <div key={w.id} className="card wallet">
      <div className="row" style={{ alignItems: 'center' }}><span className="itm" style={{ flex: 3, minWidth: 0 }}><Ico3 n={w.ic || 'purse'} s={36} /><b style={{ overflowWrap: 'anywhere' }}>{w.name}</b></span>
        <IconBtn label={t('walletDefault')} onClick={() => setSt({ ...st, defWallet: w.id })} aria-pressed={w.id === def}><Ico3 n="star" s={22} style={w.id === def ? {} : { filter: 'grayscale(1)', opacity: .45 }} /></IconBtn>
        <IconBtn label={t('edit')} onClick={() => setEdit({ ...w, start: String(w.start) })}><Ico3 n="pencil" s={20}/></IconBtn><IconBtn label={t('del')} onClick={() => setDel(w)}><Ico3 n="wastebasket" s={22}/></IconBtn></div>
      <b className="wbal" style={{ color: bal[w.id] < 0 ? 'var(--bad)' : 'var(--tx)' }}>{money(bal[w.id])}</b>
      {w.id === def && <small className="mut">{t('walletIsDefault')}</small>}</div>)}</div>
    <div className="card grid" style={{ marginBottom: 14 }}><h3>{t('walletNew')}</h3>
      <div className="icpick">{WICONS.map(ic => <button key={ic} className={f.ic === ic ? 'on' : ''} onClick={() => setF({ ...f, ic })} aria-label={ic}><Ico3 n={ic} s={30} /></button>)}</div>
      <div className="row"><input placeholder={t('walletName')} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} dir="auto" style={{ flex: 2 }} /><input type="number" placeholder={t('walletStart')} value={f.start} onChange={e => setF({ ...f, start: e.target.value })} /></div>
      <button className="btn" disabled={!f.name.trim()} onClick={add}>{t('add')}</button></div>
    {ws.length > 1 && <div className="card" style={{ marginBottom: 14 }}><div className="row" style={{ alignItems: 'center' }}><h3 style={{ margin: 0, flex: 1 }}>{t('walletMoves')}</h3><button className="btn sec" style={{ flex: '0 0 auto' }} onClick={() => setMv({ from: ws[0].id, to: ws[1].id, amount: '' })}><Ico3 n="arrows-left-right" s={20}/> {t('walletTransfer')}</button></div>
      {moves.map(m => <div key={m.id} className="row mrow"><span style={{ flex: 3 }}>{wName(m.from)} → {wName(m.to)} <small className="mut">· {m.date}</small></span><b style={{ flex: '0 0 auto' }}>{money(m.amount)}</b><IconBtn label={t('del')} onClick={() => setSt({ ...st, moves: (st.moves || []).filter(x => x.id !== m.id) })}><Ico3 n="wastebasket" s={22}/></IconBtn></div>)}</div>}
    <p className="mut" style={{ fontSize: 13 }}>{t('walletHint')}</p>
    {mv && <Modal onClose={() => setMv(null)}><h3>{t('walletTransfer')}</h3><div className="grid">
      <div className="row"><select value={mv.from} onChange={e => setMv({ ...mv, from: e.target.value })}>{ws.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select><span style={{ flex: '0 0 auto', alignSelf: 'center' }}>→</span><select value={mv.to} onChange={e => setMv({ ...mv, to: e.target.value })}>{ws.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
      <input type="number" min="0" placeholder={st.cur || 'AED'} value={mv.amount} onChange={e => setMv({ ...mv, amount: e.target.value })} autoFocus />
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setMv(null)}>{t('cancel')}</button><button className="btn" disabled={!(+mv.amount > 0) || mv.from === mv.to} onClick={() => { setSt({ ...st, moves: [...(st.moves || []), { id: uid(), from: mv.from, to: mv.to, amount: +mv.amount, date: today() }] }); setMv(null); notify(t('saved2')); }}>{t('save')}</button></div></div></Modal>}
    {edit && <Modal onClose={() => setEdit(null)}><h3>{t('edit')}</h3><div className="grid">
      <div className="icpick">{WICONS.map(ic => <button key={ic} className={edit.ic === ic ? 'on' : ''} onClick={() => setEdit({ ...edit, ic })} aria-label={ic}><Ico3 n={ic} s={30} /></button>)}</div>
      <input value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} dir="auto" />
      <label><small className="mut">{t('walletStart')} ({edit.since})</small><input type="number" value={edit.start} onChange={e => setEdit({ ...edit, start: e.target.value })} /></label>
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setEdit(null)}>{t('cancel')}</button><button className="btn" disabled={!edit.name.trim()} onClick={() => { setSt({ ...st, wallets: ws.map(w => (w.id === edit.id ? { ...w, name: edit.name.trim(), ic: edit.ic, start: +edit.start || 0 } : w)) }); setEdit(null); }}>{t('save')}</button></div></div></Modal>}
    {del && <Modal onClose={() => setDel(null)}><h3>{t('walletDel')}</h3><p className="mut">{del.name} · {t('walletDelHint')}</p><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setDel(null)}>{t('cancel')}</button><button className="btn red" onClick={() => { const rest = ws.filter(x => x.id !== del.id); setSt({ ...st, wallets: rest, defWallet: def === del.id ? (rest[0] && rest[0].id) || '' : def, moves: (st.moves || []).filter(m => m.from !== del.id && m.to !== del.id) }); setDel(null); }}>{t('del')}</button></div></Modal>}
  </div>;
}

/* ======================= challenges ======================= */
const chTitle = (ch, t, cn, money) => ch.kind === 'nocat' ? t('chNoCatT').replace('{cat}', cn(ch.cat)).replace('{n}', ch.days)
  : ch.kind === 'cap' ? t('chCapT').replace('{a}', money(ch.limit)).replace('{n}', ch.days) : t('chNoSpendT').replace('{n}', ch.days);
const PRESETS = [{ kind: 'nocat', cat: 'Restaurants & Takeaway', days: 7 }, { kind: 'nospend', days: 3 }, { kind: 'nocat', cat: 'Shopping', days: 14 }, { kind: 'cap', days: 7 }];

export function ChallengesSection() {
  const { t, st, setSt, live, cn, money } = useContext(Ctx);
  const list = st.challenges || [];
  const [nw, setNw] = useState(null); const [del, setDel] = useState(null);
  const rows = list.map(ch => ({ ch, s: challengeStatus(ch, live) }));
  const active = rows.filter(r => r.s.state === 'active'), past = rows.filter(r => r.s.state !== 'active').slice(-6).reverse();
  const won = list.filter(c => c.result === 'won').length;
  const start = c => { setSt({ ...st, challenges: [...list, { id: uid(), kind: c.kind, cat: c.cat || '', limit: +c.limit || 0, days: +c.days || 7, start: today(), at: Date.now() }] }); setNw(null); };
  const Card = ({ ch, s }) => <div className={'card chal ' + s.state}>
    <div className="row" style={{ alignItems: 'center' }}><span className="itm" style={{ flex: 3, minWidth: 0 }}><Ico3 n={s.state === 'won' ? 'trophy' : s.state === 'lost' ? 'bullseye' : 'fire'} s={34} /><b>{chTitle(ch, t, cn, money)}</b></span><IconBtn label={t('del')} onClick={() => setDel(ch)}><Ico3 n="wastebasket" s={22}/></IconBtn></div>
    {s.state === 'active' && <><div style={{ margin: '10px 0 4px' }}><Bar pct={s.day / s.days * 100} /></div><small className="mut">{t('chDay').replace('{d}', s.day).replace('{n}', s.days)}{ch.kind === 'cap' ? ' · ' + money(s.spent) + ' / ' + money(ch.limit) : ''}</small></>}
    {s.state === 'won' && <div className="pill ok" style={{ marginTop: 8 }}><Ico3 n="trophy" s={18}/> {t('chWon')}</div>}
    {s.state === 'lost' && <div className="pill b" style={{ marginTop: 8 }}>{t('chLost')}</div>}
  </div>;
  return <div style={{ marginBottom: 18 }}>
    <div className="row" style={{ alignItems: 'center', marginBottom: 10 }}><h3 style={{ margin: 0, flex: 1 }} className="itm"><Ico3 n="fire" s={26} /> {t('challenges')}{won > 0 && <small className="mut"> · <Ico3 n="trophy" s={16}/> {won}</small>}</h3><button className="btn" style={{ flex: '0 0 auto' }} onClick={() => setNw({ kind: 'nocat', cat: 'Restaurants & Takeaway', days: 7, limit: '' })}>{t('chNew')}</button></div>
    {!list.length && <div className="card"><p className="mut" style={{ margin: 0 }}>{t('chEmpty')}</p><div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>{PRESETS.slice(0, 3).map((p, i) => <button key={i} className="btn sec" onClick={() => start(p)}>{chTitle(p, t, cn, money)}</button>)}</div></div>}
    <div className="grid two">{active.map(r => <Card key={r.ch.id} {...r} />)}{past.map(r => <Card key={r.ch.id} {...r} />)}</div>
    {nw && <Modal onClose={() => setNw(null)}><h3>{t('chNew')}</h3><div className="grid">
      <select value={nw.kind} onChange={e => setNw({ ...nw, kind: e.target.value })}><option value="nocat">{t('chKindCat')}</option><option value="nospend">{t('chKindNone')}</option><option value="cap">{t('chKindCap')}</option></select>
      {nw.kind === 'nocat' && <select value={nw.cat} onChange={e => setNw({ ...nw, cat: e.target.value })}>{st.cats.map(c => <option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select>}
      {nw.kind === 'cap' && <input type="number" min="0" placeholder={t('chLimit') + ' (' + (st.cur || 'AED') + ')'} value={nw.limit} onChange={e => setNw({ ...nw, limit: e.target.value })} />}
      <div className="seg">{[3, 7, 14, 30].map(d => <button key={d} className={+nw.days === d ? 'on' : ''} onClick={() => setNw({ ...nw, days: d })}>{d} {t('days')}</button>)}</div>
      <p className="mut" style={{ margin: 0 }}>{chTitle(nw, t, cn, money)}</p>
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setNw(null)}>{t('cancel')}</button><button className="btn" disabled={nw.kind === 'cap' && !(+nw.limit > 0)} onClick={() => start(nw)}>{t('chStart')}</button></div></div></Modal>}
    {del && <Modal onClose={() => setDel(null)}><h3>{t('chDel')}</h3><p className="mut">{chTitle(del, t, cn, money)}</p><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setDel(null)}>{t('cancel')}</button><button className="btn red" onClick={() => { setSt({ ...st, challenges: list.filter(x => x.id !== del.id) }); setDel(null); }}>{t('del')}</button></div></Modal>}
  </div>;
}

// Dashboard strip: days without spending, the running challenge, and debts that are due.
export function StreakCard() {
  const { t, st, live, cn, money, go } = useContext(Ctx);
  const streak = useMemo(() => noSpendStreak(live), [live]);
  const act = (st.challenges || []).map(ch => ({ ch, s: challengeStatus(ch, live) })).find(r => r.s.state === 'active');
  const due = (st.debts || []).filter(d => !d.closed && debtLeft(d) > 0 && d.due && daysTo(d.due) <= 2);
  if (streak < 2 && !act && !due.length) return null;
  return <div className="streaks">
    {streak >= 2 && <div className="card streak"><Ico3 n="fire" s={34} /><div><b>{t('streakDays').replace('{n}', streak)}</b><small className="mut">{t('streakSub')}</small></div></div>}
    {act && <button className="card streak" onClick={() => go('goals')}><Ico3 n="bullseye" s={34} /><div style={{ minWidth: 0, flex: 1 }}><b>{chTitle(act.ch, t, cn, money)}</b><Bar pct={act.s.day / act.s.days * 100} /><small className="mut">{t('chDay').replace('{d}', act.s.day).replace('{n}', act.s.days)}</small></div></button>}
    {due.map(d => <button key={d.id} className="card streak" onClick={() => go('debts')}><Ico3 n={d.dir === 'lent' ? 'handshake' : 'money-with-wings'} s={34} /><div><b>{d.name} · {money(debtLeft(d))}</b><small className={daysTo(d.due) < 0 ? 'bad' : 'mut'}>{t(d.dir === 'lent' ? 'debtLentTo' : 'debtOweTo')} · {daysTo(d.due) < 0 ? t('overdue') : daysTo(d.due) === 0 ? t('dueToday') : t('dueIn') + ' ' + daysTo(d.due) + ' ' + t('days')}</small></div></button>)}
  </div>;
}

/* ======================= category look: icon + colour ======================= */
export const CATCOLS = ['#1E9E73', '#2BA3B8', '#4F6BED', '#8E6BBF', '#E58BA6', '#D64550', '#E0982B', '#F2C94C', '#96C36A', '#5FB7D4', '#B07CD8', '#7C8AA5'];
export function CatLook({ value, onPick, onClose }) {
  const { t } = useContext(Ctx);
  const [ic, setIc] = useState(value.ic); const [col, setCol] = useState(value.col);
  return <Modal onClose={onClose}><h3>{t('catLook')}</h3>
    <div className="icpick big">{CATPICK.map(n => <button key={n} className={ic === n ? 'on' : ''} onClick={() => setIc(n)} aria-label={n}><Ico3 n={n} s={32} /></button>)}</div>
    <div className="colpick">{CATCOLS.map(c => <button key={c} className={col === c ? 'on' : ''} style={{ background: c }} onClick={() => setCol(c)} aria-label={c} />)}</div>
    <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button className="btn sec" onClick={onClose}>{t('cancel')}</button><button className="btn" onClick={() => onPick({ ic, col })}>{t('save')}</button></div></Modal>;
}

/* ======================= app lock ======================= */
const LKEY = 'sw_lock';
export const lockCfg = () => { try { return JSON.parse(localStorage.getItem(LKEY) || 'null'); } catch (e) { return null; } };
const setLock = c => { try { if (c) localStorage.setItem(LKEY, JSON.stringify(c)); else localStorage.removeItem(LKEY); } catch (e) { } };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pinHash(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(salt), iterations: 150000, hash: 'SHA-256' }, k, 256));
}
export const bioAvailable = async () => { try { if (NATIVE) return await bioReady(); return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; } };
async function bioCreate(t) {
  if (NATIVE) { await bioAsk(t('lockBioAsk'), t('cancel')); return 'native'; }
  const c = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'SpendWise', id: location.hostname },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'SpendWise', displayName: 'SpendWise' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000, attestation: 'none' } });
  return b64(c.rawId);
}
async function bioCheck(id, t) {
  if (NATIVE) return bioAsk(t('lockEnter'), t('cancel'));
  const a = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
  return !!(new Uint8Array(a.response.authenticatorData)[32] & 4);   // "user verified" flag: fingerprint / face / device PIN passed
}
const FKEY = 'sw_lockFails';
const fails = () => { try { return JSON.parse(localStorage.getItem(FKEY) || '{"n":0,"until":0}'); } catch (e) { return { n: 0, until: 0 }; } };

function PinPad({ len, onDone, disabled }) {
  const [v, setV] = useState('');
  useEffect(() => { if (v.length === len) { onDone(v); setV(''); } }, [v]);
  useEffect(() => { const k = e => { if (disabled) return; if (/^\d$/.test(e.key)) setV(x => (x + e.key).slice(0, len)); else if (e.key === 'Backspace') setV(x => x.slice(0, -1)); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [disabled, len]);
  return <div className="pinpad">
    <div className="dots" aria-live="polite">{Array.from({ length: len }, (_, i) => <i key={i} className={i < v.length ? 'on' : ''} />)}</div>
    <div className="keys">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => <button key={n} disabled={disabled} onClick={() => setV(x => (x + n).slice(0, len))}>{n}</button>)}<span />
      <button disabled={disabled} onClick={() => setV(x => (x + 0).slice(0, len))}>0</button><button disabled={disabled} aria-label="⌫" onClick={() => setV(x => x.slice(0, -1))}><Delete size={22} /></button></div></div>;
}

export function LockScreen({ onUnlock, onForgot }) {
  const { t } = useContext(Ctx);
  const cfg = lockCfg();
  const [err, setErr] = useState(''); const [wait, setWait] = useState(0); const [forgot, setForgot] = useState(false);
  useEffect(() => { const tick = () => setWait(Math.max(0, Math.ceil((fails().until - Date.now()) / 1000))); tick(); const iv = setInterval(tick, 1000); return () => clearInterval(iv); }, []);
  const bio = async () => { try { if (await bioCheck(cfg.bio, t)) { localStorage.removeItem(FKEY); onUnlock(); } } catch (e) { } };
  useEffect(() => { if (cfg && cfg.bio && (NATIVE || !/iphone|ipad|ipod|macintosh/i.test(navigator.userAgent))) bio(); }, []);
  const check = async pin => {
    if (wait) return;
    if (await pinHash(pin, cfg.salt) === cfg.hash) { localStorage.removeItem(FKEY); onUnlock(); return; }
    const f = fails(); f.n++; if (f.n >= 5) { f.until = Date.now() + 30e3 * Math.pow(2, Math.min(5, f.n - 5)); }
    localStorage.setItem(FKEY, JSON.stringify(f)); setWait(Math.max(0, Math.ceil((f.until - Date.now()) / 1000))); setErr(t('lockWrong'));
  };
  if (!cfg) { onUnlock(); return null; }
  return <div className="lock" role="dialog" aria-modal="true" aria-label={t('lockTitle')}>
    <img src="icon-192.png" width="72" height="72" alt="" style={{ borderRadius: 18 }} />
    <h2>{t('lockTitle')}</h2><p className="mut">{wait ? t('lockWait').replace('{s}', wait) : err || t('lockEnter')}</p>
    <PinPad len={cfg.len || 4} onDone={check} disabled={!!wait} />
    {cfg.bio && <button className="btn sec" onClick={bio}><Fingerprint size={18} /> {t('lockBio')}</button>}
    <button className="linkbtn" onClick={() => setForgot(true)}>{t('lockForgot')}</button>
    {forgot && <Modal onClose={() => setForgot(false)}><h3>{t('lockForgot')}</h3><p className="mut">{t('lockForgotMsg')}</p><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setForgot(false)}>{t('cancel')}</button><button className="btn red" onClick={() => { setLock(null); localStorage.removeItem(FKEY); onForgot(); }}>{t('lockReset')}</button></div></Modal>}
  </div>;
}

export function LockSettings() {
  const { t, user, notify } = useContext(Ctx);
  const [cfg, setCfg] = useState(lockCfg); const [step, setStep] = useState(null); const [first, setFirst] = useState(''); const [len, setLen] = useState(4); const [canBio, setCanBio] = useState(false);
  useEffect(() => { bioAvailable().then(setCanBio); }, []);
  const save = c => { setLock(c); setCfg(c); };
  const onPin = async p => {
    if (step === 'new') { setFirst(p); setStep('confirm'); return; }
    if (step === 'confirm') { if (p !== first) { notify(t('lockMismatch')); setStep('new'); return; } const salt = b64(crypto.getRandomValues(new Uint8Array(16))); save({ salt, hash: await pinHash(p, salt), len, after: 60 }); setStep(canBio ? 'bio' : null); notify(t('lockOn')); return; }
    if (step === 'off') { if (await pinHash(p, cfg.salt) === cfg.hash) { save(null); setStep(null); notify(t('lockOffDone')); } else notify(t('lockWrong')); }
  };
  const addBio = async () => { try { const id = await bioCreate(t); save({ ...lockCfg(), bio: id }); notify(t('lockBioOn')); } catch (e) { notify(t('lockBioFail')); } setStep(null); };
  return <div className="card" style={{ marginBottom: 14 }}><h3 className="itm"><Ico3 n="locked" s={26} /> {t('lock')}</h3>
    <p className="mut" style={{ marginTop: 0, fontSize: 13 }}>{t('lockHint')}{!user ? ' ' + t('lockHintLocal') : ''}</p>
    {!cfg ? <button className="btn" onClick={() => setStep('new')}>{t('lockTurnOn')}</button> : <div className="grid">
      <label className="row" style={{ alignItems: 'center' }}><span style={{ flex: 2 }}>{t('lockAfter')}</span><select value={cfg.after} onChange={e => save({ ...cfg, after: +e.target.value })}><option value={0}>{t('lockNow')}</option><option value={60}>1 {t('minute')}</option><option value={300}>5 {t('minutes')}</option></select></label>
      {canBio && (cfg.bio ? <button className="btn sec" onClick={() => save({ ...cfg, bio: '' })}><Ico3 n="locked-with-key" s={20}/> {t('lockBioOff')}</button> : <button className="btn sec" onClick={addBio}><Ico3 n="locked-with-key" s={20}/> {t('lockBioAdd')}</button>)}
      <button className="btn sec danger" onClick={() => setStep('off')}>{t('lockTurnOff')}</button></div>}
    {step && step !== 'bio' && <Modal onClose={() => setStep(null)}><h3 style={{ textAlign: 'center' }}>{t(step === 'new' ? 'lockNewPin' : step === 'confirm' ? 'lockConfirmPin' : 'lockEnter')}</h3>
      {step === 'new' && <div className="seg" style={{ marginBottom: 10 }}>{[4, 6].map(n => <button key={n} className={len === n ? 'on' : ''} onClick={() => setLen(n)}>{n} {t('lockDigits')}</button>)}</div>}
      <PinPad key={step + len} len={step === 'off' ? cfg.len || 4 : len} onDone={onPin} /></Modal>}
    {step === 'bio' && <Modal onClose={() => setStep(null)}><h3 className="itm"><Fingerprint size={22} /> {t('lockBioAsk')}</h3><p className="mut">{t('lockBioAskMsg')}</p><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setStep(null)}>{t('notNow')}</button><button className="btn" onClick={addBio}>{t('lockBioAdd')}</button></div></Modal>}
  </div>;
}

/* ======================= feedback ======================= */
export function Feedback({ onClose }) {
  const { t, user, lang } = useContext(Ctx);
  const [kind, setKind] = useState('idea'); const [msg, setMsg] = useState(''); const [email, setEmail] = useState(user ? user.email : ''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [err, setErr] = useState('');
  const send = async () => {
    setBusy(true); setErr('');
    try { const { error } = await sb.from('feedback').insert({ kind, message: msg.trim().slice(0, 2000), email: email.trim().slice(0, 200) || null, lang }); if (error) throw error; setDone(true); }
    catch (e) { setErr(t('fbErr')); } finally { setBusy(false); }
  };
  return <Modal onClose={onClose}>{done ? <div style={{ textAlign: 'center' }}><Ico3 n="party-popper" s={64} /><h3>{t('fbThanks')}</h3><p className="mut">{t('fbThanksMsg')}</p><button className="btn" onClick={onClose}>{t('close')}</button></div>
    : <div className="grid"><h3 className="itm" style={{ margin: 0 }}><Ico3 n="speech-balloon" s={28} /> {t('feedback')}</h3>
      <div className="seg">{['idea', 'bug', 'other'].map(k => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{t('fb_' + k)}</button>)}</div>
      <textarea value={msg} onChange={e => setMsg(e.target.value)} placeholder={t(kind === 'bug' ? 'fbBugHint' : 'fbIdeaHint')} dir="auto" maxLength={2000} style={{ minHeight: 120 }} />
      <label><small className="mut">{t('fbEmail')}</small><input type="email" value={email} onChange={e => setEmail(e.target.value)} dir="ltr" /></label>
      {err && <div className="alert b">{err}</div>}
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={onClose}>{t('cancel')}</button><button className="btn" disabled={busy || msg.trim().length < 2} onClick={send}>{busy ? '…' : t('fbSend')}</button></div></div>}</Modal>;
}

/* ======================= crash reports ======================= */
// Sends the app's own errors (message, where, browser) to the database for the admin page.
// No personal data: no amounts, names or notes. At most 5 different errors per visit.
const VER = (() => { try { return import.meta.url.split('/').pop().slice(0, 40); } catch (e) { return ''; } })();
let sent = 0; const seen = new Set();
export function reportError(msg, stack) {
  msg = String(msg || '').slice(0, 300);
  if (!msg || sent >= 5 || seen.has(msg) || !navigator.onLine) return;
  if (/ResizeObserver|Script error|extension:\/\/|Failed to fetch|NetworkError|Load failed|AbortError|The user aborted|NotAllowedError/i.test(msg + ' ' + stack)) return;
  seen.add(msg); sent++;
  sb.from('app_errors').insert({ message: msg, stack: String(stack || '').slice(0, 2000), url: (location.pathname + location.search).slice(0, 200), ua: navigator.userAgent.slice(0, 300), ver: VER }).then(() => { }, () => { });
}
export function initErrorLog() {
  addEventListener('error', e => reportError(e.message, e.error && e.error.stack));
  addEventListener('unhandledrejection', e => { const r = e.reason; reportError(r && r.message || r, r && r.stack); });
}
export class ErrorBoundary extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) { reportError(err && err.message, (err && err.stack || '') + '\n' + (info && info.componentStack || '')); }
  componentDidUpdate(prev) { if (prev.page !== this.props.page && this.state.err) this.setState({ err: null }); }
  render() { return this.state.err ? this.props.fallback(() => this.setState({ err: null })) : this.props.children; }
}
