// Indicator registry. Every indicator is derived from the simulated state;
// none is assigned independently. `level` gives the minimum complexity profile
// at which the indicator is shown (all are computed in every profile).

const yoy = (now, hist, key, lag = 4) => {
  const h = hist[hist.length - lag];
  return h && h[key] ? (now / h[key] - 1) * 100 : null;
};
const sum4 = (now, hist, key) => {
  let s = now;
  for (let k = 1; k <= 3; k++) s += hist[hist.length - k]?.[key] ?? now;
  return s;
};

export function computeIndicators(s, hist, sim, c) {
  const p = sim.p, cal = sim.cal;
  const d = s.d || {};
  const Pd = s.P / 100;
  const ind = {};
  ind.t = s.t;
  ind.P = s.P;
  ind.Yreal = s.Y;
  ind.Ystar = s.Ystar;
  ind.nomGDP = s.nomGDP;
  // ---- national accounts (annualised $bn) ----
  ind.realGDP = s.Y * 4;
  ind.potentialGDP = s.Ystar * 4;
  ind.nominalGDP = sum4(s.nomGDP, hist, 'nomGDP');
  ind.gdpGrowth = yoy(s.Y, hist, 'Yreal') ?? 0;
  const prevY = hist[hist.length - 1]?.Yreal ?? s.Y;
  ind.gdpQ = (s.Y / prevY - 1) * 100;
  ind.gdpQAnn = (Math.pow(s.Y / prevY, 4) - 1) * 100;
  ind.potentialGrowth = yoy(s.Ystar, hist, 'Ystar') ?? (Math.pow(1 + cal.gTrend, 4) - 1) * 100;
  ind.outputGap = s.gap;
  ind.consumption = s.C * 4; ind.investment = s.I * 4; ind.businessInvestment = s.Ibus * 4; ind.dwellingInvestment = s.Idw * 4;
  ind.government = s.G * 4; ind.publicInvestment = s.Gi * 4; ind.governmentConsumption = (s.G - s.Gi) * 4;
  ind.exports = s.X * 4; ind.imports = s.M * 4; ind.netExports = (s.X - s.M) * 4;
  ind.inventories = 0;
  ind.cShare = s.C / s.Y * 100; ind.iShare = s.I / s.Y * 100; ind.gShare = s.G / s.Y * 100; ind.xShare = s.X / s.Y * 100; ind.mShare = s.M / s.Y * 100;
  ind.accountingResidual = s.Y - (s.C + s.I + s.G + s.X - s.M);
  ind.pop = s.pop;
  ind.gdpPerCapita = ind.nominalGDP * 1e9 / (s.pop * 1e6);
  ind.realGdpPerCapita = ind.realGDP * 1e9 / (s.pop * 1e6);
  ind.gni = s.gni * 4; ind.gdi = (s.Y + s.TT) * 4;
  ind.tradingGain = s.TT * 4;
  ind.nationalSaving = (s.nomGDP + s.netPrimaryIncome - Pd * s.C - Pd * (s.G - s.Gi)) / s.nomGDP * 100;
  // ---- prices ----
  ind.priceLevel = s.P;
  ind.cpi = yoy(s.P, hist, 'P') ?? s.piQ;
  ind.cpiQAnn = s.piQ;
  const prevPm = hist[hist.length - 4]?.Pm;
  ind.Pm = s.Pm;
  ind.importPrices = prevPm ? (s.Pm / prevPm - 1) * 100 : 0;
  ind.underlying = 0.7 * ind.cpi + 0.3 * s.piE;
  ind.inflationExpectations = s.piE;
  ind.energyPrice = s.energy * 100;
  ind.energyInflation = hist[hist.length - 4]?.energyPrice ? (ind.energyPrice / hist[hist.length - 4].energyPrice - 1) * 100 + ind.cpi : ind.cpi;
  ind.deflator = s.nomGDP / s.Y * 100;
  ind.termsOfTrade = s.tot * 100;
  ind.costPush = s.ctxCost ?? 0;
  // ---- labour ----
  ind.unemployment = s.u;
  ind.naturalRate = s.uStar;
  ind.frictional = Math.min(p.frictional, s.uStar);
  ind.structural = Math.max(0, s.uStar - p.frictional);
  ind.cyclical = s.u - s.uStar;
  ind.labourForce = s.LF;
  ind.employment = s.emp;
  ind.participation = s.LF / (s.pop * (1 - (s.cohorts?.[0] ?? 0.18 * s.pop) / s.pop)) * 100;
  ind.empPop = s.emp / (s.pop - (s.cohorts?.[0] ?? 0.18 * s.pop)) * 100;
  ind.underemployment = 6.2 + 0.7 * (s.u - s.uStar);
  ind.youthUnemployment = 2.1 * s.u + 0.3;
  ind.longTermUnemployment = Math.max(0.3, 0.15 * s.u + 0.5 * Math.max(0, s.u - s.uStar));
  ind.vacancies = Math.max(0.5, 2.4 * Math.exp(-(s.u - s.uStar) * 0.35));
  ind.skillShortage = Math.max(0, 50 + 12 * (s.uStar - s.u));
  ind.wageIndex = s.wageIndex * 100;
  ind.wageGrowth = yoy(s.wageIndex, hist, 'wageIdx') ?? (ind.cpi + 1);
  ind.wageIdx = s.wageIndex;
  ind.realWageGrowth = ind.wageGrowth - ind.cpi;
  ind.productivity = s.Y / s.emp;
  ind.productivityGrowth = yoy(s.Y / s.emp, hist, 'productivity') ?? 1;
  ind.unitLabourCost = ind.wageGrowth - ind.productivityGrowth;
  ind.humanCapital = s.HC * 100;
  // ---- government ----
  ind.revenue = sum4(s.revenue, hist, 'revQ'); ind.revQ = s.revenue;
  ind.fedSpending = sum4(s.fedSpending, hist, 'spQ'); ind.spQ = s.fedSpending;
  ind.budgetBalance = sum4(s.balance, hist, 'balQ'); ind.balQ = s.balance;
  ind.budgetGDP = ind.budgetBalance / ind.nominalGDP * 100;
  ind.primaryBalanceGDP = sum4(s.primaryBalance, hist, 'pbQ') / ind.nominalGDP * 100; ind.pbQ = s.primaryBalance;
  ind.debt = s.debt;
  ind.debtGDP = s.debt / ind.nominalGDP * 100;
  ind.netDebtGDP = ind.debtGDP * 0.62;
  ind.interestCost = s.interest * 4;
  ind.interestRevenue = s.interest / Math.max(1, s.revenue) * 100;
  ind.bondYield = s.bond10;
  const gNom = (yoy(s.nomGDP, hist, 'nomGDP') ?? 5) / 100;
  ind.debtStabilisingPB = ind.debtGDP * (s.avgDebtRate / 100 - gNom) / (1 + gNom);
  ind.fiscalGap = ind.debtStabilisingPB - ind.primaryBalanceGDP;
  ind.revenueGDP = ind.revenue / ind.nominalGDP * 100;
  ind.spendingGDP = ind.fedSpending / ind.nominalGDP * 100;
  ind.stateBalanceGDP = s.stateBalance * 4 / ind.nominalGDP * 100;
  ind.taxIncome = s.taxBreakdown.income * 4; ind.taxCompany = s.taxBreakdown.company * 4; ind.taxOther = s.taxBreakdown.other * 4; ind.taxGST = s.taxBreakdown.gst * 4;
  ind.taxCarbon = s.taxBreakdown.carbon * 4; ind.taxTariff = s.taxBreakdown.tariffs * 4; ind.taxWealthLand = s.taxBreakdown.wealthLand * 4;
  ind.transfers = (d.TR ?? 0) * Pd * 4; ind.unemploymentBenefits = (d.ub ?? 0) * Pd * 4;
  // ---- money ----
  ind.cash = s.cash;
  ind.mortgageRate = s.mortgage;
  ind.businessRate = s.businessRate;
  ind.depositRate = s.depositRate;
  ind.realCash = s.cash - s.piE;
  ind.realMortgage = s.mortgage - s.piE;
  ind.effectiveRealRate = s.rEffC;
  ind.yieldCurve = s.bond10 - s.cash;
  const fin = s.finance || {};
  ind.loans = fin.loans ?? 0;
  ind.creditGrowth = fin.creditGrowth ?? 6;
  ind.money = fin.deposits ?? 0;
  ind.moneyGrowth = yoy(fin.deposits ?? 1, hist, 'money') ?? 6;
  ind.capitalRatio = fin.capRatio ?? 12.5;
  ind.arrears = fin.arrears ?? 0.9;
  ind.fsi = sim.profile.finance ? (fin.fsi ?? 0) : 0;
  ind.riskAppetite = (fin.risk ?? 0.5) * 100;
  ind.insolvencies = fin.insolvency ?? 100;
  ind.businessDebt = fin.Db ?? 0;
  ind.creditConditions = (c?.creditFactor ?? 1) * 100;
  // ---- international ----
  ind.aud = s.e;
  ind.twi = 60 * s.e / p.e0;
  ind.realExchangeRate = (s.e / p.e0) * (s.P / 100) / (s.Pw / 100) * 100;
  ind.tradeBalance = s.tradeBalance * 4; ind.tradeBalanceGDP = ind.tradeBalance / ind.nominalGDP * 100;
  ind.currentAccount = sum4(s.currentAccount, hist, 'caQ'); ind.caQ = s.currentAccount;
  ind.currentAccountGDP = ind.currentAccount / ind.nominalGDP * 100;
  ind.niipGDP = s.niip / ind.nominalGDP * 100;
  ind.commodityPrices = (c?.env?.commodityPrice ?? 1) * 100;
  ind.worldGrowth = 3.1 + ((c?.env?.worldDemand ?? 1) - 1) * 100 * 0.8;
  ind.worldRate = c?.env?.worldRate ?? 3.25;
  ind.fdi = 3 + 4 * ((c?.env?.confB ?? 1) - 1) * 10 + 0.3 * (ind.termsOfTrade - 100) / 10;
  // ---- housing ----
  const h = s.housing;
  if (sim.profile.housing && h) {
    ind.dwellingPrices = h.H;
    ind.dwellingPriceYoY = h.H4 ? (h.H / h.H4[0] - 1) * 100 : 0;
    ind.rents = h.R;
    ind.rentInflation = yoy(h.R, hist, 'rents') ?? ind.cpi;
    ind.vacancyRate = h.vacancy;
    ind.dwellingStock = h.S;
    ind.completions = (h.completions ?? 0.045) * 4 * 1000;
    ind.approvals = (h.approvals ?? 0.045) * 4 * 1000;
    ind.priceToIncome = h.priceToIncome ?? 7.8;
    ind.rentToIncome = h.rentToIncome ?? 28;
    ind.householdDebtIncome = h.dti ?? 185;
    ind.debtServiceRatio = h.dsr ?? 11.5;
    ind.mortgageStress = h.mortgageStress ?? 15;
    ind.housingWealth = h.housingWealth ?? 11000;
    ind.dwellingOvervaluation = (h.H / h.hFund - 1) * 100;
    ind.popPerDwelling = s.pop / h.S;
    ind.homeOwnership = Math.max(50, Math.min(75, 66 - 0.8 * ((h.priceToIncome ?? 7.8) - 7.8)));
    ind.constructionCosts = h.Cc;
    ind.homelessness = Math.max(20, 122 * Math.pow(Math.max(0.3, 3 / Math.max(0.3, h.vacancy)), 0.35) * (1 + 0.02 * (ind.rentToIncome - 28)));
  }
  // ---- population & welfare ----
  if (s.cohorts) {
    const cs = s.cohorts;
    ind.pop0_14 = cs[0]; ind.pop15_24 = cs[1]; ind.pop25_54 = cs[2]; ind.pop55_64 = cs[3]; ind.pop65 = cs[4];
    ind.dependency = (cs[0] + cs[4]) / (cs[1] + cs[2] + cs[3]) * 100;
    ind.ageingShare = cs[4] / s.pop * 100;
  }
  ind.popGrowth = yoy(s.pop, hist, 'pop') ?? 1.5;
  ind.nom = (c?.nomQ ?? sim.p.popGrowthQ * s.pop * 0.5) * 4 * 1000;
  ind.realDisposableIncome = s.Yd * 4;
  ind.realYdGrowthQ = hist.length ? (s.Yd / (hist[hist.length - 1].ydQ ?? s.Yd) - 1) : cal.gTrend;
  ind.ydQ = s.Yd;
  ind.ydPerCapita = s.Yd * 4 * 1e9 / (s.pop * 1e6);
  ind.livingStandards = ind.realGdpPerCapita / 99000 * 100;
  ind.emissions = s.emissions ?? 430;
  // ---- capital stocks (v0.3, reporting only: read from the state, never fed back) ----
  // Used by the living world's development system so that persistent buildings follow modelled stocks.
  ind.privateCapital = Number.isFinite(s.K) && cal.K0 ? s.K / cal.K0 * 100 : 100;
  ind.publicCapital = Number.isFinite(s.Kg) && cal.Kg0 ? s.Kg / cal.Kg0 * 100 : 100;
  ind.emissionsIntensity = (s.intensity ?? 1) * 100;
  // ---- misery & classification ----
  ind.misery = s.u + Math.max(0, ind.cpi);
  ind.condition = classify(ind);
  return ind;
}

