# OzBot shared economy module

`src/ozbot/` is the shared economy for the OzBot multi-simulator: a monthly layer wrapped around
Commonwealth's quarterly engine. The design is `phase1/economy/shared-economy-model.md`, Part A (v0.2).
This page is the working reference for whoever builds the map hub or connects a sub-game.

**Standalone Commonwealth is unchanged.** Nothing in `src/ui/` or `src/main.js` imports this folder, no
profile was added to `PROFILES`, and the regression fingerprint and all 239 original tests pass unchanged.

## Try it

```
npm run ozbot -- --months 36                 # Observe mode: both seats on autopilot, one line a month
npm run ozbot -- --shock drought@6 --site kurrajong
npm run ozbot -- --events --months 120       # let the engine roll its own events, as a stand-in for the shock roller
npm run build:ozbot                          # dist/ozbot-economy.mjs (ES module) and dist/ozbot-economy.js (global OzEconomy)
node --test tests/ozbot.test.mjs
```

## Using it from a hub

```js
import { SharedEconomy } from './ozbot-economy.mjs';

const eco = new SharedEconomy({ seed: 42 });         // real start: January 2027, cash 4.85%, inflation 3.9%
eco.setSeat('rba', 'player');                        // seats default to 'auto' (Observe mode)
eco.setCashRate(4.60);                               // applies at the next Board meeting
eco.setSeat('treasurer', 'player');
eco.setFiscal({ transfersAdj: 0.004 }, { effective: 'budget', note: 'Cost-of-living payments' });   // held until 1 July
eco.setFiscal({ purchasesAdj: 0.006 }, { note: 'Flood recovery package' });                        // starts now

eco.submitReport('mine', { activity: 0.15, headline: 'Tom Price ships a record month' });
const hub = eco.advanceMonth();                      // the hub snapshot for the new month
const farm = eco.snapshot('kurrajong');              // what one sub-game sees
const save = eco.serialize();                        // plain data; SharedEconomy.deserialize(save) resumes
```

| Call | What it does |
|---|---|
| `new SharedEconomy(opts)` | `seed`, `preset` (`real2026` default, or `steady`), `start {year, month}`, `seats`, `rbaStance` (`hawk`/`balanced`/`dove`), `treasurerStyle` (`cautious`/`balanced`/`bigSpender`), `driftFix` (default on), `engineEvents` (default off) |
| `advanceMonth()` / `run(n, onMonth)` | Advance the clock. Returns the hub snapshot. A few milliseconds a month. |
| `snapshot()` / `snapshot(siteId)` | Hub view, or one sub-game's Economy Snapshot (design A9) |
| `setSeat(seat, mode)` | `rba` or `treasurer`, `auto` or `player` |
| `setCashRate(rate)` / `rbaAdvice()` | The Governor's decision for the next meeting; what the AI Bank would do |
| `setFiscal(changes, {effective, note})` | The Treasurer's decision, in the engine's own policy keys. `effective`: `now` or `budget` |
| `setProgram(id, on)` | Named programmes (drought support, vine pull) passed through to sub-games |
| `injectShock({...})` | Start a shock next month. Engine event id, or a `custom` definition |
| `commodityShock(item, pct, months)` | Move one commodity (foot-and-mouth on beef, a wine tariff) |
| `liveExportShock({ pct, months, close })` | Move live cattle export demand out of Darwin, or suspend the trade. `economy.liveExport` reads `{ demand, open }`; the station's snapshot carries it as `trade.liveExport`, the hub's as `world.liveExport`. The economy also rolls rare permit cuts and suspensions itself unless `opts.liveExportEvents` is `false` |
| `submitReport(siteId, report)` | A sub-game's month. `activity` is output relative to its own autopilot |
| `newsSince(m)` / `history` | The cause log (headline + why), and a compact monthly table for charts |
| `serialize()` / `SharedEconomy.deserialize()` / `clone()` | One save object: engine save plus the monthly layer's state |

## How the clock works

The engine counts quarters and the hub counts months. Each month the current quarter is re-solved from
its starting state with everything known so far, on a clone of the simulation. In the third month the
quarter is committed with `sim.step()`. A decision made in May therefore shows up in May's and June's
numbers, not three months later.

- A value already shown is never rewritten. Each month moves from last month's shown value toward the
  latest solve, so the third month lands exactly on the committed quarter. Rates move in straight
  lines; levels (the dollar, house prices) move geometrically.
