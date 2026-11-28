// Districts (v0.3): the PURE mapping from the simulation to the parameters of each district scene.
//
// A district is a closer, painted view of one kind of place in the economy (a suburb, the financial
// district, an industrial precinct, a mine, a port, a farming region). It is NOT a city builder: no
// building in it is a simulated entity. Every visible quantity below is read from the model's own
// history records (sim.history), the persistent development frame (src/world/development.js) and the
// shock system (sim.exo / sim.ctx.env), so the same history always paints the same district, and a
// past quarter can be reconstructed exactly (historical playback).
//
//   sceneParams(sim, districtId, t?)  -> { id, variant, t, level, proxy, scene: {...}, figures, ... }
//   sceneFromData({ history, t, profileId, shocks, frame, dateLabel }, districtId)  (the pure core)
//
// Counts of buildings, vehicles and boards are an ILLUSTRATIVE SCALE (clamped so extreme scenarios
// saturate), never statistics. At Policymaker level the model has no industry data, so industry
// quantities fall back to national proxies and the parameters say so (proxy: true, sources).
//
// No DOM and no unseeded randomness: tests run this under node.

import { IND_BY_ID } from '../../../engine/indicators.js';
import { timelineFor, frameAt, siteStates, realRecords } from '../../../world/development.js';

export const DISTRICTS = {
  suburb: { name: 'Residential suburb', cat: 'Housing', hotspots: ['suburbs'] },
  cbd: { name: 'Financial district', cat: 'Finance and commerce', hotspots: ['cbd'] },
  industrial: { name: 'Industrial precinct', cat: 'Manufacturing', hotspots: ['manufacturing'] },
  mine: { name: 'Mining operation', cat: 'Mining', hotspots: ['mine'] },
  port: { name: 'Shipping port', cat: 'Trade', hotspots: ['containerport', 'oreport'] },
  farm: { name: 'Agricultural region', cat: 'Agriculture', hotspots: ['wheatbelt', 'pastoral'] },
};
export const DISTRICT_IDS = Object.keys(DISTRICTS);
/** Variant of a district for the hotspot it was entered from (bulk port, pastoral country). */
export const VARIANT_FOR_HOTSPOT = { oreport: 'bulk', containerport: 'container', wheatbelt: 'crop', pastoral: 'pastoral' };

export const SOURCE = {
  national: 'National indicator',
  industry: 'Industry (synthetic calibration)',
  proxy: 'National proxy',
  illustrative: 'Illustrative',
  shock: 'Scenario shock',
};

const LEVEL_RANK = { foundations: 0, policymaker: 1, commonwealth: 2 };
const fin = (x) => typeof x === 'number' && Number.isFinite(x);
const clamp = (x, a, b) => (fin(x) ? Math.max(a, Math.min(b, x)) : a);
const clamp01 = (x) => clamp(x, 0, 1);
const th = Math.tanh;
const r3 = (x) => Math.round(x * 1000) / 1000;

// ---------------------------------------------------------------- formatting (no DOM)
const nf = (x, d) => x.toLocaleString('en-AU', { minimumFractionDigits: d, maximumFractionDigits: d });
export const f = {
  pct: (x, d = 1) => (fin(x) ? `${x < 0 ? '−' : ''}${nf(Math.abs(x), d)}%` : '—'),
  signedPct: (x, d = 1) => (fin(x) ? `${x >= 0 ? '+' : '−'}${nf(Math.abs(x), d)}%` : '—'),
  bn: (x) => (fin(x) ? `${x < 0 ? '−' : ''}$${Math.round(Math.abs(x)).toLocaleString('en-AU')}bn a year` : '—'),
  idx: (x) => (fin(x) ? nf(x, 1) : '—'),
  usd: (x) => (fin(x) ? `US$${x.toFixed(2)}` : '—'),
  k: (x) => (fin(x) ? `${Math.round(x).toLocaleString('en-AU')}k a year` : '—'),
  of100: (x) => (fin(x) ? `${Math.round(x)} / 100` : '—'),
};

