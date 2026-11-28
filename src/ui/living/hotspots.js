// Living Australian Economy: calibration data for the commissioned painting
// assets/maps/australia-living-economy.webp (1586 x 992). The painting is an artistic bird's-eye
// illustration, NOT a map: every position below was measured by eye on the painting itself (pixel
// coordinates, converted to fractions with fx/fy), and none of them is a real geographic location.
// Painted buildings are illustrations of sectors, not simulated entities, and the cards say so.

export const IMG_W = 1586;
export const IMG_H = 992;
export const fx = (x) => x / IMG_W;
export const fy = (y) => y / IMG_H;

// ---------------------------------------------------------------- engraved glyphs (24 x 24, stroked)
export const GLYPHS = {
  pit: 'M3 8.5h18M5.5 11.5h13M8 14.5h8M10.3 17.5h3.4M3 8.5l7.3 9M21 8.5l-7.3 9',
  anchor: 'M12 3.6a1.7 1.7 0 1 0 .01 0M12 5.3V20M8.6 8.4h6.8M5.2 13.6a6.8 6.8 0 0 0 13.6 0M3.9 15.4l1.3-1.8 1.8 1.2M20.1 15.4l-1.3-1.8-1.8 1.2',
  flame: 'M12 3.5c3.2 3.6 5.2 6.2 5.2 9.4a5.2 5.2 0 0 1-10.4 0c0-2.1 1-3.7 2.1-4.8.1 2 1 3.1 2.1 3.2-.1-3 0-5.2 1-7.8zM9.5 20.5h5',
  wheat: 'M12 21V4.5M12 8.5 9 6M12 8.5 15 6M12 12.5l-3.4-2.7M12 12.5l3.4-2.7M12 16.5l-3.6-2.8M12 16.5l3.6-2.8M12 4.5l-1.2-1.6M12 4.5l1.2-1.6',
  cattle: 'M3.5 6.5c1.8-.2 3.3.7 4.5 2h8c1.2-1.3 2.7-2.2 4.5-2M8 8.5c-.2 5.5 1.7 10 4 10s4.2-4.5 4-10M10.3 15.3h3.4M9.8 11.2h.01M14.2 11.2h.01',
  tower: 'M4 20.5h16M6 20.5v-9h3.5v9M10 20.5V6l2-2.5L14 6v14.5M14.5 20.5v-7h3.5v7M12 3.5V1.8',
  rail: 'M4 20.5h16M6.3 20.5 9 3.5M17.7 20.5 15 3.5M7 16.5h10M7.7 12.5h8.6M8.3 8.5h7.4',
  turbine: 'M12 10.8V21M9.6 21h4.8M12 10.8 6 7.6M12 10.8l2.2-6.6M12 10.8l4.6 5.2M12 10.8h.01',
  bolt: 'M13.4 2.8 6.6 13h5.1l-1.1 8.2L17.4 11h-5.1z',
  factory: 'M3 20.5V11l4.2 3v-3l4.2 3v-3l4.2 3V6.5h3.4v14zM3 20.5h18M15.6 6.5l.6-3h2.2l.6 3',
  plane: 'M2.8 13.8 20.6 9.4c1.1-.3 1.8.9.8 1.6L5.2 16.4M8.8 12.4l3.2-6.2h2l-1 5.4M10.4 15.2l2 4.3h2l-.5-5.4M3.5 20.5h17',
  columns: 'M3.8 8.6 12 3.8l8.2 4.8zM6 9.6v8M10 9.6v8M14 9.6v8M18 9.6v8M3.8 18.6h16.4M3 20.8h18',
  house: 'M3.8 11.2 12 4.8l8.2 6.4M6 9.6v10.8h12V9.6M10.2 20.4v-5h3.6v5M15.4 6.6V4.4h1.8v3.6',
  crane: 'M6 21V4.5M6 4.5h14M3 21h7M6 8.4l4.2-3.9M17.6 4.5v5.2M15.6 9.7h4v3.2h-4zM6 12h2M6 16h2',
  tree: 'M12 21v-5.5M12 2.8l5.2 7.2h-3l4.4 5.5H5.4L9.8 10h-3z',
};

