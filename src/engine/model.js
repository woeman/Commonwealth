// The core macroeconomic model.
//
// Hierarchy (see ECONOMIC_MODEL.md):
//  1. Accounting identities   Y = C + I + G + X − M ; GDI = Y + trading gain ; budget and debt stocks
//  2. Predetermined block     supply side, expectations, interest rates, exchange rate, investment,
//                             government purchases (everything fixed before the quarter's market clears)
//  3. Market clearing         the quarter's real GDP and price level are the intersection of
//                             aggregate demand AD(P) (a Keynesian income-expenditure fixed point) and
//                             short-run aggregate supply SRAS (an expectations-augmented Phillips curve)
//  4. Stock updates           capital, debt, housing, banks, population, regions, politics
//
// Because the AD–AS diagram in the game is drawn from adCurve() and srasPrice() below
// using the same context object, the diagram's equilibrium IS the simulated outcome.

import { purchasesShare, publicInvestShare, transfersShare, govImportShare, SPENDING, defaultPolicy } from './policies.js';
import { initialCohorts, stepPopulation, labourForce, dependencyRatio } from './demography.js';
import { initHousing, prepareHousing, finaliseHousing, userCost } from './housing.js';
import { initFinance, creditConditions, stepFinance } from './finance.js';
import { taxSchedule } from './tax.js';

export function inflGap(g, p) {
  return g < 0 ? p.phNeg * g : p.phPos * g + p.phConv * g * g;
}

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------------------------------------------------------------------------
// Calibration: choose autonomous constants so the baseline reproduces target shares.
// ---------------------------------------------------------------------------
export function calibrate(p, pol, profile) {
  const cal = {};
  const Y0 = p.Ystar0;
  cal.Y0 = Y0;
  cal.gTrend = p.gA / (1 - p.alpha) + p.popGrowthQ;
  cal.A0 = 1;
  cal.pop0 = 27.6;
  cal.cohorts0 = initialCohorts(cal.pop0);
  cal.LF0 = labourForce(cal.cohorts0);
  cal.L0 = cal.LF0 * (1 - p.uStar0 / 100);
  const Ishare = p.shares.I;
  cal.ibus = Ishare * (1 - p.dwellShareOfI);
  cal.idwShare = Ishare * p.dwellShareOfI;
  cal.idw0 = cal.idwShare * Y0;
  cal.costPerDwelling0 = cal.idw0 / 0.045;
  cal.K0 = cal.ibus * Y0 / (p.delta + cal.gTrend);
  const gi0 = publicInvestShare(pol);
  cal.Kg0 = gi0 * Y0 / (p.deltaG + cal.gTrend);
  cal.X0 = p.shares.X;
  const gImp = govImportShare(pol);
  const Gs = purchasesShare(pol);
  cal.mu = p.shares.M / (p.importShares.C * p.shares.C + p.importShares.I * Ishare + gImp * Gs + p.importShares.X * p.shares.X);
  cal.tradeStateBase = 0;
  // tax scale so that the bracket schedule reproduces the target average rate
  cal.bracketAvg0 = taxSchedule(pol, 1).avg;
  cal.taxScale = p.tInc / cal.bracketAvg0;
  // state own-source taxes: fund state purchases net of GST
  cal.stateTax = Math.max(0, pol.statePurchases - pol.gst * p.gstCoverage * p.shares.C);
  cal.stateTaxHH = 0.6 * cal.stateTax;
  cal.stateTaxBiz = 0.4 * cal.stateTax;
  // baseline disposable income at Y = Y*
  const Y = Y0;
  const W = p.sL * Y, Pi = Y - W;
  const Tco = pol.companyTax * p.tCoEffFactor * Pi;
  // Other federal outlays (grants, subsidies, administration not counted in G) are calibrated so the
  // structural baseline primary balance is close to debt-stabilising (a primary surplus of about 0.1% of GDP). Paid to households.
  {
    const d0 = defaultPolicy();   // calibrated on the default settings, so scenario policies still change the budget
    const Tco0 = d0.companyTax * p.tCoEffFactor * Pi;
    const rev = p.tInc * W + 0.5 * p.tInc * p.payout * (Pi - Tco0 - cal.stateTaxBiz * Y) + Tco0 + p.otherTax * Y + (d0.tariff || 0) / 100 * p.shares.M * Y;
    const out = (purchasesShare(d0) - d0.statePurchases) * Y + transfersShare(d0) * Y0 + p.ubShare0 * Y0;
    cal.fedOther = Math.max(0, (rev - out) / Y0 - 0.001);
  }
  const TR = transfersShare(pol) * Y0 + p.ubShare0 * Y0 + cal.fedOther * Y0;
  const Yd = W * (1 - p.tInc) + p.payout * (Pi - Tco - cal.stateTaxBiz * Y) * (1 - 0.5 * p.tInc) + TR - (p.otherTax + cal.stateTaxHH) * Y;
  cal.Yd0 = Yd;
  const base = (p.omega + (1 - p.omega) / (1 + cal.gTrend));
  cal.cA = (p.shares.C * Y0 - p.mpc * Yd * base) / Y0;
  // money & rates
  cal.rNC = p.rNeutralCash + p.spreadMortgage;
  cal.rNI = p.rNeutralCash + p.spreadBusiness;
  cal.neutralCash = p.rNeutralCash + p.piTarget;
  cal.diff0 = cal.neutralCash - 3.25; // baseline AU–world rate differential
  // housing & finance stocks
  cal.HW0 = 11000; // $bn housing wealth
  cal.ydAnnualNom0 = Yd * 4;
  cal.Dh0 = 1.85 * Yd * 4;
  cal.ltv0 = cal.Dh0 / cal.HW0;
  cal.S0 = cal.pop0 / p.hhSize / 0.97;
  cal.hK = userCost(p.rNeutralCash + p.piTarget + p.spreadMortgage, p.piTarget, pol);
  cal.hRealTrend = (t) => Math.exp(0.0018 * t);
  cal.Db0 = 1.0 * Y0 * 4 * 0.5;
  cal.deposits0 = (cal.Dh0 + cal.Db0) * 0.95;
  cal.bankCapital0 = (cal.Dh0 + cal.Db0) * 0.42 * 0.125;
  cal.debt0 = p.debt0 * Y0 * 4;
  cal.niip0 = p.niip0 * Y0 * 4;
  cal.mixX0 = 1; cal.mixM0 = 1;
  return cal;
}

