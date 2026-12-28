import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { guessIcon, PAGEICON, CATPICK } from '../src/icons.js';
const has = n => existsSync(new URL('../public/icons/3d/' + n + '.webp', import.meta.url));
test('every icon the app names has a file', () => {
  const names = new Set([...Object.values(PAGEICON), ...CATPICK]);
  const dir = new URL('../src/', import.meta.url);
  for (const f of readdirSync(dir).filter(f => f.endsWith('.jsx'))) for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/<Ico3 n="([^"]+)"|\b(?:icon|ic)[=:] ?["']([a-z0-9-]+)["']/g)) names.add(m[1] || m[2]);
  for (const m of readFileSync(new URL('icons.js', dir), 'utf8').matchAll(/\['([a-z-]+)', '/g)) names.add(m[1]);
  assert.deepEqual([...names].filter(n => !has(n)), []);
});
test('icons for names people type', () => {
  for (const [n, ic] of Object.entries({ 'جيم': 'gym', 'بنزين العربية': 'fuel-pump', 'القهوة': 'hot-beverage', 'إيجار': 'house', 'Car': 'automobile', 'Kids school': 'teddy-bear', 'عربية جديدة': 'automobile', 'Umrah': 'mosque', 'مصاريف المدرسة': 'graduation-cap', 'Phone': 'mobile-phone', 'سفر مصر': 'airplane' })) assert.equal(guessIcon(n), ic, n);
  for (const n of ['Healthcare', 'Carpet', 'Scatter', 'xyz', '', 'Teaspoon']) assert.notEqual(['automobile', 'cat-face', 'hot-beverage'].includes(guessIcon(n)), true, n);
});
