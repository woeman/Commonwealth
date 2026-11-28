// Main Street: the game layer of Foundations Mission 1a, kept pure and DOM-free so it can be tested.
//
// The student plays the Treasurer, but the camera is on one fictional country town. Everything the
// town shows is read from the national simulation (sim.state.ind and sim.history): the town is an
// illustration of national numbers, never a local model. Policy cards are ordinary engine
// instruments (government purchases, the average income tax rate) at the mission's button sizes,
// so the mission's objectives, calibration and report card are unchanged.

export const TOWN = { name: 'Wattle Bend', note: 'Wattle Bend and its residents are fictional. Each resident stands for a national number, not a local forecast.' };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const r1 = (v) => Math.round(v * 10) / 10;
const pct = (v, d = 1) => `${v.toFixed(d)}%`;

/** One quarter's dollar size of a spending card, in $bn a year: share of annual potential GDP. */
export const dollars = (sim, share) => Math.round(Math.abs(share) * sim.ctx.Ystar * 4);

// ------------------------------------------------------------------ policy cards
// Every card is one lever, one press. `apply(policy)` returns the engine change to stage.
export const CARDS = {
  bigBuild: {
    id: 'bigBuild', lever: 'spending', tone: 'expand',
    title: 'Build the regional rail link', kicker: 'Large spending package',
    blurb: 'A big public works program: track gangs, steel orders and contracts for local firms.',
    apply: (p) => ({ purchasesAdj: r4(p.purchasesAdj + 0.01) }),
    size: (sim) => `+$${dollars(sim, 0.01)}bn a year in government purchases`,
    cost: 'big', icon: 'rail',
  },
  boost: {
    id: 'boost', lever: 'spending', tone: 'expand',
    title: 'Fix the schools and roads', kicker: 'Modest spending boost',
    blurb: 'Repairs and upgrades that can start quickly. Smaller, and cheaper.',
    apply: (p) => ({ purchasesAdj: r4(p.purchasesAdj + 0.005) }),
    size: (sim) => `+$${dollars(sim, 0.005)}bn a year in government purchases`,
    cost: 'some', icon: 'school',
  },
  taxCut: {
    id: 'taxCut', lever: 'tax', tone: 'expand',
    title: 'Cut income tax', kicker: 'Tax cut',
    blurb: 'Leave more of every pay packet with households. Some of it gets spent, some saved.',
    apply: (p) => ({ incomeTax: r4(p.incomeTax - 0.01) }),
    size: (sim) => `Average income tax rate ${pct(sim.policy.incomeTax * 100)} → ${pct(sim.policy.incomeTax * 100 - 1)}`,
    cost: 'big', icon: 'wallet',
  },
  hold: {
    id: 'hold', lever: 'none', tone: 'hold',
    title: 'Hold steady', kicker: 'No change',
    blurb: 'Keep today\'s settings and let the decisions you have already made work through.',
    apply: () => null,
    size: () => 'Policy settings unchanged',
    cost: 'none', icon: 'pause',
  },
  windBack: {
    id: 'windBack', lever: 'spending', tone: 'contract',
    title: 'Wind back the stimulus', kicker: 'Spending cut',
    blurb: 'Finish projects early and trim new spending before the economy runs too hot.',
    apply: (p) => ({ purchasesAdj: r4(p.purchasesAdj - 0.005) }),
    size: (sim) => `−$${dollars(sim, 0.005)}bn a year in government purchases`,
    cost: 'saves', icon: 'scissors',
  },
  taxRise: {
    id: 'taxRise', lever: 'tax', tone: 'contract',
    title: 'Raise income tax', kicker: 'Tax rise',
    blurb: 'Take some heat out of spending and start repairing the budget.',
    apply: (p) => ({ incomeTax: r4(p.incomeTax + 0.01) }),
    size: (sim) => `Average income tax rate ${pct(sim.policy.incomeTax * 100)} → ${pct(sim.policy.incomeTax * 100 + 1)}`,
    cost: 'saves', icon: 'wallet',
  },
};
function r4(v) { return Math.round(v * 10000) / 10000; }

export const COST_LABEL = { big: 'Budget: costs a lot', some: 'Budget: costs some', none: 'Budget: no new cost', saves: 'Budget: saves money' };

