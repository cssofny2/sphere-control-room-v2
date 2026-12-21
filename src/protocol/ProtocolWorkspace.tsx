import { useMemo, useState } from 'react';
import {
  LOC1_FIELDS,
  LOC1_SCHEMA_ID,
  LOC1_SCHEMA_VERSION,
  WHITEPAPER_DATE,
  WHITEPAPER_DOI,
  WHITEPAPER_EXPORT_FIELDS,
  WHITEPAPER_SCHEMA_ID,
  WHITEPAPER_SCHEMA_VERSION,
  WHITEPAPER_URL,
  WHITEPAPER_VERSION,
} from './loc1';
import { simulatePositionRun, type PositionScenario, type PositionSimulationRun } from './positionSimulation';
import { FROZEN_ITEMS, PLANNED_SIMULATOR_DEFAULTS, QUALIFICATION_GATED_ITEMS } from '../simulation/twinPlatform';

type Props = {
  state: any;
  dispatch: (action: any) => void;
  records: any[];
  onExportJson: () => void;
  onExportManifest: () => void;
  onExportWhitepaperJson?: () => void;
  onExportWhitepaperCsv?: () => void;
};
type Tab = 'overview' | 'position' | 'metrology' | 'controls' | 'custody' | 'roadmap';
type PositionModuleMode = PositionScenario | 'historical_claim_reconstruction';

const card = 'rounded-lg border border-zinc-800 bg-zinc-950 p-4';
const label = 'block text-[10px] font-bold uppercase tracking-widest text-zinc-500';
const input = 'mt-1 w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100';

function Metric({ name, value, unit = '' }: { name: string; value: string; unit?: string }) {
  return <div className="rounded border border-zinc-800 bg-black/30 p-2"><div className="text-[10px] text-zinc-500">{name}</div><div className="mt-1 font-mono text-sm text-sky-200">{value}<span className="ml-1 text-[10px] text-zinc-500">{unit}</span></div></div>;
}

function Field({ title, value, onChange, step = 'any', min, max, disabled = false }: { title: string; value: number; onChange: (value: number) => void; step?: string; min?: number; max?: number; disabled?: boolean }) {
  return <label className="text-[11px] text-zinc-400">{title}<input className={input} type="number" step={step} min={min} max={max} disabled={disabled} value={value} onChange={event => onChange(Number(event.target.value))} /></label>;
}

function HeatMap({ title, values }: { title: string; values: number[][] }) {
  return <div><div className="mb-1 text-[10px] font-bold text-zinc-300">{title}</div><svg viewBox="0 0 160 160" role="img" aria-label={title} className="w-full max-w-[190px] rounded bg-black p-1">{values.flatMap((row, y) => row.map((value, x) => <rect key={`${x}-${y}`} x={x * 19} y={y * 19} width="17" height="17" rx="2" fill={`hsl(${210 - Math.max(0, Math.min(1, value)) * 210} 75% 48%)`}><title>{value.toFixed(3)}</title></rect>))}</svg></div>;
}

