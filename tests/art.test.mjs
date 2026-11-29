// Art Pack 02 sheet pipeline: manifest layout versus registry, stage-to-cell mapping, placement, and
// the delivery checks on synthetic sheets (so the checks are proven to catch bad deliveries).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASSETS } from '../src/assets/manifest.js';
import { SPRITES } from '../src/assets/sprites.js';
import { sheetCells, structureRow, cellRect, placement, expectedLayout, checkSheetMeta, analyseSheet, MASTER_PER_MPX, STRUCTURE_COLUMNS, PAD_COLUMNS } from '../src/assets/sheets.js';

const BY_ID = Object.fromEntries(ASSETS.map((a) => [a.id, a]));
const houses = SPRITES['bld.residential.houses'];
const sheetMeta = BY_ID['sprite.bld.houses'], padMeta = BY_ID['sprite.bld.houses.pad'];

test('the houses sample is declared exactly as ART_PACK_02 section 5.1 specifies', () => {
  assert.equal(houses.art, 'sprite.bld.houses');
  assert.equal(houses.pad, 'sprite.bld.houses.pad');
  assert.deepEqual(expectedLayout(houses), { box: [82, 53], cell: [90, 61], anchor: [45, 52] });
  assert.deepEqual([sheetMeta.w, sheetMeta.h, padMeta.w, padMeta.h], [450, 183, 450, 61]);
  assert.deepEqual(checkSheetMeta(sheetMeta, houses), []);
  assert.deepEqual(checkSheetMeta(padMeta, houses), []);
  assert.deepEqual(sheetMeta.sheet.columns, STRUCTURE_COLUMNS);
  assert.deepEqual(padMeta.sheet.columns, PAD_COLUMNS);
  assert.ok(sheetMeta.awaited && padMeta.awaited, 'awaited until the artist delivers');
  // only this one family is integrated: no other sprite sheet is declared yet
  assert.deepEqual(ASSETS.filter((a) => a.kind === 'sprite').map((a) => a.id), ['sprite.bld.houses', 'sprite.bld.houses.pad']);
});

test('a wrong manifest record is caught', () => {
  assert.match(checkSheetMeta({ ...sheetMeta, sheet: { ...sheetMeta.sheet, anchor: [45, 40] } }, houses).join(), /anchor/);
  assert.match(checkSheetMeta({ ...sheetMeta, w: 440 }, houses).join(), /not 5×3 cells/);
});

test('engine stages map to the structure and pad columns of section 3.6', () => {
  const S = (n) => STRUCTURE_COLUMNS.indexOf(n), P = (n) => PAD_COLUMNS.indexOf(n);
  assert.deepEqual(sheetCells({ stage: 'undeveloped' }), { pad: null, structure: null, next: null });
  assert.deepEqual(sheetCells({ stage: 'planned' }), { pad: P('planned'), structure: null, next: null });
  assert.deepEqual(sheetCells({ stage: 'foundations' }), { pad: P('foundations'), structure: null, next: null });
  assert.deepEqual(sheetCells({ stage: 'construction', progress: 0.3 }), { pad: P('construction'), structure: S('construction'), next: null });
  assert.deepEqual(sheetCells({ stage: 'complete' }), { pad: P('finished'), structure: S('complete'), next: null });
  assert.equal(sheetCells({ stage: 'complete', idle: true }).structure, S('weak'));
  assert.equal(sheetCells({ stage: 'complete', ageing: true }).structure, S('weak'));
  assert.deepEqual(sheetCells({ stage: 'expanded', idle: true }), { pad: P('finishedExpanded'), structure: S('weakExpanded'), next: null });
  assert.equal(sheetCells({ stage: 'expanding', progress: 0.5 }).next, null, 'no cross-fade before 70%');
  const late = sheetCells({ stage: 'expanding', progress: 0.95 });
  assert.equal(late.structure, S('complete')); assert.equal(late.next.col, S('expanded')); assert.ok(late.next.alpha > 0.8);
  // variants share row 0's construction cell
  assert.equal(structureRow(sheetMeta, 0, 2), 0);
  assert.equal(structureRow(sheetMeta, 1, 2), 2);
  assert.equal(structureRow(sheetMeta, 1, 9), 2, 'clamped to the rows that exist');
});

