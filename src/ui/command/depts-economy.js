// Economic departments: Overview, Treasury, Reserve Bank, Housing & APRA, Trade, Population,
// Structural reform, Strategy (philosophy challenges).
import { h, mount, fmt, debounce } from '../dom.js';
import { lineChart, barChart } from '../chart.js';
import { SPENDING, DEFAULT_BRACKETS } from '../../engine/policies.js';
import { policyRule, inflGap } from '../../engine/model.js';
import { PHILOSOPHIES, PHILOSOPHY_NOTE } from '../../content/philosophies.js';
import { requiresLegislation } from '../../engine/ext/politics.js';
import {
  fmtInd, realHistory, rangeCtl, toggleCtl, selectCtl, card, deptHead, lockedNote, readouts, pctF, numF, signedF,
} from './common.js';
import { roleOf } from './scenarios.js';

const recent = (sim, n = 40) => { const r = realHistory(sim); return sim.history.filter((x) => x.t >= (r.length ? r[r.length - 1].t - n : -8)); };
const chart = (sim, series, o = {}) => lineChart({ history: recent(sim, o.span || 40), series, dateLabel: (t) => String(sim.dateOf(t).year), height: o.height || 200, zero: o.zero, unit: o.unit, bands: o.bands, title: o.title, compact: o.compact, markers: o.markers });
const legislated = (cx, key) => (cx.politics() && requiresLegislation(key) ? h('span', { class: 'cx-leg', title: 'Requires an Act of Parliament: goes to the Senate when you advance' }, 'ACT') : null);

// ================================================================== situation report
export function sitrep(sim) {
  const i = sim.state.ind, p = sim.p, neutral = sim.cal.neutralCash;
  const out = [];
  const gapTxt = Math.abs(i.outputGap) < 0.3 ? 'close to its potential' : `${Math.abs(i.outputGap).toFixed(1)}% ${i.outputGap > 0 ? 'above' : 'below'} potential`;
  out.push(`**Activity.** Real GDP ${i.gdpGrowth >= 0 ? 'grew' : 'fell'} ${Math.abs(i.gdpGrowth).toFixed(1)}% over the year (${i.gdpQ >= 0 ? '+' : '−'}${Math.abs(i.gdpQ).toFixed(1)}% in the quarter). Output is ${gapTxt}.`);
  const band = i.cpi > 3 ? 'above the 2–3% target band' : i.cpi < 2 ? 'below the 2–3% target band' : 'inside the 2–3% target band';
  out.push(`**Prices.** CPI inflation is ${i.cpi.toFixed(1)}%, ${band}; underlying inflation ${i.underlying.toFixed(1)}%. Inflation expectations stand at ${i.inflationExpectations.toFixed(1)}%${Math.abs(i.inflationExpectations - p.piTarget) > 1 ? ', a worrying distance from the target' : ''}.`);
  out.push(`**Labour.** Unemployment is ${i.unemployment.toFixed(1)}% against an estimated natural rate of ${i.naturalRate.toFixed(1)}%${Math.abs(i.cyclical) > 0.4 ? ` (cyclical ${i.cyclical > 0 ? 'unemployment' : 'tightness'} of ${Math.abs(i.cyclical).toFixed(1)} pts)` : ''}. Wages are growing ${i.wageGrowth.toFixed(1)}%, ${i.realWageGrowth >= 0 ? 'ahead of' : 'behind'} prices.`);
  const stance = i.realCash - (neutral - p.piTarget) > 0.5 ? 'restrictive' : i.realCash - (neutral - p.piTarget) < -0.5 ? 'accommodative' : 'roughly neutral';
  out.push(`**Policy.** The cash rate is ${i.cash.toFixed(2)}%, a ${stance} setting (real cash rate ${i.realCash.toFixed(1)}%). The federal budget is ${i.budgetGDP >= 0 ? 'in surplus' : 'in deficit'} by ${Math.abs(i.budgetGDP).toFixed(1)}% of GDP; gross debt is ${i.debtGDP.toFixed(0)}% of GDP.`);
  if (sim.profile.housing && Number.isFinite(i.dwellingPriceYoY)) out.push(`**Housing and credit.** Dwelling prices are ${i.dwellingPriceYoY >= 0 ? 'up' : 'down'} ${Math.abs(i.dwellingPriceYoY).toFixed(1)}% over the year; household debt is ${i.householdDebtIncome.toFixed(0)}% of income and financial stress reads ${i.fsi.toFixed(0)} of 100.`);
  out.push(`**External.** The dollar buys US$${i.aud.toFixed(2)}; the terms of trade index is ${i.termsOfTrade.toFixed(0)}; the current account is ${i.currentAccountGDP.toFixed(1)}% of GDP.`);
  const alerts = [];
  if (i.cpi > 4) alerts.push(['bad', 'Inflation well above target']);
  if (i.inflationExpectations > 3.5) alerts.push(['bad', 'Inflation expectations drifting up']);
  if (i.gdpGrowth < 0) alerts.push(['bad', 'Output contracting']);
  if (i.cyclical > 1) alerts.push(['warn', 'Substantial cyclical unemployment']);
  if (i.fsi > 45) alerts.push(['bad', 'Financial stress elevated']);
  if (i.debtGDP > 80) alerts.push(['warn', 'Public debt high']);
  if (i.dwellingOvervaluation > 20) alerts.push(['warn', 'Dwelling prices well above fundamentals']);
  if (i.cpi < 1) alerts.push(['warn', 'Inflation below target']);
  if (Number.isFinite(i.approval) && i.approval < 38) alerts.push(['warn', 'Government approval weak']);
  const P = sim.state.politics;
  if (P && !sim.scenario.politicsOff && P.nextElection - sim.state.t <= 4 && P.nextElection - sim.state.t >= 0) alerts.push(['note', `Federal election in ${P.nextElection - sim.state.t} quarter(s)`]);
  return { paras: out, alerts };
}

const mdInline = (s) => s.split(/\*\*(.+?)\*\*/g).map((part, k) => (k % 2 ? h('strong', null, part) : part));

let fcCache = { key: null, val: null };
function forecastFor(sim) {
  const key = sim.state.t + '|' + sim.history.length + '|' + JSON.stringify(sim.pending || 0).length;
  if (fcCache.key === key && fcCache.sim === sim) return fcCache.val;
  let val = null;
  try { val = typeof sim.forecast === 'function' ? sim.forecast(8, 14) : null; } catch (e) { console.error(e); val = null; }
  fcCache = { key, val, sim };
  return val;
}

