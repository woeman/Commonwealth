// The miniature town: a small procedural Art Deco diorama drawn on Canvas 2D.
//
// Households, shops, businesses (a factory and a building site), a commercial bank, the Reserve Bank,
// the government and a port, seen from about 30 degrees above with the light from the upper left.
// Nothing here paints text: participant names and values are HTML labels laid over the canvas by
// stories.js. Every moving element is deterministic (a function of time only) and its amount comes
// from the story frame, which comes from the simulation's preview.

export const W = 960, H = 440;

// Palette (Art Pack tokens from src/styles/00-base.css; canvas cannot read CSS variables cheaply).
const C = {
  navy9: '#08111d', navy7: '#13243a', navy6: '#1b304b', teal7: '#0b3f4a', teal5: '#17707a', teal3: '#5fb0ad',
  euc7: '#3e5a44', euc5: '#6e8f6c', euc3: '#a9c09a', gold7: '#8a6a2c', gold5: '#c49a4c', gold3: '#e6cb8b', gold1: '#f6e8c2',
  sand5: '#d4b48a', sand3: '#e8d3b0', ochre7: '#8e3d1d', ochre5: '#c0602f', ochre3: '#e39461', ivory: '#f6efdc', parch: '#ebdfc3', parch2: '#dfcfa9', ink: '#1a1d24',
};

/** Where each participant stands: anchor (door, for flows), label point, and halo ellipse. */
export const PLACES = {
  rba: { x: 100, y: 196, lx: 100, ly: 206, below: true, halo: [100, 196, 70, 18] },
  bank: { x: 245, y: 212, lx: 245, ly: 100, halo: [250, 212, 72, 18] },
  govt: { x: 440, y: 182, lx: 440, ly: 190, below: true, halo: [445, 182, 110, 22] },
  factory: { x: 615, y: 212, lx: 625, ly: 92, halo: [630, 212, 90, 20] },
  build: { x: 540, y: 266, lx: 625, ly: 300, halo: [520, 262, 62, 14] },
  shop: { x: 470, y: 330, lx: 470, ly: 338, below: true, halo: [475, 330, 105, 18] },
  homes: { x: 170, y: 398, lx: 150, ly: 262, halo: [170, 370, 175, 44] },
  port: { x: 790, y: 372, lx: 800, ly: 300, halo: [800, 372, 80, 18] },
  world: { x: 885, y: 250, lx: 885, ly: 190, halo: [885, 250, 60, 14] },
};

const DX = 0.55, DY = 0.32; // oblique depth vector per unit depth (up and to the right)

// ------------------------------------------------------------------ primitives
function poly(ctx, pts, fill, stroke, lw = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

/** Cast shadow on the ground towards the lower right (light from the upper left). */
function castShadow(ctx, x, y, w, d, hgt) {
  const dx = d * DX, dy = d * DY, sx = hgt * 0.42, sy = hgt * 0.1;
  ctx.save();
  ctx.globalAlpha = 0.2;
  poly(ctx, [[x + w * 0.3, y], [x + w, y], [x + w + sx, y + sy], [x + w + dx + sx, y - dy + sy], [x + w + dx, y - dy]], '#4a3418');
  ctx.restore();
}

/** A lit box: front face, top (brightest) and right side (darkest). Returns the face corners. */
function box(ctx, x, y, w, d, hgt, base, opts = {}) {
  const dx = d * DX, dy = d * DY;
  if (opts.shadow !== false) castShadow(ctx, x, y, w, d, hgt);
  const front = [[x, y], [x + w, y], [x + w, y - hgt], [x, y - hgt]];
  const side = [[x + w, y], [x + w + dx, y - dy], [x + w + dx, y - hgt - dy], [x + w, y - hgt]];
  const top = [[x, y - hgt], [x + w, y - hgt], [x + w + dx, y - hgt - dy], [x + dx, y - hgt - dy]];
  // front: vertical gradient, lighter at the top (upper-left light)
  const g = ctx.createLinearGradient(x, y - hgt, x + w * 0.6, y);
  g.addColorStop(0, shade(base, 0.12)); g.addColorStop(1, shade(base, -0.08));
  poly(ctx, front, g);
  poly(ctx, side, shade(base, -0.32));
  poly(ctx, top, shade(base, 0.3));
  if (opts.hatch) hatch(ctx, side, 'rgba(30,20,10,.12)');
  const edge = opts.edge || 'rgba(40,28,14,.45)';
  ctx.lineJoin = 'round';
  poly(ctx, front, null, edge, 0.8); poly(ctx, side, null, edge, 0.8); poly(ctx, top, null, edge, 0.8);
  return { front, side, top, x, y, w, hgt, dx, dy };
}

/** Painterly diagonal hatching inside a polygon. */
function hatch(ctx, pts, color, gap = 4) {
  ctx.save();
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.clip();
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  ctx.strokeStyle = color; ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let s = x0 - (y1 - y0); s < x1; s += gap) { ctx.moveTo(s, y1); ctx.lineTo(s + (y1 - y0), y0); }
  ctx.stroke();
  ctx.restore();
}

function windows(ctx, x, y, w, hgt, cols, rows, color, lit = 0, inset = 6) {
  const cw = (w - inset * 2) / cols, rh = (hgt - inset * 2) / rows;
  let k = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const wx = x + inset + c * cw + cw * 0.22, wy = y - hgt + inset + r * rh + rh * 0.2;
    const on = k++ < lit;
    ctx.fillStyle = on ? C.gold3 : color;
    ctx.fillRect(wx, wy, cw * 0.56, rh * 0.6);
    if (on) { ctx.fillStyle = 'rgba(246,232,194,.35)'; ctx.fillRect(wx - 1.5, wy - 1.5, cw * 0.56 + 3, rh * 0.6 + 3); }
  }
}