export default function ProtocolWorkspace({
  state,
  dispatch,
  records,
  onExportJson,
  onExportManifest,
  onExportWhitepaperJson,
  onExportWhitepaperCsv,
}: Props) {
  const [tab, setTab] = useState<Tab>('overview');
  const [uThermal, setUThermal] = useState(0.001);
  const [uClock, setUClock] = useState(0.2);
  const [uBaseline, setUBaseline] = useState(0.4);
  const [correlation, setCorrelation] = useState(0);
  const [gradient, setGradient] = useState(0.02);
  const [placementMinutes, setPlacementMinutes] = useState(30);
  const [delta, setDelta] = useState(5);
  const [contrast, setContrast] = useState(1.2);
  const [placementSe, setPlacementSe] = useState(1.2);
  const [sampleRate, setSampleRate] = useState<number>(PLANNED_SIMULATOR_DEFAULTS.daqSampleRateSps); // planned DAQ default 250 kS/s (simulated)
  const [drive, setDrive] = useState(0.4);
  const [rotation90, setRotation90] = useState(false);
  const [rotation180, setRotation180] = useState(false);
  const [sham, setSham] = useState(false);
  const [dummySwap, setDummySwap] = useState(false);
  const [replaceTrials, setReplaceTrials] = useState(false);
  const [fixtureBackground, setFixtureBackground] = useState(false);
  const [sequenceHash, setSequenceHash] = useState('');
  const [sequence, setSequence] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [custodyError, setCustodyError] = useState('');
  const [tranche, setTranche] = useState(105000);
  const [quoteAmount, setQuoteAmount] = useState(1000);
  const [signoffs, setSignoffs] = useState<Record<string, boolean>>({});
  const [reviewerVotes, setReviewerVotes] = useState(0);
  const [strict, setStrict] = useState(!!state.protocol?.osfStrict);
  const [positionMode, setPositionMode] = useState<PositionModuleMode>('null');
  const [hypothesisShiftPpm, setHypothesisShiftPpm] = useState(1);
  const [temperatureDifferenceK, setTemperatureDifferenceK] = useState(0.02);
  const [positionSeed, setPositionSeed] = useState(104729);
  const [positionReplicates, setPositionReplicates] = useState(5);
  const [positionRun, setPositionRun] = useState<PositionSimulationRun | null>(null);
  const [positionError, setPositionError] = useState('');

  const f0 = Number(state.vna.center) || 21000;
  const uc = Math.sqrt((4.2 * uThermal) ** 2 + (f0 * uClock / 1e9) ** 2 + uBaseline ** 2 + 2 * correlation * 4.2 * uThermal * uBaseline); // 4.2 Hz/K magnitude = 200 ppm/K at ~21 kHz
  const powerPass = delta >= 3.3 * placementSe;
  const tostLo = contrast - 1.96 * placementSe;
  const tostHi = contrast + 1.96 * placementSe;
  const equivalent = tostLo > -delta && tostHi < delta;
  const aliasedFrequency = Math.abs(((21000 + sampleRate / 2) % sampleRate) - sampleRate / 2); // ~21 kHz estimate
  const thermalDelta = -4.2 * (Number(state.chamber.temperature) - 20); // -200 ppm/K at ~21 kHz, planning coefficient
  const mac = useMemo(() => Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
    const r = Math.hypot(x - 3.5, y - 3.5);
    return Math.max(0, Math.min(1, 0.15 + 0.78 * Math.exp(-((r - 2.2) ** 2) / 2.4)));
  })), []);
  const ldvMac = useMemo(
    () => mac.map((row, y) => row.map((value, x) => Math.max(0, Math.min(1, value + 0.06 * Math.sin(x * 2.2 + y * 1.3))))),
    [mac]
  );
  const milestones: [string, string, string][] = [
    ['M0', 'Protocol & artifact design', 'Mode selection, drawings, preliminary uncertainty model; independent metrology & statistical review'],
    ['M1', 'Artifact qualification', 'Test, reference, spare & dummy spheres; measured geometry, mode shapes, thermal coefficients & placement repeatability'],
    ['M2', 'Diagnostic integration', 'Optical LDV, VNA, oscilloscope & 10 MHz reference distribution; verified calibration, signal integrity & data capture'],
    ['M3', 'Environmental qualification', 'Enclosure, shielding, isolation & sensors; measured stability compatible with effect threshold'],
    ['M4', 'Blinded pilot', 'Frozen protocol & coded dataset; prespecified analysis completed and deviations disclosed'],
    ['M5', 'Independent replication', 'External replication dataset; independent execution and public comparison'],
  ];
  const artifacts = [
    ['T-01', 'Test', '99.999% Cu (proposed)', '101.6 mm OD (4 in), 1.5875 mm wall', 'Batch A'],
    ['R-01', 'Stationary reference', '99.999% Cu (proposed)', '101.6 mm OD (4 in), 1.5875 mm wall', 'Batch A'],
    ['S-01', 'Spare', '99.999% Cu (proposed)', '101.6 mm OD (4 in), 1.5875 mm wall', 'Batch A'],
    ['D-01', 'Dummy (null / fixture check)', '99.999% Cu (proposed)', '101.6 mm OD (4 in), 1.5875 mm wall', 'Batch-matched'],
  ];

  const enableStrict = (enabled: boolean) => {
    setStrict(enabled);
    dispatch({ type: 'PATCH', domain: 'protocol', patch: { osfStrict: enabled, alpha: 0.05, separationM: 0.4 } });
  };
  const makeSequence = async () => {
    setCustodyError('');
    try {
      if (!globalThis.crypto?.subtle) throw new Error('Web Crypto is unavailable; no custody key was created.');
      const order = Array.from({ length: 12 }, (_, i) => (i % 2 ? 'B' : 'A')).sort(() => Math.random() - 0.5).join('');
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(order));
      const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
      setSequence(order);
      setSequenceHash(hash);
      setRevealed(false);
    } catch (error) {
      setCustodyError(error instanceof Error ? error.message : 'Could not create the simulated custody key.');
    }
  };
  const unlockSequence = async () => {
    setCustodyError('');
    try {
      if (!sequence || !sequenceHash || !globalThis.crypto?.subtle) throw new Error('Create a placement sequence before unblinding.');
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sequence));
      const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
      if (hash !== sequenceHash) throw new Error('Sequence hash mismatch; the blinded sequence remains locked.');
      setRevealed(true);
    } catch (error) {
      setCustodyError(error instanceof Error ? error.message : 'Could not verify the custody key.');
    }
  };
  const tabs: [Tab, string][] = [['overview', 'Overview'], ['position', 'A/B simulation'], ['metrology', 'Metrology'], ['controls', 'Controls'], ['custody', 'Integrity & custody'], ['roadmap', 'Governance & roadmap']];

  const runPositionSimulation = () => {
    if (positionMode === 'historical_claim_reconstruction') return;
    setPositionError('');
    try {
      setPositionRun(simulatePositionRun({
        mode: positionMode,
        seed: positionSeed,
        replicatesPerPosition: positionReplicates,
        nominalTestFrequencyHz: 21000,
        nominalReferenceFrequencyHz: 21000,
        fitNoiseStdHz: 0.02,
        sharedClockNoiseStdPpb: 10,
        hypothesisShiftPpm,
        temperatureDifferenceK: positionMode === 'artifact_challenge' ? temperatureDifferenceK : 0,
        thermalCoefficientPpmPerK: -100,
        maxTemperatureDifferenceK: 0.01,
        clockLocked: Boolean(state.clock?.locked),
        clockHoldover: Boolean(state.clock?.holdover),
      }));
    } catch (error) {
      setPositionRun(null);
      setPositionError(error instanceof Error ? error.message : 'Could not generate the synthetic A/B run.');
    }
  };

  const downloadPositionRun = () => {
    if (!positionRun) return;
    const payload = {
      watermark: 'SYNTHETIC EDUCATIONAL DATA — NOT EXPERIMENTAL EVIDENCE',
      whitepaperReference: { version: WHITEPAPER_VERSION, date: WHITEPAPER_DATE, doi: WHITEPAPER_DOI, url: WHITEPAPER_URL },
      protocolStatus: 'proposal stage; no experimental measurements collected',
      geometry: {
        coordinateFrame: 'chamber-local; coordinates identify sphere centers',
        positionA_m: [-0.2, 0, 0.15],
        positionB_m: [0.2, 0, 0.15],
        separation_m: 0.4,
        referencePosition_m: [0, 0.2, 0.15],
        geometryStatus: 'proposed educational coordinates; 0.40 m center-to-center A/B spacing from Whitepaper v2.3.1 Section 5.3',
      },
      assumptions: {
        nominalFrequencyHz: 21000,
        fitNoiseStdHz: 0.02,
        thermalCoefficientPpmPerK: -100,
        thermalCoefficientStatus: 'illustrative order-of-magnitude (-2e-4 K^-1, ~-4.2 Hz/K at ~21 kHz); must be measured per artifact',
        replicatesAreIndependentBlocks: false,
      },
      configuration: positionRun.configuration,
      run: positionRun,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `sphere-position-ab-synthetic-seed-${positionRun.seed}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <header className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-zinc-100">LOC-1A Protocol Workspace</h1>
            <p className="mt-1 max-w-4xl text-xs leading-relaxed text-zinc-400">
              Aligned with Project S.P.H.E.R.E. <a href={WHITEPAPER_URL} target="_blank" rel="noreferrer" className="text-sky-300 underline hover:text-sky-200">Whitepaper v{WHITEPAPER_VERSION}</a> ({WHITEPAPER_DATE} · Zenodo DOI <code className="text-zinc-300">{WHITEPAPER_DOI}</code>) and the LOC-1A staged amendment framework (OSF project 5b6mj; preregistration pd3st public visibility unverified; LOC-1A not yet filed). Project status: proposal stage with no experimental measurements collected. All simulator outputs below are synthetic planning and training models, not experimental evidence.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-amber-500/60 bg-amber-950 px-3 py-1.5 text-xs font-black tracking-widest text-amber-200">SYNTHETIC · WP v{WHITEPAPER_VERSION}</span>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_UI', patch: { active: 'overdrive' } })}
              className="rounded border border-cyan-500/60 bg-cyan-950/50 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-900/60"
            >
              Open Resonance Overdrive Lab →
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Protocol workspace modules">
          {tabs.map(([id, name]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded border px-3 py-1.5 text-xs ${tab === id ? 'border-sky-400 bg-sky-500/15 text-sky-200' : 'border-zinc-700 text-zinc-400'}`}>{name}</button>)}
        </div>
      </header>

      {tab === 'overview' && <>
        <div className="grid gap-3 md:grid-cols-4">
          <Metric name="Study status" value="PROPOSAL · SIMULATED" />
          <Metric name="Frozen geometry" value="101.6" unit="mm OD (4 in) · 1.5875 mm wall" />
          <Metric name="A ↔ B pilot spacing (planned/simulated)" value={Number(state.protocol?.separationM ?? PLANNED_SIMULATOR_DEFAULTS.abSeparationM).toFixed(3)} unit="m center-to-center · options 0.2 / 0.4 / 0.8 m" />
          <Metric name="Confirmatory design" value="80" unit="placements (10×8, α=0.01)" />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <section className={card}>
            <h2 className="text-sm font-bold">Twin synchronized platforms — concept correction (2026-12-19)</h2>
            <p className="mt-1 text-[11px] text-zinc-500">Not a table: two identical setups (sphere, hardware, enclosure), each fully enclosed, double Faraday-layered, extremely-high-vacuum and thermally stable, on seismic/vibration damping, with precise servo positioning anywhere programmed. Synchronized exact-time measurements in a logical sequence address moment-to-moment Earth-motion position change. Simulated/planned only, pre-results, $0 raised, no instrument connected. A/B pilot default is 0.40 m with 0.2 / 0.8 m pilot options (planned/simulated); adopting this concept for a real run requires a protocol amendment first. Budget: the twin design is written in as the design; it is not constrained by the earlier $10k readiness / $50k staged frame ($0 raised). Re-costing happens after design freeze, and staged funding will be revised accordingly.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Metric name="Vacuum target ×2 (planned)" value="1×10⁻⁷" unit="mbar · simulated, not measured" />
              <Metric name="Drive (planned)" value="Electrostatic" unit="simulated" />
              <Metric name="Piezo servo (planned)" value="≤1" unit="µm repeatability target · qualification-gated" />
              <Metric name="DAQ (planned)" value="250" unit="kS/s · common clock, GPSDO-disciplined" />
              <Metric name="Sequence (planned)" value="ABBA" unit="synchronized exact-time · simulated" />
              <Metric name="Thermal gradient" value="HALT" unit="on limit · limit unset, qualification-gated" />
              <Metric name="SESOI δ" value="UNSET" unit="gated · no confirmatory claim until set" />
              <Metric name="Budget" value="RE-COST" unit="after design freeze · $0 raised" />
            </div>
            <label className="mt-3 block text-[11px] text-zinc-400">A/B pilot separation (planned/simulated; default 0.40 m)
              <select className={input} aria-label="A/B pilot separation in metres" value={Number(state.protocol?.separationM ?? PLANNED_SIMULATOR_DEFAULTS.abSeparationM)} onChange={event => dispatch({ type: 'PATCH', domain: 'protocol', patch: { separationM: Number(event.target.value) } })}>
                {PLANNED_SIMULATOR_DEFAULTS.abPilotOptionsM.map(option => <option key={option} value={option}>{option.toFixed(2)} m{option === PLANNED_SIMULATOR_DEFAULTS.abSeparationM ? ' (pilot default)' : ''}</option>)}
              </select>
            </label>
            <p className="mt-2 text-[10px] leading-relaxed text-zinc-500"><strong className="text-sky-200">Frozen:</strong> {FROZEN_ITEMS.join('; ')}. <strong className="text-amber-200">Qualification-gated:</strong> {QUALIFICATION_GATED_ITEMS.join('; ')}. All planned/simulated, not measured; pre-results, $0 raised, no instrument connected.</p>
            <svg viewBox="0 0 620 145" role="img" aria-label="Twin identical enclosed platforms with synchronized exact-time ABBA sequence; pilot separation selectable 0.2, 0.4 or 0.8 metres, default 0.40" className="mt-3 w-full rounded bg-black/40">
              <line x1="88" y1="76" x2="532" y2="76" stroke="#94a3b8" strokeWidth="8" />
              <line x1="112" y1="106" x2="508" y2="106" stroke="#38bdf8" strokeWidth="1.5" />
              <path d="M112 98v16M508 98v16" stroke="#38bdf8" strokeWidth="2" />
              <g fill="#c47a54" stroke="#f3b79c" strokeWidth="2"><circle cx="112" cy="68" r="8"/><circle cx="508" cy="68" r="8"/></g>
              <text x="112" y="38" fill="#e2e8f0" fontSize="16" textAnchor="middle">A · T / R</text>
              <text x="508" y="38" fill="#e2e8f0" fontSize="16" textAnchor="middle">B · T / R</text>
              <text x="310" y="100" fill="#7dd3fc" fontSize="14" textAnchor="middle">{Number(state.protocol?.separationM ?? PLANNED_SIMULATOR_DEFAULTS.abSeparationM).toFixed(3)} m (planned)</text>
            </svg>
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">Thermal vacuum &amp; environmental targets (Section 2.6)</h2>
            <p className="mt-1 text-[11px] text-zinc-500">Target thermal stability: ±0.001 K (±1 mK, ~0.0021 Hz at ~21 kHz). Shielding objective: &gt;100 dB design target (must be measured across seams, windows, and feedthroughs). Vacuum pressure is a protocol parameter selected after safety and excitation qualification.</p>
            <div className="mt-3 grid grid-cols-2 gap-2"><Metric name="Thermal target" value="±0.001" unit="K (±1 mK)" /><Metric name="Live simulator temperature" value={Number(state.chamber.temperature).toFixed(3)} unit="°C" /></div>
            <p className="mt-3 rounded border border-amber-800/60 bg-amber-950/30 p-2 text-[10px] text-amber-200">Optical LDV measures mechanical motion; VNA measures electromagnetic response of the sphere–probe–fixture system. Agreement between channels must be demonstrated rather than presumed (Section 2.3).</p>
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">Shared 10 MHz reference &amp; holdover monitor (Section 2.5)</h2>
            <p className="mt-1 text-[10px] text-zinc-500">SRS FS725 Rubidium standard (&lt;6 min to lock, &lt;7 min to 1×10⁻⁹). Sharing 10 MHz does not by itself synchronize acquisition timestamps; loss of external 1 PPS disciplining raises an explicit holdover flag.</p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Metric name="Reference" value="10" unit="MHz" />
              <Metric name="Lock" value={state.clock.locked ? 'LOCKED' : 'UNLOCKED'} />
              <Metric name="External 1 PPS" value={state.clock.holdover ? 'LOST' : state.clock.externalRef === false ? 'FREE-RUN' : 'DISCIPLINED'} />
              <Metric name="Holdover flag" value={state.clock.holdover ? 'ACTIVE' : 'OFF'} />
              <Metric name="Lock age" value={Number(state.clock.timeSinceLock || 0).toFixed(1)} unit="s" />
              <Metric name="Oscilloscope sync" value={state.scope.power && state.clock.locked ? 'SYNC' : 'UNSYNC'} />
              <Metric name="VNA sync" value={state.vna.power && state.clock.locked ? 'SYNC' : 'UNSYNC'} />
              <Metric name="Channel agreement" value={state.clock.locked && !state.clock.holdover ? 'MODELED' : 'DEGRADED'} />
            </div>
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">Measurand &amp; thin-shell estimate (Section 2.1)</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Primary measurand is the differential ratio r(t) = f_T(t) / f_R(t), with location contrast Δ_ppb = 10⁹(r̄_A − r̄_B). Actual baseline ratio is retained rather than assuming exact equality.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Metric name="Copper properties" value="E=130 GPa" unit="ρ=8960 kg/m³, ν=0.34" />
              <Metric name="Thermal coeff. est." value="-2×10⁻⁴" unit="K⁻¹ (~-4.2 Hz/K at ~21 kHz)" />
              <Metric name="Breathing-mode estimate" value="~21" unit="kHz (modal survey pending)" />
              <Metric name="Records in ledger" value={String(records.length)} />
            </div>
          </section>
        </div>
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-sm font-bold">Artifact provenance ledger · illustrative (Section 2.1)</h2><p className="mt-1 text-[10px] text-zinc-500">Four high-purity spheres (test, stationary reference, spare, dummy), frozen geometry 101.6 mm (4 in) OD, 1.5875 mm (1/16 in) wall, thin hollow copper. Procurement must separately document chemical purity, oxygen content, fabrication process, wall thickness, surface treatment, and residual stress.</p></div>
            <label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={strict} onChange={event => enableStrict(event.target.checked)} /> LOC-1A staged constraints (OSF pd3st public visibility unverified) (simulation)</label>
          </div>
          <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs"><thead className="text-zinc-500"><tr>{['ID', 'Role', 'Purity', 'Geometry est.', 'Batch'].map(item => <th key={item} className="border-b border-zinc-800 p-2">{item}</th>)}</tr></thead><tbody>{artifacts.map(row => <tr key={row[0]}>{row.map((cell, index) => <td key={index} className="border-b border-zinc-900 p-2 font-mono text-zinc-300">{cell}</td>)}</tr>)}</tbody></table></div>
        </section>
        <section className={card}>
          <h2 className="text-sm font-bold">Whitepaper v{WHITEPAPER_VERSION} minimum export schema (Section 3.4 · {WHITEPAPER_EXPORT_FIELDS.length} fields)</h2>
          <p className="mt-1 text-xs text-zinc-400">{WHITEPAPER_SCHEMA_ID} v{WHITEPAPER_SCHEMA_VERSION}: required tabular/metadata fields for CSV and JSON exchange. Unknown physical quantities remain empty rather than fabricated; tabular exports supplement, not replace, native waveforms and complex S₁₁ records.</p>
          <div className="mt-3 flex flex-wrap gap-1">{WHITEPAPER_EXPORT_FIELDS.map(field => <code key={field} className="rounded bg-zinc-900 px-1.5 py-1 text-[9px] text-emerald-200">{field}</code>)}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {onExportWhitepaperJson && <button onClick={onExportWhitepaperJson} className="rounded border border-emerald-500/60 bg-emerald-950/40 px-3 py-2 text-xs font-bold text-emerald-200">Download Whitepaper v2.3.1 JSON</button>}
            {onExportWhitepaperCsv && <button onClick={onExportWhitepaperCsv} className="rounded border border-emerald-500/60 px-3 py-2 text-xs font-bold text-emerald-200">Download Whitepaper v2.3.1 CSV</button>}
            <button onClick={onExportJson} className="rounded border border-sky-500/50 px-3 py-2 text-xs font-bold text-sky-200">Download legacy LOC-1 JSON ({LOC1_FIELDS.length} fields)</button>
          </div>
          <p className="mt-2 text-[10px] text-zinc-500">Legacy compatibility schema ({LOC1_SCHEMA_ID} v{LOC1_SCHEMA_VERSION}) remains available for existing reproducibility bundles.</p>
        </section>
      </>}

      {tab === 'position' && <>
        <section className={card}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold">Position A/B resonance simulator</h2>
              <p className="mt-1 max-w-4xl text-[11px] leading-relaxed text-zinc-400">This is an isolated, deterministic teaching model—not a physical test or an approved LOC-1 configuration. The default has no intrinsic location effect. Draft geometry and noise values are illustrative; only the 0.400 m separation is stated in the accessible proposal. Runs stay out of the main experiment ledger.</p>
            </div>
            <span className="rounded border border-amber-500/60 bg-amber-950 px-3 py-1.5 text-[10px] font-black tracking-widest text-amber-200">SYNTHETIC · DRAFT PROFILE</span>
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <section className="rounded border border-zinc-800 bg-black/20 p-3">
              <h3 className="text-xs font-bold text-zinc-200">Proposed center coordinates</h3>
              <p className="mt-1 text-[10px] text-zinc-500">Chamber-local XYZ in meters · same test artifact and moving carrier · reference remains fixed.</p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="text-zinc-500"><tr>{['Point', 'X (m)', 'Y (m)', 'Z (m)', 'Role'].map(item => <th key={item} className="border-b border-zinc-800 p-2">{item}</th>)}</tr></thead>
                  <tbody>
                    <tr>{['A', '−0.200', '0.000', '0.150', 'test sphere'].map((item, index) => <td key={index} className="border-b border-zinc-900 p-2 font-mono text-zinc-300">{item}</td>)}</tr>
                    <tr>{['B', '+0.200', '0.000', '0.150', 'same test sphere'].map((item, index) => <td key={index} className="border-b border-zinc-900 p-2 font-mono text-zinc-300">{item}</td>)}</tr>
                    <tr>{['R', '0.000', '+0.200', '0.150', 'fixed reference*'].map((item, index) => <td key={index} className="p-2 font-mono text-zinc-300">{item}</td>)}</tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[10px] text-zinc-500">A/B center-to-center separation: <strong className="text-sky-200">0.400 m</strong>. *Reference coordinates and all XYZ coordinates are draft choices, not registered settings.</p>
            </section>
            <section className="rounded border border-zinc-800 bg-black/20 p-3">
              <h3 className="text-xs font-bold text-zinc-200">Scenario</h3>
              <label className="mt-2 block text-[11px] text-zinc-400">Training mode
                <select className={input} value={positionMode} onChange={event => {
                  setPositionMode(event.target.value as PositionModuleMode);
                  setPositionRun(null);
                  setPositionError('');
                }}>
                  <option value="null">Null baseline · no injected location effect</option>
                  <option value="artifact_challenge">Artifact challenge · thermal gradient</option>
                  <option value="hypothetical_injection">Hypothetical location-effect injection</option>
                  <option value="historical_claim_reconstruction">Historical replay claim · sequence only</option>
                </select>
              </label>
              {positionMode === 'hypothetical_injection' && <Field title="Injected B shift (ppm; synthetic only)" value={hypothesisShiftPpm} min={-100} max={100} step="0.1" onChange={value => { if (!Number.isFinite(value)) return; setHypothesisShiftPpm(Math.max(-100, Math.min(100, value))); setPositionRun(null); }} />}
              {positionMode === 'artifact_challenge' && <Field title="B minus A temperature (K; illustrative)" value={temperatureDifferenceK} min={-1} max={1} step="0.001" onChange={value => { if (!Number.isFinite(value)) return; setTemperatureDifferenceK(Math.max(-1, Math.min(1, value))); setPositionRun(null); }} />}
              {positionMode !== 'historical_claim_reconstruction' && <div className="mt-2 grid grid-cols-2 gap-3">
                <Field title="Seed" value={positionSeed} min={0} max={4294967295} step="1" onChange={value => { if (!Number.isFinite(value)) return; setPositionSeed(Math.floor(Math.max(0, Math.min(4294967295, value)))); setPositionRun(null); }} />
                <Field title="Repeats per position" value={positionReplicates} min={1} max={20} step="1" onChange={value => { if (!Number.isFinite(value)) return; setPositionReplicates(Math.max(1, Math.min(20, Math.floor(value)))); setPositionRun(null); }} />
              </div>}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Metric name="Nominal resonance" value="21,000" unit="Hz · synthetic" />
                <Metric name="Fit noise" value="0.020" unit="Hz SD · illustrative" />
                <Metric name="Thermal gate" value="0.010" unit="K · draft" />
                <Metric name="Clock state" value={state.clock?.locked ? 'LOCKED' : 'UNLOCKED'} />
              </div>
              {positionMode === 'null' && <p className="mt-3 rounded border border-sky-900 bg-sky-950/30 p-2 text-[10px] text-sky-200">Intrinsic A/B shift is zero by default; random fit noise may still produce a nonzero observed contrast.</p>}
              {positionMode === 'hypothetical_injection' && <p className="mt-3 rounded border border-amber-900 bg-amber-950/30 p-2 text-[10px] text-amber-200">A user-selected synthetic effect is not a prediction or an experimental finding.</p>}
              {positionMode === 'artifact_challenge' && <p className="mt-3 rounded border border-amber-900 bg-amber-950/30 p-2 text-[10px] text-amber-200">Illustrative coefficient: −200 ppm/K. The configured B–A temperature difference is checked against the draft 0.010 K gate; flagged data are retained.</p>}
                  {positionError && <p role="alert" className="mt-3 text-xs text-rose-300">{positionError}</p>}
            </section>
          </div>
          {positionMode === 'historical_claim_reconstruction' ? <section className="mt-4 rounded border border-amber-900/70 bg-amber-950/20 p-3">
            <h3 className="text-xs font-bold text-amber-200">Historical claim reconstruction · not a motion simulation</h3>
            <p className="mt-1 text-[10px] text-zinc-400">The attributed account describes measuring at A, measuring at B, returning the sphere to A, then replaying the B vibration and claiming motion toward B. This module does not generate a replay signal or sphere motion; the claim is not verified experimental evidence.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-mono text-zinc-300">{['Measure A', 'Measure B', 'Return to A', 'Replay B (claim)', 'Reported motion (unverified)'].map((step, index) => <span key={step} className="rounded border border-zinc-700 px-2 py-1">{index > 0 && <span className="mr-2 text-zinc-600">→</span>}{step}</span>)}</div>
          </section> : <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={runPositionSimulation} className="rounded border border-sky-500/60 bg-sky-950/50 px-3 py-2 text-xs font-bold text-sky-200">Generate synthetic A/B observations</button>
            <button onClick={downloadPositionRun} disabled={!positionRun} className="rounded border border-zinc-700 px-3 py-2 text-xs font-bold text-zinc-300 disabled:cursor-not-allowed disabled:opacity-40">Download synthetic JSON</button>
          </div>}
        </section>
        {positionRun && <section className={card}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-sm font-bold">Synthetic run · seed {positionRun.seed}</h2><p className="mt-1 text-[10px] text-zinc-500">Per-visit repeats are not independent placement blocks. This summary is descriptive only; it is not an inferential test.</p></div>
            <span className={`rounded border px-2 py-1 text-[10px] font-bold ${positionRun.qualityFlags.length ? 'border-amber-700 text-amber-200' : 'border-emerald-800 text-emerald-200'}`}>{positionRun.qualityFlags.length ? 'FLAGGED · RETAINED' : 'QUALITY GATES PASS · SIMULATED'}</span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            <Metric name="Mean normalized ratio at A" value={positionRun.meanRatioPpm.A.toFixed(4)} unit="ppm" />
            <Metric name="Mean normalized ratio at B" value={positionRun.meanRatioPpm.B.toFixed(4)} unit="ppm" />
            <Metric name="Observed Δ B−A" value={positionRun.contrastPpm.toFixed(4)} unit="ppm · synthetic" />
            <Metric name="LOC-1A λ_ppb log(B/A)" value={positionRun.contrastPpb.toFixed(2)} unit="ppb · 10⁹ ln(r̄_B/r̄_A) · ABBA blocks" />
          </div>
          {positionRun.qualityFlags.length > 0 && <p role="alert" className="mt-3 rounded border border-amber-800 bg-amber-950/30 p-2 text-[10px] text-amber-200">Quality flags retained: {positionRun.qualityFlags.join(', ')}. A flagged contrast is not a valid location-effect result.</p>}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-[10px]">
              <thead className="text-zinc-500"><tr>{['Position', 'Repeat', 'Test frequency (Hz)', 'Reference frequency (Hz)', 'Normalized ratio (ppm)', 'Quality flags'].map(item => <th key={item} className="border-b border-zinc-800 p-2">{item}</th>)}</tr></thead>
              <tbody>{positionRun.observations.map(item => <tr key={`${item.position}-${item.replicate}`}>
                <td className="border-b border-zinc-900 p-2 font-mono">{item.position}</td>
                <td className="border-b border-zinc-900 p-2 font-mono">{item.replicate}</td>
                <td className="border-b border-zinc-900 p-2 font-mono">{item.testFrequencyHz.toFixed(5)}</td>
                <td className="border-b border-zinc-900 p-2 font-mono">{item.referenceFrequencyHz.toFixed(5)}</td>
                <td className="border-b border-zinc-900 p-2 font-mono">{item.normalizedRatioPpm.toFixed(5)}</td>
                <td className="border-b border-zinc-900 p-2 text-amber-200">{item.qualityFlags.join(', ') || '—'}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </section>}
      </>}

      {tab === 'metrology' && <>
        <div className="grid gap-4 xl:grid-cols-2">
          <section className={card}>
            <h2 className="text-sm font-bold">GUM first-order uncertainty budget (Section 5.2)</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Linearized GUM evaluation with covariance: u_c²(y) = Σ(∂g/∂x_i)²u²(x_i) + 2Σ(∂g/∂x_i)(∂g/∂x_j)cov(x_i, x_j). Covariance matters because test and reference spheres share temperature, timebase, and environmental influences.</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field title="Thermal standard uncertainty (K · target 0.001)" value={uThermal} min={0} step="0.001" onChange={setUThermal} />
              <Field title="Clock relative uncertainty (ppb)" value={uClock} min={0} step="0.01" onChange={setUClock} />
              <Field title="Baseline / placement uncertainty (Hz equiv.)" value={uBaseline} min={0} step="0.01" onChange={setUBaseline} />
              <Field title="Thermal/baseline correlation ρ" value={correlation} min={-1} max={1} step="0.05" onChange={setCorrelation} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2"><Metric name="Combined standard uncertainty" value={Number.isFinite(uc) ? uc.toFixed(4) : 'Invalid'} unit="Hz" /><Metric name="Expanded uncertainty (k=2)" value={Number.isFinite(uc) ? (2 * uc).toFixed(4) : 'Invalid'} unit="Hz" /></div>
            <p className="mt-2 text-[10px] text-zinc-500">Full qualification (Sec. 5.2) also reports frequency-fit, thermal-correction, placement repeatability, clock/acquisition, probe/optical geometry, between-block variability, and residual autocorrelation.</p>
            {uc < 0 && <p role="alert" className="mt-2 text-xs text-rose-300">Covariance inputs produce negative variance; correct the inputs.</p>}
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">LMM covariate matrix &amp; model residuals (Section 3.2)</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Software distinguishes (1) predicted physical response, (2) measured instrument response, and (3) residual. A residual is not automatically evidence of new physics; it may indicate measurement error or unmodeled environmental effects.</p>
            <div className="mt-3 grid grid-cols-2 gap-3"><Field title="Temperature gradient (K/m)" value={gradient} min={-10} max={10} step="0.001" onChange={setGradient} /><Field title="Time since placement (min)" value={placementMinutes} min={0} step="1" onChange={setPlacementMinutes} /></div>
            <div className="mt-3 overflow-x-auto"><table className="w-full text-left font-mono text-[11px]"><thead className="text-zinc-500"><tr><th className="p-2">Covariate</th><th className="p-2">Xₚ value</th><th className="p-2">Unit</th></tr></thead><tbody>{[['Intercept', '1', '—'], ['Temp gradient', gradient.toFixed(4), 'K/m'], ['Chamber pressure', `${(Number(state.chamber.pressure || 760) * 133.322368 / 1000).toFixed(3)}`, 'kPa (simulator)'], ['Time since placement', placementMinutes.toFixed(0), 'min (30 min default)']].map(row => <tr key={row[0]}>{row.map((v, i) => <td key={i} className="border-t border-zinc-800 p-2">{v}</td>)}</tr>)}</tbody></table></div>
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">MAC matrix · simulated FEA vs LDV</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Synthetic mode-shape concordance illustration (Polytec PSV-500-3D-HV / VibroScan QTec Xtra 3D); &gt;21 kHz is a speculative selection criterion inherited from the hypothesis, not an established physical threshold (Section 1.3).</p>
            <div className="mt-3 flex flex-wrap gap-6"><HeatMap title="FEA model" values={mac} /><HeatMap title="Simulated LDV" values={ldvMac} /></div>
            <p className="mt-2 text-xs text-sky-200">Mode label: breathing-mode candidate · ~21 kHz estimate for 101.6 mm OD / 1.5875 mm wall (illustrative; modal survey with FEA + measured mode shapes pending).</p>
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">TOST / SESOI contrast chart (Section 5.3)</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Confirmatory δ is UNSET and gated — the δ value below is a hypothetical teaching input only, not a set SESOI. δ is set only after qualification/calibration demonstrates ≥90% power (Section 5.2); no confirmatory claim until then.</p>
            <div className="mt-3 grid grid-cols-2 gap-3"><Field title="Contrast Δloc (ppb)" value={contrast} step="0.1" onChange={setContrast} /><Field title="Hypothetical δ for teaching chart only — confirmatory δ unset/gated (ppb)" value={delta} min={0.1} step="0.1" disabled={strict} onChange={setDelta} /><Field title="Standard error (ppb)" value={placementSe} min={0.1} step="0.1" onChange={setPlacementSe} /></div>
            <svg viewBox="0 0 500 92" className="mt-3 w-full" role="img" aria-label={`Contrast confidence interval from ${tostLo.toFixed(2)} to ${tostHi.toFixed(2)} ppb and SESOI bounds plus or minus ${delta} ppb`}>
              <rect x="30" y="32" width="440" height="18" fill="#be123c" opacity=".22" /><rect x={Math.max(30, 250 - delta * 22)} y="32" width={Math.min(440, delta * 44)} height="18" fill="#059669" opacity=".45" />
              <line x1="250" y1="16" x2="250" y2="64" stroke="#cbd5e1" /><line x1={Math.max(30, Math.min(470, 250 + contrast * 22 - 1.96 * placementSe * 22))} y1="41" x2={Math.max(30, Math.min(470, 250 + contrast * 22 + 1.96 * placementSe * 22))} y2="41" stroke="#7dd3fc" strokeWidth="5" /><circle cx={Math.max(30, Math.min(470, 250 + contrast * 22))} cy="41" r="5" fill="#e0f2fe" />
              <text x="250" y="82" fill="#94a3b8" fontSize="10" textAnchor="middle">0 · green = equivalence zone; red = outside SESOI (axes illustrative)</text>
            </svg>
            <p className={`text-xs ${equivalent ? 'text-emerald-300' : 'text-amber-300'}`}>{equivalent ? 'Illustrative 95% interval falls within ±δ.' : 'Illustrative interval is not wholly within ±δ.'} Not an inferential test.</p>
          </section>
        </div>
      </>}

      {tab === 'controls' && <>
        <section className={card}>
          <h2 className="text-sm font-bold">Mandatory experimental controls · workflow gate (Sections 2.3, 5.1, 5.3)</h2>
          <p className="mt-1 text-[10px] text-zinc-500">Training workflow only. Records operator acknowledgements for Whitepaper v2.3.1 control prerequisites; cannot move or verify physical artifacts.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="rounded border border-zinc-800 p-3 text-xs"><input type="checkbox" checked={sham} onChange={event => setSham(event.target.checked)} className="mr-2" />Sham move: lift and replace T</label>
            <label className="rounded border border-zinc-800 p-3 text-xs"><input type="checkbox" checked={rotation90} onChange={event => setRotation90(event.target.checked)} className="mr-2" />In-place rotation: 90°</label>
            <label className="rounded border border-zinc-800 p-3 text-xs"><input type="checkbox" checked={rotation180} onChange={event => setRotation180(event.target.checked)} className="mr-2" />In-place rotation: 180°</label>
            <label className="rounded border border-zinc-800 p-3 text-xs"><input type="checkbox" checked={dummySwap} onChange={event => setDummySwap(event.target.checked)} className="mr-2" />Swap dummy artifact D (null / fixture check)</label>
            <label className="rounded border border-zinc-800 p-3 text-xs"><input type="checkbox" checked={replaceTrials} onChange={event => setReplaceTrials(event.target.checked)} className="mr-2" />≥20 remove-and-replace repeatability trials (Sec. 5.1)</label>
            <label className="rounded border border-zinc-800 p-3 text-xs"><input type="checkbox" checked={fixtureBackground} onChange={event => setFixtureBackground(event.target.checked)} className="mr-2" />Empty-fixture &amp; probe background VNA sweep (Sec. 2.3)</label>
          </div>
          <p className="mt-3 text-xs text-zinc-300">Control checklist: {(Number(sham) + Number(rotation90) + Number(rotation180) + Number(dummySwap) + Number(replaceTrials) + Number(fixtureBackground))}/6 completed</p>
        </section>
        <div className="grid gap-4 md:grid-cols-2">
          <section className={card}>
            <h2 className="text-sm font-bold">Nyquist / aliasing fault injector</h2>
            <label className="mt-3 block text-xs text-zinc-300">ADC sample rate
              <select className={input} value={sampleRate} onChange={event => setSampleRate(Number(event.target.value))}><option value={32000}>32 kS/s (aliasing example)</option><option value={96000}>96 kS/s</option><option value={192000}>192 kS/s</option><option value={250000}>250 kS/s (planned DAQ default, common-clock GPSDO)</option><option value={1000000}>1 MS/s (comparison)</option></select>
            </label>
            <div className="mt-3 grid grid-cols-2 gap-2"><Metric name="Signal" value="~21" unit="kHz estimate" /><Metric name="Nyquist" value={(sampleRate / 2000).toFixed(1)} unit="kHz" /><Metric name="Folded alias" value={(aliasedFrequency / 1000).toFixed(1)} unit="kHz" /><Metric name="Failure" value={21000 > sampleRate / 2 ? 'ALIASED' : 'PASS'} /></div>
            <p className="mt-2 text-[10px] text-amber-200">Planned DAQ default: 250 kS/s on a common GPSDO-disciplined clock (simulated, not measured). A 32 kS/s ADC cannot directly resolve a ~21 kHz signal (Nyquist 16 kHz); select it to see aliasing. Illustration only.</p>
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">Thermal drift &amp; non-contact excitation (Sections 2.3, 2.6)</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Order-of-magnitude copper coefficient -2×10⁻⁴ K⁻¹ (~-4.2 Hz/K at ~21 kHz, or -0.0042 Hz/mK). Air-coupled ultrasonic excitation cannot operate through vacuum; vacuum phases require EMAT or electromagnetic actuation.</p>
            <div className="mt-3 grid grid-cols-2 gap-2"><Metric name="Enclosure temperature" value={Number(state.chamber.temperature).toFixed(3)} unit="°C (simulator)" /><Metric name="Modeled frequency shift" value={`${thermalDelta >= 0 ? '+' : ''}${thermalDelta.toFixed(3)}`} unit="Hz" /></div>
            <div className="mt-3"><label className="text-xs text-zinc-300">Non-contact drive amplitude: {drive.toFixed(2)} (relative)<input aria-label="Non-contact drive amplitude" className="mt-2 w-full" type="range" min="0" max="1" step="0.01" value={drive} onChange={event => setDrive(Number(event.target.value))} /></label><Metric name="Illustrative THD" value={(100 * (0.001 + 0.08 * drive ** 2)).toFixed(2)} unit="%" /></div>
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">Allan deviation · stationary reference R</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Synthetic stability curve, not clock data. Default post-placement settling time: 30 minutes (extended if qualification requires it; Section 5.3).</p>
            <svg viewBox="0 0 360 120" role="img" aria-label="Synthetic Allan deviation decreases with averaging time" className="mt-2 w-full rounded bg-black/40">
              <path d="M28 18V96H345M30 30L80 43L135 55L190 66L245 74L300 82L340 87" fill="none" stroke="#38bdf8" strokeWidth="3" /><text x="180" y="114" fill="#94a3b8" fontSize="10" textAnchor="middle">Averaging time τ (s, illustrative)</text>
            </svg>
            <Metric name="Settling gate" value={placementMinutes >= 30 ? 'SIMULATED PASS' : 'WAIT'} unit={`${placementMinutes} / 30 min`} />
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">Celestial ephemeris covariate logger</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Synthetic placeholders; no Astropy/JPL ephemeris is queried in this offline simulator.</p>
            <div className="mt-3 grid grid-cols-2 gap-2"><Metric name="GCRS velocity X" value="−29.78" unit="km/s · synthetic" /><Metric name="Sidereal orientation" value="16.40" unit="h · synthetic" /></div>
          </section>
        </div>
      </>}

      {tab === 'custody' && <>
        <div className="grid gap-4 xl:grid-cols-2">
          <section className={card}>
            <h2 className="text-sm font-bold">Blinding key custody · mock role separation (Section 4.5)</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Local demonstration hash only — not independent key custody. Whitepaper Section 4.5 requires position keys to be released only after confirmatory analysis is frozen, with public reporting within 60 days of unblinding regardless of outcome.</p>
            <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => void makeSequence()} className="rounded bg-sky-600 px-3 py-2 text-xs font-bold">Generate blinded A/B order</button><button disabled={!sequenceHash || revealed} onClick={() => void unlockSequence()} className="rounded border border-emerald-600 px-3 py-2 text-xs disabled:opacity-40">Virtual unblind</button></div>
            <p className="mt-3 break-all font-mono text-[10px] text-zinc-400">SHA-256: {sequenceHash || 'not generated'}</p>
            {revealed && <p className="mt-2 text-sm font-bold text-emerald-300">Virtual sequence revealed: {sequence}</p>}
            {custodyError && <p role="alert" className="mt-2 text-xs text-rose-300">{custodyError}</p>}
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">SHA-256 provenance manifest (Section 4.4)</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Exports synthetic ledger data with SHA-256 hashes under SPHERE-LOC1/raw/. Baseline publication pathway: GitHub, OSF, and Zenodo (large raw datasets remain off-chain; optional hash anchoring cannot prove calibration).</p>
            <button onClick={onExportManifest} className="mt-3 rounded border border-sky-500/50 px-3 py-2 text-xs font-bold text-sky-200">Download raw data manifest</button>
          </section>
        </div>
      </>}

      {tab === 'roadmap' && <>
        <section className={card}>
          <h2 className="text-sm font-bold">M0–M5 evidence-based hardware milestones (Section 2.7)</h2>
          <p className="mt-1 text-[10px] text-zinc-500">Local mock sign-offs for the six Whitepaper v2.3.1 milestones; no independent reviewers have verified these milestones. A positive anomaly is never an acceptable condition for milestone release (Section 4.3).</p>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {milestones.map(([id, title, acceptance]) => (
              <label key={id} className="rounded border border-zinc-800 p-2.5 text-xs">
                <div className="flex items-center font-bold text-zinc-200">
                  <input className="mr-2" type="checkbox" checked={!!signoffs[id]} onChange={event => setSignoffs({ ...signoffs, [id]: event.target.checked })} />
                  <span>{id} — {title}</span>
                </div>
                <p className="mt-1 pl-5 text-[10px] text-zinc-500">{acceptance}</p>
              </label>
            ))}
          </div>
        </section>
        <div className="grid gap-4 xl:grid-cols-2">
          <section className={card}>
            <h2 className="text-sm font-bold">Budget tiers &amp; $1,000 quote rule (Sections 2.7 &amp; 4.3)</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Whitepaper v2.3.1 floor: $105,000-$123,000 excluding quote-only chambers, LDV pair, mu-metal and fabrication; not a total budget, vendor quote, or funds raised. Written quotes and public changelog notes are required for equipment purchases above $1,000.</p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="text-zinc-500"><tr><th className="border-b border-zinc-800 p-1.5">Tier</th><th className="border-b border-zinc-800 p-1.5">Planning range</th><th className="border-b border-zinc-800 p-1.5">Scope</th></tr></thead>
                <tbody className="text-zinc-300">
                  <tr><td className="border-b border-zinc-900 p-1.5 font-mono">Founding pilot</td><td className="border-b border-zinc-900 p-1.5 font-mono">~$27k–$86k</td><td className="border-b border-zinc-900 p-1.5">Partner-lab access, review, protocol</td></tr>
                  <tr><td className="border-b border-zinc-900 p-1.5 font-mono">MVP Tier</td><td className="border-b border-zinc-900 p-1.5 font-mono">$350k–$520k</td><td className="border-b border-zinc-900 p-1.5">Refurbished/leased suite, compact enclosure</td></tr>
                  <tr><td className="p-1.5 font-mono">Turnkey Facility</td><td className="p-1.5 font-mono">$969k–$1.732M</td><td className="p-1.5">New suite, shielding/TVAC, 1 yr personnel</td></tr>
                </tbody>
              </table>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3"><Field title="Public-price floor check ($)" value={tranche} min={0} max={123000} step="500" onChange={setTranche} /><Field title="Equipment quote check ($)" value={quoteAmount} min={0} step="100" onChange={setQuoteAmount} /></div>
            <div className="mt-2 h-2.5 overflow-hidden rounded bg-zinc-800"><div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, Math.max(0, tranche / 123000 * 100))}%` }} /></div>
            <p className={`mt-2 text-xs ${quoteAmount >= 1000 ? 'text-amber-300' : 'text-emerald-300'}`}>{quoteAmount >= 1000 ? 'Above $1,000: written vendor quote & public changelog entry required (Sec. 4.3).' : 'Under $1,000 threshold.'}</p>
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">Staged governance &amp; scientific independence (Sections 4.1–4.2)</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Founding → Advisory participation → DAO-lite pilot → Formal DAO. No founding-phase tokenization, equity, royalties, or financial returns. Review triggers: independent replication, &gt;25 contributors, treasury &gt;$50,000, or 12 months.</p>
            <p className="mt-2 rounded border border-zinc-800 bg-black/30 p-2 text-[10px] text-zinc-400">Community voting cannot alter confirmatory analysis after data collection begins, suppress null/inconclusive results, override safety authority, or decide whether data establish a physical effect.</p>
            <div className="mt-3 flex items-center gap-3"><button onClick={() => setReviewerVotes(Math.min(3, reviewerVotes + 1))} disabled={reviewerVotes >= 3} className="rounded border border-violet-500/50 px-3 py-2 text-xs disabled:opacity-40">Add virtual reviewer approval</button><Metric name="Pre-exp review" value={`${reviewerVotes}/3`} unit="≥2 rev + stat" /></div>
            <p className="mt-2 text-xs text-zinc-500">Pre-experiment review (Sec. 4.5): {reviewerVotes >= 3 ? 'demo threshold reached (2 reviewers + 1 statistician)' : 'awaiting ≥2 independent reviewers and 1 statistician'}.</p>
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">MOD-1 active-control sandbox</h2>
            <p className="mt-1 text-xs text-zinc-400">Isolated secondary simulation sequence: A1 → B → A2; no effect on primary dataset.</p>
            <div className="mt-3 flex gap-2">{['A1', 'B', 'A2'].map((point, index) => <div key={point} className={`flex-1 rounded border p-3 text-center font-mono ${index < Math.min(3, records.length) ? 'border-emerald-700 text-emerald-200' : 'border-zinc-800 text-zinc-500'}`}>{point}</div>)}</div>
            <p className="mt-2 text-[10px] text-zinc-500">Passive tuning / active feedback loop comparison is a conceptual control-model placeholder.</p>
          </section>
          <section className={card}>
            <h2 className="text-sm font-bold">Automated SESOI power validator (Section 5.2)</h2>
            <div className="mt-3 grid grid-cols-2 gap-2"><Metric name="Hypothetical δ (teaching only; confirmatory δ unset/gated)" value={delta.toFixed(2)} unit="ppb" /><Metric name="Required ≥ 3.3 × SE" value={(3.3 * placementSe).toFixed(2)} unit="ppb" /></div>
            <p className={`mt-2 text-xs ${powerPass ? 'text-emerald-300' : 'text-amber-300'}`}>{powerPass ? 'Simulation threshold satisfied.' : 'Increase δ or reduce placement SE before simulated run.'} SESOI must be frozen only after calibration demonstrates ≥90% power.</p>
          </section>
        </div>
      </>}
    </div>
  );
}
