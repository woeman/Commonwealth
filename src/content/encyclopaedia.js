// In-game encyclopaedia.
//
// Body format (markdown-light): paragraphs separated by blank lines, **bold**,
// simple '- ' lists, and $$ ... $$ for displayed equations written in plain text.
//
// The 'Model' articles describe the equations actually used in src/engine/model.js
// (and housing.js / finance.js). Coefficient values quoted here are the defaults
// in src/engine/params.js; lecturers can change several of them in the lab.

export const SECTIONS = ['Concepts', 'Institutions', 'Model', 'Assumptions', 'Limitations'];

export const ENCYCLOPAEDIA = [
  // =====================================================================
  // Concepts
  // =====================================================================
  {
    id: 'ad-as-framework', title: 'The AD–AS framework', section: 'Concepts',
    body: `The aggregate demand–aggregate supply (AD–AS) model is the main diagram in Foundations mode. The **price level** is on the vertical axis and **real GDP** is on the horizontal axis.

- **AD** slopes down: at a higher price level, real wealth and competitiveness fall, so less output is demanded.
- **SRAS** slopes up: in the short run, wages and some prices are sticky, so firms supply more when the price level rises relative to their costs.
- **LRAS** is vertical at **potential output**: in the long run, output depends on labour, capital, skills and technology, not on the price level.

Short-run equilibrium is where AD crosses SRAS. Long-run equilibrium also lies on LRAS.

A simple diagnostic rule: **demand shocks** move output and prices in the **same** direction; **supply shocks** move them in **opposite** directions. Policy that works through spending (fiscal policy, the cash rate) shifts AD. Changes in costs, expectations and productivity shift SRAS or LRAS.

In this game the diagram is not a cartoon: the curves are drawn from the same equations that produce the simulated outcome, so the intersection you see is the quarter's result.`,
  },
  {
    id: 'fiscal-vs-monetary', title: 'Fiscal policy and monetary policy', section: 'Concepts',
    body: `**Fiscal policy** is the Federal Government's use of spending and taxation. It is set through the Budget and legislated by Parliament. It includes:

- **Government purchases (G)**, which enter aggregate demand directly
- **Transfer payments** such as JobSeeker and the Age Pension, which raise disposable income but are not part of G
- **Taxes**, which reduce disposable income and profits

**Monetary policy** is set by the Reserve Bank of Australia, mainly through the **cash rate target**. The RBA does not set mortgage or business loan rates directly; banks set those, and they tend to follow the cash rate.

Both mainly work through aggregate demand in the short run. They differ in speed and in who decides: the RBA can change the cash rate at any meeting, while fiscal measures often need a Budget, legislation and project planning (a longer implementation lag). Once in place, government purchases can affect demand quickly, whereas the cash rate's full effect takes a year or more.

The **policy mix** matters. When both push in the same direction, their effects add up; when they conflict, one partly offsets the other.`,
  },
  {
    id: 'inflation-explained', title: 'Inflation, the price level and purchasing power', section: 'Concepts',
    body: `The **price level** is an index of the average level of prices (100 at the start of each scenario). **Inflation** is its rate of change, usually measured over a year.

- If the price level goes from 100 to 103, inflation is 3%.
- If inflation then falls to 2%, the price level goes from 103 to about 105.1. Prices are still rising. This is **disinflation**.
- Only when inflation is negative does the price level fall. This is **deflation**.

One price rising sharply (for example bananas after a cyclone) is a change in a relative price, not inflation by itself. Inflation is a rise in the general price level across the whole basket.

**Purchasing power** is what a given amount of money can buy. If wages grow 3% and prices grow 5%, real wages fall by about 2%.

**Demand-pull inflation** comes from AD growing faster than capacity (output rises with prices). **Cost-push inflation** comes from higher costs shifting SRAS left (output falls while prices rise). **Inflation expectations** feed into wages and prices and can make inflation persistent.`,
  },
  {
    id: 'unemployment-explained', title: 'Types of unemployment', section: 'Concepts',
    body: `A person is **unemployed** if they have no work, are available, and are actively looking. The unemployment rate is the unemployed as a share of the labour force.

- **Frictional unemployment**: time spent searching between jobs. Some always exists.
- **Structural unemployment**: a mismatch between workers' skills or locations and the jobs available.
- **Cyclical unemployment**: unemployment caused by weak aggregate demand.

The **natural rate of unemployment** is frictional plus structural unemployment. It is the rate consistent with stable inflation when output is at potential.

**Demand-side policies** (fiscal stimulus, cash rate cuts) mainly reduce cyclical unemployment. Pushing unemployment below the natural rate with demand tends to raise inflation. **Supply-side policies** such as training, relocation support and better job matching are needed to reduce structural unemployment.

In this game, frictional unemployment is set at 1.5% and the natural rate starts at 4.5% in most scenarios. These are illustrative values, not official estimates.`,
  },
  {
    id: 'schools-of-thought', title: 'Schools of economic thought: an overview', section: 'Concepts',
    body: `Economists agree on much of the accounting and many short-run mechanisms, but they disagree about how quickly markets adjust, how powerful policy is, and what policymakers should try to do. A brief, simplified map:

- **Classical economics**: markets, including the labour market, tend to clear through flexible prices and wages. Output is determined by supply; money mainly affects prices.
- **Keynesian economics**: prices and wages adjust slowly, so shortfalls in aggregate demand can cause prolonged unemployment. Fiscal policy can stabilise demand, and the multiplier can be significant in a slump.
- **Monetarism**: emphasises the role of money in inflation, long and variable policy lags, and the case for stable rules over discretion.
- **New Classical and real business cycle approaches**: rational expectations make systematic policy less effective; fluctuations can reflect responses to real shocks such as productivity changes.
- **New Keynesian economics**: combines rational expectations and microeconomic foundations with sticky prices. It underpins modern inflation-targeting central banks and is close to the framework used in this game.
- **Post-Keynesian economics and Modern Monetary Theory (MMT)**: emphasise fundamental uncertainty, demand-led growth and, in MMT's case, that a currency-issuing government's main constraint is inflation rather than financing.
- **Austrian economics**: stresses the role of credit expansions in creating unsustainable booms and is sceptical of active stabilisation policy.
- **Supply-side economics**: emphasises incentives, taxes and regulation as drivers of productive capacity.

The game's advisers represent these perspectives as caricatures for teaching. Real economists rarely fit neatly into one box, and many ideas from each school are now part of mainstream thinking.`,
  },
  {
    id: 'demand-vs-supply-policy', title: 'Demand management versus supply-side policy', section: 'Concepts',
    body: `**Demand management** uses fiscal and monetary policy to shift aggregate demand. It is the main tool for stabilising the business cycle: reducing cyclical unemployment in downturns and restraining inflation in booms. Its effects on output are mainly short-run.

**Supply-side policy** aims to raise productive capacity: investment in skills (human capital), public infrastructure, research and development, and reforms to taxes, regulation and markets. It shifts LRAS to the right and is the main source of lasting growth in living standards. Its effects build up over years.

Two points are easy to miss:

- Government-funded supply-side programmes are also government purchases, so they **add to AD in the short run**, before their capacity benefits arrive.
- Supply-side policy is **not a quick fix for a recession**. A recession is a shortfall of demand: the capacity is already there and unused.

**Stagflation** shows the limits of demand management. After an adverse supply shock, stimulating demand supports output but raises inflation; tightening lowers inflation but deepens the downturn.`,
  },

  // =====================================================================
  // Institutions
  // =====================================================================
  {
    id: 'inst-federal-treasury', title: 'The Federal Government and Treasury', section: 'Institutions',
    body: `The **Federal (Commonwealth) Government** is responsible for national fiscal policy. Each year the **Treasurer** delivers the **Budget**, which sets out spending, taxation and the expected budget balance. Major tax and spending changes must pass both houses of Parliament.

Responsibilities include personal and company income tax, collection of the GST (which is passed to the states), social security payments such as JobSeeker, the Age Pension and Family Tax Benefit, defence, Medicare, and large grants to the states for hospitals, schools and infrastructure.

**The Treasury** is the government's central economic advisory department. It prepares economic forecasts and Budget estimates, advises on tax and fiscal policy, and publishes long-run projections in the Intergenerational Report. Treasury does **not** set interest rates.

In this game, Foundations players control government purchases, the average income tax rate, transfer payments and supply-side programmes. Policymaker and Commonwealth modes add detailed spending categories, tax brackets and other instruments.`,
  },
  {
    id: 'inst-rba', title: 'The Reserve Bank of Australia', section: 'Institutions',
    body: `The **Reserve Bank of Australia (RBA)** is Australia's central bank. It is operationally independent of the government in setting monetary policy. Its monetary policy objectives are **price stability** and **full employment**, for the economic prosperity and welfare of Australians.

**Main responsibilities:**

- Setting the **cash rate target**, the interest rate on overnight loans between banks. Monetary policy decisions are made by the RBA's **Monetary Policy Board**.
- Keeping CPI inflation within the **2–3% target**, aiming for the 2.5% midpoint, over time.
- Overseeing the payments system and issuing Australia's banknotes.
- Contributing to financial stability, together with APRA, Treasury and ASIC through the Council of Financial Regulators.

**What the RBA does not do:** it does not set mortgage rates or other commercial interest rates (banks set these), it does not set the Budget, and it does not mechanically control the entire money supply.

In Foundations mode the RBA changes the cash rate only when the student does. In Policymaker and Commonwealth modes, an autonomous RBA follows the forecast-based rule described in the article "The monetary policy rule".`,
  },
  {
    id: 'inst-apra', title: 'APRA: the prudential regulator', section: 'Institutions',
    body: `The **Australian Prudential Regulation Authority (APRA)** supervises banks and other authorised deposit-taking institutions, general and life insurers, private health insurers and most superannuation funds. Its purpose is to ensure these institutions can meet their promises to depositors, policyholders and fund members.

**Main tools:**

- **Capital requirements**: banks must hold enough capital to absorb losses.
- **Liquidity requirements**: banks must be able to meet short-term outflows.
- **Lending standards**, including the **serviceability buffer**: banks must check that new borrowers could still repay if interest rates were higher than the actual loan rate (3 percentage points higher at the time of writing).

These are called **macroprudential** tools when used to manage risks to the financial system as a whole, for example by slowing risky lending during a housing boom.

APRA does **not** set interest rates. In the game, raising the serviceability buffer tightens credit conditions and dampens housing credit and prices without changing the cash rate.`,
  },
  {
    id: 'inst-fwc', title: 'The Fair Work Commission', section: 'Institutions',
    body: `The **Fair Work Commission** is Australia's national workplace relations tribunal. Through its **Annual Wage Review** it sets the national minimum wage and minimum wages in modern awards, which cover a substantial share of employees, particularly in hospitality, retail and care sectors. It also approves enterprise agreements and deals with unfair dismissal claims and industrial disputes.

Its decisions affect labour costs for businesses and incomes for low-paid workers. In macroeconomic terms, a large rise in minimum wages relative to productivity raises costs (an SRAS effect) and raises the incomes of low-paid households (an AD effect). The overall effect on employment is debated and depends on the size of the change.

In Commonwealth mode the minimum wage is a policy instrument with both cost and natural-rate effects.`,
  },
  {
    id: 'inst-accc', title: 'The ACCC: competition and consumers', section: 'Institutions',
    body: `The **Australian Competition and Consumer Commission (ACCC)** enforces the Competition and Consumer Act. It acts against cartels and misuse of market power, reviews mergers that could substantially lessen competition, and enforces consumer protection law.

Competition policy is a supply-side issue: more competitive markets tend to have lower prices relative to costs, more innovation and higher productivity. The ACCC has also conducted public inquiries into sectors such as electricity, supermarkets and digital platforms.

The ACCC does not control prices across the economy and is not responsible for inflation, which is the RBA's job. In the game, competition reforms appear among structural reforms that raise productivity gradually.`,
  },
  {
    id: 'inst-states', title: 'State and territory governments', section: 'Institutions',
    body: `Australia has a federal system. The six states and two territories deliver most **public hospitals, school education, policing, public transport and many roads**. Their spending on these services is a large part of government purchases in the national accounts.

States raise their own taxes, including **payroll tax, stamp duty on property transfers and land tax**, but rely heavily on Commonwealth funding. All **GST** revenue is distributed to the states and territories, with the Commonwealth Grants Commission recommending how it is shared (horizontal fiscal equalisation). There is a **vertical fiscal imbalance**: the Commonwealth collects more revenue than it spends directly, and the states spend more than they collect.

In this game, state purchases are part of G and are held at baseline in Foundations mode; GST is credited to state budgets. Commonwealth mode adds eight regional economies whose output is reconciled to national totals.`,
  },
  {
    id: 'inst-pc', title: 'The Productivity Commission', section: 'Institutions',
    body: `The **Productivity Commission** is the Australian Government's independent research and advisory body on economic, social and environmental issues affecting the welfare of Australians. It conducts public inquiries at the government's request, produces regular reports on productivity performance, and publishes the annual Report on Government Services.

It has no power to make policy; its influence comes from analysis and public inquiry. Its work is especially relevant to **supply-side policy**: regulation, competition, infrastructure, education and training, and the long-run drivers of productivity growth.

In the game, the Productivity Commission perspective appears in adviser commentary on structural reform.`,
  },
  {
    id: 'inst-abs', title: 'The Australian Bureau of Statistics', section: 'Institutions',
    body: `The **Australian Bureau of Statistics (ABS)** is the national statistical agency. It publishes the national accounts (GDP), the Consumer Price Index, the Labour Force Survey (unemployment), the Wage Price Index, balance of payments data and the Census.

Data are released with a delay and are often revised. This is one source of the **recognition lag**: policymakers see the economy through data that are already months old. In Policymaker and Commonwealth modes, the autonomous RBA works with an imperfect estimate of the output gap to reflect this.`,
  },

  // =====================================================================
  // Model
  // =====================================================================
  {
    id: 'model-hierarchy', title: 'How the model is built: the accounting hierarchy', section: 'Model',
    body: `Every quarter the engine works through four layers, in order:

- **1. Accounting identities.** Output equals expenditure, and stocks (debt, capital, housing) update from flows. These always hold exactly.
$$ Y = C + I + G + (X − M) $$
- **2. The predetermined block.** Things fixed before the quarter's markets clear: productive capacity, inflation expectations, interest rates and the exchange rate, investment, and government purchases (with implementation lags).
- **3. Market clearing.** Real GDP and the price level are found where **aggregate demand** meets **short-run aggregate supply**.
- **4. Stock updates.** Capital, public debt, housing, bank balance sheets, population and (in Commonwealth mode) regions and politics.

Every indicator in the game is calculated from this simulated state; none is set independently. The accounting residual (Y minus C + I + G + X − M) is shown in the data panel and is always zero to rounding.

Because the AD–AS diagram is drawn from the same functions the engine uses to solve the quarter, the intersection in the diagram **is** the simulated outcome.`,
  },
  {
    id: 'model-ad', title: 'Aggregate demand: a fixed point', section: 'Model',
    body: `For any trial price level P, the engine finds the output level at which planned spending equals output. This is a Keynesian cross solved at each price level; tracing it out across price levels gives the AD curve.

**Consumption** depends on disposable income (current and last quarter's), an autonomous component, confidence, interest rates, housing wealth and real wealth:
$$ C = confidence × rate term × housing term × (N / P)^εW × [ c0·Y* + MPC × (ω·Yd + (1 − ω)·Yd(t−1)) ] $$

**Disposable income** is labour income after tax, plus distributed after-tax profits, plus transfer payments, minus other taxes:
$$ Yd = W(1 − t) + payout × (profits − company tax) + transfers − other taxes $$

Transfers raise Yd, not G. Unemployment benefits rise automatically with unemployment (an automatic stabiliser).

**Imports** are a share of each spending component, adjusted for the real exchange rate q:
$$ M = μ × q^ηM × (mC·C + mI·I + mG·G + mX·X) $$

**Exports** depend on world and commodity demand, Australia's export capacity, and competitiveness:
$$ X = X0 × capacity × foreign demand × q^(−ηX) $$

Investment and government purchases are predetermined for the quarter. The engine iterates Y = C + I + G + X − M until it converges. The default MPC is 0.72 (tagged empirical; Australian estimates vary widely).

**Why AD slopes down:** a higher price level relative to the nominal anchor N reduces real wealth, and a higher domestic price level makes Australian goods less competitive. The elasticity εW (default 1.0) sets how steep the AD curve is.`,
  },
  {
    id: 'model-sras', title: 'Short-run aggregate supply: a kinked, convex Phillips curve', section: 'Model',
    body: `SRAS is written as an expectations-augmented Phillips curve. Firms set the price level relative to the price level they expected, P(e), with a mark-up that rises with the output gap g (in %) and with cost-push shocks:
$$ P = P(e) × [ 1 + (f(g) + cost) / 400 ] $$

The gap function f is **kinked and convex**:
$$ f(g) = 0.25·g   when g < 0 $$
$$ f(g) = 0.5·g + 0.12·g²   when g ≥ 0 $$

Below capacity, inflation responds weakly to slack (wages and prices are reluctant to fall). Above capacity, inflation responds more strongly, and increasingly so as the economy is pushed further. This is why stimulus near full employment is much more inflationary than stimulus in a deep slump.

The **cost** term (in annualised percentage points) collects supply shocks: energy prices, import prices passed through via the exchange rate (pass-through 0.2), GST changes, minimum wage changes and lab cost shocks.

The division by 400 converts annualised percentage points into a quarterly change. The quarter's equilibrium is found by bisection on g where AD(P(g)) equals output.`,
  },
  {
    id: 'model-okun', title: "Unemployment: Okun's law with gradual adjustment", section: 'Model',
    body: `Unemployment is linked to the output gap through Okun's law. The target unemployment rate is the natural rate minus a multiple of the gap:
$$ u(target) = u* − 0.6 × g $$

Actual unemployment moves part of the way towards the target each quarter, because hiring and firing take time:
$$ u = u(t−1) + λu × (u(target) − u(t−1)) $$

The adjustment speed λu depends on the lag setting (1.0 with no lags, 0.7 simple, 0.5 realistic).

**Cyclical unemployment** is shown as u − u*. The **natural rate** u* is split into frictional (1.5%) and structural (the rest). It changes slowly with training programmes, vocational education spending, labour-market reform, the minimum wage and the generosity of unemployment benefits. In Commonwealth mode, long periods of high cyclical unemployment can raise the natural rate permanently (**hysteresis**).`,
  },
  {
    id: 'model-expectations', title: 'Inflation expectations and anchoring', section: 'Model',
    body: `Expected inflation (π(e), annualised) is updated each quarter by two forces:
$$ π(e) = π(e)(t−1) + 0.30 × (π(t−1) − π(e)(t−1)) + anchor × (2.5 − π(e)(t−1)) $$

- The **adaptive** term: when inflation surprises on the upside, people raise their expectations.
- The **anchoring** term: expectations are pulled towards the RBA's 2.5% target midpoint. The default anchor strength is 0.12 per quarter, multiplied by the RBA's **credibility**.

In Policymaker and Commonwealth modes, credibility falls when inflation stays more than 2 points away from target and slowly recovers when it is close. Lower credibility weakens the anchor, so inflation becomes more persistent and costlier to bring down.

Expectations feed the SRAS curve directly: P(e) = P(t−1) × (1 + π(e)/400). They also enter real interest rates, which drive spending.`,
  },
  {
    id: 'model-anchor', title: 'The nominal anchor', section: 'Model',
    body: `A model with sticky prices needs something to pin down the level of prices in the long run. In this game that role is played by a **nominal anchor**, N: the level of nominal spending and wealth that households regard as normal. It grows each quarter at the inflation target, plus a drift when expectations move away from target:
$$ N = N(t−1) × [ 1 + (2.5 + 0.85 × (π(e) − 2.5)) / 400 ] $$

Consumption depends on (N / P)^εW. If the price level rises faster than N, real wealth and competitiveness fall and demand weakens, which is what makes the AD curve slope down and pulls inflation back towards target over time.

The drift term means that if inflation expectations become unanchored, the anchor itself moves: a sustained loss of credibility allows a permanently higher inflation path. This is the model's version of the idea that a credible inflation target is the economy's nominal anchor.`,
  },
  {
    id: 'model-potential', title: 'Potential output: Cobb–Douglas with human and public capital', section: 'Model',
    body: `Potential output (LRAS) comes from a Cobb–Douglas production function:
$$ Y* = Y0 × (A / A0) × (K / K0)^α × (L / L0)^(1 − α) × (Kg / Kg0)^αG $$

- **A** is total factor productivity. It grows at a trend rate (0.15% a quarter) plus effects from R&D and university spending, and structural reforms raise its level gradually.
- **K** is the private capital stock, built up by business investment and depreciating at 1% a quarter. Capital share α = 0.35 (empirical).
- **L** is effective labour: labour force × (1 − natural rate) × the **human capital** index. Training programmes and education spending raise human capital, with lags of a year or more.
- **Kg** is public capital (infrastructure), built up by public investment and depreciating at 1.15% a quarter. Its output elasticity αG = 0.05 is modest and tagged as a calibration choice. The effectiveness of infrastructure spending depends on governance and falls if spending is ramped up very fast.

All values are indexed to the calibrated baseline (subscript 0). Potential output is about $2.7 trillion a year at the start, broadly the scale of the Australian economy.

Because capital, human capital and public capital accumulate slowly, supply-side policy moves LRAS gradually, while demand policy moves AD quickly.`,
  },
  {
    id: 'model-rates', title: 'Interest rates and monetary transmission with lags', section: 'Model',
    body: `The RBA (or the student) sets the cash rate. Commercial lending rates are set at a margin above it:
$$ mortgage rate = cash rate + 2.6 + stress spread $$
$$ business rate = cash rate + 2.8 + stress spread $$
$$ deposit rate = cash rate − 0.6 $$

The margins are calibrated to stylised Australian spreads. The **stress spread** is zero in normal times; it rises with financial stress (in modes with a banking sector) and with some global financial events.

Spending responds to the **effective real borrowing rate**, which follows the actual real rate gradually:
$$ r(eff) = r(eff)(t−1) + λr × [ (lending rate − π(e)) − r(eff)(t−1) ] $$

The speed λr is 1.0 with no lags, 0.7 with simple lags and 0.3 with realistic lags. This captures loans repricing gradually, fixed-rate terms expiring and spending plans taking time to change.

The effective rate enters consumption and investment relative to a neutral level (neutral real cash rate 1.0% plus the margin):
$$ consumption rate term = 1 − 0.8 × (r(eff) − neutral) / 100 $$
$$ investment target ∝ 1 − 3.0 × (r(eff) − neutral) / 100 $$

Investment also responds to last quarter's output gap (an accelerator) and adjusts partially each quarter. Further channels operate in fuller modes: housing prices and construction, credit conditions, and the exchange rate.`,
  },
  {
    id: 'model-rule', title: 'The monetary policy rule', section: 'Model',
    body: `When the RBA is autonomous (Policymaker and Commonwealth modes), it follows a forecast-based **Taylor-type rule** with interest-rate smoothing:
$$ target = 3.5 + 1.5 × (π(forecast) − 2.5) + 0.5 × gap(estimate) $$
$$ cash rate = 0.75 × cash rate(t−1) + 0.25 × target $$

- 3.5% is the neutral nominal cash rate: a 1.0% neutral real rate plus the 2.5% target.
- The inflation forecast blends current annual inflation with expected inflation and the pressure implied by the output gap.
- The RBA sees only an **estimate** of the output gap, with persistent errors, reflecting real-world uncertainty about potential output.
- The coefficient on inflation exceeds 1 (the Taylor principle), so real rates rise when inflation rises.
- Decisions are rounded to 25 basis point steps, and the cash rate cannot fall below 0.10% (an effective lower bound).
- When financial stress is high, the rule eases further.

Alternative regimes (nominal GDP level targeting, money growth rules, a fixed exchange rate) are available in Commonwealth mode for experiments. The rule is an illustrative description of inflation-targeting behaviour, not a model of actual RBA decision-making.`,
  },
  {
    id: 'model-fx', title: 'The exchange rate', section: 'Model',
    body: `In Foundations mode the exchange rate is held fixed unless the open-economy module enables it. When the AUD floats, it moves towards a target value that depends on the interest-rate differential and the terms of trade:
$$ ln e(target) = ln 0.66 + 0.03 × differential + 0.6 × ln(terms of trade) − risk terms $$
$$ ln e = 0.5 × ln e(t−1) + 0.5 × ln e(target) $$

- The **differential** is the Australian cash rate minus world interest rates, relative to its baseline. Each percentage point raises the AUD by about 3% (tagged gameplay).
- Higher **terms of trade** (commodity prices relative to import prices) strengthen the AUD, as has typically happened in Australia.
- Financial stress and very high public debt weaken it.

A lower AUD raises import prices in Australian dollars (feeding into SRAS through pass-through) and makes Australian goods more competitive, raising exports and lowering imports through the real exchange rate. This adds an **exchange-rate channel** to monetary transmission and acts as a shock absorber when commodity prices fall.`,
  },
  {
    id: 'model-housing', title: 'Housing: user cost, momentum and construction', section: 'Model',
    body: `Housing is active in Policymaker and Commonwealth modes.

**Fundamental value.** The fundamental dwelling price rises with rents and falls with the **user cost of housing**:
$$ user cost = mortgage rate − expected inflation + 4.6 + tax adjustments $$
$$ fundamental price ∝ rents / user cost × credit conditions^0.6 $$

The 4.6 bundles maintenance, depreciation, transaction costs and a risk premium. Negative gearing, the capital gains tax discount and land tax adjust the user cost.

**Price dynamics.** Actual prices move gradually towards fundamentals but also extrapolate recent growth (momentum):
$$ Δln H = 0.05 × (ln H(fundamental) − ln H) + 0.5 × momentum + trend × (1 − 0.5) $$

The momentum coefficient (0.5, gameplay) allows booms and busts that overshoot fundamentals.

**Rents** grow with inflation and income, and faster when the rental vacancy rate is below 3%. **Construction** responds to the ratio of prices to building costs, with a six-quarter pipeline from start to completion, and is constrained by planning. Dwelling investment is part of I, and housing wealth feeds consumption (the housing term in the consumption function). Household mortgage debt and debt-service ratios feed into the banking system.`,
  },
  {
    id: 'model-banking', title: 'Banks and financial fragility', section: 'Model',
    body: `In fuller modes, a simplified banking sector holds household and business loans, funded by deposits and capital.

- **Arrears** rise with unemployment above 4%, high household debt-service ratios, falling dwelling prices and high business lending rates.
- **Losses** from arrears reduce bank profits and capital. The **capital ratio** is capital relative to risk-weighted assets; APRA's minimum (with buffers) is set at 10.5% in the model.
- **Risk appetite** rises during long calm periods, loosening credit and compressing spreads. This follows Hyman Minsky's idea that stability breeds instability: the calm itself builds the fragility that a later shock exposes.
- **Credit conditions** tighten when risk appetite falls, when capital is short of requirements, or when APRA raises lending standards.
- A **financial stress index** (0–100) combines arrears, capital shortfalls, falling house prices, spreads and rapid credit growth.

Crises are not scripted. They emerge when shocks hit a system that has become fragile. High stress raises lending spreads, tightens credit, weakens the AUD and, in the policy rule, prompts the RBA to ease.`,
  },
  {
    id: 'model-budget', title: 'The government budget, debt and bond yields', section: 'Model',
    body: `The federal budget balance each quarter is revenue minus spending:
$$ balance = income tax + company tax + other taxes + tariffs + other revenue − federal purchases − transfers − interest $$

GST is credited to state budgets. Because revenue depends on incomes and profits, and unemployment benefits depend on unemployment, the budget responds automatically to the cycle (**automatic stabilisers**).

Debt accumulates from deficits:
$$ debt = debt(t−1) − balance $$

The average interest rate on debt moves gradually towards the 10-year bond yield, so higher yields raise interest costs only as debt is refinanced. The 10-year yield reflects the current and neutral cash rates, a term premium (0.8 points), inflation expectations, and a **risk premium** that rises when debt exceeds 60% of GDP and rises faster above 90%.

The starting gross federal debt ratio (35% of GDP) is a stylised calibration, not a forecast.`,
  },
  {
    id: 'model-supply-programmes', title: 'Supply-side programmes in Foundations', section: 'Model',
    body: `Foundations offers three supply-side programmes, each measured as a share of potential GDP. All three are counted as **government purchases**, so they raise AD while being funded.

- **Infrastructure**: counted as public investment. It adds to the public capital stock Kg, raising potential output through the αG term. The effect builds as the capital stock accumulates.
- **Training**: builds human capital through a pipeline that starts paying off about 18 months later, and lowers the natural rate of unemployment (with diminishing returns to larger programmes).
- **Research**: raises the trend growth rate of total factor productivity, with diminishing returns. Because it affects a growth rate, the payoff is small in any year but compounds.

These programmes let students see the key distinction of Module 9: a quick, temporary demand effect followed by a slow, lasting supply effect.`,
  },

  // =====================================================================
  // Assumptions
  // =====================================================================
  {
    id: 'assume-calibration', title: 'Calibration and parameter sources', section: 'Assumptions',
    body: `The model is calibrated so that its baseline broadly resembles the Australian economy. It is not estimated statistically.

**Baseline shares of GDP** (stylised, broadly in line with the orders of magnitude in ABS national accounts):

- Household consumption about 51%
- Private investment about 19% (of which dwellings about a quarter)
- Government purchases about 27% (consumption 22%, investment 5%)
- Exports about 25% and imports about 22%

Autonomous constants are chosen so that the baseline reproduces these shares when output is at potential.

**Parameter tags.** Every behavioural coefficient in the parameter table (PARAM_META in the engine) carries a basis tag:

- **empirical**: broadly consistent with published Australian estimates, as an order of magnitude (for example the MPC, the capital share, Okun's coefficient, the Phillips slope below capacity, import price pass-through)
- **calibrated**: chosen so the baseline reproduces stylised Australian ratios (for example import shares, the labour share, the average income tax rate)
- **gameplay**: illustrative assumptions chosen for clarity and playability (for example interest sensitivities, the accelerator, housing momentum, capital mobility)

The parameter panel in the laboratory shows each tag. Where a coefficient is tagged gameplay, treat the size of the effect as illustrative: the direction is conventional, the magnitude is not a measured fact.

Inflation targets and institutional settings (the RBA's 2–3% target, the 10% GST, APRA's 3 percentage point serviceability buffer) reflect current Australian arrangements.`,
  },
  {
    id: 'assume-lags', title: 'Lag settings', section: 'Assumptions',
    body: `Lecturers and players can choose how quickly policy works. The setting changes several speeds at once:

- **None (controlled experiment)**: the full effect in the first quarter. Useful for isolating a single cause and effect.
- **Simple**: most of the effect within about a year. The Foundations default.
- **Realistic**: monetary policy takes one to two years to have its main effect; government purchases are phased in; unemployment adjusts gradually.

The affected parameters are the weight of current income in consumption, the speed of investment adjustment, the speed at which effective borrowing rates follow lending rates, the speed of unemployment adjustment, and the phasing of government purchases.

With realistic lags, a policy that looks ineffective after one quarter may be working as intended. Players must look ahead, which is the real challenge of macroeconomic policy.`,
  },
  {
    id: 'assume-ceteris-paribus', title: '"Other things being equal" in the game', section: 'Assumptions',
    body: `Textbook predictions are stated **other things being equal** (ceteris paribus): change one thing and hold everything else constant. Real economies never do this, and in the game other things can change too: scheduled events, automatic stabilisers and, in fuller modes, the RBA's own responses and random shocks.

To help, the game offers:

- A **preview** of next quarter with and without your staged policy change. In Foundations, with no random noise, this comparison is exact.
- **Lab conditions** (confidence, export demand, costs, productivity, labour supply) that are clearly labelled as hypothetical conditions, not government instruments.
- Complexity profiles that **switch whole subsystems off** (housing, finance, a floating exchange rate, an autonomous RBA) so a lesson can isolate one mechanism.

When a prediction question says "other things being equal", answer using the conventional mechanism, even though the simulated economy may later be hit by something else.`,
  },
  {
    id: 'assume-profiles', title: 'Complexity profiles', section: 'Assumptions',
    body: `The same engine runs in all modes. Complexity profiles switch subsystems on or off. A disabled subsystem is not merely hidden: its variables are held at baseline so they cannot interfere with a lesson.

- **Foundations**: the student controls the cash rate (the RBA never moves on its own), the exchange rate is fixed unless a lesson enables it, no housing or banking sector, no random events or noise, simple lags.
- **Policymaker**: an autonomous RBA, floating AUD, housing, a simple banking sector, demographics, random events, realistic lags, and supply shocks that also reduce long-run capacity.
- **Commonwealth**: everything, including household heterogeneity, eight regional economies and 19 industries reconciled to national totals, politics and elections, and labour-market hysteresis.`,
  },

  // =====================================================================
  // Limitations
  // =====================================================================
  {
    id: 'limits-honest', title: 'What this model is, and what it is not', section: 'Limitations',
    body: `**COMMONWEALTH is an illustrative teaching model, not a forecasting model.** It is designed to show the causal mechanisms taught in first-year macroeconomics, and some intermediate ones, in a consistent and transparent way. It should not be used to predict the Australian economy or to evaluate real policy proposals.

**Important limitations:**

- **Calibrated, not estimated.** Parameters are tagged empirical, calibrated or gameplay. Many magnitudes, especially those tagged gameplay, were chosen for clarity and playability. The direction of effects follows conventional theory; their size is illustrative.
- **Simplified expectations.** Expectations are partly adaptive and partly anchored to the target. Real expectations are more varied and can shift suddenly.
- **Representative agents.** Except in Commonwealth mode's simple household groups, the model does not capture the full distribution of income, wealth and debt, which matters for how policy works.
- **Stylised financial sector.** The banking module captures a few key feedbacks (arrears, capital, risk appetite) but not the detail of real balance sheets, funding markets or regulation.
- **Simplified open economy.** The exchange rate follows a simple rule. World interest rates, commodity prices and foreign demand are exogenous.
- **Fiscal effects on incentives** (for example effects of tax rates on labour supply and investment) are included only in a limited way.
- **Synthetic history.** The first eight quarters of each scenario are synthetic pre-history, not real data. Dollar values are in stylised real 2026 dollars.
- **Events are illustrative.** Scripted and random events are teaching scenarios, not predictions.
- **Model uncertainty.** Economists disagree about many of these relationships. Other reasonable models would give different magnitudes, and sometimes different conclusions.

No figure produced by the game is an official statistic. For real data, consult the ABS, the RBA and the Treasury.`,
  },
  {
    id: 'limits-lucas', title: 'Why models can mislead: the Lucas critique and other cautions', section: 'Limitations',
    body: `Even good models can mislead when used outside the conditions they were built for.

- **The Lucas critique**: relationships estimated under one policy regime may change when policy changes, because people adjust their expectations and behaviour. The game's anchoring and credibility mechanism captures a small part of this.
- **Structural change**: relationships such as the Phillips curve's slope have changed over time and across countries.
- **Measurement**: potential output, the natural rate and the neutral interest rate cannot be observed directly. Policymakers work with uncertain estimates, as the game's RBA does.
- **Non-linearities and tipping points**: financial crises and hysteresis mean that small changes can sometimes have large effects. The game includes simple versions of these, but real ones are hard to predict.

A useful habit when using any model: ask which assumptions drive a result, and whether a plausible change in those assumptions would change the conclusion. The laboratory's parameter controls let you test exactly this.`,
  },
];

export const ENCYCLOPAEDIA_BY_ID = Object.fromEntries(ENCYCLOPAEDIA.map((a) => [a.id, a]));
