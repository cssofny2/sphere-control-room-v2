import assert from 'node:assert/strict';
import { loadTypeScript } from './load-typescript.mjs';

const op = await loadTypeScript(new URL('../src/features/operator.ts', import.meta.url));
const alerts = await loadTypeScript(new URL('../src/features/alerts.ts', import.meta.url));
const scope = await loadTypeScript(new URL('../src/features/scopeModel.ts', import.meta.url));
const ldv = await loadTypeScript(new URL('../src/features/ldvModel.ts', import.meta.url));
const ldvQ = await loadTypeScript(new URL('../src/features/ldvQueue.ts', import.meta.url));
const act = await loadTypeScript(new URL('../src/features/activity.ts', import.meta.url));

// ── operator profile
assert.equal(op.deriveInitials('Michael P Goodman'), 'MPG');
assert.equal(op.deriveInitials('', 'mike'), 'M');
const p = op.sanitizeProfile({ name: '  Ada <b>Lovelace</b> ', nickname: 'Ada', initials: '' });
assert.ok(!/[<>]/.test(p.name), 'markup is stripped');
assert.equal(op.operatorTag(p), p.initials);
assert.equal(op.operatorCallName({ name: 'Ada Lovelace', nickname: '', initials: 'AL' }), 'Ada');
assert.equal(op.operatorBriefing({ name: '', nickname: '', initials: '' }), '');
console.log('PASS operator profile: initials, sanitising, call name');

// ── state fixture
const base = () => ({
  facility: { power: true, simulationTime: 100, speed: 1 }, clock: { power: true, locked: true, warmup: 15 },
  chamber: { pressure: 1e-4, temperature: 20, targetTemp: 20, vent: false, doorOpen: false, faraday: true, isolation: true, roughing: false, turbo: false, roughingRpm: 0, turboRpm: 0, thermostat: true },
  stage: { x: 0, y: 0, z: 0, homed: true, moving: false, settling: false, motionId: 0 },
  vna: { power: true, rf: true, calibrated: true, calibrationAgeSeconds: 10, continuous: true, sweeping: false, center: 21000, sourcePowerDbm: -10, trace: [] },
  ldv: { power: true, shutter: true, opticalQuality: 95, alignmentX: 0, alignmentY: 0, focus: 0, grid: 64, mode: '2,0', range: '20 mm/s/V', filter: '10 MHz' },
  scope: { power: true, running: true, booting: false, timebase: 10, triggerSource: 'CH1', triggerLevel: 0, triggerSlope: 'rising', holdMode: 'auto', acqCount: 0,
    channels: { ch1: { enabled: true, scale: 0.2, offset: 0, coupling: 'AC', source: 'rf_monitor' }, ch2: { enabled: false, scale: 0.2, offset: 0, coupling: 'AC', source: 'ldv_output' }, ch3: { enabled: false, scale: 1, offset: 0, coupling: 'DC', source: 'clock_reference' }, ch4: { enabled: true, scale: 0.1, offset: 0, coupling: 'AC', source: 'environmental_probe' } } },
  experiment: { records: [], active: false, scanActive: false }, failures: {}, alarms: [], model: { rfNoise: true, vibration: true }, operator: { name: '', nickname: '', initials: '' },
});

// ── alerts: each of the four words fires for the right reason
{
  const s = base(); assert.equal(alerts.getAlert(s, 'vna').level, 'running');
  s.chamber.faraday = false; assert.equal(alerts.getAlert(s, 'chamber').level, 'attention');
  const e = base(); e.failures.vacuumLeak = true; e.chamber.roughing = true; assert.equal(alerts.getAlert(e, 'pumps').level, 'error');
  const k = base(); k.chamber.roughing = true; k.chamber.doorOpen = true; assert.equal(alerts.getAlert(k, 'pumps').level, 'stuck');
  const c = base(); c.clock.locked = false; c.clock.warmup = 3; assert.equal(alerts.getAlert(c, 'clock').level, 'running');
  const off = base(); off.facility.power = false; assert.equal(alerts.getAlert(off, 'vna').level, 'idle');
  console.log('PASS alerts: running, stuck, error and needs-attention are each derived from state');
}

