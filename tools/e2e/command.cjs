// Command UI end-to-end test under file://
const { chromium } = require('playwright');
const path = require('path');
const OUT = (process.env.SHOTS || require('os').tmpdir()) + '/';
const URL = 'file://' + path.resolve(__dirname, '../../dist/commonwealth.html');
const DEPTS = ['overview', 'treasury', 'rba', 'housing', 'trade', 'population', 'structural', 'stats', 'advisers', 'map', 'industries', 'households', 'politics', 'strategy', 'records', 'lab', 'timelines'];

async function closeModals(p) {
  // Close from the top down; report stacked dialogs (breaking-news cards must never pile up).
  for (let i = 0; i < 5; i++) {
    const titles = await p.$$eval('.overlay', (l) => l.map((o) => o.querySelector('.modal-head h2')?.textContent || '?'));
    if (!titles.length) break;
    if (titles.length > 1) console.log('STACKED DIALOGS', JSON.stringify(titles));
    const b = (await p.$$('.overlay .icon-btn')).pop(); if (!b) break;
    await b.click(); await p.waitForTimeout(80);
  }
}
async function hscroll(p, tag) {
  const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  if (w[0] > w[1] + 1) console.log('HSCROLL', tag, w);
}

async function playMode(p, profile, prefix, errs) {
  await p.goto(URL); await p.waitForTimeout(600);
  await p.click('.mc-' + profile);
  await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + prefix + '-setup.png', fullPage: true });
  await hscroll(p, prefix + ' setup');
  if (profile === 'commonwealth') await p.click('text=Housing bubble');
  await p.click('[data-test="start-game"]');
  await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + prefix + '-overview.png' });
  // stage a treasury change
  await p.click('[data-dept="treasury"]'); await p.waitForTimeout(150);
  await p.evaluate(() => { const r = document.querySelector('.cx-main input[type=range]'); r.value = String(+r.value + 0.01); r.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.click('.cx-tab, .tab >> text=Taxation').catch(() => {});
  await p.waitForTimeout(150);
  await p.evaluate(() => { const r = [...document.querySelectorAll('.cx-main input[type=range]')].find((x) => x.id); r.value = String(+r.min + (r.max - r.min) * 0.3); r.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(150);
  const n1 = await p.$$eval('.cx-diff li', (l) => l.length);
  await p.click('[data-test="undo"]'); await p.waitForTimeout(100);
  const n2 = await p.$$eval('.cx-diff li', (l) => l.length).catch(() => 0);
  console.log(prefix, 'staged', n1, 'after undo', n2);
  await p.screenshot({ path: OUT + prefix + '-treasury-tax.png' });
  await p.click('.tab >> text=Budget statement'); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + prefix + '-statement.png' });
  await p.click('[data-test="advance-quarter"]'); await p.waitForTimeout(250); await closeModals(p);
  // play 40+ quarters
  for (let y = 0; y < 30; y++) { const n = await p.evaluate(() => JSON.parse(localStorage.getItem('cw.autosave')).save.history.length); if (n >= 8 + 44) break; await p.click('[data-test="advance-year"]'); await p.waitForTimeout(150); await closeModals(p); }
  const date = await p.textContent('.cx-date .q');
  console.log(prefix, 'date after play', date, 'history', await p.evaluate(() => JSON.parse(localStorage.getItem('cw.autosave')).save.history.length));
  // play/pause
  await p.click('[data-test="play"]'); await p.waitForTimeout(2800); await closeModals(p);
  const playing = await p.$('[data-test="play"][aria-pressed="true"]');
  if (playing) await p.click('[data-test="play"]');
  await closeModals(p);
  for (const d of DEPTS) {
    await p.click(`[data-dept="${d}"]`); await p.waitForTimeout(d === 'overview' ? 400 : 180);
    await p.screenshot({ path: OUT + `${prefix}-d-${d}.png`, fullPage: d === 'stats' || d === 'treasury' });
    await hscroll(p, prefix + ' ' + d);
    const bad = await p.$('.cx-main .callout.warn');
    const t = bad ? await bad.textContent() : '';
    if (t.includes('could not be displayed')) console.log('DEPT ERROR', d, t);
  }
  // statistics modal
  await p.click('[data-dept="stats"]'); await p.click('.cx-stat'); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + prefix + '-stat-modal.png' }); await closeModals(p);
  // map interaction
  if (profile === 'commonwealth') {
    await p.click('[data-dept="map"]'); await p.waitForTimeout(150);
    await p.click('path[data-state="WA"]'); await p.waitForTimeout(150);
    await p.click('.tab >> text=Unemployment'); await p.waitForTimeout(150);
    await p.screenshot({ path: OUT + prefix + '-map-wa.png' });
  }
  // timelines
  await p.click('[data-dept="timelines"]'); await p.waitForTimeout(150);
  await p.click('[data-test="run-timelines"]'); await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT + prefix + '-timelines.png', fullPage: true });
  console.log(prefix, 'timeline charts', await p.$$eval('.cx-cmp-grid figure', (l) => l.length));
  // theory lab
  await p.click('[data-dept="lab"]'); await p.waitForTimeout(150);
  await p.evaluate(() => { const r = document.querySelector('#lab-mpc'); r.value = '0.9'; r.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.click('text=Compare with game parameters'); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + prefix + '-lab.png', fullPage: true });
  // save
  await p.click('[data-test="save"]'); await p.waitForTimeout(150);
  const [dl] = await Promise.all([p.waitForEvent('download').catch(() => null), p.click('[data-test="confirm-save"]')]);
  console.log(prefix, 'download', dl ? dl.suggestedFilename() : 'none', 'saves', await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('cw.save.')).length));
  const before = await p.textContent('.cx-date .q');
  // load via saves screen
  await p.click('[data-test="menu"]'); await p.click('.cx-menu >> text=Load game'); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + prefix + '-saves.png' });
  await p.click('.tbl .btn.primary'); await p.waitForTimeout(400);
  console.log(prefix, 'loaded', await p.textContent('.cx-date .q'), 'was', before);
  await p.click('[data-test="advance-quarter"]'); await p.waitForTimeout(200); await closeModals(p);
  console.log(prefix, 'after load+advance', await p.textContent('.cx-date .q'));
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  const which = process.argv[2] || 'all';
  if (which === 'all' || which === 'pm') await playMode(p, 'policymaker', 'pm', errs);
  if (which === 'all' || which === 'cw') await playMode(p, 'commonwealth', 'cw', errs);
  if (which === 'all' || which === 'hist') {
    await p.goto(URL); await p.waitForTimeout(500);
    await p.click('.mc-historical'); await p.waitForTimeout(200);
    await p.screenshot({ path: OUT + 'hist.png', fullPage: true });
    await hscroll(p, 'historical');
    await p.click('[data-test="start-historical"] >> nth=0'); await p.waitForTimeout(400);
    for (let y = 0; y < 3; y++) { await p.click('[data-test="advance-year"]'); await p.waitForTimeout(150); await closeModals(p); }
    await p.click('[data-dept="rba"]'); await p.waitForTimeout(150);
    await p.screenshot({ path: OUT + 'hist-1974-rba.png' });
    console.log('hist date', await p.textContent('.cx-date .q'));
    // v0.3: a breaking-news modal can follow the institutional scene once it finishes
    await p.waitForTimeout(5000); await closeModals(p);
    await p.click('[data-test="menu"]'); await p.click('.cx-menu >> text=Main menu'); await p.waitForTimeout(200);
    await p.click('.mc-historical'); await p.waitForTimeout(200);
    await p.click('[data-test="start-historical"] >> nth=5'); await p.waitForTimeout(400);
    await p.click('[data-dept="rba"]');
    await p.evaluate(() => { const r = document.querySelector('.cx-main input[type=range]'); r.value = '1.5'; r.dispatchEvent(new Event('change', { bubbles: true })); });
    for (let y = 0; y < 3; y++) { await p.click('[data-test="advance-year"]'); await p.waitForTimeout(150); await closeModals(p); }
    await p.screenshot({ path: OUT + 'hist-2022-rba.png' });
    await p.click('[data-dept="treasury"]'); await p.waitForTimeout(150);
    console.log('governor: treasury locked inputs', await p.$$eval('.cx-main input:disabled', (l) => l.length), 'gov decisions', await p.evaluate(() => JSON.parse(localStorage.getItem('cw.autosave')).save.flags.autoGov?.decisions?.length));
    await p.screenshot({ path: OUT + 'hist-2022-treasury.png' });
  }
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.screenshot({ path: OUT + 'narrow.png' });
  await hscroll(p, 'narrow');
  console.log('ERRORS', JSON.stringify(errs, null, 1));
  await b.close();
})();
