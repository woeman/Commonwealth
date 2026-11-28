// Layered 2.5D world renderer for the living map (v0.3).
//
// All layers share the base map's image-pixel coordinates and the camera transform set by the caller
// (the canvas transform maps image pixels to device pixels). Layer order:
//
//   1  base terrain painting               DOM <img> under the canvas (never altered)
//   2  environmental overlays              drought browning, flood sheen, ocean glints (canvas)
//   3  persistent buildings                development sites from src/world/development.js
//   4  construction and development stages planned lots, foundations, scaffold, cranes, stalls
//   5  moving vehicles and activity        ships, ore and grain trains, trucks, aircraft, traffic
//   6  atmosphere and lighting             smoke and steam, cloud shadows, plumes, cost haze, city glow
//   7  interactive hotspots                DOM buttons over the canvas (livingMap.js)
//   8  optional analytical overlays        trade routes, development rings
//
// Ground structures are depth-sorted by their anchor y (plus the sprite's depth bias) after a
// separate cast-shadow pass, so nearer buildings occlude farther ones. Where commissioned sprite
// sheets are loaded (setSheets, see sheetLoader.js) a site draws its ground pad in the decal pass
// under every shadow and structure, then its structure cell; otherwise the procedural placeholder. Every target level is
// interpolated smoothly between quarters; stage changes cross-fade.

import { SPRITES, spriteForSite } from '../../../assets/sprites.js';
import { spriteImage, drawCrane, drawRotor, NO_CRANE, PAL } from './procedural.js';
import { createFx, makePath } from '../animate.js';
import { RAIL, ZONES } from '../hotspots.js';
import { prng } from './rand.js';
import { sheetCells, structureRow, cellRect, placement } from '../../../assets/sheets.js';

const TAU = Math.PI * 2;
const frac = (x) => x - Math.floor(x);
const clamp01 = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0);
const th = Math.tanh;
const BUILT_H = { houses: 7, townhouses: 10, apartments: 28, tower: 48, office: 22, factory: 12, works: 12, minehead: 10, stockpile: 9, plant: 14, berth: 8, warehouse: 8, turbine: 35, battery: 4, silos: 16, shed: 9, hospital: 19, campus: 13, desal: 8, solar: 2, pivot: 1, greenhouse: 4 };
const LEVEL_KEYS = ['shipping', 'inbound', 'tradeX', 'tradeM', 'rail', 'grain', 'industry', 'power', 'construction', 'traffic', 'cityGlow', 'renew', 'planes', 'trucks', 'publicWorks',
  'drought', 'bushfire', 'cyclone', 'flood', 'heatwave', 'stress', 'costs', 'miningDust'];

/** Animation levels (0..1) from a quarter's activity and development frame. Pure. */
export function levelsFrom(act, frame) {
  if (!act) return null;
  const fam = frame?.fam || {};
  const built = (f) => Math.max(0, fam[f]?.built || 0);
  const I = Number.isFinite(act.intensity) ? act.intensity : 1;
  const env = act.environment || {};
  return {
    shipping: clamp01(act.exportsShips * (1 + 0.04 * Math.min(4, built('logistics')))),
    inbound: clamp01(act.importShips * (1 + 0.04 * Math.min(4, built('logistics')))),
    tradeX: clamp01(0.5 + 0.9 * (act.exportsShips - 0.55)), tradeM: clamp01(0.5 + 0.9 * (act.importShips - 0.5)),
    rail: clamp01(0.15 + 0.75 * act.mining + (fam.public && built('public') >= 5 ? 0.08 : 0)),
    grain: clamp01(act.agriculture),
    industry: clamp01(act.manufacturing * (1 - 0.5 * Math.max(0, 0.92 - (fam.industrial?.util ?? 1)))),
    // the painted coal station runs down as the economy's emissions intensity falls
    power: clamp01(act.energy * (I < 0.55 ? 0.25 : I < 0.8 ? 0.6 : 1)),
    construction: clamp01(act.housing),
    traffic: clamp01(act.retail),
    cityGlow: clamp01(0.62 + 0.25 * th((act.demand - 0.5) * 3) - 0.12 * th((act.unemployment - 5) / 2) - 0.25 * act.stress),
    renew: clamp01(0.3 + 0.9 * (1 - I)),
    planes: clamp01(act.tourism),
    trucks: clamp01(0.5 * act.ports + 0.3 * act.manufacturing + 0.2 * act.mining),
    publicWorks: clamp01(act.publicWorks),
    drought: clamp01(env.drought), bushfire: clamp01(env.bushfire), cyclone: clamp01(env.cyclone), flood: clamp01(env.flood), heatwave: clamp01(env.heatwave),
    stress: clamp01(act.stress), costs: clamp01(act.costs), miningDust: clamp01((act.mining - 0.5) * 2),
  };
}

