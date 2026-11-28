# Game design

## One product, three levels

| | Foundations | Policymaker | Commonwealth |
|---|---|---|---|
| Player | First-year student | Treasurer, RBA Governor or Prime Minister | Same, with the full political economy |
| Instruments | Spending, income tax, transfers, cash rate, supply-side programmes, APRA buffer (per mission) | Budget by category, tax system, RBA settings, housing/APRA, trade, migration, structural reform | Everything, plus bills through the Senate |
| Economy | Controlled: RBA moves only when the student moves it; fixed exchange rate; no noise or random events | Autonomous RBA (unless you are the Governor), floating AUD, housing, simple banking, demography, random events | Adds states, industries, household distribution, full banking, politics, hysteresis |
| Look | Bright parchment, instructional, animated | Dark navy and gold "Treasury operations centre" | Same, with map, advisers, politics |

Complexity switches whole subsystems through `PROFILES` in `src/engine/params.js`; it does not merely
hide them.

## Core loop

Observe → diagnose → examine statistics → consult advisers → formulate policy → stage it →
(Foundations: predict) → advance time → observe consequences → investigate why → revise.

Staged policies show a before/after diff and can be undone until time advances. In Foundations the
AD–AS diagram previews the staged change exactly; in Policymaker/Commonwealth forecasts are fan
charts that know only shocks already under way.

## Foundations screen

Top bar with simulated date, quarter count, explanation level and a Diagrams shortcut. The page reads
in the order event → human consequences → policy decision → simulated outcome → explanation → graph:
I a dispatch (briefing lead, latest news, condition stamp); II human consequences, each translated
strictly from simulated indicators (unemployed people per 100 and in total, what a $100 basket costs a
year later, whether pay keeps up with prices, repayments on an illustrative $600,000 loan, output against
capacity) with the statistic and its benchmark beneath; III the Federal Government fiscal panel and the
visually distinct RBA panel (cash rate versus mortgage rate), optional APRA and laboratory panels (the
laboratory is labelled "hypothetical conditions, not policy instruments"); IV the simulated outcome (a
model projection while a change is staged, then the effect against no change and a since-last-quarter
ledger); V the explanation at the chosen level, with the transmission chain; VI the economics: AD–AS
and the other diagrams used by the mission (business cycle, Phillips curve, Keynesian cross, price level
basket, unemployment types, exchange rate, housing) and all indicators. The diagrams open as soon as a
change is staged or time advances (or always, by a per-device preference); lecturer activities
(`custom`, embedded) and missions with `requireDiagrams` keep them open and directly after the
consequences. A right rail holds the decision record and time controls (advance one quarter, four
quarters, play/pause, reset, replay), adviser hints and objectives.

## Policymaker/Commonwealth screen

Top-bar indicators, condition badge, time controls with auto-pause on major news, save/menu. A
department rail: Overview (situation report, fan charts), Treasury (budget builder, tax system,
budget statement), Reserve Bank, Housing & APRA, Trade & AUD, Population, Structural reform,
Statistics (every indicator, charts, CSV), Advisers (13 fictional economists from different
traditions who disagree for principled reasons), Map (states with overlays), Industries, Households
(Lorenz curve, Gini, poverty, groups), Politics (approval, interest groups, elections, Senate,
bills), Strategy (economic philosophy challenges scored by each tradition's own criteria), Records,
Theory lab (parameter changes made explicit), Timelines (branch the game, apply an alternative,
compare under identical shocks).

## Historical scenarios

Six stylised episodes (1974, 1990, 2008, 2011, 2020, 2022) with era-appropriate institutions (for
example a fixed dollar and government-set rates in 1974). Starting values are round approximations
labelled "stylised, not official data"; shocks come from the event library.

## Saves and reproducibility

Every game has a seed. Exogenous shocks are a pure function of seed, stream and quarter, so a
replay or a branch with a different policy faces identical shocks. Saves are JSON (localStorage plus
file download); student results and lecturer activities are separate JSON formats.

## Accessibility

Text scaling, high contrast, reduced motion (also respects the system setting), keyboard operation
(Space advances in Foundations; N, Y, P and ? in the command screen), focus-trapped modals, labelled
controls and diagrams with text descriptions, explanation level independent of game level, and
glossary popovers on key terms.
