// Data departments: Statistics, Records, Advisers, Map, Industries, Households, Politics.
import { h, mount, fmt, download } from '../dom.js';
import { lineChart, barChart } from '../chart.js';
import { modal, toast } from '../app.js';
import { AUS_PATHS } from '../../data/geo-australia.js';
import { STATES, STATE_BY_ID, STATE_DATA_NOTE } from '../../data/states.js';
import { INDUSTRIES } from '../../data/industries.js';
import { ADVISERS, adviserBriefing } from '../../content/advisers.js';
import { INTEREST_GROUPS, PARTIES } from '../../engine/ext/politics.js';
import { visibleIndicators, indMeta, fmtInd, fmtUnit, realHistory, sparkline, card, deptHead, lockedNote, readouts, scaleColour, toCSV } from './common.js';
import { portrait } from './portrait.js';

// ================================================================== indicator chart modal
export function openIndicator(sim, id) {
  const m = indMeta(id);
  const hist = sim.history;
  const vals = realHistory(sim).map((r) => r[id]).filter(Number.isFinite);
  const stats = vals.length ? [['Latest', fmtUnit(vals[vals.length - 1], m.unit)], ['Minimum', fmtUnit(Math.min(...vals), m.unit)], ['Maximum', fmtUnit(Math.max(...vals), m.unit)], ['Average', fmtUnit(vals.reduce((a, b) => a + b, 0) / vals.length, m.unit)]] : [];
  const bands = id === 'cpi' || id === 'underlying' || id === 'inflationExpectations' ? [{ from: 2, to: 3, label: 'target band' }] : null;
  modal(h('div', { class: 'cx-ind-modal' },
    m.desc ? h('p', null, m.desc) : null,
    lineChart({ history: hist, series: [{ key: id, label: m.label }], dateLabel: (t) => String(sim.dateOf(t).year), height: 300, width: 760, zero: true, unit: m.unit && m.unit.length < 3 ? m.unit : '', bands }),
    readouts(stats),
    h('p', { class: 'cx-help' }, `Category: ${m.cat}. Unit: ${m.unit || '—'}. The shaded area at the start is synthetic pre-history used to initialise the model.`)), { title: m.label, wide: true });
}

// ================================================================== Statistics
export function statisticsDept(cx) {
  const { sim } = cx;
  const groups = visibleIndicators(sim);
  const ind = sim.state.ind;
  const q = (cx.ui.statQuery || '').toLowerCase();
  const rh = realHistory(sim);
  const body = h('div', { class: 'cx-stat-groups' });
  const render = () => {
    const qq = (cx.ui.statQuery || '').toLowerCase();
    mount(body, [...groups.entries()].map(([cat, list]) => {
      const items = list.filter((i) => !qq || i.label.toLowerCase().includes(qq) || i.id.toLowerCase().includes(qq));
      if (!items.length) return null;
      return h('section', { class: 'cx-stat-group' }, h('h3', null, cat),
        h('div', { class: 'cx-stat-list' }, items.map((i) => {
          const series = rh.slice(-40).map((r) => r[i.id]);
          const prev = rh.length > 1 ? rh[rh.length - 2][i.id] : null;
          const d = Number.isFinite(prev) ? ind[i.id] - prev : null;
          return h('button', { class: 'cx-stat', type: 'button', onClick: () => openIndicator(sim, i.id), 'aria-label': `${i.label}: ${fmtUnit(ind[i.id], i.unit)}. Open chart` },
            h('span', { class: 'cx-stat-label' }, i.label),
            h('span', { class: 'cx-stat-val' }, fmtUnit(ind[i.id], i.unit)),
            h('span', { class: 'cx-stat-d' + (d > 0 ? ' up' : d < 0 ? ' down' : '') }, d === null || Math.abs(d) < 1e-6 ? '' : (d > 0 ? '▲' : '▼')),
            sparkline(series));
        })));
    }));
  };
  render();
  const exportCSV = () => {
    const keys = new Set();
    for (const r of sim.history) for (const [k, v] of Object.entries(r)) if (typeof v === 'number') keys.add(k);
    const cols = ['t', ...[...keys].filter((k) => k !== 't')];
    const rows = [['date', 'synthetic', ...cols], ...sim.history.map((r) => [sim.dateLabel(r.t), r.synthetic ? 1 : 0, ...cols.map((k) => (typeof r[k] === 'number' ? +r[k].toFixed(6) : ''))])];
    download(`commonwealth-history-${sim.dateOf(sim.state.t).year}.csv`, toCSV(rows), 'text/csv');
    toast('History exported as CSV.');
  };
  return h('div', { class: 'cx-dept' },
    deptHead('Statistics', 'Bureau of Statistics (simulated)', `Every indicator is derived from the simulated economy. ${[...groups.values()].reduce((a, l) => a + l.length, 0)} series are available at this complexity level. Select one for its full history.`,
      h('div', { class: 'row wrap' },
        h('input', { type: 'text', placeholder: 'Filter indicators…', value: q, 'aria-label': 'Filter indicators', onInput: (e) => { cx.ui.statQuery = e.target.value; render(); } }),
        h('button', { class: 'btn small', onClick: exportCSV }, 'Export history (CSV)'))),
    body);
}

