// "Bank statement": reads a CSV or Excel file on the device, shows what it found, and adds what is ticked. Loaded when opened.
import React, { useContext, useMemo, useState } from 'react';
import { Ctx, Ico3, PageHead } from './ui.jsx';
import { decode, parseCsv, findColumns, toRecords } from './bank.js';
import { bankText } from './bank-strings.js';
import { uid } from './parse.js';
import { pdfItems, pdfTable } from './bank-pdf.js';

async function rowsOf(file, loadEJ, loadPDF, pw, info) {
  const buf = await file.arrayBuffer(), b = new Uint8Array(buf);
  if (/%PDF-/.test(String.fromCharCode(...b.slice(0, 1024)))) {
    const lib = await loadPDF(); let pdf;
    try { pdf = await lib.getDocument({ data: b, password: pw || undefined, isEvalSupported: false }).promise; } catch (x) { throw new Error(x && x.name === 'PasswordException' ? (pw ? 'pwBad' : 'pw') : 'bad'); }
    try { const items = await pdfItems(pdf, lib); if (items.length < 5) throw new Error('scan'); const r = pdfTable(items); if (!r) throw new Error('pdfNone'); info.checked = r.checked; info.off = r.off; return [r.rows]; } finally { pdf.destroy(); }
  }
  if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error('old');
  if (!(b[0] === 0x50 && b[1] === 0x4b)) return [parseCsv(decode(buf))];
  const EJ = await loadEJ(), wb = new EJ.Workbook(); await wb.xlsx.load(buf);
  const val = v => (v && typeof v === 'object' && !(v instanceof Date) ? (v.richText ? v.richText.map(x => x.text).join('') : v.result !== undefined ? v.result : v.text !== undefined ? v.text : '') : v ?? '');
  return wb.worksheets.slice(0, 5).map(ws => { const out = []; ws.eachRow(r => { const a = []; for (let i = 1; i <= Math.min(r.cellCount, 40); i++) a.push(val(r.getCell(i).value)); if (a.some(x => x !== '')) out.push(a); }); return out; }).filter(r => r.length);
}
export default function BankPage({ loadEJ, loadPDF }) {
  const { t, st, live, saveTx, money, cn, lang, notify, go, CatIcon } = useContext(Ctx), L = useMemo(() => bankText(lang), [lang]);
  const [rows, setRows] = useState(null), [map, setMap] = useState(null), [auto, setAuto] = useState(true), [flip, setFlip] = useState(false), [pick, setPick] = useState({}), [cats, setCats] = useState({}), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [lim, setLim] = useState(100), [wal, setWal] = useState(st.defWallet || ''), [info, setInfo] = useState(null), [lock, setLock] = useState(null), [pw, setPw] = useState('');
  const recs = useMemo(() => (rows && map && map.date >= 0 && (map.amount >= 0 || map.out >= 0 || map.in >= 0) ? toRecords(rows, map, { cats: st.cats, have: live, flip }) : []), [rows, map, flip]);
  const on = i => (pick[i] !== undefined ? pick[i] : !recs[i].dup), chosen = recs.map((_, i) => i).filter(on), dups = recs.filter(r => r.dup).length;
  const read = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (f) { setPw(''); setLock(null); open(f); }
  };
  const open = async (f, pass) => {
    const inf = {}; setErr(''); setBusy(true); setPick({}); setCats({}); setFlip(false); setLim(100);
    try {
      const sheets = await rowsOf(f, loadEJ, loadPDF, pass, inf); let r = sheets[0] || [], m = null;
      for (const s of sheets) { const x = findColumns(s); if (x) { r = s; m = x; break; } }
      if (r.length < 2) throw new Error('empty');
      setLock(null); setPw(''); setInfo(inf.checked === undefined ? null : inf); setRows(r); setAuto(!!m); setMap(m || { head: 0, date: -1, desc: -1, amount: -1, out: -1, in: -1, kind: -1 });
    } catch (x) { setRows(null); if (x.message === 'pw' || x.message === 'pwBad') setLock(f); setErr(x.message === 'pw' ? '' : L[x.message] && ['old', 'pwBad', 'scan', 'pdfNone'].includes(x.message) ? L[x.message] : /needs internet/.test(x.message) ? L.net : L.bad); }
    setBusy(false);
  };
  const add = () => {
    const w = (st.wallets || []).some(x => x.id === wal) ? { wallet: wal } : {};
    saveTx(chosen.map(i => { const r = recs[i]; return { id: uid(), type: r.type, name: r.name, amount: r.amount, qty: '', cat: cats[i] || r.cat, date: r.date, note: '', pay: 'Card', ...w }; }));
    notify(L.added.replace('{n}', chosen.length)); setRows(null); go('transactions');
  };
  const width = rows ? Math.max(...rows.slice(0, 40).map(r => r.length)) : 0;
  const colSel = (k, label) => <label><small className="mut">{label}</small><select value={map[k]} onChange={e => { setMap({ ...map, [k]: +e.target.value }); setPick({}); setCats({}); }}><option value={-1}>{L.nope}</option>{Array.from({ length: width }, (_, i) => <option key={i} value={i}>{i + 1}. {String((rows[map.head] || [])[i] ?? '').slice(0, 24) || '—'}</option>)}</select></label>;
  return <div><PageHead icon="bank" title={t('bank')} sub={L.sub} />
    {!rows && <div className="card" style={{ textAlign: 'center' }}><Ico3 n="inbox-tray" s={56} /><p className="mut">{L.where}</p>
      <label className="btn big" style={{ display: 'inline-flex' }}>{busy ? '…' : L.pick}<input id="bankfile" type="file" accept=".pdf,.csv,.txt,.xlsx,.xls,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden disabled={busy} onChange={read} /></label>
      <p className="mut" style={{ fontSize: 13 }}>{L.hint}</p>{lock && <form className="bpw" onSubmit={e => { e.preventDefault(); if (pw) open(lock, pw); }}><label><small className="mut">{L.pw}</small><input id="bankpw" type="password" autoComplete="off" dir="ltr" autoFocus value={pw} onChange={e => setPw(e.target.value)} /></label><button className="btn" disabled={busy || !pw}>{L.unlock}</button></form>}
      {err && <div className="alert b" role="alert">{err}</div>}</div>}
    {rows && map && <>
      {(!auto || !recs.length) && <div className="alert w">{L.noTable}</div>}
      <details className="card" open={!auto || !recs.length} style={{ marginBottom: 14 }}><summary style={{ cursor: 'pointer', fontWeight: 600 }}>{L.cols}</summary><div className="bcols">{colSel('date', L.cDate)}{colSel('desc', L.cDesc)}{colSel('amount', L.cAmt)}{colSel('out', L.cOut)}{colSel('in', L.cIn)}</div>
        {map.amount >= 0 && <label className="row" style={{ marginTop: 10 }}><input type="checkbox" style={{ flex: 0, width: 18 }} checked={flip} onChange={e => setFlip(e.target.checked)} /><span style={{ flex: 5 }}>{L.flip}</span></label>}</details>
      {info && recs.length > 0 && (info.off ? <div className="alert w">{L.pdfOff.replace('{n}', info.off)}</div> : info.checked > 1 ? <div className="alert ok">{L.pdfOk}</div> : <div className="alert w">{L.pdfLook}</div>)}
      {recs.length > 0 && <div className="card"><div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0, flex: 3 }}>{L.found.replace('{n}', recs.length)}</h3><button className="btn sec" onClick={() => setPick(Object.fromEntries(recs.map((_, i) => [i, chosen.length < recs.length])))}>{chosen.length < recs.length ? L.all : L.none}</button></div>
        <p className="mut" style={{ fontSize: 13, margin: '6px 0' }}>{L.cur.replace('{c}', st.cur || 'AED')}{dups > 0 && ' ' + L.dups.replace('{n}', dups)}</p>
        {(st.wallets || []).length > 0 && <label><small className="mut">{L.wallet}</small><select value={wal} onChange={e => setWal(e.target.value)}><option value="">{L.noWallet}</option>{st.wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
        <div className="blist">{recs.slice(0, lim).map((r, i) => <div key={i} className={on(i) ? '' : 'off'}><input type="checkbox" aria-label={r.name} checked={on(i)} onChange={e => setPick({ ...pick, [i]: e.target.checked })} />
          <div className="bl-n"><b><bdi>{r.name}</bdi></b><small className="mut">{r.date}{r.dup && <span className="tag">{L.dup}</span>}</small>
            {r.type === 'expense' && <select aria-label={t('category')} value={cats[i] || r.cat} onChange={e => setCats({ ...cats, [i]: e.target.value })}>{st.cats.map(c => <option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select>}</div>
          <b className={r.type === 'income' ? 'bl-in' : ''}>{r.type === 'income' ? '+' : ''}{money(r.amount)}</b></div>)}</div>
        {recs.length > lim && <button className="btn sec" style={{ width: '100%' }} onClick={() => setLim(lim + 200)}>{t('more')} ({recs.length - lim})</button>}
      </div>}
      <div className="bsave">{recs.length > 0 && <button className="btn" disabled={!chosen.length} onClick={add}><Ico3 n="check-mark-button" s={20} /> {L.add.replace('{n}', chosen.length)}</button>}<button className="btn sec" onClick={() => { setRows(null); setErr(''); }}>{L.other}</button></div></>}
  </div>;
}
