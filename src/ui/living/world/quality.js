// Visual quality system (v0.3).
//
// One preset (Static, Low, Medium, High, Ultra) sets frame rate, resolution and density; four
// independent switches let the player turn whole families of motion on or off; reduced motion (the
// accessibility setting, or the operating system's preference) always wins and gives still frames
// with instant transitions. Everything here is presentation only: it never touches the simulation.
//
//   const q = visualPrefs(app.settings);
//   q.fps, q.dprMax, q.density, q.ambient, q.activity, q.atmosphere, q.cinematic, q.autoFocus, q.still
//
// Settings live in app.settings.visual = { quality, ambient, activity, atmosphere, cinematic, autoFocus }.

import { prefersReducedMotion } from '../../dom.js';

export const QUALITY_LEVELS = [
  { id: 'static', label: 'Static', desc: 'A still painting with data overlays. No animation at all; the lightest option.' },
  { id: 'low', label: 'Low', desc: 'Gentle motion at 20 frames a second, fewer vehicles, standard resolution.' },
  { id: 'medium', label: 'Medium', desc: '30 frames a second and moderate detail. Good for older laptops.' },
  { id: 'high', label: 'High', desc: '30 frames a second, sharp on high-density screens. The default.' },
  { id: 'ultra', label: 'Ultra', desc: '60 frames a second with extra wakes, reflections and atmosphere.' },
];
const PRESET = {
  static: { fps: 0, dprMax: 1.5, density: 0.0, detail: 0 },
  low: { fps: 20, dprMax: 1, density: 0.5, detail: 1 },
  medium: { fps: 30, dprMax: 1.5, density: 0.8, detail: 2 },
  high: { fps: 30, dprMax: 2, density: 1.0, detail: 3 },
  ultra: { fps: 60, dprMax: 2, density: 1.25, detail: 4 },
};
export const VISUAL_DEFAULTS = { quality: 'high', ambient: true, activity: true, atmosphere: true, cinematic: true, autoFocus: false };

/** Resolved visual preferences for the current settings (and OS reduced-motion preference). */
export function visualPrefs(settings) {
  const v = { ...VISUAL_DEFAULTS, ...(settings?.visual && typeof settings.visual === 'object' ? settings.visual : {}) };
  const reduced = prefersReducedMotion(settings);
  const quality = PRESET[v.quality] ? v.quality : 'high';
  const p = PRESET[quality];
  const still = reduced || quality === 'static';
  return {
    quality, reduced, still,
    fps: still ? 0 : p.fps, dprMax: p.dprMax, density: p.density, detail: p.detail,
    ambient: !!v.ambient, activity: !!v.activity, atmosphere: !!v.atmosphere,
    // cinematic sequences (camera flights, institutional scenes) are optional and never play with
    // reduced motion; their content is still available as static panels
    cinematic: !!v.cinematic && !reduced,
    autoFocus: !!v.autoFocus && !still,
  };
}

/** Convenience for screens: should brief cinematic presentations play? */
export const cinematicsOn = (settings) => visualPrefs(settings).cinematic;
