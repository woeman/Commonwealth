# assets/

All artwork, fonts and sprites for COMMONWEALTH. Every file here must be declared in
`src/assets/manifest.js`; the build embeds declared files into the single-file release and warns
about declared files that are missing. Planned artwork and its exact specifications are in
`docs/ART_ASSET_MANIFEST.md`.

| Folder | Contents |
|---|---|
| `branding/` | Splash, title and key art |
| `maps/` | Living-economy paintings and other national/regional overviews |
| `interiors/` | Treasury, Reserve Bank, Parliament and adviser-council rooms |
| `portraits/` | Advisers, economists, citizens |
| `environments/` | Regional scenes (mining town, wheatbelt, suburbs, CBD...) |
| `events/` | Crisis and event illustrations |
| `historical/` | Historical-scenario key art |
| `sprites/` | Transparent isometric buildings, vehicles, infrastructure, animated overlays |
| `icons/` | Custom UI icons (SVG preferred) |
| `medallions/` | Achievement medallions |
| `fonts/` | Embedded OFL typefaces (Cinzel, Cormorant Garamond, Marcellus) with their licences |

Formats: WebP (lossy q≈82 for paintings, lossless or q≈90 with alpha for sprites), SVG for icons,
WOFF2 for fonts. Keep master files (PNG/TIFF/PSD) outside this folder.
