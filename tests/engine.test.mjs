// Engine accounting, consistency, reproducibility and persistence tests.
// Run with: node --test tests/
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/engine/sim.js';

const PROFILES = ['foundations', 'policymaker', 'commonwealth'];
const rel = (a, b) => Math.abs(a - b) / Math.max(1e-9, Math.abs(b));

function run(profile, n, extra = {}) {
  const sim = new Simulation({ profile, seed: 7, ...extra });
  const states = [sim.state];
  for (let i = 0; i < n; i++) { sim.step(); states.push(sim.state); }
  return { sim, states };
}

describe('national accounts', () => {
  for (const profile of PROFILES) {
    test(`Y = C + I + G + X − M every quarter (${profile})`, () => {
      const { states } = run(profile, 120, { scripted: [{ t: 10, id: 'energy_crisis', mag: 1, dur: 6 }, { t: 40, id: 'global_financial_crisis', mag: 1, dur: 8 }] });
      for (const s of states) {
        assert.ok(Math.abs(s.ind.accountingResidual) < 1e-9 * s.Y, `residual ${s.ind.accountingResidual} at t=${s.t}`);
        assert.ok(rel(s.Y, s.C + s.I + s.G + s.X - s.M) < 1e-12);
        // dwelling + business investment add up to private investment
        assert.ok(rel(s.I, s.Ibus + s.Idw) < 1e-12, `I split at t=${s.t}`);
        // public investment is part of G, never larger than it
        assert.ok(s.Gi <= s.G + 1e-9);
        // annualised levels are 4 x quarterly flows
        assert.ok(rel(s.ind.realGDP, 4 * s.Y) < 1e-12);
        assert.ok(rel(s.ind.consumption, 4 * s.C) < 1e-12);
      }
    });

    test(`market clearing: realised GDP is on the AD curve at the realised price (${profile})`, () => {
      const { states } = run(profile, 40);
      for (const s of states.slice(1)) {
        // gap and output are consistent
        assert.ok(Math.abs(s.gap - (s.Y / s.Ystar - 1) * 100) < 1e-9);
      }
    });

    test(`nominal GDP = P × (real GDP + trading gain), deflator consistent (${profile})`, () => {
      const { states } = run(profile, 80);
      for (const s of states) {
        const nom = s.P / 100 * (s.Y + s.TT);
        assert.ok(rel(s.nomGDP, nom) < 1e-9, `nomGDP mismatch t=${s.t}: ${s.nomGDP} vs ${nom}`);
        assert.ok(rel(s.ind.deflator, s.nomGDP / s.Y * 100) < 1e-12);
      }
    });
  }
});

describe('government budget and debt', () => {
  for (const profile of PROFILES) {
    test(`balance = revenue − spending and debt_t = debt_{t−1} − balance_t (${profile})`, () => {
      const { states } = run(profile, 200, { policy: { purchasesAdj: 0.02 } });
      for (let i = 1; i < states.length; i++) {
        const s = states[i], prev = states[i - 1];
        assert.ok(Math.abs(s.balance - (s.revenue - s.fedSpending)) < 1e-9 * Math.abs(s.revenue));
        assert.ok(Math.abs(s.primaryBalance - (s.balance + s.interest)) < 1e-9 * Math.abs(s.revenue));
        assert.ok(Math.abs(s.debt - (prev.debt - s.balance - (s.debtWriteOff || 0))) < 1e-9 * Math.max(1, Math.abs(prev.debt)), `debt accumulation t=${s.t}`);
        // interest is charged on last quarter's stock
        assert.ok(Math.abs(s.interest - s.avgDebtRate / 400 * prev.debt) < 1e-9 * Math.max(1, Math.abs(prev.debt)));
        assert.equal(s.ind.debt, s.debt);
      }
      // annual budget balance is the sum of the last four quarters
      for (let i = 4; i < states.length; i++) {
        const sum = states[i].balance + states[i - 1].balance + states[i - 2].balance + states[i - 3].balance;
        assert.ok(Math.abs(states[i].ind.budgetBalance - sum) < 1e-9 * Math.abs(states[i].revenue * 4));
      }
    });
  }

  // Known defect D6 (docs/TESTING.md): finalize() floors debt at −5 × quarterly nominal GDP,
  // so sustained surpluses silently break debt_t = debt_{t−1} − balance_t (from t=112 here).
  test('debt accumulation identity holds under sustained surpluses', () => {
    const { states } = run('foundations', 200, { policy: { purchasesAdj: -0.05 } });
    for (let i = 1; i < states.length; i++) {
      assert.ok(Math.abs(states[i].debt - (states[i - 1].debt - states[i].balance)) < 1e-6, `t=${states[i].t}`);
    }
  });

  test('transfers are federal spending but not government purchases (G)', () => {
    const a = run('foundations', 4, { lags: 'none' });
    const b = run('foundations', 4, { lags: 'none', policy: { transfersAdj: 0.01 } });
    const sa = a.states.at(-1), sb = b.states.at(-1);
    assert.ok(Math.abs(sa.G - sb.G) < 1e-9 * sa.G, 'G unchanged by transfers');
    assert.ok(sb.fedSpending > sa.fedSpending, 'federal spending higher');
  });
});

