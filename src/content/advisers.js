// Economic advisers: FICTIONAL contemporary economists, each representing a broad
// intellectual tradition. The real economists listed under `influences` are named only as
// intellectual influences on the tradition; nothing here is, or should be presented as, a
// quotation from any real person. All commentary is generated from the simulated state.
//
// Design rules
//  * Every adviser reasons from a framework, cites the indicators that framework cares
//    about, and says what evidence would weaken their case (`caveat`).
//  * In recessions and booms the traditions disagree for principled reasons (different
//    causal stories, different weights on risks), not because some are foolish.
//  * No school is always right: each recommendation is conditional on the state, and some
//    advisers explicitly say when their framework has little to add.
//
// stance: { fiscal, monetary, structural } in [-1, 1]
//   fiscal +1 = expand, −1 = consolidate; monetary +1 = ease, −1 = tighten;
//   structural: +1 = more market reliance / deregulation, −1 = more public direction.

const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–');
const f0 = (x) => (Number.isFinite(x) ? x.toFixed(0) : '–');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const ADVISERS = [
  {
    id: 'whitcombe', name: 'Dr Eleanor Whitcombe', title: 'Visiting Fellow, Centre for Market Studies',
    school: 'Classical liberal', schoolId: 'classical',
    influences: ['Adam Smith', 'David Ricardo', 'John Stuart Mill', 'Jean-Baptiste Say'],
    portrait: { hue: 210, skin: 0.25, hair: 'bun', hairColor: '#b8b2a6', glasses: true, beard: 'none', age: 64, accessory: 'pearls', expression: 'serious' },
    framework: 'Prosperity comes from specialisation, trade, saving and secure property rights. Markets coordinate dispersed decisions through prices; government should supply public goods and stable rules rather than steer the cycle.',
    strengths: ['Long-run growth and comparative advantage', 'Costs of protection and rent-seeking', 'Incentive effects of taxes'],
    blindSpots: ['Can underrate how long unemployment persists when wages and prices adjust slowly', 'Says little about demand shortfalls at the zero lower bound'],
  },
  {
    id: 'reinholt', name: 'Tobias Reinholt', title: 'Independent economist and author',
    school: 'Austrian', schoolId: 'austrian',
    influences: ['Carl Menger', 'Ludwig von Mises', 'Friedrich Hayek', 'Eugen von Böhm-Bawerk'],
    portrait: { hue: 30, skin: 0.2, hair: 'wavy', hairColor: '#5b4632', glasses: false, beard: 'full', age: 52, accessory: 'scarf', expression: 'wry' },
    framework: 'Interest rates are prices that coordinate saving with investment across time. Holding them below their natural level fuels credit booms and malinvestment; the bust is the painful liquidation of projects that should never have started.',
    strengths: ['Credit cycles and asset-price booms', 'Knowledge problems facing central planners', 'Unintended consequences of intervention'],
    blindSpots: ['Downturns caused by external demand shocks rather than credit booms', 'Social and political costs of prolonged deflationary adjustment'],
  },
  {
    id: 'halloran', name: 'Professor Ruth Halloran', title: 'Professor of Macroeconomics',
    school: 'Keynesian', schoolId: 'keynesian',
    influences: ['John Maynard Keynes', 'Alvin Hansen', 'John Hicks', 'Paul Samuelson'],
    portrait: { hue: 350, skin: 0.35, hair: 'short', hairColor: '#7a7a7a', glasses: true, beard: 'none', age: 61, accessory: 'scarf', expression: 'warm' },
    framework: 'Output and employment are determined by aggregate demand in the short run. Spending by one is income to another, so shortfalls can be self-reinforcing; fiscal policy is the strongest tool when private demand and monetary policy are weak.',
    strengths: ['Demand shortfalls and multipliers', 'Policy at the zero lower bound', 'Automatic stabilisers'],
    blindSpots: ['Supply shocks, where stimulus adds to inflation', 'Implementation lags and the quality of public projects'],
  },
  {
    id: 'raman', name: 'Professor Dev Raman', title: 'Director, Financial Instability Research Group',
    school: 'Post-Keynesian / Minskyan', schoolId: 'postkeynesian',
    influences: ['Joan Robinson', 'Michał Kalecki', 'Hyman Minsky', 'Nicholas Kaldor'],
    portrait: { hue: 160, skin: 0.6, hair: 'crop', hairColor: '#222222', glasses: true, beard: 'stubble', age: 48, accessory: 'none', expression: 'serious' },
    framework: 'Money is created by bank lending, and private debt drives the cycle. Stability breeds instability: good times encourage riskier financing until debt-service burdens break. Income distribution shapes demand.',
    strengths: ['Private debt and financial fragility', 'Distribution and demand', 'Endogenous money and credit'],
    blindSpots: ['Supply-side efficiency and incentives', 'Precise timing of crises is hard to forecast'],
  },
  {
    id: 'pyke', name: 'Graham Pyke', title: 'Former central bank research director',
    school: 'Monetarist / Chicago', schoolId: 'monetarist',
    influences: ['Milton Friedman', 'Frank Knight', 'George Stigler', 'Gary Becker'],
    portrait: { hue: 220, skin: 0.15, hair: 'bald', hairColor: '#999999', glasses: true, beard: 'none', age: 70, accessory: 'tie', expression: 'wry' },
    framework: 'Sustained inflation is a monetary phenomenon, and monetary policy works with long and variable lags. Stable, predictable rules beat discretion; fiscal activism is slow and subject to political capture.',
    strengths: ['Inflation and expectations', 'Rules versus discretion', 'Regulatory capture and government failure'],
    blindSpots: ['Unstable money demand weakens money-growth rules', 'Financial crises where liquidity rather than money growth is the issue'],
  },
  {
    id: 'kovac', name: 'Dr Ana Kovač', title: 'Senior Lecturer in Political Economy',
    school: 'Marxian', schoolId: 'marxian',
    influences: ['Karl Marx', 'Friedrich Engels', 'Rosa Luxemburg', 'Oskar Lange'],
    portrait: { hue: 0, skin: 0.3, hair: 'long', hairColor: '#2b1d14', glasses: false, beard: 'none', age: 41, accessory: 'none', expression: 'serious' },
    framework: 'Capitalist economies are driven by the pursuit of profit, and crises arise from conflicts over the distribution of income and the realisation of profits. Unemployment disciplines labour; who owns capital shapes who bears adjustment.',
    strengths: ['Distribution and class conflict', 'Power in labour and product markets', 'Long-run structural change'],
    blindSpots: ['Information and incentive problems in planned or publicly owned firms', 'Gains from markets in consumer goods and innovation'],
  },
  {
    id: 'seo', name: 'Dr Hyun-woo Seo', title: 'Principal, Industrial Strategy Institute',
    school: 'Developmental statist', schoolId: 'developmental',
    influences: ['Friedrich List', 'Gustav von Schmoller', 'Ha-Joon Chang', 'Alice Amsden'],
    portrait: { hue: 260, skin: 0.4, hair: 'short', hairColor: '#111111', glasses: true, beard: 'none', age: 45, accessory: 'lanyard', expression: 'warm' },
    framework: 'Comparative advantage is made, not given. Successful late developers used targeted, conditional state support to build industrial capabilities, disciplined by export performance. Resource wealth can crowd out complex industries.',
    strengths: ['Industrial capabilities and economic complexity', 'Resource-curse and exchange-rate effects', 'Long-horizon public investment'],
    blindSpots: ['Rent-seeking and capture when governance is weak', 'Picking losers; the fiscal cost of failed bets'],
  },
  {
    id: 'mitchell', name: 'Dr Kirra Mitchell', title: 'Institutions and Care Economy Program Lead',
    school: 'Institutional & feminist', schoolId: 'institutional',
    influences: ['Thorstein Veblen', 'Douglass North', 'Elinor Ostrom', 'Marilyn Waring'],
    portrait: { hue: 30, skin: 0.7, hair: 'curly', hairColor: '#1b1410', glasses: false, beard: 'none', age: 39, accessory: 'scarf', expression: 'warm' },
    framework: 'Markets are embedded in rules, norms and organisations that evolve over time. Institutional quality, trust and administrative capacity decide whether policies work. GDP misses unpaid care work and the distribution of time.',
    strengths: ['Institutional quality and implementation', 'Care work and participation', 'Common-pool resources and local governance'],
    blindSpots: ['Few sharp quantitative predictions', 'Can be slow to recommend decisive short-run action'],
  },
  {
    id: 'lindqvist', name: 'Dr Sophie Lindqvist', title: 'Chief Economist, Treasury Modelling Unit (seconded)',
    school: 'New Keynesian', schoolId: 'newkeynesian',
    influences: ['Michael Woodford', 'Jordi Galí', 'Olivier Blanchard', 'Ben Bernanke'],
    portrait: { hue: 200, skin: 0.1, hair: 'long', hairColor: '#d9b56b', glasses: false, beard: 'none', age: 43, accessory: 'none', expression: 'serious' },
    framework: 'Prices and wages are sticky, so monetary policy has real effects in the short run, while expectations anchor inflation. An independent central bank following a forward-looking rule is the first line of stabilisation; fiscal policy matters most at the lower bound.',
    strengths: ['Inflation targeting and expectations', 'Optimal policy rules', 'Interaction of monetary and fiscal policy'],
    blindSpots: ['Financial-sector instability and private debt', 'Distributional effects of interest rate changes'],
  },
  {
    id: 'ferreira', name: 'Tomas Ferreira', title: 'Research Associate, Centre for Full Employment',
    school: 'Modern Monetary Theory', schoolId: 'mmt',
    influences: ['Abba Lerner', 'Hyman Minsky', 'Warren Mosler', 'Bill Mitchell'],
    portrait: { hue: 120, skin: 0.5, hair: 'curly', hairColor: '#3a2a1a', glasses: false, beard: 'stubble', age: 37, accessory: 'none', expression: 'warm' },
    framework: 'A currency-issuing government cannot run out of its own money; its constraint is real resources and inflation, not the budget balance. Unemployment signals that public deficits are too small for the private sector\'s desire to save. A job guarantee anchors both employment and prices.',
    strengths: ['Sectoral balances and the monetary system', 'Unemployment as a policy choice', 'Functional finance'],
    blindSpots: ['Political economy of raising taxes quickly to fight inflation', 'Exchange-rate and external constraints in a small open economy'],
  },
  {
    id: 'brennan', name: 'Dr Isla Brennan', title: 'Fellow in Ecological Economics',
    school: 'Ecological', schoolId: 'ecological',
    influences: ['Herman Daly', 'Nicholas Georgescu-Roegen', 'Kate Raworth', 'Tim Jackson'],
    portrait: { hue: 100, skin: 0.2, hair: 'wavy', hairColor: '#8a3b1e', glasses: true, beard: 'none', age: 50, accessory: 'scarf', expression: 'warm' },
    framework: 'The economy is a subsystem of a finite biosphere. Growth in material throughput is not the same as rising wellbeing, and environmental costs are systematically under-priced. Policy should keep the economy within ecological limits while meeting social foundations.',
    strengths: ['Environmental externalities and carbon pricing', 'Wellbeing beyond GDP', 'Long-horizon risks'],
    blindSpots: ['Short-run stabilisation and inflation dynamics', 'Political feasibility of low-growth paths'],
  },
  {
    id: 'nair', name: 'Dr Priya Nair', title: 'Head of Behavioural Insights',
    school: 'Behavioural', schoolId: 'behavioural',
    influences: ['Daniel Kahneman', 'Amos Tversky', 'Richard Thaler', 'Robert Shiller'],
    portrait: { hue: 300, skin: 0.55, hair: 'long', hairColor: '#1a1a1a', glasses: true, beard: 'none', age: 46, accessory: 'none', expression: 'wry' },
    framework: 'People use rules of thumb, extrapolate recent trends, and respond to narratives and framing. Confidence and liquidity constraints shape spending; asset markets can be driven by contagious stories. Policy design should work with how people actually decide.',
    strengths: ['Confidence, narratives and asset bubbles', 'Liquidity-constrained households', 'Policy design and communication'],
    blindSpots: ['Aggregate theory of the cycle is underdeveloped', 'Policymakers share the same biases'],
  },
  {
    id: 'penhaligon', name: 'Walter Penhaligon', title: 'Land Economics Commissioner (retired)',
    school: 'Georgist', schoolId: 'georgist',
    influences: ['Henry George', 'David Ricardo', 'John Stuart Mill', 'William Vickrey'],
    portrait: { hue: 45, skin: 0.3, hair: 'short', hairColor: '#e6e2d8', glasses: false, beard: 'full', age: 72, accessory: 'tie', expression: 'warm' },
    framework: 'Land is fixed in supply, so its value is created by the community rather than the owner. Taxing land values raises revenue without discouraging work or investment, and curbs the speculation that drives property cycles.',
    strengths: ['Housing and land markets', 'Efficient tax design', 'Property cycles'],
    blindSpots: ['Transition costs for asset-rich, income-poor owners', 'Cycles that do not originate in property'],
  },
];

