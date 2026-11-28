# The economic model

This document describes the model that actually runs in `src/engine/`. The in-game Encyclopaedia
(Model, Assumptions and Limitations sections, plus the generated Profiles and Parameters tables)
explains the same material for students.

The model is a **quarterly, calibrated, semi-structural macro model** of a stylised Australian
economy. It is built for teaching and play. It is not a forecasting model, it has not been
estimated on Australian data, and its starting values are fictional teaching scenarios rather than
official statistics.

## 1. Design principles

1. **The diagram is the simulation.** The AD–AS diagram is drawn from the same quarterly context
   object (`prepare()` in `model.js`) that the simulation solves. The intersection on screen is the
   simulated equilibrium. `sim.preview()` gives the exact next-quarter comparative static in
   Foundations mode (no noise, no random events), and the engine test checks it equals the realised
   quarter.
2. **Accounting first.** `Y = C + I + G + X − M` holds every quarter (the engine reports
   `accountingResidual`), public debt accumulates from the budget balance, and extension layers
   (states, industries, households) reconcile to national totals.
3. **Complexity is switched, not hidden.** `PROFILES` in `params.js` turns whole subsystems on or
   off. In Foundations the RBA never moves unless the student moves it, the exchange rate is fixed,
   housing and banking are held at baseline, and there is no noise and no random events.
4. **Fair counterfactuals.** Exogenous shocks come from a counter-based random number generator
   (`rng.js`): every draw is a pure function of (seed, stream, quarter, index). Two branches with
   different policies face identical shocks, so differences in outcomes are caused by policy.

## 2. Quarterly sequence

Each `sim.step()`:

1. **Exogenous environment** for quarter t (`exogenous.js`): world demand and inflation, commodity
   and energy prices, confidence, spreads, scripted and random events, noise.
2. **Predetermined block** (`prepare()`): population and labour force, human capital, productivity,
   capital stocks, the natural rate of unemployment, potential output, inflation expectations,
   interest rates (the RBA rule if autonomous), the exchange rate, cost-push impulses, housing,
   investment and government purchases.
3. **Market clearing** (`solve()`): bisection on the output gap for the intersection of AD and SRAS.
4. **Finalisation** (`finalize()`): national accounts, budgets, debt, housing and bank balance
   sheets, the unemployment rate, then indicators, extension layers (regions, households,
   politics) and news detection.

## 3. Core equations

Notation: Y real GDP (quarterly), Y\* potential output, g = 100(Y/Y\* − 1) the output gap,
P the price level, Pe the expected price level.

**Potential output (LRAS)**, Cobb–Douglas with human capital and public capital:

    Y* = Y0 · (A_eff/A0) · (K/K0)^α · (L_eff/L0)^(1−α) · (Kg/Kg0)^αG
    L_eff = LF · (1 − u*/100) · HC

α = 0.35, αG = 0.05. A_eff includes trend TFP growth, research spending, structural reforms
(phased in), supply shocks (only in profiles where `supplyShocksHitLRAS`), and the laboratory's
hypothetical productivity condition.

**Aggregate demand** at a given (Y, P) is `demandAt(c, Y, P)`:

    C  = cMult · (N/P)^εW · [cA·Y* + mpc · (ω·Yd + (1−ω)·Yd_prev)]
    I  = predetermined (partial adjustment to a target that depends on the real borrowing rate,
         confidence, the lagged output gap (accelerator), company tax and credit conditions)
    G  = government purchases share · Y*        (transfers are NOT in G)
    X  = X0 · scale · exportDemand · q^(−ηX)
    M  = μ · q^(ηM) · (mC·C + mI·I + mG·G + mX·X) · (1 − tariff effect)
    Yd = W(1 − t) + payout · after-tax profits + transfers + unemployment benefits − other taxes

`cMult` bundles confidence, the real mortgage-rate term `1 − θC(r_eff − r_neutral)/100` and the
housing-wealth term. q is the real exchange rate, which rises with P (so a higher price level
lowers net exports). N is a nominal anchor that drifts with the inflation target and expectations;
the real-balance/wealth term (N/P)^εW is what makes AD slope downward. The AD curve is the
Keynesian fixed point `Y = C + I + G + X − M` solved at each P (`adOutput`).

