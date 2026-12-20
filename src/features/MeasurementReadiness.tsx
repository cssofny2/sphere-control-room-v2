import React from 'react';
import { getStartupItems } from './StartupChecklist';
import { twinPlatformStatus } from '../simulation/twinPlatform';

/**
 * Live Measurement Readiness board. Replaces the former static stylized
 * front/top/detail/isometric SVG (one drawing, CSS-transformed, disconnected
 * from lab state). Every row below reads the real simulator state passed in:
 * startup checklist, twin-platform status, and measurement-validation rules.
 * Synthetic simulator, pre-results; planned twin platforms are not built and
 * no value here is measured data.
 */

const WHY: Record<string, string> = {
  breaker: 'Nothing else can run until facility power is on.',
  clock: 'Both platforms must share one trusted time reference, or timing error looks like a difference.',
  door: 'An open door means no vacuum and no shielding — the chamber is just a box.',
  rough: 'Roughing removes most air; the turbo cannot start above its crossover pressure.',
  turbo: 'Deep vacuum quiets acoustic coupling and surface contamination.',
  vacuum: 'Below 0.001 Torr the simulated measurement validation can pass its pressure rule.',
  thermo: 'A warming sphere is a changing sphere; drift here becomes a fake frequency shift.',
  shield: 'Faraday shielding and vibration isolation keep the electrical and mechanical world out — equally for both twins.',
  vna: 'The network analyzer is one measurement chain; it must be powered before RF or calibration mean anything.',
  rf: 'Uncalibrated RF makes amplitudes and phase untrustworthy.',
  scope: 'The oscilloscope verifies excitation and transients independently.',
  ldv: 'The laser vibrometer reads surface motion without touching the sphere; shutter closed means no reading.',
  stage: 'Position is the variable under test, so the stage must be homed, settled, and logged.',
};

const PARTS: [string, string][] = [
  ['Twin spheres', 'Two identical thin hollow copper spheres, 101.6 mm (4 in) outside diameter, 1.5875 mm (1/16 in) wall. Estimated resonance ~21 kHz; exact frequency open pending a modal survey. Planned — not built.'],
  ['Twin chambers', 'Two identical enclosed double-Faraday extremely-high-vacuum chambers on seismic/vibration damping, with precise servo positioning and synchronized measurements. Planned — not built.'],
  ['Vacuum system', 'Roughing then turbo pumping in the simulator; real vacuum targets are set by qualification testing of hardware that does not exist yet.'],
  ['Shielding & isolation', 'Double Faraday layers block stray electric/magnetic fields; damping refuses building vibration. Both must match between twins.'],
  ['Measurement chains', 'VNA, LDV, oscilloscope and rubidium clock in the simulator rehearse procedure and analysis logic; they validate nothing about nature.'],
  ['Controls & ABBA', 'Sphere swaps, sham runs and ABBA ordering separate position effects from sphere, platform and procedure artefacts. Standard physics expects no shift.'],
];

