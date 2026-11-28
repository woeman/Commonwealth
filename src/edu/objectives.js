// Mission objectives and the ECONOMIC PERFORMANCE half of the report card.
//
// Spec section 11 separates economic performance (what happened to the economy)
// from economic understanding (what the student demonstrably knows). This module
// only measures performance. Understanding is scored from predictions and
// questions elsewhere, and the two are never blended into one number here.
//
// Objective schema (see src/content/missions.js):
//   { id, text, metric, op: '<'|'>'|'<='|'>='|'between', value | [lo, hi],
//     when: 'final'|'all'|'any'|'average', from?: quarter, to?: quarter, weight }
//
// `metric` is normally an indicator id from sim.state.ind. Two derived forms exist:
//   'change:<id>'     final value minus the quarter-0 value (percentage points)
//   'pctChange:<id>'  percentage change from quarter 0 to the final quarter
//   'max:<id>' / 'min:<id>' are not needed: use when 'all' with the right operator.

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

/** Keep real quarters only (drop synthetic pre-history and anything before quarter 0). */
export function missionHistory(history) {
  return (history || []).filter((h) => h && !h.synthetic && h.t >= 0);
}

function test(op, v, value) {
  if (v === null) return false;
  switch (op) {
    case '<': return v < value;
    case '>': return v > value;
    case '<=': return v <= value;
    case '>=': return v >= value;
    case 'between': return v >= value[0] && v <= value[1];
    default: return false;
  }
}

// How far a value is from satisfying the test (0 when satisfied). Used to pick the
// "worst" quarter for 'all' objectives and the "best" quarter for 'any' objectives.
function shortfall(op, v, value) {
  if (v === null) return Infinity;
  switch (op) {
    case '<': case '<=': return Math.max(0, v - value);
    case '>': case '>=': return Math.max(0, value - v);
    case 'between': return Math.max(0, value[0] - v, v - value[1]);
    default: return Infinity;
  }
}

function metricSeries(metric, hist) {
  if (metric.startsWith('change:')) {
    const key = metric.slice(7);
    const v0 = num(hist[0]?.[key]);
    return hist.map((h) => (v0 === null || num(h[key]) === null ? null : h[key] - v0));
  }
  if (metric.startsWith('pctChange:')) {
    const key = metric.slice(10);
    const v0 = num(hist[0]?.[key]);
    return hist.map((h) => (!v0 || num(h[key]) === null ? null : (h[key] / v0 - 1) * 100));
  }
  return hist.map((h) => num(h[metric]));
}

const fmt = (v, d = 1) => (v === null || v === undefined ? '–' : Number(v).toFixed(d));
const target = (o) => (o.op === 'between' ? `${o.value[0]} to ${o.value[1]}` : `${o.op} ${o.value}`);

/**
 * Evaluate a mission's objectives against its history.
 * @param mission  mission object (needs .objectives and .duration)
 * @param history  sim.history (synthetic entries and t<0 are ignored)
 * @returns [{ id, text, met, value, detail, pending, weight }]
 *   `pending` is true while the mission is still running and the objective
 *   cannot yet be settled (a 'final' objective, or an 'all' objective that is
 *   still being met). The report card should use the result after the final quarter.
 */
