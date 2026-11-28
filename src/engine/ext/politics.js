// Political economy extension (Commonwealth: profile.politics).
//
//  * Eight interest groups, each with a satisfaction score (0–100) driven by its own
//    economic outcomes (read from the households and regions layers when present, otherwise
//    from national indicators) and by the specific policies it cares about.
//  * Public approval emerges as a salience-weighted average of group satisfaction blended
//    with the general economic mood, plus a post-election honeymoon, incumbency fatigue and
//    event shocks (ctx.env.approval).
//  * Political capital accumulates with approval and is spent on legislation.
//  * Federal elections every 12 quarters: two-party-preferred vote, House of Representatives
//    seats (150, uniform swing with state leans and local economic conditions) and half-Senate
//    elections (76 senators; quota allocation per state, territories every election).
//  * Bills: proposeBill(sim, bill) queues legislation; next quarter the Senate passes, amends
//    or rejects it with probabilities that depend on its composition, political capital and
//    the bill's effect on each group (deterministic draws: rng.uniform(seed, 'senate:'+id, t)).
//  * Pure sandbox: sim.scenario.politicsOff disables the constraints (bills always pass,
//    no elections); approval is still tracked for information.
//
// Party labels are generic ('Government', 'Opposition', 'Progressive crossbench',
// 'Independents & minor parties'); no real party is represented.

import { uniform, normal } from '../rng.js';
import { SPENDING_BY_ID } from '../policies.js';
import { STATES, STATE_IDS } from '../../data/states.js';

export const INTEREST_GROUPS = [
  { id: 'renters', label: 'Renters', weight: 0.20, bloc: 'left' },
  { id: 'mortgagors', label: 'Mortgage holders', weight: 0.18, bloc: 'centre' },
  { id: 'retirees', label: 'Retirees', weight: 0.18, bloc: 'right' },
  { id: 'investors', label: 'Property investors', weight: 0.07, bloc: 'right' },
  { id: 'business', label: 'Business', weight: 0.07, bloc: 'right' },
  { id: 'workers', label: 'Unions & workers', weight: 0.15, bloc: 'left' },
  { id: 'students', label: 'Students', weight: 0.06, bloc: 'left' },
  { id: 'regional', label: 'Regional & mining communities', weight: 0.09, bloc: 'right' },
];
const GIDS = INTEREST_GROUPS.map((g) => g.id);

export const PARTIES = { gov: 'Government', opp: 'Opposition', left: 'Progressive crossbench', other: 'Independents & minor parties' };

/** Policy keys that need an Act of Parliament (the rest are executive or independent-agency decisions). */
export const LEGISLATED_KEYS = ['incomeTax', 'brackets', 'taxFreeThreshold', 'medicareLevy', 'indexBrackets', 'companyTax', 'gst', 'cgtDiscount',
  'resourceRent', 'carbonPrice', 'landTax', 'stampDutySwitch', 'wealthTax', 'inheritanceTax', 'excise', 'tariff', 'ubRate', 'jobGuarantee', 'ubi',
  'negativeGearing', 'foreignBuyerBan', 'rentCap', 'publicOwnership', 'labourReform', 'competition', 'deregulation', 'pensionAge', 'transfersAdj', 'regime'];
export function requiresLegislation(key) { return LEGISLATED_KEYS.includes(String(key).split('.')[0]); }

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sig = (x) => 1 / (1 + Math.exp(-x));
const rel = (pol, id) => clamp((pol.spend?.[id] ?? SPENDING_BY_ID[id].base) / SPENDING_BY_ID[id].base - 1, -1, 3);
const relLog = (pol, id) => { const r = rel(pol, id); return Math.sign(r) * Math.log(1 + Math.abs(r)) * 1.4; };
const Phi = (x) => 0.5 * (1 + Math.tanh(0.7978845608 * (x + 0.044715 * x * x * x)));

