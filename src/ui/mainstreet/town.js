// Wattle Bend's main street, drawn on Canvas 2D in the Art Pack 01 palette (Art Deco poster style,
// light from the upper left). No text is ever painted: names, prices and callouts are HTML laid over
// the canvas by index.js. Every amount comes from a townFrame() (game.js), which reads the national
// simulation; motion is a deterministic function of time and stops under reduced motion.

export const W = 960, H = 540;

const C = {
  navy9: '#08111d', navy7: '#13243a', navy6: '#1b304b', teal7: '#0b3f4a', teal5: '#17707a', teal3: '#5fb0ad',
  euc7: '#3e5a44', euc5: '#6e8f6c', euc3: '#a9c09a', gold7: '#8a6a2c', gold5: '#c49a4c', gold3: '#e6cb8b', gold1: '#f6e8c2',
  sand5: '#d4b48a', sand3: '#e8d3b0', ochre7: '#8e3d1d', ochre5: '#c0602f', ochre3: '#e39461', ivory: '#f6efdc', parch: '#ebdfc3', parch2: '#dfcfa9', ink: '#1a1d24',
};

/** HTML label anchors, in canvas units. */
export const PLACES = {
  mill: { x: 205, y: 150 }, site: { x: 760, y: 120 }, cafe: { x: 330, y: 268 }, jobs: { x: 640, y: 268 }, street: { x: 480, y: 470 },
  extra: { x: 770, y: 196 },
};

const STREET_Y = 404;            // shopfront base line (footpath edge)
const SHOPS = [                  // left to right; open order is SHOP_OPEN_ORDER
  { id: 'bakery', x: 28, w: 118, h: 128, awn: C.ochre5 },
  { id: 'hardware', x: 150, w: 128, h: 146, awn: C.euc5 },
  { id: 'cafe', x: 282, w: 112, h: 132, awn: C.teal5 },
  { id: 'clothes', x: 398, w: 116, h: 150, awn: C.gold5 },
  { id: 'jobs', x: 518, w: 146, h: 158, awn: C.navy6 },
  { id: 'news', x: 668, w: 112, h: 128, awn: C.ochre7 },
  { id: 'pub', x: 784, w: 150, h: 168, awn: C.euc7 },
];
const SHOP_OPEN_ORDER = ['cafe', 'pub', 'hardware', 'bakery', 'clothes', 'news'];

// ------------------------------------------------------------------ helpers
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  const hx = (v) => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, '0');
  return `#${hx(r)}${hx(g)}${hx(b)}`; // hex, so a shaded colour can be shaded again
}
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
function rect(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
function poly(ctx, pts, fill) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }

const SEASON_SKY = { // q1 autumn, q2 winter, q3 spring, q4 summer
  1: ['#f1d6a4', '#e8b97c', '#d99a63'], 2: ['#d9dfd6', '#bfcac4', '#9fb0ac'], 3: ['#e9e5c4', '#cfe0c0', '#a9c8b2'], 4: ['#f7e3b0', '#f0c987', '#e3a868'],
};

