# COMMONWEALTH v0.3 — The Living Commonwealth: implementation report

Date: 28 November 2026. Builds on v0.2.0 (backup in `backups/v0.2.0/`). The economic engine is
unchanged; everything new is presentation built from the simulation's own record.

## 1. What changed for the player

| Brief | Delivered |
|---|---|
| Layered 2.5D renderer | `src/ui/living/world/renderer.js`: one camera transform for environment, cloud shadows, routes (roads, rail, power lines, cable, runway), ground vehicles, depth-sorted sprites with cast shadows and stage cross-fades, cranes and rotors, ships, smoke, city glow, planes, atmosphere, birds, trade-route and development overlays. The v0.2 painting is untouched underneath; `src/world/maps.js` holds a slot for the replacement painting with its own site table. |
| Three timescales | Continuous motion (ships with wakes, trains, traffic, planes, turbines, clouds, glints); quarterly targets eased smoothly per industry (`src/world/activity.js`: mining, agriculture, manufacturing, housing, public works, retail, ports, tourism, energy, credit, stress, costs); persistent structure (`src/world/development.js`). |
| Persistent development | Housing ← dwelling stock; public infrastructure ← public capital stock; industry, mining, commerce, logistics ← private capital × sector value added (national proxies at Policymaker, labelled); renewables ← fall in emissions intensity; agriculture ← labour productivity (labelled national proxy). New housing is shared between cities by state population growth. A pure fold over `sim.history`, so it survives save/load, replays exactly and is never moved by staged policy. |
| Construction stages | undeveloped → planned → foundations → construction → complete → expanding → expanded, plus stalled (no progress for two quarters; tarps, idle cranes), idle (output below built capacity) and ageing (public stock running down). Pipelines come from approvals vs completions, investment ratios and credit, so an announcement is not a building. Public and private funding are shown separately. |
| Decisions in motion | `src/ui/living/transmission.js`: after an implemented decision the camera visits the places each channel is felt. The panel separates Proposed, Implemented, theory, the model's conditional forecast (with the decision vs reverting it, four quarters), Realised so far (all influences) and shocks in the same period. Staged proposals never appear. Optional, skippable, off under reduced motion. |
| Economic climate | Expansion, slowdown, recession, stagflation (cost pressure with weak demand, distinct from recession), overheating, commodity boom and downturn, financial stress, plus tags (building boom, tight credit, trade disruption…). Shown locally: cost haze over industry, dimmed CBD under financial stress, parked trucks, ships at anchor. The national grey wash is gone. Drought, bushfire, cyclone, flood and heatwave appear only from those shocks. |
| Camera | Smooth zoom about the cursor, inertial pan, cinematic arc flights, "Go to…" region views, H/0 for home, optional auto-focus, instant moves under reduced motion. District close-ups: suburb, financial district, industrial precinct, mine, port (container and bulk), farm (crop and pastoral), entered from a hotspot card ("Go closer"). |
| Foundations stories | `src/ui/stories/`: households, businesses, banks and government in a small town; each flow is sized from the screen's own `sim.preview()`. Captions separate "what we expect" from "what the model projects". The AD–AS graph is one click away; objectives, predictions, assessment, lecturer controls and diagrams are unchanged. |
| Institutional scenes | `src/ui/institutions/`: Treasury, RBA boardroom, Cabinet, Senate, press conference and emergency briefing, chosen by significance; brief (1.5–4.6 s), skippable with Esc, cards only during continuous play, still cards under reduced motion. Decision papers archive. |
| Commonwealth flagship | After 10–20 years the painting is visibly different (around 15 housing sites and 7 public projects built by year 20 in a baseline run; more with infrastructure spending, fewer under tight money). No state boundaries on the painting; the analytical atlas is separate. |
| Through time | Scrubber over the whole history, replay, compare any quarter with now on a split wipe, legacy report (indicator changes, development table, decisions, major events). The Laboratory shows the worlds two runs build side by side. All reconstructed from data. |
| Sprite registry and art | `src/assets/sprites.js` (semantic id, art id, size, anchor, scale, orientation, depth, shadow, stages, variants, frames, emitters, variables, placement, priority). Procedural placeholders in `procedural.js`. Commission manifest and replacement painting spec: `docs/ART_PACK_02.md`. |
| Quality | Settings → Visual effects: Static, Low, Medium, High (default), Ultra; separate switches for ambient motion, economic activity, atmosphere and cinematics; optional auto-focus. Reduced motion gives still frames. Animation pauses when the tab is hidden or the map is off screen. Fully offline. |