export function overviewDept(cx) {
  const { sim } = cx;
  const rep = sitrep(sim);
  const fc = forecastFor(sim);
  const t = sim.state.t;
  const fan = (key, label, o = {}) => lineChart({
    history: sim.history.filter((r) => r.t >= t - 16), series: [{ key, label }], fan: fc ? { [key]: fc.bands[key] } : null, fanMid: true,
    dateLabel: (q) => String(sim.dateOf(q).year), width: 340, height: 170, compact: true, title: label, zero: o.zero, bands: o.bands, legend: false,
  });
  const news = [...sim.news].reverse().slice(0, 10);
  const hint = sim.policyHistory.length ? null : h('p', { class: 'callout' }, 'The loop: read this briefing, examine statistics, consult advisers, stage decisions in the departments, then advance time and investigate what happened. Decisions apply from the next quarter.');
  return h('div', { class: 'cx-dept' },
    deptHead('Economic intelligence briefing', `${sim.dateLabel()} · ${sim.scenario.title || 'Scenario'}`, null),
    hint,
    h('div', { class: 'cx-grid-2' },
      h('article', { class: 'cx-doc' },
        h('div', { class: 'cx-doc-stamp', 'aria-hidden': 'true' }, 'SIMULATION'),
        h('p', { class: 'cx-doc-meta' }, `Situation report · ${sim.dateLabel()}`),
        h('h3', null, 'The economy is in ', h('span', { class: 'cx-cond-inline cond-' + sim.state.ind.condition.toLowerCase().replace(/\s/g, '-') }, sim.state.ind.condition.toLowerCase())),
        rep.paras.map((p) => h('p', null, mdInline(p))),
        rep.alerts.length ? h('div', { class: 'cx-alerts' }, h('strong', null, 'For your attention'), h('ul', null, rep.alerts.map(([k, txt]) => h('li', { class: 'al-' + k }, txt)))) : h('p', { class: 'muted' }, 'No urgent issues flagged.'),
        h('p', { class: 'cx-doc-foot' }, 'Generated from the simulated economy. Values are fictional and synthetic.')),
      h('div', { class: 'cx-stack' },
        card('Forecast fan charts', { kicker: 'Treasury forecasting unit', tools: h('span', { class: 'muted small' }, '10–90% range, 8 quarters') },
          fc ? h('div', { class: 'cx-fans' }, fan('gdpGrowth', 'Real GDP growth %', { zero: true }), fan('cpi', 'CPI inflation %', { bands: [{ from: 2, to: 3 }] }), fan('unemployment', 'Unemployment %'), fan('cash', 'Cash rate %'))
            : h('p', { class: 'muted' }, 'Forecasting is unavailable.'),
          h('p', { class: 'cx-help' }, 'Forecasts include your staged decisions, know only the shocks already under way, and cannot see future events. They are uncertain by design.')),
      )),
    card('News and events', { kicker: 'Wire service' },
      news.length ? h('ol', { class: 'cx-news-list' }, news.map((n) => h('li', { class: n.major ? 'major' : '' },
        h('span', { class: 'cx-news-date' }, sim.dateLabel(n.t)), h('strong', null, n.headline || n.title),
        n.body ? h('p', null, n.body) : null, n.teach ? h('p', { class: 'cx-teach' }, n.teach) : null))) : h('p', { class: 'muted' }, 'No news yet.')),
  );
}

