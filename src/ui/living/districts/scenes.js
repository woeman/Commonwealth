// Districts: the six painted scenes. Each builder takes the scene parameters from model.js (and the
// palette read from the CSS tokens) and returns a description the renderer draws:
//
//   { box: [x0, y0, x1, y1, zTop],    world extent to frame
//     sky: { far, near, ground },     colours of the distance haze and the ground
//     ground(ctx, iso, W, H),         cached: terrain, roads, fields, pits, water
//     items: [{ k, draw(ctx, iso, time) }]   depth-sorted (k = x + y), drawn every frame
//     over(ctx, iso, time)            smoke, steam and glints above everything
//     light: {...}                    final grade (finishLayer options)
//     moving: bool }                  whether anything animates
//
// Positions are illustrative places, not real locations; counts follow the model (see model.js).

import { rng, h01, mix, tone, css, desat, poly, rect, line, polyline, box, gable, hip, cylinder, tree, person, puff, strokes, along, vehicle, faceQuad, blotches, ZK } from './paint.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- shared pieces
function groundFill(ctx, iso, W, H, x0, y0, x1, y1, col) {
  poly(ctx, [iso.p(x0, y0), iso.p(x1, y0), iso.p(x1, y1), iso.p(x0, y1)], css(col));
}
/** Distance haze over the top of the frame (the top of the screen is the far distance). */
function haze(ctx, W, H, far, depth = 0.34) {
  const g = ctx.createLinearGradient(0, 0, 0, H * depth);
  g.addColorStop(0, css(far, 0.95)); g.addColorStop(0.55, css(far, 0.45)); g.addColorStop(1, css(far, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * depth);
}
function road(ctx, iso, x, y, w, d, col = [58, 60, 66], o = {}) {
  rect(ctx, iso, x, y, w, d, css(col));
  // kerbs
  const kerb = css(o.kerb || [196, 186, 164], 0.75);
  if (w > d) { line(ctx, iso.p(x, y), iso.p(x + w, y), kerb, 1); line(ctx, iso.p(x, y + d), iso.p(x + w, y + d), kerb, 1); }
  else { line(ctx, iso.p(x, y), iso.p(x, y + d), kerb, 1); line(ctx, iso.p(x + w, y), iso.p(x + w, y + d), kerb, 1); }
  if (o.dash) {
    ctx.setLineDash([iso.U * 0.5, iso.U * 0.6]);
    if (w > d) line(ctx, iso.p(x, y + d / 2), iso.p(x + w, y + d / 2), css([236, 224, 190], 0.55), 1);
    else line(ctx, iso.p(x + w / 2, y), iso.p(x + w / 2, y + d), css([236, 224, 190], 0.55), 1);
    ctx.setLineDash([]);
  }
}
function towerCrane(ctx, iso, x, y, hgt, jib, ang, col, o = {}) {
  const base = iso.p(x, y, 0), top = iso.p(x, y, hgt);
  const U = iso.U;
  // mast: a lattice of two rails
  const off = 0.16;
  const a1 = iso.p(x - off, y + off, 0), a2 = iso.p(x - off, y + off, hgt), b1 = iso.p(x + off, y - off, 0), b2 = iso.p(x + off, y - off, hgt);
  line(ctx, a1, a2, css(col), Math.max(1.3, U * 0.09)); line(ctx, b1, b2, css(tone(col, -0.3)), Math.max(1.3, U * 0.09));
  ctx.lineWidth = 0.8; ctx.strokeStyle = css(col, 0.8);
  const n = Math.max(4, Math.round(hgt * 2));
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const p = iso.p(x - off, y + off, (hgt * i) / n), q = iso.p(x + off, y - off, (hgt * (i + 1)) / n);
    ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
  }
  ctx.stroke();
  // jib and counter-jib in the horizontal plane at the top
  const jx = Math.cos(ang), jy = Math.sin(ang);
  const tip = iso.p(x + jx * jib, y + jy * jib, hgt), tail = iso.p(x - jx * jib * 0.35, y - jy * jib * 0.35, hgt);
  const peak = iso.p(x, y, hgt + 1);
  line(ctx, tail, tip, css(col), Math.max(1.6, U * 0.11));
  line(ctx, peak, tip, css(col, 0.6), 0.7); line(ctx, peak, tail, css(col, 0.6), 0.7);
  line(ctx, top, peak, css(col), Math.max(1, U * 0.06));
  // counterweight and cab
  const cw = iso.p(x - jx * jib * 0.3, y - jy * jib * 0.3, hgt);
  ctx.fillStyle = css([90, 92, 98]); ctx.fillRect(cw[0] - U * 0.18, cw[1] - U * 0.1, U * 0.36, U * 0.28);
  ctx.fillStyle = css(tone(col, 0.1)); ctx.fillRect(top[0] - U * 0.14, top[1] - U * 0.05, U * 0.28, U * 0.3);
  // hook line
  const tr = o.trolley ?? 0.65;
  const hk = iso.p(x + jx * jib * tr, y + jy * jib * tr, hgt), hk2 = iso.p(x + jx * jib * tr, y + jy * jib * tr, Math.max(0.3, hgt * (o.drop ?? 0.45)));
  line(ctx, hk, hk2, css([40, 40, 46], 0.8), 0.7);
  if (o.load) { ctx.fillStyle = css(o.load); ctx.fillRect(hk2[0] - U * 0.2, hk2[1], U * 0.4, U * 0.16); }
  if (o.beacon) { ctx.fillStyle = css([255, 90, 60], 0.9); ctx.beginPath(); ctx.arc(peak[0], peak[1] - 2, 1.6, 0, TAU); ctx.fill(); }
  void base;
}
const S_ITEMS = (list) => list.sort((a, b) => a.k - b.k);

