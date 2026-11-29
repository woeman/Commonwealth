// Art calibration harness (browser side). Bundled by tools/art/build-harness.mjs into
// dist/art-calibration.html and driven by tools/e2e/art-sample.cjs. Not part of the game.
//
// window.cwArt:
//   placeholder(id)          the procedural placeholder re-cut into the Art Pack 02 sheet layout for
//                            sprite `id` (structure + pad), as WebP data URLs. A CALIBRATION SAMPLE,
//                            not commissioned art: it exists to prove the pipeline (layout, anchor,
//                            stage columns, placement) before the artist's files arrive.
//   analyse(url, artId)      delivery-checklist checks of a sheet image (src/assets/sheets.js)
//   transform(url, how)      'mirror' | 'shift' copies, to prove the checks catch bad deliveries
//   crop(opts)               the living-v1 painting around the south-eastern residential sites with
//                            the houses drawn by the REAL world renderer at every stage, optionally
//                            from the sheets, with calibration overlays; returns measurements
//   alignment(urls)          sheet path versus procedural path: per-stage offset of the drawn object

import { SPRITES } from '../../src/assets/sprites.js';
import { ASSET_BY_ID, loadImage } from '../../src/assets/registry.js';
import { analyseSheet, sheetCells, expectedLayout, MASTER_PER_MPX, STRUCTURE_COLUMNS } from '../../src/assets/sheets.js';
import { spriteImage, clearSpriteCache } from '../../src/ui/living/world/procedural.js';
import { createWorldRenderer } from '../../src/ui/living/world/renderer.js';
import { visualPrefs } from '../../src/ui/living/world/quality.js';
import { SITES } from '../../src/world/sites.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const decode = (url) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
const pixels = (img) => { const c = canvas(img.naturalWidth, img.naturalHeight); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height); };

// structure columns as engine states; pads as the procedural ground props
const S_STATE = { construction: { stage: 'construction', progress: 0.6 }, complete: { stage: 'complete' }, expanded: { stage: 'expanded' },
  weak: { stage: 'complete', idle: true }, weakExpanded: { stage: 'expanded', idle: true } };

function drawInto(g, id, state, cx, cy, meta, dy = 0) {
  const res = MASTER_PER_MPX;
  const im = spriteImage(id, state, res);
  if (!im) return;
  const [ax, ay] = meta.sheet.anchor, pad = meta.sheet.pad;
  const [cw, ch] = meta.sheet.cell;
  g.save();
  g.beginPath(); g.rect(cx + pad, cy + pad, cw - 2 * pad, ch - 2 * pad); g.clip();   // the 4 px padding stays alpha 0
  g.drawImage(im.img, cx + ax - im.ox * res, cy + ay - im.oy * res + dy);
  g.restore();
}

function padPainter(g, def, col, cx, cy, meta, id) {
  const [ax, ay] = meta.sheet.anchor, k = MASTER_PER_MPX;
  const [bw] = expectedLayout(def).box;
  const name = meta.sheet.columns[col];
  if (name === 'planned' || name === 'foundations') { drawInto(g, id, { stage: name, progress: 1 }, cx, cy, meta); return; }
  // ground-plane ellipses (a 30-degree camera draws a ground circle 0.5 as high as it is wide)
  g.save();
  g.translate(cx + ax, cy + ay - 1.5 * k);
  // the box leaves little room in front of the anchor (anchor y 0.9), so the pad is a shallow strip
  // along the street: wide, with its front edge 3 px in front of the anchor
  const ell = (rx, ry, col0, a = 1) => { g.globalAlpha = a; g.fillStyle = col0; g.beginPath(); g.ellipse(0, 3 + 1.5 * k - ry, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  if (name === 'construction') ell(bw * 0.44, 7, '#9a6a44', 0.85);
  else ell(bw * (name === 'finishedExpanded' ? 0.47 : 0.42), name === 'finishedExpanded' ? 9 : 7, '#86a64f', 0.75);
  g.restore();
  if (name !== 'construction') drawInto(g, id, { stage: 'complete', ground: 'only' }, cx, cy, meta);
}

function lowestRow(c) {
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  for (let y = c.height - 1; y >= 0; y--) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] >= 32) return y;
  return -1;
}

