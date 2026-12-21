// The teaching model of the S.P.H.E.R.E. resonator: where the resonance sits for a given lab state, and the
// noisy S11 trace a VNA would draw for it. Pure functions of state, so they can be tested, fitted and replayed
// without the UI. Simulator output is illustrative and is not experimental evidence.

/** Geometry freeze (2026-12-19): thin hollow copper sphere, 4 in OD, 1/16 in wall. */
export const SPHERE_OD_MM = 101.6;
export const SPHERE_WALL_MM = 1.5875;
/**
 * Expected breathing-mode frequency: ~21 kHz ESTIMATE for the frozen geometry.
 * Modal survey (FEA + measured mode shapes) is still pending; this is a
 * synthetic Level 0 teaching default, not a measured resonance.
 */
export const BASE_FREQUENCY = 21000;
/**
 * Planted synthetic demo effects, rescaled in proportion to the base
 * frequency (21000/230500) when the geometry froze, so their relative size
 * (ppm of f0) is unchanged. They are teaching-model inventions, labelled
 * synthetic wherever shown, not physical predictions.
 * Teaching-model location sensitivity (Hz per mm). Shown to students only when the blind (hidden truth) mode is off.
 */
export const LOCATION_HZ_PER_MM = { x: 4.12, y: -1.14, z: 7.3 } as const;
/**
 * Teaching-model temperature sensitivity (Hz per °C above 20 °C), used by
 * the thermal lesson; not shown in blind mode. LOC-1A planning coefficient
 * -2.0e-4/K, i.e. about -4.2 Hz/K at the ~21 kHz planning estimate.
 */
export const THERMAL_HZ_PER_C = -4.2;

export interface ModelEffects {
  location?: boolean; temperature?: boolean; pressure?: boolean; clockDrift?: boolean;
  fixtureDrift?: boolean; rfNoise?: boolean;
}

/** The slice of simulator state the resonance model reads. The full app state satisfies this structurally. */
export interface ModelState {
  stage: { x: number; y: number; z: number; actualX?: number; actualY?: number; actualZ?: number };
  chamber: { temperature: number; pressure: number; faraday: boolean };
  model: ModelEffects;
  clock: { locked: boolean; cableFault?: boolean; distributionAmplifier?: boolean };
  failures: { clockDrift?: boolean; emiSpike?: boolean };
}

export interface SweepSettings {
  center?: number; span?: number; startFrequency: number; stopFrequency: number; points: number;
  sweepMode?: string; ifbw?: number; averagingEnabled?: boolean; averagingCount?: number; sourcePowerDbm?: number;
  traceMath?: string; reference?: ReadonlyArray<{ s11: number }>;
}

export interface SweepState extends ModelState {
  vna: SweepSettings;
  facility: { seed: number; simulationTime: number };
}

/** One VNA trace point. `s11` is what the screen shows (after any trace math); `raw` is the measured value before it. */
export interface TracePoint { freq: number; s11: number; raw: number }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function noise(i: number, seed: number): number {
  const x = Math.sin((i + 1) * 12.9898 + seed * 0.12345) * 43758.5453;
  return x - Math.floor(x);
}

export function trueFrequency(state: ModelState): number {
  const { stage, chamber, model, clock, failures } = state;
  const loc = model.location ? (stage.actualX ?? stage.x) * LOCATION_HZ_PER_MM.x + (stage.actualY ?? stage.y) * LOCATION_HZ_PER_MM.y + (stage.actualZ ?? stage.z) * LOCATION_HZ_PER_MM.z : 0;
  const thermal = model.temperature ? (chamber.temperature - 20) * THERMAL_HZ_PER_C : 0;
  const air = model.pressure ? (chamber.pressure > 1 ? -22.8 : -Math.log10(Math.max(chamber.pressure, 1e-8)) * .027) : 0; // rescaled with f0 (see above)
  const clockDrift = (model.clockDrift && (!clock.locked || clock.cableFault)) || failures.clockDrift ? 1.41 : 0; // rescaled with f0
  const fixture = model.fixtureDrift ? (stage.x * .018) + (stage.z * .023) : 0; // rescaled with f0
  return BASE_FREQUENCY + loc + thermal + air + clockDrift + fixture;
}

export function buildSweep(state: SweepState): TracePoint[] {
  const resonance = trueFrequency(state);
  const { vna, chamber, facility, failures, clock } = state;
  const q = chamber.pressure > 1 ? 1200 : 4500;
  const rfNoise = (state.model.rfNoise && !chamber.faraday) || failures.emiSpike ? 4.5 : .18;
  const clockNoise = clock.locked && !clock.cableFault && clock.distributionAmplifier !== false && !failures.clockDrift ? .02 : 1.2;
  const n = Math.max(101, Math.min(1001, vna.points));

  let start = vna.startFrequency;
  let stop = vna.stopFrequency;
  if (vna.center && vna.span) {
    start = vna.center - vna.span / 2;
    stop = vna.center + vna.span / 2;
  }

  return Array.from({ length: n }, (_, i) => {
    let f = start + (i / (n - 1)) * (stop - start);
    if (vna.sweepMode === "log") {
      const logStart = Math.log10(Math.max(1000, start));
      const logStop = Math.log10(Math.max(2000, stop));
      f = Math.pow(10, logStart + (i / (n - 1)) * (logStop - logStart));
    }
    const normalized = 2 * (f - resonance) / (resonance / q);
    const dip = -28 / (1 + normalized * normalized);
    const averagingGain = vna.averagingEnabled ? Math.sqrt(Math.max(1, vna.averagingCount ?? 1)) : 1;
    const bandwidthGain = Math.sqrt(clamp((vna.ifbw || 100) / 100, 0.01, 10));
    // Higher source power improves simulated SNR relative to the -10 dBm default (clamped so it cannot erase noise).
    const powerGain = clamp(Math.pow(10, -(((vna.sourcePowerDbm ?? -10) + 10) / 20)), 0.25, 4);
    const jitter = (noise(i + facility.simulationTime * 7, facility.seed) - .5) * (rfNoise + clockNoise) * bandwidthGain * powerGain / averagingGain;
    const raw = -2 + dip + jitter;
    let s11Val = raw;

    if (vna.traceMath === "ref" && vna.reference && vna.reference.length === n) {
      s11Val = vna.reference[i].s11;
    } else if (vna.traceMath === "diff" && vna.reference && vna.reference.length === n) {
      s11Val = s11Val - vna.reference[i].s11;
    } else if (vna.traceMath === "ratio" && vna.reference && vna.reference.length === n) {
      s11Val = s11Val / (vna.reference[i].s11 || 1);
    }

    return { freq: f, s11: s11Val, raw };
  });
}
