// Date, period and installment helpers shared by the app and the service worker.
export const iso=d=>{const x=new Date(d);return new Date(x.getTime()-x.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
export const today=()=>iso(new Date());
export const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
export const shiftMonth=(m,n)=>{const [y,mo]=m.split('-').map(Number);const d=new Date(y,mo-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
export const dim=m=>{const [y,mo]=m.split('-').map(Number);return new Date(y,mo,0).getDate()};
export const sum=a=>a.reduce((s,x)=>s+x.amount,0);
export const pad2=n=>String(n).padStart(2,'0');
export const pStart=(m,sd)=>m+'-'+pad2(sd||1);
export const pEnd=(m,sd)=>(!sd||sd===1)?m+'-'+pad2(dim(m)):addDays2(shiftMonth(m,1)+'-'+pad2(sd),-1);
export const inP=(d,m,sd)=>d>=pStart(m,sd)&&d<=pEnd(m,sd);
export const daysBetween=(a,b)=>Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5);
export const pDays=(m,sd)=>daysBetween(pStart(m,sd),pEnd(m,sd))+1;
export const curPeriod=sd=>{const d=today();return +d.slice(8)>=(sd||1)?d.slice(0,7):shiftMonth(d.slice(0,7),-1)};
export const addDays2=(d,n)=>{const [y,m,dd]=d.split('-').map(Number);return iso(new Date(y,m-1,dd+n))};
export const addMonths2=(d,n)=>{const [y,m,dd]=d.split('-').map(Number);const last=new Date(y,m+n,0).getDate();return iso(new Date(y,m-1+n,Math.min(dd,last)))};
export const schedule=p=>{const base=Math.floor(p.total/p.n*100)/100;return Array.from({length:p.n},(_,i)=>({i,date:p.every==='month'?addMonths2(p.first,i):addDays2(p.first,i*(+p.every||14)),amount:i===p.n-1?Math.round((p.total-base*(p.n-1))*100)/100:base,paid:(p.paid||{})[i]}))};
export const pending=plans=>plans.flatMap(p=>schedule(p).filter(s=>!s.paid).map(s=>({...s,plan:p}))).sort((a,b)=>a.date.localeCompare(b.date));
// A monthly date on day N, moved to the month's last day when the month is shorter (31 -> 30 Apr, 28/29 Feb).
export const recDate=(m,day)=>m+'-'+pad2(Math.min(+day||1,dim(m)));
