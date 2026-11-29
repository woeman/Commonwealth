// Procedural placeholder sprites for the living world (v0.3).
//
// Until the commissioned sprites arrive (docs/ART_PACK_02.md), every entry in the sprite registry
// (src/assets/sprites.js) is painted here in code, in the painting's manner: a 30-degree elevated
// oblique view, light from the upper left (lit fronts and roofs, shaded right-hand sides, shadows
// cast to the lower right by the renderer), a warm late-afternoon palette sampled from the painting,
// fine umber outlines and a little seeded brush texture so that flat shapes read as paint.
//
// Sprites are drawn once per (sprite, stage, variant, state, resolution) into small offscreen
// canvases and cached; the renderer only blits them. Coordinates are mpx with the origin at the
// sprite's ground anchor.

import { SPRITES } from '../../../assets/sprites.js';
import { prng } from './rand.js';

const TAU = Math.PI * 2;

// palette sampled from the Art Pack 01 painting (see docs/ART_ASSET_MANIFEST.md, section 2.2)
export const PAL = {
  cream: '#ecdfc2', creamShade: '#c9b48e', sandstone: '#d9b47c', sandShade: '#b08854',
  brick: '#a9543a', brickShade: '#7d3a28', terracotta: '#c0573a', terraShade: '#8d3b27',
  iron: '#9aa4a6', ironShade: '#6c777b', slate: '#5d6b72',
  teal: '#3d7682', tealLight: '#6fa7ad', tealShade: '#264f59', glass: '#7fb2b8',
  gold: '#c9a052', goldLight: '#ecd08a', navy: '#14263a', umber: '#2b2119',
  eucalyptus: '#6d8b55', eucDark: '#45633c', grass: '#86a64f', wheat: '#d8b45a',
  ochre: '#c27a3e', ochreDark: '#8f4f26', red: '#b3412e', concrete: '#b9b3a6', concreteShade: '#8d887d',
  white: '#f3efe4', window: '#f6d487', windowDark: '#3a4650', solar: '#27405f', solarLight: '#5d84b0',
  yellow: '#e0a93a', orange: '#d77a2d',
};
const OUTLINE = 'rgba(43,33,25,0.55)';

// ------------------------------------------------------------------ primitives (oblique 30 degrees)
const DX = 0.62, DY = 0.42; // depth direction: up and to the right

/** A box: front face w x h standing on (x, y), depth d receding up-right. */
function prism(g, x, y, w, d, h, c) {
  const x0 = x - w / 2, x1 = x + w / 2, ox = d * DX, oy = d * DY;
  // side (shaded)
  g.fillStyle = c.side;
  g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 + ox, y - oy); g.lineTo(x1 + ox, y - oy - h); g.lineTo(x1, y - h); g.closePath(); g.fill();
  // front (lit)
  g.fillStyle = c.front;
  g.fillRect(x0, y - h, w, h);
  // top
  if (c.top) {
    g.fillStyle = c.top;
    g.beginPath(); g.moveTo(x0, y - h); g.lineTo(x1, y - h); g.lineTo(x1 + ox, y - h - oy); g.lineTo(x0 + ox, y - h - oy); g.closePath(); g.fill();
  }
  if (c.outline !== false) {
    g.strokeStyle = OUTLINE; g.lineWidth = 0.35;
    g.beginPath(); g.rect(x0, y - h, w, h); g.moveTo(x1, y); g.lineTo(x1 + ox, y - oy); g.lineTo(x1 + ox, y - oy - h); g.lineTo(x1, y - h);
    if (c.top) { g.moveTo(x0, y - h); g.lineTo(x0 + ox, y - h - oy); g.lineTo(x1 + ox, y - h - oy); }
    g.stroke();
  }
  // a soft highlight down the lit left edge
  g.strokeStyle = 'rgba(255,246,220,0.35)'; g.lineWidth = 0.4;
  g.beginPath(); g.moveTo(x0 + 0.25, y - 0.3); g.lineTo(x0 + 0.25, y - h + 0.3); g.stroke();
}

/** Gable roof over a prism: ridge runs left-right. */
function gable(g, x, y, w, d, h, rh, col, shade) {
  const x0 = x - w / 2 - 0.4, x1 = x + w / 2 + 0.4, ox = d * DX, oy = d * DY, top = y - h;
  // front slope (lit)
  g.fillStyle = col;
  g.beginPath(); g.moveTo(x0, top + 0.3); g.lineTo(x1, top + 0.3); g.lineTo(x1 + ox / 2, top - oy / 2 - rh); g.lineTo(x0 + ox / 2, top - oy / 2 - rh); g.closePath(); g.fill();
  // back slope (in shade, partly visible)
  g.fillStyle = shade;
  g.beginPath(); g.moveTo(x0 + ox / 2, top - oy / 2 - rh); g.lineTo(x1 + ox / 2, top - oy / 2 - rh); g.lineTo(x1 + ox, top - oy); g.lineTo(x0 + ox, top - oy); g.closePath(); g.fill();
  // gable end on the right
  g.fillStyle = shade;
  g.beginPath(); g.moveTo(x1, top + 0.3); g.lineTo(x1 + ox, top - oy); g.lineTo(x1 + ox / 2, top - oy / 2 - rh); g.closePath(); g.fill();
  g.strokeStyle = OUTLINE; g.lineWidth = 0.3;
  g.beginPath(); g.moveTo(x0, top + 0.3); g.lineTo(x0 + ox / 2, top - oy / 2 - rh); g.lineTo(x1 + ox / 2, top - oy / 2 - rh); g.lineTo(x1, top + 0.3); g.stroke();
}

