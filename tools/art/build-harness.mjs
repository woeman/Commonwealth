// Builds dist/art-calibration.html: the art calibration harness (tools/art/harness.js) with the
// living-v1 painting embedded. Developer tool for Art Pack 02 reviews; not shipped with the game.
//   node tools/art/build-harness.mjs
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = join(root, 'dist', 'art-calibration.html');
const painting = 'data:image/webp;base64,' + readFileSync(join(root, 'assets/maps/australia-living-economy.webp')).toString('base64');
const plugin = {
  name: 'cw-assets',
  setup(b) {
    b.onResolve({ filter: /^cw:asset-data$/ }, () => ({ path: 'asset-data', namespace: 'cw-assets' }));
    b.onLoad({ filter: /.*/, namespace: 'cw-assets' }, () => ({ contents: 'export default ' + JSON.stringify({ 'map.livingEconomy': painting }) + ';', loader: 'js' }));
  },
};
const res = await esbuild.build({ entryPoints: [join(root, 'tools/art/harness.js')], bundle: true, format: 'iife', write: false, target: ['es2020'], plugins: [plugin], charset: 'utf8' });
const html = `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Art calibration</title><style>html,body{margin:0;background:#1b1f26;color:#eee;font:14px system-ui}#stage canvas{display:block;max-width:none}</style></head>
<body><div id="stage"></div><script>${res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log('built ' + out);
