// Policymaker Mode: institutional immersion (v0.3).
//
// presentDecisions(cx, ev) is called by the operations centre after each advance with what took
// effect. It stages brief, optional, skippable presentations in the department stage:
//   * full scenes (significant decisions, cinematic setting on, not in continuous play): an
//     illustrated institution (Reserve Bank boardroom, Treasury, Cabinet room, Senate chamber,
//     press conference, emergency briefing) with the real decision papers as DOM text, a formal
//     stamp, the conditional model forecast with its uncertainty band, and fictional advisers'
//     generated assessments;
//   * compact cards (~1.5 s) for small decisions and during continuous play;
//   * a still, non-animated card when cinematics are off or motion is reduced.
// Everything presented stays available in the "Decision papers" archive (openDecisionArchive).
// The classification, significance and wording live in the pure module plan.js.
//
// Returns a Promise resolved when the presentation finishes, is skipped, or is superseded.

import { h } from '../dom.js';
import { modal } from '../app.js';
import { visualPrefs } from '../living/world/quality.js';
import { adviserBriefing } from '../../content/advisers.js';
import { portrait } from '../command/portrait.js';
import { sceneArt, PARTY_COLOURS } from './art.js';
import { planPresentation, groupsFromEntry, groupFromBill, groupFromNews, dataAtDecision, chartSeries, adviserReactions, forecastRows } from './plan.js';

const SCENE_NAME = { rba: 'Reserve Bank boardroom', treasury: 'Treasury', cabinet: 'Cabinet room', parliament: 'The Senate chamber', press: 'Press conference', emergency: 'Emergency briefing' };
const STATUS = { player: 'Implemented', government: 'Implemented by the government', rba: 'Reserve Bank decision', parliament: 'Act commences', external: 'External shock' };
const PARTY_LABEL = { gov: 'Government', opp: 'Opposition', left: 'Progressive crossbench', other: 'Independents & minor parties' };

let active = null;                 // { finish(reason), kind: 'full'|'cards' }
const recent = new WeakMap();      // sim -> { scene: t of last full scene }
const fcCache = new WeakMap();     // sim -> { t, fc }

// ---------------------------------------------------------------- entry point
export function presentDecisions(cx, ev) {
  const sim = cx?.sim;
  if (!sim || !ev) return Promise.resolve();
  const wasCards = active?.kind === 'cards';
  if (active) active.finish('superseded');
  let prefs;
  try { prefs = visualPrefs(cx.app?.settings); } catch { prefs = { cinematic: false, still: true }; }
  const P = sim.state?.politics;
  const plan = planPresentation(ev, {
    cinematic: prefs.cinematic, still: prefs.still, hidden: typeof document !== 'undefined' && document.hidden,
    recentFull: recent.get(sim) || {},
    politics: P ? { senate: P.senate?.totals || null, resolved: P.resolved || [] } : null,
    dateLabel: (t) => sim.dateLabel(t),
  });
  if (plan.mode === 'none') return Promise.resolve();
  announce(plan.summary);
  if (plan.mode === 'full') {
    const r = { ...(recent.get(sim) || {}) };
    for (const s of plan.full) { r[s.scene] = ev.toT; for (const g of s.groups) r[g.scene] = ev.toT; }
    recent.set(sim, r);
    return runFull(cx, ev, plan);
  }
  return runCards(cx, ev, plan, { still: plan.mode === 'static', quiet: wasCards && ev.playing });
}

// ---------------------------------------------------------------- helpers
/** A small painterly grain tile, drawn once (cheaper than an SVG turbulence filter on every frame). */
let grainUrl = null;
function grain() {
  if (grainUrl !== null) return grainUrl;
  grainUrl = '';
  try {
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const g = c.getContext('2d'); const img = g.createImageData(160, 160);
    let a = 2463534242;
    for (let i = 0; i < img.data.length; i += 4) { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; const v = (a >>> 0) % 255; img.data[i] = 246; img.data[i + 1] = 232; img.data[i + 2] = 194; img.data[i + 3] = v < 128 ? 0 : (v - 128) / 6; }
    g.putImageData(img, 0, 0);
    grainUrl = `url(${c.toDataURL('image/png')})`;
  } catch { grainUrl = ''; }
  return grainUrl;
}

