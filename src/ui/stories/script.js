// Animated economic stories: the pure "script" layer (no DOM).
//
// A transmission chain (src/content/transmission.js) is a list of causal steps. This module turns
// each step into a *frame* of the miniature-town diorama: which participants are in focus, which
// flows of money, goods, workers or interest-rate signals run between them, which labels to show,
// and the caption. The direction and SIZE of every flow come from the simulation's own comparative
// static (sim.preview() / sim.previewComponents()), never from decoration: if the model says
// household spending barely moves next quarter, the shop flow barely changes.
//
// Evidence shape (the same as the Foundations screen's view()):
//   { b: { c: ctxBefore, sol: { Y, P } }, a: { c: ctxAfter, sol: { Y, P } }, comps: { before, after } }
// where comps.before/after are demandAt() results (C, I, G, X, M, Y, Yd, TR, u, W ...).
// Pass `null` for a theory-only story ("what we expect"), which draws hollow, unsized arrows.

import { adOutput, srasPrice } from '../../engine/model.js';

/** The participants drawn in the town. Labels are UI text, never painted into the art. */
export const ACTORS = {
  rba: { label: 'Reserve Bank', short: 'RBA' },
  bank: { label: 'Commercial bank', short: 'Bank' },
  govt: { label: 'Government', short: 'Government' },
  homes: { label: 'Households', short: 'Households' },
  shop: { label: 'Shops', short: 'Shops' },
  factory: { label: 'Businesses', short: 'Business' },
  build: { label: 'Building site', short: 'Building' },
  port: { label: 'Port', short: 'Port' },
  world: { label: 'Overseas buyers', short: 'Overseas' },
};

/** What each measure means to a student, and how it is read from the evidence. */
export const MEASURES = {
  C: { label: 'Household spending', kind: 'money' },
  I: { label: 'Investment', kind: 'money' },
  G: { label: 'Government purchases', kind: 'money', plural: true },
  X: { label: 'Exports', kind: 'money', plural: true },
  M: { label: 'Imports', kind: 'money', plural: true },
  NX: { label: 'Net exports', kind: 'money', plural: true },
  Y: { label: 'Real GDP', kind: 'money' },
  Yd: { label: 'Take-home income', kind: 'money' },
  TR: { label: 'Transfer payments', kind: 'money', plural: true },
  tax: { label: 'Income tax paid', kind: 'money' },
  AD: { label: 'Total spending (AD)', kind: 'money' },
  cash: { label: 'Cash rate', kind: 'rate' },
  mortgage: { label: 'Mortgage rate', kind: 'rate' },
  business: { label: 'Business loan rate', kind: 'rate' },
  P: { label: 'Price level', kind: 'pct' },
  u: { label: 'Unemployment', kind: 'pts' },
  uStar: { label: 'Natural rate of unemployment', kind: 'pts' },
  Ystar: { label: 'Productive capacity', kind: 'pct' },
  e: { label: 'Australian dollar', kind: 'pct' },
  H: { label: 'Dwelling prices', kind: 'pct', plural: true },
  sras: { label: 'Production costs', kind: 'pct', plural: true },
};

/** Size references: a change of REF (in the measure's own units) draws a full-size flow. */
const SCALE = {
  money: { ref: 0.5, eps: 0.003 },   // % of real GDP
  rate: { ref: 1.0, eps: 0.005 },    // percentage points
  pct: { ref: 0.4, eps: 0.002 },     // per cent
  pts: { ref: 0.3, eps: 0.002 },     // percentage points
};
const REF_OVERRIDE = { e: 3, H: 2, Ystar: 0.3, sras: 0.5 };

/**
 * Size of a change on a 0..1 scale. Square-root scaling keeps small but real effects visible while
 * preserving order: a bigger model change always draws a bigger flow.
 */
export function flowSize(rel, ref, eps) {
  const a = Math.abs(rel);
  if (!isFinite(a) || a < eps) return 0;
  return Math.min(1, Math.sqrt(a / ref));
}

/** Words for a size, for captions and screen readers. */
export function sizeWord(size) {
  return size <= 0 ? 'no noticeable' : size < 0.15 ? 'a very small' : size < 0.4 ? 'a small' : size < 0.75 ? 'a moderate' : 'a large';
}

