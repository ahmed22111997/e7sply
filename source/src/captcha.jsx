// Bot check on sign-up, sign-in and password reset (Cloudflare Turnstile, free). Usually invisible.
// Supabase checks the token once "Captcha protection" is switched on there. Until then, or if the
// script cannot load, requests go out without one, so nobody is locked out by this file alone.
import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { NATIVE, SITE } from './native.js';

const SITE_KEY = '0x4AAAAAAHACoktZMnr4ANWW';   // public site key from Cloudflare → Turnstile. Empty = off.
const TEST_KEY = '1x00000000000000000000AA';   // Cloudflare's published "always passes" key, for local testing
const KEY = location.hostname === 'localhost' ? TEST_KEY : SITE_KEY;   // the real key works only on the hostnames listed in Cloudflare
const LANGS = ['ar', 'en', 'ru', 'hi', 'tl'];   // the app's languages that Turnstile has too

let scriptP;
const load = () => scriptP || (scriptP = new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
  s.onload = () => (window.turnstile ? ok(window.turnstile) : no(new Error('turnstile'))); s.onerror = () => { s.remove(); scriptP = null; no(new Error('turnstile')); };
  document.head.appendChild(s);
}));

// ref.token(): a fresh one-time token, or undefined when there is none to be had.
export const Captcha = KEY ? forwardRef(function Captcha({ lang }, ref) {
  const box = useRef(), s = useRef({ token: null, wait: [], asking: false, dead: false, id: null, ts: null }).current;
  const settle = v => { s.token = v || null; const w = s.wait; s.wait = []; if (w.length) { s.token = null; w.forEach(f => f(v)); } };
  useEffect(() => {
    let on = true;
    if (NATIVE) {   // phone apps: the check runs in a small frame from the website (public/captcha-frame.html)
      const site = new URL(SITE).origin, f = document.createElement('iframe');
      f.src = SITE + 'captcha-frame.html?o=' + encodeURIComponent(location.origin) + '&lang=' + (LANGS.includes(lang) ? lang : 'auto') + '&theme=' + (document.querySelector('.dark') ? 'dark' : 'light');
      f.title = 'Security check'; f.style.cssText = 'border:0;width:100%;height:1px;display:block';
      const say = e => { if (e.source !== f.contentWindow || e.origin !== site || !e.data) return; const { sw, v } = e.data;
        if (sw === 'token') { s.dead = s.asking = false; f.style.height = '1px'; settle(v); } else if (sw === 'expired') s.token = null; else if (sw === 'ask') { s.asking = true; f.style.height = '70px'; } else if (sw === 'dead') { s.dead = true; settle(undefined); } };
      addEventListener('message', say); box.current.appendChild(f);
      s.ts = { reset: () => f.contentWindow && f.contentWindow.postMessage('reset', site), remove: () => { } }; s.id = 1;
      return () => { removeEventListener('message', say); settle(undefined); f.remove(); };
    }
    load().then(ts => {
      if (!on || !box.current) return;
      s.ts = ts;
      s.id = ts.render(box.current, {
        sitekey: KEY, appearance: 'interaction-only', size: 'flexible', language: LANGS.includes(lang) ? lang : 'auto',
        theme: document.querySelector('.dark') ? 'dark' : 'light',
        callback: tk => { s.dead = s.asking = false; settle(tk); },
        'expired-callback': () => { s.token = null; },
        'before-interactive-callback': () => { s.asking = true; },
        'error-callback': () => { s.dead = true; settle(undefined); return true; },
      });
    }).catch(() => { s.dead = true; settle(undefined); });
    return () => { on = false; settle(undefined); if (s.ts && s.id != null) try { s.ts.remove(s.id); } catch (e) {} };
  }, []);
  useImperativeHandle(ref, () => ({
    token: () => new Promise(ok => {
      if (s.token) { const t = s.token; s.token = null; return ok(t); }
      if (s.dead) return ok(undefined);
      s.wait.push(ok);
      // give up after 12 s, unless the person is being asked to tick the box
      const tick = left => setTimeout(() => { const i = s.wait.indexOf(ok); if (i < 0) return; if (left > 0 || s.asking) return tick(left - 1); s.wait.splice(i, 1); ok(undefined); }, 1000);
      tick(12);
    }),
    // tokens work once: get the next one ready after each request
    reset: () => { s.token = null; s.dead = s.asking = false; if (s.ts && s.id != null) try { s.ts.reset(s.id); } catch (e) {} },
  }), []);
  return <div ref={box} style={{ marginTop: 10 }} />;
}) : null;
