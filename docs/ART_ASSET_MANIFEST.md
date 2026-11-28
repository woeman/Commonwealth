# COMMONWEALTH: The Dismal Science — Art Asset Manifest and Art-Direction Brief

Status: **planned artwork** (Art Pack 02 onwards). Delivered artwork: Art Pack 01 (2026-11).
Owner: art direction. Audience: commissioned illustrators and the game's developers.
Identity: **Australian Art Deco meets immersive economic grand strategy.**

> **v0.3 world art is specified in [`ART_PACK_02.md`](ART_PACK_02.md).** Every modular living-world
> sprite in the v0.3 registry (`src/assets/sprites.js`) and the replacement base painting with its
> layers, masks and calibration sheet are specified there, file by file. It uses this document's
> visual bible and technical rules, and supersedes the map and sprite entries P0-02, P0-05, P0-06,
> P0-12, P1-08, the registry-backed P2-04 buildings and the P2-05 fire-smoke and cloud-shadow
> overlays below (notably, v0.3 sprites carry no baked cast shadow). All other entries stand.

---

## 1. Purpose and how to use this document

This brief specifies every planned illustration, sprite, icon and medallion for COMMONWEALTH, with
enough detail to paint each one without further questions, and to drop it into the game without
any rework.

**For the artist**

- Section 2 is the visual bible. It was measured from the two Art Pack 01 paintings; everything
  new must look as if it came from the same hand, the same afternoon and the same camera.
- Section 3 lists the technical rules that apply to every file (resolution, format, alpha, size
  budgets, content prohibitions).
- Section 4 is the manifest: one entry per deliverable, grouped by priority tier. Each entry gives
  the **registry id**, the **exact file path and file name**, pixel dimensions, transparency,
  camera, lighting, composition with UI safe areas, what the asset does in the game, and
  dependencies. **Deliver files with exactly these names, to exactly these paths.** If you cannot
  meet a specification, say so before painting rather than renaming or resizing.
- Section 5 is the delivery checklist.

**For developers**

- Every entry maps to one record in `src/assets/manifest.js` (`id`, `file`, `kind`, `w`, `h`,
  `alpha`, `use`, `credit`) and one file under `assets/`. The build embeds every declared file
  that exists and warns about declared files that are missing, so you may declare an entry as soon
  as the artist confirms the commission, and the game keeps rendering its no-art fallback until the
  file lands.
- Screens must always work without art (`hasAsset()`, `.no-art` fallbacks). Nothing in this brief
  changes that rule.
- Sprite entries add a few optional fields to the manifest record (`anchor`, `cell`, `cols`,
  `rows`, `frames`, `fps`); see section 5.2.

**Conventions used below**

- Coordinates and safe areas are percentages of the image's width (x, from the left) and height
  (y, from the top). "x 0–38%" means the left 38% of the image.
- **mpx** ("map pixel") is one pixel of the Art Pack 01 map painting at its native 1586×992.
  Sprite sizes are given in mpx (what the existing painting shows) and in master pixels.
- **Master scale** is the 3840×2400 re-mastered map (section 4, P0-02). One mpx = 3840 / 1586 =
  **2.42 master pixels**. All map sprites are delivered at master scale.
- Priority tiers: **P0** = Art Pack 02 (the next pack); **P1** = Art Pack 03; **P2** = Art Pack 04;
  **P3** = backlog, commissioned when budget and scope allow.

---

## 2. Visual bible (measured from Art Pack 01)

### 2.1 What Art Pack 01 contains

| Registry id | File | Native | Notes |
|---|---|---|---|
| `branding.splash` | `assets/branding/commonwealth-splash.webp` | 1586×992 (16:10), opaque, 783 KB | Main-menu splash. Eye-level-to-slightly-elevated panorama: gum branch (top-left), Uluru and red ranges (far left), mine headframe and spoil heaps, smoking stacks and conveyors, grain silos, port cranes and a bulk carrier, a harbour city with Deco towers, Opera House, Harbour Bridge and Sydney Tower (right), ferry and yachts, homestead with windmill and sheep, a maroon-and-cream diesel hauling ore wagons (lower right), ripe wheat and a gumnut-blossom branch (lower left), all inside a painted Deco frame. |
| `map.livingEconomy` | `assets/maps/australia-living-economy.webp` | 1586×992 (16:10), opaque, 725 KB | Bird's-eye "living economy" of Australia (artistic, not cartographic): open-cut iron ore pit with haul trucks (north-west), ports with cranes and ships, wheatbelt with silos and a harvester, a freight train crossing the interior, Uluru at the centre, wind farm, solar field and a coal power station (east), an airport, Deco skylines in each capital, a stadium, the Opera House and bridge (south-east), the reef (north-east), Tasmania (bottom centre), a container ship at sea (south), cumulus clouds in the four corners. |

Measured landmark positions (useful for hotspots and sprite placement; % of image):

- Splash: Uluru 24%, 30% · mine headframe 10%, 34% · silos 34%, 57% · bulk carrier 56%, 60% ·
  Opera House 72%, 45% · bridge 88%, 38% · tower 84%, 26% · cloud break with sunbeams 70%, 23% ·
  homestead 12%, 64% · locomotive 77%, 79%.
- Map: Uluru 46%, 32% · open-cut pit 28%, 25% · wind farm 62%, 19% · solar field 60%, 29% ·
  power station 68%, 30% · airport 71%, 44% · freight train (loco) 42%, 49% · silos 40%, 56% ·
  harvester 41%, 61% · factory district 59%, 52% · stadium 69%, 60% · Opera House 88%, 58% ·
  bridge 94%, 55% · north-east clock-tower skyline 88%, 35% · west-coast skyline 16%, 48% ·
  reef 88%, 12% · Tasmania 65%, 88% · container ship at sea 27%, 79% · ships at the south-east
  port 83%, 69%, west-coast port 5%, 60%, north-west port 7%, 23%, north port 31%, 11%.

### 2.2 Palette

Sampled with PIL from both paintings (median of hue-filtered pixels in each named region; "dark"
and "light" are the 10th and 90th percentiles). The game's CSS tokens in `src/styles/00-base.css`
are listed alongside: UI tokens are tuned for text contrast, painted values are what the paintings
actually contain. **Paint with the painted values; never sample the UI tokens into art.**

| Family | Painted swatches (dark / median / light) | Where measured | UI token (CSS) |
|---|---|---|---|
| **Eucalyptus green** | `#1d2514` / `#283325` / `#31453c`; lit sage leaf `#6f7760`; map canopy `#414822`, lit canopy `#7b8134`, pasture `#717736` | Splash gum leaves; map woodland | `--c-euc-700 #3e5a44`, `--c-euc-500 #6e8f6c` |
| **Antique gold** | `#935e1e` / `#bb7f3b` / `#fac283`; top fillet `#eab966`, peak `#ffd889` | Splash frame fans and fillets | `--c-gold-700 #8a6a2c`, `--c-gold-500 #c49a4c`, `--c-gold-300 #e6cb8b` |
| **Deco enamel green** (frame panels) | `#1c2b23` / `#27372e` / `#394737`; teal variant `#172724` / `#1c312b` / `#243b3a` | Splash frame field behind the fans | — |
| **Deep ocean teal** | open sea `#032e3b` / `#063643` / `#064b56`; coastal `#0f4b59`; reef shallows `#08777a` / `#258b8a` / `#55b2a7`; harbour `#1e5968` / `#3a6775` / `#467587` | Map ocean; splash harbour | `--c-teal-700 #0b3f4a`, `--c-teal-500 #17707a`, `--c-teal-300 #5fb0ad` |
| **Midnight navy** | deepest sea shadow `#012a38`, `#092134`; sky blue `#3f5d78` / `#4e6f8a` / `#667f99` | Map deep water; splash upper sky | `--c-navy-900 #08111d` … `--c-navy-600 #1b304b` |
| **Warm sandstone** | map towers `#b28140` / `#d0a668` / `#f9cc9d`; splash towers in sun `#de9243` / `#f7c574` / `#fedd9f` | Deco towers, civic buildings | `--c-sand-500 #d4b48a`, `--c-sand-300 #e8d3b0` |
| **Burnt ochre** | map desert `#7b452e` / `#c9692c` / `#df9440`; red rock `#852e09` / `#a44628` / `#db6c40`; splash Uluru `#c25342` / `#e67154` / `#f38563`; terracotta roofs `#935337` / `#ca6442` / `#ee7e56` | Interior desert, Uluru, roofs | `--c-ochre-700 #8e3d1d`, `--c-ochre-500 #c0602f`, `--c-ochre-300 #e39461` |
| **Wheat gold** | splash wheat `#cb6204` / `#e49633` / `#ffc354`; map wheat `#ae8e10` / `#eba133` / `#ffc048` | Wheat, dry grass | — |
| **Ivory / parchment** | Opera shell `#e0b680` / `#fcd88c` / `#fbf0ab`; map clouds `#d7a47e` / `#f0c396` / `#ffd7ac`; splash cloud tops `#e0a172` / `#f7c385` / `#fee39e` | Sunlit whites (never pure white) | `--c-ivory #f6efdc`, `--c-parch #ebdfc3` |
| **Atmosphere lavender** | `#6f6b81` / `#847b8d` / `#9686a0`; map cloud shadow `#9b7a72` | Cloud undersides, distant ranges | — |
| **Shadow** | warm shadow (splash) `#1c0b00` / `#221912` / `#29201f`; building shade `#3d3733`; deep maroon `#642821` (loco), `#703635` (hull) | Shadow cores, dark accents | `--c-ink #1a1d24` |

Palette rules:

1. **Whites are warm.** The brightest values in both paintings are cream-gold (`#fbf0ab`,
   `#fee39e`, `#ffd7ac`). Never use pure `#ffffff` except as tiny specular glints on water or
   chrome, at most a few pixels.
2. **Blacks are coloured.** Shadow cores are warm umber on land (`#221912`) and navy-teal on water
   (`#012a38`). Never use pure `#000000`.
3. **Temperature split:** lit planes warm (gold, ochre, sandstone), shadows and distance cool
   (teal, navy, lavender). Atmospheric perspective pushes distant ranges to lavender `#847b8d`.
4. **Saturation is high in the mid-tones and low in the shadows.** Keep saturated ochre and teal
   for the middle values; shadows desaturate toward umber or navy.
5. **Accent colours** (rare, small): maroon `#642821` and cream (rolling stock, hulls), terracotta
   roofs, ship hull red-brown, container stacks in muted orange/blue/teal.

### 2.3 Lighting — one canonical key light for every asset

Measured from Art Pack 01:

- **Map painting:** lit faces are on the screen-left of every object, the darkest faces on the
  screen-right; cast shadows fall to the **lower right** (trees, aircraft, silos, Uluru's right
  flank and base). Shadows are short: roughly half to two-thirds of the object's on-screen height,
  so the sun is fairly high. Grade: warm golden afternoon.
- **Splash:** towers, Opera House shells and silos are lit on their left faces with the right
  faces in shade; the sky has a cloud break with crepuscular rays right of centre (about 70%, 23%)
  — an atmospheric effect, not the key light direction. Grade: golden hour, warmer and lower than
  the map.

**Canonical key light (all new art, all sprites, all scenes):**

