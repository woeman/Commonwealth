// Question bank for Foundations mode.
//
// Every answer is defensible under conventional first-year assumptions
// ("other things being equal"). Formats:
//   mcq / misconception / scenario / policy / term -> `answer` is the index of the correct option
//   tf       -> `answer` is a boolean
//   match    -> `pairs` [[left, right]] in correct pairing; no `answer`
//   sequence -> `items` in the correct order; no `answer`
//   short    -> `modelAnswer` and `rubric` (marking criteria) for self-assessment or
//               lecturer review; no `answer`. The game never keyword-grades free text.
// `misconceptions` maps a wrong option index to a targeted explanation, so the
// game can tell an ordinary slip from a recognised misconception.

export const CONCEPTS = {
  'gdp-real-nominal': { label: 'GDP, real and nominal', module: 1, revision: 'Real GDP removes price changes; real growth ≈ nominal growth − inflation.' },
  'macro-objectives': { label: 'Macroeconomic objectives', module: 1, revision: 'Growth, price stability and full employment are the goals, and in the short run they can conflict.' },
  'ad-components': { label: 'Components of aggregate demand', module: 2, revision: 'AD = C + I + G + (X − M): classify each purchase by who buys it and whether it is produced here.' },
  'ad-shift': { label: 'Shifts in aggregate demand', module: 2, revision: 'Anything except the price level that changes spending shifts AD; a price-level change moves along it.' },
  'multiplier': { label: 'The multiplier', module: 2, revision: 'Simple multiplier = 1/(1 − MPC); taxes, saving and imports are leakages that make it smaller.' },
  'sras-shift': { label: 'Shifts in short-run aggregate supply', module: 3, revision: 'SRAS shifts with production costs, expected inflation and supply shocks, not with demand policy.' },
  'lras': { label: 'Long-run aggregate supply', module: 3, revision: 'LRAS is vertical at potential output and moves only when labour, capital, skills or technology change.' },
  'demand-vs-supply': { label: 'Demand-side versus supply-side changes', module: 3, revision: 'Ask: does it change spending (AD) or the cost/ability to produce (SRAS/LRAS)?' },
  'fiscal-expansion': { label: 'Expansionary fiscal policy', module: 4, revision: 'Higher G adds directly to AD; tax cuts and transfers work through disposable income and consumption.' },
  'fiscal-contraction': { label: 'Contractionary fiscal policy', module: 4, revision: 'Lower G or higher taxes reduce AD, other things being equal, and tend to ease inflationary pressure.' },
  'transfers-vs-purchases': { label: 'Transfers versus purchases', module: 4, revision: 'Transfers raise disposable income, not G; only the part that is spent adds to AD in the first round.' },
  'budget': { label: 'Deficits, surpluses and debt', module: 4, revision: 'The deficit is a yearly flow; debt is the stock built up from past deficits.' },
  'automatic-stabilisers': { label: 'Automatic stabilisers', module: 4, revision: 'In a downturn tax revenue falls and benefits rise automatically, cushioning income and widening the deficit.' },
  'institutions': { label: 'Australian economic institutions', module: 5, revision: 'Government/Treasury: budget. RBA: cash rate. APRA: bank safety. Banks: their own lending rates.' },
  'monetary-expansion': { label: 'Expansionary monetary policy', module: 5, revision: 'Lower cash rate → lower borrowing costs → more C and I → AD shifts right.' },
  'monetary-contraction': { label: 'Contractionary monetary policy', module: 5, revision: 'Higher cash rate → higher borrowing costs → less C and I → AD shifts left → inflation eases.' },
  'transmission': { label: 'Monetary transmission', module: 5, revision: 'Monetary policy works through demand (AD), via lending rates, asset prices, cash flow and the exchange rate.' },
  'inflation-vs-price-level': { label: 'Inflation versus the price level', module: 6, revision: 'Inflation is the rate of change of the price level; falling inflation means prices rise more slowly.' },
  'inflation-types': { label: 'Demand-pull and cost-push inflation', module: 6, revision: 'Demand-pull: AD right, output up. Cost-push: SRAS left, output down.' },
  'expectations': { label: 'Inflation expectations', module: 6, revision: 'Higher expected inflation raises wages and prices today, shifting SRAS up; anchored expectations help.' },
  'purchasing-power': { label: 'Purchasing power and real values', module: 6, revision: 'Real change ≈ nominal change − inflation.' },
  'unemployment-types': { label: 'Types of unemployment', module: 7, revision: 'Cyclical = weak demand; structural = mismatch; frictional = searching. Natural rate = structural + frictional.' },
  'business-cycle': { label: 'The business cycle', module: 7, revision: 'Expansion → peak → contraction → trough, irregular in length and size.' },
  'okun': { label: "Okun's law", module: 7, revision: 'A negative output gap raises unemployment above its natural rate (about 0.6 pp per 1% gap in this game).' },
  'lags': { label: 'Policy lags', module: 8, revision: 'Recognition → implementation → transmission; fiscal decisions are slower, monetary effects take 1–2 years.' },
  'phillips': { label: 'The Phillips curve', module: 8, revision: 'Short-run trade-off between unemployment and inflation; none in the long run once expectations adjust.' },
  'stagflation': { label: 'Stagflation', module: 8, revision: 'An adverse supply shock raises prices and lowers output at once, so demand policy faces a trade-off.' },
  'policy-mix': { label: 'Policy mix and coordination', module: 8, revision: 'Fiscal and monetary policy can reinforce or offset each other.' },
  'supply-side': { label: 'Supply-side policy', module: 9, revision: 'Training, infrastructure and R&D shift LRAS right with long lags; while being funded they also add to AD.' },
  'open-economy': { label: 'The open economy', module: 10, revision: 'Exports add to AD, imports leak from it; world demand and commodity prices matter a lot for Australia.' },
  'exchange-rate': { label: 'Exchange rates', module: 10, revision: 'A lower AUD makes exports cheaper abroad and imports dearer here: net exports up, import prices up.' },
  'terms-of-trade': { label: 'Terms of trade', module: 10, revision: 'Export prices ÷ import prices; a rise boosts national income.' },
  'diagnosis': { label: 'Diagnosing the economy', module: 11, revision: 'Read growth, inflation and unemployment together, then ask whether the problem is demand or supply.' },
  'macroprudential': { label: 'Macroprudential policy', module: 11, revision: 'APRA lending standards target financial risk directly, without changing the cash rate.' },
};

