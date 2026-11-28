// World development state (v0.3): the persistent, physical transformation of the living world.
//
// The world is a PURE FOLD over the simulation's history records (sim.history, one record of
// indicators per quarter). Nothing is stored separately, so the developed world
//   * survives saving and loading (history is part of every save),
//   * is reproducible from equivalent simulation histories (same history -> same world),
//   * can be reconstructed for any past quarter (historical playback), and
//   * never reflects a staged but unimplemented policy (staged policy is not in history).
//
// Each FAMILY of structures follows one development index. Wherever the model has a stock, the
// index IS that stock (relative to the start of the game):
//
//   family        index (1 = start)                                     source
//   ------------  ----------------------------------------------------  ---------------------------------
//   residential   dwelling stock                                         modelled stock (housing model);
//                                                                        else perpetual inventory of
//                                                                        dwelling investment
//   public        public capital stock (Kg)                              modelled stock; else perpetual
//                                                                        inventory of public investment
//   industrial    private capital (K) x manufacturing's share of output  modelled stock x industry data
//   mining        private capital (K) x mining's share of output         (Commonwealth level) or national
//   commercial    private capital (K) x retail/finance/professional      proxies (Policymaker level)
//   logistics     private capital (K) x transport's share of output
//   renewables    1 + fall in the economy's emissions intensity          modelled intensity
//   agriculture   labour productivity (modernisation)                     national proxy
//
// Buildings appear when the index rises by one STEP; the step is an illustrative scale, so building
// counts are NOT statistics. Built structures never disappear because output falls: weak demand
// shows as IDLE (utilisation from current output against capacity) or AGEING (stock below its peak).
// A site under construction advances only while its index rises, so construction slows or STALLS
// in downturns, and announced policy does nothing until investment actually happens.
// Housing has a real pipeline (approvals versus completions); other families use investment and
// credit conditions for the number of PLANNED sites.

import { SITES, REGION_GROUPS, REGION_WEIGHTS } from './sites.js';

export const DEV_VERSION = 1;
const clamp = (x, a, b) => (Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : a);
const fin = (x) => Number.isFinite(x);
const ratio = (a, b) => (fin(a) && fin(b) && b > 0 ? a / b : NaN);

export const FAMILIES = {
  residential: { label: 'Housing', funding: 'private', step: 0.016, unit: 'dwelling stock' },
  public: { label: 'Public infrastructure', funding: 'public', step: 0.065, unit: 'public capital stock' },
  industrial: { label: 'Manufacturing capacity', funding: 'private', step: 0.14, unit: 'manufacturing capacity' },
  mining: { label: 'Mining capacity', funding: 'private', step: 0.15, unit: 'mining capacity' },
  commercial: { label: 'Commercial development', funding: 'private', step: 0.085, unit: 'commercial capacity' },
  logistics: { label: 'Ports and logistics', funding: 'private', step: 0.12, unit: 'logistics capacity' },
  renewables: { label: 'Renewable energy', funding: 'mixed', step: 0.03, unit: 'fall in emissions intensity' },
  agriculture: { label: 'Agricultural modernisation', funding: 'private', step: 0.05, unit: 'labour productivity (national proxy)' },
};
export const FAMILY_ORDER = Object.keys(FAMILIES);

const SECTOR_IND = { industrial: ['MAN'], mining: ['MIN'], commercial: ['RET', 'FIN', 'PRO'], logistics: ['TRN'] };

/** Real (non-synthetic) quarterly records of a history array. */
export const realRecords = (history) => (Array.isArray(history) ? history.filter((e) => e && !e.synthetic) : []);