export function evaluateObjectives(mission, history) {
  const hist = missionHistory(history);
  const lastT = hist.length ? hist[hist.length - 1].t : 0;
  const finished = lastT >= (mission.duration ?? 0);
  return (mission.objectives || []).map((o) => {
    const series = metricSeries(o.metric, hist);
    const from = o.from ?? (o.when === 'final' ? 0 : 1);
    const to = o.to ?? Infinity;
    const idx = hist.map((h, i) => i).filter((i) => hist[i].t >= from && hist[i].t <= to && series[i] !== null);
    const weight = o.weight ?? 1;
    const base = { id: o.id, text: o.text, weight };
    if (!idx.length) return { ...base, met: false, value: null, pending: !finished, detail: 'No data yet.' };
    let met, value, detail, pending = false;
    if (o.when === 'all' || o.when === 'any') {
      // worst quarter for 'all', best quarter for 'any'
      let pick = idx[0];
      for (const i of idx) {
        const sf = shortfall(o.op, series[i], o.value), best = shortfall(o.op, series[pick], o.value);
        if (o.when === 'all' ? sf > best : sf < best) pick = i;
      }
      value = series[pick];
      if (o.when === 'all') {
        met = idx.every((i) => test(o.op, series[i], o.value));
        pending = met && !finished;
        detail = met ? `Met in every quarter so far (closest: ${fmt(value)} in quarter ${hist[pick].t}).`
          : `Missed in quarter ${hist[pick].t}: ${fmt(value)} (target ${target(o)}).`;
      } else {
        met = idx.some((i) => test(o.op, series[i], o.value));
        pending = !met && !finished;
        detail = met ? `Achieved in quarter ${hist[pick].t}: ${fmt(value)}.` : `Not yet achieved (best: ${fmt(value)}, target ${target(o)}).`;
      }
    } else if (o.when === 'average') {
      value = idx.reduce((a, i) => a + series[i], 0) / idx.length;
      met = test(o.op, value, o.value);
      pending = !finished;
      detail = `Average ${fmt(value)} over ${idx.length} quarter${idx.length === 1 ? '' : 's'} (target ${target(o)}).`;
    } else {
      const i = idx[idx.length - 1];
      value = series[i];
      met = test(o.op, value, o.value);
      pending = !finished;
      detail = `${finished ? 'Final' : 'Current'} value ${fmt(value)} (target ${target(o)}).`;
    }
    return { ...base, met, value, detail, pending };
  });
}

/** True when every objective (optionally only those with weight > 0) is met. */
export function allObjectivesMet(mission, history) {
  return evaluateObjectives(mission, history).every((r) => r.met);
}

// ---------------------------------------------------------------------------
// Economic performance report card (spec section 11, part A)
// ---------------------------------------------------------------------------

const clamp = (x) => Math.max(0, Math.min(100, Math.round(x)));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };

function band(score, words) {
  if (score >= 85) return words[0];
  if (score >= 65) return words[1];
  if (score >= 40) return words[2];
  return words[3];
}

/**
 * Score economic outcomes, 0–100 per category, each with a one-line comment.
 * This is deliberately separate from economic understanding: a good score here
 * can come from luck, and a poor score can follow a well-reasoned response to a
 * severe shock.
 */