export const ADVISER_BY_ID = Object.fromEntries(ADVISERS.map((a) => [a.id, a]));

// ---------------------------------------------------------------------------- features
function features(sim) {
  const s = sim.state, ind = s.ind || {}, pol = sim.policy || {};
  const hist = (sim.history || []).filter((h) => !h.synthetic);
  const lastN = (key, n) => { const a = hist.slice(-n).map((h) => h[key]).filter(Number.isFinite); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : undefined; };
  const maxN = (key, n) => { const a = hist.slice(-n).map((h) => h[key]).filter(Number.isFinite); return a.length ? Math.max(...a) : undefined; };
  const neutral = sim.cal?.neutralCash ?? 3.5;
  const elb = sim.p?.elb ?? 0.1;
  const f = {
    cond: ind.condition, g: ind.gdpGrowth ?? 0, gap: ind.outputGap ?? 0, u: ind.unemployment ?? 5, uStar: ind.naturalRate ?? 4.5,
    cpi: ind.cpi ?? 2.5, piE: ind.inflationExpectations ?? 2.5, cash: ind.cash ?? s.cash, neutral, realCash: ind.realCash ?? 1,
    atElb: (ind.cash ?? s.cash) <= elb + 0.3, budget: ind.budgetGDP ?? 0, debt: ind.debtGDP ?? 35, bond: ind.bondYield ?? 4,
    dti: ind.householdDebtIncome ?? 185, over: ind.dwellingOvervaluation ?? 0, hp: ind.dwellingPriceYoY ?? 0,
    credit: ind.creditGrowth ?? 6, creditPast: lastN('creditGrowth', 16) ?? (ind.creditGrowth ?? 6), overPast: maxN('dwellingOvervaluation', 16) ?? 0,
    fsi: ind.fsi ?? 15, money: ind.moneyGrowth ?? 6, moneyPast: lastN('moneyGrowth', 8) ?? 6,
    ca: ind.currentAccountGDP ?? -2, tot: ind.termsOfTrade ?? 100, aud: ind.aud ?? 0.66, commodity: ind.commodityPrices ?? 100,
    gini: ind.gini, poverty: ind.poverty, wealthGini: ind.wealthGini, emissions: ind.emissions ?? 430, emissionsPast: hist.length > 20 ? hist[hist.length - 20].emissions : undefined,
    prod: ind.productivityGrowth ?? 1, realWage: ind.realWageGrowth ?? 0.5, mfg: ind.manufacturingShare, mining: ind.miningShare,
    credibility: s.credibility ?? 1, gapAvg: lastN('outputGap', 6) ?? 0, mortgageStress: ind.mortgageStress ?? 15, rentInf: ind.rentInflation ?? 3,
    pti: ind.priceToIncome ?? 7.8, pol, cost: ind.costPush ?? 0, approval: ind.approval,
  };
  const taylor = neutral + 1.5 * (f.cpi - (sim.p?.piTarget ?? 2.5)) + 0.5 * f.gap;
  f.taylor = clamp(taylor, elb, 18);
  f.recession = f.cond === 'RECESSION' || f.g < 0.3 || f.u - f.uStar > 1.2;
  f.stagflation = f.cond === 'STAGFLATION' || (f.cpi > 4 && f.g < 1);
  f.boom = !f.recession && (f.cond === 'BOOM' || f.cond === 'OVERHEATING' || f.gap > 1 || (f.cpi > 3.6 && f.gap > 0));
  f.phase = f.stagflation ? 'stagflation' : f.recession ? 'recession' : f.boom ? 'boom' : 'steady';
  f.creditBoom = f.creditPast > 8 || f.overPast > 12;
  f.supplyShock = f.cost > 0.8 || (f.cpi > 3.5 && f.gap < 0.5);
  return f;
}

