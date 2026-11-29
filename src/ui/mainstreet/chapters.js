// Main Street chapters: each Foundations mission that plays as a town game supplies one chapter.
// Pure and DOM-free, like game.js. A chapter says which cards are on offer, who lives in the town and
// what they read, what the Gazette reports, which call the student makes and how a quarter scores.
// Every number the town shows is read from the national simulation (sim.state.ind, sim.history); the
// cards are ordinary engine instruments, so each mission's objectives, calibration and report card are
// unchanged. Thresholds in residents' lines are illustrative storytelling choices.
//
//   m1a  Escape the Recession   one hand (Treasury), recession: the original Main Street (game.js)
//   m2   The Inflation Crisis   one hand (Treasury or Reserve Bank), a boom running too hot
//   m3   The Stagflation Dilemma two hands each quarter (Reserve Bank and Treasury), an energy shock

import * as m1 from './game.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pct = (v, d = 1) => `${(+v).toFixed(d)}%`;
const r2 = (v) => Math.round(v * 100) / 100;
const r4 = (v) => Math.round(v * 10000) / 10000;
const { dollars } = m1;

/** Quarter-on-quarter percentage change of an indicator from the history. */
function qChange(sim, key) {
  const h = sim.history, n = h.length;
  if (n < 2) return 0;
  const a = h[n - 2][key], b = h[n - 1][key];
  return a ? (b / a - 1) * 100 : 0;
}
/** Change in an indicator since last quarter (percentage points). */
function ppChange(sim, key) {
  const h = sim.history, n = h.length;
  return n < 2 ? 0 : h[n - 1][key] - h[n - 2][key];
}

// ================================================================== shared cards
const cashCard = (id, d, extra) => ({
  id, lever: 'cash', hand: 'rba', tone: d > 0 ? 'contract' : 'expand',
  apply: (p) => ({ cashRate: r2(clamp(p.cashRate + d, 0.1, 15)) }),
  size: (sim) => `Cash rate ${pct(sim.policy.cashRate, 2)} → ${pct(clamp(sim.policy.cashRate + d, 0.1, 15), 2)}`,
  cost: 'none', icon: d > 0 ? 'up' : 'down', ...extra,
});
const holdCard = (id, hand, extra) => ({ id, lever: 'none', hand, tone: 'hold', apply: () => null, size: () => 'Settings unchanged', cost: 'none', icon: 'pause', ...extra });

// ================================================================== Mission 2: The Inflation Crisis
const M2_CARDS = {
  hike: cashCard('hike', 0.5, { title: 'Lift the cash rate a half-point', kicker: 'Ask the Reserve Bank', blurb: 'Dearer loans cool borrowing and spending. Works with a lag of a few quarters.' }),
  bigHike: cashCard('bigHike', 1.0, { title: 'Lift the cash rate a full point', kicker: 'A big rate rise', blurb: 'A strong signal that the Bank means business. Too much of this and the boom turns to bust.' }),
  trim: { id: 'trim', lever: 'spending', hand: 'treasury', tone: 'contract', title: 'Defer the new stadium', kicker: 'Spending cut', blurb: 'Push big projects back a couple of years so the government stops competing for tradies and steel.',
    apply: (p) => ({ purchasesAdj: r4(p.purchasesAdj - 0.01) }), size: (sim) => `−$${dollars(sim, 0.01)}bn a year in government purchases`, cost: 'saves', icon: 'scissors' },
  taxRise: { id: 'taxRise', lever: 'tax', hand: 'treasury', tone: 'contract', title: 'Raise income tax', kicker: 'Tax rise', blurb: 'Take a little out of every pay packet. Households spend less and the budget improves.',
    apply: (p) => ({ incomeTax: r4(p.incomeTax + 0.01) }), size: (sim) => `Average income tax rate ${pct(sim.policy.incomeTax * 100)} → ${pct(sim.policy.incomeTax * 100 + 1)}`, cost: 'saves', icon: 'wallet' },
  hold: holdCard('hold', 'any', { title: 'Hold steady', kicker: 'No change', blurb: 'Let the decisions you have already made work through. Rate rises take time to bite.' }),
  ease: cashCard('ease', -0.5, { title: 'Trim the cash rate a half-point', kicker: 'Ease off', blurb: 'If the brakes are on too hard, easing now softens the landing next year.' }),
  restore: { id: 'restore', lever: 'spending', hand: 'treasury', tone: 'expand', title: 'Restart the deferred projects', kicker: 'Spending back on', blurb: 'Put back some of the spending you cut, to cushion a slowdown.',
    apply: (p) => ({ purchasesAdj: r4(Math.min(0, p.purchasesAdj + 0.01)) }), size: (sim) => `+$${dollars(sim, Math.min(0.01, -sim.policy.purchasesAdj))}bn a year in government purchases`, cost: 'some', icon: 'school' },
};

