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
  vacuum: 'extremely high vacuum (planned; simulated pressure shown)',
  thermal: 'thermal stability (planned; simulated temperature shown)',
  damping: 'seismic/vibration damping (planned; simulated isolation shown)',
  positioning: 'precise servo/motor/electronic positioning to any programmed position',
  synchronization: 'synchronized exact-time measurements in a logical sequence',
  rationale:
    'Earth motion changes each sphere position moment to moment, so both identical setups must measure at the same exact times in a logical sequence.',
  status: 'planned concept — simulated only, pre-results, no instrument connected',
} as const;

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
    ? (state.experiment.scanPaused ? 'sequence paused (simulated)' : 'sequence acquiring (simulated)')
    : state.stage.moving
      ? 'servo moving to programmed position (simulated)'
      : state.stage.settling
        ? 'servo settling (simulated)'
        : state.vna?.sweeping
          ? 'synchronized sweep (simulated)'
          : 'sequence idle (simulated)';
  return [
    { id: 'platforms', label: 'Twin platforms', value: '2 identical setups (planned)', ok: true },
    { id: 'vacuum', label: 'Vacuum ×2', value: c.pressure < 1e-3 ? 'extremely high vacuum (simulated)' : 'not yet at vacuum (simulated)', ok: c.pressure < 1e-3 },
    { id: 'faraday', label: 'Double Faraday ×2', value: c.faraday ? 'both layers closed (simulated)' : 'shielding off (simulated)', ok: c.faraday },
    { id: 'damping', label: 'Seismic damping ×2', value: c.isolation ? 'damping active (simulated)' : 'damping bypassed (simulated)', ok: c.isolation },
    { id: 'thermal', label: 'Thermal ×2', value: Math.abs(c.temperature - c.targetTemp) < 0.03 ? 'stable (simulated)' : 'settling (simulated)', ok: Math.abs(c.temperature - c.targetTemp) < 0.03 },
    { id: 'sync', label: 'Sync clock', value: state.clock.locked ? 'locked — exact-time sequence (simulated)' : 'not locked (simulated)', ok: state.clock.locked && !state.clock.holdover },
    { id: 'sequence', label: 'Sequence', value: sequence, ok: !state.stage.moving },
  ];
}
