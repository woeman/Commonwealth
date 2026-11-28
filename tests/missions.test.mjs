// Calibration and schema tests for Foundations missions, lessons and lecturer presets.
// Run: node --test tests/missions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import { Simulation } from '../src/engine/sim.js';
import { INDICATORS } from '../src/engine/indicators.js';
import { EVENT_BY_ID } from '../src/engine/events.js';
import { MISSIONS, MISSION_BY_ID, CAMPAIGN, REFERENCE_SOLUTIONS, ACHIEVEMENTS, instrumentOf } from '../src/content/missions.js';
import { LESSONS } from '../src/content/lessons.js';
import { LESSON_PRESETS } from '../src/content/presets.js';
import { evaluateObjectives, economicPerformance } from '../src/edu/objectives.js';
import { reflectionQuestions, revisionTopics, policyStance } from '../src/edu/reflection.js';

const INSTRUMENTS = ['spending', 'tax', 'transfers', 'cash', 'supply', 'apra'];
const DIAGRAMS = ['adas', 'cycle', 'phillips', 'cross', 'basket', 'unemployment', 'fx', 'housing'];
const HIGHLIGHTS = ['indicators', 'adas', 'fiscal', 'rba', 'lab', 'time', 'basket', 'cycle'];
const IND_IDS = new Set(INDICATORS.map((i) => (Array.isArray(i) ? i[0] : i.id)));

/** Run a mission with a policy path: in quarter t, stage the changes, then advance. */
function play(mission, path = [], quarters = mission.duration) {
  const sim = new Simulation(mission.scenario);
  for (let t = 0; t < quarters; t++) {
    for (const p of path) if (p.t === t) sim.stage(structuredClone(p.changes), 'test');
    sim.step();
  }
  return sim;
}

/** Flatten a changes object into policy keys ('programmes.training', 'cashRate', ...). */
function keysOf(changes, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(changes)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...keysOf(v, prefix + k + '.'));
    else out.push(prefix + k);
  }
  return out;
}

// an objective metric must be a registered indicator or at least present in the mission's own indicator record
const metricOk = (m, mission) => {
  const base = m.replace(/^(pctChange|change):/, '');
  return IND_IDS.has(base) || Number.isFinite(new Simulation(mission.scenario).state.ind[base]);
};

// ---------------------------------------------------------------------------
test('mission schema is complete and consistent', () => {
  const ids = new Set();
  const achIds = new Set(ACHIEVEMENTS.map((a) => a.id));
  for (const m of MISSIONS) {
    assert.ok(!ids.has(m.id), `duplicate id ${m.id}`); ids.add(m.id);
    for (const k of ['id', 'module', 'number', 'title', 'subtitle', 'briefing', 'learningOutcomes', 'concepts', 'scenario', 'instruments', 'controls', 'diagrams', 'duration', 'predictions', 'hints', 'objectives', 'debrief', 'reflection', 'achievements']) {
      assert.ok(m[k] !== undefined, `${m.id} missing ${k}`);
    }
    assert.ok(m.briefing.plain && m.briefing.university, `${m.id} briefing`);
    assert.ok(m.debrief.plain && m.debrief.university, `${m.id} debrief`);
    assert.ok(/fictional/i.test(m.briefing.plain), `${m.id}: plain briefing must say the scenario is fictional`);
    assert.ok(m.module >= 1 && m.module <= 11);
    assert.ok(['buttons', 'sliders'].includes(m.controls));
    for (const i of m.instruments) assert.ok(INSTRUMENTS.includes(i), `${m.id} instrument ${i}`);
    for (const d of m.diagrams) assert.ok(DIAGRAMS.includes(d), `${m.id} diagram ${d}`);
    for (const h of m.hints) assert.match(h.at, /^(start|quarter:\d+|condition:[a-z ]+)$/, `${m.id} hint ${h.at}`);
    for (const a of m.achievements) assert.ok(achIds.has(a), `${m.id} achievement ${a}`);
    assert.ok(m.reflection.length >= 3, `${m.id} reflection`);
    for (const o of m.objectives) {
      assert.ok(o.id && o.text && o.metric && o.op && o.when, `${m.id} objective fields`);
      assert.ok(metricOk(o.metric, m), `${m.id} unknown metric ${o.metric}`);
      assert.ok(['<', '>', '<=', '>=', 'between'].includes(o.op));
      assert.ok(['final', 'all', 'any', 'average'].includes(o.when));
      if (o.op === 'between') assert.ok(Array.isArray(o.value) && o.value[0] < o.value[1]);
    }
    for (const s of m.scenario.scripted || []) assert.ok(EVENT_BY_ID[s.id], `${m.id} unknown event ${s.id}`);
    assert.ok(REFERENCE_SOLUTIONS[m.id], `${m.id} has no reference solution`);
  }
  assert.ok(MISSIONS.filter((m) => m.optional).length >= 2, 'at least two optional challenges');
  // spec-required scenario flags
  assert.equal(MISSION_BY_ID.m4.scenario.profileOverrides.fxFloat, true);
  assert.ok(MISSION_BY_ID.m4.scenario.scripted.some((s) => s.id === 'commodity_collapse'));
  assert.ok(MISSION_BY_ID.m5.instruments.includes('supply'));
  assert.equal(MISSION_BY_ID.m6.scenario.profileOverrides.housing, true);
  assert.equal(MISSION_BY_ID.m6.scenario.profileOverrides.finance, 'simple');
  assert.ok(MISSION_BY_ID.m6.instruments.includes('apra'));
  assert.equal(MISSION_BY_ID.m7.scenario.profileOverrides.autonomousRBA, true);
  assert.equal(MISSION_BY_ID.m7.scenario.policy.rbaMode, 'auto');
  assert.ok(!MISSION_BY_ID.m7.instruments.includes('cash'), 'the student is Treasurer in Mission 7');
  assert.equal(MISSION_BY_ID.m8.scenario.lags, 'realistic');
  assert.ok(MISSION_BY_ID.m8.scenario.scripted.length >= 2);
  assert.equal(MISSION_BY_ID.m10.requireExplanations, true);
  assert.deepEqual(MISSION_BY_ID.m1a.instruments.filter((i) => i === 'cash'), []);
  assert.deepEqual(MISSION_BY_ID.m1b.instruments, ['cash']);
  assert.ok(MISSION_BY_ID.m1c.instruments.includes('cash') && MISSION_BY_ID.m1c.instruments.includes('spending'));
});

