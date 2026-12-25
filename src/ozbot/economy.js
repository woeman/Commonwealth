// OzBot shared economy: the monthly layer around Commonwealth's quarterly engine.
// Design: phase1/economy/shared-economy-model.md, Part A (v0.2).
//
//   hub and sub-games  <-- Economy Snapshot (monthly) ---  SharedEconomy  --- stage / inject --->  engine
//                      --- policy, sub-game reports ---->                  <-- quarter state ----
//
// Rules this file keeps:
//   1. The engine's equations are not rewritten. Everything enters through inputs the engine already
//      accepts (staged policy, injected events) or the opt-in feedback terms (off in standalone play).
//   2. One source of truth per variable. If the engine computes it, this layer reads it. This layer
//      owns only what the engine does not have: the calendar, weather, the commodity basket, RBA
//      meetings, the AI Treasurer's timing, sub-game reports and the news log.
//   3. One shock roller. The engine runs with its own random events off; the host injects shocks.
//
// The clock (design A2): every month the current quarter is re-solved from the start-of-quarter state
// with everything known so far, on a clone. In the third month the quarter is committed with sim.step().
// A value already shown is never rewritten: each month moves from what was shown last month toward the
// latest solve, so the third month always lands exactly on the committed quarter.
//
// Everything is deterministic in (seed, decisions). All state is plain data: serialize() / deserialize().

import '../engine/ext/index.js';
import { Simulation } from '../engine/sim.js';
import { EVENT_BY_ID } from '../engine/events.js';
import { calendar, engineStart, validStart, monthsToNextMeeting } from './calendar.js';
import { SITES, SITE_IDS } from './sites.js';
import { initBasket, stepBasket, addItemShock, ITEM_IDS } from './commodities.js';
import { initWeather, stepWeather, zoneView, STATE_ZONE, ZONE_IDS } from './weather.js';
import { normal, uniform } from '../engine/rng.js';
import { initRba, rbaDecision, learnNeutral, rbaStatement, STANCES } from './rba.js';
import { initTreasurer, aiBudget, aiEmergency, expirePackages, DISPOSITIONS } from './treasurer.js';

export const SAVE_FORMAT = 'ozbot-economy';
export const SAVE_VERSION = 1;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const initLiveExport = () => ({ x: 0, index: 100, shocks: [], closedUntil: -1, wasShut: false });
const round = (x, d = 2) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : x);

/**
 * OzBot-only engine parameters, applied to every preset. Standalone Commonwealth keeps its own values.
 * spreadMortgage: the gap between the cash rate and the mortgage rate households actually pay. The engine
 * uses 2.6 points; Australian variable-rate owner-occupiers pay about 1.9 points over the cash rate
 * (cal: the RBA's outstanding-loans rate, not the much higher advertised standard variable rate).
 */
export const OZBOT_PARAMS = { spreadMortgage: 1.9 };

/**
 * Balance pass 2 (December 2026), measured against the RBA series in the project's reference data with
 * ozbot/tools/balance.mjs. New games get these on top of OZBOT_PARAMS; a save made before the pass keeps
 * the settings it was started with (opts.balance is missing there), so it plays on unchanged.
 *   niip0        The engine prices income paid abroad as an interest rate on net foreign liabilities. At the
 *                published stock (36% of GDP) that is 1.6% of GDP, but Australia pays about 3.3% (cal: ABS
 *                balance of payments, net primary income, 2015 to 2025), because foreign-owned equity earns far
 *                more than Australian assets abroad. The stock is set to reproduce the income flow. Without it
 *                the current account opens in surplus and climbs past 8% of GDP; Australia's averages -3.4%.
 *   passThrough  A 10% fall in the dollar lifts the CPI by about 1% over three years (cal: RBA Bulletin),
 *                not 2%. At 0.2 a commodity crash produced a 3-point inflation spike that 2014-16 did not.
 *                The engine applies it all in the quarter the dollar moves, so 0.08 (0.8% for a 10% fall)
 *                is used: at 0.12 a rate rise cut inflation before it cut jobs, the reverse of the lesson.
 *   psiI         A cash rate one point higher lifts the dollar by 1.5%, not 3% (cal: RBA estimates of 1 to 2%).
 *   psiT         The dollar's response to the terms of trade (cal: RBA estimates 0.6 to 0.9).
 *   thetaC, thetaI, houseWealthEl
 *                How hard interest rates hit spending, investment and (through home prices) spending again.
 *                At the engine's values a cash rate one point higher for two years cost about 3% of GDP;
 *                the RBA's own model (MARTIN) says 0.5 to 0.8%. These three bring it to about 2%. The rest
 *                comes from the household cash-flow, housing and floating-dollar modules stacking on top of
 *                each other, which cannot be reached from here without changing engine code.
 */
export const BALANCE_VERSION = 3;
/**
 * Engine noise for new games. At 1 a quiet economy's quarterly growth has a standard deviation of 0.37
 * points around a 0.5 point trend, so one quarter in eleven is negative and a "recession" (two in a row)
 * turns up every 25 years from noise alone. Australia's quarterly growth was negative in 4 of 108 quarters
 * from 1993 to 2019.
 */
export const BALANCE_NOISE = { level: 0.7 };
export const BALANCE_PARAMS = { niip0: -0.75, passThrough: 0.08, psiT: 0.8, psiI: 1.5, thetaC: 0.45, thetaI: 1.8, houseWealthEl: 0.05 };
/**
 * Balance pass 3 (December 2026): how hard a rate rise hits. Games started from here (opts.balance 3) get
 * these on top of balance pass 2; a balance 2 save keeps playing as it was.
 *   RATE_CHANNELS  Opt-in scalings inside the engine (profile.rateChannels, read only with
 *                  profile.subgameFeedback, so standalone Commonwealth is untouched). Each is the share of
 *                  the engine's own strength that OzBot keeps:
 *     cashFlow   higher mortgage payments cutting household spending (engine/sim.js mpcEffective)
 *     building   how fast builders cut starts when the dwelling stock is ahead of demand (engine/housing.js)
 *     prices     the pull of mortgage rates on home prices (engine/housing.js)
 *   BALANCE_PARAMS_3  thetaC and thetaI a step lower again.
 * Measured, cash rate one point higher for two years: GDP -0.8% (was -1.7%), unemployment +0.45 points (was
 * +0.9), home prices -5% (was -10%). The RBA's model (MARTIN) says GDP -0.5 to -0.8%, unemployment +0.3 to +0.4.
 */
export const RATE_CHANNELS = { cashFlow: 0.25, building: 0.25, prices: 0.4 };
export const BALANCE_PARAMS_3 = { thetaC: 0.35, thetaI: 1.2 };

