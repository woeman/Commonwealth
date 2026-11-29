// Smaller screens: settings, saves, encyclopaedia/glossary, guided lessons, embedded activity, placeholders.
import { QUALITY_LEVELS, VISUAL_DEFAULTS } from './living/world/quality.js';
import { h, mount, store, download, readFile, md, fmt } from './dom.js';
import { app, toast, confirmBox, term, showTerm, modal, DEFAULT_SETTINGS } from './app.js';
import { Simulation, SAVE_FORMAT } from '../engine/sim.js';
import { PROFILES, PROFILE_FLAG_INFO, PARAM_META, PARAMS } from '../engine/params.js';
import { GLOSSARY, LANGUAGES } from '../content/glossary.js';
import { ENCYCLOPAEDIA } from '../content/encyclopaedia.js';
import { adasDiagram } from './adas.js';
import { MISSION_BY_ID, FREE_PLAY, resumeFoundations } from './campaign.js';
import { CHAINS, chainFor } from '../content/transmission.js';
import { stagedDiff, labKeys, chainIdsForDiff, changeLabel } from './stories/decision.js';
import { storyView } from './stories/stories.js';

const back = (params, fallback = 'menu') => h('button', { class: 'btn ghost small', onClick: () => (params?.back ? params.back() : app.go(fallback)) }, '← Back');

// ------------------------------------------------------------------ settings
export function settingsScreen(root, params) {
  const s = app.settings;
  const set = (k, v) => { s[k] = v; app.saveSettings(); };
  const locked = (k) => app.embedded?.locks && k in app.embedded.locks;
  const row = (label, ctrl, help) => h('div', { class: 'set-row' }, h('div', null, h('strong', null, label), help ? h('p', { class: 'muted small' }, help) : null), ctrl);
  const toggle = (k) => h('input', { type: 'checkbox', checked: !!s[k], disabled: locked(k), 'aria-label': k, onChange: (e) => set(k, e.target.checked) });
  root.appendChild(h('div', { class: 'page settings' },
    h('header', { class: 'page-head' }, back(params), h('h1', null, 'Settings')),
    h('section', { class: 'panel' }, h('h2', null, 'Display and accessibility'),
      row('Text size', h('select', { onChange: (e) => set('textScale', +e.target.value) }, [0.9, 1, 1.1, 1.25, 1.4, 1.6].map((v) => h('option', { value: v, selected: s.textScale === v }, `${Math.round(v * 100)}%`)))),
      row('Theme', h('select', { onChange: (e) => set('theme', e.target.value) }, [['auto', 'Automatic (by mode)'], ['light', 'Light (parchment)'], ['dark', 'Dark (command)']].map(([v, l]) => h('option', { value: v, selected: s.theme === v }, l))), 'Foundations uses a bright parchment theme; Policymaker and Commonwealth use a dark command theme.'),
      row('High contrast', toggle('highContrast')),
      row('Reduced motion', toggle('reducedMotion'), 'Turns off curve and chain animations. Your system setting is also respected.'),
      row('Sound effects', toggle('sound'), 'Short synthesised tones. Off by default.'),
      row('Simulation speed (play mode)', h('select', { onChange: (e) => set('speed', +e.target.value) }, [0.5, 1, 2, 4].map((v) => h('option', { value: v, selected: s.speed === v }, `${v}×`)))),
    ),
    visualPanel(s, row, () => app.saveSettings()),
    h('section', { class: 'panel' }, h('h2', null, 'Learning'),
      row('Explanation level', h('select', { onChange: (e) => set('explanation', e.target.value) }, [['plain', 'Plain English'], ['university', 'First-year university'], ['advanced', 'Advanced']].map(([v, l]) => h('option', { value: v, selected: s.explanation === v }, l))), 'Independent of the game\'s complexity level.'),
      row('Ask for predictions before policies', toggle('predictions'), locked('predictions') ? 'Set by your lecturer for this activity.' : ''),
      row('Show hints', toggle('hints'), locked('hints') ? 'Set by your lecturer for this activity.' : ''),
      row('Show feedback on answers', toggle('feedback'), locked('feedback') ? 'Set by your lecturer for this activity.' : ''),
      row('Show transmission animations', toggle('transmission')),
      row('Glossary translation language', h('select', { onChange: (e) => set('language', e.target.value) }, [h('option', { value: '' }, 'None'), ...(LANGUAGES || []).map((l) => h('option', { value: l.code, selected: s.language === l.code }, l.label))]),
        'Translations of key terms are machine drafts and need verification by a fluent speaker. Definitions stay in English.'),
    ),
    h('section', { class: 'panel' }, h('h2', null, 'Your data'),
      h('p', null, 'Everything is stored only in this browser (localStorage). Nothing is sent anywhere.'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn', onClick: () => download('commonwealth-progress.json', JSON.stringify({ format: 'commonwealth-progress', progress: app.progress, settings: app.settings }, null, 2)) }, 'Export progress'),
        h('button', { class: 'btn', onClick: async () => { const [f] = await readFile(); if (!f) return; try { const o = JSON.parse(f.text); if (o.format !== 'commonwealth-progress') throw new Error(); app.progress = o.progress; app.saveProgress(); toast('Progress imported.'); } catch { toast('That is not a progress file.'); } } }, 'Import progress'),
        h('button', { class: 'btn danger', onClick: async () => { if (await confirmBox('Reset all settings to defaults?', 'Reset')) { app.settings = { ...DEFAULT_SETTINGS }; app.saveSettings(); app.go('settings', params); } } }, 'Reset settings'),
        h('button', { class: 'btn danger', onClick: async () => { if (await confirmBox('Erase all progress, achievements and saves on this device? This cannot be undone.', 'Erase everything')) { for (const k of store.keys('cw.')) store.remove(k); location.reload(); } } }, 'Erase all local data'),
      )),
  ));
}

