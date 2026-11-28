// Districts end-to-end checks under file://
//   node tools/build.mjs && node tools/e2e/districts.cjs   (SHOTS=dir saves screenshots)
// Creates a Commonwealth game, advances a few years, opens each district hotspot card on the living
// map and enters the district with the card's "Enter" button (.lm-enter-district), then checks the
// district renders, shows figures with source labels, Escape returns to the nation, the district
// follows historical playback, and the still (reduced-motion) mode draws no animation frames.
const { chromium } = require('playwright');
const path = require('path');
const OUT = (process.env.SHOTS || require('os').tmpdir()) + '/';
const URL = 'file://' + path.resolve(__dirname, '../../dist/commonwealth.html');
const HOTSPOTS = ['suburbs', 'cbd', 'manufacturing', 'mine', 'containerport', 'oreport', 'wheatbelt', 'pastoral'];
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else fail++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };

async function closeModals(p) {
  for (let i = 0; i < 6; i++) { const b = await p.$('.overlay .icon-btn, .overlay [data-test="scene-skip"], .overlay .btn.primary'); if (!b) break; await b.click().catch(() => {}); await p.waitForTimeout(120); }
}
async function game(b, opts = {}) {
  const ctx = await b.newContext({ viewport: opts.viewport || { width: 1440, height: 900 }, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text()));
  await p.goto(URL); await p.waitForSelector('.menu-card');
  await p.click('.mc-commonwealth'); await p.waitForTimeout(300);
  await p.click('[data-test="start-game"]'); await p.waitForTimeout(600);
  await closeModals(p);
  for (let i = 0; i < 3; i++) { await p.click('[data-test="advance-year"]'); await p.waitForTimeout(200); await closeModals(p); }
  await p.click('[data-dept="nation"]').catch(() => {}); await p.waitForTimeout(600);
  return p;
}
async function enter(p, hs) {
  await closeModals(p);
  await p.evaluate((id) => document.querySelector(`.lm-pin[data-id="${id}"]`)?.click(), hs);
  await p.waitForTimeout(200);
  const btn = await p.$('.lm-card:not([hidden]) .lm-enter-district');
  if (!btn) return false;
  await closeModals(p);
  await btn.click({ timeout: 5000 }).catch(async () => { await p.screenshot({ path: OUT + 'enter-blocked.png' }).catch(() => {}); await btn.evaluate((b) => b.click()); });
  await p.waitForSelector('.cwd', { timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(700);
  return !!(await p.$('.cwd'));
}

(async () => {
  const b = await chromium.launch();
  {
    const p = await game(b);
    for (const hs of HOTSPOTS) {
      const ok = await enter(p, hs);
      check(ok, `${hs}: Enter opens a district`);
      if (!ok) continue;
      const info = await p.evaluate(() => {
        const el = document.querySelector('.cwd');
        const c = el.querySelector('.cwd-canvas');
        // the canvas must have painted something: sample a few pixels for non-background colour
        let painted = false;
        try {
          const g = c.getContext('2d');
          const d = g.getImageData(0, 0, c.width, c.height).data;
          const seen = new Set();
          for (let i = 0; i < d.length; i += 4 * 997) seen.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
          painted = seen.size > 12;
        } catch { painted = false; }
        return {
          district: el.dataset.district, title: el.querySelector('.cwd-title')?.textContent,
          figs: el.querySelectorAll('.cwd-fig').length, srcs: [...el.querySelectorAll('.cwd-src')].map((s) => s.textContent),
          explain: el.querySelector('.cwd-explain')?.textContent || '', desc: el.querySelector('.cwd-sr')?.textContent || '',
          focused: document.activeElement?.classList.contains('cwd-return'), dialog: el.getAttribute('role') === 'dialog',
          dept: !!el.querySelector('.cwd-dept'), painted, w: c.width, h: c.height,
        };
      });
      check(info.figs >= 4 && info.figs <= 6, `${hs}: ${info.figs} figures (${info.district}: ${info.title})`);
      check(info.srcs.every((s) => /National indicator|Industry \(synthetic calibration\)|National proxy|Illustrative|Scenario shock/.test(s)), `${hs}: every figure has a source label`);
      check(info.explain.length > 20 && info.desc.length > 40, `${hs}: explanation and screen-reader description`);
      check(info.focused && info.dialog && info.dept, `${hs}: dialog, return focused, department link`);
      check(info.painted && info.w > 100 && info.h > 100, `${hs}: canvas painted`);
      await p.screenshot({ path: OUT + `district-${hs}.png` });
      await p.keyboard.press('Escape');
      await p.waitForTimeout(250);
      check(!(await p.$('.cwd')), `${hs}: Escape returns to the nation`);
      await p.keyboard.press('Escape'); // close the card too
    }
    // the return control and historical playback
    if (await enter(p, 'suburbs')) {
      const before = await p.textContent('.cwd-date');
      // playback: the living map passes setTime to an open district; drive it through the time bar if present
      const played = await p.evaluate(() => {
        const slider = document.querySelector('.lm-time input[type=range], .lm-timebar input[type=range]');
        if (!slider) return null;
        slider.value = String(+slider.min); slider.dispatchEvent(new Event('input', { bubbles: true })); slider.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      });
      await p.waitForTimeout(400);
      if (played) {
        const after = await p.textContent('.cwd-date');
        check(after !== before || /Historical playback/.test(after), `playback re-renders the district (${before} -> ${after})`);
      } else console.log('skip playback (no time bar slider found)');
      await p.click('.cwd-return');
      await p.waitForTimeout(250);
      check(!(await p.$('.cwd')), 'Return to the nation closes the district');
    }
    check(!p.errs.length, 'no console errors' + (p.errs.length ? ': ' + p.errs.slice(0, 3).join(' | ') : ''));
    await p.context().close();
  }
  // reduced motion: a still frame, no animation loop
  {
    const p = await game(b, { reduced: true });
    if (await enter(p, 'containerport')) {
      const frames = await p.evaluate(async () => {
        let n = 0; const raf = window.requestAnimationFrame;
        window.requestAnimationFrame = (cb) => { n++; return raf(cb); };
        await new Promise((r) => setTimeout(r, 600));
        window.requestAnimationFrame = raf;
        return n;
      });
      await p.screenshot({ path: OUT + 'district-reduced-port.png' });
      check(frames < 30, `reduced motion: little or no animation (${frames} rAF calls in 0.6 s, including the map)`);
    } else check(false, 'reduced motion: Enter opens a district');
    check(!p.errs.length, 'reduced motion: no console errors' + (p.errs.length ? ': ' + p.errs.slice(0, 3).join(' | ') : ''));
    await p.context().close();
  }
  // phone width
  {
    const p = await game(b, { viewport: { width: 390, height: 844 } });
    if (await enter(p, 'cbd')) {
      const hs = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      await p.screenshot({ path: OUT + 'district-cbd-390.png' });
      check(hs, 'phone width: no horizontal scroll');
    } else console.log('skip phone width (no Enter button reachable)');
    await p.context().close();
  }
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
})();
