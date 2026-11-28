# Interface contract for parallel development

Project root: `/home/user/commonwealth`. Plain ES modules, no framework, no runtime dependencies.
The build (`node tools/build.mjs`) bundles `src/main.js` with esbuild into one offline HTML file.
Everything must work offline under `file://`: no fetch, no external URLs, no `import()` of remote code.

## Ownership (do not edit files you do not own; ask the integrator instead)

| Owner | Files |
|---|---|
| Integrator (main thread) | `src/engine/{model,sim,params,policies,exogenous,events,indicators,rng,tax,demography}.js`, `src/ui/**`, `src/styles/**`, `src/main.js`, `tools/build.mjs` |
| Content agent | `src/content/glossary.js`, `src/content/questions.js`, `src/content/transmission.js`, `src/content/encyclopaedia.js` |
| Missions agent | `src/content/missions.js`, `src/content/lessons.js`, `src/content/presets.js`, `src/edu/objectives.js`, `src/edu/reflection.js`, `tests/missions.test.mjs` |
| Systems agent | `src/engine/ext/*.js`, `src/data/industries.js`, `src/data/states.js`, `src/content/advisers.js`, `src/content/philosophies.js`, `tests/ext.test.mjs` |
| QA agent | `tests/engine.test.mjs`, `tests/education.test.mjs`, `tests/longrun.test.mjs`, `src/engine/housing.js`, `src/engine/finance.js` (calibration only), `docs/TESTING.md` |

## Engine API (src/engine/sim.js)

```js
import { Simulation } from './engine/sim.js';
const sim = new Simulation(scenario);   // scenario schema below
sim.state            // current quarter state; sim.state.ind = indicator object (see indicators.js)
sim.history          // array of indicator records (first 8 are synthetic pre-history, flagged synthetic:true)
sim.policy           // applied policy (see policies.js defaultPolicy())
sim.stage({ cashRate: 2.5 }, note)   // stage a change (applied on next step)
sim.unstage()
sim.preview()        // { cBase, cNew, sBase, sNew }: next quarter with/without staged policy (exact in Foundations)
sim.step()           // advance one quarter
sim.news             // [{t, kind:'event'|'endogenous', id, title, headline, body, teach, major}]
sim.policyHistory    // [{t, date, changes:[{key, from, to, label}], note}]
sim.log              // chronological activity log
sim.serialize() / Simulation.deserialize(obj) / sim.clone()
sim.dateLabel(t)     // 'March quarter 2027'
sim.profile          // resolved complexity profile flags (params.js PROFILES)
sim.p                // resolved parameters
```

Key indicator ids (all in `sim.state.ind`): `gdpGrowth` (% y/y), `cpi` (% y/y), `unemployment`, `cash`,
`outputGap`, `priceLevel`, `realGDP` ($bn/yr), `potentialGDP`, `consumption`, `investment`, `government`,
`exports`, `imports`, `netExports`, `mortgageRate`, `budgetGDP`, `debtGDP`, `cyclical`, `naturalRate`,
`structural`, `frictional`, `inflationExpectations`, `aud`, `dwellingPrices`, `dwellingPriceYoY`,
`householdDebtIncome`, `fsi`, `condition` ('RECESSION' | 'STAGFLATION' | 'OVERHEATING' | 'SLOWDOWN' | 'STEADY GROWTH' | 'BOOM' | 'LOW INFLATION').
Full list: `INDICATORS` in `src/engine/indicators.js`.

## Scenario schema

```js
{
  id, title, profile: 'foundations'|'policymaker'|'commonwealth',
  seed: 12345, start: { year: 2027, q: 1 },
  lags: 'none'|'simple'|'realistic',
  init: { growth, inflation, unemployment, cash, confHalfLife, cost, debtGDP, uStar },
     // the engine back-solves a demand shift so quarter 0 shows exactly these values;
     // the shift decays with half-life confHalfLife quarters (larger = more persistent problem)
  policy: { ...partial policy overrides },
  profileOverrides: { fxFloat: true, housing: true, autonomousRBA: true, randomEvents: false, ... },
  scripted: [ { t: 2, id: 'energy_crisis', mag: 1, dur: 6 } ],   // ids from engine/events.js EVENTS
  randomEvents: false, noise: 0, eventFrequency: 0.6,
  params: { mpc: 0.8 }                                               // optional parameter overrides
}
```

## Foundations policy levers (keys in sim.policy)

