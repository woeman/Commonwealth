// Institutional presentations: pure classification, significance and text assembly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyKey, originOf, groupsFromEntry, groupFromRba, groupFromBill, groupFromNews, planPresentation, summaryText, spendingDeltaBn, significance, adviserReactions, forecastRows, dataAtDecision, FULL_THRESHOLD } from '../src/ui/institutions/plan.js';
import { Simulation } from '../src/engine/sim.js';
import { adviserBriefing } from '../src/content/advisers.js';

const cash = (from, to) => ({ key: 'cashRate', from, to, label: `Cash rate ${to < from ? 'lowered' : 'raised'} from ${from.toFixed(2)}% to ${to.toFixed(2)}%` });
const entry = (changes, note = null, t = 1) => ({ t, date: 'June quarter 2027', changes, note });
const base = { cinematic: true, still: false, dateLabel: (t) => `Q${t}` };

test('keys map to policy areas', () => {
  assert.equal(classifyKey('cashRate'), 'monetary');
  assert.equal(classifyKey('regime'), 'monetary');
  assert.equal(classifyKey('serviceabilityBuffer'), 'prudential');
  assert.equal(classifyKey('purchasesAdj'), 'fiscal');
  assert.equal(classifyKey('spend.health'), 'fiscal');
  assert.equal(classifyKey('incomeTax'), 'fiscal');
  assert.equal(classifyKey('labourReform'), 'structural');
  assert.equal(classifyKey('migrationMix.skilled'), 'structural');
  assert.equal(classifyKey('lab.confC'), 'hypothetical');
});

test('origin of an implemented entry', () => {
  assert.equal(originOf(entry([], null)), 'player');
  assert.equal(originOf(entry([], 'Autonomous government: Budget 2027–28: settings are broadly appropriate.')), 'government');
  assert.equal(originOf(entry([], 'Treasury Laws Amendment Bill 2027 (No. 1) (passed by the Senate)')), 'parliament');
  assert.equal(originOf(entry([], 'Housing Bill 2027 (No. 2) (amended in the Senate)')), 'parliament');
});

test('one entry splits into scenes by area; lab conditions are never presented', () => {
  const gs = groupsFromEntry(entry([cash(3.6, 3.1), { key: 'purchasesAdj', from: 0, to: 0.004, label: 'Government purchases increased by $11bn a year' },
    { key: 'labourReform', from: 0, to: 0.5, label: 'labourReform: 0.00 → 0.500' }, { key: 'lab.confC', from: 0, to: 0.1, label: 'Hypothetical' }]));
  assert.deepEqual(gs.map((g) => g.scene).sort(), ['cabinet', 'rba', 'treasury']);
  const rba = gs.find((g) => g.scene === 'rba');
  assert.equal(rba.lines[0], 'Cash rate target lowered by 50 basis points to 3.10%.');
  assert.equal(rba.stamp.text, 'Lowered');
  assert.equal(rba.direction, 1);
  const tre = gs.find((g) => g.scene === 'treasury');
  assert.equal(tre.lines[0], 'Government purchases increased by $11bn a year', 'fiscal lines are the entry labels verbatim');
  assert.match(tre.facts[0].value, /\+\$10\.8bn a year/);
  assert.ok(!gs.some((g) => g.lines.some((l) => /Hypothetical/.test(l))));
});

test('spending delta uses the engine conversion', () => {
  assert.equal(Math.round(spendingDeltaBn([{ key: 'spend.health', from: 0.04, to: 0.05 }, { key: 'transfersAdj', from: 0, to: -0.002 }]) * 10) / 10, 21.6);
  assert.equal(spendingDeltaBn([{ key: 'incomeTax', from: 0.235, to: 0.24 }]), 0);
});

test('significance is proportionate', () => {
  const small = groupsFromEntry(entry([cash(3.6, 3.5)]))[0];
  const big = groupsFromEntry(entry([cash(3.6, 3.0)]))[0];
  assert.ok(small.significance < FULL_THRESHOLD, 'a 10bp move is small');
  assert.ok(big.significance >= FULL_THRESHOLD, 'a 60bp move is significant');
  const auto25 = groupFromRba({ from: 3.6, to: 3.35 }, 2, 'Q2');
  assert.ok(auto25.significance < FULL_THRESHOLD, 'routine autonomous 25bp move gets a card');
  const budget = groupsFromEntry(entry([{ key: 'purchasesAdj', from: 0, to: 0.002, label: 'x' }], 'Autonomous government: Budget 2027–28: settings are broadly appropriate.'))[0];
  assert.equal(budget.title, 'Budget 2027–28');
  assert.equal(budget.budget, 'annual');
  assert.ok(budget.significance >= FULL_THRESHOLD, 'the annual budget is an occasion');
  assert.match(budget.reasoning, /^Budget 2027–28/);
  assert.equal(significance({ category: 'shock', changes: [] }), 0.95);
});

test('autonomous RBA move ignored when tiny or when the player set the rate', () => {
  assert.equal(groupFromRba({ from: 3.6, to: 3.601 }, 1, 'Q1'), null);
  const p = planPresentation({ implemented: [entry([cash(3.6, 3.1)])], rba: { from: 3.6, to: 3.1 }, toT: 1 }, base);
  assert.equal(p.groups.filter((g) => g.scene === 'rba').length, 1);
  assert.equal(p.groups[0].origin, 'player');
});

