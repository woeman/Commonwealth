// Main Street chapters for Missions 2 and 3: cards are ordinary engine instruments, the town reads the
// simulation, and the card decks keep each mission's lesson (magnitude in 2, no single tool in 3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/engine/sim.js';
import { MISSIONS, instrumentOf } from '../src/content/missions.js';
import { evaluateObjectives } from '../src/edu/objectives.js';
import { starsFor } from '../src/ui/mainstreet/game.js';
import { CHAPTERS, PLAYABLE_IDS, M2_CARDS, M3_CARDS, m2Offer, m3Hands, combineChanges, chapterFrame } from '../src/ui/mainstreet/chapters.js';

const M = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
const fresh = (id) => new Simulation({ profile: 'foundations', ...M[id].scenario });
const keysOf = (o, pre = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keysOf(v, pre + k + '.') : [pre + k]));

/** Play a plan (one id, or an array of ids for a two-handed quarter) through the real engine. */
function play(id, deck, plan) {
  const sim = fresh(id);
  for (let t = 0; t < M[id].duration; t++) {
    const ch = combineChanges([].concat(plan[t] || []).map((c) => deck[c]), sim.policy);
    if (ch) sim.stage(ch);
    sim.step();
  }
  return { sim, res: evaluateObjectives(M[id], sim.history) };
}
const missed = (r) => r.res.filter((x) => !x.met).map((x) => x.id);

test('every playable chapter names a real mission and complete content', () => {
  assert.deepEqual(PLAYABLE_IDS, ['m1a', 'm2', 'm3']);
  for (const id of PLAYABLE_IDS) {
    const ch = CHAPTERS[id], sim = fresh(id);
    assert.ok(M[id], id);
    assert.equal(ch.residents.length, 4);
    for (const r of ch.residents) { const st = ch.residentState(r.id, sim, null); assert.ok(st.status && st.says, `${id} ${r.id}`); assert.ok([-1, 0, 1].includes(st.mood)); }
    const d = ch.dispatch(sim, sim.history.find((r) => r.t === 0));
    assert.ok(d.head && d.body, id);
    assert.ok(ch.intro(M[id].duration).paras.length >= 2);
    for (const hd of ch.hands) assert.ok(hd.offer(sim).length >= 2, `${id} ${hd.id}`);
  }
});

test('Mission 2 and 3 cards only use the mission\'s own instruments', () => {
  for (const [id, deck] of [['m2', M2_CARDS], ['m3', M3_CARDS]]) {
    const sim = fresh(id);
    for (const c of Object.values(deck)) {
      const ch = c.apply(sim.policy);
      if (c.lever === 'none') { assert.equal(ch, null, c.id); continue; }
      for (const k of keysOf(ch)) assert.ok(M[id].instruments.includes(instrumentOf(k)), `${id} ${c.id} uses ${k}`);
      assert.ok(c.title && c.blurb && c.size(sim), c.id);
    }
  }
});

test('Mission 2: a measured tightening earns three stars, over-tightening and doing nothing do not', () => {
  for (const plan of [['hike', 'hike', 'hike'], ['bigHike', 'hike', 'hike'], ['trim', 'trim'], ['hike', 'trim', 'hike']]) {
    const r = play('m2', M2_CARDS, plan);
    assert.deepEqual(missed(r), [], plan.join(','));
    assert.equal(starsFor(r.res).stars, 3);
  }
  assert.ok(missed(play('m2', M2_CARDS, [])).includes('inflation'), 'holding steady leaves inflation high');
  assert.ok(missed(play('m2', M2_CARDS, ['hike'])).includes('inflation'), 'one small rise is not enough');
  const over = missed(play('m2', M2_CARDS, ['bigHike', 'bigHike', 'bigHike']));
  assert.ok(over.includes('no-recession') || over.includes('jobs'), 'three full-point rises should crash the boom');
});

test('Mission 2: the cards on offer follow the cycle', () => {
  const sim = fresh('m2');
  const ids = m2Offer(sim).map((c) => c.id);
  assert.ok(ids.includes('hike') && ids.includes('bigHike') && ids.includes('hold'));
  const { sim: cold } = play('m2', M2_CARDS, ['bigHike', 'bigHike', 'bigHike', 'hold', 'hold']);
  assert.ok(m2Offer(cold).some((c) => c.id === 'ease'), 'easing is offered once the economy has cooled');
});

