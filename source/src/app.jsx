import React,{useState,useEffect,useRef,useMemo,useCallback,createContext,useContext} from 'react';
import {createRoot} from 'react-dom/client';
import {Chart,registerables} from 'chart.js';
import {LayoutDashboard,ReceiptText,CalendarDays,PiggyBank,BarChart3,CreditCard,Repeat,Target,ShoppingCart,Settings as Gear,MoreHorizontal,Plus,Pencil,X,Paperclip,Undo2,LogOut,Lock,FileText,Check} from 'lucide-react';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './styles.css';
import {dueReminders} from './reminders.js';
import {iso,today,addDays,shiftMonth,dim,sum,pad2,pStart,pEnd,inP,daysBetween,pDays,curPeriod,addDays2,addMonths2,schedule,pending} from './core.js';
Chart.register(...registerables);
const Ctx=createContext();
/* in-app notices instead of alert() */
let notifyFn=m=>console.warn(m);const notify=m=>notifyFn(String(m));
/* 3D icons (Fluent Emoji 3D, MIT) */
const CATICON={'Groceries':'shopping-cart','Fish & Seafood':'fish','Vegetables & Fruits':'red-apple','Restaurants & Takeaway':'hamburger','Transportation':'automobile','Housing':'house','Utilities':'light-bulb','Shopping':'shopping-bags','Healthcare':'pill','Entertainment':'clapper-board','Tabby Installments':'credit-card','Other':'package'};
const CATCOL={'Groceries':'#1E9E73','Fish & Seafood':'#2BA3B8','Vegetables & Fruits':'#96C36A','Restaurants & Takeaway':'#E0982B','Transportation':'#4F6BED','Housing':'#8E6BBF','Utilities':'#F2C94C','Shopping':'#E58BA6','Healthcare':'#D64550','Entertainment':'#C9A66B','Tabby Installments':'#3BC7A4','Other':'#9AA7C7'};
const EXTRA=['#5B8DEF','#F28C5B','#7CC4A8','#B07CD8','#E3B341','#5FB7D4'];
const catCol=c=>CATCOL[c]||EXTRA[[...c].reduce((a,ch)=>a+ch.charCodeAt(0),0)%EXTRA.length];
const Ico3=({n,s=28,style})=><img src={'icons/3d/'+n+'.webp'} width={s} height={s} alt="" loading="lazy" decoding="async" style={{flex:'0 0 auto',...style}}/>;
const CatIcon=({c,s=26})=><Ico3 n={CATICON[c]||'package'} s={s}/>;
const PageHead=({icon,title,sub,children})=><div className="phead"><Ico3 n={icon} s={40}/><div style={{flex:1,minWidth:0}}><h2>{title}</h2>{sub&&<div className="mut sub">{sub}</div>}</div>{children}</div>;
const Empty=({txt,icon='money-bag'})=><div className="empty"><Ico3 n={icon} s={64} style={{display:'block',margin:'0 auto 10px',opacity:.9}}/>{txt}</div>;
const DEFCATS=['Groceries','Fish & Seafood','Vegetables & Fruits','Restaurants & Takeaway','Transportation','Housing','Utilities','Shopping','Healthcare','Entertainment','Tabby Installments','Other'];
const CATAR={'Groceries':'بقالة','Fish & Seafood':'أسماك ومأكولات بحرية','Vegetables & Fruits':'خضار وفواكه','Restaurants & Takeaway':'مطاعم وطلبات خارجية','Transportation':'مواصلات','Housing':'سكن','Utilities':'فواتير وخدمات','Shopping':'تسوق','Healthcare':'صحة','Entertainment':'ترفيه','Tabby Installments':'أقساط تابي','Other':'أخرى'};
const PAY=['Cash','Card','Tabby','Bank transfer','Other'];
const I18N={
en:{dashboard:'Dashboard',transactions:'Transactions',budget:'Budget',reports:'Reports',settings:'Settings',spent:'Spent this month',monthlyBudget:'Monthly budget',remaining:'Remaining',savings:'Savings',avgDay:'Average per day',topCat:'Top category',count:'Transactions',last6:'Last 6 months',byCat:'By category',daily:'Daily spending',prev:'Previous month',cur:'This month',quick:'Add purchases',hint:'Type naturally: “rice 15, eggs 8, fish 12 AED” or “2 كيلو طماطم 10 درهم”',read:'Read entries',saveAll:'Save all',item:'Item',amount:'Amount',qty:'Qty',category:'Category',date:'Date',note:'Note',payment:'Payment',income:'Income',expense:'Expense',search:'Search name, note or category',all:'All',edit:'Edit',del:'Delete',confirmDel:'Delete this transaction?',cancel:'Cancel',save:'Save',empty:'Nothing here yet.',safeDay:'Safe to spend per day',missing:'Amount missing – enter it or remove the row',today:'Today',week:'Last 7 days',month:'This month',from:'From',to:'To',min:'Min',max:'Max',setBudget:'Set monthly budget',catBudgets:'Category budgets',used:'used',w75:'reached 75% of budget',w90:'reached 90% of budget',w100:'went over budget',csv:'Export CSV',pdf:'Print / save PDF',highDay:'Highest spending day',topItems:'Most purchased items',vsBudget:'Budget vs actual',history:'Monthly history',autoReport:'Generate monthly report automatically',language:'Language',dark:'Dark mode',addCat:'Add category',exportAll:'Export backup (JSON)',importAll:'Import backup',syncNow:'Sync now',synced:'Synced',syncing:'Syncing…',pending:'pending',offline:'Offline – saved on this device',local:'Local only (not in Apps Script)',error:'Sync failed – will retry',nothingRead:'Nothing recognised. Try “item amount”.',recurring:'Repeat monthly',tx:'transactions',tabbyMonth:'Paid via Tabby this month',tabby:'Tabby',recur:'Recurring',plan:'Purchase name',total:'Total amount',nInst:'No. of installments',firstDue:'First due date',twoWeeks:'Every 2 weeks',weekly:'Every week',monthly:'Every month',addPlan:'Add installment plan',nextDue:'Next Tabby installment',owed:'Remaining to Tabby',markPaid:'Mark paid',paidOk:'Paid',overdue:'Overdue',undo:'Undo',deletedMsg:'Transaction deleted',dayOfMonth:'Day of month',add:'Add',active:'Active',ruleHint:'Added automatically every month on that day. Deleting a generated entry will not bring it back.',noPlans:'No installment plans yet.',noRules:'No recurring items yet.',delPlan:'Delete this plan?',addRule:'Add recurring item',every:'every month on day',goals:'Goals',goalName:'Goal (e.g. Trip)',target:'Target amount',saved:'Saved',addMoney:'Add',withdraw:'Withdraw',noGoals:'No goals yet.',delGoal:'Delete this goal?',receipt:'Receipt',attach:'Attach photo',bulkCat:'Set category…',bulkPay:'Set payment…',selected:'selected',dueToday:'due today',dueIn:'due in',days:'days',tabbyDue:'Tabby installment',remainingOf:'to go',calendar:'Calendar',shopping:'Shopping',quickBtns:'Quick buttons',done:'Done',bought:'Bought',price:'Price',addItems:'Add items, e.g. milk 12, eggs, bread',clearDone:'Clear bought',estimated:'Estimated total',noItems:'Your list is empty.',subsMonthly:'Recurring per month',subsYearly:'Recurring per year',nextRenewal:'next',exportExcel:'Export Excel',startDay:'Month starts on day (e.g. salary day)',weeklyEmail:'Send weekly email report (Fridays 6pm)',sendTest:'Send test email now',emailSent:'Email sent',runOut:'At this pace the budget runs out around',willSave:'At this pace you will save about',projected:'projected spending',overBudget:'You have already passed the budget',addQuick:'New quick button',readInvoice:'Read invoice (PDF or photo)',reading:'Reading…',seeText:'Show the text that was read',invoiceFail:'Could not read the file',more:'More',newTx:'New transaction',login:'Sign in to sync',loginHint:'Enter your SpendWise password to sync with your sheet. Your data stays on this device either way.',password:'Password',signIn:'Sign in',offlineOnly:'Use offline for now',wrongPw:'Wrong password, try again.',locked:'Too many wrong tries. Try again in {m} min.',aiReading:'Reading with AI…',notify:'Reminders: Tabby installments (a day before) and budget at 90%',notifyHint:'On iPhone, add the app to the Home Screen first. When the app is closed, only Android Chrome checks in the background; otherwise reminders appear when you open the app.',notifyDenied:'Notifications are blocked for this site in the browser settings.',notifyOn:'Reminders are on',signOut:'Change password / sign out',needLogin:'Sign in needed',imgErr:'Could not read the image',badFile:'Invalid backup file',popups:'Please allow pop-ups to export the PDF',excelFail:'Excel export failed (needs internet the first time)',showMore:'Show more',saved2:'Saved',imported:'Backup imported'},
ar:{dashboard:'لوحة التحكم',transactions:'المعاملات',budget:'الميزانية',reports:'التقارير',settings:'الإعدادات',spent:'المصروف هذا الشهر',monthlyBudget:'الميزانية الشهرية',remaining:'المتبقي',savings:'المدخرات',avgDay:'المتوسط اليومي',topCat:'أعلى فئة',count:'عدد المعاملات',last6:'آخر 6 أشهر',byCat:'حسب الفئة',daily:'الإنفاق اليومي',prev:'الشهر السابق',cur:'هذا الشهر',quick:'إضافة مشتريات',hint:'اكتب بشكل طبيعي: «رز 15، بيض 8، سمك 12 درهم»',read:'قراءة المدخلات',saveAll:'حفظ الكل',item:'الصنف',amount:'المبلغ',qty:'الكمية',category:'الفئة',date:'التاريخ',note:'ملاحظة',payment:'طريقة الدفع',income:'دخل',expense:'مصروف',search:'ابحث بالاسم أو الملاحظة أو الفئة',all:'الكل',edit:'تعديل',del:'حذف',confirmDel:'حذف هذه المعاملة؟',cancel:'إلغاء',save:'حفظ',empty:'لا يوجد شيء بعد.',safeDay:'المبلغ الآمن للصرف يوميًا',missing:'المبلغ ناقص – أدخله أو احذف السطر',today:'اليوم',week:'آخر 7 أيام',month:'هذا الشهر',from:'من',to:'إلى',min:'الأدنى',max:'الأعلى',setBudget:'حدد الميزانية الشهرية',catBudgets:'ميزانيات الفئات',used:'مستخدم',w75:'وصلت إلى 75% من الميزانية',w90:'وصلت إلى 90% من الميزانية',w100:'تجاوزت الميزانية',csv:'تصدير CSV',pdf:'طباعة / حفظ PDF',highDay:'أعلى يوم إنفاقًا',topItems:'الأكثر شراءً',vsBudget:'الميزانية مقابل الفعلي',history:'السجل الشهري',autoReport:'إنشاء التقرير الشهري تلقائيًا',language:'اللغة',dark:'الوضع الداكن',addCat:'إضافة فئة',exportAll:'تصدير نسخة احتياطية (JSON)',importAll:'استيراد نسخة احتياطية',syncNow:'مزامنة الآن',synced:'تمت المزامنة',syncing:'جارٍ المزامنة…',pending:'معلّق',offline:'غير متصل – محفوظ على الجهاز',local:'محلي فقط (خارج Apps Script)',error:'فشلت المزامنة – ستُعاد المحاولة',nothingRead:'لم يتم التعرف على شيء. جرّب «صنف مبلغ».',recurring:'تكرار شهري',tx:'معاملة',tabbyMonth:'المدفوع عبر تابي هذا الشهر',tabby:'تابي',recur:'متكرر',plan:'اسم المشتريات',total:'المبلغ الإجمالي',nInst:'عدد الأقساط',firstDue:'تاريخ أول قسط',twoWeeks:'كل أسبوعين',weekly:'كل أسبوع',monthly:'كل شهر',addPlan:'إضافة خطة أقساط',nextDue:'القسط القادم لتابي',owed:'المتبقي لتابي',markPaid:'تم الدفع',paidOk:'مدفوع',overdue:'متأخر',undo:'تراجع',deletedMsg:'تم حذف المعاملة',dayOfMonth:'يوم الشهر',add:'إضافة',active:'مفعّل',ruleHint:'تُضاف تلقائيًا كل شهر في هذا اليوم. حذف معاملة مُولّدة لن يعيدها.',noPlans:'لا توجد خطط أقساط بعد.',noRules:'لا توجد عناصر متكررة بعد.',delPlan:'حذف هذه الخطة؟',addRule:'إضافة عنصر متكرر',every:'كل شهر في اليوم',goals:'الأهداف',goalName:'الهدف (مثلًا: سفر)',target:'المبلغ المستهدف',saved:'المدخر',addMoney:'إضافة',withdraw:'سحب',noGoals:'لا توجد أهداف بعد.',delGoal:'حذف هذا الهدف؟',receipt:'إيصال',attach:'إرفاق صورة',bulkCat:'تغيير الفئة…',bulkPay:'تغيير طريقة الدفع…',selected:'محدد',dueToday:'مستحق اليوم',dueIn:'مستحق بعد',days:'أيام',tabbyDue:'قسط تابي',remainingOf:'متبقي',calendar:'التقويم',shopping:'المشتريات',quickBtns:'أزرار سريعة',done:'تم',bought:'اشتريته',price:'السعر',addItems:'أضف أصنافًا، مثلًا: حليب 12، بيض، خبز',clearDone:'مسح المشتراة',estimated:'الإجمالي التقديري',noItems:'القائمة فارغة.',subsMonthly:'المتكرر شهريًا',subsYearly:'المتكرر سنويًا',nextRenewal:'التالي',exportExcel:'تصدير Excel',startDay:'بداية الشهر في اليوم (مثلًا يوم الراتب)',weeklyEmail:'إرسال تقرير أسبوعي بالإيميل (الجمعة 6 مساءً)',sendTest:'إرسال إيميل تجريبي الآن',emailSent:'تم إرسال الإيميل',runOut:'بهذا المعدل ستنتهي الميزانية تقريبًا في',willSave:'بهذا المعدل ستوفّر حوالي',projected:'الإنفاق المتوقع',overBudget:'لقد تجاوزت الميزانية بالفعل',addQuick:'زر سريع جديد',readInvoice:'قراءة فاتورة (PDF أو صورة)',reading:'جارٍ القراءة…',seeText:'عرض النص الذي تمت قراءته',invoiceFail:'تعذّرت قراءة الملف',more:'المزيد',newTx:'معاملة جديدة',login:'سجّل الدخول للمزامنة',loginHint:'اكتب كلمة مرور SpendWise للمزامنة مع الشيت. بياناتك محفوظة على الجهاز في كل الأحوال.',password:'كلمة المرور',signIn:'دخول',offlineOnly:'استخدام بدون مزامنة حاليًا',wrongPw:'كلمة المرور غلط، جرّب تاني.',locked:'محاولات غلط كتير. جرّب تاني بعد {m} دقيقة.',aiReading:'بقرا الفاتورة بالذكاء الاصطناعي…',notify:'تنبيهات: أقساط تابي (قبلها بيوم) والميزانية عند 90%',notifyHint:'على الآيفون لازم تضيف التطبيق للشاشة الرئيسية الأول. والتطبيق مقفول، أندرويد كروم بس هو اللي بيشيك في الخلفية؛ غير كده التنبيه بيظهر لما تفتح التطبيق.',notifyDenied:'الإشعارات مقفولة للموقع ده من إعدادات المتصفح.',notifyOn:'التنبيهات اشتغلت',signOut:'تغيير كلمة المرور / خروج',needLogin:'مطلوب تسجيل الدخول',imgErr:'تعذّرت قراءة الصورة',badFile:'ملف النسخة الاحتياطية غير صالح',popups:'اسمح بالنوافذ المنبثقة لتصدير PDF',excelFail:'فشل تصدير Excel (يحتاج إنترنت أول مرة)',showMore:'عرض المزيد',saved2:'تم الحفظ',imported:'تم استيراد النسخة الاحتياطية'}};

