// Small extra charts for the teaching tools: x–y line chart and strip (dot) plot.
import { h } from '../dom.js';
import { PALETTE, niceTicks } from '../chart.js';

const f1 = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2));

/**
 * xyChart({ series:[{label, points:[[x,y]], color?, dash?}], xLabel, yLabel, marker?: x, height })
 */
export function xyChart(o) {
  const W = o.width || 640, H = o.height || 260, m = { l: 54, r: 16, t: 14, b: 44 };
  const xs = o.series.flatMap((s) => s.points.map((p) => p[0])), ys = o.series.flatMap((s) => s.points.map((p) => p[1])).filter(Number.isFinite);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (!Number.isFinite(y0)) { y0 = 0; y1 = 1; }
  if (y1 - y0 < 1e-6) { y0 -= 0.5; y1 += 0.5; }
  const pad = (y1 - y0) * 0.1; y0 -= pad; y1 += pad;
  if (x1 === x0) x1 = x0 + 1;
  const X = (v) => m.l + (W - m.l - m.r) * (v - x0) / (x1 - x0);
  const Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0));
  const svg = h('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.ariaLabel || `${o.yLabel} against ${o.xLabel}` });
  for (const tv of niceTicks(y0, y1, 5)) {
    svg.appendChild(h('line', { x1: m.l, x2: W - m.r, y1: Y(tv), y2: Y(tv), class: 'grid' }));
    svg.appendChild(h('text', { x: m.l - 6, y: Y(tv) + 4, class: 'tick', 'text-anchor': 'end' }, f1(tv)));
  }
  for (const tv of niceTicks(x0, x1, 6)) svg.appendChild(h('text', { x: X(tv), y: H - 26, class: 'tick', 'text-anchor': 'middle' }, f1(tv)));
  if (y0 < 0 && y1 > 0) svg.appendChild(h('line', { x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0), class: 'zero' }));
  svg.appendChild(h('text', { x: (m.l + W - m.r) / 2, y: H - 6, class: 'tick', 'text-anchor': 'middle' }, o.xLabel));
  if (o.marker !== undefined) {
    svg.appendChild(h('line', { x1: X(o.marker), x2: X(o.marker), y1: m.t, y2: H - m.b, class: 'marker' }));
    svg.appendChild(h('text', { x: X(o.marker) + 4, y: m.t + 10, class: 'marker-label' }, o.markerLabel || 'default'));
  }
  o.series.forEach((s, i) => {
    const pts = s.points.filter((p) => Number.isFinite(p[1]));
    const col = s.color || PALETTE[i % PALETTE.length];
    svg.appendChild(h('path', { d: 'M' + pts.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('L'), class: 'line', style: { stroke: col }, 'stroke-dasharray': s.dash || null }));
    for (const p of pts) svg.appendChild(h('circle', { cx: X(p[0]), cy: Y(p[1]), r: 3.4, class: 'dot', style: { fill: col } }, h('title', null, `${o.xLabel} ${f1(p[0])}: ${f1(p[1])}`)));
  });
  return h('figure', { class: 'chart-wrap' }, o.title ? h('figcaption', null, o.title) : null, svg,
    h('div', { class: 'legend' }, o.series.map((s, i) => h('span', { class: 'key' }, h('i', { style: { color: s.color || PALETTE[i % PALETTE.length], borderTopStyle: s.dash ? 'dashed' : 'solid' } }), s.label))),
    o.yLabel ? h('p', { class: 'muted small' }, 'Vertical axis: ' + o.yLabel) : null);
}

/**
 * Strip plot: one row per group, one dot per student, plus the group mean (diamond).
 * rows: [{label, values:[{v, tip}]}]
 */
export function stripPlot(rows, o = {}) {
  const W = o.width || 640, rowH = 34, lw = 150, H = rows.length * rowH + 36;
  const all = rows.flatMap((r) => r.values.map((x) => x.v)).filter(Number.isFinite);
  let lo = Math.min(...all), hi = Math.max(...all);
  if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
  if (hi - lo < 1e-6) { lo -= 0.5; hi += 0.5; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const X = (v) => lw + (W - lw - 16) * (v - lo) / (hi - lo);
  const svg = h('svg', { class: 'chart strip', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.ariaLabel || 'Distribution by group' });
  for (const tv of niceTicks(lo, hi, 6)) {
    svg.appendChild(h('line', { x1: X(tv), x2: X(tv), y1: 6, y2: H - 26, class: 'grid' }));
    svg.appendChild(h('text', { x: X(tv), y: H - 10, class: 'tick', 'text-anchor': 'middle' }, f1(tv) + (o.unit || '')));
  }
  rows.forEach((r, i) => {
    const y = 6 + i * rowH + rowH / 2;
    const col = PALETTE[i % PALETTE.length];
    svg.appendChild(h('text', { x: lw - 8, y: y + 4, class: 'tick', 'text-anchor': 'end' }, r.label));
    r.values.forEach((x, k) => { if (Number.isFinite(x.v)) svg.appendChild(h('circle', { cx: X(x.v), cy: y + ((k % 3) - 1) * 6, r: 4.5, style: { fill: col, opacity: 0.75 } }, h('title', null, x.tip || f1(x.v)))); });
    const vs = r.values.map((x) => x.v).filter(Number.isFinite);
    if (vs.length) {
      const mx = X(vs.reduce((a, b) => a + b, 0) / vs.length);
      svg.appendChild(h('path', { d: `M${mx},${y - 10}L${mx + 7},${y}L${mx},${y + 10}L${mx - 7},${y}Z`, style: { fill: 'none', stroke: 'var(--ink)', strokeWidth: 2 } }, h('title', null, 'Group mean')));
    }
  });
  return h('figure', { class: 'chart-wrap' }, o.title ? h('figcaption', null, o.title) : null, svg, h('p', { class: 'muted small' }, 'Each dot is one student. The diamond marks the group mean.'));
}

/** Horizontal percentage bars with HTML labels (wrap cleanly at any width). items: [{label, value 0..100, note, color}] */
export function hbars(items, o = {}) {
  return h('div', { class: 'tt-bars', role: 'list', 'aria-label': o.ariaLabel || 'Bar chart' }, items.map((it) => h('div', { class: 'tt-bar', role: 'listitem' },
    h('span', { class: 'tt-bar-label' }, it.label),
    h('span', { class: 'tt-bar-track' }, h('i', { style: { width: `${Math.max(1, Math.min(100, it.value))}%`, background: it.color || 'var(--s2)' } })),
    h('span', { class: 'tt-bar-note' }, it.note ?? `${it.value.toFixed(0)}%`))));
}

/** chart.js legends draw every key in the text colour; recolour each key from its inline background. */
export function colourLegend(fig) {
  for (const i of fig.querySelectorAll('.legend .key i')) {
    const c = i.style.background || i.style.backgroundColor;
    if (c) i.style.setProperty('border-top-color', c, 'important');
  }
  return fig;
}
