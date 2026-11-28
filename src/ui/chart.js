// Time-series line chart (SVG) with bands, forecast fans, hover readout.
import { h } from './dom.js';

export const PALETTE = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];

/**
 * @param {object} o {
 *   history: records with .t, series: [{key, label, color?, dash?, transform?(v,rec), axis?:'right'}],
 *   bands: [{from, to, label}], zero: bool, height, width, dateLabel(t), fan: {key: [{lo,mid,hi}]}, fanStart: t,
 *   markers: [{t, label}], unit, yMin, yMax, compact }
 */
export function lineChart(o) {
  const W = o.width || 640, H = o.height || 240;
  const m = { l: 46, r: o.rightAxis ? 46 : 14, t: 14, b: o.compact ? 20 : 30 };
  const recs = o.history.filter((r) => (o.showSynthetic ? true : !r.synthetic) || r.t >= -4);
  const series = o.series;
  const val = (s, r) => (s.transform ? s.transform(r[s.key], r) : r[s.key]);
  const fanLen = o.fan ? Math.max(...Object.values(o.fan).map((a) => a.length)) : 0;
  const tMin = recs.length ? recs[0].t : 0;
  const tMax = (recs.length ? recs[recs.length - 1].t : 0) + fanLen;
  let ys = [];
  for (const s of series) for (const r of recs) { const v = val(s, r); if (isFinite(v)) ys.push(v); }
  if (o.fan) for (const arr of Object.values(o.fan)) for (const b of arr) if (b) ys.push(b.lo, b.hi);
  if (o.bands) for (const b of o.bands) ys.push(b.from, b.to);
  if (o.zero) ys.push(0);
  let yMin = o.yMin ?? Math.min(...ys), yMax = o.yMax ?? Math.max(...ys);
  if (!isFinite(yMin) || !isFinite(yMax)) { yMin = 0; yMax = 1; }
  if (yMax - yMin < (o.minSpan ?? 1)) { const c = (yMax + yMin) / 2; yMin = c - (o.minSpan ?? 1) / 2; yMax = c + (o.minSpan ?? 1) / 2; }
  const pad = (yMax - yMin) * 0.08; yMin -= pad; yMax += pad;
  const x = (t) => m.l + (W - m.l - m.r) * (tMax === tMin ? 0.5 : (t - tMin) / (tMax - tMin));
  const y = (v) => m.t + (H - m.t - m.b) * (1 - (v - yMin) / (yMax - yMin));
  const svg = h('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.ariaLabel || series.map((s) => s.label).join(', ') + ' over time' });
  // grid & ticks
  const ticks = niceTicks(yMin, yMax, o.compact ? 3 : 5);
  for (const tv of ticks) {
    svg.appendChild(h('line', { x1: m.l, x2: W - m.r, y1: y(tv), y2: y(tv), class: 'grid' }));
    svg.appendChild(h('text', { x: m.l - 6, y: y(tv) + 4, class: 'tick', 'text-anchor': 'end' }, fmtTick(tv)));
  }
  if (o.zero && yMin < 0 && yMax > 0) svg.appendChild(h('line', { x1: m.l, x2: W - m.r, y1: y(0), y2: y(0), class: 'zero' }));
  for (const b of o.bands || []) {
    svg.appendChild(h('rect', { x: m.l, width: W - m.l - m.r, y: y(b.to), height: Math.max(1, y(b.from) - y(b.to)), class: 'band' }));
    if (b.label) svg.appendChild(h('text', { x: W - m.r - 4, y: y(b.to) + 11, class: 'band-label', 'text-anchor': 'end' }, b.label));
  }
  // synthetic shading
  const synth = recs.filter((r) => r.synthetic);
  if (synth.length) {
    const x1 = x(synth[0].t), x2 = x(synth[synth.length - 1].t);
    svg.appendChild(h('rect', { x: x1, y: m.t, width: Math.max(1, x2 - x1), height: H - m.t - m.b, class: 'synthetic' }));
    if (!o.compact) svg.appendChild(h('text', { x: x1 + 3, y: m.t + 10, class: 'band-label' }, 'synthetic history'));
  }
  // x labels (years)
  if (o.dateLabel) {
    const step = Math.max(4, Math.ceil((tMax - tMin) / 8 / 4) * 4);
    for (let t = Math.ceil(tMin / 4) * 4; t <= tMax; t += step) {
      svg.appendChild(h('text', { x: x(t), y: H - (o.compact ? 4 : 10), class: 'tick', 'text-anchor': 'middle' }, o.dateLabel(t)));
    }
  }
  // fan
  if (o.fan) {
    const t0 = o.fanStart ?? (recs.length ? recs[recs.length - 1].t : 0);
    for (const [key, arr] of Object.entries(o.fan)) {
      const s = series.find((q) => q.key === key); if (!s) continue;
      const pts = arr.map((b, i) => b && [x(t0 + i + 1), y(b.hi), y(b.lo)]).filter(Boolean);
      if (pts.length < 2) continue;
      const d = 'M' + pts.map((p) => `${p[0]},${p[1]}`).join('L') + 'L' + pts.reverse().map((p) => `${p[0]},${p[2]}`).join('L') + 'Z';
      svg.appendChild(h('path', { d, class: 'fan', style: { fill: s.color || PALETTE[0] } }));
    }
    svg.appendChild(h('line', { x1: x(t0), x2: x(t0), y1: m.t, y2: H - m.b, class: 'nowline' }));
    if (!o.compact) svg.appendChild(h('text', { x: x(t0) + 4, y: m.t + 10, class: 'band-label' }, 'forecast →'));
  }
  // series
  series.forEach((s, i) => {
    const pts = recs.map((r) => [r.t, val(s, r)]).filter((p) => isFinite(p[1]));
    if (o.fan && o.fan[s.key] && o.fanMid) o.fan[s.key].forEach((b, k) => b && pts.push([(o.fanStart ?? recs[recs.length - 1].t) + k + 1, b.mid]));
    if (pts.length < 1) return;
    const d = 'M' + pts.map((p) => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('L');
    svg.appendChild(h('path', { d, class: 'line', style: { stroke: s.color || PALETTE[i % PALETTE.length] }, 'stroke-dasharray': s.dash || null }));
    const last = pts[pts.length - 1];
    if (!o.compact) svg.appendChild(h('circle', { cx: x(last[0]), cy: y(last[1]), r: 3.2, class: 'dot', style: { fill: s.color || PALETTE[i % PALETTE.length] } }));
  });
  for (const mk of o.markers || []) {
    if (mk.t < tMin || mk.t > tMax) continue;
    svg.appendChild(h('line', { x1: x(mk.t), x2: x(mk.t), y1: m.t, y2: H - m.b, class: 'marker' }));
    svg.appendChild(h('text', { x: x(mk.t) + 3, y: H - m.b - 4, class: 'marker-label' }, mk.label));
  }
  // hover
  const cursor = h('line', { x1: 0, x2: 0, y1: m.t, y2: H - m.b, class: 'cursor', style: { display: 'none' } });
  const tip = h('g', { class: 'tip', style: { display: 'none' } });
  svg.appendChild(cursor); svg.appendChild(tip);
  const overlay = h('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' });
  overlay.addEventListener('pointermove', (ev) => {
    const r = svg.getBoundingClientRect();
    const px = (ev.clientX - r.left) / r.width * W;
    const t = Math.round(tMin + (px - m.l) / (W - m.l - m.r) * (tMax - tMin));
    const rec = recs.find((q) => q.t === t); if (!rec) return;
    cursor.setAttribute('x1', x(t)); cursor.setAttribute('x2', x(t)); cursor.style.display = '';
    while (tip.firstChild) tip.removeChild(tip.firstChild);
    const lines = [o.dateLabel ? o.dateLabel(t, true) : `t=${t}`, ...series.map((s) => `${s.label}: ${fmtVal(val(s, rec), o.unit)}`)];
    const tw = Math.max(...lines.map((l) => l.length)) * 6.4 + 12;
    const tx = x(t) + tw + 10 > W ? x(t) - tw - 6 : x(t) + 6;
    tip.appendChild(h('rect', { x: tx, y: m.t + 2, width: tw, height: lines.length * 15 + 8, rx: 4, class: 'tip-bg' }));
    lines.forEach((l, i) => tip.appendChild(h('text', { x: tx + 6, y: m.t + 16 + i * 15, class: i ? 'tip-text' : 'tip-head' }, l)));
    tip.style.display = '';
  });
  overlay.addEventListener('pointerleave', () => { cursor.style.display = 'none'; tip.style.display = 'none'; });
  svg.appendChild(overlay);
  const legend = o.legend === false ? null : h('div', { class: 'legend' }, series.map((s, i) => h('span', { class: 'key' }, h('i', { style: { borderTopColor: s.color || PALETTE[i % PALETTE.length], borderTopStyle: s.dash ? 'dashed' : 'solid' } }), s.label)));
  return h('figure', { class: 'chart-wrap' + (o.compact ? ' compact' : '') }, o.title ? h('figcaption', null, o.title) : null, svg, legend);
}

function fmtVal(v, unit) { if (!isFinite(v)) return '—'; const a = Math.abs(v); const s = a >= 1000 ? v.toLocaleString('en-AU', { maximumFractionDigits: 0 }) : v.toFixed(a >= 100 ? 1 : 2); return unit ? s + unit : s; }
function fmtTick(v) { const a = Math.abs(v); if (a >= 10000) return (v / 1000).toFixed(0) + 'k'; if (a >= 100) return v.toFixed(0); if (a >= 10) return v.toFixed(0); return v.toFixed(1); }

export function niceTicks(lo, hi, n = 5) {
  const span = hi - lo; if (span <= 0) return [lo];
  const step0 = span / n; const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const err = step0 / mag; const step = (err >= 7 ? 10 : err >= 3 ? 5 : err >= 1.5 ? 2 : 1) * mag;
  const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

/** Horizontal bar chart. items: [{label, value, color?, note?}] */
export function barChart(items, o = {}) {
  const W = o.width || 360, rowH = o.rowH || 24, H = items.length * rowH + 10;
  const max = o.max ?? Math.max(...items.map((i) => Math.abs(i.value)), 1e-9);
  const hasNeg = items.some((i) => i.value < 0);
  const lw = o.labelWidth ?? 130, x0 = hasNeg ? lw + (W - lw - 50) / 2 : lw;
  const scale = (W - lw - 50) / (hasNeg ? 2 * max : max);
  const svg = h('svg', { class: 'bars', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.ariaLabel || 'bar chart' });
  items.forEach((it, i) => {
    const yy = 5 + i * rowH;
    svg.appendChild(h('text', { x: lw - 6, y: yy + rowH * 0.62, class: 'tick', 'text-anchor': 'end' }, it.label));
    const w = Math.abs(it.value) * scale;
    svg.appendChild(h('rect', { x: it.value >= 0 ? x0 : x0 - w, y: yy + 3, width: Math.max(0.5, w), height: rowH - 8, rx: 2, style: { fill: it.color || 'var(--s1)' } }));
    svg.appendChild(h('text', { x: (it.value >= 0 ? x0 + w : x0 - w) + (it.value >= 0 ? 4 : -4), y: yy + rowH * 0.62, class: 'tick', 'text-anchor': it.value >= 0 ? 'start' : 'end' }, it.note ?? (o.format ? o.format(it.value) : it.value.toFixed(1))));
  });
  if (hasNeg) svg.appendChild(h('line', { x1: x0, x2: x0, y1: 2, y2: H - 2, class: 'zero' }));
  return svg;
}
