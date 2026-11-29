// Foundations guided missions and the campaign structure (spec section 9).
//
// Every starting condition here is FICTIONAL. The numbers are illustrative
// classroom scenarios, not historical Australian data.
//
// Mission schema
// {
//   id, module, number, title, subtitle,
//   start: { growth, inflation, unemployment, cash? }   // quarter-0 figures quoted in the briefing
//   briefing: { plain, university },
//   learningOutcomes: [string], concepts: [slug],
//   scenario: { engine scenario: see docs/CONTRACT.md },
//   instruments: subset of 'spending','tax','transfers','cash','supply','apra',
//   controls: 'buttons' | 'sliders',
//   diagrams: subset of 'adas','cycle','phillips','cross','basket','unemployment','fx','housing',
//   duration: quarters, predictions: bool, requireExplanations?: bool,
//   role?: 'treasurer' | 'governor' | 'both'   (who the student plays; default 'both')
//   hints: [{ at: 'start' | 'quarter:N' | 'condition:recession' (any classify() condition, lower case), text }],
//   objectives: [{ id, text, metric, op, value, when: 'final'|'all'|'any'|'average', from?, to?, weight }],
//       metric is an indicator id from sim.state.ind, or 'change:<id>' / 'pctChange:<id>'
//       (see src/edu/objectives.js). 'all'/'any'/'average' default to quarters 1..duration.
//   debrief: { plain, university }, reflection: [string], achievements: [id],
//   optional?: true (challenge missions)
// }
//
// The REFERENCE_SOLUTIONS map gives one sensible textbook policy path per mission.
// tests/missions.test.mjs replays each path in the real engine and checks that it
// meets the objectives, so the missions stay calibrated if the engine changes.
// A path entry { t, changes } means: in quarter t, stage these changes, then advance.

/** Convert an annual (year-ended) inflation rate into the engine's annualised quarterly calibration input. */
const q = (annual) => +(400 * (Math.pow(1 + annual / 100, 0.25) - 1)).toFixed(3);

/** Step sizes for 'buttons' controls (one press). */
export const BUTTON_STEPS = {
  spending: 0.005,   // purchasesAdj: 0.5% of potential GDP, about $13.5bn a year
  tax: 0.005,        // incomeTax: half a percentage point on the average rate
  transfers: 0.005,  // transfersAdj
  cash: 0.25,        // cash rate, percentage points
  supply: 0.002,     // each supply-side programme, about $5bn a year
  apra: 0.5,         // serviceability buffer, percentage points
};

export const ACHIEVEMENTS = [
  { id: 'treasury-apprentice', title: 'The Treasury Apprentice', description: 'Used fiscal policy alone to lift an economy out of recession.' },
  { id: 'central-banker', title: 'The Central Banker', description: 'Used the cash rate alone to support a recovery, allowing for transmission lags.' },
  { id: 'policy-mix', title: 'The Policy Mix', description: 'Combined fiscal and monetary policy to meet competing objectives.' },
  { id: 'inflation-slayer', title: 'The Inflation Slayer', description: 'Brought demand-pull inflation back towards target without a recession.' },
  { id: 'soft-landing', title: 'The Soft Landing', description: 'Slowed an overheating economy without causing a recession.' },
  { id: 'productivity-miracle', title: 'The Productivity Miracle', description: 'Expanded productive capacity (LRAS) with supply-side policy.' },
  { id: 'economic-detective', title: 'The Economic Detective', description: 'Correctly diagnosed the source of a shock before responding.' },
  { id: 'unintended-consequence', title: 'The Unintended Consequence', description: 'Recognised a side-effect of policy and used a second instrument to address it.' },
  { id: 'economic-statesman', title: 'The Economic Statesman', description: 'Governed through several shocks while explaining every major decision.' },
];

const START = { year: 2027, q: 1 };

// ---------------------------------------------------------------------------
// Mission 1: Escape the Recession (three variants share one economy)
// ---------------------------------------------------------------------------
const recessionScenario = (id, title) => ({
  id, title, profile: 'foundations', seed: 7, start: START, lags: 'simple',
  init: { growth: -1.2, inflation: q(1.4), unemployment: 7.2, cash: 3.6, confHalfLife: 10 },
  scripted: [], randomEvents: false, noise: 0,
});

const recessionBriefing = {
  plain: 'Australia is in recession. Real GDP is 1.2% lower than a year ago. Inflation is 1.4%, below the RBA\'s 2–3% target. Unemployment is 7.2%. Households are cautious and spending less. Businesses have cut investment, production and jobs. These numbers are a fictional scenario, not real data.',
  university: 'A fall in household and business confidence has shifted aggregate demand (AD) to the left. Output is well below potential (a negative output gap of about 4.5%), so most of the unemployment is cyclical. Inflation is below target because spare capacity restrains wages and prices. The scenario is fictional.',
};

const recessionObjectives = [
  { id: 'growth', text: 'Restore real GDP growth to at least 2% by the end', metric: 'gdpGrowth', op: '>=', value: 2.0, when: 'final', weight: 1 },
  { id: 'jobs', text: 'Bring unemployment down to 5.75% or lower by the end', metric: 'unemployment', op: '<=', value: 5.75, when: 'final', weight: 2 },
  { id: 'inflation', text: 'Keep inflation between 0.5% and 3.5% every quarter', metric: 'cpi', op: 'between', value: [0.5, 3.5], when: 'all', weight: 1 },
  { id: 'overshoot', text: 'Do not overheat: keep the output gap at or below +1.5%', metric: 'outputGap', op: '<=', value: 1.5, when: 'all', weight: 1 },
];

const recessionReflection = [
  'Which component of aggregate demand did your policy affect first? Which components followed?',
  'Draw the AD–AS diagram for your recovery. Which curve shifted, and in which direction?',
  'Why did unemployment fall more slowly than GDP growth recovered?',
];

const M1A = {
  id: 'm1a', module: 4, number: '1a', title: 'Escape the Recession', subtitle: 'Fiscal policy only',
  start: { growth: -1.2, inflation: 1.4, unemployment: 7.2, cash: 3.6 },
  briefing: {
    plain: recessionBriefing.plain + ' In this round you are the Treasurer. You can change government spending and income tax. The Reserve Bank is not moving the cash rate.',
    university: recessionBriefing.university + ' Use expansionary fiscal policy only: higher government purchases (a direct component of AD) or lower income tax (which raises disposable income and so consumption).',
  },
  learningOutcomes: [
    'Identify recessionary conditions from GDP growth, unemployment and inflation.',
    'Identify expansionary fiscal policy.',
    'Explain why higher government purchases shift AD to the right.',
    'Explain why a tax cut works through disposable income and consumption.',
    'Describe the effect on real GDP and cyclical unemployment.',
  ],
  concepts: ['fiscal-expansion', 'ad-shift', 'multiplier', 'unemployment-types', 'budget-balance'],
  scenario: recessionScenario('m1a', 'Escape the Recession: fiscal policy'),
  instruments: ['spending', 'tax'],
  controls: 'buttons',
  diagrams: ['adas', 'cycle'],
  duration: 8,
  predictions: true,
  role: 'treasurer',
  hints: [
    { at: 'start', text: 'Look at the three headline indicators. Which ones tell you this is a recession?' },
    { at: 'start', text: 'Government purchases are part of aggregate demand: AD = C + I + G + (X − M).' },
    { at: 'quarter:2', text: 'Fiscal policy acts quickly in this scenario. If unemployment is still high, consider whether your stimulus is large enough.' },
    { at: 'condition:overheating', text: 'Output is now above capacity and inflation is rising. Stimulus that was right in a recession may now be too much.' },
  ],
  objectives: recessionObjectives,
  debrief: {
    plain: 'Extra government spending added directly to demand. Businesses produced more and hired more workers, so unemployment fell. The budget deficit grew: stimulus has a cost. A tax cut also works, but some of the extra income is saved rather than spent.',
    university: 'Higher G shifted AD to the right. The multiplier is greater than one because extra income raises consumption, but leakages (saving, tax and imports) limit it. The recovery closed much of the negative output gap and reduced cyclical unemployment. Automatic stabilisers and the discretionary stimulus widened the deficit.',
  },
  reflection: [
    ...recessionReflection,
    'Compare raising government purchases with cutting income tax by the same dollar amount. Which had the bigger first-round effect on AD, and why?',
  ],
  achievements: ['treasury-apprentice'],
};