test('campaign covers all eleven modules and references real missions and lessons', () => {
  assert.deepEqual(CAMPAIGN.map((c) => c.module), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const lessonIds = new Set(LESSONS.map((l) => l.id));
  const used = new Set();
  for (const c of CAMPAIGN) {
    assert.ok(c.title && c.summary);
    for (const id of [...c.missions, ...(c.challenges || [])]) { assert.ok(MISSION_BY_ID[id], `unknown mission ${id}`); used.add(id); }
    if (c.lesson) assert.ok(lessonIds.has(c.lesson), `unknown lesson ${c.lesson}`);
    assert.ok(c.missions.length || c.lesson, `module ${c.module} has no content`);
  }
  for (const m of MISSIONS) assert.ok(used.has(m.id), `${m.id} is not in the campaign`);
});

// ---------------------------------------------------------------------------
for (const m of MISSIONS) {
  test(`${m.id} (${m.title}${m.subtitle ? ': ' + m.subtitle : ''}) is calibrated`, () => {
    // (a) quarter-0 indicators match the briefing figures
    const s0 = new Simulation(m.scenario).state.ind;
    const map = { growth: 'gdpGrowth', inflation: 'cpi', unemployment: 'unemployment', cash: 'cash' };
    for (const [k, ind] of Object.entries(map)) {
      if (m.start[k] === undefined) continue;
      assert.ok(Math.abs(s0[ind] - m.start[k]) <= 0.15, `${m.id} quarter-0 ${k}: briefing ${m.start[k]}, engine ${s0[ind].toFixed(2)}`);
    }

    // (b) doing nothing fails at least one objective
    const idle = play(m, []);
    const idleRes = evaluateObjectives(m, idle.history);
    assert.ok(idleRes.some((r) => !r.met), `${m.id}: a no-action run should fail at least one objective`);

    // (c) the textbook reference path meets every objective
    const ref = play(m, REFERENCE_SOLUTIONS[m.id]);
    const res = evaluateObjectives(m, ref.history);
    const failed = res.filter((r) => !r.met).map((r) => `${r.id}: ${r.detail}`);
    assert.deepEqual(failed, [], `${m.id}: reference path fails objectives`);
    assert.ok(res.every((r) => r.pending === false), 'objectives are settled at the end of the mission');

    // (d) reference path only uses the mission's instruments
    for (const step of REFERENCE_SOLUTIONS[m.id]) {
      for (const key of keysOf(step.changes)) {
        const inst = instrumentOf(key);
        assert.ok(inst, `${m.id}: ${key} is not a Foundations instrument`);
        assert.ok(m.instruments.includes(inst), `${m.id}: reference uses ${inst}, which is not available`);
      }
      assert.ok(step.t >= 0 && step.t < m.duration);
    }
  });
}

test('1a uses fiscal policy only and 1b uses monetary policy only', () => {
  const inst = (id) => new Set(REFERENCE_SOLUTIONS[id].flatMap((s) => keysOf(s.changes).map(instrumentOf)));
  for (const i of inst('m1a')) assert.ok(['spending', 'tax'].includes(i), `1a uses ${i}`);
  assert.deepEqual([...inst('m1b')], ['cash']);
});

test('Mission 3 cannot be solved with any single instrument', () => {
  const m = MISSION_BY_ID.m3;
  const range = (a, b, s) => { const r = []; for (let x = a; x <= b + 1e-9; x += s) r.push(+x.toFixed(4)); return r; };
  const meets = (path) => evaluateObjectives(m, play(m, path).history).every((r) => r.met);
  const families = {
    cash: { key: 'cashRate', vals: range(1, 8, 0.5) },
    spending: { key: 'purchasesAdj', vals: range(-0.03, 0.04, 0.01) },
    tax: { key: 'incomeTax', vals: range(0.19, 0.28, 0.015) },
    transfers: { key: 'transfersAdj', vals: range(-0.02, 0.04, 0.01) },
  };
  const winners = [];
  // two-step paths (change at the start and again a year later)
  for (const [name, { key, vals }] of Object.entries(families)) {
    for (const a of vals) for (const b of vals) {
      if (meets([{ t: 0, changes: { [key]: a } }, { t: 4, changes: { [key]: b } }])) winners.push(`${name} ${a}->${b}`);
    }
  }
  // three-step cash-rate paths, the most flexible single instrument
  const cv = range(2.5, 6.5, 0.5);
  for (const a of cv) for (const b of cv) for (const c of cv) {
    if (meets([{ t: 0, changes: { cashRate: a } }, { t: 2, changes: { cashRate: b } }, { t: 5, changes: { cashRate: c } }])) winners.push(`cash ${a}->${b}->${c}`);
  }
  // supply-side programmes alone
  const pv = range(0, 0.01, 0.0025);
  for (const tr of pv) for (const rs of pv) for (const inf of pv) {
    if (meets([{ t: 0, changes: { programmes: { training: tr, research: rs, infrastructure: inf } } }])) winners.push(`supply ${tr}/${rs}/${inf}`);
  }
  assert.deepEqual(winners, [], 'single-instrument paths should not meet every Mission 3 objective');
  // ...while a combination does (the reference path)
  const refKeys = new Set(REFERENCE_SOLUTIONS.m3.flatMap((s) => keysOf(s.changes).map(instrumentOf)));
  assert.ok(refKeys.size >= 2, 'the Mission 3 reference combines instruments');
});

test('Mission 6: the cash rate alone cannot meet every housing objective', () => {
  const m = MISSION_BY_ID.m6;
  const vals = [2, 2.5, 3, 3.5, 4, 4.5];
  for (const a of vals) for (const b of vals) {
    const ok = evaluateObjectives(m, play(m, [{ t: 0, changes: { cashRate: a } }, { t: 4, changes: { cashRate: b } }]).history).every((r) => r.met);
    assert.ok(!ok, `cash ${a}->${b} met every objective`);
  }
});

test('Mission 7: the RBA reacts on its own', () => {
  const sim = play(MISSION_BY_ID.m7, []);
  const cash = sim.history.filter((h) => h.t >= 0).map((h) => h.cash);
  assert.ok(new Set(cash.map((c) => c.toFixed(2))).size > 1, 'cash rate should move without the student');
});

test('missions are deterministic', () => {
  for (const id of ['m3', 'm8', 'm10']) {
    const a = play(MISSION_BY_ID[id], REFERENCE_SOLUTIONS[id]).history.at(-1);
    const b = play(MISSION_BY_ID[id], REFERENCE_SOLUTIONS[id]).history.at(-1);
    assert.equal(a.gdpGrowth, b.gdpGrowth); assert.equal(a.cpi, b.cpi);
  }
});

// ---------------------------------------------------------------------------
test('evaluateObjectives handles partial histories and derived metrics', () => {
  const m = MISSION_BY_ID.m5;
  const sim = new Simulation(m.scenario);
  sim.step(); sim.step();
  const r = evaluateObjectives(m, sim.history);
  assert.equal(r.length, m.objectives.length);
  for (const x of r) { assert.equal(typeof x.met, 'boolean'); assert.ok('value' in x && x.detail); }
  assert.ok(r.find((x) => x.id === 'capacity').pending, 'final objectives are pending mid-mission');
  assert.ok(r.find((x) => x.id === 'capacity').value > 0, 'pctChange metric computed');
  // synthetic pre-history is ignored
  assert.ok(sim.history.some((h) => h.synthetic));
});

test('economicPerformance scores are 0–100 with comments, and separate from understanding', () => {
  for (const id of ['m1a', 'm2', 'm8']) {
    const m = MISSION_BY_ID[id];
    for (const path of [[], REFERENCE_SOLUTIONS[id]]) {
      const perf = economicPerformance(play(m, path).history, m);
      for (const k of ['inflationStability', 'growth', 'unemployment', 'volatility', 'fiscalSustainability', 'objectives']) {
        assert.ok(perf[k].score >= 0 && perf[k].score <= 100, `${id} ${k} ${perf[k].score}`);
        assert.ok(typeof perf[k].comment === 'string' && perf[k].comment.length > 10);
      }
      assert.ok(!('understanding' in perf));
    }
  }
  const m = MISSION_BY_ID.m1a;
  const idle = economicPerformance(play(m, []).history, m);
  const good = economicPerformance(play(m, REFERENCE_SOLUTIONS.m1a).history, m);
  assert.ok(good.unemployment.score > idle.unemployment.score);
  assert.ok(good.objectives.score > idle.objectives.score);
});

test('reflection questions reflect what actually happened', () => {
  const m = MISSION_BY_ID.m1a;
  const sim = play(m, REFERENCE_SOLUTIONS.m1a);
  const qs = reflectionQuestions(m, sim.history, sim.policyHistory);
  assert.ok(qs.length >= 3 && qs.length <= 5);
  assert.equal(policyStance(sim.policyHistory, m).fiscal, 'expansionary');
  assert.ok(qs.some((q) => /expansionary fiscal policy reduced unemployment, but inflation increased/.test(q)), qs.join('\n'));
  // contractionary monetary policy in Mission 2
  const m2 = MISSION_BY_ID.m2;
  const s2 = play(m2, REFERENCE_SOLUTIONS.m2);
  const q2 = reflectionQuestions(m2, s2.history, s2.policyHistory);
  assert.ok(q2.some((q) => /contractionary monetary policy/.test(q)), q2.join('\n'));
  assert.ok(q2.some((q) => /disinflation and deflation/.test(q)));
  // no action
  const s3 = play(m, []);
  const q3 = reflectionQuestions(m, s3.history, s3.policyHistory);
  assert.ok(q3.length >= 3 && q3.some((q) => /did not change policy/.test(q)));
  for (const mm of MISSIONS) {
    const s = play(mm, REFERENCE_SOLUTIONS[mm.id]);
    const qq = reflectionQuestions(mm, s.history, s.policyHistory);
    assert.ok(qq.length >= 3 && qq.length <= 5, `${mm.id}: ${qq.length} questions`);
  }
});

test('revisionTopics ranks weak concepts', () => {
  const r = revisionTopics({
    'ad-shift': { correct: 1, total: 4 },
    'sras-shift': { correct: 3, total: 5 },
    lags: { correct: 5, total: 5 },
    'inflation-vs-price-level': { correct: 0, total: 1, misconceptions: ['falling-inflation-means-falling-prices'] },
  });
  assert.deepEqual(r.map((x) => x.concept).sort(), ['ad-shift', 'inflation-vs-price-level', 'sras-shift']);
  assert.equal(r[r.length - 1].concept, 'sras-shift');
  assert.equal(r[r.length - 1].priority, 'medium');
  assert.ok(r.every((x) => x.title && x.reason));
});

// ---------------------------------------------------------------------------
test('lecturer presets: fifteen complete activities that run in the engine', () => {
  assert.equal(LESSON_PRESETS.length, 15);
  const ids = new Set();
  for (const p of LESSON_PRESETS) {
    assert.ok(!ids.has(p.id)); ids.add(p.id);
    for (const k of ['id', 'title', 'description', 'learningObjectives', 'suggestedDuration', 'instructions', 'discussionQuestions', 'markingGuide', 'scenario', 'instruments', 'diagrams', 'duration', 'predictions']) {
      assert.ok(p[k] !== undefined, `${p.id} missing ${k}`);
    }
    assert.ok(p.learningObjectives.length && p.instructions.length && p.discussionQuestions.length && p.markingGuide.length);
    for (const g of p.markingGuide) assert.ok(g.question && g.modelAnswer && g.criteria.length);
    for (const i of p.instruments) assert.ok(INSTRUMENTS.includes(i), `${p.id} instrument ${i}`);
    for (const d of p.diagrams) assert.ok(DIAGRAMS.includes(d), `${p.id} diagram ${d}`);
    for (const s of p.scenario.scripted || []) assert.ok(EVENT_BY_ID[s.id], `${p.id} unknown event ${s.id}`);
    const sim = new Simulation(p.scenario);
    for (let t = 0; t < p.duration; t++) sim.step();
    for (const k of ['gdpGrowth', 'cpi', 'unemployment']) assert.ok(Number.isFinite(sim.state.ind[k]), `${p.id} ${k}`);
  }
  const exp = LESSON_PRESETS.find((p) => p.groups);
  assert.deepEqual(exp.groups.map((g) => g.id), ['A', 'B', 'C', 'D']);
  assert.deepEqual(exp.groups.find((g) => g.id === 'D').instruments, []);
  assert.ok(Number.isInteger(exp.scenario.seed));
  // identical seed and shocks: two runs of the control group are identical
  const a = new Simulation(exp.scenario), b = new Simulation(exp.scenario);
  for (let t = 0; t < exp.duration; t++) { a.step(); b.step(); }
  assert.equal(a.state.ind.gdpGrowth, b.state.ind.gdpGrowth);
});

test('lessons: modules 1, 2, 3, 6 and 7 with valid steps that run', () => {
  assert.deepEqual(LESSONS.map((l) => l.module).sort((x, y) => x - y), [1, 2, 3, 6, 7]);
  for (const l of LESSONS) {
    assert.ok(l.id && l.title && l.scenario && l.steps.length >= 5);
    const sim = new Simulation(l.scenario);
    for (const s of l.steps) {
      assert.ok(typeof s.text === 'string' && s.text.length > 0);
      if (s.highlight) assert.ok(HIGHLIGHTS.includes(s.highlight), `${l.id} highlight ${s.highlight}`);
      if (s.question) {
        assert.ok(s.question.prompt && s.question.explain);
        assert.ok(Number.isInteger(s.question.answer) && s.question.answer >= 0 && s.question.answer < s.question.options.length);
      }
      if (s.action?.type === 'stage') sim.stage(structuredClone(s.action.changes));
      if (s.action?.type === 'advance') for (let k = 0; k < s.action.quarters; k++) sim.step();
    }
    assert.ok(Number.isFinite(sim.state.ind.gdpGrowth));
  }
  // the AD lesson's lab changes are labelled as hypothetical conditions, not policy
  const ad = LESSONS.find((l) => l.module === 2);
  assert.ok(ad.steps.some((s) => s.action?.changes?.lab));
  assert.ok(ad.steps.some((s) => /hypothetical/i.test(s.text)));
});

test('lesson claims hold in the engine', () => {
  // Module 6: inflation falls but the price level keeps rising
  const inf = LESSONS.find((l) => l.module === 6);
  const sim = new Simulation(inf.scenario);
  const pi0 = sim.state.ind.cpi, p0 = sim.state.ind.priceLevel;
  for (const s of inf.steps) {
    if (s.action?.type === 'stage') sim.stage(structuredClone(s.action.changes));
    if (s.action?.type === 'advance') for (let k = 0; k < s.action.quarters; k++) sim.step();
  }
  assert.ok(sim.state.ind.cpi < pi0 - 0.5 && sim.state.ind.cpi > 0);
  assert.ok(sim.state.ind.priceLevel > p0);
  // Module 7: training lowers the natural rate
  const un = LESSONS.find((l) => l.module === 7);
  const s7 = new Simulation(un.scenario);
  const n0 = s7.state.ind.naturalRate;
  for (const s of un.steps) {
    if (s.action?.type === 'stage') s7.stage(structuredClone(s.action.changes));
    if (s.action?.type === 'advance') for (let k = 0; k < s.action.quarters; k++) s7.step();
  }
  assert.ok(s7.state.ind.naturalRate < n0 - 0.05);
});
