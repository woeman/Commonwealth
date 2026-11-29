// Prediction questions generated from the actual staged policy.
// Correct answers are taken from the model's own comparative static (sim.preview()),
// with conventional textbook answers accepted where the first-round effect is ambiguous.

import { decomposeShift } from '../ui/adas.js';

export function classifyPolicy(oldP, newP) {
  const parts = [];
  const d = (k) => (newP[k] ?? 0) - (oldP[k] ?? 0);
  if (Math.abs(d('purchasesAdj')) > 1e-9) parts.push({ key: 'purchasesAdj', inst: 'fiscal', dir: d('purchasesAdj') > 0 ? 'expansionary' : 'contractionary', label: d('purchasesAdj') > 0 ? 'increase government spending' : 'decrease government spending' });
  if (Math.abs(d('incomeTax')) > 1e-9) parts.push({ key: 'incomeTax', inst: 'fiscal', dir: d('incomeTax') < 0 ? 'expansionary' : 'contractionary', label: d('incomeTax') < 0 ? 'reduce income taxation' : 'increase income taxation' });
  if (Math.abs(d('transfersAdj')) > 1e-9) parts.push({ key: 'transfersAdj', inst: 'fiscal', dir: d('transfersAdj') > 0 ? 'expansionary' : 'contractionary', label: d('transfersAdj') > 0 ? 'increase transfer payments' : 'reduce transfer payments' });
  if (Math.abs(d('cashRate')) > 1e-9) parts.push({ key: 'cashRate', inst: 'monetary', dir: d('cashRate') < 0 ? 'expansionary' : 'contractionary', label: d('cashRate') < 0 ? `lower the cash rate from ${oldP.cashRate.toFixed(2)}% to ${newP.cashRate.toFixed(2)}%` : `raise the cash rate from ${oldP.cashRate.toFixed(2)}% to ${newP.cashRate.toFixed(2)}%` });
  for (const k of ['infrastructure', 'training', 'research']) {
    const dd = (newP.programmes?.[k] ?? 0) - (oldP.programmes?.[k] ?? 0);
    if (Math.abs(dd) > 1e-9) parts.push({ key: 'programmes.' + k, inst: 'supply', dir: dd > 0 ? 'expansionary' : 'contractionary', label: (dd > 0 ? 'fund a ' : 'cut the ') + k + ' programme' });
  }
  if (Math.abs((newP.serviceabilityBuffer ?? 3) - (oldP.serviceabilityBuffer ?? 3)) > 1e-9) parts.push({ key: 'serviceabilityBuffer', inst: 'apra', dir: newP.serviceabilityBuffer > oldP.serviceabilityBuffer ? 'contractionary' : 'expansionary', label: 'change bank lending standards' });
  const insts = [...new Set(parts.map((p) => p.inst))];
  const dirs = [...new Set(parts.map((p) => p.dir))];
  return { parts, insts, dirs, institution: insts.length === 1 ? insts[0] : insts.length ? 'mixed' : 'none', direction: dirs.length === 1 ? dirs[0] : dirs.length ? 'mixed' : 'none' };
}

const sign = (x, tol) => (x > tol ? 'increase' : x < -tol ? 'decrease' : 'unchanged');

/**
 * Build questions with model-derived answers.
 * @returns {{questions, context}}
 */
