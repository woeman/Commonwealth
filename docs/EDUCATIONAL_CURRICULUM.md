# Educational curriculum (Foundations)

Foundations is designed for first-year university macroeconomics in Australia. It assumes no prior
economics and no experience with strategy games. Every activity separates **economic performance**
(what happened to the simulated economy) from **economic understanding** (what the student showed
they know through predictions, explanations and practice questions).

## Modules and content

| Module | Title | Guided lesson | Missions |
|---|---|---|---|
| 1 | Introduction to the Macroeconomy | A tour of the macroeconomy | |
| 2 | Aggregate Demand | Build aggregate demand (hypothetical components in the laboratory panel) | |
| 3 | Aggregate Supply | The aggregate supply lab | |
| 4 | Fiscal Policy | | 1a Escape the Recession (fiscal only) |
| 5 | Monetary Policy | | 1b Escape the Recession (cash rate only), 1c (both) |
| 6 | Inflation | Inflation versus the price level | 2 The Inflation Crisis |
| 7 | Unemployment and the Business Cycle | Types of unemployment | 9 The Soft Landing |
| 8 | Policy Trade-offs | | 3 The Stagflation Dilemma, 6 The Housing Boom, 7 The Policy Conflict |
| 9 | Supply-Side Policy | | 5 The Productivity Revolution |
| 10 | The Open Economy | | 4 The Commodity Collapse |
| 11 | Independent Economic Management | | 8 Maintain Economic Stability, 10 The Economic Mandate, challenges: The Zero Lower Bound, The Sudden Stop |

Each mission is calibrated against the real engine in `tests/missions.test.mjs`. The tests check
that quarter 0 matches the briefing, that doing nothing fails at least one objective, that a
textbook reference path meets every objective using only the allowed instruments, and that the
Stagflation Dilemma cannot be solved with a single instrument.

## Learning loop in every mission

1. **Briefing** at the chosen explanation level (plain English, first-year, advanced).
2. **Diagnose** with three headline indicators, the condition badge and an AD–AS diagram of the
   current equilibrium (recessionary or inflationary gap relative to LRAS).
3. **Stage a policy.** The diagram immediately previews next quarter with and without the policy
   (AD₁ dashed, AD₂ solid, E₁ and E₂, shift arrows). This preview is the model's exact outcome.
4. **Predict** before implementing: institution, direction, which curve shifts, and the effects on
   consumption, investment, real GDP, cyclical unemployment and the price level. Correct answers
   come from the model's own comparative static for that quarter; where the first-round effect is
   genuinely ambiguous the conventional textbook answer is also accepted. Wrong answers trigger
   targeted misconception feedback (for example, choosing "SRAS shifts right" for a cash-rate cut).
5. **Transmission** chain animates step by step, showing the model's first-quarter change in each
   variable.
6. **Observe** over several quarters, including lags in advanced missions.
7. **Report card**: performance scores (inflation stability, growth, unemployment, volatility,
   fiscal sustainability, objectives) shown separately from prediction accuracy by concept,
   misconceptions and revision topics; a timeline with policy markers; reflection questions
   generated from what actually happened; export to JSON (for the lecturer), CSV or print.

## Misconceptions targeted

- One price rising is not inflation; falling inflation does not mean falling prices.
- The RBA sets the cash rate, not mortgage rates; banks set lending rates.
- Transfers raise disposable income; they are not government purchases (G).
- Monetary policy works through spending (AD) in the short run, not through SRAS.
- Demand policy changes cyclical unemployment; the natural rate changes through supply-side forces.
- Tax cuts have a smaller first-round effect than equal purchases because some income is saved.
- Supply-side programmes raise AD first and LRAS only over years.

## Practice and assessment tools

- Question bank: 115 questions across all 11 modules and nine formats (multiple choice, true/false,
  matching, sequencing, terminology, scenarios, misconceptions, short answer with self-assessment
  against a model answer and rubric, and policy choice). Short answers are never keyword-graded.
- Diagram construction practice, prediction drills and adaptive practice weighted to weak concepts
  (Practice Room).
- Lecturer Studio presets for 15 classic lessons, including a controlled experiment with groups
  A (fiscal), B (monetary), C (both), D (no intervention) on an identical seed.

## Language support

Plain-English definitions use short sentences for students with English as an additional language.
Term translations for core vocabulary in Chinese, Vietnamese, Hindi, Japanese, Korean, Indonesian,
Nepali, Bengali, Punjabi and Arabic are **machine drafts that need verification by a fluent speaker**
and are flagged as such in the game.