// ================================================================== Records
export function recordsDept(cx) {
  const { sim } = cx;
  const filt = cx.ui.logFilter || 'all';
  const types = ['all', ...new Set(sim.log.map((l) => l.type))];
  const log = sim.log.filter((l) => filt === 'all' || l.type === filt).slice(-200).reverse();
  return h('div', { class: 'cx-dept' },
    deptHead('Cabinet records', 'Policy history and activity log', 'Every decision you have taken, when it took effect, and what else happened.'),
    h('div', { class: 'cx-grid-2' },
      card('Policy decisions', { kicker: `${sim.policyHistory.length} decisions` },
        sim.policyHistory.length ? h('ol', { class: 'cx-ph' }, [...sim.policyHistory].reverse().map((p) => h('li', null, h('span', { class: 'cx-news-date' }, p.date), p.note ? h('strong', null, p.note) : null, h('ul', null, p.changes.map((c) => h('li', null, c.label))))))
          : h('p', { class: 'muted' }, 'No decisions yet.')),
      card('Activity log', { kicker: 'Chronological', tools: h('select', { 'aria-label': 'Filter log', onChange: (e) => { cx.ui.logFilter = e.target.value; cx.refresh(); } }, types.map((t) => h('option', { value: t, selected: t === filt }, t))) },
        log.length ? h('ul', { class: 'cx-loglist' }, log.map((l) => h('li', { class: 'lt-' + l.type }, h('span', { class: 'cx-news-date' }, sim.dateLabel(l.t)), h('span', { class: 'cx-logtype' }, l.type), l.text))) : h('p', { class: 'muted' }, 'Nothing logged yet.'))));
}

// ================================================================== Advisers
export function advisersDept(cx) {
  const { sim } = cx;
  let brief = null;
  try { brief = adviserBriefing(sim); } catch (e) { console.error(e); }
  const list = Array.isArray(brief) ? brief : brief?.advisers || [];
  const meta = Object.fromEntries((ADVISERS || []).map((a) => [a.id, a]));
  if (!list.length) return h('div', { class: 'cx-dept' }, deptHead('Council of Economic Advisers', 'Advisers', null), h('p', { class: 'muted' }, 'Adviser content is not available in this build.'));
  const splits = brief?.splits;
  const stanceBar = (v, label) => h('div', { class: 'cx-stance' }, h('span', null, label), h('span', { class: 'cx-stance-track', role: 'img', 'aria-label': `${label} stance ${v.toFixed(1)}` }, h('i', { style: { left: (50 + 50 * Math.max(-1, Math.min(1, v))) + '%' } })));
  return h('div', { class: 'cx-dept' },
    deptHead('Council of Economic Advisers', 'Competing schools of thought', 'Each adviser reads the same simulated data through a different framework. They disagree for principled reasons, and none of them is always right.'),
    h('p', { class: 'callout warn' }, h('strong', null, 'Fictional characters. '), brief?.note || 'Advisers are fictional; real economists are named only as intellectual influences. Nothing here is a quotation.'),
    splits ? card('Where the council divides', { kicker: brief.date || sim.dateLabel() },
      h('div', { class: 'cx-splits' },
        h('div', null, h('h4', null, 'Fiscal policy'), h('p', null, h('strong', null, 'Expand: '), splits.fiscal.expand.join(', ') || 'nobody'), h('p', null, h('strong', null, 'Consolidate: '), splits.fiscal.consolidate.join(', ') || 'nobody')),
        h('div', null, h('h4', null, 'Monetary policy'), h('p', null, h('strong', null, 'Ease: '), splits.monetary.ease.join(', ') || 'nobody'), h('p', null, h('strong', null, 'Tighten: '), splits.monetary.tighten.join(', ') || 'nobody')))) : null,
    h('div', { class: 'cx-adv-grid' }, list.map((a) => {
      const m = meta[a.id] || {};
      return h('article', { class: 'cx-adv' },
        h('header', null, portrait(a.portrait || m.portrait || {}, a.id || a.name), h('div', null, h('h4', null, a.name || m.name), h('p', { class: 'cx-adv-school' }, a.school || m.school), m.title ? h('p', { class: 'muted small' }, m.title) : null)),
        a.diagnosis ? h('p', null, h('strong', null, 'Diagnosis. '), a.diagnosis) : null,
        a.recommendation ? h('p', null, h('strong', null, 'Recommends. '), a.recommendation) : null,
        a.concern ? h('p', null, h('strong', null, 'Concern. '), a.concern) : null,
        a.caveat ? h('p', { class: 'muted small' }, h('em', null, 'What would change my mind: '), a.caveat) : null,
        a.stance ? h('div', { class: 'cx-stances' }, stanceBar(a.stance.fiscal ?? 0, 'Fiscal: consolidate ↔ expand'), stanceBar(a.stance.monetary ?? 0, 'Monetary: tighten ↔ ease'), stanceBar(a.stance.structural ?? 0, 'Structural: public ↔ market')) : null,
        h('details', { class: 'cx-details' }, h('summary', null, 'Framework and influences'), m.framework ? h('p', null, m.framework) : null,
          m.influences?.length ? h('p', { class: 'small' }, 'Intellectual influences (not quoted): ', m.influences.join(', ')) : null,
          m.strengths?.length ? h('p', { class: 'small' }, h('strong', null, 'Strengths: '), m.strengths.join('; ')) : null,
          m.blindSpots?.length ? h('p', { class: 'small' }, h('strong', null, 'Blind spots: '), m.blindSpots.join('; ')) : null));
    })));
}

