import React,{useState,useEffect,useRef,useMemo,useCallback,createContext,useContext} from 'react';
import {createRoot} from 'react-dom/client';
import {Share,SquarePlus} from 'lucide-react';   // only the two that must look like the iPhone's own buttons
import {TCARD,cardDue} from './tcard.js';
import {PAGEICON,guessIcon} from './icons.js';
import {effBudget,nextCarry,goalFund,challengeStatus,findSubs,cleanVoice} from './money-tools.js';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './styles.css';
import {dueReminders} from './reminders.js';
import {merge3,eq} from './merge.js';
import {MORE} from './more-strings.js';
import {photoAfterPull,loadPhoto,sendPhotos,fileName} from './receipts.js';
import {canPush,pushOn,pushOff} from './push.js';
import {SITE} from '../site.mjs';
import {sb,photos,hit,syncCloud,deleteAccount,providers,googleSignIn} from './cloud.js';
import {Ctx,Ico3,PageHead,Count,Empty,Bar,Modal,IconBtn} from './ui.jsx';
import {reviewYear,yearData} from './year.js';
import {Captcha} from './captcha.jsx';
import {DebtsPage,WalletsPage,ChallengesSection,StreakCard,CatLook,LockScreen,LockSettings,lockCfg,Feedback,ErrorBoundary,initErrorLog} from './features.jsx';
import {looksLikeSms,parseSms} from './sms.js';
const AdminPage=React.lazy(()=>import('./admin.jsx'));
import {insights} from './insights.js';
import {CURS,POPULAR,curName,moneyFmt,getRates,convert,locale} from './currency.js';
/* languages: en and ar are built in, the others load when picked */
const SHARED=/[?&]shared=1/.test(location.search);let sharedTaken=false;
const VOICE={ar:'ar-AE',en:'en-US',ru:'ru-RU',hi:'hi-IN',ml:'ml-IN',tl:'fil-PH'};
const SR=typeof window!=='undefined'&&(window.SpeechRecognition||window.webkitSpeechRecognition);
const LANGS=[['en','English'],['ar','العربية'],['ru','Русский'],['hi','हिन्दी'],['ml','മലയാളം'],['tl','Filipino']];
const LOADERS={ru:()=>import('./i18n/ru.js'),hi:()=>import('./i18n/hi.js'),ml:()=>import('./i18n/ml.js'),tl:()=>import('./i18n/tl.js')};
const pickLang=()=>{const l=(navigator.language||'en').slice(0,2).toLowerCase();return l==='fi'&&/^fil/i.test(navigator.language)?'tl':LANGS.some(x=>x[0]===l)?l:'en'};
const LangSelect=({value,onChange,style})=><select aria-label="Language" value={value} onChange={e=>onChange(e.target.value)} style={style}>{LANGS.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select>;
import {reportRange} from './report.js';
const WeeklyReport=React.lazy(()=>import('./weekly.jsx'));
const TabbyCard=React.lazy(()=>import('./tcard.jsx'));
const RemitPage=React.lazy(()=>import('./remit.jsx'));
const SavePlanPage=React.lazy(()=>import('./saveplan.jsx'));
const BankPage=React.lazy(()=>import('./bank.jsx'));
const GroupsPage=React.lazy(()=>import('./groups.jsx'));
const YearReview=React.lazy(()=>import('./year.jsx'));
import {DEFCATS,uid,norm,guessCat,parse,parseInvoice} from './parse.js';
import {cyc,setPayday,payLabel,iso,today,addDays,shiftMonth,dim,sum,pad2,pStart,pEnd,inP,daysBetween,pDays,curPeriod,addDays2,addMonths2,schedule,pending,recDate} from './core.js';
let chartP;const loadChart=()=>chartP||(chartP=import('./charts.js').then(m=>m.default));
/* in-app notices instead of alert() */
let notifyFn=m=>console.warn(m);const notify=m=>notifyFn(String(m));
/* ---------- install (PWA) ---------- */
let installEvt=null;const installSubs=new Set();
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;installSubs.forEach(f=>f())});
addEventListener('appinstalled',()=>{installEvt=null;installSubs.forEach(f=>f())});
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function useInstall(){const [,f]=useState(0);useEffect(()=>{const u=()=>f(x=>x+1);installSubs.add(u);return()=>installSubs.delete(u)},[]);
  const can=!isStandalone()&&(!!installEvt||isIOS());
  const run=async showIOS=>{if(installEvt){installEvt.prompt();const r=await installEvt.userChoice.catch(()=>null);if(r&&r.outcome==='accepted')installEvt=null;installSubs.forEach(x=>x())}else if(isIOS())showIOS()};
  return {can,run}}