**Short-run aggregate supply** is an expectations-augmented Phillips curve with a kinked, convex
slope:

    P = Pe · (1 + (f(g) + cost)/400)
    f(g) = 0.25·g            if g < 0     (prices are sticky downward)
    f(g) = 0.5·g + 0.12·g²   if g ≥ 0     (capacity constraints bite)

`cost` collects energy prices, import-price pass-through, GST/excise/carbon/minimum-wage changes
and the laboratory's production-cost condition.

**Expectations** are adaptive with anchoring to the 2.5% target:

    πe_t = πe_{t−1} + 0.30(π_{t−1} − πe_{t−1}) + 0.12·credibility·(2.5 − πe_{t−1})

**Okun's law**: unemployment moves towards `u* − 0.6·g` at a speed set by the lag preset.

**Interest rates and transmission.** Mortgage rate = cash + 2.6 pp (+ stress spreads); business
rate = cash + 2.8 pp. Effective real rates follow these with a lag (`rateLag`), so monetary policy
builds over several quarters under realistic lags. When the RBA is autonomous it follows a
smoothed Taylor-type rule on a one-year inflation forecast and its own estimate of the output gap,
in 25 bp steps, with an effective lower bound of 0.1%. Alternative regimes: nominal-GDP level
targeting, money-growth targeting and a currency peg.

**Exchange rate** (Policymaker and Commonwealth): the log AUD moves partially towards a target
that rises with the interest differential and the terms of trade, and falls with financial stress
and very high public debt.

**Fiscal**: purchases by category (each with an import share, lag and supply-side effects),
transfers, income tax (average rate or a full bracket schedule over a 24-bin lognormal income
distribution, indexed by default), company tax, GST paid to the states, resource rent, land,
wealth and inheritance taxes, carbon price, excise and tariffs. Debt accumulates from the deficit;
bond yields include a risk premium that rises with debt.

**Housing** (Policymaker and Commonwealth): dwelling prices respond to a user-cost fundamental and
extrapolative momentum; rents respond to vacancy; construction follows a stock-adjustment rule with
a 6-quarter pipeline; household debt follows prices and lending standards.

**Banking**: Minsky-style risk appetite that grows in good times, bank capital, arrears and a
financial stress index; credit conditions feed back into investment and consumption. Banking crises
are endogenous and rare under baseline settings.

**Demography**: five age cohorts, births, deaths and migration by visa category (skilled, family,
student, humanitarian); the labour force follows cohort participation.

## 4. Calibration

`calibrate()` chooses autonomous constants so the baseline reproduces approximate Australian
expenditure shares (C 51%, I 19%, G 27%, X 25%, M 22% of GDP), a labour share near 53%, gross
federal debt near 35% of GDP, and so on. Each scenario then back-solves a demand shift (a
confidence shock decaying with half-life `confHalfLife`) and pre-period expectations so that
quarter 0 shows exactly the scenario's growth, inflation and unemployment. Eight quarters of
pre-history are generated to be consistent with those values and are flagged `synthetic`; charts
shade them.

Parameters are tagged with their basis in `PARAM_META` (empirical, calibrated or gameplay). These
labels mean "chosen near published ranges", "chosen to match proportions" and "chosen for clear,
stable behaviour". None is an official estimate.

## 5. Known limitations

- Not estimated; magnitudes are plausible, not precise. Multipliers depend on the state of the
  economy (larger with a negative output gap) and on parameter choices.
- Expectations are adaptive with anchoring, not rational. Forward guidance and credibility are
  approximations.
- One representative firm sector at the national level; industries and states are allocated from
  national aggregates and reconciled to them, not simulated bottom-up.
- Housing and banking are stylised. The long-run housing ratios were the hardest part to keep
  stationary; see `docs/TESTING.md` for the measured long-run behaviour.
- Political outcomes are a game mechanic, not a model of Australian electoral behaviour.
- All synthetic state, industry and household data approximate ABS proportions and are labelled
  synthetic in the game.
