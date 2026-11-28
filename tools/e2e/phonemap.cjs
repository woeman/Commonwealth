// Phone tour of the living map (nation department): portrait and landscape, tap, pinch, tooltips.
// Usage: NODE_PATH=/opt/node-tools/node_modules SHOTS=dir node tools/e2e/phonemap.cjs
const { chromium, devices } = require('playwright');
const path = require('path');
const OUT = (process.env.SHOTS || require('os').tmpdir()) + '/';
const URL = process.env.URL || 'file://' + path.resolve(__dirname, '../../dist/commonwealth.html');
const DEVS = (process.env.DEVICES || 'Galaxy S8,iPhone 14,iPhone 14 Pro Max,iPhone 14 landscape').split(',');
(async () => {
  const b = await chromium.launch();
  let fail = 0;
  for (const DEV of DEVS) {
    const ctx = await b.newContext({ ...devices[DEV] });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const tag = DEV.replace(/\W+/g, '-');
    const shot = async (n) => {
      const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      if (w[0] > w[1] + 1) { console.log(tag, n, 'HSCROLL', w); fail++; }
      await p.screenshot({ path: OUT + tag + '-' + n + '.png' });
    };
    const closeModals = async () => { for (let i = 0; i < 5; i++) { const x = await p.$('.overlay .icon-btn'); if (!x) break; await x.click(); await p.waitForTimeout(80); } };
    await p.goto(URL); await p.waitForTimeout(600);
    await p.click('.mc-policymaker'); await p.waitForTimeout(300);
    await p.click('[data-test="start-game"]'); await p.waitForTimeout(900); await closeModals();
    await p.click('[data-dept="nation"]').catch(() => {}); await p.waitForTimeout(900);
    // landscape phones: the person scrolls the top bar away to give the map the screen
    await p.evaluate(() => { const r = document.querySelector('.lm').getBoundingClientRect(); if (r.bottom > innerHeight - 60) scrollBy(0, r.top); });
    await p.waitForTimeout(200);
    await shot('map');
    const vp = await p.$('.lm-viewport');
    let box = vp && await vp.boundingBox();
    console.log(tag, 'viewport', box && [Math.round(box.width), Math.round(box.height)]);
    // pin sizes and overlaps
    const pins = await p.$$eval('.lm-pin', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.id, Math.round(r.width), Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2), getComputedStyle(e).display]; }));
    const vis = pins.filter((x) => x[4] !== 'none');
    console.log(tag, 'pins', vis.length, 'size', vis[0]?.[1]);
    let close = 0; for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) if (Math.hypot(vis[i][2] - vis[j][2], vis[i][3] - vis[j][3]) < 40) close++;
    console.log(tag, 'pin pairs closer than 40px', close);
    // tap a pin
    const pin = await p.$('.lm-pin[data-id="cbd"]');
    // tap where the medallion is drawn, as a finger would (neighbouring hit areas may overlap it)
    if (pin) { const r = await pin.boundingBox(); await p.touchscreen.tap(r.x + r.width / 2 + 3, r.y + r.height / 2 + 2); await p.waitForTimeout(500); }
    const cardOpen = await p.$eval('.lm-card', (c) => !c.hidden).catch(() => false);
    const tipOpen = await p.$eval('.lm-tip', (c) => !c.hidden).catch(() => false);
    const cardId = await p.$eval('.lm-pin-open', (x) => x.dataset.id).catch(() => null);
    console.log(tag, 'after tap card', cardOpen, cardId, 'tip', tipOpen);
    if (!cardOpen || cardId !== 'cbd') fail++;
    await shot('card');
    if (cardOpen) { const r = await p.$eval('.lm-card', (c) => { const b = c.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom, innerWidth, innerHeight].map(Math.round); }); console.log(tag, 'card rect', r); }
    await p.$eval('.lm-card-close', (x) => x.click()).catch(() => {}); await p.waitForTimeout(500);
    // options panel
    await p.tap('[data-test="lm-opts"]').catch((e) => console.log(tag, 'no options button', e.message.split('\n')[0]));
    await p.waitForTimeout(250); await shot('options');
    await p.tap('[data-test="lm-opts"]').catch(() => {}); await p.waitForTimeout(200);
    // pinch via CDP touch events
    const cdp = await ctx.newCDPSession(p);
    box = vp && await vp.boundingBox();
    if (box) {
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      const z0 = await p.evaluate(() => getComputedStyle(document.querySelector('.lm')).getPropertyValue('--lm-s'));
      const tp = (d) => [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(30) });
      for (let d = 34; d <= 110; d += 4) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(d) }); await p.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.waitForTimeout(500);
      const z1 = await p.evaluate(() => getComputedStyle(document.querySelector('.lm')).getPropertyValue('--lm-s'));
      console.log(tag, 'pinch scale', z0, '->', z1, +z1 > +z0 * 1.5 ? 'ok' : 'NO PINCH');
      if (!(+z1 > +z0 * 1.5)) fail++;
      await shot('pinched');
      // one-finger drag
      const before = await p.$eval('.lm-world', (w) => w.style.transform);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 3 }] });
      for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - i * 8, y: cy - i * 3, id: 3 }] }); await p.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.waitForTimeout(400);
      const after = await p.$eval('.lm-world', (w) => w.style.transform);
      console.log(tag, 'drag moved', before !== after);
      const pageY = await p.evaluate(() => scrollY);
      console.log(tag, 'page scrollY after gestures', pageY);
    }
    console.log(tag, 'ERRORS', JSON.stringify(errs));
    if (errs.length) fail++;
    await ctx.close();
  }
  await b.close();
  console.log(fail ? 'FAIL ' + fail : 'PASS');
  process.exit(fail ? 1 : 0);
})();
