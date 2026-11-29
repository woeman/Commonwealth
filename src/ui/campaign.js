// Foundations campaign: modules → missions, lessons, and free play.
import { h, store } from './dom.js';
import { app, toast } from './app.js';
import { MISSIONS, CAMPAIGN } from '../content/missions.js';
import { LESSONS } from '../content/lessons.js';
import { Simulation } from '../engine/sim.js';
import { CHAPTERS, PLAYABLE_IDS } from './mainstreet/chapters.js';

/** Missions that open in the Main Street game view (the classic dashboard stays one tap away). */
export const PLAYABLE = new Set(PLAYABLE_IDS);

export const MISSION_BY_ID = () => Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

/** Free-play sandbox in Foundations mode. */
export const FREE_PLAY = {
  id: 'free-play', kicker: 'Sandbox', title: 'Free play', subtitle: 'An economy at steady growth. Try anything.',
  briefing: { plain: 'There is no mission here. Change policies, advance time, and watch what happens.\n\nTry one change at a time so you can see its effect clearly.', university: 'An unconstrained Foundations sandbox starting near equilibrium. Use it to test comparative statics: change one instrument, predict, then observe.' },
  scenario: { seed: 2027, init: { growth: 2.4, inflation: 2.6, unemployment: 4.4, cash: 3.6, confHalfLife: 6 }, lags: 'none' },
  instruments: ['spending', 'tax', 'transfers', 'cash', 'supply'], controls: 'sliders',
  diagrams: ['adas', 'cycle', 'phillips', 'cross', 'basket', 'unemployment'], duration: 40, predictions: true, objectives: [], hints: [],
};

export function campaignScreen(root) {
  const done = app.progress.missions;
  const byId = MISSION_BY_ID();
  const auto = store.get('cw.autosave', null);
  const modules = CAMPAIGN.length ? CAMPAIGN : [{ module: 1, title: 'Missions', summary: '', missions: MISSIONS.map((m) => m.id) }];
  root.appendChild(h('div', { class: 'page campaign' },
    h('header', { class: 'page-head' },
      h('button', { class: 'btn ghost small', onClick: () => app.go('menu') }, '← Menu'),
      h('div', null, h('p', { class: 'kicker' }, 'Level I · Foundations'), h('h1', null, 'The Foundations Campaign')),
      h('p', { class: 'lede' }, 'Eleven modules that build from "what is the macroeconomy?" to a full policy mandate. Each mission is a short scenario with objectives, predictions and a report card.'),
    ),
    auto?.kind === 'foundations' ? h('div', { class: 'callout' }, 'You have an unfinished activity. ', h('button', { class: 'btn small primary', onClick: () => resume(auto) }, 'Resume')) : null,
    h('div', { class: 'ms-promo' },
      h('div', { class: 'ms-promo-head' }, h('p', { class: 'kicker' }, 'New · Play it as a game'), h('h2', null, 'Main Street'),
        h('p', null, 'Run one small country town through a recession, a boom and an energy shock. Play your cards each quarter, call what happens next, and watch the street and four residents respond.')),
      h('div', { class: 'ms-promo-list' }, PLAYABLE_IDS.map((id) => byId[id]).filter(Boolean).map((m) => {
        const st = done[m.id];
        return h('button', { class: 'ms-promo-item' + (st?.completed ? ' done' : ''), 'data-mission': m.id, onClick: () => app.go('mainstreet', { mission: m }) },
          h('span', { class: 'kicker' }, `Mission ${m.number}`), h('strong', null, CHAPTERS[m.id].promo.title),
          h('span', { class: 'small' }, CHAPTERS[m.id].promo.blurb),
          st?.completed ? h('span', { class: 'badge' }, st.allMet ? '★ objectives met' : '✓ completed') : h('span', { class: 'go' }, 'Play →'));
      }))),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn gold', onClick: () => app.go('foundations', { mission: FREE_PLAY }) }, 'Free play sandbox'),
      h('button', { class: 'btn ghost', onClick: () => app.go('practice') }, 'Practice room'),
      h('button', { class: 'btn ghost', onClick: () => app.go('encyclopaedia') }, 'Glossary'),
    ),
    h('ol', { class: 'modules' }, modules.map((mod) => {
      const lesson = mod.lesson && LESSONS.find((l) => l.id === mod.lesson);
      return h('li', { class: 'module' },
        h('div', { class: 'module-num' }, String(mod.module)),
        h('div', { class: 'module-body' },
          h('h2', null, mod.title), mod.summary ? h('p', { class: 'muted' }, mod.summary) : null,
          h('div', { class: 'mission-row' },
            lesson ? h('button', { class: 'mission-chip lesson', onClick: () => app.go('lesson', { lesson }) }, h('span', { class: 'kicker' }, 'Lesson'), h('span', null, lesson.title)) : null,
            (mod.missions || []).map((id) => byId[id]).filter(Boolean).map((m) => {
              const st = done[m.id];
              return h('button', { class: 'mission-chip' + (st?.completed ? ' done' : ''), onClick: () => app.go(PLAYABLE.has(m.id) ? 'mainstreet' : 'foundations', { mission: m }) },
                h('span', { class: 'kicker' }, m.optional ? 'Challenge' : `Mission ${m.number ?? ''}`), h('span', null, m.title),
                st?.completed ? h('span', { class: 'badge' }, st.allMet ? '★ objectives met' : '✓ completed') : null);
            })),
        ));
    })),
  ));
}

function resume(auto) {
  try {
    const mission = auto.mission || MISSION_BY_ID()[auto.missionId] || (auto.missionId === 'free-play' ? FREE_PLAY : null);
    if (!mission) throw new Error('mission not found');
    const sim = Simulation.deserialize(auto.save);
    app.go('foundations', { mission, sim, predictionLog: auto.predictionLog, explanations: auto.explanations });
  } catch (e) { console.error(e); toast('Could not resume that activity.'); store.remove('cw.autosave'); app.go('campaign'); }
}
export { resume as resumeFoundations };
