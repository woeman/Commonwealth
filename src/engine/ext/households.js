// Heterogeneous households extension (Commonwealth: profile.heterogeneity).
//
// Twenty income-quantile bins, each split by housing tenure (renter / mortgagor / outright
// owner), giving 60 weighted household cells. Bins carry multidimensional attributes:
// age (retiree and student shares), earners, earnings per worker, unemployment exposure,
// tenure, investor-property ownership, household size, deposits, debt, housing and
// financial wealth, and a marginal propensity to consume that falls with income.
//
// Every quarter the national income flows that make up real household disposable income
// (state.Yd) are allocated to bins:
//   wages (state.d.W)                  by earners × earnings × (1 − bin unemployment)
//   income tax on wages                by the progressive bracket schedule (tax.js taxSchedule)
//   distributed profits (net)          by financial-wealth shares, plus deposit interest
//                                      received and minus mortgage interest paid
//   tax on distributed profits         progressive, as above
//   transfers                          unemployment benefits to the unemployed, UBI per adult,
//                                      pensions and family payments by eligibility weights
//   indirect taxes                     in proportion to consumption
//   land / wealth / inheritance taxes  by net wealth
// so the bins sum to state.Yd exactly (the residual is reported). Consumption is allocated
// by MPC × income and rescaled to state.C; saving accumulates into each bin's financial
// wealth, so wealth concentration evolves endogenously (with life-cycle mean reversion).
//
// SYNTHETIC CALIBRATION: bin attributes are stylised to give an income Gini near 0.32 and
// a relative poverty rate near 12%, broadly resembling published Australian estimates.

import { taxSchedule } from '../tax.js';

const NB = 20;
const TEN = ['renter', 'mortgagor', 'outright'];
const NT = 3;
const NC = NB * NT;

// ---------------------------------------------------------------------------- bin attributes
function invNorm(p) {
  // Beasley-Springer-Moro style rational approximation (adequate for bin centres)
  const a = [2.50662823884, -18.61500062529, 41.39119773534, -25.44106049637];
  const b = [-8.4736109309, 23.08336743743, -21.06224101826, 3.13082909833];
  const c = [0.3374754822726147, 0.9761690190917186, 0.1607979714918209, 0.0276438810333863, 0.0038405729373609, 0.0003951896511919, 0.0000321767881768, 0.0000002888167364, 0.0000003960315187];
  const y = p - 0.5;
  if (Math.abs(y) < 0.42) {
    const r = y * y;
    return y * (((a[3] * r + a[2]) * r + a[1]) * r + a[0]) / ((((b[3] * r + b[2]) * r + b[1]) * r + b[0]) * r + 1);
  }
  let r = p > 0.5 ? 1 - p : p;
  r = Math.log(-Math.log(r));
  let x = c[0] + r * (c[1] + r * (c[2] + r * (c[3] + r * (c[4] + r * (c[5] + r * (c[6] + r * (c[7] + r * c[8])))))));
  return p < 0.5 ? -x : x;
}

const BIN = [];
for (let q = 0; q < NB; q++) {
  const x = (q + 0.5) / NB, z = invNorm(x);
  const retiree = 0.58 * Math.exp(-Math.pow((x - 0.18) / 0.17, 2)) + 0.04;
  const student = 0.28 * Math.exp(-x / 0.07);
  const earners = (1 - retiree) * (0.35 + 1.55 * Math.pow(x, 0.7)) * (1 - 0.5 * student) + retiree * 0.08;
  const wageRel = Math.exp(0.42 * z) * (0.55 + 0.45 * Math.pow(x, 0.25));
  const uExp = 2.8 * Math.exp(-2.8 * x) + 0.3;
  let renter = 0.2 + 0.42 * Math.pow(1 - x, 2) - 0.16 * retiree + 0.25 * student;
  let mortgagor = (1 - retiree) * (0.08 + 0.48 * Math.pow(x, 0.6)) * (1 - student);
  renter = Math.max(0.08, renter); mortgagor = Math.max(0.03, mortgagor);
  const outright = Math.max(0.05, 1 - renter - mortgagor);
  const tsum = renter + mortgagor + outright;
  const investor = 0.02 + 0.42 * x * x + 0.08 * retiree;
  const hhSize = 1.55 + 1.45 * x - 0.45 * retiree - 0.2 * student;
  const capW = 0.15 + 1.1 * retiree + 13 * Math.pow(x, 4.5);
  const trW = 1.25 * retiree * (1 - 0.85 * x) + 0.7 * (1 - retiree) * Math.exp(-2.6 * x) * (hhSize / 2.4) + 0.02;
  const home = 0.45 + 2.1 * x;                     // owner-occupied home value (relative)
  const depRel = 0.25 + 1.6 * retiree + 3.2 * x * x;
  const mpc = Math.min(0.97, 0.95 - 0.5 * Math.pow(x, 0.8) + 0.04 * student);
  BIN.push({ q, x, z, retiree, student, earners, wageRel, uExp, tenure: [renter / tsum, mortgagor / tsum, outright / tsum], investor, hhSize, capW, trW, home, depRel, mpc });
}
// normalisations
{
  const lfw = BIN.reduce((a, b) => a + b.earners, 0);
  const uMean = BIN.reduce((a, b) => a + b.earners * b.uExp, 0) / lfw;
  const wMean = BIN.reduce((a, b) => a + b.earners * b.wageRel, 0) / lfw;
  for (const b of BIN) { b.uExp /= uMean; b.wageRel /= wMean; }
}
const capBase = (() => { const t = BIN.reduce((a, b) => a + b.capW, 0); return BIN.map((b) => b.capW / t); })();
// tenure multipliers within a bin
const DEP_MULT = [0.4, 0.8, 1.7];
const FIN_MULT = [0.3, 0.8, 1.5];
const DEBT_MULT = [0.0, 1.0, 0.12];               // owner-occupier mortgages + a little investor debt
const HOME_MULT = [0.0, 1.0, 1.0];