/**
 * The commodity cycle (balance pass 2). The engine's own commodity price wanders about 7% either side of
 * normal, and the terms of trade with it, so the dollar barely moved (sd 3 cents; Australia's is 13).
 * Real commodity prices move in long swings: the RBA index has a standard deviation near a third of its
 * mean. This adds one slow swing on top of the engine's, as a one-quarter pulse injected each quarter, so
 * the engine's equations are untouched and everything downstream (terms of trade, the dollar, national
 * income, the Budget, the basket) follows by itself. rho and sd are monthly (log points): a half-life of
 * about four years and a standard deviation of about 13%.
 */
const CONFIDENCE_FLOOR = 40;
/**
 * The most that spending and payments can change in one quarter, as a share of GDP (balance pass 2).
 * Payments can be switched on quickly; roads, hospitals and staff cannot.
 */
export const FISCAL_RAMP = { purchasesAdj: 0.005, transfersAdj: 0.01 };
export const COMMODITY_CYCLE = { rho: 0.986, sd: 0.022, demandShare: 0.15 };

/** Opening positions. "real2026" uses the present-day figures in reference-data (November 2026). */
export const START_PRESETS = {
  real2026: {
    label: 'Real start: Australia at the end of 2026',
    start: { year: 2027, month: 1 },
    init: { inflation: 3.9, unemployment: 4.8, cash: 4.85, debtGDP: 34 },
    // Balance pass 2: half a point of the opening inflation is a one-off rise in costs in the quarter before play
    // (energy and insurance bills), not expectations. Without it the engine can only reach 3.9% inflation by
    // starting households off expecting 4.5 to 5.3%, which no survey shows and which made the staff lift, then cut.
    balanceInit: { cost: 0.5 },
    params: { e0: 0.665 },          // puts the opening dollar near US$0.68 at a 4.85% cash rate
  },
  steady: {
    label: 'Steady state: the engine\'s textbook starting point',
    start: { year: 2027, month: 1 },
    init: {},
    params: {},
  },
};

// Engine indicators interpolated to months. Rates move in straight lines; levels move geometrically.
const LINEAR = ['cpi', 'underlying', 'inflationExpectations', 'wageGrowth', 'realWageGrowth', 'gdpGrowth', 'outputGap', 'unemployment',
  'naturalRate', 'participation', 'budgetGDP', 'debtGDP', 'netDebtGDP', 'revenueGDP', 'spendingGDP', 'currentAccountGDP', 'creditGrowth',
  'fsi', 'bondYield', 'energyInflation', 'rentInflation', 'dwellingPriceYoY', 'householdDebtIncome', 'approval', 'riskAppetite',
  'worldRate', 'worldGrowth', 'capitalRatio', 'arrears', 'popGrowth'];
const LEVEL = ['aud', 'twi', 'termsOfTrade', 'dwellingPrices', 'constructionCosts', 'energyPrice', 'commodityPrices', 'approvals', 'rents', 'nominalGDP', 'realGDP', 'pop'];
const ENV_LEVEL = ['commodityPrice', 'commodityDemand', 'worldDemand', 'servicesX', 'energy', 'confC', 'confB'];
const STATE_LINEAR = ['gspGrowth', 'u', 'popGrowth'];
const STATE_LEVEL = ['dwellingPrice', 'pop', 'medianPrice'];
const INDUSTRY_LINEAR = ['growth', 'utilisation'];

const lerp = (shown, target, k, level) => {
  if (k >= 2 || shown === undefined || shown === null) return target;
  const f = 1 / (3 - k);
  if (level && shown > 0 && target > 0) return shown * Math.pow(target / shown, f);
  return shown + (target - shown) * f;
};

function deepMerge(a, b) {
  for (const [k, v] of Object.entries(b || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) a[k] = deepMerge(a[k] && typeof a[k] === 'object' ? a[k] : {}, v);
    else a[k] = v;
  }
  return a;
}

export class SharedEconomy {
  /**
   * opts: {
   *   seed,
   *   preset: 'real2026' (default) | 'steady',
   *   start: { year, month }       first month played; month must be 1, 4, 7 or 10 (overrides the preset)
   *   init, params                 engine scenario overrides (merged over the preset)
   *   seats: { rba: 'auto'|'player', treasurer: 'auto'|'player' }   default both 'auto' (Observe mode)
   *   rbaStance: 'hawk'|'balanced'|'dove',  treasurerStyle: 'cautious'|'balanced'|'bigSpender'
   *   driftFix: true               the AI Bank learns the neutral rate (OzBot only; see rba.js)
   *   engineEvents: false          true lets the engine roll its own random events (for testing and demos
   *                                until the OzBot shock roller exists). The design default is false.
   *   noise                        engine noise level (default 1)
   *   balance                      1 = the economy as it was before balance pass 2 (old saves), 2 = before pass 3; default 3
   * }
   */
  constructor(opts = {}) {
    const preset = START_PRESETS[opts.preset || 'real2026'];
    if (!preset) throw new Error('Unknown start preset: ' + opts.preset);
    const start = opts.start || preset.start;
    if (!validStart(start)) throw new Error('A game must start in January, April, July or October.');
    this.opts = {
      seed: (opts.seed ?? 20270101) >>> 0, preset: opts.preset || 'real2026', start: { year: start.year, month: start.month },
      balance: opts.balance ?? BALANCE_VERSION,
      init: { ...preset.init, ...((opts.balance ?? BALANCE_VERSION) >= 2 ? preset.balanceInit || {} : {}), ...(opts.init || {}) }, params: { ...OZBOT_PARAMS, ...((opts.balance ?? BALANCE_VERSION) >= 2 ? BALANCE_PARAMS : {}), ...((opts.balance ?? BALANCE_VERSION) >= 3 ? BALANCE_PARAMS_3 : {}), ...preset.params, ...(opts.params || {}) },
      driftFix: opts.driftFix !== false, engineEvents: !!opts.engineEvents, noise: opts.noise ?? ((opts.balance ?? BALANCE_VERSION) >= 2 ? BALANCE_NOISE.level : 1),
    };
    /** false switches off the live-export trade's own random trouble (a host with events off sets this). Not saved. */
    this.liveExportEvents = opts.liveExportEvents !== false;
    this.sim = new Simulation(SharedEconomy.engineScenario(this.opts));
    const st = this.sim.state;
    this.ms = {
      m: -1,
      seats: { rba: 'auto', treasurer: 'auto', ...(opts.seats || {}) },
      rbaStance: opts.rbaStance || 'balanced', treasurerStyle: opts.treasurerStyle || 'balanced',
      cash: st.cash, cashPath: [], pendingCash: null,
      fiscal: {}, pendingBudget: null, programs: [],
      rba: initRba(), treasurer: initTreasurer(),
      weather: initWeather(), basket: initBasket(), liveExport: initLiveExport(), cycle: { x: 0 },
      shocks: [], reports: {}, lastReports: {}, fbAcc: {}, feedback: null,
      shown: null, shownEnv: null, shownStates: null, shownIndustries: null, spreads: null,
      view: null, awardWageStep: null, derived: null, targetNote: null,
      news: [], seenNews: {}, engineNewsN: this.sim.news.length, history: [],
    };
    this._seedShown();
  }