/**
 * Read every measure from the evidence. Returns null when there is no evidence.
 * Each entry: { key, label, kind, delta, rel, dir (-1|0|1), size (0..1) }.
 * Money deltas are real $bn per quarter (as in the engine); `annual` is delta × 4.
 */
export function measuresFrom(ev) {
  if (!ev || !ev.comps || !ev.b || !ev.a) return null;
  const b = ev.comps.before, a = ev.comps.after;
  const cb = ev.b.c || {}, ca = ev.a.c || {}, sb = ev.b.sol || {}, sa = ev.a.sol || {};
  const Y0 = b.Y || sb.Y || 1;
  const raw = {};
  const money = (k, d) => { raw[k] = { delta: d, rel: d / Y0 * 100 }; };
  money('C', a.C - b.C); money('I', a.I - b.I); money('G', a.G - b.G); money('X', a.X - b.X); money('M', a.M - b.M);
  money('NX', (a.X - a.M) - (b.X - b.M)); money('Y', a.Y - b.Y); money('Yd', a.Yd - b.Yd); money('TR', a.TR - b.TR);
  if (isFinite(a.W) && isFinite(b.W) && isFinite(ca.tInc) && isFinite(cb.tInc)) money('tax', a.W * ca.tInc - b.W * cb.tInc);
  try {
    if (cb.p && ca.p && isFinite(sb.P)) money('AD', adOutput(ca, sb.P) - adOutput(cb, sb.P));
  } catch { /* AD shift unavailable: leave unset */ }
  const pts = (k, d) => { raw[k] = { delta: d, rel: d }; };
  const pct = (k, x1, x0) => { if (isFinite(x1) && isFinite(x0) && x0) raw[k] = { delta: (x1 / x0 - 1) * 100, rel: (x1 / x0 - 1) * 100 }; };
  if (isFinite(ca.cash) && isFinite(cb.cash)) pts('cash', ca.cash - cb.cash);
  if (isFinite(ca.mortgage) && isFinite(cb.mortgage)) pts('mortgage', ca.mortgage - cb.mortgage);
  if (isFinite(ca.businessRate) && isFinite(cb.businessRate)) pts('business', ca.businessRate - cb.businessRate);
  pct('P', sa.P, sb.P);
  if (isFinite(a.u) && isFinite(b.u)) pts('u', a.u - b.u);
  if (isFinite(ca.uStar) && isFinite(cb.uStar)) pts('uStar', ca.uStar - cb.uStar);
  pct('Ystar', ca.Ystar, cb.Ystar);
  pct('e', ca.e, cb.e);
  if (ca.housing && cb.housing) pct('H', ca.housing.H, cb.housing.H);
  try {
    if (cb.p && ca.p && isFinite(sb.Y) && isFinite(cb.Ystar) && isFinite(ca.Ystar)) {
      const s0 = srasPrice(cb, (sb.Y / cb.Ystar - 1) * 100), s1 = srasPrice(ca, (sb.Y / ca.Ystar - 1) * 100);
      raw.sras = { delta: (s1 / s0 - 1) * 100, rel: (s1 / s0 - 1) * 100 };
    }
  } catch { /* SRAS shift unavailable */ }
  const out = {};
  for (const [k, r] of Object.entries(raw)) {
    if (!isFinite(r.delta)) continue;
    const m = MEASURES[k];
    const sc = SCALE[m.kind];
    const ref = REF_OVERRIDE[k] ?? sc.ref;
    const size = flowSize(r.rel, ref, sc.eps);
    out[k] = { key: k, label: m.label, kind: m.kind, plural: !!m.plural, delta: r.delta, rel: r.rel, annual: m.kind === 'money' ? r.delta * 4 : r.delta, dir: size === 0 ? 0 : Math.sign(r.delta), size };
  }
  return out;
}

// ------------------------------------------------------------------ chains → actors