function m2Offer(sim) {
  const ind = sim.state.ind, p = sim.policy;
  const cooling = ind.outputGap < -0.75 || ind.gdpGrowth < 0.5;
  let ids;
  if (cooling) ids = ['hold', 'ease', p.purchasesAdj < 0 ? 'restore' : 'hike', 'hike'];
  else if (ind.cpi > 4 && ind.outputGap > 0) ids = ['hike', 'bigHike', 'trim', 'taxRise', 'hold'];
  else ids = ['hold', 'hike', 'ease', 'trim'];
  return [...new Set(ids)].map((id) => M2_CARDS[id]);
}

const M2_RESIDENTS = [
  { id: 'mia', name: 'Mia', role: 'Electrician, newly qualified', reads: 'Unemployment', look: { skin: '#c99872', hair: '#3a2a1f', shirt: '#17707a', hat: 'cap' } },
  { id: 'cafe', name: 'Priya and Tom', role: 'Run the Corner Café', reads: 'Inflation and spending', look: { skin: '#a87452', hair: '#1d1a18', shirt: '#c0602f', hat: 'none' } },
  { id: 'jas', name: 'Jas', role: 'Nurse, first home loan', reads: 'Mortgage rates', look: { skin: '#8a5a3c', hair: '#141010', shirt: '#6e8f6c', hat: 'none' } },
  { id: 'margaret', name: 'Margaret', role: 'Retired, on her savings', reads: 'Inflation and deposit rates', look: { skin: '#e0b892', hair: '#d8d2c8', shirt: '#6e8f6c', hat: 'none' } },
];

function m2Resident(id, sim) {
  const ind = sim.state.ind;
  switch (id) {
    case 'mia': {
      const u = ind.unemployment;
      if (u < 4) return { mood: 1, status: 'Booked out for months', says: 'Every builder in the district wants me. I put my rates up and they still say yes.' };
      if (u < 5) return { mood: 1, status: 'Plenty of work', says: 'Still busy, but the phone rings a bit less than it did.' };
      if (u <= 6) return { mood: 0, status: 'Work slowing down', says: 'Two jobs postponed this month. Clients are worried about their loans.' };
      return { mood: -1, status: 'Hours cut', says: 'The boss has cut me to four days. The boom is well and truly over.' };
    }
    case 'cafe': {
      const c = ind.cpi, s = qChange(sim, 'consumption');
      if (c > 5) return { mood: -1, status: 'Costs through the roof', says: 'Milk, rent and wages all up again. We have put the flat white up twice this year.' };
      if (c > 3.5) return { mood: 0, status: 'Costs still rising', says: s < 0 ? 'Fewer customers, and our suppliers still put prices up.' : 'Prices are rising more slowly. We might hold ours this quarter.' };
      if (s < -0.3) return { mood: -1, status: 'Quiet tables', says: 'Prices have settled, but people are cutting back on coffee out.' };
      return { mood: 1, status: 'Prices settled', says: 'We have not changed the menu board in months. Regulars are happy.' };
    }
    case 'jas': {
      const mr = ind.mortgageRate, rose = ppChange(sim, 'mortgageRate');
      if (rose > 0.05) return { mood: -1, status: 'Repayments up', says: `Our home loan just went up to ${pct(mr, 2)}. That is our weekend away gone.` };
      if (mr > 7.5) return { mood: -1, status: 'Stretched', says: 'We are paying more on the mortgage than we budgeted for. No new car this year.' };
      if (rose < -0.05) return { mood: 1, status: 'Some relief', says: 'The bank cut our rate. A little more room in the budget.' };
      return { mood: 0, status: 'Watching the rate', says: `Our variable rate is ${pct(mr, 2)}. Every rise means less to spend elsewhere.` };
    }
    case 'margaret': {
      const c = ind.cpi, dep = ind.depositRate, real = dep - c;
      if (c > 5) return { mood: -1, status: 'Savings shrinking', says: `My term deposit pays ${pct(dep)} but prices rise ${pct(c)}. I am going backwards.` };
      if (real > 0) return { mood: 1, status: 'Savings growing again', says: `My deposit earns ${pct(dep)} and prices are up ${pct(c)}. For once I am ahead.` };
      return { mood: 0, status: 'Watching prices', says: 'Prices are still rising faster than my savings earn, but it is getting better.' };
    }
  }
  return { mood: 0, status: '', says: '' };
}

