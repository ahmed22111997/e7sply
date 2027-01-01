// Year in review: full-screen cards, each one shareable as a 1080 x 1920 image. Loaded only when opened.
// The shared image is a second, off-screen copy of the card, so amounts can be left out of it
// (the default) while the person still sees them on their own screen.
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { toCanvas } from 'html-to-image';
import { yearData } from './year.js';
import { YS } from './year-strings.js';
import { locale } from './currency.js';
import { SITE } from '../site.mjs';
const HOST = SITE.replace(/^https?:\/\/|\/$/g, '');

const ICON = { 'Groceries': 'shopping-cart', 'Fish & Seafood': 'fish', 'Vegetables & Fruits': 'red-apple', 'Restaurants & Takeaway': 'hamburger', 'Transportation': 'automobile', 'Housing': 'house', 'Utilities': 'light-bulb', 'Shopping': 'shopping-bags', 'Healthcare': 'pill', 'Entertainment': 'clapper-board', 'Tabby Installments': 'credit-card', 'Family Transfers': 'money-with-wings', 'Other': 'package' };
const BG = { total: ['#2C4A9A', '#0E1B3D'], cat: ['#1E8F6B', '#08382B'], place: ['#B4541F', '#431A08'], peak: ['#7A4BC2', '#2A1450'], big: ['#B43A5E', '#420F22'], rest: ['#1C7F9C', '#06303D'], saved: ['#2E8B57', '#0B3320'], sum: ['#1B2E66', '#0B1430'] };
const I = ({ n, s }) => <img src={'icons/3d/' + n + '.webp'} width={s} height={s} alt="" />;

const CSS = `
.yr{position:fixed;inset:0;z-index:70;background:#070D1F;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:max(10px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));color:#fff}
.yr-top{width:100%;max-width:420px;display:flex;align-items:center;gap:8px}
.yr-seg{flex:1;display:flex;gap:4px}.yr-seg i{flex:1;height:4px;border-radius:3px;background:rgba(255,255,255,.25)}.yr-seg i.on{background:#F2B654}
.yr button{font:inherit}
.yr-x,.yr-nav{border:0;background:rgba(255,255,255,.14);color:#fff;min-width:44px;min-height:44px;border-radius:14px;cursor:pointer;font-weight:600;padding:0 14px}
.yr-nav:disabled{opacity:.35;cursor:default}
.yr-box{position:relative;border-radius:26px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.yr-bot{width:100%;max-width:420px;display:flex;gap:8px;align-items:center}
.yr-bot .go{flex:1;min-height:44px;border:0;border-radius:14px;background:#F0A93A;color:#1B1403;font-weight:700;cursor:pointer}.yr-bot .go:disabled{opacity:.6}
.yr-amt{display:flex;align-items:center;gap:8px;font-size:14px;color:#D5DDF2;cursor:pointer;min-height:32px}.yr-amt input{width:20px;height:20px;accent-color:#F0A93A;margin:0}
.yr button:focus-visible,.yr input:focus-visible{outline:3px solid #fff;outline-offset:2px}
.yc{width:360px;height:640px;box-sizing:border-box;padding:30px 28px 24px;display:flex;flex-direction:column;color:#fff;font-family:'IBM Plex Sans Arabic',system-ui,'Segoe UI',sans-serif;text-align:start}
.yc *{box-sizing:border-box}.yc img{max-width:none;flex:0 0 auto}
.yc .b{display:flex;align-items:center;gap:8px;font-weight:700;font-size:16px}.yc .b img{border-radius:8px}.yc .b em{font-style:normal;color:#F2B654}.yc .b u{text-decoration:none;margin-inline-start:auto;font-size:15px;opacity:.85}
.yc .m{flex:1;display:flex;flex-direction:column;justify-content:center;gap:12px;min-height:0}
.yc .m>img{margin-bottom:8px}
.yc .l{font-size:19px;opacity:.88;line-height:1.4}
.yc .v{font-weight:700;line-height:1.45;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;padding:2px 0}
.yc .s{font-size:16px;opacity:.88;line-height:1.5}
.yc .f{border-top:1px solid rgba(255,255,255,.22);padding-top:14px;display:flex;justify-content:space-between;gap:8px;font-size:13px}.yc .f b{direction:ltr}
.yc .bars{display:flex;align-items:flex-end;gap:6px;height:130px;margin-top:10px}
.yc .bars div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:5px;font-size:11px;opacity:.9}
.yc .bars i{width:100%;border-radius:5px 5px 2px 2px;background:rgba(255,255,255,.3)}.yc .bars .p i{background:#F2B654}
.yc .r{display:flex;align-items:center;gap:12px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.14)}.yc .r:last-child{border:0}
.yc .r div{min-width:0}.yc .r small{display:block;font-size:12.5px;opacity:.8}.yc .r b{display:block;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
`;

