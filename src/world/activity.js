// Quarterly economic activity and the economic climate (v0.3).
//
// activityAt(records, i, shocks) reads one quarter of history (records[i], with the quarters before
// it) and the external shocks active in that quarter, and returns how busy each part of the living
// world should look. It is PURE and works for any past quarter, so historical playback shows exactly
// what the live map showed. Different industries respond to their own drivers (a commodity boom
// lifts mining and ports, not suburbs; a housing downturn idles cranes, not ships), so the world
// never simply brightens or dims with GDP.
//
//   level         0..1, 0.5 = normal        drivers (industry data at Commonwealth level, else national proxies)
//   ------------  ------------------------  --------------------------------------------------------------------
//   mining        haul trucks, ore trains,  mining value added growth, commodity prices; export bans and shipping
//                 bulk ships                disruption
//   agriculture   harvest, grain trains     farm value added growth; drought, bushfire, export bans (shock system)
//   manufacturing smoke, factory trucks     manufacturing value added growth, the output gap; strikes
//   housing       residential cranes        dwelling investment growth, approvals; construction insolvency
//   publicWorks   road and rail works       public investment growth
//   retail        city traffic, shop lights consumption growth, unemployment; pandemic
//   ports         container ships, trucks   import and export volumes; disruption
//   tourism       aircraft                  accommodation value added, migration; pandemic, student exodus
//   energy        power-station steam       electricity output; heatwave
//   credit        lending conditions        credit conditions index (lower = tighter)
//   stress        financial stress          financial stress index
//   costs         cost pressure             inflation above target, energy prices, cost-push
//   demand        demand conditions         the output gap
//
// The CLIMATE is a classification of these dimensions (expansion, demand-led downturn, stagflation,
// commodity boom or bust, financial crisis, housing downturn), shown in words and by localised effects.
// Weather is never tied to economic management: environmental effects come only from the shock system
// (drought, bushfires, cyclones, floods, heatwaves) or from the season.

const clamp01 = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0.5);
const fin = (x) => Number.isFinite(x);
const th = Math.tanh;

export const SEASONS = ['summer', 'autumn', 'winter', 'spring'];

/** Shocks for quarter t from a simulation (exogenous draws are deterministic and cached). */
export function shocksAt(sim, t) {
  try {
    const env = t === undefined || t === sim?.state?.t ? sim?.ctx?.env || sim?.exo?.get?.(sim.state.t) : sim?.exo?.get?.(t);
    const a = env?.active;
    return Array.isArray(a) ? a.filter((x) => x && typeof x.id === 'string').map((x) => ({ id: x.id, mag: Math.max(0, Math.min(1.5, fin(x.mag) ? x.mag : 1)) })) : [];
  } catch { return []; }
}

export function activityAt(records, i, shocks = [], opts = {}) {
  const r = records?.[i];
  if (!r) return null;
  const back = (k) => { for (let j = Math.min(k, i); j >= 1; j--) { const e = records[i - j]; if (e) return { e, k: j }; } return null; };
  const growth = (key, k = 4) => {
    const b = back(k);
    if (!b || !fin(r[key]) || !fin(b.e[key]) || b.e[key] <= 0) return null;
    return (Math.pow(r[key] / b.e[key], 4 / b.k) - 1) * 100;
  };
  const trend = fin(r.potentialGrowth) ? r.potentialGrowth : 2.5;
  const excess = (key) => { const g = growth(key); return g === null ? 0 : g - trend; };
  const mag = (id) => shocks.reduce((m, s) => (s.id === id ? Math.max(m, s.mag) : m), 0);
  const regions = fin(r.vaMIN);
  const gap = fin(r.outputGap) ? r.outputGap : 0;
  const u = fin(r.unemployment) ? r.unemployment : 5;
  const cp = fin(r.commodityPrices) ? r.commodityPrices : 100;

  const disruption = clamp01(Math.max(mag('shipping_disruption'), 0.8 * mag('trade_war'), 0.7 * mag('export_bans'), 0.4 * mag('supply_chain_fragmentation'), 0.6 * mag('pandemic'), 0.4 * mag('global_recession')));
  const drought = clamp01(mag('drought')), bushfire = clamp01(mag('bushfires')), cyclone = clamp01(mag('cyclone')), flood = clamp01(Math.max(mag('floods'), 0.5 * mag('insurance_retreat'))), heatwave = clamp01(mag('heatwave_grid'));

  const A = {};
  A.mining = clamp01(0.5 + (regions ? 0.32 * th(excess('vaMIN') / 5) : 0.25 * th(excess('exports') / 5)) + 0.18 * th((cp - 100) / 25) - 0.3 * Math.max(mag('export_bans'), mag('shipping_disruption')) - 0.2 * mag('strikes'));
  A.agriculture = clamp01(0.5 + (regions ? 0.3 * th(excess('vaAGR') / 6) : 0.15 * th(excess('exports') / 6)) - 0.35 * drought - 0.2 * bushfire - 0.25 * mag('export_bans'));
  A.manufacturing = clamp01(0.5 + (regions ? 0.32 * th(excess('vaMAN') / 4) : 0.25 * th(excess('businessInvestment') / 8)) + 0.15 * th(gap / 2) - 0.3 * mag('strikes'));
  const apprVs = fin(r.approvals) && fin(records[0]?.approvals) && records[0].approvals > 0 && fin(r.pop) && fin(records[0].pop) ? (r.approvals / r.pop) / (records[0].approvals / records[0].pop) - 1 : 0;
  A.housing = clamp01(0.5 + 0.3 * th(excess('dwellingInvestment') / 8) + 0.2 * th(apprVs * 5) - 0.35 * mag('construction_insolvency'));
  A.publicWorks = clamp01(0.5 + 0.4 * th(excess('publicInvestment') / 6));
  A.retail = clamp01(0.5 + 0.3 * th(excess('consumption') / 3) + 0.15 * th(gap / 2) - 0.1 * th((u - 5) / 2) - 0.4 * mag('pandemic'));
  const xS = th(excess('exports') / 6), mS = th(excess('imports') / 6);
  A.ports = clamp01((0.5 + 0.25 * xS + 0.2 * mS) * (1 - 0.5 * disruption));
  A.exportsShips = clamp01((0.55 + 0.4 * xS) * (1 - 0.55 * disruption));
  A.importShips = clamp01((0.5 + 0.4 * mS) * (1 - 0.5 * disruption));
  A.tourism = clamp01(0.5 + (regions ? 0.3 * th(excess('vaACC') / 5) : 0.2 * th(excess('consumption') / 4)) + 0.1 * th(((r.nom ?? 235) - 235) / 120) - 0.5 * mag('pandemic') - 0.2 * mag('student_exodus'));
  A.energy = clamp01(0.5 + (regions ? 0.3 * th(excess('vaEGW') / 4) : 0) + 0.15 * th(gap / 2) + 0.2 * heatwave);
  A.credit = clamp01(fin(r.creditConditions) ? 0.5 + 0.5 * th((r.creditConditions - 100) / 15) : 0.5);
  A.stress = clamp01(fin(r.fsi) ? (r.fsi - 15) / 55 : 0);
  const infl = fin(r.cpi) ? r.cpi : 2.5;
  const energyInfl = fin(r.energyInflation) ? r.energyInflation : infl;
  A.costs = clamp01(0.5 * th(Math.max(0, infl - 3) / 3) + 0.3 * th(Math.max(0, energyInfl - infl) / 12) + 0.3 * th(Math.max(0, r.costPush ?? 0) / 2) + 0.2 * Math.max(mag('oil_shock'), mag('energy_crisis')));
  A.demand = clamp01(0.5 + 0.45 * th(gap / 2.5));
  A.vacancy = clamp01(fin(r.vacancyRate) ? (r.vacancyRate - 2) / 5 : 0.1);
  A.unemployment = u;
  A.disruption = disruption;
  A.environment = { drought, bushfire, cyclone, flood, heatwave };
  A.intensity = fin(r.emissionsIntensity) ? r.emissionsIntensity / 100 : 1;

  // season from the quarter of the year (March quarter = summer in Australia)
  const q = opts.quarter ?? (((r.t ?? 0) % 4) + 4) % 4 + 1;
  A.season = SEASONS[(q - 1 + 4) % 4];
  A.quarter = q;
  A.climate = classifyClimate(r, A, shocks);
  A.regions = regions;
  return A;
}