| Property | Value |
|---|---|
| Direction (screen space) | From the **upper left**: light travels down-and-right across the picture. |
| Direction (ground space, map north = screen up) | Azimuth **315° (north-west)**, elevation **55°** above the ground plane. |
| Cast shadows on the map | Fall **down-right at about 27° below the horizontal** on screen, length about **0.6 × the object's on-screen height**. Shadow colour `#10202c` (navy) at 40–50% opacity over land, softened at the far end; contact shadow (darkest, `#10202c` at 65%) directly under the object for 1–3 master px. |
| Face values (buildings, vehicles) | Roof / top planes 100% (brightest, warm); front faces turned toward the lower left 75–85%; faces turned toward the lower right 45–55% (cool, reflected light from the ground in burnt ochre or teal near water); undersides and recesses 25–30%. |
| Colour temperature | Key: warm gold (highlight target `#fedd9f`). Fill: cool sky bounce (`#4e6f8a` to `#5fb0ad` tint in shadows). Rim: optional thin gold rim on the shadow side of tall objects only (towers, cranes, headframes). |
| Time of day | Map and sprites: **mid-to-late afternoon**, high warm sun. Splash and key art: **golden hour**. Interiors: **late-afternoon window light**. Crisis art may darken (storm, smoke, night) but the key light still enters from the upper left. |

Interiors and portraits apply the same rule in their own frame: **the key light enters from
frame-left, slightly above**, and shadows fall to frame-right.

### 2.4 Camera conventions

#### Map painting (measured)

- Not isometric and not cartographic. A **high-oblique, mildly perspective bird's-eye view looking
  north** (screen up ≈ north). The continent's footprint is vertically compressed to about
  0.60–0.65 of its width-to-height proportion (≈ 38–40° camera elevation for the terrain), while
  objects on it are drawn from a lower angle: the stadium's rim ellipse and silo caps read at about
  0.3–0.45 height-to-width (≈ 20–27°). This "diorama cheat" (steep terrain, lower object angle)
  is deliberate and must be preserved.
- Verticals are parallel (no visible convergence). Buildings are mostly turned so their front face
  angles toward the lower left with a narrower second face toward the lower right.
- Scale is "hero scale": iconic objects are enlarged relative to their surroundings (haul trucks,
  ships and the train are much larger than true scale relative to houses).

#### Map sprites (canonical, so sprites sit seamlessly on the painting)

| Property | Value |
|---|---|
| Projection | **Orthographic (parallel) projection**, verticals vertical. No perspective convergence inside a sprite. |
| Camera elevation | **30°** above the ground plane: a circle on the ground draws as an ellipse with height = 0.50 × width; vertical heights draw at cos 30° = 0.87 of their length. This sits between the painting's terrain angle and its object angle and matches its buildings when composited. |
| Camera heading | Looking **north** (screen up). |
| Building yaw | Buildings rotated **30°** so the long front face angles toward the lower left (lit, 75–85%) and the short side toward the lower right (shade, 45–55%). Rows of terrace houses and wharves may run parallel to the screen if the painting's street grid at that spot does. |
| Vehicles | Rendered at 8 or 16 **screen headings** (see each entry): heading 0 = travelling screen-up (north), then clockwise in equal steps. |
| Scale | Hero scale, matched to the painting (table in 4.P0-10 and 4.P1-08). Never scale by real-world metres. |
| Anchor | The **ground contact point**: for buildings, the centre of the footprint on the ground plane; for ships, the centre of the hull at the waterline; for trains, the midpoint between bogies on the rail; for aircraft in flight, the point on the ground directly below the fuselage centre (the aircraft itself is drawn above it, see P0-10). Given in pixels from the top-left of the sprite cell. |

#### Splash and key art

Elevated eye level, as Art Pack 01: horizon at **31–33% from the top** (the line where Uluru's base
meets the plains), camera roughly 40–60 m above the ground (a hilltop view), lens equivalent
**35 mm** full-frame, mild perspective, layered depth: foreground framing plants, midground
industry and city, far ranges.

#### Interiors

- Eye level **1.5 m** (standing adult), lens **35 mm** full-frame equivalent (about 54° horizontal
  field of view), two-point perspective with **verticals corrected** (no keystoning).
- Horizon (eye line) at **45% from the top**.
- Unpopulated rooms (no people), lived-in props. The player is the occupant; empty chairs invite
  them in.

#### Portraits

- Head-and-shoulders to chest, three-quarter turn **toward frame-left** (toward the light), eyes to
  camera or just past it.
- Camera at the sitter's eye height, lens equivalent **85 mm** (no wide-angle distortion).
- Framing fixed for every portrait so they tile as a set (exact numbers in P0-07).

### 2.5 Brushwork, edges and outline treatment

- **Painterly oil/gouache**, visible directional strokes that follow form: swirling impasto in
  cumulus clouds, horizontal strokes in water, vertical strokes in grass and wheat, crisp flat
  planes on architecture.
- **No ink outlines.** Edges are defined by value and colour contrast. Man-made objects have firm,
  straight, slightly painterly edges; foliage, clouds and smoke have soft, broken edges.
  A dark warm contour (`#2a1d12` range) may appear only where a shadow core meets a lit plane.
- **Highlights are thick and warm** (gold-cream), placed on the upper-left edges of forms.
- Fine detail density is high at the focal point and falls off toward the edges and into shadow.
  Windows, rails, ropes and crane lattices are suggested with a few strokes, not drawn.
- Sprites: the same brushwork at master scale. Avoid noisy single-pixel texture; at the sizes the
  map is shown, it reads as dither. Silhouettes must stay readable when the sprite is shown at
  50% of master size.

### 2.6 Art Deco ornament vocabulary

Measured from the splash frame and used for every frame, medallion, interior and icon:

- **Stepped sunburst fans** in the corners: four to five rays fanning from the corner, each ray a
  tapered gold panel with a thin darker gold inner edge; rays separated by enamel-green fields.
- **Inverted keystone fan** at the top centre: a narrow fan of rays hanging from the top rail,
  flanked by two shallow scalloped wings (about x 46–54%, y 0–7% of the Art Pack 01
  splash).
- **Double gilt fillet**: an outer and an inner gold rule with a narrow enamel band between; the
  inner rule turns each corner with a **concave quarter-round notch** (the inner frame edge is cut
  by a curve where it meets a fan).
- **Enamel fields** in deep eucalyptus green (`#27372e`) or teal-green (`#1c312b`) with a faint
  brushed texture.
- Other permitted motifs: chevrons and zigzags, ziggurat step profiles, triple "speed lines",
  stepped skyscraper silhouettes, faceted geometric sun, geometric wheat sheaves, stylised gum
  leaves, gumnuts and blossom, wattle, waratah, banksia, the lyrebird tail (sparingly), cogwheels
  and rail wheels, anchor and chain, stylised coastline arcs.
- **Foreground breaks the frame**: in key art, a gum branch or wheat may overlap the frame (as in
  Art Pack 01). Never more than two such overlaps per image.
- **Not permitted:** the Commonwealth Coat of Arms or any real government crest or seal, the
  Australian flag or state flags rendered as flags, real agency logos, banknote or coin designs,
  and Aboriginal and Torres Strait Islander art styles or motifs (dot painting, rarrk
  cross-hatching, sacred designs). A seven-pointed star and a generic Southern Cross star field are
  acceptable as ornament.

### 2.7 Typography is live HTML

The game sets all text in HTML using its embedded typefaces (Cinzel for display capitals,
Cormorant Garamond for serif text, Marcellus for engraved labels). **Never paint text, numerals,
letters or logos into any artwork.** Signage, newspapers, documents, screens and ship names are
painted as illegible abstract marks. Medallion cartouches and frame panels that will carry text are
left blank (see their entries). This keeps art reusable across languages, years and scenarios.

### 2.8 Safe zones for UI overlays (global)

- **Full-viewport art** (splash, map, key art) is shown with `object-fit: cover`. On screens
  wider or taller than 16:10 it is cropped. With the splash's `object-position: 50% 42%`, a 21:9
  screen shows about y 13–82% and a 4:3 screen shows about x 8–92%. The menu camera also drifts
  and zooms up to 1.13× (origin 62%, 40%). **Keep every focal element inside x 10–90%, y 14–80%.**
- **Banner headers** (department dossiers, events) show a horizontal band of the image; each
  entry says which band.
- **Text panels** sit on the left in this game (dossier titles, the menu, event headlines). Keep
  the left third of headers and key art lower in contrast and detail; place focal points in the
  right half.

### 2.9 Content rules

- **Fictional people only.** The 13 advisers are fictional; real economists appear in the game
  only as named intellectual influences, never as portraits. No real politicians, officials,
  public figures or recognisable private individuals; do not use photographs of real people as
  likeness references.
