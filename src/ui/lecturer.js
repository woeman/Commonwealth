// Lecturer Studio (spec §12): configure, preview and export classroom activities; import class results.
// Everything runs in this browser. Nothing is uploaded anywhere.
import { h, mount, download, readFile, store, fmt, debounce } from './dom.js';
import { app, toast, confirmBox, modal } from './app.js';
import { LESSON_PRESETS } from '../content/presets.js';
import { EVENTS, EVENT_BY_ID } from '../engine/events.js';
import { LAG_PRESETS } from '../engine/params.js';
import { Simulation } from '../engine/sim.js';
import { lineChart } from './chart.js';
import { colourLegend } from './teach/charts.js';
import { DIAGRAM_LABELS } from './foundations.js';
import {
  INSTRUMENTS, LAB_CONDITIONS, F_INDICATORS, OPS, WHENS, objectiveText, indLabel, toEngineInfl, fromEngineInfl,
  field, numInput, textInput, select, checkbox, openPrintView,
} from './teach/common.js';
import { worksheetHTML, markingGuideHTML } from './teach/printouts.js';
import { parseResults, renderClassSummary } from './teach/classSummary.js';

const DRAFT_KEY = 'cw.studio.draft.v1';
export const ACTIVITY_FORMAT = 'commonwealth-activity';
export const CONFIG_FORMAT = 'commonwealth-activity-config';
const EMBED_OPEN = '<script id="cw-embed" type="application/json">';
const SCRIPT_CLOSE = '</' + 'script>';
const GROUP_IDS = ['A', 'B', 'C', 'D'];
const TABS = [['activity', '1 · Activity'], ['economy', '2 · Economy'], ['controls', '3 · Student controls'], ['objectives', '4 · Objectives'], ['groups', '5 · Groups'], ['export', '6 · Preview & export'], ['results', '7 · Class results']];

const slug = (s) => String(s || 'activity').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'activity';

// ------------------------------------------------------------------ config model
export function blankConfig() {
  return {
    id: 'activity-' + Date.now().toString(36), title: 'New class activity', description: '', instructions: ['Read the briefing and record the starting indicators.', 'Predict the effect of your first policy change.', 'Advance time and compare the outcome with your prediction.'],
    learningObjectives: [], discussionQuestions: [], markingGuide: [], course: '', lecturer: '', allowMenu: false,
    seed: 2027, lags: 'simple', start: { year: 2027, q: 1 },
    init: { growth: 2.5, inflationAnnual: 2.5, unemployment: 4.5, cash: 3.5, confHalfLife: 8 }, initExtra: {}, scenarioExtra: {},
    scripted: [], instruments: ['spending', 'tax', 'cash'], controls: 'buttons', diagrams: ['adas', 'cycle'], lab: [],
    duration: 8, predictions: true, hints: true, feedback: true, requireExplanations: false, hintTexts: [],
    objectives: [], groupsOn: false, groups: [],
  };
}

export function fromPreset(p) {
  const c = blankConfig();
  const sc = p.scenario || {};
  const { growth, inflation, unemployment, cash, confHalfLife, ...initExtra } = sc.init || {};
  const { id, title, profile, seed, start, lags, init, scripted, randomEvents, noise, ...scenarioExtra } = sc;
  return {
    ...c, id: p.id.replace(/^preset-/, '') + '-' + Date.now().toString(36).slice(-4), title: p.title, description: p.description || '',
    instructions: [...(p.instructions || [])], learningObjectives: [...(p.learningObjectives || [])], discussionQuestions: [...(p.discussionQuestions || [])],
    markingGuide: structuredClone(p.markingGuide || []), seed: seed ?? 2027, lags: lags || 'simple', start: start || c.start,
    init: { growth: growth ?? 2.5, inflationAnnual: fromEngineInfl(inflation ?? toEngineInfl(2.5)), unemployment: unemployment ?? 4.5, cash: cash ?? 3.5, confHalfLife: confHalfLife ?? 8 },
    initExtra, scenarioExtra, scripted: structuredClone(scripted || []), instruments: [...(p.instruments || [])], diagrams: [...(p.diagrams || ['adas'])],
    lab: Array.isArray(p.lab) ? [...p.lab] : [], duration: p.duration || 8, predictions: p.predictions !== false,
    objectives: structuredClone(p.objectives || []), groupsOn: !!p.groups?.length, groups: structuredClone(p.groups || []), presetId: p.id,
  };
}

export function scenarioOf(cfg) {
  return {
    ...cfg.scenarioExtra, id: cfg.id, title: cfg.title, profile: 'foundations', seed: cfg.seed >>> 0, start: cfg.start, lags: cfg.lags,
    init: { ...cfg.initExtra, growth: cfg.init.growth, inflation: toEngineInfl(cfg.init.inflationAnnual), unemployment: cfg.init.unemployment, cash: cfg.init.cash, confHalfLife: cfg.init.confHalfLife },
    scripted: cfg.scripted.map((s) => ({ t: s.t, id: s.id, mag: s.mag, dur: s.dur })), randomEvents: false, noise: 0,
  };
}

