// Twin controlled measurement platform concept (Mike correction, 2026-12-19).
//
// This is NOT a table apparatus. The planned concept is two
// identical setups — sphere, hardware and enclosure duplicated — each a fully
// enclosed, double Faraday-layered, extremely-high-vacuum chamber with thermal
// stability, on seismic/vibration damping, with precise servo/motor/electronic
// positioning to any programmed position. Because Earth motion changes each
// sphere's position moment to moment, the two setups take synchronized,
// exact-time measurements in a logical sequence so common-mode motion and
// environment can be separated from any position-associated difference.
//
// Status: PLANNED concept, Level 0 synthetic simulator only. Pre-results, $0
// raised, no instrument exists or is connected. The single simulated chamber /
// stage state in the app drives both platform readouts until a true dual-state
// model is built; every indicator derived here is labelled simulated/planned.
// Canonical sphere: 4 in (101.6 mm) OD, 1.5875 mm wall, thin hollow copper,
// breathing mode near ~21 kHz (estimate; exact frequency still open).

export const TWIN_PLATFORM = {
  platformCount: 2,
  identicalSetups: true,
  enclosure: 'fully enclosed, double Faraday-layered',
  vacuum: 'extremely high vacuum, target 1×10⁻⁷ mbar (planned; simulated pressure shown, not measured)',
  thermal: 'thermal stability (planned; simulated temperature shown)',
  damping: 'seismic/vibration damping (planned; simulated isolation shown)',
  positioning: 'piezo servo positioning to any programmed position, ≤1 µm repeatability target (planned; qualification-gated, not measured)',
  drive: 'electrostatic drive (planned/simulated; not measured)',
  daq: '250 kS/s DAQ on a common clock, GPSDO-disciplined (planned/simulated; not measured)',
  synchronization: 'synchronized exact-time ABBA sequence on a common GPSDO-disciplined clock (planned/simulated)',
  rationale:
    'Earth motion changes each sphere position moment to moment, so both identical setups must measure at the same exact times in a logical sequence.',
  status: 'planned concept — simulated only, pre-results, no instrument connected',
} as const;

/** Mike-approved planned defaults (2026-12-19). Every value is planned/simulated, never measured. */
export const PLANNED_SIMULATOR_DEFAULTS = {
  abSeparationM: 0.4,
  abPilotOptionsM: [0.2, 0.4, 0.8],
  vacuumTargetMbar: 1e-7,
  // 1 mbar = 0.750061683 Torr, so the simulator (Torr internally) targets:
  vacuumTargetTorr: 7.50061683e-8,
  drive: 'electrostatic (planned/simulated)',
  servoRepeatabilityTargetUm: 1,
  servo: 'piezo servo, ≤1 µm repeatability target (planned; qualification-gated)',
  daqSampleRateSps: 250_000,
  daq: '250 kS/s, common clock, GPSDO-disciplined (planned/simulated)',
  sequence: 'ABBA (planned/simulated)',
  thermalGradientHalt: 'halt on thermal-gradient limit — limit unset, qualification-gated (planned/simulated)',
  sesoiDelta: null,
  sesoiStatus: 'δ unset — gated; no confirmatory claim until δ is set after qualification/power analysis',
  budget: '$105,000-$123,000 public-price floor excluding quote-only chambers, LDV pair, mu-metal and fabrication; not a total budget or quote ($0 raised)',
} as const;

/** Frozen now vs qualification-gated (concise; shown in docs and UI tooltip/panel). */
export const FROZEN_ITEMS = [
  'twin identical enclosed platforms (not a table)',
  '4 in (101.6 mm) OD, 1.5875 mm wall thin hollow copper spheres, ~21 kHz estimate',
  'A/B pilot default 0.40 m (options 0.2 / 0.4 / 0.8 m)',
  'ABBA sequence; electrostatic drive; 250 kS/s common-clock GPSDO DAQ (planned defaults)',
] as const;
export const QUALIFICATION_GATED_ITEMS = [
  'exact resonance frequency (modal survey pending)',
  '1×10⁻⁷ mbar vacuum attainment',
  'piezo servo ≤1 µm repeatability',
  'thermal-gradient halt limit',
  'δ (SESOI) — unset',
  'budget — $105k-$123k floor excluding quote-only; final ask after vendor re-costing',
] as const;

export interface TwinPlatformState {
  chamber: { pressure: number; temperature: number; targetTemp: number; faraday: boolean; isolation: boolean; doorOpen?: boolean };
  clock: { locked: boolean; holdover?: boolean };
  stage: { moving?: boolean; settling?: boolean; homed?: boolean };
  experiment?: { scanActive?: boolean; scanPaused?: boolean };
  vna?: { sweeping?: boolean };
}

export interface TwinStatusItem { id: string; label: string; value: string; ok: boolean }

/** Simulated/planned status indicators for the twin platforms, derived from the existing single-state model. */
export function twinPlatformStatus(state: TwinPlatformState): TwinStatusItem[] {
  const c = state.chamber;
  const sequence = state.experiment?.scanActive
    ? (state.experiment.scanPaused ? 'ABBA sequence paused (simulated)' : 'ABBA sequence acquiring (simulated)')
    : state.stage.moving
      ? 'piezo servo moving to programmed position (simulated)'
      : state.stage.settling
        ? 'piezo servo settling (simulated)'
        : state.vna?.sweeping
          ? 'synchronized ABBA sweep (simulated)'
          : 'ABBA sequence idle (simulated)';
  return [
    { id: 'platforms', label: 'Twin platforms', value: '2 identical setups (planned)', ok: true },
    { id: 'vacuum', label: 'Vacuum ×2', value: c.pressure <= PLANNED_SIMULATOR_DEFAULTS.vacuumTargetTorr ? 'at ≤1×10⁻⁷ mbar target (simulated, not measured)' : 'above 1×10⁻⁷ mbar target (simulated)', ok: c.pressure <= PLANNED_SIMULATOR_DEFAULTS.vacuumTargetTorr },
    { id: 'faraday', label: 'Double Faraday ×2', value: c.faraday ? 'both layers closed (simulated)' : 'shielding off (simulated)', ok: c.faraday },
    { id: 'damping', label: 'Seismic damping ×2', value: c.isolation ? 'damping active (simulated)' : 'damping bypassed (simulated)', ok: c.isolation },
    { id: 'thermal', label: 'Thermal ×2', value: Math.abs(c.temperature - c.targetTemp) < 0.03 ? 'stable; thermal-gradient halt armed, limit gated (simulated)' : 'settling; thermal-gradient halt armed, limit gated (simulated)', ok: Math.abs(c.temperature - c.targetTemp) < 0.03 },
    { id: 'sync', label: 'Sync clock', value: state.clock.locked ? 'GPSDO common clock locked — 250 kS/s ABBA (simulated)' : 'GPSDO common clock not locked (simulated)', ok: state.clock.locked && !state.clock.holdover },
    { id: 'sequence', label: 'Sequence', value: sequence, ok: !state.stage.moving },
  ];
}
