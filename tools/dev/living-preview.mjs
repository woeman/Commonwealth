// Dev preview for the Living Australian Economy (src/ui/living/livingMap.js).
//
//   node tools/dev/living-preview.mjs [--out file.html] [--shots DIR]
//
// Bundles a small harness (a real Simulation + livingMap inside a stand-in stage cell) with esbuild
// and writes a single offline HTML file (default: <os tmp>/cw-living-preview/living-preview.html).
// Options are read from the page's hash, e.g. living-preview.html#profile=commonwealth&q=8&rm=1
//   profile   policymaker | commonwealth (default policymaker)
//   q         quarters to advance before rendering (default 6)
//   seed      simulation seed (default 7)
//   events    scripted shocks at t=1, comma-separated ids (e.g. drought,shipping_disruption)
//   rm=1      reduced motion;  noart=1  simulate missing artwork;  chrome=1  surround with fake shell chrome
//   open=ID   open a hotspot card;  labels=1 / trade=1  turn those overlays on;  legend=1  open the legend
// With --shots DIR it also drives Chromium (Playwright) through a set of configurations, saves
// screenshots, reports console errors and the per-frame cost of the animation loop.
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const out = resolve(arg('--out') || join(tmpdir(), 'cw-living-preview', 'living-preview.html'));
const shots = arg('--shots');

const { ASSETS } = await import(pathToFileURL(join(root, 'src', 'assets', 'manifest.js')).href);
const b64 = (file) => readFileSync(join(root, 'assets', file)).toString('base64');
const art = ASSETS.find((a) => a.id === 'map.livingEconomy');
const artUri = art && existsSync(join(root, 'assets', art.file)) ? `data:image/webp;base64,${b64(art.file)}` : null;

const harness = `
import '../../src/engine/ext/index.js';
import { Simulation } from '../../src/engine/sim.js';
import { livingMap } from '../../src/ui/living/livingMap.js';
const P = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
// time every animation frame callback (the living map runs exactly one rAF loop)
const raf = window.requestAnimationFrame.bind(window);
window.__frames = [];
window.requestAnimationFrame = (cb) => raf((ts) => { const t0 = performance.now(); cb(ts); window.__frames.push(performance.now() - t0); });
const profile = P.profile || 'policymaker';
const scripted = (P.events || '').split(',').filter(Boolean).map((id) => ({ t: 1, id, mag: 1.1, dur: 10 }));
const sim = new Simulation({ profile, seed: +(P.seed || 7), scripted, randomEvents: false });
for (let i = 0; i < +(P.q ?? 6); i++) sim.step();
const log = (m) => { const d = document.getElementById('log'); d.textContent = m; d.classList.add('on'); clearTimeout(log.t); log.t = setTimeout(() => d.classList.remove('on'), 1800); console.log(m); };
const cx = { sim, app: { settings: { reducedMotion: P.rm === '1' } }, go: (id) => log('cx.go(' + id + ')'), openIndicator: (id) => log('cx.openIndicator(' + id + ')') };
try { localStorage.removeItem('cw.living.overlays.v1'); } catch {}
const lm = livingMap(cx);
document.getElementById('stage').appendChild(lm.el);
lm.update();
if (P.labels === '1') lm.setOverlay('labels', true);
if (P.trade === '1') lm.setOverlay('trade', true);
if (P.legend === '1') lm.el.querySelector('.lm-ctl-legend').click();
if (P.open) setTimeout(() => lm.el.querySelector('.lm-pin[data-id="' + P.open + '"]')?.click(), 50);
window.__lm = lm; window.__sim = sim;
window.__step = (n = 1) => { for (let i = 0; i < n; i++) sim.step(); lm.update(); };
document.body.dataset.ready = '1';
`;

const assetPlugin = {
  name: 'cw-assets-preview',
  setup(b) {
    b.onResolve({ filter: /^cw:asset-data$/ }, () => ({ path: 'asset-data', namespace: 'cw-assets' }));
    b.onLoad({ filter: /.*/, namespace: 'cw-assets' }, () => ({
      contents: `const ART = ${JSON.stringify(artUri)};\nexport default (location.hash.includes('noart=1') || !ART) ? {} : { 'map.livingEconomy': ART };`, loader: 'js',
    }));
  },
};

const res = await esbuild.build({
  stdin: { contents: harness, resolveDir: join(root, 'tools', 'dev'), sourcefile: 'living-harness.js' },
  bundle: true, format: 'iife', write: false, target: ['es2020'], plugins: [assetPlugin], charset: 'utf8', logLevel: 'warning',
});
const fonts = ASSETS.filter((a) => a.kind === 'font' && existsSync(join(root, 'assets', a.file))).map((a) =>
  `@font-face{font-family:"${a.family}";font-style:${a.style};font-weight:${a.weight};font-display:block;src:url(data:font/woff2;base64,${b64(a.file)}) format("woff2")}`).join('\n');
