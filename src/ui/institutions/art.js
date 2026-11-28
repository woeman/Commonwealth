// Procedural illustrated environments for the institutional scenes (SVG markup strings).
// Australian Art Deco meets painterly grand strategy: Art Pack palette, warm light from the
// upper left, soft painterly gradients and grain. No text is ever drawn into the imagery; the
// only data-driven parts are the Senate seat markers (real seat totals) and the briefing-room
// screens (the simulation's own recent history). Everything else is decorative architecture.

let uid = 0;
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f = (x) => (Math.round(x * 10) / 10).toString();

// ---------------------------------------------------------------- shared
function shared(p, { warm = '#f6e8c2', strength = 0.26 } = {}) {
  return `
  <radialGradient id="${p}light" cx="8%" cy="-6%" r="95%"><stop offset="0" stop-color="${warm}" stop-opacity="${strength}"/><stop offset=".55" stop-color="${warm}" stop-opacity="${strength * 0.25}"/><stop offset="1" stop-color="${warm}" stop-opacity="0"/></radialGradient>
  <radialGradient id="${p}vig" cx="46%" cy="44%" r="75%"><stop offset=".55" stop-color="#05090f" stop-opacity="0"/><stop offset="1" stop-color="#05090f" stop-opacity=".72"/></radialGradient>
  <filter id="${p}grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .95  0 0 0 0 .88  0 0 0 0 .74  0 0 0 .09 0"/></filter>
  <filter id="${p}soft"><feGaussianBlur stdDeviation="14"/></filter>
  <filter id="${p}blur4"><feGaussianBlur stdDeviation="4"/></filter>
  <radialGradient id="${p}glow"><stop offset="0" stop-color="#f6e8c2" stop-opacity=".85"/><stop offset=".35" stop-color="#e6cb8b" stop-opacity=".35"/><stop offset="1" stop-color="#e6cb8b" stop-opacity="0"/></radialGradient>`;
}
function finish(p) {
  return `<!--fin--><rect width="1600" height="900" fill="url(#${p}light)"/>
  <rect width="1600" height="900" fill="url(#${p}vig)"/>`;
}
function wrap(cls, body, align = 'xMinYMid', shift = 0) {
  if (shift) { // move the composition left so the papers on the right leave the focal point visible
    const a = body.indexOf('</defs>') + 7, b = body.indexOf('<!--fin-->');
    let mid = body.slice(a, b).replace(/<rect width="1600" height="900"/g, '<rect x="-600" width="2800" height="900"').replace(/x="0" y="(\d+)" width="1600"/g, 'x="-600" y="$1" width="2800"');
    body = body.slice(0, a) + `<g transform="translate(${shift} 0)">${mid}</g>` + body.slice(b);
  }
  return `<svg class="inst-art ${cls}" viewBox="0 0 1600 900" preserveAspectRatio="${align} slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}

/** Art Deco sunburst fan (semi-circle of rays). */
function sunburst(cx, cy, r, n, color, op = 0.55, from = Math.PI, to = 2 * Math.PI) {
  let s = '';
  for (let i = 0; i <= n; i++) {
    const a = from + (to - from) * (i / n);
    const r2 = i % 2 ? r * 0.82 : r;
    s += `<line x1="${f(cx + Math.cos(a) * r * 0.22)}" y1="${f(cy + Math.sin(a) * r * 0.22)}" x2="${f(cx + Math.cos(a) * r2)}" y2="${f(cy + Math.sin(a) * r2)}"/>`;
  }
  return `<g stroke="${color}" stroke-width="3" opacity="${op}" stroke-linecap="round">${s}</g><path d="M${f(cx - r * 0.22)},${f(cy)} A${f(r * 0.22)},${f(r * 0.22)} 0 0 1 ${f(cx + r * 0.22)},${f(cy)}" fill="${color}" opacity="${op}"/>`;
}
/** Stepped Deco window frame path (rectangle with stepped shoulders). */
function steppedPath(x, y, w, hgt, step = 22) {
  return `M${x},${y + hgt} V${y + step * 3} H${x + step} V${y + step * 2} H${x + step * 2} V${y + step} H${x + step * 3} V${y} H${x + w - step * 3} V${y + step} H${x + w - step * 2} V${y + step * 2} H${x + w - step} V${y + step * 3} H${x + w} V${y + hgt} Z`;
}
/** Green-shaded banker's lamp, light on, scaled at (x, y = base). */
function bankersLamp(p, x, y, s) {
  const w = 120 * s, hh = 46 * s;
  return `<ellipse cx="${f(x)}" cy="${f(y + 4 * s)}" rx="${f(150 * s)}" ry="${f(46 * s)}" fill="url(#${p}glow)" opacity=".75"/>
  <ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(34 * s)}" ry="${f(9 * s)}" fill="#6e5222"/><ellipse cx="${f(x - 6 * s)}" cy="${f(y - 2 * s)}" rx="${f(18 * s)}" ry="${f(4 * s)}" fill="#e6cb8b" opacity=".55"/>
  <rect x="${f(x - 4 * s)}" y="${f(y - 74 * s)}" width="${f(8 * s)}" height="${f(74 * s)}" fill="#8a6a2c"/><rect x="${f(x - 4 * s)}" y="${f(y - 74 * s)}" width="${f(3 * s)}" height="${f(74 * s)}" fill="#e6cb8b" opacity=".6"/>
  <path d="M${f(x - w / 2)},${f(y - 70 * s)} Q${f(x - w / 2)},${f(y - 70 * s - hh)} ${f(x)},${f(y - 70 * s - hh)} Q${f(x + w / 2)},${f(y - 70 * s - hh)} ${f(x + w / 2)},${f(y - 70 * s)} Z" fill="url(#${p}shade)"/>
  <path d="M${f(x - w / 2)},${f(y - 70 * s)} H${f(x + w / 2)}" stroke="#f6e8c2" stroke-width="${f(3 * s)}" opacity=".9"/>
  <ellipse cx="${f(x - w * 0.18)}" cy="${f(y - 70 * s - hh * 0.62)}" rx="${f(w * 0.16)}" ry="${f(hh * 0.18)}" fill="#e7f1df" opacity=".35"/>`;
}
function chair(x, y, s, fill = '#1d120c', hi = '#5a3a26') {
  const w = 92 * s, hh = 150 * s;
  return `<g><rect x="${f(x - w / 2)}" y="${f(y - hh)}" width="${f(w)}" height="${f(hh)}" rx="${f(26 * s)}" fill="${fill}"/>
  <rect x="${f(x - w / 2 + 6 * s)}" y="${f(y - hh + 10 * s)}" width="${f(10 * s)}" height="${f(hh - 30 * s)}" rx="${f(5 * s)}" fill="${hi}" opacity=".55"/>
  <path d="M${f(x - w / 2 + 18 * s)},${f(y - hh + 14 * s)} V${f(y - 22 * s)} M${f(x)},${f(y - hh + 10 * s)} V${f(y - 22 * s)} M${f(x + w / 2 - 18 * s)},${f(y - hh + 14 * s)} V${f(y - 22 * s)}" stroke="#000" stroke-opacity=".25" stroke-width="${f(2 * s)}"/></g>`;
}

// ---------------------------------------------------------------- Reserve Bank boardroom
export function boardroom() {
  const p = `ib${++uid}`;
  const r = rng(11);
  let pil = '';
  for (let x = 30; x < 2000; x += 116) {
    if (x > 430 && x < 1050) continue;
    pil += `<rect x="${x}" y="78" width="30" height="560" fill="url(#${p}pil)"/><rect x="${x + 4}" y="78" width="3" height="560" fill="#e6cb8b" opacity=".18"/>`;
  }
  let city = '';
  for (let x = 488; x < 1000; x += 16 + r() * 22) { const hgt = 14 + r() * (x > 600 && x < 760 ? 70 : 40); city += `<rect x="${f(x)}" y="${f(436 - hgt)}" width="${f(12 + r() * 16)}" height="${f(hgt)}" fill="#1b2a40" opacity="${f(0.7 + r() * 0.3)}"/>`; }
  let hangers = '';
  for (let i = 1; i < 14; i++) { const t = i / 14, x = 600 + 300 * t, ya = 438 - 4 * 120 * t * (1 - t); hangers += `<line x1="${f(x)}" y1="${f(ya)}" x2="${f(x)}" y2="420"/>`; }
  let streaks = '';
  for (let i = 0; i < 18; i++) { const y = 452 + i * 8 + r() * 4, w = 30 + r() * 120; streaks += `<rect x="${f(720 - w / 2 + (r() - 0.5) * 120)}" y="${f(y)}" width="${f(w)}" height="2" fill="#f6c98f" opacity="${f(0.15 + 0.35 * (1 - i / 18))}"/>`; }
  // table in perspective and its furniture
  const far = { y: 590, l: 640, r: 860 }, near = { y: 920, l: 160, r: 1340 };
  const edge = (side, s) => ({ x: side === 'l' ? far.l + (near.l - far.l) * s : far.r + (near.r - far.r) * s, y: far.y + (near.y - far.y) * s });
  let chairsBack = '', lamps = '', chairsFront = '';
  for (const s of [0.06, 0.2, 0.38, 0.6, 0.86]) {
    const sc = 0.32 + 0.95 * s;
    for (const side of ['l', 'r']) { const e = edge(side, s); const off = (side === 'l' ? -1 : 1) * 46 * sc; (s < 0.5 ? chairsBack : chairsFront); const c = chair(e.x + off, e.y + 30 * sc, sc); if (s < 0.5) chairsBack += c; else chairsFront += c; }
  }
  for (const s of [0.14, 0.42, 0.78]) {
    const sc = 0.3 + 0.9 * s;
    for (const side of ['l', 'r']) { const e = edge(side, s); const inset = (side === 'l' ? 1 : -1) * (70 + 120 * s); lamps += bankersLamp(p, e.x + inset, e.y + 6, sc); }
  }
  let papers = '';
  for (const s of [0.26, 0.55]) for (const side of ['l', 'r']) { const e = edge(side, s); const sc = 0.4 + 0.9 * s; const x = e.x + (side === 'l' ? 1 : -1) * (150 + 140 * s); papers += `<polygon points="${f(x - 34 * sc)},${f(e.y)} ${f(x + 26 * sc)},${f(e.y - 4 * sc)} ${f(x + 34 * sc)},${f(e.y + 18 * sc)} ${f(x - 28 * sc)},${f(e.y + 22 * sc)}" fill="#ebdfc3" opacity=".85"/>`; }
  return wrap('inst-art-rba', `<defs>${shared(p)}
    <linearGradient id="${p}wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d2618"/><stop offset=".6" stop-color="#28180f"/><stop offset="1" stop-color="#140c07"/></linearGradient>
    <linearGradient id="${p}pil" x1="0" x2="1"><stop offset="0" stop-color="#7a4d2e"/><stop offset=".35" stop-color="#4b2e1b"/><stop offset="1" stop-color="#22140b"/></linearGradient>
    <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#13243a"/><stop offset=".45" stop-color="#4a3b4f"/><stop offset=".78" stop-color="#c0602f"/><stop offset="1" stop-color="#f0b27a"/></linearGradient>
    <linearGradient id="${p}sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c6b70"/><stop offset=".2" stop-color="#17707a"/><stop offset="1" stop-color="#0b2a33"/></linearGradient>
    <linearGradient id="${p}table" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a321b"/><stop offset=".5" stop-color="#3a1f10"/><stop offset="1" stop-color="#1e0f07"/></linearGradient>
    <linearGradient id="${p}refl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0b27a" stop-opacity=".5"/><stop offset="1" stop-color="#f0b27a" stop-opacity="0"/></linearGradient>
    <linearGradient id="${p}shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a9c09a"/><stop offset=".35" stop-color="#3e6a4a"/><stop offset="1" stop-color="#14291c"/></linearGradient>
    <linearGradient id="${p}drape" x1="0" x2="1"><stop offset="0" stop-color="#2a4a36"/><stop offset=".25" stop-color="#142a1e"/><stop offset=".5" stop-color="#22402e"/><stop offset=".75" stop-color="#0e1f16"/><stop offset="1" stop-color="#1c3526"/></linearGradient>
    <clipPath id="${p}win"><path d="${steppedPath(470, 120, 540, 480)}"/></clipPath>
    <linearGradient id="${p}desert" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e39461"/><stop offset=".55" stop-color="#e8d3b0"/><stop offset="1" stop-color="#d4b48a"/></linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#${p}wall)"/>
  ${pil}
  <g><rect x="1190" y="190" width="400" height="290" fill="#8a6a2c"/><rect x="1202" y="202" width="376" height="266" fill="#2a1a10"/>
    <rect x="1212" y="212" width="356" height="246" fill="url(#${p}desert)"/>
    <path d="M1212,380 L1300,350 L1330,318 L1400,316 L1420,346 L1568,360 V458 H1212 Z" fill="#8e3d1d" opacity=".85"/>
    <path d="M1212,410 Q1360,388 1568,404 V458 H1212 Z" fill="#c0602f" opacity=".8"/>
    <circle cx="1480" cy="270" r="22" fill="#f6e8c2" opacity=".7"/>
    <rect x="1190" y="190" width="400" height="290" fill="none" stroke="#e6cb8b" stroke-width="2" opacity=".6"/>
    <ellipse cx="1390" cy="186" rx="150" ry="20" fill="url(#${p}glow)" opacity=".6"/></g>
  <rect x="0" y="40" width="1600" height="30" fill="#2a1a10"/><rect x="0" y="66" width="1600" height="4" fill="#c49a4c" opacity=".55"/><rect x="0" y="44" width="1600" height="2" fill="#e6cb8b" opacity=".35"/>
  <rect x="0" y="636" width="1600" height="8" fill="#8a6a2c" opacity=".45"/>
  ${sunburst(740, 118, 118, 22, '#c49a4c', 0.5)}
  <g clip-path="url(#${p}win)">
    <rect x="470" y="120" width="540" height="330" fill="url(#${p}sky)"/>
    <circle cx="700" cy="436" r="90" fill="url(#${p}glow)"/>
    ${city}
    <rect x="470" y="436" width="540" height="170" fill="url(#${p}sea)"/>
    ${streaks}
    <g stroke="#0d1a2a" fill="none"><path d="M600,438 Q750,318 900,438" stroke-width="9"/><path d="M600,438 Q750,338 900,438" stroke-width="4"/><g stroke-width="2" opacity=".85">${hangers}</g><path d="M560,420 H950" stroke-width="6"/></g>
    <rect x="586" y="398" width="22" height="40" fill="#0d1a2a"/><rect x="892" y="398" width="22" height="40" fill="#0d1a2a"/>
  </g>
  <g stroke="#1e120a" stroke-width="10" fill="none"><path d="${steppedPath(470, 120, 540, 480)}"/><path d="M605,128 V600 M740,120 V600 M875,128 V600 M470,300 H1010 M470,452 H1010"/></g>
  <g stroke="#c49a4c" stroke-width="1.6" fill="none" opacity=".55"><path d="${steppedPath(470, 120, 540, 480)}"/></g>
  <path d="M400,90 C430,300 420,520 450,660 L360,660 C330,480 360,260 340,90 Z" fill="url(#${p}drape)"/>
  <path d="M1080,90 C1050,300 1060,520 1030,660 L1120,660 C1150,480 1120,260 1140,90 Z" fill="url(#${p}drape)"/>
  <rect x="330" y="80" width="830" height="16" fill="#8a6a2c" opacity=".7"/>
  <polygon points="470,130 0,900 260,900 1010,560" fill="#f0b27a" opacity=".05"/>
  <rect x="0" y="640" width="1600" height="260" fill="#160d08"/>
  ${chairsBack}
  <polygon points="${far.l},${far.y} ${far.r},${far.y} ${near.r},${near.y} ${near.l},${near.y}" fill="url(#${p}table)"/>
  <polygon points="${far.l + 70},${far.y} ${far.r - 70},${far.y} ${near.r - 520},${near.y} ${near.l + 520},${near.y}" fill="url(#${p}refl)" opacity=".55"/>
  <polygon points="${far.l},${far.y} ${far.r},${far.y} ${far.r + 6},${far.y + 8} ${far.l - 6},${far.y + 8}" fill="#e6cb8b" opacity=".25"/>
  ${papers}
  ${lamps}
  ${chairsFront}
  ${finish(p)}`, 'xMinYMid', -330);
}

// ---------------------------------------------------------------- Treasury office
export function treasury() {
  const p = `it${++uid}`;
  const r = rng(23);
  let cab = '';
  for (let i = 0; i < 4; i++) {
    const x = 500 + i * 104;
    cab += `<rect x="${x}" y="300" width="98" height="440" fill="url(#${p}oak)"/><rect x="${x}" y="300" width="6" height="440" fill="#e6cb8b" opacity=".14"/>`;
    for (let d = 0; d < 4; d++) {
      const y = 312 + d * 106;
      cab += `<rect x="${x + 8}" y="${y}" width="82" height="96" fill="#4a2c18" stroke="#2a180c" stroke-width="2"/><rect x="${x + 31}" y="${y + 16}" width="36" height="16" fill="#ebdfc3" opacity=".78" stroke="#8a6a2c" stroke-width="1.5"/><rect x="${x + 33}" y="${y + 52}" width="32" height="8" rx="4" fill="#c49a4c"/><rect x="${x + 33}" y="${y + 52}" width="32" height="3" rx="2" fill="#f6e8c2" opacity=".7"/>`;
    }
  }
  const SP = ['#8e3d1d', '#0b3f4a', '#3e5a44', '#8a6a2c', '#1b304b', '#5c3720', '#6e8f6c', '#c0602f'];
  let books = '';
  for (let row = 0; row < 5; row++) {
    const y0 = 170 + row * 116;
    books += `<rect x="930" y="${y0 + 98}" width="340" height="12" fill="#3a2213"/><rect x="930" y="${y0 + 98}" width="340" height="3" fill="#e6cb8b" opacity=".2"/>`;
    for (let x = 938; x < 1258;) {
      const w = 14 + r() * 18, hgt = 64 + r() * 32, c = SP[Math.floor(r() * SP.length)];
      if (r() < 0.08) { x += 22; continue; }
      books += `<rect x="${f(x)}" y="${f(y0 + 98 - hgt)}" width="${f(w)}" height="${f(hgt)}" fill="${c}"/><rect x="${f(x)}" y="${f(y0 + 98 - hgt)}" width="${f(w * 0.25)}" height="${f(hgt)}" fill="#fff" opacity=".08"/><rect x="${f(x)}" y="${f(y0 + 106 - hgt)}" width="${f(w)}" height="3" fill="#e6cb8b" opacity=".6"/><rect x="${f(x)}" y="${f(y0 + 90)}" width="${f(w)}" height="3" fill="#e6cb8b" opacity=".45"/>`;
      x += w + 1.5;
    }
  }
  let gums = '';
  for (let i = 0; i < 5; i++) { const x = 130 + i * 62 + r() * 20, y = 470 - r() * 40; gums += `<path d="M${f(x)},540 C${f(x - 3)},${f(y + 30)} ${f(x + 4)},${f(y + 10)} ${f(x)},${f(y)}" stroke="#e8d3b0" stroke-width="4" fill="none" opacity=".7"/><ellipse cx="${f(x)}" cy="${f(y - 10)}" rx="${f(30 + r() * 16)}" ry="${f(18 + r() * 8)}" fill="#3e5a44" opacity=".9"/><ellipse cx="${f(x - 10)}" cy="${f(y - 18)}" rx="${f(16)}" ry="${f(8)}" fill="#a9c09a" opacity=".45"/>`; }
  let rules = '';
  for (let i = 0; i < 9; i++) { const y = 762 + i * 10; rules += `<line x1="${560 + i * 1.2}" y1="${y}" x2="752" y2="${y - 2}"/><line x1="770" y1="${y - 2}" x2="${962 - i * 1.2}" y2="${y}"/>`; }
  return wrap('inst-art-treasury', `<defs>${shared(p, { strength: 0.3 })}
    <linearGradient id="${p}wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c4234"/><stop offset=".7" stop-color="#1a2a20"/><stop offset="1" stop-color="#101a14"/></linearGradient>
    <linearGradient id="${p}oak" x1="0" x2="1"><stop offset="0" stop-color="#7a4d2e"/><stop offset=".4" stop-color="#5c3720"/><stop offset="1" stop-color="#36200f"/></linearGradient>
    <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb7b5"/><stop offset=".6" stop-color="#e8d3b0"/><stop offset="1" stop-color="#e39461"/></linearGradient>
    <linearGradient id="${p}desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b3f22"/><stop offset=".25" stop-color="#4a2a16"/><stop offset="1" stop-color="#1e0f07"/></linearGradient>
    <linearGradient id="${p}shaft" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e8c2" stop-opacity=".28"/><stop offset="1" stop-color="#f6e8c2" stop-opacity="0"/></linearGradient>
    <linearGradient id="${p}shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a9c09a"/><stop offset=".35" stop-color="#3e6a4a"/><stop offset="1" stop-color="#14291c"/></linearGradient>
    <linearGradient id="${p}page" x1="0" x2="1"><stop offset="0" stop-color="#f6efdc"/><stop offset=".47" stop-color="#e2d3b0"/><stop offset=".5" stop-color="#bfa97c"/><stop offset=".53" stop-color="#e2d3b0"/><stop offset="1" stop-color="#f6efdc"/></linearGradient>
    <clipPath id="${p}win"><path d="${steppedPath(90, 100, 330, 460, 18)}"/></clipPath>
  </defs>
  <rect width="1600" height="900" fill="url(#${p}wall)"/>
  <g stroke="#a9c09a" stroke-opacity=".05" stroke-width="2">${Array.from({ length: 44 }, (_, i) => `<line x1="${i * 40}" y1="80" x2="${i * 40}" y2="560"/>`).join('')}</g>
  <rect x="0" y="560" width="1600" height="180" fill="#2a1a10"/><rect x="0" y="560" width="1600" height="5" fill="#c49a4c" opacity=".4"/>
  ${Array.from({ length: 12 }, (_, i) => `<rect x="${20 + i * 136}" y="584" width="112" height="130" fill="none" stroke="#5c3720" stroke-width="3"/>`).join('')}
  <rect x="0" y="50" width="1600" height="26" fill="#1a2a20"/><rect x="0" y="74" width="1600" height="3" fill="#c49a4c" opacity=".5"/>
  <g clip-path="url(#${p}win)">
    <rect x="90" y="100" width="330" height="460" fill="url(#${p}sky)"/>
    <circle cx="170" cy="380" r="80" fill="url(#${p}glow)"/>
    <path d="M90,450 Q180,400 260,430 T420,420 V560 H90 Z" fill="#6e8f6c" opacity=".8"/>
    <path d="M90,490 Q200,450 300,480 T420,470 V560 H90 Z" fill="#3e5a44"/>
    ${gums}
  </g>
  <g fill="none" stroke="#1e120a" stroke-width="9"><path d="${steppedPath(90, 100, 330, 460, 18)}"/><path d="M255,104 V560 M90,330 H420"/></g>
  <path d="${steppedPath(90, 100, 330, 460, 18)}" fill="none" stroke="#c49a4c" stroke-width="1.5" opacity=".5"/>
  <polygon points="420,110 420,560 1250,900 760,900" fill="url(#${p}shaft)"/>
  ${cab}
  ${books}
  <rect x="930" y="150" width="340" height="14" fill="#3a2213"/>
  <path d="M800,0 V70" stroke="#8a6a2c" stroke-width="3"/><path d="M760,70 H840 L820,104 H780 Z" fill="#c49a4c"/><ellipse cx="800" cy="106" rx="34" ry="8" fill="#f6e8c2" opacity=".85"/><ellipse cx="800" cy="130" rx="160" ry="60" fill="url(#${p}glow)" opacity=".35"/>
  <rect x="0" y="716" width="1600" height="184" fill="url(#${p}desk)"/><rect x="0" y="716" width="1600" height="4" fill="#e6cb8b" opacity=".35"/>
  <ellipse cx="760" cy="810" rx="300" ry="40" fill="#000" opacity=".25" filter="url(#${p}blur4)"/>
  <polygon points="548,756 760,744 972,756 990,864 760,850 530,864" fill="url(#${p}page)"/>
  <g stroke="#5fb0ad" stroke-opacity=".55" stroke-width="1.4">${rules}</g>
  <line x1="600" y1="752" x2="590" y2="858" stroke="#c0602f" stroke-width="1.6" opacity=".7"/><line x1="815" y1="748" x2="820" y2="852" stroke="#c0602f" stroke-width="1.6" opacity=".7"/>
  <path d="M1030,790 L1180,760" stroke="#0d1a2a" stroke-width="8" stroke-linecap="round"/><path d="M1170,762 L1196,757" stroke="#c49a4c" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="1240" cy="790" rx="28" ry="9" fill="#0d1a2a"/><rect x="1214" y="760" width="52" height="30" rx="6" fill="#13243a"/><rect x="1220" y="762" width="10" height="24" fill="#5fb0ad" opacity=".3"/>
  ${[0, 1, 2, 3].map((i) => `<rect x="${1290 + i * 3}" y="${748 - i * 7}" width="190" height="56" transform="rotate(${-3 + i * 1.5} ${1385} ${776})" fill="#ebdfc3" stroke="#bfa97c" stroke-width="1"/>`).join('')}
  ${bankersLamp(p, 380, 790, 1.15)}
  ${finish(p)}`, 'xMinYMid', -60);
}

// ---------------------------------------------------------------- Cabinet room
export function cabinet() {
  const p = `ic${++uid}`;
  const cx = 800, cy = 712, rx = 560, ry = 160;
  const seats = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.2; seats.push({ a, x: cx + Math.cos(a) * (rx + 70), y: cy + Math.sin(a) * (ry + 34) }); }
  const depth = (y) => 0.45 + ((y - (cy - ry)) / (2 * ry)) * 0.75;
  const back = seats.filter((s) => Math.sin(s.a) < 0).sort((a, b) => a.y - b.y).map((s) => chair(s.x, s.y + 10, depth(s.y), '#1c3324', '#6e8f6c')).join('');
  const front = seats.filter((s) => Math.sin(s.a) >= 0).sort((a, b) => a.y - b.y).map((s) => chair(s.x, s.y + 70 * depth(s.y), depth(s.y) * 0.92, '#162a1d', '#6e8f6c')).join('');
  const folders = seats.map((s) => { const x = cx + Math.cos(s.a) * rx * 0.8, y = cy + Math.sin(s.a) * ry * 0.78, d = depth(y); const w = 46 * d, hh = 16 * d, rot = f(Math.cos(s.a) * 12); return `<g transform="rotate(${rot} ${f(x)} ${f(y)})"><rect x="${f(x - w / 2)}" y="${f(y - hh / 2)}" width="${f(w)}" height="${f(hh)}" fill="#ebdfc3" opacity=".92"/><rect x="${f(x - w / 2)}" y="${f(y - hh / 2)}" width="${f(w * 0.18)}" height="${f(hh)}" fill="#8e3d1d" opacity=".8"/></g>`; }).join('');
  let windows = '';
  for (const x of [250, 650, 1050]) {
    windows += `<g><rect x="${x}" y="130" width="300" height="400" fill="url(#${p}sky)"/>
      <path d="M${x},${360} Q${x + 80},${320} ${x + 150},${350} T${x + 300},${330} V530 H${x} Z" fill="#6e8f6c" opacity=".55"/>
      <g fill="#3e5a44" opacity=".75">${[0, 1, 2].map((k) => `<ellipse cx="${x + 50 + k * 100}" cy="${300 + (k % 2) * 30}" rx="60" ry="34"/>`).join('')}</g>
      <g fill="none" stroke="#2a2016" stroke-width="8"><rect x="${x}" y="130" width="300" height="400"/><path d="M${x + 150},130 V530 M${x},300 H${x + 300}"/></g>
      <path d="M${x - 40},110 C${x - 10},300 ${x - 30},450 ${x - 10},560 L${x - 70},560 C${x - 80},420 ${x - 60},260 ${x - 80},110 Z" fill="url(#${p}drape)"/>
      <path d="M${x + 340},110 C${x + 310},300 ${x + 330},450 ${x + 310},560 L${x + 370},560 C${x + 380},420 ${x + 360},260 ${x + 380},110 Z" fill="url(#${p}drape)"/></g>`;
  }
  let zig = '';
  for (let x = -400; x < 2000; x += 40) zig += `<path d="M${x},88 L${x + 20},70 L${x + 40},88" />`;
  return wrap('inst-art-cabinet', `<defs>${shared(p, { strength: 0.32 })}
    <linearGradient id="${p}wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4630"/><stop offset=".6" stop-color="#3a2c1d"/><stop offset="1" stop-color="#1a130c"/></linearGradient>
    <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb4bd"/><stop offset="1" stop-color="#e8d3b0"/></linearGradient>
    <linearGradient id="${p}drape" x1="0" x2="1"><stop offset="0" stop-color="#3e5a44"/><stop offset=".4" stop-color="#20362a"/><stop offset=".7" stop-color="#365240"/><stop offset="1" stop-color="#18291f"/></linearGradient>
    <radialGradient id="${p}tab" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#7a4528"/><stop offset=".6" stop-color="#4a2814"/><stop offset="1" stop-color="#2a150a"/></radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#${p}wall)"/>
  <rect x="0" y="40" width="1600" height="56" fill="#2a2016"/><g stroke="#c49a4c" stroke-width="2.5" fill="none" opacity=".6">${zig}</g><rect x="0" y="94" width="1600" height="3" fill="#c49a4c" opacity=".6"/>
  ${windows}
  <rect x="0" y="560" width="1600" height="340" fill="#1d1710"/><rect x="0" y="560" width="1600" height="4" fill="#8a6a2c" opacity=".5"/>
  <path d="M800,0 V120" stroke="#8a6a2c" stroke-width="3"/>
  <g><rect x="700" y="120" width="200" height="20" fill="#c49a4c"/><rect x="730" y="140" width="140" height="26" fill="#e6cb8b"/><rect x="760" y="166" width="80" height="22" fill="#c49a4c"/><path d="M780,188 H820 L800,208 Z" fill="#8a6a2c"/><ellipse cx="800" cy="170" rx="260" ry="90" fill="url(#${p}glow)" opacity=".45"/></g>
  ${back}
  <ellipse cx="${cx}" cy="${cy + 18}" rx="${rx}" ry="${ry}" fill="#140b05"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${p}tab)"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${rx - 40}" ry="${ry - 20}" fill="none" stroke="#c49a4c" stroke-width="2" opacity=".45"/>
  <ellipse cx="${cx}" cy="${cy - 10}" rx="${rx * 0.62}" ry="${ry * 0.5}" fill="url(#${p}glow)" opacity=".35"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.5}" ry="${ry * 0.34}" fill="none" stroke="#c49a4c" stroke-width="1.5" opacity=".35"/>
  ${sunburst(cx, cy, 120, 16, '#c49a4c', 0.22, 0, Math.PI * 2)}
  ${folders}
  ${[[700, 690], [900, 700], [800, 745]].map(([x, y]) => `<rect x="${x - 9}" y="${y - 40}" width="18" height="40" rx="7" fill="#9fc7c4" opacity=".45"/><ellipse cx="${x}" cy="${y}" rx="12" ry="4" fill="#5fb0ad" opacity=".5"/>`).join('')}
  ${front}
  ${finish(p)}`, 'xMinYMid', -260);
}

// ---------------------------------------------------------------- the Senate chamber (horseshoe)
export const PARTY_COLOURS = { gov: '#e6cb8b', opp: '#5fb0ad', left: '#a9c09a', other: '#b29bd0' };
/** Seat positions on the horseshoe (pure geometry), in order around the arc. */
export function horseshoeSeats(total = 76) {
  const rows = 4, cx = 800, cy = 430;
  const radii = Array.from({ length: rows }, (_, i) => ({ rx: 262 + i * 80, ry: 136 + i * 50 }));
  const lens = radii.map((r) => r.rx + r.ry);
  const sum = lens.reduce((a, b) => a + b, 0);
  const counts = lens.map((l) => Math.round((l / sum) * total));
  counts[rows - 1] += total - counts.reduce((a, b) => a + b, 0);
  const out = [];
  radii.forEach((r, ri) => {
    const n = counts[ri];
    for (let k = 0; k < n; k++) {
      const a = Math.PI * (1.08 - 1.16 * ((k + 0.5) / n)); // from the left end, through the near curve, to the right end
      out.push({ x: cx + Math.cos(a) * r.rx, y: cy + Math.sin(a) * r.ry, row: ri, a });
    }
  });
  return out.sort((p1, p2) => p2.a - p1.a);
}
export function chamber(senate) {
  const p = `ip${++uid}`;
  const cx = 800, cy = 430;
  let benches = '';
  for (let i = 3; i >= 0; i--) {
    const rx = 262 + i * 80, ry = 136 + i * 50;
    const a0 = Math.PI * 1.1, a1 = -Math.PI * 0.1;
    const x0 = cx + Math.cos(a0) * rx, y0 = cy - Math.sin(a0) * ry * -1;
    const pt = (a, k = 1) => `${f(cx + Math.cos(a) * rx * k)},${f(cy + Math.sin(a) * ry * k)}`;
    void x0; void y0;
    benches += `<path d="M${pt(Math.PI * 1.1)} A${rx},${ry} 0 1 0 ${pt(a1)}" fill="none" stroke="url(#${p}leather)" stroke-width="40" stroke-linecap="round"/>`;
    benches += `<path d="M${pt(Math.PI * 1.1, 0.94)} A${f(rx * 0.94)},${f(ry * 0.94)} 0 1 0 ${pt(a1, 0.94)}" fill="none" stroke="#4a2a16" stroke-width="12" stroke-linecap="round"/>`;
    benches += `<path d="M${pt(Math.PI * 1.1, 0.925)} A${f(rx * 0.925)},${f(ry * 0.925)} 0 1 0 ${pt(a1, 0.925)}" fill="none" stroke="#e6cb8b" stroke-width="1.5" opacity=".35"/>`;
  }
  let seats = '';
  const tot = senate ? (senate.gov || 0) + (senate.opp || 0) + (senate.left || 0) + (senate.other || 0) : 0;
  if (tot > 0) {
    const pos = horseshoeSeats(tot);
    const order = [['gov', senate.gov || 0], ['left', senate.left || 0], ['other', senate.other || 0], ['opp', senate.opp || 0]];
    let k = 0;
    for (const [party, n] of order) for (let j = 0; j < n; j++, k++) {
      const s = pos[k]; if (!s) continue;
      const rr = 9 + s.row * 1.4;
      seats += `<g class="inst-seat inst-seat-${party}" style="--d:${(k * 0.018).toFixed(3)}s"><circle cx="${f(s.x)}" cy="${f(s.y)}" r="${f(rr + 5)}" fill="${PARTY_COLOURS[party]}" opacity=".18"/><circle cx="${f(s.x)}" cy="${f(s.y)}" r="${f(rr)}" fill="${PARTY_COLOURS[party]}" stroke="#1a0c06" stroke-width="2"/><circle cx="${f(s.x - rr * 0.35)}" cy="${f(s.y - rr * 0.35)}" r="${f(rr * 0.32)}" fill="#fff" opacity=".45"/></g>`;
    }
  }
  let beams = '';
  for (let i = 0; i < 4; i++) beams += `<polygon points="${120 + i * 150},0 ${210 + i * 150},0 ${760 + i * 190},900 ${560 + i * 190},900" fill="#f6e8c2" opacity="${(0.05 - i * 0.008).toFixed(3)}"/>`;
  let panels = '';
  for (let x = -380; x < 2000; x += 100) panels += `<rect x="${x}" y="120" width="76" height="230" fill="none" stroke="#e39461" stroke-opacity=".14" stroke-width="2"/>`;
  return wrap('inst-art-parliament', `<defs>${shared(p, { strength: 0.3 })}
    <linearGradient id="${p}wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a2414"/><stop offset=".5" stop-color="#3a160b"/><stop offset="1" stop-color="#1c0a05"/></linearGradient>
    <linearGradient id="${p}leather" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d0704a"/><stop offset=".4" stop-color="#a3432a"/><stop offset="1" stop-color="#5e2112"/></linearGradient>
    <radialGradient id="${p}floor" cx="45%" cy="40%" r="70%"><stop offset="0" stop-color="#7e3420"/><stop offset="1" stop-color="#2e1009"/></radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#${p}wall)"/>
  ${panels}
  <rect x="0" y="40" width="1600" height="40" fill="#2a1009"/><rect x="0" y="78" width="1600" height="3" fill="#c49a4c" opacity=".55"/>
  <rect x="0" y="350" width="1600" height="550" fill="#22100a"/>
  <ellipse cx="${cx}" cy="${cy + 40}" rx="760" ry="420" fill="url(#${p}floor)"/>
  <g><rect x="740" y="150" width="120" height="170" rx="10" fill="#3a1d10"/><rect x="752" y="168" width="96" height="140" rx="8" fill="#8e3d1d"/><rect x="752" y="168" width="14" height="140" rx="6" fill="#e39461" opacity=".35"/>
    ${sunburst(800, 150, 150, 26, '#c49a4c', 0.55)}
    <rect x="700" y="316" width="200" height="16" fill="#4a2a16"/><rect x="700" y="316" width="200" height="3" fill="#e6cb8b" opacity=".5"/></g>
  <g><polygon points="690,380 910,380 940,470 660,470" fill="#5c3720"/><polygon points="690,380 910,380 914,392 686,392" fill="#e6cb8b" opacity=".25"/>
    <rect x="730" y="400" width="44" height="26" fill="#13243a"/><rect x="826" y="400" width="44" height="26" fill="#13243a"/><rect x="730" y="400" width="44" height="5" fill="#c49a4c"/><rect x="826" y="400" width="44" height="5" fill="#c49a4c"/>
    <rect x="770" y="440" width="60" height="10" fill="#ebdfc3" opacity=".8"/></g>
  ${benches}
  ${seats}
  ${beams}
  ${finish(p)}`, 'xMinYMid', -290);
}

// ---------------------------------------------------------------- press room
export function pressRoom() {
  const p = `ir${++uid}`;
  const r = rng(41);
  let folds = '';
  for (let x = 0; x < 1600; x += 46) folds += `<rect x="${x}" y="60" width="46" height="700" fill="url(#${p}fold)"/>`;
  let crowd = '';
  for (let i = 0; i < 13; i++) {
    const x = 40 + i * 125 + r() * 40, y = 800 + r() * 40, s = 0.9 + r() * 0.4;
    crowd += `<g fill="#05090f"><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(38 * s)}" ry="${f(44 * s)}"/><path d="M${f(x - 90 * s)},900 Q${f(x - 80 * s)},${f(y + 40 * s)} ${f(x)},${f(y + 36 * s)} Q${f(x + 80 * s)},${f(y + 40 * s)} ${f(x + 90 * s)},900 Z"/></g>`;
    if (i % 2 === 0) crowd += `<g><rect x="${f(x - 30 * s)}" y="${f(y - 100 * s)}" width="${f(70 * s)}" height="${f(48 * s)}" rx="${f(6 * s)}" fill="#0b1119"/><circle cx="${f(x + 5 * s)}" cy="${f(y - 76 * s)}" r="${f(17 * s)}" fill="#13243a" stroke="#c49a4c" stroke-width="${f(2 * s)}"/><circle cx="${f(x)}" cy="${f(y - 81 * s)}" r="${f(5 * s)}" fill="#5fb0ad" opacity=".6"/></g>`;
  }
  let flashes = '';
  for (let i = 0; i < 9; i++) { const x = 80 + r() * 1440, y = 690 + r() * 120; flashes += `<circle class="inst-flash" style="--d:${(r() * 2.4).toFixed(2)}s" cx="${f(x)}" cy="${f(y)}" r="${f(110 + r() * 80)}" fill="url(#${p}flash)"/>`; }
  const mics = [[-44, '#0d1a2a'], [-16, '#8e3d1d'], [14, '#0b3f4a'], [42, '#1a1d24']].map(([dx, c], i) => `<path d="M${560 + dx * 0.4},470 Q${560 + dx * 0.7},${420 - i * 4} ${560 + dx},${398 - (i % 2) * 14}" stroke="#2a2a2a" stroke-width="4" fill="none"/><ellipse cx="${560 + dx}" cy="${392 - (i % 2) * 14}" rx="11" ry="15" fill="${c}"/><ellipse cx="${556 + dx}" cy="${386 - (i % 2) * 14}" rx="4" ry="6" fill="#fff" opacity=".18"/>`).join('');
  return wrap('inst-art-press', `<defs>${shared(p, { strength: 0.22 })}
    <linearGradient id="${p}fold" x1="0" x2="1"><stop offset="0" stop-color="#1b304b"/><stop offset=".45" stop-color="#13243a"/><stop offset="1" stop-color="#08111d"/></linearGradient>
    <linearGradient id="${p}curtainShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
    <linearGradient id="${p}lect" x1="0" x2="1"><stop offset="0" stop-color="#7a4d2e"/><stop offset=".45" stop-color="#4b2e1b"/><stop offset="1" stop-color="#22140b"/></linearGradient>
    <linearGradient id="${p}spot" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e8c2" stop-opacity=".32"/><stop offset="1" stop-color="#f6e8c2" stop-opacity="0"/></linearGradient>
    <radialGradient id="${p}flash"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".18" stop-color="#f6e8c2" stop-opacity=".55"/><stop offset="1" stop-color="#f6e8c2" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1600" height="900" fill="#08111d"/>
  ${folds}
  <rect x="0" y="60" width="1600" height="700" fill="url(#${p}curtainShade)"/>
  <rect x="0" y="40" width="1600" height="40" fill="#0d1a2a"/><g fill="#c49a4c" opacity=".7">${Array.from({ length: 80 }, (_, i) => `<rect x="${i * 20 + 4}" y="80" width="10" height="${i % 2 ? 14 : 22}"/>`).join('')}</g>
  <g transform="translate(560 290)"><circle r="150" fill="#0d1a2a" stroke="#c49a4c" stroke-width="3" opacity=".9"/><circle r="128" fill="none" stroke="#e6cb8b" stroke-width="1.5" opacity=".6"/>
    ${sunburst(0, 40, 112, 24, '#c49a4c', 0.75)}<path d="M-112,40 H112" stroke="#c49a4c" stroke-width="3"/><path d="M-60,72 H60 M-36,96 H36" stroke="#c49a4c" stroke-width="3" opacity=".6"/><circle cx="0" cy="-76" r="10" fill="#e6cb8b"/><path d="M0,-100 L6,-86 L0,-72 L-6,-86 Z" fill="#e6cb8b"/></g>
  <polygon points="0,0 360,0 760,820 420,820" fill="url(#${p}spot)"/>
  <rect x="0" y="760" width="1600" height="140" fill="#0a0f16"/><rect x="300" y="746" width="560" height="24" fill="#1b1209"/><rect x="300" y="746" width="560" height="3" fill="#c49a4c" opacity=".5"/>
  <polygon points="470,480 650,480 668,760 452,760" fill="url(#${p}lect)"/><polygon points="458,462 662,462 650,488 470,488" fill="#5c3720"/><polygon points="458,462 662,462 660,468 460,468" fill="#e6cb8b" opacity=".4"/>
  <g transform="translate(560 600)">${sunburst(0, 40, 80, 14, '#c49a4c', 0.8)}<path d="M-80,40 H80" stroke="#c49a4c" stroke-width="3"/></g>
  ${mics}
  ${crowd}
  ${flashes}
  ${finish(p)}`, 'xMinYMid', -170);
}

