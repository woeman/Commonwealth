// OzBot shared economy (src/ozbot/): the monthly layer around the quarterly engine.
// The first group proves standalone Commonwealth is untouched; the rest test the layer itself.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/engine/sim.js';
import '../src/engine/ext/index.js';
import { PROFILES } from '../src/engine/params.js';
import { autoFiscal } from '../src/engine/autofiscal.js';
import { advanceQuarter } from '../src/ui/command/autogov.js';
import { SharedEconomy, calendar, engineStart, basketAverage, SITE_IDS, RHO_PER_MEETING } from '../src/ozbot/index.js';
import { rbaStatement } from '../src/ozbot/rba.js';

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (tolerance ${tol})`);

describe('standalone Commonwealth is unchanged', () => {
  test('no OzBot profile or flag is offered to the standalone game', () => {
    assert.deepEqual(Object.keys(PROFILES), ['foundations', 'policymaker', 'commonwealth']);
    for (const p of Object.values(PROFILES)) assert.equal(p.subgameFeedback, undefined);
  });

  test('feedback and supplyLoss are ignored unless the profile opts in', () => {
    const sc = { profile: 'commonwealth', seed: 11, scripted: [{ t: 3, id: 'lost_harvest', mag: 1, dur: 4, custom: { title: 'x', shape: 'pulse', effects: { supplyLoss: 0.05 } } }] };
    const plain = new Simulation({ profile: 'commonwealth', seed: 11 });
    const ignored = new Simulation(sc);
    ignored.setFeedback({ X: 0.1, Idw: 0.1, C: 0.03, supplyLoss: 0.05 });
    plain.run(12); ignored.run(12);
    assert.deepEqual(ignored.history.map((r) => r.realGDP), plain.history.map((r) => r.realGDP));
    assert.deepEqual(ignored.state.ind.cpi, plain.state.ind.cpi);
  });

  test('a scripted event with no first-quarter weight behaves exactly as before', () => {
    const a = new Simulation({ profile: 'policymaker', seed: 3, scripted: [{ t: 4, id: 'drought', mag: 1, dur: 4 }] });
    const b = new Simulation({ profile: 'policymaker', seed: 3 });
    b.run(2); b.injectEvent({ t: 4, id: 'drought', mag: 1, dur: 4 });
    a.run(12); b.run(10);
    assert.deepEqual(b.history.map((r) => r.cpi), a.history.map((r) => r.cpi));
  });

  test('the autonomous government still works from its old home in the Command UI', () => {
    const sim = new Simulation({ profile: 'commonwealth', seed: 5, profileOverrides: { autonomousFiscal: true }, scripted: [{ t: 2, id: 'global_financial_crisis', mag: 1.4, dur: 6 }] });
    let gov = 0;
    for (let i = 0; i < 16; i++) { const out = advanceQuarter(sim, { legislate: false }); if (out.gov) gov++; }
    assert.ok(gov >= 4, 'a budget each year, plus any emergency package');
    assert.ok(sim.flags.autoGov.decisions.some((d) => d.text.startsWith('Budget')));
    assert.equal(typeof autoFiscal, 'function');
  });
});

describe('calendar', () => {
  test('months map onto engine quarters', () => {
    const start = { year: 2027, month: 1 };
    assert.deepEqual(engineStart(start), { year: 2026, q: 4 });
    assert.deepEqual(engineStart({ year: 2027, month: 7 }), { year: 2027, q: 2 });
    const jan = calendar(0, start), mar = calendar(2, start), jul = calendar(6, start);
    assert.equal(jan.date, '2027-01'); assert.equal(jan.t, 1); assert.equal(jan.k, 0); assert.equal(jan.season, 'summer');
    assert.equal(mar.k, 2); assert.ok(mar.flags.quarterEnd); assert.equal(mar.t, 1);
    assert.equal(jul.t, 3); assert.ok(jul.flags.wageReview); assert.equal(jul.financialYear, '2027-28'); assert.equal(jul.season, 'winter');
    let meetings = 0; for (let m = 0; m < 12; m++) if (calendar(m, start).flags.rbaMeeting) meetings++;
    assert.equal(meetings, 8);
    assert.ok(calendar(4, start).flags.budget); assert.ok(calendar(11, start).flags.myefo);
    assert.throws(() => new SharedEconomy({ start: { year: 2027, month: 2 } }));
  });
  test('meeting smoothing keeps the engine\'s pace per year', () => near(RHO_PER_MEETING ** 8, 0.75 ** 4, 1e-12));
});

describe('the monthly clock', () => {
  test('the real-2026 start opens near today\'s figures', () => {
    const eco = new SharedEconomy({ seed: 1 });
    const n = eco.snapshot().national;
    near(n.cash, 4.85, 1e-9); near(n.cpi, 3.9, 0.15); near(n.unemployment, 4.8, 0.05); near(n.aud, 0.68, 0.02);
    near(n.mortgageRate, 6.75, 0.011, 'mortgages sit 1.9 points over the cash rate in OzBot');
    assert.equal(new Simulation({ profile: 'commonwealth' }).p.spreadMortgage, 2.6, 'standalone Commonwealth keeps its own spread');
    assert.equal(eco.nextCalendar.date, '2027-01');
  });

  test('the third month lands exactly on the committed quarter, and months move toward it', () => {
    const eco = new SharedEconomy({ seed: 4 });
    const before = eco.sim.state.ind.unemployment;
    const a = eco.advanceMonth(), b = eco.advanceMonth();
    assert.equal(eco.sim.state.t, 0, 'the engine has not stepped during provisional months');
    assert.ok(a.provisional && b.provisional);
    const c = eco.advanceMonth();
    assert.equal(c.provisional, false); assert.equal(eco.sim.state.t, 1);
    const ind = eco.sim.state.ind;
    near(c.national.cpi, ind.cpi, 0.006); near(c.national.unemployment, ind.unemployment, 0.006); near(c.national.aud, ind.aud, 6e-5);
    // straight-line path when nothing changes within the quarter
    const u = [before, a.national.unemployment, b.national.unemployment, c.national.unemployment];
    near(u[1] - u[0], (u[3] - u[0]) / 3, 0.02, 'first month is a third of the way');
  });

  test('a committed quarter equals the engine run directly with the same quarterly inputs', () => {
    // balance: 1 leaves out the commodity cycle, which is this layer's own input to the engine (tested below)
    const eco = new SharedEconomy({ seed: 9, seats: { treasurer: 'player' }, balance: 1 });
    eco.run(12);
    const direct = new Simulation(SharedEconomy.engineScenario(eco.opts));
    for (let t = 1; t <= 4; t++) {
      const q = eco.sim.history.find((r) => r.t === t);
      direct.stage({ rbaMode: 'player', cashRate: q.cash });
      direct.step();
      near(direct.state.ind.cpi, q.cpi, 1e-9, 'cpi in quarter ' + t);
      near(direct.state.ind.realGDP, q.realGDP, 1e-6, 'GDP in quarter ' + t);
    }
  });

  test('same seed, same decisions: identical games. Different seed: different games.', () => {
    const run = (seed) => { const e = new SharedEconomy({ seed }); e.run(30); return JSON.stringify([e.history, e.ms.news.map((n) => n.headline)]); };
    assert.equal(run(21), run(21));
    assert.notEqual(run(21), run(22));
  });

  test('saving and loading mid-quarter continues the same game', () => {
    const a = new SharedEconomy({ seed: 6 });
    a.run(7);                                   // stops in the second month of a quarter
    a.injectShock({ id: 'drought', supply: true, region: 'QLD' });
    a.submitReport('mine', { activity: 0.2 });
    const b = SharedEconomy.deserialize(JSON.parse(JSON.stringify(a.serialize())));
    a.run(17); b.run(17);
    assert.deepEqual(b.history, a.history);
    assert.deepEqual(b.snapshot('kurrajong'), a.snapshot('kurrajong'));
    assert.deepEqual(b.ms.news, a.ms.news);
  });

  test('runs for 25 years with every number finite', () => {
    const eco = new SharedEconomy({ seed: 2, engineEvents: true });
    eco.run(300, (snap) => {
      for (const [k, v] of Object.entries(snap.national)) assert.ok(v === null || Number.isFinite(v), `${k} at ${snap.date}: ${v}`);
      for (const v of Object.values(snap.commodity)) assert.ok(v > 0 && Number.isFinite(v));
    });
    assert.equal(eco.history.length, 300);
  });
});

describe('the Reserve Bank seat', () => {
  test('the cash rate only changes at the eight meetings', () => {
    const eco = new SharedEconomy({ seed: 3 });
    let last = eco.ms.cash;
    eco.run(48, (snap) => {
      if (snap.national.cash !== last) assert.ok(snap.calendar.rbaMeeting, 'moved in a non-meeting month: ' + snap.date);
      last = snap.national.cash;
    });
    assert.ok(eco.ms.rba.decisions.length >= 30);
    assert.ok(eco.ms.rba.decisions.every((d) => Math.abs(d.to * 4 - Math.round(d.to * 4)) < 1e-9), 'the AI moves in 25 basis point steps');
  });

  test('a human Governor\'s decision waits for the next meeting and then holds', () => {
    const eco = new SharedEconomy({ seed: 3, seats: { rba: 'player' } });
    const r = eco.setCashRate(6.1);
    assert.equal(r.appliesIn, 2, 'January start: first meeting is February');
    assert.equal(eco.advanceMonth().national.cash, 4.85);
    assert.equal(eco.advanceMonth().national.cash, 6.1);
    eco.run(10); assert.equal(eco.snapshot().national.cash, 6.1, 'no autopilot moves while a player holds the seat');
    assert.ok(eco.rbaAdvice().headline.startsWith('Staff advice'));
    assert.throws(() => new SharedEconomy().setCashRate(3));
  });

  test('a rate rise in the second month of a quarter counts for two-thirds of it', () => {
    const eco = new SharedEconomy({ seed: 3, seats: { rba: 'player' } });
    eco.setCashRate(5.85); eco.run(3);         // rise takes effect in February
    near(eco.sim.state.cash, (4.85 + 5.85 + 5.85) / 3, 1e-6);
  });

  test('higher rates lower inflation and raise unemployment', () => {
    const lo = new SharedEconomy({ seed: 8, seats: { rba: 'player' }, preset: 'steady' });
    const hi = new SharedEconomy({ seed: 8, seats: { rba: 'player' }, preset: 'steady' });
    hi.setCashRate(5.6); lo.run(6); hi.run(6);
    assert.ok(hi.snapshot().national.aud > lo.snapshot().national.aud * 1.01, 'a higher rate differential lifts the dollar straight away');
    lo.run(30); hi.run(30);
    assert.ok(hi.snapshot().national.cpi < lo.snapshot().national.cpi - 0.3);
    assert.ok(hi.snapshot().national.unemployment > lo.snapshot().national.unemployment + 0.3);
  });

  test('the AI Bank reacts to the Treasurer: stimulus brings higher rates', () => {
    const base = new SharedEconomy({ seed: 12, preset: 'steady', seats: { treasurer: 'player' } });
    const stim = new SharedEconomy({ seed: 12, preset: 'steady', seats: { treasurer: 'player' } });
    stim.setFiscal({ purchasesAdj: 0.02 }, { note: 'Treasurer announces a spending programme' });
    base.run(36); stim.run(36);
    assert.ok(mean(stim.history.slice(12).map((r) => r.cash)) > mean(base.history.slice(12).map((r) => r.cash)) + 0.2);
    assert.ok(stim.history[18].unemployment < base.history[18].unemployment);
    assert.ok(stim.ms.news.some((n) => n.headline.includes('spending programme')));
  });

  test('a hawk sets higher rates than a dove when inflation is high', () => {
    const run = (rbaStance) => { const e = new SharedEconomy({ seed: 5, rbaStance }); e.run(24); return mean(e.history.map((r) => r.cash)); };
    assert.ok(run('hawk') > run('dove') + 0.1);
  });
});

describe('the Treasurer seat', () => {
  test('the AI delivers a budget every May that starts on 1 July', () => {
    const eco = new SharedEconomy({ seed: 3 });
    eco.run(5);
    assert.ok(eco.ms.news.some((n) => n.date === '2027-05' && n.headline.startsWith('Budget 2027')));
    assert.ok(eco.snapshot().budget.pendingBudget, 'held until July');
    eco.run(2);
    assert.equal(eco.snapshot().budget.pendingBudget, null);
  });

  test('a budget measure is held until July; an emergency measure starts now', () => {
    const eco = new SharedEconomy({ seed: 3, seats: { treasurer: 'player' } });
    eco.setFiscal({ transfersAdj: 0.01 }, { effective: 'budget' });
    eco.run(6); assert.equal(eco.sim.policy.transfersAdj, 0);
    eco.run(3); assert.equal(eco.sim.policy.transfersAdj, 0.01);
    eco.setFiscal({ purchasesAdj: 0.005 }); eco.run(3); assert.equal(eco.sim.policy.purchasesAdj, 0.005);
    assert.throws(() => eco.setFiscal({ cashRate: 1 })); assert.throws(() => eco.setFiscal({ nonsense: 1 }));
  });

  test('a deep slump brings an emergency package that expires two years later', () => {
    const eco = new SharedEconomy({ seed: 14, preset: 'steady' });
    eco.run(3); eco.injectShock({ id: 'global_financial_crisis', mag: 1.6, months: 18 }); eco.run(60);
    const news = eco.ms.news.map((n) => n.headline);
    const start = eco.ms.news.find((n) => n.headline.startsWith('Emergency stimulus: real GDP fell'));
    const end = eco.ms.news.find((n) => n.headline.startsWith('Emergency stimulus ends'));
    assert.ok(start, 'package announced: ' + news.filter((h) => /Budget|Emergency/.test(h)).join(' | '));
    assert.ok(end && end.m - start.m === 24);
  });
});

describe('shocks, sub-games and feedback', () => {
  test('an injected shock moves the economy and shows in the snapshot for its region', () => {
    const base = new SharedEconomy({ seed: 10, preset: 'steady' }), hit = new SharedEconomy({ seed: 10, preset: 'steady' });
    base.run(4); hit.run(4);
    hit.injectShock({ id: 'megafire', title: 'Alpine megafire', region: 'NSW', severity: 'severe', months: 6, supply: true,
      custom: { title: 'Alpine megafire', shape: 'temporary', effects: { confC: -0.02, cost: 0.4, supplyLoss: 0.01, regions: { NSW: -0.03 } } } });
    base.run(4); hit.run(4);
    assert.ok(hit.snapshot().states.NSW.gsp < base.snapshot().states.NSW.gsp - 0.5, 'the state that burned grows more slowly');
    assert.ok(hit.snapshot().states.WA.gsp > hit.snapshot().states.NSW.gsp);
    assert.equal(hit.snapshot('mountainside').shocks.find((s) => s.id === 'megafire').stage, 'active');
    base.run(4); hit.run(4);
    assert.ok(hit.history[8].gdpGrowth < base.history[8].gdpGrowth - 0.2, 'capacity loss lowers growth');
    assert.equal(hit.snapshot('mountainside').shocks.find((s) => s.id === 'megafire').stage, 'recovery');
    assert.equal(hit.snapshot('mine').shocks.length, 0, 'a NSW fire is not a Pilbara shock');
    assert.ok(hit.ms.news.some((n) => n.headline === 'Alpine megafire' && n.major));
  });

  test('a shock that starts late in a quarter counts for less of it', () => {
    const early = new SharedEconomy({ seed: 10, preset: 'steady' }), late = new SharedEconomy({ seed: 10, preset: 'steady' }), none = new SharedEconomy({ seed: 10, preset: 'steady' });
    const sh = { id: 'strikes', months: 3, mag: 1.5 };
    early.injectShock(sh); early.run(3);
    late.run(2); late.injectShock(sh); late.run(1);
    none.run(3);
    const g = (e) => e.sim.state.ind.cpi;
    assert.ok(g(early) > g(late) && g(late) > g(none), `${g(early)} > ${g(late)} > ${g(none)}`);
  });

  test('only the mine is big enough to move the nation', () => {
    const run = (site) => { const e = new SharedEconomy({ seed: 15, preset: 'steady' }); for (let i = 0; i < 24; i++) { if (site) e.submitReport(site, { activity: 0.5, headline: i === 0 ? 'Record output' : undefined }); e.advanceMonth(); } return e; };
    const none = run(null), mine = run('mine'), cafe = run('restaurants');
    const gdp = (e) => e.sim.state.ind.realGDP, exp = (e) => e.sim.state.X;
    assert.ok(exp(mine) / exp(none) - 1 > 0.005, 'a booming mine lifts national exports: ' + (exp(mine) / exp(none) - 1));
    assert.ok(gdp(mine) > gdp(none), 'and GDP, though the Reserve Bank leans against it');
    assert.ok(mine.history[23].cash >= none.history[23].cash);
    assert.ok(Math.abs(gdp(cafe) / gdp(none) - 1) < 0.0003, 'a booming restaurant group barely registers');
    assert.ok(mine.ms.news.some((n) => n.kind === 'subgame' && n.source === 'Tom Price'));
    assert.throws(() => none.submitReport('casino', {}));
  });

  test('every site gets a snapshot in the design\'s shape', () => {
    const eco = new SharedEconomy({ seed: 2 }); eco.run(8);
    for (const id of SITE_IDS) {
      const s = eco.snapshot(id);
      for (const k of ['date', 'quarter', 'monthInQuarter', 'season', 'provisional', 'national', 'region', 'commodity', 'costs', 'policy', 'shocks', 'headlines']) assert.ok(k in s, `${id} snapshot has ${k}`);
      for (const k of ['cash', 'mortgageRate', 'businessRate', 'cpi', 'wageGrowth', 'unemployment', 'aud', 'consumerConfidence', 'fuelPrice']) assert.ok(Number.isFinite(s.national[k]), `${id} national.${k}`);
      assert.ok(Number.isFinite(s.region.unemployment) && s.region.weather && s.region.tourism);
    }
    assert.equal(eco.snapshot('kurrajong').region.state, 'QLD');
    assert.ok('ironOre' in eco.snapshot('mine').commodity);
    assert.ok(eco.snapshot('vineyard').costs.waterAllocation.murray > 0);
    assert.ok('snowDepth' in eco.snapshot('mountainside').region.weather);
    assert.equal(eco.snapshot('kurrajong').costs.awardWageStep, eco.snapshot().costs.awardWageStep);
  });
});

describe('commodities and weather', () => {
  test('the basket average is pinned to the engine\'s commodity price every month', () => {
    const eco = new SharedEconomy({ seed: 7, engineEvents: true });
    eco.run(60, () => near(basketAverage(eco.ms.basket.index), 100 * eco.ms.shownEnv.commodityPrice, 1e-6));
  });
  test('an item shock moves that item and not the engine', () => {
    const a = new SharedEconomy({ seed: 7 }), b = new SharedEconomy({ seed: 7 });
    b.commodityShock('beef', -40, 12); a.run(6); b.run(6);
    assert.ok(b.snapshot().commodity.beef < a.snapshot().commodity.beef * 0.7);
    assert.deepEqual(b.sim.state.ind, a.sim.state.ind);
  });
  test('wine sits below its normal price (structural oversupply)', () => {
    const eco = new SharedEconomy({ seed: 7 }); eco.run(24);
    assert.ok(eco.snapshot('vineyard').commodity.wineBulk < 85);
  });
  test('weather stays in range, with snow in winter and cyclone risk in the wet season', () => {
    const eco = new SharedEconomy({ seed: 4 }); let snow = 0, cyc = 0, phases = new Set();
    eco.run(120, (s) => {
      for (const z of Object.values(s.weather.zones)) { assert.ok(z.soilMoisture >= 0 && z.soilMoisture <= 1); assert.ok(z.fireDanger >= 0 && z.fireDanger <= 1); assert.ok(Math.abs(z.rainfallAnomaly) <= 1); }
      const mo = +s.date.slice(5);
      if (mo === 8) snow += s.weather.zones.alpine.snowDepth; else if (mo === 1) assert.equal(s.weather.zones.alpine.snowDepth, 0);
      if (mo === 2) cyc += s.weather.zones.pilbara.cycloneRisk; else if (mo === 7) assert.equal(s.weather.zones.pilbara.cycloneRisk, 0);
      phases.add(s.weather.enso);
      assert.ok(s.weather.waterAllocation.murray >= 0 && s.weather.waterAllocation.murray <= 100);
    });
    assert.ok(snow / 10 > 0.4 && cyc > 0);
    assert.ok(phases.size >= 2, 'El Nino and La Nina both turn up over ten years');
  });
});

describe('long-run drift (the OzBot-only fix)', () => {
  // The engine's own random events stand in for the future shock roller, as the hardest case.
  // balance: 1 isolates the drift fix. Balance pass 2 adds a debt brake that holds debt down with or without it.
  const run = (seed, driftFix, balance = 1) => { const e = new SharedEconomy({ seed, preset: 'steady', engineEvents: true, driftFix, balance }); e.run(480); return e; };
  test('with the fix, debt stays bounded over 40 years of shocks; without it, debt climbs', () => {
    const on = [1, 3].map((s) => run(s, true)), off = [1, 3].map((s) => run(s, false));
    const debt = (e) => e.history[e.history.length - 1].debtGDP;
    for (const e of on) assert.ok(debt(e) < 75, 'debt with the fix: ' + debt(e));
    assert.ok(mean(on.map(debt)) < mean(off.map(debt)) - 10, `fix ${on.map(debt)} vs none ${off.map(debt)}`);
    for (const seed of [1, 3]) assert.ok(debt(run(seed, true, 2)) < 75, 'debt under balance pass 2');
    for (const e of on) near(mean(e.history.slice(60).map((r) => r.cpi)), 2.5, 0.35, 'inflation averages near the target');
  });
  test('in a quiet world the economy sits close to capacity with inflation on target', () => {
    const e = new SharedEconomy({ seed: 2, preset: 'steady' }); e.run(360);
    const h = e.history.slice(60);
    near(mean(h.map((r) => r.outputGap)), 0, 0.4); near(mean(h.map((r) => r.cpi)), 2.5, 0.2); near(mean(h.map((r) => r.unemployment)), 4.5, 0.4);
    assert.ok(h[h.length - 1].debtGDP < 45);
  });
});

describe('playtest fixes', () => {
  test('old games (balance 1) apply a Budget in full on 1 July', () => {
    const eco = new SharedEconomy({ seed: 3, seats: { treasurer: 'player' }, balance: 1 });
    eco.setFiscal({ transfersAdj: 0.03 }, { effective: 'budget' });
    eco.run(9); assert.equal(eco.sim.policy.transfersAdj, 0.03);
  });

  test('a big Budget and its reversal are phased, and survive a save', () => {
    const eco = new SharedEconomy({ seed: 3, seats: { treasurer: 'player' } });
    eco.setFiscal({ purchasesAdj: 0.04 }); eco.run(6);
    assert.equal(eco.sim.policy.purchasesAdj, 0.01);
    const copy = SharedEconomy.deserialize(JSON.parse(JSON.stringify(eco.serialize())));
    copy.run(3); assert.equal(copy.sim.policy.purchasesAdj, 0.015);
    copy.setFiscal({ purchasesAdj: 0 }); copy.run(3); assert.equal(copy.sim.policy.purchasesAdj, 0.01);
  });

  test("the Bank's statement quotes the figures on the dials", () => {
    const eco = new SharedEconomy({ seed: 11 });
    let checked = 0;
    eco.run(36, (snap) => {
      for (const n of eco.newsSince(eco.ms.m).filter((x) => x.kind === 'rba')) {
        const m = /[Ii]nflation at (\d+\.\d)%/.exec(n.why);
        if (m) { assert.equal(m[1], snap.national.cpi.toFixed(1), n.why); checked++; }
        assert.doesNotMatch(n.headline, /basis points/);
      }
    });
    assert.ok(checked >= 20);
  });

  test('balance 2 opens with expectations near actual inflation; confidence is an index that stays positive', () => {
    const eco = new SharedEconomy({ seed: 7 }), n = eco.snapshot().national;
    assert.ok(Math.abs(n.inflationExpectations - n.cpi) < 0.5, `expectations ${n.inflationExpectations} against inflation ${n.cpi}`);
    const old = new SharedEconomy({ seed: 7, balance: 1 }).snapshot().national;
    assert.ok(old.inflationExpectations - old.cpi > 1.5, 'old games keep the opening they had');
    const bad = new SharedEconomy({ seed: 7, seats: { rba: 'player' } });
    bad.setCashRate(15); bad.injectShock({ id: 'global_financial_crisis', mag: 2, months: 18 });
    bad.run(24, (snap) => { assert.ok(snap.national.consumerConfidence >= 40); for (const id of SITE_IDS) assert.ok(bad.snapshot(id).region.localConfidence >= 30); });
  });

  test("the economy's own headlines wait for the final month of the quarter", () => {
    const eco = new SharedEconomy({ seed: 11, seats: { rba: 'player' } });
    eco.setCashRate(12);
    eco.run(36);
    const own = eco.ms.news.filter((x) => x.kind === 'economy');
    assert.ok(own.length > 0);
    for (const x of own) assert.equal(calendar(x.m, eco.opts.start).k, 2, x.headline);
    assert.ok(!eco.ms.news.some((x) => /^RBA warns/.test(x.headline)));
  });

  test('a rise with spare capacity says "even though", a cut with spare capacity says "and"', () => {
    const d = { rate: 5.1, lookedThrough: 0 }, view = { cpi: 4.3, unemployment: 4.9, gapEst: -1, fsi: 0 };
    assert.match(rbaStatement(d, view, 4.85).why, /above the 2 to 3% target, even though there is spare capacity/);
    assert.match(rbaStatement(d, view, 4.85).headline, /lifts the cash rate by 0\.25 of a percentage point to 5\.10%/);
    assert.match(rbaStatement({ ...d, rate: 4.6 }, { ...view, cpi: 2.4 }, 4.85).why, /inside the 2 to 3% target and there is spare capacity/);
    assert.match(rbaStatement(d, view, 4.85, 'Reserve Bank', { cpi: 3.9, unemployment: 5.2 }).why, /Inflation at 3\.9%.*unemployment at 5\.2%/);
  });
});

describe('balance pass 2', () => {
  const sdOf = (a) => { const mu = mean(a); return Math.sqrt(mean(a.map((x) => (x - mu) ** 2))); };
  test('new games get the balance settings; balance: 1 is the economy as it was', () => {
    const now = new SharedEconomy({ seed: 3 }), was = new SharedEconomy({ seed: 3, balance: 1 });
    assert.equal(now.opts.balance, 3); assert.equal(now.sim.p.niip0, -0.75); assert.equal(was.sim.p.niip0, -0.36);
    assert.equal(now.opts.noise, 0.7); assert.equal(was.opts.noise, 1);
    was.run(24); assert.ok(!(was.sim.scenario.scripted || []).some((e) => e.id === 'oz_cycle'));
  });
  test('a save from before the pass loads as balance 1 and keeps playing the same game', () => {
    const a = new SharedEconomy({ seed: 6, balance: 1 }); a.run(7);
    const save = a.serialize(); delete save.opts.balance; delete save.ms.cycle;
    const b = SharedEconomy.deserialize(structuredClone(save)); a.run(9); b.run(9);
    assert.deepEqual(b.history.map((r) => r.cpi), a.history.map((r) => r.cpi));
  });
  test('the commodity cycle moves the dollar, survives a save and does not pile up in the script', () => {
    const a = new SharedEconomy({ seed: 12, preset: 'steady' }), flat = new SharedEconomy({ seed: 12, preset: 'steady', balance: 1 });
    a.run(100); const b = SharedEconomy.deserialize(structuredClone(a.serialize())); a.run(140); b.run(140); flat.run(240);
    assert.deepEqual(b.history.map((r) => r.aud), a.history.map((r) => r.aud));
    assert.ok(a.sim.scenario.scripted.filter((e) => e.id === 'oz_cycle').length <= 2);
    const sd = sdOf(a.history.map((r) => r.aud)), sd0 = sdOf(flat.history.map((r) => r.aud));
    assert.ok(sd > 1.2 * sd0 && sd < 0.12, `dollar sd ${sd} against ${sd0} without the cycle`);
  });
  test('the current account opens in deficit, as Australia\'s does', () => {
    const e = new SharedEconomy({ seed: 2 }), seen = []; e.run(48, (snap) => seen.push(snap.external.currentAccountGDP));
    const ca = mean(seen.slice(6));
    assert.ok(ca < 0 && ca > -4, 'current account ' + ca);
  });
  test('the debt brake: the autopilot Treasurer tightens at high debt even with spare capacity', () => {
    const e = new SharedEconomy({ seed: 5, init: { debtGDP: 120 } });
    e.run(36);
    const budgets = e.ms.treasurer.decisions.map((d) => d.text);
    assert.ok(budgets.some((t) => /interest bill/.test(t)), budgets.join(' | '));
    assert.ok((e.ms.fiscal.purchasesAdj || 0) < 0);
    const old = new SharedEconomy({ seed: 5, init: { debtGDP: 120 }, balance: 1 }); old.run(36);
    assert.ok(e.history.at(-1).budgetGDP > old.history.at(-1).budgetGDP);
  });
});

describe('the cattle station and the live export trade', () => {
  test('the station reads Northern Territory weather, the beef price and the Darwin boats', () => {
    const eco = new SharedEconomy({ seed: 4, liveExportEvents: false }); eco.run(6);
    const s = eco.snapshot('station');
    assert.equal(s.region.state, 'NT'); assert.ok(Number.isFinite(s.commodity.beef) && Number.isFinite(s.region.weather.rainfallAnomaly));
    assert.ok(s.trade.liveExport.open && s.trade.liveExport.demand > 70 && s.trade.liveExport.demand < 140);
    assert.equal(eco.snapshot('kurrajong').trade, undefined);
  });
  test('a suspension shuts the boats, makes the news and lifts again; it never touches the engine', () => {
    const a = new SharedEconomy({ seed: 4, liveExportEvents: false }), b = new SharedEconomy({ seed: 4, liveExportEvents: false });
    a.run(6); b.run(6); b.liveExportShock({ close: true, months: 5 }); a.run(3); b.run(3);
    assert.equal(b.liveExport.open, false); assert.ok(b.liveExport.demand < 20 && a.liveExport.open);
    assert.ok(b.ms.news.some((n) => n.id === 'live_export_ban'));
    a.run(12); b.run(12);
    assert.ok(b.liveExport.open && b.liveExport.demand > 60);
    assert.deepEqual(a.history.map((r) => r.gdpGrowth), b.history.map((r) => r.gdpGrowth));
    const c = SharedEconomy.deserialize(b.serialize()); c.run(4); b.run(4); assert.deepEqual(c.liveExport, b.liveExport);
  });
  test('a save from before the station still loads and runs', () => {
    const e = new SharedEconomy({ seed: 9 }); e.run(5);
    const old = e.serialize(); delete old.ms.liveExport; delete old.ms.weather.zones.barkly;
    const r = SharedEconomy.deserialize(old); r.run(5);
    assert.ok(r.snapshot('station').region.weather && r.liveExport.demand > 0);
  });
  test('left to itself, trade trouble is rare', () => {
    let bans = 0, cuts = 0;
    for (let seed = 1; seed <= 5; seed++) { const e = new SharedEconomy({ seed }); e.run(240); bans += e.ms.news.filter((n) => n.headline === 'Canberra suspends live cattle exports').length; cuts += e.ms.news.filter((n) => /import permits/.test(n.headline)).length; }
    assert.ok(bans <= 8 && cuts >= 2 && cuts <= 30, `bans ${bans}, cuts ${cuts} in 100 years`);
  });
});

describe('balance pass 3: the strength of a rate rise', () => {
  const engine = (overrides) => {
    const s = new Simulation({ id: 'x', profile: 'commonwealth', profileOverrides: { randomEvents: false, noise: 0, ...overrides }, seed: 5, policy: { rbaMode: 'player' } });
    const out = [];
    for (let t = 1; t <= 12; t++) { s.stage({ rbaMode: 'player', cashRate: s.cal.neutralCash + (t > 2 ? 1 : 0) }); s.step(); out.push([s.state.Y, s.state.C, s.state.Idw, s.state.ind.dwellingPrices]); }
    return out;
  };
  test('the rate-channel switches do nothing unless the profile opts in to sub-game feedback', () => {
    for (const p of Object.values(PROFILES)) assert.equal(p.rateChannels, undefined);
    assert.deepEqual(engine({ rateChannels: { cashFlow: 0, building: 0, prices: 0 } }), engine({}));
  });
  test('opted in, a share of 1 is the engine as it was and a smaller share softens the rate rise', () => {
    const base = engine({ subgameFeedback: true });
    assert.deepEqual(engine({ subgameFeedback: true, rateChannels: { cashFlow: 1, building: 1, prices: 1 } }), base);
    const soft = engine({ subgameFeedback: true, rateChannels: { cashFlow: 0.25, building: 0.25, prices: 0.4 } });
    const [Y, C, Idw, hp] = base.at(-1), [Ys, Cs, Idws, hps] = soft.at(-1);
    assert.ok(Ys > Y && Cs > C && Idws > Idw && hps > hp, 'output, spending, building and home prices all fall by less');
  });
  const rise = (balance) => {
    const run = (bump) => { const e = new SharedEconomy({ seed: 4, preset: 'steady', balance, noise: 0 }); e.setSeat('rba', 'player'); const c0 = e.ms.cash; e.run(6); e.setCashRate(c0 + bump); e.run(24); return { gdp: e.sim.state.Y, unemployment: e.history.at(-1).unemployment }; };
    const a = run(1), b = run(0);
    return { gdp: 100 * (a.gdp / b.gdp - 1), u: a.unemployment - b.unemployment };
  };
  test('a cash rate one point higher for two years costs under 1% of GDP and about half a point of unemployment', () => {
    const now = rise(3), was = rise(2);
    assert.ok(now.gdp < -0.4 && now.gdp > -1.0, 'GDP ' + now.gdp);
    assert.ok(now.u > 0.2 && now.u < 0.6, 'unemployment ' + now.u);
    assert.ok(was.gdp < now.gdp - 0.4, `balance 2 was stronger: ${was.gdp} against ${now.gdp}`);
  });
  test('a balance 2 save keeps playing the game it started', () => {
    const a = new SharedEconomy({ seed: 6, balance: 2 }); a.run(7);
    const b = SharedEconomy.deserialize(structuredClone(a.serialize())); a.run(9); b.run(9);
    assert.equal(b.opts.balance, 2); assert.equal(b.sim.profile.rateChannels, undefined); assert.equal(b.sim.p.thetaI, 1.8);
    assert.deepEqual(b.history.map((r) => r.cpi), a.history.map((r) => r.cpi));
    const c = new SharedEconomy({ seed: 6 }); assert.equal(c.sim.profile.rateChannels.cashFlow, 0.25); assert.equal(c.sim.p.thetaI, 1.2);
  });
});
