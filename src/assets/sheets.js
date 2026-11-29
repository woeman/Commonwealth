// Sprite sheets (Art Pack 02): layout, stage-to-cell mapping, placement and delivery checks.
// Pure and DOM-free, so the renderer, the calibration harness and the Node tests share one copy.
//
// docs/ART_PACK_02.md fixes the format: a building is a STRUCTURE sheet (columns S0..S4, one row per
// variant) and a PAD sheet (columns P0..P4, one row) with identical cells. Every cell is the box
// (registry size x 2.42 master px per mpx, rounded) plus 4 px of alpha-0 padding; the anchor is the
// ground contact point in cell px and is the same in every cell, so stages swap without a jump.
//
//   sheetCells(state)                      which structure and pad cells an engine state draws
//   cellRect(meta, col, row)               source rectangle in the sheet image
//   placement(meta, def)                   where a cell lands, in mpx relative to the site anchor
//   checkSheetMeta(meta, def)              manifest record versus the registry entry (sizes, anchor)
//   analyseSheet(rgba, w, h, meta, opts)   pixel checks of the delivery checklist (section 11)

/** Master px per mpx of the living-v1 painting (ART_PACK_02 section 3.2). */
export const MASTER_PER_MPX = 2.42;
export const STRUCTURE_COLUMNS = ['construction', 'complete', 'expanded', 'weak', 'weakExpanded'];
export const PAD_COLUMNS = ['planned', 'foundations', 'construction', 'finished', 'finishedExpanded'];

const smooth = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

/**
 * Cells for a site state (section 3.6). Returns { pad, structure, next } where each is a column index
 * (or null) and `next` is { col, alpha } when a cross-fade to the expanded structure is under way.
 *   state: { stage, progress, idle, ageing, variant }
 */
export function sheetCells(state = {}) {
  const weak = !!(state.idle || state.ageing);
  const S = (name) => STRUCTURE_COLUMNS.indexOf(name), Pd = (name) => PAD_COLUMNS.indexOf(name);
  switch (state.stage) {
    case 'planned': return { pad: Pd('planned'), structure: null, next: null };
    case 'foundations': return { pad: Pd('foundations'), structure: null, next: null };
    case 'construction': return { pad: Pd('construction'), structure: S('construction'), next: null };
    case 'complete': return { pad: Pd('finished'), structure: S(weak ? 'weak' : 'complete'), next: null };
    case 'expanding': {
      const a = smooth(0.7, 1, state.progress || 0);
      return { pad: Pd('finished'), structure: S('complete'), next: a > 0 ? { col: S('expanded'), alpha: a } : null };
    }
    case 'expanded': return { pad: Pd('finishedExpanded'), structure: S(weak ? 'weakExpanded' : 'expanded'), next: null };
    default: return { pad: null, structure: null, next: null };
  }
}

/** Structure row for a variant and column: rows 1+ leave S0 empty and share row 0's construction cell. */
export function structureRow(meta, col, variant = 0) {
  const rows = meta.sheet.rows || 1;
  const v = Math.max(0, Math.min(rows - 1, variant | 0));
  return col === 0 ? 0 : v;
}

export function cellRect(meta, col, row = 0) {
  const [cw, ch] = meta.sheet.cell;
  return { sx: col * cw, sy: row * ch, sw: cw, sh: ch };
}

/**
 * Where a cell is drawn, in mpx relative to the site's ground anchor, at registry scale `scale`.
 * k = cell px per mpx; the anchor pixel lands exactly on the site position.
 */
export function placement(meta, def, scale = def?.scale || 1) {
  const k = MASTER_PER_MPX / scale;
  const [cw, ch] = meta.sheet.cell, [ax, ay] = meta.sheet.anchor;
  return { ox: ax / k, oy: ay / k, w: cw / k, h: ch / k, k };
}

/** Box and anchor the registry implies for a sprite (section 3.2). */
export function expectedLayout(def, pad = 4) {
  const box = [Math.round(def.size[0] * MASTER_PER_MPX), Math.round(def.size[1] * MASTER_PER_MPX)];
  return { box, cell: [box[0] + 2 * pad, box[1] + 2 * pad], anchor: [Math.round(def.anchor[0] * box[0]) + pad, Math.round(def.anchor[1] * box[1]) + pad] };
}

