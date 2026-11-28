# COMMONWEALTH v0.3 — Art Pack 02: World Sprites and Replacement Base Painting

Status: **commission specification** (planned artwork). Owner: art direction. Audience: the
commissioned illustrators, and the developers who integrate their files.
Identity: **Australian Art Deco meets painterly economic grand strategy**: a beautiful miniature
model of a country that gradually changes as its economy evolves.

This document is the exact, prioritised manifest for the next commissioned collection: every modular
world sprite in the v0.3 sprite registry (`src/assets/sprites.js`) and a replacement Australian base
painting designed so that the economy can grow on it visibly.

---

## 0. How this document relates to the art bible

- **`docs/ART_ASSET_MANIFEST.md` stays the art bible.** Its palette (section 2.2), canonical key
  light (2.3), camera conventions (2.4), brushwork (2.5), Deco vocabulary (2.6), no-text rule (2.7),
  UI safe zones (2.8), content rules (2.9), resolution and format rules (3.1–3.2), alpha rules (3.3),
  naming (3.4) and pack budgets (3.5) all apply here. They are referenced, not repeated. Where this
  document sets a different rule, it says so and gives the reason; the rule here wins for the files
  listed here only.
- **What this document supersedes** in `ART_ASSET_MANIFEST.md`: P0-02 (re-master of the current
  map; replaced by the new base painting, section 4), P0-05 (clean map plate; replaced by the layered
  delivery), P0-06 (placement guide; replaced by the calibration sheet), P0-12 (vehicle sheets; new
  ids and cells below), P1-08 (building sprites core set; replaced by the registry families below),
  the P2-04 entries that have a registry counterpart (`hospital`, `university` → campus,
  `batteryStorage` → battery, `towerCrane` → crane, `civicHall` → parliament), and
  P2-05 `sprite.fx.fireSmoke` (→ `sprite.env.fireplume`) and `sprite.fx.cloudShadow` (the engine now
  casts cloud shadows from the cloud sprite's alpha). Everything else there (splash, interiors,
  portraits, events, icons, medallions, the remaining P2-04 buildings, `fx.waterGlint`, `fx.dust`)
  stands unchanged.
- **Why the v0.2 building rules changed:** P1-08 asked for a baked cast shadow. In v0.3 the engine
  draws cast shadows itself (section 2.4), so baked ground shadows would be doubled. See section 3.5.

**Terms.** *mpx* = one pixel of the current base painting `living-v1` (1586×992). *Master px* =
one pixel of the 3840×2400 replacement painting; 1 mpx = **2.42 master px** (3840 / 1586 = 2.4212;
2400 / 992 = 2.4194; the registry uses 2.42 on both axes). Every sprite is delivered at master
scale, so **one sprite pixel is one pixel of the new 3840-wide painting**. *Box* = the registry
`size` in master px (`round(size × 2.42)`). *Cell* = the box plus safe padding. Coordinates in cells
are measured from the cell's top-left pixel.

**Priorities** follow the registry's `priority` field: **P0 = Art Pack 02** (this commission),
P1 = next pack, P2 = the one after, P3 = backlog or not commissioned. Items not in `sprites.js` or
`sites.js` are marked **recommended addition** and are listed for the developer in section 12.

---

## 1. Scope at a glance

| Priority | What | Files | Budget (delivered, embedded) |
|---|---|---|---|
| **P0 — Art Pack 02** | Replacement base painting and layers (section 4); the core growth families: houses, townhouses, apartments, towers, factories, mineheads, berths (with crane activity), wind turbines (with rotor strip), solar, silos; highway tiles; tower crane; foundations prop; bulk and container ships; locomotive and ore wagons | 37 (9 base-painting files, 28 sprite files) | 1,140 KB base painting (1920 set) + 495 KB sprites ≈ **1.6 MB**; plus 3.2 MB of 3840 files for the lean build only |
| **P1** | Offices, works, stockpiles, beneficiation plant, warehouses, pivots, sheds, hospital, parliament, rail tiles, pylons, planned-lot prop, tanker, grain wagon, trucks, aircraft, clouds; window-light overlays (recommended addition) | 28 | ≈ 360 KB |
| **P2** | Battery, greenhouses, campus, desalination plant, runway tiles, smoke puffs, bushfire plume, cyclone | 12 | ≈ 220 KB |
| **P3** | Optional extras (recommended additions: road ends and alternates, landmark cut-outs); two registry entries stay procedural and need no art (undersea cable, cars) | 2 optional | lean build only |

The P0 embedded total replaces `ART_ASSET_MANIFEST.md` P0-05, P0-06 and P0-12 (950 + 40 + 560 =
1,550 KB), so the embedded P0 pack total of section 3.5 there rises by only about 85 KB.

---

## 2. How the engine composes the living world (why the rules exist)

The living map is drawn every frame as a stack of layers sharing one camera transform
(`src/ui/living/world/camera.js`: zoom 1× to 4×, pan, cinematic flights). Nothing is ever painted
into the base painting at runtime; everything that changes sits in a layer above it.

| # | Layer | Contents | Source | Consequence for the artist |
|---|---|---|---|---|
| 1 | **Base terrain** | Land, sea, coast, rivers, ranges, landmarks, the modest city cores | `terrain` (section 4) | Paint the ground *complete everywhere*, including under trees and on every development area, so any layer above can be removed or tinted. |
| 1a | Water shimmer | Moving glints and slow colour drift on open water | `water` mask | Paint the sea calm and glint-free; the engine adds the sparkle. |
| 2 | **Environmental overlays** | Vegetation (tinted toward dry tones in drought, cleared under new development), cloud shadows, smoke haze | `vegetation` layer; cloud alpha | Vegetation lives in its own layer, painted in a normal season. |
| 3 | Ground decals | Route tiles (roads, rail, runway), site pads (gardens, yards, excavations), flat `top` sprites (solar, pivots, planned lots, foundations) | sprite sheets | Ground-plane art casts **no** shadow; its edges must feather into any terrain. |
| 4 | **Cast shadows** | One shadow per standing sprite, drawn in a separate pass before the buildings: projected down-right from the sprite's footprint and height (length `shadow.len` × height, navy at `shadow.opacity`; `src/ui/living/world/renderer.js` currently draws a parallelogram per footprint, and may move to the sprite's alpha silhouette), or a soft ellipse where the registry says `blob`; none for planned and foundations stages | engine | Do not paint cast shadows on the ground: they would double. Keep silhouettes clean (no ground, no smoke in the cell) so a silhouette-based shadow stays correct. |
| 5 | **Persistent buildings and construction stages** | Every structure, crane and standing prop, **depth-sorted by anchor y + `depth`** (lower on screen = nearer = drawn later) | sprite sheets | The anchor must be exactly the ground contact point; anything that lies on the ground in front of the anchor belongs in the pad, not the structure, or it will sort wrongly. |
| 6 | **Vehicles** | Ships (with procedural wakes), trains, trucks, aircraft (`depth` 40) | sprite sheets | Paint each heading separately (light stays upper left); no wakes, no shadows. |
| 7 | Effects | Smoke and steam puffs from emitter points, bushfire plumes | sprite sheets | Emitter points in building sprites must be exactly where the chimney tops are painted. |
| 8 | **Atmosphere and lighting** | Clouds (`depth` 100), cyclone (120), colour grade, time-of-day tint, vignette | sprite sheets + engine | Clouds need clean alpha; their shadows are cast by the engine. |
| 9 | Hotspots | Invisible pointer areas (cities, landmarks, development sites) | calibration data | Landmarks and areas must be where the calibration sheet says. |
| 10 | Analytical overlays | Data tints, flows, labels (HTML), legends in the corner cloud banks | engine / HTML | Never paint text, labels or state boundaries; keep the UI safe zones open (manifest 2.8, P0-02). |

Every layer must also work when art is missing (procedural placeholders draw each registry entry)
and with reduced motion (every animation shows frame 0). Animation speed and density come only from
simulation variables (`variables` in each registry entry); art never implies a local outcome the
model does not compute.

---

## 3. Global rules for every world sprite

### 3.1 Camera, perspective and light

| Property | Rule |
|---|---|
| Camera | **30° elevated orthographic**, looking north (screen up), exactly as manifest 2.4 "Map sprites". Ground circles draw as ellipses of height 0.50 × width; verticals at 0.87 of their length; no perspective convergence. |
| Building yaw | Long front face angled toward the lower left (lit), short side toward the lower right (shade), per manifest 2.4. |
| `front` sprites | Standing objects, drawn upright as above. |
| `top` sprites | Lie on the ground plane, still seen from the same 30° camera (so a circle is an ellipse 0.5 high). Low vertical parts (pivot arms, excavator, site huts) keep their 30° volume. |
| `path` sprites | Route tiles: painted as ground-plane strips **running left to right**, seen from the same camera, flat (no raised faces except rail and ballast, which read as flat). The engine rotates and repeats them along the route. Vehicles: **one painted cell per screen heading** (section 3.8), never a single rotated image, so the light stays upper left on every heading. |
| Key light | From the **upper left**, warm mid-to-late afternoon, azimuth 315°, elevation 55° (manifest 2.3); face values: tops 100%, lit front faces 75–85%, shaded side 45–55%, recesses 25–30%. Optional thin gold rim on the shaded side of tall objects only (towers, cranes, mineheads, turbine towers). |
| Brushwork | Painterly, no ink outlines, firm edges on architecture, soft broken edges on foliage, smoke and cloud (manifest 2.5). Silhouettes must read at 50% of master size (the 1920 painting and zoomed-out views). |

### 3.2 Units, scale and anchors

- **Box** = registry `size` × 2.42, rounded. **Cell** = box + **4 px safe padding on every side**
  (alpha 0, colour bleed allowed). This overrides the 2 px of manifest 3.3 for world sprites only,
  because the engine scales them down (to 0.5 on the 1920 painting and further when zoomed out) and
  rotates route tiles; with 2 px, neighbouring cells bleed in at those scales.
- Paint the object so its drawn extent fills the box (rules for leaving room for expansion are in
  3.6). Nothing may cross into the padding.
- **Anchor** = registry `anchor` × box + 4 px, in cell pixels. It is the ground contact point: the
  centre of the footprint on the ground for buildings, the hull centre at the waterline for ships,
  the midpoint between bogies for rolling stock, the point on the ground below the fuselage for
  aircraft, the left-edge centre line for route tiles. Every stage, variant and frame of a sprite
  uses the **same cell size and the same anchor**, so swapping stages never makes the object jump.
- **Recommended scale: 1.0** (the registry `scale`). The engine may draw a sprite at 0.8–1.25
  without repainting; outside that range, repaint rather than rescale.
- **Masters** are painted at 2× master scale (4.84 px per mpx, manifest 3.1) and reduced to master
  scale for delivery.

### 3.3 Transparency and format

- **Straight (unassociated, not premultiplied) alpha**, as manifest 3.3. The browser and canvas
  premultiply on decode, so the colour under every semi-transparent edge pixel must be the object's
  own edge colour: no white, black or grey halos. Check on black, white and on the terrain layer.
- Fully transparent pixels must be exactly alpha 0. No semi-transparent fog, haze, glow or dust
  inside structure cells (it would turn into a shadow; see 3.5).
- **WebP with alpha**, lossy quality 85 with alpha quality 100, or lossless when smaller (test both,
  ship the smaller). sRGB, 8 bits, no metadata, no embedded profile (manifest 3.2).
- Masks (section 4) are **PNG, lossless**, never lossy.

### 3.4 No baked ground

Standing (`front`) sprites contain **only the object**: no grass, earth, paving, water, road or
background. Ground dressing that belongs to a structure (gardens, a street stub, a truck yard, an
ore bench, an excavation) goes into its **pad** (3.7), which the engine draws in the ground-decal
layer under all structures. `top` sprites (solar, pivots, planned lot, foundations prop) and route
tiles *are* ground, so they contain their surface, with edges feathered over **6–10 master px**
into transparency so they blend with any terrain colour.

