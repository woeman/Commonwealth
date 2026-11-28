// Diagram construction practice (spec §7): the student builds the AD–AS shift themselves.
// This is a stylised practice diagram (straight lines with conventional slopes), not the simulation's.
import { h, mount } from '../dom.js';
import { shuffle } from './common.js';

export const PROMPTS = [
  { id: 'rba-cut', text: 'The RBA lowers the cash rate.', curve: 'AD', dir: 'right', concept: 'monetary-expansion', why: 'Lower borrowing costs raise consumption and investment, which are components of AD. AD shifts right.' },
  { id: 'rba-hike', text: 'The RBA raises the cash rate to fight inflation.', curve: 'AD', dir: 'left', concept: 'monetary-contraction', why: 'Higher borrowing costs reduce consumption and investment. AD shifts left.' },
  { id: 'g-up', text: 'The Federal Government increases its purchases of goods and services.', curve: 'AD', dir: 'right', concept: 'fiscal-expansion', why: 'Government purchases (G) are a component of AD, so AD shifts right.' },
  { id: 'g-down', text: 'The government cuts its spending to reduce the budget deficit.', curve: 'AD', dir: 'left', concept: 'fiscal-contraction', why: 'Lower G reduces spending at every price level. AD shifts left.' },
  { id: 'tax-cut', text: 'Personal income taxes are cut across the board.', curve: 'AD', dir: 'right', concept: 'fiscal-expansion', why: 'Higher disposable income raises consumption, so AD shifts right.' },
  { id: 'conf-up', text: 'Consumer confidence surges and households save less.', curve: 'AD', dir: 'right', concept: 'ad-shift', why: 'More consumption at every price level shifts AD right.' },
  { id: 'inv-down', text: 'Business confidence collapses and firms postpone investment.', curve: 'AD', dir: 'left', concept: 'ad-shift', why: 'Investment (I) is part of AD. Less investment shifts AD left.' },
  { id: 'world-rec', text: 'A global recession reduces demand for Australian exports.', curve: 'AD', dir: 'left', concept: 'open-economy', why: 'Exports (X) are part of AD. Lower exports shift AD left.' },
  { id: 'asia-boom', text: 'Strong growth in Asia raises demand for Australian education and tourism.', curve: 'AD', dir: 'right', concept: 'open-economy', why: 'Higher service exports raise AD: it shifts right.' },
  { id: 'oil-up', text: 'World oil prices surge, raising transport and production costs.', curve: 'SRAS', dir: 'left', concept: 'sras-shift', why: 'Higher production costs mean firms supply less at each price level. SRAS shifts left (up). This is cost-push inflation.' },
  { id: 'wages-up', text: 'Nominal wages rise sharply across the economy, faster than productivity.', curve: 'SRAS', dir: 'left', concept: 'sras-shift', why: 'Higher unit labour costs shift SRAS left (up).' },
  { id: 'floods', text: 'Severe floods temporarily disrupt supply chains and farm output.', curve: 'SRAS', dir: 'left', concept: 'sras-shift', why: 'A temporary supply disruption raises costs and reduces output at each price level: SRAS shifts left. Productive capacity (LRAS) is not permanently reduced.' },
  { id: 'oil-down', text: 'Energy and oil prices fall sharply.', curve: 'SRAS', dir: 'right', concept: 'sras-shift', why: 'Lower input costs let firms supply more at each price level. SRAS shifts right (down).' },
  { id: 'exp-down', text: 'Expected inflation falls, so wage and price setters ask for smaller increases.', curve: 'SRAS', dir: 'right', concept: 'expectations', why: 'Lower expected inflation slows cost growth. SRAS shifts right (down).' },
  { id: 'prod-up', text: 'New technology produces a lasting rise in labour productivity.', curve: 'LRAS', dir: 'right', concept: 'lras', why: 'Higher productivity raises productive capacity. LRAS shifts right, and SRAS shifts right with it.' },
  { id: 'skills', text: 'Years of investment in education and training raise workforce skills.', curve: 'LRAS', dir: 'right', concept: 'supply-side', why: 'More human capital raises potential output: LRAS (and SRAS) shift right.' },
  { id: 'migration', text: 'Higher skilled migration permanently enlarges the labour force.', curve: 'LRAS', dir: 'right', concept: 'lras', why: 'More labour raises potential output: LRAS shifts right. (Migrants also spend, shifting AD right, but here focus on capacity.)' },
  { id: 'ageing', text: 'Population ageing permanently shrinks the share of people of working age.', curve: 'LRAS', dir: 'left', concept: 'lras', why: 'Less labour reduces potential output. LRAS (and SRAS) shift left.' },
  { id: 'capital-loss', text: 'A permanent loss of productive capacity: a major industry closes and its capital is scrapped.', curve: 'LRAS', dir: 'left', concept: 'lras', why: 'Less capital reduces productive capacity. LRAS (and SRAS) shift left.' },
];