// ------------------------------------------------------------------ the fold
function initMemory(r0) {
  const g = 0.006; // trend growth a quarter, for perpetual-inventory starting stocks
  const pi = (flowAnn, delta) => (fin(flowAnn) && flowAnn > 0 ? (flowAnn / 4) / (delta + g) : NaN);
  return {
    r0,
    pi: {
      dw: { s: pi(r0.dwellingInvestment, 0.006), d: 0.006, s0: pi(r0.dwellingInvestment, 0.006) },
      pub: { s: pi(r0.publicInvestment, 0.011), d: 0.011, s0: pi(r0.publicInvestment, 0.011) },
      bus: { s: pi(r0.businessInvestment, 0.02), d: 0.02, s0: pi(r0.businessInvestment, 0.02) },
    },
    share: {},     // EMA of sector output shares relative to the start
    fam: Object.fromEntries(FAMILY_ORDER.map((f) => [f, { peak: 1, level: 1, lastAdv: r0.t ?? 0, util: 1, pipeline: 0, activity: 0 }])),
    regions: Object.fromEntries(Object.keys(REGION_GROUPS).map((g) => [g, 0])),
    prevPop: null,
    prevI: null,
  };
}

function stepPI(m, key, flowAnn) {
  const p = m.pi[key];
  if (!fin(p.s) || !fin(flowAnn)) return NaN;
  p.s = (1 - p.d) * p.s + flowAnn / 4;
  return p.s / p.s0;
}

/** Development indices for one record (pure apart from the memory's running stocks). */
function indices(r, m) {
  const r0 = m.r0;
  const regions = fin(r.vaMIN) && fin(r0.vaMIN);
  const out = { src: {} };
  // housing: the modelled dwelling stock
  const dwPI = stepPI(m, 'dw', r.dwellingInvestment);
  if (fin(r.dwellingStock) && fin(r0.dwellingStock) && r0.dwellingStock > 0) { out.residential = r.dwellingStock / r0.dwellingStock; out.src.residential = 'stock'; }
  else { out.residential = fin(dwPI) ? dwPI : ratio(r.pop, r0.pop); out.src.residential = fin(dwPI) ? 'investment' : 'population'; }
  // public capital
  const pubPI = stepPI(m, 'pub', r.publicInvestment);
  if (fin(r.publicCapital) && fin(r0.publicCapital)) { out.public = r.publicCapital / r0.publicCapital; out.src.public = 'stock'; }
  else { out.public = pubPI; out.src.public = 'investment'; }
  // private capital
  const busPI = stepPI(m, 'bus', r.businessInvestment);
  const K = fin(r.privateCapital) && fin(r0.privateCapital) ? r.privateCapital / r0.privateCapital : busPI;
  const kSrc = fin(r.privateCapital) ? 'stock' : 'investment';
  // sector shares of output relative to the start, smoothed (capacity follows output slowly)
  const Y = r.realGDP, Y0 = r0.realGDP;
  for (const fam of Object.keys(SECTOR_IND)) {
    let rel;
    if (regions) {
      const va = SECTOR_IND[fam].reduce((a, id) => a + (r['va' + id] || 0), 0);
      const va0 = SECTOR_IND[fam].reduce((a, id) => a + (r0['va' + id] || 0), 0);
      rel = ratio(va / Y, va0 / Y0);
    } else {
      // national proxies (Policymaker level has no industry data)
      rel = fam === 'mining' ? ratio(r.exports / Y, r0.exports / Y0)
        : fam === 'commercial' ? ratio(r.consumption / Y, r0.consumption / Y0)
        : fam === 'logistics' ? ratio((r.exports + r.imports) / Y, (r0.exports + r0.imports) / Y0)
        : 1;
    }
    rel = fin(rel) ? rel : 1;
    const prev = m.share[fam] ?? rel;
    m.share[fam] = prev + 0.25 * (rel - prev);
    out[fam] = K * m.share[fam];
    out.src[fam] = regions ? `${kSrc} x industry` : `${kSrc} x national proxy`;
    // utilisation: current output against capacity
    const outNow = regions
      ? ratio(SECTOR_IND[fam].reduce((a, id) => a + (r['va' + id] || 0), 0), SECTOR_IND[fam].reduce((a, id) => a + (r0['va' + id] || 0), 0))
      : ratio(Y, Y0) * rel;
    out['out_' + fam] = fin(outNow) ? outNow : NaN;
  }
  // renewables: the modelled emissions intensity
  const I = fin(r.emissionsIntensity) ? r.emissionsIntensity / 100 : ratio(r.emissions / Y, r0.emissions / Y0);
  out.renewables = 1 + Math.max(0, 1 - (fin(I) ? I : 1));
  out.intensity = fin(I) ? I : 1;
  out.src.renewables = fin(r.emissionsIntensity) ? 'intensity' : 'emissions per unit of output';
  // agriculture: labour productivity, a national proxy for modernisation
  out.agriculture = fin(ratio(r.productivity, r0.productivity)) ? r.productivity / r0.productivity : 1;
  out.src.agriculture = 'national proxy';
  // farm output relative to the economy's (a drought or export ban shows as fallow, idle capacity)
  out.out_agriculture = fin(r.vaAGR) && fin(r0.vaAGR) ? (r.vaAGR / r0.vaAGR) / Math.max(0.5, ratio(r.Ystar, r0.Ystar)) : NaN;
  out.K = K;
  return out;
}