  /** The engine scenario OzBot runs: the commonwealth profile, engine events off, feedback terms on. */
  static engineScenario(o) {
    return {
      id: 'ozbot', title: 'OzBot shared economy', profile: 'commonwealth',
      profileOverrides: { randomEvents: !!o.engineEvents, subgameFeedback: true, noise: o.noise ?? 1, ...((o.balance ?? 1) >= 3 ? { rateChannels: { ...RATE_CHANNELS } } : {}) },
      seed: o.seed, start: engineStart(o.start), init: o.init, params: o.params,
      policy: { rbaMode: 'player' },
    };
  }

  // ---------------------------------------------------------------------------------- reading
  get calendar() { return calendar(Math.max(0, this.ms.m), this.opts.start); }
  get nextCalendar() { return calendar(this.ms.m + 1, this.opts.start); }
  get month() { return this.ms.m; }

  _seedShown() {
    const s = this.sim.state, ms = this.ms, env = this.sim.exo.get(s.t);
    ms.shown = {}; for (const k of [...LINEAR, ...LEVEL]) if (typeof s.ind[k] === 'number') ms.shown[k] = s.ind[k];
    ms.shownEnv = {}; for (const k of ENV_LEVEL) ms.shownEnv[k] = env[k];
    ms.shownStates = {}; ms.shownIndustries = {};
    this._regionsInto(s, 2);
    ms.spreads = { mortgage: s.mortgage - s.cash, business: s.businessRate - s.cash, deposit: (s.depositRate ?? s.cash - 0.6) - s.cash };
    ms.view = this._viewOf(s, env);
    stepBasket(ms.basket, -1, this.opts.seed, env.commodityPrice, env.energy);
    this._derive();
  }

  /** Inflation and unemployment exactly as the snapshot publishes them (two decimals), for text that quotes them. */
  _dials() { return { cpi: round(this.ms.shown.cpi), unemployment: round(this.ms.shown.unemployment) }; }

  _viewOf(s, env) {
    return { cpi: s.ind.cpi, piE: s.piE, gapEst: s.gapEst ?? s.gap, gap: s.gap, fsi: s.fsi || 0, moneyGrowth: s.ind.moneyGrowth, ngdpGap: s.ngdpGap ?? 0,
      unemployment: s.ind.unemployment, worldRate: env.worldRate, gdpGrowth: s.ind.gdpGrowth, t: s.t };
  }

  _regionsInto(s, k) {
    const ms = this.ms, R = s.regions;
    if (!R) return;
    for (const [id, st] of Object.entries(R.states)) {
      const sh = (ms.shownStates[id] = ms.shownStates[id] || {});
      for (const key of STATE_LINEAR) sh[key] = lerp(sh[key], st[key], k, false);
      for (const key of STATE_LEVEL) sh[key] = lerp(sh[key], st[key], k, true);
      sh.gspShare = st.gspShare; sh.shock = st.shock;
    }
    for (const [id, it] of Object.entries(R.industries)) {
      const sh = (ms.shownIndustries[id] = ms.shownIndustries[id] || {});
      for (const key of INDUSTRY_LINEAR) sh[key] = lerp(sh[key], it[key], k, false);
      sh.share = it.share; sh.shock = it.shock;
    }
  }

  // ---------------------------------------------------------------------------------- seats and policy
  setSeat(seat, mode) {
    if (!['rba', 'treasurer'].includes(seat) || !['auto', 'player'].includes(mode)) throw new Error('setSeat(seat, mode): seat is rba or treasurer; mode is auto or player');
    this.ms.seats[seat] = mode;
    if (seat === 'rba' && mode === 'auto') this.ms.pendingCash = null;
  }
  setRbaStance(stance) { if (!STANCES[stance]) throw new Error('Unknown stance: ' + stance); this.ms.rbaStance = stance; }
  setTreasurerStyle(style) { if (!DISPOSITIONS[style]) throw new Error('Unknown style: ' + style); this.ms.treasurerStyle = style; }

  /**
   * The Governor's decision for the next Board meeting. The cash rate only changes at a meeting, so the
   * decision waits until then. Returns { rate, appliesIn } (months until it takes effect; 1 = next month).
   */
  setCashRate(rate) {
    if (this.ms.seats.rba !== 'player') throw new Error('The RBA seat is on autopilot. Call setSeat("rba", "player") first.');
    const r = clamp(Math.round(rate * 100) / 100, this.sim.p.elb, 18);
    this.ms.pendingCash = r;
    return { rate: r, appliesIn: monthsToNextMeeting(this.ms.m, this.opts.start) };
  }

  /** What the AI Bank would do at the next meeting, from what is known now. Advice for a human Governor. */
  rbaAdvice() {
    const ms = this.ms;
    const d = rbaDecision(this.sim, ms.rba, ms.view, { stance: ms.rbaStance, driftFix: this.opts.driftFix, lookThrough: this._lookThrough(ms.m + 1), cashNow: ms.cash });
    return { rate: d.rate, change: round(d.change), neutral: round(d.neutral), meetingIn: monthsToNextMeeting(ms.m, this.opts.start), ...rbaStatement(d, ms.view, ms.cash, 'Staff advice: the Reserve Bank', this._dials()) };
  }

  /**
   * The Treasurer's decision. changes uses the engine's own policy keys, for example
   *   { purchasesAdj: 0.004, transfersAdj: 0.002, companyTax: 0.28, spend: { infrastructure: 0.012 } }
   * effective: 'now' (an emergency package or MYEFO measure) or 'budget' (held until 1 July).
   */
  setFiscal(changes, { effective = 'now', note = null } = {}) {
    if (this.ms.seats.treasurer !== 'player') throw new Error('The Treasurer seat is on autopilot. Call setSeat("treasurer", "player") first.');
    const pol = this.sim.policy;
    for (const k of Object.keys(changes)) {
      if (!(k in pol)) throw new Error('Unknown policy setting: ' + k);
      if (['cashRate', 'rbaMode', 'regime', 'qe', 'forwardGuidance'].includes(k)) throw new Error(k + ' belongs to the Reserve Bank, not the Treasurer');
    }
    if (effective === 'budget') this.ms.pendingBudget = deepMerge(this.ms.pendingBudget || {}, structuredClone(changes));
    else deepMerge(this.ms.fiscal, structuredClone(changes));
    if (note) this._news({ kind: 'treasury', source: 'Canberra', headline: note, why: effective === 'budget' ? 'Announced for the Budget. It takes effect on 1 July.' : 'Takes effect this month.' }, this.ms.m + 1);
    return { effective };
  }

