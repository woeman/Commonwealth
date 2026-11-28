// Event library. Exogenous events are data: they move exogenous drivers
// (world demand, commodity prices, energy costs, confidence, productivity...)
// and the model's own equations carry the consequences. Endogenous crises
// (banking crises, housing busts, unanchored expectations, sovereign stress)
// are NOT in this list: they are detected from the simulated state itself.
//
// effects keys (multiplied by magnitude x shape):
//   worldDemand, commodityDemand, commodityPrice, energy, servicesX, confC, confB  -> proportional level shifts
//   cost      -> annualised pp impulse to inflation (supply cost shock)
//   prod      -> proportional shift in TFP (persistent part applies permanently)
//   spread    -> pp change in lending spreads
//   worldRate, worldInfl -> pp
//   housing   -> proportional shift in dwelling demand
//   migration -> proportional change in net overseas migration
//   sectors   -> { industryId: proportional output shift }  (Commonwealth)
//   regions   -> { stateId: proportional output shift }     (Commonwealth)

export const EVENTS = [
  // ---------------- Global demand ----------------
  { id: 'global_recession', title: 'Global recession', cat: 'global', prob: 0.012, dur: [4, 8], mag: [0.6, 1.4], shape: 'hump',
    effects: { worldDemand: -0.06, commodityDemand: -0.10, commodityPrice: -0.18, confB: -0.04, confC: -0.015, worldRate: -1.5 },
    headline: ['World economy slides into recession', 'Global downturn deepens as trade volumes slump'],
    body: 'Demand from Australia\'s trading partners is falling. Exports weaken and businesses delay investment.',
    teach: 'Exports are part of aggregate demand. Weaker world demand shifts AD to the left.' },
  { id: 'us_slowdown', title: 'United States slowdown', cat: 'global', prob: 0.02, dur: [3, 6], mag: [0.5, 1.2], shape: 'hump',
    effects: { worldDemand: -0.025, confB: -0.015, worldRate: -0.75 },
    headline: ['US growth stalls; markets brace for weaker trade'], body: 'A slowdown in the world\'s largest economy weighs on global demand and markets.' },
  { id: 'china_stimulus', title: 'Chinese infrastructure stimulus', cat: 'commodity', prob: 0.018, dur: [4, 10], mag: [0.6, 1.3], shape: 'hump',
    effects: { commodityDemand: 0.09, commodityPrice: 0.20, worldDemand: 0.01 },
    headline: ['Beijing unveils major building programme; iron ore surges'], body: 'Chinese demand for steel inputs lifts iron ore and coal prices.' ,
    teach: 'Higher commodity prices improve Australia\'s terms of trade, lifting national income and often the Australian dollar.' },
  { id: 'china_property_slump', title: 'Chinese property slump', cat: 'commodity', prob: 0.016, dur: [6, 12], mag: [0.6, 1.3], shape: 'persistent',
    effects: { commodityDemand: -0.10, commodityPrice: -0.22, confB: -0.01 },
    headline: ['Chinese property developers falter; steel demand sinks'], body: 'Construction in China slows sharply, cutting demand for Australian iron ore.' },
  { id: 'commodity_supercycle', title: 'Commodity supercycle', cat: 'commodity', prob: 0.006, dur: [12, 24], mag: [0.7, 1.4], shape: 'hump',
    effects: { commodityDemand: 0.12, commodityPrice: 0.45, confB: 0.02 },
    headline: ['Resources boom: commodity prices hit decade highs'], body: 'A sustained boom in commodity prices brings a surge of national income and mining investment.' },
  { id: 'commodity_collapse', title: 'Commodity price collapse', cat: 'commodity', prob: 0.01, dur: [4, 10], mag: [0.7, 1.3], shape: 'persistent',
    effects: { commodityDemand: -0.12, commodityPrice: -0.35, confB: -0.02 },
    headline: ['Iron ore price collapses as Chinese demand falters'], body: 'Lower Chinese demand reduces Australian commodity exports and mining incomes.' },
  { id: 'trade_war', title: 'Trade war', cat: 'global', prob: 0.01, dur: [6, 14], mag: [0.6, 1.3], shape: 'pulse',
    effects: { worldDemand: -0.03, commodityDemand: -0.04, confB: -0.03, cost: 0.4, sectors: { AGR: -0.06, MAN: -0.03 } },
    headline: ['Tariff war escalates between major powers', 'Trade barriers rise; exporters scramble'], body: 'New tariffs disrupt trade flows and raise costs.' },
  { id: 'export_bans', title: 'Targeted export restrictions on Australian goods', cat: 'global', prob: 0.008, dur: [6, 12], mag: [0.6, 1.2], shape: 'pulse',
    effects: { worldDemand: -0.02, sectors: { AGR: -0.10, MAN: -0.02, EDU: -0.04 }, regions: { WA: -0.003, SA: -0.004 } },
    headline: ['Major partner restricts wine, barley and coal imports from Australia'], body: 'Diplomatic tensions lead to targeted trade restrictions.' },
  { id: 'asia_boom', title: 'Asian growth surge', cat: 'global', prob: 0.015, dur: [6, 12], mag: [0.5, 1.2], shape: 'hump',
    effects: { worldDemand: 0.03, commodityDemand: 0.04, servicesX: 0.05, confB: 0.01 },
    headline: ['India and Southeast Asia power ahead'], body: 'Strong growth in the region lifts demand for Australian exports, education and tourism.' },
  { id: 'india_trade_deal', title: 'Comprehensive trade agreement with India', cat: 'global', prob: 0.006, dur: [8, 20], mag: [0.6, 1.2], shape: 'persistent',
    effects: { worldDemand: 0.012, servicesX: 0.03, prod: 0.001 },
    headline: ['Australia–India trade deal enters force'], body: 'Tariff cuts expand market access for Australian exporters.' },
  { id: 'global_financial_crisis', title: 'Global financial crisis', cat: 'financial', prob: 0.004, dur: [6, 10], mag: [0.7, 1.3], shape: 'hump',
    effects: { worldDemand: -0.07, commodityDemand: -0.10, commodityPrice: -0.25, confB: -0.08, confC: -0.03, spread: 1.6, worldRate: -2.5, housing: -0.05 },
    headline: ['Global credit markets freeze', 'Banks abroad fail; wholesale funding dries up'], body: 'A global banking crisis raises funding costs for Australian banks and crushes confidence.' },
  { id: 'eurozone_crisis', title: 'European sovereign debt crisis', cat: 'financial', prob: 0.008, dur: [4, 8], mag: [0.5, 1.2], shape: 'hump',
    effects: { worldDemand: -0.015, confB: -0.02, spread: 0.5 }, headline: ['European bond markets in turmoil'], body: 'Contagion fears ripple through global funding markets.' },
  { id: 'emerging_crisis', title: 'Emerging-market currency crisis', cat: 'financial', prob: 0.01, dur: [3, 6], mag: [0.5, 1.2], shape: 'hump',
    effects: { worldDemand: -0.012, commodityPrice: -0.06, spread: 0.3 }, headline: ['Capital flees emerging markets'], body: 'Currency crises in emerging economies hit regional demand.' },
  { id: 'world_rates_up', title: 'Global interest rates surge', cat: 'financial', prob: 0.012, dur: [6, 12], mag: [0.6, 1.3], shape: 'persistent',
    effects: { worldRate: 1.75, confB: -0.01 }, headline: ['Global bond yields jump as major central banks tighten'], body: 'Higher world interest rates put downward pressure on the Australian dollar.' },
  { id: 'world_inflation', title: 'Global inflation surge', cat: 'global', prob: 0.008, dur: [6, 10], mag: [0.6, 1.3], shape: 'hump',
    effects: { worldInfl: 3.5, cost: 0.8 }, headline: ['Inflation surges across advanced economies'], body: 'Rising import prices push up Australian costs.' },

  // ---------------- Energy & supply ----------------
  { id: 'oil_shock', title: 'Oil price shock', cat: 'energy', prob: 0.014, dur: [3, 8], mag: [0.6, 1.4], shape: 'hump',
    effects: { energy: 0.45, confC: -0.01, cost: 0.6 }, headline: ['Oil prices spike after Middle East supply disruption'], body: 'Fuel and transport costs rise for households and businesses.',
    teach: 'Higher production costs shift short-run aggregate supply to the left (upwards).' },
  { id: 'energy_crisis', title: 'Global energy crisis', cat: 'energy', prob: 0.006, dur: [4, 10], mag: [0.7, 1.4], shape: 'persistent',
    effects: { energy: 0.8, cost: 1.4, confC: -0.015, confB: -0.01, prod: -0.004 }, headline: ['Energy crisis: gas and electricity prices soar'], body: 'A global energy crisis raises production costs throughout the economy.',
    teach: 'A cost-push shock raises prices and reduces output at the same time: stagflation.' },
  { id: 'shipping_disruption', title: 'Shipping disruption', cat: 'energy', prob: 0.014, dur: [2, 6], mag: [0.5, 1.3], shape: 'hump',
    effects: { cost: 0.9, worldDemand: -0.005, sectors: { RET: -0.02, WHO: -0.03 } }, headline: ['Shipping lanes disrupted; freight rates triple'], body: 'Supply chains strain and import prices rise.' },
  { id: 'supply_chain_fragmentation', title: 'Supply-chain fragmentation', cat: 'global', prob: 0.006, dur: [12, 24], mag: [0.6, 1.2], shape: 'persistent',
    effects: { cost: 0.3, prod: -0.003, sectors: { MAN: 0.02 } }, headline: ['Firms reshore production as global supply chains splinter'], body: 'Less efficient but more resilient supply chains raise costs.' },
  { id: 'lng_boom', title: 'LNG export boom', cat: 'energy', prob: 0.01, dur: [6, 14], mag: [0.6, 1.2], shape: 'hump',
    effects: { commodityPrice: 0.10, commodityDemand: 0.03, regions: { QLD: 0.004, WA: 0.006, NT: 0.008 } }, headline: ['LNG prices soar on Asian demand'], body: 'Gas exporters enjoy windfall revenues.' },
  { id: 'lithium_boom', title: 'Lithium and critical minerals boom', cat: 'commodity', prob: 0.01, dur: [6, 12], mag: [0.6, 1.3], shape: 'hump',
    effects: { commodityPrice: 0.06, commodityDemand: 0.03, confB: 0.01, regions: { WA: 0.008 } }, headline: ['Battery-metal rush lifts Western Australia'], body: 'Global electrification lifts demand for lithium, nickel and rare earths.' },
  { id: 'gold_rally', title: 'Gold price rally', cat: 'commodity', prob: 0.012, dur: [3, 8], mag: [0.6, 1.2], shape: 'hump',
    effects: { commodityPrice: 0.04 }, headline: ['Gold hits record as investors seek safety'], body: '' },
  { id: 'iron_ore_supply', title: 'Rival iron ore supply comes online', cat: 'commodity', prob: 0.008, dur: [8, 16], mag: [0.6, 1.2], shape: 'persistent',
    effects: { commodityPrice: -0.14, regions: { WA: -0.006 } }, headline: ['New African iron ore mine pressures prices'], body: 'Additional global supply lowers iron ore prices.' },

  // ---------------- Climate & natural disasters ----------------
  { id: 'drought', title: 'Severe drought', cat: 'climate', prob: 0.02, dur: [4, 10], mag: [0.6, 1.4], shape: 'hump',
    effects: { cost: 0.35, worldDemand: -0.004, sectors: { AGR: -0.22 }, regions: { NSW: -0.002, QLD: -0.002, SA: -0.003 } }, headline: ['Drought grips the eastern states; farm output plunges'], body: 'Crop and livestock output fall; food prices rise.' },
  { id: 'floods', title: 'Severe flooding', cat: 'climate', prob: 0.022, dur: [1, 3], mag: [0.6, 1.4], shape: 'temporary',
    effects: { cost: 0.4, confC: -0.004, sectors: { AGR: -0.06, MIN: -0.03, CON: 0.02 }, regions: { QLD: -0.012, NSW: -0.004 } }, headline: ['Floods devastate Queensland and northern NSW'], body: 'Flooding disrupts mines, farms and transport. Rebuilding follows.' },
  { id: 'bushfires', title: 'Catastrophic bushfire season', cat: 'climate', prob: 0.02, dur: [1, 3], mag: [0.6, 1.4], shape: 'temporary',
    effects: { confC: -0.006, servicesX: -0.04, sectors: { ACC: -0.06, AGR: -0.04 }, regions: { NSW: -0.006, VIC: -0.005 } }, headline: ['Bushfires burn through the summer'], body: 'Tourism and regional economies are hit; insurance costs climb.' },
  { id: 'cyclone', title: 'Major cyclone', cat: 'climate', prob: 0.015, dur: [1, 2], mag: [0.6, 1.4], shape: 'temporary',
    effects: { cost: 0.15, sectors: { MIN: -0.03, ACC: -0.03 }, regions: { QLD: -0.008, WA: -0.004 } }, headline: ['Cyclone crosses the northern coast'], body: '' },
  { id: 'heatwave_grid', title: 'Heatwave strains electricity grid', cat: 'climate', prob: 0.015, dur: [1, 2], mag: [0.5, 1.2], shape: 'temporary',
    effects: { energy: 0.12, cost: 0.2 }, headline: ['Blackouts as heatwave tests the grid'], body: '' },
  { id: 'insurance_retreat', title: 'Insurers retreat from climate-exposed regions', cat: 'climate', prob: 0.006, dur: [8, 16], mag: [0.6, 1.2], shape: 'persistent',
    effects: { housing: -0.02, confC: -0.003, regions: { QLD: -0.003 } }, headline: ['Home insurance becomes unaffordable in flood zones'], body: '' },

  // ---------------- Domestic demand & confidence ----------------
  { id: 'confidence_collapse', title: 'Consumer confidence collapse', cat: 'domestic', prob: 0.012, dur: [3, 6], mag: [0.6, 1.4], shape: 'hump',
    effects: { confC: -0.03, confB: -0.03 }, headline: ['Consumer sentiment plunges to record low'], body: 'Households turn cautious and cut spending.' ,
    teach: 'Falling confidence reduces consumption and investment: aggregate demand shifts left.' },
  { id: 'business_optimism', title: 'Wave of business optimism', cat: 'domestic', prob: 0.012, dur: [3, 6], mag: [0.6, 1.4], shape: 'hump',
    effects: { confB: 0.04, confC: 0.01 }, headline: ['Business confidence soars; capex plans upgraded'], body: '' },
  { id: 'wealth_boom', title: 'Share market boom', cat: 'domestic', prob: 0.012, dur: [3, 8], mag: [0.6, 1.2], shape: 'hump',
    effects: { confC: 0.012, confB: 0.015 }, headline: ['ASX 200 breaks records'], body: '' },
  { id: 'share_crash', title: 'Share market crash', cat: 'financial', prob: 0.012, dur: [2, 5], mag: [0.6, 1.4], shape: 'temporary',
    effects: { confC: -0.018, confB: -0.03, spread: 0.3 }, headline: ['ASX plunges in worst week in a decade'], body: '' },
  { id: 'student_exodus', title: 'International student exodus', cat: 'demographic', prob: 0.008, dur: [6, 12], mag: [0.6, 1.3], shape: 'persistent',
    effects: { servicesX: -0.18, housing: -0.02, migration: -0.25, sectors: { EDU: -0.10, ACC: -0.03, RET: -0.01 }, regions: { VIC: -0.004, NSW: -0.003 } }, headline: ['International student numbers fall sharply'], body: 'Universities, rental markets, retail and hospitality lose demand.' },
  { id: 'tourism_surge', title: 'Tourism surge', cat: 'domestic', prob: 0.012, dur: [4, 8], mag: [0.6, 1.2], shape: 'hump',
    effects: { servicesX: 0.08, sectors: { ACC: 0.04, ART: 0.03 }, regions: { QLD: 0.003, TAS: 0.004, NT: 0.003 } }, headline: ['International visitors return in record numbers'], body: '' },
  { id: 'pandemic', title: 'Pandemic', cat: 'domestic', prob: 0.003, dur: [4, 8], mag: [0.7, 1.3], shape: 'hump',
    effects: { confC: -0.07, confB: -0.08, servicesX: -0.5, cost: 0.6, prod: -0.004, migration: -0.9, sectors: { ACC: -0.35, ART: -0.30, TRN: -0.10, EDU: -0.08, HEA: 0.04 } }, headline: ['Pandemic declared; borders close'], body: 'Lockdowns and border closures disrupt both demand and supply.' },
  { id: 'construction_insolvency', title: 'Wave of builder insolvencies', cat: 'domestic', prob: 0.01, dur: [3, 6], mag: [0.6, 1.3], shape: 'hump',
    effects: { housing: -0.01, confB: -0.01, cost: 0.15, sectors: { CON: -0.05 } }, headline: ['Major home builders collapse as costs bite'], body: '' },
  { id: 'skills_shortage', title: 'Acute skills shortage', cat: 'domestic', prob: 0.012, dur: [4, 10], mag: [0.6, 1.2], shape: 'hump',
    effects: { cost: 0.4, prod: -0.001 }, headline: ['Employers report worst skills shortage in decades'], body: 'Businesses struggle to fill vacancies, pushing up wages and costs.' },
  { id: 'strikes', title: 'Wave of industrial action', cat: 'political', prob: 0.01, dur: [1, 3], mag: [0.5, 1.2], shape: 'temporary',
    effects: { cost: 0.3, confB: -0.01, sectors: { TRN: -0.03, CON: -0.02 } }, headline: ['Unions walk off the job across ports and construction'], body: '' },
  { id: 'political_scandal', title: 'Political scandal', cat: 'political', prob: 0.02, dur: [1, 4], mag: [0.5, 1.5], shape: 'temporary',
    effects: { confB: -0.004, approval: -6 }, headline: ['Ministerial scandal rocks the government'], body: 'The scandal damages public trust in the government.' },
  { id: 'productivity_slowdown', title: 'Productivity slowdown', cat: 'technology', prob: 0.008, dur: [8, 20], mag: [0.6, 1.2], shape: 'persistent',
    effects: { prod: -0.008 }, headline: ['Productivity Commission warns of stagnating productivity'], body: 'Output per hour has stopped growing.' },
  { id: 'infrastructure_bottleneck', title: 'Infrastructure bottlenecks', cat: 'domestic', prob: 0.01, dur: [4, 10], mag: [0.6, 1.2], shape: 'hump',
    effects: { cost: 0.25, prod: -0.002 }, headline: ['Congested ports and roads choke growth'], body: '' },
  { id: 'housing_frenzy', title: 'Housing market frenzy', cat: 'domestic', prob: 0.012, dur: [4, 8], mag: [0.6, 1.3], shape: 'hump',
    effects: { housing: 0.05 }, headline: ['Auction clearance rates hit records'], body: 'Buyers rush into the property market expecting further gains.' },
  { id: 'housing_sentiment_turn', title: 'Housing sentiment turns', cat: 'domestic', prob: 0.012, dur: [3, 8], mag: [0.6, 1.3], shape: 'hump',
    effects: { housing: -0.05, confC: -0.005 }, headline: ['Auction clearance rates slump'], body: '' },
  { id: 'migration_surge', title: 'Migration surge', cat: 'demographic', prob: 0.01, dur: [4, 8], mag: [0.6, 1.2], shape: 'hump',
    effects: { migration: 0.35, housing: 0.02 }, headline: ['Arrivals surge as border processing clears'], body: '' },
  { id: 'baby_boom', title: 'Birth rate rebound', cat: 'demographic', prob: 0.004, dur: [12, 24], mag: [0.6, 1.2], shape: 'persistent',
    effects: { fertility: 0.12 }, headline: ['Births rise for a third straight year'], body: '' },

  // ---------------- Technology ----------------
  { id: 'ai_revolution', title: 'Artificial intelligence revolution', cat: 'technology', prob: 0.006, dur: [12, 28], mag: [0.6, 1.4], shape: 'persistent',
    effects: { prod: 0.025, confB: 0.02, structuralU: 0.4, sectors: { PRO: 0.04, FIN: 0.03, ADM: -0.04, INF: 0.05 } }, headline: ['AI systems transform office work'], body: 'Productivity rises in services, while some routine jobs disappear.',
    teach: 'A productivity gain shifts LRAS (and SRAS) to the right. Some workers may need retraining: structural unemployment.' },
  { id: 'automation_breakthrough', title: 'Automation breakthrough', cat: 'technology', prob: 0.008, dur: [8, 16], mag: [0.6, 1.3], shape: 'persistent',
    effects: { prod: 0.012, structuralU: 0.3, sectors: { MAN: 0.03, TRN: 0.02, WHO: 0.01 } }, headline: ['Robotics adoption accelerates in factories and warehouses'], body: '' },
  { id: 'renewable_breakthrough', title: 'Renewable energy breakthrough', cat: 'technology', prob: 0.008, dur: [8, 16], mag: [0.6, 1.3], shape: 'persistent',
    effects: { energy: -0.2, prod: 0.004, sectors: { EGW: 0.03 }, regions: { SA: 0.004, TAS: 0.003 } }, headline: ['Battery storage costs plunge; cheap renewables flood the grid'], body: '' },
  { id: 'manufacturing_renaissance', title: 'Manufacturing renaissance', cat: 'technology', prob: 0.005, dur: [12, 24], mag: [0.6, 1.2], shape: 'persistent',
    effects: { prod: 0.003, confB: 0.015, sectors: { MAN: 0.10 }, regions: { SA: 0.004, VIC: 0.003 } }, headline: ['Advanced manufacturing returns to Australian shores'], body: '' },
  { id: 'cyber_attack', title: 'Major cyber attack', cat: 'technology', prob: 0.012, dur: [1, 2], mag: [0.5, 1.2], shape: 'temporary',
    effects: { confC: -0.005, confB: -0.008, sectors: { FIN: -0.02, INF: -0.03 } }, headline: ['Cyber attack takes down payment systems'], body: '' },
];