// ---------------------------------------------------------------------------
// Monetary policy rule (used when the RBA is autonomous)
// ---------------------------------------------------------------------------
export function policyRule(prev, pol, p, cal, env) {
  const ind = prev.ind;
  const regime = pol.regime;
  const piYoY = ind.cpi;
  const gapEst = prev.gapEst ?? prev.gap;              // the RBA's (imperfect) estimate
  const piF = 0.5 * piYoY + 0.5 * (prev.piE + inflGap(gapEst, p) * 0.5); // one-year-ahead forecast
  let target;
  if (regime === 'ngdp_level') {
    target = cal.neutralCash + 1.2 * (prev.ngdpGap ?? 0) + 0.3 * (piF - p.piTarget);
  } else if (regime === 'money_growth') {
    target = prev.cash + 0.25 * ((ind.moneyGrowth ?? 6) - 6);
  } else if (regime === 'fx_peg') {
    target = env.worldRate + 0.5 + 0.8 * (prev.fsi > 40 ? 1 : 0);
  } else {
    target = cal.neutralCash + p.taylorPi * (piF - p.piTarget) + p.taylorY * gapEst;
    if (prev.fsi > 45) target -= 0.03 * (prev.fsi - 45);
  }
  let i = p.taylorRho * prev.cash + (1 - p.taylorRho) * target;
  if (regime !== 'money_growth') i = Math.round(i * 4) / 4;   // decisions in 25bp steps
  return clamp(i, p.elb, 18);
}

