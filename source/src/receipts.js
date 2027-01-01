// Receipt photos in the account (only when "cloudRcp" is on in Settings). The photo itself lives in IndexedDB
// ('rcp:<id>') and in a private storage folder; the record carries `rcAt`, the time its photo was sent (0 = not in the account).
// Pure functions are tested in test/receipts.test.mjs.

export const fileName = id => String(id).replace(/[^\w-]/g, '_') + '.jpg';
// What to send and what to take out. A deleted record waits half a minute, so "Undo" still finds its photo.
export function receiptPlan(all, now = Date.now()) {
  return { up: all.filter(x => !x.deleted && x.hasReceipt && !x.rcAt), gone: all.filter(x => x.deleted && x.rcAt && now - x.updatedAt > 30e3) };
}
// Does this device show a photo for a record that came from the server? `l` is this device's copy, if any.
export const photoAfterPull = (s, l) => (s.rcAt ? true : !l ? false : s.rcAt === 0 && l.rcAt ? false : !!l.hasReceipt);

export const toBlob = url => { const b = atob(url.split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Blob([a], { type: 'image/jpeg' }); };
export const toUrl = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

/** The photo of a record: from this device, or from the account when this device has none or an older one. */
export async function loadPhoto(DB, files, x) {
  const here = (await DB.get('rcp:' + x.id)) || null;
  if (!x.rcAt || !files || (here && (await DB.get('rcv:' + x.id)) === x.rcAt)) return here;
  try { const b = await files.get(fileName(x.id)); if (!b) return here; const u = await toUrl(b); await DB.set('rcp:' + x.id, u); await DB.set('rcv:' + x.id, x.rcAt); return u; } catch (e) { return here; }
}
/** One round. Returns the records to save again (with their new rcAt). Stops quietly at the first failure; the next sync goes on. */
export async function sendPhotos(DB, files) {
  const plan = receiptPlan(await DB.all()), set = {};
  const take = (await DB.get('rcpDel')) || [];
  try {
    if (take.length) { await files.remove(take.map(fileName)); await DB.set('rcpDel', []); }
    for (const x of plan.up) {
      const u = await DB.get('rcp:' + x.id); if (!u || !/^data:image\/jpeg/.test(u)) continue;
      await files.put(fileName(x.id), toBlob(u)); const at = Date.now(); await DB.set('rcv:' + x.id, at); set[x.id] = at;
    }
    if (plan.gone.length) { await files.remove(plan.gone.map(x => fileName(x.id))); plan.gone.forEach(x => { set[x.id] = 0; }); }
  } catch (e) { console.warn('photos: ' + (e.message || e)); }
  const was = new Map([...plan.up, ...plan.gone].map(x => [x.id, x.rcAt || 0]));
  return (await DB.all()).filter(x => x.id in set && (x.rcAt || 0) === was.get(x.id)).map(x => ({ ...x, rcAt: set[x.id] }));   // as they are now: edits made meanwhile stay
}
