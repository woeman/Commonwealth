// Question gym: every question type in QUESTIONS, filters, misconception feedback,
// and adaptive selection weighted toward weak concepts in app.progress.concepts.
import { h, mount } from '../dom.js';
import { QUESTIONS, CONCEPTS } from '../../content/questions.js';
import { shuffle, field, select, checkbox } from './common.js';

const TYPE_LABELS = { mcq: 'Multiple choice', tf: 'True or false', match: 'Matching', sequence: 'Sequencing', term: 'Terminology', scenario: 'Scenario', misconception: 'Spot the misconception', short: 'Short answer', policy: 'Policy selection' };

/** Weakness of a concept from the student's record: 0 (strong) .. 1 (weak); unseen concepts sit in the middle. */
export function weakness(rec) {
  if (!rec) return 0.5;
  return (rec.wrong + 1) / (rec.right + rec.wrong + 2);
}
export function questionWeight(q, concepts, recent) {
  const w = Math.max(...(q.concepts || ['x']).map((c) => weakness(concepts[c])));
  let weight = 0.25 + 3 * w * w;
  if (recent.includes(q.id)) weight *= 0.02;
  return weight;
}
export function pickQuestion(pool, concepts, recent, adaptive, rnd = Math.random) {
  if (!pool.length) return null;
  if (!adaptive) { const fresh = pool.filter((q) => !recent.includes(q.id)); const p = fresh.length ? fresh : pool; return p[Math.floor(rnd() * p.length)]; }
  const ws = pool.map((q) => questionWeight(q, concepts, recent));
  let r = rnd() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return pool[i]; }
  return pool[pool.length - 1];
}

