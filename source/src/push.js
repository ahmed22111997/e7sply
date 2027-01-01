// Reminders sent by the server (functions/push-reminders.mjs), so they arrive with the app closed: Android, computers,
// and iPhone when the app is on the home screen. Only for accounts; without one the browser's own check is used (sw.js).
import { PUSH_KEY } from './push-key.js';
import { sb } from './cloud.js';
export const canPush = () => 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
const same = (a, b) => { const x = new Uint8Array(a || []); return x.length === b.length && x.every((v, i) => v === b[i]); };
export async function pushOn(DB) {
  if (!canPush() || Notification.permission !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready, key = bytes(PUSH_KEY);
  let s = await reg.pushManager.getSubscription();
  if (s && !same(s.options && s.options.applicationServerKey, key)) { await s.unsubscribe(); s = null; }
  if (!s) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const j = s.toJSON();
  const { error } = await sb.rpc('push_save', { ep: j.endpoint, k: j.keys.p256dh, a: j.keys.auth, zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dubai' });
  await DB.set('pushOn', !error);
  if (error) throw error;
  return true;
}
export async function pushOff(DB) {
  await DB.set('pushOn', false);
  if (!canPush()) return;
  const reg = await navigator.serviceWorker.getRegistration(), s = reg && await reg.pushManager.getSubscription(); if (!s) return;
  await Promise.resolve(sb.rpc('push_drop', { ep: s.endpoint })).catch(() => { });
  await s.unsubscribe();
}
