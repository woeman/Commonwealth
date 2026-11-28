// Printable student worksheet and lecturer marking guide (plain HTML documents).
import { esc, objectiveText, indLabel, INSTRUMENTS } from './common.js';
import { EVENT_BY_ID } from '../../engine/events.js';
import { LAG_PRESETS } from '../../engine/params.js';
import { DIAGRAM_LABELS } from '../foundations.js';

const list = (items, tag = 'ul') => (items?.length ? `<${tag}>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>` : '<p class="small">None.</p>');
const instLabel = (ids) => (ids?.length ? ids.map((i) => INSTRUMENTS.find((x) => x.id === i)?.label || i).join(', ') : 'none (observe only)');
const meta = (cfg, tail) => [cfg.course, cfg.lecturer, tail].filter(Boolean).map(esc).join(' · ');
const lines = (n) => Array.from({ length: n }, () => '<div class="line"></div>').join('');

function startTable(cfg) {
  const i = cfg.init;
  return `<table><tr><th>Real GDP growth</th><th>Inflation</th><th>Unemployment</th><th>Cash rate</th></tr>
<tr><td>${i.growth}%</td><td>${i.inflationAnnual}%</td><td>${i.unemployment}%</td><td>${i.cash}%</td></tr></table>
<p class="small">These starting values are fictional teaching values, not official statistics.</p>`;
}
function shocksText(cfg) {
  if (!cfg.scripted?.length) return 'No scripted shocks.';
  return cfg.scripted.map((s) => `${EVENT_BY_ID[s.id]?.title || s.id} from quarter ${s.t} (magnitude ${s.mag}, about ${s.dur} quarters)`).join('; ') + '.';
}

export function worksheetHTML(cfg) {
  const groups = cfg.groupsOn && cfg.groups?.length;
  const rows = Array.from({ length: Math.min(cfg.duration, 16) + 1 }, (_, t) => `<tr><td>${t}</td><td></td><td></td><td></td><td></td><td></td></tr>`).join('');
  return `
<h1>${esc(cfg.title)}</h1>
<p class="meta">${meta(cfg, 'COMMONWEALTH: The Dismal Science · Student activity sheet')}</p>
<div class="box">Name or student ID: ______________________________ ${groups ? '&nbsp; Group: ______' : ''} &nbsp; Date: ____________</div>
${cfg.description ? `<p>${esc(cfg.description)}</p>` : ''}
<h2>Learning objectives</h2>${list(cfg.learningObjectives)}
<h2>Starting point</h2>${startTable(cfg)}
<p>You will run the economy for <strong>${cfg.duration} quarters</strong>. Policy instruments available: <strong>${esc(instLabel(cfg.instruments))}</strong>.</p>
${groups ? `<h2>Groups</h2><table><tr><th>Group</th><th>Task</th><th>Instruments</th></tr>${cfg.groups.map((g) => `<tr><td>${esc(g.id)}</td><td>${esc(g.label)}${g.note ? '<br><span class="small">' + esc(g.note) + '</span>' : ''}</td><td>${esc(instLabel(g.instruments))}</td></tr>`).join('')}</table><p class="small">Every group faces exactly the same economy and the same shocks, so differences in outcomes come from policy.</p>` : ''}
<h2>Instructions</h2>${list(cfg.instructions, 'ol')}
<h2>Before you start: predictions</h2>
<table><tr><th>If you use your main policy instrument…</th><th>Increase / decrease / no change</th><th>Why?</th></tr>
${['Household consumption', 'Business investment', 'Aggregate demand (shift left or right?)', 'Real GDP', 'Cyclical unemployment', 'The price level'].map((x) => `<tr><td>${x}</td><td></td><td style="width:45%"></td></tr>`).join('')}</table>
<h2>Record your results</h2>
<table><tr><th>Quarter</th><th>GDP growth %</th><th>Inflation %</th><th>Unemployment %</th><th>Cash rate %</th><th>Policy change made</th></tr>${rows}</table>
<h2>Discussion questions</h2>
${(cfg.discussionQuestions || []).map((q, i) => `<p><strong>${i + 1}.</strong> ${esc(q)}</p>${lines(4)}`).join('') || '<p class="small">None.</p>'}
<h2>Submitting your work</h2>
<p>At the end of the activity, open the report card and choose <em>Download result (JSON for your lecturer)</em>. Submit that file as instructed. The activity runs entirely in your browser; nothing is uploaded automatically.</p>`;
}

