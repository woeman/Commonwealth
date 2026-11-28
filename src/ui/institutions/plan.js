// Institutional presentation planner (pure: no DOM, no simulation calls).
//
// Turns what happened during an advance (implemented policy entries, bills, news, the
// autonomous Reserve Bank's move) into "decision papers": grouped, classified, scored for
// significance, and written up in plain Australian English from the entries' own labels.
// The DOM layer (index.js) decides how to stage them; everything it shows comes from here.
//
// Vocabulary
//   implemented   policy that took effect this advance (sim.policyHistory entries) -> presented
//   staged        proposals not yet in force -> never presented here
//   forecast      conditional model projection with an uncertainty band -> labelled as such
//   external      shocks from the event library (news items) -> emergency briefing / newspaper

export const SCENES = ['emergency', 'press', 'rba', 'treasury', 'parliament', 'cabinet'];
export const FULL_THRESHOLD = 0.6;
export const BN_PER_SHARE = 2700; // the engine's own conversion for spending labels ($bn a year per unit share)

const MONETARY = new Set(['cashRate', 'rbaMode', 'qe', 'forwardGuidance', 'emergencyLiquidity', 'fxPeg', 'regime']);
const PRUDENTIAL = new Set(['serviceabilityBuffer', 'dtiLimit', 'capitalRequirement']);
const FISCAL = new Set(['purchasesAdj', 'transfersAdj', 'taxMode', 'incomeTax', 'brackets', 'taxFreeThreshold', 'medicareLevy', 'indexBrackets',
  'companyTax', 'gst', 'cgtDiscount', 'resourceRent', 'carbonPrice', 'wealthTax', 'inheritanceTax', 'excise', 'ubRate', 'ubi', 'jobGuarantee',
  'statePurchases', 'spend', 'programmes']);
const STRUCTURAL = new Set(['competition', 'deregulation', 'publicOwnership', 'labourReform', 'minimumWage', 'energyReform', 'automationIncentive',
  'pensionAge', 'planningReform', 'negativeGearing', 'foreignBuyerBan', 'rentCap', 'stampDutySwitch', 'landTax', 'fhbGrant', 'nom', 'migrationMix',
  'studentCap', 'tariff']);
const SPENDING_KEYS = (k) => k === 'purchasesAdj' || k === 'transfersAdj' || k.startsWith('spend.') || k.startsWith('programmes.');
const TAX_RATE_KEYS = new Set(['incomeTax', 'companyTax', 'gst', 'medicareLevy', 'cgtDiscount', 'resourceRent']);

/** Policy area of a change key: monetary | prudential | fiscal | structural | hypothetical | other. */
export function classifyKey(key) {
  const k = String(key || '');
  const root = k.split('.')[0];
  if (root === 'lab') return 'hypothetical';
  if (MONETARY.has(root)) return 'monetary';
  if (PRUDENTIAL.has(root)) return 'prudential';
  if (FISCAL.has(root)) return 'fiscal';
  if (STRUCTURAL.has(root)) return 'structural';
  return 'other';
}

/** Who made an implemented decision: player | government (autonomous) | parliament (an Act commencing). */
export function originOf(entry) {
  const note = String(entry?.note || '');
  if (/^Autonomous government:/.test(note)) return 'government';
  if (/\((passed by|amended in) the Senate\)/.test(note)) return 'parliament';
  return 'player';
}

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pct2 = (x) => `${x.toFixed(2)}%`;
export const basisPoints = (from, to) => Math.round((to - from) * 100);

/** Net change in programme spending implied by the changes, $bn a year (same conversion as the labels). */
export function spendingDeltaBn(changes) {
  let s = 0;
  for (const c of changes || []) if (SPENDING_KEYS(c.key) && num(c.to) !== null) s += (c.to - (num(c.from) ?? 0)) * BN_PER_SHARE;
  return s;
}
const rateLine = (from, to) => {
  const bp = basisPoints(from, to);
  if (bp === 0) return `Cash rate target held at ${pct2(to)}.`;
  return `Cash rate target ${bp < 0 ? 'lowered' : 'raised'} by ${Math.abs(bp)} basis points to ${pct2(to)}.`;
};