/** Cylinder (tank, silo) standing on (x, y). */
function cylinder(g, x, y, r, h, body, shade, cap) {
  const ry = r * 0.42;
  const gr = g.createLinearGradient(x - r, 0, x + r, 0);
  gr.addColorStop(0, body); gr.addColorStop(0.35, lighten(body, 0.18)); gr.addColorStop(1, shade);
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(x - r, y - h); g.lineTo(x - r, y); g.ellipse(x, y, r, ry, 0, Math.PI, 0, true); g.lineTo(x + r, y - h); g.closePath(); g.fill();
  g.fillStyle = cap || lighten(body, 0.25);
  g.beginPath(); g.ellipse(x, y - h, r, ry, 0, 0, TAU); g.fill();
  g.strokeStyle = OUTLINE; g.lineWidth = 0.3;
  g.beginPath(); g.ellipse(x, y - h, r, ry, 0, 0, TAU); g.moveTo(x - r, y - h); g.lineTo(x - r, y); g.moveTo(x + r, y - h); g.lineTo(x + r, y); g.stroke();
}

function windows(g, x0, y0, cols, rows, cw, ch, gx, gy, litShare, rnd, dark) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const lit = !dark && rnd() < litShare;
    g.fillStyle = lit ? PAL.window : PAL.windowDark;
    g.globalAlpha = lit ? 0.95 : 0.55;
    g.fillRect(x0 + c * (cw + gx), y0 + r * (ch + gy), cw, ch);
  }
  g.globalAlpha = 1;
}

function tree(g, x, y, s, rnd) {
  g.fillStyle = 'rgba(20,28,20,0.25)';
  g.beginPath(); g.ellipse(x + s * 0.5, y + 0.2, s * 0.9, s * 0.35, 0, 0, TAU); g.fill();
  g.fillStyle = PAL.umber; g.fillRect(x - 0.2, y - s * 0.9, 0.4, s * 0.9);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? PAL.eucalyptus : PAL.eucDark;
    g.beginPath(); g.arc(x + (rnd() - 0.5) * s, y - s * (1 + rnd() * 0.6), s * (0.45 + rnd() * 0.25), 0, TAU); g.fill();
  }
  g.fillStyle = 'rgba(232,240,190,0.35)';
  g.beginPath(); g.arc(x - s * 0.3, y - s * 1.4, s * 0.3, 0, TAU); g.fill();
}

function lighten(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.round(v + (255 - v) * k);
  return `rgb(${f(r)},${f(gg)},${f(b)})`;
}

/** Seeded brush texture over whatever has been painted (keeps flat shapes painterly). */
function brush(g, w, h, rnd, strength = 0.5) {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 26 * strength * (w * h) / 400; i++) {
    const x = (rnd() - 0.5) * w, y = -rnd() * h;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(255,244,214,0.16)' : 'rgba(60,40,25,0.14)';
    g.lineWidth = 0.4 + rnd() * 0.5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1 + rnd() * 2.5, y - 0.4 + rnd() * 0.8); g.stroke();
  }
  g.restore();
}

