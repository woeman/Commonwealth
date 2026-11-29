// Browser tests: load the built single file under file:// in Chromium and exercise the main flows.
// Usage: node tools/browser-test.mjs   (run `node tools/build.mjs` first)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = 'file://' + resolve(root, 'dist/commonwealth.html');
const shots = process.env.SHOTS || '';
if (shots && !existsSync(shots)) mkdirSync(shots, { recursive: true });

const results = [];
const test = async (name, fn) => {
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t0 }); console.log(`ok   ${name} (${Date.now() - t0} ms)`); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`); }
};
const assert = (c, m) => { if (!c) throw new Error(m); };

const browser = await chromium.launch();
async function page(settings) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  if (settings) await p.addInitScript((s) => localStorage.setItem('cw.settings.v1', JSON.stringify(s)), settings);
  await p.goto(file);
  await p.waitForSelector('.menu-card');
  return p;
}
// Laboratory, Lecturer Studio, Practice Room and Encyclopaedia live in the Academy & Archives submenu.
const ACADEMY = new Set(['lab', 'lecturer', 'practice', 'encyclopaedia']);
const menuGo = async (p, id) => { if (ACADEMY.has(id)) await p.click('.mc-academy'); await p.click('.mc-' + id); };
const noErrors = (p) => assert(p.errors.length === 0, 'console errors: ' + p.errors.join(' | '));
const shot = async (p, n) => { if (shots) await p.screenshot({ path: `${shots}/${n}.png`, fullPage: true }); };

await test('menu loads offline with no errors', async () => {
  const p = await page();
  assert((await p.$$('.menu-card')).length >= 8, 'menu cards missing');
  noErrors(p); await shot(p, 'menu'); await p.context().close();
});

await test('foundations mission: stage, predict, transmission, advance', async () => {
  const p = await page();
  await p.click('.mc-foundations');
  await p.click('.mission-chip:not(.lesson)');
  if (await p.$('.ms-top')) await p.click('.ms-top >> text=Classic view');
  await p.click('.modal button.primary');
  const before = await p.textContent('.f-date strong');
  await p.click('.fiscal .btn.dir.up');
  assert(await p.$('.adas-wrap figcaption >> text=Preview'), 'preview diagram not shown');
  await p.click('text=Advance one quarter');
  await p.waitForSelector('.predict');
  for (let i = 0; i < 12; i++) { const o = await p.$('.modal .btn.opt'); if (!o) break; await o.click(); }
  await p.waitForSelector('.pred-results');
  await p.click('.modal button.primary');
  await p.waitForSelector('.chain-step');
  await p.click('.transmission button.primary');
  await p.waitForTimeout(200);
  const after = await p.textContent('.f-date strong');
  assert(before !== after, 'date did not advance');
  noErrors(p); await shot(p, 'foundations'); await p.context().close();
});

await test('main street: play a card, make the call, see the town respond', async () => {
  const p = await page({ reducedMotion: true });
  await p.click('.mc-foundations');
  await p.click('.ms-promo-item[data-mission="m1a"]');
  await p.waitForSelector('.ms-canvas');
  await p.click('.ms-panel .btn.primary');
  await p.click('.ms-card >> nth=0');
  await p.click('.ms-call-opts .btn >> nth=0');
  await p.waitForSelector('.ms-verdict');
  assert((await p.textContent('.ms-date')).includes('June quarter 2027'), 'quarter did not advance');
  await p.click('.ms-panel >> text=See the economics');
  await p.waitForSelector('.modal svg.adas');
  noErrors(p); await shot(p, 'mainstreet'); await p.context().close();
});

await test('main street mission 3: two cards a quarter (Reserve Bank and Treasury)', async () => {
  const p = await page({ reducedMotion: true });
  await p.click('.mc-foundations');
  await p.click('.ms-promo-item[data-mission="m3"]');
  await p.waitForSelector('.ms-canvas');
  await p.click('.ms-panel .btn.primary');
  await p.click('.ms-card[data-card="hike"]');
  assert(await p.$('.ms-call[hidden]'), 'the call should wait for the Treasury card');
  await p.click('.ms-card[data-card="works"]');
  await p.click('.ms-call-opts .btn >> nth=0');
  await p.waitForSelector('.ms-verdict');
  assert((await p.textContent('.ms-panel .kicker')).includes('Lift rates a half-point + Fund public works'), 'both cards should be played');
  noErrors(p); await shot(p, 'mainstreet-m3'); await p.context().close();
});

await test('every campaign mission plays to its report card', async () => {
  const p = await page({ predictions: false, transmission: false, reducedMotion: true, hints: false });
  await p.click('.mc-foundations');
  const n = (await p.$$('.mission-chip:not(.lesson)')).length;
  assert(n >= 10, 'expected at least 10 missions, got ' + n);
  for (let i = 0; i < n; i++) {
    const chips = await p.$$('.mission-chip:not(.lesson)');
    await chips[i].click();
    if (await p.$('.ms-top')) await p.click('.ms-top >> text=Classic view'); // Main Street missions keep the classic view
    await p.click('.modal button.primary');
    for (let k = 0; k < 20; k++) {
      const b = await p.$('.f-time .btn.gold');
      if (b) { await b.click(); break; }
      const reqExplain = await p.$('textarea[aria-label="Your explanation"]');
      if (reqExplain) { await reqExplain.fill('Testing the activity flow with a long enough sentence.'); await p.click('.modal button.primary'); }
      await p.click('text=Advance four quarters');
      await p.waitForTimeout(50);
    }
    await p.waitForSelector('.report', { timeout: 5000 });
    if (i === 0) await shot(p, 'report');
    await p.click('.page-head .btn');
    await p.waitForSelector('.campaign');
  }
  noErrors(p); await p.context().close();
});

await test('free play sandbox: all diagram tabs render', async () => {
  const p = await page({ predictions: false, transmission: false });
  await p.click('.mc-foundations');
  await p.click('text=Free play sandbox');
  await p.click('.modal button.primary');
  await p.click('text=Advance four quarters');
  const nt = (await p.$$('.tabs .tab')).length;
  assert(nt >= 5, 'tabs ' + nt);
  for (let i = 0; i < nt; i++) { await p.locator('.tabs .tab').nth(i).click(); await p.waitForTimeout(80); }
  noErrors(p); await shot(p, 'freeplay'); await p.context().close();
});

await test('every guided lesson runs to the end', async () => {
  const p = await page({ reducedMotion: true });
  await p.click('.mc-foundations');
  const n = (await p.$$('.mission-chip.lesson')).length;
  assert(n >= 5, 'lessons ' + n);
  for (let i = 0; i < n; i++) {
    await p.locator('.mission-chip.lesson').nth(i).click();
    for (let k = 0; k < 40; k++) {
      const opt = await p.$('.lesson-q .btn.opt:not([disabled])');
      if (opt) await opt.click();
      const next = p.locator('.lesson-step .btn.primary');
      const label = await next.textContent();
      await next.click();
      if (/Finish/.test(label)) break;
    }
    await p.waitForSelector('.campaign');
  }
  noErrors(p); await p.context().close();
});

await test('settings, encyclopaedia and glossary popover', async () => {
  const p = await page();
  await p.click('text=Settings');
  await p.selectOption('.set-row select >> nth=0', '1.25');
  await p.click('.page-head .btn');
  await menuGo(p, 'encyclopaedia');
  const items = await p.$$('.gloss-item');
  assert(items.length >= 70, 'glossary entries ' + items.length);
  await items[0].click();
  await p.waitForSelector('.glossary-card');
  await p.keyboard.press('Escape');
  const ne = (await p.$$('.enc-nav .tab')).length;
  for (let i = 0; i < ne; i++) { await p.locator('.enc-nav .tab').nth(i).click(); await p.waitForTimeout(40); }
  noErrors(p); await shot(p, 'encyclopaedia'); await p.context().close();
});

for (const name of ['practice', 'lab', 'lecturer', 'historical']) {
  await test(`screen opens: ${name}`, async () => {
    const p = await page();
    await menuGo(p, name);
    await p.waitForTimeout(400);
    noErrors(p); await shot(p, name); await p.context().close();
  });
}

for (const prof of ['policymaker', 'commonwealth']) {
  await test(`${prof}: setup and 20 quarters`, async () => {
    const p = await page();
    await p.click(`.mc-${prof}`);
    await p.waitForTimeout(300);
    const start = await p.$('[data-test="start-game"]') || await p.$('.btn.primary');
    assert(start, 'no start button');
    await start.click();
    await p.waitForTimeout(500);
    for (let i = 0; i < 5; i++) {
      const adv = await p.$('[data-test="advance-year"]') || await p.$('text=/Advance (one )?year/i');
      if (!adv) break;
      await adv.click(); await p.waitForTimeout(150);
      const m = await p.$('.overlay .icon-btn'); if (m) await m.click();
    }
    noErrors(p); await shot(p, prof); await p.context().close();
  });
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