/* 3D icons (Fluent Emoji 3D, MIT) */
const CATICON={'Groceries':'shopping-cart','Fish & Seafood':'fish','Vegetables & Fruits':'red-apple','Restaurants & Takeaway':'hamburger','Transportation':'automobile','Housing':'house','Utilities':'light-bulb','Shopping':'shopping-bags','Healthcare':'pill','Entertainment':'clapper-board','Tabby Installments':'credit-card','Family Transfers':'money-with-wings','Other':'package'};
const CATCOL={'Groceries':'#1E9E73','Fish & Seafood':'#2BA3B8','Vegetables & Fruits':'#96C36A','Restaurants & Takeaway':'#E0982B','Transportation':'#4F6BED','Housing':'#8E6BBF','Utilities':'#F2C94C','Shopping':'#E58BA6','Healthcare':'#D64550','Entertainment':'#C9A66B','Tabby Installments':'#3BC7A4','Family Transfers':'#C77D3A','Other':'#9AA7C7'};
const EXTRA=['#5B8DEF','#F28C5B','#7CC4A8','#B07CD8','#E3B341','#5FB7D4'];
const catCol=c=>CATCOL[c]||EXTRA[[...c].reduce((a,ch)=>a+ch.charCodeAt(0),0)%EXTRA.length];
const DEFICON={...CATICON},DEFCOL={...CATCOL};
const applyCatLook=cats=>(cats||[]).forEach(c=>{if(c.ic)CATICON[c.n]=c.ic;else if(DEFICON[c.n])CATICON[c.n]=DEFICON[c.n];else CATICON[c.n]=guessIcon(c.n)||'label';if(c.col)CATCOL[c.n]=c.col;else if(DEFCOL[c.n])CATCOL[c.n]=DEFCOL[c.n];else delete CATCOL[c.n]});
const CatIcon=({c,s=26})=><Ico3 n={CATICON[c]||guessIcon(c)||'package'} s={s}/>;
const CATS={};const CATAR=CATS.ar={'Groceries':'بقالة','Fish & Seafood':'أسماك ومأكولات بحرية','Vegetables & Fruits':'خضار وفواكه','Restaurants & Takeaway':'مطاعم وطلبات خارجية','Transportation':'مواصلات','Housing':'سكن','Utilities':'فواتير وخدمات','Shopping':'تسوق','Healthcare':'صحة','Entertainment':'ترفيه','Tabby Installments':'أقساط تابي','Family Transfers':'تحويلات للأهل','Other':'أخرى'};
const PAY=['Cash','Card','Tabby','Tabby Card','Bank transfer','Other'];
const I18N={
en:{'p_Tabby Card':"Tabby Card",tabInst:"Installments (link)",tabCard:"Tabby Card",tcBill:"Tabby Card bill",paidFirst:"I already paid the first part",buyDate:"Purchase date",savePlan:"Saving plan",remit:"Send home",salaryQ:"Did your salary arrive?",salaryBody:"Start your new month from the day it came.",salaryToday:"It came today",salaryOther:"Another day",salaryTitle:"My salary arrived",salaryDate:"Which day did it come?",salaryNew:"New month",salaryGo:"Start new month",salaryUndo:"Back to the usual day",salaryDone:"New month started",salaryHint:"Salary came earlier or later this time? Set the real day.",debts:'Debts',debtsSub:'Money you lent or borrowed',debtOwedToMe:'Owed to me',debtIOwe:'I owe',debtNew:'New',debtILent:'I lent',debtIBorrowed:'I borrowed',debtWho:'Who?',debtDue:'Pay back by (optional)',debtEmpty:'No debts. Add one when you lend or borrow money.',debtDone:'Settled',debtGotBack:'Got money back',debtPaidBack:'I paid back',debtRemind:'Remind',debtLentTo:'owes you',debtOweTo:'you owe',debtPaidSoFar:'paid so far',debtSettled:'Settled',debtDel:'Delete this debt?',debtWaLent:'Hi {name}, a friendly reminder about the {a} I lent you. Thanks!',debtWaOwe:'Hi {name}, I haven’t forgotten the {a} I owe you. I’ll pay you back soon.',wallets:'Wallets',walletsSub:'Cash, cards and bank accounts',walletTotal:'All wallets',walletEmpty:'Add your cash, card or bank account to see what is left in each.',walletDefault:'Make default',walletIsDefault:'Default: new expenses go here',walletNew:'New wallet',walletName:'Name (e.g. Cash, Emirates NBD)',walletStart:'Balance now',walletMoves:'Transfers',walletTransfer:'Transfer',walletHint:'Expenses without a wallet count on the default one. A wallet starts from its balance on the day you add it.',walletDel:'Delete this wallet?',walletDelHint:'Its expenses stay; they move to the default wallet.',wallet:'Wallet',challenges:'Challenges',chNew:'New challenge',chEmpty:'Pick a small challenge. It makes saving a game.',chNoCatT:'No {cat} for {n} days',chNoSpendT:'{n} days without spending',chCapT:'Spend under {a} in {n} days',chDay:'Day {d} of {n}',chWon:'You did it!',chLost:'Broken this time. Try again!',chDel:'Delete this challenge?',chKindCat:'Skip one category',chKindNone:'No spending at all',chKindCap:'Spend under an amount',chLimit:'Limit',chStart:'Start',chWonToast:'Challenge done. Well played!',streakDays:'{n} days without spending',streakSub:'Keep it going!',autoGoal:'What is left of my budget each month goes here',autoGoalLast:'Last month added {a}',autoGoalDone:'{a} left from last month went to your goal',catLook:'Icon and colour',catLookHint:'Tap a category to change its icon and colour.',lock:'App lock',lockHint:'Ask for a PIN or your fingerprint when the app opens on this phone.',lockHintLocal:'Without an account, forgetting the PIN means losing the data on this phone.',lockTurnOn:'Turn on the lock',lockTurnOff:'Turn off the lock',lockOffDone:'Lock turned off',lockOn:'Lock is on',lockAfter:'Lock again after',lockNow:'Right away',minute:'minute',minutes:'minutes',lockBio:'Use fingerprint / face',lockBioAdd:'Unlock with fingerprint / face',lockBioOff:'Stop using fingerprint / face',lockBioOn:'Fingerprint / face unlock is on',lockBioFail:'Could not set up fingerprint / face on this device',lockBioAsk:'Use your fingerprint?',lockBioAskMsg:'Open the app with your fingerprint or face instead of typing the PIN. You can still use the PIN.',lockTitle:'SpendWise is locked',lockEnter:'Enter your PIN',lockWrong:'Wrong PIN',lockWait:'Too many tries. Wait {s} s',lockForgot:'Forgot the PIN?',lockForgotMsg:'You will be signed out on this phone and its data removed from it. Sign in again and your account data comes back. Without an account, what is on this phone is lost.',lockReset:'Sign out and remove',lockNewPin:'Choose a PIN',lockConfirmPin:'Type it again',lockMismatch:'The PINs did not match. Try again.',lockDigits:'digits',notNow:'Not now',feedback:'Suggest / report a problem',fb_idea:'Idea',fb_bug:'Problem',fb_other:'Other',fbIdeaHint:'What would make SpendWise better for you?',fbBugHint:'What happened, and what did you expect?',fbEmail:'Your email (optional, if you want a reply)',fbSend:'Send',fbErr:'Could not send. Check your connection and try again.',fbThanks:'Thank you!',fbThanksMsg:'Your message reached the team.',pasteSms:'Paste a bank SMS',pasteFail:'Allow pasting, or long-press the box and paste',smsHint:'Tip: paste a bank SMS here and it fills in the amount, shop and date.',emailReport:'Monthly summary by email',emailReportHint:'On the 1st of each month: what you spent, top categories and your budget.',google:'Continue with Google',or:'or',adminPage:'Owner panel',adminOpen:'Open the owner panel',feedbackShort:'Feedback',crash:'Something went wrong on this page. It was reported.',reload:'Reload',tourNext:"Next",tourSkip:"Skip",tourDone:"Let's start",tourAgain:"Show the tips again",tourT1:"Welcome to SpendWise",tourB1:"A 30-second tour of the main things. You can see it again any time from Settings.",tourT2:"Add what you bought",tourB2:"Type it naturally, like “rice 15, eggs 8”, tap the mic and say it, or read a receipt photo or PDF.",tourT3:"One expense in detail",tourB3:"This button adds a single expense or income with its date, category and payment method.",tourT4:"Your month at a glance",tourB4:"How much you spent this month and what is left of your budget. Set the budget from the Budget page.",tourT5:"Everything else is here",tourB5:"Reports and the PDF report, exchange rates, Tabby installments, recurring payments, goals and settings.",tourT6:"Saved and synced",tourB6:"This shows whether your data is saved to your account. Without an account it stays on this phone only.",tourT7:"You are all set",tourB7:"Start with your first expense. The more you add, the smarter your notes and reports get.",migrateMsgSt:"This device has a budget, recurring items or other setup that is not in any account. Move it into the account you just signed in to? If not, it is removed from this device and the account starts empty.",voice:"Speak",listening:"Listening…",voiceErr:"Voice input did not work. Try again or type it.",micDenied:"Microphone is blocked for this site in your browser settings.",subsFound:"Looks like subscriptions",subsSub:"Paid every month for about the same amount. Add them so they are counted ahead of time.",addRec:"Add",nMonths:"{n} months",rollover:"Carry what is left over to next month",carried:"Carried over from last month",shareApp:"Share the app",shareText:"I track my spending with SpendWise. It is free and in 6 languages:",linkCopied:"Link copied. Paste it anywhere.",admin:"App numbers (only you see this)",adminHint:"Active = synced something in that period.",a_users:"Accounts",a_new7:"New this week",a_new30:"New this month",a_active7:"Active this week",a_active30:"Active this month",a_tx:"Saved entries",backupTitle:"Monthly backup",backupBody:"Save a copy of your data on this phone. It takes a second.",backupBtn:"Save backup",p_Cash:'Cash',p_Card:'Card',p_Tabby:'Tabby','p_Bank transfer':'Bank transfer',p_Other:'Other',pdfReport:'PDF report',captchaFail:'We could not check that you are not a robot. Reload the page and try again.',yearReady:'Your {y} is ready',yearReadyBody:'See your year in cards you can share.',yearShort:'My year',repReady:'Your weekly report is ready',repReadyBody:'Last week you spent {a}. See it as a PDF.',openReport:'Open',hideIt:'Hide',fx:'Exchange rates',fxSub:'Live rates for sending money or spending abroad',currency:'Main currency',curNote:'Changing it does not convert amounts you already saved.',swap:'Swap',youGet:'You get',fee:'Exchange fee / margin %',afterFee:'After the fee',midNote:'These are mid-market rates. Exchange houses and banks add a margin, so you usually receive a little less.',fxQuick:'{a} in other currencies',ratesUpd:'Updated',ratesOld:'No connection — last saved rates from',refresh:'Refresh',noRates:'Could not load exchange rates. Check your connection.',retry:'Try again',loading:'Loading…',dashboard:'Dashboard',transactions:'Transactions',budget:'Budget',reports:'Reports',settings:'Settings',spent:'Spent this month',monthlyBudget:'Monthly budget',remaining:'Remaining',savings:'Savings',avgDay:'Average per day',topCat:'Top category',count:'Transactions',last6:'Last 6 months',byCat:'By category',daily:'Daily spending',prev:'Previous month',cur:'This month',quick:'Add purchases',hint:'Type naturally: “rice 15, eggs 8, fish 12 AED” or “2 كيلو طماطم 10 درهم”',read:'Read entries',saveAll:'Save all',item:'Item',amount:'Amount',qty:'Qty',category:'Category',date:'Date',note:'Note',payment:'Payment',income:'Income',expense:'Expense',search:'Search name, note or category',all:'All',edit:'Edit',del:'Delete',confirmDel:'Delete this transaction?',cancel:'Cancel',save:'Save',empty:'Nothing here yet.',safeDay:'Safe to spend per day',missing:'Amount missing – enter it or remove the row',today:'Today',week:'Last 7 days',month:'This month',from:'From',to:'To',min:'Min',max:'Max',setBudget:'Set monthly budget',catBudgets:'Category budgets',used:'used',w75:'reached 75% of budget',w90:'reached 90% of budget',w100:'went over budget',csv:'Export CSV',pdf:'Print / save PDF',highDay:'Highest spending day',topItems:'Most purchased items',vsBudget:'Budget vs actual',history:'Monthly history',autoReport:'Generate monthly report automatically',language:'Language',dark:'Dark mode',addCat:'Add category',exportAll:'Export backup (JSON)',importAll:'Import backup',syncNow:'Sync now',synced:'Synced',syncing:'Syncing…',pending:'pending',offline:'Offline – saved on this device',error:'Sync failed – will retry',nothingRead:'Nothing recognised. Try “item amount”.',recurring:'Repeat monthly',tx:'transactions',tabbyMonth:'Paid via Tabby this month',tabby:'Tabby',recur:'Recurring',plan:'Purchase name',total:'Total amount',nInst:'No. of installments',firstDue:'First due date',twoWeeks:'Every 2 weeks',weekly:'Every week',monthly:'Every month',addPlan:'Add installment plan',nextDue:'Next Tabby installment',owed:'Remaining to Tabby',markPaid:'Mark paid',paidOk:'Paid',overdue:'Overdue',undo:'Undo',deletedMsg:'Transaction deleted',dayOfMonth:'Day of month',add:'Add',active:'Active',ruleHint:'Added automatically every month on that day. Deleting a generated entry will not bring it back.',noPlans:'No installment plans yet.',noRules:'No recurring items yet.',delPlan:'Delete this plan?',addRule:'Add recurring item',every:'every month on day',goals:'Goals',goalName:'Goal (e.g. Trip)',target:'Target amount',saved:'Saved',addMoney:'Add',withdraw:'Withdraw',noGoals:'No goals yet.',delGoal:'Delete this goal?',receipt:'Receipt',attach:'Attach photo',bulkCat:'Set category…',bulkPay:'Set payment…',selected:'selected',dueToday:'due today',dueIn:'due in',days:'days',tabbyDue:'Tabby installment',remainingOf:'to go',calendar:'Calendar',shopping:'Shopping',quickBtns:'Quick buttons',done:'Done',bought:'Bought',price:'Price',addItems:'Add items, e.g. milk 12, eggs, bread',clearDone:'Clear bought',estimated:'Estimated total',noItems:'Your list is empty.',subsMonthly:'Recurring per month',subsYearly:'Recurring per year',nextRenewal:'next',exportExcel:'Export Excel',startDay:'Month starts on day (e.g. salary day)',weeklyEmail:'Send weekly email report (Fridays 6pm)',sendTest:'Send test email now',emailSent:'Email sent',runOut:'At this pace the budget runs out around',willSave:'At this pace you will save about',projected:'projected spending',overBudget:'You have already passed the budget',addQuick:'New quick button',readInvoice:'Read invoice (PDF or photo)',reading:'Reading…',seeText:'Show the text that was read',invoiceFail:'Could not read the file',more:'More',newTx:'New transaction',login:'Sign in to sync',password:'Password',signIn:'Sign in',wrongPw:'Wrong password, try again.',signUp:'Create account',email:'Email',forgotPw:'Forgot password?',newPw:'Set a new password',newPwLabel:'Password (8+ characters)',noAccount:'New here? Create an account',haveAccount:'I have an account',back:'Back',checkEmail:'Check your email and open the link to confirm your account, then sign in.',resetSent:'If that email has an account, a reset link is on its way.',pwChanged:'Password changed',wrongLogin:'Wrong email or password.',confirmFirst:'Confirm your email first: open the link we sent you.',emailUsed:'This email already has an account. Sign in instead.',pwShort:'Use at least 8 characters.',tooMany:'Too many tries. Wait a few minutes and try again.',account:'Account',signedInAs:'Signed in as',localNote:'Your data is only on this device. Create a free account to keep it safe and use it on your other devices.',delAccount:'Delete account',delAccountMsg:'This deletes your account and all its data from our servers, now and for good. Export a backup first if you want to keep anything.',delForever:'Delete forever',accountDeleted:'Your account was deleted.',signOutMsg:'Your data stays in your account. It will be removed from this device, including receipt photos (those are kept on this device only).',unsynced:'{n} changes have not reached your account yet (no connection). Signing out now loses them.',migrateTitle:'Move your data into this account?',migrateMsg:'This device has {n} transactions that are not in any account. Move them into the account you just signed in to? If not, they are removed from this device.',migrateYes:'Move them',install:'Install',installTitle:'Install SpendWise',installSub:'Opens like an app from your home screen, works offline.',installIOS:'Add to your home screen',ios1a:'Tap the Share button',ios1b:'at the bottom of Safari.',ios2:'Scroll down and tap',ios2b:'Add to Home Screen',ios3:'Tap Add. SpendWise is now on your home screen.',iosSafari:'This works in Safari. In other browsers on iPhone, open the site in Safari first.',gotIt:'Got it',close:'Close',obTitle:'Two quick things',obSub:'So your months and alerts match your life. You can change both later in Settings.',obBudget:'Monthly budget (optional)',obHint:'Tip: add your first expense with the + button, or type "rice 15, eggs 8" on the dashboard.',skip:'Skip',obGo:'Start',migrateNo:'No, remove them',welcomeTitle:'Know where your money goes',welcomeSub:'A simple, free expense tracker in 6 languages, made for the UAE. Works offline.',startFree:'Start free',tryLocal:'Try it without an account',f1:'Read receipts',f1d:'Photo or PDF: the amount, date and shop are filled in for you.',f2:'Tabby installments',f2d:'Every installment, with a reminder the day before.',f3:'Budgets that warn you',f3d:'Per category, with an alert at 90%.',f4:'Your data, private',f4d:'Only you can see it. Export or delete it any time.',privacy:'Privacy',terms:'Terms',agree:'By creating an account you accept the',local:'On this device only',notes:'This month at a glance',locked:'Too many wrong tries. Try again in {m} min.',aiReading:'Reading with AI…',notify:'Reminders: Tabby installments (a day before) and budget at 90%',notifyHint:'On iPhone, add the app to the Home Screen first. When the app is closed, only Android Chrome checks in the background; otherwise reminders appear when you open the app.',notifyDenied:'Notifications are blocked for this site in the browser settings.',notifyOn:'Reminders are on',signOut:'Sign out',needLogin:'Sign in needed',imgErr:'Could not read the image',badFile:'Invalid backup file',popups:'Please allow pop-ups to export the PDF',excelFail:'Excel export failed (needs internet the first time)',showMore:'Show more',saved2:'Saved',imported:'Backup imported'},
ar:{'p_Tabby Card':"كارت تابي",tabInst:"تقسيط باللينك",tabCard:"كارت تابي",tcBill:"فاتورة كارت تابي",paidFirst:"دفعت أول دفعة خلاص",buyDate:"تاريخ الشراء",savePlan:"خطة التوفير",remit:"حوّل لأهلك",salaryQ:"الراتب نزل؟",salaryBody:"ابدأ شهرك الجديد من يوم ما نزل.",salaryToday:"نزل النهارده",salaryOther:"يوم تاني",salaryTitle:"الراتب نزل",salaryDate:"نزل يوم كام؟",salaryNew:"الشهر الجديد",salaryGo:"ابدأ شهر جديد",salaryUndo:"ارجع لليوم المعتاد",salaryDone:"الشهر الجديد بدأ",salaryHint:"الراتب نزل بدري أو متأخر المرة دي؟ حدد اليوم الحقيقي.",debts:'السلف والديون',debtsSub:'فلوس سلّفتها أو استلفتها',debtOwedToMe:'ليّا عند الناس',debtIOwe:'عليّا للناس',debtNew:'جديد',debtILent:'سلّفت حد',debtIBorrowed:'استلفت من حد',debtWho:'مين؟',debtDue:'هترجع إمتى (اختياري)',debtEmpty:'مفيش سلف. ضيف واحدة لما تسلّف أو تستلف فلوس.',debtDone:'اللي خلصت',debtGotBack:'رجعلي فلوس',debtPaidBack:'رجّعت فلوس',debtRemind:'فكّره',debtLentTo:'عليه ليك',debtOweTo:'عليك ليه',debtPaidSoFar:'اترجّع لحد دلوقتي',debtSettled:'خلصت',debtDel:'تمسح السلفة دي؟',debtWaLent:'أهلاً {name}، بفكّرك بس بالـ {a} اللي سلّفتهملك. شكراً!',debtWaOwe:'أهلاً {name}، مش ناسي الـ {a} اللي عليّا ليك، هرجعهملك قريب.',wallets:'المحافظ',walletsSub:'الكاش والكروت وحسابات البنك',walletTotal:'كل المحافظ',walletEmpty:'ضيف الكاش أو الكارت أو حساب البنك عشان تعرف فاضل كام في كل واحد.',walletDefault:'خليها الأساسية',walletIsDefault:'الأساسية: المصروفات الجديدة بتتحسب عليها',walletNew:'محفظة جديدة',walletName:'الاسم (مثلاً: كاش، بنك الإمارات دبي الوطني)',walletStart:'الرصيد دلوقتي',walletMoves:'التحويلات',walletTransfer:'تحويل',walletHint:'المصروفات اللي من غير محفظة بتتحسب على المحفظة الأساسية. كل محفظة بتبدأ من رصيدها يوم ما ضفتها.',walletDel:'تمسح المحفظة دي؟',walletDelHint:'مصروفاتها مش هتتمسح، هتتحسب على المحفظة الأساسية.',wallet:'المحفظة',challenges:'التحديات',chNew:'تحدي جديد',chEmpty:'اختار تحدي صغير، هيخلّي التوفير لعبة.',chNoCatT:'من غير {cat} لمدة {n} يوم',chNoSpendT:'{n} أيام من غير مصاريف',chCapT:'اصرف أقل من {a} في {n} يوم',chDay:'اليوم {d} من {n}',chWon:'عملتها!',chLost:'اتكسر المرة دي. جرّب تاني!',chDel:'تمسح التحدي ده؟',chKindCat:'ابعد عن فئة',chKindNone:'من غير مصاريف خالص',chKindCap:'اصرف أقل من مبلغ',chLimit:'الحد',chStart:'ابدأ',chWonToast:'خلّصت التحدي. برافو عليك!',streakDays:'{n} أيام من غير مصاريف',streakSub:'كمّل كده!',autoGoal:'اللي يفضل من ميزانيتي كل شهر يروح هنا',autoGoalLast:'الشهر اللي فات اتضاف {a}',autoGoalDone:'{a} فضلوا من الشهر اللي فات وراحوا لهدفك',catLook:'الأيقونة واللون',catLookHint:'دوس على أي فئة عشان تغيّر أيقونتها ولونها.',lock:'قفل التطبيق',lockHint:'يطلب رقم سري أو بصمتك لما التطبيق يفتح على الموبايل ده.',lockHintLocal:'من غير حساب، لو نسيت الرقم هتخسر البيانات اللي على الموبايل.',lockTurnOn:'شغّل القفل',lockTurnOff:'اقفل القفل',lockOffDone:'القفل اتشال',lockOn:'القفل شغّال',lockAfter:'يقفل تاني بعد',lockNow:'على طول',minute:'دقيقة',minutes:'دقايق',lockBio:'افتح بالبصمة / الوش',lockBioAdd:'افتح بالبصمة أو الوش',lockBioOff:'وقّف البصمة / الوش',lockBioOn:'الفتح بالبصمة شغّال',lockBioFail:'مقدرناش نشغّل البصمة على الجهاز ده',lockBioAsk:'تستخدم بصمتك؟',lockBioAskMsg:'افتح التطبيق ببصمتك أو وشّك بدل ما تكتب الرقم. الرقم هيفضل شغّال برضه.',lockTitle:'SpendWise مقفول',lockEnter:'اكتب الرقم السري',lockWrong:'الرقم غلط',lockWait:'محاولات كتير. استنى {s} ثانية',lockForgot:'نسيت الرقم؟',lockForgotMsg:'هتخرج من حسابك على الموبايل ده وبياناته هتتمسح منه. لما تدخل تاني بياناتك هترجع من حسابك. لو مش عامل حساب، اللي على الموبايل هيضيع.',lockReset:'اخرج وامسح',lockNewPin:'اختار رقم سري',lockConfirmPin:'اكتبه تاني',lockMismatch:'الرقمين مش زي بعض. جرّب تاني.',lockDigits:'أرقام',notNow:'مش دلوقتي',feedback:'اقترح ميزة / بلّغ عن مشكلة',fb_idea:'اقتراح',fb_bug:'مشكلة',fb_other:'حاجة تانية',fbIdeaHint:'إيه اللي يخلّي SpendWise أحسن ليك؟',fbBugHint:'إيه اللي حصل، وكنت متوقع إيه؟',fbEmail:'إيميلك (اختياري، لو عايز رد)',fbSend:'ابعت',fbErr:'ما اتبعتش. اتأكد من النت وجرّب تاني.',fbThanks:'شكراً ليك!',fbThanksMsg:'رسالتك وصلت.',pasteSms:'الصق رسالة البنك',pasteFail:'اسمح باللصق، أو دوس دوسة طويلة على المربع والصق',smsHint:'نصيحة: الصق رسالة البنك هنا وهو يطلّع المبلغ والمحل والتاريخ لوحده.',emailReport:'ملخص شهري على الإيميل',emailReportHint:'أول كل شهر: صرفت كام، وأكتر الفئات، والميزانية.',google:'كمّل بحساب جوجل',or:'أو',adminPage:'لوحة المالك',adminOpen:'افتح لوحة المالك',feedbackShort:'اقتراحات',crash:'حصل خطأ في الصفحة دي، واتبلّغ عنه.',reload:'حمّل تاني',tourNext:"التالي",tourSkip:"تخطّي",tourDone:"يلا نبدأ",tourAgain:"اعرض الإرشادات تاني",tourT1:"أهلاً بيك في SpendWise",tourB1:"جولة 30 ثانية في أهم الحاجات. تقدر تشوفها تاني في أي وقت من الإعدادات.",tourT2:"سجّل مشترياتك",tourB2:"اكتبها بكلامك زي «رز 15، بيض 8»، أو دوس الميكروفون واتكلم، أو صوّر الفاتورة أو ارفعها PDF.",tourT3:"مصروف واحد بالتفصيل",tourB3:"الزرار ده بيضيف مصروف أو دخل واحد بتاريخه وفئته وطريقة الدفع.",tourT4:"شهرك في لمحة",tourB4:"صرفت كام الشهر ده والباقي من ميزانيتك. حط ميزانيتك من صفحة الميزانية.",tourT5:"كل حاجة تانية هنا",tourB5:"التقارير وتقرير PDF، أسعار العملات، أقساط تابي، المصروفات المتكررة، الأهداف والإعدادات.",tourT6:"محفوظ ومتزامن",tourB6:"العلامة دي بتقولك إن بياناتك اتحفظت في حسابك. من غير حساب، بتفضل على الموبايل ده بس.",tourT7:"كده إنت جاهز",tourB7:"ابدأ بأول مصروف. كل ما تسجّل أكتر، الملاحظات والتقارير هتبقى أدق.",migrateMsgSt:"على الجهاز ده ميزانية أو مصروفات متكررة أو إعدادات مش في أي حساب. تنقلها للحساب اللي لسه داخل بيه؟ لو لأ، هتتمسح من الجهاز والحساب هيبدأ فاضي.",voice:"اتكلم",listening:"بسمعك…",voiceErr:"الإدخال بالصوت ما اشتغلش. جرّب تاني أو اكتبها.",micDenied:"الميكروفون مقفول للموقع ده من إعدادات المتصفح.",subsFound:"شكلها اشتراكات",subsSub:"بتدفعها كل شهر بنفس المبلغ تقريباً. ضيفها عشان تتحسب من بدري.",addRec:"ضيف",nMonths:"{n} شهور",rollover:"رحّل الباقي من الميزانية للشهر الجاي",carried:"مترحّل من الشهر اللي فات",shareApp:"شارك التطبيق",shareText:"بسجّل مصروفاتي على SpendWise، مجاني وبـ 6 لغات:",linkCopied:"اتنسخ الرابط. الصقه في أي حتة.",admin:"أرقام التطبيق (إنت بس اللي شايفها)",adminHint:"نشط = زامن حاجة في الفترة دي.",a_users:"الحسابات",a_new7:"جداد الأسبوع ده",a_new30:"جداد الشهر ده",a_active7:"نشطين الأسبوع ده",a_active30:"نشطين الشهر ده",a_tx:"المصروفات المحفوظة",backupTitle:"نسخة احتياطية شهرية",backupBody:"احفظ نسخة من بياناتك على الموبايل. بتاخد ثانية.",backupBtn:"احفظ نسخة",p_Cash:'كاش',p_Card:'بطاقة',p_Tabby:'تابي','p_Bank transfer':'تحويل بنكي',p_Other:'أخرى',pdfReport:'تقرير PDF',captchaFail:'ما قدرناش نتأكد إنك مش روبوت. حدّث الصفحة وجرّب تاني.',yearReady:'ملخص سنتك {y} جاهز',yearReadyBody:'شوف سنتك في كروت تقدر تشاركها.',yearShort:'ملخص سنتي',repReady:'تقريرك الأسبوعي جاهز',repReadyBody:'صرفت الأسبوع اللي فات {a}. شوفه PDF.',openReport:'افتحه',hideIt:'إخفاء',fx:'أسعار العملات',fxSub:'أسعار محدّثة للتحويل أو الصرف برا',currency:'العملة الأساسية',curNote:'تغيير العملة مش بيحوّل المبالغ اللي سجلتها قبل كده.',swap:'تبديل',youGet:'هتستلم',fee:'رسوم أو فرق سعر الصرافة %',afterFee:'بعد الرسوم',midNote:'دي أسعار السوق. الصرافات والبنوك بتاخد فرق سعر، فغالباً هتستلم أقل شوية.',fxQuick:'{a} بالعملات التانية',ratesUpd:'آخر تحديث',ratesOld:'مفيش نت — آخر أسعار محفوظة من',refresh:'تحديث',noRates:'ما قدرناش نجيب الأسعار. اتأكد من النت.',retry:'حاول تاني',loading:'جاري التحميل…',dashboard:'لوحة التحكم',transactions:'المعاملات',budget:'الميزانية',reports:'التقارير',settings:'الإعدادات',spent:'المصروف هذا الشهر',monthlyBudget:'الميزانية الشهرية',remaining:'المتبقي',savings:'المدخرات',avgDay:'المتوسط اليومي',topCat:'أعلى فئة',count:'عدد المعاملات',last6:'آخر 6 أشهر',byCat:'حسب الفئة',daily:'الإنفاق اليومي',prev:'الشهر السابق',cur:'هذا الشهر',quick:'إضافة مشتريات',hint:'اكتب بشكل طبيعي: «رز 15، بيض 8، سمك 12 درهم»',read:'قراءة المدخلات',saveAll:'حفظ الكل',item:'الصنف',amount:'المبلغ',qty:'الكمية',category:'الفئة',date:'التاريخ',note:'ملاحظة',payment:'طريقة الدفع',income:'دخل',expense:'مصروف',search:'ابحث بالاسم أو الملاحظة أو الفئة',all:'الكل',edit:'تعديل',del:'حذف',confirmDel:'حذف هذه المعاملة؟',cancel:'إلغاء',save:'حفظ',empty:'لا يوجد شيء بعد.',safeDay:'المبلغ الآمن للصرف يوميًا',missing:'المبلغ ناقص – أدخله أو احذف السطر',today:'اليوم',week:'آخر 7 أيام',month:'هذا الشهر',from:'من',to:'إلى',min:'الأدنى',max:'الأعلى',setBudget:'حدد الميزانية الشهرية',catBudgets:'ميزانيات الفئات',used:'مستخدم',w75:'وصلت إلى 75% من الميزانية',w90:'وصلت إلى 90% من الميزانية',w100:'تجاوزت الميزانية',csv:'تصدير CSV',pdf:'طباعة / حفظ PDF',highDay:'أعلى يوم إنفاقًا',topItems:'الأكثر شراءً',vsBudget:'الميزانية مقابل الفعلي',history:'السجل الشهري',autoReport:'إنشاء التقرير الشهري تلقائيًا',language:'اللغة',dark:'الوضع الداكن',addCat:'إضافة فئة',exportAll:'تصدير نسخة احتياطية (JSON)',importAll:'استيراد نسخة احتياطية',syncNow:'مزامنة الآن',synced:'تمت المزامنة',syncing:'جارٍ المزامنة…',pending:'معلّق',offline:'غير متصل – محفوظ على الجهاز',error:'فشلت المزامنة – ستُعاد المحاولة',nothingRead:'لم يتم التعرف على شيء. جرّب «صنف مبلغ».',recurring:'تكرار شهري',tx:'معاملة',tabbyMonth:'المدفوع عبر تابي هذا الشهر',tabby:'تابي',recur:'متكرر',plan:'اسم المشتريات',total:'المبلغ الإجمالي',nInst:'عدد الأقساط',firstDue:'تاريخ أول قسط',twoWeeks:'كل أسبوعين',weekly:'كل أسبوع',monthly:'كل شهر',addPlan:'إضافة خطة أقساط',nextDue:'القسط القادم لتابي',owed:'المتبقي لتابي',markPaid:'تم الدفع',paidOk:'مدفوع',overdue:'متأخر',undo:'تراجع',deletedMsg:'تم حذف المعاملة',dayOfMonth:'يوم الشهر',add:'إضافة',active:'مفعّل',ruleHint:'تُضاف تلقائيًا كل شهر في هذا اليوم. حذف معاملة مُولّدة لن يعيدها.',noPlans:'لا توجد خطط أقساط بعد.',noRules:'لا توجد عناصر متكررة بعد.',delPlan:'حذف هذه الخطة؟',addRule:'إضافة عنصر متكرر',every:'كل شهر في اليوم',goals:'الأهداف',goalName:'الهدف (مثلًا: سفر)',target:'المبلغ المستهدف',saved:'المدخر',addMoney:'إضافة',withdraw:'سحب',noGoals:'لا توجد أهداف بعد.',delGoal:'حذف هذا الهدف؟',receipt:'إيصال',attach:'إرفاق صورة',bulkCat:'تغيير الفئة…',bulkPay:'تغيير طريقة الدفع…',selected:'محدد',dueToday:'مستحق اليوم',dueIn:'مستحق بعد',days:'أيام',tabbyDue:'قسط تابي',remainingOf:'متبقي',calendar:'التقويم',shopping:'المشتريات',quickBtns:'أزرار سريعة',done:'تم',bought:'اشتريته',price:'السعر',addItems:'أضف أصنافًا، مثلًا: حليب 12، بيض، خبز',clearDone:'مسح المشتراة',estimated:'الإجمالي التقديري',noItems:'القائمة فارغة.',subsMonthly:'المتكرر شهريًا',subsYearly:'المتكرر سنويًا',nextRenewal:'التالي',exportExcel:'تصدير Excel',startDay:'بداية الشهر في اليوم (مثلًا يوم الراتب)',weeklyEmail:'إرسال تقرير أسبوعي بالإيميل (الجمعة 6 مساءً)',sendTest:'إرسال إيميل تجريبي الآن',emailSent:'تم إرسال الإيميل',runOut:'بهذا المعدل ستنتهي الميزانية تقريبًا في',willSave:'بهذا المعدل ستوفّر حوالي',projected:'الإنفاق المتوقع',overBudget:'لقد تجاوزت الميزانية بالفعل',addQuick:'زر سريع جديد',readInvoice:'قراءة فاتورة (PDF أو صورة)',reading:'جارٍ القراءة…',seeText:'عرض النص الذي تمت قراءته',invoiceFail:'تعذّرت قراءة الملف',more:'المزيد',newTx:'معاملة جديدة',login:'سجّل الدخول للمزامنة',password:'كلمة المرور',signIn:'دخول',wrongPw:'كلمة المرور غلط، جرّب تاني.',signUp:'إنشاء حساب',email:'الإيميل',forgotPw:'نسيت كلمة المرور؟',newPw:'كلمة مرور جديدة',newPwLabel:'كلمة المرور (8 حروف أو أكتر)',noAccount:'جديد هنا؟ اعمل حساب',haveAccount:'عندي حساب',back:'رجوع',checkEmail:'افتح الإيميل ودوس على الرابط عشان تأكد حسابك، وبعدين سجّل دخول.',resetSent:'لو الإيميل ده ليه حساب، هيوصلك رابط تغيير كلمة المرور.',pwChanged:'اتغيرت كلمة المرور',wrongLogin:'الإيميل أو كلمة المرور غلط.',confirmFirst:'أكّد إيميلك الأول: افتح الرابط اللي بعتناهولك.',emailUsed:'الإيميل ده ليه حساب بالفعل. سجّل دخول.',pwShort:'استخدم 8 حروف على الأقل.',tooMany:'محاولات كتير. استنى كام دقيقة وجرّب تاني.',account:'الحساب',signedInAs:'داخل بحساب',localNote:'بياناتك على الجهاز ده بس. اعمل حساب مجاني عشان تتحفظ وتقدر تستخدمها على أجهزتك التانية.',delAccount:'حذف الحساب',delAccountMsg:'ده هيمسح حسابك وكل بياناته من السيرفر، نهائياً. لو عايز تحتفظ بحاجة، اعمل نسخة احتياطية الأول.',delForever:'احذف نهائياً',accountDeleted:'اتمسح حسابك.',signOutMsg:'بياناتك محفوظة في حسابك. هتتمسح من الجهاز ده، ومعاها صور الفواتير (دي محفوظة على الجهاز ده بس).',unsynced:'فيه {n} تعديلات لسه ما وصلتش لحسابك (مفيش نت). لو خرجت دلوقتي هتضيع.',migrateTitle:'تنقل بياناتك للحساب ده؟',migrateMsg:'على الجهاز ده {n} عملية مش في أي حساب. تنقلها للحساب اللي لسه داخل بيه؟ لو لأ، هتتمسح من الجهاز.',migrateYes:'انقلها',install:'ثبّت',installTitle:'ثبّت SpendWise',installSub:'يفتح زي أي تطبيق من الشاشة الرئيسية، ويشتغل من غير نت.',installIOS:'ضيفه للشاشة الرئيسية',ios1a:'دوس على زرار المشاركة',ios1b:'تحت في Safari.',ios2:'انزل لتحت ودوس',ios2b:'إضافة إلى الشاشة الرئيسية',ios3:'دوس إضافة. كده SpendWise بقى على الشاشة الرئيسية.',iosSafari:'الطريقة دي في Safari. لو فاتح من متصفح تاني على الآيفون، افتح الموقع في Safari الأول.',gotIt:'تمام',close:'إغلاق',obTitle:'حاجتين بسرعة',obSub:'عشان الشهر والتنبيهات يمشوا على حسب ظروفك. تقدر تغيّرهم بعدين من الإعدادات.',obBudget:'الميزانية الشهرية (اختياري)',obHint:'نصيحة: ضيف أول مصروف من زرار +، أو اكتب "رز 15، بيض 8" في لوحة التحكم.',skip:'تخطي',obGo:'يلا نبدأ',migrateNo:'لا، امسحها',welcomeTitle:'اعرف فلوسك بتروح فين',welcomeSub:'تطبيق مصروفات بسيط ومجاني بـ 6 لغات، معمول للإمارات. وبيشتغل من غير نت.',startFree:'ابدأ مجاناً',tryLocal:'جرّب من غير حساب',f1:'قراءة الفواتير',f1d:'صورة أو PDF: المبلغ والتاريخ والمحل بيتكتبوا لوحدهم.',f2:'أقساط تابي',f2d:'كل قسط، وتنبيه قبله بيوم.',f3:'ميزانية بتنبهك',f3d:'لكل فئة، وتنبيه عند 90%.',f4:'بياناتك ليك بس',f4d:'محدش يشوفها غيرك، وتقدر تصدّرها أو تمسحها في أي وقت.',privacy:'الخصوصية',terms:'الشروط',agree:'بإنشاء حساب إنت موافق على',local:'على الجهاز ده بس',notes:'ملاحظات الشهر',locked:'محاولات غلط كتير. جرّب تاني بعد {m} دقيقة.',aiReading:'بقرا الفاتورة بالذكاء الاصطناعي…',notify:'تنبيهات: أقساط تابي (قبلها بيوم) والميزانية عند 90%',notifyHint:'على الآيفون لازم تضيف التطبيق للشاشة الرئيسية الأول. والتطبيق مقفول، أندرويد كروم بس هو اللي بيشيك في الخلفية؛ غير كده التنبيه بيظهر لما تفتح التطبيق.',notifyDenied:'الإشعارات مقفولة للموقع ده من إعدادات المتصفح.',notifyOn:'التنبيهات اشتغلت',signOut:'تسجيل خروج',needLogin:'مطلوب تسجيل الدخول',imgErr:'تعذّرت قراءة الصورة',badFile:'ملف النسخة الاحتياطية غير صالح',popups:'اسمح بالنوافذ المنبثقة لتصدير PDF',excelFail:'فشل تصدير Excel (يحتاج إنترنت أول مرة)',showMore:'عرض المزيد',saved2:'تم الحفظ',imported:'تم استيراد النسخة الاحتياطية'}};

