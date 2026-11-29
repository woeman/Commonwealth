// Sprite registry (v0.3): every modular world sprite the living map can draw, as pure data.
//
// Each entry describes one semantic sprite independently of how it is currently drawn. Until the
// commissioned artwork arrives, the renderer paints an attractive procedural placeholder for every
// entry (src/ui/living/world/procedural.js). When a file is delivered, declare it in manifest.js with
// the id given in `art` and the renderer uses the image instead, with the same anchor, scale, depth
// and shadow, so nothing else changes. docs/ART_PACK_02.md specifies each file exactly.
//
// Units: image pixels of the base painting (mpx; map 'living-v1' is 1586 x 992). Master artwork is
// painted at 2.42 master px per mpx (the 3840-wide re-master), i.e. `master` = size x 2.42, rounded.
//
//   id          semantic identifier, `<layer>.<family>.<kind>`
//   art         manifest id of the delivered artwork (null fields mean: procedural placeholder)
//   pad         manifest id of the ground-pad sheet drawn under the structure (Art Pack 02, 3.7)
//   size        [w, h] in mpx at scale 1 (the bounding box of the drawn object, including roof/crane)
//   anchor      [ax, ay] fraction of size: the ground contact point (sorting and placement origin)
//   scale       default draw scale
//   orientation 'front' (faces the viewer, 30 degree elevated), 'path' (rotates to its direction of
//               travel), 'top' (flat on the ground, seen from above)
//   depth       depth bias added to the anchor y when sorting (taller objects drawn after)
//   shadow      { kind: 'cast'|'blob'|'none', len, opacity } cast to the lower right (light upper left)
//   stages      development stages with a distinct image (see src/world/development.js STAGES), plus
//               'idle' and 'ageing' state variants
//   frames      animation frames (and fps) where the sprite animates
//   variables   simulation variables that choose this sprite's stage or activity
//   placement   constraints for site placement on a base painting
//   priority    commissioning priority (P0 first)

export const SHADOW = { cast: 'cast', blob: 'blob', none: 'none' };
const BUILD_STAGES = ['planned', 'foundations', 'construction', 'complete', 'expanded', 'idle'];