// ---------------------------------------------------------------- reading the history
/** The real history record for quarter t (default: the latest), or null. */
export function recordAt(history, t) {
  const recs = realRecords(history);
  if (!recs.length) return null;
  if (t === undefined || t === null) return recs[recs.length - 1];
  for (let i = recs.length - 1; i >= 0; i--) if (recs[i].t === t) return recs[i];
  return t < recs[0].t ? recs[0] : recs[recs.length - 1];
}

/** Active shocks at quarter t as [{ id, title, mag }]: the exogenous schedule, else the live context. */
export function shocksAt(sim, t) {
  let a = null;
  try { if (sim?.exo && typeof sim.exo.get === 'function' && fin(t)) a = sim.exo.get(t)?.active; } catch { a = null; }
  if (!Array.isArray(a)) a = sim?.ctx?.env?.active;
  if (!Array.isArray(a)) return [];
  return a.filter((x) => x && typeof x.id === 'string')
    .map((x) => ({ id: x.id, title: String(x.title || x.id), mag: clamp01(fin(x.mag) ? x.mag : 1) }))
    .sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
}

/** A small reader over the history up to (and including) quarter t. */
function reader(history, t) {
  const recs = realRecords(history);
  const r = recordAt(history, t) || {};
  const idx = recs.indexOf(r);
  const upto = idx >= 0 ? recs.slice(0, idx + 1) : recs;
  const base = upto[0] || {};
  const v = (k) => (fin(r[k]) ? r[k] : NaN);
  /** annualised % change over up to four quarters (NaN without real history) */
  const growth = (k, n = 4) => {
    for (let j = Math.min(n, upto.length - 1); j >= 1; j--) {
      const e = upto[upto.length - 1 - j];
      if (e && fin(e[k]) && e[k] > 0 && fin(r[k])) return (Math.pow(r[k] / e[k], 4 / j) - 1) * 100;
    }
    return NaN;
  };
  /** level relative to the start, against potential output (trend growth reads as normal) */
  const vsTrend = (k, scale = 'Ystar') => {
    const a = r[k], b = base[k], sa = r[scale], sb = base[scale];
    if (![a, b, sa, sb].every(fin) || b <= 0 || sa <= 0 || sb <= 0) return 0;
    return (a / sa) / (b / sb) - 1;
  };
  const trendG = fin(r.potentialGrowth) ? r.potentialGrowth : 2.5;
  const excess = (k) => { const g = growth(k); return (fin(g) ? g : trendG) - trendG; };
  return { r, base, v, growth, vsTrend, excess, n: upto.length };
}

// ---------------------------------------------------------------- figures
const shown = (id, profileId) => {
  const m = IND_BY_ID[id];
  return !m || (LEVEL_RANK[m.level] ?? 0) <= (LEVEL_RANK[profileId] ?? 2);
};
function natFig(R, profileId, id, opts = {}) {
  if (!shown(id, profileId)) return null;
  const m = IND_BY_ID[id];
  const x = R.v(id);
  if (!fin(x)) return null;
  const unit = m?.unit;
  const value = opts.fmt ? opts.fmt(x)
    : unit === '%' || unit === '% GDP' ? f.pct(x) : unit === '$bn/yr' ? f.bn(x) : unit === 'index' ? f.idx(x) : unit === 'US$' ? f.usd(x)
      : unit === 'k/yr' ? f.k(x) : unit === '0–100' ? f.of100(x) : f.idx(x);
  return { id, label: opts.label || m?.label || id, value, raw: x, source: SOURCE.national, chart: opts.chart === false ? null : id };
}
function growthFig(R, profileId, id, label) {
  if (!shown(id, profileId)) return null;
  const g = R.growth(id);
  if (!fin(g)) return null;
  return { id: id + ':growth', label, value: f.signedPct(g) + ' a year', raw: g, source: SOURCE.national, chart: id };
}
function industryFig(R, ind, label) {
  const g = R.growth('va' + ind);
  if (!fin(g)) return null;
  return { id: 'va' + ind, label, value: f.signedPct(g) + ' a year', raw: g, source: SOURCE.industry, chart: null };
}
const compact = (list, max = 6) => list.filter(Boolean).slice(0, max);

