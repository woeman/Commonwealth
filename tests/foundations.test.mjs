// Foundations lesson readiness: staged-decision detection (instruments AND laboratory conditions),
// story selection gated by the activity's profile, prediction answers for each institution, and the
// fiscal-versus-monetary guide text, which must agree with the activity's own lag parameters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/engine/sim.js';
import { LAG_PRESETS } from '../src/engine/params.js';
import { CHAINS, chainFor } from '../src/content/transmission.js';
import { MISSIONS, MISSION_BY_ID } from '../src/content/missions.js';
import { LESSON_PRESETS } from '../src/content/presets.js';
import { buildPredictions } from '../src/edu/predictions.js';
import { storyScript, evidenceFromPreview, beatFor } from '../src/ui/stories/script.js';
import { stagedDiff, policyKeys, labKeys, hasPolicyChange, chainIdsForDiff, changeLabel, instrumentGuide, LAB_CONDITIONS } from '../src/ui/stories/decision.js';

const foundations = (scenario = {}) => new Simulation({ profile: 'foundations', seed: 5, ...scenario });
const staged = (changes, scenario) => { const sim = foundations(scenario); sim.stage(changes); return sim; };
const diffOf = (sim) => stagedDiff(sim.policy, sim.effectivePolicy);
const chainsOf = (sim) => chainIdsForDiff(diffOf(sim), sim.profile, chainFor);

// ---------------------------------------------------------------- laboratory conditions are detected
test('a laboratory condition alone is a staged change (regression: Foundations ignored lab.*)', () => {
  const sim = staged({ lab: { exports: -0.04 } });
  const d = diffOf(sim);
  assert.deepEqual(Object.keys(d), ['lab.exports']);
  assert.deepEqual(d['lab.exports'], [0, -0.04]);
  assert.deepEqual(labKeys(d), ['lab.exports']);
  assert.deepEqual(policyKeys(d), []);
  assert.equal(hasPolicyChange(d), false, 'a hypothetical condition is not a policy decision');
  // the preview the Foundations view draws really moves, so the projection is not empty
  const pv = sim.preview();
  assert.ok(pv.sNew.Y < pv.sBase.Y, 'lower export demand lowers projected output');
});

test('every laboratory slider is detected, in both directions, and returning it to zero clears it', () => {
  for (const [k] of LAB_CONDITIONS) {
    for (const v of [0.03, -0.03]) {
      const sim = staged({ lab: { [k]: v } });
      assert.deepEqual(Object.keys(diffOf(sim)), ['lab.' + k], `${k} ${v}`);
      sim.stage({ lab: { [k]: 0 } });
      assert.deepEqual(diffOf(sim), {}, `${k} back to 0`);
    }
  }
});

test('a change is measured against the condition already in place, not against zero', () => {
  const sim = staged({ lab: { costs: 0.01 } });
  sim.step();                                   // the lesson's first condition is now in force
  assert.deepEqual(diffOf(sim), {}, 'nothing staged after advancing');
  sim.stage({ lab: { costs: 0.01, productivity: 0.02 } });
  assert.deepEqual(Object.keys(diffOf(sim)), ['lab.productivity'], 'unchanged costs are not re-reported');
});

test('instrument changes are still detected exactly as before', () => {
  const sim = staged({ purchasesAdj: 0.01, cashRate: 3.1, programmes: { training: 0.005 }, serviceabilityBuffer: 3.5 });
  const d = diffOf(sim);
  assert.deepEqual(Object.keys(d).sort(), ['cashRate', 'programmes.training', 'purchasesAdj', 'serviceabilityBuffer']);
  assert.equal(hasPolicyChange(d), true);
  assert.equal(hasPolicyChange(diffOf(staged({ cashRate: 3.1, lab: { confC: 0.02 } }))), true, 'mixed counts as a decision');
});

