// Foundations: animated economic stories.
//
//   const story = storyView({ chains, evidence, mode, level, settings, onShowGraph, autoplay });
//   parent.appendChild(story.el); story.play(); story.stepTo(2); story.destroy();
//
// A small illustrated town (households, shops, a business and building site, a bank, the Reserve
// Bank, the government and a port) shows one transmission-chain step at a time. The flows between
// participants are scaled and signed by the simulation's own preview (see script.js), so a student
// can watch a policy travel through the economy before examining the AD–AS diagram.
//
// Options
//   chains | chain   one or more CHAINS entries (the student can switch between several)
//   evidence         { b, a, comps } as in the Foundations view(), or pass { sim, pv } instead
//   mode             'preview' (a staged decision: "the model projects") or 'outcome' (it happened)
//   level            'plain' | 'university' | 'advanced'
//   settings         app.settings (visual quality and reduced motion via visualPrefs)
//   onShowGraph      called by the "Show the AD–AS graph" button (always visible)
//   autoplay         start playing at once (ignored for still frames)
//   heading          optional kicker text
// Returns { el, play, pause, toggle, stepTo, next, prev, replay, destroy, get index }.
//
// Reduced motion or the Static quality preset give still illustrated frames with the flows drawn as
// arrows; every control still works. Animation pauses while the page is hidden. Without a canvas
// the story falls back to text.

import { h, mount } from '../dom.js';
import { visualPrefs } from '../living/world/quality.js';
import { storyScript, evidenceFromPreview, ACTORS } from './script.js';
import { W, H, PLACES, drawTown, drawFocus, drawFlow, drawProps, drawAmbient } from './town.js';

const STEP_MS = 4200;   // time on each step while playing
const REVEAL_S = 1.1;   // seconds for a step's flows to draw in

