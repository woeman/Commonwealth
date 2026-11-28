// The eight Australian states and territories.
//
// SYNTHETIC CALIBRATION. Population, gross state product shares, unemployment
// offsets, housing price relativities, climate exposure and political lean are rounded
// approximations intended to resemble broad recent proportions (ABS state accounts,
// labour force and population releases; AEC seat allocations). They are NOT official
// statistics and do not refer to a specific reference period. Climate exposure scores
// and political lean are stylised judgements for gameplay, not measurements.
//
// The state × industry location matrix is constructed by RAS (iterative proportional
// fitting): a seed matrix (state size × national industry share × a stylised
// specialisation tilt) is scaled until its rows reproduce the state GSP shares and its
// columns reproduce the national industry GVA shares exactly.

import { INDUSTRIES, INDUSTRY_IDS } from './industries.js';

const RAW = [
  {
    id: 'NSW', name: 'New South Wales', capital: 'Sydney', pop: 8.50, gsp: 0.310, uOffset: -0.2, partRel: 0.99,
    housingRel: 1.35, rentRel: 1.15, wageRel: 1.03, lean: 0.0, houseSeats: 46, senators: 12, amenity: 0.0,
    netInterstate: -24, nomShare: 0.355, urbanShare: 0.66,
    climate: { heat: 0.5, flood: 0.6, bushfire: 0.7, cyclone: 0.1, drought: 0.6, coastal: 0.5 },
    tilt: { FIN: 1.45, PRO: 1.25, INF: 1.35, RHR: 1.15, MIN: 0.45, AGR: 0.75, WHO: 1.1, TRN: 1.05, ACC: 1.0, PUB: 0.8 },
    subregions: ['Greater Sydney', 'Hunter', 'Illawarra', 'Riverina', 'Central West', 'North Coast'],
  },
  {
    id: 'VIC', name: 'Victoria', capital: 'Melbourne', pop: 7.05, gsp: 0.225, uOffset: 0.2, partRel: 1.0,
    housingRel: 0.95, rentRel: 0.95, wageRel: 0.98, lean: 3.0, houseSeats: 38, senators: 12, amenity: 0.0,
    netInterstate: -6, nomShare: 0.300, urbanShare: 0.77,
    climate: { heat: 0.4, flood: 0.4, bushfire: 0.8, cyclone: 0.0, drought: 0.5, coastal: 0.4 },
    tilt: { MAN: 1.3, EDU: 1.25, HEA: 1.1, MIN: 0.12, FIN: 1.05, CON: 1.15, ART: 1.25, WHO: 1.15, AGR: 1.0, PUB: 0.75 },
    subregions: ['Greater Melbourne', 'Geelong', 'Gippsland', 'Ballarat & Bendigo', 'North West'],
  },
  {
    id: 'QLD', name: 'Queensland', capital: 'Brisbane', pop: 5.62, gsp: 0.190, uOffset: 0.1, partRel: 1.0,
    housingRel: 0.95, rentRel: 0.98, wageRel: 0.96, lean: -4.0, houseSeats: 30, senators: 12, amenity: 0.0,
    netInterstate: 30, nomShare: 0.165, urbanShare: 0.50,
    climate: { heat: 0.7, flood: 0.9, bushfire: 0.4, cyclone: 0.8, drought: 0.6, coastal: 0.7 },
    tilt: { MIN: 1.05, ACC: 1.3, AGR: 1.3, CON: 1.15, TRN: 1.1, FIN: 0.6, PRO: 0.85, INF: 0.7, ART: 1.1 },
    subregions: ['Greater Brisbane', 'Gold Coast', 'Sunshine Coast', 'Central Queensland', 'Far North Queensland'],
  },
  {
    id: 'WA', name: 'Western Australia', capital: 'Perth', pop: 3.00, gsp: 0.165, uOffset: -0.4, partRel: 1.04,
    housingRel: 0.85, rentRel: 0.95, wageRel: 1.08, lean: 0.0, houseSeats: 16, senators: 12, amenity: 0.0,
    netInterstate: 4, nomShare: 0.115, urbanShare: 0.79,
    climate: { heat: 0.7, flood: 0.2, bushfire: 0.5, cyclone: 0.6, drought: 0.7, coastal: 0.4 },
    tilt: { MIN: 3.3, CON: 1.0, FIN: 0.45, MAN: 0.7, PRO: 0.75, AGR: 1.0, ACC: 0.7, INF: 0.5, RHR: 0.8 },
    subregions: ['Greater Perth', 'Pilbara', 'Goldfields', 'South West', 'Kimberley'],
  },
  {
    id: 'SA', name: 'South Australia', capital: 'Adelaide', pop: 1.90, gsp: 0.057, uOffset: 0.3, partRel: 0.96,
    housingRel: 0.85, rentRel: 0.85, wageRel: 0.93, lean: 3.0, houseSeats: 10, senators: 12, amenity: 0.0,
    netInterstate: -2, nomShare: 0.045, urbanShare: 0.78,
    climate: { heat: 0.8, flood: 0.2, bushfire: 0.6, cyclone: 0.0, drought: 0.8, coastal: 0.3 },
    tilt: { MAN: 1.35, AGR: 1.6, HEA: 1.25, PUB: 1.2, EGW: 1.4, MIN: 0.45, FIN: 0.6, PRO: 0.8 },
    subregions: ['Greater Adelaide', 'Iron Triangle', 'Riverland', 'Limestone Coast'],
  },
  {
    id: 'TAS', name: 'Tasmania', capital: 'Hobart', pop: 0.58, gsp: 0.017, uOffset: 0.4, partRel: 0.93,
    housingRel: 0.75, rentRel: 0.80, wageRel: 0.90, lean: 2.0, houseSeats: 5, senators: 12, amenity: 0.0,
    netInterstate: 0, nomShare: 0.008, urbanShare: 0.45,
    climate: { heat: 0.2, flood: 0.4, bushfire: 0.6, cyclone: 0.0, drought: 0.3, coastal: 0.4 },
    tilt: { AGR: 2.6, EGW: 2.4, ACC: 1.4, HEA: 1.3, MIN: 0.4, FIN: 0.4, PRO: 0.5, PUB: 1.1 },
    subregions: ['Greater Hobart', 'Launceston & North', 'North West Coast'],
  },
  {
    id: 'ACT', name: 'Australian Capital Territory', capital: 'Canberra', pop: 0.48, gsp: 0.025, uOffset: -0.9, partRel: 1.06,
    housingRel: 1.00, rentRel: 1.05, wageRel: 1.12, lean: 12.0, houseSeats: 3, senators: 2, amenity: 0.0,
    netInterstate: 0, nomShare: 0.008, urbanShare: 1.0,
    climate: { heat: 0.4, flood: 0.1, bushfire: 0.6, cyclone: 0.0, drought: 0.4, coastal: 0.0 },
    tilt: { PUB: 6.0, PRO: 1.3, EDU: 1.5, MIN: 0.01, MAN: 0.2, AGR: 0.05, FIN: 0.45, WHO: 0.4 },
    subregions: ['Canberra'],
  },
  {
    id: 'NT', name: 'Northern Territory', capital: 'Darwin', pop: 0.26, gsp: 0.011, uOffset: 0.2, partRel: 1.05,
    housingRel: 0.60, rentRel: 0.90, wageRel: 1.02, lean: 1.0, houseSeats: 2, senators: 2, amenity: 0.0,
    netInterstate: -2, nomShare: 0.004, urbanShare: 0.60,
    climate: { heat: 0.9, flood: 0.5, bushfire: 0.4, cyclone: 0.8, drought: 0.4, coastal: 0.5 },
    tilt: { MIN: 2.6, PUB: 2.0, AGR: 0.9, CON: 1.3, FIN: 0.25, MAN: 0.4, PRO: 0.6 },
    subregions: ['Greater Darwin', 'Katherine & Big Rivers', 'Central Australia'],
  },
];