// ------------------------------------------------------------------ scene layers
function sky(ctx, f, t, still) {
  const s = SEASON_SKY[f.season] || SEASON_SKY[1];
  const g = ctx.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, s[0]); g.addColorStop(0.6, s[1]); g.addColorStop(1, s[2]);
  rect(ctx, 0, 0, W, 320, g);
  // sun with deco rays
  ctx.save();
  ctx.translate(610, 92);
  for (let i = 0; i < 18; i++) {
    ctx.rotate(Math.PI / 9);
    poly(ctx, [[0, -40], [7, -150], [-7, -150]], rgba(C.gold1, 0.18));
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(610, 92, 34, 0, Math.PI * 2); ctx.fillStyle = rgba(C.gold1, 0.9); ctx.fill();
  // clouds drift slowly
  for (let i = 0; i < 4; i++) {
    const x = ((i * 290 + (still ? 0 : t * 6)) % (W + 240)) - 120, y = 40 + i * 22;
    ctx.fillStyle = rgba(C.ivory, 0.55);
    ctx.beginPath(); ctx.ellipse(x, y, 70, 13, 0, 0, Math.PI * 2); ctx.ellipse(x + 40, y - 9, 40, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
  // far hills
  poly(ctx, [[0, 250], [120, 205], [260, 232], [420, 190], [560, 228], [720, 196], [860, 224], [960, 210], [960, 320], [0, 320]], shade(C.ochre5, 0.25));
  poly(ctx, [[0, 280], [180, 246], [330, 268], [520, 240], [700, 262], [880, 244], [960, 256], [960, 330], [0, 330]], shade(C.ochre3, 0.1));
  // paddock band
  rect(ctx, 0, 300, W, 110, shade(C.euc3, f.season === 4 ? 0.15 : -0.05));
}

function gum(ctx, x, y, s, sway) {
  ctx.fillStyle = shade(C.sand3, 0.3);
  ctx.fillRect(x - 3 * s, y - 60 * s, 6 * s, 60 * s);
  ctx.fillStyle = C.euc5;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(x + (i - 1.5) * 13 * s + sway, y - 70 * s - (i % 2) * 12 * s, 22 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = rgba(C.euc7, 0.6);
  ctx.beginPath(); ctx.ellipse(x + 10 * s + sway, y - 62 * s, 24 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
}

function mill(ctx, f, t, still) {
  const x = 40, y = 300, w = 250, hgt = 90;
  // smoke: puffs proportional to capacity in use
  const puffs = Math.round(2 + f.mill * 10);
  for (let i = 0; i < puffs; i++) {
    const k = (i / puffs + (still ? 0 : t * 0.07)) % 1;
    const px = 252 + k * 90 + Math.sin(k * 6 + i) * 6, py = 150 - k * 120;
    ctx.fillStyle = rgba(C.parch, 0.55 * (1 - k) * (0.4 + f.mill));
    ctx.beginPath(); ctx.arc(px, py, 10 + k * 26, 0, Math.PI * 2); ctx.fill();
  }
  rect(ctx, 244, 150, 18, 150, shade(C.ochre7, -0.1));
  rect(ctx, 240, 146, 26, 8, C.ochre7);
  // sawtooth sheds
  rect(ctx, x, y - hgt, w, hgt, shade(C.sand5, -0.18));
  for (let i = 0; i < 5; i++) poly(ctx, [[x + i * 50, y - hgt], [x + i * 50 + 50, y - hgt], [x + i * 50 + 50, y - hgt - 30]], i % 2 ? shade(C.sand5, -0.05) : shade(C.sand5, -0.28));
  // windows: lit in proportion to capacity utilisation
  const lit = Math.round(f.mill * 10);
  for (let i = 0; i < 10; i++) {
    const wx = x + 12 + i * 23.5, wy = y - 60;
    rect(ctx, wx, wy, 15, 26, i < lit ? rgba(C.gold3, 0.95) : shade(C.navy6, 0.2));
  }
  // log stack (bigger when the mill is busy)
  const logs = 2 + Math.round(f.mill * 4);
  for (let i = 0; i < logs; i++) { ctx.fillStyle = i % 2 ? C.ochre7 : shade(C.ochre7, 0.2); ctx.beginPath(); ctx.ellipse(x + 270 + (i % 3) * 14, y - 7 - Math.floor(i / 3) * 12, 7, 6, 0, 0, Math.PI * 2); ctx.fill(); }
}

function site(ctx, f, t, still) {
  const x = 720, y = 310;
  rect(ctx, x - 10, y - 6, 190, 8, shade(C.sand5, -0.25));
  for (let i = 0; i < f.floors; i++) {
    const fy = y - 6 - (i + 1) * 22;
    rect(ctx, x, fy, 160, 22, i === f.floors - 1 ? shade(C.sand3, 0.1) : C.sand3);
    for (let k = 0; k < 6; k++) rect(ctx, x + 8 + k * 26, fy + 5, 14, 12, i === f.floors - 1 ? rgba(C.navy6, 0.25) : shade(C.teal7, 0.35));
    ctx.strokeStyle = rgba(C.ink, 0.25); ctx.lineWidth = 1; ctx.strokeRect(x, fy, 160, 22);
  }
  if (f.floors === 0) { ctx.strokeStyle = rgba(C.ink, 0.3); ctx.setLineDash([4, 4]); ctx.strokeRect(x, y - 30, 160, 24); ctx.setLineDash([]); }
  if (f.crane) {
    const top = Math.min(y - 6 - f.floors * 22 - 60, 150);
    ctx.strokeStyle = C.gold7; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + 175, y); ctx.lineTo(x + 175, top); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 60, top + 6); ctx.lineTo(x + 230, top + 6); ctx.stroke();
    // the hook swings a little
    const sw = still ? 0 : Math.sin(t * 1.3) * 6;
    const hx = x + 100 + sw;
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + 100, top + 6); ctx.lineTo(hx, top + 60); ctx.stroke();
    rect(ctx, hx - 12, top + 60, 24, 8, C.ochre5);
  }
}

/** Power poles and wires (Mission 3). Pulses travel faster and glow warmer as energy prices rise. */
function powerLines(ctx, f, t, still) {
  const poles = [70, 400, 720, 940], top = 176;
  ctx.strokeStyle = shade(C.navy7, 0.15); ctx.lineWidth = 3;
  for (const x of poles) { ctx.beginPath(); ctx.moveTo(x, 300); ctx.lineTo(x, top); ctx.stroke(); rect(ctx, x - 14, top + 6, 28, 3, shade(C.navy7, 0.15)); }
  const hot = f.energy || 0;
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < poles.length - 1; i++) {
      const a = poles[i], b = poles[i + 1], y = top + 7 + k * 0, off = k ? 12 : -12;
      ctx.strokeStyle = rgba(C.ink, 0.55); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(a + off, y); ctx.quadraticCurveTo((a + b) / 2, y + 22, b + off, y); ctx.stroke();
      // energy pulses along the wire: count and colour follow the energy price index
      const n = 1 + Math.round(hot * 3);
      for (let j = 0; j < n; j++) {
        const u = ((j / n) + (still ? 0.3 : t * (0.08 + hot * 0.25)) + i * 0.17 + k * 0.5) % 1;
        const px = a + off + (b - a) * u, py = y + 22 * 2 * u * (1 - u) * 0.98;
        ctx.beginPath(); ctx.arc(px, py, 2.4 + hot * 1.6, 0, Math.PI * 2);
        ctx.fillStyle = rgba(hot > 0.5 ? C.ochre5 : C.gold3, 0.55 + hot * 0.4); ctx.fill();
      }
    }
  }
}

