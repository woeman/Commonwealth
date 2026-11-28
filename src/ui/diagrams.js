// Secondary diagrams, all drawn from the simulation's own history/context (never decorative).
import { h, fmt } from './dom.js';
import { lineChart, niceTicks } from './chart.js';
import { demandAt } from '../engine/sim.js';

const real = (sim) => sim.history.filter((r) => !r.synthetic || r.t >= -4);
const dl = (sim) => (t, long) => { const d = sim.dateOf(t); return long ? sim.dateLabel(t) : `Q${d.q} ${String(d.year).slice(2)}`; };

export function extraDiagram(kind, sim, opts = {}) {
  const hist = real(sim);
  const base = { history: hist, dateLabel: dl(sim), height: opts.height || 300, showSynthetic: true };
  switch (kind) {
    case 'cycle':
      return lineChart({ ...base, title: 'Real GDP and potential GDP ($bn a year, constant prices)', series: [{ key: 'realGDP', label: 'Real GDP', transform: (v, r) => v ?? r.Yreal * 4 }, { key: 'potentialGDP', label: 'Potential GDP (LRAS)', dash: '6 4', transform: (v, r) => v ?? r.Ystar * 4 }] });
    case 'unemployment':
      return lineChart({ ...base, title: 'Unemployment and the natural rate (%)', series: [{ key: 'unemployment', label: 'Unemployment rate' }, { key: 'naturalRate', label: 'Natural rate (frictional + structural)', dash: '6 4' }, { key: 'cyclical', label: 'Cyclical unemployment (pts)' }], zero: true });
    case 'fx':
      return lineChart({ ...base, title: 'Australian dollar (US cents) and cash rate (%)', series: [{ key: 'aud', label: 'AUD (US cents)', transform: (v) => v * 100 }, { key: 'cash', label: 'Cash rate ×10', transform: (v) => v * 10, dash: '4 3' }] });
    case 'housing':
      return lineChart({ ...base, title: 'Housing: dwelling price growth and mortgage rate (%)', series: [{ key: 'dwellingPriceYoY', label: 'Dwelling price growth (y/y)' }, { key: 'mortgageRate', label: 'Variable mortgage rate' }], zero: true });
    case 'basket': return basket(sim, hist);
    case 'phillips': return phillips(sim, hist);
    case 'cross': return cross(sim);
    default: return h('p', null, 'Diagram unavailable.');
  }
}

function basket(sim, hist) {
  const recs = hist.filter((r) => !r.synthetic);
  const P0 = recs[0]?.priceLevel ?? 100;
  const cur = recs[recs.length - 1];
  const cost = 500 * cur.priceLevel / P0;
  const c1 = lineChart({ history: recs, dateLabel: dl(sim), height: 170, title: 'Price level (index, start = 100)', series: [{ key: 'priceLevel', label: 'Price level', transform: (v) => v / P0 * 100 }], legend: false });
  const c2 = lineChart({ history: recs, dateLabel: dl(sim), height: 170, title: 'Inflation: % change in the price level over a year', series: [{ key: 'cpi', label: 'Inflation (%)' }], zero: true, bands: [{ from: 2, to: 3, label: 'target' }], legend: false });
  return h('div', { class: 'basket' },
    h('div', { class: 'basket-card' },
      h('div', { class: 'basket-icon', 'aria-hidden': 'true' }, '🧺'),
      h('div', null, h('p', { class: 'kicker' }, 'A typical basket that cost $500.00 at the start'), h('p', { class: 'big' }, '$' + cost.toFixed(2)), h('p', { class: 'muted small' }, `now costs ${((cost / 500 - 1) * 100).toFixed(2)}% more. Inflation over the past year: ${fmt.pct(cur.cpi)}.`)),
    ),
    h('div', { class: 'two' }, c1, c2),
  );
}

