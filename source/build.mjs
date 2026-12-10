// Output goes to ../files, the folder Netlify publishes (keeps netlify/functions, netlify.toml and Code.gs there untouched).
// Build: precompiles JSX once (no Babel in the browser), bundles React + Chart.js + icons, hashes file names.
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, rmSync, mkdirSync, cpSync } from 'node:fs';
import { basename } from 'node:path';
const OUT = '../files';
rmSync(OUT + '/assets', { recursive: true, force: true });
rmSync(OUT + '/icons', { recursive: true, force: true });
const r = await esbuild.build({
  entryPoints: ['src/app.jsx'], bundle: true, minify: true, format: 'esm', target: ['es2019', 'safari13'],
  outdir: OUT + '/assets', entryNames: 'app-[hash]', assetNames: '[name]-[hash]', metafile: true,
  loader: { '.woff2': 'file', '.woff': 'file' }, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none', logLevel: 'warning',
});
const outs = Object.keys(r.metafile.outputs);
const js = outs.find(f => f.endsWith('.js')), css = outs.find(f => f.endsWith('.css'));
const rel = f => f.replace(/^\.\.\/files\//, '');
// preload the Arabic + Latin 400/600 subsets, the ones the first screen needs
const fonts = outs.filter(f => /ibm-plex-sans-arabic-(arabic|latin)-(400|600)-normal-.*\.woff2$/.test(f));
const preload = fonts.map(f => `<link rel="preload" href="${rel(f)}" as="font" type="font/woff2" crossorigin>`).join('\n');
let html = readFileSync('index.template.html', 'utf8').replace('%%JS%%', rel(js)).replace('%%CSS%%', rel(css)).replace('%%PRELOAD%%', preload);
writeFileSync(OUT + '/index.html', html);
cpSync('public', OUT, { recursive: true });
// stamp the service worker so each deploy gets a fresh cache
const sw = readFileSync('public/sw.js', 'utf8').replace(/const C = '[^']*'/, `const C = 'spendwise-${basename(js).replace(/^app-|\.js$/g, '')}'`);
writeFileSync(OUT + '/sw.js', sw);
for (const f of outs) console.log((r.metafile.outputs[f].bytes / 1024).toFixed(1).padStart(8) + ' KB  ' + f);
