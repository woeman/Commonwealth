// Policy instrument definitions (data-driven).
//
// Spending is held as a share of potential GDP so that programmes grow with the
// economy over long simulations; the interface converts to $bn a year.
// Every category declares how it enters the national accounts:
//   kind 'purchase'  -> government final consumption (G)
//   kind 'invest'    -> public investment (G, and adds to the public capital stock)
//   kind 'transfer'  -> payments to households: NOT part of G, they raise disposable income

const Y_ANNUAL_2026 = 2700; // $bn, used only to convert the 2026 budget into shares

const bn = (x) => x / Y_ANNUAL_2026;

export const SPENDING = [
  { id: 'health', label: 'Healthcare', kind: 'purchase', base: bn(110), importShare: 0.12, lag: 0.6, effects: { participation: 0.002 }, note: 'Hospitals, Medicare and the PBS. Mostly delivered through the states.' },
  { id: 'schools', label: 'Primary & secondary schools', kind: 'purchase', base: bn(32), importShare: 0.05, lag: 0.6, effects: { humanCapital: 0.9, lagYears: 8 }, note: 'Raises human capital very slowly: today\'s students join the workforce years from now.' },
  { id: 'universities', label: 'Universities', kind: 'purchase', base: bn(13), importShare: 0.06, lag: 0.6, effects: { humanCapital: 1.2, lagYears: 4, rnd: 0.3 }, note: 'Raises skills with a 3–5 year lag and supports research.' },
  { id: 'vocational', label: 'Vocational education (TAFE)', kind: 'purchase', base: bn(8), importShare: 0.05, lag: 0.6, effects: { humanCapital: 1.0, lagYears: 2, structuralU: -0.6 }, note: 'Fastest-acting skills programme; can reduce structural unemployment.' },
  { id: 'infrastructure', label: 'Infrastructure', kind: 'invest', base: bn(22), importShare: 0.18, lag: 0.25, effects: { publicCapital: 1 }, note: 'Adds to the public capital stock. Slow to roll out; returns depend on project quality.' },
  { id: 'transport', label: 'Transport', kind: 'invest', base: bn(14), importShare: 0.2, lag: 0.3, effects: { publicCapital: 1 }, note: 'Roads, rail and ports.' },
  { id: 'defence', label: 'Defence', kind: 'purchase', base: bn(58), importShare: 0.45, lag: 0.5, effects: {}, note: 'High import content: much procurement is imported, so the domestic multiplier is small.' },
  { id: 'rnd', label: 'Research & development', kind: 'purchase', base: bn(12), importShare: 0.1, lag: 0.5, effects: { rnd: 1 }, note: 'Raises productivity growth with diminishing returns.' },
  { id: 'industry', label: 'Industry subsidies', kind: 'purchase', base: bn(10), importShare: 0.15, lag: 0.5, effects: { industry: 1 }, note: 'Effects depend on governance: risk of rent-seeking.' },
  { id: 'agriculture', label: 'Agricultural support', kind: 'purchase', base: bn(3), importShare: 0.1, lag: 0.6, effects: {}, note: '' },
  { id: 'environment', label: 'Environmental protection', kind: 'purchase', base: bn(6), importShare: 0.1, lag: 0.5, effects: { emissions: -1 }, note: '' },
  { id: 'aid', label: 'Foreign aid', kind: 'purchase', base: bn(5), importShare: 0.95, lag: 0.7, effects: {}, note: 'Spent overseas: almost no effect on Australian aggregate demand.' },
  { id: 'admin', label: 'Public administration', kind: 'purchase', base: bn(32), importShare: 0.05, lag: 0.7, effects: { adminCapacity: 1 }, note: 'Administrative capacity affects how well other programmes are delivered.' },
  { id: 'regional', label: 'Regional development', kind: 'invest', base: bn(5), importShare: 0.12, lag: 0.3, effects: { publicCapital: 0.6 }, note: '' },
  { id: 'publicHousing', label: 'Public & social housing', kind: 'invest', base: bn(5), importShare: 0.1, lag: 0.25, effects: { dwellings: 1 }, note: 'Adds dwellings after construction lags.' },
  { id: 'childcare', label: 'Childcare', kind: 'transfer', base: bn(14), mpc: 0.85, lag: 1, effects: { participation: 0.06 }, note: 'Raises labour force participation of parents.' },
  { id: 'pensions', label: 'Age pension', kind: 'transfer', base: bn(62), mpc: 0.85, lag: 1, effects: { ageing: 1 }, note: 'Grows automatically as the population ages.' },
  { id: 'disability', label: 'Disability support (incl. NDIS)', kind: 'transfer', base: bn(60), mpc: 0.85, lag: 1, effects: {}, note: '' },
  { id: 'family', label: 'Family payments & other transfers', kind: 'transfer', base: bn(77), mpc: 0.85, lag: 1, effects: {}, note: 'Family Tax Benefit, Rent Assistance, carer and parenting payments.' },
];

export const SPENDING_BY_ID = Object.fromEntries(SPENDING.map((s) => [s.id, s]));

// Australian 2026 resident personal income tax scale (incl. 2% Medicare levy separately)
export const DEFAULT_BRACKETS = [
  { from: 18200, rate: 0.16 },
  { from: 45000, rate: 0.30 },
  { from: 135000, rate: 0.37 },
  { from: 190000, rate: 0.45 },
];