function hostOf() { return document.querySelector('.cx-stage') || document.body; }

function announce(text) {
  if (!text) return;
  let live = document.getElementById('inst-live');
  if (!live) { live = h('div', { id: 'inst-live', class: 'inst-sr', 'aria-live': 'polite', role: 'status' }); document.body.appendChild(live); }
  live.textContent = '';
  setTimeout(() => { live.textContent = text; }, 60);
}

/** Pausable countdown: stops while the tab is hidden or while `hold()` is true. */
function countdown(ms, hold, done) {
  let left = ms, last = performance.now();
  const id = setInterval(() => {
    const now = performance.now(), dt = now - last; last = now;
    if (document.hidden || hold()) return;
    left -= dt;
    if (left <= 0) { clearInterval(id); done(); }
  }, 50);
  return () => clearInterval(id);
}

function forecastFor(sim) {
  const c = fcCache.get(sim);
  if (c && c.t === sim.state.t) return c.fc;
  let fc = null;
  try { fc = sim.forecast(8, 10, ['cpi', 'gdpGrowth', 'budgetGDP', 'unemployment']); } catch (e) { console.error(e); }
  fcCache.set(sim, { t: sim.state.t, fc });
  return fc;
}

const histAt = (sim, t) => (sim.history || []).find((x) => x.t === t) || null;

// ---------------------------------------------------------------- documents
function stampEl(g, animated) {
  return h('div', { class: `inst-stamp tone-${g.stamp?.tone || 'gold'}${animated ? ' anim' : ''}`, 'aria-label': `Stamp: ${g.stamp?.text || ''}` }, h('span', null, g.stamp?.text || ''));
}

function factsEl(facts) {
  if (!facts?.length) return null;
  return h('dl', { class: 'inst-facts' }, facts.map((f) => [h('dt', null, f.label), h('dd', null, f.value)]));
}

/** The decision paper for one group. opts: { animated, chart: element|null, compact } */
function docEl(sim, g, opts = {}) {
  const leaf = (cls, ...kids) => h('div', { class: 'inst-leaf ' + (cls || '') }, ...kids);
  const status = g.category === 'legislation' && g.bill ? (g.bill.outcome ? 'Senate vote' : 'Introduced to Parliament') : STATUS[g.origin] || 'Implemented';
  const fold = g.scene === 'treasury' && opts.animated && !opts.compact;
  const atDecision = !opts.compact && !opts.press && (g.category === 'monetary' || g.category === 'fiscal') ? dataAtDecision(histAt(sim, (g.t ?? sim.state.t) - 1)) : [];
  return h('article', { class: `inst-doc inst-doc-${g.scene}${fold ? ' inst-fold' : ''}${opts.compact ? ' compact' : ''}`, 'aria-label': `${g.title}. ${status}.` },
    leaf('inst-doc-head',
      h('span', { class: 'inst-agency' }, g.agency || ''),
      h('h3', null, g.title),
      h('p', { class: 'inst-kicker' }, h('span', { class: 'inst-status s-' + (g.origin || '') }, status), ' · ', g.kicker || g.date || '')),
    g.category === 'shock'
      ? leaf('', h('p', { class: 'inst-lede' }, g.headline), g.body ? h('p', null, g.body) : null,
        !opts.compact && g.teach ? h('p', { class: 'inst-teach' }, h('strong', null, 'What it means: '), g.teach) : null,
        g.lines.length ? h('ul', { class: 'inst-lines' }, g.lines.map((l) => h('li', null, l))) : null)
      : leaf('', h('ul', { class: 'inst-lines' }, (opts.compact ? g.lines.slice(0, 3) : g.lines).map((l) => h('li', null, l))),
        opts.compact && g.lines.length > 3 ? h('p', { class: 'inst-more' }, `and ${g.lines.length - 3} more`) : null),
    (g.facts?.length || g.reasoning || g.note) && !opts.compact && !opts.press ? leaf('',
      factsEl(g.facts),
      g.reasoning ? h('p', { class: 'inst-reason' }, h('strong', null, 'The government’s stated reasoning: '), g.reasoning) : null,
      g.note ? h('p', { class: 'inst-note' }, g.note) : null) : null,
    atDecision.length ? leaf('inst-atdec', h('h4', null, 'Published data when the decision was taken'),
      h('ul', { class: 'inst-chips' }, atDecision.map((d) => h('li', null, h('span', null, d.label), ' ', h('strong', null, d.value))))) : null,
    opts.chart ? leaf('', opts.chart) : null,
    g.stamp ? stampEl(g, opts.animated) : null);
}