// ---------------------------------------------------------------- hotspots
// pos: painted feature in image pixels. metrics: ind = national indicator id; industry = ANZSIC id
// (Commonwealth level only, synthetic calibration). sig: signal used for the "relevant" pulse.
// zone: warning zone(s) this hotspot represents. dept(sim): department to open. chart: indicator id(s)
// for the chart action, first one available at the current level.
const hasRegions = (sim) => !!sim?.state?.regions;
export const HOTSPOTS = [
  { id: 'mine', name: 'Open-cut iron ore mine', cat: 'Mining', glyph: 'pit', pos: [447, 246], sig: 'rail', zones: ['mine'],
    desc: 'Mining sells to world markets: commodity prices drive the terms of trade, national income, the dollar and company tax.',
    metrics: [{ industry: 'MIN' }, { ind: 'commodityPrices' }, { ind: 'termsOfTrade' }, { ind: 'exports' }],
    dept: (sim) => (hasRegions(sim) ? 'industries' : 'trade'), deptLabel: (sim) => (hasRegions(sim) ? 'Industries' : 'Trade'), chart: 'commodityPrices' },
  { id: 'oreport', name: 'Bulk export port', cat: 'Exports', glyph: 'anchor', pos: [214, 222], sig: 'shipping', zones: ['oreport'],
    desc: 'Bulk exports: world demand, commodity prices and the exchange rate decide how much leaves these wharves.',
    metrics: [{ ind: 'exports' }, { ind: 'aud' }, { ind: 'netExports' }, { industry: 'TRN' }],
    dept: () => 'trade', deptLabel: () => 'Trade', chart: 'exports' },
  { id: 'nport', name: 'Northern gas port', cat: 'Energy exports', glyph: 'flame', pos: [528, 96], sig: 'shipping', zones: ['north'],
    desc: 'Gas and resources leave from the north: energy prices abroad raise export income but also domestic energy costs.',
    metrics: [{ ind: 'exports' }, { ind: 'termsOfTrade' }, { ind: 'energyPrice' }, { industry: 'MIN' }],
    dept: () => 'trade', deptLabel: () => 'Trade', chart: 'exports' },
  { id: 'wheatbelt', name: 'Wheatbelt', cat: 'Agriculture', glyph: 'wheat', pos: [628, 560], sig: 'shipping', zones: ['wheatbelt', 'farmland'],
    desc: 'Grain is a small share of GDP but a large export earner; drought cuts farm output and lifts food prices.',
    metrics: [{ industry: 'AGR' }, { ind: 'exports' }, { ind: 'commodityPrices' }, { ind: 'cpi' }],
    dept: (sim) => (hasRegions(sim) ? 'industries' : 'trade'), deptLabel: (sim) => (hasRegions(sim) ? 'Industries' : 'Trade'), chart: 'exports' },
  { id: 'pastoral', name: 'Pastoral country', cat: 'Agriculture', glyph: 'cattle', pos: [902, 422], sig: 'shipping', zones: ['pastoral'],
    desc: 'Cattle and wool are sold abroad: a lower dollar raises their value in Australian dollars, drought thins herds.',
    metrics: [{ industry: 'AGR' }, { ind: 'aud' }, { ind: 'exports' }],
    dept: () => 'trade', deptLabel: () => 'Trade', chart: 'aud' },
  { id: 'west', name: 'Western capital and port', cat: 'Regional economy', glyph: 'tower', pos: [255, 488], sig: 'construction', zones: ['west'],
    desc: 'A resource-state capital: mining incomes and migration flow into its housing, services and imports.',
    metrics: [{ ind: 'popGrowth' }, { ind: 'unemployment' }, { ind: 'imports' }, { ind: 'dwellingPrices' }],
    dept: (sim) => (hasRegions(sim) ? 'map' : 'population'), deptLabel: (sim) => (hasRegions(sim) ? 'Regional map' : 'Population'), chart: 'unemployment' },
  { id: 'rail', name: 'Inland freight railway', cat: 'Transport', glyph: 'rail', pos: [560, 462], sig: 'rail', zones: [],
    desc: 'Freight links mines and farms to ports and cities; transport output follows exports and investment.',
    metrics: [{ industry: 'TRN' }, { ind: 'exports' }, { ind: 'businessInvestment' }],
    dept: (sim) => (hasRegions(sim) ? 'industries' : 'structural'), deptLabel: (sim) => (hasRegions(sim) ? 'Industries' : 'Structural reform'), chart: 'exports' },
  { id: 'renew', name: 'Wind and solar farms', cat: 'Renewable energy', glyph: 'turbine', pos: [985, 240], sig: 'renew', zones: [],
    desc: 'New generation is investment today for cheaper, cleaner energy later; carbon and energy policy shift its pace.',
    metrics: [{ ind: 'emissions' }, { ind: 'energyPrice' }, { industry: 'EGW' }, { ind: 'businessInvestment' }],
    dept: () => 'structural', deptLabel: () => 'Structural reform', chart: ['emissions', 'investment'] },
  { id: 'power', name: 'Coal-fired power station', cat: 'Energy', glyph: 'bolt', pos: [1068, 318], sig: 'power', zones: ['power'],
    desc: 'Electricity is an input to everything: energy price shocks raise costs and shift short-run aggregate supply.',
    metrics: [{ ind: 'energyPrice' }, { industry: 'EGW' }, { ind: 'cpi' }, { ind: 'emissions' }],
    dept: () => 'structural', deptLabel: () => 'Structural reform', chart: ['energyPrice', 'cpi'] },
  { id: 'manufacturing', name: 'Manufacturing district', cat: 'Manufacturing', glyph: 'factory', pos: [962, 528], sig: 'industry', zones: ['manufacturing'],
    desc: 'Factories compete with imports: the exchange rate, energy costs and business investment set their pace.',
    metrics: [{ industry: 'MAN' }, { ind: 'businessInvestment' }, { ind: 'aud' }, { ind: 'outputGap' }],
    dept: (sim) => (hasRegions(sim) ? 'industries' : 'structural'), deptLabel: (sim) => (hasRegions(sim) ? 'Industries' : 'Structural reform'), chart: ['investment'] },
  { id: 'airport', name: 'International airport', cat: 'Transport, tourism and migration', glyph: 'plane', pos: [1110, 425], sig: 'traffic', zones: ['airport'],
    desc: 'Arrivals bring tourists, students and new residents: migration adds both demand and workers.',
    metrics: [{ ind: 'nom' }, { ind: 'popGrowth' }, { industry: 'ACC' }, { ind: 'aud' }],
    dept: () => 'population', deptLabel: () => 'Population', chart: 'nom' },
  { id: 'cbd', name: 'Financial district', cat: 'Finance and commerce', glyph: 'columns', pos: [1250, 532], sig: 'cityGlow', zones: ['cbd'],
    desc: 'Banks pass the cash rate on to borrowers; credit and financial stress spread from here to the whole economy.',
    metrics: [{ ind: 'cash' }, { ind: 'creditGrowth' }, { ind: 'fsi' }, { industry: 'FIN' }],
    dept: () => 'rba', deptLabel: () => 'Reserve Bank', chart: 'cash' },
  { id: 'suburbs', name: 'Suburbs', cat: 'Housing', glyph: 'house', pos: [1000, 652], sig: 'construction', zones: ['suburbs'],
    desc: 'Where interest rates bite: mortgage costs, dwelling prices and new building all respond to the cash rate.',
    metrics: [{ ind: 'dwellingPriceYoY' }, { ind: 'mortgageStress' }, { ind: 'dwellingInvestment' }, { industry: 'CON' }],
    dept: () => 'housing', deptLabel: () => 'Housing', chart: 'dwellingPrices' },
  { id: 'containerport', name: 'Container port', cat: 'Trade', glyph: 'crane', pos: [1262, 632], sig: 'inbound', zones: ['containerport'],
    desc: 'Imports arrive by box: strong spending and a high dollar draw in more of them; disruptions lift prices.',
    metrics: [{ ind: 'imports' }, { ind: 'exports' }, { ind: 'netExports' }, { ind: 'aud' }],
    dept: () => 'trade', deptLabel: () => 'Trade', chart: 'imports' },
  { id: 'tasmania', name: 'Tasmania', cat: 'Regional economy', glyph: 'tree', pos: [1048, 866], sig: 'traffic', zones: ['tasmania'],
    desc: 'An island economy of farms, forests, tourism and services; shown here with national figures.',
    metrics: [{ industry: 'AGR' }, { industry: 'ACC' }, { ind: 'unemployment' }, { ind: 'popGrowth' }],
    dept: (sim) => (hasRegions(sim) ? 'map' : 'population'), deptLabel: (sim) => (hasRegions(sim) ? 'Regional map' : 'Population'), chart: 'unemployment' },
];

