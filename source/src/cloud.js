// Accounts and sync with Supabase. Each user's rows are protected by Row Level Security
// in the database (supabase/schema.sql), so this public key can only reach the signed-in
// user's own data.
// Only the two Supabase parts the app uses (sign-in and database), not the whole supabase-js
// bundle (live updates, file storage, edge functions): about 95 KB less to download on every visit.
import { AuthClient } from '@supabase/auth-js';
import { PostgrestClient } from '@supabase/postgrest-js';
import { syncSettings } from './merge.js';

const SUPABASE_URL = 'https://xttlmmpukazdyslmfmea.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Mzq1H96VdmNOk7kQqNxRfA_3sfIAumo'; // publishable key: meant to be in the app

const auth = new AuthClient({
  url: SUPABASE_URL + '/auth/v1',
  headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY },
  storageKey: 'sb-xttlmmpukazdyslmfmea-auth-token',   // same key supabase-js used: people stay signed in
  persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce',
});
// every database request carries the signed-in user's token, so Row Level Security knows who is asking
const authFetch = async (input, init = {}) => {
  const h = new Headers(init.headers);
  h.set('apikey', SUPABASE_KEY);
  if (!h.has('Authorization')) { const { data } = await auth.getSession(); if (data.session) h.set('Authorization', 'Bearer ' + data.session.access_token); }
  return fetch(input, { ...init, headers: h });
};
const rest = new PostgrestClient(SUPABASE_URL + '/rest/v1', { fetch: authFetch });
export const sb = { auth, from: t => rest.from(t), rpc: (fn, args) => rest.rpc(fn, args) };

// Fields that stay on this phone only (receipt images live in IndexedDB, not in the cloud).
const strip = r => { const { synced, hasReceipt, receipt, ...d } = r; return d; };
const PAGE = 1000;
const settingsStore = uid => ({
  async read() { const { data, error } = await sb.from('settings').select('data,updated_at').maybeSingle(); if (error) throw error; return data && { data: data.data, at: Number(data.updated_at) }; },
  async insert(v) { const { error } = await sb.from('settings').insert({ user_id: uid, data: v, updated_at: v.updatedAt }); if (error && error.code !== '23505') throw error; return !error; },   // 23505: another device was first
  async update(v, at) { const { data, error } = await sb.from('settings').update({ data: v, updated_at: v.updatedAt }).eq('user_id', uid).eq('updated_at', at).select('updated_at'); if (error) throw error; return data.length > 0; },
});

/**
 * One sync round: send what changed here, then fetch what changed on the server since `cursor`.
 * Returns { records, settings, cursor }. Pulls overlap by a minute so a row committed a little late
 * is never missed; duplicates are harmless because the newest updatedAt wins on both sides.
 * Settings are one JSON, so they are merged item by item instead (merge.js).
 */
export async function syncCloud({ uid, pending, settings, settingsDirty, settingsBase, settingsTried, onSettingsTry, cursor }) {
  for (let i = 0; i < pending.length; i += 500) {
    const rows = pending.slice(i, i + 500).map(r => ({ user_id: uid, id: r.id, data: strip(r), updated_at: r.updatedAt || Date.now(), deleted: !!r.deleted }));
    const { error } = await sb.from('transactions').upsert(rows, { onConflict: 'user_id,id' });
    if (error) throw error;
  }
  let since = cursor ? new Date(Date.parse(cursor) - 60e3).toISOString() : '1970-01-01T00:00:00Z', max = cursor || null;
  const records = [];
  for (;;) {
    const { data, error } = await sb.from('transactions').select('id,data,updated_at,deleted,server_at')
      .gt('server_at', since).order('server_at', { ascending: true }).limit(PAGE);
    if (error) throw error;
    for (const r of data) records.push({ ...r.data, id: r.id, updatedAt: Number(r.updated_at), deleted: r.deleted });
    if (data.length) { since = data[data.length - 1].server_at; if (!max || since > max) max = since; }
    if (data.length < PAGE) break;
  }
  const merged = await syncSettings(settingsStore(uid), { local: settings, base: settingsBase, dirty: settingsDirty, tried: settingsTried, onTry: onSettingsTry });
  return { records, settings: merged, cursor: max };
}

// Receipt photos: a private folder per account (see receipts.js). Plain requests, so the storage library is not needed.
const ST = SUPABASE_URL + '/storage/v1/object';
const asked = async (url, init) => { const r = await authFetch(ST + url, init); if (!r.ok) throw new Error('storage ' + r.status + ' ' + (await r.text()).slice(0, 120)); return r; };
export const photos = uid => ({
  put: (name, blob) => asked('/receipts/' + uid + '/' + name, { method: 'POST', headers: { 'x-upsert': 'true', 'content-type': 'image/jpeg', 'cache-control': 'max-age=3600' }, body: blob }),
  get: async name => { const r = await authFetch(ST + '/authenticated/receipts/' + uid + '/' + name, { cache: 'no-store' }); if (r.status === 400 || r.status === 404) return null; if (!r.ok) throw new Error('storage ' + r.status); return r.blob(); },
  remove: async names => { for (let i = 0; i < names.length; i += 100) await asked('/receipts', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: names.slice(i, i + 100).map(n => uid + '/' + n) }) }); },
  list: async () => { const r = await asked('/list/receipts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefix: uid, limit: 1000, offset: 0 }) }); return (await r.json()).map(x => x.name); },
});
/** Counts visits and sign-ups: a number per day, nothing about who. Once a day per device and kind. */
export const hit = k => { try { const d = new Date().toISOString().slice(0, 10), key = 'sw_hit_' + k; if (localStorage.getItem(key) === d) return; localStorage.setItem(key, d); } catch (e) { } Promise.resolve(rest.rpc('hit', { k })).catch(() => { }); };

// the photos are not in the database, so they go first
export const deleteAccount = async uid => { const p = photos(uid), names = await p.list().catch(() => []); if (names.length) await p.remove(names); const { error } = await sb.rpc('delete_my_account'); if (error) throw error; };

// Sign-in methods switched on in Supabase (Authentication → Sign In / Providers), e.g. { google: true }.
let provP;
export const providers = () => provP || (provP = fetch(SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: SUPABASE_KEY } })
  .then(r => r.json()).then(j => j.external || {}).catch(() => ({})));
// Google: Supabase sends the person to Google and back to this page with a code (PKCE); the auth client finishes the sign-in.
export const googleSignIn = () => auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/', queryParams: { prompt: 'select_account' } } });
