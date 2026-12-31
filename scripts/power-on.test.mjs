import assert from 'node:assert/strict';
import { loadTypeScript } from './load-typescript.mjs';

const P = await loadTypeScript(new URL('../src/features/powerOn.ts', import.meta.url));
const Route = await loadTypeScript(new URL('../src/features/route.ts', import.meta.url));
const Difficulty = await loadTypeScript(new URL('../src/features/difficulty.ts', import.meta.url));

// Mission Control is a routable page, labelled, and available at every workspace depth
// (it is the first-time-visitor page, so it must not sit behind a difficulty gate).
assert.ok(Route.PAGE_IDS.includes('mission'), 'mission is a page id');
assert.equal(Route.PAGE_LABELS.mission, 'Mission Control');
assert.equal(Route.pageFromHash('#/mission'), 'mission', 'mission deep-links');
for (const level of Difficulty.DIFFICULTIES) {
  assert.ok(Difficulty.availableAt(level, 'mission'), `mission available at ${level}`);
}

const steps = P.buildPowerOnSteps(15);
assert.equal(steps.length, 10, 'ten bring-up steps');
assert.deepEqual(steps.map(s => s.id), ['facility', 'faults', 'clock', 'roughing', 'vacuum', 'thermal', 'vna', 'scope', 'ldv', 'stage']);

// A cold lab (mirrors the reducer's initial state): only the no-faults and stage-homed steps read done.
const cold = {
  facility: { power: false, speed: 1, simulationTime: 0 },
  failures: { clockDrift: false, ldvMisalign: false, vacuumLeak: false, emiSpike: false, stageBacklash: false },
  clock: { power: false, warmup: 0, locked: false },
  chamber: { pressure: 760, temperature: 22.0, targetTemp: 20.0, vent: true, roughing: false, turbo: false, doorOpen: false },
  vna: { power: false, rf: false, calibrated: false },
  scope: { power: false, running: true, bootProgress: 0, booting: false, acqCount: 0 },
  ldv: { power: false, shutter: false, opticalQuality: 100 },
  stage: { homed: true, moving: false, x: 0, y: 0, z: 0, actualX: 0, actualY: 0, actualZ: 0 },
};
assert.equal(P.powerOnProgress(steps, cold), 0.2, 'cold lab reads 20% (faults clear + stage homed)');
assert.equal(steps[0].progress(cold), 0);
assert.equal(steps[3].progress(cold), 0, 'no roughing progress at atmosphere');
assert.equal(steps[5].progress(cold), 0, 'no thermal progress 2 C off target');

// A lab at full readiness reads 100% on every step.
const ready = {
  ...cold,
  facility: { power: true, speed: 60, simulationTime: 500 },
  clock: { power: true, warmup: 15, locked: true },
  chamber: { pressure: 7.5e-8, temperature: 20.005, targetTemp: 20.0, vent: false, roughing: true, turbo: true, doorOpen: false },
  vna: { power: true, rf: true, calibrated: true },
  scope: { power: true, running: true, bootProgress: 1, booting: false, acqCount: 42 },
  ldv: { power: true, shutter: true, opticalQuality: 100 },
};
for (const st of steps) assert.equal(st.progress(ready), 1, `${st.id} reads 100% on a ready lab`);
assert.equal(P.powerOnProgress(steps, ready), 1, 'ready lab reads 100% overall');

// Progress is genuinely state-driven mid-bring-up: clock half warm, chamber half pumped (log scale).
const mid = { ...cold, facility: { power: true }, clock: { power: true, warmup: 7.5, locked: false }, chamber: { ...cold.chamber, pressure: Math.sqrt(760 * 50), vent: false, roughing: true } };
assert.equal(steps[2].progress(mid), 0.5, 'clock warm-up progress follows warmup seconds');
assert.ok(Math.abs(steps[3].progress(mid) - 0.5) < 0.02, 'roughing progress is log-scale in pressure');

// An active simulated fault holds the faults step at 0 and names the fault.
const faulty = { ...cold, failures: { ...cold.failures, vacuumLeak: true } };
assert.equal(steps[1].progress(faulty), 0);
assert.match(steps[1].status(faulty), /Vacuum leak/);

// Steps dispatch the same real reducer actions the panels and startup wizard use.
const sent = [];
const rec = a => sent.push(a);
steps[0].apply(rec); assert.deepEqual(sent.at(-1), { type: 'POWER', value: true });
steps[1].apply(rec); assert.equal(sent.at(-1).type, 'CLEAR_FAILURES');
steps[2].apply(rec); assert.deepEqual(sent.at(-1), { type: 'PATCH', domain: 'clock', patch: { power: true } });
steps[6].apply(rec);
assert.ok(sent.some(a => a.type === 'PATCH' && a.domain === 'vna' && a.patch.power && a.patch.rf), 'vna step powers the VNA with RF');
assert.ok(sent.some(a => a.type === 'CALIBRATE_VNA'), 'vna step calibrates');
steps[9].apply(rec); assert.equal(sent.at(-1).type, 'HOME_STAGE');

console.log('power-on.test.mjs: all assertions passed');
