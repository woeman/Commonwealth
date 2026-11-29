// Living Australian Economy: an interactive, animated presentation layer over the commissioned
// painting 'map.livingEconomy' (1586 x 992). The painting is never altered: it is shown whole
// (contain-fit), and everything live sits in independent layers (CSS grades, one Canvas 2D effects
// layer, and a layer of real <button> hotspots) that share the painting's coordinate box, so
// positions stay calibrated at every size and zoom.
//
//   const lm = livingMap(cx);  // { el, update(), destroy(), setOverlay(name, on) }
//   container.appendChild(lm.el); lm.update();
//
// cx: { sim, app: { settings }, go(deptId), openIndicator(id) }. Overlays: 'trade', 'activity',
// 'warnings', 'labels', 'development'. Signals and their mapping to the animation are documented in
// signals.js (v0.2) and src/world/activity.js (v0.3).
//
// v0.3: the canvas is the layered world renderer (world/renderer.js) over the same coordinate box,
// driven by the persistent development state (src/world/development.js) and quarterly activity
// (src/world/activity.js), both reconstructed from history so any past quarter can be shown
// (Through time). The camera (world/camera.js) is shared by every layer. Implemented policy can be
// followed through its transmission channels (transmission.js).

import { h, fmt, prefersReducedMotion, store } from '../dom.js';
import { asset } from '../../assets/registry.js';
import { IND_BY_ID } from '../../engine/indicators.js';
import { INDUSTRIES } from '../../data/industries.js';
import { signalsFrom, changeOf } from './signals.js';
import { HOTSPOTS, ZONES, GLYPHS, IMG_W, IMG_H } from './hotspots.js';
import { visualPrefs } from './world/quality.js';
import { createCamera } from './world/camera.js';
import { createWorldRenderer } from './world/renderer.js';
import { loadSpriteSheets } from './world/sheetLoader.js';
import { createTransmission } from './transmission.js';
import { timelineFor, frameAt, siteStates, summarise, compareFrames, FAMILIES, FAMILY_ORDER } from '../../world/development.js';
import { activityFor } from '../../world/activity.js';
import { modal } from '../app.js';
import { openDistrict, DISTRICT_FOR_HOTSPOT, DISTRICTS } from './districts/index.js';

export { signalsFrom };

const ART_ID = 'map.livingEconomy';
const OVERLAYS = ['activity', 'warnings', 'labels', 'trade', 'development'];
const OV_LABEL = { activity: 'Activity', warnings: 'Warnings', labels: 'Labels', trade: 'Trade routes', development: 'Development' };
const OV_KEY = 'cw.living.overlays.v1';
const MAX_ZOOM = 4;
const LEVEL_RANK = { foundations: 0, policymaker: 1, commonwealth: 2 };
const SEASON_LABEL = { summer: 'Summer', autumn: 'Autumn', winter: 'Winter', spring: 'Spring' };
// quick camera views (image px); the painting is artistic, so these are painted regions, not states
const VIEWS = [
  { id: 'nation', label: 'National overview', x: 793, y: 496, z: 1 },
  { id: 'southeast', label: 'South-eastern cities', x: 1190, y: 530, z: 2.4 },
  { id: 'west', label: 'Western capital and port', x: 290, y: 470, z: 2.4 },
  { id: 'mining', label: 'Mines and the north-west', x: 420, y: 230, z: 2.3 },
  { id: 'interior', label: 'Energy and the interior', x: 970, y: 250, z: 2.3 },
  { id: 'farms', label: 'The wheatbelt', x: 640, y: 560, z: 2.3 },
  { id: 'north', label: 'Northern port', x: 560, y: 110, z: 2.6 },
  { id: 'northeast', label: 'North-eastern coast', x: 1250, y: 220, z: 2.4 },
  { id: 'tasmania', label: 'Tasmania', x: 1040, y: 860, z: 2.6 },
];
const CLIMATE_TONE = { financial: 'bad', stagflation: 'bad', recession: 'bad', commodityBust: 'warn', slowdown: 'warn', overheating: 'warn', commodityBoom: 'good', expansion: 'good', steady: '' };
const IND_NAME = Object.fromEntries(INDUSTRIES.map((i) => [i.id, i.name]));
const EXTRA_META = { approvals: { label: 'Dwelling approvals', unit: 'k/yr' }, completions: { label: 'Dwelling completions', unit: 'k/yr' },
  dwellingInvestment: { label: 'Dwelling investment', unit: '$bn/yr', polarity: 'context', level: 'foundations' },
  businessInvestment: { label: 'Business investment', unit: '$bn/yr', polarity: 'context', level: 'foundations' } };
const metaOf = (id) => IND_BY_ID[id] || EXTRA_META[id] || null;

let uid = 0;

/** replaceChildren that skips null/false and flattens arrays (as h() does). */
function fill(el, ...kids) {
  el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
  return el;
}