// ---------------------------------------------------------------- warning zones
// Where a matching shock's engraved diamond sits on the painting, and which hotspot card it opens.
export const ZONES = {
  mine: { pos: [505, 214], hotspot: 'mine' },
  oreport: { pos: [250, 196], hotspot: 'oreport' },
  north: { pos: [585, 70], hotspot: 'nport' },
  northeast: { pos: [1318, 128], hotspot: null, label: 'North-east coast' },
  eastcoast: { pos: [1452, 452], hotspot: null, label: 'East coast' },
  wheatbelt: { pos: [690, 590], hotspot: 'wheatbelt' },
  pastoral: { pos: [940, 400], hotspot: 'pastoral' },
  farmland: { pos: [418, 628], hotspot: 'wheatbelt' },
  west: { pos: [290, 462], hotspot: 'west' },
  power: { pos: [1104, 300], hotspot: 'power' },
  manufacturing: { pos: [996, 506], hotspot: 'manufacturing' },
  airport: { pos: [1146, 404], hotspot: 'airport' },
  cbd: { pos: [1286, 506], hotspot: 'cbd' },
  suburbs: { pos: [1034, 630], hotspot: 'suburbs' },
  containerport: { pos: [1300, 610], hotspot: 'containerport' },
  tasmania: { pos: [1006, 826], hotspot: 'tasmania' },
};

