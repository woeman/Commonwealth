// Main Street (Foundations Mission 1a as a game): the game layer reads the engine, never changes it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/engine/sim.js';
import { MISSIONS } from '../src/content/missions.js';
import { evaluateObjectives } from '../src/edu/objectives.js';
import { CARDS, offerCards, townFrame, townMood, RESIDENTS, residentState, dispatch, callAnswer, CALLS, scoreQuarter, starsFor, townChanges } from '../src/ui/mainstreet/game.js';

const M1A = MISSIONS.find((m) => m.id === 'm1a');
const fresh = () => new Simulation({ profile: 'foundations', ...M1A.scenario });

/** Play a list of card ids through the real engine, one card per quarter. */
function playCards(ids) {
  const sim = fresh();
  for (const id of ids) {
    const ch = CARDS[id].apply(sim.policy);
    if (ch) sim.stage(ch);
    sim.step();
  }
  return sim;
}

test('every card is one lever at the mission button size', () => {
  const sim = fresh();
  for (const c of Object.values(CARDS)) {
    const ch = c.apply(sim.policy);
    if (c.lever === 'none') { assert.equal(ch, null); continue; }
    assert.equal(Object.keys(ch).length, 1, c.id);
    const [k, v] = Object.entries(ch)[0];
    assert.ok(['purchasesAdj', 'incomeTax'].includes(k));
    const d = Math.round(Math.abs(v - sim.policy[k]) * 1e4) / 1e4;
    assert.ok(d === 0.005 || d === 0.01, `${c.id} step ${d}`);
  }
});

test('cards on offer follow spare capacity', () => {
  const sim = fresh();
  const ids = offerCards(sim).map((c) => c.id);
  assert.ok(ids.includes('bigBuild') && ids.includes('hold'));
  const hot = playCards(['bigBuild', 'bigBuild', 'bigBuild', 'bigBuild', 'hold']);
  assert.ok(hot.state.ind.outputGap > 0);
  assert.ok(offerCards(hot).some((c) => c.tone === 'contract'));
});

test('a sensible card path meets every mission objective (calibration guard)', () => {
  const sim = playCards(['bigBuild', 'boost', 'hold', 'hold', 'hold', 'hold', 'hold', 'hold']);
  const res = evaluateObjectives(M1A, sim.history);
  assert.deepEqual(res.filter((r) => !r.met).map((r) => r.id), []);
  assert.equal(starsFor(res).stars, 3);
});

test('the game has stakes: doing nothing or over-stimulating both miss objectives', () => {
  const idle = evaluateObjectives(M1A, playCards(Array(8).fill('hold')).history);
  assert.ok(idle.some((r) => !r.met), 'holding steady all game should fail');
  const over = evaluateObjectives(M1A, playCards(Array(4).fill('bigBuild').concat(Array(4).fill('hold'))).history);
  assert.ok(over.some((r) => r.id === 'overshoot' && !r.met), 'four big packages should overheat');
});

test('the town is a pure, bounded function of the simulation', () => {
  const a = fresh(), b = fresh();
  assert.deepEqual(townFrame(a), townFrame(b));
  const f = townFrame(a);
  assert.equal(f.queue, Math.round(a.state.ind.unemployment * 2));
  assert.ok(f.shopsOpen >= 1 && f.shopsOpen <= 6);
  assert.ok(Math.abs(f.coffee - 5) < 1e-9);
  // staging a policy must not change the town (the world never reads staged policy)
  a.stage(CARDS.bigBuild.apply(a.policy));
  const staged = townFrame(a);
  assert.equal(staged.queue, f.queue); assert.equal(staged.shopsOpen, f.shopsOpen);
  const later = playCards(['bigBuild', 'boost', 'hold', 'hold']);
  const g = townFrame(later, a.history.find((r) => r.t === 0));
  assert.ok(g.queue < f.queue && g.shopsOpen >= f.shopsOpen);
  assert.ok(townChanges(f, g).some((c) => c.id === 'queue' && c.good));
});

test('residents and dispatches read the numbers', () => {
  const sim = fresh();
  for (const r of RESIDENTS) { const st = residentState(r.id, sim, null); assert.ok(st.status && st.says, r.id); assert.ok([-1, 0, 1].includes(st.mood)); }
  assert.equal(residentState('mia', sim, null).status, 'Out of work');
  const rec = playCards(['bigBuild', 'boost', 'hold', 'hold', 'hold', 'hold', 'hold']);
  assert.notEqual(residentState('mia', rec, rec.history[rec.history.length - 2]).status, 'Out of work');
  assert.ok(dispatch(sim).head && dispatch(rec).body);
  assert.ok(townMood(rec.state.ind) > townMood(sim.state.ind));
});

test('calls and scoring', () => {
  const q = CALLS[0];
  assert.equal(callAnswer(q, 7.2, 6.9), 0);
  assert.equal(callAnswer(q, 7.2, 7.22), 1);
  assert.equal(callAnswer(q, 7.2, 7.5), 2);
  const before = { unemployment: 7.2, cpi: 1.4, outputGap: -4, employment: 13.7 };
  const after = { unemployment: 6.9, cpi: 1.4, outputGap: -3, employment: 13.75 };
  const without = { ...after, unemployment: 7.1, employment: 13.72 };
  const s = scoreQuarter({ before, after, without, called: true, streak: 2 });
  assert.equal(s.total, 30 + 50);
  assert.equal(s.jobsVsHold, 30000);
  const hot = scoreQuarter({ before, after: { ...after, outputGap: 2, cpi: 3.8 }, without, called: false, streak: 0 });
  assert.equal(hot.total, 30 - 40 - 40);
});

test('the counterfactual clone shares the exogenous path', () => {
  const sim = fresh();
  const alt = sim.clone(); alt.step();
  const ref = fresh(); ref.step();
  assert.equal(alt.state.ind.unemployment, ref.state.ind.unemployment);
});
