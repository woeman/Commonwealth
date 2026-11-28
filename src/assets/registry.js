// Central asset registry. Every piece of artwork, font or sprite the game uses is declared here,
// once, with its file path (relative to the project's assets/ folder), its native size and its
// purpose. The build (tools/build.mjs) reads this file, embeds each asset that exists on disk as a
// data URI in the single-file release, and warns about declared assets that are missing.
//
// At runtime, call asset(id) for a URL (embedded data URI, or the relative file path in a
// --no-embed build), or null when the asset is unavailable. Screens must always render without
// artwork: see hasAsset() and the .no-art fallbacks in the CSS.
//
// Planned-but-not-yet-delivered artwork is listed in docs/ART_ASSET_MANIFEST.md with status
// "planned" there; add it here when the file arrives.

import EMBEDDED from 'cw:asset-data';
import { ASSETS } from './manifest.js';

export { ASSETS };

export const ASSET_BY_ID = Object.fromEntries(ASSETS.map((a) => [a.id, a]));

const BASE = 'assets/';
const failed = new Set();

/** URL for an asset, or null if it is not available in this build. */
export function asset(id) {
  if (failed.has(id)) return null;
  const def = ASSET_BY_ID[id];
  if (!def) return null;
  if (EMBEDDED && EMBEDDED[id]) return EMBEDDED[id];
  if (EMBEDDED && EMBEDDED.__mode === 'external' && EMBEDDED.__present?.includes(id)) return BASE + def.file;
  return null;
}
export const hasAsset = (id) => asset(id) != null;
export const assetMeta = (id) => ASSET_BY_ID[id] || null;

/**
 * Load an image asset. Resolves to the HTMLImageElement or null (missing / failed to decode), so
 * callers can fall back gracefully. Failures are remembered for the session.
 */
export function loadImage(id) {
  const url = asset(id);
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => { failed.add(id); resolve(null); };
    img.src = url;
  });
}

/** Mark an <img> or element that uses an asset so a failed load swaps to the fallback styling. */
export function artImg(id, attrs = {}) {
  const url = asset(id);
  const img = document.createElement('img');
  img.alt = attrs.alt ?? '';
  if (attrs.class) img.className = attrs.class;
  img.decoding = 'async';
  img.draggable = false;
  if (!url) { img.dataset.missing = '1'; return img; }
  img.onerror = () => { failed.add(id); img.dataset.missing = '1'; img.closest('[data-art]')?.classList.add('no-art'); };
  img.src = url;
  const m = ASSET_BY_ID[id];
  if (m?.w) { img.width = m.w; img.height = m.h; }
  return img;
}