// ---------------------------------------------------------------- animated paths (image pixels)
// The inland railway, traced along the painted track from the processing plant beside the mine
// to the viaduct at the southern city. A painted train sits on it; the overlay train fades out there.
export const RAIL = [[645, 240], [630, 255], [590, 270], [540, 278], [505, 290], [487, 310], [482, 335], [490, 355], [505, 370], [522, 385], [527, 405],
  [518, 425], [512, 440], [530, 455], [565, 465], [605, 477], [650, 490], [685, 500], [720, 510], [770, 520], [815, 532], [835, 550], [845, 578],
  [858, 600], [880, 612], [915, 624], [965, 636]];
export const PAINTED_TRAIN = [540, 700, 440, 510]; // x0, x1, y0, y1 box of the painted train (overlay hidden there)

// Sea lanes: from the painted ports out of frame. dir 'out' = exports, 'in' = imports.
export const LANES = [
  { id: 'oreW', pts: [[176, 258], [120, 262], [60, 252], [-40, 236]], dir: 'out', w: 1, kind: 'bulk' },
  { id: 'north', pts: [[462, 82], [440, 50], [420, 10], [400, -40]], dir: 'out', w: 0.8, kind: 'tanker' },
  { id: 'west', pts: [[26, 628], [-10, 650], [-50, 668]], dir: 'out', w: 0.6, kind: 'bulk' },
  { id: 'bight', pts: [[770, 744], [600, 820], [330, 925], [120, 990], [-40, 1040]], dir: 'out', w: 0.9, kind: 'box' },
  { id: 'east', pts: [[1380, 712], [1460, 744], [1540, 768], [1640, 792]], dir: 'out', w: 1, kind: 'box' },
  { id: 'eastIn', pts: [[1640, 700], [1560, 690], [1490, 668], [1430, 640]], dir: 'in', w: 1, kind: 'box' },
  { id: 'ne', pts: [[1362, 262], [1420, 246], [1500, 212], [1640, 180]], dir: 'out', w: 0.7, kind: 'bulk' },
  { id: 'south', pts: [[1640, 980], [1460, 900], [1330, 820], [1252, 776]], dir: 'in', w: 0.6, kind: 'box' },
];

