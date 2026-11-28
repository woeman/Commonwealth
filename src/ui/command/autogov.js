// Turn processing for the Command interface: the autonomous government (Reserve Bank
// Governor role), routing legislated measures through Parliament, and the per-quarter
// regional record used by the map. None of this changes the engine's equations: the
// autonomous government only stages ordinary policy changes, exactly as a player would.
import { diffPolicy } from '../../engine/sim.js';
import { proposeBill, requiresLegislation } from '../../engine/ext/politics.js';
import { getPath, setPath } from './common.js';
import { roleOf } from './scenarios.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function deepAssign(a, b) { for (const [k, v] of Object.entries(b || {})) { if (v && typeof v === 'object' && !Array.isArray(v)) deepAssign(a[k] = a[k] || {}, v); else a[k] = structuredClone(v); } return a; }

/** Is the political layer constraining the player (bills need the Senate)? */
export function politicsActive(sim) {
  const P = sim.state?.politics;
  return !!(P && P.constraints && !sim.scenario.politicsOff && roleOf(sim) !== 'governor');
}

/**
 * Autonomous fiscal authority (used when the player is the RBA Governor).
 * Annual budget each May (takes effect from the September quarter), plus an emergency
 * package if output contracts sharply. It reads only what a real government would see:
 * last quarter's published indicators. Returns { text } or null.
 */
export function autoFiscal(sim) {
  const s = sim.state, ind = s.ind;
  const next = sim.dateOf(s.t + 1);
  const pol = sim.effectivePolicy;
  const F = (sim.flags.autoGov = sim.flags.autoGov || { decisions: [], lastEmergency: -99 });
  let pa = pol.purchasesAdj || 0, ta = pol.transfersAdj || 0;
  const gap = ind.outputGap, debt = ind.debtGDP, bal = ind.budgetGDP;
  let text = null;
  if (ind.gdpQ < -0.8 && s.t - F.lastEmergency > 6) {
    pa += 0.006; ta += 0.006;
    F.lastEmergency = s.t;
    text = `Emergency stimulus: real GDP fell ${Math.abs(ind.gdpQ).toFixed(1)}% in the quarter. The government announces about $${Math.round(0.012 * ind.potentialGDP)}bn a year of extra spending and payments.`;
  } else if (next.q === 3) {
    const reasons = [];
    if (gap < -1.5 || ind.cyclical > 1) {
      const d = clamp(-gap * 0.0015, 0.001, 0.006);
      pa += d; ta += d / 2;
      reasons.push(`spare capacity (output gap ${gap.toFixed(1)}%) justifies support for demand`);
    } else if (gap > 1 || ind.cpi > 4) {
      pa = Math.min(pa, 0) - 0.003; ta = Math.min(ta, 0) - 0.001;
      reasons.push(`with the economy running hot (output gap ${gap.toFixed(1)}%, inflation ${ind.cpi.toFixed(1)}%) stimulus is withdrawn and the budget tightened to support the Reserve Bank`);
    } else if (gap > 0.5 && pa + ta > 0.0005) {
      pa *= 0.5; ta *= 0.5;
      reasons.push('the economy is near capacity, so temporary stimulus is withdrawn');
    } else if ((debt > 55 || bal < -3) && gap > -0.8) {
      pa -= 0.002; ta -= 0.001;
      reasons.push(`debt of ${debt.toFixed(0)}% of GDP and a deficit of ${Math.abs(Math.min(0, bal)).toFixed(1)}% call for gradual repair`);
    } else if (bal > 1.5 && debt < 30) {
      ta += 0.002;
      reasons.push('a comfortable surplus funds modest increases in payments');
    } else {
      reasons.push('settings are broadly appropriate, so the budget is largely unchanged');
    }
    text = `Budget ${next.year}–${String((next.year + 1) % 100).padStart(2, '0')}: ${reasons.join('; ')}.`;
  }
  if (!text) return null;
  pa = clamp(pa, -0.03, 0.04); ta = clamp(ta, -0.02, 0.03);
  sim.stage({ purchasesAdj: +pa.toFixed(5), transfersAdj: +ta.toFixed(5) }, 'Autonomous government: ' + text);
  F.decisions = [...F.decisions.slice(-39), { t: s.t + 1, text }];
  sim.log.push({ t: s.t + 1, type: 'gov', text: 'Government: ' + text });
  return { text };
}

