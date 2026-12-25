// The AI Reserve Bank on the monthly calendar (design A4).
//
// It reuses the engine's policyRule() unchanged, and adds three things outside the engine:
//   1. Meetings, not quarters. The rule runs at each of the eight meetings a year. The engine smooths
//      with rho = 0.75 a quarter; per meeting that is 0.75^(4/8) = 0.87, so the pace per year is the same.
//   2. Looking through supply shocks: a temporary cost shock is left out of the inflation forecast while
//      inflation expectations stay anchored (3% or below).
//   3. A personality (hawk, balanced, dove) and a plain-English statement for the news ticker.
//
// It also holds OzBot's long-run drift fix. The engine's rule assumes a fixed neutral rate. Over long
// games that leaves inflation a little below target and the economy a little weaker than it need be.
// Here the Bank slowly learns the neutral rate from its own inflation misses (an integral term), which
// removes that bias without touching the engine. Standalone Commonwealth does not use this file.

import { policyRule } from '../engine/model.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const RHO_PER_MEETING = Math.pow(0.75, 4 / 8);

export const STANCES = {
  hawk: { label: 'Hawk', taylorPi: 2.0, taylorY: 0.25, note: 'puts more weight on inflation' },
  balanced: { label: 'Balanced', taylorPi: 1.5, taylorY: 0.5, note: 'weighs inflation and jobs as the engine does' },
  dove: { label: 'Dove', taylorPi: 1.2, taylorY: 0.8, note: 'puts more weight on jobs and growth' },
};

export function initRba() {
  return { neutralAdj: 0, decisions: [], lastChangeM: null };
}

/**
 * What the AI Bank would do at a meeting.
 * view: the latest (provisional) reading of the economy:
 *   { cpi, piE, gapEst, gap, fsi, moneyGrowth, ngdpGap, unemployment, worldRate }
 * opts: { stance, driftFix, lookThrough (pp of inflation to ignore), cashNow }
 * Returns { rate, change, target, neutral, pressure, lookedThrough }.
 */
export function rbaDecision(sim, rba, view, opts) {
  const st = STANCES[opts.stance] || STANCES.balanced;
  const p = { ...sim.p, taylorRho: RHO_PER_MEETING, taylorPi: st.taylorPi, taylorY: st.taylorY };
  const cal = { ...sim.cal, neutralCash: sim.cal.neutralCash + (opts.driftFix ? rba.neutralAdj : 0) };
  const anchored = view.piE <= 3;
  const look = anchored ? Math.max(0, opts.lookThrough || 0) : 0;
  const prev = {
    ind: { cpi: view.cpi - look, moneyGrowth: view.moneyGrowth },
    piE: view.piE, gapEst: view.gapEst, gap: view.gap, fsi: view.fsi, ngdpGap: view.ngdpGap, cash: opts.cashNow,
  };
  const rate = policyRule(prev, sim.effectivePolicy, p, cal, { worldRate: view.worldRate });
  // the same forecast the rule uses, for the statement and for learning the neutral rate
  const gapTerm = view.gapEst < 0 ? p.phNeg * view.gapEst : p.phPos * view.gapEst + p.phConv * view.gapEst * view.gapEst;
  const piF = 0.5 * (view.cpi - look) + 0.5 * (view.piE + gapTerm * 0.5);
  const pressure = st.taylorPi * (piF - p.piTarget) + st.taylorY * view.gapEst;
  return { rate, change: rate - opts.cashNow, target: cal.neutralCash + pressure, neutral: cal.neutralCash, pressure, piF, miss: view.cpi - look - p.piTarget, lookedThrough: look };
}

/**
 * After each meeting the Bank nudges its estimate of the neutral rate toward closing persistent misses of
 * the inflation target (the mandate). miss = inflation it is answerable for, minus the 2.5% midpoint.
 * It deliberately does not chase the output gap: with a kinked Phillips curve the gap averages slightly
 * below zero when inflation averages on target, and no interest rate can change that.
 */
export function learnNeutral(rba, miss) {
  rba.neutralAdj = clamp(rba.neutralAdj + 0.015 * clamp(miss, -2, 2), -1.5, 1.5);
}

const pct = (x) => x.toFixed(2) + '%';

/**
 * A short statement explaining a decision, in plain English.
 * shown (optional): { cpi, unemployment } as published on the dials this month. The Board decides on its
 * own forecast (view), but a statement that quotes figures must quote the ones the reader can see.
 */
export function rbaStatement(d, view, cashBefore, who = 'Reserve Bank', shown = null) {
  const move = d.rate - cashBefore, bp = Math.round(move * 100);
  const cpi = shown?.cpi ?? view.cpi, un = shown?.unemployment ?? view.unemployment;
  const piWord = cpi > 3.05 ? `inflation at ${cpi.toFixed(1)}% is above the 2 to 3% target` : cpi < 1.95 ? `inflation at ${cpi.toFixed(1)}% is below the 2 to 3% target` : `inflation at ${cpi.toFixed(1)}% is inside the 2 to 3% target`;
  const hot = view.gapEst > 0.5, slack = view.gapEst < -0.5;
  const jobs = hot ? 'the economy is running above capacity' : slack ? `there is spare capacity, with unemployment at ${un.toFixed(1)}%` : 'the economy is close to capacity';
  // a rise with spare capacity, or a cut in a hot economy, is despite the second fact, not because of it
  const against = (bp > 0 && slack) || (bp < 0 && hot);
  // "looking through" means choosing not to answer a price rise, so it is only said when inflation is over
  // the band and the Board has not lifted
  const look = d.lookedThrough > 0.05 && bp <= 0 && cpi > 3.05 ? ' The Board is looking through a temporary supply shock to prices.' : '';
  const stress = view.fsi > 45 ? ' Financial stress is also weighing on the decision.' : '';
  const size = `${Math.abs(move).toFixed(2)} of a percentage point`;
  let headline;
  if (bp > 0) headline = `${who} lifts the cash rate by ${size} to ${pct(d.rate)}`;
  else if (bp < 0) headline = `${who} cuts the cash rate by ${size} to ${pct(d.rate)}`;
  else headline = `${who} holds the cash rate at ${pct(d.rate)}`;
  const why = `${piWord[0].toUpperCase()}${piWord.slice(1)}${against ? ', even though' : ' and'} ${jobs}.${look}${stress}`;
  return { headline, why };
}