- **No real brands.** No company logos, liveries, product names, bank or airline colours, mining
  company colours, supermarket or vehicle badges. Ships, trains and aircraft wear generic liveries
  (the splash locomotive's maroon-and-cream is the house livery for all rail).
- **Landmarks.** Art Pack 01 already shows Uluru, the Sydney Opera House, the Harbour Bridge and
  Sydney Tower. New art should prefer generic Deco skylines and invented civic buildings. Before
  release the client should check the current Parks Australia guidance on commercial images of
  Uluru-Kata Tjuta and the Sydney Opera House Trust's rules on commercial use of the building's
  image; do not add further close-up depictions of either until that check is done.
- **First Nations people and places:** depict Aboriginal and Torres Strait Islander characters as
  contemporary Australians, never as costume or stereotype; no sacred sites at close range; if a
  character is written as First Nations, a cultural consultant should review the portrait.
- **Diversity:** the cast should look like Australia: a range of ages, genders, body types, skin
  tones and cultural backgrounds, including people with disability, in urban and regional settings,
  without tokenism or caricature.
- **No graphic injury or death** in crisis art. Show consequences through places, objects and
  weather (empty streets, closed shutters, dry dams, smoke on the horizon), not suffering bodies.
- **No text** (section 2.7).

---

## 3. Global technical rules

### 3.1 Resolution: masters and delivery

| Asset family | Master (keep, never shipped) | Delivered file (shipped in `assets/`) |
|---|---|---|
| Full-viewport paintings (splash, map, layers) | 3840×2400 (16:10) | 2560×1600 WebP |
| Interiors | 3840×2160 (16:9) | 2560×1440 WebP |
| Crisis and historical illustrations | 2880×1620 (16:9) | 1440×810 WebP |
| Regional environments | 2880×1620 (16:9) | 1440×810 WebP |
| Portraits | 2048×2560 (4:5) | 512×640 WebP |
| Medallions | 1536×1536 | 384×384 WebP with alpha |
| Map sprites | Painted at 2× master scale (4.84 px per mpx) | Master scale (2.42 px per mpx), WebP with alpha |
| Icons | Vector | SVG, 24×24 viewBox |

Masters are delivered separately (section 5.1) as layered PSD or 16-bit TIFF/PNG, never into
`assets/`. Master compositions must be identical to the delivered files (same crop, same
layers), so a later re-export at another size needs no repainting.

**Retina and 4K.** The game does not use `srcset`; one file per id. Delivered sizes above are
chosen so that the image is sharp at the size the UI shows it on a 2× display (for example,
portraits are shown at up to 256×320 CSS pixels). Full-viewport paintings at 2560×1600 are slightly
soft on 4K screens; a 3840×2400 export is listed in P1 for the lean (`--no-embed`) build only.

### 3.2 Format and quality

- **Opaque paintings:** WebP lossy, quality 78 for 2560-class files, 82 for files up to 1920 wide,
  `method 6` (slowest, best compression), no metadata (strip EXIF/XMP/ICC after converting to
  sRGB).
- **Alpha images (layers, sprites, medallions):** WebP lossy with alpha, quality 85, alpha quality
  100; or WebP lossless when that is smaller (pixel-art-like flats). Test both and ship the
  smaller.
- **Icons:** SVG (section 4, P0-09).
- **Colour space:** sRGB IEC61966-2.1, 8 bits per channel in delivered files. Convert, do not
  assign. No embedded profile in the delivered WebP (the browser assumes sRGB).
- Measured for reference: re-encoding the current 1586×992 splash with quality 82, method 6 gives
  479 KB (the delivered file is 783 KB); quality 78 gives 416 KB. Expect roughly 0.20–0.30 bytes
  per pixel for these paintings at quality 78–82.

### 3.3 Alpha requirements

- **Straight (unassociated) alpha**, not premultiplied.
- **No matte halos**: colour under semi-transparent edge pixels must be the object's own edge
  colour, not white, black or the background it was painted over. Paint sprites on a mid-grey or
  directly on a copy of the map, then extract with decontaminated edges.
- **2 px fully transparent padding** on every side of every sprite cell, layer crop and medallion
  (alpha 0, colour bleed allowed). Nothing may touch the cell edge.
- Fully transparent pixels must be truly 0. Shadows are semi-transparent navy (section 2.3), never
  black, and are part of the same image unless the entry says "separate shadow".
- Parallax layers: alpha edges soft where the subject is soft (foliage, haze), crisp where it is
  hard (architecture), and painted **past the visible edge** behind nearer layers (section 4,
  P0-03).

### 3.4 File naming

- Lower-case kebab-case, ASCII only: `assets/<folder>/<subject>[-<variant>].<ext>`.
- Animated sheets end in `-sheet`; state variants end in `-locked`, `-night` and so on.
- Registry ids are dotted camelCase: `<family>.<subject>[.<variant>]`, for example
  `interior.treasury`, `portrait.adviser.whitcombe`, `sprite.ship.bulk`.
- **Use the exact names in section 4.** Do not add version numbers to file names; the registry
  credit field records the pack (for example `credit: 'Art Pack 02'`).

### 3.5 Size budgets (single-file release)

The release is one HTML file with every declared asset embedded as base64, which adds about one
third to each file's size. Lecturer Studio's student export copies the whole file, so every
kilobyte is multiplied by the number of activities a lecturer uploads to their LMS.

- **Per-asset budgets** are given in each entry (KB = 1024 bytes, the delivered file). If a file
  is over budget, lower quality in steps of 2 (not below 70 for paintings, 80 for alpha), then
  simplify flat areas; never shrink the dimensions without agreement.
- **Pack budgets (raw files, before base64):**

| Tier | Budget | Running total (incl. Art Pack 01 fonts, 184 KB) |
|---|---|---|
| P0 | ≤ 7.0 MB | ≤ 7.2 MB |
| P1 | ≤ 5.0 MB | ≤ 12.2 MB |
| P2 | ≤ 5.0 MB | ≤ 17.2 MB (full release only; needs the `pack` field below) |
| P3 | lean build only unless budget is reclaimed | — |

- **Recommendation to developers (dependency for P1 onwards):** add a `pack: 'core' | 'full'`
  field to manifest records and a build switch so the classroom/student-export file embeds only
  `core` art (P0 plus medallions; target ≤ 8 MB raw), while the full release embeds everything and
  the lean build (`--no-embed`) loads the rest from `assets/`. Until that exists, keep the running
  total at or under 12 MB raw.
- When a P0 asset supersedes an Art Pack 01 file (the re-mastered splash and map, the clean map
  plate), the superseded file leaves the embedded build (section 5.2).

### 3.6 Other rules

- No text, logos, real people, real brands, real politicians (sections 2.7 and 2.9).
- No signatures or watermarks in delivered files (credit is recorded in the manifest and the
  credits screen).
- No AI-upscaled detail passed off as painted detail in masters: re-masters must be repainted or
  painted at master size so that 3840×2400 holds genuine detail.
- Each delivered file must decode in current Chrome, Edge, Firefox and Safari (all support WebP).

---

## 4. Manifest

Each tier opens with a summary table, followed by a specification card for each entry.
"Opaque" = no alpha channel. Budgets are per delivered file.

### Tier P0 — Art Pack 02 (next pack)

Goal: make the first five minutes cinematic (true-depth menu, 2560-class paintings), give the
two core departments their rooms, give the 13 advisers real faces, give the four most consequential
shocks an image, replace placeholder icons, and make the living map move.

| # | Registry id | File (under `assets/`) | Size | Alpha | Budget |
|---|---|---|---|---|---|
| P0-01 | `branding.splash` (re-master) | `branding/commonwealth-splash.webp` | 2560×1600 | no | 950 KB |
| P0-02 | `map.livingEconomy` (re-master) | `maps/australia-living-economy.webp` | 2560×1600 | no | 950 KB |
| P0-03 | `branding.splash.sky` · `.far` · `.mid` · `.near` · `.train` · `.ferry` · `.gum` · `.wheat` | `branding/splash-layer-*.webp` (8 files) | 2560×1600 canvases, two cropped | 7 yes, sky no | 2,350 KB total |
| P0-04 | `branding.frame` · `branding.frame.keystone` | `branding/deco-frame-9slice.webp`, `branding/deco-frame-keystone.webp` | 2400×1500; 560×180 | yes | 160 KB; 30 KB |
| P0-05 | `map.livingEconomy.plate` | `maps/australia-living-economy-plate.webp` | 2560×1600 | no | 950 KB |
| P0-06 | `map.livingEconomy.guide` | `maps/australia-living-economy-guide.svg` | viewBox 0 0 3840 2400 | — | 40 KB |
| P0-07 | `interior.treasury` | `interiors/treasury-budget-room.webp` | 2560×1440 | no | 520 KB |
| P0-08 | `interior.rba` | `interiors/rba-board-room.webp` | 2560×1440 | no | 520 KB |
| P0-09 | `portrait.adviser.<id>` ×13 | `portraits/adviser-<id>.webp` | 512×640 | no | 65 KB each (845) |
| P0-10 | `event.<id>` ×4 | `events/<event-id>.webp` | 1440×810 | no | 200 KB each (800) |
| P0-11 | `icon.<name>` ×32 | `icons/<name>.svg` | 24×24 viewBox | — | 2 KB each (64) |
| P0-12 | `sprite.*` vehicles and movers | `sprites/*.webp` (8 sheets) | per card | yes | 560 KB total |

Embedded P0 total once integrated (layers replace the flat splash; the plate replaces the painted
map): layers 2,350 + frame 190 + plate 950 + guide 40 + interiors 1,040 + portraits 845 + events
800 + icons 64 + sprites 560 ≈ **6.8 MB**. The re-mastered flat splash and painted map (P0-01,
P0-02) ship in the lean build and serve as fallbacks.

---

#### P0-01 `branding.splash` — splash re-master

- **File:** `assets/branding/commonwealth-splash.webp`, **2560×1600 (16:10)**, opaque. Replaces the
  Art Pack 01 file at the same path (update `w`/`h` in the manifest). Master 3840×2400.
- **Subject and composition:** identical to Art Pack 01 (every element in the same place, same
  proportions; landmark positions in 2.1), repainted at master size with genuine detail. The
  painted Deco frame stays in this flat version.
- **Camera / light:** as Art Pack 01: elevated hilltop view, horizon at 31–33%, 35 mm; golden hour,
  key light from upper left, cloud-break sunbeams at about 70%, 23%.
- **UI:** wordmark and tagline (live HTML) top centre over x 22–78%, y 4–27%: keep this sky region
  free of hard-edged detail and of the brightest cloud highlights so the gold wordmark reads (the
  menu adds a dark radial scrim there). Menu list bottom-left x 3–33%, y 45–92%: keep it mid-dark
  (wheat in shade, not in full sun). Footer strip y 94–100%.
- **Function:** main-menu background for reduced-motion users and the lean build; fallback if any
  parallax layer fails to load. Slow 80 s camera drift and zoom (CSS), sunbeam and cloud-shadow
  overlays.
- **Dependencies:** none. Master also feeds P0-03 and P0-04 (paint them from the same master
  file).

#### P0-02 `map.livingEconomy` — living-economy map re-master

- **File:** `assets/maps/australia-living-economy.webp`, **2560×1600 (16:10)**, opaque. Replaces
  the Art Pack 01 file at the same path. Master 3840×2400.
- **Composition:** identical to Art Pack 01 (positions in 2.1), repainted at master size. Keep the
  four corner cloud banks: they are the legend and tooltip areas. Never paint state boundaries (the
  analytical atlas carries the geography).
- **UI:** top 0–6% sits under the command top bar; corners x 0–20% / 80–100% × y 0–18% and
  78–100% carry legends, overlay controls and tooltips (keep as cloud or open sea, no
  infrastructure). The selected-state readout panel floats in the south-west ocean area
  (x 2–30%, y 70–98%): keep it open water.
- **Function:** national overview stage ("Living Australian Economy", Policymaker and Commonwealth,
  `src/ui/living/`). The painting is never altered at runtime; all animation sits in separate
  overlays. Fallback when the plate (P0-05) or sprites are unavailable, and in the lean build.
- **Dependencies:** none. Paint P0-05 and P0-06 from this master.

#### P0-03 Splash parallax layer set

Eight files painted from the P0-01 master, which together composite exactly to the frameless
splash. Each layer is a full 2560×1600 canvas (so all share one coordinate system) unless noted.

| Registry id | File | Contents | Region (approx.) | Alpha | Depth factor | Budget |
|---|---|---|---|---|---|---|
| `branding.splash.sky` | `branding/splash-layer-sky.webp` | Sky, cumulus, sunbeams, a soft distant-land haze band; **no** land objects. Painted full-bleed edge to edge. | whole canvas; sky continues down to y 55% behind the land | no | 0.15 | 500 KB |
| `branding.splash.far` | `branding/splash-layer-far.webp` | Uluru, red ranges, distant plains, far mine headframe and spoil heaps | y 22–48% | yes | 0.30 | 300 KB |
| `branding.splash.mid` | `branding/splash-layer-mid.webp` | Industrial district, silos, conveyors, stacks (smoke stays painted, softened), port cranes, bulk carrier, harbour water, city, Opera House, bridge, tower, yachts | y 24–74% | yes | 0.55 | 600 KB |
| `branding.splash.near` | `branding/splash-layer-near.webp` | Homestead, windmill, sheep, fences, foreground hills, right-hand gum trees, railway embankment and **empty** track | y 52–100% | yes | 0.80 | 420 KB |
| `branding.splash.train` | `branding/splash-layer-train.webp` | The locomotive and five ore wagons only, on a transparent canvas cropped to **900×300** | placed at x 44–83%, y 69–86% of the splash | yes | 0.80 | 70 KB |
| `branding.splash.ferry` | `branding/splash-layer-ferry.webp` | The green-and-cream ferry with its wake, cropped to **300×140** | placed at x 77–86%, y 55–61% | yes | 0.55 | 20 KB |
| `branding.splash.gum` | `branding/splash-layer-gum.webp` | Gum branch, trunk and hanging leaves overlapping the top-left frame | x 0–48%, y 0–42% | yes | 1.40 | 200 KB |
| `branding.splash.wheat` | `branding/splash-layer-wheat.webp` | Ripe wheat and gumnut-blossom branch overlapping the bottom-left frame | x 0–60%, y 62–100% | yes | 1.60 | 240 KB |

- **Overpaint:** every layer must be painted complete **behind** the layers in front of it for at
  least **4% of the image width (about 100 px)** beyond each occluding edge, so that parallax
  offsets never reveal holes. Example: the mid layer continues the harbour and city behind the
  near layer's hills; the near layer continues the paddock behind the wheat.
- **Atmosphere:** depth haze belongs to the layer it sits on (far layer carries its own lavender
  haze); no semi-transparent haze sheets spanning layers.
- **Movers:** the train canvas's anchor is the front coupler of the locomotive on the rail
  (bottom-right of the loco). It glides along the track (2–3% of the width over 40 s, eased) in
  normal motion; static in reduced motion. The ferry drifts 1% and bobs ±1 px.
- **Function:** the menu stage stacks the layers (sky → far → mid → ferry → near → train → wheat →
  gum → frame) and translates each by pointer position × depth factor (current CSS moves the art
  by up to 14 px; with true layers, up to 8 px for the sky and 40 px for the foreground), plus the
  slow camera zoom.
- **UI:** same as P0-01; gum and wheat layers must not cover x 3–33%, y 45–92% with high-contrast
  detail (the menu list sits there).
- **Dependencies:** P0-01 master; developers add a layered stage to `src/ui/menu.js` (the flat
  splash remains the fallback).

#### P0-04 `branding.frame`, `branding.frame.keystone` — Deco frame kit

- **Files:** `assets/branding/deco-frame-9slice.webp`, **2400×1500**, alpha; and
  `assets/branding/deco-frame-keystone.webp`, **560×180**, alpha.
- **Subject:** the Art Pack 01 frame, re-painted as a resizable kit: double gilt fillet, enamel
  green band, corner sunburst fans (top-left, top-right, bottom-left, bottom-right; the two left
  fans as in Art Pack 01, the right fans mirrored), concave inner-corner notches.
- **Nine-slice geometry:** corners occupy exactly **300×300 px** squares; the edges between
  corners are uniform (repeatable or stretchable without visible change); the centre is fully
  transparent. Outer band thickness 30 px (the Art Pack 01 frame is about 12–15 px wide at
  1586). The keystone (top-centre inverted fan with its two scalloped wings) is separate because it
  must not stretch; its anchor is its top-centre point, placed at the frame's top centre.
- **Function:** CSS `border-image` frame around the splash at any aspect ratio (replacing the
  painted frame that is cropped on 21:9 and 4:3 screens), and reusable for the credits screen,
  report-card headers and the Historical Scenarios gallery.
- **Lighting:** gold lit from the upper left (highlights on upper-left edges of each ray).
- **Dependencies:** P0-01 master for exact motifs and colours.

#### P0-05 `map.livingEconomy.plate` — clean map plate

- **File:** `assets/maps/australia-living-economy-plate.webp`, **2560×1600**, opaque.
- **Subject:** P0-02 with every moving thing removed and the ground/water beneath repainted:
  all ships and their wakes, the freight train (rails stay), the aircraft on the apron (apron
  stays), haul trucks, the harvester (harvested stubble stays), sailing boats, wind turbine
  **rotors** (towers and nacelles stay), and chimney smoke plumes (chimneys stay). Livestock and
  trees stay painted.
- **Function:** default map stage once the movers (P0-12) are integrated: ships sail the lanes,
  the train runs the rail, rotors turn, smoke drifts, the aircraft follows its circuit. The plate is
  a separate painting delivered by the artist (the Art Pack paintings themselves are never
  edited). Movement is driven only by variables the simulation already computes (`sim.state.ind`,
  `sim.ctx.env`; for example shipping density from export volumes, plume density from
  manufacturing and electricity output) and never implies local outcomes the model does not
  compute. Static in reduced motion.
- **Dependencies:** P0-02, P0-06, P0-12.

#### P0-06 `map.livingEconomy.guide` — placement and hit-area guide

- **File:** `assets/maps/australia-living-economy-guide.svg`, `viewBox="0 0 3840 2400"` (master
  coordinates; scale by 2560/3840 for the delivered map). Plain SVG, no styles beyond
  `fill`/`stroke`, no text elements, under 40 KB.
- **Contents (one `<g id>` each):**
  - `regions`: one **invisible** hit polygon per state and territory
    (`<path id="NSW|VIC|QLD|WA|SA|TAS|ACT|NT">`) following the painted coastline, used only for
    pointer hit-testing. These are never drawn as borders or tints on the painting (project
    rule: accurate geography and state boundaries belong to the analytical atlas in the Map
    department, not to the painting).
  - `lanes`: shipping lanes as open paths from off-canvas to each port berth (`id="lane-<port>"`),
    drawn along open water and around headlands.
  - `rail`: rail centre-lines following the painted tracks (`id="rail-<n>"`), including the
    interior line used by the freight train.
  - `air`: one runway centre-line and a circuit path for the aircraft.
  - `anchors`: `<circle>` markers with ids for berths (`berth-<port>`), chimney tops
    (`smoke-<n>`), rotor hubs (`rotor-<n>`), and one marker per capital city
    (`city-<state>`).
- **Function:** pointer hit areas on the painting (a click opens that state in the analytical
  atlas) and paths for every animated sprite. No boundary lines or state tinting are drawn on the
  painting.
- **Dependencies:** P0-02 (same master).

#### P0-07 `interior.treasury` — Treasury budget room

- **File:** `assets/interiors/treasury-budget-room.webp`, **2560×1440 (16:9)**, opaque. Master
  3840×2160. Budget 520 KB.
- **Subject:** the Treasurer's budget room in an imagined 1930s Commonwealth office building: a
  long table of polished dark timber (blackwood/red-cedar tones) with closed leather budget
  folders, scattered papers with illegible marks, a brass inkwell, two green-shaded brass desk
  lamps (lit), high-backed leather chairs; a wall of **tall steel-framed Deco windows on the
  left** with venetian blinds part-open; a stylised parquetry map of the continent inlaid on the
  far wall (silhouette only, no names); fluted pilasters with stepped capitals; a ceiling cornice
  of chevrons; a large wall clock with no numerals; a stack of ledgers; through the windows, a
  generic sandstone Deco city (no landmarks).
- **Camera:** eye level 1.5 m, 35 mm, verticals corrected, eye line at 45%. The table runs from
  the lower left toward the right-hand vanishing point.
- **Lighting:** late-afternoon sun through the left windows, falling to the lower right in long
  slatted bars across the table and floor (canonical key direction); lamp pools warm; shadows
  cool navy-umber.
- **Palette:** timber umber, antique gold, sandstone, deep eucalyptus leather, ivory papers.
- **UI:** the dossier header shows the band **y 26–64%** at full width. Left **38%** (x 0–38%)
  holds the kicker, title and lede in live text: keep it in soft shadow (panelled wall, blind
  shadow) with no bright highlights. Focal area (lamp, folders, window glow) at x 55–90%,
  y 30–60%. Bottom 20% may be cut off.
- **Function:** header of the Treasury department dossier (`deptHead('Treasury', 'Department of
  the Treasury', …)`), also the backdrop of the budget-statement modal (blurred, darkened by
  CSS). Static; optional slow 1.02× zoom on entry.
- **Dependencies:** a header-art slot in `deptHead()` (developer).

#### P0-08 `interior.rba` — Reserve Bank board room

- **File:** `assets/interiors/rba-board-room.webp`, **2560×1440 (16:9)**, opaque. Budget 520 KB.
- **Subject:** an imagined central-bank board room: an oval table in pale timber with nine
  leather chairs and blank notepads, water carafes and glasses, a single unoccupied chair at the
  head; marble floor with a geometric inlay; walls of honey-coloured panelling with fluted
  bronze uprights; a large abstract wall panel of stepped gold bands (suggesting a rising and
  falling rate path, purely ornamental, no axes or numbers); floor-to-ceiling windows on the left
  with a high view over a harbour city at golden hour (generic towers; no landmarks); a bronze
  bas-relief of a geometric sun above the doors. Calm, restrained, more modern than Treasury
  (late-Deco/1960s civic modernism).
- **Camera / light:** as P0-07; window light from the left, long shadows of chairs to the lower
  right.
- **Palette:** cooler than Treasury: teal-grey glass, ivory marble, bronze, antique gold; the room
  is the "cool" counterpart of the warm Treasury.
- **UI:** band y 26–64%; left 38% quiet. Focal point (head of the table, window view) x 55–88%.
- **Function:** header of the Reserve Bank department dossier; backdrop for the RBA decision
  announcement in Policymaker when the RBA is autonomous (the AI board's decision appears over a
  darkened, blurred version).
- **Dependencies:** as P0-07.

#### P0-09 Adviser portrait set (13)

- **Files:** `assets/portraits/adviser-<id>.webp`, **512×640 (4:5)**, opaque. Master 2048×2560.
  Budget 65 KB each.
- **Framing (fixed for the whole set):** chest-up, three-quarter turn toward frame-left; top of
  head at 12–15% from the top; eye line at **40%**; face centred horizontally at x 50% ± 3%;
  head width (ear to ear) 30–34% of the image width. **Circle-crop safe area:** the UI clips some
  views to a circle centred at (50%, 44%) with a diameter of 86% of the width: hair, face and
  collar must fit inside it. Card views may crop the bottom 20%.
- **Background:** a softly painted Deco interior out of focus (panelling, a window, books),
  dominated by the adviser's signature hue (below, from `portrait.hue` in
  `src/content/advisers.js`), darkening to the edges. No props with text.
