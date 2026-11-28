// Registers the Commonwealth heterogeneous layers with the simulation engine.
// Order matters: households read nothing from regions, but politics reads both.
import { Simulation } from '../sim.js';
import { regionsExtension } from './regions.js';
import { householdsExtension } from './households.js';
import { politicsExtension } from './politics.js';

Simulation.registerExtension(regionsExtension);
Simulation.registerExtension(householdsExtension);
Simulation.registerExtension(politicsExtension);

export { proposeBill, requiresLegislation, policyScores, INTEREST_GROUPS, PARTIES } from './politics.js';
export { HOUSEHOLD_GROUPS, HOUSEHOLD_BINS, giniLorenz } from './households.js';
export { regionsExtension, householdsExtension, politicsExtension };
