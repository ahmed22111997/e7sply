import test from 'node:test';
import assert from 'node:assert/strict';
import { receiptPlan, photoAfterPull, sendPhotos, loadPhoto, fileName } from '../src/receipts.js';
const P = 'data:image/jpeg;base64,AAAA';
globalThis.FileReader = class { readAsDataURL(b) { b.arrayBuffer().then(a => { this.result = 'data:image/jpeg;base64,' + Buffer.from(a).toString('base64'); this.onload(); }); } };
const db = (recs, kv = {}) => ({ recs, kv, all: async () => structuredClone(recs), get: async k => kv[k], set: async (k, v) => { kv[k] = v; } });
const box = () => ({ f: new Map(), put(n, b) { if (this.bad) throw new Error('offline'); this.f.set(n, b); }, async get(n) { return this.f.get(n) || null; }, async remove(a) { a.forEach(n => this.f.delete(n)); } });
test('which photos go up and which come out', () => {
  const p = receiptPlan([{ id: 'a', hasReceipt: true }, { id: 'b', hasReceipt: true, rcAt: 5 }, { id: 'c', deleted: true, rcAt: 5, updatedAt: 0 }, { id: 'd', deleted: true, rcAt: 5, updatedAt: 99e3 }, { id: 'e' }], 100e3);
  assert.deepEqual(p.up.map(x => x.id), ['a']); assert.deepEqual(p.gone.map(x => x.id), ['c']);
});
test('a photo reaches the second phone, a new version replaces it, a removed one goes', async () => {
  const B = box(), A = db([{ id: 'x:1', hasReceipt: true, updatedAt: 1 }], { 'rcp:x:1': P });
  const [r] = await sendPhotos(A, B); assert.ok(r.rcAt > 0); assert.ok(B.f.has('x_1.jpg'));
  const C = db([]); assert.equal(photoAfterPull(r, undefined), true); assert.equal(await loadPhoto(C, B, r), P); assert.equal(await loadPhoto(C, null, r), P);
  B.f.set(fileName(r.id), new Blob([new Uint8Array([1, 2, 3])])); assert.notEqual(await loadPhoto(C, B, { ...r, rcAt: r.rcAt + 5 }), P);
  assert.equal(photoAfterPull({ rcAt: 0 }, { rcAt: 9, hasReceipt: true }), false); assert.equal(photoAfterPull({}, { hasReceipt: true }), true);
});
test('a record edited while its photo is sent keeps the edit', async () => {
  const B = box(), A = db([{ id: 'a', hasReceipt: true, name: 'old', updatedAt: 1 }], { 'rcp:a': P }); const put = B.put; B.put = function (...z) { A.recs[0].name = 'new'; return put.apply(this, z); };
  const [r] = await sendPhotos(A, B); assert.equal(r.name, 'new'); assert.ok(r.rcAt);
});
test('offline: nothing is marked as sent', async () => { const B = box(); B.bad = true; const w = console.warn; console.warn = () => { }; assert.deepEqual(await sendPhotos(db([{ id: 'a', hasReceipt: true }], { 'rcp:a': P }), B), []); console.warn = w; });
