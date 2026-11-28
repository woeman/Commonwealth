// Districts: a small painterly 2.5D toolkit on Canvas 2D.
//
// Projection: a 30-degree elevated view (ground depth halves, heights shortened by cos 30).
// World units: x runs to the screen's lower right, y to the lower left, z up. Light comes from the
// upper left, so tops are brightest, faces towards +y (screen left) are lit and faces towards +x
// (screen right) are in shade. Everything is deterministic: randomness comes from a seeded generator.

export const ZK = 1.2; // height scale relative to U (cos 30 against the ground diagonal)

// ---------------------------------------------------------------- deterministic randomness
export function rng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(...xs) {
  let h = 2166136261 >>> 0;
  for (const x of xs) {
    const s = String(x);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    h ^= 0x2c; h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}
/** A stable pseudo-random number in [0, 1) for a key (windows, boards, colours). */
export const h01 = (...xs) => hash(...xs) / 4294967296;

// ---------------------------------------------------------------- colour
const cache = new Map();
export function rgbOf(c) {
  if (Array.isArray(c)) return c;
  let v = cache.get(c);
  if (v) return v;
  const s = String(c).trim();
  if (s[0] === '#') {
    const x = s.length === 4 ? s.slice(1).split('').map((d) => d + d).join('') : s.slice(1, 7);
    v = [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)];
  } else {
    const m = s.match(/[\d.]+/g);
    v = m ? m.slice(0, 3).map(Number) : [128, 128, 128];
  }
  cache.set(c, v);
  return v;
}
export function mix(a, b, t) {
  const A = rgbOf(a), B = rgbOf(b);
  const k = Math.max(0, Math.min(1, t));
  return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k];
}
export const css = (c, a = 1) => { const [r, g, b] = rgbOf(c); return a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a.toFixed(3)})`; };
const WARM_LIGHT = [255, 240, 205];
const COOL_SHADE = [28, 30, 52];
/** k > 0 lightens towards warm sunlight, k < 0 darkens towards a cool violet shadow. */
export const tone = (c, k) => (k >= 0 ? mix(c, WARM_LIGHT, k) : mix(c, COOL_SHADE, -k));
export function desat(c, k) { const A = rgbOf(c); const g = 0.3 * A[0] + 0.59 * A[1] + 0.11 * A[2]; return mix(A, [g, g, g], k); }

// ---------------------------------------------------------------- projection
export class Iso {
  constructor(U, ox, oy) { this.U = U; this.ox = ox; this.oy = oy; }
  p(x, y, z = 0) { return [this.ox + (x - y) * this.U, this.oy + (x + y) * this.U * 0.5 - z * this.U * ZK]; }
}

export function poly(ctx, pts, fill, stroke, lw = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function line(ctx, a, b, stroke, lw = 1) {
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke();
}
export function polyline(ctx, pts, stroke, lw = 1) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke();
}

/** A flat rectangle on the ground (or at height z). */
export function rect(ctx, iso, x, y, w, d, fill, z = 0, stroke = null, lw = 1) {
  poly(ctx, [iso.p(x, y, z), iso.p(x + w, y, z), iso.p(x + w, y + d, z), iso.p(x, y + d, z)], fill, stroke, lw);
}

/** Face quads of a box (for windows, doors and signs). u, v in 0..1 across and up the face. */
export function faceQuad(iso, face, x, y, z, w, d, h, u0, u1, v0, v1) {
  if (face === 'left') { // the +y face, running along x
    const yy = y + d;
    return [iso.p(x + w * u0, yy, z + h * v0), iso.p(x + w * u1, yy, z + h * v0), iso.p(x + w * u1, yy, z + h * v1), iso.p(x + w * u0, yy, z + h * v1)];
  }
  const xx = x + w; // the +x face, running along y
  return [iso.p(xx, y + d * u0, z + h * v0), iso.p(xx, y + d * u1, z + h * v0), iso.p(xx, y + d * u1, z + h * v1), iso.p(xx, y + d * u0, z + h * v1)];
}

/** A lit box: top bright, left face lit, right face in shade, with a soft ground-contact gradient. */
export function box(ctx, iso, x, y, z, w, d, h, col, o = {}) {
  const top = o.top || tone(col, 0.22);
  const left = o.left || tone(col, 0.04);
  const right = o.right || tone(col, -0.34);
  const L = [iso.p(x, y + d, z), iso.p(x + w, y + d, z), iso.p(x + w, y + d, z + h), iso.p(x, y + d, z + h)];
  const R = [iso.p(x + w, y + d, z), iso.p(x + w, y, z), iso.p(x + w, y, z + h), iso.p(x + w, y + d, z + h)];
  const T = [iso.p(x, y, z + h), iso.p(x + w, y, z + h), iso.p(x + w, y + d, z + h), iso.p(x, y + d, z + h)];
  if (o.ao !== false && h > 0.05) {
    const g = (pts, c) => {
      const gr = ctx.createLinearGradient(0, pts[0][1], 0, pts[3][1]);
      gr.addColorStop(0, css(tone(c, -0.22))); gr.addColorStop(Math.min(1, 0.55), css(c)); gr.addColorStop(1, css(tone(c, 0.05)));
      return gr;
    };
    poly(ctx, L, g(L, left)); poly(ctx, R, g(R, right));
  } else { poly(ctx, L, css(left)); poly(ctx, R, css(right)); }
  if (!o.noTop) poly(ctx, T, css(top));
  if (o.line !== false) {
    ctx.lineJoin = 'round';
    const ln = css(o.lineCol || [24, 22, 30], o.lineA ?? 0.32);
    poly(ctx, [L[0], L[1], R[1], R[2], T[0], L[3]], null, ln, o.lw || 0.8);
    line(ctx, L[1], L[2], css(WARM_LIGHT, 0.16), 0.8); // a catch of light on the front edge
  }
  return { L, R, T };
}

/** A gable roof over a box footprint; ridge along x (axis 'x') or y. */
export function gable(ctx, iso, x, y, z, w, d, rh, col, axis = 'x', o = {}) {
  const lit = css(tone(col, 0.12)), shade = css(tone(col, -0.3)), end = css(tone(col, -0.12));
  const ln = css([24, 22, 30], 0.35);
  const ov = o.overhang ?? 0.08;
  x -= ov; y -= ov; w += 2 * ov; d += 2 * ov;
  if (axis === 'x') {
    const ry = y + d / 2;
    const back = [iso.p(x, y, z), iso.p(x + w, y, z), iso.p(x + w, ry, z + rh), iso.p(x, ry, z + rh)];
    const front = [iso.p(x, ry, z + rh), iso.p(x + w, ry, z + rh), iso.p(x + w, y + d, z), iso.p(x, y + d, z)];
    const gableEnd = [iso.p(x + w, y + ov, z), iso.p(x + w, y + d - ov, z), iso.p(x + w, ry, z + rh)];
    poly(ctx, back, shade, ln, 0.7);
    poly(ctx, front, lit, ln, 0.7);
    poly(ctx, gableEnd, end, ln, 0.7);
    line(ctx, iso.p(x, ry, z + rh), iso.p(x + w, ry, z + rh), css(WARM_LIGHT, 0.35), 0.8);
  } else {
    const rx = x + w / 2;
    const back = [iso.p(x, y, z), iso.p(rx, y, z + rh), iso.p(rx, y + d, z + rh), iso.p(x, y + d, z)];
    const front = [iso.p(rx, y, z + rh), iso.p(x + w, y, z), iso.p(x + w, y + d, z), iso.p(rx, y + d, z + rh)];
    const gableEnd = [iso.p(x + ov, y + d, z), iso.p(x + w - ov, y + d, z), iso.p(rx, y + d, z + rh)];
    poly(ctx, back, lit, ln, 0.7);
    poly(ctx, front, shade, ln, 0.7);
    poly(ctx, gableEnd, css(tone(col, 0.02)), ln, 0.7);
    line(ctx, iso.p(rx, y, z + rh), iso.p(rx, y + d, z + rh), css(WARM_LIGHT, 0.35), 0.8);
  }
}

/** A hip roof (four slopes) over a box footprint. */
export function hip(ctx, iso, x, y, z, w, d, rh, col) {
  const ov = 0.1; x -= ov; y -= ov; w += 2 * ov; d += 2 * ov;
  const inset = Math.min(w, d) / 2;
  const ln = css([24, 22, 30], 0.35);
  let a, b; // ridge ends
  if (w >= d) { a = [x + inset, y + d / 2]; b = [x + w - inset, y + d / 2]; } else { a = [x + w / 2, y + inset]; b = [x + w / 2, y + d - inset]; }
  const A = iso.p(a[0], a[1], z + rh), B = iso.p(b[0], b[1], z + rh);
  const c00 = iso.p(x, y, z), c10 = iso.p(x + w, y, z), c11 = iso.p(x + w, y + d, z), c01 = iso.p(x, y + d, z);
  if (w >= d) {
    poly(ctx, [c00, c10, B, A], css(tone(col, -0.2)), ln, 0.6);
    poly(ctx, [A, B, c11, c01], css(tone(col, 0.12)), ln, 0.6);
    poly(ctx, [c10, c11, B], css(tone(col, -0.32)), ln, 0.6);
    poly(ctx, [c00, A, c01], css(tone(col, 0.02)), ln, 0.6);
  } else {
    poly(ctx, [c00, A, c01], css(tone(col, -0.02)), ln, 0.6);
    poly(ctx, [c00, c10, B, A], css(tone(col, -0.2)), ln, 0.6);
    poly(ctx, [A, B, c11, c01], css(tone(col, 0.14)), ln, 0.6);
    poly(ctx, [c10, c11, B], css(tone(col, -0.32)), ln, 0.6);
  }
  line(ctx, A, B, css(WARM_LIGHT, 0.3), 0.8);
}

/** An upright cylinder (silo, tank, chimney). cap: 'flat' | 'cone' | 'none'. */
export function cylinder(ctx, iso, cx, cy, r, z, h, col, cap = 'flat', capH = 0) {
  const U = iso.U;
  const rx = r * U * Math.SQRT2, ry = rx * 0.5;
  const [bx, by] = iso.p(cx, cy, z);
  const [, ty] = iso.p(cx, cy, z + h);
  const gr = ctx.createLinearGradient(bx - rx, 0, bx + rx, 0);
  gr.addColorStop(0, css(tone(col, 0.02))); gr.addColorStop(0.3, css(tone(col, 0.2))); gr.addColorStop(0.7, css(tone(col, -0.2))); gr.addColorStop(1, css(tone(col, -0.42)));
  ctx.beginPath();
  ctx.moveTo(bx - rx, ty); ctx.lineTo(bx - rx, by);
  ctx.ellipse(bx, by, rx, ry, 0, Math.PI, 0, true);
  ctx.lineTo(bx + rx, ty);
  ctx.closePath();
  ctx.fillStyle = gr; ctx.fill();
  ctx.strokeStyle = css([24, 22, 30], 0.3); ctx.lineWidth = 0.7; ctx.stroke();
  if (cap === 'cone') {
    const [, py] = iso.p(cx, cy, z + h + capH);
    ctx.beginPath(); ctx.moveTo(bx - rx, ty); ctx.ellipse(bx, ty, rx, ry, 0, Math.PI, 0, true); ctx.lineTo(bx, py); ctx.closePath();
    const g2 = ctx.createLinearGradient(bx - rx, 0, bx + rx, 0);
    g2.addColorStop(0, css(tone(col, 0.3))); g2.addColorStop(0.55, css(tone(col, 0.05))); g2.addColorStop(1, css(tone(col, -0.38)));
    ctx.fillStyle = g2; ctx.fill(); ctx.stroke();
  } else if (cap === 'flat') {
    ctx.beginPath(); ctx.ellipse(bx, ty, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = css(tone(col, 0.26)); ctx.fill(); ctx.stroke();
  } else if (cap === 'open') {
    ctx.beginPath(); ctx.ellipse(bx, ty, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = css(tone(col, -0.5)); ctx.fill(); ctx.stroke();
  }
}

/** A painterly eucalypt (or jacaranda): trunk and dabbed crown. */
export function tree(ctx, iso, x, y, s, col, seed, o = {}) {
  const r = rng(seed);
  const U = iso.U;
  const [bx, by] = iso.p(x, y, 0);
  const hgt = (o.h || 1.6) * 0.8 * s * U * ZK;
  // shadow cast to the lower right
  ctx.fillStyle = 'rgba(20,18,30,0.22)';
  ctx.beginPath(); ctx.ellipse(bx + 0.5 * s * U, by + 0.12 * s * U, 0.75 * s * U, 0.3 * s * U, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = css(o.trunk || [214, 200, 178]); ctx.lineWidth = Math.max(1, 0.12 * s * U); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + (r() - 0.5) * 0.3 * U * s, by - hgt * 0.5, bx + (r() - 0.5) * 0.2 * U * s, by - hgt * 0.72); ctx.stroke();
  if (o.bare) {
    ctx.lineWidth = Math.max(0.8, 0.06 * s * U);
    for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 1.6; ctx.beginPath(); ctx.moveTo(bx, by - hgt * 0.6); ctx.lineTo(bx + Math.cos(a) * 0.6 * s * U, by - hgt * 0.6 + Math.sin(a) * 0.6 * s * U); ctx.stroke(); }
    return;
  }
  const cyy = by - hgt * 0.78, rad = 0.85 * s * U;
  const n = o.dabs || 14;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = r() * rad * 0.7;
    const px = bx + Math.cos(a) * d * 1.2, py = cyy + Math.sin(a) * d * 0.75;
    const lit = (bx - px) + (cyy - py) > 0 ? 0.12 + r() * 0.12 : -0.15 - r() * 0.2;
    ctx.fillStyle = css(tone(col, lit), 0.88);
    ctx.beginPath(); ctx.ellipse(px, py, rad * (0.42 + r() * 0.3), rad * (0.32 + r() * 0.24), r() * 3, 0, Math.PI * 2); ctx.fill();
  }
}

/** A tiny figure (for streets, plazas, pickets). */
export function person(ctx, iso, x, y, col, z = 0, scale = 1) {
  const [px, py] = iso.p(x, y, z);
  const s = iso.U * 0.16 * scale;
  ctx.fillStyle = 'rgba(15,15,25,0.25)';
  ctx.beginPath(); ctx.ellipse(px + s, py, s * 1.3, s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = css(col);
  ctx.fillRect(px - s * 0.55, py - s * 3.2, s * 1.1, s * 2.6);
  ctx.fillStyle = css([226, 196, 160]);
  ctx.beginPath(); ctx.arc(px, py - s * 3.7, s * 0.6, 0, Math.PI * 2); ctx.fill();
}

/** A soft smoke or steam puff. */
export function puff(ctx, x, y, r, col, a) {
  const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, css(tone(col, 0.25), a)); g.addColorStop(0.6, css(col, a * 0.6)); g.addColorStop(1, css(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

/** Painterly ground strokes over a polygon region (clipped). */
export function strokes(ctx, pts, cols, n, len, seed, a = 0.16, ang = null) {
  const r = rng(seed);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  ctx.save();
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.clip();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0);
    const t = ang === null ? (r() - 0.5) * 0.9 : ang + (r() - 0.5) * 0.25;
    const l = len * (0.5 + r());
    ctx.strokeStyle = css(cols[(r() * cols.length) | 0], a * (0.5 + r()));
    ctx.lineWidth = 0.8 + r() * 1.8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l * 0.5); ctx.stroke();
  }
  ctx.restore();
}

/** Point along a polyline of world points at fraction s (0..1, wraps); returns [x, y, z, dirx, diry]. */
export function along(path, s) {
  let total = 0;
  const seg = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0));
    seg.push(l); total += l;
  }
  let d = ((s % 1) + 1) % 1 * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const a = path[i], b = path[i + 1], k = seg[i] ? Math.min(1, d / seg[i]) : 0;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * k, b[0] - a[0], b[1] - a[1]];
    }
    d -= seg[i];
  }
  const e = path[path.length - 1];
  return [e[0], e[1], e[2] || 0, 1, 0];
}
export function pathLength(path) {
  let t = 0;
  for (let i = 1; i < path.length; i++) t += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return t;
}

/** A small vehicle (car, ute, truck) oriented along its direction of travel. */
export function vehicle(ctx, iso, x, y, z, dx, dy, col, kind = 'car') {
  const alongX = Math.abs(dx) >= Math.abs(dy);
  const L = kind === 'truck' ? 1.25 : kind === 'haul' ? 1.5 : 0.62, W = kind === 'truck' ? 0.46 : kind === 'haul' ? 0.9 : 0.34;
  const H = kind === 'truck' ? 0.5 : kind === 'haul' ? 0.62 : 0.22;
  const w = alongX ? L : W, d = alongX ? W : L;
  const bx = x - w / 2, by = y - d / 2;
  ctx.fillStyle = 'rgba(18,16,28,0.26)';
  poly(ctx, [iso.p(bx + 0.12, by + 0.08, z), iso.p(bx + w + 0.2, by + 0.08, z), iso.p(bx + w + 0.2, by + d + 0.1, z), iso.p(bx + 0.12, by + d + 0.1, z)], 'rgba(18,16,28,0.26)');
  if (kind === 'truck') {
    const fwd = alongX ? Math.sign(dx || 1) : Math.sign(dy || 1);
    const cab = 0.36;
    if (alongX) {
      const cx0 = fwd > 0 ? bx + w - cab : bx;
      box(ctx, iso, fwd > 0 ? bx : bx + cab, by, z + 0.08, w - cab - 0.04, d, H, [226, 220, 204], { lw: 0.5 });
      box(ctx, iso, cx0, by + 0.02, z + 0.06, cab, d - 0.04, H * 0.78, col, { lw: 0.5 });
    } else {
      const cy0 = fwd > 0 ? by + d - cab : by;
      box(ctx, iso, bx, fwd > 0 ? by : by + cab, z + 0.08, w, d - cab - 0.04, H, [226, 220, 204], { lw: 0.5 });
      box(ctx, iso, bx + 0.02, cy0, z + 0.06, w - 0.04, cab, H * 0.78, col, { lw: 0.5 });
    }
    return;
  }
  if (kind === 'haul') {
    box(ctx, iso, bx, by, z + 0.22, w, d, H * 0.55, col, { lw: 0.5 });
    const trayCol = tone(col, -0.1);
    if (alongX) box(ctx, iso, bx + (dx > 0 ? 0 : w * 0.3), by, z + 0.22 + H * 0.55, w * 0.7, d, H * 0.45, trayCol, { lw: 0.5 });
    else box(ctx, iso, bx, by + (dy > 0 ? 0 : d * 0.3), z + 0.22 + H * 0.55, w, d * 0.7, H * 0.45, trayCol, { lw: 0.5 });
    return;
  }
  box(ctx, iso, bx, by, z + 0.06, w, d, H, col, { lw: 0.4, lineA: 0.25 });
  const cw = alongX ? w * 0.5 : w * 0.86, cd = alongX ? d * 0.86 : d * 0.5;
  box(ctx, iso, bx + (w - cw) / 2, by + (d - cd) / 2, z + 0.06 + H, cw, cd, H * 0.6, tone(col, 0.1), { top: [190, 210, 220], lw: 0.4, lineA: 0.2 });
}

/** Final grade: warm light from the upper left, edge vignette and paper grain. Drawn to its own canvas. */
export function finishLayer(doc, W, H, dpr, o = {}) {
  const c = doc.createElement('canvas');
  c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr));
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  const light = ctx.createRadialGradient(W * 0.12, -H * 0.1, 0, W * 0.12, -H * 0.1, Math.max(W, H) * 1.1);
  light.addColorStop(0, css(o.light || [255, 226, 170], o.lightA ?? 0.16)); light.addColorStop(1, 'rgba(255,226,170,0)');
  ctx.fillStyle = light; ctx.fillRect(0, 0, W, H);
  const vig = ctx.createRadialGradient(W * 0.45, H * 0.55, Math.min(W, H) * 0.35, W * 0.45, H * 0.55, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(8,17,29,0)'); vig.addColorStop(1, css(o.vignette || [8, 17, 29], o.vignetteA ?? 0.62));
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  // painterly colour drift: warm and cool washes over the whole scene
  blotches(ctx, W, H, [[255, 214, 160], [90, 120, 160], [200, 120, 80]], 26, (o.seed || 11) + 3, Math.min(W, H) * 0.12, Math.min(W, H) * 0.35, 0.07);
  // paper grain and a few long brush streaks
  const r = rng(o.seed || 11);
  const n = Math.min(5200, Math.round(W * H / 260));
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H;
    ctx.fillStyle = r() < 0.5 ? 'rgba(255,245,220,0.045)' : 'rgba(10,10,20,0.05)';
    ctx.fillRect(x, y, 1 + r() * 1.5, 1);
  }
  return c;
}

/** Large soft colour patches: painterly variation over a ground. */
export function blotches(ctx, W, H, cols, n, seed, rMin, rMax, a = 0.12) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H, rad = rMin + r() * (rMax - rMin);
    const c = cols[(r() * cols.length) | 0];
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, css(c, a)); g.addColorStop(1, css(c, 0));
    ctx.fillStyle = g;
    ctx.save(); ctx.translate(x, y); ctx.scale(1.6, 0.8); ctx.translate(-x, -y);
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/** Cast shadows of boxes [x, y, w, d, h] on the ground, falling to the lower right (light upper left). */
export function shadows(ctx, iso, list, a = 0.24) {
  ctx.fillStyle = `rgba(22,20,40,${a})`;
  for (const [x, y, w, d, h] of list) {
    const sx = h * 0.9, sy = -h * 0.25; // shadow offset in world units (towards +x, slightly -y)
    const pts = [iso.p(x, y + d), iso.p(x + w, y + d), iso.p(x + w + sx, y + d + sy), iso.p(x + w + sx, y + sy), iso.p(x + w, y), iso.p(x + sx, y + sy)];
    // footprint plus its sheared copy: the convex hull is close enough for soft painted shadows
    ctx.beginPath();
    ctx.moveTo(...iso.p(x, y)); ctx.lineTo(...iso.p(x + sx, y + sy)); ctx.lineTo(...iso.p(x + w + sx, y + sy)); ctx.lineTo(...iso.p(x + w + sx, y + d + sy));
    ctx.lineTo(...iso.p(x + w, y + d)); ctx.lineTo(...iso.p(x, y + d)); ctx.closePath(); ctx.fill();
    void pts;
  }
}
