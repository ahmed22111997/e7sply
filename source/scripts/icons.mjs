// Builds the 3D icon set (Fluent Emoji 3D, MIT) and the app icons.
// Usage: npm pack @lobehub/fluent-emoji-3d, unpack it, then: node scripts/icons.mjs <its assets folder>
import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2];
if (!src) { console.error('pass the emoji folder'); process.exit(1); }
const out = 'public/icons/3d';
mkdirSync(out, { recursive: true });

// scripts/icons.json: our name -> emoji code. To add an icon, add a line there and run this again.
const list = JSON.parse(readFileSync(new URL('icons.json', import.meta.url), 'utf8'));
for (const [name, code] of Object.entries(list)) await sharp(join(src, code + '.webp')).resize(160, 160).webp({ quality: 84, alphaQuality: 92 }).toFile(join(out, name + '.webp'));

// Home screen icon: navy gradient tile + 3D money bag (phones need a filled square)
const bg = size => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1B2E66"/><stop offset="1" stop-color="#0B1430"/></linearGradient>
  <radialGradient id="r" cx=".5" cy=".42" r=".5"><stop offset="0" stop-color="#E0982B" stop-opacity=".35"/><stop offset="1" stop-color="#E0982B" stop-opacity="0"/></radialGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#r)"/></svg>`);
const bag = join(src, '1f4b0.webp');
for (const [file, size, k] of [['icon-192.png', 192, .9], ['icon-512.png', 512, .9], ['icon-maskable-512.png', 512, .76]]) {
  const s = Math.round(size * k);
  const fg = await sharp(bag).resize(s, s).toBuffer();
  await sharp(bg(size)).composite([{ input: fg, gravity: 'center' }]).png({ compressionLevel: 9 }).toFile(join('public', file));
}
// The logo inside the app, in emails, PDFs and the browser tab: the bag alone, no tile
for (const [file, size] of [['logo.png', 192], ['favicon-64.png', 64]])
  await sharp(await sharp(bag).trim().toBuffer()).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9, palette: true, quality: 95 }).toFile(join('public', file));
console.log('icons done');