// ================================================================== Map
const OVERLAYS = [
  { id: 'gspGrowth', label: 'GSP growth', unit: '%', kind: 'div', get: (st) => st.gspGrowth },
  { id: 'u', label: 'Unemployment', unit: '%', kind: 'seq', invert: true, get: (st) => st.u },
  { id: 'dpGrowth', label: 'Dwelling price growth', unit: '%', kind: 'div', get: (st, id, sim) => regionYoY(sim, id, 0) },
  { id: 'popGrowth', label: 'Population growth', unit: '%', kind: 'seq', get: (st) => st.popGrowth },
  { id: 'gspPerCapita', label: 'GSP per person', unit: '$k', kind: 'seq', get: (st) => st.gspPerCapita / 1000 },
  { id: 'priceToIncome', label: 'Price-to-income', unit: 'x', kind: 'seq', invert: true, get: (st) => st.priceToIncome },
  { id: 'netInterstate', label: 'Net interstate migration', unit: 'k/yr', kind: 'div', get: (st) => st.netInterstate },
  { id: 'climate', label: 'Climate exposure', unit: 'idx', kind: 'seq', invert: true, get: (st) => st.climateExposure * 100 },
  { id: 'support', label: 'Government 2PP support', unit: '%', kind: 'div', get: (st, id, sim) => sim.state.politics?.stateSupport?.[id] },
];
function regionYoY(sim, id, k) {
  const H = sim.flags.regHist || [];
  const now = H[H.length - 1], then = H.length >= 5 ? H[H.length - 5] : null;
  if (!now || !then || !now[id] || !then[id]) return null;
  return (now[id][k] / then[id][k] - 1) * 100;
}
const fmtOv = (v, unit) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : unit === '%' ? v.toFixed(1) + '%' : unit === '$k' ? '$' + v.toFixed(0) + 'k' : unit === 'x' ? v.toFixed(1) + '×' : unit === 'k/yr' ? v.toFixed(1) + 'k' : v.toFixed(0));

// label anchors (approximate visual centres in AUS_PATHS coordinates)
const ANCHOR = { WA: [210, 420], NT: [500, 260], SA: [520, 560], QLD: [770, 330], NSW: [800, 610], VIC: [770, 715], TAS: [800, 860], ACT: [930, 690] };

