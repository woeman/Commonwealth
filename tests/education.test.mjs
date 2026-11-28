// Educational tests (SPEC section 41): Foundations must teach the conventional
// relationships under its stated assumptions. Controlled scenario: Foundations
// profile, lags 'none', no random events, no noise.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/engine/sim.js';
import { adOutput, srasPrice, adCurve, srasCurve } from '../src/engine/model.js';

const controlled = (extra = {}) => new Simulation({ profile: 'foundations', seed: 1, lags: 'none', randomEvents: false, noise: 0, ...extra });

/** Preview a staged change; return AD at the baseline equilibrium price and the equilibria. */
function previewOf(changes, extra) {
  const sim = controlled(extra);
  sim.stage(changes);
  const pv = sim.preview();
  const P0 = pv.sBase.P;
  return { sim, pv, adBase: adOutput(pv.cBase, P0), adNew: adOutput(pv.cNew, P0), comps: sim.previewComponents(pv) };
}

/** Realised outcome after n quarters: policy branch vs untouched branch. */
function realised(changes, n = 1, extra) {
  const base = controlled(extra);
  const pol = base.clone();
  pol.stage(changes);
  for (let i = 0; i < n; i++) { base.step(); pol.step(); }
  return { base: base.state, pol: pol.state, baseSim: base, polSim: pol };
}

describe('aggregate demand: fiscal policy', () => {
  test('expansionary fiscal policy (more purchases) shifts AD right and raises realised GDP', () => {
    const r = previewOf({ purchasesAdj: 0.01 });
    assert.ok(r.adNew > r.adBase * 1.005, `AD at fixed P: ${r.adBase} -> ${r.adNew}`);
    assert.ok(r.pv.sNew.Y > r.pv.sBase.Y);
    const q = realised({ purchasesAdj: 0.01 });
    assert.ok(q.pol.Y > q.base.Y);
    assert.ok(q.pol.u < q.base.u, 'cyclical unemployment falls');
  });

  test('contractionary fiscal policy (fewer purchases, higher tax) shifts AD left and lowers GDP', () => {
    for (const ch of [{ purchasesAdj: -0.01 }, { incomeTax: 0.26 }]) {
      const r = previewOf(ch);
      assert.ok(r.adNew < r.adBase, `${JSON.stringify(ch)} AD at fixed P`);
      const q = realised(ch);
      assert.ok(q.pol.Y < q.base.Y, `${JSON.stringify(ch)} realised GDP`);
      assert.ok(q.pol.P <= q.base.P, 'less upward pressure on prices');
    }
  });
});

describe('aggregate demand: monetary policy', () => {
  test('expansionary monetary policy (cash-rate cut) raises AD and GDP', () => {
    const sim = controlled();
    const r = previewOf({ cashRate: sim.policy.cashRate - 1 });
    assert.ok(r.adNew > r.adBase, `AD at fixed P: ${r.adBase} -> ${r.adNew}`);
    assert.ok(r.comps.after.C > r.comps.before.C, 'consumption rises');
    assert.ok(r.comps.after.I > r.comps.before.I, 'investment rises');
    const q = realised({ cashRate: sim.policy.cashRate - 1 });
    assert.ok(q.pol.Y > q.base.Y);
  });

  test('contractionary monetary policy (cash-rate rise) lowers AD and GDP', () => {
    const sim = controlled();
    const r = previewOf({ cashRate: sim.policy.cashRate + 1 });
    assert.ok(r.adNew < r.adBase);
    const q = realised({ cashRate: sim.policy.cashRate + 1 });
    assert.ok(q.pol.Y < q.base.Y);
    assert.ok(q.pol.ind.mortgageRate > q.base.ind.mortgageRate, 'mortgage rates follow the cash rate');
  });
});

