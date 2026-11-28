// Dev preview for the districts (src/ui/living/districts/).
//
//   node tools/dev/districts-preview.mjs [--out file.html] [--shots DIR] [--only name]
//
// Bundles a harness (a real Simulation + openDistrict inside a stand-in stage) with esbuild and writes
// one offline HTML file (default: <os tmp>/cw-districts-preview/districts-preview.html). Hash options:
//   d         suburb | cbd | industrial | mine | port | farm (default suburb)
//   hs        hotspot id (picks the variant: oreport, pastoral, ...)
//   profile   policymaker | commonwealth (default commonwealth)
//   q         quarters to advance (default 8);  seed (default 7)
//   events    scripted shocks at t=1 (comma-separated ids);  rm=1 reduced motion;  t=N playback quarter
// With --shots DIR it drives Chromium through a set of cases, saves screenshots and reports console
// errors and the per-frame cost.
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const out = resolve(arg('--out') || join(tmpdir(), 'cw-districts-preview', 'districts-preview.html'));
const shots = arg('--shots');
const only = arg('--only');

const { ASSETS } = await import(pathToFileURL(join(root, 'src', 'assets', 'manifest.js')).href);
const b64 = (file) => readFileSync(join(root, 'assets', file)).toString('base64');

const harness = `
import '../../src/engine/ext/index.js';
import { Simulation } from '../../src/engine/sim.js';
import { openDistrict, DISTRICT_FOR_HOTSPOT } from '../../src/ui/living/districts/index.js';
const P = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
const raf = window.requestAnimationFrame.bind(window);
window.__frames = [];
window.requestAnimationFrame = (cb) => raf((ts) => { const t0 = performance.now(); cb(ts); window.__frames.push(performance.now() - t0); });
const profile = P.profile || 'commonwealth';
const scripted = (P.events || '').split(',').filter(Boolean).map((id) => ({ t: 1, id, mag: 1.1, dur: 12 }));
const sim = new Simulation({ profile, seed: +(P.seed || 7), scripted, randomEvents: false });
for (let i = 0; i < +(P.q ?? 8); i++) sim.step();
const log = (m) => { const d = document.getElementById('log'); d.textContent = m; d.classList.add('on'); clearTimeout(log.t); log.t = setTimeout(() => d.classList.remove('on'), 1800); console.log(m); };
const cx = { sim, app: { settings: { reducedMotion: P.rm === '1' } }, go: (id) => log('cx.go(' + id + ')'), openIndicator: (id) => log('cx.openIndicator(' + id + ')') };
const id = P.d || DISTRICT_FOR_HOTSPOT[P.hs] || 'suburb';
window.__closed = 0;
const d = openDistrict(cx, id, { hotspot: P.hs, t: P.t !== undefined ? +P.t : undefined, onClose: () => { window.__closed++; log('onClose'); } });
document.getElementById('stage').appendChild(d.el);
window.__d = d; window.__sim = sim;
window.__step = (n = 1) => { for (let i = 0; i < n; i++) sim.step(); d.update(); };
document.body.dataset.ready = '1';
`;