- **Lighting:** key from upper left 45°, soft fill, thin antique-gold rim light on the right
  shoulder and hair.
- **Style:** painterly as the rest of the game, closer to a 1930s society portrait than a
  caricature; dignified, intelligent, individual. Clothing contemporary professional with a
  subtle Deco accent (a brooch, a tie pin, a scarf pattern).
- **Function:** Advisers department (council grid and briefing cards), adviser quotes in the
  Overview briefing and the side tray, Strategy (philosophy challenges by tradition). Replaces
  the procedural SVG busts in `src/ui/command/portrait.js`, which remain the fallback.
- **Dependencies:** none. The descriptions below follow each adviser's `portrait` parameters; skin
  depth is the game's 0–1 scale (0 lightest, 1 deepest). Ages are as written.

| Registry id | File | Adviser (fictional) | Title | School | Brief |
|---|---|---|---|---|---|
| `portrait.adviser.whitcombe` | `portraits/adviser-whitcombe.webp` | Dr Eleanor Whitcombe | Visiting Fellow, Centre for Market Studies | Classical liberal | Woman, 64; light skin (0.25); silver hair in a bun; glasses; pearls; serious, composed. Background hue steel blue (210). |
| `portrait.adviser.reinholt` | `portraits/adviser-reinholt.webp` | Tobias Reinholt | Independent economist and author | Austrian | Man, 52; light skin (0.2); wavy brown hair and full beard; scarf; wry half-smile. Hue amber (30). |
| `portrait.adviser.halloran` | `portraits/adviser-halloran.webp` | Professor Ruth Halloran | Professor of Macroeconomics | Keynesian | Woman, 61; light-medium skin (0.35); short grey hair; glasses; scarf; warm. Hue claret (350). |
| `portrait.adviser.raman` | `portraits/adviser-raman.webp` | Professor Dev Raman | Director, Financial Instability Research Group | Post-Keynesian / Minskyan | Man, 48; medium-deep skin (0.6); close-cropped black hair; stubble; glasses; serious, alert. Hue sea green (160). |
| `portrait.adviser.pyke` | `portraits/adviser-pyke.webp` | Graham Pyke | Former central bank research director | Monetarist / Chicago | Man, 70; fair skin (0.15); bald with grey at the sides; glasses; tie; wry. Hue navy blue (220). |
| `portrait.adviser.kovac` | `portraits/adviser-kovac.webp` | Dr Ana Kovač | Senior Lecturer in Political Economy | Marxian | Woman, 41; light-medium skin (0.3); long dark-brown hair; no accessory; serious, direct gaze. Hue deep red (0). |
| `portrait.adviser.seo` | `portraits/adviser-seo.webp` | Dr Hyun-woo Seo | Principal, Industrial Strategy Institute | Developmental statist | Man, 45; medium skin (0.4); short black hair; glasses; conference lanyard (blank card); warm. Hue violet (260). |
| `portrait.adviser.mitchell` | `portraits/adviser-mitchell.webp` | Dr Kirra Mitchell | Institutions and Care Economy Program Lead | Institutional and feminist | Woman, 39; deep skin (0.7); curly dark hair; scarf; warm. Hue amber (30). The game does not state her heritage: portray her as a contemporary professional with no cultural costume or motifs. |
| `portrait.adviser.lindqvist` | `portraits/adviser-lindqvist.webp` | Dr Sophie Lindqvist | Chief Economist, Treasury Modelling Unit (seconded) | New Keynesian | Woman, 43; very fair skin (0.1); long blonde hair; no accessory; serious, precise. Hue cerulean (200). |
| `portrait.adviser.ferreira` | `portraits/adviser-ferreira.webp` | Tomas Ferreira | Research Associate, Centre for Full Employment | Modern Monetary Theory | Man, 37; medium skin (0.5); curly dark-brown hair; stubble; warm, energetic. Hue green (120). |
| `portrait.adviser.brennan` | `portraits/adviser-brennan.webp` | Dr Isla Brennan | Fellow in Ecological Economics | Ecological | Woman, 50; light skin (0.2); wavy auburn-red hair; glasses; scarf; warm. Hue leaf green (100). |
| `portrait.adviser.nair` | `portraits/adviser-nair.webp` | Dr Priya Nair | Head of Behavioural Insights | Behavioural | Woman, 46; medium-deep skin (0.55); long black hair; glasses; wry, amused. Hue magenta-plum (300). |
| `portrait.adviser.penhaligon` | `portraits/adviser-penhaligon.webp` | Walter Penhaligon | Land Economics Commissioner (retired) | Georgist | Man, 72; light-medium skin (0.3); short white hair and full white beard; tie; warm, grandfatherly. Hue ochre-gold (45). |

