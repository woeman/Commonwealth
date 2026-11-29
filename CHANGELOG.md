# Changelog

## Unreleased (0.3.2) · Foundations lesson readiness and the first Art Pack 02 sample

- **OzBot shared economy module** (`src/ozbot/`, `docs/OZBOT_ECONOMY.md`). A monthly layer around the
  quarterly engine for the OzBot multi-simulator: calendar, eight Reserve Bank meetings a year, an AI
  Treasurer, a commodity basket, weather, sub-game snapshots and reports, a news log and one save
  object. The standalone game does not import it and behaves exactly as before. The engine gains
  three inert hooks for hosts (`sim.injectEvent`, a first-quarter weight on scripted events, and
  feedback terms behind `profile.subgameFeedback`), and the autonomous government's rules move from
  `src/ui/command/autogov.js` to `src/engine/autofiscal.js` unchanged. `tests/ozbot.test.mjs` adds 31 tests.
- **Main Street: Missions 2 and 3 as games** (`src/ui/mainstreet/chapters.js`). Each playable
  mission is now a chapter (cards, residents, Gazette dispatches, calls, scoring) on the shared
  Main Street screen. *The Inflation Crisis* puts Wattle Bend in a boom: one card a quarter (lift
  the cash rate a half or a full point, defer the stadium, raise income tax, hold, later ease), with
  a home loan rate on the street, help-wanted signs while unemployment is below 5%, and four
  residents who read jobs, café costs, mortgage rates and real deposit rates. Over-tightening
  crashes the boom; one small rise is not enough. *The Stagflation Dilemma* deals two hands each
  quarter, one Reserve Bank card and one Treasury card (public works, energy bill relief, skills,
  research and grid upgrades, wind back, hold), so the "no single tool" lesson is the mechanic.
  Power lines pulse with the energy price index and an illustrative household power bill is scaled
  from it. Each reveal compares inflation and unemployment with holding steady. Cards are ordinary
  instruments within each mission's own list, so calibration and report cards are unchanged; the
  campaign's Main Street panel lists all three. `tests/mainstreet-chapters.test.mjs` checks that
  measured plans earn three stars, idle and over-tightening plans do not, and no single-hand plan
  wins Mission 3; `tools/e2e/mainstreet.cjs` plays all three on desktop and phone.
- **Laboratory conditions now count as staged changes in Foundations** (`src/ui/stories/decision.js`).
  Before, moving a laboratory slider showed "No policy changes staged", no projection, no story and
  no recorded outcome; the energy-cost, export-collapse and productivity stories could never play.
  Hypothetical conditions are labelled as such in the decision record and the outcome, and they do
  not trigger the institution prediction round or the "justify your decision" prompt.
- **Profile-gated stories**: story selection passes the activity's profile to `chainFor`, so Mission 6
  (housing on) offers the housing channel and a floating-dollar activity the exchange-rate chain.