const popTot = RAW.reduce((a, s) => a + s.pop, 0);
const gspTot = RAW.reduce((a, s) => a + s.gsp, 0);
const nomTot = RAW.reduce((a, s) => a + s.nomShare, 0);

export const STATES = RAW.map((s) => {
  const c = s.climate;
  const climateExposure = (c.heat + c.flood + c.bushfire + c.cyclone + c.drought + c.coastal) / 6;
  return { ...s, popShare: s.pop / popTot, gspShare: s.gsp / gspTot, nomShare: s.nomShare / nomTot, climateExposure };
});
export const STATE_IDS = STATES.map((s) => s.id);
export const STATE_BY_ID = Object.fromEntries(STATES.map((s) => [s.id, s]));

// ---------------------------------------------------------------------------
// RAS / iterative proportional fitting
// ---------------------------------------------------------------------------
/**
 * Scale a non-negative seed matrix so that row sums equal `rows` and column sums equal
 * `cols` (both must have the same total). Returns a new matrix.
 */
export function ras(seed, rows, cols, maxIter = 500, tol = 1e-13) {
  const X = seed.map((r) => r.slice());
  const n = rows.length, m = cols.length;
  for (let it = 0; it < maxIter; it++) {
    for (let i = 0; i < n; i++) {
      let s = 0; for (let j = 0; j < m; j++) s += X[i][j];
      const f = s > 0 ? rows[i] / s : 0;
      for (let j = 0; j < m; j++) X[i][j] *= f;
    }
    let err = 0;
    for (let j = 0; j < m; j++) {
      let s = 0; for (let i = 0; i < n; i++) s += X[i][j];
      const f = s > 0 ? cols[j] / s : 0;
      for (let i = 0; i < n; i++) X[i][j] *= f;
    }
    for (let i = 0; i < n; i++) {
      let s = 0; for (let j = 0; j < m; j++) s += X[i][j];
      err = Math.max(err, Math.abs(s - rows[i]) / Math.max(1e-12, rows[i]));
    }
    if (err < tol) break;
  }
  return X;
}

