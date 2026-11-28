// Institutional scenes end-to-end test under file:// (Policymaker Mode: institutional immersion).
//   node tools/build.mjs && node tools/e2e/institutions.cjs [all|scenes|reduced|mobile]
// Screenshots go to $SHOTS (default /tmp/claude-0/shots-inst). Exits non-zero on failure.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = (process.env.SHOTS || '/tmp/claude-0/shots-inst') + '/';
fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '../../dist/commonwealth.html');
const fails = [];
const gone = (p, sel = '.inst-layer', ms = 4000) => p.waitForSelector(sel, { state: 'detached', timeout: ms }).then(() => true, () => false);
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails.push(msg); };

async function closeModals(p) {
  for (let i = 0; i < 5; i++) { const b = await p.$('.overlay .icon-btn'); if (!b) break; await b.click(); await p.waitForTimeout(80); }
}
async function skipScene(p) { const b = await p.$('[data-test="inst-skip"]'); if (b) await b.click().catch(() => {}); await gone(p); await p.waitForTimeout(300); }
// the living map underneath is heavy under headless software rendering: run it at the Low preset
const LOW = { visual: { quality: 'low' } };
async function start(p, { profile = 'policymaker', role = 'Prime Minister (sandbox)', scenario = null, settings = LOW, calm = true } = {}) {
  await p.goto(URL);
  await p.evaluate((s) => { localStorage.clear(); if (s) localStorage.setItem('cw.settings.v1', JSON.stringify(s)); }, settings);
  await p.goto(URL); await p.waitForTimeout(500);
  await p.click('.mc-' + profile); await p.waitForTimeout(250);
  if (scenario) await p.click(`text=${scenario}`);
  if (role) await p.click(`.cx-opt >> text=${role}`);
  if (calm) { // no random events, so each advance presents only what the test staged
    const on = await p.$eval('label.cx-switch:has-text("Random economic events") input', (i) => i.checked).catch(() => null);
    if (on) await p.click('label.cx-switch:has-text("Random economic events")');
  }
  await p.click('[data-test="start-game"]'); await p.waitForTimeout(500);
  await closeModals(p);
}
/** Set a range control in the open department by its label text (or index) and fire change. */
async function setRange(p, dept, match, fn) {
  await p.click(`[data-dept="${dept}"]`); await p.waitForTimeout(200);
  return p.evaluate(({ match, fn }) => {
    const all = [...document.querySelectorAll('.cx-main input[type=range]')].filter((r) => !r.disabled);
    const r = typeof match === 'number' ? all[match] : all.find((x) => (x.closest('.cx-ctl')?.textContent || '').includes(match));
    if (!r) return null;
    const f = new Function('v', 'min', 'max', 'return ' + fn);
    const before = r.value;
    r.value = String(f(+r.value, +r.min, +r.max));
    r.dispatchEvent(new Event('input', { bubbles: true }));
    r.dispatchEvent(new Event('change', { bubbles: true }));
    return [before, r.value];
  }, { match, fn });
}
const sceneKind = (p) => p.evaluate(() => { const s = document.querySelector('.inst-layer .inst-scene:not(.out)'); return s ? [...s.classList].find((c) => c.startsWith('inst-scene-'))?.slice(11) : null; });
async function advanceAndShoot(p, name, { expect = null, at = [1700] } = {}) {
  await closeModals(p);
  await p.click('[data-test="advance-quarter"]');
  await p.waitForTimeout(250);
  let kind = await sceneKind(p);
  // random events are on: a major shock may take the first slot (emergency briefing), then ours follows
  if (expect && kind === 'emergency' && expect !== 'emergency') { await p.waitForTimeout(2900); kind = await sceneKind(p); }
  if (expect) check(kind === expect, `${name}: scene ${expect} (got ${kind})`);
  let t = 250;
  for (const ms of at) { await p.waitForTimeout(ms - t); t = ms; await p.screenshot({ path: OUT + `${name}-${ms}.png` }); }
  return kind;
}

