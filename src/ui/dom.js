// Minimal DOM helpers (no framework).

export function h(tag, attrs, ...children) {
  const svg = SVG_TAGS.has(tag);
  const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
}

const SVG_TAGS = new Set(['svg', 'g', 'path', 'line', 'circle', 'rect', 'text', 'tspan', 'polyline', 'polygon', 'defs', 'marker', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'pattern', 'title', 'filter', 'feGaussianBlur', 'feTurbulence', 'feColorMatrix', 'ellipse', 'use', 'mask']);

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
export function mount(el, ...children) { clear(el); append(el, children); return el; }

// ---------- formatting ----------
export const fmt = {
  pct: (x, d = 1) => (x === null || x === undefined || !isFinite(x) ? '—' : `${x.toFixed(d)}%`),
  pp: (x, d = 1) => (x === null || !isFinite(x) ? '—' : `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(d)} pts`),
  num: (x, d = 1) => (x === null || !isFinite(x) ? '—' : x.toLocaleString('en-AU', { minimumFractionDigits: d, maximumFractionDigits: d })),
  bn: (x) => (x === null || x === undefined || !isFinite(x) ? '—' : `${x < 0 ? '−' : ''}$${Math.abs(Math.round(x)).toLocaleString('en-AU')}bn`),
  signedBn: (x, d = 1) => (!isFinite(x) ? '—' : `${x >= 0 ? '+' : '−'}$${Math.abs(x).toFixed(d)}bn`),
  signed: (x, d = 1, unit = '') => (!isFinite(x) ? '—' : `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(d)}${unit}`),
  money: (x) => (!isFinite(x) ? '—' : '$' + Math.round(x).toLocaleString('en-AU')),
  idx: (x) => (!isFinite(x) ? '—' : x.toFixed(1)),
};

export function download(filename, content, type = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename, style: { display: 'none' } });
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
}

export function readFile(accept = '.json') {
  return new Promise((resolve, reject) => {
    const input = h('input', { type: 'file', accept, multiple: true, style: { display: 'none' } });
    input.addEventListener('change', async () => {
      try {
        const files = [...input.files];
        const texts = await Promise.all(files.map((f) => f.text().then((text) => ({ name: f.name, text }))));
        resolve(texts);
      } catch (e) { reject(e); } finally { input.remove(); }
    });
    document.body.appendChild(input);
    input.click();
  });
}

export const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } },
  keys(prefix) { try { return Object.keys(localStorage).filter((k) => k.startsWith(prefix)); } catch { return []; } },
};

export function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

/** Tiny markdown-light renderer for encyclopaedia/briefings: paragraphs, **bold**, *em*, - lists, $$eq$$ */
export function md(text) {
  const blocks = String(text || '').split(/\n\s*\n/);
  return blocks.map((b) => {
    const t = b.trim();
    if (t.startsWith('$$') && t.endsWith('$$')) return `<div class="eq">${escapeHtml(t.slice(2, -2).trim())}</div>`;
    if (/^(- |\* )/m.test(t) && t.split('\n').every((l) => /^(- |\* )/.test(l.trim()))) {
      return '<ul>' + t.split('\n').map((l) => `<li>${inline(l.trim().slice(2))}</li>`).join('') + '</ul>';
    }
    if (t.startsWith('### ')) return `<h4>${inline(t.slice(4))}</h4>`;
    if (t.startsWith('## ')) return `<h3>${inline(t.slice(3))}</h3>`;
    return `<p>${inline(t).replace(/\n/g, '<br>')}</p>`;
  }).join('');
}
function inline(s) {
  return escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\$\$(.+?)\$\$/g, '<span class="eq-inline">$1</span>');
}

let reducedMQ;
export function prefersReducedMotion(settings) {
  if (settings?.reducedMotion) return true;
  // one MediaQueryList for the session: matchMedia allocates a new object per call, and the living
  // map asks every frame
  try { reducedMQ ??= window.matchMedia('(prefers-reduced-motion: reduce)'); return !!reducedMQ.matches; } catch { return false; }
}

export function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