function m2Dispatch(sim, t0) {
  const ind = sim.state.ind, t = sim.state.t;
  if (t === 0) return { head: 'Wattle Bend is booming. Prices are too', body: `Every shop is open and every tradie is booked, but nobody can keep up with demand. Nationally inflation is ${pct(ind.cpi)}, far above the 2–3% target, and unemployment is just ${pct(ind.unemployment)}. Too much spending is chasing too few goods.` };
  if (ind.gdpGrowth < -0.5) return { head: 'From boom to bust', body: `The economy is now ${pct(Math.abs(ind.gdpGrowth))} smaller than a year ago. The brakes went on too hard. Easing now will help next year, not this quarter.` };
  if (ind.unemployment > 5.6) return { head: 'Jobs are starting to go', body: `Unemployment has climbed to ${pct(ind.unemployment)}. Inflation is ${pct(ind.cpi)}. How much more tightening does the town need?` };
  if (ind.cpi <= 3.5 && ind.cpi < (t0?.cpi ?? 6.1)) return { head: 'Inflation is back under control', body: `Inflation is ${pct(ind.cpi)}. Prices are still rising, just more slowly: that is disinflation, not falling prices. Do not over-steer now.` };
  if (ind.outputGap < 0 && ind.cpi > 3.5) return { head: 'The boom has cooled', body: `Output is now below capacity (output gap ${pct(ind.outputGap)}) but inflation is still ${pct(ind.cpi)}. Expectations and contracts keep prices rising for a while after demand cools.` };
  if (ppChange(sim, 'cpi') < -0.1) return { head: 'Inflation has turned', body: `Inflation has eased to ${pct(ind.cpi)}. The decisions you made earlier are starting to bite.` };
  return { head: 'Still running hot', body: `Inflation is ${pct(ind.cpi)} and the output gap is ${pct(ind.outputGap)}. Spending is still more than the economy can produce.` };
}

const M2_CALLS = [
  { id: 'prices', metric: 'cpi', concept: 'demand-pull', ask: 'Next quarter, will inflation be…', options: ['Lower', 'About the same', 'Higher'], eps: 0.05 },
  { id: 'queue', metric: 'unemployment', concept: 'phillips-curve', ask: 'Next quarter, will unemployment be…', options: ['Lower', 'About the same', 'Higher'], eps: 0.05 },
];

function m2Score({ before, after, without, called, streak }) {
  const lines = [];
  const di = before.cpi - after.cpi;
  lines.push({ id: 'prices', label: di >= 0 ? 'Inflation cooled' : 'Inflation rose', pts: Math.round(di * 10) * 10 });
  if (after.unemployment > 6) lines.push({ id: 'jobs', label: 'Unemployment above 6%', pts: -40 });
  if (after.gdpGrowth < -0.5) lines.push({ id: 'bust', label: 'Severe downturn', pts: -40 });
  vsHoldLine(lines, after, without, 'm2');
  if (called != null) lines.push(callLine(called, streak));
  return { lines, total: sum(lines) };
}

