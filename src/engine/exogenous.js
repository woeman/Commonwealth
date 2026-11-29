// Exogenous environment: the world outside Australian policy control.
//
// The path of every exogenous driver depends only on (seed, quarter, scenario
// script, profile settings). It never depends on endogenous Australian variables.
// Two branches of the same economy therefore face identical external shocks.

import { uniform, normal } from './rng.js';
import { EVENTS, EVENT_BY_ID, shapeValue } from './events.js';

const KEYS = ['worldDemand', 'commodityDemand', 'commodityPrice', 'energy', 'servicesX', 'confC', 'confB', 'housing', 'migration', 'fertility'];

export class Exogenous {
  /**
   * @param {object} cfg { seed, randomEvents, eventFrequency, noise, scripted: [{t,id,mag,dur}], confShock, confHalfLife, horizon, disabledEvents }
   */
  constructor(cfg) {
    this.cfg = { eventFrequency: 1, noise: 0, randomEvents: false, scripted: [], confShock: 0, confHalfLife: 8, disabledEvents: [], ...cfg };
    this.cache = [];
    this.instances = null;
  }

  /** Pre-generate the schedule of random event instances up to horizon (lazy, deterministic). */
  _schedule(upTo) {
    if (!this.instances) this.instances = [];
    const { seed, randomEvents, eventFrequency, disabledEvents } = this.cfg;
    const start = this._scheduledTo ?? -1;
    for (let t = start + 1; t <= upTo; t++) {
      if (randomEvents && t >= 1) {
        for (const ev of EVENTS) {
          if (disabledEvents.includes(ev.id) || ev.cat === 'scripted-only') continue;
          if (uniform(seed, 'evt:' + ev.id, t) < ev.prob * eventFrequency) {
            // do not stack the same event
            if (this.instances.some((i) => i.id === ev.id && t < i.start + i.dur + 2)) continue;
            const dur = Math.round(ev.dur[0] + uniform(seed, 'dur:' + ev.id, t) * (ev.dur[1] - ev.dur[0]));
            const mag = ev.mag[0] + uniform(seed, 'mag:' + ev.id, t) * (ev.mag[1] - ev.mag[0]);
            this.instances.push({ id: ev.id, start: t, dur: Math.max(1, dur), mag, scripted: false });
          }
        }
      }
    }
    this._scheduledTo = Math.max(start, upTo);
  }

  allInstances(upTo) {
    this._schedule(upTo);
    const scripted = (this.cfg.scripted || []).map((s) => {
      const ev = EVENT_BY_ID[s.id];
      return { id: s.id, start: s.t, dur: s.dur ?? (ev ? Math.round((ev.dur[0] + ev.dur[1]) / 2) : 4), mag: s.mag ?? 1, scripted: true, custom: s.custom, w0: s.w0 };
    });
    return [...scripted, ...this.instances];
  }

  /** Environment at quarter t. */
  get(t) {
    if (t < 0) t = 0;
    if (this.cache[t]) return this.cache[t];
    // compute sequentially (AR processes)
    for (let k = this.cache.length; k <= t; k++) this.cache[k] = this._compute(k, this.cache[k - 1]);
    return this.cache[t];
  }

  /** Expected environment at t given information at t-1 (no new shocks): used by forecasts and previews. */
  expected(t, infoT) {
    const known = this.get(Math.max(0, infoT));
    const env = this._compute(t, known, { knownUpTo: infoT });
    return env;
  }

