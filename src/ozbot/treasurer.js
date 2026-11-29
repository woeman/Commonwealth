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
export function aiBudget(ind, fiscalNow, year, disposition, driftFix = false) {
  const d = budgetRule(ind, fiscalNow.purchasesAdj || 0, fiscalNow.transfersAdj || 0, year, tuneOf(disposition, driftFix));
  return { changes: clampFiscal(d.pa, d.ta), text: d.text };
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
