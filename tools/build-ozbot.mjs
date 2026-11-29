// Bundles the OzBot shared economy (src/ozbot/ plus the engine it wraps) into two single files for hosts
// that are not part of this repository, such as the OzBot map hub:
//   dist/ozbot-economy.mjs      ES module:  import { SharedEconomy } from './ozbot-economy.mjs'
//   dist/ozbot-economy.js       plain script for file:// pages: defines the global OzEconomy
// No runtime dependencies, no network. Usage: node tools/build-ozbot.mjs [--dev]
import * as esbuild from 'esbuild';
import { statSync } from 'node:fs';
const minify = !process.argv.includes('--dev');
const common = { entryPoints: ['src/ozbot/index.js'], bundle: true, minify, target: 'es2020', legalComments: 'none' };
await esbuild.build({ ...common, format: 'esm', outfile: 'dist/ozbot-economy.mjs' });
await esbuild.build({ ...common, format: 'iife', globalName: 'OzEconomy', outfile: 'dist/ozbot-economy.js' });
for (const f of ['dist/ozbot-economy.mjs', 'dist/ozbot-economy.js']) console.log(`${f} ${(statSync(f).size / 1e3).toFixed(0)} kB`);