// Visual effects (v0.3): one quality preset plus four independent switches; reduced motion wins.
function visualPanel(s, row, save) {
  const v = (s.visual = { ...VISUAL_DEFAULTS, ...(s.visual || {}) });
  const set = (k, val) => { v[k] = val; save(); };
  const tog = (k, label) => h('input', { type: 'checkbox', checked: !!v[k], 'aria-label': label, onChange: (e) => set(k, e.target.checked) });
  return h('section', { class: 'panel', 'data-test': 'visual-settings' }, h('h2', null, 'Visual effects'),
    row('Visual quality', h('select', { 'aria-label': 'Visual quality', 'data-test': 'visual-quality', onChange: (e) => set('quality', e.target.value) }, QUALITY_LEVELS.map((q) => h('option', { value: q.id, selected: v.quality === q.id }, q.label))),
      QUALITY_LEVELS.map((q) => `${q.label}: ${q.desc}`).join(' ')),
    row('Ambient animation', tog('ambient', 'Ambient animation'), 'Ocean, clouds, wind turbines and other movement that does not depend on the economy.'),
    row('Economic activity', tog('activity', 'Economic activity'), 'Ships, trains, trucks, smoke and construction driven by the simulation.'),
    row('Atmosphere and weather', tog('atmosphere', 'Atmosphere and weather'), 'Light, seasons and environmental events such as drought haze and bushfire smoke.'),
    row('Cinematic transitions', tog('cinematic', 'Cinematic transitions'), 'Camera flights, policy transmission sequences and institutional scenes. Always brief and skippable; never shown with reduced motion.'),
    row('Focus the camera on major events', tog('autoFocus', 'Automatic camera focus'), 'When a major shock begins, the living map glides to where it is felt.'),
    h('p', { class: 'muted small' }, 'Animation pauses whenever the game is hidden. Everything works offline at every setting.'));
}

