// Living Australian Economy: the simulation -> animation signals must be finite, bounded,
// deterministic, and move in the direction of the economics they illustrate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/engine/ext/index.js';
import { Simulation } from '../src/engine/sim.js';
import { signalsFrom, EVENT_ZONES } from '../src/ui/living/signals.js';
import { HOTSPOTS, ZONES, LANES, RAIL, IMG_W, IMG_H } from '../src/ui/living/hotspots.js';
import { EVENT_BY_ID } from '../src/engine/events.js';

const UNIT = ['shipping', 'inbound', 'tradeX', 'tradeM', 'rail', 'industry', 'power', 'construction', 'traffic', 'cityGlow', 'renew', 'gloom', 'haze', 'disruption'];
const SIGNED = ['exportStrength', 'importStrength', 'mining'];

function run(profile, n, extra = {}) {
  const sim = new Simulation({ profile, seed: 7, randomEvents: false, noise: 0, ...extra });
  for (let i = 0; i < n; i++) sim.step();
  return sim;
}
function checkRanges(s, where) {
  for (const k of UNIT) assert.ok(Number.isFinite(s[k]) && s[k] >= 0 && s[k] <= 1, `${where}: ${k}=${s[k]}`);
  for (const k of SIGNED) assert.ok(Number.isFinite(s[k]) && s[k] >= -1 && s[k] <= 1, `${where}: ${k}=${s[k]}`);
  assert.ok(['summer', 'autumn', 'winter', 'spring'].includes(s.season), `${where}: season ${s.season}`);
  assert.ok(Array.isArray(s.warnings));
}

test('signals are finite and in range, every quarter, at both levels and with random shocks', () => {
  for (const profile of ['policymaker', 'commonwealth']) {
    const sim = new Simulation({ profile, seed: 11 });  // the profile's own noise and random events
    checkRanges(signalsFrom(sim), `${profile} t=0`);
    for (let i = 0; i < 60; i++) { sim.step(); checkRanges(signalsFrom(sim), `${profile} t=${sim.state.t}`); }
    assert.equal(signalsFrom(sim).regions, profile === 'commonwealth');
  }
});

test('signals tolerate a bare or partial simulation object', () => {
  checkRanges(signalsFrom({ state: { ind: {}, t: 0 }, history: [] }), 'bare');
  checkRanges(signalsFrom({}), 'empty');
});

test('signals are deterministic and do not mutate the simulation', () => {
  const a = run('commonwealth', 12, { scripted: [{ t: 2, id: 'drought', mag: 1, dur: 6 }] });
  const b = run('commonwealth', 12, { scripted: [{ t: 2, id: 'drought', mag: 1, dur: 6 }] });
  const before = JSON.stringify(a.state.ind);
  const s1 = signalsFrom(a), s2 = signalsFrom(a), s3 = signalsFrom(b);
  assert.deepEqual(s1, s2);
  assert.deepEqual(s1, s3);
  assert.equal(JSON.stringify(a.state.ind), before);
});

test('a stronger export environment raises the shipping and trade signals', () => {
  const base = signalsFrom(run('policymaker', 5));
  const boom = signalsFrom(run('policymaker', 5, { scripted: [{ t: 1, id: 'china_stimulus', mag: 1.3, dur: 10 }, { t: 1, id: 'asia_boom', mag: 1.2, dur: 10 }] }));
  assert.ok(boom.exportStrength > base.exportStrength, `export strength ${boom.exportStrength} vs ${base.exportStrength}`);
  assert.ok(boom.shipping > base.shipping, `shipping ${boom.shipping} vs ${base.shipping}`);
  assert.ok(boom.tradeX > base.tradeX);
  assert.ok(boom.rail > base.rail, 'mining-driven freight rises with a commodity boom');
});

test('shipping disruption thins the ships and raises a port warning', () => {
  const base = signalsFrom(run('policymaker', 6));
  const hit = signalsFrom(run('policymaker', 6, { scripted: [{ t: 1, id: 'shipping_disruption', mag: 1.2, dur: 10 }] }));
  assert.ok(hit.disruption > 0.5);
  assert.ok(hit.shipping < base.shipping, `shipping ${hit.shipping} vs ${base.shipping}`);
  assert.ok(hit.warnings.some((w) => w.id === 'shipping_disruption' && w.zones.includes('containerport')));
});

test('climate shocks raise the haze and place warnings at the farm zones', () => {
  const s = signalsFrom(run('policymaker', 4, { scripted: [{ t: 2, id: 'drought', mag: 1, dur: 8 }] }));
  assert.ok(s.haze > 0.5);
  assert.ok(s.warnings.some((w) => w.id === 'drought' && w.zones.includes('wheatbelt')));
  const calm = signalsFrom(run('policymaker', 4));
  assert.equal(calm.haze, 0);
});

test('a recession greys the scene and dims commercial activity', () => {
  const calm = signalsFrom(run('policymaker', 8));
  const crisis = run('policymaker', 8, { scripted: [{ t: 1, id: 'global_financial_crisis', mag: 1.3, dur: 10 }, { t: 1, id: 'confidence_collapse', mag: 1.4, dur: 6 }] });
  const s = signalsFrom(crisis);
  assert.ok(crisis.state.ind.outputGap < 0);
  assert.ok(s.cityGlow < calm.cityGlow, `glow ${s.cityGlow} vs ${calm.cityGlow}`);
  if (/RECESSION|SLOWDOWN|STAGFLATION/.test(s.condition)) assert.ok(s.gloom > 0);
});

test('calibration data: hotspots, zones and paths are inside the painting and refer to real events', () => {
  assert.ok(HOTSPOTS.length >= 10 && HOTSPOTS.length <= 16);
  const ids = new Set();
  for (const hs of HOTSPOTS) {
    assert.ok(!ids.has(hs.id), 'duplicate ' + hs.id); ids.add(hs.id);
    const [x, y] = hs.pos;
    assert.ok(x > 0 && x < IMG_W && y > 0 && y < IMG_H, hs.id);
    for (const z of hs.zones) assert.ok(ZONES[z], `${hs.id} zone ${z}`);
    assert.ok(hs.metrics.length >= 2);
  }
  for (const [id, z] of Object.entries(ZONES)) assert.ok(!z.hotspot || ids.has(z.hotspot), id);
  for (const [id, zones] of Object.entries(EVENT_ZONES)) {
    assert.ok(EVENT_BY_ID[id], 'unknown event ' + id);
    for (const z of zones) assert.ok(ZONES[z], `${id} -> ${z}`);
  }
  for (const [x, y] of RAIL) assert.ok(x > 0 && x < IMG_W && y > 0 && y < IMG_H);
  for (const l of LANES) assert.ok(l.pts.length >= 2 && ['in', 'out'].includes(l.dir), l.id);
});