#### P0-10 Crisis illustrations (4)

Shared specification:

- **Files:** `assets/events/<event-id>.webp` (the event's id in `src/engine/events.js`, with
  underscores replaced by hyphens), **1440×810 (16:9)**, opaque. Master 2880×1620. Budget 200 KB.
- **Composition:** a single, readable "establishing shot" of the shock's consequences in an
  Australian setting. Focal subject in the **upper-right two-thirds** (x 35–95%, y 8–70%).
  The headline and body text are set in live HTML over the **lower-left** (x 0–62%, y 62–100%):
  keep it darker and low in detail (the UI adds a gradient scrim).
- **Camera:** elevated eye level or low aerial (30–60 m), 35 mm; key light from upper left even in
  bad weather (storm light breaks through from the upper left).
- **Function:** shown in the major-news modal when an event starts in Policymaker/Commonwealth
  (auto-pause on major news), in the scenario briefing when a scenario scripts the event, and in
  Foundations missions that script it (as the news-headline card image). Static; a slow 1.04×
  Ken Burns zoom in normal motion.

| Registry id | File | Event (title in game) | Used by | Brief |
|---|---|---|---|---|
| `event.globalFinancialCrisis` | `events/global-financial-crisis.webp` | `global_financial_crisis` "Global financial crisis" (also historical `gfc_2008`) | Random event; historical GFC scenario | Night-into-dawn CBD: a stepped Deco bank tower with most windows dark, a trading floor visible through tall glass with screens glowing red-amber (abstract, no numbers), papers blowing in an empty forecourt, storm clouds parting from the upper left. Mood: frozen, silent. |
| `event.pandemic` | `events/pandemic.webp` | `pandemic` "Pandemic" (also mission `ch-pandemic`, historical `pandemic_2020`) | Random event; challenge mission C2; historical scenario | A sunny, eerily empty harbour-city street and ferry wharf at midday-to-afternoon: shutters down, chairs stacked outside a café, a lone delivery cyclist, an aircraft parked at a distant airport, ferry moored. Light normal and beautiful; absence is the subject. |
| `event.commodityCollapse` | `events/commodity-collapse.webp` | `commodity_collapse` "Commodity price collapse" (also mission `m4` "The Commodity Collapse"; related `china_property_slump`, `iron_ore_supply`) | Random event; Foundations mission 4; Mining boom peak start | Pilbara-style iron ore port: stockpiles high and unmoved, idle stacker-reclaimers, a queue of bulk carriers riding high (empty) at anchor, ore train stopped with no crew, red dust settling. Long afternoon shadows. |
| `event.energyCrisis` | `events/energy-crisis.webp` | `energy_crisis` "Global energy crisis" (also `oil_shock`; mission `m3` "The Stagflation Dilemma"; "Stagflationary shock" start; historical `stagflation_1974`) | Random event; mission 3; scenarios | A motorway service station at dusk with a long queue of generic cars (no badges), price board shown as blank lit panels, a power station's stacks on the horizon, transmission lines silhouetted against an orange sky. |

#### P0-11 Core icon set (32 SVG)

- **Files:** `assets/icons/<name>.svg`, one per name below, **24×24 viewBox**, budget 2 KB each.
- **Drawing rules:** monoline, `stroke="currentColor"`, `fill="none"` (small solid accents may use
  `fill="currentColor"`), stroke width **1.4** at 24 px, round caps and joins, 2 px inner margin
  (art within 2–22), pixel-aligned at 24, legible at 16 and 18 px. Deco flavour through geometry
  (stepped forms, fans, chevrons, faceted suns), not ornament: each icon must read at 16 px. No
  text or letters inside icons.
- **Names (must match `src/ui/icons.js`):** `nation`, `overview`, `map`, `treasury`, `rba`,
  `politics`, `housing`, `trade`, `population`, `structural`, `industries`, `households`,
  `advisers`, `stats`, `strategy`, `records`, `lab`, `timelines`, `advance`, `play`, `pause`,
  `save`, `menu`, `help`, `analysis`, `timeline`, `tray`, `collapse`, `close`, `risk`, `citizen`,
  `news`.
- **Suggested motifs:** `treasury` a domed civic portico; `rba` a classical facade with a stepped
  pediment and a coin edge; `housing` a gabled house with a key; `trade` a bulk-carrier silhouette
  with a chevron wake; `population` three heads; `structural` a gear with a stepped arrow;
  `industries` a sawtooth factory roof with a stack; `households` a house enclosing a family;
  `advisers` two speech fans; `stats` stepped bars; `strategy` a compass rose; `records` a bound
  ledger; `lab` a flask with a sine; `timelines` branching paths; `nation` the continent silhouette
  inside a sunburst; `risk` a faceted warning diamond; `citizen` a head-and-shoulders bust; `news`
  a folded broadsheet with blank columns.
- **Function:** department rail, top bar, tray and modal controls (replacing the hand-written
  placeholder paths). Colour comes from CSS.
- **Integration:** developers paste each icon's path data into the `P` table in
  `src/ui/icons.js` (inline SVG keeps `currentColor`), and keep the SVG files in `assets/icons/` as
  the source of truth (declared with `kind: 'icon'` and excluded from embedding, or not declared).
- **Dependencies:** none.

#### P0-12 Vehicles and movers (sprite sheets)

All at master scale (2.42 px per mpx), canonical camera (30° elevation, orthographic) and light
(section 2.3), straight alpha, 2 px padding inside each cell. Sheets are grids of equal cells,
read left to right, top to bottom; **rows = headings, columns = animation frames**, unless noted.
Heading 0 = moving screen-up (north), then clockwise in equal steps (8 headings: 45°; 16 headings:
22.5°). The game draws these on a canvas over the plate (P0-05) along the guide paths (P0-06).

| Registry id | File | Subject | Painted size in Art Pack 01 (mpx) | Cell (master px) | Layout | fps | Anchor (in cell) | Budget |
|---|---|---|---|---|---|---|---|---|
| `sprite.ship.bulk` | `sprites/ship-bulk-sheet.webp` | Bulk carrier, black hull with red-brown boot-topping, cream superstructure aft, deck cranes; riding low (loaded) | 95–110 long | 288×176 | 8 rows (headings) × 4 cols (bow-wave and wake loop) = 1152×1408 | 6 | (144, 120) hull centre at waterline | 150 KB |
| `sprite.ship.container` | `sprites/ship-container-sheet.webp` | Container ship, navy hull, stacks in muted orange, teal, cream and blue | 150–160 long | 400×224 | 8 × 4 = 1600×1792 | 6 | (200, 150) | 190 KB |
| `sprite.train.loco` | `sprites/train-loco-sheet.webp` | Diesel locomotive in the house maroon-and-cream livery (as the splash) | about 60×22 | 160×96 | 16 headings as 4 × 4 grid (row-major, heading 0 top-left) = 640×384 | static | (80, 64) midpoint between bogies on the rail | 40 KB |
| `sprite.train.wagons` | `sprites/train-wagons-sheet.webp` | Three wagon types: ore (loaded, red ore), grain hopper (cream), container flat (two boxes) | about 35×15 each | 96×64 | 3 rows (ore, grain, container) × 16 cols (headings) = 1536×192 | static | (48, 42) | 50 KB |
| `sprite.plane.jet` | `sprites/plane-jet-sheet.webp` | Twin-engine airliner, cream fuselage with a thin maroon cheatline (no logos); row 0 aircraft, row 1 its **separate shadow** | about 60 span | 160×160 | 2 rows × 8 cols (headings) = 1280×320 | static | (80, 80) aircraft centre; shadow drawn at anchor + (0.6 h, 0.3 h) for altitude h | 45 KB |
| `sprite.turbine.rotor` | `sprites/turbine-rotor-sheet.webp` | Three-blade rotor and hub seen from the canonical camera, facing screen-left-forward; blades ivory, shaded on the right | rotor diameter about 50 | 136×136 | 1 row × 8 frames (15° steps covering 120°) = 1088×136 | 10 | (68, 68) hub, placed on `rotor-<n>` anchors | 25 KB |
| `sprite.smoke.plume` | `sprites/smoke-plume-sheet.webp` | Industrial smoke/steam plume, warm grey lit upper-left (`#e9dcc8` light, `#8e7f76` shade), drifting to the right | 20–30 wide, 40–60 tall | 128×256 | 1 row × 8 frames = 1024×256 (seamless loop) | 8 | (24, 248) chimney mouth, bottom-left | 40 KB |
| `sprite.truck.haul` | `sprites/truck-haul-sheet.webp` | Mining haul truck, yellow ochre body (`#d8a12a` lit), loaded tray | about 33×25 | 96×80 | 8 headings as 1 row = 768×80 | static | (48, 60) | 20 KB |

- **Scale check:** composite each sprite on the P0-02 master at its painted location before
  delivery; it must match the size and value of the object it replaces within ±10%.
- **Function:** the living map overlay. Ships travel `lanes` and berth at `berth-*`, train consists
  are assembled from the loco and wagons, rotors turn on wind farms, plumes rise from chimneys, the
  aircraft follows `air`. Densities and speeds are driven by simulated industry and trade
  variables only. All stop (frozen on frame 0) in reduced motion.
- **Dependencies:** P0-05 plate, P0-06 guide; developers add a sprite renderer (canvas) to the map
  stage.

---

### Tier P1 — Art Pack 03

