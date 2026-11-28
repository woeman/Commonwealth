// Historical scenarios: STYLISED Australian episodes.
//
// Starting conditions are round-number approximations of the broad situation at the time,
// chosen for teaching. They are NOT official data, are not tied to a specific release, and
// should not be cited. Shocks use only event ids from engine/events.js and are scripted to
// resemble the shape of each episode, not its precise timing or magnitude. Institutional
// settings (exchange-rate regime, who sets interest rates, tax system) approximate the era.
// No quotations are attributed to real people.
//
// Schema: { id, title, years, kicker, summary, context:[strings], institutions:[strings],
//   questions:[strings], role, roles:[allowed], scenario: partial Simulation scenario,
//   era: { governmentSetsRates, lockRegime } }

export const HISTORICAL_NOTE = 'Stylised, not official data. Starting values are round-number approximations for teaching; events are scripted to resemble each episode\'s broad shape, not its exact timing.';

export const HISTORICAL = [
  {
    id: 'stagflation_1974', title: 'The stagflation of the 1970s', years: '1974–', kicker: 'Oil shock and wage explosion',
    summary: 'A world oil-price shock and global inflation arrive on top of rapid wage growth and an economy running hot. Inflation is in double digits while unemployment begins to climb from very low levels.',
    context: ['Inflation in the low teens, unemployment around 2–3% and rising', 'Global inflation and an oil-price shock; a world downturn follows', 'Strong wage pressure from centralised wage-setting'],
    institutions: ['Exchange rate fixed by the authorities (no float)', 'No inflation target and no independent central bank: interest-rate settings are a government decision', 'No GST; company tax well above modern levels', 'Centralised wage arbitration'],
    questions: ['Can demand restraint alone bring inflation down when the shock comes from costs?', 'What does a fixed exchange rate mean for imported inflation?'],
    role: 'treasurer', roles: ['treasurer', 'pm'],
    era: { governmentSetsRates: true, lockRegime: true },
    scenario: {
      start: { year: 1974, q: 1 },
      init: { growth: 2, inflation: 12, unemployment: 2.5, uStar: 3, cash: 10, debtGDP: 10, confHalfLife: 8 },
      policy: { rbaMode: 'player', regime: 'inflation_target', gst: 0, companyTax: 0.45, labourReform: -0.8 },
      profileOverrides: { fxFloat: false },
      scripted: [{ t: 0, id: 'oil_shock', mag: 1.3, dur: 6 }, { t: 0, id: 'world_inflation', mag: 1.2, dur: 8 }, { t: 1, id: 'strikes', mag: 1.0, dur: 4 }, { t: 3, id: 'global_recession', mag: 0.9, dur: 6 }],
    },
  },
  {
    id: 'recession_1990', title: 'The early-1990s recession', years: '1990–', kicker: 'The bust after the boom',
    summary: 'Very high interest rates, imposed to cool a credit and asset-price boom, coincide with a downturn abroad and a commercial property bust. Unemployment is about to rise sharply.',
    context: ['Cash rate in the mid-teens after a period of tightening', 'Inflation still well above later target levels', 'Commercial property and financial losses mounting', 'A recession in major economies'],
    institutions: ['The dollar floats (since the early 1980s)', 'No formal inflation target yet; the government has a strong say in interest-rate decisions', 'No GST; company tax above modern levels', 'Financial system recently deregulated'],
    questions: ['How quickly should rates be cut once demand collapses?', 'Is the resulting fall in inflation worth the rise in unemployment?'],
    role: 'treasurer', roles: ['treasurer', 'pm'],
    era: { governmentSetsRates: true, lockRegime: true },
    scenario: {
      start: { year: 1990, q: 3 },
      init: { growth: 1, inflation: 6.5, unemployment: 7, uStar: 6, cash: 14, debtGDP: 15, confHalfLife: 8 },
      policy: { rbaMode: 'player', regime: 'inflation_target', gst: 0, companyTax: 0.39 },
      scripted: [{ t: 0, id: 'us_slowdown', mag: 1.0, dur: 4 }, { t: 0, id: 'confidence_collapse', mag: 1.0, dur: 4 }, { t: 1, id: 'construction_insolvency', mag: 1.0, dur: 4 }, { t: 1, id: 'share_crash', mag: 0.7, dur: 3 }],
    },
  },
  {
    id: 'gfc_2008', title: 'The global financial crisis', years: '2008–', kicker: 'Credit markets freeze',
    summary: 'The economy enters the crisis near capacity, with inflation above the target band and a high cash rate. Then global credit markets seize up, world demand slumps and commodity prices fall.',
    context: ['Cash rate around 7% after a tightening cycle', 'Inflation above the 2–3% band; unemployment low', 'Low public debt and a budget surplus', 'Chinese demand recovers relatively quickly'],
    institutions: ['Independent Reserve Bank with a 2–3% inflation target', 'Floating dollar', 'GST at 10%, company tax 30%', 'APRA supervises banks'],
    questions: ['How large, how fast and how temporary should fiscal support be?', 'Does a floating dollar act as a shock absorber?'],
    role: 'treasurer', roles: ['treasurer', 'governor', 'pm'],
    era: {},
    scenario: {
      start: { year: 2008, q: 3 },
      init: { growth: 2.5, inflation: 4.5, unemployment: 4.2, uStar: 5, cash: 7, debtGDP: 10 },
      scripted: [{ t: 1, id: 'global_financial_crisis', mag: 1.2, dur: 6 }, { t: 2, id: 'commodity_collapse', mag: 0.8, dur: 4 }, { t: 3, id: 'china_stimulus', mag: 1.1, dur: 8 }],
    },
  },
  {
    id: 'mining_2011', title: 'The mining boom', years: '2011–', kicker: 'Terms-of-trade peak',
    summary: 'Commodity prices are near a historic high and mining investment is surging, lifting the dollar and squeezing manufacturing, tourism and education exports. The boom will not last.',
    context: ['Terms of trade near a peak; mining investment booming', 'A strong dollar', 'Moderate debt after the crisis-era deficits', 'Later: new iron-ore supply and slowing Chinese construction'],
    institutions: ['Independent Reserve Bank with a 2–3% inflation target', 'Floating dollar', 'GST at 10%, company tax 30%'],
    questions: ['Should a resource windfall be taxed or saved?', 'What happens to the two-speed economy when prices fall?'],
    role: 'treasurer', roles: ['treasurer', 'governor', 'pm'],
    era: {},
    scenario: {
      start: { year: 2011, q: 2 },
      init: { growth: 2.5, inflation: 3.4, unemployment: 5, uStar: 5, cash: 4.75, debtGDP: 20 },
      scripted: [{ t: 0, id: 'commodity_supercycle', mag: 1.0, dur: 10 }, { t: 10, id: 'iron_ore_supply', mag: 1.0, dur: 10 }, { t: 12, id: 'china_property_slump', mag: 0.9, dur: 10 }],
    },
  },
  {
    id: 'pandemic_2020', title: 'The pandemic recession', years: '2020–', kicker: 'A sudden stop',
    summary: 'A pandemic shuts down large parts of the economy almost overnight. Borders close, students and tourists stop arriving, and confidence collapses. Rates are already low.',
    context: ['Cash rate below 1% before the shock', 'Unemployment around 5% and about to jump', 'A sharp but potentially short contraction', 'Later: supply bottlenecks and global inflation'],
    institutions: ['Independent Reserve Bank with a 2–3% inflation target', 'Floating dollar', 'GST at 10%, company tax 30%', 'Unconventional monetary tools available (QE, forward guidance)'],
    questions: ['What can monetary policy do at the lower bound?', 'How should emergency support be withdrawn?'],
    role: 'treasurer', roles: ['treasurer', 'governor', 'pm'],
    era: {},
    scenario: {
      start: { year: 2020, q: 1 },
      init: { growth: 1.5, inflation: 2, unemployment: 5.2, uStar: 5, cash: 0.75, debtGDP: 40 },
      scripted: [{ t: 0, id: 'pandemic', mag: 1.2, dur: 4 }, { t: 0, id: 'student_exodus', mag: 1.0, dur: 6 }, { t: 5, id: 'shipping_disruption', mag: 1.0, dur: 4 }, { t: 7, id: 'world_inflation', mag: 1.0, dur: 6 }],
    },
  },
  {
    id: 'inflation_2022', title: 'The 2022 inflation surge', years: '2022–', kicker: 'Prices take off',
    summary: 'After the pandemic, demand rebounds into strained supply chains and a global energy shock. Inflation rises far above target while unemployment falls to multi-decade lows and the cash rate is still near zero.',
    context: ['Inflation well above target and rising', 'Unemployment below 4%', 'Cash rate near zero; high public debt after pandemic support', 'Global energy crisis and rising world interest rates'],
    institutions: ['Independent Reserve Bank with a 2–3% inflation target', 'Floating dollar', 'GST at 10%, company tax 30%'],
    questions: ['How fast should rates rise, and how far?', 'Can inflation fall without a recession?'],
    role: 'governor', roles: ['treasurer', 'governor', 'pm'],
    era: {},
    scenario: {
      start: { year: 2022, q: 2 },
      init: { growth: 3.5, inflation: 5.5, unemployment: 3.8, uStar: 4.25, cash: 0.35, debtGDP: 55 },
      scripted: [{ t: 0, id: 'energy_crisis', mag: 1.0, dur: 6 }, { t: 0, id: 'world_inflation', mag: 1.1, dur: 6 }, { t: 1, id: 'world_rates_up', mag: 1.0, dur: 8 }, { t: 0, id: 'skills_shortage', mag: 1.0, dur: 6 }],
    },
  },
];
export const HISTORICAL_BY_ID = Object.fromEntries(HISTORICAL.map((x) => [x.id, x]));