// ================================================================== Mission 3: The Stagflation Dilemma
const PROG_STEP = 0.004; // per programme, share of potential GDP: the reference package
const M3_CARDS = {
  bigHike: cashCard('bigHike', 1.0, { title: 'Lift rates a full point', kicker: 'Fight inflation hard', blurb: 'Stops price rises becoming a habit and lifts the dollar, which makes imports cheaper. Costs jobs.' }),
  hike: cashCard('hike', 0.5, { title: 'Lift rates a half-point', kicker: 'Lean against inflation', blurb: 'A firmer rate keeps inflation expectations in check, at some cost to spending.' }),
  rbaHold: holdCard('rbaHold', 'rba', { title: 'Hold the cash rate', kicker: 'Wait and see', blurb: 'The energy shock should fade on its own. Will inflation fade with it?' }),
  cut: cashCard('cut', -0.5, { title: 'Cut rates a half-point', kicker: 'Support jobs', blurb: 'Cheaper loans support spending and jobs, but add to demand while prices are already rising.' }),
  works: { id: 'works', lever: 'spending', hand: 'treasury', tone: 'expand', title: 'Fund public works', kicker: 'Support jobs', blurb: 'Roads, rail and repairs keep crews working while firms hold back.',
    apply: (p) => ({ purchasesAdj: r4(p.purchasesAdj + 0.01) }), size: (sim) => `+$${dollars(sim, 0.01)}bn a year in government purchases`, cost: 'big', icon: 'rail' },
  relief: { id: 'relief', lever: 'transfers', hand: 'treasury', tone: 'expand', title: 'Energy bill relief', kicker: 'Cash to households', blurb: 'Payments to help families with power bills. Most of it gets spent, which also adds to demand.',
    apply: (p) => ({ transfersAdj: r4(p.transfersAdj + 0.01) }), size: (sim) => `+$${dollars(sim, 0.01)}bn a year in transfer payments`, cost: 'big', icon: 'wallet' },
  capacity: { id: 'capacity', lever: 'supply', hand: 'treasury', tone: 'supply', title: 'Skills, research and grid upgrades', kicker: 'Supply side', blurb: 'Train workers, fund research and upgrade infrastructure. Lifts what the economy can produce, slowly.',
    apply: (p) => ({ programmes: { training: r4(p.programmes.training + PROG_STEP), research: r4(p.programmes.research + PROG_STEP), infrastructure: r4(p.programmes.infrastructure + PROG_STEP) } }),
    size: (sim) => `+$${dollars(sim, PROG_STEP * 3)}bn a year across three programmes`, cost: 'big', icon: 'gear' },
  windBack: { id: 'windBack', lever: 'spending', hand: 'treasury', tone: 'contract', title: 'Wind back the support', kicker: 'Repair the budget', blurb: 'As the shock fades, pull back spending so the deficit does not linger.',
    apply: (p) => (p.purchasesAdj > 0 ? { purchasesAdj: r4(Math.max(0, p.purchasesAdj - 0.01)) } : { transfersAdj: r4(Math.max(0, p.transfersAdj - 0.01)) }),
    size: (sim) => (sim.policy.purchasesAdj > 0 ? `−$${dollars(sim, Math.min(0.01, sim.policy.purchasesAdj))}bn a year in government purchases` : `−$${dollars(sim, Math.min(0.01, sim.policy.transfersAdj))}bn a year in transfer payments`), cost: 'saves', icon: 'scissors' },
  tHold: holdCard('tHold', 'treasury', { title: 'Hold the budget', kicker: 'No change', blurb: 'Keep today\'s spending and tax settings.' }),
};

const m3Hands = [
  { id: 'rba', title: 'Reserve Bank: pick one', offer: (sim) => ['bigHike', 'hike', 'rbaHold', 'cut'].map((id) => M3_CARDS[id]).filter((c) => c.id !== 'cut' || sim.policy.cashRate > 0.6) },
  { id: 'treasury', title: 'Treasury: pick one', offer: (sim) => {
    const p = sim.policy, ids = ['works', 'relief'];
    if (p.programmes.training < PROG_STEP * 2 - 1e-9) ids.push('capacity');
    if (p.purchasesAdj > 0 || p.transfersAdj > 0) ids.push('windBack');
    ids.push('tHold');
    return ids.map((id) => M3_CARDS[id]);
  } },
];

const M3_RESIDENTS = [
  { id: 'ruth', name: 'Ruth', role: 'Runs the timber mill', reads: 'Energy prices and output', look: { skin: '#e0b892', hair: '#7a4a2a', shirt: '#8e3d1d', hat: 'hard' } },
  { id: 'mia', name: 'Mia', role: 'Apprentice electrician', reads: 'Unemployment', look: { skin: '#c99872', hair: '#3a2a1f', shirt: '#17707a', hat: 'cap' } },
  { id: 'cafe', name: 'Priya and Tom', role: 'Run the Corner Café', reads: 'Real household income', look: { skin: '#a87452', hair: '#1d1a18', shirt: '#c0602f', hat: 'none' } },
  { id: 'margaret', name: 'Margaret', role: 'Retired, on her savings', reads: 'Inflation', look: { skin: '#e0b892', hair: '#d8d2c8', shirt: '#6e8f6c', hat: 'none' } },
];