/** Help-wanted boards in shop windows (Mission 2): a blank card with a star, never painted text. */
function helpWanted(ctx, s) {
  const x = s.x + s.w - 34, y = STREET_Y - 58;
  rect(ctx, x, y, 22, 26, C.ivory);
  ctx.strokeStyle = C.ochre5; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, 22, 26);
  star(ctx, x + 11, y + 11, 6, C.ochre5);
  rect(ctx, x + 4, y + 20, 14, 2, C.ochre5);
}

function backdropTrees(ctx, t, still) {
  const sway = still ? 0 : Math.sin(t * 0.8) * 1.5;
  gum(ctx, 330, 300, 0.9, sway); gum(ctx, 470, 304, 1.1, -sway); gum(ctx, 600, 300, 0.8, sway); gum(ctx, 920, 306, 1, sway);
}

function shopfront(ctx, s, open, f, t, still) {
  const x = s.x, y = STREET_Y, w = s.w, hgt = s.h;
  const wall = s.id === 'jobs' ? shade(C.parch2, -0.05) : shade(C.sand3, hash(x) * 0.12 - 0.06);
  rect(ctx, x, y - hgt, w, hgt, wall);
  // deco parapet: stepped top and fluting
  const cx = x + w / 2;
  poly(ctx, [[x, y - hgt], [x + w, y - hgt], [x + w, y - hgt - 8], [cx + 24, y - hgt - 8], [cx + 24, y - hgt - 22], [cx - 24, y - hgt - 22], [cx - 24, y - hgt - 8], [x, y - hgt - 8]], shade(wall, -0.08));
  rect(ctx, cx - 14, y - hgt - 34, 28, 14, shade(wall, -0.12));
  for (let i = -2; i <= 2; i++) rect(ctx, cx + i * 7 - 1, y - hgt - 30, 2, 8, shade(wall, -0.3));
  rect(ctx, x, y - hgt, w, 3, s.awn);
  // upper windows
  for (let i = 0; i < 2; i++) rect(ctx, x + w * (0.18 + i * 0.44), y - hgt + 18, w * 0.2, 26, open ? rgba(C.gold3, 0.75) : shade(C.navy7, 0.25));
  // sign panel (blank: names are HTML labels, never painted)
  rect(ctx, x + 10, y - 82, w - 20, 16, open ? shade(s.awn, 0.15) : shade(C.parch2, -0.25));
  // ground floor
  if (open) {
    const glow = ctx.createLinearGradient(0, y - 64, 0, y);
    glow.addColorStop(0, rgba(C.gold1, 0.95)); glow.addColorStop(1, rgba(C.gold3, 0.85));
    rect(ctx, x + 8, y - 62, w - 16, 58, glow);
    rect(ctx, x + w / 2 - 9, y - 54, 18, 54, shade(s.awn, -0.2));
    // awning with stripes
    poly(ctx, [[x + 2, y - 66], [x + w - 2, y - 66], [x + w + 6, y - 50], [x - 6, y - 50]], s.awn);
    for (let i = 0; i < 6; i++) { const ax = x - 6 + i * (w + 12) / 6; poly(ctx, [[ax, y - 50], [ax + (w + 12) / 12, y - 50], [ax + (w + 12) / 12 - 2, y - 66], [ax - 2, y - 66]], rgba(C.ivory, 0.35)); }
    // shelf goods hint
    for (let i = 0; i < 5; i++) rect(ctx, x + 14 + i * (w - 40) / 5, y - 36, 8, 10, shade(s.awn, 0.3 - hash(x + i) * 0.4));
  } else {
    rect(ctx, x + 8, y - 62, w - 16, 58, shade(C.navy6, 0.32));
    ctx.fillStyle = rgba(C.navy9, 0.25);
    for (let ly = y - 60; ly < y - 4; ly += 5) ctx.fillRect(x + 8, ly, w - 16, 1.4);
    // a leaning board across the shutter
    ctx.save(); ctx.translate(x + w / 2, y - 30); ctx.rotate(-0.25); rect(ctx, -w * 0.42, -4, w * 0.84, 8, shade(C.sand5, -0.2)); ctx.restore();
  }
  if (s.id === 'jobs') {
    // emblem in place of words: a small star medallion
    ctx.beginPath(); ctx.arc(cx, y - 74, 12, 0, Math.PI * 2); ctx.fillStyle = C.gold5; ctx.fill();
    star(ctx, cx, y - 74, 7, C.ivory);
  }
}
function star(ctx, x, y, r, fill) {
  const pts = [];
  for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + i * Math.PI / 7; const rr = i % 2 ? r * 0.45 : r; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
  poly(ctx, pts, fill);
}