/** Mission-shaped activity config understood by the Foundations screen and the embedded launcher. */
export function toActivity(cfg) {
  const i = cfg.init;
  const steps = cfg.instructions.filter(Boolean);
  const start = `Starting point: real GDP growth ${i.growth}%, inflation ${i.inflationAnnual}%, unemployment ${i.unemployment}%, cash rate ${i.cash}%. These are fictional teaching values.`;
  const instructions = [cfg.description, steps.length ? steps.map((s) => '- ' + s).join('\n') : ''].filter(Boolean).join('\n\n');
  return {
    id: cfg.id, title: cfg.title, kicker: cfg.course || 'Class activity', subtitle: cfg.groupsOn ? 'Controlled classroom experiment' : 'Class activity',
    description: cfg.description, instructions, instructionSteps: steps, learningObjectives: cfg.learningObjectives.filter(Boolean), learningOutcomes: cfg.learningObjectives.filter(Boolean),
    discussionQuestions: cfg.discussionQuestions.filter(Boolean), reflection: cfg.discussionQuestions.filter(Boolean),
    briefing: { plain: [cfg.description, start, steps.length ? steps.map((s) => '- ' + s).join('\n') : ''].filter(Boolean).join('\n\n') },
    scenario: scenarioOf(cfg), instruments: [...cfg.instruments], controls: cfg.controls, diagrams: cfg.diagrams.length ? [...cfg.diagrams] : ['adas'],
    lab: cfg.lab.length ? { only: [...cfg.lab] } : undefined, duration: cfg.duration, predictions: !!cfg.predictions, requireExplanations: !!cfg.requireExplanations,
    hints: cfg.hintTexts.filter((x) => x.text), objectives: cfg.objectives.map((o) => ({ ...o, text: o.text || objectiveText(o) })),
    groups: cfg.groupsOn ? cfg.groups.map((g) => ({ id: g.id, label: g.label, instruments: [...g.instruments], note: g.note || undefined })) : [],
    custom: true, studio: { lags: cfg.lags, seed: cfg.seed },
  };
}

/** Rebuild a Studio config from an exported activity payload (marking guide is not in student files). */
export function fromActivityPayload(p) {
  const a = p.activity, c = blankConfig(), sc = a.scenario || {};
  const { growth, inflation, unemployment, cash, confHalfLife, ...initExtra } = sc.init || {};
  const { id, title, profile, seed, start, lags, init, scripted, randomEvents, noise, ...scenarioExtra } = sc;
  return {
    ...c, id: a.id, title: a.title, description: a.description || '', instructions: a.instructionSteps || [], learningObjectives: a.learningObjectives || [],
    discussionQuestions: a.discussionQuestions || [], course: p.course || '', lecturer: p.lecturer || '', allowMenu: !!p.allowMenu,
    seed: seed ?? 2027, lags: lags || 'simple', start: start || c.start,
    init: { growth: growth ?? 2.5, inflationAnnual: fromEngineInfl(inflation ?? 2.5), unemployment: unemployment ?? 4.5, cash: cash ?? 3.5, confHalfLife: confHalfLife ?? 8 },
    initExtra, scenarioExtra, scripted: scripted || [], instruments: a.instruments || [], controls: a.controls || 'buttons', diagrams: a.diagrams || ['adas'],
    lab: a.lab?.only || [], duration: a.duration || 8, predictions: p.locks?.predictions ?? a.predictions !== false, hints: p.locks?.hints ?? true, feedback: p.locks?.feedback ?? true,
    requireExplanations: !!a.requireExplanations, hintTexts: a.hints || [], objectives: a.objectives || [], groupsOn: !!a.groups?.length, groups: a.groups || [],
  };
}

export function payloadOf(cfg) {
  return {
    format: ACTIVITY_FORMAT, version: 1, createdAt: new Date().toISOString(), activity: toActivity(cfg),
    locks: { predictions: !!cfg.predictions, hints: !!cfg.hints, feedback: !!cfg.feedback },
    course: cfg.course || '', lecturer: cfg.lecturer || '', allowMenu: !!cfg.allowMenu,
  };
}

/** Standalone student file: the pristine game with the activity JSON in #cw-embed. */
export function standaloneHTML(payload) {
  let src = window.__CW_SOURCE__ || document.documentElement.outerHTML;
  if (!/^\s*<!doctype/i.test(src)) src = '<!doctype html>\n' + src;
  const i = src.indexOf(EMBED_OPEN);
  if (i < 0) throw new Error('The embed slot was not found in this copy of the game.');
  const j = src.indexOf(SCRIPT_CLOSE, i + EMBED_OPEN.length);
  const json = JSON.stringify(payload).replace(/</g, '\\u003c');
  let out = src.slice(0, i + EMBED_OPEN.length) + json + src.slice(j);
  const t = payload.activity.title.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  out = out.replace(/<title>[^<]*<\/title>/, () => `<title>${t} · COMMONWEALTH</title>`);
  return out;
}

