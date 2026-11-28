// Cinematic policy transmission view for the living map (v0.3).
//
// When a decision has been IMPLEMENTED (it is in sim.policyHistory), the map can walk through the
// channels it works through, flying the camera between the places where each channel is felt and
// drawing the flow between them. Each step keeps four things apart:
//
//   Theory     what economics expects through this channel (the transmission chain's own text)
//   Forecast   the model's central projection of the difference this decision makes over the next
//              four quarters (with the decision versus reverting it now; conditional on no new shocks)
//   Realised   what has actually happened to the indicator since the decision (all influences mixed)
//   Shocks     external shocks that began in the same period, listed separately (not caused by policy)
//
// Staged but unimplemented proposals never appear here and never change the world.

import { h, fmt } from '../dom.js';
import { CHAINS } from '../../content/transmission.js';
import { IND_BY_ID } from '../../engine/indicators.js';
import { Simulation } from '../../engine/sim.js';
import { HOTSPOTS } from './hotspots.js';

const HS = Object.fromEntries(HOTSPOTS.map((x) => [x.id, x]));
// where each indicator's channel is felt on the painting (null = national overview)
const PLACE = {
  cash: 'cbd', mortgageRate: 'cbd', creditGrowth: 'cbd', businessRate: 'cbd',
  consumption: 'suburbs', realDisposableIncome: 'suburbs', dwellingPrices: 'suburbs', dwellingInvestment: 'suburbs',
  investment: 'manufacturing', businessInvestment: 'manufacturing',
  exports: 'containerport', netExports: 'containerport', aud: 'containerport', imports: 'containerport',
  government: 'cbd', publicInvestment: 'rail',
  realGDP: null, cyclical: null, unemployment: null, priceLevel: null, cpi: null, potentialGDP: null, naturalRate: null,
};
const KEY_CHAIN = {
  'spend.infrastructure': 'supply-infrastructure', 'programmes.infrastructure': 'supply-infrastructure',
  'spend.vocational': 'supply-training', 'programmes.training': 'supply-training', 'programmes.research': 'supply-research', 'spend.research': 'supply-research',
};

const getPath = (o, p) => String(p).split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
function setPath(o, p, v) { const ks = String(p).split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) a = a[ks[i]] = a[ks[i]] ?? {}; a[ks[ks.length - 1]] = v; }

/** Pick the transmission chain for a policy-history entry (pure). */
export function chainForEntry(entry) {
  if (!entry?.changes?.length) return null;
  const score = (d) => (d.key === 'cashRate' ? 3 : /Adj$|incomeTax/.test(d.key) ? 2 : 1) * (typeof d.to === 'number' && typeof d.from === 'number' ? 1 : 0.5);
  const changes = [...entry.changes].filter((d) => !String(d.key).startsWith('lab.')).sort((a, b) => score(b) - score(a));
  for (const d of changes) {
    if (typeof d.to !== 'number' || typeof d.from !== 'number' || Math.abs(d.to - d.from) < 1e-9) continue;
    const dir = d.to > d.from ? 'up' : 'down';
    const direct = KEY_CHAIN[d.key];
    if (direct && dir === 'up') { const c = CHAINS.find((x) => x.id === direct); if (c) return { chain: c, change: d, dir }; }
    const c = CHAINS.find((x) => x.trigger?.key === d.key && x.trigger.direction === dir);
    if (c) return { chain: c, change: d, dir };
    if (String(d.key).startsWith('spend.')) {
      const g = CHAINS.find((x) => x.id === (dir === 'up' ? 'fiscal-spending-up' : 'fiscal-spending-down'));
      if (g) return { chain: g, change: d, dir, generic: true };
    }
  }
  return changes.length ? { chain: null, change: changes[0], dir: null } : null;
}

/** Model forecast of the difference the decision makes (with it vs reverting it now), 4 quarters. */
export function decisionEffect(sim, entry, h = 4) {
  try {
    const keep = Simulation.deserialize(structuredClone(sim.serialize()));
    const rev = Simulation.deserialize(structuredClone(sim.serialize()));
    keep.pending = null; rev.pending = null;
    for (const d of entry.changes) if (getPath(rev.policy, d.key) !== undefined || d.from !== undefined) setPath(rev.policy, d.key, structuredClone(d.from));
    const a = keep._forecastPath(h, null), b = rev._forecastPath(h, null);
    return { keep: a, revert: b, h };
  } catch (e) { console.error(e); return null; }
}

/** Realised change in an indicator since the quarter before the decision took effect. */
export function realisedSince(sim, t, id) {
  const H = (sim.history || []).filter((e) => !e.synthetic);
  const before = H.find((e) => e.t === t - 1) || H.find((e) => e.t === t);
  const now = H[H.length - 1];
  if (!before || !now || !Number.isFinite(before[id]) || !Number.isFinite(now[id])) return null;
  return { from: before[id], to: now[id], quarters: now.t - (t - 1) };
}

