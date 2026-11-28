// Main Street (Foundations Mission 1a as a game): play all eight quarters on desktop and phone,
// check for page errors and horizontal scroll, and save screenshots (SHOTS=dir).
const { chromium } = require('playwright');
const path = require('path');
const OUT = (process.env.SHOTS || require('os').tmpdir()) + '/';
const FILE = 'file://' + path.resolve(__dirname, '../../dist/commonwealth.html');
const PLAN = ['bigBuild', 'boost', 'hold', 'hold', 'hold', 'hold', 'hold', 'hold'];
const TITLES = { bigBuild: 'Build the regional rail link', boost: 'Fix the schools and roads', hold: 'Hold steady' };

async function run(b, name, viewport, opts = {}) {
  const p = await b.newPage({ viewport, deviceScaleFactor: opts.dsf || 1 });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(FILE);
  await p.evaluate(() => localStorage.clear());
  await p.evaluate(() => { location.hash = 'campaign'; });
  await p.waitForSelector('.ms-promo');
  if (opts.shots) await p.screenshot({ path: OUT + name + '-campaign.png' });
  await p.click('.ms-promo .btn');
  await p.waitForSelector('.ms-canvas');
  await p.waitForTimeout(300);
  if (opts.shots) await p.screenshot({ path: OUT + name + '-intro.png', fullPage: !!opts.full });
  await p.click('.ms-panel .btn.primary');
  const hscroll = async () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  let hs = await hscroll();
  for (let q = 0; q < 8; q++) {
    const cards = await p.$$eval('.ms-card strong', (els) => els.map((e) => e.textContent));
    const idx = Math.max(0, cards.indexOf(TITLES[PLAN[q]]));
    if (q === 0 && opts.shots) await p.screenshot({ path: OUT + name + '-choose.png', fullPage: !!opts.full });
    await (await p.$$('.ms-card'))[idx].click();
    if (q === 0 && opts.shots) { await p.waitForTimeout(300); await p.screenshot({ path: OUT + name + '-call.png', fullPage: !!opts.full }); }
    await p.click('.ms-call-opts .btn >> nth=0');
    await p.waitForSelector('.ms-verdict, .ms-impact', { timeout: 5000 });
    await p.waitForTimeout(q < 2 ? 900 : 100);
    if (q < 2 && opts.shots) await p.screenshot({ path: OUT + `${name}-reveal-q${q + 1}.png`, fullPage: !!opts.full });
    hs = hs || await hscroll();
    if (q === 1 && opts.shots) {
      await p.click('.ms-panel .btn.ghost');
      await p.waitForSelector('.modal svg.adas');
      await p.waitForTimeout(400);
      await p.screenshot({ path: OUT + name + '-economics.png' });
      await p.keyboard.press('Escape');
    }
    await p.click('.ms-panel .btn.primary');
    await p.waitForTimeout(150);
  }
  await p.waitForSelector('.ms-stars');
  await p.waitForTimeout(900);
  const stars = await p.$$eval('.ms-stars .on', (e) => e.length);
  const score = await p.$eval('.ms-stat .v', (e) => e.textContent);
  if (opts.shots) await p.screenshot({ path: OUT + name + '-finale.png', fullPage: !!opts.full });
  await p.click('.ms-panel .btn.primary');
  await p.waitForTimeout(400);
  const report = await p.evaluate(() => document.getElementById('app').className);
  console.log(name, JSON.stringify({ stars, score, hscroll: hs, report, errors: errs }));
  await p.close();
  return errs.length === 0 && !hs && /report/.test(report);
}

(async () => {
  const b = await chromium.launch();
  const shots = !!process.env.SHOTS;
  const ok1 = await run(b, 'desktop', { width: 1366, height: 860 }, { shots });
  const ok2 = await run(b, 'phone', { width: 390, height: 844 }, { shots, full: true, dsf: shots ? 2 : 1 });
  await b.close();
  if (!(ok1 && ok2)) { console.error('FAIL'); process.exit(1); }
  console.log('PASS');
})();
