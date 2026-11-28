// v0.3 living world: persistent development, activity, climate, transmission and quality settings.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/engine/ext/index.js';
import { Simulation } from '../src/engine/sim.js';
import { buildTimeline, timelineFor, frameAt, siteStates, summarise, signature, compareFrames, STAGES, FAMILY_ORDER } from '../src/world/development.js';
import { activityFor, activityAt, classifyClimate } from '../src/world/activity.js';
import { SITES } from '../src/world/sites.js';
import { SPRITES, spriteForSite } from '../src/assets/sprites.js';
import { levelsFrom } from '../src/ui/living/world/renderer.js';
import { visualPrefs, QUALITY_LEVELS } from '../src/ui/living/world/quality.js';
import { chainForEntry, decisionEffect } from '../src/ui/living/transmission.js';

function run(sc, n, path = []) {
  const sim = new Simulation(sc);
  const P = new Map(path);
  for (let i = 0; i < n; i++) { if (P.has(sim.state.t)) sim.stage(P.get(sim.state.t)); sim.step(); }
  return sim;
}
const last = (sim) => frameAt(timelineFor(sim));
const lvl = (sim, fam) => last(sim).fam[fam].level;
const built = (sim, fam) => summarise(last(sim))[fam].built;

test('equivalent histories give identical worlds (determinism)', () => {
  const a = run({ profile: 'commonwealth', seed: 7 }, 40, [[1, { spend: { infrastructure: 0.02 } }]]);
  const b = run({ profile: 'commonwealth', seed: 7 }, 40, [[1, { spend: { infrastructure: 0.02 } }]]);
  assert.equal(signature(last(a)), signature(last(b)));
  // incremental timeline equals a full rebuild
  assert.equal(signature(last(a)), signature(frameAt(buildTimeline(a.history))));
});

test('the world survives save and load', () => {
  const sim = run({ profile: 'commonwealth', seed: 11 }, 36, [[2, { rbaMode: 'manual', cashRate: 2 }]]);
  const back = Simulation.deserialize(sim.serialize());
  assert.equal(signature(last(back)), signature(last(sim)));
  // and keeps developing identically after loading
  sim.step(); back.step();
  assert.equal(signature(last(back)), signature(last(sim)));
});

test('a v0.2 save without the new stock indicators still reconstructs a world', () => {
  const sim = run({ profile: 'commonwealth', seed: 3 }, 30);
  const strip = sim.history.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !/^(privateCapital|publicCapital|emissionsIntensity|va[A-Z]{3}|u[A-Z]{2,3}|pop[A-Z]{2,3})$/.test(k))));
  const tl = buildTimeline(strip);
  const f = frameAt(tl);
  assert.ok(f, 'frame');
  assert.equal(f.src.public, 'investment');
  for (const fam of FAMILY_ORDER) assert.ok(Number.isFinite(f.fam[fam].level), fam);
  assert.equal(f.regionSource, 'fixed weights');
});

test('staged (unimplemented) policy does not change the world', () => {
  const sim = run({ profile: 'commonwealth', seed: 5 }, 20);
  const before = signature(last(sim));
  sim.stage({ spend: { infrastructure: 0.05 }, rbaMode: 'manual', cashRate: 0.5 });
  sim.preview?.();
  assert.equal(signature(last(sim)), before);
});

test('a past frame equals the world of a simulation stopped at that quarter', () => {
  const long = run({ profile: 'commonwealth', seed: 9 }, 40);
  const short = run({ profile: 'commonwealth', seed: 9 }, 20);
  const t = short.history.filter((e) => !e.synthetic).at(-1).t;
  assert.equal(signature(frameAt(timelineFor(long), t)), signature(last(short)));
});

test('high public investment builds more public assets than a baseline', () => {
  const base = run({ profile: 'commonwealth', seed: 5 }, 60);
  const infra = run({ profile: 'commonwealth', seed: 5 }, 60, [[1, { spend: { infrastructure: 0.02 } }]]);
  assert.ok(lvl(infra, 'public') > lvl(base, 'public'));
  assert.ok(built(infra, 'public') >= built(base, 'public'));
  assert.equal(last(infra).src.public, 'stock');
});

test('easing builds more housing than tightening; tightening stalls sites', () => {
  const ease = run({ profile: 'commonwealth', seed: 42 }, 32, [[1, { rbaMode: 'manual', cashRate: 1.5 }]]);
  const tight = run({ profile: 'commonwealth', seed: 42 }, 32, [[1, { rbaMode: 'manual', cashRate: 7 }]]);
  assert.ok(lvl(ease, 'residential') > lvl(tight, 'residential'));
  const st = siteStates(last(tight));
  const fe = last(tight).fam;
  const stalledFams = FAMILY_ORDER.filter((f) => fe[f].stalledFor >= 2);
  assert.ok(stalledFams.length > 0 || st.some((s) => s.stalled || s.idle), 'tightening leaves stalled or idle capacity');
});

test('a commodity boom and a collapse diverge in mining', () => {
  const boom = run({ profile: 'commonwealth', seed: 9, randomEvents: false, scripted: [{ t: 2, id: 'china_stimulus', mag: 1.3, dur: 16 }] }, 40);
  const bust = run({ profile: 'commonwealth', seed: 9, randomEvents: false, scripted: [{ t: 2, id: 'commodity_collapse', mag: 1.3, dur: 16 }] }, 40);
  assert.ok(lvl(boom, 'mining') > lvl(bust, 'mining'));
  const aB = activityFor(boom, boom.history.filter((e) => !e.synthetic)[10].t), aC = activityFor(bust, bust.history.filter((e) => !e.synthetic)[10].t);
  assert.ok(aB.mining > aC.mining);
});