// ================================================================== Treasury
export function treasuryDept(cx) {
  const { sim } = cx;
  const ind = sim.state.ind;
  const pot = ind.potentialGDP * (ind.P / 100);      // nominal potential, $bn a year
  const pctGDP = (share) => share * ind.potentialGDP / ind.realGDP * 100;
  const can = cx.can('fiscal');
  const tab = cx.ui.treasuryTab || 'budget';
  const tabs = [['budget', 'Budget builder'], ['tax', 'Taxation'], ['statement', 'Budget statement']];
  const body = h('div');
  const head = deptHead('Treasury', 'Department of the Treasury', 'Allocate spending, set taxes and review the budget outlook. Spending categories differ in their multipliers, import leakage, delivery lags and long-run effects.',
    h('div', { class: 'tabs', role: 'tablist' }, tabs.map(([id, l]) => h('button', { class: 'tab' + (tab === id ? ' on' : ''), role: 'tab', 'aria-selected': String(tab === id), onClick: () => { cx.ui.treasuryTab = id; cx.refresh(); } }, l))));
  const lock = can ? null : lockedNote('The budget is set by the autonomous government. You can examine it but not change it in this role.');

  if (tab === 'budget') {
    const pol = cx.pol();
    let totBase = 0, totNow = 0;
    const rows = SPENDING.map((c) => {
      const v = pol.spend[c.id], applied = sim.policy.spend[c.id];
      totBase += c.base; totNow += v;
      const input = h('input', { type: 'number', min: 0, step: 1, value: (v * pot).toFixed(1), disabled: !can, 'aria-label': `${c.label}, $bn a year`, class: 'cx-num',
        onChange: (e) => { const bn = Math.max(0, +e.target.value || 0); cx.stage({ spend: { [c.id]: +(bn / pot).toFixed(6) } }, `${c.label}: $${bn.toFixed(1)}bn a year`); } });
      const rel = v / c.base;
      return h('tr', { class: Math.abs(v - applied) > 1e-9 ? 'staged' : '' },
        h('th', { scope: 'row' }, h('span', { class: 'cx-kind k-' + c.kind, title: c.kind === 'transfer' ? 'Transfer payment: raises household income, not part of G' : c.kind === 'invest' ? 'Public investment: adds to the public capital stock' : 'Government purchase (part of G)' }, c.kind === 'transfer' ? 'TR' : c.kind === 'invest' ? 'INV' : 'G'), ' ', c.label, c.note ? h('span', { class: 'cx-note' }, c.note) : null),
        h('td', { class: 'num' }, input),
        h('td', { class: 'num' }, pctGDP(v).toFixed(2) + '%'),
        h('td', { class: 'cx-relbar' }, h('span', { style: { width: Math.min(100, rel / 3 * 100) + '%' }, class: rel > 1.02 ? 'up' : rel < 0.98 ? 'down' : '' }), h('em', null, (rel * 100).toFixed(0) + '%')),
        h('td', { class: 'num small' }, c.kind === 'transfer' ? `MPC ${(c.mpc ?? 0.85).toFixed(2)}` : `${Math.round((c.importShare || 0) * 100)}%`),
        h('td', { class: 'small' }, c.effects?.humanCapital ? `${c.effects.lagYears} yrs (skills)` : c.lag < 0.35 ? 'slow' : c.lag < 0.65 ? 'medium' : 'fast'));
    });
    mount(body, lock,
      h('div', { class: 'cx-grid-2 wide-left' },
        card('Commonwealth expenditure by function', { kicker: 'Budget Paper No. 1 · $bn a year, current prices' },
          h('div', { class: 'cx-table-wrap' }, h('table', { class: 'tbl cx-budget' },
            h('thead', null, h('tr', null, h('th', null, 'Category'), h('th', { class: 'num' }, '$bn / yr'), h('th', { class: 'num' }, '% GDP'), h('th', null, 'vs 2026 base'), h('th', { class: 'num' }, 'Leakage'), h('th', null, 'Delivery'))),
            h('tbody', null, rows),
            h('tfoot', null, h('tr', null, h('th', null, 'Total programme spending'), h('td', { class: 'num' }, fmt.bn(totNow * pot)), h('td', { class: 'num' }, pctGDP(totNow).toFixed(1) + '%'), h('td', null, ((totNow / totBase) * 100).toFixed(0) + '%'), h('td'), h('td'))))),
          h('p', { class: 'cx-help' }, 'G = purchases (part of GDP); INV = public investment (adds productive capacity if well chosen); TR = transfers (raise disposable income; not part of GDP directly). Leakage is the import share: money spent overseas does not add to Australian demand.')),
        h('div', { class: 'cx-stack' },
          card('Discretionary fiscal package', { kicker: 'Stimulus or consolidation' },
            rangeCtl(cx, { label: 'Extra government purchases', path: 'purchasesAdj', min: -0.03, max: 0.04, step: 0.0025, area: 'fiscal', fmt: (v) => fmt.signedBn(v * pot, 0) + '/yr', help: 'Temporary projects and purchases on top of the programme budget.' }),
            rangeCtl(cx, { label: 'Extra transfer payments', path: 'transfersAdj', min: -0.02, max: 0.03, step: 0.0025, area: 'fiscal', fmt: (v) => fmt.signedBn(v * pot, 0) + '/yr', help: 'Cash payments to households. Part is saved, so the multiplier is smaller than for purchases.' }),
            h('div', { class: 'cx-leg-row' }, legislated(cx, 'transfersAdj'))),
          card('Automatic stabilisers', { kicker: 'No decision needed' },
            readouts([['Unemployment benefits', fmt.bn(ind.unemploymentBenefits)], ['All transfers', fmt.bn(ind.transfers)], ['Cyclical unemployment', fmtInd('cyclical', ind.cyclical)]]),
            h('p', { class: 'cx-help' }, 'In a downturn revenue falls and benefit payments rise by themselves, cushioning demand without any discretionary decision.')),
        )));
  } else if (tab === 'tax') {
    const pol = cx.pol();
    const brackets = pol.brackets || DEFAULT_BRACKETS;
    const setBr = (arr, note) => cx.stage({ brackets: arr.slice().sort((a, b) => a.from - b.from) }, note);
    const brTable = h('table', { class: 'tbl cx-brackets' },
      h('thead', null, h('tr', null, h('th', null, 'Taxable income from ($)'), h('th', null, 'Marginal rate (%)'), h('th'))),
      h('tbody', null, brackets.map((b, k) => h('tr', null,
        h('td', null, h('input', { type: 'number', class: 'cx-num', min: 0, step: 1000, value: b.from, disabled: !can, 'aria-label': `Bracket ${k + 1} threshold`, onChange: (e) => { const a = structuredClone(brackets); a[k].from = Math.max(0, +e.target.value || 0); setBr(a, `Tax bracket ${k + 1} threshold $${a[k].from.toLocaleString('en-AU')}`); } })),
        h('td', null, h('input', { type: 'number', class: 'cx-num', min: 0, max: 90, step: 0.5, value: +(b.rate * 100).toFixed(2), disabled: !can, 'aria-label': `Bracket ${k + 1} rate`, onChange: (e) => { const a = structuredClone(brackets); a[k].rate = Math.max(0, Math.min(0.9, (+e.target.value || 0) / 100)); setBr(a, `Tax bracket ${k + 1} rate ${(a[k].rate * 100).toFixed(1)}%`); } })),
        h('td', null, brackets.length > 1 ? h('button', { class: 'btn small ghost', disabled: !can, 'aria-label': `Remove bracket ${k + 1}`, onClick: () => { const a = structuredClone(brackets); a.splice(k, 1); setBr(a, 'Tax bracket removed'); } }, 'Remove') : null)))));
    mount(body, lock,
      h('div', { class: 'cx-grid-2' },
        card('Personal income tax', { kicker: 'Individuals', tools: legislated(cx, 'brackets') },
          selectCtl(cx, { label: 'Representation', path: 'taxMode', area: 'fiscal', options: [['brackets', 'Progressive brackets'], ['average', 'Single average rate (simplified)']] }),
          pol.taxMode === 'average'
            ? rangeCtl(cx, { label: 'Average income tax rate', path: 'incomeTax', min: 0.1, max: 0.45, step: 0.005, area: 'fiscal', fmt: pctF(1) })
            : [brTable, h('div', { class: 'row' }, h('button', { class: 'btn small', disabled: !can || brackets.length >= 8, onClick: () => { const a = structuredClone(brackets); const last = a[a.length - 1]; a.push({ from: Math.round((last.from * 1.5) / 1000) * 1000, rate: Math.min(0.9, last.rate + 0.05) }); setBr(a, 'Tax bracket added'); } }, 'Add bracket'), h('button', { class: 'btn small ghost', disabled: !can, onClick: () => setBr(structuredClone(DEFAULT_BRACKETS), 'Brackets reset to the 2026 scale') }, 'Reset to 2026 scale')),
              rangeCtl(cx, { label: 'Tax-free threshold', path: 'taxFreeThreshold', min: 0, max: 40000, step: 200, area: 'fiscal', fmt: (v) => '$' + v.toLocaleString('en-AU') }),
              rangeCtl(cx, { label: 'Medicare levy', path: 'medicareLevy', min: 0, max: 0.05, step: 0.0025, area: 'fiscal', fmt: pctF(2) }),
              toggleCtl(cx, { label: 'Index brackets to inflation (no bracket creep)', path: 'indexBrackets', area: 'fiscal' })]),
        h('div', { class: 'cx-stack' },
          card('Business, consumption and resources', { kicker: 'Indirect and company taxes' },
            rangeCtl(cx, { label: 'Company tax rate', path: 'companyTax', min: 0.1, max: 0.5, step: 0.005, area: 'fiscal', fmt: pctF(1), help: 'Lower rates raise the after-tax return on investment but cost revenue; part of the benefit flows to foreign shareholders.' }),
            rangeCtl(cx, { label: 'GST rate', path: 'gst', min: 0, max: 0.25, step: 0.005, area: 'fiscal', fmt: pctF(1), help: 'A change in the GST rate shifts the price level once and is regressive in its incidence.' }),
            rangeCtl(cx, { label: 'Capital gains tax discount', path: 'cgtDiscount', min: 0, max: 0.75, step: 0.05, area: 'fiscal', fmt: pctF(0) }),
            rangeCtl(cx, { label: 'Resource rent tax (share of windfall)', path: 'resourceRent', min: 0, max: 0.6, step: 0.05, area: 'fiscal', fmt: pctF(0), help: 'Taxes commodity-price windfalls above normal returns.' }),
            rangeCtl(cx, { label: 'Excise and fuel duties (× 2026 rates)', path: 'excise', min: 0.5, max: 2, step: 0.05, area: 'fiscal', fmt: numF(2, '×') }),
            rangeCtl(cx, { label: 'Carbon price', path: 'carbonPrice', min: 0, max: 200, step: 5, area: 'fiscal', fmt: (v) => `$${v}/t CO₂-e` })),
          card('Land, wealth and welfare', { kicker: 'Alternative tax bases' },
            rangeCtl(cx, { label: 'Broad land value tax (% of land value)', path: 'landTax', min: 0, max: 3, step: 0.1, area: 'fiscal', fmt: numF(1, '%'), help: 'Levied through the states. Hard to avoid, and capitalised into lower land prices.' }),
            rangeCtl(cx, { label: 'Wealth tax above $5m', path: 'wealthTax', min: 0, max: 5, step: 0.25, area: 'fiscal', fmt: numF(2, '%') }),
            rangeCtl(cx, { label: 'Inheritance tax rate', path: 'inheritanceTax', min: 0, max: 0.5, step: 0.05, area: 'fiscal', fmt: pctF(0) }),
            rangeCtl(cx, { label: 'Unemployment benefit generosity', path: 'ubRate', min: 0.6, max: 1.6, step: 0.05, area: 'fiscal', fmt: numF(2, '×'), help: 'More generous benefits protect incomes and strengthen stabilisers, but can raise the natural rate of unemployment.' }),
            rangeCtl(cx, { label: 'Universal basic income ($ per adult a year)', path: 'ubi', min: 0, max: 30000, step: 1000, area: 'fiscal', fmt: (v) => '$' + v.toLocaleString('en-AU') }),
            toggleCtl(cx, { label: 'Job guarantee', path: 'jobGuarantee', area: 'fiscal' }))),
      ));
  } else {
    mount(body, statementCards(cx, pot));
  }
  return h('div', { class: 'cx-dept' }, head, body);
}