export function classify(ind) {
  const g = ind.gdpGrowth, pi = ind.cpi, gap = ind.outputGap;
  if (pi > 4 && (g < 1 || gap < -0.8)) return 'STAGFLATION';
  if (g < 0 || (ind.gdpQ < 0 && gap < -2)) return 'RECESSION';
  if (gap > 1.2 && pi > 3.2) return 'OVERHEATING';
  if (gap < -1.5 || g < 1.3) return 'SLOWDOWN';
  if (pi < 1) return 'LOW INFLATION';
  if (gap > 0.8) return 'BOOM';
  return 'STEADY GROWTH';
}

/** Metadata: label, unit, category, minimum profile, description, polarity (how to read changes). */
export const INDICATORS = [
  ['gdpGrowth', 'Real GDP growth', '%', 'National accounts', 'foundations', 'Change in real GDP over the past year.', 'context'],
  ['cpi', 'Inflation (CPI)', '%', 'Prices', 'foundations', 'Change in the consumer price level over the past year.', 'target'],
  ['unemployment', 'Unemployment rate', '%', 'Labour market', 'foundations', 'Share of the labour force without a job and looking for work.', 'lower'],
  ['cash', 'Cash rate target', '%', 'Money & finance', 'foundations', 'The interest rate set by the RBA on overnight loans between banks.', 'context'],
  ['realGDP', 'Real GDP', '$bn/yr', 'National accounts', 'foundations', 'Output measured in constant 2026 prices.', 'higher'],
  ['potentialGDP', 'Potential GDP (LRAS)', '$bn/yr', 'National accounts', 'foundations', 'Output the economy can sustain without rising inflation.', 'higher'],
  ['outputGap', 'Output gap', '%', 'National accounts', 'foundations', 'How far real GDP is above (+) or below (−) potential.', 'zero'],
  ['priceLevel', 'Price level (index)', 'index', 'Prices', 'foundations', 'The general level of prices: 100 at the start of the scenario.', 'context'],
  ['consumption', 'Household consumption (C)', '$bn/yr', 'National accounts', 'foundations', '', 'context'],
  ['investment', 'Private investment (I)', '$bn/yr', 'National accounts', 'foundations', '', 'context'],
  ['government', 'Government purchases (G)', '$bn/yr', 'National accounts', 'foundations', 'Includes all levels of government. Excludes transfer payments.', 'context'],
  ['exports', 'Exports (X)', '$bn/yr', 'International', 'foundations', '', 'context'],
  ['imports', 'Imports (M)', '$bn/yr', 'International', 'foundations', '', 'context'],
  ['netExports', 'Net exports (X − M)', '$bn/yr', 'International', 'foundations', '', 'context'],
  ['mortgageRate', 'Variable mortgage rate', '%', 'Money & finance', 'foundations', 'Set by commercial banks; follows the cash rate plus a margin.', 'context'],
  ['budgetGDP', 'Federal budget balance', '% GDP', 'Government', 'foundations', 'Surplus (+) or deficit (−) over the past year.', 'context'],
  ['debtGDP', 'Gross federal debt', '% GDP', 'Government', 'foundations', '', 'lower'],
  ['cyclical', 'Cyclical unemployment', 'pp', 'Labour market', 'foundations', 'Unemployment caused by weak aggregate demand.', 'lower'],
  ['naturalRate', 'Natural rate of unemployment', '%', 'Labour market', 'foundations', 'Frictional plus structural unemployment.', 'lower'],
  ['inflationExpectations', 'Inflation expectations', '%', 'Prices', 'foundations', '', 'target'],
  ['aud', 'Australian dollar', 'US$', 'International', 'foundations', '', 'context'],
  ['realDisposableIncome', 'Real household disposable income', '$bn/yr', 'Households', 'foundations', '', 'higher'],
  ['dwellingPrices', 'Dwelling price index', 'index', 'Housing', 'policymaker', '', 'context'],
  ['dwellingPriceYoY', 'Dwelling price growth', '%', 'Housing', 'policymaker', '', 'context'],
  ['householdDebtIncome', 'Household debt to income', '%', 'Housing', 'policymaker', '', 'lower'],
  ['gdpQ', 'Real GDP growth (quarter)', '%', 'National accounts', 'policymaker', '', 'context'],
  ['gdpQAnn', 'Real GDP growth (quarter, annualised)', '%', 'National accounts', 'policymaker', '', 'context'],
  ['cpiQAnn', 'Inflation (quarter, annualised)', '%', 'Prices', 'policymaker', '', 'target'],
  ['underlying', 'Underlying (trimmed mean) inflation', '%', 'Prices', 'policymaker', '', 'target'],
  ['wageGrowth', 'Wage growth', '%', 'Labour market', 'policymaker', '', 'context'],
  ['realWageGrowth', 'Real wage growth', '%', 'Labour market', 'policymaker', '', 'higher'],
  ['productivityGrowth', 'Labour productivity growth', '%', 'Labour market', 'policymaker', '', 'higher'],
  ['participation', 'Participation rate', '%', 'Labour market', 'policymaker', '', 'higher'],
  ['underemployment', 'Underemployment rate', '%', 'Labour market', 'policymaker', '', 'lower'],
  ['youthUnemployment', 'Youth unemployment', '%', 'Labour market', 'policymaker', '', 'lower'],
  ['revenueGDP', 'Federal revenue', '% GDP', 'Government', 'policymaker', '', 'context'],
  ['spendingGDP', 'Federal spending', '% GDP', 'Government', 'policymaker', '', 'context'],
  ['bondYield', '10-year government bond yield', '%', 'Money & finance', 'policymaker', '', 'context'],
  ['interestCost', 'Debt interest payments', '$bn/yr', 'Government', 'policymaker', '', 'lower'],
  ['debtStabilisingPB', 'Debt-stabilising primary balance', '% GDP', 'Government', 'policymaker', '', 'context'],
  ['termsOfTrade', 'Terms of trade', 'index', 'International', 'policymaker', '', 'context'],
  ['twi', 'Trade-weighted index', 'index', 'International', 'policymaker', '', 'context'],
  ['currentAccountGDP', 'Current account balance', '% GDP', 'International', 'policymaker', '', 'context'],
  ['commodityPrices', 'Commodity prices (index)', 'index', 'International', 'policymaker', '', 'context'],
  ['rents', 'Rent index', 'index', 'Housing', 'policymaker', '', 'context'],
  ['rentInflation', 'Rent inflation', '%', 'Housing', 'policymaker', '', 'lower'],
  ['vacancyRate', 'Rental vacancy rate', '%', 'Housing', 'policymaker', '', 'context'],
  ['priceToIncome', 'Dwelling price-to-income ratio', 'x', 'Housing', 'policymaker', '', 'lower'],
  ['mortgageStress', 'Households in mortgage stress', '%', 'Housing', 'policymaker', '', 'lower'],
  ['completions', 'Dwelling completions', 'k/yr', 'Housing', 'policymaker', '', 'context'],
  ['creditGrowth', 'Credit growth', '%', 'Money & finance', 'policymaker', '', 'context'],
  ['fsi', 'Financial stress index', '0–100', 'Money & finance', 'policymaker', '', 'lower'],
  ['popGrowth', 'Population growth', '%', 'Population', 'policymaker', '', 'context'],
  ['nom', 'Net overseas migration', 'k/yr', 'Population', 'policymaker', '', 'context'],
  ['realGdpPerCapita', 'Real GDP per capita', '$', 'National accounts', 'policymaker', '', 'higher'],
  ['gdpPerCapita', 'Nominal GDP per capita', '$', 'National accounts', 'policymaker', '', 'higher'],
  ['dependency', 'Dependency ratio', '%', 'Population', 'policymaker', '', 'context'],
  ['nationalSaving', 'National saving', '% GDP', 'National accounts', 'commonwealth', '', 'context'],
  ['gni', 'Gross national income', '$bn/yr', 'National accounts', 'commonwealth', '', 'higher'],
  ['tradingGain', 'Trading gain from terms of trade', '$bn/yr', 'National accounts', 'commonwealth', '', 'context'],
  ['deflator', 'GDP deflator', 'index', 'Prices', 'commonwealth', '', 'context'],
  ['importPrices', 'Import price inflation', '%', 'Prices', 'commonwealth', '', 'context'],
  ['energyPrice', 'Energy price index', 'index', 'Prices', 'commonwealth', '', 'context'],
  ['vacancies', 'Job vacancy rate', '%', 'Labour market', 'commonwealth', '', 'context'],
  ['longTermUnemployment', 'Long-term unemployment', '%', 'Labour market', 'commonwealth', '', 'lower'],
  ['skillShortage', 'Skills shortage index', 'index', 'Labour market', 'commonwealth', '', 'lower'],
  ['humanCapital', 'Human capital index', 'index', 'Labour market', 'commonwealth', '', 'higher'],
  ['unitLabourCost', 'Unit labour cost growth', '%', 'Labour market', 'commonwealth', '', 'context'],
  ['netDebtGDP', 'Net federal debt', '% GDP', 'Government', 'commonwealth', '', 'lower'],
  ['fiscalGap', 'Fiscal gap', '% GDP', 'Government', 'commonwealth', 'Primary balance improvement needed to stabilise debt.', 'lower'],
  ['stateBalanceGDP', 'State budgets balance', '% GDP', 'Government', 'commonwealth', '', 'context'],
  ['realCash', 'Real cash rate', '%', 'Money & finance', 'commonwealth', '', 'context'],
  ['yieldCurve', 'Yield curve slope (10y − cash)', 'pp', 'Money & finance', 'commonwealth', '', 'context'],
  ['moneyGrowth', 'Broad money growth', '%', 'Money & finance', 'commonwealth', '', 'context'],
  ['capitalRatio', 'Bank capital ratio', '%', 'Money & finance', 'commonwealth', '', 'higher'],
  ['arrears', 'Loan arrears', '%', 'Money & finance', 'commonwealth', '', 'lower'],
  ['riskAppetite', 'Bank risk appetite', 'index', 'Money & finance', 'commonwealth', '', 'context'],
  ['insolvencies', 'Business insolvencies (index)', 'index', 'Money & finance', 'commonwealth', '', 'lower'],
  ['niipGDP', 'Net international investment position', '% GDP', 'International', 'commonwealth', '', 'context'],
  ['fdi', 'Foreign direct investment inflow', '% GDP', 'International', 'commonwealth', '', 'context'],
  ['worldGrowth', 'World GDP growth', '%', 'International', 'commonwealth', '', 'context'],
  ['dwellingOvervaluation', 'Dwelling prices vs fundamentals', '%', 'Housing', 'commonwealth', '', 'zero'],
  ['homeOwnership', 'Home ownership rate', '%', 'Housing', 'commonwealth', '', 'higher'],
  ['homelessness', 'Homelessness (thousand people)', 'k', 'Housing', 'commonwealth', '', 'lower'],
  ['debtServiceRatio', 'Household debt-service ratio', '%', 'Housing', 'commonwealth', '', 'lower'],
  ['ageingShare', 'Population aged 65+', '%', 'Population', 'commonwealth', '', 'context'],
  ['emissions', 'Greenhouse emissions', 'Mt/yr', 'Environment', 'commonwealth', '', 'lower'],
  ['livingStandards', 'Living standards index', 'index', 'Households', 'commonwealth', '', 'higher'],
].map(([id, label, unit, cat, level, desc, polarity]) => ({ id, label, unit, cat, level, desc, polarity }));

export const IND_BY_ID = Object.fromEntries(INDICATORS.map((i) => [i.id, i]));