function validate(cfg) {
  const w = [];
  if (!cfg.title.trim()) w.push('Give the activity a title.');
  const i = cfg.init;
  if (i.growth < -8 || i.growth > 9) w.push('Starting GDP growth outside −8% to 9% may not calibrate cleanly.');
  if (i.inflationAnnual < -2 || i.inflationAnnual > 15) w.push('Starting inflation should be between −2% and 15%.');
  if (i.unemployment < 1.5 || i.unemployment > 16) w.push('Starting unemployment should be between 1.5% and 16%.');
  if (i.cash < 0.1 || i.cash > 12) w.push('The cash rate must be between 0.1% and 12%.');
  if (cfg.duration < 2 || cfg.duration > 40) w.push('Duration must be 2–40 quarters.');
  if (!cfg.instruments.length && !cfg.lab.length && !(cfg.groupsOn && cfg.groups.some((g) => g.instruments.length))) w.push('No instruments are enabled: students can only observe.');
  for (const s of cfg.scripted) if (s.t > cfg.duration) w.push(`Shock "${EVENT_BY_ID[s.id]?.title || s.id}" starts after the activity ends.`);
  if (cfg.groupsOn && !cfg.groups.length) w.push('Groups are switched on but none are defined.');
  return w;
}

// ------------------------------------------------------------------ preview bar
function endPreview() {
  document.getElementById('tt-preview-bar')?.remove();
  app.embedded = null;
  app.go('lecturer', { tab: 'export' });
}
function startPreview(cfg) {
  app.embedded = { ...payloadOf(cfg), preview: true };
  document.getElementById('tt-preview-bar')?.remove();
  document.body.appendChild(h('div', { id: 'tt-preview-bar', class: 'tt-preview-bar no-print', role: 'region', 'aria-label': 'Studio preview' },
    h('span', null, h('strong', null, 'Studio preview'), ' · you are seeing exactly what students see (lecturer locks applied).'),
    h('button', { class: 'btn small gold', onClick: endPreview }, '← Return to the Studio')));
  app.go('embedded');
}