export const HOUSEHOLD_BINS = BIN;
export const TENURES = TEN;

// ---------------------------------------------------------------------------- helpers
const Phi = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
function erf(x) {
  const s = x < 0 ? -1 : 1; x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
}

/** Gini and Lorenz curve from (value, weight) pairs. */
export function giniLorenz(vals, wts, points = 21) {
  const n = vals.length;
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => vals[a] - vals[b]);
  let W = 0, T = 0;
  for (let i = 0; i < n; i++) { W += wts[i]; T += Math.max(0, vals[i]) * wts[i]; }
  const cumP = [0], cumL = [0];
  let cp = 0, cl = 0, g = 0;
  for (const i of idx) {
    const pw = wts[i] / W, lv = Math.max(0, vals[i]) * wts[i] / T;
    g += pw * (2 * cl + lv);
    cp += pw; cl += lv;
    cumP.push(cp); cumL.push(cl);
  }
  const lorenz = [];
  let k = 0;
  for (let j = 0; j < points; j++) {
    const pp = j / (points - 1);
    while (k < cumP.length - 2 && cumP[k + 1] < pp) k++;
    const f = (pp - cumP[k]) / Math.max(1e-12, cumP[k + 1] - cumP[k]);
    lorenz.push(Math.min(1, Math.max(0, cumL[k] + f * (cumL[k + 1] - cumL[k]))));
  }
  return { gini: 1 - g, lorenz };
}

const SIG_W = 0.28;   // within-cell dispersion of equivalised income (log s.d.), for poverty / median
function mixCdf(v, vals, wts, W) {
  let s = 0;
  for (let i = 0; i < vals.length; i++) s += wts[i] * Phi((Math.log(v) - Math.log(Math.max(1, vals[i]))) / SIG_W);
  return s / W;
}

function rateAt(sched, y) {
  const b = sched.bins;
  if (y <= b[0].y) return b[0].rate * Math.max(0, y / b[0].y);
  for (let i = 0; i < b.length - 1; i++) {
    if (y < b[i + 1].y) { const f = (y - b[i].y) / (b[i + 1].y - b[i].y); return b[i].rate + f * (b[i + 1].rate - b[i].rate); }
  }
  return b[b.length - 1].rate;
}

const GROUPS = [
  ['renters', 'Renters'], ['mortgagors', 'Mortgage holders'], ['outright', 'Outright owners'], ['retirees', 'Retirees'],
  ['investors', 'Property investors'], ['low', 'Low income (bottom 40%)'], ['middle', 'Middle income (middle 40%)'],
  ['high', 'High income (top 20%)'], ['students', 'Students'], ['unemployed', 'Unemployed households'],
];