export const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

/** Endogenous crisis definitions: detected from state, not drawn at random. */
export const ENDOGENOUS = [
  { id: 'recession', title: 'Technical recession', test: (s, h) => h.length >= 2 && s.ind.gdpQ < 0 && h[h.length - 1].gdpQ < 0, headline: 'Australia enters recession: two consecutive quarters of falling real GDP', teach: 'A recession is usually identified by falling real GDP and rising unemployment.' },
  { id: 'inflation_breakout', title: 'Inflation breaks out of target band', test: (s) => s.ind.cpi > 3.5, headline: 'Inflation surges above the RBA target band' },
  { id: 'unanchored', title: 'Inflation expectations become unanchored', test: (s) => s.piE > 4.25, headline: 'Surveys show households now expect high inflation to persist', teach: 'When expectations rise, the SRAS curve keeps shifting up even without new shocks.' },
  { id: 'deflation', title: 'Deflation', test: (s) => s.ind.cpi < 0, headline: 'Prices are now falling: Australia records deflation', teach: 'Deflation means the price level is falling. Disinflation only means inflation is lower but still positive.' },
  { id: 'housing_bust', title: 'Housing market bust', test: (s) => s.housing && s.ind.dwellingPriceYoY < -8, headline: 'Dwelling prices in steepest fall on record' },
  { id: 'housing_bubble', title: 'Housing bubble warning', test: (s) => s.housing && s.ind.dwellingOvervaluation > 25, headline: 'RBA warns dwelling prices are well above fundamentals' },
  { id: 'banking_crisis', title: 'Banking crisis', test: (s) => s.finance && s.ind.fsi > 70, headline: 'Bank losses mount; credit markets seize up', teach: 'This crisis emerged from accumulated debt and falling asset prices, not from a random event.' },
  { id: 'credit_crunch', title: 'Credit crunch', test: (s) => s.finance && s.ind.capitalRatio < s.minCapital, headline: 'Banks breach capital buffers and ration credit' },
  { id: 'sovereign_stress', title: 'Sovereign debt stress', test: (s) => s.ind.debtGDP > 90 && s.ind.bondYield > 7, headline: 'Bond investors demand higher yields on Commonwealth debt' },
  { id: 'mortgage_stress', title: 'Widespread mortgage stress', test: (s) => s.housing && s.ind.mortgageStress > 30, headline: 'One in three mortgage holders now in financial stress' },
];

export function shapeValue(shape, phase, elapsedAfter) {
  // phase in [0,1] during the event; elapsedAfter quarters after it ends (>0)
  if (elapsedAfter > 0) {
    if (shape === 'persistent') return Math.pow(0.96, elapsedAfter);
    return 0;
  }
  switch (shape) {
    case 'temporary': return phase < 0.25 ? 0.4 + 2.4 * phase : Math.max(0, 1 - (phase - 0.25) / 0.85);
    case 'persistent': return Math.min(1, 0.35 + phase * 2);
    case 'pulse': return 1;
    case 'hump': default: return Math.max(0.15, Math.sin(Math.PI * Math.min(1, 0.12 + phase * 0.88)));
  }
}