| # | Registry id | File (under `assets/`) | Size | Alpha | Budget |
|---|---|---|---|---|---|
| P1-01 | `interior.houseOfReps` | `interiors/house-of-representatives.webp` | 2560×1440 | no | 520 KB |
| P1-02 | `interior.senate` | `interiors/senate-chamber.webp` | 2560×1440 | no | 520 KB |
| P1-03 | `interior.council` | `interiors/council-of-advisers.webp` | 2560×1440 | no | 520 KB |
| P1-04 | `portrait.citizen.<group>` ×10 | `portraits/citizen-<group>.webp` | 512×640 | no | 65 KB each (650) |
| P1-05 | `historical.<id>` ×6 | `historical/<scenario-id>.webp` | 1440×810 | no | 200 KB each (1,200) |
| P1-06 | `event.<id>` ×5 | `events/<event-id>.webp` | 1440×810 | no | 200 KB each (1,000) |
| P1-07 | `medallion.<id>` ×13 + `medallion.locked` | `medallions/<id>.webp` | 384×384 | yes | 30 KB each (420) |
| P1-08 | `sprite.building.<name>` core set ×16 | `sprites/building-<name>.webp` | per card | yes | 300 KB total |
| P1-09 | `seal.<role>` ×3 | `medallions/seal-<role>.webp` | 384×384 | yes | 30 KB each (90) |
| P1-10 | `branding.splash.uhd`, `map.livingEconomy.uhd` | `branding/commonwealth-splash-3840.webp`, `maps/australia-living-economy-3840.webp` | 3840×2400 | no | 2.0 MB each, lean build only |

P1 embedded total (excluding P1-10) ≈ **5.2 MB** — over the 5.0 MB tier budget by design if the
interiors land at their ceiling; trim by encoding the three rooms to 480 KB each, or adopt the
`pack` field (3.5).

#### P1-01 `interior.houseOfReps` and P1-02 `interior.senate` — Parliament

- **Files:** `assets/interiors/house-of-representatives.webp` and
  `assets/interiors/senate-chamber.webp`, **2560×1440**, opaque, 520 KB each.
- **Subject:** an **imagined** federal parliament, not a copy of Parliament House: horseshoe
  benches facing a central table and the presiding officer's chair, public galleries above,
  timber and bronze Deco detailing, a coffered ceiling with a skylight. The lower house uses
  eucalyptus green upholstery and carpet, the upper house a deep ochre red: the long-standing
  Westminster colour convention, without any real crest, mace or coat of arms (the wall above the
  chair carries an abstract stepped sunburst). Empty chamber, papers on the table.
- **Camera / light:** eye level 1.5 m from the public end looking toward the chair, 35 mm, verticals
  corrected; skylight and high windows from the upper left.
- **UI:** band y 26–64%; left 38% quiet. Chair and table focal at x 55–85%. In the Politics
  department the bill-progress panel overlays the lower 30% (keep the benches there simple).
- **Function:** Politics department header (House of Representatives in general; the Senate image
  replaces it while a bill is before the Senate, and in the bill-vote modal). Election-night
  results modal uses the House image darkened.
- **Dependencies:** `deptHead()` header slot.

#### P1-03 `interior.council` — Council of Economic Advisers

- **File:** `assets/interiors/council-of-advisers.webp`, **2560×1440**, opaque, 520 KB.
- **Subject:** a library-like council room: a round table with 13 chairs (empty), each place with a
  blank folder; floor-to-ceiling bookshelves, a rolling ladder, a blackboard with abstract chalk
  curves and arrows (no letters, no equations), a globe, a tea service; Deco clerestory windows at
  upper left.
- **UI:** band y 26–64%; left 38% quiet. Adviser cards overlay the lower half of the header.
- **Function:** Advisers department header; background of the "consult advisers" panel.
- **Dependencies:** P0-09 (portraits appear over it; keep its hues neutral so each adviser's hue
  stands out).

#### P1-04 Citizen portraits (10)

- **Files:** `assets/portraits/citizen-<group>.webp`, **512×640**, opaque, 65 KB each; framing,
  lighting and circle-crop safe area exactly as P0-09, but the background is an out-of-focus
  **setting** (home, street, workplace) instead of an office, painted in natural colours.
- **Function:** the face of each household group (Households department, `HOUSEHOLD_GROUPS` in
  `src/engine/ext/households.js`) and of each political interest group (Politics department,
  satisfaction cards; ids in `src/engine/ext/politics.js`). Groups that exist in both lists share
  one portrait. All are fictional; no names are painted.

| Registry id | File | Group id(s) | Brief (vary age, gender, background and setting across the set) |
|---|---|---|---|
| `portrait.citizen.renters` | `portraits/citizen-renters.webp` | households `renters`; politics `renters` | A woman in her late twenties in a small inner-city flat, moving boxes behind her. |
| `portrait.citizen.mortgagors` | `portraits/citizen-mortgagors.webp` | households `mortgagors`; politics `mortgagors` | One sitter only (circle crop): a man in his late thirties in a new outer-suburban house, child's drawings on the fridge behind. |
| `portrait.citizen.outright` | `portraits/citizen-outright.webp` | households `outright` | A woman in her late fifties in a well-kept garden of an older brick home. |
| `portrait.citizen.retirees` | `portraits/citizen-retirees.webp` | households `retirees`; politics `retirees` | A man in his mid-seventies on a coastal-town verandah, reading glasses on a cord. |
| `portrait.citizen.investors` | `portraits/citizen-investors.webp` | households `investors`; politics `investors` | A woman in her late forties outside a block of units, keys in hand (no agency signage). |
| `portrait.citizen.business` | `portraits/citizen-business.webp` | politics `business` | A man in his fifties, owner of a small manufacturing workshop, apron over a shirt. |
| `portrait.citizen.workers` | `portraits/citizen-workers.webp` | politics `workers`; households `low` and `middle` as fallback | A woman in her forties, wharf or construction worker in hi-vis with a hard hat under her arm (no logos). |
| `portrait.citizen.students` | `portraits/citizen-students.webp` | households `students`; politics `students` | A young man about twenty, international or local student, on a university lawn with a backpack. |
| `portrait.citizen.regional` | `portraits/citizen-regional.webp` | politics `regional` | A person in their thirties from a mining or farming town, dusty work shirt, wheatbelt or ore-train background; consider a wheelchair user or a First Nations Australian here or elsewhere in the set (with consultant review). |
| `portrait.citizen.unemployed` | `portraits/citizen-unemployed.webp` | households `unemployed` | A man in his early fifties at a kitchen table with a laptop and a folder; dignified, not miserable. |

Households `high` (top 20%) uses `portrait.citizen.investors`; `low` and `middle` use
`portrait.citizen.workers` and `portrait.citizen.renters` until a P3 extension adds dedicated
portraits.

#### P1-05 Historical scenario key art (6)

- **Files:** `assets/historical/<scenario-id>.webp` (ids in `src/content/historical.js`, with
  underscores replaced by hyphens), **1440×810**, opaque, 200 KB each; master 2880×1620.
- **Shared style:** the game's painterly Deco style with an **era grade**: 1974 warm faded
  ochre-orange; 1990 cooler grey-teal; 2008 steel blue and amber; 2011 saturated red and gold;
  2020 clear, bright and empty; 2022 warm with heat haze. No real people, politicians, quotes,
  newspaper mastheads or brands; period vehicles and objects generic.
- **Composition:** card crop: the Historical Scenarios gallery shows each image as a **3:2 card**
  cropped from the centre (x 8–92%) with the title and years set in live text over the bottom 30%:
  keep the focal subject in x 15–85%, y 10–65%. The scenario briefing shows the full 16:9 image.
- **Function:** Historical Scenarios gallery cards and the scenario briefing modal; also the
  scenario header in the Overview department for that game.

| Registry id | File | Scenario | Brief |
|---|---|---|---|
| `historical.stagflation1974` | `historical/stagflation-1974.webp` | `stagflation_1974` "The stagflation of the 1970s" | A 1970s capital-city streetscape: a petrol station with a queue of generic sedans, union banners as blank coloured cloth on a wharf in the background, a fixed-rate era bank branch (no name). |
| `historical.recession1990` | `historical/recession-1990.webp` | `recession_1990` "The early-1990s recession" | Late-1980s glass-and-granite office towers half-empty under construction cranes that have stopped; "for lease" boards as blank panels; a suburban street behind. |
| `historical.gfc2008` | `historical/gfc-2008.webp` | `gfc_2008` "The global financial crisis" | Distinct from P0-10: an Australian bank branch at dusk with people queuing calmly at an ATM wall (backs to camera), distant towers lit; mood anxious but orderly. |
| `historical.mining2011` | `historical/mining-2011.webp` | `mining_2011` "The mining boom" | Peak boom: an enormous open-cut iron ore pit at golden hour, a fly-in fly-out aircraft on a red-dirt strip, an ore train of many wagons to the horizon. |
| `historical.pandemic2020` | `historical/pandemic-2020.webp` | `pandemic_2020` "The pandemic recession" | A closed international airport terminal with aircraft parked in rows, empty departure hall seen through tall glass. Distinct from P0-10's street scene. |
| `historical.inflation2022` | `historical/inflation-2022.webp` | `inflation_2022` "The 2022 inflation surge" | A supermarket-like produce market (no brands) with blank price tags, a container port backed up behind, heat haze. |

#### P1-06 Further event illustrations (5)

Specification as P0-10. Ids from `src/engine/events.js`.

| Registry id | File | Event | Brief |
|---|---|---|---|
| `event.drought` | `events/drought.webp` | `drought` "Severe drought" | Cracked dam bed, a thin sheep mob near a windmill, red dust haze, silos in the distance. |
| `event.bushfires` | `events/bushfires.webp` | `bushfires` "Catastrophic bushfire season" | A ridge of eucalypt forest with a towering smoke column on the horizon, orange sun disc, a country town's main street in the foreground (no flames near people). |
| `event.floods` | `events/floods.webp` | `floods` "Severe flooding" | A Queenslander house and a rail bridge with brown water to the verandah, a cane field submerged, storm breaking from the upper left. |
| `event.housingTurn` | `events/housing-sentiment-turn.webp` | `housing_sentiment_turn` "Housing sentiment turns" (also scenario "Housing bubble" and mission `m6`) | A new estate of identical houses with blank auction boards, empty display homes, an unfinished apartment tower with a stilled crane. |
| `event.globalRecession` | `events/global-recession.webp` | `global_recession` "Global recession" (also scenario "Global slump") | A container terminal at dawn with stacked empty boxes, idle gantry cranes and one ship departing light. |

#### P1-07 Achievement medallions

- **Files:** `assets/medallions/<id>.webp`, **384×384**, alpha, 30 KB each; a circular medallion
  **360 px in diameter** centred (12 px transparent margin), master 1536×1536.
- **Style:** cast-bronze or gilt medal seen face-on, Deco relief: a raised rim of stepped rings,
  an inner field with a single bas-relief emblem, key light from the upper left (highlight upper
  left of the rim, shade lower right), soft drop shadow **excluded** (CSS adds it). Gold
  `#bb7f3b`/`#fac283` for mission emblems; enamel-green field `#27372e` behind the relief.
- **Text:** none. Where a medallion needs a number or name (mission and lesson medals), leave a
  **blank cartouche** across y 62–80%; the game sets the text in HTML over it.
- **Function:** toast on unlock (`app.unlock()` in `src/ui/app.js`), the achievements block in the
  report card (`src/ui/report.js`), and the records/progress screens. Locked achievements use
  `medallion.locked`; CSS also desaturates.
- **Achievement ids** (found by grepping `unlock(` in `src/`):