// cell weight vectors for each group (shares of each cell's households that belong to the group)
const GROUP_W = {};
for (const [g] of GROUPS) {
  const w = new Array(NC).fill(0);
  for (let q = 0; q < NB; q++) {
    const b = BIN[q];
    for (let k = 0; k < NT; k++) {
      const c = q * NT + k;
      if (g === 'renters') w[c] = k === 0 ? 1 : 0;
      else if (g === 'mortgagors') w[c] = k === 1 ? 1 : 0;
      else if (g === 'outright') w[c] = k === 2 ? 1 : 0;
      else if (g === 'retirees') w[c] = Math.min(1, b.retiree * (k === 2 ? 1.6 : k === 1 ? 0.35 : 0.7));
      else if (g === 'investors') w[c] = k === 0 ? 0 : Math.min(1, b.investor / (1 - b.tenure[0]));
      else if (g === 'low') w[c] = q < 8 ? 1 : 0;
      else if (g === 'middle') w[c] = q >= 8 && q < 16 ? 1 : 0;
      else if (g === 'high') w[c] = q >= 16 ? 1 : 0;
      else if (g === 'students') w[c] = Math.min(1, b.student * (k === 0 ? 2.2 : 0.4));
    }
  }
  GROUP_W[g] = w;
}

// ---------------------------------------------------------------------------- main
function finalizeHouseholds(sim, prev, c, s) {
  const p = sim.p, cal = sim.cal, d = s.d;
  if (!d) return;
  const H0 = prev.households;
  const Pd = s.P / 100;
  const u = s.u;
  const pol = c.pol || sim.policy;

  // ---- national flows (real $bn per quarter), exactly as in the model's Yd identity
  const W = d.W, GDI = d.Pi + d.W;
  const tInc = c.tInc;
  const Kd = p.payout * (d.Pi - d.Tco - cal.stateTaxBiz * GDI);
  const wageTax = tInc * W, capTax = 0.5 * tInc * Kd;
  const ub = d.ub, ubi = c.ubiReal || 0, trOther = d.TR - ub - ubi;
  const indirect = (c.otherTaxRate + cal.stateTaxHH) * GDI;
  const lump = c.lumpTaxes || 0;
  const Dh = (s.housing?.Dh ?? cal.Dh0) / Pd;
  const MI = Dh * s.mortgage / 100 / 4;
  const depH = 0.5 * (s.finance?.deposits ?? cal.deposits0) / Pd;
  const DI = depH * (s.depositRate ?? Math.max(0, s.cash - 1)) / 100 / 4;
  const HW = (s.housing?.housingWealth ?? cal.HW0) / Pd;
  const calib = H0?.calib || { Kd0: Kd, mpc0: null };
  const scaleY = s.Ystar / cal.Y0;
  const FW = 0.55 * cal.HW0 * scaleY * Math.pow(Math.max(0.2, Kd / (calib.Kd0 * scaleY)), 0.7);   // super & equities, real $bn

  // ---- tax schedule for progressivity
  const sched = taxSchedule(pol, s.wageIndex ?? 1);
  const meanY = sched.bins.reduce((a, b) => a + b.y, 0) / sched.bins.length;

  // ---- per-bin quantities
  const capSh = H0?.capShare || capBase;
  const nHH = s.pop * 1e6 / p.hhSize;                 // households
  const ww = new Array(NB), uq = new Array(NB), unempW = new Array(NB), rate = new Array(NB);
  const tw = new Array(NB), adults = new Array(NB), dw = new Array(NB), debtW = new Array(NB), homeW = new Array(NB);
  let sww = 0, sun = 0, stw = 0, sad = 0, sdw = 0, sdebt = 0, shome = 0;
  for (let q = 0; q < NB; q++) {
    const b = BIN[q];
    uq[q] = Math.min(60, u * b.uExp);
    ww[q] = b.earners * b.wageRel * (1 - uq[q] / 100); sww += ww[q];
    unempW[q] = b.earners * uq[q] / 100; sun += unempW[q];
    rate[q] = rateAt(sched, meanY * b.wageRel);
    tw[q] = b.trW; stw += tw[q];
    adults[q] = Math.max(1, b.hhSize - 0.6 * b.x); sad += adults[q];
    let dq = 0, de = 0, ho = 0;
    for (let k = 0; k < NT; k++) { dq += b.tenure[k] * DEP_MULT[k]; de += b.tenure[k] * DEBT_MULT[k]; ho += b.tenure[k] * HOME_MULT[k]; }
    dw[q] = b.depRel * dq; sdw += dw[q];
    debtW[q] = b.home * (de + 0.45 * b.investor); sdebt += debtW[q];
    homeW[q] = b.home * (ho + 0.6 * b.investor); shome += homeW[q];
  }
  const wage = new Array(NB), wTax = new Array(NB), cap = new Array(NB), cTax = new Array(NB), tr = new Array(NB);
  const ind = new Array(NB), lmp = new Array(NB), yd = new Array(NB), mi = new Array(NB), di = new Array(NB);
  const hw = new Array(NB), fin = new Array(NB), dep = new Array(NB), debt = new Array(NB), nw = new Array(NB);
  let swt = 0, sct = 0;
  const capPool = Kd + MI - DI;
  for (let q = 0; q < NB; q++) {
    wage[q] = W * ww[q] / sww;
    swt += wage[q] * rate[q];
    mi[q] = MI * debtW[q] / sdebt; di[q] = DI * dw[q] / sdw;
    cap[q] = capPool * capSh[q] + di[q] - mi[q];
    sct += Math.max(0, cap[q]) * rate[q];
    tr[q] = ub * unempW[q] / sun + ubi * adults[q] / sad + trOther * tw[q] / stw;
    hw[q] = HW * homeW[q] / shome; dep[q] = depH * dw[q] / sdw; debt[q] = Dh * debtW[q] / sdebt;
    fin[q] = FW * capSh[q];
    nw[q] = hw[q] + dep[q] + fin[q] - debt[q];
  }
  // consumption base for indirect taxes and wealth base for lump-sum taxes
  let scb = 0, swb = 0;
  const cb = new Array(NB), wb = new Array(NB);
  for (let q = 0; q < NB; q++) {
    cb[q] = BIN[q].mpc * Math.max(0, wage[q] + cap[q] + tr[q]); scb += cb[q];
    wb[q] = Math.pow(Math.max(0, nw[q]), 1.25); swb += wb[q];
  }
  let sumYd = 0, smY = 0;
  for (let q = 0; q < NB; q++) {
    wTax[q] = swt > 0 ? wageTax * wage[q] * rate[q] / swt : 0;
    cTax[q] = sct > 0 ? capTax * Math.max(0, cap[q]) * rate[q] / sct : 0;
    ind[q] = indirect * cb[q] / scb;
    lmp[q] = swb > 0 ? lump * wb[q] / swb : 0;
    yd[q] = wage[q] - wTax[q] + cap[q] - cTax[q] + tr[q] - ind[q] - lmp[q];
    sumYd += yd[q]; smY += BIN[q].mpc * Math.max(0, yd[q]);
  }
  const residual = (sumYd - s.Yd) / Math.max(1e-9, Math.abs(s.Yd));

  // ---- consumption (reconciles to state.C) and saving
  const cons = yd.map((y, q) => s.C * BIN[q].mpc * Math.max(0, y) / smY);
  const saving = yd.map((y, q) => y - cons[q]);

  // ---- endogenous wealth concentration: saving feeds financial wealth; life-cycle reversion
  const finNext = new Array(NB);
  let sfn = 0;
  for (let q = 0; q < NB; q++) { finNext[q] = Math.max(0.3 * FW * capBase[q], fin[q] + 0.2 * saving[q]); sfn += finNext[q]; }
  const capShare = finNext.map((x, q) => 0.97 * x / sfn + 0.03 * capBase[q]);

  // ---- distribution-driven MPC shift (only the wealth-concentration channel, which the
  //      national model does not otherwise contain): average MPC with the current capital
  //      income distribution minus average MPC with the baseline distribution.
  let mA = 0, mB = 0, yA = 0, yB = 0;
  for (let q = 0; q < NB; q++) {
    const yb = yd[q] - cap[q] + (capPool * capBase[q] + di[q] - mi[q]);
    mA += BIN[q].mpc * yd[q]; yA += yd[q];
    mB += BIN[q].mpc * yb; yB += yb;
  }
  s.hhMpcShift = Math.max(-0.006, Math.min(0.006, 0.5 * (mA / yA - mB / yB)));

  // ---- cells: bin × tenure
  const cellN = new Array(NC), cellYd = new Array(NC), cellEq = new Array(NC), cellPers = new Array(NC), cellNW = new Array(NC);
  const cellDebt = new Array(NC), cellMI = new Array(NC), cellStress = new Array(NC), cellMpc = new Array(NC), cellC = new Array(NC);
  const rentBase = 31000 * (s.housing?.R ?? 100) / 100;     // average annual rent, $ nominal (synthetic)
  // stress thresholds are calibrated relative to the starting distribution (synthetic)
  const thr = calib.thr || (calib.thr = { dsr: null, rent: null });
  const dsrs = [], burdens = [];
  const cellKind = new Array(NC), cellRatio = new Array(NC), cellU = new Array(NC);
  for (let q = 0; q < NB; q++) {
    const b = BIN[q], nq = nHH / NB;
    let dq = 0, de = 0, fq = 0, ho = 0;
    for (let k = 0; k < NT; k++) { dq += b.tenure[k] * DEP_MULT[k]; de += b.tenure[k] * DEBT_MULT[k]; fq += b.tenure[k] * FIN_MULT[k]; ho += b.tenure[k] * HOME_MULT[k]; }
    const base = (yd[q] + mi[q] - di[q]) / nq;          // per-household before interest flows
    for (let k = 0; k < NT; k++) {
      const ci = q * NT + k;
      const n = nq * b.tenure[k];
      const dShare = DEP_MULT[k] / dq, deShare = de > 0 ? DEBT_MULT[k] / de : 0;
      const ydh = base + di[q] / nq * dShare - mi[q] / nq * deShare;  // real $bn per household per quarter
      cellN[ci] = n;
      cellYd[ci] = ydh;
      cellPers[ci] = n * b.hhSize;
      const nomAnnual = ydh * Pd * 4 * 1e9;
      cellEq[ci] = nomAnnual / Math.sqrt(b.hhSize);
      const homeV = ho > 0 ? hw[q] / nq * HOME_MULT[k] / ho : 0;
      cellDebt[ci] = debt[q] / nq * deShare;
      cellNW[ci] = homeV + dep[q] / nq * dShare + fin[q] / nq * FIN_MULT[k] / fq - cellDebt[ci];
      cellMI[ci] = mi[q] / nq * deShare;
      cellMpc[ci] = b.mpc;
      cellC[ci] = cons[q] / nq * (ydh / Math.max(1e-12, yd[q] / nq));
      // financial stress inputs: mortgage debt-service ratio, rent burden
      cellKind[ci] = k; cellU[ci] = uq[q];
      if (k === 1) { cellRatio[ci] = cellMI[ci] * 1.6 / Math.max(1e-12, ydh + cellMI[ci]); dsrs.push([cellRatio[ci], n]); }
      else if (k === 0) { cellRatio[ci] = rentBase * (0.7 + 0.6 * b.x) / Math.max(1, nomAnnual); burdens.push([cellRatio[ci], n]); }
      else cellRatio[ci] = 0;
    }
  }

  if (thr.dsr === null) {
    const avg = (arr) => { let a = 0, w = 0; for (const [v, n] of arr) { a += v * n; w += n; } return a / w; };
    thr.dsr = avg(dsrs); thr.rent = avg(burdens);
  }
  for (let ci = 0; ci < NC; ci++) {
    const k = cellKind[ci], r = cellRatio[ci];
    let stress = 0.03;
    if (k === 1) stress = 1 / (1 + Math.exp(-(r - thr.dsr * 1.3) / (thr.dsr * 0.15)));
    else if (k === 0) stress = 1 / (1 + Math.exp(-(r - thr.rent * 1.15) / (thr.rent * 0.15)));
    cellStress[ci] = Math.min(1, stress + 0.6 * cellU[ci] / 100);
  }

  // ---- distribution statistics
  const inc = giniLorenz(cellEq, cellPers);
  const wl = giniLorenz(cellNW, cellN, 11);
  let Wp = 0; for (let i = 0; i < NC; i++) Wp += cellPers[i];
  let lo = 1000, hi = 1e7;
  for (let it = 0; it < 40; it++) { const mid = Math.sqrt(lo * hi); if (mixCdf(mid, cellEq, cellPers, Wp) < 0.5) lo = mid; else hi = mid; }
  const median = Math.sqrt(lo * hi);
  const poverty = mixCdf(0.5 * median, cellEq, cellPers, Wp) * 100;
  const top10 = (1 - inc.lorenz[18]) * 100;           // lorenz has 21 points: index 18 = 90th percentile
  const bottom40 = inc.lorenz[8] * 100;
  const palma = top10 / Math.max(1e-9, bottom40);

  // ---- group aggregates
  const groups = {};
  const ydPerHHnat = s.Yd / nHH;
  for (const [g, label] of GROUPS) {
    let n = 0, y = 0, w = 0, dbt = 0, mpc = 0, st = 0, cc = 0, miS = 0;
    if (g === 'unemployed') {
      for (let q = 0; q < NB; q++) {
        const b = BIN[q], nq = nHH / NB;
        const share = Math.min(0.9, b.earners * uq[q] / 100);
        const nn = nq * share;
        const emp = b.earners * (1 - uq[q] / 100) * nq;
        const netWagePer = emp > 0 ? (wage[q] - wTax[q]) / emp : 0;
        const unemployedPersons = b.earners * uq[q] / 100 * nq;
        const ubPerPerson = unemployedPersons > 0 ? ub * unempW[q] / sun / unemployedPersons : 0;
        const yh = Math.max(0, yd[q] / nq - netWagePer + ubPerPerson);
        n += nn; y += nn * yh; w += nn * nw[q] / nq; dbt += nn * debt[q] / nq; mpc += nn * Math.min(0.99, b.mpc + 0.05);
        st += nn * Math.min(1, 0.35 + 0.6 * uq[q] / 100); cc += nn * yh * Math.min(1, b.mpc + 0.05); miS += nn * mi[q] / nq;
      }
    } else {
      const gw = GROUP_W[g];
      for (let i = 0; i < NC; i++) {
        const nn = cellN[i] * gw[i];
        if (!nn) continue;
        n += nn; y += nn * cellYd[i]; w += nn * cellNW[i]; dbt += nn * cellDebt[i]; mpc += nn * cellMpc[i]; st += nn * cellStress[i]; cc += nn * cellC[i]; miS += nn * cellMI[i];
      }
    }
    const ydReal = n > 0 ? y / n : 0;
    const old = H0?.groups?.[g];
    const hist = old?.hist ? [...old.hist.slice(-3), ydReal] : [ydReal, ydReal, ydReal, ydReal];
    groups[g] = {
      label, share: n / nHH * 100, households: n / 1e6,
      incomePerHH: ydReal * Pd * 4 * 1e9,                       // $ nominal per year
      realIncomePerHH: ydReal * 4 * 1e9,                        // $ (start-of-game prices) per year
      incomeRel: ydReal / ydPerHHnat,
      incomeGrowth: old?.hist?.length >= 4 && old.hist[0] > 0 ? (ydReal / old.hist[0] - 1) * 100 : 0,
      wealthPerHH: n > 0 ? w / n * Pd * 1e9 : 0, debtPerHH: n > 0 ? dbt / n * Pd * 1e9 : 0,
      interestBurden: y > 0 ? miS / (y + miS) * 100 : 0,
      mpc: n > 0 ? mpc / n : 0, stress: n > 0 ? st / n * 100 : 0,
      consumptionPerHH: n > 0 ? cc / n * Pd * 4 * 1e9 : 0,
      hist,
    };
  }

  // ---- bin summary (compact, for charts)
  const bins = BIN.map((b, q) => ({
    q, yd: yd[q] * 4, ydPerHH: yd[q] / (nHH / NB) * Pd * 4 * 1e9, wage: wage[q] * 4, capital: cap[q] * 4, transfers: tr[q] * 4,
    taxes: (wTax[q] + cTax[q] + ind[q] + lmp[q]) * 4, consumption: cons[q] * 4, saving: saving[q] * 4,
    netWorthPerHH: nw[q] / (nHH / NB) * Pd * 1e9, u: uq[q], mpc: b.mpc, tenure: b.tenure,
  }));

  if (!calib.mpc0) calib.mpc0 = mA / yA;
  s.households = {
    bins, groups, capShare, calib,
    gini: inc.gini, wealthGini: wl.gini, poverty, top10, bottom40, palma, lorenz: inc.lorenz, wealthLorenz: wl.lorenz,
    medianEqIncome: median, avgMpc: mA / yA, residual,
    flows: { wages: W * 4, wageTax: wageTax * 4, distributedProfits: Kd * 4, capitalTax: capTax * 4, mortgageInterest: MI * 4, depositInterest: DI * 4, transfers: d.TR * 4, indirectTax: indirect * 4, wealthTaxes: lump * 4, disposable: s.Yd * 4 },
    synthetic: true,
  };
  const I = s.ind;
  I.gini = inc.gini;
  I.wealthGini = wl.gini;
  I.poverty = poverty;
  I.top10share = top10;
  I.bottom40share = bottom40;
  I.palma = palma;
  I.mortgagorStress = groups.mortgagors.stress;
  I.renterStress = groups.renters.stress;
  I.householdResidual = residual;
}

export const householdsExtension = {
  id: 'households',
  when: (profile) => !!profile.heterogeneity,
  finalize(sim, prev, ctx, state) { finalizeHouseholds(sim, prev, ctx, state); },
};

export const HOUSEHOLD_GROUPS = GROUPS.map(([id, label]) => ({ id, label }));