/** The cards on offer this quarter depend on how much spare capacity there is. */
export function offerCards(sim) {
  const g = sim.state.ind.outputGap;
  const p = sim.policy;
  let ids;
  if (g < -2) ids = ['bigBuild', 'boost', 'taxCut', 'hold'];
  else if (g < 0) ids = ['boost', 'taxCut', 'hold', p.purchasesAdj > 0 ? 'windBack' : 'bigBuild'];
  else ids = ['hold', 'windBack', 'taxRise', 'boost'];
  return ids.map((id) => CARDS[id]);
}

// ------------------------------------------------------------------ the town, read from the simulation
/** Quarter-on-quarter percentage change of an indicator from the history. */
function qChange(sim, key) {
  const h = sim.history, n = h.length;
  if (n < 2) return 0;
  const a = h[n - 2][key], b = h[n - 1][key];
  return a ? (b / a - 1) * 100 : 0;
}

/** Everything the scene draws. Pure function of the simulation (no staged policy). */
export function townFrame(sim, t0Record) {
  const ind = sim.state.ind;
  const base = t0Record || sim.history.find((r) => r.t === 0) || ind;
  const gap = ind.outputGap;
  const u = ind.unemployment;
  // shops: 2 of 6 open in a deep slump, all 6 once output reaches capacity
  const shopsOpen = clamp(Math.round(6 + gap * 0.8), 1, 6);
  // job queue: one figure for each half a percentage point of unemployment
  const queue = clamp(Math.round(u * 2), 0, 24);
  // street life follows household consumption relative to quarter 0
  const consIdx = ind.consumption / base.consumption;
  const walkers = clamp(Math.round(5 + (consIdx - 1) * 260 + gap * 0.6), 2, 16);
  // the mill runs at capacity utilisation; smoke and lit windows follow the output gap
  const mill = clamp((gap + 6) / 7, 0.05, 1);
  // the building site rises with cumulative investment (private + public) since quarter 0
  const inv = (ind.investment + ind.publicInvestment) / (base.investment + base.publicInvestment);
  const floors = clamp(Math.round((inv - 0.9) * 40), 0, 8);
  const crane = qChange(sim, 'investment') > 0 || sim.policy.purchasesAdj > 0;
  // a flat white priced off the national price level, $5.00 at quarter 0 (illustrative)
  const coffee = 5 * ind.priceLevel / base.priceLevel;
  return { t: sim.state.t, season: sim.state.date?.q ?? 1, gap, u, shopsOpen, queue, walkers, mill, floors, crane, coffee, cpi: ind.cpi };
}

/** Town mood: an illustrative 0–100 blend of jobs, prices and overheating (labelled in the UI). */
export function townMood(ind) {
  const jobs = (ind.unemployment - 4.2) * 11;
  const prices = Math.max(0, Math.abs(ind.cpi - 2.5) - 0.75) * 14;
  const heat = Math.max(0, ind.outputGap - 1.5) * 12;
  return Math.round(clamp(100 - jobs - prices - heat, 0, 100));
}

// ------------------------------------------------------------------ residents
// Each resident reads one national number. Thresholds are illustrative storytelling choices.
export const RESIDENTS = [
  { id: 'mia', name: 'Mia', role: 'Apprentice electrician', reads: 'Unemployment', look: { skin: '#c99872', hair: '#3a2a1f', shirt: '#17707a', hat: 'cap' } },
  { id: 'cafe', name: 'Priya and Tom', role: 'Run the Corner Café', reads: 'Household spending', look: { skin: '#a87452', hair: '#1d1a18', shirt: '#c0602f', hat: 'none' } },
  { id: 'dev', name: 'Dev', role: 'Site foreman', reads: 'Investment and public works', look: { skin: '#8a5a3c', hair: '#2b2018', shirt: '#c49a4c', hat: 'hard' } },
  { id: 'margaret', name: 'Margaret', role: 'Retired, on her savings', reads: 'Inflation', look: { skin: '#e0b892', hair: '#d8d2c8', shirt: '#6e8f6c', hat: 'none' } },
];

