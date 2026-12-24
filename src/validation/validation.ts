// Disclosure, assumptions ledger, injection-and-recovery, and sensitivity
// gate for the S.P.H.E.R.E. (Spatial Positioning Harmonic Empirical
// Resonance Experiment) Virtual Lab.
//
// Everything in this module is synthetic. It tests whether the simulator's
// locked analysis can recover a known planted signal; it is not evidence
// for or against any physical hypothesis.

import { BASE_FREQUENCY, LOCATION_HZ_PER_MM, SPHERE_OD_MM, SPHERE_WALL_MM, THERMAL_HZ_PER_C } from '../simulation/model';
import { PLANNED_SIMULATOR_DEFAULTS } from '../simulation/twinPlatform';
import { WHITEPAPER_DOI, WHITEPAPER_VERSION } from '../protocol/loc1';
import { studentT95 } from '../simulation/stats';

export const VALIDATION_DATE = '2026-12-24';

export const SIMULATION_DISCLOSURE =
  'Simulation only. No physical S.P.H.E.R.E. (Spatial Positioning Harmonic Empirical Resonance Experiment) apparatus has been built, no experimental measurements have been taken, and no physical instrument is connected. Every readout is synthetic, generated from the stated assumptions, for education, design rehearsal, and analysis testing only. It is not evidence for or against the hypothesis. The project is pre-results with $0 raised.';

export const AUTHORSHIP_DISCLOSURE =
  'Conceived and directed by Mike Goodman; built with artificial intelligence (AI) assistance and human review.';

export type AssumptionStatus = 'measured' | 'calculated' | 'assumed' | 'demo-invented';

export interface Assumption {
  readonly item: string;
  readonly value: string;
  readonly unit: string;
  readonly status: AssumptionStatus;
  readonly source: string;
  readonly uncertainty: string;
  readonly limitation: string;
}

/**
 * Ledger inventoried from the simulator code. Values imported from the model
 * modules cannot drift from the code; the remaining rows quote literals in
 * src/simulation/model.ts, src/MetrologyLabV3.tsx, and src/MobileLab.tsx.
 * "Unknown" means the code states no source; no source is invented here.
 */