// ================================================================== SUBURB
function suburb(p, pal) {
  const S = p.scene;
  const lawn = mix(pal.euc300, pal.euc500, 0.35);
  const grass = mix(pal.euc500, pal.sand500, 0.32);
  const items = [];
  const shadowsL = [];
  const MAIN_Y = 19;
  const XS = [-2, 6, 14, 22];           // streets running along y (north of the main road)
  const XS_S = [-2, 6, 14];             // and south of it
  const YS = [6.3, 12.6];               // cross streets north of the main road
  const YS_S = [28.5];                  // and south
  const roads = [{ x: -14, y: MAIN_Y, w: 70, d: 1.4, dash: true }];
  for (const x of XS) roads.push({ x, y: -14, w: 1.2, d: MAIN_Y + 14 });
  for (const x of XS_S) roads.push({ x, y: MAIN_Y + 1.4, w: 1.2, d: 30 });
  for (const y of YS) roads.push({ x: -14, y, w: 37.2, d: 1.2 });
  for (const y of YS_S) roads.push({ x: -14, y, w: 29.2, d: 1.2 });
  // blocks between the streets; lots face the street on each long side
  const blocks = [];
  const xr = (xs) => xs.slice(0, -1).map((x, i) => [x + 1.2, xs[i + 1]]);
  for (const [x0, x1] of xr(XS)) for (const [y0, y1] of [[-6, 6.3], [7.8, 12.6], [13.8, MAIN_Y]]) blocks.push([x0, y0, x1, y1]);
  for (const [x0, x1] of xr(XS_S)) for (const [y0, y1] of [[MAIN_Y + 1.4, 28.5], [29.7, 38]]) blocks.push([x0, y0, x1, y1]);
  const slots = [];
  for (const [x0, y0, x1, y1] of blocks) {
    for (let y = y0 + 0.15; y + 2.55 <= y1; y += 2.7) {
      slots.push({ x: x0 + 0.1, y, face: 'w' });
      slots.push({ x: x1 - 2.7, y, face: 'e' });
    }
  }
  const ordered = slots.map((s, i) => ({ ...s, i, dist: Math.hypot(s.x - 13, (s.y - 13) * 1.1) + h01('lot', i) * 3 })).sort((a, b) => a.dist - b.dist);
  const houses = ordered.slice(0, S.houses);
  const vacant = ordered.slice(S.houses);
  // for-lease boards on a stable selection of homes
  const leaseRank = houses.map((s, i) => ({ i, r: h01('lease', s.i) })).sort((a, b) => a.r - b.r).slice(0, S.leaseBoards).map((x) => x.i);
  const WALLS = [mix(pal.ochre500, [150, 80, 60], 0.45), pal.parch, pal.sand300, mix(pal.ochre700, pal.sand500, 0.35), [214, 206, 190], mix(pal.ochre500, pal.sand300, 0.5)];
  const ROOFS = [mix(pal.ochre500, [120, 50, 40], 0.3), [96, 104, 112], mix(pal.ochre700, pal.ochre500, 0.5), [70, 84, 92], mix(pal.teal700, [90, 100, 100], 0.5), [150, 146, 136]];
  const front = (s) => (s.face === 'w' ? -1 : 1); // the street is at -x ('w') or +x ('e')
  houses.forEach((s, i) => {
    const two = h01('two', s.i) < S.density * 0.8;
    const wall = WALLS[(h01('wall', s.i) * WALLS.length) | 0], roof = ROOFS[(h01('roof', s.i) * ROOFS.length) | 0];
    const lease = leaseRank.includes(i);
    const hw = two ? 1.4 : 1.55, hd = two ? 1.5 : 1.75, hh = two ? 1.2 : 0.6;
    const hx = s.face === 'w' ? s.x + 0.35 : s.x + 2.6 - hw - 0.35;
    const hy = s.y + (2.6 - hd) / 2;
    shadowsL.push([hx, hy, hw, hd, hh + 0.4]);
    const treeCol = h01('jac', s.i) < 0.2 ? pal.jacaranda : mix(pal.euc500, pal.euc700, h01('t', s.i));
    // back yard: a tree, sometimes a pool
    const backX = s.face === 'w' ? s.x + 2.15 : s.x + 0.45;
    const ty = s.y + 0.5 + h01('ty', s.i) * 1.6;
    if (h01('hasTree', s.i) < 0.75) items.push({ k: backX + ty, draw: (ctx, iso) => tree(ctx, iso, backX, ty, 0.8 + h01('ts', s.i) * 0.45, treeCol, 77 + s.i, { h: 1.7 }) });
    items.push({
      k: hx + hy + hw / 2 + hd / 2,
      draw: (ctx, iso) => {
        box(ctx, iso, hx, hy, 0, hw, hd, hh, wall);
        const win = css(mix(pal.navy700, pal.teal500, 0.35));
        const fr = css(pal.ivory, 0.7);
        for (const face of ['left', 'right']) for (let lv = 0; lv < (two ? 2 : 1); lv++) {
          const v0 = two ? 0.14 + lv * 0.5 : 0.3, v1 = v0 + (two ? 0.26 : 0.4);
          poly(ctx, faceQuad(iso, face, hx, hy, 0, hw, hd, hh, 0.16, 0.4, v0, v1), win, fr, 0.5);
          poly(ctx, faceQuad(iso, face, hx, hy, 0, hw, hd, hh, 0.6, 0.84, v0, v1), win, fr, 0.5);
        }
        if (h01('roofType', s.i) < 0.55) hip(ctx, iso, hx, hy, hh, hw, hd, 0.5, roof);
        else gable(ctx, iso, hx, hy, hh, hw, hd, 0.5, roof, 'y');
      },
    });
    if (lease) {
      const bx = s.face === 'w' ? s.x + 0.12 : s.x + 2.5, by = s.y + 2.3;
      items.push({
        k: bx + by + 0.1,
        draw: (ctx, iso) => {
          line(ctx, iso.p(bx, by, 0), iso.p(bx, by, 1.05), css([240, 236, 226]), Math.max(1, iso.U * 0.05));
          const q = [iso.p(bx, by - 0.4, 0.6), iso.p(bx, by + 0.4, 0.6), iso.p(bx, by + 0.4, 1.05), iso.p(bx, by - 0.4, 1.05)];
          poly(ctx, q, css(pal.gold300), css(pal.gold700), 0.8);
          poly(ctx, [iso.p(bx, by - 0.4, 0.6), iso.p(bx, by + 0.4, 0.6), iso.p(bx, by + 0.4, 0.71), iso.p(bx, by - 0.4, 0.71)], css(pal.teal500));
        },
      });
    }
  });
  // vacant lots grow bush; a few gums
  vacant.forEach((s, j) => { if (h01('vt', s.i) < 0.55) { const x = s.x + 0.5 + h01('vx', s.i) * 1.6, y = s.y + 0.5 + h01('vy', s.i) * 1.6; items.push({ k: x + y, draw: (ctx, iso) => tree(ctx, iso, x, y, 0.9 + h01('vs', s.i) * 0.5, mix(pal.euc500, pal.euc700, h01('vc', s.i)), 4000 + j, { h: 2 }) }); } });
  // ------------------------------------------------ the new estate (the residential pipeline)
  const EX = 27; // new street along y
  const lotsXY = [];
  for (let j = 0; j < 4; j++) { lotsXY.push({ x: EX - 2.9, y: MAIN_Y + 1.9 + j * 2.9 }); lotsXY.push({ x: EX + 1.5, y: MAIN_Y + 1.9 + j * 2.9 }); }
  const estate = S.lots.map((l, i) => ({ ...l, ...lotsXY[i] }));
  const anyBuild = estate.some((l) => l.stage !== 'planned');
  const cranes = [];
  for (let c = 0; c < S.cranes; c++) cranes.push({ x: EX + (c % 2 ? 5.6 : -4.6), y: MAIN_Y + 4 + c * 3.6, seed: c });
  estate.forEach((l, i) => {
    const w = 2.6, d = 2.6;
    const sx = l.x + 0.45, sy = l.y + 0.45, sw = 1.7, sd = 1.7;
    if (l.stage === 'construction') shadowsL.push([sx, sy, sw, sd, 0.4]);
    items.push({
      k: l.x + l.y + 2,
      draw: (ctx, iso, time) => {
        const dirt = mix(pal.sand500, pal.ochre500, 0.3);
        rect(ctx, iso, l.x, l.y, w, d, css(dirt));
        strokes(ctx, [iso.p(l.x, l.y), iso.p(l.x + w, l.y), iso.p(l.x + w, l.y + d), iso.p(l.x, l.y + d)], [tone(dirt, 0.15), tone(dirt, -0.15)], 30, iso.U * 0.5, 600 + i, 0.3);
        const peg = css(pal.ochre300);
        for (const [px, py] of [[l.x + 0.2, l.y + 0.2], [l.x + w - 0.2, l.y + 0.2], [l.x + w - 0.2, l.y + d - 0.2], [l.x + 0.2, l.y + d - 0.2]]) line(ctx, iso.p(px, py, 0), iso.p(px, py, 0.3), peg, 1.4);
        if (l.stage === 'planned') {
          ctx.setLineDash([3, 3]);
          rect(ctx, iso, l.x + 0.2, l.y + 0.2, w - 0.4, d - 0.4, null, 0.02, css(pal.ivory, 0.75), 0.9);
          ctx.setLineDash([]);
          return;
        }
        const slab = l.stage === 'foundations' ? Math.min(1, l.progress / 0.15) : 1;
        box(ctx, iso, sx, sy, 0, sw * (0.35 + 0.65 * slab), sd, 0.1, [196, 194, 186], { lw: 0.5 });
        if (l.stage === 'foundations' && !l.stalled) person(ctx, iso, sx + sw + 0.3, sy + 0.8, pal.hivis);
        if (l.stage === 'construction') {
          const k = Math.min(1, (l.progress - 0.15) / 0.55);
          const hh = 0.62 * Math.max(0.25, k);
          const timber = css(l.stalled ? desat(pal.sand500, 0.5) : mix(pal.sand300, pal.gold300, 0.5));
          const lw = Math.max(1, iso.U * 0.06);
          for (let u = 0; u <= 6; u++) {
            line(ctx, iso.p(sx + (sw * u) / 6, sy + sd, 0.1), iso.p(sx + (sw * u) / 6, sy + sd, 0.1 + hh), timber, lw);
            line(ctx, iso.p(sx + sw, sy + (sd * u) / 6, 0.1), iso.p(sx + sw, sy + (sd * u) / 6, 0.1 + hh), timber, lw);
            line(ctx, iso.p(sx + (sw * u) / 6, sy, 0.1), iso.p(sx + (sw * u) / 6, sy, 0.1 + hh), timber, lw * 0.7);
          }
          polyline(ctx, [iso.p(sx, sy, 0.1 + hh), iso.p(sx, sy + sd, 0.1 + hh), iso.p(sx + sw, sy + sd, 0.1 + hh), iso.p(sx + sw, sy, 0.1 + hh), iso.p(sx, sy, 0.1 + hh)], timber, lw * 1.2);
          // wall cladding goes on as the frame completes
          if (k > 0.45) {
            const clad = Math.min(1, (k - 0.45) / 0.4);
            const wc = l.stalled ? desat(pal.parch2, 0.4) : pal.parch;
            poly(ctx, faceQuad(iso, 'left', sx, sy, 0.1, sw, sd, hh, 0, clad, 0, 1), css(wc, 0.92), css([24, 22, 30], 0.3), 0.6);
            poly(ctx, faceQuad(iso, 'right', sx, sy, 0.1, sw, sd, hh, 0, clad * 0.8, 0, 1), css(tone(wc, -0.3), 0.92), css([24, 22, 30], 0.3), 0.6);
          }
          if (k > 0.7) for (let u = 0; u <= 5; u++) { const yy = sy + (sd * u) / 5; polyline(ctx, [iso.p(sx, yy, 0.1 + hh), iso.p(sx + sw / 2, yy, 0.1 + hh + 0.5), iso.p(sx + sw, yy, 0.1 + hh)], timber, lw); }
          if (l.stalled) { // a tarpaulin and a temporary fence: work has stopped
            poly(ctx, faceQuad(iso, 'left', sx, sy, 0.1, sw, sd, hh, 0.05, 0.75, 0, 0.95), css(mix(pal.teal700, [120, 130, 140], 0.5), 0.88));
            ctx.setLineDash([2, 2]);
            polyline(ctx, [iso.p(l.x, l.y + d, 0.5), iso.p(l.x + w, l.y + d, 0.5), iso.p(l.x + w, l.y, 0.5)], css([210, 210, 206], 0.85), 0.9);
            ctx.setLineDash([]);
          } else {
            const bob = Math.sin(time * 2 + i) * 0.05;
            person(ctx, iso, sx + 0.3, sy + sd + 0.35 + bob, pal.hivis);
            person(ctx, iso, sx + sw + 0.4, sy + 0.6 - bob, pal.hivis);
          }
        }
      },
    });
  });
  for (const c of cranes) {
    items.push({
      k: c.x + c.y,
      draw: (ctx, iso, time) => {
        const ang = 2.2 + c.seed * 1.4 + (S.cranesWorking ? Math.sin(time * 0.12 + c.seed) * 0.9 : 0);
        towerCrane(ctx, iso, c.x, c.y, 6.2, 4.4, ang, S.cranesWorking ? pal.gold500 : desat(pal.gold500, 0.65), { beacon: S.cranesWorking, load: S.cranesWorking ? [150, 120, 80] : null, trolley: 0.6 + 0.25 * Math.sin(time * 0.4 + c.seed) * (S.cranesWorking ? 1 : 0) });
      },
    });
  }
  // street trees along the main road
  for (let x = -8; x < 40; x += 3.1) {
    if (XS.some((sx) => Math.abs(x - sx - 0.6) < 1.5) || Math.abs(x - EX - 0.6) < 1.6) continue;
    const y = MAIN_Y + 1.85;
    items.push({ k: x + y, draw: (ctx, iso) => tree(ctx, iso, x, y, 0.75, mix(pal.euc500, pal.euc300, 0.3), 300 + Math.round(x * 7), { h: 1.6 }) });
  }
  // fringe bushland beyond the estate
  for (let i = 0; i < 26; i++) {
    const x = 33 + h01('bx', i) * 10, y = MAIN_Y + 2 + h01('by', i) * 16;
    items.push({ k: x + y, draw: (ctx, iso) => tree(ctx, iso, x, y, 1 + h01('bs', i) * 0.5, mix(pal.euc500, pal.euc700, h01('bc', i)), 5000 + i, { h: 2.1 }) });
  }
  // traffic: household consumption sets the number of cars
  const paths = [
    [[-14, MAIN_Y + 0.4], [50, MAIN_Y + 0.4]], [[50, MAIN_Y + 1.05], [-14, MAIN_Y + 1.05]],
    [[6.6, -10], [6.6, MAIN_Y]], [[14.6, MAIN_Y], [14.6, -10]], [[6.6, MAIN_Y + 1.4], [6.6, 40]], [[-10, 12.9], [22, 12.9]], [[22.6, -10], [22.6, MAIN_Y]], [[22, 6.9], [-10, 6.9]],
  ];
  const CAR = [pal.ivory, [170, 40, 40], pal.teal500, [60, 64, 74], pal.gold300, [120, 130, 140], pal.ochre300];
  const cars = [];
  for (let i = 0; i < S.cars; i++) {
    const path = paths[i < 6 ? i % 2 : i % paths.length];
    cars.push({ path, off: h01('car', i), speed: (i < 6 || i % paths.length < 2 ? 0.022 : 0.04) * (0.8 + h01('sp', i) * 0.4), col: CAR[i % CAR.length] });
  }
  // parked cars in driveways
  houses.forEach((s, i) => {
    if (h01('park', s.i) > 0.45) return;
    const x = s.face === 'w' ? s.x + 0.4 : s.x + 2.2, y = s.y + 2.25;
    items.push({ k: x + y, draw: (ctx, iso) => vehicle(ctx, iso, x, y, 0, 1, 0, CAR[(i * 3) % CAR.length], 'car') });
  });
  return {
    box: [-2, -1, 32, 33, 3], zoom: 1.14, sky: { far: mix(pal.sky, pal.gold100, 0.3), ground: grass }, shadows: shadowsL,
    ground(ctx, iso, W, H) {
      ctx.fillStyle = css(grass); ctx.fillRect(0, 0, W, H);
      blotches(ctx, W, H, [tone(grass, 0.18), tone(grass, -0.2), pal.sand500, pal.euc700], 60, 3, W * 0.05, W * 0.16, 0.22);
      strokes(ctx, [[0, 0], [W, 0], [W, H], [0, H]], [tone(grass, 0.2), tone(grass, -0.2), pal.sand500, pal.euc700], Math.round(W * H / 700), iso.U * 0.8, 5, 0.2);
      // paddocks beyond the estate (land not yet developed)
      poly(ctx, [iso.p(32, MAIN_Y + 1.6), iso.p(60, MAIN_Y + 1.6), iso.p(60, 60), iso.p(32, 60)], css(mix(grass, pal.sand300, 0.35)));
      // lots: lawns, fences, pools and driveways
      for (const s of houses) {
        const c = tone(lawn, (h01('lawn', s.i) - 0.5) * 0.16);
        rect(ctx, iso, s.x, s.y, 2.6, 2.6, css(c), 0, css([120, 100, 80], 0.35), 0.6);
        if (h01('pool', s.i) < 0.22) { const px = s.face === 'w' ? s.x + 1.85 : s.x + 0.2; rect(ctx, iso, px, s.y + 0.4, 0.6, 1.1, css(mix(pal.teal300, pal.ivory, 0.2)), 0, css(pal.ivory, 0.8), 0.7); }
        const dx = s.face === 'w' ? s.x - 0.1 : s.x + 1.9;
        rect(ctx, iso, dx, s.y + 2.0, 0.8, 0.5, css([188, 182, 170]));
      }
      for (const r of roads) road(ctx, iso, r.x, r.y, r.w, r.d, [88, 88, 92], { dash: r.dash });
      // footpaths along the main road
      line(ctx, iso.p(-14, MAIN_Y - 0.25), iso.p(56, MAIN_Y - 0.25), css(pal.sand300, 0.6), Math.max(1, iso.U * 0.18));
      line(ctx, iso.p(-14, MAIN_Y + 1.65), iso.p(56, MAIN_Y + 1.65), css(pal.sand300, 0.6), Math.max(1, iso.U * 0.18));
      // the new estate street: fresh asphalt once building is under way, gravel while only planned
      road(ctx, iso, EX, MAIN_Y + 1.4, 1.2, 12, anyBuild ? [48, 50, 56] : mix(pal.sand500, [140, 130, 120], 0.5), { kerb: anyBuild ? [222, 216, 200] : pal.sand300 });
    },
    items,
    dynamic(time) {
      return cars.map((c) => {
        const [x, y, , dx, dy] = along(c.path, c.off + time * c.speed);
        return { k: x + y, draw: (ctx, iso) => vehicle(ctx, iso, x, y, 0, dx, dy, c.col, 'car') };
      });
    },
    over: null, moving: true, light: { light: [255, 214, 150], lightA: 0.22 },
  };
}