/** Conditional forecast chart (lazy: computed just after the scene has painted). */
function forecastFigure(sim, kind, { animated }) {
  const series = chartSeries(kind);
  if (!series.length) return null;
  const fig = h('figure', { class: 'inst-fc' + (animated ? ' anim' : '') },
    h('div', { class: 'inst-fc-plots' }, h('p', { class: 'inst-fc-wait' }, 'Preparing the conditional forecast…')),
    h('figcaption', null, h('strong', null, 'Conditional model forecast, not a certainty. '),
      'Assumes today’s settings and no new shocks; the band holds 80% of ten simulated shock paths.'));
  fig._fill = () => {
    const fc = forecastFor(sim);
    const plots = fig.querySelector('.inst-fc-plots');
    if (!plots) return;
    plots.textContent = '';
    if (!fc) { plots.appendChild(h('p', { class: 'muted small' }, 'The forecast is not available.')); return; }
    for (const s of series) {
      plots.appendChild(miniChart(sim, fc, s));
      if (s.also) { // a second series as one line of text, to keep the paper short
        const rows = forecastRows(fc, s.also.key), last = rows[rows.length - 1], now = sim.state.ind?.[s.also.key];
        if (last && Number.isFinite(now)) plots.appendChild(h('p', { class: 'inst-fc-also' }, h('strong', null, `${s.also.label}: `),
          `${now.toFixed(1)} now; central path ${last.mid.toFixed(1)} in eight quarters` + (Number.isFinite(last.lo) ? ` (80% band ${last.lo.toFixed(1)} to ${last.hi.toFixed(1)})` : '') + ` ${s.also.unit}.`));
      }
    }
  };
  return fig;
}