function deepMerge(a, b) {
  for (const [k, v] of Object.entries(b || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') deepMerge(a[k], v);
    else a[k] = structuredClone(v);
  }
  return a;
}

// ---------------------------------------------------------------------------- policy preferences
/** Each group's reaction to the policy settings themselves: { groupId: [[label, points], ...] }. */
export function policyTerms(pol) {
  const nomDev = ((pol.nom ?? 260) - 260) / 100;
  const ubi = (pol.ubi || 0) / 1000;
  const T = {
    renters: [
      ['Rent regulation', pol.rentCap ? 6 : 0],
      ['Negative gearing removed', pol.negativeGearing === false ? 3 : 0],
      ['Public & social housing', 4 * relLog(pol, 'publicHousing')],
      ['Family payments & rent assistance', 3 * relLog(pol, 'family')],
      ['Planning reform', 3 * (pol.planningReform || 0)],
      ['Migration levels', -2.5 * nomDev],
      ['Universal basic income', 0.25 * ubi],
      ['Job guarantee', pol.jobGuarantee ? 2 : 0],
      ['GST rate', -60 * ((pol.gst ?? 0.1) - 0.1)],
    ],
    mortgagors: [
      ['First home buyer grant', 0.25 * (pol.fhbGrant || 0)],
      ['Stamp duty replaced by land tax', 2 * (pol.stampDutySwitch || 0)],
      ['Land tax', -3 * (pol.landTax || 0)],
      ['Childcare', 2.5 * relLog(pol, 'childcare')],
      ['Schools', 1.5 * relLog(pol, 'schools')],
      ['GST rate', -50 * ((pol.gst ?? 0.1) - 0.1)],
      ['Income tax (average rate)', -40 * ((pol.taxMode === 'brackets' ? 0 : (pol.incomeTax ?? 0.235) - 0.235))],
    ],
    retirees: [
      ['Age pension', 6 * relLog(pol, 'pensions')],
      ['Healthcare', 3 * relLog(pol, 'health')],
      ['Inheritance tax', -40 * (pol.inheritanceTax || 0)],
      ['Wealth tax', -3 * (pol.wealthTax || 0)],
      ['Land tax', -4 * (pol.landTax || 0)],
      ['Capital gains discount', 8 * ((pol.cgtDiscount ?? 0.5) - 0.5)],
      ['GST rate', -50 * ((pol.gst ?? 0.1) - 0.1)],
    ],
    investors: [
      ['Negative gearing removed', pol.negativeGearing === false ? -10 : 0],
      ['Capital gains discount', 24 * ((pol.cgtDiscount ?? 0.5) - 0.5)],
      ['Land tax', -8 * (pol.landTax || 0)],
      ['Rent regulation', pol.rentCap ? -6 : 0],
      ['Wealth tax', -4 * (pol.wealthTax || 0)],
      ['Foreign buyer ban', pol.foreignBuyerBan ? -2 : 0],
      ['Planning reform', -1.5 * (pol.planningReform || 0)],
    ],
    business: [
      ['Company tax', -60 * ((pol.companyTax ?? 0.3) - 0.3)],
      ['Deregulation', 5 * (pol.deregulation || 0)],
      ['Competition enforcement', -2.5 * (pol.competition || 0)],
      ['Minimum wage', -0.3 * (pol.minimumWage || 0)],
      ['Labour market reform', 4 * (pol.labourReform || 0)],
      ['Carbon price', -0.06 * (pol.carbonPrice || 0)],
      ['Public ownership', -6 * (pol.publicOwnership || 0)],
      ['Tariffs (input costs)', -0.25 * (pol.tariff || 0)],
      ['Resource rent tax', -10 * (pol.resourceRent || 0)],
      ['Industry assistance', 2 * relLog(pol, 'industry')],
      ['Infrastructure', 1.5 * relLog(pol, 'infrastructure')],
      ['Job guarantee (labour competition)', pol.jobGuarantee ? -3 : 0],
      ['Wealth tax', -2 * (pol.wealthTax || 0)],
    ],
    workers: [
      ['Minimum wage', 0.35 * (pol.minimumWage || 0)],
      ['Labour market reform', -5 * (pol.labourReform || 0)],
      ['Job guarantee', pol.jobGuarantee ? 5 : 0],
      ['Public ownership', 3 * (pol.publicOwnership || 0)],
      ['Deregulation', -3 * (pol.deregulation || 0)],
      ['Tariff protection', 0.2 * Math.min(15, pol.tariff || 0)],
      ['Unemployment benefits', 4 * ((pol.ubRate ?? 1) - 1)],
      ['Vocational training', 2 * relLog(pol, 'vocational')],
      ['Migration levels', -1.5 * nomDev],
      ['Company tax', 15 * ((pol.companyTax ?? 0.3) - 0.3)],
    ],
    students: [
      ['Universities', 4 * relLog(pol, 'universities')],
      ['Vocational education', 2 * relLog(pol, 'vocational')],
      ['Rent regulation', pol.rentCap ? 3 : 0],
      ['Universal basic income', 0.3 * ubi],
      ['Climate action (carbon price)', 0.04 * Math.min(100, pol.carbonPrice || 0)],
      ['Environmental protection', 1.5 * relLog(pol, 'environment')],
      ['Student visa cap', pol.studentCap ? -1 : 0],
    ],
    regional: [
      ['Resource rent tax', -10 * (pol.resourceRent || 0)],
      ['Carbon price', -0.06 * (pol.carbonPrice || 0)],
      ['Energy transition', -2 * (pol.energyReform || 0)],
      ['Agricultural support', 3 * relLog(pol, 'agriculture')],
      ['Regional development', 3 * relLog(pol, 'regional')],
      ['Transport', 1.5 * relLog(pol, 'transport')],
      ['Tariffs', 0.1 * Math.min(15, pol.tariff || 0)],
    ],
  };
  return T;
}
const sumTerms = (arr) => clamp(arr.reduce((a, [, v]) => a + (Number.isFinite(v) ? v : 0), 0), -25, 25);
export function policyScores(pol) { const T = policyTerms(pol); return Object.fromEntries(GIDS.map((g) => [g, sumTerms(T[g])])); }

// ---------------------------------------------------------------------------- outcome terms
function outcomeTerms(sim, s, ctx) {
  const ind = s.ind, p = sim.p, cal = sim.cal;
  const hg = s.households?.groups;
  const refMort = cal.neutralCash + p.spreadMortgage, refBiz = cal.neutralCash + p.spreadBusiness;
  const u = ind.unemployment, cpi = ind.cpi;
  const g = (id, fallback) => (hg?.[id] ? hg[id].incomeGrowth : fallback);
  const rw = ind.realWageGrowth ?? 0.5;
  const rentInf = ind.rentInflation ?? cpi;
  const hp = clamp(ind.dwellingPriceYoY ?? 0, -20, 20);
  let regU = 0;
  if (s.regions) {
    let w = 0;
    for (const id of ['QLD', 'WA', 'TAS', 'NT']) { const st = s.regions.states[id]; regU += st.uGap * st.lf; w += st.lf; }
    regU /= w;
  }
  const agr = (ctx.env?.sectors?.AGR || 0) + (ctx.env?.sectors?.MIN || 0);
  return {
    renters: [['Rent inflation', -1.2 * (rentInf - 3)], ['Rent-to-income', -0.5 * ((ind.rentToIncome ?? 28) - 28)], ['Real incomes', 2 * (g('renters', rw) - 1)], ['Jobs', -1.5 * (u - 5)]],
    mortgagors: [['Mortgage rates', -3 * (s.mortgage - refMort)], ['House prices', 0.2 * hp], ['Mortgage stress', -0.3 * ((ind.mortgageStress ?? 15) - 15)], ['Real incomes', 1.5 * (g('mortgagors', rw) - 1)], ['Jobs', -1 * (u - 5)]],
    retirees: [['Cost of living', -3 * Math.max(0, cpi - 3)], ['Deposit rates', 0.8 * ((s.depositRate ?? s.cash) - (refMort - p.spreadMortgage + p.spreadDeposit))], ['House prices', 0.1 * hp], ['Real incomes', 1.2 * (g('retirees', 0.5) - 0.5)]],
    investors: [['House prices', 0.5 * hp], ['Interest rates', -1.5 * (s.mortgage - refMort)], ['Rents', 0.4 * (rentInf - 3)]],
    business: [['Growth', 2 * ((ind.gdpGrowth ?? 2.3) - 2.3)], ['Financial stress', -0.15 * ((ind.fsi ?? 15) - 15)], ['Borrowing costs', -1.5 * (s.businessRate - refBiz)], ['Skills shortages', -0.08 * Math.max(0, (ind.skillShortage ?? 50) - 50)]],
    workers: [['Unemployment', -4 * (u - 5)], ['Real wages', 3 * rw], ['Underemployment', -0.8 * ((ind.underemployment ?? 6.2) - 6.2)]],
    students: [['Youth jobs', -0.8 * ((ind.youthUnemployment ?? 10) - 10)], ['Rents', -0.8 * (rentInf - 3)], ['Real incomes', 1 * (g('students', 0.5) - 0.5)]],
    regional: [['Commodity prices', 0.08 * ((ind.commodityPrices ?? 100) - 100)], ['Regional jobs', -2.5 * regU - 1 * (u - 5)], ['Growth', 1 * ((ind.gdpGrowth ?? 2.3) - 2.3)], ['Farm & mine shocks', 40 * agr]],
  };
}

// ---------------------------------------------------------------------------- elections
function partyPrimaries(tpp, leftBoost) {
  const sw = (tpp - 50) / 100;
  let gov = 0.345 + 0.85 * sw, opp = 0.335 - 0.85 * sw;
  let left = clamp(0.12 + leftBoost, 0.05, 0.25);
  gov = clamp(gov, 0.12, 0.65); opp = clamp(opp, 0.12, 0.65);
  const other = Math.max(0.05, 1 - gov - opp - left);
  const t = gov + opp + left + other;
  return { gov: gov / t, opp: opp / t, left: left / t, other: other / t };
}

/** Quota allocation of n seats (Droop quota with largest remainders, approximating preference flows). */
function allocate(shares, n) {
  const q = 1 / (n + 1);
  const out = {}, rem = [];
  let used = 0;
  for (const [k, v] of Object.entries(shares)) { const f = Math.floor(v / q); out[k] = f; used += f; rem.push([k, v / q - f]); }
  rem.sort((a, b) => b[1] - a[1]);
  for (let i = 0; used < n; i = (i + 1) % rem.length) { out[rem[i][0]]++; used++; }
  while (used > n) { const k = Object.keys(out).sort((a, b) => out[b] - out[a])[0]; out[k]--; used--; }
  return out;
}

function stateTpp(tpp, s) {
  const out = {};
  for (const st of STATES) {
    const r = s.regions?.states?.[st.id];
    out[st.id] = tpp + st.lean - (r ? 0.6 * clamp(r.uGap, -4, 4) : 0);
  }
  return out;
}

function houseElection(tppByState, crossShare) {
  const exp = {}, raw = [];
  let tot = 0;
  for (const st of STATES) {
    const pGov = Phi((tppByState[st.id] - 50) / 6.5);
    const majors = st.houseSeats * (1 - crossShare);
    const g = majors * pGov, o = majors * (1 - pGov), c = st.houseSeats * crossShare;
    raw.push([st.id, g, o, c]); tot += st.houseSeats;
  }
  // round per party nationally with largest remainder so totals equal 150
  const sums = { gov: 0, opp: 0, cross: 0 };
  for (const [, g, o, c] of raw) { sums.gov += g; sums.opp += o; sums.cross += c; }
  const res = { gov: Math.floor(sums.gov), opp: Math.floor(sums.opp), cross: Math.floor(sums.cross) };
  let left = tot - res.gov - res.opp - res.cross;
  const fr = Object.entries(sums).map(([k, v]) => [k, v - Math.floor(v)]).sort((a, b) => b[1] - a[1]);
  for (let i = 0; left > 0; i++, left--) res[fr[i % 3][0]]++;
  for (const [id, g, o, c] of raw) exp[id] = { gov: g, opp: o, cross: c };
  return { ...res, byState: exp };
}

function initialSenate() {
  const P = { gov: 3, opp: 2, left: 1, other: 0 }, Q = { gov: 2, opp: 2, left: 1, other: 1 }, R = { gov: 2, opp: 3, left: 1, other: 0 }, S = { gov: 2, opp: 2, left: 0, other: 2 };
  const by = { NSW: [Q, P], VIC: [Q, P], QLD: [S, R], WA: [R, Q], SA: [Q, Q], TAS: [Q, P], ACT: [{ gov: 1, opp: 0, left: 0, other: 1 }], NT: [{ gov: 1, opp: 1, left: 0, other: 0 }] };
  return { byState: structuredClone(by) };
}
function senateTotals(sen) {
  const t = { gov: 0, opp: 0, left: 0, other: 0 };
  for (const cls of Object.values(sen.byState)) for (const c of cls) for (const k of Object.keys(t)) t[k] += c[k];
  return t;
}

// ---------------------------------------------------------------------------- bills
function billStance(cur, changes) {
  const next = deepMerge(structuredClone(cur), changes);
  const a = policyScores(cur), b = policyScores(next);
  return Object.fromEntries(GIDS.map((g) => [g, b[g] - a[g]]));
}

function billOdds(P, stance) {
  const sen = P.senate.totals;
  const avg = (ids) => ids.reduce((a, g) => a + stance[g], 0) / ids.length;
  const leftD = avg(['renters', 'workers', 'students']);
  const rightD = avg(['business', 'investors', 'retirees', 'regional', 'mortgagors']);
  let absTot = 0, all = 0;
  for (const g of INTEREST_GROUPS) { absTot += Math.abs(stance[g.id]); all += g.weight * stance[g.id]; }
  const technical = 1.6 * Math.exp(-absTot);                 // uncontroversial bills attract broad support
  const pOpp = sig(0.35 * rightD - 0.2 * leftD - 1.1 + technical);
  const pLeft = sig(0.35 * leftD - 0.25 * rightD - 0.2 + technical);
  const pOther = sig(0.9 * all + 0.04 * (P.capital - 50) + 0.03 * (P.approval - 46) - 0.3 + 0.5 * technical);
  // parties vote as blocs; crossbench senators vote individually (binomial)
  const nO = sen.opp, nL = sen.left, nX = sen.other;
  const need = Math.floor((sen.gov + nO + nL + nX) / 2) + 1;
  const binom = [];
  { let c = 1; for (let k = 0; k <= nX; k++) { binom.push(c * Math.pow(pOther, k) * Math.pow(1 - pOther, nX - k)); c = c * (nX - k) / (k + 1); } }
  const tail = (m) => { let a = 0; for (let k = Math.max(0, m); k <= nX; k++) a += binom[k]; return m > nX ? 0 : a; };
  let pPass = 0;
  for (const o of [0, 1]) for (const l of [0, 1]) {
    const pr = (o ? pOpp : 1 - pOpp) * (l ? pLeft : 1 - pLeft);
    pPass += pr * tail(need - sen.gov - o * nO - l * nL);
  }
  pPass = clamp(pPass, 0, 1);
  const pAmend = (1 - pPass) * 0.7 * sig(0.04 * (P.capital - 50) + 0.3 * (1 - Math.abs(leftD - rightD) / 5));
  const yes = sen.gov + nO * pOpp + nL * pLeft + nX * pOther;
  return { pPass, pAmend, pReject: 1 - pPass - pAmend, expectedYes: yes, needed: need, blocs: { opp: pOpp, left: pLeft, other: pOther } };
}

function getPath(obj, path) { return path.reduce((o, k) => (o == null ? undefined : o[k]), obj); }
function amendChanges(cur, changes, path = []) {
  const out = Array.isArray(changes) ? [] : {};
  for (const [k, v] of Object.entries(changes)) {
    const pth = [...path, k];
    if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = amendChanges(cur, v, pth);
    else if (typeof v === 'number') { const c = getPath(cur, pth); out[k] = typeof c === 'number' ? c + 0.5 * (v - c) : v; }
    else out[k] = v;
  }
  return out;
}

/**
 * Propose legislation. bill = { id?, title, changes: partial policy object, note? }.
 * The bill is voted on in the Senate at the end of the next quarter. If it passes (or passes
 * amended), its changes are staged and take effect the quarter after. Returns the queued record
 * with indicative odds, or null if the politics layer is not active.
 */
export function proposeBill(sim, bill) {
  const P = sim.state?.politics;
  if (!P) return null;
  const t = sim.state.t;
  const id = String(bill.id ?? `bill-${t}-${(P.billCounter || 0) + 1}`);
  const changes = structuredClone(bill.changes || bill.policy || {});
  const stance = billStance(sim.effectivePolicy || sim.policy, changes);
  let opposition = 0;
  for (const g of INTEREST_GROUPS) opposition += g.weight * Math.max(0, -stance[g.id]);
  const cost = Math.round(Math.min(40, 4 + 6 * opposition) * 10) / 10;
  const odds = P.constraints ? billOdds(P, stance) : { pPass: 1, pAmend: 0, pReject: 0 };
  const rec = { id, title: bill.title || 'Untitled bill', changes, note: bill.note || null, proposedAt: t, cost, stance, odds, autoApply: bill.autoApply !== false };
  P.pending = [...(P.pending || []), rec];
  P.billCounter = (P.billCounter || 0) + 1;
  P.capital = clamp(P.capital - (P.constraints ? cost : 0), 0, 100);
  return rec;
}

// ---------------------------------------------------------------------------- main
function finalizePolitics(sim, prev, ctx, s, isInit) {
  const P0 = prev.politics;
  const constraints = !sim.scenario?.politicsOff;
  const pol = ctx.pol || sim.policy;
  const t = s.t;
  const env = ctx.env || {};

  // ---- group satisfaction
  const pt = policyTerms(pol), ot = outcomeTerms(sim, s, ctx);
  const groups = {};
  for (const g of INTEREST_GROUPS) {
    const outcome = clamp(ot[g.id].reduce((a, [, v]) => a + (Number.isFinite(v) ? v : 0), 0), -35, 35);
    const policy = sumTerms(pt[g.id]);
    const target = clamp(50 + outcome + policy, 2, 98);
    const old = P0?.groups?.[g.id]?.satisfaction;
    const sat = old === undefined ? target : old + 0.2 * (target - old);
    const drivers = [...ot[g.id], ...pt[g.id]].filter(([, v]) => Math.abs(v) > 0.05).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4).map(([label, v]) => ({ label, value: Math.round(v * 10) / 10 }));
    groups[g.id] = { label: g.label, weight: g.weight, bloc: g.bloc, satisfaction: sat, target, outcome, policy, drivers };
  }
  let base = 0;
  for (const g of INTEREST_GROUPS) base += g.weight * groups[g.id].satisfaction;

  // ---- approval
  const ind = s.ind;
  const mood = 52 - 3 * (ind.unemployment - 5) - 2 * Math.max(0, ind.cpi - 3) + 1.5 * clamp((ind.gdpGrowth ?? 2.3) - 2.3, -6, 6) + 1 * clamp(ind.realWageGrowth ?? 0, -5, 5);
  const honeymoon = P0 ? P0.honeymoon * 0.8 : 0;
  const shock = (P0 ? P0.shock * 0.8 : 0) + (isInit ? 0 : env.approval || 0);
  const qInOffice = P0 ? P0.quartersInOffice + 1 : 12;
  const fatigue = -0.4 * Math.max(0, qInOffice / 4 - 6);
  const target = clamp(0.6 * base + 0.4 * mood - 4 + honeymoon + shock + fatigue, 5, 85);
  const approval = P0 ? P0.approval + 0.3 * (target - P0.approval) : target;
  const pollTpp = clamp(50 + 0.45 * (approval - 46), 25, 75);

  // ---- political capital
  let capital = P0 ? P0.capital : 60;
  if (!isInit) capital = clamp(capital + 0.6 + 0.1 * (approval - 45), 0, 100);

  // ---- senate (persisted composition)
  const senate = P0?.senate ? { byState: P0.senate.byState } : initialSenate();
  senate.totals = senateTotals(senate);

  const P = {
    constraints, approval, approvalTarget: target, mood, honeymoon, shock, fatigue, capital, quartersInOffice: qInOffice,
    groups, tpp: pollTpp, stateSupport: stateTpp(pollTpp, s),
    nextElection: P0?.nextElection ?? (sim.scenario?.firstElection ?? 6),
    electionCycle: 12,
    house: P0?.house || { gov: 78, opp: 58, cross: 14 },
    senate, elections: P0?.elections || [], termsWon: P0?.termsWon ?? 0, governmentChanges: P0?.governmentChanges ?? 0,
    lastElection: P0?.lastElection || null, lostOffice: false,
    pending: [], resolved: P0?.resolved || [], billCounter: P0?.billCounter || 0,
    parties: PARTIES, synthetic: true,
  };

  // ---- bills proposed last quarter or earlier are voted on now
  for (const bill of P0?.pending || []) {
    if (bill.proposedAt >= t) { P.pending.push(bill); continue; }
    const odds = constraints ? billOdds(P, bill.stance) : { pPass: 1, pAmend: 0, pReject: 0 };
    const draw = uniform(sim.seed, 'senate:' + bill.id, t);
    const outcome = draw < odds.pPass ? 'passed' : draw < odds.pPass + odds.pAmend ? 'amended' : 'rejected';
    const applied = outcome === 'passed' ? bill.changes : outcome === 'amended' ? amendChanges(sim.policy, bill.changes) : null;
    if (applied && bill.autoApply && typeof sim.stage === 'function') sim.stage(applied, `${bill.title} (${outcome === 'passed' ? 'passed by' : 'amended in'} the Senate)`);
    if (outcome === 'rejected' && constraints) P.capital = clamp(P.capital - 3, 0, 100);
    const rec = { id: bill.id, title: bill.title, proposedAt: bill.proposedAt, resolvedAt: t, outcome, draw, odds, applied };
    P.resolved = [...P.resolved.slice(-29), rec];
    sim.log?.push({ t, type: 'senate', text: `Senate: ${bill.title} ${outcome}` });
  }

  // ---- federal election
  if (!isInit && constraints && t >= P.nextElection) {
    const noise = 1.6 * normal(sim.seed, 'election', t);
    const timeForChange = -0.5 * Math.max(0, P.termsWon - 2);
    const tpp = clamp(50 + 0.45 * (approval - 46) + noise + timeForChange, 25, 75);
    const tppS = stateTpp(tpp, s);
    const avgSat = base;
    const crossShare = clamp(0.08 + 0.004 * (55 - avgSat), 0.03, 0.2);
    const house = houseElection(tppS, crossShare);
    const leftBoost = 0.0015 * ((groups.renters.satisfaction + groups.students.satisfaction) / 2 < 45 ? 45 - (groups.renters.satisfaction + groups.students.satisfaction) / 2 : 0) + 0.0008 * ((pol.carbonPrice || 0) < 20 ? 10 : 0);
    // half-Senate: states elect 6, territories 2 (full)
    const byState = {};
    for (const st of STATES) {
      const shares = partyPrimaries(tppS[st.id], leftBoost);
      if (st.senators === 2) byState[st.id] = [allocate(shares, 2)];
      else byState[st.id] = [senate.byState[st.id][1], allocate(shares, 6)];
    }
    P.senate = { byState };
    P.senate.totals = senateTotals(P.senate);
    const won = house.gov >= 76 || (house.gov > house.opp && house.gov + house.cross * 0.5 >= 76);
    const result = { t, date: s.date, tpp, house: { gov: house.gov, opp: house.opp, cross: house.cross }, senate: { ...P.senate.totals }, won, majority: house.gov >= 76, stateTpp: tppS };
    P.house = result.house;
    P.lastElection = result;
    P.elections = [...P.elections, result];
    P.nextElection = t + 12;
    if (won) { P.termsWon += 1; P.honeymoon = 4; P.capital = clamp(P.capital + 15, 0, 100); }
    else {
      // the player takes over as the incoming government (sandbox continuity)
      P.lostOffice = true; P.governmentChanges += 1; P.termsWon = 0; P.quartersInOffice = 0;
      P.honeymoon = 7; P.capital = 55;
      const h = P.house; P.house = { gov: h.opp, opp: h.gov, cross: h.cross };
      const flip = (c) => ({ gov: c.opp, opp: c.gov, left: c.left, other: c.other });
      for (const id of STATE_IDS) P.senate.byState[id] = P.senate.byState[id].map(flip);
      P.senate.totals = senateTotals(P.senate);
    }
    sim.log?.push({ t, type: 'election', text: `Federal election: Government ${won ? 're-elected' : 'defeated'} (2PP ${tpp.toFixed(1)}%, ${house.gov} of 150 seats)` });
  }

  s.politics = P;
  ind.approval = approval;
  ind.politicalCapital = P.capital;
  ind.tppPoll = pollTpp;
  ind.groupSatisfaction = base;
}

export const politicsExtension = {
  id: 'politics',
  when: (profile) => !!profile.politics,
  finalize(sim, prev, ctx, state, isInit) { finalizePolitics(sim, prev, ctx, state, isInit); },
};