const M1B = {
  id: 'm1b', module: 5, number: '1b', title: 'Escape the Recession', subtitle: 'Monetary policy only',
  start: { growth: -1.2, inflation: 1.4, unemployment: 7.2, cash: 3.6 },
  briefing: {
    plain: recessionBriefing.plain + ' This time you sit on the Reserve Bank\'s Monetary Policy Board. You can change the cash rate target. The government is keeping the budget unchanged.',
    university: recessionBriefing.university + ' Use expansionary monetary policy only. A lower cash rate lowers borrowing costs, which supports consumption and investment. Expect a lag: banks pass changes on and borrowers respond over several quarters.',
  },
  learningOutcomes: [
    'Identify expansionary monetary policy.',
    'Describe the transmission chain from the cash rate to borrowing costs to spending.',
    'Explain why monetary policy works with a lag.',
    'Explain the resulting shift in aggregate demand.',
  ],
  concepts: ['monetary-expansion', 'cash-rate', 'transmission', 'lags', 'ad-shift'],
  scenario: recessionScenario('m1b', 'Escape the Recession: monetary policy'),
  instruments: ['cash'],
  controls: 'buttons',
  diagrams: ['adas', 'cycle'],
  duration: 8,
  predictions: true,
  role: 'governor',
  hints: [
    { at: 'start', text: 'The RBA sets a target for the cash rate. Banks then change their own lending rates, such as mortgage rates.' },
    { at: 'quarter:1', text: 'Monetary policy takes time. Look at mortgage rates and investment, not just GDP, to see whether it is working.' },
    { at: 'quarter:4', text: 'If the recovery is now well under way, ask whether rates need to stay this low.' },
  ],
  objectives: recessionObjectives,
  debrief: {
    plain: 'Lower interest rates made borrowing cheaper. Over the following quarters households spent more and businesses invested more. Growth recovered and unemployment fell. The full effect took longer than fiscal policy did.',
    university: 'The lower cash rate reduced lending rates and the real cost of borrowing. Consumption and investment rose, shifting AD to the right. Partial pass-through and gradual adjustment mean the effect builds over several quarters. The budget improved as the economy recovered, without discretionary fiscal action.',
  },
  reflection: [
    ...recessionReflection,
    'In this model, monetary policy took longer to change spending than fiscal policy did in Mission 1a. Give two reasons why. Would fiscal policy still be faster if you counted the months it takes to decide and legislate a budget measure?',
  ],
  achievements: ['central-banker'],
};

const M1C = {
  id: 'm1c', module: 5, number: '1c', title: 'Escape the Recession', subtitle: 'Fiscal and monetary policy together',
  start: { growth: -1.2, inflation: 1.4, unemployment: 7.2, cash: 3.6 },
  briefing: {
    plain: recessionBriefing.plain + ' Now you control both the budget and the cash rate. Try to recover without leaving a large budget deficit behind.',
    university: recessionBriefing.university + ' Coordinate fiscal and monetary policy. Consider timing: in this model a budget measure adds to demand as soon as it applies, while a cash-rate change works gradually through borrowing costs. In practice fiscal measures can take months to decide and legislate, whereas the RBA can move at its next meeting. Consider also the budget position at the end of the mission.',
  },
  learningOutcomes: [
    'Compare fiscal and monetary policy as tools of demand management.',
    'Combine instruments to meet more than one objective.',
    'Recognise that the timing of each instrument differs.',
  ],
  concepts: ['policy-mix', 'fiscal-expansion', 'monetary-expansion', 'lags', 'budget-balance'],
  scenario: recessionScenario('m1c', 'Escape the Recession: policy mix'),
  instruments: ['spending', 'tax', 'cash'],
  controls: 'buttons',
  diagrams: ['adas', 'cycle'],
  duration: 8,
  predictions: true,
  role: 'both',
  hints: [
    { at: 'start', text: 'You now have two tools. Once in place, which one changes spending faster in this scenario? Which leaves the budget in better shape?' },
    { at: 'quarter:3', text: 'Check the budget balance as well as the headline indicators.' },
    { at: 'condition:overheating', text: 'Two expansionary policies together can overshoot. Consider easing back one of them.' },
  ],
  objectives: [
    ...recessionObjectives,
    { id: 'budget', text: 'Keep the budget deficit no larger than 4% of GDP at the end', metric: 'budgetGDP', op: '>=', value: -4.0, when: 'final', weight: 1 },
  ],
  debrief: {
    plain: 'Using both tools let you recover faster than either tool alone, without relying only on borrowing. Fiscal policy gave a quick boost. Lower interest rates kept the recovery going.',
    university: 'Fiscal policy shifted AD quickly; monetary policy added a lagged shift. Together they closed the output gap with a smaller fiscal cost. The policy mix matters for the budget and for the composition of demand (G versus C and I).',
  },
  reflection: [
    'Explain why you chose your particular mix of fiscal and monetary policy.',
    'How did the composition of GDP (C, I, G) differ from Missions 1a and 1b?',
    'What would have happened if both policies had stayed expansionary after the recovery? Use AD–AS.',
  ],
  achievements: ['policy-mix'],
};