describe('rates and conversions', () => {
  test('quarterly vs annual growth conversions are exact', () => {
    const { sim } = run('policymaker', 80);
    const h = sim.history.filter((r) => !r.synthetic);
    for (let i = 4; i < h.length; i++) {
      const r = h[i];
      const prod = [0, 1, 2, 3].reduce((acc, k) => acc * (1 + h[i - k].gdpQ / 100), 1);
      assert.ok(Math.abs((prod - 1) * 100 - r.gdpGrowth) < 1e-9, `gdp y/y vs compounded quarterly at t=${r.t}`);
      assert.ok(Math.abs(r.gdpQAnn - (Math.pow(1 + r.gdpQ / 100, 4) - 1) * 100) < 1e-9);
      const pProd = [0, 1, 2, 3].reduce((acc, k) => acc * (1 + h[i - k].cpiQAnn / 400), 1);
      assert.ok(Math.abs((pProd - 1) * 100 - r.cpi) < 1e-9, `cpi y/y vs quarterly at t=${r.t}`);
      // annual nominal GDP is a 4-quarter sum
      const nom4 = [0, 1, 2, 3].reduce((acc, k) => acc + h[i - k].nomGDP, 0);
      assert.ok(rel(r.nominalGDP, nom4) < 1e-12);
    }
  });

  test('inflation (a rate) and the price level (a level) are consistent', () => {
    const { sim } = run('foundations', 40, { init: { inflation: 5 } });
    const h = sim.history.filter((r) => !r.synthetic);
    for (let i = 4; i < h.length; i++) assert.ok(Math.abs((h[i].P / h[i - 4].P - 1) * 100 - h[i].cpi) < 1e-9);
  });
});

describe('reproducibility and counterfactual fairness', () => {
  const sc = { profile: 'policymaker', seed: 424242 };
  const drive = (sim) => {
    for (let i = 0; i < 60; i++) {
      if (i === 5) sim.stage({ purchasesAdj: 0.01 });
      if (i === 20) sim.stage({ rbaMode: 'player', cashRate: 2 });
      if (i === 30) sim.stage({ rbaMode: 'auto' });
      sim.step();
    }
    return sim;
  };

  for (const profile of ['policymaker', 'commonwealth']) {
    test(`same seed + same policies => identical history (${profile})`, () => {
      const a = drive(new Simulation({ ...sc, profile }));
      const b = drive(new Simulation({ ...sc, profile }));
      assert.deepEqual(a.history, b.history);
      assert.deepEqual(a.news, b.news);
    });
  }

  test('different seeds give different histories in policymaker', () => {
    const a = new Simulation({ profile: 'policymaker', seed: 1 }); a.run(40);
    const b = new Simulation({ profile: 'policymaker', seed: 2 }); b.run(40);
    assert.notDeepEqual(a.history.map((r) => r.gdpGrowth), b.history.map((r) => r.gdpGrowth));
  });

  test('foundations is deterministic regardless of seed (no noise, no random events)', () => {
    const a = new Simulation({ profile: 'foundations', seed: 1 }); a.run(40);
    const b = new Simulation({ profile: 'foundations', seed: 2 }); b.run(40);
    assert.deepEqual(a.history.map((r) => r.gdpGrowth), b.history.map((r) => r.gdpGrowth));
  });

  for (const profile of ['policymaker', 'commonwealth']) {
    test(`branches with different policies face identical exogenous env and events (${profile})`, () => {
      const root = new Simulation({ profile, seed: 99 });
      root.run(12);
      const a = root.clone(), b = root.clone();
      a.stage({ purchasesAdj: 0.04, incomeTax: 0.2 });
      b.stage({ rbaMode: 'player', cashRate: 9, purchasesAdj: -0.03 });
      a.run(80); b.run(80);
      assert.notDeepEqual(a.state.ind.gdpGrowth, b.state.ind.gdpGrowth, 'branches diverge endogenously');
      for (let t = 0; t <= 92; t++) assert.deepEqual(a.exo.get(t), b.exo.get(t), `env differs at t=${t}`);
      assert.deepEqual(a.exo.allInstances(92), b.exo.allInstances(92));
      const ev = (s) => s.news.filter((n) => n.kind === 'event').map((n) => `${n.t}:${n.id}`);
      assert.deepEqual(ev(a), ev(b));
      // and the env equals that of a fresh simulation with the same seed
      const fresh = new Simulation({ profile, seed: 99 });
      for (let t = 0; t <= 92; t += 7) assert.deepEqual(fresh.exo.get(t), a.exo.get(t));
    });
  }
});

