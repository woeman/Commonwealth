// Asset manifest: pure data (no imports) so both the build (Node) and the game can read it.
// Paths are relative to the project's assets/ folder. See registry.js for the runtime API and
// docs/ART_ASSET_MANIFEST.md for the artwork that is planned but not yet delivered.

/** @typedef {{ id:string, file:string, kind:'image'|'font'|'sprite', w?:number, h?:number, alpha?:boolean, use:string, credit?:string, awaited?:boolean, sheet?:{cell:number[], cols:number, rows:number, anchor:number[], pad:number, columns:string[]} }} AssetDef */

/** @type {AssetDef[]} */
export const ASSETS = [
  // ---------------- Art Pack 01 (commissioned, 2026-11)
  { id: 'branding.splash', file: 'branding/commonwealth-splash.webp', kind: 'image', w: 1586, h: 992, alpha: false,
    use: 'Main menu full-viewport background (cinematic splash). Painted Art Deco frame at the edges.', credit: 'Art Pack 01' },
  { id: 'map.livingEconomy', file: 'maps/australia-living-economy.webp', kind: 'image', w: 1586, h: 992, alpha: false,
    use: 'Living Australian Economy: national overview stage in Policymaker and Commonwealth. Artistic, not cartographic.', credit: 'Art Pack 01' },

  // ---------------- Art Pack 02 (awaited). Integration sample: one building family, the detached houses
  // (the first style-lock sprite in docs/ART_PACK_02.md section 9). `awaited` assets are optional:
  // until the files are in assets/, the renderer paints the procedural placeholder. `sheet` is the
  // cell layout from ART_PACK_02 sections 3.2, 3.6 and 5.1 (cell px; anchor = ground contact point).
  { id: 'sprite.bld.houses', file: 'sprites/buildings/houses-sheet.webp', kind: 'sprite', w: 450, h: 183, alpha: true, awaited: true,
    sheet: { cell: [90, 61], cols: 5, rows: 3, anchor: [45, 52], pad: 4, columns: ['construction', 'complete', 'expanded', 'weak', 'weakExpanded'] },
    use: 'Living map: detached houses (bld.residential.houses), structure sheet S0–S4 × 3 variants.', credit: 'Art Pack 02' },
  { id: 'sprite.bld.houses.pad', file: 'sprites/buildings/houses-pad.webp', kind: 'sprite', w: 450, h: 61, alpha: true, awaited: true,
    sheet: { cell: [90, 61], cols: 5, rows: 1, anchor: [45, 52], pad: 4, columns: ['planned', 'foundations', 'construction', 'finished', 'finishedExpanded'] },
    use: 'Living map: detached houses ground pad P0–P4 (gardens, street stub), drawn under all structures.', credit: 'Art Pack 02' },

  // ---------------- typefaces (SIL Open Font License 1.1, see each folder's OFL.txt)
  { id: 'font.cinzel.500', file: 'fonts/cinzel/cinzel-latin-500-normal.woff2', kind: 'font', family: 'Cinzel', weight: 500, style: 'normal', use: 'Display capitals: titles, institution names' },
  { id: 'font.cinzel.700', file: 'fonts/cinzel/cinzel-latin-700-normal.woff2', kind: 'font', family: 'Cinzel', weight: 700, style: 'normal', use: 'Display capitals: the COMMONWEALTH wordmark' },
  { id: 'font.cormorant.500', file: 'fonts/cormorant-garamond/cormorant-garamond-latin-500-normal.woff2', kind: 'font', family: 'Cormorant Garamond', weight: 500, style: 'normal', use: 'Serif headings and document text' },
  { id: 'font.cormorant.500i', file: 'fonts/cormorant-garamond/cormorant-garamond-latin-500-italic.woff2', kind: 'font', family: 'Cormorant Garamond', weight: 500, style: 'italic', use: 'Taglines, quotations' },
  { id: 'font.cormorant.600', file: 'fonts/cormorant-garamond/cormorant-garamond-latin-600-normal.woff2', kind: 'font', family: 'Cormorant Garamond', weight: 600, style: 'normal', use: 'Serif headings' },
  { id: 'font.cormorant.700', file: 'fonts/cormorant-garamond/cormorant-garamond-latin-700-normal.woff2', kind: 'font', family: 'Cormorant Garamond', weight: 700, style: 'normal', use: 'Large serif numerals' },
  { id: 'font.marcellus.400', file: 'fonts/marcellus/marcellus-latin-400-normal.woff2', kind: 'font', family: 'Marcellus', weight: 400, style: 'normal', use: 'Engraved labels, navigation, small caps' },
];

