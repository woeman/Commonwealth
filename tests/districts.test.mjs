// Districts: the pure mapping from the simulation to scene parameters must be bounded, deterministic,
// move in the direction of the economics it illustrates, and reconstruct past quarters exactly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import '../src/engine/ext/index.js';
import { Simulation } from '../src/engine/sim.js';
import { sceneParams, sceneFromData, recordAt, shocksAt, DISTRICT_IDS, SOURCE } from '../src/ui/living/districts/model.js';
import { DISTRICT_FOR_HOTSPOT } from '../src/ui/living/districts/index.js';
import { buildScene } from '../src/ui/living/districts/scenes.js';
import { HOTSPOTS } from '../src/ui/living/hotspots.js';
import { timelineFor, frameAt } from '../src/world/development.js';

function run(profile, n, scripted = [], seed = 7) {
  const sim = new Simulation({ profile, seed, scripted, randomEvents: false, noise: 0 });
  for (let i = 0; i < n; i++) sim.step();
  return sim;
}
const SOURCES = new Set(Object.values(SOURCE));
const RANGES = {
  suburb: { houses: [26, 54], density: [0, 1], cranes: [0, 3], leaseBoards: [0, 12], cars: [3, 18], stress: [0, 1] },
  cbd: { towers: [6, 10], lit: [0.12, 0.92], stress: [0, 1], people: [3, 22], queue: [0, 6], creditWarmth: [0, 1] },
  industrial: { sheds: [5, 8], busy: [0, 1], busySheds: [0, 8], trucks: [0, 8], util: [0.4, 1.3] },
  mine: { benches: [4, 7], strength: [-1, 1], util: [0.4, 1.3], idleShare: [0, 1], trucksActive: [0, 7], wagons: [6, 18], stockpile: [0.3, 1] },
  port: { cranes: [3, 5], disruption: [0, 1], traffic: [0, 1], shipsBerthed: [1, 3], shipsWaiting: [0, 3], cranesWorking: [0, 5], importStacks: [0.1, 1], exportStacks: [0.1, 1], trucks: [1, 9] },
  farm: { dry: [0, 1], burnt: [0, 1], output: [0.4, 1.3], silos: [2, 6], harvesters: [0, 3], modern: [0, 1], pivots: [0, 3], herd: [3, 18] },
};
function checkParams(p, where) {
  for (const [k, [a, b]] of Object.entries(RANGES[p.id])) {
    const v = p.scene[k];
    assert.ok(Number.isFinite(v) && v >= a - 1e-9 && v <= b + 1e-9, `${where} ${p.id}.${k}=${v}`);
  }
  assert.ok(p.figures.length >= 4 && p.figures.length <= 6, `${where} ${p.id}: ${p.figures.length} figures`);
  for (const f of p.figures) {
    assert.ok(SOURCES.has(f.source), `${where} ${p.id}: source ${f.source}`);
    assert.ok(typeof f.value === 'string' && f.value && f.value !== '—', `${where} ${p.id}: ${f.label} value`);
  }
  assert.ok(p.explain && p.description && p.dept, `${where} ${p.id}: text`);
  assert.ok(!/\bcolor\b|\bcenter\b|\bpolicy-maker\b/i.test(p.explain + p.description), 'Australian spelling');
}

test('every listed hotspot maps to a real district', () => {
  const ids = new Set(HOTSPOTS.map((h) => h.id));
  for (const [hs, d] of Object.entries(DISTRICT_FOR_HOTSPOT)) {
    assert.ok(ids.has(hs), `hotspot ${hs}`);
    assert.ok(DISTRICT_IDS.includes(d), `district ${d}`);
  }
  for (const hs of ['suburbs', 'cbd', 'manufacturing', 'mine', 'containerport', 'oreport', 'wheatbelt', 'pastoral']) assert.ok(DISTRICT_FOR_HOTSPOT[hs]);
});