export function questionGym(host, app) {
  const st = { module: '', concept: '', type: '', adaptive: true, recent: [], q: null, answered: false, stats: { right: 0, total: 0 } };
  const filters = h('div', { class: 'gym-filters' });
  const card = h('section', { class: 'panel gym-card', 'aria-live': 'polite' });
  const side = h('aside', { class: 'gym-side' });
  host.appendChild(h('div', { class: 'gym' }, filters, h('div', { class: 'gym-layout' }, card, side)));
  const feedbackOn = () => app.setting('feedback') !== false;

  const pool = () => QUESTIONS.filter((q) => (!st.module || q.module === +st.module) && (!st.concept || q.concepts?.includes(st.concept)) && (!st.type || q.type === st.type));

  function renderFilters() {
    const mods = [...new Set(QUESTIONS.map((q) => q.module))].sort((a, b) => a - b);
    const conceptOpts = Object.entries(CONCEPTS).filter(([k, c]) => !st.module || c.module === +st.module || QUESTIONS.some((q) => q.module === +st.module && q.concepts?.includes(k)));
    mount(filters,
      field('Module', select([['', 'All modules'], ...mods.map((m) => [m, 'Module ' + m])], st.module, (v) => { st.module = v; st.concept = ''; renderFilters(); nextQ(); })),
      field('Concept', select([['', 'All concepts'], ...conceptOpts.map(([k, c]) => [k, c.label])], st.concept, (v) => { st.concept = v; nextQ(); })),
      field('Question type', select([['', 'All types'], ...Object.entries(TYPE_LABELS)], st.type, (v) => { st.type = v; nextQ(); })),
      checkbox('Adaptive: favour my weaker concepts', st.adaptive, (v) => { st.adaptive = v; }),
      h('span', { class: 'muted small' }, `${pool().length} questions match`));
  }

  function renderSide() {
    const rec = app.progress.concepts || {};
    const rows = Object.entries(CONCEPTS).map(([k, c]) => ({ k, c, r: rec[k], w: weakness(rec[k]) })).filter((x) => x.r && x.r.right + x.r.wrong > 0).sort((a, b) => b.w - a.w);
    mount(side, h('section', { class: 'panel' }, h('h3', null, 'This session'), h('p', { class: 'big' }, `${st.stats.right} / ${st.stats.total}`), h('p', { class: 'muted small' }, 'Short answers count only when you self-assess them.')),
      h('section', { class: 'panel' }, h('h3', null, 'Concepts to work on'),
        rows.length ? h('ul', { class: 'gym-weak' }, rows.slice(0, 6).map((x) => h('li', null,
          h('button', { class: 'linkish', onClick: () => { st.concept = x.k; st.module = ''; renderFilters(); nextQ(); } }, x.c.label),
          h('span', { class: 'muted small' }, ` ${x.r.right}✓ ${x.r.wrong}✗`), h('span', { class: 'gym-meter', role: 'img', 'aria-label': `weakness ${Math.round(x.w * 100)}%` }, h('i', { style: { width: `${Math.round((1 - x.w) * 100)}%` } })),
          h('p', { class: 'muted small' }, x.c.revision)))) : h('p', { class: 'muted small' }, 'Answer a few questions (or play a mission with predictions) and your weaker concepts will appear here. Adaptive mode then gives you more practice on them.')));
  }

  function record(q, correct) {
    st.stats.total++; if (correct) st.stats.right++;
    for (const c of q.concepts || []) app.recordConcept(c, correct);
    renderSide();
  }

  function nextQ() {
    const p = pool();
    st.q = pickQuestion(p, app.progress.concepts || {}, st.recent, st.adaptive);
    st.answered = false;
    if (st.q) { st.recent = [st.q.id, ...st.recent].slice(0, Math.min(8, Math.max(1, p.length - 1))); }
    renderQ();
    renderFilters();
  }

  function head(q) {
    return [h('p', { class: 'kicker' }, `${TYPE_LABELS[q.type] || q.type} · Module ${q.module} · ${(q.concepts || []).map((c) => CONCEPTS[c]?.label || c).join(', ')} · difficulty ${'●'.repeat(q.difficulty || 1)}${'○'.repeat(3 - (q.difficulty || 1))}`),
      h('h2', { class: 'gym-prompt', tabindex: -1 }, q.prompt)];
  }
  const nextBtn = () => h('div', { class: 'row end' }, h('button', { class: 'btn primary', 'data-next': true, onClick: nextQ }, 'Next question ▸'));
  function result(ok, q, extra) {
    if (!feedbackOn()) return h('div', { class: 'callout' }, 'Answer recorded. Feedback is switched off for this activity.');
    return h('div', { class: 'gym-result ' + (ok ? 'ok' : 'bad') }, h('p', null, h('strong', null, ok ? '✓ Correct.' : '✗ Not quite.')), extra || null, q.explain ? h('p', null, q.explain) : null);
  }

  function renderQ() {
    const q = st.q;
    if (!q) { mount(card, h('p', { class: 'muted' }, 'No questions match these filters.')); return; }
    const after = h('div', { class: 'gym-after' });
    let body;
    if (['mcq', 'scenario', 'misconception', 'policy', 'term', 'tf'].includes(q.type)) {
      const opts = q.type === 'tf' ? ['True', 'False'] : q.options;
      const isRight = (k) => (q.type === 'tf' ? (k === 0) === q.answer : k === q.answer);
      body = h('div', { class: 'opts', role: 'group', 'aria-label': 'Answer options' }, opts.map((o, k) => h('button', { class: 'btn opt', onClick: (e) => {
        if (st.answered) return;
        st.answered = true;
        const ok = isRight(k);
        record(q, ok);
        body.querySelectorAll('button').forEach((b, i) => { b.disabled = true; if (feedbackOn()) { if (isRight(i)) b.classList.add('right'); else if (i === k) b.classList.add('wrong'); } });
        const misc = !ok && q.misconceptions?.[k];
        mount(after, result(ok, q, misc ? h('p', { class: 'callout warn' }, h('strong', null, 'Common misconception: '), misc) : null), nextBtn());
        e.currentTarget.blur?.(); after.querySelector('[data-next]')?.focus();
      } }, o)));
    } else if (q.type === 'match') {
      const rights = shuffle(q.pairs.map((p) => p[1]));
      const choice = q.pairs.map(() => '');
      body = h('div', { class: 'gym-match' }, q.pairs.map(([left], i) => h('div', { class: 'gym-match-row' }, h('label', { for: `gm-${q.id}-${i}` }, left),
        h('select', { id: `gm-${q.id}-${i}`, onChange: (e) => { choice[i] = e.target.value; } }, h('option', { value: '' }, 'Choose…'), rights.map((r) => h('option', { value: r }, r))))),
      h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: () => {
        if (st.answered) return;
        if (choice.some((c) => !c)) { mount(after, h('p', { class: 'muted' }, 'Match every item first.')); return; }
        st.answered = true;
        const okEach = q.pairs.map((p, i) => choice[i] === p[1]);
        const ok = okEach.every(Boolean);
        record(q, ok);
        body.querySelectorAll('select, button').forEach((x) => { x.disabled = true; });
        mount(after, result(ok, q, feedbackOn() && !ok ? h('ul', null, q.pairs.map((p, i) => h('li', { class: okEach[i] ? 'ok' : 'bad' }, `${okEach[i] ? '✓' : '✗'} ${p[0]} → ${p[1]}`))) : null), nextBtn());
      } }, 'Check matches')));
    } else if (q.type === 'sequence') {
      let order = shuffle(q.items.map((_, i) => i));
      if (order.every((v, i) => v === i) && order.length > 1) order = [order[1], order[0], ...order.slice(2)];
      const list = h('ol', { class: 'gym-seq' });
      const drawList = (focusIdx) => {
        mount(list, order.map((it, pos) => h('li', null, h('span', null, q.items[it]),
          h('span', { class: 'gym-seq-btns' },
            h('button', { class: 'btn small ghost', disabled: pos === 0 || st.answered, 'aria-label': `Move "${q.items[it]}" up`, 'data-pos': pos, 'data-dir': 'up', onClick: () => { [order[pos - 1], order[pos]] = [order[pos], order[pos - 1]]; drawList([pos - 1, 'up']); } }, '▲'),
            h('button', { class: 'btn small ghost', disabled: pos === order.length - 1 || st.answered, 'aria-label': `Move "${q.items[it]}" down`, 'data-pos': pos, 'data-dir': 'down', onClick: () => { [order[pos + 1], order[pos]] = [order[pos], order[pos + 1]]; drawList([pos + 1, 'down']); } }, '▼')))));
        if (focusIdx) list.querySelector(`[data-pos="${focusIdx[0]}"][data-dir="${focusIdx[1]}"]:not([disabled])`)?.focus() || list.querySelector(`[data-pos="${focusIdx[0]}"]:not([disabled])`)?.focus();
      };
      drawList();
      body = h('div', null, h('p', { class: 'muted small' }, 'Use the arrows to put the steps in order, first at the top.'), list,
        h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: () => {
          if (st.answered) return;
          st.answered = true;
          const ok = order.every((v, i) => v === i);
          record(q, ok); drawList();
          mount(after, result(ok, q, feedbackOn() && !ok ? [h('p', null, 'Correct order:'), h('ol', null, q.items.map((x) => h('li', null, x)))] : null), nextBtn());
        } }, 'Check order')));
    } else if (q.type === 'short') {
      const ta = h('textarea', { rows: 5, 'aria-label': 'Your answer', placeholder: 'Write your answer in your own words…' });
      body = h('div', null, ta, h('p', { class: 'muted small' }, 'Short answers are not machine-marked. Compare yours with the model answer and the marking criteria, then assess yourself honestly.'),
        h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: () => {
          if (st.answered) return;
          if (ta.value.trim().length < 20) { mount(after, h('p', { class: 'muted' }, 'Write at least a sentence or two first.')); return; }
          st.answered = true; ta.readOnly = true;
          if (!feedbackOn()) { app.progress.shortAnswers = [...(app.progress.shortAnswers || []), { id: q.id, text: ta.value.trim(), at: Date.now() }].slice(-50); app.saveProgress(); mount(after, h('div', { class: 'callout' }, 'Answer saved on this device for lecturer review. Feedback is switched off for this activity.'), nextBtn()); return; }
          const checks = (q.rubric || []).map((r) => ({ r, on: false }));
          mount(after, h('div', { class: 'gym-short' },
            h('h3', null, 'Model answer'), h('p', null, q.modelAnswer),
            checks.length ? [h('h3', null, 'Tick each criterion your answer meets'), h('div', { class: 'tt-checks col' }, checks.map((c) => checkbox(c.r, false, (v) => { c.on = v; })))] : null,
            h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: (e) => {
              const n = checks.filter((c) => c.on).length;
              const ok = checks.length ? n >= Math.ceil(checks.length * 0.75) : true;
              record(q, ok);
              e.target.disabled = true;
              after.appendChild(h('p', { class: 'callout' }, `Self-assessment recorded: ${n} of ${checks.length} criteria. ${ok ? 'A strong answer.' : 'Revise the missing points and try a similar question later.'}`, q.explain ? h('br') : null, q.explain || ''));
              after.appendChild(nextBtn());
            } }, 'Record my self-assessment'))));
        } }, 'Compare with the model answer')));
    } else {
      body = h('p', { class: 'muted' }, 'Unsupported question type: ' + q.type);
    }
    mount(card, head(q), body, after, h('div', { class: 'row' }, h('button', { class: 'btn small ghost', onClick: nextQ }, 'Skip')));
    card.querySelector('.gym-prompt')?.focus({ preventScroll: true });
  }

  renderFilters(); renderSide(); nextQ();
}
export { TYPE_LABELS };
