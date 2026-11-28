// Districts (v0.3): closer economic environments entered from places on the living map.
//
//   import { DISTRICT_FOR_HOTSPOT, openDistrict } from './districts/index.js';
//   const d = openDistrict(cx, DISTRICT_FOR_HOTSPOT[hotspotId], { onClose, t, hotspot: hotspotId });
//   stage.appendChild(d.el); ... d.update(); d.setTime(t); d.destroy();
//
// cx = { sim, app, go(deptId), openIndicator(id) }. A district is a painted 2.5D vignette (Canvas 2D)
// whose every visible quantity comes from the model (model.js documents the mapping), with a compact
// panel of real figures and their sources, links to the department and charts, and a text description
// for screen readers. It is a richer view of economic conditions, not a city-building simulation.
//
// Motion: gentle animation (vehicles, smoke, cranes) only when visualPrefs(settings).still is false,
// capped at 30 frames a second and paused while the document is hidden; otherwise one still frame.

import { h } from '../../dom.js';
import { IND_BY_ID } from '../../../engine/indicators.js';
import { visualPrefs } from '../world/quality.js';
import { sceneParams, latestT, VARIANT_FOR_HOTSPOT, DISTRICTS, SOURCE } from './model.js';
import { buildScene } from './scenes.js';
import { Iso, ZK, finishLayer, mix, css, shadows } from './paint.js';

export { DISTRICTS, sceneParams };

/** Which district each living-map hotspot opens. */
export const DISTRICT_FOR_HOTSPOT = {
  suburbs: 'suburb',
  cbd: 'cbd',
  manufacturing: 'industrial',
  mine: 'mine',
  containerport: 'port',
  oreport: 'port',
  wheatbelt: 'farm',
  pastoral: 'farm',
};

/** How the scene is drawn, per district (shown in the panel; the teaching legend). */
const LEGEND = {
  suburb: [
    ['Homes', 'grow with the dwelling stock (illustrative scale)'],
    ['New lots and cranes', 'follow the housing pipeline: approvals against completions, stalled when building stops'],
    ['"For lease" boards', 'follow the rental vacancy rate'],
    ['Cars', 'follow household consumption'],
  ],
  cbd: [
    ['Towers', 'grow with commercial capacity (illustrative scale)'],
    ['Lit windows', 'follow the output gap and unemployment'],
    ['Dimmer lights, fewer people', 'show financial stress'],
    ['Bank lamp and queue', 'follow credit growth'],
  ],
  industrial: [
    ['Sheds', 'grow with manufacturing capacity (illustrative scale)'],
    ['Busy sheds and smoke', 'follow manufacturing output and capacity use'],
    ['Trucks', 'follow the same activity: fewer in a downturn'],
    ['Substation glow', 'shows energy cost pressure (Commonwealth level)'],
  ],
  mine: [
    ['Pit benches', 'deepen with mining capacity (illustrative scale)'],
    ['Haul trucks and ore train', 'follow mining output and commodity prices'],
    ['Parked equipment', 'shows spare capacity when utilisation is low'],
  ],
  port: [
    ['Cranes', 'grow with port and logistics capacity (illustrative scale)'],
    ['Ships, stacks and trucks', 'follow import and export volumes'],
    ['Ships at anchor, idle cranes', 'show active trade disruption'],
  ],
  farm: [
    ['Crop and pasture colour', 'responds only to drought and bushfire shocks'],
    ['Harvesters, herd', 'follow farm output'],
    ['Silos, centre pivots', 'follow agricultural modernisation (productivity, a national proxy)'],
  ],
};

