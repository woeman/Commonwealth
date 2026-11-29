// Lecturer Studio lesson presets (spec section 12).
//
// Each preset is a ready-made classroom activity. Lecturers can load one, edit any
// field in the Studio, and export it. All starting conditions are FICTIONAL.
//
// Schema
// { id, title, description, learningObjectives: [], suggestedDuration (minutes),
//   instructions: [student-facing steps], discussionQuestions: [],
//   markingGuide: [{ question, modelAnswer, criteria: [] }],
//   scenario: engine scenario (docs/CONTRACT.md), instruments: [], diagrams: [],
//   lab?: [hypothetical conditions shown in the Economic Laboratory: 'confC','confB','exports','importPrice','costs','productivity','labour'],
//   duration (quarters), predictions: bool,
//   groups?: [{ id, label, instruments, note? }]   // controlled experiments: every group gets the identical scenario and seed
// }

const START = { year: 2027, q: 1 };
const q = (annual) => +(400 * (Math.pow(1 + annual / 100, 0.25) - 1)).toFixed(3);
const base = (id, title, init, extra = {}) => ({
  id, title, profile: 'foundations', seed: 2027, start: START, lags: 'simple',
  init: { cash: 3.6, confHalfLife: 10, ...init, inflation: q(init.inflation ?? 2.5) },
  scripted: [], randomEvents: false, noise: 0, ...extra,
});

const RECESSION = { growth: -1.2, inflation: 1.4, unemployment: 7.2, cash: 3.6, confHalfLife: 10 };
const BOOM = { growth: 4.3, inflation: 6.1, unemployment: 3.2, cash: 4.1, confHalfLife: 12 };
const STEADY = { growth: 2.5, inflation: 2.5, unemployment: 4.5, cash: 3.5, confHalfLife: 8 };

