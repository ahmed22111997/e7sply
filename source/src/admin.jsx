// Owner dashboard: accounts, activity, feedback and crash reports. Loaded only for admin accounts.
// Every number comes from admin_* functions in supabase/schema.sql, which return nothing unless
// profiles.is_admin is true for the signed-in account. Nobody's transactions are shown here.
import React, { useState, useEffect, useContext, useCallback } from 'react';
import { Ctx, Ico3, PageHead, Modal } from './ui.jsx';
import { sb } from './cloud.js';

const S = {
  en: { title: 'Owner dashboard', sub: 'Only you can see this page', refresh: 'Refresh', users: 'Accounts', new7: 'New (7 days)', new30: 'New (30 days)', active7: 'Active (7 days)', active30: 'Active (30 days)', tx: 'Transactions', pro: 'Pro', feedbackNew: 'New feedback', errors: 'Errors (24 h)', reports: 'Monthly email on',
    chart: 'Last 30 days', signups: 'Sign-ups', active: 'Active', langs: 'Languages', curs: 'Currencies', providers: 'Sign-in', features: 'Features in use', f_wallets: 'Wallets', f_debts: 'Debts', f_goals: 'Goals', f_tabby: 'Tabby', f_challenges: 'Challenges', f_budget: 'Budget set',
    list: 'Accounts', search: 'Search by email', joined: 'Joined', last: 'Last active', plan: 'Plan', more: 'Show more', none: 'Nothing yet', admin: 'admin',
    fb: 'Feedback', fbNew: 'New only', fbAll: 'All', done: 'Done', reopen: 'Reopen', reply: 'Reply', idea: 'Idea', bug: 'Problem', other: 'Other',
    vis: 'From visit to account (30 days)', v_welcome: 'Opened the welcome page', v_guide: 'Read a guide page', v_local: 'Tried without an account', v_signup: 'Filled in sign-up', v_accounts: 'New accounts', v_install: 'Installed', v_push: 'Get push reminders', v_groups: 'Shared budgets', v_receipts: 'Keep photos in the account', visHint: 'One count a day per device. No cookies and nothing about who they are.',
    err: 'Crash reports', clear: 'Clear all', times: 'times', clearQ: 'Delete all crash reports?',
    mail: 'Monthly email', mailHint: 'Sends last month’s summary of your own account to your email, to check how it looks. Needs the Netlify settings in the README.', mailSend: 'Send me a test', mailOk: 'Sent. Check your inbox.', mailErr: 'Not sent',
    privacy: 'Emails and counts only. Nobody’s transactions are shown here.', never: '—' },
  ar: { title: 'لوحة المالك', sub: 'الصفحة دي ليك إنت بس', refresh: 'تحديث', users: 'الحسابات', new7: 'جداد (7 أيام)', new30: 'جداد (30 يوم)', active7: 'نشطين (7 أيام)', active30: 'نشطين (30 يوم)', tx: 'المعاملات', pro: 'Pro', feedbackNew: 'اقتراحات جديدة', errors: 'أخطاء (24 ساعة)', reports: 'مفعّلين الإيميل الشهري',
    chart: 'آخر 30 يوم', signups: 'تسجيلات', active: 'نشطين', langs: 'اللغات', curs: 'العملات', providers: 'طريقة الدخول', features: 'المميزات المستخدمة', f_wallets: 'المحافظ', f_debts: 'السلف', f_goals: 'الأهداف', f_tabby: 'تابي', f_challenges: 'التحديات', f_budget: 'حاطين ميزانية',
    list: 'الحسابات', search: 'دوّر بالإيميل', joined: 'سجّل', last: 'آخر نشاط', plan: 'الخطة', more: 'اعرض أكتر', none: 'لسه مفيش', admin: 'أدمن',
    fb: 'الاقتراحات والمشاكل', fbNew: 'الجديد بس', fbAll: 'الكل', done: 'خلصت', reopen: 'رجّعها', reply: 'رد', idea: 'اقتراح', bug: 'مشكلة', other: 'تاني',
    vis: 'من الزيارة للحساب (30 يوم)', v_welcome: 'فتحوا صفحة البداية', v_guide: 'قروا صفحة تعريف', v_local: 'جرّبوا من غير حساب', v_signup: 'ملوا فورم التسجيل', v_accounts: 'حسابات جديدة', v_install: 'ثبّتوا التطبيق', v_push: 'بيوصلهم تنبيهات', v_groups: 'ميزانيات مشتركة', v_receipts: 'بيحفظوا الصور في الحساب', visHint: 'كل جهاز بيتعد مرة واحدة في اليوم. من غير cookies ومن غير أي معلومة عن مين.',
    err: 'الأخطاء', clear: 'امسح الكل', times: 'مرة', clearQ: 'تمسح كل الأخطاء؟',
    mail: 'الإيميل الشهري', mailHint: 'بيبعتلك ملخص الشهر اللي فات لحسابك إنت على إيميلك، عشان تشوف شكله. محتاج إعدادات Netlify اللي في الـ README.', mailSend: 'ابعتلي نسخة تجربة', mailOk: 'اتبعت. بص على الإيميل.', mailErr: 'ما اتبعتش',
    privacy: 'إيميلات وأرقام بس. مفيش معاملات حد بتظهر هنا.', never: '—' },
};