// ---------------------------------------------------------------- the laboratory stories now trigger
test('laboratory shocks select their stories, and the stories are sized by the model', () => {
  const cases = [
    [{ lab: { exports: -0.04 } }, 'export-collapse', 'X', -1],
    [{ lab: { costs: 0.01 } }, 'energy-shock', null, 0],
    [{ lab: { productivity: 0.02 } }, 'productivity-boom', null, 0],
    [{ lab: { exports: 0.04 } }, 'export-boom', 'X', 1],
    [{ lab: { confC: -0.03 } }, 'household-confidence-down', 'C', -1],
    [{ lab: { confC: 0.03 } }, 'household-confidence-up', 'C', 1],
    [{ lab: { confB: -0.05 } }, 'business-confidence-down', 'I', -1],
    [{ lab: { confB: 0.05 } }, 'business-confidence-up', 'I', 1],
  ];
  for (const [changes, id, measure, dir] of cases) {
    const sim = staged(changes);
    const ids = chainsOf(sim);
    assert.deepEqual(ids, [id], `${JSON.stringify(changes)} -> ${ids}`);
    const s = storyScript(CHAINS.find((c) => c.id === id), evidenceFromPreview(sim, sim.preview()), { level: 'plain', mode: 'preview' });
    assert.ok(s.hasModel, `${id} story uses the model's numbers`);
    assert.ok(s.frames.length > 0);
    if (measure) {
      const flow = s.frames.flatMap((f) => f.flows).find((f) => f.measure === measure && !f.theory);
      assert.ok(flow, `${id} has a model-sized ${measure} flow`);
      assert.equal(flow.dir, dir, `${id} ${measure} moves the way the model says`);
    }
  }
});

test('a laboratory change with no story of its own shows none, rather than a wrong one', () => {
  assert.deepEqual(chainsOf(staged({ lab: { importPrice: 0.05 } })), []);
  assert.deepEqual(chainsOf(staged({ lab: { labour: 0.02 } })), []);
});

test('confidence and export-boom stories: every beat is mapped, and the model moves the way the story says', () => {
  for (const id of ['export-boom', 'household-confidence-down', 'household-confidence-up', 'business-confidence-down', 'business-confidence-up']) {
    const ch = CHAINS.find((c) => c.id === id);
    assert.ok(ch, id);
    for (const st of ch.steps) assert.notEqual(beatFor(ch, st).source, 'generic', `${id}:${st.id} has a beat`);
  }
  // the model's own numbers: lower household confidence cuts spending and output; higher business
  // confidence raises investment
  const flowDir = (changes, id, measure) => {
    const sim = staged(changes);
    const s = storyScript(CHAINS.find((c) => c.id === id), evidenceFromPreview(sim, sim.preview()), { level: 'plain', mode: 'preview' });
    return s.frames.flatMap((f) => f.flows).find((f) => f.measure === measure && !f.theory)?.dir;
  };
  assert.equal(flowDir({ lab: { confC: -0.03 } }, 'household-confidence-down', 'C'), -1, 'household spending falls');
  assert.equal(flowDir({ lab: { confC: -0.03 } }, 'household-confidence-down', 'Y'), -1, 'real GDP falls');
  assert.equal(flowDir({ lab: { confB: 0.05 } }, 'business-confidence-up', 'I'), 1, 'investment rises');
  assert.equal(flowDir({ lab: { exports: 0.04 } }, 'export-boom', 'Y'), 1, 'export boom raises output');
});

// ---------------------------------------------------------------- profile-gated chains
test('the housing channel appears when the activity switches housing on (Mission 6), and not otherwise', () => {
  const m6 = MISSION_BY_ID.m6;
  const withHousing = staged({ cashRate: 1.5 }, m6.scenario);
  assert.ok(withHousing.profile.housing);
  assert.ok(chainsOf(withHousing).includes('housing-channel'), 'Mission 6 rate cut shows the housing channel');
  assert.ok(chainsOf(withHousing).includes('cash-cut'));
  const plain = staged({ cashRate: 3.1 });
  assert.deepEqual(chainsOf(plain), ['cash-cut'], 'default Foundations: no housing or open-economy chain');
  const open = staged({ cashRate: 3.1 }, { profileOverrides: { fxFloat: true } });
  assert.ok(chainsOf(open).includes('cash-cut-open'), 'a floating dollar adds the exchange-rate chain');
});

// ---------------------------------------------------------------- prediction answers per institution
const institutionQ = (sim) => buildPredictions(sim).questions.find((q) => q.id === 'institution');
const correctText = (q) => q.options[q.correct[0]];

