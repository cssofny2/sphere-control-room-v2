import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTypeScript } from './load-typescript.mjs';

const od = await loadTypeScript(new URL('../src/simulation/overdrive.ts', import.meta.url));
const route = await loadTypeScript(new URL('../src/features/route.ts', import.meta.url));
const diff = await loadTypeScript(new URL('../src/features/difficulty.ts', import.meta.url));
const hotkeys = await loadTypeScript(new URL('../src/features/hotkeys.ts', import.meta.url));
const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

// 1. Cavity constants (frozen 101.6 mm / 4 in OD, 1.5875 mm wall hollow Cu; ~21 kHz estimate)
{
  const c = od.OFHC_CAVITY_CONSTANTS;
  assert.equal(c.diameterMm, 101.6); assert.equal(c.wallThicknessMm, 1.5875);
  assert.equal(c.nominalS00Hz, 21000, 'breathing-mode estimate is ~21 kHz, modal survey pending');
  assert.ok(c.massKg > 0.4 && c.massKg < 0.5, `hollow Cu sphere mass ~0.45 kg (got ${c.massKg})`);
  console.log('PASS OFHC copper cavity constants are physically consistent');
}

// 2. LC impedance matching network
{
  const tuned = od.computeLcMatch({ freqHz: 21000, cPiezoNf: 6.0, rLoadOhm: 5.2 });
  assert.ok(tuned.xCapacitiveOhm < -100, 'capacitive reactance is negative');
  assert.ok(tuned.unmatchedS11Db < 3, 'unmatched PZT-8 has poor return loss');
  assert.ok(tuned.matchedS11Db > 25, `matched return loss > 25 dB (got ${tuned.matchedS11Db})`);
  assert.ok(tuned.transferEfficiency > 0.99, 'matched LC network delivers >99% RF power');
  assert.equal(tuned.isMatched, true);

  const detuned = od.computeLcMatch({
    freqHz: 21000,
    cPiezoNf: 6.0,
    rLoadOhm: 5.2,
    tunedLsUh: tuned.requiredLsUh * 0.4,
    tunedCpNf: tuned.requiredCpNf * 0.4,
  });
  assert.equal(detuned.isMatched, false);
  assert.ok(detuned.reflectedFraction > 0.5, 'detuned network reflects >50% of RF power');
  console.log('PASS L-type LC impedance matching computes exact Ls/Cp and mismatch reflections');
}

// 3. Measured frequency importers (VNA, Experiment Runs ledger, LDV 3D scans)
{
  const liveVna = od.extractLiveVnaProfile(230512.345, [10, -5, 2], 1e-6);
  assert.equal(liveVna.lines[0].freqHz, 230512.345);
  assert.equal(liveVna.sourceType, 'vna');

  const ledger = od.extractLedgerProfiles([
    { id: 'r1', x: 20, y: 0, z: 15, resonance: 231420.12, qFactor: 4600, uncertaintyHz: 0.03, valid: true },
    { id: 'r2', x: 20, y: 0, z: 15, resonance: 231420.28, qFactor: 4700, uncertaintyHz: 0.02, valid: true },
    { id: 'r3', x: -10, y: 0, z: 0, resonance: 230048.0, qFactor: 4500, uncertaintyHz: 0.04, valid: false },
  ]);
  assert.equal(ledger.length, 1, 'invalid ledger records are excluded and same positions are pooled');
  assert.ok(Math.abs(ledger[0].baselineFreqHz - 231420.2) < 0.01);

  const ldv = od.extractLdvProfiles([
    { id: 's1', title: 'Broadband FFT', scenario: 'fft', f0: 233805.1, q: 4500, position: [5, 0, 0], returnPct: 92, snr: 80, verdict: 'good', series: { peaks: [{ x: 233.805, label: 'S00' }, { x: 306.2, label: 'Mode B' }] } },
  ]);
  assert.equal(ldv.length, 1);
  assert.equal(ldv[0].lines.length, 2);
  console.log('PASS VNA, Experiment Runs ledger, and LDV scan frequency importers work');
}