| Registry id | File | Achievement id(s) | Emblem |
|---|---|---|---|
| `medallion.treasuryApprentice` | `medallions/treasury-apprentice.webp` | `treasury-apprentice` (missions m1a, ch-zero-bound) | Domed portico over an open ledger |
| `medallion.centralBanker` | `medallions/central-banker.webp` | `central-banker` (m1b) | Classical facade with a balanced scale |
| `medallion.policyMix` | `medallions/policy-mix.webp` | `policy-mix` (m1c, m3, m6, m7, m10) | Two interlocking gears, one with a coin edge |
| `medallion.inflationSlayer` | `medallions/inflation-slayer.webp` | `inflation-slayer` (m2) | A lyrebird-tail fan cutting through a rising arrow |
| `medallion.economicDetective` | `medallions/economic-detective.webp` | `economic-detective` (m3, m4, m8, ch-pandemic) | Magnifying glass over a stepped chart |
| `medallion.productivityMiracle` | `medallions/productivity-miracle.webp` | `productivity-miracle` (m5) | Wheat sheaf rising from a cogwheel |
| `medallion.unintendedConsequence` | `medallions/unintended-consequence.webp` | `unintended-consequence` (m6) | A house balanced on a domino |
| `medallion.softLanding` | `medallions/soft-landing.webp` | `soft-landing` (m9) | A Deco aircraft settling onto a curved runway |
| `medallion.economicStatesman` | `medallions/economic-statesman.webp` | `economic-statesman` (m10) | Laurel around a seven-pointed star |
| `medallion.masterlyInactivity` | `medallions/masterly-inactivity.webp` | `masterly-inactivity` | A closed folder with an hourglass |
| `medallion.perfectPrediction` | `medallions/perfect-prediction.webp` | `perfect-prediction` (Foundations) | An eye within a sunburst |
| `medallion.mission` | `medallions/mission-complete.webp` | `mission-<id>` for every mission (m1a, m1b, m1c, m2–m10, ch-zero-bound, ch-pandemic) | Generic: stepped sunburst over the continent silhouette; blank cartouche for the mission number |
| `medallion.lesson` | `medallions/lesson-complete.webp` | `lesson-<lesson id>` for every lesson (note: the code concatenates, so ids read `lesson-lesson-tour` etc.) | Generic: an open book with a fan; blank cartouche |
| `medallion.locked` | `medallions/locked.webp` | any locked achievement | Plain medallion, empty field, dull bronze |

#### P1-08 Building sprites — core set (16)

- **Files:** `assets/sprites/building-<name>.webp`, one building per file, alpha; canonical camera
  (30° elevation, 30° yaw, orthographic) and light (section 2.3), baked cast shadow on the ground
  toward the lower right, 2 px padding. Budget 300 KB for the set.
- **Function:** dynamic map dressing in an overlay: buildings appear on artist-specified slots as
  simulated variables change (dwelling completions add houses, mining output adds a headframe,
  electricity-sector growth adds a solar block, manufacturing output adds a factory). Placement is
  illustrative and must not suggest a local outcome the model does not compute (use national or
  state-level variables only, at slots inside the relevant state). Static except where noted.
- **Scale** is matched to the painting (mpx measured on Art Pack 01, ±15%):

| Registry id | File | Subject (industry) | Painted size (mpx) | Canvas (master px) | Anchor | Notes |
|---|---|---|---|---|---|---|
| `sprite.building.house1` | `sprites/building-house1.webp` | Terracotta-roof suburban house (RHR) | 16–20 wide, 14–16 tall | 56×48 | (28, 38) | Three variants: house1, house2 (weatherboard, iron roof), house3 (Queenslander on stumps) |
| `sprite.building.house2` | `sprites/building-house2.webp` | Weatherboard house, corrugated roof | as above | 56×48 | (28, 38) | |
| `sprite.building.house3` | `sprites/building-house3.webp` | Queenslander with verandah | as above | 60×52 | (30, 42) | |
| `sprite.building.apartments` | `sprites/building-apartments.webp` | Five-storey Deco apartment block (RHR, CON) | 22 wide, 40 tall | 72×112 | (36, 100) | |
| `sprite.building.towerDeco` | `sprites/building-tower-deco.webp` | Stepped sandstone Deco office tower (FIN, PRO) | 20–25 wide, 75–90 tall | 72×232 | (36, 220) | |
| `sprite.building.towerClock` | `sprites/building-tower-clock.webp` | Sandstone clock tower with spire (no numerals) (PUB) | 25 wide, about 135 tall | 76×340 | (38, 328) | |
| `sprite.building.towerGlass` | `sprites/building-tower-glass.webp` | Dark-glass modern tower (FIN) | 20 wide, about 90 tall | 64×232 | (32, 220) | |
| `sprite.building.factory` | `sprites/building-factory.webp` | Brick sawtooth-roof factory with two chimneys (MAN) | 50 wide, 35 tall | 136×100 | (68, 84) | Chimney tops marked in the delivery note for P0-12 plumes |
| `sprite.building.powerStation` | `sprites/building-power-station.webp` | Coal power station, turbine hall and stacks (EGW) | 60 wide, 55 tall | 160×148 | (80, 130) | |
| `sprite.building.solarBlock` | `sprites/building-solar-block.webp` | Block of solar arrays, 4×3 panel rows (EGW) | 35×15 | 96×48 | (48, 28) | Tileable side by side |
| `sprite.building.turbineTower` | `sprites/building-turbine-tower.webp` | Wind turbine tower and nacelle without rotor (EGW) | about 50 tall to hub | 40×136 | (20, 128) | Rotor from P0-12 placed at (20, 12) |
| `sprite.building.silos` | `sprites/building-silos.webp` | Cluster of four grain silos with a shed (AGR) | 40 wide, 40 tall | 112×112 | (56, 96) | |
| `sprite.building.homestead` | `sprites/building-homestead.webp` | Homestead with verandah and windmill (AGR) | 40 wide, 25 tall | 112×80 | (56, 66) | Windmill blades as a separate 4-frame strip `sprites/windmill-sheet.webp`, 32×32 cells, 6 fps (included in budget) |
| `sprite.building.headframe` | `sprites/building-headframe.webp` | Steel mine headframe with winding house (MIN) | 25 wide, 45 tall | 72×120 | (36, 108) | |
| `sprite.building.gantryCrane` | `sprites/building-gantry-crane.webp` | Ship-to-shore container crane, ochre steel (TRN, WHO) | 30 wide, 55 tall | 88×144 | (44, 132) | |
| `sprite.building.warehouse` | `sprites/building-warehouse.webp` | Corrugated warehouse with loading docks (WHO, TRN) | 40 wide, 18 tall | 112×60 | (56, 46) | |

Canvas heights include the baked shadow; anchors are the footprint centre on the ground.
Sizes in master px = mpx × 2.42, rounded up, plus padding and shadow room.

#### P1-09 Role seals (3)

- **Files:** `assets/medallions/seal-treasurer.webp`, `seal-governor.webp`, `seal-pm.webp`;
  384×384, alpha, 30 KB each. Same medallion construction as P1-07, but in **gilt on teal enamel**
  (`#1c312b` field) to distinguish roles from achievements.
- **Emblems:** Treasurer: domed portico and a budget folder; Reserve Bank Governor: classical
  facade with a coin edge and a balanced scale; Prime Minister: a stylised parliament dome under a
  seven-pointed star. No real coats of arms or seals.
- **Function:** role selection cards in the game setup screen (`roles` in
  `src/ui/command/scenarios.js`), the command top-bar brand area, the save-game list.

#### P1-10 UHD exports (lean build only)

- `branding.splash.uhd` → `assets/branding/commonwealth-splash-3840.webp` and
  `map.livingEconomy.uhd` → `assets/maps/australia-living-economy-3840.webp`, **3840×2400**, opaque,
  quality 78, up to 2.0 MB each. Exported from the P0 masters, not repainted.
- **Function:** used by the lean (`--no-embed`) build and kiosk installs on 4K displays.
- **Dependencies:** developers need an `embed: false` (or `pack`) flag so the single-file build
  skips these.

---

### Tier P2 — Art Pack 04

| # | Registry id | File (under `assets/`) | Size | Alpha | Budget |
|---|---|---|---|---|---|
| P2-01 | `environment.<state>` ×8 | `environments/<state>.webp` | 1440×810 | no | 200 KB each (1,600) |
| P2-02 | further department interiors ×5 | `interiors/*.webp` | 1920×1080 | no | 300 KB each (1,500) |
| P2-03 | `portrait.official.<role>` ×4 | `portraits/official-<role>.webp` | 512×640 | no | 65 KB each (260) |
| P2-04 | `sprite.building.<name>` extended set ×12 | `sprites/building-<name>.webp` | per card | yes | 220 KB total |
| P2-05 | `sprite.fx.<name>` map overlays ×4 | `sprites/fx-<name>-sheet.webp` | per card | yes | 140 KB total |
| P2-06 | `event.<id>` ×6 | `events/<event-id>.webp` | 1440×810 | no | 200 KB each (1,200) |

P2 total ≈ 4.9 MB: adopt the `pack` field (3.5) before P2 ships, with P2 in the full release only.

#### P2-01 Regional environments (8, one per state and territory)

- **Files:** `assets/environments/<state>.webp` (`nsw`, `vic`, `qld`, `wa`, `sa`, `tas`, `act`,
  `nt`), **1440×810**, opaque, 200 KB each. Registry ids `environment.nsw` … `environment.nt`.
- **Camera:** elevated eye level (20–50 m), 35 mm; key light from upper left; afternoon.
- **UI:** shown as the header of the selected state's panel in the Map department (state id from
  `src/data/states.js`): panel width about 420 CSS px, so the image is cropped to a **2:1 band
  y 20–70%**; state name and GSP figures overlay the bottom-left (x 0–55%, y 55–70% of the band).
- **Function:** selected-state panel header in the analytical atlas; also event toasts for events
  the model applies to that state (for example `floods`, whose effects include Queensland).
- **Briefs (industry mix from the game's synthetic regional model; landscapes are generic, not
  specific towns):**

| Registry id | Brief |
|---|---|
| `environment.nsw` | Coal-and-wine valley: a vineyard on rolling hills, a coal loader and a port in the far distance, a Deco country town hall. |
| `environment.vic` | A laneway city of Deco arcades and a tram (generic livery) in front, a manufacturing district and green dairy hills beyond. |
| `environment.qld` | Sugar cane fields with a cane train, a Queenslander, an LNG plant on the coast, tropical storm clouds. |
| `environment.wa` | Pilbara iron ore: red ranges, an ore train of many wagons, a port of stockpiles under a hard blue sky. |
| `environment.sa` | Wine region and wheat country meeting a coastal city with a naval shipyard (generic hulls, no markings). |
| `environment.tas` | Hydro dam in a forested valley, salmon pens in a still bay, mountains in cloud. |
| `environment.act` | An invented lakeside capital of civic buildings and autumn trees (not a copy of real buildings). |
| `environment.nt` | Savanna cattle station with a road train (generic), an LNG export plant on a tropical harbour; no sacred sites. |

#### P2-02 Further department interiors (5)

All **1920×1080**, opaque, 300 KB each, camera and light as P0-07, header band y 26–64%, left 38%
quiet. Each is the header of the named department (`deptHead()` calls in `src/ui/command/`).

