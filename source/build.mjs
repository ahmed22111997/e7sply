import path from 'node:path';
// Output goes to ../files, the folder Netlify publishes (keeps netlify/functions, netlify.toml and Code.gs there untouched).
// Build: precompiles JSX once (no Babel in the browser), bundles React + Chart.js + icons, hashes file names.
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, rmSync, mkdirSync, cpSync } from 'node:fs';
import { basename } from 'node:path';
import { SITE } from './site.mjs';
import { writePages } from './pages.mjs';
const OUT = '../files';
rmSync(OUT + '/assets', { recursive: true, force: true });
rmSync(OUT + '/icons', { recursive: true, force: true });
const r = await esbuild.build({
  entryPoints: ['src/app.jsx'], bundle: true, minify: true, format: 'esm', target: ['es2019', 'safari13'],
  outdir: OUT + '/assets', entryNames: 'app-[hash]', chunkNames: 'chunk-[hash]', assetNames: '[name]-[hash]', metafile: true, splitting: true,
  loader: { '.woff2': 'file', '.woff': 'file' }, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none', logLevel: 'warning',
});
const outs = Object.keys(r.metafile.outputs);
// lazily loaded pages are entry points too, so match the app itself by name
const js = outs.find(f => r.metafile.outputs[f].entryPoint === 'src/app.jsx'), css = outs.find(f => f.endsWith('.css'));
if (!js || !css) throw new Error('main app bundle not found');
const rel = f => f.replace(/^\.\.\/files\//, '');
// preload the Arabic + Latin 400/600 subsets, the ones the first screen needs
const fonts = outs.filter(f => /ibm-plex-sans-arabic-(arabic|latin)-(400|600)-normal-.*\.woff2$/.test(f));
const preload = fonts.map(f => `<link rel="preload" href="${rel(f)}" as="font" type="font/woff2" crossorigin>`).join('\n');
let html = readFileSync('index.template.html', 'utf8').replace('%%JS%%', rel(js)).replace('%%CSS%%', rel(css)).replace('%%PRELOAD%%', preload).replaceAll('%%SITE%%', SITE);
writeFileSync(OUT + '/index.html', html);
cpSync('public', OUT, { recursive: true });
writePages(OUT);
// service worker: bundled (it shares the reminder logic with the app) and stamped so each deploy gets a fresh cache
await esbuild.build({
  entryPoints: ['src/sw.js'], bundle: true, minify: true, format: 'iife', target: ['es2019'], outfile: OUT + '/sw.js',
  define: { CACHE_NAME: JSON.stringify('spendwise-' + basename(js).replace(/^app-|\.js$/g, '')) }, legalComments: 'none', logLevel: 'warning',
});
// unicode-properties (used by pdfkit's font shaping) reads data.trie from disk next to its own file in Node,
// which a bundled function does not have; its browser loader has the same data built in, so use that one.
const embedUnicodeData = { name: 'embed-unicode-data', setup(b) {
  b.onResolve({ filter: /^#binary-trie$/ }, a => ({ path: path.join(path.dirname(a.importer), 'binaryTrie.browser.js') }));
} };
// Netlify functions: bundled with their dependencies (Anthropic SDK), so Netlify needs no npm install
await esbuild.build({
  entryPoints: ['functions/api.mjs', 'functions/invoice.mjs', 'functions/monthly-email.mjs', 'functions/push-reminders.mjs', 'functions/report-test.mjs'], bundle: true, platform: 'node', target: 'node18', format: 'cjs',
  outdir: OUT + '/netlify/functions', legalComments: 'none', logLevel: 'warning', loader: { '.ttf': 'binary', '.png': 'binary' }, plugins: [embedUnicodeData],
});
for (const f of outs) console.log((r.metafile.outputs[f].bytes / 1024).toFixed(1).padStart(8) + ' KB  ' + f);