// Font CSS for the image: only the font files this page has really loaded, inlined. Left to itself the
// library fetches every weight and alphabet, which can outlast the few seconds a tap allows for sharing.
async function fontCss() {
  const norm = u => String(u || '').replace(/\s+/g, '').toUpperCase(), used = new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.weight + norm(f.unicodeRange)));
  const jobs = [];
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules; } catch (e) { continue; }
    for (const r of rules) {
      if (!(r instanceof CSSFontFaceRule)) continue;
      const g = k => r.style.getPropertyValue(k), m = /url\("?([^")]+\.woff2)"?\)/.exec(g('src'));
      if (!m || !used.has(g('font-weight') + norm(g('unicode-range')))) continue;
      jobs.push(fetch(new URL(m[1], sh.href || location.href)).then(x => x.blob()).then(b => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(b); }))
        .then(d => `@font-face{font-family:${g('font-family')};font-weight:${g('font-weight')};font-style:normal;src:url(${d}) format("woff2");unicode-range:${g('unicode-range')}}`));
    }
  }
  return (await Promise.all(jobs)).join('\n');
}

const size = s => { const n = [...String(s)].length; return n <= 9 ? 54 : n <= 14 ? 42 : n <= 24 ? 34 : 27; };

function Card({ k, d, L, lang, money, cn, amounts }) {
  const side = lang === 'ar' ? 'right' : 'left';   // names and amounts keep their own direction but line up with the card
  const loc = locale(lang), df = (s, o) => new Date(s + 'T00:00:00').toLocaleDateString(loc, o);
  const short = { day: 'numeric', month: 'long' }, mon = m => df(m + '-01', { month: 'long' }), num = n => n.toLocaleString(loc);
  const V = ({ children, z }) => <div className="v" dir="auto" style={{ fontSize: z || size(children), textAlign: side }}>{children}</div>;
  const top = d.cats[0], pct = p => Math.max(1, Math.round(p));
  let body;
  if (k === 'total') body = <><I n="money-with-wings" s={120} /><div className="l">{amounts ? L.spent : L.logged}</div><V>{amounts ? money(d.total) : L.exp(num(d.count))}</V>
    <div className="s">{amounts && <>{L.exp(num(d.count))}<br /></>}{d.first.slice(5) > '01-15' && L.since(df(d.first, short))}</div></>;
  if (k === 'cat') body = <><I n={ICON[top.c] || 'package'} s={120} /><div className="l">{L.cat}</div><V>{cn(top.c)}</V><div className="s">{L.ofAll(pct(top.pct))}{amounts && <><br />{money(top.amt)}</>}</div></>;
  if (k === 'place') body = <><I n="shopping-bags" s={120} /><div className="l">{L.place}</div><V>{d.place.name}</V><div className="s">{L.times(num(d.place.n))}{amounts && <><br />{money(d.place.amt)}</>}</div></>;
  if (k === 'peak') { const max = Math.max(...d.months.map(m => m.amt));
    body = <><I n="calendar" s={90} /><div className="l">{L.peak}</div><V>{mon(d.peak.m)}</V>{amounts && <div className="s">{money(d.peak.amt)}</div>}
      <div className="bars">{d.months.map((m, i) => <div key={m.m} className={m.m === d.peak.m ? 'p' : ''}><i style={{ height: Math.max(2, m.amt / max * 105) }} />{i + 1}</div>)}</div></>; }
  if (k === 'big') body = <><I n="gem-stone" s={120} /><div className="l">{L.big}</div><V>{d.big.name || cn(d.big.cat)}</V><div className="s">{df(d.big.date, short)}{amounts && <><br />{money(d.big.amount)}</>}</div></>;
  if (k === 'rest') body = <><I n="trophy" s={120} /><div className="l">{L.rest}</div><V>{L.days(num(d.rest.n))}</V><div className="s">{L.between(df(d.rest.after, short), df(d.rest.before, short))}</div></>;
  if (k === 'saved') body = <><I n="money-bag" s={120} /><div className="l">{L.saved}</div><V z={76}>{d.savedPct + '%'}</V><div className="s">{L.ofInc}{amounts && <><br />{money(d.income - d.total)}</>}</div></>;
  if (k === 'sum') {
    const rows = [['money-with-wings', amounts ? L.sTotal : L.sCount, amounts ? money(d.total) : num(d.count)], [ICON[top.c] || 'package', L.sCat, cn(top.c) + ' · ' + pct(top.pct) + '%'],
      d.place && ['shopping-bags', L.sPlace, d.place.name], d.peak && ['calendar', L.sPeak, mon(d.peak.m)], d.rest && ['trophy', L.sRest, L.days(num(d.rest.n))], d.savedPct != null && ['money-bag', L.sSaved, d.savedPct + '%']].filter(Boolean);
    body = <><div className="v" style={{ fontSize: 27 }}>{L.sum}</div><div>{rows.map(([ic, a, b]) => <div className="r" key={a}><I n={ic} s={38} /><div><small>{a}</small><b dir="auto" style={{ textAlign: side }}>{b}</b></div></div>)}</div></>;
  }
  const [a, b] = BG[k];
  return <div className="yc" dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ background: `radial-gradient(circle at 80% 8%,${a} 0%,${b} 78%)` }}>
    <div className="b"><img src="icon-192.png" width="30" height="30" alt="" /><span dir="ltr">Spend<em>Wise</em></span><u>{d.year}</u></div>
    <div className="m">{body}</div>
    <div className="f"><span>{L.cta}</span><b>{HOST}</b></div>
  </div>;
}

