// Regions & industries extension (Commonwealth: profile.regions).
//
// Each quarter, after the national accounts are final, this layer
//   1. attributes national value added to the 19 ANZSIC divisions using each division's
//      final-demand composition (C, Ibus, Idw, G, X), sector shocks (env.sectors), energy
//      costs, financing costs and commodity / services-export conditions, then normalises
//      so industry value added sums to national real GDP (state.Y) exactly;
//   2. allocates industry employment so it sums to national employment (state.emp);
//   3. distributes industry output and jobs across the eight states and territories using
//      the RAS-balanced location matrices, adjusted for regional shocks (env.regions) and
//      for population shifts, with columns re-normalised so national totals hold exactly;
//   4. derives state labour forces (calibrated to state unemployment offsets), state
//      unemployment, population (natural increase + overseas migration + interstate
//      migration responding to unemployment and housing-cost differentials) and state
//      dwelling price indices.
// Nothing here changes a national aggregate: everything is a decomposition of one.

import { INDUSTRIES, INDUSTRY_IDS } from '../../data/industries.js';
import { STATES, STATE_IDS, LOCATION_GVA, LOCATION_EMP } from '../../data/states.js';

const NI = INDUSTRIES.length, NS = STATES.length;
const MIGR_K = 0.002;            // interstate migration: share of population per quarter per unit of attractiveness
const DEMAND_KEYS = ['C', 'Ibus', 'Idw', 'G', 'X'];
const IDX = Object.fromEntries(INDUSTRY_IDS.map((id, j) => [id, j]));

const push4 = (arr, v) => { const a = arr ? arr.slice(-3) : [v, v, v]; while (a.length < 3) a.unshift(v); a.push(v); return a; };
const yoy4 = (arr, now) => (arr && arr.length >= 4 && arr[0] > 0 ? (now / arr[0] - 1) * 100 : 0);

function initCalib(sim, state) {
  const p = sim.p;
  const base = { C: p.shares.C, Ibus: sim.cal.ibus, Idw: sim.cal.idwShare, G: state.gShare ?? 0.24, X: p.shares.X };
  return {
    base,
    energy0: state.energy || 1,
    business0: sim.cal.neutralCash + p.spreadBusiness,
    lfBase: null, amenity: null, wealthW: null,
  };
}

function industryBlock(sim, prev, ctx, s, R, calib) {
  const env = ctx.env || {};
  const sectors = env.sectors || {};
  const Y = s.Y;
  const dem = { C: s.C, Ibus: s.Ibus, Idw: s.Idw, G: s.G, X: s.X };
  const ratio = {};
  for (const k of DEMAND_KEYS) ratio[k] = Math.max(0.05, dem[k] / Y / calib.base[k]);
  const lnEnergy = Math.log(Math.max(0.2, (s.energy || 1) / calib.energy0));
  const finCost = ((s.businessRate ?? calib.business0) - calib.business0) / 100;
  const cmdRel = Math.log(Math.max(0.2, (env.commodityDemand ?? 1) / (env.worldDemand ?? 1)));
  const svcX = Math.log(Math.max(0.1, env.servicesX ?? 1));
  const tariff = ctx.pol?.tariff || 0;
  const w = new Array(NI);
  let wsum = 0;
  for (let j = 0; j < NI; j++) {
    const ind = INDUSTRIES[j];
    let di = 0;
    for (const k of DEMAND_KEYS) di += ind.fd[k] * ratio[k];
    let f = di * (1 + (sectors[ind.id] || 0));
    f *= Math.exp(-0.6 * ind.energyIntensity * lnEnergy - 1.5 * ind.interestSensitivity * finCost);
    if (ind.id === 'MIN') f *= Math.exp(0.5 * cmdRel);
    if (ind.id === 'EDU') f *= Math.exp(0.15 * svcX);
    if (ind.id === 'ACC' || ind.id === 'ART') f *= Math.exp(0.12 * svcX);
    if (ind.id === 'MAN') f *= 1 + 0.004 * tariff;
    w[j] = ind.gva * Math.max(0.02, f);
    wsum += w[j];
  }
  const va = w.map((x) => x / wsum * Y);
  // industry relative prices (for current-price shares)
  const cp = env.commodityPrice ?? 1, en = s.energy || 1;
  const price = INDUSTRIES.map((ind) => (ind.id === 'MIN' ? Math.pow(cp, 0.85) : ind.id === 'AGR' ? Math.pow(cp, 0.3) : ind.id === 'EGW' ? Math.pow(en, 0.5) : 1));
  let nomTot = 0; for (let j = 0; j < NI; j++) nomTot += va[j] * price[j];
  // employment: labour demand follows output with elasticity < 1 and partial adjustment
  const prevEmpSh = R?.empShare;
  const eT = new Array(NI);
  let esum = 0;
  for (let j = 0; j < NI; j++) {
    const ind = INDUSTRIES[j];
    const target = ind.emp * Math.pow(va[j] / (ind.gva * Y), 0.65);
    eT[j] = prevEmpSh ? prevEmpSh[j] + 0.35 * (target - prevEmpSh[j]) : target;
    esum += eT[j];
  }
  const empShare = eT.map((x) => x / esum);
  const empI = empShare.map((x) => x * s.emp);
  return { va, price, nomTot, empShare, empI };
}

