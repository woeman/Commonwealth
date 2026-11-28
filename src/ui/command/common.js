// Shared helpers for the Command (Policymaker / Commonwealth) interface.
import { h, fmt } from '../dom.js';
import { INDICATORS, IND_BY_ID } from '../../engine/indicators.js';

export const LEVEL_ORDER = { foundations: 0, policymaker: 1, commonwealth: 2 };

/** Indicators added by the extensions (households, regions, politics). Shown when present. */
export const EXT_INDICATORS = [
  ['gini', 'Income Gini coefficient', 'ratio', 'Households', 'lower'],
  ['wealthGini', 'Wealth Gini coefficient', 'ratio', 'Households', 'lower'],
  ['poverty', 'Relative poverty rate', '%', 'Households', 'lower'],
  ['top10share', 'Income share of top 10%', '%', 'Households', 'context'],
  ['bottom40share', 'Income share of bottom 40%', '%', 'Households', 'higher'],
  ['palma', 'Palma ratio', 'x', 'Households', 'lower'],
  ['mortgagorStress', 'Mortgage holders under financial stress', '%', 'Households', 'lower'],
  ['renterStress', 'Renters under financial stress', '%', 'Households', 'lower'],
  ['miningShare', 'Mining share of GDP (current prices)', '%', 'Industry & regions', 'context'],
  ['manufacturingShare', 'Manufacturing share of GDP', '%', 'Industry & regions', 'context'],
  ['servicesShare', 'Services share of GDP', '%', 'Industry & regions', 'context'],
  ['regionalDispersion', 'Regional dispersion of GSP per head', '%', 'Industry & regions', 'lower'],
  ['stateUnempSpread', 'Spread of state unemployment rates', 'pp', 'Industry & regions', 'lower'],
  ['approval', 'Government approval', '%', 'Politics', 'higher'],
  ['politicalCapital', 'Political capital', 'index', 'Politics', 'higher'],
  ['tppPoll', 'Two-party-preferred poll (government)', '%', 'Politics', 'higher'],
  ['groupSatisfaction', 'Average interest-group satisfaction', 'index', 'Politics', 'higher'],
].map(([id, label, unit, cat, polarity]) => ({ id, label, unit, cat, level: 'policymaker', desc: '', polarity, ext: true }));
export const EXT_BY_ID = Object.fromEntries(EXT_INDICATORS.map((i) => [i.id, i]));
export const indMeta = (id) => IND_BY_ID[id] || EXT_BY_ID[id] || { id, label: id, unit: '', cat: 'Other' };

/** Indicators visible at the sim's complexity level, grouped by category. */
export function visibleIndicators(sim) {
  const lvl = LEVEL_ORDER[sim.profile.id] ?? 2;
  const ind = sim.state.ind;
  const list = INDICATORS.filter((i) => (LEVEL_ORDER[i.level] ?? 0) <= lvl && Number.isFinite(ind[i.id]));
  for (const e of EXT_INDICATORS) if (Number.isFinite(ind[e.id])) list.push(e);
  const groups = new Map();
  for (const i of list) { if (!groups.has(i.cat)) groups.set(i.cat, []); groups.get(i.cat).push(i); }
  return groups;
}

export function fmtUnit(v, unit, d) {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  switch (unit) {
    case '%': case '% GDP': return v.toFixed(d ?? 1) + '%';
    case 'pp': return fmt.signed(v, d ?? 1, ' pp');
    case '$bn/yr': return fmt.bn(v);
    case '$': return fmt.money(v);
    case 'US$': return 'US$' + v.toFixed(d ?? 3);
    case 'k/yr': return Math.round(v).toLocaleString('en-AU') + 'k';
    case 'k': return Math.round(v).toLocaleString('en-AU') + 'k';
    case 'x': return v.toFixed(d ?? 1) + '×';
    case 'ratio': return v.toFixed(d ?? 3);
    case 'Mt/yr': return Math.round(v) + ' Mt';
    case 'index': case '0–100': return v.toFixed(d ?? 1);
    default: return Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-AU') : v.toFixed(d ?? 2);
  }
}
export const fmtInd = (id, v, d) => fmtUnit(v, indMeta(id).unit, d);

