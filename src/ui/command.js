// Command interface (Policymaker / Commonwealth): setup, historical scenarios and the
// grand-strategy "Treasury operations centre" screen.
import { h, mount, store, download, fmt, prefersReducedMotion } from './dom.js';
import { modal, toast, confirmBox, sound } from './app.js';
import { Simulation, diffPolicy } from '../engine/sim.js';
import { PROFILES, PROFILE_FLAG_INFO, LAG_PRESETS } from '../engine/params.js';
import { requiresLegislation } from '../engine/ext/politics.js';
import { HISTORICAL, HISTORICAL_NOTE } from '../content/historical.js';
import { START_SCENARIOS, ROLES, ROLE_BY_ID, roleCan, roleOf } from './command/scenarios.js';
import { advanceQuarter, politicsActive } from './command/autogov.js';
import { fmtInd, indMeta } from './command/common.js';
import { overviewDept, treasuryDept, rbaDept, housingDept, tradeDept, populationDept, structuralDept, strategyDept } from './command/depts-economy.js';
import { statisticsDept, recordsDept, advisersDept, mapDept, industriesDept, householdsDept, politicsDept, openIndicator } from './command/depts-data.js';
import { theoryLabDept, timelinesDept } from './command/depts-lab.js';
import { situationRoom } from './command/situation.js';
import { livingMap } from './living/livingMap.js';
import { presentDecisions } from './institutions/index.js';
import { icon } from './icons.js';
const PHONE = () => typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches;
const TOUCH = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export function register(app) {
  app.register('setup', (root, params) => setupScreen(root, params, app));
  app.register('historical', (root, params) => historicalScreen(root, params, app));
  app.register('command', (root, params) => commandScreen(root, params, app));
}

const randomSeed = () => Math.floor(Math.random() * 900000) + 100000;
const backBtn = (app, to = 'menu') => h('button', { class: 'btn ghost small', onClick: () => app.go(to) }, '← Back');

function applyRole(sc, role) {
  sc.policy = sc.policy || {};
  sc.profileOverrides = sc.profileOverrides || {};
  if (role === 'governor') { sc.profileOverrides.autonomousFiscal = true; sc.policy.rbaMode = 'player'; }
  else if (role === 'pm') sc.policy.rbaMode = 'player';
  else if (!sc.cmd?.era?.governmentSetsRates) sc.policy.rbaMode = 'auto';
  return sc;
}

