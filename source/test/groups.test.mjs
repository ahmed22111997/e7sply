import test from 'node:test';
import assert from 'node:assert/strict';
import { balances, settleUp, spentIn, inviteCode } from '../src/groups.js';
const e = (paid_by, amount, among, kind = 'expense', date = '2026-12-05') => ({ paid_by, amount, among, kind, date });
test('equal split, nothing lost in rounding', () => {
  const b = balances([e('a', 100, ['a', 'b', 'c'])]); assert.equal(Math.round((b.a + b.b + b.c) * 100), 0); assert.ok(Math.abs(b.a - 66.66) < .02);
});
test('who owes whom, and settling clears it', () => {
  const x = [e('a', 300, ['a', 'b']), e('b', 100, ['a', 'b'])]; assert.deepEqual(settleUp(balances(x)), [{ from: 'b', to: 'a', amount: 100 }]);
  assert.deepEqual(settleUp(balances([...x, e('b', 100, ['a'], 'settle')])), []);
});
test('three people: few payments, all settled', () => { const x = [e('a', 90, ['a', 'b', 'c']), e('b', 30, ['a', 'b', 'c'])], p = settleUp(balances(x)); assert.ok(p.length <= 2); assert.deepEqual(settleUp(balances([...x, ...p.map(q => e(q.from, q.amount, [q.to], 'settle'))])), []); });
test('this month counts expenses only', () => { assert.equal(spentIn([e('a', 10, ['a']), e('a', 5, ['b'], 'settle'), e('a', 7, ['a'], 'expense', '2026-11-30')], '2026-12'), 10); });
test('invite code from a link or typed', () => { assert.equal(inviteCode('https://x.test/?join=ab12cd34ef'), 'AB12CD34EF'); assert.equal(inviteCode(' ab12-cd34 '), 'AB12CD34'); });