// ---------------------------------------------------------------- significance
/** Significance of one decision group, 0..1 (before repetition damping). */
export function significance(g) {
  let s = 0;
  const player = g.origin === 'player';
  switch (g.category) {
    case 'monetary': {
      const cash = g.changes.find((c) => c.key === 'cashRate');
      if (cash && num(cash.from) !== null && num(cash.to) !== null) s = Math.abs(cash.to - cash.from) / 0.6;
      if (g.changes.some((c) => c.key === 'regime')) s = Math.max(s, 0.9);
      if (g.changes.some((c) => c.key === 'rbaMode')) s = Math.max(s, 0.45);
      if (g.changes.some((c) => ['qe', 'forwardGuidance', 'emergencyLiquidity'].includes(c.key))) s = Math.max(s, 0.5);
      if (g.origin === 'rba' && g.rba) s = Math.abs(g.rba.to - g.rba.from) / 0.6;
      break;
    }
    case 'prudential': s = 0.3 + 0.1 * (g.changes.length - 1); break;
    case 'fiscal': {
      const bn = Math.abs(spendingDeltaBn(g.changes));
      const taxes = g.changes.filter((c) => TAX_RATE_KEYS.has(c.key)).reduce((a, c) => a + Math.min(1, Math.abs((num(c.to) ?? 0) - (num(c.from) ?? 0)) * 100 / 2), 0);
      s = bn / 20 + 0.35 * taxes + 0.08 * g.changes.length;
      if (g.budget === 'annual') s += 0.35;
      if (g.budget === 'emergency') s += 0.6;
      break;
    }
    case 'structural': s = 0.3 * g.changes.length; break;
    case 'legislation': {
      if (g.enacting) { s = 0.3; break; }
      const o = g.bill?.outcome;
      s = o === 'rejected' ? 0.8 : o ? 0.7 : 0.3;
      break;
    }
    case 'shock': s = 0.95; break;
    default: s = 0.2;
  }
  if (player && g.category !== 'legislation' && g.category !== 'shock') s += 0.15;
  return clamp01(s);
}

// ---------------------------------------------------------------- text assembly
const TITLES = {
  monetary: 'Monetary Policy Decision',
  prudential: 'Prudential Settings',
  structural: 'Cabinet Decision',
};
const AGENCY = { rba: 'Reserve Bank of Australia', treasury: 'The Treasury', cabinet: 'Cabinet Office', parliament: 'The Senate', emergency: 'Crisis Coordination', press: 'Press Gallery' };

function budgetKind(note) {
  if (/Emergency stimulus/.test(note)) return 'emergency';
  if (/Budget \d{4}/.test(note)) return 'annual';
  return null;
}
function fiscalTitle(origin, note) {
  const m = /Budget (\d{4}[–-]\d{2})/.exec(note || '');
  if (origin === 'government' && m) return `Budget ${m[1]}`;
  if (origin === 'government' && /Emergency stimulus/.test(note || '')) return 'Emergency Economic Statement';
  return 'Economic and Fiscal Statement';
}

function directionOf(category, changes, rba) {
  // +1 = expansionary (ease / expand / more market reliance), -1 = contractionary, 0 = mixed
  let d = 0;
  if (category === 'monetary') {
    const c = changes.find((x) => x.key === 'cashRate');
    const from = c ? c.from : rba?.from, to = c ? c.to : rba?.to;
    if (num(from) !== null && num(to) !== null && to !== from) d = to < from ? 1 : -1;
  } else if (category === 'fiscal') {
    const bn = spendingDeltaBn(changes);
    let tax = 0;
    for (const c of changes) if (TAX_RATE_KEYS.has(c.key) && num(c.to) !== null) tax += (c.to - (num(c.from) ?? 0));
    const v = bn / 10 - tax * 100;
    d = Math.abs(v) < 0.05 ? 0 : Math.sign(v);
  } else if (category === 'structural') {
    let v = 0;
    for (const c of changes) {
      const dv = (num(c.to) ?? 0) - (num(c.from) ?? 0);
      if (c.key === 'deregulation' || c.key === 'labourReform') v += dv;
      if (c.key === 'publicOwnership' || c.key === 'tariff') v -= Math.sign(dv);
    }
    d = Math.abs(v) < 1e-9 ? 0 : Math.sign(v);
  }
  return d;
}