/* ---------- storage (IndexedDB) ---------- */
const DB=(()=>{let p;const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open('spendwise',1);r.onupgradeneeded=()=>{r.result.createObjectStore('tx',{keyPath:'id'});r.result.createObjectStore('kv',{keyPath:'k'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const run=async(s,m,f)=>{const d=await open();return new Promise((res,rej)=>{const t=d.transaction(s,m);const q=f(t.objectStore(s));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})};
return{all:()=>run('tx','readonly',s=>s.getAll()),putMany:a=>run('tx','readwrite',s=>{a.forEach(x=>s.put(x))}),get:k=>run('kv','readonly',s=>s.get(k)).then(r=>r&&r.v),set:(k,v)=>run('kv','readwrite',s=>s.put({k,v})),
  clear:()=>Promise.all([run('tx','readwrite',s=>{s.clear()}),run('kv','readwrite',s=>{s.clear()})])}})();
/* Invoice reading with AI (Netlify function "invoice"). Off: it costs money per invoice. Before turning it on,
   make that function check the Supabase sign-in token instead of the old password token. */
const AI_INVOICE=false;

/* ---------- helpers ---------- */
const nextDue=r=>{const d=today(),m=d.slice(0,7),c=recDate(m,r.day);return c>=d?c:recDate(shiftMonth(m,1),r.day)};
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
let cloudFiles=null;   // this account's photo folder, while signed in
const getRcp=x=>loadPhoto(DB,cloudFiles,x);   // receipt images: on this device, and in the account if that is turned on
/* Invoice reading with Claude through the Netlify function. Returns null when it isn't set up or fails, so the caller falls back to reading on the phone. */
const b64=f=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(f)});
const aiInvoice=async(f,img,cats)=>{try{
  const pdf=isPdf(f)&&f.size<4e6;const data=pdf?await b64(f):img&&img.split(',')[1];if(!data)return null;
  const r=await fetch('/.netlify/functions/invoice',{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({token:((await sb.auth.getSession()).data.session||{}).access_token||'',mediaType:pdf?'application/pdf':'image/jpeg',data,cats:cats.map(c=>c.n)})}).then(x=>x.json());
  if(!r.ok)return null;const o=r.ok;const store=(o.store||'').trim(),items=(o.items||'').trim();
  return{name:(store&&items?store+' – '+items:store||items||'Invoice').slice(0,80),amount:o.amount>0?String(o.amount):'',date:o.date||'',cat:o.category||'Other',pay:o.payment||'Cash',note:[o.invoice_no?'Invoice '+o.invoice_no:'',o.currency&&o.currency!=='AED'?o.currency:''].filter(Boolean).join(' · ')}
}catch(e){return null}};
const toReceipt=async f=>{if(isPdf(f)){const L=await loadPDF();const pdf=await L.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;const im=await pdfToImage(pdf);if(!im)throw new Error('pdf render');return im}return shrink(f)};
/* Before OCR: scale to ~1600px on the long side (small photos are enlarged), turn grey, and stretch the contrast
   (ignoring the darkest and lightest 1%). Helps Tesseract with dim, faded or low-resolution receipt photos. */
const prepOCR=src=>new Promise((res,rej)=>{const url=typeof src==='string'?src:URL.createObjectURL(src);const im=new Image();
  im.onload=()=>{if(typeof src!=='string')URL.revokeObjectURL(url);const k=Math.min(2.5,1600/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
    const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(im,0,0,c.width,c.height);const d=g.getImageData(0,0,c.width,c.height),px=d.data,h=new Uint32Array(256);
    for(let i=0;i<px.length;i+=4){const y=(px[i]*299+px[i+1]*587+px[i+2]*114)/1000|0;px[i]=y;h[y]++}
    const n=px.length/4;let lo=0,hi=255,acc=0;while(lo<255&&(acc+=h[lo])<n*.01)lo++;acc=0;while(hi>0&&(acc+=h[hi])<n*.01)hi--;if(hi-lo<30){lo=0;hi=255}const sc=255/(hi-lo);
    for(let i=0;i<px.length;i+=4){const v=Math.max(0,Math.min(255,(px[i]-lo)*sc));px[i]=px[i+1]=px[i+2]=v}
    g.putImageData(d,0,0);res(c)};
  im.onerror=()=>res(src);im.src=url});
const shrink=file=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,900/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.7))};im.onerror=rej;im.src=r.result};r.onerror=rej;r.readAsDataURL(file)});
const ensureCat=s=>s.cats.some(c=>c.n==='Tabby Installments')?s:{...s,cats:[...s.cats,{n:'Tabby Installments',b:0}]};

/* ---------- small components ---------- */
function ChartBox({type,data,options}){const r=useRef(),c=useRef();const {st}=useContext(Ctx);const dark=!!st.dark;
  useEffect(()=>{let live=true;loadChart().then(Chart=>{if(!live||!r.current)return;c.current&&c.current.destroy();
    const tx=dark?'#AEB8D0':'#6B7385',grid=dark?'rgba(255,255,255,.07)':'rgba(14,27,61,.06)';
    const axes=type==='doughnut'?{}:{scales:{x:{ticks:{color:tx},grid:{display:false},border:{display:false}},y:{beginAtZero:true,ticks:{color:tx},grid:{color:grid},border:{display:false}}}};
    c.current=new Chart(r.current,{type,data,options:{responsive:true,maintainAspectRatio:false,cutout:type==='doughnut'?'68%':undefined,...axes,
      elements:{arc:{borderWidth:type==='doughnut'?3:0,borderColor:dark?'#141F3A':'#fff'}},
      plugins:{legend:{display:type==='doughnut'||data.datasets.length>1,position:'bottom',labels:{color:tx,usePointStyle:true,boxWidth:8,padding:14,font:{family:"'IBM Plex Sans Arabic',system-ui"}}},
        tooltip:{backgroundColor:'#0E1B3D',padding:10,cornerRadius:10,titleFont:{family:"'IBM Plex Sans Arabic'"},bodyFont:{family:"'IBM Plex Sans Arabic'"}}},...options}});
    }).catch(e=>console.warn(e));
    return()=>{live=false;c.current&&c.current.destroy();c.current=null}},[JSON.stringify(data),type,dark]);
  return <div className="chartbox"><canvas ref={r}/></div>}