export const ASSUMPTIONS: readonly Assumption[] = [
  { item: 'Sphere outside diameter (OD)', value: String(SPHERE_OD_MM), unit: 'millimetres', status: 'assumed', source: 'Frozen design decision recorded in simulator code, 2026-12-19', uncertainty: 'Manufacturing tolerance not modelled', limitation: 'Planned geometry; no sphere has been fabricated or measured' },
  { item: 'Sphere wall thickness', value: String(SPHERE_WALL_MM), unit: 'millimetres', status: 'assumed', source: 'Frozen design decision recorded in simulator code, 2026-12-19', uncertainty: 'Thickness variation not modelled', limitation: 'Planned geometry; modal survey pending' },
  { item: 'Breathing-mode base frequency', value: String(BASE_FREQUENCY), unit: 'hertz', status: 'calculated', source: 'Planning estimate for the frozen geometry in simulator code', uncertainty: 'Exact frequency open pending modal survey', limitation: 'Teaching default, not a measured resonance' },
  { item: 'Planted location sensitivity, x axis', value: String(LOCATION_HZ_PER_MM.x), unit: 'hertz per millimetre', status: 'demo-invented', source: 'Teaching-model invention in simulator code', uncertainty: 'Not applicable; invented for instruction', limitation: 'Not a physical prediction; standard physics expects no location-only shift' },
  { item: 'Planted location sensitivity, y axis', value: String(LOCATION_HZ_PER_MM.y), unit: 'hertz per millimetre', status: 'demo-invented', source: 'Teaching-model invention in simulator code', uncertainty: 'Not applicable; invented for instruction', limitation: 'Not a physical prediction' },
  { item: 'Planted location sensitivity, z axis', value: String(LOCATION_HZ_PER_MM.z), unit: 'hertz per millimetre', status: 'demo-invented', source: 'Teaching-model invention in simulator code', uncertainty: 'Not applicable; invented for instruction', limitation: 'Not a physical prediction' },
  { item: 'Thermal sensitivity', value: String(THERMAL_HZ_PER_C), unit: 'hertz per degree Celsius', status: 'calculated', source: 'Planning coefficient of -2.0e-4 per kelvin at the 21 kilohertz estimate, recorded in simulator code', uncertainty: 'Material, mounting, and gradient dependence not modelled', limitation: 'Planning value only; must be measured on real hardware' },
  { item: 'Air-pressure frequency offset above 1 torr', value: '-22.8', unit: 'hertz', status: 'demo-invented', source: 'Simulator code literal; external source unknown', uncertainty: 'Unknown', limitation: 'Illustrative offset, not a measured pressure coefficient' },
  { item: 'Vacuum pressure frequency slope', value: '-0.027 per decade below 1 torr', unit: 'hertz', status: 'demo-invented', source: 'Simulator code literal; external source unknown', uncertainty: 'Unknown', limitation: 'Illustrative logarithmic term only' },
  { item: 'Unlocked-clock frequency offset', value: '1.41', unit: 'hertz', status: 'demo-invented', source: 'Simulator code literal; external source unknown', uncertainty: 'Unknown', limitation: 'Fault-teaching offset, not a clock specification' },
  { item: 'Fixture drift coefficients', value: '0.018 (x), 0.023 (z)', unit: 'hertz per millimetre', status: 'demo-invented', source: 'Simulator code literals; external source unknown', uncertainty: 'Unknown', limitation: 'Illustrative mount/fixture coupling only' },
  { item: 'Quality factor (Q) in air', value: '1200', unit: 'dimensionless', status: 'assumed', source: 'Simulator code literal; external source unknown', uncertainty: 'Unknown; real value depends on material, mount, and mode', limitation: 'Must be measured; not a material property claim' },
  { item: 'Quality factor (Q) under vacuum', value: '4500', unit: 'dimensionless', status: 'assumed', source: 'Simulator code literal; external source unknown', uncertainty: 'Unknown; real value depends on material, mount, and mode', limitation: 'Must be measured; not a material property claim' },
  { item: 'Resonance dip depth', value: '-28', unit: 'decibels', status: 'demo-invented', source: 'Simulator trace-shape literal; external source unknown', uncertainty: 'Unknown', limitation: 'Display shape only; no coupling model' },
  { item: 'Trace baseline', value: '-2', unit: 'decibels', status: 'demo-invented', source: 'Simulator trace-shape literal; external source unknown', uncertainty: 'Unknown', limitation: 'Display shape only' },
  { item: 'Radio-frequency (RF) noise with shielding, or no interference fault', value: '0.18', unit: 'decibels, trace jitter amplitude', status: 'demo-invented', source: 'Simulator code literal; external source unknown', uncertainty: 'Unknown', limitation: 'Teaching noise level, not an electromagnetic compatibility measurement' },
  { item: 'Radio-frequency (RF) noise without shielding, or interference fault', value: '4.5', unit: 'decibels, trace jitter amplitude', status: 'demo-invented', source: 'Simulator code literal; external source unknown', uncertainty: 'Unknown', limitation: 'Teaching noise level only' },
  { item: 'Clock noise, locked and healthy', value: '0.02', unit: 'decibels, trace jitter amplitude', status: 'demo-invented', source: 'Simulator code literal; external source unknown', uncertainty: 'Unknown', limitation: 'Not a phase-noise specification' },
  { item: 'Clock noise, unlocked or faulted', value: '1.2', unit: 'decibels, trace jitter amplitude', status: 'demo-invented', source: 'Simulator code literal; external source unknown', uncertainty: 'Unknown', limitation: 'Not a phase-noise specification' },
  { item: 'Default deterministic noise seed', value: '73421', unit: 'dimensionless seed', status: 'demo-invented', source: 'Simulator default state in code', uncertainty: 'Not applicable', limitation: 'Reproducibility aid only; seeded noise is not physical randomness' },
  { item: 'Default chamber temperature', value: '22.0 start, 20.0 target', unit: 'degrees Celsius', status: 'assumed', source: 'Simulator default state in code', uncertainty: 'Sensor and gradient errors not modelled', limitation: 'Planned/simulated condition, not a measurement' },
  { item: 'Default chamber pressure', value: '760', unit: 'torr', status: 'assumed', source: 'Simulator default state in code (vented start)', uncertainty: 'Gauge error not modelled', limitation: 'Planned/simulated condition, not a measurement' },
  { item: 'Position A to position B pilot separation', value: String(PLANNED_SIMULATOR_DEFAULTS.abSeparationM), unit: 'metres', status: 'assumed', source: 'Planned default recorded in simulator code; options 0.2 / 0.4 / 0.8 metres', uncertainty: 'Confirmatory separation is qualification-gated', limitation: 'Pilot centre only; not a built apparatus dimension' },
  { item: 'Vacuum target', value: '1e-7', unit: 'millibars', status: 'assumed', source: 'Planned target recorded in simulator code', uncertainty: 'Attainment is qualification-gated', limitation: 'Target only; no chamber exists or has been pumped down' },
  { item: 'Servo repeatability target', value: String(PLANNED_SIMULATOR_DEFAULTS.servoRepeatabilityTargetUm), unit: 'micrometres or better', status: 'assumed', source: 'Planned target recorded in simulator code', uncertainty: 'Qualification-gated; not measured', limitation: 'Procurement/design target only' },
  { item: 'Data acquisition (DAQ) sample rate', value: String(PLANNED_SIMULATOR_DEFAULTS.daqSampleRateSps), unit: 'samples per second', status: 'assumed', source: 'Planned default recorded in simulator code, common clock disciplined by a Global Positioning System disciplined oscillator (GPSDO)', uncertainty: 'Not measured; no hardware connected', limitation: 'Planned architecture only' },
  { item: 'Significance level (alpha)', value: '0.05', unit: 'dimensionless probability', status: 'assumed', source: 'Protocol default recorded in simulator code', uncertainty: 'Final confirmatory value must be frozen before confirmatory data', limitation: 'Simulator default, not a filed confirmatory decision by itself' },
  { item: 'Smallest effect size of interest (SESOI), delta', value: 'unset', unit: 'parts per billion (ppb), log-ratio scale', status: 'assumed', source: 'Qualification-gated in simulator code', uncertainty: 'No value set', limitation: 'No confirmatory claim is possible until delta is set after qualification and power analysis' },
  { item: 'Whitepaper identity', value: `version ${WHITEPAPER_VERSION}`, unit: `Digital Object Identifier (DOI) ${WHITEPAPER_DOI}`, status: 'calculated', source: 'Recorded in simulator protocol code', uncertainty: 'Not applicable', limitation: 'Citation identity only; a DOI (Digital Object Identifier) is not peer review or endorsement' },
  { item: 'Mobile planted signal scenario', value: '42', unit: 'parts per billion (ppb)', status: 'demo-invented', source: 'Mobile teaching scenario literal in code', uncertainty: 'Not applicable; invented for instruction', limitation: 'Not a prediction or measurement' },
  { item: 'Mobile thermal drift scenario', value: '-18', unit: 'parts per billion (ppb)', status: 'demo-invented', source: 'Mobile teaching scenario literal in code', uncertainty: 'Not applicable; invented for instruction', limitation: 'Not a measured thermal effect' },
  { item: 'Mobile noise shape', value: '3 sin(1.7 tick) + 2 cos(0.6 tick)', unit: 'parts per billion (ppb)', status: 'demo-invented', source: 'Mobile display literal in code', uncertainty: 'Unknown', limitation: 'Animation only; not a noise model' },
] as const;