function m3Resident(id, sim) {
  const ind = sim.state.ind;
  switch (id) {
    case 'ruth': {
      const e = ind.energyPrice, de = ppChange(sim, 'energyPrice');
      if (de > 1 || (e > 110 && sim.state.t === 0)) return { mood: -1, status: 'Power bill soaring', says: 'Our electricity bill is up again. Every log we cut costs more to mill.' };
      if (e > 110) return { mood: ind.outputGap > -2.5 ? 0 : -1, status: 'Costs still high', says: ind.outputGap > -2.5 ? 'Power is dear, but orders are holding up. We are keeping both shifts.' : 'Power is dear and orders are down. We have cut a shift.' };
      return { mood: 1, status: 'Costs coming down', says: 'Energy prices are finally easing. We can price our timber properly again.' };
    }
    case 'mia': {
      const u = ind.unemployment;
      if (u > 6.8) return { mood: -1, status: 'Out of work', says: 'The mill let the apprentices go first. Nobody is taking anyone on.' };
      if (u > 6.2) return { mood: 0, status: 'Hanging on', says: 'I still have my apprenticeship, but my hours have been cut.' };
      return { mood: 1, status: 'Steady work', says: ppChange(sim, 'unemployment') < 0 ? 'Firms are hiring again. The public works helped.' : 'Work is steady. Solar installs are keeping me busy.' };
    }
    case 'cafe': {
      const y = ind.realYdGrowthQ ?? 0;
      if (y < -0.3) return { mood: -1, status: 'Customers squeezed', says: 'Power bills are eating everyone\'s pay. People skip the second coffee.' };
      if (y < 0.3) return { mood: 0, status: 'Getting by', says: 'Trade is flat. Our own power bill takes most of the margin.' };
      return { mood: 1, status: 'Trade picking up', says: 'People have a bit more to spend again. Saturdays are busy.' };
    }
    case 'margaret': {
      const c = ind.cpi;
      if (c > 7) return { mood: -1, status: 'Prices running away', says: 'Power, petrol, groceries. Everything is up. My savings buy less every month.' };
      if (c > 4) return { mood: 0, status: 'Prices still high', says: ppChange(sim, 'cpi') < 0 ? 'Prices are still rising, but not as fast. I hope it keeps easing.' : 'Prices are still climbing. I am worried this becomes the new normal.' };
      return { mood: 1, status: 'Prices steadier', says: 'The shopping costs about what it did last season. What a relief.' };
    }
  }
  return { mood: 0, status: '', says: '' };
}

function m3Dispatch(sim, t0) {
  const ind = sim.state.ind, t = sim.state.t;
  const shock = sim.ctx?.env?.active?.some((e) => e.id === 'energy_crisis');
  if (t === 0) return { head: 'The power bill that broke the town', body: `A global energy crisis has sent gas, electricity and fuel prices soaring. The mill's power bill has jumped and it has cut a shift. Nationally inflation is ${pct(ind.cpi)} while growth has stalled at ${pct(ind.gdpGrowth)} and unemployment is ${pct(ind.unemployment)}. Prices up and jobs down at the same time: stagflation. One tool will not fix both, so this time you play two cards a quarter.` };
  if (ind.cpi > 7.4) return { head: 'Inflation is spiralling', body: `Inflation has hit ${pct(ind.cpi)}. If people come to expect prices to keep climbing, wages and prices chase each other upward. Someone has to lean against it.` };
  if (ind.unemployment > 6.9) return { head: 'The job queue is lengthening', body: `Unemployment is ${pct(ind.unemployment)}. Fighting inflation is costing jobs. Can the budget cushion the blow?` };
  if (!shock && ind.cpi > 3) return { head: 'The energy shock is passing', body: `World energy prices have stopped rising, but inflation is still ${pct(ind.cpi)}. Is it time to ease off, or would that let inflation settle high?` };
  if (ind.cpi <= 3) return { head: 'Inflation is back near target', body: `Inflation is ${pct(ind.cpi)} and unemployment ${pct(ind.unemployment)}. Now watch the budget: the deficit is ${pct(Math.abs(ind.budgetGDP))} of GDP.` };
  if (ppChange(sim, 'cpi') < -0.1) return { head: 'Prices are easing', body: `Inflation has slowed to ${pct(ind.cpi)}. Unemployment is ${pct(ind.unemployment)}. Keep both in view.` };
  return { head: 'Still caught in the squeeze', body: `Inflation is ${pct(ind.cpi)} and unemployment is ${pct(ind.unemployment)}. The cost shock keeps pushing prices up and output down.` };
}

