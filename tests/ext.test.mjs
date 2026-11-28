import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/engine/ext/index.js';
import { proposeBill } from '../src/engine/ext/politics.js';
import { Simulation } from '../src/engine/sim.js';
import { STATES, STATE_INDUSTRY_GVA, STATE_INDUSTRY_EMP, LOCATION_GVA } from '../src/data/states.js';
import { INDUSTRIES, INDUSTRY_IDS } from '../src/data/industries.js';
import { STATE_IDS as GEO_CHECK } from '../src/data/states.js';
import { AUS_PATHS } from '../src/data/geo-australia.js';
import { ADVISERS, adviserBriefing } from '../src/content/advisers.js';
import { PHILOSOPHIES, applyPhilosophy } from '../src/content/philosophies.js';
import { defaultPolicy } from '../src/engine/policies.js';

const REL = 1e-6;
const close = (a, b, msg) => assert.ok(Math.abs(a - b) <= REL * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`);

test('data: ids, shares and RAS matrix margins', () => {
  assert.deepEqual([...GEO_CHECK].sort(), Object.keys(AUS_PATHS).sort());
  assert.equal(INDUSTRIES.length, 19);
  for (const id of ['AGR', 'MIN', 'MAN', 'EGW', 'CON', 'WHO', 'RET', 'ACC', 'TRN', 'INF', 'FIN', 'RHR', 'PRO', 'ADM', 'PUB', 'EDU', 'HEA', 'ART', 'OTH']) assert.ok(INDUSTRY_IDS.includes(id), id);
  close(INDUSTRIES.reduce((a, i) => a + i.gva, 0), 1, 'gva shares');
  close(INDUSTRIES.reduce((a, i) => a + i.emp, 0), 1, 'emp shares');
  for (const ind of INDUSTRIES) close(Object.values(ind.fd).reduce((a, b) => a + b, 0), 1, ind.id + ' fd');
  STATES.forEach((s, k) => close(STATE_INDUSTRY_GVA[k].reduce((a, b) => a + b, 0), s.gspShare, s.id + ' row'));
  INDUSTRIES.forEach((ind, j) => {
    close(STATE_INDUSTRY_GVA.reduce((a, r) => a + r[j], 0), ind.gva, ind.id + ' col');
    close(STATE_INDUSTRY_EMP.reduce((a, r) => a + r[j], 0), ind.emp, ind.id + ' emp col');
    close(LOCATION_GVA.reduce((a, r) => a + r[j], 0), 1, ind.id + ' location');
  });
  assert.equal(STATES.reduce((a, s) => a + s.houseSeats, 0), 150);
  assert.equal(STATES.reduce((a, s) => a + s.senators, 0), 76);
});

function checkReconciliation(s) {
  const R = s.regions, H = s.households;
  const st = Object.values(R.states), ins = Object.values(R.industries);
  close(st.reduce((a, x) => a + x.gsp, 0) / 4, s.Y, 'sum GSP = Y');
  close(ins.reduce((a, x) => a + x.va, 0) / 4, s.Y, 'sum industry VA = Y');
  close(ins.reduce((a, x) => a + x.emp, 0), s.emp, 'sum industry emp = emp');
  close(st.reduce((a, x) => a + x.emp, 0), s.emp, 'sum state emp = emp');
  close(st.reduce((a, x) => a + x.lf, 0), s.LF, 'sum state LF = LF');
  close(st.reduce((a, x) => a + x.pop, 0), s.pop, 'sum state pop = pop');
  close(st.reduce((a, x) => a + x.lf * x.u, 0) / s.LF, s.u, 'LF-weighted state u = u');
  assert.ok(R.residual < REL, 'regions residual ' + R.residual);
  close(H.bins.reduce((a, b) => a + b.yd, 0) / 4, s.Yd, 'household Yd = Yd');
  assert.ok(Math.abs(H.residual) < REL, 'household residual ' + H.residual);
  close(H.bins.reduce((a, b) => a + b.consumption, 0) / 4, s.C, 'household C = C');
}

test('reconciliation of states, industries and households to national totals', () => {
  const sim = new Simulation({ profile: 'commonwealth', seed: 1 });
  checkReconciliation(sim.state);
  for (let i = 0; i < 24; i++) { sim.step(); checkReconciliation(sim.state); }
});

test('200-quarter commonwealth run: finite, sensible Gini and state unemployment, fast', () => {
  const sim = new Simulation({ profile: 'commonwealth', seed: 1 });
  const t0 = performance.now();
  for (let i = 0; i < 200; i++) {
    sim.step();
    const s = sim.state, ind = s.ind;
    for (const k of ['gini', 'wealthGini', 'poverty', 'top10share', 'miningShare', 'manufacturingShare', 'regionalDispersion', 'approval']) assert.ok(Number.isFinite(ind[k]), `${k} at t=${s.t}`);
    assert.ok(ind.gini > 0.25 && ind.gini < 0.45, 'gini ' + ind.gini);
    for (const [id, st] of Object.entries(s.regions.states)) {
      assert.ok(Number.isFinite(st.u) && st.u > 0 && st.u < 25, `${id} unemployment ${st.u} at t=${s.t}`);
      assert.ok(st.pop > 0 && Number.isFinite(st.dwellingPrice));
    }
    assert.ok(Number.isFinite(s.hhMpcShift) && Math.abs(s.hhMpcShift) <= 0.01);
  }
  const ms = (performance.now() - t0) / 200;
  assert.ok(ms < 4, `quarter took ${ms.toFixed(2)} ms`);
  checkReconciliation(sim.state);
  // save / load keeps the extension state usable
  const sim2 = Simulation.deserialize(JSON.parse(JSON.stringify(sim.serialize())));
  sim2.step();
  checkReconciliation(sim2.state);
});

test('election cycle: elections every 12 quarters with consistent seats', () => {
  const sim = new Simulation({ profile: 'commonwealth', seed: 7 });
  sim.run(80);
  const P = sim.state.politics;
  assert.ok(P.elections.length >= 6, 'elections ' + P.elections.length);
  for (let i = 1; i < P.elections.length; i++) assert.equal(P.elections[i].t - P.elections[i - 1].t, 12);
  for (const e of P.elections) {
    assert.equal(e.house.gov + e.house.opp + e.house.cross, 150);
    assert.equal(e.senate.gov + e.senate.opp + e.senate.left + e.senate.other, 76);
    assert.ok(e.tpp > 25 && e.tpp < 75);
  }
  assert.ok(P.approval > 0 && P.approval < 100);
  // politics off: no elections, bills pass
  const off = new Simulation({ profile: 'commonwealth', seed: 7, politicsOff: true });
  proposeBill(off, { id: 'ng', title: 'Abolish negative gearing', changes: { negativeGearing: false } });
  off.run(30);
  assert.equal(off.state.politics.elections.length, 0);
  assert.equal(off.state.politics.resolved[0].outcome, 'passed');
  assert.equal(off.policy.negativeGearing, false);
});

test('senate bills resolve deterministically', () => {
  const run = () => {
    const sim = new Simulation({ profile: 'commonwealth', seed: 3 });
    sim.run(2);
    const rec = proposeBill(sim, { id: 'cotax', title: 'Company tax cut', changes: { companyTax: 0.25 } });
    assert.ok(rec.odds.pPass > 0 && rec.odds.pPass < 1);
    sim.run(2);
    return sim.state.politics.resolved.find((r) => r.id === 'cotax');
  };
  const a = run(), b = run();
  assert.ok(['passed', 'amended', 'rejected'].includes(a.outcome));
  assert.deepEqual(a, b);
});

test('adviser briefings disagree in a recession', () => {
  assert.ok(ADVISERS.length >= 12);
  const sim = new Simulation({ profile: 'commonwealth', seed: 2, randomEvents: false, init: { growth: -1.5, unemployment: 7.5, inflation: 1.8, confHalfLife: 12 } });
  sim.run(2);
  const b = adviserBriefing(sim);
  assert.equal(b.phase, 'recession');
  assert.equal(b.advisers.length, ADVISERS.length);
  for (const a of b.advisers) for (const k of ['diagnosis', 'recommendation', 'concern', 'caveat']) assert.ok(typeof a[k] === 'string' && a[k].length > 20, a.id + ' ' + k);
  assert.ok(b.splits.fiscal.expand.length >= 2 && b.splits.fiscal.consolidate.length >= 1, 'fiscal disagreement');
  assert.ok(b.disagreement.fiscal > 0.3);
  assert.equal(new Set(b.advisers.map((a) => a.recommendation)).size, b.advisers.length);
  // boom: a different configuration of views
  const boom = new Simulation({ profile: 'commonwealth', seed: 2, randomEvents: false, init: { growth: 4.5, unemployment: 3.3, inflation: 4.2, confHalfLife: 12 } });
  boom.run(2);
  const bb = adviserBriefing(boom);
  assert.notEqual(bb.phase, 'recession');
  assert.ok(bb.splits.monetary.tighten.length >= 2);
});

test('every philosophy package applies without errors and scores', () => {
  const keys = new Set(Object.keys(defaultPolicy()));
  for (const ph of PHILOSOPHIES) {
    for (const k of Object.keys(ph.policy)) assert.ok(keys.has(k), `${ph.id}: unknown policy key ${k}`);
    assert.ok(ph.caveat.includes('does not reproduce'));
    const sim = new Simulation({ profile: 'commonwealth', seed: 11 });
    applyPhilosophy(sim, ph.id);
    sim.run(40);
    const s = sim.state;
    for (const k of ['realGDP', 'cpi', 'unemployment', 'gini', 'debtGDP']) assert.ok(Number.isFinite(s.ind[k]), `${ph.id} ${k}`);
    checkReconciliation(s);
    const sc = ph.score(sim.history);
    assert.ok(Number.isFinite(sc.total) && sc.total >= 0 && sc.total <= 100, `${ph.id} score ${sc.total}`);
  }
});