async function scenes(b, errs) {
  const p = await b.newPage({ viewport: { width: 1366, height: 860 } });
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await start(p);
  // 1. cash-rate change + fiscal change together: press conference
  const c = await setRange(p, 'rba', 'Cash rate', 'v - 0.5');
  const f = await setRange(p, 'treasury', 0, 'v + (max - min) * 0.08');
  check(!!c && !!f, `staged cash ${c} and fiscal ${f}`);
  const staged = await p.$$eval('.cx-diff li', (l) => l.length).catch(() => 0);
  check(staged >= 2, `two staged changes in the tray (${staged})`);
  check(!(await p.$('.inst-layer')), 'staged (proposed) policy is not presented');
  const k1 = await advanceAndShoot(p, 'press', { expect: 'press', at: [700, 1800, 3200] });
  check(!!(await p.$('.inst-layer .inst-stamp')), 'stamp present');
  check(!!(await p.$('.inst-layer .inst-chart')), 'forecast chart drawn');
  const cap = await p.textContent('.inst-layer .inst-fc figcaption').catch(() => '');
  check(/not a certainty/i.test(cap), 'forecast labelled conditional');
  check((await p.evaluate(() => document.getElementById('inst-live')?.textContent || '')).length > 10, 'aria-live summary');
  check(await p.evaluate(() => document.activeElement?.dataset?.test === 'inst-skip'), 'focus moved to Skip');
  await p.click('[data-test="inst-skip"]');
  check(await gone(p), `skip button closes the scene (${k1})`);
  await closeModals(p);
  // Each step below starts a fresh game: the living map's own "decisions in motion" view grows heavier
  // with every implemented decision under headless software rendering, so a long game slows the page.
  await start(p);
  // 2. cash rate alone: boardroom; Esc skips
  await setRange(p, 'rba', 'Cash rate', 'v - 0.75');
  await advanceAndShoot(p, 'rba', { expect: 'rba', at: [900, 2200] });
  const pre = await p.evaluate(() => [document.querySelectorAll('.inst-layer').length, !!document.querySelector('.overlay'), document.activeElement?.className]);
  await p.keyboard.press('Escape');
  check(pre[0] === 1 && (await gone(p)), `Esc skips (${JSON.stringify(pre)})`);
  await closeModals(p);
  await start(p);
  // 3. big spending decision: Treasury budget papers; click on the art skips
  await setRange(p, 'treasury', 0, 'v + (max - min) * 0.15');
  await advanceAndShoot(p, 'treasury', { expect: 'treasury', at: [1500] });
  if (await p.$('.inst-layer')) { const bb = await p.$eval('.inst-layer', (e) => { const r = e.getBoundingClientRect(); return [r.left + 80, r.top + r.height * 0.3]; }); console.log('hit', await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && (e.tagName + '.' + (e.getAttribute('class') || '')); }, bb)); await p.mouse.click(bb[0], bb[1]); check(await gone(p), 'clicking the scene skips'); } else console.log('note: treasury scene ended before the click test');
  await closeModals(p);
  await start(p);
  // 4. structural reforms: Cabinet
  const s1 = await setRange(p, 'structural', 0, 'v + (max - min) * 0.25');
  const s2 = await setRange(p, 'structural', 1, 'v + (max - min) * 0.25');
  console.log('structural', s1, s2);
  await advanceAndShoot(p, 'cabinet', { at: [1500, 2600] });
  await skipScene(p); await closeModals(p);
  await start(p);
  // 5. small decision: compact card only
  await setRange(p, 'rba', 'Cash rate', 'v + 0.25');
  await closeModals(p);
  await p.click('[data-test="advance-quarter"]'); await p.waitForTimeout(400);
  const small = await p.evaluate(() => ({ full: !!document.querySelector('.inst-layer'), cards: document.querySelectorAll('.inst-cards .inst-card').length }));
  check(!small.full && small.cards >= 1, `small decision gives a compact card (${JSON.stringify(small)})`);
  await p.screenshot({ path: OUT + 'card.png' });
  check(await gone(p, '.inst-cards', 5000), 'compact card leaves by itself');
  await closeModals(p);
  // 6. archive
  await setRange(p, 'rba', 'Cash rate', 'v + 0.25');
  await closeModals(p);
  await p.click('[data-test="advance-quarter"]'); await p.waitForTimeout(300);
  await p.click('[data-test="inst-papers"]').catch(() => {}); await p.waitForTimeout(300);
  const arch = await p.$$eval('.inst-archive .inst-doc', (l) => l.length).catch(() => 0);
  check(arch >= 2, `decision papers archive lists implemented decisions (${arch})`);
  await p.screenshot({ path: OUT + 'archive.png' });
  await closeModals(p);
  await start(p);
  // 7. continuous play: cards only
  await setRange(p, 'rba', 'Cash rate', 'v - 1');
  await closeModals(p);
  await p.click('[data-test="play"]'); await p.waitForTimeout(700);
  const playFull = !!(await p.$('.inst-layer'));
  await p.waitForTimeout(900);
  if (await p.$('[data-test="play"][aria-pressed="true"]')) await p.click('[data-test="play"]');
  check(!playFull, 'continuous play never shows a full scene');
  await closeModals(p);
  // 8. emergency briefing: run a global slump until a major shock arrives
  await start(p, { scenario: 'Global slump', calm: false });
  let got = null;
  for (let i = 0; i < 16 && !got; i++) {
    await p.click('[data-test="advance-quarter"]'); await p.waitForTimeout(260);
    if ((await sceneKind(p)) === 'emergency') { got = i; await p.waitForTimeout(1300); await p.screenshot({ path: OUT + 'emergency-1500.png' }); await p.waitForTimeout(1400); await p.screenshot({ path: OUT + 'emergency-2900.png' }); }
    await skipScene(p); await closeModals(p);
  }
  console.log('emergency scene after', got, 'quarters');
  // 9. Senate vote (Commonwealth, Treasurer): an income tax change becomes a bill
  await start(p, { profile: 'commonwealth', role: 'Treasurer' });
  await p.click('[data-dept="treasury"]'); await p.waitForTimeout(200);
  await p.click('.tab >> text=Taxation').catch(() => {}); await p.waitForTimeout(200);
  const tax = await p.evaluate(() => { const r = [...document.querySelectorAll('.cx-main input[type=range]')].find((x) => !x.disabled && x.id); if (!r) return null; r.value = String(+r.min + (r.max - r.min) * 0.35); r.dispatchEvent(new Event('change', { bubbles: true })); return r.id; });
  console.log('tax control', tax);
  const pk = await advanceAndShoot(p, 'parliament', { at: [1500, 2900] });
  console.log('bill scene', pk);
  if (pk === 'parliament') {
    const seats = await p.$$eval('.inst-seat', (l) => l.length);
    check(seats > 0, `Senate seats drawn from the politics extension (${seats})`);
  }
  await skipScene(p); await closeModals(p);
  await p.close();
}

