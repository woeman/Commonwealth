# Development roadmap

## Known gaps in version 0.3.0 (The Living Commonwealth)

- **Art**: world sprites, district scenes and story towns are procedural placeholders. Art Pack 02
  (`docs/ART_PACK_02.md`) specifies the replacement base painting and every sprite; when it arrives
  declare it in `src/assets/manifest.js` and add a `living-v2` entry in `src/world/maps.js` with
  its own site table. Several current sites sit on painted city buildings because the current
  painting has few open areas.
- **Proxies**: agriculture development uses national labour productivity, and Policymaker-level
  industry development uses national expenditure shares; both are labelled in the legend.
- **Commodity contrast**: a commodity boom versus collapse moves mining capacity only modestly
  because private capital accumulates slowly; activity (trucks, ships, smoke) shows the larger
  difference.
- **Vehicle sprites** are rotated rather than drawn per heading; Art Pack 02 asks for heading
  sheets, which needs a renderer change.
- **Foundations stories** for open-economy, housing and supply shocks are mapped and tested but do
  not appear because Foundations' diff ignores laboratory conditions.
- **Districts** redraw every element each frame; caching static layers would cut the suburb's frame
  cost (about 16 ms at 1920×1080 in the dev harness).

## Known gaps in version 0.1.0

- **Autonomous fiscal policy** is played by a simple budget rule in the UI
  (`src/ui/command/autogov.js`) rather than the engine; `PROFILES.autonomousFiscal` is not yet
  implemented in `model.js`.
- **Senate timing**: bills are resolved within the same quarter's step and apply the next quarter, so
  they never sit visibly "pending" for a quarter.
- **Per-state dwelling prices** are tracked by the map UI rather than `regions.js`.
- **Negative mean output gap** in stochastic runs (about −0.8% on average) because the event
  library is negatively skewed and the Phillips curve is convex. Over 100 years with no fiscal action
  this lets public debt drift up (56–125% of GDP across seeds).
- **APRA serviceability buffer** works through housing credit; it has no effect when housing is off.
- **AD slope**: the AD curve is steep relative to SRAS at the model's calibrated price-level effect,
  so the diagram auto-zooms; a lecturer cannot yet choose a stylised scale.
- Save files grow about 7 KB a quarter; very long games can exceed browser storage (the game warns and
  falls back to a file download).
- Translations are machine drafts awaiting human verification.
- Practice-room construction diagrams are stylised straight lines (they are exercises, not model
  output).

## Next

1. Human review of the economics, missions and question bank by teaching staff; adjust calibration
   from classroom use.
2. Engine: autonomous fiscal rule, deferred Senate votes, per-state housing, a symmetric event
   library, optional rational-expectations module for advanced play.
3. Teaching: LMS grade passback is deliberately out of scope (no server); consider SCORM packaging
   that still runs offline.
4. Accessibility audit with a screen reader user; colour-blind palette option.
5. Verified translations of definitions, not just terms.
