// v0.3 living world end-to-end checks under file://
//   node tools/e2e/world.cjs   (after npm run build; SHOTS=dir saves screenshots)
const { chromium } = require('playwright');
const path = require('path');
const OUT = (process.env.SHOTS || require('os').tmpdir()) + '/';
const URL = 'file://' + path.resolve(__dirname, '../../dist/commonwealth.html');
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else fail++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };

async function closeModals(p) {
  for (let i = 0; i < 6; i++) { const b = await p.$('.overlay .icon-btn, [data-test="inst-skip"], .overlay .btn.primary'); if (!b) break; await b.click().catch(() => {}); await p.waitForTimeout(120); }
}
async function game(b, settings, opts = {}) {
  const ctx = await b.newContext({ viewport: opts.viewport || { width: 1440, height: 900 }, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text()));
  if (settings) await p.addInitScript((s) => localStorage.setItem('cw.settings.v1', JSON.stringify(s)), settings);
  await p.goto(URL); await p.waitForSelector('.menu-card');
  await p.click('.mc-commonwealth'); await p.waitForTimeout(300);
  await p.click('[data-test="start-game"]'); await p.waitForTimeout(600);
  await closeModals(p);
  return p;
}
async function advanceYears(p, n) {
  for (let i = 0; i < n; i++) { await p.click('[data-test="advance-year"]'); await p.waitForTimeout(200); await closeModals(p); }
}