// ── scope: it changes with the lab, triggers, measures
{
  const s = base(), f0 = 21000;
  const on = scope.acquireScope(s, 1, f0);
  assert.equal(on.triggerState, 'triggered');
  const m = on.measure.ch1; assert.ok(Math.abs(m.freq - 21000) / 21000 < 0.02, `RF monitor reads ~21 kHz (got ${m.freq})`);
  const vppOn = m.vpp; s.vna.rf = false;
  assert.ok(scope.acquireScope(s, 1, f0).measure.ch1.vpp < vppOn / 5, 'RF off removes the tone');
  s.vna.rf = true; s.scope.channels.ch1.source = 'environmental_probe'; s.scope.timebase = 5000;
  const quiet = scope.acquireScope(s, 1, f0).measure.ch1.vpp; s.chamber.faraday = false;
  const hum = scope.acquireScope(s, 1, f0).measure.ch1;
  assert.ok(hum.vpp > quiet * 3, 'Faraday off shows mains hum'); assert.ok(Math.abs(hum.freq - 60) < 6, `hum measures ~60 Hz (got ${hum.freq})`);
  s.scope.holdMode = 'normal'; s.scope.triggerLevel = 1.9; s.scope.channels.ch1.source = 'rf_monitor'; s.scope.timebase = 10;
  assert.equal(scope.acquireScope(s, 1, f0).triggerState, 'armed', 'a trigger level above the wave leaves the scope armed');
  const spec = scope.fft(Array.from({ length: 1000 }, (_, i) => Math.sin((2 * Math.PI * 100 * i) / 1000)), 1000);
  assert.ok(Math.abs(spec.peakF - 100) < 3, 'FFT finds the tone');
  assert.ok(scope.SCOPE_SCENARIOS.length >= 8 && scope.SCOPE_SCENARIOS.every(x => x.prereq.length && x.steps.length));
  console.log('PASS scope: waveforms follow the lab, trigger arms/locks, FFT and measurements work');
}