- **Explanations**: the APRA serviceability buffer is attributed to APRA (it was marked as fiscal
  policy in Mission 6's predictions); a fiscal plus supply-side mix is no longer explained as a cash
  rate change; "RBA Board" becomes the Monetary Policy Board in Foundations text; Mission 1c no longer
  says "fiscal acts faster" without saying it holds only once a measure is legislated. The fiscal and
  monetary panels gain a "How it works" note (tool, channel, timing) whose timing sentence is read
  from the activity's own lag parameters.
- **Art Pack 02 pipeline, one family**: the detached houses (`sprite.bld.houses` and its pad) are
  declared in the manifest with their sheet layout (awaited: until the files arrive the procedural
  placeholder is drawn). `src/assets/sheets.js` maps engine stages to sheet cells, places cells by
  their anchor and runs the delivery-checklist checks; the renderer draws pads under shadows and
  structures from sheets when loaded (`sheetLoader.js`). `tools/art/` holds a calibration harness;
  `tools/e2e/art-sample.cjs` checks a delivery (or the placeholder calibration sample in
  `tests/fixtures/art/`, which is the procedural art re-cut into the sheet layout, not commissioned
  art) and saves phone-width calibration crops. The build accepts `CW_ASSETS_EXTRA` and `CW_OUT`.
- Engine unchanged (regression fingerprints pass); 222 unit tests.
- **Five more laboratory stories** (`src/content/transmission.js`, beats in `src/ui/stories/script.js`):
  a boom in export demand, a fall and a rise in household confidence, and a fall and a rise in business
  confidence. Every laboratory condition with a demand or supply story now has one (import prices and
  labour supply still have none and show none). Confidence stories say what the model does: household
  confidence scales the share of income spent, business confidence scales desired investment.
- **Guided lessons on a phone** (`lessonScreen` in `src/ui/screens.js`). "Advance one quarter" steps
  now wait for an Advance button instead of advancing as the step opens; a step that asks the student
  to predict a staged change keeps the shift off the diagram until they answer; after advancing, the
  diagram shows last quarter's before and after rather than a single point; a staged laboratory change
  is named as a hypothetical condition and plays its town story. On phones the diagram sits above the
  text with compact numbers and the step's buttons stay at the bottom of the screen. Lesson text no
  longer says "Open the Economic Laboratory" (there is none on that screen), and the last step of
  Module 2 no longer shifts AD while asking about a movement along it. `tools/e2e/lessons.cjs`.
- **Main Street on a phone**: the town scrolls back into view when a quarter is played, so the
  player sees the street react (it was scrolled off screen below the cards); a player who held steady
  is no longer told "had you held steady"; the unemployment call no longer repeats the jobs line.
- Story labels near the edge of a narrow stage (households, the RBA) are nudged inside instead of
  being cut off.
- **Main Street: Mission 1a as a game** (`src/ui/mainstreet/`, prototype). The Foundations recession
  mission now opens on Wattle Bend, a fictional timber town drawn in code. Each quarter the player
  plays one policy card (rail link, schools and roads, tax cut, hold, wind back), makes a one-tap
  call on what happens next, then sees three months pass: the job queue, shop shutters, mill smoke,
  building site and the price of a flat white all follow the national simulation, and four
  illustrative residents react. Score, call streaks (×2, ×3), a town mood meter and a 1–3 star
  finale built on the mission's own objectives. Each quarter shows the jobs gained or lost against
  holding steady, from a cloned simulation that shares the exogenous path. The AD–AS diagram and
  charts sit behind "See the economics", drawn from `sim.preview()`; the classic dashboard is one
  tap away. Cards are ordinary instruments at the mission's button sizes, so the engine,
  calibration and report card are unchanged. `tests/mainstreet.test.mjs`, `tools/e2e/mainstreet.cjs`.
- **Breaking-news cards no longer stack.** Advancing again while an institutional scene was still
  playing cut the scene short and opened its news card at once, then opened the next turn's card on
  top of it (for example an election result under a breaking-news card). Only one card is now
  open at a time: news from a superseded turn waits and appears in the newer turn's card, and a
  card still open when more news arrives is replaced by one that holds both.
- `tools/e2e/command.cjs` closes dialogs from the top down and logs `STACKED DIALOGS` if more than
  one is ever open; it previously timed out about one run in two on the Commonwealth profile.

## 0.3.1 — 2026-11-28 · Interim mobile app

- **Installable home-screen app**: `npm run build:app` wraps the single-file build in `dist/app/`
  with a web app manifest, icons (`assets/app/`) and a service worker that caches the whole game
  for offline play after the first visit. `.github/workflows/pages.yml` tests and publishes it to
  GitHub Pages. The `file://` build is unchanged.
- **Phone layout** (`src/styles/70-mobile.css`): departments become a swipeable strip under the
  indicators, the situation room is a bottom sheet (closed by default; open it from the tray
  button), the time bar stays pinned at the bottom, the title wordmark fits the screen. On tablets
  and narrow windows the situation room also starts closed. Touch devices get a tap hint instead
  of keyboard shortcuts.
- Engine unchanged; all 202 unit tests and 12 browser tests pass.

## 0.3.0 — 2026-11-28 · The Living Commonwealth

- **Persistent world** (`src/world/`): a pure fold over the simulation history turns modelled
  stocks into development on the painting. Housing follows the dwelling stock, public
  infrastructure the public capital stock, industry, mining, commerce and logistics private capital
  times each sector's value added (national proxies at Policymaker level, labelled), renewables
  the fall in emissions intensity, agriculture productivity (a labelled national proxy). Sites move
  through planned, foundations, construction, complete, expanding and expanded; they stall when
  investment stops, stand idle when output falls below built capacity, and public assets age when
  the capital stock runs down. Pipelines come from approvals, investment ratios and credit, so an
  announcement does not guarantee a building. Reproducible from equivalent histories, survives
  save/load, never moved by staged policy; older saves reconstruct from investment flows.
- **Layered 2.5D renderer** (`src/ui/living/world/`): one camera (smooth zoom and pan, fling,
  cinematic arcs, region views, home key) shared by terrain effects, routes, ground vehicles,
  depth-sorted sprites with cast shadows and stage cross-fades, ships, atmosphere, birds and
  analytical overlays. Industry-specific activity (`src/world/activity.js`) drives mines, farms,
  factories, ports, ships, tourism, energy, credit and costs separately.
- **Economic climate**: expansion, slowdown, recession, stagflation (distinct from recession),
  overheating, commodity boom and downturn, financial stress, each shown where it is felt. No
  national grey wash; weather (drought, bushfire, cyclone, flood, heatwave) appears only from
  weather shocks.
- **Decisions in motion**: after an implemented decision the camera visits the places each channel
  is felt, separating proposed, implemented, theory, the model's conditional forecast (with vs
  without the decision), what has actually happened, and shocks in the same period.
