// The server's own access to the database (service key, only in Netlify's environment variables).
import { SITE as SITE0 } from '../site.mjs';
export const SUPABASE_URL = process.env.SUPABASE_URL || 'https://xttlmmpukazdyslmfmea.supabase.co';
export const SITE = process.env.SITE_URL || SITE0;
export async function rpc(name, args) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(name + ' ' + r.status + ': ' + text.slice(0, 200));
  return text ? JSON.parse(text) : null;
}
