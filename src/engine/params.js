// Model parameters and complexity profiles.
//
// Every coefficient carries a `basis` tag in PARAM_META:
//   'empirical'   – broadly consistent with published Australian estimates (order of magnitude)
//   'calibrated'  – chosen so the synthetic baseline reproduces stylised Australian ratios
//   'gameplay'    – an illustrative assumption chosen for clarity or playability
// The encyclopaedia renders this table so players can see which is which.

export const PARAMS = {
  // ---- Scale & national accounts (real 2026 dollars, $bn per quarter) ----
  Ystar0: 675,              // potential real GDP per quarter (~$2.7tn a year)
  shares: { C: 0.51, I: 0.19, Gc: 0.22, Gi: 0.05, X: 0.25, M: 0.22 },
  dwellShareOfI: 0.27,      // dwelling investment as share of private investment (~5% of GDP)

  // ---- Production ----
  alpha: 0.35,              // capital share in Cobb-Douglas
  alphaG: 0.05,             // output elasticity of public capital
  delta: 0.01,              // private capital depreciation per quarter
  deltaG: 0.0115,           // public capital depreciation per quarter
  KY: 12,                   // private capital / quarterly potential output
  KgY: 3.1,                 // public capital / quarterly potential output
  gA: 0.0015,               // trend TFP growth per quarter
  popGrowthQ: 0.00375,      // baseline population growth per quarter (1.5%/yr)

  // ---- Labour market ----
  uStar0: 4.5,              // natural rate of unemployment (%)
  frictional: 1.5,          // frictional component of the natural rate (%)
  okun: 0.6,                // pp unemployment per 1% output gap
  uAdjust: 0.6,             // speed unemployment converges to its Okun target

  // ---- Households ----
  mpc: 0.72,                // marginal propensity to consume out of disposable income
  omega: 0.75,              // weight of current-quarter income in the consumption base
  thetaC: 0.8,              // % fall in consumption per 1pp real lending rate above neutral
  epsW: 1.0,                // price-level (real wealth / competitiveness) elasticity of consumption
  houseWealthEl: 0.10,      // elasticity of consumption to real dwelling prices

  // ---- Income distribution & tax ----
  sL: 0.53,                 // labour share of GDP
  payout: 0.40,             // share of after-tax profits reaching households
  tInc: 0.235,              // average effective personal income tax rate
  tCo: 0.30,                // statutory company tax rate
  tCoEffFactor: 0.35,       // effective/statutory ratio after deductions
  gst: 0.10,                // GST rate
  gstCoverage: 0.62,        // share of consumption in the GST base
  otherTax: 0.033,          // excises & other federal taxes, share of GDI
  transfers0: 0.079,        // discretionary transfer payments, share of potential GDP
  ubShare0: 0.009,          // unemployment benefits at the natural rate, share of potential GDP

  // ---- Business investment ----
  thetaI: 3.0,              // % fall in investment per 1pp real borrowing rate above neutral
  accel: 1.5,               // % investment response per 1% lagged output gap
  lambdaI: 0.5,             // partial adjustment speed of investment

  // ---- Trade ----
  etaX: 0.5,                // export elasticity to real exchange rate
  etaM: 0.6,                // import elasticity to real exchange rate
  importShares: { C: 0.20, I: 0.35, G: 0.10, X: 0.20 },
  wcExports: 0.6,           // resources share of exports
  energyImportShare: 0.12,  // fuel share of imports

  // ---- Prices ----
  phNeg: 0.25,              // Phillips slope when output gap < 0 (pp inflation per 1% gap)
  phPos: 0.5,               // Phillips slope when output gap > 0
  phConv: 0.12,             // convexity above capacity
  expAdapt: 0.30,           // adaptive weight on last quarter's inflation surprise
  expAnchor: 0.12,          // pull of expectations towards the inflation target
  piTarget: 2.5,            // midpoint of the RBA's 2–3% target
  passThrough: 0.2,         // import price pass-through into domestic prices
  energyCost: 0.03,         // energy cost share in production

  // ---- Money & finance ----
  rNeutralCash: 1.0,        // real neutral cash rate (%)
  spreadMortgage: 2.6,      // mortgage rate minus cash rate (pp)
  spreadBusiness: 2.8,      // business lending rate minus cash rate (pp)
  spreadDeposit: -0.6,      // deposit rate minus cash rate (pp)
  rateLag: 0.45,            // speed effective borrowing rates follow lending rates
  taylorRho: 0.75, taylorPi: 1.5, taylorY: 0.5, elb: 0.10,
  termPremium: 0.8,

  // ---- Exchange rate ----
  e0: 0.66,                 // USD per AUD
  psiI: 3.0,                // % appreciation per 1pp interest differential
  psiT: 0.6,                // elasticity of AUD to terms of trade
  fxAdj: 0.5,

  // ---- Housing ----
  hAnchor: 0.05,            // pull of dwelling prices towards fundamentals per quarter
  hMomentum: 0.5,          // extrapolative momentum in dwelling prices
  rentVacEl: 0.35,          // % rent growth per quarter per 1pp vacancy shortfall
  dwellLag: 6,              // quarters from start to completion
  hhSize: 2.55,

  // ---- Finance ----
  minCapital: 10.5,         // APRA minimum capital ratio incl. buffers (%)

  // ---- Public finance ----
  debt0: 0.35,              // gross federal debt / annual GDP at start
  niip0: -0.36,             // net international investment position / annual GDP
  hysteresis: 0.0,          // pass-through of long cyclical unemployment into the natural rate
};

