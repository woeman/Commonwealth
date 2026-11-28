// Interactive AD–AS diagram drawn from the model's own equations.
// AD points come from adOutput(ctx, P); SRAS from srasPrice(ctx, gap); LRAS = potential output.
// The equilibrium dots are the solved market-clearing points, so the diagram is the simulation.

import { h } from './dom.js';
import { adOutput, srasPrice } from '../engine/model.js';

const W = 620, H = 430, M = { l: 70, r: 26, t: 22, b: 58 };
let clipN = 0;

function curvePoints(c, Pmin, Pmax, Ymin, Ymax) {
  const ad = [], sras = [];
  const n = 28;
  for (let i = 0; i <= n; i++) { const P = Pmin + (Pmax - Pmin) * i / n; ad.push([adOutput(c, P) * 4, P]); }
  for (let i = 0; i <= n; i++) { const Y = Ymin + (Ymax - Ymin) * i / n; sras.push([Y, srasPrice(c, (Y / 4 / c.Ystar - 1) * 100)]); }
  return { ad, sras, lras: c.Ystar * 4 };
}

/**
 * @param o { before:{c, sol}, after:{c, sol}, mode:'preview'|'outcome'|'single', animate, reduced,
 *            showLRAS, labels:{ad1, ad2}, title, note }
 */
