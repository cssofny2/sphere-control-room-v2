// Ultra-precise vibrational frequency synthesis, RF LC impedance matching, and locational-state observer engine
// for the S.P.H.E.R.E. Virtual Lab (Protocol LOC-1 reference architecture).
// All outputs are synthetic educational simulations, not physical experimental evidence.

export type OverdriveRegime = 'conventional' | 'loc1_coupling' | 'thermal_confound';
export type DriveEnvelope = 'continuous' | 'ramp' | 'pulsed';
export type LocationalStateId =
  | 'STANDBY'
  | 'BASELINE_ANCHORED'
  | 'SPECTRAL_SATURATION'
  | 'PHASE_DECOUPLING'
  | 'LOCATIONAL_DRIFT'
  | 'TARGET_LOCK_SHIFT';

export interface FrequencyLine {
  id: string;
  label: string;
  freqHz: number;
  weight: number;       // 0..1 relative spectral amplitude
  phaseDeg: number;     // 0..360 deg phase alignment
  qFactor: number;
  enabled: boolean;
  source: 'vna' | 'ldv' | 'ledger' | 'preset' | 'custom';
  uncertaintyHz?: number;
}

export interface FrequencyProfile {
  id: string;
  name: string;
  sourceType: 'vna' | 'ldv' | 'ledger' | 'preset' | 'custom';
  capturedAt: string;
  positionLabel: string;
  xyzMm: [number, number, number];
  baselineFreqHz: number;
  baseQ: number;
  lines: FrequencyLine[];
  notes: string;
}

export interface LcNetworkInput {
  freqHz: number;
  cPiezoNf: number;
  rLoadOhm: number;
  z0Ohm?: number;
  tunedLsUh?: number | null;
  tunedCpNf?: number | null;
}

export interface LcMatchResult {
  freqHz: number;
  omega: number;
  z0Ohm: number;
  rLoadOhm: number;
  xCapacitiveOhm: number;
  unmatchedGamma: number;
  unmatchedS11Db: number;
  unmatchedVswr: number;
  requiredLsUh: number;
  requiredCpNf: number;
  activeLsUh: number;
  activeCpNf: number;
  matchedS11Db: number;
  matchedVswr: number;
  transferEfficiency: number;   // 0..1 fraction of forward power delivered to PZT-8 array
  reflectedFraction: number;    // 0..1 fraction reflected back to RF amplifier
  isMatched: boolean;           // S11 < -20 dB
}

export interface CavityConstants {
  diameterMm: number;
  wallThicknessMm: number;
  radiusM: number;
  youngsModulusPa: number;
  densityKgM3: number;
  poissonRatio: number;
  thermalCoeffPpmPerK: number;
  nominalS00Hz: number;
  massKg: number;
  volumeM3: number;
}

/** Frozen geometry (2026-12-19): 4 in (101.6 mm) OD thin hollow copper sphere, 1/16 in (1.5875 mm) wall. Synthetic Level 0 defaults; no real instrument is connected. */
export const OFHC_CAVITY_CONSTANTS: CavityConstants = (() => {
  const diameterMm = 101.6;
  const wallThicknessMm = 1.5875;
  const radiusM = (diameterMm / 2 - wallThicknessMm / 2) / 1000; // ~0.0500 m mid-wall radius
  const youngsModulusPa = 117e9;
  const densityKgM3 = 8940;
  const poissonRatio = 0.34;
  const volumeM3 = (4 / 3) * Math.PI * (Math.pow(diameterMm / 2000, 3) - Math.pow((diameterMm / 2 - wallThicknessMm) / 1000, 3));
  const massKg = densityKgM3 * volumeM3;
  // Expected breathing mode ~21 kHz: ESTIMATE for the frozen geometry, modal
  // survey (FEA + measured mode shapes) pending. Not derived from a thin-shell
  // formula and not a measurement.
  const nominalS00Hz = 21000;
  return {
    diameterMm,
    wallThicknessMm,
    radiusM,
    youngsModulusPa,
    densityKgM3,
    poissonRatio,
    thermalCoeffPpmPerK: -100,
    nominalS00Hz,
    massKg,
    volumeM3,
  };
})();

export interface LabEnvironmentSnapshot {
  power: boolean;
  pressureTorr: number;
  temperatureC: number;
  targetTempC: number;
  faraday: boolean;
  isolation: boolean;
  clockLocked: boolean;
  clockHoldover: boolean;
  ldvPower: boolean;
  ldvShutter: boolean;
  opticalQuality: number;
  stageXmm: number;
  stageYmm: number;
  stageZmm: number;
  vnaCenterHz: number;
}

export interface OverdriveControlState {
  armed: boolean;
  engaged: boolean;
  regime: OverdriveRegime;
  envelope: DriveEnvelope;
  driveVrms: number;          // 0..100 V_RMS (100W linear RF amp)
  overdriveGain: number;      // 1..5x coherent multi-tone stacking multiplier
  emCouplingPct: number;      // 0..100% orthogonal pulsed EM field (E x H)
  emPhaseDeg: number;         // 0..360 deg phase alignment
  galvanicIsolationOn: boolean;
  cPiezoNf: number;           // 1.5..12.0 nF
  rLoadOhm: number;           // 1.0..25.0 Ohm
  tunedLsUh: number;          // active series inductor (uH)
  tunedCpNf: number;          // active parallel trimmer capacitor (nF)
  targetOffsetMm: [number, number, number]; // target coordinate shift vector (e.g. A -> B)
  twinCoherenceTest: boolean; // Gate 3 shielded twin cavity cross-correlation toggle
}

export interface OverdriveTelemetryPoint {
  t: number;                  // elapsed overdrive run seconds
  driveVrms: number;
  deliveredWatts: number;
  reflectedWatts: number;
  overwhelmRatioDb: number;
  overwhelmPct: number;
  phaseCoherencePct: number;
  deltaLambda: number;        // dimensionless normalized |delta Lambda| (0..1+)
  locationalState: LocationalStateId;
  dispXNm: number;
  dispYNm: number;
  dispZNm: number;
  dispTotalNm: number;
  radialBreathingNm: number;
  nonThermalResidualNm: number;
  thermalDriftNm: number;
  surfaceTempDeltaMk: number;
  instantaneousQ: number;
  freqPullHz: number;
  thdPct: number;
  sldvNoiseFloorFmRtHz: number;
  twinCorrelation: number;    // 0..1 Gate 3 twin sphere cross-correlation
  anomalyStep: boolean;       // discontinuous displacement step flag (anomaly_mask)
  anomalyReason: string | null;
}

export interface OverdriveSimulationState {
  elapsedS: number;
  cumTempDeltaMk: number;
  dispXNm: number;
  dispYNm: number;
  dispZNm: number;
  thermalDriftNm: number;
  stepCount: number;
  peakDeltaLambda: number;
  peakDispNm: number;
  peakOverwhelmDb: number;
  history: OverdriveTelemetryPoint[];
  anomalies: { t: number; state: LocationalStateId; deltaNm: number; reason: string }[];
  latest: OverdriveTelemetryPoint;
}