const ago = (d, lang) => { if (!d) return null; const s = (Date.now() - Date.parse(d)) / 1000; const rtf = new Intl.RelativeTimeFormat(lang === 'ar' ? 'ar' : 'en', { numeric: 'auto' });
  return s < 3600 ? rtf.format(-Math.max(1, Math.round(s / 60)), 'minute') : s < 86400 ? rtf.format(-Math.round(s / 3600), 'hour') : rtf.format(-Math.round(s / 86400), 'day'); };
const lastOf = u => [u.last_sign_in_at, u.last_seen, u.last_tx].filter(Boolean).sort().pop();

export default function AdminPage({ ChartBox }) {
  const { lang } = useContext(Ctx);
  const L = S[lang] || S.en, n = v => (+v || 0).toLocaleString('en');
  const [stats, setStats] = useState(null); const [daily, setDaily] = useState([]); const [bd, setBd] = useState(null); const [vis, setVis] = useState(null);
  const [q, setQ] = useState(''); const [users, setUsers] = useState({ total: 0, rows: [] }); const [busy, setBusy] = useState(false);
  const [fb, setFb] = useState([]); const [fbNew, setFbNew] = useState(true); const [errs, setErrs] = useState([]); const [ask, setAsk] = useState(false); const [mail, setMail] = useState('');
  const loadUsers = useCallback(async (qq, more) => { const { data } = await sb.rpc('admin_users', { q: qq, lim: 50, off: more ? users.rows.length : 0 }); if (data) setUsers(more ? { total: data.total, rows: [...users.rows, ...data.rows] } : data); }, [users]);
  const load = async () => {
    setBusy(true);
    const [a, b, c, e] = await Promise.all([sb.rpc('admin_stats'), sb.rpc('admin_daily', { days: 30 }), sb.rpc('admin_breakdown'), sb.rpc('admin_errors')]);
    if (a.data) setStats(a.data); if (b.data) setDaily(b.data); if (c.data) setBd(c.data); if (e.data) setErrs(e.data);
    sb.rpc('admin_visits', { days: 30 }).then(({ data }) => data && setVis(data), () => { });
    await loadUsers(q, false); await loadFb(fbNew); setBusy(false);
  };
  const loadFb = async only => { const { data } = await sb.rpc('admin_feedback', { only_new: only }); if (data) setFb(data); };
  useEffect(() => { load(); }, []);
  useEffect(() => { const h = setTimeout(() => loadUsers(q, false), 350); return () => clearTimeout(h); }, [q]);
  const setPlan = async (u, p) => { await sb.rpc('admin_set_plan', { uid: u.id, p }); setUsers({ ...users, rows: users.rows.map(x => (x.id === u.id ? { ...x, plan: p } : x)) }); };
  const fbSet = async (f, s) => { await sb.rpc('admin_feedback_set', { fid: f.id, s }); loadFb(fbNew); setStats(x => x && { ...x, feedback: Math.max(0, x.feedback + (s === 'done' ? -1 : 1)) }); };
  const testMail = async () => { setMail('…'); try { const { data } = await sb.auth.getSession(); const r = await fetch('/.netlify/functions/report-test', { method: 'POST', headers: { Authorization: 'Bearer ' + data.session.access_token } }); const j = await r.json().catch(() => ({})); setMail(r.ok && j.ok ? L.mailOk : L.mailErr + ': ' + (j.error || r.status)); } catch (e) { setMail(L.mailErr); } };
  const fmtD = d => (d ? String(d).slice(0, 10) : L.never);
  const Tile = ({ k, v, warn }) => <div className={'card kpi' + (warn && v > 0 ? ' warnk' : '')}><div><small>{L[k]}</small><b>{n(v)}</b></div></div>;
  const Breakdown = ({ title, rows }) => { const max = Math.max(1, ...rows.map(r => r.n)); return <div className="card"><h3>{title}</h3>{rows.length ? rows.slice(0, 8).map(r => <div key={r.k} className="brow"><span>{r.k}</span><div className="bar"><i style={{ width: r.n / max * 100 + '%' }} /></div><b>{n(r.n)}</b></div>) : <p className="mut">{L.none}</p>}</div>; };
  return <div className="admin-page"><PageHead icon="crown" title={L.title} sub={L.sub}><button className="btn sec" style={{ flex: '0 0 auto' }} onClick={load} disabled={busy}><span className={busy ? 'spin' : ''} style={{ display: 'inline-flex' }}><Ico3 n="refresh" s={20}/></span> {L.refresh}</button></PageHead>
    <p className="mut" style={{ fontSize: 12, marginTop: -6 }}>{L.privacy}</p>
    {stats && <div className="grid kpis">{['users', 'new7', 'new30', 'active7', 'active30', 'tx', 'pro', 'reports'].map(k => <Tile key={k} k={k} v={stats[k]} />)}<Tile k="feedbackNew" v={stats.feedback} warn /><Tile k="errors" v={stats.errors} warn /></div>}
    {daily.length > 0 && <div className="card" style={{ margin: '14px 0' }}><h3>{L.chart}</h3><ChartBox type="bar" data={{ labels: daily.map(d => String(d.d).slice(5)), datasets: [
      { type: 'line', label: L.active, data: daily.map(d => d.active), borderColor: '#4F6BED', backgroundColor: '#4F6BED22', tension: .35, pointRadius: 0, borderWidth: 2.5, fill: true },
      { label: L.signups, data: daily.map(d => d.signups), backgroundColor: '#E0982B', borderRadius: 6, maxBarThickness: 18 }] }} options={{ plugins: { legend: { display: true } } }} /></div>}
    {vis && <div className="card" style={{ marginBottom: 14 }}><h3>{L.vis}</h3>{(() => { const k = vis.kinds || {}, rows = [['welcome', k.welcome], ['guide', k.guide], ['local', k.local], ['signup', k.signup], ['accounts', vis.accounts], ['install', k.install], ['push', vis.push], ['groups', vis.groups], ['receipts', vis.receipts]], max = Math.max(1, ...rows.map(r => +r[1] || 0)); return rows.map(([a, v]) => <div key={a} className="brow"><span>{L['v_' + a]}</span><div className="bar"><i style={{ width: (+v || 0) / max * 100 + '%' }} /></div><b>{n(v)}</b></div>); })()}<p className="mut" style={{ fontSize: 12, marginBottom: 0 }}>{L.visHint}</p></div>}
    {bd && <div className="grid two" style={{ marginBottom: 14 }}>
      <Breakdown title={L.features} rows={Object.entries(bd.features || {}).map(([k, v]) => ({ k: L['f_' + k] || k, n: v })).sort((a, b) => b.n - a.n)} />
      <Breakdown title={L.langs} rows={bd.langs || []} /><Breakdown title={L.curs} rows={bd.curs || []} /><Breakdown title={L.providers} rows={bd.providers || []} /></div>}
    <div className="card" style={{ marginBottom: 14 }}><div className="row" style={{ alignItems: 'center' }}><h3 style={{ margin: 0, flex: 1 }}>{L.list} <small className="mut">({n(users.total)})</small></h3></div>
      <div className="row" style={{ margin: '10px 0' }}><span className="search"><Ico3 n="magnifier" s={20}/><input value={q} onChange={e => setQ(e.target.value)} placeholder={L.search} dir="ltr" /></span></div>
      <div style={{ overflowX: 'auto' }}><table className="utable"><thead><tr><th>Email</th><th>{L.joined}</th><th>{L.last}</th><th>{L.tx}</th><th><Ico3 n="globe-with-meridians" s={20}/></th><th>{L.plan}</th></tr></thead><tbody>
        {users.rows.map(u => <tr key={u.id}><td dir="ltr" style={{ maxWidth: 240, overflowWrap: 'anywhere' }}>{u.email}{u.is_admin && <span className="tag">{L.admin}</span>}{u.provider !== 'email' && <span className="tag">{u.provider}</span>}</td>
          <td>{fmtD(u.created_at)}</td><td title={lastOf(u) || ''}>{ago(lastOf(u), lang) || L.never}</td><td>{n(u.tx)}</td><td>{u.lang || '—'} · {u.cur || 'AED'}</td>
          <td><select value={u.plan} onChange={e => setPlan(u, e.target.value)} style={{ minWidth: 80 }}><option value="free">free</option><option value="pro">pro</option></select></td></tr>)}
      </tbody></table></div>
      {!users.rows.length && <p className="mut">{L.none}</p>}
      {users.rows.length < users.total && <button className="btn sec" style={{ marginTop: 10 }} onClick={() => loadUsers(q, true)}>{L.more}</button>}</div>
    <div className="grid two">
      <div className="card"><div className="row" style={{ alignItems: 'center' }}><h3 style={{ margin: 0, flex: 1 }} className="itm"><Ico3 n="speech-balloon" s={24} /> {L.fb}</h3>
        <div className="seg" style={{ flex: '0 0 auto' }}><button className={fbNew ? 'on' : ''} onClick={() => { setFbNew(true); loadFb(true); }}>{L.fbNew}</button><button className={!fbNew ? 'on' : ''} onClick={() => { setFbNew(false); loadFb(false); }}>{L.fbAll}</button></div></div>
        {!fb.length && <p className="mut">{L.none}</p>}
        {fb.map(f => <div key={f.id} className={'fbrow ' + f.status}><div className="row" style={{ alignItems: 'center' }}><span className={'tag ' + f.kind}>{L[f.kind]}</span><small className="mut" style={{ flex: 1 }}>{ago(f.created_at, lang)}{f.lang ? ' · ' + f.lang : ''}</small>
          {f.email && <a className="btn sec icon" href={'mailto:' + f.email + '?subject=' + encodeURIComponent('SpendWise')} aria-label={L.reply} title={L.reply}><Ico3 n="email" s={20}/></a>}
          <button className="btn sec icon" aria-label={f.status === 'new' ? L.done : L.reopen} title={f.status === 'new' ? L.done : L.reopen} onClick={() => fbSet(f, f.status === 'new' ? 'done' : 'new')}><Ico3 n="check-mark-button" s={20}/></button></div>
          <p dir="auto" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{f.message}</p>{f.email && <small className="mut" dir="ltr">{f.email}</small>}</div>)}</div>
      <div className="card"><div className="row" style={{ alignItems: 'center' }}><h3 style={{ margin: 0, flex: 1 }} className="itm"><Ico3 n="toolbox" s={24} /> {L.err}</h3>{errs.length > 0 && <button className="btn sec" style={{ flex: '0 0 auto' }} onClick={() => setAsk(true)}><Ico3 n="wastebasket" s={20}/> {L.clear}</button>}</div>
        {!errs.length && <p className="mut">{L.none}</p>}
        {errs.map(e => <details key={e.id} className="errrow"><summary><b dir="ltr">{e.message}</b><small className="mut"> · {e.count} {L.times} · {ago(e.last_at, lang)}</small></summary>
          <pre dir="ltr">{e.url}{'\n'}{e.ver}{'\n'}{e.ua}{'\n\n'}{e.stack}</pre></details>)}</div></div>
    <div className="card" style={{ marginTop: 14 }}><h3 className="itm"><Ico3 n="envelope-with-arrow" s={24} /> {L.mail}</h3><p className="mut" style={{ marginTop: 0 }}>{L.mailHint}</p>
      <button className="btn sec" onClick={testMail}><Ico3 n="envelope-with-arrow" s={20}/> {L.mailSend}</button>{mail && <p className="mut" style={{ marginBottom: 0 }}>{mail}</p>}</div>
    {ask && <Modal onClose={() => setAsk(false)}><h3>{L.clearQ}</h3><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sec" onClick={() => setAsk(false)}><Ico3 n="cross-mark" s={16}/></button><button className="btn red" onClick={async () => { await sb.rpc('admin_errors_clear'); setErrs([]); setAsk(false); setStats(x => x && { ...x, errors: 0 }); }}>{L.clear}</button></div></Modal>}
  </div>;
}