const COATS = [C.teal5, C.ochre5, C.euc5, C.gold5, C.navy6, C.ochre7, C.teal7, C.euc7];
const SKINS = ['#e0b892', '#c99872', '#a87452', '#8a5a3c', '#f0cda8', '#6e4630'];
/** A small figure. dir: 1 facing right. */
export function person(ctx, x, y, s, k, { bag = false, step = 0, slump = false, hat = false } = {}) {
  const coat = COATS[k % COATS.length], skin = SKINS[(k * 7) % SKINS.length];
  ctx.fillStyle = rgba(C.ink, 0.18); ctx.beginPath(); ctx.ellipse(x, y, 7 * s, 2.2 * s, 0, 0, Math.PI * 2); ctx.fill();
  // legs
  ctx.strokeStyle = shade(C.navy7, 0.1); ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
  const sw = Math.sin(step) * 3 * s;
  ctx.beginPath(); ctx.moveTo(x - 1.5 * s, y - 10 * s); ctx.lineTo(x - 1.5 * s - sw, y); ctx.moveTo(x + 1.5 * s, y - 10 * s); ctx.lineTo(x + 1.5 * s + sw, y); ctx.stroke();
  // body: tapered coat
  const lean = slump ? 1.5 * s : 0;
  poly(ctx, [[x - 5 * s, y - 9 * s], [x + 5 * s, y - 9 * s], [x + 3.6 * s + lean, y - 24 * s], [x - 3.6 * s + lean, y - 24 * s]], coat);
  // head
  ctx.beginPath(); ctx.arc(x + lean * 1.4, y - 28.5 * s + (slump ? 1.2 * s : 0), 4 * s, 0, Math.PI * 2); ctx.fillStyle = skin; ctx.fill();
  if (hat) { rect(ctx, x - 5 * s + lean * 1.4, y - 32 * s, 10 * s, 1.6 * s, C.navy7); rect(ctx, x - 3 * s + lean * 1.4, y - 35 * s, 6 * s, 3 * s, C.navy7); }
  if (bag) { rect(ctx, x + 5 * s, y - 15 * s, 5 * s, 6 * s, C.ivory); ctx.strokeStyle = C.gold7; ctx.lineWidth = 0.8; ctx.strokeRect(x + 5 * s, y - 15 * s, 5 * s, 6 * s); }
}

