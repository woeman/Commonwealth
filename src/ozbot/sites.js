// The six sub-game sites: where each one is, which parts of the shared economy it reads, and how much
// its results can move the nation (the "one firm is not the economy" rule: only the mine is big enough
// to be visible nationally). Weights are starting calibrations (cal), tuned as each sub-game is connected.
//
// feedback.channel: which national demand term a sub-game report shifts
//   'X'   exports                (mine, farm, station, vineyard)
//   'Idw' dwelling investment    (Mountainside)
//   'C'   household consumption  (restaurants)
// feedback.weight: national proportional shift per unit of "activity" in a report, where activity is the
//   sub-game's output relative to its own autopilot (+0.10 = 10% above what autopilot would have produced).

export const SITES = {
  kurrajong: {
    id: 'kurrajong', title: 'Kurrajong Downs', kind: 'farm', town: 'Dalby', area: 'Darling Downs', state: 'QLD',
    industry: 'AGR', commodities: ['beef', 'wheat', 'barley', 'cotton'], rateKey: 'farmRate', rateMargin: 0.6,
    weatherZone: 'qldInland', basin: null,
    feedback: { channel: 'X', weight: 0.002 },
  },
  station: {
    id: 'station', title: 'Bullwaddy Station', kind: 'station', town: 'Tennant Creek', area: 'Barkly Tableland', state: 'NT',
    industry: 'AGR', commodities: ['beef'], rateKey: 'farmRate', rateMargin: 0.6,
    weatherZone: 'barkly', basin: null, liveExport: true,
    feedback: { channel: 'X', weight: 0.002 },
  },
  mountainside: {
    id: 'mountainside', title: 'Mountainside', kind: 'developer', town: 'Jindabyne', area: 'Snowy Monaro', state: 'NSW',
    industry: 'CON', commodities: [], rateKey: 'devFinanceRate', rateMargin: 2.0,
    weatherZone: 'alpine', basin: null,
    feedback: { channel: 'Idw', weight: 0.004 },
  },
  restaurants: {
    id: 'restaurants', title: 'Kevin and Fred\'s restaurant group', kind: 'hospitality', town: 'Lorne', area: 'Great Ocean Road', state: 'VIC',
    industry: 'ACC', commodities: ['beef', 'lamb', 'wineBulk'], rateKey: 'businessRate', rateMargin: 0,
    weatherZone: 'vicCoast', basin: null,
    feedback: { channel: 'C', weight: 0.0005 },
  },
  mine: {
    id: 'mine', title: 'Pilbara iron ore mine', kind: 'mine', town: 'Tom Price', area: 'Pilbara', state: 'WA',
    industry: 'MIN', commodities: ['ironOre', 'oil'], rateKey: 'businessRate', rateMargin: 0,
    weatherZone: 'pilbara', basin: null,
    feedback: { channel: 'X', weight: 0.03 },
  },
  vineyard: {
    id: 'vineyard', title: 'Riverland vineyard', kind: 'vineyard', town: 'Renmark', area: 'Riverland', state: 'SA',
    industry: 'AGR', commodities: ['wineBulk'], rateKey: 'farmRate', rateMargin: 0.6,
    weatherZone: 'riverland', basin: 'murray',
    feedback: { channel: 'X', weight: 0.001 },
  },
};

export const SITE_IDS = Object.keys(SITES);