## 2. Rules kept

- Engine outputs identical to v0.2 for equal seeds and policies (section 3). Only reporting-only
  indicators were added to the record: private and public capital indices, emissions intensity,
  industry value added, state unemployment and population.
- No `Math.random` in the engine or world modules; paintings unaltered; no text baked into art;
  no state boundaries on the painting; building counts labelled illustrative; proxies labelled.

## 3. Test results (28 November 2026)

| Suite | Result |
|---|---|
| `npm test` (unit, engine, education, missions, long-run, world, districts, stories, institutions) | 202 / 202 pass |
| Engine regression vs v0.2 (`tests/regression.test.mjs`, 9 seeded scenarios: defaults, tightening, easing, infrastructure, fiscal, Foundations, commodity boom, drought plus financial crisis) | 9 / 9 identical (sha256 of every v0.2 indicator, every quarter) |
| `npm run test:browser` | 12 / 12 pass |
| `tools/e2e/world.cjs` | 26 / 26 pass |
| `tools/e2e/districts.cjs` | 61 / 61 pass |
| `tools/e2e/institutions.cjs all`, `stories.cjs`, `mobile.cjs`, `teaching.cjs`, `command.cjs` | all pass, no console errors |

World tests (`tests/world.test.mjs`) cover: equivalent histories give identical worlds; save/load
reproduces and continues identically; v0.2 saves reconstruct from investment flows; staged policy
changes nothing; a past frame equals a simulation stopped at that quarter; contrasts (infrastructure
vs baseline, easing vs tightening, commodity boom vs collapse, carbon price builds renewables);
stalls under tight money; valid stages and funding; every site has a sprite; activity ranges;
weather only from shocks; stagflation distinct from recession; transmission chain and forecast;
quality presets and reduced motion.

Scenario contrasts (seed 7 unless stated; index = level relative to the start):

| Scenario | Housing index | Public capital index | Housing sites built | Public projects built |
|---|---|---|---|---|
| Baseline, 20 years | 1.234 | 1.476 | 14.7 | 7.3 |
| Infrastructure +2% of GDP, 20 years | 1.230 | 1.619 | 14.4 | 9.5 |
| Cash rate 7%, 10 years | 1.020 | 1.172 | 2.0 | 2.6 |
| Cash rate 1%, 10 years | 1.157 | 1.210 | 9.8 | 3.2 |

Browser checks: pins stay anchored while zooming (0 px drift); the before/after wipe, legacy
report, transmission panel, Static and reduced-motion still frames and the Lab comparison all work
with no console errors; no horizontal scrolling at 390 px; frame pacing in headless Chromium at
High: median 16.7 ms, p95 under 50 ms; living-map frame work about 20 ms per second at the
default 30 fps cap.

Fixed during verification: a frame-loop bug that started an extra animation chain whenever the
camera moved during a frame (it compounded with every implemented decision and could hang the
page); `matchMedia` is now queried once per session; the phone top bar and time controls no longer
overflow.

## 4. Known limitations

See `docs/DEVELOPMENT_ROADMAP.md`. In short: sprites, districts, story towns and rooms are
procedural placeholders until Art Pack 02; some sites sit on painted city buildings because the
current painting has few open areas; agriculture and Policymaker-level industry use labelled
proxies; the commodity boom vs collapse difference in mining capacity is modest (activity shows
the larger difference); vehicles are rotated rather than drawn per heading; a breaking-news modal
can follow an emergency scene, repeating the headline.

## 5. Next commission

`docs/ART_PACK_02.md`: P0 is 37 files (the 3840×2400 base painting with water and land-use masks,
calibration sheet and 37 development areas, plus 28 sprite sheets); P1 28 files; P2 12; P3
optional. It lists the exact sizes, anchors, camera (30° oblique, light from the upper left),
transparency, scale, stage columns, frames and shadow rules for each.