function pipelineFor(fam, r, m, x, util) {
  const r0 = m.r0;
  const biRatio = ratio(r.businessInvestment / r.Ystar, r0.businessInvestment / r0.Ystar);
  const cc = fin(r.creditConditions) ? (r.creditConditions - 100) / 30 : 0;
  switch (fam) {
    case 'residential': {
      const a = r.approvals, c = r.completions;
      if (fin(a) && fin(c) && c > 0) return Math.round(clamp(1 + 4 * (a / c - 1) + cc, 0, 3));
      return Math.round(clamp(1 + 6 * (ratio(r.dwellingInvestment / r.Ystar, r0.dwellingInvestment / r0.Ystar) - 1), 0, 3));
    }
    case 'public': return Math.round(clamp(1 + 5 * (ratio(r.publicInvestment / r.Ystar, r0.publicInvestment / r0.Ystar) - 1), 0, 3));
    case 'renewables': {
      const fall = m.prevI !== null ? (m.prevI - x.intensity) * 100 : 0;
      return Math.round(clamp(fall * 2.5, 0, 3));
    }
    case 'agriculture': return Math.round(clamp(1 + 3 * (biRatio - 1) + cc, 0, 2));
    default: return Math.round(clamp(1 + 4 * ((fin(biRatio) ? biRatio : 1) - 1) + 4 * (util - 1) + cc, 0, 3));
  }
}

/** Advance the memory by one record and return the frame for that quarter. */
function foldRecord(r, m) {
  const x = indices(r, m);
  const frame = { t: r.t, fam: {}, regions: null, src: x.src };
  for (const fam of FAMILY_ORDER) {
    const F = m.fam[fam];
    const level = fin(x[fam]) ? x[fam] : F.level;
    const prevPeak = F.peak;
    F.level = level;
    F.peak = Math.max(F.peak, level);
    const step = FAMILIES[fam].step;
    const adv = (F.peak - prevPeak) / step;      // sites' worth built this quarter
    if (adv > 0.02) F.lastAdv = r.t;
    F.activity = clamp(adv * 4, 0, 1);
    F.util = fam === 'residential'
      ? clamp(1 - Math.max(0, (fin(r.vacancyRate) ? r.vacancyRate : 2.5) - 2.5) / 10, 0.4, 1.1)
      : fam === 'public' || fam === 'renewables' ? 1
      // utilisation of the capacity that physically exists (its peak), so falling output idles it
      : fam === 'agriculture' ? clamp(fin(x.out_agriculture) ? x.out_agriculture : 1, 0.4, 1.3)
      : clamp(fin(x['out_' + fam]) ? x['out_' + fam] / F.peak : 1, 0.4, 1.3);
    F.pipeline = pipelineFor(fam, r, m, x, F.util);
    frame.fam[fam] = { level, peak: F.peak, built: Math.max(0, (F.peak - 1) / step), activity: F.activity, util: F.util, pipeline: F.pipeline, stalledFor: Math.max(0, r.t - F.lastAdv) };
  }
  m.prevI = x.intensity;
  frame.intensity = x.intensity;
  // share new housing between the painted cities by where the population grew (state data)
  const dN = frame.fam.residential.built - (m.lastResBuilt ?? 0);
  m.lastResBuilt = frame.fam.residential.built;
  const pops = Object.fromEntries(Object.entries(REGION_GROUPS).map(([g, def]) => [g, def.states.reduce((a, id) => a + (fin(r['pop' + id]) ? r['pop' + id] : NaN), 0)]));
  const havePop = Object.values(pops).every(fin);
  let w = { ...REGION_WEIGHTS };
  if (havePop && m.prevPop) {
    const inc = Object.fromEntries(Object.keys(pops).map((g) => [g, Math.max(0, pops[g] - m.prevPop[g])]));
    const tot = Object.values(inc).reduce((a, b) => a + b, 0);
    if (tot > 1e-9) w = Object.fromEntries(Object.keys(inc).map((g) => [g, inc[g] / tot]));
  }
  if (havePop) m.prevPop = pops;
  if (dN > 0) for (const g of Object.keys(m.regions)) m.regions[g] += dN * (w[g] ?? 0);
  frame.regions = { ...m.regions };
  frame.regionSource = havePop ? 'state population growth' : 'fixed weights';
  return frame;
}

