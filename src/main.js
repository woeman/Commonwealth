// Entry point: registers screens, applies settings, detects an embedded lecturer activity.
import { app, setGlossary } from './ui/app.js';
import { h, $ } from './ui/dom.js';
import { menuScreen } from './ui/menu.js';
import { campaignScreen } from './ui/campaign.js';
import { foundationsScreen } from './ui/foundations.js';
import { reportScreen } from './ui/report.js';
import { settingsScreen, savesScreen, encyclopaediaScreen, lessonScreen, embeddedScreen, comingSoon } from './ui/screens.js';
import * as command from './ui/command.js';
import * as lecturer from './ui/lecturer.js';
import * as lab from './ui/lab.js';
import * as practice from './ui/practice.js';
import * as mainstreet from './ui/mainstreet/index.js';
import { GLOSSARY } from './content/glossary.js';
import './engine/ext/index.js';
import { asset } from './assets/registry.js';

// Capture pristine document for "export standalone activity" before anything mutates the DOM.
window.__CW_SOURCE__ = window.__CW_SOURCE__ || document.documentElement.outerHTML;

const COMMAND_SCREENS = new Set(['setup', 'command', 'historical', 'lab', 'lecturer', 'menu', 'saves']);

function boot() {
  setGlossary(GLOSSARY);
  app.register('menu', menuScreen);
  app.register('campaign', campaignScreen);
  app.register('foundations', foundationsScreen);
  app.register('report', reportScreen);
  app.register('settings', settingsScreen);
  app.register('saves', savesScreen);
  app.register('encyclopaedia', encyclopaediaScreen);
  app.register('lesson', lessonScreen);
  app.register('embedded', embeddedScreen);
  for (const name of ['setup', 'command', 'historical', 'lab', 'lecturer', 'practice']) app.register(name, comingSoon(name));
  for (const mod of [command, lecturer, lab, practice, mainstreet]) { try { mod.register?.(app); } catch (e) { console.error(e); } }

  // Visual identity follows the screen: command (navy/gold) or foundations (parchment).
  const go = app.go.bind(app);
  app.go = (name, params) => {
    document.documentElement.dataset.mode = COMMAND_SCREENS.has(name) ? 'command' : 'foundations';
    go(name, params);
  };
  app.applySettings();
  // Expose key art to CSS (page backdrops); absent art simply leaves the variable unset.
  const splash = asset('branding.splash');
  if (splash) document.documentElement.style.setProperty('--art-splash', `url("${splash}")`);

  let embed = null;
  try { embed = JSON.parse($('#cw-embed')?.textContent || 'null'); } catch { embed = null; }
  if (embed && embed.format === 'commonwealth-activity') {
    app.embedded = embed;
    app.go('embedded');
  } else {
    const hash = location.hash.replace('#', '');
    app.go(hash && app.screens[hash] && !['foundations', 'report', 'command'].includes(hash) ? hash : 'menu');
  }
}

window.addEventListener('hashchange', () => {
  const name = location.hash.replace('#', '');
  if (!app.embedded && app.screens[name] && !['foundations', 'report', 'command'].includes(name) && app.current?.name !== name) app.go(name);
});

window.addEventListener('error', (e) => {
  const host = document.getElementById('toasts') || document.body;
  if (host && !document.querySelector('.fatal')) {
    console.error(e.error || e.message);
  }
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
export { h };