export function storyView(opts = {}) {
  const chains = (opts.chains || (opts.chain ? [opts.chain] : [])).filter(Boolean);
  const evidence = opts.evidence !== undefined ? opts.evidence : evidenceFromPreview(opts.sim, opts.pv);
  const mode = opts.mode === 'outcome' ? 'outcome' : 'preview';
  const level = opts.level || 'plain';
  const prefs = visualPrefs(opts.settings);
  const still = prefs.still;
  const st = { ci: 0, i: 0, playing: false, timer: null, raf: 0, t0: 0, stepAt: 0, dead: false, hiddenPause: false };
  let script = chains.length ? storyScript(chains[0], evidence, { level, mode }) : null;

  // ---------- DOM ----------
  const el = h('section', { class: 'story' + (still ? ' story-still' : ''), 'aria-roledescription': 'animated story', 'aria-label': 'Animated story' });
  if (!script || !script.frames.length) {
    el.classList.add('story-empty');
    el.appendChild(h('p', { class: 'muted' }, 'There is no story for this decision.'));
    return { el, play() {}, pause() {}, toggle() {}, stepTo() {}, next() {}, prev() {}, replay() {}, destroy() {}, get index() { return 0; } };
  }
  const titleEl = h('h3', { class: 'story-title' });
  const chainTabs = h('div', { class: 'story-chains', role: 'group', 'aria-label': 'Choose a chain' });
  const canvas = h('canvas', { class: 'story-canvas', width: W, height: H, 'aria-hidden': 'true' });
  const overlay = h('div', { class: 'story-overlay', 'aria-hidden': 'true' });
  const fallback = h('div', { class: 'story-fallback' });
  const describe = h('p', { class: 'sr-only story-describe' });
  const stage = h('div', { class: 'story-stage', tabindex: '0', role: 'img', 'aria-label': 'Illustrated town. Use the left and right arrow keys to move between steps.' }, canvas, overlay, fallback);
  const stepList = h('ol', { class: 'story-steps', 'aria-label': 'Steps' });
  const caption = h('div', { class: 'story-caption', 'aria-live': 'polite' });
  const btn = (cls, label, onClick, extra = {}) => h('button', { type: 'button', class: 'btn small ' + cls, onClick, ...extra }, label);
  const prevBtn = btn('ghost story-prev', '◂ Previous', () => { pause(); prev(); }, { 'aria-label': 'Previous step' });
  const playBtn = btn('story-play', '▶ Play', () => toggle());
  const nextBtn = btn('ghost story-next', 'Next ▸', () => { pause(); next(); }, { 'aria-label': 'Next step' });
  const replayBtn = btn('ghost story-replay', '↻ Replay', () => replay());
  const graphBtn = btn('gold story-graph', 'Show the AD–AS graph', () => { pause(); opts.onShowGraph?.(); }, { 'aria-label': 'Show the AD–AS graph' });
  const controls = h('div', { class: 'story-controls', role: 'group', 'aria-label': 'Story controls' }, prevBtn, playBtn, nextBtn, replayBtn, h('span', { class: 'story-spacer' }), graphBtn);
  const foot = h('p', { class: 'story-foot muted small' });
  el.append(
    h('header', { class: 'story-head' }, h('span', { class: 'kicker' }, opts.heading || 'Watch it happen'), titleEl, chainTabs),
    h('div', { class: 'story-body' }, h('figure', { class: 'story-fig' }, stage, describe), h('div', { class: 'story-side' }, caption, stepList)),
    controls, foot);

  let ctx = null;
  try { ctx = canvas.getContext && canvas.getContext('2d'); } catch { ctx = null; }
  if (!ctx) el.classList.add('story-nocanvas');

  // ---------- caches (the still town and one focus layer per step) ----------
  let scale = 1, bg = null;
  const focusCache = new Map();
  const mk = () => { const c = document.createElement('canvas'); c.width = Math.round(W * scale); c.height = Math.round(H * scale); return c; };
  function sizeCanvas() {
    if (!ctx) return;
    const cssW = canvas.clientWidth || W;
    const dpr = Math.min(prefs.dprMax || 1.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const s = Math.max(0.5, Math.min(2.5, (cssW * dpr) / W));
    if (bg && Math.abs(s - scale) < 0.02) return;
    scale = s;
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    bg = mk(); const b = bg.getContext('2d'); b.scale(scale, scale); drawTown(b);
    focusCache.clear();
  }
  function focusLayer(frame) {
    const key = frame.focus.join(',');
    if (!focusCache.has(key)) { const c = mk(); const x = c.getContext('2d'); x.scale(scale, scale); drawFocus(x, frame.focus); focusCache.set(key, c); }
    return focusCache.get(key);
  }

  // ---------- drawing ----------
  function draw(now) {
    if (!ctx || !bg) return;
    const frame = script.frames[st.i];
    const t = still ? 0 : (now - st.t0) / 1000;
    const reveal = still ? 1 : Math.min(1, (now - st.stepAt) / 1000 / REVEAL_S);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const shipProp = frame.props.some((p) => p.id === 'ship');
    if (!shipProp) drawAmbient(ctx, { t, still });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(focusLayer(frame), 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (!shipProp && frame.focus.includes('world')) drawAmbient(ctx, { t, still });
    for (const g of frame.ghosts) drawFlow(ctx, g, { ghost: true });
    drawProps(ctx, frame.props, { t, still, reveal });
    for (const f of frame.flows) drawFlow(ctx, f, { t, reveal, still });
  }
  function loop(now) {
    st.raf = 0;
    if (st.dead) return;
    if (!el.isConnected) { if (now - st.t0 > 5000) destroy(); return; }
    draw(now);
    if (!still && !document.hidden) schedule();
  }
  let lastTick = 0;
  function schedule() {
    if (st.raf || st.dead || still) return;
    const fps = prefs.fps || 30;
    st.raf = requestAnimationFrame((now) => {
      if (now - lastTick < 1000 / fps - 2) { st.raf = 0; schedule(); return; }
      lastTick = now; loop(now);
    });
  }
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  // ---------- overlay labels (UI text, never painted into the art) ----------
  const pos = (x, y) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });
  function renderOverlay(frame) {
    const tagsBy = {};
    for (const tg of frame.tags) (tagsBy[tg.actor] ||= []).push(tg);
    // only the participants in this step are named, so the picture stays uncluttered
    const ids = Object.keys(PLACES).filter((id) => frame.focus.includes(id) || tagsBy[id]);
    mount(overlay, ids.map((id) => {
      const pl = PLACES[id], on = frame.focus.includes(id);
      const edge = (pl.below ? ' below' : '') + (pl.lx < 150 ? ' al' : pl.lx > W - 150 ? ' ar' : '');
      return h('div', { class: 'story-label' + (on ? ' on' : '') + edge, style: pos(pl.lx, pl.ly) },
        h('span', { class: 'story-name' }, ACTORS[id].short),
        (tagsBy[id] || []).map((tg) => h('span', { class: 'story-tag ' + (tg.theory ? 'theory' : tg.dir === 0 ? 'flat' : 'moved') }, h('b', null, tg.label), ' ', tg.value)));
    }));
    keepLabelsInside();
  }
  /** On a narrow stage a label near the edge (households, the RBA) would be cut off: nudge it inside. */
  function keepLabelsInside() {
    const o = overlay.getBoundingClientRect?.();
    if (!o || !o.width) return;
    for (const el of overlay.children) {
      el.style.marginLeft = '0px';
      const r = el.getBoundingClientRect();
      if (r.width >= o.width - 4) el.style.marginLeft = `${o.left + 2 - r.left}px`;
      else if (r.left < o.left + 2) el.style.marginLeft = `${o.left + 2 - r.left}px`;
      else if (r.right > o.right - 2) el.style.marginLeft = `${o.right - 2 - r.right}px`;
    }
  }
  function renderFallback(frame) {
    if (ctx) { fallback.hidden = true; return; }
    fallback.hidden = false;
    mount(fallback, h('p', null, frame.describe),
      frame.tags.length ? h('ul', null, frame.tags.map((tg) => h('li', null, `${ACTORS[tg.actor]?.label}: ${tg.label} ${tg.value}`))) : null);
  }

  // ---------- captions and steps ----------
  const whenWord = mode === 'outcome' ? 'What the model shows' : 'What the model projects';
  function renderText() {
    const frame = script.frames[st.i];
    titleEl.textContent = script.title;
    el.setAttribute('aria-label', `Animated story: ${script.title}`);
    mount(chainTabs, chains.length > 1 ? chains.map((c, k) => h('button', { type: 'button', class: 'btn ghost small story-chain' + (k === st.ci ? ' on' : ''), 'aria-pressed': String(k === st.ci), onClick: () => setChain(k) }, `Chain ${k + 1}`)) : null);
    mount(stepList, script.frames.map((f, k) => h('li', null, h('button', {
      type: 'button', class: 'story-step' + (k === st.i ? ' on' : '') + (k < st.i ? ' done' : ''), 'aria-current': k === st.i ? 'step' : null,
      onClick: () => { pause(); stepTo(k); },
    }, h('span', { class: 'story-n', 'aria-hidden': 'true' }, String(k + 1)), h('span', null, f.variable)))));
    mount(caption,
      h('p', { class: 'story-count muted small' }, `Step ${st.i + 1} of ${script.frames.length}`),
      h('h4', null, frame.variable),
      h('p', { class: 'story-expect' }, h('span', { class: 'story-k' }, 'What we expect'), frame.caption.expect),
      frame.caption.model
        ? h('p', { class: 'story-model' }, h('span', { class: 'story-k' }, whenWord), frame.caption.model, frame.caption.note ? h('span', { class: 'story-note' }, ' ' + frame.caption.note) : null)
        : h('p', { class: 'story-model theory' }, h('span', { class: 'story-k' }, whenWord), script.hasModel ? 'This step is about a change the model does not measure separately.' : 'Stage a policy to see the model\'s numbers. Until then the arrows show only what theory expects.'));
    describe.textContent = frame.describe;
    stage.setAttribute('aria-label', `Illustrated town, step ${st.i + 1} of ${script.frames.length}. ${frame.describe} Use the left and right arrow keys to move between steps.`);
    prevBtn.disabled = st.i === 0;
    nextBtn.disabled = st.i >= script.frames.length - 1;
    playBtn.textContent = st.playing ? '❚❚ Pause' : st.i >= script.frames.length - 1 ? '▶ Play again' : '▶ Play';
    playBtn.setAttribute('aria-pressed', String(st.playing));
    mount(foot, script.hasModel
      ? `Pictures are illustrations. The size of each flow follows the model's projection for ${mode === 'outcome' ? 'this quarter' : 'next quarter'}, compared with making no change. ${still ? 'Still frames (reduced motion or static quality).' : ''}`.trim()
      : 'Pictures are illustrations. Dashed arrows show what theory expects; the model\'s numbers appear once a policy is staged.');
    renderOverlay(frame);
    renderFallback(frame);
  }

  // ---------- control ----------
  function stepTo(k) {
    if (st.dead) return;
    st.i = Math.max(0, Math.min(script.frames.length - 1, k | 0));
    st.stepAt = now();
    renderText();
    if (still) draw(now()); else schedule();
  }
  const next = () => stepTo(st.i + 1);
  const prev = () => stepTo(st.i - 1);
  function tick() {
    clearTimeout(st.timer);
    if (!st.playing || st.dead) return;
    st.timer = setTimeout(() => {
      if (!st.playing || st.dead) return;
      if (document.hidden) { st.hiddenPause = true; return; }
      if (st.i >= script.frames.length - 1) { pause(); return; }
      next(); tick();
    }, STEP_MS / Math.max(0.25, Number(opts.settings?.speed) || 1));
  }
  function play() {
    if (st.dead) return;
    if (st.i >= script.frames.length - 1) stepTo(0);
    st.playing = true; renderText(); tick(); schedule();
  }
  function pause() { st.playing = false; clearTimeout(st.timer); if (!st.dead) renderText(); }
  function toggle() { if (st.playing) pause(); else play(); }
  function replay() { stepTo(0); play(); }
  function setChain(k) {
    pause();
    st.ci = k;
    script = storyScript(chains[k], evidence, { level, mode });
    stepTo(0);
  }
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); pause(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); pause(); prev(); }
    else if (e.key === 'Home') { e.preventDefault(); pause(); stepTo(0); }
    else if (e.key === 'End') { e.preventDefault(); pause(); stepTo(script.frames.length - 1); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); toggle(); }
  });
  const onVis = () => {
    if (document.hidden) { cancelAnimationFrame(st.raf); st.raf = 0; return; }
    if (st.hiddenPause) { st.hiddenPause = false; tick(); }
    schedule();
  };
  document.addEventListener('visibilitychange', onVis);
  let ro = null;
  if (ctx && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => { if (st.dead) return; sizeCanvas(); draw(now()); schedule(); keepLabelsInside(); });
    ro.observe(canvas);
  }
  function destroy() {
    if (st.dead) return;
    st.dead = true; st.playing = false;
    clearTimeout(st.timer); cancelAnimationFrame(st.raf);
    document.removeEventListener('visibilitychange', onVis);
    ro?.disconnect(); focusCache.clear(); bg = null;
  }

  // first paint
  st.t0 = now();
  sizeCanvas();
  stepTo(0);
  if (opts.autoplay && !still) play();
  return { el, play, pause, toggle, stepTo, next, prev, replay, destroy, get index() { return st.i; }, get chainIndex() { return st.ci; }, get still() { return still; } };
}