function statementCards(cx, pot) {
  const { sim } = cx; const i = sim.state.ind;
  const revItems = [['Personal income tax', i.taxIncome], ['Company tax', i.taxCompany], ['GST', i.taxGST], ['Excise & other', i.taxOther], ['Carbon', i.taxCarbon], ['Tariffs', i.taxTariff], ['Land & wealth', i.taxWealthLand]].filter(([, v]) => Number.isFinite(v) && Math.abs(v) > 0.05);
  const proj = h('div', { class: 'cx-proj' }, h('p', { class: 'muted' }, 'Projecting…'));
  const project = () => {
    try {
      const withP = sim.forecast(16, 0).central;
      const saved = sim.pending; sim.pending = null;
      const without = sim.forecast(16, 0).central;
      sim.pending = saved;
      const yrs = [3, 7, 11, 15];
      const row = (label, key, f, src) => h('tr', null, h('th', { scope: 'row' }, label), ...yrs.map((q) => h('td', { class: 'num' }, f(src[q]?.[key]))));
      const head = h('tr', null, h('th'), ...yrs.map((q) => h('th', { class: 'num' }, sim.dateOf(sim.state.t + q + 1).year)));
      const pf = (v) => (Number.isFinite(v) ? v.toFixed(1) + '%' : '—');
      mount(proj,
        h('table', { class: 'tbl cx-projtbl' }, h('thead', null, head), h('tbody', null,
          h('tr', { class: 'sub' }, h('th', { colspan: 5 }, sim.pending ? 'With your staged decisions' : 'Current settings')),
          row('Budget balance, % GDP', 'budgetGDP', pf, withP), row('Gross debt, % GDP', 'debtGDP', pf, withP), row('Real GDP growth', 'gdpGrowth', pf, withP), row('Unemployment', 'unemployment', pf, withP), row('CPI inflation', 'cpi', pf, withP),
          sim.pending ? [h('tr', { class: 'sub' }, h('th', { colspan: 5 }, 'Without staged decisions')), row('Budget balance, % GDP', 'budgetGDP', pf, without), row('Gross debt, % GDP', 'debtGDP', pf, without), row('Real GDP growth', 'gdpGrowth', pf, without)] : null)),
        h('p', { class: 'cx-help' }, 'Projections are model forecasts with no new shocks. They will be wrong: compare them later with outcomes to review forecast errors.'));
    } catch (e) { console.error(e); mount(proj, h('p', { class: 'muted' }, 'Projection unavailable.')); }
  };
  setTimeout(project, 0);
  cx.onStage(debounce(project, 350));
  return h('div', { class: 'cx-grid-2' },
    h('article', { class: 'cx-doc' },
      h('div', { class: 'cx-doc-stamp', 'aria-hidden': 'true' }, 'BUDGET'),
      h('p', { class: 'cx-doc-meta' }, `Budget statement · year to ${sim.dateLabel()}`),
      h('h3', null, i.budgetBalance >= 0 ? `Surplus of ${fmt.bn(i.budgetBalance)}` : `Deficit of ${fmt.bn(-i.budgetBalance)}`),
      h('table', { class: 'tbl cx-stmt' }, h('tbody', null,
        h('tr', { class: 'sub' }, h('th', { colspan: 2 }, 'Revenue')),
        revItems.map(([l, v]) => h('tr', null, h('td', null, l), h('td', { class: 'num' }, fmt.bn(v)))),
        h('tr', { class: 'tot' }, h('td', null, 'Total revenue'), h('td', { class: 'num' }, `${fmt.bn(i.revenue)} (${i.revenueGDP.toFixed(1)}% GDP)`)),
        h('tr', { class: 'sub' }, h('th', { colspan: 2 }, 'Expenses')),
        h('tr', null, h('td', null, 'Federal spending incl. transfers'), h('td', { class: 'num' }, `${fmt.bn(i.fedSpending)} (${i.spendingGDP.toFixed(1)}% GDP)`)),
        h('tr', null, h('td', null, 'of which debt interest'), h('td', { class: 'num' }, fmt.bn(i.interestCost))),
        h('tr', { class: 'tot' }, h('td', null, 'Budget balance'), h('td', { class: 'num' }, `${fmt.bn(i.budgetBalance)} (${i.budgetGDP.toFixed(1)}% GDP)`)),
        h('tr', null, h('td', null, 'Primary balance'), h('td', { class: 'num' }, i.primaryBalanceGDP.toFixed(1) + '% GDP')),
        h('tr', { class: 'sub' }, h('th', { colspan: 2 }, 'Balance sheet')),
        h('tr', null, h('td', null, 'Gross debt'), h('td', { class: 'num' }, `${fmt.bn(i.debt)} (${i.debtGDP.toFixed(0)}% GDP)`)),
        h('tr', null, h('td', null, '10-year bond yield'), h('td', { class: 'num' }, i.bondYield.toFixed(2) + '%')),
        h('tr', null, h('td', null, 'Debt-stabilising primary balance'), h('td', { class: 'num' }, i.debtStabilisingPB.toFixed(1) + '% GDP')),
      )),
      h('p', { class: 'cx-doc-foot' }, 'Simulated accounts. Not official data.')),
    h('div', { class: 'cx-stack' },
      card('Four-year projections', { kicker: 'Forward estimates' }, proj),
      card('Budget history', { kicker: '% of GDP' }, chart(sim, [{ key: 'budgetGDP', label: 'Budget balance' }, { key: 'debtGDP', label: 'Gross debt' }], { zero: true, height: 180 }))));
}