/** Stance of each chain: +1 expansionary / favourable, −1 contractionary / adverse. */
const STANCE = {
  'fiscal-spending-up': 1, 'fiscal-spending-down': -1, 'tax-cut': 1, 'tax-rise': -1, 'transfers-up': 1, 'transfers-down': -1,
  'cash-cut': 1, 'cash-rise': -1, 'cash-cut-open': 1, 'housing-channel': 1,
  'supply-infrastructure': 1, 'supply-training': 1, 'supply-research': 1,
  'energy-shock': -1, 'export-collapse': -1, 'productivity-boom': 1, 'export-boom': 1,
  'household-confidence-down': -1, 'household-confidence-up': 1, 'business-confidence-down': -1, 'business-confidence-up': 1,
};
/** Stance of a chain not listed above, read from its trigger. */
export function chainStance(chain) {
  if (!chain) return 1;
  if (chain.id in STANCE) return STANCE[chain.id];
  const k = chain.trigger?.key || '', d = chain.trigger?.direction === 'down' ? -1 : 1;
  if (/cashRate|incomeTax|lab\.costs|serviceability/.test(k)) return -d;
  return d;
}

// Flow kinds: money (gold coins), loan (teal coins from the bank), goods (ochre crates),
// workers (small figures), rate (a teal pulse: an interest-rate signal), tax (coins to government).
// `sense` is how the measure moves for an expansionary (+1) chain; expected dir = stance × sense.
// `literal` flows draw the measure itself (more tax or dearer energy: more coins), not the activity.
const F = (from, to, kind, measure, sense = 1, literal = false) => ({ from, to, kind, measure, sense, ...(literal ? { literal } : {}) });
const T = (actor, measure, sense = 1) => ({ actor, measure, sense });

const SPEND_ALL = [F('homes', 'shop', 'money', 'C'), F('govt', 'factory', 'money', 'G'), F('bank', 'factory', 'loan', 'I')];

