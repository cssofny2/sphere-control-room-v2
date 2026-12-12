// LDV test queue and macros. A macro is a list of steps (scans, auto-align, waits, "keep as reference") that the
// simulation tick works through one after another, exactly like the macro/sequence feature of the real PSV software.
// Pure functions: `advanceQueue` takes the LDV slice of the state and returns the new slice plus log lines.
import { LDV_SCENARIO_BY_ID, LDV_SCENARIOS, scanPointTotal, scanSeconds, startBlock, stallReason, type LdvMode, type LdvScanResult, type LdvScenarioId } from './ldvModel';

export type LdvStep =
  | { kind: 'scan'; scenario: LdvScenarioId; grid?: number; mode?: LdvMode }
  | { kind: 'align' }
  | { kind: 'wait'; seconds: number }
  | { kind: 'reference' };
export type LdvQueueItem = LdvStep & { uid: string };
export type LdvMacroOpts = {
  stopOnPoor: boolean;   // abort the whole run when a scan comes back POOR
  retryPoor: boolean;    // re-align and repeat a POOR scan once before giving up on it
  autoAlign: boolean;    // run Auto-align before the first step
  loops: number;         // how many times to run the whole list (1–20)
};
export const DEFAULT_MACRO_OPTS: LdvMacroOpts = { stopOnPoor: false, retryPoor: true, autoAlign: true, loops: 1 };

export type LdvQueueEntry = {
  uid: string; n: number; kind: LdvStep['kind']; label: string; scenario?: LdvScenarioId; resultId?: string; loop: number;
  status: 'ok' | 'fair' | 'poor' | 'skipped' | 'done'; verdict?: LdvScanResult['verdict']; snr?: number; f0?: number; peakVel?: number;
  clock: string; note?: string;
};
export type LdvQueueRun = {
  id: string; name: string; status: 'running' | 'paused' | 'done' | 'aborted';
  steps: LdvQueueItem[]; opts: LdvMacroOpts; index: number; loop: number; started: boolean;
  waitLeft: number | null; currentScanId: string | null; retried: boolean;
  saved: { grid: number; mode: string }; entries: LdvQueueEntry[]; message: string; startedIso: string; startedClock: string; endedClock?: string;
  etaSeconds: number;
};

let counter = 0;
export const stepUid = () => `q${Date.now().toString(36)}${(counter++).toString(36)}`;
export const scanStep = (scenario: LdvScenarioId, extra: { grid?: number; mode?: LdvMode } = {}): LdvQueueItem => ({ uid: stepUid(), kind: 'scan', scenario, ...extra });
export const withUid = (s: LdvStep): LdvQueueItem => ({ ...s, uid: stepUid() });

export function stepLabel(s: LdvStep): string {
  if (s.kind === 'scan') return LDV_SCENARIO_BY_ID[s.scenario]?.short || s.scenario;
  if (s.kind === 'align') return 'Auto-align';
  if (s.kind === 'wait') return `Wait ${s.seconds} s`;
  return 'Keep as reference';
}
/** Estimated simulated seconds for a step list at 1× speed (scans use the live acquisition settings). */
export function estimateSeconds(steps: LdvStep[], l: any, loops = 1): number {
  let t = 0;
  for (const s of steps) {
    if (s.kind === 'scan') t += scanSeconds(s.scenario, s.grid ?? l?.grid ?? 64, l);
    else if (s.kind === 'wait') t += s.seconds;
    else t += 0.5;
  }
  return t * Math.max(1, loops);
}

export type LdvMacro = { id: string; name: string; blurb: string; steps: LdvStep[]; opts?: Partial<LdvMacroOpts>; builtin?: boolean };
const sc = (scenario: LdvScenarioId, extra: { grid?: number; mode?: LdvMode } = {}): LdvStep => ({ kind: 'scan', scenario, ...extra });
export const ALL_TESTS_ORDER: LdvScenarioId[] = ['alignment', 'dropout', 'noise', 'geometry', 'point', 'fft', 'transfer', 'timedomain', 'damping', 'linearity', 'repeat', 'locscan', 'modemap'];
export const BUILTIN_MACROS: LdvMacro[] = [
  { id: 'all', name: 'Run EVERY test', builtin: true, blurb: 'All 13 measurements one after another, in a sensible order: optics first, then spectra, dynamics, metrology and finally the full mode map.', steps: [{ kind: 'align' }, ...ALL_TESTS_ORDER.map(id => sc(id)), { kind: 'reference' }] },
  { id: 'preflight', name: 'Pre-flight check', builtin: true, blurb: 'Before a measurement day: align, check the light return, the noise floor and a point spectrum.', steps: [{ kind: 'align' }, sc('alignment'), sc('dropout'), sc('noise'), sc('point')] },
  { id: 'resonance', name: 'Resonance characterisation', builtin: true, blurb: 'Everything about the resonance itself: broadband FFT, zoomed spectrum, transfer function, ring-down, waveform and the mode shape.', steps: [sc('fft'), sc('point'), sc('transfer'), sc('timedomain'), sc('damping'), sc('modemap')] },
  { id: 'uncertainty', name: 'Uncertainty budget', builtin: true, blurb: 'Quantify trust in the numbers: noise floor, linearity, geometry centring and repeatability.', steps: [sc('noise'), sc('linearity'), sc('geometry'), sc('repeat'), sc('repeat')] },
  { id: 'location', name: 'Location-effect campaign', builtin: true, blurb: 'Repeatability baseline, then the location sweep, then repeatability again to see whether anything drifted.', steps: [{ kind: 'align' }, sc('repeat'), sc('locscan'), { kind: 'wait', seconds: 5 }, sc('locscan'), sc('repeat')] },
  { id: 'health', name: 'Environment health', builtin: true, blurb: 'Is the room and the vacuum behaving? Noise floor, ring-down damping and light dropouts.', steps: [sc('noise'), sc('damping'), sc('dropout')], opts: { retryPoor: false } },
  { id: 'quick', name: 'Quick look (60 s)', builtin: true, blurb: 'Fast sanity check: alignment map, point spectrum and a coarse 16-point mode map.', steps: [{ kind: 'align' }, sc('alignment'), sc('point'), sc('modemap', { grid: 16 })] },
];

