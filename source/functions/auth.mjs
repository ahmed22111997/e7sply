// Shared sign-in helpers for the Netlify functions.
// The phone never stores the password: /api "login" checks it once and returns a signed token
// that expires after TOKEN_DAYS. Changing APP_PASSWORD (or TOKEN_SECRET) signs every device out.
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

export const TOKEN_DAYS = 30;
const secret = () => process.env.TOKEN_SECRET ||
  createHash('sha256').update('spendwise|' + (process.env.APP_PASSWORD || '') + '|' + (process.env.API_KEY || '')).digest('hex');
const b64 = s => Buffer.from(s).toString('base64url');
const sign = p => createHmac('sha256', secret()).update(p).digest('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export const authOn = () => !!process.env.APP_PASSWORD;
export const checkPassword = pw => same(createHash('sha256').update(String(pw || '')).digest(), createHash('sha256').update(process.env.APP_PASSWORD || '').digest());
export const makeToken = () => { const exp = Date.now() + TOKEN_DAYS * 864e5; const p = b64(JSON.stringify({ exp })); return { token: p + '.' + sign(p), exp }; };
export const checkToken = t => {
  if (!authOn()) return true;
  const [p, s] = String(t || '').split('.');
  if (!p || !s || !same(s, sign(p))) return false;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()).exp > Date.now(); } catch { return false; }
};

// Wrong-password limit: 5 misses per address, then a 15-minute lock.
// Kept in the function's memory, so a cold start resets it; every miss also waits ~1 s,
// which on its own caps guessing at a few attempts per second per instance.
const fails = new Map();
const LIMIT = 5, LOCK_MS = 15 * 60e3;
export const clientIp = ev => ev.headers['x-nf-client-connection-ip'] || (ev.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
export const lockedFor = ip => { const f = fails.get(ip); return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0; };
export const noteFail = ip => {
  const now = Date.now(), f = fails.get(ip) || { n: 0, until: 0, first: now };
  if (now - f.first > LOCK_MS) { f.n = 0; f.first = now; }
  f.n++; if (f.n >= LIMIT) { f.until = now + LOCK_MS; f.n = 0; f.first = now; }
  fails.set(ip, f);
};
export const clearFails = ip => fails.delete(ip);
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const json = (body, statusCode = 200) => ({ statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) });
