// Living Australian Economy: the Canvas 2D effects layer.
//
// Everything here draws in IMAGE PIXELS (the 1586 x 992 painting); the caller sets the canvas
// transform so the effects stay locked to the painting at any size and zoom. Effects are driven
// only by the smoothed signals from signals.js (see the table there). Positions over time are
// pure functions of the clock, so there are no particle arrays to leak, and a single time value
// gives a complete still frame (used for reduced motion). Cosmetic shapes (clouds) use a seeded PRNG.

import { IMG_W, IMG_H, RAIL, PAINTED_TRAIN, LANES, ROUTES, CHIMNEYS, SITES, ROADS, CENTRES, TURBINES, SOLAR } from './hotspots.js';

const TAU = Math.PI * 2;
const frac = (x) => x - Math.floor(x);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** mulberry32: small seeded PRNG for cosmetic shapes only. */
export function prng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Polyline with arc-length lookup. */
export function makePath(pts) {
  const seg = [];
  let L = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const l = Math.hypot(x1 - x0, y1 - y0);
    seg.push({ x0, y0, dx: x1 - x0, dy: y1 - y0, l, s: L });
    L += l;
  }
  const at = (s) => {
    s = Math.max(0, Math.min(L, s));
    let lo = 0, hi = seg.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (seg[mid].s <= s) lo = mid; else hi = mid - 1; }
    const g = seg[lo], u = g.l ? (s - g.s) / g.l : 0;
    return { x: g.x0 + g.dx * u, y: g.y0 + g.dy * u, a: Math.atan2(g.dy, g.dx) };
  };
  return { L, at, pts };
}

function sprite(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  return c;
}