describe('aggregate supply', () => {
  test('adverse supply shock (higher costs) shifts SRAS up: higher prices, lower output', () => {
    const r = previewOf({ lab: { costs: 0.01 } });
    for (const g of [-3, -1, 0, 1, 3]) assert.ok(srasPrice(r.pv.cNew, g) > srasPrice(r.pv.cBase, g), `SRAS at gap ${g}`);
    assert.ok(Math.abs(r.adNew - r.adBase) < 1e-9 * r.adBase, 'AD itself is not shifted by a cost shock');
    assert.ok(r.pv.sNew.P > r.pv.sBase.P, 'price level rises');
    assert.ok(r.pv.sNew.Y < r.pv.sBase.Y, 'output falls (stagflation)');
  });

  test('scripted energy crisis raises SRAS and the price level and lowers output', () => {
    const base = controlled();
    const shock = controlled({ scripted: [{ t: 2, id: 'energy_crisis', mag: 1, dur: 6 }] });
    for (let i = 0; i < 2; i++) { base.step(); shock.step(); }
    for (const g of [-2, 0, 2]) assert.ok(srasPrice(shock.ctx, g) > srasPrice(base.ctx, g));
    assert.ok(shock.state.P > base.state.P);
    assert.ok(shock.state.Y < base.state.Y);
    assert.ok(shock.state.ind.cpi > base.state.ind.cpi);
    assert.ok(shock.news.some((n) => n.id === 'energy_crisis'), 'the scripted event is announced');
  });

  test('positive productivity raises potential output (LRAS shifts right)', () => {
    const r = previewOf({ lab: { productivity: 0.02 } });
    assert.ok(Math.abs(r.pv.cNew.Ystar / r.pv.cBase.Ystar - 1.02) < 1e-9, 'potential +2%');
    const q = realised({ lab: { productivity: 0.02 } }, 12);
    assert.ok(q.pol.Ystar > q.base.Ystar * 1.015);
    assert.ok(q.pol.Y > q.base.Y, 'actual output follows capacity');
  });

  test('diagram curves: AD slopes down, SRAS slopes up, and they intersect at the solved equilibrium', () => {
    const sim = controlled();
    const pv = sim.preview();
    const ad = adCurve(pv.cBase, 90, 115, 20);
    for (let i = 1; i < ad.length; i++) assert.ok(ad[i].Y < ad[i - 1].Y, 'AD downward sloping');
    const Ys = pv.cBase.Ystar;
    const as = srasCurve(pv.cBase, Ys * 0.95, Ys * 1.05, 20);
    for (let i = 1; i < as.length; i++) assert.ok(as[i].P > as[i - 1].P, 'SRAS upward sloping');
    const { Y, P } = pv.sBase;
    assert.ok(Math.abs(adOutput(pv.cBase, P) - Y) < 1e-6 * Y);
    assert.ok(Math.abs(srasPrice(pv.cBase, (Y / Ys - 1) * 100) - P) < 1e-6 * P);
  });
});

describe('inflation versus the price level', () => {
  test('falling but positive inflation still means a rising price level', () => {
    const sim = controlled({ init: { inflation: 6, unemployment: 4.5, growth: 2.5 }, policy: { cashRate: 8 } });
    let disinflationQuarters = 0;
    let prev = sim.state;
    for (let i = 0; i < 24; i++) {
      sim.step();
      const s = sim.state;
      if (s.ind.cpi < prev.ind.cpi && s.ind.cpi > 0) {
        disinflationQuarters++;
        assert.ok(s.P > sim.history.at(-5).P, `price level higher than a year ago at t=${s.t}`);
      }
      prev = s;
    }
    assert.ok(disinflationQuarters >= 4, `found ${disinflationQuarters} disinflation quarters`);
  });

  test('deflation (negative inflation) is a falling price level', () => {
    const sim = controlled({ init: { inflation: 0.5, unemployment: 8, growth: -2, confHalfLife: 40 }, policy: { cashRate: 9 } });
    let found = false;
    for (let i = 0; i < 40; i++) {
      sim.step();
      if (sim.state.ind.cpi < 0) { found = true; assert.ok(sim.state.P < sim.history.at(-5).P); }
    }
    assert.ok(found, 'a deep demand shortfall eventually produces deflation');
  });
});

describe('transfers versus purchases', () => {
  test('transfers do not change G but raise disposable income and consumption', () => {
    const r = previewOf({ transfersAdj: 0.01 });
    const { before, after } = r.comps;
    assert.ok(Math.abs(after.G - before.G) < 1e-9 * before.G, `G unchanged (${before.G} vs ${after.G})`);
    assert.ok(after.Yd > before.Yd, 'disposable income rises');
    assert.ok(after.C > before.C, 'consumption rises');
    assert.ok(after.TR > before.TR, 'transfer payments rise');
  });

  test('government purchases raise G directly, by the amount purchased', () => {
    const r = previewOf({ purchasesAdj: 0.01 });
    const { before, after } = r.comps;
    assert.ok(Math.abs(after.G - before.G - 0.01 * r.pv.cNew.Ystar) < 1e-9 * before.G);
  });

  test('tax-cut multiplier is smaller than the purchases multiplier (same ex-ante cost)', () => {
    const sim = controlled();
    const pv0 = sim.preview();
    const cost = 0.01 * pv0.cBase.Ystar;
    const dt = cost / (sim.p.sL * pv0.sBase.Y);
    const g = previewOf({ purchasesAdj: 0.01 });
    const t = previewOf({ incomeTax: sim.policy.incomeTax - dt });
    const mG = (g.pv.sNew.Y - g.pv.sBase.Y) / cost;
    const mT = (t.pv.sNew.Y - t.pv.sBase.Y) / cost;
    assert.ok(mT > 0, 'a tax cut is still expansionary');
    assert.ok(mT < mG, `tax multiplier ${mT.toFixed(3)} < purchases multiplier ${mG.toFixed(3)}`);
  });
});