function street(ctx) {
  // footpath and kerb
  rect(ctx, 0, STREET_Y, W, 26, shade(C.sand3, 0.12));
  for (let x = 0; x < W; x += 32) rect(ctx, x, STREET_Y, 1, 26, rgba(C.ink, 0.06));
  rect(ctx, 0, STREET_Y + 26, W, 4, shade(C.sand5, -0.2));
  // road
  const g = ctx.createLinearGradient(0, STREET_Y + 30, 0, H);
  g.addColorStop(0, shade(C.navy6, 0.25)); g.addColorStop(1, shade(C.navy7, 0.1));
  rect(ctx, 0, STREET_Y + 30, W, H - STREET_Y - 30, g);
  for (let x = 10; x < W; x += 70) rect(ctx, x, STREET_Y + 78, 36, 3, rgba(C.gold3, 0.6));
  rect(ctx, 0, H - 26, W, 26, shade(C.sand3, 0.05));
}

function car(ctx, x, y, k, dir) {
  const col = [C.ochre5, C.teal5, C.gold5, C.euc5, C.ivory][k % 5];
  ctx.save(); ctx.translate(x, y); if (dir < 0) ctx.scale(-1, 1);
  ctx.fillStyle = rgba(C.ink, 0.25); ctx.beginPath(); ctx.ellipse(0, 3, 30, 4, 0, 0, Math.PI * 2); ctx.fill();
  poly(ctx, [[-30, 0], [30, 0], [30, -10], [16, -12], [8, -22], [-14, -22], [-22, -12], [-30, -10]], col);
  rect(ctx, -11, -19, 9, 7, rgba(C.gold1, 0.8)); rect(ctx, 1, -19, 9, 7, rgba(C.gold1, 0.8));
  for (const wx of [-18, 18]) { ctx.beginPath(); ctx.arc(wx, 0, 5.5, 0, Math.PI * 2); ctx.fillStyle = C.ink; ctx.fill(); ctx.beginPath(); ctx.arc(wx, 0, 2, 0, Math.PI * 2); ctx.fillStyle = C.sand3; ctx.fill(); }
  ctx.restore();
}

function cafeTables(ctx, f, still, t) {
  const tables = Math.max(1, Math.min(3, Math.round(f.walkers / 5)));
  for (let i = 0; i < 3; i++) {
    const x = 296 + i * 34, y = STREET_Y + 20;
    rect(ctx, x - 1, y - 12, 2, 12, C.navy7); rect(ctx, x - 9, y - 14, 18, 3, C.ivory);
    if (i < tables) { person(ctx, x - 12, y + 2, 0.9, 3 + i, { step: 0 }); }
  }
}

// ------------------------------------------------------------------ public draw
/**
 * Draw the whole scene for a frame. t is seconds (animation clock), still disables motion.
 * highlight: set of place ids to ring (after a quarter turns over).
 */