/* ---------- storage (IndexedDB) ---------- */
const DB=(()=>{let p;const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open('spendwise',1);r.onupgradeneeded=()=>{r.result.createObjectStore('tx',{keyPath:'id'});r.result.createObjectStore('kv',{keyPath:'k'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const run=async(s,m,f)=>{const d=await open();return new Promise((res,rej)=>{const t=d.transaction(s,m);const q=f(t.objectStore(s));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})};
return{all:()=>run('tx','readonly',s=>s.getAll()),putMany:a=>run('tx','readwrite',s=>{a.forEach(x=>s.put(x))}),get:k=>run('kv','readonly',s=>s.get(k)).then(r=>r&&r.v),set:(k,v)=>run('kv','readwrite',s=>s.put({k,v}))}})();
/* === Netlify mode: paste your Apps Script Web App URL and key here === */
const API_URL='/.netlify/functions/api';   // Netlify proxy (keeps the key secret). Use the /exec URL directly only without Netlify Functions.
const API_KEY='';   // leave empty when using the Netlify proxy
const GAS=typeof google!=='undefined'&&google.script&&google.script.run;
/* The password is sent once to get a signed token that expires; only the token is kept on the device. */
const getTok=()=>{try{return localStorage.getItem('sw_tok')||''}catch(e){return ''}};
try{localStorage.removeItem('sw_pw')}catch(e){}   // older versions stored the password itself
const callApi=(fn,a)=>fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({fn,args:a,key:API_KEY,token:getTok()})}).then(async r=>{const t=await r.text();try{return JSON.parse(t)}catch(e){return{error:'HTTP '+r.status+' '+(t.slice(0,80)||'empty response from function')}}});
const setTok=p=>{try{p?localStorage.setItem('sw_tok',p):localStorage.removeItem('sw_tok')}catch(e){}};
const apiLogin=pw=>fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({fn:'login',pw})}).then(r=>r.json()).catch(()=>({error:'network'}));
class AuthErr extends Error{constructor(){super('unauthorized');this.auth=true}}
/* No more prompt(): an unauthorized answer raises AuthErr and the app shows its own sign-in screen once. */
const gas=(fn,...a)=>GAS?new Promise((ok,no)=>GAS.withSuccessHandler(ok).withFailureHandler(no)[fn](...a)):
 callApi(fn,a).then(r=>{
  if(r.error==='unauthorized')throw new AuthErr();
  if(r.error)throw new Error(r.error);return r.ok});

/* ---------- helpers ---------- */
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const nextDue=r=>{const d=today(),m=d.slice(0,7),c=m+'-'+pad2(r.day);return c>=d?c:shiftMonth(m,1)+'-'+pad2(r.day)};
const loadEJ=()=>window.ExcelJS?Promise.resolve(window.ExcelJS):new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';s.onload=()=>ok(window.ExcelJS);s.onerror=()=>no(new Error('could not load Excel library'));document.head.appendChild(s)});
function makeWorkbook(EJ,d){
  const wb=new EJ.Workbook();wb.creator='SpendWise';const rtl=d.lang==='ar',navy='FF0E1B3D';
  const fill=a=>({type:'pattern',pattern:'solid',fgColor:{argb:a}});
  const head=r=>{r.eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill=fill(navy);c.alignment={vertical:'middle',horizontal:'center'}});r.height=22};
  const ex=d.rows.filter(x=>x.type==='expense'),inc=d.rows.filter(x=>x.type==='income');
  const spent=ex.reduce((s,x)=>s+x.amount,0),income=inc.reduce((s,x)=>s+x.amount,0);
  const S=wb.addWorksheet('Summary',{views:[{rightToLeft:rtl,showGridLines:false}]});
  S.columns=[{width:30},{width:18},{width:12},{width:18},{width:12}];
  S.mergeCells('A1:E1');const T=S.getCell('A1');T.value='SpendWise · '+d.start+' → '+d.end;T.font={size:16,bold:true,color:{argb:'FFFFFFFF'}};T.fill=fill(navy);T.alignment={vertical:'middle',indent:1};S.getRow(1).height=32;
  [[d.t('spent'),spent],[d.t('income'),income],[d.t('savings'),income-spent],[d.t('monthlyBudget'),d.budget||0],[d.t('count'),ex.length]].forEach(([l,v],i)=>{const r=S.getRow(3+i);r.getCell(1).value=l;r.getCell(1).font={bold:true};r.getCell(2).value=v;if(i<4)r.getCell(2).numFmt='#,##0.00'});
  const byCat={};ex.forEach(x=>byCat[x.cat]=(byCat[x.cat]||0)+x.amount);
  const cats=Object.entries(byCat).sort((a,b)=>b[1]-a[1]);
  const hr=S.getRow(10);[d.t('category'),d.t('amount'),'%',d.t('budget'),d.t('used')].forEach((v,i)=>hr.getCell(i+1).value=v);head(hr);
  cats.forEach(([c,v],i)=>{const n=11+i,r=S.getRow(n),b=((d.cats.find(x=>x.n===c)||{}).b)||0;
    r.getCell(1).value=d.cn(c);
    r.getCell(2).value={formula:'SUMIFS(Transactions!$E:$E,Transactions!$B:$B,"expense",Transactions!$F:$F,A'+n+')',result:v};r.getCell(2).numFmt='#,##0.00';
    r.getCell(3).value={formula:'IF($B$3>0,B'+n+'/$B$3,0)',result:spent?v/spent:0};r.getCell(3).numFmt='0%';
    r.getCell(4).value=b||null;r.getCell(4).numFmt='#,##0.00';
    r.getCell(5).value={formula:'IF(D'+n+'>0,B'+n+'/D'+n+',"")',result:b?v/b:''};r.getCell(5).numFmt='0%';
    if(i%2)r.eachCell(c=>c.fill=fill('FFF3F4F8'))});
  const tr=S.getRow(11+cats.length);tr.getCell(1).value=d.t('total');tr.getCell(2).value={formula:'SUM(B11:B'+(10+cats.length)+')',result:spent};tr.getCell(2).numFmt='#,##0.00';tr.eachCell(c=>{c.font={bold:true};c.border={top:{style:'thin'}}});
  const X=wb.addWorksheet('Transactions',{views:[{state:'frozen',ySplit:1,rightToLeft:rtl}]});
  const toD=s=>{const [y,m,dd]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,dd))};
  const cols=[d.t('date'),'Type',d.t('item'),d.t('qty'),d.t('amount'),d.t('category'),d.t('payment'),d.t('note')];
  if(d.rows.length){X.addTable({name:'TransactionsTable',ref:'A1',headerRow:true,style:{theme:'TableStyleMedium2',showRowStripes:true},columns:cols.map(n=>({name:n,filterButton:true})),rows:d.rows.map(x=>[toD(x.date),x.type,x.name,x.qty||'',x.amount,d.cn(x.cat),x.pay||'',x.note||''])})}
  else{cols.forEach((v,i)=>X.getRow(1).getCell(i+1).value=v);head(X.getRow(1))}
  [14,10,28,10,14,24,16,28].forEach((w,i)=>X.getColumn(i+1).width=w);X.getColumn(1).numFmt='yyyy-mm-dd';X.getColumn(5).numFmt='#,##0.00';
  const D=wb.addWorksheet('Daily',{views:[{state:'frozen',ySplit:1,rightToLeft:rtl}]});
  D.columns=[{width:14},{width:16},{width:18}];[d.t('date'),d.t('spent'),'Σ'].forEach((v,i)=>D.getRow(1).getCell(i+1).value=v);head(D.getRow(1));
  const per={};ex.forEach(x=>per[x.date]=(per[x.date]||0)+x.amount);
  const n=daysBetween(d.start,d.end)+1;let cum=0;
  for(let i=0;i<n;i++){const ds=addDays2(d.start,i),r=D.getRow(2+i);cum+=per[ds]||0;r.getCell(1).value=toD(ds);r.getCell(1).numFmt='yyyy-mm-dd';r.getCell(2).value=per[ds]||0;r.getCell(2).numFmt='#,##0.00';r.getCell(3).value={formula:'SUM(B$2:B'+(2+i)+')',result:cum};r.getCell(3).numFmt='#,##0.00';if(i%2)r.eachCell(c=>c.fill=fill('FFF3F4F8'))}
  return wb}
