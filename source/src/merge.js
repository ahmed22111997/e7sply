// Settings sync between devices. All settings (budget, debts, wallets, goals, plans...) are one JSON per account,
// so "the newest copy wins" used to drop what another device had added. Now both copies are merged against the last
// version this device shared with the server (`base`). Pure functions (tested in test/merge.test.mjs).

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const empty = v => v === undefined || v === null || v === '' || v === 0 || v === false || (Array.isArray(v) && !v.length);
// Same content? Ignores key order (Postgres reorders JSON keys) and undefined values.
export function eq(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => eq(x, b[i]));
  if (!isObj(a) || !isObj(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => eq(a[k], b[k]));
}
const same = (a, b) => eq({ ...a, updatedAt: 0 }, { ...b, updatedAt: 0 });
const r2 = n => Math.round(n * 100) / 100;

const WHOLE = new Set(['carry', 'funded', 'savePlan']);   // values that only make sense together: never mix two versions
const keyOf = x => (isObj(x) ? (x.id !== undefined ? 'i' + x.id : x.n !== undefined && !('rate' in x) ? 'n' + x.n : null) : typeof x === 'string' ? 's' + x : null);
const keyed = l => l.every(x => keyOf(x) !== null) && new Set(l.map(keyOf)).size === l.length;

// known: is `b` really what both sides started from? Without it nothing counts as deleted.
function val(b, m, t, mine, known, k) {
  if (eq(m, t)) return m;
  if (known ? eq(m, b) : m === undefined) return t;
  if (known ? eq(t, b) : t === undefined) return m;
  if (!known && empty(m) !== empty(t)) return empty(m) ? t : m;
  if (WHOLE.has(k)) return m && t && m.p !== t.p ? ((m.p || '') > (t.p || '') ? m : t) : mine ? m : t;
  if (isObj(m) && isObj(t)) return obj(isObj(b) ? b : {}, m, t, mine, known);
  if (Array.isArray(m) && Array.isArray(t)) { const l = Array.isArray(b) ? b : []; if (keyed(m) && keyed(t) && keyed(l)) return list(l, m, t, mine, known); }
  if (known && m === undefined) return t;   // deleted on one side, edited on the other: keep the edit
  if (known && t === undefined) return m;
  return mine ? m : t;
}
function obj(b, m, t, mine, known) {
  const out = {};
  for (const k of new Set([...Object.keys(mine ? m : t), ...Object.keys(mine ? t : m)])) { const v = val(b[k], m[k], t[k], mine, known, k); if (v !== undefined) out[k] = v; }
  return out;
}
function list(b, m, t, mine, known) {
  const map = l => new Map(l.map(x => [keyOf(x), x])), B = map(b), M = map(m), T = map(t), out = [];
  for (const k of new Set([...(mine ? M : T).keys(), ...(mine ? T : M).keys()])) { const v = val(B.get(k), M.get(k), T.get(k), mine, known); if (v !== undefined) out.push(v); }
  return out;
}

export function merge3(base, mine, theirs) {
  const known = !!base, b = base || {}, newer = (mine.updatedAt || 0) >= (theirs.updatedAt || 0);
  const out = obj(b, mine, theirs, newer, known);
  out.updatedAt = Math.max(mine.updatedAt || 0, theirs.updatedAt || 0);
  if (!known) return out;
  // Money added on both devices adds up (one version would lose a payment). The same change on both sides counts once.
  const find = (s, l, id) => (s[l] || []).find(x => x.id === id);
  const both = (l, f, fn) => { if (out[l]) out[l] = out[l].map(x => { const o = find(b, l, x.id), m = find(mine, l, x.id), t = find(theirs, l, x.id);
    if (!o || !m || !t) return x; const v = s => +s[f] || 0; return v(m) !== v(o) && v(t) !== v(o) && v(m) !== v(t) ? fn(x, o, m, t, v(m) + v(t) - v(o)) : x; }); };
  const fm = mine.funded, ft = theirs.funded, twice = fm && ft && fm.p === ft.p && fm.g === ft.g && !(b.funded && b.funded.p === fm.p) ? fm.g : null;
  both('goals', 'saved', (x, o, m, t, n) => ({ ...x, saved: r2(Math.max(0, n - (twice === x.id ? Math.min(+fm.a || 0, +ft.a || 0) : 0))) }));   // both devices moved last month's leftover
  both('debts', 'paid', (x, o, m, t, n) => { const k = (o.pays || []).length, paid = r2(Math.min(+x.amount || 0, Math.max(0, n)));
    return { ...x, paid, pays: [...(o.pays || []), ...(m.pays || []).slice(k), ...(t.pays || []).slice(k)], closed: paid >= (+x.amount || 0) }; });
  return out;
}

/**
 * One settings round. store: { read() -> {data, at} | null, insert(v) -> bool, update(v, expectedAt) -> bool }.
 * update() only succeeds if the row is still the one we read; otherwise read again and merge again.
 * `tried` = { from, v } is the last version sent and the local copy it came from: if the answer to that request got lost,
 * the server's copy already holds our changes, and only what changed here since then is added.
 */
export async function syncSettings(store, { local, base, dirty, tried, onTry = async () => {} }) {
  for (let i = 0; i < 5; i++) {
    const row = await store.read(), remote = row && { ...row.data, updatedAt: row.at };
    if (!local || !dirty) return remote;
    if (!remote) { const v = { ...local, updatedAt: local.updatedAt || Date.now() }; await onTry({ from: local, v }); if (await store.insert(v)) return v; continue; }
    const mineAlready = tried && !(base && same(remote, base)) && same(remote, tried.v);
    const v = base && same(remote, base) ? { ...local } : merge3(mineAlready ? tried.from : base, local, remote);
    if (same(v, remote)) return remote;
    v.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt + 1);
    await onTry({ from: local, v });
    if (await store.update(v, remote.updatedAt)) return v;
  }
  throw new Error('settings changed too often, will retry');
}
