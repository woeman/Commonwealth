// Main Street: Foundations missions played as a town game (1a, 2 and 3; see chapters.js).
//
// Loop, once per quarter: read the town -> pick ONE policy card -> make a one-tap call on what
// happens next -> three months pass -> see it in the street and in four residents' lives -> score.
// The AD-AS diagram and charts are one tap away ("See the economics"), drawn from sim.preview() of
// the decision just made, so the graphs stay the evidence layer rather than the game.
//
// Engine use is the ordinary Foundations path: stage() an instrument change, step(). The
// counterfactual "if you had held steady" is a clone() stepped without the change, so it shares the
// exogenous path (counter-based RNG) exactly.

import { h, mount, store, prefersReducedMotion } from '../dom.js';
import { app, modal, sound, toast, confirmBox } from '../app.js';
import { Simulation } from '../../engine/sim.js';
import { MISSIONS } from '../../content/missions.js';
import { evaluateObjectives } from '../../edu/objectives.js';
import { adasDiagram } from '../adas.js';
import { lineChart } from '../chart.js';
import { W, H, PLACES, drawStreet, portraitSVG } from './town.js';
import { COST_LABEL, townMood, callAnswer, starsFor, townChanges, fmtSigned } from './game.js';
import { CHAPTERS, chapterFor, chapterFrame, combineChanges } from './chapters.js';

const SAVE_KEY = 'cw.mainstreet.save';
const BEST_KEY = 'cw.mainstreet.best';
const pct = (v, d = 1) => `${(+v).toFixed(d)}%`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function register(a) { a.register('mainstreet', mainStreetScreen); }