const loadScript=(src,g)=>window[g]?Promise.resolve(window[g]):new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=()=>ok(window[g]);s.onerror=()=>no(new Error('could not load '+g+' (needs internet the first time)'));document.head.appendChild(s)});
const loadPDF=()=>loadScript('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js','pdfjsLib').then(l=>{l.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';return l});
const loadOCR=()=>loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js','Tesseract');
async function pdfText(pdf){let out='';for(let p=1;p<=pdf.numPages;p++){const pg=await pdf.getPage(p);const tc=await pg.getTextContent();const rows={};tc.items.forEach(it=>{const y=Math.round(it.transform[5]/3);(rows[y]=rows[y]||[]).push(it)});Object.keys(rows).sort((a,b)=>b-a).forEach(y=>{out+=rows[y].sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str).join(' ')+'\n'})}return out}
async function pdfToImage(pdf){try{const pg=await pdf.getPage(1);const v0=pg.getViewport({scale:1});const vp=pg.getViewport({scale:Math.min(2,1000/v0.width)});const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;return c.toDataURL('image/jpeg',.7)}catch(e){return null}}
const isPdf=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name||'');
const getRcp=async x=>{let v=await DB.get('rcp:'+x.id);if(v)return v;if(x.receipt&&(GAS||API_URL)){v=await gas('getReceipt',x.receipt);if(v)await DB.set('rcp:'+x.id,v);return v||null}return null};
/* Invoice reading with Claude through the Netlify function. Returns null when it isn't set up or fails, so the caller falls back to reading on the phone. */
const b64=f=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(f)});
const aiInvoice=async(f,img,cats)=>{try{
  const pdf=isPdf(f)&&f.size<4e6;const data=pdf?await b64(f):img&&img.split(',')[1];if(!data)return null;
  const r=await fetch('/.netlify/functions/invoice',{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({token:getTok(),mediaType:pdf?'application/pdf':'image/jpeg',data,cats:cats.map(c=>c.n)})}).then(x=>x.json());
  if(!r.ok)return null;const o=r.ok;const store=(o.store||'').trim(),items=(o.items||'').trim();
  return{name:(store&&items?store+' – '+items:store||items||'Invoice').slice(0,80),amount:o.amount>0?String(o.amount):'',date:o.date||'',cat:o.category||'Other',pay:o.payment||'Cash',note:[o.invoice_no?'Invoice '+o.invoice_no:'',o.currency&&o.currency!=='AED'?o.currency:''].filter(Boolean).join(' · ')}
}catch(e){return null}};
const toReceipt=async f=>{if(isPdf(f)){const L=await loadPDF();const pdf=await L.getDocument({data:await f.arrayBuffer()}).promise;const im=await pdfToImage(pdf);if(!im)throw new Error('pdf render');return im}return shrink(f)};
function parseInvoice(text,cats){
  const T=norm(text).replace(/[\u200e\u200f]/g,'');
  const lines=T.split(/\n+/).map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean);
  const dec=s=>(s.match(/\d{1,3}(?:,\d{3})+\.\d{1,2}|\d+\.\d{1,2}/g)||[]).map(x=>+x.replace(/,/g,''));
  const bad=/excluding|باستثناء|taxable|sub\s*total|subtotal|discount|vat\s*(amt|rate)/i,incl=/including\s*vat|incl\.?\s*vat|inclusive\s*of\s*vat/ig;
  const pri=[/including\s*vat|incl\.?\s*vat|inclusive\s*of\s*vat|شامل/i,/grand\s*total|total\s*amount|amount\s*due|total\s*due|balance\s*due|net\s*payable|إجمالي|اجمالي|الإجمالي|الاجمالي|المجموع|المبلغ\s*المستحق/i,/\btotal\b/i];
  let amount='';
  for(const re of pri){for(let i=lines.length-1;i>=0;i--){const l=lines[i];if(re.test(l)&&!bad.test(l)&&!/\bvat\b/i.test(l.replace(incl,''))){const n=dec(l);if(n.length){amount=Math.max(...n);break}}}if(amount!=='')break}
  if(amount===''){const n=dec(T);if(n.length)amount=Math.max(...n)}
  const valid=(d,m,y)=>m>=1&&m<=12&&d>=1&&d<=31&&y>=2000&&y<=2100;
  const dates=l=>{const o=[];for(const m of l.matchAll(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})\b/g)){const a=+m[1],b=+m[2],y=+m[3];if(!valid(a,b,y))continue;const A=y+'-'+pad2(b)+'-'+pad2(a);if(a<=12&&b<=12&&a!==b){const B=y+'-'+pad2(a)+'-'+pad2(b),nw=new Date(today()+'T00:00:00');o.push(Math.abs(new Date(B+'T00:00:00')-nw)<Math.abs(new Date(A+'T00:00:00')-nw)?B:A)}else o.push(A)}for(const m of l.matchAll(/\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/g))if(valid(+m[3],+m[2],+m[1]))o.push(m[1]+'-'+pad2(+m[2])+'-'+pad2(+m[3]));return o};
  let date='';
  for(const l of lines){if(/date|تاريخ|التاريخ/i.test(l)){const d=dates(l);if(d.length){date=d[0];break}}}
  if(!date)for(const l of lines){const d=dates(l);if(d.length){date=d[0];break}}
  const clean=s=>s.replace(/[^\x20-\x7E]+/g,' ').replace(/(^|\s)[.\-,:;]+(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
  let vendor='';const sm=T.match(/(?:seller\s*name|merchant(?:\s*name)?|vendor|sold\s*by|اسم\s*البائع)\s*[:：]\s*([^\n]+)/i);
  if(sm)vendor=clean(sm[1]);
  if(vendor.length<2){const cm=T.match(/\b([A-Z][A-Za-z0-9&'.\- ]{1,30}?\s(?:LLC|L\.L\.C|Ltd|Limited|Inc|Co|Trading|Est|FZE|FZ-LLC|FZCO|Corp))\b/);if(cm)vendor=cm[1].trim()}
  if(vendor.length<2){const fl=lines.find(l=>/[A-Za-z\u0600-\u06FF]{3,}/.test(l)&&!/invoice|receipt|tax|فاتورة|إيصال/i.test(l));if(fl)vendor=(clean(fl)||fl).slice(0,40)}
  let item='';for(const l of lines){const m=l.match(/^\d{1,2}\s+([A-Za-z][A-Za-z0-9 &'\/.\-]{3,50}?)\s+\d+(?:\.\d+)?\s+\d+\.\d{2}/);if(m){item=m[1].trim();break}}
  const inv=(T.match(/invoice\s*(?:no|number|#)\.?\s*[:.]?\s*([A-Z0-9][A-Z0-9\-\/]{3,})/i)||[])[1]||(T.match(/\b[A-Z]{2,10}-\d{4,}\b/)||[])[0]||'';
  const tabby=/tabby|تابي/i.test(text);
  return{name:(vendor&&item?vendor+' – '+item:vendor||item||'Invoice').slice(0,80),amount:amount===''?'':String(amount),date,note:inv?'Invoice '+inv:'',cat:guessCat(vendor+' '+item,cats,tabby),pay:tabby?'Tabby':'Cash'}}
const shrink=file=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,900/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.7))};im.onerror=rej;im.src=r.result};r.onerror=rej;r.readAsDataURL(file)});
const ensureCat=s=>s.cats.some(c=>c.n==='Tabby Installments')?s:{...s,cats:[...s.cats,{n:'Tabby Installments',b:0}]};

/* ---------- smart entry parser ---------- */
const AR='٠١٢٣٤٥٦٧٨٩';
const norm=s=>s.replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/٫/g,'.').replace(/[،؛]/g,',');
const CURW=/^(aed|dh|dhs|dirham|dirhams|د\.?إ|درهم|دراهم)$/i;
const UNITW=/^(kg|kgs|g|gm|l|ltr|pcs|pc|x|كيلو|كغ|كجم|جرام|غرام|لتر|حبة|حبات|قطعة|علبة)$/i;
const FILL=new Set(['tabby','تابي','bought','buy','paid','spent','for','and','at','on','the','a','of','today','yesterday','اشتريت','دفعت','صرفت','ب','بـ','في','اليوم','أمس','امس','و']);
const KEYS=[['Fish & Seafood',/fish|shrimp|salmon|tuna|prawn|سمك|روبيان|جمبري|سلمون|سالمون|هامور/i],['Vegetables & Fruits',/tomato|potato|onion|apple|banana|fruit|veg|cucumber|طماطم|بطاطس|بصل|تفاح|موز|خضار|فواكه|خيار|برتقال/i],['Groceries',/rice|riz|egg|milk|bread|sugar|flour|oil|chicken|meat|cheese|رز|أرز|ارز|بيض|حليب|خبز|سكر|دقيق|زيت|دجاج|لحم|جبن|grocer|supermarket|super market|hypermarket|carrefour|lulu|spinneys|بقالة|سوبرماركت|سوبر ماركت|هايبر|كارفور|لولو/i],['Restaurants & Takeaway',/restaurant|cafe|coffee|pizza|burger|lunch|dinner|مطعم|قهوة|كافيه|بيتزا|برجر|غداء|عشاء|food|mcdonald|kfc|takeaway|وجبة|ماكدونالدز/i],['Transportation',/taxi|uber|careem|fuel|petrol|metro|salik|parking|bus|تاكسي|بنزين|مترو|سالك|موقف|باص/i],['Housing',/rent|إيجار|ايجار/i],['Utilities',/dewa|electric|water|internet|etisalat|phone|كهرباء|ماء|مياه|انترنت|إنترنت|ديوا|فاتورة/i],['Healthcare',/pharmacy|doctor|medicine|clinic|صيدلية|دواء|طبيب|عيادة/i],['Entertainment',/cinema|netflix|game|movie|سينما|نتفلكس|لعبة|فيلم/i],['Shopping',/clothes|shoes|shirt|bag|ملابس|حذاء|قميص|شنطة|noon|amazon|namshi|shein|jewel|gold|eagle|ikea|mall|نون|أمازون|ذهب|مجوهرات|المول/i]];
const guessCat=(name,cats,tabby)=>{const c=cats.find(x=>name.toLowerCase().includes(x.n.toLowerCase())&&!DEFCATS.includes(x.n));if(c)return c.n;const k=KEYS.find(([,r])=>r.test(name));return k?k[0]:(tabby?'Tabby Installments':'Other')};
function parse(text,cats){
  const tabby=/tabby|تابي/i.test(text);const t=norm(text);const date=/yesterday|أمس|امس/i.test(t)?addDays(-1):today();
  return t.split(/[\n,;]+|\.(?!\d)|\s+and\s+|\s+و\s+/i).map(s=>s.trim()).filter(Boolean).map(seg=>{
    const tk=seg.replace(/(\d)([A-Za-z\u0600-\u06FF])/g,'$1 $2').replace(/([A-Za-z\u0600-\u06FF])(\d)/g,'$1 $2').split(/\s+/);
    const nums=tk.map((w,i)=>/^\d+(\.\d+)?$/.test(w)?i:-1).filter(i=>i>=0);
    if(!nums.length&&!tk.some(w=>!FILL.has(w.toLowerCase())&&!CURW.test(w)))return null;
    let ai=nums.find(i=>CURW.test(tk[i+1]||''));if(ai===undefined&&nums.length)ai=nums[nums.length-1];
    let qi=nums.find(i=>i!==ai&&(i===0||UNITW.test(tk[i+1]||'')));
    const qty=qi===undefined?'':tk[qi]+(UNITW.test(tk[qi+1]||'')?' '+tk[qi+1]:'');
    const name=tk.filter((w,i)=>i!==ai&&i!==qi&&!CURW.test(w)&&!UNITW.test(w)&&!FILL.has(w.toLowerCase())&&!/^\d+(\.\d+)?$/.test(w)).join(' ').trim();
    return{key:uid(),name:name||(tabby?'Tabby':'—'),amount:ai===undefined?'':tk[ai],qty,cat:guessCat(name,cats,tabby),pay:tabby?'Tabby':'Cash',date};
  }).filter(Boolean);
}

/* ---------- small components ---------- */
function ChartBox({type,data,options}){const r=useRef(),c=useRef();const {st}=useContext(Ctx);const dark=!!st.dark;
  useEffect(()=>{c.current&&c.current.destroy();
    const tx=dark?'#AEB8D0':'#6B7385',grid=dark?'rgba(255,255,255,.07)':'rgba(14,27,61,.06)';
    const axes=type==='doughnut'?{}:{scales:{x:{ticks:{color:tx},grid:{display:false},border:{display:false}},y:{beginAtZero:true,ticks:{color:tx},grid:{color:grid},border:{display:false}}}};
    c.current=new Chart(r.current,{type,data,options:{responsive:true,maintainAspectRatio:false,cutout:type==='doughnut'?'68%':undefined,...axes,
      elements:{arc:{borderWidth:type==='doughnut'?3:0,borderColor:dark?'#141F3A':'#fff'}},
      plugins:{legend:{display:type==='doughnut'||data.datasets.length>1,position:'bottom',labels:{color:tx,usePointStyle:true,boxWidth:8,padding:14,font:{family:"'IBM Plex Sans Arabic',system-ui"}}},
        tooltip:{backgroundColor:'#0E1B3D',padding:10,cornerRadius:10,titleFont:{family:"'IBM Plex Sans Arabic'"},bodyFont:{family:"'IBM Plex Sans Arabic'"}}},...options}});
    return()=>c.current.destroy()},[JSON.stringify(data),type,dark]);
  return <div style={{height:240}}><canvas ref={r}/></div>}
const Bar=({pct})=><div className="bar"><i className={pct>=100?'b':pct>=75?'w':''} style={{width:Math.min(100,pct)+'%'}}/></div>;

function Modal({children,onClose,sheet}){
  useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[onClose]);
  return <div className={'modal'+(sheet?' sheet':'')} onClick={onClose} role="dialog" aria-modal="true"><div className="card" onClick={e=>e.stopPropagation()}>{children}</div></div>}
const IconBtn=({label,children,...p})=><button className="btn sec icon" aria-label={label} title={label} {...p}>{children}</button>;

function TxForm({tx,onSave,onCancel}){const {t,st,cn}=useContext(Ctx);
  const [f,setF]=useState({type:'expense',name:'',amount:'',qty:'',cat:'Other',date:today(),note:'',pay:'Cash',...tx});
  const [rc,setRc]=useState(null);const [dirty,setDirty]=useState(false);
  useEffect(()=>{if(f.id&&(f.hasReceipt||f.receipt))getRcp(f).then(v=>setRc(v||null)).catch(()=>{})},[]);
  const s=k=>e=>setF({...f,[k]:e.target.value});const bad=!(+f.amount>0)||!f.name.trim();
  return <div className="grid">
    <div className="row"><select value={f.type} onChange={s('type')}><option value="expense">{t('expense')}</option><option value="income">{t('income')}</option></select><input type="date" value={f.date} onChange={s('date')}/></div>
    <input placeholder={t('item')} value={f.name} onChange={s('name')}/>
    <div className="row"><input type="number" min="0" step="0.01" placeholder={t('amount')} value={f.amount} onChange={s('amount')}/><input placeholder={t('qty')} value={f.qty} onChange={s('qty')}/></div>
    <div className="row"><select value={f.cat} onChange={s('cat')}>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select><select value={f.pay} onChange={s('pay')}>{PAY.map(p=><option key={p}>{p}</option>)}</select></div>
    <input placeholder={t('note')} value={f.note} onChange={s('note')}/>
    <div className="row" style={{alignItems:'center'}}><label className="btn sec" style={{flex:'0 0 auto',textAlign:'center'}}><Paperclip size={16}/> {t('attach')}<input type="file" accept="image/*,application/pdf" hidden onChange={async e=>{const fl=e.target.files[0];if(fl){try{setRc(await toReceipt(fl));setDirty(true)}catch(x){notify(t('imgErr'))}}}}/></label>{rc&&<><img src={rc} alt="" style={{height:48,borderRadius:8,flex:'0 0 auto'}}/><IconBtn label={t('del')} onClick={()=>{setRc(null);setDirty(true)}}><X size={16}/></IconBtn></>}</div>
    <div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={onCancel}>{t('cancel')}</button><button className="btn" disabled={bad} style={{opacity:bad?.5:1}} onClick={async()=>{if(dirty)await DB.set('rcp:'+f.id,rc||'');onSave({...f,amount:+f.amount,name:f.name.trim(),hasReceipt:dirty?!!rc:!!(f.hasReceipt||f.receipt),receipt:dirty?'':(f.receipt||'')})}}>{t('save')}</button></div></div>}

function QuickAdd(){const {t,st,cn,saveTx}=useContext(Ctx);
  const [text,setText]=useState('');const [rows,setRows]=useState(null);const [type,setType]=useState('expense');const [busy,setBusy]=useState('');const [raw,setRaw]=useState('');
  const read=()=>{setRaw('');setRows(parse(text,st.cats))};
  const ocr=async src=>{const T=await loadOCR();const r=await T.recognize(src,'ara+eng',{logger:m=>{if(m.status==='recognizing text')setBusy(t('reading')+' '+Math.round(m.progress*100)+'%')}});return r.data.text};
  const readFile=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
    try{if(!GAS&&API_URL){setBusy(t('aiReading'));const img=await toReceipt(f).catch(()=>null);const r=await aiInvoice(f,img,st.cats);
        if(r){setRaw('');setType('expense');setRows([{key:uid(),name:r.name,amount:r.amount,qty:'',cat:r.cat,date:r.date||today(),pay:r.pay,note:r.note,rcp:img}]);return}}
      setBusy(t('reading'));let tx='',img=null;
      if(isPdf(f)){const L=await loadPDF();const pdf=await L.getDocument({data:await f.arrayBuffer()}).promise;tx=await pdfText(pdf);img=await pdfToImage(pdf);if(tx.replace(/\s/g,'').length<20){if(!img)throw new Error('empty pdf');tx=await ocr(img)}}
      else{img=await shrink(f);tx=await ocr(f)}
      const inv=parseInvoice(tx,st.cats);setRaw(tx);setType('expense');
      setRows([{key:uid(),name:inv.name,amount:inv.amount,qty:'',cat:inv.cat,date:inv.date||today(),pay:inv.pay,note:inv.note,rcp:img}]);
    }catch(x){notify(t('invoiceFail')+': '+(x.message||x))}finally{setBusy('')}};
  const upd=(k,key,v)=>setRows(rows.map(r=>r.key===key?{...r,[k]:v}:r));
  const ok=rows&&rows.filter(r=>+r.amount>0);const anyMissing=rows&&rows.some(r=>!(+r.amount>0));
  const commit=async()=>{const recs=ok.map(r=>({id:uid(),r}));for(const x of recs)if(x.r.rcp)await DB.set('rcp:'+x.id,x.r.rcp);
    saveTx(recs.map(({id,r})=>({id,type,name:r.name,amount:+r.amount,qty:r.qty,cat:r.cat,date:r.date,note:r.note||'',pay:r.pay||'Cash',hasReceipt:!!r.rcp})));setRows(null);setText('');setRaw('')};
  return <div className="card" style={{marginBottom:14}}><h3>{t('quick')}</h3>
    <textarea value={text} onChange={e=>setText(e.target.value)} placeholder={t('hint')} dir="auto"/>
    <div className="row" style={{marginTop:8}}><select style={{maxWidth:150}} value={type} onChange={e=>setType(e.target.value)}><option value="expense">{t('expense')}</option><option value="income">{t('income')}</option></select><button className="btn" onClick={read} disabled={!text.trim()}>{t('read')}</button><label className="btn sec" style={{flex:'0 0 auto',textAlign:'center'}}><FileText size={16}/> {t('readInvoice')}<input type="file" accept="application/pdf,image/*" hidden onChange={readFile}/></label></div>{busy&&<div className="mut" style={{marginTop:8}}>{busy}</div>}
    {rows&&(rows.length===0?<p className="mut">{t('nothingRead')}</p>:<div style={{marginTop:12,overflowX:'auto'}}><table><tbody>{rows.map(r=><tr key={r.key}>
      <td><input value={r.name} onChange={e=>upd('name',r.key,e.target.value)} dir="auto"/>{r.note!==undefined&&<input style={{marginTop:6}} value={r.note||''} placeholder={t('note')} onChange={e=>upd('note',r.key,e.target.value)} dir="auto"/>}{r.rcp&&<div className="mut" style={{fontSize:12,marginTop:4}}>📎 {t('receipt')}</div>}</td>
      <td style={{width:90}}><input type="number" placeholder={t('amount')} value={r.amount} style={!(+r.amount>0)?{borderColor:'var(--bad)'}:{}} onChange={e=>upd('amount',r.key,e.target.value)}/></td>
      <td style={{width:90}}><input value={r.qty} placeholder={t('qty')} onChange={e=>upd('qty',r.key,e.target.value)}/></td>
      <td><select value={r.cat} onChange={e=>upd('cat',r.key,e.target.value)}>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select></td>
      <td style={{width:110}}><select value={r.pay||'Cash'} onChange={e=>upd('pay',r.key,e.target.value)}>{PAY.map(p=><option key={p}>{p}</option>)}</select></td>
      <td style={{width:130}}><input type="date" value={r.date} onChange={e=>upd('date',r.key,e.target.value)}/></td>
      <td><IconBtn label={t('del')} onClick={()=>setRows(rows.filter(x=>x.key!==r.key))}><X size={16}/></IconBtn></td></tr>)}</tbody></table>
      {anyMissing&&<div className="alert w" style={{marginTop:10}}>{t('missing')}</div>}
      {raw&&<details style={{margin:'10px 0'}}><summary className="mut">{t('seeText')}</summary><pre style={{whiteSpace:'pre-wrap',fontSize:12,maxHeight:200,overflow:'auto'}}>{raw}</pre></details>}
      <button className="btn" disabled={!ok.length} style={{opacity:ok.length?1:.5}} onClick={commit}>{t('saveAll')} ({ok.length})</button></div>)}
  </div>}

/* ---------- pages ---------- */
function Dashboard(){const {t,live,st,money,month,cn,alerts}=useContext(Ctx);
  const sd=st.startDay||1;const ex=live.filter(x=>x.type==='expense'),inM=(a,m)=>a.filter(x=>inP(x.date,m,sd));
  const cur=inM(ex,month),prev=inM(ex,shiftMonth(month,-1)),inc=sum(inM(live.filter(x=>x.type==='income'),month));
  const total=sum(cur),D=pDays(month,sd),isNow=month===curPeriod(sd),elapsed=isNow?daysBetween(pStart(month,sd),today())+1:D,left=isNow?D-elapsed+1:0;
  const byCat={};cur.forEach(x=>byCat[x.cat]=(byCat[x.cat]||0)+x.amount);const top=Object.entries(byCat).sort((a,b)=>b[1]-a[1])[0];
  const rem=st.budget-total;const pend=pending(st.plans||[]);
  const days=(a,m)=>Array.from({length:pDays(m,sd)},(_,i)=>sum(a.filter(x=>x.date===addDays2(pStart(m,sd),i))));
  let fc=null;if(isNow&&total>0&&elapsed>0){const avg=total/elapsed,proj=avg*D;if(st.budget>0){if(total>=st.budget)fc={bad:true,txt:t('overBudget')};else if(proj>st.budget)fc={bad:true,txt:t('runOut')+' '+addDays2(pStart(month,sd),Math.max(0,Math.floor(st.budget/avg)-1))+' ('+t('projected')+' '+money(proj)+')'};else fc={bad:false,txt:t('willSave')+' '+money(st.budget-proj)+' ('+t('projected')+' '+money(proj)+')'}}else fc={bad:false,txt:t('projected')+' '+money(proj)}}
  const months=Array.from({length:6},(_,i)=>shiftMonth(month,i-5));
  const pct=st.budget>0?total/st.budget*100:0;
  const K=(l,v,ic)=><div className="card kpi">{ic&&<Ico3 n={ic} s={30}/>}<div style={{minWidth:0}}><small>{l}</small><b>{v}</b></div></div>;
  const tab=sum(cur.filter(x=>x.pay==='Tabby'));
  return <div><PageHead icon="chart-increasing" title={t('dashboard')} sub={pStart(month,sd)+' → '+pEnd(month,sd)}/><Alerts/>{pend.filter(x=>x.date<=addDays(2)).map(x=><div key={x.plan.id+x.i} className={'alert '+(x.date<today()?'b':'w')}>{t('tabbyDue')}: {x.plan.name} ({x.i+1}/{x.plan.n}) · {money(x.amount)} — {x.date<today()?t('overdue'):x.date===today()?t('dueToday'):t('dueIn')+' '+Math.round((new Date(x.date)-new Date(today()))/864e5)+' '+t('days')}</div>)}
    <div className="hero"><div className="hero-top"><div><small>{t('spent')}</small><b className="big">{money(total)}</b></div><Ico3 n="money-bag" s={68}/></div>
      {st.budget>0&&<><Bar pct={pct}/><div className="hero-foot"><span>{Math.round(pct)}% {t('used')} · {money(st.budget)}</span><span>{t('remaining')} <b>{money(rem)}</b></span></div></>}
      {fc&&<div className={'hero-fc '+(fc.bad?'bad':'ok')}>{fc.txt}</div>}</div>
    <QuickAdd/><QuickButtons/>
    <div className="grid kpis">{K(t('avgDay'),money(total/Math.max(1,elapsed)),'coin')}{K(t('topCat'),top?cn(top[0]):'—',top?(CATICON[top[0]]||'package'):'bar-chart')}{K(t('count'),cur.length,'receipt')}{K(t('savings'),inc?money(inc-total):'—','gem-stone')}{isNow&&st.budget>0&&K(t('safeDay'),money(Math.max(0,rem)/Math.max(1,left)),'light-bulb')}{tab>0&&K(t('tabbyMonth'),money(tab),'credit-card')}{pend.length>0&&K(t('nextDue'),money(pend[0].amount)+' · '+pend[0].date.slice(5),'spiral-calendar')}{pend.length>0&&K(t('owed'),money(pend.reduce((a,x)=>a+x.amount,0)),'credit-card')}</div>
    <div className="grid two"><div className="card"><h3>{t('last6')}</h3><ChartBox type="bar" data={{labels:months,datasets:[{data:months.map(m=>sum(inM(ex,m))),backgroundColor:months.map(m=>m===month?'#E0982B':'#E0982B66'),borderRadius:8,maxBarThickness:38}]}}/></div>
    <div className="card"><h3>{t('byCat')}</h3>{top?<ChartBox type="doughnut" data={{labels:Object.keys(byCat).map(cn),datasets:[{data:Object.values(byCat),backgroundColor:Object.keys(byCat).map(catCol)}]}}/>:<Empty txt={t('empty')} icon="bar-chart"/>}</div></div>
    <div className="card"><h3>{t('daily')}</h3><ChartBox type="line" data={{labels:Array.from({length:D},(_,i)=>i+1),datasets:[{label:t('cur'),data:days(cur,month),borderColor:'#E0982B',backgroundColor:'#E0982B26',fill:true,tension:.35,pointRadius:0,pointHoverRadius:4,borderWidth:2.5},{label:t('prev'),data:days(prev,shiftMonth(month,-1)).slice(0,D),borderColor:'#9AA7C7',borderDash:[5,4],tension:.35,pointRadius:0,borderWidth:2}]}}/></div></div>}

function Alerts(){const {t,alerts}=useContext(Ctx);return <div>{alerts.map((a,i)=><div key={i} className={'alert '+(a.p>=100?'b':'w')}>{a.n} — {t(a.p>=100?'w100':a.p>=90?'w90':'w75')}</div>)}</div>}

function Transactions(){const {t,live,money,cn,saveTx,delTx,delMany,st}=useContext(Ctx);const [sel,setSel]=useState({});const [rcv,setRcv]=useState(null);
  const [f,setF]=useState({q:'',cat:'',pay:'',from:'',to:'',min:'',max:''});const [ed,setEd]=useState(null);const [dl,setDl]=useState(null);const s=k=>e=>setF({...f,[k]:e.target.value});
  const list=live.filter(x=>{const q=f.q.toLowerCase();return(!q||(x.name+' '+x.note+' '+x.cat+' '+cn(x.cat)).toLowerCase().includes(q))&&(!f.cat||x.cat===f.cat)&&(!f.pay||x.pay===f.pay)&&(!f.from||x.date>=f.from)&&(!f.to||x.date<=f.to)&&(!f.min||x.amount>=+f.min)&&(!f.max||x.amount<=+f.max)}).sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt-a.updatedAt);
  const e=live.filter(x=>x.type==='expense'),T=sum(e.filter(x=>x.date===today())),W=sum(e.filter(x=>x.date>=addDays(-6))),M=sum(e.filter(x=>inP(x.date,curPeriod(st.startDay||1),st.startDay||1)));
  const ids=list.filter(x=>sel[x.id]).map(x=>x.id);
  const bulk=patch=>{saveTx(ids.map(id=>({...live.find(x=>x.id===id),...patch})));setSel({})};
  const showRc=async x=>{try{const v=await getRcp(x);if(v)setRcv(v);else notify(t('invoiceFail'))}catch(e){notify(t('invoiceFail')+': '+(e.message||e))}};
  const [lim,setLim]=useState(60);const shown=list.slice(0,lim);
  return <div><PageHead icon="receipt" title={t('transactions')}/>
    <div className="grid kpis k3">{[[t('today'),T],[t('week'),W],[t('month'),M]].map(([l,v])=><div key={l} className="card kpi"><div><small>{l}</small><b>{money(v)}</b></div></div>)}</div>
    <div className="card" style={{marginBottom:14}}><div className="row"><input placeholder={t('search')} value={f.q} onChange={s('q')} dir="auto" style={{flex:2}}/><select value={f.cat} onChange={s('cat')}><option value="">{t('all')}</option>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select><select value={f.pay} onChange={s('pay')}><option value="">{t('payment')}</option>{PAY.map(p=><option key={p}>{p}</option>)}</select></div>
    <div className="row" style={{marginTop:8}}><input type="date" title={t('from')} value={f.from} onChange={s('from')}/><input type="date" title={t('to')} value={f.to} onChange={s('to')}/><input type="number" placeholder={t('min')} value={f.min} onChange={s('min')}/><input type="number" placeholder={t('max')} value={f.max} onChange={s('max')}/></div></div>
    {ids.length>0&&<div className="card" style={{marginBottom:14,position:'sticky',top:60,zIndex:3}}><div className="row"><b style={{flex:'0 0 auto'}}>{ids.length} {t('selected')}</b>
      <select defaultValue="" onChange={e=>{if(e.target.value){bulk({cat:e.target.value});e.target.value=''}}}><option value="">{t('bulkCat')}</option>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select>
      <select defaultValue="" onChange={e=>{if(e.target.value){bulk({pay:e.target.value});e.target.value=''}}}><option value="">{t('bulkPay')}</option>{PAY.map(p=><option key={p}>{p}</option>)}</select>
      <button className="btn red" onClick={()=>{delMany(ids.map(id=>live.find(x=>x.id===id)));setSel({})}}>{t('del')}</button><button className="btn sec" onClick={()=>setSel({})}>{t('cancel')}</button></div></div>}
    <div className="card" style={{overflowX:'auto'}}>{list.length?<><table className="txt"><thead><tr><th style={{width:30}}><input type="checkbox" checked={list.length>0&&ids.length===list.length} onChange={e=>setSel(e.target.checked?Object.fromEntries(list.map(x=>[x.id,true])):{})}/></th><th>{t('date')}</th><th>{t('item')}</th><th className="hide-s">{t('category')}</th><th>{t('amount')}</th><th/></tr></thead><tbody>{shown.map(x=><tr key={x.id}>
      <td><input type="checkbox" checked={!!sel[x.id]} onChange={e=>setSel({...sel,[x.id]:e.target.checked})}/></td><td className="mut nowrap">{x.date.slice(5)}</td><td><div className="itm"><CatIcon c={x.cat}/><div style={{minWidth:0}}>{x.name}{x.pay==='Tabby'&&<span className="tag" style={{marginInlineStart:6}}>Tabby</span>}{x.qty&&<span className="mut"> · {x.qty}</span>}{x.note&&<div className="mut" style={{fontSize:12}}>{x.note}</div>}</div></div></td><td className="hide-s"><span className="tag" style={{background:catCol(x.cat)+'22',color:'var(--tx)'}}>{cn(x.cat)}</span></td>
      <td className="nowrap" style={{color:x.type==='income'?'var(--ok)':'inherit',fontWeight:600}}>{x.type==='income'?'+':''}{money(x.amount)}</td>
      <td className="nowrap"><div className="acts">{(x.hasReceipt||x.receipt)&&<IconBtn label={t('receipt')} onClick={()=>showRc(x)}><Paperclip size={16}/></IconBtn>}<IconBtn label={t('edit')} onClick={()=>setEd(x)}><Pencil size={16}/></IconBtn><IconBtn label={t('del')} onClick={()=>setDl(x)}><X size={16}/></IconBtn></div></td></tr>)}</tbody></table>{list.length>lim&&<div style={{textAlign:'center',marginTop:12}}><button className="btn sec" onClick={()=>setLim(lim+100)}>{t('showMore')} ({list.length-lim})</button></div>}</>:<Empty txt={t('empty')} icon="receipt"/>}</div>
    {rcv&&<Modal onClose={()=>setRcv(null)}><img alt="" src={rcv} style={{width:'100%',borderRadius:10}}/><div className="row" style={{justifyContent:'flex-end',marginTop:10}}><button className="btn sec" onClick={()=>setRcv(null)}>{t('cancel')}</button></div></Modal>}
    {dl&&<Modal onClose={()=>setDl(null)}><h3>{t('confirmDel')}</h3><p className="mut">{dl.name} · {money(dl.amount)}</p><div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={()=>setDl(null)}>{t('cancel')}</button><button className="btn red" onClick={()=>{delTx(dl);setDl(null)}}>{t('del')}</button></div></Modal>}
    {ed&&<Modal onClose={()=>setEd(null)}><TxForm tx={ed} onCancel={()=>setEd(null)} onSave={r=>{saveTx([r]);setEd(null)}}/></Modal>}</div>}

function Budget(){const {t,live,st,setSt,money,month,cn}=useContext(Ctx);
  const sd=st.startDay||1;const cur=live.filter(x=>x.type==='expense'&&inP(x.date,month,sd)),total=sum(cur);
  const by=c=>sum(cur.filter(x=>x.cat===c));
  const setCat=(n,b)=>setSt({...st,cats:st.cats.map(c=>c.n===n?{...c,b:+b||0}:c)});
  const left=month===curPeriod(sd)?daysBetween(today(),pEnd(month,sd))+1:0;
  return <div><PageHead icon="coin" title={t('budget')}/><Alerts/>
    <div className="card" style={{marginBottom:14}}><h3>{t('setBudget')}</h3><input type="number" min="0" value={st.budget||''} onChange={e=>setSt({...st,budget:+e.target.value||0})} placeholder="AED"/>
      {st.budget>0&&<><div style={{margin:'12px 0 6px'}} className="row"><span>{money(total)} / {money(st.budget)}</span><b style={{flex:0}}>{Math.round(total/st.budget*100)}% {t('used')}</b></div><Bar pct={total/st.budget*100}/>
      {left>0&&<p className="mut">{t('safeDay')}: <b style={{color:'var(--tx)'}}>{money(Math.max(0,st.budget-total)/left)}</b></p>}</>}</div>
    <div className="card"><h3>{t('catBudgets')}</h3><div className="grid">{st.cats.map(c=><div key={c.n}><div className="row"><span className="itm" style={{flex:2}}><CatIcon c={c.n}/>{cn(c.n)}</span><input type="number" min="0" style={{maxWidth:130}} value={c.b||''} placeholder="AED" onChange={e=>setCat(c.n,e.target.value)}/></div>
      {c.b>0&&<><div className="mut" style={{fontSize:12,margin:'4px 0'}}>{money(by(c.n))} / {money(c.b)} · {Math.round(by(c.n)/c.b*100)}%</div><Bar pct={by(c.n)/c.b*100}/></>}</div>)}</div></div></div>}

function Reports(){const {t,live,st,money,month,setMonth,cn,lang}=useContext(Ctx);
  const auto=!!st.autoReport;
  const sd=st.startDay||1;const inM=(m,ty)=>live.filter(x=>x.type===ty&&inP(x.date,m,sd));
  const ex=inM(month,'expense'),inc=sum(inM(month,'income')),total=sum(ex);
  const elapsed=month===curPeriod(sd)?daysBetween(pStart(month,sd),today())+1:pDays(month,sd);
  const perDay={};ex.forEach(x=>perDay[x.date]=(perDay[x.date]||0)+x.amount);const hd=Object.entries(perDay).sort((a,b)=>b[1]-a[1])[0];
  const items={};ex.forEach(x=>{const k=x.name.toLowerCase();items[k]=(items[k]||0)+1});const topItems=Object.entries(items).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const byCat={};ex.forEach(x=>byCat[x.cat]=(byCat[x.cat]||0)+x.amount);
  const hist=Array.from({length:6},(_,i)=>shiftMonth(month,i-5)).map(m=>[m,sum(inM(m,'expense'))]);
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const printReport=()=>{
    const w=window.open('','_blank');if(!w){notify(t('popups'));return}
    const rtl=lang==='ar',pc=v=>total?Math.round(v/total*100):0;
    const css='*{box-sizing:border-box}body{font-family:"IBM Plex Sans Arabic",system-ui,sans-serif;color:#14213D;margin:0;padding:28px;font-size:13px}.h{background:#0E1B3D;color:#fff;border-radius:14px;padding:22px 26px;margin-bottom:18px}.h h1{margin:0;font-size:26px}.h h1 b{color:#E0982B}.h p{margin:6px 0 0;color:#B9C4E4}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px}.k{border:1px solid #E4E7EF;border-radius:12px;padding:12px}.k small{color:#6B7385;display:block;margin-bottom:4px}.k b{font-size:17px}h2{font-size:15px;margin:20px 0 8px}table{width:100%;border-collapse:collapse}td{padding:7px 6px;border-bottom:1px solid #E4E7EF}.n{text-align:end;white-space:nowrap}.b{height:8px;background:#E4E7EF;border-radius:8px;overflow:hidden}.b i{display:block;height:100%;background:#E0982B}.f{margin-top:26px;color:#6B7385;font-size:11px}@media print{body{padding:0}}';
    const catRows=Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([c,v])=>'<tr><td>'+esc(cn(c))+'</td><td class="n">'+money(v)+'</td><td class="n">'+pc(v)+'%</td><td style="width:34%"><div class="b"><i style="width:'+pc(v)+'%"></i></div></td></tr>').join('');
    const itemRows=topItems.map(([n,c])=>'<tr><td>'+esc(n)+'</td><td class="n">×'+c+'</td></tr>').join('');
    const histRows=hist.map(([m,v])=>'<tr><td>'+m+'</td><td class="n">'+money(v)+'</td></tr>').join('');
    const kp=[[t('spent'),money(total)],[t('income'),money(inc)],[t('savings'),inc?money(inc-total):'—'],[t('avgDay'),money(total/Math.max(1,elapsed))],[t('highDay'),hd?hd[0]+' · '+money(hd[1]):'—'],[t('count'),ex.length]].map(([l,v])=>'<div class="k"><small>'+l+'</small><b>'+v+'</b></div>').join('');
    const bud=st.budget?money(total)+' / '+money(st.budget)+' ('+Math.round(total/st.budget*100)+'%)':'—';
    w.document.write('<!doctype html><html dir="'+(rtl?'rtl':'ltr')+'"><head><meta charset="utf-8"><title>SpendWise '+month+'</title><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap" rel="stylesheet"><style>'+css+'</style></head><body><div class="h"><h1>Spend<b>Wise</b></h1><p>'+t('reports')+' · '+month+'</p></div><div class="g">'+kp+'</div><h2>'+t('byCat')+'</h2><table>'+(catRows||'<tr><td>'+t('empty')+'</td></tr>')+'</table><h2>'+t('topItems')+'</h2><table>'+(itemRows||'<tr><td>'+t('empty')+'</td></tr>')+'</table><h2>'+t('vsBudget')+'</h2><p>'+bud+'</p><h2>'+t('history')+'</h2><table>'+histRows+'</table><p class="f">'+new Date().toLocaleDateString(rtl?'ar-AE':'en-AE')+'</p></body></html>');
    w.document.close();setTimeout(()=>w.print(),800)};
  const exportXlsx=async()=>{try{const EJ=await loadEJ();const rows=live.filter(x=>inP(x.date,month,sd)).sort((a,b)=>a.date.localeCompare(b.date));
    const wb=makeWorkbook(EJ,{rows,start:pStart(month,sd),end:pEnd(month,sd),budget:st.budget,cats:st.cats,cn,lang,t});
    const buf=await wb.xlsx.writeBuffer();const b=new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='spendwise-'+month+'.xlsx';a.click()}catch(e){notify(t('excelFail')+': '+(e.message||e))}};
  const csv=()=>{const rows=[['date','type','name','qty','amount','category','payment','note'],...live.filter(x=>inP(x.date,month,sd)).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>[x.date,x.type,x.name,x.qty,x.amount,x.cat,x.pay,x.note])];
    const b=new Blob(['\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\n')],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='spendwise-'+month+'.csv';a.click()};
  const toggleAuto=async e=>{const on=e.target.checked;setSt({...st,autoReport:on});if(GAS||API_URL)try{await gas('setAutoReport',on)}catch(x){notify(x.message)}};
  return <div><PageHead icon="bar-chart" title={t('reports')}/><div className="row noprint" style={{marginBottom:14}}><input type="month" value={month} onChange={e=>e.target.value&&setMonth(e.target.value)} style={{maxWidth:200}}/><button className="btn sec" onClick={csv}>{t('csv')}</button><button className="btn sec" onClick={exportXlsx}>{t('exportExcel')}</button><button className="btn" onClick={printReport}>{t('pdf')}</button></div>
    <div className="grid kpis">{[[t('spent'),money(total)],[t('income'),money(inc)],[t('savings'),inc?money(inc-total):'—'],[t('avgDay'),money(total/Math.max(1,elapsed))],[t('highDay'),hd?hd[0].slice(5)+' · '+money(hd[1]):'—'],[t('count'),ex.length]].map(([l,v])=><div className="card kpi" key={l}><div style={{minWidth:0}}><small>{l}</small><b style={{fontSize:18}}>{v}</b></div></div>)}</div>
    <div className="grid two"><div className="card"><h3>{t('byCat')}</h3>{Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([c,v])=><div key={c} style={{marginBottom:12}}><div className="row"><span className="itm"><CatIcon c={c} s={24}/>{cn(c)}</span><b style={{flex:0,whiteSpace:'nowrap'}}>{money(v)}</b></div><Bar pct={v/total*100}/></div>)}{!total&&<Empty txt={t('empty')} icon="bar-chart"/>}</div>
    <div className="card"><h3>{t('topItems')}</h3>{topItems.map(([n,c])=><div className="row" key={n}><span style={{flex:3}}>{n}</span><span className="mut" style={{flex:0}}>×{c}</span></div>)}{!topItems.length&&<Empty txt={t('empty')} icon="shopping-cart"/>}
      <h3 style={{marginTop:18}}>{t('vsBudget')}</h3><div>{money(total)} / {st.budget?money(st.budget):'—'}</div>{st.budget>0&&<Bar pct={total/st.budget*100}/>}</div></div>
    <div className="card"><h3>{t('history')}</h3><ChartBox type="bar" data={{labels:hist.map(h=>h[0]),datasets:[{data:hist.map(h=>h[1]),backgroundColor:hist.map(h=>h[0]===month?'#E0982B':'#4F6BED99'),borderRadius:8,maxBarThickness:38}]}}/></div>
    <label className="noprint row" style={{marginTop:14}}><input type="checkbox" style={{flex:0,width:18}} checked={auto} onChange={toggleAuto}/><span style={{flex:5}}>{t('autoReport')}</span></label></div>}