async function reduced(b, errs) {
  const p = await b.newPage({ viewport: { width: 1366, height: 860 }, reducedMotion: 'reduce' });
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await start(p);
  await setRange(p, 'rba', 'Cash rate', 'v - 0.75');
  await setRange(p, 'treasury', 0, 'v + (max - min) * 0.1');
  await closeModals(p);
  await p.click('[data-test="advance-quarter"]'); await p.waitForTimeout(500);
  const st = await p.evaluate(() => ({ full: !!document.querySelector('.inst-layer'), still: !!document.querySelector('.inst-cards.inst-static'), anim: document.querySelectorAll('.inst-cards .anim').length }));
  check(!st.full, 'reduced motion: no heavy scene');
  check(st.still && st.anim === 0, `reduced motion: a still, non-animated document card (${JSON.stringify(st)})`);
  await p.screenshot({ path: OUT + 'reduced.png' });
  await p.close();
  // the cinematic setting off has the same effect
  const q = await b.newPage({ viewport: { width: 1366, height: 860 } });
  q.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await start(q, { settings: { visual: { quality: 'low', cinematic: false } } });
  await setRange(q, 'rba', 'Cash rate', 'v - 0.75');
  await closeModals(q);
  await q.click('[data-test="advance-quarter"]'); await q.waitForTimeout(500);
  check(!(await q.$('.inst-layer')) && !!(await q.$('.inst-cards.inst-static')), 'cinematics off: still card only');
  await q.close();
}

async function mobile(b, errs) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await start(p);
  await setRange(p, 'rba', 'Cash rate', 'v - 0.75');
  await closeModals(p);
  await p.evaluate(() => document.querySelector('[data-test="advance-quarter"]').click());
  await p.waitForTimeout(1900);
  await p.screenshot({ path: OUT + 'mobile.png' });
  const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  check(w[0] <= w[1] + 1, `mobile: no horizontal scroll ${w}`);
  check(!!(await p.$('.inst-layer')), 'mobile: scene shown');
  await p.close();
}

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const which = process.argv[2] || 'all';
  try {
    if (which === 'all' || which === 'scenes') await scenes(b, errs);
    if (which === 'all' || which === 'reduced') await reduced(b, errs);
    if (which === 'all' || which === 'mobile') await mobile(b, errs);
  } catch (e) { fails.push('EXCEPTION ' + e.message); console.error(e); for (const pg of b.contexts().flatMap((c) => c.pages())) await pg.screenshot({ path: OUT + 'exception.png' }).catch(() => {}); }
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
  await b.close();
  console.log(fails.length ? `${fails.length} failure(s)` : 'all institution checks passed', '· screenshots in', OUT);
  process.exit(fails.length ? 1 : 0);
})();