// ---------------------------------------------------------------- emergency briefing room
/** series: up to 8 arrays of recent values (the simulation's own history) drawn on the screens. */
export function briefingRoom(series = []) {
  const p = `ie${++uid}`;
  let screens = '';
  for (let i = 0; i < 8; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 380 + col * 214, y = 130 + row * 178, w = 196, hh = 160;
    const s = series[i] || [];
    let line = '';
    if (s.length > 1) {
      const lo = Math.min(...s), hi = Math.max(...s), span = hi - lo || 1;
      line = s.map((v, k) => `${f(x + 14 + (k / (s.length - 1)) * (w - 28))},${f(y + hh - 22 - ((v - lo) / span) * (hh - 50))}`).join(' ');
    }
    const c = i % 3 === 0 ? '#e39461' : '#5fb0ad';
    screens += `<g><rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="6" fill="#0b2129" stroke="#1b304b" stroke-width="6"/>
      <rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${hh - 8}" rx="4" fill="url(#${p}scr)"/>
      ${[1, 2, 3].map((k) => `<line x1="${x + 10}" y1="${y + k * 40}" x2="${x + w - 10}" y2="${y + k * 40}" stroke="#5fb0ad" stroke-opacity=".12"/>`).join('')}
      ${line ? `<polyline class="inst-trace" pathLength="100" points="${line}" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round" style="--d:${(i * 0.12).toFixed(2)}s"/>` : ''}
      <rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${hh - 8}" rx="4" fill="url(#${p}scan)" opacity=".5"/></g>`;
  }
  return wrap('inst-art-emergency', `<defs>${shared(p, { warm: '#e39461', strength: 0.22 })}
    <linearGradient id="${p}wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1a2a"/><stop offset="1" stop-color="#05090f"/></linearGradient>
    <radialGradient id="${p}scr" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#114a55"/><stop offset="1" stop-color="#06181e"/></radialGradient>
    <pattern id="${p}scanp" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="2" fill="#000" opacity=".35"/></pattern>
    <linearGradient id="${p}scan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fb0ad" stop-opacity=".12"/><stop offset="1" stop-color="#5fb0ad" stop-opacity="0"/></linearGradient>
    <radialGradient id="${p}alarm"><stop offset="0" stop-color="#e39461" stop-opacity=".9"/><stop offset=".3" stop-color="#c0602f" stop-opacity=".4"/><stop offset="1" stop-color="#c0602f" stop-opacity="0"/></radialGradient>
    <linearGradient id="${p}tbl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b304b"/><stop offset="1" stop-color="#05090f"/></linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#${p}wall)"/>
  <rect x="350" y="100" width="900" height="400" fill="#08111d" stroke="#2a3d52" stroke-width="3"/>
  <path d="${steppedPath(350, 70, 900, 40, 10)}" fill="#13243a" stroke="#c49a4c" stroke-opacity=".5" stroke-width="2"/>
  ${screens}
  <ellipse cx="800" cy="560" rx="620" ry="90" fill="#5fb0ad" opacity=".07" filter="url(#${p}soft)"/>
  <g class="inst-alarm"><circle cx="180" cy="130" r="300" fill="url(#${p}alarm)"/></g>
  <circle cx="180" cy="130" r="22" fill="#e39461"/><circle cx="174" cy="124" r="8" fill="#fff" opacity=".6"/><rect x="168" y="150" width="24" height="16" fill="#1b304b"/>
  <rect x="0" y="600" width="1600" height="300" fill="#060b12"/>
  ${[260, 470, 1130, 1340].map((x, i) => chair(x, 690 + (i % 2) * 10, 0.9, '#0b1119', '#2a3d52')).join('')}
  <polygon points="180,700 1420,700 1600,900 0,900" fill="url(#${p}tbl)"/><polygon points="180,700 1420,700 1432,712 168,712" fill="#5fb0ad" opacity=".25"/>
  <polygon points="640,760 900,756 920,826 620,832" fill="#d4b48a"/><polygon points="640,760 900,756 902,766 642,770" fill="#c0602f"/>
  <polygon points="980,780 1150,776 1166,830 970,834" fill="#ebdfc3" opacity=".8"/>
  <polygon points="420,786 560,782 566,822 410,826" fill="#ebdfc3" opacity=".6"/>
  ${finish(p)}`, 'xMidYMid');
}

export function sceneArt(kind, data = {}) {
  switch (kind) {
    case 'rba': return boardroom();
    case 'treasury': return treasury();
    case 'cabinet': return cabinet();
    case 'parliament': return chamber(data.senate || null);
    case 'press': return pressRoom();
    case 'emergency': return briefingRoom(data.series || []);
    default: return '';
  }
}
