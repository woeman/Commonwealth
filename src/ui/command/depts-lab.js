// Theory laboratory (parameter experiments) and counterfactual Timelines.
import { h, mount, download } from '../dom.js';
import { lineChart } from '../chart.js';
import { confirmBox, toast } from '../app.js';
import { Simulation } from '../../engine/sim.js';
import { PARAM_META, PARAMS } from '../../engine/params.js';
import { card, deptHead, indMeta, fmtInd, toCSV } from './common.js';
import { advanceQuarter } from './autogov.js';

const KEYS = ['gdpGrowth', 'cpi', 'unemployment', 'realWageGrowth', 'realGdpPerCapita', 'debtGDP', 'budgetGDP', 'priceToIncome', 'productivityGrowth', 'fsi', 'livingStandards', 'gini', 'cash', 'outputGap'];

function compareCharts(sim, runs, keys, startT) {
  return h('div', { class: 'cx-cmp-grid' }, keys.map((key) => {
    if (!runs.some((r) => Number.isFinite(r.sim.state.ind[key]))) return null;
    const recs = [];
    const maxLen = Math.max(...runs.map((r) => r.sim.history.length));
    for (let k = 0; k < maxLen; k++) {
      const t = runs[0].sim.history[k]?.t;
      if (t === undefined || t < startT - 8) continue;
      const rec = { t };
      runs.forEach((r, i) => { rec['r' + i] = r.sim.history.find((x) => x.t === t)?.[key]; });
      recs.push(rec);
    }
    return lineChart({ history: recs, series: runs.map((r, i) => ({ key: 'r' + i, label: r.label, dash: i ? ['', '6 3', '2 3', '8 3 2 3'][i] : null })), dateLabel: (t) => String(sim.dateOf(t).year), height: 170, title: indMeta(key).label, markers: [{ t: startT, label: 'branch' }], compact: true, legend: false });
  }));
}

function diffTable(runs, keys) {
  return h('div', { class: 'cx-table-wrap' }, h('table', { class: 'tbl' },
    h('thead', null, h('tr', null, h('th', null, 'At horizon'), ...runs.map((r) => h('th', { class: 'num' }, r.label)), runs.length > 1 ? h('th', { class: 'num' }, `${runs[1].label} − ${runs[0].label}`) : null)),
    h('tbody', null, keys.filter((k) => runs.some((r) => Number.isFinite(r.sim.state.ind[k]))).map((k) => {
      const v = runs.map((r) => r.sim.state.ind[k]);
      return h('tr', null, h('th', { scope: 'row' }, indMeta(k).label), ...v.map((x) => h('td', { class: 'num' }, fmtInd(k, x))), runs.length > 1 ? h('td', { class: 'num' }, Number.isFinite(v[1] - v[0]) ? (v[1] - v[0] >= 0 ? '+' : '−') + Math.abs(v[1] - v[0]).toFixed(2) : '—') : null);
    }))));
}

