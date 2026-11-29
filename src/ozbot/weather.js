// Monthly-native climate state (design A3.5). The engine has no weather; this layer owns it.
// It feeds sub-game snapshots now, and the shock roller's probabilities in a later milestone. It never
// writes to the engine. Stylised, not a forecast: indices are relative to normal for the time of year.
//
//   enso  -1 La Nina (wetter east and north), 0 neutral, +1 El Nino (drier, hotter, more fire)
//   iod   -1 negative (wetter south-east), 0 neutral, +1 positive (drier south-east)
// Per zone:
//   rainfallAnomaly  -1 very dry .. +1 very wet (this month, against the seasonal norm)
//   soilMoisture     0 parched .. 1 saturated (slow: about a year of memory)
//   fireDanger       0 .. 1 (seasonal fire weather x dryness x heat)
//   heat             -1 cool .. +1 hot (against the seasonal norm)
//   cycloneRisk      0 .. 1 (northern wet season only)
//   snowDepth        0 .. 1 of a good season (alpine only)

import { normal } from '../engine/rng.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// enso, iod: how strongly the zone's rain responds. fire: fire-season months (1-12) with weight.
// cyclone: exposure in the northern wet season. snow: an alpine zone.
export const ZONES = {
  qldInland: { label: 'Darling Downs and inland Queensland', state: 'QLD', enso: 0.55, iod: 0.15, fire: { 8: 0.4, 9: 0.8, 10: 1, 11: 0.8, 12: 0.5 } },
  qldCoast: { label: 'Queensland coast and tropics', state: 'QLD', enso: 0.5, iod: 0.05, fire: { 8: 0.3, 9: 0.6, 10: 0.7, 11: 0.4 }, cyclone: 0.5 },
  nswCoast: { label: 'New South Wales coast', state: 'NSW', enso: 0.45, iod: 0.2, fire: { 9: 0.4, 10: 0.7, 11: 0.9, 12: 1, 1: 0.9, 2: 0.5 } },
  alpine: { label: 'Snowy Mountains', state: 'NSW', enso: 0.4, iod: 0.3, fire: { 11: 0.4, 12: 0.8, 1: 1, 2: 0.9, 3: 0.4 }, snow: true },
  vicCoast: { label: 'Victorian coast and Otways', state: 'VIC', enso: 0.35, iod: 0.4, fire: { 12: 0.6, 1: 1, 2: 1, 3: 0.6 } },
  riverland: { label: 'Riverland and Murray', state: 'SA', enso: 0.35, iod: 0.45, fire: { 11: 0.4, 12: 0.8, 1: 1, 2: 0.9, 3: 0.4 } },
  pilbara: { label: 'Pilbara', state: 'WA', enso: 0.25, iod: 0.1, fire: { 9: 0.3, 10: 0.5, 11: 0.5 }, cyclone: 0.6 },
  swWA: { label: 'South-west Western Australia', state: 'WA', enso: 0.1, iod: 0.3, fire: { 12: 0.7, 1: 1, 2: 1, 3: 0.6 } },
  tas: { label: 'Tasmania', state: 'TAS', enso: 0.2, iod: 0.3, fire: { 12: 0.4, 1: 0.8, 2: 0.8, 3: 0.4 } },
  topEnd: { label: 'Top End', state: 'NT', enso: 0.45, iod: 0.05, fire: { 6: 0.5, 7: 0.8, 8: 1, 9: 1, 10: 0.7 }, cyclone: 0.7 },
  barkly: { label: 'Barkly Tableland and the Gulf fall', state: 'NT', enso: 0.5, iod: 0.05, fire: { 7: 0.4, 8: 0.8, 9: 1, 10: 1, 11: 0.6 }, cyclone: 0.2 },
  centre: { label: 'Central Australia', state: 'NT', enso: 0.4, iod: 0.1, fire: { 9: 0.4, 10: 0.6, 11: 0.6, 12: 0.4 } },
};
export const ZONE_IDS = Object.keys(ZONES);

/** The zone that stands for each state in state-level summaries. */
export const STATE_ZONE = { NSW: 'nswCoast', VIC: 'vicCoast', QLD: 'qldCoast', WA: 'swWA', SA: 'riverland', TAS: 'tas', NT: 'topEnd', ACT: 'alpine' };