// ---------------------------------------------------------------------------
// Mission 2: The Inflation Crisis
// ---------------------------------------------------------------------------
const M2 = {
  id: 'm2', module: 6, number: '2', title: 'The Inflation Crisis', subtitle: 'Demand-pull inflation',
  start: { growth: 4.3, inflation: 6.1, unemployment: 3.2, cash: 4.1 },
  briefing: {
    plain: 'Spending is booming. Real GDP grew 4.3% over the year. Unemployment is only 3.2%. But inflation has reached 6.1%, far above the 2–3% target. Businesses cannot keep up with demand, so prices are rising fast. Bring inflation down without causing an unnecessary recession. (Fictional scenario.)',
    university: 'Strong consumption and investment have pushed AD beyond potential output: the output gap is about +2%. This is demand-pull inflation. Contractionary policy, fiscal or monetary, shifts AD left. The challenge is magnitude: too little leaves inflation high, too much causes a recession.',
  },
  learningOutcomes: [
    'Identify demand-pull inflation.',
    'Identify contractionary fiscal and monetary policy.',
    'Explain the leftward AD shift and its effect on the price level and output.',
    'Recognise the trade-off between lower inflation and higher unemployment.',
  ],
  concepts: ['demand-pull', 'monetary-contraction', 'fiscal-contraction', 'ad-shift', 'phillips-curve', 'inflation-vs-price-level'],
  scenario: {
    id: 'm2', title: 'The Inflation Crisis', profile: 'foundations', seed: 7, start: START, lags: 'simple',
    init: { growth: 4.3, inflation: q(6.1), unemployment: 3.2, cash: 4.1, confHalfLife: 12 },
    scripted: [], randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'cash'],
  controls: 'buttons',
  diagrams: ['adas', 'phillips', 'basket'],
  duration: 8,
  predictions: true,
  hints: [
    { at: 'start', text: 'Is this inflation caused by too much demand or by higher costs? The output gap is a clue.' },
    { at: 'quarter:2', text: 'Inflation falls slowly at first. Expectations and existing contracts keep prices rising for a while.' },
    { at: 'condition:recession', text: 'You have tightened too far. The economy is now shrinking.' },
    { at: 'quarter:5', text: 'Lower inflation does not mean lower prices. Look at the price level in the consumer basket.' },
  ],
  objectives: [
    { id: 'inflation', text: 'Bring inflation down to 3.5% or lower by the end', metric: 'cpi', op: '<=', value: 3.5, when: 'final', weight: 2 },
    { id: 'jobs', text: 'Keep unemployment at or below 6% every quarter', metric: 'unemployment', op: '<=', value: 6.0, when: 'all', weight: 1 },
    { id: 'no-recession', text: 'Avoid a severe downturn: keep annual GDP growth above −0.5%', metric: 'gdpGrowth', op: '>=', value: -0.5, when: 'all', weight: 1 },
  ],
  debrief: {
    plain: 'Contractionary policy cooled spending. Prices kept rising, but more slowly: that is disinflation, not deflation. Unemployment rose a little. That is the cost of bringing inflation down.',
    university: 'Contractionary policy shifted AD left, closing the positive output gap. Inflation fell with a lag because expectations adjust gradually. The price level is still higher than at the start. The episode illustrates the short-run Phillips curve trade-off.',
  },
  reflection: [
    'Did prices fall during this mission? Explain the difference between disinflation and deflation.',
    'Why did inflation keep rising for a quarter or two after you tightened policy?',
    'Would a much larger rate rise have been better? Use the objectives and AD–AS to explain.',
  ],
  achievements: ['inflation-slayer'],
};

// ---------------------------------------------------------------------------
// Mission 3: The Stagflation Dilemma (not solvable with one instrument)
// ---------------------------------------------------------------------------
const M3 = {
  id: 'm3', module: 8, number: '3', title: 'The Stagflation Dilemma', subtitle: 'A cost-push shock',
  start: { growth: 0.2, inflation: 6.4, unemployment: 6.1, cash: 3.6 },
  briefing: {
    plain: 'A global energy crisis has pushed up gas, electricity and fuel costs. Businesses are passing the costs on. Inflation is 6.4%. At the same time growth has stalled at 0.2% and unemployment is 6.1%. Prices are rising and jobs are being lost at the same time. No single policy fixes both. (Fictional scenario.)',
    university: 'An adverse supply shock has shifted SRAS to the left (upwards): higher prices and lower output together, which is stagflation. Demand management faces a dilemma. Expansionary policy supports output but adds to inflation. Contractionary policy lowers inflation but deepens the downturn. The Australian dollar floats in this mission, so interest rates also affect import prices.',
  },
  learningOutcomes: [
    'Identify cost-push inflation.',
    'Recognise an adverse SRAS shift.',
    'Understand the limitations of demand management.',
    'Evaluate competing economic objectives.',
  ],
  concepts: ['cost-push', 'sras-shift', 'stagflation', 'policy-mix', 'inflation-expectations', 'supply-side'],
  scenario: {
    id: 'm3', title: 'The Stagflation Dilemma', profile: 'foundations', seed: 7, start: START, lags: 'simple',
    profileOverrides: { fxFloat: true },
    init: { growth: 0.2, inflation: q(6.4), unemployment: 6.1, cash: 3.6, confHalfLife: 8 },
    scripted: [{ t: 0, id: 'energy_crisis', mag: 0.6, dur: 6 }], randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'transfers', 'cash', 'supply'],
  controls: 'sliders',
  diagrams: ['adas', 'phillips', 'fx'],
  duration: 10,
  predictions: true,
  hints: [
    { at: 'start', text: 'Which curve has shifted: AD or SRAS? The answer changes what policy can do.' },
    { at: 'quarter:2', text: 'Try one instrument at a time first, then think about combining them.' },
    { at: 'quarter:3', text: 'A higher cash rate tends to lift the Australian dollar, which makes imports cheaper. Fiscal policy can support activity at the same time.' },
    { at: 'condition:stagflation', text: 'There is no painless option. Decide which objective you will prioritise, and why.' },
  ],
  objectives: [
    { id: 'peak', text: 'Stop inflation spiralling: keep it at or below 7.4% every quarter', metric: 'cpi', op: '<=', value: 7.4, when: 'all', weight: 1 },
    { id: 'inflation', text: 'Bring inflation down to 3% or lower by the end', metric: 'cpi', op: '<=', value: 3.0, when: 'final', weight: 2 },
    { id: 'jobs', text: 'Keep unemployment at or below 7% every quarter', metric: 'unemployment', op: '<=', value: 7.0, when: 'all', weight: 1 },
    { id: 'jobs-avg', text: 'Average unemployment of 6.35% or lower', metric: 'unemployment', op: '<=', value: 6.35, when: 'average', weight: 1 },
    { id: 'budget', text: 'Keep the budget deficit no larger than 4.5% of GDP at the end', metric: 'budgetGDP', op: '>=', value: -4.5, when: 'final', weight: 1 },
  ],
  debrief: {
    plain: 'Stagflation is hard because the usual tools pull inflation and jobs in opposite directions. A single tool could not meet every goal. Combining a firmer cash rate with targeted government support was one way to balance them. Inflation fell mostly as the energy shock faded.',
    university: 'The adverse SRAS shift created a trade-off that demand management alone cannot remove. Monetary tightening restrained expectations and, through a stronger exchange rate, import prices; fiscal support limited the rise in cyclical unemployment. The best outcomes come from combining instruments and from supply-side measures that address the cost shock itself.',
  },
  reflection: [
    'Draw the AD–AS diagram for the energy shock. Which curve shifted, and what happened to output and the price level?',
    'Why could no single instrument meet every objective in this mission?',
    'Your policy mix had one instrument working against the other. Explain why that can still be sensible.',
    'Which objective did you prioritise? Justify your choice.',
  ],
  achievements: ['policy-mix', 'economic-detective'],
};

