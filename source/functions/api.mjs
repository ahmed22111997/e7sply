// Proxy to the Google Apps Script backend (Code.gs is unchanged).
import { authOn, checkPassword, makeToken, checkToken, clientIp, lockedFor, noteFail, clearFails, wait, json } from './auth.mjs';

const FNS = ['sync', 'setAutoReport', 'setWeeklyEmail', 'sendWeeklyReport', 'saveReceipt', 'getReceipt'];

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method not allowed' };
  let body; try { body = JSON.parse(event.body || '{}'); } catch { return json({ error: 'bad json' }, 400); }

  if (body.fn === 'login') {
    if (!authOn()) return json({ ok: makeToken() });
    const ip = clientIp(event), lock = lockedFor(ip);
    if (lock) return json({ error: 'locked', retryIn: lock });
    if (!checkPassword(body.pw)) { noteFail(ip); await wait(1000); return json({ error: 'unauthorized' }); }
    clearFails(ip);
    return json({ ok: makeToken() });
  }

  if (!FNS.includes(body.fn)) return json({ error: 'bad function' }, 400);
  if (!checkToken(body.token)) return json({ error: 'unauthorized' });
  if (!process.env.APPS_SCRIPT_URL || !process.env.API_KEY) return json({ error: 'Netlify env vars APPS_SCRIPT_URL / API_KEY missing' });
  try {
    const r = await fetch(process.env.APPS_SCRIPT_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: body.fn, args: body.args, key: process.env.API_KEY }), redirect: 'follow',
    });
    const text = await r.text(); let out = text;
    try { JSON.parse(text); } catch { out = JSON.stringify({ error: 'Apps Script returned non-JSON (HTTP ' + r.status + '): ' + (text.slice(0, 150) || 'empty') }); }
    return { statusCode: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: out };
  } catch (e) { return json({ error: String(e) }, 502); }
};