export function MeasurementReadiness({ state, validation, onGo, onStartTutorial }: {
  state: any;
  validation: { overall: string; rules: { rule: string; status: string; details: string }[] };
  onGo?: (page: string, section?: string) => void;
  onStartTutorial?: () => void;
}) {
  const items = getStartupItems(state);
  const ready = items.filter(i => i.led === 'on').length;
  const twin = twinPlatformStatus(state);
  const blockers = validation.rules.filter(r => r.status !== 'Pass');
  const overallColor = validation.overall === 'VALID' ? 'text-emerald-300 border-emerald-700' : validation.overall === 'SUSPECT' ? 'text-amber-300 border-amber-700' : 'text-rose-300 border-rose-700';
  return (
    <section aria-label="Measurement readiness" data-measurement-readiness className="space-y-4 text-zinc-100">
      <header className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Measurement Readiness — live simulator state</h2>
          <span className={`rounded border px-3 py-1 text-sm font-black ${overallColor}`} data-readiness-overall>
            {validation.overall}
          </span>
        </div>
        <p className="text-sm text-zinc-300">
          Is the simulated lab in a state where a measurement would count, and what is blocking it?
          Every row reads live simulator state — no decorative views, no fake data.
          Synthetic simulator, pre-results; twin platforms are planned, not built.
        </p>
        <p className="text-sm" aria-live="polite">
          Startup checklist: <b>{ready}/{items.length} ready</b>
          {blockers.length ? <> · Blocking: {blockers.map(b => b.rule).join('; ')}</> : <> · No validation blockers.</>}
        </p>
        {onStartTutorial && (
          <button type="button" className="rounded bg-cyan-700 hover:bg-cyan-600 border border-cyan-400 px-3 py-1.5 text-sm text-white"
            data-start-tutorial onClick={onStartTutorial}>
            ▶ Start the guided macro tutorial (12 chapters, plain + scientific)
          </button>
        )}
      </header>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2">
          <h3 className="text-sm font-semibold tracking-wide text-cyan-300 uppercase">Startup checklist — why each step matters</h3>
          <ul className="space-y-2">
            {items.map(i => (
              <li key={i.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-zinc-900 pb-2">
                <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 rounded-full ${i.led === 'on' ? 'bg-emerald-400' : i.led === 'busy' ? 'bg-sky-400' : i.led === 'fault' ? 'bg-rose-500' : i.led === 'warn' ? 'bg-amber-400' : 'bg-zinc-600'}`} />
                <b className="text-sm">{i.label}</b>
                <span className="font-mono text-xs text-zinc-300">{i.text}</span>
                <span className="w-full text-xs text-zinc-400">{WHY[i.id] || ''}</span>
              </li>
            ))}
          </ul>
          {onGo && <button type="button" className="rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 px-3 py-1.5 text-sm"
            onClick={() => onGo('chamber', 'controls')}>Go to Controls &amp; status</button>}
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2">
            <h3 className="text-sm font-semibold tracking-wide text-cyan-300 uppercase">Measurement validation rules</h3>
            <ul className="space-y-1 text-sm">
              {validation.rules.map(r => (
                <li key={r.rule} className="flex flex-wrap gap-x-3 border-b border-zinc-900 pb-1">
                  <b className={r.status === 'Pass' ? 'text-emerald-300' : r.status === 'Warning' ? 'text-amber-300' : 'text-rose-300'}>{r.status}</b>
                  <span>{r.rule}</span><span className="text-zinc-400">{r.details}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2">
            <h3 className="text-sm font-semibold tracking-wide text-cyan-300 uppercase">Twin platforms (planned, simulated)</h3>
            <ul className="space-y-1 text-sm">
              {twin.map(t => (
                <li key={t.id} className="flex flex-wrap gap-x-3 border-b border-zinc-900 pb-1">
                  <b className={t.ok ? 'text-emerald-300' : 'text-amber-300'}>{t.ok ? 'OK' : 'CHECK'}</b>
                  <span>{t.label}</span><span className="text-zinc-400">{t.value}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-zinc-500">One simulated chamber/stage state drives both platform readouts until a true dual-state model exists. Planned, not built; nothing here is measured.</p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2">
        <h3 className="text-sm font-semibold tracking-wide text-cyan-300 uppercase">Parts, in plain English</h3>
        <dl className="grid md:grid-cols-2 gap-3 text-sm">
          {PARTS.map(([name, text]) => (
            <div key={name}><dt className="font-semibold">{name}</dt><dd className="text-zinc-400">{text}</dd></div>
          ))}
        </dl>
        {onGo && (
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" className="rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 px-3 py-1.5 text-sm" onClick={() => onGo('chamber', 'schematic')}>Open live Schematic</button>
            <button type="button" className="rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 px-3 py-1.5 text-sm" onClick={() => onGo('chamber', 'realistic')}>Open Realistic lab</button>
            <button type="button" className="rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 px-3 py-1.5 text-sm" onClick={() => onGo('chamber', 'twin')}>Open Twin workstation</button>
          </div>
        )}
      </div>
    </section>
  );
}

export default MeasurementReadiness;