function miniChart(sim, fc, s) {
  const W = 420, H = 132, L = 34, R = 10, T = 22, B = 20;
  const hist = (sim.history || []).filter((x) => x.t <= sim.state.t && Number.isFinite(x[s.key])).slice(-6);
  const rows = forecastRows(fc, s.key);
  const vals = [...hist.map((x) => x[s.key]), ...rows.flatMap((r) => [r.mid, r.lo, r.hi]).filter(Number.isFinite), ...(s.target || [])];
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (!(hi > lo)) { hi = lo + 1; lo -= 1; }
  const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
  const n = hist.length + rows.length;
  const X = (i) => L + (i / Math.max(1, n - 1)) * (W - L - R);
  const Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const pts = (arr) => arr.map(([i, v]) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const hN = hist.length - 1;
  const histPts = hist.map((x, i) => [i, x[s.key]]);
  const fcPts = [[hN, hist[hN]?.[s.key] ?? rows[0]?.mid], ...rows.map((r, k) => [hN + 1 + k, r.mid])].filter(([, v]) => Number.isFinite(v));
  const band = rows.filter((r) => Number.isFinite(r.lo) && Number.isFinite(r.hi));
  const bandPts = band.length ? pts([...band.map((r) => [hN + r.i, r.hi]), ...band.slice().reverse().map((r) => [hN + r.i, r.lo])]) : '';
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad];
  const last = rows[rows.length - 1];
  const label = `${s.label}. Latest ${hist[hN]?.[s.key]?.toFixed(1) ?? '—'}; conditional central path reaches ${last?.mid?.toFixed(1) ?? '—'} in eight quarters` + (last && Number.isFinite(last.lo) ? `, 80% band ${last.lo.toFixed(1)} to ${last.hi.toFixed(1)}.` : '.');
  return h('svg', { class: 'inst-chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label },
    h('text', { x: L, y: 13, class: 'inst-chart-title' }, s.label),
    s.target ? h('rect', { x: L, width: W - L - R, y: Y(s.target[1]), height: Math.max(1, Y(s.target[0]) - Y(s.target[1])), class: 'inst-chart-target' }) : null,
    s.target ? h('text', { x: W - R - 4, y: Y(s.target[1]) - 3, class: 'inst-chart-note', 'text-anchor': 'end' }, `Target ${s.target[0]}–${s.target[1]}%`) : null,
    ticks.map((v) => [h('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'inst-chart-grid' }), h('text', { x: L - 5, y: Y(v) + 3, class: 'inst-chart-tick', 'text-anchor': 'end' }, v.toFixed(1))]),
    lo < 0 && hi > 0 ? h('line', { x1: L, x2: W - R, y1: Y(0), y2: Y(0), class: 'inst-chart-zero' }) : null,
    bandPts ? h('polygon', { points: bandPts, class: 'inst-chart-band' }) : null,
    h('line', { x1: X(hN), x2: X(hN), y1: T - 4, y2: H - B, class: 'inst-chart-now' }),
    h('text', { x: X(hN) + 4, y: H - 6, class: 'inst-chart-tick' }, 'now'),
    h('text', { x: W - R, y: H - 6, class: 'inst-chart-tick', 'text-anchor': 'end' }, '+8 qtrs'),
    histPts.length > 1 ? h('polyline', { points: pts(histPts), class: 'inst-chart-hist' }) : null,
    fcPts.length > 1 ? h('polyline', { points: pts(fcPts), class: 'inst-chart-fc', pathLength: 100 }) : null);
}

function advisersEl(sim, g) {
  let reacts = [];
  try { reacts = adviserReactions(adviserBriefing(sim), g.category, g.direction); } catch (e) { console.error(e); }
  if (!reacts.length) return null;
  return h('aside', { class: 'inst-advisers', 'aria-label': 'Adviser reactions' },
    h('p', { class: 'inst-adv-note' }, 'Council of Economic Advisers · fictional advisers; assessments generated from the simulated economy, not quotations'),
    reacts.map((r, i) => h('div', { class: 'inst-adv v-' + r.view, style: { '--i': String(i) } },
      h('div', { class: 'inst-adv-pt' }, portrait(r.portrait || {}, r.id || r.name)),
      h('div', null, h('strong', null, r.name), h('span', { class: 'inst-adv-school' }, r.school),
        h('span', { class: 'inst-adv-view' }, r.view === 'supports' ? 'Broadly supports this direction' : 'Has reservations'),
        h('p', null, r.text)))));
}

function seatLegend(senate) {
  if (!senate?.total) return null;
  return h('div', { class: 'inst-seats-legend' },
    h('p', { class: 'inst-note' }, `Senate composition (${senate.total} seats). Markers show party blocs, not how individual senators voted.`),
    h('ul', null, ['gov', 'opp', 'left', 'other'].filter((k) => senate[k] > 0).map((k) => h('li', null, h('i', { style: { background: PARTY_COLOURS[k] } }), `${PARTY_LABEL[k]} ${senate[k]}`))));
}

function newspaperEl(g) {
  return h('article', { class: 'inst-paper', 'aria-label': `Newspaper: ${g.headline}` },
    h('header', null, h('span', { class: 'inst-paper-mast' }, 'Commonwealth Dispatch'), h('span', { class: 'inst-paper-date' }, `Special edition · ${g.date || ''}`)),
    h('h3', null, g.headline),
    h('p', { class: 'inst-paper-sub' }, g.title),
    g.body ? h('p', { class: 'inst-paper-body' }, g.body) : null,
    h('div', { class: 'inst-paper-cols', 'aria-hidden': 'true' }, Array.from({ length: 3 }, () => h('div', null, Array.from({ length: 7 }, () => h('i'))))));
}

// ---------------------------------------------------------------- scenes
function sceneEl(cx, spec, duration) {
  const sim = cx.sim;
  const g0 = spec.groups[0];
  const fills = [];
  const tScale = Math.max(0.55, Math.min(1, duration / 4600));
  const art = h('div', { class: 'inst-art-wrap', html: sceneArt(spec.scene, artData(sim, spec)) });
  const gr = grain();
  if (gr) art.appendChild(h('div', { class: 'inst-grain', 'aria-hidden': 'true', style: { backgroundImage: gr } }));
  const content = h('div', { class: 'inst-content' });
  const el0 = [];
  const chartFor = (g) => { const fig = g.chart ? forecastFigure(sim, g.chart, { animated: true }) : null; if (fig) fills.push(fig); return fig; };
  if (spec.scene === 'emergency') {
    content.classList.add('two');
    content.append(newspaperEl(g0), docEl(sim, g0, { animated: true }));
  } else if (spec.scene === 'press') {
    const [mon, fis] = spec.groups;
    content.append(h('div', { class: 'inst-col' }, docEl(sim, mon, { animated: true, press: true, chart: chartFor(mon) }), docEl(sim, fis, { animated: true, press: true })));
  } else if (spec.scene === 'parliament') {
    const d = docEl(sim, g0, { animated: true });
    const leg = seatLegend(g0.senate);
    if (leg) d.insertBefore(leg, d.querySelector('.inst-stamp'));
    content.append(h('div', { class: 'inst-col' }, d));
  } else {
    content.append(h('div', { class: 'inst-col' }, docEl(sim, g0, { animated: true, chart: chartFor(g0) })));
    const adv = advisersEl(sim, g0);
    if (adv) el0.push(adv);
  }
  const el = h('section', { class: `inst-scene inst-scene-${spec.scene}`, style: { '--t': tScale.toFixed(2) }, 'aria-label': SCENE_NAME[spec.scene] }, art, content, el0);
  el._fill = () => fills.forEach((f) => f._fill?.());
  return el;
}

function artData(sim, spec) {
  if (spec.scene === 'parliament') return { senate: spec.groups[0]?.senate || null };
  if (spec.scene === 'emergency') {
    const keys = ['gdpGrowth', 'cpi', 'unemployment', 'cash', 'aud', 'fsi', 'commodityPrices', 'dwellingPriceYoY'];
    const hist = (sim.history || []).filter((x) => x.t <= sim.state.t).slice(-16);
    return { series: keys.map((k) => hist.map((x) => x[k]).filter(Number.isFinite)) };
  }
  return {};
}

function runFull(cx, ev, plan) {
  return new Promise((resolve) => {
    const host = hostOf();
    const prevFocus = document.activeElement;
    let idx = -1, stop = null, done = false, holding = false;
    const progress = h('div', { class: 'inst-progress', 'aria-hidden': 'true' }, h('i'));
    const label = h('span', { class: 'inst-where' });
    const skipBtn = h('button', { class: 'btn gold small inst-skip', type: 'button', 'data-test': 'inst-skip', onClick: (e) => { e.stopPropagation(); finish('skip'); } }, 'Skip', h('kbd', null, 'Esc'));
    const papersBtn = h('button', { class: 'btn ghost small inst-papers', type: 'button', onClick: (e) => { e.stopPropagation(); finish('papers'); openDecisionArchive(cx); } }, 'Decision papers');
    const aside = plan.cards.length ? h('div', { class: 'inst-aside', 'aria-label': 'Also this quarter' },
      h('span', { class: 'inst-aside-head' }, 'Also this quarter'), plan.cards.map((g) => cardEl(cx, g, { still: true, mini: true })),
      plan.overflow ? h('p', { class: 'inst-more' }, `${plan.overflow} more in Decision papers`) : null) : null;
    const stageBox = h('div', { class: 'inst-stagebox' });
    const layer = h('div', { class: 'inst-layer inst-full', role: 'region', 'aria-label': 'Institutional presentation of this quarter’s decisions', 'data-test': 'inst-scene' },
      stageBox,
      h('div', { class: 'inst-bar' }, label, h('span', { class: 'inst-bar-tools' }, papersBtn, skipBtn)),
      aside, progress);
    host.appendChild(layer);
    host.classList.add('inst-on');

    const onVis = () => layer.classList.toggle('inst-paused', document.hidden);
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish('skip'); }
      else if (e.key === 'ArrowRight' && layer.contains(document.activeElement)) { e.preventDefault(); e.stopPropagation(); next(); }
    };
    const onDown = (e) => { if (!layer.contains(e.target)) finish('outside'); };
    const onHold = (on) => () => { holding = on; layer.classList.toggle('inst-held', on); };
    layer.addEventListener('click', (e) => { if (!e.target.closest('.inst-doc, .inst-paper, .inst-advisers, .inst-aside, button, a')) finish('skip'); });
    layer.addEventListener('pointerover', (e) => { if (e.target.closest('.inst-doc, .inst-paper, .inst-advisers')) onHold(true)(); });
    layer.addEventListener('pointerout', (e) => { if (e.target.closest('.inst-doc, .inst-paper, .inst-advisers') && !e.relatedTarget?.closest?.('.inst-doc, .inst-paper, .inst-advisers')) onHold(false)(); });
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('visibilitychange', onVis);
    onVis();

    function next() {
      stop?.();
      idx++;
      if (idx >= plan.full.length) { finish('end'); return; }
      const spec = plan.full[idx];
      const scene = sceneEl(cx, spec, spec.duration);
      const old = stageBox.firstChild;
      if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 380); }
      stageBox.appendChild(scene);
      label.textContent = `${SCENE_NAME[spec.scene]}${plan.full.length > 1 ? ` · ${idx + 1} of ${plan.full.length}` : ''}`;
      const bar = progress.firstChild;
      bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
      bar.style.animationDuration = spec.duration + 'ms';
      setTimeout(() => { if (!done) scene._fill(); }, 90);
      stop = countdown(spec.duration, () => holding, next);
    }
    function finish(reason) {
      if (done) return;
      done = true;
      stop?.();
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('visibilitychange', onVis);
      const hadFocus = layer.contains(document.activeElement);
      host.classList.remove('inst-on');
      if (reason !== 'end') layer.remove();
      else { layer.classList.add('out'); setTimeout(() => layer.remove(), 260); }
      if (hadFocus && reason !== 'outside' && reason !== 'papers') { if (prevFocus?.isConnected) prevFocus.focus?.({ preventScroll: true }); else document.querySelector('#cx-main')?.focus?.({ preventScroll: true }); }
      if (active?.layer === layer) active = null;
      resolve(reason);
    }
    active = { kind: 'full', layer, finish };
    next();
    setTimeout(() => { if (!done) skipBtn.focus({ preventScroll: true }); }, 30);
  });
}

