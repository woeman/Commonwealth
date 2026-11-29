// Short guided tutorials for Foundations modules 1, 2, 3, 6 and 7.
//
// Schema
// { id, module, title, summary, scenario, steps: [{
//     text,                         // plain English, short sentences
//     highlight?: 'indicators'|'adas'|'fiscal'|'rba'|'lab'|'time'|'basket'|'cycle',
//     action?: { type: 'stage', changes: {...} } | { type: 'advance', quarters: n } | null,
//     question?: { prompt, options: [string], answer: index, explain }
// }] }
//
// Changes under `lab` are HYPOTHETICAL CONDITIONS (for example, "households feel
// more confident"). They are not government or RBA policy instruments, and the
// interface labels them that way. All scenarios are fictional.

const START = { year: 2027, q: 1 };
const q = (annual) => +(400 * (Math.pow(1 + annual / 100, 0.25) - 1)).toFixed(3);
const steady = (id, title, extra = {}) => ({
  id, title, profile: 'foundations', seed: 101, start: START, lags: 'none',
  init: { growth: 2.5, inflation: q(2.5), unemployment: 4.5, cash: 3.5, confHalfLife: 8 },
  scripted: [], randomEvents: false, noise: 0, ...extra,
});

export const LESSONS = [
  // -------------------------------------------------------------------------
  {
    id: 'lesson-tour', module: 1, title: 'A tour of the macroeconomy',
    summary: 'GDP, inflation and unemployment, and why the three objectives can conflict.',
    scenario: steady('lesson-tour', 'A tour of the macroeconomy', { lags: 'simple' }),
    steps: [
      { text: 'Welcome. This is a simulated Australian economy. The numbers are fictional, but they behave like a real economy.', highlight: 'indicators', action: null },
      { text: 'Real GDP measures the value of everything Australia produces, adjusted for price changes. GDP growth shows how much more we produced than a year ago.', highlight: 'indicators', action: null,
        question: { prompt: 'Why do economists use real GDP rather than nominal GDP to measure growth?', options: ['Real GDP includes imports', 'Real GDP removes the effect of rising prices', 'Real GDP is always larger', 'Real GDP only counts government spending'], answer: 1, explain: 'Nominal GDP can rise just because prices rise. Real GDP holds prices constant, so it measures changes in the quantity of output.' } },
      { text: 'Inflation is the rate at which the general price level is rising. The RBA aims to keep it between 2% and 3% on average.', highlight: 'indicators', action: null },
      { text: 'The unemployment rate is the share of the labour force who want a job but do not have one.', highlight: 'indicators', action: null,
        question: { prompt: 'Who is counted as unemployed?', options: ['Anyone without a job', 'People without a job who are actively looking and available to work', 'Retirees', 'Full-time students'], answer: 1, explain: 'To be unemployed you must be in the labour force: without work, available and actively looking.' } },
      { text: 'The economy does not grow smoothly. It moves through a business cycle of expansions and contractions.', highlight: 'cycle', action: null },
      { text: 'Let\'s see what happens over two years with no policy changes. Press advance.', highlight: 'time', action: { type: 'advance', quarters: 8 } },
      { text: 'The economy is growing near its sustainable rate. Inflation is near target and unemployment is near its natural rate.', highlight: 'indicators', action: null },
      { text: 'Governments want sustainable growth, stable prices and high employment. These goals are not always compatible. A boom can lower unemployment but raise inflation.', highlight: 'indicators', action: null,
        question: { prompt: 'If an economy grows very fast for several years, which problem is most likely to appear?', options: ['Rising unemployment', 'Rising inflation', 'Falling prices', 'Lower GDP'], answer: 1, explain: 'When demand outruns productive capacity, firms raise prices. Fast growth above capacity tends to raise inflation.' } },
    ],
  },
  // -------------------------------------------------------------------------
  {
    id: 'lesson-ad', module: 2, title: 'Build aggregate demand',
    summary: 'AD = C + I + G + (X − M). Shifts of the AD curve versus movements along it.',
    scenario: steady('lesson-ad', 'Build aggregate demand'),
    steps: [
      { text: 'Aggregate demand (AD) is total planned spending on Australian goods and services. AD = C + I + G + (X − M).', highlight: 'adas', action: null },
      { text: 'C is household consumption. I is business and dwelling investment. G is government purchases. X is exports and M is imports.', highlight: 'adas', action: null,
        question: { prompt: 'Which of these is NOT part of government purchases (G)?', options: ['Building a new hospital', 'Paying teachers\' wages', 'Age pension payments', 'Buying military equipment'], answer: 2, explain: 'The age pension is a transfer payment. It raises household income, which may raise consumption, but it is not a purchase of goods or services.' } },
      { text: 'Next we use the Economic Laboratory. Its settings are hypothetical conditions, not policy instruments: no government or central bank controls them. They let you see what happens when something changes.', highlight: 'lab', action: null },
      { text: 'Suppose households become more confident about the future. We will raise household confidence.', highlight: 'lab', action: { type: 'stage', changes: { lab: { confC: 0.03 } } },
        question: { prompt: 'More confident households will spend more. What happens to the AD curve?', options: ['It shifts right', 'It shifts left', 'We move down along it', 'Nothing changes'], answer: 0, explain: 'Higher consumption at every price level shifts the whole AD curve to the right.' } },
      { text: 'Advance one quarter to see the result.', highlight: 'time', action: { type: 'advance', quarters: 1 } },
      { text: 'Real GDP rose. The extra spending became extra income for other households, who spent some of it too. That is the multiplier.', highlight: 'adas', action: null },
      { text: 'Now suppose overseas demand for Australian exports falls. We return confidence to normal and lower export demand.', highlight: 'lab', action: { type: 'stage', changes: { lab: { confC: 0, exports: -0.04 } } } },
      { text: 'Advance one quarter.', highlight: 'time', action: { type: 'advance', quarters: 1 },
        question: { prompt: 'Exports fell. Which way did AD shift?', options: ['Right', 'Left', 'It did not shift', 'Only SRAS shifted'], answer: 1, explain: 'Exports are a component of AD. Lower exports shift AD to the left.' } },
      { text: 'A change in the price level is different. If prices rise, real wealth falls and Australian goods become dearer. Spending falls, but that is a movement ALONG the AD curve, not a shift.', highlight: 'adas', action: null,
        question: { prompt: 'Which causes a movement along the AD curve rather than a shift?', options: ['A rise in government purchases', 'A fall in business confidence', 'A rise in the price level', 'A rise in export demand'], answer: 2, explain: 'The price level is on the vertical axis. A change in it moves the economy along AD. Changes in C, I, G or X at a given price level shift the curve.' } },
    ],
  },
  // -------------------------------------------------------------------------
  {
    id: 'lesson-as', module: 3, title: 'The aggregate supply lab',
    summary: 'SRAS, LRAS, production costs, productivity and labour supply.',
    scenario: steady('lesson-as', 'The aggregate supply lab'),
    steps: [
      { text: 'Aggregate supply shows how much firms produce at each price level.', highlight: 'adas', action: null },
      { text: 'The short-run aggregate supply (SRAS) curve slopes upwards. When demand is strong, firms produce more but costs and prices rise.', highlight: 'adas', action: null },
      { text: 'The long-run aggregate supply (LRAS) curve is vertical at potential output. Potential output depends on labour, capital and productivity, not on prices.', highlight: 'adas', action: null,
        question: { prompt: 'What determines the position of LRAS?', options: ['The price level', 'The economy\'s productive capacity', 'The cash rate', 'Consumer confidence'], answer: 1, explain: 'LRAS sits at potential output, which depends on the quantity and quality of labour and capital and on technology.' } },
      { text: 'Suppose production costs jump, for example because electricity prices rise. This is a hypothetical condition, set in the Economic Laboratory.', highlight: 'lab', action: { type: 'stage', changes: { lab: { costs: 0.01 } } },
        question: { prompt: 'Higher production costs shift SRAS which way?', options: ['Right (down)', 'Left (up)', 'They shift AD instead', 'They shift LRAS right'], answer: 1, explain: 'Firms need higher prices to supply the same output, so SRAS shifts up and to the left.' } },
      { text: 'Advance one quarter.', highlight: 'time', action: { type: 'advance', quarters: 1 } },
      { text: 'Prices rose and output fell at the same time. That is the signature of an adverse supply shock.', highlight: 'adas', action: null },
      { text: 'Now suppose labour productivity improves, for example through new technology. This is also a hypothetical condition.', highlight: 'lab', action: { type: 'stage', changes: { lab: { productivity: 0.02 } } } },
      { text: 'Advance two quarters.', highlight: 'time', action: { type: 'advance', quarters: 2 },
        question: { prompt: 'Higher productivity shifts which curves?', options: ['AD only', 'SRAS and LRAS to the right', 'LRAS to the left', 'None: it only changes prices'], answer: 1, explain: 'More output per worker raises productive capacity. LRAS and SRAS both shift right, putting downward pressure on prices.' } },
      { text: 'Demand-side changes shift AD. Supply-side changes shift SRAS or LRAS. Diagnosing which one moved is the first step in choosing a policy.', highlight: 'adas', action: null,
        question: { prompt: 'A drought cuts farm output and raises food prices. Is this a demand-side or supply-side shock?', options: ['Demand-side', 'Supply-side', 'Neither', 'A movement along AD'], answer: 1, explain: 'A drought reduces what the economy can produce and raises costs: a supply-side shock.' } },
    ],
  },
  // -------------------------------------------------------------------------
  {
    id: 'lesson-inflation', module: 6, title: 'Inflation versus the price level',
    summary: 'A simulated consumer basket shows that falling inflation does not mean falling prices.',
    scenario: {
      id: 'lesson-inflation', title: 'Inflation versus the price level', profile: 'foundations', seed: 103, start: START, lags: 'simple',
      init: { growth: 4.0, inflation: q(5.5), unemployment: 3.4, cash: 3.6, confHalfLife: 10 },
      scripted: [], randomEvents: false, noise: 0,
    },
    steps: [
      { text: 'This is a simulated Australian consumer basket: groceries, rent, fuel, electricity and more. The basket\'s cost tracks the price level.', highlight: 'basket', action: null },
      { text: 'Inflation is the percentage change in the price level over a year. Right now inflation is high: about 5.5%.', highlight: 'indicators', action: null },
      { text: 'The RBA raises the cash rate to bring inflation down.', highlight: 'rba', action: { type: 'stage', changes: { cashRate: 5.6 } } },
      { text: 'Advance four quarters and watch both inflation and the cost of the basket.', highlight: 'time', action: { type: 'advance', quarters: 4 } },
      { text: 'Inflation has fallen. Look at the basket.', highlight: 'basket', action: null,
        question: { prompt: 'Inflation fell from about 5.5% to a lower rate. What happened to the cost of the basket?', options: ['It fell', 'It kept rising, but more slowly', 'It stayed exactly the same', 'It doubled'], answer: 1, explain: 'Lower inflation means prices are rising more slowly. The price level is still rising. This is called disinflation.' } },
      { text: 'Deflation is different. It means the price level is actually falling, so inflation is negative.', highlight: 'basket', action: null,
        question: { prompt: 'Which statement describes deflation?', options: ['Inflation falls from 6% to 3%', 'Inflation is below 2%', 'The price level falls over the year', 'Interest rates fall'], answer: 2, explain: 'Deflation means the general price level is falling: inflation is below zero.' } },
      { text: 'Purchasing power is how much your money can buy. When prices rise faster than your income, your purchasing power falls.', highlight: 'basket', action: null },
      { text: 'Inflation can come from too much demand (demand-pull) or from higher costs (cost-push). This episode was demand-pull: strong spending pushed prices up.', highlight: 'adas', action: null,
        question: { prompt: 'Expectations matter too. If workers expect high inflation, what are they likely to do?', options: ['Ask for smaller pay rises', 'Ask for larger pay rises', 'Stop working', 'Save less of their income'], answer: 1, explain: 'Workers seek pay rises to protect their purchasing power. Higher wages raise costs, which can keep inflation high.' } },
    ],
  },
  // -------------------------------------------------------------------------
  {
    id: 'lesson-unemployment', module: 7, title: 'Types of unemployment',
    summary: 'Cyclical, structural and frictional unemployment, and which policies reduce each.',
    scenario: {
      id: 'lesson-unemployment', title: 'Types of unemployment', profile: 'foundations', seed: 105, start: START, lags: 'simple',
      init: { growth: 0.5, inflation: q(1.8), unemployment: 6.0, cash: 3.6, confHalfLife: 12 },
      scripted: [], randomEvents: false, noise: 0,
    },
    steps: [
      { text: 'Unemployment is 6%. But not all unemployment has the same cause.', highlight: 'indicators', action: null },
      { text: 'Frictional unemployment: people between jobs, or new to the labour force, still searching. Some is normal in a healthy economy.', highlight: 'indicators', action: null },
      { text: 'Structural unemployment: workers whose skills or location do not match the jobs available, for example after an industry closes.', highlight: 'indicators', action: null },
      { text: 'Cyclical unemployment: job losses because total demand is too weak. It rises in recessions and falls in recoveries.', highlight: 'cycle', action: null,
        question: { prompt: 'A car factory closes and its workers lack the skills for local jobs. Which type of unemployment is this?', options: ['Frictional', 'Structural', 'Cyclical', 'Seasonal'], answer: 1, explain: 'The jobs exist elsewhere or need different skills. That mismatch is structural unemployment.' } },
      { text: 'Frictional plus structural unemployment make up the natural rate. Here the natural rate is about 4.5%. The rest, about 1.5 points, is cyclical.', highlight: 'indicators', action: null },
      { text: 'Let\'s boost demand with extra government spending and advance six quarters.', highlight: 'fiscal', action: { type: 'stage', changes: { purchasesAdj: 0.012 } } },
      { text: 'Advance six quarters.', highlight: 'time', action: { type: 'advance', quarters: 6 },
        question: { prompt: 'Unemployment fell towards the natural rate, but the natural rate itself did not move. Which type of unemployment fell?', options: ['Frictional', 'Structural', 'Cyclical', 'All three equally'], answer: 2, explain: 'Demand-side policy mainly reduces cyclical unemployment. It does not fix skills mismatches.' } },
      { text: 'The recovery is well under way, so the government winds back the general stimulus. To lower structural unemployment it funds training instead. This is a supply-side policy and works slowly.', highlight: 'fiscal', action: { type: 'stage', changes: { purchasesAdj: 0, programmes: { training: 0.008 } } } },
      { text: 'Advance eight quarters and watch the natural rate.', highlight: 'time', action: { type: 'advance', quarters: 8 },
        question: { prompt: 'Why can unemployment never reach zero, even in a strong economy?', options: ['The RBA does not allow it', 'There is always some frictional and structural unemployment', 'Statistics are inaccurate', 'Governments prefer some unemployment'], answer: 1, explain: 'People are always moving between jobs, and the economy is always changing. Some frictional and structural unemployment is unavoidable.' } },
    ],
  },
];

export const LESSON_BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