function TxForm({tx,onSave,onCancel}){const {t,st,cn}=useContext(Ctx);
  const [f,setF]=useState({type:'expense',name:'',amount:'',qty:'',cat:'Other',date:today(),note:'',pay:'Cash',...((st.wallets||[]).length?{wallet:st.defWallet||st.wallets[0].id}:{}),...tx});
  const [rc,setRc]=useState(null);const [dirty,setDirty]=useState(false);
  useEffect(()=>{if(f.id&&(f.hasReceipt||f.receipt))getRcp(f).then(v=>setRc(v||null)).catch(()=>{})},[]);
  const s=k=>e=>setF({...f,[k]:e.target.value});const bad=!(+f.amount>0)||!f.name.trim();
  return <div className="grid">
    <div className="row"><select value={f.type} onChange={s('type')}><option value="expense">{t('expense')}</option><option value="income">{t('income')}</option></select><input type="date" value={f.date} onChange={s('date')}/></div>
    <input placeholder={t('item')} value={f.name} onChange={s('name')}/>
    <div className="row"><input type="number" min="0" step="0.01" placeholder={t('amount')} value={f.amount} onChange={s('amount')}/><input placeholder={t('qty')} value={f.qty} onChange={s('qty')}/></div>
    <div className="row"><select value={f.cat} onChange={s('cat')}>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select><select value={f.pay} onChange={s('pay')}>{PAY.map(p=><option key={p} value={p}>{t('p_'+p)}</option>)}</select></div>
    {(st.wallets||[]).length>0&&!(f.pay===TCARD&&f.type==='expense')&&<label><small className="mut">{t('wallet')}</small><select value={f.wallet||''} onChange={s('wallet')}>{st.wallets.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
    <input placeholder={t('note')} value={f.note} onChange={s('note')}/>
    <div className="row" style={{alignItems:'center'}}><label className="btn sec" style={{flex:'0 0 auto',textAlign:'center'}}><Ico3 n="paperclip" s={20}/> {t('attach')}<input type="file" accept="image/*,application/pdf" hidden onChange={async e=>{const fl=e.target.files[0];if(fl){try{setRc(await toReceipt(fl));setDirty(true)}catch(x){notify(t('imgErr'))}}}}/></label>{rc&&<><img src={rc} alt="" style={{height:48,borderRadius:8,flex:'0 0 auto'}}/><IconBtn label={t('del')} onClick={()=>{setRc(null);setDirty(true)}}><Ico3 n="wastebasket" s={22}/></IconBtn></>}</div>
    <div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={onCancel}>{t('cancel')}</button><button className="btn" disabled={bad} style={{opacity:bad?.5:1}} onClick={async()=>{if(dirty){await DB.set('rcp:'+f.id,rc||'');if(f.rcAt&&!rc)await DB.set('rcpDel',[...((await DB.get('rcpDel'))||[]),f.id])}onSave({...f,...(dirty?{rcAt:0}:{}),amount:+f.amount,name:f.name.trim(),hasReceipt:dirty?!!rc:!!(f.hasReceipt||f.receipt),receipt:dirty?'':(f.receipt||'')})}}>{t('save')}</button></div></div>}

function QuickAdd(){const {t,st,cn,saveTx,lang}=useContext(Ctx);const [rec,setRec]=useState(null);
  const [text,setText]=useState('');const [rows,setRows]=useState(null);const [type,setType]=useState('expense');const [busy,setBusy]=useState('');const [raw,setRaw]=useState('');
  const readAny=v=>looksLikeSms(v)?parseSms(v,st.cats):parse(v,st.cats);
  const read=()=>{setRaw('');setRows(readAny(text))};
  const paste=async()=>{try{const v=(await navigator.clipboard.readText()).trim();if(!v)return;setText(v);setRaw('');setRows(readAny(v))}catch(e){notify(t('pasteFail'))}};
  const ocr=async src=>{const T=await loadOCR();const r=await T.recognize(await prepOCR(src),'ara+eng',{logger:m=>{if(m.status==='recognizing text')setBusy(t('reading')+' '+Math.round(m.progress*100)+'%')}});return r.data.text};
  const readFile=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
    try{if(AI_INVOICE){setBusy(t('aiReading'));const img=await toReceipt(f).catch(()=>null);const r=await aiInvoice(f,img,st.cats);
        if(r){setRaw('');setType('expense');setRows([{key:uid(),name:r.name,amount:r.amount,qty:'',cat:r.cat,date:r.date||today(),pay:r.pay,note:r.note,rcp:img}]);return}}
      setBusy(t('reading'));let tx='',img=null;
      if(isPdf(f)){const L=await loadPDF();const pdf=await L.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;tx=await pdfText(pdf);img=await pdfToImage(pdf);if(tx.replace(/\s/g,'').length<20){if(!img)throw new Error('empty pdf');tx=await ocr(img)}}
      else{img=await shrink(f);tx=await ocr(f)}
      const inv=parseInvoice(tx,st.cats);setRaw(tx);setType('expense');
      setRows([{key:uid(),name:inv.name,amount:inv.amount,qty:'',cat:inv.cat,date:inv.date||today(),pay:inv.pay,note:inv.note,rcp:img}]);
    }catch(x){notify(t('invoiceFail')+': '+(x.message||x))}finally{setBusy('')}};
  const listen=()=>{if(rec){rec.stop();return}const r=new SR();r.lang=VOICE[lang]||'en-US';r.interimResults=false;r.maxAlternatives=1;
    r.onresult=ev=>{const s=cleanVoice(ev.results[0][0].transcript);setText(old=>{const nt=(old.trim()?old.trim()+', ':'')+s;setRaw('');setType('expense');setRows(parse(nt,st.cats));return nt})};
    r.onerror=ev=>{if(/not-allowed/.test(ev.error))notify(t('micDenied'));else if(ev.error!=='no-speech'&&ev.error!=='aborted')notify(t('voiceErr'))};
    r.onend=()=>setRec(null);setRec(r);try{r.start()}catch(e){setRec(null)}};
  useEffect(()=>{if(!SHARED||sharedTaken||!('caches' in window))return;sharedTaken=true;(async()=>{const c=await caches.open('sw-share');
    const f=await c.match('/shared-file');if(f){const b=await f.blob();await c.delete('/shared-file');readFile({target:{files:[new File([b],decodeURIComponent(f.headers.get('x-name')||'shared'),{type:b.type})],value:''}})}
    const s=await c.match('/shared-text');if(s){const v=(await s.text()).trim();await c.delete('/shared-text');if(v){setText(v);if(looksLikeSms(v))setRows(parseSms(v,st.cats))}}})().catch(()=>{})},[]);
  const upd=(k,key,v)=>setRows(rows.map(r=>r.key===key?{...r,[k]:v}:r));
  const ok=rows&&rows.filter(r=>+r.amount>0);const anyMissing=rows&&rows.some(r=>!(+r.amount>0));
  const commit=async()=>{const recs=ok.map(r=>({id:uid(),r}));for(const x of recs)if(x.r.rcp)await DB.set('rcp:'+x.id,x.r.rcp);
    saveTx(recs.map(({id,r})=>({id,type:r.type||type,...(st.defWallet&&(st.wallets||[]).length?{wallet:st.defWallet}:{}),name:r.name,amount:+r.amount,qty:r.qty,cat:r.cat,date:r.date,note:r.note||'',pay:r.pay||'Cash',hasReceipt:!!r.rcp})));setRows(null);setText('');setRaw('')};
  return <div className="card qa" style={{marginBottom:14}}><h3>{t('quick')}</h3>
    <textarea value={text} onChange={e=>setText(e.target.value)} placeholder={t('hint')+'\n'+t('smsHint')} dir="auto"/>
    <div className="row" style={{marginTop:8}}><select style={{maxWidth:150}} value={type} onChange={e=>{setType(e.target.value);if(rows)setRows(rows.map(r=>({...r,type:undefined})))}}><option value="expense">{t('expense')}</option><option value="income">{t('income')}</option></select>{SR&&<button className={'btn sec'+(rec?' rec':'')} style={{flex:'0 0 auto'}} aria-label={t('voice')} title={t('voice')} onClick={listen}><Ico3 n="studio-microphone" s={20}/>{rec?' '+t('listening'):''}</button>}{navigator.clipboard&&navigator.clipboard.readText&&<button className="btn sec" style={{flex:'0 0 auto'}} aria-label={t('pasteSms')} title={t('pasteSms')} onClick={paste}><Ico3 n="clipboard" s={20}/></button>}<button className="btn" onClick={read} disabled={!text.trim()}>{t('read')}</button><label className="btn sec" style={{flex:'0 0 auto',textAlign:'center'}}><Ico3 n="page-facing-up" s={20}/> {t('readInvoice')}<input type="file" accept="application/pdf,image/*" hidden onChange={readFile}/></label></div>{busy&&<div className="mut" style={{marginTop:8}}>{busy}</div>}
    {rows&&(rows.length===0?<p className="mut">{t('nothingRead')}</p>:<div style={{marginTop:12,overflowX:'auto'}}><table><tbody>{rows.map(r=><tr key={r.key}>
      <td><input value={r.name} onChange={e=>upd('name',r.key,e.target.value)} dir="auto"/>{r.note!==undefined&&<input style={{marginTop:6}} value={r.note||''} placeholder={t('note')} onChange={e=>upd('note',r.key,e.target.value)} dir="auto"/>}{r.rcp&&<div className="mut" style={{fontSize:12,marginTop:4}}><Ico3 n="paperclip" s={16} style={{verticalAlign:'middle'}}/> {t('receipt')}</div>}{r.type==='income'&&<span className="pill ok" style={{marginTop:4}}>{t('income')}</span>}</td>
      <td style={{width:90}}><input type="number" placeholder={t('amount')} value={r.amount} style={!(+r.amount>0)?{borderColor:'var(--bad)'}:{}} onChange={e=>upd('amount',r.key,e.target.value)}/></td>
      <td style={{width:90}}><input value={r.qty} placeholder={t('qty')} onChange={e=>upd('qty',r.key,e.target.value)}/></td>
      <td><select value={r.cat} onChange={e=>upd('cat',r.key,e.target.value)}>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select></td>
      <td style={{width:110}}><select value={r.pay||'Cash'} onChange={e=>upd('pay',r.key,e.target.value)}>{PAY.map(p=><option key={p} value={p}>{t('p_'+p)}</option>)}</select></td>
      <td style={{width:130}}><input type="date" value={r.date} onChange={e=>upd('date',r.key,e.target.value)}/></td>
      <td><IconBtn label={t('del')} onClick={()=>setRows(rows.filter(x=>x.key!==r.key))}><Ico3 n="wastebasket" s={22}/></IconBtn></td></tr>)}</tbody></table>
      {anyMissing&&<div className="alert w" style={{marginTop:10}}>{t('missing')}</div>}
      {raw&&<details style={{margin:'10px 0'}}><summary className="mut">{t('seeText')}</summary><pre style={{whiteSpace:'pre-wrap',fontSize:12,maxHeight:200,overflow:'auto'}}>{raw}</pre></details>}
      <button className="btn" disabled={!ok.length} style={{opacity:ok.length?1:.5}} onClick={commit}>{t('saveAll')} ({ok.length})</button></div>)}
  </div>}

/* ---------- pages ---------- */
function BackupNudge(){const {t,live,backup}=useContext(Ctx);const m=today().slice(0,7);
  const [bk,setBk]=useState(()=>{try{return localStorage.getItem('sw_bk')}catch(e){return m}});
  if(live.length<20||bk===m||+today().slice(8)<3)return null;
  const hide=()=>{try{localStorage.setItem('sw_bk',m)}catch(e){}setBk(m)};
  return <div className="card weekly"><Ico3 n="package" s={40}/><div style={{flex:1,minWidth:150}}><b>{t('backupTitle')}</b><div className="mut" style={{fontSize:13}}>{t('backupBody')}</div></div>
    <button className="btn sec" onClick={()=>{backup();setBk(m)}}><Ico3 n="inbox-tray" s={20}/> {t('backupBtn')}</button><IconBtn label={t('hideIt')} onClick={hide}><Ico3 n="cross-mark" s={16}/></IconBtn></div>}

function YearReady(){const {t,live,openYear}=useContext(Ctx);const y=reviewYear();
  const [seen,setSeen]=useState(()=>{try{return +localStorage.getItem('sw_yearSeen')}catch(e){return 0}});
  const ok=useMemo(()=>!!y&&seen!==y&&!!yearData(live,y),[live,y,seen]);
  if(!ok)return null;
  const hide=()=>{try{localStorage.setItem('sw_yearSeen',y)}catch(e){}setSeen(y)};
  return <div className="card weekly"><Ico3 n="party-popper" s={44}/><div style={{flex:1,minWidth:150}}><b>{t('yearReady').replace('{y}',y)}</b><div className="mut" style={{fontSize:13}}>{t('yearReadyBody')}</div></div>
    <button className="btn" onClick={()=>openYear(y)}>{t('openReport')}</button><IconBtn label={t('hideIt')} onClick={hide}><Ico3 n="cross-mark" s={16}/></IconBtn></div>}

function WeeklyReady(){const {t,live,money,openReport}=useContext(Ctx);const r=reportRange('last');
  const [seen,setSeen]=useState(()=>{try{return localStorage.getItem('sw_repSeen')}catch(e){return null}});
  const tot=useMemo(()=>sum(live.filter(x=>x.type==='expense'&&x.date>=r.from&&x.date<=r.to)),[live,r.from]);
  if(!tot||seen===r.from)return null;
  const hide=()=>{try{localStorage.setItem('sw_repSeen',r.from)}catch(e){}setSeen(r.from)};
  return <div className="card weekly"><Ico3 n="page-facing-up" s={44}/><div style={{flex:1,minWidth:150}}><b>{t('repReady')}</b><div className="mut" style={{fontSize:13}}>{t('repReadyBody').replace('{a}',money(tot))}</div></div>
    <button className="btn" onClick={()=>{hide();openReport('last')}}>{t('openReport')}</button><IconBtn label={t('hideIt')} onClick={hide}><Ico3 n="cross-mark" s={16}/></IconBtn></div>}

function Dashboard(){const {t,live,st,money,month,cn,alerts,lang}=useContext(Ctx);
  const sd=cyc(st);const ex=live.filter(x=>x.type==='expense'),inM=(a,m)=>a.filter(x=>inP(x.date,m,sd));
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
  const notes=useMemo(()=>insights({records:live,month,startDay:sd,lang,money,catName:cn}),[live,month,sd,lang]);
  return <div><PageHead icon="chart-increasing" title={t('dashboard')} sub={pStart(month,sd)+' → '+pEnd(month,sd)}><SalaryButton/></PageHead><Alerts/><div className="notices"><SalaryCard/><YearReady/><StreakCard/><WeeklyReady/><BackupNudge/></div>{cardDue(st.tcard,live,5).map(b=><div key={b.close} className={'alert '+(b.due<today()?'b':'w')}>{t('tcBill')} · {money(b.left)} — {b.due<today()?t('overdue'):b.due===today()?t('dueToday'):t('dueIn')+' '+daysBetween(today(),b.due)+' '+t('days')}</div>)}{pend.filter(x=>x.date<=addDays(2)).map(x=><div key={x.plan.id+x.i} className={'alert '+(x.date<today()?'b':'w')}>{t('tabbyDue')}: {x.plan.name} ({x.i+1}/{x.plan.n}) · {money(x.amount)} — {x.date<today()?t('overdue'):x.date===today()?t('dueToday'):t('dueIn')+' '+Math.round((new Date(x.date)-new Date(today()))/864e5)+' '+t('days')}</div>)}
    <div className="hero"><div className="hero-top"><div><small>{t('spent')}</small><b className="big"><Count to={total} f={money}/></b></div><Ico3 n="money-bag" s={68}/></div>
      {st.budget>0&&<><Bar pct={pct}/><div className="hero-foot"><span>{Math.round(pct)}% {t('used')} · {money(st.budget)}</span><span>{t('remaining')} <b>{money(rem)}</b></span></div></>}
      {fc&&<div className={'hero-fc '+(fc.bad?'bad':'ok')}>{fc.txt}</div>}</div>
    <div className="dash-add"><QuickAdd/><QuickButtons/></div>
    <div className="grid kpis">{K(t('avgDay'),<Count to={total/Math.max(1,elapsed)} f={money}/>,'coin')}{K(t('topCat'),top?cn(top[0]):'—',top?(CATICON[top[0]]||'package'):'bar-chart')}{K(t('count'),<Count to={cur.length} f={Math.round}/>,'receipt')}{K(t('savings'),inc?<Count to={inc-total} f={money}/>:'—','gem-stone')}{isNow&&st.budget>0&&K(t('safeDay'),money(Math.max(0,rem)/Math.max(1,left)),'light-bulb')}{tab>0&&K(t('tabbyMonth'),money(tab),'credit-card')}{pend.length>0&&K(t('nextDue'),money(pend[0].amount)+' · '+pend[0].date.slice(5),'spiral-calendar')}{pend.length>0&&K(t('owed'),money(pend.reduce((a,x)=>a+x.amount,0)),'credit-card')}</div>
    {notes.length>0&&<div className="card notes"><h3>{t('notes')}</h3>{notes.map((n,i)=><div key={i} className={'note-row '+n.tone}><Ico3 n={n.icon} s={26}/><span>{n.text}</span></div>)}</div>}
    <div className="grid two charts"><div className="card"><h3>{t('last6')}</h3><ChartBox type="bar" data={{labels:months,datasets:[{data:months.map(m=>sum(inM(ex,m))),backgroundColor:months.map(m=>m===month?'#E0982B':'#E0982B66'),borderRadius:8,maxBarThickness:38}]}}/></div>
    <div className="card"><h3>{t('byCat')}</h3>{top?<ChartBox type="doughnut" data={{labels:Object.keys(byCat).map(cn),datasets:[{data:Object.values(byCat),backgroundColor:Object.keys(byCat).map(catCol)}]}}/>:<Empty txt={t('empty')} icon="bar-chart"/>}</div>
    <div className="card daily"><h3>{t('daily')}</h3><ChartBox type="line" data={{labels:Array.from({length:D},(_,i)=>i+1),datasets:[{label:t('cur'),data:days(cur,month),borderColor:'#E0982B',backgroundColor:'#E0982B26',fill:true,tension:.35,pointRadius:0,pointHoverRadius:4,borderWidth:2.5},{label:t('prev'),data:days(prev,shiftMonth(month,-1)).slice(0,D),borderColor:'#9AA7C7',borderDash:[5,4],tension:.35,pointRadius:0,borderWidth:2}]}}/></div></div></div>}

/* "My salary arrived": the new month starts on the real pay day, not only on the usual one */
function SalaryModal({onClose}){const {t,st,setSt,notify}=useContext(Ctx);const [d,setD]=useState(today());
  const day=st.startDay||1,ok=/^\d{4}-\d\d-\d\d$/.test(d)&&d<=today()&&d>=addDays(-45),l=ok&&payLabel(d,day),c=ok&&cyc(setPayday(st,d));
  const set=(st.paydays||[]).find(x=>payLabel(x,day)===payLabel(today(),day));
  return <Modal onClose={onClose}><h3 style={{display:'flex',alignItems:'center',gap:10}}><Ico3 n="dollar-banknote" s={34}/>{t('salaryTitle')}</h3><p className="mut" style={{marginTop:0}}>{t('salaryBody')}</p>
    <div className="grid"><label className="mut" htmlFor="payd" style={{fontSize:13}}>{t('salaryDate')}</label><input id="payd" type="date" value={d} min={addDays(-45)} max={today()} onChange={e=>setD(e.target.value)}/>
      {ok&&<div className="alert ok" style={{margin:0}}>{t('salaryNew')}: <b dir="ltr">{pStart(l,c)} → {pEnd(l,c)}</b></div>}
      <button className="btn" disabled={!ok} onClick={()=>{setSt(setPayday(st,d));notify(t('salaryDone'));onClose()}}>{t('salaryGo')}</button>
      {set&&<button className="btn sec" onClick={()=>{setSt(setPayday(st,set,true));onClose()}}><Ico3 n="undo" s={20}/> {t('salaryUndo')}</button>}
      <button className="btn sec" onClick={onClose}>{t('cancel')}</button></div></Modal>}
function SalaryButton(){const {t}=useContext(Ctx);const [o,setO]=useState(false);
  return <><button className="btn sec paybtn" aria-label={t('salaryTitle')} title={t('salaryTitle')} onClick={()=>setO(true)}><Ico3 n="dollar-banknote" s={20}/><span>{t('salaryTitle')}</span></button>{o&&<SalaryModal onClose={()=>setO(false)}/>}</>}
// Asked in the days around the usual salary day, until the user answers or hides it. Not for people who use plain calendar months.
function SalaryCard(){const {t,st,setSt,live,notify}=useContext(Ctx);const [o,setO]=useState(false);const day=st.startDay||1,l=payLabel(today(),day);
  const [hid,setHid]=useState(()=>{try{return localStorage.getItem('sw_payHide')}catch(e){return ''}});
  const off=daysBetween(pStart(l,day),today()),done=(st.paydays||[]).some(x=>payLabel(x,day)===l);
  if(!live.length||done||hid===l||off<-6||off>4||(day===1&&!(st.paydays||[]).length))return null;
  const hide=()=>{try{localStorage.setItem('sw_payHide',l)}catch(e){}setHid(l)};
  return <div className="card weekly"><Ico3 n="dollar-banknote" s={44}/><div style={{flex:1,minWidth:150}}><b>{t('salaryQ')}</b><div className="mut" style={{fontSize:13}}>{t('salaryBody')}</div></div>
    <button className="btn" onClick={()=>{setSt(setPayday(st,today()));notify(t('salaryDone'))}}>{t('salaryToday')}</button><button className="btn sec" onClick={()=>setO(true)}>{t('salaryOther')}</button><IconBtn label={t('hideIt')} onClick={hide}><Ico3 n="cross-mark" s={16}/></IconBtn>{o&&<SalaryModal onClose={()=>setO(false)}/>}</div>}

function Alerts(){const {t,alerts}=useContext(Ctx);return <div>{alerts.map((a,i)=><div key={i} className={'alert '+(a.p>=100?'b':'w')}>{a.n} — {t(a.p>=100?'w100':a.p>=90?'w90':'w75')}</div>)}</div>}

function Transactions(){const {t,live,money,cn,saveTx,delTx,delMany,st}=useContext(Ctx);const [sel,setSel]=useState({});const [rcv,setRcv]=useState(null);
  const [f,setF]=useState({q:'',cat:'',pay:'',from:'',to:'',min:'',max:''});const [ed,setEd]=useState(null);const [dl,setDl]=useState(null);const s=k=>e=>setF({...f,[k]:e.target.value});
  const list=live.filter(x=>{const q=f.q.toLowerCase();return(!q||(x.name+' '+x.note+' '+x.cat+' '+cn(x.cat)).toLowerCase().includes(q))&&(!f.cat||x.cat===f.cat)&&(!f.pay||x.pay===f.pay)&&(!f.from||x.date>=f.from)&&(!f.to||x.date<=f.to)&&(!f.min||x.amount>=+f.min)&&(!f.max||x.amount<=+f.max)}).sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt-a.updatedAt);
  const e=live.filter(x=>x.type==='expense'),T=sum(e.filter(x=>x.date===today())),W=sum(e.filter(x=>x.date>=addDays(-6))),M=sum(e.filter(x=>inP(x.date,curPeriod(cyc(st)),cyc(st))));
  const ids=list.filter(x=>sel[x.id]).map(x=>x.id);
  const bulk=patch=>{saveTx(ids.map(id=>({...live.find(x=>x.id===id),...patch})));setSel({})};
  const showRc=async x=>{try{const v=await getRcp(x);if(v)setRcv(v);else notify(t('invoiceFail'))}catch(e){notify(t('invoiceFail')+': '+(e.message||e))}};
  const [lim,setLim]=useState(60);const shown=list.slice(0,lim);
  return <div><PageHead icon="receipt" title={t('transactions')}/>
    <div className="grid kpis k3">{[[t('today'),T],[t('week'),W],[t('month'),M]].map(([l,v])=><div key={l} className="card kpi"><div><small>{l}</small><b>{money(v)}</b></div></div>)}</div>
    <div className="card" style={{marginBottom:14}}><div className="row"><input placeholder={t('search')} value={f.q} onChange={s('q')} dir="auto" style={{flex:2}}/><select value={f.cat} onChange={s('cat')}><option value="">{t('all')}</option>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select><select value={f.pay} onChange={s('pay')}><option value="">{t('payment')}</option>{PAY.map(p=><option key={p} value={p}>{t('p_'+p)}</option>)}</select></div>
    <div className="row" style={{marginTop:8}}><input type="date" title={t('from')} value={f.from} onChange={s('from')}/><input type="date" title={t('to')} value={f.to} onChange={s('to')}/><input type="number" placeholder={t('min')} value={f.min} onChange={s('min')}/><input type="number" placeholder={t('max')} value={f.max} onChange={s('max')}/></div></div>
    {ids.length>0&&<div className="card" style={{marginBottom:14,position:'sticky',top:60,zIndex:3}}><div className="row"><b style={{flex:'0 0 auto'}}>{ids.length} {t('selected')}</b>
      <select defaultValue="" onChange={e=>{if(e.target.value){bulk({cat:e.target.value});e.target.value=''}}}><option value="">{t('bulkCat')}</option>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select>
      <select defaultValue="" onChange={e=>{if(e.target.value){bulk({pay:e.target.value});e.target.value=''}}}><option value="">{t('bulkPay')}</option>{PAY.map(p=><option key={p} value={p}>{t('p_'+p)}</option>)}</select>
      <button className="btn red" onClick={()=>{delMany(ids.map(id=>live.find(x=>x.id===id)));setSel({})}}>{t('del')}</button><button className="btn sec" onClick={()=>setSel({})}>{t('cancel')}</button></div></div>}
    <div className="card" style={{overflowX:'auto'}}>{list.length?<><table className="txt txlist"><thead><tr><th style={{width:30}}><input type="checkbox" aria-label={t('all')} checked={list.length>0&&ids.length===list.length} onChange={e=>setSel(e.target.checked?Object.fromEntries(list.map(x=>[x.id,true])):{})}/></th><th>{t('date')}</th><th>{t('item')}</th><th className="hide-s">{t('category')}</th><th>{t('amount')}</th><th/></tr></thead><tbody>{shown.map(x=><tr key={x.id}>
      <td><input type="checkbox" checked={!!sel[x.id]} onChange={e=>setSel({...sel,[x.id]:e.target.checked})}/></td><td className="mut nowrap">{x.date.slice(5)}</td><td><div className="itm"><CatIcon c={x.cat}/><div style={{minWidth:0}}>{x.name}{x.pay==='Tabby'&&<span className="tag" style={{marginInlineStart:6}}>Tabby</span>}{x.qty&&<span className="mut"> · {x.qty}</span>}{x.note&&<div className="mut" style={{fontSize:12}}>{x.note}</div>}</div></div></td><td className="hide-s"><span className="tag" style={{background:catCol(x.cat)+'22',color:'var(--tx)'}}>{cn(x.cat)}</span></td>
      <td className="nowrap" style={{color:x.type==='income'?'var(--ok)':'inherit',fontWeight:600}}>{x.type==='income'?'+':''}{money(x.amount)}</td>
      <td className="nowrap"><div className="acts">{(x.hasReceipt||x.receipt)&&<IconBtn label={t('receipt')} onClick={()=>showRc(x)}><Ico3 n="paperclip" s={20}/></IconBtn>}<IconBtn label={t('edit')} onClick={()=>setEd(x)}><Ico3 n="pencil" s={20}/></IconBtn><IconBtn label={t('del')} onClick={()=>setDl(x)}><Ico3 n="wastebasket" s={22}/></IconBtn></div></td></tr>)}</tbody></table>{list.length>lim&&<div style={{textAlign:'center',marginTop:12}}><button className="btn sec" onClick={()=>setLim(lim+100)}>{t('showMore')} ({list.length-lim})</button></div>}</>:<Empty txt={t('empty')} icon="receipt"/>}</div>
    {rcv&&<Modal onClose={()=>setRcv(null)}><img alt="" src={rcv} style={{width:'100%',borderRadius:10}}/><div className="row" style={{justifyContent:'flex-end',marginTop:10}}><button className="btn sec" onClick={()=>setRcv(null)}>{t('cancel')}</button></div></Modal>}
    {dl&&<Modal onClose={()=>setDl(null)}><h3>{t('confirmDel')}</h3><p className="mut">{dl.name} · {money(dl.amount)}</p><div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={()=>setDl(null)}>{t('cancel')}</button><button className="btn red" onClick={()=>{delTx(dl);setDl(null)}}>{t('del')}</button></div></Modal>}
    {ed&&<Modal onClose={()=>setEd(null)}><TxForm tx={ed} onCancel={()=>setEd(null)} onSave={r=>{saveTx([r]);setEd(null)}}/></Modal>}</div>}