function Settings(){const {t,st,setSt,tx,importTx,cn,doSync,signOut}=useContext(Ctx);const [nc,setNc]=useState('');
  const toggleNotify=async e=>{const on=e.target.checked;
    if(on){if(!('Notification' in window)||!navigator.serviceWorker){notify(t('notifyHint'));return}
      const p=await Notification.requestPermission();if(p!=='granted'){notify(t('notifyDenied'));return}
      try{const reg=await navigator.serviceWorker.ready;if(reg.periodicSync){const ps=await navigator.permissions.query({name:'periodic-background-sync'}).catch(()=>null);if(!ps||ps.state==='granted')await reg.periodicSync.register('sw-reminders',{minInterval:12*36e5})}}catch(x){}
      notify(t('notifyOn'))}
    else{try{const reg=await navigator.serviceWorker.ready;if(reg.periodicSync)await reg.periodicSync.unregister('sw-reminders')}catch(x){}}
    setSt({...st,notify:on})};
  const weekly=async e=>{const on=e.target.checked;setSt({...st,weeklyEmail:on});if(GAS||API_URL)try{await gas('setWeeklyEmail',on)}catch(x){notify(x.message)}};
  const sendTest=async()=>{try{await gas('sendWeeklyReport');notify(t('emailSent'))}catch(x){notify(x.message)}};
  const exp=()=>{const b=new Blob([JSON.stringify({tx,st})],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='spendwise-backup.json';a.click()};
  const imp=e=>{const r=new FileReader();r.onload=()=>{try{const d=JSON.parse(r.result);importTx(d.tx||[],d.st);notify(t('imported'))}catch(x){notify(t('badFile'))}};e.target.files[0]&&r.readAsText(e.target.files[0]);e.target.value=''};
  return <div><PageHead icon="gear" title={t('settings')}/><div className="grid two">
    <div className="card grid"><h3>{t('language')}</h3><select value={st.lang} onChange={e=>setSt({...st,lang:e.target.value})}><option value="en">English</option><option value="ar">العربية</option></select>
      <label className="row"><input type="checkbox" style={{flex:0,width:18}} checked={!!st.dark} onChange={e=>setSt({...st,dark:e.target.checked})}/><span style={{flex:5}}>{t('dark')}</span></label>
      <div><small className="mut">{t('startDay')}</small><input type="number" min="1" max="28" value={st.startDay||1} onChange={e=>setSt({...st,startDay:Math.max(1,Math.min(28,+e.target.value||1))})}/></div>
      <label className="row"><input type="checkbox" style={{flex:0,width:18}} checked={!!st.weeklyEmail} onChange={weekly}/><span style={{flex:5}}>{t('weeklyEmail')}</span></label>
      <label className="row"><input type="checkbox" style={{flex:0,width:18}} checked={!!st.notify} onChange={toggleNotify}/><span style={{flex:5}}>{t('notify')}<br/><small className="mut">{t('notifyHint')}</small></span></label>
      {(GAS||API_URL)&&<button className="btn sec" onClick={sendTest}>{t('sendTest')}</button>}
      <button className="btn" onClick={doSync}>{t('syncNow')}</button><button className="btn sec" onClick={exp}>{t('exportAll')}</button>{!GAS&&API_URL&&<button className="btn sec" onClick={signOut}><LogOut size={16}/> {t('signOut')}</button>}<label className="btn sec" style={{textAlign:'center'}}>{t('importAll')}<input type="file" accept=".json" hidden onChange={imp}/></label></div>
    <div className="card"><h3>{t('category')}</h3>{st.cats.map(c=><div key={c.n} className="row" style={{marginBottom:6}}><span className="itm" style={{flex:3}}><CatIcon c={c.n} s={24}/>{cn(c.n)}</span>{!DEFCATS.includes(c.n)&&<IconBtn label={t('del')} onClick={()=>setSt({...st,cats:st.cats.filter(x=>x.n!==c.n)})}><X size={16}/></IconBtn>}</div>)}
      <div className="row"><input value={nc} onChange={e=>setNc(e.target.value)} placeholder={t('addCat')} dir="auto"/><button className="btn" disabled={!nc.trim()||st.cats.some(c=>c.n===nc.trim())} onClick={()=>{setSt({...st,cats:[...st.cats,{n:nc.trim(),b:0}]});setNc('')}}>+</button></div></div></div></div>}

function TabbyPage(){const {t,st,setSt,saveTx,tx,money,cn}=useContext(Ctx);
  const empty={name:'',total:'',n:4,first:today(),every:'14',cat:'Tabby Installments'};
  const [f,setF]=useState(empty);const [dp,setDp]=useState(null);const s=k=>e=>setF({...f,[k]:e.target.value});
  const plans=st.plans||[];const pend=pending(plans);const owed=pend.reduce((a,x)=>a+x.amount,0);
  const bad=!f.name.trim()||!(+f.total>0);
  const add=()=>{setSt({...st,plans:[...plans,{id:uid(),name:f.name.trim(),total:+f.total,n:Math.max(1,Math.min(24,+f.n||1)),first:f.first,every:f.every,cat:f.cat,paid:{}}]});setF(empty)};
  const pay=(p,x)=>{const id=uid();saveTx([{id,type:'expense',name:p.name+' ('+(x.i+1)+'/'+p.n+')',amount:x.amount,qty:'',cat:p.cat,date:today(),note:'Tabby',pay:'Tabby'}]);setSt({...st,plans:plans.map(q=>q.id===p.id?{...q,paid:{...q.paid,[x.i]:id}}:q)})};
  const unpay=(p,x)=>{const rec=tx.find(r=>r.id===p.paid[x.i]);if(rec)saveTx([{...rec,deleted:true}]);const paid={...p.paid};delete paid[x.i];setSt({...st,plans:plans.map(q=>q.id===p.id?{...q,paid}:q)})};
  return <div><PageHead icon="credit-card" title={t('tabby')}/>
    <div className="grid kpis"><div className="card kpi dark-k"><div><small>{t('owed')}</small><b>{money(owed)}</b></div></div><div className="card kpi"><div style={{minWidth:0}}><small>{t('nextDue')}</small><b style={{fontSize:18}}>{pend[0]?money(pend[0].amount)+' · '+pend[0].date:'—'}</b></div></div></div>
    <div className="card" style={{marginBottom:14}}><h3>{t('addPlan')}</h3><div className="grid">
      <input placeholder={t('plan')} value={f.name} onChange={s('name')} dir="auto"/>
      <div className="row"><input type="number" min="0" placeholder={t('total')} value={f.total} onChange={s('total')}/><input type="number" min="1" max="24" placeholder={t('nInst')} value={f.n} onChange={s('n')}/></div>
      <div className="row"><input type="date" title={t('firstDue')} value={f.first} onChange={s('first')}/><select value={f.every} onChange={s('every')}><option value="7">{t('weekly')}</option><option value="14">{t('twoWeeks')}</option><option value="month">{t('monthly')}</option></select><select value={f.cat} onChange={s('cat')}>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select></div>
      <button className="btn" disabled={bad} style={{opacity:bad?.5:1}} onClick={add}>{t('addPlan')}</button></div></div>
    {!plans.length&&<div className="card"><Empty txt={t('noPlans')} icon="credit-card"/></div>}
    {plans.map(p=>{const sc=schedule(p);const left=sc.filter(x=>!x.paid).reduce((a,x)=>a+x.amount,0);
      return <div className="card" key={p.id} style={{marginBottom:14}}><div className="row" style={{justifyContent:'space-between'}}><h3 style={{flex:3,margin:0}}>{p.name} · {money(p.total)}</h3><span className="mut" style={{flex:'0 0 auto'}}>{t('owed')}: {money(left)}</span><IconBtn label={t('del')} onClick={()=>setDp(p)}><X size={16}/></IconBtn></div>
      <div style={{overflowX:'auto'}}><table><tbody>{sc.map(x=><tr key={x.i}><td>{x.i+1}/{p.n}</td><td style={!x.paid&&x.date<today()?{color:'var(--bad)',fontWeight:600}:{}}>{x.date}{!x.paid&&x.date<today()&&' · '+t('overdue')}</td><td>{money(x.amount)}</td>
        <td style={{textAlign:'end'}}>{x.paid?<span className="paid"><Check size={16}/> {t('paidOk')} <IconBtn label={t('undo')} onClick={()=>unpay(p,x)}><Undo2 size={16}/></IconBtn></span>:<button className="btn" onClick={()=>pay(p,x)}>{t('markPaid')}</button>}</td></tr>)}</tbody></table></div></div>})}
    {dp&&<Modal onClose={()=>setDp(null)}><h3>{t('delPlan')}</h3><p className="mut">{dp.name}</p><div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={()=>setDp(null)}>{t('cancel')}</button><button className="btn red" onClick={()=>{setSt({...st,plans:plans.filter(q=>q.id!==dp.id)});setDp(null)}}>{t('del')}</button></div></Modal>}</div>}

function RecurringPage(){const {t,st,setSt,money,cn}=useContext(Ctx);
  const empty={name:'',amount:'',cat:'Housing',day:1,pay:'Cash',type:'expense'};
  const [f,setF]=useState(empty);const s=k=>e=>setF({...f,[k]:e.target.value});const rules=st.rec||[];
  const bad=!f.name.trim()||!(+f.amount>0);
  const add=()=>{setSt({...st,rec:[...rules,{id:uid(),name:f.name.trim(),amount:+f.amount,cat:f.cat,pay:f.pay,type:f.type,day:Math.max(1,Math.min(28,+f.day||1)),start:today().slice(0,7),active:true}]});setF(empty)};
  const upd=(id,p)=>setSt({...st,rec:rules.map(r=>r.id===id?{...r,...p}:r)});
  const mo=rules.filter(r=>r.active&&r.type!=='income').reduce((a,r)=>a+r.amount,0);
  return <div><PageHead icon="repeat-button" title={t('recur')}/>
    <div className="grid kpis"><div className="card kpi dark-k"><div><small>{t('subsMonthly')}</small><b>{money(mo)}</b></div></div><div className="card kpi"><div><small>{t('subsYearly')}</small><b>{money(mo*12)}</b></div></div></div>
    <div className="card" style={{marginBottom:14}}><h3>{t('addRule')}</h3><div className="grid">
      <input placeholder={t('item')} value={f.name} onChange={s('name')} dir="auto"/>
      <div className="row"><input type="number" min="0" placeholder={t('amount')} value={f.amount} onChange={s('amount')}/><input type="number" min="1" max="28" placeholder={t('dayOfMonth')} value={f.day} onChange={s('day')}/></div>
      <div className="row"><select value={f.type} onChange={s('type')}><option value="expense">{t('expense')}</option><option value="income">{t('income')}</option></select><select value={f.cat} onChange={s('cat')}>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select><select value={f.pay} onChange={s('pay')}>{PAY.map(p=><option key={p}>{p}</option>)}</select></div>
      <button className="btn" disabled={bad} style={{opacity:bad?.5:1}} onClick={add}>{t('add')}</button><small className="mut">{t('ruleHint')}</small></div></div>
    {!rules.length?<div className="card"><Empty txt={t('noRules')} icon="repeat-button"/></div>:<div className="card" style={{overflowX:'auto'}}><table><tbody>{[...rules].sort((a,b)=>nextDue(a).localeCompare(nextDue(b))).map(r=><tr key={r.id} style={{opacity:r.active?1:.5}}>
      <td><div className="itm"><CatIcon c={r.cat}/><div>{r.name}<div className="mut" style={{fontSize:12}}>{cn(r.cat)} · {t('every')} {r.day} · {t('nextRenewal')} {nextDue(r)}</div></div></div></td><td style={{fontWeight:600,color:r.type==='income'?'var(--ok)':'inherit'}}>{money(r.amount)}</td>
      <td><label className="row" style={{flexWrap:'nowrap'}}><input type="checkbox" style={{flex:0,width:18}} checked={r.active} onChange={e=>upd(r.id,{active:e.target.checked})}/><span>{t('active')}</span></label></td>
      <td><IconBtn label={t('del')} onClick={()=>setSt({...st,rec:rules.filter(x=>x.id!==r.id)})}><X size={16}/></IconBtn></td></tr>)}</tbody></table></div>}</div>}

function GoalsPage(){const {t,st,setSt,money}=useContext(Ctx);
  const empty={name:'',target:''};const [f,setF]=useState(empty);const [amt,setAmt]=useState({});const goals=st.goals||[];const [dg,setDg]=useState(null);
  const bad=!f.name.trim()||!(+f.target>0);
  const add=()=>{setSt({...st,goals:[...goals,{id:uid(),name:f.name.trim(),target:+f.target,saved:0}]});setF(empty)};
  const move=(id,sign)=>{const v=+amt[id]||0;if(!v)return;setSt({...st,goals:goals.map(g=>g.id===id?{...g,saved:Math.max(0,Math.round((g.saved+sign*v)*100)/100)}:g)});setAmt({...amt,[id]:''})};
  return <div><PageHead icon="trophy" title={t('goals')}/>
    <div className="card" style={{marginBottom:14}}><div className="row"><input placeholder={t('goalName')} value={f.name} onChange={e=>setF({...f,name:e.target.value})} dir="auto" style={{flex:2}}/><input type="number" min="0" placeholder={t('target')} value={f.target} onChange={e=>setF({...f,target:e.target.value})}/><button className="btn" disabled={bad} style={{opacity:bad?.5:1}} onClick={add}>{t('add')}</button></div></div>
    {!goals.length&&<div className="card"><Empty txt={t('noGoals')} icon="trophy"/></div>}
    <div className="grid two">{goals.map(g=>{const p=Math.min(100,g.saved/g.target*100);return <div className="card" key={g.id}>
      <div className="row" style={{justifyContent:'space-between'}}><h3 className="itm" style={{margin:0,flex:3}}><Ico3 n={p>=100?'trophy':'gem-stone'} s={30}/>{g.name}</h3><b style={{flex:'0 0 auto'}}>{Math.round(p)}%</b><IconBtn label={t('del')} onClick={()=>setDg(g)}><X size={16}/></IconBtn></div>
      <div className="bar" style={{margin:'12px 0 6px'}}><i style={{width:p+'%',background:'linear-gradient(90deg,var(--ok),#3BC7A4)'}}/></div>
      <div className="mut" style={{marginBottom:10}}>{money(g.saved)} / {money(g.target)} · {money(Math.max(0,g.target-g.saved))} {t('remainingOf')}</div>
      <div className="row"><input type="number" min="0" value={amt[g.id]||''} onChange={e=>setAmt({...amt,[g.id]:e.target.value})} placeholder="AED"/><button className="btn" onClick={()=>move(g.id,1)}>{t('addMoney')}</button><button className="btn sec" onClick={()=>move(g.id,-1)}>{t('withdraw')}</button></div></div>})}</div>
    {dg&&<Modal onClose={()=>setDg(null)}><h3>{t('delGoal')}</h3><p className="mut">{dg.name}</p><div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={()=>setDg(null)}>{t('cancel')}</button><button className="btn red" onClick={()=>{setSt({...st,goals:goals.filter(x=>x.id!==dg.id)});setDg(null)}}>{t('del')}</button></div></Modal>}</div>}

function QuickButtons(){const {t,st,setSt,saveTx,money,cn}=useContext(Ctx);
  const [mng,setMng]=useState(false);const [adding,setAdding]=useState(false);const [fl,setFl]=useState('');
  const empty={name:'',amount:'',cat:'Groceries',pay:'Cash'};const [f,setF]=useState(empty);const q=st.quick||[];
  const s=k=>e=>setF({...f,[k]:e.target.value});const bad=!f.name.trim()||!(+f.amount>0);
  const tap=b=>{saveTx([{id:uid(),type:'expense',name:b.name,amount:b.amount,qty:'',cat:b.cat,date:today(),note:'',pay:b.pay||'Cash'}]);setFl(b.id);setTimeout(()=>setFl(''),1200)};
  return <div className="card" style={{marginBottom:14}}><div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0,flex:3}}>{t('quickBtns')}</h3>{mng?<button className="btn sec" onClick={()=>setMng(false)}>{t('done')}</button>:<IconBtn label={t('edit')} onClick={()=>setMng(true)}><Pencil size={16}/></IconBtn>}</div>
    <div className="row" style={{marginTop:10}}>{q.map(b=><span key={b.id} style={{flex:'0 0 auto',display:'inline-flex',gap:4,minWidth:0}}><button className="btn sec chip" style={fl===b.id?{background:'var(--ok)',color:'#fff'}:{}} onClick={()=>tap(b)}>{fl===b.id?<Check size={16}/>:<CatIcon c={b.cat} s={20}/>}{b.name} · {money(b.amount)}</button>{mng&&<IconBtn label={t('del')} onClick={()=>setSt({...st,quick:q.filter(x=>x.id!==b.id)})}><X size={16}/></IconBtn>}</span>)}<button className="btn icon" aria-label={t('addQuick')} title={t('addQuick')} onClick={()=>setAdding(true)}><Plus size={18}/></button></div>
    {adding&&<Modal onClose={()=>setAdding(false)}><h3>{t('addQuick')}</h3><div className="grid"><input placeholder={t('item')} value={f.name} onChange={s('name')} dir="auto"/><input type="number" min="0" placeholder={t('amount')} value={f.amount} onChange={s('amount')}/>
      <div className="row"><select value={f.cat} onChange={s('cat')}>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select><select value={f.pay} onChange={s('pay')}>{PAY.map(p=><option key={p}>{p}</option>)}</select></div>
      <div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={()=>setAdding(false)}>{t('cancel')}</button><button className="btn" disabled={bad} style={{opacity:bad?.5:1}} onClick={()=>{setSt({...st,quick:[...q,{id:uid(),name:f.name.trim(),amount:+f.amount,cat:f.cat,pay:f.pay}]});setF(empty);setAdding(false)}}>{t('save')}</button></div></div></Modal>}</div>}

