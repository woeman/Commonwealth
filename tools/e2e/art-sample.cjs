// Art Pack 02 integration sample: one building family (detached houses) and one calibration crop.
//   node tools/art/build-harness.mjs && node tools/e2e/art-sample.cjs
//   SHOTS=dir saves screenshots; WRITE_SAMPLE=1 rewrites tests/fixtures/art/ from the placeholder;
//   SAMPLE_DIR=dir checks a real delivery (houses-sheet.webp, houses-pad.webp) instead of the placeholder.
//
// 1. the placeholder sample (the procedural houses re-cut into the Art Pack 02 layout) passes the
//    delivery checks; a mirrored copy fails the light check and a shifted copy fails the anchor check
// 2. the real world renderer draws the sheet so each stage lands where the placeholder did
// 3. a calibration crop of the living-v1 painting at phone width, with anchor, box, 30-degree
//    footprint and key-light overlays, at the overview scale and at the camera's maximum zoom
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = (process.env.SHOTS || '/tmp/claude-0/shots-art') + '/';
const HARNESS = 'file://' + path.resolve(__dirname, '../../dist/art-calibration.html');
const FIX = path.resolve(__dirname, '../../tests/fixtures/art/sprites/buildings');
fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) failures++; };
const toUrl = (file) => 'data:image/' + (file.endsWith('.png') ? 'png' : 'webp') + ';base64,' + fs.readFileSync(file).toString('base64');
const save = (file, dataUrl) => fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));

