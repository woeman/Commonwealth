// Animated economic stories: chain → participant mapping and preview-driven flow sizing (no DOM).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/engine/sim.js';
import { CHAINS } from '../src/content/transmission.js';
import { storyScript, beatFor, measuresFrom, evidenceFromPreview, flowSize, chainStance, ACTORS, MEASURES, amountText, modelSentence } from '../src/ui/stories/script.js';

const chain = (id) => CHAINS.find((c) => c.id === id);
function staged(changes, scenario = {}) {
  const sim = new Simulation({ profile: 'foundations', ...scenario });
  sim.stage(changes);
  return { sim, ev: evidenceFromPreview(sim, sim.preview()) };
}
const flowsOf = (frame, from, to) => frame.flows.filter((f) => f.from === from && f.to === to);

test('every step of every chain maps to known participants and measures', () => {
  for (const c of CHAINS) {
    for (const step of c.steps) {
      const b = beatFor(c, step);
      assert.ok(Array.isArray(b.focus) && b.focus.length > 0, `${c.id}:${step.id} has no focus`);
      for (const a of b.focus) assert.ok(ACTORS[a], `${c.id}:${step.id} unknown actor ${a}`);
      for (const f of b.flows) {
        assert.ok(ACTORS[f.from] && ACTORS[f.to], `${c.id}:${step.id} flow ${f.from}→${f.to}`);
        assert.ok(MEASURES[f.measure], `${c.id}:${step.id} flow measure ${f.measure}`);
      }
      for (const t of b.tags || []) assert.ok(MEASURES[t.measure], `${c.id}:${step.id} tag measure ${t.measure}`);
      assert.notEqual(b.source, 'generic', `${c.id}:${step.id} fell back to the generic beat`);
    }
    const s = storyScript(c, null, { level: 'plain' });
    assert.equal(s.frames.length, c.steps.length);
    assert.equal(s.hasModel, false);
    for (const f of s.frames) { assert.ok(f.caption.expect.length > 0); assert.equal(f.caption.model, ''); assert.ok(f.flows.every((x) => x.theory)); }
  }
});

test('unknown steps fall back to a participant flow from their indicator', () => {
  const fake = { id: 'made-up', title: 'Made up', trigger: { key: 'x', direction: 'up' }, steps: [
    { id: 'zz', variable: 'Something', indicator: 'consumption', plain: 'x' },
    { id: 'qq', variable: 'Other', plain: 'y' }] };
  assert.equal(beatFor(fake, fake.steps[0]).source, 'indicator');
  assert.ok(beatFor(fake, fake.steps[0]).focus.includes('shop'));
  assert.equal(beatFor(fake, fake.steps[1]).source, 'generic');
  const s = storyScript(fake, null);
  assert.equal(s.frames.length, 2);
});

test('cash-rate cut: RBA → bank → households and businesses, signed by the model', () => {
  const { ev } = staged({ cashRate: 3.1 });
  const s = storyScript(chain('cash-cut'), ev, { level: 'university', mode: 'preview' });
  assert.ok(s.hasModel);
  const [cash, rates, ci, inv] = s.frames;
  assert.deepEqual(cash.focus.slice(0, 2), ['rba', 'bank']);
  assert.equal(flowsOf(cash, 'rba', 'bank')[0].kind, 'rate');
  assert.ok(cash.tags[0].value.startsWith('▼'), 'cash-rate tag falls');
  assert.ok(rates.flows.some((f) => f.from === 'bank' && f.to === 'homes'));
  const shop = flowsOf(ci, 'homes', 'shop')[0];
  assert.equal(shop.dir, Math.sign(ev.comps.after.C - ev.comps.before.C) || 0);
  assert.ok(shop.activity >= 0 && shop.intensity >= 0.5, 'more spending at the shops');
  assert.ok(inv.props.some((p) => p.id === 'crane'));
  assert.match(ci.caption.model, /Household spending (rises|falls|barely)/);
  assert.equal(cash.caption.expect, chain('cash-cut').steps[0].university);
});