/** A multidimensional reading of conditions; `kind` picks the localised visual treatment. */
export function classifyClimate(r, A, shocks = []) {
  const cond = String(r.condition || '').toUpperCase();
  const has = (id) => shocks.some((s) => s.id === id);
  const tags = [];
  let kind = 'steady', label = 'Steady growth';
  if (A.stress > 0.55 || has('global_financial_crisis') || has('share_crash')) { kind = 'financial'; label = 'Financial stress'; }
  else if (cond.includes('STAGFLATION') || (A.costs > 0.45 && A.demand < 0.4)) { kind = 'stagflation'; label = 'Stagflation: cost pressure with weak demand'; }
  else if (cond.includes('RECESSION')) { kind = 'recession'; label = 'Recession: weak demand'; }
  else if (A.mining > 0.72 && ((r.commodityPrices ?? 100) > 115 || A.exportsShips > 0.7)) { kind = 'commodityBoom'; label = 'Commodity boom'; }
  else if (A.mining < 0.3 && (r.commodityPrices ?? 100) < 85) { kind = 'commodityBust'; label = 'Commodity downturn'; }
  else if (cond.includes('OVERHEATING')) { kind = 'overheating'; label = 'Overheating: demand ahead of capacity'; }
  else if (cond.includes('BOOM') || A.demand > 0.68) { kind = 'expansion'; label = 'Strong expansion'; }
  else if (cond.includes('SLOWDOWN')) { kind = 'slowdown'; label = 'Slowdown'; }
  if (A.housing < 0.3) tags.push('housing downturn');
  if (A.housing > 0.72) tags.push('building boom');
  if (A.costs > 0.45 && kind !== 'stagflation') tags.push('cost pressure');
  if (A.credit < 0.3) tags.push('tight credit');
  if (A.disruption > 0.3) tags.push('trade disruption');
  const env = A.environment;
  if (env.drought > 0.2) tags.push('drought');
  if (env.bushfire > 0.2) tags.push('bushfires');
  if (env.cyclone > 0.2) tags.push('cyclone');
  if (env.flood > 0.2) tags.push('flooding');
  if (env.heatwave > 0.2) tags.push('heatwave');
  return { kind, label, tags, condition: cond || 'STEADY GROWTH' };
}

/** Convenience: activity for a simulation at quarter t (default: the latest). */
export function activityFor(sim, t) {
  const recs = (sim?.history || []).filter((e) => e && !e.synthetic);
  if (!recs.length) return null;
  const i = t === undefined ? recs.length - 1 : recs.findIndex((e) => e.t === t);
  if (i < 0) return null;
  let q;
  try { q = sim.dateOf(recs[i].t).q; } catch { q = undefined; }
  return activityAt(recs, i, shocksAt(sim, recs[i].t), { quarter: q });
}