// ---------------------------------------------------------------------------- reasoning
const ASSESS = {
  whitcombe(f) {
    if (f.phase === 'recession' || f.phase === 'stagflation') return {
      diagnosis: `Output is ${f1(-f.gap)}% below potential and unemployment is ${f1(f.u)}%. ${f.tot < 95 ? `The terms of trade have fallen to ${f0(f.tot)}, so the economy must shift resources out of activities that are no longer as profitable.` : 'Relative prices need to adjust and resources need to move to their most valued uses.'}`,
      recommendation: `Let the automatic stabilisers work but avoid new discretionary programmes${f.debt > 50 ? ` with debt already at ${f0(f.debt)}% of GDP` : ''}. Speed reallocation instead: lower tariffs${f.pol.tariff > 0 ? ` (currently ${f1(f.pol.tariff)}%)` : ''}, cut red tape and keep labour markets flexible.`,
      concern: 'Stimulus that props up yesterday\'s industries delays the reallocation the recovery depends on, and leaves a debt that future taxpayers must service.',
      caveat: `If unemployment stays above ${f1(f.uStar + 2)}% for more than a year, slow adjustment and hysteresis strengthen the case for demand support.`,
      stance: { fiscal: f.debt > 50 ? -0.3 : 0, monetary: 0, structural: 0.8 }, confidence: 0.6,
    };
    if (f.phase === 'boom') return {
      diagnosis: `The economy is running ${f1(f.gap)}% above potential with inflation at ${f1(f.cpi)}%. Strong revenue flatters the budget.`,
      recommendation: 'Bank the revenue windfall: run surpluses, retire debt and lock in tax reform that broadens bases and lowers rates.',
      concern: 'Governments spend booms as if they were permanent, then face hard choices when revenue falls back.',
      caveat: 'If the boom reflects a lasting rise in productivity, some of the revenue is genuinely permanent.',
      stance: { fiscal: -0.6, monetary: -0.2, structural: 0.6 }, confidence: 0.6,
    };
    return {
      diagnosis: `Growth is ${f1(f.g)}% with productivity growth of ${f1(f.prod)}%. Living standards over the long run depend on the second number, not the first.`,
      recommendation: 'Use calm conditions for structural reform: broaden the tax base, remove barriers to competition and trade, and keep regulation predictable.',
      concern: 'Complacency: quiet periods are when growth-enhancing reforms are cheapest and most often neglected.',
      caveat: 'Reform payoffs are slow and uncertain; claims about them should be tested, not assumed.',
      stance: { fiscal: -0.2, monetary: 0, structural: 0.7 }, confidence: 0.5,
    };
  },

  reinholt(f) {
    if (f.phase === 'recession' || f.phase === 'stagflation') {
      if (f.creditBoom) return {
        diagnosis: `This bust follows a credit boom: credit grew about ${f1(f.creditPast)}% a year and dwellings were up to ${f0(f.overPast)}% above fundamentals. Capital was committed to projects that only looked viable at artificially low rates.`,
        recommendation: `Resist the temptation to cut the cash rate below its neutral level (about ${f1(f.neutral)}%) or bail out failing borrowers. Let unviable projects be liquidated so capital and workers can be redeployed.`,
        concern: 'Re-inflating the bubble with cheaper credit postpones the correction and makes the next one larger.',
        caveat: 'Austrian theory explains booms better than it calibrates the speed of the bust; a deflationary spiral would justify liquidity support.',
        stance: { fiscal: -0.5, monetary: -0.5, structural: 0.8 }, confidence: 0.6,
      };
      return {
        diagnosis: `Credit growth before this downturn was a moderate ${f1(f.creditPast)}%, so it does not look like a classic credit-fuelled bust. ${f.supplyShock ? 'It looks more like a real shock to costs.' : 'It looks more like an external or real shock.'}`,
        recommendation: 'My framework has less to say about this kind of downturn. The main advice is negative: do not respond by creating a new credit boom with very low rates.',
        concern: 'Emergency settings have a way of becoming permanent, planting the seeds of the next misallocation.',
        caveat: 'Where the shock is to demand rather than to the structure of production, other frameworks may be more useful.',
        stance: { fiscal: -0.3, monetary: -0.2, structural: 0.6 }, confidence: 0.35,
      };
    }
    if (f.phase === 'boom' || f.credit > 9 || f.over > 15) return {
      diagnosis: `The real cash rate is ${f1(f.realCash)}% and credit is growing ${f1(f.credit)}%. Dwelling prices are ${f0(f.over)}% above fundamentals. This is how malinvestment accumulates.`,
      recommendation: `Raise interest rates towards their natural level before the boom becomes a bust; ${f.pol.qe > 0 ? 'unwind asset purchases; ' : ''}avoid guarantees that make lenders careless.`,
      concern: 'The longer the boom runs, the more projects depend on cheap credit and the more painful the liquidation.',
      caveat: 'If productivity growth is genuinely rising, higher investment may be sustainable rather than speculative.',
      stance: { fiscal: -0.4, monetary: -0.9, structural: 0.7 }, confidence: 0.6,
    };
    return {
      diagnosis: `Credit growth (${f1(f.credit)}%) and asset valuations look orderly for now.`,
      recommendation: 'Keep money sound and rules predictable; reduce the scope of discretionary intervention so entrepreneurs can plan.',
      concern: 'Fine-tuning the economy assumes knowledge that no central bank or treasury possesses.',
      caveat: 'Orderly periods offer little test of the theory either way.',
      stance: { fiscal: -0.3, monetary: -0.2, structural: 0.7 }, confidence: 0.45,
    };
  },

  halloran(f) {
    if (f.phase === 'stagflation') return {
      diagnosis: `Inflation of ${f1(f.cpi)}% with weak growth points to a supply shock, not a shortage of demand. Demand management alone cannot fix it.`,
      recommendation: 'Support the most exposed households with targeted, temporary relief, avoid broad stimulus, and protect public investment from cuts.',
      concern: 'Over-tightening to fight a supply shock can turn a price-level jump into a deep recession.',
      caveat: `If inflation expectations (${f1(f.piE)}%) drift further above target, stronger demand restraint becomes necessary.`,
      stance: { fiscal: 0.2, monetary: -0.2, structural: -0.2 }, confidence: 0.45,
    };
    if (f.phase === 'recession') return {
      diagnosis: `Aggregate demand is deficient: output is ${f1(-f.gap)}% below potential and ${f1(f.u - f.uStar)} points of unemployment are cyclical. Falling incomes are feeding back into falling spending.`,
      recommendation: `${f.atElb ? 'With the cash rate at its lower bound, fiscal policy must carry the load: ' : 'Ease monetary policy, and add '}timely fiscal support: bring forward infrastructure maintenance, lift transfers to households likely to spend them, and let the deficit widen.`,
      concern: 'Premature consolidation: cutting spending into a downturn shrinks the denominator of the debt ratio as fast as the numerator.',
      caveat: `With debt at ${f0(f.debt)}% of GDP and bond yields at ${f1(f.bond)}%, the case rests on stimulus being temporary and well targeted.`,
      stance: { fiscal: 1, monetary: 0.8, structural: -0.3 }, confidence: 0.75,
    };
    if (f.phase === 'boom') return {
      diagnosis: `Demand is running ahead of capacity: the output gap is +${f1(f.gap)}% and inflation is ${f1(f.cpi)}%.`,
      recommendation: 'Tighten fiscal policy now: let revenue windfalls flow to the budget, defer non-urgent projects, and rebuild buffers for the next downturn.',
      concern: 'Leaving all the work to interest rates squeezes mortgage holders and lifts the dollar, hurting trade-exposed industries.',
      caveat: 'If the boom is driven by a lasting supply improvement, restraint should be lighter.',
      stance: { fiscal: -0.7, monetary: -0.4, structural: -0.2 }, confidence: 0.65,
    };
    return {
      diagnosis: `The economy is close to balance (gap ${f1(f.gap)}%, unemployment ${f1(f.u)}%).`,
      recommendation: 'Keep automatic stabilisers intact and plan a pipeline of shovel-ready public investment for when it is needed.',
      concern: 'Building fiscal space is easier in good times; the temptation is to spend it on permanent tax cuts.',
      caveat: 'Demand management adds little when the economy is already near potential.',
      stance: { fiscal: 0, monetary: 0, structural: -0.2 }, confidence: 0.5,
    };
  },

  raman(f) {
    if (f.phase === 'recession' || f.phase === 'stagflation') return {
      diagnosis: `This is a balance-sheet problem as much as an income problem: household debt is ${f0(f.dti)}% of income and ${f1(f.mortgageStress)}% of borrowers are in mortgage stress. Indebted households cut spending to repair balance sheets, so lower rates work weakly.`,
      recommendation: `Use the public balance sheet to support private ones: sustained deficits while private deleveraging continues, mortgage relief for stressed borrowers, and lender-of-last-resort support if financial stress (now ${f0(f.fsi)}) rises.`,
      concern: 'Austerity during private deleveraging risks debt deflation: falling prices and incomes raise the real burden of debt.',
      caveat: 'If private debt were low, this would look more like an ordinary demand shortfall and conventional tools would suffice.',
      stance: { fiscal: 0.9, monetary: 0.6, structural: -0.6 }, confidence: 0.7,
    };
    if (f.phase === 'boom' || f.credit > 8 || f.dti > 200) return {
      diagnosis: `Stability is breeding instability: credit growing ${f1(f.credit)}% a year, household debt at ${f0(f.dti)}% of income and dwellings ${f0(f.over)}% above fundamentals. Financing is shifting towards structures that only work if prices keep rising.`,
      recommendation: 'Lean against credit directly with macroprudential limits (debt-to-income caps, higher capital buffers) rather than relying on the cash rate alone; support wages so demand does not depend on borrowing.',
      concern: 'Waiting for the crisis: by the time stress shows up in arrears, the fragility is already built in.',
      caveat: 'Credit booms that finance productive investment are less dangerous than those that finance existing assets.',
      stance: { fiscal: 0, monetary: -0.3, structural: -0.7 }, confidence: 0.6,
    };
    return {
      diagnosis: `Private debt (${f0(f.dti)}% of income) and credit growth (${f1(f.credit)}%) are the variables to watch, and they are not yet flashing red.`,
      recommendation: 'Use the calm to build financial resilience and lift the wage share, so growth relies less on household borrowing.',
      concern: 'Policy that targets only inflation can ignore the slow build-up of financial fragility.',
      caveat: 'Debt ratios can stay high for a long time without a crisis.',
      stance: { fiscal: 0.2, monetary: 0, structural: -0.5 }, confidence: 0.45,
    };
  },

  pyke(f) {
    if (f.phase === 'stagflation' || (f.cpi > 3.5 && f.phase !== 'recession')) return {
      diagnosis: `Inflation is ${f1(f.cpi)}% and broad money has grown ${f1(f.moneyPast)}% a year. Whatever triggered the price rise, persistent inflation needs monetary accommodation to continue.`,
      recommendation: `Tighten monetary policy and commit to a rule. A Taylor-type rule suggests a cash rate near ${f1(f.taylor)}% against ${f1(f.cash)}% now. Leave fiscal policy to the stabilisers.`,
      concern: `Hesitation now risks de-anchoring expectations (currently ${f1(f.piE)}%), which would make disinflation far costlier later.`,
      caveat: 'Money growth has become a less reliable guide where money demand is unstable; the commitment matters more than the precise aggregate.',
      stance: { fiscal: -0.3, monetary: -1, structural: 0.5 }, confidence: 0.7,
    };
    if (f.phase === 'recession') return {
      diagnosis: `Money growth has slowed to ${f1(f.money)}% and nominal spending is falling short. Recessions of this kind are usually monetary contractions first.`,
      recommendation: `Ease monetary policy promptly and predictably to restore steady growth of money and nominal spending${f.atElb ? '; at the lower bound, buy government bonds to expand the money supply' : ''}. Avoid discretionary fiscal packages: they arrive late.`,
      concern: 'Fiscal stimulus arrives after the recovery has begun, and the spending programmes rarely expire.',
      caveat: 'If banks are impaired and money no longer reaches borrowers, monetary policy alone may be insufficient.',
      stance: { fiscal: -0.3, monetary: 1, structural: 0.5 }, confidence: 0.65,
    };
    return {
      diagnosis: `Inflation (${f1(f.cpi)}%) is near target and money growth (${f1(f.money)}%) is steady.`,
      recommendation: 'Stay predictable: follow the rule, publish the reasoning, avoid surprises.',
      concern: 'Activist fine-tuning in calm times creates the instability it claims to fix.',
      caveat: 'A rule is only as good as the measurement of its inputs.',
      stance: { fiscal: -0.2, monetary: 0, structural: 0.5 }, confidence: 0.5,
    };
  },

  kovac(f) {
    const ineq = Number.isFinite(f.gini) ? ` The Gini coefficient of disposable income is ${f.gini.toFixed(3)}${Number.isFinite(f.poverty) ? ` and ${f1(f.poverty)}% of people are in relative poverty` : ''}.` : '';
    if (f.phase === 'recession' || f.phase === 'stagflation') return {
      diagnosis: `Workers are bearing the adjustment: unemployment at ${f1(f.u)}% and real wages ${f.realWage >= 0 ? 'barely rising' : `falling ${f1(-f.realWage)}%`}.${ineq} Weak wages limit the demand firms need to realise their profits, so cutting wages deepens the slump.`,
      recommendation: 'Expand public investment and public employment directly, protect award wages and income support, and use public ownership to keep strategic capacity running rather than letting it be shut down.',
      concern: 'Austerity and wage cuts restore profitability by disciplining labour, shifting the cost of the crisis onto those with the least.',
      caveat: 'Public enterprises need competent management and clear accountability; ownership alone does not guarantee efficiency.',
      stance: { fiscal: 0.9, monetary: 0.4, structural: -1 }, confidence: 0.6,
    };
    if (f.phase === 'boom') return {
      diagnosis: `A tight labour market (unemployment ${f1(f.u)}%) is finally giving workers bargaining power; real wages are moving ${f1(f.realWage)}%.${ineq}`,
      recommendation: 'Do not tighten simply to restore employer leverage. Tax windfall profits and resource rents, and channel them into public housing and services.',
      concern: 'Inflation-fighting is often used to justify policies that raise unemployment and weaken unions.',
      caveat: `If inflation (${f1(f.cpi)}%) is spiralling, real wages fall too, so restraint can be in workers' interests.`,
      stance: { fiscal: 0.2, monetary: 0.2, structural: -0.9 }, confidence: 0.5,
    };
    return {
      diagnosis: `Calm aggregates can hide unequal outcomes.${ineq || ' Distribution, not the average, is what matters for most people.'}`,
      recommendation: 'Shift bargaining power and ownership: stronger collective bargaining, public provision of housing and essential services, and taxes on wealth.',
      concern: 'Growth whose gains accrue mainly to capital income erodes social cohesion.',
      caveat: 'Rapid shifts in ownership can disrupt investment if they are poorly designed.',
      stance: { fiscal: 0.3, monetary: 0, structural: -0.9 }, confidence: 0.45,
    };
  },

  seo(f) {
    const mfg = Number.isFinite(f.mfg) ? `Manufacturing is ${f1(f.mfg)}% of output${Number.isFinite(f.mining) ? ` and mining ${f1(f.mining)}%` : ''}.` : '';
    if (f.phase === 'recession' || f.phase === 'stagflation') return {
      diagnosis: `A downturn is also a test of capabilities. ${mfg} An economy concentrated in a few commodities is exposed to external swings it cannot control.`,
      recommendation: 'Make stimulus strategic: conditional support for advanced manufacturing, research and skills, tied to export and productivity milestones, plus enabling infrastructure.',
      concern: 'Generic stimulus that props up consumption leaves the economy just as exposed to the next commodity cycle.',
      caveat: 'Industrial policy needs strong administrative capacity and the discipline to withdraw support from failures.',
      stance: { fiscal: 0.7, monetary: 0.2, structural: -0.7 }, confidence: 0.55,
    };
    if (f.phase === 'boom' && f.tot > 105) return {
      diagnosis: `A terms-of-trade boom (index ${f0(f.tot)}) is lifting the dollar to US${f1(f.aud * 100)}c and squeezing trade-exposed industries. ${mfg}`,
      recommendation: 'Save the windfall in a sovereign wealth fund, raise resource rent taxes, and invest the returns in research and industrial capability.',
      concern: 'Resource booms crowd out the complex industries that sustain productivity once the boom ends.',
      caveat: 'If the boom proves permanent, some reallocation towards resources is efficient.',
      stance: { fiscal: -0.3, monetary: -0.2, structural: -0.7 }, confidence: 0.6,
    };
    return {
      diagnosis: `${mfg || 'Industrial structure changes slowly.'} Productivity growth is ${f1(f.prod)}%.`,
      recommendation: 'Build long-horizon capabilities: R&D, technical education, patient public finance for strategic sectors, all with performance conditions.',
      concern: 'Treating comparative advantage as fixed locks the economy into its current specialisation.',
      caveat: 'Targeted support invites lobbying; without transparency and sunset clauses it becomes rent-seeking.',
      stance: { fiscal: 0.3, monetary: 0, structural: -0.7 }, confidence: 0.5,
    };
  },

  mitchell(f) {
    if (f.phase === 'recession' || f.phase === 'stagflation') return {
      diagnosis: `How well this recession is managed depends on institutions: delivery capacity, trust (policy credibility index ${f1(f.credibility * 100)}) and the care services that let people keep working.`,
      recommendation: 'Lean on existing, proven delivery channels: automatic stabilisers, health, childcare and community services, rather than inventing new programmes that agencies cannot deliver quickly.',
      concern: 'Cuts to care services push unpaid work onto households, mostly women, which reduces participation and never shows up in GDP.',
      caveat: 'Institutional analysis rarely gives a precise size for the right response; it says how, more than how much.',
      stance: { fiscal: 0.5, monetary: 0.2, structural: -0.4 }, confidence: 0.5,
    };
    if (f.phase === 'boom' || f.over > 10) return {
      diagnosis: `Housing pressure (price-to-income ${f1(f.pti)}, rents rising ${f1(f.rentInf)}%) reflects planning rules, tenancy law and tax settings as much as interest rates.`,
      recommendation: 'Work through Commonwealth–state agreements on planning and tenancy, and expand community housing where local organisations have delivery capacity.',
      concern: 'Policies announced faster than institutions can implement them erode trust when they fail.',
      caveat: 'Institutional reform is slow; in the short run, macro tools still matter.',
      stance: { fiscal: -0.1, monetary: -0.2, structural: -0.3 }, confidence: 0.5,
    };
    return {
      diagnosis: 'Steady conditions are the time to invest in the institutions that will be needed in the next crisis.',
      recommendation: 'Strengthen administrative capacity, data and local governance; measure unpaid care and wellbeing alongside GDP.',
      concern: 'Short-term budget savings in public administration often cost far more in later implementation failures.',
      caveat: 'Institutional capacity is hard to measure, so its benefits are easy to doubt.',
      stance: { fiscal: 0.1, monetary: 0, structural: -0.3 }, confidence: 0.45,
    };
  },

  lindqvist(f) {
    if (f.phase === 'stagflation') return {
      diagnosis: `A cost shock has pushed inflation to ${f1(f.cpi)}%. The key question is whether expectations (${f1(f.piE)}%) stay anchored.`,
      recommendation: `Look through the first-round price effects but tighten enough to stop second-round effects: a rule-based setting is around ${f1(f.taylor)}% against ${f1(f.cash)}% now. Communicate a clear path back to target.`,
      concern: 'If credibility slips, the sacrifice ratio rises sharply.',
      caveat: 'Optimal policy depends on the persistence of the shock, which is uncertain in real time.',
      stance: { fiscal: -0.2, monetary: -0.6, structural: 0.2 }, confidence: 0.65,
    };
    if (f.phase === 'recession') return {
      diagnosis: `A negative output gap of ${f1(f.gap)}% with inflation at ${f1(f.cpi)}% calls for easier monetary policy.`,
      recommendation: f.atElb ? 'The cash rate is at its effective lower bound: use forward guidance and asset purchases, and this is the case where fiscal stimulus is most effective because the central bank will not offset it.' : `Cut the cash rate towards ${f1(Math.max(0.1, f.taylor))}% and signal that rates will stay low until the recovery is secure. Fiscal policy should support, not lead.`,
      concern: 'Waiting for certainty means acting after the damage to employment is done.',
      caveat: 'Financial frictions and indebted households may weaken the interest-rate channel.',
      stance: { fiscal: f.atElb ? 0.8 : 0.3, monetary: 1, structural: 0.2 }, confidence: 0.7,
    };
    if (f.phase === 'boom') return {
      diagnosis: `Demand exceeds capacity (gap +${f1(f.gap)}%) and inflation is ${f1(f.cpi)}%. A rule-based cash rate would be about ${f1(f.taylor)}%.`,
      recommendation: `Raise the cash rate${f.taylor > f.cash + 0.25 ? ` from ${f1(f.cash)}% towards ${f1(f.taylor)}%` : ' modestly'}, and ask fiscal policy not to work against it.`,
      concern: 'Falling behind the curve allows inflation expectations to drift up.',
      caveat: 'If the boom reflects higher potential output, the output gap is smaller than estimated.',
      stance: { fiscal: -0.3, monetary: -0.8, structural: 0.2 }, confidence: 0.65,
    };
    return {
      diagnosis: `Inflation (${f1(f.cpi)}%) and the output gap (${f1(f.gap)}%) are close to target.`,
      recommendation: `Keep the cash rate near neutral (${f1(f.neutral)}%) and maintain clear communication.`,
      concern: 'Political pressure on the central bank in calm times undermines its credibility in a crisis.',
      caveat: 'The neutral rate itself is uncertain and may be shifting.',
      stance: { fiscal: 0, monetary: 0, structural: 0.2 }, confidence: 0.55,
    };
  },

  ferreira(f) {
    if (f.phase === 'recession') return {
      diagnosis: `Unemployment of ${f1(f.u)}% shows the budget deficit (${f1(-f.budget)}% of GDP) is too small for the private sector's desire to save. The federal government issues its own currency and cannot be forced to default in it.`,
      recommendation: `Introduce a job guarantee${f.pol.jobGuarantee ? ' (already in place: let it expand automatically)' : ''} and increase spending until unemployment falls; leave interest rates low.`,
      concern: 'Fiscal targets based on debt ratios mistake an accounting outcome for a constraint, and waste the unemployed labour that is the real cost.',
      caveat: `Inflation (${f1(f.cpi)}%) and the external balance (current account ${f1(f.ca)}% of GDP) are the true limits; if they bind, spending must be restrained.`,
      stance: { fiscal: 1, monetary: 0.5, structural: -0.5 }, confidence: 0.65,
    };
    if (f.phase === 'stagflation' || f.phase === 'boom' || f.cpi > 3.5) return {
      diagnosis: `Inflation at ${f1(f.cpi)}% means real resources are the binding constraint now.`,
      recommendation: 'Withdraw spending power with targeted tax increases or by slowing low-priority spending, rather than raising interest rates, which pay more income to bondholders and hit borrowers.',
      concern: 'Using unemployment as the main anti-inflation tool sacrifices people to protect price stability when better tools exist.',
      caveat: 'Tax changes need parliamentary approval and act slowly; that political lag is a real weakness of fiscal-led stabilisation.',
      stance: { fiscal: -0.6, monetary: 0.3, structural: -0.4 }, confidence: 0.5,
    };
    return {
      diagnosis: `Unemployment of ${f1(f.u)}% still represents idle capacity.`,
      recommendation: 'Set fiscal policy to achieve full employment and price stability, not a particular budget balance.',
      concern: 'Chasing surpluses drains private savings and pushes households to borrow.',
      caveat: 'In a small open economy, a weaker currency can transmit fiscal expansion into imported inflation.',
      stance: { fiscal: 0.4, monetary: 0.3, structural: -0.4 }, confidence: 0.5,
    };
  },

  brennan(f) {
    const em = Number.isFinite(f.emissionsPast) ? ` Emissions are ${f0(f.emissions)} Mt a year, ${f.emissions > f.emissionsPast ? 'up' : 'down'} from ${f0(f.emissionsPast)} five years ago.` : ` Emissions are ${f0(f.emissions)} Mt a year.`;
    if (f.phase === 'recession' || f.phase === 'stagflation') return {
      diagnosis: `Lost jobs and incomes matter for wellbeing, but restoring GDP at any cost would repeat old mistakes.${em}`,
      recommendation: 'Direct any stimulus to clean energy, efficiency retrofits, public transport and care services, and consider shorter working weeks to share available work.',
      concern: 'Emergency packages that lock in high-emissions infrastructure for decades.',
      caveat: 'Green stimulus is only as fast as the project pipeline; slow programmes may miss the recession.',
      stance: { fiscal: 0.6, monetary: 0, structural: -0.5 }, confidence: 0.5,
    };
    if (f.phase === 'boom') return {
      diagnosis: `Rapid growth is increasing material throughput.${em}`,
      recommendation: `Price carbon${f.pol.carbonPrice > 0 ? ` above its current $${f0(f.pol.carbonPrice)}/t` : ''} and return the revenue to households; use the boom to retire fossil-fuel subsidies.`,
      concern: 'Treating GDP growth as success while natural capital is drawn down.',
      caveat: 'Carbon prices can be regressive if the revenue is not returned carefully.',
      stance: { fiscal: -0.3, monetary: -0.1, structural: -0.4 }, confidence: 0.55,
    };
    return {
      diagnosis: `Conditions are stable.${em} The question is not how fast to grow but what to grow.`,
      recommendation: 'Set a declining emissions cap or rising carbon price, invest in energy transition, and report wellbeing indicators alongside GDP.',
      concern: 'Delay: each year of high emissions narrows future choices.',
      caveat: 'Ecological limits are clearer in aggregate than in the timing of particular policies.',
      stance: { fiscal: 0.1, monetary: 0, structural: -0.4 }, confidence: 0.5,
    };
  },

  nair(f) {
    if (f.phase === 'recession' || f.phase === 'stagflation') return {
      diagnosis: `Fear is contagious: once households expect job losses, they cut spending even before incomes fall. ${f.hp < 0 ? `Falling house prices (${f1(f.hp)}% over the year) amplify the gloom.` : ''}`,
      recommendation: 'Make support simple, salient and automatic: direct payments to liquidity-constrained households, clear rules for when support switches off, and a credible message about the path ahead.',
      concern: 'Complex, means-tested schemes with low take-up deliver far less than their headline cost.',
      caveat: 'Confidence effects are real but hard to measure; they are not a substitute for income support.',
      stance: { fiscal: 0.6, monetary: 0.5, structural: 0 }, confidence: 0.55,
    };
    if (f.phase === 'boom' || f.hp > 8) return {
      diagnosis: `Extrapolation is at work: dwelling prices rose ${f1(f.hp)}% over the year and buyers expect more of the same. Price-to-income has reached ${f1(f.pti)}.`,
      recommendation: 'Use macroprudential rules that bind regardless of optimism (serviceability buffers, debt-to-income limits) and communicate risks plainly.',
      concern: 'Policymakers are as prone to "this time is different" as investors.',
      caveat: 'Not every price rise is a bubble; fundamentals such as population growth matter too.',
      stance: { fiscal: -0.2, monetary: -0.4, structural: -0.2 }, confidence: 0.55,
    };
    return {
      diagnosis: 'Steady conditions can breed complacency about risk.',
      recommendation: 'Improve defaults: automatic enrolment in savings, clear disclosure on credit products, and simple tax and transfer design.',
      concern: 'Assuming people respond to policy as fully informed optimisers.',
      caveat: 'Nudges are cheap but their effects are often small; they complement rather than replace prices and regulation.',
      stance: { fiscal: 0, monetary: 0, structural: -0.1 }, confidence: 0.45,
    };
  },

  penhaligon(f) {
    const lt = f.pol.landTax || 0;
    if (f.phase === 'recession' || f.phase === 'stagflation') return {
      diagnosis: f.overPast > 8 ? `The downturn follows a land boom: dwellings ran up to ${f0(f.overPast)}% above fundamentals, and households took on debt of ${f0(f.dti)}% of income to buy land at speculative prices.` : `Land markets are not the trigger this time, but the high cost of land (price-to-income ${f1(f.pti)}) still constrains recovery.`,
      recommendation: `Shift taxation from work and enterprise towards land values${lt > 0 ? ` (land tax now ${f1(lt)}%)` : ''}: cut income tax or stamp duty and replace the revenue with a broad land value tax. It is close to budget-neutral and improves incentives when they are needed most.`,
      concern: 'Bailing out land speculation socialises losses while gains stay private.',
      caveat: 'Land tax does little to boost demand quickly; it is a structural remedy, not a stabiliser.',
      stance: { fiscal: 0, monetary: 0, structural: 0.3 }, confidence: 0.5,
    };
    if (f.phase === 'boom' || f.over > 8 || f.hp > 8) return {
      diagnosis: `Rising land values (dwellings ${f0(f.over)}% above fundamentals, up ${f1(f.hp)}% over the year) are capturing the gains of growth for landowners.`,
      recommendation: `Introduce or raise a broad land value tax${lt > 0 ? ` beyond ${f1(lt)}%` : ''} and abolish stamp duty; it takes the speculative heat out of land without discouraging construction.`,
      concern: 'Demand subsidies such as grants to buyers are capitalised straight into land prices.',
      caveat: 'Asset-rich, income-poor owners need deferral options or the transition will be unfair and unpopular.',
      stance: { fiscal: -0.2, monetary: -0.2, structural: 0.3 }, confidence: 0.6,
    };
    return {
      diagnosis: `Land prices relative to incomes (${f1(f.pti)}) remain the deep problem of housing affordability.`,
      recommendation: 'Phase in a land value tax replacing stamp duty and part of income tax.',
      concern: 'Taxes on transactions and labour impose avoidable deadweight losses.',
      caveat: 'Land valuation must be accurate and trusted for the tax to be accepted.',
      stance: { fiscal: 0, monetary: 0, structural: 0.3 }, confidence: 0.5,
    };
  },
};

