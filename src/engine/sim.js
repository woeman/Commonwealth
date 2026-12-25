// Simulation: owns parameters, calibration, state, history and policy staging.
//
// Extension contract (regions, households, politics, advisers...):
//   const ext = { id, init(sim, state0) -> void, finalize(sim, prev, ctx, state) -> void }
//   Register with Simulation.registerExtension(ext). finalize may add fields to
//   `state` (e.g. state.regions) and to `state.ind` (indicators). It must not
//   modify national aggregates; extensions read them and reconcile to them.

import { PROFILES, resolveParams } from './params.js';
import { defaultPolicy, SPENDING_BY_ID, purchasesShare, publicInvestShare } from './policies.js';
import { calibrate, prepare, solve, finalize, inflGap, adCurve, srasCurve, adOutput, srasPrice, demandAt } from './model.js';
import { initialCohorts } from './demography.js';
import { initHousing } from './housing.js';
import { initFinance } from './finance.js';
import { Exogenous } from './exogenous.js';
import { ENDOGENOUS, EVENT_BY_ID } from './events.js';
import { computeIndicators } from './indicators.js';
import { normal } from './rng.js';

export const SAVE_FORMAT = 'commonwealth-save';
export const SAVE_VERSION = 1;

const EXTENSIONS = [];