export function economicPerformance(history, mission = {}) {
  const hist = missionHistory(history);
  const live = hist.filter((h) => h.t >= 1);
  const h = live.length ? live : hist;
  const first = hist[0] || {}, last = hist[hist.length - 1] || {};
  const target = 2.5;

  // Inflation stability: distance from the 2–3% target band, quarter by quarter.
  const piDev = h.map((x) => Math.max(0, Math.abs((x.cpi ?? target) - target) - 0.5));
  const inflationScore = clamp(100 - 22 * mean(piDev) - 6 * Math.max(...piDev, 0));
  const piComment = band(inflationScore, [
    'Inflation stayed in or very near the RBA\'s 2–3% target band.',
    'Inflation drifted outside the target band at times but did not stay there.',
    'Inflation spent long periods well away from the 2–3% target.',
    'Inflation was far from target for most of the period.',
  ]);

  // Growth: shortfalls below sustainable growth, and unsustainable overheating.
  const gShort = h.map((x) => Math.max(0, 1.8 - (x.gdpGrowth ?? 2.5)));
  const gOver = h.map((x) => Math.max(0, (x.outputGap ?? 0) - 1.5));
  const growthScore = clamp(100 - 18 * mean(gShort) - 15 * mean(gOver));
  const avgG = mean(h.map((x) => x.gdpGrowth ?? 0));
  const growthComment = mean(gOver) > mean(gShort) && mean(gOver) > 0.3
    ? `Average growth was ${avgG.toFixed(1)}%, but output ran above capacity, which is not sustainable.`
    : band(growthScore, [
      `Real GDP grew steadily (average ${avgG.toFixed(1)}% a year).`,
      `Growth averaged ${avgG.toFixed(1)}%, with some weak quarters.`,
      `Growth was weak for much of the period (average ${avgG.toFixed(1)}%).`,
      `The economy spent much of the period shrinking or barely growing (average ${avgG.toFixed(1)}%).`,
    ]);

  // Unemployment: cyclical unemployment (above the natural rate) is the main cost.
  const cyc = h.map((x) => (x.unemployment ?? 0) - (x.naturalRate ?? 4.5));
  const uScore = clamp(100 - 22 * mean(cyc.map((c) => Math.max(0, c - 0.3))) - 6 * mean(cyc.map((c) => Math.max(0, -c - 0.8))));
  const avgU = mean(h.map((x) => x.unemployment ?? 0));
  const uComment = band(uScore, [
    `Unemployment stayed close to its natural rate (average ${avgU.toFixed(1)}%).`,
    `Some cyclical unemployment persisted (average ${avgU.toFixed(1)}%).`,
    `Cyclical unemployment was high for a sustained period (average ${avgU.toFixed(1)}%).`,
    `Unemployment was very high relative to the natural rate (average ${avgU.toFixed(1)}%).`,
  ]);

  // Volatility: quarter-to-quarter swings in growth and inflation.
  const dG = [], dPi = [];
  for (let i = 1; i < hist.length; i++) { dG.push((hist[i].gdpGrowth ?? 0) - (hist[i - 1].gdpGrowth ?? 0)); dPi.push((hist[i].cpi ?? 0) - (hist[i - 1].cpi ?? 0)); }
  const vol = sd(dG) + sd(dPi);
  const volScore = clamp(100 - 45 * Math.max(0, vol - 0.4));
  const volComment = band(volScore, [
    'The economy moved smoothly with few sharp swings.',
    'There were some sharp quarter-to-quarter swings.',
    'Growth and inflation swung sharply from quarter to quarter.',
    'The economy was very volatile. Large or frequent policy reversals can add to this.',
  ]);

  // Fiscal sustainability: deficits beyond what the cycle explains, and rising debt.
  const avgBal = mean(h.map((x) => x.budgetGDP ?? 0));
  const avgGap = mean(h.map((x) => x.outputGap ?? 0));
  const structuralDeficit = -(avgBal - 0.35 * avgGap); // rough cyclical adjustment
  const debtRise = (last.debtGDP ?? 0) - (first.debtGDP ?? 0);
  const fiscalScore = clamp(100 - 9 * Math.max(0, structuralDeficit - 1.5) - 3 * Math.max(0, debtRise - 2));
  const fiscalComment = band(fiscalScore, [
    'The budget stayed on a sustainable footing.',
    `Deficits added to public debt (debt ${debtRise >= 0 ? 'up' : 'down'} ${Math.abs(debtRise).toFixed(1)} points of GDP), which may be reasonable in a downturn.`,
    `Large deficits pushed public debt up ${debtRise.toFixed(1)} points of GDP.`,
    `Debt rose ${debtRise.toFixed(1)} points of GDP. That would be hard to sustain.`,
  ]);

  // Scenario objectives (weighted share met)
  let objScore = null, objComment = 'This activity has no scenario-specific objectives.';
  if (mission.objectives?.length) {
    const res = evaluateObjectives(mission, history);
    const tw = res.reduce((a, r) => a + r.weight, 0) || 1;
    objScore = clamp(100 * res.reduce((a, r) => a + (r.met ? r.weight : 0), 0) / tw);
    const n = res.filter((r) => r.met).length;
    objComment = `${n} of ${res.length} mission objective${res.length === 1 ? '' : 's'} met.`;
  }

  return {
    inflationStability: { score: inflationScore, comment: piComment },
    growth: { score: growthScore, comment: growthComment },
    unemployment: { score: uScore, comment: uComment },
    volatility: { score: volScore, comment: volComment },
    fiscalSustainability: { score: fiscalScore, comment: fiscalComment },
    objectives: { score: objScore ?? 0, comment: objComment, applicable: objScore !== null },
    note: 'These scores measure economic outcomes only. They are not a measure of economic understanding: shocks and luck affect outcomes.',
  };
}
