// Engraved line icons (24×24, 1.4px strokes) for departments and institutional chrome.
// Stand-ins until the commissioned icon set arrives (see docs/ART_ASSET_MANIFEST.md); every icon is
// drawn with currentColor so it inherits gold/ivory states.
import { h } from './dom.js';

const P = {
  nation: 'M4 9.5c1.5-2.6 4.2-3.8 6-3.6l1.6 1.4 2.4-2.1c2.1.5 3.6 1.7 4.6 3.6l1.3 2.8c-.3 2.6-1.6 4.6-3.6 5.6l-1.6-.9-2.6 1.6-3.1-.6-2.2.8C5.3 17 4 15.2 3.7 13.2zM15.6 19.4l.8 1.6',
  overview: 'M6 3.5h9l3 3V20.5H6zM15 3.5v3h3M8.5 10h7M8.5 13h7M8.5 16h4.5',
  map: 'M3.5 6.5l5-2 7 2 5-2v13l-5 2-7-2-5 2zM8.5 4.5v13M15.5 6.5v13',
  treasury: 'M3.5 9.5L12 4.5l8.5 5M5 9.5h14M6.5 9.5v7.5M10 9.5v7.5M14 9.5v7.5M17.5 9.5v7.5M4.5 17h15M3.5 19.5h17',
  rba: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM12 6.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11zM12 9v6M10 10.5c0-1 4-1 4 .4s-4 .9-4 2.4 4 1.2 4 0',
  politics: 'M5 19.5h14M6.5 19.5v-6M9.5 19.5v-6M14.5 19.5v-6M17.5 19.5v-6M5 13.5h14M6.5 13.5a5.5 5.5 0 0 1 11 0M12 8V4.5M12 4.5h3l-1 1 1 1h-3',
  housing: 'M4 11.5L12 5l8 6.5M6 10v9.5h12V10M10 19.5v-5h4v5',
  trade: 'M12 4.5v15M9 7.5h6M12 4.5a1.5 1.5 0 1 0 0-.1M5 13.5c0 3.5 3 6 7 6s7-2.5 7-6M5 13.5l-1.5 1.5M5 13.5l1.5 1.5M19 13.5l-1.5 1.5M19 13.5l1.5 1.5',
  population: 'M8.5 9a2.5 2.5 0 1 0 0-.1M15.5 9a2.5 2.5 0 1 0 0-.1M4 19c.6-3.2 2.4-5 4.5-5s3.9 1.8 4.5 5M11 19c.6-3.2 2.4-5 4.5-5s3.9 1.8 4.5 5',
  structural: 'M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7zM12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2L18 18M6 18l1.8-1.8M16.2 7.8L18 6',
  industries: 'M3.5 20V11l5 3V11l5 3V8h3V4.5h2V20zM3.5 20h17',
  households: 'M5 11L12 5.5 19 11M6.5 10v9.5h11V10M12 13.5c-1-1.4-3-.6-2.6 1 .3 1.2 2.6 2.8 2.6 2.8s2.3-1.6 2.6-2.8c.4-1.6-1.6-2.4-2.6-1z',
  advisers: 'M17.5 3.5c-5 1-9.5 6-10.5 13.5M7 17l-1.5 3.5M17.5 3.5c.5 4-2 8-6.5 10.5M11.5 8.5l3 1M10 11.5l3 .8',
  stats: 'M4 20.5h16M6.5 20.5V13M10.5 20.5V8.5M14.5 20.5V11M18.5 20.5V5.5',
  strategy: 'M12 3.5l2.2 6.3h6.3l-5.1 3.7 2 6.5L12 16l-5.4 4 2-6.5-5.1-3.7h6.3z',
  records: 'M5 4.5h10.5a2.5 2.5 0 0 1 2.5 2.5v13H7.5A2.5 2.5 0 0 1 5 17.5zM5 17.5A2.5 2.5 0 0 1 7.5 15H18M8.5 8h6M8.5 11h4',
  lab: 'M9.5 3.5h5M10.5 3.5v6L5 18.5c-.6 1 .1 2 1.2 2h11.6c1.1 0 1.8-1 1.2-2L13.5 9.5v-6M7.5 14.5h9',
  timelines: 'M4 12h5.5M9.5 12c2 0 2.5-5 5-5H20M9.5 12c2 0 2.5 5 5 5H20M4 12a1.5 1.5 0 1 0 .1 0',
  // chrome
  advance: 'M5 5.5l7 6.5-7 6.5zM12 5.5l7 6.5-7 6.5z',
  play: 'M7 4.5l12 7.5-12 7.5z',
  pause: 'M7.5 5v14M16.5 5v14',
  save: 'M5 4.5h11l3 3v12H5zM8 4.5v5h7v-5M8 19.5v-6h8v6',
  menu: 'M4.5 7h15M4.5 12h15M4.5 17h15',
  help: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM9.6 9.4c.3-1.5 1.4-2.3 2.6-2.3 1.4 0 2.5 1 2.5 2.3 0 2-2.7 2-2.7 4.1M12 16.6v.4',
  analysis: 'M4 18.5l4.5-5 3.5 3 7.5-9M15 7.5h4.5V12',
  timeline: 'M3.5 12h17M6.5 9v6M12 7.5v9M17.5 9v6',
  tray: 'M4 13.5l2.5-8h11l2.5 8v6H4zM4 13.5h4.5l1.5 2.5h4l1.5-2.5H20',
  collapse: 'M15 5.5L8.5 12l6.5 6.5',
  close: 'M6 6l12 12M18 6L6 18',
  risk: 'M12 4l8.5 15h-17zM12 10v4.5M12 16.8v.4',
  citizen: 'M12 8.5a3 3 0 1 0 0-.1M6 20c.8-3.8 3.2-6 6-6s5.2 2.2 6 6',
  news: 'M4.5 5.5h12v14h-10a2 2 0 0 1-2-2zM16.5 9.5h3v8a2 2 0 0 1-2 2M7.5 9h6M7.5 12h6M7.5 15h4',
};

export function icon(name, size = 20, cls = '') {
  const d = P[name] || P.overview;
  return h('svg', { class: 'ico ' + cls, viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', focusable: 'false' },
    h('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
}
export const ICONS = Object.keys(P);
