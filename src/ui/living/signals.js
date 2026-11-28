// Living Australian Economy: simulation -> animation signals.
//
// signalsFrom(sim) is a small PURE function: it reads only the simulation's state, history, flags and
// the active external shocks, and returns normalised values that the presentation layer animates.
// It never uses Math.random and never writes to the simulation, so the same simulation state always
// produces the same signals (the animation is a faithful, if impressionistic, read-out of the model).
//
// What drives what (also shown on screen in the "What the animation shows" legend):
//
//   signal        range   driven by (national unless noted)                         animation
//   ------------  ------  --------------------------------------------------------  -----------------------------------
//   shipping      0..1    export volume vs the scenario start (relative to potential  outbound ships on the sea lanes
//                         output) and export growth above trend (y/y);
//                         thinned by shipping_disruption, trade_war, export_bans,
//                         supply-chain fragmentation, pandemic
//   inbound       0..1    import volume and import growth (same disruptions)        inbound ships
//   tradeX/tradeM 0..1    export / import volume relative to the scenario start      trade-route arc thickness
//   rail          0..1    mining (MIN industry growth when regions exist, else       freight-train frequency and speed
//                         commodity prices) and export strength
//   industry      0..1    manufacturing (MAN growth; else business investment        smoke from factory chimneys
//                         growth and the output gap)
//   power         0..1    electricity, gas, water (EGW growth; else output gap)     steam from the power station
//   construction  0..1    dwelling investment growth, approvals vs start (CON)      crane lights and site dust
//   traffic       0..1    household consumption growth and the output gap           traffic light-dots on city roads
//   cityGlow      0..1    output gap and unemployment                               warm glow over commercial centres
//   renew         0..1    renewable_breakthrough, falling emissions                 shimmer at the wind and solar farms
//   gloom         0..1    RECESSION / STAGFLATION / SLOWDOWN classification         overcast, muted grade
//   haze          0..1    drought, heatwave_grid, bushfires                         warm dry haze
//   disruption    0..1    strongest active trade or shipping disruption              (reduces shipping, shown in legend)
//   season        string  quarter of the year (Australian seasons)                  gentle seasonal tint
//   warnings      list    active shocks and endogenous crises mapped to zones       engraved warning diamonds
//
// Everything is clamped, so extreme scenarios saturate rather than explode.

import { EVENT_BY_ID } from '../../engine/events.js';

const clamp01 = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0);
const clamp11 = (x) => (Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0);
const fin = (x, d = 0) => (Number.isFinite(x) ? x : d);
const th = Math.tanh;

export const SEASONS = ['summer', 'autumn', 'winter', 'spring']; // March, June, September, December quarters

/** Map from shock id to the painted zones it is shown at, and how it reads in a tooltip. */
export const EVENT_ZONES = {
  drought: ['wheatbelt', 'pastoral'],
  bushfires: ['farmland', 'tasmania'],
  heatwave_grid: ['power'],
  cyclone: ['north', 'northeast'],
  floods: ['eastcoast'],
  insurance_retreat: ['eastcoast'],
  commodity_collapse: ['mine'],
  china_property_slump: ['mine'],
  iron_ore_supply: ['mine'],
  shipping_disruption: ['containerport', 'oreport'],
  trade_war: ['containerport'],
  export_bans: ['oreport', 'wheatbelt'],
  supply_chain_fragmentation: ['containerport'],
  oil_shock: ['power'],
  energy_crisis: ['power'],
  construction_insolvency: ['suburbs'],
  housing_sentiment_turn: ['suburbs'],
  global_financial_crisis: ['cbd'],
  share_crash: ['cbd'],
  eurozone_crisis: ['cbd'],
  emerging_crisis: ['cbd'],
  cyber_attack: ['cbd'],
  pandemic: ['airport'],
  student_exodus: ['airport'],
  strikes: ['manufacturing'],
  global_recession: ['containerport'],
};
/** Endogenous crises (detected by the engine from the model's own state). */
export const ENDO_ZONES = {
  housing_bust: ['suburbs'],
  mortgage_stress: ['suburbs'],
  banking_crisis: ['cbd'],
  credit_crunch: ['cbd'],
  sovereign_stress: ['cbd'],
  recession: [],
};
const ENDO_TITLES = {
  housing_bust: 'Housing market bust', mortgage_stress: 'Widespread mortgage stress', banking_crisis: 'Banking crisis',
  credit_crunch: 'Credit crunch', sovereign_stress: 'Sovereign debt stress',
};