export const PARAM_META = {
  mpc: { label: 'Marginal propensity to consume', basis: 'empirical', lab: [0.4, 0.95], note: 'Australian estimates of the aggregate MPC out of transitory income range widely (0.3–0.8).' },
  thetaC: { label: 'Interest sensitivity of consumption', basis: 'gameplay', lab: [0, 3] },
  thetaI: { label: 'Interest sensitivity of investment', basis: 'gameplay', lab: [0, 8] },
  accel: { label: 'Investment accelerator', basis: 'gameplay', lab: [0, 4] },
  epsW: { label: 'Price-level effect on demand (AD slope)', basis: 'gameplay', lab: [0.2, 3], note: 'Bundles real-wealth and competitiveness effects. Sets how steep the AD curve is.' },
  phNeg: { label: 'Phillips slope below capacity (wage/price rigidity)', basis: 'empirical', lab: [0.05, 1.5] },
  phPos: { label: 'Phillips slope above capacity', basis: 'gameplay', lab: [0.1, 2] },
  phConv: { label: 'Capacity convexity', basis: 'gameplay', lab: [0, 0.5] },
  expAdapt: { label: 'Adaptive expectations weight', basis: 'gameplay', lab: [0, 0.9] },
  expAnchor: { label: 'Anchoring to inflation target', basis: 'gameplay', lab: [0, 0.5] },
  okun: { label: "Okun's law coefficient", basis: 'empirical', lab: [0.2, 1] },
  omega: { label: 'Weight of current income in consumption', basis: 'gameplay', lab: [0.2, 1] },
  lambdaI: { label: 'Investment adjustment speed', basis: 'gameplay', lab: [0.1, 1] },
  rateLag: { label: 'Monetary transmission speed', basis: 'gameplay', lab: [0.05, 1] },
  importShares: { label: 'Import leakages', basis: 'calibrated' },
  psiI: { label: 'Capital mobility (AUD response to rate differential)', basis: 'gameplay', lab: [0, 8] },
  hMomentum: { label: 'Speculative momentum in housing', basis: 'gameplay', lab: [0, 0.85] },
  hysteresis: { label: 'Labour-market hysteresis', basis: 'gameplay', lab: [0, 0.08] },
  alpha: { label: 'Capital share', basis: 'empirical' },
  sL: { label: 'Labour share', basis: 'calibrated', note: 'ABS compensation of employees is roughly half of total factor income.' },
  tInc: { label: 'Average personal income tax rate', basis: 'calibrated' },
  passThrough: { label: 'Import price pass-through', basis: 'empirical', lab: [0, 0.5] },
  energyCost: { label: 'Energy cost share', basis: 'calibrated', lab: [0, 0.2] },
};

