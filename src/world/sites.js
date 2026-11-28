// Development sites for the living world (v0.3).
//
// A site is a place on the base painting where the simulated economy can build something. Sites are
// grouped into FAMILIES; each family is driven by one development index (see development.js), and
// its sites are built in the order listed. Positions are ground anchor points in the base painting's
// image pixels (map 'living-v1', 1586 x 992), chosen on open land, water frontage or desert so that
// new structures read as growth rather than clutter. They are illustrative places, not real locations,
// and the number of buildings is an illustrative scale, not a statistical count.
//
// A replacement base painting supplies its own SITES table (same ids) through src/world/maps.js.

/** Regions used to share residential growth between the painted cities (state population data). */
export const REGION_GROUPS = {
  se: { label: 'South-eastern cities', states: ['NSW', 'VIC', 'ACT', 'SA'] },
  west: { label: 'Western capital', states: ['WA'] },
  ne: { label: 'North-eastern city', states: ['QLD'] },
  north: { label: 'Northern port town', states: ['NT'] },
  tas: { label: 'Tasmania', states: ['TAS'] },
};
export const REGION_WEIGHTS = { se: 0.62, west: 0.12, ne: 0.17, north: 0.03, tas: 0.06 }; // fallback without state data

// kind: sprite family in src/assets/sprites.js. path: polyline sites are drawn along a route.
export const SITES = {
  residential: [
    { id: 'res-se-1', region: 'se', pos: [866, 652], kind: 'houses' },
    { id: 'res-se-2', region: 'se', pos: [1014, 376], kind: 'houses' },
    { id: 'res-se-3', region: 'se', pos: [838, 672], kind: 'houses' },
    { id: 'res-se-4', region: 'se', pos: [1046, 388], kind: 'townhouses' },
    { id: 'res-se-5', region: 'se', pos: [1076, 372], kind: 'houses' },
    { id: 'res-se-6', region: 'se', pos: [812, 664], kind: 'houses' },
    { id: 'res-se-7', region: 'se', pos: [958, 662], kind: 'townhouses' },
    { id: 'res-se-8', region: 'se', pos: [1134, 478], kind: 'apartments' },
    { id: 'res-se-9', region: 'se', pos: [1162, 470], kind: 'apartments' },
    { id: 'res-w-1', region: 'west', pos: [340, 562], kind: 'houses' },
    { id: 'res-w-2', region: 'west', pos: [366, 576], kind: 'houses' },
    { id: 'res-w-3', region: 'west', pos: [392, 550], kind: 'townhouses' },
    { id: 'res-w-4', region: 'west', pos: [320, 594], kind: 'houses' },
    { id: 'res-w-5', region: 'west', pos: [354, 604], kind: 'apartments' },
    { id: 'res-ne-1', region: 'ne', pos: [1212, 228], kind: 'houses' },
    { id: 'res-ne-2', region: 'ne', pos: [1190, 242], kind: 'houses' },
    { id: 'res-ne-3', region: 'ne', pos: [1228, 252], kind: 'apartments' },
    { id: 'res-n-1', region: 'north', pos: [640, 120], kind: 'houses' },
    { id: 'res-n-2', region: 'north', pos: [668, 130], kind: 'houses' },
    { id: 'res-n-3', region: 'north', pos: [614, 132], kind: 'townhouses' },
    { id: 'res-t-1', region: 'tas', pos: [1050, 836], kind: 'houses' },
    { id: 'res-t-2', region: 'tas', pos: [1074, 844], kind: 'houses' },
    { id: 'res-t-3', region: 'tas', pos: [1002, 908], kind: 'townhouses' },
  ],
  commercial: [
    { id: 'com-1', pos: [1184, 508], kind: 'tower' },
    { id: 'com-2', pos: [1206, 488], kind: 'tower' },
    { id: 'com-3', pos: [346, 512], kind: 'tower' },
    { id: 'com-4', pos: [1158, 522], kind: 'office' },
    { id: 'com-5', pos: [1404, 438], kind: 'tower' },
    { id: 'com-6', pos: [1264, 226], kind: 'office' },
    { id: 'com-7', pos: [610, 98], kind: 'office' },
    { id: 'com-8', pos: [1060, 862], kind: 'office' },
  ],
  industrial: [
    { id: 'ind-1', pos: [1014, 578], kind: 'factory' },
    { id: 'ind-2', pos: [980, 590], kind: 'factory' },
    { id: 'ind-3', pos: [1044, 566], kind: 'works' },
    { id: 'ind-4', pos: [890, 554], kind: 'factory' },
    { id: 'ind-5', pos: [1182, 152], kind: 'works' },
  ],
  mining: [
    { id: 'min-1', pos: [700, 264], kind: 'minehead' },
    { id: 'min-2', pos: [382, 302], kind: 'stockpile' },
    { id: 'min-3', pos: [736, 242], kind: 'minehead' },
    { id: 'min-4', pos: [422, 314], kind: 'stockpile' },
    { id: 'min-5', pos: [598, 250], kind: 'plant' },
  ],
  logistics: [
    { id: 'log-1', pos: [1300, 676], kind: 'berth' },
    { id: 'log-2', pos: [848, 598], kind: 'warehouse' },
    { id: 'log-3', pos: [282, 238], kind: 'berth' },
    { id: 'log-4', pos: [1206, 702], kind: 'warehouse' },
    { id: 'log-5', pos: [462, 122], kind: 'berth' },
    { id: 'log-6', pos: [398, 522], kind: 'warehouse' },
  ],
  renewables: [
    { id: 'ren-1', pos: [905, 192], kind: 'turbine' },
    { id: 'ren-2', pos: [858, 302], kind: 'solar' },
    { id: 'ren-3', pos: [880, 210], kind: 'turbine' },
    { id: 'ren-4', pos: [890, 332], kind: 'solar' },
    { id: 'ren-5', pos: [1062, 206], kind: 'turbine' },
    { id: 'ren-6', pos: [1014, 302], kind: 'battery' },
    { id: 'ren-7', pos: [856, 182], kind: 'turbine' },
    { id: 'ren-8', pos: [890, 372], kind: 'solar' },
    { id: 'ren-9', pos: [932, 218], kind: 'turbine' },
    { id: 'ren-10', pos: [1102, 822], kind: 'turbine' },
  ],
  agriculture: [
    { id: 'agr-1', pos: [762, 560], kind: 'silos' },
    { id: 'agr-2', pos: [522, 550], kind: 'pivot' },
    { id: 'agr-3', pos: [770, 562], kind: 'shed' },
    { id: 'agr-4', pos: [1160, 200], kind: 'greenhouse' },
    { id: 'agr-5', pos: [736, 528], kind: 'silos' },
    { id: 'agr-6', pos: [470, 602], kind: 'pivot' },
    { id: 'agr-7', pos: [1004, 868], kind: 'shed' },
  ],
  public: [
    { id: 'pub-hospital', pos: [1122, 362], kind: 'hospital', label: 'Regional hospital' },
    { id: 'pub-highway', kind: 'road', label: 'Inland highway', path: [[350, 520], [420, 474], [520, 446], [640, 474], [760, 502], [880, 540]] },
    { id: 'pub-transmission', kind: 'powerline', label: 'Transmission line', path: [[962, 204], [992, 262], [1032, 312], [1100, 384], [1180, 444], [1240, 500]] },
    { id: 'pub-campus', pos: [312, 586], kind: 'campus', label: 'University campus' },
    { id: 'pub-raildup', kind: 'rail', label: 'Freight rail duplication', path: 'rail' },
    { id: 'pub-desal', pos: [1432, 474], kind: 'desal', label: 'Desalination plant' },
    { id: 'pub-runway', kind: 'runway', label: 'Second runway', path: [[1162, 444], [1270, 488]] },
    { id: 'pub-northroad', kind: 'road', label: 'Northern highway', path: [[640, 134], [700, 182], [800, 222], [900, 244], [960, 232]] },
    { id: 'pub-interconnector', kind: 'cable', label: 'Bass Strait interconnector', path: [[1042, 794], [1050, 748], [1062, 704]] },
  ],
};

export const FAMILY_IDS = Object.keys(SITES);
