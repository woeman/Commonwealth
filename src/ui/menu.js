// Main menu: a cinematic, full-viewport title screen built on the Art Pack 01 splash painting.
// Layers (back to front): painting on a slow "camera" (Ken Burns drift) with pointer parallax,
// sunbeam and cloud-shadow light layers, drifting motes on a canvas, scrims for legibility, then
// live HTML typography and navigation. Everything degrades: no art → painted-gradient fallback;
// reduced motion → a still frame.
import { h, store, prefersReducedMotion } from './dom.js';
import { app } from './app.js';
import { artImg, hasAsset } from '../assets/registry.js';
import { AUS_PATHS } from '../data/geo-australia.js';

export const VERSION = '0.3.1';

const TAGLINE = 'Every decision has a consequence. Every prosperity has a price.';

export function menuScreen(root) {
  const hasSave = store.keys('cw.save.').length > 0 || !!store.get('cw.autosave', null);
  const auto = store.get('cw.autosave', null);
  const reduced = prefersReducedMotion(app.settings);
  let leaving = false;
  // Leaving the menu: the next screen mounts immediately underneath while the painting pushes in
  // and dissolves above it (a detached copy of the menu, removed when the transition ends).
  const leave = (fn) => () => {
    if (leaving) return;
    leaving = true;
    if (!reduced) {
      document.body.appendChild(menu);
      menu.classList.add('cw-exit');
      menu.setAttribute('aria-hidden', 'true');
      setTimeout(() => menu.remove(), 900);
    }
    fn();
  };
  const MAIN = [
    auto ? { id: 'continue', title: 'Continue', kicker: auto.kind === 'command' ? 'Resume your government' : 'Resume', text: auto.name ? `Return to “${auto.name}” where you left it.` : 'Return to your most recent game.', go: () => app.go(auto.kind === 'command' ? 'command' : 'saves'), lead: true } : null,
    { id: 'foundations', title: 'Foundations', kicker: 'Level I · Learn', text: 'Learn how an economy works: guided missions, clear policy instruments, consequences you can see and explain.', go: () => app.go('campaign') },
    { id: 'policymaker', title: 'Policymaker', kicker: 'Level II · Govern', text: 'Take office over an interconnected Australian economy: budgets, housing, trade, migration and an independent Reserve Bank.', go: () => app.go('setup', { profile: 'policymaker' }) },
    { id: 'commonwealth', title: 'Commonwealth', kicker: 'Level III · Rule', text: 'The full political economy: states, industries, households, banks, elections, the Senate and rival schools of thought.', go: () => app.go('setup', { profile: 'commonwealth' }) },
    { id: 'historical', title: 'Historical Scenarios', kicker: 'Rewrite history', text: 'Stylised Australian episodes, played with the institutions of their era.', go: () => app.go('historical') },
    { id: 'academy', title: 'Academy & Archives', kicker: 'Study · Teach · Experiment', text: 'The Economic Laboratory, Lecturer Studio, Practice Room and the Encyclopaedia.', sub: true },
  ].filter(Boolean);
  const ACADEMY = [
    { id: 'lab', title: 'Economic Laboratory', kicker: 'Experiments', text: 'Run controlled experiments from identical starting points and compare timelines.', go: () => app.go('lab') },
    { id: 'lecturer', title: 'Lecturer Studio', kicker: 'For teaching', text: 'Create, customise and export classroom activities that run offline in any LMS.', go: () => app.go('lecturer') },
    { id: 'practice', title: 'Practice Room', kicker: 'Active recall', text: 'Diagram construction, prediction drills and adaptive questions.', go: () => app.go('practice') },
    { id: 'encyclopaedia', title: 'Encyclopaedia', kicker: 'The archives', text: 'Glossary, institutions, schools of thought and the model’s own equations.', go: () => app.go('encyclopaedia') },
  ];
  const SYS = [
    { id: 'load', title: 'Load game', go: () => app.go('saves'), disabled: false },
    { id: 'settings', title: 'Settings', go: () => app.go('settings') },
  ];

  const desc = h('div', { class: 'cw-desc', 'aria-live': 'polite' });
  const describe = (it) => {
    desc.replaceChildren(h('span', { class: 'cw-desc-k' }, it.kicker || ''), h('span', { class: 'cw-desc-t' }, it.text || ''));
    desc.classList.add('on');
  };
  const item = (it, i, panel) => h('li', { style: '--i:' + i },
    h('button', {
      type: 'button', class: `cw-item menu-card mc-${it.id}` + (it.lead ? ' lead' : '') + (it.sub ? ' has-sub' : ''),
      'data-panel-item': panel, 'aria-describedby': 'cw-desc',
      onClick: it.sub ? () => showPanel('academy') : leave(it.go),
      onMouseenter: () => describe(it), onFocus: () => describe(it),
    },
    h('span', { class: 'cw-item-mark', 'aria-hidden': 'true' }, diamond()),
    h('span', { class: 'cw-item-title' }, it.title),
    it.sub ? h('span', { class: 'cw-item-more', 'aria-hidden': 'true' }, '›') : null));

  const mainList = h('ul', { class: 'cw-list', 'data-panel': 'main' }, MAIN.map((it, i) => item(it, i, 'main')));
  const academyList = h('ul', { class: 'cw-list', 'data-panel': 'academy', hidden: true },
    h('li', { class: 'cw-list-head' }, h('span', { class: 'kicker' }, 'The Academy & Archives')),
    ACADEMY.map((it, i) => item(it, i + 1, 'academy')),
    h('li', { style: '--i:' + (ACADEMY.length + 1) }, h('button', { type: 'button', class: 'cw-item cw-back', onClick: () => showPanel('main') }, h('span', { class: 'cw-item-mark', 'aria-hidden': 'true' }, '‹'), h('span', { class: 'cw-item-title' }, 'Back'))));
  const showPanel = (name) => {
    for (const l of [mainList, academyList]) {
      const on = l.dataset.panel === name;
      l.hidden = !on;
      l.classList.toggle('cw-enter', on);
    }
    desc.classList.remove('on');
    (name === 'main' ? mainList.querySelector('.mc-academy') : academyList.querySelector('button'))?.focus();
  };

  const splash = hasAsset('branding.splash') ? artImg('branding.splash', { class: 'cw-splash', alt: '' }) : null;
  const motes = h('canvas', { class: 'cw-motes', 'aria-hidden': 'true' });
  const menu = h('div', { class: 'cw-menu' + (splash ? '' : ' no-art') + (reduced ? ' still' : ''), 'data-art': '' },
    h('div', { class: 'cw-stage', 'aria-hidden': 'true' },
      h('div', { class: 'cw-par cw-par-art' }, h('div', { class: 'cw-cam' }, splash || fallbackArt())),
      h('div', { class: 'cw-par cw-par-light' }, h('div', { class: 'cw-rays' }), h('div', { class: 'cw-cloudshade' })),
      motes,
      h('div', { class: 'cw-scrim' }),
      h('div', { class: 'cw-grain' })),
    h('header', { class: 'cw-title cw-par cw-par-title' },
      h('div', { class: 'cw-fan', 'aria-hidden': 'true' }, fan()),
      h('h1', { class: 'cw-wordmark', 'data-autofocus': true },
        h('span', { class: 'c1' }, 'COMMONWEALTH'),
        h('span', { class: 'c2' }, h('span', { class: 'cw-rule', 'aria-hidden': 'true' }), h('span', null, 'THE DISMAL SCIENCE'), h('span', { class: 'cw-rule', 'aria-hidden': 'true' }))),
      h('p', { class: 'tagline cw-tagline' }, TAGLINE)),
    h('nav', { class: 'cw-nav', 'aria-label': 'Main menu' },
      mainList, academyList,
      h('div', { class: 'cw-sys' }, SYS.map((s) => h('button', { type: 'button', class: 'cw-sys-btn mc-' + s.id, disabled: s.id === 'load' ? false : null, onClick: leave(s.go) }, s.title)),
        h('span', { class: 'cw-sys-note' }, hasSave ? '' : 'No saved games yet')),
      Object.assign(desc, { id: 'cw-desc' })),
    h('footer', { class: 'cw-foot' },
      h('span', null, `v${VERSION}`), h('span', { class: 'cw-dot', 'aria-hidden': 'true' }, '◆'), h('span', null, 'Runs fully offline · no data leaves this device'),
      h('span', { class: 'cw-dot', 'aria-hidden': 'true' }, '◆'), h('span', null, 'Fictional economy, real economics')),
  );
  root.appendChild(menu);
  describe(MAIN[0]);

  // --- pointer parallax (restrained: a few pixels) and the mote field
  const stop = [];
  if (!reduced) {
    let tx = 0, ty = 0, cxp = 0, cyp = 0, raf = 0;
    const onMove = (e) => { tx = (e.clientX / innerWidth - 0.5) * 2; ty = (e.clientY / innerHeight - 0.5) * 2; };
    window.addEventListener('pointermove', onMove, { passive: true });
    const ctx = motes.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    const seed = mulberry(7);
    const parts = Array.from({ length: 46 }, () => ({ x: seed(), y: seed(), r: 0.6 + seed() * 1.8, v: 0.004 + seed() * 0.012, ph: seed() * 6.28, a: 0.25 + seed() * 0.5 }));
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = motes.clientWidth; H = motes.clientHeight; motes.width = W * dpr; motes.height = H * dpr; };
    size();
    const ro = new ResizeObserver(size); ro.observe(motes);
    let last = performance.now();
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden || !menu.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      cxp += (tx - cxp) * 0.04; cyp += (ty - cyp) * 0.04;
      menu.style.setProperty('--px', cxp.toFixed(4));
      menu.style.setProperty('--py', cyp.toFixed(4));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.y -= p.v * dt * 3; p.x += Math.sin(now / 4000 + p.ph) * 0.00025;
        if (p.y < -0.02) { p.y = 1.02; p.x = seed(); }
        // motes are brightest inside the sunbeam (upper right of the painting)
        const beam = Math.max(0, 1 - Math.hypot(p.x - 0.72, (p.y - 0.25) * 1.4) * 1.6);
        const a = p.a * (0.25 + 0.75 * beam) * (0.6 + 0.4 * Math.sin(now / 900 + p.ph));
        ctx.beginPath(); ctx.arc(p.x * W - cxp * 6, p.y * H - cyp * 4, p.r, 0, 6.283);
        ctx.fillStyle = `rgba(255, 236, 190, ${a.toFixed(3)})`; ctx.fill();
      }
    };
    raf = requestAnimationFrame(frame);
    stop.push(() => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('pointermove', onMove); });
  }
  const onKey = (e) => { if (e.key === 'Escape' && !academyList.hidden) showPanel('main'); };
  document.addEventListener('keydown', onKey);
  stop.push(() => document.removeEventListener('keydown', onKey));
  return () => stop.forEach((f) => f());
}

