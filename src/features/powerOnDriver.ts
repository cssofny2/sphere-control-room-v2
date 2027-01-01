import { useEffect, useMemo, useRef, useState } from 'react';
import { buildPowerOnSteps, powerOnProgress, type PowerOnStep } from './powerOn';

// The power-on sequence driver: one instance, owned by the lab shell, shared by the
// Mission Control page and the application menu bar (Run ▸ Power On). It applies each
// bring-up step's real reducer actions from features/powerOn.ts in order, advances only
// when live simulator state confirms the step is done, and finishes by dispatching
// START_MACRO — the lab's own one-click measurement run. State here is sequencing only;
// every progress value is read back from the simulator itself.

export type PowerOnPhase = 'idle' | 'bringup' | 'measuring' | 'blocked' | 'complete';

export interface PowerOnDriver {
  steps: PowerOnStep[];
  phase: PowerOnPhase;
  stepIdx: number;
  /** Mean step progress, 0..1 — the big "everything at 100%" number. */
  overall: number;
  running: boolean;
  start: () => void;
  stop: () => void;
}

export function usePowerOnDriver(state: any, dispatch: (a: any) => void, warmupSeconds: number): PowerOnDriver {
  const steps = useMemo(() => buildPowerOnSteps(warmupSeconds), [warmupSeconds]);
  const [phase, setPhase] = useState<PowerOnPhase>('idle');
  const [stepIdx, setStepIdx] = useState(0);
  const stepSince = useRef(0);
  const appliedStep = useRef(-1);
  const prevSpeed = useRef<number | null>(null);

  const s = state;
  const overall = powerOnProgress(steps, s);
  const macro = s.macro || { status: 'idle', message: '' };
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

  return { steps, phase, stepIdx, overall, running, start, stop };
}