export function createWorldRenderer() {
  const fx = createFx();
  const { puff, glow, red, dust } = fx.sprites;
  const cur = {}, target = {};
  let sites = [], famState = {}, act = null;
  const fades = new Map();       // site id -> { key, prevKey, t0 }
  let clockRef = 0;
  let sheets = {};               // art id -> { img, meta } for delivered Art Pack 02 sheets
  let water = [];                // ocean glint points (from the painting's colours)
  const rail2 = makePath(RAIL.map(([x, y]) => [x + 3.2, y + 2.4]));
  const pathCache = new Map();
  const rnd = prng(7);
  const birds = [0, 1].map((k) => ({ y: 200 + k * 380, speed: 9 + k * 4, off: k * 0.43, n: 4 + k }));

  // ---------------------------------------------------------------- ocean mask from the painting
  function setPainting(img) {
    water = [];
    try {
      const w = 198, h = 124; // 1/8 scale
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      const R = prng(31);
      for (let k = 0; k < 2600 && water.length < 340; k++) {
        const x = Math.floor(R() * w), y = Math.floor(R() * h), i = (y * w + x) * 4;
        const r = d[i], gg = d[i + 1], b = d[i + 2];
        if (b > r + 25 && b > 70 && gg > r && r < 120) water.push({ x: (x + R()) * 8, y: (y + R()) * 8, ph: R() * TAU, sp: 0.6 + R() * 1.4, s: 0.6 + R() * 0.9 });
      }
    } catch { water = []; }   // a tainted canvas (lean build from disk): no glints, nothing else lost
  }

  // ---------------------------------------------------------------- state
  function setState(next, { snap = false } = {}) {
    sites = next.sites || [];
    famState = next.frame?.fam || {};
    act = next.act || null;
    const lv = levelsFrom(act, next.frame) || {};
    for (const k of LEVEL_KEYS) { target[k] = lv[k] ?? 0; if (snap || cur[k] === undefined) cur[k] = target[k]; }
    const now = clockRef;
    for (const s of sites) {
      const key = stageKey(s);
      const f = fades.get(s.id);
      if (!f) fades.set(s.id, { key, prevKey: null, t0: -99 });
      else if (f.key !== key) { f.prevKey = snap ? null : f.key; f.prevSite = snap ? null : f.site; f.key = key; f.t0 = now; }
      fades.get(s.id).site = s;
    }
  }
  const stageKey = (s) => `${s.stage}|${Math.round((s.progress || 0) * 8)}|${s.idle ? 1 : 0}${s.stalled ? 1 : 0}${s.ageing ? 1 : 0}`;
  function smooth(dt) { for (const k of LEVEL_KEYS) cur[k] += (target[k] - cur[k]) * Math.min(1, dt * 1.2); }

  // ---------------------------------------------------------------- helpers
  const variantOf = (id, n) => { let x = 0; for (let i = 0; i < id.length; i++) x = (x * 31 + id.charCodeAt(i)) >>> 0; return n > 1 ? x % n : 0; };
  function pathOf(s) {
    if (s.path === 'rail') return rail2;
    let p = pathCache.get(s.id);
    if (!p) { p = makePath(s.path); pathCache.set(s.id, p); }
    return p;
  }

  // ---------------------------------------------------------------- layer 2: environment
  function drawEnvironment(g, t, motion, prefs) {
    if (!prefs.atmosphere) return;
    const L = cur;
    // drought: browning and dust where the shock system says it is felt (never tied to policy)
    if (L.drought > 0.02) {
      g.save();
      for (const [z, r] of [['wheatbelt', 190], ['pastoral', 160], ['farmland', 120]]) {
        const [x, y] = ZONES[z].pos;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(196,140,70,${0.55 * L.drought})`); gr.addColorStop(1, 'rgba(196,140,70,0)');
        g.globalCompositeOperation = 'color'; g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.62, 0, 0, TAU); g.fill();
        if (motion) {
          g.globalCompositeOperation = 'source-over';
          for (let k = 0; k < 3; k++) {
            const ph = frac(t * 0.05 + k / 3 + x * 0.001);
            g.globalAlpha = 0.5 * L.drought * Math.sin(Math.PI * ph);
            const dx = x - r * 0.5 + r * ph, dy = y - 20 + 30 * Math.sin(k * 2.1);
            g.drawImage(dust, dx - 8, dy - 12 - 10 * ph, 16, 20);
          }
          g.globalAlpha = 1;
        }
      }
      g.restore();
    }
    if (L.flood > 0.02) {
      const [x, y] = ZONES.eastcoast.pos;
      const gr = g.createRadialGradient(x - 40, y, 0, x - 40, y, 120);
      gr.addColorStop(0, `rgba(90,160,200,${0.35 * L.flood})`); gr.addColorStop(1, 'rgba(90,160,200,0)');
      g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = gr; g.fillRect(x - 170, y - 130, 260, 260); g.restore();
    }
    // ocean glints (ambient)
    if (prefs.ambient && water.length) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const n = Math.round(water.length * Math.min(1, prefs.density));
      for (let i = 0; i < n; i++) {
        const w = water[i];
        const a = motion ? Math.max(0, Math.sin(t * w.sp + w.ph)) : (i % 5 === 0 ? 0.6 : 0);
        if (a < 0.55) continue;
        g.globalAlpha = (a - 0.55) * 1.6;
        g.fillStyle = 'rgba(235,250,255,1)';
        g.fillRect(w.x - w.s, w.y - 0.25, w.s * 2, 0.5);
      }
      g.restore();
    }
  }

  // ---------------------------------------------------------------- layers 3 and 4: development
  function drawRoutes(g, t, motion) {
    for (const s of sites) {
      if (!s.path || s.stage === 'undeveloped') continue;
      const P = pathOf(s);
      const p = s.stage === 'complete' || s.stage === 'expanded' || s.stage === 'expanding' ? 1 : s.stage === 'construction' ? s.progress : s.stage === 'foundations' ? s.progress : 0;
      const planned = s.stage === 'planned';
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      const strokeTo = (u, style, width, dash) => {
        if (u <= 0.001) return;
        g.beginPath();
        const n = Math.max(2, Math.ceil(P.L * u / 6));
        for (let i = 0; i <= n; i++) { const q = P.at(P.L * u * i / n); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
        g.strokeStyle = style; g.lineWidth = width; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]);
      };
      if (s.kind === 'road' || s.kind === 'runway') {
        const wide = s.kind === 'runway' ? 4.2 : 2.6;
        strokeTo(planned ? 1 : 1, planned ? 'rgba(236,208,138,0.8)' : 'rgba(236,208,138,0.35)', 0.7, [2.5, 2]);
        if (!planned) {
          strokeTo(p, 'rgba(184,120,64,0.9)', wide + 1.4);
          strokeTo(Math.max(0, p - 0.08), s.ageing ? 'rgba(112,108,100,0.95)' : 'rgba(66,64,62,0.95)', wide);
          strokeTo(Math.max(0, p - 0.08), 'rgba(240,230,200,0.75)', 0.25, [1.6, 1.6]);
          if (p < 1) { const q = P.at(P.L * p); g.fillStyle = s.stalled ? '#9a8a60' : PAL.yellow; g.fillRect(q.x - 1.4, q.y - 1.6, 2.8, 1.8); }
        }
      } else if (s.kind === 'rail') {
        strokeTo(1, 'rgba(236,208,138,0.5)', 0.6, [2.5, 2]);
        if (!planned) {
          strokeTo(p, 'rgba(120,98,70,0.85)', 2.2);
          strokeTo(p, 'rgba(70,56,44,0.9)', 0.35, [0.5, 0.9]);
          strokeTo(p, 'rgba(210,205,195,0.9)', 0.3);
        }
      } else if (s.kind === 'powerline') {
        strokeTo(1, 'rgba(236,208,138,0.45)', 0.5, [2, 2]);
        const every = 24, n = Math.floor(P.L / every);
        let prev = null;
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          if (planned || u > p + 1e-6) break;
          const q = P.at(P.L * u);
          g.strokeStyle = 'rgba(80,84,88,0.95)'; g.lineWidth = 0.4;
          g.beginPath(); g.moveTo(q.x - 1.6, q.y); g.lineTo(q.x, q.y - 9); g.lineTo(q.x + 1.6, q.y); g.moveTo(q.x - 2.2, q.y - 7); g.lineTo(q.x + 2.2, q.y - 7); g.stroke();
          if (prev) { g.strokeStyle = 'rgba(60,60,60,0.5)'; g.lineWidth = 0.2; g.beginPath(); g.moveTo(prev.x, prev.y - 7); g.quadraticCurveTo((prev.x + q.x) / 2, (prev.y + q.y) / 2 - 4, q.x, q.y - 7); g.stroke(); }
          prev = q;
        }
      } else if (s.kind === 'cable') {
        strokeTo(planned ? 1 : p, planned ? 'rgba(236,208,138,0.5)' : 'rgba(120,220,230,0.8)', 0.7, [0.8, 1.6]);
      }
      g.restore();
    }
  }

  function drawShadows(g, list) {
    g.save();
    g.fillStyle = 'rgba(16,22,32,1)';
    for (const it of list) {
      const def = it.def;
      if (!def.shadow || def.shadow.kind === 'none' || it.s.stage === 'planned' || it.s.stage === 'foundations') continue;
      const [x, y] = it.s.pos;
      const hgt = (BUILT_H[it.kind] || 8) * (it.s.stage === 'construction' ? Math.max(0.3, it.s.progress) : it.s.stage === 'expanded' ? 1.2 : 1);
      const fw = def.size[0] * 0.78, L = hgt * (def.shadow.len || 0.5);
      g.globalAlpha = (def.shadow.opacity || 0.25) * it.alpha;
      if (def.shadow.kind === 'blob') { g.beginPath(); g.ellipse(x + L * 0.4, y + 0.6, fw * 0.55, 2.2, 0, 0, TAU); g.fill(); continue; }
      g.beginPath();
      g.moveTo(x - fw / 2, y); g.lineTo(x + fw / 2, y);
      g.lineTo(x + fw / 2 + L * 0.95, y + L * 0.34); g.lineTo(x - fw / 2 + L * 0.95, y + L * 0.34); g.closePath(); g.fill();
    }
    g.restore();
  }

  // ---------------------------------------------------------------- delivered sprite sheets
  function sheetCell(g, entry, def, col, row, x, y, alpha) {
    if (!entry || col == null || alpha <= 0) return;
    const { sx, sy, sw, sh } = cellRect(entry.meta, col, row);
    const pl = placement(entry.meta, def);
    g.globalAlpha = alpha;
    g.drawImage(entry.img, sx, sy, sw, sh, x - pl.ox, y - pl.oy, pl.w, pl.h);
  }
  /** Structure from the sheet; returns false when this state needs the placeholder instead. */
  function sheetStructure(g, it, s, variant, alpha) {
    const entry = sheets[it.def.art];
    if (!entry) return false;
    const c = sheetCells({ stage: s.stage, progress: s.progress, idle: s.idle, ageing: s.ageing });
    if (c.structure == null && !(it.def.pad && sheets[it.def.pad])) return false;   // planned/foundations without a pad sheet
    const [x, y] = it.s.pos;
    if (c.structure != null) {
      const a = c.next ? alpha * (1 - c.next.alpha) : alpha;
      sheetCell(g, entry, it.def, c.structure, structureRow(entry.meta, c.structure, variant), x, y, a);
      if (c.next) sheetCell(g, entry, it.def, c.next.col, structureRow(entry.meta, c.next.col, variant), x, y, alpha * c.next.alpha);
    }
    g.globalAlpha = 1;
    return true;
  }
  function drawPads(g, list) {
    for (const it of list) {
      const entry = it.def.pad && sheets[it.def.pad];
      if (!entry || !sheets[it.def.art]) continue;
      const [x, y] = it.s.pos;
      const pd = (s) => sheetCells({ stage: s.stage, progress: s.progress }).pad;
      if (it.prev) sheetCell(g, entry, it.def, pd(it.prev), 0, x, y, 1 - it.alpha);
      sheetCell(g, entry, it.def, pd(it.s), 0, x, y, it.alpha);
    }
    g.globalAlpha = 1;
  }

  function drawSites(g, t, motion, res, prefs, vis) {
    const list = [];
    for (const s of sites) {
      if (s.path || !s.pos || s.stage === 'undeveloped') continue;
      const [x, y] = s.pos;
      if (vis && (x < vis.x0 || x > vis.x1 || y < vis.y0 - 60 || y > vis.y1 + 20)) continue;
      const id = spriteForSite(s.family, s.kind);
      const def = id && SPRITES[id];
      if (!def) continue;
      const f = fades.get(s.id);
      const age = f ? clockRef - f.t0 : 99;
      const alpha = motion ? Math.min(1, age / 1.4) : 1;
      list.push({ s, id, def, kind: s.kind, alpha, prev: f && f.prevKey && alpha < 1 ? f.prevSite : null, z: y + (def.depth || 0) * 0.05 });
    }
    list.sort((a, b) => a.z - b.z);
    drawPads(g, list);
    drawShadows(g, list);
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      const [x, y] = it.s.pos;
      const variant = variantOf(it.s.id, it.def.variants || 1);
      const dry = cur.drought > 0.45 && it.kind === 'pivot';
      const blit = (s, a) => {
        if (sheetStructure(g, it, s, variant, a)) return;
        const im = spriteImage(it.id, { stage: s.stage, progress: s.progress, variant, idle: s.idle, ageing: s.ageing, stalled: s.stalled, dry }, res);
        if (!im) return;
        g.globalAlpha = a;
        g.drawImage(im.img, x - im.ox, y - im.oy, im.w, im.h);
      };
      if (it.prev) blit(it.prev, 1 - it.alpha);
      blit(it.s, it.alpha);
      g.globalAlpha = 1;
      // live parts: turbine rotors, cranes, chimney smoke
      const st = it.s.stage;
      const built = st === 'complete' || st === 'expanded';
      if (it.kind === 'turbine' && (built || (st === 'construction' && it.s.progress > 0.85))) {
        const spin = prefs.ambient && motion ? t * (1.2 + 0.6 * Math.sin(i)) : i * 0.7;
        drawRotor(g, x, y, spin, it.alpha);
      }
      if ((st === 'foundations' || st === 'construction' || st === 'expanding') && !NO_CRANE.has(it.kind)) {
        const active = !it.s.stalled && (famState[it.s.family]?.activity || 0) > 0.02;
        const hgt = Math.min(64, (BUILT_H[it.kind] || 10) * 1.25 + 8);
        const a = active && motion ? 0.6 * Math.sin(t * 0.22 + i * 1.3) : 0.9;
        drawCrane(g, x - it.def.size[0] * 0.42, y + 0.5, hgt, a, active, it.alpha);
        if (active) {
          const blink = motion ? Math.max(0, Math.sin(t * 2.2 + i * 1.7)) : 1;
          g.globalAlpha = 0.25 + 0.6 * blink; g.globalCompositeOperation = 'lighter';
          g.drawImage(red, x - it.def.size[0] * 0.42 - 3, y - hgt - 3, 6, 6);
          g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        }
      }
      if ((st === 'foundations' || st === 'construction') && !it.s.stalled && motion && (famState[it.s.family]?.activity || 0) > 0.02) {
        const ph = frac(t * 0.15 + i * 0.37);
        g.globalAlpha = 0.45 * Math.sin(Math.PI * ph);
        g.drawImage(dust, x - 6 + 8 * ph, y - 8 - 4 * ph, 12, 9);
        g.globalAlpha = 1;
      }
      if (built && !it.s.idle && it.def.emitters && motion && prefs.activity) {
        const level = it.s.family === 'mining' ? cur.rail : cur.industry;
        for (const [ex, ey] of it.def.emitters) {
          const sx = x - it.def.size[0] * it.def.anchor[0] + ex * it.def.size[0];
          const sy = y - it.def.size[1] * it.def.anchor[1] + ey * it.def.size[1] - (it.kind === 'factory' ? 1 : 0);
          smokeColumn(g, t, sx, sy, level, i);
        }
      }
    }
  }

  function smokeColumn(g, t, x, y, level, seed) {
    const n = 6;
    for (let k = 0; k < n; k++) {
      const ph = frac(t * (0.07 + 0.05 * level) + k / n + seed * 0.137);
      const r = 1.6 + 9 * ph;
      g.globalAlpha = (0.2 + 0.6 * level) * 0.55 * Math.sin(Math.PI * Math.min(1, ph * 1.15)) * (1 - ph * 0.6);
      if (g.globalAlpha < 0.01) continue;
      g.drawImage(puff, x + 18 * ph * ph - r, y - 34 * ph - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- layer 5: vehicles
  function drawTrucks(g, t, density) {
    for (const s of sites) {
      if (s.kind !== 'road' || !(s.stage === 'complete' || s.stage === 'expanded') || !s.path) continue;
      const P = pathOf(s);
      const n = Math.round((2 + 8 * cur.trucks) * density * P.L / 500);
      for (let i = 0; i < n; i++) {
        const back = i % 2 === 1;
        let u = frac(t * (7 + 5 * cur.trucks) / P.L + i / n + s.id.length * 0.13);
        if (back) u = 1 - u;
        const q = P.at(u * P.L);
        const off = back ? 0.7 : -0.7;
        g.save(); g.translate(q.x - Math.sin(q.a) * off, q.y + Math.cos(q.a) * off); g.rotate(q.a + (back ? Math.PI : 0));
        g.fillStyle = i % 3 === 0 ? PAL.red : i % 3 === 1 ? PAL.cream : PAL.teal; g.fillRect(-2.2, -0.6, 3, 1.2);
        g.fillStyle = PAL.umber; g.fillRect(0.9, -0.55, 1.1, 1.1);
        g.restore();
      }
    }
  }

  function drawGrainTrain(g, t) {
    if (cur.grain < 0.3) return;
    const P = fx.rail, cars = 6, gap = 8.2, span = P.L + cars * gap + 60;
    const head = frac(t * (8 + 8 * cur.grain) / span + 0.27) * span;
    for (let c = 0; c < cars; c++) {
      const s = P.L - (head - c * gap);
      if (s < 0 || s > P.L) continue;
      const p = P.at(s);
      if (p.x > 535 && p.x < 705 && p.y > 440 && p.y < 510) continue; // the painted train
      g.save(); g.translate(p.x, p.y + 0.2); g.rotate(p.a + Math.PI);
      g.globalAlpha = Math.min(1, (cur.grain - 0.3) * 4) * Math.min(1, s / 18) * Math.min(1, (P.L - s) / 18);
      g.fillStyle = c === 0 ? '#2f5e66' : PAL.wheat; g.fillRect(-3.6, -1.6, 7.2, 3.2);
      if (c) { g.fillStyle = 'rgba(120,90,40,0.6)'; g.fillRect(-3.6, 0.6, 7.2, 1); }
      g.restore();
    }
    g.globalAlpha = 1;
  }

  const DEPART = makePath([[1206, 452], [1120, 386], [960, 262], [760, 110], [600, -40]]);
  const ARRIVE = makePath([[1720, 180], [1520, 290], [1330, 400], [1250, 450]]);
  function drawPlanes(g, t, density) {
    const n = Math.max(0, Math.round((0.5 + 2.5 * cur.planes) * density));
    for (const [P, k0, climb] of [[DEPART, 0, true], [ARRIVE, 0.5, false]]) {
      for (let i = 0; i < n; i++) {
        const u = frac(t * 0.012 * (0.8 + cur.planes) + i / n + k0);
        const q = P.at(u * P.L);
        const alt = climb ? 4 + 46 * u : 50 * (1 - u) + 2;
        const sc = 0.55 + alt / 70;
        const a = Math.min(1, u * 8, (1 - u) * 8);
        // shadow on the ground, offset by altitude (light upper left)
        g.save(); g.globalAlpha = 0.18 * a; g.translate(q.x + alt * 0.5, q.y + alt * 0.75); g.rotate(q.a); g.scale(sc, sc); plane(g, 'rgba(16,22,32,1)'); g.restore();
        g.save(); g.globalAlpha = a; g.translate(q.x, q.y - alt * 0.15); g.rotate(q.a); g.scale(sc, sc); plane(g, PAL.white); g.restore();
      }
    }
  }
  function plane(g, col) {
    g.fillStyle = col;
    g.beginPath(); g.moveTo(5, 0); g.lineTo(-5, -0.6); g.lineTo(-5, 0.6); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(1, 0); g.lineTo(-1.5, -5); g.lineTo(-2.6, -5); g.lineTo(-1.2, 0); g.lineTo(-2.6, 5); g.lineTo(-1.5, 5); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-4, 0); g.lineTo(-5.4, -2); g.lineTo(-5.8, -2); g.lineTo(-5.2, 0); g.lineTo(-5.8, 2); g.lineTo(-5.4, 2); g.closePath(); g.fill();
  }

  function drawBirds(g, t) {
    g.save(); g.strokeStyle = 'rgba(40,34,30,0.55)'; g.lineWidth = 0.45;
    for (const b of birds) {
      const span = 1800, x0 = frac(b.off + t * b.speed / span) * span - 100;
      for (let k = 0; k < b.n; k++) {
        const x = x0 - (k % 2 ? k * 5 : -k * 4) * 0.8 - k * 3, y = b.y + Math.abs(k - b.n / 2) * 3 + 6 * Math.sin(t * 0.3 + k);
        const f = Math.sin(t * 6 + k) * 1.2;
        g.beginPath(); g.moveTo(x - 2.2, y - f); g.lineTo(x, y); g.lineTo(x + 2.2, y - f); g.stroke();
      }
    }
    g.restore();
  }

  // ---------------------------------------------------------------- layer 6: atmosphere
  function drawAtmosphere(g, t, motion, prefs) {
    if (!prefs.atmosphere) return;
    const L = cur;
    const pulse = motion ? 0.85 + 0.15 * Math.sin(t * 0.7) : 1;
    // cost pressure: a warm haze over the industrial and energy districts (distinct from a demand recession)
    if (L.costs > 0.08) {
      g.save(); g.globalCompositeOperation = 'soft-light';
      for (const z of ['manufacturing', 'power']) {
        const [x, y] = ZONES[z].pos;
        const gr = g.createRadialGradient(x, y, 0, x, y, 95);
        gr.addColorStop(0, `rgba(235,140,50,${0.7 * L.costs * pulse})`); gr.addColorStop(1, 'rgba(235,140,50,0)');
        g.fillStyle = gr; g.fillRect(x - 100, y - 100, 200, 200);
      }
      g.restore();
    }
    // financial stress: the financial district's lights dim (local, not a national wash)
    if (L.stress > 0.05) {
      const [x, y] = ZONES.cbd.pos;
      g.save(); g.globalCompositeOperation = 'multiply';
      const gr = g.createRadialGradient(x - 20, y + 10, 0, x - 20, y + 10, 110);
      gr.addColorStop(0, `rgba(70,80,110,${0.55 * L.stress})`); gr.addColorStop(1, 'rgba(70,80,110,0)');
      g.fillStyle = gr; g.fillRect(x - 140, y - 110, 240, 240);
      g.restore();
    }
    if (L.heatwave > 0.05) {
      const [x, y] = ZONES.power.pos;
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25 * L.heatwave * pulse;
      g.drawImage(glow, x - 70, y - 50, 140, 100); g.restore();
    }
    // bushfire plumes at the zones the shock system names
    if (L.bushfire > 0.05) {
      for (const [k, z] of ['farmland', 'tasmania'].entries()) {
        const [x, y] = ZONES[z].pos;
        for (let j = 0; j < 10; j++) {
          const ph = motion ? frac(t * 0.05 + j / 10 + k * 0.3) : j / 10;
          const r = 4 + 26 * ph;
          g.globalAlpha = L.bushfire * 0.5 * Math.sin(Math.PI * ph);
          g.drawImage(puff, x + 30 * ph * ph - r + 10, y - 70 * ph - r + 18, r * 2, r * 2);
        }
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = L.bushfire * 0.5 * pulse;
        g.drawImage(glow, x - 4, y + 8, 28, 16);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }
    }
    if (L.cyclone > 0.05) {
      const x = 1440, y = 120;
      g.save(); g.translate(x, y); g.rotate(motion ? -t * 0.15 : 0);
      for (let arm = 0; arm < 3; arm++) for (let j = 0; j < 14; j++) {
        const a = arm * TAU / 3 + j * 0.32, r = 8 + j * 9;
        g.globalAlpha = L.cyclone * 0.55 * (1 - j / 16);
        g.drawImage(puff, Math.cos(a) * r - 14, Math.sin(a) * r * 0.62 - 10, 28, 20);
      }
      g.restore(); g.globalAlpha = 1;
    }
    // dust over the mine in a commodity boom
    if (L.miningDust > 0.05 && motion) {
      const [x, y] = ZONES.mine.pos;
      for (let j = 0; j < 4; j++) { const ph = frac(t * 0.08 + j / 4); g.globalAlpha = 0.4 * L.miningDust * Math.sin(Math.PI * ph); g.drawImage(dust, x - 70 + 40 * j + 10 * ph, y + 30 - 16 * ph, 26, 16); }
      g.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- layer 8: analytical overlay
  const STAGE_COL = { planned: '236,208,138', foundations: '214,140,70', construction: '230,170,60', complete: '120,190,150', expanding: '230,170,60', expanded: '90,200,200' };
  function drawDevOverlay(g, scale) {
    g.save();
    for (const s of sites) {
      if (s.stage === 'undeveloped') continue;
      const pt = s.pos || (s.path === 'rail' ? [rail2.at(rail2.L * 0.5).x, rail2.at(rail2.L * 0.5).y] : pathOf(s).at(pathOf(s).L * 0.5));
      const x = pt.x ?? pt[0], y = pt.y ?? pt[1];
      const col = s.idle ? '170,170,175' : s.stalled ? '200,90,70' : STAGE_COL[s.stage] || '255,255,255';
      g.strokeStyle = `rgba(${col},0.95)`; g.lineWidth = 1.6 / scale;
      g.setLineDash(s.stage === 'planned' ? [3 / scale, 2 / scale] : []);
      g.beginPath(); g.ellipse(x, y - 2, 9, 5, 0, 0, TAU); g.stroke();
      if (s.funding === 'public') { g.fillStyle = `rgba(${col},0.95)`; g.beginPath(); g.arc(x + 9, y - 2, 1.6, 0, TAU); g.fill(); }
    }
    g.setLineDash([]);
    g.restore();
  }

  // ---------------------------------------------------------------- frame
  return {
    setPainting, setState,
    /** Delivered sprite sheets: { [artId]: { img, meta } } (from loadSpriteSheets). */
    setSheets(map) { sheets = map || {}; },
    get sheets() { return Object.keys(sheets); },
    levels: () => ({ ...cur }), targets: () => ({ ...target }),
    /**
     * g: context already transformed to image pixels. t: animation clock (s). dt: seconds since the last
     * frame (0 for still frames). o: { scale, dpr, prefs, ov, vis }
     */
    draw(g, t, dt, o) {
      const { prefs, ov, scale = 1, dpr = 1, vis } = o;
      const motion = !prefs.still && dt >= 0;
      clockRef = t;
      if (motion) smooth(dt);
      const res = Math.max(1, Math.min(6, Math.ceil(scale * dpr)));
      const density = prefs.density || 1;
      const showActivity = ov.activity !== false && prefs.activity;
      // 2: environment
      drawEnvironment(g, t, motion, prefs);
      // ambient clouds' shadows sit on the ground under everything that rises
      if (prefs.ambient && ov.activity !== false) fx.parts.drawClouds(g, motion ? t : 14.5);
      // 3-4: routes, then sorted structures
      drawRoutes(g, t, motion);
      // 5: ground vehicles
      if (showActivity) {
        fx.parts.drawTraffic(g, t, scaleLevels(cur, density));
        drawTrucks(g, t, density);
        fx.parts.drawTrain(g, t, cur);
        drawGrainTrain(g, t);
      }
      drawSites(g, t, motion, res, prefs, vis);
      if (showActivity) {
        fx.parts.drawShips(g, t, scaleLevels(cur, density));
        // 6: atmosphere tied to activity
        fx.parts.drawSmoke(g, t, cur);
        fx.parts.drawCityGlow(g, t, cur);
        fx.parts.drawRenewables(g, t, cur);
        drawPlanes(g, t, density);
      }
      drawAtmosphere(g, t, motion, prefs);
      if (prefs.ambient && motion && prefs.detail >= 2) drawBirds(g, t);
      // 8: analytical overlays
      if (ov.trade) fx.parts.drawRoutes(g, t, cur, motion, scale);
      if (ov.development) drawDevOverlay(g, scale);
    },
  };
}

function scaleLevels(L, density) {
  if (density >= 0.99) return L;
  return { ...L, shipping: L.shipping * density, inbound: L.inbound * density, traffic: L.traffic * density };
}