// ------------------------------------------------------------------ timelines and caching
/** Build the whole development timeline from a history array. */
export function buildTimeline(history) {
  const recs = realRecords(history);
  if (!recs.length) return { version: DEV_VERSION, frames: [], mem: null, n: 0 };
  const mem = initMemory(recs[0]);
  const frames = recs.map((r) => foldRecord(r, mem));
  return { version: DEV_VERSION, frames, mem, n: recs.length, t0: recs[0].t };
}

const CACHE = new WeakMap();
/** The development timeline for a simulation, extended incrementally as its history grows. */
export function timelineFor(sim) {
  const recs = realRecords(sim?.history);
  let tl = CACHE.get(sim);
  const ok = tl && tl.mem && recs.length >= tl.n && recs[0]?.t === tl.t0 && tl.frames[tl.n - 1]?.t === recs[tl.n - 1]?.t && tl.base === recs[0];
  if (!ok) { tl = buildTimeline(sim?.history); tl.base = recs[0]; CACHE.set(sim, tl); return tl; }
  for (let i = tl.n; i < recs.length; i++) tl.frames.push(foldRecord(recs[i], tl.mem));
  tl.n = recs.length;
  return tl;
}

/** The frame for quarter t (default: the latest). */
export function frameAt(tl, t) {
  if (!tl?.frames?.length) return null;
  if (t === undefined) return tl.frames[tl.frames.length - 1];
  const i = Math.max(0, Math.min(tl.frames.length - 1, t - tl.t0));
  return tl.frames[i];
}

// ------------------------------------------------------------------ site stages
export const STAGES = ['undeveloped', 'planned', 'foundations', 'construction', 'complete', 'expanding', 'expanded'];

