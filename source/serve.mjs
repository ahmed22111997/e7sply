// Local preview of ../files with a fake sync API (password "test") – for testing only, not deployed.
import http from 'node:http';import { readFile } from 'node:fs/promises';import { extname, join, normalize } from 'node:path';
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff'};
http.createServer(async(q,s)=>{
  if(q.url.startsWith('/.netlify/functions/api')){let b='';q.on('data',c=>b+=c);q.on('end',()=>{const d=JSON.parse(b||'{}');s.setHeader('content-type','application/json');
    if(d.pw!=='test')return s.end('{"error":"unauthorized"}');s.end(JSON.stringify({ok:d.fn==='sync'?{records:(d.args[0]||[]).map(r=>({...r})),settings:null}:true}))});return}
  let p=normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([\\/])+/,'')||'index.html';
  try{const f=await readFile(join(import.meta.dirname,'..','files',p));s.setHeader('content-type',T[extname(p)]||'application/octet-stream');s.end(f)}catch{s.statusCode=404;s.end('nf')}
}).listen(5179,()=>console.log('http://localhost:5179'));