// ================================================================== Theory lab
export function theoryLabDept(cx) {
  const { sim, app } = cx;
  const entries = Object.entries(PARAM_META).filter(([, m]) => Array.isArray(m.lab));
  const mods = (cx.ui.labMods = cx.ui.labMods || {});
  const out = h('div', { class: 'cx-lab-out' });
  const horizon = cx.ui.labHorizon || 20;
  const rows = entries.map(([k, m]) => {
    const cur = sim.p[k];
    const v = mods[k] ?? cur;
    const step = (m.lab[1] - m.lab[0]) / 100;
    const read = h('output', { class: 'cx-read' }, (+v).toFixed(3));
    return h('div', { class: 'cx-ctl' + (mods[k] !== undefined ? ' changed' : '') },
      h('div', { class: 'cx-ctl-head' }, h('label', { for: 'lab-' + k }, m.label, h('span', { class: 'cx-basis b-' + m.basis }, m.basis)), h('span', { class: 'cx-ctl-val' }, read, h('span', { class: 'cx-was' }, `game ${(+cur).toFixed(3)}`))),
      h('input', { type: 'range', id: 'lab-' + k, min: m.lab[0], max: m.lab[1], step, value: v, onInput: (e) => { read.textContent = (+e.target.value).toFixed(3); }, onChange: (e) => { const nv = +e.target.value; read.textContent = nv.toFixed(3); if (Math.abs(nv - cur) < step / 2) delete mods[k]; else mods[k] = nv; e.target.closest('.cx-ctl')?.classList.toggle('changed', k in mods); } }),
      m.note ? h('p', { class: 'cx-help' }, m.note) : null);
  });
  const run = () => {
    const changed = Object.keys(mods);
    if (!changed.length) { toast('Move at least one parameter first.'); return; }
    const base = { ...structuredClone(sim.scenario) };
    const A = new Simulation(base);
    const B = new Simulation({ ...structuredClone(sim.scenario), params: { ...(sim.scenario.params || {}), ...mods } });
    for (let i = 0; i < horizon; i++) { advanceQuarter(A, { legislate: false }); advanceQuarter(B, { legislate: false }); }
    const runs = [{ label: 'Game parameters', sim: A }, { label: 'Modified theory', sim: B }];
    mount(out, h('p', { class: 'callout' }, `Both economies start from this scenario's opening quarter with identical shocks and default policy settings, and run ${horizon} quarters. Only the behavioural parameters differ: ${changed.map((k) => `${PARAM_META[k].label} ${(+sim.p[k]).toFixed(3)} → ${mods[k].toFixed(3)}`).join('; ')}.`),
      compareCharts(sim, runs, ['gdpGrowth', 'cpi', 'unemployment', 'cash', 'outputGap', 'debtGDP'], 0), diffTable(runs, ['gdpGrowth', 'cpi', 'unemployment', 'cash', 'outputGap', 'debtGDP']));
  };
  return h('div', { class: 'cx-dept' },
    deptHead('Theory laboratory', 'Behavioural assumptions', 'Economic outcomes depend on assumptions about behaviour. Change them explicitly here and compare. Changes never alter your current game silently: they run as a separate experiment, or start a new game that is labelled as modified.'),
    h('div', { class: 'cx-grid-2' },
      card('Model parameters', { kicker: 'Basis: empirical · calibrated · gameplay', tools: h('button', { class: 'btn small ghost', onClick: () => { cx.ui.labMods = {}; cx.refresh(); } }, 'Reset') },
        h('div', { class: 'cx-lab-params' }, rows)),
      h('div', { class: 'cx-stack' },
        card('Run the experiment', { kicker: 'Controlled comparison' },
          h('label', null, 'Horizon ', h('select', { onChange: (e) => { cx.ui.labHorizon = +e.target.value; } }, [8, 12, 20, 40].map((n) => h('option', { value: n, selected: n === horizon }, `${n} quarters`)))),
          h('div', { class: 'row wrap', style: { marginTop: '10px' } },
            h('button', { class: 'btn primary', onClick: run }, 'Compare with game parameters'),
            h('button', { class: 'btn', onClick: async () => {
              if (!Object.keys(mods).length) { toast('Move at least one parameter first.'); return; }
              if (!(await confirmBox('Start a NEW game from this scenario\'s opening quarter using the modified parameters? Your current game is autosaved first.', 'Start new game'))) return;
              cx.autosave();
              const sc = { ...structuredClone(sim.scenario), params: { ...(sim.scenario.params || {}), ...mods }, title: (sim.scenario.title || 'Scenario') + ' (modified theory)' };
              app.go('command', { sim: new Simulation(sc) });
            } }, 'Play a new game with these assumptions')),
          h('p', { class: 'cx-help' }, `Defaults are listed in the encyclopaedia. Parameters outside this list (e.g. ${Object.keys(PARAMS).slice(0, 3).join(', ')}) are fixed by calibration.`)),
        out)));
}

// ================================================================== Timelines
const ALTS = [
  { id: 'none', label: 'Current settings (no change)', policy: () => ({}) },
  { id: 'staged', label: 'Your staged decisions', policy: (s) => (s.pending ? structuredClone(s.pending) : {}) },
  { id: 'fiscal_exp', label: 'Fiscal expansion (+2% of GDP)', policy: (s) => ({ purchasesAdj: (s.effectivePolicy.purchasesAdj || 0) + 0.015, transfersAdj: (s.effectivePolicy.transfersAdj || 0) + 0.005 }) },
  { id: 'fiscal_con', label: 'Fiscal consolidation (−2% of GDP)', policy: (s) => ({ purchasesAdj: (s.effectivePolicy.purchasesAdj || 0) - 0.015, transfersAdj: (s.effectivePolicy.transfersAdj || 0) - 0.005 }) },
  { id: 'monetary_ease', label: 'Monetary stimulus: cash rate held 1.5 pts lower', policy: (s) => ({ rbaMode: 'player', cashRate: Math.max(0.1, s.state.cash - 1.5) }) },
  { id: 'monetary_tight', label: 'Monetary tightening: cash rate held 1.5 pts higher', policy: (s) => ({ rbaMode: 'player', cashRate: s.state.cash + 1.5 }) },
  { id: 'company_tax', label: 'Company tax cut to 20%', policy: () => ({ companyTax: 0.2 }) },
  { id: 'neg_gearing', label: 'Abolish negative gearing', policy: () => ({ negativeGearing: false }) },
  { id: 'zero_nom', label: 'Net overseas migration falls to zero', policy: () => ({ nom: 0 }) },
  { id: 'public_invest', label: 'Double infrastructure investment', policy: (s) => ({ spend: { infrastructure: s.effectivePolicy.spend.infrastructure * 2, transport: s.effectivePolicy.spend.transport * 2 } }) },
  { id: 'dereg', label: 'Radical deregulation', policy: () => ({ deregulation: 1, competition: -0.3 }) },
  { id: 'public_own', label: 'Extensive public ownership', policy: () => ({ publicOwnership: 1 }) },
  { id: 'land_tax', label: 'Land value tax replaces stamp duty', policy: () => ({ landTax: 1.0, stampDutySwitch: 1 }) },
];

