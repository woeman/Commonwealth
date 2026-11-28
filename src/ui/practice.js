// Practice Room: diagram construction, question gym and prediction drills (spec §7, §10).
import { h, mount } from './dom.js';
import { app } from './app.js';
import { constructionExercise } from './teach/construct.js';
import { questionGym } from './teach/gym.js';
import { predictionDrill } from './teach/drill.js';

const MODES = [['diagram', 'Diagram construction'], ['gym', 'Question gym'], ['drill', 'Prediction drill']];

export function practiceScreen(root, params) {
  let mode = params.mode || practiceScreen.last || 'diagram';
  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Practice mode' });
  const body = h('div', { class: 'practice-body' });
  const locked = [app.setting('feedback') === false ? 'feedback off' : null, app.setting('hints') === false ? 'hints off' : null].filter(Boolean);
  root.appendChild(h('div', { class: 'page tt-page practice' },
    h('header', { class: 'page-head' },
      h('button', { class: 'btn ghost small', onClick: () => app.go(app.embedded ? 'embedded' : 'menu') }, '← Back'),
      h('p', { class: 'kicker' }, 'Active recall'), h('h1', null, 'Practice Room'),
      h('p', { class: 'lede' }, 'Build diagrams yourself, answer questions that adapt to your weaker concepts, and drill your predictions. Your record stays on this device.'),
      locked.length ? h('p', { class: 'muted small' }, 'Current settings: ' + locked.join(', ') + '.') : null),
    tabs, body));
  function render() {
    practiceScreen.last = mode;
    mount(tabs, MODES.map(([id, l]) => h('button', { role: 'tab', class: 'tab' + (mode === id ? ' on' : ''), 'aria-selected': String(mode === id), onClick: () => { mode = id; render(); } }, l)));
    mount(body);
    if (mode === 'diagram') {
      constructionExercise(body, {
        feedback: app.setting('feedback') !== false, hints: app.setting('hints') !== false,
        onResult: (p, score, total) => {
          const set = new Set([p.concept, p.curve === 'AD' ? 'ad-shift' : p.curve === 'SRAS' ? 'sras-shift' : 'lras']);
          for (const c of set) app.recordConcept(c, score === total);
        },
      });
    } else if (mode === 'gym') questionGym(body, app);
    else predictionDrill(body, app);
  }
  render();
}

export function register(a) { a.register('practice', practiceScreen); }