// ---------------------------------------------------------------------------
// Mission 4: The Commodity Collapse (open economy)
// ---------------------------------------------------------------------------
const M4 = {
  id: 'm4', module: 10, number: '4', title: 'The Commodity Collapse', subtitle: 'An international demand shock',
  start: { growth: 2.6, inflation: 2.5, unemployment: 4.6, cash: 3.6 },
  briefing: {
    plain: 'The economy is growing steadily: growth 2.6%, inflation 2.5%, unemployment 4.6%. But a slowdown in Chinese construction is about to hit demand for Australian iron ore and coal. Export prices and volumes are expected to fall sharply from next quarter. (Fictional scenario.)',
    university: 'A fall in Chinese demand will reduce commodity export volumes and prices. Exports are a component of AD, and lower export prices reduce national income through the terms of trade. The Australian dollar floats: it is likely to depreciate, which cushions exporters but raises import prices.',
  },
  learningOutcomes: [
    'Understand exports as a component of aggregate demand.',
    'Recognise Australia\'s exposure to international shocks.',
    'Explain how a floating exchange rate can act as a shock absorber.',
    'Compare domestic fiscal and monetary responses.',
  ],
  concepts: ['open-economy', 'net-exports', 'terms-of-trade', 'exchange-rate', 'ad-shift', 'policy-mix'],
  scenario: {
    id: 'm4', title: 'The Commodity Collapse', profile: 'foundations', seed: 11, start: START, lags: 'simple',
    profileOverrides: { fxFloat: true },
    // Exchange-rate pass-through and the terms-of-trade elasticity are damped for an accessible module.
    params: { passThrough: 0.1, psiT: 0.35 },
    init: { growth: 2.6, inflation: q(2.5), unemployment: 4.6, cash: 3.6, confHalfLife: 8 },
    scripted: [{ t: 1, id: 'commodity_collapse', mag: 1.3, dur: 8 }], randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'cash'],
  controls: 'sliders',
  diagrams: ['adas', 'fx', 'cycle'],
  duration: 12,
  predictions: true,
  hints: [
    { at: 'start', text: 'Exports are part of AD. What happens to AD when the world buys less from Australia?' },
    { at: 'quarter:1', text: 'Watch the Australian dollar. A lower dollar makes Australian exports cheaper for foreign buyers.' },
    { at: 'quarter:3', text: 'A cheaper dollar also makes imports dearer, which adds to inflation. Keep an eye on the CPI.' },
  ],
  objectives: [
    { id: 'jobs', text: 'Keep unemployment at or below 5.35% every quarter', metric: 'unemployment', op: '<=', value: 5.35, when: 'all', weight: 2 },
    { id: 'growth', text: 'Average GDP growth of at least 1.8%', metric: 'gdpGrowth', op: '>=', value: 1.8, when: 'average', weight: 1 },
    { id: 'inflation', text: 'Keep inflation between 1.5% and 3.75% every quarter', metric: 'cpi', op: 'between', value: [1.5, 3.75], when: 'all', weight: 1 },
  ],
  debrief: {
    plain: 'Lower commodity exports cut demand and incomes. The Australian dollar fell, which helped other exporters and tourism. Domestic policy filled some of the gap. A cheaper dollar also raised import prices, so inflation rose a little even though the economy was weaker.',
    university: 'The export shock shifted AD left and worsened the terms of trade. The depreciation partly offset it by raising net exports, a classic floating-rate shock absorber. Stimulus needed to be sized with the depreciation\'s inflationary pass-through in mind.',
  },
  reflection: [
    'Explain how a fall in Chinese demand affects Australian aggregate demand.',
    'How did the exchange rate respond, and how did that help and hurt the economy?',
    'Compare fiscal and monetary responses to this shock. Which did you prefer, and why?',
  ],
  achievements: ['economic-detective'],
};

// ---------------------------------------------------------------------------
// Mission 5: The Productivity Revolution (supply side, LRAS)
// ---------------------------------------------------------------------------
const M5 = {
  id: 'm5', module: 9, number: '5', title: 'The Productivity Revolution', subtitle: 'Supply-side policy and LRAS',
  start: { growth: 2.4, inflation: 2.5, unemployment: 4.6, cash: 3.6 },
  briefing: {
    plain: 'New artificial intelligence tools are spreading through Australian workplaces. They could make workers far more productive. But some routine jobs will disappear, and those workers need new skills. Your job over four years: grow the economy\'s productive capacity and help workers adjust. (Fictional scenario.)',
    university: 'A technology shock raises total factor productivity, shifting LRAS to the right over time. It also raises structural unemployment through skills mismatch. Supply-side programmes (training, research, infrastructure) can raise potential output and lower the natural rate, but they are also government spending, so they add to AD in the short run.',
  },
  learningOutcomes: [
    'Understand supply-side policy.',
    'Distinguish short-run demand growth from long-run productive capacity.',
    'Interpret shifts in LRAS.',
    'Recognise structural unemployment and policies that reduce it.',
  ],
  concepts: ['supply-side', 'lras', 'productivity', 'unemployment-types', 'structural-unemployment', 'ad-shift'],
  scenario: {
    id: 'm5', title: 'The Productivity Revolution', profile: 'foundations', seed: 5, start: START, lags: 'simple',
    init: { growth: 2.4, inflation: q(2.5), unemployment: 4.6, cash: 3.6, confHalfLife: 8 },
    scripted: [{ t: 1, id: 'ai_revolution', mag: 1.0, dur: 16 }], randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'cash', 'supply'],
  controls: 'sliders',
  diagrams: ['adas', 'unemployment', 'cycle'],
  duration: 16,
  predictions: true,
  hints: [
    { at: 'start', text: 'Supply-side programmes are slow. Their benefits build over years, not quarters.' },
    { at: 'quarter:2', text: 'Look at the natural rate of unemployment. Is technology changing it?' },
    { at: 'quarter:3', text: 'Training and research are also government spending. If inflation rises, think about how to fund them.' },
    { at: 'condition:overheating', text: 'Demand is running ahead of capacity. Supply-side spending adds to AD before it adds to LRAS.' },
  ],
  objectives: [
    { id: 'capacity', text: 'Grow potential GDP (LRAS) by at least 13.6% over the mission', metric: 'pctChange:potentialGDP', op: '>=', value: 13.6, when: 'final', weight: 2 },
    { id: 'structural', text: 'Keep the natural rate of unemployment at or below 4.7% at the end', metric: 'naturalRate', op: '<=', value: 4.7, when: 'final', weight: 2 },
    { id: 'inflation', text: 'Keep inflation at or below 3.5% every quarter', metric: 'cpi', op: '<=', value: 3.5, when: 'all', weight: 1 },
    { id: 'jobs', text: 'Keep unemployment at or below 5% every quarter', metric: 'unemployment', op: '<=', value: 5.0, when: 'all', weight: 1 },
    { id: 'budget', text: 'Average budget deficit no larger than 3% of GDP', metric: 'budgetGDP', op: '>=', value: -3.0, when: 'average', weight: 1 },
  ],
  debrief: {
    plain: 'Training helped workers whose jobs changed move into new work. Research and infrastructure raised what the economy can produce. These gains came slowly. In the short run the extra spending added to demand, so it needed to be paid for to avoid extra inflation.',
    university: 'Supply-side programmes raised potential output (LRAS shifted right) and lowered the natural rate. Demand stimulus alone raises output only temporarily. Because programmes are financed spending, they also shift AD; funding them with higher taxes avoids overheating while capacity builds.',
  },
  reflection: [
    'Explain the difference between an AD shift and an LRAS shift, using this mission.',
    'Why did training reduce structural unemployment but not cyclical unemployment?',
    'Why might supply-side spending raise inflation in the short run?',
  ],
  achievements: ['productivity-miracle'],
};