// ---------------------------------------------------------------- engraved SVG pieces
function medallion(glyph) {
  const svg = h('svg', { class: 'lm-medal', viewBox: '0 0 32 32', 'aria-hidden': 'true', focusable: 'false' },
    h('circle', { class: 'lm-medal-halo', cx: 16, cy: 16, r: 15.2 }),
    h('circle', { class: 'lm-medal-disc', cx: 16, cy: 16, r: 13.2 }),
    h('circle', { class: 'lm-medal-ring', cx: 16, cy: 16, r: 13.2 }),
    h('circle', { class: 'lm-medal-fine', cx: 16, cy: 16, r: 11.1 }),
    // stepped Art Deco notches at the cardinal points
    h('path', { class: 'lm-medal-step', d: 'M14.6 1.6h2.8v1.2h-2.8zM15.3 .6h1.4v1M14.6 29.2h2.8v1.2h-2.8zM15.3 30.4h1.4v1M1.6 14.6v2.8h1.2v-2.8zM.6 15.3v1.4h1M29.2 14.6v2.8h1.2v-2.8zM30.4 15.3v1.4h1' }),
    h('g', { transform: 'translate(8.2 8.2) scale(.65)' }, h('path', { class: 'lm-medal-glyph', d: GLYPHS[glyph] || GLYPHS.tower })));
  return svg;
}
function diamondSvg() {
  return h('svg', { class: 'lm-diamond', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' },
    h('path', { class: 'lm-diamond-outer', d: 'M12 1.5 22.5 12 12 22.5 1.5 12z' }),
    h('path', { class: 'lm-diamond-inner', d: 'M12 5 19 12 12 19 5 12z' }),
    h('path', { class: 'lm-diamond-mark', d: 'M12 8.2v5.2M12 15.6v.2' }));
}
function arrowSvg(dir) {
  const d = dir > 0 ? 'M5 11 8 5l3 6z' : dir < 0 ? 'M5 5l3 6 3-6z' : 'M4.5 8h7M9 5.5 11.5 8 9 10.5';
  return h('svg', { class: 'lm-arrow', viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('path', { d }));
}

// ---------------------------------------------------------------- figures
function fmtValue(id, v) {
  if (!Number.isFinite(v)) return '—';
  const unit = metaOf(id)?.unit;
  switch (unit) {
    case '%': case '% GDP': return fmt.pct(v, 1);
    case '$bn/yr': return fmt.bn(v);
    case 'index': return fmt.idx(v);
    case 'US$': return `US$${v.toFixed(2)}`;
    case 'k/yr': return `${Math.round(v).toLocaleString('en-AU')}k a year`;
    case '0–100': return `${Math.round(v)} / 100`;
    case 'Mt/yr': return `${Math.round(v)} Mt a year`;
    default: return fmt.num(v, 1);
  }
}
/** One card row for a metric spec, or null when it does not exist at this level. */
function metricRow(sim, spec) {
  if (spec.industry) {
    const I = sim.state?.regions?.industries?.[spec.industry];
    if (!I || !Number.isFinite(I.growth)) return null;
    const g = I.growth;
    return {
      label: `${IND_NAME[spec.industry] || spec.industry} output`, value: fmt.signed(g, 1, '%') + ' y/y',
      dir: Math.abs(g) < 0.05 ? 0 : Math.sign(g), tone: g < -0.05 ? 'down' : g > 0.05 ? 'up' : 'flat',
      sub: Number.isFinite(I.share) ? `${I.share.toFixed(1)}% of real GDP` : '', scope: 'Industry (synthetic calibration)',
    };
  }
  const id = spec.ind;
  const meta = metaOf(id);
  const v = sim.state?.ind?.[id];
  if (!Number.isFinite(v)) return null;
  if (meta && (LEVEL_RANK[meta.level] ?? 0) > (LEVEL_RANK[sim.profile?.id] ?? 2)) return null;
  const c = changeOf(sim, id, 4);
  let dir = 0, sub = '';
  if (Number.isFinite(c.then)) {
    const isRate = ['%', '% GDP'].includes(meta?.unit);
    const d = isRate ? v - c.then : (c.then ? (v / c.then - 1) * 100 : 0);
    const span = c.k === 4 ? 'over the year' : `over ${c.k} quarter${c.k > 1 ? 's' : ''}`;
    sub = isRate ? `${fmt.pp(d)} ${span}` : `${fmt.signed(d, 1, '%')} ${span}`;
    dir = Math.abs(d) < (isRate ? 0.05 : 0.1) ? 0 : Math.sign(d);
  }
  const pol = meta?.polarity;
  const tone = dir === 0 ? 'flat' : pol === 'lower' ? (dir < 0 ? 'up' : 'down') : pol === 'higher' ? (dir > 0 ? 'up' : 'down') : 'neutral';
  return { id, label: meta?.label || id, value: fmtValue(id, v), dir, tone, sub, scope: 'National indicator' };
}

// ---------------------------------------------------------------- the component
export function livingMap(cx) {
  const sim = () => cx?.sim;
  const n = ++uid;
  const reduced = () => prefersReducedMotion(cx?.app?.settings);
  const url = asset(ART_ID);
  let hasArt = !!url;
  let destroyed = false;

  const saved = store.get(OV_KEY, null);
  const ov = { activity: true, warnings: true, labels: false, trade: false, development: false, ...(saved && typeof saved === 'object' ? saved : {}) };
  for (const k of Object.keys(ov)) if (!OVERLAYS.includes(k)) delete ov[k];

  // the shared camera: zoom z (1 = whole painting) and the image point at the centre of the stage
  // resolved visual preferences, memoised per animation frame (settings can change at any time)
  let prefsMemo = null, prefsAt = -1;
  const prefs = () => { const now = performance.now(); if (!prefsMemo || now - prefsAt > 250) { prefsMemo = visualPrefs(cx?.app?.settings); prefsAt = now; } return prefsMemo; };
  const cam = createCamera({ w: IMG_W, h: IMG_H, maxZoom: MAX_ZOOM, reduced: () => prefs().still, onChange: () => { applyView(); kick(); } });
  const view = cam.view;
  let W = 0, H = 0, S = 1, tx = 0, ty = 0, dpr = 1;

  let sig = null;              // latest signals (v0.2 table, used by the legend and the pulses)
  let wst = null;              // { frame, sites, act } for the quarter on show
  let viewT = null;            // null = the present; else a past quarter (Through time)
  let compare = null;          // { t, wipe } split view: left = quarter t, right = the present
  let clock = 0, lastTs = 0, lastDraw = 0, raf = 0, visible = true;

  // ---------------- DOM
  const art = h('img', { class: 'lm-art', alt: 'Painted bird’s-eye illustration of the Australian economy: mines, farms, ports, factories and cities. An artistic impression, not a map.', draggable: 'false', decoding: 'async', width: IMG_W, height: IMG_H });
  const backdrop = h('img', { class: 'lm-backdrop', alt: '', 'aria-hidden': 'true', draggable: 'false', decoding: 'async' });
  const gSeason = h('div', { class: 'lm-grade lm-grade-season' });
  const gDesat = h('div', { class: 'lm-grade lm-grade-desat' });
  const gGloom = h('div', { class: 'lm-grade lm-grade-gloom' });
  const gHaze = h('div', { class: 'lm-grade lm-grade-haze' });
  const world = h('div', { class: 'lm-world', style: { width: IMG_W + 'px', height: IMG_H + 'px' } }, art, gSeason, gDesat, gGloom, gHaze);
  const canvas = h('canvas', { class: 'lm-fx', 'aria-hidden': 'true' });
  const pins = h('div', { class: 'lm-pins' });
  const warnLayer = h('div', { class: 'lm-warns' });
  const viewport = h('div', {
    class: 'lm-viewport', tabindex: '0', role: 'group',
    'aria-label': 'Living economy painting. Drag or use the arrow keys to pan, plus and minus to zoom, 0 to reset. Tab to the sector markers.',
  }, world, canvas, warnLayer, pins);
  const tip = h('div', { class: 'lm-tip', role: 'tooltip', id: `lm-tip-${n}`, hidden: true });
  const cardId = `lm-card-${n}`;
  const card = h('section', { class: 'lm-card', id: cardId, role: 'dialog', 'aria-modal': 'false', hidden: true, tabindex: '-1' });

  const dateEl = h('span', { class: 'lm-date' });
  const condEl = h('span', { class: 'lm-cond' });
  const cartouche = h('div', { class: 'lm-cartouche' },
    h('div', { class: 'lm-cartouche-title' }, 'The Living Economy'),
    h('div', { class: 'lm-cartouche-meta' }, dateEl, h('span', { class: 'lm-sep', 'aria-hidden': 'true' }, '◆'), condEl));

  const ovButtons = {};
  const ovGroup = h('div', { class: 'lm-ctl-group', role: 'group', 'aria-label': 'Overlays' },
    OVERLAYS.map((k) => (ovButtons[k] = h('button', { class: 'lm-ctl lm-ctl-ov', type: 'button', 'aria-pressed': String(!!ov[k]), dataset: { ov: k }, onClick: () => api.setOverlay(k, !ov[k]) }, OV_LABEL[k]))));
  const zoomIn = h('button', { class: 'lm-ctl lm-ctl-sq', type: 'button', 'aria-label': 'Zoom in', title: 'Zoom in', onClick: () => zoomBy(1.5) }, '+');
  const zoomOut = h('button', { class: 'lm-ctl lm-ctl-sq', type: 'button', 'aria-label': 'Zoom out', title: 'Zoom out', onClick: () => zoomBy(1 / 1.5) }, '−');
  const zoomReset = h('button', { class: 'lm-ctl lm-ctl-sq', type: 'button', 'aria-label': 'Return to the national overview (H)', title: 'Return to the national overview (H)', onClick: () => cam.home() },
    h('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('path', { d: 'M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10' })));
  const legendBtn = h('button', { class: 'lm-ctl lm-ctl-legend', type: 'button', 'aria-expanded': 'false', 'aria-controls': `lm-legend-${n}`, onClick: () => toggleLegend() }, 'What the animation shows');
  const mapBtn = h('button', { class: 'lm-ctl lm-ctl-map', type: 'button', onClick: () => openAnalytical() }, 'Analytical map');
  const viewSel = h('select', { class: 'lm-ctl lm-views', 'aria-label': 'Go to a region of the painting', 'data-test': 'lm-views', onChange: (e) => { const v = VIEWS.find((x) => x.id === e.target.value); if (v) cam.flyTo(v); e.target.value = ''; } },
    h('option', { value: '' }, 'Go to…'), VIEWS.map((v) => h('option', { value: v.id }, v.label)));
  const timeBtn = h('button', { class: 'lm-ctl lm-ctl-time', type: 'button', 'aria-expanded': 'false', 'data-test': 'lm-time', onClick: () => toggleTime() }, 'Through time');
  const txBtn = h('button', { class: 'lm-ctl lm-ctl-tx', type: 'button', 'data-test': 'lm-tx-open', onClick: () => openDecisions() }, 'Decisions in motion');
  // small stages: overlays, Go to and the view buttons fold into one Map options panel
  const optsBtn = h('button', { class: 'lm-ctl lm-ctl-sq lm-ctl-more', type: 'button', 'aria-label': 'Map options', title: 'Map options', 'aria-expanded': 'false', 'aria-controls': `lm-opts-${n}`, 'data-test': 'lm-opts', onClick: () => toggleOpts() },
    h('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('path', { d: 'M2.5 4h11M2.5 8h11M2.5 12h11' })));
  const zoomGroup = h('div', { class: 'lm-ctl-group lm-zoom', role: 'group', 'aria-label': 'Camera' }, zoomIn, zoomOut, zoomReset, viewSel, optsBtn);
  const optsPanel = h('div', { class: 'lm-opts', id: `lm-opts-${n}` },
    ovGroup,
    h('div', { class: 'lm-ctl-group lm-ctl-stack' }, legendBtn, mapBtn, timeBtn, txBtn));
  const controls = h('div', { class: 'lm-controls' }, zoomGroup, optsPanel);
  const legend = h('div', { class: 'lm-legend', id: `lm-legend-${n}`, hidden: true });
  const note = h('div', { class: 'lm-note' }, 'Artistic impression, not to scale. Figures are model values; building counts are illustrative.');
  const climateEl = h('div', { class: 'lm-climate', 'aria-live': 'polite' });
  const histBanner = h('div', { class: 'lm-hist', hidden: true, role: 'status' });
  const timeBar = h('div', { class: 'lm-timebar', hidden: true, role: 'group', 'aria-label': 'The Commonwealth through time' });
  const wipe = h('div', { class: 'lm-wipe', hidden: true, 'aria-hidden': 'true' }, h('span', { class: 'lm-wipe-lab lm-wipe-l' }), h('span', { class: 'lm-wipe-lab lm-wipe-r' }, 'Now'), h('span', { class: 'lm-wipe-handle' }));
  const txHost = h('div', { class: 'lm-tx-host' });
  const fallback = h('div', { class: 'lm-fallback', hidden: true });

  const el = h('div', { class: 'lm', dataset: { art: '' } }, h('div', { class: 'lm-ocean', 'aria-hidden': 'true' }), backdrop, viewport, wipe, cartouche, climateEl, histBanner, controls, legend, timeBar, note, fallback, txHost, tip, card);

  // ---------------- art and fallback
  function showFallback() {
    hasArt = false;
    el.classList.add('lm-no-art');
    art.removeAttribute('src'); backdrop.removeAttribute('src');
    renderFallback();
    fallback.hidden = false;
    kick();
  }
  if (hasArt) {
    art.addEventListener('error', showFallback, { once: true });
    art.src = url;
    backdrop.src = url;
  } else {
    el.classList.add('lm-no-art');
  }

  // ---------------- hotspot buttons
  const pinEls = {};
  for (const hs of HOTSPOTS) {
    const b = h('button', {
      class: 'lm-pin', type: 'button', dataset: { id: hs.id },
      'aria-label': `${hs.name}: ${hs.cat}. Open details.`, 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': cardId,
      onClick: (e) => {
        e.stopPropagation();
        // on touch, overlapping medallions resolve to the one whose centre is nearest the finger
        let id = hs.id;
        if (lastPtr !== 'mouse' && e.detail) { const [px, py] = localXY(e.clientX, e.clientY); id = nearestPin(px, py, TAP_REACH * 1.5) || hs.id; }
        toggleCard(id, pinEls[id]);
      },
      onPointerenter: (e) => { if (e.pointerType === 'mouse' && canHover()) showTip(hs.id, b); }, onPointerleave: () => hideTip(),
      onFocus: () => { if (keyboardFocus(b)) showTip(hs.id, b); }, onBlur: () => hideTip(),
    }, medallion(hs.glyph), h('span', { class: 'lm-pin-label' }, hs.name));
    pinEls[hs.id] = b;
    pins.appendChild(b);
  }
  const HS = Object.fromEntries(HOTSPOTS.map((x) => [x.id, x]));
  // tooltips follow the mouse or the keyboard; a tap opens the card instead (no tip left stranded)
  const canHover = () => { try { return !matchMedia('(hover: none)').matches; } catch { return true; } };
  function keyboardFocus(node) { try { return node.matches(':focus-visible'); } catch { return lastPtr === 'mouse'; } }

  // ---------------- layout and view
  function applyView() {
    S = cam.S; tx = cam.tx; ty = cam.ty;
    world.style.transform = `translate(${tx}px, ${ty}px) scale(${S})`;
    for (const hs of HOTSPOTS) {
      pinEls[hs.id].style.transform = `translate(${(tx + hs.pos[0] * S).toFixed(1)}px, ${(ty + hs.pos[1] * S).toFixed(1)}px)`;
    }
    for (const w of warnLayer.children) {
      const z = ZONES[w.dataset.zone];
      if (z) w.style.transform = `translate(${(tx + z.pos[0] * S).toFixed(1)}px, ${(ty + z.pos[1] * S).toFixed(1)}px)`;
    }
    el.style.setProperty('--lm-s', S.toFixed(4));
    el.classList.toggle('lm-zoomed', view.z > 1.01);
    zoomOut.disabled = view.z <= 1.001;
    zoomIn.disabled = view.z >= MAX_ZOOM - 0.001;
    if (openId) placeCard();
  }
  function setView(v, animate) {
    if (animate) cam.flyTo({ x: v.cx, y: v.cy, z: v.z }, { arc: false, dur: 380 });
    else cam.set(v);
  }
  const zoomAt = (factor, px, py, animate) => cam.zoomAt(factor, px, py, animate);
  const zoomBy = (f) => zoomAt(f, (W - cam.inset.right) / 2, (H - cam.inset.bottom) / 2, true);

  function resize() {
    const r = viewport.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(prefs().dprMax, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    cam.resize(W, H);
    el.style.setProperty('--lm-h', Math.round(H) + 'px');
    if (el.classList.contains('lm-opts-open') && !phoneControls()) toggleOpts(false);
    applyView();
    if (openId && (sheetMode() || null) !== dockedMode) dockCard(openId);
    kick(true);
  }

  // ---------------- pointer and keyboard
  // One finger (or the mouse) drags with inertia; two fingers pinch-zoom about their midpoint and pan
  // together. A touch that starts on a marker can still drag or pinch: the marker's click is then
  // swallowed. A tap that misses every marker opens the nearest one within reach (small screens put
  // the medallions close together), otherwise it closes the open card.
  const ptrs = new Map();
  let drag = null, pinch = null, lastPtr = 'mouse', swallowAt = 0;
  const TAP_REACH = 30;
  const localXY = (x, y) => { const r = viewport.getBoundingClientRect(); return [x - r.left, y - r.top]; };
  function pinchState() {
    const [a, b] = [...ptrs.values()];
    const [mx, my] = localXY((a.x + b.x) / 2, (a.y + b.y) / 2);
    return { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), mx, my };
  }
  function nearestPin(px, py, reach) {
    if (!hasArt) return null;
    let best = null, bd = reach;
    for (const hs of HOTSPOTS) {
      const [sx, sy] = cam.toScreen(hs.pos[0], hs.pos[1]);
      const d = Math.hypot(sx - px, sy - py);
      if (d < bd) { bd = d; best = hs.id; }
    }
    return best;
  }
  viewport.addEventListener('pointerdown', (e) => {
    lastPtr = e.pointerType || 'mouse';
    if (lastPtr === 'mouse' && e.button !== 0) return;
    const onMarker = !!e.target.closest('.lm-pin, .lm-warn');
    if (onMarker && lastPtr === 'mouse') return;
    cam.stop();
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!onMarker) viewport.setPointerCapture?.(e.pointerId);
    if (ptrs.size === 1) {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0, moved: false, marker: onMarker };
    } else if (ptrs.size === 2 && hasArt) {
      pinch = pinchState();
      if (drag) drag.moved = true;
      hideTip();
      el.classList.add('lm-dragging');
    }
  });
  viewport.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (pinch && ptrs.size >= 2) {
      const q = pinchState();
      cam.pinchTo(q.d / pinch.d, pinch.mx, pinch.my, q.mx, q.my);
      pinch = q;
      if (compare) placeWipe();
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < (lastPtr === 'mouse' ? 4 : 8)) return;
    drag.moved = true;
    el.classList.add('lm-dragging');
    hideTip();
    const now = performance.now(), ddt = Math.max(1, now - drag.lt);
    drag.vx = 0.7 * drag.vx + 0.3 * (e.clientX - drag.lx) / ddt; drag.vy = 0.7 * drag.vy + 0.3 * (e.clientY - drag.ly) / ddt;
    cam.panBy(e.clientX - drag.lx, e.clientY - drag.ly);
    drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now;
    if (compare) placeWipe();
  });
  const endDrag = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (pinch) {
      if (ptrs.size >= 2) { pinch = pinchState(); return; }
      pinch = null;
      if (ptrs.size === 1) {   // carry on dragging with the finger that stays down, without a fling
        const [[id, p]] = [...ptrs.entries()];
        drag = { id, x: p.x, y: p.y, lx: p.x, ly: p.y, lt: performance.now(), vx: 0, vy: 0, moved: true, marker: drag?.marker };
        return;
      }
    }
    if (!drag || ptrs.size) return;
    const wasTap = !drag.moved && e.type === 'pointerup';
    if (drag.moved && performance.now() - drag.lt < 80 && e.type === 'pointerup') cam.fling(drag.vx, drag.vy);
    if (drag.moved && drag.marker) swallowAt = performance.now();
    const marker = drag.marker;
    drag = null;
    el.classList.remove('lm-dragging');
    if (!wasTap || marker) return;
    if (el.classList.contains('lm-opts-open')) { toggleOpts(false); return; }
    const [px, py] = localXY(e.clientX, e.clientY);
    const near = lastPtr !== 'mouse' && nearestPin(px, py, TAP_REACH);
    if (near) { toggleCard(near, pinEls[near]); return; }
    if (openId) closeCard(false);
  };
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  // a marker that was dragged or pinched from must not also open
  viewport.addEventListener('click', (e) => {
    if (performance.now() - swallowAt < 450 && e.target.closest('.lm-pin, .lm-warn')) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  viewport.addEventListener('wheel', (e) => {
    if (!hasArt) return;
    e.preventDefault();
    const r = viewport.getBoundingClientRect();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomAt(Math.exp(-dy * 0.0016), e.clientX - r.left, e.clientY - r.top, false);
  }, { passive: false });
  viewport.addEventListener('dblclick', (e) => {
    if (!hasArt || e.target.closest('.lm-pin, .lm-warn')) return;
    const r = viewport.getBoundingClientRect();
    if (view.z >= MAX_ZOOM - 0.01) cam.home();
    else zoomAt(1.8, e.clientX - r.left, e.clientY - r.top, true);
  });
  viewport.addEventListener('keydown', (e) => {
    if (e.target !== viewport) return;
    const step = 80 / S;
    const k = e.key;
    if (k === 'ArrowLeft') setView({ ...view, cx: view.cx - step }, true);
    else if (k === 'ArrowRight') setView({ ...view, cx: view.cx + step }, true);
    else if (k === 'ArrowUp') setView({ ...view, cy: view.cy - step }, true);
    else if (k === 'ArrowDown') setView({ ...view, cy: view.cy + step }, true);
    else if (k === '+' || k === '=') zoomBy(1.5);
    else if (k === '-' || k === '_') zoomBy(1 / 1.5);
    else if (k === '0' || k === 'h' || k === 'H' || k === 'Home') cam.home();
    else return;
    e.preventDefault();
  });
  const onDocKey = (e) => {
    if (e.key !== 'Escape') return;
    if (district) { e.stopPropagation(); closeDistrict(); }
    else if (tx_.active) { e.stopPropagation(); tx_.stop(); }
    else if (openId) { e.stopPropagation(); closeCard(true); }
    else if (!legend.hidden) { toggleLegend(false); legendBtn.focus(); }
    else if (el.classList.contains('lm-opts-open')) { toggleOpts(false); optsBtn.focus(); }
  };
  el.addEventListener('keydown', onDocKey);
  const onVis = () => { if (!document.hidden) kick(true); };
  // pause when the map is scrolled or covered out of view (as well as when the page is hidden)
  const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((ents) => { visible = ents.some((x) => x.isIntersecting); if (visible) kick(true); }) : null;
  io?.observe(el);
  document.addEventListener('visibilitychange', onVis);

  // ---------------- tooltip
  function headline(hs) {
    const s = sim();
    for (const m of hs.metrics) { const r = s && metricRow(s, m); if (r) return r; }
    return null;
  }
  function showTip(id, anchor) {
    if (openId === id) return;
    const hs = HS[id];
    const r = headline(hs);
    fill(tip,
      h('div', { class: 'lm-tip-cat' }, hs.cat),
      h('div', { class: 'lm-tip-name' }, hs.name),
      r && h('div', { class: 'lm-tip-fig' }, h('span', null, r.label), h('b', { class: 'lm-tone-' + r.tone }, arrowSvg(r.dir), r.value)),
      warningsFor(hs).length ? h('div', { class: 'lm-tip-warn' }, warningsFor(hs).map((w) => w.title).join(' · ')) : null);
    tip.hidden = false;
    placeFloating(tip, anchor, 14);
  }
  function hideTip() { tip.hidden = true; }

  function placeFloating(box, anchor, gap) {
    const er = el.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    const bw = box.offsetWidth, bh = box.offsetHeight;
    const ax = ar.left + ar.width / 2 - er.left, ay = ar.top + ar.height / 2 - er.top;
    let x = ax + gap, y = ay - bh / 2;
    if (x + bw > er.width - 10) x = ax - gap - bw;
    if (x < 10) x = Math.max(10, Math.min(er.width - bw - 10, ax - bw / 2));
    y = Math.max(10, Math.min(er.height - bh - 10, y));
    box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  // ---------------- warnings
  function warningsFor(hs) {
    const list = sig?.warnings || [];
    return list.filter((w) => w.zones.some((z) => hs.zones.includes(z)));
  }
  function renderWarnings() {
    fill(warnLayer);
    if (!ov.warnings || !sig) return;
    const byZone = {};
    for (const w of sig.warnings) for (const z of w.zones) if (ZONES[z]) (byZone[z] = byZone[z] || []).push(w);
    for (const [z, list] of Object.entries(byZone)) {
      const zone = ZONES[z];
      const titles = list.map((w) => w.title);
      const target = zone.hotspot && HS[zone.hotspot];
      const b = h('button', {
        class: 'lm-warn' + (list.some((w) => w.severity >= 0.9) ? ' lm-warn-severe' : ''), type: 'button', dataset: { zone: z },
        'aria-label': `Warning: ${titles.join(', ')}. ${target ? 'Open ' + target.name + ' details.' : 'National shock shown where it is most felt.'}`,
        onPointerenter: (e) => { if (e.pointerType === 'mouse' && canHover()) showWarnTip(b, list, zone); }, onPointerleave: hideTip, onFocus: () => { if (keyboardFocus(b)) showWarnTip(b, list, zone); }, onBlur: hideTip,
        onClick: (e) => { e.stopPropagation(); if (target) toggleCard(target.id, pinEls[target.id]); },
      }, diamondSvg());
      warnLayer.appendChild(b);
    }
    applyView();
  }
  function showWarnTip(anchor, list, zone) {
    fill(tip,
      h('div', { class: 'lm-tip-cat lm-tip-cat-warn' }, zone.label || 'Warning'),
      list.map((w) => h('div', { class: 'lm-tip-name' }, w.title)),
      h('div', { class: 'lm-tip-note' }, list.some((w) => w.kind === 'shock') ? 'Active shock in the national model, shown where it is typically felt. Not a local measurement.' : 'Detected by the model from national conditions. Not a local measurement.'));
    tip.hidden = false;
    placeFloating(tip, anchor, 14);
  }

  // ---------------- card
  let openId = null, openAnchor = null, dockedMode = null;
  function toggleCard(id, anchor) { if (openId === id) closeCard(true); else openCard(id, anchor); }
  function openCard(id, anchor) {
    if (openId && pinEls[openId]) { pinEls[openId].setAttribute('aria-expanded', 'false'); pinEls[openId].classList.remove('lm-pin-open'); }
    openId = id; openAnchor = anchor || pinEls[id];
    hideTip();
    renderCard();
    card.hidden = false;
    pinEls[id]?.setAttribute('aria-expanded', 'true');
    pinEls[id]?.classList.add('lm-pin-open');
    placeCard();
    dockCard(id);
    card.focus({ preventScroll: true });
  }
  function closeCard(returnFocus) {
    if (!openId) return;
    const pin = pinEls[openId];
    pin?.setAttribute('aria-expanded', 'false');
    pin?.classList.remove('lm-pin-open');
    openId = null; openAnchor = null;
    card.hidden = true;
    card.classList.remove('lm-card-sheet-b', 'lm-card-sheet-r');
    dockedMode = null;
    if (cam.inset.bottom || cam.inset.right) cam.setInset({});
    if (returnFocus && pin && pin.isConnected && !el.classList.contains('lm-no-art')) pin.focus({ preventScroll: true });
  }
  function placeCard() {
    if (!openId || card.hidden) return;
    if (!hasArt) { card.style.transform = ''; card.classList.add('lm-card-centred'); return; }
    card.classList.remove('lm-card-centred');
    const mode = sheetMode();
    card.classList.toggle('lm-card-sheet-b', mode === 'bottom');
    card.classList.toggle('lm-card-sheet-r', mode === 'right');
    if (mode) { card.style.transform = ''; return; }
    placeFloating(card, openAnchor || pinEls[openId], 22);
  }
  /** On phones the card docks to an edge; the camera keeps the chosen medallion in the free area. */
  function dockCard(id) {
    const mode = sheetMode(), hs = HS[id];
    dockedMode = mode;
    if (!mode || !hs) { if (cam.inset.bottom || cam.inset.right) cam.setInset({}); return; }
    const inset = mode === 'bottom' ? { bottom: card.offsetHeight } : { right: card.offsetWidth };
    cam.setInset(inset, { x: hs.pos[0], y: hs.pos[1] });
  }
  function renderCard() {
    const hs = HS[openId];
    const s = sim();
    if (!hs || !s) return;
    const rows = [];
    const regions = !!s.state?.regions;
    for (const m of hs.metrics) {
      if (m.industry && !regions) continue;
      const r = metricRow(s, m);
      if (r) rows.push(r);
      if (rows.length >= 4) break;
    }
    const warns = warningsFor(hs);
    const dept = hs.dept(s), deptLabel = hs.deptLabel(s);
    const lvl = LEVEL_RANK[s.profile?.id] ?? 2;
    const chartId = [].concat(hs.chart || []).find((id) => IND_BY_ID[id] && Number.isFinite(s.state?.ind?.[id]) && (LEVEL_RANK[IND_BY_ID[id].level] ?? 0) <= lvl);
    const chartMeta = chartId && IND_BY_ID[chartId];
    const titleId = `${cardId}-t`;
    card.setAttribute('aria-labelledby', titleId);
    fill(card,
      h('div', { class: 'lm-card-frame', 'aria-hidden': 'true' }),
      h('header', { class: 'lm-card-head' },
        h('div', { class: 'lm-card-medal', 'aria-hidden': 'true' }, medallion(hs.glyph)),
        h('div', null, h('div', { class: 'lm-card-cat' }, hs.cat), h('h3', { class: 'lm-card-title', id: titleId }, hs.name)),
        h('button', { class: 'lm-card-close', type: 'button', 'aria-label': 'Close', onClick: () => closeCard(true) },
          h('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('path', { d: 'M4 4l8 8M12 4l-8 8' })))),
      h('p', { class: 'lm-card-desc' }, hs.desc),
      h('div', { class: 'lm-rule', 'aria-hidden': 'true' }),
      rows.length ? h('dl', { class: 'lm-figs' }, rows.map((r) => h('div', { class: 'lm-fig' },
        h('dt', null, r.label, h('span', { class: 'lm-scope' }, r.scope)),
        h('dd', null, h('span', { class: 'lm-fig-val lm-tone-' + r.tone }, arrowSvg(r.dir), r.value), r.sub ? h('span', { class: 'lm-fig-sub' }, r.sub) : null))))
        : h('p', { class: 'lm-card-empty' }, 'No live figures for this sector at this level.'),
      warns.length ? h('div', { class: 'lm-card-warn', role: 'note' }, diamondSvg(), h('div', null,
        h('strong', null, warns.map((w) => w.title).join(' · ')),
        h('span', null, warns.some((w) => w.kind === 'shock') ? 'Active shock in the national model. It is shown here because this is where it is typically felt; the painting does not report local outcomes.' : 'Detected by the model from national conditions; not a local measurement.'))) : null,
      h('div', { class: 'lm-card-actions' },
        h('button', { class: 'lm-btn lm-btn-primary', type: 'button', onClick: () => { closeCard(false); cx?.go?.(dept); } }, `Open ${deptLabel}`),
        chartMeta ? h('button', { class: 'lm-btn', type: 'button', onClick: () => cx?.openIndicator?.(chartId) }, `Chart: ${chartMeta.label}`) : null,
        DISTRICT_FOR_HOTSPOT[hs.id] ? h('button', { class: 'lm-btn lm-enter-district', type: 'button', 'data-test': 'lm-enter-district', onClick: () => enterDistrict(hs.id) }, `Go closer: ${DISTRICTS[DISTRICT_FOR_HOTSPOT[hs.id]]?.name || 'district'}`) : null),
      h('p', { class: 'lm-card-foot' }, 'The painted scene is illustrative: its buildings are not simulated places.'));
  }

  // ---------------- legend
  const LEGEND_ROWS = [
    ['shipping', 'Ships leaving port', 'Export volume and its growth; fewer during shipping disruptions, trade wars or export bans'],
    ['inbound', 'Ships arriving', 'Import volume and its growth'],
    ['rail', 'Freight train', regionsText('Mining output growth', 'Commodity prices') + ' and exports'],
    ['industry', 'Factory smoke', regionsText('Manufacturing output growth', 'Business investment growth') + ' and the output gap'],
    ['power', 'Power-station steam', regionsText('Electricity, gas and water output', 'The output gap')],
    ['construction', 'Cranes and site dust', 'Dwelling investment and approvals'],
    ['traffic', 'Traffic on city roads', 'Household consumption growth and the output gap'],
    ['cityGlow', 'Glow over commercial centres', 'Output gap and unemployment'],
    ['renew', 'Shimmer at wind and solar', 'Renewable breakthroughs and emissions falling relative to output'],
    ['tradeX', 'Trade routes (overlay)', 'Line weight from export and import volumes'],
  ];
  function regionsText(a, b) { return sim()?.state?.regions ? a : b; }
  // ---------------- small stages: options panel and docked cards
  /** 'bottom' on narrow stages (portrait phones), 'right' on short touch stages (landscape phones). */
  function sheetMode() {
    if (!hasArt) return null;
    const r = el.getBoundingClientRect();
    if (r.width && r.width <= 560) return 'bottom';
    if (r.height && r.height <= 420 && coarse()) return 'right';
    return null;
  }
  const coarse = () => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } };
  const phoneControls = () => { const r = el.getBoundingClientRect(); return (r.width && r.width <= 760) || (r.height && r.height <= 420 && coarse()); };
  function toggleOpts(force) {
    const open = force ?? !el.classList.contains('lm-opts-open');
    if (open && !phoneControls()) return;
    el.classList.toggle('lm-opts-open', open);
    optsBtn.setAttribute('aria-expanded', String(open));
    // Go to… lives in the camera group on wide stages and at the top of the panel on phones
    if (open) { optsPanel.prepend(viewSel); closeCard(false); hideTip(); }
    else if (viewSel.parentNode !== zoomGroup) zoomGroup.insertBefore(viewSel, optsBtn);
  }
  optsPanel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && !b.classList.contains('lm-ctl-ov') && el.classList.contains('lm-opts-open')) toggleOpts(false);
  });
  viewSel.addEventListener('change', () => { if (el.classList.contains('lm-opts-open')) toggleOpts(false); });

  function toggleLegend(force) {
    const open = force ?? legend.hidden;
    legend.hidden = !open;
    legendBtn.setAttribute('aria-expanded', String(open));
    if (open) renderLegend();
  }
  function renderLegend() {
    if (legend.hidden || !sig) return;
    const sea = SEASON_LABEL[sig.season];
    fill(legend,
      h('div', { class: 'lm-legend-head' }, h('h3', null, 'What the animation shows'),
        h('button', { class: 'lm-card-close', type: 'button', 'aria-label': 'Close legend', onClick: () => { toggleLegend(false); legendBtn.focus(); } },
          h('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('path', { d: 'M4 4l8 8M12 4l-8 8' })))),
      h('p', { class: 'lm-legend-lede' }, 'Each motif is driven by a national model signal, not by local data. The bar shows its current strength; the middle mark is normal.'),
      h('ul', { class: 'lm-legend-list' }, LEGEND_ROWS.map(([k, name, desc]) => {
        const v = Math.max(0, Math.min(1, k === 'tradeX' ? (sig.tradeX + sig.tradeM) / 2 : sig[k]));
        return h('li', null, h('div', { class: 'lm-legend-name' }, name, h('span', { class: 'lm-meter', role: 'img', 'aria-label': `${Math.round(v * 100)} out of 100` }, h('span', { style: { width: (v * 100).toFixed(0) + '%' } }))),
          h('div', { class: 'lm-legend-desc' }, (sim()?.state?.regions && /output/.test(desc) ? desc + ' (industry, synthetic calibration)' : desc).replace(/^./, (c) => c.toUpperCase())));
      }),
      h('li', null, h('div', { class: 'lm-legend-name' }, 'Light and weather'),
        h('div', { class: 'lm-legend-desc' }, `${sea} tint from the quarter. An overcast grade appears in slowdowns and recessions${sig.gloom > 0 ? ' (now)' : ''}; a warm haze during drought, heatwaves and bushfires${sig.haze > 0 ? ' (now)' : ''}.`)),
      h('li', null, h('div', { class: 'lm-legend-name' }, h('span', { class: 'lm-legend-diamond', 'aria-hidden': 'true' }, diamondSvg()), 'Warning diamonds'),
        h('div', { class: 'lm-legend-desc' }, 'Active shocks and crises, placed where they are typically felt.')),
      h('li', null, h('div', { class: 'lm-legend-name' }, 'Local climate effects'),
        h('div', { class: 'lm-legend-desc' }, 'A warm haze over the factories and power station when costs are rising; dimmed lights in the financial district under financial stress; browning farmland, smoke plumes or storms only when the shock system has a drought, bushfire or cyclone. Weather is never caused by policy.'))),
      developmentLegend(),
      reduced() ? h('p', { class: 'lm-legend-lede' }, 'Reduced motion is on: the scene is shown as a still frame.') : null);
  }

  function developmentLegend() {
    if (!wst?.frame) return null;
    const sum = summarise(wst.frame);
    return h('div', { class: 'lm-legend-dev' },
      h('h4', null, 'How the country is developing'),
      h('p', { class: 'lm-legend-lede' }, 'New structures follow modelled stocks: the dwelling stock, the public and private capital stocks, industry output and the economy’s emissions intensity. Each building marks a step in that stock; the number of buildings is illustrative, not a count. Built capacity is never demolished by a downturn: it stands idle instead.'),
      h('table', { class: 'lm-dev-table' },
        h('thead', null, h('tr', null, h('th', null, 'Family'), h('th', null, 'Index'), h('th', null, 'Built'), h('th', null, 'Under way'), h('th', null, 'Planned'), h('th', null, 'Source'))),
        h('tbody', null, FAMILY_ORDER.map((f) => {
          const F = wst.frame.fam[f], b = sum[f];
          return h('tr', null, h('th', { scope: 'row' }, FAMILIES[f].label, h('small', null, FAMILIES[f].funding === 'public' ? 'government funded' : FAMILIES[f].funding === 'mixed' ? 'private, policy driven' : 'private')),
            h('td', null, fmt.signed((F.level - 1) * 100, 1, '%')),
            h('td', null, String(b.built), b.idle ? h('small', null, ` ${b.idle} idle`) : null, b.ageing ? h('small', null, ` ${b.ageing} ageing`) : null),
            h('td', null, String(b.underway), b.stalled ? h('small', null, ` ${b.stalled} stalled`) : null),
            h('td', null, String(b.planned)),
            h('td', null, h('small', null, wst.frame.src?.[f] || '')));
        }))),
      h('p', { class: 'lm-legend-lede' }, `Index: change in the ${'driving stock'} since the game began. New housing is shared between the painted cities by ${wst.frame.regionSource}.`));
  }

  // ---------------- fallback (no artwork)
  function renderFallback() {
    fill(fallback,
      h('div', { class: 'lm-fallback-panel' },
        h('div', { class: 'lm-cartouche-title' }, 'Sectors of the economy'),
        h('div', { class: 'lm-rule', 'aria-hidden': 'true' }),
        h('ul', { class: 'lm-fallback-list' }, HOTSPOTS.map((hs) => {
          const w = warningsFor(hs).length;
          return h('li', null, h('button', { class: 'lm-fallback-item' + (w ? ' lm-has-warn' : ''), type: 'button', 'aria-haspopup': 'dialog', 'aria-label': `${hs.name}: ${hs.cat}${w ? '. Warning active' : ''}. Open details.`,
            onClick: (e) => openCard(hs.id, e.currentTarget) }, medallion(hs.glyph), h('span', null, h('b', null, hs.name), h('small', null, hs.cat)), w ? diamondSvg() : null));
        }))));
  }

  function openAnalytical() {
    const s = sim();
    cx?.go?.(s?.state?.regions ? 'map' : 'stats');
  }

  // ---------------- the world for a quarter (present or past), reconstructed from history
  function worldAt(t) {
    const s = sim();
    if (!s) return null;
    try {
      const tl = timelineFor(s);
      const frame = frameAt(tl, t ?? undefined);
      if (!frame) return null;
      return { frame, sites: siteStates(frame), act: activityFor(s, frame.t) };
    } catch (e) { console.error(e); return null; }
  }
  function renderClimate() {
    const c = wst?.act?.climate;
    if (!c) { fill(climateEl); return; }
    fill(climateEl,
      h('span', { class: 'lm-climate-k' }, 'Economic climate'),
      h('b', { class: 'lm-climate-v lm-tone-' + (CLIMATE_TONE[c.kind] || '') }, c.label),
      c.tags.length ? h('span', { class: 'lm-climate-tags' }, c.tags.join(' · ')) : null,
      dials(wst.act));
  }
  function dials(a) {
    const row = (label, v, hint) => h('span', { class: 'lm-dial', title: hint }, h('i', null, label), h('span', { class: 'lm-meter', role: 'img', 'aria-label': `${label}: ${Math.round(v * 100)} out of 100, 50 is normal` }, h('span', { style: { width: (Math.max(0, Math.min(1, v)) * 100).toFixed(0) + '%' } })));
    return h('span', { class: 'lm-dials' },
      row('Demand', a.demand, 'Output gap: spending against capacity'),
      row('Costs', 0.5 + a.costs / 2, 'Cost pressure: inflation above target, energy prices, cost-push'),
      row('Credit', a.credit, 'Credit conditions (lower = tighter)'),
      row('Trade', a.ports, 'Import and export volumes; disruptions'));
  }

  // ---------------- signals -> layers
  function applySignals() {
    const s = sim();
    if (!s) return;
    try { sig = signalsFrom(s); } catch (e) { console.error(e); return; }
    const first = !wst;
    wst = worldAt(viewT);
    if (wst) {
      renderer.setState(wst, { snap: first || prefs().still });
      if (compare && rendererB) rendererB.setState(worldAt(compare.t), { snap: true });
    }
    renderClimate();
    // grades: season only. Economic conditions are shown locally (no national grey wash);
    // the haze grade is kept for drought, heatwave and bushfire (environmental shocks only)
    gSeason.dataset.season = wst?.act?.season || sig.season;
    gDesat.style.opacity = '0';
    gGloom.style.opacity = (0.06 * sig.gloom).toFixed(3);
    gHaze.style.opacity = (0.3 * (wst?.act ? Math.max(wst.act.environment.drought, wst.act.environment.heatwave, 0.8 * wst.act.environment.bushfire) : sig.haze)).toFixed(3);
    // header
    const season = wst?.act?.season || sig.season;
    try { dateEl.textContent = `${s.dateLabel(viewT ?? s.state.t)} · ${SEASON_LABEL[season]}`; } catch { dateEl.textContent = SEASON_LABEL[season]; }
    condEl.textContent = sig.condition.charAt(0) + sig.condition.slice(1).toLowerCase();
    condEl.dataset.cond = sig.condition.replace(/\s+/g, '-').toLowerCase();
    mapBtn.title = s.state?.regions
      ? 'The painting is an artistic impression. The analytical map is geographically accurate.'
      : 'The painting is an artistic impression. Opens the statistics office (the geographic map is modelled at Commonwealth level).';
    mapBtn.setAttribute('aria-label', `Analytical map. ${mapBtn.title}`);
    // pulses: a strong signal either way, or a warning in the zone
    for (const hs of HOTSPOTS) {
      const b = pinEls[hs.id];
      const v = sig[hs.sig];
      const warn = warningsFor(hs).length > 0;
      b.classList.toggle('lm-pulse', warn || (Number.isFinite(v) && Math.abs(v - 0.5) > 0.3));
      b.classList.toggle('lm-pulse-warn', warn || (Number.isFinite(v) && v < 0.2));
    }
    renderWarnings();
    if (openId) { renderCard(); placeCard(); }
    renderLegend();
    if (!hasArt) renderFallback();
  }

  // ---------------- the one animation loop
  function motionOn() { const q = prefs(); return hasArt && !q.still && (ov.activity || ov.trade || tx_.active) && visible; }
  function kick(redraw) {
    if (destroyed || raf) return;
    if (redraw) lastDraw = 0;
    raf = requestAnimationFrame(frame);
  }
  function frame(ts) {
    raf = 0;
    if (destroyed || !el.isConnected) return;   // resumes on update(), resize or reconnection
    if (document.hidden) return;                  // resumes on visibilitychange
    const viewMoving = cam.tick(ts);
    if (viewMoving && compare) placeWipe();
    const moving = motionOn();
    const q = prefs();
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    if (moving) clock += dt;
    // the quality preset caps the frame rate; full rate while the camera moves
    const minGap = q.fps ? 1000 / q.fps - 2 : 1e9;
    if (viewMoving || drag || !lastDraw || ts - lastDraw >= minGap || !moving) {
      const fdt = lastDraw ? Math.min(0.1, (ts - lastDraw) / 1000) : 0;
      lastDraw = ts;
      draw(moving ? clock : 14.5, moving ? fdt : 0);
    }
    // one chain only: something during this frame (camera onChange, transmission) may already have
    // asked for the next frame through kick()
    if (moving || viewMoving) { if (!raf) raf = requestAnimationFrame(frame); }
    else if (!raf) lastTs = 0;
  }
  const renderer = createWorldRenderer();
  let rendererB = null;   // the comparison world (Through time: before and after)
  // delivered Art Pack 02 sheets replace placeholders as they arrive (none yet: nothing changes)
  let sheetMap = {};
  loadSpriteSheets().then((m) => { sheetMap = m; if (!Object.keys(m).length) return; renderer.setSheets(m); rendererB?.setSheets(m); kick(true); }).catch(() => {});
  art.addEventListener('load', () => { try { renderer.setPainting(art); rendererB?.setPainting(art); } catch { /* glints are optional */ } kick(true); });
  let ctx2d = null;
  function draw(t, dt = 0) {
    if (!ctx2d) ctx2d = canvas.getContext('2d');
    const g = ctx2d;
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (!hasArt || !wst) return;
    const q = prefs();
    const o = { prefs: q, ov, scale: S, dpr, vis: cam.visible(40) };
    g.setTransform(dpr * S, 0, 0, dpr * S, dpr * tx, dpr * ty);
    g.save();
    g.beginPath(); g.rect(0, 0, IMG_W, IMG_H); g.clip();
    if (compare && rendererB) {
      // split view: the earlier quarter on the left of the wipe, the present on the right
      const wx = (compare.wipe * W - tx) / S;
      g.save(); g.beginPath(); g.rect(0, 0, wx, IMG_H); g.clip();
      g.fillStyle = 'rgba(30,22,14,0.12)'; g.fillRect(0, 0, wx, IMG_H);
      rendererB.draw(g, t, dt, o); g.restore();
      g.save(); g.beginPath(); g.rect(wx, 0, IMG_W - wx, IMG_H); g.clip();
      renderer.draw(g, t, dt, o); g.restore();
    } else {
      renderer.draw(g, t, dt, o);
    }
    tx_.draw(g, t, S);
    g.restore();
  }

  // ---------------- lifecycle
  // ---------------- policy transmission (implemented decisions only)
  const tx_ = createTransmission({ host: txHost, cam, getSim: sim, level: () => cx?.app?.settings?.explanation || 'plain', cinematic: () => prefs().cinematic, onChange: () => kick(true) });
  function openDecisions() {
    const s = sim();
    const recent = (s?.policyHistory || []).slice(-8).reverse();
    const m = modal(h('div', { class: 'lm-decisions' },
      h('p', { class: 'muted small' }, 'Decisions that have taken effect. Follow one to see the channels it works through, the model’s forecast and what has actually happened since. Proposals still in the in-tray are not shown: they have not changed anything yet.'),
      recent.length ? h('ul', { class: 'lm-dec-list' }, recent.map((e) => h('li', null,
        h('button', { class: 'btn', type: 'button', onClick: () => { m.close(); tx_.start(e); } }, h('b', null, e.date), ' · ', e.changes.map((c) => c.label).join('; ')))))
        : h('p', null, 'No decisions have taken effect yet. Stage a decision in a department and advance the quarter.')), { title: 'Decisions in motion' });
  }

  // ---------------- Through time: playback, before and after, legacy report
  let playTimer = null;
  function realT() { const H = (sim()?.history || []).filter((e) => !e.synthetic); return { t0: H[0]?.t ?? 0, t1: H[H.length - 1]?.t ?? 0 }; }
  function toggleTime(force) {
    const open = force ?? timeBar.hidden;
    timeBar.hidden = !open;
    timeBtn.setAttribute('aria-expanded', String(open));
    el.classList.toggle('lm-time-open', open);
    if (open) renderTimeBar(); else { stopPlay(); setCompare(null); setTime(null); }
  }
  function setTime(t) {
    const { t1 } = realT();
    viewT = t === null || t === undefined || t >= t1 ? null : t;
    histBanner.hidden = viewT === null;
    if (viewT !== null) { try { histBanner.textContent = `Viewing the ${sim().dateLabel(viewT)}: history, reconstructed from the record. Decisions cannot be made here.`; } catch { /* label */ } }
    el.classList.toggle('lm-past', viewT !== null);
    applySignals();
    if (!timeBar.hidden) renderTimeBar();
    district?.setTime?.(viewT ?? undefined);
    kick(true);
  }
  function setCompare(t) {
    if (t === null || t === undefined) { compare = null; wipe.hidden = true; el.classList.remove('lm-comparing'); kick(true); return; }
    if (!rendererB) { rendererB = createWorldRenderer(); rendererB.setSheets(sheetMap); if (art.complete && art.naturalWidth) { try { rendererB.setPainting(art); } catch { /* optional */ } } }
    compare = { t, wipe: compare?.wipe ?? 0.5 };
    rendererB.setState(worldAt(t), { snap: true });
    wipe.hidden = false; el.classList.add('lm-comparing');
    try { wipe.querySelector('.lm-wipe-l').textContent = sim().dateLabel(t); } catch { /* label */ }
    placeWipe(); kick(true);
  }
  function placeWipe() { if (compare) wipe.style.transform = `translateX(${(compare.wipe * W).toFixed(1)}px)`; }
  wipe.querySelector('.lm-wipe-handle').addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault();
    const r = viewport.getBoundingClientRect();
    const move = (ev) => { if (!compare) return; compare.wipe = Math.max(0.05, Math.min(0.95, (ev.clientX - r.left) / r.width)); placeWipe(); kick(true); };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  });
  function stopPlay() { if (playTimer) { clearInterval(playTimer); playTimer = null; } }
  function playHistory() {
    stopPlay();
    const { t0, t1 } = realT();
    let t = viewT ?? t0;
    if (t >= t1) t = t0;
    setTime(t);
    playTimer = setInterval(() => { t += 1; if (t >= t1) { stopPlay(); setTime(null); return; } setTime(t); }, prefs().still ? 900 : 450);
    renderTimeBar();
  }
  function renderTimeBar() {
    const s = sim(); if (!s) return;
    const { t0, t1 } = realT();
    const cur = viewT ?? t1;
    const lab = (t) => { try { return s.dateLabel(t); } catch { return String(t); } };
    const range = h('input', { type: 'range', class: 'lm-scrub', min: t0, max: t1, step: 1, value: cur, 'aria-label': 'Quarter to show', 'aria-valuetext': lab(cur), 'data-test': 'lm-scrub',
      onInput: (e) => { stopPlay(); setTime(+e.target.value); } });
    const years = [];
    for (let t = t0; t <= t1; t++) { try { if (s.dateOf(t).q === 1) years.push(t); } catch { /* skip */ } }
    const marks = h('div', { class: 'lm-scrub-marks', 'aria-hidden': 'true' }, years.map((t) => h('span', { style: { left: ((t - t0) / Math.max(1, t1 - t0) * 100).toFixed(2) + '%' } }, String(s.dateOf(t).year).slice(2))));
    const majors = (s.news || []).filter((n) => n.major && n.t >= t0 && n.t <= t1);
    const newsMarks = h('div', { class: 'lm-scrub-news', 'aria-hidden': 'true' }, majors.map((n) => h('i', { title: `${lab(n.t)}: ${n.title}`, style: { left: ((n.t - t0) / Math.max(1, t1 - t0) * 100).toFixed(2) + '%' } })));
    const cmpSel = h('select', { class: 'lm-ctl', 'aria-label': 'Compare the present with', 'data-test': 'lm-compare', onChange: (e) => setCompare(e.target.value === '' ? null : +e.target.value) },
      h('option', { value: '' }, 'Before and after: off'),
      [t0, ...years.filter((t) => t > t0 && t < t1)].map((t) => h('option', { value: t, selected: compare?.t === t }, `Compare with ${lab(t)}`)));
    fill(timeBar,
      h('div', { class: 'lm-tb-row' },
        h('span', { class: 'lm-tb-title' }, 'The Commonwealth through time'),
        h('span', { class: 'lm-tb-date' }, viewT === null ? `Now: ${lab(t1)}` : lab(cur)),
        h('button', { class: 'lm-ctl', type: 'button', 'data-test': 'lm-play-history', onClick: () => (playTimer ? (stopPlay(), renderTimeBar()) : playHistory()) }, playTimer ? 'Pause replay' : 'Replay history'),
        h('button', { class: 'lm-ctl', type: 'button', disabled: viewT === null, onClick: () => { stopPlay(); setTime(null); } }, 'Return to now'),
        cmpSel,
        h('button', { class: 'lm-ctl', type: 'button', 'data-test': 'lm-legacy', onClick: () => legacyReport() }, 'Legacy report'),
        h('button', { class: 'lm-card-close', type: 'button', 'aria-label': 'Close the time controls', onClick: () => toggleTime(false) }, h('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('path', { d: 'M4 4l8 8M12 4l-8 8' })))),
      h('div', { class: 'lm-scrub-wrap' }, range, marks, newsMarks));
  }
  function legacyReport() {
    const s = sim(); if (!s) return;
    const H = s.history.filter((e) => !e.synthetic);
    const tl = timelineFor(s);
    const a = compare ? frameAt(tl, compare.t) : tl.frames[0], b = frameAt(tl, viewT ?? undefined);
    const ra = H.find((e) => e.t === a.t), rb = H.find((e) => e.t === b.t);
    const rows = compareFrames(a, b);
    const span = H.filter((e) => e.t > a.t && e.t <= b.t);
    const avg = (k) => span.length ? span.reduce((x, e) => x + (e[k] || 0), 0) / span.length : NaN;
    const lab = (t) => { try { return s.dateLabel(t); } catch { return String(t); } };
    const ind = [['realGdpPerCapita', 'Real GDP per person', (x, y) => fmt.signed((y / x - 1) * 100, 1, '%')], ['unemployment', 'Unemployment rate', (x, y) => `${x.toFixed(1)}% → ${y.toFixed(1)}%`],
      ['debtGDP', 'Public debt', (x, y) => `${x.toFixed(0)}% → ${y.toFixed(0)}% of GDP`], ['dwellingStock', 'Dwelling stock', (x, y) => fmt.signed((y / x - 1) * 100, 1, '%')],
      ['emissions', 'Emissions', (x, y) => fmt.signed((y / x - 1) * 100, 1, '%')], ['pop', 'Population', (x, y) => fmt.signed((y / x - 1) * 100, 1, '%')]];
    const decisions = (s.policyHistory || []).filter((e) => e.t > a.t && e.t <= b.t);
    const shocks = (s.news || []).filter((n) => n.major && n.t > a.t && n.t <= b.t);
    modal(h('div', { class: 'lm-legacy' },
      h('p', { class: 'lm-legacy-span' }, `${lab(a.t)} to ${lab(b.t)} · ${span.length} quarters`),
      h('h3', null, 'The economy'),
      h('dl', { class: 'kv' }, ind.filter(([k]) => Number.isFinite(ra?.[k]) && Number.isFinite(rb?.[k])).flatMap(([k, l, f]) => [h('dt', null, l), h('dd', null, f(ra[k], rb[k]))]),
        h('dt', null, 'Average inflation'), h('dd', null, fmt.pct(avg('cpi'), 1)), h('dt', null, 'Average growth'), h('dd', null, fmt.pct(avg('gdpGrowth'), 1))),
      h('h3', null, 'The built country'),
      h('table', { class: 'lm-dev-table' }, h('thead', null, h('tr', null, h('th', null, 'Family'), h('th', null, 'Modelled change'), h('th', null, 'Structures'), h('th', null, 'Basis'))),
        h('tbody', null, rows.map((r) => h('tr', null, h('th', { scope: 'row' }, r.label), h('td', null, fmt.signed(r.change, 1, '%')), h('td', null, `${r.builtFrom} → ${r.builtTo}${r.idleTo ? ` (${r.idleTo} idle)` : ''}`), h('td', null, h('small', null, r.source)))))),
      h('p', { class: 'muted small' }, 'Modelled change is the change in the stock or index that drives each family. Structure counts are an illustrative scale, not statistics.'),
      h('h3', null, `Decisions (${decisions.length})`),
      decisions.length ? h('ul', { class: 'cx-mini' }, decisions.slice(-12).map((e) => h('li', null, h('b', null, e.date), ' ', e.changes.map((c) => c.label).join('; ')))) : h('p', null, 'No policy changes in this period.'),
      h('h3', null, `Major events (${shocks.length})`),
      shocks.length ? h('ul', { class: 'cx-mini' }, shocks.slice(-12).map((n) => h('li', null, h('b', null, lab(n.t)), ' ', n.title))) : h('p', null, 'None.')),
      { title: 'Administration legacy report', wide: true });
  }

  // ---------------- districts (closer economic environments)
  let district = null;
  function closeDistrict() {
    if (!district) return;
    try { district.destroy(); } catch (e) { console.error(e); }
    district.el?.remove(); district = null; el.classList.remove('lm-in-district'); kick(true);
    (card.querySelector('.lm-enter-district') || pinEls[openId])?.focus?.();
  }
  function enterDistrict(hotspot) {
    closeDistrict();
    try {
      district = openDistrict(cx, DISTRICT_FOR_HOTSPOT[hotspot], { hotspot, t: viewT ?? undefined, onClose: closeDistrict });
      el.appendChild(district.el); el.classList.add('lm-in-district');
    } catch (e) { console.error(e); district = null; }
  }

  // ---------------- automatic focus on major events (optional)
  let lastNewsN = null;
  function autoFocus() {
    const s = sim(); if (!s) return;
    const n = s.news.length;
    if (lastNewsN === null) { lastNewsN = n; return; }
    const fresh = s.news.slice(lastNewsN); lastNewsN = n;
    if (!prefs().autoFocus || viewT !== null || tx_.active) return;
    const major = fresh.find((x) => x.major);
    if (!major) return;
    const zone = (sig?.warnings || []).find((w) => w.id === major.id)?.zones?.[0];
    const z = zone && ZONES[zone];
    if (z) cam.flyTo({ x: z.pos[0], y: z.pos[1], z: 2.4 });
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(viewport);
  const onWinResize = () => resize();
  if (!ro) window.addEventListener('resize', onWinResize);

  function syncOverlayClasses() {
    for (const k of OVERLAYS) {
      el.classList.toggle('lm-ov-' + k, !!ov[k]);
      ovButtons[k].setAttribute('aria-pressed', String(!!ov[k]));
    }
  }

  const api = {
    el,
    update() {
      if (destroyed) return;
      el.classList.toggle('lm-reduced', reduced());
      el.classList.toggle('lm-still', prefs().still);
      if (viewT !== null && !playTimer) { viewT = null; histBanner.hidden = true; el.classList.remove('lm-past'); }
      applySignals();
      if (!timeBar.hidden) renderTimeBar();
      autoFocus();
      district?.update?.();
      if (!W) resize(); else kick(true);
    },
    /** Called by the operations centre after decisions have taken effect. */
    onImplemented(entries, ev) {
      if (!entries?.length || ev?.playing || !prefs().cinematic || viewT !== null) return;
      const big = [...entries].sort((a, b) => b.changes.length - a.changes.length)[0];
      tx_.start(big, { auto: true });
    },
    /** Show a past quarter (null for the present). */
    setTime,
    get camera() { return cam; },
    get world() { return wst; },
    get transmission() { return tx_; },
    destroy() {
      destroyed = true;
      stopPlay();
      closeDistrict();
      tx_.destroy();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('resize', onWinResize);
      document.removeEventListener('visibilitychange', onVis);
      el.removeEventListener('keydown', onDocKey);
      art.removeAttribute('src'); backdrop.removeAttribute('src');
    },
    setOverlay(name, on) {
      if (!OVERLAYS.includes(name)) return;
      ov[name] = !!on;
      store.set(OV_KEY, ov);
      syncOverlayClasses();
      if (name === 'warnings') renderWarnings();
      kick(true);
    },
    /** Current signals (for tests and the shell). */
    get signals() { return sig; },
  };

  syncOverlayClasses();
  el.classList.toggle('lm-reduced', reduced());
  if (!hasArt) { renderFallback(); fallback.hidden = false; }
  applySignals();
  return api;
}