export function mainStreetScreen(root, params = {}) {
  const mission = params.mission || MISSIONS.find((m) => m.id === 'm1a');
  const ch = chapterFor(mission.id) || CHAPTERS.m1a;
  const TOWN = ch.town;
  const duration = mission.duration || 8;
  const saved = store.get(SAVE_KEY, null);
  const canResume = !params.fresh && saved?.missionId === mission.id && saved.g && saved.save;
  let sim = new Simulation({ profile: 'foundations', ...mission.scenario });
  const reduced = () => prefersReducedMotion(app.settings);
  let g = freshGame();
  function freshGame() { return { score: 0, streak: 0, bestStreak: 0, calls: 0, right: 0, predictionLog: [], turns: [], phase: 'intro' }; }
  const t0 = () => sim.history.find((r) => r.t === 0);

  // ------------------------------------------------------------ layout
  const canvas = h('canvas', { class: 'ms-canvas', role: 'img', 'aria-label': `${ch.town.name} main street` });
  const labels = h('div', { class: 'ms-labels', 'aria-hidden': 'true' });
  const callouts = h('div', { class: 'ms-callouts', 'aria-live': 'polite' });
  const curtain = h('div', { class: 'ms-curtain', hidden: true });
  const stageEl = h('div', { class: 'ms-stage' }, h('div', { class: 'ms-world' }, canvas, labels), callouts, curtain);
  const sceneCaption = h('p', { class: 'ms-caption' });
  const hud = h('div', { class: 'ms-hud' });
  const people = h('div', { class: 'ms-people' });
  const panel = h('section', { class: 'ms-panel', 'aria-live': 'polite' });
  const page = h('div', { class: 'ms' },
    h('header', { class: 'ms-top' },
      h('button', { class: 'btn ghost small', onClick: () => app.go('campaign') }, '← Campaign'),
      h('div', { class: 'ms-title' }, h('span', { class: 'kicker' }, `Mission ${mission.number} · Main Street`), h('h1', null, mission.title)),
      h('div', { class: 'ms-top-actions' },
        h('button', { class: 'btn ghost small', onClick: showEconomics }, 'The economics'),
        h('button', { class: 'btn ghost small', onClick: () => app.go('foundations', { mission }) }, 'Classic view'))),
    hud,
    h('div', { class: 'ms-body' },
      h('div', { class: 'ms-left' },
        stageEl,
        sceneCaption,
        people),
      panel));
  root.appendChild(page);

  // ------------------------------------------------------------ scene
  const ctx = canvas.getContext('2d');
  const frameNow = () => chapterFrame(ch, sim, t0());
  let frame = frameNow();
  let highlight = null, raf = 0, clock = 0, last = 0, alive = true;
  function sizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeCanvas();
  function paint(now = 0) {
    if (!alive) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
    clock += dt;
    const still = reduced();
    drawStreet(ctx, frame, { t: clock, still, highlight });
    if (!still && !document.hidden) raf = requestAnimationFrame(paint); else raf = 0;
  }
  const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(paint); } };
  document.addEventListener('visibilitychange', kick);
  const pos = (p) => ({ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` });
  function renderLabels() {
    mount(labels,
      h('span', { class: 'ms-tag edge-l', style: pos(PLACES.mill) }, 'Timber mill'),
      h('span', { class: 'ms-tag edge-r', style: pos(PLACES.site) }, 'Building site'),
      h('span', { class: 'ms-tag', style: pos(PLACES.jobs) }, 'Job centre'),
      h('span', { class: 'ms-tag price', style: pos(PLACES.cafe) }, 'Café · flat white ', h('strong', null, `$${frame.coffee.toFixed(2)}`)),
      mission.id === 'm2' ? h('span', { class: 'ms-tag price', style: pos(PLACES.extra) }, 'Home loans ', h('strong', null, pct(sim.state.ind.mortgageRate, 2))) : null,
      frame.powerBill != null ? h('span', { class: 'ms-tag price', style: pos(PLACES.extra) }, 'Power bill ', h('strong', null, `$${Math.round(frame.powerBill)}`), '/qtr') : null);
    const extra = frame.powerBill != null ? ' Power bill: an illustrative household bill of $450 a quarter, scaled by the national energy price index.' : frame.helpWanted ? ` ${frame.helpWanted} help-wanted sign${frame.helpWanted > 1 ? 's' : ''} (more as unemployment falls below 5%).` : '';
    sceneCaption.textContent = `${frame.queue} in the job queue (one figure per 0.5% unemployment) · ${frame.shopsOpen} of 6 shops open · mill at ${Math.round(frame.mill * 100)}% capacity.${extra} ${TOWN.note}`;
  }

  // ------------------------------------------------------------ HUD + residents
  function renderHud(pulse) {
    const ind = sim.state.ind, mood = townMood(ind);
    const t = sim.state.t;
    mount(hud,
      h('div', { class: 'ms-pips', 'aria-label': `Quarter ${t} of ${duration}` },
        h('span', { class: 'ms-date' }, sim.dateLabel()),
        h('span', { class: 'pips' }, Array.from({ length: duration }, (_, i) => h('i', { class: i < t ? 'done' : i === t ? 'now' : '' })))),
      h('div', { class: 'ms-stat' + (pulse ? ' pulse' : '') }, h('span', { class: 'k' }, 'Score'), h('strong', { class: 'v' }, g.score.toLocaleString('en-AU'))),
      h('div', { class: 'ms-stat streak' + (g.streak >= 2 ? ' hot' : '') }, h('span', { class: 'k' }, 'Streak'), h('strong', { class: 'v' }, flame(), ` ${g.streak}`)),
      h('div', { class: 'ms-stat mood', title: 'Town mood: an illustrative blend of jobs, prices and overheating' },
        h('span', { class: 'k' }, 'Town mood'),
        h('span', { class: 'meter' }, h('i', { style: { width: `${mood}%` }, class: mood < 40 ? 'low' : mood < 70 ? 'mid' : 'high' })),
        h('strong', { class: 'v small' }, String(mood))),
      h('div', { class: 'ms-stat nums' },
        h('span', null, 'Jobless ', h('strong', null, pct(ind.unemployment))),
        h('span', null, 'Growth ', h('strong', null, pct(ind.gdpGrowth))),
        h('span', null, 'Inflation ', h('strong', null, pct(ind.cpi)))));
  }
  let prevInd = null;
  function renderPeople(changedOnly) {
    mount(people, ch.residents.map((r) => {
      const st = ch.residentState(r.id, sim, prevInd);
      const before = prevInd ? residentStateFromInd(r.id) : null;
      const moved = changedOnly && before && before.mood !== st.mood;
      return h('article', { class: `ms-person mood-${st.mood}` + (moved ? ' moved' : '') },
        h('div', { class: 'face', html: portraitSVG(r.look, st.mood) }),
        h('div', { class: 'who' },
          h('h3', null, r.name, moved ? h('span', { class: 'delta ' + (st.mood > before.mood ? 'up' : 'down') }, st.mood > before.mood ? '▲' : '▼') : null),
          h('p', { class: 'role' }, r.role),
          h('p', { class: 'status' }, st.status),
          h('p', { class: 'says' }, `“${st.says}”`),
          h('p', { class: 'reads' }, `Follows: ${r.reads}`)));
    }));
  }
  // the residents' state one quarter ago (for the ▲▼ badges)
  let prevStates = {};
  function residentStateFromInd(id) { return prevStates[id]; }
  function snapshotStates() { prevStates = Object.fromEntries(ch.residents.map((r) => [r.id, ch.residentState(r.id, sim, prevInd)])); }

  // ------------------------------------------------------------ phases
  function render() {
    renderHud(); renderLabels();
    panel.classList.toggle('two-hands', g.phase === 'choose' && ch.hands.length > 1);
    if (g.phase === 'intro') return intro();
    if (g.phase === 'choose') return choose();
    if (g.phase === 'finale') return finale();
  }

  function intro() {
    const obj = mission.objectives || [];
    const io = ch.intro(duration);
    mount(panel,
      h('p', { class: 'kicker' }, 'Your mission'),
      h('h2', null, io.head),
      io.paras.map((t) => h('p', null, t)),
      h('ul', { class: 'ms-goals' }, obj.map((o) => h('li', null, o.text))),
      h('p', { class: 'muted small' }, 'Before each quarter you make a quick call on what will happen. Call it right to build a streak and multiply your points. Starting figures are fictional teaching values.'),
      h('div', { class: 'row wrap' },
        canResume ? h('button', { class: 'btn primary', 'data-autofocus': true, onClick: resume }, `Continue from quarter ${Simulation.deserialize(saved.save).state.t}`) : null,
        h('button', { class: 'btn ' + (canResume ? 'ghost' : 'primary'), 'data-autofocus': !canResume || null, onClick: () => { store.remove(SAVE_KEY); g.phase = 'choose'; render(); } }, canResume ? 'Start over' : 'Start the first quarter')));
  }
  function resume() {
    try {
      sim = Simulation.deserialize(saved.save);
      g = { ...freshGame(), ...saved.g, phase: sim.state.t >= duration ? 'finale' : 'choose' };
      prevInd = sim.history.length > 1 ? sim.history[sim.history.length - 2] : null;
      frame = frameNow(); snapshotStates(); renderPeople(false); render(); kick();
    } catch (e) { console.error(e); toast('Could not continue that game.'); store.remove(SAVE_KEY); g = freshGame(); g.phase = 'choose'; render(); }
  }

  function choose() {
    const d = ch.dispatch(sim, t0());
    const hands = ch.hands.map((hd) => ({ ...hd, cards: hd.offer(sim) }));
    const picked = hands.map(() => null);
    const callBox = h('div', { class: 'ms-call', hidden: true });
    const cardEl = (c, hi) => h('button', {
      class: `ms-card tone-${c.tone}`, type: 'button', 'aria-pressed': 'false', 'data-card': c.id,
      onClick: () => pick(hi, c),
    },
    h('span', { class: 'ms-card-icon', html: cardIcon(c.icon) }),
    h('span', { class: 'ms-card-body' },
      h('span', { class: 'kicker' }, c.kicker),
      h('strong', null, c.title),
      h('span', { class: 'blurb' }, c.blurb),
      h('span', { class: 'size' }, c.size(sim)),
      h('span', { class: `cost cost-${c.cost}` }, COST_LABEL[c.cost])));
    const handEls = hands.map((hd, hi) => hd.cards.map((c) => cardEl(c, hi)));
    mount(panel,
      h('p', { class: 'kicker' }, `Quarter ${sim.state.t + 1} of ${duration} · ${TOWN.name} Gazette`),
      h('h2', null, d.head),
      h('p', { class: 'dispatch' }, d.body),
      hands.map((hd, hi) => [
        h('h3', { class: 'ms-h3' + (hands.length > 1 ? ` hand hand-${hd.id}` : '') }, hd.title),
        h('div', { class: 'ms-cards', 'data-hand': hd.id }, handEls[hi])]),
      callBox);
    function pick(hi, c) {
      picked[hi] = c;
      handEls[hi].forEach((el, i) => { const on = hands[hi].cards[i] === c; el.classList.toggle('picked', on); el.setAttribute('aria-pressed', String(on)); });
      sound('click');
      if (picked.some((p) => !p)) {
        // two-handed quarter: move on to the next hand still to play
        const next = picked.findIndex((p) => !p);
        callBox.hidden = true;
        handEls[next][0]?.scrollIntoView?.({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
        handEls[next][0]?.focus({ preventScroll: true });
        return;
      }
      const play2 = (call, k) => play(picked.slice(), call, k);
      const label = picked.map((p) => p.title).join(' + ');
      const call = ch.callFor(sim.state.t);
      const predictions = app.setting('predictions') !== false && mission.predictions !== false;
      mount(callBox,
        predictions ? [
          h('p', { class: 'kicker' }, 'Call it'),
          h('h3', null, call.ask),
          h('div', { class: 'ms-call-opts' }, call.options.map((o, k) => h('button', { class: 'btn opt', onClick: () => play2(call, k) }, o))),
          h('button', { class: 'btn ghost small', onClick: () => play2(call, null) }, 'Skip the call'),
        ] : h('button', { class: 'btn primary', onClick: () => play2(call, null) }, `Play “${label}”`));
      callBox.hidden = false;
      callBox.scrollIntoView?.({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
      callBox.querySelector('button')?.focus({ preventScroll: true });
    }
  }

  // ------------------------------------------------------------ one quarter
  let busy = false;
  async function play(cards, call, answer) {
    const card = { id: cards.map((c) => c.id).join('+'), title: cards.filter((c) => c.lever !== 'none').map((c) => c.title).join(' + ') || cards[0].title };
    if (busy) return; busy = true;
    try {
      const before = { ...sim.state.ind };
      const beforeFrame = frame;
      // counterfactual: the same quarter with no new decision (shares the exogenous path)
      const alt = sim.clone(); alt.step();
      const without = alt.state.ind;
      const change = combineChanges(cards, sim.policy);
      if (change) sim.stage(change, `Main Street: ${card.title}`);
      const pv = sim.preview();
      const outcome = { before: { c: pv.cBase, sol: pv.sBase }, after: { c: pv.cNew, sol: pv.sNew }, changed: !!change, card: card.title };
      prevInd = before; snapshotStates();
      sim.step();
      sound('advance');
      const after = sim.state.ind;
      // the call
      let called = null;
      if (answer != null) {
        const truth = callAnswer(call, before[call.metric], after[call.metric]);
        called = truth === answer;
        g.calls++; if (called) { g.right++; g.streak++; g.bestStreak = Math.max(g.bestStreak, g.streak); } else g.streak = 0;
        const marked = [{ prompt: call.ask, answer: call.options[answer], correctAnswer: call.options[truth], correct: called, concept: call.concept, explain: callExplain(call, before, after, without, !!change) }];
        g.predictionLog.push({ t: sim.state.t, policy: [card.title], marked });
        app.progress.predictions.right += called ? 1 : 0; app.progress.predictions.total += 1; app.saveProgress();
        app.recordConcept(call.concept, called);
        call.truth = truth;
      }
      const sc = ch.score({ before, after, without, called, streak: g.streak });
      g.score = Math.max(0, g.score + sc.total);
      g.turns.push({ t: sim.state.t, card: card.id, pts: sc.total });
      frame = frameNow();
      const changes = townChanges(beforeFrame, frame);
      // on a phone the town is usually scrolled out of sight by now (the cards and the call sit below
      // it): bring it back into view so the player sees the street react, which is the payoff
      const stageBox = stageEl.getBoundingClientRect?.();
      if (stageBox && (stageBox.top < 0 || stageBox.bottom > innerHeight)) (innerWidth < 900 ? hud : stageEl).scrollIntoView?.({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
      await turnCurtain();
      highlight = new Set(changes.map((c) => c.id));
      kick();
      renderHud(true); renderLabels(); renderPeople(true);
      floatCallouts(changes);
      store.set(SAVE_KEY, { missionId: mission.id, save: sim.serialize(), g: { ...g, phase: undefined } });
      reveal({ card, call, answer, called, before, after, without, sc, changes, outcome, changed: !!change });
    } finally { busy = false; }
  }

  async function turnCurtain() {
    if (reduced()) return;
    mount(curtain, h('div', null, h('span', { class: 'kicker' }, 'Three months later'), h('strong', null, sim.dateLabel())));
    curtain.hidden = false; curtain.classList.remove('out');
    await wait(900);
    curtain.classList.add('out');
    await wait(350);
    curtain.hidden = true;
  }
  function floatCallouts(changes) {
    mount(callouts, changes.slice(0, 4).map((c, i) => h('span', { class: 'ms-float ' + (c.good ? 'good' : 'bad'), style: { animationDelay: `${i * 0.25}s` } }, c.text)));
  }

  function reveal(r) {
    panel.classList.remove('two-hands');
    const done = sim.state.t >= duration;
    const ind = r.after;
    const imp = ch.impact(r);
    const jobsLine = !imp
      ? h('p', { class: 'ms-impact' }, `You held steady. Earlier decisions and the economy's own momentum moved ${mission.id === 'm1a' ? `unemployment from ${pct(r.before.unemployment, 2)} to ${pct(ind.unemployment, 2)}` : `inflation from ${pct(r.before.cpi, 2)} to ${pct(ind.cpi, 2)} and unemployment from ${pct(r.before.unemployment, 2)} to ${pct(ind.unemployment, 2)}`}.`)
      : imp.kind === 'jobs'
        ? h('p', { class: 'ms-impact ' + (imp.jobs >= 0 ? 'good' : 'bad') },
          h('strong', null, `${fmtSigned(imp.jobs)} jobs`), ' compared with holding steady this quarter. ',
          `Without your card, unemployment would be ${pct(r.without.unemployment, 2)} instead of ${pct(ind.unemployment, 2)}.`)
        : h('p', { class: 'ms-impact vs' }, 'Compared with holding steady this quarter: ',
          imp.parts.map((x, i) => [i ? ' and ' : '', h('strong', { class: x.good == null ? '' : x.good ? 'good' : 'bad' }, `${x.name} ${pct(x.now, 2)}`), ` (${pct(x.alt, 2)} if you had held)`]),
          '. ', h('span', { class: 'muted' }, 'Policy works with a lag: most of the effect of this quarter\'s decision arrives later.'));
    mount(panel,
      h('p', { class: 'kicker' }, `${sim.dateLabel()} · you played “${r.card.title}”`),
      r.answer != null ? h('div', { class: 'ms-verdict ' + (r.called ? 'right' : 'wrong') },
        h('strong', null, r.called ? (g.streak > 1 ? `Called it! Streak ${g.streak}` : 'Called it!') : 'Not this time'),
        h('span', null, ` You said “${r.call.options[r.answer]}”. The answer: “${r.call.options[r.call.truth]}”.`),
        // the jobs line below already explains unemployment against holding steady; do not repeat it
        r.call.metric === 'unemployment' ? null : h('p', { class: 'small' }, callExplain(r.call, r.before, r.after, r.without, r.outcome.changed))) : null,
      jobsLine,
      h('ul', { class: 'ms-deltas' },
        delta('Unemployment', r.before.unemployment, ind.unemployment, true),
        delta('Growth (over the year)', r.before.gdpGrowth, ind.gdpGrowth, false),
        delta('Inflation', r.before.cpi, ind.cpi, null),
        h('li', null, h('span', null, 'Budget balance'), h('strong', null, `${ind.budgetGDP.toFixed(1)}% of GDP`))),
      h('div', { class: 'ms-points' },
        r.sc.lines.filter((l) => l.pts !== 0 || l.id === 'call').map((l) => h('span', { class: l.pts > 0 ? 'plus' : l.pts < 0 ? 'minus' : '' }, `${l.label} ${fmtSigned(l.pts)}`)),
        h('strong', null, `This quarter ${fmtSigned(r.sc.total)}`)),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', 'data-autofocus': true, onClick: () => { highlight = null; mount(callouts); g.phase = done ? 'finale' : 'choose'; render(); panel.querySelector('button')?.focus({ preventScroll: true }); } }, done ? 'See how you did' : 'Next quarter →'),
        h('button', { class: 'btn ghost', onClick: () => showEconomics(r.outcome) }, 'See the economics')));
    panel.querySelector('[data-autofocus]')?.focus({ preventScroll: true });
  }
  function delta(label, a, b, lowerIsBetter) {
    const d = b - a;
    const good = lowerIsBetter == null ? null : lowerIsBetter ? d < 0 : d > 0;
    return h('li', { class: good == null ? '' : good ? 'good' : Math.abs(d) < 0.005 ? '' : 'bad' }, h('span', null, label), h('strong', null, `${pct(a)} → ${pct(b)}`));
  }

  function finale() {
    const res = evaluateObjectives(mission, sim.history);
    const st = starsFor(res);
    const bonus = st.met * 150;
    if (!g.finalised) { g.score += bonus; g.finalised = true; }
    const best = Math.max(store.get(ch.bestKey || BEST_KEY, 0) || 0, g.score);
    store.set(ch.bestKey || BEST_KEY, best);
    store.remove(SAVE_KEY);
    if (st.stars === 3) app.unlock(...ch.hero);
    renderHud(true);
    mount(panel,
      h('p', { class: 'kicker' }, ch.years),
      h('h2', null, ch.finaleHead(st.stars)),
      h('div', { class: 'ms-stars', 'aria-label': `${st.stars} of 3 stars` }, [0, 1, 2].map((i) => h('span', { class: i < st.stars ? 'on' : '' }, '★'))),
      h('ul', { class: 'ms-goals result' }, res.map((i) => h('li', { class: i.met ? 'met' : 'missed' }, i.met ? '✓ ' : '✗ ', i.text))),
      h('div', { class: 'ms-points' },
        h('span', { class: 'plus' }, `Objectives met ${st.met} × 150`),
        h('span', null, `Calls right ${g.right} of ${g.calls} · best streak ${g.bestStreak}`),
        h('strong', null, `Final score ${g.score.toLocaleString('en-AU')}`), h('span', null, `Your best ${best.toLocaleString('en-AU')}`)),
      h('p', null, mission.debrief?.plain || ''),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', 'data-autofocus': true, onClick: () => app.go('report', { mission, sim, predictionLog: g.predictionLog, explanations: [] }) }, 'Report card and reflection'),
        h('button', { class: 'btn ghost', onClick: () => app.go('mainstreet', { mission, fresh: true }) }, 'Play again'),
        h('button', { class: 'btn ghost', onClick: () => showEconomics() }, 'The economics')));
  }

  // ------------------------------------------------------------ the evidence layer
  function showEconomics(outcome) {
    const body = h('div', { class: 'ms-econ' });
    const o = outcome && outcome.before ? outcome : null;
    if (o) {
      body.appendChild(adasDiagram({ before: o.before, after: o.after, showLRAS: true, animate: !reduced(), reduced: reduced(), mode: o.changed ? 'outcome' : 'single', title: o.changed ? `${sim.dateLabel()}: with “${o.card}” (AD₂) and without it (AD₁)` : `${sim.dateLabel()}: you held steady` }));
    } else {
      const pv = sim.preview();
      body.appendChild(adasDiagram({ before: { c: pv.cBase, sol: pv.sBase }, after: { c: pv.cBase, sol: pv.sBase }, showLRAS: true, animate: false, reduced: true, title: `${sim.dateLabel()}: where the economy is heading next quarter with no new decision` }));
    }
    body.appendChild(h('p', { class: 'muted small' }, 'Drawn from the simulation itself: the curves are the model\'s aggregate demand and supply for next quarter, and the dots are its solved equilibria. LRAS is potential output.'));
    const hist = sim.history.filter((r) => r.t >= 0);
    if (hist.length > 1) {
      body.appendChild(h('h3', null, 'Your mission so far'));
      body.appendChild(lineChart({ history: hist, series: [{ key: 'unemployment', label: 'Unemployment %' }, { key: 'cpi', label: 'Inflation %' }, { key: 'gdpGrowth', label: 'GDP growth %' }], bands: [{ from: 2, to: 3, label: 'RBA target' }], height: 220, dateLabel: (t) => sim.dateLabel(t) }));
    }
    modal(body, { title: 'The economics behind the street', wide: true });
  }

  // ------------------------------------------------------------ go
  renderPeople(false);
  render();
  kick();
  const onResize = () => { sizeCanvas(); kick(); };
  window.addEventListener('resize', onResize);
  return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', kick); };
}

