// Renders every procedural sprite in every stage to a PNG contact sheet (art review).
//   node tools/dev/sprite-sheet.mjs [out.png] [res]
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = process.argv[2] || '/tmp/claude-0/sprites.png';
const res = +(process.argv[3] || 4);
const entry = `
import { SPRITES } from './src/assets/sprites.js';
import { spriteImage, drawCrane, drawRotor } from './src/ui/living/world/procedural.js';
const ids = Object.keys(SPRITES).filter((id) => id.startsWith('bld.'));
const stages = [['planned'], ['foundations', 0.08], ['construction', 0.45], ['construction', 0.8, true], ['complete'], ['expanded'], ['complete', 0, false, true]];
const R = ${res}, cw = 70, ch = 78;
const c = document.createElement('canvas'); c.width = cw * R * stages.length; c.height = ch * R * ids.length;
document.body.appendChild(c);
const g = c.getContext('2d');
g.fillStyle = '#8aa055'; g.fillRect(0, 0, c.width, c.height);
ids.forEach((id, row) => stages.forEach(([stage, progress, stalled, idle], col) => {
  g.fillStyle = (row + col) % 2 ? '#93a85c' : '#c9a86a'; g.fillRect(col * cw * R, row * ch * R, cw * R, ch * R);
  const s = spriteImage(id, { stage, progress: progress || 0, stalled, idle }, R);
  const x = col * cw * R + cw * R / 2, y = row * ch * R + ch * R * 0.8;
  g.drawImage(s.img, x - s.ox * R, y - s.oy * R);
  if (id.endsWith('turbine') && stage === 'complete') { g.save(); g.translate(x, y); g.scale(R, R); drawRotor(g, 0, 0, 0.6); g.restore(); }
  if (stage === 'construction') { g.save(); g.translate(x, y); g.scale(R, R); drawCrane(g, -20, 0, 30, 0.4, !stalled); g.restore(); }
  g.fillStyle = '#000'; g.font = '11px sans-serif'; g.fillText(id.split('.').slice(1).join('.') + ' ' + stage + (stalled ? ' stalled' : '') + (idle ? ' idle' : ''), col * cw * R + 4, row * ch * R + 12);
}));
window.__done = c.toDataURL('image/png');
`;
const r = await build({ stdin: { contents: entry, resolveDir: root, loader: 'js' }, bundle: true, write: false, format: 'iife' });
const { chromium } = require('playwright');
const b = await chromium.launch();
const p = await b.newPage();
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.setContent('<html><body style="margin:0"></body></html>');
await p.addScriptTag({ content: r.outputFiles[0].text });
const url = await p.evaluate(() => window.__done);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
console.log('wrote', out);
