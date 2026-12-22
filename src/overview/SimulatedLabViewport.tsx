import React from 'react';

type DeviceId = 'facility' | 'clock' | 'vna' | 'scope' | 'chamber' | 'stage' | 'ldv' | 'pumps' | 'experiment' | 'spatial';

type Props = {
  activeStep: number;
  stepTitle: string;
  stepDone: boolean;
  selected: string;
  reduced: boolean;
  onDevice: (id: DeviceId, step: number) => void;
  facility: any;
  chamber: any;
  stage: any;
  vna: any;
  ldv: any;
  scope: any;
  clock: any;
  experiment: any;
  clockText: string;
  pressureText: string;
  pressureFrac: number;
  returnPct: number;
  records: number;
  accepted: number;
  suspect: number;
  failed: number;
  qualityText: string;
  criticalCount: number;
};

const STEP_DEVICES: DeviceId[][] = [
  ['facility', 'clock', 'scope'],
  ['chamber', 'stage'],
  ['pumps', 'chamber', 'stage'],
  ['vna', 'ldv', 'chamber'],
  ['chamber', 'stage', 'vna', 'ldv', 'experiment'],
  ['experiment', 'spatial', 'scope'],
  ['experiment', 'spatial'],
];

const BEFORE_AFTER = [
  ['Dark rack, clock unlocked', 'Breaker closed, 10 MHz reference locked'],
  ['Open, unshielded platforms', 'Sealed twin platforms inside Faraday + isolation'],
  ['Air at atmospheric pressure', 'Deep vacuum, steady temperature, homed stage'],
  ['Uncalibrated RF + dark laser', 'SOLT-calibrated VNA + aligned LDV return'],
  ['Ready, no sequence data', 'Synchronized A–B–B–A blocks captured'],
  ['Raw points, unknown quality', 'Accepted / suspect / failed points gated'],
  ['Records only', 'Uncertainty-checked export + review packet'],
];

function DeviceButton({
  id, step, label, readout, state, focus, selected, onDevice, children, className = '',
}: {
  id: DeviceId; step: number; label: string; readout: string; state: 'on' | 'ready' | 'warn' | 'off';
  focus: boolean; selected: boolean; onDevice: Props['onDevice']; children: React.ReactNode; className?: string;
}) {
  return (
    <button
      type="button"
      className={`ov-sim-device is-${state}${focus ? ' is-focus' : ' is-dim'}${selected ? ' is-selected' : ''} ${className}`}
      aria-pressed={selected}
      aria-label={`${label}: ${readout}. Show in inspector and jump to step ${step + 1}.`}
      onClick={() => onDevice(id, step)}
    >
      <span className="ov-sim-device-top"><b>{label}</b><i aria-hidden="true" /></span>
      <span className="ov-sim-device-art" aria-hidden="true">{children}</span>
      <span className="ov-sim-readout">{readout}</span>
    </button>
  );
}

const Sphere = ({ label, copper, swapped }: { label: string; copper?: boolean; swapped?: boolean }) => (
  <span className={`ov-sim-sphere${copper ? ' is-copper' : ''}${swapped ? ' is-swapped' : ''}`}>
    <svg viewBox="0 0 100 100" role="presentation">
      <circle cx="50" cy="50" r="38" />
      <ellipse cx="50" cy="50" rx="38" ry="13" />
      <ellipse cx="50" cy="50" rx="13" ry="38" />
      <ellipse cx="50" cy="50" rx="27" ry="27" strokeDasharray="3 5" />
      <circle cx="50" cy="50" r="3.5" className="ov-sim-sphere-core" />
    </svg>
    <b>{label}</b>
  </span>
);