/** mood: -1 worried, 0 getting by, 1 happy. Returns {mood, status, says}. */
export function residentState(id, sim, prev) {
  const ind = sim.state.ind;
  switch (id) {
    case 'mia': {
      const hired = ind.unemployment <= 6.4;
      const wasHired = prev ? prev.unemployment <= 6.4 : false;
      if (hired && !wasHired && prev) return { mood: 1, status: 'Back at work', says: 'Got the call this morning. I start Monday!' };
      if (hired) return { mood: 1, status: 'Working full time', says: ind.unemployment < 5 ? 'The boss is begging for more sparkies. Overtime every week.' : 'Steady work, finally. Paying off the ute.' };
      const close = ind.unemployment <= 6.9;
      return { mood: close ? 0 : -1, status: 'Out of work', says: close ? 'Two interviews this week. Things are starting to move.' : 'Laid off when the mill cut shifts. Nobody is hiring.' };
    }
    case 'cafe': {
      const c = qChange(sim, 'consumption');
      if (c > 0.8) return { mood: 1, status: 'Run off their feet', says: 'Queue out the door at lunch. We have hired a second barista.' };
      if (c > 0.25) return { mood: 0, status: 'Trade picking up', says: 'More regulars coming back. Saturdays feel normal again.' };
      return { mood: -1, status: 'Quiet tables', says: 'People are buying coffee at home. We have cut our hours.' };
    }
    case 'dev': {
      const i = qChange(sim, 'investment'), g = qChange(sim, 'government');
      const works = sim.policy.purchasesAdj > 0;
      if (i > 0.6 || g > 1) return { mood: 1, status: 'Two sites going', says: works ? 'Government contracts plus private jobs. I am hiring.' : 'Firms are building again. Cranes are back up.' };
      if (i > -0.2 || works) return { mood: 0, status: 'One crew working', says: works ? 'The public works kept my crew busy. Private jobs are still slow.' : 'A few small jobs. Firms are waiting to see.' };
      return { mood: -1, status: 'Tools down', says: 'Every client has postponed. Firms will not build when sales are falling.' };
    }
    case 'margaret': {
      const p = ind.cpi;
      if (p > 3.5) return { mood: -1, status: 'Prices biting', says: 'Groceries are up again. My savings buy less every month.' };
      if (p > 3) return { mood: 0, status: 'Watching prices', says: 'Coffee costs more than it did. I hope this does not run away.' };
      return { mood: p < 0.5 ? 0 : 1, status: 'Prices steady', says: p < 1 ? 'Prices are barely moving. Good for me, but the shops look empty.' : 'My pension still covers the shopping. Glad to see the young ones working.' };
    }
  }
  return { mood: 0, status: '', says: '' };
}

// ------------------------------------------------------------------ dispatches (narrative)
/** The quarter's opening line: what the town is talking about. Derived from the numbers only. */
export function dispatch(sim, t0) {
  const ind = sim.state.ind, t = sim.state.t;
  if (t === 0) return { head: 'The mill has cut a shift', body: `Wattle Bend's timber mill has laid off forty workers, Mia among them. Half the shops on the main street have their shutters down. Nationally, unemployment is ${pct(ind.unemployment)} and the economy is ${pct(Math.abs(ind.gdpGrowth))} smaller than a year ago.` };
  if (ind.outputGap > 1.5) return { head: 'The town is running hot', body: `Every shop is open and every tradie is booked, but prices are climbing: inflation is ${pct(ind.cpi)}. Stimulus that was right in a slump is now too much.` };
  if (ind.cpi > 3) return { head: 'Prices are on the move', body: `Inflation has reached ${pct(ind.cpi)}. Margaret has noticed the price of her flat white. Is the town close to full capacity?` };
  if (ind.outputGap > -0.5) return { head: 'Close to full steam', body: `The economy is producing about what it can (output gap ${pct(ind.outputGap)}). More stimulus now would mostly push up prices.` };
  if (ind.unemployment < (t0?.unemployment ?? 7.2) - 0.8) return { head: 'The recovery is taking hold', body: `Unemployment is down to ${pct(ind.unemployment)}. There is still spare capacity: output is ${pct(Math.abs(ind.outputGap))} below what the economy could produce.` };
  if (ind.gdpGrowth > 0) return { head: 'Green shoots', body: `The economy is growing again (${pct(ind.gdpGrowth)} over the year), but the job queue is still long. Firms hire only once they trust that sales will last.` };
  return { head: 'Still in the slump', body: `Output is ${pct(Math.abs(ind.outputGap))} below capacity and unemployment is ${pct(ind.unemployment)}. Households and firms are still holding back.` };
}

