# Testing and calibration record (QA)

Run everything with `npm test`, which runs `node --test tests/*.test.mjs` (Node 22). Set
`LONGRUN_REPORT=1` to print the long-run summary numbers (`LONGRUN_REPORT=1 node tests/longrun.test.mjs`).
Every number below comes from runs made on 2026-11-27 against the current engine. Nothing is
reported here that was not run.

**Current status (after the integrator's engine fixes, 2026-11-27): `npm test` → 139 tests, 139 pass,
0 fail, 0 `todo`.** The defects D1–D6 in section 5 have been fixed (see "Integrator fixes" there). The
numbers in sections 3–4 were measured by QA before those fixes; the changed default random-event
frequency (0.6 → 0.4) and the budget recalibration alter the long-run debt and unemployment figures
(re-run `LONGRUN_REPORT=1 node tests/longrun.test.mjs` for current values).

QA's original run: `node --test tests/*.test.mjs`. Result: 139 tests, 130 pass, 0 fail, 9 `todo`, about 11 s.
The QA files account for 104 of these tests: engine 34 (32 pass, 2 todo), education 19 (19 pass) and
longrun 51 (44 pass, 7 todo). The other files (`ext.test.mjs`, `missions.test.mjs`) belong to other agents.
A `todo` test still runs its assertions and still fails. Node reports the failure without failing the
suite. Each one names a known defect below that lies outside the QA-owned files. When the integrator fixes
the defect, remove the `todo` marker.

## 1. What is tested

### tests/engine.test.mjs (accounting, consistency, persistence)
- **Y = C + I + G + X − M** every quarter for 120 quarters in all three profiles, with a scripted energy
  crisis and a scripted GFC. Each quarter `ind.accountingResidual` is below 1e-9·Y. The test also checks
  I = Ibus + Idw, Gi ≤ G, and that annualised levels equal 4 × quarterly flows. A further check
  confirms that the gap is consistent with Y/Y*.
- **Nominal vs real.** nomGDP = P/100 · (Y + trading gain) and the deflator = nomGDP/Y, every quarter for 80 quarters in each profile.
- **Budget and debt.** balance = revenue − spending, primary = balance + interest,
  debt_t = debt_{t−1} − balance_t, and interest = avgDebtRate/400 · debt_{t−1}. Checked for 200
  quarters with purchasesAdj +0.02 in each profile. The annual balance equals the sum of four quarters.
  Transfers raise federal spending but not G.
- **Conversions.** y/y GDP growth equals the compounded quarterly rates. gdpQAnn = (1+gdpQ)^4−1. y/y CPI
  equals the compounded quarterly annualised rates. nominalGDP is a 4-quarter sum. CPI y/y equals the
  change in P over 4 quarters.
- **Reproducibility.** Same seed and the same staged policies give identical `history` and `news`
  (policymaker, commonwealth). Different seeds differ in policymaker. Foundations is seed-independent.
- **Counterfactual fairness.** Two clones at t=12 get very different policies, then run 80 quarters
  (policymaker, commonwealth). They have identical `exo.get(t)` for every t ≤ 92, identical
  `allInstances` and identical event news. The env also matches a fresh simulation.
- **Save/load.** serialize → JSON → deserialize → 30 steps on both gives identical `state.ind`,
  `history`, `news` and `policyHistory` in all three profiles. Bad formats and newer versions are rejected.
- **Preview.** In Foundations, under lags none/simple/realistic, five kinds of staged change are
  previewed with a scripted oil shock. `preview().sNew.P` is bit-identical to the realised P. Y matches
  to < 1e-8 relative, which is the AD fixed-point tolerance.
- **Lags.** Under realistic lags a 1pp cash-rate cut has a small first-quarter effect. After a year the
  effect is more than twice that, and it is still building at 6 quarters. With no lags the impact effect
  is more than twice the realistic one. Purchases phase in: the first-quarter share is between 0.003 and
  0.008 of 0.01, and the full amount is reached by 12 quarters.

### tests/education.test.mjs (SPEC 41 educational tests)
Controlled scenario: Foundations, lags `none`, no events, no noise.
- Expansionary purchases raise AD at a fixed P (adOutput) and raise realised GDP. Contractionary
  purchases or a higher tax lower AD and GDP.
- A cash-rate cut raises AD, C and I. A rise lowers AD and GDP, and mortgage rates follow it.
- A cost shock (`lab.costs`) raises srasPrice at gaps −3…3 and leaves AD unchanged. P rises and Y
  falls. A scripted `energy_crisis` does the same and is announced in the news.
- `lab.productivity` +2% raises Y* by exactly 2%, and realised Y follows.
- The AD curve slopes down and SRAS slopes up. Their intersection equals `solve()`.
- When inflation is falling but positive, P is still higher than a year earlier (at least 4 such
  quarters are found). In a deep slump, deflation means P falls.
- Transfers leave G unchanged and raise Yd, C and TR. Purchases raise G by exactly 0.01·Y*.
- Tax-cut multiplier (0.75) < purchases multiplier (1.00) at equal ex-ante cost.
- Purchases multiplier: 1.07 in a recession (gap −5%), 0.90 when overheated (gap +2.5%).
- Demand policy changes cyclical unemployment and leaves the natural rate exactly unchanged. Training
  lowers the natural rate gradually: less than 0.05pp in quarter 1, more than 4× that by quarter 20,
  still building at quarter 40, more than 0.2pp overall.
- In Foundations the RBA never moves over 40 quarters with an inflation shock, and there are no `rba`
  log entries. A player-set rate applies at once.
- Foundations has no unscripted events, zero noise draws, a frozen bank state with fsi 0, no housing
  indicators and a fixed AUD. `ind.fsi` is 0 when finance is off (this was defect D3, now fixed).

### tests/longrun.test.mjs (100-year runs)
Each case runs 400 quarters for policymaker and commonwealth on seeds 1–5, with random events and noise
on (the profile defaults). Every numeric indicator must be finite in every quarter. Unemployment must
stay in [0.5, 40] and CPI in [−15, 60].

The cases:
- none
- purchasesAdj +0.06
- purchasesAdj −0.05
- cash 12% fixed (rbaMode player)
- cash 0.1% fixed
- nom 700
- nom −50
- commodity_collapse (mag 1.3)
- global_financial_crisis (mag 1.3)
- energy_crisis (mag 1.4)
- sustained productivity (`lab.productivity` +0.005 every year)
- housing collapse (persistent env.housing −35%)
- incomeTax 0.45 (taxMode average)

Baseline checks:
- mean CPI 2–3.5 and mean unemployment 4–6.5 in each seed
- price-to-income in [4, 14] and DTI in [100, 300] every quarter
- mean vacancy between 2 and 4.5, minimum above 0.5
- mean rent-to-income between 24 and 32
- booms (> +10% y/y) and busts (< −5% y/y) occur, with bubble or bust flags
- at most 2 banking crises per seed-century
- mean bank capital ratio between 11 and 15
- the dwelling-price circuit breaker never binds
- debt/GDP band (todo, D4)

Deterministic stationarity (seed 1, no noise, no events):
- PTI stays within ±8% of its start
- DTI stays in 170–210, RTI in 25–31 and vacancy in 2.5–4.2
- prices and rents grow with nominal disposable income per person (within 8% over 100 years)
- the dwelling-investment share never jumps by more than 0.3pp of GDP in a quarter

The tests also check the direction of each housing lever and the ordering of crisis frequency (section 4).

## 2. Calibration changes (src/engine/housing.js, src/engine/finance.js)

Exported signatures are unchanged. Housing state gained fields: `yIdx`, `yG`, `capacity`, `hhG`,
`headship` and `ltvTarget`. Finance state gained `vintage`.

**Housing**
1. *Rents anchored to income.* Rents error-correct towards nominal disposable income per person, which is
   tracked with a local-linear trend filter `yIdx`. The anchor is adjusted by vacancy: −6% in log rent per
   pp of vacancy above 3%. Before this change rents followed a growth equation with no level anchor.
2. *Construction responds to prices relative to incomes.* Land values scale with incomes. Before, builders
   compared prices with a building-cost index that grows more slowly than incomes. The stock therefore
   drifted above households, vacancy rose to 5.9% and rents and prices fell relative to income.
3. *Supply-line control.* Planned starts count the whole 6-quarter pipeline and the expected growth in
   households, which removes the oscillation through the pipeline. Developer finance (creditFactor^0.5) and
   business confidence scale the flow of starts, not the desired stock. Before, a credit crunch could
   cut starts to their floor and later produce a 0.2% vacancy shortage.
4. Demolition rises from 0.05% to 0.1% a quarter, which matches the calibrated 180k starts a year. Extra
   abandonment applies above 6% vacancy.
5. *Headship.* Household formation falls when rents are high relative to income (elasticity 0.25). This
   replaced the 0.2% vacancy floor binding under rapid migration.
6. *Semi-log user cost.* Fundamental price ∝ exp(−0.12·(uc − uc₀)). The old form R/uc tripled the
   fundamental within two years at a 0.1% cash rate.
7. *Borrowing capacity.* creditFactor^1.2 × exp(−2·Δ assessed DSR), where the assessed rate is the mortgage
   rate plus the APRA buffer. Capacity feeds prices (^0.5) and the loan-to-value target.
8. *Mortgage debt as a stock.* Dh_t = (1 − 0.02)·Dh_{t−1} + (0.02 + g)·LTV*·HW. Before, a 3.5%
   partial-adjustment rule kept debt permanently about 27% below a growing target.
9. Wealth effect: prices relative to income compared with their recent norm, so there is no trend bias.
   The DTI limit now caps leverage above 190% instead of cutting capacity by 55%.

**Finance**
1. Banks pay surplus capital above target (dividends plus 5% a quarter of the excess). Before, the capital
   ratio ratcheted from 12.5% to 25–33%, so losses could never bite.
2. Operating costs take 50% of net interest margin. Loss given default is 0.30 + 0.025·(price fall).
   Banks absorb 30% of stress spreads in their margin.
3. Arrears are amplified by leverage, (DTI/185)², and by loan-book quality, 1 + 3·max(0, vintage risk − 0.5).
4. Risk appetite from calm periods saturates: 0.32 + 0.33·(1 − e^{−calm/24}).
   - Deregulation +1 adds 0.15 to risk appetite, adds 0.04 to credit conditions and lowers the
     management capital buffer by 1pp.
   - Sign bug fixed: before, heavy regulation (−1) raised risk appetite.
5. FSI adds a convex term, 2.5·max(0, arrears − 2.5)².

## 3. Long-run results

### Deterministic baseline
Policymaker, seed 1, no noise, 400 quarters.

| | before (start → yr 100) | after (start → yr 100) |
|---|---|---|
| price-to-income | 7.86 → 3.69 | 7.86 → 7.99 |
| household debt/income % | 184 → 80 | 186 → 198 (range 186–201) |
| rent-to-income % | 28.3 → 12.2 | 28.2 → 27.4 |
| vacancy % | 3.0 → 5.9 → 2.1 → 2.9 (swings) | 2.99–3.6 |
| bank capital ratio % | 13.2 → 32.7 | 12.4–12.6 |

### Stochastic baseline, policymaker
5 seeds × 100 years.
- Mean CPI 2.61. Mean unemployment 5.37 (by seed 5.28, 5.12, 5.14, 5.59, 5.71). Mean natural rate 4.64.
  Mean cash rate 2.93.
- PTI mean 8.12 [7.42, 9.67]. DTI mean 193 [168, 213]. Vacancy mean 3.38 [2.54, 4.43]. RTI 27.3. DSR 10.8.
- Dwelling price growth ranges over [−10.7, +14.6]% y/y. There were 31 bubble or bust flags.
- Banking crises 0,0,0,0,0. Mean capital ratio 12.34. Maximum FSI 61.6.
- Before the recalibration, seeds 1–5 showed PTI means 5.6–6.1, DTI means 116–124, RTI means 17–20,
  capital ratio means 24–26 and a maximum FSI of 27.

### Stochastic baseline, commonwealth
5 seeds × 100 years.
- Mean CPI 2.63. Mean unemployment 6.01 (by seed 5.74, 5.47, 5.54, **6.55, 6.74**: see D5). Mean natural rate 5.28.
- PTI 8.10 [7.09, 9.47]. DTI 191 [166, 209]. Vacancy 3.33 [2.58, 4.31]. RTI 27.4.
- Dwelling price growth ranges over [−10.7, +15.4]% y/y. There were 26 bubble or bust flags.
- Banking crises 1,0,0,0,0. Maximum FSI 70.1.

### Stress cases
5 seeds each. The housing circuit breaker (±8% a quarter) binds 0 times in every case except a fixed 0.1% cash rate.

| case | policymaker | commonwealth |
|---|---|---|
| fiscal contraction −5% | passes; debt/GDP hits the −126…−128% floor (D6) | passes (u mean up to 7.2) |
| cash 0.1% fixed | passes bounds; recurrent boom/debt-deflation cycles, PTI 1.8–16.1, CPI −7.9…18.5, u up to 16.3; circuit breaker binds 46–63 quarters per run; 1–3 crises per run | same pattern, u up to 21.2 |
| nom 700 | passes; vacancy min 0.8 | passes |
| nom −50 | passes; PTI 4.9–9.4, vacancy mean ≈6 | passes |
| commodity collapse, GFC, energy crisis, productivity, housing collapse (PTI min 6.1) | pass | pass |
| income tax 45% | passes; debt at floor (D6) | passes (one seed PTI 3.75, DTI 79) |
| **fiscal expansion +6%** | **fails (todo D1): NaN from quarter ≈260** | **fails (D1)** |
| **cash 12% fixed** | **fails (todo D1): NaN from quarter ≈282** | **fails (D1)** |

## 4. Housing levers and banking frequency

### Lever responses
Policymaker, deterministic, change staged after 8 quarters. The table shows the % change in the nominal
dwelling price index against an untouched branch at +4, +8, +20 and +40 quarters. The baseline branch keeps
the autonomous RBA. "cash 3.25 fixed" is the like-for-like reference for the cash rows.

| lever | +4q | +8q | +20q | +40q |
|---|---|---|---|---|
| cash 4.5% fixed | −5.2 | −12.1 | −29.8 | −25.3 |
| cash 3.25% fixed | +1.3 | +3.4 | +4.5 | +0.3 |
| cash 2.5% fixed | +5.6 | +15.6 | +46.7 | +9.9 (supply overshoot) |
| serviceability buffer 5 | −2.7 | −3.4 | −7.6 | −6.3 |
| no negative gearing | −1.2 | −2.3 | −3.8 | −2.4 |
| FHB grant $20k | +0.7 | +1.4 | −0.9 | −1.3 |
| planning reform 1 | 0.0 | +0.2 | −2.7 | −5.9 |
| nom 500 (vs 260) | +0.2 | −1.2 | −0.1 | +4.4 (vacancy 2.37 vs 3.3) |
| nom 50 | +0.6 | +2.8 | +0.7 | −2.7 |
| land tax 1% | −3.0 | −4.7 | −15.1 | −11.7 |

The tests assert the direction at the horizon where the mechanism operates:
- cash rate and buffer at 12 quarters
- FHB at 8 quarters
- planning and migration at 40 quarters, through supply and vacancy

Lower migration raises prices for the first 8 quarters (builders react to slower household growth). Higher
migration depresses them slightly at first. This early effect runs opposite to the conventional direction.

### Banking crises
Counted per 10 seeds × 100 years. "Mean max" is the mean over seeds of the highest FSI reached.

| | baseline | deregulation +1 | deregulation +1 and 0.1% cash |
|---|---|---|---|
| policymaker | 0 (mean max FSI 45) | 5 (67) | 34 (100) |
| commonwealth | 1 (42) | 3 (59) | 16 (100) |

Over 30 seeds the rates per century are:

| | baseline | deregulation | 0.1% cash |
|---|---|---|---|
| policymaker | 0.00 | 0.37 | 2.33 |
| commonwealth | 0.03 | 0.20 | 1.57 |

A scripted GFC (mag 1.3) on an undistorted baseline does not on its own cause a domestic crisis in 30
policymaker seeds. The FSI peaks at about 50–67.

## 5. Known defects (outside QA-owned files)

### Integrator fixes (applied after QA's report)

- D1: the exchange-rate debt term now saturates (`−0.15·tanh(max(0, debt/GDP − 80)/250)`); `srasPrice`
  has a smooth exponential tail below −50% so the price level stays positive; above 250% of GDP the
  Commonwealth restructures its debt (45% haircut, recorded as `debtWriteOff`, credibility falls, a
  major news item is raised). The +6% fiscal expansion and 12% cash-rate stress cases now pass.
- D2: `pendingNote` is serialised and restored.
- D4: calibrated "other federal outlays" (`cal.fedOther`, paid to households, computed from the default
  policy) bring the structural baseline primary balance to about +0.1% of GDP. Deterministic baseline
  debt now drifts from 36% to about 27% of GDP over 100 years; stochastic runs (seeds 1–6, no fiscal
  action at all) end between 56% and 125%. The test band is −20…150%. Mission budget objectives were
  shifted by one percentage point to match the new baseline; mission tests pass.
- D5: hysteresis now decays at 4% a quarter instead of 1%.
- D6: the debt floor was removed.
- Default random-event frequency lowered from 0.6 to 0.4: with 0.6 the event library's negative skew held
  the average output gap near −1.15% (sd 1.8) and drove persistent deficits. At 0.4 it is about −0.8%.
  This residual negative mean gap is a known limitation (negatively skewed shocks plus a convex
  Phillips curve).

### QA's original findings

- **D1 (model.js): unbounded public debt ends in NaN.** Reproduce with
  `new Simulation({profile:'policymaker', seed:1, policy:{purchasesAdj:0.06}}).run(260)`, or
  `{rbaMode:'player', cashRate:12}` run for 282 quarters.
  - Debt/GDP grows past 5,000%. The bond yield is capped at 30%, and there is no fiscal reaction.
  - The FX term `−0.0006·max(0, debtGDP−80)` depreciates the AUD without limit, which drives
    hyperinflation.
  - `srasPrice = Pe·(1+(gap+cost)/400)` then goes negative, so P < 0 and the result is NaN.
  - Fix 1: `srasPrice = Pe·exp((inflGap+cost)/400)`.
  - Fix 2: saturate the FX term, for example `−0.15·tanh(max(0, debtGDP−80)/250)`.
  - On a scratch copy, these two changes remove the NaN and the hyperinflation. Debt still explodes
    (about 10^10% of GDP by year 100), so a fiscal reaction or sovereign-default mechanism is also needed.
- **D2 (sim.js): staged-policy note lost on save/load.** `serialize()` omits `pendingNote`, so the note on
  a staged-but-unapplied policy is lost. Add it to `serialize()` and restore it in `deserialize()`.
- **D3: fixed by the integrator.** `ind.fsi` is now 0 with finance off.
- **D4 (model.js calibration): baseline primary surplus.** The quarter-0 primary surplus is 1.26–1.28% of
  GDP in every profile. The debt-stabilising level is about −0.3%. As a result federal debt goes negative:
  to −41…+36% of GDP on stochastic baselines, and to −105% deterministic by year 100.
  - Suggested fix: calibrate about 1.5% of potential GDP of extra federal outlays, or lower `otherTax`, so
    the baseline primary balance is near debt-stabilising.
- **D5 (model.js): hysteresis lifts unemployment.** `uStarHyst` only ratchets up (`+0.03·max(0, u−u*−1)`)
  and decays at 1% a quarter. Commonwealth mean unemployment in seeds 4–5 reaches 6.55 and 6.74.
  - With hysteresis off, those seeds give 5.61 and 5.70.
  - Even without hysteresis, mean u runs about 0.6pp above u*, because the Phillips curve is asymmetric.
  - Suggested fix: decay hysteresis faster, or make it symmetric.
- **D6 (model.js finalize): debt floor breaks stock-flow consistency.**
  `s.debt = Math.max(-5*nomGDP, …)` silently breaks debt_t = debt_{t−1} − balance_t from t=112 with
  purchasesAdj −0.05. Remove the floor.
- **D7: test command fixed by the integrator.** The original `node --test tests/` fails on Node 22. Note
  that a bare `node --test` also discovers `tools/browser-test.mjs`.
- **Behaviour, not tested as a defect: fixed nominal rates.** A cash rate fixed at 0.1% for a century gives
  recurrent boom/bust cycles. Expected inflation lowers the user cost, and there is no monetary anchor.
  During these cycles banks sit at the 1%-of-RWA capital floor for long periods, because no recapitalisation
  mechanism exists.
- **Observation: dwelling investment.** The deterministic dwelling-investment share falls from 5.1% to 1.3%
  of GDP over 100 years. Population growth slows from 1.5% to 0.3% a year under fixed NOM 260k.

## 6. Not tested here
- Browser and UI behaviour.
- The regions/industries extension (`tests/ext.test.mjs`, Systems agent).
- Missions (`tests/missions.test.mjs`).
- Explanation text versus outcomes.

## 0.2.0 artistic overhaul (2026-11-27)

- `npm test`: 147 of 147 pass (adds `tests/living.test.mjs`: living-map signals are finite,
  in range, deterministic, do not mutate the simulation, and move in the right direction for export
  booms, shipping disruption, drought and recession).
- `npm run test:browser`: 12 of 12 pass. The Laboratory, Lecturer Studio, Practice Room and
  Encyclopaedia are now reached through the Academy & Archives submenu (`menuGo` helper).
- `tools/e2e/command.cjs`, `teaching.cjs`, `mobile.cjs`: complete with no console errors.
- `tools/e2e/phonemap.cjs`: the living map on four phones (portrait and landscape): tapping a medallion opens its docked card, two-finger pinch zooms, one-finger drag pans, no horizontal scroll, no console errors. Prints PASS.
- Visual checks at 1280×720, 1280×800, 1366×768, 1440×900 and 1920×1080; reduced motion; the lean
  build with artwork missing (menu and map fall back; the map offers a sector list).
- `node tools/dev/living-preview.mjs --shots DIR` renders the living map in isolation.

## 0.3.2 Foundations readiness and art sample (2026-11-28)

- `tests/foundations.test.mjs` (13): staged-diff detection of every laboratory condition, story
  selection for laboratory shocks and profile-gated chains, prediction answers per institution
  (APRA, fiscal, monetary, supply-side, mixed), the how-it-works guide against each lag preset and
  every mission, and Foundations wording.
- `tests/art.test.mjs` (7): the houses manifest record against ART_PACK_02 5.1, stage-to-cell
  mapping, anchor placement, and the delivery checks on synthetic sheets (mirrored light, floating
  object, padding leak, stray and missing cells).
- `tools/e2e/foundations-lab.cjs`: a laboratory activity at desktop and phone width (stage, projection,
  export-collapse story, outcome, no prediction round, guides, no horizontal scroll) and Mission 6's
  housing channel. Fails against the 0.3.1 build at the first laboratory check. Also plays the
  export-boom and the four confidence stories at phone width and checks no story label is cut off.
- `tools/e2e/lessons.cjs`: every guided lesson to the end at 390x844 (diagram on screen, step button
  in reach, advance steps wait for the tap, prediction steps hide the shift until answered,
  laboratory changes named as hypothetical, no errors or horizontal scroll).
- `tools/e2e/art-sample.cjs` (after `node tools/art/build-harness.mjs`): delivery checks of the houses
  sheets (`SAMPLE_DIR=dir` for a real delivery), anchor markers through the real renderer at 63
  stage × variant × scale draws, and calibration crops at phone width.