const FALLBACK = {
  navy900: '#08111d', navy800: '#0d1a2a', navy700: '#13243a', navy600: '#1b304b',
  teal700: '#0b3f4a', teal500: '#17707a', teal300: '#5fb0ad',
  euc700: '#3e5a44', euc500: '#6e8f6c', euc300: '#a9c09a',
  gold700: '#8a6a2c', gold500: '#c49a4c', gold300: '#e6cb8b', gold100: '#f6e8c2',
  sand500: '#d4b48a', sand300: '#e8d3b0', ochre700: '#8e3d1d', ochre500: '#c0602f', ochre300: '#e39461',
  ivory: '#f6efdc', parch: '#ebdfc3', parch2: '#dfcfa9', ink: '#1a1d24', apra: '#b29bd0',
};
const TOKEN = {
  navy900: '--c-navy-900', navy800: '--c-navy-800', navy700: '--c-navy-700', navy600: '--c-navy-600',
  teal700: '--c-teal-700', teal500: '--c-teal-500', teal300: '--c-teal-300',
  euc700: '--c-euc-700', euc500: '--c-euc-500', euc300: '--c-euc-300',
  gold700: '--c-gold-700', gold500: '--c-gold-500', gold300: '--c-gold-300', gold100: '--c-gold-100',
  sand500: '--c-sand-500', sand300: '--c-sand-300', ochre700: '--c-ochre-700', ochre500: '--c-ochre-500', ochre300: '--c-ochre-300',
  ivory: '--c-ivory', parch: '--c-parch', parch2: '--c-parch-2', ink: '--c-ink', apra: '--apra',
};
/** The Art Pack palette from the CSS tokens (00-base.css), with fallbacks. */
function palette() {
  const pal = { ...FALLBACK };
  try {
    const cs = getComputedStyle(document.documentElement);
    for (const [k, v] of Object.entries(TOKEN)) {
      const x = cs.getPropertyValue(v).trim();
      if (/^#[0-9a-f]{3,8}$/i.test(x)) pal[k] = x;
    }
  } catch { /* defaults */ }
  pal.sky = mix(pal.teal300, pal.ivory, 0.55);
  pal.jacaranda = mix(pal.apra, '#8a6fc0', 0.4);
  pal.hivis = mix(pal.ochre300, pal.gold300, 0.35);
  return pal;
}

let uid = 0;
const SR_ONLY = { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', margin: '-1px', padding: '0', border: '0' };
const SOURCE_KEY = { [SOURCE.national]: 'national', [SOURCE.industry]: 'industry', [SOURCE.proxy]: 'proxy', [SOURCE.illustrative]: 'illustrative', [SOURCE.shock]: 'shock' };

/**
 * Open a district. Returns { el, update(), setTime(t), destroy() }.
 * opts: { onClose(), t (a past quarter for playback; default latest), hotspot (to pick a variant) }.
 */
export function openDistrict(cx, districtId, opts = {}) {
  const id = DISTRICTS[districtId] ? districtId : 'suburb';
  const variant = VARIANT_FOR_HOTSPOT[opts.hotspot] || (id === 'port' ? 'container' : id === 'farm' ? 'crop' : null);
  const n = ++uid;
  const titleId = `cwd-title-${n}`, descId = `cwd-desc-${n}`;
  let tSel = Number.isFinite(opts.t) ? opts.t : null;
  let params = null, scene = null, sig = '';
  let destroyed = false;
  const pal = palette();

  // ---------------- DOM
  const canvas = h('canvas', { class: 'cwd-canvas', 'aria-hidden': 'true' });
  const catEl = h('div', { class: 'cwd-cat' });
  const titleEl = h('h2', { class: 'cwd-title', id: titleId });
  const dateEl = h('div', { class: 'cwd-date' });
  const explainEl = h('p', { class: 'cwd-explain' });
  const returnBtn = h('button', { class: 'cwd-return', type: 'button', 'aria-label': 'Return to the nation (Escape)', onClick: () => close() },
    h('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('path', { d: 'M10 3 5 8l5 5' })), h('span', null, 'Return to the nation'));
  const head = h('header', { class: 'cwd-head' }, h('div', { class: 'cwd-frame', 'aria-hidden': 'true' }), catEl, titleEl, dateEl, explainEl);
  const panelTitle = h('h3', { class: 'cwd-panel-title' });
  const figList = h('dl', { class: 'cwd-figs' });
  const proxyEl = h('p', { class: 'cwd-proxy', role: 'note' });
  const shockEl = h('div', { class: 'cwd-shocks', role: 'note' });
  const actions = h('div', { class: 'cwd-actions' });
  const legendList = h('ul', { class: 'cwd-legend-list' });
  const legend = h('details', { class: 'cwd-legend' }, h('summary', null, 'How the scene is drawn'), legendList);
  const panel = h('aside', { class: 'cwd-panel', 'aria-label': 'District figures' },
    h('div', { class: 'cwd-frame', 'aria-hidden': 'true' }), panelTitle, shockEl, figList, proxyEl, actions, legend,
    h('p', { class: 'cwd-foot' }, 'Buildings, vehicles and boards are an illustrative scale, not statistics. Figures are model values.'));
  const desc = h('p', { class: 'cwd-sr', id: descId, 'aria-live': 'polite', style: SR_ONLY });
  const sceneEl = h('div', { class: 'cwd-scene', role: 'img', 'aria-describedby': descId }, canvas);
  const el = h('section', { class: 'cwd', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, 'aria-describedby': descId, tabindex: '-1', dataset: { district: id } },
    sceneEl, head, returnBtn, panel, desc);

  // ---------------- data -> DOM
  function fill(node, kids) { node.replaceChildren(...kids.filter(Boolean)); }
  function renderPanel() {
    const p = params;
    el.dataset.district = p.id;
    if (p.variant) el.dataset.variant = p.variant;
    catEl.textContent = p.cat;
    titleEl.textContent = p.name;
    const latest = latestT(cx?.sim);
    const past = tSel !== null && latest !== null && p.t !== null && p.t < latest;
    fill(dateEl, [h('span', null, p.dateLabel || ''), past ? h('span', { class: 'cwd-badge' }, 'Historical playback') : null]);
    el.classList.toggle('cwd-past', past);
    explainEl.textContent = p.explain;
    sceneEl.setAttribute('aria-label', `${p.name}: painted scene. ${p.explain}`);
    desc.textContent = `${p.description} ${p.proxyNote || ''}`.trim();
    panelTitle.textContent = p.figureTitle || 'Conditions here';
    fill(shockEl, p.shocks.length ? [h('span', { class: 'cwd-shock-mark', 'aria-hidden': 'true' }, '◆'), h('span', null, `Active shock${p.shocks.length > 1 ? 's' : ''}: ${p.shocks.map((s) => s.title).join(', ')}`)] : []);
    shockEl.hidden = !p.shocks.length;
    fill(figList, p.figures.map((f) => h('div', { class: 'cwd-fig' },
      h('dt', null, f.label),
      h('dd', null, h('span', { class: 'cwd-val' }, f.value), h('span', { class: `cwd-src cwd-src-${SOURCE_KEY[f.source] || 'national'}` }, f.source)))));
    proxyEl.textContent = p.proxyNote || '';
    proxyEl.hidden = !p.proxyNote;
    const charts = (p.charts || []).filter((c) => IND_BY_ID[c] && Number.isFinite(cx?.sim?.state?.ind?.[c])).slice(0, 2);
    fill(actions, [
      p.dept ? h('button', { class: 'lm-btn lm-btn-primary cwd-dept', type: 'button', onClick: () => { const d = p.dept; close(); cx?.go?.(d); } }, `Open ${p.deptLabel}`) : null,
      ...charts.map((c) => h('button', { class: 'lm-btn cwd-chart', type: 'button', onClick: () => cx?.openIndicator?.(c) }, `Chart: ${IND_BY_ID[c].label}`)),
    ]);
    fill(legendList, (LEGEND[p.id] || []).map(([a, b]) => h('li', null, h('b', null, a), ' ', b)));
  }

  // ---------------- canvas
  let W = 0, H = 0, dpr = 1, iso = null, groundC = null, finishC = null;
  const ctx = canvas.getContext('2d');
  function fit() {
    const r = el.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    const q = visualPrefs(cx?.app?.settings);
    dpr = Math.max(1, Math.min(q.dprMax || 2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    layoutScene();
  }
  function layoutScene() {
    if (!scene || !W) return;
    const [x0, y0, x1, y1, zt] = scene.box;
    const left = x0 - y1, right = x1 - y0, top = (x0 + y0) / 2 - zt * ZK, bottom = (x1 + y1) / 2;
    const wide = W >= 860;
    const panelW = wide ? Math.min(340, W * 0.3) + 28 : 0;
    const headH = wide ? 70 : 120;
    const footH = wide ? 0 : Math.min(H * 0.42, 300);
    const aw = W - panelW, ah = H - headH - footH;
    const U = Math.max(4, Math.min(aw / (right - left), ah / (bottom - top)) * (scene.zoom || 1.15));
    const ox = aw / 2 - ((left + right) / 2) * U;
    const oy = headH + ah / 2 - ((top + bottom) / 2) * U;
    iso = new Iso(U, ox, oy);
    // cached layers: ground, and the final grade (distance haze, light, vignette, grain)
    groundC = document.createElement('canvas');
    groundC.width = canvas.width; groundC.height = canvas.height;
    const g = groundC.getContext('2d');
    g.scale(dpr, dpr);
    scene.ground(g, iso, W, H);
    if (scene.shadows?.length) shadows(g, iso, scene.shadows, scene.dusk ? 0.32 : 0.22);
    if (scene.groundAfter) scene.groundAfter(g, iso, W, H);
    finishC = finishLayer(document, W, H, dpr, { ...(scene.light || {}), seed: 7 });
    // distance haze sits over the scene but under the grade (drawn each frame)
    hazeGrad = { far: scene.sky?.far || pal.sky, dusk: !!scene.dusk };
    draw(clock);
  }
  let hazeGrad = null;
  function drawHaze() {
    if (!hazeGrad) return;
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.3);
    if (hazeGrad.dusk) {
      g.addColorStop(0, css(mix(pal.navy800, pal.ochre500, 0.18), 0.96)); g.addColorStop(0.45, css(mix(pal.navy700, pal.ochre300, 0.35), 0.5)); g.addColorStop(1, css(pal.navy700, 0));
    } else {
      g.addColorStop(0, css(hazeGrad.far, 0.92)); g.addColorStop(0.5, css(hazeGrad.far, 0.4)); g.addColorStop(1, css(hazeGrad.far, 0));
    }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.3);
  }
  function draw(time) {
    if (!scene || !iso || !groundC) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(groundC, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dyn = scene.dynamic ? scene.dynamic(time) : [];
    const all = dyn.length ? scene.items.concat(dyn).sort((a, b) => a.k - b.k) : scene.items;
    for (const it of all) { ctx.save(); try { it.draw(ctx, iso, time); } catch { /* one bad item never blanks the scene */ } ctx.restore(); }
    if (scene.over) { ctx.save(); try { scene.over(ctx, iso, time); } catch { /* ignore */ } ctx.restore(); }
    drawHaze();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (finishC) ctx.drawImage(finishC, 0, 0);
  }

  // ---------------- animation loop (capped, paused when hidden, still with reduced motion)
  let raf = 0, clock = 0, lastTs = 0, lastDraw = 0;
  const still = () => visualPrefs(cx?.app?.settings).still;
  function loop(ts) {
    raf = 0;
    if (destroyed || still() || (typeof document !== 'undefined' && document.hidden)) return;
    const q = visualPrefs(cx?.app?.settings);
    const fps = Math.min(30, q.fps || 30);
    if (lastTs) clock += Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    if (ts - lastDraw >= 1000 / fps - 2) { lastDraw = ts; draw(clock); }
    raf = requestAnimationFrame(loop);
  }
  function kick() {
    if (destroyed) return;
    if (still()) { if (raf) cancelAnimationFrame(raf); raf = 0; draw(clock); return; }
    if (!raf && !(typeof document !== 'undefined' && document.hidden)) { lastTs = 0; raf = requestAnimationFrame(loop); }
  }
  const onVis = () => { if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; } else kick(); };
  document.addEventListener('visibilitychange', onVis);

  // ---------------- keyboard: Escape closes, Tab stays inside the district
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === 'Tab') {
      const f = [...el.querySelectorAll('button, summary, [href], [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  el.addEventListener('keydown', onKey);

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => { if (!destroyed) fit(); }); ro.observe(el); }
  else window.addEventListener('resize', fit);

  // ---------------- update
  function update() {
    if (destroyed) return api;
    const p = sceneParams(cx?.sim, id, tSel === null ? undefined : tSel, variant);
    const s = JSON.stringify([p.scene, p.variant]);
    params = p;
    renderPanel();
    if (s !== sig || !scene) {
      sig = s;
      scene = buildScene(p, pal);
      if (W) layoutScene();
    }
    if (!W && el.isConnected) fit();
    kick();
    return api;
  }

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    try { opts.onClose?.(); } catch { /* ignore */ }
  }

  const api = {
    el,
    update,
    /** Show a past quarter (historical playback); undefined or null returns to the latest. */
    setTime(t) { tSel = Number.isFinite(t) ? t : null; return update(); },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      document.removeEventListener('visibilitychange', onVis);
      el.removeEventListener('keydown', onKey);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', fit);
      groundC = null; finishC = null; scene = null;
      el.remove();
    },
    get params() { return params; },
  };

  update();
  // once mounted: size the canvas and take focus
  const mountCheck = () => {
    if (destroyed) return;
    if (el.isConnected) { fit(); kick(); try { returnBtn.focus({ preventScroll: true }); } catch { /* ignore */ } }
    else requestAnimationFrame(mountCheck);
  };
  requestAnimationFrame(mountCheck);
  return api;
}
