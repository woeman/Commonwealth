// Shared helpers for the teaching tools (Lecturer Studio, Laboratory, Practice Room).
import { h } from '../dom.js';
import { INDICATORS } from '../../engine/indicators.js';
import { FOUNDATIONS_INSTRUMENTS } from '../../engine/policies.js';

let uid = 0;
export const nextId = (p = 'tt') => `${p}-${++uid}`;

/** Annual (year-ended) inflation → the engine's annualised quarterly calibration input, and back. */
export const toEngineInfl = (annual) => +(400 * (Math.pow(1 + annual / 100, 0.25) - 1)).toFixed(3);
export const fromEngineInfl = (q) => +((Math.pow(1 + q / 400, 4) - 1) * 100).toFixed(2);

export const INSTRUMENTS = FOUNDATIONS_INSTRUMENTS;
export const LAB_CONDITIONS = [
  ['confC', 'Household confidence'], ['confB', 'Business confidence'], ['exports', 'Export demand'],
  ['importPrice', 'Import prices'], ['costs', 'Production costs'], ['productivity', 'Productivity'], ['labour', 'Labour supply'],
];

/** Indicators that exist in the Foundations profile, for objective metrics and charts. */
export const F_INDICATORS = INDICATORS.filter((i) => i.level === 'foundations').map(({ id, label, unit }) => ({ id, label, unit }));
export const IND_LABEL = Object.fromEntries(INDICATORS.map(({ id, label, unit }) => [id, { label, unit }]));
export const indLabel = (id) => {
  if (!id) return '';
  if (id.startsWith('change:')) return 'Change in ' + (IND_LABEL[id.slice(7)]?.label || id.slice(7)).toLowerCase() + ' (pts)';
  if (id.startsWith('pctChange:')) return '% change in ' + (IND_LABEL[id.slice(10)]?.label || id.slice(10)).toLowerCase();
  return IND_LABEL[id]?.label || id;
};
export const OPS = [['<=', 'at most'], ['>=', 'at least'], ['<', 'below'], ['>', 'above'], ['between', 'between']];
export const WHENS = [['final', 'in the final quarter'], ['all', 'in every quarter'], ['any', 'in at least one quarter'], ['average', 'on average']];

export function objectiveText(o) {
  const op = OPS.find((x) => x[0] === o.op)?.[1] || o.op;
  const when = WHENS.find((x) => x[0] === o.when)?.[1] || o.when;
  const v = o.op === 'between' ? `${o.value[0]} and ${o.value[1]}` : `${o.value}`;
  return `${indLabel(o.metric)} ${op} ${v} ${when}`;
}

// ---------- small form builders (every control gets a visible label) ----------
export function field(label, control, help) {
  const id = control.id || (control.id = nextId('f'));
  return h('div', { class: 'tt-field' }, h('label', { for: id }, label), control, help ? h('span', { class: 'muted small' }, help) : null);
}
export function numInput(value, onChange, { min, max, step = 'any', width } = {}) {
  return h('input', { type: 'number', value, min, max, step, style: width ? { width } : null, onChange: (e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) onChange(v); } });
}
export function textInput(value, onInput, attrs = {}) {
  return h('input', { type: 'text', value: value ?? '', ...attrs, onInput: (e) => onInput(e.target.value) });
}
export function select(options, value, onChange, attrs = {}) {
  return h('select', { ...attrs, onChange: (e) => onChange(e.target.value) },
    options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: String(v) === String(value) }, l); }));
}
export function checkbox(label, checked, onChange, attrs = {}) {
  return h('label', { class: 'tt-check' }, h('input', { type: 'checkbox', checked: !!checked, ...attrs, onChange: (e) => onChange(e.target.checked) }), ' ', label);
}

// ---------- statistics ----------
export const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'number' ? (Number.isFinite(v) ? String(+v.toFixed(4)) : '') : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const toCSV = (rows) => rows.map((r) => r.map(csvCell).join(',')).join('\n');

export function shuffle(arr, rnd = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Open a printable HTML document in a new window; fall back to downloading it. */
export function openPrintView(title, bodyHtml, download) {
  const doc = `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body>${bodyHtml}<p class="noprint"><button onclick="window.print()">Print / save as PDF</button></p></body></html>`;
  let w = null;
  try { w = window.open('', '_blank'); } catch { w = null; }
  if (w && w.document) { w.document.open(); w.document.write(doc); w.document.close(); return w; }
  download?.(title.replace(/[^\w-]+/g, '_') + '.html', doc, 'text/html');
  return null;
}
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PRINT_CSS = `
body{font-family:Georgia,"Times New Roman",serif;color:#111;max-width:780px;margin:24px auto;padding:0 18px;line-height:1.45}
h1{font-size:1.6rem;margin:0 0 4px}h2{font-size:1.15rem;border-bottom:1px solid #999;padding-bottom:3px;margin-top:22px}
.meta{color:#444;font-size:.9rem}.box{border:1px solid #888;border-radius:6px;padding:10px 12px;margin:10px 0}
table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #888;padding:5px 7px;text-align:left;font-size:.9rem;vertical-align:top}
th{background:#eee}.line{border-bottom:1px solid #999;height:26px}.crit li{margin:3px 0}.small{font-size:.82rem;color:#444}
.cb{display:inline-block;width:12px;height:12px;border:1px solid #333;margin-right:6px;vertical-align:-1px}
@media print{.noprint{display:none}body{margin:0 auto}h2{break-after:avoid}.box,table{break-inside:avoid}}`;