test('scene parameters are finite and in range, every quarter, at both levels and with random shocks', () => {
  for (const profile of ['policymaker', 'commonwealth']) {
    const sim = new Simulation({ profile, seed: 13 });
    for (let i = 0; i < 40; i++) {
      sim.step();
      if (i % 3) continue;
      for (const id of DISTRICT_IDS) checkParams(sceneParams(sim, id), `${profile} t=${sim.state.t}`);
    }
  }
});

test('deterministic: equivalent simulations and repeated calls give identical parameters and scenes', () => {
  const a = run('commonwealth', 10, [{ t: 2, id: 'drought', mag: 1, dur: 6 }]);
  const b = run('commonwealth', 10, [{ t: 2, id: 'drought', mag: 1, dur: 6 }]);
  for (const id of DISTRICT_IDS) {
    assert.deepEqual(sceneParams(a, id), sceneParams(b, id), id);
    assert.deepEqual(sceneParams(a, id), sceneParams(a, id), id);
    const pal = { navy900: '#08111d', navy800: '#0d1a2a', navy700: '#13243a', navy600: '#1b304b', teal700: '#0b3f4a', teal500: '#17707a', teal300: '#5fb0ad', euc700: '#3e5a44', euc500: '#6e8f6c', euc300: '#a9c09a', gold700: '#8a6a2c', gold500: '#c49a4c', gold300: '#e6cb8b', gold100: '#f6e8c2', sand500: '#d4b48a', sand300: '#e8d3b0', ochre700: '#8e3d1d', ochre500: '#c0602f', ochre300: '#e39461', ivory: '#f6efdc', parch: '#ebdfc3', parch2: '#dfcfa9', ink: '#1a1d24', apra: '#b29bd0', sky: '#a9cfc8', jacaranda: '#a088c8', hivis: '#e4a874' };
    const s1 = buildScene(sceneParams(a, id), pal), s2 = buildScene(sceneParams(b, id), pal);
    assert.equal(s1.items.length, s2.items.length, `${id} items`);
    assert.deepEqual(s1.items.map((x) => x.k), s2.items.map((x) => x.k), `${id} layout`);
  }
});

test('no Math.random in the district modules', () => {
  const dir = new URL('../src/ui/living/districts/', import.meta.url);
  for (const f of readdirSync(dir)) assert.ok(!/Math\.random/.test(readFileSync(new URL(f, dir), 'utf8')), f);
});

test('higher rental vacancy puts up more "for lease" boards', () => {
  const sim = run('policymaker', 8);
  const base = { history: sim.history, profileId: 'policymaker', shocks: [], frame: frameAt(timelineFor(sim)) };
  const hi = sim.history.map((r) => (r === recordAt(sim.history) ? { ...r, vacancyRate: r.vacancyRate + 2.5 } : r));
  const p0 = sceneFromData(base, 'suburb'), p1 = sceneFromData({ ...base, history: hi }, 'suburb');
  assert.ok(p1.scene.leaseBoards > p0.scene.leaseBoards, `${p0.scene.leaseBoards} -> ${p1.scene.leaseBoards}`);
});

test('drought and bushfire shocks brown the crops; policy and recession do not', () => {
  const calm = run('commonwealth', 8);
  const dry = run('commonwealth', 8, [{ t: 3, id: 'drought', mag: 1, dur: 10 }]);
  const fire = run('commonwealth', 8, [{ t: 3, id: 'bushfires', mag: 1, dur: 10 }]);
  const slump = run('commonwealth', 8, [{ t: 3, id: 'global_recession', mag: 1.2, dur: 10 }]);
  const tight = new Simulation({ profile: 'commonwealth', seed: 7, randomEvents: false, noise: 0 });
  for (let i = 0; i < 8; i++) { if (i === 1 && tight.stage) { try { tight.stage({ ...tight.policy, cash: tight.policy.cash + 3 }); } catch { /* optional */ } } tight.step(); }
  const d = (s, v) => sceneParams(s, 'farm', undefined, v).scene.dry;
  assert.equal(d(calm), 0);
  assert.ok(d(dry) > 0.5, `drought dry=${d(dry)}`);
  assert.ok(d(fire) > 0.5 && sceneParams(fire, 'farm').scene.burnt > 0, 'fire');
  assert.equal(d(slump), 0, 'recession must not brown the crops');
  assert.equal(d(tight), 0, 'policy must not brown the crops');
  assert.ok(d(dry, 'pastoral') > 0.5 && sceneParams(dry, 'farm', undefined, 'pastoral').scene.herd < sceneParams(calm, 'farm', undefined, 'pastoral').scene.herd, 'drought thins the herd');
});