function makeGroup(base) {
  const g = { changes: [], lines: [], facts: [], ...base };
  g.significance = significance(g);
  return g;
}

/** Group one implemented policy entry's changes into decision papers by policy area. */
export function groupsFromEntry(entry) {
  const origin = originOf(entry);
  const note = String(entry?.note || '');
  const by = {};
  for (const c of entry?.changes || []) {
    const cat = classifyKey(c.key);
    if (cat === 'hypothetical') continue;
    (by[cat === 'other' ? 'fiscal' : cat] = by[cat === 'other' ? 'fiscal' : cat] || []).push(c);
  }
  const out = [];
  const date = entry?.date || '';
  const effect = `In effect from the ${date}`;
  if (origin === 'parliament') {
    const all = Object.values(by).flat();
    if (!all.length) return out;
    const title = note.replace(/\s*\((passed by|amended in) the Senate\)\s*$/, '') || 'Act of Parliament';
    out.push(makeGroup({
      id: `act:${entry.t}`, scene: 'parliament', category: 'legislation', origin, enacting: true, t: entry.t, date,
      agency: 'Parliament of Australia', title: `${title}: commencement`, kicker: effect, changes: all,
      lines: all.map((c) => c.label), stamp: { text: 'In force', tone: 'gold' },
      note: /amended in/.test(note) ? 'Commences as amended by the Senate.' : 'Commences as passed by the Senate.',
    }));
    return out;
  }
  for (const cat of ['monetary', 'prudential', 'fiscal', 'structural']) {
    const ch = by[cat];
    if (!ch?.length) continue;
    const scene = cat === 'monetary' || cat === 'prudential' ? 'rba' : cat === 'fiscal' ? 'treasury' : 'cabinet';
    const g = { id: `${cat}:${entry.t}`, scene, category: cat, origin, t: entry.t, date, changes: ch, kicker: effect, facts: [] };
    if (cat === 'monetary') {
      const cash = ch.find((c) => c.key === 'cashRate');
      g.agency = AGENCY.rba; g.title = TITLES.monetary;
      g.lines = ch.map((c) => (c === cash && num(c.from) !== null && num(c.to) !== null ? rateLine(c.from, c.to) : c.label));
      g.stamp = cash ? { text: cash.to < cash.from ? 'Lowered' : 'Raised', tone: cash.to < cash.from ? 'teal' : 'ochre' } : { text: 'Decided', tone: 'gold' };
      g.chart = cash ? 'monetary' : null;
    } else if (cat === 'prudential') {
      g.agency = 'Australian Prudential Regulation Authority'; g.title = TITLES.prudential;
      g.lines = ch.map((c) => c.label); g.stamp = { text: 'Issued', tone: 'gold' };
    } else if (cat === 'fiscal') {
      g.agency = AGENCY.treasury; g.title = fiscalTitle(origin, note); g.budget = origin === 'government' ? budgetKind(note) : null;
      g.lines = ch.map((c) => c.label);
      const bn = spendingDeltaBn(ch);
      if (Math.abs(bn) >= 0.05) g.facts.push({ label: 'Net change in programme spending', value: `${bn >= 0 ? '+' : '−'}$${Math.abs(bn).toFixed(1)}bn a year` });
      g.stamp = { text: g.budget === 'emergency' ? 'Emergency' : 'In effect', tone: g.budget === 'emergency' ? 'ochre' : 'gold' };
      g.chart = 'fiscal';
      if (origin === 'government') g.reasoning = note.replace(/^Autonomous government:\s*/, '');
    } else {
      g.agency = AGENCY.cabinet; g.title = TITLES.structural;
      g.lines = ch.map((c) => c.label); g.stamp = { text: 'Agreed', tone: 'euc' };
    }
    g.direction = directionOf(cat, ch);
    out.push(makeGroup(g));
  }
  return out;
}

