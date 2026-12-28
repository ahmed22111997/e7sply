// "Saving plan": pick how much to keep from the budget, see what to trim, and follow it during the month. Loaded when opened.
import React, { useContext, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { Ctx, Ico3, PageHead, Empty, Bar } from './ui.jsx';
import { usual, buildPlan, applyPlan, stopPlan, progress, monthsTo } from './saveplan.js';
import { planText } from './saveplan-strings.js';

const PCT = [10, 15, 20, 30];

export default function SavePlanPage() {
  const { t, st, setSt, live, money, cn, lang, notify, go, CatIcon } = useContext(Ctx);
  const L = useMemo(() => planText(lang), [lang]), p = st.savePlan;
  const budget = +(st.budget0 !== undefined ? st.budget0 : st.budget) || 0;   // without what was carried over
  const [edit, setEdit] = useState(!p);
  const [amt, setAmt] = useState(p ? String(p.amt) : ''), [goal, setGoal] = useState(p ? p.goal : ''), [lock, setLock] = useState(p ? p.lock || [] : []);
  // category budgets as they were before the plan, so a changed plan is not cut from its own cuts
  const u = useMemo(() => usual(p ? stopPlan(st) : st, live), [st, live]);
  const goals = st.goals || [], of = v => Math.round(budget * v / 100);
  const head = <PageHead icon="gem-stone" title={t('savePlan')} sub={L.sub} />;
  if (!(budget > 0)) return <div>{head}<div className="card"><Empty txt={L.needBudget} icon="coin" /><div style={{ textAlign: 'center' }}><button className="btn" onClick={() => go('budget')}>{L.goBudget}</button></div></div></div>;

  const save = amt === '' ? of(10) : +amt || 0, bad = !(save > 0) || save >= budget;
  const plan = buildPlan({ budget, save: bad ? 0 : save, by: u.by, lock });
  const months = g => { const n = monthsTo(goals.find(x => x.id === g), p && !edit ? p.amt : save); return n === null ? null : n === 0 ? L.reached : L.eta.replace('{n}', n); };
  const real = u.income > 0 ? Math.floor(u.income - plan.limit) : null;

  if (p && !edit) {
    const s = progress(st, live);
    return <div>{head}
      <div className="hero"><div className="hero-top"><div><small>{L.active.replace('{a}', money(p.amt))}</small><b className="big">{money(Math.max(0, s.left))}</b><small>{t('remaining')}</small></div><Ico3 n={s.over ? 'chart-decreasing' : 'gem-stone'} s={64} /></div>
        <Bar pct={s.limit > 0 ? s.spent / s.limit * 100 : 100} />
        <div className="hero-foot"><span>{L.spent.replace('{a}', money(s.spent)).replace('{b}', money(s.limit))}</span></div>
        <div className={'hero-fc' + (s.over ? ' bad' : '')}>{s.over ? L.over.replace('{x}', money(-s.left)) : L.perDay.replace('{a}', money(s.perDay)).replace('{n}', s.days)}</div></div>
      <div className="grid kpis"><div className="card kpi"><Ico3 n="money-bag" s={30} /><div><small>{L.year}</small><b>{money(p.amt * 12)}</b></div></div>
        {p.goal && months(p.goal) && <div className="card kpi"><Ico3 n="trophy" s={30} /><div><small>{(goals.find(g => g.id === p.goal) || {}).name}</small><span style={{ fontWeight: 600 }}>{months(p.goal)}</span></div></div>}</div>
      {(p.set || []).length > 0 && <div className="card" style={{ marginBottom: 14 }}><h3>{t('catBudgets')}</h3><div className="grid">{p.set.map(([n]) => { const c = st.cats.find(x => x.n === n); if (!c || !(c.b > 0)) return null;
        const v = live.reduce((a, x) => a + (x.type === 'expense' && x.cat === n && x.date >= s.from && x.date <= s.to ? x.amount : 0), 0);
        return <div key={n}><div className="row"><span className="itm" style={{ flex: 2 }}><CatIcon c={n} />{cn(n)}</span><span style={{ textAlign: 'end' }}>{money(v)} / {money(c.b)}</span></div><div style={{ marginTop: 6 }}><Bar pct={v / c.b * 100} /></div></div>; })}</div></div>}
      <div className="row"><button className="btn" onClick={() => setEdit(true)}>{L.change}</button><button className="btn sec" onClick={() => { setSt(stopPlan(st)); setAmt(''); setGoal(''); setLock([]); setEdit(true); notify(L.stopped); }}>{L.stop}</button></div></div>;
  }

  return <div>{head}
    <div className="card" style={{ marginBottom: 14 }}><h3>{L.how}</h3>
      <div className="spick">{PCT.map(v => <button key={v} className={save === of(v) ? 'on' : ''} aria-pressed={save === of(v)} onClick={() => setAmt(String(of(v)))}><b>{v}%</b><small>{money(of(v))}</small></button>)}</div>
      <label className="mut rl" htmlFor="spamt" style={{ marginTop: 12 }}>{L.custom} ({st.cur || 'AED'})</label><input id="spamt" type="number" min="0" inputMode="decimal" value={amt} placeholder={String(of(10))} onChange={e => setAmt(e.target.value)} />
      {bad && <div className="alert w" style={{ margin: '10px 0 0' }}>{L.tooMuch.replace('{b}', money(budget))}</div>}
      {goals.length > 0 && <><label className="mut rl" htmlFor="spgoal" style={{ marginTop: 12 }}>{L.forL}</label><select id="spgoal" value={goal} onChange={e => setGoal(e.target.value)}><option value="">{L.noGoal}</option>{goals.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        {goal && <p className="mut" style={{ fontSize: 13, margin: '8px 0 0' }}>{!bad && <b style={{ color: 'var(--tx)' }}>{months(goal)}. </b>}{L.goalAuto}</p>}</>}</div>
    {!bad && <>
      <div className="grid kpis"><div className="card kpi"><Ico3 n="coin" s={30} /><div><small>{L.limit}</small><b>{money(plan.limit)}</b></div></div><div className="card kpi"><Ico3 n="money-bag" s={30} /><div><small>{L.year}</small><b>{money(save * 12)}</b></div></div></div>
      {real !== null && real < save && <div className="alert w">{L.income.replace('{i}', money(u.income)).replace('{x}', money(Math.max(0, real)))}</div>}
      <div className="card" style={{ marginBottom: 14 }}><h3>{L.where}</h3>
        {u.src === 'none' ? <p className="mut" style={{ margin: 0 }}>{L.noData}</p> : <>
          <p className="mut" style={{ fontSize: 13, marginTop: 0 }}>{u.src === 'history' ? L.hist.replace('{n}', u.months) : L.buds}</p>
          {plan.need === 0 && <div className="pill ok" style={{ marginBottom: 10 }}>{L.noCut}</div>}
          {plan.short > 0 && <div className="alert w">{L.short.replace('{x}', money(plan.short)).replace('{b}', money(plan.best))} {plan.best > 0 && <button className="btn sec" style={{ marginTop: 8, display: 'flex' }} onClick={() => setAmt(String(plan.best))}>{L.useBest.replace('{b}', money(plan.best))}</button>}</div>}
          <div className="splist">{plan.rows.map(x => <div key={x.n}><CatIcon c={x.n} /><div className="sp-n"><b>{cn(x.n)}</b><small className="mut">{x.cut > 0 ? <><s>{money(x.from)}</s> <span className="good">−{money(x.cut)}</span></> : money(x.from)}</small></div>
            {x.cut > 0 && <b className="sp-to">{money(x.to)}</b>}
            {x.fixed ? <span className="tag">{L.fixed}</span> : (plan.need > 0 || x.lock) && <label className="sp-l"><input type="checkbox" checked={x.lock} onChange={e => setLock(e.target.checked ? [...lock, x.n] : lock.filter(n => n !== x.n))} /><small>{L.keep}</small></label>}</div>)}</div></>}
      </div>
      {plan.rows.some(x => x.cut > 0) && <p className="mut" style={{ fontSize: 13 }}>{L.note}</p>}</>}
    <div className="row"><button className="btn" disabled={bad} onClick={() => { setSt(applyPlan(st, { amt: save, goal, lock, rows: plan.rows })); setAmt(String(save)); setEdit(false); notify(L.started); scrollTo(0, 0); }}><Check size={16} /> {L.start}</button>
      {p && <button className="btn sec" onClick={() => { setAmt(String(p.amt)); setGoal(p.goal); setLock(p.lock || []); setEdit(false); }}>{t('cancel')}</button>}</div></div>;
}
