// Lecturer Studio: class summary built from many student result files (format 'commonwealth-result').
// Everything happens in this browser tab; no file is uploaded anywhere.
import { h, mount, fmt, download } from '../dom.js';
import { lineChart, PALETTE } from '../chart.js';
import { CONCEPTS } from '../../content/questions.js';
import { stripPlot, hbars, colourLegend } from './charts.js';
import { mean, toCSV, select, field } from './common.js';

export const RESULT_FORMAT = 'commonwealth-result';

/** Parse uploaded files; returns { ok:[result], bad:[name] }. */
export function parseResults(files) {
  const ok = [], bad = [];
  for (const f of files) {
    try {
      const o = JSON.parse(f.text);
      const arr = Array.isArray(o) ? o : [o];
      let n = 0;
      for (const r of arr) if (r && r.format === RESULT_FORMAT) { ok.push({ ...r, _file: f.name }); n++; }
      if (!n) bad.push(f.name);
    } catch { bad.push(f.name); }
  }
  return { ok, bad };
}

const OUTCOMES = [['unemployment', 'Unemployment (%)'], ['cpi', 'Inflation (%)'], ['gdpGrowth', 'GDP growth (%)'], ['outputGap', 'Output gap (%)'], ['cash', 'Cash rate (%)'], ['budgetGDP', 'Budget balance (% GDP)'], ['debtGDP', 'Federal debt (% GDP)']];

function rowFor(r, duration) {
  const p = r.understanding?.predictions || { right: 0, total: 0 };
  const objs = r.objectives || [];
  const series = r.series || [];
  const ser = (k) => series.filter((s) => s.t >= 1).map((s) => s[k]).filter(Number.isFinite);
  return {
    student: r.studentId || '(no ID)', file: r._file, group: r.group || '—', quarters: r.quarters ?? 0,
    completed: (r.quarters ?? 0) >= duration,
    predRight: p.right, predTotal: p.total, predPct: p.total ? (100 * p.right) / p.total : NaN,
    objMet: objs.filter((o) => o.met).length, objTotal: objs.length,
    misconceptions: r.understanding?.misconceptions?.length || 0,
    policyChanges: r.policyHistory?.length || 0,
    explanations: r.explanations?.length || 0,
    final: r.final || {},
    avgU: mean(ser('unemployment')), peakPi: Math.max(...ser('cpi')),
    debtChange: series.length ? series[series.length - 1].debtGDP - series[0].debtGDP : NaN,
    objectives: objs, r,
  };
}

/**
 * Render the class summary into host.
 * @param state { results: [], activityFilter, outcome } mutable view state kept by the Studio
 * @param cfg   the Studio's current activity (used for the expected duration and objective texts)
 */