export const LESSON_PRESETS = [
  {
    id: 'preset-expansionary-fiscal',
    title: 'Expansionary fiscal policy',
    description: 'Students use government spending and tax cuts to lift a fictional economy out of recession, and compare the two levers.',
    learningObjectives: [
      'Identify expansionary fiscal policy.',
      'Explain why government purchases are part of aggregate demand.',
      'Explain how a tax cut affects disposable income and consumption.',
      'Describe the effect on the budget balance.',
    ],
    suggestedDuration: 30,
    instructions: [
      'Read the briefing. Record GDP growth, inflation and unemployment.',
      'Predict what will happen if the government spends an extra $27bn a year.',
      'Raise government spending by two steps. Advance four quarters.',
      'Record the indicators and the budget balance.',
      'Reset the scenario. This time cut income tax by a similar amount instead.',
      'Advance four quarters and compare the two results.',
    ],
    discussionQuestions: [
      'Which lever had the larger effect on real GDP in the first year? Why?',
      'Why does a tax cut not raise spending dollar for dollar?',
      'What happened to the budget balance, and why does that matter?',
    ],
    markingGuide: [
      {
        question: 'Explain why an increase in government purchases shifts AD to the right.',
        modelAnswer: 'Government purchases (G) are a component of aggregate demand (AD = C + I + G + X − M). Higher G raises spending at every price level, so AD shifts right. Extra income then raises consumption: the multiplier effect.',
        criteria: ['States that G is a component of AD', 'Describes a rightward shift (not a movement along)', 'Mentions the multiplier or induced consumption'],
      },
      {
        question: 'Why was the effect of the tax cut smaller in the first round?',
        modelAnswer: 'A tax cut raises disposable income, but households save part of it and spend some on imports. Only the share that is spent on domestic output adds to AD in the first round.',
        criteria: ['Links tax cut to disposable income', 'Identifies saving (MPC below 1)', 'Mentions import leakage or other leakages'],
      },
    ],
    scenario: base('preset-expansionary-fiscal', 'Expansionary fiscal policy', RECESSION),
    instruments: ['spending', 'tax'],
    diagrams: ['adas', 'cycle'],
    duration: 8,
    predictions: true,
  },
  {
    id: 'preset-contractionary-fiscal',
    title: 'Contractionary fiscal policy',
    description: 'An overheating economy with demand-pull inflation. Students cut spending or raise taxes and observe the trade-offs.',
    learningObjectives: [
      'Identify contractionary fiscal policy.',
      'Explain the leftward shift of AD.',
      'Recognise the effect on unemployment and the budget.',
    ],
    suggestedDuration: 30,
    instructions: [
      'Read the briefing and identify the economic condition.',
      'Predict the effect of cutting government spending on output, prices and unemployment.',
      'Reduce government spending by two steps and advance four quarters.',
      'Reset. Raise income tax instead and advance four quarters.',
      'Compare inflation, unemployment and the budget balance across the two runs.',
    ],
    discussionQuestions: [
      'Did prices fall, or did they rise more slowly? Use the consumer basket to check.',
      'Why might a government find contractionary fiscal policy politically difficult?',
      'What happened to unemployment? Is that cost worth paying?',
    ],
    markingGuide: [
      {
        question: 'Explain how contractionary fiscal policy reduces demand-pull inflation.',
        modelAnswer: 'Lower government purchases or higher taxes reduce aggregate demand, shifting AD left. With less excess demand, firms face less pressure to raise prices, so inflation falls. Output and employment also fall in the short run.',
        criteria: ['Identifies an AD shift to the left', 'Links lower demand to lower inflationary pressure', 'Acknowledges the short-run output or employment cost'],
      },
    ],
    scenario: base('preset-contractionary-fiscal', 'Contractionary fiscal policy', BOOM),
    instruments: ['spending', 'tax'],
    diagrams: ['adas', 'basket'],
    duration: 8,
    predictions: true,
  },
  {
    id: 'preset-expansionary-monetary',
    title: 'Expansionary monetary policy',
    description: 'Students act as the RBA\'s Monetary Policy Board, lower the cash rate during a recession and trace the transmission mechanism.',
    learningObjectives: [
      'Identify expansionary monetary policy.',
      'Distinguish the cash rate from mortgage and business lending rates.',
      'Describe the transmission chain and its lags.',
    ],
    suggestedDuration: 30,
    instructions: [
      'Read the briefing. Note the cash rate and the mortgage rate.',
      'Predict the effect of cutting the cash rate from 3.6% to 2.1% on consumption, investment, AD, GDP, unemployment and the price level.',
      'Cut the cash rate to 2.1% and advance one quarter at a time for four quarters.',
      'Each quarter, record mortgage rates, investment, GDP growth and unemployment.',
      'Explain why the effect builds over time.',
    ],
    discussionQuestions: [
      'Why does the RBA not control mortgage rates directly?',
      'Which components of AD responded to the lower cash rate?',
      'Why did unemployment respond more slowly than GDP?',
    ],
    markingGuide: [
      {
        question: 'Outline the transmission mechanism of a cut in the cash rate.',
        modelAnswer: 'A lower cash rate lowers banks\' funding costs, so lending rates such as mortgage and business rates fall. Borrowing becomes cheaper and saving less rewarding, so consumption and investment rise. AD shifts right, raising real GDP and reducing cyclical unemployment, with upward pressure on prices.',
        criteria: ['Cash rate → lending rates', 'Lending rates → consumption and investment', 'AD shifts right → GDP up, unemployment down', 'Mentions lags or partial pass-through'],
      },
    ],
    scenario: base('preset-expansionary-monetary', 'Expansionary monetary policy', RECESSION),
    instruments: ['cash'],
    diagrams: ['adas', 'cycle'],
    duration: 8,
    predictions: true,
  },
  {
    id: 'preset-contractionary-monetary',
    title: 'Contractionary monetary policy',
    description: 'High demand-pull inflation. Students raise the cash rate, observe the lagged effect and the cost in jobs.',
    learningObjectives: [
      'Identify contractionary monetary policy.',
      'Explain how higher borrowing costs reduce AD.',
      'Recognise transmission lags and the risk of over-tightening.',
    ],
    suggestedDuration: 30,
    instructions: [
      'Read the briefing and record the starting indicators.',
      'Predict the effects of raising the cash rate by 1.5 percentage points.',
      'Raise the cash rate and advance eight quarters, one at a time.',
      'Mark on the timeline the quarter in which inflation peaks and starts to fall.',
      'Reset and try a much larger rise. Compare unemployment and growth.',
    ],
    discussionQuestions: [
      'Why does inflation keep rising for a while after rates go up?',
      'What is the risk of raising rates too far?',
      'Who is most affected by higher interest rates?',
    ],
    markingGuide: [
      {
        question: 'Explain why a larger rate rise is not always better when fighting inflation.',
        modelAnswer: 'Higher rates reduce AD and inflation, but they also reduce output and employment. Because the effects arrive with a lag, an overly large rise can keep biting after inflation is under control, causing an unnecessary recession.',
        criteria: ['States the inflation–unemployment trade-off', 'Refers to lags', 'Mentions the risk of recession or overshooting'],
      },
    ],
    scenario: base('preset-contractionary-monetary', 'Contractionary monetary policy', BOOM),
    instruments: ['cash'],
    diagrams: ['adas', 'phillips'],
    duration: 10,
    predictions: true,
  },
  {
    id: 'preset-fiscal-vs-monetary',
    title: 'Fiscal versus monetary policy: a controlled experiment',
    description: 'Four groups receive the identical recession on the identical seed. Group A uses fiscal policy only, B monetary only, C both, D no intervention. Compare outcomes at the end: differences come from policy, not luck.',
    learningObjectives: [
      'Compare fiscal and monetary policy as demand-management tools.',
      'Understand the value of a control group.',
      'Interpret differences in timing, composition of demand and the budget.',
    ],
    suggestedDuration: 50,
    instructions: [
      'Your lecturer will assign you to Group A, B, C or D. Only your group\'s tools are available.',
      'Read the briefing. Write down the starting indicators.',
      'Agree a policy plan with your group and record it before you start.',
      'Advance two years (eight quarters), adjusting policy as you go.',
      'Export your results file at the end and submit it.',
      'In class, compare the four groups\' GDP growth, unemployment, inflation and budget balance.',
    ],
    discussionQuestions: [
      'Which group recovered fastest? Why?',
      'Did the no-intervention group recover at all? What does that tell you about the economy\'s self-correction?',
      'Which group ended with the largest budget deficit? Was it worth it?',
      'Why is it important that every group faced exactly the same shocks?',
    ],
    markingGuide: [
      {
        question: 'Compare the speed and side-effects of fiscal and monetary policy in this experiment.',
        modelAnswer: 'Fiscal policy (Group A) raised AD quickly because government purchases enter AD directly, but it widened the budget deficit. Monetary policy (Group B) worked more slowly through borrowing costs, consumption and investment, with little direct budget cost. Group C recovered with a smaller fiscal cost than A. Group D shows the slower self-correction without policy.',
        criteria: ['Correctly compares timing', 'Identifies the budget cost of fiscal policy', 'Uses Group D as a counterfactual', 'Refers to the composition of demand (G versus C and I)'],
      },
    ],
    scenario: base('preset-fiscal-vs-monetary', 'Fiscal versus monetary policy', RECESSION, { seed: 7 }),
    instruments: ['spending', 'tax', 'cash'],
    diagrams: ['adas', 'cycle'],
    duration: 8,
    predictions: true,
    groups: [
      { id: 'A', label: 'Fiscal policy only', instruments: ['spending', 'tax'] },
      { id: 'B', label: 'Monetary policy only', instruments: ['cash'] },
      { id: 'C', label: 'Fiscal and monetary policy', instruments: ['spending', 'tax', 'cash'] },
      { id: 'D', label: 'No intervention (control group)', instruments: [], note: 'Advance time without changing policy.' },
    ],
  },
  {
    id: 'preset-demand-pull',
    title: 'Demand-pull inflation',
    description: 'Students raise household and business confidence in the Economic Laboratory and watch excess demand pull up inflation.',
    learningObjectives: [
      'Explain demand-pull inflation using AD–AS.',
      'Relate the output gap to inflationary pressure.',
      'Distinguish a hypothetical condition from a policy instrument.',
    ],
    suggestedDuration: 25,
    instructions: [
      'Open the Economic Laboratory. These sliders are hypothetical conditions, not government policies.',
      'Raise household confidence by a large step and advance two quarters.',
      'Watch the AD curve and the output gap. Record inflation.',
      'Advance four more quarters. What happens to inflation and unemployment?',
    ],
    discussionQuestions: [
      'Why does inflation rise when output exceeds potential?',
      'Which curve shifted? Did SRAS shift as well?',
      'Which policies could reduce demand-pull inflation?',
    ],
    markingGuide: [
      {
        question: 'Explain demand-pull inflation using the AD–AS model.',
        modelAnswer: 'An increase in a component of AD (here consumption) shifts AD right. Output rises above potential and firms raise prices as capacity tightens, so the price level rises along the upward-sloping SRAS. Sustained excess demand produces ongoing inflation.',
        criteria: ['AD shifts right', 'Output above potential / positive output gap', 'Movement along SRAS raises the price level'],
      },
    ],
    scenario: base('preset-demand-pull', 'Demand-pull inflation', STEADY),
    instruments: [],
    lab: ['confC', 'confB', 'exports'],
    diagrams: ['adas', 'phillips', 'basket'],
    duration: 8,
    predictions: true,
  },
  {
    id: 'preset-cost-push',
    title: 'Cost-push inflation',
    description: 'An oil price shock raises production costs. Students identify the SRAS shift and compare it with demand-pull inflation.',
    learningObjectives: [
      'Explain cost-push inflation using AD–AS.',
      'Recognise an adverse SRAS shift.',
      'Contrast cost-push with demand-pull inflation.',
    ],
    suggestedDuration: 30,
    instructions: [
      'Read the news headline in quarter 1.',
      'Predict: does the oil shock shift AD or SRAS? In which direction?',
      'Advance four quarters without changing policy. Record GDP, inflation and unemployment.',
      'Reset. Try raising the cash rate when the shock arrives. Compare outcomes.',
    ],
    discussionQuestions: [
      'How did this inflation differ from demand-pull inflation?',
      'Why is raising interest rates a costly response to a supply shock?',
      'What would happen if inflation expectations rose?',
    ],
    markingGuide: [
      {
        question: 'Why does a cost-push shock create a dilemma for policymakers?',
        modelAnswer: 'Higher costs shift SRAS left, raising prices and reducing output together. Contractionary policy would lower inflation but deepen the fall in output; expansionary policy would support output but add to inflation.',
        criteria: ['SRAS shifts left', 'Higher prices and lower output together', 'Explains the policy trade-off'],
      },
    ],
    scenario: base('preset-cost-push', 'Cost-push inflation', STEADY, { scripted: [{ t: 1, id: 'oil_shock', mag: 1.2, dur: 4 }] }),
    instruments: ['cash', 'spending'],
    lab: ['costs', 'importPrice'],
    diagrams: ['adas', 'phillips', 'basket'],
    duration: 8,
    predictions: true,
  },
  {
    id: 'preset-business-cycle',
    title: 'The business cycle',
    description: 'A sequence of scripted shocks produces expansion, peak, contraction and trough. Students label each phase.',
    learningObjectives: [
      'Identify expansion, peak, contraction and trough.',
      'Define a recession.',
      'Relate the cycle to unemployment and inflation.',
    ],
    suggestedDuration: 30,
    instructions: [
      'Do not change any policy in this activity.',
      'Advance one quarter at a time for five years.',
      'On the business cycle chart, mark each peak and trough.',
      'Record the quarters in which unemployment rises and falls.',
    ],
    discussionQuestions: [
      'Did unemployment peak at the same time as the trough in output? Why or why not?',
      'Was there a technical recession (two quarters of falling real GDP)?',
      'What caused each turning point?',
    ],
    markingGuide: [
      {
        question: 'Describe the four phases of the business cycle you observed.',
        modelAnswer: 'Expansion: real GDP grows and unemployment falls. Peak: output is at its highest relative to trend. Contraction: output falls and unemployment rises. Trough: the lowest point before recovery begins.',
        criteria: ['Names all four phases in order', 'Links each to output and unemployment', 'Uses evidence from the simulation'],
      },
    ],
    scenario: base('preset-business-cycle', 'The business cycle', STEADY, {
      scripted: [{ t: 2, id: 'business_optimism', mag: 1, dur: 4 }, { t: 9, id: 'confidence_collapse', mag: 1.2, dur: 5 }],
    }),
    instruments: [],
    diagrams: ['cycle', 'adas', 'unemployment'],
    duration: 20,
    predictions: false,
  },
  {
    id: 'preset-adas-shifts',
    title: 'AD–AS curve shifts',
    description: 'A free laboratory: students move one hypothetical condition at a time and classify each change as an AD or SRAS/LRAS shift.',
    learningObjectives: [
      'Distinguish a shift of a curve from a movement along it.',
      'Classify changes as demand-side or supply-side.',
      'Predict the effect of each shift on output and the price level.',
    ],
    suggestedDuration: 40,
    instructions: [
      'Open the Economic Laboratory.',
      'Change one condition at a time: household confidence, export demand, production costs, productivity.',
      'Before each change, predict which curve will shift and in which direction.',
      'Advance one quarter, check your prediction, then reset.',
      'Complete the table: condition, curve shifted, direction, effect on Y and P.',
    ],
    discussionQuestions: [
      'Why does a change in the price level cause a movement along AD rather than a shift?',
      'Which changes shifted SRAS but not LRAS?',
      'Which change raised output without raising prices? Why?',
    ],
    markingGuide: [
      {
        question: 'A rise in labour productivity: which curves shift and what happens to output and prices?',
        modelAnswer: 'Higher productivity raises the economy\'s productive capacity, shifting LRAS and SRAS to the right. Output rises and there is downward pressure on the price level.',
        criteria: ['Identifies supply-side change', 'Both LRAS and SRAS shift right', 'Output up, downward pressure on prices'],
      },
    ],
    scenario: base('preset-adas-shifts', 'AD–AS curve shifts', STEADY, { lags: 'none' }),
    instruments: [],
    lab: ['confC', 'confB', 'exports', 'importPrice', 'costs', 'productivity', 'labour'],
    diagrams: ['adas', 'cross'],
    duration: 4,
    predictions: true,
  },
  {
    id: 'preset-unemployment',
    title: 'Unemployment',
    description: 'Students separate cyclical, structural and frictional unemployment and test which policies reduce each.',
    learningObjectives: [
      'Define cyclical, structural and frictional unemployment.',
      'Explain why demand-side policy mainly affects cyclical unemployment.',
      'Identify policies that reduce structural unemployment.',
    ],
    suggestedDuration: 35,
    instructions: [
      'Open the unemployment breakdown chart. Record each type of unemployment.',
      'Use fiscal or monetary stimulus to close the output gap. Advance six quarters.',
      'Which type of unemployment fell?',
      'Now fund a training programme. Advance eight more quarters and record the natural rate.',
    ],
    discussionQuestions: [
      'Why did stimulus not reduce structural unemployment?',
      'Why does training take so long to work?',
      'Can unemployment ever reach zero? Why not?',
    ],
    markingGuide: [
      {
        question: 'Why might demand stimulus fail to reduce structural unemployment?',
        modelAnswer: 'Structural unemployment comes from a mismatch between workers\' skills or locations and the jobs available. Extra demand creates jobs, but not necessarily ones these workers can fill. Training or mobility policies address the mismatch.',
        criteria: ['Defines structural unemployment as mismatch', 'Explains why demand does not fix mismatch', 'Suggests an appropriate supply-side policy'],
      },
    ],
    scenario: base('preset-unemployment', 'Unemployment', { growth: 0.8, inflation: 1.9, unemployment: 6.4, cash: 3.6, confHalfLife: 12, uStar: 5.2 }),
    instruments: ['spending', 'cash', 'supply'],
    diagrams: ['unemployment', 'adas', 'cycle'],
    duration: 16,
    predictions: true,
  },
  {
    id: 'preset-economic-growth',
    title: 'Economic growth',
    description: 'A long-run activity: students compare short-run demand stimulus with investment in productive capacity over five years.',
    learningObjectives: [
      'Distinguish short-run growth from long-run growth in potential output.',
      'Explain the sources of long-run growth: capital, labour, productivity.',
      'Interpret LRAS shifts.',
    ],
    suggestedDuration: 40,
    instructions: [
      'Run A: increase government purchases for five years. Record potential GDP and real GDP at the end.',
      'Reset. Run B: fund infrastructure, training and research instead. Record the same figures.',
      'Compare the two runs on the AD–AS diagram and the potential GDP chart.',
    ],
    discussionQuestions: [
      'Which run raised potential GDP more? Why?',
      'Why did Run A raise inflation more than Run B?',
      'What are the risks of supply-side programmes (cost, delivery, time)?',
    ],
    markingGuide: [
      {
        question: 'Explain why demand stimulus alone cannot raise long-run growth.',
        modelAnswer: 'Long-run output is limited by productive capacity (LRAS), which depends on capital, labour and productivity. Demand stimulus moves output along SRAS; once output exceeds potential, it mainly raises prices. Only an increase in capacity shifts LRAS right.',
        criteria: ['Identifies LRAS / potential output as the long-run limit', 'Explains that demand raises prices once at capacity', 'Names a source of long-run growth'],
      },
    ],
    scenario: base('preset-economic-growth', 'Economic growth', STEADY, { scripted: [{ t: 1, id: 'ai_revolution', mag: 0.6, dur: 16 }] }),
    instruments: ['spending', 'tax', 'supply'],
    diagrams: ['adas', 'cycle'],
    duration: 20,
    predictions: false,
  },
  {
    id: 'preset-stagflation',
    title: 'Stagflation',
    description: 'The Mission 3 energy crisis as a lecturer activity: no single tool fixes high inflation and weak growth at the same time.',
    learningObjectives: [
      'Define stagflation.',
      'Explain why demand management faces a trade-off after a supply shock.',
      'Evaluate competing objectives.',
    ],
    suggestedDuration: 45,
    instructions: [
      'Read the briefing. Identify the shock and the curve it shifts.',
      'Try raising the cash rate only. Advance ten quarters and record the outcomes.',
      'Reset. Try fiscal stimulus only. Record the outcomes.',
      'Reset. Design a combination and record the outcomes.',
      'Decide which run best balances inflation and unemployment, and justify it.',
    ],
    discussionQuestions: [
      'Why did no single instrument meet every objective?',
      'How did the exchange rate affect inflation when interest rates rose?',
      'Should policymakers "look through" a temporary supply shock?',
    ],
    markingGuide: [
      {
        question: 'Explain why stagflation is difficult to manage with demand-side policy.',
        modelAnswer: 'Stagflation follows an adverse supply shock that shifts SRAS left: prices rise and output falls. Demand policy only shifts AD, so it can reduce inflation (AD left) or support output (AD right) but not both at once. Policymakers must prioritise or combine instruments.',
        criteria: ['Adverse SRAS shift', 'AD policy trades one objective for the other', 'Discusses prioritisation, combination or supply-side responses'],
      },
    ],
    scenario: {
      id: 'preset-stagflation', title: 'Stagflation', profile: 'foundations', seed: 7, start: START, lags: 'simple',
      profileOverrides: { fxFloat: true },
      init: { growth: 0.2, inflation: q(6.4), unemployment: 6.1, cash: 3.6, confHalfLife: 8 },
      scripted: [{ t: 0, id: 'energy_crisis', mag: 0.6, dur: 6 }], randomEvents: false, noise: 0,
    },
    instruments: ['spending', 'tax', 'transfers', 'cash', 'supply'],
    diagrams: ['adas', 'phillips', 'fx'],
    duration: 10,
    predictions: true,
  },
  {
    id: 'preset-supply-side',
    title: 'Supply-side policy',
    description: 'Students fund training, research and infrastructure and track potential output and the natural rate of unemployment.',
    learningObjectives: [
      'Identify supply-side policies.',
      'Explain how they shift LRAS.',
      'Recognise their short-run demand effects and long lags.',
    ],
    suggestedDuration: 35,
    instructions: [
      'Record potential GDP and the natural rate of unemployment.',
      'Fund one supply-side programme at a time. Advance four years for each, resetting between runs.',
      'Record the change in potential GDP, the natural rate and inflation.',
    ],
    discussionQuestions: [
      'Which programme raised potential GDP most? Which lowered the natural rate?',
      'Why did inflation rise in the first year?',
      'How could the government fund these programmes without overheating the economy?',
    ],
    markingGuide: [
      {
        question: 'Distinguish the short-run and long-run effects of a training programme.',
        modelAnswer: 'In the short run, the programme is government spending, so it adds to AD. In the long run, a more skilled workforce lowers structural unemployment and raises productivity, shifting LRAS right.',
        criteria: ['Short run: AD effect', 'Long run: LRAS shift', 'Mentions structural unemployment or productivity'],
      },
    ],
    scenario: base('preset-supply-side', 'Supply-side policy', STEADY),
    instruments: ['supply', 'tax'],
    diagrams: ['adas', 'unemployment'],
    duration: 16,
    predictions: true,
  },
  {
    id: 'preset-policy-coordination',
    title: 'Policy coordination',
    description: 'The RBA sets the cash rate independently while students, as Treasurer, discover how fiscal settings change the RBA\'s response.',
    learningObjectives: [
      'Distinguish the roles of the Treasurer and the RBA.',
      'Recognise offsetting fiscal and monetary policy.',
      'Discuss central bank independence.',
    ],
    suggestedDuration: 40,
    instructions: [
      'You are the Treasurer. The RBA sets the cash rate on its own.',
      'Increase government spending further and advance four quarters. Watch the cash rate.',
      'Reset. Reduce spending gradually instead and advance eight quarters.',
      'Compare the cash rate, mortgage rates and the budget in the two runs.',
    ],
    discussionQuestions: [
      'Why did the RBA raise rates when the government spent more?',
      'Who gained and who lost when fiscal and monetary policy pulled in opposite directions?',
      'Should the RBA be independent of the government? Give one argument for and one against.',
    ],
    markingGuide: [
      {
        question: 'Explain how an independent central bank can offset fiscal stimulus.',
        modelAnswer: 'If fiscal stimulus raises AD and inflation above target, an inflation-targeting central bank raises the cash rate. Higher borrowing costs reduce consumption and investment, offsetting much of the fiscal impulse. The composition of demand shifts from private spending to government spending.',
        criteria: ['Fiscal stimulus raises AD and inflation', 'RBA responds with higher rates', 'Private spending is crowded out / offset'],
      },
    ],
    scenario: {
      id: 'preset-policy-coordination', title: 'Policy coordination', profile: 'foundations', seed: 9, start: START, lags: 'simple',
      profileOverrides: { autonomousRBA: true }, policy: { rbaMode: 'auto', purchasesAdj: 0.02 },
      init: { growth: 3.4, inflation: q(3.6), unemployment: 3.9, cash: 4.5, confHalfLife: 30 },
      scripted: [], randomEvents: false, noise: 0,
    },
    instruments: ['spending', 'tax', 'transfers'],
    diagrams: ['adas', 'cycle'],
    duration: 12,
    predictions: true,
  },
  {
    id: 'preset-international-shocks',
    title: 'International economic shocks',
    description: 'A fall in Chinese demand for Australian commodities, with a floating Australian dollar. Students compare policy responses.',
    learningObjectives: [
      'Explain how international shocks affect Australian AD.',
      'Describe the role of the exchange rate as a shock absorber.',
      'Compare domestic policy responses.',
    ],
    suggestedDuration: 40,
    instructions: [
      'Read the briefing. Predict the effect of lower commodity exports on AD.',
      'Advance four quarters without changing policy. Record exports, the Australian dollar and unemployment.',
      'Reset. Respond with monetary policy. Record the same figures.',
      'Reset. Respond with fiscal policy. Compare all three runs.',
    ],
    discussionQuestions: [
      'Why did the Australian dollar fall?',
      'How did the lower dollar help some industries and hurt others?',
      'Why did inflation rise even though the economy was weaker?',
    ],
    markingGuide: [
      {
        question: 'Explain how a floating exchange rate cushions a fall in commodity export demand.',
        modelAnswer: 'Lower commodity prices and demand reduce export earnings and the terms of trade, so the Australian dollar depreciates. A lower dollar makes other Australian exports cheaper abroad and imports dearer, raising net exports and partly offsetting the fall in AD. It also adds to import prices and inflation.',
        criteria: ['Links the shock to depreciation', 'Depreciation raises net exports', 'Notes the effect on import prices / inflation'],
      },
    ],
    scenario: {
      id: 'preset-international-shocks', title: 'International economic shocks', profile: 'foundations', seed: 11, start: START, lags: 'simple',
      profileOverrides: { fxFloat: true }, params: { passThrough: 0.1, psiT: 0.35 },
      init: { growth: 2.6, inflation: q(2.5), unemployment: 4.6, cash: 3.6, confHalfLife: 8 },
      scripted: [{ t: 1, id: 'commodity_collapse', mag: 1.3, dur: 8 }], randomEvents: false, noise: 0,
    },
    instruments: ['spending', 'tax', 'cash'],
    diagrams: ['adas', 'fx'],
    duration: 12,
    predictions: true,
  },
];

export const PRESET_BY_ID = Object.fromEntries(LESSON_PRESETS.map((p) => [p.id, p]));