// Trade-route arcs (optional overlay): [from, control, to], label near the frame edge.
export const ROUTES = [
  { from: [205, 236], c: [70, 200], to: [-10, 90], dir: 'out', label: 'Asian markets', lab: [110, 112] },
  { from: [478, 100], c: [440, 40], to: [360, -10], dir: 'out', label: 'North Asia', lab: [430, 30] },
  { from: [40, 600], c: [0, 680], to: [-10, 820], dir: 'out', label: 'Indian Ocean', lab: [92, 760] },
  { from: [1330, 690], c: [1500, 760], to: [1600, 900], dir: 'out', label: 'Pacific', lab: [1500, 860] },
  { from: [1600, 560], c: [1480, 600], to: [1300, 640], dir: 'in', label: 'Imports', lab: [1515, 545] },
  { from: [1360, 262], c: [1470, 250], to: [1600, 300], dir: 'out', label: 'East Asia', lab: [1500, 296] },
];

// Chimneys whose painted tops were located on the painting. min: industry signal above which it smokes.
export const CHIMNEYS = [
  { x: 940, y: 489, src: 'industry', min: 0 }, { x: 956, y: 496, src: 'industry', min: 0 },
  { x: 998, y: 476, src: 'industry', min: 0.55 }, { x: 1015, y: 474, src: 'industry', min: 0.7 },
  { x: 1055, y: 279, src: 'power', min: 0 }, { x: 1080, y: 293, src: 'power', min: 0 },
  { x: 1110, y: 121, src: 'industry', min: 0.2 },
  { x: 1152, y: 200, src: 'industry', min: 0.45 }, { x: 1170, y: 211, src: 'industry', min: 0.65 },
];

// Building sites near the painted cities, most likely first.
export const SITES = [[972, 660], [326, 522], [1188, 500], [1300, 322], [1064, 694], [176, 500], [1338, 506], [1446, 332], [1236, 180], [1140, 704], [575, 112], [300, 556]];

// City roads (traffic light-dots).
export const ROADS = [
  [[1152, 600], [1230, 590], [1300, 584], [1346, 580]],
  [[1165, 612], [1140, 645], [1120, 682]],
  [[1352, 500], [1368, 478], [1392, 460], [1432, 450], [1470, 446]],
  [[1150, 406], [1230, 436], [1308, 470]],
  [[190, 562], [240, 556], [300, 540], [338, 520]],
  [[930, 628], [1000, 615], [1060, 620]],
];

// Commercial centres (glow).
export const CENTRES = [[1262, 530, 70], [1392, 350, 70], [255, 490, 60], [1272, 196, 46], [548, 82, 36], [1110, 680, 40]];

// Renewables.
export const TURBINES = [[952, 175], [979, 172], [1006, 167], [1032, 181]];
export const SOLAR = { x: 910, y: 272, w: 108, h: 42 };
