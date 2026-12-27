// Date, period and installment helpers shared by the app and the service worker.
export const iso=d=>{const x=new Date(d);return new Date(x.getTime()-x.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
export const today=()=>iso(new Date());
export const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
export const shiftMonth=(m,n)=>{const [y,mo]=m.split('-').map(Number);const d=new Date(y,mo-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
export const dim=m=>{const [y,mo]=m.split('-').map(Number);return new Date(y,mo,0).getDate()};
export const sum=a=>a.reduce((s,x)=>s+x.amount,0);
export const pad2=n=>String(n).padStart(2,'0');
// A salary month. `sd` is the usual start day, or what cyc(st) returns: { d: usual day, s: { month: real start date } }
// when the user told us the salary came on another day (st.paydays, a list of dates).
const usual=(m,d)=>m+'-'+pad2(d||1);
export const pStart=(m,sd)=>sd&&sd.d?sd.s[m]||usual(m,sd.d):usual(m,sd);
export const pEnd=(m,sd)=>addDays2(pStart(shiftMonth(m,1),sd),-1);
// The salary month a pay date opens: the one whose usual start is nearest (so the 23rd and the 27th both open the month of the 25th).
export const payLabel=(date,day)=>{const m=date.slice(0,7);return [-1,0,1].map(n=>shiftMonth(m,n)).map(x=>[x,Math.abs(daysBetween(usual(x,day),date))]).sort((a,b)=>a[1]-b[1])[0][0]};
let cycKey='',cycVal=1;
export const cyc=st=>{const d=(st&&st.startDay)||1,p=(st&&st.paydays)||[];if(!p.length)return d;
  const k=d+'|'+p.join();if(k!==cycKey){const s={};[...p].sort().forEach(x=>{s[payLabel(x,d)]=x});cycKey=k;cycVal={d,s}}return cycVal};   // same object while nothing changed (used in memo deps)
// Settings after "my salary came on <date>" (or, with undo, after taking that back). The carried-over budget steps back so it is worked out again.
export const setPayday=(st,date,undo)=>{const d=st.startDay||1,l=payLabel(date,d);const keep=(st.paydays||[]).filter(x=>payLabel(x,d)!==l);
  const n={...st,paydays:(undo?keep:[...keep,date]).sort().slice(-24)};if(n.carry&&n.carry.p>=l)n.carry=n.carry.prev||null;return n};
export const inP=(d,m,sd)=>d>=pStart(m,sd)&&d<=pEnd(m,sd);
export const daysBetween=(a,b)=>Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5);
export const pDays=(m,sd)=>daysBetween(pStart(m,sd),pEnd(m,sd))+1;
export const periodOf=(d,sd)=>{const m=d.slice(0,7);for(const n of [1,0,-1])if(pStart(shiftMonth(m,n),sd)<=d)return shiftMonth(m,n);return shiftMonth(m,-2)};
export const curPeriod=sd=>periodOf(today(),sd);
export const addDays2=(d,n)=>{const [y,m,dd]=d.split('-').map(Number);return iso(new Date(y,m-1,dd+n))};
export const addMonths2=(d,n)=>{const [y,m,dd]=d.split('-').map(Number);const last=new Date(y,m+n,0).getDate();return iso(new Date(y,m-1+n,Math.min(dd,last)))};
export const schedule=p=>{const base=Math.floor(p.total/p.n*100)/100;return Array.from({length:p.n},(_,i)=>({i,date:p.every==='month'?addMonths2(p.first,i):addDays2(p.first,i*(+p.every||14)),amount:i===p.n-1?Math.round((p.total-base*(p.n-1))*100)/100:base,paid:(p.paid||{})[i]}))};
export const pending=plans=>plans.flatMap(p=>schedule(p).filter(s=>!s.paid).map(s=>({...s,plan:p}))).sort((a,b)=>a.date.localeCompare(b.date));
// A monthly date on day N, moved to the month's last day when the month is shorter (31 -> 30 Apr, 28/29 Feb).
export const recDate=(m,day)=>m+'-'+pad2(Math.min(+day||1,dim(m)));
