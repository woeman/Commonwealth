// Population: five age cohorts, births, deaths, ageing and migration categories.
// Population in millions. Rates are per quarter unless stated.

export const COHORTS = ['0–14', '15–24', '25–54', '55–64', '65+'];
const AGE_OUT = [1 / 60, 1 / 40, 1 / 120, 1 / 40, 0];          // quarterly ageing transition shares
const DEATHS = [0.00005, 0.0001, 0.00038, 0.0015, 0.0098];        // quarterly death rates
export const PARTICIPATION = [0, 0.68, 0.845, 0.68, 0.14];

export const MIGRANT_TYPES = {
  skilled: { label: 'Skilled', age: [0.07, 0.15, 0.75, 0.03, 0], part: 1.05, skill: 1.2 },
  student: { label: 'International students', age: [0, 0.75, 0.25, 0, 0], part: 0.6, skill: 1.0, exports: true },
  family: { label: 'Family', age: [0.2, 0.1, 0.5, 0.1, 0.1], part: 0.85, skill: 0.95 },
  humanitarian: { label: 'Humanitarian', age: [0.25, 0.25, 0.45, 0.04, 0.01], part: 0.7, skill: 0.85 },
  temporary: { label: 'Temporary work visas', age: [0, 0.4, 0.6, 0, 0], part: 1.15, skill: 1.0 },
};

export function initialCohorts(pop = 27.6) {
  return [0.18, 0.125, 0.41, 0.115, 0.17].map((s) => s * pop);
}

/**
 * Step the population one quarter.
 * @returns {{cohorts:number[], births:number, deaths:number, nom:number, skillInflow:number, students:number}}
 */
export function stepPopulation(cohorts, pol, env, fertility = 1.55) {
  const c = cohorts.slice();
  const births = fertility * env.fertility * 0.0171 * c[2] / 4;
  let deaths = 0;
  const next = c.map((x, i) => x * (1 - DEATHS[i]));
  for (let i = 0; i < c.length; i++) deaths += c[i] * DEATHS[i];
  for (let i = 0; i < c.length - 1; i++) {
    const out = next[i] * AGE_OUT[i];
    next[i] -= out; next[i + 1] += out;
  }
  next[0] += births;
  // migration (thousands per year -> millions per quarter)
  const mix = pol.migrationMix || {};
  const totalMix = Object.values(mix).reduce((a, b) => a + b, 0) || 1;
  let nomQ = (pol.nom / 1000 / 4) * env.migration;
  if (pol.studentCap) nomQ -= (pol.nom / 1000 / 4) * (mix.student / totalMix) * 0.4;
  let skillW = 0, partW = 0, students = 0;
  for (const [k, share] of Object.entries(mix)) {
    const def = MIGRANT_TYPES[k]; if (!def) continue;
    const flow = nomQ * share / totalMix * (k === 'student' && pol.studentCap ? 0.6 : 1);
    def.age.forEach((a, i) => { next[i] += flow * a; });
    skillW += flow * def.skill; partW += flow * def.part;
    if (def.exports) students += flow;
  }
  return { cohorts: next, births, deaths, nom: nomQ, skillMix: nomQ > 0 ? skillW / nomQ : 1, partMix: nomQ > 0 ? partW / nomQ : 1, students };
}

export function labourForce(cohorts, partAdj = 1, childcareAdj = 0, pensionAge = 67) {
  let lf = 0;
  const pa = [...PARTICIPATION];
  pa[2] = Math.min(0.93, pa[2] * (1 + childcareAdj));
  pa[3] = Math.min(0.85, pa[3] * (1 + (pensionAge - 67) * 0.04));
  pa[4] = Math.max(0.05, pa[4] * (1 + (pensionAge - 67) * 0.08));
  cohorts.forEach((x, i) => { lf += x * pa[i]; });
  return lf * partAdj;
}

export function dependencyRatio(c) { return (c[0] + c[4]) / (c[1] + c[2] + c[3]); }