async function placeholder(id = 'bld.residential.houses') {
  const def = SPRITES[id];
  const meta = ASSET_BY_ID[def.art], padMeta = ASSET_BY_ID[def.pad];
  clearSpriteCache();
  // Calibrate: with the street moved to the pad, the procedural houses stand about 2 mpx behind
  // the anchor. Lower every structure cell by the same amount so the front ground line meets the
  // anchor's ground line, as ART_PACK_02 3.2 asks (same offset in every cell: no jump between stages).
  const probe = canvas(meta.sheet.cell[0], meta.sheet.cell[1]);
  drawInto(probe.getContext('2d'), id, { stage: 'complete', ground: false }, 0, 0, meta);
  const dy = Math.max(0, meta.sheet.anchor[1] + 1 - lowestRow(probe));
  const s = canvas(meta.w, meta.h), g = s.getContext('2d');
  for (let row = 0; row < meta.sheet.rows; row++) {
    meta.sheet.columns.forEach((name, col) => {
      if (col === 0 && row > 0) return;      // rows 1+ share row 0's construction cell
      drawInto(g, id, { ...S_STATE[name], variant: row, ground: false }, col * meta.sheet.cell[0], row * meta.sheet.cell[1], meta, dy);
    });
  }
  const p = canvas(padMeta.w, padMeta.h), pg = p.getContext('2d');
  padMeta.sheet.columns.forEach((_, col) => padPainter(pg, def, col, col * padMeta.sheet.cell[0], 0, padMeta, id));
  return { structureOffsetPx: dy, sheet: s.toDataURL('image/webp', 0.9), pad: p.toDataURL('image/webp', 0.9), sheetPng: s.toDataURL('image/png'), padPng: p.toDataURL('image/png') };
}

async function analyse(url, artId) {
  const img = await decode(url);
  const d = pixels(img);
  const meta = ASSET_BY_ID[artId];
  const kind = artId.endsWith('.pad') ? 'pad' : 'structure';
  const r = analyseSheet(d.data, d.width, d.height, meta, { kind, lowRise: true });
  return { ok: r.ok, errors: r.errors, warnings: r.warnings, size: [d.width, d.height], lightScore: r.lightScore };
}

async function transform(url, how) {
  const img = await decode(url);
  const c = canvas(img.naturalWidth, img.naturalHeight), g = c.getContext('2d');
  if (how === 'mirror') { g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(img, 0, 0); }
  else if (how === 'shift') g.drawImage(img, 0, -6);            // object floats 6 px above its anchor
  else g.drawImage(img, 0, 0);
  return c.toDataURL('image/png');
}

async function sheetsFrom(urls) {
  if (!urls) return {};
  const out = {};
  for (const [artId, url] of Object.entries(urls)) out[artId] = { img: await decode(url), meta: ASSET_BY_ID[artId] };
  return out;
}

const STAGE_ROW = [
  { stage: 'planned' }, { stage: 'foundations', progress: 0.5 }, { stage: 'construction', progress: 0.6 }, { stage: 'complete' },
  { stage: 'expanding', progress: 0.5 }, { stage: 'expanded' }, { stage: 'complete', idle: true },
];

/** The SE residential houses sites at their real positions, each at a different stage. */
function siteList(stages = STAGE_ROW, strip = null) {
  const base = { family: 'residential', funding: 'private', progress: 0, idle: false, ageing: false, stalled: false, kind: 'houses', region: 'se' };
  // strip: every stage side by side at one place on the painting, for review
  if (strip) return stages.map((st, i) => ({ ...base, id: 'strip-' + i, pos: [strip.x0 + i * strip.dx, strip.y], ...st }));
  const houses = SITES.residential.filter((s) => s.kind === 'houses' && s.region === 'se');
  return houses.map((s, i) => ({ ...s, ...base, ...stages[i % stages.length] }));
}

/**
 * Draw a crop of the painting at `scale` css px per mpx into a canvas inside #stage, with the world
 * renderer. opts: { urls, rect: [x, y, w, h] (mpx), scale, overlay, stages, painting }
 */