function resolveList(list, built, pipeline, F, opts = {}) {
  const n = list.length;
  const b = Math.max(0, built);
  const nDone = Math.min(n, Math.floor(b));
  const out = [];
  const stalled = F.stalledFor >= 2 && F.pipeline > 0;
  for (let i = 0; i < n; i++) {
    const s = list[i];
    let stage = 'undeveloped', progress = 0;
    if (i < nDone) {
      stage = 'complete';
      const e = b - n; // expansion tier
      if (e > 0) {
        if (i < Math.floor(e)) stage = 'expanded';
        else if (i === Math.floor(e)) { stage = 'expanding'; progress = e - Math.floor(e); }
      }
    } else if (i === nDone && b < n) {
      progress = b - nDone;
      stage = progress < 0.03 ? (pipeline > 0 ? 'planned' : 'undeveloped') : progress < 0.15 ? 'foundations' : 'construction';
    } else if (i <= nDone + pipeline) stage = 'planned';
    out.push({ ...s, stage, progress, stalled: (stage === 'foundations' || stage === 'construction' || stage === 'expanding') && stalled, idle: false, ageing: false });
  }
  // idle facilities: the oldest completed sites when utilisation is low (never demolished)
  const done = out.filter((s) => s.stage === 'complete' || s.stage === 'expanded');
  if (opts.idle !== false && done.length) {
    const share = clamp((0.92 - F.util) / 0.25, 0, 0.6);
    const k = Math.round(done.length * share);
    for (let i = 0; i < k; i++) done[i].idle = true;
  }
  // ageing public assets: the stock has fallen well below its peak (maintenance not keeping up)
  if (opts.ageing && F.level < F.peak - 0.5 * (opts.step || 0.03)) {
    const k = Math.min(done.length, Math.ceil((F.peak - F.level) / (opts.step || 0.03)));
    for (let i = done.length - k; i < done.length; i++) if (done[i]) done[i].ageing = true;
  }
  return out;
}

/** Every site with its stage for one frame. */
export function siteStates(frame) {
  if (!frame) return [];
  const out = [];
  for (const fam of FAMILY_ORDER) {
    const F = frame.fam[fam];
    if (!F) continue;
    const def = FAMILIES[fam];
    if (fam === 'residential') {
      for (const g of Object.keys(REGION_GROUPS)) {
        const list = SITES.residential.filter((s) => s.region === g);
        const share = (frame.regions?.[g] ?? 0);
        const pipe = F.pipeline > 0 && share > 0.05 ? Math.min(F.pipeline, g === 'se' ? 3 : 1) : 0;
        for (const s of resolveList(list, share, pipe, F)) out.push({ ...s, family: fam, funding: def.funding });
      }
      continue;
    }
    for (const s of resolveList(SITES[fam], F.built, F.pipeline, F, { idle: fam !== 'public' && fam !== 'renewables', ageing: fam === 'public', step: def.step })) out.push({ ...s, family: fam, funding: def.funding });
  }
  return out;
}

/** Counts by family and stage (for legends, reports and tests). */
export function summarise(frame) {
  const sites = siteStates(frame);
  const by = {};
  for (const fam of FAMILY_ORDER) by[fam] = { built: 0, expanded: 0, underway: 0, planned: 0, stalled: 0, idle: 0, ageing: 0 };
  for (const s of sites) {
    const b = by[s.family];
    if (s.stage === 'complete' || s.stage === 'expanded' || s.stage === 'expanding') b.built++;
    if (s.stage === 'expanded') b.expanded++;
    if (s.stage === 'foundations' || s.stage === 'construction' || s.stage === 'expanding') b.underway++;
    if (s.stage === 'planned') b.planned++;
    if (s.stalled) b.stalled++;
    if (s.idle) b.idle++;
    if (s.ageing) b.ageing++;
  }
  return by;
}

/** A compact signature of a frame (tests: equivalent histories give identical worlds). */
export function signature(frame) {
  return siteStates(frame).map((s) => `${s.id}:${s.stage}:${s.progress.toFixed(3)}:${s.idle ? 1 : 0}${s.stalled ? 1 : 0}${s.ageing ? 1 : 0}`).join('|');
}

/** Legacy comparison between two frames: modelled changes and the illustrative building counts. */
export function compareFrames(a, b) {
  if (!a || !b) return null;
  const sa = summarise(a), sb = summarise(b);
  return FAMILY_ORDER.map((fam) => ({
    family: fam, label: FAMILIES[fam].label, unit: FAMILIES[fam].unit, funding: FAMILIES[fam].funding,
    indexFrom: a.fam[fam].level, indexTo: b.fam[fam].level, change: (b.fam[fam].level / a.fam[fam].level - 1) * 100,
    builtFrom: sa[fam].built, builtTo: sb[fam].built, idleTo: sb[fam].idle, source: b.src?.[fam] || '',
  }));
}