// ------------------------------------------------------------------ screen
export function lecturerScreen(root, params) {
  let cfg = params.config || store.get(DRAFT_KEY, null) || fromPreset(LESSON_PRESETS[0] || { id: 'blank', title: 'New activity', scenario: {} });
  cfg = { ...blankConfig(), ...cfg };
  const ui = lecturerScreen.ui || (lecturerScreen.ui = { tab: 'activity', results: [], outcome: 'unemployment' });
  if (params.tab) ui.tab = params.tab;
  document.getElementById('tt-preview-bar')?.remove();
  app.embedded = null;

  const save = debounce(() => store.set(DRAFT_KEY, cfg), 300);
  const change = (fn, rerender = false) => { fn(); save(); if (rerender) render(); else refreshSide(); };

  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Studio sections' });
  const body = h('div', { class: 'tt-body' });
  const side = h('aside', { class: 'tt-side' });
  const presetSel = select([['', 'Choose a lesson preset…'], ...LESSON_PRESETS.map((p) => [p.id, p.title])], '', () => {}, { 'aria-label': 'Lesson preset' });

  root.appendChild(h('div', { class: 'page tt-page studio' },
    h('header', { class: 'page-head' },
      h('button', { class: 'btn ghost small', onClick: () => app.go('menu') }, '← Menu'),
      h('p', { class: 'kicker' }, 'For teaching'), h('h1', null, 'Lecturer Studio'),
      h('p', { class: 'lede' }, 'Build an activity, preview it as a student, then export one offline HTML file for your learning management system. ',
        h('strong', null, 'Everything stays on this computer: nothing is uploaded.')),
      h('div', { class: 'row wrap tt-toolbar' }, presetSel,
        h('button', { class: 'btn small', onClick: async () => { const p = LESSON_PRESETS.find((x) => x.id === presetSel.value); if (!p) { toast('Choose a preset first.'); return; } if (await confirmBox(`Replace the current draft with the preset "${p.title}"?`, 'Load preset')) { cfg = fromPreset(p); save(); ui.tab = 'activity'; render(); } } }, 'Load preset'),
        h('button', { class: 'btn small ghost', onClick: async () => { if (await confirmBox('Start a blank activity? The current draft is replaced.', 'Start blank')) { cfg = blankConfig(); save(); ui.tab = 'activity'; render(); } } }, 'Start blank'),
        h('button', { class: 'btn small ghost', onClick: importConfig }, 'Import activity…'),
        h('button', { class: 'btn small primary', onClick: () => startPreview(cfg) }, '▶ Live preview'),
      )),
    tabs,
    h('div', { class: 'tt-layout' }, body, side)));

  function render() {
    mount(tabs, TABS.map(([id, label]) => h('button', { role: 'tab', class: 'tab' + (ui.tab === id ? ' on' : ''), 'aria-selected': String(ui.tab === id), onClick: () => { ui.tab = id; render(); } }, label)));
    const fn = { activity: tabActivity, economy: tabEconomy, controls: tabControls, objectives: tabObjectives, groups: tabGroups, export: tabExport, results: tabResults }[ui.tab];
    mount(body, fn());
    refreshSide();
  }

  // ---------- side summary + no-intervention path ----------
  const refreshSide = debounce(() => {
    if (ui.tab === 'results') { mount(side, moodleHelp()); return; }
    const warn = validate(cfg);
    let sim = null, err = null;
    try { sim = new Simulation(scenarioOf(cfg)); sim.run(cfg.duration); } catch (e) { err = e.message; }
    const q0 = sim?.history.find((r) => r.t === 0);
    mount(side,
      h('section', { class: 'panel' }, h('h3', null, cfg.title || 'Untitled'),
        h('p', { class: 'muted small' }, `${cfg.duration} quarters · seed ${cfg.seed} · ${cfg.groupsOn ? cfg.groups.length + ' groups' : 'single activity'} · ${cfg.objectives.length} objectives`),
        warn.length ? h('ul', { class: 'tt-warn' }, warn.map((w) => h('li', null, w))) : h('p', { class: 'small tt-ok' }, '✓ Ready to preview and export.'),
        err ? h('p', { class: 'callout warn' }, 'Engine error: ' + err) : null,
        q0 ? [h('h4', null, 'Quarter 0 (as students will see it)'), h('dl', { class: 'kv' }, [['GDP growth', fmt.pct(q0.gdpGrowth)], ['Inflation', fmt.pct(q0.cpi)], ['Unemployment', fmt.pct(q0.unemployment)], ['Cash rate', fmt.pct(q0.cash, 2)], ['Output gap', fmt.signed(q0.outputGap, 1, '%')], ['Condition', q0.condition]].map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))] : null,
        sim ? [h('h4', null, 'If students change nothing'),
          colourLegend(lineChart({ history: sim.history.filter((r) => r.t >= 0), series: [{ key: 'gdpGrowth', label: 'GDP growth' }, { key: 'cpi', label: 'Inflation' }, { key: 'unemployment', label: 'Unemployment' }], unit: '%', zero: true, height: 200, compact: true, dateLabel: (t) => 'Q' + t, markers: cfg.scripted.map((s) => ({ t: s.t, label: '⚡' })) })),
          h('p', { class: 'muted small' }, 'Baseline path with no policy change. Same seed for every student, so every student starts from, and faces, the same economy.')] : null),
    );
  }, 250);

  // ---------- tab: activity ----------
  function listArea(label, arr, set, help, rows = 4) {
    return field(label, h('textarea', { rows: Math.max(rows, arr.length + 1), onInput: (e) => change(() => set(e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))) }, arr.join('\n')), help || 'One per line.');
  }
  function tabActivity() {
    return h('div', { class: 'tt-form' },
      h('section', { class: 'panel' }, h('h2', null, 'About the activity'),
        field('Activity title', textInput(cfg.title, (v) => change(() => { cfg.title = v; }), { 'data-autofocus': true })),
        field('Description (shown to students)', h('textarea', { rows: 3, onInput: (e) => change(() => { cfg.description = e.target.value; }) }, cfg.description)),
        h('div', { class: 'two' }, field('Course or unit (optional)', textInput(cfg.course, (v) => change(() => { cfg.course = v; }))), field('Lecturer name (optional)', textInput(cfg.lecturer, (v) => change(() => { cfg.lecturer = v; })))),
        field('Activity ID', textInput(cfg.id, (v) => change(() => { cfg.id = slug(v); })), 'Stored in every student result so the class summary can match files to this activity.')),
      h('section', { class: 'panel' }, h('h2', null, 'Student instructions and learning objectives'),
        listArea('Instructions (numbered steps)', cfg.instructions, (v) => { cfg.instructions = v; }, null, 6),
        listArea('Learning objectives', cfg.learningObjectives, (v) => { cfg.learningObjectives = v; }),
        listArea('Discussion questions (also used as report-card reflection prompts)', cfg.discussionQuestions, (v) => { cfg.discussionQuestions = v; })),
      h('section', { class: 'panel' }, h('h2', null, 'Marking guide (lecturer only)'),
        h('p', { class: 'muted small' }, 'Model answers and criteria appear in the printable marking guide. They are never included in the student file.'),
        cfg.markingGuide.map((m, k) => h('div', { class: 'tt-card' },
          field(`Question ${k + 1}`, textInput(m.question, (v) => change(() => { m.question = v; }))),
          field('Model answer', h('textarea', { rows: Math.max(3, Math.ceil((m.modelAnswer || '').length / 95) + 1), onInput: (e) => change(() => { m.modelAnswer = e.target.value; }) }, m.modelAnswer || '')),
          field('Marking criteria (one per line)', h('textarea', { rows: Math.max(3, (m.criteria || []).length + 1), onInput: (e) => change(() => { m.criteria = e.target.value.split('\n').map((s) => s.trim()).filter(Boolean); }) }, (m.criteria || []).join('\n'))),
          h('button', { class: 'btn small danger', onClick: () => change(() => cfg.markingGuide.splice(k, 1), true) }, 'Remove question'))),
        h('button', { class: 'btn small', onClick: () => change(() => cfg.markingGuide.push({ question: '', modelAnswer: '', criteria: [] }), true) }, '+ Add marking-guide question')),
    );
  }

  // ---------- tab: economy ----------
  function tabEconomy() {
    const i = cfg.init;
    const num = (label, key, opts, help) => field(label, numInput(i[key], (v) => change(() => { i[key] = v; }), opts), help);
    return h('div', { class: 'tt-form' },
      h('section', { class: 'panel' }, h('h2', null, 'Starting conditions (quarter 0)'),
        h('p', { class: 'muted small' }, 'The engine back-solves a demand shift so quarter 0 shows these values. All values are fictional teaching values.'),
        h('div', { class: 'tt-grid3' },
          num('Real GDP growth (% a year)', 'growth', { step: 0.1, min: -8, max: 9 }),
          num('Inflation (% a year)', 'inflationAnnual', { step: 0.1, min: -2, max: 15 }),
          num('Unemployment rate (%)', 'unemployment', { step: 0.1, min: 1.5, max: 16 }),
          num('Cash rate (%)', 'cash', { step: 0.05, min: 0.1, max: 12 }),
          num('Persistence of the initial shock (half-life, quarters)', 'confHalfLife', { step: 1, min: 1, max: 40 }, 'Larger = the problem lasts longer without policy.'),
          field('Duration (quarters)', numInput(cfg.duration, (v) => change(() => { cfg.duration = Math.max(2, Math.min(40, Math.round(v))); }), { step: 1, min: 2, max: 40 })),
        )),
      h('section', { class: 'panel' }, h('h2', null, 'Controlled conditions'),
        h('div', { class: 'tt-grid3' },
          field('Random seed', numInput(cfg.seed, (v) => change(() => { cfg.seed = Math.abs(Math.round(v)); }), { step: 1, min: 0 }), 'Same seed = identical scenario for every student.'),
          field('Policy transmission lags', select(Object.entries(LAG_PRESETS).map(([k, v]) => [k, `${k[0].toUpperCase() + k.slice(1)}: ${v.label}`]), cfg.lags, (v) => change(() => { cfg.lags = v; }))),
          field('Start date', select([2025, 2026, 2027, 2028, 2030].flatMap((y) => [1, 2, 3, 4].map((q) => [`${y}-${q}`, `${['March', 'June', 'September', 'December'][q - 1]} quarter ${y}`])), `${cfg.start.year}-${cfg.start.q}`, (v) => change(() => { const [y, q] = v.split('-').map(Number); cfg.start = { year: y, q }; }))),
        ),
        h('p', { class: 'muted small' }, 'Foundations activities never include unscripted random events or noise: only the shocks you script below.')),
      h('section', { class: 'panel' }, h('h2', null, 'Scripted shocks'),
        h('p', { class: 'muted small' }, 'Every student (and every group) experiences these at exactly the same quarter.'),
        cfg.scripted.length ? h('table', { class: 'tbl tt-edit' }, h('thead', null, h('tr', null, ['Event', 'Starts in quarter', 'Magnitude', 'Duration (quarters)', ''].map((x) => h('th', null, x)))),
          h('tbody', null, cfg.scripted.map((s, k) => h('tr', null,
            h('td', null, select(EVENTS.map((e) => [e.id, `${e.title} (${e.cat})`]), s.id, (v) => change(() => { s.id = v; }, true), { 'aria-label': `Shock ${k + 1} event` }), h('div', { class: 'muted small' }, EVENT_BY_ID[s.id]?.teach || EVENT_BY_ID[s.id]?.body || '')),
            h('td', null, numInput(s.t, (v) => change(() => { s.t = Math.max(0, Math.round(v)); }), { step: 1, min: 0, max: 40, width: '6em', 'aria-label': `Shock ${k + 1} quarter` })),
            h('td', null, numInput(s.mag, (v) => change(() => { s.mag = Math.max(0.1, Math.min(2.5, v)); }), { step: 0.1, min: 0.1, max: 2.5, width: '6em', 'aria-label': `Shock ${k + 1} magnitude` })),
            h('td', null, numInput(s.dur, (v) => change(() => { s.dur = Math.max(1, Math.round(v)); }), { step: 1, min: 1, max: 30, width: '6em', 'aria-label': `Shock ${k + 1} duration` })),
            h('td', null, h('button', { class: 'btn small danger', 'aria-label': `Remove shock ${k + 1}`, onClick: () => change(() => cfg.scripted.splice(k, 1), true) }, 'Remove')))))) : h('p', { class: 'muted' }, 'No scripted shocks.'),
        h('button', { class: 'btn small', onClick: () => change(() => cfg.scripted.push({ t: 2, id: 'oil_shock', mag: 1, dur: 4 }), true) }, '+ Add shock')),
    );
  }

  // ---------- tab: controls ----------
  function tabControls() {
    const toggleIn = (arr, id, on) => { const s = new Set(arr); on ? s.add(id) : s.delete(id); return [...s]; };
    return h('div', { class: 'tt-form' },
      h('section', { class: 'panel' }, h('h2', null, 'Policy instruments'),
        cfg.groupsOn ? h('p', { class: 'callout' }, 'Groups are on: each group uses its own instrument set (tab 5). These settings apply when no group is chosen.') : null,
        h('div', { class: 'tt-checks' }, INSTRUMENTS.map((ins) => checkbox(ins.label, cfg.instruments.includes(ins.id), (v) => change(() => { cfg.instruments = toggleIn(cfg.instruments, ins.id, v); })))),
        field('Control style', select([['buttons', 'Direction buttons (Increase / Decrease / Maintain)'], ['sliders', 'Sliders (continuous)']], cfg.controls, (v) => change(() => { cfg.controls = v; })))),
      h('section', { class: 'panel' }, h('h2', null, 'Hypothetical conditions (Economic Laboratory panel)'),
        h('p', { class: 'muted small' }, 'Students can change these to explore AD/AS shifts. They are labelled as hypothetical conditions, not policy instruments.'),
        h('div', { class: 'tt-checks' }, LAB_CONDITIONS.filter(([k]) => k !== 'labour').map(([k, l]) => checkbox(l, cfg.lab.includes(k), (v) => change(() => { cfg.lab = toggleIn(cfg.lab, k, v); }))))),
      h('section', { class: 'panel' }, h('h2', null, 'Diagrams shown'),
        h('div', { class: 'tt-checks' }, Object.entries(DIAGRAM_LABELS).map(([k, l]) => checkbox(l, cfg.diagrams.includes(k), (v) => change(() => { cfg.diagrams = toggleIn(cfg.diagrams, k, v); if (!cfg.diagrams.length) cfg.diagrams = ['adas']; })))),
        h('p', { class: 'muted small' }, 'The first ticked diagram opens first. Foundations diagrams are drawn from the simulation itself.')),
      h('section', { class: 'panel' }, h('h2', null, 'Learning settings (locked for students)'),
        h('div', { class: 'tt-checks col' },
          checkbox('Require predictions before each policy change', cfg.predictions, (v) => change(() => { cfg.predictions = v; })),
          checkbox('Show hints', cfg.hints, (v) => change(() => { cfg.hints = v; })),
          checkbox('Show immediate feedback on predictions and answers', cfg.feedback, (v) => change(() => { cfg.feedback = v; })),
          checkbox('Require a written explanation for each policy decision', cfg.requireExplanations, (v) => change(() => { cfg.requireExplanations = v; })),
          checkbox('Allow students to open the full game from this file', cfg.allowMenu, (v) => change(() => { cfg.allowMenu = v; })),
        ),
        h('p', { class: 'muted small' }, 'Turn feedback and hints off for independent exercises. Students cannot change locked settings in the exported file.')),
      h('section', { class: 'panel' }, h('h2', null, 'Adviser hints (optional)'),
        cfg.hintTexts.map((hn, k) => h('div', { class: 'row wrap tt-hint' },
          select([['start', 'At the start'], ...Array.from({ length: cfg.duration }, (_, q) => [`quarter:${q + 1}`, `From quarter ${q + 1}`]), ['condition:recession', 'If in recession'], ['condition:overheating', 'If overheating'], ['condition:stagflation', 'If stagflation']], hn.at, (v) => change(() => { hn.at = v; }), { 'aria-label': `Hint ${k + 1} timing` }),
          textInput(hn.text, (v) => change(() => { hn.text = v; }), { 'aria-label': `Hint ${k + 1} text`, class: 'grow' }),
          h('button', { class: 'btn small danger', onClick: () => change(() => cfg.hintTexts.splice(k, 1), true) }, 'Remove'))),
        h('button', { class: 'btn small', onClick: () => change(() => cfg.hintTexts.push({ at: 'start', text: '' }), true) }, '+ Add hint')),
    );
  }

  // ---------- tab: objectives ----------
  function tabObjectives() {
    const metrics = [...F_INDICATORS.map((i) => [i.id, i.label]), ...['realGDP', 'priceLevel', 'debtGDP', 'unemployment'].map((k) => [`change:${k}`, indLabel(`change:${k}`)]), ['pctChange:realGDP', indLabel('pctChange:realGDP')]];
    const quick = [
      ['Unemployment ≤ 5.5% at the end', { metric: 'unemployment', op: '<=', value: 5.5, when: 'final' }],
      ['Inflation within 2–3% at the end', { metric: 'cpi', op: 'between', value: [2, 3], when: 'final' }],
      ['GDP growth ≥ 2% at the end', { metric: 'gdpGrowth', op: '>=', value: 2, when: 'final' }],
      ['No overheating: output gap ≤ 1.5% every quarter', { metric: 'outputGap', op: '<=', value: 1.5, when: 'all' }],
      ['Inflation ≤ 4% every quarter', { metric: 'cpi', op: '<=', value: 4, when: 'all' }],
    ];
    return h('div', { class: 'tt-form' }, h('section', { class: 'panel' }, h('h2', null, 'Economic objectives'),
      h('p', { class: 'muted small' }, 'Objectives are checked automatically against the simulated outcomes and appear in each student\'s report card and result file. They measure economic performance only; understanding is assessed separately through predictions.'),
      cfg.objectives.length ? h('table', { class: 'tbl tt-edit' }, h('thead', null, h('tr', null, ['Indicator', 'Test', 'Value', 'When', 'Weight', 'Text shown to students', ''].map((x) => h('th', null, x)))),
        h('tbody', null, cfg.objectives.map((o, k) => h('tr', null,
          h('td', null, select(metrics, o.metric, (v) => change(() => { o.metric = v; }), { 'aria-label': `Objective ${k + 1} indicator` })),
          h('td', null, select(OPS, o.op, (v) => change(() => { o.op = v; if (v === 'between' && !Array.isArray(o.value)) o.value = [o.value, o.value + 1]; if (v !== 'between' && Array.isArray(o.value)) o.value = o.value[0]; }, true), { 'aria-label': `Objective ${k + 1} test` })),
          h('td', null, o.op === 'between'
            ? h('div', { class: 'row' }, numInput(o.value[0], (v) => change(() => { o.value[0] = v; }), { step: 0.1, width: '5em', 'aria-label': `Objective ${k + 1} lower bound` }), '–', numInput(o.value[1], (v) => change(() => { o.value[1] = v; }), { step: 0.1, width: '5em', 'aria-label': `Objective ${k + 1} upper bound` }))
            : numInput(o.value, (v) => change(() => { o.value = v; }), { step: 0.1, width: '6em', 'aria-label': `Objective ${k + 1} value` })),
          h('td', null, select(WHENS, o.when, (v) => change(() => { o.when = v; }), { 'aria-label': `Objective ${k + 1} timing` })),
          h('td', null, numInput(o.weight ?? 1, (v) => change(() => { o.weight = Math.max(0, v); }), { step: 1, min: 0, width: '4em', 'aria-label': `Objective ${k + 1} weight` })),
          h('td', null, textInput(o.text, (v) => change(() => { o.text = v; }), { placeholder: objectiveText(o), 'aria-label': `Objective ${k + 1} text` })),
          h('td', null, h('button', { class: 'btn small danger', 'aria-label': `Remove objective ${k + 1}`, onClick: () => change(() => cfg.objectives.splice(k, 1), true) }, 'Remove')))))) : h('p', { class: 'muted' }, 'No objectives: free exploration.'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn small', onClick: () => change(() => cfg.objectives.push({ id: 'obj' + (cfg.objectives.length + 1), metric: 'unemployment', op: '<=', value: 5.5, when: 'final', weight: 1, text: '' }), true) }, '+ Add objective'),
        h('span', { class: 'muted small' }, 'Quick add:'),
        quick.map(([label, o]) => h('button', { class: 'btn small ghost', onClick: () => change(() => cfg.objectives.push({ id: 'obj' + (cfg.objectives.length + 1) + '-' + o.metric, weight: 1, text: '', ...structuredClone(o) }), true) }, label)))));
  }

  // ---------- tab: groups ----------
  function tabGroups() {
    return h('div', { class: 'tt-form' }, h('section', { class: 'panel' }, h('h2', null, 'Controlled classroom experiment'),
      h('p', null, 'Give every group the identical economy (same starting point, seed and scripted shocks) but a different set of instruments. Differences in outcomes then come from policy, not luck.'),
      checkbox('Use groups in this activity', cfg.groupsOn, (v) => change(() => {
        cfg.groupsOn = v;
        if (v && !cfg.groups.length) cfg.groups = [
          { id: 'A', label: 'Fiscal policy only', instruments: ['spending', 'tax'] }, { id: 'B', label: 'Monetary policy only', instruments: ['cash'] },
          { id: 'C', label: 'Fiscal and monetary policy', instruments: ['spending', 'tax', 'cash'] }, { id: 'D', label: 'No intervention (control group)', instruments: [] }];
      }, true)),
      cfg.groupsOn ? [
        cfg.groups.map((g, k) => h('div', { class: 'tt-card' },
          h('div', { class: 'row wrap' }, h('strong', { class: 'tt-group-id' }, 'Group ' + g.id), field('Task label', textInput(g.label, (v) => change(() => { g.label = v; }))),
            field('Note to students (optional)', textInput(g.note || '', (v) => change(() => { g.note = v; })))),
          h('div', { class: 'tt-checks' }, INSTRUMENTS.map((ins) => checkbox(ins.label, g.instruments.includes(ins.id), (v) => change(() => { const s = new Set(g.instruments); v ? s.add(ins.id) : s.delete(ins.id); g.instruments = [...s]; }), { 'aria-label': `Group ${g.id}: ${ins.label}` }))),
          h('button', { class: 'btn small danger', onClick: () => change(() => { cfg.groups.splice(k, 1); cfg.groups.forEach((x, n) => { x.id = GROUP_IDS[n]; }); }, true) }, 'Remove group'))),
        cfg.groups.length < 4 ? h('button', { class: 'btn small', onClick: () => change(() => cfg.groups.push({ id: GROUP_IDS[cfg.groups.length], label: 'New group', instruments: [] }), true) }, '+ Add group') : null,
        h('p', { class: 'muted small' }, `All groups use seed ${cfg.seed}. Students pick their group when they open the file; the group is stored in their result.`),
      ] : null));
  }

  // ---------- tab: export ----------
  function tabExport() {
    const warn = validate(cfg);
    return h('div', { class: 'tt-form' },
      h('section', { class: 'panel' }, h('h2', null, 'Live preview'),
        h('p', null, 'Launch the activity exactly as a student will see it, with your locked settings. A bar at the top of the page brings you back to the Studio.'),
        h('button', { class: 'btn primary', onClick: () => startPreview(cfg) }, '▶ Launch preview')),
      h('section', { class: 'panel' }, h('h2', null, 'Student file (standalone HTML)'),
        h('p', null, 'One self-contained file (about 0.5 MB) that runs offline in any modern browser. Students need no account, installation or internet connection.'),
        warn.length ? h('ul', { class: 'tt-warn' }, warn.map((w) => h('li', null, w))) : null,
        h('button', { class: 'btn gold', onClick: exportHTML }, '⬇ Export student HTML file')),
      h('section', { class: 'panel' }, h('h2', null, 'Activity configuration (JSON)'),
        h('p', { class: 'muted small' }, 'Save your full Studio configuration (including the marking guide) to edit later or share with colleagues.'),
        h('div', { class: 'row wrap' }, h('button', { class: 'btn', onClick: exportConfig }, '⬇ Export configuration'), h('button', { class: 'btn ghost', onClick: importConfig }, 'Import configuration or activity file…'))),
      h('section', { class: 'panel' }, h('h2', null, 'Printables'),
        h('p', { class: 'muted small' }, 'Opens a print-ready page in a new tab (use your browser\'s Print → Save as PDF).'),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn', onClick: () => openPrintView(`${cfg.title} - student worksheet`, worksheetHTML(cfg), download) }, 'Student worksheet'),
          h('button', { class: 'btn', onClick: () => openPrintView(`${cfg.title} - marking guide`, markingGuideHTML(cfg), download) }, 'Marking guide and model answers'))),
      moodleHelp(),
    );
  }
  function exportHTML() {
    const w = validate(cfg).filter((x) => x.startsWith('Give') || x.startsWith('The cash') || x.startsWith('Duration'));
    if (w.length) { toast(w[0]); return; }
    try {
      const html = standaloneHTML(payloadOf(cfg));
      download(`${slug(cfg.title)}.html`, html, 'text/html');
      toast('Student file saved to your downloads folder. Nothing was uploaded.', 'gold');
    } catch (e) { console.error(e); toast('Export failed: ' + e.message); }
  }
  function exportConfig() {
    download(`${slug(cfg.title)}-config.json`, JSON.stringify({ format: CONFIG_FORMAT, version: 1, savedAt: new Date().toISOString(), config: cfg }, null, 2));
    toast('Configuration saved to your downloads folder.');
  }
  async function importConfig() {
    const files = await readFile('.json,.html,.htm');
    const f = files[0]; if (!f) return;
    try {
      let o;
      if (/^\s*</.test(f.text)) {
        const i = f.text.indexOf(EMBED_OPEN), j = f.text.indexOf(SCRIPT_CLOSE, i);
        if (i < 0) throw new Error('no embed');
        o = JSON.parse(f.text.slice(i + EMBED_OPEN.length, j));
      } else o = JSON.parse(f.text);
      if (o?.format === CONFIG_FORMAT) cfg = { ...blankConfig(), ...o.config };
      else if (o?.format === ACTIVITY_FORMAT) cfg = fromActivityPayload(o);
      else if (o?.format === 'commonwealth-result') { toast('That is a student result. Import it in the Class results tab.'); return; }
      else throw new Error('format');
      save(); ui.tab = 'activity'; render(); toast(`Loaded "${cfg.title}".`);
    } catch { toast(`${f.name} is not a COMMONWEALTH activity or configuration.`); }
  }

  // ---------- tab: results ----------
  function tabResults() {
    const host = h('div', { class: 'tt-summary' });
    const sec = h('div', { class: 'tt-form' },
      h('section', { class: 'panel' }, h('h2', null, 'Class results'),
        h('p', null, 'Import the result files your students submitted (select many at once). ', h('strong', null, 'Files are read in this browser tab only; nothing is uploaded or stored.')),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn primary', onClick: async () => {
            const files = await readFile('.json');
            const { ok, bad } = parseResults(files);
            const key = (r) => `${r.studentId}|${r.completedAt}|${r._file}`;
            const have = new Set(ui.results.map(key));
            ui.results.push(...ok.filter((r) => !have.has(key(r))));
            if (bad.length) toast(`Skipped ${bad.length} file(s) that are not result files: ${bad.slice(0, 3).join(', ')}`);
            else toast(`Imported ${ok.length} result file(s).`);
            renderClassSummary(host, ui, cfg);
          } }, 'Import result files…'),
          ui.results.length ? h('button', { class: 'btn ghost', onClick: () => { ui.results = []; renderClassSummary(host, ui, cfg); } }, 'Clear') : null),
        h('p', { class: 'muted small' }, 'Results are classroom practice data. A locally run file cannot guarantee that a result has not been edited, so do not use it for secure formal assessment.')),
      host);
    renderClassSummary(host, ui, cfg);
    return sec;
  }

  render();
  return () => {};
}

