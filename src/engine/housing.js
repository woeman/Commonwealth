// Housing market: user-cost fundamentals + extrapolative momentum, rents driven by
// tenant incomes and vacancy, a construction pipeline, and household mortgage debt.
//
// Levels: H (dwelling price index, nominal, 100 = start), R (rent index, nominal),
// S (dwelling stock, millions), Dh (household debt, $bn nominal).
//
// Calibration notes (QA, see docs/TESTING.md):
//  * yIdx is a trend filter of nominal household disposable income per person
//    (1 = start). Rents are anchored to it, so with a 3% vacancy rate the
//    rent-to-income and (through the user cost) price-to-income ratios are
//    stationary over long runs. Previous versions anchored rents to a growth
//    equation with no level anchor and let construction respond to prices relative
//    to building costs that grew more slowly than incomes; the stock drifted
//    above households, vacancies rose and price-to-income halved over a century.
//  * Builders respond to dwelling prices relative to incomes (land values scale
//    with incomes) and account for the whole construction pipeline when they plan
//    starts (supply-line control), which removes the pipeline oscillation.
//  * Mortgage debt is a stock with amortisation and new lending, so its ratio to
//    housing wealth converges on the credit-determined loan-to-value target
//    instead of lagging permanently behind a growing target.
//  * Booms and busts remain endogenous: extrapolative momentum (p.hMomentum),
//    the credit cycle in finance.js (risk appetite -> credit conditions ->
//    borrowing capacity -> prices) and interest rates through the user cost.

const BASE_VAC = 3;        // equilibrium (natural) rental vacancy rate, %
const RENT_VAC_LEVEL = 0.06; // long-run log rent level per 1pp vacancy shortfall
const RENT_ANCHOR = 0.10;  // quarterly pull of rents towards the income-anchored level
const HEADSHIP_EL = 0.25;  // elasticity of household formation to rent relative to income
const DEP = 0.001;         // quarterly demolition / obsolescence rate of the dwelling stock
const AMORT = 0.02;        // quarterly principal repayment / loan discharge rate
const UC_SEMI_EL = 0.12;  // semi-elasticity of fundamental prices to the user cost (per pp)
const CAP_DSR_EL = 2.0;    // borrowing capacity elasticity to assessed debt-service ratio

export function initHousing(cal, pop) {
  const S = pop / 2.55 / (1 - BASE_VAC / 100); // 3% vacancy
  const starts0 = cal.idw0 / cal.costPerDwelling0;
  return {
    H: 100, R: 100, S, hMom: 0.008, Dh: cal.Dh0, Cc: 100,
    pipeline: Array(6).fill(starts0),
    hFund: 100, vacancy: BASE_VAC, approvals: starts0,
    H4: [100 / 1.05, 100 / 1.036, 100 / 1.024, 100 / 1.012],
    yIdx: 1, yG: cal.gTrend - 0.00375 + 0.025 / 4, capacity: 1,
  };
}

export function userCost(mortgage, piE, pol) {
  let uc = mortgage - piE + 4.6;
  if (!pol.negativeGearing) uc += 0.35;
  uc += (0.5 - pol.cgtDiscount) * 0.5;   // smaller CGT discount -> higher user cost for investors
  uc += pol.landTax * 0.9;                // land tax capitalises into prices
  return Math.max(2.5, uc);
}

/** Assessed debt-service ratio (APRA serviceability: mortgage rate plus buffer). */
function assessedDsr(debtToIncome, mortgage, buffer) {
  return debtToIncome * (mortgage + buffer) / 100;
}

/**
 * Prepare housing for quarter t (before the macro solve).
 * Returns the new housing state (excluding household-debt flows that need incomes).
 */
