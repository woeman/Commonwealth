// Economic Laboratory (spec §16, §33): controlled experiments from an identical starting point.
// Every run is a new Simulation with the same scenario and seed, so exogenous shocks are identical
// and any difference between runs is caused by the policy path alone.
import { h, mount, fmt, download, store } from './dom.js';
import { app, toast } from './app.js';
import { Simulation } from '../engine/sim.js';
import { PARAMS, PARAM_META, LAG_PRESETS } from '../engine/params.js';
import { LESSON_PRESETS } from '../content/presets.js';
import { lineChart, PALETTE } from './chart.js';
import { xyChart, colourLegend } from './teach/charts.js';
import { worldCompareView } from './living/worldCompare.js';
import { field, numInput, select, checkbox, textInput, toEngineInfl, mean, toCSV, IND_LABEL } from './teach/common.js';

const KEY = 'cw.lab.v1';

/** Changes are applied as "change by" relative to the policy in force at that quarter. */
export const LEVERS = [
  { key: 'spending', label: 'Government purchases', unit: '% of GDP', step: 0.5, apply: (p, v) => ({ purchasesAdj: p.purchasesAdj + v / 100 }) },
  { key: 'tax', label: 'Average income tax rate', unit: 'pts', step: 0.5, apply: (p, v) => ({ incomeTax: p.incomeTax + v / 100 }) },
  { key: 'transfers', label: 'Transfer payments', unit: '% of GDP', step: 0.5, apply: (p, v) => ({ transfersAdj: p.transfersAdj + v / 100 }) },
  { key: 'cash', label: 'Cash rate', unit: 'pts', step: 0.25, apply: (p, v) => ({ cashRate: Math.max(0.1, p.cashRate + v), rbaMode: 'player' }) },
  { key: 'infrastructure', label: 'Infrastructure programme', unit: '% of GDP', step: 0.25, apply: (p, v) => ({ programmes: { infrastructure: Math.max(0, p.programmes.infrastructure + v / 100) } }) },
  { key: 'training', label: 'Education and training programme', unit: '% of GDP', step: 0.25, apply: (p, v) => ({ programmes: { training: Math.max(0, p.programmes.training + v / 100) } }) },
  { key: 'research', label: 'Research and development programme', unit: '% of GDP', step: 0.25, apply: (p, v) => ({ programmes: { research: Math.max(0, p.programmes.research + v / 100) } }) },
  { key: 'apra', label: 'APRA serviceability buffer', unit: 'pts', step: 0.5, apply: (p, v) => ({ serviceabilityBuffer: Math.max(0, (p.serviceabilityBuffer ?? 3) + v) }) },
  ...[['confC', 'Household confidence'], ['confB', 'Business confidence'], ['exports', 'Export demand'], ['importPrice', 'Import prices'], ['costs', 'Production costs'], ['productivity', 'Productivity'], ['labour', 'Labour supply']]
    .map(([k, l]) => ({ key: 'lab.' + k, label: l, unit: '%', step: 1, hypothetical: true, apply: (p, v) => ({ lab: { [k]: (p.lab?.[k] ?? 0) + v / 100 } }) })),
];
const LEVER = Object.fromEntries(LEVERS.map((l) => [l.key, l]));

const BASES = [
  ['recession', 'Recession (growth −1.2%, inflation 1.4%, unemployment 7.2%)', { growth: -1.2, inflation: 1.4, unemployment: 7.2, cash: 3.6, confHalfLife: 10 }],
  ['steady', 'Steady growth (2.5%, 2.5%, 4.5%)', { growth: 2.5, inflation: 2.5, unemployment: 4.5, cash: 3.5, confHalfLife: 8 }],
  ['boom', 'Overheating boom (growth 4.3%, inflation 6.1%, unemployment 3.2%)', { growth: 4.3, inflation: 6.1, unemployment: 3.2, cash: 4.1, confHalfLife: 12 }],
];
const INDS = ['gdpGrowth', 'cpi', 'unemployment', 'cash', 'outputGap', 'realGDP', 'priceLevel', 'consumption', 'investment', 'netExports', 'budgetGDP', 'debtGDP', 'mortgageRate', 'aud'];
const OUTCOMES = [['cumGDP', 'Cumulative GDP gain vs baseline ($bn)'], ['peakPi', 'Peak inflation (%)'], ['avgU', 'Average unemployment (%)'], ['debtChange', 'Change in debt (pts of GDP)'], ['finalGrowth', 'Final GDP growth (%)']];

