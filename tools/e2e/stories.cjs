// End-to-end test of the Foundations animated economic stories under file://
// Build first (node tools/build.mjs), then: node tools/e2e/stories.cjs   (SHOTS=dir for screenshots)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = (process.env.SHOTS || '/tmp/claude-0/shots-stories') + '/';
const DIST = 'file://' + (process.env.DIST || path.resolve(__dirname, '../../dist/commonwealth.html'));
fs.mkdirSync(OUT, { recursive: true });

let failures = 0;
const check = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) failures++; };

async function open(b, settings) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  p.errs = [];
  p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
  p.on('pageerror', (e) => p.errs.push('PAGEERROR ' + e.message));
  if (settings) await p.addInitScript((s) => localStorage.setItem('cw.settings.v1', JSON.stringify(s)), settings);
  await p.goto(DIST);
  await p.waitForSelector('.menu-card');
  return p;
}
/** Open the first campaign mission whose instrument panel offers `want` ('.rba' or '.fiscal'). */
async function mission(p, want = '.fiscal') {
  await p.click('.mc-foundations');
  await p.waitForSelector('.mission-chip');
  const n = (await p.$$('.mission-chip:not(.lesson)')).length;
  for (let i = 0; i < n; i++) {
    const chips = await p.$$('.mission-chip:not(.lesson)');
    await chips[i].click();
    if (await p.$('.ms-top')) await p.click('.ms-top >> text=Classic view');
    await p.click('.modal button.primary');
    await p.waitForTimeout(150);
    if (await p.$(`${want}:not(.locked) .btn.dir`)) return;
    await p.click('.f-top .btn.ghost');           // ← Back
    const yes = await p.$('.modal button.primary'); if (yes) await yes.click();
    await p.waitForSelector('.mission-chip');
  }
  throw new Error('no mission offers ' + want);
}
const canvasInk = (p, sel) => p.$eval(sel, (c) => {
  const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data;
  let n = 0; for (let i = 0; i < d.length; i += 4 * 97) if (d[i + 3] > 0) n++; return n;
});