export function createFx() {
  const rail = makePath(RAIL);
  // where the painted train sits on the track, the overlay train fades out (no double image)
  const [px0, px1, py0, py1] = PAINTED_TRAIN;
  const hiddenAt = (p) => smooth(px0 - 22, px0, p.x) * (1 - smooth(px1, px1 + 22, p.x)) * (p.y > py0 && p.y < py1 ? 1 : 0);
  const lanes = LANES.map((l) => ({ ...l, path: makePath(l.pts) }));
  const roads = ROADS.map((r) => makePath(r));

  // soft sprites, built once
  const puff = sprite(64, (g, n) => {
    const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(246,240,228,0.9)'); r.addColorStop(0.45, 'rgba(232,226,214,0.45)'); r.addColorStop(1, 'rgba(225,220,210,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });
  const glow = sprite(64, (g, n) => {
    const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(255,214,140,0.9)'); r.addColorStop(0.35, 'rgba(255,190,110,0.35)'); r.addColorStop(1, 'rgba(255,180,90,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });
  const red = sprite(32, (g, n) => {
    const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(255,120,90,1)'); r.addColorStop(0.3, 'rgba(255,70,50,0.55)'); r.addColorStop(1, 'rgba(255,60,40,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });
  const dust = sprite(48, (g, n) => {
    const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(214,170,112,0.7)'); r.addColorStop(1, 'rgba(214,170,112,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });
  // cloud shadows: blobs of overlapping soft circles from a seeded PRNG (cosmetic only)
  const rnd = prng(19);
  const clouds = [0, 1, 2, 3].map((k) => ({
    img: sprite(256, (g, n) => {
      for (let i = 0; i < 14; i++) {
        const x = n * (0.22 + 0.56 * rnd()), y = n * (0.32 + 0.36 * rnd()), r = n * (0.12 + 0.14 * rnd());
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(8,17,29,0.5)'); gr.addColorStop(1, 'rgba(8,17,29,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
    }),
    w: 300 + 160 * rnd(), y: 120 + k * 210 + 60 * rnd(), speed: 3.2 + 1.6 * rnd(), off: rnd(),
  }));

  // ---------------------------------------------------------------- pieces
  function drawClouds(g, t) {
    g.globalCompositeOperation = 'source-over';
    for (const c of clouds) {
      const span = IMG_W + c.w * 2;
      const x = frac(c.off + (t * c.speed) / span) * span - c.w;
      const y = c.y - 20 * Math.sin(x / 600);
      g.globalAlpha = 0.16;
      g.drawImage(c.img, x, y - c.w * 0.32, c.w, c.w * 0.64);
    }
    g.globalAlpha = 1;
  }

  function drawShip(g, p, kind, a) {
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.a);
    g.scale(1.3, 1.3);
    // wake: a soft V trailing the stern
    g.globalAlpha = a * 0.45;
    g.strokeStyle = 'rgba(240,248,250,1)';
    g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(-6, -1.2); g.lineTo(-24, -5.5); g.moveTo(-6, 1.2); g.lineTo(-24, 5.5); g.stroke();
    g.globalAlpha = a * 0.3;
    g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(-6, 0); g.lineTo(-18, 0); g.stroke();
    // hull
    g.globalAlpha = a;
    g.fillStyle = '#2a1d18';
    g.beginPath(); g.moveTo(8, 0); g.lineTo(5, -2.3); g.lineTo(-6.5, -2.3); g.lineTo(-6.5, 2.3); g.lineTo(5, 2.3); g.closePath(); g.fill();
    g.fillStyle = '#a8402c';
    g.fillRect(-6.5, -2.3, 11.5, 0.7);
    if (kind === 'box') {
      const cols = ['#c49a4c', '#3f6f7a', '#b3533a', '#d8cfb8'];
      for (let i = 0; i < 4; i++) { g.fillStyle = cols[i]; g.fillRect(-3 + i * 1.9, -1.5, 1.6, 3); }
    } else if (kind === 'tanker') {
      g.fillStyle = '#d8d2c2'; g.beginPath(); g.arc(1, 0, 1.2, 0, TAU); g.arc(-2.2, 0, 1.2, 0, TAU); g.fill();
    } else {
      g.fillStyle = '#7a4a32'; g.fillRect(-3.5, -1.3, 7, 2.6);
    }
    g.fillStyle = '#efe7d3';
    g.fillRect(-6.2, -1.6, 2.4, 3.2);
    g.restore();
  }

  function drawShips(g, t, S) {
    for (const lane of lanes) {
      const level = lane.dir === 'out' ? S.shipping : S.inbound;
      const count = level * 3 * lane.w; // up to three ships per lane
      const speed = 5 + 4 * level;       // image px per second
      const slots = 3;
      for (let i = 0; i < slots; i++) {
        const vis = Math.max(0, Math.min(1, count - i));
        if (vis <= 0.01) continue;
        const u = frac((t * speed) / lane.path.L + i / slots + lane.pts[0][0] * 0.0007);
        const a = vis * smooth(0, 0.1, u) * (1 - smooth(0.88, 1, u));
        if (a <= 0.01) continue;
        drawShip(g, lane.path.at(u * lane.path.L), lane.kind, a);
      }
    }
  }

  function drawTrain(g, t, S) {
    const n = S.rail > 0.62 ? 2 : 1;
    const speed = 9 + 16 * S.rail;
    const cars = 7, gapS = 8.4, span = rail.L + cars * gapS + 40;
    for (let k = 0; k < n; k++) {
      const head = frac((t * speed) / span + k * 0.5) * span;
      for (let c = 0; c < cars; c++) {
        const s = head - c * gapS;
        if (s < 0 || s > rail.L) continue;
        const p = rail.at(s);
        const a = (1 - hiddenAt(p)) * smooth(0, 18, s) * (1 - smooth(rail.L - 18, rail.L, s));
        if (a < 0.02) continue;
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = a;
        if (c === 0) {
          g.fillStyle = '#b7342a'; g.fillRect(-3.8, -1.8, 7.6, 3.6);
          g.fillStyle = '#f1d9a0'; g.fillRect(2.6, -1.1, 1.1, 2.2);
        } else {
          g.fillStyle = '#4a3226'; g.fillRect(-3.6, -1.7, 7.2, 3.4);
          g.fillStyle = '#b5743c'; g.fillRect(-3.1, -1.1, 6.2, 2.2);
        }
        g.restore();
        if (c === 0) { g.globalAlpha = a * 0.55; g.globalCompositeOperation = 'lighter'; g.drawImage(glow, p.x + Math.cos(p.a) * 6 - 6, p.y + Math.sin(p.a) * 6 - 6, 12, 12); g.globalCompositeOperation = 'source-over'; }
      }
    }
    g.globalAlpha = 1;
  }

  function drawSmoke(g, t, S) {
    for (let e = 0; e < CHIMNEYS.length; e++) {
      const ch = CHIMNEYS[e];
      const level = ch.src === 'power' ? S.power : S.industry;
      const on = smooth(ch.min, ch.min + 0.08, level);
      if (on <= 0.01) continue;
      const intensity = on * (0.25 + 0.75 * level);
      const n = 9, rate = 0.07 + 0.05 * level;
      for (let k = 0; k < n; k++) {
        const ph = frac(t * rate + k / n + e * 0.137);
        const x = ch.x + 26 * ph * ph + 2.5 * Math.sin(ph * 7 + k + e);
        const y = ch.y - 48 * ph;
        const r = 2.2 + 13 * ph;
        g.globalAlpha = intensity * 0.6 * Math.sin(Math.PI * Math.min(1, ph * 1.15)) * (1 - ph * 0.6);
        if (g.globalAlpha < 0.01) continue;
        g.drawImage(puff, x - r, y - r, r * 2, r * 2);
      }
    }
    g.globalAlpha = 1;
  }

  function drawConstruction(g, t, S) {
    const active = S.construction * SITES.length * 0.9;
    for (let i = 0; i < SITES.length; i++) {
      const vis = Math.max(0, Math.min(1, active - i));
      if (vis <= 0.02) continue;
      const [x, y] = SITES[i];
      // a fine crane silhouette, engraved style
      g.globalAlpha = 0.75 * vis;
      g.strokeStyle = '#2b2119'; g.lineWidth = 0.9;
      const swing = 0.15 * Math.sin(t * 0.25 + i);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 15);
      g.moveTo(x - 4 * Math.cos(swing), y - 15); g.lineTo(x + 11 * Math.cos(swing), y - 15 - 11 * Math.sin(swing) * 0.2);
      g.moveTo(x + 9 * Math.cos(swing), y - 15); g.lineTo(x + 9 * Math.cos(swing), y - 10.5);
      g.stroke();
      // blinking aviation light
      const blink = Math.max(0, Math.sin(t * 2.2 + i * 1.7));
      g.globalAlpha = vis * (0.25 + 0.75 * blink);
      g.globalCompositeOperation = 'lighter';
      g.drawImage(red, x - 3.5, y - 18.5, 7, 7);
      g.globalCompositeOperation = 'source-over';
      // site dust when building is brisk
      if (S.construction > 0.5) {
        const ph = frac(t * 0.12 + i * 0.31);
        g.globalAlpha = vis * (S.construction - 0.5) * 1.4 * Math.sin(Math.PI * ph);
        const r = 4 + 8 * ph;
        g.drawImage(dust, x + 4 - r + 6 * ph, y - r * 0.6 - 3 * ph, r * 2, r * 1.2);
      }
    }
    g.globalAlpha = 1;
  }

  function drawTraffic(g, t, S) {
    g.globalCompositeOperation = 'lighter';
    for (let r = 0; r < roads.length; r++) {
      const p = roads[r];
      const n = Math.round(2 + 12 * S.traffic * (p.L / 180));
      const v = 6 + 10 * S.traffic;
      for (let i = 0; i < n; i++) {
        const back = i % 2 === 1;
        let u = frac((t * v) / p.L + i / n + r * 0.21);
        if (back) u = 1 - u;
        const q = p.at(u * p.L);
        const off = back ? 1.1 : -1.1;
        const x = q.x - Math.sin(q.a) * off, y = q.y + Math.cos(q.a) * off;
        g.globalAlpha = 0.55 + 0.35 * S.traffic;
        g.fillStyle = back ? 'rgba(255,110,80,1)' : 'rgba(255,240,205,1)';
        g.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  function drawCityGlow(g, t, S) {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < CENTRES.length; i++) {
      const [x, y, r] = CENTRES[i];
      g.globalAlpha = 0.05 + 0.16 * S.cityGlow * (0.9 + 0.1 * Math.sin(t * 0.6 + i));
      g.drawImage(glow, x - r, y - r * 0.8, r * 2, r * 1.6);
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  function drawRenewables(g, t, S) {
    if (S.renew < 0.2) return;
    const k = (S.renew - 0.2) / 0.8;
    g.globalCompositeOperation = 'lighter';
    // faint shimmer at the painted turbine hubs (no blades are drawn over the painting)
    for (let i = 0; i < TURBINES.length; i++) {
      const [x, y] = TURBINES[i];
      g.globalAlpha = k * 0.5 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.9));
      g.drawImage(glow, x - 7, y - 7, 14, 14);
    }
    // a slow light sweep across the solar field
    const sweep = frac(t * 0.06);
    const sx = SOLAR.x - 30 + (SOLAR.w + 60) * sweep;
    g.save();
    g.beginPath(); g.ellipse(SOLAR.x + SOLAR.w / 2, SOLAR.y + SOLAR.h / 2, SOLAR.w / 2, SOLAR.h / 2, -0.12, 0, TAU); g.clip();
    const gr = g.createLinearGradient(sx - 14, 0, sx + 14, 0);
    gr.addColorStop(0, 'rgba(200,230,255,0)'); gr.addColorStop(0.5, 'rgba(220,240,255,0.55)'); gr.addColorStop(1, 'rgba(200,230,255,0)');
    g.globalAlpha = 0.5 * k;
    g.fillStyle = gr;
    g.fillRect(sx - 14, SOLAR.y, 28, SOLAR.h);
    g.restore();
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  function drawRoutes(g, t, S, motion, scale) {
    g.save();
    g.lineCap = 'round';
    for (const r of ROUTES) {
      const level = r.dir === 'out' ? S.tradeX : S.tradeM;
      const w = 1 + 3.2 * level;
      const col = r.dir === 'out' ? '230,203,139' : '95,176,173';
      g.beginPath(); g.moveTo(r.from[0], r.from[1]); g.quadraticCurveTo(r.c[0], r.c[1], r.to[0], r.to[1]);
      g.setLineDash([]);
      g.strokeStyle = `rgba(${col},0.16)`; g.lineWidth = w * 3.2; g.stroke();
      g.setLineDash([9, 7]);
      g.lineDashOffset = motion ? -(t * (10 + 14 * level)) % 16 : 0;
      g.strokeStyle = `rgba(${col},0.85)`; g.lineWidth = w; g.stroke();
      g.setLineDash([]);
      g.fillStyle = `rgba(${col},0.95)`;
      g.beginPath(); g.arc(r.from[0], r.from[1], 2.2 + w * 0.4, 0, TAU); g.fill();
      g.font = `${(12 / scale).toFixed(2)}px Marcellus, Cinzel, Georgia, serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if ('letterSpacing' in g) g.letterSpacing = `${(1.6 / scale).toFixed(2)}px`;
      g.lineWidth = 3.5 / scale; g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,17,29,0.7)'; g.strokeText(r.label.toUpperCase(), r.lab[0], r.lab[1]);
      g.fillStyle = 'rgba(246,232,194,0.95)'; g.fillText(r.label.toUpperCase(), r.lab[0], r.lab[1]);
    }
    g.restore();
  }

  return {
    /**
     * @param g 2D context, already transformed to image pixels and clipped to the painting
     * @param t seconds of animation clock
     * @param S smoothed signals
     * @param ov overlays { activity, trade }
     * @param motion false for a still frame
     * @param scale screen pixels per image pixel (labels keep a constant on-screen size)
     */
    draw(g, t, S, ov, motion = true, scale = 1, skip = {}) {
      if (ov.activity) {
        if (!skip.clouds) drawClouds(g, t);
        if (!skip.cityGlow) drawCityGlow(g, t, S);
        if (!skip.renewables) drawRenewables(g, t, S);
        if (!skip.traffic) drawTraffic(g, t, S);
        if (!skip.construction) drawConstruction(g, t, S);
        if (!skip.train) drawTrain(g, t, S);
        if (!skip.ships) drawShips(g, t, S);
        if (!skip.smoke) drawSmoke(g, t, S);
      }
      if (ov.trade) drawRoutes(g, t, S, motion, scale);
    },
    rail,
    parts: { drawClouds, drawCityGlow, drawRenewables, drawTraffic, drawConstruction, drawTrain, drawShips, drawSmoke, drawShip, drawRoutes },
    sprites: { puff, glow, red, dust },
  };
}

export { IMG_W, IMG_H };
