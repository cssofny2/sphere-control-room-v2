import React, { useMemo, useState } from 'react';
import { APP_VERSION, BUILD_DATE } from '../siteInfo';
import {
  ASSUMPTIONS,
  AUTHORSHIP_DISCLOSURE,
  DEFAULT_CONFOUNDS,
  SIMULATION_DISCLOSURE,
  VALIDATION_DATE,
  runInjectionRecovery,
  sensitivityGate,
  type ConfoundInputs,
  type RecoveryResult,
} from './validation';

const fmt = (value: number, digits = 2) => Number.isFinite(value) ? value.toFixed(digits) : 'not available';

function NumberField(props: {
  label: string;
  value: number;
  step?: number;
  min?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block text-xs font-semibold text-zinc-300">
      {props.label}
      <input
        type="number"
        value={props.value}
        step={props.step ?? 1}
        min={props.min}
        onChange={event => props.onChange(Number(event.target.value))}
        className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-2 font-mono text-sm text-zinc-100"
      />
    </label>
  );
}

export default function ValidationWorkspace() {
  const [injectedPpb, setInjectedPpb] = useState(0);
  const [blocks, setBlocks] = useState(24);
  const [noisePpb, setNoisePpb] = useState(25);
  const [driftPpb, setDriftPpb] = useState(0.5);
  const [seed, setSeed] = useState(73421);
  const [result, setResult] = useState<RecoveryResult | null>(null);
  const [confounds, setConfounds] = useState<ConfoundInputs>(DEFAULT_CONFOUNDS);
  const sensitivity = useMemo(() => sensitivityGate(confounds), [confounds]);

  const setConfound = (key: keyof ConfoundInputs) => (value: number) =>
    setConfounds(current => ({ ...current, [key]: value }));

  return (
    <div className="space-y-5 text-zinc-200">
      <section className="rounded border border-amber-500/70 bg-amber-950/40 p-4" aria-labelledby="validation-disclosure-title">
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-300">
          Level 0 · Synthetic · Pre-results · $0 raised
        </p>
        <h1 id="validation-disclosure-title" className="mt-2 text-2xl font-black text-white">
          Disclosure and validation
        </h1>
        <p className="mt-3 max-w-5xl text-sm leading-6">{SIMULATION_DISCLOSURE}</p>
        <p className="mt-2 text-sm leading-6">{AUTHORSHIP_DISCLOSURE}</p>
        <p className="mt-2 font-mono text-xs text-zinc-400">
          Virtual Lab version {APP_VERSION} · Disclosure date {VALIDATION_DATE}
          {BUILD_DATE ? ` · Build date ${BUILD_DATE}` : ''}
        </p>
        <p className="mt-3 text-sm leading-6">
          Screenshots and exported charts from this simulator must keep their synthetic-simulation label inside the image.
          A cropped readout without that label must not be presented as a laboratory photograph, instrument screen, or measurement.
        </p>
      </section>

      <section className="rounded border border-zinc-800 bg-zinc-950 p-4" aria-labelledby="injection-title">
        <h2 id="injection-title" className="text-lg font-black text-white">Injection-and-recovery test</h2>
        <p className="mt-2 max-w-5xl text-sm leading-6 text-zinc-300">
          Plant a known position B minus position A effect, including zero. The generator creates coded A-B-B-A
          observations, where A and B are the two positions. The locked analysis receives only the coded observations,
          never the planted value. It averages the two B values in each block and subtracts the average of the two A values.
          Passing means the planted value lies inside the stated interval. This validates analysis behaviour on synthetic
          data only; it does not validate the physical hypothesis.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <NumberField label="Planted effect, parts per billion (ppb)" value={injectedPpb} step={1} onChange={setInjectedPpb} />
          <NumberField label="A-B-B-A blocks" value={blocks} min={2} onChange={setBlocks} />
          <NumberField label="Observation noise, parts per billion (ppb)" value={noisePpb} min={0} onChange={setNoisePpb} />
          <NumberField label="Linear drift per observation, parts per billion (ppb)" value={driftPpb} step={0.1} onChange={setDriftPpb} />
          <NumberField label="Deterministic seed" value={seed} onChange={setSeed} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded border border-cyan-500 bg-cyan-950 px-4 py-2 text-sm font-bold text-cyan-100"
            onClick={() => setResult(runInjectionRecovery({
              injectedPpb,
              blocks,
              observationNoisePpb: noisePpb,
              driftPpbPerObservation: driftPpb,
              seed,
            }))}
          >
            Run blinded recovery
          </button>
          <button
            type="button"
            className="rounded border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-bold text-zinc-200"
            onClick={() => { setInjectedPpb(0); setResult(null); }}
          >
            Set planted effect to zero
          </button>
        </div>
        {result && (
          <div className={`mt-4 rounded border p-4 ${result.pass ? 'border-emerald-600 bg-emerald-950/30' : 'border-red-600 bg-red-950/30'}`} role="status">
            <p className="font-black">{result.pass ? 'PASS' : 'FAIL'} — synthetic analysis test only</p>
            <dl className="mt-3 grid gap-3 font-mono text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div><dt className="text-zinc-400">Planted</dt><dd>{fmt(result.injectedPpb)} parts per billion (ppb)</dd></div>
              <div><dt className="text-zinc-400">Recovered</dt><dd>{fmt(result.recoveredPpb)} parts per billion (ppb)</dd></div>
              <div><dt className="text-zinc-400">Standard uncertainty</dt><dd>{fmt(result.standardUncertaintyPpb)} parts per billion (ppb)</dd></div>
              <div><dt className="text-zinc-400">Expanded interval half-width</dt><dd>{fmt(result.expandedUncertaintyPpb)} parts per billion (ppb)</dd></div>
              <div><dt className="text-zinc-400">Interval</dt><dd>{fmt(result.confidenceLowPpb)} to {fmt(result.confidenceHighPpb)} parts per billion (ppb)</dd></div>
              <div><dt className="text-zinc-400">Recovery error</dt><dd>{fmt(result.errorPpb)} parts per billion (ppb)</dd></div>
              <div><dt className="text-zinc-400">Blocks analysed</dt><dd>{result.blocks}</dd></div>
              <div><dt className="text-zinc-400">Coded observations</dt><dd>{result.observations.length}</dd></div>
            </dl>
            <p className="mt-3 text-sm">{result.verdict}</p>
          </div>
        )}
      </section>

      <section className="rounded border border-zinc-800 bg-zinc-950 p-4" aria-labelledby="sensitivity-title">
        <h2 id="sensitivity-title" className="text-lg font-black text-white">Confound and sensitivity gate</h2>
        <p className="mt-2 max-w-5xl text-sm leading-6 text-zinc-300">
          Enter standard uncertainties for one A-B-B-A block contrast. The defaults below are demonstration-invented,
          not measured confound levels. The gate combines them by root-sum-square, which assumes independence.
          Correlated confounds can produce a worse floor and must be modelled explicitly before any confirmatory claim.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <NumberField label="Temperature, parts per billion (ppb)" value={confounds.temperaturePpb} min={0} onChange={setConfound('temperaturePpb')} />
          <NumberField label="Mount, parts per billion (ppb)" value={confounds.mountPpb} min={0} onChange={setConfound('mountPpb')} />
          <NumberField label="Vibration, parts per billion (ppb)" value={confounds.vibrationPpb} min={0} onChange={setConfound('vibrationPpb')} />
          <NumberField label="Magnetism, parts per billion (ppb)" value={confounds.magnetismPpb} min={0} onChange={setConfound('magnetismPpb')} />
          <NumberField label="Drive heating, parts per billion (ppb)" value={confounds.driveHeatingPpb} min={0} onChange={setConfound('driveHeatingPpb')} />
          <NumberField label="Handling, parts per billion (ppb)" value={confounds.handlingPpb} min={0} onChange={setConfound('handlingPpb')} />
          <NumberField label="Clock error, parts per billion (ppb)" value={confounds.clockErrorPpb} min={0} onChange={setConfound('clockErrorPpb')} />
          <NumberField label="A-B-B-A blocks" value={confounds.blocks} min={1} onChange={setConfound('blocks')} />
        </div>
        <dl className="mt-4 grid gap-3 font-mono text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded border border-zinc-800 p-3"><dt className="text-zinc-400">Combined noise floor per block</dt><dd className="mt-1 text-lg">{fmt(sensitivity.combinedPerBlockPpb)} parts per billion (ppb)</dd></div>
          <div className="rounded border border-zinc-800 p-3"><dt className="text-zinc-400">Standard uncertainty of mean</dt><dd className="mt-1 text-lg">{fmt(sensitivity.standardUncertaintyPpb)} parts per billion (ppb)</dd></div>
          <div className="rounded border border-zinc-800 p-3"><dt className="text-zinc-400">Expanded uncertainty, coverage factor 2</dt><dd className="mt-1 text-lg">{fmt(sensitivity.expandedUncertaintyPpb)} parts per billion (ppb)</dd></div>
          <div className="rounded border border-amber-700 p-3"><dt className="text-zinc-400">Minimum detectable effect</dt><dd className="mt-1 text-lg text-amber-200">{fmt(sensitivity.minimumDetectableEffectPpb)} parts per billion (ppb)</dd></div>
        </dl>
        <p className="mt-3 rounded border border-amber-700 bg-amber-950/30 p-3 text-sm font-semibold text-amber-100">
          {sensitivity.nonDetectableRange} A result inside that range is inconclusive about smaller effects; it is not proof that the effect is exactly zero.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-xs">
            <thead><tr className="border-b border-zinc-800 text-zinc-400"><th className="p-2">Confound</th><th className="p-2">Standard uncertainty</th><th className="p-2">Share of variance</th></tr></thead>
            <tbody>
              {sensitivity.contributions.map(row => (
                <tr key={row.name} className="border-b border-zinc-900">
                  <td className="p-2 font-semibold">{row.name}</td>
                  <td className="p-2 font-mono">{fmt(row.ppb)} parts per billion (ppb)</td>
                  <td className="p-2 font-mono">{fmt(row.varianceSharePercent, 1)} percent</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded border border-zinc-800 bg-zinc-950 p-4" aria-labelledby="assumptions-title">
        <h2 id="assumptions-title" className="text-lg font-black text-white">Assumptions ledger</h2>
        <p className="mt-2 max-w-5xl text-sm leading-6 text-zinc-300">
          Inventoried from the simulator code. Status means: measured, calculated, assumed, or demo-invented.
          No row is a physical measurement from S.P.H.E.R.E. (Spatial Positioning Harmonic Empirical Resonance Experiment)
          apparatus, because no such apparatus has been built. Unknown sources stay unknown.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-[1100px] text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-700 text-zinc-400">
                <th className="p-2">Item</th><th className="p-2">Value</th><th className="p-2">Unit</th>
                <th className="p-2">Status</th><th className="p-2">Source</th>
                <th className="p-2">Uncertainty</th><th className="p-2">Limitation</th>
              </tr>
            </thead>
            <tbody>
              {ASSUMPTIONS.map(row => (
                <tr key={row.item} className="border-b border-zinc-900 align-top">
                  <td className="p-2 font-semibold text-zinc-100">{row.item}</td>
                  <td className="p-2 font-mono">{row.value}</td>
                  <td className="p-2">{row.unit}</td>
                  <td className="p-2"><span className="rounded border border-zinc-700 px-2 py-1 font-mono">{row.status}</span></td>
                  <td className="p-2 text-zinc-300">{row.source}</td>
                  <td className="p-2 text-zinc-300">{row.uncertainty}</td>
                  <td className="p-2 text-zinc-300">{row.limitation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