test('flow size follows the model: a bigger policy draws a bigger flow, never a contradicting one', () => {
  const small = staged({ purchasesAdj: 0.0025 }).ev, big = staged({ purchasesAdj: 0.02 }).ev;
  const fs = storyScript(chain('fiscal-spending-up'), small), fb = storyScript(chain('fiscal-spending-up'), big);
  const gS = flowsOf(fs.frames[0], 'govt', 'factory')[0], gB = flowsOf(fb.frames[0], 'govt', 'factory')[0];
  assert.ok(gB.size > gS.size, `big ${gB.size} > small ${gS.size}`);
  assert.ok(gB.intensity > gS.intensity);
  // the sign of every sized flow equals the sign of the model's own change
  const M = measuresFrom(big);
  for (const f of fb.frames) for (const fl of f.flows) if (!fl.theory) assert.equal(fl.dir, M[fl.measure].dir, `${f.id} ${fl.measure}`);
  // a cut draws less activity
  const cut = storyScript(chain('fiscal-spending-down'), staged({ purchasesAdj: -0.01 }).ev);
  assert.ok(flowsOf(cut.frames[0], 'govt', 'factory')[0].intensity < 0.5);
});

test('tax cut and transfers: government ↔ households → shops, transfers are not G', () => {
  const tax = storyScript(chain('tax-cut'), staged({ incomeTax: 0.215 }).ev);
  const t0 = tax.frames[0];
  assert.equal(t0.flows[0].from, 'homes'); assert.equal(t0.flows[0].to, 'govt'); assert.equal(t0.flows[0].kind, 'tax');
  assert.ok(t0.flows[0].intensity < 0.5, 'less tax flows to the government');
  assert.ok(flowsOf(tax.frames[2], 'homes', 'shop')[0].intensity > 0.5, 'more spending at the shops');
  const ev = staged({ transfersAdj: 0.01 }).ev;
  const tr = storyScript(chain('transfers-up'), ev);
  assert.ok(flowsOf(tr.frames[0], 'govt', 'homes')[0].intensity > 0.5);
  assert.equal(measuresFrom(ev).G.dir, 0, 'transfers leave G unchanged');
});

test('a change the model barely shows is drawn at the usual level and says so', () => {
  const { ev } = staged({ programmes: { infrastructure: 0.005 } });
  const s = storyScript(chain('supply-infrastructure'), ev);
  const lras = s.frames.find((f) => f.id === 'lras');
  assert.equal(lras.flows[0].dir, 0);
  assert.equal(lras.flows[0].intensity, 0.5);
  assert.match(lras.caption.model, /barely changes/);
  assert.match(lras.caption.note, /several quarters/);
});

test('outcome mode words and evidence-free stories', () => {
  const { ev } = staged({ cashRate: 4.1 });
  const s = storyScript(chain('cash-rise'), ev, { mode: 'outcome' });
  assert.equal(s.mode, 'outcome');
  for (const f of s.frames) if (f.caption.model) assert.match(f.caption.model, /this quarter/);
  assert.equal(measuresFrom(null), null);
  assert.equal(evidenceFromPreview(null, null), null);
});

test('helpers: sizing is monotone and bounded; labels are short', () => {
  assert.equal(flowSize(0, 0.5, 0.003), 0);
  assert.equal(flowSize(0.001, 0.5, 0.003), 0);
  assert.ok(flowSize(0.1, 0.5, 0.003) < flowSize(0.2, 0.5, 0.003));
  assert.equal(flowSize(5, 0.5, 0.003), 1);
  assert.equal(chainStance(chain('cash-rise')), -1);
  assert.equal(chainStance(chain('productivity-boom')), 1);
  assert.equal(amountText({ kind: 'rate', dir: -1, delta: -0.25 }), '▼ 0.25 pts');
  assert.equal(amountText({ kind: 'money', dir: 0 }), 'about the same');
  assert.match(modelSentence({ key: 'G', label: 'Government purchases', plural: true, kind: 'money', dir: 1, annual: 14, delta: 3.5, size: 1 }), /^Government purchases rise by about \$14 billion a year next quarter/);
});

test('the story module does not change engine results', () => {
  const a = new Simulation({ profile: 'foundations' }), b = new Simulation({ profile: 'foundations' });
  a.stage({ cashRate: 4.1 }); b.stage({ cashRate: 4.1 });
  storyScript(chain('cash-rise'), evidenceFromPreview(a, a.preview()));
  a.step(); b.step();
  assert.equal(a.state.Y, b.state.Y); assert.equal(a.state.P, b.state.P);
});