// ---------------------------------------------------------------- compact cards
function cardEl(cx, g, { still, mini } = {}) {
  return h('article', { class: `inst-card inst-card-${g.scene}${still ? '' : ' anim'}${mini ? ' mini' : ''}`, 'aria-label': `${g.title}: ${g.lines.slice(0, 2).join('; ') || g.headline || ''}` },
    h('div', { class: 'inst-card-seal', 'aria-hidden': 'true' }),
    h('div', { class: 'inst-card-body' },
      h('span', { class: 'inst-card-kicker' }, `${SCENE_NAME[g.scene]} · ${STATUS[g.origin] || (g.bill ? 'Senate' : 'Implemented')}`),
      h('strong', null, g.title),
      h('span', { class: 'inst-card-line' }, g.category === 'shock' ? g.headline : (g.lines[0] || g.note || '')),
      g.lines.length > 1 && g.category !== 'shock' ? h('span', { class: 'inst-card-more' }, `+${g.lines.length - 1} more`) : null),
    g.stamp ? stampEl(g, !still) : null);
}

function runCards(cx, ev, plan, { still, quiet }) {
  return new Promise((resolve) => {
    const host = hostOf();
    let done = false, stop = null, holding = false;
    const close = h('button', { class: 'icon-btn inst-cards-close', type: 'button', 'aria-label': 'Dismiss decision cards', onClick: () => finish('dismiss') }, '✕');
    const papers = h('button', { class: 'btn ghost small', type: 'button', 'data-test': 'inst-papers', onClick: () => { finish('papers'); openDecisionArchive(cx); } }, 'Decision papers');
    const box = h('div', { class: `inst-cards${still ? ' inst-static' : ''}${quiet ? ' quiet' : ''}`, role: 'region', 'aria-label': 'Decisions this quarter', 'data-test': 'inst-cards' },
      plan.cards.map((g) => cardEl(cx, g, { still: still || quiet })),
      h('div', { class: 'inst-cards-tools' }, plan.overflow ? h('span', { class: 'inst-more' }, `+${plan.overflow} more`) : null, papers, close));
    box.addEventListener('pointerenter', () => { holding = true; });
    box.addEventListener('pointerleave', () => { holding = false; });
    box.addEventListener('focusin', () => { holding = true; });
    box.addEventListener('focusout', () => { holding = false; });
    host.appendChild(box);
    const onVis = () => box.classList.toggle('inst-paused', document.hidden);
    document.addEventListener('visibilitychange', onVis);
    function finish(reason) {
      if (done) return;
      done = true; stop?.();
      document.removeEventListener('visibilitychange', onVis);
      if (reason === 'superseded' || still) box.remove();
      else { box.classList.add('out'); setTimeout(() => box.remove(), 300); }
      if (active?.layer === box) active = null;
      if (!still) resolve(reason);
    }
    active = { kind: 'cards', layer: box, finish };
    // still cards never hold up the operations centre: resolve now, leave the card readable for a while
    if (still) { resolve('static'); stop = countdown(9000, () => holding, () => finish('end')); }
    else stop = countdown(plan.duration, () => holding, () => finish('end'));
  });
}