- `snapshot.provisional` is true in the first two months of a quarter.
- The cash rate changes only at the eight meetings (Feb, Apr, May, Jul, Aug, Sep, Nov, Dec). The engine
  is given the time-weighted average rate for the quarter, so a rise in the second month counts for
  two-thirds of it. The snapshot always shows the actual rate.
- The Budget is decided in May and takes effect on 1 July. Emergency measures start at once.
- A shock that starts part-way through a quarter counts for the share of the quarter it is active.

## What lives where

| File | Owns |
|---|---|
| `economy.js` | `SharedEconomy`: the monthly step (design A8), interpolation, snapshots, news, saves |
| `calendar.js` | Months, seasons, financial years, RBA meetings, Budget, MYEFO, 1 July wage review |
| `rba.js` | AI Reserve Bank at meetings: the engine's `policyRule()` with per-meeting smoothing (0.87), look-through for supply shocks, three stances, plain-English statements, neutral-rate learning |
| `treasurer.js` | AI Treasurer: Commonwealth's autonomous-government rules with three dispositions, and temporary emergency packages |
| `commodities.js` | Twelve commodities plus oil, pinned to the engine's commodity price |
| `weather.js` | ENSO and IOD, twelve climate zones, Murray water allocations |
| `sites.js` | The six sub-game sites and how much each can move the nation |

Engine additions (all inert unless a host opts in):

| Addition | Where | Why it is safe |
|---|---|---|
| `sim.injectEvent(inst)` | `sim.js`, `exogenous.js` | Never called by Commonwealth |
| `w0` on a scripted event (first-quarter weight) | `exogenous.js` | Only read when present |
| `supplyLoss` effect key and `sim.setFeedback()` | `exogenous.js`, `model.js`, `sim.js` | Read only when `profile.subgameFeedback` is set, which no standalone profile does |
| `src/engine/autofiscal.js` | moved from `src/ui/command/autogov.js` | Same rules with the same default numbers; the UI file re-exports `autoFiscal` |

Mortgage rates in OzBot sit 1.9 points over the cash rate (`OZBOT_PARAMS.spreadMortgage`), close to what
Australian variable-rate borrowers pay; standalone Commonwealth keeps its 2.6.

OzBot runs the engine as the `commonwealth` profile with `randomEvents: false` and
`subgameFeedback: true` passed as `profileOverrides`, so the standalone profile list is untouched.

## The long-run drift fix (OzBot only)

Commonwealth's 100-year runs sit about 0.8% below capacity with debt climbing. Measured here, the causes are:

1. The engine's own random events are bad news on average. This is most of the gap. OzBot switches that
   roller off, so in a quiet world the gap averages about -0.2% and debt is stable near 33% of GDP.
2. Emergency stimulus is never withdrawn unless a later budget happens to do so, so deficits ratchet up.
3. The Bank's fixed neutral rate leaves inflation a little under target.

The fix, entirely in this folder: the AI Treasurer's emergency packages expire after two years and budget
repair can start at a gap above -1.5%; the AI Bank learns its neutral rate from inflation misses.
With the engine's events switched back on as a stress test (60 years, 3 seeds), debt ends at 42 to 72% of
GDP with the fix against 96 to 141% without, and inflation averages 2.4 to 2.6%.

What it does not fix: with frequent bad shocks the gap still averages about -0.9%, because no policy
rule can offset supply shocks that are negative on average. The shock roller (milestone 5) has to be
balanced so that good and bad events roughly cancel. A human in either seat is not corrected at all:
running up debt is their call.

## Not built yet

- **The shock roller** (milestone 5). `injectShock()` is the hook it will call. Until then the world is
  quiet unless `engineEvents: true` or a host injects shocks.
- **Sub-game autopilots.** A site that sends no report is treated as on its baseline.
- **Award wages into the engine.** `awardWageStep` is published each July for sub-games but is not yet
  staged as `policy.minimumWage`.
- **Named fiscal levers** (alcohol excise, vine pull, first-home grant) as bundles. `setProgram()` only
  passes the names through.
- **Emergency RBA meetings**, unconventional policy, and forward guidance from the hub.
- **ABS state and industry shares.** The regions extension still uses Commonwealth's synthetic shares.
- **Thinner saves.** A save grows about 7 kB a quarter (the engine's full history).

All commodity, weather and feedback numbers are starting calibrations and are marked (cal) in the code.