/** Manifest record versus registry: returns a list of problems (empty when consistent). */
export function checkSheetMeta(meta, def) {
  const out = [];
  const sh = meta?.sheet;
  if (!sh) return ['manifest record has no sheet layout'];
  const pad = sh.pad ?? 4;
  const exp = expectedLayout(def, pad);
  if (sh.cell[0] !== exp.cell[0] || sh.cell[1] !== exp.cell[1]) out.push(`cell ${sh.cell.join('×')} but the registry size implies ${exp.cell.join('×')}`);
  if (Math.abs(sh.anchor[0] - exp.anchor[0]) > 1 || Math.abs(sh.anchor[1] - exp.anchor[1]) > 1) out.push(`anchor (${sh.anchor.join(', ')}) but the registry anchor implies (${exp.anchor.join(', ')})`);
  if (meta.w !== sh.cols * sh.cell[0] || meta.h !== sh.rows * sh.cell[1]) out.push(`image ${meta.w}×${meta.h} is not ${sh.cols}×${sh.rows} cells of ${sh.cell.join('×')}`);
  return out;
}

// ------------------------------------------------------------------ pixel checks
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Statistics of one cell: opaque bounds, luminance by half, padding leaks. */
export function cellStats(rgba, w, meta, col, row, alphaMin = 32) {
  const { sx, sy, sw, sh } = cellRect(meta, col, row);
  const pad = meta.sheet.pad ?? 4;
  let n = 0, x0 = sw, y0 = sh, x1 = -1, y1 = -1, padLeak = 0, nonZeroTransparent = 0;
  const halves = { left: [0, 0], right: [0, 0], top: [0, 0], bottom: [0, 0] };
  let lumSum = 0;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const i = ((sy + y) * w + sx + x) * 4, a = rgba[i + 3];
    if (a > 0 && (x < pad || y < pad || x >= sw - pad || y >= sh - pad)) padLeak++;
    if (a === 0 && (rgba[i] || rgba[i + 1] || rgba[i + 2])) nonZeroTransparent++;
    if (a < alphaMin) continue;
    n++;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    const L = lum(rgba[i], rgba[i + 1], rgba[i + 2]);
    lumSum += L;
  }
  if (!n) return { empty: true, padLeak, n: 0 };
  // halves of the object's own bounds, so a small object is compared with itself
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = ((sy + y) * w + sx + x) * 4;
    if (rgba[i + 3] < alphaMin) continue;
    const L = lum(rgba[i], rgba[i + 1], rgba[i + 2]);
    const hx = x < mx ? halves.left : halves.right, hy = y < my ? halves.top : halves.bottom;
    hx[0] += L; hx[1]++; hy[0] += L; hy[1]++;
  }
  const mean = (h) => (h[1] ? h[0] / h[1] : 0);
  // Light direction from shading steps: scanning left to right, a step from a brighter to a darker
  // pixel of the SAME material (same chromaticity) is a lit face turning into shade. With light from
  // the left these outnumber dark-to-bright steps. Comparing within a material keeps colour choices
  // (a navy roof beside a cream wall) from reading as light.
  let toShade = 0, toLight = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x < x1; x++) {
    const i = ((sy + y) * w + sx + x) * 4, j = i + 4;
    if (rgba[i + 3] < 200 || rgba[j + 3] < 200) continue;
    const s1 = rgba[i] + rgba[i + 1] + rgba[i + 2] + 1, s2 = rgba[j] + rgba[j + 1] + rgba[j + 2] + 1;
    if (Math.abs(rgba[i] / s1 - rgba[j] / s2) > 0.03 || Math.abs(rgba[i + 1] / s1 - rgba[j + 1] / s2) > 0.03) continue;
    const L1 = lum(rgba[i], rgba[i + 1], rgba[i + 2]), L2 = lum(rgba[j], rgba[j + 1], rgba[j + 2]);
    if (L1 > L2 * 1.12 + 2) toShade++; else if (L2 > L1 * 1.12 + 2) toLight++;
  }
  const steps = toShade + toLight;
  return {
    light: { toShade, toLight, score: steps ? (toShade - toLight) / steps : 0, steps },
    empty: false, n, padLeak, nonZeroTransparent, bounds: { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 },
    lum: lumSum / n, left: mean(halves.left), right: mean(halves.right), top: mean(halves.top), bottom: mean(halves.bottom),
  };
}

/**
 * Delivery checks for a structure or pad sheet. Errors break a rule of the delivery checklist;
 * warnings are judgement calls for the art review ("about 80% width", "about 60% height").
 *   opts: { kind: 'structure'|'pad', lowRise: bool }
 * Camera angle and brushwork cannot be measured from pixels: the calibration harness overlays a
 * 30-degree footprint ellipse and the anchor for a visual check.
 */
/** Shading-step score beyond which the light direction is clear (+ from the left, − from the right). */
export const LIGHT_CLEAR = 0.15;

