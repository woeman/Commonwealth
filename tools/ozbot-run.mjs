// Runs the OzBot shared economy in Observe mode (both seats on autopilot) and prints one line a month,
// with the news underneath. A quick way to watch the monthly layer work without a hub.
//
//   node tools/ozbot-run.mjs [--months 36] [--seed 7] [--preset real2026|steady] [--events]
//                            [--stance hawk|balanced|dove] [--style cautious|balanced|bigSpender]
//                            [--shock drought@6] [--site mine] [--json out.json]
//   --events      let the engine roll its own random events (the OzBot shock roller is a later milestone)
//   --shock id@m  inject an engine event (drought, floods, bushfires, cyclone, pandemic, ...) before month m
//   --site id     also print that sub-game's snapshot at the end (kurrajong, mountainside, restaurants, mine, vineyard)
import { writeFileSync } from 'node:fs';
import { SharedEconomy } from '../src/ozbot/index.js';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : def; };
const months = +opt('months', 36);
const shocks = args.map((a, i) => (a === '--shock' ? args[i + 1] : null)).filter(Boolean).map((s) => { const [id, m] = s.split('@'); return { id, m: +m }; });

const eco = new SharedEconomy({ seed: +opt('seed', 7), preset: opt('preset', 'real2026'), engineEvents: !!opt('events', false), rbaStance: opt('stance', 'balanced'), treasurerStyle: opt('style', 'balanced') });
const pad = (x, n) => String(x).padStart(n);
console.log('date      cash   cpi  unemp  growth   gap    AUD  budget  debt  ironOre  conf');
for (let i = 0; i < months; i++) {
  for (const s of shocks) if (s.m === i) eco.injectShock({ id: s.id, supply: true });
  const snap = eco.advanceMonth(), n = snap.national;
  console.log(`${snap.date}${snap.provisional ? ' ' : '*'} ${pad(n.cash.toFixed(2), 5)} ${pad(n.cpi.toFixed(1), 5)} ${pad(n.unemployment.toFixed(1), 6)} ${pad(n.gdpGrowth.toFixed(1), 7)} ${pad(n.outputGap.toFixed(1), 5)} ${pad(n.aud.toFixed(3), 6)} ${pad(snap.budget.budgetGDP.toFixed(1), 7)} ${pad(snap.budget.debtGDP.toFixed(0), 5)} ${pad(snap.commodity.ironOre.toFixed(0), 8)} ${pad(n.consumerConfidence, 5)}`);
  for (const item of snap.news) console.log(`          - ${item.headline}`);
}
console.log('\n* = the quarter was committed this month; other months are provisional.');
const site = opt('site', null);
if (site) console.log(`\nSnapshot for ${site}:\n` + JSON.stringify(eco.snapshot(site), null, 2));
const out = opt('json', null);
if (out) { writeFileSync(out, JSON.stringify({ history: eco.history, news: eco.ms.news }, null, 1)); console.log('Wrote ' + out); }