/** The autonomous Reserve Bank's cash-rate move (only when the player did not set the rate). */
export function groupFromRba(rba, t, date) {
  if (!rba || num(rba.from) === null || num(rba.to) === null) return null;
  if (Math.abs(rba.to - rba.from) < 0.005) return null;
  return makeGroup({
    id: `rba:${t}`, scene: 'rba', category: 'monetary', origin: 'rba', rba, t, date,
    agency: AGENCY.rba, title: TITLES.monetary, kicker: `Reserve Bank Board decision · ${date}`,
    lines: [rateLine(rba.from, rba.to)],
    stamp: { text: rba.to < rba.from ? 'Lowered' : 'Raised', tone: rba.to < rba.from ? 'teal' : 'ochre' },
    note: 'Set independently by the Reserve Bank using its own rule and forecasts.',
    chart: 'monetary', direction: rba.to < rba.from ? 1 : -1,
    changes: [],
  });
}

const OUTCOME = {
  passed: { text: 'Passed', tone: 'euc', line: 'The Senate passed the bill. Its measures take effect next quarter.' },
  amended: { text: 'Amended', tone: 'gold', line: 'The Senate passed the bill with amendments that scale back its measures. They take effect next quarter.' },
  rejected: { text: 'Rejected', tone: 'ochre', line: 'The Senate rejected the bill. Its measures do not take effect.' },
};

/**
 * A bill as a decision paper. resolved = the politics record of the vote (for vote-time odds),
 * senate = seat totals { gov, opp, left, other } at the vote. A vote is described only when the
 * politics extension actually resolved one (bill.outcome); otherwise the paper says "introduced".
 */
export function groupFromBill(bill, { resolved = null, senate = null, date = '' } = {}) {
  if (!bill) return null;
  const odds = resolved?.odds || bill.odds || null;
  const o = OUTCOME[bill.outcome];
  const g = {
    id: `bill:${bill.id || bill.title}`, scene: 'parliament', category: 'legislation', origin: 'player', bill, t: resolved?.resolvedAt ?? bill.proposedAt, date,
    agency: 'The Senate', title: bill.title || 'Bill', kicker: date,
    lines: (bill.labels || (bill.note ? String(bill.note).split('; ') : [])).slice(0, 8),
    stamp: o ? { text: o.text, tone: o.tone } : { text: 'Introduced', tone: 'gold' },
    note: o ? o.line : 'The Senate will vote on this bill next quarter.',
    facts: [],
  };
  if (o && senate) {
    const total = (senate.gov || 0) + (senate.opp || 0) + (senate.left || 0) + (senate.other || 0);
    g.senate = { ...senate, total };
    if (odds?.needed) g.facts.push({ label: 'Votes needed to pass', value: `${odds.needed} of ${total}` });
    g.facts.push({ label: 'Government senators', value: String(senate.gov ?? '—') });
  }
  if (o && odds && num(odds.pPass) !== null) {
    g.facts.push({ label: 'Pre-vote estimate', value: `pass ${Math.round(odds.pPass * 100)}% · amend ${Math.round((odds.pAmend || 0) * 100)}% · reject ${Math.round(Math.max(0, odds.pReject ?? 0) * 100)}%` });
  }
  return makeGroup(g);
}

/** Major news shock -> emergency briefing. Text is the event library's own headline and body. */
export function groupFromNews(majors, date) {
  const list = (majors || []).filter((n) => n && n.major);
  if (!list.length) return null;
  const n = list[0];
  return makeGroup({
    id: `news:${n.t}:${n.id}`, scene: 'emergency', category: 'shock', origin: 'external', t: n.t, date,
    agency: 'Emergency briefing', title: n.title || 'Major development', kicker: date,
    headline: n.headline || n.title, body: n.body || '', teach: n.teach || '',
    lines: list.slice(1).map((x) => x.headline || x.title),
    stamp: { text: 'Urgent', tone: 'ochre' }, news: list, changes: [],
  });
}