/** Beats by step id (shared across chains), each { focus, flows, tags, props, measure, sense }. */
const BEATS = {
  // fiscal
  g: { focus: ['govt', 'factory'], flows: [F('govt', 'factory', 'money', 'G')], tags: [T('govt', 'G')], props: [{ id: 'contract', measure: 'G' }], measure: 'G' },
  ad: { focus: ['homes', 'shop', 'factory', 'govt'], flows: SPEND_ALL, tags: [T('shop', 'AD')], props: [{ id: 'crowd', measure: 'C' }], measure: 'AD' },
  prod: { focus: ['factory', 'shop'], flows: [F('factory', 'shop', 'goods', 'Y')], tags: [T('factory', 'Y')], props: [{ id: 'smoke', measure: 'Y' }], measure: 'Y' },
  y: { focus: ['factory', 'shop', 'homes'], flows: [F('factory', 'shop', 'goods', 'Y'), F('homes', 'factory', 'workers', 'u', -1)], tags: [T('factory', 'Y'), T('homes', 'u', -1)], props: [{ id: 'smoke', measure: 'Y' }], measure: 'Y' },
  u: { focus: ['homes', 'factory'], flows: [F('homes', 'factory', 'workers', 'u', -1)], tags: [T('homes', 'u', -1)], props: [{ id: 'lights', measure: 'u', sense: -1 }], measure: 'u', sense: -1 },
  p: { focus: ['shop'], flows: [F('homes', 'shop', 'money', 'C')], tags: [T('shop', 'P')], props: [{ id: 'pricetag', measure: 'P' }], measure: 'P' },
  // taxes and transfers
  t: { focus: ['govt', 'homes'], flows: [F('homes', 'govt', 'tax', 'tax', -1)], tags: [T('govt', 'tax', -1)], measure: 'tax', sense: -1 },
  tr: { focus: ['govt', 'homes'], flows: [F('govt', 'homes', 'money', 'TR')], tags: [T('homes', 'TR')], measure: 'TR' },
  yd: { focus: ['homes'], flows: [], tags: [T('homes', 'Yd')], props: [{ id: 'wallet', measure: 'Yd' }], measure: 'Yd' },
  c: { focus: ['homes', 'shop'], flows: [F('homes', 'shop', 'money', 'C')], tags: [T('shop', 'C')], props: [{ id: 'crowd', measure: 'C' }], measure: 'C' },
  // monetary
  cash: { focus: ['rba', 'bank'], flows: [F('rba', 'bank', 'rate', 'cash', -1)], tags: [T('rba', 'cash', -1)], measure: 'cash', sense: -1 },
  rates: { focus: ['bank', 'homes', 'factory'], flows: [F('bank', 'homes', 'rate', 'mortgage', -1), F('bank', 'factory', 'rate', 'business', -1)], tags: [T('bank', 'mortgage', -1)], measure: 'mortgage', sense: -1 },
  mort: { focus: ['bank', 'homes'], flows: [F('bank', 'homes', 'rate', 'mortgage', -1)], tags: [T('bank', 'mortgage', -1)], measure: 'mortgage', sense: -1 },
  ci: { focus: ['homes', 'shop', 'bank', 'factory'], flows: [F('homes', 'shop', 'money', 'C'), F('bank', 'factory', 'loan', 'I')], tags: [T('shop', 'C'), T('factory', 'I')], props: [{ id: 'crowd', measure: 'C' }], measure: 'C' },
  inv: { focus: ['bank', 'factory', 'build'], flows: [F('bank', 'factory', 'loan', 'I'), F('factory', 'build', 'money', 'I')], tags: [T('build', 'I')], props: [{ id: 'crane', measure: 'I' }], measure: 'I' },
  // open economy
  aud: { focus: ['port', 'world'], flows: [F('rba', 'port', 'rate', 'e', -1)], tags: [T('port', 'e', -1)], props: [{ id: 'coin', measure: 'e', sense: -1 }], measure: 'e', sense: -1 },
  x: { focus: ['port', 'world', 'factory'], flows: [F('factory', 'port', 'goods', 'X'), F('port', 'world', 'goods', 'X')], tags: [T('port', 'X')], props: [{ id: 'ship', measure: 'X' }], measure: 'X' },
  world: { focus: ['world', 'port'], flows: [F('port', 'world', 'goods', 'X')], tags: [T('world', 'X')], props: [{ id: 'ship', measure: 'X' }], measure: 'X' },
  // housing
  hp: { focus: ['homes'], flows: [F('bank', 'homes', 'loan', 'I')], tags: [T('homes', 'H')], props: [{ id: 'houseprice', measure: 'H' }], measure: 'H' },
  wealth: { focus: ['homes', 'shop'], flows: [F('homes', 'shop', 'money', 'C')], tags: [T('shop', 'C')], props: [{ id: 'crowd', measure: 'C' }], measure: 'C' },
  build: { focus: ['build', 'bank'], flows: [F('bank', 'build', 'loan', 'I')], tags: [T('build', 'I')], props: [{ id: 'crane', measure: 'I' }], measure: 'I' },
  // supply side
  kg: { focus: ['build', 'govt'], flows: [F('govt', 'build', 'money', 'G')], tags: [T('build', 'Ystar')], props: [{ id: 'crane', measure: 'G' }, { id: 'road', measure: 'Ystar' }], measure: 'Ystar' },
  lras: { focus: ['factory'], flows: [F('factory', 'shop', 'goods', 'Ystar')], tags: [T('factory', 'Ystar')], props: [{ id: 'capacity', measure: 'Ystar' }], measure: 'Ystar' },
  hc: { focus: ['govt', 'homes'], flows: [F('govt', 'homes', 'money', 'G'), F('homes', 'factory', 'workers', 'uStar', -1)], tags: [T('homes', 'uStar', -1)], props: [{ id: 'school', measure: 'G' }], measure: 'uStar', sense: -1 },
  nr: { focus: ['homes', 'factory'], flows: [F('homes', 'factory', 'workers', 'uStar', -1)], tags: [T('homes', 'uStar', -1)], measure: 'uStar', sense: -1 },
  tech: { focus: ['factory'], flows: [], tags: [T('factory', 'Ystar')], props: [{ id: 'gear', measure: 'Ystar' }], measure: 'Ystar' },
  // supply shocks
  cost: { focus: ['port', 'factory'], flows: [F('port', 'factory', 'goods', 'sras', -1, true), F('factory', 'port', 'money', 'sras', -1, true)], tags: [T('factory', 'sras', -1)], measure: 'sras', sense: -1 },
  sras: { focus: ['factory', 'shop'], flows: [F('factory', 'shop', 'goods', 'Y')], tags: [T('factory', 'sras', -1)], measure: 'sras', sense: -1 },
};