// ---------------------------------------------------------------------------
// Prepare: everything predetermined within quarter t
// ---------------------------------------------------------------------------
export function prepare(sim, prev, pol, env) {
  const p = sim.p, pr = sim.profile, cal = sim.cal;
  const t = prev.t + 1;
  const c = { t, env, pol, profile: pr, p, cal };
  const lab = pol.lab || {};

  // ---- Population & labour supply ----
  if (pr.demographics) {
    const st = stepPopulation(prev.cohorts, pol, env, prev.fertility ?? 1.55);
    c.cohorts = st.cohorts; c.births = st.births; c.deaths = st.deaths; c.nomQ = st.nom; c.students = st.students;
    c.pop = st.cohorts.reduce((a, b) => a + b, 0);
    const childcareRel = pol.spend.childcare / SPENDING.find((s) => s.id === 'childcare').base - 1;
    const partAdj = (1 + 0.15 * (st.partMix - 1) * (st.nom * 4 / 0.26) * 0.15) * (1 - Math.min(0.06, (pol.ubi || 0) / 400000));
    c.LF = labourForce(st.cohorts, partAdj * (1 + (lab.labour || 0)), 0.06 * childcareRel, pol.pensionAge);
    c.skillMix = st.skillMix;
  } else {
    c.pop = prev.pop * (1 + p.popGrowthQ);
    c.cohorts = prev.cohorts;
    c.LF = prev.LF * (1 + p.popGrowthQ) * (1 + (lab.labour || 0)) / (1 + (prev.labLabour || 0));
    c.skillMix = 1;
  }
  c.labLabour = lab.labour || 0;

  // ---- Human capital & productivity ----
  let HC = prev.HC;
  const hcPipe = prev.hcPipe.slice();
  const due = hcPipe.shift() || 0; hcPipe.push(0);
  HC += due;
  // education spending above/below base -> future human capital
  for (const s of SPENDING) {
    if (!s.effects.humanCapital) continue;
    const rel = pol.spend[s.id] / s.base - 1;
    const lagQ = Math.round(s.effects.lagYears * 4);
    const impulse = 0.00012 * s.effects.humanCapital * Math.sign(rel) * Math.log(1 + Math.abs(rel));
    for (let k = 0; k < 8; k++) if (lagQ + k < hcPipe.length) hcPipe[lagQ + k] += impulse / 8 * (1 + (sim.lecturerHC || 0));
  }
  if (pol.programmes.training > 0) {
    const imp = 0.0045 * Math.log(1 + pol.programmes.training / 0.0037);
    for (let k = 0; k < 8; k++) hcPipe[6 + k] += imp / 8 / 8;
  }
  if (pr.demographics) HC += 0.0006 * (c.skillMix - 1) * Math.min(2, (c.nomQ || 0) * 4 / 0.26);
  c.HC = HC; c.hcPipe = hcPipe;

  // R&D and structural reforms move trend TFP growth / level
  const rndRel = pol.spend.rnd / SPENDING.find((s) => s.id === 'rnd').base - 1 + 0.3 * (pol.spend.universities / SPENDING.find((s) => s.id === 'universities').base - 1);
  const rndProg = pol.programmes.research > 0 ? Math.log(1 + pol.programmes.research / 0.0037) * 0.00045 : 0;
  const gA = p.gA + 0.00035 * Math.sign(rndRel) * Math.log(1 + Math.abs(rndRel)) * (sim.spillover ?? 1) + rndProg;
  let A = prev.A * (1 + gA);
  const reform = sim.reformLevel(prev, pol);                    // structural reforms (level effect phased in)
  c.reformTarget = reform.target;
  c.reformLevel = prev.reformLevel + 0.06 * (reform.target - prev.reformLevel);
  c.A = A;
  const supplyEnv = pr.supplyShocksHitLRAS ? env.prodLevel : (env.prodLevel > 0 ? env.prodLevel : 0);
  c.Aeff = A * (1 + supplyEnv) * (1 + c.reformLevel) * (1 + (lab.productivity || 0));
  // Opt-in (profile.subgameFeedback, off in every standalone profile): a temporary loss of productive
  // capacity from regional disasters, and small shifts from the host's sub-games. All zero when off.
  const fb = pr.subgameFeedback ? (sim.feedback || {}) : null;
  if (fb) {
    c.supplyLoss = clamp((env.supplyLoss || 0) + (fb.supplyLoss || 0), 0, 0.5);
    if (c.supplyLoss) c.Aeff *= 1 - c.supplyLoss;
  }

  // ---- Capital stocks ----
  c.K = (1 - p.delta) * prev.K + prev.Ibus;
  const infraEff = sim.infraEfficiency(prev, pol);
  c.Kg = (1 - p.deltaG) * prev.Kg + prev.Gi * infraEff;

  // ---- Natural rate of unemployment ----
  let uStar = prev.uStar;
  const uStarTarget = sim.uStarTarget(prev, pol, env);
  uStar += 0.05 * (uStarTarget - prev.uStarBase);
  c.uStarBase = prev.uStarBase + 0.05 * (uStarTarget - prev.uStarBase);
  if (pr.hysteresis && p.hysteresis > 0) c.uStarHyst = (prev.uStarHyst || 0) + p.hysteresis * Math.max(0, prev.u - prev.uStar - 1) - 0.04 * (prev.uStarHyst || 0);
  else c.uStarHyst = 0;
  c.uStar = clamp(c.uStarBase + c.uStarHyst + env.structuralU * 0 + (prev.techU || 0), 1.5, 15);
  c.techU = (prev.techU || 0) * 0.985 + env.structuralU;

  // ---- Potential output (LRAS) ----
  const Leff = c.LF * (1 - c.uStar / 100) * c.HC;
  c.Ystar = cal.Y0 * (c.Aeff / cal.A0) * Math.pow(c.K / cal.K0, p.alpha) * Math.pow(Leff / cal.L0, 1 - p.alpha) * Math.pow(c.Kg / cal.Kg0, p.alphaG);
  c.Ytrend = cal.Y0 * Math.pow(1 + cal.gTrend, t);
  // export capacity follows domestic productive capacity (lagged one quarter)
  c.xScale = prev.Ystar;

  // ---- Expectations ----
  const anchor = p.expAnchor * (prev.credibility ?? 1);
  c.piE = prev.piE + p.expAdapt * (prev.piQ - prev.piE) + anchor * (p.piTarget - prev.piE);
  c.Pe = prev.P * (1 + c.piE / 400);
  c.N = prev.N * (1 + (p.piTarget + (p.anchorDrift ?? 0.85) * (c.piE - p.piTarget)) / 400);

  // ---- Money & credit ----
  const fin = pr.finance ? creditConditions(prev.finance, pol, pr.finance) : { creditFactor: 1, stressSpread: 0 };
  c.creditFactor = fin.creditFactor;
  const auto = pr.autonomousRBA && pol.rbaMode === 'auto';
  c.cash = auto ? policyRule(prev, pol, p, cal, env) : clamp(pol.cashRate, 0, 25);
  c.rbaAuto = auto;
  const spreadShock = env.spread + fin.stressSpread;
  c.stressSpreadApplied = spreadShock;
  const qeEff = (pol.qe || 0) * 0.03;
  c.mortgage = c.cash + p.spreadMortgage + spreadShock * 0.8 + (pol.serviceabilityBuffer - 3) * 0;
  c.businessRate = c.cash + p.spreadBusiness + spreadShock - qeEff;
  c.depositRate = Math.max(0, c.cash + p.spreadDeposit);
  const fg = (pol.forwardGuidance || 0) * 0.35;
  const lagC = clamp(p.rateLag * (1 + Math.abs(pol.forwardGuidance || 0) * 0.5), 0, 1);
  c.rEffC = prev.rEffC + lagC * ((c.mortgage - c.piE - fg) - prev.rEffC);
  c.rEffI = prev.rEffI + lagC * ((c.businessRate - c.piE - fg) - prev.rEffI);

  // ---- External sector ----
  c.Pw = prev.Pw * (1 + env.worldInfl / 400);
  c.mixX = p.wcExports * env.commodityPrice + (1 - p.wcExports);
  c.mixM = p.energyImportShare * env.energy + (1 - p.energyImportShare);
  c.tot = c.mixX / c.mixM;
  if (pol.regime === 'fx_peg' && pr.fxFloat) {
    c.e = pol.fxPeg;
  } else if (pr.fxFloat) {
    const diff = c.cash - env.worldRate - cal.diff0;
    const lnTarget = Math.log(p.e0) + (sim.psiI ?? p.psiI) / 100 * diff + p.psiT * Math.log(c.tot) - 0.0015 * Math.max(0, (prev.fsi || 0) - 30) - 0.15 * Math.tanh(Math.max(0, (prev.ind.debtGDP || 35) - 80) / 250) - 0.002 * (pol.qe || 0);
    c.e = Math.exp((1 - p.fxAdj) * Math.log(prev.e) + p.fxAdj * lnTarget + (env.ar.r ? 0 : 0));
  } else {
    c.e = prev.e;
  }
  c.qBase = (c.e / p.e0) * (c.Pe / 100) / (c.Pw / 100) / (prev.qNorm ?? 1);
  c.exportDemand = (0.6 * env.commodityDemand + 0.2 * env.worldDemand + 0.2 * env.servicesX * env.worldDemand) * (1 + (lab.exports || 0)) * (1 - 0.004 * Math.max(0, (pol.tariff || 0) - 5));
  if (pr.demographics && c.students !== undefined) c.exportDemand *= 1 + 0.2 * 0.35 * ((c.students * 4) / (0.26 * 0.3) - 1) * 0.25;
  if (fb && fb.X) c.exportDemand *= 1 + clamp(fb.X, -0.2, 0.2);
  c.Pm = (c.Pw / 100) * c.mixM / (c.e / p.e0) * (1 + (pol.tariff || 0) / 100) * (1 + (lab.importPrice || 0));
  c.Px = (c.Pw / 100) * c.mixX / (c.e / p.e0);

  // ---- Cost-push impulses (annualised pp) ----
  const dEnergy = Math.log(env.energy / (prev.energy || 1));
  const dPm = Math.log(c.Pm / prev.Pm) * 400 - c.piE;
  let cost = env.cost + p.energyCost * 400 * dEnergy + p.passThrough * dPm + env.costNoise;
  cost += (pol.gst - prev.gstRate) * p.gstCoverage * 400 * 0.9;
  cost += ((pol.carbonPrice || 0) - (prev.carbonPrice || 0)) * 0.012 * 4;
  cost += ((pol.minimumWage || 0) - (prev.minimumWage || 0)) * 0.03 * 4;
  cost += ((pol.excise || 1) - (prev.excise || 1)) * p.otherTax * 400 * 0.8;
  cost += (lab.costs || 0) * 400 - (prev.labCosts || 0) * 400;
  c.labCosts = lab.costs || 0;
  c.cost = cost;
  c.energy = env.energy;

  // ---- Housing ----
  c.prevI = prev.I;
  c.realIncomeGrowthPrev = prev.ind.realYdGrowthQ ?? cal.gTrend;
  c.planningStart = prev.planningStart;
  if (pr.housing) {
    // opt-in (OzBot): how fast builders close a gap in the dwelling stock; undefined standalone
    c.rateChannels = pr.subgameFeedback ? pr.rateChannels : undefined;
    c.housing = prepareHousing(prev, c, p, pol, env, cal);
    c.houseTerm = c.housing.houseTerm;
    c.Idw = c.housing.Idw;
  } else {
    c.houseTerm = 1;
  }

  // ---- Investment (predetermined: depends on lagged output gap) ----
  const coTax = Math.pow((1 - pol.companyTax) / 0.70, 0.8);
  const uncertainty = 1 - 0.003 * Math.max(0, (prev.fsi || 0) - 25) - 0.02 * Math.abs(c.reformLevel - c.reformTarget) * 10;
  const confB = env.confB * (1 + (lab.confB || 0));
  const IbusTarget = cal.ibus * c.Ystar * confB * (1 - p.thetaI * (c.rEffI - cal.rNI) / 100) * (1 + p.accel * prev.gap / 100) * coTax * uncertainty * Math.pow(c.creditFactor, 0.3) * (1 - 0.15 * Math.max(0, pol.wealthTax || 0));
  c.Ibus = prev.Ibus + p.lambdaI * (Math.max(0.2 * cal.ibus * c.Ystar, IbusTarget) - prev.Ibus);
  if (!pr.housing) {
    const IdwTarget = cal.idwShare * c.Ystar * Math.pow(confB, 0.5) * (1 - p.thetaI * 1.2 * (c.rEffC - cal.rNC) / 100) * (1 + 0.5 * p.accel * prev.gap / 100);
    c.Idw = prev.Idw + p.lambdaI * (IdwTarget - prev.Idw);
  }
  if (fb && fb.Idw) c.Idw *= 1 + clamp(fb.Idw, -0.2, 0.2);
  c.I = c.Ibus + c.Idw;

  // ---- Government purchases (with implementation lags) ----
  const gTargetShare = purchasesShare(pol);
  const giTargetShare = publicInvestShare(pol);
  c.gShare = prev.gShare + p.gLag * (gTargetShare - prev.gShare);
  c.giShare = prev.giShare + Math.min(1, p.gLag * 0.6) * (giTargetShare - prev.giShare);
  c.G = c.gShare * c.Ystar;
  c.Gi = Math.min(c.G, c.giShare * c.Ystar);
  c.gImport = govImportShare(pol);

  // ---- Households: consumption shifters ----
  const confC = env.confC * (1 + (lab.confC || 0));
  c.rateTermC = 1 - p.thetaC * (c.rEffC - cal.rNC) / 100;
  c.cMult = confC * c.rateTermC * c.houseTerm * (1 + env.demandNoise);
  if (fb && fb.C) c.cMult *= 1 + clamp(fb.C, -0.05, 0.05);
  c.YdPrev = prev.Yd;

  // ---- Taxes and transfers ----
  if (pol.taxMode === 'brackets') {
    c.wageIndex = prev.wageIndex;
    c.tInc = taxSchedule(pol, c.wageIndex).avg * cal.taxScale;
  } else c.tInc = pol.incomeTax;
  c.tCoEff = pol.companyTax * p.tCoEffFactor;
  c.otherTaxRate = p.otherTax * (pol.excise ?? 1);
  c.trShare = transfersShare(pol);
  c.ubBase = p.ubShare0 * (pol.ubRate ?? 1) / p.uStar0;
  c.ubiReal = (pol.ubi || 0) * 20.5e6 / 1e9 / 4 / (prev.P / 100); // $bn per quarter
  c.lumpTaxes = sim.lumpTaxes(prev, pol);                        // land, wealth, inheritance taxes (real $bn/q)
  c.mpcEff = sim.mpcEffective(prev, pol, c);
  c.uPrev = prev.u;
  c.jg = !!pol.jobGuarantee;
  return c;
}