test('placement puts the anchor pixel on the site and the box where the placeholder box is', () => {
  const pl = placement(sheetMeta, houses);
  assert.equal(pl.k, MASTER_PER_MPX);
  assert.ok(Math.abs(pl.ox - 45 / 2.42) < 1e-9 && Math.abs(pl.oy - 52 / 2.42) < 1e-9);
  // the box (cell minus padding) spans the registry size within a pixel's rounding
  const boxW = (90 - 8) / pl.k, boxH = (61 - 8) / pl.k;
  assert.ok(Math.abs(boxW - houses.size[0]) < 0.25 && Math.abs(boxH - houses.size[1]) < 0.25);
  const left = pl.ox - 4 / pl.k, top = pl.oy - 4 / pl.k;   // anchor to box left/top, in mpx
  assert.ok(Math.abs(left - houses.size[0] * houses.anchor[0]) < 0.4, `left ${left}`);
  assert.ok(Math.abs(top - houses.size[1] * houses.anchor[1]) < 0.4, `top ${top}`);
  assert.deepEqual(cellRect(sheetMeta, 3, 2), { sx: 270, sy: 122, sw: 90, sh: 61 });
});

// ---------------------------------------------------------------- synthetic sheets
/** A sheet of little lit-from-the-left houses: cream front, darker side to the right, standing on the anchor. */
function synthSheet(meta, { mirror = false, lift = 0, leak = false, s0Row1 = false, sideDark = 0.6, emptyCell = null } = {}) {
  const { w, h } = meta, d = new Uint8ClampedArray(w * h * 4);
  const put = (x, y, rgb) => { const i = (y * w + x) * 4; d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255; };
  const [cw, ch] = meta.sheet.cell, [ax, ay] = meta.sheet.anchor;
  for (let row = 0; row < meta.sheet.rows; row++) for (let col = 0; col < meta.sheet.cols; col++) {
    if (col === 0 && row > 0 && !s0Row1) continue;
    if (emptyCell && emptyCell[0] === col && emptyCell[1] === row) continue;
    const ox = col * cw, oy = row * ch, H = col === 0 ? 14 : col === 2 || col === 4 ? 30 : 22;
    for (let k = 0; k < 4; k++) {                       // four houses with a gap between them
      const x0 = ax - 36 + k * 18;
      for (let y = ay - H - lift; y <= ay + 2 - lift; y++) for (let x = x0; x < x0 + 14; x++) {
        const side = x >= x0 + 10;
        const base = col >= 3 ? [200, 190, 170] : [236, 223, 194];
        const rgb = side ? base.map((v) => Math.round(v * sideDark)) : base;
        const xx = mirror ? (2 * ax - x) : x;
        put(ox + xx, oy + y, rgb);
      }
    }
    if (leak) put(ox + 1, oy + 1, [255, 0, 0]);
  }
  return d;
}

test('a well-formed synthetic sheet passes every hard check', () => {
  const r = analyseSheet(synthSheet(sheetMeta), sheetMeta.w, sheetMeta.h, sheetMeta, { kind: 'structure', lowRise: true });
  assert.deepEqual(r.errors, []);
  assert.ok(r.lightScore > 0.5, `light score ${r.lightScore}`);
});

test('the checks reject light from the right, a floating object, padding leaks, missing and stray cells', () => {
  const run = (o) => analyseSheet(synthSheet(sheetMeta, o), sheetMeta.w, sheetMeta.h, sheetMeta, { kind: 'structure', lowRise: true });
  const mirror = run({ mirror: true });
  assert.ok(mirror.errors.some((e) => /upper left/.test(e)), 'mirrored');
  assert.ok(mirror.lightScore < -0.5);
  assert.ok(run({ lift: 6 }).errors.some((e) => /float/.test(e)), 'lifted 6 px');
  assert.ok(run({ leak: true }).errors.some((e) => /padding/.test(e)), 'padding leak');
  assert.ok(run({ s0Row1: true }).errors.some((e) => /fully transparent/.test(e)), 'S0 in row 1');
  assert.ok(run({ emptyCell: [2, 1] }).errors.some((e) => /S2 row 1: cell is empty/.test(e)), 'missing S2');
  const wrongSize = analyseSheet(new Uint8ClampedArray(400 * 183 * 4), 400, 183, sheetMeta, { kind: 'structure' });
  assert.ok(wrongSize.errors.some((e) => /expected 450×183/.test(e)));
});

test('judgement calls are warnings, not errors (stage room, idle darkening)', () => {
  const r = analyseSheet(synthSheet(sheetMeta), sheetMeta.w, sheetMeta.h, sheetMeta, { kind: 'structure', lowRise: true });
  assert.ok(!r.warnings.some((w) => /box width|not darker/.test(w)), 'S1 leaves room (83%) and S3 is darker');
  const flat = analyseSheet(synthSheet(sheetMeta, { sideDark: 1 }), sheetMeta.w, sheetMeta.h, sheetMeta, { kind: 'structure', lowRise: true });
  assert.ok(flat.ok, 'no shading at all is not an error...');
  assert.ok(flat.warnings.some((w) => /check by eye/.test(w)), '...but asks for a check by eye');
});
