// Guided lessons at phone size under file:// (build first: node tools/build.mjs)
//   NODE_PATH=/opt/node-tools/node_modules node tools/e2e/lessons.cjs     SHOTS=dir saves screenshots
// Plays every lesson in src/content/lessons.js to the end at 390x844 and checks that:
//   - the AD–AS diagram is on screen without scrolling, and the step's button is always in reach;
//   - an "advance" step waits for the student's tap ("Advance one quarter") and only then asks;
//   - a prediction about a staged change keeps the shift off the diagram until it is answered;
//   - a laboratory change is named as a hypothetical condition;
//   - there are no page errors and no horizontal scroll.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = process.env.SHOTS ? process.env.SHOTS + '/' : null;
const FILE = 'file://' + path.resolve(__dirname, '../../dist/commonwealth.html');
if (OUT) fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const check = (ok, msg) => { if (!ok) { console.log('FAIL ' + msg); failures++; } };

(async () => {
  const { LESSONS } = await import(path.resolve(__dirname, '../../src/content/lessons.js'));
  const b = await chromium.launch();
  for (const L of LESSONS) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.goto(FILE); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.evaluate(() => { location.hash = 'campaign'; }); await p.waitForSelector('.mission-chip.lesson');
    const chips = await p.$$('.mission-chip.lesson');
    let opened = false;
    for (const c of chips) if ((await c.textContent()).includes(L.title)) { await c.click(); opened = true; break; }
    check(opened, `${L.id}: lesson chip in the campaign`);
    if (!opened) { await p.close(); continue; }
    await p.waitForSelector('.lesson-step');
    for (let i = 0; i < L.steps.length; i++) {
      const st = L.steps[i];
      await p.waitForTimeout(150);
      const v = await p.evaluate(() => {
        const r = (s) => document.querySelector(s)?.getBoundingClientRect();
        const d = r('.lesson-diagram'), n = r('.lesson-nav .btn.primary');
        return { d: d && [Math.round(d.top), Math.round(d.bottom), innerHeight, Math.round(scrollY)], diagOn: !!d && d.top >= -2 && d.bottom <= innerHeight + 2, navOn: !!n && n.bottom <= innerHeight + 1, hs: document.documentElement.scrollWidth - innerWidth,
          btn: document.querySelector('.lesson-nav .btn.primary')?.textContent, q: !!document.querySelector('.lesson-q'), title: document.querySelector('.lesson-diagram .adas-title, .lesson-diagram text, .lesson-diagram')?.textContent || '',
          staged: document.querySelector('.lesson-staged')?.textContent || '' };
      });
      const tag = `${L.id} step ${i + 1}`;
      check(v.diagOn, `${tag}: diagram on screen ${JSON.stringify(v.d)}`);
      check(v.navOn, `${tag}: step button in reach`);
      check(v.hs <= 1, `${tag}: no horizontal scroll (${v.hs}px)`);
      if (OUT) await p.screenshot({ path: OUT + `${L.id}-${i + 1}.png` });
      if (st.action?.type === 'advance') {
        check(/^Advance/.test(v.btn) && !v.q, `${tag}: waits for "Advance" before asking (${v.btn})`);
        await p.click('.lesson-nav .btn.primary'); await p.waitForTimeout(150);
      }
      if (st.action?.type === 'stage' && st.action.changes.lab && !st.question) check(/hypothetical/.test(v.staged), `${tag}: laboratory change named as hypothetical (${v.staged})`);
      if (st.question) {
        if (st.action?.type === 'stage') check(/where the economy starts/.test(v.title), `${tag}: the shift stays hidden until answered`);
        await p.click(`.lesson-q .btn.opt >> nth=${st.question.answer}`); await p.waitForTimeout(150);
      }
      await p.click('.lesson-nav .btn.primary');
    }
    await p.waitForTimeout(300);
    check(/campaign/.test(await p.evaluate(() => location.hash)), `${L.id}: finishing returns to the campaign`);
    check(errs.length === 0, `${L.id}: no page errors ${errs.join(' | ')}`);
    console.log(`${L.id}: ${L.steps.length} steps played`);
    await p.close();
  }
  await b.close();
  console.log(failures ? `\n${failures} FAILED` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