export const QUESTIONS = [
  // =====================================================================
  // Module 1 — Introduction to the macroeconomy
  // =====================================================================
  {
    id: 'm1-gdp-def', type: 'mcq', module: 1, concepts: ['gdp-real-nominal'], difficulty: 1,
    prompt: 'What does gross domestic product (GDP) measure?',
    options: [
      'The market value of all final goods and services produced in a country in a period',
      'The total amount of money in Australian bank accounts',
      'The value of all goods and services sold, including intermediate goods',
      'The total income of the Australian Government',
    ],
    answer: 0,
    explain: 'GDP counts final goods and services produced within the country over a period. Counting intermediate goods as well would double-count them.',
    misconceptions: {
      1: 'Money in bank accounts is a stock of wealth, not a flow of production.',
      2: 'Intermediate goods (like flour sold to a bakery) are already included in the price of the final good, so counting them again would double-count.',
      3: 'Government revenue is only one part of the economy. GDP measures production by everyone.',
    },
  },
  {
    id: 'm1-nominal-tf', type: 'tf', module: 1, concepts: ['gdp-real-nominal'], difficulty: 1,
    prompt: 'If nominal GDP rises, the economy must have produced more goods and services.',
    answer: false,
    explain: 'Nominal GDP can rise just because prices rise. Only real GDP tells you whether the quantity of output increased.',
  },
  {
    id: 'm1-real-calc', type: 'mcq', module: 1, concepts: ['gdp-real-nominal'], difficulty: 2,
    prompt: 'Nominal GDP grew 7% over the year and the general price level rose 3%. Approximately how much did real GDP grow?',
    options: ['10%', '7%', '4%', '3%'],
    answer: 2,
    explain: 'Real growth ≈ nominal growth − inflation = 7 − 3 = about 4%.',
    misconceptions: {
      0: 'Price increases inflate nominal GDP. To find real growth you subtract inflation, not add it.',
      1: '7% is nominal growth. Part of it is just higher prices.',
      3: '3% is the inflation rate, not real growth.',
    },
  },
  {
    id: 'm1-term-gdp', type: 'term', module: 1, concepts: ['gdp-real-nominal'], difficulty: 1,
    prompt: 'Which term means "GDP measured at the constant prices of a base year"?',
    options: ['Nominal GDP', 'Real GDP', 'GDP per capita', 'Potential output'],
    answer: 1,
    explain: 'Real GDP holds prices constant, so it changes only when the quantity of output changes.',
  },
  {
    id: 'm1-objectives-match', type: 'match', module: 1, concepts: ['macro-objectives'], difficulty: 1,
    prompt: 'Match each macroeconomic objective with the indicator most often used to judge it.',
    pairs: [
      ['Sustainable economic growth', 'Real GDP growth'],
      ['Price stability', 'CPI inflation'],
      ['Full employment', 'Unemployment rate'],
      ['Sustainable public finances', 'Public debt as a share of GDP'],
    ],
    explain: 'The three headline indicators in Foundations are real GDP growth, inflation and unemployment. Debt to GDP is used to judge fiscal sustainability.',
  },
  {
    id: 'm1-intermediate', type: 'mcq', module: 1, concepts: ['gdp-real-nominal'], difficulty: 2,
    prompt: 'A farmer sells wheat to a mill for $200. The mill sells flour to a bakery for $500. The bakery sells bread to customers for $900. How much do these transactions add to GDP?',
    options: ['$1,600', '$900', '$500', '$200'],
    answer: 1,
    explain: 'Only the final good (bread, $900) is counted. Its price already includes the value of the wheat and flour. Equivalently, value added is 200 + 300 + 400 = $900.',
    misconceptions: {
      0: 'Adding every sale double-counts the wheat and flour, which are intermediate goods used up in making bread.',
    },
  },
  {
    id: 'm1-per-capita', type: 'tf', module: 1, concepts: ['gdp-real-nominal'], difficulty: 2,
    prompt: 'Real GDP can rise in a year in which real GDP per person falls.',
    answer: true,
    explain: 'If the population grows faster than real GDP, output per person falls even though total output rises.',
  },
  {
    id: 'm1-average-misc', type: 'misconception', module: 1, concepts: ['gdp-real-nominal', 'macro-objectives'], difficulty: 2,
    prompt: 'A student says: "Real GDP grew 2% this year, so every Australian household is 2% better off." What is the best response?',
    options: [
      'Correct: real GDP growth is shared equally across households',
      'GDP growth is an aggregate; it says nothing about how income changes are distributed, or about population growth',
      'Wrong: real GDP growth always makes households worse off because of inflation',
      'Correct, as long as inflation was below 3%',
    ],
    answer: 1,
    explain: 'Aggregate growth can coexist with some households gaining a lot and others losing. Population growth and the distribution of income also matter.',
    misconceptions: {
      0: 'Growth is not automatically shared equally. Some industries, regions and households can do much better or worse than average.',
      2: 'Real GDP already removes inflation. Real growth means more goods and services were produced.',
      3: 'Inflation is already removed from real GDP. The issue is distribution and population, not the inflation rate.',
    },
  },
  {
    id: 'm1-conflict-short', type: 'short', module: 1, concepts: ['macro-objectives', 'phillips'], difficulty: 2,
    prompt: 'Explain, in 3–5 sentences, why the goals of low unemployment and low inflation can conflict in the short run.',
    modelAnswer: 'When aggregate demand is strong, firms produce more and hire more workers, so unemployment falls. As spare capacity is used up, firms find it harder to hire and their costs rise, and they can raise prices more easily, so inflation tends to rise. Policy that reduces inflation usually works by slowing demand, which tends to raise unemployment for a time. This short-run trade-off is described by the Phillips curve.',
    rubric: [
      'Links stronger aggregate demand to more production and lower (cyclical) unemployment',
      'Explains why inflationary pressure rises as the economy approaches capacity (tight labour market, rising costs, pricing power)',
      'Notes that reducing inflation usually requires slowing demand, which can raise unemployment',
      'Uses correct terminology (aggregate demand, inflation, unemployment; Phillips curve or output gap is a bonus)',
    ],
    explain: 'The conflict is a short-run one. In the long run, unemployment tends to return to its natural rate whatever the inflation rate.',
  },

  // =====================================================================
  // Module 2 — Aggregate demand
  // =====================================================================
  {
    id: 'm2-components', type: 'mcq', module: 2, concepts: ['ad-components'], difficulty: 1,
    prompt: 'Which of these is NOT a component of aggregate demand in AD = C + I + G + (X − M)?',
    options: ['Household consumption', 'Business investment in new equipment', 'Purchases of second-hand cars from other households', 'Exports of iron ore'],
    answer: 2,
    explain: 'A sale of a second-hand car between households transfers an existing good; it is not new production, so it is not part of AD or GDP.',
    misconceptions: {
      0: 'Household consumption (C) is the largest component of AD.',
      1: 'Business spending on new capital goods is investment (I).',
      3: 'Exports (X) are spending by foreigners on Australian-made goods and add to AD.',
    },
  },
  {
    id: 'm2-match-components', type: 'match', module: 2, concepts: ['ad-components'], difficulty: 1,
    prompt: 'Match each transaction with the component of aggregate demand it belongs to.',
    pairs: [
      ['A Brisbane family buys groceries', 'Consumption (C)'],
      ['A mining company buys new haul trucks', 'Investment (I)'],
      ['A state government pays public hospital nurses', 'Government purchases (G)'],
      ['A steel mill in China buys Australian iron ore', 'Exports (X)'],
      ['An Adelaide resident buys a car made in Japan', 'Imports (M)'],
    ],
    explain: 'Classify by who is buying and whether the good is produced in Australia. Imports are subtracted because they are already counted in C, I or G but are not Australian production.',
  },
  {
    id: 'm2-movement', type: 'mcq', module: 2, concepts: ['ad-shift'], difficulty: 2,
    prompt: 'The price level rises and nothing else changes. On an AD–AS diagram this is shown as:',
    options: ['A shift of AD to the right', 'A shift of AD to the left', 'A movement up along the existing AD curve', 'A shift of LRAS to the left'],
    answer: 2,
    explain: 'The price level is on the vertical axis. A change in it moves the economy along the AD curve. Shifts come from changes in other determinants of spending.',
    misconceptions: {
      0: 'A higher price level does not shift AD; the curve already shows how demand responds to the price level.',
      1: 'Demand falls as the price level rises, but this is a movement along AD, not a shift.',
      3: 'LRAS depends on productive capacity, not on the price level.',
    },
  },
  {
    id: 'm2-confidence', type: 'scenario', module: 2, concepts: ['ad-shift'], difficulty: 1,
    prompt: 'Consumer confidence falls sharply after a run of bad news, and households decide to save more and spend less. Other things being equal, what happens?',
    options: ['AD shifts right', 'AD shifts left', 'SRAS shifts left', 'LRAS shifts left'],
    answer: 1,
    explain: 'Lower consumption at every price level shifts AD to the left, reducing real GDP and easing price pressure in the short run.',
    misconceptions: {
      2: 'Confidence affects spending decisions (demand), not production costs (supply).',
      3: 'A drop in confidence does not reduce the economy\'s productive capacity.',
    },
  },
  {
    id: 'm2-shares-tf', type: 'tf', module: 2, concepts: ['ad-components'], difficulty: 1,
    prompt: 'In the national accounts, buying shares in a company counts as investment (I).',
    answer: false,
    explain: 'Buying shares transfers ownership of an existing asset. Investment in macroeconomics means spending on new capital goods such as machinery, buildings and dwellings.',
  },
  {
    id: 'm2-multiplier-calc', type: 'mcq', module: 2, concepts: ['multiplier'], difficulty: 2,
    prompt: 'In a simple model with no taxes or imports, the marginal propensity to consume is 0.75. What is the expenditure multiplier?',
    options: ['0.75', '1.33', '4', '7.5'],
    answer: 2,
    explain: 'Multiplier = 1 / (1 − MPC) = 1 / 0.25 = 4. In reality taxes and imports make it much smaller.',
    misconceptions: {
      0: 'The MPC is the share of extra income spent, not the multiplier.',
      1: '1/0.75 uses the MPC instead of the marginal propensity to save (1 − MPC).',
    },
  },
  {
    id: 'm2-multiplier-seq', type: 'sequence', module: 2, concepts: ['multiplier'], difficulty: 2,
    prompt: 'Put the steps of the multiplier process in order, starting with a new government building project.',
    items: [
      'The government pays a builder to construct a new school',
      'The builder\'s workers receive wages',
      'Workers spend part of their wages at local shops',
      'Shop owners and their staff receive extra income',
      'They spend part of that income, and the process continues with smaller amounts',
    ],
    explain: 'Each round is smaller because part of each dollar is saved, taxed or spent on imports. The total rise in income is a multiple of the initial spending.',
  },
  {
    id: 'm2-imports-misc', type: 'misconception', module: 2, concepts: ['ad-components'], difficulty: 2,
    prompt: 'Why are imports subtracted in AD = C + I + G + (X − M)?',
    options: [
      'Because buying imports is bad for the economy',
      'Because C, I and G include spending on imported goods, which were not produced in Australia',
      'Because imports are taxed by the government',
      'Because imports reduce the price level',
    ],
    answer: 1,
    explain: 'AD measures spending on Australian-produced output. C, I and G include imported items, so imports are subtracted to leave only domestic production.',
    misconceptions: {
      0: 'The subtraction is accounting, not a judgement. Imports provide goods people value and inputs for Australian firms.',
      2: 'Tariffs and GST are not the reason; the subtraction would be needed even without any taxes.',
      3: 'The subtraction has nothing to do with prices. It removes spending on goods produced overseas.',
    },
  },
  {
    id: 'm2-term-mpc', type: 'term', module: 2, concepts: ['multiplier'], difficulty: 1,
    prompt: 'Which term means "the share of an extra dollar of disposable income that households spend"?',
    options: ['Marginal propensity to consume', 'Multiplier', 'Disposable income', 'Purchasing power'],
    answer: 0,
    explain: 'The MPC is ΔC/ΔYd. A higher MPC makes the multiplier larger.',
  },
  {
    id: 'm2-shift-short', type: 'short', module: 2, concepts: ['ad-shift'], difficulty: 2,
    prompt: 'Explain the difference between a movement along the AD curve and a shift of the AD curve. Give one Australian example of something that shifts AD.',
    modelAnswer: 'A movement along the AD curve occurs when the price level changes and other determinants of spending stay the same: a higher price level reduces the quantity of output demanded. A shift occurs when something other than the price level changes spending at every price level, such as government purchases, taxes, interest rates, confidence or foreign demand. For example, a fall in Chinese demand for Australian iron ore reduces exports and shifts AD to the left.',
    rubric: [
      'States that a change in the price level causes a movement along AD',
      'States that a change in any other determinant of spending shifts AD',
      'Gives a correct example of an AD shifter and the direction of the shift',
      'Uses Australian context in the example',
    ],
    explain: 'Getting this distinction right is essential for reading AD–AS diagrams correctly.',
  },
  {
    id: 'm2-exports-scenario', type: 'scenario', module: 2, concepts: ['ad-shift', 'open-economy'], difficulty: 1,
    prompt: 'A boom in Asia raises demand for Australian education and tourism services. What happens to aggregate demand in Australia?',
    options: ['It increases, because exports rise', 'It decreases, because imports rise', 'It is unchanged, because services are not counted', 'It increases, because government purchases rise'],
    answer: 0,
    explain: 'Education and tourism sold to non-residents are service exports. Higher X shifts AD to the right.',
    misconceptions: {
      2: 'Services are part of GDP. International students\' spending in Australia is counted as exports.',
    },
  },

  // =====================================================================
  // Module 3 — Aggregate supply
  // =====================================================================
  {
    id: 'm3-energy', type: 'mcq', module: 3, concepts: ['sras-shift'], difficulty: 1,
    prompt: 'A sharp rise in electricity and gas prices raises costs for most Australian businesses. In the short run:',
    options: ['SRAS shifts left', 'SRAS shifts right', 'AD shifts right', 'LRAS shifts right'],
    answer: 0,
    explain: 'Higher production costs mean firms supply less at each price level: SRAS shifts left, raising the price level and reducing output.',
    misconceptions: {
      1: 'Higher costs reduce supply. SRAS shifts right only when costs fall.',
      2: 'An energy price rise is a supply-side change. It raises costs; it does not increase spending.',
      3: 'Higher costs do not increase productive capacity.',
    },
  },
  {
    id: 'm3-lras-vertical', type: 'mcq', module: 3, concepts: ['lras'], difficulty: 2,
    prompt: 'Why is the long-run aggregate supply curve drawn as vertical?',
    options: [
      'Because in the long run firms cannot change prices',
      'Because in the long run output depends on labour, capital and technology, not on the price level',
      'Because the government fixes the level of output',
      'Because in the long run demand does not exist',
    ],
    answer: 1,
    explain: 'Once wages and prices fully adjust, a higher price level does not make the economy able to produce more. Output is set by productive capacity.',
    misconceptions: {
      0: 'It is the opposite: in the long run all prices and wages are flexible.',
    },
  },
  {
    id: 'm3-productivity-tf', type: 'tf', module: 3, concepts: ['lras'], difficulty: 1,
    prompt: 'A lasting increase in labour productivity shifts the LRAS curve to the right.',
    answer: true,
    explain: 'Higher productivity means the same workers and capital can produce more, so potential output rises.',
  },
  {
    id: 'm3-wages-scenario', type: 'scenario', module: 3, concepts: ['sras-shift'], difficulty: 2,
    prompt: 'Across the economy, wages rise 6% in a year while labour productivity is unchanged. Other things being equal, what is the most likely effect?',
    options: ['SRAS shifts left because unit labour costs rise', 'SRAS shifts right because workers are richer', 'LRAS shifts right', 'AD shifts left'],
    answer: 0,
    explain: 'Wages rising faster than productivity raise the labour cost of each unit of output, so SRAS shifts left. (Higher incomes may also raise consumption, a separate AD effect.)',
    misconceptions: {
      1: 'Higher wages are a cost to firms. Without higher productivity, they reduce supply at each price level.',
      2: 'Paying more for the same output does not raise productive capacity.',
    },
  },
  {
    id: 'm3-cash-sras-misc', type: 'misconception', module: 3, concepts: ['demand-vs-supply', 'transmission'], difficulty: 2,
    prompt: 'A student argues: "When the RBA cuts the cash rate, business borrowing costs fall, so SRAS shifts right." Under the conventional first-year model, what is the main short-run effect of a cash rate cut?',
    options: ['SRAS shifts right', 'AD shifts right', 'LRAS shifts right', 'AD shifts left'],
    answer: 1,
    explain: 'The conventional transmission mechanism works through spending: cheaper borrowing raises consumption and investment, shifting AD right. Interest is not treated as a production cost that shifts SRAS.',
    misconceptions: {
      0: 'This is a common misconception. Monetary policy is a demand-side tool: lower interest rates raise consumption and investment, which shifts AD, not SRAS.',
      2: 'A cash rate cut does not directly raise productive capacity. Any capacity effect through extra investment is small and slow.',
      3: 'A cut makes borrowing cheaper and tends to raise spending, so AD shifts right, not left.',
    },
  },
  {
    id: 'm3-match-curves', type: 'match', module: 3, concepts: ['demand-vs-supply', 'sras-shift', 'lras', 'ad-shift'], difficulty: 2,
    prompt: 'Match each event with the curve it shifts first.',
    pairs: [
      ['World oil prices double', 'SRAS shifts left'],
      ['A large skilled-migration intake joins the workforce', 'LRAS shifts right'],
      ['Households become more optimistic and spend more', 'AD shifts right'],
      ['Floods destroy crops and cut rail lines', 'SRAS shifts left'],
    ],
    explain: 'Cost changes and temporary supply disruptions shift SRAS. Lasting changes in labour, capital or technology shift LRAS. Changes in spending shift AD.',
  },
  {
    id: 'm3-term-capacity', type: 'term', module: 3, concepts: ['lras'], difficulty: 1,
    prompt: 'Which term means "the maximum sustainable output an economy can produce with its labour, capital and technology"?',
    options: ['Aggregate demand', 'Productive capacity', 'Equilibrium', 'Disposable income'],
    answer: 1,
    explain: 'Productive capacity (potential output) is where LRAS sits.',
  },
  {
    id: 'm3-supply-side-identify', type: 'mcq', module: 3, concepts: ['demand-vs-supply'], difficulty: 2,
    prompt: 'Which of the following is a supply-side change rather than a demand-side change?',
    options: ['A rise in JobSeeker payments', 'A cut in the cash rate', 'A fall in shipping costs for imported components', 'A rise in consumer confidence'],
    answer: 2,
    explain: 'Lower input costs shift SRAS right. The other options change spending, so they shift AD.',
    misconceptions: {
      0: 'Higher transfers raise disposable income and consumption: a demand-side effect.',
      1: 'A cash rate cut works through borrowing and spending: a demand-side effect.',
      3: 'Confidence changes spending decisions: a demand-side effect.',
    },
  },
  {
    id: 'm3-demand-supply-short', type: 'short', module: 3, concepts: ['demand-vs-supply'], difficulty: 2,
    prompt: 'Using one example of each, explain how a demand-side change and a supply-side change have different effects on real GDP and the price level in the short run.',
    modelAnswer: 'A demand-side change shifts AD. For example, higher government purchases shift AD right, so real GDP and the price level both rise in the short run. A supply-side change shifts SRAS. For example, a rise in energy costs shifts SRAS left, so the price level rises while real GDP falls. So demand shocks move output and prices in the same direction, while supply shocks move them in opposite directions.',
    rubric: [
      'Gives a valid demand-side example and says it shifts AD',
      'Gives a valid supply-side example and says it shifts SRAS (or LRAS)',
      'States the correct direction of change in real GDP and the price level for each',
      'Identifies the general pattern: same direction for demand shocks, opposite for supply shocks',
    ],
    explain: 'This pattern is the quickest way to diagnose whether a shock came from demand or supply.',
  },

  // =====================================================================
  // Module 4 — Fiscal policy
  // =====================================================================
  {
    id: 'm4-g-direct', type: 'mcq', module: 4, concepts: ['fiscal-expansion'], difficulty: 1,
    prompt: 'The Federal Government increases spending on road construction by $10bn. What is the first effect on aggregate demand?',
    options: ['AD increases directly, because G is a component of AD', 'AD increases only if households spend more', 'AD is unchanged until taxes are cut', 'AD decreases, because the budget deficit rises'],
    answer: 0,
    explain: 'Government purchases are part of AD, so the increase in G shifts AD right directly. Multiplier effects then add to it.',
    misconceptions: {
      1: 'That describes tax cuts and transfers, which work through household spending. Purchases add to AD directly.',
      3: 'A larger deficit is the financing consequence, not a reduction in spending. Other things being equal, higher G raises AD.',
    },
  },
  {
    id: 'm4-transfers-vs-g', type: 'mcq', module: 4, concepts: ['transfers-vs-purchases'], difficulty: 2,
    prompt: 'The government can either buy $10bn more goods and services, or pay $10bn more in transfer payments. With an MPC of 0.7, what are the first-round effects on aggregate demand?',
    options: ['$10bn for both', '$10bn for purchases, $7bn for transfers', '$7bn for purchases, $10bn for transfers', '$0 for transfers, because they are not part of GDP'],
    answer: 1,
    explain: 'Purchases add the full $10bn to G. Transfers raise disposable income by $10bn, of which households spend about 70%, so consumption rises by about $7bn.',
    misconceptions: {
      0: 'Transfers are not purchases. Households save part of them, so the first-round effect is smaller.',
      3: 'Transfers are not counted in G, but they do raise consumption, which is part of AD.',
    },
  },
  {
    id: 'm4-jobseeker-tf', type: 'tf', module: 4, concepts: ['transfers-vs-purchases'], difficulty: 1,
    prompt: 'JobSeeker payments are counted as government purchases (G) in GDP.',
    answer: false,
    explain: 'JobSeeker is a transfer payment: the government receives no good or service in return. It raises disposable income and affects AD through consumption.',
  },
  {
    id: 'm4-taxcut-scenario', type: 'scenario', module: 4, concepts: ['fiscal-expansion'], difficulty: 1,
    prompt: 'The government cuts personal income tax rates. Other things being equal, which sequence of effects is most likely?',
    options: [
      'Disposable income rises → consumption rises → AD shifts right',
      'Government purchases rise → AD shifts right',
      'Production costs fall → SRAS shifts right',
      'Disposable income falls → consumption falls → AD shifts left',
    ],
    answer: 0,
    explain: 'Lower income tax leaves households with more take-home pay. Consumption tends to rise, shifting AD right.',
    misconceptions: {
      1: 'A tax cut does not change government purchases. It works through household disposable income.',
      2: 'In the introductory model, income tax cuts work through demand. (Supply effects on work incentives are a later, smaller topic.)',
    },
  },
  {
    id: 'm4-taxcut-seq', type: 'sequence', module: 4, concepts: ['fiscal-expansion'], difficulty: 1,
    prompt: 'Put the steps of expansionary fiscal policy through taxation in order.',
    items: [
      'The government reduces income tax',
      'Household disposable income increases',
      'Household consumption tends to increase',
      'Aggregate demand increases',
      'Real GDP increases in the short run',
    ],
    explain: 'Tax policy reaches AD indirectly, through disposable income and consumption.',
  },
  {
    id: 'm4-debt-misc', type: 'misconception', module: 4, concepts: ['budget'], difficulty: 2,
    prompt: 'A news article says: "The government\'s budget deficit fell this year, so its debt fell." What is wrong with this?',
    options: [
      'Nothing: a smaller deficit always means lower debt',
      'A smaller deficit still adds to debt; debt falls only when the budget is in surplus (ignoring other financing)',
      'Debt and deficit are the same thing',
      'Deficits never affect debt',
    ],
    answer: 1,
    explain: 'The deficit is a yearly flow. Any deficit, even a smaller one, adds to the stock of debt. Debt falls in dollar terms only with a surplus (though debt as a share of GDP can fall if GDP grows fast enough).',
    misconceptions: {
      0: 'A smaller deficit means debt grows more slowly, not that it falls.',
      2: 'The deficit is the annual shortfall; debt is the accumulated total of past borrowing.',
      3: 'Deficits are financed by borrowing, which adds to debt.',
    },
  },
  {
    id: 'm4-recession-policy', type: 'policy', module: 4, concepts: ['fiscal-expansion'], difficulty: 1,
    prompt: 'Real GDP is falling, unemployment has risen to 7% and inflation is 1.5%. Which fiscal policy is most appropriate?',
    options: ['Increase government purchases or cut taxes', 'Cut government purchases to balance the budget', 'Raise income taxes', 'Do nothing and raise the cash rate'],
    answer: 0,
    explain: 'With a negative output gap and low inflation, expansionary fiscal policy raises AD and reduces cyclical unemployment with little inflation risk.',
    misconceptions: {
      1: 'Cutting purchases in a recession reduces AD further and would likely raise unemployment.',
      2: 'Raising taxes reduces disposable income and consumption, deepening the downturn.',
      3: 'Raising the cash rate is contractionary; it would make the recession worse.',
    },
  },
  {
    id: 'm4-stabilisers', type: 'mcq', module: 4, concepts: ['automatic-stabilisers', 'budget'], difficulty: 2,
    prompt: 'During a recession, with no change in tax rates or payment rules, what tends to happen to the federal budget?',
    options: ['It moves towards deficit, because tax revenue falls and benefit payments rise', 'It moves towards surplus, because people spend less', 'It is unchanged, because policy did not change', 'It moves towards surplus, because interest rates fall'],
    answer: 0,
    explain: 'Automatic stabilisers: lower incomes mean less tax revenue, and more unemployed people receive JobSeeker. The deficit widens, cushioning household income.',
    misconceptions: {
      2: 'Revenue and payments depend on the state of the economy, not only on policy settings.',
    },
  },
  {
    id: 'm4-term-stabilisers', type: 'term', module: 4, concepts: ['automatic-stabilisers'], difficulty: 1,
    prompt: 'Which term describes features of the tax and transfer system that automatically support demand in downturns and restrain it in booms?',
    options: ['Fiscal stimulus', 'Crowding out', 'Automatic stabilisers', 'Supply-side policy'],
    answer: 2,
    explain: 'Automatic stabilisers work without a new government decision. Fiscal stimulus is a discretionary choice.',
  },
  {
    id: 'm4-transfers-short', type: 'short', module: 4, concepts: ['transfers-vs-purchases'], difficulty: 2,
    prompt: 'Explain why a $5bn increase in transfer payments is likely to raise aggregate demand by less, in the first round, than a $5bn increase in government purchases.',
    modelAnswer: 'Government purchases are a component of aggregate demand, so an extra $5bn of purchases adds $5bn to AD directly. Transfer payments are not purchases of output; they raise household disposable income. Households spend only part of the extra income (the MPC) and save the rest, so consumption rises by less than $5bn. The first-round effect of transfers on AD is therefore smaller, although transfers to low-income households with high MPCs may come close.',
    rubric: [
      'States that purchases (G) enter AD directly',
      'States that transfers raise disposable income rather than G',
      'Explains that part of the transfer is saved (uses MPC or saving)',
      'Concludes the first-round AD effect of transfers is smaller',
    ],
    explain: 'This is why the game shows transfers moving consumption, not the G bar.',
  },
  {
    id: 'm4-contraction', type: 'mcq', module: 4, concepts: ['fiscal-contraction'], difficulty: 1,
    prompt: 'Which of the following is contractionary fiscal policy?',
    options: ['Raising income tax rates', 'Lowering the cash rate', 'Increasing infrastructure spending', 'Raising the Age Pension'],
    answer: 0,
    explain: 'Higher income tax reduces disposable income and consumption, so AD falls, other things being equal.',
    misconceptions: {
      1: 'The cash rate is monetary policy, set by the RBA, and a cut is expansionary.',
      2: 'More infrastructure spending raises G: expansionary.',
      3: 'Higher pensions are higher transfers: expansionary.',
    },
  },
  {
    id: 'm4-leakages', type: 'mcq', module: 4, concepts: ['multiplier'], difficulty: 3,
    prompt: 'Why is the fiscal multiplier in Australia much smaller than 1/(1 − MPC)?',
    options: [
      'Because part of each extra dollar of income is taxed or spent on imports',
      'Because the government always raises taxes at the same time',
      'Because the RBA sets the size of the multiplier',
      'Because consumption does not depend on income',
    ],
    answer: 0,
    explain: 'Taxes and imports are leakages: they stop part of each round of spending from becoming Australian income. A possible central-bank response and crowding out can reduce it further.',
    misconceptions: {
      2: 'The RBA may respond to stimulus with interest rates, which affects the overall effect, but it does not set the multiplier.',
      3: 'The multiplier exists precisely because consumption depends on income.',
    },
  },

  // =====================================================================
  // Module 5 — Monetary policy
  // =====================================================================
  {
    id: 'm5-who-sets', type: 'mcq', module: 5, concepts: ['institutions'], difficulty: 1,
    prompt: 'Who sets the cash rate target in Australia?',
    options: ['The Treasurer', 'The Reserve Bank of Australia', 'The commercial banks', 'APRA'],
    answer: 1,
    explain: 'The RBA sets the cash rate target and is operationally independent of the government.',
    misconceptions: {
      0: 'The Treasurer is responsible for fiscal policy (the Budget). Monetary policy decisions are made by the RBA.',
      2: 'Commercial banks set their own lending and deposit rates, which tend to follow the cash rate.',
      3: 'APRA regulates the safety of banks and other financial institutions. It does not set interest rates.',
    },
  },
  {
    id: 'm5-mortgage-misc', type: 'misconception', module: 5, concepts: ['institutions', 'transmission'], difficulty: 1,
    prompt: 'Which statement about mortgage rates in Australia is correct?',
    options: [
      'The RBA sets the interest rate on every home loan',
      'Banks set their own mortgage rates, which usually move with the cash rate',
      'Mortgage rates are set by the Treasurer in the Budget',
      'Mortgage rates are always equal to the cash rate',
    ],
    answer: 1,
    explain: 'The RBA sets the cash rate target. Banks add a margin that reflects their funding costs, risk and competition, and set their own rates.',
    misconceptions: {
      0: 'The RBA does not set mortgage rates directly. It influences them through the cash rate.',
      2: 'The Budget is fiscal policy; it does not set interest rates.',
      3: 'Mortgage rates are typically several percentage points above the cash rate.',
    },
  },
  {
    id: 'm5-rise-seq', type: 'sequence', module: 5, concepts: ['monetary-contraction', 'transmission'], difficulty: 1,
    prompt: 'Put the steps of contractionary monetary policy in order.',
    items: [
      'The RBA increases the cash rate',
      'Borrowing costs generally increase',
      'Household consumption and business investment tend to decrease',
      'Aggregate demand decreases',
      'Inflationary pressure tends to ease',
    ],
    explain: 'Monetary policy reaches inflation through demand. Growth and employment may weaken along the way.',
  },
  {
    id: 'm5-investment', type: 'mcq', module: 5, concepts: ['monetary-expansion'], difficulty: 1,
    prompt: 'The RBA cuts the cash rate. Other things being equal, what tends to happen to business investment?',
    options: ['It increases, because borrowing is cheaper', 'It decreases, because returns on savings fall', 'It is unaffected', 'It decreases, because the AUD rises'],
    answer: 0,
    explain: 'Lower borrowing costs make more investment projects profitable, so investment tends to rise.',
    misconceptions: {
      3: 'A cash rate cut tends to lower (depreciate) the AUD, not raise it.',
    },
  },
  {
    id: 'm5-control-tf', type: 'tf', module: 5, concepts: ['institutions', 'transmission'], difficulty: 1,
    prompt: 'The RBA directly sets every interest rate in the Australian economy.',
    answer: false,
    explain: 'The RBA sets a target for the overnight cash rate. Other rates (mortgages, business loans, deposits, bond yields) are set by markets and banks, and are influenced by the cash rate.',
  },
  {
    id: 'm5-predict-cut', type: 'scenario', module: 5, concepts: ['monetary-expansion', 'ad-shift'], difficulty: 1,
    prompt: 'The RBA reduces the cash rate from 4% to 2.5%. Other things being equal, what happens to aggregate demand in the short run?',
    options: ['AD shifts right', 'AD shifts left', 'SRAS shifts right', 'Nothing changes'],
    answer: 0,
    explain: 'Lower borrowing costs tend to raise consumption and investment, shifting AD right. Real GDP tends to rise and cyclical unemployment to fall, with upward pressure on the price level.',
    misconceptions: {
      2: 'The conventional short-run transmission mechanism works through aggregate demand, not SRAS.',
    },
  },
  {
    id: 'm5-cut-sras-misc', type: 'misconception', module: 5, concepts: ['transmission', 'demand-vs-supply'], difficulty: 2,
    prompt: 'A student predicts: "Expansionary monetary policy shifts SRAS to the right, so prices fall and output rises." Which response best explains the misconception?',
    options: [
      'The student is correct',
      'Monetary policy mainly works through spending: lower rates raise C and I, so AD shifts right, raising output and putting upward pressure on prices',
      'Monetary policy shifts LRAS, not SRAS',
      'Monetary policy has no effect on output, only on prices',
    ],
    answer: 1,
    explain: 'The conventional short-run transmission mechanism operates through aggregate demand. A cash rate cut raises output and puts upward, not downward, pressure on prices.',
    misconceptions: {
      0: 'If SRAS shifted right, prices would fall. But a rate cut tends to raise inflation, which is evidence that it works through demand.',
      2: 'Monetary policy does not change productive capacity in the conventional model.',
      3: 'In the short run monetary policy affects real output and employment; only in the long run is it thought to affect mainly prices.',
    },
  },
  {
    id: 'm5-institutions-match', type: 'match', module: 5, concepts: ['institutions'], difficulty: 1,
    prompt: 'Match each institution with its main responsibility.',
    pairs: [
      ['Reserve Bank of Australia', 'Sets the cash rate target'],
      ['Federal Government (Treasurer)', 'Sets the Budget: spending and taxes'],
      ['APRA', 'Regulates bank safety and lending standards'],
      ['Commercial banks', 'Set mortgage and business loan rates'],
      ['State governments', 'Deliver most public hospitals and schools'],
    ],
    explain: 'Keeping these roles separate avoids the common error of thinking the RBA controls all interest rates or the budget.',
  },
  {
    id: 'm5-overheating-policy', type: 'policy', module: 5, concepts: ['monetary-contraction'], difficulty: 2,
    prompt: 'Inflation is 5.5%, unemployment is 3.5% (below the natural rate) and real GDP is 2% above potential. What should the RBA most likely do?',
    options: ['Raise the cash rate', 'Cut the cash rate', 'Keep the cash rate unchanged indefinitely', 'Ask the government to raise transfers'],
    answer: 0,
    explain: 'With a positive output gap and inflation well above the 2–3% target, contractionary monetary policy reduces AD and eases inflationary pressure.',
    misconceptions: {
      1: 'A cut would add to demand when the economy is already overheating, pushing inflation higher.',
      3: 'With inflation far above target, leaving rates unchanged risks inflation expectations rising.',
    },
  },
  {
    id: 'm5-transmission-short', type: 'short', module: 5, concepts: ['transmission', 'monetary-expansion'], difficulty: 2,
    prompt: 'Explain, step by step, how a cut in the cash rate affects real GDP and inflation. Mention who sets which interest rate.',
    modelAnswer: 'The RBA lowers its cash rate target. Commercial banks usually respond by lowering their lending rates, such as variable mortgage rates and business loan rates, although they set these themselves. Lower borrowing costs reduce repayments for households with variable-rate loans and make borrowing for spending and investment more attractive, so consumption and investment tend to rise. Aggregate demand shifts right. Real GDP rises in the short run and cyclical unemployment falls, while there is upward pressure on the price level. These effects take time, often a year or more.',
    rubric: [
      'States the RBA sets the cash rate target and banks set their own lending rates',
      'Links lower borrowing costs to higher consumption and/or investment',
      'States that AD shifts right (not SRAS)',
      'Gives the effects on real GDP (up) and the price level/inflation (upward pressure)',
      'Mentions lags or a qualification such as "other things being equal"',
    ],
    explain: 'A complete answer names each link in the chain rather than jumping from "rates fall" to "GDP rises".',
  },
  {
    id: 'm5-lag-fixed', type: 'mcq', module: 5, concepts: ['lags', 'transmission'], difficulty: 2,
    prompt: 'Which is one reason why a cash rate rise takes time to reduce household spending?',
    options: [
      'Some households have fixed-rate mortgages and pay higher rates only when the fixed term ends',
      'The RBA waits a year before changing the cash rate',
      'Banks are not allowed to change rates for 12 months',
      'Household spending does not depend on interest rates',
    ],
    answer: 0,
    explain: 'Transmission lags arise because loans reprice gradually, and because households and firms take time to adjust spending plans.',
    misconceptions: {
      1: 'The decision takes effect straight away. The lag is in how the economy responds.',
      3: 'Household spending does respond to interest rates, especially in Australia where most mortgages are variable.',
    },
  },
  {
    id: 'm5-rise-tf', type: 'tf', module: 5, concepts: ['monetary-contraction'], difficulty: 1,
    prompt: 'Other things being equal, a rise in the cash rate tends to reduce aggregate demand.',
    answer: true,
    explain: 'Higher borrowing costs tend to reduce consumption and investment, shifting AD left.',
  },

  // =====================================================================
  // Module 6 — Inflation
  // =====================================================================
  {
    id: 'm6-falling-inflation-misc', type: 'misconception', module: 6, concepts: ['inflation-vs-price-level'], difficulty: 1,
    prompt: 'Inflation falls from 6% to 3%. A friend says, "Great, prices are coming down." What is the correct interpretation?',
    options: [
      'Prices are falling by 3%',
      'Prices are still rising, but more slowly than before',
      'Prices are unchanged',
      'Prices are falling by 6%',
    ],
    answer: 1,
    explain: 'This is disinflation. A 3% inflation rate means the price level is still 3% higher than a year ago. Prices fall only if inflation is negative (deflation).',
    misconceptions: {
      0: 'A fall in inflation does not mean a fall in prices. Inflation of 3% means prices are rising by 3% a year.',
      2: 'Unchanged prices would mean 0% inflation, not 3%.',
      3: 'Neither number describes falling prices. Both 6% and 3% are rates of increase.',
    },
  },
  {
    id: 'm6-calc', type: 'mcq', module: 6, concepts: ['inflation-vs-price-level'], difficulty: 2,
    prompt: 'The price level index is 100 in year 1, 104 in year 2 and 107 in year 3. What was the inflation rate between year 2 and year 3?',
    options: ['About 2.9%', '3%', '7%', '4%'],
    answer: 0,
    explain: 'Inflation = (107 − 104) / 104 × 100 ≈ 2.9%. The index rose by 3 points from a base of 104.',
    misconceptions: {
      1: 'The index rose 3 points, but the percentage change is measured relative to 104, giving about 2.9%.',
      2: '7% is the change over two years, from 100 to 107.',
      3: '4% was inflation in the previous year.',
    },
  },
  {
    id: 'm6-one-price-tf', type: 'tf', module: 6, concepts: ['inflation-vs-price-level'], difficulty: 1,
    prompt: 'If the price of bananas triples after a cyclone, that alone shows the economy has an inflation problem.',
    answer: false,
    explain: 'One price rising is a change in a relative price. Inflation is a sustained rise in the general price level across the whole basket of goods and services.',
  },
  {
    id: 'm6-disinflation-term', type: 'term', module: 6, concepts: ['inflation-vs-price-level'], difficulty: 1,
    prompt: 'Which term describes a fall in the inflation rate while inflation stays above zero?',
    options: ['Deflation', 'Disinflation', 'Stagflation', 'Depreciation'],
    answer: 1,
    explain: 'Disinflation: prices still rise, but more slowly. Deflation is a fall in the price level.',
  },
  {
    id: 'm6-demand-pull', type: 'scenario', module: 6, concepts: ['inflation-types'], difficulty: 2,
    prompt: 'Household spending is very strong, unemployment is at a record low and businesses report they cannot keep up with orders. Inflation rises. What kind of inflation is this most likely to be?',
    options: ['Demand-pull inflation', 'Cost-push inflation', 'Deflation', 'Imported inflation only'],
    answer: 0,
    explain: 'AD is growing faster than capacity: output is high and prices are rising together, the signature of demand-pull inflation.',
    misconceptions: {
      1: 'Cost-push inflation comes with weaker output. Here output and employment are strong, which points to demand.',
    },
  },
  {
    id: 'm6-cost-push', type: 'scenario', module: 6, concepts: ['inflation-types', 'sras-shift'], difficulty: 2,
    prompt: 'World oil prices surge. Petrol and freight costs rise, inflation increases, and real GDP growth slows. What best describes this?',
    options: ['Cost-push inflation from a leftward shift of SRAS', 'Demand-pull inflation from a rightward shift of AD', 'A rightward shift of LRAS', 'Disinflation'],
    answer: 0,
    explain: 'Higher input costs shift SRAS left: prices rise while output falls.',
    misconceptions: {
      1: 'With demand-pull inflation output rises. Here output growth slows, which points to a supply shock.',
    },
  },
  {
    id: 'm6-match-terms', type: 'match', module: 6, concepts: ['inflation-vs-price-level'], difficulty: 2,
    prompt: 'Match each description of the CPI over a year with the correct term.',
    pairs: [
      ['The CPI rises from 100 to 104', 'Inflation'],
      ['Inflation falls from 5% to 2%', 'Disinflation'],
      ['The CPI falls from 100 to 99', 'Deflation'],
      ['Inflation 7% while unemployment rises and output stagnates', 'Stagflation'],
    ],
    explain: 'Keep the level (CPI) and the rate of change (inflation) separate in your mind.',
  },
  {
    id: 'm6-target', type: 'mcq', module: 6, concepts: ['institutions'], difficulty: 1,
    prompt: 'What is the RBA\'s inflation target?',
    options: ['0% inflation', '2–3% CPI inflation, aiming for the 2.5% midpoint', '5% inflation', 'Whatever inflation the Treasurer chooses each year'],
    answer: 1,
    explain: 'The RBA aims to keep annual CPI inflation between 2 and 3%, focusing on the midpoint, over time.',
    misconceptions: {
      0: 'A small positive rate gives a buffer against deflation and allows relative prices and wages to adjust more easily.',
    },
  },
  {
    id: 'm6-expectations', type: 'mcq', module: 6, concepts: ['expectations', 'sras-shift'], difficulty: 2,
    prompt: 'Workers and firms come to expect higher inflation next year, and wage and price setting builds this in. Other things being equal, what happens?',
    options: ['SRAS shifts up/left, raising inflation', 'AD shifts left', 'LRAS shifts right', 'Nothing, because expectations are not real'],
    answer: 0,
    explain: 'Expected inflation enters wage claims and pricing decisions, raising costs and shifting SRAS up. This is why central banks care about anchoring expectations.',
    misconceptions: {
      3: 'Expectations change real behaviour: wage claims, price setting and contracts.',
    },
  },
  {
    id: 'm6-term-pp', type: 'term', module: 6, concepts: ['purchasing-power'], difficulty: 1,
    prompt: 'Which term describes "how much a given amount of money can buy"?',
    options: ['Purchasing power', 'Disposable income', 'Productive capacity', 'Price level'],
    answer: 0,
    explain: 'Inflation reduces purchasing power: each dollar buys less.',
  },
  {
    id: 'm6-real-wage', type: 'mcq', module: 6, concepts: ['purchasing-power'], difficulty: 1,
    prompt: 'Your wage rises 3% over the year while inflation is 5%. What happened to your real wage?',
    options: ['It rose about 3%', 'It fell about 2%', 'It rose about 8%', 'It was unchanged'],
    answer: 1,
    explain: 'Real wage change ≈ nominal wage change − inflation = 3 − 5 = −2%. Your purchasing power fell.',
    misconceptions: {
      0: '3% is the nominal increase. Prices rose faster, so the wage buys less.',
    },
  },
  {
    id: 'm6-anchor-short', type: 'short', module: 6, concepts: ['expectations'], difficulty: 3,
    prompt: 'Explain why it matters whether inflation expectations are "anchored" to the RBA\'s target after an energy price shock.',
    modelAnswer: 'An energy price shock raises costs and shifts SRAS left, raising inflation for a time. If people believe the RBA will return inflation to 2–3%, they do not build higher inflation into future wage claims and prices, so the shock fades once energy prices stop rising. If expectations become unanchored, workers ask for larger pay rises and firms raise prices in anticipation, shifting SRAS up again and creating persistent inflation. The RBA would then need to tighten more, causing a larger rise in unemployment to bring inflation down.',
    rubric: [
      'Describes the initial cost-push effect of the shock (SRAS left / higher inflation)',
      'Explains that anchored expectations stop the shock feeding into wages and prices (no second-round effects)',
      'Explains that unanchored expectations make inflation persistent',
      'Notes the higher output or unemployment cost of restoring low inflation once expectations rise',
    ],
    explain: 'In the game, inflation expectations are pulled towards the target each quarter; the strength of that pull is the anchoring.',
  },

  // =====================================================================
  // Module 7 — Unemployment and the business cycle
  // =====================================================================
  {
    id: 'm7-types-match', type: 'match', module: 7, concepts: ['unemployment-types'], difficulty: 1,
    prompt: 'Match each situation with the type of unemployment.',
    pairs: [
      ['A café lays off staff because customers stop spending during a recession', 'Cyclical unemployment'],
      ['A former car-factory worker lacks the skills for local health-care jobs', 'Structural unemployment'],
      ['A graduate spends six weeks searching for a first job', 'Frictional unemployment'],
    ],
    explain: 'Cyclical: weak demand. Structural: mismatch of skills or location. Frictional: search time.',
  },
  {
    id: 'm7-factory', type: 'mcq', module: 7, concepts: ['unemployment-types'], difficulty: 1,
    prompt: 'A coal-fired power station closes permanently, and many workers in the town cannot find jobs that match their skills. This is mainly:',
    options: ['Cyclical unemployment', 'Structural unemployment', 'Frictional unemployment', 'Not unemployment'],
    answer: 1,
    explain: 'A lasting change in the structure of the economy has left workers whose skills and location do not match available jobs.',
    misconceptions: {
      0: 'Cyclical unemployment comes from economy-wide weak demand and recovers when demand recovers. This closure is permanent.',
      2: 'Frictional unemployment is short-term search. These workers need retraining or relocation.',
    },
  },
  {
    id: 'm7-structural-tf', type: 'tf', module: 7, concepts: ['unemployment-types', 'supply-side'], difficulty: 2,
    prompt: 'Expansionary demand-side policy is the most effective way to reduce structural unemployment.',
    answer: false,
    explain: 'Demand stimulus mainly reduces cyclical unemployment. Structural unemployment usually needs supply-side measures such as training, relocation support or labour-market reform. Extra demand may mainly raise inflation.',
  },
  {
    id: 'm7-cycle-seq', type: 'sequence', module: 7, concepts: ['business-cycle'], difficulty: 1,
    prompt: 'Starting from the bottom of a downturn, put the phases of the business cycle in order.',
    items: ['Trough', 'Expansion', 'Peak', 'Contraction'],
    explain: 'The cycle runs trough → expansion → peak → contraction → trough. Real cycles are irregular in length and size.',
  },
  {
    id: 'm7-okun', type: 'mcq', module: 7, concepts: ['okun'], difficulty: 2,
    prompt: 'In this game, Okun\'s coefficient is 0.6. The natural rate is 4.5% and the output gap is −2%. Roughly where will unemployment settle?',
    options: ['About 3.3%', 'About 4.5%', 'About 5.7%', 'About 6.5%'],
    answer: 2,
    explain: 'Cyclical unemployment ≈ 0.6 × 2 = 1.2 percentage points, so unemployment ≈ 4.5 + 1.2 = 5.7%.',
    misconceptions: {
      0: 'A negative output gap raises unemployment above the natural rate, not below it.',
      1: '4.5% is the natural rate, which applies when the output gap is zero.',
    },
  },
  {
    id: 'm7-recession-type', type: 'scenario', module: 7, concepts: ['unemployment-types', 'business-cycle'], difficulty: 1,
    prompt: 'A sharp fall in household spending tips the economy into recession. Which type of unemployment rises most?',
    options: ['Cyclical', 'Structural', 'Frictional', 'None, because unemployment does not change in recessions'],
    answer: 0,
    explain: 'Weaker aggregate demand reduces production and hiring: cyclical unemployment rises.',
  },
  {
    id: 'm7-term-natural', type: 'term', module: 7, concepts: ['unemployment-types'], difficulty: 2,
    prompt: 'Which term means "the unemployment rate when output is at potential and inflation is stable, equal to frictional plus structural unemployment"?',
    options: ['Cyclical unemployment', 'Natural rate of unemployment', 'Participation rate', 'Output gap'],
    answer: 1,
    explain: 'The natural rate excludes cyclical unemployment and can change over time.',
  },
  {
    id: 'm7-zero-misc', type: 'misconception', module: 7, concepts: ['unemployment-types'], difficulty: 2,
    prompt: 'A candidate promises: "We will use spending and low interest rates to get unemployment to zero." What is the main problem?',
    options: [
      'Nothing, because demand policy can remove all unemployment',
      'Some frictional and structural unemployment always exists; pushing unemployment well below the natural rate with demand policy tends to raise inflation',
      'Unemployment can only be reduced by the RBA, not the government',
      'Unemployment is always zero in a recession',
    ],
    answer: 1,
    explain: 'Demand policy targets cyclical unemployment. Pushing beyond the natural rate creates a positive output gap and inflationary pressure.',
    misconceptions: {
      0: 'Demand policy cannot remove frictional or structural unemployment without adding to inflation.',
      2: 'Both fiscal and monetary policy affect demand and cyclical unemployment.',
    },
  },
  {
    id: 'm7-labour-force', type: 'mcq', module: 7, concepts: ['unemployment-types'], difficulty: 1,
    prompt: 'Which person is counted as unemployed?',
    options: [
      'A retiree who is not looking for work',
      'A full-time student who does not want a job',
      'A person without work who is applying for jobs and could start next week',
      'A person working 10 hours a week who wants more hours',
    ],
    answer: 2,
    explain: 'To be unemployed you must be without work, available and actively looking. The part-time worker is employed (but underemployed).',
    misconceptions: {
      0: 'People not looking for work are outside the labour force, not unemployed.',
      3: 'Working even one hour a week counts as employed. Wanting more hours makes this person underemployed.',
    },
  },
  {
    id: 'm7-demand-structural-short', type: 'short', module: 7, concepts: ['unemployment-types', 'supply-side'], difficulty: 2,
    prompt: 'Explain why demand-side policies mainly reduce cyclical unemployment, and what kind of policy might be needed for structural unemployment.',
    modelAnswer: 'Cyclical unemployment occurs because aggregate demand is too weak, so firms produce less and need fewer workers. Raising AD through fiscal or monetary stimulus increases production and hiring, closing the output gap. Structural unemployment happens because workers\' skills or locations do not match available jobs, so extra demand does not create jobs these workers can fill; it mainly adds to inflationary pressure once the economy is near capacity. Supply-side policies such as retraining, apprenticeships, relocation assistance or better job-matching services are needed to reduce structural unemployment.',
    rubric: [
      'Defines cyclical unemployment as caused by weak aggregate demand',
      'Explains how higher AD reduces cyclical unemployment',
      'Defines structural unemployment as a mismatch of skills or location',
      'Explains why demand stimulus does not fix the mismatch and may raise inflation',
      'Names a suitable supply-side policy',
    ],
    explain: 'Matching the tool to the cause of unemployment is a core skill in this game.',
  },

  // =====================================================================
  // Module 8 — Policy trade-offs
  // =====================================================================
  {
    id: 'm8-stagflation-cause', type: 'mcq', module: 8, concepts: ['stagflation'], difficulty: 1,
    prompt: 'What is the most common cause of stagflation in the AD–AS model?',
    options: ['A leftward shift of SRAS caused by an adverse supply shock', 'A rightward shift of AD', 'A rightward shift of LRAS', 'A cut in the cash rate'],
    answer: 0,
    explain: 'An adverse supply shock raises the price level while reducing output, giving higher inflation together with higher unemployment.',
    misconceptions: {
      1: 'A rightward AD shift raises both output and prices; it does not cause stagnation.',
    },
  },
  {
    id: 'm8-stagflation-misc', type: 'misconception', module: 8, concepts: ['stagflation', 'policy-mix'], difficulty: 2,
    prompt: 'During stagflation, a commentator says: "Just stimulate demand. That will fix both problems." What is wrong with this?',
    options: [
      'Nothing: stimulus lowers both inflation and unemployment',
      'Stimulating AD would support output and jobs but push inflation even higher',
      'Stimulus has no effect during stagflation',
      'Stimulus would lower inflation but raise unemployment',
    ],
    answer: 1,
    explain: 'Demand management moves output and prices in the same direction. With a supply shock, helping one objective worsens the other. This is the classic limitation of demand management.',
    misconceptions: {
      0: 'Higher AD raises the price level as well as output. It cannot lower inflation.',
      3: 'That describes contractionary policy, not stimulus.',
    },
  },
  {
    id: 'm8-lags-match', type: 'match', module: 8, concepts: ['lags'], difficulty: 2,
    prompt: 'Match each example with the type of policy lag.',
    pairs: [
      ['GDP data for a quarter are published two months after it ends and later revised', 'Recognition lag'],
      ['A stimulus package must pass through Parliament before money is spent', 'Implementation lag'],
      ['A cash rate rise takes over a year to have its peak effect on inflation', 'Transmission lag'],
    ],
    explain: 'Recognition: seeing the problem. Implementation: deciding and starting. Transmission: the policy working through the economy.',
  },
  {
    id: 'm8-lags-seq', type: 'sequence', module: 8, concepts: ['lags'], difficulty: 1,
    prompt: 'Put these policy lags in the order they occur.',
    items: ['Recognition lag', 'Implementation lag', 'Transmission lag'],
    explain: 'First the problem must be recognised, then policy decided and put in place, then the economy responds.',
  },
  {
    id: 'm8-impl-lag', type: 'mcq', module: 8, concepts: ['lags'], difficulty: 2,
    prompt: 'Which lag is usually much longer for discretionary fiscal policy than for monetary policy?',
    options: ['Implementation lag', 'Recognition lag', 'Transmission lag', 'None: they are always equal'],
    answer: 0,
    explain: 'The RBA can change the cash rate at its next meeting. New spending or tax measures often need a Budget, legislation and project planning.',
    misconceptions: {
      1: 'Both policymakers rely on the same data, so recognition lags are similar.',
      2: 'Monetary transmission lags are long; fiscal purchases can affect demand quickly once spending starts.',
    },
  },
  {
    id: 'm8-excess-stimulus', type: 'scenario', module: 8, concepts: ['fiscal-expansion', 'phillips'], difficulty: 2,
    prompt: 'Unemployment is already at its natural rate and output is at potential. The government announces a large spending package. What is the most likely short-run outcome?',
    options: [
      'A small rise in output and a large rise in inflation',
      'A large fall in structural unemployment with no inflation',
      'A fall in the price level',
      'A permanent rise in potential output',
    ],
    answer: 0,
    explain: 'With little spare capacity, SRAS is steep. Extra demand mostly raises prices. Excessive stimulus can also prompt the RBA to raise rates.',
    misconceptions: {
      1: 'Demand stimulus does not fix structural unemployment, and near capacity it is inflationary.',
      3: 'Unless the spending raises productive capacity (for example good infrastructure), potential output does not change.',
    },
  },
  {
    id: 'm8-stagflation-policy', type: 'policy', module: 8, concepts: ['stagflation', 'supply-side'], difficulty: 3,
    prompt: 'The economy has 6% inflation and rising unemployment after a lasting rise in energy costs. Which approach is most likely to improve BOTH inflation and output over the medium term?',
    options: [
      'Policies that lower energy costs or raise productive capacity, with moderate demand settings in the meantime',
      'A large cut in the cash rate',
      'A large rise in the cash rate and big spending cuts at the same time',
      'Doubling transfer payments',
    ],
    answer: 0,
    explain: 'A supply problem is best addressed on the supply side. Demand tools can only trade one objective against the other; supply-side measures shift SRAS/LRAS right, lowering prices and raising output together, though they take time.',
    misconceptions: {
      1: 'A rate cut supports output but adds to inflation.',
      2: 'Heavy tightening lowers inflation but deepens the downturn and raises unemployment.',
      3: 'Larger transfers raise AD, which adds to inflation.',
    },
  },
  {
    id: 'm8-phillips-tf', type: 'tf', module: 8, concepts: ['phillips', 'expectations'], difficulty: 3,
    prompt: 'According to the expectations-augmented Phillips curve, a government can permanently keep unemployment below its natural rate by accepting permanently higher inflation.',
    answer: false,
    explain: 'Once people expect the higher inflation, wages and prices adjust and unemployment returns to its natural rate. Keeping unemployment below it requires ever-rising inflation. There is no long-run trade-off.',
  },
  {
    id: 'm8-policy-conflict', type: 'mcq', module: 8, concepts: ['policy-mix'], difficulty: 2,
    prompt: 'The government launches a large fiscal stimulus while the RBA is raising the cash rate to fight inflation. What is the most likely effect?',
    options: [
      'The two policies partly offset each other, and the cash rate may need to rise further',
      'They reinforce each other, causing a large fall in inflation',
      'Fiscal policy has no effect when the RBA is active',
      'The exchange rate must fall',
    ],
    answer: 0,
    explain: 'Fiscal policy pushes AD right while monetary policy pushes it left. Uncoordinated policy can mean higher interest rates than otherwise.',
    misconceptions: {
      1: 'They push in opposite directions, so they do not reinforce each other.',
    },
  },
  {
    id: 'm8-overtightening', type: 'mcq', module: 8, concepts: ['monetary-contraction', 'lags'], difficulty: 2,
    prompt: 'Inflation is falling back towards target, but the RBA keeps raising the cash rate because recent inflation figures are still high. What is the main risk?',
    options: [
      'Because of lags, policy is tightened too far, causing an unnecessary rise in unemployment',
      'Inflation will rise sharply',
      'The budget will move into surplus',
      'Potential output will rise',
    ],
    answer: 0,
    explain: 'Published inflation reflects past conditions. Because of transmission lags, rate rises already made are still working; adding more risks excessive monetary tightening.',
    misconceptions: {
      1: 'Raising rates further reduces demand; the risk is too little inflation and too much unemployment, not an inflation surge.',
      2: 'The budget is set by the government, not the RBA. Weaker activity would, if anything, worsen the budget.',
      3: 'Monetary tightening does not raise productive capacity; it reduces demand.',
    },
  },
  {
    id: 'm8-stagflation-short', type: 'short', module: 8, concepts: ['stagflation', 'policy-mix'], difficulty: 3,
    prompt: 'Using the AD–AS model, explain why stagflation presents a dilemma for policymakers who rely only on demand management.',
    modelAnswer: 'Stagflation usually follows an adverse supply shock that shifts SRAS to the left, raising the price level and lowering real GDP, so inflation and unemployment both rise. Demand management shifts AD. If policymakers stimulate demand to support output and jobs, AD shifts right and the price level rises further. If they tighten to fight inflation, AD shifts left and output falls further, raising unemployment. Either way one objective gets worse, so policymakers must choose the trade-off, while supply-side measures or the fading of the shock are needed to improve both.',
    rubric: [
      'Identifies an adverse supply shock / leftward SRAS shift as the cause',
      'States that stagflation means higher prices and lower output (higher unemployment) together',
      'Explains the effect of expansionary demand policy (output up, prices up further)',
      'Explains the effect of contractionary demand policy (prices down, output down further)',
      'Concludes there is a trade-off, and mentions supply-side options or time',
    ],
    explain: 'This is a good example of the limits of demand management.',
  },

  // =====================================================================
  // Module 9 — Supply-side policy
  // =====================================================================
  {
    id: 'm9-shifts', type: 'mcq', module: 9, concepts: ['supply-side', 'lras'], difficulty: 1,
    prompt: 'A successful long-term training programme mainly shifts which curve in the long run?',
    options: ['LRAS to the right', 'AD to the left', 'SRAS to the left', 'LRAS to the left'],
    answer: 0,
    explain: 'Better skills increase productive capacity, shifting LRAS right. While it is being funded, the programme also adds a little to AD.',
    misconceptions: {
      1: 'Training spending adds to G, so if anything AD shifts right in the short run, not left.',
      2: 'Training does not raise production costs; better skills tend to lower costs per unit of output.',
      3: 'Better skills raise productive capacity, so LRAS shifts right, not left.',
    },
  },
  {
    id: 'm9-infra-tf', type: 'tf', module: 9, concepts: ['supply-side', 'fiscal-expansion'], difficulty: 2,
    prompt: 'Government spending on a new rail line raises aggregate demand while it is being built, and can raise potential output once it is finished.',
    answer: true,
    explain: 'Construction spending is part of G, so AD rises in the short run. If the project is useful, the finished infrastructure raises productivity and shifts LRAS right.',
  },
  {
    id: 'm9-training-scenario', type: 'scenario', module: 9, concepts: ['supply-side', 'unemployment-types'], difficulty: 2,
    prompt: 'The government funds a large programme to train workers in trades that are in shortage. In this game, what is the main long-run effect?',
    options: [
      'Structural unemployment and the natural rate tend to fall, and potential output rises',
      'Cyclical unemployment rises',
      'The price level falls immediately',
      'Exports fall',
    ],
    answer: 0,
    explain: 'Training reduces skills mismatch and builds human capital, with a lag of a year or more. The natural rate falls and potential output rises.',
    misconceptions: {
      2: 'Supply-side effects arrive slowly. In the first quarters the spending adds to demand.',
    },
  },
  {
    id: 'm9-identify', type: 'mcq', module: 9, concepts: ['supply-side', 'demand-vs-supply'], difficulty: 1,
    prompt: 'Which of these is a supply-side policy?',
    options: ['Funding research and development to raise productivity', 'A one-off cash payment to households', 'Cutting the cash rate', 'A temporary GST holiday'],
    answer: 0,
    explain: 'R&D aims to raise productivity and productive capacity. The other options mainly change spending.',
    misconceptions: {
      1: 'A cash payment is a transfer that raises disposable income and consumption: a demand-side measure.',
      2: 'The cash rate works through borrowing and spending: a demand-side tool.',
      3: 'A GST holiday mainly changes the timing and level of consumer spending.',
    },
  },
  {
    id: 'm9-quickfix-misc', type: 'misconception', module: 9, concepts: ['supply-side', 'lags'], difficulty: 2,
    prompt: 'An adviser says: "We are in a deep recession, so let\'s rely on an R&D programme to restore jobs by next quarter." What is the main flaw?',
    options: [
      'Supply-side policies raise capacity slowly, while a recession is a shortfall of demand that needs faster demand-side support',
      'R&D always reduces potential output',
      'R&D spending is not part of government spending',
      'There is no flaw',
    ],
    answer: 0,
    explain: 'Supply-side policy is for long-run growth. A recession means spare capacity already exists; adding more capacity does not create the missing demand.',
    misconceptions: {
      2: 'Government-funded R&D does count as spending and adds slightly to AD, but its main purpose and effect are long-run.',
      3: 'Timing and the type of problem both matter. Supply-side measures are not a quick fix for a demand shortfall.',
    },
  },
  {
    id: 'm9-shortage-policy', type: 'policy', module: 9, concepts: ['supply-side', 'unemployment-types'], difficulty: 2,
    prompt: 'Unemployment is low overall, but many vacancies for nurses and electricians remain unfilled and wage pressure in these jobs is adding to inflation. Which policy best targets the cause?',
    options: ['Expand training places in these occupations', 'Cut the cash rate', 'Increase transfer payments', 'Cut income tax'],
    answer: 0,
    explain: 'The problem is a supply-side skills shortage. Training (and skilled migration) raise supply in these occupations. Demand stimulus would add to inflationary pressure.',
    misconceptions: {
      1: 'A rate cut raises demand, worsening the shortage and inflation.',
      2: 'Higher transfers raise demand rather than skills.',
      3: 'A broad tax cut mainly raises demand in the short run.',
    },
  },
  {
    id: 'm9-match-channels', type: 'match', module: 9, concepts: ['supply-side'], difficulty: 2,
    prompt: 'Match each supply-side programme with its main channel in this game.',
    pairs: [
      ['Infrastructure programme', 'Builds public capital, raising potential output'],
      ['Training programme', 'Builds human capital and lowers structural unemployment'],
      ['Research programme', 'Raises the growth rate of productivity'],
    ],
    explain: 'All three also add to government purchases, and so to AD, while being funded.',
  },
  {
    id: 'm9-term-hc', type: 'term', module: 9, concepts: ['supply-side'], difficulty: 1,
    prompt: 'Which term describes the skills, knowledge and health of the workforce?',
    options: ['Human capital', 'Public capital', 'Disposable income', 'Purchasing power'],
    answer: 0,
    explain: 'Education and training build human capital, raising labour productivity.',
  },
  {
    id: 'm9-infra-short', type: 'short', module: 9, concepts: ['supply-side', 'fiscal-expansion'], difficulty: 3,
    prompt: 'A government announces a major infrastructure programme. Distinguish its short-run demand effect from its long-run supply effect, using AD and LRAS.',
    modelAnswer: 'In the short run, the programme is extra government purchases, so AD shifts to the right. Real GDP rises and cyclical unemployment falls, with upward pressure on the price level, especially if the economy is near capacity. In the long run, once projects are complete, the extra public capital (better transport, energy or communications) raises productivity and productive capacity, shifting LRAS to the right. This allows higher output without additional inflationary pressure. The supply effect takes years and depends on choosing projects with high returns.',
    rubric: [
      'Identifies the short-run effect as higher G and a rightward AD shift',
      'States short-run effects on output/unemployment and prices',
      'Identifies the long-run effect as higher productive capacity and a rightward LRAS shift',
      'Notes the time difference (lags) between the two effects',
      'Mentions a qualification such as project quality or crowding out near capacity',
    ],
    explain: 'In the game you can watch AD shift first, and LRAS move later as public capital accumulates.',
  },

  // =====================================================================
  // Module 10 — The open economy
  // =====================================================================
  {
    id: 'm10-depreciation', type: 'mcq', module: 10, concepts: ['exchange-rate'], difficulty: 1,
    prompt: 'The Australian dollar depreciates from US$0.70 to US$0.62. Other things being equal, what happens to Australian exports?',
    options: ['They tend to rise, because Australian goods become cheaper for foreign buyers', 'They tend to fall, because the AUD is weaker', 'They are unaffected', 'They rise only if the RBA cuts rates'],
    answer: 0,
    explain: 'A weaker AUD lowers the foreign-currency price of Australian goods and services, making them more competitive.',
    misconceptions: {
      1: 'A weaker currency makes exports cheaper for foreigners, which tends to increase them.',
    },
  },
  {
    id: 'm10-cut-aud', type: 'mcq', module: 10, concepts: ['exchange-rate', 'monetary-expansion'], difficulty: 2,
    prompt: 'With a floating exchange rate, the RBA cuts the cash rate while overseas interest rates are unchanged. What tends to happen to the AUD?',
    options: ['It tends to depreciate', 'It tends to appreciate', 'It is fixed by the RBA', 'It must stay unchanged'],
    answer: 0,
    explain: 'Lower Australian interest rates make Australian assets less attractive to investors, so demand for AUD falls. This adds an exchange-rate channel to monetary transmission.',
    misconceptions: {
      2: 'Australia has a floating exchange rate. The RBA does not fix the AUD.',
    },
  },
  {
    id: 'm10-tot-tf', type: 'tf', module: 10, concepts: ['terms-of-trade'], difficulty: 1,
    prompt: 'A rise in Australia\'s terms of trade means export prices have risen relative to import prices.',
    answer: true,
    explain: 'Terms of trade = export prices ÷ import prices. A rise means each unit of exports buys more imports, raising national income.',
  },
  {
    id: 'm10-china-scenario', type: 'scenario', module: 10, concepts: ['open-economy', 'terms-of-trade', 'exchange-rate'], difficulty: 2,
    prompt: 'A slowdown in China cuts demand for iron ore and its price falls sharply. Other things being equal, which outcome is most likely for Australia?',
    options: [
      'Exports and the terms of trade fall, AD shifts left, and the AUD tends to depreciate',
      'Exports rise and the AUD appreciates',
      'Only China is affected',
      'SRAS shifts right, lowering the price level',
    ],
    answer: 0,
    explain: 'Lower export volumes and prices reduce national income and AD. The AUD tends to fall with commodity prices, which partly cushions the shock.',
    misconceptions: {
      1: 'Lower commodity demand reduces exports and tends to weaken, not strengthen, the AUD.',
    },
  },
  {
    id: 'm10-strong-dollar-misc', type: 'misconception', module: 10, concepts: ['exchange-rate'], difficulty: 2,
    prompt: 'Someone says: "A strong Australian dollar is always good for the economy." What is the best response?',
    options: [
      'A strong AUD makes imports cheaper and helps hold down inflation, but makes exporters and import-competing firms less competitive',
      'A strong AUD always increases exports',
      'A strong AUD always causes inflation',
      'The exchange rate has no effect on the economy',
    ],
    answer: 0,
    explain: 'An appreciation has winners and losers: consumers and importers gain, while exporters, tourism and import-competing industries lose. Whether it is "good" depends on the situation.',
    misconceptions: {
      1: 'A stronger AUD makes Australian goods dearer for foreigners, which tends to reduce exports.',
      2: 'A stronger AUD lowers import prices, which tends to reduce inflation.',
    },
  },
  {
    id: 'm10-match', type: 'match', module: 10, concepts: ['exchange-rate', 'terms-of-trade', 'open-economy'], difficulty: 2,
    prompt: 'Match each term with its meaning.',
    pairs: [
      ['Appreciation', 'The AUD buys more foreign currency than before'],
      ['Depreciation', 'The AUD buys less foreign currency than before'],
      ['Terms of trade', 'Export prices relative to import prices'],
      ['Net exports', 'Exports minus imports'],
    ],
    explain: 'These terms describe how Australia connects with the world economy.',
  },
  {
    id: 'm10-term-tot', type: 'term', module: 10, concepts: ['terms-of-trade'], difficulty: 1,
    prompt: 'Which term means "the ratio of the prices of a country\'s exports to the prices of its imports"?',
    options: ['Exchange rate', 'Terms of trade', 'Net exports', 'Current account'],
    answer: 1,
    explain: 'Australia\'s terms of trade are driven heavily by commodity prices.',
  },
  {
    id: 'm10-import-prices', type: 'mcq', module: 10, concepts: ['exchange-rate', 'inflation-types'], difficulty: 2,
    prompt: 'A large depreciation of the AUD tends to affect Australian inflation by:',
    options: ['Raising import prices, which adds to inflation', 'Lowering import prices, which reduces inflation', 'Having no effect on prices', 'Lowering the price of exports in AUD'],
    answer: 0,
    explain: 'Imported goods and inputs cost more in AUD. Some of this passes through to consumer prices. Higher net exports also add to demand.',
    misconceptions: {
      1: 'That describes an appreciation. A depreciation means each AUD buys less foreign currency, so imports cost more.',
      2: 'Many goods in the CPI basket are imported or use imported inputs, so the exchange rate does affect prices.',
      3: 'A depreciation tends to raise the AUD price of exports priced in US dollars, such as commodities.',
    },
  },
  {
    id: 'm10-cushion-short', type: 'short', module: 10, concepts: ['exchange-rate', 'terms-of-trade'], difficulty: 3,
    prompt: 'Explain how a floating exchange rate can act as a "shock absorber" when world commodity prices fall sharply.',
    modelAnswer: 'A fall in commodity prices reduces Australia\'s export income and terms of trade, which lowers national income and shifts AD left. Because foreign demand for AUD to buy Australian commodities falls, the AUD tends to depreciate. A lower AUD makes other Australian exports, such as education, tourism and manufactures, cheaper for foreigners and makes imports dearer, encouraging spending to switch towards Australian-made goods. This raises net exports and partly offsets the fall in AD. The cost is higher import prices, which add to inflation for a time.',
    rubric: [
      'States that falling commodity prices reduce export income / terms of trade and AD',
      'States that the AUD tends to depreciate',
      'Explains how depreciation raises other exports and/or reduces imports',
      'Concludes that this partly offsets the fall in AD',
      'Notes a cost such as higher import prices',
    ],
    explain: 'In Policymaker mode the AUD floats, and you can watch this cushion working.',
  },
  {
    id: 'm10-open-seq', type: 'sequence', module: 10, concepts: ['exchange-rate', 'monetary-expansion', 'open-economy'], difficulty: 2,
    prompt: 'Put the exchange-rate channel of a cash rate cut in order.',
    items: [
      'The RBA lowers the cash rate',
      'Australian interest rates fall relative to overseas rates',
      'The Australian dollar tends to depreciate',
      'Australian exports become cheaper abroad and imports dearer at home',
      'Net exports rise and aggregate demand increases',
    ],
    explain: 'This channel adds to the domestic interest-rate channel in a small open economy with a floating currency.',
  },

  // =====================================================================
  // Module 11 — Independent economic management (capstone)
  // =====================================================================
  {
    id: 'm11-recession-mix', type: 'policy', module: 11, concepts: ['diagnosis', 'policy-mix'], difficulty: 2,
    prompt: 'Real GDP has fallen for two quarters, unemployment is rising quickly and inflation is 1% and falling. Which policy mix is most appropriate?',
    options: [
      'Lower the cash rate and use temporary fiscal stimulus',
      'Raise the cash rate and cut spending',
      'Raise the cash rate and cut taxes',
      'Do nothing, because inflation is low',
    ],
    answer: 0,
    explain: 'A demand-driven recession with low inflation calls for expansionary monetary and fiscal policy working in the same direction.',
    misconceptions: {
      1: 'Both measures reduce AD and would deepen the recession.',
      2: 'These measures pull in opposite directions and partly cancel out.',
      3: 'Low inflation removes the main reason to hold back; rising cyclical unemployment calls for action.',
    },
  },
  {
    id: 'm11-overheat', type: 'policy', module: 11, concepts: ['diagnosis', 'monetary-contraction', 'fiscal-contraction'], difficulty: 2,
    prompt: 'Growth is 4.5%, unemployment is 3.4%, inflation is 4.8% and rising, and the output gap is +2.5%. What is the best response?',
    options: [
      'Raise the cash rate and avoid adding fiscal stimulus',
      'Cut the cash rate to keep growth strong',
      'Increase transfers to help households with living costs',
      'Fund a large new spending programme',
    ],
    answer: 0,
    explain: 'The economy is overheating: demand-pull inflation. Contractionary monetary policy, supported by a restrained budget, lowers AD and inflation.',
    misconceptions: {
      1: 'Cutting rates adds to demand when the economy is already above capacity.',
      2: 'Higher transfers raise AD and add to inflation, though targeted help may be justified for other reasons.',
      3: 'Extra spending adds to an already positive output gap.',
    },
  },
  {
    id: 'm11-diagnose-stag', type: 'scenario', module: 11, concepts: ['diagnosis', 'stagflation'], difficulty: 2,
    prompt: 'The latest data: real GDP growth 0.3%, CPI inflation 6.1%, unemployment rising from 4.5% to 5.4%, after a global energy crisis. What is the best diagnosis?',
    options: ['Stagflation caused by an adverse supply shock', 'Demand-pull inflation from strong spending', 'A recession caused by excessive monetary tightening alone', 'Deflation'],
    answer: 0,
    explain: 'High inflation together with weak growth and rising unemployment, following an energy shock, points to a leftward SRAS shift.',
    misconceptions: {
      1: 'Demand-pull inflation comes with strong growth and falling unemployment, not weak growth and rising unemployment.',
      3: 'Inflation is 6.1%, so prices are rising quickly.',
    },
  },
  {
    id: 'm11-uncertain', type: 'mcq', module: 11, concepts: ['lags', 'diagnosis'], difficulty: 3,
    prompt: 'The data are mixed and your estimate of the output gap is uncertain. Given long and variable policy lags, which approach is usually most sensible?',
    options: [
      'Move policy gradually and watch how the economy responds',
      'Make the largest possible change immediately',
      'Change policy every quarter in opposite directions',
      'Never change policy',
    ],
    answer: 0,
    explain: 'With uncertainty about where the economy is and lags in how policy works, gradual adjustment reduces the risk of overshooting. (In a clear crisis, faster action can be justified.)',
    misconceptions: {
      1: 'Large changes based on uncertain data risk overshooting because their effects arrive later.',
      2: 'Reversing direction often adds noise and confusion, and lags mean effects overlap.',
    },
  },
  {
    id: 'm11-brief-short', type: 'short', module: 11, concepts: ['diagnosis', 'policy-mix'], difficulty: 3,
    prompt: 'Write a brief (5–7 sentences) to the Treasurer recommending a fiscal stance for the next year when inflation is 3.8% and falling, unemployment is 4.6% and the RBA is holding the cash rate steady. Justify your recommendation.',
    modelAnswer: 'Inflation is above the 2–3% target but falling, and unemployment is close to the estimated natural rate, so the economy is near capacity. I recommend a broadly neutral to slightly restrained fiscal stance for the next year. Large new stimulus would add to demand while inflation is still above target and could force the RBA to keep rates higher for longer. Sharp cuts are not needed because inflation is already easing and unemployment is not low enough to signal overheating. Any new spending should prioritise supply-side measures, such as training and infrastructure, that raise productive capacity over time, and be offset elsewhere in the Budget. We should review the stance as new data arrive, recognising that our estimates of the natural rate and the output gap are uncertain.',
    rubric: [
      'Diagnoses the situation correctly using inflation relative to target and unemployment relative to the natural rate',
      'Makes a clear recommendation (expansionary, neutral or contractionary)',
      'Justifies it with reference to aggregate demand and inflationary pressure',
      'Considers coordination with monetary policy (the RBA)',
      'Mentions supply-side priorities, uncertainty or lags',
    ],
    explain: 'There is more than one defensible answer; what matters is a clear diagnosis and a justification that follows from it.',
  },
  {
    id: 'm11-structural-policy', type: 'policy', module: 11, concepts: ['diagnosis', 'unemployment-types', 'supply-side'], difficulty: 3,
    prompt: 'Inflation is at 2.5%, the output gap is close to zero, but unemployment is 6% because the natural rate has risen after a major industry closed. What is the most appropriate response?',
    options: [
      'Supply-side measures such as retraining and job-matching to lower the natural rate',
      'A large cut in the cash rate',
      'A large increase in government purchases',
      'Raise the cash rate to lower inflation further',
    ],
    answer: 0,
    explain: 'With no output gap, the unemployment is structural. Demand stimulus would mainly add to inflation; supply-side measures target the mismatch.',
    misconceptions: {
      1: 'With output at potential, a rate cut would mostly push inflation above target.',
      2: 'Extra purchases would create a positive output gap and inflationary pressure.',
      3: 'Inflation is already at the midpoint of the target, and tightening would add cyclical unemployment.',
    },
  },
  {
    id: 'm11-green-misc', type: 'misconception', module: 11, concepts: ['lags', 'diagnosis'], difficulty: 2,
    prompt: 'A player cuts the cash rate and, next quarter, unemployment falls. They conclude: "My policy worked straight away." What is the main problem with this reasoning?',
    options: [
      'Monetary policy acts with lags, and other factors (earlier policy, shocks, recovery already under way) may explain the change',
      'Rate cuts always raise unemployment',
      'Unemployment never changes in one quarter',
      'There is no problem: correlation always proves causation',
    ],
    answer: 0,
    explain: 'One quarter\'s data cannot prove a policy worked. Effects build over time, and many things change at once. The game\'s preview and comparison tools help separate the policy effect from everything else.',
    misconceptions: {
      1: 'Rate cuts tend to lower unemployment over time, other things being equal.',
      3: 'Two things happening one after the other does not show that one caused the other.',
    },
  },
  {
    id: 'm11-housing-apra', type: 'scenario', module: 11, concepts: ['macroprudential', 'institutions'], difficulty: 3,
    prompt: 'Inflation is on target and unemployment is at its natural rate, but household debt and dwelling prices are rising very fast. Which institution and tool most directly targets the financial-stability risk?',
    options: [
      'APRA tightening lending standards, such as raising the serviceability buffer',
      'The RBA cutting the cash rate',
      'The Treasurer increasing transfer payments',
      'The Fair Work Commission lowering the minimum wage',
    ],
    answer: 0,
    explain: 'Macroprudential tools let APRA target risky lending directly, without raising the cash rate for the whole economy when inflation is already on target.',
    misconceptions: {
      1: 'Cutting rates would encourage more borrowing and higher dwelling prices.',
      2: 'Transfers do not address lending risk.',
    },
  },
  {
    id: 'm11-both-expand-tf', type: 'tf', module: 11, concepts: ['policy-mix', 'phillips'], difficulty: 2,
    prompt: 'If both fiscal and monetary policy are strongly expansionary when output is already at potential, inflation tends to rise.',
    answer: true,
    explain: 'Both shift AD right. With no spare capacity, most of the effect is on prices, opening a positive output gap.',
  },
  {
    id: 'm11-loop-seq', type: 'sequence', module: 11, concepts: ['diagnosis'], difficulty: 1,
    prompt: 'Put the steps of good economic management in order.',
    items: [
      'Observe the economy and examine the statistics',
      'Diagnose the main problem (demand or supply, cyclical or structural)',
      'Formulate a policy and predict its effects',
      'Implement the policy',
      'Advance time and observe the consequences',
      'Investigate why outcomes occurred and revise the strategy',
    ],
    explain: 'Prediction before implementation, and investigation afterwards, is what separates economic reasoning from trial and error.',
  },
];

export const QUESTION_BY_ID = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));