const M3_CALLS = [
  { id: 'prices', metric: 'cpi', concept: 'cost-push', ask: 'Next quarter, will inflation be…', options: ['Lower', 'About the same', 'Higher'], eps: 0.05 },
  { id: 'queue', metric: 'unemployment', concept: 'stagflation', ask: 'Next quarter, will unemployment be…', options: ['Lower', 'About the same', 'Higher'], eps: 0.05 },
];

function m3Score({ before, after, without, called, streak }) {
  const lines = [];
  const di = before.cpi - after.cpi, du = before.unemployment - after.unemployment;
  lines.push({ id: 'prices', label: di >= 0 ? 'Inflation eased' : 'Inflation rose', pts: Math.round(di * 10) * 10 });
  lines.push({ id: 'jobs', label: du >= 0 ? 'Jobs recovered' : 'Jobs lost', pts: Math.round(du * 10) * 10 });
  if (after.cpi > 7.4) lines.push({ id: 'spiral', label: 'Inflation above 7.4%', pts: -40 });
  if (after.unemployment > 7) lines.push({ id: 'queue', label: 'Unemployment above 7%', pts: -40 });
  vsHoldLine(lines, after, without, 'm3');
  if (called != null) lines.push(callLine(called, streak));
  return { lines, total: sum(lines) };
}

// ================================================================== helpers
/**
 * Credit for the decision itself, against the counterfactual of holding steady this quarter (same
 * shocks): +10 for every 0.1 pt that inflation (and in Mission 3 also unemployment) is lower than it
 * would have been. Keeps a sound decision from scoring badly when a shock is pushing prices up anyway.
 */
function vsHoldLine(lines, after, without, id) {
  if (!without) return;
  let d = without.cpi - after.cpi;
  if (id === 'm3') d += without.unemployment - after.unemployment;
  const pts = Math.round(d * 10) * 10;
  if (pts) lines.push({ id: 'decision', label: pts > 0 ? 'Better than holding steady' : 'Worse than holding steady', pts });
}
function callLine(called, streak) {
  return { id: 'call', label: called ? `Called it${streak > 1 ? ` (streak ×${Math.min(streak, 3)})` : ''}` : 'Missed the call', pts: called ? m1.SCORE.call * Math.min(Math.max(streak, 1), 3) : 0 };
}
const sum = (lines) => lines.reduce((s, l) => s + l.pts, 0);

/** "Compared with holding steady" for one or two indicators, from the counterfactual record. */
function versusHold(keys) {
  return (r) => {
    const parts = keys.map(([k, name, lowerBetter]) => {
      const d = r.after[k] - r.without[k];
      return { name, now: r.after[k], alt: r.without[k], good: Math.abs(d) < 0.005 ? null : lowerBetter ? d < 0 : d > 0 };
    });
    return parts;
  };
}

/** Extra town detail a chapter draws, still read only from the simulation. */
function boomExtras(sim) {
  const u = sim.state.ind.unemployment;
  return { helpWanted: clamp(Math.round((5 - u) * 2.5), 0, 4) };
}
function shockExtras(sim, base) {
  const ind = sim.state.ind;
  return { energy: clamp((ind.energyPrice - 100) / 50, 0, 1), helpWanted: 0, powerBill: 450 * ind.energyPrice / 100, basePower: base ? 450 * base.energyPrice / 100 : null };
}