export function drawStreet(ctx, f, { t = 0, still = false, highlight = null } = {}) {
  ctx.clearRect(0, 0, W, H);
  sky(ctx, f, t, still);
  mill(ctx, f, t, still);
  site(ctx, f, t, still);
  if (f.energy != null) powerLines(ctx, f, t, still);
  backdropTrees(ctx, t, still);
  street(ctx);
  const openSet = new Set(SHOP_OPEN_ORDER.slice(0, f.shopsOpen));
  for (const s of SHOPS) shopfront(ctx, s, s.id === 'jobs' || openSet.has(s.id), f, t, still);
  if (f.helpWanted) SHOP_OPEN_ORDER.filter((id) => openSet.has(id)).slice(0, f.helpWanted).forEach((id) => helpWanted(ctx, SHOPS.find((s) => s.id === id)));
  cafeTables(ctx, f, still, t);
  // the job queue: from the job centre door, leftwards along the footpath
  for (let i = 0; i < f.queue; i++) {
    const x = 590 - i * 17, y = STREET_Y + 18 + (i % 2) * 3;
    person(ctx, x, y, 1.05, 11 + i * 3, { slump: true, hat: i % 4 === 1 });
  }
  // walkers along the near kerb, some carrying shopping
  for (let i = 0; i < f.walkers; i++) {
    const dir = i % 2 ? 1 : -1, speed = 16 + hash(i) * 14;
    const x0 = hash(i + 40) * (W + 80) - 40;
    const x = still ? x0 : ((x0 + dir * t * speed) % (W + 80) + W + 80) % (W + 80) - 40;
    person(ctx, x, STREET_Y + 27 + (i % 3) * 2, 1.15, i, { bag: i % 3 !== 2 && f.gap > -4, step: still ? 0 : t * 7 + i, hat: i % 5 === 0 });
  }
  // traffic: busier when spending is up
  const cars = Math.max(1, Math.round(f.walkers / 4));
  for (let i = 0; i < cars; i++) {
    const dir = i % 2 ? 1 : -1, lane = dir > 0 ? STREET_Y + 108 : STREET_Y + 68;
    const x0 = hash(i + 90) * (W + 120);
    const x = still ? x0 : ((x0 + dir * t * (50 + i * 9)) % (W + 120) + W + 120) % (W + 120) - 60;
    car(ctx, x, lane, i, dir);
  }
  if (highlight) for (const id of highlight) ring(ctx, id, t);
}

const RINGS = { queue: [480, STREET_Y + 2, 130, 30], shops: [330, STREET_Y - 60, 190, 60], site: [800, 230, 120, 90], coffee: [338, STREET_Y - 40, 70, 40] };
function ring(ctx, id, t) {
  const r = RINGS[id]; if (!r) return;
  ctx.save();
  ctx.strokeStyle = rgba(C.gold5, 0.85); ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -t * 20;
  ctx.beginPath(); ctx.ellipse(r[0], r[1], r[2], r[3], 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/** Resident portrait as inline SVG markup: a deco bust in a medallion; mood -1/0/1 sets the mouth. */
export function portraitSVG(look, mood) {
  const mouth = mood > 0 ? 'M-6 6 Q0 11 6 6' : mood < 0 ? 'M-6 9 Q0 4 6 9' : 'M-5 7 L5 7';
  const brow = mood < 0 ? '<path d="M-9 -6 L-3 -4 M9 -6 L3 -4" stroke="#1a1d24" stroke-width="1.4" stroke-linecap="round"/>' : '';
  const hair = look.hat === 'hard'
    ? `<path d="M-15 -8 Q0 -26 15 -8 Z" fill="${C.gold3}"/><rect x="-18" y="-9" width="36" height="4" rx="2" fill="${C.gold5}"/>`
    : look.hat === 'cap'
      ? `<path d="M-14 -7 Q0 -24 14 -7 Z" fill="${C.teal7}"/><rect x="2" y="-9" width="18" height="4" rx="2" fill="${C.teal7}"/>`
      : `<path d="M-15 0 Q-17 -20 0 -20 Q17 -20 15 0 Q12 -10 0 -11 Q-12 -10 -15 0 Z" fill="${look.hair}"/>`;
  return `<svg viewBox="-32 -32 64 64" aria-hidden="true"><circle r="31" fill="${C.parch}" stroke="${C.gold5}" stroke-width="2"/><circle r="26" fill="none" stroke="${C.gold3}" stroke-width="0.8"/>`
    + `<path d="M-22 31 Q-20 14 0 13 Q20 14 22 31 Z" fill="${look.shirt}"/>`
    + `<circle cy="-3" r="14" fill="${look.skin}"/>${hair}`
    + `<circle cx="-5" cy="-2" r="1.6" fill="#1a1d24"/><circle cx="5" cy="-2" r="1.6" fill="#1a1d24"/>${brow}`
    + `<path d="${mouth}" stroke="#1a1d24" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;
}