function defaults() {
  return {
    base: 'recession', profile: 'foundations', seed: 2027, horizon: 12, lags: 'simple',
    runs: [
      { name: 'No policy change', changes: [] },
      { name: 'Fiscal: +2% of GDP purchases', changes: [{ t: 1, key: 'spending', v: 2 }] },
      { name: 'Monetary: cash rate −1.5 pts', changes: [{ t: 1, key: 'cash', v: -1.5 }] },
      { name: 'Both together', changes: [{ t: 1, key: 'spending', v: 2 }, { t: 1, key: 'cash', v: -1.5 }] },
    ],
    show: ['gdpGrowth', 'cpi', 'unemployment', 'debtGDP'], view: 'levels', baseline: 0,
    sens: { param: 'mpc', outcome: 'cumGDP', run: 1, steps: 7 },
  };
}

export function scenarioFor(cfg, params) {
  let sc;
  if (cfg.base.startsWith('preset:')) {
    const p = LESSON_PRESETS.find((x) => x.id === cfg.base.slice(7));
    sc = structuredClone(p?.scenario || {});
  } else {
    const b = (BASES.find((x) => x[0] === cfg.base) || BASES[0])[2];
    sc = { init: { ...b, inflation: toEngineInfl(b.inflation) }, scripted: [] };
  }
  return { ...sc, id: 'lab', title: 'Laboratory', profile: cfg.profile, seed: cfg.seed >>> 0, lags: cfg.lags, start: sc.start || { year: 2027, q: 1 }, params: { ...(sc.params || {}), ...(params || {}) } };
}

export function simulateRun(scenario, run, horizon) {
  const sim = new Simulation(scenario);
  for (let t = 1; t <= horizon; t++) {
    for (const c of run.changes.filter((x) => x.t === t)) { const L = LEVER[c.key]; if (L && Number.isFinite(c.v) && c.v !== 0) sim.stage(L.apply(sim.effectivePolicy, c.v)); }
    sim.step();
  }
  return sim;
}

export function runStats(sim, base) {
  const H = sim.history.filter((r) => !r.synthetic && r.t >= 1);
  const B = base.history.filter((r) => !r.synthetic && r.t >= 1);
  const h0 = sim.history.find((r) => r.t === 0);
  const last = H[H.length - 1];
  return {
    cumGDP: H.reduce((a, r, i) => a + (r.realGDP - (B[i]?.realGDP ?? r.realGDP)) / 4, 0),
    peakPi: Math.max(...H.map((r) => r.cpi)), avgU: mean(H.map((r) => r.unemployment)),
    debtChange: last.debtGDP - h0.debtGDP, finalGrowth: last.gdpGrowth, finalBudget: last.budgetGDP, finalCash: last.cash,
  };
}

const describeChange = (c) => { const L = LEVER[c.key]; return L ? `${L.hypothetical ? '[hypothetical] ' : ''}${L.label} ${c.v >= 0 ? '+' : '−'}${Math.abs(c.v)} ${L.unit} at Q${c.t}` : c.key; };

