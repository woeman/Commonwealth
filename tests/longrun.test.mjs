// Long-duration tests (SPEC section 41): 400-quarter (100-year) runs under the
// stress cases, plus long-run calibration of the housing and banking subsystems.
// Run with: node --test tests/      (set LONGRUN_REPORT=1 to print summary numbers)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/engine/sim.js';

const Q = 400;
const SEEDS = [1, 2, 3, 4, 5];
const REPORT = !!process.env.LONGRUN_REPORT;
const say = (...a) => { if (REPORT) console.log(...a); };

export const CASES = {
  none: {},
  fiscalExpansion: { policy: { purchasesAdj: 0.06 } },
  fiscalContraction: { policy: { purchasesAdj: -0.05 } },
  cash12: { policy: { rbaMode: 'player', cashRate: 12 } },
  cash01: { policy: { rbaMode: 'player', cashRate: 0.1 } },
  nom700: { policy: { nom: 700 } },
  nomMinus50: { policy: { nom: -50 } },
  commodityCollapse: { scripted: [{ t: 8, id: 'commodity_collapse', mag: 1.3, dur: 10 }] },
  financialCrisis: { scripted: [{ t: 8, id: 'global_financial_crisis', mag: 1.3, dur: 8 }] },
  energyCrisis: { scripted: [{ t: 8, id: 'energy_crisis', mag: 1.4, dur: 10 }] },
  // sustained productivity: the hypothetical-conditions lever raised by 0.5% every year (≈ +0.5pp trend growth)
  productivity: { every: (sim, t) => { if (t % 4 === 0) sim.stage({ lab: { productivity: (sim.effectivePolicy.lab.productivity || 0) + 0.005 } }); } },
  housingCollapse: { scripted: [{ t: 8, id: 'housing_collapse', mag: 1, dur: 8, custom: { title: 'Housing collapse', shape: 'persistent', effects: { housing: -0.35, confC: -0.01 } } }] },
  extremeTax: { policy: { taxMode: 'average', incomeTax: 0.45 } },
};

// Cases that currently fail because of engine defects outside the QA-owned files.
const KNOWN = {};