describe('persistence', () => {
  for (const profile of PROFILES) {
    test(`serialize → JSON → deserialize → step both → identical (${profile})`, () => {
      const sim = new Simulation({ profile, seed: 31337 });
      sim.run(25);
      sim.stage({ purchasesAdj: 0.015 }, 'test');
      const json = JSON.stringify(sim.serialize());
      const back = Simulation.deserialize(JSON.parse(json));
      assert.deepEqual(back.policy, sim.policy);
      assert.deepEqual(back.pending, sim.pending);
      for (let i = 0; i < 30; i++) { sim.step(); back.step(); }
      assert.deepEqual(back.state.ind, sim.state.ind);
      assert.deepEqual(back.history, sim.history);
      assert.deepEqual(back.policyHistory.map(({ note, ...r }) => r), sim.policyHistory.map(({ note, ...r }) => r));
      const j = (x) => JSON.parse(JSON.stringify(x)); // JSON drops undefined-valued keys
      assert.deepEqual(j(back.news), j(sim.news));
    });
  }

  // Known defect D2 (docs/TESTING.md): Simulation.serialize() omits pendingNote, so the
  // note attached to a staged-but-not-yet-applied policy is lost on save/load.
  test('note on a staged policy survives save/load', () => {
    const sim = new Simulation({ profile: 'foundations' });
    sim.stage({ purchasesAdj: 0.01 }, 'stimulus');
    const back = Simulation.deserialize(JSON.parse(JSON.stringify(sim.serialize())));
    sim.step(); back.step();
    assert.equal(back.policyHistory[0].note, 'stimulus');
  });

  test('rejects foreign or newer save files', () => {
    assert.throws(() => Simulation.deserialize({ format: 'other' }));
    const s = new Simulation({ profile: 'foundations' }).serialize();
    assert.throws(() => Simulation.deserialize({ ...s, version: s.version + 1 }));
  });
});

describe('policy preview and lags', () => {
  for (const lags of ['none', 'simple', 'realistic']) {
    test(`foundations preview equals the realised next quarter exactly (lags ${lags})`, () => {
      const sim = new Simulation({ profile: 'foundations', seed: 5, lags, scripted: [{ t: 3, id: 'oil_shock', mag: 1, dur: 4 }] });
      const changes = [{ purchasesAdj: 0.01 }, { cashRate: 2.5 }, { incomeTax: 0.25, transfersAdj: 0.005 }, { lab: { costs: 0.005 } }, {}];
      for (let i = 0; i < 10; i++) {
        sim.stage(changes[i % changes.length]);
        const pv = sim.preview();
        sim.step();
        assert.equal(pv.sNew.P, sim.state.P, `price level t=${sim.state.t}`);
        assert.ok(rel(pv.sNew.Y, sim.state.Y) < 1e-8, `GDP t=${sim.state.t}: ${pv.sNew.Y} vs ${sim.state.Y}`);
      }
    });
  }

  test('without a staged change, preview base and new coincide', () => {
    const sim = new Simulation({ profile: 'foundations' });
    const pv = sim.preview();
    assert.equal(pv.sBase.Y, pv.sNew.Y);
  });

  test('realistic lags: a cash-rate cut builds its effect over several quarters', () => {
    const base = new Simulation({ profile: 'foundations', lags: 'realistic', seed: 1 });
    const cut = base.clone();
    cut.stage({ cashRate: base.policy.cashRate - 1 });
    const diff = [];
    for (let i = 0; i < 12; i++) { base.step(); cut.step(); diff.push(cut.state.Y / base.state.Y - 1); }
    assert.ok(diff[0] > 0, 'some effect in the first quarter');
    assert.ok(diff[3] > 2 * diff[0], `effect after a year (${diff[3]}) well above first quarter (${diff[0]})`);
    assert.ok(diff[5] > diff[3], 'still building after six quarters');
    // with no lags the first-quarter effect is a much larger share of the eventual effect
    const b0 = new Simulation({ profile: 'foundations', lags: 'none', seed: 1 });
    const c0 = b0.clone(); c0.stage({ cashRate: b0.policy.cashRate - 1 });
    b0.step(); c0.step();
    const immediate = c0.state.Y / b0.state.Y - 1;
    assert.ok(immediate > 2 * diff[0], `no-lag impact ${immediate} vs realistic ${diff[0]}`);
  });

  test('realistic lags: government purchases phase in', () => {
    const base = new Simulation({ profile: 'foundations', lags: 'realistic', seed: 1 });
    const fis = base.clone();
    fis.stage({ purchasesAdj: 0.01 });
    fis.step(); base.step();
    const g1 = fis.state.G / fis.state.Ystar - base.state.G / base.state.Ystar;
    for (let i = 0; i < 11; i++) { fis.step(); base.step(); }
    const g12 = fis.state.G / fis.state.Ystar - base.state.G / base.state.Ystar;
    assert.ok(g1 > 0.003 && g1 < 0.008, `first-quarter share ${g1}`);
    assert.ok(Math.abs(g12 - 0.01) < 0.0005, `fully phased in after 3 years: ${g12}`);
  });

  test('policy changes are recorded in policyHistory', () => {
    const sim = new Simulation({ profile: 'foundations' });
    sim.stage({ cashRate: 2 }, 'cut');
    sim.step();
    assert.equal(sim.policyHistory.length, 1);
    assert.equal(sim.policyHistory[0].changes[0].key, 'cashRate');
    assert.equal(sim.state.cash, 2);
  });
});