// ------------------------------------------------------------------ building painters
// Each painter draws a COMPLETE building. o: { variant, expanded, dark (idle/no lights), rnd }
const P = {
  houses(g, o) {
    const n = o.expanded ? 6 : 4 + (o.variant % 2);
    // the street (ground dressing: Art Pack 02 puts it on the pad, so a sheet can ask for it alone)
    if (o.ground !== false) {
      g.fillStyle = 'rgba(120,112,98,0.8)';
      g.beginPath(); g.moveTo(-17, 1.5); g.lineTo(17, 1.5); g.lineTo(19, -0.5); g.lineTo(-15, -0.5); g.closePath(); g.fill();
    }
    if (o.ground === 'only') return;
    const roofs = [[PAL.terracotta, PAL.terraShade], [PAL.iron, PAL.ironShade], [PAL.terracotta, PAL.terraShade], [PAL.slate, PAL.navy]];
    const spots = [[-12, -2], [-4, -3], [4, -2], [12, -3], [-8, -9], [8, -9]];
    const order = spots.slice(0, n).sort((a, b) => a[1] - b[1]);
    for (const [i, [x, y]] of order.entries()) {
      if (o.rnd() < 0.6) tree(g, x + 4.2, y - 0.4, 1.8, o.rnd);
      const [rc, rs] = roofs[(i + o.variant) % roofs.length];
      prism(g, x, y, 6.4, 4.4, 3.6, { front: PAL.cream, side: PAL.creamShade });
      gable(g, x, y, 6.4, 4.4, 3.6, 2.2, rc, rs);
      windows(g, x - 2.4, y - 2.6, 2, 1, 1, 1, 2.6, 0, 0.5, o.rnd, o.dark);
      g.fillStyle = PAL.brickShade; g.fillRect(x - 0.4, y - 1.8, 0.9, 1.8);
    }
    if (o.expanded) for (let i = 0; i < 3; i++) tree(g, -14 + i * 13, -12, 1.6, o.rnd);
  },
  townhouses(g, o) {
    const n = o.expanded ? 6 : 4;
    g.fillStyle = 'rgba(120,112,98,0.8)'; g.fillRect(-16, 0, 32, 1.6);
    for (let i = 0; i < n; i++) {
      const x = -12 + i * (24 / (n - 1)), y = -1;
      prism(g, x, y, 5, 5, 7, { front: i % 2 ? PAL.sandstone : PAL.cream, side: PAL.sandShade });
      gable(g, x, y, 5, 5, 7, 2, i % 2 ? PAL.iron : PAL.terracotta, i % 2 ? PAL.ironShade : PAL.terraShade);
      windows(g, x - 1.8, y - 6, 2, 2, 1, 1.1, 1.6, 1.6, 0.55, o.rnd, o.dark);
    }
  },
  apartments(g, o) {
    const h = o.expanded ? 34 : 26;
    if (o.expanded) {
      prism(g, 9, -6, 8, 6, 18, { front: PAL.cream, side: PAL.creamShade, top: PAL.concrete });
      windows(g, 6, -22, 3, 6, 1.1, 1.3, 0.9, 1.3, 0.5, o.rnd, o.dark);
    }
    prism(g, 0, 0, 14, 8, h, { front: o.variant % 2 ? PAL.sandstone : PAL.cream, side: o.variant % 2 ? PAL.sandShade : PAL.creamShade, top: PAL.concrete });
    windows(g, -5.6, -h + 2.5, 5, Math.floor((h - 5) / 2.6), 1.2, 1.4, 1.1, 1.2, 0.55, o.rnd, o.dark);
    // Deco parapet and roof garden
    g.fillStyle = PAL.gold; g.fillRect(-7, -h - 0.8, 14, 0.8);
    prism(g, 1, -h, 6, 4, 2.5, { front: PAL.creamShade, side: PAL.sandShade, top: PAL.concrete, outline: false });
    g.fillStyle = PAL.eucalyptus; g.beginPath(); g.arc(-4, -h - 1, 1.3, 0, TAU); g.arc(5.5, -h - 1.6, 1.1, 0, TAU); g.fill();
    g.fillStyle = PAL.teal; g.fillRect(-1.5, -3, 3, 3);
  },
  tower(g, o) {
    const h = o.expanded ? 60 : 46;
    const glass = o.variant % 3 !== 1;
    const body = glass ? PAL.teal : PAL.sandstone, side = glass ? PAL.tealShade : PAL.sandShade;
    prism(g, 0, 0, 12, 8, h * 0.72, { front: body, side, top: PAL.concrete });
    prism(g, 0.6, -h * 0.72, 9, 6, h * 0.16, { front: body, side, top: PAL.concrete });
    prism(g, 1.1, -h * 0.88, 6, 4, h * 0.07, { front: PAL.gold, side: '#9c7a3a', top: PAL.goldLight });
    // spire
    g.strokeStyle = PAL.gold; g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(2.4, -h * 0.95); g.lineTo(2.4, -h - 4); g.stroke();
    // Deco fins (vertical lines) and windows
    g.strokeStyle = glass ? 'rgba(200,235,235,0.5)' : 'rgba(255,240,210,0.45)'; g.lineWidth = 0.3;
    for (let i = -4; i <= 4; i += 2) { g.beginPath(); g.moveTo(i, -1); g.lineTo(i, -h * 0.72 + 1); g.stroke(); }
    windows(g, -5, -h * 0.72 + 2, 5, Math.floor(h * 0.72 / 2.6) - 1, 1.1, 1.2, 1.1, 1.4, glass ? 0.45 : 0.6, o.rnd, o.dark);
    if (glass) { g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(-6, -2); g.lineTo(-6, -h * 0.5); g.lineTo(-3, -h * 0.72); g.lineTo(-3, -2); g.fill(); }
  },
  office(g, o) {
    const h = o.expanded ? 28 : 20;
    prism(g, 0, 0, 20, 10, h, { front: PAL.cream, side: PAL.creamShade, top: PAL.concrete });
    windows(g, -8.5, -h + 2.5, 7, Math.floor((h - 6) / 2.6), 1.4, 1.3, 1.1, 1.3, 0.6, o.rnd, o.dark);
    // awnings at street level
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? PAL.teal : PAL.terracotta; g.fillRect(-9 + i * 4.6, -4, 3.8, 1.2); }
    g.fillStyle = PAL.gold; g.fillRect(-10, -h - 0.6, 20, 0.6);
  },
  factory(g, o) {
    const w = o.expanded ? 36 : 28;
    prism(g, 0, 0, w, 12, 9, { front: PAL.brick, side: PAL.brickShade });
    // saw-tooth roof
    const n = o.expanded ? 6 : 5;
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + i * (w / n), x1 = x0 + w / n;
      g.fillStyle = PAL.iron;
      g.beginPath(); g.moveTo(x0, -9); g.lineTo(x1, -9); g.lineTo(x1 + 12 * DX * 0.5, -9 - 12 * DY * 0.5 - 3); g.lineTo(x0 + 12 * DX * 0.5, -9 - 12 * DY * 0.5); g.closePath(); g.fill();
      g.fillStyle = 'rgba(180,215,220,0.8)';
      g.fillRect(x1 + 12 * DX * 0.5 - 0.6, -9 - 12 * DY * 0.5 - 3, 0.6, 3);
    }
    windows(g, -w / 2 + 1.5, -7, Math.floor(w / 3.2), 1, 1.6, 2.4, 1.5, 0, 0.6, o.rnd, o.dark);
    // chimney (smoke emitter near its top)
    const cx = w / 2 - 4;
    g.fillStyle = PAL.brickShade; g.fillRect(cx, -24, 2.6, 18);
    g.fillStyle = PAL.brick; g.fillRect(cx, -24, 1.4, 18);
    g.fillStyle = PAL.umber; g.fillRect(cx - 0.2, -24.6, 3, 0.8);
    g.fillStyle = PAL.concrete; g.fillRect(-w / 2 - 2, -0.2, 6, 1.2);
  },
  works(g, o) {
    prism(g, -8, 0, 18, 10, 10, { front: PAL.concrete, side: PAL.concreteShade, top: PAL.iron });
    cylinder(g, 9, -2, 4, 9, PAL.iron, PAL.ironShade);
    cylinder(g, 15, 1, 3.2, 7, PAL.cream, PAL.creamShade);
    if (o.expanded) cylinder(g, 3, 2, 3, 6, PAL.iron, PAL.ironShade);
    g.fillStyle = PAL.slate; g.fillRect(-12, -28, 2.2, 18);
    g.fillStyle = PAL.red; g.fillRect(-12, -26, 2.2, 1); g.fillRect(-12, -22, 2.2, 1);
    g.strokeStyle = PAL.umber; g.lineWidth = 0.5;
    g.beginPath(); g.moveTo(-2, -10); g.lineTo(9, -12); g.stroke();
    windows(g, -15, -7, 5, 1, 1.3, 1.6, 1.6, 0, 0.6, o.rnd, o.dark);
  },
  minehead(g, o) {
    // stepped pit bench
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? PAL.ochre : PAL.ochreDark;
      g.beginPath(); g.ellipse(-4, -2 + i * 0.6, 15 - i * 3, 6 - i * 1.2, 0, 0, TAU); g.fill();
    }
    g.fillStyle = '#5b3a24'; g.beginPath(); g.ellipse(-4, 0.4, 3.2, 1.2, 0, 0, TAU); g.fill();
    // headframe
    g.strokeStyle = PAL.umber; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(8, 0); g.lineTo(11, -22); g.lineTo(14, 0); g.moveTo(9, -8); g.lineTo(13, -8); g.moveTo(9.6, -14); g.lineTo(12.4, -14); g.stroke();
    g.fillStyle = PAL.red; g.beginPath(); g.arc(11, -22, 1.6, 0, TAU); g.fill();
    prism(g, 14, 2, 7, 5, 5, { front: PAL.iron, side: PAL.ironShade, top: PAL.concrete });
    g.strokeStyle = PAL.slate; g.lineWidth = 0.8; g.beginPath(); g.moveTo(10, -3); g.lineTo(-2, -7); g.stroke();
    if (o.expanded) { g.fillStyle = PAL.yellow; g.fillRect(-14, -5, 3, 1.6); g.fillRect(-9, -9, 3, 1.6); }
  },
  stockpile(g, o) {
    const cols = [[PAL.ochre, PAL.ochreDark], ['#9a5a3a', '#6d3d26'], [PAL.ochre, PAL.ochreDark]];
    const n = o.expanded ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x = -10 + i * 10, [c, s] = cols[i];
      g.fillStyle = c; g.beginPath(); g.moveTo(x - 8, 0); g.lineTo(x, -9); g.lineTo(x + 2, -9); g.lineTo(x + 9, 0); g.closePath(); g.fill();
      g.fillStyle = s; g.beginPath(); g.moveTo(x + 2, -9); g.lineTo(x + 9, 0); g.lineTo(x + 3, 0); g.closePath(); g.fill();
    }
    g.strokeStyle = PAL.yellow; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(-16, -1); g.lineTo(14, -1); g.moveTo(4, -1); g.lineTo(10, -11); g.stroke();
  },
  plant(g, o) {
    prism(g, -4, 0, 14, 9, 12, { front: PAL.iron, side: PAL.ironShade, top: PAL.concrete });
    cylinder(g, 8, -1, 3, 14, PAL.cream, PAL.creamShade);
    cylinder(g, 13, 1, 3, 11, PAL.cream, PAL.creamShade);
    g.fillStyle = PAL.slate; g.fillRect(6, -30, 2, 16);
    windows(g, -10, -9, 4, 1, 1.4, 1.6, 1.6, 0, 0.6, o.rnd, o.dark);
    if (o.expanded) prism(g, -14, 2, 6, 5, 6, { front: PAL.iron, side: PAL.ironShade, top: PAL.concrete });
  },
  berth(g, o) {
    // wharf deck
    g.fillStyle = PAL.concrete;
    g.beginPath(); g.moveTo(-18, 2); g.lineTo(18, 2); g.lineTo(22, -4); g.lineTo(-14, -4); g.closePath(); g.fill();
    g.fillStyle = PAL.concreteShade; g.fillRect(-18, 2, 36, 1.4);
    // container stacks
    const cc = [PAL.terracotta, PAL.teal, PAL.gold, PAL.cream, PAL.red, PAL.tealLight];
    for (let i = 0; i < (o.expanded ? 7 : 5); i++) prism(g, -14 + i * 4, -0.5 - (i % 2), 3.2, 2.2, 1.6 + (i % 3), { front: cc[i % cc.length], side: PAL.slate, top: lighten(cc[i % cc.length], 0.25), outline: false });
    // gantry cranes
    for (const [x, c] of [[4, PAL.orange], [13, PAL.teal]]) {
      g.strokeStyle = c; g.lineWidth = 0.9;
      g.beginPath(); g.moveTo(x - 2, -2); g.lineTo(x - 2, -20); g.moveTo(x + 2, -1); g.lineTo(x + 2, -19); g.moveTo(x - 4, -18); g.lineTo(x + 9, -21); g.stroke();
      g.lineWidth = 0.4; g.beginPath(); g.moveTo(x - 2, -10); g.lineTo(x + 2, -14); g.stroke();
    }
  },
  warehouse(g, o) {
    const w = o.expanded ? 34 : 26;
    prism(g, 0, 0, w, 10, 6, { front: PAL.cream, side: PAL.creamShade, top: PAL.iron });
    for (let i = 0; i < Math.floor(w / 5); i++) { g.fillStyle = PAL.slate; g.fillRect(-w / 2 + 1.5 + i * 5, -3.4, 3, 3.4); }
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 0.3;
    for (let i = 0; i < w; i += 2) { g.beginPath(); g.moveTo(-w / 2 + i + 6, -10); g.lineTo(-w / 2 + i, -6); g.stroke(); }
    g.fillStyle = 'rgba(120,112,98,0.8)'; g.fillRect(-w / 2 - 2, 0.4, w + 4, 2);
  },
  turbine(g) {
    // tower and nacelle (the rotor is drawn live by the renderer)
    g.fillStyle = PAL.white;
    g.beginPath(); g.moveTo(-0.9, 0); g.lineTo(-0.35, -34); g.lineTo(0.35, -34); g.lineTo(0.9, 0); g.closePath(); g.fill();
    g.fillStyle = 'rgba(120,130,135,0.5)'; g.beginPath(); g.moveTo(0.2, 0); g.lineTo(0.35, -34); g.lineTo(0.9, 0); g.fill();
    g.fillStyle = PAL.white; g.fillRect(-1, -35.2, 3, 1.6);
    g.fillStyle = PAL.concrete; g.beginPath(); g.ellipse(0, 0, 2.4, 0.8, 0, 0, TAU); g.fill();
  },
  solar(g, o) {
    const rows = o.expanded ? 5 : 4;
    for (let r = 0; r < rows; r++) for (let c = 0; c < 5; c++) {
      const x = -18 + c * 7.4 + r * 1.6, y = -r * 3.1;
      g.fillStyle = PAL.solar;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6.6, y); g.lineTo(x + 7.6, y - 2.3); g.lineTo(x + 1, y - 2.3); g.closePath(); g.fill();
      g.fillStyle = 'rgba(160,200,240,0.35)';
      g.beginPath(); g.moveTo(x + 1, y - 2.3); g.lineTo(x + 3.2, y - 2.3); g.lineTo(x + 2.4, y); g.lineTo(x, y); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(220,230,240,0.5)'; g.lineWidth = 0.2; g.strokeRect(x + 0.5, y - 2, 6.4, 1.8);
    }
  },
  battery(g) {
    for (let i = 0; i < 4; i++) prism(g, -10 + i * 6, 0, 4.6, 3, 2.6, { front: PAL.white, side: PAL.iron, top: '#fbf8f0' });
    g.strokeStyle = PAL.slate; g.lineWidth = 0.5;
    g.beginPath(); g.moveTo(12, 0); g.lineTo(12, -8); g.moveTo(15, 0); g.lineTo(15, -8); g.moveTo(11, -6); g.lineTo(16, -6); g.moveTo(11, -8); g.lineTo(16, -8); g.stroke();
  },
  silos(g, o) {
    const n = o.expanded ? 5 : 3;
    for (let i = 0; i < n; i++) cylinder(g, -8 + i * 4.6, -(i % 2) * 0.6, 2.4, 14, PAL.iron, PAL.ironShade, '#c9cfcf');
    g.fillStyle = PAL.concreteShade; g.fillRect(-11 + n * 4.6, -20, 2, 20);
    g.fillStyle = PAL.iron; g.fillRect(-11 + n * 4.6, -20, 1, 20);
    prism(g, -11 + n * 4.6 + 3, 1, 5, 4, 4, { front: PAL.cream, side: PAL.creamShade });
    gable(g, -11 + n * 4.6 + 3, 1, 5, 4, 4, 1.6, PAL.terracotta, PAL.terraShade);
  },
  pivot(g, o) {
    g.fillStyle = o.dry ? '#b89a4e' : '#6f9a3c';
    g.beginPath(); g.ellipse(0, 0, 18, 9, 0, 0, TAU); g.fill();
    g.strokeStyle = o.dry ? 'rgba(120,90,40,0.5)' : 'rgba(60,100,40,0.55)'; g.lineWidth = 0.5;
    for (let r = 4; r < 18; r += 3) { g.beginPath(); g.ellipse(0, 0, r, r / 2, 0, 0, TAU); g.stroke(); }
    g.strokeStyle = PAL.white; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(15, -4.5); g.stroke();
    g.fillStyle = PAL.white; g.beginPath(); g.arc(0, 0, 0.8, 0, TAU); g.fill();
  },
  shed(g, o) {
    prism(g, 0, 0, o.expanded ? 22 : 16, 9, 6, { front: PAL.iron, side: PAL.ironShade });
    gable(g, 0, 0, o.expanded ? 22 : 16, 9, 6, 3, PAL.iron, PAL.ironShade);
    g.fillStyle = PAL.slate; g.fillRect(-3, -4.6, 6, 4.6);
    g.fillStyle = PAL.red; g.fillRect(9, -2, 4, 2); g.fillStyle = PAL.umber; g.beginPath(); g.arc(10, 0, 0.9, 0, TAU); g.arc(12.6, 0, 0.9, 0, TAU); g.fill();
  },
  greenhouse(g, o) {
    for (let i = 0; i < (o.expanded ? 5 : 3); i++) {
      const x = -12 + i * 6.5;
      prism(g, x, -i * 0.3, 5.6, 9, 3, { front: 'rgba(200,232,236,0.85)', side: 'rgba(150,190,196,0.85)', top: 'rgba(230,248,250,0.9)', outline: true });
    }
  },
  hospital(g, o) {
    prism(g, -10, 0, 12, 9, 10, { front: PAL.cream, side: PAL.creamShade, top: PAL.concrete });
    prism(g, 11, 0, 12, 9, 10, { front: PAL.cream, side: PAL.creamShade, top: PAL.concrete });
    prism(g, 0.5, 1, 9, 9, 18, { front: PAL.white, side: PAL.creamShade, top: PAL.concrete });
    g.fillStyle = PAL.gold; g.fillRect(-4, -18.8, 9, 0.8);
    windows(g, -15, -8, 4, 2, 1.2, 1.3, 1.2, 1.6, 0.6, o.rnd, o.dark);
    windows(g, 6, -8, 4, 2, 1.2, 1.3, 1.2, 1.6, 0.6, o.rnd, o.dark);
    windows(g, -2.5, -15, 3, 4, 1.2, 1.3, 1.2, 1.6, 0.7, o.rnd, o.dark);
    g.strokeStyle = PAL.umber; g.lineWidth = 0.4; g.beginPath(); g.moveTo(1, -18); g.lineTo(1, -25); g.stroke();
    g.fillStyle = PAL.teal; g.fillRect(1, -25, 3, 1.8);
    if (o.expanded) prism(g, 20, 3, 8, 6, 7, { front: PAL.cream, side: PAL.creamShade, top: PAL.concrete });
  },
  campus(g, o) {
    prism(g, -9, 0, 14, 10, 8, { front: PAL.sandstone, side: PAL.sandShade, top: PAL.terracotta });
    prism(g, 9, 0, 14, 10, 8, { front: PAL.sandstone, side: PAL.sandShade, top: PAL.terracotta });
    prism(g, 0, 1, 5, 5, 20, { front: PAL.sandstone, side: PAL.sandShade, top: PAL.gold });
    g.fillStyle = PAL.white; g.beginPath(); g.arc(0, -15, 1.4, 0, TAU); g.fill();
    windows(g, -14, -6, 4, 1, 1.2, 2, 1.4, 0, 0.6, o.rnd, o.dark);
    windows(g, 4, -6, 4, 1, 1.2, 2, 1.4, 0, 0.6, o.rnd, o.dark);
    g.fillStyle = PAL.grass; g.beginPath(); g.ellipse(0, 3, 8, 1.6, 0, 0, TAU); g.fill();
  },
  desal(g, o) {
    prism(g, -6, 0, 14, 8, 7, { front: PAL.white, side: PAL.iron, top: PAL.concrete });
    cylinder(g, 8, 0, 3.4, 5, PAL.white, PAL.iron);
    cylinder(g, 14, 1.4, 2.6, 4, PAL.white, PAL.iron);
    g.fillStyle = PAL.concrete; g.fillRect(12, 1, 10, 1.2);
    windows(g, -11, -5, 4, 1, 1.4, 1.4, 1.6, 0, 0.5, o.rnd, o.dark);
    if (o.expanded) cylinder(g, 2, 3, 2.6, 4, PAL.white, PAL.iron);
  },
  parliament(g, o) {
    prism(g, -13, 0, 14, 10, 8, { front: PAL.cream, side: PAL.creamShade, top: PAL.concrete });
    prism(g, 13, 0, 14, 10, 8, { front: PAL.cream, side: PAL.creamShade, top: PAL.concrete });
    prism(g, 0, 1, 12, 10, 12, { front: PAL.white, side: PAL.creamShade, top: PAL.concrete });
    for (let i = -5; i <= 5; i += 2) { g.fillStyle = PAL.creamShade; g.fillRect(i - 0.3, -10, 0.7, 9); }
    g.fillStyle = PAL.gold; g.fillRect(-6, -12.8, 12, 0.8);
    g.strokeStyle = PAL.umber; g.lineWidth = 0.4; g.beginPath(); g.moveTo(2, -13); g.lineTo(2, -26); g.stroke();
    g.fillStyle = PAL.teal; g.fillRect(2, -26, 4, 2.2);
    windows(g, -18, -6, 4, 1, 1.2, 2, 1.4, 0, 0.6, o.rnd, o.dark);
    windows(g, 8, -6, 4, 1, 1.2, 2, 1.4, 0, 0.6, o.rnd, o.dark);
  },
};