### 3.5 Shadows: no cast shadow, yes contact shadow and occlusion (decision)

- **No baked cast shadow on the ground**, on any sprite. The engine projects one from the sprite's
  footprint and height (section 2, layer 4) with a length and opacity set per registry entry, so it can be
  turned with the light, faded under clouds, switched to a blob on small objects, and drawn once
  where sprites overlap. A painted ground shadow would double the engine's and would fall in the
  wrong place wherever the sprite is scaled or the light changes.
- **Yes: a contact shadow and ambient occlusion**, painted *on the object*, not on the ground:
  the darkest 1–3 master px where walls, legs, tanks and piles meet the ground line (warm umber
  `#221912` to navy `#10202c`, per manifest 2.3), and occlusion in eaves, recesses, between houses
  in a cluster and under awnings. **Why:** the engine's projected shadow is a soft, generic
  silhouette that starts at the anchor; it cannot reproduce the tight dark seam where an object
  meets the ground, and without that seam every sprite looks pasted on and floating. Contact
  darkening does not depend on light direction, so it never conflicts with the engine's shadow.
- **Shadows cast by one part of a sprite onto another part of the same sprite** (a tower's
  setbacks on its lower roofs, one house on its neighbour's wall, a gantry on its own deck) are
  painted, because the engine cannot compute them.
- On pads, shadows of the structure are **not** painted (the engine's shadow falls across the pad).
  Small things on the pad itself (garden shrubs, material stacks, cars in a yard) may carry their
  own tiny contact shadow.
- Vehicles: no shadow of any kind (the engine draws a blob, or the aircraft's offset cast shadow).
  Ships get a 1–2 px darker waterline seam on the hull only.

### 3.6 Stage conventions (all building families)

The engine's stages come from `src/world/development.js` (`STAGES`: undeveloped, planned,
foundations, construction, complete, expanding, expanded) plus the flags `idle` (private families
with low utilisation; never demolished), `ageing` (public assets whose capital stock has fallen
below its peak) and `stalled` (construction not advancing). Each building is delivered as a
**structure sheet** and a **pad sheet** with identical cells and anchor; the engine combines them:

| Engine state | Structure column | Pad column | Extra |
|---|---|---|---|
| undeveloped | — | — | bare terrain (nothing drawn) |
| planned | — | P0 planned | `con.site.planned` prop beside it (P1) |
| foundations | — | P1 foundations | `con.site.foundations` prop and the tower crane beside it |
| construction | S0 construction | P2 construction yard | tower crane beside it (slewing; still when stalled) |
| complete | S1 complete | P3 finished | — |
| expanding | S1 complete | P3 finished | crane beside it; the engine cross-fades to expanded as progress reaches 1 |
| expanded | S2 expanded / modernised | P4 finished, expanded | — |
| complete + idle (private) or ageing (public) | S3 weak | P3 finished | — |
| expanded + idle or ageing | S4 weak, expanded | P4 finished, expanded | — |

**Structure sheet:** 5 columns (S0–S4) × one row per registry variant. Row 0 has all five cells.
Rows 1 and up have S1–S4; their S0 cell is left fully transparent and the engine uses row 0's S0
(variants share one footprint and one construction look). **Pad sheet:** 5 columns (P0–P4), one
row, shared by all variants.

How each stage should look:

- **P0 planned (pad):** the footprint pegged out: survey pegs with ochre flagging (`#c9692c`),
  string lines on the footprint outline, a lightly scraped patch at no more than 30% opacity. Must
  read as "intended", never as built.
- **P1 foundations (pad):** the excavated footprint in raw earth (desert ochre `#7b452e`–`#c9692c`
  on dry ground, darker umber on grassland), concrete footings or a slab in warm grey (`#e9dcc8`
  lit, `#8e7f76` shade), starter bars suggested with a few strokes.
- **P2 construction yard (pad):** compacted earth around the footprint, stacked materials, a skip
  and formwork offcuts; no vehicles (the excavator lives on the foundations prop).
- **S0 construction (structure):** the building at about 60% of its complete height: exposed frame
  (timber in sandstone `#d0a668` for houses, concrete core with formwork and scaffold for mid- and
  high-rise, steel portal frames for sheds and factories), no finished cladding on the upper part,
  no roof finish, no lights, no activity. No crane in the cell (the crane is its own sprite).
- **S1 complete:** the finished building, occupied and busy: lit roofs, open doors, stock in yards,
  gardens in leaf (on the pad).
- **S2 expanded / modernised:** the same building visibly grown or upgraded, **inside the same
  box**. To make room, S1 leaves the space S2 needs: high-rise (apartments, towers, offices) stops
  at **80–85% of box height** and S2 adds storeys and a stepped Deco crown to the full height;
  low-rise families fill about **80% of box width** in S1 and S2 adds an annex, a bay, an extra
  row or tank in the remaining width. Modernisation cues: rooftop solar, new cladding, a fresh
  colour on one wing, more equipment. Emitter points (chimney tops) stay where they are.
- **S3/S4 weak:** for **private** families this is **idle / underutilised**: the same building,
  never damaged or demolished; lights off, doors and roller shutters closed, yards and stockpiles
  nearly empty, gantries parked, saturation about 20% lower and lit faces about 10% darker than S1,
  a little dust. For **public** families (hospital, campus, desalination plant) it is **ageing**:
  weathered roofs, faded paint, rust streaks, a patched roof section, still in use (windows lit
  dimly). Renewables are never idle or ageing (development.js), so they have no weak columns.

### 3.7 Pads

Every building family has a pad sheet (section 3.6) except `top` sprites (solar, pivot), which are
pads themselves. **Pads are a recommended addition**: the registry has no `pad` field yet, but the
descriptions require ground dressing ("gardens and a street", "a new open-cut bench", "truck
docks"), and ground dressing cannot sit in a structure cell without casting a shadow and sorting
wrongly. The pad is ground-plane art only (lawns, paving, a kerb and street stub, a truck apron,
an ore bench, a hardstand), feathered over 6–10 px at its outer edge, no structures taller than
about 3 master px, no structure shadows.

### 3.8 Sheet layout and animation conventions

- Sheets are grids of equal cells, no gutters between cells (the 4 px padding is the gutter),
  read left to right, top to bottom.
- **Vehicles: columns = headings, rows = variants (or loaded/empty).** Heading 0 = travelling
  screen-up (north), then clockwise in equal steps: 8 headings = 45° steps, 16 headings = 22.5°
  steps (rolling stock, which follows tight rail curves). The engine picks the nearest heading cell
  and rotates it by the small residual (at most 22.5° or 11.25°). The registry `size` is the box of
  the **east-facing** heading (bow to the right: heading 2 of 8, heading 4 of 16); vehicle cells are
  square, side = the longer box side + 8, anchor at the cell centre. (The registry describes
  vehicles as rotated `path` sprites; heading cells are a refinement the renderer must support, see
  section 12.)
- **Animations: columns = frames, rows = variants or forms.** Frame 0 must equal the static cell
  it animates (so reduced motion and the static quality level show exactly the still art). Loops
  are seamless (the step from the last frame to frame 0 equals any other step). Playback fps is the
  registry `frames.fps`.
- Emissive overlays (window lights) share the structure sheet's cell grid.

### 3.9 Palette

Paint with the measured painted values of manifest 2.2, never the CSS UI tokens. Warm whites (no
`#ffffff` except a few glint pixels), coloured blacks (no `#000000`), lit planes warm, shadows
cool. Family accents: terracotta roofs `#ca6442`, corrugated iron in lavender-grey `#847b8d` with
gold highlights, sandstone Deco `#d0a668`, brick `#935337`, rail maroon `#642821` and cream, hull
red-brown `#703635`, container stacks muted orange, teal and cream, construction yellow from map
wheat (`#eba133` lit, `#ae8e10` shade), solar faces deep teal `#0f4b59` with sky reflections
`#4e6f8a`. No real brands, liveries, flags or text (manifest 2.7, 2.9).

### 3.10 Folders and naming

```
assets/
  maps/living-v2/          base painting layers and masks (section 4)
  sprites/buildings/       <kind>-sheet.webp, <kind>-pad.webp, <kind>-lights.webp, berth-active-sheet.webp, turbine-rotor-sheet.webp
  sprites/infrastructure/  <route>-tiles.webp, pylon-sheet.webp
  sprites/construction/    crane-sheet.webp, foundations-sheet.webp, planned.webp
  sprites/vehicles/        <vehicle>-sheet.webp
  sprites/environment/     cloud-sheet.webp, smoke-sheet.webp, fire-plume-sheet.webp, cyclone.webp
docs/art/living-v2/        calibration.svg, calibration.csv, calibration-reference.png (not shipped)
```

Registry ids are the registry's `art` values (for example `sprite.bld.houses`). Companion files
take a suffix: `.pad`, `.active`, `.rotor`, `.lights` (recommended additions, section 12).

### 3.11 File-size budgets

Per-file budgets are in each card and in the summary table (section 10); they were set at about
0.35 bytes per occupied cell pixel for structures, 0.2 for pads and 0.15–0.3 for vehicles and
effects. If a file is over budget, lower lossy quality in steps of 2 (not below 80 for alpha), then
simplify flat areas; never shrink the dimensions (manifest 3.5).

---

## 4. Replacement Australian base painting (P0)

### 4.1 Deliverables

| # | Registry id (proposed) | File | Size | Alpha | Budget | Shipped in |
|---|---|---|---|---|---|---|
| BP-01 | `map.livingEconomy2.uhd` | `assets/maps/living-v2/terrain.webp` | 3840×2400 | no | 2,000 KB | lean build (`--no-embed`) and zoomed views |
| BP-02 | `map.livingEconomy2` | `assets/maps/living-v2/terrain-1920.webp` | 1920×1200 | no | 600 KB | embedded build |
| BP-03 | `map.livingEconomy2.vegetation.uhd` | `assets/maps/living-v2/vegetation.webp` | 3840×2400 | yes | 1,200 KB | lean build |
| BP-04 | `map.livingEconomy2.vegetation` | `assets/maps/living-v2/vegetation-1920.webp` | 1920×1200 | yes | 400 KB | embedded build |
| BP-05 | `map.livingEconomy2.water` | `assets/maps/living-v2/water-mask.png` | 1920×1200, 8-bit greyscale | — | 80 KB | both |
| BP-06 | `map.livingEconomy2.landuse` | `assets/maps/living-v2/landuse-mask.png` | 1920×1200, indexed (≤ 16 colours) | — | 60 KB | both |
| BP-07 | — | `docs/art/living-v2/calibration.svg` | `viewBox="0 0 3840 2400"` | — | 80 KB | not shipped (developer transcribes) |
| BP-08 | — | `docs/art/living-v2/calibration.csv` | one row per point | — | — | not shipped |
| BP-09 | — | `docs/art/living-v2/calibration-reference.png` | 3840×2400 annotated | — | — | not shipped (labels allowed here only) |

- The 1920 files are exact half-size reductions of the 3840 files (same master, no repainting,
  Lanczos). If the budget allows at integration, a 2560×1600 export from the same master may be
  shipped instead of the 1920 pair (manifest 3.1); the masks stay at 1920.
- **terrain + vegetation composite = the finished painting.** There is no separate flattened file.
- The current painting (`map.livingEconomy`, `living-v1`) stays as the fallback; the code selects
  a base painting through a maps registry (section 12).
- Masters: one layered PSD at 3840×2400 (or 7680×4800 if painted at 2×) with the layers named
  `terrain`, `vegetation`, `water-mask`, `landuse-mask`, `calibration`; archived by the client,
  not placed in `assets/`.

### 4.2 Composition, camera and light

- **Same composition family as `living-v1`** (the painting at `assets/maps/australia-living-economy.webp`):
  the whole continent and Tasmania floating in a deep teal ocean, high-oblique bird's-eye view
  looking north, the "diorama cheat" of manifest 2.4 (steep terrain angle, lower object angle),
  hero scale, Uluru at the centre, the north-west open-cut, the wheatbelt in the south-west of the
  interior, the south-eastern harbour city with Opera House and bridge at the right, the reef in
  the north-east, cumulus banks in the four corners over open sea.
- Keep the landmark positions of manifest 2.1 within about ±3% of the image so the existing
  hotspots, flights and legends still make sense.
- Light: warm mid-to-late afternoon from the upper left (manifest 2.3), the same as every sprite
  in this pack; cast shadows of painted objects fall down-right, about 0.6 × their height.
- UI safe zones of manifest P0-02 apply: top 0–6% under the top bar; the four corners
  (x 0–20% / 80–100% × y 0–18% and 78–100%) open sea or cloud; the south-west ocean x 2–30%,
  y 70–98% open water.

### 4.3 What must stay painted

- All **terrain**: ocean, coastline, beaches, cliffs, the reef and its shallows, rivers and creeks,
  ranges, escarpments, red desert, the open-cut pit as a landform (benches and spoil, no trucks).
- **Landmarks:** Uluru; the Opera House and the harbour bridge; the reef; the north-eastern
  clock-tower skyline as a small group; the stadium (south-eastern city).
- A **modest core per city** (towers and civic buildings that exist at the start of the game,
  leaving lots open for growth): south-eastern harbour city 6–8 towers plus the landmarks;
  southern-coast city 4–6 low and mid-rise blocks plus the stadium; west-coast capital 3–5 towers;
  north-eastern city 3–4; east-coast clock-tower city the clock tower and 2–3 towers; northern port
  town 2–3 low-rise blocks; Tasmania a small town of 6–10 buildings. A thin ring of established
  suburbs (one or two rows of houses) around each core so the city reads as a city at the start.
- **Starting infrastructure** as the economy has it at the start: the interior railway's track bed
  and rails (no train), the main highway network as a few painted roads, the existing airport
  (runway, apron, terminal, tower; no aircraft), the existing port wharves with their cranes
  (no ships), the factory district (no smoke), the coal power station (no smoke), the existing wind
  farm **towers and nacelles without rotors** (the engine adds rotors at the hub points given in
  the calibration sheet), the existing solar field, the existing silos and homesteads.
- **Vegetation** (in its own layer, 4.8): woodland, scattered gums, pasture, crops, vineyards,
  wheat in ripe and harvested strips, a few livestock.

### 4.4 What must NOT be painted

- **Vehicles of any kind:** ships, boats, ferries, yachts, trains, haul trucks, harvesters, cars,
  aircraft. (They are sprites.)
- **Smoke, steam, dust, fire, weather** (rain, storm, drought colouring) and cloud shadows on
  land. (Engine effects; the corner cloud banks over open sea stay painted.)
- **Construction:** cranes, scaffolds, excavations, half-built anything.
- **Most suburbs and towers** beyond the modest cores in 4.3, and anything on the development areas
  in 4.5.
- Turbine rotors (towers and nacelles only).
- **Text, numerals, signage, logos, flags, state boundaries or tints** of any kind (manifest 2.7,
  2.9; project rule: the painting is artistic, not cartographic).
- Water glints and surf sparkle (the engine animates shimmer from the water mask); paint foam and
  wave texture, but calm.

### 4.5 Designated development areas

Leave each area as **open, buildable ground** of the stated class: flat or gently sloping, no
trees or buildings in the terrain layer, no vegetation over it in the vegetation layer except low
grass, and enough space for the sprites that will stand there (sizes in sections 5–7). Paint the
ground as it is before development: paddock grass or dry grass on fringes, bare red earth on
desert benches, stubble or fallow on farmland lots, cleared paved or grassed lots in cores.

Positions are approximate (the artist may move an area by up to about 60 master px to suit the
painting) and are given as rectangles in **master px of the 3840×2400 painting**, with the
equivalent on `living-v1` in mpx (so they can be checked against the current painting). The
calibration sheet records where each area actually ended up.

| Area | Region and purpose | Ground class | Sites (sites.js ids) | living-v1 (mpx) x, y | Master px x, y |
|---|---|---|---|---|---|
| SE-1 | South-eastern harbour city, western fringe: apartment lots | fringe / urban | res-se-8, res-se-9 | 1120–1180, 455–490 | 2712–2857, 1101–1185 |
| SE-2 | South-eastern region, northern fringe beyond the airport: house and townhouse lots | fringe | res-se-2, res-se-4, res-se-5 | 995–1095, 355–400 | 2409–2651, 859–968 |
| SE-3 | Southern coast, western fringe of the southern city: house and townhouse lots | fringe / grass | res-se-1, res-se-3, res-se-6, res-se-7 | 795–905, 635–705 | 1925–2191, 1536–1706 |
| SE-CBD | Harbour-city core: open infill lots between the painted towers | urban | com-1, com-2, com-4 | 1150–1220, 480–530 | 2784–2954, 1161–1282 |
| W-1 | West-coast capital, eastern and southern fringe | fringe / grass | res-w-1 … res-w-5 | 305–410, 535–620 | 738–993, 1294–1500 |
| W-CBD | West-coast capital core infill | urban | com-3 | 330–360, 500–525 | 799–872, 1210–1270 |
| NE-1 | North-eastern city fringe | fringe | res-ne-1, res-ne-2, res-ne-3 | 1180–1240, 215–265 | 2857–3002, 520–641 |
| NE-CBD | North-eastern city core infill | urban | com-6 | 1250–1280, 215–240 | 3026–3099, 520–581 |
| EC-CBD | East-coast clock-tower city, infill south of the clock tower | urban | com-5 | 1390–1420, 425–450 | 3365–3438, 1028–1089 |
| N-1 | Northern port town fringe | fringe / grass | res-n-1, res-n-2, res-n-3 | 600–685, 90–140 | 1453–1659, 218–339 |
| N-CBD | Northern port town core lot | urban | com-7 | 595–625, 88–108 | 1441–1513, 213–261 |
| T-1 | Tasmania, north-eastern fringe of the town | fringe / grass | res-t-1, res-t-2 | 1040–1085, 825–855 | 2518–2627, 1996–2069 |
| T-CBD | Tasmanian town core lot | urban | com-8 | 1050–1070, 852–872 | 2542–2591, 2061–2110 |
| T-2 | Tasmania, southern fringe | fringe / grass | res-t-3 | 990–1070, 855–915 | 2397–2591, 2069–2214 |
| IND-1 | South-eastern factory district extension (lots beside the painted works) | industrial | ind-1 … ind-4 | 875–1055, 545–600 | 2119–2554, 1319–1452 |
| IND-2 | North-eastern works site near the coast | industrial | ind-5 | 1165–1200, 140–165 | 2821–2905, 339–399 |
| MIN-1 | Desert benches east of the open-cut (headframes, plant) — keep clear of Uluru by at least 120 master px | desert | min-1, min-3, min-5 | 650–750, 230–300 | 1574–1816, 556–726 |
| MIN-2 | Stockyards south-west of the open-cut, beside the rail | desert | min-2, min-4 | 370–435, 290–325 | 896–1053, 702–786 |
| AGR-1 | Wheatbelt lots east of the painted silos, beside the rail (silos, sheds) — clear of the painted homestead | farmland | agr-1, agr-3, agr-5 | 690–785, 515–575 | 1671–1901, 1246–1391 |
| AGR-2 | Irrigation flats beside the river (centre pivots) | farmland / grass | agr-2, agr-6 | 455–535, 535–615 | 1102–1295, 1294–1488 |
| AGR-3 | North-eastern farmland (glasshouses) | farmland / fringe | agr-4 | 1145–1175, 190–215 | 2772–2845, 460–520 |
| AGR-4 | Tasmanian farmland (machinery shed) | farmland | agr-7 | 990–1020, 855–880 | 2397–2470, 2069–2129 |
| REN-1 | Ridge line west of the painted wind farm: four turbine spots spaced at least 40 master px apart along the crest | ridge | ren-1, ren-3, ren-7, ren-9 | 845–945, 170–230 | 2046–2288, 411–556 |
| REN-2 | North-eastern ridge: one turbine spot | ridge | ren-5 | 1050–1075, 195–215 | 2542–2603, 472–520 |
| REN-3 | Tasmanian ridge: one turbine spot | ridge | ren-10 | 1090–1115, 810–835 | 2639–2700, 1960–2020 |
| REN-4 | Flat desert south-west of the painted solar field: three solar lots (each about 105×47 master px), well clear of Uluru | desert (flat) | ren-2, ren-4, ren-8 | 815–905, 290–345 | 1973–2191, 702–835 |
| REN-5 | Battery and substation lot east of the solar field | grass / fringe | ren-6 | 1000–1030, 290–315 | 2421–2494, 702–762 |
| PUB-1 | Regional hospital lot | fringe | pub-hospital | 1110–1135, 350–375 | 2688–2748, 847–907 |
| PUB-2 | University campus lot, west-coast capital | fringe | pub-campus | 310–340, 600–630 | 751–823, 1452–1524 |
| PUB-3 | Desalination frontage on the east coast | shore | pub-desal | 1420–1445, 460–490 | 3438–3499, 1113–1185 |
| PORT-1 | South-eastern harbour frontage: new berth beside the painted wharves | shore | log-1 | 1320–1360, 685–715 | 3196–3293, 1657–1730 |
| PORT-2 | North-western port frontage | shore | log-3 | 265–300, 225–250 | 642–726, 544–605 |
| PORT-3 | Northern port frontage | shore | log-5 | 445–480, 110–135 | 1077–1162, 266–327 |
| LOG-1 | Inland logistics lot near the rail, south-east | fringe / industrial | log-2 | 840–860, 590–610 | 2034–2082, 1427–1476 |
| LOG-2 | Southern city logistics lot near the port | fringe / industrial | log-4 | 1195–1220, 690–715 | 2893–2954, 1669–1730 |
| LOG-3 | West-coast capital logistics lot | fringe / industrial | log-6 | 385–410, 510–535 | 932–993, 1234–1294 |
| CAP-1 | **Recommended addition:** an inland national-capital lot for the parliament sprite (fixed placement), on a low plain between the harbour city and the southern city | urban | (none yet) | about 1060–1110, 590–620 | about 2566–2688, 1427–1500 |

- Each area must fit its sprites at their box sizes with the registry `spacing` between anchors
  (for example houses 20 mpx = 48 master px; mineheads 30 mpx = 73 master px).
- **Recommended addition:** two spare, empty positions per area (marked in the calibration sheet)
  so the developer can add sites later without a new painting.

### 4.6 Corridors

Leave each corridor as clear natural ground (grass, dry grass or red earth; no trees, buildings,
fences or painted roads on the centre-line) of the stated width. The developer draws the route
tiles along the centre-line given in the calibration sheet.

| Corridor | Sites.js id | Width (master px) | Approximate centre-line, master px (living-v1 path × 2.42) |
|---|---|---|---|
| COR-1 Inland highway: west-coast capital → south-eastern factory district | pub-highway | 40 | (847, 1258) (1017, 1147) (1259, 1079) (1550, 1147) (1840, 1215) (2131, 1306) |
| COR-2 Northern highway: northern port town → wind-farm ridge | pub-northroad | 40 | (1550, 324) (1695, 440) (1937, 537) (2179, 590) (2324, 561) |
| COR-3 Transmission line: wind ridge → harbour city | pub-transmission | 30 | (2329, 494) (2402, 634) (2499, 755) (2663, 929) (2857, 1074) (3002, 1210) |
| COR-4 Freight rail duplication: a clear strip on the south or east side of the painted interior railway, its whole length from the open-cut to the south-eastern port | pub-raildup (path `'rail'`) | 24, offset 14 from the painted rail centre-line | follows the painted railway; both centre-lines go in the calibration sheet |
| COR-5 Second runway: parallel to the painted runway, south of it | pub-runway | 50 | (2813, 1074) (3075, 1181) |
| COR-6 Bass Strait interconnector: open water between Tasmania and the mainland, kept free of reef, rocks and islands on the line | pub-interconnector | 30 (water) | (2523, 1921) (2542, 1810) (2571, 1703) |

Corridors may cross painted roads and rivers; where COR-1 crosses the painted railway, leave a
level crossing area 60 px long free of vegetation.

### 4.7 Exclusion zones (depth-sorting safety)

The base painting is always drawn under every sprite, so a sprite whose box overlaps a tall painted
object would appear in front of it even when it should be behind. Therefore:

- No development area or corridor may lie within the screen region **directly above** (north of)
  a tall painted object, up to that object's painted height plus 20 master px: towers, the clock
  tower, the bridge pylons, the Opera House, the stadium rim, the power-station stacks, the painted
  turbines, the headframes and the port cranes.
- No development area within 120 master px of Uluru's painted outline, or on the reef.
- Mark these zones in the land-use mask as **no-build** (4.8).
- **Recommended addition (P3):** cut-outs of the tallest landmarks as separate alpha sprites with
  ground anchors (section 8), which would let the engine depth-sort them with growth sprites and
  relax these zones.

### 4.8 Layer specifications

**BP-01/02 terrain (opaque).** The finished painting without its vegetation layer. Every pixel is
ground, water or a permanent structure; under trees and crops paint plausible ground (dry grass,
red earth, soil) in its normal-season colour, so that thinning or tinting the vegetation reveals
believable ground. Development areas and corridors are painted as open ground.

**BP-03/04 vegetation (alpha).** Trees, shrubs, pasture greens, crops, vineyards, wheat, and
livestock, on a transparent canvas registered pixel-for-pixel with the terrain. Painted in a
normal season (not drought, not flood). Soft edges where foliage is soft. Tree shadows that fall on
the ground belong to this layer (they disappear with the tree). Used by the engine to:
- **Drought tint (guidance, no file):** the engine blends the vegetation layer toward dry tones in
  proportion to the drought signal, at most about 60%: greens toward map wheat `#ae8e10` /
  `#eba133`, and in the interior toward desert ochre `#c9692c`. Paint greens that move gracefully
  to those targets (avoid blue-greens that turn grey). Do not paint any drought variant.
- **Clear under development:** the engine fades vegetation under a site's pad when it is built, so
  no tree should be painted *only* in the vegetation layer where a development area is (keep areas
  clear in both layers).

**BP-05 water mask (PNG, 8-bit greyscale, 1920×1200).** 255 = open water (full shimmer), 128 =
shallows, reef flats and harbours (reduced shimmer), 0 = land, rock and permanent structures over
water (wharves, the bridge deck, the Opera House podium). Edges antialiased over 2 px; no other
values except along those edges. Must match the painted coastline within 1 px at 1920.

**BP-06 land-use mask (PNG, indexed, 1920×1200).** Flat colours, **no antialiasing, no dithering,
nearest-neighbour only**, exactly these classes (the placement classes used by `sprites.js`
`placement.ground`, plus water and no-build):

| Class | Colour | Meaning |
|---|---|---|
| `water` | `#1f4e8c` | Open sea, harbours, large rivers |
| `shore` | `#4fb3c8` | Buildable water frontage: a 20–40 px band of land plus the first 10–20 px of water where berths, the desalination plant and intakes may stand |
| `urban` | `#7a2e8c` | City cores and their open infill lots |
| `fringe` | `#c77dd6` | Suburban fringe and edge-of-city lots |
| `industrial` | `#5a5a5a` | Factory districts, logistics lots, port back-up land |
| `grass` | `#4caf50` | Pasture, open grassland, coastal plain |
| `farmland` | `#e0c040` | Cropping lots, wheatbelt, irrigation flats |
| `desert` | `#d0602a` | Red desert, gibber plains, mine benches |
| `ridge` | `#8b5a2b` | Ridge crests suitable for turbines |
| `nobuild` | `#ffffff` | Landmarks, exclusion zones (4.7), UI safe zones, the reef, steep cliffs, existing buildings |

These are data colours, not art; the palette rules do not apply. Every pixel must be one of these
ten colours. Development areas must carry the class listed in 4.5.

### 4.9 Calibration sheet

The developer transcribes these into a new sites table and map entry; the artist records where
everything actually is. All coordinates in **master px of the 3840×2400 painting**.

**BP-07 `calibration.svg`** (plain SVG, `fill`/`stroke` only, no text elements, no styles), one
`<g id>` per group:

- `areas`: one `<polygon id="SE-1" …>` per development area of 4.5 (and CAP-1 if painted).
- `sites`: one `<circle id="res-se-1" r="6">` per existing point site in `sites.js` (67 ids:
  residential 23, commercial 8, industrial 5, mining 5, logistics 6, renewables 10, agriculture 7,
  public 3), placed at the intended **ground anchor**; plus spares as `spare-<area>-<n>`. The six
  route sites (`pub-highway`, `pub-northroad`, `pub-transmission`, `pub-raildup`, `pub-runway`,
  `pub-interconnector`) go in `routes`.
- `routes`: `<polyline>` centre-lines with ids `pub-highway`, `pub-northroad`, `pub-transmission`,
  `pub-runway`, `pub-interconnector`, `rail-main` (the painted interior railway), `pub-raildup`
  (the duplication centre-line), `road-<n>` for each painted road trucks may use.
- `lanes`: shipping lanes from off-canvas to each berth (`lane-<port>`), along open water.
- `air`: `runway-main` centre-line and an aircraft circuit `air-circuit`.
- `anchors`: `berth-<port>` (where ships stop at painted wharves), `smoke-<n>` (every painted
  chimney top), `rotor-<n>` (every painted turbine hub), `city-<region>` for `se`, `west`, `ne`,
  `north`, `tas` and `city-<state>` for each capital (NSW, VIC, QLD, WA, SA, TAS, ACT, NT; hotspot
  anchors only, never drawn), and `landmark-<name>` for Uluru, the Opera House, the bridge, the reef
  and the stadium.
- `nobuild`: the exclusion-zone polygons of 4.7.

**BP-08 `calibration.csv`**: `id,group,x,y,class,notes` with one row per circle and per polyline
vertex (polylines as `id#0`, `id#1`, …), the same numbers as the SVG.

**BP-09 `calibration-reference.png`**: the composite painting with the SVG drawn over it and every
id labelled. Labels are allowed here because this file is never shipped.

---

## 5. P0 sprites — Art Pack 02

Each card gives what is specific to the sprite; the rules in section 3 apply to all. Sizes are
W×H in master px. "Anchor" is in cell px. All files are WebP with straight alpha.

### 5.1 `sprite.bld.houses` — detached houses (registry `bld.residential.houses`)

- **Files:** `assets/sprites/buildings/houses-sheet.webp` **450×183** (5 cols × 3 rows), budget
  25 KB; `assets/sprites/buildings/houses-pad.webp` **450×61** (5 × 1), 10 KB.
- **Box** 82×53 (34×22 mpx); **cell 90×61**; **anchor (45, 52)**; `front`, depth 0; engine shadow
  cast, length 0.45, opacity 0.28.
- **Subject:** a cluster of four to six detached houses (S1) along a short street; seven to nine
  in S2.
- **Variants (rows):** v1 brick houses with terracotta-tile hip roofs; v2 weatherboard houses with
  corrugated-iron roofs; v3 timber houses on stumps with wide verandahs and iron roofs. All share
  the footprint.
- **Stages:** S0 timber wall frames on slabs, two roofs framed; S1 finished, lit roofs, a few
  windows with warm light; S2 infill houses in the spare width, a second storey on one house,
  rooftop solar on two; S3/S4 idle (vacancy): blinds down, faded paint, no warm windows.
- **Pad:** P3 gardens, lawns, driveways, the street stub with kerb (asphalt warm grey), young
  trees; P4 mature trees and the extra lots' gardens.
- **Driven by:** dwelling stock, approvals, completions, vacancy rate.

### 5.2 `sprite.bld.townhouses` — townhouse terrace (`bld.residential.townhouses`)

- **Files:** `buildings/townhouses-sheet.webp` **425×132** (5 × 2), 20 KB;
  `buildings/townhouses-pad.webp` **425×66**, 10 KB.
- **Box** 77×58; **cell 85×66**; **anchor (42, 56)**; `front`, depth 0; shadow cast 0.5 / 0.28.
- **Subject:** a terrace of two-storey townhouses, four bays in S1, six in S2 (or a third-storey
  loft on each).
- **Variants:** v1 rendered masonry with parapets and Deco banding; v2 face brick with skillion
  iron roofs.
- **Stages:** S0 masonry party walls up to the first floor, scaffold; S2 extra bays; S3/S4 idle.
- **Pad:** front courtyards and a shared driveway; P4 extends to the new bays.

### 5.3 `sprite.bld.apartments` — mid-rise Deco apartments (`bld.residential.apartments`)

- **Files:** `buildings/apartments-sheet.webp` **305×210** (5 × 2), 20 KB;
  `buildings/apartments-pad.webp` **305×105**, 10 KB.
- **Box** 53×97; **cell 61×105**; **anchor (30, 95)**; `front`, depth 6; shadow cast 0.6 / 0.3.
- **Subject:** six storeys in S1 (filling about 80% of box height), ten with a stepped Deco crown
  in S2.
- **Variants:** v1 cream render with horizontal speed-line balconies; v2 brick with vertical piers
  and a stepped parapet.
- **Stages:** S0 concrete core and four floor slabs with scaffold; S3/S4 idle: most windows dark.
- **Pad:** a forecourt with paving and two planters (urban lots need little).

### 5.4 `sprite.bld.tower` — commercial skyscraper (`bld.commercial.tower`)

- **Files:** `buildings/tower-sheet.webp` **260×474** (5 × 3), 40 KB; `buildings/tower-pad.webp`
  **260×158**, 10 KB.
- **Box** 44×150; **cell 52×158**; **anchor (26, 148)**; `front`, depth 12; shadow cast 0.7 / 0.32;
  gold rim light on the shaded edge allowed.
- **Subject:** S1 a commercial tower to about 78% of box height with a flat stepped top; S2 adds
  storeys, the full stepped Deco crown and a short spire to the full box.
- **Variants:** v1 stepped sandstone Deco; v2 dark glass with a bronze Deco crown; v3 sandstone and
  bronze setback tower with vertical fins.
- **Stages:** S0 concrete core and slabs to about 60% of S1's height; S1 windows warm-lit in a
  scattered pattern; S3/S4 idle: windows dark, lobby shut.
- **Pad:** a plaza with paving bands and a few trees.
- **Driven by:** private capital, finance/professional/retail value added, unemployment
  ("windows lit by activity": see the lights overlay, 6.18).

### 5.5 `sprite.bld.factory` — saw-tooth factory (`bld.industrial.factory`)

- **Files:** `buildings/factory-sheet.webp` **525×162** (5 × 2), 30 KB;
  `buildings/factory-pad.webp` **525×81**, 10 KB.
- **Box** 97×73; **cell 105×81**; **anchor (52, 70)**; `front`, depth 2; shadow cast 0.5 / 0.3.
- **Emitter:** registry `[0.78, 0.05]` → chimney mouth at **cell (80, 8)**. The chimney top must be
  painted there in S1–S4 (in S0 the chimney is unfinished). No smoke in the art.
- **Subject:** a brick saw-tooth factory with one chimney; S2 adds a second saw-tooth bay and roof
  solar in the spare width.
- **Variants:** v1 red brick with lavender-grey saw-tooth glazing; v2 cream-rendered Deco frontage
  with brick sheds behind.
- **Stages:** S0 steel portal frames, part brick walls; S3/S4 idle: roller doors shut, yard empty.
- **Pad:** a concrete yard with loading apron, P4 extends to the new bay.
- **Driven by:** private capital, manufacturing value added, energy price.

### 5.6 `sprite.bld.minehead` — open-cut bench and headframe (`bld.mining.minehead`)

- **Files:** `buildings/minehead-sheet.webp` **450×180** (5 × 2), 25 KB;
  `buildings/minehead-pad.webp` **450×90**, 10 KB.
- **Box** 82×82; **cell 90×90**; **anchor (45, 78)**; `front`, depth 2; shadow cast 0.55 / 0.3;
  gold rim on the headframe allowed.
- **Subject (structure):** a steel headframe, a crusher and an inclined conveyor; S2 adds a second
  conveyor and a larger crusher house.
- **Pad:** the new open-cut bench (terraced red earth, haul ramp) and a laydown area; P4 a wider,
  deeper bench. The bench is ground and must be in the pad.
- **Variants:** v1 red-ochre steel headframe; v2 lattice headframe in weathered cream with a
  corrugated winding house.
- **Stages:** S0 headframe half erected, conveyor gantry without belt; S3/S4 idle: conveyor empty,
  no ore on the belt, crusher shut.
- **Driven by:** private capital, mining value added, commodity prices, exports.

### 5.7 `sprite.bld.berth` — wharf with gantry cranes (`bld.logistics.berth`)

- **Files:** `buildings/berth-sheet.webp` **500×162** (5 × 2), 25 KB; `buildings/berth-pad.webp`
  **500×81**, 10 KB; `buildings/berth-active-sheet.webp` **800×324** (8 frames × 4 rows), 80 KB
  (registry `frames: { count: 8, fps: 2 }`; companion id `sprite.bld.berth.active`).
- **Box** 92×73; **cell 100×81**; **anchor (50, 66)**; `front`, depth 4; shadow cast 0.55 / 0.3.
  The anchor is the landward edge of the wharf deck at its centre; the deck projects into the
  water behind and to the right; the structure cell includes the deck (it is a raised structure
  over water), not the water.
- **Subject:** a new wharf deck with two ship-to-shore gantry cranes in ochre steel and container
  stacks; S2 a third crane and an extended deck.
- **Variants:** v1 container berth (stacks in muted orange, teal and cream); v2 bulk berth (ship
  loader on rails and a covered conveyor instead of the second gantry).
- **Stages:** S0 piles and deck frame, one crane leg; S3/S4 idle: booms raised and parked, few
  containers.
- **Pad:** P0 survey buoys and shore pegs; P1 driven piles and rock revetment; P2 revetment and
  a materials laydown on shore; P3/P4 the paved back-up yard on land.
- **Activity sheet:** rows: 0 = v1 complete, 1 = v1 expanded, 2 = v2 complete, 3 = v2 expanded;
  columns: 8 frames, loop 4 s at 2 fps: gantry trolleys run out over the water, a spreader lowers
  and lifts a container, trolleys return. Frame 0 equals the static S1/S2 cell of that row. Played
  only when the berth is busy (exports and imports); idle berths show the static S3/S4 cell.
- **Driven by:** transport value added, exports, imports.

### 5.8 `sprite.bld.turbine` — wind turbine (`bld.renewables.turbine`)

- **Files:** `buildings/turbine-sheet.webp` **94×105** (2 cols: S0 construction, S1 complete),
  5 KB; `buildings/turbine-pad.webp` **188×105** (4 cols: planned, foundations, construction,
  complete), 5 KB; `buildings/turbine-rotor-sheet.webp` **912×76** (12 frames × 1 row), 20 KB
  (companion id `sprite.bld.turbine.rotor`).
- **Box** 39×97; **cell 47×105**; **anchor (24, 98)**; `front`, depth 8; shadow cast 0.8 / 0.22.
  Stages per registry: planned, foundations, construction, complete (no expanded, idle or ageing).
- **Tower sprite:** a slender tapered ivory tower (`#f0c396` lit, lavender `#847b8d` shade) and
  nacelle, no rotor. **Hub point: cell (24, 10)** (box fraction [0.5, 0.06]). S0: the lower two
  tower sections only (about 60%), no nacelle.
- **Pad:** P0 pegs; P1 circular footing and a gravel hardstand; P2 hardstand with the three blades
  lying on the ground; P3 a small gravel hardstand and track stub.
- **Rotor strip:** three blades and hub, rotor diameter 68 px, in **76×76 cells, hub at (38, 38)**;
  the rotor faces screen-left-forward (disc drawn as an upright ellipse about 0.65 as wide as tall),
  blades ivory, shaded on their right edges. **12 frames covering 120° in 10° steps** (three blades
  make 120° a full cycle), seamless, **12 fps**, clockwise as seen by the viewer. The engine draws
  the rotor at the hub point, after the tower, and varies playback speed with the wind and
  renewables signals; frame 0 for reduced motion.
- **Driven by:** emissions intensity, carbon price.

### 5.9 `sprite.bld.solar` — solar field (`bld.renewables.solar`)

- **File:** `buildings/solar-sheet.webp` **420×47** (4 cols: planned, foundations, construction,
  complete), 10 KB. No pad (this sprite is ground).
- **Box** 97×39; **cell 105×47**; **anchor (52, 35)**; `top`, depth −4; no shadow (registry
  `none`; the arrays' own short shadows between rows are painted, as they fall on the sprite).
- **Stages:** planned: pegged rectangle on red earth; foundations: rows of piles; construction:
  half the rows with panels; complete: rows of tilted arrays, deep teal faces with sky reflections
  and one warm glint row. Panel faces are shown toward the viewer (artistic licence, as in
  Art Pack 01). Edges feathered 6–10 px.
- **Driven by:** emissions intensity.

### 5.10 `sprite.bld.silos` — grain silos (`bld.agriculture.silos`)

- **Files:** `buildings/silos-sheet.webp` **355×81** (5 × 1), 10 KB; `buildings/silos-pad.webp`
  **355×81**, 10 KB.
- **Box** 63×73; **cell 71×81**; **anchor (36, 71)**; `front`, depth 4; shadow cast 0.55 / 0.3.
- **Subject:** a row of four corrugated silos (lavender-grey, gold highlights) with a bucket
  elevator; S2 six silos and a covered bunker.
- **Stages:** S0 two silo rings partly erected; S3/S4 idle: elevator still, bins closed, spilt
  grain gone.
- **Pad:** a gravel apron with a rail siding stub (placement `nearRail`), P4 longer apron.
- **Driven by:** productivity, agriculture value added.

### 5.11 `sprite.inf.road` — highway tiles (`inf.public.road`)

- **File:** `assets/sprites/infrastructure/road-tiles.webp` **39×92** (1 col × 4 rows), 5 KB.
- **Tile** 39×15 (16×6 mpx); **cell 39×23**: 4 px padding on the top and bottom edges only;
  **the left and right edges have no padding and must wrap seamlessly**. Anchor (0, 12) (left-edge
  centre line). `path`, depth −20, no shadow. Rows in stage order:
  0 planned: a surveyed strip, pegs and a faint scraped line; 1 construction: graded ochre
  earthworks with a compacted centre; 2 complete: two carriageways with a narrow grassed median and
  verges, dashed lane marks as single paint strokes (not text); 3 ageing: patched asphalt, faded
  marks, crumbling edges.
- Long edges feathered over 3–4 px into transparency. Seen flat from the 30° camera (no raised
  faces). Avoid any feature that would repeat visibly every 39 px (no single bright patch).
- **Driven by:** public capital.

### 5.12 `sprite.con.crane` — tower crane (`con.crane.tower`)

- **File:** `assets/sprites/construction/crane-sheet.webp` **1136×210** (16 cols × 2 rows), 40 KB.
- **Box** 63×97; **cell 71×105**; **anchor (17, 99)** (the mast base; registry anchor [0.2, 0.98]);
  `front`, depth 14; shadow cast 0.8 / 0.18.
- **Subject:** a Deco-era lattice tower crane in construction yellow (`#eba133` lit, `#ae8e10`
  shade), mast about 34 mpx (82 px) tall, a horizontal jib about 20 mpx (48 px) long, a short
  counter-jib (about 5 mpx, 12 px) with counterweights, operator cab, hook and a small load.
- **Row 0, active — 16 frames, 4 fps, loop 4 s:** the jib slews in a seamless back-and-forth arc
  that keeps it inside the box (the box only has room to the right of the mast). Jib azimuth on the
  ground plane, measured from screen-right (east), positive toward the viewer:
  θ(k) = 60° × cos(2πk / 16), for k = 0 … 15 (frame 0 = +60°, toward the lower right; frame 8 =
  −60°, toward the upper right; the cosine eases each end). The counter-jib points the opposite
  way and must stay inside the box (it may touch the padding line, not cross it). The hook hangs
  plumb.
- **Row 1, stalled — 1 cell (column 0), the rest of the row transparent:** jib parked at 0°
  (pointing screen-right), hook raised to the jib and wrapped in a teal tarpaulin (`#3a6775`), no
  load. Shown when the site has not advanced for two or more quarters.
- **Driven by:** dwelling, business and public investment; credit conditions.

### 5.13 `sprite.con.foundations` — foundations prop (`con.site.foundations`)

- **File:** `assets/sprites/construction/foundations-sheet.webp` **170×47** (2 variants), 5 KB.
- **Box** 77×39; **cell 85×47**; **anchor (43, 35)**; `top`, depth −4; no engine shadow.
- **Subject:** an excavated apron beside a site with concrete footings, timber formwork and a
  small yellow excavator (its own contact shadow painted). v1 on red earth (desert, fringe in the
  interior); v2 on darker loam (coastal fringe). Edges feathered 6–10 px. Placed beside a site in
  foundations stage.

### 5.14 `sprite.veh.ship.bulk` — bulk carrier (`veh.ship.bulk`)

- **File:** `assets/sprites/vehicles/ship-bulk-sheet.webp` **568×142** (8 headings × 2 variants),
  15 KB.
- East-facing box 63×19 (26×8 mpx); **square cell 71×71, anchor (36, 36)** (hull centre at the
  waterline). No shadow; wake drawn by the engine.
- **Subject:** a bulk carrier riding low (loaded), cream superstructure aft, hatch covers, deck
  cranes. v1 black hull with red-brown boot-topping; v2 maroon hull `#703635` with cream sheer line.
  Waterline seam 1–2 px; no water in the cell.
- **Driven by:** exports, mining value added, commodity prices.

### 5.15 `sprite.veh.ship.box` — container ship (`veh.ship.box`)

- **File:** `vehicles/ship-container-sheet.webp` **608×228** (8 headings × 3 variants), 25 KB.
- East-facing box 68×19; **cell 76×76, anchor (38, 38)**. Navy hull, superstructure aft.
  v1 stacks mostly muted orange and teal; v2 cream and blue; v3 lightly laden (two tiers, gaps).
- **Driven by:** imports, exports.

### 5.16 `sprite.veh.train.loco` — diesel locomotive (`veh.train.loco`)

- **File:** `vehicles/train-loco-sheet.webp` **512×32** (16 headings × 1 row), 5 KB.
- East-facing box 24×12; **cell 32×32, anchor (16, 16)** (midpoint between bogies). Engine blob
  shadow. The house maroon-and-cream livery (as the splash), cab at the leading end.

### 5.17 `sprite.veh.train.ore` — ore wagon (`veh.train.ore`)

- **File:** `vehicles/wagon-ore-sheet.webp` **432×54** (16 headings × 2 rows), 5 KB.
- East-facing box 19×12; **cell 27×27, anchor (14, 14)**. Row 0 loaded (heaped red ore `#a44628`,
  lit `#db6c40`); row 1 empty (dark interior). Weathered maroon sides. These are the registry
  stages `loaded` and `empty`.

---

## 6. P1 sprites

### 6.1 `sprite.bld.office` — office and retail block (`bld.commercial.office`)
- **Files:** `buildings/office-sheet.webp` **355×180** (5 × 2), 20 KB; `buildings/office-pad.webp`
  **355×90**, 10 KB. **Box** 63×82; **cell 71×90**; **anchor (36, 81)**; depth 6; shadow 0.55 / 0.3.
- Mid-rise office over a street-level row of shops with awnings (awnings in muted teal, ochre and
  cream; no signage text). v1 sandstone with Deco piers; v2 cream render with ribbon windows.
  S1 about 80% of box height; S2 two more storeys and a roof garden. Idle: shopfronts shuttered.

### 6.2 `sprite.bld.works` — processing works (`bld.industrial.works`)
- **Files:** `buildings/works-sheet.webp` **550×180** (5 × 2), 35 KB; `buildings/works-pad.webp`
  **550×90**, 10 KB. **Box** 102×82; **cell 110×90**; **anchor (55, 78)**; depth 2; shadow 0.5 / 0.3.
- **Emitters:** registry `[0.25, 0.08]` and `[0.4, 0.04]` → stack mouths at **cell (30, 11)** and
  **cell (45, 7)**, both painted in S1–S4.
- Tanks, a tall stack, a shorter vent stack, pipe racks and conveyors. v1 steel tanks in cream and
  rust; v2 brick process halls with silver tanks. S2 adds a tank farm in the spare width.

### 6.3 `sprite.bld.stockpile` — ore stockpiles (`bld.mining.stockpile`)
- **Files:** `buildings/stockpile-sheet.webp` **475×104** (5 × 2), 20 KB;
  `buildings/stockpile-pad.webp` **475×52**, 5 KB. **Box** 87×44; **cell 95×52**; **anchor (48, 44)**;
  depth 0; engine blob shadow 0.3 / 0.25.
- Long ore piles with a stacker-reclaimer on rails. v1 red iron ore; v2 black coal with a covered
  conveyor. S2 a second pile row; idle: piles low, reclaimer parked. The ore pad (flattened red
  ground) is in the pad.

### 6.4 `sprite.bld.plant` — beneficiation plant (`bld.mining.plant`)
- **Files:** `buildings/plant-sheet.webp` **405×85** (5 × 1), 15 KB; `buildings/plant-pad.webp`
  **405×85**, 10 KB. **Box** 73×77; **cell 81×85**; **anchor (40, 73)**; depth 2; shadow 0.5 / 0.3.
- **Emitter** `[0.7, 0.06]` → dust-stack mouth at **cell (55, 9)**.
- A plant house, two silos and a dust stack; S2 a third silo and conveyor.

### 6.5 `sprite.bld.warehouse` — distribution warehouse (`bld.logistics.warehouse`)
- **Files:** `buildings/warehouse-sheet.webp` **475×112** (5 × 2), 20 KB;
  `buildings/warehouse-pad.webp` **475×56**, 10 KB. **Box** 87×48; **cell 95×56**; **anchor (48, 47)**;
  depth 0; shadow 0.4 / 0.28.
- A long corrugated shed with truck docks on the front face. v1 lavender-grey iron with a cream
  office block; v2 tilt-up concrete with an ochre band. S2 a second shed; idle: dock doors closed.
  The truck apron is in the pad (no trucks painted; trucks are sprites).

### 6.6 `sprite.bld.pivot` — centre-pivot irrigation (`bld.agriculture.pivot`)
- **File:** `buildings/pivot-sheet.webp` **735×61** (7 cols: planned, foundations, construction,
  complete, expanded, idle, idle-expanded), 15 KB. No pad (this sprite is ground).
- **Box** 97×53; **cell 105×61**; **anchor (52, 30)** (the pivot centre; registry anchor
  [0.5, 0.5]); `top`, depth −6; no shadow.
- A circle of green crop seen at 30° (ellipse about 0.5 high), the pivot arm as a fine radial
  truss. Planned: pegged circle on stubble; foundations: centre pad and pipe trench; construction:
  arm assembled, bare soil; complete: green crop to about 85% of the box; expanded: lusher, darker
  crop to the full box and a pump shed; idle (drought or low output): fallow brown circle, arm
  parked; idle-expanded likewise at full size.

### 6.7 `sprite.bld.shed` — machinery shed (`bld.agriculture.shed`)
- **Files:** `buildings/shed-sheet.webp` **380×104** (5 × 2), 15 KB; `buildings/shed-pad.webp`
  **380×52**, 5 KB. **Box** 68×44; **cell 76×52**; **anchor (38, 44)**; depth 0; shadow 0.4 / 0.28.
- A machinery shed with a homestead-style roof line. v1 iron gable with a skillion lean-to; v2
  timber barn with a red-oxide roof. S2 a second shed; idle: doors shut.

### 6.8 `sprite.bld.hospital` — regional hospital (`bld.public.hospital`)
- **Files:** `buildings/hospital-sheet.webp` **450×81** (5 × 1), 15 KB;
  `buildings/hospital-pad.webp` **450×81**, 10 KB. **Box** 82×73; **cell 90×81**;
  **anchor (45, 71)**; depth 4; shadow 0.5 / 0.3.
- A Deco civic building with a central tower and two wings (no red cross or other emblem; an
  entrance canopy and ambulance bay read as a hospital). S2 a new wing; S3/S4 **ageing** (public).

### 6.9 `sprite.bld.parliament` — parliament house (`bld.government.parliament`)
- **Files:** `buildings/parliament.webp` **114×71** (single, complete only), 5 KB;
  `buildings/parliament-pad.webp` **114×71**, 5 KB. **Box** 106×63; **cell 114×71**;
  **anchor (57, 61)**; depth 2; shadow 0.4 / 0.28.
- An invented Deco parliament house with a low central drum and a flagmast **without a flag** (no
  flags, manifest 2.6). Not a depiction of any real building. Pad: forecourt, lawns, a reflecting
  pool. Fixed placement on a capital lot (CAP-1, recommended addition).

### 6.10 `sprite.inf.rail` — rail tiles (`inf.public.rail`)
- **File:** `infrastructure/rail-tiles.webp` **39×54** (1 col × 3 rows: planned, construction,
  complete), 5 KB. **Tile** 39×10; **cell 39×18**, padding top and bottom only, seamless left and
  right; anchor (0, 9). One track on ballast: planned = pegged line; construction = formation and
  ballast without rails; complete = sleepers suggested by a few strokes, two rails with warm
  highlights. The duplication is drawn as a second line of tiles beside the painted railway.

### 6.11 `sprite.inf.pylon` — transmission pylon (`inf.public.powerline`)
- **File:** `infrastructure/pylon-sheet.webp` **81×52** (3 cols: planned, construction, complete),
  5 KB. **Box** 19×44; **cell 27×52**; **anchor (14, 47)**; `front`, depth 4; shadow 0.8 / 0.2;
  placed every 26 mpx along the route.
- A lattice pylon in weathered steel. Planned: four footing pegs; construction: lower half of the
  lattice; complete: full pylon with two cross-arms. **Cable attachment points** (recommended
  registry addition): cross-arm tips at **cell (7, 9)** and **cell (20, 9)**; the engine draws
  the cables between pylons.

### 6.12 `sprite.con.planned` — planned-lot prop (`con.site.planned`)
- **File:** `construction/planned.webp` **85×47**, 5 KB. **Box** 77×39; **cell 85×47**;
  **anchor (43, 35)**; `top`, depth −4. A surveyed, pegged lot beside a site: a small site office
  (cream transportable), temporary fencing, a blank sign board (no text). Edges feathered.

### 6.13 `sprite.veh.ship.tanker` — LNG carrier (`veh.ship.tanker`)
- **File:** `vehicles/ship-tanker-sheet.webp` **568×71** (8 headings × 1), 10 KB. East-facing box
  63×19; **cell 71×71, anchor (36, 36)**. Red-brown hull, four ivory spherical tank domes, cream
  superstructure aft.

### 6.14 `sprite.veh.train.grain` — grain hopper wagon (`veh.train.grain`)
- **File:** `vehicles/wagon-grain-sheet.webp` **432×27** (16 headings × 1), 5 KB. East-facing box
  19×12; **cell 27×27, anchor (14, 14)**. Cream hopper with weathered roof hatches.

### 6.15 `sprite.veh.truck` — semi-trailer (`veh.road.truck`)
- **File:** `vehicles/truck-sheet.webp` **200×75** (8 headings × 3 variants), 5 KB. East-facing box
  17×7; **cell 25×25, anchor (13, 13)**. v1 flatbed with two containers; v2 tanker trailer; v3
  curtain-sider. Cabs in maroon, cream or teal; no brands.

### 6.16 `sprite.veh.plane` — twin-engine airliner (`veh.air.plane`)
- **File:** `vehicles/plane-sheet.webp` **416×52** (8 headings × 1), 5 KB. East-facing box 44×34;
  **cell 52×52, anchor (26, 26)** (the ground point below the fuselage centre; the aircraft is drawn
  centred on it). Cream fuselage, a thin maroon cheatline, no logos. No shadow in the art: the engine
  casts it from the silhouette, offset by altitude (registry length 1.0, opacity 0.18).

### 6.17 `sprite.env.cloud` — cumulus (`env.cloud.wisp`)
- **File:** `environment/cloud-sheet.webp` **888×452** (2 × 2 variants), 80 KB. **Box** 436×218;
  **cell 444×226**; **anchor (222, 113)**; `top`, depth 100; engine cast shadow 2.0 / 0.12.
- Painterly cumulus seen from above at 30°, swirling impasto, lit tops `#f0c396`–`#ffd7ac`,
  undersides lavender `#9b7a72`; four different shapes (two compact, two long). Soft alpha; the
  densest core may be opaque. No sky or haze behind.

### 6.18 Window-light overlays — **recommended addition**
- `sprite.bld.tower.lights` `buildings/tower-lights.webp` **104×474** (2 cols: complete, expanded ×
  3 variants), 5 KB; `sprite.bld.office.lights` `buildings/office-lights.webp` **142×180** (2 × 2),
  5 KB; `sprite.bld.apartments.lights` `buildings/apartments-lights.webp` **122×210** (2 × 2), 5 KB.
- Same cells and anchors as the structure sheets. Only the window glows, warm `#fedd9f` to
  `#f7c574`, alpha = glow strength, everything else transparent. The engine adds them with an
  additive blend scaled by the activity signals (the registry describes towers as "windows lit by
  activity").

---

## 7. P2 sprites

### 7.1 `sprite.bld.battery` — grid battery (`bld.renewables.battery`)
- **Files:** `buildings/battery-sheet.webp` **152×47** (2 cols: construction, complete), 5 KB;
  `buildings/battery-pad.webp` **304×47** (4 cols: planned, foundations, construction, complete),
  5 KB. **Box** 68×39; **cell 76×47**; **anchor (38, 37)**; depth 0; shadow 0.35 / 0.25.
- Rows of cream battery containers and a small substation with insulators. Construction: half the
  containers placed. Pad: gravel compound, fence line.

### 7.2 `sprite.bld.greenhouse` — glasshouses (`bld.agriculture.greenhouse`)
- **Files:** `buildings/greenhouse-sheet.webp` **450×47** (5 × 1), 10 KB;
  `buildings/greenhouse-pad.webp` **450×47**, 5 KB. **Box** 82×39; **cell 90×47**;
  **anchor (45, 39)**; depth 0; engine blob shadow 0.3 / 0.2.
- Glasshouses in rows, roofs glinting warm with the green crop showing through. S2 more rows; idle:
  whitewashed glass, empty benches.

### 7.3 `sprite.bld.campus` — university quadrangle (`bld.public.campus`)
- **Files:** `buildings/campus-sheet.webp` **475×76** (5 × 1), 15 KB; `buildings/campus-pad.webp`
  **475×76**, 10 KB. **Box** 87×68; **cell 95×76**; **anchor (48, 67)**; depth 4; shadow 0.5 / 0.3.
- A sandstone quadrangle with a clock tower (clock face blank, no numerals). S2 a new Deco wing;
  S3/S4 ageing. Pad: the quad lawn and paths.

### 7.4 `sprite.bld.desal` — desalination plant (`bld.public.desal`)
- **Files:** `buildings/desal-sheet.webp` **425×52** (5 × 1), 10 KB; `buildings/desal-pad.webp`
  **425×52**, 5 KB. **Box** 77×44; **cell 85×52**; **anchor (42, 44)**; depth 0; shadow 0.4 / 0.28.
- A coastal plant: process hall, round tanks, an intake pier reaching toward the water (the pier
  is structure; no water in the cell). S2 a second train of tanks; S3/S4 ageing.

### 7.5 `sprite.inf.runway` — runway tiles (`inf.public.runway`, registry `art: null`)
- **Proposed id** `sprite.inf.runway` (recommended addition to the registry `art` field).
- **File:** `infrastructure/runway-tiles.webp` **39×81** (1 col × 3 rows: planned, construction,
  complete), 5 KB. **Tile** 39×19; **cell 39×27**, padding top and bottom only, seamless left and
  right; anchor (0, 14). Complete: pale asphalt with a dashed centre line and edge lines as paint
  strokes (no numerals or threshold numbers).

### 7.6 `sprite.env.smoke` — smoke and steam puffs (`env.smoke.puff`)
- **File:** `environment/smoke-sheet.webp` **340×85** (4 variants), 10 KB. **Box** 77×77;
  **cell 85×85**; **anchor (43, 43)**; `top`, depth 50; no shadow.
- v1–v2 steam (cream `#e9dcc8` lit, soft lavender shade); v3–v4 smoke (warm grey `#8e7f76`, umber
  core). Soft round puffs lit from the upper left; the engine spawns, scales, fades and drifts them
  from emitter points with manufacturing and electricity output.

### 7.7 `sprite.env.fireplume` — bushfire plume (`env.fire.plume`)
- **File:** `environment/fire-plume-sheet.webp` **840×306** (8 frames × 2 variants), 65 KB.
  **Box** 97×145; **cell 105×153**; **anchor (53, 142)** (the fire front on the ground); `front`,
  depth 60; no shadow. **8 frames, 6 fps, seamless loop** (the column billows and rises).
- A smoke column leaning to the right, umber-grey with a lit upper-left edge, an ember glow at the
  base (`#db6c40` to `#ffc048`); v1 tall and narrow, v2 broad and low. No flames larger than the
  base glow; no burnt ground (that is terrain). Driven by the bushfire signal.

### 7.8 `sprite.env.cyclone` — cyclone (`env.storm.cyclone`)
- **File:** `environment/cyclone.webp` **540×540**, 75 KB. **Box** 532×532; **cell 540×540**;
  **anchor (270, 270)** (the eye); `top`, depth 120; engine cast shadow 1.5 / 0.15; rotated in code.
- A cloud spiral seen from above, arms rotating **clockwise** (southern hemisphere), a clear eye at
  the centre, lit tops warm, lavender undersides, soft alpha. Driven by the cyclone signal.

---

## 8. P3 — backlog and not commissioned

| Item | Status |
|---|---|
| `inf.public.cable` (undersea cable) | Registry `art: null`: drawn procedurally as a glowing dotted line. **No artwork.** |
| `veh.road.car` | Registry `art: null`: drawn as headlight and tail-light dots at map scale. **No artwork.** |
| Road ends and alternates (**recommended addition**) | `infrastructure/road-ends.webp`: an end cap, a T-junction and a level crossing, plus two alternate complete tiles to break repetition; 39×23 cells; 5 KB. |
| Landmark cut-outs (**recommended addition**) | `maps/living-v2/cutouts/<landmark>.webp`: the tallest painted landmarks (bridge pylons, tallest towers, clock tower) as alpha sprites with ground anchors, registered to the terrain, so the engine can depth-sort them and relax the exclusion zones (4.7). Lean build only. |

---

## 9. Recommended commissioning order

1. **Base painting composition sketch** (BP, greyscale at 1920) with the development areas,
   corridors and exclusion zones blocked in. Developer review against this document before any
   colour.
2. **Style-lock sprites** painted directly on the sketch: `sprite.bld.houses` (all cells),
   `sprite.bld.tower` v1, `sprite.bld.factory` v1, `sprite.con.crane` frame 0. Composite at 1× and
   0.5×; approve scale, value and brushwork.
3. **Base painting final**: terrain, vegetation, water mask, land-use mask, calibration sheet
   (BP-01 … BP-09). The developer transcribes the calibration into the new sites table while the
   sprites are painted.
4. **P0 growth families**, completing each family across all stages and variants before starting
   the next: houses, townhouses, apartments, tower, factory, minehead, silos, solar, turbine (with
   rotor), berth (with activity sheet).
5. **P0 construction and routes**: crane (all 17 cells), foundations prop, road tiles.
6. **P0 vehicles**: bulk carrier, container ship, locomotive, ore wagon.
7. Integration and review in the game (section 11), then **P1** in the order: clouds, warehouse,
   office, works, stockpile, plant, shed, pivot, hospital, rail, pylon, planned prop, trucks,
   aircraft, tanker, grain wagon, parliament, window lights.
8. **P2**: smoke puffs, bushfire plume, cyclone, battery, greenhouse, campus, desalination plant,
   runway tiles.

---

## 10. Every file

KB = budget for the delivered file. "Cells" counts painted cells (transparent placeholder cells
excluded).

| Pri | Registry id | File (under `assets/` unless noted) | Sheet W×H | Cell W×H | Layout | Cells / frames |  KB |
|---|---|---|---|---|---|---|---|
| P0 | `map.livingEconomy2.uhd` | `maps/living-v2/terrain.webp` | 3840×2400 | — | single, opaque | 1 | 2,000 (lean) |
| P0 | `map.livingEconomy2` | `maps/living-v2/terrain-1920.webp` | 1920×1200 | — | single, opaque | 1 | 600 |
| P0 | `map.livingEconomy2.vegetation.uhd` | `maps/living-v2/vegetation.webp` | 3840×2400 | — | single, alpha | 1 | 1,200 (lean) |
| P0 | `map.livingEconomy2.vegetation` | `maps/living-v2/vegetation-1920.webp` | 1920×1200 | — | single, alpha | 1 | 400 |
| P0 | `map.livingEconomy2.water` | `maps/living-v2/water-mask.png` | 1920×1200 | — | greyscale mask | 1 | 80 |
| P0 | `map.livingEconomy2.landuse` | `maps/living-v2/landuse-mask.png` | 1920×1200 | — | indexed mask | 1 | 60 |
| P0 | — | `docs/art/living-v2/calibration.svg` (not shipped) | viewBox 3840×2400 | — | SVG | — | 80 |
| P0 | — | `docs/art/living-v2/calibration.csv` (not shipped) | — | — | CSV | — | — |
| P0 | — | `docs/art/living-v2/calibration-reference.png` (not shipped) | 3840×2400 | — | annotated | 1 | — |
| P0 | `sprite.bld.houses` | `sprites/buildings/houses-sheet.webp` | 450×183 | 90×61 | 5 × 3 | 13 | 25 |
| P0 | `sprite.bld.houses.pad` | `sprites/buildings/houses-pad.webp` | 450×61 | 90×61 | 5 × 1 | 5 | 10 |
| P0 | `sprite.bld.townhouses` | `sprites/buildings/townhouses-sheet.webp` | 425×132 | 85×66 | 5 × 2 | 9 | 20 |
| P0 | `sprite.bld.townhouses.pad` | `sprites/buildings/townhouses-pad.webp` | 425×66 | 85×66 | 5 × 1 | 5 | 10 |
| P0 | `sprite.bld.apartments` | `sprites/buildings/apartments-sheet.webp` | 305×210 | 61×105 | 5 × 2 | 9 | 20 |
| P0 | `sprite.bld.apartments.pad` | `sprites/buildings/apartments-pad.webp` | 305×105 | 61×105 | 5 × 1 | 5 | 10 |
| P0 | `sprite.bld.tower` | `sprites/buildings/tower-sheet.webp` | 260×474 | 52×158 | 5 × 3 | 13 | 40 |
| P0 | `sprite.bld.tower.pad` | `sprites/buildings/tower-pad.webp` | 260×158 | 52×158 | 5 × 1 | 5 | 10 |
| P0 | `sprite.bld.factory` | `sprites/buildings/factory-sheet.webp` | 525×162 | 105×81 | 5 × 2 | 9 | 30 |
| P0 | `sprite.bld.factory.pad` | `sprites/buildings/factory-pad.webp` | 525×81 | 105×81 | 5 × 1 | 5 | 10 |
| P0 | `sprite.bld.minehead` | `sprites/buildings/minehead-sheet.webp` | 450×180 | 90×90 | 5 × 2 | 9 | 25 |
| P0 | `sprite.bld.minehead.pad` | `sprites/buildings/minehead-pad.webp` | 450×90 | 90×90 | 5 × 1 | 5 | 10 |
| P0 | `sprite.bld.berth` | `sprites/buildings/berth-sheet.webp` | 500×162 | 100×81 | 5 × 2 | 9 | 25 |
| P0 | `sprite.bld.berth.pad` | `sprites/buildings/berth-pad.webp` | 500×81 | 100×81 | 5 × 1 | 5 | 10 |
| P0 | `sprite.bld.berth.active` | `sprites/buildings/berth-active-sheet.webp` | 800×324 | 100×81 | 8 frames × 4, 2 fps | 32 | 80 |
| P0 | `sprite.bld.turbine` | `sprites/buildings/turbine-sheet.webp` | 94×105 | 47×105 | 2 × 1 | 2 | 5 |
| P0 | `sprite.bld.turbine.pad` | `sprites/buildings/turbine-pad.webp` | 188×105 | 47×105 | 4 × 1 | 4 | 5 |
| P0 | `sprite.bld.turbine.rotor` | `sprites/buildings/turbine-rotor-sheet.webp` | 912×76 | 76×76 | 12 frames × 1, 12 fps | 12 | 20 |
| P0 | `sprite.bld.solar` | `sprites/buildings/solar-sheet.webp` | 420×47 | 105×47 | 4 × 1 | 4 | 10 |
| P0 | `sprite.bld.silos` | `sprites/buildings/silos-sheet.webp` | 355×81 | 71×81 | 5 × 1 | 5 | 10 |
| P0 | `sprite.bld.silos.pad` | `sprites/buildings/silos-pad.webp` | 355×81 | 71×81 | 5 × 1 | 5 | 10 |
| P0 | `sprite.inf.road` | `sprites/infrastructure/road-tiles.webp` | 39×92 | 39×23 | 1 × 4 | 4 | 5 |
| P0 | `sprite.con.crane` | `sprites/construction/crane-sheet.webp` | 1136×210 | 71×105 | 16 frames × 2, 4 fps | 17 | 40 |
| P0 | `sprite.con.foundations` | `sprites/construction/foundations-sheet.webp` | 170×47 | 85×47 | 2 × 1 | 2 | 5 |
| P0 | `sprite.veh.ship.bulk` | `sprites/vehicles/ship-bulk-sheet.webp` | 568×142 | 71×71 | 8 headings × 2 | 16 | 15 |
| P0 | `sprite.veh.ship.box` | `sprites/vehicles/ship-container-sheet.webp` | 608×228 | 76×76 | 8 headings × 3 | 24 | 25 |
| P0 | `sprite.veh.train.loco` | `sprites/vehicles/train-loco-sheet.webp` | 512×32 | 32×32 | 16 headings × 1 | 16 | 5 |
| P0 | `sprite.veh.train.ore` | `sprites/vehicles/wagon-ore-sheet.webp` | 432×54 | 27×27 | 16 headings × 2 | 32 | 5 |
| P1 | `sprite.bld.office` | `sprites/buildings/office-sheet.webp` | 355×180 | 71×90 | 5 × 2 | 9 | 20 |
| P1 | `sprite.bld.office.pad` | `sprites/buildings/office-pad.webp` | 355×90 | 71×90 | 5 × 1 | 5 | 10 |
| P1 | `sprite.bld.works` | `sprites/buildings/works-sheet.webp` | 550×180 | 110×90 | 5 × 2 | 9 | 35 |
| P1 | `sprite.bld.works.pad` | `sprites/buildings/works-pad.webp` | 550×90 | 110×90 | 5 × 1 | 5 | 10 |
| P1 | `sprite.bld.stockpile` | `sprites/buildings/stockpile-sheet.webp` | 475×104 | 95×52 | 5 × 2 | 9 | 20 |
| P1 | `sprite.bld.stockpile.pad` | `sprites/buildings/stockpile-pad.webp` | 475×52 | 95×52 | 5 × 1 | 5 | 5 |
| P1 | `sprite.bld.plant` | `sprites/buildings/plant-sheet.webp` | 405×85 | 81×85 | 5 × 1 | 5 | 15 |
| P1 | `sprite.bld.plant.pad` | `sprites/buildings/plant-pad.webp` | 405×85 | 81×85 | 5 × 1 | 5 | 10 |
| P1 | `sprite.bld.warehouse` | `sprites/buildings/warehouse-sheet.webp` | 475×112 | 95×56 | 5 × 2 | 9 | 20 |
| P1 | `sprite.bld.warehouse.pad` | `sprites/buildings/warehouse-pad.webp` | 475×56 | 95×56 | 5 × 1 | 5 | 10 |
| P1 | `sprite.bld.pivot` | `sprites/buildings/pivot-sheet.webp` | 735×61 | 105×61 | 7 × 1 | 7 | 15 |
| P1 | `sprite.bld.shed` | `sprites/buildings/shed-sheet.webp` | 380×104 | 76×52 | 5 × 2 | 9 | 15 |
| P1 | `sprite.bld.shed.pad` | `sprites/buildings/shed-pad.webp` | 380×52 | 76×52 | 5 × 1 | 5 | 5 |
| P1 | `sprite.bld.hospital` | `sprites/buildings/hospital-sheet.webp` | 450×81 | 90×81 | 5 × 1 | 5 | 15 |
| P1 | `sprite.bld.hospital.pad` | `sprites/buildings/hospital-pad.webp` | 450×81 | 90×81 | 5 × 1 | 5 | 10 |
| P1 | `sprite.bld.parliament` | `sprites/buildings/parliament.webp` | 114×71 | 114×71 | single | 1 | 5 |
| P1 | `sprite.bld.parliament.pad` | `sprites/buildings/parliament-pad.webp` | 114×71 | 114×71 | single | 1 | 5 |
| P1 | `sprite.inf.rail` | `sprites/infrastructure/rail-tiles.webp` | 39×54 | 39×18 | 1 × 3 | 3 | 5 |
| P1 | `sprite.inf.pylon` | `sprites/infrastructure/pylon-sheet.webp` | 81×52 | 27×52 | 3 × 1 | 3 | 5 |
| P1 | `sprite.con.planned` | `sprites/construction/planned.webp` | 85×47 | 85×47 | single | 1 | 5 |
| P1 | `sprite.veh.ship.tanker` | `sprites/vehicles/ship-tanker-sheet.webp` | 568×71 | 71×71 | 8 headings × 1 | 8 | 10 |
| P1 | `sprite.veh.train.grain` | `sprites/vehicles/wagon-grain-sheet.webp` | 432×27 | 27×27 | 16 headings × 1 | 16 | 5 |
| P1 | `sprite.veh.truck` | `sprites/vehicles/truck-sheet.webp` | 200×75 | 25×25 | 8 headings × 3 | 24 | 5 |
| P1 | `sprite.veh.plane` | `sprites/vehicles/plane-sheet.webp` | 416×52 | 52×52 | 8 headings × 1 | 8 | 5 |
| P1 | `sprite.env.cloud` | `sprites/environment/cloud-sheet.webp` | 888×452 | 444×226 | 2 × 2 | 4 | 80 |
| P1 | `sprite.bld.tower.lights` (rec.) | `sprites/buildings/tower-lights.webp` | 104×474 | 52×158 | 2 × 3 | 6 | 5 |
| P1 | `sprite.bld.office.lights` (rec.) | `sprites/buildings/office-lights.webp` | 142×180 | 71×90 | 2 × 2 | 4 | 5 |
| P1 | `sprite.bld.apartments.lights` (rec.) | `sprites/buildings/apartments-lights.webp` | 122×210 | 61×105 | 2 × 2 | 4 | 5 |
| P2 | `sprite.bld.battery` | `sprites/buildings/battery-sheet.webp` | 152×47 | 76×47 | 2 × 1 | 2 | 5 |
| P2 | `sprite.bld.battery.pad` | `sprites/buildings/battery-pad.webp` | 304×47 | 76×47 | 4 × 1 | 4 | 5 |
| P2 | `sprite.bld.greenhouse` | `sprites/buildings/greenhouse-sheet.webp` | 450×47 | 90×47 | 5 × 1 | 5 | 10 |
| P2 | `sprite.bld.greenhouse.pad` | `sprites/buildings/greenhouse-pad.webp` | 450×47 | 90×47 | 5 × 1 | 5 | 5 |
| P2 | `sprite.bld.campus` | `sprites/buildings/campus-sheet.webp` | 475×76 | 95×76 | 5 × 1 | 5 | 15 |
| P2 | `sprite.bld.campus.pad` | `sprites/buildings/campus-pad.webp` | 475×76 | 95×76 | 5 × 1 | 5 | 10 |
| P2 | `sprite.bld.desal` | `sprites/buildings/desal-sheet.webp` | 425×52 | 85×52 | 5 × 1 | 5 | 10 |
| P2 | `sprite.bld.desal.pad` | `sprites/buildings/desal-pad.webp` | 425×52 | 85×52 | 5 × 1 | 5 | 5 |
| P2 | `sprite.inf.runway` (proposed) | `sprites/infrastructure/runway-tiles.webp` | 39×81 | 39×27 | 1 × 3 | 3 | 5 |
| P2 | `sprite.env.smoke` | `sprites/environment/smoke-sheet.webp` | 340×85 | 85×85 | 4 × 1 | 4 | 10 |
| P2 | `sprite.env.fireplume` | `sprites/environment/fire-plume-sheet.webp` | 840×306 | 105×153 | 8 frames × 2, 6 fps | 16 | 65 |
| P2 | `sprite.env.cyclone` | `sprites/environment/cyclone.webp` | 540×540 | 540×540 | single | 1 | 75 |
| P3 | (rec.) road ends | `sprites/infrastructure/road-ends.webp` | 195×23 | 39×23 | 5 × 1 | 5 | 5 |
| P3 | (rec.) landmark cut-outs | `maps/living-v2/cutouts/<landmark>.webp` | per landmark | — | single each | — | lean only |

Totals (sprites, embedded): **P0 28 files, 495 KB; P1 28 files, 360 KB; P2 12 files, 220 KB.**
Base painting embedded set (BP-02, 04, 05, 06): **1,140 KB**; lean-only BP-01 and BP-03: 3,200 KB.

---

## 11. Delivery checklist

For every file (in addition to manifest 5.1):

1. Path and name exactly as section 10; lower-case kebab-case; registry id in the delivery note.
2. Sheet and cell sizes exact; columns and rows in the documented order; unused cells fully
   transparent.
3. Every cell has 4 px of alpha-0 padding (route tiles: top and bottom only, with seamless left
   and right edges, checked by tiling three copies side by side).
4. Straight alpha, no halos on black, white and the terrain layer; transparent pixels exactly 0.
5. Anchor: the ground contact point is exactly at the documented cell pixel in every cell
   (overlay a 1 px marker in review; remove before delivery).
6. **No baked ground** in structure cells; **no baked cast shadow** anywhere; contact shadow and
   occlusion present on structures; pads and `top` sprites feathered 6–10 px.
7. Light from the upper left on every cell, every heading and every frame.
8. Stage columns: S1 leaves room for S2 (80–85% height for high-rise, about 80% width for
   low-rise); weak columns are idle (private) or ageing (public) as specified; nothing demolished.
9. Emitter points (factory, works, plant), the turbine hub and pylon cable points exactly at the
   documented cell pixels in every relevant cell.
10. Animations: frame 0 equals the static cell; loops seamless; frame counts and fps as specified;
    crane slew follows θ(k) = 60° × cos(2πk/16).
11. Vehicles: one painted cell per heading (heading 0 = north, clockwise), east-facing cell matches
    the registry box.
12. Scale check: composite on the new terrain at 1× and 0.5× at a site of the right class; the
    sprite reads at 0.5× and sits with the painted city cores within ±10% in size and value.
13. No text, numerals, logos, flags, brands, real buildings beyond the listed landmarks.
14. WebP quality per 3.3; each file within budget; masks PNG lossless with exact class colours
    (verify with a colour count: land-use mask exactly ten colours).
15. Base painting: terrain + vegetation composite is the full painting; development areas and
    corridors open in both layers; exclusion zones respected; calibration SVG, CSV and reference
    PNG agree.
16. Masters (PSD or 16-bit TIFF/PNG at 2× master scale for sprites, layered 3840 or 7680 for the
    painting) delivered to the client archive, not to `assets/`.

---

## 12. Notes for the developer (registry reconciliation)

These are the code-side changes this commission assumes; none are made by this document.

- **Manifest records** for sprite sheets in `src/assets/manifest.js` (`kind: 'sprite'`) with
  `cell`, `cols`, `rows`, `anchor` (cell px), `pad: 4`, and for animations `frames`, `fps`; for
  building sheets the column order `['construction','complete','expanded','weak','weakExpanded']`
  and for pads `['planned','foundations','construction','finished','finishedExpanded']`.
- **Recommended registry additions** in `src/assets/sprites.js`: a `pad` art id per building
  (`sprite.bld.<kind>.pad`); `active` for the berth; `rotor: { art: 'sprite.bld.turbine.rotor',
  hub: [0.5, 0.06], size: [28, 28] }` for the turbine; `cable: [[0.15, 0.12], [0.85, 0.12]]` for
  the pylon (box fractions of the cable points); `lights` for tower, office, apartments; `art:
  'sprite.inf.runway'` for the runway; `headings: 8 | 16` for vehicles (the renderer picks the
  nearest heading cell and rotates by the residual rather than rotating one image).
- The **maps registry** (`src/world/maps.js`) already holds a commented `living-v2` entry
  (`art: 'map.livingEconomy2'`, 3840×2400, `embeddedBuildings: false`, `scale: 2.42`). Enable it with
  the SITES table transcribed from the calibration sheet (same ids, coordinates in 3840 px) and add
  references to the vegetation, water and land-use files and the hub, emitter, berth and lane anchors.
  Because the embedded build ships the 1920 terrain, draw it scaled ×2 into the 3840 coordinate space.
- Sprite images are delivered with 4 px padding: draw each cell offset by the padding so the box
  (registry `size`) lands where the procedural placeholder's does; emitter points are computed from
  the box (as `renderer.js` does now) and match the cell pixels in this document.