test('prediction: APRA lending standards are attributed to APRA, not to fiscal policy (Mission 6)', () => {
  const sim = staged({ serviceabilityBuffer: 4.0 }, MISSION_BY_ID.m6.scenario);
  const q = institutionQ(sim);
  assert.match(correctText(q), /APRA/);
  assert.doesNotMatch(q.explain, /spending, taxation and transfers/i);
  const curve = buildPredictions(sim).questions.find((x) => x.id === 'curve');
  assert.match(curve.explain, /lending standards/i);
  // mixed with a cash-rate change, the question asks specifically about lending standards
  const mixed = institutionQ(staged({ serviceabilityBuffer: 4.0, cashRate: 2.5 }, MISSION_BY_ID.m6.scenario));
  assert.match(mixed.prompt, /lending standards/);
  assert.match(correctText(mixed), /APRA/);
});

test('prediction: fiscal, monetary, supply-side and mixed decisions name the right institution', () => {
  const cases = [
    [{ purchasesAdj: 0.01 }, /Federal Government \(fiscal/, /Federal Government/],
    [{ cashRate: 3.1 }, /Reserve Bank of Australia \(monetary/, /Monetary Policy Board/],
    [{ programmes: { research: 0.005 } }, /Federal Government \(fiscal/, /budget/],
    [{ purchasesAdj: 0.01, cashRate: 3.1 }, /Both the Federal Government and the Reserve Bank/, /cash rate/],
    [{ purchasesAdj: 0.01, programmes: { training: 0.005 } }, /Federal Government \(fiscal/, /budget/],
  ];
  for (const [changes, answer, why] of cases) {
    const q = institutionQ(staged(changes));
    assert.match(correctText(q), answer, JSON.stringify(changes));
    assert.match(q.explain, why, JSON.stringify(changes));
  }
  // regression: a fiscal + supply-side mix used to be explained as a change to "the cash rate (RBA)"
  const q = institutionQ(staged({ purchasesAdj: 0.01, programmes: { training: 0.005 } }));
  assert.doesNotMatch(q.explain, /cash rate/);
});

// ---------------------------------------------------------------- the fiscal vs monetary guide
test('the guide names institution, tool, channel and timing, and its timing follows the lag preset', () => {
  const none = instrumentGuide(LAG_PRESETS.none), simple = instrumentGuide(LAG_PRESETS.simple), real = instrumentGuide(LAG_PRESETS.realistic);
  for (const g of [none, simple, real]) {
    for (const side of ['fiscal', 'monetary']) for (const k of ['who', 'tool', 'channel', 'timing']) assert.ok(g[side][k].length > 10, `${side}.${k}`);
    assert.match(g.fiscal.who, /Federal Government/);
    assert.match(g.monetary.who, /Monetary Policy Board/);
    assert.match(g.monetary.tool, /does not set mortgage/);
    assert.match(g.fiscal.timing, /legislate/, 'fiscal decision lag is named');
  }
  assert.match(none.monetary.timing, /first quarter/);
  assert.match(simple.monetary.timing, /within a year/);
  assert.match(real.monetary.timing, /one to two years/);
  assert.match(none.fiscal.timing, /in full from the next quarter/);
  assert.match(real.fiscal.timing, /build up/);
});

test('every Foundations mission gets a guide consistent with its own simulation', () => {
  for (const m of MISSIONS) {
    const sim = foundations(m.scenario);
    const g = instrumentGuide(sim.p);
    if (sim.p.rateLag >= 0.99) assert.match(g.monetary.timing, /first quarter/, m.id);
    else assert.doesNotMatch(g.monetary.timing, /first quarter/, m.id);
    if (sim.p.gLag < 0.99) assert.match(g.fiscal.timing, /build up/, m.id);
  }
});

test('decision record labels laboratory conditions as hypothetical', () => {
  assert.equal(changeLabel('lab.exports', [0, -0.04]), 'export demand 0% → −4% (hypothetical condition)');
  assert.equal(changeLabel('cashRate', [3.6, 3.1]), 'cash rate 3.60% → 3.10%');
});

test('Foundations text names the Monetary Policy Board, not the old "RBA Board"', () => {
  const texts = [JSON.stringify(MISSIONS), JSON.stringify(LESSON_PRESETS), JSON.stringify(buildPredictions(staged({ cashRate: 3.1 })).questions)];
  for (const t of texts) assert.doesNotMatch(t, /\b(RBA|Reserve Bank) Board\b/);
  const m1c = MISSION_BY_ID.m1c;
  assert.doesNotMatch(m1c.briefing.university, /fiscal acts faster\)/, 'timing claim is qualified');
  assert.match(m1c.briefing.university, /legislate/);
});