  /** Named programmes switched on by the Treasurer (drought support, vine pull...). Passed to sub-games. */
  setProgram(id, on = true) {
    const P = new Set(this.ms.programs); if (on) P.add(id); else P.delete(id);
    this.ms.programs = [...P].sort();
  }

  // ---------------------------------------------------------------------------------- shocks
  /**
   * Inject a shock (the shock roller of a later milestone calls this; a hub can too).
   *   id        an engine event id (drought, floods, bushfires, cyclone, pandemic, ...) or any new id with `custom`
   *   custom    { title, shape, effects } for a shock the engine does not know (engine effect keys, plus supplyLoss)
   *   mag       magnitude (1 = the event's standard size)
   *   months    how long it lasts
   *   region, severity, title, supply (true = a supply shock the AI Bank may look through)
   * It starts in the next month simulated. A shock that starts part-way through a quarter counts for the
   * share of that quarter it is active.
   */
  injectShock(sh) {
    const ms = this.ms, cal = this.nextCalendar;
    const ev = sh.custom || EVENT_BY_ID[sh.id];
    if (!ev) throw new Error('Unknown shock "' + sh.id + '": give an engine event id or a custom definition');
    const months = Math.max(1, Math.round(sh.months ?? (sh.custom ? 6 : (ev.dur[0] + ev.dur[1]) / 2 * 3)));
    const mag = sh.mag ?? 1;
    const inst = { t: cal.t, id: sh.id, mag, dur: Math.max(1, Math.round(months / 3)), w0: (3 - cal.k) / 3 };
    if (sh.custom) inst.custom = structuredClone(sh.custom);
    this.sim.injectEvent(inst);
    const title = sh.title || ev.title || sh.id;
    const rec = { id: sh.id, title, region: sh.region || 'national', severity: sh.severity || (mag > 1.2 ? 'severe' : mag > 0.7 ? 'major' : 'minor'),
      startM: cal.m, months, mag, supply: !!sh.supply, cost: (ev.effects?.cost || 0) * mag };
    ms.shocks.push(rec);
    ms.seenNews[inst.t + ':' + sh.id] = 1;
    const hl = sh.headline || (ev.headline ? ev.headline[(this.opts.seed + cal.m) % ev.headline.length] : title);
    this._news({ kind: 'shock', source: 'world', id: sh.id, region: rec.region, headline: hl, why: sh.why || ev.teach || ev.body || '', major: rec.severity !== 'minor' }, cal.m);
    return rec;
  }

  /**
   * The live cattle trade out of Darwin (Indonesia, Vietnam). It is a demand index beside the commodity basket,
   * not in it: boat cattle trade at a premium or discount to the beef price that moves on its own news.
   *   pct      peak % change in demand (an import permit cut is about -25)
   *   months   how long it lasts
   *   close    true suspends the trade outright for those months
   */
  liveExportShock({ pct = 0, months = 6, close = false, headline, why } = {}) {
    const lx = this._liveExport(), start = this.ms.m + 1;
    months = Math.max(1, Math.round(months));
    if (pct) lx.shocks.push({ pct, startM: start, months });
    if (close) lx.closedUntil = Math.max(lx.closedUntil, start + months);
    const hl = headline || (close ? 'Canberra suspends live cattle exports' : pct < 0 ? 'Indonesia cuts its cattle import permits' : 'Live cattle orders from South-East Asia surge');
    this._news({ kind: 'shock', source: 'Darwin', id: close ? 'live_export_ban' : 'live_export', region: 'NT', headline: hl,
      why: why || (close ? 'With the boats stopped, northern cattle must be trucked south or held, and prices for them fall.' : 'Live export demand moves the price of northern cattle separately from the beef price.'), major: close || Math.abs(pct) >= 20 }, start);
    return this.liveExport;
  }
  /** { demand, open } as published: demand is an index (100 = normal), open is false while the trade is suspended. */
  get liveExport() { const lx = this._liveExport(); return { demand: round(lx.index, 1), open: this.ms.m >= lx.closedUntil }; }
  _liveExport() { return this.ms.liveExport || (this.ms.liveExport = initLiveExport()); }   // saves from before the station
  _stepLiveExport(m) {
    const lx = this._liveExport(), seed = this.opts.seed, env = this.ms.shownEnv;
    // A slow wander around normal that leans on world demand. (cal)
    lx.x = 0.9 * lx.x + 0.035 * normal(seed, 'ozbot:liveExport', m) + 0.08 * ((env?.worldDemand ?? 1) - 1);
    lx.shocks = lx.shocks.filter((s) => m < s.startM + s.months + 6);
    let sh = 0;
    for (const s of lx.shocks) { if (m < s.startM) continue; const age = m - s.startM; sh += s.pct / 100 * (age < s.months ? 1 : Math.max(0, 1 - (age - s.months + 1) / 6)); }
    const shut = m < lx.closedUntil;
    lx.index = clamp(100 * Math.exp(lx.x) * (1 + sh) * (shut ? 0.1 : 1), 5, 200);
    if (lx.wasShut && !shut) this._news({ kind: 'shock', source: 'Darwin', id: 'live_export_ban', region: 'NT', headline: 'Live cattle exports resume from Darwin', why: 'Demand takes months to recover after a suspension.', major: true }, m);
    lx.wasShut = shut;
    // Rare trade trouble of its own: about one permit cut every eight years and one suspension in thirty. (cal)
    if (this.liveExportEvents !== false && !shut && m > 6) {
      const u = uniform(seed, 'ozbot:liveExport:event', m);
      if (u < 1 / 360) this.liveExportShock({ close: true, months: 4 + Math.floor(uniform(seed, 'ozbot:liveExport:len', m) * 4), pct: -30 });
      else if (u < 1 / 360 + 1 / 96 && !lx.shocks.length) this.liveExportShock({ pct: -25, months: 6 });
    }
  }

  /** The slow commodity swing (COMMODITY_CYCLE): steps monthly, enters the engine at the start of each quarter. */
  _stepCycle(m, cal) {
    if ((this.opts.balance ?? 1) < 2) return;
    const cy = this.ms.cycle || (this.ms.cycle = { x: 0 }), C = COMMODITY_CYCLE;
    cy.x = C.rho * cy.x + C.sd * normal(this.opts.seed, 'ozbot:cycle', m);
    if (cal.k !== 0 || Math.abs(cy.x) < 1e-4) return;
    const price = Math.exp(cy.x) - 1;
    this.sim.injectEvent({ t: cal.t, id: 'oz_cycle', mag: 1, dur: 1, custom: { title: 'Commodity cycle', shape: 'pulse', effects: { commodityPrice: +price.toFixed(4), commodityDemand: +(C.demandShare * price).toFixed(4) } } });
    // only the latest pulse matters: drop the ones for quarters already committed, so saves do not grow
    const sc = this.sim.scenario; sc.scripted = sc.scripted.filter((e) => e.id !== 'oz_cycle' || e.t >= cal.t);
    this.sim.exo.cfg.scripted = sc.scripted;
  }