- **Through time**: scrub the history, replay it, compare any quarter with now on a split wipe,
  and a legacy report of modelled changes, development, decisions and major events, all
  reconstructed from data. The Laboratory shows the worlds two runs build side by side.
- **District close-ups** (`src/ui/living/districts/`): suburb, financial district, industrial
  precinct, mine, port (container and bulk) and farm (crop and pastoral), each drawn from the
  model with sourced figures, playback and reduced-motion still frames.
- **Foundations stories** (`src/ui/stories/`): animated stories of households, businesses, banks
  and government show monetary and fiscal transmission before the AD–AS diagram, sized by the
  screen's own preview; the graph is one click away throughout.
- **Policymaker institutional scenes** (`src/ui/institutions/`): brief, skippable scenes for the
  Treasury, RBA boardroom, Cabinet, Parliament, press conference and emergency briefings, with the
  real decision papers as text.
- **Sprite registry** (`src/assets/sprites.js`) with semantic ids, anchors, stages, frames,
  variables and placement; procedural placeholders until the art arrives;
  `docs/ART_PACK_02.md` is the commission manifest and replacement base-painting specification.
- **Visual settings**: Static, Low, Medium, High and Ultra presets; separate ambient, economic
  activity, atmosphere and cinematic switches; optional auto-focus; reduced motion gives still
  frames; animation pauses when hidden or off screen.
- **Engine unchanged**: `tests/regression.test.mjs` reproduces the v0.2 outputs exactly for nine
  seeded scenarios. Reporting-only indicators were added (private and public capital indices,
  emissions intensity, industry value added and state unemployment and population in the record).
- Phone layout: the top indicator ticker and time controls no longer cause horizontal scrolling.

## 0.2.0 — 2026-11-27 · Artistic overhaul (Art Pack 01)

- Art Pack 01 integrated: `assets/branding/commonwealth-splash.webp` and
  `assets/maps/australia-living-economy.webp`, declared in a central asset registry
  (`src/assets/manifest.js`, `registry.js`) and embedded in the single-file release by the build
  (`--no-embed` writes a lean build that loads `assets/` from disk). Every screen falls back cleanly
  when art is missing.
- Design system from the paintings: midnight navy, deep ocean teal, eucalyptus, antique gold,
  sandstone, burnt ochre, ivory and parchment tokens; embedded OFL typefaces (Cinzel, Cormorant
  Garamond, Marcellus); Deco components for buttons, dialogues, toasts, tabs, panels, documents,
  event cards and tooltips; engraved line icons.
- Cinematic main menu: full-viewport painting with slow camera drift, pointer parallax, sunbeams,
  cloud shadow and motes; gold-leaf wordmark and the tagline; Academy & Archives submenu for the
  Laboratory, Lecturer Studio, Practice Room and Encyclopaedia; dissolve transition into each screen.
- Living Australian Economy: interactive painting at the centre of Policymaker and Commonwealth,
  with 15 calibrated sector hotspots showing live national/industry figures, and a Canvas layer
  (ships, freight trains, smoke, construction, traffic, city glow, trade routes, clouds, seasonal and
  economic lighting, regional warnings) driven by simulation signals (`src/ui/living/signals.js`).
- Operations centre rebuilt around the map: indicator top bar, collapsible department rail,
  departments open as dossiers over the map, a collapsible situation room (pending decisions,
  developments, risks, adviser recommendations, illustrative citizen voices) and a bottom bar with
  time controls, analysis and a historical timeline strip.
- Foundations reordered as event → human consequences → decision → simulated outcome → explanation
  → graph; diagrams stay open and prominent whenever a lecturer activity or mission requires them.
- `docs/ART_ASSET_MANIFEST.md`: art-direction bible and prioritised manifest for the next packs.
- Tests: 147 automated tests (8 new for the living-map signals), 12 browser tests, e2e suites.

## 0.1.0 — 2026-11-27

First playable build.

- Engine: quarterly AD–AS model with Keynesian fixed-point AD, kinked convex Phillips-curve SRAS,
  Cobb–Douglas potential output with human and public capital, adaptive anchored expectations,
  lagged interest-rate transmission, Taylor-type RBA rule and alternative regimes, floating AUD,
  federal budget by category with a full income-tax schedule, housing, banking, demography, an event
  library with endogenous crisis detection, sovereign debt restructuring, counter-based seeded shocks,
  save/load and branching. Extensions for 8 states, 19 industries, household distribution and politics.
- Foundations: 11-module campaign, 14 missions, 5 guided lessons, free play, model-derived predictions
  with misconception feedback, transmission chains at three explanation levels, report cards.
- Policymaker and Commonwealth: setup with roles and seven starts, 17 departments, six historical
  scenarios.
- Teaching: Lecturer Studio with 15 presets, standalone HTML export, worksheet, marking guide and class
  results import; Economic Laboratory; Practice Room.
- Reference: 100-term glossary, 34-article encyclopaedia, generated profile and parameter tables.
- Tests: 139 automated tests (all passing) plus Playwright browser tests under file://.