function moodleHelp() {
  return h('section', { class: 'panel tt-help' }, h('h2', null, 'How to use with Moodle'),
    h('ol', null,
      h('li', null, 'Export the student HTML file (tab 6).'),
      h('li', null, 'In your Moodle course, turn editing on and add a ', h('strong', null, 'File'), ' resource. Upload the HTML file. Under Appearance choose ', h('em', null, 'Force download'), ' so students save it rather than open it inside Moodle (Moodle may block or sandbox scripts in course pages).'),
      h('li', null, 'Students download the file and open it in Chrome, Edge, Firefox or Safari. It works offline; no login or installation is needed.'),
      h('li', null, 'At the end, students choose ', h('em', null, 'Download result (JSON for your lecturer)'), ' on the report card.'),
      h('li', null, 'Add an ', h('strong', null, 'Assignment'), ' activity with file submissions (accepted type .json) where students upload that result file.'),
      h('li', null, 'Download all submissions from the Assignment (Download all submissions gives a zip; unzip it), then import the .json files in tab 7.')),
    h('p', { class: 'muted small' }, 'Limitations: phones and tablets may not open downloaded HTML files easily; ask students to use a laptop or desktop. Progress is saved in the browser on the student\'s own device. This is not a secure exam tool.'));
}

export function register(a) { a.register('lecturer', lecturerScreen); }