const sd = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / a.length); };

/**
 * Generate each adviser's diagnosis, recommendation and concern for the current state.
 * @returns {{ t, phase, condition, advisers: Array, disagreement: {fiscal, monetary, structural}, splits: object, note }}
 */
export function adviserBriefing(sim) {
  const f = features(sim);
  const advisers = ADVISERS.map((a) => {
    const r = ASSESS[a.id](f);
    return { id: a.id, name: a.name, school: a.school, schoolId: a.schoolId, portrait: a.portrait, ...r };
  });
  const by = (k) => advisers.map((a) => a.stance[k]);
  const disagreement = { fiscal: sd(by('fiscal')), monetary: sd(by('monetary')), structural: sd(by('structural')) };
  const side = (k, sign) => advisers.filter((a) => Math.sign(a.stance[k]) === sign && Math.abs(a.stance[k]) >= 0.25).map((a) => a.name);
  const splits = {
    fiscal: { expand: side('fiscal', 1), consolidate: side('fiscal', -1) },
    monetary: { ease: side('monetary', 1), tighten: side('monetary', -1) },
  };
  return {
    t: sim.state.t, date: sim.dateLabel ? sim.dateLabel() : null, phase: f.phase, condition: f.cond,
    advisers, disagreement, splits,
    note: 'Advisers are fictional characters representing broad traditions; their commentary is generated from the simulated economy. Real economists are named only as intellectual influences.',
  };
}