export function adasDiagram(o) {
  const b = o.before, a = o.after || o.before;
  const Ys = [b.sol.Y * 4, a.sol.Y * 4];
  if (o.showLRAS) Ys.push(b.c.Ystar * 4, a.c.Ystar * 4);
  let Ylo = Math.min(...Ys), Yhi = Math.max(...Ys);
  const Ymid = (Ylo + Yhi) / 2;
  const spanY = Math.max((Yhi - Ylo) * 1.9, Ymid * 0.06);
  const Ymin = Ymid - spanY / 2, Ymax = Ymid + spanY / 2;
  const Ps = [b.sol.P, a.sol.P];
  const Pmid = (Math.min(...Ps) + Math.max(...Ps)) / 2;
  const spanP = Math.max((Math.max(...Ps) - Math.min(...Ps)) * 2.4, Pmid * 0.011);
  const Pmin = Pmid - spanP / 2, Pmax = Pmid + spanP / 2;
  const X = (y) => M.l + (W - M.l - M.r) * (y - Ymin) / (Ymax - Ymin);
  const Yp = (p) => M.t + (H - M.t - M.b) * (1 - (p - Pmin) / (Pmax - Pmin));
  const c1 = curvePoints(b.c, Pmin, Pmax, Ymin, Ymax);
  const c2 = curvePoints(a.c, Pmin, Pmax, Ymin, Ymax);
  const path = (pts) => 'M' + pts.map(([y, p]) => `${X(y).toFixed(1)},${Yp(p).toFixed(1)}`).join('L');

  const clipId = 'adclip' + (++clipN), arrowId = 'adarrow' + clipN;
  const svg = h('svg', { class: 'adas', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': describe(o) });
  svg.appendChild(h('defs', null,
    h('clipPath', { id: clipId }, h('rect', { x: M.l, y: M.t, width: W - M.l - M.r, height: H - M.t - M.b })),
    h('marker', { id: arrowId, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, h('path', { d: 'M0,0L10,5L0,10z', class: 'arrowhead' })),
  ));
  // axes
  svg.appendChild(h('rect', { x: M.l, y: M.t, width: W - M.l - M.r, height: H - M.t - M.b, class: 'plot-bg' }));
  svg.appendChild(h('line', { x1: M.l, y1: M.t - 6, x2: M.l, y2: H - M.b, class: 'axis' }));
  svg.appendChild(h('line', { x1: M.l, y1: H - M.b, x2: W - M.r + 6, y2: H - M.b, class: 'axis' }));
  svg.appendChild(h('text', { x: 16, y: (M.t + H - M.b) / 2, class: 'axis-title', transform: `rotate(-90 16 ${(M.t + H - M.b) / 2})`, 'text-anchor': 'middle' }, 'Price level (index)'));
  svg.appendChild(h('text', { x: (M.l + W - M.r) / 2, y: H - 12, class: 'axis-title', 'text-anchor': 'middle' }, 'Real GDP ($bn per year, 2026 prices)'));

  const g = h('g', { 'clip-path': `url(#${clipId})` });
  svg.appendChild(g);
  const shiftedAD = Math.abs(c2.ad[14][0] - c1.ad[14][0]) > spanY * 0.01;
  const shiftedSRAS = Math.abs(c2.sras[14][1] - c1.sras[14][1]) > spanP * 0.02;
  const shiftedLRAS = o.showLRAS && Math.abs(c2.lras - c1.lras) > spanY * 0.008;
  // LRAS
  if (o.showLRAS) {
    if (shiftedLRAS) g.appendChild(h('line', { x1: X(c1.lras), x2: X(c1.lras), y1: M.t, y2: H - M.b, class: 'lras ghost' }));
    g.appendChild(h('line', { x1: X(c2.lras), x2: X(c2.lras), y1: M.t, y2: H - M.b, class: 'lras', id: 'lras-line' }));
  }
  // ghost (original) curves
  if (shiftedAD) g.appendChild(h('path', { d: path(c1.ad), class: 'ad ghost' }));
  if (shiftedSRAS) g.appendChild(h('path', { d: path(c1.sras), class: 'sras ghost' }));
  // live curves (animated)
  const adPath = h('path', { d: path(c1.ad), class: 'ad' });
  const srasPath = h('path', { d: path(c1.sras), class: 'sras' });
  g.appendChild(srasPath); g.appendChild(adPath);
  // guides
  const guides = h('g', { class: 'guides' });
  svg.appendChild(guides);
  const e1 = h('circle', { cx: X(b.sol.Y * 4), cy: Yp(b.sol.P), r: 6, class: 'eq e1' });
  const e2 = h('circle', { cx: X(b.sol.Y * 4), cy: Yp(b.sol.P), r: 7, class: 'eq e2' });
  svg.appendChild(e1); svg.appendChild(e2);
  const labels = h('g', { class: 'curve-labels' });
  svg.appendChild(labels);

  const moved = Math.abs(a.sol.Y - b.sol.Y) / b.sol.Y > 1e-5 || Math.abs(a.sol.P - b.sol.P) / b.sol.P > 1e-6;
  const lerpPts = (p1, p2, k) => p1.map((pt, i) => [pt[0] + (p2[i][0] - pt[0]) * k, pt[1] + (p2[i][1] - pt[1]) * k]);
  const finish = () => {
    adPath.setAttribute('d', path(c2.ad)); srasPath.setAttribute('d', path(c2.sras));
    e2.setAttribute('cx', X(a.sol.Y * 4)); e2.setAttribute('cy', Yp(a.sol.P));
    drawGuides();
    drawLabels();
  };
  function drawGuides() {
    while (guides.firstChild) guides.removeChild(guides.firstChild);
    const pts = moved ? [[b.sol, '₁', 'e1'], [a.sol, '₂', 'e2']] : [[a.sol, '', 'e2']];
    for (const [s, sub, cls] of pts) {
      const x = X(s.Y * 4), y = Yp(s.P);
      guides.appendChild(h('line', { x1: M.l, x2: x, y1: y, y2: y, class: 'guide ' + cls }));
      guides.appendChild(h('line', { x1: x, x2: x, y1: y, y2: H - M.b, class: 'guide ' + cls }));
      guides.appendChild(h('text', { x: M.l - 6, y: y + 4, class: 'guide-label', 'text-anchor': 'end' }, `P${sub} ${s.P.toFixed(1)}`));
      guides.appendChild(h('text', { x, y: H - M.b + 16, class: 'guide-label', 'text-anchor': 'middle' }, `Y${sub}`));
      guides.appendChild(h('text', { x, y: H - M.b + 30, class: 'guide-value', 'text-anchor': 'middle' }, `$${Math.round(s.Y * 4).toLocaleString('en-AU')}bn`));
    }
    if (moved) {
      guides.appendChild(h('text', { x: X(b.sol.Y * 4) - 10, y: Yp(b.sol.P) - 10, class: 'eq-label', 'text-anchor': 'end' }, 'E₁'));
      guides.appendChild(h('text', { x: X(a.sol.Y * 4) + 10, y: Yp(a.sol.P) - 10, class: 'eq-label' }, 'E₂'));
    } else guides.appendChild(h('text', { x: X(a.sol.Y * 4) + 10, y: Yp(a.sol.P) - 10, class: 'eq-label' }, 'E'));
    // shift arrows
    if (shiftedAD) {
      const i = 20, y1 = c1.ad[i][1];
      guides.appendChild(h('line', { x1: X(c1.ad[i][0]), x2: X(c2.ad[i][0]) + (c2.ad[i][0] > c1.ad[i][0] ? -4 : 4), y1: Yp(y1), y2: Yp(y1), class: 'shift-arrow', 'marker-end': `url(#${arrowId})` }));
    }
    if (shiftedSRAS) {
      const i = 24;
      guides.appendChild(h('line', { x1: X(c1.sras[i][0]), x2: X(c1.sras[i][0]), y1: Yp(c1.sras[i][1]), y2: Yp(c2.sras[i][1]) + (c2.sras[i][1] > c1.sras[i][1] ? 4 : -4), class: 'shift-arrow sras-arrow', 'marker-end': `url(#${arrowId})` }));
    }
    if (shiftedLRAS) {
      const yy = M.t + 30;
      guides.appendChild(h('line', { x1: X(c1.lras), x2: X(c2.lras) + (c2.lras > c1.lras ? -4 : 4), y1: yy, y2: yy, class: 'shift-arrow lras-arrow', 'marker-end': `url(#${arrowId})` }));
    }
  }
  function drawLabels() {
    while (labels.firstChild) labels.removeChild(labels.firstChild);
    const lab = (pts, text, cls, end = true) => {
      // place label at the last point inside the plot
      const inside = pts.filter(([y, p]) => y >= Ymin && y <= Ymax && p >= Pmin && p <= Pmax);
      const pt = end ? inside[inside.length - 1] : inside[0];
      if (!pt) return;
      labels.appendChild(h('text', { x: Math.min(W - M.r - 4, X(pt[0]) + 6), y: Math.max(M.t + 12, Math.min(H - M.b - 4, Yp(pt[1]) + (cls === 'ad' ? -6 : 14))), class: 'curve-label ' + cls, 'text-anchor': X(pt[0]) > W - 90 ? 'end' : 'start' }, text));
    };
    const adl = o.labels || {};
    if (shiftedAD) { lab(c1.ad, adl.ad1 || 'AD₁', 'ad ghost'); lab(c2.ad, adl.ad2 || 'AD₂', 'ad'); } else lab(c2.ad, 'AD', 'ad');
    if (shiftedSRAS) { lab(c1.sras, 'SRAS₁', 'sras ghost'); lab(c2.sras, 'SRAS₂', 'sras'); } else lab(c2.sras, 'SRAS', 'sras');
    if (o.showLRAS) {
      labels.appendChild(h('text', { x: X(c2.lras) + 5, y: M.t + 14, class: 'curve-label lras' }, shiftedLRAS ? 'LRAS₂' : 'LRAS'));
      if (shiftedLRAS) labels.appendChild(h('text', { x: X(c1.lras) - 5, y: M.t + 14, class: 'curve-label lras ghost', 'text-anchor': 'end' }, 'LRAS₁'));
    }
  }
  function play() {
    if (!moved || o.reduced || o.animate === false) { finish(); return; }
    while (guides.firstChild) guides.removeChild(guides.firstChild);
    while (labels.firstChild) labels.removeChild(labels.firstChild);
    const t0 = performance.now(), dur = 1300;
    e1.setAttribute('cx', X(b.sol.Y * 4)); e1.setAttribute('cy', Yp(b.sol.P));
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      adPath.setAttribute('d', path(lerpPts(c1.ad, c2.ad, e)));
      srasPath.setAttribute('d', path(lerpPts(c1.sras, c2.sras, e)));
      e2.setAttribute('cx', X((b.sol.Y + (a.sol.Y - b.sol.Y) * e) * 4));
      e2.setAttribute('cy', Yp(b.sol.P + (a.sol.P - b.sol.P) * e));
      if (k < 1) requestAnimationFrame(tick); else finish();
    };
    requestAnimationFrame(tick);
  }
  if (!moved) e1.style.display = 'none';
  setTimeout(play, 60);
  const wrap = h('figure', { class: 'adas-wrap' }, o.title ? h('figcaption', null, o.title) : null, svg);
  wrap.replay = play;
  wrap.scales = { X, Yp, Ymin, Ymax, Pmin, Pmax, W, H, M };
  return wrap;
}

function describe(o) {
  const b = o.before.sol, a = (o.after || o.before).sol;
  const dy = (a.Y / b.Y - 1) * 100, dp = (a.P / b.P - 1) * 100;
  return `Aggregate demand and aggregate supply diagram. Real GDP ${dy >= 0 ? 'rises' : 'falls'} ${Math.abs(dy).toFixed(2)} per cent and the price level ${dp >= 0 ? 'rises' : 'falls'} ${Math.abs(dp).toFixed(2)} per cent between equilibrium 1 and equilibrium 2.`;
}

/** Decompose what moved between two contexts at a common price level. */
export function decomposeShift(before, after) {
  const P = before.sol.P;
  const adBefore = adOutput(before.c, P), adAfter = adOutput(after.c, P);
  const srasBefore = srasPrice(before.c, (before.sol.Y / before.c.Ystar - 1) * 100);
  const srasAfter = srasPrice(after.c, (before.sol.Y / after.c.Ystar - 1) * 100);
  return {
    adShift: (adAfter - adBefore) * 4,          // $bn/yr at constant price level
    adShiftPct: (adAfter / adBefore - 1) * 100,
    srasShiftPct: (srasAfter / srasBefore - 1) * 100,
    lrasShift: (after.c.Ystar - before.c.Ystar) * 4,
    lrasShiftPct: (after.c.Ystar / before.c.Ystar - 1) * 100,
    dY: (after.sol.Y - before.sol.Y) * 4, dYPct: (after.sol.Y / before.sol.Y - 1) * 100,
    dP: after.sol.P - before.sol.P, dPPct: (after.sol.P / before.sol.P - 1) * 100,
  };
}