/** Chain-specific beats where a shared step id means something different. */
const OVERRIDES = {
  'supply-infrastructure:g': { focus: ['govt', 'build'], flows: [F('govt', 'build', 'money', 'G')], tags: [T('govt', 'G')], props: [{ id: 'crane', measure: 'G' }], measure: 'G' },
  'supply-training:g': { focus: ['govt', 'homes'], flows: [F('govt', 'homes', 'money', 'G')], tags: [T('govt', 'G')], props: [{ id: 'school', measure: 'G' }], measure: 'G' },
  'supply-research:g': { focus: ['govt', 'factory'], flows: [F('govt', 'factory', 'money', 'G')], tags: [T('govt', 'G')], props: [{ id: 'gear', measure: 'G' }], measure: 'G' },
  'supply-infrastructure:p': { focus: ['shop', 'factory'], flows: [F('factory', 'shop', 'goods', 'Ystar')], tags: [T('shop', 'P')], props: [{ id: 'pricetag', measure: 'P' }], measure: 'P' },
  'cash-cut-open:x': { focus: ['port', 'world', 'factory'], flows: [F('factory', 'port', 'goods', 'X'), F('port', 'world', 'goods', 'X')], tags: [T('port', 'NX')], props: [{ id: 'ship', measure: 'X' }], measure: 'X' },
  'cash-cut-open:ad': { focus: ['homes', 'shop', 'factory', 'port'], flows: [...SPEND_ALL, F('port', 'world', 'goods', 'X')], tags: [T('port', 'NX'), T('shop', 'AD')], props: [{ id: 'ship', measure: 'X' }], measure: 'AD' },
  'housing-channel:ad': { focus: ['homes', 'shop', 'build'], flows: [F('homes', 'shop', 'money', 'C'), F('bank', 'build', 'loan', 'I')], tags: [T('shop', 'AD')], props: [{ id: 'crane', measure: 'I' }], measure: 'AD' },
  'export-collapse:x': { focus: ['port', 'factory'], flows: [F('factory', 'port', 'goods', 'X')], tags: [T('port', 'X')], props: [{ id: 'ship', measure: 'X' }], measure: 'X' },
  'export-collapse:ad': { focus: ['port', 'factory', 'shop', 'homes'], flows: [F('factory', 'port', 'goods', 'X'), F('homes', 'shop', 'money', 'C')], tags: [T('shop', 'AD')], measure: 'AD' },
  'export-boom:x': { focus: ['port', 'factory'], flows: [F('factory', 'port', 'goods', 'X')], tags: [T('port', 'X')], props: [{ id: 'ship', measure: 'X' }], measure: 'X' },
  'export-boom:ad': { focus: ['port', 'factory', 'shop', 'homes'], flows: [F('factory', 'port', 'goods', 'X'), F('homes', 'shop', 'money', 'C')], tags: [T('shop', 'AD')], measure: 'AD' },
  // confidence: the mood beat shows the spending decision itself (households at the shop, firms at the building site)
  'household-confidence-down:mood': { focus: ['homes'], flows: [F('homes', 'shop', 'money', 'C')], tags: [T('homes', 'C')], props: [{ id: 'wallet', measure: 'C' }], measure: 'C' },
  'household-confidence-up:mood': { focus: ['homes'], flows: [F('homes', 'shop', 'money', 'C')], tags: [T('homes', 'C')], props: [{ id: 'wallet', measure: 'C' }], measure: 'C' },
  'household-confidence-down:ad': { focus: ['homes', 'shop', 'factory'], flows: [F('homes', 'shop', 'money', 'C'), F('factory', 'shop', 'goods', 'Y')], tags: [T('shop', 'AD')], props: [{ id: 'crowd', measure: 'C' }], measure: 'AD' },
  'household-confidence-up:ad': { focus: ['homes', 'shop', 'factory'], flows: [F('homes', 'shop', 'money', 'C'), F('factory', 'shop', 'goods', 'Y')], tags: [T('shop', 'AD')], props: [{ id: 'crowd', measure: 'C' }], measure: 'AD' },
  'business-confidence-down:mood': { focus: ['factory', 'build'], flows: [F('factory', 'build', 'money', 'I')], tags: [T('factory', 'I')], props: [{ id: 'crane', measure: 'I' }], measure: 'I' },
  'business-confidence-up:mood': { focus: ['factory', 'build'], flows: [F('factory', 'build', 'money', 'I')], tags: [T('factory', 'I')], props: [{ id: 'crane', measure: 'I' }], measure: 'I' },
  'business-confidence-down:inv': { focus: ['factory', 'build'], flows: [F('factory', 'build', 'money', 'I')], tags: [T('build', 'I')], props: [{ id: 'crane', measure: 'I' }], measure: 'I' },
  'business-confidence-up:inv': { focus: ['factory', 'build'], flows: [F('factory', 'build', 'money', 'I')], tags: [T('build', 'I')], props: [{ id: 'crane', measure: 'I' }], measure: 'I' },
  'business-confidence-down:ad': { focus: ['factory', 'build', 'shop', 'homes'], flows: [F('factory', 'build', 'money', 'I'), F('homes', 'shop', 'money', 'C')], tags: [T('shop', 'AD')], props: [{ id: 'crane', measure: 'I' }], measure: 'AD' },
  'business-confidence-up:ad': { focus: ['factory', 'build', 'shop', 'homes'], flows: [F('factory', 'build', 'money', 'I'), F('homes', 'shop', 'money', 'C')], tags: [T('shop', 'AD')], props: [{ id: 'crane', measure: 'I' }], measure: 'AD' },
  'energy-shock:p': { focus: ['shop'], flows: [F('factory', 'shop', 'goods', 'Y')], tags: [T('shop', 'P', -1)], props: [{ id: 'pricetag', measure: 'P', sense: -1 }], measure: 'P', sense: -1 },
  'energy-shock:u': { focus: ['homes', 'factory'], flows: [F('homes', 'factory', 'workers', 'u', -1)], tags: [T('homes', 'u', -1)], props: [{ id: 'lights', measure: 'u', sense: -1 }], measure: 'u', sense: -1 },
  'productivity-boom:cost': { focus: ['factory', 'shop'], flows: [F('factory', 'shop', 'goods', 'Y')], tags: [T('factory', 'sras', -1)], props: [{ id: 'gear', measure: 'Ystar' }], measure: 'sras', sense: -1 },
  'productivity-boom:p': { focus: ['shop'], flows: [F('factory', 'shop', 'goods', 'Y')], tags: [T('shop', 'P', -1)], props: [{ id: 'pricetag', measure: 'P', sense: -1 }], measure: 'P', sense: -1 },
  'cash-rise:p': { focus: ['shop'], flows: [F('homes', 'shop', 'money', 'C')], tags: [T('shop', 'P')], props: [{ id: 'pricetag', measure: 'P' }], measure: 'P' },
  'cash-rise:y': { focus: ['homes', 'factory'], flows: [F('homes', 'factory', 'workers', 'u', -1)], tags: [T('factory', 'Y'), T('homes', 'u', -1)], props: [{ id: 'lights', measure: 'u', sense: -1 }], measure: 'Y' },
  'tax-rise:y': { focus: ['factory', 'shop', 'homes'], flows: [F('factory', 'shop', 'goods', 'Y'), F('homes', 'factory', 'workers', 'u', -1)], tags: [T('factory', 'Y'), T('shop', 'P')], props: [{ id: 'smoke', measure: 'Y' }], measure: 'Y' },
  'transfers-down:y': { focus: ['factory', 'shop', 'homes'], flows: [F('factory', 'shop', 'goods', 'Y'), F('homes', 'factory', 'workers', 'u', -1)], tags: [T('factory', 'Y'), T('homes', 'u', -1)], props: [{ id: 'smoke', measure: 'Y' }], measure: 'Y' },
};