(async () => {
  const b = await chromium.launch();
  const page = async (viewport = { width: 1200, height: 900 }, dpr = 1) => {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: dpr });
    const p = await ctx.newPage();
    p.errs = [];
    p.on('pageerror', (e) => p.errs.push(e.message));
    p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text()));
    await p.goto(HARNESS); await p.waitForSelector('body[data-ready="1"]', { state: 'attached' });
    return p;
  };
  const p = await page();

  // ---- the sample files
  let sheetUrl, padUrl;
  if (process.env.SAMPLE_DIR) {
    sheetUrl = toUrl(path.join(process.env.SAMPLE_DIR, 'houses-sheet.webp'));
    padUrl = toUrl(path.join(process.env.SAMPLE_DIR, 'houses-pad.webp'));
    console.log('checking delivery in ' + process.env.SAMPLE_DIR);
  } else {
    if (process.env.WRITE_SAMPLE || !fs.existsSync(path.join(FIX, 'houses-sheet.webp'))) {
      const s = await p.evaluate(() => window.cwArt.placeholder());
      console.log(`placeholder structures lowered ${s.structureOffsetPx} px so their ground line meets the anchor`);
      fs.mkdirSync(FIX, { recursive: true });
      save(path.join(FIX, 'houses-sheet.webp'), s.sheet); save(path.join(FIX, 'houses-pad.webp'), s.pad);
      console.log('wrote placeholder sample to ' + FIX);
    }
    sheetUrl = toUrl(path.join(FIX, 'houses-sheet.webp'));
    padUrl = toUrl(path.join(FIX, 'houses-pad.webp'));
  }
  const urls = { 'sprite.bld.houses': sheetUrl, 'sprite.bld.houses.pad': padUrl };

  // ---- 1. delivery checks, and proof that they catch bad files
  const rs = await p.evaluate((u) => window.cwArt.analyse(u, 'sprite.bld.houses'), sheetUrl);
  const rp = await p.evaluate((u) => window.cwArt.analyse(u, 'sprite.bld.houses.pad'), padUrl);
  check(rs.ok, `structure sheet ${rs.size.join('×')} passes the delivery checks` + (rs.errors.length ? ': ' + rs.errors.join(' | ') : ''));
  check(rp.ok, `pad sheet ${rp.size.join('×')} passes the delivery checks` + (rp.errors.length ? ': ' + rp.errors.join(' | ') : ''));
  for (const w of [...rs.warnings, ...rp.warnings]) console.log('warn ' + w);
  const mirrored = await p.evaluate(async (u) => window.cwArt.analyse(await window.cwArt.transform(u, 'mirror'), 'sprite.bld.houses'), sheetUrl);
  console.log(`info light score (shading steps, +1 = all from the left): sample ${rs.lightScore.toFixed(2)}, mirrored ${mirrored.lightScore.toFixed(2)}`);
  check(rs.lightScore > 0 && mirrored.lightScore < 0, 'the sample is lit from the left and its mirror image reads as lit from the right');
  const shifted = await p.evaluate(async (u) => window.cwArt.analyse(await window.cwArt.transform(u, 'shift'), 'sprite.bld.houses'), sheetUrl);
  check(!shifted.ok && shifted.errors.some((e) => /anchor|padding/.test(e)), 'a sheet drawn 6 px off its anchor is rejected');

  // ---- 2. the renderer puts every cell's anchor pixel exactly on the site (marker sheet), and the
  //         sample sits where the procedural placeholder did (informational: the art may differ)
  const ac = await p.evaluate(() => window.cwArt.anchorCheck());
  const worst = ac.reduce((m, r) => Math.max(m, r.found ? Math.hypot(r.dx, r.dy) : 99), 0);
  check(ac.every((r) => r.found) && worst <= 0.35, `anchor marker lands on the site in all ${ac.length} stage × variant × scale draws (worst ${worst.toFixed(2)} mpx)`);
  const al = await p.evaluate((u) => window.cwArt.alignment(u), urls);
  for (const r of al) console.log(`info ${r.stage}: sample vs placeholder centre dx ${r.dx?.toFixed(2)} mpx, base ${r.dBottom?.toFixed(2)} mpx; sample ${r.sheet?.w.toFixed(1)}×${r.sheet?.h.toFixed(1)}, placeholder ${r.proc?.w.toFixed(1)}×${r.proc?.h.toFixed(1)} mpx`);
  check(al.every((r) => r.proc && r.sheet && Math.abs(r.dx) <= 3.5 && Math.abs(r.dBottom) <= 3), 'every stage of the sample overlaps the placeholder footprint (within 3.5 mpx)');

  // ---- 3. calibration crop at phone width (390 css px, 3x): the suburb sites res-se-1, -3 and -6
  const phone = await page({ width: 390, height: 844 }, 3);
  const fitScale = 390 / 1586;                              // the living map fitted to a phone's width
  for (const [name, z] of [['overview', 1], ['zoom-2x', 2], ['zoom-max', 4]]) {
    const scale = fitScale * z, rect = [866 - 195 / scale, 652 - 70 / scale, 390 / scale, 140 / scale];
    const r = await phone.evaluate(([u, rc, sc]) => window.cwArt.crop({ urls: u, rect: rc, scale: sc, overlay: false }), [urls, rect, scale]);
    await phone.screenshot({ path: OUT + `art-houses-phone-${name}.png`, clip: { x: 0, y: 0, width: 390, height: 140 } });
    console.log(`info ${name}: houses drawn ${r.houseCssPx[0].toFixed(1)}×${r.houseCssPx[1].toFixed(1)} css px (sheets used: ${r.sheetsUsed.join(', ') || 'none'})`);
    if (name === 'zoom-max') check(r.sheetsUsed.length === 2 && r.houseCssPx[0] >= 30, `at maximum zoom a house cluster is ${r.houseCssPx[0].toFixed(0)} css px wide on a phone (readable target 30+)`);
  }
  // every stage side by side on open grass south-west of the suburb, at maximum phone zoom, with overlays
  const strip = { x0: 640, y: 700, dx: 48 };
  const sc = fitScale * 4, srect = [strip.x0 - 30, strip.y - 45, 390 / sc, 60];
  const r2 = await phone.evaluate(([u, rc, s2, st]) => window.cwArt.crop({ urls: u, rect: rc, scale: s2, overlay: true, strip: st, background: '#7f9a52' }), [urls, srect, sc, strip]);
  await phone.screenshot({ path: OUT + 'art-houses-phone-stages.png', clip: { x: 0, y: 0, width: 390, height: 60 * sc } });
  await phone.evaluate(([u, rc, s2, st]) => window.cwArt.crop({ urls: u, rect: rc, scale: s2, overlay: false, strip: st, background: '#7f9a52' }), [urls, srect, sc, strip]);
  await phone.screenshot({ path: OUT + 'art-houses-phone-stages-clean.png', clip: { x: 0, y: 0, width: 390, height: 60 * sc } });
  console.log('info stage strip: ' + r2.sites.map((s) => `${s.stage}${s.idle ? ' (idle)' : ''}`).join(', '));
  const desk = await page({ width: 1200, height: 400 }, 2);
  const drect = [strip.x0 - 30, strip.y - 40, 370, 56];
  await desk.evaluate(([u, rc, st]) => window.cwArt.crop({ urls: u, rect: rc, scale: 3, overlay: true, strip: st, background: '#7f9a52' }), [urls, drect, strip]);
  await desk.screenshot({ path: OUT + 'art-houses-stages-3x.png', clip: { x: 0, y: 0, width: 1110, height: 168 } });
  await desk.evaluate(([rc, st]) => window.cwArt.crop({ urls: null, rect: rc, scale: 3, overlay: false, strip: st, background: '#7f9a52' }), [drect, strip]);
  await desk.screenshot({ path: OUT + 'art-houses-stages-3x-procedural.png', clip: { x: 0, y: 0, width: 1110, height: 168 } });

  for (const pg of [p, phone, desk]) check(pg.errs.length === 0, 'no page errors' + (pg.errs.length ? ': ' + pg.errs.join(' | ') : ''));
  await b.close();
  console.log(failures ? `\n${failures} FAILED` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