- `purchasesAdj` – extra government purchases, share of potential GDP (0.01 ≈ $27bn a year)
- `incomeTax` – average income tax rate (default 0.235)
- `transfersAdj` – extra transfer payments, share of potential GDP
- `cashRate` – cash rate target, %
- `programmes: { infrastructure, training, research }` – supply-side programmes, share of potential GDP
- `serviceabilityBuffer` – APRA lending standard (housing missions)
- `lab: { confC, confB, exports, importPrice, costs, productivity, labour }` – hypothetical conditions
  (NOT policy instruments; UI labels them as such)

## Extension contract (Systems agent)

```js
import { Simulation } from '../sim.js';
Simulation.registerExtension({
  id: 'regions',
  when: (profile) => profile.regions,          // optional
  init(sim, state0) {},                        // called once after quarter 0 is built
  finalize(sim, prev, ctx, state, isInit) {},  // called every quarter after national accounts are final
});
```
Extensions must reconcile to national totals (e.g. state GSP sums to `state.Y`), may add `state.regions`,
`state.industries`, `state.households`, `state.politics`, and add indicators into `state.ind`.
They must not change national aggregates. Register them from `src/engine/ext/index.js`.

## Content schemas

Glossary entry: `{ id, term, plain, university, example, related: [ids], diagram?: string, misconception?: string, translations?: { zh, vi, ne, hi, ja, ko, ar, bn, pa, id }, translationStatus: 'machine-draft' }`

Question: `{ id, type: 'mcq'|'tf'|'match'|'sequence'|'term'|'scenario'|'misconception'|'short'|'policy',
  module: 1..11, concepts: [string], difficulty: 1..3, prompt, options?: [string], answer, explain,
  misconceptions?: { [optionIndex]: string }, pairs?: [[left,right]], items?: [string] (sequence in correct order),
  modelAnswer?, rubric?: [string] }`

Transmission chain: `{ id, title, trigger: { key, direction }, steps: [ { id, variable, plain, university, advanced, indicator? } ] }`

Mission: see `docs/CONTRACT.md#missions` in missions.js header (owned by the Missions agent).

## UI layer (added by integrator)

Shell: `src/ui/app.js` (`app.go(name, params)`, `app.register(name, fn)`, `modal`, `toast`, `confirmBox`, `term(id)`, `showTerm`, `sound`, `app.settings`, `app.setting(key)`, `app.progress`, `app.recordConcept`, `app.unlock`).
DOM: `src/ui/dom.js` (`h(tag, attrs, ...children)` creates HTML or SVG; `mount`, `fmt`, `download`, `readFile`, `store`, `md`).
Charts: `src/ui/chart.js` `lineChart({history, series:[{key,label,dash?,transform?}], bands, markers, fan, dateLabel, zero, height, unit})`, `barChart(items)`.
AD–AS: `src/ui/adas.js` `adasDiagram({before:{c,sol}, after:{c,sol}, showLRAS, title})` using `sim.preview()` contexts; `decomposeShift`.
Other diagrams: `src/ui/diagrams.js` `extraDiagram(kind, sim)` for cycle|phillips|cross|basket|unemployment|fx|housing.
Foundations play: `app.go('foundations', { mission })` takes any mission-shaped object (see missions.js schema).
Report card: `src/ui/report.js` `buildResult(...)` returns the student result JSON (`format: 'commonwealth-result'`).
Styles: `src/styles/*.css`, tokens in `00-base.css` (`--bg --panel --panel-2 --line --ink --ink-2 --ink-3 --gold --accent --good --warn --bad --fiscal --rba --s1..s6`), components `.btn(.primary|.gold|.ghost|.small) .panel .panel-head .tabs/.tab(.on) .tbl .kv .chips/.chip .callout .page .page-head .row .two .kicker .muted .small`.
`document.documentElement.dataset.mode` is 'command' (dark navy/gold) for setup/command/historical/lab/lecturer/menu/saves and 'foundations' (parchment) otherwise.
UI modules owned by UI agents export `register(app)` and call `app.register('<screen>', fn)`; a screen fn receives `(root, params, app)` and may return a cleanup function.
Build: `node tools/build.mjs` → `dist/commonwealth.html`. Embedded activities: the page contains `<script id="cw-embed" type="application/json">`; `window.__CW_SOURCE__` holds the pristine HTML so an exporter can replace the embed JSON and download a standalone file.