// ---------------------------------------------------------------- planning
/**
 * Build the presentation plan.
 *  ev:   { implemented, bills, news, rba, fromT, toT, playing }
 *  opts: { cinematic, still, hidden, recentFull: { scene: lastT }, politics: { senate, resolved }, dateLabel: (t) => string }
 * Returns { mode: 'none'|'static'|'compact'|'full', groups, full: [scene specs], cards: [groups], overflow, summary, duration }
 */
export function planPresentation(ev = {}, opts = {}) {
  const dateLabel = opts.dateLabel || ((t) => `Quarter ${t}`);
  const groups = [];
  const implemented = ev.implemented || [];
  for (const e of implemented) groups.push(...groupsFromEntry(e));
  const playerCash = implemented.some((e) => (e.changes || []).some((c) => c.key === 'cashRate'));
  if (!playerCash) { const g = groupFromRba(ev.rba, ev.toT, dateLabel(ev.toT)); if (g) groups.push(g); }
  for (const b of ev.bills || []) {
    const resolved = (opts.politics?.resolved || []).find((r) => r.id === b.id) || null;
    const g = groupFromBill(b, { resolved, senate: b.outcome ? opts.politics?.senate || null : null, date: dateLabel(resolved?.resolvedAt ?? ev.toT) });
    if (g) groups.push(g);
  }
  const ng = groupFromNews((ev.news || []).filter((n) => n.major), dateLabel(ev.toT));
  if (ng) groups.push(ng);

  // repetition damping: a full scene of the same kind within the last two quarters becomes a card
  const recent = opts.recentFull || {};
  for (const g of groups) {
    g.score = g.significance;
    const last = recent[g.scene];
    if (g.scene !== 'emergency' && Number.isFinite(last) && (ev.toT ?? 0) - last <= 2) g.score *= 0.5;
  }
  groups.sort((a, b) => b.score - a.score || SCENES.indexOf(a.scene) - SCENES.indexOf(b.scene));

  const summary = summaryText(groups);
  if (!groups.length) return { mode: 'none', groups, full: [], cards: [], overflow: 0, summary, duration: 0 };

  const CARD_MAX = 3;
  const cardsOf = (gs) => ({ cards: gs.slice(0, CARD_MAX), overflow: Math.max(0, gs.length - CARD_MAX) });
  if (!opts.cinematic || opts.still) return { mode: 'static', groups, full: [], ...cardsOf(groups), summary, duration: 0 };
  if (ev.playing || opts.hidden || groups[0].score < FULL_THRESHOLD) {
    const c = cardsOf(groups);
    return { mode: 'compact', groups, full: [], ...c, summary, duration: 1500 + 300 * (c.cards.length - 1) };
  }

  // full: up to two illustrated scenes; a joint fiscal + monetary package by the player becomes a press conference
  const big = groups.filter((g) => g.score >= FULL_THRESHOLD);
  const full = [];
  const used = new Set();
  const em = big.find((g) => g.scene === 'emergency');
  if (em) { full.push({ scene: 'emergency', groups: [em] }); used.add(em); }
  const mon = big.find((g) => g.scene === 'rba' && g.category === 'monetary' && g.origin === 'player');
  const fis = big.find((g) => g.scene === 'treasury' && g.origin === 'player');
  if (mon && fis && full.length < 2) { full.push({ scene: 'press', groups: [mon, fis] }); used.add(mon); used.add(fis); }
  for (const g of big) {
    if (full.length >= 2) break;
    if (used.has(g)) continue;
    full.push({ scene: g.scene, groups: [g] }); used.add(g);
  }
  const rest = groups.filter((g) => !used.has(g));
  const per = full.length > 1 ? 2800 : 4600;
  return { mode: 'full', groups, full: full.map((f) => ({ ...f, duration: per })), ...cardsOf(rest), summary, duration: per * full.length };
}

