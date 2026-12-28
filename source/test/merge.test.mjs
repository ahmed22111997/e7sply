import test from 'node:test';
import assert from 'node:assert/strict';
import { merge3, syncSettings, eq } from '../src/merge.js';

const base = () => ({ updatedAt: 100, budget: 3000, lang: 'ar', cats: [{ n: 'Shopping', b: 200 }, { n: 'Other', b: 0 }], goals: [{ id: 'g', name: 'Trip', target: 5000, saved: 100 }], debts: [{ id: 'd', name: 'Ali', amount: 500, paid: 0, pays: [] }], wallets: [{ id: 'w', name: 'Cash' }], paydays: ['2026-11-25'] });
const with_ = (o, at) => ({ ...base(), ...o, updatedAt: at });

// a fake server row with the same "only if unchanged" update the real one uses
const server = v => ({ row: v && { data: v, at: v.updatedAt }, fail: 0,
  async read() { return this.row && structuredClone(this.row); },
  async insert(x) { if (this.row) return false; this.row = { data: structuredClone(x), at: x.updatedAt }; return true; },
  async update(x, at) { if (this.before) { const f = this.before; this.before = null; f(this); } if (this.row.at !== at) return false; this.row = { data: structuredClone(x), at: x.updatedAt }; if (this.fail-- > 0) throw new Error('answer lost'); return true; } });

test('a debt on one device and a goal on the other both survive', () => {
  const m = merge3(base(), with_({ debts: [{ id: 'n', name: 'Sara', amount: 50 }, ...base().debts] }, 200), with_({ goals: [...base().goals, { id: 'g2', name: 'Car', target: 9, saved: 0 }] }, 300));
  assert.deepEqual(m.debts.map(d => d.id).sort(), ['d', 'n']); assert.deepEqual(m.goals.map(g => g.id), ['g', 'g2']);
});
test('both devices add to the same list, and edit different categories', () => {
  const m = merge3(base(), with_({ wallets: [...base().wallets, { id: 'a' }], cats: [{ n: 'Shopping', b: 150 }, { n: 'Other', b: 0 }] }, 200), with_({ wallets: [...base().wallets, { id: 'b' }], cats: [{ n: 'Shopping', b: 200 }, { n: 'Other', b: 90 }] }, 300));
  assert.deepEqual(m.wallets.map(w => w.id).sort(), ['a', 'b', 'w']); assert.deepEqual(Object.fromEntries(m.cats.map(c => [c.n, c.b])), { Shopping: 150, Other: 90 });
});
test('deleting works, but a deleted item edited elsewhere is kept', () => {
  assert.equal(merge3(base(), with_({ wallets: [] }, 200), with_({ budget: 1 }, 300)).wallets.length, 0);
  assert.equal(merge3(base(), with_({ wallets: [] }, 300), with_({ wallets: [{ id: 'w', name: 'Bank' }] }, 200)).wallets[0].name, 'Bank');
});
test('the same field changed twice: the newest wins', () => {
  assert.equal(merge3(base(), with_({ budget: 1000 }, 200), with_({ budget: 2000 }, 300)).budget, 2000);
  assert.equal(merge3(base(), with_({ budget: 1000 }, 400), with_({ budget: 2000 }, 300)).budget, 1000);
});
test('money added on both devices adds up; the same leftover counts once', () => {
  const g = (saved, o) => ({ goals: [{ ...base().goals[0], saved }], ...o });
  assert.equal(merge3(base(), with_(g(150), 200), with_(g(180), 300)).goals[0].saved, 230);
  const f = { funded: { p: '2026-12', a: 300, g: 'g' } };
  assert.equal(merge3(base(), with_(g(400, f), 200), with_(g(400, f), 300)).goals[0].saved, 400);
  assert.equal(merge3(base(), with_(g(450, f), 200), with_(g(400, f), 300)).goals[0].saved, 450);
  const d = a => ({ debts: [{ ...base().debts[0], paid: a, pays: [{ a, d: 'x' }] }] });
  const m = merge3(base(), with_(d(200), 200), with_(d(300), 300)).debts[0];
  assert.equal(m.paid, 500); assert.equal(m.pays.length, 2); assert.equal(m.closed, true);
});
test('no shared version yet (first sync after the update): nothing is dropped', () => {
  const m = merge3(null, { updatedAt: 9, budget: 0, wallets: [{ id: 'a' }] }, { updatedAt: 5, budget: 3000, wallets: [{ id: 'b' }] });
  assert.equal(m.budget, 3000); assert.equal(m.wallets.length, 2);
});
test('key order from the database does not look like a change', () => { assert.ok(eq({ a: 1, b: { c: 2, d: undefined } }, { b: { c: 2 }, a: 1 })); });
test('two devices end up the same', async () => {
  const s = server(base());
  const A = with_({ wallets: [...base().wallets, { id: 'a' }] }, 200), B = with_({ wallets: [...base().wallets, { id: 'b' }] }, 150);
  await syncSettings(s, { local: A, base: base(), dirty: true });
  const b = await syncSettings(s, { local: B, base: base(), dirty: true });
  const a = await syncSettings(s, { local: A, base: A, dirty: false });
  assert.deepEqual(a, b); assert.equal(a.wallets.length, 3); assert.ok(b.updatedAt > 200);
});
test('another device saves between our read and write: merged again', async () => {
  const s = server(base()); s.before = x => { const v = with_({ budget: 777 }, 180); x.row = { data: v, at: 180 }; };
  const v = await syncSettings(s, { local: with_({ wallets: [] }, 200), base: base(), dirty: true });
  assert.equal(v.budget, 777); assert.equal(v.wallets.length, 0); assert.equal(s.row.data.budget, 777);
});
test('a lost answer does not add the money twice', async () => {
  const s = server(with_({ goals: [{ ...base().goals[0], saved: 120 }] }, 150)); s.fail = 1; let tried;
  const L = with_({ goals: [{ ...base().goals[0], saved: 150 }] }, 200), o = { base: base(), dirty: true, onTry: async v => { tried = v; } };
  await assert.rejects(syncSettings(s, { ...o, local: L }));
  assert.equal(s.row.data.goals[0].saved, 170);
  const v = await syncSettings(s, { ...o, local: L, tried });
  assert.equal(v.goals[0].saved, 170);
  const w = await syncSettings(s, { ...o, local: { ...L, budget: 5, updatedAt: 210 }, tried });
  assert.equal(w.goals[0].saved, 170); assert.equal(w.budget, 5);
});
