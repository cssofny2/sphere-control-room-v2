import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTypeScript } from './load-typescript.mjs';

const V = await loadTypeScript(new URL('../src/validation/validation.ts', import.meta.url));
const Route = await loadTypeScript(new URL('../src/features/route.ts', import.meta.url));
const Difficulty = await loadTypeScript(new URL('../src/features/difficulty.ts', import.meta.url));
const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

// Disclosure and authorship are explicit and cannot silently soften.
assert.match(V.SIMULATION_DISCLOSURE, /No physical .* apparatus has been built/);
assert.match(V.SIMULATION_DISCLOSURE, /no experimental measurements/);
assert.match(V.SIMULATION_DISCLOSURE, /not evidence for or against/);
assert.match(V.SIMULATION_DISCLOSURE, /\$0 raised/);
assert.match(V.AUTHORSHIP_DISCLOSURE, /Conceived and directed by Mike Goodman/);
assert.match(V.AUTHORSHIP_DISCLOSURE, /artificial intelligence \(AI\) assistance and human review/);
console.log('PASS simulation disclosure and authorship wording');

// Ledger is complete, statuses are closed, and unknowns are not invented.
assert.ok(V.ASSUMPTIONS.length >= 30, `ledger rows ${V.ASSUMPTIONS.length}`);
for (const row of V.ASSUMPTIONS) {
  for (const key of ['item', 'value', 'unit', 'status', 'source', 'uncertainty', 'limitation']) {
    assert.ok(String(row[key]).trim(), `${row.item} has ${key}`);
  }
  assert.ok(['measured', 'calculated', 'assumed', 'demo-invented'].includes(row.status), row.item);
  assert.notEqual(row.status, 'measured', `${row.item} must not claim apparatus measurement`);
}
assert.ok(V.ASSUMPTIONS.some(row => /unknown/i.test(row.source)), 'unknown sources remain marked unknown');
console.log(`PASS assumptions ledger has ${V.ASSUMPTIONS.length} complete rows and no apparatus-measured claims`);

// Deterministic generation and blinded locked analysis.
const config = { injectedPpb: 0, blocks: 48, observationNoisePpb: 25, driftPpbPerObservation: 0.5, seed: 73421 };
const first = V.generateCodedObservations(config);
const second = V.generateCodedObservations(config);
assert.deepEqual(first, second, 'same seed reproduces coded observations');
assert.equal(first.length, 192);
assert.deepEqual(first.slice(0, 4).map(o => o.code), ['A', 'B', 'B', 'A']);
const blindAnalysis = V.analyzeCodedObservations(first);
assert.ok(Number.isFinite(blindAnalysis.recoveredPpb));
console.log('PASS deterministic coded A-B-B-A generation and blinded analysis boundary');

// Zero and non-zero injections recover inside the stated interval for fixed seeds.
for (const injectedPpb of [0, 40, -35]) {
  const result = V.runInjectionRecovery({ ...config, injectedPpb });
  assert.equal(result.pass, true, `${injectedPpb} ppb recovered as ${result.recoveredPpb} [${result.confidenceLowPpb}, ${result.confidenceHighPpb}]`);
  assert.ok(result.confidenceLowPpb <= injectedPpb && injectedPpb <= result.confidenceHighPpb);
  assert.ok(result.standardUncertaintyPpb > 0 && result.expandedUncertaintyPpb > result.standardUncertaintyPpb);
}
console.log('PASS zero, positive, and negative injection recovery');

// Linear drift cancels in the locked block contrast when noise is zero.
{
  const result = V.runInjectionRecovery({ injectedPpb: 12, blocks: 8, observationNoisePpb: 0, driftPpbPerObservation: 3, seed: 1 });
  assert.ok(Math.abs(result.recoveredPpb - 12) < 1e-9, `drift-free recovery ${result.recoveredPpb}`);
  console.log('PASS locked A-B-B-A contrast cancels linear drift');
}

// Sensitivity gate: root-sum-square, averaging, variance shares, explicit floor.
{
  const gate = V.sensitivityGate({
    temperaturePpb: 30, mountPpb: 40, vibrationPpb: 0, magnetismPpb: 0,
    driveHeatingPpb: 0, handlingPpb: 0, clockErrorPpb: 0, blocks: 25,
  });
  assert.equal(gate.combinedPerBlockPpb, 50);
  assert.equal(gate.standardUncertaintyPpb, 10);
  assert.equal(gate.expandedUncertaintyPpb, 20);
  assert.ok(Math.abs(gate.minimumDetectableEffectPpb - 28.01585) < 0.001);
  assert.match(gate.nonDetectableRange, /below 28\.02 parts per billion \(ppb\)/);
  assert.equal(gate.contributions.reduce((sum, row) => sum + row.varianceSharePercent, 0), 100);
  const defaults = V.sensitivityGate(V.DEFAULT_CONFOUNDS);
  assert.ok(defaults.combinedPerBlockPpb > 60 && defaults.minimumDetectableEffectPpb > 30);
  console.log('PASS confound root-sum-square and minimum detectable effect gate');
}

// Route, difficulty, navigation, persistent banner, mobile, and image labels.
assert.equal(Route.pageFromHash('#/validation'), 'validation');
assert.equal(Route.hashForPage('validation'), '#/validation');
for (const level of Difficulty.DIFFICULTIES) assert.equal(Difficulty.availableAt(level, 'validation'), true, level);
const app = read('../src/MetrologyLabV3.tsx');
assert.ok(app.includes('data-simulation-disclosure'));
assert.ok(app.includes('["validation", PAGE_LABELS.validation, ShieldCheck]')); assert.ok(read('../src/features/route.ts').includes("validation:'Disclosure & Readiness Check'"));
assert.ok(app.includes('active === "validation"'));
assert.ok(read('../src/MobileLab.tsx').includes('No physical apparatus has been built'));
assert.ok(read('../src/features/exportImage.ts').includes('SYNTHETIC SIMULATION — NOT EXPERIMENTAL EVIDENCE'));
assert.ok(read('../src/features/ScopePanel.tsx').includes('SYNTHETIC SIMULATION — NOT EXPERIMENTAL EVIDENCE'));
assert.ok(JSON.parse(read('../vercel.json')).redirects[0].source.includes('validation'));
console.log('PASS validation route, persistent disclosure, mobile disclosure, and synthetic image labels');
