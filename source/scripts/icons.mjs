// Builds the 3D icon set (Fluent Emoji 3D, MIT) and the app icons.
// Usage: node scripts/icons.mjs <folder with the downloaded *_3d.png files>
import sharp from 'sharp';
import { readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2];
if (!src) { console.error('pass the emoji folder'); process.exit(1); }
const out = 'public/icons/3d';
mkdirSync(out, { recursive: true });

for (const f of readdirSync(src).filter(f => f.endsWith('_3d.png'))) {
  const name = f.replace('_3d.png', '').replace(/_/g, '-');
  await sharp(join(src, f)).resize(96, 96).webp({ quality: 82, alphaQuality: 90 }).toFile(join(out, name + '.webp'));
}

// App icon: navy gradient tile + 3D money bag
const bg = size => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1B2E66"/><stop offset="1" stop-color="#0B1430"/></linearGradient>
  <radialGradient id="r" cx=".5" cy=".42" r=".5"><stop offset="0" stop-color="#E0982B" stop-opacity=".35"/><stop offset="1" stop-color="#E0982B" stop-opacity="0"/></radialGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#r)"/></svg>`);
const bag = join(src, 'money_bag_3d.png');
for (const [file, size, k] of [['icon-192.png', 192, .68], ['icon-512.png', 512, .68], ['icon-maskable-512.png', 512, .52], ['favicon-64.png', 64, .78]]) {
  const s = Math.round(size * k);
  const fg = await sharp(bag).resize(s, s).toBuffer();
  await sharp(bg(size)).composite([{ input: fg, gravity: 'center' }]).png({ compressionLevel: 9 }).toFile(join('public', file));
}
console.log('icons done');
