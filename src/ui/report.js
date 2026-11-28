// Report card: economic performance and economic understanding, kept separate (spec §11).
import { h, fmt, download } from './dom.js';
import { app, toast } from './app.js';
import { lineChart } from './chart.js';
import { economicPerformance, evaluateObjectives, allObjectivesMet } from '../edu/objectives.js';
import { reflectionQuestions, revisionTopics } from '../edu/reflection.js';
import { CONCEPTS } from '../content/questions.js';
import { VERSION } from './menu.js';

export const RESULT_FORMAT = 'commonwealth-result';

/** Build the exportable student result (also consumed by the Lecturer Studio importer). */
export function buildResult({ mission, sim, predictionLog = [], explanations = [], reflections = {} }) {
  const hist = sim.history.filter((r) => !r.synthetic && r.t >= 0);
  const marked = predictionLog.flatMap((p) => p.marked);
  const byConcept = {};
  for (const m of marked) { const c = byConcept[m.concept] || (byConcept[m.concept] = { right: 0, total: 0 }); c.total++; if (m.correct) c.right++; }
  return {
    format: RESULT_FORMAT, version: 1, appVersion: VERSION, completedAt: new Date().toISOString(),
    studentId: app.progress.studentId || '', activityId: mission.id, activityTitle: mission.title, group: mission.group || null,
    seed: sim.seed, quarters: sim.state.t,
    performance: economicPerformance(sim.history, mission),
    objectives: evaluateObjectives(mission, sim.history),
    understanding: {
      predictions: { right: marked.filter((m) => m.correct).length, total: marked.length },
      byConcept,
      misconceptions: marked.filter((m) => m.misconception).map((m) => ({ concept: m.concept, prompt: m.prompt, answer: m.answer, note: m.misconception })),
    },
    policyHistory: sim.policyHistory, explanations, reflections,
    final: pick(sim.state.ind),
    series: hist.map((r) => ({ t: r.t, gdpGrowth: r.gdpGrowth, cpi: r.cpi, unemployment: r.unemployment, cash: r.cash, outputGap: r.outputGap, budgetGDP: r.budgetGDP, debtGDP: r.debtGDP })),
  };
}
const pick = (ind) => Object.fromEntries(['gdpGrowth', 'cpi', 'unemployment', 'cash', 'outputGap', 'budgetGDP', 'debtGDP', 'condition'].map((k) => [k, ind[k]]));