function Budget(){const {t,live,st,setSt,money,month,cn,go}=useContext(Ctx);
  const sd=cyc(st);const cur=live.filter(x=>x.type==='expense'&&inP(x.date,month,sd)),total=sum(cur);
  const by=c=>sum(cur.filter(x=>x.cat===c));
  const setCat=(n,b)=>setSt({...st,cats:st.cats.map(c=>c.n===n?{...c,b:+b||0}:c)});
  const left=month===curPeriod(sd)?daysBetween(today(),pEnd(month,sd))+1:0;
  return <div><PageHead icon="coin" title={t('budget')}/><Alerts/>
    <div className="card" style={{marginBottom:14}}><h3>{t('setBudget')}</h3><input type="number" min="0" value={st.budget0||''} onChange={e=>setSt({...st,budget0:+e.target.value||0})} placeholder={st.cur||'AED'}/>
      <label className="row" style={{marginTop:10,justifyContent:'flex-start',gap:8,cursor:'pointer'}}><input type="checkbox" style={{flex:0,width:18}} checked={!!st.rollover} onChange={e=>setSt({...st,rollover:e.target.checked,autoGoal:e.target.checked?'':st.autoGoal})}/><span style={{flex:1}}>{t('rollover')}</span></label>
      {st.budget>st.budget0&&<p className="mut" style={{margin:'4px 0 0'}}>{t('carried')}: <b style={{color:'var(--ok)'}}>+{money(st.budget-st.budget0)}</b></p>}
      {st.budget>0&&<><div style={{margin:'12px 0 6px'}} className="row"><span>{money(total)} / {money(st.budget)}</span><b style={{flex:0}}>{Math.round(total/st.budget*100)}% {t('used')}</b></div><Bar pct={total/st.budget*100}/>
      {left>0&&<p className="mut">{t('safeDay')}: <b style={{color:'var(--tx)'}}>{money(Math.max(0,st.budget-total)/left)}</b></p>}
      <button className="btn sec" style={{marginTop:10}} onClick={()=>go('savePlan')}><Ico3 n="gem-stone" s={20}/> {t('savePlan')}</button></>}</div>
    <div className="card"><h3>{t('catBudgets')}</h3><div className="grid">{st.cats.map(c=><div key={c.n}><div className="row"><span className="itm" style={{flex:2}}><CatIcon c={c.n}/>{cn(c.n)}</span><input type="number" min="0" style={{maxWidth:130}} value={c.b||''} placeholder={st.cur||'AED'} onChange={e=>setCat(c.n,e.target.value)}/></div>
      {c.b>0&&<><div className="mut" style={{fontSize:12,margin:'4px 0'}}>{money(by(c.n))} / {money(c.b)} · {Math.round(by(c.n)/c.b*100)}%</div><Bar pct={by(c.n)/c.b*100}/></>}</div>)}</div></div></div>}

function Reports(){const {t,live,st,money,month,setMonth,cn,lang,openReport}=useContext(Ctx);
  const sd=cyc(st);const inM=(m,ty)=>live.filter(x=>x.type===ty&&inP(x.date,m,sd));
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
  return <div><PageHead icon="bar-chart" title={t('reports')}/><div className="row noprint" style={{marginBottom:14}}><input type="month" value={month} onChange={e=>e.target.value&&setMonth(e.target.value)} style={{maxWidth:200}}/><button className="btn" onClick={()=>openReport('month')}><Ico3 n="page-facing-up" s={20}/> {t('pdfReport')}</button><button className="btn sec" onClick={csv}>{t('csv')}</button><button className="btn sec" onClick={exportXlsx}>{t('exportExcel')}</button><button className="btn" onClick={printReport}>{t('pdf')}</button></div>
    <div className="grid kpis">{[[t('spent'),money(total)],[t('income'),money(inc)],[t('savings'),inc?money(inc-total):'—'],[t('avgDay'),money(total/Math.max(1,elapsed))],[t('highDay'),hd?hd[0].slice(5)+' · '+money(hd[1]):'—'],[t('count'),ex.length]].map(([l,v])=><div className="card kpi" key={l}><div style={{minWidth:0}}><small>{l}</small><b style={{fontSize:18}}>{v}</b></div></div>)}</div>
    <div className="grid two"><div className="card"><h3>{t('byCat')}</h3>{Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([c,v])=><div key={c} style={{marginBottom:12}}><div className="row"><span className="itm"><CatIcon c={c} s={24}/>{cn(c)}</span><b style={{flex:0,whiteSpace:'nowrap'}}>{money(v)}</b></div><Bar pct={v/total*100}/></div>)}{!total&&<Empty txt={t('empty')} icon="bar-chart"/>}</div>
    <div className="card"><h3>{t('topItems')}</h3>{topItems.map(([n,c])=><div className="row" key={n}><span style={{flex:3}}>{n}</span><span className="mut" style={{flex:0}}>×{c}</span></div>)}{!topItems.length&&<Empty txt={t('empty')} icon="shopping-cart"/>}
      <h3 style={{marginTop:18}}>{t('vsBudget')}</h3><div>{money(total)} / {st.budget?money(st.budget):'—'}</div>{st.budget>0&&<Bar pct={total/st.budget*100}/>}</div></div>
    <div className="card"><h3>{t('history')}</h3><ChartBox type="bar" data={{labels:hist.map(h=>h[0]),datasets:[{data:hist.map(h=>h[1]),backgroundColor:hist.map(h=>h[0]===month?'#E0982B':'#4F6BED99'),borderRadius:8,maxBarThickness:38}]}}/></div></div>}

function Settings(){const {t,st,setSt,tx,importTx,cn,lang,doSync,signOut,delAccount,user,openAuth,openIOS,backup,dropPhotos,shareApp,startTour,go}=useContext(Ctx);const [nc,setNc]=useState('');const [look,setLook]=useState(null);const [rcOff,setRcOff]=useState(false);
  const [stats,setStats]=useState(null);useEffect(()=>{if(!user)return;let live=true;sb.rpc('admin_stats').then(({data})=>{if(live&&data)setStats(data)}).catch(()=>{});return()=>{live=false}},[user]);
  const toggleNotify=async e=>{const on=e.target.checked;
    if(on){if(!('Notification' in window)||!navigator.serviceWorker){notify(t(user?'pushHint':'notifyHint'));return}
      const p=await Notification.requestPermission();if(p!=='granted'){notify(t('notifyDenied'));return}
      try{const reg=await navigator.serviceWorker.ready;if(reg.periodicSync){const ps=await navigator.permissions.query({name:'periodic-background-sync'}).catch(()=>null);if(!ps||ps.state==='granted')await reg.periodicSync.register('sw-reminders',{minInterval:12*36e5})}}catch(x){}
      if(user)await pushOn(DB).catch(x=>console.warn(x));
      notify(t('notifyOn'))}
    else{try{const reg=await navigator.serviceWorker.ready;if(reg.periodicSync)await reg.periodicSync.unregister('sw-reminders')}catch(x){}await pushOff(DB).catch(()=>{})}
    setSt({...st,notify:on})};
  const exp=backup;
  const imp=e=>{const r=new FileReader();r.onload=()=>{try{const d=JSON.parse(r.result);importTx(d.tx||[],d.st,d.rcp);notify(t('imported'))}catch(x){notify(t('badFile'))}};e.target.files[0]&&r.readAsText(e.target.files[0]);e.target.value=''};
  return <div><PageHead icon="gear" title={t('settings')}/>
    {rcOff&&<Confirm title={t('rcpOffT')} msg={t('rcpOffM')} okTxt={t('rcpDel')} danger cancelTxt={t('rcpKeep')} onCancel={()=>{setSt({...st,cloudRcp:false});setRcOff(false)}} onOk={async()=>{try{await dropPhotos();setRcOff(false)}catch(e){notify(t('error')+': '+(e.message||e))}}}/>}
    <div className="card account" style={{marginBottom:14}}><h3>{t('account')}</h3>{user?<>
      <div className="itm"><Ico3 n="id-card" s={30}/><div style={{minWidth:0}}><div className="mut" style={{fontSize:12}}>{t('signedInAs')}</div><b style={{overflowWrap:'anywhere'}}>{user.email}</b></div></div>
      <div className="row" style={{marginTop:12}}><button className="btn sec" onClick={signOut}><Ico3 n="door" s={20}/> {t('signOut')}</button><button className="btn sec danger" onClick={delAccount}><Ico3 n="wastebasket" s={20}/> {t('delAccount')}</button></div></>
      :<><p className="mut" style={{marginTop:0}}>{t('localNote')}</p><div className="row"><button className="btn" onClick={()=>openAuth('up')}>{t('signUp')}</button><button className="btn sec" onClick={()=>openAuth('in')}>{t('signIn')}</button></div></>}
      <InstallCard onIOS={openIOS}/>
      <button className="btn sec" style={{marginTop:12,width:'100%'}} onClick={shareApp}><Ico3 n="megaphone" s={20}/> {t('shareApp')}</button>
      <button className="btn sec" style={{marginTop:8,width:'100%'}} onClick={startTour}><Ico3 n="light-bulb" s={18}/> {t('tourAgain')}</button>
      <p className="mut legal"><a href="privacy.html" target="_blank">{t('privacy')}</a> · <a href="terms.html" target="_blank">{t('terms')}</a></p></div>
    {stats&&<div className="card admin" style={{marginBottom:14}}><h3 style={{display:'flex',alignItems:'center',gap:8}}><Ico3 n="bar-chart" s={26}/> {t('admin')}</h3>
      <div className="astats">{[['users',stats.users],['new7',stats.new7],['new30',stats.new30],['active7',stats.active7],['active30',stats.active30],['tx',stats.tx]].map(([k,v])=><div key={k}><b>{(v||0).toLocaleString('en')}</b><small>{t('a_'+k)}</small></div>)}</div>
      <p className="mut" style={{fontSize:12}}>{t('adminHint')}</p><button className="btn" onClick={()=>go('admin')}><Ico3 n="crown" s={20}/> {t('adminOpen')}</button></div>}
    <LockSettings/>
    <div className="grid two">
    <div className="card grid"><h3>{t('language')}</h3><LangSelect value={st.lang} onChange={l=>setSt({...st,lang:l})}/>
      <div><small className="mut">{t('currency')}</small><select value={st.cur||'AED'} onChange={e=>setSt({...st,cur:e.target.value})}>{CURS.map(c=><option key={c} value={c}>{c} · {curName(c,lang)}</option>)}</select><small className="mut">{t('curNote')}</small></div>
      <label className="row"><input type="checkbox" style={{flex:0,width:18}} checked={!!st.dark} onChange={e=>setSt({...st,dark:e.target.checked})}/><span style={{flex:5}}>{t('dark')}</span></label>
      <div><small className="mut">{t('startDay')}</small><input type="number" min="1" max="28" value={st.startDay||1} onChange={e=>setSt({...st,startDay:Math.max(1,Math.min(28,+e.target.value||1))})}/><small className="mut" style={{display:'block',margin:'6px 0'}}>{t('salaryHint')}</small><SalaryButton/></div>
      <label className="row"><input type="checkbox" style={{flex:0,width:18}} checked={!!st.notify} onChange={toggleNotify}/><span style={{flex:5}}>{t('notify')}<br/><small className="mut">{t(user&&canPush()?'pushHint':'notifyHint')}</small></span></label>
      {user&&<label className="row"><input id="cloudrcp" type="checkbox" style={{flex:0,width:18}} checked={!!st.cloudRcp} onChange={e=>e.target.checked?setSt({...st,cloudRcp:true}):setRcOff(true)}/><span style={{flex:5}}>{t('cloudRcp')}<br/><small className="mut">{t('cloudRcpHint')}</small></span></label>}
      {user&&<label className="row"><input type="checkbox" style={{flex:0,width:18}} checked={!!st.emailReport} onChange={e=>setSt({...st,emailReport:e.target.checked})}/><span style={{flex:5}}>{t('emailReport')}<br/><small className="mut">{t('emailReportHint')}</small></span></label>}
      <button className="btn" onClick={doSync}>{t('syncNow')}</button><button className="btn sec" onClick={exp}>{t('exportAll')}</button><label className="btn sec" style={{textAlign:'center'}}>{t('importAll')}<input type="file" accept=".json" hidden onChange={imp}/></label></div>
    <div className="card"><h3>{t('category')}</h3><p className="mut" style={{fontSize:12,marginTop:0}}>{t('catLookHint')}</p>{st.cats.map(c=><div key={c.n} className="row" style={{marginBottom:6}}><button className="itm catbtn" style={{flex:3}} onClick={()=>setLook(c)} aria-label={t('catLook')+': '+cn(c.n)}><CatIcon c={c.n} s={24}/><span>{cn(c.n)}</span><i className="cdot" style={{background:catCol(c.n)}}/></button>{!DEFCATS.includes(c.n)&&<IconBtn label={t('del')} onClick={()=>setSt({...st,cats:st.cats.filter(x=>x.n!==c.n)})}><Ico3 n="wastebasket" s={22}/></IconBtn>}</div>)}
      <div className="row"><input value={nc} onChange={e=>setNc(e.target.value)} placeholder={t('addCat')} dir="auto"/><button className="btn" disabled={!nc.trim()||st.cats.some(c=>c.n===nc.trim())} onClick={()=>{setSt({...st,cats:[...st.cats,{n:nc.trim(),b:0}]});setNc('')}} aria-label={t('addCat')}><Ico3 n="plus" s={18}/></button></div>{look&&<CatLook value={{ic:CATICON[look.n]||'package',col:catCol(look.n)}} onClose={()=>setLook(null)} onPick={v=>{setSt({...st,cats:st.cats.map(x=>x.n===look.n?{...x,...v}:x)});setLook(null)}}/>}</div></div></div>}

function FxPage(){const {t,st,lang}=useContext(Ctx);const base=st.cur||'AED';
  const [r,setR]=useState(null);const [busy,setBusy]=useState(true);
  const [amt,setAmt]=useState('100');const [from,setFrom]=useState(base);const [to,setTo]=useState(base==='EGP'?'AED':'EGP');const [fee,setFee]=useState('');
  useEffect(()=>{let live=true;getRates().then(v=>{if(live){setR(v);setBusy(false)}});return()=>{live=false}},[]);
  const refresh=async()=>{setBusy(true);setR(await getRates(true));setBusy(false)};
  const a=Math.max(0,+amt||0),rates=r&&r.rates,out=convert(rates,a,from,to),rate=convert(rates,1,from,to),feeP=Math.min(50,Math.max(0,+fee||0));
  const f=(n,c)=>moneyFmt(lang,c).format(n);
  const all=[...CURS,...Object.keys(rates||{}).filter(c=>!CURS.includes(c)).sort()];
  const opt=all.map(c=>{const n=curName(c,lang);return <option key={c} value={c}>{n===c?c:c+' · '+n}</option>});
  const when=r&&new Date(r.updated).toLocaleString(locale(lang),{dateStyle:'medium',timeStyle:'short'});
  return <div><PageHead icon="currency-exchange" title={t('fx')} sub={t('fxSub')}/>
    {!r&&!busy&&<div className="card"><Empty txt={t('noRates')} icon="currency-exchange"/><div style={{textAlign:'center'}}><button className="btn" onClick={refresh}><Ico3 n="refresh" s={20}/> {t('retry')}</button></div></div>}
    {(r||busy)&&<><div className="card fx" style={{marginBottom:14}}>
      <label className="mut" htmlFor="fxa" style={{fontSize:13}}>{t('amount')}</label>
      <input id="fxa" type="number" min="0" inputMode="decimal" value={amt} onChange={e=>setAmt(e.target.value)}/>
      <div className="fxpair"><select aria-label={t('from')} value={from} onChange={e=>setFrom(e.target.value)}>{opt}</select>
        <button className="btn sec icon" aria-label={t('swap')} title={t('swap')} onClick={()=>{setFrom(to);setTo(from)}}><Ico3 n="arrows-left-right" s={24}/></button>
        <select aria-label={t('to')} value={to} onChange={e=>setTo(e.target.value)}>{opt}</select></div>
      <div className="fxres"><small>{t('youGet')}</small><b>{out!=null?f(out,to):'…'}</b>{rate!=null&&<span dir="ltr">1 {from} = {rate.toLocaleString('en',{maximumFractionDigits:rate<1?6:4})} {to}</span>}</div>
      <div className="row" style={{marginTop:12}}><div><small className="mut">{t('fee')}</small><input type="number" min="0" max="50" step="0.1" inputMode="decimal" placeholder="0" value={fee} onChange={e=>setFee(e.target.value)}/></div>
        {feeP>0&&out!=null&&<div><small className="mut">{t('afterFee')}</small><div style={{fontWeight:700,fontSize:18}}>{f(out*(1-feeP/100),to)}</div></div>}</div>
      <p className="mut" style={{fontSize:12.5,marginBottom:0}}>{t('midNote')}</p></div>
    <div className="card"><h3>{t('fxQuick').replace('{a}',f(a||0,from))}</h3>
      <div className="fxlist">{POPULAR.filter(c=>c!==from).map(c=>{const v=convert(rates,a,from,c);return <button key={c} className={'fxrow'+(c===to?' on':'')} onClick={()=>{setTo(c);scrollTo({top:0,behavior:'smooth'})}}>
        <span className="fxcode">{c}</span><span className="fxname mut">{curName(c,lang)}</span><b>{v!=null?f(v,c):'…'}</b></button>})}</div>
      <div className="row mut" style={{fontSize:12.5,marginTop:12,justifyContent:'space-between'}}>
        <span style={{flex:'1 1 auto'}}>{r?(r.stale?t('ratesOld'):t('ratesUpd'))+' '+when:t('loading')}</span>
        <button className="btn sec sm" disabled={busy} onClick={refresh}><Ico3 n="refresh" s={20}/> {t('refresh')}</button></div>
      <p className="mut" style={{fontSize:12,marginBottom:0}}><a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a></p></div></>}
  </div>}

function TabbyPage(){const {t,st}=useContext(Ctx);const [tab,setTab]=useState(st.tcard&&!pending(st.plans||[]).length?'card':'inst');
  return <div><PageHead icon="credit-card" title={t('tabby')}/><div className="segs" role="tablist">{[['inst','tabInst'],['card','tabCard']].map(([k,l])=><button key={k} role="tab" aria-selected={tab===k} onClick={()=>setTab(k)}>{t(l)}</button>)}</div>
    {tab==='inst'?<TabbyPlans/>:<React.Suspense fallback={<p className="mut">…</p>}><TabbyCard/></React.Suspense>}</div>}
