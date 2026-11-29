// Commodity basket (design A6): splits the engine's single commodity price into the items the sub-games
// care about. Each item has its own slow monthly wander and its own sensitivity to the common factor, and
// the export-weighted average of the basket is pinned to the engine's commodity price, so the engine's
// terms of trade and exchange rate are untouched. Reporting only: nothing here feeds back.
//
// Index 100 = that item's normal level. Wine starts below normal and drifts down (structural oversupply).
// All numbers are starting calibrations (cal). There is no real iron ore series in the reference data yet.

import { normal } from '../engine/rng.js';

// weight: share of the basket's export value. beta: sensitivity to the common commodity factor.
// rho, sd: monthly AR(1) persistence and shock size of the item's own wander (log points).
// level: structural level relative to normal. drift: change in the structural level per year (log points).
export const ITEMS = {
  ironOre: { label: 'Iron ore', weight: 0.34, beta: 1.25, rho: 0.94, sd: 0.030, level: 1, drift: 0 },
  coal: { label: 'Coal', weight: 0.20, beta: 1.05, rho: 0.94, sd: 0.035, level: 1, drift: 0 },
  lng: { label: 'LNG', weight: 0.20, beta: 0.85, rho: 0.95, sd: 0.030, level: 1, drift: 0 },
  gold: { label: 'Gold', weight: 0.08, beta: 0.20, rho: 0.96, sd: 0.020, level: 1, drift: 0 },
  lithium: { label: 'Lithium', weight: 0.03, beta: 1.10, rho: 0.95, sd: 0.060, level: 1, drift: 0 },
  wheat: { label: 'Wheat', weight: 0.04, beta: 0.45, rho: 0.92, sd: 0.030, level: 1, drift: 0 },
  barley: { label: 'Barley', weight: 0.01, beta: 0.45, rho: 0.92, sd: 0.030, level: 1, drift: 0 },
  beef: { label: 'Beef', weight: 0.04, beta: 0.35, rho: 0.94, sd: 0.022, level: 1, drift: 0 },
  lamb: { label: 'Lamb', weight: 0.015, beta: 0.30, rho: 0.94, sd: 0.025, level: 1, drift: 0 },
  wool: { label: 'Wool', weight: 0.01, beta: 0.40, rho: 0.94, sd: 0.025, level: 1, drift: 0 },
  cotton: { label: 'Cotton', weight: 0.01, beta: 0.45, rho: 0.92, sd: 0.030, level: 1, drift: 0 },
  wineBulk: { label: 'Bulk wine', weight: 0.005, beta: 0.15, rho: 0.97, sd: 0.012, level: 0.72, drift: -0.01 },
};
export const ITEM_IDS = Object.keys(ITEMS);

export function initBasket() {
  const dev = {}; for (const id of ITEM_IDS) dev[id] = 0;
  return { dev, shocks: [], index: null };
}

/**
 * Advance one month.
 * @param basket   state from initBasket (mutated and returned)
 * @param m        month index
 * @param seed     game seed
 * @param cp       the engine's commodity price for this month (1 = normal), already interpolated
 * @param energy   the engine's energy price for this month (1 = normal)
 */
export function stepBasket(basket, m, seed, cp, energy) {
  const lnCP = Math.log(cp);
  basket.shocks = (basket.shocks || []).filter((s) => m < s.start + s.months + 36);
  const raw = {};
  for (const id of ITEM_IDS) {
    const it = ITEMS[id];
    basket.dev[id] = it.rho * basket.dev[id] + it.sd * normal(seed, 'ozbot:com:' + id, m);
    let sh = 0;
    for (const s of basket.shocks) {
      if (s.item !== id || m < s.start) continue;
      const after = m - (s.start + s.months);
      sh += Math.log(1 + s.pct / 100) * (after < 0 ? 1 : Math.pow(0.85, after + 1));   // fades after it ends
    }
    raw[id] = it.level * Math.exp((it.beta - 1) * lnCP + basket.dev[id] + it.drift * m / 12 + sh);
  }
  let wtot = 0; for (const id of ITEM_IDS) wtot += ITEMS[id].weight;
  // pin: the export-weighted average of (item / its structural level) equals the engine's commodity price
  let norm = 0; for (const id of ITEM_IDS) norm += ITEMS[id].weight * raw[id] / ITEMS[id].level;
  const scale = cp * wtot / norm;
  const index = {};
  for (const id of ITEM_IDS) index[id] = 100 * raw[id] * scale;
  index.oil = 100 * energy;
  basket.index = index;
  return basket;
}

/** An item-specific shock (for example foot-and-mouth on beef, a tariff on wine). pct is the peak % change. */
export function addItemShock(basket, item, pct, startMonth, months) {
  if (!ITEMS[item]) throw new Error('Unknown commodity: ' + item);
  basket.shocks.push({ item, pct, start: startMonth, months: Math.max(1, months | 0) });
}

/** Export-weighted average of the basket relative to structural levels (should equal 100 x commodity price). */
export function basketAverage(index) {
  let a = 0, w = 0;
  for (const id of ITEM_IDS) { a += ITEMS[id].weight * index[id] / ITEMS[id].level; w += ITEMS[id].weight; }
  return a / w;
}