/** Generic participant flow for a step we cannot map by id, read from its `indicator`. */
const BY_INDICATOR = {
  government: 'g', consumption: 'c', investment: 'inv', realGDP: 'y', cyclical: 'u', unemployment: 'u', priceLevel: 'p',
  cash: 'cash', mortgageRate: 'mort', aud: 'aud', exports: 'x', netExports: 'x', potentialGDP: 'lras',
  realDisposableIncome: 'yd', dwellingPrices: 'hp', naturalRate: 'nr',
};
const GENERIC = { focus: ['homes', 'shop', 'factory', 'govt', 'bank'], flows: [], tags: [], props: [], measure: null };

/** The beat (actors, flows, tags, props) for one step of a chain. Never returns null. */
export function beatFor(chain, step) {
  const id = step?.id;
  const o = chain && OVERRIDES[`${chain.id}:${id}`];
  if (o) return { ...o, source: 'override' };
  if (id && BEATS[id]) return { ...BEATS[id], source: 'step' };
  if (step?.indicator && BY_INDICATOR[step.indicator]) return { ...BEATS[BY_INDICATOR[step.indicator]], source: 'indicator' };
  if (step?.curve && /^ad-/.test(step.curve)) return { ...BEATS.ad, source: 'curve' };
  if (step?.curve && /ras/.test(step.curve)) return { ...BEATS.lras, source: 'curve' };
  return { ...GENERIC, source: 'generic' };
}

