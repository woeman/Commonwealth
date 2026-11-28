// Foundations game screen: one mission/activity at a time.
// The screen takes a mission-shaped config:
// { id, title, subtitle, briefing:{plain, university}, scenario, instruments, controls, diagrams, duration,
//   predictions, objectives, hints, debrief, reflection, requireExplanations, learningOutcomes,
//   requireDiagrams? (keep the diagrams open and near the top) }
//
// The page reads as a sequence: I the situation (dispatch) → II human consequences → III the policy
// decision → IV the simulated outcome → V the economic explanation → VI the economics (diagrams).
// The diagrams are the evidence layer: collapsed only at the very start of a campaign mission, opened
// as soon as the student stages a decision or advances, and always open (and placed straight after
// the situation) when a lecturer activity or the mission requires them.
import { h, mount, fmt, store, prefersReducedMotion, md } from './dom.js';
import { app, modal, toast, confirmBox, sound, term } from './app.js';
import { Simulation } from '../engine/sim.js';
import { adasDiagram, decomposeShift } from './adas.js';
import { lineChart } from './chart.js';
import { extraDiagram } from './diagrams.js';
import { buildPredictions, markPredictions } from '../edu/predictions.js';
import { evaluateObjectives } from '../edu/objectives.js';
import { CHAINS, chainFor } from '../content/transmission.js';
import { storyView } from './stories/stories.js';
import { stagedDiff, hasPolicyChange, isLabKey, changeLabel, chainIdsForDiff, LAB_CONDITIONS, instrumentGuide } from './stories/decision.js';

export const DIAGRAM_LABELS = {
  adas: 'AD–AS', cycle: 'Business cycle', phillips: 'Phillips curve', cross: 'Keynesian cross',
  basket: 'Price level', unemployment: 'Unemployment', fx: 'Exchange rate', housing: 'Housing',
};

const LEVELS = [['plain', 'Plain English'], ['university', 'First-year'], ['advanced', 'Advanced']];

/** Step sizes for directional buttons. */
const STEPS = { spending: 0.005, tax: 0.01, transfers: 0.0025, cash: 0.25, supply: 0.0025, apra: 0.5 };

/** Per-device preference: keep the diagrams open from the first quarter. */
const GRAPHS_PREF = 'cw.foundations.graphsOpen';