export function buildPredictions(sim, round = 0) {
  const pv = sim.preview();
  const cls = classifyPolicy(sim.policy, sim.effectivePolicy);
  const before = { c: pv.cBase, sol: pv.sBase }, after = { c: pv.cNew, sol: pv.sNew };
  const sh = decomposeShift(before, after);
  const qs = [];
  const main = cls.parts[0];
  const isSupply = cls.institution === 'supply';
  const isMon = cls.institution === 'monetary';
  const isApra = cls.institution === 'apra';
  const hasApra = cls.insts.includes('apra');
  // 1. Institution. The budget (purchases, tax, transfers and supply-side programmes) belongs to the
  // Federal Government; the cash rate to the RBA's Monetary Policy Board; bank lending standards to APRA.
  const govtSide = cls.insts.some((i) => i === 'fiscal' || i === 'supply');
  const instOptions = ['The Federal Government (fiscal policy)', 'The Reserve Bank of Australia (monetary policy)', 'Both the Federal Government and the Reserve Bank', 'Commercial banks'];
  if (hasApra) instOptions.push('The Australian Prudential Regulation Authority (APRA)');
  const instCorrect = hasApra ? 4 : isMon ? 1 : cls.insts.includes('monetary') && govtSide ? 2 : 0;
  const instExplain = hasApra
    ? 'APRA, the prudential regulator, sets the lending standards banks must apply, such as the serviceability buffer. It is neither fiscal nor monetary policy: it is macroprudential policy.'
    : isMon ? 'The RBA\'s Monetary Policy Board sets the cash rate target. That is monetary policy.'
      : cls.insts.includes('monetary') ? 'You changed the budget (the Federal Government\'s fiscal policy) and the cash rate (the RBA\'s monetary policy).'
        : cls.insts.includes('supply') ? 'Supply-side programmes are paid for from the Federal Government\'s budget, so they are fiscal decisions, even though they aim at productive capacity rather than demand.'
          : 'Government spending, taxation and transfers are decided by the Federal Government and legislated by Parliament. That is fiscal policy.';
  qs.push({
    id: 'institution', concept: 'institutions',
    prompt: hasApra && cls.parts.length > 1 ? 'Which institution sets bank lending standards such as the serviceability buffer?' : 'Which institution is responsible for this policy?',
    options: instOptions,
    correct: [instCorrect],
    explain: instExplain,
    misconceptions: {
      3: 'Commercial banks set their own lending rates, but they do not decide the cash rate, government spending, taxation or lending standards.',
      1: hasApra ? 'The RBA sets the cash rate, not banks\' lending standards. APRA sets those.' : 'The RBA does not set government spending or taxes. Fiscal policy belongs to the Federal Government.',
      0: isMon ? 'The government does not set the cash rate. The RBA is independent of the government in setting monetary policy.' : hasApra ? 'Lending standards are set by APRA, an independent regulator, not by the government\'s budget.' : undefined,
    },
  });
  // 2. Direction
  if (cls.direction !== 'mixed') qs.push({
    id: 'direction', concept: isApra ? 'macroprudential' : cls.direction === 'expansionary' ? (isMon ? 'monetary-expansion' : 'fiscal-expansion') : (isMon ? 'monetary-contraction' : 'fiscal-contraction'),
    prompt: 'Is this policy expansionary or contractionary?', options: ['Expansionary', 'Contractionary', 'Neither'],
    correct: [cls.direction === 'expansionary' ? 0 : 1],
    explain: cls.direction === 'expansionary' ? 'Expansionary policy aims to increase aggregate demand.' : 'Contractionary policy aims to reduce aggregate demand, usually to ease inflation.',
    misconceptions: {},
  });
  // 3. Curve
  // APRA's buffer acts through housing credit; with housing switched off nothing shifts
  const curveCorrect = isSupply ? [0, 2] : isApra && Math.abs(sh.adShiftPct) < 0.005 ? [4] : [0];
  const adDir = sh.adShift > 0 ? 'right' : 'left';
  qs.push({
    id: 'curve', concept: isSupply ? 'lras' : 'ad-shift', prompt: 'In the short run, which curve does this policy shift first, and which way?',
    options: [`Aggregate demand (AD) shifts ${adDir}`, `Aggregate demand (AD) shifts ${adDir === 'right' ? 'left' : 'right'}`, `Long-run aggregate supply (LRAS) shifts right`, 'Short-run aggregate supply (SRAS) shifts right', 'No curve shifts'],
    correct: curveCorrect,
    explain: isSupply
      ? 'In the short run the programme is government spending, so AD shifts right first. Over several years it raises productive capacity, shifting LRAS (and SRAS) right.'
      : isMon ? 'A change in the cash rate changes borrowing costs, which changes consumption and investment. Those are components of AD, so AD shifts.'
        : isApra ? 'Lending standards change how much households can borrow for housing, which changes dwelling investment and, through house prices, consumption. Those are parts of AD. (In this model the buffer works only through housing credit, so it has no effect when housing is switched off.)'
          : 'Spending, taxes and transfers change components of aggregate demand (G directly, or C through disposable income), so AD shifts.',
    misconceptions: { 3: isMon ? 'A common mistake: the conventional short-run transmission of monetary policy works through spending (AD), not production costs (SRAS).' : 'Fiscal demand management shifts AD. SRAS shifts with production costs, expectations or supply shocks.', 2: isSupply ? '' : 'LRAS depends on productive capacity (labour, capital, technology). A demand policy does not change it in the short run.', 1: 'Check the direction: an expansionary policy increases spending, so AD moves right (a contractionary one moves it left).' },
  });
  // 4-8: directional questions with model answers
  const pick = (dir) => ['increase', 'decrease', 'unchanged'].indexOf(dir);
  const dirQ = (id, concept, prompt, modelDelta, tol, conventional, explain, misc = {}) => {
    const model = sign(modelDelta, tol);
    const ok = new Set([pick(model)]);
    if (conventional) ok.add(pick(conventional));
    qs.push({ id, concept, prompt, options: ['Increase', 'Decrease', 'Remain unchanged'], correct: [...ok], explain, misconceptions: misc, modelValue: modelDelta });
  };
  const comps = sim.previewComponents(pv);
  const dC = comps ? comps.after.C - comps.before.C : 0;
  const dI = comps ? comps.after.I - comps.before.I : 0;
  const dU = comps ? comps.after.u - comps.before.u : 0;
  const conventionalC = cls.direction === 'expansionary' ? 'increase' : cls.direction === 'contractionary' ? 'decrease' : null;
  dirQ('consumption', 'transmission', 'Does household consumption tend to increase, decrease or remain unchanged?', dC, 0.02, conventionalC,
    isMon ? 'Cheaper (or dearer) borrowing changes how much households spend, especially those with mortgages.' : isApra ? 'Tighter lending standards mean smaller loans, which cools house prices; households feel less wealthy and spend a little less. Looser standards work the other way.' : main?.key === 'purchasesAdj' ? 'Higher government purchases raise incomes; households spend part of the extra income (the multiplier).' : 'Taxes and transfers change disposable income, and consumption follows disposable income.');
  dirQ('investment', 'transmission', isApra ? 'Does private investment (including home building) tend to increase, decrease or remain unchanged in the short run?' : 'Does business investment tend to increase, decrease or remain unchanged in the short run?', dI, 0.02, isMon || isApra ? conventionalC : null,
    isMon ? 'Lower borrowing costs make more investment projects worthwhile; higher costs do the opposite.' : isApra ? 'Smaller home loans mean fewer new dwellings are started, so dwelling investment tends to fall when standards tighten.' : 'Fiscal policy does not directly change investment. Investment may follow later if sales and output change (the accelerator), so “remain unchanged” is the first-round answer.');
  dirQ('gdp', 'ad-shift', 'Does real GDP tend to increase or decrease in the short run?', sh.dY, 0.05, null, 'When AD shifts along an upward-sloping SRAS curve, real GDP moves in the same direction as AD.');
  dirQ('unemployment', 'unemployment-types', 'Does cyclical unemployment tend to increase or decrease?', dU, 0.003, null, 'Cyclical unemployment falls when output rises towards potential, and rises when output falls (Okun\'s law).', { 2: 'Firms adjust hiring to production, so a change in output usually changes cyclical unemployment.' });
  dirQ('price', 'inflation-vs-price-level', 'Is there upward or downward pressure on the price level?', sh.dP, 0.0005, null, 'Higher AD moves the economy up along SRAS: firms produce more at higher costs, so prices rise. Lower AD eases price pressure.', { 1: cls.direction === 'expansionary' ? 'Expansionary demand policy raises the price level (or inflation). It does not lower it.' : '' });
  // rotate: first round = all; later rounds a subset of four
  let chosen = qs;
  if (round > 0) {
    const core = qs.filter((q) => ['curve', 'gdp', 'price'].includes(q.id));
    const rest = qs.filter((q) => !['curve', 'gdp', 'price'].includes(q.id));
    chosen = [...core, rest[round % rest.length]];
  }
  return { questions: chosen, cls, shift: sh, preview: pv };
}

export function markPredictions(questions, answers) {
  return questions.map((q, i) => {
    const a = answers[i];
    const correct = q.correct.includes(a);
    const misconception = !correct && q.misconceptions?.[a] ? q.misconceptions[a] : null;
    return { id: q.id, concept: q.concept, prompt: q.prompt, answer: a === undefined ? null : q.options[a], correctAnswer: q.options[q.correct[0]], correct, misconception, explain: q.explain };
  });
}
