import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, Box, CheckCircle2, Circle, FlaskConical, Gauge, Loader2, Power,
  ScanLine, ShieldCheck, Square, Thermometer, TimerReset, Waves, Wind, XCircle,
} from 'lucide-react';
import { Sparkline } from './UiBits';
import { buildPowerOnSteps, powerOnProgress } from './powerOn';
import './mission.css';

/* Mission Control: every simulated instrument on one page, plus the one big power-on button.
   Tiles read the same live simulator state the instrument workspaces use (passed in as `state`,
   throttled by the shell) and navigate to the matching workspace on click. The power-on button runs
   the bring-up sequence in features/powerOn.ts against the real reducer, then hands over to the
   lab's own START_MACRO measurement run. Simulation-only disclosures stay on screen throughout:
   a demo run here is synthetic and must never read as a real measurement. */

type Lab = {
  getSubsystemVisualState: (s: any, k: string) => string;
  visualToken: (v: string) => any;
  fmtPressure: (p: number) => string;
  WARMUP_SECONDS: number;
};
type Props = {
  state: any;
  dispatch: (a: any) => void;
  lab: Lab;
  quality: string;
  reduced: boolean;
  onOpenPage: (id: string) => void;
};

type Phase = 'idle' | 'bringup' | 'measuring' | 'blocked' | 'complete';

const pct = (v: number) => `${Math.round(Math.min(1, Math.max(0, v)) * 100)}%`;

function StatusDot({ token }: { token: any }) {
  return (
    <span className="mc-status">
      <span className="mc-status-dot" style={{ background: token.hex, boxShadow: `0 0 7px ${token.hex}` }} aria-hidden="true" />
      {token.label}
    </span>
  );
}

