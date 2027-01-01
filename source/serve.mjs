// Local preview of ../files with fake APIs – for testing only, not deployed.
// Sign in with password "test". The invoice reader answers with a sample receipt;
// start with MOCK_AI=off to test the on-phone fallback instead.
import http from 'node:http';import { readFile } from 'node:fs/promises';import { extname, join, normalize } from 'node:path';
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff'};
const TOKEN='mock-token';let fails=0;
const body=q=>new Promise(r=>{let b='';q.on('data',c=>b+=c);q.on('end',()=>r(JSON.parse(b||'{}')))});
http.createServer(async(q,s)=>{
  if(q.url.startsWith('/.netlify/functions/')){const d=await body(q);s.setHeader('content-type','application/json');
    if(q.url.startsWith('/.netlify/functions/invoice')){
      if(process.env.MOCK_AI==='off')return s.end('{"error":"ai_off"}');
      if(d.token!==TOKEN)return s.end('{"error":"unauthorized"}');
      return s.end(JSON.stringify({ok:{store:'Lulu Hypermarket',items:'Rice, eggs, fish',amount:57.25,currency:'AED',date:'2026-12-09',category:'Groceries',payment:'Card',invoice_no:'INV-20431'}}))}
    if(d.fn==='login'){if(fails>=5)return s.end('{"error":"locked","retryIn":840}');if(d.pw!=='test'){fails++;return s.end('{"error":"unauthorized"}')}fails=0;return s.end(JSON.stringify({ok:{token:TOKEN,exp:Date.now()+30*864e5}}))}
    if(d.token!==TOKEN)return s.end('{"error":"unauthorized"}');
    return s.end(JSON.stringify({ok:d.fn==='sync'?{records:(d.args[0]||[]).map(r=>({...r})),settings:null}:true}))}
  let p=normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([\\/])+/,'')||'index.html';if(/\/$/.test(p))p+='index.html';
  try{const f=await readFile(join(import.meta.dirname,'..','files',p));s.setHeader('content-type',T[extname(p)]||'application/octet-stream');s.end(f)}catch{s.statusCode=404;s.end('nf')}
}).listen(5179,()=>console.log('http://localhost:5179'));