const res = await esbuild.build({
  stdin: { contents: harness, resolveDir: join(root, 'tools', 'dev'), sourcefile: 'districts-harness.js' },
  bundle: true, format: 'iife', write: false, target: ['es2020'], charset: 'utf8', logLevel: 'warning',
  plugins: [{ name: 'cw-assets-stub', setup(b) { b.onResolve({ filter: /^cw:asset-data$/ }, () => ({ path: 'x', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export default {};', loader: 'js' })); } }],
});
const fonts = ASSETS.filter((a) => a.kind === 'font' && existsSync(join(root, 'assets', a.file))).map((a) =>
  `@font-face{font-family:"${a.family}";font-style:${a.style};font-weight:${a.weight};font-display:block;src:url(data:font/woff2;base64,${b64(a.file)}) format("woff2")}`).join('\n');
const css = ['00-base.css', '50-living.css', '52-districts.css'].map((f) => readFileSync(join(root, 'src', 'styles', f), 'utf8')).join('\n');
const html = `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Districts preview</title><style>${fonts}\n${css}
html,body{margin:0;height:100%;background:#050b13;overflow:hidden}
#stage{position:absolute;inset:0}
body.chrome #stage{left:64px;top:52px;right:300px}
#log{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);padding:6px 12px;background:#000c;color:#f6e8c2;font:12px monospace;opacity:0;transition:opacity .2s;z-index:99;pointer-events:none}
#log.on{opacity:1}
</style></head><body><div id="stage"></div><div id="log"></div>
<script>if(location.hash.includes('chrome=1'))document.body.classList.add('chrome')</script>
<script>${res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);

if (shots) {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  const CASES = [
    ['suburb', 1366, 768, 'd=suburb&q=10'],
    ['suburb-pm-construction-insolvency', 1366, 768, 'd=suburb&profile=policymaker&q=10&events=construction_insolvency'],
    ['cbd', 1366, 768, 'd=cbd&q=10'],
    ['cbd-gfc', 1366, 768, 'd=cbd&q=6&events=global_financial_crisis'],
    ['industrial', 1366, 768, 'd=industrial&q=10'],
    ['industrial-pm-recession', 1366, 768, 'd=industrial&profile=policymaker&q=6&events=global_recession,strikes'],
    ['mine', 1366, 768, 'd=mine&q=10&events=commodity_supercycle'],
    ['mine-collapse', 1366, 768, 'd=mine&q=8&events=commodity_collapse'],
    ['port', 1366, 768, 'hs=containerport&q=10'],
    ['port-disrupted', 1366, 768, 'hs=containerport&q=6&events=shipping_disruption'],
    ['port-bulk', 1366, 768, 'hs=oreport&q=10'],
    ['farm', 1366, 768, 'hs=wheatbelt&q=10'],
    ['farm-drought-fire', 1366, 768, 'hs=wheatbelt&q=6&events=drought,bushfires'],
    ['farm-pastoral', 1366, 768, 'hs=pastoral&q=10&profile=policymaker'],
    ['farm-pastoral-drought', 1366, 768, 'hs=pastoral&q=6&events=drought'],
    ['suburb-1920-chrome', 1920, 1080, 'd=suburb&q=24&chrome=1'],
    ['cbd-narrow-390', 390, 844, 'd=cbd&q=10'],
    ['mine-playback-t3', 1366, 768, 'd=mine&q=12&t=3&rm=1'],
  ].filter((c) => !only || c[0].includes(only));
  let failures = 0;
  for (const [name, w, hgt, hash] of CASES) {
    const page = await browser.newPage({ viewport: { width: w, height: hgt }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(out).href + '#' + hash);
    await page.waitForSelector('body[data-ready="1"]');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(shots, name + '.png') });
    const perf = await page.evaluate(() => { const f = window.__frames.slice(5); f.sort((a, b) => a - b); return { n: f.length, median: f[f.length >> 1] || 0, p95: f[Math.floor(f.length * 0.95)] || 0 }; });
    console.log(`${errors.length ? 'FAIL' : 'ok  '} ${name}: frames ${perf.n}, median ${perf.median.toFixed(2)} ms, p95 ${perf.p95.toFixed(2)} ms${errors.length ? '\n     ' + errors.join('\n     ') : ''}`);
    if (errors.length) failures++;
    await page.close();
  }
  if (!only) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(out).href + '#d=port&q=8');
    await page.waitForSelector('body[data-ready="1"]');
    await page.waitForTimeout(300);
    const focused = await page.evaluate(() => document.activeElement?.classList.contains('cwd-return'));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    const closed = await page.evaluate(() => window.__closed === 1);
    const stopped = await page.evaluate(async () => { window.__d.destroy(); const n = window.__frames.length; await new Promise((r) => setTimeout(r, 300)); return window.__frames.length - n <= 1 && !document.querySelector('.cwd'); });
    const ok = focused && closed && stopped && !errors.length;
    console.log(`${ok ? 'ok  ' : 'FAIL'} interactions: return focused ${focused}, Escape closed ${closed}, loop stopped and removed after destroy ${stopped}${errors.length ? ' errors: ' + errors.join(' | ') : ''}`);
    if (!ok) failures++;
    await page.close();
  }
  await browser.close();
  console.log(`screenshots in ${shots}`);
  if (failures) process.exitCode = 1;
}