function CalendarPage(){const {t,live,st,money,month,setMonth,lang}=useContext(Ctx);
  const sd=st.startDay||1;const [day,setDay]=useState(null);
  const start=pStart(month,sd),n=pDays(month,sd);
  const ex=live.filter(x=>x.type==='expense'&&inP(x.date,month,sd));
  const per={};ex.forEach(x=>per[x.date]=(per[x.date]||0)+x.amount);const mx=Math.max(1,...Object.values(per));
  const lead=(new Date(start+'T00:00:00').getDay()+6)%7;
  const names=lang==='ar'?['اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت','أحد']:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const cells=[...Array(lead).fill(null),...Array.from({length:n},(_,i)=>addDays2(start,i))];
  const list=day?live.filter(x=>x.date===day).sort((a,b)=>b.updatedAt-a.updatedAt):[];
  return <div><div className="row" style={{marginBottom:14}}><div className="phead" style={{margin:0,flex:3}}><Ico3 n="spiral-calendar" s={40}/><h2>{t('calendar')}</h2></div><button className="btn sec icon" aria-label="previous" onClick={()=>setMonth(shiftMonth(month,-1))}>‹</button><b className="nowrap" style={{flex:'0 0 auto',fontSize:13}}>{start} → {pEnd(month,sd)}</b><button className="btn sec icon" aria-label="next" onClick={()=>setMonth(shiftMonth(month,1))}>›</button></div>
    <div className="card"><div className="cal">{names.map(x=><div key={x} className="mut" style={{textAlign:'center',fontSize:12}}>{x}</div>)}
      {cells.map((d,i)=>d?<div key={d} className="cd" onClick={()=>setDay(d)} style={{background:per[d]?'rgba(224,152,43,'+(0.15+0.6*per[d]/mx).toFixed(2)+')':undefined,outline:d===day?'2px solid var(--navy)':d===today()?'2px dashed var(--mut)':'none'}}><b>{+d.slice(8)}</b><div>{per[d]?Math.round(per[d]):''}</div></div>:<div key={'e'+i}/>)}</div></div>
    {day&&<div className="card" style={{marginTop:14}}><h3>{day} · {money(sum(list.filter(x=>x.type==='expense')))}</h3>{list.length?<table><tbody>{list.map(x=><tr key={x.id}><td><div className="itm"><CatIcon c={x.cat} s={22}/>{x.name}</div></td><td><span className="tag">{x.pay}</span></td><td style={{fontWeight:600,color:x.type==='income'?'var(--ok)':'inherit'}}>{x.type==='income'?'+':''}{money(x.amount)}</td></tr>)}</tbody></table>:<Empty txt={t('empty')} icon="spiral-calendar"/>}</div>}</div>}

