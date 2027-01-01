// Service worker: network-first with cache fallback (always fresh online, works offline),
// plus a background reminder check where the browser supports Periodic Background Sync
// (Chrome / Edge on Android with the app installed). Built by build.mjs into ../files/sw.js.
import { dueReminders } from './reminders.js';
import { moneyFmt } from './currency.js';
const C = CACHE_NAME; // replaced at build time with a name per deploy

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== 'sw-share').map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // "Share to SpendWise" from WhatsApp / the gallery: keep the file, then open the app, which reads it
  if (e.request.method === 'POST' && u.origin === self.location.origin && u.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData(), c = await caches.open('sw-share');
        const f = fd.get('file'), txt = [fd.get('title'), fd.get('text'), fd.get('url')].filter(Boolean).join(' ');
        if (f && f.size) await c.put('/shared-file', new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'shared') } }));
        else if (txt) await c.put('/shared-text', new Response(txt));
      } catch (x) {}
      return Response.redirect('./?shared=1', 303);
    })());
    return;
  }
  // Only this site's own files. Account data (Supabase, another origin) is never cached here.
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || u.pathname.startsWith('/.netlify/')) return;
  e.respondWith(
    fetch(e.request).then(r => { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./')))
  );
});

// Same IndexedDB the app uses ('spendwise': stores 'tx' and 'kv').
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('spendwise', 1); r.onupgradeneeded = () => { r.result.createObjectStore('tx', { keyPath: 'id' }); r.result.createObjectStore('kv', { keyPath: 'k' }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const req = q => new Promise((res, rej) => { q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
async function checkReminders() {
  const db = await idb();
  const kv = k => req(db.transaction('kv').objectStore('kv').get(k)).then(r => r && r.v);
  const st = await kv('st');
  if (!st || !st.notify || (await kv('pushOn'))) return;   // the server sends them
  const recs = await req(db.transaction('tx').objectStore('tx').getAll());
  const seen = new Set((await kv('seenRem')) || []);
  const fmt = moneyFmt(st.lang, st.cur || 'AED');
  const fresh = dueReminders(st, recs, c => c, n => fmt.format(n || 0)).filter(r => !seen.has(r.id));
  for (const r of fresh) {
    await self.registration.showNotification(r.title, { body: r.body, tag: r.id, data: { url: r.url || './' }, icon: 'icon-192.png', badge: 'favicon-64.png', lang: st.lang, dir: st.lang === 'ar' ? 'rtl' : 'ltr' });
    seen.add(r.id);
  }
  if (fresh.length) await req(db.transaction('kv', 'readwrite').objectStore('kv').put({ k: 'seenRem', v: [...seen].slice(-300) }));
}
// reminders from the server (functions/push-reminders.mjs)
self.addEventListener('push', e => e.waitUntil((async () => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  const list = Array.isArray(d.r) && d.r.length ? d.r : [{ id: 'sw', title: 'SpendWise', body: '' }];   // a push must always show something
  for (const r of list) await self.registration.showNotification(r.title, { body: r.body, tag: r.id, data: { url: r.url || './' }, icon: 'icon-192.png', badge: 'favicon-64.png', lang: d.lang, dir: d.lang === 'ar' ? 'rtl' : 'ltr' });
  try {
    const db = await idb(), s = db.transaction('kv', 'readwrite').objectStore('kv'), old = ((await req(s.get('seenRem'))) || {}).v || [];
    await req(s.put({ k: 'seenRem', v: [...new Set([...old, ...list.map(r => r.id)])].slice(-300) }));   // the app will not show them again
  } catch (x) {}
})()));
self.addEventListener('periodicsync', e => { if (e.tag === 'sw-reminders') e.waitUntil(checkReminders()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => ws.length ? (url === './' ? ws[0].focus() : ws[0].navigate(url).then(c => c && c.focus())) : self.clients.openWindow(url)));
});