// ---------------------------------------------------------------------------
// Mission 6: The Housing Boom
// ---------------------------------------------------------------------------
const M6 = {
  id: 'm6', module: 8, number: '6', title: 'The Housing Boom', subtitle: 'Unintended consequences',
  start: { growth: 2.4, inflation: 2.3, unemployment: 4.9, cash: 2.0 },
  briefing: {
    plain: 'Interest rates are low at 2%. Inflation is 2.3% and unemployment is 4.9%, so the wider economy does not need much help. But buyers are rushing into the housing market. Dwelling prices are climbing and households are borrowing more. You can set the cash rate, and APRA can tighten lending standards. (Fictional scenario.)',
    university: 'Low borrowing costs and speculative demand are driving dwelling prices and household debt up. The cash rate is a blunt instrument: raising it enough to cool housing would also weaken the wider economy. A macroprudential tool (APRA\'s serviceability buffer) targets mortgage lending more directly.',
  },
  learningOutcomes: [
    'Recognise unintended consequences of low interest rates.',
    'Understand competing objectives: growth, affordability and financial stability.',
    'Appreciate the limitations of a single policy instrument.',
  ],
  concepts: ['housing', 'monetary-contraction', 'macroprudential', 'policy-mix', 'financial-stability'],
  scenario: {
    id: 'm6', title: 'The Housing Boom', profile: 'foundations', seed: 3, start: START, lags: 'simple',
    profileOverrides: { housing: true, finance: 'simple' },
    init: { growth: 2.4, inflation: q(2.3), unemployment: 4.9, cash: 2.0, confHalfLife: 60 },
    scripted: [{ t: 0, id: 'housing_frenzy', mag: 1.4, dur: 10 }], randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'cash', 'apra'],
  controls: 'sliders',
  diagrams: ['adas', 'housing'],
  duration: 12,
  predictions: true,
  hints: [
    { at: 'start', text: 'The wider economy is close to balance, but housing is not. Will one interest rate suit both?' },
    { at: 'quarter:2', text: 'APRA\'s serviceability buffer makes banks test whether borrowers could repay at a higher rate. It mainly affects new mortgages.' },
    { at: 'quarter:4', text: 'Compare what a cash rate rise does to unemployment with what tighter lending standards do.' },
  ],
  objectives: [
    { id: 'prices', text: 'Slow dwelling price growth to 7% a year or less by the end', metric: 'dwellingPriceYoY', op: '<=', value: 7, when: 'final', weight: 2 },
    { id: 'debt', text: 'Keep household debt at or below 188% of disposable income at the end', metric: 'householdDebtIncome', op: '<=', value: 188, when: 'final', weight: 1 },
    { id: 'inflation', text: 'Inflation between 2% and 3% at the end', metric: 'cpi', op: 'between', value: [2, 3], when: 'final', weight: 1 },
    { id: 'jobs', text: 'Keep unemployment at or below 5.3% every quarter', metric: 'unemployment', op: '<=', value: 5.3, when: 'all', weight: 1 },
    { id: 'growth', text: 'Keep annual GDP growth at or above 1.5% every quarter', metric: 'gdpGrowth', op: '>=', value: 1.5, when: 'all', weight: 1 },
  ],
  debrief: {
    plain: 'Cheap loans pushed up house prices and debt. Raising the cash rate alone would slow housing but also cost jobs across the economy. Tighter lending standards targeted mortgage borrowing more directly. Two problems usually need two tools.',
    university: 'Low rates had an unintended consequence in asset prices and leverage. The cash rate affects all borrowers and the exchange rate, so using it to target housing has wider costs. Macroprudential policy (Tinbergen\'s rule: one instrument per target) can address financial-stability risks while monetary policy focuses on inflation and employment.',
  },
  reflection: [
    'Explain how low interest rates can cause rising house prices and household debt.',
    'Why might the RBA be reluctant to raise rates just to cool housing?',
    'How does a macroprudential tool differ from the cash rate?',
  ],
  achievements: ['unintended-consequence', 'policy-mix'],
};

// ---------------------------------------------------------------------------
// Mission 7: The Policy Conflict (the RBA reacts; the student is Treasurer)
// ---------------------------------------------------------------------------
const M7 = {
  id: 'm7', module: 8, number: '7', title: 'The Policy Conflict', subtitle: 'Treasurer versus Reserve Bank',
  start: { growth: 3.4, inflation: 3.6, unemployment: 3.9, cash: 4.75 },
  briefing: {
    plain: 'You are the Treasurer. Your government is spending an extra $54bn a year. The economy is running hot: inflation is 3.6% and unemployment is 3.9%. The Reserve Bank is independent and is raising the cash rate to bring inflation down. In this mission the RBA sets rates itself. Households with mortgages are feeling the squeeze. (Fictional scenario.)',
    university: 'Expansionary fiscal policy and contractionary monetary policy are pulling AD in opposite directions. The RBA follows a forecast-based rule and will lean against any fiscal stimulus that adds to inflation. Investigate how fiscal settings change the cash rate the RBA chooses.',
  },
  learningOutcomes: [
    'Distinguish the institutions responsible for fiscal and monetary policy.',
    'Recognise offsetting effects on aggregate demand.',
    'Understand policy coordination and central bank independence.',
  ],
  concepts: ['policy-mix', 'central-bank-independence', 'fiscal-contraction', 'monetary-contraction', 'ad-shift', 'crowding-out'],
  scenario: {
    id: 'm7', title: 'The Policy Conflict', profile: 'foundations', seed: 9, start: START, lags: 'simple',
    profileOverrides: { autonomousRBA: true },
    policy: { rbaMode: 'auto', purchasesAdj: 0.02 },
    init: { growth: 3.4, inflation: q(3.6), unemployment: 3.9, cash: 4.5, confHalfLife: 30 },
    scripted: [], randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'transfers'],
  controls: 'sliders',
  diagrams: ['adas', 'cycle'],
  duration: 12,
  predictions: true,
  role: 'treasurer',
  hints: [
    { at: 'start', text: 'You cannot set the cash rate. Watch how the RBA reacts to what you do.' },
    { at: 'quarter:2', text: 'If the budget keeps adding to demand, the RBA has to keep rates higher to offset it.' },
    { at: 'condition:recession', text: 'Withdrawing stimulus too quickly can tip the economy into a downturn. The RBA cannot cut fast enough to stop it.' },
  ],
  objectives: [
    { id: 'inflation', text: 'Inflation between 2% and 3% at the end', metric: 'cpi', op: 'between', value: [2, 3], when: 'final', weight: 1 },
    { id: 'rates', text: 'Create room for the RBA to lower the cash rate to 3.75% or less by the end', metric: 'cash', op: '<=', value: 3.75, when: 'final', weight: 2 },
    { id: 'jobs', text: 'Keep unemployment at or below 5.2% every quarter', metric: 'unemployment', op: '<=', value: 5.2, when: 'all', weight: 1 },
    { id: 'growth', text: 'Keep annual GDP growth at or above 0.5% every quarter', metric: 'gdpGrowth', op: '>=', value: 0.5, when: 'all', weight: 1 },
    { id: 'budget', text: 'Reduce the budget deficit to 2.5% of GDP or less by the end', metric: 'budgetGDP', op: '>=', value: -2.5, when: 'final', weight: 1 },
  ],
  debrief: {
    plain: 'While the budget kept adding to demand, the RBA kept interest rates high to stop inflation. When you wound back the extra spending gradually, the RBA was able to cut rates. Pulling in opposite directions meant high interest rates and a bigger deficit for little extra growth.',
    university: 'Fiscal expansion against a central bank targeting inflation is largely offset: the RBA raises rates, crowding out interest-sensitive private spending. Gradual fiscal consolidation allowed lower rates, changing the composition of demand from G towards C and I. Independence means coordination happens through each institution responding to the other, not through direct control.',
  },
  reflection: [
    'Why did the RBA keep rates high while the government was spending more?',
    'Explain "offsetting effects on aggregate demand" using what happened in this mission.',
    'Why did a gradual reduction in spending work better than an immediate cut?',
  ],
  achievements: ['policy-mix'],
};