const css = ['00-base.css', '10-components.css', '50-living.css', '51-world.css'].map((f) => readFileSync(join(root, 'src', 'styles', f), 'utf8')).join('\n');
const html = `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Living economy preview</title><style>${fonts}\n${css}
html,body{margin:0;height:100%;background:#050b13;overflow:hidden}
#shell{position:absolute;inset:0;display:grid;grid-template-columns:0 1fr 0;grid-template-rows:0 1fr}
body.chrome #shell{grid-template-columns:64px 1fr 300px;grid-template-rows:52px 1fr}
.fake{background:#0d1a2a;border:1px solid #2a3d52}
#stage{position:relative;grid-column:2;grid-row:2;min-width:0;min-height:0}
#log{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);padding:6px 12px;background:#000c;color:#f6e8c2;font:12px monospace;opacity:0;transition:opacity .2s;z-index:99;pointer-events:none}
#log.on{opacity:1}
</style></head><body><div id="shell"><div class="fake" style="grid-column:1/4;grid-row:1"></div><div class="fake" style="grid-column:1;grid-row:2"></div><div id="stage"></div><div class="fake" style="grid-column:3;grid-row:2"></div></div><div id="log"></div>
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
    ['policymaker-1366', 1366, 768, 'profile=policymaker&q=6'],
    ['commonwealth-1920', 1920, 1080, 'profile=commonwealth&q=8&events=drought,shipping_disruption&open=mine'],
    ['commonwealth-labels-trade-1366', 1366, 768, 'profile=commonwealth&q=10&labels=1&trade=1&events=cyclone,energy_crisis'],
    ['policymaker-reduced-legend-1366', 1366, 768, 'profile=policymaker&q=12&rm=1&legend=1&events=commodity_supercycle'],
    ['chrome-card-1366', 1366, 768, 'profile=commonwealth&q=6&chrome=1&open=suburbs&events=construction_insolvency'],
    ['noart-1366', 1366, 768, 'profile=policymaker&q=4&noart=1&events=drought'],
    ['noart-card-1366', 1366, 768, 'profile=policymaker&q=4&noart=1&open=cbd'],
  ];
  let failures = 0;
  for (const [name, w, hgt, hash] of CASES) {
    const page = await browser.newPage({ viewport: { width: w, height: hgt }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(out).href + '#' + hash);
    await page.waitForSelector('body[data-ready="1"]');
    await page.waitForTimeout(hash.includes('noart') ? 300 : 2600);
    if (hash.includes('noart') && hash.includes('open=')) await page.evaluate(() => document.querySelector('.lm-fallback-item')?.click());
    await page.screenshot({ path: join(shots, name + '.png') });
    const perf = await page.evaluate(() => { const f = window.__frames.slice(10); f.sort((a, b) => a - b); return { n: f.length, median: f[f.length >> 1] || 0, p95: f[Math.floor(f.length * 0.95)] || 0 }; });
    console.log(`${errors.length ? 'FAIL' : 'ok  '} ${name}: frames ${perf.n}, median ${perf.median.toFixed(2)} ms, p95 ${perf.p95.toFixed(2)} ms${errors.length ? '\n     ' + errors.join('\n     ') : ''}`);
    if (errors.length) failures++;
    await page.close();
  }
  // interaction smoke test: zoom, pan, keyboard, Escape, destroy
  {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(out).href + '#profile=commonwealth&q=6');
    await page.waitForSelector('body[data-ready="1"]');
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, -600);
    await page.waitForTimeout(200);
    await page.mouse.down(); await page.mouse.move(600, 350, { steps: 5 }); await page.mouse.up();
    await page.screenshot({ path: join(shots, 'zoomed-1366.png') });
    await page.focus('.lm-pin[data-id="cbd"]');
    await page.keyboard.press('Enter');
    const opened = await page.evaluate(() => !document.querySelector('.lm-card').hidden);
    await page.keyboard.press('Escape');
    const closed = await page.evaluate(() => document.querySelector('.lm-card').hidden && document.activeElement?.dataset?.id === 'cbd');
    await page.evaluate(() => window.__step(2));
    const stopped = await page.evaluate(async () => { window.__lm.destroy(); const n = window.__frames.length; await new Promise((r) => setTimeout(r, 300)); return window.__frames.length - n <= 1; });
    const ok = opened && closed && stopped && !errors.length;
    console.log(`${ok ? 'ok  ' : 'FAIL'} interactions: card opened ${opened}, Escape closed and refocused ${closed}, loop stopped after destroy ${stopped}${errors.length ? ' errors: ' + errors.join(' | ') : ''}`);
    if (!ok) failures++;
    await page.close();
  }
  await browser.close();
  console.log(`screenshots in ${shots}`);
  if (failures) process.exitCode = 1;
}