/** Fresh run object. */
export function createRun(name: string, steps: LdvStep[], opts: Partial<LdvMacroOpts>, ldv: any, id: string, iso: string, clock: string): LdvQueueRun {
  const o: LdvMacroOpts = { ...DEFAULT_MACRO_OPTS, ...opts, loops: Math.min(20, Math.max(1, Math.round(opts.loops ?? 1))) };
  const list = steps.map(withUid);
  if (o.autoAlign && list[0]?.kind !== 'align') list.unshift(withUid({ kind: 'align' }));
  return {
    id, name, status: 'running', steps: list, opts: o, index: 0, loop: 1, started: false, waitLeft: null, currentScanId: null, retried: false,
    saved: { grid: ldv.grid, mode: ldv.mode }, entries: [], message: 'Starting…', startedIso: iso, startedClock: clock, etaSeconds: estimateSeconds(list, ldv, o.loops),
  };
}

export type QueueCtx = { dt: number; finished?: LdvScanResult | null; cancelled?: boolean; newId: () => string; clock: string; state: any };
export type QueueOut = { ldv: any; events: { text: string; level: 'info' | 'warning' }[] };

const verdictStatus = (v: LdvScanResult['verdict']): LdvQueueEntry['status'] => (v === 'good' ? 'ok' : v === 'fair' ? 'fair' : 'poor');