// ---------------------------------------------------------------------------
// Mission 8: Maintain Economic Stability (scripted shocks, realistic lags)
// ---------------------------------------------------------------------------
const M8 = {
  id: 'm8', module: 11, number: '8', title: 'Maintain Economic Stability', subtitle: 'Five years, two shocks',
  start: { growth: 2.5, inflation: 2.5, unemployment: 4.5, cash: 3.5 },
  briefing: {
    plain: 'The economy is in good shape: growth 2.5%, inflation 2.5%, unemployment 4.5%. Your job is to keep it that way for five years. Shocks will arrive. Policy now takes longer to work, especially interest rates. Diagnose each shock before you respond. (Fictional scenario.)',
    university: 'Realistic transmission lags apply: monetary policy takes four to eight quarters to have its full effect, and fiscal measures take a few quarters to roll out. Expect a supply shock and a demand shock. Each calls for a different response.',
  },
  learningOutcomes: [
    'Independently diagnose economic conditions.',
    'Select appropriate policies for demand and supply shocks.',
    'Understand implementation and transmission lags.',
    'Evaluate outcomes and adapt to changing circumstances.',
  ],
  concepts: ['lags', 'sras-shift', 'ad-shift', 'policy-mix', 'business-cycle', 'automatic-stabilisers'],
  scenario: {
    id: 'm8', title: 'Maintain Economic Stability', profile: 'foundations', seed: 21, start: START, lags: 'realistic',
    init: { growth: 2.5, inflation: q(2.5), unemployment: 4.5, cash: 3.5, confHalfLife: 8 },
    scripted: [{ t: 3, id: 'oil_shock', mag: 1, dur: 4 }, { t: 10, id: 'global_recession', mag: 1.1, dur: 6 }],
    randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'transfers', 'cash', 'supply'],
  controls: 'sliders',
  diagrams: ['adas', 'cycle', 'phillips'],
  duration: 20,
  predictions: true,
  hints: [
    { at: 'start', text: 'There is nothing wrong yet. Sometimes the best policy is to wait.' },
    { at: 'condition:stagflation', text: 'An oil shock raises costs. Is this a demand problem or a supply problem? Raising rates may cost jobs without fixing the cause.' },
    { at: 'condition:recession', text: 'World demand has fallen. Because of lags, a late response arrives after the worst has passed.' },
  ],
  objectives: [
    { id: 'jobs', text: 'Keep unemployment at or below 6% every quarter', metric: 'unemployment', op: '<=', value: 6.0, when: 'all', weight: 2 },
    { id: 'inflation', text: 'Average inflation between 1.75% and 3.25%', metric: 'cpi', op: 'between', value: [1.75, 3.25], when: 'average', weight: 1 },
    { id: 'growth', text: 'Average GDP growth of at least 2%', metric: 'gdpGrowth', op: '>=', value: 2.0, when: 'average', weight: 1 },
    { id: 'budget', text: 'Budget deficit no larger than 4.5% of GDP at the end', metric: 'budgetGDP', op: '>=', value: -4.5, when: 'final', weight: 1 },
    { id: 'finish', text: 'Finish with inflation between 1.5% and 3.5%', metric: 'cpi', op: 'between', value: [1.5, 3.5], when: 'final', weight: 1 },
  ],
  debrief: {
    plain: 'The oil shock raised prices for a while, then faded. Reacting hard to it would have cost jobs. The world recession cut demand, and support for spending helped limit job losses. Lags meant timing mattered as much as direction.',
    university: 'Supply shocks and demand shocks call for different responses. "Looking through" a temporary supply shock avoids amplifying the output loss. A demand shock calls for counter-cyclical policy; with long lags, early action and fast-acting fiscal measures are valuable. Withdrawing stimulus as recovery takes hold prevents overshooting.',
  },
  reflection: [
    'How did you tell the oil shock apart from the world recession?',
    'Give an example of a decision where lags affected your choice.',
    'Did any of your policies take effect when they were no longer needed? What would you change?',
  ],
  achievements: ['economic-detective'],
};

// ---------------------------------------------------------------------------
// Mission 9: The Soft Landing
// ---------------------------------------------------------------------------
const M9 = {
  id: 'm9', module: 7, number: '9', title: 'The Soft Landing', subtitle: 'Magnitude and timing',
  start: { growth: 3.6, inflation: 5.0, unemployment: 3.7, cash: 3.85 },
  briefing: {
    plain: 'Demand has been strong for a long time. Inflation is 5% and rising slowly. Unemployment is 3.7%. You need to slow the economy enough to bring inflation back to target, but not so much that it falls into recession. Interest rates take a year or more to work fully. (Fictional scenario.)',
    university: 'Excess demand is persistent, so inflation will not fall on its own quickly. Realistic lags apply. A soft landing needs the right magnitude and timing: tighten early enough to act on inflation, then ease before the lagged effects overshoot into a contraction.',
  },
  learningOutcomes: [
    'Recognise the phases of the business cycle: expansion, peak, contraction, trough.',
    'Explain why policy effectiveness depends on magnitude and timing.',
    'Avoid turning a slowdown into a recession.',
  ],
  concepts: ['business-cycle', 'monetary-contraction', 'lags', 'demand-pull', 'phillips-curve'],
  scenario: {
    id: 'm9', title: 'The Soft Landing', profile: 'foundations', seed: 13, start: START, lags: 'realistic',
    init: { growth: 3.6, inflation: q(5.0), unemployment: 3.7, cash: 3.85, confHalfLife: 40 },
    scripted: [], randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'cash'],
  controls: 'sliders',
  diagrams: ['adas', 'cycle', 'phillips'],
  duration: 12,
  predictions: true,
  hints: [
    { at: 'start', text: 'The longer you wait, the bigger the eventual rate rise has to be.' },
    { at: 'quarter:4', text: 'Your earlier changes are still working through the economy. Ask whether you need more, or whether it is time to ease.' },
    { at: 'condition:slowdown', text: 'Growth is slowing. That is the aim, but watch that it does not tip into recession.' },
    { at: 'condition:recession', text: 'This is a hard landing. Lags mean the tightening kept biting after it was needed.' },
  ],
  objectives: [
    { id: 'inflation', text: 'Inflation at or below 3% by the end', metric: 'cpi', op: '<=', value: 3.0, when: 'final', weight: 2 },
    { id: 'floor', text: 'Do not overshoot: inflation at or above 1.75% at the end', metric: 'cpi', op: '>=', value: 1.75, when: 'final', weight: 1 },
    { id: 'no-recession', text: 'No recession: annual GDP growth at or above 0.25% every quarter', metric: 'gdpGrowth', op: '>=', value: 0.25, when: 'all', weight: 2 },
    { id: 'jobs', text: 'Keep unemployment at or below 5% every quarter', metric: 'unemployment', op: '<=', value: 5.0, when: 'all', weight: 1 },
  ],
  debrief: {
    plain: 'A soft landing means slowing the economy without crashing it. Acting early and firmly, then easing off, worked best. Waiting too long, or keeping rates very high, caused a sharper slowdown.',
    university: 'Persistent excess demand required decisive early tightening. Because effects build over several quarters, policy had to be eased before inflation was fully back in the band. Magnitude and timing both matter: the same total tightening, delivered late, produces a deeper contraction.',
  },
  reflection: [
    'Sketch the business cycle for this mission. Mark the peak and say where the economy finished.',
    'Why did you start easing before inflation was back in the target band?',
    'What would a hard landing have looked like? Which objectives would it have failed?',
  ],
  achievements: ['soft-landing'],
};