// ------------------------------------------------------------------ saves
export function savesScreen(root) {
  const host = h('div');
  const render = () => {
    const keys = store.keys('cw.save.').sort().reverse();
    const auto = store.get('cw.autosave', null);
    mount(host,
      auto ? h('section', { class: 'panel' }, h('h2', null, 'Autosave'), h('p', null, `${auto.kind === 'foundations' ? 'Foundations activity' : 'Game'} · ${auto.save?.savedAt ? new Date(auto.save.savedAt).toLocaleString('en-AU') : ''}`),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', onClick: () => resumeAny(auto) }, 'Continue'), h('button', { class: 'btn ghost', onClick: () => download('commonwealth-autosave.json', JSON.stringify(auto)) }, 'Download'))) : null,
      h('section', { class: 'panel' }, h('h2', null, 'Saved games'),
        keys.length ? h('table', { class: 'tbl' }, h('tbody', null, keys.map((k) => { const v = store.get(k, {}); return h('tr', null, h('td', null, v.name || k.slice(8)), h('td', null, v.save?.savedAt ? new Date(v.save.savedAt).toLocaleString('en-AU') : ''),
          h('td', null, h('div', { class: 'row' }, h('button', { class: 'btn small primary', onClick: () => resumeAny(v) }, 'Load'), h('button', { class: 'btn small ghost', onClick: () => download((v.name || 'save').replace(/[^\w-]+/g, '_') + '.json', JSON.stringify(v)) }, 'Download'), h('button', { class: 'btn small danger', onClick: async () => { if (await confirmBox('Delete this save?', 'Delete')) { store.remove(k); render(); } } }, 'Delete')))); }))) : h('p', { class: 'muted' }, 'No saved games yet. In Policymaker or Commonwealth, use Save in the top bar.'),
        h('div', { class: 'row' }, h('button', { class: 'btn', onClick: async () => { const files = await readFile(); for (const f of files) { try { const v = JSON.parse(f.text); if (!(v.save?.format === SAVE_FORMAT || v.format === SAVE_FORMAT)) throw new Error('format'); resumeAny(v.save ? v : { kind: 'command', save: v }); return; } catch { toast(`${f.name} is not a COMMONWEALTH save file.`); } } } }, 'Load from file'))),
    );
  };
  root.appendChild(h('div', { class: 'page' }, h('header', { class: 'page-head' }, back(), h('h1', null, 'Saved games')), host));
  render();
}
export function resumeAny(entry) {
  if (entry.kind === 'foundations') return resumeFoundations(entry);
  try { const sim = Simulation.deserialize(entry.save); app.go('command', { sim }); } catch (e) { console.error(e); toast('Could not load that save: ' + e.message); }
}

// ------------------------------------------------------------------ encyclopaedia & glossary
export function encyclopaediaScreen(root, params) {
  const sections = ['Glossary', ...new Set((ENCYCLOPAEDIA || []).map((a) => a.section)), 'Profiles', 'Parameters'];
  let cur = params?.section || 'Glossary', q = '';
  const nav = h('nav', { class: 'enc-nav', 'aria-label': 'Sections' });
  const body = h('div', { class: 'enc-body' });
  const search = h('input', { type: 'text', placeholder: 'Search…', 'aria-label': 'Search the encyclopaedia', onInput: (e) => { q = e.target.value.toLowerCase(); render(); } });
  const render = () => {
    mount(nav, sections.map((s) => h('button', { class: 'tab' + (s === cur ? ' on' : ''), onClick: () => { cur = s; render(); } }, s)));
    if (cur === 'Glossary') {
      const list = GLOSSARY.filter((g) => !q || (g.term + g.plain + g.university).toLowerCase().includes(q)).sort((a, b) => a.term.localeCompare(b.term));
      mount(body, h('p', { class: 'muted' }, `${list.length} terms. Select a term for plain-English and university definitions, an Australian example and related concepts.`),
        h('div', { class: 'gloss-grid' }, list.map((g) => h('button', { class: 'gloss-item', onClick: () => showTerm(g.id) }, h('strong', null, g.term), h('span', null, g.plain)))));
    } else if (cur === 'Profiles') {
      const flags = Object.keys(PROFILE_FLAG_INFO);
      const show = (v) => (v === true ? '✓ on' : v === false ? '— off' : v === 0 ? '— off' : String(v));
      mount(body, h('h2', null, 'What each complexity level switches on'),
        h('p', null, 'Subsystems that are off are held at baseline, not merely hidden, so they cannot interfere with a lesson.'),
        h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', null, 'Subsystem'), ...Object.values(PROFILES).map((p) => h('th', null, p.label)))),
          h('tbody', null, flags.map((f) => h('tr', null, h('td', null, h('strong', null, f), h('br'), h('span', { class: 'muted small' }, PROFILE_FLAG_INFO[f])), ...Object.values(PROFILES).map((p) => h('td', null, show(p[f]))))))));
    } else if (cur === 'Parameters') {
      mount(body, h('h2', null, 'Model parameters and their basis'),
        h('p', null, 'Basis: empirical = set near published Australian estimates; calibrated = chosen so the baseline reproduces approximate Australian proportions; gameplay = chosen for clear, stable behaviour. None of these is an official estimate.'),
        h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', null, 'Parameter'), h('th', null, 'Value'), h('th', null, 'Basis'), h('th', null, 'Note'))),
          h('tbody', null, Object.entries(PARAM_META).map(([k, m]) => h('tr', null, h('td', null, m.label, h('br'), h('code', { class: 'muted small' }, k)), h('td', { class: 'num' }, typeof PARAMS[k] === 'number' ? String(+PARAMS[k].toFixed(4)) : '—'), h('td', null, m.basis), h('td', { class: 'small' }, m.note || ''))))));
    } else {
      const arts = (ENCYCLOPAEDIA || []).filter((a) => a.section === cur && (!q || (a.title + a.body).toLowerCase().includes(q)));
      mount(body, arts.map((a) => h('article', { class: 'panel article', id: 'art-' + a.id }, h('h2', null, a.title), h('div', { class: 'md', html: md(a.body) }))));
    }
  };
  root.appendChild(h('div', { class: 'page encyclopaedia' }, h('header', { class: 'page-head' }, back(params), h('p', { class: 'kicker' }, 'Reference'), h('h1', null, 'Encyclopaedia'), search), nav, body));
  render();
}