  /** An item-specific commodity shock (foot-and-mouth on beef, a wine tariff). pct is the peak % change. */
  commodityShock(item, pct, months) { addItemShock(this.ms.basket, item, pct, this.ms.m + 1, months); }

  _lookThrough(m) {
    let x = 0;
    for (const s of this.ms.shocks) if (s.supply && m >= s.startM && m < s.startM + s.months + 3) x += Math.max(0, s.cost) * 0.25;
    return x;
  }

  // ---------------------------------------------------------------------------------- sub-game reports
  /**
   * A sub-game's monthly report (design section 10). Send it before advanceMonth().
   *   activity   output relative to the sub-game's own autopilot: +0.10 = 10% above, -1 = shut. Default 0.
   *   headline   optional news line for the ticker
   *   anything else (jobs, revenue, cash, status) is kept for the hub to display
   * A site that sends nothing is taken to be on its baseline.
   */
  submitReport(siteId, report = {}) {
    if (!SITES[siteId]) throw new Error('Unknown site: ' + siteId);
    const a = report.activity ?? 0;
    if (typeof a !== 'number' || !Number.isFinite(a)) throw new Error('report.activity must be a number');
    this.ms.reports[siteId] = { ...structuredClone(report), activity: clamp(a, -1, 1) };
  }

  _collectReports(cal) {
    const ms = this.ms;
    if (cal.k === 0) ms.fbAcc = {};
    for (const id of SITE_IDS) {
      const r = ms.reports[id];
      ms.fbAcc[id] = (ms.fbAcc[id] || 0) + (r ? r.activity : 0);
      if (r) {
        ms.lastReports[id] = { ...r, m: cal.m };
        if (r.headline) this._news({ kind: 'subgame', source: SITES[id].town, site: id, region: SITES[id].state, headline: String(r.headline), why: '' }, cal.m);
      }
    }
    ms.reports = {};
    const fb = { X: 0, Idw: 0, C: 0, supplyLoss: 0 };
    for (const id of SITE_IDS) fb[SITES[id].feedback.channel] += SITES[id].feedback.weight * ms.fbAcc[id] / 3;   // months not yet played count as baseline
    ms.feedback = fb;
    return fb;
  }

  // ---------------------------------------------------------------------------------- the monthly step
  /** Advance one month (design A8). Returns the hub snapshot for the new month. */
  advanceMonth() {
    const ms = this.ms, sim = this.sim;
    const m = ms.m + 1, cal = calendar(m, this.opts.start);

    // 2. weather
    stepWeather(ms.weather, m, this.opts.seed, cal);
    this._stepLiveExport(m);
    this._stepCycle(m, cal);

    // 3. shocks: retire the ones that have finished recovering
    ms.shocks = ms.shocks.filter((s) => m < s.startM + s.months + 6);

    // 5. policy. Treasurer first (the Bank reacts to the Treasurer, not the other way round).
    const published = sim.state.ind;                       // the latest committed quarter
    if (cal.flags.wageReview) {
      ms.awardWageStep = round(clamp(published.cpi + 0.5 - 0.5 * Math.max(0, published.unemployment - published.naturalRate), 1.5, 7) * 4, 0) / 4;
      this._news({ kind: 'calendar', source: 'Fair Work Commission', headline: `Annual wage review: award wages rise ${ms.awardWageStep.toFixed(2)}% from 1 July`, why: `Inflation was ${published.cpi.toFixed(1)}% and unemployment ${published.unemployment.toFixed(1)}% when the Commission decided.` }, m);
    }
    if (cal.month === 7 && ms.pendingBudget) {
      deepMerge(ms.fiscal, ms.pendingBudget); ms.pendingBudget = null;
      this._news({ kind: 'treasury', source: 'Canberra', headline: `Budget ${cal.financialYear} measures take effect`, why: 'The new financial year starts on 1 July.' }, m);
    }
    if (ms.seats.treasurer === 'auto') {
      const now = { purchasesAdj: sim.policy.purchasesAdj, transfersAdj: sim.policy.transfersAdj, ...ms.fiscal };
      const x = expirePackages(ms.treasurer, now, m);
      if (x) {
        deepMerge(ms.fiscal, x.changes); Object.assign(now, x.changes);
        this._news({ kind: 'treasury', source: 'Canberra', headline: x.text, why: 'Emergency packages are temporary, so they do not add to the deficit for ever.' }, m);
      }
      if (cal.flags.budget) {
        const b = aiBudget(published, now, cal.year, ms.treasurerStyle, this.opts.driftFix, this.opts.balance ?? 1);
        ms.pendingBudget = deepMerge(ms.pendingBudget || {}, b.changes);
        ms.treasurer.decisions = [...ms.treasurer.decisions.slice(-39), { m, text: b.text }];
        this._news({ kind: 'treasury', source: 'Canberra', headline: b.text, why: 'The Treasurer (autopilot) reads the latest published quarter. Measures start on 1 July.', major: true }, m);
      } else if (cal.k === 0 && m > 0) {
        const e = (this.opts.balance ?? 1) >= 2 && published.debtGDP > 110 ? null : aiEmergency(ms.treasurer, published, now, sim.state.t, ms.treasurerStyle, this.opts.driftFix, m);
        if (e) {
          deepMerge(ms.fiscal, e.changes);
          ms.treasurer.decisions = [...ms.treasurer.decisions.slice(-39), { m, text: e.text }];
          this._news({ kind: 'treasury', source: 'Canberra', headline: e.text, why: 'Emergency packages start straight away.', major: true }, m);
        }
      }
    }
    if (cal.flags.rbaMeeting) this._rbaMeeting(cal);
    if (cal.k === 0) ms.cashPath = [];
    ms.cashPath.push(ms.cash);

    // 6. sub-game reports
    const fb = this._collectReports(cal);

    // 7. engine: stage what is known, then solve the quarter (provisionally, or for keeps in month 3)
    const avgCash = (ms.cashPath.reduce((a, b) => a + b, 0) + ms.cash * (3 - ms.cashPath.length)) / 3;
    sim.stage({ ...this._phasedFiscal(cal), rbaMode: 'player', cashRate: +avgCash.toFixed(6) });
    sim.setFeedback(fb.X || fb.Idw || fb.C || fb.supplyLoss ? fb : null);
    let solved;
    if (cal.k < 2) { solved = sim.clone(); solved.step(); }
    else { sim.step(); solved = sim; }
    const s = solved.state, env = solved.ctx.env;

    // 8. interpolate engine variables to this month
    const before = { gdpGrowth: ms.targetNote?.gdpGrowth, cpi: ms.targetNote?.cpi };
    for (const key of LINEAR) if (typeof s.ind[key] === 'number') ms.shown[key] = lerp(ms.shown[key], s.ind[key], cal.k, false);
    for (const key of LEVEL) if (typeof s.ind[key] === 'number') ms.shown[key] = lerp(ms.shown[key], s.ind[key], cal.k, true);
    for (const key of ENV_LEVEL) ms.shownEnv[key] = lerp(ms.shownEnv[key], env[key], cal.k, true);
    this._regionsInto(s, cal.k);
    ms.spreads = { mortgage: s.mortgage - s.cash, business: s.businessRate - s.cash, deposit: (s.depositRate ?? s.cash - 0.6) - s.cash };
    ms.view = this._viewOf(s, env);
    // the Bank's statement quotes inflation and unemployment as the dials show them this month
    if (this._rbaNote) { const n = this._rbaNote; if (n.item) n.item.why = rbaStatement(n.d, n.view, n.before, undefined, this._dials()).why; this._rbaNote = null; }
    // a revision: the picture of this quarter changed materially since last month's solve
    if (cal.k > 0 && before.gdpGrowth !== undefined) {
      const dg = s.ind.gdpGrowth - before.gdpGrowth, dp = s.ind.cpi - before.cpi;
      if (Math.abs(dg) > 0.3 || Math.abs(dp) > 0.3) {
        this._news({ kind: 'revision', source: 'Bureau of Statistics', headline: `Forecasts for the ${cal.quarter.replace('Q', ' Q')} quarter revised: growth ${dg >= 0 ? 'up' : 'down'} ${Math.abs(dg).toFixed(1)} points, inflation ${dp >= 0 ? 'up' : 'down'} ${Math.abs(dp).toFixed(1)}`, why: 'New decisions and events this month changed the outlook for the quarter.' }, m);
      }
    }
    ms.targetNote = cal.k < 2 ? { gdpGrowth: s.ind.gdpGrowth, cpi: s.ind.cpi } : null;

    // 4. world: the commodity basket for the month, pinned to the engine's commodity price
    stepBasket(ms.basket, m, this.opts.seed, ms.shownEnv.commodityPrice, ms.shownEnv.energy);

    // 9. derived values, 11. news from the engine (events that start in this quarter, endogenous crises)
    this._derive();
    this._engineNews(solved, cal);
    if (cal.k === 2) ms.engineNewsN = sim.news.length;

    ms.m = m;
    ms.history.push(this._historyRow(cal));
    return this.snapshot();
  }

