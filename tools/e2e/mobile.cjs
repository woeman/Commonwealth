// Phone-width check of Foundations: no horizontal scroll, screenshot for review.
const { chromium } = require('playwright');
const path = require('path');
const OUT = (process.env.SHOTS || require('os').tmpdir()) + '/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../../dist/commonwealth.html'));
  await p.waitForTimeout(500);
  const sw = async (tag) => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); console.log(tag, w[0] > w[1] + 1 ? 'HSCROLL ' + w : 'ok'); };
  await sw('menu');
  await p.click('.mc-foundations'); await sw('campaign');
  await p.click('.mission-chip:not(.lesson)'); if (await p.$('.ms-top')) await p.click('.ms-top >> text=Classic view'); await p.click('.modal button.primary');
  await p.waitForTimeout(300); await sw('game');
  await p.screenshot({ path: OUT + 'mobile-game.png', fullPage: false });
  console.log('ERRORS', JSON.stringify(errs));
  await b.close();
})();