/** A gum tree: layered soft canopy blobs with a pale trunk. */
function gum(ctx, x, y, s = 1) {
  ctx.save();
  ctx.globalAlpha = 0.2; ctx.fillStyle = '#4a3418';
  ctx.beginPath(); ctx.ellipse(x + 10 * s, y + 2, 16 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#efe4cf'; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 2 * s, y - 14 * s, x + 2 * s, y - 26 * s); ctx.stroke();
  ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.moveTo(x + 1 * s, y - 16 * s); ctx.lineTo(x + 8 * s, y - 24 * s); ctx.stroke();
  const blobs = [[-8, -28, 10], [4, -34, 11], [10, -26, 9], [-2, -22, 8], [-12, -20, 7]];
  for (const [bx, by, r] of blobs) {
    const g = ctx.createRadialGradient(x + (bx - r * 0.4) * s, y + (by - r * 0.4) * s, 1, x + bx * s, y + by * s, r * s);
    g.addColorStop(0, C.euc3); g.addColorStop(0.6, C.euc5); g.addColorStop(1, C.euc7);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + bx * s, y + by * s, r * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function person(ctx, x, y, color, s = 1, step = 0) {
  ctx.fillStyle = 'rgba(40,28,14,.25)';
  ctx.beginPath(); ctx.ellipse(x + 1.5 * s, y + 0.5, 3.2 * s, 1.1 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 1.6 * s; ctx.lineCap = 'round';
  const sw = Math.sin(step) * 1.6 * s;
  ctx.beginPath(); ctx.moveTo(x, y - 4 * s); ctx.lineTo(x - sw, y); ctx.moveTo(x, y - 4 * s); ctx.lineTo(x + sw, y); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x - 2.2 * s, y - 4 * s); ctx.lineTo(x + 2.2 * s, y - 4 * s); ctx.lineTo(x + 1.6 * s, y - 9.5 * s); ctx.lineTo(x - 1.6 * s, y - 9.5 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c99a72';
  ctx.beginPath(); ctx.arc(x, y - 11.6 * s, 2 * s, 0, Math.PI * 2); ctx.fill();
}

// ------------------------------------------------------------------ the landscape
function landscape(ctx) {
  // sky: warm ivory with a gold glow at the upper left, where the light comes from
  const sky = ctx.createLinearGradient(0, 0, 0, 170);
  sky.addColorStop(0, '#f3ead2'); sky.addColorStop(1, '#e6d7b2');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const sun = ctx.createRadialGradient(70, 20, 4, 70, 20, 340);
  sun.addColorStop(0, 'rgba(246,232,194,.95)'); sun.addColorStop(0.35, 'rgba(230,203,139,.35)'); sun.addColorStop(1, 'rgba(230,203,139,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
  // the sea (right), behind the coast
  const sea = ctx.createLinearGradient(0, 120, 0, H);
  sea.addColorStop(0, '#9cc3bb'); sea.addColorStop(0.35, C.teal3); sea.addColorStop(1, C.teal5);
  ctx.fillStyle = sea; ctx.fillRect(640, 122, W - 640, H - 122);
  ctx.strokeStyle = 'rgba(246,239,220,.5)'; ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const yy = 150 + i * 21, xx = 720 + ((i * 53) % 190);
    ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 9, yy - 2.5, xx + 18, yy); ctx.stroke();
  }
  // distant ranges: two layers of eucalyptus-blue hills
  const hills = (base, amp, col, seed) => {
    ctx.beginPath(); ctx.moveTo(0, base + 40);
    for (let x = 0; x <= 700; x += 10) ctx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x / 90 + seed) * Math.cos(x / 37 + seed * 2)));
    ctx.lineTo(700, base + 40); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  };
  hills(118, 34, 'rgba(110,143,108,.35)', 1.3);
  hills(132, 22, 'rgba(62,90,68,.38)', 4.1);
  // the land: a sandstone plain that curves down to the harbour
  ctx.beginPath();
  ctx.moveTo(0, 128); ctx.lineTo(640, 128);
  ctx.bezierCurveTo(700, 140, 740, 200, 730, 270);
  ctx.bezierCurveTo(722, 330, 690, 380, 700, H);
  ctx.lineTo(0, H); ctx.closePath();
  const land = ctx.createLinearGradient(0, 128, 300, H);
  land.addColorStop(0, '#e3cfa6'); land.addColorStop(0.55, C.sand5); land.addColorStop(1, '#c8a576');
  ctx.fillStyle = land; ctx.fill();
  ctx.save(); ctx.clip();
  // painterly field strokes
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 60; i++) {
    const x = (i * 97) % 720, y = 140 + ((i * 61) % 300), l = 20 + (i % 5) * 9;
    ctx.strokeStyle = i % 3 ? C.sand3 : C.euc3; ctx.lineWidth = 3 + (i % 3);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y - l * 0.12); ctx.stroke();
  }
  ctx.restore();
  // shoreline foam
  ctx.strokeStyle = 'rgba(246,239,220,.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(640, 128); ctx.bezierCurveTo(700, 140, 740, 200, 730, 270); ctx.bezierCurveTo(722, 330, 690, 380, 700, H); ctx.stroke();
}