// ------------------------------------------------------------------ guided lessons
// A step's `stage` action is applied when the step opens; an `advance` action waits for the student
// to press "Advance" (the step text tells them to), and its question opens once the quarter has run.
// Where a step asks the student to predict a staged change, the diagram shows the starting point
// until they answer, then draws the shift. Laboratory changes are named as hypothetical conditions
// and, where a story exists for them, play the illustrated town story underneath.
export function lessonScreen(root, params) {
  const lesson = params.lesson;
  const sim = new Simulation({ profile: 'foundations', seed: 11, lags: 'none', ...(lesson.scenario || {}) });
  let i = 0, story = null, lastPv = null;
  const stepHost = h('div', { class: 'lesson-step' });
  const diag = h('div', { class: 'lesson-diagram' });
  const stats = h('div', { class: 'lesson-stats' });
  const storyHost = h('div', { class: 'lesson-story' });
  const nav = h('div', { class: 'row end lesson-nav' });
  const drawState = (animate, { hideShift = false } = {}) => {
    const pend = sim.pending;
    if (pend && !hideShift) { const pv = sim.preview(); mount(diag, adasDiagram({ before: { c: pv.cBase, sol: pv.sBase }, after: { c: pv.cNew, sol: pv.sNew }, showLRAS: true, animate, title: 'AD–AS: before (1) and after (2)' })); }
    else if (lastPv && !pend) mount(diag, adasDiagram({ before: { c: lastPv.cBase, sol: lastPv.sBase }, after: { c: lastPv.cNew, sol: lastPv.sNew }, showLRAS: true, animate, title: 'AD–AS: last quarter, before (1) and after (2)' }));
    else { const pv = sim.preview(sim.policy); mount(diag, adasDiagram({ before: { c: pv.cBase, sol: pv.sBase }, after: { c: pv.cBase, sol: pv.sBase }, showLRAS: true, animate: false, title: pend ? 'AD–AS: where the economy starts' : 'AD–AS: current equilibrium' })); }
    const ind = sim.state.ind;
    mount(stats, h('dl', { class: 'kv' }, [['Date', sim.dateLabel()], ['GDP growth', fmt.pct(ind.gdpGrowth)], ['Inflation', fmt.pct(ind.cpi)], ['Unemployment', fmt.pct(ind.unemployment)], ['Price level', fmt.idx(ind.priceLevel)], ['Cash rate', fmt.pct(ind.cash, 2)]].map(([k, v]) => [h('dt', null, k), h('dd', null, v)])));
  };
  /** The staged laboratory change, named as a hypothetical condition, and its story when one exists. */
  const drawStaged = (show) => {
    story?.destroy(); story = null;
    const d = sim.pending ? stagedDiff(sim.policy, sim.effectivePolicy) : {};
    const keys = Object.keys(d);
    if (!show || !keys.length) { mount(storyHost, null); return null; }
    const chains = chainIdsForDiff(d, sim.profile, chainFor).map((id) => CHAINS.find((c) => c.id === id)).filter(Boolean);
    if (chains.length && app.setting('transmission') !== false) {
      const pv = sim.preview();
      story = storyView({ chains, sim, pv, mode: 'preview', level: 'plain', settings: app.settings, heading: 'Watch it happen', onShowGraph: () => diag.scrollIntoView({ behavior: 'smooth', block: 'start' }) });
    }
    mount(storyHost, story ? story.el : null);
    return h('p', { class: 'lesson-staged' }, h('span', { class: 'kicker' }, labKeys(d).length === keys.length ? 'Laboratory · hypothetical' : 'Staged for next quarter'), ' ',
      keys.map((k) => changeLabel(k, d[k], (x) => x * sim.state.Ystar * 4)).join('; '));
  };
  const show = () => {
    const st = lesson.steps[i];
    if (st.action?.type === 'stage') sim.stage(st.action.changes);
    const isAdvance = st.action?.type === 'advance';
    let advanced = !isAdvance;
    let answered = !st.question;
    const last = i >= lesson.steps.length - 1;
    const render = (animate) => {
      // a prediction about a staged change: keep the answer off the diagram until they have answered
      const predicting = !answered && !isAdvance && !!sim.pending;
      drawState(animate, { hideShift: predicting });
      const staged = advanced && !isAdvance ? drawStaged(!predicting) : drawStaged(false);
      const qBox = st.question && advanced ? h('div', { class: 'lesson-q' }, h('p', null, h('strong', null, st.question.prompt)),
        h('div', { class: 'opts' }, st.question.options.map((o, k) => h('button', { class: 'btn opt', onClick: (e) => {
          const ok = k === st.question.answer; answered = true; app.recordConcept(lesson.id, ok);
          e.target.parentNode.querySelectorAll('button').forEach((b) => (b.disabled = true));
          e.target.classList.add(ok ? 'right' : 'wrong');
          const fb = h('p', { class: ok ? 'callout' : 'callout warn' }, (ok ? 'Correct. ' : 'Not quite. ') + (st.question.explain || ''));
          if (predicting) { render(true); stepHost.querySelector('.lesson-q')?.replaceWith(qDone(k, ok, fb)); } else qBox.appendChild(fb);
          nextBtn.disabled = false;
        } }, o)))) : null;
      const qDone = (k, ok, fb) => h('div', { class: 'lesson-q' }, h('p', null, h('strong', null, st.question.prompt)),
        h('div', { class: 'opts' }, st.question.options.map((o, j) => h('button', { class: 'btn opt' + (j === k ? (ok ? ' right' : ' wrong') : ''), disabled: true }, o))), fb);
      const n = st.action?.quarters || 1;
      const advanceBtn = h('button', { class: 'btn primary', onClick: () => {
        lastPv = n === 1 && sim.pending ? sim.preview() : null;
        sim.run(n); advanced = true; render(true);
      } }, `Advance ${n === 1 ? 'one quarter' : n + ' quarters'} ▸`);
      const nextBtn = h('button', { class: 'btn primary', disabled: !answered, onClick: () => { if (!last) { i++; show(); } else finishLesson(); } }, last ? 'Finish lesson' : 'Next ▸');
      mount(nav, i > 0 ? h('button', { class: 'btn ghost', onClick: () => app.go('lesson', { lesson }) }, 'Restart') : null, advanced ? nextBtn : advanceBtn);
      mount(stepHost, h('p', { class: 'kicker' }, `Step ${i + 1} of ${lesson.steps.length}`), h('div', { class: 'md', html: md(st.text) }), staged, qBox, nav);
    };
    if (st.action?.type === 'stage') lastPv = null;   // otherwise keep last quarter's shift on screen
    render(true);
    // a new step after a long question: bring the diagram back into view (phones stack it above the text)
    if (i > 0 && diag.isConnected) { const r = diag.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) diag.scrollIntoView({ block: 'nearest', behavior: 'auto' }); }
  };
  const finishLesson = () => { story?.destroy(); app.progress.missions['lesson-' + lesson.id] = { completed: true, at: Date.now() }; app.saveProgress(); app.unlock('lesson-' + lesson.id, `Lesson complete: ${lesson.title}`); app.go('campaign'); };
  root.appendChild(h('div', { class: 'page lesson' },
    h('header', { class: 'page-head' }, back(null, 'campaign'), h('p', { class: 'kicker' }, `Module ${lesson.module} · Guided lesson`), h('h1', null, lesson.title)),
    h('div', { class: 'lesson-grid' }, h('section', { class: 'panel lesson-text' }, stepHost), h('section', { class: 'panel lesson-graph' }, diag, stats)),
    storyHost));
  show();
}

