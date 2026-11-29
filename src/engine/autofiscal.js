// The autonomous fiscal authority's decision rules, as pure functions of published indicators.
// Used by the Command interface when the player is the RBA Governor (src/ui/command/autogov.js), and by
// the OzBot monthly layer's AI Treasurer (src/ozbot/treasurer.js). None of this changes the engine's
// equations: the rules only return ordinary policy settings (purchasesAdj, transfersAdj) to be staged.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Default tuning. OzBot dispositions pass other values; Commonwealth always uses these. */
export const FISCAL_TUNE = { stimulus: 1, repairDebt: 55, repairDeficit: -3, emergencyFall: -0.8, emergencyGap: 6, repairGapFloor: -0.8 };

/** Emergency package: is one due, given last quarter's GDP and when the last one was? */
export function emergencyDue(ind, t, lastEmergency, tune = FISCAL_TUNE) {
  return ind.gdpQ < tune.emergencyFall && t - lastEmergency > tune.emergencyGap;
}

export function emergencyPackage(ind, pa, ta, tune = FISCAL_TUNE) {
  const size = 0.006 * tune.stimulus;
  return {
    pa: pa + size, ta: ta + size,
    text: `Emergency stimulus: real GDP fell ${Math.abs(ind.gdpQ).toFixed(1)}% in the quarter. The government announces about $${Math.round(2 * size * ind.potentialGDP)}bn a year of extra spending and payments.`,
  };
}

/** The annual budget. year is the calendar year in which the financial year starts. */
export function budgetRule(ind, pa, ta, year, tune = FISCAL_TUNE) {
  const gap = ind.outputGap, debt = ind.debtGDP, bal = ind.budgetGDP;
  const reasons = [];
  if (gap < -1.5 || ind.cyclical > 1) {
    const d = clamp(-gap * 0.0015, 0.001, 0.006) * tune.stimulus;
    pa += d; ta += d / 2;
    reasons.push(`spare capacity (output gap ${gap.toFixed(1)}%) justifies support for demand`);
  } else if (gap > 1 || ind.cpi > 4) {
    pa = Math.min(pa, 0) - 0.003; ta = Math.min(ta, 0) - 0.001;
    reasons.push(`with the economy running hot (output gap ${gap.toFixed(1)}%, inflation ${ind.cpi.toFixed(1)}%) stimulus is withdrawn and the budget tightened to support the Reserve Bank`);
  } else if (gap > 0.5 && pa + ta > 0.0005) {
    pa *= 0.5; ta *= 0.5;
    reasons.push('the economy is near capacity, so temporary stimulus is withdrawn');
  } else if ((debt > tune.repairDebt || bal < tune.repairDeficit) && gap > tune.repairGapFloor) {
    pa -= 0.002; ta -= 0.001;
    reasons.push(`debt of ${debt.toFixed(0)}% of GDP and a deficit of ${Math.abs(Math.min(0, bal)).toFixed(1)}% call for gradual repair`);
  } else if (bal > 1.5 && debt < 30) {
    ta += 0.002;
    reasons.push('a comfortable surplus funds modest increases in payments');
  } else {
    reasons.push('settings are broadly appropriate, so the budget is largely unchanged');
  }
  return { pa, ta, text: `Budget ${year}–${String((year + 1) % 100).padStart(2, '0')}: ${reasons.join('; ')}.` };
}

export function clampFiscal(pa, ta) {
  return { purchasesAdj: +clamp(pa, -0.03, 0.04).toFixed(5), transfersAdj: +clamp(ta, -0.02, 0.03).toFixed(5) };
}

/**
 * Autonomous fiscal authority on the engine's quarterly clock.
 * Annual budget each May (takes effect from the September quarter), plus an emergency
 * package if output contracts sharply. It reads only what a real government would see:
 * last quarter's published indicators. Returns { text } or null.
 */
export function autoFiscal(sim) {
  const s = sim.state, ind = s.ind;
  const next = sim.dateOf(s.t + 1);
  const pol = sim.effectivePolicy;
  const F = (sim.flags.autoGov = sim.flags.autoGov || { decisions: [], lastEmergency: -99 });
  const pa = pol.purchasesAdj || 0, ta = pol.transfersAdj || 0;
  let d = null;
  if (emergencyDue(ind, s.t, F.lastEmergency)) { d = emergencyPackage(ind, pa, ta); F.lastEmergency = s.t; }
  else if (next.q === 3) d = budgetRule(ind, pa, ta, next.year);
  if (!d) return null;
  sim.stage(clampFiscal(d.pa, d.ta), 'Autonomous government: ' + d.text);
  F.decisions = [...F.decisions.slice(-39), { t: s.t + 1, text: d.text }];
  sim.log.push({ t: s.t + 1, type: 'gov', text: 'Government: ' + d.text });
  return { text: d.text };
}
