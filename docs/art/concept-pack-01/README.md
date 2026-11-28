# Commonwealth concept artwork — pack 01

**Status: concept art only.** These compressed review images are for creative direction. They are not production assets, are not registered in `src/assets/manifest.js`, and are not shipped by the game build.

## Files

| File | Intended use |
|---|---|
| `01_living_commonwealth_map_concept.jpg` | Composition and mood reference for the Living Commonwealth painting. Artistic overview only; not an accurate Australia map or calibrated replacement for `living-v1`. |
| `02_foundations_story_town_concept.jpg` | Background and layout reference for the Foundations causal-story town. Check against the current canvas overlays and text safe areas before adaptation. |
| `03_foundations_scenario_vignettes_concept.jpg` | Four-panel reference for recession, energy-cost, export-demand and productivity lessons. Individual panels need review and cropping before use. |
| `04_wind_turbine_rotor_animation_concept.png` | Rotor-animation direction only. Needs precise cropping, clean edges and hub alignment before it can meet the 12 × 76 × 76 sprite-sheet specification. |

## Art direction carried through

Painterly Australian landscapes; warm upper-left afternoon light; midnight navy and deep teal balanced with eucalyptus, sandstone, burnt ochre, antique gold and ivory; firm architectural silhouettes with softer foliage; no baked labels or UI.

## Integration requirements

- Use [Art Pack 02](../../ART_PACK_02.md) for production map layers, masks, exact coordinates, sprite cells and file budgets.
- Keep the existing Australia painting as a fallback. The map artwork is illustrative and must not imply state-level outcomes the simulation does not calculate.
- Foundations scenes must keep model evidence and explanations readable, support reduced motion, and preserve the distinction between theoretical expectations and model projections.
- Do not copy these concepts into `assets/` or the asset registry until they are repainted or cropped, reviewed, optimized, and checked against the renderer.