function ShoppingPage(){const {t,st,setSt,saveTx,tx,money}=useContext(Ctx);
  const [txt,setTxt]=useState('');const [pr,setPr]=useState({});const items=st.shop||[];
  const add=()=>{const rows=parse(txt,st.cats);if(!rows.length)return;setSt({...st,shop:[...items,...rows.map(r=>({id:uid(),name:r.name,qty:r.qty,price:r.amount?+r.amount:'',done:false,cat:r.cat}))]});setTxt('')};
  const priceOf=i=>+(pr[i.id]!==undefined?pr[i.id]:i.price)||0;
  const buy=i=>{const price=priceOf(i);if(!(price>0))return;const id=uid();saveTx([{id,type:'expense',name:i.name,amount:price,qty:i.qty||'',cat:i.cat||'Other',date:today(),note:'Shopping list',pay:'Cash'}]);setSt({...st,shop:items.map(x=>x.id===i.id?{...x,done:true,price,txId:id}:x)})};
  const unbuy=i=>{const rec=tx.find(r=>r.id===i.txId);if(rec)saveTx([{...rec,deleted:true}]);setSt({...st,shop:items.map(x=>x.id===i.id?{...x,done:false,txId:''}:x)})};
  const todo=items.filter(i=>!i.done),est=todo.reduce((a,i)=>a+priceOf(i),0);
  return <div><PageHead icon="shopping-cart" title={t('shopping')}/>
    <div className="card" style={{marginBottom:14}}><div className="row"><input placeholder={t('addItems')} value={txt} onChange={e=>setTxt(e.target.value)} onKeyDown={e=>e.key==='Enter'&&add()} dir="auto" style={{flex:3}}/><button className="btn" disabled={!txt.trim()} style={{opacity:txt.trim()?1:.5}} onClick={add}>{t('add')}</button></div></div>
    {!items.length?<div className="card"><Empty txt={t('noItems')} icon="shopping-bags"/></div>:<div className="card" style={{overflowX:'auto'}}><table><tbody>{items.map(i=><tr key={i.id} style={{opacity:i.done?.55:1}}>
      <td style={i.done?{textDecoration:'line-through'}:{}}>{i.name}{i.qty&&<span className="mut"> · {i.qty}</span>}</td>
      <td style={{width:110}}>{i.done?money(i.price):<input type="number" min="0" placeholder={t('price')} value={pr[i.id]!==undefined?pr[i.id]:(i.price||'')} onChange={e=>setPr({...pr,[i.id]:e.target.value})}/>}</td>
      <td style={{textAlign:'end',whiteSpace:'nowrap'}}>{i.done?<IconBtn label={t('undo')} onClick={()=>unbuy(i)}><Undo2 size={16}/></IconBtn>:<><button className="btn" disabled={!(priceOf(i)>0)} style={{opacity:priceOf(i)>0?1:.5}} onClick={()=>buy(i)}>{t('bought')}</button> <IconBtn label={t('del')} onClick={()=>setSt({...st,shop:items.filter(x=>x.id!==i.id)})}><X size={16}/></IconBtn></>}</td></tr>)}</tbody></table>
      <div className="row" style={{marginTop:12,justifyContent:'space-between'}}><span className="mut">{t('estimated')}: <b style={{color:'var(--tx)'}}>{money(est)}</b></span>{items.some(i=>i.done)&&<button className="btn sec" onClick={()=>setSt({...st,shop:items.filter(i=>!i.done)})}>{t('clearDone')}</button>}</div></div>}</div>}