/** Move a queue run on by one simulation step. `ldv` is the (already ticked) LDV slice; a new slice is returned. */
export function advanceQueue(ldvIn: any, ctx: QueueCtx): QueueOut {
  const events: QueueOut['events'] = [];
  const run0: LdvQueueRun | null = ldvIn.queueRun;
  if (!run0 || (run0.status !== 'running' && run0.status !== 'paused')) return { ldv: ldvIn, events };
  const ldv = { ...ldvIn };
  const run: LdvQueueRun = { ...run0, entries: [...run0.entries] };
  ldv.queueRun = run;
  const finish = (status: 'done' | 'aborted', message: string) => {
    run.status = status; run.message = message; run.endedClock = ctx.clock; run.currentScanId = null;
    ldv.grid = run.saved.grid; ldv.mode = run.saved.mode;
    events.push({ text: `LDV macro "${run.name}" ${status === 'done' ? 'finished' : 'stopped'}: ${message}`, level: status === 'done' ? 'info' : 'warning' });
  };
  if (ctx.cancelled) { finish('aborted', 'the LDV was switched off.'); return { ldv, events }; }

  // 1. a scan that belongs to this run just finished → record it
  if (ctx.finished && ctx.finished.id === run.currentScanId) {
    const r = ctx.finished, step = run.steps[run.index];
    if (r.verdict === 'poor' && run.opts.retryPoor && !run.retried) {
      run.retried = true; run.currentScanId = null; ldv.alignmentX = 0; ldv.alignmentY = 0; ldv.focus = 0;
      run.entries.push({ uid: step.uid, n: run.entries.length + 1, kind: 'scan', label: stepLabel(step), scenario: r.scenario, resultId: r.id, loop: run.loop, status: 'poor', verdict: r.verdict, snr: r.snr, f0: r.f0, peakVel: r.peakVel, clock: ctx.clock, note: 'POOR: re-aligned and repeating once' });
      run.message = `${stepLabel(step)} was POOR: re-aligned, repeating once.`;
      events.push({ text: `LDV macro: ${stepLabel(step)} was POOR, re-aligning and repeating once.`, level: 'warning' });
      return { ldv, events };      // index unchanged: the same step starts again on the next tick
    }
    run.entries.push({ uid: step.uid, n: run.entries.length + 1, kind: 'scan', label: stepLabel(step), scenario: r.scenario, resultId: r.id, loop: run.loop, status: verdictStatus(r.verdict), verdict: r.verdict, snr: r.snr, f0: r.f0, peakVel: r.peakVel, clock: ctx.clock, note: run.retried ? 'repeated after re-alignment' : undefined });
    run.currentScanId = null; run.retried = false; run.index += 1; run.started = false;
    if (r.verdict === 'poor' && run.opts.stopOnPoor) { finish('aborted', `${stepLabel(step)} came back POOR and "stop on poor result" is set.`); return { ldv, events }; }
  }
  if (run.status === 'paused') { run.message = 'Paused between steps.'; return { ldv, events }; }
  if (ldv.scanActive) { run.message = `Running ${stepLabel(run.steps[run.index] || { kind: 'align' })}…`; return { ldv, events }; }

  // 2. nothing running → start / execute the current step
  if (run.index >= run.steps.length) {
    if (run.loop < run.opts.loops) { run.loop += 1; run.index = 0; run.started = false; events.push({ text: `LDV macro "${run.name}": starting round ${run.loop} of ${run.opts.loops}.`, level: 'info' }); return { ldv, events }; }
    const bad = run.entries.filter(e => e.status === 'poor').length, ok = run.entries.filter(e => e.status === 'ok').length;
    finish('done', `${run.entries.length} steps, ${ok} good, ${bad} poor.`); return { ldv, events };
  }
  const step = run.steps[run.index];
  if (step.kind === 'align') {
    if (!ldv.power) { run.message = 'Waiting for the LDV to be switched on.'; return { ldv, events }; }
    ldv.alignmentX = 0; ldv.alignmentY = 0; ldv.focus = 0;
    run.entries.push({ uid: step.uid, n: run.entries.length + 1, kind: 'align', label: 'Auto-align', loop: run.loop, status: 'done', clock: ctx.clock, note: 'beam centred, focus 0' });
    run.index += 1; run.message = 'Auto-aligned the beam.'; return { ldv, events };
  }
  if (step.kind === 'wait') {
    if (run.waitLeft === null) run.waitLeft = step.seconds;
    run.waitLeft = Math.max(0, run.waitLeft - ctx.dt); run.message = `Settling… ${Math.ceil(run.waitLeft)} s`;
    if (run.waitLeft <= 0) { run.entries.push({ uid: step.uid, n: run.entries.length + 1, kind: 'wait', label: stepLabel(step), loop: run.loop, status: 'done', clock: ctx.clock }); run.waitLeft = null; run.index += 1; }
    return { ldv, events };
  }
  if (step.kind === 'reference') {
    const r = ldv.scanResult;
    if (r) { ldv.reference = { id: r.id, title: r.title, f0: r.f0, peakVel: r.peakVel, position: r.position, q: r.q, clock: r.clock }; }
    run.entries.push({ uid: step.uid, n: run.entries.length + 1, kind: 'reference', label: stepLabel(step), loop: run.loop, status: r ? 'done' : 'skipped', clock: ctx.clock, note: r ? `kept ${r.title}` : 'no result yet' });
    run.index += 1; run.message = r ? `Reference kept: ${r.title}.` : 'No result to keep as a reference.'; return { ldv, events };
  }
  // scan step
  const block = startBlock({ ...ctx.state, ldv }, step.scenario);
  if (block) { run.message = `Waiting: ${block.charAt(0).toLowerCase()}${block.slice(1)}.`; return { ldv, events }; }
  if (!run.started) { if (step.grid) ldv.grid = step.grid; if (step.mode) ldv.mode = step.mode; run.started = true; }
  const id = ctx.newId(), total = scanPointTotal(step.scenario, ldv.grid);
  ldv.scanActive = true; ldv.scanProgress = 0; ldv.scanDone = 0; ldv.scanTotal = total; ldv.scanScenario = step.scenario; ldv.scanTitle = LDV_SCENARIO_BY_ID[step.scenario].title; ldv.scanId = id;
  ldv.scanStalled = false; ldv.scanStalledReason = ''; ldv.scanNew = false;
  run.currentScanId = id; run.message = `Running ${stepLabel(step)}…`;
  events.push({ text: `LDV macro "${run.name}": step ${run.index + 1} of ${run.steps.length} — ${ldv.scanTitle} (${total} points).`, level: 'info' });
  void stallReason;
  return { ldv, events };
}

export function runProgress(run: LdvQueueRun | null): { done: number; total: number; pct: number } {
  if (!run) return { done: 0, total: 0, pct: 0 };
  const total = run.steps.length * run.opts.loops, done = Math.min(total, (run.loop - 1) * run.steps.length + run.index);
  return { done, total, pct: total ? done / total : 0 };
}

export function reportCsv(run: LdvQueueRun): string {
  const q = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [`# SPHERE LDV macro report`, `# macro,${q(run.name)}`, `# started,${run.startedIso}`, `# status,${run.status}`, `# message,${q(run.message)}`,
    'n,round,step,verdict,snr,f0_hz,peak_velocity_mm_s,clock,note', ...run.entries.map(e => [e.n, e.loop, q(e.label), e.verdict || e.status, e.snr !== undefined ? e.snr.toFixed(1) : '', e.f0 !== undefined ? e.f0.toFixed(3) : '', e.peakVel !== undefined ? e.peakVel.toFixed(4) : '', e.clock, q(e.note || '')].join(','))].join('\n');
}
export { LDV_SCENARIOS };