// 4. Multi-regime overdrive simulation (conventional vs LOC-1 coupling vs thermal confound + fail-safe)
{
  const envOptimal = {
    power: true,
    pressureTorr: 8.4e-7,
    temperatureC: 20.0,
    targetTempC: 20.0,
    faraday: true,
    isolation: true,
    clockLocked: true,
    clockHoldover: false,
    ldvPower: true,
    ldvShutter: true,
    opticalQuality: 98,
    stageXmm: 0,
    stageYmm: 0,
    stageZmm: 0,
    vnaCenterHz: 21000,
  };
  const profile = od.PRESET_PROFILES[0];

  const runRegime = (regime, extra = {}) => {
    const controls = {
      ...od.createInitialControlState(profile.baselineFreqHz),
      armed: true,
      engaged: true,
      regime,
      driveVrms: 92,
      overdriveGain: 3.5,
      emCouplingPct: 85,
      twinCoherenceTest: true,
      ...extra,
    };
    let s = od.createInitialSimulationState(profile.baseQ);
    for (let i = 0; i < 40; i++) {
      s = od.stepOverdriveSimulation(s, controls, profile, envOptimal, 0.25);
    }
    return { s, controls };
  };

  const conv = runRegime('conventional');
  assert.equal(conv.s.latest.deltaLambda, 0, 'conventional regime has zero anomalous deltaLambda');
  assert.ok(conv.s.latest.radialBreathingNm > 10, 'conventional regime still excites mechanical radial breathing');
  assert.ok(conv.s.latest.surfaceTempDeltaMk > 0, 'conventional regime models Joule/PZT self-heating');
  assert.equal(conv.s.stepCount, 0, 'conventional regime generates no anomalous micro-step discontinuities');

  const loc1 = runRegime('loc1_coupling');
  assert.ok(loc1.s.latest.overwhelmRatioDb > 20, `LOC-1 overdrive achieves high spectral overwhelm (${loc1.s.latest.overwhelmRatioDb} dB)`);
  assert.ok(loc1.s.latest.deltaLambda > 0.5, `LOC-1 coupling perturbs |deltaLambda| (${loc1.s.latest.deltaLambda})`);
  assert.ok(loc1.s.latest.nonThermalResidualNm > 50, `LOC-1 coupling produces non-thermal SLDV residual (${loc1.s.latest.nonThermalResidualNm} nm)`);
  assert.ok(['LOCATIONAL_DRIFT', 'TARGET_LOCK_SHIFT'].includes(loc1.s.latest.locationalState));
  assert.ok(loc1.s.latest.twinCorrelation > 0.3, 'Gate 3 twin cavity cross-correlation responds under LOC-1 coupling');

  const confound = runRegime('thermal_confound');
  assert.equal(confound.s.latest.deltaLambda, 0);
  assert.ok(confound.s.latest.thermalDriftNm > conv.s.latest.thermalDriftNm * 5, 'thermal confound produces large temperature-driven drift');
  assert.ok(confound.s.latest.nonThermalResidualNm < 15, 'thermal confound residual stays near zero once thermal drift is subtracted');

  // Breaker-off fail-safe
  const powerOff = od.stepOverdriveSimulation(
    od.createInitialSimulationState(),
    loc1.controls,
    profile,
    { ...envOptimal, power: false },
    0.25
  );
  assert.equal(powerOff.latest.driveVrms, 0);
  assert.equal(powerOff.latest.locationalState, 'STANDBY');

  // Gates, HDF5 export, CSV, and SCPI script
  const lc = od.computeLcMatch({ freqHz: profile.baselineFreqHz, cPiezoNf: loc1.controls.cPiezoNf, rLoadOhm: loc1.controls.rLoadOhm, tunedLsUh: loc1.controls.tunedLsUh, tunedCpNf: loc1.controls.tunedCpNf });
  const gates = od.evaluateGates(envOptimal, loc1.controls, lc, loc1.s);
  assert.equal(gates[0].status, 'complete', 'Gate 1 completes under high vacuum, Rb lock, and LC match');
  assert.equal(gates[1].status, 'complete', 'Gate 2 completes under >80 V_RMS overdrive');

  const hdf5 = od.buildHdf5SchemaExport(profile, loc1.controls, envOptimal, lc, loc1.s, 'OP-TEST', 'abc123');
  assert.ok(hdf5.watermark.includes('SYNTHETIC'));
  assert.equal(hdf5.metadata.sha256_hash, 'abc123');
  assert.equal(hdf5.derived_metrics.anomaly_mask.length, loc1.s.history.length);

  const csv = od.buildOverdriveCsv(loc1.s);
  assert.ok(csv.includes('delta_lambda') && csv.includes('anomaly_mask'));

  const scpi = od.generateScpiScript(profile, loc1.controls, lc);
  assert.ok(scpi.includes('21000.000') && scpi.includes(':CALC1:DATA? SDATA'));
  console.log('PASS multi-regime overdrive physics, gates, HDF5 export, CSV, and dynamic SCPI generator work');
}

// 5. Application wiring checks
{
  assert.equal(route.isPageId('overdrive'), true);
  assert.equal(route.pageFromHash('#/overdrive'), 'overdrive');
  assert.equal(diff.availableAt('Advanced', 'overdrive'), true);
  assert.equal(diff.availableAt('Full Simulation', 'overdrive'), true);
  assert.equal(diff.availableAt('Beginner', 'overdrive'), false);
  assert.equal(hotkeys.GOTO_KEYS.x.page, 'overdrive');
  const vercel = read('../vercel.json');
  assert.ok(vercel.includes('overdrive'), 'vercel.json redirects /overdrive');
  const app = read('../src/MetrologyLabV3.tsx');
  assert.ok(app.includes('OverdriveWorkspace') && app.includes('"overdrive"'), 'MetrologyLabV3 wires OverdriveWorkspace');
  const proto = read('../src/protocol/ProtocolWorkspace.tsx');
  assert.ok(proto.includes('Open Resonance Overdrive Lab'), 'ProtocolWorkspace links to Resonance Overdrive Lab');
  console.log('PASS Resonance Overdrive Lab is wired across routes, difficulty tiers, hotkeys, Vercel, and UI');
}