export function markingGuideHTML(cfg) {
  const lag = LAG_PRESETS[cfg.lags]?.label || cfg.lags;
  return `
<h1>Marking guide: ${esc(cfg.title)}</h1>
<p class="meta">${meta(cfg, 'For the lecturer and tutors. Do not distribute to students.')}</p>
<h2>Scenario summary</h2>
${startTable(cfg)}
<table>
<tr><th>Duration</th><td>${cfg.duration} quarters</td></tr>
<tr><th>Random seed</th><td>${cfg.seed} (every student sees identical shocks)</td></tr>
<tr><th>Policy lags</th><td>${esc(lag)}</td></tr>
<tr><th>Scripted shocks</th><td>${esc(shocksText(cfg))}</td></tr>
<tr><th>Instruments</th><td>${esc(instLabel(cfg.instruments))}</td></tr>
<tr><th>Diagrams</th><td>${esc((cfg.diagrams || []).map((d) => DIAGRAM_LABELS[d] || d).join(', '))}</td></tr>
<tr><th>Settings</th><td>Predictions ${cfg.predictions ? 'required' : 'off'} · hints ${cfg.hints ? 'on' : 'off'} · feedback ${cfg.feedback ? 'on' : 'off'} · explanations ${cfg.requireExplanations ? 'required' : 'optional'}</td></tr>
</table>
<h2>Learning objectives</h2>${list(cfg.learningObjectives)}
<h2>Economic objectives (auto-checked in each result file)</h2>
${cfg.objectives?.length ? `<table><tr><th>Objective</th><th>Test</th><th>Weight</th></tr>${cfg.objectives.map((o) => `<tr><td>${esc(o.text || objectiveText(o))}</td><td>${esc(indLabel(o.metric))} ${esc(o.op)} ${esc(Array.isArray(o.value) ? o.value.join('–') : o.value)} (${esc(o.when)})</td><td>${o.weight ?? 1}</td></tr>`).join('')}</table>
<p class="small">Economic outcomes measure performance, not understanding. A student can reason well and still miss an objective after a shock; judge understanding from predictions and written answers.</p>` : '<p class="small">No automatic objectives: free exploration.</p>'}
<h2>Model answers and marking criteria</h2>
${(cfg.markingGuide || []).map((m, i) => `<div class="box"><p><strong>Q${i + 1}. ${esc(m.question)}</strong></p><p><em>Model answer:</em> ${esc(m.modelAnswer)}</p>${m.criteria?.length ? `<ul class="crit">${m.criteria.map((c) => `<li><span class="cb"></span>${esc(c)}</li>`).join('')}</ul>` : ''}</div>`).join('') || '<p class="small">No marking guide entries yet. Add them in the Studio.</p>'}
<h2>Discussion questions</h2>${list(cfg.discussionQuestions, 'ol')}
${cfg.groupsOn && cfg.groups?.length ? `<h2>Controlled experiment</h2><p>Groups: ${cfg.groups.map((g) => `<strong>${esc(g.id)}</strong> ${esc(g.label)} (${esc(instLabel(g.instruments))})`).join('; ')}. Import the result files into the Studio's Class results tab to compare outcomes by group.</p>` : ''}
<p class="small">Note: a locally run HTML activity is suitable for classroom practice and formative work. It cannot provide secure or tamper-proof assessment.</p>`;
}