export const SPRITES = {
  // ------------------------------------------------------------------ persistent buildings
  'bld.residential.houses': { family: 'residential', art: 'sprite.bld.houses', pad: 'sprite.bld.houses.pad', size: [34, 22], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 0,
    shadow: { kind: 'cast', len: 0.45, opacity: 0.28 }, stages: BUILD_STAGES, variants: 3, frames: null,
    variables: ['dwellingStock', 'approvals', 'completions', 'vacancyRate'], placement: { ground: ['grass', 'fringe'], spacing: 20, nearRoad: true }, priority: 'P0',
    desc: 'A cluster of four to six detached houses with terracotta and iron roofs, gardens and a street.' },
  'bld.residential.townhouses': { family: 'residential', art: 'sprite.bld.townhouses', size: [32, 24], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 0,
    shadow: { kind: 'cast', len: 0.5, opacity: 0.28 }, stages: BUILD_STAGES, variants: 2, frames: null,
    variables: ['dwellingStock', 'approvals', 'completions', 'vacancyRate'], placement: { ground: ['grass', 'fringe', 'urban'], spacing: 20 }, priority: 'P0',
    desc: 'A terrace of two-storey townhouses.' },
  'bld.residential.apartments': { family: 'residential', art: 'sprite.bld.apartments', size: [22, 40], anchor: [0.5, 0.94], scale: 1, orientation: 'front', depth: 6,
    shadow: { kind: 'cast', len: 0.6, opacity: 0.3 }, stages: BUILD_STAGES, variants: 2, frames: null,
    variables: ['dwellingStock', 'approvals', 'completions', 'vacancyRate'], placement: { ground: ['urban', 'fringe'], spacing: 22 }, priority: 'P0',
    desc: 'A mid-rise Deco apartment block, six to ten storeys.' },
  'bld.commercial.tower': { family: 'commercial', art: 'sprite.bld.tower', size: [18, 62], anchor: [0.5, 0.96], scale: 1, orientation: 'front', depth: 12,
    shadow: { kind: 'cast', len: 0.7, opacity: 0.32 }, stages: BUILD_STAGES, variants: 3, frames: null,
    variables: ['privateCapital', 'vaFIN', 'vaPRO', 'vaRET', 'unemployment'], placement: { ground: ['urban'], spacing: 18 }, priority: 'P0',
    desc: 'A commercial skyscraper with stepped Deco crown; windows lit by activity.' },
  'bld.commercial.office': { family: 'commercial', art: 'sprite.bld.office', size: [26, 34], anchor: [0.5, 0.94], scale: 1, orientation: 'front', depth: 6,
    shadow: { kind: 'cast', len: 0.55, opacity: 0.3 }, stages: BUILD_STAGES, variants: 2, frames: null,
    variables: ['privateCapital', 'vaRET', 'consumption'], placement: { ground: ['urban', 'fringe'], spacing: 20 }, priority: 'P1',
    desc: 'A mid-rise office and retail block with awnings.' },
  'bld.industrial.factory': { family: 'industrial', art: 'sprite.bld.factory', size: [40, 30], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 2,
    shadow: { kind: 'cast', len: 0.5, opacity: 0.3 }, stages: BUILD_STAGES, variants: 2, frames: null, emitters: [[0.78, 0.05]],
    variables: ['privateCapital', 'vaMAN', 'energyPrice'], placement: { ground: ['industrial', 'fringe'], spacing: 26 }, priority: 'P0',
    desc: 'A brick saw-tooth factory with a chimney (smoke emitter at the chimney top).' },
  'bld.industrial.works': { family: 'industrial', art: 'sprite.bld.works', size: [42, 34], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 2,
    shadow: { kind: 'cast', len: 0.5, opacity: 0.3 }, stages: BUILD_STAGES, variants: 2, frames: null, emitters: [[0.25, 0.08], [0.4, 0.04]],
    variables: ['privateCapital', 'vaMAN'], placement: { ground: ['industrial'], spacing: 28 }, priority: 'P1',
    desc: 'A processing works: tanks, a stack and conveyors.' },
  'bld.mining.minehead': { family: 'mining', art: 'sprite.bld.minehead', size: [34, 34], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 2,
    shadow: { kind: 'cast', len: 0.55, opacity: 0.3 }, stages: BUILD_STAGES, variants: 2, frames: null,
    variables: ['privateCapital', 'vaMIN', 'commodityPrices', 'exports'], placement: { ground: ['desert'], spacing: 30 }, priority: 'P0',
    desc: 'A new open-cut bench with a headframe, crusher and conveyor.' },
  'bld.mining.stockpile': { family: 'mining', art: 'sprite.bld.stockpile', size: [36, 18], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 0,
    shadow: { kind: 'blob', len: 0.3, opacity: 0.25 }, stages: BUILD_STAGES, variants: 2, frames: null,
    variables: ['vaMIN', 'exports'], placement: { ground: ['desert'], spacing: 26 }, priority: 'P1',
    desc: 'Ore stockpiles with a stacker-reclaimer.' },
  'bld.mining.plant': { family: 'mining', art: 'sprite.bld.plant', size: [30, 32], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 2,
    shadow: { kind: 'cast', len: 0.5, opacity: 0.3 }, stages: BUILD_STAGES, variants: 1, frames: null, emitters: [[0.7, 0.06]],
    variables: ['vaMIN'], placement: { ground: ['desert'], spacing: 28 }, priority: 'P1',
    desc: 'A beneficiation plant with silos and a dust stack.' },
  'bld.logistics.berth': { family: 'logistics', art: 'sprite.bld.berth', size: [38, 30], anchor: [0.5, 0.85], scale: 1, orientation: 'front', depth: 4,
    shadow: { kind: 'cast', len: 0.55, opacity: 0.3 }, stages: BUILD_STAGES, variants: 2, frames: { count: 8, fps: 2 },
    variables: ['vaTRN', 'exports', 'imports'], placement: { ground: ['shore'], spacing: 30 }, priority: 'P0',
    desc: 'A new wharf with two gantry cranes and container stacks (cranes animate when busy).' },
  'bld.logistics.warehouse': { family: 'logistics', art: 'sprite.bld.warehouse', size: [36, 20], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 0,
    shadow: { kind: 'cast', len: 0.4, opacity: 0.28 }, stages: BUILD_STAGES, variants: 2, frames: null,
    variables: ['vaTRN', 'imports', 'consumption'], placement: { ground: ['fringe', 'industrial'], spacing: 24, nearRoad: true }, priority: 'P1',
    desc: 'A distribution warehouse with truck docks.' },
  'bld.renewables.turbine': { family: 'renewables', art: 'sprite.bld.turbine', size: [16, 40], anchor: [0.5, 0.97], scale: 1, orientation: 'front', depth: 8,
    shadow: { kind: 'cast', len: 0.8, opacity: 0.22 }, stages: ['planned', 'foundations', 'construction', 'complete'], variants: 1, frames: { count: 12, fps: 12, part: 'rotor' },
    variables: ['emissionsIntensity', 'carbonPrice'], placement: { ground: ['grass', 'desert', 'ridge'], spacing: 16 }, priority: 'P0',
    desc: 'A three-blade wind turbine; tower and nacelle as one sprite, the rotor as a 12-frame strip.' },
  'bld.renewables.solar': { family: 'renewables', art: 'sprite.bld.solar', size: [40, 16], anchor: [0.5, 0.8], scale: 1, orientation: 'top', depth: -4,
    shadow: { kind: 'none' }, stages: ['planned', 'foundations', 'construction', 'complete'], variants: 1, frames: null,
    variables: ['emissionsIntensity'], placement: { ground: ['desert', 'grass'], spacing: 30, flat: true }, priority: 'P0',
    desc: 'A field of tilted solar arrays in rows.' },
  'bld.renewables.battery': { family: 'renewables', art: 'sprite.bld.battery', size: [28, 16], anchor: [0.5, 0.85], scale: 1, orientation: 'front', depth: 0,
    shadow: { kind: 'cast', len: 0.35, opacity: 0.25 }, stages: ['planned', 'foundations', 'construction', 'complete'], variants: 1, frames: null,
    variables: ['emissionsIntensity'], placement: { ground: ['grass', 'fringe'], spacing: 22 }, priority: 'P2',
    desc: 'A grid battery: rows of white containers and a substation.' },
  'bld.agriculture.silos': { family: 'agriculture', art: 'sprite.bld.silos', size: [26, 30], anchor: [0.5, 0.92], scale: 1, orientation: 'front', depth: 4,
    shadow: { kind: 'cast', len: 0.55, opacity: 0.3 }, stages: BUILD_STAGES, variants: 1, frames: null,
    variables: ['productivity', 'vaAGR'], placement: { ground: ['farmland'], spacing: 24, nearRail: true }, priority: 'P0',
    desc: 'A row of corrugated grain silos with an elevator.' },
  'bld.agriculture.pivot': { family: 'agriculture', art: 'sprite.bld.pivot', size: [40, 22], anchor: [0.5, 0.5], scale: 1, orientation: 'top', depth: -6,
    shadow: { kind: 'none' }, stages: BUILD_STAGES, variants: 1, frames: null,
    variables: ['productivity', 'vaAGR'], placement: { ground: ['farmland', 'grass'], spacing: 36, flat: true }, priority: 'P1',
    desc: 'A centre-pivot irrigation circle seen at 30 degrees (an ellipse of green crop).' },
  'bld.agriculture.shed': { family: 'agriculture', art: 'sprite.bld.shed', size: [28, 18], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 0,
    shadow: { kind: 'cast', len: 0.4, opacity: 0.28 }, stages: BUILD_STAGES, variants: 2, frames: null,
    variables: ['productivity', 'vaAGR'], placement: { ground: ['farmland'], spacing: 22 }, priority: 'P1',
    desc: 'A machinery shed with a homestead roof line.' },
  'bld.agriculture.greenhouse': { family: 'agriculture', art: 'sprite.bld.greenhouse', size: [34, 16], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 0,
    shadow: { kind: 'blob', len: 0.3, opacity: 0.2 }, stages: BUILD_STAGES, variants: 1, frames: null,
    variables: ['productivity'], placement: { ground: ['farmland', 'fringe'], spacing: 24 }, priority: 'P2',
    desc: 'Glasshouses in rows, glinting.' },
  'bld.public.hospital': { family: 'public', art: 'sprite.bld.hospital', size: [34, 30], anchor: [0.5, 0.92], scale: 1, orientation: 'front', depth: 4,
    shadow: { kind: 'cast', len: 0.5, opacity: 0.3 }, stages: [...BUILD_STAGES, 'ageing'], variants: 1, frames: null,
    variables: ['publicCapital', 'publicInvestment'], placement: { ground: ['urban', 'fringe'], spacing: 30 }, priority: 'P1',
    desc: 'A Deco civic building with a central tower and wings (hospital).' },
  'bld.public.campus': { family: 'public', art: 'sprite.bld.campus', size: [36, 28], anchor: [0.5, 0.92], scale: 1, orientation: 'front', depth: 4,
    shadow: { kind: 'cast', len: 0.5, opacity: 0.3 }, stages: [...BUILD_STAGES, 'ageing'], variants: 1, frames: null,
    variables: ['publicCapital', 'humanCapital'], placement: { ground: ['urban', 'fringe'], spacing: 30 }, priority: 'P2',
    desc: 'A sandstone university quadrangle with a clock tower.' },
  'bld.public.desal': { family: 'public', art: 'sprite.bld.desal', size: [32, 18], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 0,
    shadow: { kind: 'cast', len: 0.4, opacity: 0.28 }, stages: [...BUILD_STAGES, 'ageing'], variants: 1, frames: null,
    variables: ['publicCapital'], placement: { ground: ['shore'], spacing: 30 }, priority: 'P2',
    desc: 'A coastal water plant with tanks and an intake pier.' },
  'bld.government.parliament': { family: 'public', art: 'sprite.bld.parliament', size: [44, 26], anchor: [0.5, 0.9], scale: 1, orientation: 'front', depth: 2,
    shadow: { kind: 'cast', len: 0.4, opacity: 0.28 }, stages: ['complete'], variants: 1, frames: null,
    variables: [], placement: { ground: ['urban'], fixed: true }, priority: 'P1',
    desc: 'A Deco parliament house with a flagmast (for a replacement base painting with a capital city).' },

  // ------------------------------------------------------------------ infrastructure along routes
  'inf.public.road': { family: 'public', art: 'sprite.inf.road', size: [16, 6], anchor: [0, 0.5], scale: 1, orientation: 'path', depth: -20, tile: true,
    shadow: { kind: 'none' }, stages: ['planned', 'construction', 'complete', 'ageing'], variants: 1, frames: null,
    variables: ['publicCapital'], placement: { route: true }, priority: 'P0',
    desc: 'A tileable highway segment (two carriageways with verge); earthworks and survey variants.' },
  'inf.public.rail': { family: 'public', art: 'sprite.inf.rail', size: [16, 4], anchor: [0, 0.5], scale: 1, orientation: 'path', depth: -20, tile: true,
    shadow: { kind: 'none' }, stages: ['planned', 'construction', 'complete'], variants: 1, frames: null,
    variables: ['publicCapital'], placement: { route: true }, priority: 'P1', desc: 'A tileable rail track segment on ballast.' },
  'inf.public.powerline': { family: 'public', art: 'sprite.inf.pylon', size: [8, 18], anchor: [0.5, 0.97], scale: 1, orientation: 'front', depth: 4,
    shadow: { kind: 'cast', len: 0.8, opacity: 0.2 }, stages: ['planned', 'construction', 'complete'], variants: 1, frames: null,
    variables: ['publicCapital'], placement: { route: true, every: 26 }, priority: 'P1', desc: 'A lattice transmission pylon (cables drawn between pylons).' },
  'inf.public.runway': { family: 'public', art: 'sprite.inf.runway', size: [16, 8], anchor: [0, 0.5], scale: 1, orientation: 'path', depth: -20, tile: true,
    shadow: { kind: 'none' }, stages: ['planned', 'construction', 'complete'], variants: 1, frames: null,
    variables: ['publicCapital'], placement: { route: true }, priority: 'P2', desc: 'A runway segment with markings.' },
  'inf.public.cable': { family: 'public', art: null, size: [8, 4], anchor: [0, 0.5], scale: 1, orientation: 'path', depth: -20, tile: true,
    shadow: { kind: 'none' }, stages: ['planned', 'construction', 'complete'], variants: 1, frames: null,
    variables: ['publicCapital'], placement: { route: true, water: true }, priority: 'P3', desc: 'An undersea cable shown as a glowing dotted line (procedural).' },

  // ------------------------------------------------------------------ construction props
  'con.crane.tower': { family: 'construction', art: 'sprite.con.crane', size: [26, 40], anchor: [0.2, 0.98], scale: 1, orientation: 'front', depth: 14,
    shadow: { kind: 'cast', len: 0.8, opacity: 0.18 }, stages: ['active', 'stalled'], variants: 1, frames: { count: 16, fps: 4, part: 'jib slew' },
    variables: ['dwellingInvestment', 'businessInvestment', 'publicInvestment', 'creditConditions'], placement: { beside: 'site' }, priority: 'P0',
    desc: 'A tower crane (yellow, Deco-era lattice); the jib slews when the site is active, is still with a covered hook when stalled.' },
  'con.site.foundations': { family: 'construction', art: 'sprite.con.foundations', size: [32, 16], anchor: [0.5, 0.8], scale: 1, orientation: 'top', depth: -4,
    shadow: { kind: 'none' }, stages: ['foundations'], variants: 2, frames: null, variables: [], placement: { beside: 'site' }, priority: 'P0',
    desc: 'An excavated pad with concrete footings, formwork and an excavator.' },
  'con.site.planned': { family: 'construction', art: 'sprite.con.planned', size: [32, 16], anchor: [0.5, 0.8], scale: 1, orientation: 'top', depth: -4,
    shadow: { kind: 'none' }, stages: ['planned'], variants: 1, frames: null, variables: ['approvals'], placement: { beside: 'site' }, priority: 'P1',
    desc: 'A surveyed, pegged lot with a site office and fence.' },

  // ------------------------------------------------------------------ vehicles and moving activity
  'veh.ship.bulk': { family: 'vehicle', art: 'sprite.veh.ship.bulk', size: [26, 8], anchor: [0.5, 0.5], scale: 1, orientation: 'path', depth: 0,
    shadow: { kind: 'none' }, stages: null, variants: 2, frames: null, wake: true, variables: ['exports', 'vaMIN', 'commodityPrices'], priority: 'P0',
    desc: 'A bulk carrier seen from 30 degrees, bow to the right; rotated to its course. Wake drawn procedurally.' },
  'veh.ship.box': { family: 'vehicle', art: 'sprite.veh.ship.box', size: [28, 8], anchor: [0.5, 0.5], scale: 1, orientation: 'path', depth: 0,
    shadow: { kind: 'none' }, stages: null, variants: 3, frames: null, wake: true, variables: ['imports', 'exports'], priority: 'P0', desc: 'A container ship.' },
  'veh.ship.tanker': { family: 'vehicle', art: 'sprite.veh.ship.tanker', size: [26, 8], anchor: [0.5, 0.5], scale: 1, orientation: 'path', depth: 0,
    shadow: { kind: 'none' }, stages: null, variants: 1, frames: null, wake: true, variables: ['exports', 'energyPrice'], priority: 'P1', desc: 'An LNG carrier with spherical tanks.' },
  'veh.train.loco': { family: 'vehicle', art: 'sprite.veh.train.loco', size: [10, 5], anchor: [0.5, 0.5], scale: 1, orientation: 'path', depth: 0,
    shadow: { kind: 'blob', len: 0.2, opacity: 0.2 }, stages: null, variants: 1, frames: null, variables: ['vaMIN', 'vaAGR', 'exports'], priority: 'P0',
    desc: 'A maroon-and-cream diesel locomotive (matches the painted train).' },
  'veh.train.ore': { family: 'vehicle', art: 'sprite.veh.train.ore', size: [8, 5], anchor: [0.5, 0.5], scale: 1, orientation: 'path', depth: 0,
    shadow: { kind: 'blob', len: 0.2, opacity: 0.2 }, stages: ['loaded', 'empty'], variants: 1, frames: null, variables: ['vaMIN'], priority: 'P0', desc: 'An ore wagon, loaded and empty.' },
  'veh.train.grain': { family: 'vehicle', art: 'sprite.veh.train.grain', size: [8, 5], anchor: [0.5, 0.5], scale: 1, orientation: 'path', depth: 0,
    shadow: { kind: 'blob', len: 0.2, opacity: 0.2 }, stages: null, variants: 1, frames: null, variables: ['vaAGR'], priority: 'P1', desc: 'A grain hopper wagon.' },
  'veh.road.truck': { family: 'vehicle', art: 'sprite.veh.truck', size: [7, 3], anchor: [0.5, 0.5], scale: 1, orientation: 'path', depth: 0,
    shadow: { kind: 'blob', len: 0.2, opacity: 0.2 }, stages: null, variants: 3, frames: null, variables: ['vaTRN', 'vaMAN', 'vaCON'], priority: 'P1', desc: 'A semi-trailer (8 headings or rotated).' },
  'veh.road.car': { family: 'vehicle', art: null, size: [3, 2], anchor: [0.5, 0.5], scale: 1, orientation: 'path', depth: 0,
    shadow: { kind: 'none' }, stages: null, variants: 4, frames: null, variables: ['consumption'], priority: 'P3', desc: 'Cars are drawn as headlight and tail-light dots at map scale.' },
  'veh.air.plane': { family: 'vehicle', art: 'sprite.veh.plane', size: [18, 14], anchor: [0.5, 0.5], scale: 1, orientation: 'path', depth: 40,
    shadow: { kind: 'cast', len: 1, opacity: 0.18 }, stages: null, variants: 1, frames: null, variables: ['vaACC', 'nom'], priority: 'P1',
    desc: 'A twin-engine airliner from above at 30 degrees; its shadow is offset by altitude.' },

  // ------------------------------------------------------------------ environment and atmosphere
  'env.cloud.wisp': { family: 'environment', art: 'sprite.env.cloud', size: [180, 90], anchor: [0.5, 0.5], scale: 1, orientation: 'top', depth: 100,
    shadow: { kind: 'cast', len: 2, opacity: 0.12 }, stages: null, variants: 4, frames: null, variables: [], priority: 'P1', desc: 'Painterly cumulus, alpha, four variants.' },
  'env.smoke.puff': { family: 'environment', art: 'sprite.env.smoke', size: [32, 32], anchor: [0.5, 0.5], scale: 1, orientation: 'top', depth: 50,
    shadow: { kind: 'none' }, stages: null, variants: 4, frames: null, variables: ['vaMAN', 'vaEGW'], priority: 'P2', desc: 'Soft smoke and steam puffs.' },
  'env.fire.plume': { family: 'environment', art: 'sprite.env.fireplume', size: [40, 60], anchor: [0.5, 0.95], scale: 1, orientation: 'front', depth: 60,
    shadow: { kind: 'none' }, stages: null, variants: 2, frames: { count: 8, fps: 6 }, variables: ['bushfires'], priority: 'P2', desc: 'A bushfire smoke plume with ember glow at the base.' },
  'env.storm.cyclone': { family: 'environment', art: 'sprite.env.cyclone', size: [220, 220], anchor: [0.5, 0.5], scale: 1, orientation: 'top', depth: 120,
    shadow: { kind: 'cast', len: 1.5, opacity: 0.15 }, stages: null, variants: 1, frames: null, variables: ['cyclone'], priority: 'P2', desc: 'A cyclone cloud spiral seen from above (rotated in code).' },
};

export const SPRITE_IDS = Object.keys(SPRITES);
/** Sprite id for a development site kind ('houses', 'tower', ...). */
export function spriteForSite(family, kind) {
  const direct = `bld.${family}.${kind}`;
  if (SPRITES[direct]) return direct;
  if (SPRITES[`inf.${family}.${kind}`]) return `inf.${family}.${kind}`;
  return null;
}
