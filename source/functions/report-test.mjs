// Owner panel → "Send me a test": sends the signed-in admin their own summary for last month.
import { rpc, lastMonth, buildMail, fetchRows, sendEmail, missingEnv, SUPABASE_URL } from './report-email.mjs';

const json = (o, s = 200) => ({ statusCode: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(o) });

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json({ error: 'method' }, 405);
  const miss = missingEnv();
  if (miss.length) return json({ error: 'Netlify settings missing: ' + miss.join(', ') }, 500);
  const jwt = String(event.headers.authorization || event.headers.Authorization || '').replace(/^Bearer\s+/i, '');
  if (!jwt) return json({ error: 'sign in first' }, 401);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const ur = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { apikey: key, Authorization: 'Bearer ' + jwt } });
  if (!ur.ok) return json({ error: 'sign in again' }, 401);
  const user = await ur.json();
  const pr = await fetch(SUPABASE_URL + '/rest/v1/profiles?select=is_admin&id=eq.' + encodeURIComponent(user.id), { headers: { apikey: key, Authorization: 'Bearer ' + key } });
  const p = pr.ok ? await pr.json() : [];
  if (!p[0] || !p[0].is_admin) return json({ error: 'admins only' }, 403);
  try {
    const mon = lastMonth(), rows = await rpc('report_batch', { mon, lim: 1, only_user: user.id });
    if (!rows.length) return json({ error: 'no settings saved for this account yet' }, 404);
    rows[0].rows = await fetchRows(user.id, mon);
    await sendEmail(rows[0].email, await buildMail(rows[0], mon));
    return json({ ok: true, to: rows[0].email, month: mon });
  } catch (e) { return json({ error: e.message }, 502); }
};
