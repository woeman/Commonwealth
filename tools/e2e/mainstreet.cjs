// Main Street (Foundations missions as a town game): play every quarter of each playable mission on
// desktop and phone, check for page errors and horizontal scroll, and save screenshots (SHOTS=dir).
// MISSIONS=m2,m3 limits the run.
const { chromium } = require('playwright');
const path = require('path');
const OUT = (process.env.SHOTS || require('os').tmpdir()) + '/';
const FILE = 'file://' + path.resolve(__dirname, '../../dist/commonwealth.html');
// one entry per quarter; an array is a two-handed quarter (Reserve Bank card, Treasury card)
const PLANS = {
  m1a: ['bigBuild', 'boost', 'hold', 'hold', 'hold', 'hold', 'hold', 'hold'],
  m2: ['hike', 'hike', 'hike', 'hold', 'hold', 'hold', 'hold', 'hold'],
  m3: [['bigHike', 'works'], ['hike', 'works'], ['rbaHold', 'capacity'], ['rbaHold', 'tHold'], ['cut', 'windBack'], ['cut', 'windBack'], ['rbaHold', 'tHold'], ['rbaHold', 'tHold'], ['rbaHold', 'tHold'], ['rbaHold', 'tHold']],
};
const ONLY = (process.env.MISSIONS || 'm1a,m2,m3').split(',');

async function run(b, mission, name, viewport, opts = {}) {
  const plan = PLANS[mission];
  const tag = `${mission}-${name}`;
  const p = await b.newPage({ viewport, deviceScaleFactor: opts.dsf || 1 });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(FILE);
  await p.evaluate(() => localStorage.clear());
  await p.evaluate(() => { location.hash = 'campaign'; });
  await p.waitForSelector('.ms-promo');
  if (opts.shots && mission === 'm1a') await p.screenshot({ path: OUT + name + '-campaign.png', fullPage: !!opts.full });
  await p.click(`.ms-promo-item[data-mission="${mission}"]`);
  await p.waitForSelector('.ms-canvas');
  await p.waitForTimeout(300);
  if (opts.shots) await p.screenshot({ path: OUT + tag + '-intro.png', fullPage: !!opts.full });
  await p.click('.ms-panel .btn.primary');
  const hscroll = async () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  let hs = await hscroll();
  for (let q = 0; q < plan.length; q++) {
    const ids = [].concat(plan[q]);
    if (q === 0 && opts.shots) await p.screenshot({ path: OUT + tag + '-choose.png', fullPage: !!opts.full });
    for (const id of ids) {
      const el = await p.$(`.ms-card[data-card="${id}"]`);
      if (!el) throw new Error(`${tag} q${q + 1}: card ${id} not on offer (${await p.$$eval('.ms-card', (e) => e.map((x) => x.dataset.card).join(','))})`);
      await el.click();
    }
    if (q === 0 && opts.shots) { await p.waitForTimeout(300); await p.screenshot({ path: OUT + tag + '-call.png', fullPage: !!opts.full }); }
    await p.click('.ms-call-opts .btn >> nth=0');
    await p.waitForSelector('.ms-verdict, .ms-impact', { timeout: 5000 });
    await p.waitForTimeout(q < 2 ? 900 : 100);
    if (q < 2 && opts.shots) await p.screenshot({ path: OUT + `${tag}-reveal-q${q + 1}.png`, fullPage: !!opts.full });
    hs = hs || await hscroll();
    if (q === 1 && opts.shots) {
      await p.click('.ms-panel .btn.ghost');
      await p.waitForSelector('.modal svg.adas');
      await p.waitForTimeout(400);
      await p.screenshot({ path: OUT + tag + '-economics.png' });
      await p.keyboard.press('Escape');
    }
    await p.click('.ms-panel .btn.primary');
    await p.waitForTimeout(150);
  }
  await p.waitForSelector('.ms-stars');
  await p.waitForTimeout(900);
  const stars = await p.$$eval('.ms-stars .on', (e) => e.length);
  const score = await p.$eval('.ms-stat .v', (e) => e.textContent);
  if (opts.shots) await p.screenshot({ path: OUT + tag + '-finale.png', fullPage: !!opts.full });
  await p.click('.ms-panel .btn.primary');
  await p.waitForTimeout(400);
  const report = await p.evaluate(() => document.getElementById('app').className);
  console.log(tag, JSON.stringify({ stars, score, hscroll: hs, report, errors: errs }));
  await p.close();
  return errs.length === 0 && !hs && /report/.test(report) && stars === 3;
}

(async () => {
  const b = await chromium.launch();
  const shots = !!process.env.SHOTS;
  let ok = true;
  for (const m of ONLY) {
    ok = (await run(b, m, 'desktop', { width: 1366, height: 860 }, { shots })) && ok;
    ok = (await run(b, m, 'phone', { width: 390, height: 844 }, { shots, full: true, dsf: shots ? 2 : 1 })) && ok;
  }
  await b.close();
  if (!ok) { console.error('FAIL'); process.exit(1); }
  console.log('PASS');
})();