test('recession means fewer trucks and busy sheds, and dimmer towers', () => {
  for (const profile of ['policymaker', 'commonwealth']) {
    const calm = run(profile, 7);
    const slump = run(profile, 7, [{ t: 2, id: 'global_recession', mag: 1.3, dur: 10 }]);
    const a = sceneParams(calm, 'industrial').scene, b = sceneParams(slump, 'industrial').scene;
    assert.ok(b.trucks < a.trucks, `${profile} trucks ${a.trucks} -> ${b.trucks}`);
    assert.ok(b.busy < a.busy, `${profile} busy ${a.busy} -> ${b.busy}`);
    assert.ok(sceneParams(slump, 'cbd').scene.lit < sceneParams(calm, 'cbd').scene.lit, `${profile} lit`);
  }
});

test('shipping disruption thins port traffic and leaves ships waiting', () => {
  const calm = run('commonwealth', 6);
  const hit = run('commonwealth', 6, [{ t: 2, id: 'shipping_disruption', mag: 1, dur: 10 }]);
  const a = sceneParams(calm, 'port').scene, b = sceneParams(hit, 'port').scene;
  assert.ok(b.traffic < a.traffic && b.shipsWaiting > a.shipsWaiting && b.trucks <= a.trucks);
});

test('playback at quarter t gives the same parameters as a simulation stopped at t', () => {
  for (const profile of ['policymaker', 'commonwealth']) {
    const ev = [{ t: 2, id: 'drought', mag: 1, dur: 3 }, { t: 3, id: 'shipping_disruption', mag: 1, dur: 2 }];
    const long = run(profile, 14, ev), short = run(profile, 5, ev);
    for (const id of DISTRICT_IDS) {
      for (const v of [undefined, id === 'port' ? 'bulk' : id === 'farm' ? 'pastoral' : undefined]) {
        assert.deepEqual(sceneParams(long, id, 5, v), sceneParams(short, id, undefined, v), `${profile} ${id} ${v || ''}`);
      }
    }
    // the shock that was active then is shown then, and not now
    assert.ok(sceneParams(long, 'farm', 3).scene.dry > 0);
    assert.equal(sceneParams(long, 'farm').scene.dry, 0);
    assert.equal(shocksAt(long, 14).some((s) => s.id === 'drought'), false);
  }
});

test('Policymaker level uses labelled national proxies; Commonwealth shows synthetic industry data', () => {
  const pm = run('policymaker', 8), cw = run('commonwealth', 8);
  for (const id of ['industrial', 'mine', 'farm']) {
    const a = sceneParams(pm, id), b = sceneParams(cw, id);
    assert.ok(a.proxy && a.proxyNote && a.figures.some((f) => f.source === SOURCE.proxy), `${id} pm proxy`);
    assert.ok(!a.figures.some((f) => f.source === SOURCE.industry), `${id} pm has no industry figures`);
    assert.ok(!b.proxy && b.figures.some((f) => f.source === SOURCE.industry), `${id} cw industry`);
  }
  // indicators above the player's level are not shown (energy price is Commonwealth-only)
  assert.ok(!sceneParams(pm, 'industrial').figures.some((f) => f.id === 'energyPrice'));
  assert.equal(sceneParams(pm, 'industrial').scene.costPressure, null);
  assert.ok(sceneParams(cw, 'industrial').figures.some((f) => f.id === 'energyPrice'));
});