// ---------------------------------------------------------------------------
// Aggregate demand at a given output Y and price level P
// ---------------------------------------------------------------------------
export function demandAt(c, Y, P) {
  const p = c.p, cal = c.cal, pol = c.pol;
  const Ys = c.Ystar;
  const g = (Y / Ys - 1) * 100;
  const uT = c.uStar - p.okun * g;
  let u = c.uPrev + p.uAdjust * (uT - c.uPrev);
  let Gjg = 0;
  if (c.jg) {
    const floor = p.frictional + 0.8;
    if (u > floor) { Gjg = (u - floor) / 100 * c.LF * 1e6 * 52000 / 1e9 / 4 / (P / 100) * 0.9; u = floor + (u - floor) * 0.1; }
  }
  const q = c.qBase * (P / c.Pe);
  const priceRatio = c.N / P;
  const wealth = Math.pow(priceRatio, p.epsW);
  const X = cal.X0 * c.xScale * c.exportDemand * Math.pow(q, -p.etaX);
  const G = c.G + Gjg;
  const ub = c.ubBase * Ys * Math.max(0.5, u);
  const TR = c.trShare * Ys + ub + c.ubiReal + cal.fedOther * Ys;
  // trading gain from relative prices (terms of trade)
  const tx = c.mixX / q, tm = c.mixM / q;
  const W = p.sL * Y;
  const I = c.I;
  // Keynesian fixed point needs C; C depends on Yd which depends on Y only (given M via TT)
  // Solve C and M jointly (M depends on C; TT depends on M) by short iteration.
  let C = 0.51 * Ys, M = 0.22 * Ys, TT = 0, Yd = 0, Pi = 0, Tco = 0, rrt = 0;
  for (let k = 0; k < 4; k++) {
    TT = (tx - 1) * X - (tm - 1) * M;
    const GDI = Y + TT;
    Pi = GDI - W;
    rrt = (pol.resourceRent || 0) * Math.max(0, (c.mixX - 1) / q * X * 0.8);
    Tco = c.tCoEff * Pi + rrt;
    Yd = W * (1 - c.tInc) + p.payout * (Pi - Tco - cal.stateTaxBiz * GDI) * (1 - 0.5 * c.tInc) + TR - (c.otherTaxRate + cal.stateTaxHH) * GDI - c.lumpTaxes;
    const base = cal.cA * Ys + c.mpcEff * (p.omega * Yd + (1 - p.omega) * c.YdPrev);
    C = c.cMult * wealth * base;
    M = cal.mu * Math.pow(q, p.etaM) * (p.importShares.C * C + p.importShares.I * I + c.gImport * G + p.importShares.X * X) * (1 - 0.01 * (pol.tariff || 0));
  }
  return { C, I, G, Gjg, X, M, Y: C + I + G + X - M, TT, Yd, Pi, Tco, rrt, TR, ub, u, q, tx, tm, W };
}

