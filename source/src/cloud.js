// Accounts and sync with Supabase. Each user's rows are protected by Row Level Security
// in the database (supabase/schema.sql), so this public key can only reach the signed-in
// user's own data.
// Only the two Supabase parts the app uses (sign-in and database), not the whole supabase-js
// bundle (live updates, file storage, edge functions): about 95 KB less to download on every visit.
import { AuthClient } from '@supabase/auth-js';
import { PostgrestClient } from '@supabase/postgrest-js';
import { syncSettings } from './merge.js';
import { NATIVE, AUTH_BACK, isApple, openUrl } from './native.js';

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

export const deleteAccount = async () => { const { error } = await sb.rpc('delete_my_account'); if (error) throw error; };

// Sign-in methods switched on in Supabase (Authentication → Sign In / Providers), e.g. { google: true }.
let provP;
export const providers = () => provP || (provP = fetch(SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: SUPABASE_KEY } })
  .then(r => r.json()).then(j => j.external || {})
  .then(p => (NATIVE && isApple() ? { ...p, google: false } : p)).catch(() => ({})));   // App Store rule 4.8: Google sign-in needs "Sign in with Apple" (or similar) next to it
// Google: Supabase sends the person to Google and back to this page with a code (PKCE); the auth client finishes the sign-in.
export const authBack = () => (NATIVE ? AUTH_BACK : location.origin + '/');
export const googleSignIn = async () => {
  const r = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: authBack(), skipBrowserRedirect: NATIVE, queryParams: { prompt: 'select_account' } } });
  if (NATIVE && !r.error) await openUrl(r.data.url);   // Google refuses to sign in inside an app's own web view
  return r;
};