/* ---------- app shell ---------- */
function Login({onLogin,onSkip,wrong,locked}){const {t}=useContext(Ctx);const [pw,setPw2]=useState('');const [busy,setBusy]=useState(false);
  const go=async e=>{e.preventDefault();if(!pw)return;setBusy(true);await onLogin(pw);setBusy(false)};
  return <div className="modal login"><form className="card" onSubmit={go}>
    <div style={{textAlign:'center'}}><img src="icon-192.png" width="72" height="72" alt="" style={{borderRadius:18}}/><h2 style={{margin:'10px 0 4px'}}>Spend<b style={{color:'var(--ac)'}}>Wise</b></h2><p className="mut" style={{marginTop:0}}>{t('loginHint')}</p></div>
    <label className="mut" htmlFor="pw" style={{fontSize:13}}>{t('password')}</label>
    <div className="pwbox"><Lock size={16}/><input id="pw" type="password" autoComplete="current-password" autoFocus value={pw} onChange={e=>setPw2(e.target.value)}/></div>
    {(wrong||locked)&&<div className="alert b" style={{marginTop:10}}>{locked?t('locked').replace('{m}',locked):t('wrongPw')}</div>}
    <button className="btn" style={{width:'100%',marginTop:12}} disabled={!pw||busy}>{busy?t('syncing'):t('signIn')}</button>
    <button type="button" className="btn sec" style={{width:'100%',marginTop:8}} onClick={onSkip}>{t('offlineOnly')}</button></form></div>}