| Registry id | File | Department | Brief |
|---|---|---|---|
| `interior.situationRoom` | `interiors/situation-room.webp` | Overview ("Economic intelligence briefing") | A Deco operations room: a large illuminated map table (abstract continent, no text), wall of round dial gauges with blank faces, teleprinters, tall windows at left at dusk. |
| `interior.statistics` | `interiors/bureau-of-statistics.webp` | Statistics ("Bureau of Statistics (simulated)") | A tabulating hall: card-sorting machines, filing drawers, long tables, ledger stacks, clerestory light. |
| `interior.trade` | `interiors/trade-office.webp` | Trade & AUD (DFAT) | An office overlooking a container port, globes and shipping models on cabinets, a large wall chart of sea lanes (no labels). |
| `interior.housingApra` | `interiors/housing-apra.webp` | Housing & APRA | A prudential regulator's meeting room with architectural models of suburbs under glass, rolled plans, a view of a suburban sprawl. |
| `interior.records` | `interiors/cabinet-records.webp` | Records ("Cabinet records") | An archive vault: rolling shelves of red-taped files, a reading table with a green lamp, a timeline frieze in bronze (abstract). |

Population (Home Affairs), Structural reform (Productivity Commission · Fair Work · ACCC),
Households (Social Services), Strategy, Theory lab and Timelines rooms are P3.

#### P2-03 Institutional officials (4, fictional)

- **Files:** `assets/portraits/official-<role>.webp`, 512×640, framing as P0-09, 65 KB each.
- **Roles:** `governor` (the autonomous RBA Governor when the player is not Governor),
  `treasurySecretary`, `chiefStatistician`, `apraChair`. Ages 45–65, a mix of genders and
  backgrounds; formal dress; neutral expressions.
- **Function:** announcements by autonomous institutions (`src/ui/command/autogov.js`), RBA
  decision modal, statistics release toasts.
- **Dependencies:** writing to name these characters (names are never painted).

#### P2-04 Building sprites — extended set (12)

Same rules as P1-08. Subjects: `university` (sandstone quadrangle, EDU), `school` (brick school
with a covered area, EDU), `hospital` (Deco hospital block, HEA), `stadium` (oval stadium, ART;
painted 80 mpx wide), `theatre` (Deco cinema-theatre, ART), `arcade` (shopping arcade, RET),
`hotel` (Deco beach hotel, ACC), `telecomTower` (lattice tower, INF), `lngPlant` (LNG trains and
tanks, MIN/EGW), `batteryStorage` (container battery rows, EGW), `towerCrane` (construction crane;
4-frame slew sheet `sprites/tower-crane-sheet.webp`, 4 fps, CON), `civicHall` (invented
parliament-like building with a dome, PUB). Canvases are set from the painted sizes on the P0
master × 2.42 plus padding and shadow; the artist supplies the anchor for each in the delivery
note.

#### P2-05 Map effects overlays (4)

| Registry id | File | Subject | Cell / layout | fps |
|---|---|---|---|---|
| `sprite.fx.cloudShadow` | `sprites/fx-cloud-shadow.webp` | Soft cloud shadow, navy `#10202c` at 35% max, to drift across the land | 768×432 single image | — (moved in code) |
| `sprite.fx.waterGlint` | `sprites/fx-water-glint-sheet.webp` | Sparkle glints for sunlit water, cream `#fee39e` | 64×64 × 8 frames | 8 |
| `sprite.fx.dust` | `sprites/fx-dust-sheet.webp` | Red dust plume behind trucks and harvesters | 96×64 × 6 frames | 8 |
| `sprite.fx.fireSmoke` | `sprites/fx-fire-smoke-sheet.webp` | Bushfire smoke column for climate events on the map | 160×320 × 8 frames | 6 |

#### P2-06 Further event illustrations (6)

Specification as P0-10: `event.tradeWar` (`trade_war`; also `export_bans`), `event.shareCrash`
(`share_crash`), `event.cyclone` (`cyclone`), `event.heatwaveGrid` (`heatwave_grid`),
`event.commodityBoom` (`commodity_supercycle`; also `china_stimulus`, `lng_boom`),
`event.renewableBreakthrough` (`renewable_breakthrough`). Files `events/<event-id>.webp` with
hyphens. Briefs: tariff-walled container stacks; a trading floor in red light (abstract screens);
a cyclone over a northern coastal town at the edge of the frame; a city at dusk with blacked-out
blocks; a boom-time port at full stretch; a vast solar and wind landscape at golden hour.

---

### Tier P3 — backlog

Commission when budget allows; lean build or `pack: 'full'` only.

| Registry id(s) | File(s) | Size | Function |
|---|---|---|---|
| `industry.<id>` ×19 | `environments/industry-<id lower>.webp` | 960×540, 120 KB each | Industries department cards for each ANZSIC division in `src/data/industries.js` (AGR, MIN, MAN, EGW, CON, WHO, RET, ACC, TRN, INF, FIN, RHR, PRO, ADM, PUB, EDU, HEA, ART, OTH): one vignette each, canonical light, no brands |
| `interior.population`, `interior.structural`, `interior.households`, `interior.strategy`, `interior.lab`, `interior.timelines` | `interiors/<name>.webp` | 1920×1080, 300 KB | Remaining department headers (Home Affairs; Productivity Commission; Social Services; strategy war room; a 1930s physics-style laboratory; a map room with branching rail models) |
| `event.<id>` remaining | `events/<event-id>.webp` | 1440×810, 200 KB | All remaining events in `src/engine/events.js` (for example `us_slowdown`, `eurozone_crisis`, `emerging_crisis`, `world_rates_up`, `world_inflation`, `shipping_disruption`, `supply_chain_fragmentation`, `lithium_boom`, `gold_rally`, `insurance_retreat`, `confidence_collapse`, `business_optimism`, `wealth_boom`, `student_exodus`, `tourism_surge`, `construction_insolvency`, `skills_shortage`, `strikes`, `political_scandal` (empty press room, no faces), `productivity_slowdown`, `infrastructure_bottleneck`, `housing_frenzy`, `migration_surge`, `baby_boom`, `ai_revolution`, `automation_breakthrough`, `manufacturing_renaissance`, `cyber_attack`, `asia_boom`, `india_trade_deal`, `us_slowdown`) |
| `mission.<id>` ×14 | `historical/mission-<id>.webp` | 960×540, 110 KB | Foundations campaign mission cards (m1a … m10, ch-zero-bound, ch-pandemic) in the bright **parchment** grade of Foundations (ivory `#f6efdc` grounds, lighter values, still painterly) |
| `branding.foundations` | `branding/foundations-header.webp` | 2560×640, 260 KB | Foundations campaign header: a sunlit lecture theatre with a Deco blackboard (blank) |
| `branding.election.win`, `branding.election.loss` | `branding/election-win.webp`, `branding/election-loss.webp` | 1440×810, 200 KB | Election results modal: a tally room in celebration or in quiet aftermath, no faces in close-up |
| `branding.credits` | `branding/credits.webp` | 2560×1600, 700 KB | Credits screen: a dusk version of the splash panorama |
| `portrait.citizen.low`, `.middle`, `.high` | `portraits/citizen-<group>.webp` | 512×640, 65 KB | Dedicated portraits for the income groups (replacing the P1 fallbacks) |
| `map.livingEconomy.night` | `maps/australia-living-economy-night.webp` | 2560×1600, 900 KB | Night plate with city lights (for the end-of-year review or a day/night cycle) |

---

## 5. Delivery checklist and developer integration

### 5.1 Artist delivery checklist (every file)

1. File name and path exactly as in section 4; lower-case kebab-case.
2. Exact pixel dimensions; correct aspect ratio; opaque or alpha as specified.
3. sRGB, 8-bit, metadata stripped; WebP quality as in 3.2; file within its budget.
4. Alpha: straight, no halos (check on black, white and on the map plate), 2 px transparent
   padding, transparent pixels exactly 0.
5. Key light from the upper left; shadows down-right; face values per 2.3.
6. Camera per 2.4 (sprites: 30° elevation, 30° yaw, orthographic, at master scale).
7. Safe areas respected (check with the percentages in the entry); focal point inside x 10–90%,
   y 14–80% for full-viewport art.
8. No text, numerals, logos, real people, real brands, coats of arms or insignia.
9. Sprite sheets: grid layout, cell size, frame count and anchor as specified; loops seamless;
   anchor and any extra points (chimney tops, rotor hubs) listed in a delivery note.
10. Masters delivered separately (PSD with named layers, or 16-bit TIFF/PNG), at master
    resolution, same composition as the delivered file. Masters go to the client's art archive,
    **not** into `assets/`.
11. A one-line delivery note per file: registry id, file, dimensions, bytes, and anything that
    deviates from this brief.

A quick self-check for an artist with Python and Pillow:

```sh
python3 -I -c "
import sys; from PIL import Image
for p in sys.argv[1:]:
    im = Image.open(p); a = im.mode in ('RGBA', 'LA')
    pad = ''
    if a:
        bb = im.getchannel('A').getbbox(); w, h = im.size
        pad = 'pad ok' if bb and bb[0] >= 2 and bb[1] >= 2 and bb[2] <= w - 2 and bb[3] <= h - 2 else 'PADDING FAIL'
    print(p, im.size, im.mode, pad)
" assets/sprites/*.webp
```

(Run per sheet cell for sprite sheets; the bounding-box check above covers single sprites and
layers.)

### 5.2 Developer integration

1. **Place the file** at the exact path under `assets/`.
2. **Declare it** in `src/assets/manifest.js`, in a new section headed with the pack name:

   ```js
   { id: 'interior.treasury', file: 'interiors/treasury-budget-room.webp', kind: 'image', w: 2560, h: 1440, alpha: false,
     use: 'Treasury dossier header; budget statement backdrop. Text panel over left 38%.', credit: 'Art Pack 02' },
   { id: 'sprite.ship.bulk', file: 'sprites/ship-bulk-sheet.webp', kind: 'sprite', w: 1152, h: 1408, alpha: true,
     cell: [288, 176], cols: 4, rows: 8, frames: 4, fps: 6, anchor: [144, 120],
     use: 'Living map: bulk carrier, 8 headings (rows, heading 0 = screen-up, clockwise) x 4 wake frames.', credit: 'Art Pack 02' },
   ```

   For a re-master that replaces an Art Pack 01 file at the same path, update `w`, `h` and
   `credit` on the existing record. When a superseding asset is integrated (layers replace the
   flat splash, the plate replaces the painted map), move the superseded record to the lean-only
   set once the `pack`/`embed` flag exists (3.5); until then keep the running total in budget.
3. **Use it** through the registry only: `asset(id)`, `hasAsset(id)`, `loadImage(id)`,
   `artImg(id, { class, alt })` from `src/assets/registry.js`. Never hard-code a path. Keep the
   no-art fallback (`.no-art`, procedural SVG portraits, placeholder icons) working.
4. **Build:** `npm run build`. The build prints
   `built dist/commonwealth.html (… KB; N assets, … KB raw embedded)`; compare the raw embedded
   figure with the pack budget in 3.5. The line `WARNING: declared assets missing from assets/: …`
   lists declared files that have not arrived (expected while a pack is in progress; must be empty
   at release).
5. **Test:** `npm test`, then `npm run test:browser` (Playwright under `file://`; `SHOTS=dir`
   saves screenshots for an art review). Check each new asset at 1366×768, 1920×1080, 2560×1440
   and a 21:9 window, with reduced motion on and off, and with the file temporarily removed
   (fallback path).
6. **Accessibility:** decorative art gets `alt=""`; art that carries meaning (an event image)
   gets a short factual `alt` written in Australian English. Movement respects reduced motion.
7. **Record** the pack in `CHANGELOG.md` and move the delivered entries' status here from
   "planned" to "delivered".