async function crop(opts = {}) {
  const host = document.getElementById('stage');
  const sheets = await sheetsFrom(opts.urls);
  const rect = opts.rect || [780, 340, 360, 360];
  const scale = opts.scale || 1, dpr = window.devicePixelRatio || 1;
  const c = canvas(Math.round(rect[2] * scale * dpr), Math.round(rect[3] * scale * dpr));
  c.style.width = `${rect[2] * scale}px`; c.style.height = `${rect[3] * scale}px`;
  const g = c.getContext('2d');
  g.setTransform(dpr * scale, 0, 0, dpr * scale, -rect[0] * dpr * scale, -rect[1] * dpr * scale);
  const paint = opts.painting === false ? null : await loadImage('map.livingEconomy');
  if (opts.background) { g.fillStyle = opts.background; g.fillRect(rect[0], rect[1], rect[2], rect[3]); }
  else if (paint) g.drawImage(paint, 0, 0, 1586, 992);
  const r = createWorldRenderer();
  r.setSheets(sheets);
  const sites = siteList(opts.stages, opts.strip);
  r.setState({ sites, frame: { fam: { residential: { activity: 0 } } }, act: null }, { snap: true });
  const prefs = { ...visualPrefs({ visual: { quality: 'static' } }), still: true };
  r.draw(g, 14.5, -1, { prefs, ov: { activity: false }, scale, dpr, vis: null });
  if (opts.overlay) overlay(g, sites, scale, rect);
  host.innerHTML = '';
  host.appendChild(c);
  const def = SPRITES['bld.residential.houses'];
  return { sheetsUsed: r.sheets, cssPerMpx: scale, houseCssPx: [def.size[0] * scale, def.size[1] * scale], sites: sites.map((s) => ({ id: s.id, stage: s.stage, idle: s.idle, pos: s.pos })) };
}

/** Calibration marks: anchor cross, 30-degree footprint ellipse, box outline and the key-light arrow. */
function overlay(g, sites, scale, rect) {
  const def = SPRITES['bld.residential.houses'];
  const [w, h] = def.size, [fx, fy] = def.anchor;
  const G = 8;   // camera gauge: a ground circle 8 mpx across and an 8 mpx pole
  g.save();
  g.lineWidth = 1 / scale;
  for (const s of sites) {
    const [x, y] = s.pos;
    g.strokeStyle = 'rgba(0,220,255,0.9)';
    g.strokeRect(x - w * fx, y - h * fy, w, h);                           // registry box
    g.strokeStyle = 'rgba(255,60,200,0.95)';
    // under a 30-degree elevated camera a ground circle is an ellipse 0.5 as high as it is wide and a
    // vertical of length L is drawn 0.87 L: a cube of side G should fit this gauge
    g.beginPath(); g.ellipse(x - w * fx - G / 2 - 1, y, G / 2, G / 4, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(x - w * fx - 1, y); g.lineTo(x - w * fx - 1, y - G * 0.87); g.stroke();
    g.beginPath(); g.moveTo(x - 2, y); g.lineTo(x + 2, y); g.moveTo(x, y - 2); g.lineTo(x, y + 2); g.stroke();   // anchor
  }
  // key light from the upper left (azimuth 315 degrees), in the crop's top-left corner
  const x = rect[0] + 22, y = rect[1] + 2;
  g.strokeStyle = 'rgba(255,230,120,0.95)'; g.fillStyle = 'rgba(255,230,120,0.95)';
  g.beginPath(); g.moveTo(x - 40, y - 60); g.lineTo(x - 22, y - 42); g.stroke();
  g.beginPath(); g.moveTo(x - 20, y - 40); g.lineTo(x - 26, y - 41); g.lineTo(x - 21, y - 46); g.closePath(); g.fill();
  g.restore();
}

/** Opaque bounds of each site's drawing, with and without sheets, on a transparent canvas. */
async function alignment(urls) {
  const sheets = await sheetsFrom(urls);
  const k = 4;                                      // px per mpx for measurement
  const stages = STAGE_ROW.filter((s) => s.stage !== 'expanding');
  const out = [];
  for (const st of stages) {
    const boxes = [];
    for (const useSheets of [false, true]) {
      const x = 100, y = 80;
      const c = canvas(200 * k, 120 * k), g = c.getContext('2d', { willReadFrequently: true });
      g.setTransform(k, 0, 0, k, 0, 0);
      const r = createWorldRenderer();
      r.setSheets(useSheets ? sheets : {});
      r.setState({ sites: [{ id: 'res-se-1', region: 'se', kind: 'houses', family: 'residential', funding: 'private', pos: [x, y], progress: 0, idle: false, ageing: false, stalled: false, ...st }], frame: { fam: { residential: { activity: 0 } } }, act: null }, { snap: true });
      r.draw(g, 14.5, -1, { prefs: { ...visualPrefs({ visual: { quality: 'static' } }), still: true }, ov: { activity: false }, scale: k, dpr: 1, vis: null });
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) if (d[(yy * c.width + xx) * 4 + 3] > 60) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      boxes.push(x1 < 0 ? null : { cx: (x0 + x1) / 2 / k - x, bottom: y1 / k - y, w: (x1 - x0) / k, h: (y1 - y0) / k });
    }
    const [proc, sheet] = boxes;
    out.push({ stage: st.stage + (st.idle ? ' (idle)' : ''), proc, sheet, dx: proc && sheet ? sheet.cx - proc.cx : null, dBottom: proc && sheet ? sheet.bottom - proc.bottom : null, cells: sheetCells(st) });
  }
  return out;
}