// Painted-gradient stand-in used when the splash artwork is unavailable.
function fallbackArt() {
  const svg = h('svg', { class: 'cw-fallback', viewBox: '-40 -30 1080 980', preserveAspectRatio: 'xMidYMid slice' });
  const g = h('g', { class: 'land' });
  for (const d of Object.values(AUS_PATHS)) g.appendChild(h('path', { d }));
  svg.appendChild(g);
  return svg;
}

function diamond() {
  return h('svg', { viewBox: '0 0 12 12', width: 12, height: 12 }, h('path', { d: 'M6 0.8 L11.2 6 L6 11.2 L0.8 6 Z', class: 'dm-o' }), h('path', { d: 'M6 3.4 L8.6 6 L6 8.6 L3.4 6 Z', class: 'dm-i' }));
}

// Art Deco sunburst fan that crowns the wordmark.
export function fan(w = 220) {
  const rays = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    const r1 = 14, r2 = i % 2 ? 46 : 58;
    rays.push(h('line', { x1: 110 + r1 * Math.cos(a), y1: 64 + r1 * Math.sin(a), x2: 110 + r2 * Math.cos(a), y2: 64 + r2 * Math.sin(a) }));
  }
  return h('svg', { viewBox: '0 0 220 70', width: w, height: w * 70 / 220, class: 'deco-fan' },
    h('path', { class: 'fan-arc', d: 'M40 64 A70 70 0 0 1 180 64' }),
    h('path', { class: 'fan-arc thin', d: 'M52 64 A58 58 0 0 1 168 64' }),
    ...rays,
    h('path', { class: 'fan-sun', d: 'M96 64 A14 14 0 0 1 124 64 Z' }),
    h('path', { class: 'fan-base', d: 'M0 64 H220' }),
    h('path', { class: 'fan-dia', d: 'M110 58 L116 64 L110 70 L104 64 Z' }));
}

