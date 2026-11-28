// Economic Philosophy Challenges.
//
// Each challenge pairs a POLICY PACKAGE (a partial policy object using the keys of
// engine/policies.js defaultPolicy()) with the tradition's institutional commitments, its
// OWN criteria of success (a scoring function over the simulated history) and the main
// debates and critiques. Outcomes are not predetermined: the same package can succeed or
// fail depending on conditions, shocks, institutional quality and how it is managed.
//
// Important: a policy package is a simplification. It cannot reproduce a whole school of
// thought, which includes theories of value, history, institutions and ethics that no set
// of slider positions captures. Each entry says so in `caveat`.

import { SPENDING_BY_ID } from '../engine/policies.js';

const x = (id, m) => SPENDING_BY_ID[id].base * m;
const CAVEAT = 'This package translates a few of the tradition\'s policy implications into the game\'s instruments. It does not reproduce the whole school of thought, whose proponents disagree among themselves and whose ideas extend well beyond macroeconomic settings.';

// ---------------------------------------------------------------------------- scoring helpers
function real(history) { return (history || []).filter((h) => h && !h.synthetic); }
function stat(h, key, fn = 'mean') {
  const a = h.map((r) => r[key]).filter(Number.isFinite);
  if (!a.length) return undefined;
  if (fn === 'last') return a[a.length - 1];
  const m = a.reduce((s, v) => s + v, 0) / a.length;
  if (fn === 'mean') return m;
  if (fn === 'sd') return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / a.length);
  if (fn === 'max') return Math.max(...a);
  if (fn === 'min') return Math.min(...a);
  return m;
}
const lin = (v, best, worst) => (v === undefined ? 50 : Math.max(0, Math.min(100, 100 * (v - worst) / (best - worst))));
function growthOf(h, key) {
  if (h.length < 5) return undefined;
  const a = h[0][key], b = h[h.length - 1][key];
  if (!(a > 0 && b > 0)) return undefined;
  return (Math.pow(b / a, 4 / (h.length - 1)) - 1) * 100;
}
function recessionShare(h) { return h.length ? h.filter((r) => r.gdpGrowth < 0).length / h.length * 100 : 0; }

/** Build a scorer from components [{label, weight, value(h) -> number, best, worst, unit}]. */
function scorer(components) {
  return (history) => {
    const h = real(history);
    const comps = components.map((c) => {
      const v = c.value(h);
      return { label: c.label, value: v, unit: c.unit || '', score: lin(v, c.best, c.worst), weight: c.weight };
    });
    const W = comps.reduce((s, c) => s + c.weight, 0);
    const total = comps.reduce((s, c) => s + c.score * c.weight, 0) / W;
    return { total, components: comps, quarters: h.length };
  };
}