// ---------------------------------------------------------------------------
// Mission 10: The Economic Mandate (capstone)
// ---------------------------------------------------------------------------
const M10 = {
  id: 'm10', module: 11, number: '10', title: 'The Economic Mandate', subtitle: 'Capstone: five years in charge',
  start: { growth: 1.6, inflation: 2.85, unemployment: 5.0, cash: 3.6 },
  briefing: {
    plain: 'You now control every tool: spending, tax, transfers, the cash rate and supply-side programmes. Growth is soft at 1.6%, inflation is 2.85% and unemployment is 5%. Over five years you will face several shocks, at home and abroad. Each shock makes sense, but you will not know when it is coming. Explain each major decision. (Fictional scenario.)',
    university: 'An open economy with a floating dollar and realistic lags. Expect a mix of supply, external and domestic demand shocks. You will be asked to justify major policy changes. Your explanations are assessed separately from the economic outcomes.',
  },
  learningOutcomes: [
    'Govern a simplified Australian economy independently.',
    'Diagnose shocks and choose appropriate instruments.',
    'Balance competing objectives over several years.',
    'Explain and justify policy decisions using economic reasoning.',
  ],
  concepts: ['policy-mix', 'lags', 'ad-shift', 'sras-shift', 'open-economy', 'supply-side', 'budget-balance'],
  scenario: {
    id: 'm10', title: 'The Economic Mandate', profile: 'foundations', seed: 42, start: START, lags: 'realistic',
    profileOverrides: { fxFloat: true },
    params: { passThrough: 0.1, psiT: 0.35 },
    init: { growth: 1.6, inflation: q(2.85), unemployment: 5.0, cash: 3.6, confHalfLife: 6 },
    scripted: [
      { t: 2, id: 'drought', mag: 1, dur: 6 },
      { t: 6, id: 'china_stimulus', mag: 1.1, dur: 8 },
      { t: 12, id: 'confidence_collapse', mag: 1.0, dur: 5 },
      { t: 16, id: 'oil_shock', mag: 0.7, dur: 4 },
    ],
    randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'transfers', 'cash', 'supply'],
  controls: 'sliders',
  diagrams: ['adas', 'cycle', 'phillips', 'fx', 'unemployment'],
  duration: 20,
  predictions: true,
  requireExplanations: true,
  hints: [
    { at: 'start', text: 'Guidance is limited in this mission. Use the news, the indicators and the diagrams to diagnose each shock.' },
  ],
  objectives: [
    { id: 'inflation', text: 'Average inflation between 1.5% and 3.5%', metric: 'cpi', op: 'between', value: [1.5, 3.5], when: 'average', weight: 1 },
    { id: 'jobs-avg', text: 'Average unemployment at or below 4.9%', metric: 'unemployment', op: '<=', value: 4.9, when: 'average', weight: 2 },
    { id: 'jobs-peak', text: 'Keep unemployment at or below 5.6% every quarter', metric: 'unemployment', op: '<=', value: 5.6, when: 'all', weight: 1 },
    { id: 'growth', text: 'Average GDP growth of at least 2.25%', metric: 'gdpGrowth', op: '>=', value: 2.25, when: 'average', weight: 1 },
    { id: 'budget', text: 'Budget deficit no larger than 4% of GDP at the end', metric: 'budgetGDP', op: '>=', value: -4.0, when: 'final', weight: 1 },
    { id: 'finish', text: 'Finish with inflation between 1.5% and 3.75%', metric: 'cpi', op: 'between', value: [1.5, 3.75], when: 'final', weight: 1 },
  ],
  debrief: {
    plain: 'You managed a drought, a commodity boom, a fall in confidence and an oil shock. Each called for a different response. Good outcomes and good reasoning are assessed separately: explain what you would keep and what you would change.',
    university: 'The capstone combined supply shocks (drought, oil), an external demand and terms-of-trade shock (Chinese stimulus) and a domestic demand shock (confidence). Effective management required diagnosis, appropriate instrument choice, attention to lags and the exchange rate, and a sustainable fiscal position.',
  },
  reflection: [
    'Choose your most important decision. Explain it using AD–AS and the transmission mechanism.',
    'Which shock was hardest to manage, and why?',
    'Where did your objectives conflict? How did you decide between them?',
    'What would you do differently if you replayed the mission with the same shocks?',
  ],
  achievements: ['economic-statesman', 'policy-mix'],
};

// ---------------------------------------------------------------------------
// Optional challenges
// ---------------------------------------------------------------------------
const CH_ZLB = {
  id: 'ch-zero-bound', module: 11, number: 'C1', title: 'The Zero Lower Bound', subtitle: 'Optional challenge', optional: true,
  start: { growth: -0.5, inflation: 0.6, unemployment: 6.6, cash: 0.5 },
  briefing: {
    plain: 'The economy is weak and prices are barely rising. Growth is −0.5%, inflation 0.6% and unemployment 6.6%. The cash rate is already 0.5%, so the RBA has very little room to cut. Weak demand is expected to last. (Fictional scenario.)',
    university: 'With the cash rate near its effective lower bound, conventional monetary policy has little room. Persistent weak demand risks a low-inflation trap. Fiscal policy must carry more of the load.',
  },
  learningOutcomes: [
    'Explain the effective lower bound on interest rates.',
    'Recognise when fiscal policy must carry more of the stabilisation load.',
    'Distinguish low inflation, disinflation and deflation.',
  ],
  concepts: ['lower-bound', 'fiscal-expansion', 'monetary-expansion', 'deflation', 'inflation-vs-price-level'],
  scenario: {
    id: 'ch-zero-bound', title: 'The Zero Lower Bound', profile: 'foundations', seed: 31, start: START, lags: 'simple',
    init: { growth: -0.5, inflation: q(0.6), unemployment: 6.6, cash: 0.5, confHalfLife: 80 },
    scripted: [], randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'transfers', 'cash'],
  controls: 'sliders',
  diagrams: ['adas', 'basket', 'cycle'],
  duration: 12,
  predictions: true,
  hints: [
    { at: 'start', text: 'How far can the cash rate fall from 0.5%? Is that enough?' },
    { at: 'quarter:4', text: 'If inflation is still very low, demand is still too weak.' },
  ],
  objectives: [
    { id: 'inflation', text: 'Lift inflation to at least 1.75% by the end', metric: 'cpi', op: '>=', value: 1.75, when: 'final', weight: 2 },
    { id: 'jobs', text: 'Bring unemployment to 5.25% or lower by the end', metric: 'unemployment', op: '<=', value: 5.25, when: 'final', weight: 2 },
    { id: 'growth', text: 'Average GDP growth of at least 2%', metric: 'gdpGrowth', op: '>=', value: 2.0, when: 'average', weight: 1 },
    { id: 'no-deflation', text: 'Avoid deflation: inflation at or above 0% every quarter', metric: 'cpi', op: '>=', value: 0, when: 'all', weight: 1 },
  ],
  debrief: {
    plain: 'With interest rates almost at zero, cutting them further could not do enough. Government spending and transfers filled the gap.',
    university: 'At the lower bound, the monetary transmission channel is constrained, so fiscal multipliers matter more. Sustained fiscal support closed the output gap and lifted inflation back towards target.',
  },
  reflection: [
    'Why could the RBA not solve this problem alone?',
    'Inflation was low but positive at the start. Was the price level falling? Explain.',
    'What risks come with large, sustained fiscal stimulus?',
  ],
  achievements: ['treasury-apprentice'],
};