// ---------------------------------------------------------------- shocks helpers
const magOf = (shocks, id) => shocks.reduce((m, s) => (s.id === id ? Math.max(m, s.mag) : m), 0);
function disruptionOf(shocks) {
  const m = (id) => magOf(shocks, id);
  return clamp01(Math.max(m('shipping_disruption'), 0.8 * m('trade_war'), 0.7 * m('export_bans'),
    0.4 * m('supply_chain_fragmentation'), 0.6 * m('pandemic'), 0.4 * m('global_recession')));
}
const RELEVANT_SHOCKS = {
  suburb: ['construction_insolvency', 'housing_sentiment_turn', 'housing_frenzy', 'migration_surge', 'floods', 'insurance_retreat'],
  cbd: ['global_financial_crisis', 'share_crash', 'eurozone_crisis', 'emerging_crisis', 'cyber_attack', 'confidence_collapse', 'world_rates_up'],
  industrial: ['strikes', 'energy_crisis', 'oil_shock', 'manufacturing_renaissance', 'automation_breakthrough', 'supply_chain_fragmentation', 'heatwave_grid'],
  mine: ['commodity_collapse', 'commodity_supercycle', 'china_property_slump', 'china_stimulus', 'iron_ore_supply', 'lithium_boom', 'gold_rally', 'cyclone', 'strikes'],
  port: ['shipping_disruption', 'trade_war', 'export_bans', 'supply_chain_fragmentation', 'pandemic', 'global_recession', 'cyclone'],
  farm: ['drought', 'bushfires', 'floods', 'export_bans', 'heatwave_grid'],
};

// ---------------------------------------------------------------- the pure core
/**
 * Scene parameters from plain data. data = { history, t, profileId, shocks, frame, dateLabel, variant }.
 * Deterministic: the same inputs always give the same (deep-equal) result.
 */