// ── Deterministic random generation ─────────────────────────────────────────

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(random: () => number): number {
  const u = Math.max(random(), Number.EPSILON);
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// ── Injection and recovery ──────────────────────────────────────────────────

export interface InjectionConfig {
  /** Known planted position B minus position A effect. Zero is allowed. */
  readonly injectedPpb: number;
  /** Number of A-B-B-A blocks. Each block has four coded observations. */
  readonly blocks: number;
  /** Standard deviation of one synthetic observation. */
  readonly observationNoisePpb: number;
  /** Linear drift added per observation; the locked block contrast cancels it. */
  readonly driftPpbPerObservation: number;
  readonly seed: number;
}

export interface CodedObservation {
  readonly block: number;
  readonly order: number;
  readonly code: 'A' | 'B';
  readonly valuePpb: number;
}

export interface RecoveryResult {
  readonly injectedPpb: number;
  readonly recoveredPpb: number;
  readonly standardUncertaintyPpb: number;
  readonly expandedUncertaintyPpb: number;
  readonly confidenceLowPpb: number;
  readonly confidenceHighPpb: number;
  readonly errorPpb: number;
  readonly blocks: number;
  readonly pass: boolean;
  readonly verdict: string;
  readonly observations: readonly CodedObservation[];
}

const clampFinite = (value: number, fallback: number) => (Number.isFinite(value) ? value : fallback);

/**
 * Generate coded synthetic observations. The analysis function below receives
 * only these observations; it never receives the injected value. That is the
 * blinding boundary tested by the automated tests.
 */
export function generateCodedObservations(config: InjectionConfig): CodedObservation[] {
  const blocks = Math.max(2, Math.min(10000, Math.floor(clampFinite(config.blocks, 24))));
  const noise = Math.max(0, clampFinite(config.observationNoisePpb, 25));
  const drift = clampFinite(config.driftPpbPerObservation, 0);
  const injected = clampFinite(config.injectedPpb, 0);
  const random = mulberry32(Math.floor(clampFinite(config.seed, 73421)));
  const sequence = ['A', 'B', 'B', 'A'] as const;
  const observations: CodedObservation[] = [];
  let order = 0;
  for (let block = 1; block <= blocks; block++) {
    for (const code of sequence) {
      observations.push({
        block,
        order: order++,
        code,
        valuePpb: (code === 'B' ? injected : 0) + drift * order + normal(random) * noise,
      });
    }
  }
  return observations;
}

/**
 * Locked estimator: for each A-B-B-A block, average the two B values and
 * subtract the average of the two A values. Equal spacing makes this contrast
 * cancel a linear drift. No tuning parameter is available after generation.
 */
export function analyzeCodedObservations(observations: readonly CodedObservation[]): Omit<RecoveryResult, 'injectedPpb' | 'errorPpb' | 'pass' | 'verdict' | 'observations'> {
  const byBlock = new Map<number, CodedObservation[]>();
  for (const observation of observations) {
    const group = byBlock.get(observation.block) ?? [];
    group.push(observation);
    byBlock.set(observation.block, group);
  }
  const contrasts: number[] = [];
  for (const group of byBlock.values()) {
    const a = group.filter(o => o.code === 'A').map(o => o.valuePpb);
    const b = group.filter(o => o.code === 'B').map(o => o.valuePpb);
    if (a.length === 2 && b.length === 2) {
      contrasts.push((b[0] + b[1]) / 2 - (a[0] + a[1]) / 2);
    }
  }
  const blocks = contrasts.length;
  const recoveredPpb = blocks ? contrasts.reduce((sum, value) => sum + value, 0) / blocks : NaN;
  const variance = blocks > 1
    ? contrasts.reduce((sum, value) => sum + (value - recoveredPpb) ** 2, 0) / (blocks - 1)
    : 0;
  const standardUncertaintyPpb = blocks > 1 ? Math.sqrt(variance / blocks) : NaN;
  const coverage = blocks > 1 ? studentT95(blocks - 1) : NaN;
  const expandedUncertaintyPpb = standardUncertaintyPpb * coverage;
  return {
    recoveredPpb,
    standardUncertaintyPpb,
    expandedUncertaintyPpb,
    confidenceLowPpb: recoveredPpb - expandedUncertaintyPpb,
    confidenceHighPpb: recoveredPpb + expandedUncertaintyPpb,
    blocks,
  };
}

export function runInjectionRecovery(config: InjectionConfig): RecoveryResult {
  const observations = generateCodedObservations(config);
  const analysis = analyzeCodedObservations(observations);
  const injectedPpb = clampFinite(config.injectedPpb, 0);
  const errorPpb = analysis.recoveredPpb - injectedPpb;
  const intervalContainsInjected =
    injectedPpb >= analysis.confidenceLowPpb && injectedPpb <= analysis.confidenceHighPpb;
  const zeroHandledCorrectly = injectedPpb !== 0 ||
    (analysis.confidenceLowPpb <= 0 && analysis.confidenceHighPpb >= 0);
  const pass = Number.isFinite(analysis.recoveredPpb) && intervalContainsInjected && zeroHandledCorrectly;
  return {
    injectedPpb,
    ...analysis,
    errorPpb,
    pass,
    verdict: pass
      ? 'Pass: the locked blinded analysis recovered the planted value within its stated interval.'
      : 'Fail: the planted value fell outside the locked analysis interval; do not tune the analysis after seeing this result.',
    observations,
  };
}

// ── Confound and sensitivity gate ───────────────────────────────────────────

export interface ConfoundInputs {
  readonly temperaturePpb: number;
  readonly mountPpb: number;
  readonly vibrationPpb: number;
  readonly magnetismPpb: number;
  readonly driveHeatingPpb: number;
  readonly handlingPpb: number;
  readonly clockErrorPpb: number;
  readonly blocks: number;
}

/** Demonstration defaults only. They are not measured confound levels. */
export const DEFAULT_CONFOUNDS: ConfoundInputs = {
  temperaturePpb: 40,
  mountPpb: 30,
  vibrationPpb: 20,
  magnetismPpb: 10,
  driveHeatingPpb: 15,
  handlingPpb: 25,
  clockErrorPpb: 5,
  blocks: 24,
};

export interface SensitivityResult {
  readonly combinedPerBlockPpb: number;
  readonly standardUncertaintyPpb: number;
  readonly expandedUncertaintyPpb: number;
  readonly minimumDetectableEffectPpb: number;
  readonly nonDetectableRange: string;
  readonly contributions: readonly { readonly name: string; readonly ppb: number; readonly varianceSharePercent: number }[];
}

/**
 * Inputs are standard uncertainties for one A-B-B-A block contrast, in
 * parts per billion (ppb). They are combined by root-sum-square, which
 * assumes independence. Correlated confounds can be worse and must be
 * modelled explicitly before any confirmatory claim.
 */
export function sensitivityGate(input: ConfoundInputs): SensitivityResult {
  const rows = [
    ['Temperature', input.temperaturePpb],
    ['Mount', input.mountPpb],
    ['Vibration', input.vibrationPpb],
    ['Magnetism', input.magnetismPpb],
    ['Drive heating', input.driveHeatingPpb],
    ['Handling', input.handlingPpb],
    ['Clock error', input.clockErrorPpb],
  ] as const;
  const clean = rows.map(([name, value]) => ({ name, ppb: Math.max(0, clampFinite(value, 0)) }));
  const variance = clean.reduce((sum, row) => sum + row.ppb ** 2, 0);
  const combinedPerBlockPpb = Math.sqrt(variance);
  const blocks = Math.max(1, Math.floor(clampFinite(input.blocks, 1)));
  const standardUncertaintyPpb = combinedPerBlockPpb / Math.sqrt(blocks);
  const expandedUncertaintyPpb = 2 * standardUncertaintyPpb;
  // Two-sided 5 percent significance and 80 percent power, normal approximation.
  const minimumDetectableEffectPpb = (1.959964 + 0.841621) * standardUncertaintyPpb;
  return {
    combinedPerBlockPpb,
    standardUncertaintyPpb,
    expandedUncertaintyPpb,
    minimumDetectableEffectPpb,
    nonDetectableRange: `Effects with absolute size below ${minimumDetectableEffectPpb.toFixed(2)} parts per billion (ppb) are not reliably detectable under these stated assumptions.`,
    contributions: clean.map(row => ({
      ...row,
      varianceSharePercent: variance ? (row.ppb ** 2 / variance) * 100 : 0,
    })),
  };
}