const CH_PANDEMIC = {
  id: 'ch-pandemic', module: 11, number: 'C2', title: 'The Sudden Stop', subtitle: 'Optional challenge: a pandemic', optional: true,
  start: { growth: 2.3, inflation: 2.4, unemployment: 4.6, cash: 2.5 },
  briefing: {
    plain: 'The economy is growing normally: growth 2.3%, inflation 2.4%, unemployment 4.6%. Next quarter a pandemic will close borders and businesses. Spending and supply will both be disrupted. Support households and businesses through the shock, then withdraw support as the economy reopens. (Fictional scenario.)',
    university: 'A pandemic is both a demand shock (confidence, services exports) and a supply shock (costs, productivity). Temporary, targeted fiscal support limits job losses. The challenge is to withdraw it at the right time to avoid overheating in the rebound.',
  },
  learningOutcomes: [
    'Analyse a shock that affects both AD and AS.',
    'Design temporary, targeted fiscal support.',
    'Recognise the risks of withdrawing support too early or too late.',
  ],
  concepts: ['ad-shift', 'sras-shift', 'fiscal-expansion', 'transfers', 'lags', 'budget-balance'],
  scenario: {
    id: 'ch-pandemic', title: 'The Sudden Stop', profile: 'foundations', seed: 33, start: START, lags: 'simple',
    init: { growth: 2.3, inflation: q(2.4), unemployment: 4.6, cash: 2.5, confHalfLife: 8 },
    scripted: [{ t: 1, id: 'pandemic', mag: 1, dur: 5 }], randomEvents: false, noise: 0,
  },
  instruments: ['spending', 'tax', 'transfers', 'cash'],
  controls: 'sliders',
  diagrams: ['adas', 'cycle'],
  duration: 12,
  predictions: true,
  hints: [
    { at: 'quarter:1', text: 'Transfers reach households quickly. Government purchases support businesses directly.' },
    { at: 'quarter:6', text: 'The economy is reopening. Is the support still needed?' },
  ],
  objectives: [
    { id: 'jobs', text: 'Keep unemployment at or below 7% every quarter', metric: 'unemployment', op: '<=', value: 7.0, when: 'all', weight: 2 },
    { id: 'recovery', text: 'GDP growth of at least 2% at the end', metric: 'gdpGrowth', op: '>=', value: 2.0, when: 'final', weight: 1 },
    { id: 'debt', text: 'Public debt rises by no more than 12 percentage points of GDP', metric: 'change:debtGDP', op: '<=', value: 12, when: 'final', weight: 1 },
    { id: 'inflation', text: 'Keep inflation at or below 4.5% every quarter', metric: 'cpi', op: '<=', value: 4.5, when: 'all', weight: 1 },
  ],
  debrief: {
    plain: 'Temporary support kept many people in work while the economy was closed. Withdrawing it as the economy reopened kept the rebound from overheating.',
    university: 'The pandemic shifted AD left and SRAS left. Temporary fiscal transfers and purchases offset the demand collapse; timely withdrawal limited the debt cost and the inflationary rebound.',
  },
  reflection: [
    'Was the pandemic a demand shock, a supply shock, or both? Explain with AD–AS.',
    'Why were transfer payments useful in this shock?',
    'What would have happened if support had continued after the economy reopened?',
  ],
  achievements: ['economic-detective'],
};

export const MISSIONS = [M1A, M1B, M1C, M2, M3, M4, M5, M6, M7, M8, M9, M10, CH_ZLB, CH_PANDEMIC];
export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

// ---------------------------------------------------------------------------
// Campaign: the eleven Foundations modules (spec section 5)
// ---------------------------------------------------------------------------
export const CAMPAIGN = [
  { module: 1, title: 'Introduction to the Macroeconomy', summary: 'GDP, real versus nominal, growth, inflation, unemployment and the business cycle. Why the main objectives can conflict.', lesson: 'lesson-tour', missions: [] },
  { module: 2, title: 'Aggregate Demand', summary: 'AD = C + I + G + (X − M). Movements along the AD curve versus shifts of the curve.', lesson: 'lesson-ad', missions: [] },
  { module: 3, title: 'Aggregate Supply', summary: 'Short-run and long-run aggregate supply, production costs, productivity and supply shocks.', lesson: 'lesson-as', missions: [] },
  { module: 4, title: 'Fiscal Policy', summary: 'Government spending, taxation, transfers, deficits and the multiplier.', missions: ['m1a'] },
  { module: 5, title: 'Monetary Policy', summary: 'The RBA, the cash rate, borrowing costs, transmission and lags.', missions: ['m1b', 'm1c'] },
  { module: 6, title: 'Inflation', summary: 'Demand-pull and cost-push inflation, expectations, and inflation versus the price level.', lesson: 'lesson-inflation', missions: ['m2'] },
  { module: 7, title: 'Unemployment and the Business Cycle', summary: 'Cyclical, structural and frictional unemployment. Expansion, peak, contraction and trough.', lesson: 'lesson-unemployment', missions: ['m9'] },
  { module: 8, title: 'Policy Trade-offs', summary: 'Inflation versus unemployment, coordination, lags, unintended consequences and stagflation.', missions: ['m3', 'm6', 'm7'] },
  { module: 9, title: 'Supply-Side Policy', summary: 'Productivity, infrastructure, training, technology and long-run growth.', missions: ['m5'] },
  { module: 10, title: 'The Open Economy', summary: 'Exports, imports, the exchange rate, commodity prices and international shocks.', missions: ['m4'] },
  { module: 11, title: 'Independent Economic Management', summary: 'Govern with limited guidance through several shocks. Capstone and optional challenges.', missions: ['m8', 'm10'], challenges: ['ch-zero-bound', 'ch-pandemic'] },
];

// ---------------------------------------------------------------------------
// Reference policy paths (calibration). Not shown to students by default; a
// lecturer may reveal them as worked examples after the activity.
// ---------------------------------------------------------------------------
export const REFERENCE_SOLUTIONS = {
  m1a: [{ t: 0, changes: { purchasesAdj: 0.02 } }],
  m1b: [{ t: 0, changes: { cashRate: 1.6 } }],
  m1c: [{ t: 0, changes: { purchasesAdj: 0.01, cashRate: 2.1 } }],
  m2: [{ t: 0, changes: { cashRate: 5.6 } }, { t: 1, changes: { cashRate: 6.1 } }],
  m3: [
    { t: 0, changes: { cashRate: 5.5, purchasesAdj: 0.02, programmes: { training: 0.004, research: 0.004, infrastructure: 0.004 } } },
    { t: 4, changes: { cashRate: 4.1, purchasesAdj: 0 } },
  ],
  m4: [{ t: 1, changes: { purchasesAdj: 0.01 } }, { t: 4, changes: { purchasesAdj: 0.005 } }],
  m5: [{ t: 0, changes: { programmes: { training: 0.012, research: 0.004, infrastructure: 0 }, incomeTax: 0.265 } }],
  m6: [{ t: 0, changes: { serviceabilityBuffer: 4.0 } }, { t: 4, changes: { cashRate: 2.5 } }],
  m7: [{ t: 0, changes: { purchasesAdj: 0.01 } }, { t: 6, changes: { purchasesAdj: 0.005 } }],
  m8: [{ t: 10, changes: { cashRate: 2.0, purchasesAdj: 0.02 } }, { t: 15, changes: { cashRate: 3.0, purchasesAdj: 0 } }],
  m9: [{ t: 0, changes: { cashRate: 6.35 } }, { t: 4, changes: { cashRate: 5.35 } }, { t: 8, changes: { cashRate: 4.35 } }],
  m10: [{ t: 12, changes: { cashRate: 2.6, purchasesAdj: 0.02 } }, { t: 16, changes: { cashRate: 3.6, purchasesAdj: 0 } }],
  'ch-zero-bound': [{ t: 0, changes: { cashRate: 0.1, purchasesAdj: 0.02, transfersAdj: 0.01 } }],
  'ch-pandemic': [{ t: 1, changes: { purchasesAdj: 0.02, transfersAdj: 0.02 } }, { t: 6, changes: { purchasesAdj: 0, transfersAdj: 0 } }],
};

/** Which Foundations instrument a policy key belongs to (used by tests and the UI to enforce mission instruments). */
export function instrumentOf(key) {
  if (key === 'purchasesAdj') return 'spending';
  if (key === 'incomeTax') return 'tax';
  if (key === 'transfersAdj') return 'transfers';
  if (key === 'cashRate') return 'cash';
  if (key.startsWith('programmes')) return 'supply';
  if (key === 'serviceabilityBuffer' || key === 'dtiLimit' || key === 'capitalRequirement') return 'apra';
  return null;
}