  /** Advance n months. onMonth(snapshot, economy) is called after each. */
  run(n, onMonth) { let snap = null; for (let i = 0; i < n; i++) { snap = this.advanceMonth(); onMonth?.(snap, this); } return snap; }

  /**
   * What the engine is told the Budget settings are this month (balance pass 2). Spending and payments move
   * toward the Treasurer's setting by at most FISCAL_RAMP of GDP a quarter (0.5% for spending, 1% for payments), because programmes take time to
   * roll out and to wind back; tax rates change on the day. A change no bigger than the ramp starts in
   * full straight away, as before. Without it a 7% of GDP Budget landed in one quarter (growth +10%) and
   * its reversal took 7% out in one quarter (growth -13%).
   */
  _phasedFiscal(cal) {
    const ms = this.ms, f = structuredClone(ms.fiscal);
    if ((this.opts.balance ?? 1) < 2) return f;
    const r = (ms.ramp = ms.ramp || { base: {}, last: {} });
    for (const k of Object.keys(FISCAL_RAMP)) {
      if (typeof f[k] !== 'number') continue;
      if (cal.k === 0 || r.base[k] === undefined) r.base[k] = r.last[k] ?? this.sim.policy[k] ?? 0;
      f[k] = r.last[k] = +(r.base[k] + clamp(f[k] - r.base[k], -FISCAL_RAMP[k], FISCAL_RAMP[k])).toFixed(6);
    }
    return f;
  }

  _rbaMeeting(cal) {
    const ms = this.ms, before = ms.cash;
    const d = rbaDecision(this.sim, ms.rba, ms.view, { stance: ms.rbaStance, driftFix: this.opts.driftFix, lookThrough: this._lookThrough(cal.m), cashNow: before });
    let rate = before, why;
    if (ms.seats.rba === 'auto') {
      rate = d.rate;
      why = rbaStatement(d, ms.view, before).why;
      this._rbaNote = { d, view: ms.view, before };   // reworded below with this month's published figures
    } else {
      if (ms.pendingCash !== null) rate = ms.pendingCash;
      ms.pendingCash = null;
      const adv = d.rate > rate + 0.01 ? `Staff had recommended ${d.rate.toFixed(2)}%, a higher rate.` : d.rate < rate - 0.01 ? `Staff had recommended ${d.rate.toFixed(2)}%, a lower rate.` : 'The decision matched the staff recommendation.';
      why = `The Governor's call. ${adv}`;
    }
    if (this.opts.driftFix) learnNeutral(ms.rba, d.miss);
    const st = rbaStatement({ ...d, rate }, ms.view, before);
    ms.cash = rate;
    if (Math.abs(rate - before) > 1e-9) ms.rba.lastChangeM = cal.m;
    ms.rba.decisions = [...ms.rba.decisions.slice(-47), { m: cal.m, date: cal.date, from: before, to: rate, advice: d.rate, by: ms.seats.rba }];
    this._news({ kind: 'rba', source: 'Reserve Bank', headline: st.headline, why, major: Math.abs(rate - before) > 1e-9, from: before, to: rate }, cal.m);
    if (this._rbaNote) this._rbaNote.item = ms.news[ms.news.length - 1];
  }

  _derive() {
    const ms = this.ms, sh = ms.shown, env = ms.shownEnv, p = this.sim.p;
    const mortgage = ms.cash + ms.spreads.mortgage, business = ms.cash + ms.spreads.business;
    const yearAgo = ms.history.length >= 12 ? ms.history[ms.history.length - 12].mortgageRate : mortgage;
    const com = ms.basket.index || {};
    const food = ((com.wheat ?? 100) + (com.beef ?? 100) + (com.lamb ?? 100)) / 3;
    ms.derived = {
      mortgageRate: mortgage, businessRate: business, depositRate: Math.max(0, ms.cash + ms.spreads.deposit),
      farmRate: business + 0.6, devFinanceRate: business + 2.0,
      realCash: ms.cash - sh.inflationExpectations,
      consumerConfidence: clamp(100 + 400 * (env.confC - 1) - 3 * (sh.unemployment - sh.naturalRate) - 4 * Math.max(0, sh.cpi - 3) - 2 * (mortgage - yearAgo), CONFIDENCE_FLOOR, 160),   // an index: 100 is normal, the worst surveys on record are near 65
      businessConfidence: 250 * (env.confB - 1) + 5 * sh.outputGap - 2 * (ms.cash - sh.inflationExpectations - p.rNeutralCash),
      fuelPrice: 190 * (0.45 + 0.55 * env.energy * (p.e0 / sh.aud)),
      cpiFood: 0.02 * (food - 100),
      globalDemand: { china: 100 * env.commodityDemand, world: 100 * env.worldDemand, services: 100 * env.servicesX },
    };
  }