describe('fiscal policy depends on spare capacity', () => {
  test('spending multiplier is larger in a recession than when overheated', () => {
    const mult = (init) => {
      const r = previewOf({ purchasesAdj: 0.01 }, { init });
      return (r.pv.sNew.Y - r.pv.sBase.Y) / (0.01 * r.pv.cNew.Ystar);
    };
    const rec = mult({ growth: -1.5, unemployment: 7.5, inflation: 1.5, confHalfLife: 40 });
    const hot = mult({ growth: 4.5, unemployment: 3.0, inflation: 4.5, confHalfLife: 40 });
    assert.ok(rec > hot + 0.05, `recession multiplier ${rec.toFixed(3)} vs overheated ${hot.toFixed(3)}`);
  });
});

describe('unemployment types', () => {
  test('demand policy changes cyclical unemployment, not the natural rate', () => {
    const q = realised({ purchasesAdj: 0.02 }, 4);
    assert.ok(q.pol.ind.cyclical < q.base.ind.cyclical - 0.3, 'cyclical unemployment falls');
    assert.equal(q.pol.ind.naturalRate, q.base.ind.naturalRate, 'natural rate unchanged');
  });

  test('training programmes lower the natural rate gradually', () => {
    const base = controlled(), tr = base.clone();
    tr.stage({ programmes: { training: 0.005 } });
    const d = [];
    for (let i = 0; i < 40; i++) { base.step(); tr.step(); d.push(base.state.ind.naturalRate - tr.state.ind.naturalRate); }
    assert.ok(d[0] > 0 && d[0] < 0.05, `small first-quarter effect ${d[0]}`);
    assert.ok(d[19] > 4 * d[0], `larger after five years: ${d[19]}`);
    assert.ok(d[39] > d[19], 'still building after ten years');
    assert.ok(d[39] > 0.2, `meaningful long-run fall: ${d[39]}`);
  });
});

describe('institutions and controlled lessons', () => {
  test('the RBA does not move in Foundations unless the player moves it', () => {
    const sim = controlled({ init: { inflation: 5 }, scripted: [{ t: 3, id: 'energy_crisis', mag: 1.3, dur: 8 }] });
    const c0 = sim.policy.cashRate;
    for (let i = 0; i < 40; i++) { sim.step(); assert.equal(sim.state.cash, c0, `cash moved at t=${sim.state.t}`); }
    assert.ok(!sim.log.some((l) => l.type === 'rba'));
    sim.stage({ cashRate: c0 + 1 });
    sim.step();
    assert.equal(sim.state.cash, c0 + 1);
  });

  test('random advanced mechanics stay out of Foundations', () => {
    const sim = new Simulation({ profile: 'foundations', seed: 12345 });
    sim.run(80);
    assert.equal(sim.news.filter((n) => n.kind === 'event').length, 0, 'no unscripted events');
    for (let t = 0; t <= 80; t++) {
      const env = sim.exo.get(t);
      assert.equal(env.demandNoise, 0); assert.equal(env.costNoise, 0);
    }
    assert.equal(sim.state.fsi, 0, 'banking stress switched off in the model');
    assert.deepEqual(sim.state.finance, new Simulation({ profile: 'foundations', seed: 12345 }).state.finance, 'bank balance sheet frozen at baseline');
    assert.equal(sim.state.ind.dwellingPrices, undefined, 'housing indicators not computed');
    assert.equal(sim.state.ind.aud, sim.p.e0, 'exchange rate fixed');
  });
});

// Formerly defect D3 (fixed by the integrator): with finance switched off, ind.fsi must be 0.
test('financial stress indicator reads 0 when banking is switched off', () => {
  const sim = new Simulation({ profile: 'foundations' });
  sim.step();
  assert.equal(sim.state.ind.fsi, 0);
  assert.equal(sim.state.ind.fsi, sim.state.fsi);
});