// ---------------------------------------------------------------- archive
/** "Decision papers": every implemented decision, Senate vote and major shock, as documents. */
export function openDecisionArchive(cx) {
  const sim = cx.sim;
  const entries = [...(sim.policyHistory || [])].slice(-16).reverse();
  const P = sim.state?.politics;
  const votes = [...(P?.resolved || [])].slice(-8).reverse();
  const shocks = (sim.news || []).filter((n) => n.major).slice(-6).reverse();
  const docs = (gs) => gs.map((g) => docEl(sim, g, { compact: true }));
  const sec = (title, kids) => (kids.length ? h('section', { class: 'inst-arch-sec' }, h('h3', null, title), h('div', { class: 'inst-arch-grid' }, kids)) : null);
  const body = h('div', { class: 'inst-archive' },
    h('p', { class: 'muted small' }, 'Implemented decisions and their effective quarters, Senate votes and major external shocks. Staged proposals are not listed until they take effect. The full activity log is in Cabinet records.'),
    sec('Implemented decisions', docs(entries.flatMap((e) => groupsFromEntry(e)))),
    sec('Senate votes', docs(votes.map((r) => groupFromBill({ id: r.id, title: r.title, outcome: r.outcome, odds: r.odds, labels: [] }, { resolved: r, date: sim.dateLabel(r.resolvedAt) })).filter(Boolean))),
    sec('Major external shocks', docs(shocks.map((n) => groupFromNews([n], sim.dateLabel(n.t))).filter(Boolean))),
    !entries.length && !votes.length && !shocks.length ? h('p', null, 'No decisions have taken effect yet.') : null);
  return modal(body, { title: 'Decision papers', wide: true, className: 'inst-archive-modal' });
}