export function resultCSV(r) {
  const head = ['quarter', 'gdpGrowth', 'cpi', 'unemployment', 'cash', 'outputGap', 'budgetGDP', 'debtGDP'];
  const lines = [`# ${r.activityTitle} · student ${r.studentId || '(not set)'} · seed ${r.seed} · ${r.completedAt}`, head.join(',')];
  for (const s of r.series) lines.push([s.t, ...head.slice(1).map((k) => (s[k] ?? '').toFixed?.(3) ?? '')].join(','));
  lines.push('', 'policy changes', 'quarter,change,note');
  for (const p of r.policyHistory) lines.push([p.t, '"' + p.changes.map((c) => c.label).join('; ').replace(/"/g, "'") + '"', '"' + (p.note || '').replace(/"/g, "'") + '"'].join(','));
  return lines.join('\n');
}

const scoreBar = (label, s) => h('div', { class: 'score-row' },
  h('span', { class: 'score-label' }, label),
  h('span', { class: 'score-bar', role: 'img', 'aria-label': `${label}: ${Math.round(s.score)} out of 100` }, h('i', { style: { width: `${Math.max(2, s.score)}%` }, class: s.score >= 75 ? 'good' : s.score >= 50 ? 'mid' : 'low' })),
  h('span', { class: 'score-num' }, Math.round(s.score)),
  h('span', { class: 'score-comment' }, s.comment));

export function reportScreen(root, params) {
  const { mission, sim } = params;
  const predictionLog = params.predictionLog || [];
  const reflections = {};
  const perf = economicPerformance(sim.history, mission);
  const objs = evaluateObjectives(mission, sim.history);
  const metAll = objs.length ? allObjectivesMet(mission, sim.history) : false;
  const marked = predictionLog.flatMap((p) => p.marked);
  const right = marked.filter((m) => m.correct).length;
  const byConcept = {};
  for (const m of marked) { const c = byConcept[m.concept] || (byConcept[m.concept] = { right: 0, wrong: 0 }); m.correct ? c.right++ : c.wrong++; }
  let revision = [];
  try { revision = revisionTopics({ ...app.progress.concepts, ...Object.fromEntries(Object.entries(byConcept).map(([k, v]) => [k, { right: v.right, wrong: v.wrong }])) }) || []; } catch (e) { console.error(e); }
  let reflect = [];
  try { reflect = reflectionQuestions(mission, sim.history, sim.policyHistory) || []; } catch (e) { console.error(e); }
  // record progress & achievements
  const prog = app.progress.missions[mission.id] || {};
  app.progress.missions[mission.id] = { completed: true, allMet: prog.allMet || metAll, best: Math.max(prog.best || 0, Math.round(avg(Object.values(perf).filter((x) => x?.score !== undefined).map((x) => x.score)))), at: Date.now() };
  app.saveProgress();
  if (metAll) app.unlock('mission-' + mission.id, `${mission.title}: all objectives met`);
  for (const a of mission.achievements || []) if (metAll) app.unlock(a, a.replace(/-/g, ' '));
  if (sim.policyHistory.length === 0 && metAll) app.unlock('masterly-inactivity', 'Masterly inactivity');

  const hist = sim.history.filter((r) => !r.synthetic);
  const L = app.settings.explanation;
  const debrief = mission.debrief ? (L === 'plain' ? mission.debrief.plain : mission.debrief.university || mission.debrief.plain) : null;
  const exportResult = (kind) => {
    const r = buildResult({ mission, sim, predictionLog, explanations: params.explanations, reflections });
    const base = `commonwealth-${mission.id}-${(r.studentId || 'student').replace(/[^\w-]+/g, '_')}`;
    if (kind === 'json') download(base + '.json', JSON.stringify(r, null, 2));
    else download(base + '.csv', resultCSV(r), 'text/csv');
    toast('Saved to your downloads folder. Nothing is uploaded.');
  };
  root.appendChild(h('div', { class: 'page report' },
    h('header', { class: 'page-head' },
      h('button', { class: 'btn ghost small no-print', onClick: () => app.go(app.embedded ? 'embedded' : 'campaign') }, '← Back'),
      h('div', null, h('p', { class: 'kicker' }, 'Report card'), h('h1', null, mission.title)),
      h('p', { class: 'lede' }, `${sim.dateLabel(0)} to ${sim.dateLabel()} · ${sim.state.t} quarters · seed ${sim.seed}`),
    ),
    h('div', { class: 'report-grid' },
      h('section', { class: 'panel' },
        h('h2', null, 'A. Economic performance'),
        h('p', { class: 'muted small' }, perf.note),
        scoreBar('Inflation stability', perf.inflationStability), scoreBar('Economic growth', perf.growth), scoreBar('Unemployment', perf.unemployment),
        scoreBar('Stability (volatility)', perf.volatility), scoreBar('Fiscal sustainability', perf.fiscalSustainability),
        perf.objectives.applicable ? scoreBar('Mission objectives', perf.objectives) : null,
        objs.length ? h('ul', { class: 'obj-list' }, objs.map((o) => h('li', { class: o.met ? 'met' : 'unmet' }, h('span', { class: 'tick' }, o.met ? '✓' : '✗'), o.text, o.detail ? h('span', { class: 'muted small' }, ' · ' + o.detail) : null))) : null,
      ),
      h('section', { class: 'panel' },
        h('h2', null, 'B. Economic understanding'),
        marked.length ? h('p', { class: 'big' }, `${right} / ${marked.length}`, h('span', { class: 'muted small' }, ' predictions correct')) : h('p', { class: 'muted' }, 'No predictions were made in this activity. Understanding is not assessed from economic outcomes alone.'),
        Object.keys(byConcept).length ? h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', null, 'Concept'), h('th', null, 'Correct'), h('th', null, 'Incorrect'))),
          h('tbody', null, Object.entries(byConcept).map(([k, v]) => h('tr', null, h('td', null, CONCEPTS[k]?.label || k), h('td', null, v.right), h('td', null, v.wrong))))) : null,
        marked.some((m) => m.misconception) ? [h('h3', null, 'Misconceptions to revisit'), h('ul', null, [...new Map(marked.filter((m) => m.misconception).map((m) => [m.misconception, m])).values()].map((m) => h('li', null, m.misconception)))] : null,
        revision.length ? [h('h3', null, 'Recommended revision'), h('ul', null, revision.slice(0, 5).map((r) => h('li', null, typeof r === 'string' ? r : `${r.label || r.concept}: ${r.revision || r.tip || ''}`)))] : null,
      ),
    ),
    h('section', { class: 'panel' },
      h('h2', null, 'Timeline'),
      lineChart({ history: hist, series: [{ key: 'gdpGrowth', label: 'GDP growth (%)' }, { key: 'cpi', label: 'Inflation (%)' }, { key: 'unemployment', label: 'Unemployment (%)' }, { key: 'cash', label: 'Cash rate (%)', dash: '5 4' }], zero: true, height: 260, unit: '%', bands: [{ from: 2, to: 3, label: 'inflation target' }], dateLabel: (t, long) => long ? sim.dateLabel(t) : 'Q' + t, markers: sim.policyHistory.map((p) => ({ t: p.t, label: '◆' })) }),
      h('h3', null, 'Your policy decisions'),
      sim.policyHistory.length ? h('ol', { class: 'policy-log' }, sim.policyHistory.map((p) => h('li', null, h('strong', null, p.date), ': ', p.changes.map((c) => c.label).join('; '), p.note ? h('p', { class: 'muted small' }, '“' + p.note + '”') : null))) : h('p', { class: 'muted' }, 'You did not change policy.'),
    ),
    debrief ? h('section', { class: 'panel debrief' }, h('h2', null, 'Debrief'), h('p', null, debrief)) : null,
    reflect.length ? h('section', { class: 'panel' }, h('h2', null, 'Reflection'), h('p', { class: 'muted small' }, 'Answer in your own words. Your answers are included in the exported result; they are not auto-marked.'),
      reflect.map((q, i) => h('label', { class: 'reflect' }, h('span', null, typeof q === 'string' ? q : q.prompt), h('textarea', { rows: 3, onInput: (e) => { reflections[i] = { q: typeof q === 'string' ? q : q.prompt, a: e.target.value }; } })))) : null,
    h('section', { class: 'panel no-print' },
      h('h2', null, 'Save your result'),
      h('label', null, 'Student ID or name (optional, stays on this device): ', h('input', { type: 'text', value: app.progress.studentId || '', onInput: (e) => { app.progress.studentId = e.target.value; app.saveProgress(); } })),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', onClick: () => exportResult('json') }, 'Download result (JSON for your lecturer)'),
        h('button', { class: 'btn', onClick: () => exportResult('csv') }, 'Download data (CSV)'),
        h('button', { class: 'btn', onClick: () => window.print() }, 'Print / save as PDF'),
        h('button', { class: 'btn ghost', onClick: () => app.go('foundations', { mission }) }, 'Try again'),
      ),
    ),
    achievementsBlock(),
  ));
}

function achievementsBlock() {
  const a = Object.keys(app.progress.achievements);
  if (!a.length) return null;
  return h('section', { class: 'panel' }, h('h2', null, 'Achievements'), h('div', { class: 'chips' }, a.map((id) => h('span', { class: 'chip gold' }, '★ ' + id.replace(/^mission-/, '').replace(/-/g, ' ')))));
}
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
export { fmt };
