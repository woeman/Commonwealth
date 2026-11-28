// Application shell: screens, settings, progress, modals, toasts.
import { h, mount, store, $ } from './dom.js';

const SETTINGS_KEY = 'cw.settings.v1';
const PROGRESS_KEY = 'cw.progress.v1';

export const DEFAULT_SETTINGS = {
  textScale: 1, reducedMotion: false, highContrast: false, explanation: 'plain', predictions: true,
  hints: true, feedback: true, sound: false, language: '', theme: 'auto', speed: 1, transmission: true,
};

class App {
  constructor() {
    this.screens = {};
    this.settings = { ...DEFAULT_SETTINGS, ...store.get(SETTINGS_KEY, {}) };
    this.progress = store.get(PROGRESS_KEY, null) || { missions: {}, concepts: {}, achievements: {}, predictions: { right: 0, total: 0 }, studentId: '' };
    this.cleanup = null;
    this.embedded = null;      // lecturer-exported activity (locked settings)
  }
  register(name, fn) { this.screens[name] = fn; }
  go(name, params = {}) {
    if (this.cleanup) { try { this.cleanup(); } catch (e) { console.error(e); } this.cleanup = null; }
    const root = $('#app');
    mount(root);
    root.className = 'screen screen-' + name;
    window.scrollTo(0, 0);
    this.current = { name, params };
    const fn = this.screens[name];
    if (!fn) { root.appendChild(h('p', null, 'Unknown screen ' + name)); return; }
    this.cleanup = fn(root, params, this) || null;
    const focus = root.querySelector('[data-autofocus]') || root.querySelector('h1, h2');
    if (focus) { focus.setAttribute('tabindex', '-1'); focus.focus({ preventScroll: true }); }
  }
  saveSettings() { store.set(SETTINGS_KEY, this.settings); this.applySettings(); }
  applySettings() {
    const r = document.documentElement;
    r.style.setProperty('--scale', String(this.settings.textScale));
    r.dataset.contrast = this.settings.highContrast ? 'high' : 'normal';
    r.dataset.motion = this.settings.reducedMotion ? 'reduced' : 'full';
    if (this.settings.theme === 'auto') delete r.dataset.theme; else r.dataset.theme = this.settings.theme;
  }
  /** Settings locked by an embedded lecturer activity win over the student's own. */
  setting(key) {
    if (this.embedded?.locks && key in this.embedded.locks) return this.embedded.locks[key];
    return this.settings[key];
  }
  saveProgress() { store.set(PROGRESS_KEY, this.progress); }
  recordConcept(slug, correct) {
    if (!slug) return;
    const c = this.progress.concepts[slug] || (this.progress.concepts[slug] = { right: 0, wrong: 0, last: 0 });
    if (correct) c.right++; else c.wrong++;
    c.last = Date.now();
    this.saveProgress();
  }
  unlock(id, title) {
    if (this.progress.achievements[id]) return false;
    this.progress.achievements[id] = { at: Date.now() };
    this.saveProgress();
    toast(`Achievement unlocked: ${title}`, 'gold');
    sound('achieve', this);
    return true;
  }
}

export const app = new App();

// ---------------- modal ----------------
export function modal(content, { title, wide, onClose, closable = true, className } = {}) {
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); prevFocus?.focus?.(); onClose?.(); };
  const onKey = (e) => { if (e.key === 'Escape' && closable) close(); if (e.key === 'Tab') trapFocus(e, box); };
  const prevFocus = document.activeElement;
  const box = h('div', { class: 'modal' + (wide ? ' wide' : '') + (className ? ' ' + className : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Dialog' },
    title ? h('header', { class: 'modal-head' }, h('h2', null, title), closable ? h('button', { class: 'icon-btn', 'aria-label': 'Close', onClick: close }, '✕') : null) : null,
    h('div', { class: 'modal-body' }, content));
  const overlay = h('div', { class: 'overlay', onClick: (e) => { if (e.target === overlay && closable) close(); } }, box);
  document.body.appendChild(overlay);
  document.addEventListener('keydown', onKey);
  setTimeout(() => { const f = box.querySelector('[data-autofocus], button:not(.icon-btn), input, select'); f?.focus(); }, 30);
  return { close, box };
}
function trapFocus(e, box) {
  const f = [...box.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

export function toast(text, kind = '') {
  let host = $('#toasts');
  if (!host) { host = h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.appendChild(host); }
  const t = h('div', { class: 'toast ' + kind }, text);
  host.appendChild(t);
  setTimeout(() => t.classList.add('out'), 3600);
  setTimeout(() => t.remove(), 4200);
}

export function confirmBox(text, yesLabel = 'Yes', noLabel = 'Cancel') {
  return new Promise((resolve) => {
    const m = modal(h('div', null, h('p', null, text), h('div', { class: 'row end' },
      h('button', { class: 'btn ghost', onClick: () => { m.close(); resolve(false); } }, noLabel),
      h('button', { class: 'btn primary', 'data-autofocus': true, onClick: () => { m.close(); resolve(true); } }, yesLabel))), { title: 'Please confirm' });
  });
}

// ---------------- procedural sound (optional, off by default) ----------------
let actx = null;
export function sound(kind, a = app) {
  if (!a.settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    const f = { click: 520, advance: 330, achieve: 660, warn: 196, good: 440 }[kind] || 400;
    o.type = kind === 'warn' ? 'sawtooth' : 'sine';
    o.frequency.value = f;
    g.gain.value = 0.0001;
    o.connect(g); g.connect(actx.destination);
    const t = actx.currentTime;
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'achieve' ? 0.6 : 0.18));
    if (kind === 'achieve') o.frequency.exponentialRampToValueAtTime(990, t + 0.4);
    o.start(t); o.stop(t + 0.65);
  } catch { /* audio unavailable */ }
}

// ---------------- glossary popovers ----------------
let glossaryRef = [];
export function setGlossary(g) { glossaryRef = g || []; }
export function term(id, text) {
  return h('button', { class: 'term', type: 'button', 'data-term': id, onClick: (e) => { e.stopPropagation(); showTerm(id); } }, text || (glossaryRef.find((g) => g.id === id)?.term ?? id));
}
export function showTerm(id) {
  const g = glossaryRef.find((x) => x.id === id);
  if (!g) { toast('Glossary entry coming soon: ' + id); return; }
  const lang = app.settings.language;
  const tr = lang && g.translations?.[lang];
  modal(h('div', { class: 'glossary-card' },
    tr ? h('p', { class: 'translation' }, h('strong', null, g.term), ' · ', tr, h('span', { class: 'flag' }, ' machine draft — needs human verification')) : null,
    h('h3', null, 'Plain English'), h('p', null, g.plain),
    h('h3', null, 'University definition'), h('p', null, g.university),
    g.example ? [h('h3', null, 'Australian example'), h('p', null, g.example)] : null,
    g.misconception ? h('p', { class: 'callout warn' }, h('strong', null, 'Common mistake: '), g.misconception) : null,
    g.related?.length ? h('p', { class: 'related' }, 'Related: ', g.related.map((r) => term(r))) : null,
  ), { title: g.term });
}
