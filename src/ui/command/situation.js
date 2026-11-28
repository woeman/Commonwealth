// Right-hand "situation room": developments, adviser recommendations, risks and citizen voices.
// Everything here is read from the simulation; citizen voices are clearly labelled illustrative.
import { h } from '../dom.js';
import { icon } from '../icons.js';
import { sitrep } from './depts-economy.js';
import { adviserBriefing } from '../../content/advisers.js';

const ago = (sim, id, n = 4) => {
  const hst = sim.history;
  const r = hst[hst.length - 1 - n];
  return r && Number.isFinite(r[id]) ? r[id] : null;
};

/** Fictional, illustrative voices chosen by how salient each condition is in the simulated economy. */
export function citizenVoices(sim, max = 3) {
  const i = sim.state.ind;
  const active = new Set((sim.ctx?.env?.active || []).map((a) => a.id));
  const out = [];
  const add = (salience, who, line, basis) => { if (salience > 0) out.push({ salience, who, line, basis }); };
  if (Number.isFinite(i.cyclical)) {
    if (i.cyclical > 0.4) add(i.cyclical, 'A graduate looking for work', 'I’ve sent out forty applications this quarter and had two interviews.', `Unemployment ${i.unemployment.toFixed(1)}%, above its natural rate`);
    else if (i.cyclical < -0.6) add(-i.cyclical, 'A hospitality owner', 'I can’t find staff. I’ve put wages up twice and still have a sign in the window.', `Unemployment ${i.unemployment.toFixed(1)}%, below its natural rate`);
  }
  if (Number.isFinite(i.cpi) && i.cpi > 3.2) add((i.cpi - 3) * 0.9, 'A retiree on a fixed income', 'The same trolley of groceries costs noticeably more than it did last year.', `CPI inflation ${i.cpi.toFixed(1)}%`);
  const m4 = ago(sim, 'mortgageRate');
  if (m4 != null && Number.isFinite(i.mortgageRate)) {
    const d = i.mortgageRate - m4;
    if (d > 0.4) add(d * 1.2, 'A mortgage holder', 'Our repayments have gone up again. We’ve cut back on everything we can.', `Mortgage rate ${i.mortgageRate.toFixed(2)}%, up ${d.toFixed(2)} pts over the year`);
    else if (d < -0.4) add(-d, 'A young family with a mortgage', 'The lower repayments have given us some breathing room for the first time in a while.', `Mortgage rate ${i.mortgageRate.toFixed(2)}%, down ${(-d).toFixed(2)} pts over the year`);
  }
  if (Number.isFinite(i.rentInflation) && i.rentInflation > 5) add((i.rentInflation - 4) * 0.6, 'A renter', 'The rent went up again at renewal. Moving would cost even more.', `Rents rising ${i.rentInflation.toFixed(1)}% a year`);
  if (Number.isFinite(i.realWageGrowth)) {
    if (i.realWageGrowth < -0.8) add(-i.realWageGrowth, 'A warehouse worker', 'I got a pay rise, but it doesn’t go as far as it used to.', `Real wages ${i.realWageGrowth.toFixed(1)}% over the year`);
    else if (i.realWageGrowth > 1) add(i.realWageGrowth * 0.7, 'A nurse', 'For once, my pay is getting ahead of prices.', `Real wages +${i.realWageGrowth.toFixed(1)}% over the year`);
  }
  if (Number.isFinite(i.gdpGrowth) && i.gdpGrowth < 0) add(-i.gdpGrowth + 0.5, 'A small-business owner', 'Foot traffic has dried up. People are holding on to their money.', `Real GDP ${i.gdpGrowth.toFixed(1)}% over the year`);
  if (active.has('drought')) add(1.6, 'A wheatbelt farmer', 'Another dry season. We’re hand-feeding stock and watching the dam.', 'A severe drought is under way');
  if (active.has('bushfires') || active.has('floods') || active.has('cyclone')) add(1.5, 'A regional resident', 'The clean-up will take months, and insurance is another fight.', 'A natural disaster is under way');
  if (Number.isFinite(i.mortgageStress) && i.mortgageStress > 22) add((i.mortgageStress - 18) / 6, 'A first-home buyer', 'We bought at the top. Every rate rise lands straight on our budget.', `${i.mortgageStress.toFixed(0)}% of mortgage holders in stress`);
  if (!out.length) add(0.1, 'A commuter', 'Things feel fairly normal at the moment. Not great, not terrible.', `Economy: ${(i.condition || '').toLowerCase()}`);
  return out.sort((a, b) => b.salience - a.salience).slice(0, max);
}

/** The two advisers with the strongest view, and what they recommend. */
export function topAdvice(sim, n = 2) {
  let brief;
  try { brief = adviserBriefing(sim); } catch { return []; }
  const list = (brief?.advisers || []).filter((a) => a.recommendation);
  const strength = (a) => Math.abs(a.stance?.fiscal || 0) + Math.abs(a.stance?.monetary || 0);
  return list.sort((a, b) => strength(b) - strength(a)).slice(0, n);
}

const section = (key, title, ico, open, ...body) => h('details', { class: 'sr-sec sr-' + key, open: open || null },
  h('summary', null, icon(ico, 16), h('span', null, title)), h('div', { class: 'sr-body' }, body));

export function situationRoom(cx, { tray, extra }) {
  const { sim } = cx;
  let rep = { alerts: [] };
  try { rep = sitrep(sim); } catch (e) { console.error(e); }
  const news = [...sim.news].reverse().slice(0, 5);
  const advice = topAdvice(sim);
  const voices = citizenVoices(sim);
  const trunc = (s, n = 150) => (s && s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);
  return [
    tray,
    extra,
    section('news', 'Current developments', 'news', true,
      news.length ? h('ol', { class: 'sr-news' }, news.map((n) => h('li', { class: n.major ? 'major' : '' },
        h('span', { class: 'sr-date' }, sim.dateLabel(n.t)), h('strong', null, n.headline || n.title)))) : h('p', { class: 'muted small' }, 'Quiet so far. Developments appear here as the quarters pass.'),
      h('button', { class: 'sr-link', type: 'button', onClick: () => cx.go('overview') }, 'Full intelligence briefing ›')),
    rep.alerts.length ? section('risk', 'Significant risks', 'risk', true,
      h('ul', { class: 'sr-risks' }, rep.alerts.map(([k, t]) => h('li', { class: 'al-' + k }, h('span', { class: 'sr-gem', 'aria-hidden': 'true' }), t)))) : null,
    advice.length ? section('advice', 'Adviser recommendations', 'advisers', true,
      advice.map((a) => h('article', { class: 'sr-adv' }, h('header', null, h('strong', null, a.name), h('span', null, a.school)), h('p', null, trunc(a.recommendation)))),
      h('button', { class: 'sr-link', type: 'button', onClick: () => cx.go('advisers') }, 'Convene the council ›')) : null,
    section('voices', 'Citizen reactions', 'citizen', false,
      voices.map((v) => h('figure', { class: 'sr-voice' }, h('blockquote', null, v.line), h('figcaption', null, h('span', null, v.who), h('small', null, v.basis)))),
      h('p', { class: 'sr-note' }, 'Illustrative, fictional voices generated from simulated conditions. Not survey data.')),
  ];
}
