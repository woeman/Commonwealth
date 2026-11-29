// Foundations lesson readiness under file:// (build first: node tools/build.mjs)
//   node tools/e2e/foundations-lab.cjs     SHOTS=dir saves screenshots
// 1. A lecturer-style activity with laboratory conditions: moving "Export demand" stages a change,
//    shows a projection, the AD–AS diagram and the export-collapse story, and after advancing records
//    the outcome as a hypothetical condition (no prediction round about institutions).
// 2. The fiscal and monetary panels explain tool, channel and timing.
// 1b. The export-boom and confidence stories play for their laboratory conditions (phone).
// 3. Mission 6 (housing switched on): a cash-rate cut offers the housing-channel story.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = (process.env.SHOTS || '/tmp/claude-0/shots-foundations') + '/';
const DIST = 'file://' + (process.env.DIST || path.resolve(__dirname, '../../dist/commonwealth.html'));
fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) failures++; };

(async () => {
  const { Simulation } = await import(path.resolve(__dirname, '../../src/engine/sim.js'));
  const mission = {
    id: 'lab-activity', custom: true, kicker: 'Activity', title: 'Laboratory: an export shock', subtitle: 'Hypothetical conditions',
    briefing: { plain: 'Move a laboratory condition, watch the projection, then advance.', university: 'Comparative statics with hypothetical conditions.' },
    scenario: { id: 'lab-activity', title: 'Laboratory', profile: 'foundations', seed: 41, lags: 'none', init: { growth: 2.4, inflation: 2.6, unemployment: 4.4, cash: 3.6, confHalfLife: 6 }, scripted: [], randomEvents: false, noise: 0 },
    instruments: ['spending', 'tax', 'cash'], controls: 'buttons', diagrams: ['adas'], lab: { only: ['confC', 'confB', 'exports', 'costs', 'productivity'] },
    duration: 8, predictions: true, objectives: [], hints: [],
  };
  const sim = new Simulation({ profile: 'foundations', ...mission.scenario });
  const auto = { kind: 'foundations', missionId: mission.id, mission, save: sim.serialize(), predictionLog: [], explanations: [] };

  const b = await chromium.launch();
  const open = async (viewport, init) => {
    const ctx = await b.newContext({ viewport });
    const p = await ctx.newPage();
    p.errs = [];
    p.on('pageerror', (e) => p.errs.push(e.message));
    p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text()));
    if (init) await p.addInitScript(init.fn, init.arg);
    await p.goto(DIST); await p.waitForSelector('.menu-card');
    return p;
  };

  // ---- 1. laboratory activity
  for (const [label, viewport] of [['desktop', { width: 1440, height: 1000 }], ['phone', { width: 390, height: 844 }]]) {
    const p = await open(viewport, { fn: (a) => localStorage.setItem('cw.autosave', JSON.stringify(a)), arg: auto });
    await p.click('.mc-foundations');
    await p.click('.callout .btn.primary');                         // Resume the activity
    await p.waitForSelector('.lab-panel');
    const close = await p.$('.modal button.primary'); if (close) await close.click();
    await p.waitForTimeout(200);
    check((await p.textContent('.f-staged')).includes('No policy changes staged'), `${label}: nothing staged at the start`);
    const slider = p.locator('.lab-panel input[aria-label^="Export demand"]');
    await slider.evaluate((el) => { el.value = '-0.05'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(400);
    const staged = await p.textContent('.f-staged');
    check(/export demand 0% → −5% \(hypothetical condition\)/.test(staged), `${label}: the laboratory change is staged: "${staged.trim().slice(0, 90)}"`);
    const outcome = await p.textContent('.fd-outcome-body');
    check(/Projection/.test(outcome) && /Real GDP/.test(outcome), `${label}: a projection appears before advancing`);
    const title = await p.textContent('.story .story-title').catch(() => '');
    check(/Collapse in export demand/.test(title), `${label}: the export-collapse story plays (${title})`);
    check(!(await p.$('.story-empty')), `${label}: the story is not empty`);
    const modelText = await p.textContent('.story .story-caption');
    check(/What the model projects/.test(modelText), `${label}: the story caption uses the model's projection`);
    await p.locator('.story').scrollIntoViewIfNeeded();
    await p.screenshot({ path: OUT + `lab-story-${label}.png`, fullPage: false });
    // advance: no prediction modal about institutions for a hypothetical condition
    await p.click('.f-time .btn.primary.big');
    await p.waitForTimeout(700);
    const predicting = await p.$('.predict');
    check(!predicting, `${label}: no institution prediction round for a hypothetical condition`);
    for (let i = 0; i < 4; i++) { const m = await p.$('.overlay .btn.primary, .modal .btn.primary'); if (!m) break; await m.click().catch(() => {}); await p.waitForTimeout(200); }
    const after = await p.textContent('.fd-outcome-body');
    check(/hypothetical condition you set took effect/.test(after), `${label}: the outcome is recorded as a hypothetical condition`);
    check(/Effect of the hypothetical condition/.test(after), `${label}: the outcome shows the condition's effect`);
    // 2. the how-it-works guides
    const how = await p.$$eval('.fd-how', (els) => els.map((e) => e.textContent));
    check(how.length === 2 && /Works through/.test(how[0]) && /Timing/.test(how[1]) && /full effect arrives in the first quarter/.test(how[1]), `${label}: fiscal and monetary guides name tool, channel and timing for this activity's lags`);
    check(p.errs.length === 0, `${label}: no page errors` + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
    if (label === 'phone') {
      await p.click('.fd-instrument.rba .fd-how summary').catch(() => {});
      await p.locator('.fd-instrument.rba').scrollIntoViewIfNeeded();
      await p.screenshot({ path: OUT + 'guide-phone.png' });
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(overflow <= 1, `phone: no horizontal scroll (${overflow} px)`);
    }
    await p.context().close();
  }

  // ---- 1b. export boom and confidence stories (phone)
  {
    const p = await open({ width: 390, height: 844 }, { fn: (a) => localStorage.setItem('cw.autosave', JSON.stringify(a)), arg: auto });
    await p.click('.mc-foundations');
    await p.click('.callout .btn.primary');
    await p.waitForSelector('.lab-panel');
    const close = await p.$('.modal button.primary'); if (close) await close.click();
    const set = (label, v) => p.locator(`.lab-panel input[aria-label^="${label}"]`).evaluate((el, x) => { el.value = String(x); el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    for (const [label, v, title] of [['Export demand', 0.05, 'Boom in export demand'], ['Household confidence', -0.03, 'Fall in household confidence'], ['Household confidence', 0.03, 'Rise in household confidence'], ['Business confidence', -0.05, 'Fall in business confidence'], ['Business confidence', 0.05, 'Rise in business confidence']]) {
      await set('Export demand', 0); await set('Household confidence', 0); await set('Business confidence', 0);
      await set(label, v);
      await p.waitForTimeout(400);
      const t = await p.textContent('.story .story-title').catch(() => '');
      check(t.includes(title), `phone: ${label} ${v > 0 ? '+' : ''}${v * 100}% plays "${title}" (${t})`);
      const clipped = await p.evaluate(() => {
        const o = document.querySelector('.story .story-overlay')?.getBoundingClientRect();
        return o ? [...document.querySelectorAll('.story .story-label')].filter((l) => { const r = l.getBoundingClientRect(); return r.left < o.left - 1 || r.right > o.right + 1; }).length : 0;
      });
      check(clipped === 0, `phone: no story label cut off at the edge (${clipped})`);
      if (/household confidence/i.test(title) && v < 0) { await p.locator('.story').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + 'confidence-story-phone.png' }); }
    }
    check(p.errs.length === 0, 'stories: no page errors' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
    await p.context().close();
  }

  // ---- 3. Mission 6: housing channel
  {
    const p = await open({ width: 1440, height: 1000 }, { fn: () => localStorage.setItem('cw.settings.v1', JSON.stringify({ predictions: false })) });
    await p.click('.mc-foundations');
    await p.waitForSelector('.mission-chip');
    const chips = await p.$$('.mission-chip:not(.lesson)');
    let found = false;
    for (const c of chips) { if (/Housing Boom/.test(await c.textContent())) { await c.click(); found = true; break; } }
    check(found, 'Mission 6 is in the campaign');
    await p.click('.modal button.primary').catch(() => {});
    await p.waitForTimeout(300);
    const s = p.locator('.fd-instrument.rba input[type=range]');
    await s.evaluate((el) => { el.value = String(+el.value - 0.5); el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(400);
    const tabs = await p.$$eval('.story .story-chain', (b) => b.length);
    const titles = [];
    for (let i = 0; i < Math.max(1, tabs); i++) {
      if (tabs) await p.click(`.story .story-chain >> nth=${i}`);
      titles.push(await p.textContent('.story .story-title'));
    }
    check(titles.some((t) => /housing channel/i.test(t)), `Mission 6 rate cut offers the housing channel (${titles.join(' / ')})`);
    check(p.errs.length === 0, 'Mission 6: no page errors' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
  }
  await b.close();
  console.log(failures ? `\n${failures} FAILED` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