/** Illustrative home loan used to translate the mortgage rate into a monthly repayment. */
const LOAN = { principal: 600000, years: 30 };
const repayment = (ratePct) => { const r = ratePct / 1200, n = LOAN.years * 12; return r <= 0 ? LOAN.principal / n : LOAN.principal * r / (1 - Math.pow(1 + r, -n)); };

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function foundationsScreen(root, params) {
  const mission = params.mission;
  if (!mission) { app.go('campaign'); return; }
  const sim = params.sim || new Simulation({ profile: 'foundations', ...mission.scenario });
  const ui = {
    tab: (mission.diagrams || ['adas'])[0], lastOutcome: null, lastDiff: null, playing: false, timer: null,
    predictionLog: params.predictionLog || [], explanations: params.explanations || [], round: 0, hintsShown: new Set(),
    instruments: new Set(mission.instruments || ['spending', 'tax', 'cash']),
    evidenceManual: null, // null: open automatically once a decision is staged or time advances
  };
  const level = () => app.settings.explanation || 'plain';
  const sliders = mission.controls === 'sliders';
  const duration = mission.duration || 12;
  const autosave = () => store.set('cw.autosave', { kind: 'foundations', missionId: mission.id, mission: mission.custom ? mission : null, save: sim.serialize(), predictionLog: ui.predictionLog, explanations: ui.explanations });
  // A lecturer-built or exported activity chose its diagrams deliberately: keep them directly visible.
  const diagramsRequired = !!(app.embedded || mission.custom || mission.requireDiagrams || mission.diagramsRequired);
  const prefOpen = () => !!store.get(GRAPHS_PREF, false);
  const evidenceOpen = () => diagramsRequired || prefOpen() || (ui.evidenceManual ?? (sim.state.t > 0 || Object.keys(diff()).length > 0));

  // ---------- layout ----------
  // Step numbers follow the reading order; required diagrams move up to third place.
  const N = diagramsRequired ? { decision: 4, outcome: 5, explain: 6, evidence: 3 } : { decision: 3, outcome: 4, explain: 5, evidence: 6 };
  const stepHead = (n, title, sub, id) => h('header', { class: 'fd-step-head' },
    h('span', { class: 'fd-numeral', 'aria-hidden': 'true' }, ROMAN[n - 1]),
    h('div', null, h('h2', { id }, title), sub ? h('p', { class: 'fd-step-sub' }, sub) : null));
  const top = h('header', { class: 'f-top' });
  const news = h('div', { class: 'f-news fd-dispatch', 'aria-live': 'polite' });
  const cards = h('div', { class: 'f-cards fd-human-grid' });
  const diagramHost = h('div', { class: 'f-diagram' });
  const diagramTabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Diagrams' });
  const diagramCaption = h('p', { class: 'fd-caption muted' });
  const explainBox = h('div', { class: 'f-explain', 'aria-live': 'polite' });
  const explainTools = h('div', { class: 'fd-explain-tools' });
  const fiscal = h('section', { class: 'panel fiscal fd-instrument', 'aria-label': 'Fiscal policy' });
  const rba = h('section', { class: 'panel rba fd-instrument', 'aria-label': 'Monetary policy' });
  const extra = h('section', { class: 'panel extra fd-instrument' });
  const staged = h('div', { class: 'f-staged', 'aria-live': 'polite' });
  const time = h('section', { class: 'f-time', 'aria-label': 'Time controls' });
  const objectives = h('section', { class: 'panel objectives fd-mandate', 'aria-label': 'Objectives' });
  const hintBox = h('section', { class: 'panel hints fd-hints', 'aria-live': 'polite', style: { display: 'none' } });
  const more = h('details', { class: 'more-ind', open: true });
  const outcomeBody = h('div', { class: 'fd-outcome-body', 'aria-live': 'polite' });
  const evidenceToggle = h('div', { class: 'fd-evidence-tools' });
  const evidenceBody = h('div', { class: 'fd-evidence-body', id: 'fd-evidence-body' }, diagramTabs,
    h('div', { class: 'fd-evidence-grid' }, h('div', { class: 'fd-evidence-fig' }, diagramHost, diagramCaption), h('div', { class: 'fd-evidence-side' }, more)));

  const situation = h('section', { class: 'fd-step fd-situation', 'aria-labelledby': 'fd-h-situation' }, stepHead(1, 'The situation', null, 'fd-h-situation'), news);
  const human = h('section', { class: 'fd-step fd-human', 'aria-labelledby': 'fd-h-human' },
    stepHead(2, 'Human consequences', 'What the simulated numbers mean for people in this fictional scenario.', 'fd-h-human'), cards);
  const decision = h('section', { class: 'fd-step fd-decision', 'aria-labelledby': 'fd-h-decision' },
    stepHead(N.decision, 'Your decision', 'Stage changes, then advance time. Nothing happens until you advance.', 'fd-h-decision'),
    h('div', { class: 'fd-instruments' }, fiscal, rba), extra);
  const outcome = h('section', { class: 'fd-step fd-outcome', 'aria-labelledby': 'fd-h-outcome' }, stepHead(N.outcome, 'Simulated outcome', null, 'fd-h-outcome'), outcomeBody);
  const explanation = h('section', { class: 'fd-step fd-explanation', 'aria-labelledby': 'fd-h-explain' }, stepHead(N.explain, 'Why it happens', null, 'fd-h-explain'), explainBox, explainTools);
  const evidence = h('section', { class: 'fd-step fd-evidence' + (diagramsRequired ? ' required' : ''), 'aria-labelledby': 'fd-h-evidence', id: 'fd-evidence' },
    h('div', { class: 'fd-evidence-head' }, stepHead(N.evidence, 'The economics', diagramsRequired ? 'Diagrams set for this activity, drawn from the simulation itself.' : 'The diagrams behind the outcome, drawn from the simulation itself.', 'fd-h-evidence'), evidenceToggle),
    evidenceBody);
  const commit = h('section', { class: 'panel fd-commit', 'aria-label': 'Decision record and time' },
    h('header', { class: 'fd-commit-head' }, h('span', { class: 'kicker' }, 'Decision record'), h('span', { class: 'fd-commit-q' })), staged, time);

  root.appendChild(h('div', { class: 'f-shell fd-shell' + (diagramsRequired ? ' fd-diagrams-required' : '') },
    top,
    h('div', { class: 'f-main fd-main' },
      h('div', { class: 'fd-col' }, situation, human, decision, outcome, explanation, evidence),
      h('aside', { class: 'fd-rail', 'aria-label': 'Mission controls' }, h('div', { class: 'fd-rail-inner' }, commit, hintBox, objectives)),
    ),
  ));

  // ---------- top bar ----------
  function renderTop() {
    const q = sim.state.t;
    mount(top,
      h('button', { class: 'btn ghost small', onClick: async () => { if (await confirmBox('Leave this activity? Your progress is autosaved.', 'Leave')) app.go(app.embedded ? 'embedded' : 'campaign'); } }, '← Back'),
      h('div', { class: 'f-title' }, h('span', { class: 'kicker' }, mission.number ? `Mission ${mission.number}` : (mission.kicker || 'Activity')), h('h1', null, mission.title)),
      h('div', { class: 'f-date' }, h('span', { class: 'kicker' }, 'Simulated date'), h('strong', null, sim.dateLabel()), h('span', { class: 'muted' }, ` · quarter ${q} of ${duration}`)),
      h('div', { class: 'f-tools' },
        h('label', { class: 'lvl' }, 'Explanations ', h('select', { 'aria-label': 'Explanation level', onChange: (e) => { app.settings.explanation = e.target.value; app.saveSettings(); renderAll(); } },
          LEVELS.map(([v, l]) => h('option', { value: v, selected: level() === v }, l)))),
        h('button', { class: 'btn ghost small', onClick: () => briefingModal(false) }, 'Briefing'),
        h('button', { class: 'btn ghost small', onClick: showEconomics, 'aria-controls': 'fd-evidence' }, 'Diagrams'),
        h('button', { class: 'btn ghost small', onClick: () => app.go('settings', { back: () => app.go('foundations', { mission, sim, predictionLog: ui.predictionLog, explanations: ui.explanations }) }) }, 'Settings'),
      ),
    );
  }

  // ---------- I. the situation ----------
  const prevRow = () => (sim.history.length > 1 ? sim.history[sim.history.length - 2] : sim.state.ind);
  const plainText = (s) => String(s || '').replace(/\*\*|__|[*_`#>]/g, '').replace(/^\s*-\s+/gm, '').trim();
  function briefingLead() {
    const b = mission.briefing || {};
    const text = level() === 'plain' ? b.plain || b.university : b.university || b.plain;
    return plainText(String(text || mission.description || '').split(/\n\s*\n/)[0]);
  }
  function quarterSummary(ind, prev) {
    const bit = (label, id, unit = '%') => {
      const d = ind[id] - prev[id];
      if (!isFinite(d)) return null;
      return Math.abs(d) < 0.05 ? `${label} held at ${ind[id].toFixed(1)}${unit}` : `${label} ${d > 0 ? 'rose' : 'fell'} to ${ind[id].toFixed(1)}${unit}`;
    };
    const bits = [bit('unemployment', 'unemployment'), bit('inflation', 'cpi'), bit('growth over the year', 'gdpGrowth')].filter(Boolean);
    return bits.length ? `Over the ${sim.dateLabel()}, ${bits.join(', ')}.` : '';
  }
  function renderSituation() {
    const ind = sim.state.ind, t = sim.state.t;
    const items = sim.news.filter((n) => n.t <= t).slice().reverse();
    const fresh = items.length && items[0].t === t ? items[0] : null;
    const headline = fresh ? fresh.headline : t === 0 ? mission.headline || headlineFor(ind) : headlineFor(ind);
    const lead = t === 0 ? briefingLead() : fresh?.body || quarterSummary(ind, prevRow());
    const teach = fresh?.teach && app.setting('hints') ? fresh.teach : null;
    const earlier = items.filter((n) => n !== fresh).slice(0, 2);
    const cond = ind.condition;
    mount(news,
      h('div', { class: 'fd-dateline' },
        h('span', { class: 'news-tag' }, t === 0 ? 'Briefing' : 'Dispatch'),
        h('span', null, sim.dateLabel()),
        h('span', { class: 'fd-dot', 'aria-hidden': 'true' }, '·'),
        h('span', null, mission.subtitle || mission.scenarioLabel || 'Simulated economy')),
      h('div', { class: 'fd-dispatch-main' },
        h('div', { class: 'news-body' },
          h('strong', { class: 'fd-headline' }, headline),
          lead ? h('p', { class: 'fd-lead' + (t === 0 ? ' clamp' : '') }, lead) : null,
          t === 0 ? h('button', { class: 'btn ghost small fd-more', onClick: () => briefingModal(false) }, 'Read the full briefing') : null,
          teach ? h('p', { class: 'fd-teach' }, teach) : null),
        h('div', { class: 'fd-stamp cond-' + cond.replace(/\s/g, '-').toLowerCase(), role: 'img', 'aria-label': `Economic condition: ${cond.toLowerCase()}, output gap ${fmt.signed(ind.outputGap, 1, '%')}` },
          h('span', { class: 'fd-stamp-k' }, 'Condition'),
          h('span', { class: 'fd-stamp-v cond-text' }, cond),
          h('span', { class: 'fd-stamp-gap' }, `Output gap ${fmt.signed(ind.outputGap, 1, '%')}`))),
      earlier.length ? h('ul', { class: 'fd-earlier' }, earlier.map((n) => h('li', null, h('span', { class: 'muted' }, sim.dateLabel(n.t) + ': '), n.headline))) : null,
      h('p', { class: 'fd-fiction' }, 'Simulated scenario. Starting conditions are fictional teaching values, not official statistics.'),
    );
  }

  // ---------- II. human consequences ----------
  function assess(id, v, ind) {
    if (id === 'cpi') return v > 3 ? ['Above the RBA\'s 2–3% target band', 'warn'] : v < 2 ? ['Below the 2–3% target band', v < 1 ? 'warn' : 'note'] : ['Within the 2–3% target band', 'ok'];
    if (id === 'unemployment') { const n = ind.naturalRate; return v > n + 0.4 ? [`Above the natural rate (about ${n.toFixed(1)}%)`, 'warn'] : v < n - 0.4 ? [`Below the natural rate (about ${n.toFixed(1)}%): a tight labour market`, 'note'] : ['Close to the natural rate', 'ok']; }
    if (id === 'gdpGrowth') { const pg = ind.potentialGrowth ?? 2.4; return v < 0 ? ['Output is shrinking', 'warn'] : v < pg - 0.8 ? [`Below potential growth (about ${pg.toFixed(1)}%)`, 'note'] : v > pg + 1.2 ? [`Faster than potential growth (about ${pg.toFixed(1)}%): may not last`, 'note'] : ['Close to potential growth', 'ok']; }
    if (id === 'realWageGrowth') return v < -0.1 ? ['Real wages are falling', 'warn'] : v > 0.1 ? ['Real wages are rising', 'ok'] : ['Real wages are flat', 'note'];
    return ['', ''];
  }
  const people = (m) => (m >= 1 ? `${m.toFixed(2)} million` : `${(Math.round(m * 100) * 10000).toLocaleString('en-AU')}`);
  const delta = (d, digits = 2) => (!isFinite(d) ? '' : Math.abs(d) < 0.5 * 10 ** -digits ? 'unchanged on last quarter' : `${d > 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(digits)} pts on last quarter`);
  function tile({ cls, kicker, lead, text, stat, statTid, value, change, note }) {
    return h('article', { class: 'fd-tile ind-card ' + (cls || '') },
      h('span', { class: 'fd-tile-k' }, kicker),
      h('p', { class: 'fd-tile-lead' }, lead),
      text ? h('p', { class: 'fd-tile-text' }, text) : null,
      h('div', { class: 'fd-tile-stat' },
        h('span', { class: 'ind-label' }, statTid ? term(statTid, stat) : stat),
        h('span', { class: 'ind-value' }, value),
        change ? h('span', { class: 'ind-delta' }, change) : null,
        note ? h('span', { class: 'ind-assess' }, note) : null));
  }
  function renderHuman() {
    const ind = sim.state.ind, prev = prevRow();
    const u = ind.unemployment, lf = ind.labourForce;
    const jobless = lf * u / 100;
    const dJobless = isFinite(prev.labourForce) && isFinite(prev.unemployment) ? jobless - prev.labourForce * prev.unemployment / 100 : NaN;
    const perHundred = Math.round(u) || '<1';
    const [uTxt, uCls] = assess('unemployment', u, ind);
    const jobsChange = !isFinite(dJobless) ? null : Math.abs(dJobless) < 0.001 ? 'About the same number as last quarter.' : `About ${(Math.round(Math.abs(dJobless) * 1000) * 1000).toLocaleString('en-AU')} ${dJobless > 0 ? 'more' : 'fewer'} than last quarter.`;
    const cpi = ind.cpi;
    const [pTxt, pCls] = assess('cpi', cpi, ind);
    const basket = 100 * (1 + cpi / 100);
    const rw = ind.realWageGrowth, wg = ind.wageGrowth;
    const [wTxt, wCls] = assess('realWageGrowth', rw, ind);
    const m = ind.mortgageRate, pm = prev.mortgageRate;
    const pay = repayment(m);
    const dPay = isFinite(pm) ? pay - repayment(pm) : NaN;
    const st = P();
    const stagedMortgage = st.cashRate + (ind.mortgageRate - ind.cash);
    const cashStaged = Math.abs(st.cashRate - sim.policy.cashRate) > 1e-9;
    const g = ind.gdpGrowth, gap = ind.outputGap;
    const [gTxt, gCls] = assess('gdpGrowth', g, ind);
    mount(cards,
      tile({ cls: uCls, kicker: 'Work', lead: `About ${perHundred} in every 100 people who want a job cannot find one.`,
        text: `Roughly ${people(jobless)} people are unemployed${ind.cyclical > 0.3 ? `; about ${ind.cyclical.toFixed(1)} in every 100 are out of work because spending is weak` : ''}. ${jobsChange || ''}`.trim(),
        stat: 'Unemployment', statTid: 'unemployment', value: fmt.pct(u), change: delta(u - prev.unemployment), note: uTxt }),
      tile({ cls: pCls, kicker: 'The shopping basket', lead: `What cost $100 a year ago now costs about $${basket.toFixed(2)}.`,
        text: cpi < 0 ? 'Prices on average are lower than a year ago.' : cpi < 2 ? 'Prices are rising slowly.' : cpi <= 3 ? 'Prices are rising at a steady, expected pace.' : 'Prices are rising quickly: each dollar buys less.',
        stat: 'Inflation', statTid: 'inflation', value: fmt.pct(cpi), change: delta(cpi - prev.cpi), note: pTxt }),
      tile({ cls: wCls, kicker: 'Pay packets', lead: rw > 0.1 ? 'Pay is rising faster than prices.' : rw < -0.1 ? 'Pay is falling behind prices.' : 'Pay is only just keeping up with prices.',
        text: `Wages are up ${fmt.pct(wg)} over the year and prices ${fmt.pct(cpi)}, so what a wage buys has ${rw > 0.1 ? 'grown' : rw < -0.1 ? 'shrunk' : 'barely changed'}.`,
        stat: 'Real wage growth', value: fmt.signed(rw, 1, '%'), change: delta(rw - prev.realWageGrowth), note: wTxt }),
      tile({ cls: isFinite(dPay) && dPay > 5 ? 'warn' : '', kicker: 'Home loans', lead: `Repayments of about ${fmt.money(pay)} a month.`,
        text: [isFinite(dPay) ? (Math.abs(dPay) < 1 ? 'Unchanged on last quarter' : `${fmt.money(Math.abs(dPay))} a month ${dPay > 0 ? 'more' : 'less'} than last quarter`) + '.' : null,
          cashStaged ? `If banks pass on your staged cash rate: about ${fmt.money(repayment(stagedMortgage))} a month.` : null,
          `Illustrative ${fmt.money(LOAN.principal)}, ${LOAN.years}-year variable loan.`].filter(Boolean).join(' '),
        stat: 'Variable mortgage rate', statTid: 'mortgage-rate', value: fmt.pct(m, 2), change: delta(m - pm), note: `Cash rate ${fmt.pct(ind.cash, 2)}` }),
      tile({ cls: gCls, kicker: 'Businesses and output', lead: g < 0 ? `The economy produces ${Math.abs(g).toFixed(1)}% less than a year ago.` : `The economy produces ${g.toFixed(1)}% more than a year ago.`,
        text: Math.abs(gap) < 0.4 ? 'Firms are working at about their normal capacity.' : gap < 0 ? `Firms are running about ${Math.abs(gap).toFixed(1)}% below what they could produce: idle machines and shorter shifts.` : `Firms are running about ${gap.toFixed(1)}% above normal capacity: overtime, stretched staff and rising costs.`,
        stat: 'GDP growth', statTid: 'real-gdp', value: fmt.pct(g), change: delta(g - prev.gdpGrowth), note: gTxt }),
    );
    // secondary indicators (in the evidence layer)
    const rows = [['Cash rate (set by the RBA)', fmt.pct(ind.cash, 2)], ['Variable mortgage rate (set by banks)', fmt.pct(ind.mortgageRate, 2)], ['Real GDP', fmt.bn(ind.realGDP) + ' a year'], ['Potential GDP (LRAS)', fmt.bn(ind.potentialGDP) + ' a year'],
      ['Price level (index)', fmt.idx(ind.priceLevel)], ['Household consumption (C)', fmt.bn(ind.consumption)], ['Business investment (I)', fmt.bn(ind.investment)], ['Government purchases (G)', fmt.bn(ind.government)],
      ['Net exports (X − M)', fmt.bn(ind.netExports)], ['Cyclical unemployment', fmt.pp(ind.cyclical)], ['Natural rate of unemployment', fmt.pct(ind.naturalRate)], ['Wage growth', fmt.pct(ind.wageGrowth)], ['Federal budget balance', fmt.pct(ind.budgetGDP) + ' of GDP'], ['Federal debt', fmt.pct(ind.debtGDP, 0) + ' of GDP'], ['Inflation expectations', fmt.pct(ind.inflationExpectations)]];
    mount(more, h('summary', null, 'All indicators'), h('dl', { class: 'kv' }, rows.map(([k, v]) => [h('dt', null, k), h('dd', null, v)])));
  }

  // ---------- the model view shared by IV, V and VI ----------
  function currentCtx() {
    if (sim.ctx) return { c: sim.ctx, sol: { Y: sim.state.Y, P: sim.state.P, g: (sim.state.Y / sim.ctx.Ystar - 1) * 100 } };
    const pv = sim.preview(sim.policy); return { c: pv.cBase, sol: pv.sBase };
  }
  let viewCache = null;
  function view() {
    if (viewCache) return viewCache;
    if (sim.pending && Object.keys(diff()).length) {
      const pv = sim.preview();
      const b = { c: pv.cBase, sol: pv.sBase }, a = { c: pv.cNew, sol: pv.sNew };
      viewCache = { mode: 'preview', b, a, sh: decomposeShift(b, a), comps: sim.previewComponents(pv) };
    } else if (ui.lastOutcome && ui.lastOutcome.t === sim.state.t) {
      const o = ui.lastOutcome;
      viewCache = { mode: 'outcome', b: o.before, a: o.after, sh: decomposeShift(o.before, o.after), comps: o.comps };
    } else {
      const cur = currentCtx();
      viewCache = { mode: 'current', b: cur, a: cur };
    }
    return viewCache;
  }

  // ---------- IV. simulated outcome ----------
  function effectsList(v) {
    const sh = v.sh, du = v.comps ? v.comps.after.u - v.comps.before.u : NaN;
    const li = (k, val, sub) => h('li', null, h('span', { class: 'fd-fx-k' }, k), h('span', { class: 'fd-fx-v' }, val), sub ? h('span', { class: 'fd-fx-sub' }, sub) : null);
    return h('ul', { class: 'fd-effects' },
      li('Real GDP', `${fmt.signedBn(sh.dY, 1)} a year`, fmt.signed(sh.dYPct, 2, '%')),
      li('Price level', fmt.signed(sh.dPPct, 2, '%'), sh.dPPct >= 0 ? 'higher prices' : 'lower prices'),
      isFinite(du) ? li('Unemployment', fmt.signed(du, 2, ' pts'), du <= 0 ? 'more people in work' : 'fewer people in work') : null);
  }
  function ledger() {
    const ind = sim.state.ind, prev = prevRow();
    const rows = [['GDP growth', 'gdpGrowth', 1], ['Inflation', 'cpi', 1], ['Unemployment', 'unemployment', 1], ['Cash rate', 'cash', 2], ['Mortgage rate', 'mortgageRate', 2]];
    return h('table', { class: 'tbl fd-ledger' },
      h('caption', { class: 'sr-only' }, 'Change since last quarter'),
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Since last quarter'), h('th', { class: 'num', scope: 'col' }, 'Before'), h('th', { class: 'num', scope: 'col' }, 'Now'), h('th', { class: 'num', scope: 'col' }, 'Change'))),
      h('tbody', null, rows.map(([label, id, d]) => {
        const a = prev[id], b = ind[id], dv = b - a;
        return h('tr', null, h('th', { scope: 'row' }, label), h('td', { class: 'num' }, isFinite(a) ? fmt.pct(a, d) : '—'), h('td', { class: 'num' }, fmt.pct(b, d)),
          h('td', { class: 'num ' + (!isFinite(dv) || Math.abs(dv) < 0.005 ? '' : dv > 0 ? 'up' : 'down') }, isFinite(dv) ? (Math.abs(dv) < 0.005 ? '—' : fmt.signed(dv, 2, ' pts')) : '—'));
      })));
  }
  function renderOutcome() {
    const v = view(), t = sim.state.t;
    if (v.mode === 'preview') {
      const d = diff();
      mount(outcomeBody,
        h('p', { class: 'fd-outcome-k' }, h('span', { class: 'fd-badge preview' }, 'Projection'), ' If you advance with your staged decision, the model projects for next quarter:'),
        h('p', { class: 'fd-outcome-decision' }, Object.keys(d).map((k) => labelChange(k, d[k])).join('; ')),
        effectsList(v),
        h('p', { class: 'fd-note' }, 'Compared with making no change, other things equal. Advance time to make it happen.'));
      return;
    }
    if (t === 0) {
      mount(outcomeBody, h('p', { class: 'fd-empty' }, 'Nothing has happened yet. Stage a decision above, then advance time: the simulated result is reported here.'));
      return;
    }
    const pol = sim.policyHistory.filter((p) => p.t === t);
    const labOnly = v.mode === 'outcome' && ui.lastDiff && !hasPolicyChange(ui.lastDiff);
    mount(outcomeBody,
      h('p', { class: 'fd-outcome-k' }, h('span', { class: 'fd-badge' }, sim.dateLabel()),
        v.mode === 'outcome' ? (labOnly ? ' The hypothetical condition you set took effect this quarter.' : ' Your decision took effect this quarter.') : ' No new decision this quarter: the economy moved under the settings already in place.'),
      pol.length ? h('p', { class: 'fd-outcome-decision' }, pol.flatMap((p) => p.changes.map((c) => c.label)).join('; ')) : null,
      h('div', { class: 'fd-outcome-grid' },
        v.mode === 'outcome' ? h('div', { class: 'fd-outcome-fx' }, h('h3', null, labOnly ? 'Effect of the hypothetical condition' : 'Effect of your decision'), effectsList(v), h('p', { class: 'fd-note' }, 'Compared with making no change this quarter.')) : null,
        h('div', { class: 'fd-outcome-ledger' }, ledger())));
  }

  // ---------- V. explanation ----------
  function renderExplain() {
    const v = view();
    let text;
    if (v.mode === 'preview') text = shiftExplanation(v.sh, 'preview');
    else if (v.mode === 'outcome') text = shiftExplanation(v.sh, 'outcome');
    else {
      const g = v.b.sol.g;
      text = h('p', null, g < -0.4 ? `Equilibrium real GDP is about ${Math.abs(g).toFixed(1)}% below potential (left of LRAS). This is a recessionary gap.` : g > 0.4 ? `Equilibrium real GDP is about ${g.toFixed(1)}% above potential (right of LRAS). This is an inflationary gap.` : 'Equilibrium real GDP is close to potential output (LRAS).',
        ' Stage a policy to preview how the curves would move.');
    }
    // The animated story plays first: watch the policy travel through banks, households and
    // businesses, then examine the AD–AS diagram below (the graph button is there at every step).
    ui.story?.destroy(); ui.story = null;
    const storyDiff = v.mode === 'preview' ? diff() : v.mode === 'outcome' ? ui.lastDiff : null;
    const storyChains = storyDiff && app.setting('transmission') !== false ? chainsForDiff(storyDiff) : [];
    if (storyChains.length) {
      ui.story = storyView({ chains: storyChains, evidence: { b: v.b, a: v.a, comps: v.comps }, mode: v.mode, level: level(), settings: app.settings,
        heading: v.mode === 'preview' ? 'Watch it happen: your staged decision' : 'Watch it happen: your decision', onShowGraph: showEconomics });
    }
    mount(explainBox, ui.story ? ui.story.el : null, ui.story ? h('h3', { class: 'fd-explain-sub' }, 'On the AD–AS diagram') : null, text);
    const canTrace = v.mode === 'outcome' && ui.lastDiff;
    mount(explainTools,
      canTrace ? h('button', { class: 'btn small', onClick: () => transmission(ui.lastDiff, ui.lastOutcome) }, 'Trace the transmission chain') : null,
      h('button', { class: 'btn ghost small', onClick: showEconomics, 'aria-controls': 'fd-evidence' }, 'See it on the diagrams ↓'),
      h('span', { class: 'muted small' }, `Explanation level: ${LEVELS.find(([k]) => k === level())?.[1] || 'Plain English'}`));
  }

  // ---------- VI. diagrams (evidence layer) ----------
  function renderTabs() {
    const list = mission.diagrams || ['adas'];
    mount(diagramTabs, list.length > 1 ? list.map((d) => h('button', { role: 'tab', class: 'tab' + (ui.tab === d ? ' on' : ''), 'aria-selected': String(ui.tab === d), onClick: () => { ui.tab = d; renderTabs(); renderDiagram(); } }, DIAGRAM_LABELS[d] || d)) : null);
  }
  function renderDiagram(animate = true) {
    const reduced = prefersReducedMotion(app.settings);
    if (!evidenceOpen()) animate = false;
    if (ui.tab !== 'adas') { mount(diagramHost, extraDiagram(ui.tab, sim)); mount(diagramCaption, extraCaption(ui.tab)); return; }
    const v = view();
    let fig;
    if (v.mode === 'preview') fig = adasDiagram({ before: v.b, after: v.a, showLRAS: true, animate, reduced, title: 'Preview: next quarter with and without your staged policy', labels: { ad1: 'AD₁', ad2: 'AD₂' } });
    else if (v.mode === 'outcome') fig = adasDiagram({ before: v.b, after: v.a, showLRAS: true, animate, reduced, title: `${sim.dateLabel()}: with your policy (AD₂) and without it (AD₁)` });
    else fig = adasDiagram({ before: v.b, after: v.b, showLRAS: true, animate: false, reduced, title: `${sim.dateLabel()}: current equilibrium` });
    const replay = fig.replay ? h('button', { class: 'btn ghost small', onClick: () => fig.replay() }, '↻ Replay animation') : null;
    mount(diagramHost, fig, replay);
    mount(diagramCaption, 'Drawn from the simulation\'s own equations for this quarter. The section headed \u2018Why it happens\u2019 explains the shift in words.');
  }
  function renderEvidence() {
    const open = evidenceOpen();
    evidence.classList.toggle('open', open);
    evidenceBody.hidden = !open;
    const list = mission.diagrams || ['adas'];
    const names = list.map((d) => DIAGRAM_LABELS[d] || d).join(', ');
    if (diagramsRequired) { mount(evidenceToggle, h('span', { class: 'fd-required' }, 'Required by this activity')); return; }
    mount(evidenceToggle,
      open ? null : h('span', { class: 'fd-evidence-list muted small' }, names),
      h('button', { class: 'btn small' + (open ? ' ghost' : ' gold'), 'aria-expanded': String(open), 'aria-controls': 'fd-evidence-body',
        onClick: () => { ui.evidenceManual = !open; renderEvidence(); if (!open) renderDiagram(true); } }, open ? 'Hide the economics' : 'Show the economics'),
      h('label', { class: 'fd-pref small' }, h('input', { type: 'checkbox', checked: prefOpen(), onChange: (e) => { store.set(GRAPHS_PREF, e.target.checked); if (e.target.checked) ui.evidenceManual = null; renderEvidence(); } }), ' Always show diagrams'));
  }
  function showEconomics() {
    const wasOpen = evidenceOpen();
    ui.evidenceManual = true;
    renderEvidence();
    if (!wasOpen) renderDiagram(true);
    evidence.scrollIntoView({ behavior: prefersReducedMotion(app.settings) ? 'auto' : 'smooth', block: 'start' });
    const hd = evidence.querySelector('h2'); if (hd) { hd.setAttribute('tabindex', '-1'); hd.focus({ preventScroll: true }); }
  }
  function shiftExplanation(sh, mode) {
    const L = level();
    const bits = [];
    const adMoved = Math.abs(sh.adShiftPct) > 0.03, srasMoved = Math.abs(sh.srasShiftPct) > 0.01, lrasMoved = Math.abs(sh.lrasShiftPct) > 0.01;
    if (adMoved) bits.push(L === 'plain' ? `Total spending in the economy ${sh.adShift > 0 ? 'goes up' : 'goes down'}, so the AD curve moves ${sh.adShift > 0 ? 'right' : 'left'} (about ${fmt.bn(Math.abs(sh.adShift))} a year at today's prices).`
      : `Aggregate demand shifts ${sh.adShift > 0 ? 'right' : 'left'} by about ${fmt.bn(Math.abs(sh.adShift))} a year at the initial price level (${fmt.signed(sh.adShiftPct, 2, '%')}).`);
    if (srasMoved) bits.push(`SRAS shifts ${sh.srasShiftPct > 0 ? 'up (left)' : 'down (right)'}${L === 'plain' ? ' because production costs change' : ' as production costs or expected prices change'}.`);
    if (lrasMoved) bits.push(`LRAS shifts ${sh.lrasShiftPct > 0 ? 'right' : 'left'}: productive capacity changes by ${fmt.signed(sh.lrasShiftPct, 2, '%')}.`);
    if (!bits.length) bits.push('None of the curves moves noticeably next quarter.');
    const res = `${mode === 'preview' ? 'Compared with no change, next quarter' : 'Compared with no change,'} real GDP ${sh.dY >= 0 ? 'rises' : 'falls'} by ${fmt.bn(Math.abs(sh.dY))} a year (${fmt.signed(sh.dYPct, 2, '%')}) and the price level ${sh.dP >= 0 ? 'rises' : 'falls'} ${Math.abs(sh.dPPct).toFixed(2)}%.`;
    const note = L === 'plain' ? '' : L === 'university' ? ' The economy moves along the upward-sloping SRAS curve to the new equilibrium.' : ' The comparative static holds expectations and the exogenous environment fixed; later quarters add lagged and expectations effects.';
    return h('div', null, h('p', null, bits.join(' ')), h('p', null, res + note));
  }

  // ---------- III. policy controls ----------
  const P = () => sim.effectivePolicy;
  // Instruments AND laboratory conditions: a hypothetical condition changes next quarter's outcome
  // too, so it must show a projection, a story and a recorded outcome (see stories/decision.js).
  const diff = () => stagedDiff(sim.policy, P());
  /** Re-render everything that depends on the staged decision. */
  function refreshDecision(animate = true) { viewCache = null; renderPolicy(); renderHuman(); renderOutcome(); renderExplain(); renderEvidence(); renderDiagram(animate); }
  const stage = (changes) => { sim.stage(changes); sound('click'); refreshDecision(); };
  const ann = (share) => share * sim.state.Ystar * 4; // share of potential → $bn/yr
  function ctl({ id, label, tid, value, display, step, min, max, onSet, upLabel, downLabel, note }) {
    if (!ui.instruments.has(id)) return null;
    const pending = Math.abs(value.staged - value.current) > 1e-9;
    const body = sliders
      ? h('input', { type: 'range', min, max, step: step / 2, value: value.staged, 'aria-label': label, onInput: (e) => onSet(+e.target.value) })
      : h('div', { class: 'dirs' },
        h('button', { class: 'btn dir up', onClick: () => onSet(Math.min(max, value.staged + step)) }, '▲ ', upLabel),
        h('button', { class: 'btn dir down', onClick: () => onSet(Math.max(min, value.staged - step)) }, '▼ ', downLabel),
        h('button', { class: 'btn dir hold', disabled: !pending, onClick: () => onSet(value.current) }, 'Maintain current policy'));
    return h('div', { class: 'ctl' + (pending ? ' pending' : '') },
      h('div', { class: 'ctl-head' }, h('span', { class: 'ctl-label' }, tid ? term(tid, label) : label), h('span', { class: 'ctl-val' }, display(value.staged), pending ? h('span', { class: 'was' }, ` (now ${display(value.current)})`) : null)),
      body, note ? h('p', { class: 'ctl-note' }, note) : null);
  }
  const instHead = (kind, kicker, title, sub) => h('header', { class: 'panel-head' }, emblem(kind),
    h('div', null, h('span', { class: 'fd-inst-k' }, kicker), h('h2', null, title), h('p', { class: 'muted small' }, sub)));
  // Tool, channel and timing for each institution; the timing line is read from this activity's lags.
  const guide = instrumentGuide(sim.p);
  const howItWorks = (g, label) => h('details', { class: 'fd-how' },
    h('summary', null, label),
    h('dl', null, h('dt', null, 'Tool'), h('dd', null, g.tool), h('dt', null, 'Works through'), h('dd', null, g.channel), h('dt', null, 'Timing'), h('dd', null, g.timing)));
  function renderPolicy() {
    const cur = sim.policy, st = P();
    const gBase = sim.state.ind.government;
    const fiscalOn = ['spending', 'tax', 'transfers', 'supply'].some((i) => ui.instruments.has(i));
    mount(fiscal,
      instHead('treasury', 'The Federal Government', 'Fiscal policy', 'Decided by the Treasurer and Cabinet, legislated by Parliament.'),
      howItWorks(guide.fiscal, 'How fiscal policy works'),
      ctl({ id: 'spending', label: 'Government spending', tid: 'government-spending', step: STEPS.spending, min: -0.05, max: 0.06, value: { current: cur.purchasesAdj, staged: st.purchasesAdj },
        display: (v) => `${fmt.signedBn(ann(v), 0)} a year`, upLabel: 'Increase spending', downLabel: 'Decrease spending', onSet: (v) => stage({ purchasesAdj: round(v, 4) }),
        note: level() === 'plain' ? `Government purchases are now about ${fmt.bn(gBase)} a year.` : 'Purchases of goods and services (G), relative to the scenario baseline.' }),
      ctl({ id: 'tax', label: 'Income taxation', tid: 'taxation', step: STEPS.tax, min: 0.15, max: 0.35, value: { current: cur.incomeTax, staged: st.incomeTax },
        display: (v) => `${(v * 100).toFixed(1)}% average rate`, upLabel: 'Increase taxation', downLabel: 'Decrease taxation', onSet: (v) => stage({ incomeTax: round(v, 4) }),
        note: 'Changes household disposable income, not government purchases.' }),
      ctl({ id: 'transfers', label: 'Transfer payments', tid: 'transfer-payments', step: STEPS.transfers, min: -0.02, max: 0.04, value: { current: cur.transfersAdj, staged: st.transfersAdj },
        display: (v) => `${fmt.signedBn(ann(v), 0)} a year`, upLabel: 'Increase transfers', downLabel: 'Reduce transfers', onSet: (v) => stage({ transfersAdj: round(v, 4) }),
        note: 'Pensions and benefits raise disposable income. They are not part of G.' }),
      ui.instruments.has('supply') ? h('div', { class: 'ctl-group' }, h('h3', null, term('supply-side-policy', 'Supply-side programmes')),
        ['infrastructure', 'training', 'research'].map((k) => ctl({ id: 'supply', label: { infrastructure: 'Infrastructure investment', training: 'Education and training', research: 'Research and development' }[k], step: STEPS.supply, min: 0, max: 0.02,
          value: { current: cur.programmes?.[k] ?? 0, staged: st.programmes?.[k] ?? 0 }, display: (v) => `${fmt.bn(ann(v))} a year`, upLabel: 'Fund more', downLabel: 'Fund less', onSet: (v) => stage({ programmes: { [k]: round(v, 4) } }) }))) : null,
      fiscalOn ? null : h('p', { class: 'fd-locked-note' }, 'The budget is held unchanged in this activity.'),
    );
    fiscal.classList.toggle('locked', !fiscalOn);
    const cashOn = ui.instruments.has('cash');
    mount(rba,
      instHead('rba', 'Reserve Bank of Australia', 'Monetary policy', 'The Monetary Policy Board sets the cash rate target.'),
      howItWorks(guide.monetary, 'How monetary policy works'),
      ctl({ id: 'cash', label: 'Cash rate target', tid: 'cash-rate', step: STEPS.cash, min: 0.1, max: 12, value: { current: cur.cashRate, staged: st.cashRate },
        display: (v) => `${v.toFixed(2)}%`, upLabel: 'Increase the cash rate', downLabel: 'Decrease the cash rate', onSet: (v) => stage({ cashRate: Math.max(0.1, round(v, 2)) }) }),
      h('div', { class: 'rates' },
        h('div', null, h('span', { class: 'kicker' }, 'Cash rate (RBA)'), h('strong', null, fmt.pct(st.cashRate, 2))),
        h('div', null, h('span', { class: 'kicker' }, 'Typical variable mortgage rate (banks)'), h('strong', null, fmt.pct(st.cashRate + (sim.state.ind.mortgageRate - sim.state.ind.cash), 2))),
        h('p', { class: 'ctl-note' }, cashOn ? 'The RBA does not set mortgage rates. Commercial banks set them, and they usually follow the cash rate.' : 'The cash rate stays where it is unless you move it: the RBA is not active in this activity.')),
    );
    rba.classList.toggle('locked', !cashOn);
    // APRA + lab conditions
    const labOn = mission.lab;
    mount(extra,
      ui.instruments.has('apra') ? [h('header', { class: 'panel-head' }, emblem('apra'), h('div', null, h('span', { class: 'fd-inst-k' }, 'APRA'), h('h2', null, 'Bank lending standards'), h('p', { class: 'muted small' }, 'The prudential regulator sets how carefully banks must assess borrowers.'))),
        ctl({ id: 'apra', label: 'Serviceability buffer', step: STEPS.apra, min: 0, max: 6, value: { current: cur.serviceabilityBuffer ?? 3, staged: st.serviceabilityBuffer ?? 3 }, display: (v) => `${v.toFixed(1)} pts`, upLabel: 'Tighten lending', downLabel: 'Loosen lending', onSet: (v) => stage({ serviceabilityBuffer: round(v, 2) }) })] : null,
      labOn ? labPanel(cur, st) : null,
    );
    extra.style.display = extra.childNodes.length ? '' : 'none';
    // staged summary
    const d = diff();
    const keys = Object.keys(d);
    mount(staged, keys.length
      ? h('div', null, h('p', null, h('strong', null, 'Staged for next quarter: '), keys.map((k) => labelChange(k, d[k])).join('; ')),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost small', onClick: () => { sim.unstage(); refreshDecision(); } }, 'Undo staged changes')))
      : h('p', { class: 'muted' }, 'No policy changes staged. Advancing time keeps current settings.'));
    staged.classList.toggle('has', keys.length > 0);
  }
  function labPanel(cur, st) {
    const items = LAB_CONDITIONS;
    return h('div', { class: 'lab-panel' },
      h('header', { class: 'panel-head' }, emblem('lab'), h('div', null, h('span', { class: 'fd-inst-k' }, 'Hypothetical'), h('h2', null, 'Economic laboratory'), h('p', { class: 'muted small' }, h('strong', null, 'Hypothetical conditions, not policy instruments. '), 'No government or central bank controls these directly.'))),
      items.filter(([k]) => !mission.lab.only || mission.lab.only.includes(k)).map(([k, label]) => h('div', { class: 'ctl' },
        h('div', { class: 'ctl-head' }, h('span', { class: 'ctl-label' }, label), h('span', { class: 'ctl-val' }, fmt.signed((st.lab?.[k] ?? 0) * 100, 0, '%'))),
        h('input', { type: 'range', min: -0.1, max: 0.1, step: 0.01, value: st.lab?.[k] ?? 0, 'aria-label': label + ' (hypothetical)', onInput: (e) => stage({ lab: { [k]: +e.target.value } }) }))));
  }
  function labelChange(k, [a, b]) {
    if (isLabKey(k)) return changeLabel(k, [a, b]);
    const L = { purchasesAdj: 'government spending', incomeTax: 'income tax', transfersAdj: 'transfers', cashRate: 'cash rate', serviceabilityBuffer: 'serviceability buffer' }[k] || k.replace('programmes.', '') + ' programme';
    if (k === 'cashRate') return `cash rate ${a.toFixed(2)}% → ${b.toFixed(2)}%`;
    if (k === 'incomeTax') return `income tax ${(a * 100).toFixed(1)}% → ${(b * 100).toFixed(1)}%`;
    if (k === 'serviceabilityBuffer') return `serviceability buffer ${a.toFixed(1)} → ${b.toFixed(1)} pts`;
    return `${L} ${fmt.signedBn(ann(b - a), 0)} a year`;
  }

  // ---------- time ----------
  function renderTime() {
    const done = sim.state.t >= duration;
    const q = commit.querySelector('.fd-commit-q');
    if (q) mount(q, `Quarter ${sim.state.t} of ${duration}`);
    const ticks = Math.min(duration, 40);
    mount(time,
      h('div', { class: 'fd-progress', role: 'progressbar', 'aria-label': 'Quarters completed', 'aria-valuemin': '0', 'aria-valuemax': String(duration), 'aria-valuenow': String(sim.state.t) },
        Array.from({ length: ticks }, (_, i) => h('i', { class: (i + 1) * duration / ticks <= sim.state.t ? 'on' : '' }))),
      h('div', { class: 'row wrap fd-advance' },
        h('button', { class: 'btn primary big', disabled: done || ui.busy, onClick: () => advance(1), 'data-hotkey': 'Space' }, 'Advance one quarter ▸'),
        h('button', { class: 'btn', disabled: done || ui.busy, onClick: () => advance(4) }, 'Advance four quarters ▸▸'),
        h('button', { class: 'btn ghost', disabled: done || ui.busy, onClick: togglePlay }, ui.playing ? '❚❚ Pause' : '▶ Play'),
      ),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn ghost small', onClick: resetScenario }, 'Reset scenario'),
        h('button', { class: 'btn ghost small', disabled: sim.state.t === 0, onClick: replayScenario }, 'Replay scenario'),
        done ? h('button', { class: 'btn gold', onClick: finish }, 'View report card') : h('span', { class: 'muted small' }, `${duration - sim.state.t} quarters remaining`),
      ));
  }
  function togglePlay() {
    if (ui.playing) { ui.playing = false; clearInterval(ui.timer); renderTime(); return; }
    ui.playing = true; renderTime();
    ui.timer = setInterval(async () => { if (ui.busy) return; if (sim.state.t >= duration || !ui.playing) { ui.playing = false; clearInterval(ui.timer); renderTime(); return; } await advance(1, true); }, 1400 / (app.settings.speed || 1));
  }
  async function resetScenario() {
    if (!(await confirmBox('Reset the scenario to quarter 0? Your policy decisions in this attempt are discarded.', 'Reset'))) return;
    stopPlay(); store.remove('cw.autosave');
    app.go('foundations', { mission });
  }
  function replayScenario() {
    stopPlay();
    replayModal(sim, mission);
  }
  const stopPlay = () => { ui.playing = false; clearInterval(ui.timer); };

  async function advance(n, auto = false) {
    if (ui.busy) return;
    ui.busy = true;
    try {
      for (let i = 0; i < n && sim.state.t < duration; i++) {
        const d = diff();
        const changed = Object.keys(d).length > 0;
        // only a real policy decision is justified and predicted: a hypothetical laboratory condition
        // has no institution or instrument to ask about
        const decided = hasPolicyChange(d);
        if (decided && mission.requireExplanations) {
          const why = await explainPrompt(Object.keys(d).map((k) => labelChange(k, d[k])).join('; '));
          if (why === null) return;
          sim.pendingNote = why; ui.explanations.push({ t: sim.state.t + 1, text: why });
        }
        if (decided && app.setting('predictions') !== false && mission.predictions !== false && !auto) {
          const ok = await predictionRound();
          if (!ok) return;
        }
        let outcome = null;
        if (changed) { const pv = sim.preview(); outcome = { before: { c: pv.cBase, sol: pv.sBase }, after: { c: pv.cNew, sol: pv.sNew }, comps: sim.previewComponents(pv) }; }
        sim.step();
        sound('advance');
        if (outcome) { outcome.t = sim.state.t; ui.lastOutcome = outcome; ui.lastDiff = d; }
        renderAll(!!outcome);
        if (outcome && app.setting('transmission') !== false && !auto) await transmission(d, outcome);
        checkHints();
        autosave();
      }
      if (sim.state.t >= duration) { stopPlay(); renderTime(); toast('Scenario complete. View your report card.', 'gold'); }
    } finally { ui.busy = false; renderTime(); }
  }

  // ---------- predictions ----------
  function predictionRound() {
    return new Promise((res0) => {
      let settled = false;
      const resolve = (v) => { if (!settled) { settled = true; res0(v); } };
      const { questions, cls } = buildPredictions(sim, ui.round++);
      const answers = [];
      const feedback = app.setting('feedback') !== false;
      const body = h('div', { class: 'predict' });
      const finishP = () => {
        const marked = markPredictions(questions, answers);
        const right = marked.filter((m) => m.correct).length;
        ui.predictionLog.push({ t: sim.state.t + 1, policy: cls.parts.map((p) => p.label), marked });
        app.progress.predictions.right += right; app.progress.predictions.total += marked.length; app.saveProgress();
        marked.forEach((m) => app.recordConcept(m.concept, m.correct));
        if (right === marked.length && marked.length >= 5) app.unlock('perfect-prediction', 'Perfect foresight');
        if (!feedback) { resolve(true); m.close(); return; }
        mount(body,
          h('p', { class: 'score' }, `You predicted ${right} of ${marked.length} correctly.`),
          h('ol', { class: 'pred-results' }, marked.map((r) => h('li', { class: r.correct ? 'ok' : 'bad' },
            h('p', null, h('strong', null, r.prompt)),
            h('p', null, r.correct ? '✓ ' : '✗ ', `Your answer: ${r.answer ?? 'no answer'}`, r.correct ? '' : ` · Model answer: ${r.correctAnswer}`),
            r.misconception ? h('p', { class: 'callout warn' }, r.misconception) : null,
            h('p', { class: 'muted small' }, r.explain)))),
          h('p', { class: 'muted small' }, 'Answers come from this scenario\'s own model for next quarter, under "other things equal".'),
          h('div', { class: 'row end' }, h('button', { class: 'btn primary', 'data-autofocus': true, onClick: () => { resolve(true); m.close(); } }, 'Implement policy and advance')));
      };
      const showQ = (i) => {
        if (i >= questions.length) { finishP(); return; }
        const q = questions[i];
        mount(body,
          h('p', { class: 'muted small' }, `Question ${i + 1} of ${questions.length} · You plan to ${cls.parts.map((p) => p.label).join(' and ')}.`),
          h('h3', null, q.prompt),
          h('div', { class: 'opts', role: 'group', 'aria-label': q.prompt }, q.options.map((o, k) => h('button', { class: 'btn opt', onClick: () => { answers[i] = k; showQ(i + 1); } }, o))),
          h('div', { class: 'row end' }, h('button', { class: 'btn ghost small', onClick: () => { resolve(true); m.close(); } }, 'Skip predictions')));
      };
      const m = modal(body, { title: 'Before you implement: predict the effects', wide: true, onClose: () => resolve(false) });
      showQ(0);
    });
  }
  function explainPrompt(changeText) {
    return new Promise((resolve) => {
      const ta = h('textarea', { rows: 4, placeholder: 'Explain the economic reasoning behind this decision…', 'aria-label': 'Your explanation' });
      let done = false;
      const m = modal(h('div', null, h('p', null, h('strong', null, 'Staged: '), changeText), h('p', null, 'This mission asks you to justify each policy decision. Your explanation is saved in your report card.'), ta,
        h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: () => { if (ta.value.trim().length < 15) { toast('Write at least a sentence.'); return; } done = true; m.close(); resolve(ta.value.trim()); } }, 'Save and continue'))),
      { title: 'Explain your decision', onClose: () => { if (!done) resolve(null); } });
    });
  }

  // ---------- transmission ----------
  function chainsForDiff(d) {
    // the profile gates the open-economy and housing chains (a mission can switch those subsystems on)
    const ids = chainIdsForDiff(d, sim.profile, chainFor);
    return ids.map((id) => CHAINS.find((c) => c.id === id)).filter(Boolean);
  }
  function transmission(d, outcome) {
    const chains = chainsForDiff(d);
    if (!chains.length) return Promise.resolve();
    return new Promise((resolve) => {
      const L = level();
      const reduced = prefersReducedMotion(app.settings);
      const comps = outcome.comps;
      const deltaFor = (indId) => {
        const a = comps.after, b = comps.before;
        const map = { consumption: a.C - b.C, investment: a.I - b.I, government: a.G - b.G, exports: a.X - b.X, imports: a.M - b.M, realGDP: a.Y - b.Y, netExports: (a.X - a.M) - (b.X - b.M) };
        if (indId in map) return Math.abs(map[indId]) < 0.005 ? 'little change' : fmt.signedBn(map[indId] * 4, 1) + ' a year';
        if (indId === 'priceLevel') return fmt.signed((outcome.after.sol.P / outcome.before.sol.P - 1) * 100, 2, '%');
        if (indId === 'unemployment' || indId === 'cyclical') return fmt.signed(a.u - b.u, 2, ' pts');
        if (indId === 'potentialGDP') return fmt.signed((outcome.after.c.Ystar / outcome.before.c.Ystar - 1) * 100, 2, '%');
        if (indId === 'mortgageRate') return fmt.signed(outcome.after.c.mortgage - outcome.before.c.mortgage, 2, ' pts');
        return null;
      };
      let ci = 0, story = null;
      const body = h('div', { class: 'chain-host' });
      const play = () => {
        const chain = chains[ci];
        story?.destroy();
        story = storyView({ chain, evidence: { b: outcome.before, a: outcome.after, comps }, mode: 'outcome', level: L, settings: app.settings, autoplay: true,
          heading: chains.length > 1 ? `Chain ${ci + 1} of ${chains.length}` : 'How the policy works', onShowGraph: () => { m.close(); showEconomics(); } });
        const list = h('ol', { class: 'chain' });
        chain.steps.forEach((s, i) => {
          const dv = s.indicator ? deltaFor(s.indicator) : null;
          list.appendChild(h('li', { class: 'chain-step' + (reduced ? ' shown' : ''), style: { animationDelay: reduced ? '0s' : `${i * 0.7}s` } },
            h('span', { class: 'chain-var' }, s.variable), h('span', { class: 'chain-text' }, s[L] || s.plain), dv ? h('span', { class: 'chain-delta' }, dv) : null));
        });
        mount(body, story.el, h('h3', { class: 'chain-all' }, 'All the steps'), list,
          h('div', { class: 'row end' },
            h('button', { class: 'btn ghost small', onClick: play }, '↻ Replay'),
            ci < chains.length - 1 ? h('button', { class: 'btn', onClick: () => { ci++; play(); } }, 'Next chain') : null,
            h('button', { class: 'btn primary', 'data-autofocus': true, onClick: () => m.close() }, 'Continue')),
          h('p', { class: 'muted small' }, 'Figures show the model\'s estimated first-quarter effect compared with making no change.'));
      };
      const m = modal(body, { title: 'Policy transmission', wide: true, onClose: () => { story?.destroy(); resolve(); }, className: 'transmission' });
      play();
    });
  }


  // ---------- objectives & hints ----------
  function renderObjectives() {
    const res = evaluateObjectives(mission, sim.history);
    mount(objectives, h('span', { class: 'kicker' }, 'Your mandate'), h('h2', null, 'Objectives'),
      res.length ? h('ul', { class: 'obj-list' }, res.map((o) => h('li', { class: o.met ? 'met' : 'unmet' }, h('span', { class: 'tick', 'aria-hidden': 'true' }, o.met ? '✓' : '○'), h('span', null, h('span', { class: 'sr-only' }, o.met ? 'Met: ' : 'Not yet met: '), o.text, o.detail ? h('span', { class: 'muted small' }, ' · ' + o.detail) : null))))
        : h('p', { class: 'muted' }, 'Free exploration: there are no objectives in this activity.'),
      h('p', { class: 'muted small' }, 'Objectives are judged on economic outcomes. Your understanding is assessed separately through predictions.'));
  }
  function checkHints() {
    if (app.setting('hints') === false) return;
    const ind = sim.state.ind;
    let fresh = false;
    for (const [i, hn] of (mission.hints || []).entries()) {
      if (ui.hintsShown.has(i)) continue;
      let due = false;
      if (hn.at === 'start') due = sim.state.t === 0;
      else if (hn.at?.startsWith('quarter:')) due = sim.state.t >= +hn.at.slice(8);
      else if (hn.at?.startsWith('condition:')) due = ind.condition.toLowerCase().replace(/\s/g, '-') === hn.at.slice(10).toLowerCase();
      if (due) { ui.hintsShown.add(i); ui.hintList = [...(ui.hintList || []), hn.text]; fresh = true; }
    }
    if (fresh) renderHints(true);
  }

  function renderHints(fresh) {
    const list = ui.hintList || [];
    hintBox.style.display = list.length ? '' : 'none';
    mount(hintBox, h('span', { class: 'kicker' }, 'From your advisers'), h('h2', null, 'Adviser hints'), h('ul', null, list.slice(-3).map((t, i, a) => h('li', { class: fresh && i === a.length - 1 ? 'new' : '' }, t))),
      h('button', { class: 'btn ghost small', onClick: () => { ui.hintList = []; renderHints(); } }, 'Dismiss'));
  }

  // ---------- briefing / finish ----------
  function briefingModal(first) {
    const L = level();
    const b = mission.briefing || {};
    const m = modal(h('div', { class: 'briefing' },
      mission.subtitle ? h('p', { class: 'kicker' }, mission.subtitle) : null,
      h('div', { class: 'md', html: md(L === 'plain' ? b.plain || b.university : b.university || b.plain) }),
      mission.learningOutcomes?.length ? [h('h3', null, 'You will learn to'), h('ul', null, mission.learningOutcomes.map((x) => h('li', null, x)))] : null,
      mission.objectives?.length ? [h('h3', null, 'Objectives'), h('ul', null, mission.objectives.map((o) => h('li', null, o.text)))] : null,
      h('p', { class: 'muted small' }, 'Starting conditions are fictional teaching values, not official statistics.'),
      h('div', { class: 'row end' }, h('button', { class: 'btn primary', 'data-autofocus': true, onClick: () => m.close() }, first ? 'Begin' : 'Close'))),
    { title: mission.title, wide: true, onClose: () => { if (first) checkHints(); } });
  }
  function finish() {
    stopPlay();
    store.remove('cw.autosave');
    app.go('report', { mission, sim, predictionLog: ui.predictionLog, explanations: ui.explanations });
  }

  function renderAll(animate = false) { viewCache = null; renderTop(); renderSituation(); renderHuman(); renderTabs(); renderPolicy(); renderOutcome(); renderExplain(); renderEvidence(); renderDiagram(animate); renderTime(); renderObjectives(); }
  renderAll();
  if (!params.sim) briefingModal(true);
  const onKey = (e) => { if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); advance(1); } };
  document.addEventListener('keydown', onKey);
  return () => { stopPlay(); ui.story?.destroy(); document.removeEventListener('keydown', onKey); };
}