export function timelinesDept(cx) {
  const { sim, app } = cx;
  const st = (cx.ui.tl = cx.ui.tl || { branches: ['none', sim.pending ? 'staged' : 'fiscal_exp'], horizon: 12, runs: null });
  const out = h('div', { class: 'cx-tl-out' });
  const keys = KEYS;
  const draw = () => {
    if (!st.runs) { mount(out, h('p', { class: 'muted' }, 'Choose branches and a horizon, then run.')); return; }
    const runs = st.runs;
    mount(out,
      h('p', { class: 'callout' }, `Branched at ${sim.dateLabel(st.t0)}; ${st.horizon} quarters simulated. All branches face the same external shocks (shared seed: ${sim.seed}); only endogenous behaviour differs. Legislation is assumed to pass.`),
      compareCharts(sim, runs, keys, st.t0 + 1),
      h('div', { class: 'legend' }, runs.map((r, i) => h('span', { class: 'key' }, h('i', { style: { borderTopColor: `var(--s${i + 1})`, borderTopStyle: i ? 'dashed' : 'solid' } }), `${String.fromCharCode(65 + i)}: ${r.label}`))),
      diffTable(runs, keys),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn small', onClick: () => {
          const rows = [['t', 'date', ...runs.flatMap((r, i) => keys.map((k) => `${String.fromCharCode(65 + i)}_${k}`))]];
          for (const rec of runs[0].sim.history.filter((x) => x.t >= st.t0)) rows.push([rec.t, sim.dateLabel(rec.t), ...runs.flatMap((r) => keys.map((k) => { const v = r.sim.history.find((x) => x.t === rec.t)?.[k]; return Number.isFinite(v) ? +v.toFixed(5) : ''; }))]);
          download('commonwealth-timelines.csv', toCSV(rows), 'text/csv');
        } }, 'Export comparison (CSV)'),
        runs.map((r, i) => h('button', { class: 'btn small ghost', onClick: async () => {
          if (!(await confirmBox(`Continue playing in timeline ${String.fromCharCode(65 + i)} (${r.label})? You will jump ${st.horizon} quarters ahead. Your current game is autosaved first.`, 'Continue in this timeline'))) return;
          cx.autosave();
          const s2 = r.sim; st.runs = null;
          app.go('command', { sim: s2 });
        } }, `Continue in ${String.fromCharCode(65 + i)}`))));
  };
  const run = () => {
    const runs = st.branches.map((id) => {
      const alt = ALTS.find((a) => a.id === id) || ALTS[0];
      const b = sim.clone();
      b.pending = null;
      const changes = alt.policy(sim);
      if (alt.id === 'staged' || alt.id === 'none') { if (alt.id === 'none') b.pending = null; else b.pending = changes && Object.keys(changes).length ? changes : null; }
      else if (Object.keys(changes).length) b.stage(changes, 'Timeline: ' + alt.label);
      for (let i = 0; i < st.horizon; i++) advanceQuarter(b, { legislate: false });
      return { label: alt.label, sim: b };
    });
    st.runs = runs; st.t0 = sim.state.t;
    draw();
  };
  const branchSel = st.branches.map((id, i) => h('div', { class: 'cx-branch' },
    h('span', { class: 'cx-branch-tag', style: { borderColor: `var(--s${i + 1})` } }, String.fromCharCode(65 + i)),
    h('select', { 'aria-label': `Timeline ${String.fromCharCode(65 + i)} policy`, onChange: (e) => { st.branches[i] = e.target.value; } }, ALTS.filter((a) => a.id !== 'staged' || sim.pending).map((a) => h('option', { value: a.id, selected: a.id === id }, a.label))),
    st.branches.length > 2 ? h('button', { class: 'btn small ghost', 'aria-label': `Remove timeline ${String.fromCharCode(65 + i)}`, onClick: () => { st.branches.splice(i, 1); cx.refresh(); } }, '✕') : null));
  setTimeout(draw, 0);
  return h('div', { class: 'cx-dept' },
    deptHead('Counterfactual timelines', 'Policy experiments', 'Branch the current economy, give each branch a different policy path, and run them forward. Branches share exogenous shocks, so differences come from policy and the economy\'s own response.'),
    card('Branches', { kicker: `From ${sim.dateLabel()}` },
      h('div', { class: 'cx-branches' }, branchSel),
      h('div', { class: 'row wrap' },
        st.branches.length < 4 ? h('button', { class: 'btn small', onClick: () => { st.branches.push('fiscal_con'); cx.refresh(); } }, 'Add branch') : null,
        h('label', null, 'Horizon ', h('select', { onChange: (e) => { st.horizon = +e.target.value; } }, [4, 8, 12, 20, 40, 80].map((n) => h('option', { value: n, selected: n === st.horizon }, `${n} quarters (${n / 4} yrs)`)))),
        h('button', { class: 'btn primary', 'data-test': 'run-timelines', onClick: run }, 'Run timelines'))),
    out);
}
