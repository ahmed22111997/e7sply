// Small UI pieces shared by the app and its lazily loaded pages.
import React,{useEffect,createContext} from 'react';
export const Ctx=createContext();
export const Ico3=({n,s=28,style})=><img src={'icons/3d/'+n+'.webp'} width={s} height={s} alt="" loading="lazy" decoding="async" style={{flex:'0 0 auto',...style}}/>;
export const PageHead=({icon,title,sub,children})=><div className="phead"><Ico3 n={icon} s={40}/><div style={{flex:1,minWidth:0}}><h2>{title}</h2>{sub&&<div className="mut sub">{sub}</div>}</div>{children}</div>;
export const Empty=({txt,icon='money-bag'})=><div className="empty"><Ico3 n={icon} s={64} style={{display:'block',margin:'0 auto 10px',opacity:.9}}/>{txt}</div>;
export const Bar=({pct})=><div className="bar"><i className={pct>=100?'b':pct>=75?'w':''} style={{width:Math.min(100,pct)+'%'}}/></div>;
export function Modal({children,onClose,sheet}){
  useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[onClose]);
  return <div className={'modal'+(sheet?' sheet':'')} onClick={onClose} role="dialog" aria-modal="true"><div className="card" onClick={e=>e.stopPropagation()}>{children}</div></div>}
export const IconBtn=({label,children,...p})=><button className="btn sec icon" aria-label={label} title={label} {...p}>{children}</button>;