// ================================================================== Reserve Bank
const REGIMES = [['inflation_target', 'Flexible inflation targeting (2–3%)'], ['ngdp_level', 'Nominal GDP level targeting'], ['money_growth', 'Money growth rule (monetarist)'], ['fx_peg', 'Fixed exchange rate (peg to US$)']];

export function rbaReasoning(sim) {
  const prev = sim.state, p = sim.p, cal = sim.cal, ind = prev.ind, pol = sim.effectivePolicy;
  const gapEst = prev.gapEst ?? prev.gap;
  const piF = 0.5 * ind.cpi + 0.5 * (prev.piE + inflGap(gapEst, p) * 0.5);
  let env;
  try { env = sim.exo.expected(prev.t + 1, prev.t); } catch { env = { worldRate: 3.25 }; }
  let next = null;
  try { next = policyRule(prev, pol, p, cal, env); } catch { next = null; }
  const lines = [];
  if (pol.regime === 'inflation_target') {
    lines.push(`Inflation forecast one year ahead: ${piF.toFixed(1)}% (target midpoint ${p.piTarget}%).`);
    lines.push(`Staff estimate of the output gap: ${gapEst.toFixed(1)}% (the true gap is ${prev.gap.toFixed(1)}%: estimates are imperfect).`);
    lines.push(`Neutral nominal cash rate assumed: ${cal.neutralCash.toFixed(2)}%.`);
    if (prev.fsi > 45) lines.push(`Financial stability concerns (stress ${prev.fsi.toFixed(0)}) argue for lower rates.`);
  } else if (pol.regime === 'ngdp_level') lines.push(`Nominal GDP is ${(prev.ngdpGap ?? 0).toFixed(1)}% ${(prev.ngdpGap ?? 0) >= 0 ? 'above' : 'below'} its target path.`);
  else if (pol.regime === 'money_growth') lines.push(`Broad money is growing ${(ind.moneyGrowth ?? 6).toFixed(1)}% against a 6% rule.`);
  else lines.push(`Under the peg the cash rate follows world rates (${(env.worldRate ?? 0).toFixed(2)}%) plus a premium.`);
  lines.push('Decisions are smoothed and made in 25-basis-point steps.');
  return { piF, gapEst, next, lines };
}