// ------------------------------------------------------------------ embedded lecturer activity
export function embeddedScreen(root) {
  const a = app.embedded;
  const act = a.activity;
  const groups = act.groups || [];
  let group = store.get('cw.embedded.group.' + act.id, null);
  const start = (g) => {
    const mission = { ...act, custom: true, group: g?.id || null, instruments: g?.instruments || act.instruments, title: act.title + (g ? ` (Group ${g.id})` : '') };
    if (g) store.set('cw.embedded.group.' + act.id, g.id);
    app.go('foundations', { mission });
  };
  root.appendChild(h('div', { class: 'page embedded' },
    h('header', { class: 'page-head' }, h('p', { class: 'kicker' }, a.course ? a.course : 'Class activity'), h('h1', null, act.title), a.lecturer ? h('p', { class: 'muted' }, 'Prepared by ' + a.lecturer) : null),
    h('section', { class: 'panel' }, h('div', { class: 'md', html: md(act.instructions || act.description || '') }),
      act.learningObjectives?.length ? [h('h3', null, 'Learning objectives'), h('ul', null, act.learningObjectives.map((x) => h('li', null, x)))] : null,
      h('p', { class: 'muted small' }, 'This activity runs entirely in your browser. Your answers are saved on this device and you can download your result at the end to submit to your lecturer.'),
      h('label', null, 'Student ID or name: ', h('input', { type: 'text', value: app.progress.studentId || '', onInput: (e) => { app.progress.studentId = e.target.value; app.saveProgress(); } }))),
    groups.length ? h('section', { class: 'panel' }, h('h2', null, 'Choose your group'), h('p', { class: 'muted small' }, 'Your lecturer will tell you which group you are in. Every group faces exactly the same economy.'),
      h('div', { class: 'row wrap' }, groups.map((g) => h('button', { class: 'btn' + (group === g.id ? ' primary' : ''), onClick: () => start(g) }, `Group ${g.id}: ${g.label}`))))
      : h('div', { class: 'row' }, h('button', { class: 'btn primary big', onClick: () => start(null) }, 'Start activity')),
    a.allowMenu ? h('button', { class: 'btn ghost small', onClick: () => app.go('menu') }, 'Open the full game') : null,
  ));
}

export function comingSoon(name) {
  return (root) => root.appendChild(h('div', { class: 'page' }, h('header', { class: 'page-head' }, back(), h('h1', null, name)), h('p', null, 'This section is still being built.')));
}
export { term, modal, MISSION_BY_ID, FREE_PLAY };