const newZone = () => ({ rainfallAnomaly: 0, soilMoisture: 0.5, fireDanger: 0, heat: 0, cycloneRisk: 0, snowDepth: 0, fuelLoad: 0.5 });

export function initWeather() {
  const zones = {};
  for (const id of ZONE_IDS) zones[id] = newZone();
  return { ensoIdx: 0, iodIdx: 0, enso: 0, iod: 0, zones, waterAllocation: { murray: 100 } };
}

const phase = (x) => (x > 0.5 ? 1 : x < -0.5 ? -1 : 0);

export function stepWeather(w, m, seed, cal) {
  const month = cal.month;
  // ENSO: a slow oscillation that tends to lock in over winter and break down in autumn
  const breakdown = month >= 3 && month <= 5 ? 0.80 : 0.94;
  w.ensoIdx = clamp(breakdown * w.ensoIdx + 0.22 * normal(seed, 'ozbot:enso', m), -2, 2);
  w.iodIdx = clamp((month >= 12 || month <= 4 ? 0.5 : 0.88) * w.iodIdx + 0.25 * normal(seed, 'ozbot:iod', m) + 0.08 * w.ensoIdx, -2, 2);
  w.enso = phase(w.ensoIdx); w.iod = phase(w.iodIdx);
  let murraySoil = 0;
  for (const id of ZONE_IDS) {
    const z = ZONES[id], s = w.zones[id] || (w.zones[id] = newZone());   // a zone added since the save was made starts from normal
    const rain = clamp(-z.enso * w.ensoIdx - z.iod * w.iodIdx + 0.45 * normal(seed, 'ozbot:rain:' + id, m), -1, 1);
    s.rainfallAnomaly = rain;
    s.soilMoisture = clamp(s.soilMoisture + 0.10 * rain + 0.03 * (0.5 - s.soilMoisture), 0, 1);
    s.heat = clamp(0.3 * w.ensoIdx - 0.25 * rain + 0.4 * normal(seed, 'ozbot:heat:' + id, m), -1, 1);
    // fuel builds in wet years and is what burns in the dry year that follows
    s.fuelLoad = clamp(s.fuelLoad + 0.02 * (rain > 0 ? rain : 0) + 0.004 - 0.01 * (s.fireDanger > 0.7 ? 1 : 0), 0, 1);
    const season = z.fire[month] || 0;
    s.fireDanger = clamp(season * (0.25 + 0.75 * (1 - s.soilMoisture)) * (0.75 + 0.35 * Math.max(0, s.heat)) * (0.7 + 0.6 * s.fuelLoad), 0, 1);
    s.cycloneRisk = z.cyclone && cal.wetSeasonNorth ? clamp(z.cyclone * (0.5 - 0.25 * w.ensoIdx) * (month <= 3 ? 1.2 : 0.7), 0, 1) : 0;
    if (z.snow) {
      const winter = month >= 6 && month <= 9 ? [0.45, 0.85, 1, 0.7][month - 6] : month === 10 ? 0.2 : 0;
      s.snowDepth = clamp(winter * (0.75 + 0.35 * rain - 0.25 * s.heat - 0.08 * w.ensoIdx), 0, 1.2);
    }
    if (id === 'riverland' || id === 'alpine' || id === 'vicCoast') murraySoil += s.soilMoisture / 3;
  }
  // Murray-Darling water allocations follow catchment wetness, announced through the irrigation year
  const target = clamp(100 * (0.25 + 1.5 * murraySoil), 20, 100);
  w.waterAllocation.murray = clamp(w.waterAllocation.murray + 0.25 * (target - w.waterAllocation.murray), 0, 100);
  return w;
}

const r2 = (x) => Math.round(x * 100) / 100;

export function zoneView(w, id) {
  const s = w.zones[id];
  if (!s) return null;
  const out = { rainfallAnomaly: r2(s.rainfallAnomaly), soilMoisture: r2(s.soilMoisture), fireDanger: r2(s.fireDanger), heat: r2(s.heat), cycloneRisk: r2(s.cycloneRisk), fuelLoad: r2(s.fuelLoad) };
  if (ZONES[id].snow) out.snowDepth = r2(s.snowDepth);
  return out;
}