// ================================================================== the chapters
export const CHAPTERS = {
  m1a: {
    id: 'm1a', town: m1.TOWN, years: 'Two years on', bestKey: 'cw.mainstreet.best',
    intro: (n) => ({ head: 'Get Wattle Bend back to work', paras: [
      `You are the Treasurer. The country is in recession and ${m1.TOWN.name}, a small timber town, is feeling it. You have ${n} quarters (two years). Each quarter you play one card: spend, cut tax, hold or pull back.`,
      'Watch the street. The job queue, the shop shutters, the mill smoke and the price of a flat white all come from the national economy the simulation is running.'] }),
    hands: [{ id: 'one', title: 'Play one card', offer: m1.offerCards }],
    residents: m1.RESIDENTS, residentState: m1.residentState, dispatch: m1.dispatch,
    callFor: m1.callFor, score: (a) => m1.scoreQuarter(a),
    impact: (r) => (r.changed ? { kind: 'jobs', jobs: r.sc.jobsVsHold } : null),
    extras: () => ({}),
    finaleHead: (s) => (s === 3 ? `${m1.TOWN.name} is back on its feet` : s === 2 ? 'Nearly there' : 'The town is still waiting'),
    hero: ['main-street-hero', 'Main Street hero'],
    promo: { title: 'Escape the Recession', blurb: 'Get a timber town back to work: play one card a quarter and watch the job queue shrink.' },
  },
  m2: {
    id: 'm2', town: m1.TOWN, years: 'Two years on', bestKey: 'cw.mainstreet.best.m2',
    intro: (n) => ({ head: 'Cool the boom without breaking it', paras: [
      `This time ${m1.TOWN.name} has the opposite problem. The mill runs flat out, every shop is open, and prices are rising fast. You have ${n} quarters to bring inflation down without tipping the town into a slump.`,
      'Each quarter you play one card: ask the Reserve Bank to lift rates, cut government spending, raise tax, or hold. Watch the price of a flat white, the home loan rate and the help-wanted signs. The brakes take a few quarters to bite, so do not stamp on them.'] }),
    hands: [{ id: 'one', title: 'Play one card', offer: m2Offer }],
    residents: M2_RESIDENTS, residentState: m2Resident, dispatch: m2Dispatch,
    callFor: (t) => M2_CALLS[t % 3 === 2 ? 1 : 0], score: m2Score,
    impact: (r) => (r.changed ? { kind: 'vs', parts: versusHold([['cpi', 'inflation', true], ['unemployment', 'unemployment', true]])(r) } : null),
    extras: boomExtras,
    finaleHead: (s) => (s === 3 ? 'A soft landing for Wattle Bend' : s === 2 ? 'Nearly a soft landing' : 'A rough landing'),
    hero: ['soft-landing-street', 'Soft landing on Main Street'],
    promo: { title: 'The Inflation Crisis', blurb: 'The town is booming and prices are soaring. Cool it down without crashing it.' },
  },
  m3: {
    id: 'm3', town: m1.TOWN, years: 'Two and a half years on', bestKey: 'cw.mainstreet.best.m3',
    intro: (n) => ({ head: 'Prices up, jobs down', paras: [
      `A global energy crisis has hit ${m1.TOWN.name}. Power bills have soared, the mill has cut a shift, and prices are rising while jobs are lost. You have ${n} quarters.`,
      'This mission is different: every quarter you play two cards, one for the Reserve Bank and one for the Treasury. Rate rises fight inflation but cost jobs. Spending supports jobs but adds to demand. Supply-side programmes build capacity slowly. No single tool solves stagflation.'] }),
    hands: m3Hands,
    residents: M3_RESIDENTS, residentState: m3Resident, dispatch: m3Dispatch,
    callFor: (t) => M3_CALLS[t % 2], score: m3Score,
    impact: (r) => (r.changed ? { kind: 'vs', parts: versusHold([['cpi', 'inflation', true], ['unemployment', 'unemployment', true]])(r) } : null),
    extras: shockExtras,
    finaleHead: (s) => (s === 3 ? 'Wattle Bend came through the squeeze' : s === 2 ? 'Bruised, but standing' : 'The squeeze took its toll'),
    hero: ['stagflation-street', 'Through the squeeze'],
    promo: { title: 'The Stagflation Dilemma', blurb: 'An energy shock pushes prices up and jobs down. Play a Reserve Bank card and a Treasury card each quarter.' },
  },
};

export const PLAYABLE_IDS = Object.keys(CHAPTERS);
export const chapterFor = (id) => CHAPTERS[id] || null;
export { M2_CARDS, M3_CARDS, m2Offer, m3Hands, M2_RESIDENTS, M3_RESIDENTS };

/** Apply every picked card's change to the policy (later cards see earlier ones) and merge them. */
export function combineChanges(cards, policy) {
  let p = structuredClone(policy), out = null;
  for (const c of cards) {
    const ch = c?.apply(p);
    if (!ch) continue;
    out = { ...(out || {}), ...ch };
    p = { ...p, ...ch };
  }
  return out;
}

/** The town frame plus the chapter's extras. */
export function chapterFrame(ch, sim, t0) {
  return { ...m1.townFrame(sim, t0), ...ch.extras(sim, t0) };
}