/** Player-facing history (synthetic pre-history removed). */
export const realHistory = (sim) => sim.history.filter((r) => !r.synthetic);

export function sparkline(values, { w = 110, h: hh = 28, cls = '' } = {}) {
  const vals = values.filter((v) => Number.isFinite(v));
  const svg = h('svg', { class: 'cx-spark ' + cls, viewBox: `0 0 ${w} ${hh}`, 'aria-hidden': 'true', preserveAspectRatio: 'none' });
  if (vals.length < 2) return svg;
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const x = (i) => (i / (vals.length - 1)) * (w - 4) + 2;
  const y = (v) => hh - 3 - (v - lo) / (hi - lo) * (hh - 6);
  if (lo < 0 && hi > 0) svg.appendChild(h('line', { x1: 0, x2: w, y1: y(0), y2: y(0), class: 'zero' }));
  svg.appendChild(h('polyline', { points: vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ') }));
  svg.appendChild(h('circle', { cx: x(vals.length - 1), cy: y(vals[vals.length - 1]), r: 2.2 }));
  return svg;
}

// ------------------------------------------------------------------ policy paths
export function getPath(obj, path) { return String(path).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
export function setPath(obj, path, v) {
  const ks = String(path).split('.');
  let o = obj;
  for (let i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
  o[ks[ks.length - 1]] = v;
  return obj;
}
export const changeOf = (path, v) => setPath({}, path, v);

let uid = 0;
export const nextId = (p = 'cx') => `${p}-${++uid}`;

/**
 * A staged-policy slider. spec: { label, path, min, max, step, fmt(v), help, area, note }
 * cx: command context (stage, pol, can, applied).
 */
export function rangeCtl(cx, spec) {
  const id = nextId('rng');
  const cur = () => getPath(cx.pol(), spec.path);
  const applied = getPath(cx.sim.policy, spec.path);
  const f = spec.fmt || ((v) => String(v));
  const disabled = !cx.can(spec.area || 'gov');
  const v0 = cur() ?? spec.min;
  const read = h('output', { class: 'cx-read', for: id }, f(v0));
  const was = h('span', { class: 'cx-was' }, Math.abs((v0 ?? 0) - (applied ?? 0)) > 1e-9 ? `now ${f(applied)}` : '');
  const input = h('input', { type: 'range', id, min: spec.min, max: spec.max, step: spec.step, value: v0, disabled, 'aria-describedby': spec.help ? id + '-h' : null,
    onInput: (e) => { read.textContent = f(+e.target.value); },
    onChange: (e) => commit(+e.target.value) });
  const commit = (v) => {
    v = Math.max(spec.min, Math.min(spec.max, Math.round(v / spec.step) * spec.step));
    v = +v.toFixed(6);
    input.value = v; read.textContent = f(v);
    was.textContent = Math.abs(v - (applied ?? 0)) > 1e-9 ? `now ${f(applied)}` : '';
    cx.stage(changeOf(spec.path, v), `${spec.label}: ${f(v)}`);
  };
  const nudge = (dir) => commit((+input.value) + dir * spec.step);
  return h('div', { class: 'cx-ctl' + (disabled ? ' locked' : '') },
    h('div', { class: 'cx-ctl-head' }, h('label', { for: id }, spec.label), h('span', { class: 'cx-ctl-val' }, read, was)),
    h('div', { class: 'cx-ctl-row' },
      h('button', { class: 'cx-nudge', type: 'button', disabled, 'aria-label': `Decrease ${spec.label}`, onClick: () => nudge(-1) }, '−'),
      input,
      h('button', { class: 'cx-nudge', type: 'button', disabled, 'aria-label': `Increase ${spec.label}`, onClick: () => nudge(1) }, '+')),
    spec.help ? h('p', { class: 'cx-help', id: id + '-h' }, spec.help) : null);
}

export function toggleCtl(cx, spec) {
  const id = nextId('tg');
  const v = !!getPath(cx.pol(), spec.path);
  const applied = !!getPath(cx.sim.policy, spec.path);
  const disabled = !cx.can(spec.area || 'gov');
  const on = spec.invert ? !v : v;
  return h('div', { class: 'cx-ctl cx-toggle' + (disabled ? ' locked' : '') },
    h('label', { for: id, class: 'cx-switch' },
      h('input', { type: 'checkbox', id, checked: on, disabled, onChange: (e) => { const nv = spec.invert ? !e.target.checked : e.target.checked; cx.stage(changeOf(spec.path, nv), `${spec.label}: ${e.target.checked ? 'yes' : 'no'}`); } }),
      h('span', { class: 'cx-switch-ui', 'aria-hidden': 'true' }),
      h('span', null, spec.label, v !== applied ? h('span', { class: 'cx-was' }, ' (staged)') : null)),
    spec.help ? h('p', { class: 'cx-help' }, spec.help) : null);
}

export function selectCtl(cx, spec) {
  const id = nextId('sel');
  const v = getPath(cx.pol(), spec.path);
  const disabled = !cx.can(spec.area || 'gov');
  return h('div', { class: 'cx-ctl' + (disabled ? ' locked' : '') },
    h('div', { class: 'cx-ctl-head' }, h('label', { for: id }, spec.label)),
    h('select', { id, disabled, onChange: (e) => cx.stage(changeOf(spec.path, e.target.value), `${spec.label}: ${e.target.selectedOptions[0].textContent}`) },
      spec.options.map(([val, lab]) => h('option', { value: val, selected: val === v }, lab))),
    spec.help ? h('p', { class: 'cx-help' }, spec.help) : null);
}

/** A department section card. */
export function card(title, opts = {}, ...children) {
  return h('section', { class: 'cx-card' + (opts.cls ? ' ' + opts.cls : ''), 'aria-label': title },
    h('header', { class: 'cx-card-head' }, opts.kicker ? h('span', { class: 'kicker' }, opts.kicker) : null, h('h3', null, title), opts.tools || null),
    ...children);
}

export function deptHead(title, kicker, lede, extra) {
  return h('header', { class: 'cx-dept-head' }, h('span', { class: 'kicker' }, kicker), h('h2', null, title), lede ? h('p', { class: 'lede' }, lede) : null, extra || null);
}

export function lockedNote(text) { return h('p', { class: 'cx-locked-note' }, h('span', { 'aria-hidden': 'true' }, '⛬ '), text); }

/** A compact readout grid: [[label, value, cls?], ...] */
export function readouts(items) {
  return h('dl', { class: 'cx-readouts' }, items.filter(Boolean).map(([k, v, cls]) => h('div', { class: 'cx-ro' + (cls ? ' ' + cls : '') }, h('dt', null, k), h('dd', null, v))));
}

// ------------------------------------------------------------------ colour scales (for maps / bars)
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join(''); };
export function scaleColour(v, lo, hi, kind = 'seq', invert = false) {
  if (!Number.isFinite(v)) return '#1a2a44';
  let t = hi === lo ? 0.5 : (v - lo) / (hi - lo);
  if (invert) t = 1 - t;
  if (kind === 'div') return t < 0.5 ? mix('#c4574a', '#24395a', t * 2) : mix('#24395a', '#5fae7d', (t - 0.5) * 2);
  return mix('#1c3050', '#e2b65e', t);
}

export function csvCell(v) { if (v === null || v === undefined) return ''; const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
export function toCSV(rows) { return rows.map((r) => r.map(csvCell).join(',')).join('\n'); }

export const pctF = (d = 1) => (v) => (v * 100).toFixed(d) + '%';
export const numF = (d = 2, unit = '') => (v) => v.toFixed(d) + unit;
export const signedF = (d = 2, unit = '') => (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d) + unit;