function App(){
  const [tx,setTx]=useState([]);const [st,setStRaw]=useState({lang:/^ar/i.test(navigator.language||'')?'ar':'en',dark:matchMedia('(prefers-color-scheme: dark)').matches,budget:0,cats:DEFCATS.map(n=>({n,b:0})),updatedAt:0});
  const [page,setPage]=useState('dashboard');const [month,setMonth]=useState(today().slice(0,7));const [ss,setSs]=useState('idle');const [errMsg,setErrMsg]=useState('');const [toast,setToast]=useState(null);const tt=useRef();const upFnRef=useRef(()=>{});const upBusy=useRef(false);const [ready,setReady]=useState(false);
  const [login,setLogin]=useState(null);/* null | {wrong:bool} */const authBlocked=useRef(false);
  const [note,setNote]=useState('');const nt=useRef();
  notifyFn=m=>{setNote(m);clearTimeout(nt.current);nt.current=setTimeout(()=>setNote(''),4500)};
  const [more,setMore]=useState(false);const [newTx,setNewTx]=useState(false);
  const lang=st.lang,t=k=>I18N[lang][k]||I18N.en[k]||k;
  const fmt=useMemo(()=>new Intl.NumberFormat(lang==='ar'?'ar-AE':'en-AE',{style:'currency',currency:'AED',maximumFractionDigits:2}),[lang]);
  const money=n=>fmt.format(n||0);
  const cn=c=>lang==='ar'&&CATAR[c]||c;
  const live=useMemo(()=>tx.filter(x=>!x.deleted),[tx]);
  useEffect(()=>{document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.documentElement.lang=lang;document.body.className=st.dark?'dark':'';
    const m=document.querySelector('meta[name=theme-color]');if(m)m.content=st.dark?'#0B1226':'#0E1B3D'},[lang,st.dark]);

  const doSync=useCallback(async(force)=>{
    if(authBlocked.current&&force!==true)return;   // waiting for the user to sign in: don't hammer the server
    if(!navigator.onLine){setSs('offline');return}
    if(!GAS&&!API_URL){setSs('local');return}
    setSs('syncing');
    try{const pend=(await DB.all()).filter(r=>!r.synced);const local=await DB.get('st');
      const res=await gas('sync',pend,local);
      const m={};(await DB.all()).forEach(r=>m[r.id]=r);
      res.records.forEach(s=>{const l=m[s.id];if(!l||s.updatedAt>=l.updatedAt)m[s.id]={...s,synced:true,hasReceipt:!!s.receipt||(l?!!l.hasReceipt:false)}});
      const all=Object.values(m);await DB.putMany(all);setTx(all);
      if(res.settings&&res.settings.updatedAt>(local?local.updatedAt:0)){await DB.set('st',res.settings);setStRaw(ensureCat(res.settings))}
      authBlocked.current=false;setLogin(null);setSs('synced');upFnRef.current();
    }catch(e){
      if(e&&e.auth){authBlocked.current=true;setSs('auth');setLogin({wrong:false});return}
      console.error(e);setErrMsg(String(e&&e.message||e).slice(0,120));setSs('error')}
  },[]);
  const timer=useRef();const queueSync=()=>{clearTimeout(timer.current);timer.current=setTimeout(doSync,600)};
  const doLogin=async pw=>{const r=await apiLogin(pw);
    if(r.ok){setTok(r.ok.token);await doSync(true);return}
    if(r.error==='locked'){setLogin({locked:Math.ceil((r.retryIn||900)/60)});return}
    if(r.error==='unauthorized'){setLogin({wrong:true});return}
    notify(t('error')+': '+(r.error||''))};
  const skipLogin=()=>setLogin(null);
  const signOut=()=>{setTok('');authBlocked.current=true;setSs('auth');setLogin({wrong:false})};

  useEffect(()=>{(async()=>{const all=await DB.all();const s=await DB.get('st');setTx(all);if(s)setStRaw(ensureCat(s));setReady(true);doSync()})();
    const on=()=>doSync(),off=()=>setSs('offline');addEventListener('online',on);addEventListener('offline',off);const iv=setInterval(doSync,60000);
    return()=>{removeEventListener('online',on);removeEventListener('offline',off);clearInterval(iv)}},[]);

  const saveTx=async recs=>{const now=Date.now();const out=recs.map(r=>({createdAt:now,...r,updatedAt:now,synced:false,deleted:!!r.deleted}));await DB.putMany(out);
    setTx(p=>{const m={};p.forEach(x=>m[x.id]=x);out.forEach(x=>m[x.id]=x);return Object.values(m)});queueSync()};
  const delMany=xs=>{saveTx(xs.map(x=>({...x,deleted:true})));setToast(xs);clearTimeout(tt.current);tt.current=setTimeout(()=>setToast(null),7000)};
  const delTx=x=>delMany([x]);
  const uploadReceipts=async()=>{if(upBusy.current||!(GAS||API_URL))return;upBusy.current=true;
    try{for(const r of await DB.all()){if(r.deleted||!r.hasReceipt||r.receipt)continue;const v=await DB.get('rcp:'+r.id);if(!v)continue;
      const fid=await gas('saveReceipt',r.id,v);if(!fid)continue;
      const cur=(await DB.all()).find(x=>x.id===r.id);if(cur&&cur.hasReceipt&&!cur.receipt)await saveTx([{...cur,receipt:fid}])}}
    catch(e){console.error(e)}finally{upBusy.current=false}};
  upFnRef.current=uploadReceipts;
  const undo=()=>{saveTx(toast.map(x=>({...x,deleted:false})));setToast(null)};
  const setSt=async n=>{const v={...n,updatedAt:Date.now()};setStRaw(v);await DB.set('st',v);queueSync()};
  const importTx=async(recs,s)=>{const now=Date.now();const out=recs.map(r=>({...r,updatedAt:now,synced:false}));await DB.putMany(out);setTx(p=>{const m={};p.forEach(x=>m[x.id]=x);out.forEach(x=>m[x.id]=x);return Object.values(m)});if(s)setSt(s);else queueSync()};

  const stRef=useRef(st);stRef.current=st;
  const genRec=useCallback(async()=>{
    const rules=(stRef.current.rec||[]).filter(r=>r.active);if(!rules.length)return;
    const have=new Set((await DB.all()).map(r=>r.id));const out=[];const now=today(),cm=now.slice(0,7);
    rules.forEach(r=>{let m=r.start;for(let k=0;k<24&&m<=cm;k++,m=shiftMonth(m,1)){const date=m+'-'+String(r.day).padStart(2,'0'),id='rec-'+r.id+'-'+m;if(date<=now&&!have.has(id))out.push({id,type:r.type||'expense',name:r.name,amount:r.amount,qty:'',cat:r.cat,date,note:'Recurring',pay:r.pay||'Cash'})}});
    if(out.length)saveTx(out)},[]);
  useEffect(()=>{if(ready&&ss!=='idle'&&ss!=='syncing')genRec()},[ready,ss,st.rec]);
  useEffect(()=>{if(ready)setMonth(curPeriod(st.startDay||1))},[ready,st.startDay]);
  const alerts=useMemo(()=>{const cur=live.filter(x=>x.type==='expense'&&inP(x.date,month,st.startDay||1));const a=[];
    if(st.budget>0){const p=sum(cur)/st.budget*100;if(p>=75)a.push({n:t('monthlyBudget'),p})}
    st.cats.forEach(c=>{if(c.b>0){const p=sum(cur.filter(x=>x.cat===c.n))/c.b*100;if(p>=75)a.push({n:cn(c.n),p})}});return a},[live,st,month,lang]);

  /* reminders: Tabby due tomorrow / today / overdue, budget at 90% and 100%. Each one is shown once (ids kept in IndexedDB, shared with the service worker). */
  useEffect(()=>{if(!ready||!st.notify)return;const h=setTimeout(async()=>{try{
    const seen=new Set((await DB.get('seenRem'))||[]);const fresh=dueReminders(st,tx,cn,money).filter(r=>!seen.has(r.id));if(!fresh.length)return;
    const reg=('Notification' in window)&&Notification.permission==='granted'&&navigator.serviceWorker?await navigator.serviceWorker.getRegistration():null;
    for(const r of fresh){if(reg)await reg.showNotification(r.title,{body:r.body,tag:r.id,icon:'icon-192.png',badge:'favicon-64.png',lang,dir:lang==='ar'?'rtl':'ltr'});seen.add(r.id)}
    if(!reg)notify(fresh[0].title+' — '+fresh[0].body.split('\n')[0]);
    await DB.set('seenRem',[...seen].slice(-300))}catch(e){console.warn(e)}},1500);return()=>clearTimeout(h)},[ready,tx,st]);
  const pend=tx.filter(x=>!x.synced).length;
  const label=ss==='syncing'?t('syncing'):ss==='offline'?t('offline'):ss==='auth'?t('needLogin'):ss==='error'?t('error')+' ('+errMsg+')':ss==='local'?t('local'):pend?pend+' '+t('pending'):t('synced');
  const tone=ss==='error'||ss==='auth'?'bad':ss==='offline'||ss==='syncing'||pend?'warn':'ok';
  if(!ready)return null;
  const nav=[['dashboard',LayoutDashboard],['transactions',ReceiptText],['calendar',CalendarDays],['budget',PiggyBank],['reports',BarChart3],['tabby',CreditCard],['recur',Repeat],['goals',Target],['shopping',ShoppingCart],['settings',Gear]];
  const main4=['dashboard','transactions','budget'];
  const go=k=>{setPage(k);setMore(false);scrollTo(0,0)};
  const Page={dashboard:Dashboard,transactions:Transactions,budget:Budget,reports:Reports,tabby:TabbyPage,recur:RecurringPage,goals:GoalsPage,calendar:CalendarPage,shopping:ShoppingPage,settings:Settings}[page];
  const syncPill=<button className={'sync '+tone} onClick={()=>ss==='auth'?setLogin({wrong:false}):doSync(true)} title={label}><i/>{label}</button>;
  const tabBtn=(k,I)=><button key={k} className={'tb'+(page===k?' on':'')} onClick={()=>go(k)}><I size={22} strokeWidth={page===k?2.4:1.8}/><span>{t(k)}</span></button>;
  return <Ctx.Provider value={{t,st,setSt,tx,live,money,cn,lang,month,setMonth,saveTx,delTx,delMany,importTx,alerts,doSync,signOut}}>
    <div className="app">
      <aside><h1><img src="favicon-64.png" width="30" height="30" alt=""/><span>Spend<b>Wise</b></span></h1>
        {nav.map(([k,I])=><button key={k} className={'nav'+(page===k?' on':'')} onClick={()=>go(k)} aria-current={page===k?'page':undefined}><I size={18}/>{t(k)}</button>)}
        <div style={{marginTop:'auto'}}>{syncPill}</div></aside>
      <header className="mtop"><div className="brand"><img src="favicon-64.png" width="28" height="28" alt=""/><span>Spend<b>Wise</b></span></div>{syncPill}</header>
      <main><Page/></main>
      <nav className="tabbar" aria-label="main">{main4.slice(0,2).map(k=>tabBtn(k,nav.find(n=>n[0]===k)[1]))}
        <button className="fab" aria-label={t('newTx')} onClick={()=>setNewTx(true)}><Plus size={26} strokeWidth={2.6}/></button>
        {main4.slice(2,3).map(k=>tabBtn(k,nav.find(n=>n[0]===k)[1]))}
        <button className={'tb'+(!main4.includes(page)?' on':'')} onClick={()=>setMore(true)}><MoreHorizontal size={22}/><span>{t('more')}</span></button></nav>
    </div>
    {more&&<Modal sheet onClose={()=>setMore(false)}><div className="moregrid">{[['reports','bar-chart'],['calendar','spiral-calendar'],['tabby','credit-card'],['recur','repeat-button'],['goals','trophy'],['shopping','shopping-cart'],['settings','gear']].map(([k,ic])=><button key={k} className={'mg'+(page===k?' on':'')} onClick={()=>go(k)}><Ico3 n={ic} s={44}/><span>{t(k)}</span></button>)}</div></Modal>}
    {newTx&&<Modal onClose={()=>setNewTx(false)}><h3>{t('newTx')}</h3><TxForm tx={{id:uid()}} onCancel={()=>setNewTx(false)} onSave={r=>{saveTx([r]);setNewTx(false);notifyFn(t('saved2'))}}/></Modal>}
    {login&&<Login wrong={login.wrong} locked={login.locked} onLogin={doLogin} onSkip={skipLogin}/>}
    {toast&&<div className="toast"><span>{t('deletedMsg')}{toast.length>1?' ('+toast.length+')':''}</span><button onClick={undo}><Undo2 size={16}/> {t('undo')}</button></div>}
    {note&&!toast&&<div className="toast" role="status"><span>{note}</span><button aria-label="close" onClick={()=>setNote('')}><X size={16}/></button></div>}
  </Ctx.Provider>}
createRoot(document.getElementById('root')).render(<App/>);