const deepMerge = (a, b) => {
  for (const [k, v] of Object.entries(b || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') deepMerge(a[k], v);
    else a[k] = structuredClone(v);
  }
  return a;
};

export class Simulation {
  static registerExtension(ext) { if (!EXTENSIONS.find((e) => e.id === ext.id)) EXTENSIONS.push(ext); }

  /**
   * scenario: {
   *   id, title, profile: 'foundations'|'policymaker'|'commonwealth', profileOverrides: {flags},
   *   seed, start: {year, q}, lags, params: {..}, policy: {..partial policy},
   *   init: { growth, inflation, unemployment, cash, piE?, debtGDP?, confHalfLife, cost? , commodityPrice? },
   *   scripted: [{t, id, mag, dur}], randomEvents, eventFrequency, noise
   * }
   */
  constructor(scenario) {
    this.scenario = structuredClone(scenario);
    const base = PROFILES[scenario.profile || 'foundations'];
    this.profile = { ...base, ...(scenario.profileOverrides || {}) };
    if (scenario.lags) this.profile.lags = scenario.lags;
    this.seed = (scenario.seed ?? 20260101) >>> 0;
    this.p = resolveParams(this.profile, { lags: this.profile.lags, params: scenario.params });
    this.policy = deepMerge(defaultPolicy(), scenario.policy || {});
    if (this.profile.autonomousRBA && !(scenario.policy && scenario.policy.rbaMode)) this.policy.rbaMode = 'auto';
    if (this.profile.id !== 'foundations' && !(scenario.policy && scenario.policy.taxMode)) this.policy.taxMode = 'brackets';
    this.pending = null;
    this.cal = calibrate(this.p, this.policy, this.profile);
    this.exo = new Exogenous({
      seed: this.seed,
      randomEvents: scenario.randomEvents ?? this.profile.randomEvents,
      eventFrequency: scenario.eventFrequency ?? 0.4,
      noise: scenario.noise ?? this.profile.noise,
      scripted: scenario.scripted || [],
      confShock: 0,
      confHalfLife: scenario.init?.confHalfLife ?? 8,
      disabledEvents: scenario.disabledEvents || [],
    });
    this.history = [];        // indicator records, synthetic pre-history first
    this.log = [];            // chronological activity log (policies, events, notes)
    this.news = [];
    this.policyHistory = [];
    this.flags = {};
    this.extensions = EXTENSIONS.filter((e) => !e.when || e.when(this.profile));
    this._initState();
  }

  // ------------------------------------------------------------------ hooks used by the model
  reformLevel(prev, pol) {
    const gov = this.governance(pol);
    let target = 0.03 * pol.competition + 0.022 * pol.deregulation - 0.006 * Math.max(0, pol.deregulation) * Math.max(0, -pol.competition) * 2;
    // ownership: efficiency depends on governance (public) or competition (private)
    if (pol.publicOwnership > 0) target += 0.025 * pol.publicOwnership * (gov - 0.95) * 4;
    if (pol.publicOwnership < 0) target += 0.02 * -pol.publicOwnership * (pol.competition + 0.1) * 1.5;
    target += 0.01 * pol.labourReform;
    target += 0.003 * pol.stampDutySwitch;
    target -= 0.0015 * Math.max(0, (pol.tariff || 0) - 2);
    target += 0.004 * (pol.automationIncentive || 0);
    if (pol.spend.industry > SPENDING_BY_ID.industry.base) target += 0.04 * (pol.spend.industry - SPENDING_BY_ID.industry.base) / 0.004 * (gov - 0.9);
    return { target };
  }
  governance(pol) {
    const admin = pol.spend.admin / SPENDING_BY_ID.admin.base;
    return Math.max(0.5, Math.min(1.2, 0.95 + 0.25 * Math.log(admin) + (this.state?.institutions ?? 0)));
  }
  infraEfficiency(prev, pol) {
    const g = this.governance(pol);
    return Math.max(0.35, Math.min(1.15, 0.9 + 0.5 * (g - 0.95) - 0.15 * Math.max(0, pol.spend.infrastructure / SPENDING_BY_ID.infrastructure.base - 1.8)));
  }
  uStarTarget(prev, pol) {
    const voc = pol.spend.vocational / SPENDING_BY_ID.vocational.base - 1;
    let u = (this.scenario.init?.uStar ?? this.p.uStar0) - 0.6 * Math.sign(voc) * Math.log(1 + Math.abs(voc)) * 0.5;
    if (pol.programmes.training > 0) u -= 0.35 * Math.log(1 + pol.programmes.training / 0.0037);
    u -= 0.45 * pol.labourReform;
    u += 0.025 * (pol.minimumWage || 0);
    u += 0.7 * ((pol.ubRate ?? 1) - 1);
    return u;
  }
  lumpTaxes(prev, pol) {
    const Pd = prev.P / 100;
    const hw = prev.housing ? prev.housing.housingWealth ?? this.cal.HW0 : this.cal.HW0 * Pd;
    let t = 0;
    t += (pol.landTax || 0) / 100 * (hw * 0.6 + this.cal.HW0 * 0.25 * Pd) / 4;
    t += (pol.wealthTax || 0) / 100 * (hw * 1.6) * 0.3 * 0.7 / 4;
    t += (pol.inheritanceTax || 0) * hw * 1.6 * 0.012 / 4 * 0.6;
    t -= pol.stampDutySwitch * 0.008 * this.cal.Y0 * 0; // revenue-neutral switch
    return t / Pd;
  }
  mpcEffective(prev, pol, c) {
    if (!this.profile.heterogeneity) return this.p.mpc;
    // distribution: transfers go to high-MPC households; interest costs fall on mortgagors (high MPC),
    // interest income accrues to savers (low MPC)
    const tr = c.trShare - 0.079;
    const rateGap = (c.mortgage - (this.cal.neutralCash + this.p.spreadMortgage)) / 100;
    const debtLoad = prev.housing ? prev.housing.dti / 185 : 1;
    // opt-in (OzBot): scale the mortgage cash-flow channel; 1, the standalone value, when unset
    const kCash = this.profile.subgameFeedback ? (this.profile.rateChannels?.cashFlow ?? 1) : 1;
    return this.p.mpc + 1.2 * tr - 0.9 * kCash * rateGap * debtLoad + (prev.hhMpcShift || 0);
  }
  emissions(prev, c, d) {
    const pol = c.pol;
    const target = Math.max(0.15, 1 - 0.0045 * (pol.carbonPrice || 0) - 0.25 * (pol.energyReform || 0) - 0.08 * (pol.spend.environment / SPENDING_BY_ID.environment.base - 1));
    this._intensity = (prev.intensity ?? 1) + 0.03 * (target - (prev.intensity ?? 1));
    return 430 * (d.Y / this.cal.Y0) * this._intensity;
  }
  noiseDraw(stream, t) { return this.profile.noise ? normal(this.seed, stream, t) : 0; }
  priceLag(k) { const h = this.history; return h[h.length - 1 - k]?.P ?? this.state.P; }

  // ------------------------------------------------------------------ initial state
  _baseState() {
    const p = this.p, cal = this.cal, pol = this.policy;
    const Y0 = cal.Y0;
    const s = {
      t: -1, P: 100, Pe: 100, N: 100, piE: p.piTarget, piQ: p.piTarget, Y: Y0, gap: 0,
      C: p.shares.C * Y0, Ibus: cal.ibus * Y0, Idw: cal.idwShare * Y0, I: p.shares.I * Y0, G: purchasesShare(pol) * Y0, Gi: publicInvestShare(pol) * Y0,
      X: p.shares.X * Y0, M: p.shares.M * Y0, Yd: cal.Yd0, TT: 0,
      A: 1, K: cal.K0, Kg: cal.Kg0, HC: 1, hcPipe: Array(48).fill(0), LF: cal.LF0, pop: cal.pop0, cohorts: cal.cohorts0,
      uStar: p.uStar0, uStarBase: p.uStar0, uStarHyst: 0, techU: 0, reformLevel: 0, Ystar: Y0,
      u: p.uStar0, emp: cal.LF0 * (1 - p.uStar0 / 100),
      cash: this.policy.cashRate, rEffC: this.policy.cashRate + p.spreadMortgage - p.piTarget, rEffI: this.policy.cashRate + p.spreadBusiness - p.piTarget,
      mortgage: this.policy.cashRate + p.spreadMortgage, businessRate: this.policy.cashRate + p.spreadBusiness,
      e: p.e0, Pw: 100, Pm: 1, Px: 1, energy: 1, qNorm: 1,
      gShare: purchasesShare(pol), giShare: publicInvestShare(pol), gstRate: pol.gst, carbonPrice: pol.carbonPrice, minimumWage: pol.minimumWage, excise: pol.excise,
      wageIndex: 1, credibility: 1, nomGDP: Y0, debt: cal.debt0, avgDebtRate: 3.9, bond10: 4.3, niip: cal.niip0,
      fsi: 15, intensity: 1, gapErr: 0,
    };
    s.housing = initHousing(cal, cal.pop0);
    s.housing.housingWealth = cal.HW0; s.housing.dti = 185; s.housing.dsr = 11.5;
    s.finance = initFinance(cal);
    s.ind = { cpi: p.piTarget, moneyGrowth: 6, debtGDP: p.debt0 * 100 };
    return s;
  }

  _initState() {
    const sc = this.scenario, p = this.p;
    const init = sc.init || {};
    const pi0 = init.inflation ?? p.piTarget;
    const u0 = init.unemployment ?? p.uStar0;
    const uStar = init.uStar ?? p.uStar0;
    const g0 = -(u0 - uStar) / p.okun;
    const growth0 = init.growth ?? (g0 * 0 + (Math.pow(1 + this.cal.gTrend, 4) - 1) * 100);
    const cost0 = init.cost ?? 0;
    if (init.cash !== undefined) this.policy.cashRate = init.cash;
    if (init.debtGDP !== undefined) this.cal.debt0 = init.debtGDP / 100 * this.cal.Y0 * 4;
    // Two-dimensional calibration: demand shift d hits the output gap target, pre-period expectations hit inflation.
    let d = 0, x = pi0 - inflGap(g0, p) - cost0;
    let prev, c, sol;
    for (let iter = 0; iter < 30; iter++) {
      prev = this._baseState();
      prev.uStar = uStar; prev.uStarBase = uStar; prev.u = u0;
      prev.piE = x; prev.piQ = x;
      prev.P = 100 / (1 + pi0 / 400);
      prev.N = 100 / (1 + pi0 / 400) * Math.pow(1 + (init.anchorGap ?? 0) / 100, 1);
      prev.Pe = prev.P;
      prev.gap = g0 * 0.85;
      this.exo.cfg.confShock = d; this.exo.cache = [];
      const env = this.exo.get(0);
      const env0 = { ...env, cost: env.cost + cost0 };
      // pre-period external prices consistent with quarter 0 (no spurious impulse)
      prev.energy = env.energy;
      prev.Pm = (100 / 100) * (this.p.energyImportShare * env.energy + 1 - this.p.energyImportShare) * (1 + (this.policy.tariff || 0) / 100);
      prev.ind.cpi = pi0;
      c = prepare(this, prev, this.policy, env0);
      sol = solve(c);
      const gErr = sol.g - g0;
      const piErr = (sol.P / prev.P - 1) * 400 - pi0;
      if (Math.abs(gErr) < 1e-6 && Math.abs(piErr) < 1e-6) break;
      d -= gErr / 100 / 1.1;
      x -= piErr * 0.9;
    }
    this.initCalib = { d, x };
    this._prevBase = prev;
    // synthetic pre-history (8 quarters), clearly flagged
    const gq = this.cal.gTrend;
    const gm4 = ((1 + g0 / 100) * Math.pow(1 + gq, 4) / (1 + growth0 / 100) - 1) * 100;
    const Ys0 = c.Ystar;
    for (let k = 8; k >= 1; k--) {
      const frac = Math.max(0, Math.min(1, (4 - k) / 4 + 0)); // k=4 -> 0, k=1 -> 0.75
      const gk = k >= 4 ? gm4 + (k - 4) * 0 : gm4 + (g0 - gm4) * (4 - k) / 4;
      const Ystar_k = Ys0 / Math.pow(1 + gq, k);
      const Pk = 100 / Math.pow(1 + pi0 / 400, k);
      const uk = uStar - p.okun * gk;
      this.history.push({ t: -k, synthetic: true, P: Pk, Yreal: Ystar_k * (1 + gk / 100), Ystar: Ystar_k, gap: gk, u: uk, cash: this.policy.cashRate, cpi: pi0, gdpGrowth: growth0, nomGDP: Ystar_k * (1 + gk / 100) * Pk / 100, unemployment: uk });
      void frac;
    }
    // run quarter 0 from the calibrated pre-state
    const env = this.exo.get(0);
    const env0 = { ...env, cost: env.cost + cost0 };
    c = prepare(this, prev, this.policy, env0);
    sol = solve(c);
    const s = finalize(this, prev, c, sol);
    s.date = this.dateOf(0);
    s.ctx = c;
    this._finishState(prev, c, s, true);
    this.initialState = this.serializeState(s);
    this.initialPolicy = structuredClone(this.policy);
  }

  dateOf(t) {
    const st = this.scenario.start || { year: 2027, q: 1 };
    const idx = st.year * 4 + (st.q - 1) + t;
    return { year: Math.floor(idx / 4), q: (idx % 4) + 1 };
  }
  dateLabel(t = this.state.t) {
    const d = this.dateOf(t);
    return ['March', 'June', 'September', 'December'][d.q - 1] + ' quarter ' + d.year;
  }

  _finishState(prev, c, s, isInit = false) {
    s.date = this.dateOf(s.t);
    s.ind = computeIndicators(s, this.history, this, c);
    s.housingOn = this.profile.housing; s.financeOn = !!this.profile.finance;
    for (const ext of this.extensions) ext.finalize?.(this, prev, c, s, isInit);
    if (isInit) for (const ext of this.extensions) ext.init?.(this, s);
    this.state = s;
    this.ctx = c;
    this.history.push({ ...s.ind, t: s.t });
    this._detectEvents(s, c, isInit);
  }

  _detectEvents(s, c, isInit) {
    const env = c.env;
    for (const a of env.active) {
      if (a.started || (isInit && a.start <= 0)) {
        const ev = EVENT_BY_ID[a.id];
        if (!ev) continue;
        const hl = ev.headline[Math.floor((this.seed + s.t) % ev.headline.length)];
        this.pushNews({ t: s.t, kind: 'event', id: a.id, title: ev.title, headline: hl, body: ev.body, teach: ev.teach, major: a.mag > 1.0 || ['global_financial_crisis', 'pandemic', 'energy_crisis', 'global_recession'].includes(a.id) });
      }
    }
    if (isInit) return;
    if (s.restructured) this.pushNews({ t: s.t, kind: 'endogenous', id: 'debt_restructuring', title: 'Sovereign debt restructuring', headline: 'Commonwealth cannot roll over its debt: bondholders accept a 45% haircut', teach: 'When public debt grows faster than the economy for long enough, lenders demand ever-higher interest rates. Eventually the government cannot refinance, and creditors take losses. Credibility, and the exchange rate, suffer.', major: true });
    this.flags.endo = this.flags.endo || {};
    const shadow = { ...s, housing: this.profile.housing, finance: !!this.profile.finance, minCapital: 10.5 };
    const hist = this.history.slice(0, -1);
    for (const e of ENDOGENOUS) {
      let hit = false;
      try { hit = e.test(shadow, hist); } catch { hit = false; }
      const was = this.flags.endo[e.id];
      if (hit && !was) this.pushNews({ t: s.t, kind: 'endogenous', id: e.id, title: e.title, headline: e.headline, teach: e.teach, major: ['banking_crisis', 'sovereign_stress', 'recession', 'housing_bust'].includes(e.id) });
      this.flags.endo[e.id] = hit;
    }
  }

  /**
   * Inject an event mid-game (used by a host that rolls its own shocks, with randomEvents off).
   * inst: { t (quarter, must be in the future), id, mag, dur, custom: { title, shape, effects }, w0 }.
   * It is stored in the scenario script, so saves, clones and branches all carry it.
   */
  injectEvent(inst) {
    const t = inst.t ?? this.state.t + 1;
    if (t <= this.state.t) throw new Error('injectEvent: quarter ' + t + ' has already been simulated');
    const rec = structuredClone({ ...inst, t });
    this.scenario.scripted = [...(this.scenario.scripted || []), rec];
    this.exo.inject(rec);
    return rec;
  }

  /**
   * Sub-game feedback (profile.subgameFeedback only; ignored otherwise): small proportional shifts on
   * exports (X), dwelling investment (Idw) and consumption (C), and a temporary loss of output capacity
   * (supplyLoss). Set by the host each quarter; null clears it.
   */
  setFeedback(fb) { this.feedback = fb ? { X: 0, Idw: 0, C: 0, supplyLoss: 0, ...fb } : null; }

  pushNews(n) { this.news.push(n); this.log.push({ t: n.t, type: 'news', text: n.headline, id: n.id }); }

  // ------------------------------------------------------------------ policy staging
  stage(changes, note) {
    this.pending = deepMerge(structuredClone(this.pending || this.policy), changes);
    this.pendingNote = note || this.pendingNote;
  }
  unstage() { this.pending = null; this.pendingNote = null; }
  get effectivePolicy() { return this.pending || this.policy; }

  /** Comparative-static preview for next quarter: with vs without the staged policy. */
  preview(policyOverride) {
    const prev = this.state;
    const t = prev.t + 1;
    const exact = this.profile.id === 'foundations';
    const env = exact ? this.exo.get(t) : this.exo.expected(t, prev.t);
    const cBase = prepare(this, prev, this.policy, env);
    const cNew = prepare(this, prev, policyOverride || this.effectivePolicy, env);
    const sBase = solve(cBase), sNew = solve(cNew);
    return { cBase, cNew, sBase, sNew };
  }

  /** Expenditure components at the before/after equilibria of a preview. */
  previewComponents(pv = this.preview()) {
    return { before: demandAt(pv.cBase, pv.sBase.Y, pv.sBase.P), after: demandAt(pv.cNew, pv.sNew.Y, pv.sNew.P) };
  }

  // ------------------------------------------------------------------ time
  step() {
    const prev = this.state;
    if (this.pending) {
      this.recordPolicyChange(this.policy, this.pending, this.pendingNote);
      this.policy = this.pending; this.pending = null; this.pendingNote = null;
    }
    const t = prev.t + 1;
    const env = this.exo.get(t);
    const c = prepare(this, prev, this.policy, env);
    const sol = solve(c);
    const s = finalize(this, prev, c, sol);
    s.intensity = this._intensity ?? prev.intensity;
    if (c.rbaAuto && Math.abs(c.cash - prev.cash) > 1e-9) {
      this.log.push({ t, type: 'rba', text: `RBA ${c.cash > prev.cash ? 'raises' : 'lowers'} the cash rate to ${c.cash.toFixed(2)}%` });
    }
    this._finishState(prev, c, s);
    return s;
  }

  run(n, onStep) { for (let i = 0; i < n; i++) { this.step(); onStep?.(this); } return this.state; }

  recordPolicyChange(oldP, newP, note) {
    const diffs = diffPolicy(oldP, newP);
    if (!diffs.length) return;
    const entry = { t: this.state.t + 1, date: this.dateLabel(this.state.t + 1), changes: diffs, note: note || null };
    this.policyHistory.push(entry);
    this.log.push({ t: entry.t, type: 'policy', text: diffs.map((d) => d.label).join('; '), note });
  }

  // ------------------------------------------------------------------ persistence & branching
  serializeState(s = this.state) {
    const { ctx, d, ...rest } = s;
    return structuredClone(rest);
  }

  serialize() {
    return {
      format: SAVE_FORMAT, version: SAVE_VERSION, savedAt: new Date().toISOString(),
      scenario: this.scenario, seed: this.seed, policy: this.policy, pending: this.pending, pendingNote: this.pendingNote || null,
      state: this.serializeState(), history: this.history, log: this.log, news: this.news, policyHistory: this.policyHistory, flags: this.flags,
      paramsOverride: this.scenario.params || {},
      ...(this.feedback ? { feedback: this.feedback } : {}),
    };
  }

  static deserialize(data) {
    if (!data || data.format !== SAVE_FORMAT) throw new Error('Not a COMMONWEALTH save file.');
    if (data.version > SAVE_VERSION) throw new Error('This save was made by a newer version of the game.');
    const sim = new Simulation(data.scenario);
    sim.policy = data.policy; sim.pending = data.pending || null; sim.pendingNote = data.pendingNote || null;
    sim.history = data.history; sim.log = data.log || []; sim.news = data.news || []; sim.policyHistory = data.policyHistory || []; sim.flags = data.flags || {};
    sim.state = data.state;
    if (data.feedback) sim.feedback = data.feedback;
    // rebuild context for diagrams by re-preparing the current quarter from the stored state
    sim.ctx = null;
    // advance exogenous cache to the current quarter
    sim.exo.get(sim.state.t + 1);
    return sim;
  }

  clone() { return Simulation.deserialize(structuredClone(this.serialize())); }

  /** Reset to the scenario start (identical seed: identical shocks). */
  reset() { const s = new Simulation(this.scenario); Object.assign(this, s); }

  // ------------------------------------------------------------------ forecasting
  /** Central forecast plus a Monte Carlo fan using fresh shock draws. */
  forecast(h = 8, nSims = 0, keys = ['gdpGrowth', 'cpi', 'unemployment', 'cash']) {
    const central = this._forecastPath(h, null);
    const fans = [];
    for (let k = 0; k < nSims; k++) fans.push(this._forecastPath(h, 1000 + k));
    const bands = {};
    for (const key of keys) {
      bands[key] = central.map((_, i) => {
        const vals = fans.map((f) => f[i][key]).sort((a, b) => a - b);
        if (!vals.length) return null;
        const q = (x) => vals[Math.min(vals.length - 1, Math.max(0, Math.floor(x * (vals.length - 1))))];
        return { lo: q(0.1), mid: q(0.5), hi: q(0.9) };
      });
    }
    return { central, bands };
  }

  _forecastPath(h, shockSeed) {
    const sc = structuredClone(this.serialize());
    const sim = Simulation.deserialize(sc);
    sim.extensions = [];
    // forecasts only know shocks already under way; future shocks are unknown
    const origGet = sim.exo.get.bind(sim.exo);
    const infoT = this.state.t;
    const self = this;
    sim.exo.get = (t) => (t <= infoT ? origGet(t) : (shockSeed === null ? self.exo.expected(t, infoT) : shockedEnv(self, t, infoT, shockSeed)));
    if (sim.pending) { sim.policy = sim.pending; sim.pending = null; }
    const out = [];
    for (let i = 0; i < h; i++) { sim.step(); out.push(sim.state.ind); }
    return out;
  }
}

function shockedEnv(sim, t, infoT, k) {
  const env = sim.exo.expected(t, infoT);
  const z = (s) => normal(sim.seed + k * 7919, s, t);
  return { ...env, demandNoise: z('fc:d') * 0.004, costNoise: z('fc:s') * 0.5, confB: env.confB * (1 + z('fc:b') * 0.012), worldDemand: env.worldDemand * (1 + z('fc:w') * 0.008) };
}

const POLICY_LABELS = {
  cashRate: (o, n) => `Cash rate ${n > o ? 'raised' : 'lowered'} from ${o.toFixed(2)}% to ${n.toFixed(2)}%`,
  purchasesAdj: (o, n) => `Government purchases ${n > o ? 'increased' : 'decreased'} by $${Math.abs((n - o) * 2700).toFixed(0)}bn a year`,
  transfersAdj: (o, n) => `Transfer payments ${n > o ? 'increased' : 'decreased'} by $${Math.abs((n - o) * 2700).toFixed(0)}bn a year`,
  incomeTax: (o, n) => `Average income tax rate ${n > o ? 'raised' : 'cut'} from ${(o * 100).toFixed(1)}% to ${(n * 100).toFixed(1)}%`,
  companyTax: (o, n) => `Company tax ${n > o ? 'raised' : 'cut'} to ${(n * 100).toFixed(1)}%`,
  gst: (o, n) => `GST changed to ${(n * 100).toFixed(1)}%`,
  nom: (o, n) => `Net overseas migration target set to ${n.toFixed(0)}k a year`,
  rbaMode: (o, n) => (n === 'auto' ? 'Reserve Bank returned to independent rule-based setting' : 'Player takes direct control of the cash rate'),
};

export function diffPolicy(a, b, path = '') {
  const out = [];
  for (const k of Object.keys(b)) {
    const key = path ? path + '.' + k : k;
    const va = a?.[k], vb = b[k];
    if (vb && typeof vb === 'object' && !Array.isArray(vb)) { out.push(...diffPolicy(va || {}, vb, key)); continue; }
    if (Array.isArray(vb)) { if (JSON.stringify(va) !== JSON.stringify(vb)) out.push({ key, from: va, to: vb, label: `${key} changed` }); continue; }
    if (typeof vb === 'number' ? Math.abs((va ?? 0) - vb) > 1e-9 : va !== vb) {
      const f = POLICY_LABELS[k];
      let label;
      if (f && typeof va === typeof vb) label = f(va, vb);
      else if (key.startsWith('spend.')) { const def = SPENDING_BY_ID[k]; label = `${def ? def.label : k}: $${((va ?? 0) * 2700).toFixed(1)}bn → $${(vb * 2700).toFixed(1)}bn a year`; }
      else if (key.startsWith('lab.')) label = `Hypothetical condition (not a policy): ${k} set to ${(vb * 100).toFixed(1)}%`;
      else label = `${key}: ${fmtV(va)} → ${fmtV(vb)}`;
      out.push({ key, from: va, to: vb, label });
    }
  }
  return out;
}
const fmtV = (v) => (typeof v === 'number' ? (Math.abs(v) < 1 && v !== 0 ? v.toFixed(3) : v.toFixed(2)) : String(v));

export { adCurve, srasCurve, adOutput, srasPrice, inflGap, demandAt };
