// Opens the test build on the emulator (over the web view's debugging port) and checks what only a real phone can show.
// Run by .github/workflows/mobile.yml. Not part of the app.
import { execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const sh = (c, o = {}) => execSync(c, { encoding: 'utf8', ...o }).trim(), wait = ms => new Promise(r => setTimeout(r, ms));
const APP = 'com.e7sply.spendwise'; mkdirSync('shots', { recursive: true });
const shot = n => writeFileSync('shots/' + n + '.png', execSync('adb exec-out screencap -p', { maxBuffer: 5e7 }));
sh('adb install -r android/app/build/outputs/apk/debug/app-debug.apk'); sh('adb logcat -c');
sh(`adb shell am start -W -n ${APP}/.MainActivity`); await wait(15000); shot('1-welcome');
const pid = sh('adb shell pidof ' + APP); sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
const page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(x => x.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let n = 0; const waiting = new Map(), errors = [], logs = [];
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { waiting.get(d.id)(d); return; } if (d.method === 'Runtime.consoleAPICalled' && /warning|error/.test(d.params.type)) logs.push(d.params.args.map(a => a.value || a.description).join(' ')); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
const send = (method, params = {}) => new Promise(ok => { const id = ++n; waiting.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
const js = async code => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };
await send('Runtime.enable');
// the emulator is slow: look again until it is true, or give up
const until = async (code, s = 40) => { for (let i = 0; ; i++) { let v; try { v = await js(code); } catch (e) { } if (v || i >= s) return v; await wait(1000); } };
let bad = 0; const check = (name, ok, more = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + ' ' + more); if (!ok) bad++; };

check('runs as a phone app', await js('return Capacitor.isNativePlatform()'), await js('return location.href+" "+Capacitor.getPlatform()'));
check('no install card on the welcome page', !(await js('return !!document.querySelector(".install")')));
// a framed page from another site stays in the frame (the bot check needs this)
const got = await js(`const f=document.createElement('iframe');f.src='https://e7sply.netlify.app/captcha-check.html';document.body.appendChild(f);const r=await new Promise(o=>{f.onload=()=>o('loaded');setTimeout(()=>o('timeout'),20000)});await new Promise(r=>setTimeout(r,2000));f.remove();return r`);
check('frame loads inside the app', got === 'loaded' && sh('adb shell dumpsys activity activities').match(/(topResumedActivity|mResumedActivity)[^\n]*/)[0].includes(APP), got);
sh(`adb shell pm grant ${APP} android.permission.POST_NOTIFICATIONS`, { stdio: 'pipe' });
// sample data, then start again as a returning user
await js(`const d=await new Promise(r=>{const q=indexedDB.open('spendwise',1);q.onsuccess=()=>r(q.result)});const day=n=>{const x=new Date();x.setDate(x.getDate()+n);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
  await new Promise(r=>{const t=d.transaction(['tx','kv'],'readwrite'),k=t.objectStore('kv'),x=t.objectStore('tx');
  k.put({k:'localOnly',v:true});k.put({k:'st',v:{lang:'ar',dark:false,budget:3000,cur:'AED',notify:true,onboarded:true,toured:true,updatedAt:5,cats:['Groceries','Transportation','Housing','Other'].map(n=>({n,b:0})),plans:[{id:'p',name:'Phone',n:4,total:400,first:day(1),every:14,paid:{}}]}});
  [['بقالة',120,'Groceries'],['تاكسي',35,'Transportation'],['إيجار',1500,'Housing']].forEach(([n,a,c],i)=>x.put({id:'s'+i,type:'expense',name:n,cat:c,amount:a,date:day(0),pay:'Cash',createdAt:1,updatedAt:1,synced:false}));t.oncomplete=r});setTimeout(()=>location.reload(),100)`);
await wait(9000); shot('2-dashboard');
const pend = await until('const l=(await Capacitor.Plugins.LocalNotifications.getPending()).notifications.map(x=>x.title+" @ "+(x.schedule&&x.schedule.at));return l.length?l:null') || [];
check('reminders handed to the phone', pend.length >= 7, pend.length + ' ' + pend.slice(0, 3).join(' | '));
check('no system screen in the way', sh('adb shell dumpsys activity activities').match(/(topResumedActivity|mResumedActivity)[^\n]*/)[0].includes(APP));
console.log('alarms', sh(`adb shell dumpsys alarm`).split('\n').filter(l => l.includes('LocalNotif') || l.includes('localnotifications')).length);
await js(`document.querySelectorAll('.tabbar .tb')[3].click()`); await wait(1500); shot('3-more');
sh('adb shell input keyevent 4');
check('back closes the sheet', await until('return !document.querySelector(".modal")', 8));
await js(`document.querySelectorAll('.tabbar .tb')[1].click()`); await wait(1000); shot('4-transactions');
sh('adb shell input keyevent 4'); await wait(1000);
check('back goes to the dashboard', await js(`return document.querySelectorAll('.tabbar .tb')[0].classList.contains('on')`));
check('PDF, Excel and receipt reading are inside the app', await js(`return (await Promise.all(['vendor/pdf.min.js','vendor/exceljs.min.js','vendor/tesseract.min.js','vendor/core/tesseract-core-simd-lstm.wasm.js'].map(u=>fetch(u).then(async r=>r.ok&&(await r.text()).length>1e4&&!/^<!doctype/i.test(''))))).every(Boolean)`));
const insets = await js(`return getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top')`); console.log('top inset', insets);
// save a file: the share sheet must open
await js(`document.querySelectorAll('.tabbar .tb')[3].click();await new Promise(r=>setTimeout(r,600));[...document.querySelectorAll('.mg')].find(b=>b.querySelector('img[src*=bar-chart]')).click();await new Promise(r=>setTimeout(r,900));document.querySelectorAll('.noprint .btn')[1].click()`);
await wait(5000); shot('5-share-file');
const top = sh('adb shell dumpsys activity activities').match(/(topResumedActivity|mResumedActivity)[^\n]*/)[0]; check('exporting opens the share sheet', /chooser|resolver|intentresolver/i.test(top), top);
check('no errors in the app', errors.length === 0, errors.join('\n'));
console.log(sh('adb logcat -d -s Capacitor/Console:E AndroidRuntime:E').split('\n').slice(-15).join('\n'));
console.log('app warnings:', logs.slice(0, 10).join('\n') || 'none');
console.log('notification state', await js('return JSON.stringify({perm:await Capacitor.Plugins.LocalNotifications.checkPermissions(),page:document.body.innerText.slice(0,200)})'));
process.exit(bad ? 1 : 0);