// ------------------------------------------------------------------ captions

const BN = (x) => {
  const a = Math.abs(x);
  return a < 0.05 ? 'less than $0.1 billion' : a < 10 ? `$${a.toFixed(1)} billion` : `$${Math.round(a)} billion`;
};
const num = (x, d) => Math.abs(x).toFixed(d);

/** Short label value for a tag, e.g. "▼ 0.25 pts" or "▲ $1.2bn a year". */
export function amountText(m) {
  if (!m) return '';
  if (m.dir === 0) return 'about the same';
  const arrow = m.dir > 0 ? '▲' : '▼';
  if (m.kind === 'money') return `${arrow} ${Math.abs(m.annual) < 0.05 ? '<$0.1bn' : '$' + num(m.annual, 1) + 'bn'} a year`;
  if (m.kind === 'rate' || m.kind === 'pts') return `${arrow} ${num(m.delta, 2)} pts`;
  return `${arrow} ${num(m.delta, 2)}%`;
}

function verb(m) {
  const up = m.dir > 0;
  if (m.key === 'e') return up ? 'rises (appreciates)' : 'falls (depreciates)';
  if (MEASURES[m.key]?.plural) return up ? 'rise' : 'fall';
  return up ? 'rises' : 'falls';
}

/** One sentence: what the model shows for a measure. */
export function modelSentence(m, mode = 'preview') {
  if (!m) return '';
  const when = mode === 'outcome' ? 'this quarter' : 'next quarter';
  const label = m.label.charAt(0).toUpperCase() + m.label.slice(1);
  if (m.dir === 0) return `${label} ${MEASURES[m.key]?.plural ? 'barely change' : 'barely changes'} ${when}.`;
  let amt;
  if (m.kind === 'money') amt = `by about ${BN(m.annual)} a year`;
  else if (m.kind === 'rate' || m.kind === 'pts') amt = `by ${num(m.delta, 2)} percentage points`;
  else amt = `by about ${num(m.delta, 2)}%`;
  return `${label} ${verb(m)} ${amt} ${when} (${sizeWord(m.size)} change).`;
}

const LEVEL_KEYS = ['plain', 'university', 'advanced'];

/**
 * Build the whole story for a chain.
 * @param {object} chain a CHAINS entry
 * @param {object|null} evidence see the header; null gives a theory-only story
 * @param {{level?:string, mode?:'preview'|'outcome'}} [opts]
 * @returns {{ id, title, stance, mode, hasModel, frames: Array }}
 */