export default function SimulatedLabViewport(p: Props) {
  const focus = STEP_DEVICES[p.activeStep] || [];
  const isFocus = (id: DeviceId) => focus.includes(id);
  const c = p.chamber, ex = p.experiment;
  const scanPct = Math.round((ex.scanProgress || 0) * 100);
  const abbaIndex = ex.scanActive ? Math.min(3, Math.floor((ex.scanProgress || 0) * 4)) : p.records ? 4 : -1;
  const swapped = abbaIndex === 1 || abbaIndex === 2;
  const [before, after] = BEFORE_AFTER[p.activeStep];
  const chartPoints = '0,34 14,30 28,32 42,22 56,25 70,16 84,19 100,12';

  return (
    <div className={`ov-sim${p.reduced ? ' is-reduced' : ''}`} aria-label={`Simulated lab window for step ${p.activeStep + 1}: ${p.stepTitle}`}>
      <div className="ov-sim-windowbar">
        <span className="ov-sim-dots" aria-hidden="true"><i /><i /><i /></span>
        <b>SIMULATED LAB WINDOW</b>
        <span className="ov-sim-live"><i aria-hidden="true" /> Synthetic state · not physical hardware</span>
        <span className="ov-sim-stepbadge">Step {p.activeStep + 1} · {p.stepTitle}{p.stepDone ? ' · complete' : ''}</span>
      </div>

      <div className="ov-sim-beforeafter" aria-live="polite">
        <span><small>Before</small>{before}</span>
        <b aria-hidden="true">→</b>
        <span><small>{p.stepDone ? 'Now' : 'After this step'}</small>{after}</span>
      </div>

      <div className="ov-sim-scene">
        <svg className="ov-sim-links" viewBox="0 0 1000 520" preserveAspectRatio="none" aria-hidden="true">
          <path className={p.facility.power ? 'is-on is-power' : ''} d="M190 90 C280 90 300 130 390 150" />
          <path className={p.clock.locked ? 'is-on is-clock' : ''} d="M190 190 C290 190 320 170 410 175" />
          <path className={p.vna.power && p.vna.rf ? 'is-on is-rf' : ''} d="M190 300 C285 300 315 255 405 240" />
          <path className={p.ldv.power && p.ldv.shutter ? 'is-on is-laser' : ''} d="M810 120 C720 130 665 180 610 215" />
          <path className={c.roughing || c.turbo ? 'is-on is-vacuum' : ''} d="M810 285 C720 285 675 300 620 315" />
          <path className={ex.active || p.records ? 'is-on is-data' : ''} d="M560 405 C650 430 720 420 810 405" />
        </svg>

        <div className="ov-sim-rack" aria-label="Instrument rack">
          <DeviceButton id="facility" step={0} label="Power distribution" readout={p.facility.power ? 'Breaker CLOSED · rack energized' : 'Breaker OPEN · rack dark'} state={p.facility.power ? 'ready' : 'off'} focus={isFocus('facility')} selected={p.selected === 'facility'} onDevice={p.onDevice}>
            <span className="ov-sim-breaker"><i className={p.facility.power ? 'is-up' : ''} /></span>
            <span className="ov-sim-ledrow"><i className={p.facility.power ? 'is-on' : ''} /><i className={p.clock.power ? 'is-on' : ''} /><i className={p.vna.power ? 'is-on' : ''} /><i className={p.scope.power ? 'is-on' : ''} /></span>
          </DeviceButton>

          <DeviceButton id="clock" step={0} label="10 MHz reference clock" readout={`${p.clockText} · shared by VNA / scope / LDV`} state={p.clock.locked ? 'ready' : p.clock.power ? 'warn' : 'off'} focus={isFocus('clock')} selected={p.selected === 'clock'} onDevice={p.onDevice}>
            <span className={`ov-sim-wave${p.clock.locked ? ' is-on' : ''}`}><svg viewBox="0 0 120 28"><path d="M0 14 H12 V4 H24 V24 H36 V4 H48 V24 H60 V4 H72 V24 H84 V4 H96 V24 H108 V14 H120" /></svg></span>
          </DeviceButton>

          <DeviceButton id="vna" step={3} label="VNA · RF stimulus" readout={p.vna.power ? `RF ${p.vna.rf ? 'ON' : 'OFF'} · calibration ${p.vna.calibrated ? 'VALID' : 'NONE'}` : 'OFF · no RF to spheres'} state={p.vna.calibrated && p.vna.rf ? 'ready' : p.vna.power ? 'warn' : 'off'} focus={isFocus('vna')} selected={p.selected === 'vna'} onDevice={p.onDevice}>
            <span className={`ov-sim-screen${p.vna.power ? ' is-on' : ''}`}><svg viewBox="0 0 120 42"><path d="M4 34 C28 34 34 8 52 8 C70 8 76 34 116 34" /><line x1="52" y1="4" x2="52" y2="38" /></svg><small>S11 resonance</small></span>
          </DeviceButton>

          <DeviceButton id="scope" step={0} label="DAQ / oscilloscope" readout={p.scope.power ? `${p.scope.running ? 'RUN' : 'STOP'} · ${p.scope.timebase} µs/div` : 'OFF · not acquiring'} state={p.scope.power && p.scope.running ? 'on' : p.scope.power ? 'warn' : 'off'} focus={isFocus('scope')} selected={p.selected === 'scope'} onDevice={p.onDevice}>
            <span className={`ov-sim-screen is-scope${p.scope.power ? ' is-on' : ''}`}><svg viewBox="0 0 120 42"><path d="M0 21 Q15 2 30 21 T60 21 T90 21 T120 21" /></svg><small>time-domain capture</small></span>
          </DeviceButton>
        </div>

        <div className={`ov-sim-chamber${isFocus('chamber') ? ' is-focus' : ' is-dim'}${p.selected === 'chamber' ? ' is-selected' : ''}`}>
          <button type="button" className="ov-sim-chamber-hit" aria-label={`Twin-platform chamber: door ${c.doorOpen ? 'open' : 'closed'}, pressure ${p.pressureText}. Show in inspector and jump to step 2.`} onClick={() => p.onDevice('chamber', 1)} />
          <div className="ov-sim-chamber-head">
            <b>Twin enclosed platforms</b>
            <span>{c.doorOpen ? 'DOOR OPEN' : 'SEALED'} · {c.faraday ? 'Faraday ON' : 'Faraday OFF'} · {c.isolation ? 'Isolation ON' : 'Isolation OFF'}</span>
          </div>
          <div className={`ov-sim-glass${c.faraday ? ' has-faraday' : ''}${c.doorOpen ? ' is-open' : ''}`}>
            <span className="ov-sim-door" aria-hidden="true" />
            <div className="ov-sim-platforms">
              <span className="ov-sim-platform"><Sphere label="A" swapped={swapped} /><i>Platform A</i></span>
              <span className="ov-sim-separation">0.400 m<small>101.6 mm Cu spheres</small></span>
              <span className="ov-sim-platform"><Sphere label="B" copper swapped={swapped} /><i>Platform B</i></span>
            </div>
            <div className="ov-sim-rail" aria-hidden="true"><i className={swapped ? 'is-swapped' : ''} /></div>
            <div className="ov-sim-abba" aria-label={`ABBA sequence ${ex.scanActive ? `${scanPct}% complete` : p.records ? 'captured' : 'not started'}`}>
              {['A', 'B', 'B', 'A'].map((letter, i) => (
                <span key={i} className={i < abbaIndex || abbaIndex === 4 ? 'is-done' : i === abbaIndex ? 'is-now' : ''}>{letter}</span>
              ))}
              <small>{ex.scanActive ? `whole-platform swap · ${scanPct}%` : p.records ? 'sequence captured' : 'whole-platform ABBA swap'}</small>
            </div>
          </div>
          <div className="ov-sim-chamber-reads">
            <span><small>Pressure</small><b>{p.pressureText}</b><i className="ov-sim-meter"><em style={{ width: `${Math.round(p.pressureFrac * 100)}%` }} /></i></span>
            <span><small>Temperature</small><b>{Number(c.temperature).toFixed(2)} °C</b><em>{c.thermostat ? 'thermostat controlling' : 'thermostat off'}</em></span>
            <button type="button" className={p.selected === 'stage' ? 'is-selected' : ''} onClick={() => p.onDevice('stage', 2)} aria-label={`Stage and servo: ${p.stage.homed ? 'homed' : 'not homed'}, ${p.stage.moving ? 'moving' : p.stage.settling ? 'settling' : 'still'}. Show in inspector.`}>
              <small>Stage / servo</small><b>{p.stage.homed ? 'HOMED' : 'NOT HOMED'}</b><em>{p.stage.moving ? 'moving' : p.stage.settling ? 'settling' : 'still'} · {Number(p.stage.x).toFixed(1)}/{Number(p.stage.y).toFixed(1)}/{Number(p.stage.z).toFixed(1)} mm</em>
            </button>
          </div>
        </div>

        <div className="ov-sim-right" aria-label="Optical, vacuum and analysis devices">
          <DeviceButton id="ldv" step={3} label="LDV optical head" readout={p.ldv.power ? `Shutter ${p.ldv.shutter ? 'OPEN' : 'CLOSED'} · return ${p.returnPct}%` : 'OFF · no laser beam'} state={p.ldv.shutter && p.returnPct >= 40 ? 'ready' : p.ldv.power ? 'warn' : 'off'} focus={isFocus('ldv')} selected={p.selected === 'ldv'} onDevice={p.onDevice}>
            <span className={`ov-sim-ldv${p.ldv.shutter ? ' is-on' : ''}`}><i /><em /></span>
          </DeviceButton>

          <DeviceButton id="pumps" step={2} label="Roughing + turbo pumps" readout={`${c.roughing ? 'Roughing' : 'Roughing idle'} · ${c.turbo ? 'Turbo spinning' : 'Turbo idle'} · ${p.pressureText}`} state={c.pressure < 1e-3 ? 'ready' : c.roughing || c.turbo ? 'on' : 'off'} focus={isFocus('pumps')} selected={p.selected === 'pumps'} onDevice={p.onDevice}>
            <span className="ov-sim-pumps">
              <i className={c.roughing ? 'is-spinning' : ''}>✦</i>
              <i className={c.turbo ? 'is-spinning is-fast' : ''}>✦</i>
              <small>{Math.round(c.roughingRpm || 0)}% / {Math.round(c.turboRpm || 0)}%</small>
            </span>
          </DeviceButton>

          <DeviceButton id="experiment" step={4} label="Acquisition workstation" readout={ex.scanActive ? `ABBA running · ${scanPct}% · ${p.records} records` : `${p.records} synthetic records · ${ex.active ? 'run active' : 'idle'}`} state={ex.scanActive ? 'on' : p.records ? 'ready' : 'off'} focus={isFocus('experiment')} selected={p.selected === 'experiment'} onDevice={p.onDevice}>
            <span className={`ov-sim-screen is-chart${ex.scanActive || p.records ? ' is-on' : ''}`}>
              <svg viewBox="0 0 100 42" preserveAspectRatio="none"><polyline points={chartPoints} /><line x1="0" y1="36" x2="100" y2="36" /></svg>
              <small>synthetic monitor trace</small>
            </span>
          </DeviceButton>

          <DeviceButton id="spatial" step={5} label="Quality gate + export" readout={`${p.qualityText} · ${p.accepted} accepted · ${p.suspect} suspect · ${p.failed} failed · ${p.criticalCount} critical alarms`} state={p.failed || p.criticalCount ? 'warn' : p.records ? 'ready' : 'off'} focus={isFocus('spatial')} selected={p.selected === 'spatial'} onDevice={p.onDevice}>
            <span className="ov-sim-export">
              <i className="is-ok" style={{ width: `${p.records ? Math.max(4, (p.accepted / Math.max(1, p.accepted + p.suspect + p.failed)) * 100) : 0}%` }} />
              <i className="is-warn" style={{ width: `${p.records ? (p.suspect / Math.max(1, p.accepted + p.suspect + p.failed)) * 100 : 0}%` }} />
              <i className="is-bad" style={{ width: `${p.records ? (p.failed / Math.max(1, p.accepted + p.suspect + p.failed)) * 100 : 0}%` }} />
              <small>{p.records ? 'Δf review packet ready · no result claimed' : 'waiting for records'}</small>
            </span>
          </DeviceButton>
        </div>
      </div>

      <div className="ov-sim-caption">
        <b>What you are seeing:</b> the highlighted devices are the ones this step actually uses. Click any device to inspect it below and jump to its step. Readouts come from the simulator state; the drawing is a teaching model of the planned twin platforms, not a photograph or connected hardware.
      </div>
    </div>
  );
}