export interface GateStatus {
  id: 'gate1' | 'gate2' | 'gate3';
  code: string;
  title: string;
  status: 'locked' | 'ready' | 'active' | 'complete';
  progressPct: number;
  detail: string;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function deterministicNoise(step: number, salt: number): number {
  const x = Math.sin((step + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/** Built-in Protocol LOC-1 reference frequency sets for immediate testing before or alongside custom lab captures. */
export const PRESET_PROFILES: FrequencyProfile[] = [
  {
    id: 'preset-loc1-s00',
    name: 'Protocol LOC-1 S00 Breathing Mode (101.6 mm / 4 in Cu, synthetic)',
    sourceType: 'preset',
    capturedAt: 'Protocol LOC-1 Reference',
    positionLabel: 'LOC-1 Cavity Origin (0, 0, 0 mm)',
    xyzMm: [0, 0, 0],
    baselineFreqHz: 21000.0,
    baseQ: 85400,
    notes: 'Synthetic preset: 101.6 mm (4 in) OD, 1.5875 mm wall hollow copper sphere; breathing mode ~21 kHz estimate (modal survey pending) with illustrative coupled sidebands rescaled from the previous preset. Not measured data.',
    lines: [
      { id: 's00-f1', label: 'S00 Radial Breathing', freqHz: 21000.0, weight: 1.0, phaseDeg: 0, qFactor: 85400, enabled: true, source: 'preset', uncertaintyHz: 0.008 },
      { id: 's00-f2', label: 'S20 Quadrupole Coupling', freqHz: 20703.0, weight: 0.62, phaseDeg: 90, qFactor: 62000, enabled: true, source: 'preset', uncertaintyHz: 0.012 },
      { id: 's00-f3', label: 'S00 Upper Sideband', freqHz: 21003.8, weight: 0.45, phaseDeg: 180, qFactor: 71000, enabled: true, source: 'preset', uncertaintyHz: 0.015 },
      { id: 's00-f4', label: '2nd Acoustic Harmonic', freqHz: 42000.0, weight: 0.28, phaseDeg: 270, qFactor: 48000, enabled: true, source: 'preset', uncertaintyHz: 0.025 },
    ],
  },
  {
    id: 'preset-loc1-pos-b',
    name: 'LOC-1 Target Position B Signature (+0.40 m Rail)',
    sourceType: 'preset',
    capturedAt: 'Protocol LOC-1 Synthetic B-Frame',
    positionLabel: 'Position B (+200, 0, +150 mm)',
    xyzMm: [20, 0, 15],
    baselineFreqHz: 21000.0,
    baseQ: 88200,
    notes: 'Synthetic Position B vibrational signature offset from Position A baseline to test target-frame spectral overwhelm and locational state observation.',
    lines: [
      { id: 'posb-f1', label: 'Position B Primary Mode', freqHz: 20892.7, weight: 1.0, phaseDeg: 0, qFactor: 88200, enabled: true, source: 'preset', uncertaintyHz: 0.009 },
      { id: 'posb-f2', label: 'Position B Breathing Lock', freqHz: 21001.7, weight: 0.78, phaseDeg: 90, qFactor: 81500, enabled: true, source: 'preset', uncertaintyHz: 0.011 },
      { id: 'posb-f3', label: 'Differential Beat Carrier', freqHz: 20798.1, weight: 0.52, phaseDeg: 180, qFactor: 54000, enabled: true, source: 'preset', uncertaintyHz: 0.018 },
      { id: 'posb-f4', label: 'Quadrupole Phase Lock', freqHz: 27121.9, weight: 0.34, phaseDeg: 270, qFactor: 42000, enabled: true, source: 'preset', uncertaintyHz: 0.03 },
    ],
  },
  {
    id: 'preset-multi-modal',
    name: '5-Tone Ultra-Precise Overdrive Stack (Rb-Locked)',
    sourceType: 'preset',
    capturedAt: 'DDS Multi-Tone Reference',
    positionLabel: 'Target Vector (+30, -10, +20 mm)',
    xyzMm: [30, -10, 20],
    baselineFreqHz: 21000.0,
    baseQ: 92000,
    notes: 'Coherent 5-frequency harmonic stack phase-locked to 10 MHz SRS FS725 Rubidium reference for maximum spectral saturation.',
    lines: [
      { id: 'mm-f1', label: 'Primary Breathing S00', freqHz: 21000.0, weight: 1.0, phaseDeg: 0, qFactor: 92000, enabled: true, source: 'preset', uncertaintyHz: 0.005 },
      { id: 'mm-f2', label: 'Target Coordinate Resonance', freqHz: 20980.5, weight: 0.92, phaseDeg: 72, qFactor: 86000, enabled: true, source: 'preset', uncertaintyHz: 0.006 },
      { id: 'mm-f3', label: 'l=2, m=0 Equatorial Mode', freqHz: 20703.0, weight: 0.65, phaseDeg: 144, qFactor: 68000, enabled: true, source: 'preset', uncertaintyHz: 0.01 },
      { id: 'mm-f4', label: 'l=3, m=0 Tri-Band Overtone', freqHz: 27144.4, weight: 0.42, phaseDeg: 216, qFactor: 52000, enabled: true, source: 'preset', uncertaintyHz: 0.014 },
      { id: 'mm-f5', label: '2nd Harmonic Phase Anchor', freqHz: 42000.0, weight: 0.3, phaseDeg: 288, qFactor: 45000, enabled: true, source: 'preset', uncertaintyHz: 0.02 },
    ],
  },
];

/** Compute exact L-type LC impedance matching parameters and live match efficiency at a target frequency. */
export function computeLcMatch(input: LcNetworkInput): LcMatchResult {
  const freqHz = clamp(Number.isFinite(input.freqHz) ? input.freqHz : 21000, 1000, 5000000);
  const cPiezoNf = clamp(Number.isFinite(input.cPiezoNf) ? input.cPiezoNf : 6.0, 0.5, 50.0);
  const rLoadOhm = clamp(Number.isFinite(input.rLoadOhm) ? input.rLoadOhm : 5.2, 0.5, 49.5);
  const z0Ohm = clamp(Number.isFinite(input.z0Ohm ?? 50) ? (input.z0Ohm ?? 50) : 50, 10, 200);

  const omega = 2 * Math.PI * freqHz;
  const cFarads = cPiezoNf * 1e-9;
  const xCapacitiveOhm = -1 / (omega * cFarads);

  // Unmatched reflection coefficient Gamma = (Z - Z0) / (Z + Z0)
  const numRe = rLoadOhm - z0Ohm;
  const numIm = xCapacitiveOhm;
  const denRe = rLoadOhm + z0Ohm;
  const denIm = xCapacitiveOhm;
  const unmatchedGamma = Math.sqrt((numRe * numRe + numIm * numIm) / Math.max(1e-12, denRe * denRe + denIm * denIm));
  const unmatchedS11Db = -20 * Math.log10(Math.max(unmatchedGamma, 1e-12));
  const unmatchedVswr = (1 + unmatchedGamma) / Math.max(1 - unmatchedGamma, 1e-6);

  // Exact L-network values to cancel capacitive reactance and step R_L up to Z0
  const qMatch = Math.sqrt(Math.max(z0Ohm / rLoadOhm - 1, 0.01));
  const requiredLsUh = ((Math.abs(xCapacitiveOhm) + qMatch * rLoadOhm) / omega) * 1e6;
  const requiredCpNf = (qMatch / (omega * z0Ohm)) * 1e9;

  const activeLsUh = input.tunedLsUh != null && Number.isFinite(input.tunedLsUh) ? Math.max(0.1, input.tunedLsUh) : requiredLsUh;
  const activeCpNf = input.tunedCpNf != null && Number.isFinite(input.tunedCpNf) ? Math.max(0.05, input.tunedCpNf) : requiredCpNf;

  // Evaluate actual input impedance seen by the 50 Ohm RF amplifier with active Ls (series with load) and Cp (shunt across input)
  // Z_branch = R_L + j*(omega*Ls + X_C)
  const xBranch = omega * (activeLsUh * 1e-6) + xCapacitiveOhm;
  const magSq = rLoadOhm * rLoadOhm + xBranch * xBranch;
  const gBranch = rLoadOhm / Math.max(1e-12, magSq);
  const bBranch = -xBranch / Math.max(1e-12, magSq);
  const bShunt = omega * (activeCpNf * 1e-9);
  const yTotalRe = gBranch;
  const yTotalIm = bBranch + bShunt;
  const yMagSq = yTotalRe * yTotalRe + yTotalIm * yTotalIm;
  const zInRe = yTotalRe / Math.max(1e-12, yMagSq);
  const zInIm = -yTotalIm / Math.max(1e-12, yMagSq);

  const mNumRe = zInRe - z0Ohm;
  const mNumIm = zInIm;
  const mDenRe = zInRe + z0Ohm;
  const mDenIm = zInIm;
  const matchedGamma = Math.sqrt((mNumRe * mNumRe + mNumIm * mNumIm) / Math.max(1e-12, mDenRe * mDenRe + mDenIm * mDenIm));
  const matchedS11Db = -20 * Math.log10(Math.max(matchedGamma, 1e-4));
  const matchedVswr = (1 + matchedGamma) / Math.max(1 - matchedGamma, 1e-4);

  const reflectedFraction = clamp(matchedGamma * matchedGamma, 0, 0.99);
  const transferEfficiency = clamp(1 - reflectedFraction, 0.01, 1);

  return {
    freqHz,
    omega,
    z0Ohm,
    rLoadOhm,
    xCapacitiveOhm,
    unmatchedGamma,
    unmatchedS11Db,
    unmatchedVswr,
    requiredLsUh,
    requiredCpNf,
    activeLsUh,
    activeCpNf,
    matchedS11Db,
    matchedVswr,
    transferEfficiency,
    reflectedFraction,
    isMatched: matchedS11Db >= 20, // return loss >= 20 dB (S11 <= -20 dB)
  };
}

/** Build a FrequencyProfile directly from the live VNA resonance and current stage coordinates. */
export function extractLiveVnaProfile(
  f0Hz: number,
  xyzMm: [number, number, number],
  pressureTorr: number,
  label = 'Live VNA Measured Resonance'
): FrequencyProfile {
  const safeF0 = Number.isFinite(f0Hz) && f0Hz > 1000 ? f0Hz : 21000;
  const baseQ = pressureTorr < 1e-3 ? 85000 : pressureTorr < 1 ? 24000 : 1200;
  return {
    id: `live-vna-${Math.round(safeF0 * 100)}`,
    name: `${label} (${(safeF0 / 1000).toFixed(3)} kHz)`,
    sourceType: 'vna',
    capturedAt: new Date().toLocaleTimeString(),
    positionLabel: `X ${xyzMm[0].toFixed(1)}, Y ${xyzMm[1].toFixed(1)}, Z ${xyzMm[2].toFixed(1)} mm`,
    xyzMm,
    baselineFreqHz: safeF0,
    baseQ,
    notes: `Captured live from VNA S11 resonance at ${safeF0.toFixed(3)} Hz with harmonic overtone lock.`,
    lines: [
      { id: 'vna-f1', label: 'Measured Fundamental f0', freqHz: Number(safeF0.toFixed(3)), weight: 1.0, phaseDeg: 0, qFactor: baseQ, enabled: true, source: 'vna', uncertaintyHz: 0.018 },
      { id: 'vna-f2', label: 'Radial Breathing Coupling', freqHz: Number((safeF0 * 1.0143).toFixed(3)), weight: 0.68, phaseDeg: 90, qFactor: Math.round(baseQ * 0.9), enabled: true, source: 'vna', uncertaintyHz: 0.024 },
      { id: 'vna-f3', label: 'Upper Overtone Mode B', freqHz: Number((safeF0 * 1.31).toFixed(3)), weight: 0.42, phaseDeg: 180, qFactor: Math.round(baseQ * 0.72), enabled: true, source: 'vna', uncertaintyHz: 0.035 },
      { id: 'vna-f4', label: '2nd Harmonic Lock', freqHz: Number((safeF0 * 2.0).toFixed(3)), weight: 0.25, phaseDeg: 270, qFactor: Math.round(baseQ * 0.55), enabled: true, source: 'vna', uncertaintyHz: 0.05 },
    ],
  };
}

/** Group recorded measurements from Experiment Runs ledger into selectable locational FrequencyProfiles. */
export function extractLedgerProfiles(records: readonly Record<string, any>[]): FrequencyProfile[] {
  if (!Array.isArray(records) || records.length === 0) return [];
  const valid = records.filter(r => r && r.valid !== false && Number.isFinite(Number(r.resonance)));
  if (!valid.length) return [];

  const groups = new Map<string, Record<string, any>[]>();
  for (const r of valid) {
    const x = Number(r.x ?? 0);
    const y = Number(r.y ?? 0);
    const z = Number(r.z ?? 0);
    const key = `${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`;
    const list = groups.get(key) || [];
    list.push(r);
    groups.set(key, list);
  }

  const out: FrequencyProfile[] = [];
  let idx = 0;
  for (const [, list] of groups) {
    idx++;
    const meanF0 = list.reduce((sum, r) => sum + Number(r.resonance), 0) / list.length;
    const meanQ = list.reduce((sum, r) => sum + (Number.isFinite(Number(r.qFactor)) ? Number(r.qFactor) : 4500), 0) / list.length;
    const meanUnc = list.reduce((sum, r) => sum + (Number.isFinite(Number(r.uncertaintyHz)) ? Number(r.uncertaintyHz) : 0.04), 0) / list.length;
    const first = list[0];
    const xyzMm: [number, number, number] = [Number(first.x ?? 0), Number(first.y ?? 0), Number(first.z ?? 0)];
    out.push({
      id: `ledger-pos-${idx}-${Math.round(meanF0)}`,
      name: `Recorded Point (${xyzMm[0].toFixed(1)}, ${xyzMm[1].toFixed(1)}, ${xyzMm[2].toFixed(1)} mm) · ${(meanF0 / 1000).toFixed(3)} kHz`,
      sourceType: 'ledger',
      capturedAt: String(first.timestamp || 'Ledger Run'),
      positionLabel: `X ${xyzMm[0].toFixed(1)}, Y ${xyzMm[1].toFixed(1)}, Z ${xyzMm[2].toFixed(1)} mm (${list.length} meas.)`,
      xyzMm,
      baselineFreqHz: Number(meanF0.toFixed(3)),
      baseQ: Math.round(meanQ),
      notes: `Imported from Experiment Runs ledger (${list.length} valid measurement${list.length === 1 ? '' : 's'}, mean u = ${meanUnc.toFixed(3)} Hz).`,
      lines: [
        { id: `led-${idx}-1`, label: 'Ledger Fitted f0', freqHz: Number(meanF0.toFixed(3)), weight: 1.0, phaseDeg: 0, qFactor: Math.round(meanQ), enabled: true, source: 'ledger', uncertaintyHz: Number(meanUnc.toFixed(4)) },
        { id: `led-${idx}-2`, label: 'Sideband +1/Q Harmonic', freqHz: Number((meanF0 + meanF0 / Math.max(500, meanQ)).toFixed(3)), weight: 0.55, phaseDeg: 90, qFactor: Math.round(meanQ * 0.85), enabled: true, source: 'ledger', uncertaintyHz: Number((meanUnc * 1.3).toFixed(4)) },
        { id: `led-${idx}-3`, label: 'Modal Coupling (1.31x)', freqHz: Number((meanF0 * 1.31).toFixed(3)), weight: 0.38, phaseDeg: 180, qFactor: Math.round(meanQ * 0.7), enabled: true, source: 'ledger', uncertaintyHz: Number((meanUnc * 1.8).toFixed(4)) },
      ],
    });
  }
  return out.slice(0, 12);
}

/** Extract measured optical vibrational spectra from completed LDV 3D scans. */
export function extractLdvProfiles(scanHistory: readonly Record<string, any>[]): FrequencyProfile[] {
  if (!Array.isArray(scanHistory) || scanHistory.length === 0) return [];
  return scanHistory
    .filter(s => s && Number.isFinite(Number(s.f0)))
    .slice(0, 8)
    .map((s, i) => {
      const f0 = Number(s.f0);
      const q = Number.isFinite(Number(s.q)) ? Number(s.q) : 4500;
      const pos: [number, number, number] = Array.isArray(s.position) && s.position.length === 3
        ? [Number(s.position[0]), Number(s.position[1]), Number(s.position[2])]
        : [0, 0, 0];
      const peaks: FrequencyLine[] = Array.isArray(s.series?.peaks) && s.series.peaks.length
        ? s.series.peaks.map((p: any, pi: number) => ({
            id: `ldv-${i}-p${pi}`,
            label: `LDV ${String(p.label || `Mode ${pi + 1}`)}`,
            freqHz: Number((Number(p.x) * 1000).toFixed(3)),
            weight: pi === 1 ? 1.0 : Number(Math.max(0.25, 0.85 - pi * 0.14).toFixed(2)),
            phaseDeg: (pi * 90) % 360,
            qFactor: Math.round(q * (pi === 1 ? 1 : 0.78)),
            enabled: true,
            source: 'ldv' as const,
            uncertaintyHz: 0.015,
          }))
        : [
            { id: `ldv-${i}-1`, label: `LDV Optical Mode (${s.mode || '2,0'})`, freqHz: Number(f0.toFixed(3)), weight: 1.0, phaseDeg: 0, qFactor: Math.round(q), enabled: true, source: 'ldv', uncertaintyHz: 0.012 },
            { id: `ldv-${i}-2`, label: 'LDV Harmonic B (1.31x)', freqHz: Number((f0 * 1.31).toFixed(3)), weight: 0.55, phaseDeg: 90, qFactor: Math.round(q * 0.8), enabled: true, source: 'ldv', uncertaintyHz: 0.02 },
            { id: `ldv-${i}-3`, label: 'LDV 2nd Harmonic', freqHz: Number((f0 * 2.04).toFixed(3)), weight: 0.28, phaseDeg: 180, qFactor: Math.round(q * 0.6), enabled: true, source: 'ldv', uncertaintyHz: 0.03 },
          ];
      return {
        id: `ldv-scan-${s.id || i}`,
        name: `LDV ${String(s.title || 'Scan')} · ${(f0 / 1000).toFixed(3)} kHz`,
        sourceType: 'ldv',
        capturedAt: String(s.clock || s.iso || 'LDV Scan'),
        positionLabel: `X ${pos[0].toFixed(1)}, Y ${pos[1].toFixed(1)}, Z ${pos[2].toFixed(1)} mm (${String(s.verdict || 'good').toUpperCase()})`,
        xyzMm: pos,
        baselineFreqHz: Number(f0.toFixed(3)),
        baseQ: Math.round(q),
        notes: `Imported from Polytec 3D SLDV scan (${String(s.scenario || 'point')}, optical return ${Number(s.returnPct ?? 0).toFixed(0)}%, SNR ${Number(s.snr ?? 0).toFixed(0)}:1).`,
        lines: peaks,
      };
    });
}

export function createInitialControlState(primaryFreqHz = 21000): OverdriveControlState {
  const initialMatch = computeLcMatch({ freqHz: primaryFreqHz, cPiezoNf: 6.0, rLoadOhm: 5.2 });
  return {
    armed: false,
    engaged: false,
    regime: 'loc1_coupling',
    envelope: 'continuous',
    driveVrms: 85,
    overdriveGain: 2.8,
    emCouplingPct: 75,
    emPhaseDeg: 0,
    galvanicIsolationOn: true,
    cPiezoNf: 6.0,
    rLoadOhm: 5.2,
    tunedLsUh: Number(initialMatch.requiredLsUh.toFixed(2)),
    tunedCpNf: Number(initialMatch.requiredCpNf.toFixed(2)),
    targetOffsetMm: [20, 0, 15],
    twinCoherenceTest: false,
  };
}

export function createInitialSimulationState(baseQ = 85400): OverdriveSimulationState {
  const zero: OverdriveTelemetryPoint = {
    t: 0,
    driveVrms: 0,
    deliveredWatts: 0,
    reflectedWatts: 0,
    overwhelmRatioDb: 0,
    overwhelmPct: 0,
    phaseCoherencePct: 0,
    deltaLambda: 0,
    locationalState: 'STANDBY',
    dispXNm: 0,
    dispYNm: 0,
    dispZNm: 0,
    dispTotalNm: 0,
    radialBreathingNm: 0,
    nonThermalResidualNm: 0,
    thermalDriftNm: 0,
    surfaceTempDeltaMk: 0,
    instantaneousQ: baseQ,
    freqPullHz: 0,
    thdPct: 0.05,
    sldvNoiseFloorFmRtHz: 8.5,
    twinCorrelation: 0,
    anomalyStep: false,
    anomalyReason: null,
  };
  return {
    elapsedS: 0,
    cumTempDeltaMk: 0,
    dispXNm: 0,
    dispYNm: 0,
    dispZNm: 0,
    thermalDriftNm: 0,
    stepCount: 0,
    peakDeltaLambda: 0,
    peakDispNm: 0,
    peakOverwhelmDb: 0,
    history: [zero],
    anomalies: [],
    latest: zero,
  };
}

/** Advance the Resonance Overdrive & Locational State Observer by dt seconds. */
export function stepOverdriveSimulation(
  prev: OverdriveSimulationState,
  controls: OverdriveControlState,
  profile: FrequencyProfile,
  env: LabEnvironmentSnapshot,
  dt: number
): OverdriveSimulationState {
  const stepDt = clamp(dt, 0.02, 1.0);
  const enabledLines = profile.lines.filter(l => l.enabled && l.weight > 0);
  const primaryLine = enabledLines[0] || profile.lines[0];
  const primaryFreqHz = primaryLine?.freqHz || profile.baselineFreqHz || 21000;

  const lc = computeLcMatch({
    freqHz: primaryFreqHz,
    cPiezoNf: controls.cPiezoNf,
    rLoadOhm: controls.rLoadOhm,
    tunedLsUh: controls.tunedLsUh,
    tunedCpNf: controls.tunedCpNf,
  });

  // Vacuum dramatically elevates mechanical Q (Protocol LOC-1 TVAC < 1e-6 Torr => Q > 8.5e4)
  const pressure = Math.max(1e-7, env.pressureTorr);
  const vacuumFactor = pressure <= 1e-5
    ? 1.0
    : pressure <= 1e-3
      ? 0.82
      : pressure <= 1
        ? 0.35
        : 0.02;
  const effectiveBaseQ = Math.round(clamp(1200 + (Math.max(profile.baseQ, 85000) - 1200) * vacuumFactor, 1200, 110000));

  // Metrology noise floor (Polytec PSV-500-3D-HV < 10 fm/rtHz under optimal vacuum/isolation/Faraday)
  const opticalFactor = env.ldvPower && env.ldvShutter ? clamp(env.opticalQuality / 100, 0.15, 1) : 0.15;
  const sldvNoiseFloorFmRtHz =
    7.8
    * (env.isolation ? 1 : 4.8)
    * (env.faraday ? 1 : 2.9)
    * (controls.galvanicIsolationOn ? 1 : 2.4)
    * (1 / opticalFactor);

  const canDrive = env.power && controls.armed && controls.engaged && enabledLines.length > 0;
  const tNext = canDrive ? prev.elapsedS + stepDt : prev.elapsedS;
  const stepIdx = prev.history.length;

  // Envelope modulation
  let envMultiplier = 0;
  if (canDrive) {
    if (controls.envelope === 'ramp') {
      envMultiplier = clamp(tNext / 12, 0.08, 1);
    } else if (controls.envelope === 'pulsed') {
      const cyc = tNext % 4;
      envMultiplier = cyc < 2.6 ? 1.0 : 0.18;
    } else {
      envMultiplier = 1.0;
    }
  }

  const activeVrms = canDrive ? controls.driveVrms * envMultiplier : 0;
  const forwardWatts = (activeVrms * activeVrms) / 100; // 100 V_RMS -> 100 W into matched 50 Ohm dual-bridge load
  const deliveredWatts = forwardWatts * lc.transferEfficiency;
  const reflectedWatts = forwardWatts * lc.reflectedFraction;

  // Spectral stacking & phase coherence across active measured frequencies
  const weightedToneSum = enabledLines.reduce((acc, l) => acc + l.weight, 0);
  const spectralComplexity = clamp(weightedToneSum / 1.5, 0.35, 2.2);
  const clockCoherence = env.clockLocked && !env.clockHoldover ? 1.0 : env.clockLocked ? 0.72 : 0.34;
  const emiCoherence = (env.faraday ? 1.0 : 0.58) * (controls.galvanicIsolationOn ? 1.0 : 0.65);
  const phaseAlignment = 0.5 + 0.5 * Math.cos((controls.emPhaseDeg * Math.PI) / 180);
  const phaseCoherencePct = canDrive
    ? clamp(100 * clockCoherence * emiCoherence * (0.65 + 0.35 * phaseAlignment) * (0.55 + 0.45 * lc.transferEfficiency), 0, 99.8)
    : 0;

  // Overwhelm Ratio: compares applied coherent spectral energy density to native ambient thermal/baseline energy
  const rawOverwhelmLinear = canDrive
    ? (deliveredWatts * controls.overdriveGain * spectralComplexity * (effectiveBaseQ / 12000)) / 3.5
    : 0;
  const overwhelmRatioDb = rawOverwhelmLinear > 0 ? clamp(10 * Math.log10(1 + rawOverwhelmLinear * 10), 0, 48) : 0;
  const overwhelmPct = clamp((overwhelmRatioDb / 32) * 100, 0, 100);

  // Joule & PZT hysteresis self-heating (mK), cooled back toward chamber setpoint when drive stops
  const heatRateMkPerS = canDrive
    ? (deliveredWatts * (controls.regime === 'thermal_confound' ? 2.4 : 0.38) + reflectedWatts * 0.45) * (pressure < 1e-3 ? 1.35 : 0.45)
    : 0;
  const coolRate = pressure < 1e-3 ? 0.08 : 0.25;
  const cumTempDeltaMk = Math.max(0, prev.cumTempDeltaMk + (heatRateMkPerS - prev.cumTempDeltaMk * coolRate) * stepDt);

  // Duffing / nonlinear softening & thermal frequency pull (Hz)
  const thermalFreqPullHz = (cumTempDeltaMk / 1000) * (OFHC_CAVITY_CONSTANTS.thermalCoeffPpmPerK * 1e-6) * primaryFreqHz;
  const nonlinearSofteningHz = canDrive ? -0.0022 * deliveredWatts * controls.overdriveGain : 0;
  const freqPullHz = thermalFreqPullHz + nonlinearSofteningHz;

  // Instantaneous cavity Q drops modestly under heavy nonlinear drive compression
  const qCompression = 1 / (1 + (deliveredWatts / 140) * 0.28);
  const instantaneousQ = Math.round(effectiveBaseQ * qCompression);

  // Harmonic distortion (THD %) rises with high drive or bad LC matching
  const thdPct = canDrive
    ? clamp(0.08 + 0.004 * deliveredWatts + 2.8 * lc.reflectedFraction + (controls.galvanicIsolationOn ? 0 : 1.4), 0.05, 18)
    : 0.05;

  // Radial breathing displacement amplitude u_r (nm)
  const radialBreathingNm = canDrive
    ? clamp(Math.sqrt(deliveredWatts) * 18.5 * (effectiveBaseQ / 50000) * (0.6 + 0.4 * spectralComplexity), 0, 420)
    : 0;

  // Thermal expansion / fixture creep displacement (nm)
  const thermalExpansionPerMk = controls.regime === 'thermal_confound' ? 14.5 : 1.1;
  const targetThermalDriftNm = cumTempDeltaMk * thermalExpansionPerMk;
  const thermalDriftNm = prev.thermalDriftNm + (targetThermalDriftNm - prev.thermalDriftNm) * clamp(stepDt * 1.4, 0, 1);

  // Locational Variable Tensor Perturbation |delta Lambda|
  // Protocol LOC-1 Gate 2 equation: delta_Lambda = T(integral E x H . dA) * (Q_mech / (rho * V))
  const emFactor = clamp(controls.emCouplingPct / 100, 0, 1) * (0.35 + 0.65 * phaseAlignment);
  const qDensityTerm = effectiveBaseQ / 85000;
  const thresholdFactor = activeVrms >= 60 ? clamp((activeVrms - 55) / 35, 0, 1.35) : 0;

  let deltaLambda = 0;
  if (canDrive && controls.regime === 'loc1_coupling') {
    deltaLambda = clamp(
      (overwhelmPct / 100) * (phaseCoherencePct / 100) * (0.28 + 0.72 * emFactor) * qDensityTerm * thresholdFactor * 1.15,
      0,
      1.25
    );
  }

  // Unit target vector for directional locational drift
  const [tx, ty, tz] = controls.targetOffsetMm;
  const tNorm = Math.hypot(tx, ty, tz) || 1;
  const ux = tx / tNorm;
  const uy = ty / tNorm;
  const uz = tz / tNorm;

  let dispXNm = prev.dispXNm;
  let dispYNm = prev.dispYNm;
  let dispZNm = prev.dispZNm;
  let anomalyStep = false;
  let anomalyReason: string | null = null;
  let stepCount = prev.stepCount;

  const noiseNm = (sldvNoiseFloorFmRtHz * 1e-6) * 18; // scaled visible picometer/nanometer readout jitter

  if (!canDrive) {
    // Relax smoothly toward residual thermal position when drive is turned off
    const relax = clamp(stepDt * 1.2, 0, 1);
    dispXNm = prev.dispXNm + (thermalDriftNm * 0.45 - prev.dispXNm) * relax;
    dispYNm = prev.dispYNm + (thermalDriftNm * 0.12 - prev.dispYNm) * relax;
    dispZNm = prev.dispZNm + (thermalDriftNm * 0.25 - prev.dispZNm) * relax;
  } else if (controls.regime === 'conventional') {
    // Purely conventional: acoustic radiation pressure micro-creep (< 12 nm) + isotropic thermal expansion
    const radCreep = Math.sqrt(deliveredWatts) * 0.85;
    const iso = 1 / Math.sqrt(3);
    dispXNm = thermalDriftNm * iso + radCreep * 0.3 + deterministicNoise(stepIdx, 1) * noiseNm;
    dispYNm = thermalDriftNm * iso + deterministicNoise(stepIdx, 2) * noiseNm;
    dispZNm = thermalDriftNm * iso + radCreep * 0.2 + deterministicNoise(stepIdx, 3) * noiseNm;
  } else if (controls.regime === 'thermal_confound') {
    // Asymmetric Invar gimbal + PZT heating mimics a directional drift tightly coupled to Pt100 RTD temperature!
    // Unit direction vector (0.85, 0.28, 0.446) has norm ~1.000 so total displacement tracks thermalDriftNm closely.
    dispXNm = thermalDriftNm * 0.85 + deterministicNoise(stepIdx, 11) * (noiseNm + 1.2);
    dispYNm = thermalDriftNm * 0.28 + deterministicNoise(stepIdx, 12) * (noiseNm + 0.8);
    dispZNm = thermalDriftNm * 0.446 + deterministicNoise(stepIdx, 13) * (noiseNm + 0.8);
  } else {
    // Hypothetical Protocol LOC-1 Gate 2 coupling model: smooth drift + discrete micro-step discontinuities
    const baseDriftRateNmPerS = deltaLambda > 0.22 ? Math.pow(deltaLambda, 1.8) * 195 : 0;
    let stepJumpNm = 0;
    if (deltaLambda >= 0.48) {
      const stepSignal = Math.sin(tNext * 2.15 + stepIdx * 0.37) + deterministicNoise(stepIdx, 29) * 0.45;
      if (stepSignal > 1.02) {
        stepJumpNm = 28 + deltaLambda * 95;
        anomalyStep = true;
        stepCount += 1;
        anomalyReason = `Discontinuous Δu = +${stepJumpNm.toFixed(1)} nm micro-step (|δΛ|=${deltaLambda.toFixed(3)}, ΔT=${cumTempDeltaMk.toFixed(1)} mK)`;
      }
    }
    const maxPullNm = 4800;
    const currentProj = dispXNm * ux + dispYNm * uy + dispZNm * uz;
    const roomFactor = clamp(1 - currentProj / maxPullNm, 0.05, 1);
    const deltaStep = (baseDriftRateNmPerS * stepDt + stepJumpNm) * roomFactor;
    dispXNm = prev.dispXNm + ux * deltaStep + (thermalDriftNm - prev.thermalDriftNm) * 0.3 + deterministicNoise(stepIdx, 21) * noiseNm;
    dispYNm = prev.dispYNm + uy * deltaStep + (thermalDriftNm - prev.thermalDriftNm) * 0.15 + deterministicNoise(stepIdx, 22) * noiseNm;
    dispZNm = prev.dispZNm + uz * deltaStep + (thermalDriftNm - prev.thermalDriftNm) * 0.25 + deterministicNoise(stepIdx, 23) * noiseNm;
  }

  const dispTotalNm = Math.hypot(dispXNm, dispYNm, dispZNm);
  const nonThermalResidualNm = Math.max(0, dispTotalNm - thermalDriftNm);

  // Classify Locational State
  let locationalState: LocationalStateId = 'STANDBY';
  if (!canDrive) {
    locationalState = env.power ? 'BASELINE_ANCHORED' : 'STANDBY';
  } else if (controls.regime === 'loc1_coupling') {
    if (deltaLambda >= 0.82 && dispTotalNm >= 600) locationalState = 'TARGET_LOCK_SHIFT';
    else if (deltaLambda >= 0.48 || stepCount > 0) locationalState = 'LOCATIONAL_DRIFT';
    else if (deltaLambda >= 0.22) locationalState = 'PHASE_DECOUPLING';
    else if (overwhelmPct >= 55) locationalState = 'SPECTRAL_SATURATION';
    else locationalState = 'BASELINE_ANCHORED';
  } else {
    locationalState = overwhelmPct >= 55 ? 'SPECTRAL_SATURATION' : 'BASELINE_ANCHORED';
  }

  // Gate 3 Twin Cavity Cross-Correlation (synthetic)
  const twinCorrelation = canDrive && controls.twinCoherenceTest
    ? controls.regime === 'loc1_coupling'
      ? clamp(deltaLambda * 0.84 * (phaseCoherencePct / 100) + Math.abs(deterministicNoise(stepIdx, 41)) * 0.04, 0, 0.96)
      : clamp(0.02 + Math.abs(deterministicNoise(stepIdx, 41)) * 0.05, 0, 0.12)
    : 0;

  const point: OverdriveTelemetryPoint = {
    t: Number(tNext.toFixed(2)),
    driveVrms: Number(activeVrms.toFixed(1)),
    deliveredWatts: Number(deliveredWatts.toFixed(2)),
    reflectedWatts: Number(reflectedWatts.toFixed(2)),
    overwhelmRatioDb: Number(overwhelmRatioDb.toFixed(2)),
    overwhelmPct: Number(overwhelmPct.toFixed(1)),
    phaseCoherencePct: Number(phaseCoherencePct.toFixed(1)),
    deltaLambda: Number(deltaLambda.toFixed(4)),
    locationalState,
    dispXNm: Number(dispXNm.toFixed(2)),
    dispYNm: Number(dispYNm.toFixed(2)),
    dispZNm: Number(dispZNm.toFixed(2)),
    dispTotalNm: Number(dispTotalNm.toFixed(2)),
    radialBreathingNm: Number(radialBreathingNm.toFixed(2)),
    nonThermalResidualNm: Number(nonThermalResidualNm.toFixed(2)),
    thermalDriftNm: Number(thermalDriftNm.toFixed(2)),
    surfaceTempDeltaMk: Number(cumTempDeltaMk.toFixed(2)),
    instantaneousQ,
    freqPullHz: Number(freqPullHz.toFixed(4)),
    thdPct: Number(thdPct.toFixed(2)),
    sldvNoiseFloorFmRtHz: Number(sldvNoiseFloorFmRtHz.toFixed(2)),
    twinCorrelation: Number(twinCorrelation.toFixed(3)),
    anomalyStep,
    anomalyReason,
  };

  const anomalies = anomalyStep && anomalyReason
    ? [{ t: point.t, state: locationalState, deltaNm: point.dispTotalNm, reason: anomalyReason }, ...prev.anomalies].slice(0, 40)
    : prev.anomalies;

  return {
    elapsedS: tNext,
    cumTempDeltaMk,
    dispXNm,
    dispYNm,
    dispZNm,
    thermalDriftNm,
    stepCount,
    peakDeltaLambda: Math.max(prev.peakDeltaLambda, point.deltaLambda),
    peakDispNm: Math.max(prev.peakDispNm, point.dispTotalNm),
    peakOverwhelmDb: Math.max(prev.peakOverwhelmDb, point.overwhelmRatioDb),
    history: [...prev.history.slice(-179), point],
    anomalies,
    latest: point,
  };
}

/** Evaluate Protocol LOC-1 Execution Gates 1, 2, and 3 from live lab conditions and overdrive telemetry. */
export function evaluateGates(
  env: LabEnvironmentSnapshot,
  controls: OverdriveControlState,
  lc: LcMatchResult,
  sim: OverdriveSimulationState
): GateStatus[] {
  const g1Checks = [
    env.power,
    env.pressureTorr <= 1e-3,
    env.clockLocked && !env.clockHoldover,
    lc.isMatched,
  ];
  const g1Pct = Math.round((g1Checks.filter(Boolean).length / g1Checks.length) * 100);
  const g1Status: GateStatus['status'] = g1Pct === 100 ? 'complete' : env.power ? 'active' : 'locked';

  const g2Checks = [
    g1Pct === 100,
    controls.engaged && controls.driveVrms >= 80,
    controls.emCouplingPct >= 50,
    sim.peakOverwhelmDb >= 18,
  ];
  const g2Pct = Math.round((g2Checks.filter(Boolean).length / g2Checks.length) * 100);
  const g2Status: GateStatus['status'] =
    g2Pct === 100 && sim.elapsedS >= 3
      ? 'complete'
      : g1Status === 'complete'
        ? (controls.engaged ? 'active' : 'ready')
        : 'locked';

  const g3Status: GateStatus['status'] =
    controls.twinCoherenceTest && controls.engaged && sim.latest.twinCorrelation >= 0.45
      ? 'complete'
      : controls.twinCoherenceTest && controls.engaged
        ? 'active'
        : g2Status === 'complete'
          ? 'ready'
          : 'locked';
  const g3Pct = g3Status === 'complete' ? 100 : g3Status === 'active' ? Math.round(clamp(sim.latest.twinCorrelation * 160, 15, 95)) : g3Status === 'ready' ? 15 : 0;

  return [
    {
      id: 'gate1',
      code: 'GATE 1',
      title: 'Baseline Mapping & LC Match',
      status: g1Status,
      progressPct: g1Pct,
      detail: g1Status === 'complete'
        ? `TVAC ${env.pressureTorr.toExponential(1)} Torr, Rb-87 locked, S11 = -${lc.matchedS11Db.toFixed(1)} dB.`
        : 'Requires Main Breaker ON, High Vacuum (<1e-3 Torr), Rb Clock Locked, and LC Match (S11 < -20 dB).',
    },
    {
      id: 'gate2',
      code: 'GATE 2',
      title: 'Phase Alignment & Overdrive Scan',
      status: g2Status,
      progressPct: g2Pct,
      detail: g2Status === 'complete'
        ? `Peak overwhelm ${sim.peakOverwhelmDb.toFixed(1)} dB, |δΛ|max = ${sim.peakDeltaLambda.toFixed(3)}, ${sim.stepCount} discontinuity step(s).`
        : 'Engage >80 V_RMS drive with ≥50% orthogonal EM coupling to monitor 3D SLDV locational residuals.',
    },
    {
      id: 'gate3',
      code: 'GATE 3',
      title: 'Shielded Twin Cross-Correlation',
      status: g3Status,
      progressPct: g3Pct,
      detail: controls.twinCoherenceTest
        ? `Twin cavity cross-correlation r = ${sim.latest.twinCorrelation.toFixed(3)} (Faraday + Mu-Metal isolated).`
        : 'Enable Gate 3 Twin Cavity monitor to observe shielded Sphere A ↔ Sphere B cross-correlation.',
    },
  ];
}

/** Generate a standardized HDF5-schema JSON telemetry archive matching Protocol LOC-1 Section 5. */
export function buildHdf5SchemaExport(
  profile: FrequencyProfile,
  controls: OverdriveControlState,
  env: LabEnvironmentSnapshot,
  lc: LcMatchResult,
  sim: OverdriveSimulationState,
  operatorId: string,
  sha256Hash = 'pending'
) {
  const iso = new Date().toISOString();
  const stamp = iso.replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '_');
  return {
    container_file: `loc1_experiment_run_${stamp}.h5.json`,
    watermark: 'SYNTHETIC EDUCATIONAL SIMULATION — NOT PHYSICAL EXPERIMENTAL EVIDENCE',
    protocol: 'LOC-1-WP-2026-REV3',
    metadata: {
      operator_id: operatorId || 'OP-SIM',
      timestamp_utc: iso,
      physics_regime: controls.regime,
      rubidium_lock_state: env.clockLocked && !env.clockHoldover,
      rubidium_reference_hz: 10000000.0,
      tvac_pressure_torr: Number(env.pressureTorr.toExponential(3)),
      chamber_temp_c: Number(env.temperatureC.toFixed(4)),
      faraday_shield_enabled: env.faraday,
      vibration_isolation_enabled: env.isolation,
      galvanic_isolation_tx: controls.galvanicIsolationOn ? 'CM-RFT-100W-1M' : 'BYPASSED',
      frequency_profile_name: profile.name,
      frequency_profile_source: profile.sourceType,
      active_tones_hz: profile.lines.filter(l => l.enabled).map(l => ({
        label: l.label,
        freq_hz: l.freqHz,
        weight: l.weight,
        phase_deg: l.phaseDeg,
      })),
      sha256_hash: sha256Hash,
    },
    raw_telemetry: {
      sldv_optical: {
        sensor: 'Polytec PSV-500-3D-HV (Simulated)',
        wavelength_nm: 1550,
        sample_rate_hz: 2500000,
        noise_floor_fm_per_rt_hz: sim.latest.sldvNoiseFloorFmRtHz,
        timestamps_s: sim.history.map(p => p.t),
        displacement_x_nm: sim.history.map(p => p.dispXNm),
        displacement_y_nm: sim.history.map(p => p.dispYNm),
        displacement_z_nm: sim.history.map(p => p.dispZNm),
      },
      rf_drive: {
        amplifier: 'ENI 2100L 100W Linear (Simulated)',
        lc_match_s11_db: Number((-lc.matchedS11Db).toFixed(2)),
        lc_match_vswr: Number(lc.matchedVswr.toFixed(2)),
        series_inductor_uH: lc.activeLsUh,
        parallel_trimmer_nF: lc.activeCpNf,
        pzt_voltage_vrms: sim.history.map(p => p.driveVrms),
        delivered_power_w: sim.history.map(p => p.deliveredWatts),
        reflected_power_w: sim.history.map(p => p.reflectedWatts),
        em_coupling_pct: controls.emCouplingPct,
        em_phase_deg: controls.emPhaseDeg,
      },
    },
    derived_metrics: {
      locational_state_final: sim.latest.locationalState,
      peak_delta_lambda: sim.peakDeltaLambda,
      peak_overwhelm_db: sim.peakOverwhelmDb,
      peak_displacement_nm: sim.peakDispNm,
      discontinuity_step_count: sim.stepCount,
      overwhelm_ratio_db: sim.history.map(p => p.overwhelmRatioDb),
      delta_lambda_series: sim.history.map(p => p.deltaLambda),
      instantaneous_q: sim.history.map(p => p.instantaneousQ),
      freq_pull_hz: sim.history.map(p => p.freqPullHz),
      surface_temp_delta_mK: sim.history.map(p => p.surfaceTempDeltaMk),
      non_thermal_residual_nm: sim.history.map(p => p.nonThermalResidualNm),
      anomaly_mask: sim.history.map(p => (p.anomalyStep ? 1 : 0)),
      anomalies: sim.anomalies,
    },
  };
}

/** Generate CSV telemetry table from an Overdrive run. */
export function buildOverdriveCsv(sim: OverdriveSimulationState): string {
  const header = [
    'time_s',
    'drive_vrms',
    'delivered_w',
    'reflected_w',
    'overwhelm_db',
    'phase_coherence_pct',
    'delta_lambda',
    'locational_state',
    'disp_x_nm',
    'disp_y_nm',
    'disp_z_nm',
    'disp_total_nm',
    'non_thermal_residual_nm',
    'radial_breathing_nm',
    'surface_temp_delta_mK',
    'instantaneous_q',
    'freq_pull_hz',
    'anomaly_mask',
  ];
  const rows = sim.history.map(p => [
    p.t,
    p.driveVrms,
    p.deliveredWatts,
    p.reflectedWatts,
    p.overwhelmRatioDb,
    p.phaseCoherencePct,
    p.deltaLambda,
    p.locationalState,
    p.dispXNm,
    p.dispYNm,
    p.dispZNm,
    p.dispTotalNm,
    p.nonThermalResidualNm,
    p.radialBreathingNm,
    p.surfaceTempDeltaMk,
    p.instantaneousQ,
    p.freqPullHz,
    p.anomalyStep ? 1 : 0,
  ].join(','));
  return ['# SYNTHETIC EDUCATIONAL DATA — PROJECT S.P.H.E.R.E. PROTOCOL LOC-1 OVERDRIVE TELEMETRY', header.join(','), ...rows].join('\n');
}

/** Generate a dynamic Keysight E5080B + Multi-Tone PZT-8 Overdrive PyVISA SCPI script populated with current settings. */
export function generateScpiScript(
  profile: FrequencyProfile,
  controls: OverdriveControlState,
  lc: LcMatchResult
): string {
  const activeLines = profile.lines.filter(l => l.enabled);
  const centerHz = activeLines[0]?.freqHz ?? profile.baselineFreqHz ?? 21000;
  const tonesBlock = activeLines
    .map(l => `    ("${l.label}", ${l.freqHz.toFixed(3)}, ${l.weight.toFixed(2)}, ${l.phaseDeg.toFixed(1)}),`)
    .join('\n');

  return `#!/usr/bin/env python3
"""
Project S.P.H.E.R.E. - Protocol LOC-1 (Generated by SphereVL Control Room)
Automated VNA S11 Resonance Sweeper, LC Impedance Matching & Multi-Tone Excitation Reference
Profile: ${profile.name}
NOTE: Reference script for qualified lab benches with hardware safety interlocks only.
"""

import math
import numpy as np
import pyvisa

VISA_RESOURCE_ADDR = "TCPIP0::192.168.1.100::inst0::INSTR"
CENTER_FREQ_HZ     = ${centerHz.toFixed(3)}   # Primary Target Frequency (Hz)
SPAN_FREQ_HZ       = 300000.0
SWEEP_POINTS       = 1601
Z0_REF             = 50.0
TARGET_DRIVE_VRMS  = ${controls.driveVrms.toFixed(1)}
EM_COUPLING_PCT    = ${controls.emCouplingPct.toFixed(1)}

# Active Measured Vibrational Frequency Stack: (label, freq_hz, weight, phase_deg)
TARGET_TONES = [
${tonesBlock}
]

# Recommended L-Type LC Matching Network for C_piezo=${controls.cPiezoNf.toFixed(1)} nF, R_L=${controls.rLoadOhm.toFixed(1)} Ohm:
#   Series Inductance Ls      = ${lc.requiredLsUh.toFixed(2)} uH (Active: ${lc.activeLsUh.toFixed(2)} uH)
#   Parallel Trimmer Cp       = ${lc.requiredCpNf.toFixed(2)} nF (Active: ${lc.activeCpNf.toFixed(2)} nF)
#   Predicted Matched S11     = -${lc.matchedS11Db.toFixed(2)} dB (VSWR ${lc.matchedVswr.toFixed(2)}:1)

def compute_lc_tuning(f_target: float, z_measured: complex, z0: float = 50.0):
    omega = 2 * math.pi * f_target
    R_L, X_L = z_measured.real, z_measured.imag
    gamma_mag = abs((z_measured - z0) / (z_measured + z0))
    return_loss_db = -20 * math.log10(max(gamma_mag, 1e-12))
    vswr = (1 + gamma_mag) / max(1 - gamma_mag, 1e-12)
    q_factor = math.sqrt(max((z0 / max(R_L, 1e-6)) - 1, 0.01))
    ls_uH = ((abs(X_L) + q_factor * R_L) / omega) * 1e6 if X_L < 0 else 0.0
    cp_nF = (q_factor / (omega * z0)) * 1e9
    return {"z_real": R_L, "z_imag": X_L, "return_loss_db": return_loss_db, "vswr": vswr, "ls_uH": ls_uH, "cp_nF": cp_nF}

def run_vna_calibration():
    rm = pyvisa.ResourceManager()
    vna = rm.open_resource(VISA_RESOURCE_ADDR, timeout=10000)
    print(f"[+] Connected: {vna.query('*IDN?').strip()}")

    vna.write("*CLS")
    vna.write(":SENS1:STAT ON")
    vna.write(":CALC1:PAR1:DEF 'S11'")
    vna.write(":CALC1:PAR1:SEL")
    vna.write(f":SENS1:FREQ:CENT {CENTER_FREQ_HZ}")
    vna.write(f":SENS1:FREQ:SPAN {SPAN_FREQ_HZ}")
    vna.write(f":SENS1:SWE:POIN {SWEEP_POINTS}")
    vna.write(":FORM:DATA REAL,64")
    vna.write(":FORM:BORD NORM")

    vna.write(":INIT1:CONT OFF")
    vna.write(":INIT1:IMM")
    vna.query("*OPC?")

    freqs = np.array(vna.query_ascii_values(":SENS1:FREQ:DATA?"))
    raw_s11 = vna.query_binary_values(":CALC1:DATA? SDATA", datatype='d', is_big_endian=True)
    s11_complex = np.array([complex(r, i) for r, i in zip(raw_s11[0::2], raw_s11[1::2])])

    idx = (np.abs(freqs - CENTER_FREQ_HZ)).argmin()
    z_pzt = Z0_REF * (1 + s11_complex[idx]) / (1 - s11_complex[idx])
    metrics = compute_lc_tuning(freqs[idx], z_pzt, Z0_REF)

    print(f"[->] Z_pzt: {metrics['z_real']:.2f} + j({metrics['z_imag']:.2f}) Ohm | S11: -{metrics['return_loss_db']:.2f} dB (VSWR {metrics['vswr']:.2f}:1)")
    print(f"[->] Tuning Required -> Ls: {metrics['ls_uH']:.2f} uH | Cp: {metrics['cp_nF']:.2f} nF")
    print(f"[->] Target Multi-Tone Stack: {len(TARGET_TONES)} phase-locked lines @ {TARGET_DRIVE_VRMS} V_RMS")
    vna.close()

if __name__ == "__main__":
    run_vna_calibration()
`;
}