export function storyScript(chain, evidence, opts = {}) {
  const level = LEVEL_KEYS.includes(opts.level) ? opts.level : 'plain';
  const mode = opts.mode === 'outcome' ? 'outcome' : 'preview';
  const M = measuresFrom(evidence);
  const stance = chainStance(chain);
  const steps = chain?.steps || [];
  const seen = [];
  const frames = steps.map((step, i) => {
    const beat = beatFor(chain, step);
    const resolve = (item) => {
      const m = M && item.measure ? M[item.measure] : null;
      const expectDir = stance * (item.sense ?? 1);
      // Flow strength around a "usual" level of 0.5: more activity above, less below. With no model
      // evidence the flow is drawn at the usual level as a hollow "expected" arrow.
      const dir = m ? m.dir : 0;
      const size = m ? m.size : 0;
      // the activity direction: for a measure whose sense is −1 (rates, unemployment) the picture
      // shows the activity it drives, so a lower rate or lower unemployment reads as "more".
      // Tax flows show the tax itself (less tax, fewer coins); rate signals show the strength of the
      // change (its direction is on the label).
      const act = !m ? 0 : item.literal || item.kind === 'tax' ? dir : item.kind === 'rate' ? (size > 0 ? 1 : 0) : dir * (item.sense ?? 1);
      return { ...item, dir, size, expectDir, activity: act, intensity: m ? Math.max(0.08, Math.min(1, 0.5 + 0.5 * act * size)) : 0.5, theory: !m, model: m || null };
    };
    const flows = beat.flows.map(resolve);
    const tags = (beat.tags || []).map((t) => {
      const r = resolve(t);
      const m = r.model;
      const label = MEASURES[t.measure]?.label || t.measure;
      return { ...r, label, value: m ? amountText(m) : (r.expectDir > 0 ? '▲ expected' : '▼ expected') };
    });
    const props = (beat.props || []).map(resolve);
    const pm = M && beat.measure ? M[beat.measure] : null;
    const expectDir = stance * (beat.sense ?? 1);
    let note = '';
    if (pm && pm.dir === 0) note = 'The model shows little of this effect next quarter. Effects like this can take several quarters to build up.';
    else if (pm && pm.dir !== expectDir) note = 'In the model, other forces outweigh this effect next quarter.';
    if (pm && note && mode === 'outcome') note = note.replace('next quarter', 'this quarter');
    const ghosts = seen.slice();
    for (const f of flows) if (!seen.some((g) => g.from === f.from && g.to === f.to && g.kind === f.kind)) seen.push(f);
    const text = step[level] || step.plain || step.university || '';
    const modelText = pm ? modelSentence(pm, mode) : '';
    return {
      index: i, id: step.id, variable: step.variable, curve: step.curve || null, indicator: step.indicator || null,
      source: beat.source, focus: beat.focus.slice(), flows, ghosts, tags, props,
      caption: { expect: text, model: modelText, note },
      describe: describeFrame(beat.focus, flows, modelText),
    };
  });
  return { id: chain?.id, title: chain?.title || 'How the policy works', stance, mode, hasModel: !!M, frames };
}

const KIND_WORDS = { money: 'Money', loan: 'Loans', goods: 'Goods', workers: 'Workers', rate: 'An interest-rate signal', tax: 'Tax payments' };
/** Plain-text description of a frame, for screen readers and the no-canvas fallback. */
export function describeFrame(focus, flows, modelText) {
  const who = focus.map((a) => ACTORS[a]?.label || a).join(', ');
  const parts = flows.map((f) => {
    const what = KIND_WORDS[f.kind] || 'A flow';
    const how = f.theory ? '' : f.kind === 'rate' ? (f.size > 0 ? `, ${sizeWord(f.size).replace(/^an? /, '')} change` : ', no noticeable change') : f.activity > 0 ? `, ${sizeWord(f.size).replace(/^an? /, '')} increase` : f.activity < 0 ? `, ${sizeWord(f.size).replace(/^an? /, '')} decrease` : ', about the same as usual';
    return `${what} ${f.kind === 'workers' ? 'move' : 'flow'} from ${ACTORS[f.from]?.label || f.from} to ${ACTORS[f.to]?.label || f.to}${how}.`;
  });
  return [`In the picture: ${who}.`, ...parts, modelText].filter(Boolean).join(' ');
}

/** Build the evidence shape from a Simulation preview (pure: only calls sim.previewComponents). */
export function evidenceFromPreview(sim, pv) {
  if (!sim || !pv || !pv.cBase || !pv.cNew) return null;
  return { b: { c: pv.cBase, sol: pv.sBase }, a: { c: pv.cNew, sol: pv.sNew }, comps: sim.previewComponents(pv) };
}