test('Mission 3: two hands (Reserve Bank and Treasury) can meet every objective together', () => {
  assert.deepEqual(m3Hands.map((h) => h.id), ['rba', 'treasury']);
  const plan = [['bigHike', 'works'], ['hike', 'works'], ['rbaHold', 'capacity'], [], ['cut', 'windBack'], ['cut', 'windBack']];
  const r = play('m3', M3_CARDS, plan);
  assert.deepEqual(missed(r), []);
  assert.equal(starsFor(r.res).stars, 3);
  assert.ok(missed(play('m3', M3_CARDS, [])).length > 0, 'doing nothing fails');
});

test('Mission 3: no plan from a single hand meets every objective (sampled)', () => {
  // deterministic pseudo-random plans from one hand only
  let seed = 12345; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const rba = ['bigHike', 'hike', 'rbaHold', 'cut'], tr = ['works', 'relief', 'capacity', 'windBack', 'tHold'];
  const sensible = [
    ['bigHike', 'hike', 'rbaHold', 'rbaHold', 'cut', 'cut'], ['hike', 'hike', 'hike', 'rbaHold', 'cut', 'cut'], ['bigHike', 'bigHike'],
    ['works', 'works', 'capacity'], ['relief', 'works', 'capacity', 'tHold', 'windBack'], ['capacity', 'capacity'],
  ];
  const plans = [...sensible];
  for (let k = 0; k < 120; k++) { const hand = k % 2 ? rba : tr; plans.push(Array.from({ length: 10 }, () => hand[rnd(hand.length)])); }
  for (const p of plans) assert.ok(missed(play('m3', M3_CARDS, p)).length > 0, `single-hand plan won: ${p.join(',')}`);
});

test('combined changes stage both cards and the town reads only the simulation', () => {
  const sim = fresh('m3');
  const ch = combineChanges([M3_CARDS.hike, M3_CARDS.works], sim.policy);
  assert.equal(ch.cashRate, +(sim.policy.cashRate + 0.5).toFixed(2));
  assert.equal(ch.purchasesAdj, 0.01);
  assert.equal(combineChanges([M3_CARDS.rbaHold, M3_CARDS.tHold], sim.policy), null);
  const f = chapterFrame(CHAPTERS.m3, sim, sim.history.find((r) => r.t === 0));
  sim.stage(ch);
  assert.deepEqual(chapterFrame(CHAPTERS.m3, sim, sim.history.find((r) => r.t === 0)), f, 'staged policy must not change the town');
  assert.ok(f.energy > 0 && f.powerBill > 450, 'the energy shock shows in the power bill');
  const boom = chapterFrame(CHAPTERS.m2, fresh('m2'));
  assert.ok(boom.helpWanted > 0, 'a 3.2% unemployment boom shows help-wanted signs');
  assert.equal(chapterFrame(CHAPTERS.m1a, fresh('m1a')).helpWanted, undefined);
});

test('chapter scoring rewards the mission\'s goal', () => {
  const before = { cpi: 6, unemployment: 3.5, gdpGrowth: 3, outputGap: 2 };
  const s2 = CHAPTERS.m2.score({ before, after: { cpi: 5.7, unemployment: 3.7, gdpGrowth: 2.5, outputGap: 1.5 }, called: true, streak: 2 });
  assert.equal(s2.total, 30 + 50);
  const bust = CHAPTERS.m2.score({ before, after: { cpi: 5.9, unemployment: 6.2, gdpGrowth: -1, outputGap: -2 }, called: false, streak: 0 });
  assert.equal(bust.total, 10 - 40 - 40);
  const s3 = CHAPTERS.m3.score({ before: { cpi: 7, unemployment: 6.5 }, after: { cpi: 7.5, unemployment: 7.1 }, called: null, streak: 0 });
  assert.equal(s3.total, -50 - 60 - 40 - 40);
  // a sound decision during a shock still earns credit against holding steady
  const shock = CHAPTERS.m3.score({ before: { cpi: 6.4, unemployment: 6.1 }, after: { cpi: 6.84, unemployment: 6.21 }, without: { cpi: 7.13, unemployment: 6.38 }, called: null, streak: 0 });
  assert.equal(shock.lines.find((l) => l.id === 'decision').pts, 50);
});
