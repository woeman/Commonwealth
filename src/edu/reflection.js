// Reflection prompts generated from what actually happened in a mission, and
// revision topics generated from concept-level assessment results.
//
// These are prompts for self-assessment or lecturer review. They are not graded
// automatically: free-text answers are never keyword-marked here.

import { missionHistory } from './objectives.js';

const FISCAL_KEYS = ['purchasesAdj', 'incomeTax', 'transfersAdj'];

/**
 * Summarise the policy stance over the mission. The stance of each lever is its
 * average setting across the mission's quarters relative to its starting value, so
 * a temporary stimulus that is later withdrawn still counts as expansionary.
 */
export function policyStance(policyHistory = [], mission = {}) {
  const T = mission.duration ?? Math.max(1, ...(policyHistory || []).map((e) => e.t));
  const paths = {};   // key -> { v0, steps: [[t, value]] }
  const used = new Set();
  for (const entry of policyHistory || []) {
    for (const c of entry.changes || []) {
      if (typeof c.to !== 'number') continue;
      const p = paths[c.key] || (paths[c.key] = { v0: typeof c.from === 'number' ? c.from : 0, steps: [] });
      p.steps.push([entry.t, c.to]);
      used.add(c.key.startsWith('programmes.') ? 'supply' : c.key === 'serviceabilityBuffer' ? 'apra' : c.key);
    }
  }
  const avgDev = (key) => {
    const p = paths[key];
    if (!p) return 0;
    let sum = 0;
    for (let t = 1; t <= T; t++) {
      let v = p.v0;
      for (const [ts, val] of p.steps) if (ts <= t) v = val;
      sum += v - p.v0;
    }
    return sum / T;
  };
  const net = {
    purchasesAdj: avgDev('purchasesAdj'), incomeTax: avgDev('incomeTax'), transfersAdj: avgDev('transfersAdj'), cashRate: avgDev('cashRate'),
    supply: avgDev('programmes.infrastructure') + avgDev('programmes.training') + avgDev('programmes.research'),
    apra: avgDev('serviceabilityBuffer'),
  };
  // fiscal impulse in share-of-GDP units: tax cut of 1pp ~ 0.53pp of GDP of disposable income, of which ~0.72 is spent
  const fiscalImpulse = net.purchasesAdj + 0.85 * net.transfersAdj * 0.72 - net.incomeTax * 0.53 * 0.72;
  const fiscal = Math.abs(fiscalImpulse) < 0.002 ? (FISCAL_KEYS.some((k) => used.has(k)) ? 'neutral' : 'none') : fiscalImpulse > 0 ? 'expansionary' : 'contractionary';
  const monetary = Math.abs(net.cashRate) < 0.2 ? (used.has('cashRate') ? 'neutral' : 'none') : net.cashRate < 0 ? 'expansionary' : 'contractionary';
  const changes = (policyHistory || []).reduce((a, e) => a + (e.changes?.length || 0), 0);
  // reversals: the cash rate moving in opposite directions
  let reversals = 0, lastDir = 0;
  for (const e of policyHistory || []) for (const c of e.changes || []) {
    if (c.key !== 'cashRate' && c.key !== 'purchasesAdj') continue;
    const dir = Math.sign((c.to ?? 0) - (c.from ?? 0));
    if (dir && lastDir && dir !== lastDir) reversals++;
    if (dir) lastDir = dir;
  }
  return { fiscal, monetary, supply: net.supply > 0.0005 ? 'expanded' : 'none', apra: net.apra > 0.1 ? 'tightened' : net.apra < -0.1 ? 'loosened' : 'none', net, used: [...used], changes, reversals };
}

/**
 * 3–5 reflection prompts grounded in this student's own mission.
 * @param mission        mission object (missions.js)
 * @param history        sim.history
 * @param policyHistory  sim.policyHistory
 */