// ------------------------------------------------------------------ stage overlays
function footprint(def) { const [w] = def.size; return { w: w * 0.9, d: Math.max(6, w * 0.32) }; }

function paintPlanned(g, def) {
  const { w, d } = footprint(def);
  g.save();
  g.fillStyle = 'rgba(214,190,130,0.28)';
  g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.lineTo(w / 2 + d * DX, -d * DY); g.lineTo(-w / 2 + d * DX, -d * DY); g.closePath(); g.fill();
  g.setLineDash([1.6, 1.2]); g.strokeStyle = PAL.goldLight; g.lineWidth = 0.6; g.stroke(); g.setLineDash([]);
  // survey pegs, a site hut and a flag
  g.fillStyle = PAL.red;
  for (const [x, y] of [[-w / 2, 0], [w / 2, 0], [w / 2 + d * DX, -d * DY], [-w / 2 + d * DX, -d * DY]]) g.fillRect(x - 0.3, y - 1.6, 0.6, 1.6);
  prism(g, -w / 2 + 3, 1.5, 3.6, 2, 2, { front: PAL.white, side: PAL.iron, top: PAL.slate, outline: false });
  g.strokeStyle = PAL.umber; g.lineWidth = 0.35; g.beginPath(); g.moveTo(w / 2 - 2, -1); g.lineTo(w / 2 - 2, -7); g.stroke();
  g.fillStyle = PAL.gold; g.beginPath(); g.moveTo(w / 2 - 2, -7); g.lineTo(w / 2 + 1, -6.2); g.lineTo(w / 2 - 2, -5.4); g.fill();
  g.restore();
}
function paintFoundations(g, def, o) {
  const { w, d } = footprint(def);
  g.fillStyle = PAL.ochre;
  g.beginPath(); g.moveTo(-w / 2 - 1, 1); g.lineTo(w / 2 + 1, 1); g.lineTo(w / 2 + 1 + d * DX, -d * DY); g.lineTo(-w / 2 - 1 + d * DX, -d * DY); g.closePath(); g.fill();
  g.fillStyle = PAL.ochreDark; g.fillRect(-w / 2 - 1, 0, w + 2, 1);
  // concrete footings spreading with progress
  const k = Math.max(0.25, Math.min(1, o.progress / 0.15));
  g.fillStyle = PAL.concrete;
  g.beginPath(); g.moveTo(-w / 2 + 1, -0.4); g.lineTo(-w / 2 + 1 + (w - 2) * k, -0.4); g.lineTo(-w / 2 + 1 + (w - 2) * k + (d - 2) * DX, -(d - 2) * DY - 0.4); g.lineTo(-w / 2 + 1 + (d - 2) * DX, -(d - 2) * DY - 0.4); g.closePath(); g.fill();
  g.strokeStyle = PAL.concreteShade; g.lineWidth = 0.3;
  for (let i = 1; i < 4; i++) { const x = -w / 2 + 1 + (w - 2) * k * i / 4; g.beginPath(); g.moveTo(x, -0.4); g.lineTo(x + (d - 2) * DX, -(d - 2) * DY - 0.4); g.stroke(); }
  // an excavator
  g.fillStyle = PAL.yellow; g.fillRect(w / 2 - 4, -3.2, 3.4, 2);
  g.strokeStyle = PAL.yellow; g.lineWidth = 0.6; g.beginPath(); g.moveTo(w / 2 - 1, -2.6); g.lineTo(w / 2 + 2, -5); g.lineTo(w / 2 + 3.4, -2); g.stroke();
  g.fillStyle = PAL.umber; g.fillRect(w / 2 - 4.2, -1.3, 3.8, 0.9);
}
function paintScaffold(g, def, top, bottom, o) {
  const { w, d } = footprint(def);
  const x0 = -w / 2 + 1, x1 = w / 2 - 1;
  g.strokeStyle = o.stalled ? 'rgba(120,110,95,0.85)' : 'rgba(176,132,74,0.95)'; g.lineWidth = 0.35;
  for (let y = bottom; y >= top; y -= 2.2) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.lineTo(x1 + d * DX * 0.8, y - d * DY * 0.8); g.stroke(); }
  for (let x = x0; x <= x1 + 0.01; x += 2.4) { g.beginPath(); g.moveTo(x, bottom); g.lineTo(x, top); g.stroke(); }
  g.beginPath(); g.moveTo(x1 + d * DX * 0.8, bottom - d * DY * 0.8); g.lineTo(x1 + d * DX * 0.8, top - d * DY * 0.8); g.stroke();
  if (o.stalled) {
    // a weathered tarpaulin over the unfinished frame
    g.fillStyle = 'rgba(70,96,110,0.75)';
    g.beginPath(); g.moveTo(x0 - 0.5, top); g.lineTo(x1 + 0.5, top); g.lineTo(x1 + 0.5, top + (bottom - top) * 0.55); g.quadraticCurveTo((x0 + x1) / 2, top + (bottom - top) * 0.75, x0 - 0.5, top + (bottom - top) * 0.6); g.closePath(); g.fill();
  }
}