export function rbaDept(cx) {
  const { sim } = cx; const ind = sim.state.ind; const pol = cx.pol();
  const role = roleOf(sim);
  const can = cx.can('monetary');
  const auto = pol.rbaMode === 'auto' && sim.profile.autonomousRBA;
  const r = rbaReasoning(sim);
  const era = sim.scenario.cmd?.era || {};
  const decisions = sim.log.filter((l) => l.type === 'rba' || (l.type === 'policy' && /cash rate|Reserve Bank/i.test(l.text || ''))).slice(-6).reverse();
  const control = [];
  if (role === 'pm' && sim.profile.autonomousRBA && !sim.scenario.cmd?.era?.governmentSetsRates) {
    control.push(h('div', { class: 'cx-seg', role: 'group', 'aria-label': 'Who sets the cash rate' },
      h('button', { class: 'btn small' + (auto ? ' gold' : ' ghost'), 'aria-pressed': String(auto), onClick: () => cx.stage({ rbaMode: 'auto' }, 'Reserve Bank returned to independence') }, 'Independent RBA'),
      h('button', { class: 'btn small' + (!auto ? ' gold' : ' ghost'), 'aria-pressed': String(!auto), onClick: () => cx.stage({ rbaMode: 'player', cashRate: sim.state.cash }, 'Government directs the cash rate') }, 'Direct the cash rate')),
    h('p', { class: 'cx-help' }, 'Directing the central bank is legal in this sandbox, but markets and households may doubt your commitment to low inflation.'));
  }
  return h('div', { class: 'cx-dept' },
    deptHead('Reserve Bank of Australia', 'Monetary policy', era.governmentSetsRates ? 'In this era there is no independent central bank and no inflation target: interest-rate settings are a government decision, taken on Treasury and Reserve Bank advice.' : auto ? 'The Reserve Bank Board sets the cash rate independently, responding to its forecasts of inflation and the labour market. It does not know the future.' : 'You set the cash rate. Monetary policy works with long and variable lags: most of the effect arrives within one to two years.'),
    h('div', { class: 'cx-grid-2' },
      h('div', { class: 'cx-stack' },
        card('Cash rate decision', { kicker: auto ? 'Board decision' : 'Your decision' },
          control,
          h('div', { class: 'cx-bigrate' }, h('span', { class: 'lbl' }, 'Cash rate target'), h('span', { class: 'val' }, ind.cash.toFixed(2) + '%'), h('span', { class: 'sub' }, `Real ${ind.realCash.toFixed(1)}% · Mortgage ${ind.mortgageRate.toFixed(2)}% · 10-yr ${ind.bondYield.toFixed(2)}%`)),
          auto ? [h('h4', null, 'Board reasoning for the next meeting'), h('ul', { class: 'cx-reason' }, r.lines.map((l) => h('li', null, l))),
            r.next !== null ? h('p', { class: 'cx-indicated' }, `Indicated decision next quarter: `, h('strong', null, `${r.next > ind.cash + 1e-9 ? 'raise to' : r.next < ind.cash - 1e-9 ? 'lower to' : 'hold at'} ${r.next.toFixed(2)}%`)) : null]
            : can ? [rangeCtl(cx, { label: 'Cash rate target', path: 'cashRate', min: 0.1, max: 18, step: 0.25, area: 'monetary', fmt: (v) => v.toFixed(2) + '%' }),
              h('p', { class: 'cx-help' }, `For reference, a mechanical rule would indicate about ${r.next !== null ? r.next.toFixed(2) : '—'}% (inflation forecast ${r.piF.toFixed(1)}%, estimated gap ${r.gapEst.toFixed(1)}%).`)]
              : lockedNote('The cash rate is set by the Reserve Bank.')),
        era.lockRegime ? card('Unconventional tools', { kicker: 'Not available in this era' }, lockedNote('Quantitative easing, forward guidance and modern liquidity facilities were not part of the policy toolkit of this period.')) : card('Unconventional tools', { kicker: 'Balance sheet and communication' },
          rangeCtl(cx, { label: 'Bond purchases (QE) / QT, % of GDP', path: 'qe', min: -10, max: 30, step: 1, area: 'monetary', fmt: (v) => (v >= 0 ? '' : '−') + Math.abs(v) + '% of GDP', help: 'Buying bonds lowers longer-term yields and tends to weaken the dollar; negative values shrink the balance sheet (QT).' }),
          rangeCtl(cx, { label: 'Forward guidance', path: 'forwardGuidance', min: -1, max: 1, step: 0.25, area: 'monetary', fmt: (v) => (v > 0 ? 'Low for longer ' : v < 0 ? 'Tightening bias ' : 'Neutral ') + `(${v.toFixed(2)})`, help: 'Signals about the future path of rates move borrowing costs today, if believed.' }),
          toggleCtl(cx, { label: 'Emergency liquidity facility for banks', path: 'emergencyLiquidity', area: 'monetary', help: 'Halves stress-driven funding spreads in a crisis; may encourage risk-taking.' })),
        card('Monetary policy framework', { kicker: 'Statement on the conduct of monetary policy', tools: legislated(cx, 'regime') },
          selectCtl(cx, { label: 'Regime', path: 'regime', area: 'regime', options: REGIMES, help: 'The framework guides the autonomous Board. A peg fixes the dollar and gives up independent monetary policy.' }),
          pol.regime === 'fx_peg' ? rangeCtl(cx, { label: 'Peg rate (US$ per A$)', path: 'fxPeg', min: 0.4, max: 1.1, step: 0.01, area: 'regime', fmt: (v) => 'US$' + v.toFixed(2) }) : null,
          !cx.can('regime') ? lockedNote(sim.scenario.cmd?.era?.lockRegime ? 'The framework of this era is fixed.' : 'Set by the government in agreement with the Board.') : null),
      ),
      h('div', { class: 'cx-stack' },
        card('Rates and inflation', { kicker: 'Monetary conditions' }, chart(sim, [{ key: 'cash', label: 'Cash rate' }, { key: 'cpi', label: 'CPI inflation' }, { key: 'inflationExpectations', label: 'Expectations', dash: '4 3' }, { key: 'mortgageRate', label: 'Mortgage rate', dash: '2 3' }], { bands: [{ from: 2, to: 3, label: 'target' }], height: 220 })),
        card('Recent decisions', { kicker: 'Minutes' }, decisions.length ? h('ul', { class: 'cx-loglist' }, decisions.map((d) => h('li', null, h('span', { class: 'cx-news-date' }, sim.dateLabel(d.t)), d.text))) : h('p', { class: 'muted' }, 'No changes to the cash rate yet.')),
        card('Banking system', { kicker: 'Financial stability' }, readouts([['Credit growth', fmtInd('creditGrowth', ind.creditGrowth)], ['Bank capital ratio', fmtInd('capitalRatio', ind.capitalRatio)], ['Loan arrears', fmtInd('arrears', ind.arrears)], ['Financial stress', ind.fsi.toFixed(0) + ' / 100', ind.fsi > 45 ? 'bad' : ''], ['Yield curve (10y − cash)', fmtInd('yieldCurve', ind.yieldCurve)], ['Broad money growth', fmtInd('moneyGrowth', ind.moneyGrowth)]]),
          chart(sim, [{ key: 'fsi', label: 'Financial stress' }, { key: 'creditGrowth', label: 'Credit growth %' }], { height: 150, compact: true })))));
}

// ================================================================== Housing & APRA
export function housingDept(cx) {
  const { sim } = cx; const i = sim.state.ind;
  if (!sim.profile.housing) return h('div', { class: 'cx-dept' }, deptHead('Housing & APRA', 'Housing', null), lockedNote('The housing module is switched off at this complexity level.'));
  return h('div', { class: 'cx-dept' },
    deptHead('Housing & prudential regulation', 'Housing ministry · APRA', 'Dwelling prices respond to interest rates, incomes, population and credit, with momentum and slow construction. APRA, not the RBA, sets lending standards for banks.'),
    h('div', { class: 'cx-grid-2' },
      h('div', { class: 'cx-stack' },
        card('Housing policy', { kicker: 'Commonwealth and states' },
          rangeCtl(cx, { label: 'First home buyer grant', path: 'fhbGrant', min: 0, max: 50, step: 5, fmt: (v) => `$${v}k`, help: 'Demand subsidies tend to be capitalised into prices when supply is slow to respond.' }),
          toggleCtl(cx, { label: 'Negative gearing allowed', path: 'negativeGearing' }), h('div', { class: 'cx-leg-row' }, legislated(cx, 'negativeGearing')),
          toggleCtl(cx, { label: 'Ban foreign purchases of established dwellings', path: 'foreignBuyerBan' }),
          rangeCtl(cx, { label: 'Planning and zoning reform', path: 'planningReform', min: 0, max: 1, step: 0.1, fmt: pctF(0), help: 'Needs state cooperation. Raises supply only after a delay.' }),
          rangeCtl(cx, { label: 'Replace stamp duty with land tax', path: 'stampDutySwitch', min: 0, max: 1, step: 0.1, fmt: pctF(0) }),
          toggleCtl(cx, { label: 'Rent caps', path: 'rentCap', help: 'Protects sitting tenants but can reduce rental supply over time.' })),
        card('APRA macroprudential settings', { kicker: 'Australian Prudential Regulation Authority' },
          rangeCtl(cx, { label: 'Mortgage serviceability buffer', path: 'serviceabilityBuffer', min: 0, max: 6, step: 0.5, area: 'apra', fmt: (v) => v.toFixed(1) + ' pts' }),
          toggleCtl(cx, { label: 'Debt-to-income limit on new loans', path: 'dtiLimit', area: 'apra' }),
          rangeCtl(cx, { label: 'Extra bank capital requirement', path: 'capitalRequirement', min: 0, max: 4, step: 0.5, area: 'apra', fmt: (v) => '+' + v.toFixed(1) + ' pts' }),
          !cx.can('apra') ? lockedNote('Not available in this role.') : null)),
      h('div', { class: 'cx-stack' },
        card('Housing market', { kicker: 'Prices, rents, debt' },
          readouts([['Dwelling prices, y/y', fmtInd('dwellingPriceYoY', i.dwellingPriceYoY)], ['Price-to-income', fmtInd('priceToIncome', i.priceToIncome)], ['Vs fundamentals', fmtInd('dwellingOvervaluation', i.dwellingOvervaluation)], ['Rent inflation', fmtInd('rentInflation', i.rentInflation)], ['Rental vacancy', fmtInd('vacancyRate', i.vacancyRate)], ['Household debt / income', fmtInd('householdDebtIncome', i.householdDebtIncome)], ['Mortgage stress', fmtInd('mortgageStress', i.mortgageStress)], ['Completions', fmtInd('completions', i.completions)]]),
          chart(sim, [{ key: 'dwellingPriceYoY', label: 'Dwelling prices y/y' }, { key: 'rentInflation', label: 'Rents y/y' }, { key: 'mortgageRate', label: 'Mortgage rate', dash: '3 3' }], { zero: true, height: 190 })),
        card('Leverage', { kicker: 'Household balance sheets' }, chart(sim, [{ key: 'householdDebtIncome', label: 'Debt to income %' }], { height: 150, compact: true })))));
}