function TabbyPlans(){const {t,st,setSt,saveTx,tx,money,cn}=useContext(Ctx);
  const empty={name:'',total:'',n:4,first:today(),every:'month',cat:'Tabby Installments',p1:true};
  const [f,setF]=useState(empty);const [dp,setDp]=useState(null);const s=k=>e=>setF({...f,[k]:e.target.value});
  const plans=st.plans||[];const pend=pending(plans);const owed=pend.reduce((a,x)=>a+x.amount,0);
  const bad=!f.name.trim()||!(+f.total>0);
  const can1=f.first<=today(),draft={id:'',name:f.name.trim(),total:+f.total||0,n:Math.max(1,Math.min(24,+f.n||1)),first:f.first,every:f.every,cat:f.cat,paid:{}},one=schedule(draft)[0];
  const add=()=>{const p={...draft,id:uid()};if(f.p1&&can1){const id=uid();p.paid={0:id};saveTx([{id,type:'expense',name:p.name+' (1/'+p.n+')',amount:one.amount,qty:'',cat:p.cat,date:p.first,note:'Tabby',pay:'Tabby'}])}
    setSt({...st,plans:[...plans,p]});setF(empty)};
  const pay=(p,x)=>{const id=uid();saveTx([{id,type:'expense',name:p.name+' ('+(x.i+1)+'/'+p.n+')',amount:x.amount,qty:'',cat:p.cat,date:today(),note:'Tabby',pay:'Tabby'}]);setSt({...st,plans:plans.map(q=>q.id===p.id?{...q,paid:{...q.paid,[x.i]:id}}:q)})};
  const unpay=(p,x)=>{const rec=tx.find(r=>r.id===p.paid[x.i]);if(rec)saveTx([{...rec,deleted:true}]);const paid={...p.paid};delete paid[x.i];setSt({...st,plans:plans.map(q=>q.id===p.id?{...q,paid}:q)})};
  return <div>
    <div className="grid kpis"><div className="card kpi dark-k"><div><small>{t('owed')}</small><b>{money(owed)}</b></div></div><div className="card kpi"><div style={{minWidth:0}}><small>{t('nextDue')}</small><b style={{fontSize:18}}>{pend[0]?money(pend[0].amount)+' · '+pend[0].date:'—'}</b></div></div></div>
    <div className="card" style={{marginBottom:14}}><h3>{t('addPlan')}</h3><div className="grid">
      <input placeholder={t('plan')} value={f.name} onChange={s('name')} dir="auto"/>
      <div className="row"><input type="number" min="0" placeholder={t('total')} value={f.total} onChange={s('total')}/><input type="number" min="1" max="24" placeholder={t('nInst')} value={f.n} onChange={s('n')}/></div>
      <div className="row"><input type="date" title={t(f.p1&&can1?'buyDate':'firstDue')} aria-label={t(f.p1&&can1?'buyDate':'firstDue')} value={f.first} onChange={s('first')}/><select value={f.every} onChange={s('every')}><option value="7">{t('weekly')}</option><option value="14">{t('twoWeeks')}</option><option value="month">{t('monthly')}</option></select><select value={f.cat} onChange={s('cat')}>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select></div>
      {can1&&<label className="row"><input type="checkbox" style={{flex:0,width:18}} checked={f.p1} onChange={e=>setF({...f,p1:e.target.checked})}/><span style={{flex:5}}>{t('paidFirst')}{+f.total>0&&<b> · {money(one.amount)}</b>}</span></label>}
      <button className="btn" disabled={bad} style={{opacity:bad?.5:1}} onClick={add}>{t('addPlan')}</button></div></div>
    {!plans.length&&<div className="card"><Empty txt={t('noPlans')} icon="credit-card"/></div>}
    {plans.map(p=>{const sc=schedule(p);const left=sc.filter(x=>!x.paid).reduce((a,x)=>a+x.amount,0);
      return <div className="card" key={p.id} style={{marginBottom:14}}><div className="row" style={{justifyContent:'space-between'}}><h3 style={{flex:3,margin:0}}>{p.name} · {money(p.total)}</h3><span className="mut" style={{flex:'0 0 auto'}}>{t('owed')}: {money(left)}</span><IconBtn label={t('del')} onClick={()=>setDp(p)}><Ico3 n="wastebasket" s={22}/></IconBtn></div>
      <div style={{overflowX:'auto'}}><table><tbody>{sc.map(x=><tr key={x.i}><td>{x.i+1}/{p.n}</td><td style={!x.paid&&x.date<today()?{color:'var(--bad)',fontWeight:600}:{}}>{x.date}{!x.paid&&x.date<today()&&' · '+t('overdue')}</td><td>{money(x.amount)}</td>
        <td style={{textAlign:'end'}}>{x.paid?<span className="paid"><Ico3 n="check-mark-button" s={20}/> {t('paidOk')} <IconBtn label={t('undo')} onClick={()=>unpay(p,x)}><Ico3 n="undo" s={20}/></IconBtn></span>:<button className="btn" onClick={()=>pay(p,x)}>{t('markPaid')}</button>}</td></tr>)}</tbody></table></div></div>})}
    {dp&&<Modal onClose={()=>setDp(null)}><h3>{t('delPlan')}</h3><p className="mut">{dp.name}</p><div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={()=>setDp(null)}>{t('cancel')}</button><button className="btn red" onClick={()=>{setSt({...st,plans:plans.filter(q=>q.id!==dp.id)});setDp(null)}}>{t('del')}</button></div></Modal>}</div>}

function RecurringPage(){const {t,st,setSt,money,cn,live}=useContext(Ctx);
  const empty={name:'',amount:'',cat:'Housing',day:1,pay:'Cash',type:'expense'};
  const [f,setF]=useState(empty);const s=k=>e=>setF({...f,[k]:e.target.value});const rules=st.rec||[];
  const bad=!f.name.trim()||!(+f.amount>0);
  const add=()=>{setSt({...st,rec:[...rules,{id:uid(),name:f.name.trim(),amount:+f.amount,cat:f.cat,pay:f.pay,type:f.type,day:Math.max(1,Math.min(31,+f.day||1)),start:today().slice(0,7),active:true}]});setF(empty)};
  const upd=(id,p)=>setSt({...st,rec:rules.map(r=>r.id===id?{...r,...p}:r)});
  const subs=useMemo(()=>findSubs(live,rules,st.subsHide||[]),[live,st.rec,st.subsHide]);
  const addSub=x=>setSt({...st,rec:[...rules,{id:uid(),name:x.name,amount:x.amount,cat:x.cat,pay:x.pay,type:'expense',day:x.day,start:shiftMonth(today().slice(0,7),1),active:true}]});
  const hideSub=x=>setSt({...st,subsHide:[...(st.subsHide||[]),x.name].slice(-50)});
  const mo=rules.filter(r=>r.active&&r.type!=='income').reduce((a,r)=>a+r.amount,0);
  return <div><PageHead icon="repeat-button" title={t('recur')}/>
    <div className="grid kpis"><div className="card kpi dark-k"><div><small>{t('subsMonthly')}</small><b>{money(mo)}</b></div></div><div className="card kpi"><div><small>{t('subsYearly')}</small><b>{money(mo*12)}</b></div></div></div>
    {subs.length>0&&<div className="card weekly subs"><div style={{display:'flex',alignItems:'center',gap:10,width:'100%'}}><Ico3 n="sparkles" s={36}/><div><b>{t('subsFound')}</b><div className="mut" style={{fontSize:13}}>{t('subsSub')}</div></div></div>
      {subs.map(x=><div key={x.name} className="subrow"><span className="itm" style={{flex:1,minWidth:0}}><CatIcon c={x.cat}/><span style={{minWidth:0}}><b dir="auto">{x.name}</b><small className="mut" style={{display:'block'}}>{t('nMonths').replace('{n}',x.months)} · {t('every')} {x.day}</small></span></span><b>{money(x.amount)}</b>
        <button className="btn sm" onClick={()=>addSub(x)}><Ico3 n="plus" s={14}/> {t('addRec')}</button><IconBtn label={t('hideIt')} onClick={()=>hideSub(x)}><Ico3 n="cross-mark" s={16}/></IconBtn></div>)}</div>}
    <div className="card" style={{marginBottom:14}}><h3>{t('addRule')}</h3><div className="grid">
      <input placeholder={t('item')} value={f.name} onChange={s('name')} dir="auto"/>
      <div className="row"><input type="number" min="0" placeholder={t('amount')} value={f.amount} onChange={s('amount')}/><input type="number" min="1" max="31" placeholder={t('dayOfMonth')} value={f.day} onChange={s('day')}/></div>
      <div className="row"><select value={f.type} onChange={s('type')}><option value="expense">{t('expense')}</option><option value="income">{t('income')}</option></select><select value={f.cat} onChange={s('cat')}>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select><select value={f.pay} onChange={s('pay')}>{PAY.map(p=><option key={p} value={p}>{t('p_'+p)}</option>)}</select></div>
      <button className="btn" disabled={bad} style={{opacity:bad?.5:1}} onClick={add}>{t('add')}</button><small className="mut">{t('ruleHint')}</small></div></div>
    {!rules.length?<div className="card"><Empty txt={t('noRules')} icon="repeat-button"/></div>:<div className="card" style={{overflowX:'auto'}}><table><tbody>{[...rules].sort((a,b)=>nextDue(a).localeCompare(nextDue(b))).map(r=><tr key={r.id} style={{opacity:r.active?1:.5}}>
      <td><div className="itm"><CatIcon c={r.cat}/><div>{r.name}<div className="mut" style={{fontSize:12}}>{cn(r.cat)} · {t('every')} {r.day} · {t('nextRenewal')} {nextDue(r)}</div></div></div></td><td style={{fontWeight:600,color:r.type==='income'?'var(--ok)':'inherit'}}>{money(r.amount)}</td>
      <td><label className="row" style={{flexWrap:'nowrap'}}><input type="checkbox" style={{flex:0,width:18}} checked={r.active} onChange={e=>upd(r.id,{active:e.target.checked})}/><span>{t('active')}</span></label></td>
      <td><IconBtn label={t('del')} onClick={()=>setSt({...st,rec:rules.filter(x=>x.id!==r.id)})}><Ico3 n="wastebasket" s={22}/></IconBtn></td></tr>)}</tbody></table></div>}</div>}

function GoalsPage(){const {t,st,setSt,money}=useContext(Ctx);
  const empty={name:'',target:''};const [f,setF]=useState(empty);const [amt,setAmt]=useState({});const goals=st.goals||[];const [dg,setDg]=useState(null);
  const bad=!f.name.trim()||!(+f.target>0);
  const add=()=>{setSt({...st,goals:[...goals,{id:uid(),name:f.name.trim(),target:+f.target,saved:0}]});setF(empty)};
  const move=(id,sign)=>{const v=+amt[id]||0;if(!v)return;setSt({...st,goals:goals.map(g=>g.id===id?{...g,saved:Math.max(0,Math.round((g.saved+sign*v)*100)/100)}:g)});setAmt({...amt,[id]:''})};
  return <div><PageHead icon="trophy" title={t('goals')}/><ChallengesSection/>
    <div className="card" style={{marginBottom:14}}><div className="row"><input placeholder={t('goalName')} value={f.name} onChange={e=>setF({...f,name:e.target.value})} dir="auto" style={{flex:2}}/><input type="number" min="0" placeholder={t('target')} value={f.target} onChange={e=>setF({...f,target:e.target.value})}/><button className="btn" disabled={bad} style={{opacity:bad?.5:1}} onClick={add}>{t('add')}</button></div></div>
    {!goals.length&&<div className="card"><Empty txt={t('noGoals')} icon="trophy"/></div>}
    <div className="grid two">{goals.map(g=>{const p=Math.min(100,g.saved/g.target*100);return <div className="card" key={g.id}>
      <div className="row" style={{justifyContent:'space-between'}}><h3 className="itm" style={{margin:0,flex:3}}><Ico3 n={p>=100?'trophy':guessIcon(g.name)||'gem-stone'} s={36}/>{g.name}</h3><b style={{flex:'0 0 auto'}}>{Math.round(p)}%</b><IconBtn label={t('del')} onClick={()=>setDg(g)}><Ico3 n="wastebasket" s={22}/></IconBtn></div>
      <div className="bar" style={{margin:'12px 0 6px'}}><i style={{width:p+'%',background:'linear-gradient(90deg,var(--ok),#3BC7A4)'}}/></div>
      <div className="mut" style={{marginBottom:10}}>{money(g.saved)} / {money(g.target)} · {money(Math.max(0,g.target-g.saved))} {t('remainingOf')}</div>
      <div className="row"><input type="number" min="0" value={amt[g.id]||''} onChange={e=>setAmt({...amt,[g.id]:e.target.value})} placeholder={st.cur||'AED'}/><button className="btn" onClick={()=>move(g.id,1)}>{t('addMoney')}</button><button className="btn sec" onClick={()=>move(g.id,-1)}>{t('withdraw')}</button></div>
      <label className="row" style={{marginTop:10,alignItems:'center'}}><input type="checkbox" style={{flex:0,width:18}} checked={st.autoGoal===g.id} onChange={e=>setSt({...st,autoGoal:e.target.checked?g.id:'',rollover:e.target.checked?false:st.rollover})}/><small style={{flex:5}}>{t('autoGoal')}{st.funded&&st.funded.g===g.id&&st.funded.a>0?' · '+t('autoGoalLast').replace('{a}',money(st.funded.a)):''}</small></label></div>})}</div>
    {dg&&<Modal onClose={()=>setDg(null)}><h3>{t('delGoal')}</h3><p className="mut">{dg.name}</p><div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={()=>setDg(null)}>{t('cancel')}</button><button className="btn red" onClick={()=>{setSt({...st,goals:goals.filter(x=>x.id!==dg.id)});setDg(null)}}>{t('del')}</button></div></Modal>}</div>}

function QuickButtons(){const {t,st,setSt,saveTx,money,cn}=useContext(Ctx);
  const [mng,setMng]=useState(false);const [adding,setAdding]=useState(false);const [fl,setFl]=useState('');
  const empty={name:'',amount:'',cat:'Groceries',pay:'Cash'};const [f,setF]=useState(empty);const q=st.quick||[];
  const s=k=>e=>setF({...f,[k]:e.target.value});const bad=!f.name.trim()||!(+f.amount>0);
  const tap=b=>{saveTx([{id:uid(),type:'expense',name:b.name,amount:b.amount,qty:'',cat:b.cat,date:today(),note:'',pay:b.pay||'Cash'}]);setFl(b.id);setTimeout(()=>setFl(''),1200)};
  return <div className="card" style={{marginBottom:14}}><div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0,flex:3}}>{t('quickBtns')}</h3>{mng?<button className="btn sec" onClick={()=>setMng(false)}>{t('done')}</button>:<IconBtn label={t('edit')} onClick={()=>setMng(true)}><Ico3 n="pencil" s={20}/></IconBtn>}</div>
    <div className="row" style={{marginTop:10}}>{q.map(b=><span key={b.id} style={{flex:'0 0 auto',display:'inline-flex',gap:4,minWidth:0}}><button className="btn sec chip" style={fl===b.id?{background:'var(--ok)',color:'#fff'}:{}} onClick={()=>tap(b)}>{fl===b.id?<Ico3 n="check-mark-button" s={20}/>:<CatIcon c={b.cat} s={20}/>}{b.name} · {money(b.amount)}</button>{mng&&<IconBtn label={t('del')} onClick={()=>setSt({...st,quick:q.filter(x=>x.id!==b.id)})}><Ico3 n="wastebasket" s={22}/></IconBtn>}</span>)}<button className="btn icon" aria-label={t('addQuick')} title={t('addQuick')} onClick={()=>setAdding(true)}><Ico3 n="plus" s={18}/></button></div>
    {adding&&<Modal onClose={()=>setAdding(false)}><h3>{t('addQuick')}</h3><div className="grid"><input placeholder={t('item')} value={f.name} onChange={s('name')} dir="auto"/><input type="number" min="0" placeholder={t('amount')} value={f.amount} onChange={s('amount')}/>
      <div className="row"><select value={f.cat} onChange={s('cat')}>{st.cats.map(c=><option key={c.n} value={c.n}>{cn(c.n)}</option>)}</select><select value={f.pay} onChange={s('pay')}>{PAY.map(p=><option key={p} value={p}>{t('p_'+p)}</option>)}</select></div>
      <div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={()=>setAdding(false)}>{t('cancel')}</button><button className="btn" disabled={bad} style={{opacity:bad?.5:1}} onClick={()=>{setSt({...st,quick:[...q,{id:uid(),name:f.name.trim(),amount:+f.amount,cat:f.cat,pay:f.pay}]});setF(empty);setAdding(false)}}>{t('save')}</button></div></div></Modal>}</div>}

function CalendarPage(){const {t,live,st,money,month,setMonth,lang}=useContext(Ctx);
  const sd=cyc(st);const [day,setDay]=useState(null);
  const start=pStart(month,sd),n=pDays(month,sd);
  const ex=live.filter(x=>x.type==='expense'&&inP(x.date,month,sd));
  const per={};ex.forEach(x=>per[x.date]=(per[x.date]||0)+x.amount);const mx=Math.max(1,...Object.values(per));
  const lead=(new Date(start+'T00:00:00').getDay()+6)%7;
  const names=lang==='ar'?['اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت','أحد']:Array.from({length:7},(_,i)=>new Date(2024,0,1+i).toLocaleDateString(locale(lang),{weekday:'short'}));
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
      <td style={{textAlign:'end',whiteSpace:'nowrap'}}>{i.done?<IconBtn label={t('undo')} onClick={()=>unbuy(i)}><Ico3 n="undo" s={20}/></IconBtn>:<><button className="btn" disabled={!(priceOf(i)>0)} style={{opacity:priceOf(i)>0?1:.5}} onClick={()=>buy(i)}>{t('bought')}</button> <IconBtn label={t('del')} onClick={()=>setSt({...st,shop:items.filter(x=>x.id!==i.id)})}><Ico3 n="wastebasket" s={22}/></IconBtn></>}</td></tr>)}</tbody></table>
      <div className="row" style={{marginTop:12,justifyContent:'space-between'}}><span className="mut">{t('estimated')}: <b style={{color:'var(--tx)'}}>{money(est)}</b></span>{items.some(i=>i.done)&&<button className="btn sec" onClick={()=>setSt({...st,shop:items.filter(i=>!i.done)})}>{t('clearDone')}</button>}</div></div>}</div>}