export function defaultPolicy() {
  const spend = {};
  for (const s of SPENDING) spend[s.id] = s.base;
  return {
    // ---- Monetary ----
    cashRate: 3.60,
    rbaMode: 'player',              // 'player' | 'auto'
    regime: 'inflation_target',     // 'inflation_target' | 'ngdp_level' | 'money_growth' | 'fx_peg'
    qe: 0,                          // central bank bond holdings, % of annual GDP above baseline
    forwardGuidance: 0,             // -1 (signal higher) .. +1 (signal lower for longer)
    emergencyLiquidity: false,
    fxPeg: 0.66,
    // ---- Fiscal (Foundations aggregate levers) ----
    purchasesAdj: 0,                // extra government purchases, share of potential GDP
    transfersAdj: 0,                // extra transfer payments, share of potential GDP
    taxMode: 'average',             // 'average' (Foundations) | 'brackets'
    incomeTax: 0.235,               // average effective rate in 'average' mode
    // ---- Fiscal (detailed) ----
    spend,
    statePurchases: 0.146,          // state & local government purchases (autonomous), share of potential GDP
    brackets: structuredClone(DEFAULT_BRACKETS),
    taxFreeThreshold: 18200,
    medicareLevy: 0.02,
    indexBrackets: true,            // if false, bracket creep raises average tax rates over time
    companyTax: 0.30,
    gst: 0.10,
    cgtDiscount: 0.5,
    resourceRent: 0.0,              // extra tax on resource windfall profits
    carbonPrice: 0,                 // $/tonne CO2-e
    landTax: 0,                     // broad-based land value tax, % of land value p.a.
    stampDutySwitch: 0,             // 0..1 share of stamp duty replaced by land tax
    wealthTax: 0,                   // % of net wealth above $5m
    inheritanceTax: 0,              // rate on estates
    excise: 1,                      // excise & fuel tax multiplier
    tariff: 0,                      // average tariff on imports (%)
    ubRate: 1,                      // unemployment benefit generosity multiplier
    jobGuarantee: false,
    ubi: 0,                         // universal basic income, $ per adult per year
    // ---- Housing & APRA ----
    fhbGrant: 0,                    // first home buyer grant, $k
    negativeGearing: true,
    foreignBuyerBan: false,
    planningReform: 0,              // 0..1 (requires state cooperation)
    rentCap: false,
    serviceabilityBuffer: 3.0,      // APRA: pp buffer over mortgage rate
    dtiLimit: false,                // APRA: debt-to-income cap on new loans
    capitalRequirement: 0,          // APRA: extra capital requirement (pp)
    // ---- Migration ----
    nom: 260,                       // net overseas migration target, thousand per year
    migrationMix: { skilled: 0.38, student: 0.30, family: 0.17, humanitarian: 0.07, temporary: 0.08 },
    studentCap: false,
    // ---- Structural & supply-side ----
    competition: 0,                 // -1 (permissive) .. +1 (strong antitrust)
    deregulation: 0,                // -1 (heavy regulation) .. +1 (radical deregulation)
    publicOwnership: 0,             // -1 (mass privatisation) .. +1 (extensive public ownership)
    labourReform: 0,                // -1 (centralised bargaining) .. +1 (decentralised)
    minimumWage: 0,                 // FWC minimum wage relative to baseline (% change)
    energyReform: 0,                // 0..1 renewable / energy market reform
    automationIncentive: 0,         // 0..1
    pensionAge: 67,
    // ---- Foundations-only hypothetical lab conditions (NOT government instruments) ----
    lab: { confC: 0, confB: 0, exports: 0, importPrice: 0, costs: 0, productivity: 0, labour: 0 },
    // ---- Foundations supply-side programmes ($bn / yr as share of potential) ----
    programmes: { infrastructure: 0, training: 0, research: 0 },
  };
}

/** Total government purchases (G) as share of potential GDP. */
export function purchasesShare(pol) {
  let s = pol.statePurchases + pol.purchasesAdj;
  for (const c of SPENDING) if (c.kind !== 'transfer') s += pol.spend[c.id];
  s += pol.programmes.infrastructure + pol.programmes.training + pol.programmes.research;
  return s;
}
export function publicInvestShare(pol) {
  let s = 0.0263; // state & local public investment inside statePurchases
  for (const c of SPENDING) if (c.kind === 'invest') s += pol.spend[c.id];
  s += pol.programmes.infrastructure;
  return s;
}
export function transfersShare(pol) {
  let s = pol.transfersAdj;
  for (const c of SPENDING) if (c.kind === 'transfer') s += pol.spend[c.id];
  return s;
}
/** Import content of government purchases (weighted). */
export function govImportShare(pol) {
  let tot = pol.statePurchases + Math.max(0, pol.purchasesAdj), imp = pol.statePurchases * 0.08 + Math.max(0, pol.purchasesAdj) * 0.1;
  for (const c of SPENDING) if (c.kind !== 'transfer') { tot += pol.spend[c.id]; imp += pol.spend[c.id] * c.importShare; }
  return tot > 0 ? imp / tot : 0.1;
}

/** Lecturer-facing instrument catalogue for Foundations (used to enable/disable controls). */
export const FOUNDATIONS_INSTRUMENTS = [
  { id: 'spending', label: 'Government spending (purchases)', inst: 'fiscal' },
  { id: 'tax', label: 'Income taxation', inst: 'fiscal' },
  { id: 'transfers', label: 'Transfer payments', inst: 'fiscal' },
  { id: 'cash', label: 'Cash rate target', inst: 'rba' },
  { id: 'supply', label: 'Supply-side programmes', inst: 'fiscal' },
  { id: 'apra', label: 'Lending standards (APRA)', inst: 'apra' },
];
