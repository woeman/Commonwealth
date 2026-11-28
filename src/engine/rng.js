// Counter-based deterministic random numbers.
//
// Every random draw in the simulation is a pure function of (seed, stream, t, k).
// This is what makes counterfactual branching fair: two timelines that share a
// seed see exactly the same exogenous shocks at the same dates, no matter how
// differently their endogenous variables evolve or how many draws each made.

function hashString(str) {
  // xmur3-style string hash -> 32-bit
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

function mix32(a) {
  // splitmix32 finaliser
  a |= 0;
  a = (a + 0x9e3779b9) | 0;
  let t = a ^ (a >>> 16);
  t = Math.imul(t, 0x21f0aaad);
  t = t ^ (t >>> 15);
  t = Math.imul(t, 0x735a2d97);
  return (t ^ (t >>> 15)) >>> 0;
}

const streamCache = new Map();
function streamHash(stream) {
  let h = streamCache.get(stream);
  if (h === undefined) {
    h = hashString(stream);
    if (streamCache.size > 5000) streamCache.clear();
    streamCache.set(stream, h);
  }
  return h;
}

/** Uniform draw in [0,1) fully determined by its arguments. */
export function uniform(seed, stream, t = 0, k = 0) {
  let h = mix32((seed >>> 0) ^ streamHash(stream));
  h = mix32(h ^ Math.imul((t | 0) + 0x632be5ab, 0x85ebca6b));
  h = mix32(h ^ Math.imul((k | 0) + 0x1b873593, 0xc2b2ae35));
  return h / 4294967296;
}

/** Standard normal draw (Box-Muller on two counter draws). */
export function normal(seed, stream, t = 0, k = 0) {
  const u1 = Math.max(1e-12, uniform(seed, stream, t, 2 * k));
  const u2 = uniform(seed, stream, t, 2 * k + 1);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Sequential generator for non-simulation uses (UI shuffles, question order). */
export function makeSequence(seed, stream = 'seq') {
  let k = 0;
  return {
    next: () => uniform(seed, stream, 0, k++),
    normal: () => normal(seed, stream, 1, k++),
    pick: (arr) => arr[Math.floor(uniform(seed, stream, 2, k++) * arr.length)],
    shuffle: (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(uniform(seed, stream, 3, k++) * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };
}

export function randomSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
}