const isRate = (id) => ['%', '% GDP'].includes(IND_BY_ID[id]?.unit);
function fmtDelta(id, a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return '—';
  if (isRate(id) || id === 'cyclical') return fmt.pp(b - a);
  const pct = a ? (b / a - 1) * 100 : 0;
  return fmt.signed(pct, Math.abs(pct) < 0.1 ? 2 : 1, '%');
}

/**
 * createTransmission({ host, cam, getSim, level, cinematic, onFrame })
 *  start(entry, { auto }) -> Promise; stop(); draw(g, t, scale) draws the flow arcs in image px.
 */
export function createTransmission({ host, cam, getSim, level = () => 'plain', cinematic = () => true, onChange = () => {} }) {
  let run = null;          // { entry, chain, steps, i, timer, effect, resolve }
  const el = h('section', { class: 'lm-tx', hidden: true, role: 'dialog', 'aria-modal': 'false', 'aria-label': 'Policy transmission', tabindex: '-1' });
  host.appendChild(el);

  function nodePos(step) {
    const id = PLACE[step.indicator] ?? (step.curve ? null : undefined);
    const hs = id ? HS[id] : null;
    return hs ? { x: hs.pos[0], y: hs.pos[1], z: 2.2, name: hs.name } : { x: 793, y: 496, z: 1, name: 'The national economy' };
  }

  function buildSteps(entry, pick) {
    if (pick?.chain) return pick.chain.steps.map((s) => ({ ...s, place: nodePos(s) }));
    // decisions without a teaching chain: decision, where it lands, the economy
    const d = pick?.change;
    return [
      { id: 'decision', variable: 'The decision', plain: d?.label || 'A policy change takes effect.', university: d?.label, advanced: d?.label, place: { x: 1250, y: 532, z: 1.6, name: 'Government' } },
      { id: 'economy', variable: 'The wider economy', indicator: 'realGDP', plain: 'Its effects spread through spending, prices and jobs over the following quarters.', university: 'Effects work through aggregate demand and supply with lags.', advanced: 'The size and timing depend on the state of the economy and on how the Reserve Bank responds.', place: { x: 793, y: 496, z: 1, name: 'The national economy' } },
    ];
  }

  function render() {
    if (!run) { el.hidden = true; return; }
    const sim = getSim();
    const { entry, steps, i, effect } = run;
    const st = steps[i];
    const lv = level();
    const id = st.indicator;
    const meta = id && IND_BY_ID[id];
    let fc = null, rl = null;
    if (meta && effect) {
      const k = effect.keep[effect.h - 1]?.[id], r = effect.revert[effect.h - 1]?.[id];
      if (Number.isFinite(k) && Number.isFinite(r)) fc = fmtDelta(id, r, k);
    }
    if (meta && sim.state.t >= entry.t) {
      const re = realisedSince(sim, entry.t, id);
      if (re && re.quarters >= 1) rl = { text: fmtDelta(id, re.from, re.to), q: re.quarters };
    }
    const shocks = (sim.news || []).filter((n) => n.kind === 'event' && n.t >= entry.t - 1 && n.t <= entry.t + 1).map((n) => n.title);
    const quartersSince = sim.state.t - entry.t + 1;
    el.replaceChildren(
      h('div', { class: 'lm-tx-frame', 'aria-hidden': 'true' }),
      h('header', { class: 'lm-tx-head' },
        h('div', null, h('div', { class: 'lm-tx-kicker' }, 'Policy transmission'), h('h3', { class: 'lm-tx-title' }, run.pick?.chain?.title || 'How this decision works')),
        h('button', { class: 'lm-card-close', type: 'button', 'aria-label': 'Close the transmission view', onClick: () => api.stop() }, h('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('path', { d: 'M4 4l8 8M12 4l-8 8' })))),
      h('ol', { class: 'lm-tx-status', 'aria-label': 'Status' },
        h('li', { class: 'done' }, h('b', null, 'Proposed'), h('span', null, 'staged in the in-tray')),
        h('li', { class: 'done' }, h('b', null, 'Implemented'), h('span', null, entry.date || '')),
        h('li', { class: fc ? 'done' : '' }, h('b', null, 'Forecast'), h('span', null, 'conditional projection')),
        h('li', { class: rl ? 'done' : '' }, h('b', null, 'Realised'), h('span', null, rl ? `${quartersSince} quarter${quartersSince > 1 ? 's' : ''} so far` : 'too early to tell'))),
      h('p', { class: 'lm-tx-decision' }, entry.changes.map((c) => c.label).join('; ')),
      h('div', { class: 'lm-tx-step', 'aria-live': 'polite' },
        h('div', { class: 'lm-tx-stepno' }, `Step ${i + 1} of ${steps.length} · ${st.place?.name || ''}`),
        h('h4', null, st.variable),
        h('p', { class: 'lm-tx-theory' }, h('span', { class: 'lm-tx-tag' }, 'Theory'), st[lv] || st.plain),
        meta ? h('dl', { class: 'lm-tx-figs' },
          h('div', null, h('dt', null, 'Model forecast', h('small', null, `difference this decision makes after ${effect?.h || 4} quarters`)), h('dd', null, fc ?? 'not available')),
          h('div', null, h('dt', null, 'Realised so far', h('small', null, 'actual change since the decision, all influences')), h('dd', null, rl ? rl.text : 'too early'))) : null),
      shocks.length ? h('p', { class: 'lm-tx-shock' }, h('b', null, 'External shocks in the same period: '), shocks.join(', '), '. These are not caused by the decision.') : null,
      h('p', { class: 'lm-tx-note' }, 'Forecasts are the model’s central projection, conditional on no new shocks; outcomes are uncertain. Lags mean most effects take several quarters.'),
      h('div', { class: 'lm-tx-nav' },
        h('button', { class: 'lm-btn', type: 'button', disabled: i === 0, onClick: () => go(i - 1, true) }, 'Previous'),
        h('button', { class: 'lm-btn', type: 'button', onClick: () => (run.playing ? pauseRun() : resume()) }, run.playing ? 'Pause' : 'Play'),
        i < steps.length - 1 ? h('button', { class: 'lm-btn lm-btn-primary', type: 'button', onClick: () => go(i + 1, true) }, 'Next') : h('button', { class: 'lm-btn lm-btn-primary', type: 'button', onClick: () => api.stop() }, 'Done')));
    el.hidden = false;
  }

  function go(i, manual) {
    if (!run) return;
    clearTimeout(run.timer);
    run.prev = run.i; run.i = Math.max(0, Math.min(run.steps.length - 1, i)); run.t0 = performance.now();
    if (manual) run.playing = false;
    const p = run.steps[run.i].place;
    cam.flyTo({ x: p.x, y: p.y, z: p.z }, { dur: cinematic() ? undefined : 0 });
    render(); onChange();
    if (run.playing) run.timer = setTimeout(() => { if (!run) return; if (run.i < run.steps.length - 1) go(run.i + 1); else { run.playing = false; render(); } }, 4200);
  }
  function pauseRun() { if (!run) return; run.playing = false; clearTimeout(run.timer); render(); }
  function resume() { if (!run) return; run.playing = true; go(run.i < run.steps.length - 1 ? run.i + 1 : 0); }

  const onKey = (e) => { if (e.key === 'Escape' && run) { e.stopPropagation(); api.stop(); } };
  el.addEventListener('keydown', onKey);

  const api = {
    el,
    get active() { return !!run; },
    start(entry, { auto = false } = {}) {
      const sim = getSim();
      if (!entry || !sim) return;
      api.stop(true);
      const pick = chainForEntry(entry);
      const steps = buildSteps(entry, pick);
      run = { entry, pick, steps, i: 0, prev: null, playing: auto && cinematic(), effect: decisionEffect(sim, entry), t0: performance.now() };
      go(0);
      if (!auto) el.focus({ preventScroll: true });
    },
    stop(silent) {
      if (!run) return;
      clearTimeout(run.timer);
      run = null; el.hidden = true;
      if (!silent) { cam.home(); onChange(); }
    },
    /** Flow arcs and the current node ring, in image pixels. */
    draw(g, t, scale) {
      if (!run) return;
      const st = run.steps[run.i];
      const p = st.place;
      const age = (performance.now() - run.t0) / 1000;
      g.save();
      // previous -> current: a gold arc with travelling sparks
      if (run.prev !== null && run.prev !== run.i) {
        const a = run.steps[run.prev].place;
        const cx = (a.x + p.x) / 2, cy = Math.min(a.y, p.y) - 60 - Math.abs(a.x - p.x) * 0.15;
        g.strokeStyle = 'rgba(236,208,138,0.85)'; g.lineWidth = 2.2 / scale; g.setLineDash([6 / scale, 5 / scale]); g.lineDashOffset = -age * 30 / scale;
        g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(cx, cy, p.x, p.y); g.stroke(); g.setLineDash([]);
        for (let k = 0; k < 5; k++) {
          const u = ((age * 0.5 + k / 5) % 1);
          const x = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * cx + u * u * p.x, y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * cy + u * u * p.y;
          g.fillStyle = 'rgba(255,236,180,0.95)'; g.beginPath(); g.arc(x, y, 3 / scale, 0, Math.PI * 2); g.fill();
        }
      }
      if (p.z > 1) {
        const r = (22 + 6 * Math.sin(age * 3)) / Math.max(1, scale * 0.6);
        g.strokeStyle = 'rgba(236,208,138,0.95)'; g.lineWidth = 2.4 / scale;
        g.beginPath(); g.ellipse(p.x, p.y, r, r * 0.62, 0, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = 'rgba(236,208,138,0.4)'; g.lineWidth = 6 / scale; g.stroke();
      }
      g.restore();
    },
    destroy() { api.stop(true); el.remove(); },
  };
  return api;
}
