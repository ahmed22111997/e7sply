// Small UI pieces shared by the app and its lazily loaded pages.
import React,{useEffect,createContext} from 'react';
export const Ctx=createContext();
export const Ico3=({n,s=28,style})=><img src={'icons/3d/'+n+'.webp'} width={s} height={s} alt="" loading={s>30?"lazy":"eager"} decoding="async" style={{flex:'0 0 auto',...style}}/>;
export const PageHead=({icon,title,sub,children})=><div className="phead"><Ico3 n={icon} s={40}/><div style={{flex:1,minWidth:0}}><h2>{title}</h2>{sub&&<div className="mut sub">{sub}</div>}</div>{children}</div>;
export const Empty=({txt,icon='money-bag'})=><div className="empty"><Ico3 n={icon} s={64} style={{display:'block',margin:'0 auto 10px',opacity:.9}}/>{txt}</div>;
export const Bar=({pct})=><div className="bar"><i className={pct>=100?'b':pct>=75?'w':''} style={{width:Math.min(100,pct)+'%'}}/></div>;
export function Modal({children,onClose,sheet}){
  useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[onClose]);
  return <div className={'modal'+(sheet?' sheet':'')} onClick={onClose} role="dialog" aria-modal="true"><div className="card" onClick={e=>e.stopPropagation()}>{children}</div></div>}
export const IconBtn=({label,children,...p})=><button className="btn sec icon" aria-label={label} title={label} {...p}>{children}</button>;

// A number that counts up to its value (and on to a new value when it changes). Counts only while the
// page is really being drawn; the timer makes sure the true value always ends up on screen.
export function Count({to,f}){
  const [v,setV]=React.useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden?to:0);const from=React.useRef(v);
  React.useEffect(()=>{
    const a=from.current,D=650;
    if(a===to||matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden){from.current=to;setV(to);return}
    let id;const t0=performance.now();
    const step=n=>{const p=Math.min(1,Math.max(0,(n-t0)/D)),x=p>=1?to:a+(to-a)*(1-Math.pow(1-p,3));from.current=x;setV(x);if(p<1)id=requestAnimationFrame(step)};
    id=requestAnimationFrame(step);
    const end=setTimeout(()=>{cancelAnimationFrame(id);from.current=to;setV(to)},D+150);
    return()=>{cancelAnimationFrame(id);clearTimeout(end)};
  },[to]);
  return <>{f(v)}</>;
}
