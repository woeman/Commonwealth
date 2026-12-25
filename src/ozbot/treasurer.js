// The AI Treasurer on the monthly calendar (design A4). It uses the same decision rules as
// Commonwealth's autonomous government (src/engine/autofiscal.js), with three dispositions.
//
//   Budget:    decided in May from the latest published quarter, takes effect on 1 July.
//   Emergency: checked each time a quarter is published. If GDP fell sharply, a package starts at once.
// It only ever returns ordinary engine policy settings (purchasesAdj, transfersAdj).
//
// OzBot's long-run drift fix, fiscal side (OzBot only; Commonwealth's rules are untouched):
//   - Emergency packages are temporary. Each one expires two years after it starts. In Commonwealth's
//     rule a package stays until a later budget happens to withdraw it, so after a few bad shocks the
//     deficit ratchets up and debt climbs for decades.
//   - Budget repair can start while the economy is still a little below capacity (gap above -1.5%, not
//     -0.8%), because under repeated shocks the gap averages below -0.8% and repair would never begin.

import { FISCAL_TUNE, emergencyDue, emergencyPackage, budgetRule, clampFiscal } from '../engine/autofiscal.js';

export const DISPOSITIONS = {
  cautious: { label: 'Cautious', tune: { ...FISCAL_TUNE, stimulus: 0.6, repairDebt: 45, repairDeficit: -2 }, note: 'smaller packages, starts repairing the budget sooner' },
  balanced: { label: 'Balanced', tune: { ...FISCAL_TUNE }, note: 'Commonwealth\'s autonomous government' },
  bigSpender: { label: 'Big spender', tune: { ...FISCAL_TUNE, stimulus: 1.4, repairDebt: 70, repairDeficit: -4.5 }, note: 'larger packages, tolerates more debt' },
};

export const PACKAGE_MONTHS = 24;          // how long an emergency package lasts under the drift fix
const DRIFT_FIX_TUNE = { repairGapFloor: -1.5 };

export function initTreasurer() {
  return { lastEmergencyT: -99, decisions: [], packages: [] };
}

const tuneOf = (d, driftFix) => ({ ...(DISPOSITIONS[d] || DISPOSITIONS.balanced).tune, ...(driftFix ? DRIFT_FIX_TUNE : {}) });

/** May: the budget for the financial year starting 1 July. Returns { changes, text }. */
export function aiBudget(ind, fiscalNow, year, disposition, driftFix = false, balance = 1) {
  const pa0 = fiscalNow.purchasesAdj || 0, ta0 = fiscalNow.transfersAdj || 0, tune = tuneOf(disposition, driftFix);
  const brake = balance >= 2 ? debtBrake(ind, pa0, ta0, year, tune) : null;
  const d = brake || budgetRule(ind, pa0, ta0, year, tune);
  return { changes: clampFiscal(d.pa, d.ta), text: d.text };
}

/**
 * The debt brake (balance pass 2). Commonwealth's budget rule puts spare capacity first: with the economy
 * 1.5% below capacity it adds stimulus whatever the debt. In one long game in twelve that fed a spiral:
 * debt past 100% of GDP lifts the interest bill and the risk premium, the deficit widens, the rule keeps
 * spending, and the game ends in a default at 250%. A real Treasurer stops well before that. Above the
 * brake level the autopilot stops adding stimulus and tightens every year, harder the higher the debt,
 * and pauses only in a deep slump. The brake level sits above the style's ordinary repair level.
 */
export function debtBrake(ind, pa, ta, year, tune) {
  const debt = ind.debtGDP, gap = ind.outputGap, at = tune.repairDebt + 20;
  if (!(debt > at) || gap < -4) return null;
  const step = debt > at + 40 ? 0.005 : debt > at + 20 ? 0.004 : 0.003;      // share of GDP a year
  return { pa: Math.min(pa, 0.01) - step * 0.6, ta: Math.min(ta, 0.01) - step * 0.4,
    text: `Budget ${year}–${String((year + 1) % 100).padStart(2, '0')}: with debt at ${debt.toFixed(0)}% of GDP the interest bill is crowding out everything else, so the Budget saves about ${(step * 100).toFixed(1)}% of GDP whatever the state of the economy.` };
}

/** After a quarter is published: an emergency package, or null. t is the engine quarter just published. */
export function aiEmergency(tr, ind, fiscalNow, t, disposition, driftFix = false, m = 0) {
  const tune = tuneOf(disposition, driftFix);
  if (!emergencyDue(ind, t, tr.lastEmergencyT, tune)) return null;
  tr.lastEmergencyT = t;
  const pa0 = fiscalNow.purchasesAdj || 0, ta0 = fiscalNow.transfersAdj || 0;
  const d = emergencyPackage(ind, pa0, ta0, tune);
  const changes = clampFiscal(d.pa, d.ta);
  if (driftFix) tr.packages = [...(tr.packages || []), { pa: changes.purchasesAdj - pa0, ta: changes.transfersAdj - ta0, untilM: m + PACKAGE_MONTHS }];
  return { changes, text: d.text };
}

/** Packages that have run their two years are withdrawn. Returns { changes, text } or null. */
export function expirePackages(tr, fiscalNow, m) {
  const due = (tr.packages || []).filter((p) => m >= p.untilM);
  if (!due.length) return null;
  tr.packages = tr.packages.filter((p) => m < p.untilM);
  let pa = fiscalNow.purchasesAdj || 0, ta = fiscalNow.transfersAdj || 0;
  for (const p of due) { pa -= p.pa; ta -= p.ta; }
  return { changes: clampFiscal(pa, ta), text: 'Emergency stimulus ends: the temporary spending and payments announced two years ago expire as planned.' };
}