// ================================================================== Trade & AUD
export function tradeDept(cx) {
  const { sim } = cx; const i = sim.state.ind;
  const R = sim.state.regions;
  let exposure = null;
  if (R) {
    const INDS = Object.entries(R.industries).sort((a, b) => b[1].va - a[1].va).slice(0, 8);
    exposure = barChart(INDS.map(([id, v]) => ({ label: id, value: v.growth, color: v.growth >= 0 ? 'var(--good)' : 'var(--bad)' })), { format: (v) => v.toFixed(1) + '%', ariaLabel: 'Industry growth' });
  }
  return h('div', { class: 'cx-dept' },
    deptHead('Trade & the Australian dollar', 'Department of Foreign Affairs and Trade', 'The dollar floats in response to interest-rate differentials and commodity prices. A strong dollar lowers import prices but hurts trade-exposed industries.'),
    h('div', { class: 'cx-grid-2' },
      h('div', { class: 'cx-stack' },
        card('Trade policy', { kicker: 'Tariffs and access' },
          rangeCtl(cx, { label: 'Average tariff on imports', path: 'tariff', min: 0, max: 25, step: 0.5, fmt: numF(1, '%'), help: 'Protects import-competing manufacturing, but raises costs and prices and lowers efficiency over time.' }),
          h('div', { class: 'cx-leg-row' }, legislated(cx, 'tariff'))),
        card('External accounts', { kicker: 'Balance of payments' },
          readouts([['A$ (US$)', fmtInd('aud', i.aud)], ['Trade-weighted index', fmtInd('twi', i.twi)], ['Terms of trade', fmtInd('termsOfTrade', i.termsOfTrade)], ['Commodity prices', fmtInd('commodityPrices', i.commodityPrices)], ['Exports', fmt.bn(i.exports)], ['Imports', fmt.bn(i.imports)], ['Current account', fmtInd('currentAccountGDP', i.currentAccountGDP) + ' GDP'], ['Net foreign liabilities', fmtInd('niipGDP', i.niipGDP) + ' GDP'], ['World growth', fmtInd('worldGrowth', i.worldGrowth)], ['World interest rate', i.worldRate.toFixed(2) + '%']])),
        exposure ? card('Largest industries: output growth', { kicker: 'Over the year' }, exposure) : null),
      h('div', { class: 'cx-stack' },
        card('Exchange rate and terms of trade', { kicker: 'Markets' }, chart(sim, [{ key: 'twi', label: 'TWI' }, { key: 'termsOfTrade', label: 'Terms of trade' }, { key: 'commodityPrices', label: 'Commodity prices', dash: '3 3' }], { height: 200 })),
        card('Exports and imports', { kicker: '$bn a year, real' }, chart(sim, [{ key: 'exports', label: 'Exports' }, { key: 'imports', label: 'Imports' }], { height: 170 })))));
}

// ================================================================== Population
export function populationDept(cx) {
  const { sim } = cx; const i = sim.state.ind; const pol = cx.pol();
  const cohorts = sim.state.cohorts;
  const mix = pol.migrationMix || {};
  const tot = Object.values(mix).reduce((a, b) => a + b, 0) || 1;
  const mixCtl = Object.keys(mix).map((k) => rangeCtl(cx, { label: `${k[0].toUpperCase() + k.slice(1)} share of migration`, path: 'migrationMix.' + k, min: 0, max: 0.8, step: 0.01, fmt: (v) => (v / tot * 100).toFixed(0) + '%' }));
  return h('div', { class: 'cx-dept' },
    deptHead('Population & migration', 'Department of Home Affairs', 'Migration expands labour supply and demand at the same time, and adds to housing demand. Its composition matters for participation and skills.'),
    h('div', { class: 'cx-grid-2' },
      h('div', { class: 'cx-stack' },
        card('Migration programme', { kicker: 'Planning levels' },
          rangeCtl(cx, { label: 'Net overseas migration target', path: 'nom', min: 0, max: 600, step: 10, fmt: (v) => `${v}k a year` }),
          toggleCtl(cx, { label: 'Cap international student numbers', path: 'studentCap' }),
          h('details', { class: 'cx-details' }, h('summary', null, 'Migration mix'), mixCtl, h('p', { class: 'cx-help' }, 'Shares are normalised to sum to 100%.'))),
        card('Retirement', { kicker: 'Ageing' }, rangeCtl(cx, { label: 'Pension eligibility age', path: 'pensionAge', min: 60, max: 72, step: 1, fmt: (v) => v + ' years' }), h('div', { class: 'cx-leg-row' }, legislated(cx, 'pensionAge')))),
      h('div', { class: 'cx-stack' },
        card('Population', { kicker: 'Demography' },
          readouts([['Population', (i.pop).toFixed(2) + 'm'], ['Growth', fmtInd('popGrowth', i.popGrowth)], ['Net overseas migration', fmtInd('nom', i.nom)], ['Dependency ratio', fmtInd('dependency', i.dependency)], ['Aged 65+', fmtInd('ageingShare', i.ageingShare)], ['Participation', fmtInd('participation', i.participation)]]),
          cohorts ? barChart(['0–14', '15–24', '25–54', '55–64', '65+'].map((l, k) => ({ label: l, value: cohorts[k], note: cohorts[k].toFixed(2) + 'm' })), { ariaLabel: 'Population by age (millions)' }) : null),
        card('Population growth and migration', { kicker: 'History' }, chart(sim, [{ key: 'popGrowth', label: 'Population growth %' }], { height: 160 })))));
}

