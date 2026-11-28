// Quick visual smoke run (development aid): node tools/smoke.cjs <outdir>
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = (process.argv[2] || '/tmp') + '/';
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await p.goto('file://' + path.resolve(__dirname, '../dist/commonwealth.html'));
  await p.waitForTimeout(1500);
  await p.screenshot({ path: out + 'menu.png' });
  await p.click('.mc-foundations');
  await p.waitForTimeout(500);
  await p.screenshot({ path: out + 'campaign.png', fullPage: true });
  console.log('chips', (await p.$$('.mission-chip')).length);
  await p.click('.mission-chip:not(.lesson)');
  await p.waitForTimeout(600);
  await p.screenshot({ path: out + 'briefing.png' });
  await p.click('.modal button.primary');
  await p.waitForTimeout(400);
  await p.screenshot({ path: out + 'game.png', fullPage: true });
  for (let k = 0; k < 2; k++) { const up = await p.$('.fiscal:not(.locked) .btn.dir.up') || await p.$('.rba .btn.dir.down'); if (up) await up.click(); }
  await p.waitForTimeout(1600);
  await p.screenshot({ path: out + 'staged.png', fullPage: true });
  await p.click('text=Advance one quarter');
  await p.waitForTimeout(500);
  await p.screenshot({ path: out + 'predict.png' });
  for (let i = 0; i < 10; i++) { const o = await p.$('.modal .btn.opt'); if (!o) break; await o.click(); await p.waitForTimeout(100); }
  await p.screenshot({ path: out + 'predres.png' });
  const go = await p.$('.modal button.primary'); if (go) await go.click();
  await p.waitForTimeout(5000);
  await p.screenshot({ path: out + 'chain.png' });
  const c = await p.$('.modal button.primary'); if (c) await c.click();
  await p.waitForTimeout(1600);
  await p.screenshot({ path: out + 'after.png', fullPage: true });
  console.log('ERRORS', JSON.stringify(errs, null, 1));
  await b.close();
})();