  _engineNews(solved, cal) {
    const ms = this.ms;
    for (const n of solved.news.slice(ms.engineNewsN)) {
      const key = n.t + ':' + n.id;
      if (ms.seenNews[key]) continue;
      // Months 1 and 2 solve a forecast of the quarter. A "recession" read off a forecast can run while the
      // dials say otherwise, or never happen at all, so the economy's own headlines wait for the final quarter.
      if (n.kind === 'endogenous' && cal.k < 2) continue;
      ms.seenNews[key] = 1;
      if (n.kind === 'endogenous' && n.t === 1) continue;   // conditions the game opened with are not news
      let headline = n.headline, why = n.teach || n.body || '';
      // two falling quarters from a peak far above capacity is a boom cooling, not what anyone means by a recession
      if (n.id === 'recession' && solved.state.gap > 1) {
        headline = 'Output falls for a second quarter, though the economy is still running hot';
        why = 'Two falling quarters is the technical test for a recession, but output is still above what the economy can sustain and unemployment is low. This is a boom cooling off.';
      }
      // the engine speaks for the Bank; in OzBot a player may be the Governor and has said no such thing
      if (n.id === 'housing_bubble') headline = 'Analysts warn dwelling prices are well above fundamentals';
      this._news({ kind: n.kind === 'event' ? 'shock' : 'economy', source: n.kind === 'event' ? 'world' : 'economy', id: n.id, headline, why, major: !!n.major }, cal.m);
    }
  }

  _news(n, m) {
    const cal = calendar(Math.max(0, m), this.opts.start);
    this.ms.news.push({ m: cal.m, date: cal.date, ...n });
    if (this.ms.news.length > 600) this.ms.news.splice(0, this.ms.news.length - 600);
  }

  /** News since month m (inclusive). Each item: { m, date, kind, source, headline, why, region?, major? }. */
  newsSince(m = this.ms.m) { return this.ms.news.filter((n) => n.m >= m); }

  _historyRow(cal) {
    const sh = this.ms.shown, d = this.ms.derived;
    return { m: cal.m, date: cal.date, cash: this.ms.cash, mortgageRate: round(d.mortgageRate), cpi: round(sh.cpi), unemployment: round(sh.unemployment),
      gdpGrowth: round(sh.gdpGrowth), outputGap: round(sh.outputGap), wageGrowth: round(sh.wageGrowth), aud: round(sh.aud, 4), budgetGDP: round(sh.budgetGDP),
      debtGDP: round(sh.debtGDP, 1), dwellingPrices: round(sh.dwellingPrices, 1), consumerConfidence: round(d.consumerConfidence, 1), ironOre: round(this.ms.basket.index.ironOre, 1) };
  }

  /** Compact monthly history for charts: one row per month played. */
  get history() { return this.ms.history; }

  // ---------------------------------------------------------------------------------- snapshots
  _national() {
    const sh = this.ms.shown, d = this.ms.derived;
    return {
      cash: round(this.ms.cash), mortgageRate: round(d.mortgageRate), businessRate: round(d.businessRate), depositRate: round(d.depositRate),
      farmRate: round(d.farmRate), devFinanceRate: round(d.devFinanceRate), bondYield: round(sh.bondYield), realCash: round(d.realCash),
      cpi: round(sh.cpi), underlying: round(sh.underlying), cpiFood: round(d.cpiFood), cpiEnergy: round(sh.energyInflation), inflationExpectations: round(sh.inflationExpectations),
      wageGrowth: round(sh.wageGrowth), gdpGrowth: round(sh.gdpGrowth), outputGap: round(sh.outputGap),
      unemployment: round(sh.unemployment), naturalRate: round(sh.naturalRate),
      aud: round(sh.aud, 4), twi: round(sh.twi, 1), termsOfTrade: round(sh.termsOfTrade, 1),
      consumerConfidence: round(d.consumerConfidence, 0), businessConfidence: round(d.businessConfidence, 0), approval: round(sh.approval, 1),
      dwellingPrices: round(sh.dwellingPrices, 1), dwellingPriceYoY: round(sh.dwellingPriceYoY, 1), constructionCosts: round(sh.constructionCosts, 1), approvals: round(sh.approvals, 1),
      creditGrowth: round(sh.creditGrowth, 1), fsi: round(sh.fsi, 1), householdDebtIncome: round(sh.householdDebtIncome, 0),
      fuelPrice: round(d.fuelPrice, 0), energyPrice: round(sh.energyPrice, 1),
    };
  }

  _shocksView(region) {
    const m = this.ms.m;
    return this.ms.shocks.filter((s) => !region || s.region === 'national' || s.region === region || s.region === SITES[region]?.state)
      .map((s) => ({ id: s.id, title: s.title, region: s.region, severity: s.severity, stage: m < s.startM ? 'warning' : m < s.startM + s.months ? 'active' : 'recovery' }));
  }

  _siteExtras(site) {
    const ms = this.ms, cal = this.calendar, sh = ms.shown, env = ms.shownEnv, st = ms.shownStates[site.state] || {};
    const z = ms.weather.zones[site.weatherZone];
    const mo = cal.month;
    // seasonal visitor patterns: the coast peaks in summer, the snow in winter
    let seasonal = 1;
    if (site.kind === 'hospitality') seasonal = [1.6, 1.2, 1.0, 1.05, 0.75, 0.65, 0.7, 0.7, 0.85, 0.95, 1.05, 1.5][mo - 1];
    if (site.kind === 'developer') seasonal = [0.9, 0.75, 0.7, 0.75, 0.7, 1.1, 1.7, 1.75, 1.25, 0.8, 0.7, 0.85][mo - 1] * (mo >= 6 && mo <= 9 ? 0.55 + 0.45 * Math.min(1, z.snowDepth / 0.8) : 1);
    const mood = 1 + 1.5 * (env.confC - 1) - 0.012 * (sh.unemployment - sh.naturalRate);
    const active = this._shocksView(site.id).some((s) => s.stage === 'active' && s.region !== 'national');
    return {
      tourism: { domestic: round(100 * seasonal * mood * (active ? 0.7 : 1), 0), inbound: round(100 * Math.sqrt(seasonal) * env.servicesX * env.worldDemand * Math.pow(this.sim.p.e0 / sh.aud, 0.6), 0) },
      labourSupply: round(clamp(100 + 4 * ((st.u ?? sh.unemployment) - sh.naturalRate), 85, 115), 0),
      localConfidence: round(clamp(ms.derived.consumerConfidence + 4 * ((st.gspGrowth ?? sh.gdpGrowth) - sh.gdpGrowth) - 5 * ((st.u ?? sh.unemployment) - sh.unemployment) - (active ? 12 : 0), CONFIDENCE_FLOOR - 10, 170), 0),
    };
  }