export function reflectionQuestions(mission = {}, history = [], policyHistory = []) {
  const h = missionHistory(history);
  const out = [];
  const add = (q) => { if (q && !out.includes(q)) out.push(q); };
  if (h.length < 2) return (mission.reflection || []).slice(0, 5);
  const a = h[0], z = h[h.length - 1];
  const dU = z.unemployment - a.unemployment, dPi = z.cpi - a.cpi, dG = z.gdpGrowth - a.gdpGrowth;
  const st = policyStance(policyHistory, mission);
  const peakPi = Math.max(...h.map((x) => x.cpi));
  const minG = Math.min(...h.map((x) => x.gdpGrowth));
  const lowestP = Math.min(...h.map((x) => x.priceLevel ?? x.P ?? Infinity));
  const recession = h.some((x) => x.condition === 'RECESSION' && x.t > 0);

  const tool = st.fiscal === 'expansionary' && st.monetary === 'expansionary' ? 'combination of expansionary fiscal and monetary policy'
    : st.fiscal === 'contractionary' && st.monetary === 'contractionary' ? 'combination of contractionary fiscal and monetary policy'
      : st.fiscal !== 'none' && st.fiscal !== 'neutral' ? `${st.fiscal} fiscal policy`
        : st.monetary !== 'none' && st.monetary !== 'neutral' ? `${st.monetary} monetary policy` : null;

  // 1. The headline trade-off actually experienced
  if (tool && tool.includes('expansionary') && dU < -0.3 && dPi > 0.3) {
    add(`Your ${tool} reduced unemployment, but inflation increased. Explain why this occurred using the aggregate demand and aggregate supply model.`);
  } else if (tool && tool.includes('expansionary') && dU < -0.3) {
    add(`Your ${tool} reduced unemployment from ${a.unemployment.toFixed(1)}% to ${z.unemployment.toFixed(1)}%. Trace the transmission mechanism step by step from your policy to employment.`);
  } else if (tool && tool.includes('contractionary') && dPi < -0.3 && dU > 0.3) {
    add(`Your ${tool} lowered inflation, but unemployment rose from ${a.unemployment.toFixed(1)}% to ${z.unemployment.toFixed(1)}%. Explain this trade-off with the AD–AS model and the short-run Phillips curve.`);
  } else if (tool && tool.includes('contractionary') && dPi < -0.3) {
    add(`Your ${tool} brought inflation down from ${a.cpi.toFixed(1)}% to ${z.cpi.toFixed(1)}%. Which component of aggregate demand responded most, and why?`);
  } else if (!tool && st.changes === 0) {
    add('You did not change policy during this mission. Describe what happened to the economy and explain whether it would have adjusted on its own.');
  }

  // 2. Fiscal and monetary pulling in opposite directions
  if ((st.fiscal === 'expansionary' && st.monetary === 'contractionary') || (st.fiscal === 'contractionary' && st.monetary === 'expansionary')) {
    add(`Your fiscal policy was ${st.fiscal} while monetary policy was ${st.monetary}. Explain how these settings affected aggregate demand when combined, and why you chose them.`);
  }

  // 3. Disinflation versus deflation (a core misconception)
  if (dPi < -0.5 && z.cpi > 0 && Number.isFinite(lowestP) && (z.priceLevel ?? 0) >= lowestP - 1e-6) {
    add(`Inflation fell from ${a.cpi.toFixed(1)}% to ${z.cpi.toFixed(1)}%. Were prices falling during this mission? Explain the difference between disinflation and deflation using the price level.`);
  }
  if (h.some((x) => x.cpi < 0)) add('Inflation became negative at some point. What does deflation mean for the price level, and why can it be harmful?');

  // 4. Recession or overheating episodes
  if (recession) add(`The economy fell into recession during the mission (lowest annual growth ${minG.toFixed(1)}%). Identify what caused it. Was it an external shock, your policy, or both?`);
  if (h.some((x) => x.condition === 'OVERHEATING' && x.t > 1) && (st.fiscal === 'expansionary' || st.monetary === 'expansionary')) {
    add('At some point output ran above capacity and inflation rose. Was your policy still appropriate once the economy recovered? What would you change?');
  }

  // 5. Supply-side choices
  if (st.supply === 'expanded') add('You expanded supply-side programmes. Explain how they affect LRAS in the long run and AD in the short run.');
  if (st.apra === 'tightened' && !(mission.concepts || []).includes('macroprudential')) add('You tightened lending standards. How does this macroprudential tool differ from raising the cash rate?');

  // 6. Supply shocks
  if (peakPi - a.cpi > 1 && (mission.concepts || []).some((c) => c === 'sras-shift' || c === 'cost-push')) {
    add(`Inflation peaked at ${peakPi.toFixed(1)}%. Was this caused by demand or by costs? How should that change the policy response?`);
  }

  // 7. Lags and policy reversals
  if (st.reversals >= 2) add(`You reversed the direction of policy ${st.reversals} times. How might transmission lags have contributed to this?`);
  else if (mission.scenario?.lags === 'realistic' && st.changes > 0) add('Policy worked with long lags in this mission. Give one example where a lag changed the outcome of a decision.');

  // 8. Budget
  if (z.debtGDP - a.debtGDP > 4) add(`Public debt rose by ${(z.debtGDP - a.debtGDP).toFixed(1)} percentage points of GDP. Was that a reasonable cost for the outcomes you achieved? Explain.`);

  // Top up from the mission's authored questions
  for (const q of mission.reflection || []) { if (out.length >= 5) break; add(q); }
  if (out.length < 3) {
    add('Draw the AD–AS diagram for the most important change in this mission. Label which curve shifted and why.');
    add('Which objective was hardest to meet? Explain the trade-off involved.');
    add(`Real GDP growth moved from ${a.gdpGrowth.toFixed(1)}% to ${z.gdpGrowth.toFixed(1)}% (a change of ${dG >= 0 ? '+' : ''}${dG.toFixed(1)} points). What were the main drivers?`);
  }
  return out.slice(0, 5);
}