/** One-sentence screen-reader summary of everything presented. */
export function summaryText(groups) {
  if (!groups?.length) return '';
  const parts = groups.map((g) => {
    if (g.category === 'shock') return `External shock: ${g.headline}.`;
    if (g.category === 'legislation' && g.bill) return `${g.title}: ${g.stamp.text.toLowerCase()}.`;
    const head = g.origin === 'rba' ? 'Reserve Bank' : g.origin === 'government' ? 'Government' : g.origin === 'parliament' ? 'Act commenced' : 'Implemented';
    return `${head} — ${g.title}: ${g.lines.slice(0, 3).join('; ')}${g.lines.length > 3 ? ` and ${g.lines.length - 3} more` : ''}.`;
  });
  return parts.join(' ');
}

/** Indicators as they stood when the decision was taken (the last published quarter before it). */
export function dataAtDecision(histEntry) {
  if (!histEntry) return [];
  const f = (k, d = 1, unit = '%') => (num(histEntry[k]) !== null ? `${histEntry[k].toFixed(d)}${unit}` : null);
  return [
    ['Inflation', f('cpi')], ['Unemployment', f('unemployment')], ['GDP growth', f('gdpGrowth')], ['Cash rate', f('cash', 2)],
    ['Budget', f('budgetGDP', 1, '% of GDP')],
  ].filter(([, v]) => v !== null).map(([label, value]) => ({ label, value }));
}

/** Which forecast series to chart for a group. */
export function chartSeries(kind) {
  if (kind === 'monetary') return [{ key: 'cpi', label: 'CPI inflation, year-ended %', target: [2, 3] }];
  if (kind === 'fiscal') return [{ key: 'gdpGrowth', label: 'Real GDP growth, year-ended %', also: { key: 'budgetGDP', label: 'Budget balance', unit: '% of GDP' } }];
  return [];
}

/**
 * Pick adviser reactions to a decision direction. briefing.advisers: [{ name, school, stance, recommendation, concern }].
 * Returns up to two: the most supportive and the most sceptical, each with the adviser's own generated text.
 */
export function adviserReactions(briefing, category, direction) {
  const dim = category === 'monetary' ? 'monetary' : category === 'fiscal' ? 'fiscal' : category === 'structural' ? 'structural' : null;
  const list = briefing?.advisers || [];
  if (!dim || !direction || !list.length) return [];
  const scored = list.map((a) => ({ a, v: (a.stance?.[dim] ?? 0) * direction })).filter((x) => Math.abs(x.v) >= 0.25);
  if (!scored.length) return [];
  scored.sort((x, y) => y.v - x.v);
  const out = [];
  const firstSentence = (s) => { const m = /^(.+?[.!?])(\s|$)/.exec(String(s || '')); return m ? m[1] : String(s || ''); };
  const pro = scored[0].v > 0 ? scored[0] : null;
  const con = scored[scored.length - 1].v < 0 ? scored[scored.length - 1] : null;
  if (pro) out.push({ name: pro.a.name, school: pro.a.school, id: pro.a.id, portrait: pro.a.portrait, view: 'supports', text: firstSentence(pro.a.recommendation) });
  if (con) out.push({ name: con.a.name, school: con.a.school, id: con.a.id, portrait: con.a.portrait, view: 'doubts', text: firstSentence(con.a.concern || con.a.recommendation) });
  return out;
}

/** Fold a forecast into chart-ready rows: [{ i, mid, lo, hi }] for one key. */
export function forecastRows(fc, key) {
  if (!fc?.central?.length) return [];
  return fc.central.map((row, i) => {
    const b = fc.bands?.[key]?.[i];
    const mid = num(row?.[key]);
    return { i: i + 1, mid, lo: b ? num(b.lo) : null, hi: b ? num(b.hi) : null };
  }).filter((r) => r.mid !== null);
}