// ── LDV: 13 scenarios, acquisition settings, overload clipping, 3D helpers, UFF export, and macro queue
{
  const s = base(); const o = { f0: 21000, grid: 64, id: 'scan-test', iso: '2026-11-04T12:00:00Z', clock: '12:00:00', operator: 'MG' };
  const good = ldv.generateScan(s, 'modemap', o);
  assert.equal(good.field.length, 64); assert.equal(good.verdict, 'good');
  s.ldv.opticalQuality = 15; s.chamber.isolation = false;
  const bad = ldv.generateScan(s, 'modemap', o); assert.notEqual(bad.verdict, 'good'); assert.ok(bad.summary.some(t => t.startsWith('Why:')));
  assert.equal(ldv.LDV_SCENARIOS.length, 13);
  for (const id of ldv.LDV_SCENARIOS.map(x => x.id)) {
    const r = ldv.generateScan(base(), id, o);
    assert.ok(r.summary.length && r.verdictText, id);
    assert.ok(r.field || r.series || r.map, `visual output present for ${id}`);
  }
  const t = base(); t.ldv.shutter = false; assert.match(ldv.stallReason(t), /shutter/i);
  const u = base(); u.ldv.filter = '10 kHz'; assert.ok(ldv.generateScan(u, 'point', o).peakVel < good.peakVel / 3, '10 kHz filter cuts the ~21 kHz resonance estimate');
  assert.ok(ldv.scanSeconds('modemap', 900) > ldv.scanSeconds('modemap', 16));

  // Overload clipping & waveform
  const ov = base(); ov.ldv.range = '1 mm/s/V'; ov.ldv.genAmp = 5;
  assert.equal(ldv.conditions(ov).overload, true, '1 mm/s/V with 5V drive overloads decoder');
  const tdOv = ldv.generateScan(ov, 'timedomain', o);
  assert.ok(Math.max(...tdOv.series.y) < 10.2, 'timedomain waveform is clipped near 9.5 mm/s');
  assert.ok(tdOv.summary.some(line => /clipped/i.test(line)));

  // FFT bandwidth, high-pass, speckle, averaging, startBlock
  const bw = base(); bw.ldv.bandwidth = '10 kHz';
  assert.ok(ldv.generateScan(bw, 'fft', o).summary.some(line => /OUTSIDE/i.test(line)));
  const hp = base(); hp.chamber.faraday = false; hp.ldv.highpass = '100 Hz';
  const hpOff = base(); hpOff.chamber.faraday = false; hpOff.ldv.highpass = 'Off';
  assert.ok(ldv.generateScan(hp, 'noise', o).noiseFloor < ldv.generateScan(hpOff, 'noise', o).noiseFloor, '100 Hz highpass attenuates 60 Hz hum');
  const av10 = base(); av10.ldv.averages = 10;
  assert.ok(ldv.conditions(av10).noise < ldv.conditions(base()).noise, 'averaging reduces noise');
  assert.ok(ldv.scanSeconds('point', 64, av10.ldv) > ldv.scanSeconds('point', 64, base().ldv), 'averaging increases scan time');
  const noGen = base(); noGen.ldv.genOn = false;
  assert.match(ldv.startBlock(noGen, 'transfer'), /generator/i);

  // Unit conversions, 3D alignment residual, presets, UFF export
  const disp = ldv.convertVelocity(4.2, 21000, 'disp'), acc = ldv.convertVelocity(4.2, 21000, 'accel');
  assert.equal(disp.unit, 'nm'); assert.ok(disp.value > 25 && disp.value < 40);
  assert.equal(acc.unit, 'm/s²'); assert.ok(acc.value > 400 && acc.value < 700);
  assert.equal(ldv.fieldComponent(good.field, 8, 'x').length, 64);
  assert.equal(ldv.headReturns(90, 0, 0, 0)[0], 90);
  assert.ok(ldv.alignment3dErrorUm(base()) < ldv.alignment3dErrorUm({ ...base(), failures: { ldvMisalign: true } }));
  assert.equal(ldv.LDV_DECODER_PRESETS.length, 4);
  const uffField = ldv.exportUff(good); assert.ok(uffField.includes('   151') && uffField.includes('    55'));
  const uffSeries = ldv.exportUff(ldv.generateScan(base(), 'fft', o)); assert.ok(uffSeries.includes('    58'));

  // Queue & macro engine: 'all' covers all 13 scenarios, retryPoor, stopOnPoor, loops, CSV
  const allMacro = ldvQ.BUILTIN_MACROS.find(m => m.id === 'all');
  assert.ok(allMacro, 'all-tests macro exists');
  const allScenarios = new Set(allMacro.steps.filter(st => st.kind === 'scan').map(st => st.scenario));
  for (const sc of ldv.LDV_SCENARIOS) assert.ok(allScenarios.has(sc.id), `all macro includes ${sc.id}`);

  let stPoor = base();
  let run = ldvQ.createRun('Retry check', [ldvQ.scanStep('point')], { autoAlign: false, retryPoor: true, loops: 2 }, stPoor.ldv, 'm1', '2026-12-12T00:00:00Z', '00:00:00');
  stPoor.ldv.queueRun = run;
  let res = ldvQ.advanceQueue(stPoor.ldv, { dt: 0.1, newId: () => 's1', clock: '00:00:01', state: stPoor });
  assert.equal(res.ldv.scanActive, true);
  res = ldvQ.advanceQueue({ ...res.ldv, scanActive: false }, { dt: 0.1, finished: { ...good, id: 's1', scenario: 'point', verdict: 'poor' }, newId: () => 's2', clock: '00:00:02', state: stPoor });
  assert.equal(res.ldv.queueRun.retried, true, 'POOR result triggers single retry');
  assert.equal(res.ldv.queueRun.index, 0);
  const csv = ldvQ.reportCsv(res.ldv.queueRun);
  assert.ok(csv.includes('# SPHERE LDV macro report') && csv.includes('Point spectrum'));
  console.log('PASS LDV scans & macros: 13 scenarios, settings, overload clipping, UFF export, and macro queue engine');
}

// ── live operation feed explains changes in plain English
{
  const p0 = base(), n0 = base(); n0.chamber = { ...n0.chamber, roughing: true };
  const a = act.deriveActivities(p0, n0); assert.equal(a.length, 1); assert.equal(a[0].anim, 'rough'); assert.ok(a[0].effects.length && a[0].what);
  const n1 = base(); n1.stage = { ...n1.stage, x: 10, motionId: 1 };
  assert.ok(act.deriveActivities(p0, n1).some(x => x.anim === 'stage' && /Hz/.test(x.effects.join(' '))));
  const off = base(); off.facility = { ...off.facility, power: false }; const down = act.deriveActivities(p0, off); assert.equal(down.length, 1, 'a breaker change is reported alone');
  assert.equal(act.deriveActivities(p0, base()).length, 0, 'no change, no entry');
  act.pushActivities(a, 'MG', 1000); act.pushActivities(a, 'MG', 1500);
  assert.equal(act.getActivities().length, 1, 'repeated identical actions are merged'); assert.equal(act.getActivities()[0].count, 2);
  console.log('PASS live operation feed: explanations, breaker handling, merging');
}
