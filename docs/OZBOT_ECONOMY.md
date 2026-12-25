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

Found by play testing and fixed in the same pass (these apply to old games too, as they are wording only):

- The Bank's statement quotes inflation and unemployment as the dials show them that month. It used to quote
  the Board's own end-of-quarter forecast, which could differ by half a point.
- A rate rise with spare capacity now reads "even though there is spare capacity", and moves are given as
  "0.25 of a percentage point" rather than basis points.
- The engine's "Australia enters recession" headline is reworded when output is still more than 1% above
  capacity, where two falling quarters are a boom cooling off.

- The economy's own headlines (recession, inflation breakout) wait for the final month of a quarter. They
  used to be read off the forecast made in months 1 and 2, so a recession could be announced and never happen.
- "RBA warns dwelling prices..." is attributed to analysts, since a player may be the Governor.
- "Looking through a supply shock" appears only when inflation is over the band and the Board has not lifted.
- Consumer confidence is floored at 40 and local confidence at 30 (100 is normal).
- `eco.liveExportEvents = false` switches off the live-export trade's own random trouble; the hub sets it
  from its events switch.

What it does not fix: with frequent bad shocks the gap still averages about -0.9%, because no policy
rule can offset supply shocks that are negative on average. The shock roller (milestone 5) has to be
balanced so that good and bad events roughly cancel. A human in either seat is not corrected at all:
running up debt is their call.

## Balance pass 2 (December 2026, OzBot only)

Measured with `ozbot/tools/balance.mjs` (many 40-year games set beside the RBA's series for 1993 to 2019),
the economy was too jumpy to teach from: two recessions a decade against Australia's 0.3, inflation between
-2% and 9%, a current account in surplus and climbing, a dollar that hardly moved, and one game in twelve
ending in a debt spiral. New games now start with `balance: 2`, which switches on everything below. A save
made earlier has no `balance` in its options and plays on exactly as it did. Standalone Commonwealth and
the engine's equations are untouched; every change is a parameter passed in, an input injected through the
engine's own event hook, or code in this folder.

| What | Setting | Why |
|---|---|---|
| Engine noise | `BALANCE_NOISE.level` 0.7 (was 1) | At 1, one quiet quarter in eleven shrank from noise alone |
| Income paid abroad | `niip0` -0.75 | Reproduces Australia's net income deficit of about 3.3% of GDP, so the current account opens in deficit |
| Dollar into prices | `passThrough` 0.08 (was 0.2) | A 10% fall in the dollar adds a little under 1% to the CPI, not 2%. The engine applies it in one quarter, so a higher value made inflation react before jobs |
| Rates into the dollar | `psiI` 1.5 (was 3) | A point on the cash rate lifts the dollar 1.5%; RBA estimates are 1 to 2% |
| Opening state | `balanceInit: { cost: 0.5 }` | Half a point of the opening 3.9% inflation is a one-off cost rise, so households start expecting about 4%, not 5.3% |
| Terms of trade into the dollar | `psiT` 0.8 | RBA estimates are 0.6 to 0.9 |
| Rates into spending | `thetaC` 0.45, `thetaI` 1.8, `houseWealthEl` 0.05 | A rate rise was costing four times what the RBA's model says; this takes it to about three times |
| Commodity cycle | `COMMODITY_CYCLE` | One slow swing (half-life four years, sd 13%) injected as a custom event each quarter, so the terms of trade and the dollar move like real ones |
| Phased spending | `FISCAL_RAMP` | Spending moves at most 0.5% of GDP a quarter and payments 1%, so a huge Budget and its reversal no longer land in one quarter. Tax rates still change on the day |
| Debt brake | `debtBrake()` in `treasurer.js` | Above the repair threshold plus 20 points of GDP the AI Treasurer saves 0.3 to 0.5% of GDP a year unless the economy is deep in a hole, and stops adding emergency packages above 110% |

Result on autopilot with the hub's shocks on (40 years x 16 games): growth varies by 1.24 points (was 1.66;
Australia 1.07), 1.1 recessions a decade (was 2.0), inflation 2.5% inside -0.1 to 5.9, debt ends between 36
and 65% of GDP (was 43 to 157). The hub's own shock roller was thinned at the same time (see the ozbot
README).

Found by play testing and fixed in the same pass (these apply to old games too, as they are wording only):

- The Bank's statement quotes inflation and unemployment as the dials show them that month. It used to quote
  the Board's own end-of-quarter forecast, which could differ by half a point.
