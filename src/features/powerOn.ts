// Mission Control power-on sequence: the ordered bring-up steps behind the one big button.
//
// Every step drives the real simulator through the same reducer actions the instrument panels and the
// startup wizard use (POWER, PATCH, CALIBRATE_VNA, HOME_STAGE, CLEAR_FAILURES), and every progress value
// is read back from live state — the tick engine, not this module, is what warms the clock up, pumps the
// chamber down and boots the scope. When every step reads 100%, Mission Control dispatches START_MACRO,
// the lab's own one-click measurement run, so the demo ends in the same measurement process an operator
// would start by hand. Nothing here invents state: if a step cannot complete (a simulated fault, an open
// door), its progress simply stops below 100% and the live status line says why.

export type PowerOnDispatch = (action: any) => void;

export interface PowerOnStep {
  id: string;
  label: string;
  /** Dispatches the real reducer actions for this step. Idempotent: re-applying is harmless. */
  apply: (dispatch: PowerOnDispatch) => void;
  /** 0..1, derived only from live simulator state. */
  progress: (state: any) => number;
  /** Short live readout shown next to the step, e.g. "4.2e-4 Torr". */
  status: (state: any) => string;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Log-scale progress of a pump-down between two pressures (Torr), matching how the gauge feels. */
const pressureProgress = (p: number, from: number, to: number) => {
  const lp = Math.log10(Math.max(p, 1e-8));
  return clamp01((Math.log10(from) - lp) / (Math.log10(from) - Math.log10(to)));
};

const fmtTorr = (p: number) => (p >= 10 ? `${p.toFixed(1)} Torr` : p >= 0.01 ? `${p.toFixed(3)} Torr` : `${p.toExponential(1)} Torr`);

export const FAULT_LABELS: Record<string, string> = {
  clockDrift: 'Clock drift', ldvMisalign: 'LDV misalignment', vacuumLeak: 'Vacuum leak',
  emiSpike: 'EMI spike', stageBacklash: 'Stage backlash',
};

export const activeFaultKeys = (state: any): string[] =>
  Object.keys(state?.failures || {}).filter(k => state.failures[k]);

/** Builds the ordered step list. `warmupSeconds` is the clock's warm-up constant from the lab shell. */
export function buildPowerOnSteps(warmupSeconds: number): PowerOnStep[] {
  return [
    {
      id: 'facility',
      label: 'Facility power — main breaker',
      apply: d => d({ type: 'POWER', value: true }),
      progress: s => (s.facility.power ? 1 : 0),
      status: s => (s.facility.power ? 'AC online' : 'Breaker open'),
    },
    {
      id: 'faults',
      label: 'Simulated faults — none active',
      apply: d => d({ type: 'CLEAR_FAILURES' }),
      progress: s => (activeFaultKeys(s).length ? 0 : 1),
      status: s => {
        const f = activeFaultKeys(s);
        return f.length ? `Active: ${f.map(k => FAULT_LABELS[k] || k).join(', ')}` : 'None active';
      },
    },
    {
      id: 'clock',
      label: 'Reference clock — warm up & lock',
      apply: d => d({ type: 'PATCH', domain: 'clock', patch: { power: true } }),
      progress: s => (s.clock.locked ? 1 : s.clock.power ? clamp01((s.clock.warmup || 0) / warmupSeconds) : 0),
      status: s => (!s.clock.power ? 'Off' : s.clock.locked ? 'LOCKED · 10 MHz' : `Warming · ${Math.round(clamp01((s.clock.warmup || 0) / warmupSeconds) * 100)}%`),
    },
    {
      id: 'roughing',
      label: 'Chamber — seal, roughing pump to 50 Torr',
      apply: d => d({ type: 'PATCH', domain: 'chamber', patch: { doorOpen: false, vent: false, roughing: true, faraday: true, isolation: true, thermostat: true } }),
      progress: s => pressureProgress(s.chamber.pressure, 760, 50),
      status: s => (s.chamber.doorOpen ? 'Door open' : s.chamber.vent ? 'Vent open' : fmtTorr(s.chamber.pressure)),
    },
    {
      id: 'vacuum',
      label: 'Chamber — turbo pump to deep vacuum',
      apply: d => d({ type: 'PATCH', domain: 'chamber', patch: { turbo: true } }),
      progress: s => pressureProgress(s.chamber.pressure, 50, 1e-3),
      status: s => `${fmtTorr(s.chamber.pressure)}${s.chamber.turbo ? ' · turbo on' : ''}`,
    },
    {
      id: 'thermal',
      label: 'Chamber — thermal stabilization',
      apply: d => d({ type: 'PATCH', domain: 'chamber', patch: { thermostat: true } }),
      progress: s => (Math.abs(s.chamber.temperature - s.chamber.targetTemp) < 0.03 ? 1 : 1 - clamp01(Math.abs(s.chamber.temperature - s.chamber.targetTemp) / 2)),
      status: s => `${s.chamber.temperature.toFixed(2)} °C · Δ ${Math.abs(s.chamber.temperature - s.chamber.targetTemp).toFixed(3)} °C`,
    },
    {
      id: 'vna',
      label: 'VNA — power, RF output, calibration',
      apply: d => { d({ type: 'PATCH', domain: 'vna', patch: { power: true, rf: true } }); d({ type: 'CALIBRATE_VNA', calType: 'SOLT 1-Port' }); },
      progress: s => (s.vna.power ? 1 / 3 : 0) + (s.vna.rf ? 1 / 3 : 0) + (s.vna.calibrated ? 1 / 3 : 0),
      status: s => (!s.vna.power ? 'Off' : !s.vna.rf ? 'Powered · RF off' : s.vna.calibrated ? 'Calibrated · SOLT 1-Port' : 'Powered · RF on · uncalibrated'),
    },
    {
      id: 'scope',
      label: 'Oscilloscope — power-on self-test',
      apply: d => d({ type: 'PATCH', domain: 'scope', patch: { power: true, running: true } }),
      progress: s => (s.scope.power ? clamp01(s.scope.bootProgress || 0) : 0),
      status: s => (!s.scope.power ? 'Off' : s.scope.booting ? `Self-test · ${Math.round((s.scope.bootProgress || 0) * 100)}%` : s.scope.running ? `Acquiring · ${s.scope.acqCount || 0} acquisitions` : 'Ready'),
    },
    {
      id: 'ldv',
      label: 'LDV — laser power & shutter',
      apply: d => d({ type: 'PATCH', domain: 'ldv', patch: { power: true, shutter: true } }),
      progress: s => (s.ldv.power ? 0.5 : 0) + (s.ldv.shutter ? 0.5 : 0),
      status: s => (!s.ldv.power ? 'Off' : !s.ldv.shutter ? 'Powered · shutter closed' : `Laser on · optical quality ${Math.round(s.ldv.opticalQuality || 0)}%`),
    },
    {
      id: 'stage',
      label: 'Positioning stage — homing',
      apply: d => d({ type: 'HOME_STAGE' }),
      progress: s => (s.stage.homed && !s.stage.moving ? 1 : 0.35),
      status: s => (s.stage.moving ? 'Moving…' : s.stage.homed ? `Homed · ${Number(s.stage.actualX ?? s.stage.x).toFixed(1)}, ${Number(s.stage.actualY ?? s.stage.y).toFixed(1)}, ${Number(s.stage.actualZ ?? s.stage.z).toFixed(1)} mm` : 'Not homed'),
    },
  ];
}

/** Mean step progress, 0..1 — the big "everything at 100%" number. */
export const powerOnProgress = (steps: PowerOnStep[], state: any): number =>
  steps.length ? steps.reduce((a, st) => a + st.progress(state), 0) / steps.length : 0;