function callExplain(call, before, after, without, changed = true) {
  const m = call.metric, name = m === 'unemployment' ? 'Unemployment' : 'Inflation';
  const moved = `${name} went from ${pct(before[m], 2)} to ${pct(after[m], 2)}.`;
  // holding steady IS the counterfactual, so do not say "had you held steady" to a player who did
  return changed
    ? `${moved} Without your card it would have been ${pct(without[m], 2)}; the rest came from earlier decisions and the economy's own momentum.`
    : `${moved} You held steady, so this came from earlier decisions and the economy's own momentum.`;
}

function flame() { return h('span', { class: 'flame', 'aria-hidden': 'true', html: '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 1c1 3 4 4.5 4 8.2A4 4 0 0 1 4 9.2C4 7 5.5 6 6 4c.8 1.2 1 2.2 1 3 1-1.5 1.2-3.8 1-6z" fill="currentColor"/></svg>' }); }

const ICON_PATHS = {
  rail: 'M5 20l3-4M19 20l-3-4M7 16h10M8 4h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM6 10h12M9 13h.01M15 13h.01',
  school: 'M3 10l9-5 9 5-9 5zM7 12v4c2.5 2 7.5 2 10 0v-4M21 10v5',
  wallet: 'M4 7h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4zM4 7l11-3v3M16 13h2',
  pause: 'M9 6v12M15 6v12',
  up: 'M12 19V5M6 11l6-6 6 6M4 21h16',
  down: 'M12 5v14M6 13l6 6 6-6M4 3h16',
  gear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
  scissors: 'M6 7a2.5 2.5 0 1 0 0 .1M6 17a2.5 2.5 0 1 0 0 .1M8 8l11 9M8 16l11-9',
};
function cardIcon(id) { return `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON_PATHS[id] || ICON_PATHS.pause}"/></svg>`; }