  /**
   * The Economy Snapshot (design A9).
   *   snapshot()         the hub's view: everything
   *   snapshot(siteId)   one sub-game's view: national values, its own state and weather, its commodities
   */
  snapshot(siteId) {
    const ms = this.ms, cal = this.calendar, sh = ms.shown, pol = this.sim.effectivePolicy;
    const base = {
      date: cal.date, quarter: cal.quarter, monthInQuarter: cal.k, season: cal.season, financialYear: cal.financialYear,
      month: ms.m, provisional: ms.m < 0 ? false : cal.k < 2,
      national: this._national(),
    };
    const com = {}; for (const id of [...ITEM_IDS, 'oil']) com[id] = round(ms.basket.index[id], 1);
    const policy = { programs: ms.programs.slice(), companyTax: round(pol.companyTax * 100, 1), gst: round(pol.gst * 100, 1), alcoholExcise: round(pol.excise ?? 1, 2),
      purchasesAdj: pol.purchasesAdj, transfersAdj: pol.transfersAdj };
    const headlines = this.newsSince(ms.m).map((n) => n.headline);
    if (siteId) {
      const site = SITES[siteId];
      if (!site) throw new Error('Unknown site: ' + siteId);
      const st = ms.shownStates[site.state] || {};
      const commodity = {}; for (const id of site.commodities) commodity[id] = com[id];
      const trade = site.liveExport ? { trade: { liveExport: this.liveExport } } : {};
      const costs = { awardWageStep: ms.awardWageStep, wageGrowth: round(sh.wageGrowth), constructionCosts: round(sh.constructionCosts, 1), energyPrice: round(sh.energyPrice, 1), fuelPrice: round(ms.derived.fuelPrice, 0),
        financeRate: round(ms.derived[site.rateKey] ?? ms.derived.businessRate) };
      if (site.basin) costs.waterAllocation = { [site.basin]: round(ms.weather.waterAllocation[site.basin], 0) };
      return {
        ...base, site: { id: site.id, title: site.title, town: site.town, state: site.state },
        region: { state: site.state, gsp: round(st.gspGrowth, 1), unemployment: round(st.u, 1), dwellingPrice: round(st.dwellingPrice, 1),
          weather: zoneView(ms.weather, site.weatherZone), enso: ms.weather.enso, iod: ms.weather.iod, ...this._siteExtras(site) },
        commodity, ...trade, costs, policy, shocks: this._shocksView(siteId), headlines,
      };
    }
    const states = {};
    for (const [id, st] of Object.entries(ms.shownStates)) {
      states[id] = { gsp: round(st.gspGrowth, 1), gspShare: round(st.gspShare, 1), unemployment: round(st.u, 1), dwellingPrice: round(st.dwellingPrice, 1), medianPrice: round(st.medianPrice, 0),
        pop: round(st.pop, 3), popGrowth: round(st.popGrowth, 1), weather: zoneView(ms.weather, STATE_ZONE[id]) };
    }
    const industries = {}; for (const [id, it] of Object.entries(ms.shownIndustries)) industries[id] = { growth: round(it.growth, 1), share: round(it.share, 1), utilisation: round(it.utilisation, 1) };
    const zones = {}; for (const id of ZONE_IDS) zones[id] = zoneView(ms.weather, id);
    const next = this.nextCalendar;
    return {
      ...base,
      calendar: { ...cal.flags, monthName: cal.monthName, year: cal.year, rbaMeetingIn: monthsToNextMeeting(ms.m, this.opts.start), next: { date: next.date, ...next.flags } },
      budget: { budgetGDP: round(sh.budgetGDP), debtGDP: round(sh.debtGDP, 1), netDebtGDP: round(sh.netDebtGDP, 1), revenueGDP: round(sh.revenueGDP, 1), spendingGDP: round(sh.spendingGDP, 1),
        pendingBudget: ms.pendingBudget ? structuredClone(ms.pendingBudget) : null },
      external: { currentAccountGDP: round(sh.currentAccountGDP), termsOfTrade: round(sh.termsOfTrade, 1), aud: round(sh.aud, 4), twi: round(sh.twi, 1) },
      world: { globalDemand: { china: round(ms.derived.globalDemand.china, 1), world: round(ms.derived.globalDemand.world, 1), services: round(ms.derived.globalDemand.services, 1) },
        worldRate: round(sh.worldRate), riskAppetite: round(sh.riskAppetite, 1), commodityPrices: round(sh.commodityPrices, 1), liveExport: this.liveExport },
      states, industries, commodity: com,
      weather: { enso: ms.weather.enso, iod: ms.weather.iod, zones, waterAllocation: { murray: round(ms.weather.waterAllocation.murray, 0) } },
      seats: { ...ms.seats, rbaStance: ms.rbaStance, treasurerStyle: ms.treasurerStyle, pendingCash: ms.pendingCash },
      policy, costs: { awardWageStep: ms.awardWageStep },
      sites: Object.fromEntries(SITE_IDS.map((id) => [id, { title: SITES[id].title, town: SITES[id].town, state: SITES[id].state, lastReport: ms.lastReports[id] || null }])),
      shocks: this._shocksView(), headlines, news: this.newsSince(ms.m),
    };
  }

  // ---------------------------------------------------------------------------------- persistence
  serialize() {
    return { format: SAVE_FORMAT, version: SAVE_VERSION, opts: structuredClone(this.opts), ms: structuredClone(this.ms), engine: structuredClone(this.sim.serialize()) };
  }

  static deserialize(data) {
    if (!data || data.format !== SAVE_FORMAT) throw new Error('Not an OzBot economy save.');
    if (data.version > SAVE_VERSION) throw new Error('This save was made by a newer version of OzBot.');
    const eco = Object.create(SharedEconomy.prototype);
    eco.opts = structuredClone(data.opts);
    eco.ms = structuredClone(data.ms);
    eco.sim = Simulation.deserialize(structuredClone(data.engine));
    return eco;
  }

  clone() { return SharedEconomy.deserialize(this.serialize()); }
}
