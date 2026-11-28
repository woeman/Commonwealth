// Fictional starting scenarios for Policymaker and Commonwealth, and player roles.
// All starting values are round teaching values, not official statistics.

export const START_SCENARIOS = [
  {
    id: 'present', title: 'Present day, 2027', kicker: 'Baseline',
    summary: 'Inflation is drifting back towards the target band after a period of high prices; unemployment is low, the budget is close to balance and debt is moderate. A calm start with plenty of room for long-term reform.',
    start: { year: 2027, q: 1 }, init: { growth: 2.0, inflation: 3.0, unemployment: 4.3, cash: 3.6, debtGDP: 35 }, scripted: [],
  },
  {
    id: 'mining_peak', title: 'Mining boom peak', kicker: 'Terms-of-trade windfall',
    summary: 'Commodity prices are near a cyclical high. National income, mining investment and the dollar are strong, while trade-exposed industries struggle. How much of the windfall should be saved, and what happens when it ends?',
    start: { year: 2027, q: 1 }, init: { growth: 3.4, inflation: 3.3, unemployment: 4.6, cash: 4.25, debtGDP: 25, confHalfLife: 10 },
    scripted: [{ t: 0, id: 'commodity_supercycle', mag: 1.1, dur: 12 }, { t: 0, id: 'china_stimulus', mag: 0.9, dur: 6 }, { t: 14, id: 'iron_ore_supply', mag: 1.0, dur: 10 }],
  },
  {
    id: 'housing_bubble', title: 'Housing bubble', kicker: 'Financial vulnerability',
    summary: 'Years of low interest rates have pushed dwelling prices and household debt to record highs. Growth looks healthy, but the financial system is increasingly exposed to a turn in sentiment.',
    start: { year: 2027, q: 1 }, init: { growth: 2.9, inflation: 2.8, unemployment: 4.1, cash: 2.1, debtGDP: 32 },
    policy: { serviceabilityBuffer: 2.0 },
    scripted: [{ t: 0, id: 'housing_frenzy', mag: 1.2, dur: 6 }, { t: 9, id: 'housing_sentiment_turn', mag: 1.0, dur: 6 }],
  },
  {
    id: 'stagflation', title: 'Stagflationary shock', kicker: 'Supply crisis',
    summary: 'A global energy crisis has pushed inflation far above target while growth stalls. Tightening policy fights inflation but deepens the slowdown; easing risks unanchoring expectations.',
    start: { year: 2027, q: 1 }, init: { growth: 0.6, inflation: 6.5, unemployment: 5.6, cash: 4.0, debtGDP: 38, confHalfLife: 10 },
    scripted: [{ t: 0, id: 'energy_crisis', mag: 1.0, dur: 6 }, { t: 3, id: 'shipping_disruption', mag: 0.8, dur: 3 }],
  },
  {
    id: 'post_pandemic', title: 'Post-pandemic recovery', kicker: 'Reopening',
    summary: 'The economy is reopening after a pandemic. Rates are at the lower bound, debt has risen sharply, demand is rebounding and supply chains are strained. When should emergency support be withdrawn?',
    start: { year: 2027, q: 1 }, init: { growth: 4.4, inflation: 3.6, unemployment: 5.4, cash: 0.25, debtGDP: 55, confHalfLife: 6 },
    scripted: [{ t: 0, id: 'shipping_disruption', mag: 1.1, dur: 4 }, { t: 2, id: 'world_inflation', mag: 1.0, dur: 6 }, { t: 1, id: 'skills_shortage', mag: 1.0, dur: 6 }],
  },
  {
    id: 'global_slump', title: 'Global slump', kicker: 'External demand shock',
    summary: 'A recession among trading partners is cutting export demand and commodity prices. Confidence is falling. Rates have some room to fall; the budget has room to support demand.',
    start: { year: 2027, q: 1 }, init: { growth: 0.8, inflation: 2.2, unemployment: 5.2, cash: 3.1, debtGDP: 34, confHalfLife: 8 },
    scripted: [{ t: 0, id: 'global_recession', mag: 1.1, dur: 6 }, { t: 1, id: 'confidence_collapse', mag: 0.8, dur: 4 }],
  },
  {
    id: 'custom', title: 'Custom start', kicker: 'Design your own',
    summary: 'Set the starting growth, inflation, unemployment, cash rate and debt yourself. The engine back-solves the demand conditions that produce them.',
    start: { year: 2027, q: 1 }, init: { growth: 2.0, inflation: 2.5, unemployment: 4.5, cash: 3.5, debtGDP: 35 }, scripted: [], custom: true,
  },
];
export const START_BY_ID = Object.fromEntries(START_SCENARIOS.map((s) => [s.id, s]));

export const ROLES = [
  { id: 'treasurer', title: 'Treasurer', kicker: 'Federal Government',
    text: 'You run the budget, taxes, migration, housing, trade and structural policy. The Reserve Bank sets the cash rate independently, using its own (imperfect) forecasts. Legislated measures need the Senate when politics is on.' },
  { id: 'governor', title: 'Reserve Bank Governor', kicker: 'Monetary authority',
    text: 'You set the cash rate, the policy framework, QE and forward guidance, and advise on lending standards. An autonomous government sets the budget each year in response to conditions.' },
  { id: 'pm', title: 'Prime Minister (sandbox)', kicker: 'All institutions',
    text: 'You control fiscal and monetary policy together. You can hand the cash rate back to an independent Reserve Bank at any time.' },
];
export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r]));

/** Which policy areas a role may change. areas: fiscal, monetary, regime, apra, gov */
export function roleCan(sim, area) {
  const cmd = sim.scenario.cmd || {};
  const role = cmd.role || (sim.policy.rbaMode === 'player' ? 'pm' : 'treasurer');
  const era = cmd.era || {};
  if (area === 'lab') return true;
  if (role === 'governor') return area === 'monetary' || area === 'apra' || (area === 'regime' && !era.lockRegime);
  if (area === 'monetary') {
    if (role === 'pm') return sim.effectivePolicy.rbaMode === 'player' || !sim.profile.autonomousRBA;
    return !!era.governmentSetsRates && sim.effectivePolicy.rbaMode === 'player';
  }
  if (area === 'regime') return !era.lockRegime;
  return true;
}
export const roleOf = (sim) => sim.scenario.cmd?.role || (sim.policy.rbaMode === 'player' ? 'pm' : 'treasurer');