function finalizeRegions(sim, prev, ctx, s) {
  const R = prev.regions;
  const calib = R?.calib || initCalib(sim, s);
  const env = ctx.env || {};
  const regShock = env.regions || {};
  const Y = s.Y;

  // ---------------- industries
  const ib = industryBlock(sim, prev, ctx, s, R, calib);
  const industries = {};
  for (let j = 0; j < NI; j++) {
    const ind = INDUSTRIES[j], id = ind.id;
    const old = R?.industries?.[id];
    const va4 = push4(old?.va4, ib.va[j]);
    industries[id] = {
      va: ib.va[j] * 4, share: ib.va[j] / Y * 100, nomShare: ib.va[j] * ib.price[j] / ib.nomTot * 100,
      emp: ib.empI[j], empShare: ib.empShare[j] * 100,
      productivity: ib.va[j] * 4e9 / Math.max(1e-6, ib.empI[j] * 1e6) / 1000,      // $k real per worker
      utilisation: ib.va[j] / (ind.gva * Y) * 100,
      growth: yoy4(old?.va4, ib.va[j]), shock: (env.sectors?.[id] || 0) * 100,
      va4,
    };
  }

  // ---------------- population (needs last quarter's state detail)
  const popPrev = R ? STATE_IDS.map((id) => R.states[id].pop) : STATES.map((st) => st.popShare * (prev.pop ?? s.pop));
  const prevPopTot = popPrev.reduce((a, b) => a + b, 0);
  const dN = s.pop - prevPopTot;
  const nomQ = ctx.nomQ ?? 0;
  const natural = dN - nomQ;
  // attractiveness from last quarter's conditions
  const uPrevNat = prev.u ?? s.u;
  const raw = STATES.map((st, k) => {
    const old = R?.states[st.id];
    const uGap = old ? old.u - uPrevNat : st.uOffset;
    const hc = old ? old.housingCostRel : st.housingRel;
    return -0.25 * uGap - 0.6 * Math.log(hc / st.wageRel);
  });
  let amenity = calib.amenity;
  if (!amenity) {
    amenity = STATES.map((st, k) => st.netInterstate / 1000 / 4 / (MIGR_K * popPrev[k]) - raw[k]);
    calib.amenity = amenity;
  }
  const att = raw.map((x, k) => x + amenity[k]);
  const attMean = att.reduce((a, x, k) => a + x * popPrev[k], 0) / prevPopTot;
  const inter = att.map((x, k) => MIGR_K * popPrev[k] * (x - attMean));
  const popNew = popPrev.map((x, k) => Math.max(0.01, x + natural * x / prevPopTot + nomQ * STATES[k].nomShare + inter[k]));
  const popSum = popNew.reduce((a, b) => a + b, 0);
  for (let k = 0; k < NS; k++) popNew[k] *= s.pop / popSum;
  const popShare = popNew.map((x) => x / s.pop);

  // ---------------- state GSP and employment (columns re-normalised so industry totals hold)
  // jobs and output follow population over time (popRel); regional shocks hit output more than jobs
  const popRel = popShare.map((x, k) => x / (calib.popShare0 ? calib.popShare0[k] : x));
  if (!calib.popShare0) calib.popShare0 = popShare.slice();
  const factor = STATES.map((st, k) => (1 + (regShock[st.id] || 0)) * Math.pow(popRel[k], 0.85));
  const efactor = STATES.map((st, k) => Math.pow(1 + (regShock[st.id] || 0), 0.8) * popRel[k]);
  const gsp = new Array(NS).fill(0), empS = new Array(NS).fill(0);
  const vaS = STATES.map(() => new Array(NI));
  for (let j = 0; j < NI; j++) {
    let cs = 0, ce = 0;
    for (let k = 0; k < NS; k++) { cs += LOCATION_GVA[k][j] * factor[k]; ce += LOCATION_EMP[k][j] * efactor[k]; }
    for (let k = 0; k < NS; k++) {
      const v = ib.va[j] * LOCATION_GVA[k][j] * factor[k] / cs;
      vaS[k][j] = v; gsp[k] += v;
      empS[k] += ib.empI[j] * LOCATION_EMP[k][j] * efactor[k] / ce;
    }
  }

  // ---------------- labour force: calibrated once so state unemployment starts at u + offset
  let lfBase = calib.lfBase;
  if (!lfBase) {
    let kappa = 0;
    const offs = STATES.map((st) => st.uOffset);
    for (let it = 0; it < 40; it++) {
      let f = 0, df = 0;
      for (let k = 0; k < NS; k++) {
        const den = 1 - (s.u + offs[k] + kappa) / 100;
        f += empS[k] / den; df += empS[k] / (den * den) / 100;
      }
      const err = f - s.LF;
      if (Math.abs(err) < 1e-12 * s.LF) break;
      kappa -= err / df;
    }
    lfBase = STATES.map((st, k) => (empS[k] / (1 - (s.u + offs[k] + kappa) / 100)) / s.LF / popShare[k]);
    calib.lfBase = lfBase;
  }
  const lfRaw = lfBase.map((b, k) => b * popShare[k]);
  const lfTot = lfRaw.reduce((a, b) => a + b, 0);
  const lf = lfRaw.map((x) => x / lfTot * s.LF);

  // ---------------- housing: relative state price indices
  const H = s.housing?.H ?? 100, Rn = s.housing?.R ?? 100;
  if (!calib.wealthW) {
    const ww = STATES.map((st) => st.popShare * st.housingRel);
    const t = ww.reduce((a, b) => a + b, 0);
    calib.wealthW = ww.map((x) => x / t);
  }
  const gNat = Y / (prev.Y || Y) - 1;
  const popGNat = s.pop / prevPopTot - 1;
  const relRaw = STATES.map((st, k) => {
    const old = R?.states[st.id];
    const rel = old?.priceRel ?? 1;
    const gS = old ? gsp[k] * 4 / old.gsp - 1 : 0;
    const pg = popNew[k] / popPrev[k] - 1;
    return rel * Math.exp(0.8 * (pg - popGNat) + 0.15 * (gS - gNat) - 0.01 * Math.log(rel) + 0.5 * (regShock[st.id] || 0));
  });
  const relMean = relRaw.reduce((a, x, k) => a + x * calib.wealthW[k], 0);
  const rel = relRaw.map((x) => x / relMean);

  // ---------------- assemble
  const states = {};
  const Pd = s.P / 100;
  const ydPC = s.Yd * 4 * 1e9 / (s.pop * 1e6);
  for (let k = 0; k < NS; k++) {
    const st = STATES[k], id = st.id, old = R?.states[id];
    const u = (1 - empS[k] / lf[k]) * 100;
    const gsp4 = push4(old?.gsp4, gsp[k]);
    const pop4 = push4(old?.pop4, popNew[k]);
    const priceIdx = H * rel[k];
    const housingCostRel = st.housingRel * rel[k];
    states[id] = {
      gsp: gsp[k] * 4, gspShare: gsp[k] / Y * 100, gspGrowth: yoy4(old?.gsp4, gsp[k]),
      gspPerCapita: gsp[k] * 4e9 / (popNew[k] * 1e6),
      pop: popNew[k], popShare: popShare[k] * 100, popGrowth: yoy4(old?.pop4, popNew[k]),
      lf: lf[k], emp: empS[k], u, uGap: u - s.u,
      netInterstate: inter[k] * 4 * 1000, nom: nomQ * st.nomShare * 4 * 1000,
      dwellingPrice: priceIdx, priceRel: rel[k], housingCostRel,
      medianPrice: 900 * (H / 100) * housingCostRel,                // $k, synthetic
      rentIndex: Rn * Math.pow(rel[k], 0.6),
      priceToIncome: 7.8 * (H / 100) * housingCostRel / st.wageRel / (ydPC * Pd / (sim.cal.ydAnnualNom0 * 1e9 / (sim.cal.pop0 * 1e6))),
      climateExposure: st.climateExposure, shock: (regShock[id] || 0) * 100,
      industryVA: vaS[k].map((v) => v * 4),
      gsp4, pop4,
    };
  }

  // ---------------- reconciliation residual (max relative error across identities)
  let sumVA = 0, sumEI = 0; for (let j = 0; j < NI; j++) { sumVA += ib.va[j]; sumEI += ib.empI[j]; }
  let sumG = 0, sumE = 0, sumP = 0, sumLF = 0, sumU = 0;
  for (let k = 0; k < NS; k++) { sumG += gsp[k]; sumE += empS[k]; sumP += popNew[k]; sumLF += lf[k]; sumU += lf[k] * states[STATE_IDS[k]].u; }
  const rel1 = (a, b) => Math.abs(a - b) / Math.max(1e-9, Math.abs(b));
  const residual = Math.max(rel1(sumVA, Y), rel1(sumEI, s.emp), rel1(sumG, Y), rel1(sumE, s.emp), rel1(sumP, s.pop), rel1(sumLF, s.LF), rel1(sumU / s.LF, s.u));

  s.regions = { states, industries, residual, calib, empShare: ib.empShare, synthetic: true };

  // ---------------- national indicators
  const ind = s.ind;
  ind.miningShare = industries.MIN.nomShare;
  ind.manufacturingShare = industries.MAN.nomShare;
  ind.servicesShare = ['WHO', 'RET', 'ACC', 'TRN', 'INF', 'FIN', 'RHR', 'PRO', 'ADM', 'PUB', 'EDU', 'HEA', 'ART', 'OTH'].reduce((a, id) => a + industries[id].nomShare, 0);
  const pcMean = Y * 4e9 / (s.pop * 1e6);
  let v = 0, umax = -1e9, umin = 1e9;
  for (let k = 0; k < NS; k++) {
    const st = states[STATE_IDS[k]];
    v += popShare[k] * Math.pow(st.gspPerCapita / pcMean - 1, 2);
    umax = Math.max(umax, st.u); umin = Math.min(umin, st.u);
  }
  ind.regionalDispersion = Math.sqrt(v) * 100;
  ind.stateUnempSpread = umax - umin;
  ind.regionalResidual = residual;
  // v0.3, reporting only: real value added for the industries the living world draws, and state
  // unemployment, so that history records carry them (playback and development read history only).
  for (const id of WORLD_INDUSTRIES) ind['va' + id] = industries[id].va;
  for (const id of STATE_IDS) { ind['u' + id] = states[id].u; ind['pop' + id] = states[id].pop; }
}
export const WORLD_INDUSTRIES = ['AGR', 'MIN', 'MAN', 'EGW', 'CON', 'RET', 'TRN', 'FIN', 'ACC', 'PRO'];

export const regionsExtension = {
  id: 'regions',
  when: (profile) => !!profile.regions,
  finalize(sim, prev, ctx, state) { finalizeRegions(sim, prev, ctx, state); },
};

export { IDX as INDUSTRY_INDEX };