// ---------------------------------------------------------------------------- challenges
export const PHILOSOPHIES = [
  {
    id: 'laissez_faire', title: 'Laissez-faire capitalism', tradition: 'Classical liberalism',
    summary: 'A limited state that protects property, enforces contracts and provides core public goods, leaving resource allocation to markets.',
    policy: {
      companyTax: 0.22, deregulation: 0.7, competition: -0.2, publicOwnership: -0.7, tariff: 0, minimumWage: -10, labourReform: 0.8,
      ubRate: 0.8, rbaMode: 'auto', regime: 'inflation_target',
      spend: { industry: x('industry', 0.2), regional: x('regional', 0.4), agriculture: x('agriculture', 0.3), family: x('family', 0.8), admin: x('admin', 0.85) },
    },
    commitments: ['Balanced budgets over the cycle', 'Free trade', 'Minimal industry assistance', 'Flexible labour markets'],
    successCriteria: 'Growth in real income per person, a small public sector, and low inflation.',
    score: scorer([
      { label: 'Real GDP per person growth', weight: 3, value: (h) => growthOf(h, 'realGdpPerCapita'), best: 2.5, worst: 0, unit: '% a year' },
      { label: 'Federal spending', weight: 2, value: (h) => stat(h, 'spendingGDP'), best: 20, worst: 32, unit: '% of GDP' },
      { label: 'Inflation', weight: 1, value: (h) => Math.abs((stat(h, 'cpi') ?? 2.5) - 2), best: 0, worst: 4, unit: 'pp from 2%' },
      { label: 'Productivity growth', weight: 2, value: (h) => stat(h, 'productivityGrowth'), best: 2, worst: 0, unit: '%' },
    ]),
    debates: ['Can wages and prices adjust fast enough to clear labour markets after large shocks?', 'Who provides insurance against unemployment and old age if the state retreats?'],
    critiques: ['Keynesians: demand shortfalls can persist without stabilisation.', 'Institutionalists: markets depend on rules and public capacity that minimal states underfund.', 'Distributional critics: gains may be concentrated.'],
    caveat: CAVEAT,
  },
  {
    id: 'keynesian', title: 'Keynesian demand management', tradition: 'Keynesian economics',
    summary: 'Active fiscal policy alongside monetary policy to keep aggregate demand close to the economy\'s capacity.',
    policy: {
      rbaMode: 'auto', regime: 'inflation_target', ubRate: 1.15,
      spend: { infrastructure: x('infrastructure', 1.3), transport: x('transport', 1.2), publicHousing: x('publicHousing', 1.6) },
      brackets: [{ from: 18200, rate: 0.16 }, { from: 45000, rate: 0.30 }, { from: 135000, rate: 0.37 }, { from: 190000, rate: 0.47 }],
    },
    commitments: ['Counter-cyclical budgets: deficits in slumps, surpluses in booms', 'A pipeline of public investment', 'Strong automatic stabilisers'],
    successCriteria: 'Low and stable cyclical unemployment, a small output gap and few recession quarters.',
    score: scorer([
      { label: 'Cyclical unemployment', weight: 3, value: (h) => stat(h, 'cyclical'), best: 0, worst: 2.5, unit: 'pp' },
      { label: 'Output gap volatility', weight: 2, value: (h) => stat(h, 'outputGap', 'sd'), best: 0.5, worst: 3, unit: 'pp s.d.' },
      { label: 'Recession quarters', weight: 2, value: (h) => recessionShare(h), best: 0, worst: 25, unit: '%' },
      { label: 'Debt sustainability', weight: 1, value: (h) => stat(h, 'debtGDP', 'last'), best: 30, worst: 110, unit: '% of GDP' },
    ]),
    debates: ['How large are fiscal multipliers when the central bank responds?', 'Do deficits in slumps actually turn into surpluses in booms?'],
    critiques: ['Monetarists: long and variable lags make fine-tuning destabilising.', 'Public choice: politics biases budgets towards deficits.', 'Supply-side critics: demand management cannot fix supply shocks.'],
    caveat: CAVEAT,
  },
  {
    id: 'democratic_socialism', title: 'Democratic socialism', tradition: 'Socialist and social-democratic traditions',
    summary: 'Democratic control over key sectors, strong labour institutions and universal public services, financed by progressive taxation.',
    policy: {
      publicOwnership: 0.6, competition: 0.5, wealthTax: 2, inheritanceTax: 0.2, cgtDiscount: 0.25, negativeGearing: false, rentCap: true,
      minimumWage: 8, labourReform: -0.7, jobGuarantee: true, companyTax: 0.32,
      spend: { publicHousing: x('publicHousing', 3), health: x('health', 1.2), childcare: x('childcare', 1.5), schools: x('schools', 1.15), admin: x('admin', 1.25) },
      brackets: [{ from: 18200, rate: 0.16 }, { from: 45000, rate: 0.30 }, { from: 135000, rate: 0.40 }, { from: 190000, rate: 0.50 }],
    },
    commitments: ['Public ownership of strategic and natural-monopoly sectors', 'Universal services', 'Collective bargaining', 'Employment guarantee'],
    successCriteria: 'Low inequality and poverty, full employment, and secure housing.',
    score: scorer([
      { label: 'Income inequality (Gini)', weight: 3, value: (h) => stat(h, 'gini', 'last'), best: 0.26, worst: 0.38, unit: '' },
      { label: 'Relative poverty', weight: 2, value: (h) => stat(h, 'poverty', 'last'), best: 6, worst: 16, unit: '%' },
      { label: 'Unemployment', weight: 2, value: (h) => stat(h, 'unemployment'), best: 3, worst: 8, unit: '%' },
      { label: 'Homelessness', weight: 1, value: (h) => stat(h, 'homelessness', 'last'), best: 60, worst: 180, unit: 'thousand' },
    ]),
    debates: ['How do public enterprises get the information and incentives to innovate?', 'Can high taxes on capital coexist with an open capital account?'],
    critiques: ['Austrians: economic calculation without market prices is impaired.', 'Public choice: bureaucracies pursue their own interests.', 'Developmentalists: ownership matters less than capability-building.'],
    caveat: CAVEAT,
  },
  {
    id: 'economic_nationalism', title: 'Economic nationalism', tradition: 'Mercantilist and national-economy traditions',
    summary: 'Using trade, investment and migration policy to build domestic production and reduce strategic dependence.',
    policy: {
      tariff: 12, nom: 140, foreignBuyerBan: true, studentCap: true, publicOwnership: 0.2, energyReform: 0.3, resourceRent: 0.2,
      spend: { industry: x('industry', 2.5), defence: x('defence', 1.2), regional: x('regional', 1.5) },
    },
    commitments: ['Protection of strategic industries', 'Lower immigration', 'Restrictions on foreign ownership', 'Sovereign capability in defence and energy'],
    successCriteria: 'A larger manufacturing base, a stronger external position and high domestic employment.',
    score: scorer([
      { label: 'Manufacturing share of output', weight: 3, value: (h) => stat(h, 'manufacturingShare', 'last'), best: 9, worst: 4, unit: '%' },
      { label: 'Current account balance', weight: 2, value: (h) => stat(h, 'currentAccountGDP'), best: 1, worst: -5, unit: '% of GDP' },
      { label: 'Unemployment', weight: 2, value: (h) => stat(h, 'unemployment'), best: 3.5, worst: 8, unit: '%' },
      { label: 'Real wages', weight: 1, value: (h) => stat(h, 'realWageGrowth'), best: 1.5, worst: -1, unit: '% a year' },
    ]),
    debates: ['Do tariffs protect jobs or just raise prices for consumers and exporters?', 'Is lower migration a remedy for housing pressure or a drag on labour supply and ageing?'],
    critiques: ['Classical liberals: protection shelters inefficiency and invites retaliation.', 'Developmentalists: protection without export discipline breeds rent-seeking.'],
    caveat: CAVEAT,
  },
  {
    id: 'monetarism', title: 'Monetarism', tradition: 'Monetarist / Chicago school',
    summary: 'A steady rule for monetary growth, minimal fiscal activism and reliance on markets for real adjustment.',
    policy: {
      rbaMode: 'auto', regime: 'money_growth', ubRate: 0.9, deregulation: 0.3, forwardGuidance: 0, qe: 0,
      spend: { industry: x('industry', 0.5), admin: x('admin', 0.9) },
    },
    commitments: ['A pre-announced money growth rule', 'No discretionary fiscal stimulus', 'Balanced structural budget'],
    successCriteria: 'Low, stable inflation and stable growth of money and nominal spending.',
    score: scorer([
      { label: 'Average inflation', weight: 3, value: (h) => Math.abs((stat(h, 'cpi') ?? 2.5) - 2.5), best: 0, worst: 3, unit: 'pp from 2.5%' },
      { label: 'Inflation volatility', weight: 2, value: (h) => stat(h, 'cpi', 'sd'), best: 0.4, worst: 2.5, unit: 'pp s.d.' },
      { label: 'Money growth volatility', weight: 1, value: (h) => stat(h, 'moneyGrowth', 'sd'), best: 1, worst: 5, unit: 'pp s.d.' },
      { label: 'Expectations anchoring', weight: 2, value: (h) => Math.abs((stat(h, 'inflationExpectations', 'last') ?? 2.5) - 2.5), best: 0, worst: 2, unit: 'pp' },
    ]),
    debates: ['Is money demand stable enough for a money growth rule?', 'What does a monetary rule do in a banking crisis?'],
    critiques: ['Post-Keynesians: money is endogenous to lending, so the central bank cannot fix its quantity.', 'New Keynesians: interest-rate rules achieve the same goals more reliably.'],
    caveat: CAVEAT,
  },
  {
    id: 'austrian', title: 'Austrian economics', tradition: 'Austrian school',
    summary: 'Sound money, no attempt to hold interest rates below their natural level, and freedom for entrepreneurial discovery.',
    policy: {
      rbaMode: 'auto', regime: 'money_growth', qe: 0, forwardGuidance: 0, capitalRequirement: 2, deregulation: 0.8, publicOwnership: -0.8,
      companyTax: 0.2, minimumWage: -10, fhbGrant: 0,
      spend: { industry: 0, regional: x('regional', 0.3), agriculture: 0, rnd: x('rnd', 0.6), admin: x('admin', 0.8), family: x('family', 0.85) },
    },
    commitments: ['No bailouts', 'Conservative banking (higher capital)', 'Minimal state direction of investment'],
    successCriteria: 'No credit-fuelled booms or busts, low debt, and positive real interest rates.',
    score: scorer([
      { label: 'Credit growth volatility', weight: 2, value: (h) => stat(h, 'creditGrowth', 'sd'), best: 1, worst: 6, unit: 'pp s.d.' },
      { label: 'Peak dwelling overvaluation', weight: 2, value: (h) => stat(h, 'dwellingOvervaluation', 'max'), best: 0, worst: 30, unit: '%' },
      { label: 'Household debt', weight: 1, value: (h) => stat(h, 'householdDebtIncome', 'last'), best: 120, worst: 220, unit: '% of income' },
      { label: 'Public debt', weight: 1, value: (h) => stat(h, 'debtGDP', 'last'), best: 15, worst: 90, unit: '% of GDP' },
      { label: 'Real cash rate (positive is better)', weight: 1, value: (h) => stat(h, 'realCash'), best: 1.5, worst: -2, unit: '%' },
    ]),
    debates: ['Is the "natural rate of interest" observable?', 'Should a deflationary collapse be allowed to run its course?'],
    critiques: ['Keynesians and monetarists: liquidation in a slump destroys viable firms along with unviable ones.', 'Historians of the 1930s: tight money deepened the Depression.'],
    caveat: CAVEAT + ' The game has no gold standard or free banking; a money growth rule and higher bank capital are the nearest available instruments.',
  },
  {
    id: 'developmental', title: 'Developmental statism', tradition: 'Developmental and German Historical traditions',
    summary: 'A strategic state building industrial and technological capabilities, with support conditional on performance.',
    policy: {
      tariff: 6, energyReform: 0.6, automationIncentive: 0.6, publicOwnership: 0.3, competition: 0.2, companyTax: 0.25, resourceRent: 0.25,
      spend: { rnd: x('rnd', 2.2), universities: x('universities', 1.4), vocational: x('vocational', 1.5), industry: x('industry', 2.5), infrastructure: x('infrastructure', 1.4), admin: x('admin', 1.15) },
    },
    commitments: ['Long-horizon industrial strategy', 'Conditional, time-limited industry support', 'Public development finance'],
    successCriteria: 'Faster productivity growth, a deeper manufacturing and technology base, and rising human capital.',
    score: scorer([
      { label: 'Productivity growth', weight: 3, value: (h) => stat(h, 'productivityGrowth'), best: 2.2, worst: 0.3, unit: '%' },
      { label: 'Manufacturing share', weight: 2, value: (h) => stat(h, 'manufacturingShare', 'last'), best: 8, worst: 4, unit: '%' },
      { label: 'Human capital', weight: 1, value: (h) => stat(h, 'humanCapital', 'last'), best: 104, worst: 99, unit: 'index' },
      { label: 'Real GDP per person growth', weight: 1, value: (h) => growthOf(h, 'realGdpPerCapita'), best: 2.5, worst: 0, unit: '%' },
    ]),
    debates: ['Can governments "pick winners", or only create conditions?', 'Does the East Asian experience transfer to a resource-rich, high-wage democracy?'],
    critiques: ['Public choice: industry policy attracts lobbying and capture.', 'Classical liberals: subsidies divert capital from more productive uses.'],
    caveat: CAVEAT,
  },
  {
    id: 'georgism', title: 'Georgism', tradition: 'Georgist economics',
    summary: 'Raise public revenue mainly from land and natural-resource rents, and cut taxes on labour, capital and transactions.',
    policy: {
      landTax: 1.2, stampDutySwitch: 1, resourceRent: 0.4, companyTax: 0.25, negativeGearing: false, planningReform: 0.7, tariff: 0,
      brackets: [{ from: 18200, rate: 0.13 }, { from: 45000, rate: 0.27 }, { from: 135000, rate: 0.35 }, { from: 190000, rate: 0.42 }],
    },
    commitments: ['Land value tax replacing stamp duty and part of income tax', 'Resource rents returned to the public', 'Free trade'],
    successCriteria: 'Housing affordability, revenue raised from land rather than labour, and productivity.',
    score: scorer([
      { label: 'Price-to-income ratio', weight: 3, value: (h) => stat(h, 'priceToIncome', 'last'), best: 5, worst: 9.5, unit: 'x' },
      { label: 'Land & wealth taxes in revenue', weight: 2, value: (h) => { const r = h[h.length - 1]; return r && r.revenue ? r.taxWealthLand / r.revenue * 100 : undefined; }, best: 15, worst: 0, unit: '% of revenue' },
      { label: 'Dwelling overvaluation', weight: 1, value: (h) => stat(h, 'dwellingOvervaluation', 'last'), best: 0, worst: 25, unit: '%' },
      { label: 'Productivity growth', weight: 1, value: (h) => stat(h, 'productivityGrowth'), best: 2, worst: 0.3, unit: '%' },
    ]),
    debates: ['How should asset-rich, income-poor owners be treated in the transition?', 'Can land values be separated reliably from improvements?'],
    critiques: ['Property owners: a land tax is a capital levy on existing wealth.', 'Some economists: the base may be too narrow to fund a modern state.'],
    caveat: CAVEAT,
  },
  {
    id: 'mixed_economy', title: 'Mixed economy', tradition: 'Post-war consensus / pragmatic centre',
    summary: 'Markets for most goods, public provision of core services, an independent central bank, and moderate redistribution.',
    policy: {
      rbaMode: 'auto', regime: 'inflation_target', competition: 0.3, energyReform: 0.3, planningReform: 0.4,
      spend: { infrastructure: x('infrastructure', 1.1), vocational: x('vocational', 1.2) },
    },
    commitments: ['Independent central bank', 'Universal health and education', 'Competition policy', 'Fiscal sustainability'],
    successCriteria: 'A balanced dashboard: growth, inflation near target, low unemployment, moderate inequality and sustainable debt.',
    score: scorer([
      { label: 'Real GDP growth', weight: 1, value: (h) => stat(h, 'gdpGrowth'), best: 3, worst: 0.5, unit: '%' },
      { label: 'Inflation from target', weight: 1, value: (h) => Math.abs((stat(h, 'cpi') ?? 2.5) - 2.5), best: 0, worst: 3, unit: 'pp' },
      { label: 'Unemployment', weight: 1, value: (h) => stat(h, 'unemployment'), best: 3.5, worst: 8, unit: '%' },
      { label: 'Income inequality (Gini)', weight: 1, value: (h) => stat(h, 'gini', 'last'), best: 0.28, worst: 0.38, unit: '' },
      { label: 'Public debt', weight: 1, value: (h) => stat(h, 'debtGDP', 'last'), best: 30, worst: 100, unit: '% of GDP' },
    ]),
    debates: ['Does the middle way avoid the failures of both extremes, or combine them?', 'Who decides the weights on competing objectives?'],
    critiques: ['From the right: creeping expansion of the state.', 'From the left: accepts inequality and private power as given.'],
    caveat: CAVEAT,
  },
  {
    id: 'radical_deregulation', title: 'Radical deregulation', tradition: 'Market liberalism / supply-side',
    summary: 'Removing regulatory and labour-market constraints, privatising state enterprises and cutting taxes on capital.',
    policy: {
      deregulation: 1, competition: -0.2, labourReform: 1, minimumWage: -20, publicOwnership: -1, companyTax: 0.18, planningReform: 1,
      serviceabilityBuffer: 1.0, dtiLimit: false, tariff: 0, ubRate: 0.75,
    },
    commitments: ['Privatisation', 'Labour-market deregulation', 'Lower capital taxes', 'Lighter prudential rules'],
    successCriteria: 'Faster growth and productivity with a smaller public sector.',
    score: scorer([
      { label: 'Productivity growth', weight: 3, value: (h) => stat(h, 'productivityGrowth'), best: 2.2, worst: 0.3, unit: '%' },
      { label: 'Real GDP growth', weight: 2, value: (h) => stat(h, 'gdpGrowth'), best: 3.5, worst: 1, unit: '%' },
      { label: 'Federal spending', weight: 1, value: (h) => stat(h, 'spendingGDP'), best: 20, worst: 32, unit: '% of GDP' },
      { label: 'Business investment', weight: 1, value: (h) => { const r = h[h.length - 1]; return r && r.realGDP ? r.businessInvestment / r.realGDP * 100 : undefined; }, best: 14, worst: 9, unit: '% of GDP' },
    ]),
    debates: ['Does deregulation raise productivity or shift risk onto workers and taxpayers?', 'Can privatised natural monopolies be regulated effectively?'],
    critiques: ['Institutionalists: markets need regulation to function.', 'Minskyans: lighter prudential rules sow financial fragility.', 'Unions: deregulated labour markets lower wages and security.'],
    caveat: CAVEAT,
  },
  {
    id: 'public_ownership', title: 'Extensive public ownership', tradition: 'Public enterprise traditions',
    summary: 'State ownership of infrastructure, energy, banking and resource sectors, run for public rather than private returns.',
    policy: {
      publicOwnership: 1, competition: 0.2, deregulation: -0.3, resourceRent: 0.3, energyReform: 0.5,
      spend: { admin: x('admin', 1.4), infrastructure: x('infrastructure', 1.5), publicHousing: x('publicHousing', 4), transport: x('transport', 1.3) },
    },
    commitments: ['Public ownership of utilities, transport and resources', 'Strong administrative capacity', 'Public investment banks'],
    successCriteria: 'Secure employment, affordable essential services, sustainable public finances and rising living standards.',
    score: scorer([
      { label: 'Unemployment', weight: 2, value: (h) => stat(h, 'unemployment'), best: 3.5, worst: 8, unit: '%' },
      { label: 'Living standards', weight: 2, value: (h) => stat(h, 'livingStandards', 'last'), best: 125, worst: 95, unit: 'index' },
      { label: 'Homelessness', weight: 1, value: (h) => stat(h, 'homelessness', 'last'), best: 60, worst: 180, unit: 'thousand' },
      { label: 'Public debt', weight: 1, value: (h) => stat(h, 'debtGDP', 'last'), best: 30, worst: 110, unit: '% of GDP' },
    ]),
    debates: ['Do public enterprises under-invest or over-invest relative to private ones?', 'How should they be shielded from political interference?'],
    critiques: ['Public choice: soft budget constraints and political capture.', 'Classical liberals: lack of competition weakens efficiency.', 'Developmentalists: ownership is less important than capability and discipline.'],
    caveat: CAVEAT,
  },
];

export const PHILOSOPHY_BY_ID = Object.fromEntries(PHILOSOPHIES.map((p) => [p.id, p]));

/** Stage a philosophy's policy package on a simulation (applied next quarter). */
export function applyPhilosophy(sim, id) {
  const ph = PHILOSOPHY_BY_ID[id];
  if (!ph) throw new Error('Unknown philosophy: ' + id);
  sim.stage(structuredClone(ph.policy), `Policy package: ${ph.title}`);
  return ph;
}

export const PHILOSOPHY_NOTE = 'A policy package does not reproduce a whole school of thought. Each tradition is judged here by its own success criteria, and the outcomes depend on circumstances, shocks and implementation.';