// ---------------------------------------------------------------------------
// Revision topics from concept-level assessment results
// ---------------------------------------------------------------------------

export const CONCEPT_INFO = {
  'fiscal-expansion': { title: 'Expansionary fiscal policy', module: 4, glossary: 'expansionary-fiscal-policy' },
  'fiscal-contraction': { title: 'Contractionary fiscal policy', module: 4, glossary: 'contractionary-fiscal-policy' },
  'monetary-expansion': { title: 'Expansionary monetary policy', module: 5, glossary: 'expansionary-monetary-policy' },
  'monetary-contraction': { title: 'Contractionary monetary policy', module: 5, glossary: 'contractionary-monetary-policy' },
  'cash-rate': { title: 'The cash rate and borrowing costs', module: 5, glossary: 'cash-rate' },
  transmission: { title: 'Monetary policy transmission', module: 5, glossary: 'transmission-mechanism' },
  'ad-shift': { title: 'Shifts in aggregate demand', module: 2, glossary: 'aggregate-demand' },
  'sras-shift': { title: 'Shifts in short-run aggregate supply', module: 3, glossary: 'short-run-aggregate-supply' },
  lras: { title: 'Long-run aggregate supply and potential output', module: 3, glossary: 'long-run-aggregate-supply' },
  stagflation: { title: 'Stagflation', module: 8, glossary: 'stagflation' },
  lags: { title: 'Policy lags', module: 8, glossary: 'policy-lags' },
  'policy-mix': { title: 'Policy coordination and the policy mix', module: 8, glossary: 'policy-mix' },
  'open-economy': { title: 'The open economy', module: 10, glossary: 'net-exports' },
  'supply-side': { title: 'Supply-side policy', module: 9, glossary: 'supply-side-policy' },
  'inflation-vs-price-level': { title: 'Inflation versus the price level', module: 6, glossary: 'price-level' },
  'unemployment-types': { title: 'Types of unemployment', module: 7, glossary: 'cyclical-unemployment' },
  'structural-unemployment': { title: 'Structural unemployment', module: 7, glossary: 'structural-unemployment' },
  'demand-pull': { title: 'Demand-pull inflation', module: 6, glossary: 'demand-pull-inflation' },
  'cost-push': { title: 'Cost-push inflation', module: 6, glossary: 'cost-push-inflation' },
  'inflation-expectations': { title: 'Inflation expectations', module: 6, glossary: 'inflation-expectations' },
  'phillips-curve': { title: 'The short-run Phillips curve', module: 8, glossary: 'phillips-curve' },
  multiplier: { title: 'The fiscal multiplier', module: 4, glossary: 'multiplier' },
  'budget-balance': { title: 'Budget deficits and surpluses', module: 4, glossary: 'budget-deficit' },
  'business-cycle': { title: 'The business cycle', module: 7, glossary: 'business-cycle' },
  'net-exports': { title: 'Exports, imports and net exports', module: 10, glossary: 'net-exports' },
  'terms-of-trade': { title: 'The terms of trade', module: 10, glossary: 'terms-of-trade' },
  'exchange-rate': { title: 'The exchange rate', module: 10, glossary: 'exchange-rate' },
  productivity: { title: 'Labour productivity', module: 9, glossary: 'productivity' },
  housing: { title: 'Housing, credit and household debt', module: 8, glossary: 'household-debt' },
  macroprudential: { title: 'Macroprudential policy (APRA)', module: 8, glossary: 'macroprudential-policy' },
  'financial-stability': { title: 'Financial stability', module: 8, glossary: 'financial-stability' },
  'central-bank-independence': { title: 'Central bank independence', module: 5, glossary: 'central-bank-independence' },
  'crowding-out': { title: 'Crowding out', module: 8, glossary: 'crowding-out' },
  'automatic-stabilisers': { title: 'Automatic stabilisers', module: 4, glossary: 'automatic-stabilisers' },
  'lower-bound': { title: 'The lower bound on interest rates', module: 5, glossary: 'zero-lower-bound' },
  deflation: { title: 'Deflation and disinflation', module: 6, glossary: 'deflation' },
  transfers: { title: 'Transfer payments versus government purchases', module: 4, glossary: 'transfer-payments' },
  gdp: { title: 'Gross domestic product', module: 1, glossary: 'gdp' },
  'real-vs-nominal': { title: 'Real versus nominal GDP', module: 1, glossary: 'real-gdp' },
};

