# CLAUDE.md — working on COMMONWEALTH

Browser-based Australian macroeconomic simulation, teaching tool and grand-strategy game.
Plain ES modules, no framework, no runtime dependencies. Everything must run offline from a single
HTML file opened via `file://`: no network requests, no external fonts or CDNs, no backend.

## Commands

- `npm install` (installs esbuild only)
- `npm run build` → `dist/commonwealth.html` (single file, CSS and JS inlined). `--dev` skips minify.
- `npm test` → `node --test tests/*.test.mjs` (engine, education, missions, extensions, long-run)
- `npm run test:browser` → Playwright under `file://` (`SHOTS=dir` saves screenshots). Chromium must
  already be installed; the build must be current.

## Layout

- `src/engine/` the model. `sim.js` (Simulation class: step, preview, stage, serialize, clone,
  forecast), `model.js` (calibrate, prepare, demandAt/adOutput/srasPrice, solve, finalize),
  `params.js` (PARAMS, PARAM_META, LAG_PRESETS, PROFILES), `policies.js` (defaultPolicy and
  instruments), `events.js`, `exogenous.js` (counter-based shocks), `indicators.js`, `housing.js`,
  `finance.js`, `tax.js`, `demography.js`, `ext/` (regions, households, politics extensions that
  reconcile to national totals).
- `src/content/` glossary, questions, transmission chains, encyclopaedia, missions, lessons,
  presets, advisers, philosophies, historical scenarios.
- `src/edu/` objectives and performance scoring, predictions, reflection.
- `src/ui/` screens; `app.js` is the shell (screens, settings, progress, modal, toast, glossary
  popovers); `dom.js` has `h()` and formatting; `chart.js`, `adas.js`, `diagrams.js` draw from
  simulation data.
- `src/styles/` CSS, concatenated in file-name order: `00-base` (tokens: Art Pack palette, fonts,
  themes), `10-components`, `15-deco` (design-system components), `20-screens`, `25-menu`,
  `30-command` (departments), `35-shell` (operations-centre layout), `40-teach`, `45-foundations`,
  `50-living` (living map), `51-world` (v0.3 world furniture), `52-districts`, `55-stories`,
  `60-institutions`.
- `assets/` artwork, fonts and sprites; declared once in `src/assets/manifest.js`, read at runtime via
  `src/assets/registry.js` (`asset(id)`, `loadImage(id)`, `artImg(id)`). The build embeds every
  declared file that exists; `--no-embed` writes `dist/commonwealth-lean.html` that loads `assets/`
  from disk. `docs/ART_ASSET_MANIFEST.md` specifies the artwork still to come. Art Pack 02 sprite
  sheets are `kind: 'sprite'` records with a `sheet` layout; `src/assets/sheets.js` maps stages to cells
  and checks deliveries (`tools/e2e/art-sample.cjs`). Only the houses are wired so far.
- `src/ui/menu.js` cinematic title screen; `src/ui/command.js` the operations centre (top
  indicators, department rail, stage with the living map and department dossiers, situation room,
  bottom time bar); `src/ui/living/` the Living Australian Economy layer; `src/ui/icons.js` line icons.
- `src/world/` (v0.3) the persistent world, pure and DOM-free: `development.js` folds the history
  into development frames (dwelling stock, public and private capital x industry value added,
  emissions intensity, productivity proxy) and site stages; `activity.js` industry activity and the
  economic climate; `sites.js` development sites on the painting; `maps.js` base paintings.
  The world is a pure function of `sim.history`: reproducible, save/load safe, never from staged
  policy. `src/assets/sprites.js` is the central sprite registry (art ids match
  `docs/ART_PACK_02.md`); `src/ui/living/world/` holds the camera, renderer, procedural placeholder
  sprites and quality presets (`visualPrefs(app.settings)`); `transmission.js` the Decisions in
  motion view; `worldCompare.js` the Lab's side-by-side worlds; `districts/` close-ups;
  `src/ui/stories/` Foundations stories; `src/ui/institutions/` Policymaker scenes;
  `src/ui/mainstreet/` Main Street, Foundations missions played as a town game (`chapters.js` holds
  one chapter per playable mission: cards, residents, dispatches, scoring; `game.js` is pure
  and reads only `sim.state.ind`/`sim.history`; `town.js` draws; missions listed in `PLAYABLE` in
  `campaign.js` open there, with the classic dashboard one tap away).
- `src/ozbot/` the OzBot shared economy: a monthly layer around the quarterly engine for the OzBot
  multi-simulator (calendar, RBA meetings, AI Treasurer, commodity basket, weather, sub-game snapshots).
  Nothing in `src/ui/` or `src/main.js` may import it, and it must not change standalone behaviour: new
  engine terms it needs go behind `profile.subgameFeedback`. See `docs/OZBOT_ECONOMY.md`.
  `npm run ozbot` runs it in the terminal; `npm run build:ozbot` bundles it; `tests/ozbot.test.mjs` tests it.
- `tests/regression.test.mjs` proves the engine reproduces the v0.2 fingerprints in
  `tests/fixtures/engine-v0.2-baseline.json`; only reporting-only indicators may be added.
- `tools/build.mjs` bundles; missing optional content modules are stubbed with a warning.
- `docs/` SPEC (the original brief), CONTRACT (module interfaces), ECONOMIC_MODEL, TESTING, etc.

## Rules

- The AD–AS diagram must be drawn from the simulation's own context (`sim.preview()` /
  `sim.ctx`). Never draw decorative curves that contradict the simulated outcome.
- Foundations must stay controlled: the RBA does not move unless the student moves it; no noise or
  random events unless a lecturer scripts them. Use `PROFILES` flags rather than UI hiding.
- Accounting identities must hold; extensions must reconcile to national totals.
- Counterfactual branches must share exogenous shocks (use the counter-based RNG; never
  `Math.random()` inside the engine).
- Changing engine coefficients can break mission calibration: run `tests/missions.test.mjs`.
- Do not fabricate statistics or quotes. Starting values are fictional teaching values; synthetic
  data is labelled synthetic. Advisers are fictional; real economists appear only as influences.
- Student data stays in the browser (localStorage, file downloads).
- Australian spelling in user-facing text.
- Art: never paint or bake text into artwork; never alter the paintings (animate in separate
  overlays); the living-economy painting is artistic, not cartographic, so keep accurate geography in
  the analytical atlas (`mapDept`) and never draw state boundaries on the painting. Animation must be
  driven by simulation variables already in `sim.state.ind` / `sim.ctx.env` and must not imply local
  outcomes the model does not compute. Every screen must work with art missing and with reduced
  motion.
- World development must come from modelled stocks or cumulative flows; where none exists use a
  labelled illustrative proxy. Weather appears only from exogenous weather shocks, never from
  economic management. Cinematics are optional and off under reduced motion.
