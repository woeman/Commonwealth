// Banking system and financial fragility (Minsky-style).
//
// Banks hold loans (household + business), fund them with deposits, and hold
// capital. Arrears rise with unemployment, debt-servicing burdens and falling
// dwelling prices, and by more when loans were written in a period of high risk
// appetite and leverage. Losses erode capital. Long calm periods raise risk
// appetite, which compresses spreads and loosens lending — building the fragility
// that a later shock exposes. Crises are not scripted: they emerge from these stocks.
//
// Calibration notes (QA, see docs/TESTING.md):
//  * Risk appetite saturates (calm raises it with diminishing effect) so that a
//    shock-free run settles at mildly elevated, not maximal, risk-taking.
//  * Banks pay out surplus capital above their target ratio, so the capital ratio
//    is stationary (previously it ratcheted up to ~30% and losses could never bite).
//  * Loan quality (vintage risk appetite) and leverage amplify arrears in a
//    downturn; deregulation raises risk appetite and thins management buffers.

export function initFinance(cal) {
  return {
    capital: cal.bankCapital0, capRatio: 12.5, arrears: 0.9, risk: 0.5, fsi: 18,
    Db: cal.Db0, deposits: cal.deposits0, lossRate: 0, calm: 12, creditFactor: 1, stressSpread: 0,
    insolvency: 100, vintage: 0.5,
  };
}

/** Credit conditions known at the start of the quarter (from last quarter's bank state). */
export function creditConditions(prevF, pol, mode) {
  if (!mode) return { creditFactor: 1, stressSpread: 0 };
  const capGap = Math.max(0, (10.5 + pol.capitalRequirement) - prevF.capRatio);
  let creditFactor = 1 + 0.25 * (prevF.risk - 0.5) - 0.06 * (pol.serviceabilityBuffer - 3) - (pol.dtiLimit ? 0.06 : 0) - 0.18 * capGap + 0.04 * (pol.deregulation || 0);
  if (pol.emergencyLiquidity) creditFactor += 0.04;
  creditFactor = Math.max(0.55, Math.min(1.35, creditFactor));
  let stressSpread = -0.5 * (prevF.risk - 0.5) + 0.02 * Math.max(0, prevF.fsi - 30) + 0.25 * capGap;
  if (pol.emergencyLiquidity) stressSpread *= 0.5;
  return { creditFactor, stressSpread: Math.max(-0.4, Math.min(4, stressSpread)) };
}

export function stepFinance(prevF, ctx, sol, housing, p, pol, mode, cal) {
  const f = { ...prevF };
  const dereg = pol.deregulation || 0;
  const loans = (housing ? housing.Dh : cal.Dh0 * ctx.P / 100) + prevF.Db;
  // business credit grows with nominal investment
  const Db = prevF.Db * (1 + 0.6 * (sol.I / Math.max(1, ctx.prevI) - 1) + ctx.piE / 400 * 0.8);
  const dsr = housing ? housing.dsr : 11;
  const hFall = housing ? Math.max(0, -(Math.log(housing.H / housing.H4[0])) * 100) : 0;
  // loan-book quality: slow-moving average of the risk appetite at which loans were written
  const vintage = (prevF.vintage ?? prevF.risk) + 0.06 * (prevF.risk - (prevF.vintage ?? prevF.risk));
  f.vintage = vintage;
  const leverage = housing ? Math.max(0.5, housing.dti / 185) : 1;
  const fragility = Math.pow(leverage, 2) * (1 + 3.0 * Math.max(0, vintage - 0.5));
  const stress = 0.22 * Math.max(0, sol.u - 4) + 0.35 * Math.max(0, dsr - 11) + 0.06 * hFall + 0.15 * Math.max(0, ctx.businessRate - 8);
  const arrearsTarget = 0.6 + stress * fragility;
  f.arrears = prevF.arrears + 0.35 * (arrearsTarget - prevF.arrears);
  const lgd = 0.30 + 0.025 * hFall;                                       // loss given default rises as collateral falls
  f.lossRate = f.arrears / 100 * lgd * 0.25;                             // quarterly share of loans
  // net interest margin; banks absorb part of any rise in wholesale funding spreads
  const nim = 0.018 / 4 * (1 + 0.15 * (prevF.risk - 0.5)) - 0.3 * Math.max(0, ctx.stressSpreadApplied) / 400;
  // pre-provision profit: margin net of operating costs (cost-to-income ratio ~50%)
  const profit = loans * nim * 0.5 - loans * f.lossRate;
  const rwa = loans * 0.42;
  // deregulated banks run thinner management buffers over the regulatory minimum
  const target = 10.5 + (pol.capitalRequirement || 0) + 2 - 1.0 * Math.max(0, dereg);
  // payout policy: banks retain earnings when below their target ratio and return
  // surplus capital (dividends + buybacks) when above it, so the capital ratio is
  // stationary around target instead of accumulating without limit
  const surplus = prevF.capital - target / 100 * rwa;
  const dividends = Math.max(0, profit) * (prevF.capRatio > target ? 0.9 : 0.25) + Math.max(0, surplus) * 0.05;
  const capital = prevF.capital + profit - dividends;
  // government recapitalisation (if policy flag set by player) handled in model
  f.capital = Math.max(0.01 * rwa, capital);
  f.capRatio = f.capital / rwa * 100;
  // Minsky: calm periods breed risk-taking (with diminishing effect)
  const calmQuarter = f.arrears < 1.2 && hFall < 2 && sol.u < 6;
  f.calm = calmQuarter ? prevF.calm + 1 : Math.max(0, prevF.calm - 4);
  const riskTarget = Math.min(0.95, 0.32 + 0.33 * (1 - Math.exp(-f.calm / 24)) + 0.15 * Math.max(0, dereg) + 0.05 * Math.min(0, dereg))
    - 0.08 * Math.max(0, f.arrears - 1.5);
  f.risk = prevF.risk + (mode === 'full' ? 0.08 : 0.04) * (riskTarget - prevF.risk);
  f.Db = Db;
  f.deposits = prevF.deposits + (loans - (prevF.loans ?? loans)) * 0.92 + ctx.deficitNom * 0.25;
  f.loans = loans;
  const creditGrowth = prevF.loans ? (loans / prevF.loans - 1) * 400 : 6;
  f.creditGrowth = creditGrowth;
  // financial stress index (0-100)
  // (convex in arrears: once bad loans are widespread, counterparty fears and fire sales compound)
  const fsi = 10 + 9 * Math.max(0, f.arrears - 0.8) + 2.5 * Math.pow(Math.max(0, f.arrears - 2.5), 2) + 6 * Math.max(0, 12 - f.capRatio) + 1.2 * hFall + 2.5 * Math.max(0, ctx.stressSpreadApplied) + 0.4 * Math.max(0, creditGrowth - 9);
  f.fsi = Math.max(0, Math.min(100, 0.5 * prevF.fsi + 0.5 * fsi));
  f.insolvency = prevF.insolvency * 0.7 + 0.3 * (100 + 12 * Math.max(0, -ctx.gapLevel) + 6 * Math.max(0, ctx.businessRate - 7) + 8 * Math.max(0, f.fsi - 30) / 10);
  return f;
}
