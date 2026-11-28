// End-to-end test of the teaching tools under file://
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = (process.env.SHOTS || require('os').tmpdir()) + '/';
const DIST = 'file://' + (process.env.DIST || path.resolve(__dirname, '../../dist/commonwealth.html'));

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const errs = [];
  const watch = (p, tag) => { p.on('console', (m) => { if (m.type() === 'error') errs.push(tag + ': ' + m.text()); }); p.on('pageerror', (e) => errs.push(tag + ' PAGEERROR ' + e.message)); };
  const shot = async (p, name, full = true) => p.screenshot({ path: OUT + name + '.png', fullPage: full });
  const log = (...a) => console.log(...a);

  // ---------------- Studio ----------------
  const p = await ctx.newPage(); watch(p, 'studio');
  await p.goto(DIST + '#lecturer');
  await p.waitForTimeout(800);
  await p.selectOption('select[aria-label="Lesson preset"]', 'preset-fiscal-vs-monetary');
  await p.click('text=Load preset');
  await p.click('.modal button.primary');
  await p.waitForTimeout(500);
  await shot(p, 's1-activity');
  await p.click('role=tab[name="2 · Economy"]'); await p.waitForTimeout(400);
  await p.click('text=+ Add shock'); await p.waitForTimeout(500);
  await shot(p, 's2-economy');
  await p.click('role=tab[name="3 · Student controls"]'); await p.waitForTimeout(400);
  await shot(p, 's3-controls');
  await p.click('role=tab[name="4 · Objectives"]'); await p.waitForTimeout(300);
  await p.click('text=Unemployment ≤ 5.5% at the end');
  await p.click('text=No overheating: output gap ≤ 1.5% every quarter');
  await p.waitForTimeout(400);
  await shot(p, 's4-objectives');
  await p.click('role=tab[name="5 · Groups"]'); await p.waitForTimeout(300);
  await shot(p, 's5-groups');
  await p.click('role=tab[name="6 · Preview & export"]'); await p.waitForTimeout(300);
  await shot(p, 's6-export');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('text=⬇ Export student HTML file')]);
  const actPath = OUT + 'activity.html';
  await dl.saveAs(actPath);
  log('exported', dl.suggestedFilename(), fs.statSync(actPath).size);
  const [dlc] = await Promise.all([p.waitForEvent('download'), p.click('text=⬇ Export configuration')]);
  await dlc.saveAs(OUT + 'config.json');
  const [ws] = await Promise.all([p.waitForEvent('popup'), p.click('text=Student worksheet')]);
  await ws.waitForTimeout(400); await ws.screenshot({ path: OUT + 's7-worksheet.png', fullPage: true }); log('worksheet title', await ws.title()); await ws.close();
  const [mg] = await Promise.all([p.waitForEvent('popup'), p.click('text=Marking guide and model answers')]);
  await mg.waitForTimeout(400); await mg.screenshot({ path: OUT + 's8-marking.png', fullPage: true }); await mg.close();

  // live preview round trip
  await p.click('text=▶ Launch preview'); await p.waitForTimeout(500);
  await shot(p, 's9-preview', false);
  await p.click('text=← Return to the Studio'); await p.waitForTimeout(400);
  log('back in studio:', await p.isVisible('h1:has-text("Lecturer Studio")'));

  // ---------------- Student plays the exported file ----------------
  const s = await ctx.newPage(); watch(s, 'student');
  await s.goto('file://' + actPath);
  await s.waitForTimeout(800);
  await shot(s, 'p1-embedded');
  await s.fill('.embedded input[type=text]', 'S1234567');
  await s.click('text=Group C:');
  await s.waitForTimeout(500);
  await s.click('.modal button.primary'); // begin
  await s.waitForTimeout(300);
  // stage: spending up twice, cash down once
  await s.click('.fiscal .btn.dir.up'); await s.click('.fiscal .btn.dir.up');
  await s.click('.rba .btn.dir.down');
  await s.waitForTimeout(300);
  await s.click('text=Advance one quarter');
  await s.waitForTimeout(400);
  await shot(s, 'p2-predict', false);
  for (let i = 0; i < 12; i++) { const o = await s.$('.modal .btn.opt'); if (!o) break; await o.click(); await s.waitForTimeout(80); }
  await s.click('.modal button.primary'); // implement
  await s.waitForTimeout(600);
  const cont = await s.$('.modal button.primary'); if (cont) await cont.click();
  await s.waitForTimeout(400);
  for (let k = 0; k < 4; k++) { const bt = await s.$('button:has-text("Advance four quarters")'); if (!bt || await bt.isDisabled()) break; await bt.click(); await s.waitForTimeout(700); }
  await shot(s, 'p3-done');
  await s.click('text=View report card'); await s.waitForTimeout(600);
  await shot(s, 'p4-report');
  const [rdl] = await Promise.all([s.waitForEvent('download'), s.click('text=Download result (JSON for your lecturer)')]);
  const resPath = OUT + 'result-real.json';
  await rdl.saveAs(resPath);
  const real = JSON.parse(fs.readFileSync(resPath, 'utf8'));
  log('result', real.format, real.activityId, real.group, real.studentId, real.quarters, JSON.stringify(real.understanding.predictions), real.objectives.map((o) => o.met));

  // synthetic results for other groups
  const synth = [];
  ['A', 'B', 'D', 'B'].forEach((g, i) => {
    const r = structuredClone(real);
    r.studentId = 'SYN' + i; r.group = g;
    r.final.unemployment += (i - 1.5) * 0.6; r.final.cpi -= i * 0.2;
    r.series = r.series.map((x) => ({ ...x, unemployment: x.unemployment + (i + 1) * 0.25 * Math.min(1, x.t / 4) }));
    r.understanding.predictions = { right: 3 + i, total: 8 };
    r.understanding.byConcept = { 'ad-shift': { right: i % 2, total: 2 }, transmission: { right: 1, total: 2 }, institutions: { right: 1, total: 1 } };
    r.understanding.misconceptions = i % 2 ? [{ concept: 'ad-shift', prompt: 'curve', answer: 'SRAS shifts right', note: 'A common mistake: the conventional short-run transmission of monetary policy works through spending (AD), not production costs (SRAS).' }] : [];
    r.objectives = r.objectives.map((o, k) => ({ ...o, met: (i + k) % 2 === 0 }));
    if (g === 'B' && i === 3) r.quarters = 5;
    const f = OUT + `result-syn${i}.json`; fs.writeFileSync(f, JSON.stringify(r)); synth.push(f);
  });
  fs.writeFileSync(OUT + 'junk.json', '{"hello":1}');

  // ---------------- Import into the Studio ----------------
  await p.click('role=tab[name="7 · Class results"]'); await p.waitForTimeout(300);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('text=Import result files…')]);
  await fc.setFiles([resPath, ...synth, OUT + 'junk.json']);
  await p.waitForTimeout(800);
  await shot(p, 's10-class');
  log('class rows', await p.$$eval('.tt-summary .tbl tbody tr', (r) => r.length));
  await p.selectOption('.tt-summary select', 'cpi').catch(() => {});
  await p.waitForTimeout(300);
  const [csv] = await Promise.all([p.waitForEvent('download'), p.click('text=Export CSV')]);
  await csv.saveAs(OUT + 'class.csv');
  log('csv lines', fs.readFileSync(OUT + 'class.csv', 'utf8').split('\n').length);

  // import config back
  const [fc2] = await Promise.all([p.waitForEvent('filechooser'), p.click('text=Import activity…')]);
  await fc2.setFiles([actPath]); await p.waitForTimeout(500);
  log('import html ok:', await p.inputValue('.tt-field input[type=text]'));

  // ---------------- Laboratory ----------------
  const l = await ctx.newPage(); watch(l, 'lab');
  await l.goto(DIST + '#lab'); await l.waitForTimeout(1200);
  await shot(l, 'l1-compare');
  log('lab table rows', await l.$$eval('.lab-table tbody tr', (r) => r.map((x) => x.innerText.replace(/\s+/g, ' ').slice(0, 160))));
  await l.click('role=tab[name="Difference from baseline"]'); await l.waitForTimeout(300);
  await shot(l, 'l2-diff');
  await l.click('role=tab[name="Parameter sensitivity"]'); await l.waitForTimeout(1500);
  await shot(l, 'l3-sens');
  log('sens rows', await l.$$eval('.lab-out .tbl tbody tr', (r) => r.map((x) => x.innerText.replace(/\s+/g, ' '))));
  await l.click('role=tab[name="Compare policy paths"]'); await l.waitForTimeout(300);
  await l.selectOption('.lab-setup select >> nth=1', 'policymaker'); await l.waitForTimeout(200);
  await l.click('text=▶ Run all experiments'); await l.waitForTimeout(2500);
  await shot(l, 'l4-policymaker');
  log('pm rows', await l.$$eval('.lab-table tbody tr', (r) => r.map((x) => x.innerText.replace(/\s+/g, ' ').slice(0, 160))));

  // ---------------- Practice ----------------
  const q = await ctx.newPage(); watch(q, 'practice');
  await q.goto(DIST + '#practice'); await q.waitForTimeout(800);
  await shot(q, 'q1-diagram');
  const prompt = await q.textContent('.cx-prompt');
  log('prompt', prompt);
  // solve correctly via controls, using the PROMPTS answer
  await q.selectOption('#cx-vertical-axis', 'Price level');
  await q.selectOption('#cx-horizontal-axis', 'Real GDP');
  // wrong attempt first: choose AD, shift right via keyboard
  await q.click('button[role=radio]:has-text("AD")');
  await q.focus('.cx-handle'); for (let i = 0; i < 5; i++) await q.keyboard.press('ArrowRight');
  await q.waitForTimeout(100);
  // drag test
  const hb = await q.$('.cx-handle .cx-hit'); const bb = await hb.boundingBox();
  await q.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await q.mouse.down(); await q.mouse.move(bb.x + bb.width / 2 + 40, bb.y + bb.height / 2, { steps: 5 }); await q.mouse.up();
  await q.waitForTimeout(100);
  log('shift after drag', await q.getAttribute('.cx-handle', 'aria-valuenow'));
  await q.click('.construct-svg .plot-bg', { position: { x: 30, y: 30 } });
  await q.click('text=Check my diagram'); await q.waitForTimeout(200);
  await shot(q, 'q2-checked');
  await q.click('text=Show the model diagram'); await q.waitForTimeout(200);
  log('model score', await q.textContent('.cx-feedback .score'));
  await shot(q, 'q3-model');
  await q.click('text=Next prompt ▸');
  // gym
  await q.click('role=tab[name="Question gym"]'); await q.waitForTimeout(300);
  const types = {};
  for (let i = 0; i < 40; i++) {
    const kicker = await q.textContent('.gym-card .kicker'); const t = kicker.split(' · ')[0]; types[t] = (types[t] || 0) + 1;
    if (await q.$('.gym-card .opts .btn.opt')) await q.click('.gym-card .opts .btn.opt >> nth=0');
    else if (await q.$('.gym-match select')) { for (const sel of await q.$$('.gym-match select')) await sel.selectOption({ index: 1 }); await q.click('text=Check matches'); }
    else if (await q.$('.gym-seq')) { await q.click('text=Check order'); }
    else if (await q.$('.gym-card textarea')) { await q.fill('.gym-card textarea', 'Aggregate demand rises so firms hire more workers and unemployment falls, but inflation rises.'); await q.click('text=Compare with the model answer'); await q.click('.gym-short .tt-check >> nth=0'); await q.click('text=Record my self-assessment'); }
    if (i === 3) await shot(q, 'q4-gym');
    const n = await q.$('[data-next]'); if (n) await n.click(); else await q.click('text=Skip');
    await q.waitForTimeout(60);
  }
  log('gym types seen', JSON.stringify(types));
  // force a sequence and a match question for screenshots
  await q.selectOption('.gym-filters select >> nth=2', 'sequence'); await q.waitForTimeout(200);
  await q.click('.gym-seq button:not([disabled]) >> nth=0'); await shot(q, 'q5-seq');
  await q.selectOption('.gym-filters select >> nth=2', 'short'); await q.waitForTimeout(200);
  await q.fill('.gym-card textarea', 'A test answer that is long enough to be accepted by the gym.'); await q.click('text=Compare with the model answer'); await shot(q, 'q6-short');
  await shot(q, 'q7-weak');
  // drill
  await q.click('role=tab[name="Prediction drill"]'); await q.waitForTimeout(300);
  for (const fs_ of await q.$$('.drill-q')) { const r = await fs_.$('input[type=radio]'); await r.check(); }
  await q.click('text=Submit predictions'); await q.waitForTimeout(300);
  log('drill', await q.textContent('.drill .score'));
  await shot(q, 'q8-drill');
  const prog = await q.evaluate(() => JSON.parse(localStorage.getItem('cw.progress.v1')).concepts);
  log('concepts recorded', Object.keys(prog).length);

  // mobile layout check
  const m = await ctx.newPage(); watch(m, 'mobile'); await m.setViewportSize({ width: 390, height: 840 });
  for (const sc of ['lecturer', 'lab', 'practice']) { await m.goto(DIST + '#' + sc); await m.waitForTimeout(700); await shot(m, 'm-' + sc); const ov = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2); log('overflow', sc, ov); }

  console.log('ERRORS', JSON.stringify(errs, null, 1));
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