export function labScreen(root) {
  const cfg = { ...defaults(), ...store.get(KEY, {}) };
  const save = () => store.set(KEY, cfg);
  let sims = [], mode = 'compare';
  const setup = h('div', { class: 'lab-setup' });
  const out = h('div', { class: 'lab-out', 'aria-live': 'polite' });
  const modeTabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Laboratory mode' });

  root.appendChild(h('div', { class: 'page tt-page lab' },
    h('header', { class: 'page-head' },
      h('button', { class: 'btn ghost small', onClick: () => app.go('menu') }, '← Menu'),
      h('p', { class: 'kicker' }, 'Experiments'), h('h1', null, 'Economic Laboratory'),
      h('p', { class: 'lede' }, 'Run several policy paths from an identical starting point. Every run uses the same seed, so the shocks are identical and differences come only from policy.')),
    modeTabs,
    h('div', { class: 'lab-layout' }, setup, out)));

  function renderTabs() {
    mount(modeTabs, [['compare', 'Compare policy paths'], ['sensitivity', 'Parameter sensitivity']].map(([id, l]) => h('button', { role: 'tab', class: 'tab' + (mode === id ? ' on' : ''), 'aria-selected': String(mode === id), onClick: () => { mode = id; renderTabs(); renderSetup(); runAll(); } }, l)));
  }

  function leverSelect(c, k, j) {
    const sel = h('select', { 'aria-label': `Run ${k + 1}, change ${j + 1}: what changes`, onChange: (e) => { c.key = e.target.value; c.v = LEVER[c.key].step * (c.v < 0 ? -1 : 1); save(); renderSetup(); } },
      h('optgroup', { label: 'Policy instruments' }, LEVERS.filter((l) => !l.hypothetical).map((l) => h('option', { value: l.key, selected: l.key === c.key }, l.label))),
      h('optgroup', { label: 'Hypothetical conditions (not policy)' }, LEVERS.filter((l) => l.hypothetical).map((l) => h('option', { value: l.key, selected: l.key === c.key }, l.label + ' (hypothetical)'))));
    return sel;
  }

  function renderSetup() {
    const runsUI = cfg.runs.map((r, k) => h('section', { class: 'panel lab-run', style: { borderLeftColor: PALETTE[k % PALETTE.length] } },
      h('div', { class: 'row wrap tt-between' },
        h('div', { class: 'tt-field grow' }, h('label', { for: 'run-name-' + k }, `Run ${k + 1} name`), textInput(r.name, (v) => { r.name = v; save(); }, { id: 'run-name-' + k })),
        cfg.runs.length > 2 ? h('button', { class: 'btn small danger', onClick: () => { cfg.runs.splice(k, 1); cfg.baseline = Math.min(cfg.baseline, cfg.runs.length - 1); save(); renderSetup(); } }, 'Remove run') : null),
      r.changes.length ? h('ul', { class: 'lab-changes' }, r.changes.map((c, j) => h('li', { class: 'row wrap' + (LEVER[c.key]?.hypothetical ? ' hypo' : '') },
        h('label', { class: 'small' }, 'Quarter ', numInput(c.t, (v) => { c.t = Math.max(1, Math.min(cfg.horizon, Math.round(v))); save(); }, { step: 1, min: 1, max: cfg.horizon, width: '4.5em', 'aria-label': `Run ${k + 1}, change ${j + 1}: quarter` })),
        leverSelect(c, k, j),
        h('label', { class: 'small' }, 'by ', numInput(c.v, (v) => { c.v = v; save(); }, { step: LEVER[c.key]?.step || 0.25, width: '5.5em', 'aria-label': `Run ${k + 1}, change ${j + 1}: amount in ${LEVER[c.key]?.unit}` }), ' ', LEVER[c.key]?.unit),
        LEVER[c.key]?.hypothetical ? h('span', { class: 'chip lab-hypo' }, 'hypothetical') : null,
        h('button', { class: 'btn small ghost', 'aria-label': `Remove change ${j + 1} from run ${k + 1}`, onClick: () => { r.changes.splice(j, 1); save(); renderSetup(); } }, '✕')))) : h('p', { class: 'muted small' }, 'No changes: policy stays as it starts.'),
      h('button', { class: 'btn small', onClick: () => { r.changes.push({ t: 1, key: 'spending', v: 1 }); save(); renderSetup(); } }, '+ Add change')));

    const p = PARAM_META[cfg.sens.param];
    mount(setup,
      h('section', { class: 'panel' }, h('h2', null, 'Starting point'),
        field('Scenario', select([...BASES.map(([id, l]) => [id, l]), ...LESSON_PRESETS.map((x) => ['preset:' + x.id, 'Preset: ' + x.title])], cfg.base, (v) => { cfg.base = v; save(); })),
        h('div', { class: 'tt-grid3' },
          field('Complexity', select([['foundations', 'Foundations (controlled)'], ['policymaker', 'Policymaker (shocks, floating dollar, RBA rule)']], cfg.profile, (v) => { cfg.profile = v; save(); renderSetup(); })),
          field('Seed', numInput(cfg.seed, (v) => { cfg.seed = Math.abs(Math.round(v)); save(); }, { step: 1, min: 0 })),
          field('Horizon (quarters)', numInput(cfg.horizon, (v) => { cfg.horizon = Math.max(2, Math.min(40, Math.round(v))); save(); }, { step: 1, min: 2, max: 40 })),
          field('Lags', select(Object.keys(LAG_PRESETS).map((k) => [k, k[0].toUpperCase() + k.slice(1)]), cfg.lags, (v) => { cfg.lags = v; save(); }))),
        cfg.profile === 'policymaker' ? h('p', { class: 'callout' }, 'Policymaker: the RBA follows its own rule unless a run changes the cash rate (then you take control from that quarter). Random shocks are drawn from the seed, so they are identical in every run. Income tax in this profile uses brackets, so the average-rate lever has little effect.') : null),
      mode === 'compare' ? [
        h('h2', { class: 'lab-h' }, 'Policy paths (2–4 runs)'), runsUI,
        cfg.runs.length < 4 ? h('button', { class: 'btn small', onClick: () => { cfg.runs.push({ name: `Run ${cfg.runs.length + 1}`, changes: [] }); save(); renderSetup(); } }, '+ Add run') : null,
      ] : h('section', { class: 'panel' }, h('h2', null, 'Parameter sensitivity'),
        h('p', { class: 'muted small' }, 'Vary one behavioural assumption over its laboratory range, keep everything else identical, and see how an outcome changes. A parameter change does not reproduce a whole school of thought; it isolates one assumption.'),
        field('Parameter', select(Object.entries(PARAM_META).filter(([, m]) => m.lab).map(([k, m]) => [k, `${m.label} (${m.basis})`]), cfg.sens.param, (v) => { cfg.sens.param = v; save(); renderSetup(); })),
        p ? h('p', { class: 'muted small' }, `Range ${p.lab[0]}–${p.lab[1]}; default ${fmtP(PARAMS[cfg.sens.param])}. ${p.note || ''}`) : null,
        field('Outcome', select(OUTCOMES, cfg.sens.outcome, (v) => { cfg.sens.outcome = v; save(); })),
        field('Policy path to test', select(cfg.runs.map((r, k) => [k, r.name]), cfg.sens.run, (v) => { cfg.sens.run = +v; save(); })),
        field('Baseline for gains', select(cfg.runs.map((r, k) => [k, r.name]), cfg.baseline, (v) => { cfg.baseline = +v; save(); })),
        field('Number of values', numInput(cfg.sens.steps, (v) => { cfg.sens.steps = Math.max(3, Math.min(11, Math.round(v))); save(); }, { step: 1, min: 3, max: 11 }))),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn primary big', onClick: runAll }, mode === 'compare' ? '▶ Run all experiments' : '▶ Run sensitivity analysis'),
        h('button', { class: 'btn ghost small', onClick: () => { Object.assign(cfg, defaults()); save(); renderSetup(); runAll(); } }, 'Reset laboratory')),
    );
  }

  function runAll() {
    try {
      if (mode === 'sensitivity') return runSensitivity();
      const sc = scenarioFor(cfg);
      sims = cfg.runs.map((r) => simulateRun(sc, r, cfg.horizon));
      renderCompare();
    } catch (e) { console.error(e); mount(out, h('p', { class: 'callout warn' }, 'The experiment could not run: ' + e.message)); }
  }

  function renderCompare() {
    const b = Math.min(cfg.baseline, sims.length - 1);
    const base = sims[b];
    const stats = sims.map((s) => runStats(s, base));
    const recs = [];
    for (let t = 0; t <= cfg.horizon; t++) {
      const rec = { t };
      sims.forEach((s, k) => { const r = s.history.find((x) => x.t === t && !x.synthetic); const rb = base.history.find((x) => x.t === t && !x.synthetic); for (const id of INDS) { rec[`${id}_${k}`] = r?.[id]; rec[`d_${id}_${k}`] = r && rb ? r[id] - rb[id] : NaN; } });
      recs.push(rec);
    }
    const diff = cfg.view === 'diff';
    const charts = cfg.show.map((id) => {
      const info = IND_LABEL[id] || { label: id, unit: '' };
      const series = sims.map((_, k) => ({ key: (diff ? 'd_' : '') + `${id}_${k}`, label: cfg.runs[k].name, dash: k === b ? '6 4' : null })).filter((_, k) => !(diff && k === b));
      return colourLegend(lineChart({ history: recs, series, zero: diff || ['gdpGrowth', 'outputGap', 'budgetGDP', 'netExports'].includes(id), height: 210, dateLabel: (t, long) => (long ? sims[0].dateLabel(t) : 'Q' + t), unit: '',
        title: diff ? `${info.label}: difference from “${cfg.runs[b].name}” (${info.unit === '%' ? 'pts' : info.unit})` : `${info.label} (${info.unit})`,
        markers: diff ? [] : [...new Set(cfg.runs.flatMap((r) => r.changes.map((c) => c.t)))].map((t) => ({ t, label: '◆' })),
        bands: !diff && id === 'cpi' ? [{ from: 2, to: 3, label: 'target' }] : null }));
    });
    const shocks = sims[0].news.filter((n) => n.kind === 'event');
    const hasHypo = cfg.runs.some((r) => r.changes.some((c) => LEVER[c.key]?.hypothetical));
    mount(out,
      h('section', { class: 'panel' }, h('div', { class: 'row wrap tt-between' }, h('h2', null, 'Results'),
        h('div', { class: 'row wrap' },
          field('Baseline', select(cfg.runs.map((r, k) => [k, r.name]), b, (v) => { cfg.baseline = +v; save(); renderCompare(); })),
          h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Chart view' }, [['levels', 'Levels'], ['diff', 'Difference from baseline']].map(([v, l]) => h('button', { role: 'tab', class: 'tab' + (cfg.view === v ? ' on' : ''), 'aria-selected': String(cfg.view === v), onClick: () => { cfg.view = v; save(); renderCompare(); } }, l))))),
        h('div', { class: 'tt-scroll' }, h('table', { class: 'tbl lab-table' },
          h('thead', null, h('tr', null, ['Run', 'Policy path', 'Cumulative GDP gain vs baseline', 'Peak inflation', 'Average unemployment', 'Change in debt', 'Final GDP growth', 'Final cash rate'].map((x, i) => h('th', { class: i > 1 ? 'num' : null }, x)))),
          h('tbody', null, sims.map((s, k) => h('tr', null,
            h('td', null, h('span', { class: 'lab-swatch', style: { background: PALETTE[k % PALETTE.length] } }), cfg.runs[k].name, k === b ? h('span', { class: 'muted small' }, ' (baseline)') : null),
            h('td', { class: 'small' }, cfg.runs[k].changes.length ? cfg.runs[k].changes.map(describeChange).join('; ') : 'none'),
            h('td', { class: 'num' }, k === b ? '—' : fmt.signedBn(stats[k].cumGDP, 0)), h('td', { class: 'num' }, fmt.pct(stats[k].peakPi)), h('td', { class: 'num' }, fmt.pct(stats[k].avgU, 2)),
            h('td', { class: 'num' }, fmt.signed(stats[k].debtChange, 1, ' pts')), h('td', { class: 'num' }, fmt.pct(stats[k].finalGrowth)), h('td', { class: 'num' }, fmt.pct(stats[k].finalCash, 2))))))),
        h('p', { class: 'muted small' }, `Quarters 1–${cfg.horizon}, seed ${cfg.seed}. Cumulative GDP gain adds up each quarter's real output difference from the baseline (2026 dollars). `,
          shocks.length ? `Shocks in every run: ${[...new Set(shocks.map((n) => n.title))].join(', ')}.` : 'No exogenous shocks occurred.'),
        hasHypo ? h('p', { class: 'callout warn' }, 'Some runs change hypothetical conditions (confidence, export demand, costs…). These are not policy instruments: no government or central bank controls them directly.') : null,
        h('div', { class: 'row wrap' }, h('button', { class: 'btn small ghost', onClick: () => exportCSV(recs, stats) }, 'Export results (CSV)'))),
      worldPanel(b),
      h('section', { class: 'panel' }, h('h3', null, 'Indicators to chart'),
        h('div', { class: 'tt-checks' }, INDS.map((id) => checkbox(IND_LABEL[id]?.label || id, cfg.show.includes(id), (v) => { cfg.show = v ? [...cfg.show, id] : cfg.show.filter((x) => x !== id); save(); renderCompare(); })))),
      h('div', { class: 'lab-charts' }, charts.map((c) => h('section', { class: 'panel' }, c))));
  }

  // v0.3: the physical worlds two runs build, reconstructed from each run's own history
  function worldPanel(b) {
    if (sims.length < 2) return null;
    const others = cfg.runs.map((r, k) => [k, r.name]).filter(([k]) => k !== b);
    let pick = others.some(([k]) => k === cfg.worldRun) ? cfg.worldRun : others[0][0];
    const slot = h('div', { 'data-test': 'lab-worlds' });
    const show = () => { slot.replaceChildren(worldCompareView([sims[b], sims[pick]], [cfg.runs[b].name, cfg.runs[pick].name])); };
    return h('section', { class: 'panel' },
      h('div', { class: 'row wrap tt-between' }, h('h3', null, 'The worlds these runs build'),
        h('div', { class: 'row wrap' },
          field('Compare the baseline with', select(others, pick, (v) => { pick = +v; cfg.worldRun = pick; save(); if (slot.firstChild) show(); })),
          h('button', { class: 'btn small', 'data-test': 'lab-worlds-show', onClick: show }, 'Show side by side'))),
      h('p', { class: 'muted small' }, 'The same seed and shocks in both runs, so any difference in what gets built comes from the policy path.'),
      slot);
  }

  function exportCSV(recs, stats) {
    const head = ['quarter', ...sims.flatMap((_, k) => INDS.map((id) => `${cfg.runs[k].name} | ${id}`))];
    const rows = [head, ...recs.map((r) => [r.t, ...sims.flatMap((_, k) => INDS.map((id) => r[`${id}_${k}`]))])];
    rows.push([], ['run', 'cumulative GDP gain $bn', 'peak inflation', 'average unemployment', 'debt change pts', 'final growth']);
    stats.forEach((s, k) => rows.push([cfg.runs[k].name, s.cumGDP, s.peakPi, s.avgU, s.debtChange, s.finalGrowth]));
    download('laboratory-results.csv', `# COMMONWEALTH laboratory · seed ${cfg.seed} · ${cfg.profile}\n` + toCSV(rows), 'text/csv');
  }

  function runSensitivity() {
    const { param, outcome, steps } = cfg.sens;
    const meta = PARAM_META[param];
    if (!meta?.lab) { toast('Choose a parameter with a laboratory range.'); return; }
    const run = cfg.runs[Math.min(cfg.sens.run, cfg.runs.length - 1)];
    const baseRun = cfg.runs[Math.min(cfg.baseline, cfg.runs.length - 1)];
    const [lo, hi] = meta.lab;
    const vals = Array.from({ length: steps }, (_, i) => lo + ((hi - lo) * i) / (steps - 1));
    const pts = [], basePts = [];
    for (const v of vals) {
      const sc = scenarioFor(cfg, { [param]: v });
      const sb = simulateRun(sc, baseRun, cfg.horizon), sr = simulateRun(sc, run, cfg.horizon);
      pts.push([v, runStats(sr, sb)[outcome]]);
      basePts.push([v, runStats(sb, sb)[outcome]]);
    }
    const oLabel = OUTCOMES.find((o) => o[0] === outcome)[1];
    const series = [{ label: run.name, points: pts }];
    if (outcome !== 'cumGDP' && run !== baseRun) series.push({ label: baseRun.name, points: basePts, dash: '6 4' });
    const span = Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]));
    mount(out, h('section', { class: 'panel' }, h('h2', null, `${oLabel} as “${meta.label}” varies`),
      xyChart({ series, xLabel: meta.label, yLabel: oLabel, marker: PARAMS[param], markerLabel: 'default', height: 280 }),
      h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', null, meta.label), h('th', { class: 'num' }, `${run.name}`), series[1] ? h('th', { class: 'num' }, baseRun.name) : null)),
        h('tbody', null, pts.map((p, i) => h('tr', null, h('td', null, fmtP(p[0]), Math.abs(p[0] - PARAMS[param]) < (hi - lo) / (steps * 2) ? h('span', { class: 'muted small' }, ' ≈ default') : null), h('td', { class: 'num' }, fmt.num(p[1], 2)), series[1] ? h('td', { class: 'num' }, fmt.num(basePts[i][1], 2)) : null)))),
      h('p', { class: 'muted small' }, `Across the range the outcome varies by ${fmt.num(span, 2)}. Same seed (${cfg.seed}) and horizon (${cfg.horizon} quarters) in every run; only the parameter changes. Basis of this parameter: ${meta.basis}.`)));
  }

  renderTabs(); renderSetup(); runAll();
}
const fmtP = (v) => (typeof v === 'number' ? (+v.toFixed(3)).toString() : '—');

export function register(a) { a.register('lab', labScreen); }