const BILL_KIND = (key) => {
  const k = key.split('.')[0];
  if (['negativeGearing', 'foreignBuyerBan', 'rentCap', 'stampDutySwitch', 'landTax'].includes(k)) return 'Housing';
  if (['publicOwnership', 'labourReform', 'competition', 'deregulation'].includes(k)) return 'Economic Reform';
  if (['ubRate', 'jobGuarantee', 'ubi', 'pensionAge', 'transfersAdj'].includes(k)) return 'Social Security';
  if (k === 'regime') return 'Reserve Bank Amendment';
  if (k === 'tariff') return 'Customs Tariff';
  return 'Treasury Laws Amendment';
};

/**
 * Move staged changes that need an Act of Parliament out of the pending policy and into a bill.
 * Returns the bill record (with odds) or null.
 */
export function submitLegislation(sim) {
  if (!sim.pending) return null;
  const enacted = sim.flags.enacted || {};
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b) || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-9);
  const diffs = diffPolicy(sim.policy, sim.pending).filter((d) => requiresLegislation(d.key) && !same(getPath(enacted, d.key), d.to));
  if (!diffs.length) return null;
  const changes = {};
  for (const d of diffs) {
    setPath(changes, d.key, structuredClone(d.to));
    setPath(sim.pending, d.key, structuredClone(getPath(sim.policy, d.key)));
  }
  if (!diffPolicy(sim.policy, sim.pending).length) { sim.pending = null; }
  const kinds = [...new Set(diffs.map((d) => BILL_KIND(d.key)))];
  const year = sim.dateOf(sim.state.t).year;
  const n = (sim.state.politics?.billCounter || 0) + 1;
  const title = `${kinds.length === 1 ? kinds[0] : 'Economic Measures'} Bill ${year} (No. ${n})`;
  const bill = proposeBill(sim, { title, changes, note: diffs.map((d) => d.label).join('; ') });
  if (bill) sim.log.push({ t: sim.state.t, type: 'bill', text: `Introduced: ${title} — ${diffs.map((d) => d.label).join('; ')}` });
  return bill ? { ...bill, labels: diffs.map((d) => d.label) } : null;
}

/** Keep a compact per-quarter record of state indicators (for growth rates on the map). */
export function recordRegions(sim) {
  const R = sim.state.regions;
  if (!R) return;
  const rec = { t: sim.state.t };
  for (const [id, st] of Object.entries(R.states)) rec[id] = [st.dwellingPrice, st.u, st.gsp, st.pop];
  const H = (sim.flags.regHist = sim.flags.regHist || []);
  if (H.length && H[H.length - 1].t === rec.t) H.pop();
  H.push(rec);
  if (H.length > 60) H.splice(0, H.length - 60);
}

/**
 * Advance one quarter with all Command-layer processing.
 * opts.legislate (default true): route legislated measures through Parliament.
 * Returns { news, bill, gov, election, rba }.
 */
export function advanceQuarter(sim, opts = {}) {
  const out = { news: [], bill: null, gov: null, election: null };
  if (!sim.flags.regHist) recordRegions(sim);
  if (roleOf(sim) === 'governor' || sim.profile.autonomousFiscal) out.gov = autoFiscal(sim);
  if (opts.legislate !== false && politicsActive(sim)) out.bill = submitLegislation(sim);
  const n0 = sim.news.length;
  const e0 = sim.state.politics?.elections?.length || 0;
  const cash0 = sim.state.cash;
  sim.step();
  recordRegions(sim);
  // changes the Senate passed this quarter are already staged: they must not be re-introduced
  const enacted = {};
  for (const r of sim.state.politics?.resolved || []) if (r.resolvedAt === sim.state.t && r.applied) deepAssign(enacted, r.applied);
  sim.flags.enacted = enacted;
  if (out.bill) { const r = (sim.state.politics?.resolved || []).find((x) => x.id === out.bill.id); if (r) out.bill.outcome = r.outcome; }
  out.news = sim.news.slice(n0);
  const P = sim.state.politics;
  if (P && (P.elections?.length || 0) > e0) out.election = P.elections[P.elections.length - 1];
  if (Math.abs(sim.state.cash - cash0) > 1e-9) out.rba = { from: cash0, to: sim.state.cash };
  return out;
}