export default function MissionControl({ state, dispatch, lab, quality, onOpenPage }: Props) {
  const steps = useMemo(() => buildPowerOnSteps(lab.WARMUP_SECONDS), [lab.WARMUP_SECONDS]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [stepIdx, setStepIdx] = useState(0);
  const stepSince = useRef(0);
  const appliedStep = useRef(-1);
  const prevSpeed = useRef<number | null>(null);

  const s = state;
  const overall = powerOnProgress(steps, s);
  const macro = s.macro || { status: 'idle', message: '' };
  const exp = s.experiment || {};
  const running = phase === 'bringup' || phase === 'measuring';

  const restoreSpeed = () => {
    if (prevSpeed.current !== null && s.facility.speed !== prevSpeed.current) {
      dispatch({ type: 'PATCH', domain: 'facility', patch: { speed: prevSpeed.current } });
    }
    prevSpeed.current = null;
  };

  const start = () => {
    if (running) return;
    prevSpeed.current = s.facility.speed;
    // 60x simulated time makes the warm-up, pump-down and thermal settle watchable in seconds.
    dispatch({ type: 'PATCH', domain: 'facility', patch: { speed: 60 } });
    appliedStep.current = -1;
    setStepIdx(0);
    setPhase('bringup');
  };

  const stop = () => {
    if (phase === 'measuring') dispatch({ type: 'CANCEL_MACRO' });
    restoreSpeed();
    setPhase('idle');
  };

  // Bring-up driver: apply each step's real actions once, then advance only when live state
  // confirms the step is done (with a short dwell so the sequence stays readable).
  useEffect(() => {
    if (phase !== 'bringup') return;
    const step = steps[stepIdx];
    if (!step) { setPhase('measuring'); return; }
    if (appliedStep.current !== stepIdx) {
      appliedStep.current = stepIdx;
      stepSince.current = Date.now();
      step.apply(dispatch);
      return;
    }
    if (step.progress(s) >= 1 && Date.now() - stepSince.current > 400) {
      if (stepIdx + 1 < steps.length) setStepIdx(stepIdx + 1);
      else {
        // Everything reads 100%: start the lab's own one-click measurement run.
        dispatch({ type: 'START_MACRO' });
        setPhase('measuring');
      }
    }
  }, [phase, stepIdx, s, steps, dispatch]);

  // Follow the macro the shell is driving: blocked, completed, or cancelled elsewhere.
  // ('idle' is not a signal here: the state prop is throttled, so the first measuring
  // render can still show the pre-START_MACRO macro while the run is already starting.)
  useEffect(() => {
    if (phase !== 'measuring') return;
    if (macro.status === 'blocked') { setPhase('blocked'); restoreSpeed(); }
    else if (macro.status === 'completed') { setPhase('complete'); restoreSpeed(); }
    else if (macro.status === 'cancelled') { setPhase('idle'); restoreSpeed(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, macro.status]);

  // If the main breaker is opened from the header mid-sequence, fall back to idle.
  // Only a real on->off transition counts: at sequence start the breaker is still off
  // until the facility step's own POWER dispatch lands in the next state update.
  const lastPower = useRef(false);
  useEffect(() => {
    if ((phase === 'bringup' || phase === 'measuring') && lastPower.current && !s.facility.power) setPhase('idle');
    lastPower.current = s.facility.power;
  }, [s.facility.power, phase]);

  const scanPct = exp.scanActive ? Math.round((exp.scanProgress || 0) * 100) : null;
  const ldvPct = s.ldv.scanActive ? Math.round((s.ldv.scanProgress || 0) * 100) : null;

  const phaseLine = (() => {
    switch (phase) {
      case 'bringup': return `Bringing the lab up — step ${Math.min(stepIdx + 1, steps.length)} of ${steps.length}: ${steps[stepIdx]?.label ?? ''}`;
      case 'measuring': return macro.status === 'preparing'
        ? 'All systems at 100%. Waiting for stable, valid conditions, then the measurement run starts on its own…'
        : `Measurement run in progress — ${macro.message || 'collecting synthetic data across the instruments.'}`;
      case 'blocked': return `Measurement run blocked: ${macro.message || 'see the event log for details.'}`;
      case 'complete': return 'Measurement run complete. Synthetic records are saved under Simulation Runs and in the Lab Notebook.';
      default: return s.facility.power
        ? 'Facility power is on. Press Power On to run the full self-check and start a measurement run.'
        : 'Everything is off. One press powers up every simulated instrument, checks each system to 100%, then starts measuring.';
    }
  })();

  const tiles: {
    id: string; page: string; name: string; sub: string; icon: any; k: string;
    reads: [string, string][]; viz?: React.ReactNode;
  }[] = [
    {
      id: 'chamber', page: 'chamber', name: 'Simulated Twin Chambers', sub: 'Vacuum · thermal · shielding', icon: Wind, k: 'chamber',
      reads: [
        ['Pressure', lab.fmtPressure(s.chamber.pressure)],
        ['Temperature', `${s.chamber.temperature.toFixed(2)} °C`],
        ['Pump phase', String(s.chamber.pumpPhase || '—').replace(/-/g, ' ')],
        ['Door / vent', `${s.chamber.doorOpen ? 'door open' : 'sealed'} · ${s.chamber.vent ? 'vent open' : 'vent closed'}`],
      ],
    },
    {
      id: 'vna', page: 'vna', name: 'Frequency Sweep (VNA)', sub: 'Keysight E5080B · exploratory diagnostic', icon: Waves, k: 'vna',
      reads: [
        ['Power / RF', `${s.vna.power ? 'on' : 'off'} · ${s.vna.rf ? 'on' : 'off'}`],
        ['Centre', `${(s.vna.center / 1000).toFixed(2)} kHz`],
        ['Calibration', s.vna.calibrated ? s.vna.calibrationType || 'SOLT 1-Port' : 'not calibrated'],
      ],
      viz: s.vna.trace?.length
        ? <Sparkline values={s.vna.trace.map((p: any) => p.s11)} label="VNA S11 trace" width={220} height={36} color="#e879f9" />
        : undefined,
    },
    {
      id: 'ldv', page: 'ldv', name: 'Surface Vibration (LDV)', sub: 'Polytec laser Doppler vibrometer', icon: ScanLine, k: 'ldv',
      reads: [
        ['Laser return', s.ldv.power && s.ldv.shutter ? `${Math.round((s.ldv.laserReturn || 0) * 100)}%` : '—'],
        ['Optical quality', `${Math.round(s.ldv.opticalQuality || 0)}%`],
        ['Scan', s.ldv.scanActive ? `running · ${ldvPct}%` : s.ldv.scanResult ? `done · ${s.ldv.scanResult.verdict || 'complete'}` : 'idle'],
      ],
      viz: s.ldv.scanActive ? <div className="mc-bar"><span style={{ width: `${ldvPct}%` }} /></div> : undefined,
    },
    {
      id: 'scope', page: 'scope', name: 'Oscilloscope', sub: 'WaveSurfer 4104HD · time-domain monitor', icon: Activity, k: 'scope',
      reads: [
        ['State', !s.scope.power ? 'off' : s.scope.booting ? `self-test ${Math.round((s.scope.bootProgress || 0) * 100)}%` : s.scope.running ? 'acquiring' : 'stopped'],
        ['Trigger', String(s.scope.triggerState || '—')],
        ['Acquisitions', String(s.scope.acqCount || 0)],
      ],
    },
    {
      id: 'clock', page: 'clock', name: 'Reference Clock', sub: 'SRS FS725 rubidium · 10 MHz', icon: TimerReset, k: 'clock',
      reads: [
        ['Lock', !s.clock.power ? 'off' : s.clock.locked ? 'LOCKED' : `warming ${Math.round(Math.min(1, (s.clock.warmup || 0) / lab.WARMUP_SECONDS) * 100)}%`],
        ['Time since lock', s.clock.locked ? `${Math.floor(s.clock.timeSinceLock || 0)} s` : '—'],
        ['Distribution amp', s.clock.distributionAmplifier !== false ? 'on' : 'off'],
      ],
    },
    {
      id: 'stage', page: 'chamber', name: 'Positioning Stage', sub: 'XYZ servo stage · twin platforms', icon: Box, k: 'stage',
      reads: [
        ['Position (mm)', `${Number(s.stage.actualX ?? s.stage.x).toFixed(1)}, ${Number(s.stage.actualY ?? s.stage.y).toFixed(1)}, ${Number(s.stage.actualZ ?? s.stage.z).toFixed(1)}`],
        ['Homed', s.stage.homed ? 'yes' : 'no'],
        ['Motion', s.stage.moving ? 'moving' : s.stage.settling ? 'settling' : 'settled'],
      ],
    },
    {
      id: 'spatial', page: 'spatial', name: 'Spatial Field Analysis', sub: 'Position-by-position field map', icon: Gauge, k: 'spatial',
      reads: [
        ['Records', String((exp.records || []).length)],
        ['Accepted / suspect / failed', `${exp.acceptedPoints || 0} / ${exp.suspectPoints || 0} / ${exp.failedPoints || 0}`],
        ['Data origin', 'SYNTHETIC'],
      ],
    },
    {
      id: 'runs', page: 'runs', name: 'Measurement Run', sub: 'Automated scan & run records', icon: FlaskConical, k: 'experiment',
      reads: [
        ['Run state', macro.status !== 'idle' ? macro.status : exp.scanActive ? 'scanning' : 'idle'],
        ['Scan progress', scanPct !== null ? `${scanPct}%` : '—'],
        ['Quality', quality],
      ],
      viz: scanPct !== null ? <div className="mc-bar"><span style={{ width: `${scanPct}%` }} /></div> : undefined,
    },
  ];

  return (
    <div className="mc-root">
      <header className="mc-head">
        <div>
          <h1>Mission Control</h1>
          <p className="mc-sub">
            Every simulated instrument on one page. Press <strong>Power On</strong> and the lab brings itself up,
            checks every system to 100%, then starts a measurement run — no clicking around required.
            Open any tile for that instrument's full workspace.
          </p>
        </div>
        <span className="mc-pill" title="Synthetic educational simulator. Pre-results; no real instrument is connected.">
          LEVEL 0 · SYNTHETIC · PRE-RESULTS
        </span>
      </header>

      <section className="mc-power-panel" aria-label="Power on and self-check">
        <div className="mc-power-left">
          {phase === 'measuring' || phase === 'bringup' ? (
            <button type="button" className="mc-power-btn is-stop" onClick={stop}>
              <Square size={26} aria-hidden="true" /> Stop
            </button>
          ) : (
            <button type="button" className="mc-power-btn" onClick={start}>
              <Power size={30} aria-hidden="true" /> {phase === 'complete' ? 'Run it again' : 'Power On'}
            </button>
          )}
          <div className="mc-readiness" role="status" aria-live="polite">
            <div className="mc-readiness-top">
              <span>Systems readiness</span>
              <strong>{pct(overall)}</strong>
            </div>
            <div className="mc-bar big"><span style={{ width: pct(overall) }} /></div>
            <p className="mc-phase">{phaseLine}</p>
            <p className="mc-note">
              Simulated bring-up at 60× simulated time. Every check below is read from the live simulator
              state — the same state the instrument workspaces show. All data is synthetic.
            </p>
          </div>
        </div>
        <ol className="mc-checks" aria-label="Self-check sequence">
          {steps.map((step, i) => {
            const p = step.progress(s);
            const done = p >= 1;
            const current = phase === 'bringup' && i === stepIdx;
            const Icon = done ? CheckCircle2 : current ? Loader2 : Circle;
            return (
              <li key={step.id} className={`mc-check ${done ? 'done' : ''} ${current ? 'current' : ''}`}>
                <Icon size={17} className={current ? 'mc-spin' : ''} aria-hidden="true" />
                <span className="mc-check-label">{step.label}</span>
                <span className="mc-check-status">{step.status(s)}</span>
                <span className="mc-check-pct">{pct(p)}</span>
                <span className="mc-bar slim"><span style={{ width: pct(p) }} /></span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mc-grid" aria-label="Instruments">
        {tiles.map(t => {
          const token = lab.visualToken(lab.getSubsystemVisualState(s, t.k));
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className="mc-tile"
              style={{ borderColor: token.hex }}
              onClick={() => onOpenPage(t.page)}
              aria-label={`${t.name} — ${token.label}. Open the full workspace.`}
            >
              <span className="mc-tile-head">
                <Icon size={19} aria-hidden="true" />
                <span className="mc-tile-name">{t.name}</span>
                <StatusDot token={token} />
              </span>
              <span className="mc-tile-sub">{t.sub}</span>
              <span className="mc-reads">
                {t.reads.map(([l, v]) => (
                  <span key={l} className="mc-read"><span>{l}</span><strong>{v}</strong></span>
                ))}
              </span>
              {t.viz}
              <span className="mc-open">Open workspace →</span>
            </button>
          );
        })}

        <button type="button" className="mc-tile mc-tile-disclosure" onClick={() => onOpenPage('validation')}
          aria-label="Disclosure and Readiness Check. Open the full workspace.">
          <span className="mc-tile-head">
            <ShieldCheck size={19} aria-hidden="true" />
            <span className="mc-tile-name">Disclosure &amp; Readiness</span>
          </span>
          <span className="mc-tile-sub">What this simulator is — and is not</span>
          <span className="mc-reads">
            <span className="mc-read"><span>Apparatus</span><strong>planned, not built</strong></span>
            <span className="mc-read"><span>Measurements</span><strong>none — pre-results</strong></span>
            <span className="mc-read"><span>Funds raised</span><strong>$0</strong></span>
          </span>
          <span className="mc-open">Open workspace →</span>
        </button>
      </section>

      <p className="mc-foot">
        <Thermometer size={13} aria-hidden="true" /> Simulation only — no physical apparatus built, no experimental
        measurements, all readouts synthetic from stated assumptions. Education, design rehearsal, and analysis
        testing only; not evidence for or against the hypothesis. Pre-results, $0 raised.
        {phase === 'blocked' && <> <XCircle size={13} aria-hidden="true" /> {macro.message}</>}
      </p>
    </div>
  );
}