export function prepareHousing(prev, ctx, p, pol, env, cal) {
  const h = prev.housing;
  // household formation (headship) responds to rent burdens: when rents are high relative to
  // incomes, young adults stay at home and people share, so the number of households falls
  const rentBurden = (h.R / 100) / (h.yIdx ?? 1);
  const headship = Math.pow(rentBurden, -HEADSHIP_EL);
  const households = ctx.pop / p.hhSize * headship;
  const hhPrev = prev.pop / p.hhSize * (h.headship ?? 1);
  const completions = h.pipeline[0];
  const publicBuild = (pol.spend.publicHousing - 0.00185) * ctx.Ystar / cal.costPerDwelling0 * 0.6;
  // demolition / obsolescence, plus abandonment and conversion when vacancies are very high
  const prevVac = h.vacancy ?? BASE_VAC;
  const dep = DEP + 0.0008 * Math.max(0, prevVac - 2 * BASE_VAC);
  const S = h.S * (1 - dep) + completions + Math.max(-0.004, publicBuild * 0.25);
  const vacancy = Math.max(0.2, (1 - households / S) * 100);
  const yIdx = h.yIdx ?? 1, yG = h.yG ?? (cal.gTrend - p.popGrowthQ + p.piTarget / 400);

  // ---- rents: anchored to tenant incomes, bid up when vacancies are scarce ----
  const capF = pol.rentCap ? 0.4 : 1;
  const lnRstar = Math.log(100 * yIdx) - RENT_VAC_LEVEL * (vacancy - BASE_VAC) * capF;
  let dlnR = yG + RENT_ANCHOR * capF * (lnRstar - Math.log(h.R)) + p.rentVacEl / 100 * (BASE_VAC - vacancy) * capF;
  if (pol.rentCap) dlnR = Math.min(dlnR, ctx.piE / 400 + 0.005);
  const R = h.R * Math.exp(dlnR);

  // ---- borrowing capacity: credit conditions and serviceability at the assessed rate ----
  const creditFactor = ctx.creditFactor;
  const dti0 = cal.Dh0 / cal.ydAnnualNom0;
  const dtiPrev = (h.Dh ?? cal.Dh0) / Math.max(1e-9, prev.Yd * prev.P / 100 * 4);
  const mort0 = cal.neutralCash + p.spreadMortgage;
  const dsrA = assessedDsr(dtiPrev, ctx.mortgage, pol.serviceabilityBuffer);
  const dsrA0 = assessedDsr(dti0, mort0, 3);
  let capacity = Math.pow(creditFactor, 1.2) * Math.exp(-CAP_DSR_EL * (dsrA - dsrA0));
  if (pol.dtiLimit) capacity *= Math.exp(-2 * Math.max(0, dtiPrev - 1.9));   // caps further leveraging
  capacity = Math.max(0.3, capacity);

  // ---- fundamentals: rent / user cost, borrowing capacity, demand shifters ----
  const uc = userCost(ctx.mortgage, ctx.piE, pol);
  // semi-log user-cost effect: ~12% higher fundamental price per 1pp lower user cost.
  // (The hyperbolic R/uc form made the fundamental explode as real mortgage rates turned
  // negative: a cash rate of 0.1% tripled it within two years.)
  // ctx.rateChannels.prices (opt-in, OzBot) scales the user-cost effect on prices; 1 when unset
  const kPrice = ctx.rateChannels?.prices ?? 1;
  let fund = 100 * (R / 100) * Math.exp(-UC_SEMI_EL * kPrice * (uc - cal.hK)) * Math.pow(capacity, 0.5) * env.housing;
  fund *= 1 + pol.fhbGrant * 0.0012;        // demand subsidies capitalise into prices
  if (pol.foreignBuyerBan) fund *= 0.985;
  fund *= 1 + 0.004 * (pol.qe || 0);        // QE / asset-price channel
  const lnH = Math.log(h.H);
  const dlnH = p.hAnchor * (Math.log(fund) - lnH) + p.hMomentum * h.hMom + yG * (1 - p.hMomentum);
  const dl = Math.max(-0.08, Math.min(0.08, dlnH));   // circuit breaker: never binds in baseline or most stress runs; binds in a fixed 0.1% cash-rate century (docs/TESTING.md)
  const H = h.H * Math.exp(dl);

  // ---- construction: building-cost index and builders' desired stock ----
  const Cc = ctx.Pe * Math.pow((ctx.Ystar / ctx.pop) / (cal.Y0 / cal.pop0), 0.6) * Math.pow(Math.max(0.5, prev.Idw / (cal.idw0 * ctx.Ystar / cal.Y0)), 0.3);
  // profitability of building: dwelling prices relative to incomes (land values scale with
  // incomes), net of the regulatory wedge that planning reform removes
  const planPhase = Math.min(1, (ctx.t - (ctx.planningStart ?? ctx.t)) / 16);
  const plan = (pol.planningReform || 0) * planPhase;
  const qH = (H / 100) / yIdx * Math.exp(0.10 * plan);
  const supplyEl = 0.12 * (1 + 1.2 * plan);
  const desired = households / (1 - BASE_VAC / 100) * Math.pow(Math.max(0.3, qH), supplyEl);
  // supply-line control: plan starts for the stock needed at completion, counting the pipeline
  const hhG = 0.8 * (h.hhG ?? Math.max(0, households - hhPrev)) + 0.2 * (households - hhPrev);
  const lead = h.pipeline.length;
  const pipeSum = h.pipeline.reduce((x, y) => x + y, 0);
  const expectedNeed = desired + lead * hhG / (1 - BASE_VAC / 100) + lead * dep * S;
  const gapStock = expectedNeed - S - pipeSum;
  const normalStarts = dep * S + Math.max(0, hhG) / (1 - BASE_VAC / 100);
  // developer finance and business confidence scale the flow of starts (not the desired stock)
  // ctx.rateChannels.building (opt-in, OzBot) scales the speed of stock-gap closing; 1 when unset
  const kBuild = ctx.rateChannels?.building ?? 1;
  const rawStarts = (normalStarts + 0.05 * kBuild * gapStock) * Math.pow(creditFactor, 0.5) * env.confB;
  // work already committed means starts cannot fall below a fifth of the replacement-and-growth rate
  const startsTarget = Math.max(0.2 * normalStarts, 0.002, rawStarts);
  const IdwTarget = startsTarget * cal.costPerDwelling0 * (Cc / ctx.Pe);
  const Idw = prev.Idw + 0.5 * (Math.min(IdwTarget, 0.16 * ctx.Ystar) - prev.Idw);
  const starts = Idw / (cal.costPerDwelling0 * Cc / ctx.Pe);
  const pipeline = [...h.pipeline.slice(1), starts];

  // ---- wealth effect: dwelling prices relative to incomes vs their recent norm ----
  const hRel = (H / 100) / yIdx;
  const hSmooth = (h.hSmooth ?? hRel) + 0.03 * (hRel - (h.hSmooth ?? hRel));
  const houseTerm = Math.pow(hRel / hSmooth, p.houseWealthEl);
  const H4 = [...h.H4.slice(1), h.H];
  return { H, R, S, Cc, hSmooth, hMom: dl, pipeline, vacancy, hFund: fund, uc, Idw, houseTerm, approvals: starts, H4, Dh: h.Dh, completions, yIdx, yG, capacity, hhG, headship };
}

