// Procedural SVG portraits for the fictional advisers (engraving-style busts).
// params: { hue, skin (0..1), hair, hairColor, glasses, beard, age, accessory, expression }
import { h } from '../dom.js';

const SKIN = ['#f3d9c2', '#e8c09e', '#d6a37c', '#b9805a', '#8d5a3b', '#5f3b26'];
const lerpHex = (a, b, t) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join(''); };
function skinTone(s) { const x = Math.max(0, Math.min(1, s ?? 0.3)) * (SKIN.length - 1); const i = Math.min(SKIN.length - 2, Math.floor(x)); return lerpHex(SKIN[i], SKIN[i + 1], x - i); }
function hash(str) { let x = 2166136261; for (const c of String(str)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }

export function portrait(pp = {}, seed = 'x') {
  const r = hash(seed);
  const hue = pp.hue ?? (r % 360);
  const skin = skinTone(pp.skin ?? ((r >> 8) % 100) / 100);
  const shade = lerpHex(skin, '#3a2416', 0.25);
  const hairC = pp.hairColor || '#3b2a1e';
  const age = pp.age ?? 50;
  const hair = pp.hair || 'short';
  const expr = pp.expression || 'serious';
  const id = 'pt' + (r % 1e6);
  const svg = h('svg', { class: 'cx-portrait', viewBox: '0 0 100 110', role: 'img', 'aria-label': 'Illustrated portrait (fictional)' });
  svg.appendChild(h('defs', null,
    h('radialGradient', { id: id + 'bg', cx: '50%', cy: '35%', r: '70%' }, h('stop', { offset: '0%', 'stop-color': `hsl(${hue} 35% 32%)` }), h('stop', { offset: '100%', 'stop-color': `hsl(${hue} 40% 12%)` })),
    h('clipPath', { id: id + 'clip' }, h('circle', { cx: 50, cy: 52, r: 48 }))));
  const g = h('g', { 'clip-path': `url(#${id}clip)` });
  g.appendChild(h('rect', { x: 0, y: 0, width: 100, height: 110, fill: `url(#${id}bg)` }));
  // hatching texture
  for (let k = 0; k < 14; k++) g.appendChild(h('line', { x1: -10 + k * 9, y1: 0, x2: 20 + k * 9, y2: 110, stroke: 'rgba(255,255,255,0.035)', 'stroke-width': 1.2 }));
  // long hair behind
  if (hair === 'long' || hair === 'wavy' || hair === 'curly') g.appendChild(h('path', { d: hair === 'long' ? 'M26 44 Q24 80 30 96 L70 96 Q76 80 74 44 Z' : 'M27 42 Q22 66 30 76 L70 76 Q78 66 73 42 Z', fill: hairC }));
  // shoulders / coat
  const coat = `hsl(${hue} 25% 22%)`;
  g.appendChild(h('path', { d: 'M8 110 Q12 82 36 76 L50 84 L64 76 Q88 82 92 110 Z', fill: coat }));
  g.appendChild(h('path', { d: 'M40 77 L50 92 L60 77 L56 75 L50 82 L44 75 Z', fill: '#e9e4d6', opacity: 0.85 }));
  if (pp.accessory === 'tie') g.appendChild(h('path', { d: 'M48 82 L52 82 L54 100 L50 104 L46 100 Z', fill: `hsl(${(hue + 180) % 360} 45% 40%)` }));
  if (pp.accessory === 'scarf') g.appendChild(h('path', { d: 'M34 76 Q50 88 66 76 L68 82 Q50 94 32 82 Z', fill: `hsl(${(hue + 40) % 360} 50% 45%)` }));
  if (pp.accessory === 'pearls') for (let k = 0; k < 9; k++) { const a = Math.PI * (0.15 + 0.7 * k / 8); g.appendChild(h('circle', { cx: 50 - 13 * Math.cos(a), cy: 78 + 7 * Math.sin(a), r: 1.4, fill: '#f4efe2' })); }
  if (pp.accessory === 'lanyard') g.appendChild(h('path', { d: 'M42 77 L48 98 M58 77 L52 98', stroke: `hsl(${(hue + 200) % 360} 60% 55%)`, 'stroke-width': 1.6, fill: 'none' }));
  // neck & head
  g.appendChild(h('path', { d: 'M43 64 L43 78 Q50 82 57 78 L57 64 Z', fill: shade }));
  g.appendChild(h('ellipse', { cx: 50, cy: 47, rx: 17, ry: 21, fill: skin }));
  g.appendChild(h('ellipse', { cx: 33.5, cy: 49, rx: 2.6, ry: 4.5, fill: shade }));
  g.appendChild(h('ellipse', { cx: 66.5, cy: 49, rx: 2.6, ry: 4.5, fill: shade }));
  // hair
  const hairPaths = {
    short: 'M33 42 Q33 24 50 24 Q67 24 67 42 Q63 32 50 31 Q37 32 33 42 Z',
    crop: 'M34 38 Q36 25 50 25 Q64 25 66 38 Q60 30 50 30 Q40 30 34 38 Z',
    bun: 'M33 44 Q32 25 50 25 Q68 25 67 44 Q62 31 50 31 Q38 31 33 44 Z',
    wavy: 'M32 46 Q30 22 50 23 Q70 22 68 46 Q66 34 58 32 Q52 36 44 32 Q36 34 32 46 Z',
    curly: 'M31 46 Q28 22 50 21 Q72 22 69 46 Q67 32 60 31 Q55 35 50 31 Q45 35 40 31 Q33 33 31 46 Z',
    long: 'M32 50 Q29 22 50 23 Q71 22 68 50 Q66 33 50 31 Q34 33 32 50 Z',
    bald: 'M34 42 Q34 38 36 36 L36 44 Z M66 42 Q66 38 64 36 L64 44 Z',
  };
  if (hairPaths[hair]) g.appendChild(h('path', { d: hairPaths[hair], fill: hairC }));
  if (hair === 'bun') g.appendChild(h('circle', { cx: 50, cy: 21, r: 6, fill: hairC }));
  // eyes, brows
  const browY = expr === 'wry' ? [40, 38.5] : [40, 40];
  g.appendChild(h('path', { d: `M40 ${browY[0]} q4 -2 8 0 M52 ${browY[1]} q4 -2 8 0`, stroke: lerpHex(hairC, '#000000', 0.3), 'stroke-width': 1.3, fill: 'none', 'stroke-linecap': 'round' }));
  g.appendChild(h('ellipse', { cx: 44, cy: 45, rx: 1.6, ry: 1.3, fill: '#1b1410' }));
  g.appendChild(h('ellipse', { cx: 56, cy: 45, rx: 1.6, ry: 1.3, fill: '#1b1410' }));
  if (pp.glasses) g.appendChild(h('g', { fill: 'none', stroke: '#d4ad5b', 'stroke-width': 1 }, h('circle', { cx: 44, cy: 45, r: 4.4 }), h('circle', { cx: 56, cy: 45, r: 4.4 }), h('path', { d: 'M48.4 45 L51.6 45 M39.6 44 L34 43 M60.4 44 L66 43' })));
  // nose, mouth
  g.appendChild(h('path', { d: 'M50 47 L48.3 54 Q50 55 51.7 54', stroke: shade, 'stroke-width': 1, fill: 'none' }));
  const mouth = expr === 'warm' ? 'M44.5 59 Q50 63 55.5 59' : expr === 'wry' ? 'M45 60 Q50 61 55.5 58.5' : 'M45 60 L55 60';
  g.appendChild(h('path', { d: mouth, stroke: lerpHex(skin, '#5a2a20', 0.6), 'stroke-width': 1.4, fill: 'none', 'stroke-linecap': 'round' }));
  // age lines
  if (age > 55) g.appendChild(h('path', { d: 'M38.5 50 q1.5 1.5 3 1.2 M61.5 50 q-1.5 1.5 -3 1.2 M43 36 q7 -1.5 14 0', stroke: shade, 'stroke-width': 0.6, fill: 'none', opacity: 0.7 }));
  // beard
  if (pp.beard === 'full') g.appendChild(h('path', { d: 'M34 50 Q34 70 50 71 Q66 70 66 50 Q62 62 50 63 Q38 62 34 50 Z', fill: hairC }));
  if (pp.beard === 'stubble') g.appendChild(h('path', { d: 'M35 52 Q36 68 50 69 Q64 68 65 52 Q61 63 50 64 Q39 63 35 52 Z', fill: hairC, opacity: 0.35 }));
  svg.appendChild(g);
  svg.appendChild(h('circle', { cx: 50, cy: 52, r: 48, fill: 'none', stroke: '#d4ad5b', 'stroke-width': 1.4 }));
  return svg;
}