const titleOf = (slug) => CONCEPT_INFO[slug]?.title || slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

/**
 * Suggest revision topics from concept-level results.
 * @param conceptStats  { [slug]: { correct, total, misconceptions? } }  (attempts also accepted for total)
 * @returns [{ concept, title, module, glossary, accuracy, attempts, priority: 'high'|'medium', reason }]
 *   sorted with the weakest first. Concepts with fewer than 2 attempts are only
 *   included when a misconception was recorded.
 */
export function revisionTopics(conceptStats = {}) {
  const out = [];
  for (const [concept, s] of Object.entries(conceptStats || {})) {
    const total = s.total ?? s.attempts ?? 0;
    const correct = s.correct ?? 0;
    const mis = s.misconceptions ? (Array.isArray(s.misconceptions) ? s.misconceptions.length : Number(s.misconceptions) || 0) : 0;
    if (!total && !mis) continue;
    const acc = total ? correct / total : 0;
    let priority = null, reason = '';
    if (mis > 0 && (total < 2 || acc < 0.8)) { priority = 'high'; reason = `A common misconception appeared ${mis} time${mis === 1 ? '' : 's'}.`; }
    else if (total >= 2 && acc < 0.5) { priority = 'high'; reason = `${correct} of ${total} answers correct.`; }
    else if (total >= 2 && acc < 0.75) { priority = 'medium'; reason = `${correct} of ${total} answers correct.`; }
    if (!priority) continue;
    const info = CONCEPT_INFO[concept] || {};
    out.push({ concept, title: titleOf(concept), module: info.module ?? null, glossary: info.glossary ?? null, accuracy: Math.round(acc * 100), attempts: total, priority, reason });
  }
  out.sort((x, y) => (x.priority === y.priority ? x.accuracy - y.accuracy : x.priority === 'high' ? -1 : 1));
  return out;
}