/** Active external shocks as [{ id, mag, title }], defensive against missing context. */
export function activeShocks(sim) {
  const a = sim?.ctx?.env?.active;
  if (!Array.isArray(a)) return [];
  return a.filter((x) => x && typeof x.id === 'string').map((x) => ({ id: x.id, mag: clamp01(fin(x.mag, 1)), title: x.title || EVENT_BY_ID[x.id]?.title || x.id }));
}

export function signalsFrom(sim) {
  const ind = sim?.state?.ind || {};
  const H = Array.isArray(sim?.history) ? sim.history : [];
  const real = H.filter((e) => e && !e.synthetic);
  const base = real[0] || {};
  // annualised % change over (up to) the last four quarters; null (read as neutral) without real history
  const growth = (key, k = 4) => {
    const c = changeOf(sim, key, k);
    return Number.isFinite(c.now) && Number.isFinite(c.then) && c.then > 0 && c.k > 0 ? (Math.pow(c.now / c.then, 4 / c.k) - 1) * 100 : null;
  };
  // level relative to the scenario start, measured against a scale that grows with the economy
  // (potential output, or population), so ordinary trend growth reads as normal rather than a boom
  const vsTrend = (key, scale = 'Ystar') => {
    const a = ind[key], b = base[key], sa = ind[scale], sb = base[scale];
    if (![a, b, sa, sb].every(Number.isFinite) || b <= 0 || sa <= 0 || sb <= 0) return 0;
    return (a / sa) / (b / sb) - 1;
  };
  const trendG = fin(ind.potentialGrowth, 2.5);
  const excess = (key) => fin(growth(key), trendG) - trendG;   // growth above trend, % a year

  const shocks = activeShocks(sim);
  const mag = (id) => shocks.reduce((m, s) => (s.id === id ? Math.max(m, s.mag) : m), 0);
  const industries = sim?.state?.regions?.industries || null;
  const indG = (id) => fin(industries?.[id]?.growth, 0);

  const gap = fin(ind.outputGap), u = fin(ind.unemployment, 5), gdpG = fin(ind.gdpGrowth, 2.5);

  const disruption = clamp01(Math.max(mag('shipping_disruption'), 0.8 * mag('trade_war'), 0.7 * mag('export_bans'),
    0.4 * mag('supply_chain_fragmentation'), 0.6 * mag('pandemic'), 0.4 * mag('global_recession')));

  const xStrength = clamp11(th(5 * vsTrend('exports') + excess('exports') / 6));
  const mStrength = clamp11(th(5 * vsTrend('imports') + excess('imports') / 6));
  const shipping = clamp01((0.55 + 0.4 * xStrength) * (1 - 0.55 * disruption));
  const inbound = clamp01((0.5 + 0.4 * mStrength) * (1 - 0.5 * disruption));

  const mining = industries ? th(indG('MIN') / 5) : th((fin(ind.commodityPrices, 100) - 100) / 25 + excess('exports') / 10);
  const rail = clamp01(0.5 + 0.3 * mining + 0.2 * xStrength - 0.25 * mag('strikes'));

  const industry = industries
    ? clamp01(0.5 + 0.35 * th(indG('MAN') / 4) + 0.15 * th(gap / 2) - 0.3 * mag('strikes'))
    : clamp01(0.5 + 0.3 * th(excess('businessInvestment') / 8) + 0.2 * th(gap / 2) - 0.3 * mag('strikes'));
  const power = industries ? clamp01(0.5 + 0.35 * th(indG('EGW') / 4) + 0.15 * th(gap / 2)) : clamp01(0.5 + 0.3 * th(gap / 2) + 0.1 * th(fin(growth('energyPrice')) / 20));

  const approvalsVs = vsTrend('approvals', 'pop');
  const construction = clamp01(0.5 + 0.3 * th(excess('dwellingInvestment') / 8) + 0.2 * th(approvalsVs * 5)
    + (industries ? 0.15 * th(indG('CON') / 5) : 0) - 0.35 * mag('construction_insolvency'));

  const traffic = clamp01(0.5 + 0.3 * th(excess('consumption') / 3) + 0.2 * th(gap / 2) - 0.4 * mag('pandemic'));
  const cond = String(ind.condition || '').toUpperCase();
  const gloom = cond.includes('RECESSION') || cond.includes('STAGFLATION') ? clamp01(0.6 + 0.4 * clamp01(-gdpG / 3)) : cond.includes('SLOWDOWN') ? 0.25 : 0;
  const cityGlow = clamp01(0.62 + 0.25 * th(gap / 2) - 0.12 * th((u - 5) / 2) - 0.25 * gloom);

  const decoupling = fin(growth('emissions'), gdpG) - gdpG; // emissions growing slower than output
  const renew = clamp01(0.4 + 0.45 * mag('renewable_breakthrough') + 0.25 * th(-decoupling / 3));
  const haze = clamp01(Math.max(mag('drought'), mag('heatwave_grid'), 0.8 * mag('bushfires')));

  const tradeX = clamp01(0.5 + 0.45 * xStrength);
  const tradeM = clamp01(0.5 + 0.45 * mStrength);

  // seasons from the quarter of the year
  let q = 1;
  try { q = sim.dateOf(sim.state.t).q; } catch { q = ((fin(sim?.state?.t) % 4) + 4) % 4 + 1; }
  const season = SEASONS[(q - 1 + 4) % 4];

  // warnings: external shocks and endogenous crises at their zones
  const warnings = [];
  for (const s of shocks) {
    const zones = EVENT_ZONES[s.id];
    if (zones?.length) warnings.push({ id: s.id, title: s.title, zones, severity: s.mag, kind: 'shock' });
  }
  const endo = sim?.flags?.endo || {};
  for (const [id, zones] of Object.entries(ENDO_ZONES)) {
    if (endo[id] && zones.length) warnings.push({ id, title: ENDO_TITLES[id] || id, zones, severity: 1, kind: 'endogenous' });
  }
  if (!endo.mortgage_stress && fin(ind.mortgageStress) > 30) warnings.push({ id: 'mortgage_stress', title: ENDO_TITLES.mortgage_stress, zones: ['suburbs'], severity: 0.7, kind: 'indicator' });
  if (!endo.banking_crisis && fin(ind.fsi) > 60) warnings.push({ id: 'financial_stress', title: 'High financial stress', zones: ['cbd'], severity: 0.7, kind: 'indicator' });

  return {
    shipping, inbound, tradeX, tradeM, rail, industry, power, construction, traffic, cityGlow, renew, gloom, haze, disruption,
    exportStrength: xStrength, importStrength: mStrength, mining: clamp11(mining),
    season, quarter: q, condition: cond || 'STEADY GROWTH', regions: !!industries,
    warnings,
    raw: {
      exportsGrowth: growth('exports'), importsGrowth: growth('imports'), consumptionGrowth: growth('consumption'),
      dwellingInvestmentGrowth: growth('dwellingInvestment'), businessInvestmentGrowth: growth('businessInvestment'),
      outputGap: gap, unemployment: u, gdpGrowth: gdpG,
      MIN: industries ? indG('MIN') : null, MAN: industries ? indG('MAN') : null, EGW: industries ? indG('EGW') : null, CON: industries ? indG('CON') : null,
    },
  };
}

/** Year-on-year (or shorter, early in a game) change helper shared with the hotspot cards. */
export function changeOf(sim, key, k = 4) {
  const H = sim?.history || [];
  const now = sim?.state?.ind?.[key];
  for (let j = k; j >= 1; j--) {
    const e = H[H.length - 1 - j];
    if (e && !e.synthetic && Number.isFinite(e[key])) return { now, then: e[key], k: j };
  }
  return { now, then: undefined, k: 0 };
}