// ================================================================== setup
function setupScreen(root, params, app) {
  const st = {
    profile: params?.profile === 'commonwealth' ? 'commonwealth' : 'policymaker',
    start: 'present', role: 'treasurer', seed: randomSeed(), lags: 'realistic', randomEvents: true, freq: 0.6,
    politics: params?.profile === 'commonwealth', firstElection: 6, autopause: true,
    custom: { ...START_SCENARIOS.find((s) => s.id === 'custom').init },
    adv: {},
  };
  const host = h('div', { class: 'cx-setup-grid' });
  const flagsOf = () => ({ ...PROFILES[st.profile], ...st.adv, lags: st.lags, randomEvents: st.randomEvents, politics: st.politics ? PROFILES[st.profile].politics || true : PROFILES[st.profile].politics, ...(st.role === 'governor' ? { autonomousFiscal: true } : {}) });

  const build = () => {
    const sdef = START_SCENARIOS.find((s) => s.id === st.start);
    const sc = {
      id: 'cmd-' + sdef.id, title: sdef.title, profile: st.profile, seed: st.seed >>> 0, start: { ...sdef.start }, lags: st.lags,
      init: sdef.custom ? { ...st.custom } : { ...sdef.init }, scripted: structuredClone(sdef.scripted || []), policy: structuredClone(sdef.policy || {}),
      profileOverrides: { ...st.adv }, randomEvents: st.randomEvents, eventFrequency: st.freq, politicsOff: !st.politics, firstElection: st.firstElection,
      cmd: { role: st.role, startId: sdef.id, autopause: st.autopause },
    };
    if (!st.randomEvents) sc.profileOverrides.randomEvents = false;
    return applyRole(sc, st.role);
  };
  const start = () => {
    try { const sim = new Simulation(build()); app.go('command', { sim, fresh: true }); } catch (e) { console.error(e); toast('Could not start: ' + e.message); }
  };

  const optCard = (group, item, on, onPick) => h('button', { type: 'button', class: 'cx-opt' + (on ? ' on' : ''), role: 'radio', 'aria-checked': String(on), onClick: onPick },
    h('span', { class: 'kicker' }, item.kicker), h('strong', null, item.title), h('span', { class: 'cx-opt-text' }, item.summary || item.text));

  const render = () => {
    const flags = flagsOf();
    const sdef = START_SCENARIOS.find((s) => s.id === st.start);
    const num = (k, label, min, max, step) => h('label', { class: 'cx-field' }, h('span', null, label), h('input', { type: 'number', min, max, step, value: st.custom[k], onChange: (e) => { st.custom[k] = Math.max(min, Math.min(max, +e.target.value)); } }));
    const tog = (label, get, set, help) => h('label', { class: 'cx-switch cx-field-row' }, h('input', { type: 'checkbox', checked: !!get(), onChange: (e) => { set(e.target.checked); render(); } }), h('span', { class: 'cx-switch-ui', 'aria-hidden': 'true' }), h('span', null, label, help ? h('small', { class: 'muted' }, ' — ' + help) : null));
    const advToggles = st.profile === 'commonwealth' ? [
      ['regions', 'States, territories and industries'], ['heterogeneity', 'Heterogeneous households'], ['hysteresis', 'Labour-market hysteresis'], ['supplyShocksHitLRAS', 'Supply shocks reduce potential output'],
    ] : [['hysteresis', 'Labour-market hysteresis'], ['supplyShocksHitLRAS', 'Supply shocks reduce potential output']];
    mount(host,
      h('div', { class: 'cx-setup-main' },
        h('section', { class: 'cx-card' }, h('header', { class: 'cx-card-head' }, h('span', { class: 'kicker' }, 'I'), h('h3', null, 'Starting position')),
          h('div', { class: 'cx-opts', role: 'radiogroup', 'aria-label': 'Starting scenario' }, START_SCENARIOS.map((s) => optCard('start', s, st.start === s.id, () => { st.start = s.id; render(); }))),
          sdef.custom ? h('div', { class: 'cx-fields' }, num('growth', 'GDP growth %', -6, 8, 0.1), num('inflation', 'Inflation %', -2, 15, 0.1), num('unemployment', 'Unemployment %', 2, 14, 0.1), num('cash', 'Cash rate %', 0.1, 15, 0.05), num('debtGDP', 'Debt % GDP', 0, 150, 1)) : null,
          sdef.scripted?.length ? h('p', { class: 'cx-help' }, `Scripted developments: ${sdef.scripted.length} (revealed as they happen).`) : null),
        h('section', { class: 'cx-card' }, h('header', { class: 'cx-card-head' }, h('span', { class: 'kicker' }, 'II'), h('h3', null, 'Your office')),
          h('div', { class: 'cx-opts three', role: 'radiogroup', 'aria-label': 'Role' }, ROLES.map((r) => optCard('role', r, st.role === r.id, () => { st.role = r.id; render(); })))),
        h('section', { class: 'cx-card' }, h('header', { class: 'cx-card-head' }, h('span', { class: 'kicker' }, 'III'), h('h3', null, 'Rules of the simulation')),
          h('div', { class: 'cx-fields' },
            h('label', { class: 'cx-field' }, h('span', null, 'Random seed'), h('span', { class: 'row' }, h('input', { type: 'number', value: st.seed, min: 0, 'aria-label': 'Random seed', onChange: (e) => { st.seed = Math.max(0, Math.floor(+e.target.value || 0)); } }), h('button', { class: 'btn small ghost', type: 'button', onClick: () => { st.seed = randomSeed(); render(); } }, 'New'))),
            h('label', { class: 'cx-field' }, h('span', null, 'Policy lags'), h('select', { onChange: (e) => { st.lags = e.target.value; render(); } }, Object.entries(LAG_PRESETS).map(([k, v]) => h('option', { value: k, selected: k === st.lags }, v.label)))),
            h('label', { class: 'cx-field' }, h('span', null, 'Event frequency'), h('select', { disabled: !st.randomEvents, onChange: (e) => { st.freq = +e.target.value; } }, [[0.3, 'Rare'], [0.6, 'Normal'], [1.0, 'Frequent'], [1.6, 'Turbulent']].map(([v, l]) => h('option', { value: v, selected: v === st.freq }, l)))),
            h('label', { class: 'cx-field' }, h('span', null, 'First election in'), h('select', { disabled: !st.politics, onChange: (e) => { st.firstElection = +e.target.value; } }, [4, 6, 8, 12].map((v) => h('option', { value: v, selected: v === st.firstElection }, `${v} quarters`))))),
          h('div', { class: 'cx-toggles' },
            tog('Random economic events', () => st.randomEvents, (v) => { st.randomEvents = v; }, 'scripted developments still occur'),
            tog('Political constraints (elections, Senate, approval)', () => st.politics, (v) => { st.politics = v; }, 'off = pure sandbox'),
            tog('Pause automatically on major news', () => st.autopause, (v) => { st.autopause = v; })),
          h('h4', null, st.profile === 'commonwealth' ? 'Commonwealth subsystems' : 'Optional subsystems'),
          h('div', { class: 'cx-toggles' },
            advToggles.map(([k, l]) => tog(l, () => (k in st.adv ? st.adv[k] : !!PROFILES[st.profile][k]), (v) => { st.adv[k] = v; }, PROFILE_FLAG_INFO[k])),
            st.profile === 'commonwealth' ? h('label', { class: 'cx-field' }, h('span', null, 'Banking system detail'), h('select', { onChange: (e) => { st.adv.finance = e.target.value; render(); } }, [['full', 'Full'], ['simple', 'Simple']].map(([v, l]) => h('option', { value: v, selected: (st.adv.finance || PROFILES.commonwealth.finance) === v }, l)))) : null,
            h('label', { class: 'cx-field' }, h('span', null, 'Random noise'), h('select', { onChange: (e) => { st.adv.noise = +e.target.value; render(); } }, [[0, 'None'], [0.5, 'Low'], [PROFILES[st.profile].noise, 'Standard'], [1.5, 'High']].map(([v, l]) => h('option', { value: v, selected: (st.adv.noise ?? PROFILES[st.profile].noise) === v }, l))))))),
      h('aside', { class: 'cx-setup-side' },
        h('section', { class: 'cx-card cx-summary' },
          h('header', { class: 'cx-card-head' }, h('span', { class: 'kicker' }, 'Commission'), h('h3', null, `${ROLE_BY_ID[st.role].title}, ${sdef.title}`)),
          h('p', { class: 'small' }, sdef.summary),
          h('h4', null, `What ${PROFILES[st.profile].label} switches on`),
          h('ul', { class: 'cx-flaglist' }, Object.keys(PROFILE_FLAG_INFO).map((k) => { const v = flags[k]; const on = !(v === false || v === 0 || v === undefined); return h('li', { class: on ? 'on' : 'off' }, h('span', { class: 'cx-flag' }, on ? (typeof v === 'string' ? v : typeof v === 'number' ? '×' + v : 'ON') : 'OFF'), h('span', null, h('strong', null, k), ' ', h('span', { class: 'muted small' }, PROFILE_FLAG_INFO[k]))); })),
          h('button', { class: 'btn gold big cx-launch', 'data-test': 'start-game', onClick: start }, 'Take office ▸'),
          h('p', { class: 'muted small' }, 'Starting values are fictional teaching values, not official statistics.'))));
  };
  root.appendChild(h('div', { class: 'page cx-setup' },
    h('header', { class: 'page-head' }, backBtn(app), h('span', { class: 'kicker' }, 'New game'), h('h1', { 'data-autofocus': true }, 'Form a government'),
      h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Complexity level' }, ['policymaker', 'commonwealth'].map((p) => h('button', { class: 'tab' + (st.profile === p ? ' on' : ''), role: 'tab', 'aria-selected': String(st.profile === p), onClick: () => app.go('setup', { profile: p }) }, PROFILES[p].label)))),
    host));
  render();
}

// ================================================================== historical
function historicalScreen(root, params, app) {
  const choice = {};
  const launch = (ep) => {
    const c = choice[ep.id] || {};
    const role = c.role || ep.role || 'treasurer';
    const profile = c.profile || 'policymaker';
    const sc = structuredClone(ep.scenario);
    Object.assign(sc, {
      id: 'hist-' + ep.id, title: ep.title + ' (stylised)', profile, seed: randomSeed(), lags: 'realistic',
      randomEvents: !!c.random, politicsOff: profile !== 'commonwealth', firstElection: 8,
      cmd: { role, era: ep.era || {}, historical: ep.id, autopause: true },
    });
    if (!c.random) sc.profileOverrides = { ...(sc.profileOverrides || {}), randomEvents: false };
    applyRole(sc, role);
    try { app.go('command', { sim: new Simulation(sc), fresh: true }); } catch (e) { console.error(e); toast('Could not start: ' + e.message); }
  };
  root.appendChild(h('div', { class: 'page cx-hist' },
    h('header', { class: 'page-head' }, backBtn(app), h('span', { class: 'kicker' }, 'Rewrite history'), h('h1', { 'data-autofocus': true }, 'Historical scenarios'),
      h('p', { class: 'lede' }, 'Stylised Australian episodes, played with the institutions of their era. You face the same broad shocks; what happens next depends on your decisions.'),
      h('p', { class: 'callout warn' }, HISTORICAL_NOTE)),
    h('div', { class: 'cx-hist-grid' }, HISTORICAL.map((ep) => {
      const roles = (ep.roles || ['treasurer']).map((r) => ROLE_BY_ID[r]).filter(Boolean);
      return h('article', { class: 'cx-hist-card' },
        h('header', null, h('span', { class: 'cx-hist-year' }, ep.years), h('span', { class: 'kicker' }, ep.kicker), h('h2', null, ep.title), h('span', { class: 'cx-stylised' }, 'Stylised')),
        h('p', null, ep.summary),
        h('div', { class: 'cx-hist-cols' },
          h('div', null, h('h4', null, 'Starting conditions'), h('ul', null, ep.context.map((x) => h('li', null, x)))),
          h('div', null, h('h4', null, 'Institutions of the era'), h('ul', null, ep.institutions.map((x) => h('li', null, x))))),
        ep.questions?.length ? h('p', { class: 'small' }, h('strong', null, 'Questions: '), ep.questions.join(' ')) : null,
        h('div', { class: 'cx-hist-launch' },
          h('label', null, 'Role ', h('select', { onChange: (e) => { (choice[ep.id] = choice[ep.id] || {}).role = e.target.value; } }, roles.map((r) => h('option', { value: r.id, selected: r.id === ep.role }, r.title)))),
          h('label', null, 'Level ', h('select', { onChange: (e) => { (choice[ep.id] = choice[ep.id] || {}).profile = e.target.value; } }, [['policymaker', 'Policymaker'], ['commonwealth', 'Commonwealth']].map(([v, l]) => h('option', { value: v }, l)))),
          h('label', { class: 'cx-switch' }, h('input', { type: 'checkbox', onChange: (e) => { (choice[ep.id] = choice[ep.id] || {}).random = e.target.checked; } }), h('span', { class: 'cx-switch-ui', 'aria-hidden': 'true' }), h('span', null, 'Unscripted events')),
          h('button', { class: 'btn gold', 'data-test': 'start-historical', onClick: () => launch(ep) }, 'Begin ▸')));
    }))));
}

// ================================================================== command
// Departments, grouped as the left sidebar shows them. 'nation' is the living map itself (no dossier).
const DEPTS = [
  ['The nation', [['nation', 'nation', 'National overview'], ['overview', 'overview', 'Cabinet briefing'], ['map', 'map', 'Analytical atlas']]],
  ['Institutions', [['treasury', 'treasury', 'Treasury'], ['rba', 'rba', 'Reserve Bank'], ['politics', 'politics', 'Parliament'], ['housing', 'housing', 'Housing & stability']]],
  ['The economy', [['trade', 'trade', 'International trade'], ['industries', 'industries', 'Industries'], ['households', 'households', 'Households'], ['population', 'population', 'Population'], ['structural', 'structural', 'Structural reform']]],
  ['Intelligence', [['advisers', 'advisers', 'Economic advisers'], ['stats', 'stats', 'Statistics & analysis'], ['records', 'records', 'Records']]],
  ['Strategy & experiments', [['strategy', 'strategy', 'Strategy'], ['lab', 'lab', 'Theory lab'], ['timelines', 'timelines', 'Timelines']]],
];
const DEPT_FN = { overview: overviewDept, treasury: treasuryDept, rba: rbaDept, housing: housingDept, trade: tradeDept, population: populationDept, structural: structuralDept, strategy: strategyDept, stats: statisticsDept, records: recordsDept, advisers: advisersDept, map: mapDept, industries: industriesDept, households: householdsDept, politics: politicsDept, lab: theoryLabDept, timelines: timelinesDept };
const DEPT_LABEL = Object.fromEntries(DEPTS.flatMap(([, it]) => it.map(([id, , l]) => [id, l])));
const REFRESH_KEYS = ['rbaMode', 'taxMode', 'regime', 'brackets'];

function commandScreen(root, params, app) {
  let sim = params?.sim;
  if (!sim) {
    const auto = store.get('cw.autosave', null);
    if (auto?.kind === 'command') { try { sim = Simulation.deserialize(auto.save); } catch (e) { console.error(e); } }
    if (!sim) { setTimeout(() => app.go('setup', { profile: 'policymaker' })); return; }
  }
  const cmd = (sim.scenario.cmd = sim.scenario.cmd || { role: roleOf(sim), autopause: true });
  const ui = { dept: params.dept || 'nation', railOpen: store.get('cw.ui.rail', true) !== false, sideOpen: !(typeof matchMedia === 'function' && matchMedia('(max-width: 1100px)').matches) && store.get('cw.ui.side', true) !== false, playing: false, timer: null, speed: app.settings.speed || 1, autopause: cmd.autopause !== false, undo: [], hooks: [], storeWarned: false, flashCard: null, flashHeld: null, flashSeq: 0 };
  const avail = (id) => (id === 'nation' ? true : id === 'map' || id === 'industries' ? !!sim.state.regions : id === 'households' ? !!sim.state.households : id === 'politics' ? !!sim.state.politics : true);

  const cx = {
    sim, app, ui,
    can: (area) => roleCan(sim, area),
    pol: () => sim.effectivePolicy,
    politics: () => politicsActive(sim),
    stage: (changes, note) => {
      ui.undo.push({ pending: sim.pending ? structuredClone(sim.pending) : null, note: sim.pendingNote || null });
      if (ui.undo.length > 60) ui.undo.shift();
      sim.stage(changes, note);
      if (sim.pending && !diffPolicy(sim.policy, sim.pending).length) sim.unstage();
      sound('click', app);
      afterStage(Object.keys(changes).some((k) => REFRESH_KEYS.includes(k)));
    },
    onStage: (fn) => ui.hooks.push(fn),
    refresh: () => renderMain(),
    go: (d) => { ui.dept = DEPT_FN[d] || d === 'nation' ? d : 'nation'; renderRail(); main.scrollTop = 0; renderMain(); },
    autosave: () => autosave(),
    openIndicator: (id) => openIndicator(sim, id),
  };
  const afterStage = (full) => { renderSide(); renderBottom(); for (const f of ui.hooks) { try { f(); } catch (e) { console.error(e); } } if (full) renderMain(); };
  const undo = () => {
    const u = ui.undo.pop();
    if (!u) { toast('Nothing to undo.'); return; }
    sim.pending = u.pending; sim.pendingNote = u.note;
    afterStage(true);
    toast('Last staged change undone.');
  };
  const clearAll = () => { if (!sim.pending) return; ui.undo.push({ pending: structuredClone(sim.pending), note: sim.pendingNote }); sim.unstage(); afterStage(true); };

  // ---------------- layout
  // top bar | rail · stage (living map + dossier) · situation room | bottom bar
  const top = h('header', { class: 'cx-top', role: 'banner' });
  const rail = h('nav', { class: 'cx-rail', 'aria-label': 'Departments' });
  const main = h('main', { class: 'cx-main cx-dossier', id: 'cx-main', tabindex: '-1', 'aria-label': 'Department' });
  const side = h('aside', { class: 'cx-side', id: 'cx-side', 'aria-label': 'Situation room: pending decisions, developments, risks and reactions' });
  const bottom = h('footer', { class: 'cx-bottom', 'aria-label': 'Time and analysis' });
  const stage = h('div', { class: 'cx-stage' });
  const shell = h('div', { class: 'cx-shell' }, h('a', { class: 'cx-skip', href: '#cx-main' }, 'Skip to department'), top, h('div', { class: 'cx-body' }, rail, stage, side), bottom);
  // Phones: the situation room is a bottom sheet; tapping the dimmed backdrop closes it.
  shell.addEventListener('click', (e) => { if (e.target === shell && PHONE() && ui.sideOpen) { ui.sideOpen = false; applyPanels(); renderSide(); } });
  root.appendChild(shell);
  let lm = null;
  try { lm = livingMap(cx); stage.appendChild(lm.el); } catch (e) { console.error(e); stage.appendChild(h('div', { class: 'cx-stage-fallback' }, h('p', null, 'The living map could not be displayed. All departments remain available from the left.'))); }
  stage.appendChild(main);
  const applyPanels = () => {
    shell.classList.toggle('rail-min', !ui.railOpen);
    shell.classList.toggle('side-min', !ui.sideOpen);
  };
  applyPanels();

  // ---------------- top bar: brand, date, essential indicators, system
  const ticker = h('div', { class: 'cx-ticker', role: 'list', 'aria-label': 'Key indicators' });
  const dateBox = h('div', { class: 'cx-date' });
  const sys = h('div', { class: 'cx-sys' },
    h('button', { class: 'cx-icobtn', 'data-test': 'save', title: 'Save game', 'aria-label': 'Save game', onClick: () => saveDialog() }, icon('save', 18)),
    h('button', { class: 'cx-icobtn', title: 'How to play (?)', 'aria-label': 'How to play', onClick: () => help() }, icon('help', 18)),
    h('button', { class: 'cx-icobtn', 'data-test': 'menu', title: 'Menu', 'aria-label': 'Menu', onClick: () => menuDialog() }, icon('menu', 18)));
  top.append(
    h('div', { class: 'cx-brand' }, h('span', { class: 'cx-brand-mark', 'aria-hidden': 'true' }, brandMark()), h('span', null, h('strong', null, 'COMMONWEALTH'), h('small', null, `${sim.profile.label || sim.profile.id} · ${ROLE_BY_ID[roleOf(sim)]?.title || ''}`))),
    dateBox, ticker, sys);
  const tick = (label, id, opts = {}) => {
    const ind = sim.state.ind;
    const v = ind[id];
    if (!Number.isFinite(v)) return null;
    const rh = sim.history; const prev = rh.length > 1 ? rh[rh.length - 2][id] : null;
    const d = Number.isFinite(prev) ? v - prev : 0;
    let cls = '';
    if (id === 'cpi') cls = v > 3 || v < 2 ? (v > 4 || v < 1 ? 'bad' : 'warn') : 'good';
    else if (id === 'unemployment') cls = ind.cyclical > 1 ? 'bad' : ind.cyclical > 0.4 ? 'warn' : 'good';
    else if (id === 'gdpGrowth') cls = v < 0 ? 'bad' : v < 1.3 ? 'warn' : 'good';
    else if (id === 'budgetGDP') cls = v < -3 ? 'warn' : '';
    else if (id === 'debtGDP') cls = v > 80 ? 'bad' : v > 60 ? 'warn' : '';
    else if (id === 'approval') cls = v < 40 ? 'warn' : v > 50 ? 'good' : '';
    return h('button', { class: 'cx-tick ' + cls + (opts.minor ? ' minor' : ''), role: 'listitem', type: 'button', title: `${indMeta(id).label} — open chart`, onClick: () => openIndicator(sim, id) },
      h('span', { class: 'lbl' }, label), h('span', { class: 'val' }, opts.f ? opts.f(v) : fmtInd(id, v)),
      h('span', { class: 'd ' + (d > 1e-6 ? 'up' : d < -1e-6 ? 'down' : ''), 'aria-label': Math.abs(d) < 1e-6 ? 'unchanged' : d > 0 ? 'up' : 'down' }, Math.abs(d) < 1e-6 ? '·' : d > 0 ? '▲' : '▼'));
  };
  const renderTop = () => {
    const ind = sim.state.ind;
    const cond = ind.condition || '';
    mount(dateBox, h('span', { class: 'q' }, sim.dateLabel()), h('span', { class: 'cx-cond cond-' + cond.toLowerCase().replace(/\s/g, '-') }, cond));
    mount(ticker,
      tick('GDP growth', 'gdpGrowth'), tick('Inflation', 'cpi'), tick('Unemployment', 'unemployment'), tick('Cash rate', 'cash', { f: (v) => v.toFixed(2) + '%' }),
      tick('Budget', 'budgetGDP', { f: (v) => (v >= 0 ? '+' : '') + v.toFixed(1) + '%' }), tick('Debt', 'debtGDP', { f: (v) => v.toFixed(0) + '%', minor: true }),
      tick('A$', 'aud', { f: (v) => 'US' + v.toFixed(2), minor: true }), sim.state.politics ? tick('Approval', 'approval', { f: (v) => v.toFixed(0) + '%' }) : null);
    renderBottom();
  };

  // ---------------- bottom bar: time, pending decisions, analysis, timeline
  const timeline = () => {
    const t0 = sim.history[0]?.t ?? 0, t = sim.state.t;
    const from = Math.max(t0, t - 23);
    const byT = new Map();
    for (const n of sim.news) { if (n.t >= from) { const e = byT.get(n.t) || { major: false, items: [] }; e.items.push(n.headline || n.title); e.major ||= !!n.major; byT.set(n.t, e); } }
    const marks = [];
    for (let q = from; q <= t; q++) {
      const e = byT.get(q);
      const title = `${sim.dateLabel(q)}${e ? ': ' + e.items.slice(0, 2).join('; ') : ''}`;
      marks.push(h('span', { class: 'tl-q' + (q === t ? ' now' : '') + (e ? (e.major ? ' major' : ' news') : '') + (sim.dateOf(q).q === 1 ? ' yr' : ''), title }, sim.dateOf(q).q === 1 ? h('i', null, String(sim.dateOf(q).year).slice(2)) : null));
    }
    return h('button', { class: 'cx-timeline', type: 'button', title: 'Historical timeline: open the records', 'aria-label': 'Historical timeline of the last six years; open the records', onClick: () => cx.go('records') }, marks);
  };
  const renderBottom = () => {
    const n = sim.pending ? diffPolicy(sim.policy, sim.pending).length : 0;
    mount(bottom,
      h('div', { class: 'cx-bot-l' },
        h('button', { class: 'cx-botbtn' + (n ? ' hot' : ''), type: 'button', 'aria-controls': 'cx-side', onClick: () => { ui.sideOpen = true; if (!PHONE()) store.set('cw.ui.side', true); applyPanels(); renderSide(); side.querySelector('.cx-tray')?.scrollIntoView({ block: 'nearest' }); } }, icon('tray', 18), h('span', null, 'Pending decisions'), h('b', { class: 'cx-count' }, String(n))),
        h('button', { class: 'cx-botbtn', type: 'button', onClick: () => cx.go('stats') }, icon('analysis', 18), h('span', null, 'Economic analysis'))),
      h('div', { class: 'cx-time', role: 'group', 'aria-label': 'Time controls' },
        h('button', { class: 'cx-play' + (ui.playing ? ' on' : ''), 'data-test': 'play', 'aria-pressed': String(ui.playing), title: 'Play / pause (P)', 'aria-label': ui.playing ? 'Pause' : 'Play', onClick: () => (ui.playing ? pause() : play()) }, icon(ui.playing ? 'pause' : 'play', 16)),
        h('select', { class: 'cx-speed', 'aria-label': 'Simulation speed', onChange: (e) => { ui.speed = +e.target.value; if (ui.playing) { pause(); play(); } } }, [0.5, 1, 2, 4].map((v) => h('option', { value: v, selected: v === ui.speed }, `${v}×`))),
        h('button', { class: 'cx-advance', 'data-test': 'advance-quarter', title: 'Advance one quarter (N)', onClick: () => advance(1) }, h('span', { class: 'cx-adv-t' }, 'Advance quarter'), n ? h('span', { class: 'cx-adv-n' }, `${n} decision${n > 1 ? 's' : ''}`) : null, icon('advance', 16)),
        h('button', { class: 'cx-year', 'data-test': 'advance-year', title: 'Advance one year (Y)', onClick: () => advance(4) }, '+1 yr'),
        h('label', { class: 'cx-ap', title: 'Pause automatically on major news' }, h('input', { type: 'checkbox', checked: ui.autopause, onChange: (e) => { ui.autopause = e.target.checked; cmd.autopause = ui.autopause; } }), 'auto-pause')),
      h('div', { class: 'cx-bot-r' }, h('span', { class: 'cx-bot-k' }, 'Timeline'), timeline()));
  };
  const renderTopTools = renderBottom;

  // ---------------- rail
  const renderRail = () => {
    mount(rail,
      h('button', { class: 'cx-rail-toggle', type: 'button', 'aria-expanded': String(ui.railOpen), 'aria-label': ui.railOpen ? 'Collapse departments' : 'Expand departments', onClick: () => { ui.railOpen = !ui.railOpen; store.set('cw.ui.rail', ui.railOpen); applyPanels(); renderRail(); } }, icon('collapse', 16)),
      DEPTS.map(([grp, items]) => h('div', { class: 'cx-rail-grp' }, h('span', { class: 'cx-rail-title' }, grp),
        items.map(([id, ico, label]) => h('button', { class: 'cx-rail-item' + (ui.dept === id ? ' on' : '') + (avail(id) ? '' : ' off'), 'aria-current': ui.dept === id ? 'page' : null, 'data-dept': id, title: avail(id) ? label : `${label} (not modelled at this level)`, onClick: () => cx.go(id) },
          h('span', { class: 'code', 'aria-hidden': 'true' }, icon(ico, 18)), h('span', { class: 'lab' }, label))))));
  };

  // ---------------- stage: the living map is always there; departments open as dossiers over it
  const renderMain = () => {
    ui.hooks = [];
    const onMap = ui.dept === 'nation';
    stage.classList.toggle('dossier-open', !onMap);
    if (onMap) { mount(main); main.hidden = true; return; }
    main.hidden = false;
    const fn = DEPT_FN[ui.dept] || overviewDept;
    const scroll = main.scrollTop;
    const close = h('button', { class: 'cx-dossier-close', type: 'button', title: 'Return to the national overview (Esc)', onClick: () => cx.go('nation') }, h('span', null, 'Return to the nation'), icon('close', 14));
    try { mount(main, h('div', { class: 'cx-dossier-bar' }, h('span', { class: 'kicker' }, DEPT_LABEL[ui.dept] || ''), close), fn(cx)); }
    catch (e) { console.error(e); mount(main, close, h('div', { class: 'cx-dept' }, h('p', { class: 'callout warn' }, 'This department could not be displayed: ' + e.message))); }
    main.scrollTop = scroll;
  };

  // ---------------- side: the situation room
  const renderSide = () => {
    const diffs = sim.pending ? diffPolicy(sim.policy, sim.pending) : [];
    const pol = politicsActive(sim);
    const P = sim.state.politics;
    const gov = sim.flags.autoGov?.decisions?.slice(-2).reverse() || [];
    const tray = h('section', { class: 'cx-tray', 'aria-live': 'polite', 'aria-label': 'Pending decisions' },
      h('header', null, h('span', { class: 'kicker' }, 'Cabinet in-tray'), h('h3', null, `Pending decisions${diffs.length ? ` (${diffs.length})` : ''}`)),
      diffs.length ? [
        h('ul', { class: 'cx-diff' }, diffs.map((d) => h('li', null, pol && requiresLegislation(d.key) ? h('span', { class: 'cx-leg', title: 'Needs an Act: put to Parliament when you advance; if passed it takes effect the quarter after' }, 'ACT') : h('span', { class: 'cx-exe', title: 'Executive or agency decision: takes effect next quarter' }, 'EXE'), h('span', null, d.label)))),
        sim.pendingNote ? h('p', { class: 'cx-help' }, 'Note: ' + sim.pendingNote) : null,
        h('p', { class: 'cx-help' }, pol && diffs.some((d) => requiresLegislation(d.key)) ? 'ACT items go to a Senate vote when you advance and, if passed, apply a quarter later; the rest apply from next quarter.' : 'These apply from the next quarter when you advance.'),
        h('div', { class: 'row' }, h('button', { class: 'btn small', 'data-test': 'undo', onClick: undo, disabled: !ui.undo.length }, 'Undo'), h('button', { class: 'btn small ghost', onClick: clearAll }, 'Clear all'))]
        : h('p', { class: 'muted small' }, 'No decisions staged. Open Treasury, the Reserve Bank or another department to prepare decisions; they apply when you advance.'));
    const extra = [
      P && (P.pending || []).length ? h('section', { class: 'cx-side-card' }, h('h4', null, 'Before the Senate'), h('ul', { class: 'cx-mini' }, P.pending.map((b) => h('li', null, h('strong', null, b.title), b.odds ? h('span', { class: 'muted small' }, ` · pass ${(b.odds.pPass * 100).toFixed(0)}%`) : null)))) : null,
      gov.length ? h('section', { class: 'cx-side-card' }, h('h4', null, 'Autonomous government'), h('ul', { class: 'cx-mini' }, gov.map((g) => h('li', null, h('span', { class: 'cx-news-date' }, sim.dateLabel(g.t)), g.text)))) : null,
    ];
    mount(side,
      h('div', { class: 'cx-side-head' }, h('span', { class: 'kicker' }, 'Situation room'),
        h('button', { class: 'cx-side-toggle', type: 'button', 'aria-expanded': String(ui.sideOpen), 'aria-label': ui.sideOpen ? 'Hide the situation room' : 'Show the situation room', onClick: () => { ui.sideOpen = !ui.sideOpen; if (!PHONE()) store.set('cw.ui.side', ui.sideOpen); applyPanels(); renderSide(); } }, icon('collapse', 16))),
      h('div', { class: 'cx-side-scroll' }, situationRoom(cx, { tray, extra })));
  };

  // ---------------- time
  const autosave = () => {
    const ok = store.set('cw.autosave', { kind: 'command', name: sim.scenario.title, save: sim.serialize() });
    if (!ok && !ui.storeWarned) { ui.storeWarned = true; toast('Autosave failed: browser storage is full. Use Save → download.', 'warn'); }
  };
  // One breaking-news card at a time. A card still open when newer news arrives is closed and its
  // items carried into the new card, so cards never stack over each other (or over the controls).
  const flash = (incoming) => {
    const prev = ui.flashCard && ui.flashCard.box.isConnected ? ui.flashCard : null;
    const items = mergeFlash(prev?.items, incoming);
    if (prev) { ui.flashCard = null; prev.close(); }
    const majors = items.news.filter((n) => n.major);
    const parts = [];
    if (majors.length) parts.push(...majors.map((n) => h('article', { class: 'cx-flash-item' }, h('span', { class: 'kicker' }, sim.dateLabel(n.t)), h('h3', null, n.headline || n.title), n.body ? h('p', null, n.body) : null, n.teach ? h('p', { class: 'cx-teach' }, n.teach) : null)));
    for (const e of items.elections) {
      parts.push(h('article', { class: 'cx-flash-item' }, h('span', { class: 'kicker' }, 'Federal election'), h('h3', null, e.won ? 'The government is re-elected' : 'The government is defeated'), h('p', null, `Two-party-preferred vote ${e.tpp.toFixed(1)}%; ${e.house.gov} of 150 House seats.`), !e.won ? h('p', null, 'You continue as the incoming government: the game does not end.') : null));
    }
    if (!parts.length) return false;
    sound('warn', app);
    const card = modal(h('div', { class: 'cx-flash' }, parts, h('div', { class: 'row end' }, h('button', { class: 'btn primary', 'data-autofocus': true, onClick: (e) => e.target.closest('.overlay')?.querySelector('.icon-btn')?.click() }, 'Return to the operations centre'))), { title: majors.length ? 'Breaking news' : 'Election result', onClose: () => { if (ui.flashCard === card) ui.flashCard = null; } });
    card.items = items; ui.flashCard = card;
    return true;
  };
  const mergeFlash = (a, b) => {
    const news = [...(a?.news || [])]; for (const n of b?.news || []) if (!news.includes(n)) news.push(n);
    const elections = [...(a?.elections || (a?.election ? [a.election] : []))];
    for (const e of b?.elections || (b?.election ? [b.election] : [])) if (!elections.includes(e)) elections.push(e);
    return { news, elections };
  };
  const step = () => {
    const res = advanceQuarter(sim);
    if (res.bill) toast(res.bill.outcome ? `Senate vote on the ${res.bill.title}: ${res.bill.outcome}${res.bill.outcome === 'rejected' ? '' : ' — takes effect next quarter'}` : `Introduced to Parliament: ${res.bill.title}`, res.bill.outcome === 'rejected' ? 'warn' : 'gold');
    if (res.gov) toast('Government budget: ' + res.gov.text.slice(0, 140) + (res.gov.text.length > 140 ? '…' : ''));
    return res;
  };
  const afterAdvance = () => { ui.undo = []; autosave(); renderTop(); renderRail(); renderMain(); renderSide(); try { lm?.update(); } catch (e) { console.error(e); } };
  // v0.3: decisions that took effect are presented (institutional scene, then the transmission view on
  // the living map). Only implemented policy is presented; staged proposals never change the world.
  const present = (fromT, acc, playing) => {
    const implemented = sim.policyHistory.filter((e) => e.t > fromT && e.t <= sim.state.t);
    const ev = { implemented, bills: acc.bills || [], news: acc.news, rba: acc.rba || null, fromT, toT: sim.state.t, playing };
    if (!implemented.length && !ev.bills.length && !ev.rba && !acc.news.some((x) => x.major)) return Promise.resolve();
    return Promise.resolve(presentDecisions(cx, ev)).catch((e) => console.error(e)).then(() => { try { lm?.onImplemented?.(implemented, ev); } catch (e) { console.error(e); } });
  };
  const advance = (n) => {
    if (ui.playing) pause();
    const acc = { news: [], election: null, bills: [] };
    const fromT = sim.state.t;
    try {
      for (let i = 0; i < n; i++) {
        const r = step();
        acc.news.push(...r.news); if (r.election) acc.election = r.election; if (r.bill) acc.bills.push(r.bill); if (r.rba) acc.rba = { from: acc.rba?.from ?? r.rba.from, to: r.rba.to };
        if (ui.autopause && (r.news.some((x) => x.major) || r.election) && i < n - 1) { toast(`Stopped early: major news (${sim.dateLabel()})`); break; }
      }
    } catch (e) { console.error(e); toast('Simulation error: ' + e.message); }
    sound('advance', app);
    afterAdvance();
    // A newer advance supersedes this one's institutional scene; its news then waits and is shown
    // with the newer advance's card rather than popping up underneath it.
    const seq = ++ui.flashSeq;
    if (ui.autopause || n === 1) ui.flashHeld = mergeFlash(ui.flashHeld, acc);
    present(fromT, acc, false).then(() => {
      if (seq !== ui.flashSeq) return;
      const held = ui.flashHeld; ui.flashHeld = null;
      if (held) flash(held);
    });
  };
  const play = () => {
    ui.playing = true; renderTopTools();
    const loop = () => {
      if (!ui.playing) return;
      let r;
      const fromT = sim.state.t;
      try { r = step(); } catch (e) { console.error(e); pause(); return; }
      afterAdvance();
      present(fromT, { news: r.news, bills: r.bill ? [r.bill] : [], rba: r.rba || null }, true);
      if (ui.autopause && (r.news.some((x) => x.major) || r.election)) { pause(); ui.flashSeq++; const held = ui.flashHeld; ui.flashHeld = null; flash(mergeFlash(held, r)); return; }
      ui.timer = setTimeout(loop, (prefersReducedMotion(app.settings) ? 1400 : 1200) / ui.speed);
    };
    ui.timer = setTimeout(loop, 300);
  };
  const pause = () => { ui.playing = false; clearTimeout(ui.timer); ui.timer = null; if (bottom.isConnected) renderTopTools(); };

  // ---------------- save / menu
  const saveDialog = () => {
    const name = h('input', { type: 'text', value: `${sim.scenario.title || 'Game'} — ${sim.dateLabel()}`, 'aria-label': 'Save name', style: { width: '100%' } });
    const dl = h('input', { type: 'checkbox', checked: true, id: 'cx-dl' });
    const m = modal(h('div', null, h('label', { class: 'cx-field' }, h('span', null, 'Name'), name),
      h('p', null, h('label', { for: 'cx-dl', class: 'cx-switch' }, dl, h('span', { class: 'cx-switch-ui', 'aria-hidden': 'true' }), h('span', null, 'Also download a save file'))),
      h('p', { class: 'muted small' }, 'Saves stay in this browser (localStorage) unless you download them. Save files can be loaded on any device from Saved games.'),
      h('div', { class: 'row end' }, h('button', { class: 'btn ghost', onClick: () => m.close() }, 'Cancel'), h('button', { class: 'btn primary', 'data-test': 'confirm-save', onClick: () => {
        const entry = { name: name.value || 'Game', kind: 'command', save: sim.serialize() };
        const ok = store.set('cw.save.' + Date.now(), entry);
        if (dl.checked) download((entry.name.replace(/[^\w-]+/g, '_').slice(0, 60) || 'commonwealth') + '.json', JSON.stringify(entry));
        toast(ok ? 'Game saved.' : (dl.checked ? 'Browser storage is full; the file download still contains your save.' : 'Could not save: browser storage is full.'), ok ? 'gold' : 'warn');
        m.close();
      } }, 'Save'))), { title: 'Save game' });
  };
  const help = () => modal(h('div', null,
    h('h3', null, 'The loop'), h('p', null, 'Observe → diagnose → examine statistics → consult advisers → stage decisions → advance → investigate → revise.'),
    h('h3', null, 'Keyboard'), h('dl', { class: 'kv' }, [['N', 'Advance one quarter'], ['Y', 'Advance one year'], ['P', 'Play / pause'], ['Ctrl+Z', 'Undo the last staged change'], ['G then 1–9', 'Departments (or use Tab through the left rail)'], ['Esc', 'Close a department and return to the living map']].map(([k, v]) => [h('dt', null, h('kbd', null, k)), h('dd', null, v)])),
    h('h3', null, 'About the numbers'), h('p', null, 'All values are generated by the simulation from fictional starting conditions. Regional, industry and household data are synthetic calibrations, not official statistics.')), { title: 'How to play' });
  const menuDialog = () => {
    const m = modal(h('div', { class: 'cx-menu' },
      h('button', { class: 'btn', onClick: () => m.close() }, 'Resume'),
      h('button', { class: 'btn', onClick: () => { m.close(); saveDialog(); } }, 'Save game'),
      h('button', { class: 'btn', onClick: () => { autosave(); m.close(); app.go('saves'); } }, 'Load game'),
      h('button', { class: 'btn', onClick: () => { m.close(); help(); } }, 'How to play'),
      h('button', { class: 'btn', onClick: () => { autosave(); m.close(); app.go('settings', { back: () => app.go('command', { sim, dept: ui.dept }) }); } }, 'Settings'),
      h('button', { class: 'btn', onClick: () => { autosave(); m.close(); app.go('encyclopaedia', { back: () => app.go('command', { sim, dept: ui.dept }) }); } }, 'Encyclopaedia'),
      h('button', { class: 'btn danger', onClick: async () => { m.close(); if (await confirmBox('Restart this scenario from its first quarter? The same seed gives the same external shocks.', 'Restart')) app.go('command', { sim: new Simulation(sim.scenario) }); } }, 'Restart scenario'),
      h('button', { class: 'btn ghost', onClick: () => { autosave(); m.close(); app.go('menu'); } }, 'Main menu (autosaves)')), { title: 'Menu' });
  };

  // ---------------- keyboard
  let gPrefix = false;
  const flat = DEPTS.flatMap(([, it]) => it.map(([id]) => id));
  const onKey = (e) => {
    if (document.querySelector('.overlay')) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && tag !== 'input' && tag !== 'textarea') { e.preventDefault(); undo(); return; }
    if (['input', 'select', 'textarea'].includes(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (e.key === 'Escape' && ui.dept !== 'nation') { cx.go('nation'); return; }
    if (gPrefix && /^[1-9]$/.test(k)) { gPrefix = false; const id = flat[+k - 1]; if (id) cx.go(id); return; }
    gPrefix = k === 'g';
    if (k === 'n') advance(1); else if (k === 'y') advance(4); else if (k === 'p') (ui.playing ? pause() : play()); else if (k === '?') help();
  };
  document.addEventListener('keydown', onKey);

  renderTop(); renderRail(); renderMain(); renderSide();
  autosave();
  if (params.fresh) toast(`${ROLE_BY_ID[roleOf(sim)]?.title || 'Office'}: you take office in the ${sim.dateLabel()}. ${TOUCH() ? 'Tap Advance quarter when your decisions are ready.' : 'Press N to advance a quarter, ? for help.'}`, 'gold');
  return () => { pause(); document.removeEventListener('keydown', onKey); try { lm?.destroy(); } catch (e) { console.error(e); } };
}

function brandMark() {
  return h('svg', { viewBox: '0 0 32 32', width: 26, height: 26 },
    h('path', { d: 'M3 22 H29', class: 'bm-base' }),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = Math.PI + (i + 0.5) / 7 * Math.PI; return h('line', { x1: 16 + 5 * Math.cos(a), y1: 22 + 5 * Math.sin(a), x2: 16 + (i % 2 ? 11 : 14) * Math.cos(a), y2: 22 + (i % 2 ? 11 : 14) * Math.sin(a) }); }),
    h('path', { d: 'M12 22 A4 4 0 0 1 20 22 Z', class: 'bm-sun' }),
    h('path', { d: 'M16 25 L18 27 L16 29 L14 27 Z', class: 'bm-sun' }));
}

export { fmt };