function scatterFrame(W, H, xs, ys, xl, yl) {
  const m = { l: 50, r: 16, t: 14, b: 38 };
  let [x0, x1] = [Math.min(...xs), Math.max(...xs)], [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  if (x1 - x0 < 1) { const c = (x0 + x1) / 2; x0 = c - 0.5; x1 = c + 0.5; }
  if (y1 - y0 < 1) { const c = (y0 + y1) / 2; y0 = c - 0.5; y1 = c + 0.5; }
  const px = (x1 - x0) * 0.1, py = (y1 - y0) * 0.1; x0 -= px; x1 += px; y0 -= py; y1 += py;
  const X = (v) => m.l + (W - m.l - m.r) * (v - x0) / (x1 - x0);
  const Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0));
  const svg = h('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img' });
  for (const t of niceTicks(y0, y1, 5)) { svg.appendChild(h('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: 'grid' })); svg.appendChild(h('text', { x: m.l - 6, y: Y(t) + 4, class: 'tick', 'text-anchor': 'end' }, t.toFixed(1))); }
  for (const t of niceTicks(x0, x1, 6)) svg.appendChild(h('text', { x: X(t), y: H - m.b + 16, class: 'tick', 'text-anchor': 'middle' }, t.toFixed(1)));
  svg.appendChild(h('text', { x: (m.l + W - m.r) / 2, y: H - 4, class: 'axis-label', 'text-anchor': 'middle' }, xl));
  svg.appendChild(h('text', { x: 12, y: (m.t + H - m.b) / 2, class: 'axis-label', 'text-anchor': 'middle', transform: `rotate(-90 12 ${(m.t + H - m.b) / 2})` }, yl));
  svg.appendChild(h('line', { x1: m.l, x2: m.l, y1: m.t, y2: H - m.b, class: 'axis' }));
  svg.appendChild(h('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'axis' }));
  return { svg, X, Y, m };
}

function phillips(sim, hist) {
  const recs = hist.filter((r) => !r.synthetic && isFinite(r.unemployment) && isFinite(r.cpi));
  const W = 640, H = 320;
  const { svg, X, Y } = scatterFrame(W, H, recs.map((r) => r.unemployment), recs.map((r) => r.cpi), 'Unemployment rate (%)', 'Inflation (%)');
  const d = 'M' + recs.map((r) => `${X(r.unemployment).toFixed(1)},${Y(r.cpi).toFixed(1)}`).join('L');
  svg.appendChild(h('path', { d, class: 'line faint' }));
  recs.forEach((r, i) => svg.appendChild(h('circle', { cx: X(r.unemployment), cy: Y(r.cpi), r: i === recs.length - 1 ? 5 : 3, class: 'dot' + (i === recs.length - 1 ? ' now' : '') }, h('title', null, `${sim.dateLabel(r.t)}: unemployment ${r.unemployment.toFixed(1)}%, inflation ${r.cpi.toFixed(1)}%`))));
  // target band
  const yb1 = Y(3), yb0 = Y(2);
  svg.insertBefore(h('rect', { x: 50, y: Math.min(yb1, yb0), width: W - 66, height: Math.abs(yb0 - yb1), class: 'band' }), svg.firstChild);
  return h('figure', { class: 'chart-wrap' }, h('figcaption', null, 'Phillips curve: inflation against unemployment, one dot per quarter (shaded: 2–3% target)'), svg);
}

function cross(sim) {
  const c = sim.ctx;
  if (!c) return h('p', null, 'Advance one quarter to draw the Keynesian cross.');
  const P = sim.state.P, Ys = c.Ystar;
  const Y0 = Ys * 0.9, Y1 = Ys * 1.1;
  const pts = [];
  for (let i = 0; i <= 20; i++) { const Y = Y0 + (Y1 - Y0) * i / 20; pts.push([Y * 4, demandAt(c, Y, P).Y * 4]); }
  const W = 640, H = 340;
  const all = [...pts.map((p) => p[0]), ...pts.map((p) => p[1])];
  const { svg, X, Y } = scatterFrame(W, H, [Math.min(...all), Math.max(...all)], [Math.min(...all), Math.max(...all)], 'Real GDP, Y ($bn a year)', 'Planned expenditure, AE ($bn a year)');
  const lo = Math.min(...all), hi = Math.max(...all);
  svg.appendChild(h('path', { d: `M${X(lo)},${Y(lo)}L${X(hi)},${Y(hi)}`, class: 'line', style: { stroke: 'var(--ink-3)' }, 'stroke-dasharray': '5 4' }));
  svg.appendChild(h('text', { x: X(hi) - 6, y: Y(hi) + 16, class: 'curve-label', 'text-anchor': 'end' }, '45° line (Y = AE)'));
  svg.appendChild(h('path', { d: 'M' + pts.map(([a, b]) => `${X(a).toFixed(1)},${Y(b).toFixed(1)}`).join('L'), class: 'line', style: { stroke: 'var(--s1)' } }));
  svg.appendChild(h('text', { x: X(pts[pts.length - 1][0]) - 4, y: Y(pts[pts.length - 1][1]) - 8, class: 'curve-label', 'text-anchor': 'end' }, 'AE = C + I + G + X − M'));
  const Ye = sim.state.Y * 4;
  svg.appendChild(h('circle', { cx: X(Ye), cy: Y(Ye), r: 5, class: 'dot now' }));
  svg.appendChild(h('line', { x1: X(Ye), x2: X(Ye), y1: Y(Ye), y2: H - 38, class: 'guide' }));
  svg.appendChild(h('text', { x: X(Ye) + 6, y: H - 44, class: 'tick' }, `Y* ≈ ${fmt.bn(Ye)}`));
  const slope = (pts[pts.length - 1][1] - pts[0][1]) / (pts[pts.length - 1][0] - pts[0][0]);
  return h('figure', { class: 'chart-wrap' }, h('figcaption', null, `Keynesian cross at the current price level. Slope of AE ≈ ${slope.toFixed(2)}, so the simple multiplier 1/(1 − slope) ≈ ${(1 / (1 - slope)).toFixed(2)} before price and interest-rate feedback.`), svg);
}
