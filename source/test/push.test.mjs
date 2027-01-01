import test from 'node:test';
import assert from 'node:assert/strict';
import webpush from 'web-push';
import { remindersFor, handler } from '../functions/push-reminders.mjs';
import { dueReminders } from '../src/reminders.js';
const st = { lang: 'en', cur: 'AED', notify: true, startDay: 1, cats: [], budget: 100, plans: [{ id: 'p', name: 'Phone', n: 4, total: 400, first: '2026-12-10', every: 14, paid: {} }] };
test('the server works from the day on the person’s clock', () => {
  const ids = (day, seen = [], recs = []) => remindersFor({ st, day, seen }, recs).map(r => r.id);
  assert.deepEqual(ids('2026-12-09'), ['tabby:p:0:t']); assert.deepEqual(ids('2026-12-10'), ['tabby:p:0:d']); assert.deepEqual(ids('2026-12-10', ['tabby:p:0:d']), []); assert.deepEqual(ids('2026-12-08'), []);
  assert.ok(ids('2026-12-08', [], [{ id: 'x', type: 'expense', amount: 95, date: '2026-12-08', cat: 'Other' }]).some(i => i.startsWith('b90:2026-12')));
  assert.ok(!ids('2027-01-01', [], [{ id: 'x', type: 'expense', amount: 95, date: '2026-12-08', cat: 'Other' }]).some(i => i.startsWith('b90')));
});
test('same rules as the app', () => { assert.deepEqual(remindersFor({ st, day: '2026-12-10' }, []).map(r => r.id), dueReminders(st, [], undefined, undefined, '2026-12-10').map(r => r.id)); });
test('a whole run: sends once, drops dead phones, tries again when nothing arrived', async () => {
  const calls = [], sent = [], F = globalThis.fetch, S = webpush.sendNotification, L = console.log; console.log = () => { };
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'k'; process.env.VAPID_PRIVATE_KEY = 'v';
  const sub = endpoint => ({ endpoint, p256dh: 'p', auth: 'a' }), u = (id, ...s) => ({ id, st, day: '2026-12-10', seen: [], subs: s.map(sub) });
  globalThis.fetch = async (url, o = {}) => { const m = String(url).match(/rpc\/(\w+)/); if (m) calls.push([m[1], JSON.parse(o.body)]); return new Response(JSON.stringify(m && m[1] === 'push_batch' ? [u('A', 'good', 'dead'), u('B', 'down')] : m ? null : []), { status: 200 }); };
  webpush.sendNotification = async (s, body) => { if (s.endpoint === 'dead') throw Object.assign(new Error(), { statusCode: 410 }); if (s.endpoint === 'down') throw Object.assign(new Error(), { statusCode: 503 }); sent.push(JSON.parse(body)); };
  try { assert.equal((await handler()).body, 'ok'); } finally { globalThis.fetch = F; webpush.sendNotification = S; console.log = L; delete process.env.VAPID_PRIVATE_KEY; }
  assert.equal(sent.length, 1); assert.equal(sent[0].r[0].id, 'tabby:p:0:d');
  assert.deepEqual(calls.filter(c => c[0] === 'push_done').map(c => c[1]), [{ uid: 'A', ids: ['tabby:p:0:d'], gone: ['dead'] }]);
});
