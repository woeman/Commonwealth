// Laboratory: the worlds two experiments build, side by side (v0.3, Through Time §11).
// Both pictures are reconstructed from each run's own history with the same fold the living map
// uses, so they are as reproducible as the runs. Still frames only: this is a comparison, not a show.
import { h } from '../dom.js';
import { loadImage } from '../../assets/registry.js';
import { timelineFor, frameAt, siteStates, compareFrames, summarise, FAMILIES } from '../../world/development.js';
import { activityFor } from '../../world/activity.js';
import { createWorldRenderer } from './world/renderer.js';
import { loadSpriteSheets } from './world/sheetLoader.js';
import { visualPrefs } from './world/quality.js';
import { IMG_W, IMG_H } from './hotspots.js';

const worldOf = (sim) => {
  const frame = frameAt(timelineFor(sim));
  return frame ? { frame, sites: siteStates(frame), act: activityFor(sim, frame.t) } : null;
};

/** A table of what each run built by the end (pure data; used by the Lab and tests). */
export function worldTable(sims) {
  const worlds = sims.map((s) => frameAt(timelineFor(s)));
  const first = frameAt(timelineFor(sims[0]), timelineFor(sims[0]).t0);
  const rows = Object.keys(FAMILIES).map((fam) => ({
    family: fam, label: FAMILIES[fam].label, unit: FAMILIES[fam].unit, funding: FAMILIES[fam].funding,
    runs: worlds.map((f) => {
      const c = compareFrames(first, f).find((r) => r.family === fam);
      const s = summarise(f)[fam];
      return { change: c.change, built: s.built, underway: s.underway, idle: s.idle, stalled: s.stalled };
    }),
  }));
  return { rows, from: first?.t, to: worlds.map((f) => f?.t) };
}

function paint(canvas, img, world, sheets) {
  const W = 560, H = Math.round(W * IMG_H / IMG_W), dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.aspectRatio = `${IMG_W} / ${IMG_H}`;
  const g = canvas.getContext('2d');
  if (!g) return;
  const S = W / IMG_W;
  g.setTransform(dpr * S, 0, 0, dpr * S, 0, 0);
  if (img) g.drawImage(img, 0, 0, IMG_W, IMG_H); else { g.fillStyle = '#2b5f73'; g.fillRect(0, 0, IMG_W, IMG_H); }
  const r = createWorldRenderer();
  try { if (img) r.setPainting(img); } catch { /* optional */ }
  r.setSheets(sheets);
  r.setState(world, { snap: true });
  const prefs = { ...visualPrefs({ visual: { quality: 'static' } }), still: true, density: 0.6 };
  // sprites drawn larger than life would mislead at thumbnail size: keep the true scale
  r.draw(g, 14.5, -1, { prefs, ov: { activity: false, development: true }, scale: S, dpr, vis: null });
}

/** Side-by-side worlds for two Lab runs. names[i] labels each picture. */
export function worldCompareView(sims, names) {
  const pair = sims.slice(0, 2);
  const tbl = worldTable(pair);
  const canv = pair.map(() => h('canvas', { class: 'wc-canvas', role: 'img' }));
  pair.forEach((s, k) => canv[k].setAttribute('aria-label', `The economy at the end of “${names[k]}”, reconstructed from the run's own history.`));
  Promise.all([loadImage('map.livingEconomy'), loadSpriteSheets().catch(() => ({}))]).then(([img, sheets]) => pair.forEach((s, k) => { const w = worldOf(s); if (w) paint(canv[k], img, w, sheets); })).catch(() => {});
  const pct = (v) => (Number.isFinite(v) ? (v >= 0 ? '+' : '') + v.toFixed(1) + '%' : '—');
  return h('div', { class: 'wc' },
    h('div', { class: 'wc-pair' }, pair.map((s, k) => h('figure', { class: 'wc-fig' }, canv[k], h('figcaption', null, names[k], h('span', { class: 'muted small' }, ` · ${s.dateLabel(tbl.to[k])}`))))),
    h('div', { class: 'tt-scroll' }, h('table', { class: 'tbl wc-table' },
      h('thead', null, h('tr', null, h('th', null, 'Development'), h('th', null, 'Modelled measure'), ...names.slice(0, 2).map((n) => h('th', { class: 'num' }, n)))),
      h('tbody', null, tbl.rows.map((r) => h('tr', null,
        h('th', { scope: 'row' }, r.label, h('small', { class: 'muted' }, r.funding === 'public' ? ' public' : ' private')),
        h('td', { class: 'small' }, r.unit),
        ...r.runs.map((x) => h('td', { class: 'num' }, pct(x.change), h('small', { class: 'muted' }, ` · ${x.built} built${x.underway ? `, ${x.underway} underway` : ''}${x.idle ? `, ${x.idle} idle` : ''}${x.stalled ? `, ${x.stalled} stalled` : ''}`)))))))),
    h('p', { class: 'muted small' }, 'Percentages are changes in each modelled measure since the start of the run (dwelling stock, public and private capital, emissions intensity; agriculture uses national productivity as a proxy). Building counts are an illustrative translation of those measures, not a forecast of real projects.'));
}
