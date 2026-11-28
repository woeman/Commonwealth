// Prediction drill: a random policy change in a fresh Foundations simulation, then the
// standard prediction questions with answers taken from the model's own comparative static.
import { h, mount, fmt } from '../dom.js';
import { Simulation } from '../../engine/sim.js';
import { buildPredictions, markPredictions } from '../../edu/predictions.js';
import { adasDiagram } from '../adas.js';
import { toEngineInfl } from './common.js';

const STARTS = [
  ['in recession', { growth: -1.2, inflation: 1.4, unemployment: 7.2, cash: 3.6, confHalfLife: 10 }],
  ['growing steadily', { growth: 2.5, inflation: 2.5, unemployment: 4.5, cash: 3.5, confHalfLife: 8 }],
  ['overheating', { growth: 4.3, inflation: 6.1, unemployment: 3.2, cash: 4.1, confHalfLife: 12 }],
  ['slowing', { growth: 1.0, inflation: 2.2, unemployment: 5.4, cash: 3.85, confHalfLife: 8 }],
];
const POLICIES = [
  (p) => ({ cashRate: +(p.cashRate - 1).toFixed(2) }),
  (p) => ({ cashRate: +(p.cashRate + 0.75).toFixed(2) }),
  (p) => ({ purchasesAdj: p.purchasesAdj + 0.01 }),
  (p) => ({ purchasesAdj: p.purchasesAdj - 0.01 }),
  (p) => ({ incomeTax: p.incomeTax - 0.02 }),
  (p) => ({ incomeTax: p.incomeTax + 0.02 }),
  (p) => ({ transfersAdj: p.transfersAdj + 0.01 }),
];

export function predictionDrill(host, app) {
  const box = h('div', { class: 'drill' });
  host.appendChild(box);
  let n = 0, total = { right: 0, n: 0 };

  function fresh() {
    const [cond, init] = STARTS[Math.floor(Math.random() * STARTS.length)];
    const seed = 1000 + Math.floor(Math.random() * 90000);
    const sim = new Simulation({ profile: 'foundations', seed, lags: 'simple', init: { ...init, inflation: toEngineInfl(init.inflation) }, scripted: [], randomEvents: false, noise: 0 });
    let pol = POLICIES[Math.floor(Math.random() * POLICIES.length)];
    // keep the drill sensible: do not cut rates below the floor
    if (sim.policy.cashRate < 1.2) pol = POLICIES[1];
    sim.stage(pol(sim.policy));
    const { questions, cls, preview } = buildPredictions(sim, 0);
    const answers = [];
    const ind = sim.state.ind;
    const form = h('form', { class: 'drill-form', onSubmit: (e) => { e.preventDefault(); submit(); } },
      questions.map((q, i) => h('fieldset', { class: 'drill-q' }, h('legend', null, `${i + 1}. ${q.prompt}`),
        h('div', { class: 'drill-opts' }, q.options.map((o, k) => h('label', { class: 'drill-opt' }, h('input', { type: 'radio', name: `dq${n}-${i}`, value: k, onChange: () => { answers[i] = k; } }), ' ', o))))),
      h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Submit predictions')));
    const after = h('div', { 'aria-live': 'polite' });
    mount(box,
      h('section', { class: 'panel' },
        h('p', { class: 'kicker' }, `Drill ${++n}${total.n ? ` · so far ${total.right}/${total.n} correct` : ''}`),
        h('h2', null, `The economy is ${cond}. The authorities ${cls.parts.map((p) => p.label).join(' and ')}.`),
        h('p', { class: 'muted' }, `Now: GDP growth ${fmt.pct(ind.gdpGrowth)}, inflation ${fmt.pct(ind.cpi)}, unemployment ${fmt.pct(ind.unemployment)}, cash rate ${fmt.pct(ind.cash, 2)}. Predict the short-run effects next quarter, other things being equal.`),
        form, after));
    function submit() {
      if (answers.filter((a) => a !== undefined).length < questions.length) { mount(after, h('p', { class: 'callout warn' }, 'Answer every question first.')); return; }
      const marked = markPredictions(questions, answers);
      const right = marked.filter((m) => m.correct).length;
      total.right += right; total.n += marked.length;
      marked.forEach((m) => app.recordConcept(m.concept, m.correct));
      app.progress.predictions.right += right; app.progress.predictions.total += marked.length; app.saveProgress();
      form.querySelectorAll('input, button').forEach((x) => { x.disabled = true; });
      if (app.setting('feedback') === false) {
        mount(after, h('p', { class: 'callout' }, 'Predictions recorded. Feedback is switched off for this activity.'), h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: fresh }, 'New drill ▸')));
        return;
      }
      mount(after,
        h('p', { class: 'score' }, `You predicted ${right} of ${marked.length} correctly.`),
        h('ol', { class: 'pred-results' }, marked.map((r) => h('li', { class: r.correct ? 'ok' : 'bad' },
          h('p', null, h('strong', null, r.prompt)),
          h('p', null, r.correct ? '✓ ' : '✗ ', `Your answer: ${r.answer ?? 'no answer'}`, r.correct ? '' : ` · Model answer: ${r.correctAnswer}`),
          r.misconception ? h('p', { class: 'callout warn' }, h('strong', null, 'Misconception: '), r.misconception) : null,
          h('p', { class: 'muted small' }, r.explain)))),
        h('h3', null, 'What the model shows'),
        adasDiagram({ before: { c: preview.cBase, sol: preview.sBase }, after: { c: preview.cNew, sol: preview.sNew }, showLRAS: true, animate: false, title: 'Next quarter without the policy (1) and with it (2)', labels: { ad1: 'AD₁', ad2: 'AD₂' } }),
        h('p', { class: 'muted small' }, 'Answers come from this simulation\'s own model for next quarter, with the conventional textbook answer also accepted where the first-round effect is ambiguous.'),
        h('div', { class: 'row end' }, h('button', { class: 'btn primary', 'data-autofocus': true, onClick: fresh }, 'New drill ▸')));
      after.querySelector('button')?.focus();
    }
  }
  fresh();
}
