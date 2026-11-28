// The 19 ANZSIC (2006) industry divisions.
//
// SYNTHETIC CALIBRATION. These numbers are rounded approximations chosen to resemble
// the broad proportions in recent ABS national accounts and Labour Force releases
// (industry gross value added and employment by division). They are NOT official
// statistics, are not tied to a specific reference period, and should not be cited as
// data. "Ownership of dwellings" (imputed rent, not an ANZSIC division) has been folded
// into Rental, hiring and real estate services so that the shares cover all of GDP.
//
// Fields
//   gva        share of national gross value added (normalised to sum to 1 below)
//   emp        share of national employment (normalised to sum to 1 below)
//   exportExposure   share of the division's output sold overseas (0..1)
//   importDependence imported share of intermediate inputs (0..1)
//   energyIntensity  energy cost share of gross output (0..1)
//   interestSensitivity  0 (none) .. 1 (very rate-sensitive demand or financing)
//   fd         final-demand composition: share of the division's value added that is
//              ultimately attributable to household consumption (C), business investment
//              (Ibus), dwelling investment (Idw), government purchases (G) and exports (X).
//              Each row sums to 1. Used to attribute national demand to industries.
//   wageRel    average wage relative to the all-industry average (approximate)
//   capitalIntensity  capital-output ratio relative to average (approximate)

const RAW = [
  // id    name                                                   gva   emp   expX  impD  enI    intS  C     Ibus  Idw   G     X      wage  capI
  ['AGR', 'Agriculture, forestry and fishing',                    2.6,  2.2,  0.60, 0.12, 0.060, 0.40, 0.35, 0.02, 0.00, 0.03, 0.60,  0.80, 2.2],
  ['MIN', 'Mining',                                               12.5, 2.0,  0.85, 0.10, 0.080, 0.30, 0.03, 0.10, 0.00, 0.02, 0.85,  1.75, 4.0],
  ['MAN', 'Manufacturing',                                        5.6,  6.4,  0.25, 0.35, 0.090, 0.50, 0.35, 0.20, 0.08, 0.10, 0.27,  1.00, 1.3],
  ['EGW', 'Electricity, gas, water and waste services',           2.4,  1.2,  0.02, 0.10, 0.300, 0.30, 0.60, 0.25, 0.00, 0.13, 0.02,  1.30, 4.5],
  ['CON', 'Construction',                                         7.5,  9.0,  0.00, 0.20, 0.030, 1.00, 0.03, 0.37, 0.45, 0.15, 0.00,  1.05, 0.5],
  ['WHO', 'Wholesale trade',                                      3.9,  2.6,  0.10, 0.25, 0.020, 0.50, 0.45, 0.20, 0.05, 0.05, 0.25,  1.05, 0.7],
  ['RET', 'Retail trade',                                         4.4,  9.0,  0.02, 0.20, 0.020, 0.60, 0.93, 0.03, 0.00, 0.02, 0.02,  0.70, 0.6],
  ['ACC', 'Accommodation and food services',                      2.4,  6.6,  0.15, 0.10, 0.030, 0.60, 0.80, 0.02, 0.00, 0.03, 0.15,  0.60, 0.8],
  ['TRN', 'Transport, postal and warehousing',                    4.6,  5.1,  0.15, 0.20, 0.120, 0.40, 0.40, 0.15, 0.02, 0.08, 0.35,  1.05, 2.0],
  ['INF', 'Information media and telecommunications',            2.2,  1.5,  0.05, 0.15, 0.020, 0.30, 0.55, 0.25, 0.00, 0.12, 0.08,  1.20, 2.0],
  ['FIN', 'Financial and insurance services',                     8.4,  3.8,  0.04, 0.05, 0.005, 0.50, 0.60, 0.20, 0.10, 0.05, 0.05,  1.45, 0.8],
  ['RHR', 'Rental, hiring and real estate (incl. dwelling ownership)', 5.5, 1.6, 0.01, 0.03, 0.010, 0.90, 0.75, 0.10, 0.12, 0.02, 0.01, 1.00, 8.0],
  ['PRO', 'Professional, scientific and technical services',      7.4,  9.0,  0.08, 0.08, 0.010, 0.30, 0.25, 0.40, 0.05, 0.20, 0.10,  1.25, 0.4],
  ['ADM', 'Administrative and support services',                  3.1,  3.0,  0.03, 0.06, 0.020, 0.40, 0.30, 0.30, 0.02, 0.30, 0.08,  0.85, 0.4],
  ['PUB', 'Public administration and safety',                     5.3,  6.6,  0.00, 0.07, 0.015, 0.05, 0.02, 0.00, 0.00, 0.98, 0.00,  1.15, 1.2],
  ['EDU', 'Education and training',                               5.0,  8.0,  0.20, 0.04, 0.015, 0.10, 0.25, 0.00, 0.00, 0.55, 0.20,  1.00, 0.9],
  ['HEA', 'Health care and social assistance',                    7.8,  15.5, 0.01, 0.08, 0.015, 0.10, 0.35, 0.00, 0.00, 0.64, 0.01,  0.90, 0.6],
  ['ART', 'Arts and recreation services',                         0.8,  1.8,  0.05, 0.08, 0.030, 0.50, 0.75, 0.02, 0.00, 0.15, 0.08,  0.80, 1.5],
  ['OTH', 'Other services',                                       1.6,  3.7,  0.01, 0.10, 0.020, 0.40, 0.85, 0.05, 0.00, 0.08, 0.02,  0.75, 0.6],
];

const gvaTot = RAW.reduce((a, r) => a + r[2], 0);
const empTot = RAW.reduce((a, r) => a + r[3], 0);

export const INDUSTRIES = RAW.map((r) => {
  const fd = { C: r[8], Ibus: r[9], Idw: r[10], G: r[11], X: r[12] };
  const fdTot = fd.C + fd.Ibus + fd.Idw + fd.G + fd.X;
  for (const k of Object.keys(fd)) fd[k] /= fdTot;
  return {
    id: r[0], name: r[1],
    gva: r[2] / gvaTot, emp: r[3] / empTot,
    exportExposure: r[4], importDependence: r[5], energyIntensity: r[6], interestSensitivity: r[7],
    fd, wageRel: r[13], capitalIntensity: r[14],
  };
});

export const INDUSTRY_IDS = INDUSTRIES.map((i) => i.id);
export const INDUSTRY_BY_ID = Object.fromEntries(INDUSTRIES.map((i) => [i.id, i]));

/** Broad groupings used by summaries and indicators. */
export const INDUSTRY_GROUPS = {
  goods: ['AGR', 'MIN', 'MAN', 'EGW', 'CON'],
  resources: ['MIN'],
  manufacturing: ['MAN'],
  marketServices: ['WHO', 'RET', 'ACC', 'TRN', 'INF', 'FIN', 'RHR', 'PRO', 'ADM', 'ART', 'OTH'],
  nonMarket: ['PUB', 'EDU', 'HEA'],
};

export const INDUSTRY_DATA_NOTE = 'Synthetic calibration approximating the broad proportions of ABS industry gross value added and employment by ANZSIC division. Not official statistics.';
