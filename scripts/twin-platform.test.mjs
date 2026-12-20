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
  chamber: { pressure: 1e-5, temperature: 20, targetTemp: 20, faraday: true, isolation: true },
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
console.log('PASS twin platform concept: two identical enclosed setups, synchronized sequence, simulated/planned labelling');