export function sceneFromData(data, districtId) {
  const id = DISTRICTS[districtId] ? districtId : 'suburb';
  const R = reader(data.history, data.t);
  const r = R.r;
  const profileId = data.profileId || 'policymaker';
  const industry = fin(r.vaMIN) && fin(R.base.vaMIN);
  const shocks = Array.isArray(data.shocks) ? data.shocks : [];
  const frame = data.frame || null;
  const F = (fam) => frame?.fam?.[fam] || { level: 1, peak: 1, built: 0, activity: 0, util: 1, pipeline: 0, stalledFor: 0 };
  const gap = fin(r.outputGap) ? r.outputGap : 0;
  const u = fin(r.unemployment) ? r.unemployment : 5;
  const cond = String(r.condition || '').toUpperCase();
  const gloom = cond.includes('RECESSION') || cond.includes('STAGFLATION') ? 1 : cond.includes('SLOWDOWN') ? 0.4 : 0;
  const relevant = shocks.filter((s) => (RELEVANT_SHOCKS[id] || []).includes(s.id));
  const out = {
    id, name: DISTRICTS[id].name, cat: DISTRICTS[id].cat, variant: null,
    t: fin(r.t) ? r.t : null, dateLabel: data.dateLabel || '', level: profileId, industry, proxy: !industry,
    condition: cond || 'STEADY GROWTH', gloom, shocks: relevant, scene: {}, figures: [], sources: [], explain: '', description: '', dept: null, deptLabel: '', charts: [],
  };
  const S = out.scene;
  const fig = (idd, o) => natFig(R, profileId, idd, o);

  if (id === 'suburb') {
    const res = F('residential');
    const sites = siteStates(frame).filter((s) => s.family === 'residential');
    const lots = sites.filter((s) => s.stage === 'planned' || s.stage === 'foundations' || s.stage === 'construction')
      .map((s) => ({ stage: s.stage, progress: r3(s.progress), stalled: !!s.stalled }))
      .sort((a, b) => ['construction', 'foundations', 'planned'].indexOf(a.stage) - ['construction', 'foundations', 'planned'].indexOf(b.stage))
      .slice(0, 8);
    const appr = R.v('approvals'), comp = R.v('completions');
    const pipe = fin(appr) && fin(comp) && comp > 0 ? appr / comp : 1;
    const underway = lots.filter((l) => l.stage !== 'planned').length;
    const stalled = lots.some((l) => l.stalled);
    const vac = R.v('vacancyRate');
    S.houses = Math.round(clamp(26 + res.built * 2.5, 26, 54));
    S.density = r3(clamp01(res.built / 12));
    S.lots = lots;
    S.cranes = Math.round(clamp((underway > 0 ? 1 : 0) + 2 * clamp01((pipe - 0.95) / 0.2), 0, 3));
    S.cranesWorking = !stalled && res.activity > 0.15;
    S.stalled = stalled;
    S.pipelineRatio = r3(pipe);
    S.leaseBoards = Math.round(clamp(((fin(vac) ? vac : 2.5) - 1.5) * 2.8, 0, 12));
    S.cars = Math.round(clamp(10 + 30 * R.vsTrend('consumption') + 1.2 * R.excess('consumption'), 3, 18));
    S.stress = r3(clamp01((R.v('mortgageStress') || 0) / 40));
    out.figures = compact([
      fig('mortgageRate'),
      fig('mortgageStress'),
      fig('rentInflation', { label: 'Rents (rent inflation)', chart: 'rents' }),
      growthFig(R, profileId, 'realDisposableIncome', 'Real household disposable income'),
      fig('vacancyRate'),
      fin(appr) && fin(comp) ? { id: 'pipeline', label: 'Approvals versus completions', value: `${Math.round(appr)}k / ${Math.round(comp)}k a year`, raw: pipe, source: SOURCE.national, chart: 'completions' } : null,
    ]);
    out.figureTitle = 'Household budget';
    const lotsTxt = underway ? `${underway} new ${underway === 1 ? 'lot is' : 'lots are'} under way${stalled ? ' but work has stalled' : ''}` : 'no new lots are under way';
    out.explain = `Rental vacancy of ${f.pct(vac)} puts ${S.leaseBoards} "for lease" ${S.leaseBoards === 1 ? 'board' : 'boards'} on the street; ${lotsTxt}, and traffic follows household spending.`;
    out.dept = 'housing'; out.deptLabel = 'Housing';
    out.charts = ['dwellingPrices', 'mortgageStress', 'rents', 'vacancyRate'];
    out.description = `A painted residential suburb with ${S.houses} homes along curving streets${S.density > 0.3 ? ', including newer townhouses' : ''}. `
      + `On the new estate at the edge, ${lots.length ? lots.map((l) => (l.stalled ? 'a stalled ' : 'a ') + l.stage.replace('planned', 'planned lot').replace('foundations', 'slab being poured').replace('construction', 'house under construction')).join(', ') : 'nothing is being built'}. `
      + `${S.cranes} ${S.cranes === 1 ? 'crane stands' : 'cranes stand'} over the estate${S.cranes && !S.cranesWorking ? ', idle' : ''}. ${S.leaseBoards} homes show "for lease" boards and ${S.cars} cars are on the roads.`;
  }

  if (id === 'cbd') {
    const com = F('commercial');
    const fsi = R.v('fsi');
    const stress = clamp01(((fin(fsi) ? fsi : 12) - 12) / 40);
    const cg = R.v('creditGrowth');
    S.towers = Math.round(clamp(6 + com.built * 1.5, 6, 10));
    S.rising = com.pipeline > 0 && com.activity > 0.1 && com.stalledFor < 2;
    S.lit = r3(clamp(0.62 + 0.08 * gap - 0.06 * (u - 5) - 0.3 * stress, 0.12, 0.92));
    S.stress = r3(stress);
    S.people = Math.round(clamp(14 * (1 + 0.12 * gap - 0.08 * (u - 5)) * (1 - 0.5 * stress), 3, 22));
    S.queue = Math.round(clamp(1 + (fin(cg) ? cg : 4) / 1.5, 0, 6));
    S.creditWarmth = r3(clamp01(0.5 + (fin(cg) ? cg - 5 : 0) / 10));
    out.figures = compact([
      fig('cash'), fig('mortgageRate'), fig('creditGrowth'), fig('fsi'), fig('unemployment'),
      industry ? industryFig(R, 'FIN', 'Finance output') : null,
    ]);
    out.explain = `${S.lit > 0.6 ? 'Most office windows are lit' : S.lit > 0.38 ? 'About half the office windows are lit' : 'Many floors are dark'}, following the output gap (${f.signedPct(gap)}) and unemployment (${f.pct(u)}); financial stress of ${f.of100(fsi)} ${stress > 0.3 ? 'dims the lights and thins the crowds' : stress > 0.12 ? 'is rising' : 'is low'}.`;
    out.dept = 'rba'; out.deptLabel = 'Reserve Bank';
    out.charts = ['cash', 'creditGrowth', 'fsi', 'mortgageRate'];
    out.description = `Evening in the financial district: ${S.towers} Art Deco office towers, about ${Math.round(S.lit * 100)} per cent of their windows lit${S.rising ? ', and a new tower rising under a crane' : ''}. `
      + `${S.people} people are on the plaza and ${S.queue} at the bank branch, where credit is ${fin(cg) ? `growing ${f.pct(cg)} a year` : 'shown at national level'}.${stress > 0.25 ? ' Financial stress is elevated, so the lights are dimmer and the streets quieter.' : ''}`;
  }

  if (id === 'industrial') {
    const ind = F('industrial');
    const strikes = magOf(shocks, 'strikes');
    const g = industry ? R.growth('vaMAN') : NaN;
    const proxyG = industry ? (fin(g) ? g : 0) : R.excess('businessInvestment');
    const busy = clamp01(0.5 + 0.35 * th(proxyG / 4) + 0.15 * th(gap / 2) + 1.5 * (ind.util - 1) - 0.35 * strikes);
    const sheds = Math.round(clamp(5 + ind.built * 1.5, 5, 8));
    const energy = shown('energyPrice', profileId) ? R.v('energyPrice') : NaN;
    S.sheds = sheds;
    S.busy = r3(busy);
    S.busySheds = Math.round(sheds * busy);
    S.trucks = Math.round(clamp(8 * busy, 0, 8));
    S.util = r3(ind.util);
    S.strike = strikes > 0;
    S.costPressure = fin(energy) ? r3(clamp01(0.5 + (energy - 100) / 40)) : null;
    S.building = ind.pipeline > 0 && ind.activity > 0.1 && ind.stalledFor < 2;
    out.figures = compact([
      industry ? industryFig(R, 'MAN', 'Manufacturing output') : growthFig(R, profileId, 'businessInvestment', 'Business investment (national proxy)'),
      { id: 'util', label: industry ? 'Utilisation of manufacturing capacity' : 'Capacity use (national proxy)', value: f.pct(ind.util * 100, 0), raw: ind.util, source: industry ? SOURCE.industry : SOURCE.proxy, chart: null },
      fig('outputGap', { fmt: (x) => f.signedPct(x) }),
      fig('energyPrice', { label: 'Energy price index (cost pressure)' }),
      fig('aud'),
    ]);
    if (!industry) for (const x of out.figures) if (x.id === 'businessInvestment:growth') x.source = SOURCE.proxy;
    out.explain = `${S.busySheds} of ${sheds} sheds are working, set by ${industry ? 'manufacturing output and capacity use' : 'business investment and the output gap (national proxies)'}${S.strike ? ', with industrial action idling some lines' : ''}${fin(energy) ? `; energy costs sit at ${f.idx(energy)} on the index` : ''}.`;
    out.dept = industry ? 'industries' : 'structural'; out.deptLabel = industry ? 'Industries' : 'Structural reform';
    out.charts = ['investment', 'outputGap', 'energyPrice', 'aud'];
    out.description = `An industrial precinct of ${sheds} saw-tooth factory sheds; ${S.busySheds} are busy with smoking chimneys and lit doors, the rest idle. ${S.trucks} trucks move between the loading docks.${S.strike ? ' A picket stands at the gate.' : ''}${S.costPressure !== null ? ` The substation glow shows energy cost pressure (${S.costPressure > 0.6 ? 'high' : S.costPressure < 0.4 ? 'low' : 'moderate'}).` : ''}`;
  }

  if (id === 'mine') {
    const mi = F('mining');
    const cp = R.v('commodityPrices');
    const cpS = th(((fin(cp) ? cp : 100) - 100) / 25);
    const strength = industry ? clamp(0.5 * th((R.growth('vaMIN') || 0) / 5) + 0.5 * cpS, -1, 1) : clamp(th(((fin(cp) ? cp : 100) - 100) / 25 + R.excess('exports') / 10), -1, 1);
    const idle = clamp01((0.98 - mi.util) / 0.15);
    const level = 0.5 + 0.5 * strength;
    S.benches = Math.round(clamp(4 + mi.built * 1.5, 4, 7));
    S.strength = r3(strength);
    S.util = r3(mi.util);
    S.idleShare = r3(idle);
    S.trucksTotal = 7;
    S.trucksActive = Math.round(clamp(7 * (0.35 + 0.55 * level) * (1 - idle), 0, 7));
    S.wagons = Math.round(clamp(8 + 10 * level * (1 - 0.6 * idle), 6, 18));
    S.trainRunning = mi.util > 0.86 && magOf(shocks, 'strikes') < 0.5;
    S.stockpile = r3(clamp(0.45 + 0.5 * level, 0.3, 1));
    out.figures = compact([
      industry ? industryFig(R, 'MIN', 'Mining output') : growthFig(R, profileId, 'exports', 'Export volumes (national proxy)'),
      fig('commodityPrices'),
      fig('termsOfTrade'),
      fig('exports'),
      { id: 'util', label: industry ? 'Utilisation of mining capacity' : 'Capacity use (national proxy)', value: f.pct(mi.util * 100, 0), raw: mi.util, source: industry ? SOURCE.industry : SOURCE.proxy, chart: null },
    ]);
    if (!industry) for (const x of out.figures) if (x.id === 'exports:growth') x.source = SOURCE.proxy;
    out.explain = `${S.trucksActive} of ${S.trucksTotal} haul trucks are working and the ore train has ${S.wagons} wagons, scaled by ${industry ? 'mining output' : 'export volumes (national proxy)'} and commodity prices${idle > 0.2 ? '; spare capacity shows as parked equipment' : ''}.`;
    out.dept = industry ? 'industries' : 'trade'; out.deptLabel = industry ? 'Industries' : 'Trade';
    out.charts = ['commodityPrices', 'termsOfTrade', 'exports'];
    out.description = `An open-cut mine in red earth, its pit cut in ${S.benches} benches. ${S.trucksActive} haul trucks climb the ramps${S.trucksTotal - S.trucksActive ? ` and ${S.trucksTotal - S.trucksActive} stand parked` : ''}. `
      + `An ore train of ${S.wagons} wagons ${S.trainRunning ? 'runs' : 'waits'} beside the stockpile.`;
  }

  if (id === 'port') {
    const variant = data.variant === 'bulk' ? 'bulk' : 'container';
    out.variant = variant;
    out.name = variant === 'bulk' ? 'Bulk export port' : 'Container port';
    const lo = F('logistics');
    const disr = disruptionOf(shocks);
    const xS = clamp(th(5 * R.vsTrend('exports') + R.excess('exports') / 6), -1, 1);
    const mS = clamp(th(5 * R.vsTrend('imports') + R.excess('imports') / 6), -1, 1);
    const flow = variant === 'bulk' ? xS : 0.6 * mS + 0.4 * xS;
    const traffic = clamp01((0.55 + 0.4 * flow) * (1 - 0.6 * disr));
    S.cranes = Math.round(clamp(3 + lo.built * 1.2, 3, 5));
    S.disruption = r3(disr);
    S.traffic = r3(traffic);
    S.exportStrength = r3(xS); S.importStrength = r3(mS);
    S.shipsBerthed = Math.round(clamp(1 + 2 * traffic, 1, 3));
    S.shipsWaiting = Math.round(clamp(disr * 4, 0, 3));
    S.cranesWorking = Math.round(clamp(S.cranes * (0.25 + 0.75 * traffic), 0, S.cranes));
    S.importStacks = r3(clamp(0.5 + 0.45 * mS, 0.1, 1));
    S.exportStacks = r3(clamp(0.5 + 0.45 * xS, 0.1, 1));
    S.trucks = Math.round(clamp(9 * traffic, 1, 9));
    out.figures = compact([
      fig('imports'), fig('exports'), fig('netExports'), fig('aud'),
      industry ? industryFig(R, 'TRN', 'Transport output') : null,
      disr > 0 ? { id: 'disruption', label: 'Trade disruption', value: shocks.filter((s) => RELEVANT_SHOCKS.port.includes(s.id)).map((s) => s.title).join(', ') || 'Active', raw: disr, source: SOURCE.shock, chart: null } : null,
    ]);
    out.explain = variant === 'bulk'
      ? `Bulk carriers and stockpiles scale with export volumes against potential output${disr > 0 ? '; the active disruption leaves ships waiting offshore' : ''}.`
      : `Ships, stacks and gantry cranes follow import and export volumes${disr > 0 ? '; the active disruption thins traffic and leaves ships waiting offshore' : ''}.`;
    out.dept = 'trade'; out.deptLabel = 'Trade';
    out.charts = variant === 'bulk' ? ['exports', 'aud', 'netExports'] : ['imports', 'exports', 'netExports', 'aud'];
    out.description = variant === 'bulk'
      ? `A bulk export port: ${S.shipsBerthed} ${S.shipsBerthed === 1 ? 'carrier is' : 'carriers are'} berthed beneath ${S.cranes} ship loaders, ${S.cranesWorking} working, beside ore and grain stockpiles. ${S.shipsWaiting ? `${S.shipsWaiting} more wait at anchor because of disruption. ` : ''}${S.trucks} trucks and a conveyor feed the wharf.`
      : `A container port: ${S.shipsBerthed} ${S.shipsBerthed === 1 ? 'ship is' : 'ships are'} berthed beneath ${S.cranes} gantry cranes, ${S.cranesWorking} working. Import stacks are ${S.importStacks > 0.6 ? 'high' : S.importStacks < 0.4 ? 'low' : 'moderate'} and export stacks ${S.exportStacks > 0.6 ? 'high' : S.exportStacks < 0.4 ? 'low' : 'moderate'}. ${S.shipsWaiting ? `${S.shipsWaiting} more wait at anchor because of disruption. ` : ''}${S.trucks} trucks queue at the gate.`;
  }

  if (id === 'farm') {
    const variant = data.variant === 'pastoral' ? 'pastoral' : 'crop';
    out.variant = variant;
    out.name = variant === 'pastoral' ? 'Pastoral country' : 'Wheatbelt';
    const ag = F('agriculture');
    // crop and pasture colour respond ONLY to the shock system (never to policy or general gloom)
    const drought = magOf(shocks, 'drought'), fire = magOf(shocks, 'bushfires'), heat = magOf(shocks, 'heatwave_grid');
    const dry = clamp01(Math.max(drought, 0.85 * fire, 0.35 * heat));
    const farmOut = industry && fin(r.vaAGR) && fin(R.base.vaAGR) ? ag.util : NaN;
    const xS = clamp(th(5 * R.vsTrend('exports') + R.excess('exports') / 6), -1, 1);
    const output = fin(farmOut) ? farmOut : 1 + 0.12 * xS;
    S.dry = r3(dry);
    S.burnt = r3(clamp01(fire));
    S.flood = r3(clamp01(magOf(shocks, 'floods')));
    S.output = r3(clamp(output, 0.4, 1.3));
    S.silos = Math.round(clamp(2 + ag.built * 1.5, 2, 6));
    S.harvesters = Math.round(clamp(1 + 3 * (S.output - 0.8) / 0.35, 0, 3));
    S.modern = r3(clamp01((ag.level - 1) / 0.12));
    S.pivots = Math.round(clamp(S.modern * 3.2, 0, 3));
    S.herd = Math.round(clamp(14 * S.output * (1 - 0.45 * dry), 3, 18));
    out.figures = compact([
      industry ? industryFig(R, 'AGR', 'Farm output') : growthFig(R, profileId, 'exports', 'Export volumes (national proxy)'),
      fig('exports'),
      fig('commodityPrices'),
      fig('cpi', { label: 'Inflation (CPI), includes food' }),
      fig('aud'),
      dry > 0 ? { id: 'dry', label: 'Seasonal conditions', value: shocks.filter((s) => ['drought', 'bushfires', 'heatwave_grid'].includes(s.id)).map((s) => s.title).join(', '), raw: dry, source: SOURCE.shock, chart: null } : null,
    ]);
    if (!industry) for (const x of out.figures) if (x.id === 'exports:growth') x.source = SOURCE.proxy;
    if (dry > 0) { const d = out.figures.pop(); out.figures = compact([d, ...out.figures]); }
    const what = variant === 'pastoral' ? 'Pasture' : 'Crop';
    out.explain = `${what} colour responds only to drought and bushfire shocks (${dry > 0 ? 'one is active' : 'none is active'}); ${variant === 'pastoral' ? 'herd size follows' : 'harvesters follow'} ${industry ? 'modelled farm output' : 'export volumes (national proxy)'}, and new machinery follows productivity.`;
    out.dept = industry ? 'industries' : 'trade'; out.deptLabel = industry ? 'Industries' : 'Trade';
    out.charts = ['exports', 'commodityPrices', 'cpi', 'aud'];
    out.description = variant === 'pastoral'
      ? `Open pastoral country with ${S.herd} cattle grazing ${dry > 0.5 ? 'dry, browned' : dry > 0 ? 'drying' : 'green'} pasture${S.burnt > 0 ? ', with fire scars' : ''}, a homestead, yards and ${S.silos} feed silos.${S.pivots ? ` ${S.pivots} centre-pivot irrigators show modernisation.` : ''}`
      : `Wheat country of broad paddocks, ${dry > 0.5 ? 'parched and brown' : dry > 0 ? 'drying' : 'golden and green'}${S.burnt > 0 ? ', with fire scars' : ''}. ${S.silos} grain silos stand by the railway and ${S.harvesters} ${S.harvesters === 1 ? 'harvester works' : 'harvesters work'} the crop.${S.pivots ? ` ${S.pivots} centre-pivot irrigators show modernisation.` : ''}`;
  }

  out.sources = [...new Set(out.figures.map((x) => x.source))];
  if (out.proxy && (id === 'industrial' || id === 'mine' || id === 'farm')) out.proxyNote = 'No industry data at Policymaker level: industry activity is shown with national proxies.';
  return out;
}

/** Scene parameters for a district of a live simulation, for quarter t (default: the latest). */
export function sceneParams(sim, districtId, t, variant) {
  const rec = recordAt(sim?.history, t);
  const tt = rec ? rec.t : t;
  let frame = null;
  try { frame = frameAt(timelineFor(sim), tt); } catch { frame = null; }
  let dateLabel = '';
  try { dateLabel = fin(tt) && typeof sim?.dateLabel === 'function' ? sim.dateLabel(tt) : ''; } catch { dateLabel = ''; }
  return sceneFromData({ history: sim?.history, t: tt, profileId: sim?.profile?.id, shocks: shocksAt(sim, tt), frame, dateLabel, variant }, districtId);
}

/** The latest real quarter in a simulation's history (null without history). */
export const latestT = (sim) => { const r = recordAt(sim?.history); return r ? r.t : null; };
