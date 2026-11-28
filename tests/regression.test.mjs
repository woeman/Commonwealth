// Engine regression: equal seeds and policies must reproduce v0.2.0's economic outputs exactly.
// The baseline fingerprints (tests/fixtures/engine-v0.2-baseline.json) were recorded from the v0.2.0
// source with tools/dev/engine-baseline.mjs. Later versions may ADD reporting-only indicators, but
// every indicator that existed in v0.2.0 must have identical values, quarter by quarter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASES, runCase, digest, fingerprint } from '../tools/dev/engine-baseline.mjs';

const base = JSON.parse(readFileSync(new URL('./fixtures/engine-v0.2-baseline.json', import.meta.url), 'utf8'));

for (const c of CASES) {
  test(`engine unchanged since v0.2.0: ${c.id}`, () => {
    const want = base.cases[c.id];
    assert.ok(want, 'baseline case missing');
    const got = fingerprint(digest(runCase(c)), want.keys);
    assert.equal(got.quarters, want.quarters);
    if (got.sha256 !== want.sha256) {
      const diff = want.keys.filter((k) => got.last[k] !== want.last[k]).slice(0, 8).map((k) => `${k}: ${want.last[k]} -> ${got.last[k]}`);
      assert.fail(`outputs differ from v0.2.0 (${diff.join('; ') || 'earlier quarters differ'})`);
    }
  });
}