/** After the solve: household debt flows, the income trend filter and affordability metrics. */
export function finaliseHousing(hs, prevH, ctx, sol, p, pol, cal) {
  const housingWealth = cal.HW0 * hs.H / 100 * hs.S / cal.S0;                 // $bn nominal
  const ydAnnualNom = sol.Yd * ctx.P / 100 * 4;
  // debt stock: amortisation plus new lending at the credit-determined loan-to-value ratio
  // new lending keeps pace with trend growth of nominal housing wealth (incomes per person x stock)
  const gN = hs.yG + (hs.S / prevH.S - 1);
  const ltvTarget = cal.ltv0 * hs.capacity;
  const Dh = hs.Dh * (1 - AMORT) + (AMORT + gN) * ltvTarget * housingWealth;
  const dti = Dh / ydAnnualNom * 100;
  const dsr = (Dh * ctx.mortgage / 100) / ydAnnualNom;
  // income trend filter (local linear trend) of nominal disposable income per person
  const yNow = ydAnnualNom / cal.ydAnnualNom0 / (ctx.pop / cal.pop0);
  const err = Math.log(yNow) - Math.log(hs.yIdx);
  const yG = hs.yG + 0.03 * err;
  const yIdx = hs.yIdx * Math.exp(hs.yG + 0.15 * err);
  const priceToIncome = 7.8 * (hs.H / 100) / yNow;
  const mortgageStress = 100 / (1 + Math.exp(-(dsr * 100 - 13) / 1.6)) * 0.55;
  const rentToIncome = 28 * (hs.R / 100) / yNow;
  return { ...hs, Dh, dsr: dsr * 100, dti, priceToIncome, mortgageStress, rentToIncome, housingWealth, yIdx, yG, ltvTarget };
}