(async () => {
  const b = await chromium.launch();
  const S = '.fd-explanation .story';

  // ---------- 1. monetary policy: stage a cash-rate cut ----------
  const p = await open(b);
  await mission(p, '.rba');
  await p.click('.rba .btn.dir.down');
  await p.waitForSelector(S);
  check(await p.isVisible(S + ' canvas.story-canvas'), 'story canvas renders in "Why it happens"');
  check((await canvasInk(p, S + ' canvas')) > 100, 'canvas has been painted');
  console.log('     chain:', await p.textContent(S + ' .story-title'));
  const nSteps = (await p.$$(S + ' .story-step')).length;
  check(nSteps >= 4, 'story lists the chain steps (' + nSteps + ')');
  const cap = await p.textContent(S + ' .story-caption');
  check(/What we expect/.test(cap), 'caption shows "what we expect"');
  check(/What the model projects/.test(cap), 'caption shows the model projection');
  check((await p.$$(S + ' .story-tag')).length > 0, 'value labels drawn as UI text');
  const above = await p.evaluate(() => document.querySelector('.fd-explanation .story').getBoundingClientRect().top < document.querySelector('#fd-evidence').getBoundingClientRect().top);
  check(above, 'story sits above the AD–AS diagram');
  await p.locator(S).scrollIntoViewIfNeeded();
  await p.waitForTimeout(1300);
  await p.locator(S).screenshot({ path: OUT + 'story-cash-step1.png' });
  const step = () => p.$eval(S + ' .story-count', (e) => e.textContent);
  await p.click(S + ' .story-next'); await p.waitForTimeout(150);
  check(/Step 2/.test(await step()), 'Next advances');
  await p.waitForTimeout(1300);
  await p.locator(S).screenshot({ path: OUT + 'story-cash-step2.png' });
  await p.click(S + ' .story-next'); await p.waitForTimeout(1300);
  await p.locator(S).screenshot({ path: OUT + 'story-cash-step3.png' });
  await p.click(S + ' .story-prev'); await p.waitForTimeout(150);
  check(/Step 2/.test(await step()), 'Previous goes back');
  await p.focus(S + ' .story-stage');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100);
  check(/Step 3/.test(await step()), 'ArrowRight steps forward');
  await p.keyboard.press('Home'); await p.waitForTimeout(100);
  check(/Step 1/.test(await step()), 'Home returns to step 1');
  await p.click(S + ' .story-play');
  check(/Pause/.test(await p.textContent(S + ' .story-play')), 'Play toggles to Pause');
  await p.waitForTimeout(4700);
  check(/Step 2/.test(await step()), 'playing advances on its own');
  await p.click(S + ' .story-play');
  await p.click(S + ' .story-replay'); await p.waitForTimeout(200);
  check(/Step 1/.test(await step()), 'Replay restarts');
  await p.click(S + ' .story-play');
  const steps = await p.$$(S + ' .story-step');
  if (steps[3]) { await steps[3].click(); await p.waitForTimeout(1300); await p.locator(S).screenshot({ path: OUT + 'story-cash-step4.png' }); }
  await p.click(S + ' .story-graph');
  await p.waitForTimeout(800);
  check(await p.isVisible('#fd-evidence-body'), 'graph button opens the AD–AS diagram');
  const inView = await p.evaluate(() => { const r = document.querySelector('#fd-evidence').getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; });
  check(inView, 'graph button scrolls to the diagram');

  // advance: predictions, then the transmission modal with the story
  await p.click('text=Advance one quarter');
  await p.waitForSelector('.predict');
  for (let i = 0; i < 12; i++) { const o = await p.$('.modal .btn.opt'); if (!o) break; await o.click(); await p.waitForTimeout(50); }
  await p.waitForSelector('.pred-results');
  await p.click('.modal button.primary');
  await p.waitForSelector('.transmission .story');
  check(await p.isVisible('.transmission .chain-step'), 'transmission modal keeps the step list');
  check(/What the model shows/.test(await p.textContent('.transmission .story-caption')), 'modal story uses outcome wording');
  await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT + 'modal.png' });
  await p.click('.transmission .story-graph');
  await p.waitForTimeout(600);
  check(!(await p.$('.transmission')), 'modal graph button closes the modal');
  check(await p.isVisible('#fd-evidence-body'), '...and shows the diagrams');
  check(await p.isVisible(S), 'outcome story stays in "Why it happens"');
  await p.screenshot({ path: OUT + 'page.png', fullPage: true });
  check(p.errs.length === 0, 'no console errors (monetary) ' + p.errs.join(' | '));
  await p.context().close();

  // ---------- 2. fiscal spending, reduced motion (still frames) ----------
  const q = await open(b, { reducedMotion: true, predictions: false });
  await mission(q, '.fiscal');
  await q.click('.fiscal .btn.dir.up');
  await q.waitForSelector(S + '.story-still');
  check(true, 'reduced motion gives still frames');
  await q.click(S + ' .story-next'); await q.waitForTimeout(100);
  check((await canvasInk(q, S + ' canvas')) > 100, 'still frame painted');
  await q.locator(S).screenshot({ path: OUT + 'story-fiscal-still.png' });
  check(q.errs.length === 0, 'no console errors (reduced motion) ' + q.errs.join(' | '));
  await q.context().close();

  // ---------- 3. the transmission setting turns the story off ----------
  const r = await open(b, { transmission: false, predictions: false });
  await mission(r, '.fiscal');
  await r.click('.fiscal .btn.dir.up');
  await r.waitForTimeout(300);
  check(!(await r.$(S)), 'transmission setting off hides the story');
  await r.click('text=Advance one quarter'); await r.waitForTimeout(400);
  check(!(await r.$('.transmission')), 'transmission setting off: no modal');
  check(r.errs.length === 0, 'no console errors (transmission off) ' + r.errs.join(' | '));
  await r.context().close();

  // ---------- 4. phone width ----------
  const ctxM = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const m = await ctxM.newPage(); m.errs = [];
  m.on('pageerror', (e) => m.errs.push(e.message));
  await m.goto(DIST); await m.waitForSelector('.menu-card');
  await mission(m, '.fiscal');
  await m.click('.fiscal .btn.dir.up');
  await m.waitForSelector(S);
  await m.locator(S).scrollIntoViewIfNeeded(); await m.waitForTimeout(1300);
  await m.locator(S).screenshot({ path: OUT + 'story-mobile.png' });
  const ov = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  check(!ov, 'no horizontal overflow at phone width');
  check(m.errs.length === 0, 'no page errors (mobile) ' + m.errs.join(' | '));
  await ctxM.close();

  await b.close();
  console.log(failures ? `\n${failures} check(s) failed` : '\nall story checks passed', '· screenshots in', OUT);
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