export function analyseSheet(rgba, w, h, meta, opts = {}) {
  const errors = [], warnings = [], cells = [];
  const sh = meta.sheet;
  const kind = opts.kind || 'structure';
  if (w !== sh.cols * sh.cell[0] || h !== sh.rows * sh.cell[1]) errors.push(`image is ${w}×${h}, expected ${sh.cols * sh.cell[0]}×${sh.rows * sh.cell[1]}`);
  const [ax, ay] = sh.anchor, pad = sh.pad ?? 4;
  const boxW = sh.cell[0] - 2 * pad, boxH = sh.cell[1] - 2 * pad;
  for (let row = 0; row < sh.rows; row++) {
    for (let col = 0; col < sh.cols; col++) {
      const st = cellStats(rgba, w, meta, col, row);
      const name = `${kind === 'pad' ? 'P' : 'S'}${col} row ${row}`;
      cells.push({ row, col, ...st });
      if (st.padLeak) errors.push(`${name}: ${st.padLeak} non-transparent pixels in the 4 px padding`);
      if (st.nonZeroTransparent) warnings.push(`${name}: ${st.nonZeroTransparent} fully transparent pixels carry colour (check for halos on black and white)`);
      const mustBeEmpty = kind === 'structure' && col === 0 && row > 0;
      if (mustBeEmpty) { if (!st.empty) errors.push(`${name}: must be fully transparent (rows 1+ reuse row 0's construction cell)`); continue; }
      if (st.empty) { errors.push(`${name}: cell is empty`); continue; }
      const b = st.bounds;
      // anchor: the ground contact point sits inside the object's footprint, near its horizontal centre
      const cx = (b.x0 + b.x1) / 2;
      if (Math.abs(cx - ax) > boxW * 0.12) errors.push(`${name}: object centre x ${cx.toFixed(0)} is ${(cx - ax).toFixed(0)} px from the anchor x ${ax}`);
      if (b.y1 < ay - 1) errors.push(`${name}: object ends at y ${b.y1}, above the anchor's ground line y ${ay} (it would float)`);
      if (kind === 'structure') {
        // light from the upper left: lit faces turn into shade towards the right (see cellStats)
        const L = st.light;
        // a screen, not a proof: a cluster of buildings mixes both kinds of step (one house's shaded
        // side meets the next house's lit front), so only a clear reversal is an error
        if (L.steps < 12) warnings.push(`${name}: too few shading steps (${L.steps}) to measure the light direction; check by eye`);
        else if (L.score <= -LIGHT_CLEAR) errors.push(`${name}: shading runs dark-to-light left to right (score ${L.score.toFixed(2)}): light must come from the upper left`);
        else if (L.score < LIGHT_CLEAR) warnings.push(`${name}: light direction reads weakly (score ${L.score.toFixed(2)}); check by eye against the calibration crop`);
      }
    }
  }
  if (kind === 'structure') {
    const S = (col, row = 0) => cells.find((c) => c.row === row && c.col === col && !c.empty);
    for (let row = 0; row < sh.rows; row++) {
      const s0 = S(0, 0), s1 = S(1, row), s2 = S(2, row), s3 = S(3, row);
      if (s0 && s1 && row === 0) {
        const r = s0.bounds.h / s1.bounds.h;
        if (r < 0.4 || r > 0.85) warnings.push(`S0 row 0 is ${(r * 100).toFixed(0)}% of the complete height (about 60% asked)`);
      }
      if (s1 && opts.lowRise) {
        const r = s1.bounds.w / boxW;
        if (r > 0.88) warnings.push(`S1 row ${row} fills ${(r * 100).toFixed(0)}% of the box width; low-rise S1 should leave about 20% for S2`);
      } else if (s1 && !opts.lowRise) {
        const r = s1.bounds.h / boxH;
        if (r > 0.88) warnings.push(`S1 row ${row} fills ${(r * 100).toFixed(0)}% of the box height; high-rise S1 should stop at 80–85%`);
      }
      if (s1 && s2 && s2.n <= s1.n) warnings.push(`S2 row ${row} is not visibly larger than S1`);
      if (s1 && s3 && s3.lum > s1.lum * 0.97) warnings.push(`S3 row ${row} is not darker than S1 (idle or ageing cells are about 10% darker)`);
    }
  }
  const lit = cells.filter((c) => !c.empty && c.light?.steps);
  const lightScore = lit.length ? lit.reduce((a, c) => a + c.light.score, 0) / lit.length : 0;
  return { ok: errors.length === 0, errors, warnings, cells, lightScore };
}