export default function YearReview({ ctx, year, notify }) {
  const { lang, live, money, cn, onClose } = ctx, L = { ...YS.en, ...(YS[lang] || {}) };
  const d = useMemo(() => yearData(live, year), [live, year]);
  const cards = useMemo(() => !d ? [] : ['total', 'cat', d.place && 'place', d.peak && 'peak', 'big', d.rest && 'rest', d.savedPct != null && 'saved', 'sum'].filter(Boolean), [d]);
  const [i, setI] = useState(0), [amounts, setAmounts] = useState(false), [busy, setBusy] = useState(false), [scale, setScale] = useState(1);
  const fonts = useRef(), out = useRef(), root = useRef(), last = cards.length - 1, at = Math.min(i, Math.max(0, last)), rtl = lang === 'ar';
  const move = n => setI(Math.max(0, Math.min(last, at + n)));
  useEffect(() => { const f = () => setScale(Math.max(.5, Math.min(1.15, (innerWidth - 24) / 360, (innerHeight - 190) / 640))); f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useEffect(() => { const was = document.activeElement; if (root.current) root.current.focus(); return () => { if (was && was.focus) was.focus(); }; }, []);
  useEffect(() => { if (!d) onClose(); }, [d]);
  // get the fonts ready before the first tap, and again when another card brings in new letters
  const prep = () => { const p = document.fonts.ready.then(fontCss); p.catch(() => {}); fonts.current = p; return p; };
  useEffect(() => { prep(); }, [at, lang]);
  if (!d) return null;
  const onKey = e => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowRight') move(rtl ? -1 : 1);
    else if (e.key === 'ArrowLeft') move(rtl ? 1 : -1);
    else if (e.key === 'Tab') {   // keep focus inside
      const f = [...root.current.querySelectorAll('button:not(:disabled),input')], a = f[0], z = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === a || document.activeElement === root.current)) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  };
  const share = async () => {
    setBusy(true);
    try {
      const node = out.current.firstChild, opt = { pixelRatio: 3, width: 360, height: 640, fontEmbedCSS: await (fonts.current || prep()).catch(prep) };
      let cv = await toCanvas(node, opt);
      if (/iphone|ipad|ipod|safari/i.test(navigator.userAgent) && !/chrome|android/i.test(navigator.userAgent)) cv = await toCanvas(node, opt);   // Safari draws images only on the second pass
      const blob = await new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('empty image'))), 'image/jpeg', 0.93));
      const f = new File([blob], 'SpendWise-' + year + '-' + cards[at] + '.jpg', { type: 'image/jpeg' });
      // cancelled by the person: done. Refused by the browser: save the image instead.
      const shared = navigator.canShare && navigator.canShare({ files: [f] }) && await navigator.share({ files: [f] }).then(() => true, e => e.name === 'AbortError');
      if (!shared) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    } catch (e) { console.error(e); notify(L.fail); }
    setBusy(false);
  };
  const p = { k: cards[at], d, L, lang, money, cn };
  return <div className="yr" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={L.title + ' ' + year} onKeyDown={onKey} style={{ outline: 'none' }}><style>{CSS}</style>
    <div className="yr-top"><div className="yr-seg" role="img" aria-label={(at + 1) + ' / ' + cards.length}>{cards.map((c, n) => <i key={c} className={n <= at ? 'on' : ''} />)}</div><button className="yr-x" aria-label={L.close} onClick={onClose}>✕</button></div>
    <div className="yr-box" dir="ltr" aria-live="polite" style={{ width: 360 * scale, height: 640 * scale }}><div style={{ transform: 'scale(' + scale + ')', transformOrigin: '0 0', width: 360 }}><Card {...p} amounts /></div></div>
    <label className="yr-amt"><input type="checkbox" checked={amounts} onChange={e => setAmounts(e.target.checked)} />{L.amounts}</label>
    <div className="yr-bot"><button className="yr-nav" disabled={at === 0} onClick={() => move(-1)}>{L.prev}</button>
      <button className="go" disabled={busy} onClick={share}>{busy ? L.making : typeof navigator.canShare === 'function' ? L.share : L.save}</button>
      <button className="yr-nav" disabled={at === last} onClick={() => move(1)}>{L.next}</button></div>
    <div ref={out} aria-hidden="true" dir="ltr" style={{ position: 'fixed', left: -9999, top: 0, width: 360, height: 640 }}><Card {...p} amounts={amounts} /></div>
  </div>;
}
