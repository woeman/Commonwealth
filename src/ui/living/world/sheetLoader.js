// Loads the delivered Art Pack 02 sprite sheets declared in src/assets/manifest.js (kind 'sprite' with
// a `sheet` layout) for the world renderer. Missing or undecodable files, or files whose size does not
// match the declared layout, are skipped, so the renderer keeps the procedural placeholder for them.
//
//   loadSpriteSheets() -> Promise<{ [artId]: { img, meta } }>   (cached for the session)

import { SPRITES } from '../../../assets/sprites.js';
import { ASSET_BY_ID, loadImage } from '../../../assets/registry.js';
import { checkSheetMeta } from '../../../assets/sheets.js';

let pending = null;

export function loadSpriteSheets() {
  if (pending) return pending;
  const wanted = new Map();   // art id -> registry entry it belongs to
  for (const def of Object.values(SPRITES)) {
    for (const id of [def.art, def.pad]) if (id && ASSET_BY_ID[id]?.sheet) wanted.set(id, def);
  }
  pending = Promise.all([...wanted].map(async ([id, def]) => {
    const meta = ASSET_BY_ID[id];
    const problems = checkSheetMeta(meta, def);
    if (problems.length) { console.warn(`sprite sheet ${id} skipped: ${problems.join('; ')}`); return null; }
    const img = await loadImage(id);
    if (!img) return null;
    if (img.naturalWidth !== meta.w || img.naturalHeight !== meta.h) {
      console.warn(`sprite sheet ${id} skipped: image is ${img.naturalWidth}×${img.naturalHeight}, manifest says ${meta.w}×${meta.h}`);
      return null;
    }
    return [id, { img, meta }];
  })).then((rows) => Object.fromEntries(rows.filter(Boolean)));
  return pending;
}