// ------------------------------------------------------------------ cached sprite images
// visible structure heights (mpx) for construction scaffolds; flat kinds build left to right
const BUILT_H = { houses: 7, townhouses: 10, apartments: 28, tower: 48, office: 22, factory: 12, works: 12, minehead: 10, stockpile: 9, plant: 14,
  berth: 8, warehouse: 8, turbine: 35, battery: 4, silos: 16, shed: 9, hospital: 19, campus: 13, desal: 8, parliament: 14 };
export const FLAT = new Set(['solar', 'pivot', 'greenhouse']);
export const NO_CRANE = new Set(['solar', 'pivot', 'greenhouse', 'stockpile', 'battery', 'houses', 'townhouses', 'shed']);

const cache = new Map();
let cacheBytes = 0;
const MAX_CACHE = 48e6;

/**
 * A cached canvas for a sprite in a given state, plus the offset of its anchor.
 * state: { stage, progress, variant, idle, ageing, stalled, dry, seed }
 */
export function spriteImage(id, state, res = 2) {
  const def = SPRITES[id];
  if (!def) return null;
  const pb = state.stage === 'construction' || state.stage === 'expanding' ? Math.round((state.progress || 0) * 8) / 8 : 0;
  const key = `${id}|${state.stage}|${pb}|${state.variant || 0}|${state.idle ? 1 : 0}${state.ageing ? 1 : 0}${state.stalled ? 1 : 0}${state.dry ? 1 : 0}|${state.ground ?? ''}|${res}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [sw, sh] = def.size;
  const pad = 14;
  const W = Math.ceil((sw + pad * 2) * res), H = Math.ceil((sh + pad * 2) * res);
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d');
  const ax = pad + sw * def.anchor[0], ay = pad + sh * def.anchor[1];
  g.scale(res, res);
  g.translate(ax, ay);
  paintSprite(g, id, def, { ...state, progress: pb || state.progress || 0 });
  const out = { img: c, ox: ax, oy: ay, res, w: W / res, h: H / res };
  if (cacheBytes > MAX_CACHE) { cache.clear(); cacheBytes = 0; }
  cache.set(key, out);
  cacheBytes += W * H * 4;
  return out;
}
export const clearSpriteCache = () => { cache.clear(); cacheBytes = 0; };

function paintSprite(g, id, def, s) {
  const kind = id.split('.').pop();
  const painter = P[kind];
  const rnd = prng(hash(id) + (s.variant || 0) * 977 + (s.seed || 0));
  const o = { variant: s.variant || 0, expanded: s.stage === 'expanded', dark: !!s.idle, rnd, dry: !!s.dry, progress: s.progress || 0, stalled: !!s.stalled, ground: s.ground ?? true };
  const [sw, sh] = def.size;
  if (s.stage === 'planned') { paintPlanned(g, def); return; }
  if (s.stage === 'foundations') { paintFoundations(g, def, o); return; }
  if (s.stage === 'construction' || s.stage === 'expanding') {
    const p = Math.max(0.15, Math.min(0.98, s.progress));
    const ex = s.stage === 'expanding';
    if (FLAT.has(kind)) {
      // flat installations are laid out left to right
      g.save(); g.beginPath(); g.rect(-sw, -sh * 2, sw * (0.5 + p), sh * 3); g.clip();
      painter?.(g, { ...o, expanded: ex }); g.restore();
      return;
    }
    // the structure up to the height reached, with scaffold (or a tarpaulin when stalled) above it
    const fullH = (BUILT_H[kind] || sh * 0.6) * (ex ? 1.25 : 1);
    const cut = -fullH * p;
    g.save();
    g.beginPath(); g.rect(-sw * 1.5, cut, sw * 3, fullH * 3); g.clip();
    painter?.(g, { ...o, expanded: ex, dark: true });
    g.restore();
    if (kind !== 'turbine') paintScaffold(g, def, -fullH * Math.min(1.05, p + 0.22), cut + 0.5, o);
    return;
  }
  painter?.(g, o);
  brush(g, sw, sh, rnd, 0.6);
  if (s.idle) {
    // idle or underused: muted, shuttered, a vacant board (no text)
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(90,96,104,0.38)';
    g.fillRect(-sw, -sh * 1.5, sw * 2, sh * 2);
    g.restore();
    g.fillStyle = PAL.gold; g.fillRect(-sw / 2 + 1, -3.4, 3.2, 2); g.fillStyle = PAL.umber; g.fillRect(-sw / 2 + 2.4, -1.4, 0.4, 1.4);
  }
  if (s.ageing) {
    g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(110,84,50,0.28)'; g.fillRect(-sw, -sh * 1.5, sw * 2, sh * 2); g.restore();
  }
}

function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }

// ------------------------------------------------------------------ live (uncached) pieces
/** A tower crane beside a site. a: jib slew angle (radians), active: lights and load. */
export function drawCrane(g, x, y, h, a, active, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = active ? PAL.yellow : '#a08850'; g.lineWidth = 0.7;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke();
  g.lineWidth = 0.25;
  for (let k = 0; k < h; k += 2.4) { g.beginPath(); g.moveTo(x - 0.5, y - k); g.lineTo(x + 0.5, y - k - 2.4); g.stroke(); }
  const c = Math.cos(a), jl = h * 0.7, cl = h * 0.25;
  g.lineWidth = 0.6;
  g.beginPath(); g.moveTo(x - cl * c, y - h + 0.4 * Math.sin(a)); g.lineTo(x + jl * c, y - h - 0.6 * Math.sin(a)); g.stroke();
  g.fillStyle = PAL.concrete; g.fillRect(x - cl * c - 1, y - h - 0.6, 2, 1.6);
  const hx = x + jl * c * 0.7;
  g.strokeStyle = PAL.umber; g.lineWidth = 0.2;
  g.beginPath(); g.moveTo(hx, y - h); g.lineTo(hx, y - h + (active ? h * 0.55 : h * 0.2)); g.stroke();
  if (active) { g.fillStyle = PAL.terracotta; g.fillRect(hx - 0.9, y - h + h * 0.55, 1.8, 1); }
  g.restore();
}

/** Wind-turbine rotor at the nacelle of a turbine sprite anchored at (x, y). */
export function drawRotor(g, x, y, angle, alpha = 1) {
  const hx = x + 0.4, hy = y - 34.4, L = 11;
  g.save(); g.globalAlpha = alpha;
  g.strokeStyle = PAL.white; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = angle + i * TAU / 3;
    g.lineWidth = 0.9; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + Math.cos(a) * L, hy + Math.sin(a) * L * 0.92); g.stroke();
  }
  g.fillStyle = PAL.white; g.beginPath(); g.arc(hx, hy, 0.9, 0, TAU); g.fill();
  g.restore();
}

export { prism, cylinder, lighten };
