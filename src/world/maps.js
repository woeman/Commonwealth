// Base maps for the living world (v0.3).
//
// Every layer of the living map (terrain painting, environmental overlays, buildings, construction,
// vehicles, atmosphere, hotspots, analytical overlays) shares ONE coordinate system: the image pixels
// of the active base map. A replacement painting (docs/ART_PACK_02.md, "Replacement base painting")
// is added here with its own size, routes, development sites and hotspot calibration; nothing else in
// the renderer needs to change, because everything reads positions through the active map.

import { SITES } from './sites.js';

export const MAPS = {
  'living-v1': {
    id: 'living-v1',
    art: 'map.livingEconomy',            // asset id of the terrain painting
    w: 1586, h: 992,
    sites: SITES,
    // the current painting has most buildings painted in; development areas are open land around them
    embeddedBuildings: true,
    note: 'Art Pack 01 painting: artistic, not cartographic.',
  },
  // 'living-v2': { id: 'living-v2', art: 'map.livingEconomy2', w: 3840, h: 2400, sites: SITES_V2, embeddedBuildings: false, scale: 2.42 },
};
export const DEFAULT_MAP = 'living-v1';
export const activeMap = (id = DEFAULT_MAP) => MAPS[id] || MAPS[DEFAULT_MAP];