// ================================================================== Structural reform
export function structuralDept(cx) {
  const { sim } = cx; const i = sim.state.ind; const pot = i.potentialGDP * i.P / 100;
  const sl = (label, path, help, o = {}) => rangeCtl(cx, { label, path, min: o.min ?? -1, max: o.max ?? 1, step: o.step ?? 0.1, fmt: o.fmt || signedF(1), help });
  return h('div', { class: 'cx-dept' },
    deptHead('Structural reform', 'Productivity Commission · Fair Work · ACCC', 'Supply-side policies change potential output and the natural rate of unemployment, usually slowly. Their effects depend on governance and on how they interact.'),
    h('div', { class: 'cx-grid-2' },
      h('div', { class: 'cx-stack' },
        card('Markets and ownership', { kicker: 'Competition and regulation', tools: legislated(cx, 'competition') },
          sl('Competition policy (−1 permissive, +1 strong antitrust)', 'competition', 'Stronger competition policy lowers markups and raises efficiency, but can deter some scale investment.'),
          sl('Regulation (−1 heavy, +1 radical deregulation)', 'deregulation', 'Deregulation can lift productivity, but combined with weak competition it may entrench incumbents and raise financial risk.'),
          sl('Ownership (−1 privatisation, +1 public ownership)', 'publicOwnership', 'Efficiency of public enterprises depends on administrative capacity and governance.'),
          sl('Labour market (−1 centralised, +1 decentralised bargaining)', 'labourReform'),
          rangeCtl(cx, { label: 'Minimum wage relative to baseline', path: 'minimumWage', min: -20, max: 30, step: 1, area: 'gov', fmt: signedF(0, '%'), help: 'Set by the Fair Work Commission; the government can make submissions. Higher floors raise low incomes but may raise structural unemployment.' })),
        card('Energy and technology', { kicker: 'Long-term transition' },
          rangeCtl(cx, { label: 'Energy market and renewables reform', path: 'energyReform', min: 0, max: 1, step: 0.1, fmt: pctF(0) }),
          rangeCtl(cx, { label: 'Automation incentives', path: 'automationIncentive', min: 0, max: 1, step: 0.1, fmt: pctF(0) })),
        card('Supply-side programmes', { kicker: 'Multi-year investment ($bn a year)' },
          rangeCtl(cx, { label: 'Infrastructure programme', path: 'programmes.infrastructure', min: 0, max: 0.02, step: 0.001, area: 'fiscal', fmt: (v) => fmt.bn(v * pot) }),
          rangeCtl(cx, { label: 'Training programme', path: 'programmes.training', min: 0, max: 0.01, step: 0.0005, area: 'fiscal', fmt: (v) => fmt.bn(v * pot) }),
          rangeCtl(cx, { label: 'Research programme', path: 'programmes.research', min: 0, max: 0.01, step: 0.0005, area: 'fiscal', fmt: (v) => fmt.bn(v * pot) }))),
      h('div', { class: 'cx-stack' },
        card('Supply side of the economy', { kicker: 'Capacity' },
          readouts([['Potential growth', fmtInd('potentialGrowth', i.potentialGrowth)], ['Productivity growth', fmtInd('productivityGrowth', i.productivityGrowth)], ['Natural rate of unemployment', fmtInd('naturalRate', i.naturalRate)], ['Structural unemployment', fmtInd('structural', i.structural)], ['Human capital index', fmtInd('humanCapital', i.humanCapital)], ['Emissions', fmtInd('emissions', i.emissions)]]),
          chart(sim, [{ key: 'productivityGrowth', label: 'Productivity growth' }, { key: 'potentialGrowth', label: 'Potential growth', dash: '4 3' }], { zero: true, height: 180 })),
        card('Natural rate and emissions', { kicker: 'Long-run outcomes' }, chart(sim, [{ key: 'naturalRate', label: 'Natural rate %' }, { key: 'unemployment', label: 'Unemployment %', dash: '3 3' }], { height: 160 })))));
}

// ================================================================== Strategy: philosophy challenges
export function strategyDept(cx) {
  const { sim } = cx;
  const chosen = sim.scenario.cmd?.philosophy || cx.ui.philosophy || null;
  const list = PHILOSOPHIES || [];
  if (!list.length) return h('div', { class: 'cx-dept' }, deptHead('Economic strategy', 'Philosophy challenges', null), h('p', { class: 'muted' }, 'Philosophy content is not available in this build.'));
  const cur = list.find((p) => p.id === chosen);
  let score = null;
  if (cur?.score) { try { score = cur.score(sim.history); } catch (e) { console.error(e); } }
  return h('div', { class: 'cx-dept' },
    deptHead('Economic strategy', 'Philosophy challenges', 'Govern according to a tradition, judged by its own criteria of success. A package of settings is a simplification: it does not reproduce a whole school of thought.'),
    h('p', { class: 'callout' }, PHILOSOPHY_NOTE || ''),
    cur ? card(`Current challenge: ${cur.title}`, { kicker: cur.tradition },
      h('p', null, cur.summary), h('p', null, h('strong', null, 'Success by its own criteria: '), cur.successCriteria),
      score ? h('div', { class: 'cx-score' }, h('div', { class: 'cx-score-total' }, h('span', null, Math.round(score.total)), h('small', null, '/100')),
        h('table', { class: 'tbl' }, h('tbody', null, score.components.map((c) => h('tr', null, h('td', null, c.label), h('td', { class: 'num' }, Number.isFinite(c.value) ? c.value.toFixed(1) + ' ' + c.unit : '—'), h('td', { class: 'num' }, Math.round(c.score))))))) : null,
      h('details', { class: 'cx-details' }, h('summary', null, 'Debates and critiques'), h('ul', null, [...(cur.debates || []), ...(cur.critiques || [])].map((d) => h('li', null, d)))),
      h('p', { class: 'cx-help' }, cur.caveat || '')) : null,
    h('div', { class: 'cx-phil-grid' }, list.map((p) => h('article', { class: 'cx-phil' + (p.id === chosen ? ' on' : '') },
      h('span', { class: 'kicker' }, p.tradition), h('h4', null, p.title), h('p', null, p.summary),
      p.commitments?.length ? h('ul', { class: 'small' }, p.commitments.slice(0, 4).map((c) => h('li', null, c))) : null,
      h('button', { class: 'btn small' + (p.id === chosen ? ' gold' : ''), onClick: () => {
        sim.scenario.cmd = { ...(sim.scenario.cmd || {}), philosophy: p.id };
        cx.ui.philosophy = p.id;
        const pk = structuredClone(p.policy || {});
        if (!cx.can('monetary')) { delete pk.rbaMode; delete pk.cashRate; }
        if (!cx.can('fiscal')) { for (const k of Object.keys(pk)) if (k !== 'rbaMode' && k !== 'regime' && k !== 'qe' && k !== 'forwardGuidance') delete pk[k]; }
        cx.stage(pk, `Policy package: ${p.title}`);
        cx.refresh();
      } }, p.id === chosen ? 'Re-stage package' : 'Adopt this challenge')))));
}