/* ---------- app shell ---------- */
/* ---------- accounts ---------- */
const AppLogo=({s=72})=><img src="logo.png" width={s} height={s} alt=""/>;
function Auth({mode:m0,onClose}){const {t,lang}=useContext(Ctx);const cap=useRef(null);const [mode,setMode]=useState(m0||'in');const [gg,setGg]=useState(false);useEffect(()=>{let on=true;providers().then(p=>{if(on)setGg(!!p.google)});return()=>{on=false}},[]);const [email,setEmail]=useState('');const [pw,setPw]=useState('');const [busy,setBusy]=useState(false);const [msg,setMsg]=useState(null);
  const back=location.origin+location.pathname;
  const err=e=>{const m=String(e&&e.message||e);setMsg({bad:true,txt:/captcha/i.test(m)?t('captchaFail'):/invalid login/i.test(m)?t('wrongLogin'):/not confirmed/i.test(m)?t('confirmFirst'):/already (been )?registered/i.test(m)?t('emailUsed'):/password should|at least|weak/i.test(m)?t('pwShort'):/rate limit|too many/i.test(m)?t('tooMany'):/fetch|network/i.test(m)?t('offline'):m})};
  const go=async e=>{e.preventDefault();setBusy(true);setMsg(null);try{
    const captchaToken=mode!=='newpw'&&cap.current?await cap.current.token():undefined;
    if(mode==='in'){const {error}=await sb.auth.signInWithPassword({email:email.trim(),password:pw,options:{captchaToken}});if(error)throw error}
    else if(mode==='up'){hit('signup');const {data,error}=await sb.auth.signUp({email:email.trim(),password:pw,options:{emailRedirectTo:back,captchaToken}});if(error)throw error;if(!data.session)setMsg({txt:t('checkEmail')})}
    else if(mode==='reset'){const {error}=await sb.auth.resetPasswordForEmail(email.trim(),{redirectTo:back,captchaToken});if(error)throw error;setMsg({txt:t('resetSent')})}
    else{const {error}=await sb.auth.updateUser({password:pw});if(error)throw error;notify(t('pwChanged'));onClose()}
  }catch(x){err(x)}finally{setBusy(false);if(cap.current)cap.current.reset()}};
  const title={in:t('signIn'),up:t('signUp'),reset:t('forgotPw'),newpw:t('newPw')}[mode];
  const sw=m=>()=>{setMode(m);setMsg(null)};
  return <div className="modal login" role="dialog" aria-modal="true" aria-label={title}><form className="card auth" onSubmit={go}>
    <div style={{textAlign:'center'}}><AppLogo/><h2 style={{margin:'10px 0 2px'}}>Spend<b style={{color:'var(--ac)'}}>Wise</b></h2><p className="mut" style={{marginTop:0}}>{title}</p></div>
    {gg&&(mode==='in'||mode==='up')&&<><button type="button" className="btn sec google" style={{width:'100%'}} disabled={busy} onClick={async()=>{setBusy(true);setMsg(null);try{const {error}=await googleSignIn();if(error)throw error}catch(x){err(x);setBusy(false)}}}><GoogleG/> {t('google')}</button><div className="orline"><span>{t('or')}</span></div></>}
    {mode!=='newpw'&&<><label className="mut" htmlFor="em" style={{fontSize:13}}>{t('email')}</label><div className="pwbox"><Ico3 n="email" s={20}/><input id="em" type="email" autoComplete="email" required autoFocus value={email} onChange={e=>setEmail(e.target.value)} dir="ltr"/></div></>}
    {mode!=='reset'&&<><label className="mut" htmlFor="pw" style={{fontSize:13,display:'block',marginTop:10}}>{t(mode==='in'?'password':'newPwLabel')}</label><div className="pwbox"><Ico3 n="locked" s={20}/><input id="pw" type="password" minLength={mode==='in'?undefined:8} autoComplete={mode==='in'?'current-password':'new-password'} required value={pw} onChange={e=>setPw(e.target.value)} dir="ltr"/></div></>}
    {Captcha&&mode!=='newpw'&&<Captcha ref={cap} lang={lang}/>}
    {msg&&<div className={'alert '+(msg.bad?'b':'ok')} style={{marginTop:10}} role="status">{msg.txt}</div>}
    <button className="btn" style={{width:'100%',marginTop:12}} disabled={busy}>{busy?'…':title}</button>
    {mode==='in'&&<><button type="button" className="btn sec" style={{width:'100%',marginTop:8}} onClick={sw('up')}>{t('noAccount')}</button><button type="button" className="linkbtn" onClick={sw('reset')}>{t('forgotPw')}</button></>}
    {mode==='up'&&<><button type="button" className="btn sec" style={{width:'100%',marginTop:8}} onClick={sw('in')}>{t('haveAccount')}</button><p className="mut legal">{t('agree')} <a href="terms.html" target="_blank">{t('terms')}</a> · <a href="privacy.html" target="_blank">{t('privacy')}</a></p></>}
    {mode==='reset'&&<button type="button" className="btn sec" style={{width:'100%',marginTop:8}} onClick={sw('in')}>{t('back')}</button>}
    {mode!=='newpw'&&<button type="button" className="linkbtn" onClick={onClose}>{t('cancel')}</button>}
  </form></div>}

const GoogleG=()=><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>;
function Welcome({onAuth,onLocal,onIOS}){const {t,st,setSt}=useContext(Ctx);useEffect(()=>hit('welcome'),[]);
  const F=[['receipt','f1'],['credit-card','f2'],['chart-increasing','f3'],['gem-stone','f4']];
  return <div className="welcome"><div className="wl-in">
    <div className="wl-top"><span className="brand"><img src="logo.png" width="36" height="36" alt=""/><span>Spend<b>Wise</b></span></span>
      <LangSelect value={st.lang} onChange={l=>setSt({...st,lang:l})} style={{width:'auto',minWidth:0,flex:'0 0 auto'}}/></div>
    <div className="wl-hero"><Ico3 n="money-bag" s={96}/><h1>{t('welcomeTitle')}</h1><p>{t('welcomeSub')}</p>
      <button className="btn big" onClick={()=>onAuth('up')}>{t('startFree')}</button>
      <button className="btn ghost" onClick={()=>onAuth('in')}>{t('haveAccount')}</button>
      <button className="linkbtn light" onClick={onLocal}>{t('tryLocal')}</button></div>
    <div className="wl-install"><InstallCard onIOS={onIOS}/></div>
    <div className="wl-feats">{F.map(([ic,k])=><div key={k} className="wl-f"><Ico3 n={ic} s={40}/><div><b>{t(k)}</b><span>{t(k+'d')}</span></div></div>)}</div>
    <p className="wl-foot"><a href={st.lang==='ar'?'ar/':'en/'}>{st.lang==='ar'?'كل المميزات':'All features'}</a> · <a href="privacy.html">{t('privacy')}</a> · <a href="terms.html">{t('terms')}</a></p></div></div>}

/* onCancel given: the dialog can't be dismissed by Esc or a tap outside, only by its two buttons */
const noop=()=>{};
function Confirm({title,msg,warn,okTxt,danger,onOk,onClose,onCancel,cancelTxt}){const {t}=useContext(Ctx);const [busy,setBusy]=useState(false);
  return <Modal onClose={onCancel?noop:onClose}><h3>{title}</h3><p className="mut" style={{lineHeight:1.6}}>{msg}</p>{warn&&<div className="alert w">{warn}</div>}
    <div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={onCancel||onClose}>{cancelTxt||t('cancel')}</button><button className={'btn'+(danger?' red':'')} disabled={busy} onClick={async()=>{setBusy(true);try{await onOk()}finally{setBusy(false)}}}>{busy?'…':okTxt}</button></div></Modal>}

function IOSInstall({onClose}){const {t}=useContext(Ctx);
  return <Modal onClose={onClose}><h3>{t('installIOS')}</h3><ol className="steps">
    <li>{t('ios1a')} <span className="kbd"><Share size={16}/></span> {t('ios1b')}</li><li>{t('ios2')} <b>{t('ios2b')}</b> <span className="kbd"><SquarePlus size={16}/></span></li><li>{t('ios3')}</li></ol>
    <p className="mut" style={{fontSize:13}}>{t('iosSafari')}</p><div className="row" style={{justifyContent:'flex-end'}}><button className="btn" onClick={onClose}>{t('gotIt')}</button></div></Modal>}
function InstallCard({onIOS,onHide}){const {t}=useContext(Ctx);const {can,run}=useInstall();if(!can)return null;
  return <div className="card install"><Ico3 n="money-bag" s={44}/><div style={{flex:1,minWidth:0}}><b>{t('installTitle')}</b><div className="mut" style={{fontSize:13.5}}>{t('installSub')}</div></div>
    <button className="btn" onClick={()=>run(onIOS)}><Ico3 n="inbox-tray" s={20}/> {t('install')}</button>{onHide&&<IconBtn label={t('close')} onClick={onHide}><Ico3 n="cross-mark" s={16}/></IconBtn>}</div>}
