// Produces dist/commonwealth-artifact.html: the same build without the <html>/<head>/<body> wrapper,
// for hosts that supply their own document skeleton.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(resolve(root, 'dist/commonwealth.html'), 'utf8');
const head = html.slice(html.indexOf('<head>') + 6, html.indexOf('</head>'));
const body = html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'));
const keep = head.replace(/<meta charset="utf-8">\s*/, '').replace(/<meta name="viewport"[^>]*>\s*/, '');
writeFileSync(resolve(root, 'dist/commonwealth-artifact.html'), keep.trim() + '\n' + body.trim() + '\n');
console.log('wrote dist/commonwealth-artifact.html');
