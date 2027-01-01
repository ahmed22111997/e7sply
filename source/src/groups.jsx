// "Shared budget": a group with an invite code, shared expenses split equally, and who owes whom. Loaded when opened.
// Lives on the server only (tables groups, group_members, group_expenses), so it needs the internet.
import React, { useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { Ctx, Ico3, PageHead, Empty, Bar, Modal, IconBtn } from './ui.jsx';
import { sb } from './cloud.js';
import { today } from './core.js';
import { uid } from './parse.js';
import { moneyFmt } from './currency.js';
import { balances, settleUp, spentIn, inviteCode } from './groups.js';
import { groupText } from './groups-strings.js';
import { SITE } from '../site.mjs';

const ok = r => { if (r.error) throw r.error; return r.data; };
export default function GroupsPage({ invite, onInviteUsed }) {
  const { t, st, user, cn, lang, notify, saveTx, openAuth, CatIcon } = useContext(Ctx), L = useMemo(() => groupText(lang), [lang]);
  const [list, setList] = useState(null), [cur, setCur] = useState(null), [d, setD] = useState(null), [form, setForm] = useState(invite ? 'join' : ''), [ask, setAsk] = useState(null), [busy, setBusy] = useState(false), [bad, setBad] = useState('');
  const first = (user && ((user.user_metadata || {}).full_name || (user.email || '').split('@')[0]) || '').split(' ')[0].slice(0, 30);
  const [f, setF] = useState({ title: '', me: first, budget: '', code: invite || '' }), empty = { name: '', amount: '', cat: 'Groceries', date: today(), by: user ? user.id : '', mine: false }, [e, setE] = useState(empty);
  const why = x => { const m = String(x && x.message || x); return /wrong code/.test(m) ? L.wrong : /group is full/.test(m) ? L.full : /too many groups/.test(m) ? L.many : !navigator.onLine ? L.offline : L.fail; };
  const loadList = useCallback(async () => { try { setList(ok(await sb.from('groups').select('id,name,budget,cur,owner,code').order('created_at'))); setBad(''); } catch (x) { setList(l => l || []); setBad(why(x)); } }, []);
  const load = useCallback(async id => {
    try {
      const [g, m, a] = await Promise.all([sb.from('groups').select('*').eq('id', id).maybeSingle(), sb.from('group_members').select('*').eq('group_id', id).order('joined_at'), (async () => { const out = []; for (let i = 0; i < 6; i++) { const p = ok(await sb.from('group_expenses').select('*').eq('group_id', id).order('date', { ascending: false }).order('created_at', { ascending: false }).order('id').range(i * 1000, i * 1000 + 999)); out.push(...p); if (p.length < 1000) break; } return out; })()]);
      if (!ok(g)) { setCur(null); setD(null); loadList(); return; }
      setD({ g: g.data, m: ok(m), x: a }); setBad('');
    } catch (x) { setBad(why(x)); }
  }, []);
  useEffect(() => { if (user) loadList(); }, [user && user.id]);
  useEffect(() => { if (!cur) return; setD(null); load(cur); const v = () => { if (document.visibilityState === 'visible') load(cur); }; document.addEventListener('visibilitychange', v); const h = setInterval(v, 60e3); return () => { document.removeEventListener('visibilitychange', v); clearInterval(h); }; }, [cur]);
  const run = async fn => { setBusy(true); setBad(''); try { await fn(); return true; } catch (x) { setBad(why(x)); return false; } finally { setBusy(false); } };
  const head = <PageHead icon="house" title={d ? d.g.name : t('groups')} sub={d ? '' : L.sub} />, alert = bad && <div className="alert b" role="alert">{bad}</div>;
  if (!user) return <div>{head}<div className="card"><Empty txt={L.needIn} icon="handshake" /><div className="row" style={{ justifyContent: 'center' }}><button className="btn" onClick={() => openAuth('up')}>{t('signUp')}</button><button className="btn sec" onClick={() => openAuth('in')}>{t('signIn')}</button></div></div></div>;

  const dialog = form && <Modal onClose={() => { setForm(''); setBad(''); onInviteUsed(); }}><h3>{form === 'join' ? L.join : form === 'edit' ? L.edit : L.create}</h3><form className="grid" onSubmit={async ev => {
    ev.preventDefault();
    await run(async () => {
      if (form === 'edit') { ok(await sb.rpc('group_edit', { gid: cur, title: f.title, lim: +f.budget || 0 })); await load(cur); }
      else { const id = ok(form === 'join' ? await sb.rpc('group_join', { invite: inviteCode(f.code), me: f.me }) : await sb.rpc('group_create', { title: f.title, me: f.me, lim: +f.budget || 0, c: st.cur || 'AED' })); onInviteUsed(); await loadList(); setCur(id); }
      setForm(''); });
  }}>
    {form === 'join' ? <label><small className="mut">{L.code}</small><input value={f.code} required dir="ltr" autoCapitalize="characters" placeholder={L.codePh} onChange={x => setF({ ...f, code: x.target.value })} /></label>
      : <><label><small className="mut">{L.title}</small><input value={f.title} required maxLength={40} dir="auto" placeholder={L.titlePh} onChange={x => setF({ ...f, title: x.target.value })} /></label>
        <label><small className="mut">{L.budget}</small><input type="number" min="0" inputMode="decimal" value={f.budget} onChange={x => setF({ ...f, budget: x.target.value })} /></label></>}
    {form !== 'edit' && <label><small className="mut">{L.me}</small><input value={f.me} required maxLength={30} dir="auto" onChange={x => setF({ ...f, me: x.target.value })} /></label>}
    {alert}<div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn sec" onClick={() => { setForm(''); setBad(''); onInviteUsed(); }}>{t('cancel')}</button><button className="btn" disabled={busy}>{busy ? '…' : form === 'edit' ? t('save') : L.go}</button></div></form></Modal>;

  if (!cur) return <div>{head}{!form && alert}
    {list && !list.length && <div className="card" style={{ marginBottom: 14 }}><Empty txt={L.intro} icon="handshake" /></div>}
    {list && list.map(g => <button key={g.id} className="card gcard" onClick={() => setCur(g.id)}><Ico3 n="house" s={40} /><b>{g.name}</b><span className="mut">{g.budget > 0 ? moneyFmt(lang, g.cur).format(g.budget) : ''}</span></button>)}
    <div className="row"><button className="btn" onClick={() => { setF({ ...f, title: '', budget: '' }); setForm('new'); }}><Ico3 n="plus" s={18} /> {L.create}</button><button className="btn sec" onClick={() => setForm('join')}>{L.join}</button></div>{dialog}</div>;
  const back = <button className="linkbtn" style={{ width: 'auto', margin: '0 0 8px', padding: 0 }} onClick={() => { setCur(null); setD(null); setBad(''); loadList(); }}>{L.back}</button>;
  if (!d) return <div>{head}{back}{alert || <p className="mut">…</p>}</div>;

  const { g, m, x } = d, money = n => moneyFmt(lang, g.cur).format(n || 0), mon = today().slice(0, 7), spent = spentIn(x, mon), now = m.filter(p => !p.left_at);
  const nm = id => (id === user.id ? L.you : (m.find(p => p.user_id === id) || {}).name || L.former), pays = settleUp(balances(x)), rows = x.filter(r => String(r.date).slice(0, 7) === mon);
  const link = SITE + '?join=' + g.code;
  const addRow = async row => { ok(await sb.from('group_expenses').insert({ group_id: g.id, ...row })); await load(g.id); };
  return <div>{head}{back}{!form && alert}
    <div className="hero"><div className="hero-top"><div><small>{L.spent}</small><b className="big">{money(spent)}</b>{g.budget > 0 && <small>{L.of.replace('{b}', money(g.budget))}</small>}</div><Ico3 n="house" s={64} /></div>
      {g.budget > 0 && <><Bar pct={spent / g.budget * 100} /><div className={'hero-fc' + (spent > g.budget ? ' bad' : '')}>{(spent > g.budget ? L.over : L.left).replace('{x}', money(Math.abs(g.budget - spent)))}</div></>}</div>
    <div className="card" style={{ marginBottom: 14 }}>{!pays.length ? <div className="itm"><Ico3 n="check-mark-button" s={26} />{L.even}</div> : pays.map((p, i) => <div key={i} className="gpay"><span>{L.owes.replace('{a}', nm(p.from)).replace('{b}', nm(p.to))}</span><b>{money(p.amount)}</b>
      {now.some(q => q.user_id === p.from) && now.some(q => q.user_id === p.to) && <button className="btn sec sm" disabled={busy} onClick={() => run(() => addRow({ kind: 'settle', amount: p.amount, date: today(), paid_by: p.from, among: [p.to] }))}>{L.settled}</button>}</div>)}</div>
    <form className="card grid" style={{ marginBottom: 14 }} onSubmit={async ev => { ev.preventDefault(); const amount = Math.round(+e.amount * 100) / 100; if (!(amount > 0)) return;
      if (await run(() => addRow({ name: e.name.trim(), amount, cat: e.cat, date: e.date, paid_by: e.by || user.id }))) { if (e.mine && (e.by || user.id) === user.id && g.cur === (st.cur || 'AED')) saveTx([{ id: uid(), type: 'expense', name: e.name.trim(), amount, qty: '', cat: e.cat, date: e.date, note: g.name, pay: 'Cash' }]); setE({ ...empty, by: e.by, cat: e.cat, mine: e.mine }); } }}><h3>{L.add}</h3>
      <input required maxLength={80} dir="auto" placeholder={L.what} aria-label={L.what} value={e.name} onChange={v => setE({ ...e, name: v.target.value })} />
      <div className="row"><input required type="number" min="0.01" step="0.01" inputMode="decimal" placeholder={t('amount') + ' (' + g.cur + ')'} aria-label={t('amount')} value={e.amount} onChange={v => setE({ ...e, amount: v.target.value })} /><input type="date" required aria-label={t('date')} value={e.date} onChange={v => setE({ ...e, date: v.target.value })} /></div>
      <div className="row"><select aria-label={t('category')} value={e.cat} onChange={v => setE({ ...e, cat: v.target.value })}>{st.cats.map(c => <option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select><select aria-label={L.who} value={e.by || user.id} onChange={v => setE({ ...e, by: v.target.value })}>{now.map(p => <option key={p.user_id} value={p.user_id}>{L.who} {nm(p.user_id)}</option>)}</select></div>
      {(e.by || user.id) === user.id && g.cur === (st.cur || 'AED') && <label className="row"><input type="checkbox" style={{ flex: 0, width: 18 }} checked={e.mine} onChange={v => setE({ ...e, mine: v.target.checked })} /><span style={{ flex: 5 }}>{L.mine}</span></label>}
      <button className="btn" disabled={busy}>{busy ? '…' : t('add')}</button></form>
    <div className="card" style={{ marginBottom: 14 }}><h3>{L.list}</h3>{!rows.length && <p className="mut">{L.none}</p>}<div className="blist">{rows.map(r => <div key={r.id}>{r.kind === 'settle' ? <Ico3 n="handshake" s={28} /> : <CatIcon c={r.cat} s={28} />}
      <div className="bl-n"><b><bdi>{r.kind === 'settle' ? nm(r.paid_by) + ' ' + L.paidTo.replace('{b}', nm(r.among[0]) === 'You' ? 'you' : nm(r.among[0])) : r.name}</bdi></b><small className="mut">{r.date}{r.kind !== 'settle' && ' · ' + nm(r.paid_by) + ' ' + L.paid + ' · ' + L.split.replace('{n}', r.among.length)}</small></div><b>{money(r.amount)}</b>
      {r.created_by === user.id && <IconBtn label={L.del} disabled={busy} onClick={() => run(async () => { ok(await sb.from('group_expenses').delete().eq('id', r.id)); await load(g.id); })}><Ico3 n="wastebasket" s={22} /></IconBtn>}</div>)}</div></div>
    <div className="grid two"><div className="card"><h3>{L.invite}</h3><div className="gcode" dir="ltr">{g.code}</div><p className="mut" style={{ fontSize: 13 }}>{L.inviteHint}</p><button className="btn" onClick={async () => { const text = L.inviteMsg + ' ' + g.name; if (navigator.share) { try { await navigator.share({ title: 'SpendWise', text, url: link }); } catch (y) { } } else { try { await navigator.clipboard.writeText(text + '\n' + link); notify(L.copied); } catch (y) { notify(link); } } }}><Ico3 n="envelope-with-arrow" s={20} /> {L.share}</button></div>
      <div className="card"><h3>{L.people}</h3>{now.map(p => <div key={p.user_id} className="gpay"><span>{p.name}{p.user_id === user.id ? ' (' + L.you + ')' : ''}{p.user_id === g.owner && <span className="tag">{L.owner}</span>}</span>{g.owner === user.id && p.user_id !== user.id && <button className="btn sec sm" onClick={() => setAsk(p)}>{L.remove}</button>}</div>)}
        <div className="row" style={{ marginTop: 10 }}><button className="btn sec" onClick={() => { setF({ ...f, title: g.name, budget: g.budget > 0 ? String(g.budget) : '' }); setForm('edit'); }}>{L.edit}</button><button className="btn sec danger" onClick={() => setAsk({ me: true })}>{L.leave}</button></div></div></div>
    {ask && <Modal onClose={() => setAsk(null)}><h3>{ask.me ? L.leave : L.remove}</h3><p className="mut">{ask.me ? L.leaveQ : L.removeQ.replace('{n}', ask.name)}</p>{alert}<div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setAsk(null)}>{t('cancel')}</button><button className="btn red" disabled={busy} onClick={async () => { const who = ask; if (await run(async () => { ok(await sb.rpc('group_leave', who.me ? { gid: g.id } : { gid: g.id, who: who.user_id })); })) { setAsk(null); if (who.me) { setCur(null); setD(null); loadList(); } else load(g.id); } }}>{ask.me ? L.leave : L.remove}</button></div></Modal>}
    {dialog}</div>;
}