/* first-run tour: dims the screen and points at one thing at a time. Steps whose target isn't on screen (desktop vs phone) are skipped. */
const TOUR=[{ic:'sparkles'},{sel:'.qa',ic:'microphone'},{sel:'.fab',ic:'receipt'},{sel:'.hero',ic:'money-bag'},{sel:'.tabbar .tb:last-child, aside',ic:'bar-chart'},{sel:'.sync',ic:'globe-with-meridians'},{ic:'trophy'}];
const shown=sel=>[...document.querySelectorAll(sel)].find(e=>e.getClientRects().length>0);
function Tour({onDone}){const {t}=useContext(Ctx);
  const steps=useMemo(()=>TOUR.map((x,k)=>({...x,k:k+1})).filter(x=>!x.sel||shown(x.sel)),[]);
  const [i,setI]=useState(0);const [r,setR]=useState(null);const bRef=useRef(null);const [bh,setBh]=useState(180);
  const st=steps[i],last=i===steps.length-1;
  useEffect(()=>{const el=st.sel&&shown(st.sel);if(!el){setR(null);return}
    if(getComputedStyle(el.closest('.tabbar,header,aside')||document.body).position==='static')el.scrollIntoView({block:'center',behavior:'smooth'});
    const upd=()=>{const b=el.getBoundingClientRect();setR({x:b.left,y:b.top,w:b.width,h:b.height})};
    upd();const tm=setTimeout(upd,400);addEventListener('resize',upd);addEventListener('scroll',upd,true);
    return()=>{clearTimeout(tm);removeEventListener('resize',upd);removeEventListener('scroll',upd,true)}},[i]);
  useEffect(()=>{if(bRef.current)setBh(bRef.current.offsetHeight)});
  useEffect(()=>{const k=e=>{if(e.key==='Escape')onDone()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[]);
  const W=Math.min(340,innerWidth-24),pad=8;let pos;
  if(!r)pos={left:(innerWidth-W)/2,top:Math.max(12,(innerHeight-bh)/2)};
  else{const below=r.y+r.h+pad+12,above=r.y-pad-12-bh;const top=below+bh<innerHeight-8?below:above>8?above:Math.max(8,innerHeight-bh-8);
    pos={left:Math.min(Math.max(12,r.x+r.w/2-W/2),innerWidth-W-12),top}}
  return <div className="tour" role="dialog" aria-modal="true" aria-label={t('tourT'+st.k)}>
    {r?<div className="spot" style={{left:r.x-pad,top:r.y-pad,width:r.w+pad*2,height:r.h+pad*2}}/>:<div className="dim"/>}
    <div className="tour-b" ref={bRef} style={{width:W,...pos}}>
      <div style={{display:'flex',gap:10,alignItems:'flex-start'}}><Ico3 n={st.ic} s={40}/><div style={{flex:1,minWidth:0}}><h4>{t('tourT'+st.k)}</h4><p>{t('tourB'+st.k)}</p></div></div>
      <div className="trow"><div className="dots">{steps.map((_,k)=><i key={k} className={k===i?'on':''}/>)}</div><span style={{flex:1}}/>
        {!last&&<button className="btn sec sm" onClick={onDone}>{t('tourSkip')}</button>}
        {i>0&&!last&&<button className="btn sec sm" onClick={()=>setI(i-1)}>{t('back')}</button>}
        <button className="btn sm" autoFocus onClick={()=>last?onDone():setI(i+1)}>{last?t('tourDone'):t('tourNext')}</button></div></div></div>}

function Onboard({onDone}){const {t,st,lang}=useContext(Ctx);const [day,setDay]=useState(st.startDay||1);const [cur,setCur]=useState(st.cur||'AED');const [bud,setBud]=useState((st.budget0??st.budget)||'');
  return <Modal onClose={()=>onDone({})}><div style={{textAlign:'center'}}><Ico3 n="chart-increasing" s={56}/><h3 style={{margin:'8px 0 4px'}}>{t('obTitle')}</h3><p className="mut" style={{marginTop:0}}>{t('obSub')}</p></div>
    <label className="mut" style={{fontSize:13}}>{t('startDay')}</label><input type="number" min="1" max="28" inputMode="numeric" value={day} onChange={e=>setDay(e.target.value)}/>
    <label className="mut" style={{fontSize:13,display:'block',marginTop:10}}>{t('currency')}</label><select value={cur} onChange={e=>setCur(e.target.value)}>{CURS.map(c=><option key={c} value={c}>{c} · {curName(c,lang)}</option>)}</select>
    <label className="mut" style={{fontSize:13,display:'block',marginTop:10}}>{t('obBudget')}</label><input type="number" min="0" inputMode="decimal" placeholder={cur} value={bud} onChange={e=>setBud(e.target.value)}/>
    <p className="mut" style={{fontSize:13}}>{t('obHint')}</p>
    <div className="row" style={{justifyContent:'flex-end'}}><button className="btn sec" onClick={()=>onDone({})}>{t('skip')}</button><button className="btn" onClick={()=>onDone({startDay:Math.max(1,Math.min(28,+day||1)),budget:Math.max(0,+bud||0),cur})}>{t('obGo')}</button></div></Modal>}

const hasSetup=s=>!!s&&(!!s.tcard||+s.budget>0||(s.cats||[]).some(c=>+c.b>0)||['rec','plans','goals','shop','quick','debts','wallets','challenges'].some(k=>(s[k]||[]).length>0));
const freshSt=s=>({lang:s.lang,dark:s.dark,cur:s.cur,budget:0,cats:DEFCATS.map(n=>({n,b:0})),updatedAt:0});
function App(){
  const [tx,setTx]=useState([]);const [st,setStRaw]=useState({lang:pickLang(),dark:matchMedia('(prefers-color-scheme: dark)').matches,budget:0,cats:DEFCATS.map(n=>({n,b:0})),updatedAt:0});
  const [page,setPage]=useState('dashboard');const [month,setMonth]=useState(today().slice(0,7));const [ss,setSs]=useState('idle');const [errMsg,setErrMsg]=useState('');const [toast,setToast]=useState(null);const tt=useRef();const [ready,setReady]=useState(false);
  const [user,setUser]=useState(null);const uidRef=useRef(null);const syncing=useRef(false);
  const [auth,setAuth]=useState(null);/* null | 'in' | 'up' | 'reset' | 'newpw' */const [welcome,setWelcome]=useState(false);const [ask,setAsk]=useState(null);
  const [note,setNote]=useState('');const nt=useRef();
  notifyFn=m=>{setNote(m);clearTimeout(nt.current);nt.current=setTimeout(()=>setNote(''),4500)};
  const [more,setMore]=useState(false);const [year,setYear]=useState(null);const [tour,setTour]=useState(false);const [report,setReport]=useState(()=>/[?&]report=1/.test(location.search)?'last':null);const [newTx,setNewTx]=useState(()=>/[?&]new=1/.test(location.search));const [iosHelp,setIosHelp]=useState(false);const [hideInstall,setHideInstall]=useState(()=>{try{return +localStorage.getItem('sw_hideInstall')>Date.now()}catch(e){return false}});
  /* invite link to a shared budget (?join=CODE): kept until the person has signed in */
  const [invite,setInvite]=useState(()=>{try{const m=location.search.match(/[?&]join=([A-Za-z0-9]{4,20})/);if(m){localStorage.setItem('sw_join',m[1]);return m[1]}return localStorage.getItem('sw_join')||''}catch(e){return''}});
  const clearInvite=()=>{setInvite('');try{localStorage.removeItem('sw_join')}catch(e){}};
  useEffect(()=>{if(ready&&invite&&user)setPage('groups')},[ready,invite,user&&user.id]);
  useEffect(()=>{if(/[?&](new|report|shared)=1|[?&]join=/.test(location.search))history.replaceState(null,'',location.pathname)},[]);   // home-screen shortcut "Add expense"
  const [,setLangTick]=useState(0);
  const lang=st.lang&&(I18N[st.lang]||LOADERS[st.lang])?st.lang:'en',t=k=>(I18N[lang]||{})[k]||(MORE[lang]||{})[k]||I18N.en[k]||MORE.en[k]||k;
  useEffect(()=>{if(I18N[lang]||!LOADERS[lang])return;LOADERS[lang]().then(m=>{I18N[lang]=m.default.ui;CATS[lang]=m.default.cats;setLangTick(x=>x+1)}).catch(()=>{})},[lang]);
  const cur=st.cur||'AED';const fmt=useMemo(()=>moneyFmt(lang,cur),[lang,cur]);
  const money=n=>fmt.format(n||0);
  const cn=c=>(CATS[lang]||{})[c]||c;
  applyCatLook(st.cats);
  const [locked,setLocked]=useState(()=>!!lockCfg());const [isAdmin,setIsAdmin]=useState(false);const [fb,setFb]=useState(false);
  useEffect(()=>{let hid=0;const v=()=>{const c=lockCfg();if(!c)return;if(document.visibilityState==='hidden')hid=Date.now();else if(hid&&Date.now()-hid>=(c.after||0)*1000)setLocked(true)};document.addEventListener('visibilitychange',v);return()=>document.removeEventListener('visibilitychange',v)},[]);
  const live=useMemo(()=>tx.filter(x=>!x.deleted),[tx]);const yr=reviewYear();const hasYear=useMemo(()=>!!yr&&!!yearData(live,yr),[live,yr]);
  useEffect(()=>{document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.documentElement.lang=lang;document.body.className=st.dark?'dark':'';
    const m=document.querySelector('meta[name=theme-color]');if(m)m.content=st.dark?'#0B1226':'#0E1B3D'},[lang,st.dark]);

  /* sync: send local changes, fetch only what changed on the server since the last time */
  const doSync=useCallback(async(force,preferServer)=>{
    const uid=uidRef.current;if(!uid){setSs('local');return}
    if(syncing.current)return;if(!navigator.onLine){setSs('offline');return}
    syncing.current=true;setSs('syncing');let again=false;
    if(!(await sb.auth.getSession()).data.session){syncing.current=false;setSs('auth');return}
    try{const pendingRecs=(await DB.all()).filter(r=>!r.synced);const local=await DB.get('st');const pushed=(await DB.get('stPushed'))||0;
      const res=await syncCloud({uid,pending:pendingRecs,settings:local,settingsDirty:!preferServer&&!!local&&local.updatedAt>pushed,settingsBase:await DB.get('stBase'),settingsTried:await DB.get('stTry'),onSettingsTry:v=>DB.set('stTry',v),cursor:await DB.get('cursor')});
      if(uidRef.current!==uid)return;   // signed out meanwhile
      const m={};(await DB.all()).forEach(r=>m[r.id]=r);
      pendingRecs.forEach(p=>{const c=m[p.id];if(c&&c.updatedAt===p.updatedAt)m[p.id]={...c,synced:true}});
      res.records.forEach(s=>{const l=m[s.id];if(!l||s.updatedAt>=l.updatedAt)m[s.id]={...s,synced:true,hasReceipt:photoAfterPull(s,l)}});
      const all=Object.values(m);await DB.putMany(all);setTx(all);
      if(res.settings){const S=res.settings,now=await DB.get('st');let v=S;
        if(!preferServer&&local&&now&&now.updatedAt!==local.updatedAt){v={...merge3(local,now,S),updatedAt:Math.max(now.updatedAt,S.updatedAt+1)};again=true}   // edited while syncing: keep that edit, send it next round
        await DB.set('stBase',S);await DB.set('stPushed',S.updatedAt);
        if(!now||!eq(now,v)){await DB.set('st',v);setStRaw(ensureCat(v))}}
      if(res.cursor)await DB.set('cursor',res.cursor);
      again=again||all.some(r=>!r.synced);setSs('synced');
    }catch(e){const msg=String(e&&e.message||e);
      if(/jwt|session|not authenticated|401/i.test(msg)){setSs('auth');return}
      console.error(e);setErrMsg(msg.slice(0,120));setSs('error')}
    finally{syncing.current=false;if(again)setTimeout(()=>doSync(),1500);else sendRc()}
  },[]);
  const sending=useRef(false);const saveRef=useRef();
  const sendRc=async()=>{   // photos go after the records, one round at a time
    if(sending.current||!cloudFiles||!stRef.current.cloudRcp||!navigator.onLine)return;sending.current=true;
    try{const u=uidRef.current,recs=await sendPhotos(DB,cloudFiles);if(recs.length&&uidRef.current===u)saveRef.current(recs)}catch(e){console.warn(e)}finally{sending.current=false}};
  const timer=useRef();const queueSync=()=>{clearTimeout(timer.current);timer.current=setTimeout(doSync,800)};

  const allPhotos=async()=>{const o={};for(const x of tx.filter(x=>!x.deleted&&x.hasReceipt)){const v=await getRcp(x).catch(()=>null);if(v)o[x.id]=v}return o};
  /* stop keeping photos in the account and delete them there; this device gets its copies first */
  const dropPhotos=async()=>{const u=uidRef.current;notify(t('rcpPull'));const got=await allPhotos();const lost=tx.filter(x=>!x.deleted&&x.rcAt&&!got[x.id]);if(lost.length)throw new Error(t('offline'));
    const n=await cloudFiles.list();if(n.length)await cloudFiles.remove(n);if(uidRef.current!==u)return;
    await setSt({...stRef.current,cloudRcp:false});const on=(await DB.all()).filter(x=>x.rcAt);if(on.length)await saveTx(on.map(x=>({...x,rcAt:0,hasReceipt:!!got[x.id]})));notify(t('rcpGone'))};
  const backup=async()=>{notify(t('backupWait'));const rcp=await allPhotos();setNote('');const b=new Blob([JSON.stringify({tx,st,rcp})],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='spendwise-backup-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);try{localStorage.setItem('sw_bk',today().slice(0,7))}catch(e){}};
  const shareApp=async()=>{const d={title:'SpendWise',text:t('shareText'),url:SITE};
    if(navigator.share){try{await navigator.share(d)}catch(e){}return}
    try{await navigator.clipboard.writeText(d.text+' '+d.url);notify(t('linkCopied'))}catch(e){notify(d.url)}};
  const wipe=async()=>{const f=freshSt(stRef.current);await DB.clear();await DB.set('st',f);setTx([]);setStRaw(f)};   // keep language, theme and currency
  /* first sign-in on this device: whose data is here? */
  const adopt=async u=>{if(uidRef.current===u.id)return;uidRef.current=u.id;cloudFiles=photos(u.id);setUser(u);setAuth(null);setWelcome(false);
    const owner=await DB.get('owner');
    if(owner===u.id){doSync(true);return}
    if(owner){await wipe();await DB.set('owner',u.id);doSync(true,true);return}   // another account used this device before
    const n=(await DB.all()).filter(x=>!x.deleted).length;
    if(n>0||hasSetup(await DB.get('st'))){setAsk({kind:'migrate',n});return}
    await wipe();await DB.set('owner',u.id);doSync(true,true)};   // nothing to keep: start the account clean (no leftover settings or deleted rows)
  const migrate=async yes=>{const u=uidRef.current;setAsk(null);
    if(yes){const all=await DB.all();await DB.putMany(all.map(r=>({...r,synced:false,updatedAt:r.updatedAt||Date.now()})));await DB.set('owner',u);doSync(true)}
    else{await wipe();await DB.set('owner',u);doSync(true,true)}};
  const endSession=async()=>{uidRef.current=null;cloudFiles=null;await pushOff(DB).catch(()=>{});try{await sb.auth.signOut({scope:'local'})}catch(e){}await wipe();setUser(null);setSs('local');setAsk(null);setPage('dashboard');setWelcome(true)};
  const signOut=async()=>{await doSync(true);const a=await DB.all();setAsk({kind:'out',left:a.filter(r=>!r.synced).length,photos:a.filter(r=>!r.deleted&&r.hasReceipt&&!r.rcAt).length})};
  const delAccount=()=>setAsk({kind:'delete'});

  useEffect(()=>{(async()=>{const all=await DB.all();const s=await DB.get('st');setTx(all);if(s)setStRaw(ensureCat(s));
      const {data}=await sb.auth.getSession();const u=data.session&&data.session.user;
      if(/[?&]code=/.test(location.search))history.replaceState(null,'',location.pathname);   // back from Google sign-in
      if(u)await adopt(u);else{setSs('local');if(!all.some(x=>!x.deleted)&&!(await DB.get('localOnly')))setWelcome(true)}
      setReady(true)})();
    const {data:sub}=sb.auth.onAuthStateChange((ev,session)=>{
      if(ev==='PASSWORD_RECOVERY'){setAuth('newpw');return}
      if(ev==='SIGNED_OUT'&&uidRef.current){setSs('auth');return}   // session ended elsewhere (expired, password changed, account deleted): keep local data, ask to sign in
      if(session&&session.user&&(ev==='SIGNED_IN'||ev==='INITIAL_SESSION'))setTimeout(()=>adopt(session.user),0)});   // never await Supabase inside this callback
    const on=()=>doSync(),off=()=>setSs('offline'),vis=()=>{if(document.visibilityState==='visible')doSync()};
    addEventListener('online',on);addEventListener('offline',off);document.addEventListener('visibilitychange',vis);const iv=setInterval(doSync,5*60e3);
    return()=>{sub.subscription.unsubscribe();removeEventListener('online',on);removeEventListener('offline',off);document.removeEventListener('visibilitychange',vis);clearInterval(iv)}},[]);

  const saveTx=async recs=>{const now=Date.now();const out=recs.map(r=>({createdAt:now,...r,updatedAt:now,synced:false,deleted:!!r.deleted}));await DB.putMany(out);
    setTx(p=>{const m={};p.forEach(x=>m[x.id]=x);out.forEach(x=>m[x.id]=x);return Object.values(m)});queueSync()};
  saveRef.current=saveTx;
  const delMany=xs=>{saveTx(xs.map(x=>({...x,deleted:true})));setToast(xs);clearTimeout(tt.current);tt.current=setTimeout(()=>setToast(null),7000)};
  const delTx=x=>delMany([x]);
  const undo=()=>{saveTx(toast.map(x=>({...x,deleted:false})));setToast(null)};
  const setSt=async n0=>{const {budget0,...n}=n0;if(budget0!==undefined)n.budget=budget0;const v={...n,updatedAt:Date.now()};setStRaw(v);await DB.set('st',v);queueSync()};
  const importTx=async(recs,s,rcp)=>{const now=Date.now(),ph=rcp&&typeof rcp==='object'?rcp:{},has=id=>/^data:image\//.test(ph[id]||'');for(const r of recs)if(has(r.id))await DB.set('rcp:'+r.id,ph[r.id]);
    const out=recs.map(r=>({...r,...(has(r.id)?{hasReceipt:true,rcAt:0}:{}),updatedAt:now,synced:false}));await DB.putMany(out);setTx(p=>{const m={};p.forEach(x=>m[x.id]=x);out.forEach(x=>m[x.id]=x);return Object.values(m)});if(s)setSt(s);else queueSync()};

  const stRef=useRef(st);stRef.current=st;
  const genRec=useCallback(async()=>{
    const rules=(stRef.current.rec||[]).filter(r=>r.active);if(!rules.length)return;
    if(uidRef.current&&(await DB.get('owner'))!==uidRef.current)return;   // account switch in progress
    const have=new Set((await DB.all()).map(r=>r.id));const out=[];const now=today(),cm=now.slice(0,7);
    rules.forEach(r=>{let m=r.start;for(let k=0;k<24&&m<=cm;k++,m=shiftMonth(m,1)){const date=recDate(m,r.day),id='rec-'+r.id+'-'+m;if(date<=now&&!have.has(id))out.push({id,type:r.type||'expense',name:r.name,amount:r.amount,qty:'',cat:r.cat,date,note:'Recurring',pay:r.pay||'Cash'})}});
    if(out.length)saveTx(out)},[]);
  useEffect(()=>{if(ready&&ss!=='idle'&&ss!=='syncing')genRec()},[ready,ss,st.rec]);
  useEffect(()=>{if(ready)setMonth(curPeriod(cyc(st)))},[ready,cyc(st)]);
  const stv=useMemo(()=>({...st,budget:effBudget(st,month),budget0:st.budget}),[st,month]);
  useEffect(()=>{if(!user){setIsAdmin(false);return}sb.rpc('touch_seen').then(()=>{},()=>{});sb.rpc('admin_stats').then(({data})=>setIsAdmin(!!data),()=>{})},[user]);
  /* once a month: carry the unspent budget over, or move it to the chosen goal; and close finished challenges */
  useEffect(()=>{if(!ready)return;let n=null;const c=nextCarry(st,tx);if(c)n={...st,carry:c};
    const g=goalFund(n||st,tx);if(g){const s0=n||st;n={...s0,funded:{...g,g:s0.autoGoal},goals:g.a>0?s0.goals.map(x=>x.id===s0.autoGoal?{...x,saved:Math.round((x.saved+g.a)*100)/100}:x):s0.goals};if(g.a>0)notify(t('autoGoalDone').replace('{a}',money(g.a)))}
    const ch=st.challenges||[];let won=false;if(ch.some(x=>!x.result)){const up=ch.map(x=>{if(x.result)return x;const r=challengeStatus(x,live);if(r.state==='active')return x;if(r.state==='won')won=true;return {...x,result:r.state}});if(up.some((x,i)=>x!==ch[i]))n={...(n||st),challenges:up}}
    if(won)notify(t('chWonToast'));if(n)setSt(n)},[ready,st,tx]);
  const alerts=useMemo(()=>{const cur=live.filter(x=>x.type==='expense'&&inP(x.date,month,cyc(st)));const a=[];
    {const B=effBudget(st,month);if(B>0){const p=sum(cur)/B*100;if(p>=75)a.push({n:t('monthlyBudget'),p})}}
    st.cats.forEach(c=>{if(c.b>0){const p=sum(cur.filter(x=>x.cat===c.n))/c.b*100;if(p>=75)a.push({n:cn(c.n),p})}});return a},[live,st,month,lang]);

  /* reminders: Tabby due tomorrow / today / overdue, budget at 90% and 100%. Each one is shown once (ids kept in IndexedDB, shared with the service worker). */
  useEffect(()=>{if(!ready||!st.notify)return;const h=setTimeout(async()=>{try{
    const seen=new Set((await DB.get('seenRem'))||[]);const fresh=dueReminders(st,tx,cn,money).filter(r=>!seen.has(r.id));if(!fresh.length)return;
    const reg=('Notification' in window)&&Notification.permission==='granted'&&navigator.serviceWorker?await navigator.serviceWorker.getRegistration():null;
    for(const r of fresh){if(reg)await reg.showNotification(r.title,{body:r.body,tag:r.id,data:{url:r.url||'./'},icon:'icon-192.png',badge:'favicon-64.png',lang,dir:lang==='ar'?'rtl':'ltr'});seen.add(r.id)}
    if(!reg&&!fresh[0].url)notify(fresh[0].title+' — '+fresh[0].body.split('\n')[0]);
    await DB.set('seenRem',[...seen].slice(-300));if(user)sb.rpc('push_seen',{ids:fresh.map(r=>r.id)}).then(()=>{},()=>{})}catch(e){console.warn(e)}},1500);return()=>clearTimeout(h)},[ready,tx,st]);
  /* keep this device on the server's reminder list */
  useEffect(()=>{if(!ready||!user||!st.notify||!canPush()||Notification.permission!=='granted')return;const h=setTimeout(()=>pushOn(DB).catch(e=>console.warn(e)),4000);return()=>clearTimeout(h)},[ready,user&&user.id,!!st.notify]);
  /* ask the browser not to clear this site's data when space runs low */
  useEffect(()=>{if(!ready||!live.length||!navigator.storage||!navigator.storage.persist)return;try{if(localStorage.getItem('sw_persist'))return;localStorage.setItem('sw_persist','1')}catch(e){return}navigator.storage.persisted().then(p=>p||navigator.storage.persist()).catch(()=>{})},[ready,live.length>0]);
  useEffect(()=>{const f=()=>hit('install');addEventListener('appinstalled',f);return()=>removeEventListener('appinstalled',f)},[]);
  const pend=tx.filter(x=>!x.synced).length;
  const label=ss==='syncing'?t('syncing'):ss==='offline'?t('offline'):ss==='auth'?t('needLogin'):ss==='error'?t('error')+' ('+errMsg+')':ss==='local'?t('local'):pend?pend+' '+t('pending'):t('synced');
  const tone=ss==='error'||ss==='auth'?'bad':ss==='offline'||ss==='syncing'||pend?'warn':'ok';
  if(!ready)return null;
  if(locked&&lockCfg())return <Ctx.Provider value={{t,st,setSt,lang}}><LockScreen onUnlock={()=>setLocked(false)} onForgot={async()=>{if(uidRef.current)await endSession();else{await wipe();setWelcome(true)}setLocked(false)}}/></Ctx.Provider>;
  if(welcome)return <Ctx.Provider value={{t,st,setSt,lang}}><Welcome onIOS={()=>setIosHelp(true)} onAuth={setAuth} onLocal={async()=>{hit('local');await DB.set('localOnly',true);setWelcome(false)}}/>{auth&&<Auth mode={auth} onClose={()=>setAuth(null)}/>}{iosHelp&&<IOSInstall onClose={()=>setIosHelp(false)}/>}{note&&<div className="toast" role="status"><span>{note}</span></div>}</Ctx.Provider>;
  const nav=['dashboard','transactions','calendar','budget','reports','fx','remit','tabby','recur','savePlan','goals','wallets','debts','groups','bank','shopping',...(isAdmin?['admin']:[]),'settings'];
  const main4=['dashboard','transactions','budget'];
  const go=k=>{setPage(k);setMore(false);scrollTo(0,0)};
  const Page={dashboard:Dashboard,transactions:Transactions,budget:Budget,reports:Reports,fx:FxPage,remit:RemitRoute,savePlan:SavePlanRoute,tabby:TabbyPage,recur:RecurringPage,goals:GoalsPage,calendar:CalendarPage,shopping:ShoppingPage,settings:Settings,wallets:WalletsPage,debts:DebtsPage,groups:GroupsRoute,bank:BankRoute,admin:AdminRoute}[page==='admin'&&!isAdmin?'dashboard':page];
  const syncPill=<button className={'sync '+tone} onClick={()=>ss==='local'?setAuth('up'):ss==='auth'?setAuth('in'):doSync(true)} title={label}><i/>{label}</button>;
  const tabBtn=k=><button key={k} className={'tb'+(page===k?' on':'')} onClick={()=>go(k)}><Ico3 n={PAGEICON[k]} s={26}/><span>{t(k)}</span></button>;
  return <Ctx.Provider value={{t,st:stv,setSt,tx,live,money,cn,lang,month,setMonth,saveTx,delTx,delMany,importTx,alerts,CatIcon,doSync,signOut,delAccount,user,openAuth:setAuth,openIOS:()=>setIosHelp(true),openReport:setReport,openYear:setYear,backup,dropPhotos,invite,clearInvite,shareApp,go,notify,isAdmin,startTour:()=>{go('dashboard');setTimeout(()=>setTour(true),350)}}}>
    <div className="app">
      <aside><h1><img src="logo.png" width="36" height="36" alt=""/><span>Spend<b>Wise</b></span></h1>
        {nav.map(k=><button key={k} className={'nav'+(page===k?' on':'')} onClick={()=>go(k)} aria-current={page===k?'page':undefined}><Ico3 n={PAGEICON[k]} s={24}/>{t(k==='admin'?'adminPage':k)}</button>)}
        <div style={{marginTop:'auto'}}>{syncPill}</div></aside>
      <header className="mtop"><div className="brand"><img src="logo.png" width="34" height="34" alt=""/><span>Spend<b>Wise</b></span></div>{syncPill}</header>
      <main>{page==='dashboard'&&!hideInstall&&live.length>=3&&<InstallCard onIOS={()=>setIosHelp(true)} onHide={()=>{setHideInstall(true);try{localStorage.setItem('sw_hideInstall',Date.now()+30*864e5)}catch(e){}}}/>}<ErrorBoundary page={page} fallback={()=><div className="card" style={{textAlign:'center'}}><Ico3 n="toolbox" s={48}/><p>{t('crash')}</p><button className="btn" onClick={()=>location.reload()}>{t('reload')}</button></div>}><Page/></ErrorBoundary></main>
      <nav className="tabbar" aria-label="main">{main4.slice(0,2).map(tabBtn)}
        <button className="fab" aria-label={t('newTx')} onClick={()=>setNewTx(true)}><Ico3 n="plus" s={26}/></button>
        {main4.slice(2,3).map(tabBtn)}
        <button className={'tb'+(!main4.includes(page)?' on':'')} onClick={()=>setMore(true)}><Ico3 n={PAGEICON.more} s={26}/><span>{t('more')}</span></button></nav>
    </div>
    {more&&<Modal sheet onClose={()=>setMore(false)}><div className="moregrid">{[...(isAdmin?['admin']:[]),...(hasYear?['year']:[]),'reports','fx','remit','calendar','tabby','recur','savePlan','goals','wallets','debts','groups','bank','shopping','settings','feedback','share'].map(k=><button key={k} className={'mg'+(page===k?' on':'')} onClick={()=>{if(k==='share'){setMore(false);shareApp()}else if(k==='feedback'){setMore(false);setFb(true)}else if(k==='year'){setMore(false);setYear(yr)}else go(k)}}><Ico3 n={PAGEICON[k]} s={44}/><span>{t(k==='share'?'shareApp':k==='feedback'?'feedbackShort':k==='year'?'yearShort':k==='admin'?'adminPage':k)}</span></button>)}</div></Modal>}
    {newTx&&<Modal onClose={()=>setNewTx(false)}><h3>{t('newTx')}</h3><TxForm tx={{id:uid()}} onCancel={()=>setNewTx(false)} onSave={r=>{saveTx([r]);setNewTx(false);notifyFn(t('saved2'))}}/></Modal>}
    {auth&&<Auth mode={auth} onClose={()=>setAuth(null)}/>}
    {fb&&<Feedback onClose={()=>setFb(false)}/>}
    {year&&<React.Suspense fallback={null}><YearReview ctx={{lang,live,money,cn,onClose:()=>setYear(null)}} year={year} notify={notify}/></React.Suspense>}
    {report&&<React.Suspense fallback={null}><WeeklyReport ctx={{t,lang,live,st,money,cn,catCol,user,onClose:()=>setReport(null)}} Modal={Modal} notify={notify} initial={report}/></React.Suspense>}
    {!auth&&!ask&&!newTx&&!st.onboarded&&!live.length&&['synced','local','offline','error'].includes(ss)&&<Onboard onDone={v=>{setSt({...st,...v,onboarded:true});if(!st.toured){setPage('dashboard');setTimeout(()=>setTour(true),350)}}}/>}
    {tour&&page==='dashboard'&&<Tour onDone={()=>{setTour(false);if(!st.toured)setSt({...st,toured:true})}}/>}
    {iosHelp&&<IOSInstall onClose={()=>setIosHelp(false)}/>}
    {ask&&ask.kind==='migrate'&&<Confirm title={t('migrateTitle')} msg={ask.n>0?t('migrateMsg').replace('{n}',ask.n):t('migrateMsgSt')} okTxt={t('migrateYes')} onOk={()=>migrate(true)} cancelTxt={t('migrateNo')} onCancel={()=>migrate(false)}/>}
    {ask&&ask.kind==='out'&&<Confirm title={t('signOut')} msg={t('signOutMsg')} warn={[ask.left?t('unsynced').replace('{n}',ask.left):'',ask.photos?t('outPhotos').replace('{n}',ask.photos):''].filter(Boolean).join(' ')} okTxt={t('signOut')} onOk={endSession} onClose={()=>setAsk(null)}/>}
    {ask&&ask.kind==='delete'&&<Confirm title={t('delAccount')} msg={t('delAccountMsg')} okTxt={t('delForever')} danger onOk={async()=>{try{await deleteAccount(user.id);await endSession();notify(t('accountDeleted'))}catch(e){notify(t('error')+': '+(e.message||e))}}} onClose={()=>setAsk(null)}/>}
    {toast&&<div className="toast"><span>{t('deletedMsg')}{toast.length>1?' ('+toast.length+')':''}</span><button onClick={undo}><Ico3 n="undo" s={20}/> {t('undo')}</button></div>}
    {note&&!toast&&<div className="toast" role="status"><span>{note}</span><button aria-label="close" onClick={()=>setNote('')}><Ico3 n="cross-mark" s={16}/></button></div>}
  </Ctx.Provider>}
const RemitRoute=()=><React.Suspense fallback={<p className="mut">…</p>}><RemitPage/></React.Suspense>;
const GroupsRoute=()=>{const {invite,clearInvite}=useContext(Ctx);return <React.Suspense fallback={<p className="mut">…</p>}><GroupsPage invite={invite} onInviteUsed={clearInvite}/></React.Suspense>};
const BankRoute=()=><React.Suspense fallback={<p className="mut">…</p>}><BankPage loadEJ={loadEJ} loadPDF={loadPDF}/></React.Suspense>;
const SavePlanRoute=()=><React.Suspense fallback={<p className="mut">…</p>}><SavePlanPage/></React.Suspense>;
const AdminRoute=()=><React.Suspense fallback={<p className="mut">…</p>}><AdminPage ChartBox={ChartBox}/></React.Suspense>;
initErrorLog();
createRoot(document.getElementById('root')).render(<App/>);
