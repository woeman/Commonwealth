# Calibration placeholder, not commissioned art

`sprites/buildings/houses-sheet.webp` and `houses-pad.webp` are the game's procedural placeholder
houses re-cut into the Art Pack 02 sheet layout (docs/ART_PACK_02.md 5.1) by
`tools/art/harness.js` (`WRITE_SAMPLE=1 node tools/e2e/art-sample.cjs`). They exist only to test the
integration pipeline: manifest layout, stage columns, anchor placement and the delivery checks.
They are never copied into `assets/` and never shipped. Build a review copy of the game with them:
`CW_ASSETS_EXTRA=tests/fixtures/art CW_OUT=/tmp/review.html node tools/build.mjs`.
