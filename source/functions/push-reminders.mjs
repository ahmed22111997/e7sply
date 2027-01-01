// Scheduled every hour (netlify.toml). For accounts with reminders on whose clock shows 9 to 11 in the morning, works out
// what is due (the same rules as the app: src/reminders.js) and sends it to their phones and browsers, once a day.
// Needs in Netlify: SUPABASE_SERVICE_ROLE_KEY and VAPID_PRIVATE_KEY. Does nothing until they are set.
import webpush from 'web-push';
import { rpc, SUPABASE_URL, SITE } from './db.mjs';
import { dueReminders } from '../src/reminders.js';
import { addDays2 } from '../src/core.js';
import { moneyFmt } from '../src/currency.js';
import { CAT_AR } from '../src/catnames.js';
import { PUSH_KEY } from '../src/push-key.js';

const clean = e => String(e && e.message || e).slice(0, 200);
async function records(id, from) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY, out = [];
  for (let off = 0; off < 10000; off += 1000) {
    const q = new URLSearchParams({ select: 'id,data', user_id: 'eq.' + id, deleted: 'eq.false', 'data->>date': 'gte.' + from, order: 'id.asc', limit: '1000', offset: String(off) });
    const r = await fetch(SUPABASE_URL + '/rest/v1/transactions?' + q, { headers: { apikey: key, Authorization: 'Bearer ' + key } });
    if (!r.ok) throw new Error('transactions ' + r.status);
    const rows = await r.json(); rows.forEach(x => { const d = x.data || {}; if (typeof d.amount === 'number' && d.date) out.push({ ...d, id: x.id }); });
    if (rows.length < 1000) break;
  }
  return out;
}
export function remindersFor(u, recs) {
  const st = u.st || {}, seen = new Set(u.seen || []), f = moneyFmt(st.lang || 'en', st.cur || 'AED');
  return dueReminders(st, recs, c => (st.lang === 'ar' && CAT_AR[c]) || c, n => f.format(n || 0), u.day).filter(r => !seen.has(r.id)).slice(0, 5);
}
export const handler = async () => {
  const miss = ['SUPABASE_SERVICE_ROLE_KEY', 'VAPID_PRIVATE_KEY'].filter(k => !process.env[k]);
  if (miss.length) { console.log('push-reminders: not set up, missing ' + miss.join(', ')); return { statusCode: 200, body: 'not configured' }; }
  const vapidDetails = { subject: SITE, publicKey: PUSH_KEY, privateKey: process.env.VAPID_PRIVATE_KEY }, started = Date.now();
  const batch = await rpc('push_batch', { lim: 300 }); let sent = 0, failed = 0, done = 0;
  for (let i = 0; i < batch.length && Date.now() - started < 20000; i += 10) {   // stop before the 30 s limit; whoever is left is tried the next hour
    await Promise.all(batch.slice(i, i + 10).map(async u => {
      try {
        const list = remindersFor(u, await records(u.id, addDays2(u.day, -100))), gone = []; let ok = !list.length, retry = false;
        if (list.length) await Promise.all(u.subs.map(async s => {
          try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ lang: u.st.lang, r: list.map(({ id, title, body, url }) => ({ id, title, body: String(body).slice(0, 300), url })) }), { vapidDetails, TTL: 12 * 3600, urgency: 'normal', timeout: 8000 }); ok = true; sent++; }
          catch (e) { if (e.statusCode === 404 || e.statusCode === 410) gone.push(s.endpoint); else { retry = true; console.log('push failed: ' + (e.statusCode || clean(e))); } }
        }));
        if (!ok && retry) { failed++; return; }   // nothing arrived: try again next hour
        await rpc('push_done', { uid: u.id, ids: ok ? list.map(r => r.id) : [], gone }); done++;
      } catch (e) { failed++; console.log('push-reminders: one account failed: ' + clean(e)); }
    }));
  }
  console.log(`push-reminders: ${batch.length} accounts, ${done} done, ${sent} sent, ${failed} failed`);
  return { statusCode: 200, body: 'ok' };
};