/** Small stepped Art Deco emblems for the institutions (decorative; the panel heading names them). */
function emblem(kind) {
  const paths = {
    // stepped ziggurat with a rising sun: the Treasury
    treasury: [h('path', { d: 'M4 26h24M7 26v-5h18v5M10 21v-5h12v5M13 16v-4h6v4' }), h('path', { d: 'M16 12V5M11.5 7.5l2 2.5M20.5 7.5l-2 2.5M9 11h2.5M20.5 11H23' })],
    // nested lozenge: the Reserve Bank
    rba: [h('path', { d: 'M16 3l12 13-12 13L4 16z' }), h('path', { d: 'M16 9l6 7-6 7-6-7z' }), h('path', { d: 'M4 16h24' })],
    // shield with a bar: APRA
    apra: [h('path', { d: 'M16 3l11 4v8c0 7-5 11-11 14C10 26 5 22 5 15V7z' }), h('path', { d: 'M10 15h12M16 9v12' })],
    // flask: the laboratory
    lab: [h('path', { d: 'M12 4h8M13 4v8l-7 13c-1 2 0 3 2 3h16c2 0 3-1 2-3l-7-13V4' }), h('path', { d: 'M9 20h14' })],
  }[kind] || [];
  return h('span', { class: 'emblem fd-emblem ' + kind, 'aria-hidden': 'true' },
    h('svg', { viewBox: '0 0 32 32', width: '26', height: '26', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, paths));
}

const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

export function headlineFor(ind) {
  const c = ind.condition;
  if (c === 'RECESSION') return `Economy contracts: output falls ${Math.abs(ind.gdpGrowth).toFixed(1)}% over the year as unemployment reaches ${ind.unemployment.toFixed(1)}%`;
  if (c === 'STAGFLATION') return `Prices up ${ind.cpi.toFixed(1)}% while growth stalls: households squeezed from both sides`;
  if (c === 'OVERHEATING') return `Inflation climbs to ${ind.cpi.toFixed(1)}% as demand runs ahead of capacity`;
  if (c === 'SLOWDOWN') return `Growth slows to ${ind.gdpGrowth.toFixed(1)}%; businesses report softer orders`;
  if (c === 'LOW INFLATION') return `Inflation sinks to ${ind.cpi.toFixed(1)}%, below the RBA's target band`;
  if (c === 'BOOM') return `Boom conditions: unemployment at ${ind.unemployment.toFixed(1)}% and firms struggle to hire`;
  return `Steady as she goes: growth ${ind.gdpGrowth.toFixed(1)}%, inflation ${ind.cpi.toFixed(1)}%, unemployment ${ind.unemployment.toFixed(1)}%`;
}

function extraCaption(tab) {
  return {
    cycle: 'Real GDP fluctuates around potential GDP. The gap between them is the output gap.',
    phillips: 'Each dot is one quarter. In the short run, lower unemployment has tended to come with higher inflation, but the relationship shifts when inflation expectations change.',
    cross: 'Planned aggregate expenditure (AE) against real GDP at the current price level. Equilibrium is where AE crosses the 45° line.',
    basket: 'The price level is the cost of a typical basket of goods and services. Inflation is the rate at which it rises. When inflation falls but stays positive, prices still rise, only more slowly.',
    unemployment: 'Unemployment split into frictional, structural and cyclical parts. Demand policy mainly affects the cyclical part.',
    fx: 'The Australian dollar tends to rise when Australian interest rates rise relative to the world, and when commodity prices rise.',
    housing: 'Dwelling prices and the mortgage rate. Higher borrowing costs tend to cool housing demand.',
  }[tab] || '';
}

/** Replay: step through the recorded history quarter by quarter. */
function replayModal(sim, mission) {
  const hist = sim.history.filter((r) => !r.synthetic);
  let i = 0;
  const body = h('div', { class: 'replay' });
  const draw = () => {
    const sub = hist.slice(0, i + 1);
    const pol = sim.policyHistory.filter((p) => p.t <= hist[i].t);
    mount(body,
      h('p', null, h('strong', null, sim.dateLabel(hist[i].t)), ` · GDP growth ${fmt.pct(hist[i].gdpGrowth)} · inflation ${fmt.pct(hist[i].cpi)} · unemployment ${fmt.pct(hist[i].unemployment)}`),
      lineChart({ history: sub, series: [{ key: 'gdpGrowth', label: 'GDP growth' }, { key: 'cpi', label: 'Inflation' }, { key: 'unemployment', label: 'Unemployment' }], unit: '%', zero: true, height: 220, dateLabel: (t) => 'Q' + t, markers: pol.map((p) => ({ t: p.t, label: '◆' })) }),
      h('ul', { class: 'small' }, pol.map((p) => h('li', null, `${p.date}: ${p.changes.map((c) => c.label).join('; ')}`))),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost small', disabled: i === 0, onClick: () => { i--; draw(); } }, '◂ Previous'),
        h('button', { class: 'btn ghost small', disabled: i >= hist.length - 1, onClick: () => { i++; draw(); } }, 'Next ▸'),
        h('button', { class: 'btn ghost small', onClick: () => { i = hist.length - 1; draw(); } }, 'End')));
  };
  draw();
  modal(body, { title: `Replay: ${mission.title}`, wide: true });
}

