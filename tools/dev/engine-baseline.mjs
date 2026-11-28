// Records the engine's outputs for a fixed set of scenarios (seeds x profiles x policy paths) so a
// later version can prove the economic engine is unchanged: every indicator present in the baseline
// must be reproduced exactly (new reporting-only indicators are allowed).
//   node tools/dev/engine-baseline.mjs > tests/fixtures/engine-v0.2-baseline.json
import '../../src/engine/ext/index.js';
import { Simulation } from '../../src/engine/sim.js';
import { createHash } from 'node:crypto';

export const CASES = [
  { id: 'pm-seed11-default', sc: { profile: 'policymaker', seed: 11 }, n: 40, path: [] },
  { id: 'cw-seed7-default', sc: { profile: 'commonwealth', seed: 7 }, n: 40, path: [] },
  { id: 'cw-seed42-tighten', sc: { profile: 'commonwealth', seed: 42 }, n: 32, path: [[2, { rbaMode: 'manual', cashRate: 6.0 }]] },
  { id: 'cw-seed42-ease', sc: { profile: 'commonwealth', seed: 42 }, n: 32, path: [[2, { rbaMode: 'manual', cashRate: 1.5 }]] },
  { id: 'cw-seed5-infra', sc: { profile: 'commonwealth', seed: 5 }, n: 40, path: [[1, { spend: { infrastructure: 0.02 } }]] },
  { id: 'pm-seed3-fiscal', sc: { profile: 'policymaker', seed: 3 }, n: 24, path: [[1, { purchasesAdj: 0.01, transfersAdj: 0.005 }]] },
  { id: 'fd-seed1', sc: { profile: 'foundations', seed: 1 }, n: 12, path: [[1, { cashRate: 2.0 }]] },
  { id: 'cw-seed9-commodity', sc: { profile: 'commonwealth', seed: 9, randomEvents: false, scripted: [{ t: 2, id: 'china_stimulus', mag: 1.3, dur: 10 }] }, n: 24, path: [] },
  { id: 'cw-seed9-drought', sc: { profile: 'commonwealth', seed: 9, randomEvents: false, scripted: [{ t: 2, id: 'drought', mag: 1, dur: 6 }, { t: 10, id: 'global_financial_crisis', mag: 1, dur: 6 }] }, n: 24, path: [] },
];

export function runCase(c) {
  const sim = new Simulation(c.sc);
  const path = new Map(c.path);
  for (let i = 0; i < c.n; i++) {
    if (path.has(sim.state.t)) sim.stage(path.get(sim.state.t));
    sim.step();
  }
  return sim;
}

const num = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? v.toPrecision(15) : String(v)) : v);
export function digest(sim) {
  return sim.history.filter((e) => !e.synthetic).map((e) => Object.fromEntries(Object.entries(e).filter(([, v]) => typeof v !== 'object').map(([k, v]) => [k, num(v)])));
}

/** Compact fingerprint: the sorted key list, a hash of every value of those keys, and the last record. */
export function fingerprint(rows, keys) {
  keys = keys || [...new Set(rows.flatMap((r) => Object.keys(r)))].sort();
  const body = rows.map((r) => keys.map((k) => r[k] ?? null).join('|')).join('\n');
  return { keys, quarters: rows.length, sha256: createHash('sha256').update(body).digest('hex'), last: Object.fromEntries(keys.map((k) => [k, rows.at(-1)?.[k] ?? null])) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = {};
  for (const c of CASES) out[c.id] = fingerprint(digest(runCase(c)));
  process.stdout.write(JSON.stringify({ version: '0.2.0', cases: out }));
}