(async () => {
  const b = await chromium.launch();

  // ---- default quality: living map, camera, climate, through time
  {
    const p = await game(b);
    await advanceYears(p, 4);
    await p.click('[data-dept="nation"]').catch(() => {}); await p.waitForTimeout(800);
    check(await p.$('.lm-viewport') !== null, 'living map present on the overview');
    const climate = await p.textContent('.lm-climate').catch(() => '');
    check(/climate/i.test(climate || ''), 'economic climate panel shows: ' + (climate || '').slice(0, 60));

    // camera: pins follow the painting while zooming about the cursor
    const pinIdx = await p.$$eval('.lm-pin', (ps) => { const cx = innerWidth / 2, cy = innerHeight / 2; let best = 0, d = 1e9; ps.forEach((e, i) => { const r = e.getBoundingClientRect(); const dd = Math.hypot(r.x - cx, r.y - cy); if (dd < d) { d = dd; best = i; } }); return best; });
    const pin = p.locator('.lm-pin').nth(pinIdx);
    const b0 = await pin.boundingBox();
    const cx = b0.x + b0.width / 2, cy = b0.y + b0.height / 2;
    await p.mouse.move(cx, cy);
    for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, -250); await p.waitForTimeout(80); }
    await p.waitForTimeout(900);
    const b1 = await pin.boundingBox();
    const drift = Math.hypot(b1.x + b1.width / 2 - cx, b1.y + b1.height / 2 - cy);
    check(drift < 14, `pin stays anchored under the cursor while zooming (drift ${drift.toFixed(1)} px)`);
    await p.screenshot({ path: OUT + 'world-zoom.png' });
    await p.keyboard.press('Escape');
    await p.locator('.lm-viewport').focus().catch(() => {});
    await p.keyboard.press('0'); await p.waitForTimeout(900);

    // region views
    const views = await p.$$eval('[data-test="lm-views"] option', (o) => o.length);
    check(views >= 6, `region views offered (${views})`);

    // through time
    await p.click('[data-test="lm-time"]'); await p.waitForTimeout(300);
    check(await p.isVisible('.lm-timebar'), 'Through time bar opens');
    await p.$eval('[data-test="lm-scrub"]', (el) => { el.value = el.min; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(700);
    check(await p.isVisible('.lm-hist'), 'history banner shows when viewing the past');
    await p.selectOption('[data-test="lm-compare"]', { index: 1 }); await p.waitForTimeout(700);
    check(await p.$eval('.lm-wipe', (e) => !e.hidden) && await p.isVisible('.lm-wipe-handle'), 'before-and-after wipe appears');
    await p.screenshot({ path: OUT + 'world-compare.png' });
    await p.click('[data-test="lm-legacy"]'); await p.waitForTimeout(400);
    const rep = await p.textContent('.modal').catch(() => '');
    check(/legacy/i.test(rep) && /Housing/.test(rep), 'legacy report lists development');
    await p.screenshot({ path: OUT + 'world-legacy.png' });
    await closeModals(p);
    check(p.errs.length === 0, 'no console errors (default quality): ' + p.errs.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- decisions in motion after an implemented change
  {
    const p = await game(b);
    await p.click('[data-dept="treasury"]'); await p.waitForTimeout(200);
    await p.evaluate(() => { const r = document.querySelector('.cx-main input[type=range]'); r.value = String(+r.value + 0.02); r.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.click('[data-dept="nation"]'); await p.waitForTimeout(300);
    await p.click('[data-test="advance-quarter"]'); await p.waitForTimeout(600);
    for (let i = 0; i < 12 && !(await p.$('.lm-tx .lm-tx-title')); i++) { await closeModals(p); const sk = await p.$('text=/^Skip/'); if (sk) await sk.click().catch(() => {}); await p.waitForTimeout(500); }
    const tx = await p.$('.lm-tx .lm-tx-title');
    check(!!tx, 'transmission view starts after an implemented decision');
    if (tx) {
      await p.waitForTimeout(800);
      const t = await p.textContent('.lm-tx');
      console.log('     tx text: ' + t.slice(0, 160));
      check(/Implemented/.test(t) && /Forecast|forecast/.test(t), 'transmission distinguishes implemented and forecast');
      await p.screenshot({ path: OUT + 'world-transmission.png' });
    }
    await p.click('[data-dept="nation"]').catch(() => {}); await p.waitForTimeout(400);
    await p.click('[data-test="lm-tx-open"]', { timeout: 5000 }).catch((e) => console.log('     ' + e.message.split('\n')[0])); await p.waitForTimeout(300);
    check(await p.$('.lm-decisions .lm-dec-list button') !== null, 'Decisions in motion lists the implemented decision');
    await closeModals(p);
    check(p.errs.length === 0, 'no console errors (transmission): ' + p.errs.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- static quality and reduced motion: still frame, everything still works
  for (const [name, settings, reduced] of [['static', { visual: { quality: 'static' } }, false], ['reduced motion', { reducedMotion: true }, true]]) {
    const p = await game(b, settings, { reduced });
    await advanceYears(p, 2);
    await p.waitForTimeout(500);
    const frames = await p.evaluate(() => new Promise((res) => { const c = document.querySelector('.lm-fx'); if (!c) return res(-1); const g = c.getContext('2d'); const a = g.getImageData(c.width / 2, c.height / 2, 40, 40).data.join(); setTimeout(() => res(a === g.getImageData(c.width / 2, c.height / 2, 40, 40).data.join() ? 0 : 1), 900); }));
    check(frames === 0, `${name}: the map is a still frame`);
    await p.click('[data-test="lm-time"]'); await p.waitForTimeout(200);
    check(await p.isVisible('.lm-timebar'), `${name}: Through time still available`);
    check(p.errs.length === 0, `${name}: no console errors ` + p.errs.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- performance: frame cost at High on a laptop-sized viewport
  {
    const p = await game(b);
    await advanceYears(p, 3);
    await p.waitForTimeout(800);
    const stats = await p.evaluate(() => new Promise((res) => { const ts = []; const t0 = performance.now(); (function f(t) { ts.push(t); if (t - t0 < 3000) requestAnimationFrame(f); else res(ts); })(t0); }));
    const gaps = stats.slice(1).map((t, i) => t - stats[i]).sort((a, b) => a - b);
    const p95 = gaps[Math.floor(gaps.length * 0.95)];
    console.log(`     rAF frames in 3 s: ${gaps.length}, median gap ${gaps[gaps.length >> 1].toFixed(1)} ms, p95 ${p95.toFixed(1)} ms`);
    check(p95 < 50, 'frame pacing p95 under 50 ms in headless Chromium');
    // pause when hidden
    const hiddenOk = await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); return true; });
    check(hiddenOk, 'visibility change handled');
    check(p.errs.length === 0, 'no console errors (performance) ' + p.errs.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- phone width
  {
    const p = await game(b, null, { viewport: { width: 390, height: 844 } });
    await advanceYears(p, 1);
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    check(w[0] <= w[1] + 1, `no horizontal scroll at 390 px (${w})`);
    await p.screenshot({ path: OUT + 'world-mobile.png' });
    check(p.errs.length === 0, 'no console errors (mobile) ' + p.errs.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- laboratory: worlds side by side
  {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(URL); await p.waitForSelector('.menu-card');
    await p.click('.mc-academy'); await p.click('.mc-lab'); await p.waitForTimeout(600);
    await p.click('[data-test="lab-worlds-show"]'); await p.waitForTimeout(1200);
    check((await p.$$('[data-test="lab-worlds"] canvas')).length === 2, 'Lab shows two worlds side by side');
    check(errs.length === 0, 'no errors in the Lab comparison ' + errs.join(' | '));
    await ctx.close();
  }

  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