export function renderClassSummary(host, state, cfg) {
  const all = state.results || [];
  if (!all.length) {
    mount(host, h('p', { class: 'muted' }, 'No result files imported yet. Students download their result (a .json file) from the report card at the end of the activity.'));
    return;
  }
  const acts = [...new Map(all.map((r) => [r.activityId, r.activityTitle || r.activityId])).entries()];
  if (!state.activityFilter || !acts.some(([id]) => id === state.activityFilter)) state.activityFilter = acts.find(([id]) => id === cfg.id)?.[0] || acts[0][0];
  const results = all.filter((r) => r.activityId === state.activityFilter);
  const duration = state.activityFilter === cfg.id ? cfg.duration : Math.max(...results.map((r) => r.quarters || 0));
  const rows = results.map((r) => rowFor(r, duration));
  const n = rows.length;
  const done = rows.filter((r) => r.completed).length;
  const predR = rows.reduce((a, r) => a + r.predRight, 0), predT = rows.reduce((a, r) => a + r.predTotal, 0);

  // ---- prediction accuracy by concept ----
  const byConcept = {};
  for (const r of results) for (const [k, v] of Object.entries(r.understanding?.byConcept || {})) {
    const c = byConcept[k] || (byConcept[k] = { right: 0, total: 0, students: 0 });
    c.right += v.right || 0; c.total += v.total ?? ((v.right || 0) + (v.wrong || 0)); c.students++;
  }
  const conceptItems = Object.entries(byConcept).filter(([, v]) => v.total).sort((a, b) => a[1].right / a[1].total - b[1].right / b[1].total)
    .map(([k, v]) => { const pct = (100 * v.right) / v.total; return { label: CONCEPTS[k]?.label || k, value: pct, note: `${pct.toFixed(0)}% (${v.right}/${v.total})`, color: pct >= 75 ? 'var(--good)' : pct >= 50 ? 'var(--warn)' : 'var(--bad)' }; });

  // ---- misconceptions ----
  const misc = new Map();
  for (const r of results) {
    const seen = new Set();
    for (const m of r.understanding?.misconceptions || []) {
      const key = m.note || m.prompt;
      const e = misc.get(key) || { note: key, concept: m.concept, count: 0, students: 0 };
      e.count++; if (!seen.has(key)) { e.students++; seen.add(key); }
      misc.set(key, e);
    }
  }
  const miscList = [...misc.values()].sort((a, b) => b.students - a.students || b.count - a.count).slice(0, 8);

  // ---- objectives met ----
  const objMap = new Map();
  for (const r of results) for (const o of r.objectives || []) {
    const e = objMap.get(o.id || o.text) || { text: o.text || o.id, met: 0, total: 0 };
    e.total++; if (o.met) e.met++;
    objMap.set(o.id || o.text, e);
  }
  const objItems = [...objMap.values()].map((e) => ({ label: e.text, value: (100 * e.met) / e.total, note: `${e.met}/${e.total} students`, color: 'var(--s2)' }));

  // ---- by group ----
  const groups = [...new Set(rows.map((r) => r.group))].sort();
  const outcome = state.outcome || 'unemployment';
  const outLabel = OUTCOMES.find((o) => o[0] === outcome)?.[1] || outcome;
  const strip = stripPlot(groups.map((g) => ({ label: g === '—' ? 'No group' : 'Group ' + g, values: rows.filter((r) => r.group === g).map((r) => ({ v: r.final[outcome], tip: `${r.student}: ${fmt.num(r.final[outcome], 2)}` })) })),
    { width: 480, title: `Final-quarter ${outLabel.toLowerCase()} by group`, ariaLabel: `Final ${outLabel} for each student, by group` });
  // mean path per group
  const maxT = Math.max(0, ...results.map((r) => (r.series || []).length ? r.series[r.series.length - 1].t : 0));
  const recs = [];
  for (let t = 0; t <= maxT; t++) {
    const rec = { t };
    for (const g of groups) {
      const vals = results.filter((r) => (r.group || '—') === g).map((r) => r.series?.find((s) => s.t === t)?.[outcome]).filter(Number.isFinite);
      rec['g_' + g] = vals.length ? mean(vals) : NaN;
    }
    recs.push(rec);
  }
  const pathChart = colourLegend(lineChart({ history: recs, series: groups.map((g) => ({ key: 'g_' + g, label: g === '—' ? 'No group (mean)' : `Group ${g} (mean)` })), unit: '', zero: true, height: 230, dateLabel: (t) => 'Q' + t, title: `Mean ${outLabel.toLowerCase()} by quarter`, bands: outcome === 'cpi' ? [{ from: 2, to: 3, label: 'target' }] : null }));
  const groupTable = h('table', { class: 'tbl' },
    h('thead', null, h('tr', null, ['Group', 'Students', 'Completed', 'Predictions correct', 'Avg unemployment', 'Peak inflation', 'Final GDP growth', 'Debt change (pts)'].map((x, i) => h('th', { class: i ? 'num' : null }, x)))),
    h('tbody', null, groups.map((g) => {
      const rs = rows.filter((r) => r.group === g);
      const pr = rs.reduce((a, r) => a + r.predRight, 0), pt = rs.reduce((a, r) => a + r.predTotal, 0);
      return h('tr', null, h('td', { class: 'nowrap' }, g === '—' ? 'No group' : 'Group ' + g), h('td', { class: 'num' }, rs.length), h('td', { class: 'num' }, `${rs.filter((r) => r.completed).length}/${rs.length}`),
        h('td', { class: 'num' }, pt ? `${((100 * pr) / pt).toFixed(0)}%` : '—'), h('td', { class: 'num' }, fmt.pct(mean(rs.map((r) => r.avgU)))), h('td', { class: 'num' }, fmt.pct(mean(rs.map((r) => r.peakPi)))),
        h('td', { class: 'num' }, fmt.pct(mean(rs.map((r) => r.final.gdpGrowth)))), h('td', { class: 'num' }, fmt.signed(mean(rs.map((r) => r.debtChange)), 1)));
    })));

  const seeds = [...new Set(results.map((r) => r.seed))];

  mount(host,
    acts.length > 1 ? field('Activity', select(acts.map(([id, t]) => [id, `${t} (${all.filter((r) => r.activityId === id).length})`]), state.activityFilter, (v) => { state.activityFilter = v; renderClassSummary(host, state, cfg); })) : null,
    h('div', { class: 'tt-stats' },
      stat('Result files', n), stat('Completed', `${done}/${n}`, `${duration} quarters`), stat('Prediction accuracy', predT ? `${((100 * predR) / predT).toFixed(0)}%` : '—', `${predR}/${predT} answers`),
      stat('Groups', groups.filter((g) => g !== '—').length || '—'), stat('Seeds', seeds.join(', '), seeds.length > 1 ? 'Different seeds: shocks differ!' : 'identical shocks')),
    seeds.length > 1 ? h('p', { class: 'callout warn' }, 'These results come from different random seeds, so outcome differences are not purely due to policy.') : null,
    h('div', { class: 'tt-grid2' },
      h('section', { class: 'panel' }, h('h3', null, 'Prediction accuracy by concept'), conceptItems.length ? hbars(conceptItems, { ariaLabel: 'Prediction accuracy by concept' }) : h('p', { class: 'muted' }, 'No predictions recorded.'),
        h('p', { class: 'muted small' }, 'Weakest concepts first. Predictions measure understanding; they are separate from economic outcomes.')),
      h('section', { class: 'panel' }, h('h3', null, 'Common misconceptions'), miscList.length ? h('ol', { class: 'tt-misc' }, miscList.map((m) => h('li', null, m.note, h('span', { class: 'muted small' }, ` · ${m.students} student${m.students === 1 ? '' : 's'}${m.concept ? ' · ' + (CONCEPTS[m.concept]?.label || m.concept) : ''}`)))) : h('p', { class: 'muted' }, 'No recognised misconceptions in these files.')),
    ),
    h('section', { class: 'panel' }, h('h3', null, 'Objectives met'), objItems.length ? hbars(objItems, { ariaLabel: 'Share of students meeting each objective' }) : h('p', { class: 'muted' }, 'This activity has no automatic objectives.')),
    h('section', { class: 'panel' }, h('div', { class: 'row wrap tt-between' }, h('h3', null, 'Outcomes by group'), field('Outcome', select(OUTCOMES, outcome, (v) => { state.outcome = v; renderClassSummary(host, state, cfg); }))),
      h('div', { class: 'tt-grid2' }, strip, pathChart), groupTable),
    h('section', { class: 'panel' }, h('div', { class: 'row wrap tt-between' }, h('h3', null, 'Class table'), h('button', { class: 'btn small', onClick: () => download(`class-summary-${state.activityFilter}.csv`, classCSV(rows), 'text/csv') }, 'Export CSV')),
      h('div', { class: 'tt-scroll' }, h('table', { class: 'tbl' },
        h('thead', null, h('tr', null, ['Student', 'Group', 'Quarters', 'Predictions', 'Objectives met', 'GDP growth', 'Inflation', 'Unemployment', 'Debt % GDP', 'Misconceptions', 'Policy changes'].map((x, i) => h('th', { class: i > 1 ? 'num' : null }, x)))),
        h('tbody', null, rows.map((r) => h('tr', null, h('td', { title: r.file }, r.student), h('td', null, r.group),
          h('td', { class: 'num' }, r.quarters, r.completed ? '' : ' (incomplete)'), h('td', { class: 'num' }, r.predTotal ? `${r.predRight}/${r.predTotal}` : '—'), h('td', { class: 'num' }, r.objTotal ? `${r.objMet}/${r.objTotal}` : '—'),
          h('td', { class: 'num' }, fmt.pct(r.final.gdpGrowth)), h('td', { class: 'num' }, fmt.pct(r.final.cpi)), h('td', { class: 'num' }, fmt.pct(r.final.unemployment)), h('td', { class: 'num' }, fmt.pct(r.final.debtGDP, 0)),
          h('td', { class: 'num' }, r.misconceptions), h('td', { class: 'num' }, r.policyChanges))))))),
  );
}