- A rate rise with spare capacity now reads "even though there is spare capacity", and moves are given as
  "0.25 of a percentage point" rather than basis points.
- The engine's "Australia enters recession" headline is reworded when output is still more than 1% above
  capacity, where two falling quarters are a boom cooling off.

- The economy's own headlines (recession, inflation breakout) wait for the final month of a quarter. They
  used to be read off the forecast made in months 1 and 2, so a recession could be announced and never happen.
- "RBA warns dwelling prices..." is attributed to analysts, since a player may be the Governor.
- "Looking through a supply shock" appears only when inflation is over the band and the Board has not lifted.
- Consumer confidence is floored at 40 and local confidence at 30 (100 is normal).
- `eco.liveExportEvents = false` switches off the live-export trade's own random trouble; the hub sets it
  from its events switch.

What it does not fix:

- **Policy was still too strong** (GDP -1.7% for a one-point rise). Balance pass 3, below, fixes this.
- **Extreme settings run away** (30% inflation, 17% unemployment). A human in either seat is not corrected.
- **Trend growth is 2%** against Australia's 3.2% for 1993 to 2019, so recessions stay more common.
- **The current account** drifts back into surplus over several decades.

## Balance pass 3 (December 2026, OzBot only): the strength of a rate rise

After pass 2 a cash rate one point higher for two years still lowered GDP by 1.7% and lifted unemployment
by 0.9 points. The RBA's MARTIN model says 0.5 to 0.8% and 0.3 to 0.4 points. The textbook core of the
engine gives about 0.9%; the rest came from three channels inside the engine that no parameter reaches.
Pass 3 adds an opt-in scaling for each. They are read from `profile.rateChannels`, and only when
`profile.subgameFeedback` is on, so standalone Commonwealth (which sets neither) computes exactly what it
did: the v0.2 fingerprints in `tests/regression.test.mjs` still reproduce, and `tests/ozbot.test.mjs`
checks that the switches are ignored without the opt-in and that a share of 1 changes nothing.

| Switch (`RATE_CHANNELS`) | Share kept | Where | What it scales |
|---|---|---|---|
| `cashFlow` | 0.25 | `engine/sim.js` `mpcEffective` | Higher mortgage payments cutting household spending in the same quarter |
| `building` | 0.25 | `engine/housing.js` | How fast builders cut starts when the dwelling stock runs ahead of demand |
| `prices` | 0.4 | `engine/housing.js` | The pull of mortgage rates on the fundamental home price |

`BALANCE_PARAMS_3` also lowers `thetaC` to 0.35 and `thetaI` to 1.2. New games are `opts.balance = 3`; a
balance 2 save keeps its settings and plays on unchanged.

Measured with `npm run balance -- --impulse` in ozbot (cash rate one point higher for two years, quiet world):

| After | GDP | Unemployment | Inflation | Home prices |
|---|---|---|---|---|
| 12 months | -0.7% (was -1.5) | +0.4 (was +0.7) | -0.4 (was -0.6) | -2% (was -4) |
| 18 months | -0.8% (was -1.7) | +0.45 (was +0.9) | -0.4 (was -0.7) | -3% |
| 24 months | -0.7% (was -1.5) | +0.4 (was +0.9) | -0.5 (was -0.9) | -5% (was -10) |

GDP now sits at the top of MARTIN's range. Inflation still responds about twice as much as MARTIN says
(0.2 to 0.3 points); that is the Phillips curve and the dollar, left alone so the Bank can still do its job
inside a 3.5-year campaign. Over 40 years on autopilot the economy is as calm as after pass 2 (growth sd
1.18, 0.9 recessions a decade, inflation 0.3 to 4.7%), and `npm run balance -- --check` passes.

## Not built yet

- **Sub-game autopilots.** A site that sends no report is treated as on its baseline.
- **Award wages into the engine.** `awardWageStep` is published each July for sub-games but is not yet
  staged as `policy.minimumWage`.
- **Named fiscal levers** (alcohol excise, vine pull, first-home grant) as bundles. `setProgram()` only
  passes the names through.
- **Emergency RBA meetings**, unconventional policy, and forward guidance from the hub.
- **ABS state and industry shares.** The regions extension still uses Commonwealth's synthetic shares.
- **Thinner saves.** A save grows about 7 kB a quarter (the engine's full history).

All commodity, weather and feedback numbers are starting calibrations and are marked (cal) in the code.