function roads(ctx) {
  const band = (pts, w) => {
    ctx.strokeStyle = 'rgba(120,90,50,.35)'; ctx.lineWidth = w + 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.stroke();
    ctx.strokeStyle = '#efe2c4'; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.stroke();
    ctx.setLineDash([6, 7]); ctx.strokeStyle = 'rgba(196,154,76,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.stroke(); ctx.setLineDash([]);
  };
  band([[0, 352], [690, 352]], 13);                         // main street in front of the shops
  band([[330, 222], [355, 352]], 10);                       // avenue up to the institutions
  band([[20, 228], [700, 228]], 9);                         // the boulevard of institutions
  band([[600, 352], [760, 382]], 10);                       // the road to the wharf
}

// ------------------------------------------------------------------ buildings
function drawRBA(ctx) {
  // a stepped Art Deco tower in midnight navy and teal with gold fins
  const x = 52, y = 196;
  box(ctx, x, y, 96, 30, 70, C.navy6, { hatch: true });
  box(ctx, x + 14, y - 70, 68, 22, 42, C.teal7, { shadow: false });
  const t = box(ctx, x + 28, y - 112, 40, 14, 30, C.navy6, { shadow: false });
  // gold fins and a sunburst crown
  ctx.strokeStyle = C.gold5; ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) { const fx = x + 12 + i * 18; ctx.beginPath(); ctx.moveTo(fx, y - 6); ctx.lineTo(fx, y - 64); ctx.stroke(); }
  for (let i = 0; i < 3; i++) { const fx = x + 30 + i * 18; ctx.beginPath(); ctx.moveTo(fx, y - 76); ctx.lineTo(fx, y - 106); ctx.stroke(); }
  const cx = t.x + 20 + 7 * DX * 0.5, cy = t.y - 30 - 4;
  ctx.fillStyle = C.gold5; ctx.beginPath(); ctx.arc(cx, cy, 8, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = C.gold3; ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 7; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); ctx.lineTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16); ctx.stroke(); }
  // door
  ctx.fillStyle = C.gold7; ctx.fillRect(x + 40, y - 18, 16, 18);
  ctx.fillStyle = C.gold3; ctx.fillRect(x + 44, y - 15, 8, 15);
}