const stat = (label, value, sub) => h('div', { class: 'tt-stat' }, h('span', { class: 'kicker' }, label), h('strong', null, String(value)), sub ? h('span', { class: 'muted small' }, sub) : null);

export function classCSV(rows) {
  const objIds = [...new Set(rows.flatMap((r) => r.objectives.map((o) => o.id || o.text)))];
  const head = ['student', 'file', 'group', 'quarters', 'completed', 'predictions_right', 'predictions_total', 'prediction_pct', 'objectives_met', 'objectives_total',
    'final_gdpGrowth', 'final_cpi', 'final_unemployment', 'final_cash', 'final_outputGap', 'final_budgetGDP', 'final_debtGDP', 'avg_unemployment', 'peak_inflation', 'debt_change',
    'misconceptions', 'policy_changes', 'explanations', ...objIds.map((o) => 'obj_' + o)];
  const out = [head];
  for (const r of rows) {
    const f = r.final;
    out.push([r.student, r.file, r.group, r.quarters, r.completed ? 1 : 0, r.predRight, r.predTotal, r.predPct, r.objMet, r.objTotal,
      f.gdpGrowth, f.cpi, f.unemployment, f.cash, f.outputGap, f.budgetGDP, f.debtGDP, r.avgU, r.peakPi, r.debtChange,
      r.misconceptions, r.policyChanges, r.explanations, ...objIds.map((id) => { const o = r.objectives.find((x) => (x.id || x.text) === id); return o ? (o.met ? 1 : 0) : ''; })]);
  }
  return toCSV(out);
}
export { PALETTE };
