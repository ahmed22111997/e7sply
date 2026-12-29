// The Android and iPhone apps (Capacitor). They run this same code from files inside the app; what a phone app
// does differently from a web page is here. NATIVE_BUILD is set by build.mjs: the website build drops all of this.
export const NATIVE = NATIVE_BUILD;
export const SITE = 'https://e7sply.netlify.app/';
export const APP_ID = 'com.e7sply.spendwise';
export const AUTH_BACK = APP_ID + '://auth';   // Google and the links in emails come back to the app here (allowed in Supabase → Authentication → URL Configuration)
export const isApple = () => /iphone|ipad|ipod|macintosh/i.test(navigator.userAgent);

const toB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

/** Give the person a file. Website: a download. App: the phone's share sheet (save to Files, WhatsApp, email...). */
export async function saveFile(blob, name) {
  if (NATIVE_BUILD) {
    const [{ Filesystem }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const { uri } = await Filesystem.writeFile({ path: name, data: await toB64(blob), directory: 'CACHE' });
    try { await Share.share({ title: name, files: [uri] }); } catch (e) { if (!/cancel/i.test(String(e && e.message))) throw e; }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/** Share a link. false = this browser can't. */
export async function shareLink(d) {
  if (NATIVE_BUILD) { const { Share } = await import('@capacitor/share'); try { await Share.share(d); } catch (e) { } return true; }
  if (!navigator.share) return false;
  try { await navigator.share(d); } catch (e) { }
  return true;
}
export async function openUrl(url) {
  if (NATIVE_BUILD) { const { Browser } = await import('@capacitor/browser'); return Browser.open({ url }); }
  window.open(url, '_blank', 'noopener');
}

/* fingerprint / face */
export async function bioReady() {
  if (NATIVE_BUILD) { const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth'); return (await BiometricAuth.checkBiometry()).isAvailable; }
  return false;
}
export async function bioAsk(reason, cancelTitle) {
  if (NATIVE_BUILD) { const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth'); await BiometricAuth.authenticate({ reason, cancelTitle, androidTitle: 'SpendWise', allowDeviceCredential: false }); return true; }
  return false;
}

/* start-up: links back into the app, Android's back button, links that leave the app, notification taps */
export async function initNative({ onAuth, onBack, onNotif }) {
  if (NATIVE_BUILD) {
    const [{ App }, { Browser }, { LocalNotifications }] = await Promise.all([import('@capacitor/app'), import('@capacitor/browser'), import('@capacitor/local-notifications')]);
    const seen = new Set();
    const link = url => { if (!url || !url.startsWith(AUTH_BACK) || seen.has(url)) return; seen.add(url); if (isApple()) Browser.close().catch(() => { }); const u = new URL(url); onAuth(u.searchParams.get('code'), u.searchParams.get('error_description') || new URLSearchParams(u.hash.slice(1)).get('error_description')); };
    App.addListener('appUrlOpen', e => link(e.url));
    App.getLaunchUrl().then(r => link(r && r.url));
    App.addListener('backButton', () => { if (!onBack()) App.minimizeApp(); });
    LocalNotifications.addListener('localNotificationActionPerformed', e => onNotif((e.notification.extra || {}).url || ''));
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      const h = a.getAttribute('href'); if (/^(mailto|tel|#)/.test(h)) return;
      e.preventDefault(); openUrl(new URL(h, SITE).href);
    });
  }
}
export async function hideSplash() { if (NATIVE_BUILD) { const { SplashScreen } = await import('@capacitor/splash-screen'); SplashScreen.hide(); } }
/** The top bar of the app is always navy; the bar at the bottom follows the theme. */
export async function systemBars(dark) {
  if (NATIVE_BUILD) { const { SystemBars } = await import('@capacitor/core'); try { await SystemBars.setStyle({ style: 'DARK', bar: 'StatusBar' }); await SystemBars.setStyle({ style: dark ? 'DARK' : 'LIGHT', bar: 'NavigationBar' }); } catch (e) { } }
}

/* reminders: handed to the phone ahead of time, so they arrive with the app closed and without internet */
export async function askNotif() {
  if (NATIVE_BUILD) { const { LocalNotifications } = await import('@capacitor/local-notifications'); return (await LocalNotifications.requestPermissions()).display === 'granted'; }
  return false;
}
const num = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h % 2147483646 + 1; };
let chain = Promise.resolve();
/** plan = planReminders(...) from reminders.js, or null when reminders are off. DB remembers what was handed over. */
export const setReminders = (DB, plan) => (chain = chain.then(() => apply(DB, plan)).catch(e => console.warn(e)));
async function apply(DB, plan) {
  if (NATIVE_BUILD) {
    const { LocalNotifications: LN } = await import('@capacitor/local-notifications');
    const old = await LN.getPending(); if (old.notifications.length) await LN.cancel({ notifications: old.notifications.map(x => ({ id: x.id })) });
    if (!plan || (await LN.checkPermissions()).display !== 'granted') { await DB.set('natSched', []); return; }
    const now = Date.now(), seen = new Set((await DB.get('seenRem')) || []);
    for (const x of (await DB.get('natSched')) || []) if (x.at <= now) seen.add(x.id);   // the phone has shown these already
    const list = plan.filter(r => !seen.has(r.id)), later = list.filter(r => r.at > now).slice(0, 50), due = list.filter(r => r.at <= now);   // iOS keeps at most 64
    const make = r => ({ id: num(r.id), title: r.title, body: r.body, extra: { url: r.url || '' }, smallIcon: 'ic_stat_spendwise', iconColor: '#E0982B', isExactNotification: false });   // to the second is not needed; asking for it opens a settings screen
    if (due.length || later.length) await LN.schedule({ notifications: [...due.map(make), ...later.map(r => ({ ...make(r), schedule: { at: new Date(r.at), allowWhileIdle: true } }))] });
    for (const r of due) seen.add(r.id);
    await DB.set('natSched', later.map(r => ({ id: r.id, at: r.at })));
    await DB.set('seenRem', [...seen].slice(-300));
  }
}