/** Output demanded at price level P: solves Y = AD(Y, P). */
export function adOutput(c, P) {
  let Y = c.Ystar;
  for (let k = 0; k < 60; k++) {
    const d = demandAt(c, Y, P).Y;
    if (Math.abs(d - Y) < 1e-8 * Y) { Y = d; break; }
    Y = d;
  }
  return Y;
}

/** SRAS: price level at which firms supply output with gap g (%). */
export function srasPrice(c, g) {
  // Linear in the normal range; smooth exponential tail keeps P positive under extreme deflationary gaps.
  const z = (inflGap(g, c.p) + c.cost) / 400;
  return c.Pe * (z > -0.5 ? 1 + z : 0.5 * Math.exp(2 * (z + 0.5)));
}

/** Market clearing: intersection of AD and SRAS. */
export function solve(c) {
  let lo = -40, hi = 30;
  const f = (g) => adOutput(c, srasPrice(c, g)) - c.Ystar * (1 + g / 100);
  let flo = f(lo), fhi = f(hi);
  if (flo * fhi > 0) {
    // extremely unusual: fall back to the closest end
    const g = Math.abs(flo) < Math.abs(fhi) ? lo : hi;
    return { g, P: srasPrice(c, g), Y: c.Ystar * (1 + g / 100) };
  }
  for (let k = 0; k < 60; k++) {
    const mid = 0.5 * (lo + hi);
    const fm = f(mid);
    if (fm * flo > 0) { lo = mid; flo = fm; } else { hi = mid; }
    if (hi - lo < 1e-9) break;
  }
  const g = 0.5 * (lo + hi);
  const P = srasPrice(c, g);
  const Y = adOutput(c, P);
  return { g, P, Y };
}

