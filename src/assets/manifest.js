// Asset manifest: pure data (no imports) so both the build (Node) and the game can read it.
// Paths are relative to the project's assets/ folder. See registry.js for the runtime API and
// docs/ART_ASSET_MANIFEST.md for the artwork that is planned but not yet delivered.

/** @typedef {{ id:string, file:string, kind:'image'|'font'|'sprite', w?:number, h?:number, alpha?:boolean, use:string, credit?:string }} AssetDef */

/** @type {AssetDef[]} */
export const ASSETS = [
  // ---------------- Art Pack 01 (commissioned, 2026-11)
  { id: 'branding.splash', file: 'branding/commonwealth-splash.webp', kind: 'image', w: 1586, h: 992, alpha: false,
    use: 'Main menu full-viewport background (cinematic splash). Painted Art Deco frame at the edges.', credit: 'Art Pack 01' },
  { id: 'map.livingEconomy', file: 'maps/australia-living-economy.webp', kind: 'image', w: 1586, h: 992, alpha: false,
    use: 'Living Australian Economy: national overview stage in Policymaker and Commonwealth. Artistic, not cartographic.', credit: 'Art Pack 01' },

  // ---------------- typefaces (SIL Open Font License 1.1, see each folder's OFL.txt)
  { id: 'font.cinzel.500', file: 'fonts/cinzel/cinzel-latin-500-normal.woff2', kind: 'font', family: 'Cinzel', weight: 500, style: 'normal', use: 'Display capitals: titles, institution names' },
  { id: 'font.cinzel.700', file: 'fonts/cinzel/cinzel-latin-700-normal.woff2', kind: 'font', family: 'Cinzel', weight: 700, style: 'normal', use: 'Display capitals: the COMMONWEALTH wordmark' },
  { id: 'font.cormorant.500', file: 'fonts/cormorant-garamond/cormorant-garamond-latin-500-normal.woff2', kind: 'font', family: 'Cormorant Garamond', weight: 500, style: 'normal', use: 'Serif headings and document text' },
  { id: 'font.cormorant.500i', file: 'fonts/cormorant-garamond/cormorant-garamond-latin-500-italic.woff2', kind: 'font', family: 'Cormorant Garamond', weight: 500, style: 'italic', use: 'Taglines, quotations' },
  { id: 'font.cormorant.600', file: 'fonts/cormorant-garamond/cormorant-garamond-latin-600-normal.woff2', kind: 'font', family: 'Cormorant Garamond', weight: 600, style: 'normal', use: 'Serif headings' },
  { id: 'font.cormorant.700', file: 'fonts/cormorant-garamond/cormorant-garamond-latin-700-normal.woff2', kind: 'font', family: 'Cormorant Garamond', weight: 700, style: 'normal', use: 'Large serif numerals' },
  { id: 'font.marcellus.400', file: 'fonts/marcellus/marcellus-latin-400-normal.woff2', kind: 'font', family: 'Marcellus', weight: 400, style: 'normal', use: 'Engraved labels, navigation, small caps' },
];