test('bills: vote shown only with a real outcome, with the politics numbers', () => {
  const intro = groupFromBill({ id: 'b1', title: 'Housing Bill 2027 (No. 1)', labels: ['Negative gearing removed'], odds: { pPass: 0.6, pAmend: 0.2, pReject: 0.2, needed: 39 } });
  assert.equal(intro.stamp.text, 'Introduced');
  assert.equal(intro.senate, undefined);
  assert.equal(intro.facts.length, 0);
  const voted = groupFromBill({ id: 'b1', title: 'Housing Bill 2027 (No. 1)', labels: ['Negative gearing removed'], outcome: 'rejected', odds: { pPass: 0.6 } },
    { resolved: { id: 'b1', resolvedAt: 3, odds: { pPass: 0.42, pAmend: 0.3, pReject: 0.28, needed: 39 } }, senate: { gov: 30, opp: 28, left: 10, other: 8 }, date: 'Q3' });
  assert.equal(voted.stamp.text, 'Rejected');
  assert.equal(voted.senate.total, 76);
  assert.ok(voted.facts.some((f) => f.value === '39 of 76'));
  assert.ok(voted.facts.some((f) => /pass 42%/.test(f.value)), 'vote-time odds from the resolved record');
});

test('news: emergency group carries the library headline and body only', () => {
  assert.equal(groupFromNews([{ t: 2, id: 'x', title: 'Minor', headline: 'h', major: false }], 'Q2'), null);
  const g = groupFromNews([{ t: 2, id: 'global_recession', title: 'Global recession', headline: 'World economy slides into recession', body: 'Demand is falling.', major: true }], 'Q2');
  assert.equal(g.headline, 'World economy slides into recession');
  assert.equal(g.body, 'Demand is falling.');
  assert.equal(g.scene, 'emergency');
});

test('plan modes: static, compact, full, playing, damping and press conference', () => {
  const ev = { implemented: [entry([cash(3.6, 3.0), { key: 'purchasesAdj', from: 0, to: 0.01, label: 'Government purchases increased by $27bn a year' }])], toT: 1 };
  assert.equal(planPresentation({}, base).mode, 'none');
  assert.equal(planPresentation(ev, { ...base, cinematic: false }).mode, 'static');
  assert.equal(planPresentation(ev, { ...base, still: true }).mode, 'static');
  assert.equal(planPresentation({ ...ev, playing: true }, base).mode, 'compact');
  const full = planPresentation(ev, base);
  assert.equal(full.mode, 'full');
  assert.equal(full.full[0].scene, 'press', 'a joint monetary and fiscal package is a press conference');
  assert.ok(full.duration <= 5000);
  const damped = planPresentation({ implemented: [entry([cash(3.6, 3.0)], null, 3)], toT: 3 }, { ...base, recentFull: { rba: 2 } });
  assert.equal(damped.mode, 'compact', 'a second boardroom scene within two quarters becomes a card');
  const shock = planPresentation({ implemented: [entry([cash(3.6, 3.0)])], news: [{ t: 1, id: 'pandemic', title: 'Pandemic', headline: 'H', major: true }], toT: 1 }, base);
  assert.equal(shock.full[0].scene, 'emergency');
  assert.equal(shock.full.length, 2);
  assert.ok(shock.duration <= 6000);
  const small = planPresentation({ implemented: [entry([{ key: 'serviceabilityBuffer', from: 3, to: 3.5, label: 'Buffer' }])], toT: 1 }, base);
  assert.equal(small.mode, 'compact');
  assert.ok(small.duration <= 2000);
});

test('summary text names every decision', () => {
  const p = planPresentation({ implemented: [entry([cash(3.6, 3.35)])], bills: [{ id: 'b', title: 'Customs Tariff Bill 2027 (No. 1)', outcome: 'passed', labels: ['tariff'] }], toT: 1 }, base);
  const s = summaryText(p.groups);
  assert.match(s, /Customs Tariff Bill 2027 \(No\. 1\): passed\./);
  assert.match(s, /Cash rate target lowered by 25 basis points to 3\.35%/);
});

test('works with the real simulation: entries, forecast rows, adviser reactions', () => {
  const sim = new Simulation({ profile: 'policymaker', seed: 7 });
  const fromT = sim.state.t;
  sim.stage({ cashRate: 3.1, spend: { health: 0.045 } }, null);
  sim.step();
  const implemented = sim.policyHistory.filter((e) => e.t > fromT);
  const p = planPresentation({ implemented, toT: sim.state.t, fromT }, { ...base, dateLabel: (t) => sim.dateLabel(t) });
  assert.ok(p.groups.some((g) => g.scene === 'rba') && p.groups.some((g) => g.scene === 'treasury'));
  const fc = sim.forecast(4, 4, ['cpi', 'gdpGrowth', 'budgetGDP']);
  const rows = forecastRows(fc, 'cpi');
  assert.equal(rows.length, 4);
  assert.ok(rows.every((r) => Number.isFinite(r.mid) && r.lo <= r.hi));
  const reacts = adviserReactions(adviserBriefing(sim), 'monetary', 1);
  assert.ok(reacts.length >= 1 && reacts.length <= 2);
  for (const r of reacts) assert.ok(r.text.length > 0 && /^(supports|doubts)$/.test(r.view));
  const hist = sim.history.find((x) => x.t === fromT);
  assert.ok(dataAtDecision(hist).some((d) => d.label === 'Cash rate'));
});
