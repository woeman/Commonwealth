# COMMONWEALTH: The Dismal Science

An Australian macroeconomic simulation that is three things in one file:

- **Foundations**: a guided educational game for first-year university macroeconomics. Students
  diagnose a fictional Australian economy, stage fiscal (Federal Government) and monetary (RBA cash
  rate) policy, predict the effects, watch animated AD–AS shifts and transmission chains drawn from
  the simulation itself, and get a report card that separates economic performance from economic
  understanding.
- **Policymaker** and **Commonwealth**: a grand-strategy policy game with budgets by category, tax
  brackets, an autonomous RBA, housing and APRA, a floating dollar, migration, banks, eight states
  and 19 industries, household distribution, interest groups, elections and the Senate, 13 fictional
  advisers from different schools of thought, a theory lab and counterfactual timelines.
- **Teaching tools**: a Lecturer Studio that exports a self-contained offline HTML activity (for
  Moodle or any LMS) and imports student result files into a class summary; an Economic Laboratory
  for controlled experiments; a Practice Room with diagram construction and a 115-question bank.

It runs entirely in the browser, offline, with no accounts, no server and no data leaving the
device.


## On a phone or tablet

The game is published as an installable web app at **https://woeman.github.io/Commonwealth/**.
Open it once (online), then add it to the home screen: on iPhone or iPad, Safari's Share button >
Add to Home Screen; on Android, Chrome's menu > Install app. After that it opens full screen and
works offline. Saves stay on that device. Build it locally with `npm run build:app` (output in
`dist/app/`); pushes to `main` publish it through `.github/workflows/pages.yml`.

## Look and feel

Version 0.2 builds the game around commissioned artwork (Art Pack 01): a cinematic main menu over
the splash painting, and the **Living Australian Economy**, an interactive, animated painting of the
country whose ships, trains, smoke, construction and warnings respond to the simulation. The
painting is an artistic impression; the accurate geographic map remains in the Analytical atlas.
Artwork lives in `assets/` (see `assets/README.md`); upcoming art is specified in
`docs/ART_ASSET_MANIFEST.md`.

Version 0.3, **The Living Commonwealth**, makes the painting a persistent, evolving world. Housing,
public infrastructure, factories, mines, ports, renewables and farms are built stage by stage from
the model's own stocks and investment (dwelling stock, public and private capital, emissions
intensity), stall or stand idle in bad times, and survive saving and loading. The economic climate
(expansion, recession, stagflation, commodity boom, financial stress, drought) shows where it is
felt rather than as a national tint. **Decisions in motion** follows an implemented decision to the
places it is felt, separating theory, the model's forecast and what has actually happened.
**Through time** scrubs back through the history, compares any quarter with now and writes a
legacy report; the Laboratory shows two runs' worlds side by side. Foundations gains animated
stories of households, businesses, banks and government before the AD–AS diagram; Policymaker
gains brief institutional scenes; districts open close-up views. Visual quality presets (Static to
Ultra), separate motion switches and reduced motion are in Settings. The sprites are procedural
placeholders until Art Pack 02 (`docs/ART_PACK_02.md`) arrives.

## Play

Open `dist/commonwealth.html` in a current desktop browser (Chrome, Edge, Firefox or Safari). It
works straight from the file system (double-click it) and needs no internet connection.

## Build from source

Requires Node 20+.

```sh
npm install          # installs esbuild (the only dependency)
npm run build        # writes dist/commonwealth.html
npm test             # 147 engine, education, mission, extension and 100-year tests
npm run test:browser # Playwright tests of the built file under file:// (needs Chromium)
node tools/e2e/teaching.cjs   # end-to-end: export an activity, play it as a student, import results
node tools/e2e/command.cjs    # end-to-end: Policymaker/Commonwealth departments, save/load, timelines
```

## Using it in a class

1. Open the game, choose **Lecturer Studio**, load one of the 15 presets (or start blank).
2. Set starting conditions, instruments, diagrams, shocks, objectives, groups and locks (predictions,
   hints, feedback).
3. **Export student file** downloads one HTML file. Upload it to Moodle as a File resource.
4. Students open it, play, and download a result JSON from their report card. Collect those through
   an Assignment.
5. Back in the Studio, **Class results** imports all the JSON files at once and summarises
   completion, prediction accuracy by concept, common misconceptions and outcomes by group, with a
   CSV export.

## Honesty notes

- Starting conditions are fictional teaching values, not official statistics. State, industry and
  household data are synthetic approximations of ABS proportions and are labelled as such.
- The model is calibrated, not estimated. See `docs/ECONOMIC_MODEL.md` for the equations and
  limitations and `docs/TESTING.md` for exactly what is tested and the measured results.
- Advisers are fictional. Real economists appear only as named intellectual influences; no quotes
  are attributed to real people.
- Glossary term translations are machine drafts that need checking by fluent speakers.

## Documentation

- `docs/SPEC.md` – the original brief
- `docs/ECONOMIC_MODEL.md` – the model as implemented
- `docs/GAME_DESIGN.md` – modes, loop, interface
- `docs/EDUCATIONAL_CURRICULUM.md` – modules, missions, assessment
- `docs/TESTING.md` – tests, calibration record, known defects
- `docs/DEVELOPMENT_ROADMAP.md` – what is next
- `docs/CONTRACT.md` – module interfaces for developers
- `docs/ART_ASSET_MANIFEST.md` – art direction and the prioritised artwork manifest
- `CHANGELOG.md`, `CLAUDE.md`