function drawBank(ctx) {
  // a sandstone banking chamber with columns and a pediment
  const x = 192, y = 212;
  const b = box(ctx, x, y, 110, 30, 52, C.sand3, { hatch: true });
  ctx.fillStyle = shade(C.sand5, -0.05); ctx.fillRect(x - 4, y - 6, 118, 6);
  for (let i = 0; i < 6; i++) {
    const cx = x + 10 + i * 18;
    const g = ctx.createLinearGradient(cx - 4, 0, cx + 4, 0); g.addColorStop(0, '#fbf3e0'); g.addColorStop(1, C.sand5);
    ctx.fillStyle = g; ctx.fillRect(cx - 4, y - 46, 8, 40);
  }
  ctx.fillStyle = 'rgba(60,40,20,.35)'; ctx.fillRect(x + 6, y - 46, 98, 2);
  // pediment
  poly(ctx, [[x - 4, y - 52], [x + 114, y - 52], [x + 55, y - 76]], C.sand3, 'rgba(40,28,14,.45)', 0.8);
  poly(ctx, [[x + 114, y - 52], [x + 114 + b.dx, y - 52 - b.dy], [x + 55 + b.dx, y - 76 - b.dy], [x + 55, y - 76]], shade(C.sand3, 0.25), 'rgba(40,28,14,.45)', 0.8);
  ctx.fillStyle = C.gold5; ctx.beginPath(); ctx.arc(x + 55, y - 62, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.teal7; ctx.fillRect(x + 47, y - 30, 16, 30);
}

function drawGovt(ctx) {
  // the government: stepped wings, a colonnade and an ochre-gold dome
  const x = 362, y = 182;
  box(ctx, x, y, 48, 28, 40, C.ivory, { hatch: true });
  box(ctx, x + 112, y, 48, 28, 40, C.ivory, { hatch: true });
  const c = box(ctx, x + 40, y + 2, 80, 32, 58, '#efe4c8', { hatch: true });
  windows(ctx, x, y, 48, 40, 3, 2, C.teal7);
  windows(ctx, x + 112, y, 48, 40, 3, 2, C.teal7);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#e3d5b4' : '#fbf6e8'; ctx.fillRect(x + 48 + i * 15, y - 48, 7, 46); }
  // drum and dome, lit from the upper left
  const dcx = x + 80 + c.dx * 0.5, dcy = y + 2 - 58 - c.dy * 0.5;
  ctx.fillStyle = '#e3d5b4'; ctx.fillRect(dcx - 24, dcy - 14, 48, 14);
  ctx.fillStyle = 'rgba(40,28,14,.35)'; ctx.fillRect(dcx - 24, dcy - 2, 48, 2);
  const g = ctx.createRadialGradient(dcx - 10, dcy - 30, 2, dcx, dcy - 14, 30);
  g.addColorStop(0, C.gold3); g.addColorStop(0.5, C.gold5); g.addColorStop(1, C.ochre7);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(dcx, dcy - 14, 24, 24, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(40,28,14,.45)'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.strokeStyle = 'rgba(246,232,194,.6)';
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(dcx, dcy - 14, Math.abs(i) * 7 + 0.1, 24, 0, Math.PI, 0); ctx.stroke(); }
  // a plain gold pennant (no real flag)
  ctx.strokeStyle = C.navy7; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(dcx, dcy - 38); ctx.lineTo(dcx, dcy - 58); ctx.stroke();
  poly(ctx, [[dcx, dcy - 58], [dcx + 14, dcy - 54], [dcx, dcy - 50]], C.gold5);
}

function drawFactory(ctx, capacity = 0) {
  // a brick works with a saw-tooth roof and a chimney
  const x = 560, y = 212;
  const b = box(ctx, x, y, 120, 34, 40, C.ochre5, { hatch: true });
  // saw-tooth roof (on the top face)
  for (let i = 0; i < 4; i++) {
    const sx = x + i * 30, sy = y - 40;
    poly(ctx, [[sx, sy], [sx + 30, sy], [sx + 30 + b.dx, sy - b.dy], [sx + b.dx, sy - b.dy - 0]], shade(C.ochre5, 0.25));
    poly(ctx, [[sx + 30, sy], [sx + 30, sy - 14], [sx + 30 + b.dx, sy - 14 - b.dy], [sx + 30 + b.dx, sy - b.dy]], C.teal3, 'rgba(40,28,14,.4)', 0.6);
    poly(ctx, [[sx, sy], [sx + 30, sy - 14], [sx + 30 + b.dx, sy - 14 - b.dy], [sx + b.dx, sy - b.dy]], shade(C.ochre7, 0.15), 'rgba(40,28,14,.4)', 0.6);
  }
  windows(ctx, x, y, 120, 40, 6, 1, C.navy7, 0, 5);
  ctx.fillStyle = C.navy7; ctx.fillRect(x + 50, y - 22, 20, 22);
  // chimney
  box(ctx, x + 98, y - 40 - 6, 12, 10, 50, '#9a4a28', { shadow: false });
  ctx.fillStyle = C.gold5; ctx.fillRect(x + 98, y - 92, 12, 3);
  if (capacity > 0) {
    // an extension bay outlined in gold: capacity the model says has been added
    ctx.save(); ctx.setLineDash([4, 3]); ctx.globalAlpha = 0.35 + 0.6 * capacity;
    const w = 20 + 40 * capacity;
    poly(ctx, [[x - w - 6, y], [x - 6, y], [x - 6, y - 34], [x - w - 6, y - 34]], 'rgba(230,203,139,.35)', C.gold7, 1.2);
    ctx.restore();
  }
}

function drawShops(ctx) {
  // a row of shopfronts with striped awnings in teal and ochre
  const y = 330;
  const colours = [C.teal5, C.ochre5, C.euc5, C.gold5, C.teal7];
  for (let i = 0; i < 5; i++) {
    const x = 380 + i * 36;
    box(ctx, x, y, 34, 26, 40, i % 2 ? '#efe4c8' : C.parch2, { hatch: false });
    ctx.fillStyle = 'rgba(19,36,58,.75)'; ctx.fillRect(x + 4, y - 22, 26, 14);
    ctx.fillStyle = C.gold3; ctx.fillRect(x + 4, y - 22, 26, 2);
    // awning
    const ax = x - 1, ay = y - 24;
    for (let s = 0; s < 6; s++) {
      poly(ctx, [[ax + s * 6, ay - 4], [ax + s * 6 + 6, ay - 4], [ax + s * 6 + 7.5, ay + 4], [ax + s * 6 + 1.5, ay + 4]], s % 2 ? C.ivory : colours[i]);
    }
    ctx.fillStyle = 'rgba(40,28,14,.25)'; ctx.fillRect(ax + 1.5, ay + 4, 36, 2);
    // parapet stepped deco top
    ctx.fillStyle = shade(C.sand5, 0.15); ctx.fillRect(x + 10, y - 46, 14, 6);
  }
}

function drawHouse(ctx, x, y, wall, roof, lit) {
  const w = 54, d = 26, hgt = 26, rh = 16;
  const b = box(ctx, x, y, w, d, hgt, wall, { hatch: false });
  // gable roof: ridge runs along the width
  const rx0 = x + b.dx * 0.5, ry = y - hgt - b.dy * 0.5 - rh;
  poly(ctx, [[x - 3, y - hgt], [x + w + 3, y - hgt], [rx0 + w + 3, ry], [rx0 - 3, ry]], roof, 'rgba(40,28,14,.5)', 0.8);
  poly(ctx, [[x + w + 3, y - hgt], [x + w + b.dx + 3, y - hgt - b.dy], [rx0 + w + 3, ry]], shade(roof, -0.3), 'rgba(40,28,14,.5)', 0.8);
  hatch(ctx, [[x - 3, y - hgt], [x + w + 3, y - hgt], [rx0 + w + 3, ry], [rx0 - 3, ry]], 'rgba(255,240,220,.16)', 3);
  // windows and door; lit windows mean people in work this quarter
  for (let i = 0; i < 2; i++) {
    const on = i < lit;
    ctx.fillStyle = on ? C.gold3 : C.navy7; ctx.fillRect(x + 7 + i * 30, y - 19, 11, 9);
    if (on) { ctx.fillStyle = 'rgba(246,232,194,.4)'; ctx.fillRect(x + 5 + i * 30, y - 21, 15, 13); }
    ctx.strokeStyle = C.ivory; ctx.lineWidth = 0.8; ctx.strokeRect(x + 7 + i * 30, y - 19, 11, 9);
  }
  ctx.fillStyle = C.ochre7; ctx.fillRect(x + 22, y - 14, 8, 14);
  // verandah posts and a little fence
  ctx.strokeStyle = 'rgba(246,239,220,.9)'; ctx.lineWidth = 1;
  ctx.beginPath(); for (let i = 0; i <= 9; i++) { ctx.moveTo(x - 4 + i * 6.6, y + 6); ctx.lineTo(x - 4 + i * 6.6, y + 1); } ctx.moveTo(x - 4, y + 3); ctx.lineTo(x + 56, y + 3); ctx.stroke();
}

function drawHomes(ctx, lit = 1) {
  const walls = [C.ivory, '#e7d3b0', '#f0e2c4', '#e3cfa8'];
  const roofs = [C.ochre7, C.ochre5, '#9a4a28', C.ochre5];
  // a back row on the rise, then the street-front row
  for (let i = 0; i < 3; i++) drawHouse(ctx, 34 + i * 68, 316 - (i % 2) * 4, walls[(i + 2) % 4], roofs[(i + 1) % 4], lit);
  gum(ctx, 240, 322, 0.6);
  for (let i = 0; i < 4; i++) drawHouse(ctx, 26 + i * 76, 396 - (i % 2) * 6, walls[i], roofs[i], lit);
}

function drawPark(ctx) {
  // a small park with an Art Deco rotunda between the main street and the harbour road
  const cx = 540, cy = 404;
  const g = ctx.createRadialGradient(cx - 40, cy - 10, 4, cx, cy, 140);
  g.addColorStop(0, C.euc3); g.addColorStop(1, C.euc5);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, 130, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(239,226,196,.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy, 70, 12, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(40,28,14,.18)'; ctx.beginPath(); ctx.ellipse(cx + 8, cy + 3, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.ivory; ctx.fillRect(cx - 16, cy - 4, 32, 4);
  ctx.strokeStyle = '#efe4cf'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(cx - 14 + i * 7, cy - 4); ctx.lineTo(cx - 14 + i * 7, cy - 20); ctx.stroke(); }
  const d = ctx.createRadialGradient(cx - 6, cy - 30, 1, cx, cy - 22, 18);
  d.addColorStop(0, C.gold3); d.addColorStop(1, C.teal5);
  ctx.fillStyle = d; ctx.beginPath(); ctx.ellipse(cx, cy - 20, 18, 11, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = C.gold5; ctx.beginPath(); ctx.arc(cx, cy - 32, 2, 0, Math.PI * 2); ctx.fill();
  for (const [x, y, s] of [[430, 410, 0.7], [470, 424, 0.6], [640, 412, 0.75], [600, 428, 0.6]]) gum(ctx, x, y, s);
  person(ctx, 500, 410, C.navy6, 0.9); person(ctx, 585, 404, C.ochre7, 0.9);
}

function drawPort(ctx) {
  // a timber wharf, a warehouse and a gantry crane
  poly(ctx, [[700, 362], [890, 362], [905, 352], [715, 352]], '#b08a5a', 'rgba(40,28,14,.5)', 0.8);
  poly(ctx, [[700, 362], [890, 362], [890, 370], [700, 370]], '#7c5a34');
  ctx.strokeStyle = '#5c4024'; ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.moveTo(706 + i * 20, 370); ctx.lineTo(706 + i * 20, 380); ctx.stroke(); }
  box(ctx, 712, 356, 54, 18, 26, C.teal5, { hatch: true });
  // gantry crane
  ctx.strokeStyle = C.ochre5; ctx.lineWidth = 3; ctx.lineCap = 'square';
  ctx.beginPath(); ctx.moveTo(800, 356); ctx.lineTo(806, 300); ctx.moveTo(830, 356); ctx.lineTo(824, 300); ctx.moveTo(796, 300); ctx.lineTo(870, 300); ctx.stroke();
  ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(803, 330); ctx.lineTo(827, 316); ctx.moveTo(803, 316); ctx.lineTo(827, 330); ctx.moveTo(856, 300); ctx.lineTo(856, 322); ctx.stroke();
  ctx.fillStyle = C.navy6; ctx.fillRect(850, 322, 12, 7);
}

function drawShip(ctx, x, y, cargo = 0.5, bob = 0) {
  const yy = y + bob;
  ctx.fillStyle = 'rgba(11,63,74,.35)'; ctx.beginPath(); ctx.ellipse(x + 4, yy + 3, 50, 5, 0, 0, Math.PI * 2); ctx.fill();
  poly(ctx, [[x - 46, yy - 10], [x + 44, yy - 10], [x + 36, yy + 2], [x - 40, yy + 2]], C.navy7, 'rgba(0,0,0,.4)', 0.8);
  ctx.fillStyle = C.ochre7; ctx.fillRect(x - 41, yy - 2, 77, 3);
  box(ctx, x + 22, yy - 10, 14, 8, 16, C.ivory, { shadow: false });
  // containers: how many follows the export flow
  const n = Math.round(1 + cargo * 7);
  const cols = [C.ochre5, C.teal5, C.gold5, C.euc5];
  for (let i = 0; i < n; i++) {
    const cx = x - 40 + (i % 4) * 15, cy = yy - 10 - Math.floor(i / 4) * 7;
    box(ctx, cx, cy, 14, 6, 7, cols[i % 4], { shadow: false, edge: 'rgba(0,0,0,.3)' });
  }
}

function drawSite(ctx) {
  // a cleared building plot with a concrete slab
  poly(ctx, [[478, 270], [560, 270], [580, 258], [498, 258]], '#c9b08a', 'rgba(80,60,30,.5)', 0.8);
  ctx.save(); ctx.setLineDash([2, 3]); ctx.strokeStyle = C.ochre7; ctx.lineWidth = 1;
  poly(ctx, [[474, 274], [566, 274], [588, 260], [496, 260]], null, C.ochre7, 1);
  ctx.restore();
}

const TREES = [[178, 226, 0.8], [330, 206, 0.9], [540, 196, 0.8], [20, 236, 0.9], [356, 332, 0.8], [600, 338, 0.85], [690, 300, 0.75], [312, 300, 0.7], [16, 318, 0.75]];

// Each participant draws itself (used both for the full scene and the focus layer).
const ACTOR_DRAW = {
  rba: (ctx) => drawRBA(ctx),
  bank: (ctx) => drawBank(ctx),
  govt: (ctx) => drawGovt(ctx),
  factory: (ctx) => drawFactory(ctx),
  build: (ctx) => drawSite(ctx),
  shop: (ctx) => drawShops(ctx),
  homes: (ctx) => drawHomes(ctx),
  port: (ctx) => drawPort(ctx),
  world: () => {},
};
const ORDER = ['rba', 'govt', 'bank', 'factory', 'build', 'port', 'shop', 'homes'];

/** The whole still town (everything that does not move), in back-to-front order. */
export function drawTown(ctx) {
  landscape(ctx);
  roads(ctx);
  for (const t of TREES.filter((t) => t[1] < 240)) gum(ctx, ...t);
  drawRBA(ctx); drawGovt(ctx); drawBank(ctx); drawFactory(ctx);
  drawSite(ctx);
  for (const t of TREES.filter((t) => t[1] >= 240 && t[1] < 330)) gum(ctx, ...t);
  drawPort(ctx); drawShops(ctx); drawPark(ctx);
  for (const t of TREES.filter((t) => t[1] >= 330)) gum(ctx, ...t);
  drawHomes(ctx, 1);
  // Art Deco frame: a soft vignette and a thin double gold rule
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
  v.addColorStop(0, 'rgba(60,40,15,0)'); v.addColorStop(1, 'rgba(60,40,15,.22)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

/** A parchment veil over the town, with the participants in focus redrawn on top and haloed. */
export function drawFocus(ctx, focus) {
  ctx.fillStyle = 'rgba(239,229,205,.5)';
  ctx.fillRect(0, 0, W, H);
  for (const id of ORDER) {
    if (!focus.includes(id)) continue;
    const [hx, hy, rx, ry] = PLACES[id].halo;
    const g = ctx.createRadialGradient(hx, hy, 2, hx, hy, rx);
    g.addColorStop(0, 'rgba(230,203,139,.85)'); g.addColorStop(1, 'rgba(230,203,139,0)');
    ctx.save(); ctx.translate(hx, hy); ctx.scale(1, ry / rx); ctx.translate(-hx, -hy);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ACTOR_DRAW[id](ctx);
    if (id === 'shop') for (const t of TREES.filter((t) => t[1] >= 330 && t[0] > 340 && t[0] < 620)) gum(ctx, ...t);
  }
}

// ------------------------------------------------------------------ flows

/** Quadratic arc between two participants; workers walk low, money and signals arc over the town. */
export function flowPath(from, to, kind) {
  const a = PLACES[from], b = PLACES[to];
  if (!a || !b) return null;
  const ax = a.x, ay = a.y - 6, bx = b.x, by = b.y - 6;
  const dist = Math.hypot(bx - ax, by - ay);
  const lift = kind === 'workers' ? 8 : 34 + dist * 0.16;
  const cx = (ax + bx) / 2, cy = Math.min(ay, by) - lift;
  return { ax, ay, cx, cy, bx, by };
}
const at = (p, t) => {
  const u = 1 - t;
  return [u * u * p.ax + 2 * u * t * p.cx + t * t * p.bx, u * u * p.ay + 2 * u * t * p.cy + t * t * p.by];
};
const tangent = (p, t) => [2 * (1 - t) * (p.cx - p.ax) + 2 * t * (p.bx - p.cx), 2 * (1 - t) * (p.cy - p.ay) + 2 * t * (p.by - p.cy)];

const KIND_COLOUR = { money: C.gold5, loan: C.teal5, tax: C.ochre5, goods: C.ochre7, workers: C.navy6, rate: C.teal5 };

function token(ctx, kind, x, y, s, phase) {
  if (kind === 'money' || kind === 'loan' || kind === 'tax') {
    const rim = kind === 'loan' ? C.teal7 : kind === 'tax' ? C.ochre7 : C.gold7;
    ctx.fillStyle = 'rgba(40,28,14,.25)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 3, 4.5 * s, 2 * s, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(x - 1.5 * s, y - 1.5 * s, 0.5, x, y, 5 * s);
    g.addColorStop(0, C.gold1); g.addColorStop(0.55, kind === 'loan' ? C.teal3 : C.gold5); g.addColorStop(1, rim);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 5 * s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.stroke();
  } else if (kind === 'goods') {
    box(ctx, x - 4 * s, y + 3 * s, 8 * s, 6 * s, 7 * s, C.ochre5, { shadow: false, edge: 'rgba(40,28,14,.6)' });
  } else if (kind === 'workers') {
    person(ctx, x, y + 6, C.navy6, 1.15, phase * 14);
  } else if (kind === 'rate') {
    ctx.strokeStyle = C.teal5; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 4 * s, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(23,112,122,.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 8 * s, 0, Math.PI * 2); ctx.stroke();
  }
}

/**
 * Draw one flow. `reveal` 0..1 draws the trail in; `t` is seconds (for moving tokens); `still`
 * draws an arrow with evenly spaced tokens and no motion. Width and token count follow intensity.
 */
export function drawFlow(ctx, f, { t = 0, reveal = 1, still = false, ghost = false } = {}) {
  const p = flowPath(f.from, f.to, f.kind);
  if (!p) return;
  const col = KIND_COLOUR[f.kind] || C.gold5;
  const inten = ghost ? 0.3 : f.intensity ?? 0.5;
  const width = ghost ? 1.5 : f.kind === 'rate' ? 2.5 + 4 * inten : 2 + 9 * inten;
  const end = Math.max(0.001, Math.min(1, reveal));
  // trail: a soft wide wash with a crisp core (a dashed hollow line for theory-only flows)
  const trail = (w, style, dash) => {
    ctx.save();
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(p.ax, p.ay);
    const N = 28;
    for (let i = 1; i <= N * end; i++) { const [x, y] = at(p, i / N); ctx.lineTo(x, y); }
    ctx.stroke(); ctx.restore();
  };
  if (ghost) { trail(width, rgba(col.length === 7 ? col : '#c49a4c', 0.3), [3, 5]); return; }
  if (f.theory) { trail(3, rgba(col, 0.75), [7, 6]); }
  else { trail(width + 6, 'rgba(246,239,220,.55)'); trail(width, rgba(col, 0.38 + 0.4 * inten)); }
  // arrowhead at the end of the revealed trail
  if (end > 0.95) {
    const [x, y] = at(p, 0.96), [tx, ty] = tangent(p, 0.96);
    const a = Math.atan2(ty, tx), s = f.theory ? 8 : 7 + width * 0.6;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    poly(ctx, [[s * 0.6, 0], [-s * 0.6, -s * 0.55], [-s * 0.3, 0], [-s * 0.6, s * 0.55]], f.theory ? 'rgba(246,239,220,.9)' : col, f.theory ? rgba(col, 0.9) : 'rgba(40,28,14,.5)', 1);
    ctx.restore();
  }
  // tokens: how many travel together follows the model's change
  const n = f.theory ? 3 : Math.max(1, Math.round(1 + 9 * inten));
  for (let k = 0; k < n; k++) {
    let u;
    if (still) u = (k + 0.5) / n * 0.88 + 0.04;
    else u = ((t * 0.16 + k / n) % 1);
    if (u > end) continue;
    const [x, y] = at(p, u);
    ctx.save(); if (f.theory) ctx.globalAlpha = 0.7;
    token(ctx, f.kind, x, y, f.kind === 'workers' ? 1 : 0.85 + 0.35 * inten, u);
    ctx.restore();
  }
}

// ------------------------------------------------------------------ props (scaled by the model)

/**
 * Draw the frame's props. Each prop has an `intensity` (0.08..1, 0.5 = usual) from the story script.
 */
export function drawProps(ctx, props, { t = 0, still = false, reveal = 1 } = {}) {
  for (const pr of props) {
    const k = pr.theory ? 0.5 : pr.intensity ?? 0.5;
    const grow = Math.min(1, reveal);
    const amt = Math.max(0, (k - 0.5) * 2) * grow;  // extra activity above usual (0..1)
    const less = Math.max(0, (0.5 - k) * 2) * grow;  // activity below usual (0..1)
    switch (pr.id) {
      case 'crane': crane(ctx, 488, 266, amt, pr.theory); break;
      case 'road': if (amt > 0 || pr.theory) roadExtension(ctx, pr.theory ? 0.4 : amt); break;
      case 'crowd': crowd(ctx, k, t, still); break;
      case 'smoke': smoke(ctx, 664, 125, k, t, still); break;
      case 'lights': drawHomes(ctx, k >= 0.5 ? 2 : k > 0.3 ? 1 : 0); break;
      case 'pricetag': priceTag(ctx, 612, 300, k, pr.theory); break;
      case 'wallet': coinStack(ctx, 300, 330, k); break;
      case 'ship': drawShip(ctx, 885, 252, k, still ? 0 : Math.sin(t * 1.4) * 1.2); break;
      case 'coin': bigCoin(ctx, 900, 334, pr.theory ? 0 : pr.dir, t, still); break;
      case 'houseprice': riseArrow(ctx, 150, 330, k, pr.theory); break;
      case 'capacity': drawFactory(ctx, pr.theory ? 0.4 : Math.max(0.15, amt)); break;
      case 'school': school(ctx, k); break;
      case 'gear': gear(ctx, 640, 118, k, still ? 0 : t); break;
      default: break;
    }
    void less;
  }
}

function crane(ctx, x, y, amt, theory) {
  // a tower crane and a rising frame: the number of floors follows the investment change
  const floors = theory ? 1 : Math.round(amt * 4);
  for (let i = 0; i < floors; i++) {
    const b = box(ctx, x + 6, y - i * 13, 46, 18, 13, i % 2 ? '#d9cbb0' : '#c9b48e', { shadow: i === 0, edge: 'rgba(60,40,20,.7)' });
    ctx.strokeStyle = 'rgba(60,40,20,.55)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); for (let k = 1; k < 4; k++) { ctx.moveTo(b.x + k * 11.5, b.y); ctx.lineTo(b.x + k * 11.5, b.y - 13); } ctx.stroke();
  }
  const ht = 78 + amt * 60;
  const mast = (w, col) => {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'square';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - ht); ctx.moveTo(x - 30, y - ht + 4); ctx.lineTo(x + 62, y - ht + 4); ctx.stroke();
  };
  mast(5, 'rgba(60,40,20,.75)'); mast(3, C.gold5);
  ctx.strokeStyle = C.gold7; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i < ht; i += 8) { ctx.moveTo(x - 2, y - i); ctx.lineTo(x + 2, y - i - 8); }
  ctx.moveTo(x, y - ht - 10); ctx.lineTo(x - 26, y - ht + 4); ctx.moveTo(x, y - ht - 10); ctx.lineTo(x + 56, y - ht + 4);
  ctx.moveTo(x + 40, y - ht + 4); ctx.lineTo(x + 40, y - ht + 34); ctx.stroke();
  ctx.fillStyle = C.navy6; ctx.fillRect(x - 30, y - ht + 2, 9, 8);
  ctx.fillStyle = C.gold5; ctx.fillRect(x - 3, y - ht - 2, 7, 7);
  box(ctx, x + 34, y - ht + 40, 12, 6, 6, C.ochre5, { shadow: false });
}

function roadExtension(ctx, amt) {
  ctx.strokeStyle = '#efe2c4'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(560, 268); ctx.lineTo(560 + 120 * amt, 268 + 40 * amt); ctx.stroke();
  ctx.setLineDash([5, 5]); ctx.strokeStyle = C.gold7; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(560, 268); ctx.lineTo(560 + 120 * amt, 268 + 40 * amt); ctx.stroke(); ctx.setLineDash([]);
}

function crowd(ctx, k, t, still) {
  // shoppers on the footpath: the number follows the spending change
  const n = Math.round(1 + 9 * k);
  const cols = [C.navy6, C.ochre7, C.teal7, C.euc7, C.gold7];
  for (let i = 0; i < n; i++) {
    const base = 384 + ((i * 37) % 176);
    const x = still ? base : 384 + ((base - 384 + t * (i % 2 ? 9 : -7)) % 176 + 176) % 176;
    person(ctx, x, 344 + (i % 3) * 2, cols[i % cols.length], 1.05, still ? 0 : t * 6 + i);
  }
}

function smoke(ctx, x, y, k, t, still) {
  const n = Math.round(2 + 6 * k);
  for (let i = 0; i < n; i++) {
    const ph = still ? i / n : ((t * 0.25 + i / n) % 1);
    const r = 5 + ph * (10 + 10 * k);
    ctx.fillStyle = `rgba(246,239,220,${0.75 * (1 - ph)})`;
    ctx.beginPath(); ctx.arc(x + ph * 46 + Math.sin(i * 2) * 3, y - ph * 40, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(120,100,80,${0.25 * (1 - ph)})`; ctx.lineWidth = 0.8; ctx.stroke();
  }
}

function priceTag(ctx, x, y, k, theory) {
  // a swing tag over the shops; it swells and warms as the model's price change grows
  const s = 0.8 + 0.8 * Math.abs(k - 0.5) * 2;
  const col = theory ? C.gold5 : k > 0.52 ? C.ochre5 : k < 0.48 ? C.teal5 : C.gold5;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.2); ctx.scale(s, s);
  ctx.strokeStyle = C.gold7; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-24, -10); ctx.stroke();
  poly(ctx, [[-14, -7], [14, -7], [14, 7], [-14, 7], [-20, 0]], col, 'rgba(40,28,14,.6)', 1);
  ctx.fillStyle = C.ivory; ctx.beginPath(); ctx.arc(-14, 0, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function coinStack(ctx, x, y, k) {
  const n = Math.round(1 + 8 * k);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = C.gold7; ctx.beginPath(); ctx.ellipse(x, y - i * 3.5 + 1.5, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i === n - 1 ? C.gold3 : C.gold5; ctx.beginPath(); ctx.ellipse(x, y - i * 3.5, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function bigCoin(ctx, x, y, dir, t, still) {
  const g = ctx.createRadialGradient(x - 5, y - 5, 1, x, y, 16);
  g.addColorStop(0, C.gold1); g.addColorStop(0.6, C.gold5); g.addColorStop(1, C.gold7);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.gold7; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.stroke();
  if (dir) {
    const off = still ? 0 : Math.sin(t * 2) * 2;
    ctx.save(); ctx.translate(x + 24, y + off); if (dir < 0) ctx.scale(1, -1);
    poly(ctx, [[0, -12], [8, 0], [3, 0], [3, 10], [-3, 10], [-3, 0], [-8, 0]], dir > 0 ? C.euc5 : C.ochre5, 'rgba(40,28,14,.5)', 1);
    ctx.restore();
  }
}

function riseArrow(ctx, x, y, k, theory) {
  const up = theory || k >= 0.5, s = 0.7 + Math.abs(k - 0.5) * 1.6;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, up ? s : -s);
  poly(ctx, [[0, -16], [10, -2], [4, -2], [4, 12], [-4, 12], [-4, -2], [-10, -2]], up ? C.euc5 : C.ochre5, 'rgba(40,28,14,.5)', 1);
  ctx.restore();
}

function school(ctx, k) {
  const x = 250, y = 296;
  box(ctx, x, y, 46, 20, 24, C.parch2, { hatch: true });
  poly(ctx, [[x - 3, y - 24], [x + 49, y - 24], [x + 23, y - 38]], C.teal5, 'rgba(40,28,14,.45)', 0.8);
  ctx.fillStyle = C.gold5; ctx.beginPath(); ctx.arc(x + 23, y - 30, 2.5, 0, Math.PI * 2); ctx.fill();
  const n = Math.round(1 + 4 * k);
  for (let i = 0; i < n; i++) person(ctx, x + 6 + i * 9, y + 10, C.navy6, 0.9, 0);
}

function gear(ctx, x, y, k, t) {
  const r = 10 + 8 * k, teeth = 10;
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * (0.4 + k));
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) { const a = i * Math.PI / teeth, rr = i % 2 ? r : r + 4; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.closePath();
  const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, r + 4); g.addColorStop(0, C.gold3); g.addColorStop(1, C.gold7);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(40,28,14,.5)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = C.parch; ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** The ship is part of the harbour even when it is not the subject of a step. */
export function drawAmbient(ctx, { t = 0, still = false } = {}) {
  drawShip(ctx, 885, 252, 0.4, still ? 0 : Math.sin(t * 1.4) * 1.2);
}