export function crest() {
  return h('svg', { viewBox: '0 0 64 64', width: 64, height: 64 },
    h('circle', { cx: 32, cy: 32, r: 30, class: 'crest-ring' }),
    h('circle', { cx: 32, cy: 32, r: 24, class: 'crest-ring thin' }),
    h('path', { class: 'crest-star', d: starPath(32, 32, 14, 6.2, 7) }),
    h('path', { class: 'crest-line', d: 'M14 44 L24 36 L31 40 L40 27 L50 22' }),
  );
}
function starPath(cx, cy, r1, r2, n) {
  let d = '';
  for (let k = 0; k < n * 2; k++) { const a = -Math.PI / 2 + k * Math.PI / n; const r = k % 2 ? r2 : r1; d += (k ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(2) + ',' + (cy + r * Math.sin(a)).toFixed(2); }
  return d + 'Z';
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Kept for screens that still want the small cartographic motif.
export function mapMotif(cls = 'motif') {
  const svg = h('svg', { class: cls, viewBox: '-40 -30 1080 980', 'aria-hidden': 'true' });
  const g = h('g', { class: 'land' });
  for (const [id, d] of Object.entries(AUS_PATHS)) g.appendChild(h('path', { d, 'data-state': id }));
  svg.appendChild(g);
  return svg;
}