export function mapDept(cx) {
  const { sim } = cx;
  const R = sim.state.regions;
  if (!R) return h('div', { class: 'cx-dept' }, deptHead('Regional economies', 'Map', null), lockedNote('State and territory economies are modelled in Commonwealth mode (the regions subsystem is off at this level).'));
  const ovId = cx.ui.overlay || 'gspGrowth';
  const ov = OVERLAYS.find((o) => o.id === ovId) || OVERLAYS[0];
  const sel = cx.ui.mapState || 'NSW';
  const vals = Object.fromEntries(STATES.map((st) => [st.id, ov.get(R.states[st.id], st.id, sim)]));
  const fin = Object.values(vals).filter(Number.isFinite);
  let lo = Math.min(...fin), hi = Math.max(...fin);
  if (ov.kind === 'div') { const centre = ov.id === 'support' ? 50 : 0; const a = Math.max(Math.abs(lo - centre), Math.abs(hi - centre), 0.5); lo = centre - a; hi = centre + a; }
  const svg = h('svg', { class: 'cx-map', viewBox: '0 20 1000 910', role: 'group', 'aria-label': `Map of Australia showing ${ov.label} by state` });
  const defs = h('defs', null, h('pattern', { id: 'cx-hatch', width: 8, height: 8, patternUnits: 'userSpaceOnUse' }, h('path', { d: 'M0 8 L8 0', class: 'hatch' })));
  svg.appendChild(defs);
  const grat = h('g', { class: 'graticule' });
  for (let x = 0; x <= 1000; x += 100) grat.appendChild(h('line', { x1: x, x2: x, y1: 20, y2: 930 }));
  for (let y = 20; y <= 930; y += 100) grat.appendChild(h('line', { x1: 0, x2: 1000, y1: y, y2: y }));
  svg.appendChild(grat);
  const g = h('g', { class: 'states' });
  const order = ['WA', 'NT', 'SA', 'QLD', 'NSW', 'VIC', 'TAS', 'ACT'];
  for (const id of order) {
    const st = STATE_BY_ID[id];
    if (!AUS_PATHS[id]) continue;
    const p = h('path', { d: AUS_PATHS[id], class: 'st' + (id === sel ? ' sel' : ''), 'data-state': id, tabindex: 0, role: 'button', 'aria-pressed': String(id === sel),
      'aria-label': `${st?.name || id}: ${ov.label} ${fmtOv(vals[id], ov.unit)}`,
      style: { fill: scaleColour(vals[id], lo, hi, ov.kind, ov.invert) },
      onClick: () => { cx.ui.mapState = id; cx.refresh(); },
      onKeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cx.ui.mapState = id; cx.refresh(); } } },
    h('title', null, `${st?.name || id}: ${fmtOv(vals[id], ov.unit)}`));
    g.appendChild(p);
  }
  svg.appendChild(g);
  const labels = h('g', { class: 'labels', 'aria-hidden': 'true' });
  for (const id of order) {
    const [x, y] = ANCHOR[id];
    if (id === 'ACT') labels.appendChild(h('line', { x1: 872, y1: 695, x2: x - 22, y2: y - 4, class: 'leader' }));
    labels.appendChild(h('text', { x, y, class: 'st-name', 'text-anchor': 'middle' }, id));
    labels.appendChild(h('text', { x, y: y + 30, class: 'st-val', 'text-anchor': 'middle' }, fmtOv(vals[id], ov.unit)));
  }
  svg.appendChild(labels);
  // legend
  const legend = h('div', { class: 'cx-map-legend' }, h('span', null, fmtOv(lo, ov.unit)), h('span', { class: 'ramp', style: { background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((t) => scaleColour(lo + (hi - lo) * t, lo, hi, ov.kind, ov.invert)).join(',')})` } }), h('span', null, fmtOv(hi, ov.unit)));

  // state panel
  const st = R.states[sel], meta = STATE_BY_ID[sel] || {};
  const mixRows = (st.industryVA || []).map((v, j) => ({ id: INDUSTRIES[j]?.id, label: INDUSTRIES[j]?.name || '', value: v })).sort((a, b) => b.value - a.value).slice(0, 7);
  const tot = (st.industryVA || []).reduce((a, b) => a + b, 0) || 1;
  const H = (sim.flags.regHist || []).map((r) => r[sel]?.[1]);
  const panel = h('aside', { class: 'cx-state-panel', 'aria-live': 'polite' },
    h('span', { class: 'kicker' }, meta.capital ? `Capital: ${meta.capital}` : 'State'),
    h('h3', null, meta.name || sel),
    readouts([['Gross state product', fmt.bn(st.gsp)], ['Share of GDP', st.gspShare.toFixed(1) + '%'], ['GSP growth', fmtOv(st.gspGrowth, '%')], ['GSP per person', '$' + Math.round(st.gspPerCapita).toLocaleString('en-AU')], ['Population', st.pop.toFixed(2) + 'm'], ['Population growth', fmtOv(st.popGrowth, '%')], ['Unemployment', fmtOv(st.u, '%'), st.uGap > 0.5 ? 'warn' : ''], ['Median dwelling (synthetic)', '$' + Math.round(st.medianPrice) + 'k'], ['Price-to-income', fmtOv(st.priceToIncome, 'x')], ['Dwelling price growth', fmtOv(regionYoY(sim, sel, 0), '%')], ['Net interstate migration', fmtOv(st.netInterstate, 'k/yr')], ['Overseas migration', fmtOv(st.nom, 'k/yr')], ['Climate exposure', (st.climateExposure * 100).toFixed(0) + '/100'], sim.state.politics?.stateSupport ? ['Govt 2PP support', fmtOv(sim.state.politics.stateSupport[sel], '%')] : null]),
    h('h4', null, 'Industry mix'),
    barChart(mixRows.map((r) => ({ label: r.id, value: r.value / tot * 100, note: (r.value / tot * 100).toFixed(1) + '%' })), { width: 300, labelWidth: 50, ariaLabel: 'Industry mix' }),
    H.filter(Number.isFinite).length > 2 ? [h('h4', null, 'Unemployment, recent quarters'), sparkline(H, { w: 280, h: 40 })] : null,
    meta.subregions?.length ? h('p', { class: 'small muted' }, 'Regions: ', meta.subregions.join(' · ')) : null);
  return h('div', { class: 'cx-dept' },
    deptHead('Regional economies', 'States and territories', 'State figures are a decomposition of the national economy: they add up exactly to national GDP, employment and population.',
      h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Map overlay' }, OVERLAYS.filter((o) => o.id !== 'support' || sim.state.politics).map((o) => h('button', { class: 'tab' + (o.id === ov.id ? ' on' : ''), role: 'tab', 'aria-selected': String(o.id === ov.id), onClick: () => { cx.ui.overlay = o.id; cx.refresh(); } }, o.label)))),
    h('div', { class: 'cx-map-wrap' }, h('div', { class: 'cx-map-box' }, svg, legend), panel),
    h('p', { class: 'cx-help' }, (STATE_DATA_NOTE || 'Synthetic calibration.') + ` Reconciliation residual: ${(R.residual * 100).toExponential(1)}%.`),
    card('All states and territories', { kicker: 'Table' }, h('div', { class: 'cx-table-wrap' }, h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, ['State', 'GSP $bn', 'Growth', 'Unemp.', 'Pop. m', 'Pop. growth', 'Price/income', ov.label].map((x, k) => h('th', { class: k ? 'num' : '' }, x)))),
      h('tbody', null, STATES.map((s) => { const r = R.states[s.id]; return h('tr', { class: s.id === sel ? 'staged' : '' }, h('th', { scope: 'row' }, h('button', { class: 'linkbtn', onClick: () => { cx.ui.mapState = s.id; cx.refresh(); } }, s.name)), h('td', { class: 'num' }, Math.round(r.gsp)), h('td', { class: 'num' }, fmtOv(r.gspGrowth, '%')), h('td', { class: 'num' }, fmtOv(r.u, '%')), h('td', { class: 'num' }, r.pop.toFixed(2)), h('td', { class: 'num' }, fmtOv(r.popGrowth, '%')), h('td', { class: 'num' }, fmtOv(r.priceToIncome, 'x')), h('td', { class: 'num' }, fmtOv(vals[s.id], ov.unit))); }))))));
}

// ================================================================== Industries
export function industriesDept(cx) {
  const { sim } = cx;
  const R = sim.state.regions;
  if (!R) return h('div', { class: 'cx-dept' }, deptHead('Industries', 'Production', null), lockedNote('The 19 industry divisions are modelled in Commonwealth mode (regions subsystem).'));
  const sort = cx.ui.indSort || 'va';
  const rows = INDUSTRIES.map((m) => ({ m, v: R.industries[m.id] })).filter((r) => r.v).sort((a, b) => (sort === 'name' ? a.m.name.localeCompare(b.m.name) : b.v[sort] - a.v[sort]));
  const th = (k, label) => h('th', { class: 'num', 'aria-sort': sort === k ? 'descending' : 'none' }, h('button', { class: 'linkbtn', onClick: () => { cx.ui.indSort = k; cx.refresh(); } }, label));
  return h('div', { class: 'cx-dept' },
    deptHead('Industries', 'ANZSIC divisions (synthetic calibration)', 'Industry value added is attributed from national demand, sector shocks, energy and financing costs, and always sums to national GDP.'),
    h('div', { class: 'cx-grid-2 wide-left' },
      card('Industry accounts', { kicker: 'Real value added, $bn a year' }, h('div', { class: 'cx-table-wrap' }, h('table', { class: 'tbl cx-ind-tbl' },
        h('thead', null, h('tr', null, h('th', null, h('button', { class: 'linkbtn', onClick: () => { cx.ui.indSort = 'name'; cx.refresh(); } }, 'Division')), th('va', 'Value added'), th('share', 'Share'), th('growth', 'Growth y/y'), th('emp', 'Jobs (k)'), th('productivity', '$k / worker'), th('utilisation', 'Activity idx'))),
        h('tbody', null, rows.map(({ m, v }) => h('tr', null, h('th', { scope: 'row' }, h('span', { class: 'cx-code' }, m.id), ' ', m.name), h('td', { class: 'num' }, Math.round(v.va)), h('td', { class: 'num' }, v.share.toFixed(1) + '%'),
          h('td', { class: 'num ' + (v.growth >= 0 ? 'pos' : 'neg') }, v.growth.toFixed(1) + '%'), h('td', { class: 'num' }, Math.round(v.emp * 1000).toLocaleString('en-AU')), h('td', { class: 'num' }, Math.round(v.productivity)), h('td', { class: 'num' }, v.utilisation.toFixed(0)))))))),
      h('div', { class: 'cx-stack' },
        card('Output growth by division', { kicker: 'Year to date' }, barChart(rows.slice().sort((a, b) => b.v.growth - a.v.growth).map(({ m, v }) => ({ label: m.id, value: v.growth, color: v.growth >= 0 ? 'var(--good)' : 'var(--bad)', note: v.growth.toFixed(1) + '%' })), { width: 320, labelWidth: 46, rowH: 18, ariaLabel: 'Industry growth' })),
        card('Structure of the economy', { kicker: 'Current-price shares of GDP' }, readouts([['Mining', fmtInd('miningShare', sim.state.ind.miningShare)], ['Manufacturing', fmtInd('manufacturingShare', sim.state.ind.manufacturingShare)], ['Services', fmtInd('servicesShare', sim.state.ind.servicesShare)]])))));
}

// ================================================================== Households
function lorenzChart(curves) {
  const W = 300, H = 300, m = 36;
  const x = (p) => m + p * (W - 2 * m), y = (l) => H - m - l * (H - 2 * m);
  const svg = h('svg', { class: 'cx-lorenz', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Lorenz curves for income and wealth' });
  svg.appendChild(h('rect', { x: m, y: m, width: W - 2 * m, height: H - 2 * m, class: 'frame' }));
  svg.appendChild(h('line', { x1: x(0), y1: y(0), x2: x(1), y2: y(1), class: 'eq' }));
  curves.forEach((c, k) => {
    if (!c.pts?.length) return;
    const n = c.pts.length;
    const d = 'M' + c.pts.map((l, i) => `${x(i / (n - 1)).toFixed(1)},${y(l).toFixed(1)}`).join('L');
    svg.appendChild(h('path', { d: d + `L${x(1)},${y(0)}L${x(0)},${y(0)}Z`, class: 'area a' + k }));
    svg.appendChild(h('path', { d, class: 'curve c' + k }));
  });
  for (const t of [0, 0.5, 1]) { svg.appendChild(h('text', { x: x(t), y: H - 10, class: 'tick', 'text-anchor': 'middle' }, `${t * 100}%`)); svg.appendChild(h('text', { x: 32, y: y(t) + 4, class: 'tick', 'text-anchor': 'end' }, `${t * 100}%`)); }
  svg.appendChild(h('text', { x: W / 2, y: 18, class: 'tick', 'text-anchor': 'middle' }, 'Cumulative share of households →'));
  return h('figure', { class: 'chart-wrap' }, svg, h('div', { class: 'legend' }, curves.map((c, k) => h('span', { class: 'key k' + k }, h('i'), c.label))));
}

export function householdsDept(cx) {
  const { sim } = cx;
  const H = sim.state.households;
  if (!H) return h('div', { class: 'cx-dept' }, deptHead('Households', 'Distribution', null), lockedNote('Distinct household groups are modelled in Commonwealth mode (heterogeneity subsystem).'));
  const groups = Object.entries(H.groups || {});
  return h('div', { class: 'cx-dept' },
    deptHead('Households & distribution', 'Department of Social Services', 'Sixty household cells (income quantile × tenure) share national income flows exactly. Policies and shocks fall unevenly on renters, mortgagors, retirees and others.'),
    h('div', { class: 'cx-grid-2' },
      card('Inequality', { kicker: 'Lorenz curves (synthetic calibration)' },
        h('div', { class: 'cx-lorenz-wrap' }, lorenzChart([{ label: `Income (Gini ${H.gini.toFixed(3)})`, pts: H.lorenz }, { label: `Wealth (Gini ${H.wealthGini.toFixed(3)})`, pts: H.wealthLorenz }]),
          readouts([['Income Gini', H.gini.toFixed(3)], ['Wealth Gini', H.wealthGini.toFixed(3)], ['Relative poverty', H.poverty.toFixed(1) + '%', H.poverty > 15 ? 'warn' : ''], ['Top 10% income share', H.top10.toFixed(1) + '%'], ['Bottom 40% share', H.bottom40.toFixed(1) + '%'], ['Palma ratio', H.palma.toFixed(2)], ['Median equivalised income', fmt.money(H.medianEqIncome)], ['Average MPC', H.avgMpc.toFixed(2)]]))),
      card('Income by twentieth of households', { kicker: '$ per household a year, current prices' },
        barChart((H.bins || []).map((b) => ({ label: `${b.q * 5}–${b.q * 5 + 5}%`, value: b.ydPerHH / 1000, note: '$' + Math.round(b.ydPerHH / 1000) + 'k', color: 'var(--s2)' })), { width: 360, labelWidth: 64, rowH: 15, ariaLabel: 'Disposable income by income bin' }))),
    card('Group outcomes', { kicker: 'Who is doing well, who is under pressure' }, h('div', { class: 'cx-table-wrap' }, h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, ['Group', 'Share', 'Income / household', 'Real income growth', 'Wealth / household', 'Debt / household', 'Interest burden', 'Under stress'].map((x, k) => h('th', { class: k ? 'num' : '' }, x)))),
      h('tbody', null, groups.map(([id, g]) => h('tr', null, h('th', { scope: 'row' }, g.label), h('td', { class: 'num' }, g.share.toFixed(1) + '%'), h('td', { class: 'num' }, fmt.money(g.incomePerHH)), h('td', { class: 'num ' + (g.incomeGrowth >= 0 ? 'pos' : 'neg') }, g.incomeGrowth.toFixed(1) + '%'), h('td', { class: 'num' }, fmt.money(g.wealthPerHH)), h('td', { class: 'num' }, fmt.money(g.debtPerHH)), h('td', { class: 'num' }, g.interestBurden.toFixed(1) + '%'), h('td', { class: 'num ' + (g.stress > 35 ? 'neg' : '') }, g.stress.toFixed(0) + '%'))))))),
    card('Inequality over time', { kicker: 'History' }, lineChart({ history: realHistory(sim), series: [{ key: 'gini', label: 'Income Gini' }, { key: 'wealthGini', label: 'Wealth Gini' }], dateLabel: (t) => String(sim.dateOf(t).year), height: 170 })));
}

// ================================================================== Politics
function seatArc(counts, total, colours, label) {
  const W = 340, H = 190, cx0 = W / 2, cy0 = H - 12;
  const svg = h('svg', { class: 'cx-parl', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label });
  const rows = total > 100 ? 7 : 5;
  const seats = [];
  const radii = Array.from({ length: rows }, (_, r) => 60 + r * ((W / 2 - 75) / (rows - 1)));
  const circ = radii.reduce((a, r) => a + r, 0);
  let placed = 0;
  radii.forEach((r, k) => {
    const n = k === rows - 1 ? total - placed : Math.round(total * r / circ);
    placed += n;
    for (let i = 0; i < n; i++) { const a = Math.PI * (1 - (i + 0.5) / n); seats.push({ x: cx0 + r * Math.cos(a), y: cy0 - r * Math.sin(a), a }); }
  });
  seats.sort((p, q) => q.a - p.a);
  let idx = 0;
  for (const [key, n] of counts) for (let i = 0; i < n && idx < seats.length; i++, idx++) svg.appendChild(h('circle', { cx: seats[idx].x.toFixed(1), cy: seats[idx].y.toFixed(1), r: total > 100 ? 4.6 : 6, class: 'seat s-' + key, style: { fill: colours[key] } }));
  svg.appendChild(h('text', { x: cx0, y: cy0 - 10, class: 'parl-total', 'text-anchor': 'middle' }, String(counts[0][1])));
  return svg;
}

export function politicsDept(cx) {
  const { sim } = cx;
  const P = sim.state.politics;
  if (!P) return h('div', { class: 'cx-dept' }, deptHead('Politics', 'Parliament', null), lockedNote('The political system is not active in this game.'));
  const off = !!sim.scenario.politicsOff;
  const qTo = P.nextElection - sim.state.t;
  const col = { gov: 'var(--gold)', opp: 'var(--s2)', cross: 'var(--s4)', left: 'var(--s4)', other: 'var(--ink-3)' };
  const house = P.house || {}; const sen = P.senate?.totals || {};
  const groups = INTEREST_GROUPS.map((g) => ({ ...g, ...(P.groups?.[g.id] || {}) }));
  const pending = P.pending || [], resolved = [...(P.resolved || [])].reverse().slice(0, 10);
  return h('div', { class: 'cx-dept' },
    deptHead('Politics & Parliament', 'Department of the Prime Minister and Cabinet', off ? 'Sandbox: political constraints are switched off. Bills pass automatically and there are no elections, but approval is still tracked for information.' : 'Approval emerges from economic experience and from how policies affect each interest group. Legislated measures must pass the Senate.'),
    h('p', { class: 'cx-help' }, 'Party labels are generic; no real party is represented. Seat and vote figures are simulated.'),
    h('div', { class: 'cx-grid-3' },
      card('Public standing', { kicker: 'Polling' },
        h('div', { class: 'cx-gauge' }, h('span', { class: 'val' }, P.approval.toFixed(0) + '%'), h('span', { class: 'lbl' }, 'approval'), h('span', { class: 'bar' }, h('i', { style: { width: P.approval + '%' } }))),
        readouts([['Two-party preferred (govt)', P.tpp.toFixed(1) + '%'], ['Political capital', P.capital.toFixed(0) + ' / 100'], ['Economic mood', P.mood.toFixed(0)], ['Quarters in office', String(P.quartersInOffice)], ['Terms won', String(P.termsWon)]])),
      card('Next federal election', { kicker: off ? 'Disabled' : 'Countdown' },
        off ? h('p', { class: 'muted' }, 'No elections in sandbox mode.') : h('div', { class: 'cx-countdown' }, h('span', { class: 'val' }, String(Math.max(0, qTo))), h('span', { class: 'lbl' }, `quarter${qTo === 1 ? '' : 's'} · due ${sim.dateLabel(P.nextElection)}`)),
        P.lastElection ? h('p', { class: 'small' }, `Last election (${sim.dateLabel(P.lastElection.t)}): government ${P.lastElection.won ? 're-elected' : 'defeated'}, 2PP ${P.lastElection.tpp.toFixed(1)}%.`) : null,
        h('p', { class: 'cx-help' }, 'If the government loses, you continue as the incoming government (the game does not end).')),
      card('Political capital', { kicker: 'Spent on legislation' }, chart2(sim))),
    h('div', { class: 'cx-grid-2' },
      card('House of Representatives', { kicker: '150 seats · 76 for a majority' }, seatArc([['gov', house.gov || 0], ['cross', house.cross || 0], ['opp', house.opp || 0]], 150, col, 'House seats'),
        h('div', { class: 'legend' }, [['gov', PARTIES.gov, house.gov], ['opp', PARTIES.opp, house.opp], ['cross', 'Crossbench', house.cross]].map(([k, l, n]) => h('span', { class: 'key' }, h('i', { style: { borderTopColor: col[k] } }), `${l}: ${n}`)))),
      card('Senate', { kicker: '76 senators · 39 to pass a bill' }, seatArc([['gov', sen.gov || 0], ['left', sen.left || 0], ['other', sen.other || 0], ['opp', sen.opp || 0]], 76, col, 'Senate seats'),
        h('div', { class: 'legend' }, [['gov', PARTIES.gov, sen.gov], ['opp', PARTIES.opp, sen.opp], ['left', PARTIES.left, sen.left], ['other', PARTIES.other, sen.other]].map(([k, l, n]) => h('span', { class: 'key' }, h('i', { style: { borderTopColor: col[k] } }), `${l}: ${n}`))))),
    h('div', { class: 'cx-grid-2' },
      card('Interest groups', { kicker: 'Satisfaction (0–100) and main drivers' }, h('ul', { class: 'cx-groups' }, groups.map((g) => h('li', null,
        h('div', { class: 'cx-grp-head' }, h('strong', null, g.label), h('span', null, Number.isFinite(g.satisfaction) ? g.satisfaction.toFixed(0) : '—')),
        h('span', { class: 'bar' }, h('i', { class: g.satisfaction < 40 ? 'low' : g.satisfaction > 60 ? 'high' : '', style: { width: (g.satisfaction || 0) + '%' } })),
        g.drivers?.length ? h('p', { class: 'small muted' }, g.drivers.map((d) => `${d.label} ${d.value >= 0 ? '+' : ''}${d.value}`).join(' · ')) : null)))),
      card('Legislation', { kicker: 'Bills before Parliament' },
        pending.length ? h('ul', { class: 'cx-bills' }, pending.map((b) => h('li', null, h('strong', null, b.title), h('p', { class: 'small' }, b.note || ''),
          b.odds ? h('p', { class: 'small muted' }, `Senate vote next quarter. Indicative odds: pass ${(b.odds.pPass * 100).toFixed(0)}%, amended ${(b.odds.pAmend * 100).toFixed(0)}%, rejected ${(b.odds.pReject * 100).toFixed(0)}%. Capital spent: ${b.cost}.`) : null))) : h('p', { class: 'muted' }, 'No bills awaiting a vote. Staged measures that need an Act are put to Parliament automatically when you advance; passed measures take effect the following quarter.'),
        resolved.length ? [h('h4', null, 'Recent votes'), h('ul', { class: 'cx-bills done' }, resolved.map((b) => h('li', { class: 'o-' + b.outcome }, h('span', { class: 'cx-news-date' }, sim.dateLabel(b.resolvedAt)), h('strong', null, b.title), ' — ', b.outcome, b.outcome !== 'rejected' ? ' (takes effect next quarter)' : '')))] : null)),
    (P.elections || []).length ? card('Election history', { kicker: 'Results' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Date', 'Govt 2PP', 'Govt seats', 'Opposition', 'Crossbench', 'Result'].map((x) => h('th', null, x)))),
      h('tbody', null, P.elections.map((e) => h('tr', null, h('td', null, sim.dateLabel(e.t)), h('td', null, e.tpp.toFixed(1) + '%'), h('td', null, e.house.gov), h('td', null, e.house.opp), h('td', null, e.house.cross), h('td', null, e.won ? 'Re-elected' : 'Defeated')))))) : null);
}
function chart2(sim) { return lineChart({ history: realHistory(sim), series: [{ key: 'approval', label: 'Approval %' }, { key: 'politicalCapital', label: 'Capital' }], dateLabel: (t) => String(sim.dateOf(t).year), width: 360, height: 180, compact: true }); }