function runCase(profile, seed, name, extra = {}) {
  const { every, ...sc } = CASES[name];
  const sim = new Simulation({ profile, seed, ...structuredClone(sc), ...extra });
  const rows = [];
  const bad = [];
  let clampHits = 0;
  for (let t = 1; t <= Q; t++) {
    every?.(sim, t);
    sim.step();
    const i = sim.state.ind;
    for (const [k, v] of Object.entries(i)) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}@${t}`);
    if (sim.state.housing && Math.abs(sim.state.housing.hMom) >= 0.08 - 1e-12) clampHits++;
    rows.push(i);
  }
  return { sim, rows, bad, clampHits };
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const col = (rows, k) => rows.map((r) => r[k]);
const fmt = (x) => (Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(2));

describe('100-year stress runs: finite and within hard bounds', () => {
  for (const profile of ['policymaker', 'commonwealth']) {
    for (const name of Object.keys(CASES)) {
      test(`${profile} / ${name}`, KNOWN[name] ? { todo: KNOWN[name] } : {}, () => {
        for (const seed of SEEDS) {
          const r = runCase(profile, seed, name);
          assert.equal(r.bad.length, 0, `seed ${seed}: non-finite indicators ${r.bad.slice(0, 5).join(', ')}`);
          const u = col(r.rows, 'unemployment'), pi = col(r.rows, 'cpi');
          assert.ok(Math.min(...u) >= 0.5 && Math.max(...u) <= 40, `seed ${seed}: unemployment range [${Math.min(...u)}, ${Math.max(...u)}]`);
          assert.ok(Math.min(...pi) >= -15 && Math.max(...pi) <= 60, `seed ${seed}: inflation range [${Math.min(...pi)}, ${Math.max(...pi)}]`);
          const pti = col(r.rows, 'priceToIncome'), dti = col(r.rows, 'householdDebtIncome');
          say(`${profile.padEnd(12)} ${name.padEnd(18)} seed ${seed}: cpi ${fmt(mean(pi))} [${fmt(Math.min(...pi))},${fmt(Math.max(...pi))}] u ${fmt(mean(u))} [${fmt(Math.min(...u))},${fmt(Math.max(...u))}] PTI [${fmt(Math.min(...pti))},${fmt(Math.max(...pti))}] DTI [${fmt(Math.min(...dti))},${fmt(Math.max(...dti))}] debt/GDP end ${fmt(r.rows.at(-1).debtGDP)} clamp ${r.clampHits} crises ${r.sim.news.filter((n) => n.id === 'banking_crisis').length}`);
        }
      });
    }
  }
});

describe('baseline (no intervention) over 100 years', () => {
  for (const profile of ['policymaker', 'commonwealth']) {
    const runs = SEEDS.map((seed) => runCase(profile, seed, 'none'));
    const all = runs.flatMap((r) => r.rows);

    test(`${profile}: mean inflation 2–3.5% in every seed`, () => {
      for (const r of runs) {
        const pi = mean(col(r.rows, 'cpi'));
        assert.ok(pi >= 2 && pi <= 3.5, `mean inflation ${pi}`);
      }
      say(`${profile} baseline: mean cpi ${fmt(mean(col(all, 'cpi')))}, mean u ${fmt(mean(col(all, 'unemployment')))}, mean natural rate ${fmt(mean(col(all, 'naturalRate')))}, mean cash ${fmt(mean(col(all, 'cash')))}`);
      say(`${profile} baseline mean u by seed: ${runs.map((r) => fmt(mean(col(r.rows, 'unemployment')))).join(', ')}`);
    });

    test(`${profile}: mean unemployment 4–6.5% in every seed`, () => {
      for (const r of runs) {
        const u = mean(col(r.rows, 'unemployment'));
        assert.ok(u >= 4 && u <= 6.5, `mean unemployment ${u}`);
      }
    });

    test(`${profile}: housing ratios stay in plausible bands every quarter`, () => {
      const pti = col(all, 'priceToIncome'), dti = col(all, 'householdDebtIncome'), vac = col(all, 'vacancyRate'), rti = col(all, 'rentToIncome');
      assert.ok(Math.min(...pti) >= 4 && Math.max(...pti) <= 14, `price-to-income [${Math.min(...pti)}, ${Math.max(...pti)}]`);
      assert.ok(Math.min(...dti) >= 100 && Math.max(...dti) <= 300, `debt-to-income [${Math.min(...dti)}, ${Math.max(...dti)}]`);
      assert.ok(mean(vac) > 2 && mean(vac) < 4.5, `mean vacancy ${mean(vac)}`);
      assert.ok(Math.min(...vac) > 0.5, `vacancy floor reached (${Math.min(...vac)})`);
      assert.ok(mean(rti) > 24 && mean(rti) < 32, `mean rent-to-income ${mean(rti)}`);
      const dsr = col(all, 'debtServiceRatio');
      say(`${profile} baseline housing: PTI ${fmt(mean(pti))} [${fmt(Math.min(...pti))},${fmt(Math.max(...pti))}], DTI ${fmt(mean(dti))} [${fmt(Math.min(...dti))},${fmt(Math.max(...dti))}], vacancy ${fmt(mean(vac))} [${fmt(Math.min(...vac))},${fmt(Math.max(...vac))}], RTI ${fmt(mean(rti))}, DSR ${fmt(mean(dsr))}`);
    });

    test(`${profile}: housing booms and busts still emerge endogenously`, () => {
      const yoy = col(all, 'dwellingPriceYoY');
      assert.ok(Math.max(...yoy) > 10, `largest annual dwelling price rise ${Math.max(...yoy)}`);
      assert.ok(Math.min(...yoy) < -5, `largest annual dwelling price fall ${Math.min(...yoy)}`);
      const flags = runs.flatMap((r) => r.sim.news.filter((n) => n.id === 'housing_bubble' || n.id === 'housing_bust'));
      assert.ok(flags.length > 0, 'at least one bubble warning or bust across seeds');
      say(`${profile} baseline: dwelling price growth range [${fmt(Math.min(...yoy))}, ${fmt(Math.max(...yoy))}], bubble/bust flags ${flags.length}`);
    });

    test(`${profile}: banking crises possible but rare (≤ 2 per 100 years per seed)`, () => {
      const counts = runs.map((r) => r.sim.news.filter((n) => n.id === 'banking_crisis').length);
      for (const c of counts) assert.ok(c <= 2, `crises per 100 years: ${counts}`);
      const capRatio = col(all, 'capitalRatio');
      assert.ok(mean(capRatio) > 11 && mean(capRatio) < 15, `bank capital ratio stationary near target (mean ${mean(capRatio)})`);
      say(`${profile} baseline: banking crises per seed ${counts.join(',')}, mean capital ratio ${fmt(mean(capRatio))}, max FSI ${fmt(Math.max(...col(all, 'fsi')))}`);
    });

    test(`${profile}: the dwelling-price circuit breaker never binds`, () => {
      for (const r of runs) assert.equal(r.clampHits, 0);
    });

    // 100 years with no discretionary fiscal adjustment at all: debt may drift but must stay bounded.
    test(`${profile}: federal debt stays within −20…150% of GDP with no fiscal action`, () => {
      const d = col(all, 'debtGDP');
      assert.ok(Math.min(...d) > -20 && Math.max(...d) < 150, `debt/GDP [${Math.min(...d)}, ${Math.max(...d)}]`);
    });
  }
});

describe('deterministic long-run stationarity of housing ratios', () => {
  const sim = new Simulation({ profile: 'policymaker', seed: 1, randomEvents: false, noise: 0 });
  const rows = [sim.state.ind];
  for (let t = 1; t <= Q; t++) { sim.step(); rows.push(sim.state.ind); }

  test('price-to-income, debt-to-income, rent-to-income and vacancy are roughly stationary', () => {
    const p0 = rows[0].priceToIncome;
    for (const r of rows) {
      assert.ok(Math.abs(r.priceToIncome / p0 - 1) < 0.08, `PTI ${r.priceToIncome} vs ${p0} at t=${r.t}`);
      assert.ok(r.householdDebtIncome > 170 && r.householdDebtIncome < 210, `DTI ${r.householdDebtIncome} at t=${r.t}`);
      assert.ok(r.rentToIncome > 25 && r.rentToIncome < 31, `RTI ${r.rentToIncome} at t=${r.t}`);
      assert.ok(r.vacancyRate > 2.5 && r.vacancyRate < 4.2, `vacancy ${r.vacancyRate} at t=${r.t}`);
    }
    say(`deterministic: PTI ${fmt(p0)} -> ${fmt(rows.at(-1).priceToIncome)}, DTI ${fmt(rows[0].householdDebtIncome)} -> ${fmt(rows.at(-1).householdDebtIncome)}, RTI ${fmt(rows[0].rentToIncome)} -> ${fmt(rows.at(-1).rentToIncome)}, vacancy ${fmt(rows.at(-1).vacancyRate)}`);
  });

  test('dwelling prices and rents grow with nominal household income per person', () => {
    const h0 = rows[0], h1 = rows.at(-1);
    const income = (r) => r.realDisposableIncome * r.priceLevel / r.pop;
    const gInc = income(h1) / income(h0);
    assert.ok(Math.abs(Math.log((h1.dwellingPrices / h0.dwellingPrices) / gInc)) < 0.08);
    assert.ok(Math.abs(Math.log((h1.rents / h0.rents) / gInc)) < 0.08);
  });

  test('no oscillation through the construction pipeline (dwelling investment smooth)', () => {
    const idw = rows.map((r) => r.dwellingInvestment / r.realGDP);
    let maxJump = 0;
    for (let i = 1; i < idw.length; i++) maxJump = Math.max(maxJump, Math.abs(idw[i] - idw[i - 1]));
    assert.ok(maxJump < 0.003, `largest quarterly change in dwelling-investment share ${maxJump}`);
  });
});

describe('housing policy levers move prices in the conventional direction', () => {
  // policymaker, deterministic; levers staged after 8 quarters; RBA held at 3.25% in all branches
  // for the cash-rate comparisons so that only the lever differs
  const branch = (pol, n) => {
    const s = new Simulation({ profile: 'policymaker', seed: 1, randomEvents: false, noise: 0 });
    s.run(8);
    s.stage(pol);
    s.run(n);
    return s.state;
  };
  const H = (s) => s.housing.H;

  test('higher cash rate lowers dwelling prices; lower raises them', () => {
    const mid = branch({ rbaMode: 'player', cashRate: 3.25 }, 12), hi = branch({ rbaMode: 'player', cashRate: 4.5 }, 12), lo = branch({ rbaMode: 'player', cashRate: 2 }, 12);
    assert.ok(H(hi) < H(mid) * 0.95 && H(lo) > H(mid) * 1.05, `${H(hi)} < ${H(mid)} < ${H(lo)}`);
    assert.ok(hi.ind.householdDebtIncome < mid.ind.householdDebtIncome, 'tighter money, less household debt');
  });

  test('tighter serviceability buffer lowers prices and debt', () => {
    const b = branch({}, 12), t = branch({ serviceabilityBuffer: 5 }, 12);
    assert.ok(H(t) < H(b));
    assert.ok(t.ind.householdDebtIncome < b.ind.householdDebtIncome);
  });

  test('removing negative gearing lowers prices', () => {
    assert.ok(H(branch({ negativeGearing: false }, 12)) < H(branch({}, 12)));
  });

  test('first-home-buyer grants raise prices (they do not improve affordability)', () => {
    const b = branch({}, 8), g = branch({ fhbGrant: 20 }, 8);
    assert.ok(H(g) > H(b));
    assert.ok(g.ind.priceToIncome > b.ind.priceToIncome);
  });

  test('planning reform lowers prices and rents over time via supply', () => {
    const b = branch({}, 40), r = branch({ planningReform: 1 }, 40);
    assert.ok(H(r) < H(b) * 0.97, `${H(r)} vs ${H(b)}`);
    assert.ok(r.ind.rents < b.ind.rents);
    assert.ok(r.ind.dwellingStock > b.ind.dwellingStock);
  });

  test('higher migration raises rents and prices; lower migration reduces them', () => {
    const b = branch({}, 40), up = branch({ nom: 500 }, 40), dn = branch({ nom: 50 }, 40);
    assert.ok(up.ind.vacancyRate < b.ind.vacancyRate && dn.ind.vacancyRate > b.ind.vacancyRate, 'vacancy');
    assert.ok(up.ind.rents > b.ind.rents && dn.ind.rents < b.ind.rents, 'rents');
    assert.ok(H(up) > H(b) && H(dn) < H(b), 'dwelling prices');
  });
});

describe('banking crises: rare under baseline, likelier with deregulation and very low rates', () => {
  const N = 10;
  const crises = (profile, extra) => {
    let total = 0, maxFsi = 0;
    for (let seed = 1; seed <= N; seed++) {
      const sim = new Simulation({ profile, seed, ...structuredClone(extra) });
      let mf = 0;
      for (let t = 0; t < Q; t++) { sim.step(); mf = Math.max(mf, sim.state.ind.fsi); }
      total += sim.news.filter((n) => n.id === 'banking_crisis').length;
      maxFsi += mf / N;
    }
    return { total, maxFsi };
  };
  for (const profile of ['policymaker', 'commonwealth']) {
    test(`${profile}: crisis frequency ordering`, () => {
      const base = crises(profile, {});
      const dereg = crises(profile, { policy: { deregulation: 1 } });
      const both = crises(profile, { policy: { deregulation: 1, rbaMode: 'player', cashRate: 0.1 } });
      say(`${profile} crises over ${N}x100 years: baseline ${base.total} (mean max FSI ${fmt(base.maxFsi)}), deregulation ${dereg.total} (${fmt(dereg.maxFsi)}), deregulation + 0.1% cash ${both.total} (${fmt(both.maxFsi)})`);
      assert.ok(base.total <= 2 * N / 5, `baseline ${base.total} crises in ${N} centuries`);
      assert.ok(dereg.total >= base.total && dereg.maxFsi > base.maxFsi + 5, 'deregulation raises fragility');
      assert.ok(both.total > dereg.total, 'very low rates on top raise it further');
    });
  }
});