// ------------------------------------------------------------------ the call (one-tap prediction)
export const CALLS = [
  { id: 'queue', metric: 'unemployment', concept: 'unemployment-types', ask: 'Next quarter, will the job queue be…', options: ['Shorter', 'About the same', 'Longer'], eps: 0.05 },
  { id: 'prices', metric: 'cpi', concept: 'ad-shift', ask: 'Next quarter, will inflation be…', options: ['Lower', 'About the same', 'Higher'], eps: 0.05 },
];
export const callFor = (t) => CALLS[t % 4 === 3 ? 1 : 0];

/** Index into call.options of the true answer, from before→after values. */
export function callAnswer(call, before, after) {
  const d = after - before;
  if (Math.abs(d) <= call.eps) return 1;
  return d < 0 ? 0 : 2; // options run falling, steady, rising
}

// ------------------------------------------------------------------ scoring
export const SCORE = { perTenth: 10, outOfBand: 40, overheat: 40, call: 25, objective: 150 };

/**
 * Points for one quarter. before/after/without are indicator records:
 *   jobs: +10 for every 0.1 pt fall in unemployment (−10 for each rise)
 *   impact: this quarter's decision versus holding steady (counterfactual, same shocks)
 *   penalties: inflation outside 0.5–3.5%, output gap above +1.5%
 *   the call: +25, multiplied by the streak (up to ×3)
 */
export function scoreQuarter({ before, after, without, called, streak }) {
  const lines = [];
  const du = before.unemployment - after.unemployment;
  const jobs = Math.round(du * 10) * SCORE.perTenth;
  lines.push({ id: 'jobs', label: du >= 0 ? 'Jobs recovered' : 'Jobs lost', pts: jobs });
  if (after.cpi < 0.5 || after.cpi > 3.5) lines.push({ id: 'band', label: 'Inflation outside 0.5–3.5%', pts: -SCORE.outOfBand });
  if (after.outputGap > 1.5) lines.push({ id: 'heat', label: 'Economy overheating', pts: -SCORE.overheat });
  if (called != null) lines.push({ id: 'call', label: called ? `Called it${streak > 1 ? ` (streak ×${Math.min(streak, 3)})` : ''}` : 'Missed the call', pts: called ? SCORE.call * Math.min(Math.max(streak, 1), 3) : 0 });
  const total = lines.reduce((s, l) => s + l.pts, 0);
  const jobsVsHold = without ? Math.round((after.employment - without.employment) * 1e6 / 1000) * 1000 : 0;
  return { lines, total, jobsVsHold };
}

/** Stars at the end: the mission's own objectives (evaluateObjectives result). */
export function starsFor(evalResult) {
  const met = evalResult.filter((i) => i.met).length, n = evalResult.length;
  return { met, n, stars: met === n ? 3 : met >= n - 1 ? 2 : met >= 1 ? 1 : 0 };
}

/** What changed in the town between two frames, for the floating callouts. */
export function townChanges(a, b) {
  const out = [];
  if (b.queue !== a.queue) out.push({ id: 'queue', text: b.queue < a.queue ? `${a.queue - b.queue} fewer in the job queue` : `${b.queue - a.queue} more in the job queue`, good: b.queue < a.queue });
  if (b.shopsOpen !== a.shopsOpen) out.push({ id: 'shops', text: b.shopsOpen > a.shopsOpen ? (b.shopsOpen - a.shopsOpen > 1 ? `${b.shopsOpen - a.shopsOpen} shops reopened` : 'A shop reopened') : (a.shopsOpen - b.shopsOpen > 1 ? `${a.shopsOpen - b.shopsOpen} shops closed` : 'A shop closed'), good: b.shopsOpen > a.shopsOpen });
  if (b.floors > a.floors) out.push({ id: 'site', text: 'The building site went up a floor', good: true });
  const dc = b.coffee - a.coffee;
  if (Math.abs(dc) >= 0.02) out.push({ id: 'coffee', text: `Flat white ${dc > 0 ? 'up' : 'down'} ${Math.round(Math.abs(dc) * 100)}c`, good: dc < 0.05 });
  return out;
}

export const fmtSigned = (v, unit = '') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('en-AU')}${unit}`;
export { r1 };
