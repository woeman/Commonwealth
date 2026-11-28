// Phone/tablet tour for the installable app: menu, Foundations, Policymaker. Reports horizontal scroll.
const { chromium, devices } = require('playwright');
const path = require('path');
const OUT = (process.env.SHOTS || require('os').tmpdir()) + '/';
const URL = process.env.URL || 'file://' + path.resolve(__dirname, '../../dist/commonwealth.html');
const DEV = process.env.DEVICE || 'iPhone 14';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices[DEV] });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const tag = DEV.replace(/\W+/g, '-');
  const shot = async (n) => {
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    console.log(n, w[0] > w[1] + 1 ? 'HSCROLL ' + w : 'ok');
    await p.screenshot({ path: OUT + tag + '-' + n + '.png' });
  };
  const closeModals = async () => { for (let i = 0; i < 5; i++) { const x = await p.$('.overlay .icon-btn'); if (!x) break; await x.click(); await p.waitForTimeout(80); } };
  await p.goto(URL); await p.waitForTimeout(800); await shot('menu');
  await p.click('.mc-foundations'); await p.waitForTimeout(300); await shot('campaign');
  await p.click('.mission-chip:not(.lesson)'); if (await p.$('.ms-top')) await p.click('.ms-top >> text=Classic view'); await p.click('.modal button.primary'); await p.waitForTimeout(500);
  await shot('foundations');
  await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(200); await shot('foundations-scroll');
  await p.goto(URL); await p.waitForTimeout(600);
  await p.click('.mc-policymaker'); await p.waitForTimeout(300); await shot('setup');
  await p.click('[data-test="start-game"]'); await p.waitForTimeout(900); await closeModals(); await shot('command');
  await p.click('[data-dept="treasury"]').catch((e) => console.log('no treasury', e.message.split('\n')[0])); await p.waitForTimeout(400); await shot('treasury');
  await p.click('.cx-botbtn').catch(() => {}); await p.waitForTimeout(300); await shot('sheet');
  await p.mouse.click(200, 60); await p.waitForTimeout(300);
  await p.click('[data-test="advance-quarter"]').catch((e) => console.log('no advance', e.message.split('\n')[0])); await p.waitForTimeout(500); await closeModals(); await shot('after-quarter');
  console.log('ERRORS', JSON.stringify(errs));
  await b.close();
})();