/** AD curve points for diagrams. */
export function adCurve(c, Pmin, Pmax, n = 24) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const P = Pmin + (Pmax - Pmin) * i / n; pts.push({ P, Y: adOutput(c, P) }); }
  return pts;
}
export function srasCurve(c, Ymin, Ymax, n = 32) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const Y = Ymin + (Ymax - Ymin) * i / n; const g = (Y / c.Ystar - 1) * 100; pts.push({ Y, P: srasPrice(c, g) }); }
  return pts;
}

// ---------------------------------------------------------------------------
// Finalise: national accounts, budgets, stocks, indicators
// ---------------------------------------------------------------------------
export function finalize(sim, prev, c, sol) {
  const p = sim.p, pr = sim.profile, cal = sim.cal, pol = c.pol;
  const d = demandAt(c, sol.Y, sol.P);
  const s = {
    t: c.t, P: sol.P, Y: d.Y, gap: (d.Y / c.Ystar - 1) * 100,
    C: d.C, I: d.I, Ibus: c.Ibus, Idw: c.Idw, G: d.G, Gi: c.Gi, X: d.X, M: d.M, Yd: d.Yd, TT: d.TT,
    A: c.A, K: c.K, Kg: c.Kg, HC: c.HC, hcPipe: c.hcPipe, LF: c.LF, pop: c.pop, cohorts: c.cohorts,
    uStar: c.uStar, uStarBase: c.uStarBase, uStarHyst: c.uStarHyst, techU: c.techU, Ystar: c.Ystar,
    reformLevel: c.reformLevel,
    piE: c.piE, Pe: c.Pe, N: c.N, cash: c.cash, rEffC: c.rEffC, rEffI: c.rEffI,
    mortgage: c.mortgage, businessRate: c.businessRate, depositRate: c.depositRate,
    e: c.e, Pw: c.Pw, Pm: c.Pm, Px: c.Px, energy: c.energy, qNorm: prev.qNorm,
    gShare: c.gShare, giShare: c.giShare, gstRate: pol.gst, carbonPrice: pol.carbonPrice || 0, minimumWage: pol.minimumWage || 0, excise: pol.excise ?? 1,
    labLabour: c.labLabour, labCosts: c.labCosts, fertility: prev.fertility ?? 1.55,
    planningStart: pol.planningReform > 0 ? (prev.planningStart ?? c.t) : undefined,
    wageIndex: prev.wageIndex, credibility: prev.credibility ?? 1,
    rbaAuto: c.rbaAuto,
  };
  s.u = clamp(d.u, 0.5, 40);
  s.piQ = (sol.P / prev.P - 1) * 400;
  s.emp = s.LF * (1 - s.u / 100);
  // ---- nominal accounts ($bn per quarter) ----
  const Pd = sol.P / 100;
  const nomGDP = Pd * (d.C + d.I + d.G) + Pd * d.tx * d.X - Pd * d.tm * d.M;
  s.nomGDP = nomGDP;
  const GDI = d.Y + d.TT;
  // wages
  s.wageIndex = prev.wageIndex * ((Pd * p.sL * d.Y / s.emp) / (prev.P / 100 * p.sL * prev.Y / prev.emp));
  // ---- government (federal) ----
  const Tinc = c.tInc * d.W + 0.5 * c.tInc * p.payout * (d.Pi - d.Tco - cal.stateTaxBiz * GDI);
  const Tco = d.Tco;
  const Tother = c.otherTaxRate * GDI;
  const Ttariff = (pol.tariff || 0) / 100 * d.M;
  const emissions = sim.emissions(prev, c, d);
  const Tcarbon = (pol.carbonPrice || 0) * emissions / 1000 / 4 / Pd;      // $bn real per quarter
  const Tlump = c.lumpTaxes;
  const gst = pol.gst * p.gstCoverage * d.C;
  const pubOwnDiv = Math.max(0, pol.publicOwnership || 0) * 0.012 * d.Y;
  const revenueReal = Tinc + Tco + Tother + Ttariff + Tcarbon + Tlump + pubOwnDiv;
  const fedPurch = (d.G - (pol.statePurchases) * c.Ystar * (c.gShare / purchasesShare(pol)));
  const transfers = d.TR;
  const avgDebtRate = prev.avgDebtRate + 0.05 * (prev.bond10 - prev.avgDebtRate);
  const interest = avgDebtRate / 100 / 4 * prev.debt;
  const revenue = revenueReal * Pd;
  const spending = (fedPurch + transfers) * Pd + interest;
  s.revenue = revenue; s.fedSpending = spending; s.interest = interest;
  s.balance = revenue - spending;
  s.primaryBalance = s.balance + interest;
  s.debt = prev.debt - s.balance;
  s.avgDebtRate = avgDebtRate;
  s.stateBalance = (gst + cal.stateTax * GDI - (pol.statePurchases) * c.Ystar) * Pd;
  s.taxBreakdown = { income: Tinc * Pd, company: Tco * Pd, other: Tother * Pd, tariffs: Ttariff * Pd, carbon: Tcarbon * Pd, wealthLand: Tlump * Pd, gst: gst * Pd, dividends: pubOwnDiv * Pd };
  s.emissions = emissions;
  // ---- bonds ----
  const annualNom = nomGDP + prev.nomGDP + (prev.nomGDP2 ?? prev.nomGDP) + (prev.nomGDP3 ?? prev.nomGDP);
  s.nomGDP2 = prev.nomGDP; s.nomGDP3 = prev.nomGDP2 ?? prev.nomGDP;
  let debtGDP = s.debt / annualNom * 100;
  // Sovereign debt restructuring: beyond 250% of GDP the Commonwealth can no longer roll over its debt.
  // Creditors take a haircut (a recorded write-off, so debt_t = debt_{t-1} − balance_t − writeOff), and
  // credibility is damaged.
  s.debtWriteOff = 0;
  if (debtGDP > 250) {
    s.debtWriteOff = s.debt * 0.45; s.debt -= s.debtWriteOff; debtGDP *= 0.55;
    s.restructured = true;
  }
  const riskPrem = 0.035 * Math.max(0, debtGDP - 60) + 0.0012 * Math.pow(Math.max(0, debtGDP - 90), 2);
  s.bond10 = clamp(0.5 * c.cash + 0.5 * cal.neutralCash + p.termPremium + riskPrem - (pol.qe || 0) * 0.03 + 0.15 * (c.piE - p.piTarget), 0.2, 30);
  // ---- external ----
  const tb = Pd * (d.tx * d.X - d.tm * d.M);
  const npi = -(c.env.worldRate + 1.2) / 100 / 4 * Math.max(0, -prev.niip) + (c.env.worldRate) / 100 / 4 * Math.max(0, prev.niip);
  s.tradeBalance = tb; s.netPrimaryIncome = npi; s.currentAccount = tb + npi;
  s.niip = prev.niip + s.currentAccount;
  s.gni = nomGDP + npi;
  // ---- housing ----
  if (pr.housing) {
    c.P = sol.P;
    s.housing = finaliseHousing(c.housing, prev.housing, c, d, p, pol, cal);
  } else s.housing = prev.housing;
  // ---- finance ----
  c.gapLevel = s.gap; c.deficitNom = -s.balance; c.P = sol.P;
  if (pr.finance) s.finance = stepFinance(prev.finance, c, { ...d, u: s.u }, pr.housing ? s.housing : null, p, pol, pr.finance, cal);
  else s.finance = prev.finance;
  s.fsi = pr.finance ? s.finance.fsi : 0;
  // ---- the RBA's imperfect estimate of the output gap ----
  s.gapEst = s.gap + 0.6 * (prev.gapErr ?? 0);
  s.gapErr = 0.9 * (prev.gapErr ?? 0) + 0.3 * (sim.noiseDraw('gapErr', c.t));
  // ---- NGDP level gap (for NGDP-level-targeting regime) ----
  s.ngdpPath = (prev.ngdpPath ?? nomGDP) * (1 + 0.05 / 4);
  s.ngdpGap = (nomGDP / s.ngdpPath - 1) * 100;
  // ---- credibility (expectations anchoring) ----
  const piYoY = (sol.P / sim.priceLag(3) - 1) * 100;
  if (pr.id !== 'foundations') {
    const off = Math.abs(piYoY - p.piTarget);
    s.credibility = clamp((prev.credibility ?? 1) + (off > 2 ? -0.03 * (off - 2) : 0.01), 0.3, 1);
  }
  if (s.restructured) s.credibility = Math.max(0.3, (s.credibility ?? 1) * 0.6);
  s.Pm = c.Pm; s.Px = c.Px; s.tot = c.tot;
  s.d = d; s.ctxCost = c.cost; s.ctxPe = c.Pe;
  return s;
}