const W = 560, H = 420, L = 74, R = 536, T = 18, B = 350;
const XC = 300, YC = 186, A = 0.78, S = 0.62;
const AXIS_OPTS = ['Price level', 'Real GDP', 'Interest rate', 'Unemployment rate', 'Nominal GDP', 'Inflation rate'];
const LABEL_OPTS = ['AD₁', 'AD₂', 'SRAS₁', 'SRAS₂', 'LRAS₁', 'LRAS₂'];
const sub = { 1: '₁', 2: '₂' };

/** Equilibrium of AD (shift sA) and SRAS (shift sS) in SVG coordinates. */
export function intersect(sA, sS) {
  const x = XC + (A * sA + S * sS) / (A + S);
  return { x, y: YC + A * (x - XC - sA) };
}

/**
 * Mount the construction exercise into host.
 * @param opts { feedback: bool, hints: bool, onResult(prompt, score, total, correct) }
 */
export function constructionExercise(host, opts) {
  const order = shuffle(PROMPTS);
  let idx = 0, session = { done: 0, points: 0, max: 0 };
  let st;
  const reset = () => { st = { axisY: '', axisX: '', curve: null, shift: 0, point: null, labelOld: '', labelNew: '', price: '', gdp: '', checked: false, result: null, hint: false }; };
  reset();

  const wrap = h('div', { class: 'construct' });
  host.appendChild(wrap);

  function draw() {
    const p = order[idx];
    const sA = st.curve === 'AD' ? st.shift : 0;
    const sS = st.curve === 'SRAS' || st.curve === 'LRAS' ? st.shift : 0;
    const sL = st.curve === 'LRAS' ? st.shift : 0;
    const adPath = (s) => `M${L},${YC + A * (L - XC - s)}L${R},${YC + A * (R - XC - s)}`;
    const srasPath = (s) => `M${L},${YC - S * (L - XC - s)}L${R},${YC - S * (R - XC - s)}`;
    const lrasPath = (s) => `M${XC + s},${T}L${XC + s},${B}`;
    const svg = h('svg', { class: 'adas construct-svg', viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'Practice AD–AS diagram. Use the controls beside the diagram, or drag the new curve and click the new equilibrium.' });
    svg.appendChild(h('defs', null, h('clipPath', { id: 'cx-clip' }, h('rect', { x: L, y: T, width: R - L, height: B - T }))));
    const plot = h('rect', { x: L, y: T, width: R - L, height: B - T, class: 'plot-bg', tabindex: 0, role: 'application', 'aria-label': 'Plot area. Click to mark the new equilibrium, or use arrow keys to move the marker.' });
    svg.appendChild(plot);
    svg.appendChild(h('line', { x1: L, y1: T - 6, x2: L, y2: B, class: 'axis' }));
    svg.appendChild(h('line', { x1: L, y1: B, x2: R + 8, y2: B, class: 'axis' }));
    svg.appendChild(h('text', { x: 22, y: (T + B) / 2, class: 'axis-title' + (st.axisY ? '' : ' unset'), transform: `rotate(-90 22 ${(T + B) / 2})`, 'text-anchor': 'middle' }, st.axisY || 'Vertical axis: ?'));
    svg.appendChild(h('text', { x: (L + R) / 2, y: B + 34, class: 'axis-title' + (st.axisX ? '' : ' unset'), 'text-anchor': 'middle' }, st.axisX || 'Horizontal axis: ?'));
    const g = h('g', { 'clip-path': 'url(#cx-clip)' });
    svg.appendChild(g);
    const moving = st.curve && st.shift !== 0;
    // original curves (dashed ghosts for the one that moves)
    g.appendChild(h('path', { d: lrasPath(0), class: 'lras' + (st.curve === 'LRAS' && moving ? ' ghost' : '') }));
    g.appendChild(h('path', { d: srasPath(0), class: 'sras' + ((st.curve === 'SRAS' || st.curve === 'LRAS') && moving ? ' ghost' : '') }));
    g.appendChild(h('path', { d: adPath(0), class: 'ad' + (st.curve === 'AD' && moving ? ' ghost' : '') }));
    // initial equilibrium
    svg.appendChild(h('line', { x1: L, y1: YC, x2: XC, y2: YC, class: 'guide' }));
    svg.appendChild(h('line', { x1: XC, y1: YC, x2: XC, y2: B, class: 'guide' }));
    svg.appendChild(h('text', { x: L - 6, y: YC + 4, class: 'guide-label', 'text-anchor': 'end' }, 'P₁'));
    svg.appendChild(h('text', { x: XC, y: B + 14, class: 'guide-label', 'text-anchor': 'middle' }, 'Y₁'));
    svg.appendChild(h('circle', { cx: XC, cy: YC, r: 6, class: 'eq e1' }));
    svg.appendChild(h('text', { x: XC - 14, y: YC - 10, class: 'eq-label', 'text-anchor': 'end' }, 'E₁'));
    // labels for the original curves
    const lab = (x, y, text, cls) => svg.appendChild(h('text', { x, y, class: 'curve-label ' + cls }, text));
    const oldLabel = (c) => (st.curve === c && moving ? (st.labelOld || '?') : c === st.curve ? (st.labelOld || c) : c);
    lab(XC + 6, T + 14, st.curve === 'LRAS' ? oldLabel('LRAS') : 'LRAS', 'lras');
    lab(R - 64, YC - S * (R - 64 - XC) - 16, st.curve === 'SRAS' ? oldLabel('SRAS') : st.curve === 'LRAS' && moving ? 'SRAS₁' : 'SRAS', 'sras');
    lab(R - 50, YC + A * (R - 50 - XC) - 10, st.curve === 'AD' ? oldLabel('AD') : 'AD', 'ad');
    // the new (draggable) curve
    if (st.curve) {
      const handle = h('g', { class: 'cx-handle', tabindex: 0, role: 'slider', 'aria-label': `Shift ${st.curve}: use left and right arrow keys`, 'aria-valuemin': -150, 'aria-valuemax': 150, 'aria-valuenow': st.shift, 'aria-valuetext': st.shift === 0 ? 'not shifted' : `${Math.abs(st.shift)} units ${st.shift > 0 ? 'right' : 'left'}` });
      const d = st.curve === 'AD' ? adPath(sA) : st.curve === 'SRAS' ? srasPath(sS) : lrasPath(sL);
      handle.appendChild(h('path', { d, class: 'cx-hit' }));
      handle.appendChild(h('path', { d, class: (st.curve === 'AD' ? 'ad' : st.curve === 'SRAS' ? 'sras' : 'lras') + ' cx-new' }));
      if (st.curve === 'LRAS' && moving) handle.appendChild(h('path', { d: srasPath(sS), class: 'sras cx-new' }));
      g.appendChild(handle);
      if (moving) {
        const nx = st.curve === 'AD' ? R - 50 + sA * 0 : st.curve === 'SRAS' ? R - 58 : XC + sL + 6;
        const ny = st.curve === 'AD' ? YC + A * (nx - XC - sA) - 10 : st.curve === 'SRAS' ? YC - S * (nx - XC - sS) - 8 : T + 30;
        svg.appendChild(h('text', { x: Math.min(R - 40, Math.max(L + 4, nx)), y: Math.min(B - 6, Math.max(T + 12, ny)), class: 'curve-label new ' + st.curve.toLowerCase() }, st.labelNew || '?'));
        if (st.curve === 'LRAS') svg.appendChild(h('text', { x: R - 58, y: Math.min(B - 6, YC - S * (R - 58 - XC - sS) - 8), class: 'curve-label sras' }, 'SRAS₂'));
        // direction arrow
        const ay = st.curve === 'LRAS' ? T + 60 : YC + (st.curve === 'AD' ? 80 : -80);
        const ax0 = st.curve === 'AD' ? XC + 80 / A : st.curve === 'SRAS' ? XC + 80 / S : XC;
        svg.appendChild(h('line', { x1: ax0, y1: ay, x2: ax0 + st.shift * 0.85, y2: ay, class: 'shift-arrow', 'marker-end': 'url(#cx-arrow)' }));
      }
      // drag
      let drag = null;
      handle.addEventListener('pointerdown', (e) => { e.stopPropagation(); drag = { x0: e.clientX, s0: st.shift, k: W / svg.getBoundingClientRect().width }; handle.setPointerCapture(e.pointerId); });
      handle.addEventListener('pointermove', (e) => {
        if (!drag) return;
        drag.s = clamp(Math.round(drag.s0 + (e.clientX - drag.x0) * drag.k), -150, 150);
        handle.setAttribute('transform', `translate(${drag.s - drag.s0},0)`);
      });
      const end = () => { if (!drag) return; const s = drag.s ?? drag.s0; drag = null; if (s !== st.shift) { st.shift = s; st.checked = false; } draw(); wrap.querySelector('.cx-handle')?.focus(); };
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
      handle.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); nudge(e.key === 'ArrowLeft' ? -10 : 10); wrap.querySelector('.cx-handle')?.focus(); } });
    }
    svg.querySelector('defs').appendChild(h('marker', { id: 'cx-arrow', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, h('path', { d: 'M0,0L10,5L0,10z', class: 'arrowhead' })));
    // student's equilibrium marker
    if (st.point) {
      svg.appendChild(h('line', { x1: L, y1: st.point.y, x2: st.point.x, y2: st.point.y, class: 'guide' }));
      svg.appendChild(h('line', { x1: st.point.x, y1: st.point.y, x2: st.point.x, y2: B, class: 'guide' }));
      svg.appendChild(h('text', { x: L - 6, y: st.point.y + 4, class: 'guide-label', 'text-anchor': 'end' }, 'P₂'));
      svg.appendChild(h('text', { x: st.point.x, y: B + 14, class: 'guide-label', 'text-anchor': 'middle' }, 'Y₂'));
      svg.appendChild(h('circle', { cx: st.point.x, cy: st.point.y, r: 7, class: 'eq e2 cx-point' }));
      svg.appendChild(h('text', { x: st.point.x + 10, y: st.point.y - 10, class: 'eq-label' }, 'E₂'));
    }
    // model answer overlay after checking
    if (st.checked && opts.feedback && st.result?.target) {
      const t = st.result.target;
      svg.appendChild(h('circle', { cx: t.x, cy: t.y, r: 12, class: 'cx-target' }));
    }
    const toSvg = (e) => { const r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
    plot.addEventListener('click', (e) => { const p0 = toSvg(e); st.point = { x: clamp(p0.x, L, R), y: clamp(p0.y, T, B) }; st.checked = false; draw(); });
    g.addEventListener('click', (e) => { if (e.target.closest('.cx-handle')) return; const p0 = toSvg(e); st.point = { x: clamp(p0.x, L, R), y: clamp(p0.y, T, B) }; st.checked = false; draw(); });
    plot.addEventListener('keydown', (e) => {
      const m = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
      if (!m) return;
      e.preventDefault();
      const p0 = st.point || { x: XC, y: YC };
      st.point = { x: clamp(p0.x + m[0], L, R), y: clamp(p0.y + m[1], T, B) }; st.checked = false; draw(); wrap.querySelector('.plot-bg')?.focus();
    });

    // ---------- controls ----------
    const sel = (label, value, options, onChange) => {
      const id = 'cx-' + label.replace(/\W+/g, '-').toLowerCase();
      return h('div', { class: 'tt-field' }, h('label', { for: id }, label), h('select', { id, onChange: (e) => { onChange(e.target.value); st.checked = false; draw(); } }, h('option', { value: '' }, 'Choose…'), options.map((o) => h('option', { value: o, selected: o === value }, o))));
    };
    const step = (n, title, ...kids) => h('fieldset', { class: 'cx-step' }, h('legend', null, h('span', { class: 'cx-n' }, n), title), ...kids);
    const res = st.checked ? st.result : null;
    const mark = (k) => (res && opts.feedback ? h('span', { class: 'cx-mark ' + (res.items[k] ? 'ok' : 'bad'), 'aria-label': res.items[k] ? 'correct' : 'incorrect' }, res.items[k] ? '✓' : '✗') : null);
    const controls = h('div', { class: 'cx-controls' },
      step(1, 'Label the axes', h('div', { class: 'two' }, sel('Vertical axis', st.axisY, AXIS_OPTS, (v) => { st.axisY = v; }), sel('Horizontal axis', st.axisX, AXIS_OPTS, (v) => { st.axisX = v; })), mark('axes')),
      step(2, 'Which curve shifts?', h('div', { class: 'row wrap', role: 'radiogroup', 'aria-label': 'Curve that shifts' }, ['AD', 'SRAS', 'LRAS'].map((c) => h('button', { class: 'btn small' + (st.curve === c ? ' primary' : ''), role: 'radio', 'aria-checked': String(st.curve === c), onClick: () => { st.curve = c; st.shift = 0; st.point = null; st.labelOld = ''; st.labelNew = ''; st.checked = false; draw(); } }, c))), mark('curve')),
      step(3, 'Shift it', h('p', { class: 'muted small' }, 'Drag the solid curve, focus it and use the arrow keys, or use these buttons.'),
        h('div', { class: 'row wrap' }, h('button', { class: 'btn small', disabled: !st.curve, onClick: () => nudge(-20) }, '◀ Shift left'), h('button', { class: 'btn small', disabled: !st.curve, onClick: () => nudge(20) }, 'Shift right ▶'), h('button', { class: 'btn small ghost', disabled: !st.curve || !st.shift, onClick: () => { st.shift = 0; draw(); } }, 'Undo shift')), mark('dir')),
      step(4, 'Mark the new equilibrium', h('p', { class: 'muted small' }, 'Click where the new curves intersect, or focus the plot area and use the arrow keys.'), mark('eq')),
      step(5, 'Label the curves', h('div', { class: 'two' }, sel('Original (dashed) curve', st.labelOld, LABEL_OPTS, (v) => { st.labelOld = v; }), sel('New (solid) curve', st.labelNew, LABEL_OPTS, (v) => { st.labelNew = v; })), mark('labels')),
      step(6, 'What happens in the short run?', h('div', { class: 'two' }, sel('Price level', st.price, ['rises', 'falls', 'stays the same'], (v) => { st.price = v; }), sel('Real GDP', st.gdp, ['rises', 'falls', 'stays the same'], (v) => { st.gdp = v; })), mark('pY')),
    );
    const fb = res ? (opts.feedback ? feedbackBox(p, res) : h('p', { class: 'callout' }, 'Response recorded. Feedback is switched off for this exercise.')) : null;
    mount(wrap,
      h('div', { class: 'cx-head' }, h('p', { class: 'kicker' }, `Prompt ${idx + 1} of ${order.length}${session.done ? ` · session ${session.points}/${session.max}` : ''}`), h('h2', { class: 'cx-prompt' }, p.text),
        opts.hints ? h('button', { class: 'btn small ghost', onClick: () => { st.hint = !st.hint; draw(); } }, st.hint ? 'Hide hint' : 'Hint') : null,
        st.hint ? h('p', { class: 'callout' }, 'Ask yourself: does this change spending (AD), production costs or expectations (SRAS), or the economy\'s productive capacity (LRAS)? A change in the price level itself only moves along a curve.') : null),
      h('div', { class: 'cx-grid' }, h('figure', { class: 'cx-fig' }, svg), controls),
      fb,
      h('div', { class: 'row wrap end' },
        h('button', { class: 'btn primary', onClick: check }, st.checked ? 'Check again' : 'Check my diagram'),
        st.checked && opts.feedback ? h('button', { class: 'btn ghost', onClick: showModel }, 'Show the model diagram') : null,
        h('button', { class: 'btn', onClick: next }, 'Next prompt ▸')));
  }

  function nudge(d) { if (!st.curve) return; st.shift = clamp(st.shift + d, -150, 150); st.checked = false; draw(); }
  function evaluate() {
    const p = order[idx];
    const sA = st.curve === 'AD' ? st.shift : 0, sS = st.curve === 'SRAS' || st.curve === 'LRAS' ? st.shift : 0;
    const target = intersect(sA, sS);
    const alt = st.curve === 'LRAS' ? { x: XC + st.shift, y: YC + A * st.shift } : null;
    const near = (q) => st.point && Math.hypot(st.point.x - q.x, st.point.y - q.y) <= 24;
    const priceUp = (p.curve === 'AD' && p.dir === 'right') || (p.curve !== 'AD' && p.dir === 'left');
    const items = {
      axes: st.axisY === 'Price level' && st.axisX === 'Real GDP',
      curve: st.curve === p.curve,
      dir: st.curve === p.curve && (p.dir === 'right' ? st.shift >= 15 : st.shift <= -15),
      eq: !!st.shift && (near(target) || (alt && near(alt))),
      labels: st.labelOld === p.curve + sub[1] && st.labelNew === p.curve + sub[2],
      pY: st.price === (priceUp ? 'rises' : 'falls') && st.gdp === (p.dir === 'right' ? 'rises' : 'falls'),
    };
    return { items, target, priceUp, score: Object.values(items).filter(Boolean).length, total: Object.keys(items).length, longRun: alt && near(alt) && !near(target) };
  }
  function check() {
    const first = !st.checked && !st.result;
    st.result = evaluate(); st.checked = true;
    if (first) { session.done++; session.points += st.result.score; session.max += st.result.total; opts.onResult?.(order[idx], st.result.score, st.result.total, st.result.items); }
    draw();
  }
  function showModel() {
    const p = order[idx];
    st.curve = p.curve; st.shift = p.dir === 'right' ? 70 : -70; st.axisY = 'Price level'; st.axisX = 'Real GDP';
    st.labelOld = p.curve + sub[1]; st.labelNew = p.curve + sub[2];
    const r = evaluate();
    st.point = r.target; st.price = r.priceUp ? 'rises' : 'falls'; st.gdp = p.dir === 'right' ? 'rises' : 'falls';
    st.result = evaluate(); st.checked = true; draw();
  }
  function next() { idx = (idx + 1) % order.length; reset(); draw(); wrap.querySelector('.cx-prompt')?.focus?.(); }
  draw();
  return { get session() { return session; } };
}