test('a carbon price builds renewables', () => {
  const base = run({ profile: 'commonwealth', seed: 7 }, 60);
  const carbon = run({ profile: 'commonwealth', seed: 7 }, 60, [[1, { carbonPrice: 60 }]]);
  assert.ok(lvl(carbon, 'renewables') > lvl(base, 'renewables'));
});

test('site stages are valid, private and public funding are distinguished', () => {
  const sim = run({ profile: 'commonwealth', seed: 7 }, 40, [[1, { spend: { infrastructure: 0.02 } }]]);
  const st = siteStates(last(sim));
  assert.ok(st.length > 0);
  for (const s of st) {
    assert.ok(STAGES.includes(s.stage), s.stage);
    assert.ok(s.progress >= 0 && s.progress <= 1);
    assert.ok(['private', 'public', 'mixed'].includes(s.funding), s.family + ' ' + s.funding);
  }
  assert.ok(st.some((s) => s.family === 'public' && s.funding === 'public'));
  assert.ok(compareFrames(frameAt(timelineFor(sim), 1), last(sim)).every((r) => Number.isFinite(r.change)));
});

test('every site kind has a registered sprite', () => {
  for (const [fam, list] of Object.entries(SITES)) for (const s of list) {
    if (s.path) continue;
    const id = spriteForSite(fam, s.kind);
    assert.ok(id && SPRITES[id], `${fam}/${s.kind}`);
  }
});

test('activity readings stay in range and weather comes only from shocks', () => {
  const sim = run({ profile: 'commonwealth', seed: 9, randomEvents: false, scripted: [{ t: 2, id: 'drought', mag: 1, dur: 6 }] }, 12);
  const recs = sim.history.filter((e) => !e.synthetic);
  for (const r of recs) {
    const a = activityFor(sim, r.t);
    for (const k of ['mining', 'agriculture', 'manufacturing', 'housing', 'publicWorks', 'retail', 'ports', 'tourism', 'energy', 'credit', 'stress', 'costs', 'demand']) assert.ok(a[k] >= 0 && a[k] <= 1, k);
  }
  const during = activityFor(sim, recs.find((r) => r.t === 4).t);
  assert.ok(during.environment.drought > 0, 'drought shows while scripted');
  // a deep recession with no weather shock never produces weather
  const r = { ...recs[0], condition: 'RECESSION', outputGap: -4 };
  const a = activityAt([recs[0], r], 1, []);
  assert.deepEqual(Object.values(a.environment), [0, 0, 0, 0, 0]);
});

test('climate: stagflation is distinct from recession', () => {
  const env = { drought: 0, bushfire: 0, cyclone: 0, flood: 0, heatwave: 0 };
  const base = { stress: 0.1, costs: 0.2, demand: 0.5, mining: 0.5, exportsShips: 0.5, housing: 0.5, credit: 0.5, disruption: 0, environment: env };
  assert.equal(classifyClimate({ condition: 'RECESSION' }, { ...base, demand: 0.2 }).kind, 'recession');
  assert.equal(classifyClimate({ condition: 'STAGFLATION' }, { ...base, costs: 0.6, demand: 0.3 }).kind, 'stagflation');
  assert.equal(classifyClimate({}, { ...base, costs: 0.6, demand: 0.3 }).kind, 'stagflation');
  assert.equal(classifyClimate({}, { ...base, stress: 0.7 }).kind, 'financial');
  assert.equal(classifyClimate({ commodityPrices: 130 }, { ...base, mining: 0.8 }).kind, 'commodityBoom');
});

test('renderer levels are bounded', () => {
  const sim = run({ profile: 'commonwealth', seed: 7 }, 12);
  const L = levelsFrom(activityFor(sim), last(sim));
  for (const [k, v] of Object.entries(L)) if (typeof v === 'number') assert.ok(Number.isFinite(v) && v >= 0 && v <= 1.5, k + '=' + v);
});

test('transmission view: chains and model forecasts for an implemented decision', () => {
  const sim = run({ profile: 'commonwealth', seed: 4 }, 6);
  sim.stage({ rbaMode: 'manual', cashRate: 2.1 });
  sim.step();
  const entry = sim.policyHistory.at(-1);
  assert.ok(entry && entry.changes.length);
  const chain = chainForEntry(entry);
  assert.ok(chain?.chain && chain.chain.steps.length >= 3);
  assert.equal(chain.dir, 'down');
  const eff = decisionEffect(sim, entry, 4);
  assert.ok(eff && eff.keep && eff.revert, 'forecast with and without the decision');
  // forecasting must not change the live simulation
  assert.equal(sim.history.length, run({ profile: 'commonwealth', seed: 4 }, 7).history.length);
});

test('quality presets and reduced motion', () => {
  assert.deepEqual(QUALITY_LEVELS.map((q) => q.id ?? q), ['static', 'low', 'medium', 'high', 'ultra']);
  const st = visualPrefs({ visual: { quality: 'static' } });
  assert.equal(st.fps === 0 || st.still, true);
  const rm = visualPrefs({ reducedMotion: true });
  assert.equal(rm.cinematic, false);
});