function buildMatrix(rowTargets) {
  const seed = STATES.map((s, si) => INDUSTRIES.map((ind) => rowTargets[si] * ind.gva * (s.tilt[ind.id] ?? 1)));
  return seed;
}

/** State × industry GVA, as shares of national GDP: rows sum to GSP shares, columns to industry shares. */
export const STATE_INDUSTRY_GVA = ras(buildMatrix(STATES.map((s) => s.gspShare)), STATES.map((s) => s.gspShare), INDUSTRIES.map((i) => i.gva));

// employment: same specialisation pattern, but rows match state employment shares and
// columns match national industry employment shares
const empRows = (() => {
  const raw = STATES.map((s) => s.popShare * s.partRel * (1 - (5 + s.uOffset) / 100));
  const t = raw.reduce((a, b) => a + b, 0);
  return raw.map((x) => x / t);
})();
const empSeed = STATES.map((s, si) => INDUSTRIES.map((ind) => empRows[si] * ind.emp * (s.tilt[ind.id] ?? 1)));
/** State × industry employment, as shares of national employment. */
export const STATE_INDUSTRY_EMP = ras(empSeed, empRows, INDUSTRIES.map((i) => i.emp));

/** Location matrices: share of each industry's national total located in each state (columns sum to 1). */
export const LOCATION_GVA = STATE_INDUSTRY_GVA.map((row) => row.map((x, j) => x / INDUSTRIES[j].gva));
export const LOCATION_EMP = STATE_INDUSTRY_EMP.map((row) => row.map((x, j) => x / INDUSTRIES[j].emp));

/** Industry mix of one state (shares of the state's GSP). */
export function stateIndustryMix(stateId) {
  const si = STATE_IDS.indexOf(stateId);
  const row = STATE_INDUSTRY_GVA[si];
  const tot = row.reduce((a, b) => a + b, 0);
  return Object.fromEntries(INDUSTRY_IDS.map((id, j) => [id, row[j] / tot]));
}

export const STATE_DATA_NOTE = 'Synthetic calibration approximating broad ABS state proportions. Not official statistics. Climate exposure and political lean are stylised.';