function feedbackBox(p, res) {
  const it = res.items;
  const line = (ok, good, bad) => h('li', { class: ok ? 'ok' : 'bad' }, ok ? '✓ ' : '✗ ', ok ? good : bad);
  return h('div', { class: 'cx-feedback ' + (res.score === res.total ? 'all' : ''), 'aria-live': 'polite' },
    h('p', { class: 'score' }, `${res.score} of ${res.total} correct`),
    h('ul', null,
      line(it.axes, 'Axes: price level (vertical) and real GDP (horizontal).', 'Axes: the AD–AS diagram has the price level on the vertical axis and real GDP on the horizontal axis.'),
      line(it.curve, `${p.curve} is the curve that shifts.`, `The curve that shifts is ${p.curve}.`),
      line(it.dir, `It shifts ${p.dir}.`, `${p.curve} should shift ${p.dir}${p.curve === 'SRAS' ? (p.dir === 'left' ? ' (up)' : ' (down)') : ''}.`),
      line(it.eq, res.longRun ? 'You marked the long-run position on the new LRAS. The short-run equilibrium is where AD meets the new SRAS.' : 'Your new equilibrium is where the curves intersect.', 'The new equilibrium is where AD and SRAS intersect after the shift (circled).'),
      line(it.labels, 'Curves labelled correctly.', `Label the original curve ${p.curve}₁ and the new curve ${p.curve}₂.`),
      line(it.pY, 'Price level and real GDP correct.', `In the short run the price level ${res.priceUp ? 'rises' : 'falls'} and real GDP ${p.dir === 'right' ? 'rises' : 'falls'}.`)),
    h('p', null, h('strong', null, 'Why: '), p.why),
    p.curve === 'SRAS' && !it.curve && it.curve !== undefined ? h('p', { class: 'callout warn' }, 'Misconception check: cost changes shift supply (SRAS). Demand policies and confidence shift AD.') : null,
    p.curve === 'AD' && !it.curve ? h('p', { class: 'callout warn' }, 'Misconception check: this changes spending, so it shifts AD. Monetary and fiscal policy work mainly through demand in the short run, not through SRAS.') : null,
    p.curve === 'LRAS' && !it.curve ? h('p', { class: 'callout warn' }, 'Misconception check: lasting changes in labour, capital, skills or technology change productive capacity, so LRAS shifts (SRAS moves with it).') : null);
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
