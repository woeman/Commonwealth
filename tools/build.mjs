// Bundles src/main.js + src/styles/*.css into ONE offline HTML file: dist/commonwealth.html
// Usage: node tools/build.mjs [--dev] [--no-embed]
//   Artwork and fonts declared in src/assets/manifest.js are embedded as data URIs (they are already
//   compressed: WebP / WOFF2). --no-embed writes dist/commonwealth-lean.html that loads them from a
//   sibling assets/ folder instead; either way a missing file falls back gracefully.
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const noEmbed = process.argv.includes('--no-embed');
// CW_ASSETS_EXTRA=dir: look for each declared file in dir first (art review builds with a candidate
// delivery, without copying it into assets/). CW_OUT=path: write the build somewhere else.
const extraAssets = process.env.CW_ASSETS_EXTRA ? resolve(process.env.CW_ASSETS_EXTRA) : null;
const out = process.env.CW_OUT ? resolve(process.env.CW_OUT) : join(root, 'dist', noEmbed ? 'commonwealth-lean.html' : 'commonwealth.html');
const { ASSETS } = await import(pathToFileURL(join(root, 'src', 'assets', 'manifest.js')).href);
const MIME = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2' };

function collectAssets() {
  const present = [], missing = [], awaited = [], data = {};
  let bytes = 0;
  for (const a of ASSETS) {
    const cand = extraAssets && join(extraAssets, a.file);
    const f = cand && existsSync(cand) ? cand : join(root, 'assets', a.file);
    if (!existsSync(f)) { (a.awaited ? awaited : missing).push(a.id); continue; }
    present.push(a.id);
    if (noEmbed && a.kind !== 'font') continue;
    const buf = readFileSync(f);
    bytes += buf.length;
    data[a.id] = `data:${MIME[a.file.split('.').pop().toLowerCase()] || 'application/octet-stream'};base64,${buf.toString('base64')}`;
  }
  return { present, missing, awaited, data, bytes };
}

// Optional content modules: if one is missing, the build substitutes an empty stub and warns.
const OPTIONAL = {
  'content/missions.js': 'export const MISSIONS=[];export const CAMPAIGN=[];export const REFERENCE_SOLUTIONS={};',
  'content/lessons.js': 'export const LESSONS=[];',
  'content/presets.js': 'export const LESSON_PRESETS=[];',
  'content/questions.js': 'export const QUESTIONS=[];export const CONCEPTS={};',
  'content/transmission.js': 'export const CHAINS=[];export function chainFor(){return [];}',
  'content/encyclopaedia.js': 'export const ENCYCLOPAEDIA=[];',
  'content/glossary.js': 'export const GLOSSARY=[];export const LANGUAGES=[];',
  'content/advisers.js': 'export const ADVISERS=[];export function adviserBriefing(){return [];}',
  'content/philosophies.js': 'export const PHILOSOPHIES=[];',
  'content/historical.js': 'export const HISTORICAL=[];',
  'edu/reflection.js': 'export function reflectionQuestions(){return [];}export function revisionTopics(){return [];}',
  'edu/objectives.js': 'export function evaluateObjectives(){return [];}export function economicPerformance(){return {};}export function allObjectivesMet(){return false;}export function missionHistory(h){return h;}',
  'engine/ext/index.js': 'export const EXTENSIONS=[];',
  'engine/ext/politics.js': 'export function proposeBill(){return null;}',
  'data/states.js': 'export const STATES=[];',
  'ui/command.js': 'export function register(){}',
  'ui/lecturer.js': 'export function register(){}',
  'ui/lab.js': 'export function register(){}',
  'ui/practice.js': 'export function register(){}',
};
const stubbed = [];
const stubPlugin = {
  name: 'optional-content',
  setup(b) {
    b.onResolve({ filter: /\.js$/ }, (args) => {
      if (!args.importer) return;
      const full = resolve(args.resolveDir, args.path);
      const rel = full.slice(join(root, 'src').length + 1).replace(/\\/g, '/');
      if (OPTIONAL[rel] && !existsSync(full)) { stubbed.push(rel); return { path: rel, namespace: 'stub' }; }
    });
    b.onResolve({ filter: /^cw:asset-data$/ }, () => ({ path: 'asset-data', namespace: 'cw-assets' }));
    b.onLoad({ filter: /.*/, namespace: 'cw-assets' }, () => {
      const imgs = Object.fromEntries(Object.entries(assetPack.data).filter(([id]) => !id.startsWith('font.')));
      if (noEmbed) Object.assign(imgs, { __mode: 'external', __present: assetPack.present });
      return { contents: 'export default ' + JSON.stringify(imgs) + ';', loader: 'js' };
    });
    b.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({ contents: OPTIONAL[args.path], loader: 'js' }));
  },
};

let assetPack = { present: [], missing: [], awaited: [], data: {}, bytes: 0 };
async function build() {
  stubbed.length = 0;
  assetPack = collectAssets();
  const res = await esbuild.build({
    entryPoints: [join(root, 'src', 'main.js')], bundle: true, format: 'iife', write: false,
    minify: !process.argv.includes('--dev'), target: ['es2020'], legalComments: 'none', plugins: [stubPlugin],
    charset: 'utf8',
  });
  const js = res.outputFiles[0].text;
  const cssDir = join(root, 'src', 'styles');
  const fontCss = ASSETS.filter((a) => a.kind === 'font' && assetPack.data[a.id]).map((a) =>
    `@font-face{font-family:"${a.family}";font-style:${a.style};font-weight:${a.weight};font-display:swap;src:url(${assetPack.data[a.id]}) format("woff2")}`).join('\n');
  const css = fontCss + '\n' + readdirSync(cssDir).filter((f) => f.endsWith('.css')).sort().map((f) => readFileSync(join(cssDir, f), 'utf8')).join('\n');
  const html = `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Commonwealth: The Dismal Science</title>
<meta name="description" content="An Australian macroeconomic simulation for learning, teaching and play. Runs fully offline.">
<style>${css}</style>
</head>
<body>
<noscript>COMMONWEALTH needs JavaScript enabled.</noscript>
<div id="app" class="screen"></div>
<script id="cw-embed" type="application/json">null</script>
<script>${js.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>
`;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(`built ${out} (${(html.length / 1024).toFixed(0)} KB; ${assetPack.present.length} assets, ${(assetPack.bytes / 1024).toFixed(0)} KB raw embedded)` +
    (assetPack.awaited.length ? `\nawaited art not yet in assets/ (procedural placeholders are drawn): ${assetPack.awaited.join(', ')}` : '') +
    (assetPack.missing.length ? `\nWARNING: declared assets missing from assets/: ${assetPack.missing.join(', ')}` : '') + (stubbed.length ? `\nWARNING: stubbed missing modules: ${[...new Set(stubbed)].join(', ')}` : ''));
}
await build();
