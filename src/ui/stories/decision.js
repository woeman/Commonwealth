// Foundations: what has the student staged, and which stories explain it? (pure, no DOM)
//
// A staged decision has two kinds of change:
//   policy instruments  government purchases, income tax, transfers, the cash rate, APRA's buffer and
//                       supply-side programmes. Real institutions decide these.
//   laboratory conditions  `lab.*` (household and business confidence, export demand, import prices,
//                       production costs, productivity, labour supply). Hypothetical conditions that no
//                       government or central bank controls, set by a lecturer's activity or a student
//                       experimenting in the Economic Laboratory.
//
// Both change next quarter's outcome, so both must be detected: otherwise a laboratory change shows no
// projection, no story and no recorded outcome. Only policy instruments count as a *policy decision*
// (the prediction round and "justify your decision" prompt ask about institutions and instruments, which
// a hypothetical condition does not have).
//
//   stagedDiff(policy, effective)  -> { key: [from, to] }  keys: instrument names, 'programmes.x', 'lab.x'
//   policyKeys(d) / labKeys(d)     split a diff
//   chainIdsForDiff(d, profile, chainFor)  transmission-chain ids, including profile-gated chains
//                                  (open economy with a floating dollar, the housing channel)
//   changeLabel(key, [from, to], annualBn)  short text for the decision record

export const INSTRUMENT_KEYS = ['purchasesAdj', 'incomeTax', 'transfersAdj', 'cashRate', 'serviceabilityBuffer'];
export const PROGRAMME_KEYS = ['infrastructure', 'training', 'research'];
/** Laboratory conditions in the order the laboratory panel lists them. */
export const LAB_CONDITIONS = [
  ['confC', 'Household confidence'],
  ['confB', 'Business confidence'],
  ['exports', 'Export demand'],
  ['importPrice', 'Import prices'],
  ['costs', 'Production costs'],
  ['productivity', 'Productivity'],
  ['labour', 'Labour supply'],
];
export const LAB_LABEL = Object.fromEntries(LAB_CONDITIONS);

const EPS = 1e-9;
const num = (v, dflt = 0) => (typeof v === 'number' && isFinite(v) ? v : dflt);

/** Every staged change, instruments and laboratory conditions alike. */
export function stagedDiff(policy, effective) {
  const a = policy || {}, b = effective || {}, out = {};
  for (const k of INSTRUMENT_KEYS) {
    const dflt = k === 'serviceabilityBuffer' ? 3 : 0;
    if (Math.abs(num(b[k], dflt) - num(a[k], dflt)) > EPS) out[k] = [num(a[k], dflt), num(b[k], dflt)];
  }
  for (const k of PROGRAMME_KEYS) {
    const x = num(a.programmes?.[k]), y = num(b.programmes?.[k]);
    if (Math.abs(y - x) > EPS) out['programmes.' + k] = [x, y];
  }
  // every laboratory key present on either side, so a lecturer's custom condition is not lost
  const labs = new Set([...LAB_CONDITIONS.map(([k]) => k), ...Object.keys(a.lab || {}), ...Object.keys(b.lab || {})]);
  for (const k of labs) {
    const x = num(a.lab?.[k]), y = num(b.lab?.[k]);
    if (Math.abs(y - x) > EPS) out['lab.' + k] = [x, y];
  }
  return out;
}

export const isLabKey = (k) => k.startsWith('lab.');
export const policyKeys = (d) => Object.keys(d || {}).filter((k) => !isLabKey(k));
export const labKeys = (d) => Object.keys(d || {}).filter(isLabKey);
/** True when the staged changes include at least one real policy instrument. */
export const hasPolicyChange = (d) => policyKeys(d).length > 0;

/**
 * Transmission chains for a diff. `profile` is the simulation's profile (sim.profile): chains with a
 * `requires` flag (fxFloat, housing) are included only when that subsystem is switched on, so a
 * Foundations activity that enables housing shows the housing channel and one that does not, does not.
 */
export function chainIdsForDiff(d, profile, chainFor) {
  const changes = Object.entries(d || {}).map(([key, [from, to]]) => ({ key, direction: to > from ? 'up' : 'down' }));
  try { return chainFor(changes, profile || {}) || []; } catch { return []; }
}

/** Short decision-record text for one change. annualBn(share) converts a share of potential to $bn a year. */
export function changeLabel(k, [a, b], annualBn = (x) => x) {
  if (k === 'cashRate') return `cash rate ${a.toFixed(2)}% → ${b.toFixed(2)}%`;
  if (k === 'incomeTax') return `income tax ${(a * 100).toFixed(1)}% → ${(b * 100).toFixed(1)}%`;
  if (k === 'serviceabilityBuffer') return `serviceability buffer ${a.toFixed(1)} → ${b.toFixed(1)} pts`;
  if (isLabKey(k)) {
    const id = k.slice(4);
    const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(0)}%`;
    return `${(LAB_LABEL[id] || id).toLowerCase()} ${pct(a)} → ${pct(b)} (hypothetical condition)`;
  }
  const L = { purchasesAdj: 'government spending', transfersAdj: 'transfers' }[k] || k.replace('programmes.', '') + ' programme';
  const bn = annualBn(b - a);
  return `${L} ${bn >= 0 ? '+' : '−'}$${Math.abs(bn).toFixed(0)}bn a year`;
}

/**
 * Who decides, with what tool, through which channel, and how fast: one line each for the fiscal and
 * monetary panels. The timing sentence is read from the activity's own lag parameters (sim.p), so the
 * text never promises a speed the simulation does not deliver.
 *   p: resolved parameters with gLag (share of a purchases change delivered per quarter) and rateLag
 *      (share of a cash-rate change passed through to borrowing costs per quarter).
 */
export function instrumentGuide(p = {}) {
  const gLag = num(p.gLag, 1), rateLag = num(p.rateLag, 0.7);
  const fiscalHere = gLag >= 0.99
    ? 'In this activity a change applies in full from the next quarter.'
    : 'In this activity spending changes build up over a few quarters.';
  const monetaryHere = rateLag >= 0.99
    ? 'In this activity the full effect arrives in the first quarter (a controlled experiment).'
    : rateLag >= 0.6 ? 'In this activity most of the effect arrives within a year.'
      : 'In this activity the effect builds over one to two years.';
  return {
    fiscal: {
      who: 'The Federal Government: the Treasurer and Cabinet decide, and Parliament legislates the Budget.',
      tool: 'Government purchases, income tax and transfer payments.',
      channel: 'Purchases are part of demand directly (G). Tax and transfers change take-home pay, and households spend part of it (C).',
      timing: 'In practice new measures can take months to decide and legislate. ' + fiscalHere,
    },
    monetary: {
      who: 'The Reserve Bank of Australia: its Monetary Policy Board, independent of the government.',
      tool: 'The cash rate target. The RBA does not set mortgage or business loan rates.',
      channel: 'Banks usually move their lending and deposit rates with the cash rate, which changes borrowing, spending (C) and investment (I).',
      timing: 'The RBA can act at its next meeting, but spending responds gradually. ' + monetaryHere,
    },
  };
}