// ================================================================== FINANCIAL DISTRICT
function cbd(p, pal) {
  const S = p.scene;
  const items = [];
  const stone = mix(pal.sand500, pal.navy700, 0.55);
  const plaza = mix(pal.sand300, pal.navy700, 0.5);
  const dim = S.stress; // financial stress: dimmer lights, fewer people (never a red wash)
  const glow = mix(pal.gold300, pal.gold100, 0.4);
  // tower slots, the oldest and tallest at the centre
  const SLOTS = [
    { x: 14, y: 8, w: 3.4, d: 3.4, h: 13 }, { x: 19.5, y: 7, w: 3, d: 3, h: 10.5 }, { x: 9, y: 11.5, w: 3, d: 3.2, h: 9 },
    { x: 15, y: 13.5, w: 2.8, d: 2.8, h: 8 }, { x: 24, y: 10.5, w: 3.2, d: 2.8, h: 11.5 }, { x: 20, y: 13, w: 2.6, d: 2.6, h: 6.5 },
    { x: 10, y: 4.5, w: 2.8, d: 2.8, h: 8.5 }, { x: 25, y: 5, w: 2.8, d: 2.8, h: 7.5 }, { x: 5, y: 9, w: 2.6, d: 2.6, h: 6 }, { x: 28.5, y: 9, w: 2.6, d: 2.6, h: 9.5 },
  ];
  const n = S.towers;
  const towers = SLOTS.slice(0, n).map((t, i) => ({ ...t, i, crown: i % 3 }));
  if (S.rising) { const t = SLOTS[Math.min(SLOTS.length - 1, n)]; if (t) towers.push({ ...t, i: n, rising: true }); }
  const facade = [mix(pal.sand300, pal.navy600, 0.45), mix(pal.parch2, pal.navy600, 0.5), mix(pal.teal700, pal.navy600, 0.3), mix(pal.sand500, pal.navy700, 0.4)];
  const winLit = (i, f, a, b) => h01('w', i, f, a, b) < S.lit;
  for (const t of towers) {
    items.push({
      k: t.x + t.y + t.w / 2 + t.d / 2,
      draw: (ctx, iso, time) => {
        const col = facade[t.i % facade.length];
        if (t.rising) {
          const hh = t.h * 0.45;
          box(ctx, iso, t.x, t.y, 0, t.w, t.d, hh, col);
          // steel frame of the floors still to come
          ctx.lineWidth = 0.8;
          for (let z = hh; z <= hh + 3; z += 0.75) polyline(ctx, [iso.p(t.x, t.y + t.d, z), iso.p(t.x + t.w, t.y + t.d, z), iso.p(t.x + t.w, t.y, z)], css(pal.ochre300, 0.8), 0.8);
          for (const [px, py] of [[t.x, t.y + t.d], [t.x + t.w, t.y + t.d], [t.x + t.w, t.y]]) line(ctx, iso.p(px, py, hh), iso.p(px, py, hh + 3), css(pal.ochre300, 0.8), 1);
          towerCrane(ctx, iso, t.x + t.w / 2, t.y + t.d / 2, hh + 6, 5, 0.4 + time * 0.12, pal.gold500, { beacon: true });
          return;
        }
        // Art Deco setbacks: base, shaft and crown
        const tiers = [[0, 0.62, 0], [0.62, 0.86, 0.35], [0.86, 1, 0.75]];
        for (const [z0, z1, inset] of tiers) {
          const x = t.x + inset, y = t.y + inset, w = t.w - 2 * inset, d = t.d - 2 * inset;
          const zb = t.h * z0, h = t.h * (z1 - z0);
          box(ctx, iso, x, y, zb, w, d, h, col, { lineA: 0.4 });
          // windows: a grid on both faces, lit by the output gap and unemployment
          const floors = Math.max(1, Math.round(h / 0.55)), cols = Math.max(2, Math.round(w / 0.42));
          for (const face of ['left', 'right']) {
            for (let fl = 0; fl < floors; fl++) for (let c = 0; c < cols; c++) {
              const lit = winLit(t.i, face, Math.round(zb / 0.55) + fl, c);
              const q = faceQuad(iso, face, x, y, zb, w, d, h, (c + 0.22) / cols, (c + 0.78) / cols, (fl + 0.25) / floors, (fl + 0.72) / floors);
              poly(ctx, q, lit ? css(face === 'left' ? glow : tone(glow, -0.18), 0.92 - 0.35 * dim) : css(mix(pal.navy800, col, 0.25), 0.85));
            }
          }
          // vertical deco piers
          for (const u of [0, 0.5, 1]) {
            const a = iso.p(x + w * u, y + d, zb), b = iso.p(x + w * u, y + d, zb + h);
            line(ctx, a, b, css(tone(col, 0.25), 0.7), 1);
          }
        }
        // crown and spire
        const cxp = t.x + t.w / 2, cyp = t.y + t.d / 2;
        const top = iso.p(cxp, cyp, t.h), sp = iso.p(cxp, cyp, t.h + (t.crown === 0 ? 2.2 : t.crown === 1 ? 1.2 : 0.6));
        line(ctx, top, sp, css(pal.gold300), Math.max(1, iso.U * 0.07));
        if (t.crown === 0) { ctx.fillStyle = css(pal.gold100, 0.9 - 0.4 * dim); ctx.beginPath(); ctx.arc(sp[0], sp[1], 1.8, 0, TAU); ctx.fill(); }
      },
    });
  }
  // the bank branch: a classical banking chamber whose lamps and queue follow credit growth
  const B = { x: 17, y: 19, w: 4.6, d: 2.6, h: 1.6 };
  items.push({
    k: B.x + B.y + 3.6,
    draw: (ctx, iso) => {
      const col = mix(pal.parch, pal.navy700, 0.32);
      box(ctx, iso, B.x, B.y, 0, B.w, B.d, 0.25, tone(col, -0.1));
      box(ctx, iso, B.x + 0.2, B.y + 0.2, 0.25, B.w - 0.4, B.d - 0.4, B.h, col);
      // columns on the street front
      for (let i = 0; i < 6; i++) {
        const u = 0.08 + i * 0.168;
        const a = iso.p(B.x + 0.2 + (B.w - 0.4) * u, B.y + B.d + 0.05, 0.25), b = iso.p(B.x + 0.2 + (B.w - 0.4) * u, B.y + B.d + 0.05, 0.25 + B.h);
        line(ctx, a, b, css(tone(col, 0.3)), Math.max(1.5, iso.U * 0.14));
      }
      // pediment
      gable(ctx, iso, B.x + 0.1, B.y + 0.1, 0.25 + B.h, B.w - 0.2, B.d - 0.2, 0.55, tone(col, 0.05), 'x', { overhang: 0.12 });
      // warm doorway: credit conditions
      const door = faceQuad(iso, 'left', B.x + 0.2, B.y + 0.2, 0.25, B.w - 0.4, B.d - 0.4, B.h, 0.42, 0.58, 0, 0.62);
      poly(ctx, door, css(mix(pal.navy700, pal.gold300, 0.25 + 0.6 * S.creditWarmth)));
      const [lx, ly] = iso.p(B.x + B.w / 2, B.y + B.d + 0.8, 0.3);
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, iso.U * 2.2);
      g.addColorStop(0, css(pal.gold300, 0.18 + 0.25 * S.creditWarmth)); g.addColorStop(1, css(pal.gold300, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, iso.U * 2.2, 0, TAU); ctx.fill();
    },
  });
  for (let q = 0; q < S.queue; q++) {
    const x = B.x + B.w / 2 + 0.25 + q * 0.42, y = B.y + B.d + 0.9 + q * 0.12;
    items.push({ k: x + y + 0.2, draw: (ctx, iso) => person(ctx, iso, x, y, [ [40, 50, 70], [110, 70, 60], [60, 80, 70], [90, 90, 110] ][q % 4]) });
  }
  // street lamps
  for (let x = 2; x < 34; x += 4) {
    const y = 17.6;
    items.push({
      k: x + y,
      draw: (ctx, iso) => {
        const a = iso.p(x, y, 0), b = iso.p(x, y, 1.6);
        line(ctx, a, b, css([30, 32, 40]), 1.4);
        const g = ctx.createRadialGradient(b[0], b[1], 0, b[0], b[1], iso.U * 1.1);
        g.addColorStop(0, css(pal.gold100, 0.9 - 0.4 * dim)); g.addColorStop(0.2, css(pal.gold300, 0.35 - 0.15 * dim)); g.addColorStop(1, css(pal.gold300, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b[0], b[1], iso.U * 1.1, 0, TAU); ctx.fill();
      },
    });
  }
  // fig trees on the plaza
  for (const [x, y] of [[5, 20], [9, 21.5], [26, 20], [30, 21], [24.5, 23]]) items.push({ k: x + y, draw: (ctx, iso) => tree(ctx, iso, x, y, 1.1, mix(pal.euc700, pal.navy700, 0.4), 41 + x * 3 + y, { h: 1.5 }) });
  // people on the plaza (fewer when activity is weak or stress high)
  const walkers = [];
  for (let i = 0; i < S.people; i++) {
    const x0 = 3 + h01('px', i) * 28, y0 = 19 + h01('py', i) * 5;
    walkers.push({ x0, y0, dir: h01('pd', i) < 0.5 ? 1 : -1, sp: 0.12 + h01('ps', i) * 0.12, col: [[40, 50, 70], [120, 70, 60], [70, 90, 80], [150, 130, 100], [80, 80, 100]][i % 5] });
  }
  const cars = [];
  const nCars = Math.round(3 + 6 * S.lit * (1 - 0.5 * dim));
  for (let i = 0; i < nCars; i++) cars.push({ path: i % 2 ? [[40, 16.9], [-2, 16.9]] : [[-2, 16.2], [40, 16.2]], off: h01('cc', i), sp: 0.03 + h01('cs', i) * 0.02, col: [[220, 180, 70], [50, 54, 64], pal.ivory, [130, 40, 40]][i % 4] });
  return {
    box: [2, 2, 34, 25, 12], sky: { far: mix(pal.navy700, pal.ochre500, 0.25), ground: stone },
    ground(ctx, iso, W, H) {
      ctx.fillStyle = css(stone); ctx.fillRect(0, 0, W, H);
      // harbour beyond the towers
      poly(ctx, [iso.p(-20, -30), iso.p(60, -30), iso.p(60, 1.5), iso.p(-20, 1.5)], css(mix(pal.teal700, pal.navy800, 0.45)));
      strokes(ctx, [iso.p(-20, -30), iso.p(60, -30), iso.p(60, 1.5), iso.p(-20, 1.5)], [pal.teal500, pal.gold300, pal.navy600], 500, iso.U * 1.4, 9, 0.18, 0.46);
      rect(ctx, iso, -20, 1.5, 80, 0.5, css(tone(stone, 0.12)));
      // city blocks and the plaza
      groundFill(ctx, iso, W, H, -20, 2, 60, 60, stone);
      rect(ctx, iso, 1, 18.2, 34, 7, css(plaza));
      strokes(ctx, [iso.p(1, 18.2), iso.p(35, 18.2), iso.p(35, 25.2), iso.p(1, 25.2)], [tone(plaza, 0.15), tone(plaza, -0.15)], 400, iso.U * 0.7, 21, 0.2);
      // paving pattern
      ctx.globalAlpha = 0.25;
      for (let x = 1; x < 35; x += 1.5) line(ctx, iso.p(x, 18.2), iso.p(x, 25.2), css(tone(plaza, 0.3)), 0.6);
      ctx.globalAlpha = 1;
      road(ctx, iso, -10, 15.7, 60, 1.6, [40, 42, 52], { dash: true, kerb: [150, 140, 120] });
      road(ctx, iso, 12.6, 2, 1.2, 13.7, [40, 42, 52], { kerb: [150, 140, 120] });
      road(ctx, iso, 22.8, 2, 1.2, 13.7, [40, 42, 52], { kerb: [150, 140, 120] });
      // pools of light from the lit towers on the pavement
      for (const t of towers) {
        const [x, y] = iso.p(t.x + t.w, t.y + t.d + 0.6);
        const g = ctx.createRadialGradient(x, y, 0, x, y, iso.U * 3);
        g.addColorStop(0, css(pal.gold300, 0.16 * S.lit * (1 - 0.5 * dim))); g.addColorStop(1, css(pal.gold300, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, iso.U * 3, 0, TAU); ctx.fill();
      }
    },
    items,
    dynamic(time) {
      const out = walkers.map((w) => {
        const x = 3 + ((((w.x0 - 3) + w.dir * time * w.sp) % 28) + 28) % 28, y = w.y0;
        return { k: x + y, draw: (ctx, iso) => person(ctx, iso, x, y, w.col) };
      });
      for (const c of cars) {
        const [x, y, , dx, dy] = along(c.path, c.off + time * c.sp);
        out.push({ k: x + y, draw: (ctx, iso) => { vehicle(ctx, iso, x, y, 0, dx, dy, c.col, 'car'); const hp = iso.p(x + Math.sign(dx) * 0.4, y, 0.15); ctx.fillStyle = css(pal.gold100, 0.7); ctx.beginPath(); ctx.arc(hp[0], hp[1], 1.4, 0, TAU); ctx.fill(); } });
      }
      return out;
    },
    over: null, moving: true,
    light: { light: [255, 170, 110], lightA: 0.14, vignetteA: 0.7 },
    dusk: true,
  };
}

// ================================================================== INDUSTRIAL PRECINCT
function industrial(p, pal) {
  const S = p.scene;
  const items = [];
  const yard = mix(pal.sand500, [120, 116, 110], 0.5);
  const verge = mix(pal.euc500, pal.sand500, 0.45);
  const SLOTS = [[4, 4], [11, 4], [18, 4], [4, 11.5], [11, 11.5], [18, 11.5], [25, 4], [25, 11.5]];
  const sheds = SLOTS.slice(0, S.sheds).map(([x, y], i) => ({ x, y, w: 5, d: 4.4, h: 1.5, i }));
  // which sheds are busy: a stable order, so the same sheds light up as activity rises
  const order = sheds.map((s) => ({ i: s.i, r: h01('busy', s.i) })).sort((a, b) => a.r - b.r);
  const busySet = new Set(order.slice(0, S.busySheds).map((o) => o.i));
  const chimneys = [];
  const wallCols = [mix(pal.sand300, [150, 150, 150], 0.4), mix(pal.teal500, [140, 150, 150], 0.6), mix(pal.ochre500, [150, 130, 120], 0.55), [176, 172, 164]];
  for (const s of sheds) {
    const busy = busySet.has(s.i);
    const col = busy ? wallCols[s.i % wallCols.length] : desat(wallCols[s.i % wallCols.length], 0.5);
    chimneys.push({ x: s.x + s.w - 0.6, y: s.y + 0.6, h: (s.i % 2 ? 3 : 4.2) + (s.i % 3) * 0.6, busy, i: s.i });
    items.push({
      k: s.x + s.y + s.w / 2 + s.d / 2,
      draw: (ctx, iso) => {
        box(ctx, iso, s.x, s.y, 0, s.w, s.d, s.h, col);
        // saw-tooth roof: south-light teeth along x
        const teeth = 4, td = s.d / teeth;
        for (let k = 0; k < teeth; k++) {
          const y0 = s.y + k * td;
          const A = iso.p(s.x, y0, s.h), B = iso.p(s.x + s.w, y0, s.h), C = iso.p(s.x + s.w, y0 + td * 0.25, s.h + 0.6), D = iso.p(s.x, y0 + td * 0.25, s.h + 0.6);
          const E = iso.p(s.x + s.w, y0 + td, s.h), F = iso.p(s.x, y0 + td, s.h);
          poly(ctx, [A, B, C, D], css(busy ? mix(pal.gold300, pal.navy700, 0.15) : mix(pal.navy700, [110, 110, 110], 0.6)), css([24, 22, 30], 0.3), 0.6);
          poly(ctx, [D, C, E, F], css(tone(col, 0.18)), css([24, 22, 30], 0.3), 0.6);
          poly(ctx, [B, E, C], css(tone(col, -0.3)));
        }
        // roller doors: lit and open when busy, shut when idle
        for (const u of [0.15, 0.6]) {
          const q = faceQuad(iso, 'left', s.x, s.y, 0, s.w, s.d, s.h, u, u + 0.22, 0, 0.66);
          poly(ctx, q, busy ? css(mix(pal.gold300, pal.ochre300, 0.3)) : css(tone(col, -0.2)), css([24, 22, 30], 0.4), 0.6);
          if (!busy) for (let k = 1; k < 5; k++) { const a = faceQuad(iso, 'left', s.x, s.y, 0, s.w, s.d, s.h, u, u + 0.22, (0.66 * k) / 5, (0.66 * k) / 5); line(ctx, a[0], a[1], css([24, 22, 30], 0.25), 0.5); }
        }
        // windows on the right face
        for (let c = 0; c < 4; c++) poly(ctx, faceQuad(iso, 'right', s.x, s.y, 0, s.w, s.d, s.h, 0.1 + c * 0.22, 0.24 + c * 0.22, 0.55, 0.8), busy ? css(pal.gold300, 0.75) : css(pal.navy700, 0.7));
      },
    });
  }
  for (const c of chimneys) items.push({ k: c.x + c.y + 0.3, draw: (ctx, iso) => { cylinder(ctx, iso, c.x, c.y, 0.32, 0, c.h, c.busy ? [150, 110, 90] : [130, 124, 118], 'open'); for (let b = 1; b <= 2; b++) { const q = iso.p(c.x, c.y, c.h - b * 0.5); ctx.fillStyle = css(pal.ivory, 0.6); ctx.fillRect(q[0] - iso.U * 0.45, q[1] - 1, iso.U * 0.9, 1.5); } } });
  // a new shed going up while manufacturing capacity is being built
  if (S.building) {
    const nx = 25, ny = SLOTS.length > S.sheds ? SLOTS[S.sheds][1] : 18;
    const bx = S.sheds < SLOTS.length ? SLOTS[S.sheds][0] : 25;
    items.push({
      k: bx + ny + 4,
      draw: (ctx, iso) => {
        rect(ctx, iso, bx, ny, 5, 4.4, css([186, 182, 172]));
        for (let u = 0; u <= 5; u++) for (const yy of [ny, ny + 4.4]) line(ctx, iso.p(bx + u, yy, 0), iso.p(bx + u, yy, 1.5), css(pal.ochre300), 1.3);
        polyline(ctx, [iso.p(bx, ny + 4.4, 1.5), iso.p(bx + 5, ny + 4.4, 1.5), iso.p(bx + 5, ny, 1.5), iso.p(bx, ny, 1.5), iso.p(bx, ny + 4.4, 1.5)], css(pal.ochre300), 1.3);
      },
    });
    void nx;
  }
  // substation: its glow shows energy cost pressure (Commonwealth level; neutral otherwise)
  const cp = S.costPressure;
  const glowCol = cp === null ? pal.teal300 : mix(pal.teal300, pal.ochre300, cp);
  const SUB = { x: 30, y: 19 };
  items.push({
    k: SUB.x + SUB.y + 2,
    draw: (ctx, iso) => {
      rect(ctx, iso, SUB.x, SUB.y, 4, 3.4, css([150, 146, 138]));
      ctx.setLineDash([2, 2]); rect(ctx, iso, SUB.x, SUB.y, 4, 3.4, null, 0.6, css([200, 200, 196], 0.6), 0.7); ctx.setLineDash([]);
      for (let i = 0; i < 3; i++) {
        box(ctx, iso, SUB.x + 0.4 + i * 1.2, SUB.y + 0.9, 0, 0.8, 1.2, 0.9, [118, 124, 128]);
        for (let k = 0; k < 3; k++) { const a = iso.p(SUB.x + 0.55 + i * 1.2 + k * 0.25, SUB.y + 1.5, 0.9), b = iso.p(SUB.x + 0.55 + i * 1.2 + k * 0.25, SUB.y + 1.5, 1.4); line(ctx, a, b, css([200, 190, 170]), 1); }
      }
      const [gx, gy] = iso.p(SUB.x + 2, SUB.y + 1.7, 1);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, iso.U * 3);
      g.addColorStop(0, css(glowCol, 0.35)); g.addColorStop(1, css(glowCol, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, iso.U * 3, 0, TAU); ctx.fill();
      // transmission pylons back to the grid
      for (const [x, y] of [[36, 16], [40, 12]]) {
        const a = iso.p(x, y, 0), b = iso.p(x, y, 4);
        line(ctx, iso.p(x - 0.3, y + 0.3, 0), b, css([90, 92, 100]), 1); line(ctx, iso.p(x + 0.3, y - 0.3, 0), b, css([90, 92, 100]), 1);
        line(ctx, iso.p(x - 0.7, y + 0.7, 3.4), iso.p(x + 0.7, y - 0.7, 3.4), css([90, 92, 100]), 1);
        void a;
      }
      ctx.strokeStyle = css([60, 62, 70], 0.6); ctx.lineWidth = 0.6;
      const p1 = iso.p(SUB.x + 3.6, SUB.y + 1.5, 1.4), p2 = iso.p(36, 16, 3.4), p3 = iso.p(40, 12, 3.4);
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.quadraticCurveTo((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2 + 6, p2[0], p2[1]); ctx.quadraticCurveTo((p2[0] + p3[0]) / 2, (p2[1] + p3[1]) / 2 + 6, p3[0], p3[1]); ctx.stroke();
    },
  });
  // picket line during industrial action
  if (S.strike) for (let i = 0; i < 6; i++) { const x = 2.5 + i * 0.5, y = 19.4 + (i % 2) * 0.3; items.push({ k: x + y, draw: (ctx, iso) => person(ctx, iso, x, y, i % 2 ? pal.ochre500 : [60, 70, 90]) }); }
  // eucalypts along the verge
  for (let x = 2; x < 32; x += 3.1) items.push({ k: x + 23, draw: (ctx, iso) => tree(ctx, iso, x, 23 + h01('vy', x) * 0.8, 0.9, mix(pal.euc500, pal.euc700, h01('vc', x)), 500 + x * 3, { h: 1.8 }) });
  // trucks between the docks: fewer in a downturn
  const loop = [[2, 18.6], [33, 18.6], [33, 10.2], [2, 10.2], [2, 18.6]];
  const trucks = [];
  for (let i = 0; i < S.trucks; i++) trucks.push({ off: i / Math.max(1, S.trucks) + h01('tr', i) * 0.05, col: [pal.ochre500, pal.teal500, [220, 220, 210], pal.gold500][i % 4] });
  return {
    box: [1, 2, 36, 25, 6], sky: { far: mix(pal.sky, pal.sand300, 0.35), ground: yard },
    ground(ctx, iso, W, H) {
      ctx.fillStyle = css(verge); ctx.fillRect(0, 0, W, H);
      groundFill(ctx, iso, W, H, -20, -20, 60, 60, verge);
      strokes(ctx, [[0, 0], [W, 0], [W, H], [0, H]], [tone(verge, 0.12), tone(verge, -0.18), pal.sand500], Math.round(W * H / 1100), iso.U, 8, 0.16);
      rect(ctx, iso, 1, 2, 32, 20, css(yard));
      strokes(ctx, [iso.p(1, 2), iso.p(33, 2), iso.p(33, 22), iso.p(1, 22)], [tone(yard, 0.1), tone(yard, -0.14), [90, 86, 80]], 700, iso.U * 0.8, 12, 0.18);
      road(ctx, iso, 1.4, 18, 33, 1.3, [70, 70, 74], { dash: true });
      road(ctx, iso, 1.4, 9.6, 33, 1.2, [78, 78, 82]);
      road(ctx, iso, 1.4, 9.6, 1.2, 9.7, [78, 78, 82]);
      road(ctx, iso, 32.4, 9.6, 1.2, 9.7, [78, 78, 82]);
      // loading aprons in front of each shed
      for (const s of sheds) rect(ctx, iso, s.x, s.y + s.d, s.w, 0.9, css(tone(yard, 0.1)));
      // rail siding
      for (const off of [0, 0.5]) line(ctx, iso.p(-10, 24.5 + off), iso.p(50, 24.5 + off), css([90, 80, 70], 0.9), 1.2);
    },
    items,
    dynamic(time) {
      return trucks.map((t) => {
        const [x, y, , dx, dy] = along(loop, t.off + time * 0.012);
        return { k: x + y + 0.5, draw: (ctx, iso) => vehicle(ctx, iso, x, y, 0, dx, dy, t.col, 'truck') };
      });
    },
    over(ctx, iso, time) {
      for (const c of chimneys) {
        if (!c.busy) continue;
        const [x, y] = iso.p(c.x, c.y, c.h);
        for (let k = 0; k < 9; k++) {
          const ph = ((time * 0.22 + k / 9 + c.i * 0.13) % 1);
          const r = iso.U * (0.35 + ph * 1.6) * (0.6 + 0.4 * S.busy);
          puff(ctx, x + ph * iso.U * 3.2, y - ph * iso.U * 4.2, r, [214, 210, 204], 0.5 * (1 - ph) * (0.55 + 0.45 * S.busy));
        }
      }
    },
    moving: true, light: { light: [255, 222, 170], lightA: 0.2 },
  };
}

// ================================================================== MINING OPERATION
function mine(p, pal) {
  const S = p.scene;
  const items = [];
  const earth = mix(pal.ochre500, pal.ochre700, 0.35);
  const dust = mix(pal.ochre300, pal.sand500, 0.4);
  const PIT = { x: 6, y: 4, w: 20, d: 15 };
  const B = S.benches;
  const bh = 0.75;
  // the haul ramp descends along the benches
  const ramp = [];
  for (let k = 0; k <= B; k++) {
    const ins = k * 1.25;
    const x0 = PIT.x + ins, y0 = PIT.y + ins, x1 = PIT.x + PIT.w - ins, y1 = PIT.y + PIT.d - ins;
    ramp.push([x1 - 0.6, y1 - 0.6, -k * bh]);
    if (k < B) ramp.push([x0 + 0.6, y1 - 0.6, -(k + 0.5) * bh]);
    void y0;
  }
  const haulOut = [[PIT.x + PIT.w + 5, PIT.y + PIT.d + 3.2, 0], [PIT.x + PIT.w - 0.6, PIT.y + PIT.d - 0.6, 0], ...ramp];
  const haulPath = [...haulOut, ...haulOut.slice().reverse()];
  const active = S.trucksActive, idle = S.trucksTotal - S.trucksActive;
  const trucks = [];
  for (let i = 0; i < active; i++) trucks.push({ off: i / Math.max(1, active), col: pal.gold500 });
  // parked (idle) haul trucks by the workshop
  for (let i = 0; i < idle; i++) {
    const x = 30 + (i % 4) * 1.5, y = 4 + Math.floor(i / 4) * 2;
    items.push({ k: x + y, draw: (ctx, iso) => vehicle(ctx, iso, x, y, 0, 0, 1, desat(pal.gold500, 0.55), 'haul') });
  }
  // workshop and offices
  items.push({ k: 29 + 0 + 4, draw: (ctx, iso) => { box(ctx, iso, 29, -1, 0, 6, 3.2, 1.8, [176, 170, 160]); gable(ctx, iso, 29, -1, 1.8, 6, 3.2, 0.5, [150, 156, 160], 'x'); } });
  // processing plant and conveyor to the stockpile
  const ST = { x: 30, y: 15, r: 2.2 + 1.6 * S.stockpile };
  items.push({
    k: 33 + 11,
    draw: (ctx, iso) => {
      box(ctx, iso, 31, 9.5, 0, 3, 2.4, 2.6, [140, 138, 132]);
      box(ctx, iso, 31.6, 10, 2.6, 1.8, 1.4, 1.4, [160, 156, 150]);
      cylinder(ctx, iso, 35.2, 10.4, 0.7, 0, 3, [170, 168, 160], 'flat');
    },
  });
  items.push({
    k: ST.x + ST.y,
    draw: (ctx, iso) => {
      // conical stockpile of ore
      const [bx, by] = iso.p(ST.x, ST.y, 0);
      const rx = ST.r * iso.U * Math.SQRT2, ry = rx * 0.5, hgt = ST.r * 0.75 * iso.U * ZK;
      ctx.fillStyle = 'rgba(30,14,10,0.25)'; ctx.beginPath(); ctx.ellipse(bx + rx * 0.3, by + ry * 0.2, rx, ry, 0, 0, TAU); ctx.fill();
      const g = ctx.createLinearGradient(bx - rx, 0, bx + rx, 0);
      g.addColorStop(0, css(tone(pal.ochre500, 0.25))); g.addColorStop(0.45, css(tone(pal.ochre500, 0.05))); g.addColorStop(1, css(tone(pal.ochre700, -0.35)));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(bx - rx, by); ctx.ellipse(bx, by, rx, ry, 0, Math.PI, 0, true); ctx.lineTo(bx, by - hgt); ctx.closePath(); ctx.fill();
      // conveyor from the plant
      const a = iso.p(32.5, 11.9, 2.4), b = iso.p(ST.x, ST.y, ST.r * 0.75);
      line(ctx, a, b, css([60, 58, 60]), Math.max(1.5, iso.U * 0.12));
      line(ctx, iso.p(31.8, 13.4, 0), iso.p(31.8, 13.4, 1.6), css([60, 58, 60]), 1);
    },
  });
  // the ore train on the rail line in the foreground
  const RAIL_Y = 24.5;
  const wagons = S.wagons;
  // tufts of spinifex and a few desert oaks
  for (let i = 0; i < 9; i++) { const x = 1 + h01('do', i) * 36, y = 20 + h01('doy', i) * 3; items.push({ k: x + y, draw: (ctx, iso) => tree(ctx, iso, x, y, 0.8, mix(pal.euc500, pal.sand500, 0.35), 700 + i, { h: 1.5, trunk: [120, 80, 60] }) }); }
  return {
    box: [3, -2, 38, 27, 4], sky: { far: mix(pal.sky, pal.sand300, 0.4), ground: earth },
    ground(ctx, iso, W, H) {
      ctx.fillStyle = css(earth); ctx.fillRect(0, 0, W, H);
      groundFill(ctx, iso, W, H, -20, -20, 60, 60, earth);
      blotches(ctx, W, H, [tone(earth, 0.2), tone(earth, -0.25), dust, pal.ochre700], 70, 17, W * 0.04, W * 0.14, 0.28);
      strokes(ctx, [[0, 0], [W, 0], [W, H], [0, H]], [tone(earth, 0.14), tone(earth, -0.18), dust, mix(pal.euc500, pal.sand500, 0.4)], Math.round(W * H / 1400), iso.U * 0.5, 17, 0.16);
      // the pit: benches stepping down, each clipped to the opening above it
      ctx.save();
      for (let k = 0; k <= B; k++) {
        const ins = k * 1.25;
        const x0 = PIT.x + ins, y0 = PIT.y + ins, x1 = PIT.x + PIT.w - ins, y1 = PIT.y + PIT.d - ins;
        const z = -k * bh;
        const rim = [iso.p(x0, y0, z), iso.p(x1, y0, z), iso.p(x1, y1, z), iso.p(x0, y1, z)];
        // walls on the far sides (they face the viewer), down to the next bench
        const zn = z - bh;
        const shadeK = k / (B + 1);
        poly(ctx, [iso.p(x0, y0, z), iso.p(x1, y0, z), iso.p(x1, y0, zn), iso.p(x0, y0, zn)], css(tone(earth, 0.12 - 0.25 * shadeK)));
        poly(ctx, [iso.p(x0, y0, z), iso.p(x0, y1, z), iso.p(x0, y1, zn), iso.p(x0, y0, zn)], css(tone(earth, -0.36 - 0.25 * shadeK)));
        // bench floor at the next level
        const fl = [iso.p(x0, y0, zn), iso.p(x1, y0, zn), iso.p(x1, y1, zn), iso.p(x0, y1, zn)];
        poly(ctx, fl, css(tone(mix(earth, dust, 0.45), 0.04 - 0.28 * shadeK)));
        strokes(ctx, fl, [tone(dust, 0.1), tone(earth, -0.2)], 60, iso.U * 0.8, 70 + k, 0.2, 0.46);
        // strata lines on the walls
        ctx.globalAlpha = 0.4;
        line(ctx, iso.p(x0, y0, z - bh * 0.4), iso.p(x1, y0, z - bh * 0.4), css(tone(pal.ochre700, -0.3)), 0.8);
        line(ctx, iso.p(x0, y0, z - bh * 0.4), iso.p(x0, y1, z - bh * 0.4), css(tone(pal.ochre300, 0.1)), 0.8);
        ctx.globalAlpha = 1;
        poly(ctx, rim, null, css(tone(dust, 0.3), 0.55), 0.8);
        // clip deeper levels to this level's opening
        ctx.beginPath(); ctx.moveTo(rim[0][0], rim[0][1]); for (const q of rim.slice(1)) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.clip();
        void fl;
      }
      // pit-floor water
      const ins = (B + 1) * 1.25;
      rect(ctx, iso, PIT.x + ins, PIT.y + ins, Math.max(0.5, PIT.w - 2 * ins), Math.max(0.5, PIT.d - 2 * ins), css(mix(pal.teal500, pal.euc500, 0.4), 0.8), -(B + 1) * bh);
      ctx.restore();
      // haul ramp drawn as a pale track
      polyline(ctx, haulOut.map(([x, y, z]) => iso.p(x, y, z)), css(tone(dust, 0.2), 0.75), Math.max(2, iso.U * 0.5));
      // roads and the rail line
      road(ctx, iso, PIT.x + PIT.w + 1, PIT.y + PIT.d + 2.6, 14, 1.2, mix(dust, earth, 0.5), { kerb: dust });
      road(ctx, iso, 28.5, 2.5, 1.2, 18, mix(dust, earth, 0.5), { kerb: dust });
      rect(ctx, iso, -20, RAIL_Y - 0.4, 80, 1.8, css(tone(dust, -0.1)));
      for (const off of [0.2, 0.9]) line(ctx, iso.p(-20, RAIL_Y + off), iso.p(60, RAIL_Y + off), css([70, 56, 50]), 1.3);
      // waste dumps (overburden) beside the pit
      for (const [x, y, r] of [[2, 2, 2.6], [3.5, 18, 2.2]]) {
        const [bx, by] = iso.p(x, y, 0);
        const rx = r * iso.U * Math.SQRT2, hh = r * 0.5 * iso.U * ZK;
        ctx.fillStyle = 'rgba(30,14,10,0.22)'; ctx.beginPath(); ctx.ellipse(bx + rx * 0.35, by + rx * 0.08, rx, rx * 0.45, 0, 0, TAU); ctx.fill();
        const g = ctx.createLinearGradient(bx - rx, by - hh, bx + rx, by);
        g.addColorStop(0, css(tone(mix(earth, dust, 0.4), 0.2))); g.addColorStop(0.5, css(tone(earth, 0.02))); g.addColorStop(1, css(tone(earth, -0.35)));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(bx - rx, by); ctx.ellipse(bx, by, rx, rx * 0.45, 0, Math.PI, 0, true);
        ctx.bezierCurveTo(bx + rx * 0.7, by - hh * 0.9, bx + rx * 0.3, by - hh * 1.1, bx, by - hh * 1.1);
        ctx.bezierCurveTo(bx - rx * 0.3, by - hh * 1.1, bx - rx * 0.7, by - hh * 0.9, bx - rx, by);
        ctx.fill();
      }
    },
    items,
    dynamic(time) {
      const out = trucks.map((t) => {
        const [x, y, z, dx, dy] = along(haulPath, t.off + time * 0.01);
        return { k: x + y + (z < 0 ? -40 : 0), draw: (ctx, iso) => vehicle(ctx, iso, x, y, z, dx, dy, t.col, 'haul') };
      });
      // ore train: the loco leads a string of loaded wagons across the foreground
      const run = S.trainRunning ? ((time * 0.7 + 26) % (46 + wagons * 1.25)) - 2 : 22;
      for (let w = 0; w <= wagons; w++) {
        const x = run - w * 1.25, y = RAIL_Y + 0.55;
        if (x < -6 || x > 44) continue;
        out.push({
          k: x + y + 0.5,
          draw: (ctx, iso) => {
            if (w === 0) { box(ctx, iso, x - 0.6, y - 0.36, 0.15, 1.6, 0.72, 0.85, pal.teal500); box(ctx, iso, x + 0.2, y - 0.3, 1.0, 0.6, 0.6, 0.4, tone(pal.teal500, 0.1)); return; }
            box(ctx, iso, x - 0.55, y - 0.34, 0.15, 1.1, 0.68, 0.55, [110, 74, 58]);
            // a heap of ore in each loaded wagon
            const a = iso.p(x - 0.45, y, 0.7), b = iso.p(x + 0.45, y, 0.7), c = iso.p(x, y, 0.95);
            poly(ctx, [a, c, b], css(tone(pal.ochre700, 0.05)));
          },
        });
      }
      return out;
    },
    over(ctx, iso, time) {
      // haul road dust behind the working trucks
      for (const t of trucks) {
        const [x, y, z] = along(haulPath, t.off + time * 0.01 - 0.006);
        const [sx, sy] = iso.p(x, y, z + 0.3);
        puff(ctx, sx, sy, iso.U * 0.9, dust, 0.22);
      }
    },
    moving: true, light: { light: [255, 210, 150], lightA: 0.22 },
  };
}

// ================================================================== PORT
function port(p, pal) {
  const S = p.scene;
  const bulk = p.variant === 'bulk';
  const items = [];
  const water = mix(pal.teal700, pal.teal500, 0.35);
  const apron = mix(pal.sand300, [140, 140, 136], 0.55);
  const WHARF_Y = 12; // water for y < WHARF_Y
  const CC = [pal.ochre500, pal.teal500, pal.gold500, [70, 80, 100], pal.euc500, [170, 60, 50], pal.parch];
  // berthed ships
  const ships = [];
  for (let i = 0; i < S.shipsBerthed; i++) ships.push({ x: 2 + i * 11.5, y: WHARF_Y - 3.1, w: 10, d: 2.6, i, berth: true });
  for (let i = 0; i < S.shipsWaiting; i++) ships.push({ x: 3 + i * 11 + (i % 2) * 2, y: -6 - (i % 2) * 2.5, w: 9, d: 2.4, i: 10 + i, berth: false });
  const shipFill = S.traffic; // how laden the berthed ships are
  for (const s of ships) {
    items.push({
      k: s.x + s.y + s.w / 2 - 1,
      draw: (ctx, iso, time) => {
        const bob = Math.sin(time * 0.8 + s.i) * 0.03;
        const z = -0.35 + bob;
        const hull = s.i % 2 ? [40, 46, 60] : mix(pal.ochre700, [60, 30, 30], 0.4);
        // hull with a bow taper
        box(ctx, iso, s.x, s.y, z, s.w, s.d, 1.05, hull, { top: [96, 92, 90] });
        poly(ctx, [iso.p(s.x + s.w, s.y, z), iso.p(s.x + s.w + 1, s.y + s.d / 2, z + 0.2), iso.p(s.x + s.w, s.y + s.d, z), iso.p(s.x + s.w, s.y + s.d, z + 1.05), iso.p(s.x + s.w + 1.1, s.y + s.d / 2, z + 1.15), iso.p(s.x + s.w, s.y, z + 1.05)], css(tone(hull, -0.25)));
        line(ctx, iso.p(s.x, s.y + s.d, z + 0.2), iso.p(s.x + s.w, s.y + s.d, z + 0.2), css([150, 50, 40], 0.9), 1.4);
        // bridge at the stern
        box(ctx, iso, s.x + 0.2, s.y + 0.3, z + 1.05, 1.4, s.d - 0.6, 1.6, [230, 226, 214]);
        for (let k = 0; k < 3; k++) poly(ctx, faceQuad(iso, 'left', s.x + 0.2, s.y + 0.3, z + 1.05, 1.4, s.d - 0.6, 1.6, 0.1, 0.9, 0.25 + k * 0.25, 0.37 + k * 0.25), css(pal.navy700, 0.75));
        cylinder(ctx, iso, s.x + 0.9, s.y + s.d / 2, 0.22, z + 2.65, 0.6, [170, 60, 50], 'open');
        if (bulk) {
          for (let k = 0; k < 5; k++) box(ctx, iso, s.x + 2.2 + k * 1.5, s.y + 0.45, z + 1.05, 1.1, s.d - 0.9, 0.18, [120, 60, 50]);
        } else {
          // containers on deck: a full ship when traffic is strong
          const rows = s.berth ? Math.max(1, Math.round(1 + 3 * shipFill)) : 2;
          for (let bay = 0; bay < 6; bay++) for (let tier = 0; tier < rows; tier++) {
            if (h01('cont', s.i, bay, tier) > 0.85) continue;
            box(ctx, iso, s.x + 2 + bay * 1.28, s.y + 0.3, z + 1.05 + tier * 0.42, 1.2, s.d - 0.6, 0.42, CC[(hashC(s.i, bay, tier)) % CC.length], { lw: 0.4, lineA: 0.3 });
          }
        }
      },
    });
  }
  // gantry cranes (container) or ship loaders (bulk) along the wharf
  const cranes = [];
  for (let i = 0; i < S.cranes; i++) cranes.push({ x: 3.5 + i * (bulk ? 7.5 : 6.2), i, working: i < S.cranesWorking });
  for (const c of cranes) {
    items.push({
      k: c.x + WHARF_Y + 1.5,
      draw: (ctx, iso, time) => {
        const col = c.working ? [214, 70, 52] : desat([214, 70, 52], 0.5);
        if (bulk) {
          // a travelling ship loader: a gantry with a long boom over the hold
          const y = WHARF_Y + 0.6;
          box(ctx, iso, c.x, y, 0, 1.4, 1.6, 2.4, [200, 196, 186]);
          const ang = c.working ? 0.12 * Math.sin(time * 0.3 + c.i) : -0.6;
          const tip = iso.p(c.x + 0.7, y - 5.5 * Math.cos(ang), 2.6 + 5.5 * Math.sin(-ang) * 0.4);
          line(ctx, iso.p(c.x + 0.7, y + 0.8, 2.6), tip, css(col), Math.max(2, iso.U * 0.18));
          line(ctx, iso.p(c.x + 0.7, y + 0.8, 3.6), tip, css(col, 0.6), 0.8);
          line(ctx, iso.p(c.x + 0.7, y + 0.8, 2.4), iso.p(c.x + 0.7, y + 0.8, 3.6), css(col), 1.5);
          if (c.working) { const t2 = [tip[0], tip[1] + iso.U * 1.2]; line(ctx, tip, t2, css(pal.ochre700, 0.8), 2); }
          return;
        }
        const y0 = WHARF_Y + 0.4, y1 = WHARF_Y + 3.4, hgt = 5.2;
        const legs = [[c.x, y0], [c.x + 1.6, y0], [c.x, y1], [c.x + 1.6, y1]];
        for (const [x, y] of legs) line(ctx, iso.p(x, y, 0), iso.p(x, y, hgt), css(tone(col, x > c.x ? -0.3 : 0)), Math.max(1.4, iso.U * 0.1));
        line(ctx, iso.p(c.x, y0, hgt * 0.45), iso.p(c.x, y1, hgt * 0.45), css(col), 1.2);
        line(ctx, iso.p(c.x + 1.6, y0, hgt * 0.45), iso.p(c.x + 1.6, y1, hgt * 0.45), css(tone(col, -0.3)), 1.2);
        box(ctx, iso, c.x - 0.1, y0 - 0.1, hgt, 1.8, y1 - y0 + 0.2, 0.5, col, { lw: 0.5 });
        // boom: out over the water when working, raised when idle
        if (c.working) {
          box(ctx, iso, c.x + 0.4, WHARF_Y - 5.5, hgt + 0.1, 0.8, 6, 0.3, col, { lw: 0.5 });
          const tr = WHARF_Y - 3.6 + 2.6 * (0.5 + 0.5 * Math.sin(time * 0.5 + c.i * 1.3));
          box(ctx, iso, c.x + 0.45, tr, hgt - 0.1, 0.7, 0.6, 0.3, [60, 60, 66], { lw: 0.4 });
          const drop = 1.6 + 1.2 * (0.5 + 0.5 * Math.sin(time * 0.9 + c.i));
          line(ctx, iso.p(c.x + 0.8, tr + 0.3, hgt - 0.1), iso.p(c.x + 0.8, tr + 0.3, hgt - drop), css([40, 40, 44]), 0.8);
          box(ctx, iso, c.x + 0.2, tr - 0.05, hgt - drop - 0.42, 1.2, 0.5, 0.42, CC[c.i % CC.length], { lw: 0.4 });
        } else {
          line(ctx, iso.p(c.x + 0.8, y0, hgt + 0.5), iso.p(c.x + 0.8, y0 - 1.2, hgt + 5.2), css(col), Math.max(2, iso.U * 0.2));
        }
      },
    });
  }
  // the container yard (imports left, exports right) or bulk stockpiles
  if (!bulk) {
    const yard = (x0, fill, seedKey) => {
      for (let r = 0; r < 3; r++) for (let b = 0; b < 4; b++) {
        const x = x0 + b * 2.9, y = WHARF_Y + 5.2 + r * 2.1;
        const hgt = Math.max(0, Math.round(fill * 4 * (0.7 + 0.6 * h01(seedKey, r, b))));
        if (!hgt) continue;
        items.push({
          k: x + y + 1.5,
          draw: (ctx, iso) => { for (let t = 0; t < Math.min(5, hgt); t++) box(ctx, iso, x, y, t * 0.5, 2.6, 1.0, 0.5, CC[hashC(seedKey, r, b, t) % CC.length], { lw: 0.4, lineA: 0.3 }); },
        });
      }
    };
    yard(2, S.importStacks, 'imp');
    yard(16, S.exportStacks, 'exp');
  } else {
    const piles = [[3, WHARF_Y + 6, pal.ochre700, S.exportStacks], [12, WHARF_Y + 6, pal.ochre500, S.exportStacks * 0.9], [21, WHARF_Y + 6, pal.gold300, 0.6 + 0.4 * S.exportStacks]];
    for (const [x, y, col, fill] of piles) {
      items.push({
        k: x + y + 4,
        draw: (ctx, iso) => {
          const L = 7, Wd = 2.4, h = 0.6 + 1.4 * fill;
          const pts = [iso.p(x, y + Wd, 0), iso.p(x + L, y + Wd, 0), iso.p(x + L - 0.8, y + Wd / 2, h), iso.p(x + 0.8, y + Wd / 2, h)];
          const back = [iso.p(x, y, 0), iso.p(x + L, y, 0), iso.p(x + L - 0.8, y + Wd / 2, h), iso.p(x + 0.8, y + Wd / 2, h)];
          const end = [iso.p(x + L, y, 0), iso.p(x + L, y + Wd, 0), iso.p(x + L - 0.8, y + Wd / 2, h)];
          poly(ctx, back, css(tone(col, -0.2))); poly(ctx, pts, css(tone(col, 0.08))); poly(ctx, end, css(tone(col, -0.35)));
        },
      });
    }
  }
  // trucks to and from the gate
  const truckPath = [[40, WHARF_Y + 12.2], [-2, WHARF_Y + 12.2]];
  const truckPath2 = [[-2, WHARF_Y + 12.9], [40, WHARF_Y + 12.9]];
  const trucks = [];
  for (let i = 0; i < S.trucks; i++) trucks.push({ path: i % 2 ? truckPath : truckPath2, off: h01('tk', i), col: CC[i % CC.length] });
  // a lighthouse and harbour office for scale
  items.push({ k: 39 + 6, draw: (ctx, iso) => { cylinder(ctx, iso, 39.5, 5, 0.5, 0, 4.2, [236, 230, 214], 'cone', 0.6); const l = iso.p(39.5, 5, 4); ctx.fillStyle = css(pal.gold100, 0.9); ctx.beginPath(); ctx.arc(l[0], l[1], 2, 0, TAU); ctx.fill(); } });
  return {
    box: [0, -7, 36, 26, 6], sky: { far: mix(pal.sky, pal.parch, 0.3), ground: apron },
    ground(ctx, iso, W, H) {
      ctx.fillStyle = css(water); ctx.fillRect(0, 0, W, H);
      strokes(ctx, [[0, 0], [W, 0], [W, H], [0, H]], [tone(water, 0.2), tone(water, -0.2), pal.teal300], Math.round(W * H / 1200), iso.U * 1.4, 33, 0.2, 0.46);
      poly(ctx, [iso.p(-20, WHARF_Y), iso.p(60, WHARF_Y), iso.p(60, 60), iso.p(-20, 60)], css(apron));
      strokes(ctx, [iso.p(-20, WHARF_Y), iso.p(60, WHARF_Y), iso.p(60, 60), iso.p(-20, 60)], [tone(apron, 0.1), tone(apron, -0.12)], 800, iso.U * 0.8, 34, 0.16);
      // wharf edge and fenders
      box(ctx, iso, -20, WHARF_Y - 0.01, -0.6, 80, 0.4, 0.6, tone(apron, -0.1), { noTop: true, line: false });
      line(ctx, iso.p(-20, WHARF_Y), iso.p(60, WHARF_Y), css(pal.gold300, 0.6), 1);
      // crane rails
      if (!bulk) for (const y of [WHARF_Y + 0.4, WHARF_Y + 3.4]) line(ctx, iso.p(-20, y), iso.p(60, y), css([90, 90, 96], 0.7), 1);
      // yard markings
      ctx.globalAlpha = 0.35;
      for (let x = 1; x < 30; x += 2.9) line(ctx, iso.p(x, WHARF_Y + 5), iso.p(x, WHARF_Y + 11.5), css(pal.ivory), 0.6);
      ctx.globalAlpha = 1;
      road(ctx, iso, -20, WHARF_Y + 11.8, 80, 1.5, [70, 70, 74], { dash: true });
      // breakwater
      box(ctx, iso, 39, -12, -0.4, 1.4, 16, 0.7, [150, 146, 140]);
    },
    items,
    dynamic(time) {
      const out = trucks.map((t) => {
        const [x, y, , dx, dy] = along(t.path, t.off + time * 0.012);
        return { k: x + y + 0.5, draw: (ctx, iso) => vehicle(ctx, iso, x, y, 0, dx, dy, t.col, 'truck') };
      });
      return out;
    },
    over(ctx, iso, time) {
      // glints on the water
      ctx.strokeStyle = css(pal.gold100, 0.35);
      ctx.lineWidth = 1;
      for (let i = 0; i < 28; i++) {
        const x = h01('gx', i) * 40 - 4, y = -14 + h01('gy', i) * (WHARF_Y + 12);
        if (y > WHARF_Y - 0.5) continue;
        const ph = (time * 0.3 + h01('gp', i)) % 1;
        const [sx, sy] = iso.p(x, y, 0);
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
        ctx.beginPath(); ctx.moveTo(sx - 5, sy); ctx.lineTo(sx + 5, sy); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    moving: true, light: { light: [255, 226, 180], lightA: 0.2 },
  };
}
const hashC = (...a) => (a.reduce((h, x) => Math.imul(h ^ (typeof x === 'number' ? x : String(x).length * 131 + String(x).charCodeAt(0)), 16777619) >>> 0, 2166136261) >>> 0);

// ================================================================== AGRICULTURAL REGION
function farm(p, pal) {
  const S = p.scene;
  const pastoral = p.variant === 'pastoral';
  const items = [];
  // colour: drought and bushfire shocks only
  const healthyCrop = mix(pal.gold300, pal.euc300, 0.35);
  const healthyPast = mix(pal.euc300, pal.euc500, 0.35);
  const parched = mix(pal.sand500, pal.ochre700, 0.35);
  const crop = mix(pastoral ? healthyPast : healthyCrop, parched, S.dry * 0.85);
  const stubble = mix(mix(pal.sand300, pal.gold300, 0.4), parched, S.dry * 0.6);
  const soil = mix(mix(mix(pal.ochre700, pal.sand500, 0.6), [120, 100, 80], 0.3), parched, S.dry * 0.3);
  const bg = mix(mix(pal.euc300, pal.sand500, pastoral ? 0.5 : 0.45), parched, S.dry * 0.7);
  const fields = [];
  const FW = pastoral ? 9.6 : 6.2, FD = pastoral ? 7 : 5.2;
  for (let r = 0; r < (pastoral ? 3 : 4); r++) for (let c = 0; c < (pastoral ? 3 : 5); c++) {
    const x = 1 + c * (FW + 0.5), y = 1 + r * (FD + 0.5);
    const k = h01('field', r, c);
    fields.push({ x, y, w: FW, d: FD, kind: pastoral ? 'pasture' : k < 0.62 ? 'crop' : k < 0.82 ? 'stubble' : 'fallow', r, c, burnt: S.burnt > 0 && h01('burn', r, c) < S.burnt * 0.4, flood: S.flood > 0 && r === 3 && c < 2 });
  }
  // centre pivots of the modernised farms
  const pivots = [];
  for (let i = 0; i < S.pivots; i++) pivots.push({ x: 26 + (i % 2) * 7, y: 3 + i * 7, r: 2.9, i });
  // silos and the railway siding
  const SIL = { x: 31, y: 20.5 };
  for (let i = 0; i < S.silos; i++) {
    const x = SIL.x + (i % 3) * 1.5, y = SIL.y + Math.floor(i / 3) * 1.5;
    items.push({ k: x + y, draw: (ctx, iso) => cylinder(ctx, iso, x, y, 0.62, 0, 3.6, [208, 204, 194], 'cone', 0.8) });
  }
  // homestead with veranda, sheds and a windmill
  const HM = { x: 26, y: 18.5 };
  items.push({
    k: HM.x + HM.y + 2,
    draw: (ctx, iso) => {
      box(ctx, iso, HM.x, HM.y, 0, 2.6, 2.2, 0.75, pal.parch);
      hip(ctx, iso, HM.x - 0.35, HM.y - 0.35, 0.75, 3.3, 2.9, 0.6, [120, 130, 132]);
      box(ctx, iso, HM.x + 3.4, HM.y - 0.2, 0, 2.8, 2, 1.1, [150, 150, 146]);
      gable(ctx, iso, HM.x + 3.4, HM.y - 0.2, 1.1, 2.8, 2, 0.45, [130, 136, 138], 'x');
      cylinder(ctx, iso, HM.x - 1.2, HM.y + 2.6, 0.6, 0, 1, [170, 176, 178], 'flat');
    },
  });
  const WM = { x: HM.x - 2, y: HM.y + 0.5 };
  items.push({
    k: WM.x + WM.y,
    draw: (ctx, iso, time) => {
      const top = iso.p(WM.x, WM.y, 4);
      line(ctx, iso.p(WM.x - 0.4, WM.y + 0.4), top, css([80, 80, 86]), 1);
      line(ctx, iso.p(WM.x + 0.4, WM.y - 0.4), top, css([80, 80, 86]), 1);
      const n = 12, R = iso.U * 0.9;
      ctx.strokeStyle = css([200, 196, 186]); ctx.lineWidth = 1;
      for (let i = 0; i < n; i++) { const a = time * 1.2 + (i * TAU) / n; ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(top[0] + Math.cos(a) * R * 0.5, top[1] + Math.sin(a) * R); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(top[0], top[1], R * 0.5, R, 0, 0, TAU); ctx.stroke();
      line(ctx, top, [top[0] + R * 1.1, top[1] + 2], css([200, 196, 186]), 1.2);
    },
  });
  // shelter belts of eucalypts (bare and scorched where fire has passed)
  for (let i = 0; i < 16; i++) {
    const x = 0.5 + i * 2.2 + h01('belt', i) * 0.8, y = 23.4 + h01('bly', i) * 0.8;
    const burnt = S.burnt > 0 && h01('bt', i) < S.burnt * 0.5;
    items.push({ k: x + y, draw: (ctx, iso) => tree(ctx, iso, x, y, 1.05, burnt ? [60, 52, 46] : mix(pal.euc500, pal.euc700, h01('bc', i)), 1100 + i, { h: 2, bare: burnt, trunk: burnt ? [40, 36, 34] : undefined }) });
  }
  for (let i = 0; i < 6; i++) {
    const x = 24 + h01('ptx', i) * 2, y = 1 + i * 3.6;
    items.push({ k: x + y, draw: (ctx, iso) => tree(ctx, iso, x, y, 1.1, mix(pal.euc500, pal.euc700, 0.4), 1300 + i, { h: 2.1 }) });
  }
  // pastoral country: scattered shade trees in the paddocks and a dam (dry in drought)
  if (pastoral) {
    for (let i = 0; i < 22; i++) {
      const x = 1.5 + h01('pt', i) * 28, y = 1.5 + h01('ptq', i) * 21;
      if (Math.hypot(x - 14, y - 11) < 4) continue;
      const burnt = S.burnt > 0 && h01('pbt', i) < S.burnt * 0.5;
      items.push({ k: x + y, draw: (ctx, iso) => tree(ctx, iso, x, y, 1.2 + h01('pts', i) * 0.5, burnt ? [60, 52, 46] : mix(pal.euc500, pal.euc700, h01('ptc', i)), 1500 + i, { h: 2.2, bare: burnt, trunk: burnt ? [40, 36, 34] : undefined }) });
    }
  }
  // harvesters working the crop (they follow farm output)
  const harv = [];
  const cropFields = fields.filter((f0) => f0.kind === 'crop' && !f0.burnt && !f0.flood);
  if (!pastoral) for (let i = 0; i < S.harvesters && i < cropFields.length; i++) harv.push({ f: cropFields[(i * 3) % cropFields.length], i });
  // cattle (pastoral): herd size follows output and thins in drought
  const herd = [];
  if (pastoral) for (let i = 0; i < S.herd; i++) herd.push({ x: 8 + h01('cx', i) * 12 + (i % 3) * 1.2, y: 6 + h01('cy', i) * 10, i, col: [[120, 60, 40], [70, 46, 36], [160, 110, 70], [210, 190, 160]][i % 4] });
  return {
    box: [0, 0, 36, 25, 3], sky: { far: mix(pal.sky, pal.parch, 0.25 + 0.3 * S.dry), ground: bg },
    ground(ctx, iso, W, H) {
      ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
      groundFill(ctx, iso, W, H, -20, -20, 60, 60, bg);
      strokes(ctx, [[0, 0], [W, 0], [W, H], [0, H]], [tone(bg, 0.12), tone(bg, -0.14), parched], Math.round(W * H / 900), iso.U, 41, 0.18);
      for (const f0 of fields) {
        const col = f0.flood ? mix(pal.teal500, soil, 0.35) : f0.kind === 'crop' || f0.kind === 'pasture' ? tone(crop, (h01('fc', f0.r, f0.c) - 0.5) * 0.14) : f0.kind === 'stubble' ? stubble : soil;
        const pts = [iso.p(f0.x, f0.y), iso.p(f0.x + f0.w, f0.y), iso.p(f0.x + f0.w, f0.y + f0.d), iso.p(f0.x, f0.y + f0.d)];
        poly(ctx, pts, css(col));
        // furrows / sown rows
        if (!pastoral && !f0.flood) {
          ctx.save(); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.clip();
          ctx.strokeStyle = css(tone(col, -0.16), 0.5); ctx.lineWidth = 0.8;
          for (let k = 0.3; k < f0.d; k += 0.35) { const a = iso.p(f0.x, f0.y + k), b = iso.p(f0.x + f0.w, f0.y + k); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
          ctx.restore();
        }
        strokes(ctx, pts, [tone(col, 0.16), tone(col, -0.12)], 70, iso.U * 0.7, 50 + f0.r * 7 + f0.c, 0.22);
        if (f0.burnt) {
          ctx.save(); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.clip();
          const [cx2, cy2] = iso.p(f0.x + f0.w * 0.55, f0.y + f0.d * 0.5);
          const g = ctx.createRadialGradient(cx2, cy2, 0, cx2, cy2, iso.U * 5);
          g.addColorStop(0, 'rgba(36,30,28,0.85)'); g.addColorStop(0.7, 'rgba(50,40,34,0.6)'); g.addColorStop(1, 'rgba(50,40,34,0)');
          ctx.fillStyle = g; ctx.fillRect(cx2 - iso.U * 6, cy2 - iso.U * 4, iso.U * 12, iso.U * 8);
          ctx.restore();
        }
        // fences
        polyline(ctx, [pts[3], pts[0], pts[1]], css([110, 90, 70], 0.55), 0.7);
      }
      for (const pv of pivots) {
        const [cx2, cy2] = iso.p(pv.x, pv.y);
        const rx = pv.r * iso.U * Math.SQRT2;
        ctx.fillStyle = css(mix(mix(pal.euc300, pal.euc500, 0.5), parched, S.dry * 0.5));
        ctx.beginPath(); ctx.ellipse(cx2, cy2, rx, rx * 0.5, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(pal.euc700, 0.4); ctx.lineWidth = 0.7;
        for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.ellipse(cx2, cy2, (rx * k) / 4, (rx * k) / 8, 0, 0, TAU); ctx.stroke(); }
      }
      // creek: water unless dry
      const creek = [[-4, 20.5], [4, 21.6], [10, 21], [16, 22.2], [24, 21.8], [30, 23], [40, 22.6]].map(([x, y]) => iso.p(x, y));
      polyline(ctx, creek, css(S.dry > 0.5 ? mix(pal.sand300, pal.sand500, 0.5) : mix(pal.teal500, pal.teal300, 0.4), 0.9), Math.max(2, iso.U * 0.35));
      if (pastoral) {
        const [dx, dy] = iso.p(14, 11);
        const rx = 2.4 * iso.U * Math.SQRT2;
        ctx.fillStyle = css(mix(pal.ochre500, pal.sand500, 0.5)); ctx.beginPath(); ctx.ellipse(dx, dy, rx * 1.15, rx * 0.58, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = css(mix(mix(pal.teal500, pal.ochre300, 0.25), mix(pal.ochre500, pal.sand500, 0.6), S.dry * 0.85));
        ctx.beginPath(); ctx.ellipse(dx, dy, rx * (1 - 0.55 * S.dry), rx * 0.5 * (1 - 0.55 * S.dry), 0, 0, TAU); ctx.fill();
        // tussocks
        strokes(ctx, [[0, 0], [W, 0], [W, H], [0, H]], [tone(crop, 0.2), tone(crop, -0.25), pal.euc700], Math.round(W * H / 500), iso.U * 0.35, 44, 0.3);
      }
      // roads, railway and the siding to the silos
      road(ctx, iso, -10, 24.6, 60, 1.1, mix(pal.sand500, [120, 110, 100], 0.5), { kerb: pal.sand300 });
      for (const off of [0, 0.5]) line(ctx, iso.p(29.6 + off, -10), iso.p(29.6 + off, 40), css([96, 80, 66], 0.85), 1.1);
      rect(ctx, iso, 30.2, 19.6, 5, 4.4, css(mix(soil, [150, 140, 120], 0.4)));
      rect(ctx, iso, HM.x - 3, HM.y - 1, 9, 4.6, css(mix(bg, pal.sand300, 0.4)));
      // stock yards
      ctx.setLineDash([2, 1.5]); rect(ctx, iso, HM.x - 2.6, HM.y + 3.6, 3, 2, null, 0.4, css([110, 90, 70], 0.7), 0.8); ctx.setLineDash([]);
    },
    items,
    dynamic(time) {
      const out = [];
      for (const hv of harv) {
        const f0 = hv.f;
        const s = (time * 0.02 + hv.i * 0.37) % 1;
        const lane = Math.floor(s * 6), u = (s * 6) % 1;
        const x = f0.x + 0.5 + (lane % 2 ? 1 - u : u) * (f0.w - 1), y = f0.y + 0.7 + lane * ((f0.d - 1.4) / 5);
        out.push({
          k: x + y + 0.5,
          draw: (ctx, iso) => {
            box(ctx, iso, x - 0.6, y - 0.4, 0.15, 1.2, 0.8, 0.6, [80, 120, 70]);
            box(ctx, iso, x + 0.2, y - 0.6, 0.1, 0.5, 1.2, 0.2, [200, 180, 60]);
            box(ctx, iso, x - 0.4, y - 0.25, 0.75, 0.5, 0.5, 0.4, [200, 210, 220], { lw: 0.4 });
          },
        });
      }
      for (const c of herd) {
        const dx = Math.sin(time * 0.05 + c.i) * 0.5, dy = Math.cos(time * 0.04 + c.i * 1.7) * 0.4;
        const x = c.x + dx, y = c.y + dy;
        out.push({
          k: x + y,
          draw: (ctx, iso) => {
            for (const [lx, ly] of [[-0.3, -0.12], [0.3, -0.12], [-0.3, 0.12], [0.3, 0.12]]) line(ctx, iso.p(x + lx, y + ly, 0), iso.p(x + lx, y + ly, 0.26), css(tone(c.col, -0.4)), Math.max(1, iso.U * 0.05));
            box(ctx, iso, x - 0.42, y - 0.18, 0.24, 0.84, 0.36, 0.32, c.col, { lw: 0.4, lineA: 0.3 });
            box(ctx, iso, x + 0.38, y - 0.12, 0.36, 0.26, 0.24, 0.22, tone(c.col, -0.05), { lw: 0.4, lineA: 0.3 });
          },
        });
      }
      for (const pv of pivots) {
        out.push({
          k: pv.x + pv.y,
          draw: (ctx, iso) => {
            const a = time * 0.08 + pv.i;
            const c0 = iso.p(pv.x, pv.y, 0.5), c1 = iso.p(pv.x + Math.cos(a) * pv.r, pv.y + Math.sin(a) * pv.r, 0.5);
            line(ctx, c0, c1, css([210, 210, 206]), Math.max(1.2, iso.U * 0.08));
            for (let k = 1; k <= 4; k++) { const q = iso.p(pv.x + (Math.cos(a) * pv.r * k) / 4, pv.y + (Math.sin(a) * pv.r * k) / 4, 0); line(ctx, q, iso.p(pv.x + (Math.cos(a) * pv.r * k) / 4, pv.y + (Math.sin(a) * pv.r * k) / 4, 0.5), css([180, 180, 176]), 0.8); }
          },
        });
      }
      return out;
    },
    over(ctx, iso, time) {
      // harvest dust behind the machines
      for (const hv of harv) {
        const f0 = hv.f;
        const s = (time * 0.02 + hv.i * 0.37 - 0.004) % 1;
        const lane = Math.floor(s * 6), u = (s * 6) % 1;
        const x = f0.x + 0.5 + (lane % 2 ? 1 - u : u) * (f0.w - 1), y = f0.y + 0.7 + lane * ((f0.d - 1.4) / 5);
        const [sx, sy] = iso.p(x, y, 0.8);
        puff(ctx, sx, sy, iso.U * 1.1, mix(pal.gold300, pal.sand300, 0.5), 0.25);
      }
    },
    moving: true, light: { light: [255, 220, 160], lightA: 0.22 + 0.06 * S.dry },
  };
}

export const SCENES = { suburb, cbd, industrial, mine, port, farm };

/** Build the scene description for district parameters. */
export function buildScene(params, pal) {
  const fn = SCENES[params.id] || suburb;
  const s = fn(params, pal);
  s.items = S_ITEMS(s.items);
  return s;
}

// unused helpers kept referenced for tree-shaking clarity
void rng; void lerp;