// Lag presets used by complexity profiles and lecturer settings.
export const LAG_PRESETS = {
  none: { omega: 1.0, lambdaI: 1.0, rateLag: 1.0, uAdjust: 1.0, gLag: 1.0, label: 'Controlled experiment: full effect in the first quarter' },
  simple: { omega: 0.85, lambdaI: 0.7, rateLag: 0.7, uAdjust: 0.7, gLag: 1.0, label: 'Simple lags: most of the effect within a year' },
  realistic: { omega: 0.6, lambdaI: 0.4, rateLag: 0.3, uAdjust: 0.5, gLag: 0.5, label: 'Realistic lags: monetary policy takes 1–2 years' },
};

/**
 * Complexity profiles. Each flag switches an entire subsystem on or off; a
 * disabled subsystem is not merely hidden, its variables are held at baseline
 * so it cannot interfere with a lesson.
 */
export const PROFILES = {
  foundations: {
    id: 'foundations', label: 'Foundations',
    lags: 'simple',
    autonomousRBA: false,          // the RBA never moves unless the student moves it
    autonomousFiscal: false,
    fxFloat: false,                // exchange rate fixed unless the open-economy module enables it
    housing: false,
    finance: false,
    heterogeneity: false,
    demographics: false,
    regions: false,
    politics: false,
    hysteresis: false,
    supplyShocksHitLRAS: false,
    noise: 0,                      // no random demand noise
    randomEvents: false,           // only scripted, announced shocks
    automaticStabilisers: true,
  },
  policymaker: {
    id: 'policymaker', label: 'Policymaker',
    lags: 'realistic',
    autonomousRBA: true, autonomousFiscal: false,
    fxFloat: true, housing: true, finance: 'simple', heterogeneity: false,
    demographics: true, regions: false, politics: 'optional', hysteresis: false,
    supplyShocksHitLRAS: true, noise: 0.6, randomEvents: true, automaticStabilisers: true,
  },
  commonwealth: {
    id: 'commonwealth', label: 'Commonwealth',
    lags: 'realistic',
    autonomousRBA: true, autonomousFiscal: false,
    fxFloat: true, housing: true, finance: 'full', heterogeneity: true,
    demographics: true, regions: true, politics: true, hysteresis: true,
    supplyShocksHitLRAS: true, noise: 1.0, randomEvents: true, automaticStabilisers: true,
  },
};

export const PROFILE_FLAG_INFO = {
  lags: 'How quickly policy changes reach spending and jobs.',
  autonomousRBA: 'Whether the Reserve Bank sets the cash rate itself using a forecast-based rule.',
  autonomousFiscal: 'Whether an autonomous government sets the budget (Reserve Bank Governor mode).',
  fxFloat: 'Whether the Australian dollar floats in response to interest rates and commodity prices.',
  housing: 'Dwelling prices, rents, construction, household debt and housing wealth effects.',
  finance: 'Bank capital, arrears, credit conditions and endogenous financial stress.',
  heterogeneity: 'Distinct household groups with different spending propensities and debts.',
  demographics: 'Age cohorts, births, deaths and migration categories.',
  regions: 'Eight states and territories and 19 industries, reconciled to national totals.',
  politics: 'Public approval, interest groups, elections and the Senate.',
  hysteresis: 'Long recessions permanently raise structural unemployment.',
  supplyShocksHitLRAS: 'Energy and supply shocks also reduce long-run productive capacity.',
  noise: 'Size of random quarter-to-quarter demand and supply noise.',
  randomEvents: 'Whether unscripted economic events can occur.',
  automaticStabilisers: 'Tax revenue and unemployment benefits respond to the cycle automatically.',
};

export function resolveParams(profile, overrides = {}) {
  const lag = LAG_PRESETS[overrides.lags || profile.lags] || LAG_PRESETS.simple;
  const p = structuredClone(PARAMS);
  p.omega = lag.omega; p.lambdaI = lag.lambdaI; p.rateLag = lag.rateLag; p.uAdjust = lag.uAdjust; p.gLag = lag.gLag;
  if (profile.hysteresis) p.hysteresis = 0.03;
  for (const [k, v] of Object.entries(overrides.params || {})) {
    if (k in p && typeof v === typeof p[k]) p[k] = v;
  }
  return p;
}
