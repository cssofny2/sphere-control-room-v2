import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTypeScript } from './load-typescript.mjs';

const twin = await loadTypeScript(new URL('../src/simulation/twinPlatform.ts', import.meta.url));

assert.equal(twin.TWIN_PLATFORM.platformCount, 2, 'two identical setups');
assert.match(twin.TWIN_PLATFORM.enclosure, /double Faraday/);
assert.match(twin.TWIN_PLATFORM.vacuum, /extremely high vacuum/);
assert.match(twin.TWIN_PLATFORM.synchronization, /exact-time/);
assert.match(twin.TWIN_PLATFORM.rationale, /Earth motion/);
assert.match(twin.TWIN_PLATFORM.status, /simulated only, pre-results, no instrument/);

const base = () => ({
  chamber: { pressure: 5e-8, temperature: 20, targetTemp: 20, faraday: true, isolation: true },
  clock: { locked: true }, stage: { moving: false, settling: false }, experiment: {}, vna: {},
});
{
  const items = twin.twinPlatformStatus(base());
  assert.deepEqual(items.map(i => i.id), ['platforms', 'vacuum', 'faraday', 'damping', 'thermal', 'sync', 'sequence']);
  assert.ok(items.every(i => i.ok), 'healthy simulated twin status is ok');
  assert.ok(items.every(i => /simulated|planned/.test(i.value)), 'every indicator is labelled simulated/planned');
}
{
  const s = base(); s.chamber.pressure = 760; s.chamber.faraday = false; s.chamber.isolation = false; s.clock.locked = false; s.stage.moving = true;
  const byId = Object.fromEntries(twin.twinPlatformStatus(s).map(i => [i.id, i]));
  assert.equal(byId.vacuum.ok, false); assert.equal(byId.faraday.ok, false);
  assert.equal(byId.damping.ok, false); assert.equal(byId.sync.ok, false);
  assert.match(byId.sequence.value, /servo moving to programmed position/);
}
{
  const app = fs.readFileSync(new URL('../src/MetrologyLabV3.tsx', import.meta.url), 'utf8');
  assert.ok(!app.includes('Optical table'), 'no optical-table apparatus label remains in the main UI');
  assert.ok(app.includes('Twin enclosed platforms'), 'twin platform visual label present');
  const header = fs.readFileSync(new URL('../src/WorkspaceHeader.tsx', import.meta.url), 'utf8');
  assert.ok(header.includes('twinPlatformStatus'), 'header shows twin status indicators');
}
{
  const d = twin.PLANNED_SIMULATOR_DEFAULTS;
  assert.equal(d.abSeparationM, 0.4); assert.deepEqual([...d.abPilotOptionsM], [0.2, 0.4, 0.8]);
  assert.equal(d.vacuumTargetMbar, 1e-7); assert.ok(Math.abs(d.vacuumTargetTorr - 7.50061683e-8) < 1e-15);
  assert.match(d.drive, /electrostatic/); assert.equal(d.servoRepeatabilityTargetUm, 1);
  assert.equal(d.daqSampleRateSps, 250000); assert.match(d.daq, /common clock, GPSDO/);
  assert.match(d.sequence, /^ABBA/); assert.match(d.thermalGradientHalt, /halt.*limit unset, qualification-gated/i);
  assert.equal(d.sesoiDelta, null, 'delta unset'); assert.match(d.sesoiStatus, /δ unset — gated/);
  assert.match(d.budget, /105,000-\$123,000 public-price floor/);
  assert.ok(twin.FROZEN_ITEMS.some(i => /0\.40 m/.test(i)) && twin.QUALIFICATION_GATED_ITEMS.some(i => /δ.*unset/.test(i)));
  const s = base(); s.chamber.pressure = 1e-5; // above 1e-7 mbar target
  assert.equal(twin.twinPlatformStatus(s).find(i => i.id === 'vacuum').ok, false, 'vacuum ok only at/below 1e-7 mbar target');
  const ok = Object.fromEntries(twin.twinPlatformStatus(base()).map(i => [i.id, i]));
  assert.match(ok.vacuum.value, /1×10⁻⁷ mbar target \(simulated, not measured\)/);
  assert.match(ok.sequence.value, /ABBA/); assert.match(ok.sync.value, /GPSDO common clock.*250 kS\/s ABBA/);
  assert.match(ok.thermal.value, /thermal-gradient halt armed, limit gated/);
  const proto = fs.readFileSync(new URL('../src/protocol/ProtocolWorkspace.tsx', import.meta.url), 'utf8');
  for (const needle of ['Electrostatic', '≤1', '250', 'ABBA', 'UNSET', 'RE-COST', 'Frozen:', 'Qualification-gated:', 'abPilotOptionsM'])
    assert.ok(proto.includes(needle), `protocol panel shows ${needle}`);
  assert.ok(!/SESOI δ \(ppb\)/.test(proto), 'no set-SESOI field label remains');
}
console.log('PASS twin platform concept: two identical enclosed setups, synchronized sequence, simulated/planned labelling');