  _compute(t, prev, opts = {}) {
    const { seed, noise } = this.cfg;
    const knownUpTo = opts.knownUpTo ?? Infinity;
    const ar = prev ? { ...prev.ar } : { w: 0, c: 0, cp: 0, en: 0, cc: 0, cb: 0, inf: 0, r: 0 };
    const useNoise = noise > 0 && t <= knownUpTo;
    const n = (stream, sd) => (useNoise ? normal(seed, stream, t) * sd * noise : 0);
    if (t > knownUpTo) { for (const k of Object.keys(ar)) ar[k] *= 0.9; }
    else {
      ar.w = 0.85 * ar.w + n('ar:w', 0.005);
      ar.c = 0.88 * ar.c + n('ar:c', 0.012);
      ar.cp = 0.9 * ar.cp + n('ar:cp', 0.03);
      ar.en = 0.85 * ar.en + n('ar:en', 0.018);
      ar.cc = 0.7 * ar.cc + n('ar:cc', 0.003);
      ar.cb = 0.7 * ar.cb + n('ar:cb', 0.008);
      ar.inf = 0.8 * ar.inf + n('ar:inf', 0.25);
      ar.r = 0.9 * ar.r + n('ar:r', 0.12);
    }
    const env = {
      t, ar,
      worldDemand: 1 + ar.w, commodityDemand: 1 + ar.c, commodityPrice: Math.exp(ar.cp), energy: Math.exp(ar.en),
      servicesX: 1, confC: 1 + ar.cc, confB: 1 + ar.cb, housing: 1, migration: 1, fertility: 1,
      worldInfl: 2.5 + ar.inf, worldRate: 3.25 + ar.r,
      cost: 0, prod: 0, prodLevel: 0, spread: 0, structuralU: 0, approval: 0,
      demandNoise: useNoise ? normal(seed, 'noise:d', t) * 0.0025 * noise : 0,
      costNoise: useNoise ? normal(seed, 'noise:s', t) * 0.25 * noise : 0,
      sectors: {}, regions: {}, active: [],
    };
    // scenario confidence shock (e.g. the recession scenario) decays geometrically
    if (this.cfg.confShock) {
      const decay = Math.pow(0.5, t / Math.max(1, this.cfg.confHalfLife));
      env.confC += this.cfg.confShock * 0.45 * decay;
      env.confB += this.cfg.confShock * 1.6 * decay;
    }
    // events
    const instances = this.allInstances(Math.min(t, knownUpTo));
    for (const inst of instances) {
      if (inst.start > t) continue;
      if (inst.start > knownUpTo) continue;
      const ev = inst.custom || EVENT_BY_ID[inst.id];
      if (!ev) continue;
      const elapsed = t - inst.start;
      const after = elapsed - inst.dur + 1;
      const phase = Math.min(1, elapsed / Math.max(1, inst.dur));
      const sv = shapeValue(ev.shape, phase, after > 0 ? after : 0);
      if (ev.effects.prod) env.prodLevel += ev.effects.prod * inst.mag * Math.min(1, (elapsed + 1) / inst.dur);
      if (sv <= 1e-4) continue;
      // w0 (optional): weight of the first quarter, for a shock that began part-way through it
      const m = inst.mag * sv * (elapsed === 0 && inst.w0 !== undefined ? inst.w0 : 1);
      if (after <= 0) env.active.push({ id: inst.id, title: ev.title, start: inst.start, dur: inst.dur, mag: inst.mag, scripted: inst.scripted, started: elapsed === 0 });
      const e = ev.effects;
      for (const k of KEYS) if (e[k]) env[k] *= 1 + e[k] * m;
      if (e.cost) env.cost += e.cost * m * (ev.shape === 'persistent' ? (after > 0 ? 0 : 1) : 1);
      if (e.spread) env.spread += e.spread * m;
      if (e.supplyLoss) env.supplyLoss = (env.supplyLoss || 0) + e.supplyLoss * m;   // read only when profile.subgameFeedback is on
      if (e.worldRate) env.worldRate += e.worldRate * m;
      if (e.worldInfl) env.worldInfl += e.worldInfl * m;
      if (e.structuralU) env.structuralU += (e.structuralU * inst.mag) / inst.dur * (after <= 0 ? 1 : 0);
      if (e.approval && elapsed === 0) env.approval += e.approval * inst.mag;
      if (e.sectors) for (const [s, v] of Object.entries(e.sectors)) env.sectors[s] = (env.sectors[s] || 0) + v * m;
      if (e.regions) for (const [s, v] of Object.entries(e.regions)) env.regions[s] = (env.regions[s] || 0) + v * m;
    }
    return env;
  }

  /**
   * Add a scripted event while the game is running (the scenario script could otherwise only be set at
   * the start). inst: { t, id, mag, dur, custom, w0 }. Quarters from inst.t onward are recomputed; the
   * AR drivers are counter-based, so everything else about those quarters is unchanged.
   */
  inject(inst) {
    this.cfg.scripted = [...(this.cfg.scripted || []), inst];
    const from = Math.max(0, inst.t | 0);
    if (this.cache.length > from) this.cache.length = from;
    return inst;
  }

  /** Events that begin exactly in quarter t (for news). */
  startingAt(t) { return this.get(t).active.filter((a) => a.started); }
}

export { KEYS as EXO_KEYS };