/**
 * Pipeline check independent of the artwork: a sheet whose every cell holds a 3x3 px magenta marker
 * centred on the anchor pixel. Drawn by the real renderer at a known site position, the marker must
 * land on that position (within a fraction of a map pixel) at every stage, variant and scale.
 */
function markerSheet(meta) {
  const c = canvas(meta.w, meta.h), g = c.getContext('2d');
  g.fillStyle = '#ff00ff';
  for (let row = 0; row < meta.sheet.rows; row++) for (let col = 0; col < meta.sheet.cols; col++) {
    if (meta.sheet.columns[0] === 'construction' && col === 0 && row > 0) continue;
    g.fillRect(col * meta.sheet.cell[0] + meta.sheet.anchor[0] - 1, row * meta.sheet.cell[1] + meta.sheet.anchor[1] - 1, 3, 3);
  }
  return c;
}
async function anchorCheck() {
  const def = SPRITES['bld.residential.houses'];
  const sheet = { img: markerSheet(ASSET_BY_ID[def.art]), meta: ASSET_BY_ID[def.art] };
  const pad = { img: markerSheet(ASSET_BY_ID[def.pad]), meta: ASSET_BY_ID[def.pad] };
  const out = [];
  for (const k of [1, 2.42, 4]) for (const st of STAGE_ROW) for (const variant of [0, 1, 2]) {
    const x = 60.3, y = 50.7;
    const c = canvas(Math.ceil(120 * k), Math.ceil(80 * k)), g = c.getContext('2d', { willReadFrequently: true });
    g.setTransform(k, 0, 0, k, 0, 0);
    const r = createWorldRenderer();
    r.setSheets({ [def.art]: sheet, [def.pad]: pad });
    // the renderer picks the variant from the site id; search ids until this variant comes up
    let id = 'v'; for (let n = 0; n < 99; n++) { const cand = 'site-' + n; let h = 0; for (let i = 0; i < cand.length; i++) h = (h * 31 + cand.charCodeAt(i)) >>> 0; if (h % 3 === variant) { id = cand; break; } }
    r.setState({ sites: [{ id, region: 'se', kind: 'houses', family: 'residential', funding: 'private', pos: [x, y], progress: 0, idle: false, ageing: false, stalled: false, ...st }], frame: { fam: { residential: { activity: 0 } } }, act: null }, { snap: true });
    r.draw(g, 14.5, -1, { prefs: { ...visualPrefs({ visual: { quality: 'static' } }), still: true }, ov: { activity: false }, scale: k, dpr: 1, vis: null });
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let sx = 0, sy = 0, sw = 0;
    for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) {
      const i = (yy * c.width + xx) * 4;
      if (d[i] > 150 && d[i + 2] > 150 && d[i + 1] < 90 && d[i + 3] > 60) { const wgt = d[i + 3]; sx += (xx + 0.5) * wgt; sy += (yy + 0.5) * wgt; sw += wgt; }
    }
    out.push({ k, stage: st.stage + (st.idle ? ' (idle)' : ''), variant, found: sw > 0, dx: sw ? sx / sw / k - x : null, dy: sw ? sy / sw / k - y : null });
  }
  return out;
}

window.cwArt = { placeholder, analyse, transform, crop, alignment, anchorCheck, STRUCTURE_COLUMNS };
document.body.dataset.ready = '1';
