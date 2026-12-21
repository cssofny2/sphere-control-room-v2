import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Cpu,
  Crosshair,
  Disc,
  Download,
  FileCode2,
  Flame,
  NotebookPen,
  Play,
  Plus,
  Radio,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Square,
  Trash2,
  Waves,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildHdf5SchemaExport,
  buildOverdriveCsv,
  computeLcMatch,
  createInitialControlState,
  createInitialSimulationState,
  evaluateGates,
  extractLdvProfiles,
  extractLedgerProfiles,
  extractLiveVnaProfile,
  generateScpiScript,
  OFHC_CAVITY_CONSTANTS,
  PRESET_PROFILES,
  stepOverdriveSimulation,
  type DriveEnvelope,
  type FrequencyLine,
  type FrequencyProfile,
  type LabEnvironmentSnapshot,
  type LocationalStateId,
  type OverdriveControlState,
  type OverdriveRegime,
  type OverdriveSimulationState,
} from '../simulation/overdrive';
import { sha256Hex } from '../domain/bundle';
import { toast } from '../features/toast';
import { operatorTag } from '../features/operator';

const ResonantCavity3D = lazy(() => import('./ResonantCavity3D'));

type SubTab = 'observer' | 'rf' | 'reference';
type BomCategory = 'ALL' | 'TARGET' | 'TVAC' | 'RF' | 'METROLOGY';

interface Props {
  state: any;
  dispatch: (action: any) => void;
  f0: number;
}

const card = 'rounded-xl border border-zinc-800 bg-zinc-950/90 p-4';
const inputCls = 'mt-1 w-full rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 font-mono focus:border-cyan-500 focus:outline-none';

const LOC_STATE_META: Record<LocationalStateId, { label: string; tone: string; desc: string }> = {
  STANDBY: { label: 'STANDBY', tone: 'border-zinc-700 bg-zinc-900 text-zinc-400', desc: 'Amplifier offline or main breaker open.' },
  BASELINE_ANCHORED: { label: 'BASELINE ANCHORED', tone: 'border-sky-500/40 bg-sky-950/40 text-sky-300', desc: 'Sphere locked to baseline coordinate frame Λ_A.' },
  SPECTRAL_SATURATION: { label: 'SPECTRAL SATURATION', tone: 'border-cyan-500/50 bg-cyan-950/40 text-cyan-200', desc: 'Applied multi-tone energy exceeds native baseline signature.' },
  PHASE_DECOUPLING: { label: 'PHASE DECOUPLING', tone: 'border-purple-500/50 bg-purple-950/40 text-purple-200', desc: 'Non-linear acoustic-EM coupling perturbing |δΛ|.' },
  LOCATIONAL_DRIFT: { label: 'LOCATIONAL DRIFT', tone: 'border-amber-500/60 bg-amber-950/40 text-amber-200', desc: 'Non-thermal 3D SLDV displacement & micro-step anomalies detected.' },
  TARGET_LOCK_SHIFT: { label: 'TARGET FRAME PULL', tone: 'border-emerald-500/60 bg-emerald-950/40 text-emerald-200', desc: 'High-coherence synthetic coordinate pull toward target Λ_B.' },
};

const BOM_ITEMS: { cat: Exclude<BomCategory, 'ALL'>; subsystem: string; desc: string; vendor: string; lead: string; cost: string }[] = [
  { cat: 'TARGET', subsystem: 'Target Matrix', desc: '101.6 mm (4 in) OD OFHC Cu hollow sphere (99.99%, 1.5875 mm / 1/16 in wall, Qty 2)', vendor: 'Electroforms Inc. · Custom', lead: '6–8 Wks', cost: '$12,500.00' },
  { cat: 'TARGET', subsystem: 'Actuators & Mount', desc: '12× PZT-8 Discs, Invar-36 Gimbals & 50 µm Fused Silica Fibers', vendor: 'APC / Thorlabs / Swiss Jewel', lead: '2–3 Wks', cost: '$4,000.00' },
  { cat: 'TVAC', subsystem: 'TVAC Chamber', desc: '30 L SS316L TVAC, 300 L/s Turbo Station & Dual Mu-Metal Shield', vendor: 'Kurt J. Lesker / Pfeiffer', lead: '8–10 Wks', cost: '$70,700.00' },
  { cat: 'TVAC', subsystem: 'Ports & Windows', desc: '2× NW40 CF 4-Pin MHV Feedthroughs & 3× AR-Coated 1550 nm Windows', vendor: 'Lesker FT1MH41003 / Accu-Glass', lead: '2–3 Wks', cost: '$6,130.00' },
  { cat: 'RF', subsystem: 'RF Power & Isolation', desc: '100 W Linear RF Amp, Faraday Isolation Tx, LC Box & UHV RG-178/9223', vendor: 'ENI 2100L / CM-RFT-100W-1M', lead: '3–4 Wks', cost: '$13,158.00' },
  { cat: 'METROLOGY', subsystem: '3D Laser Metrology', desc: 'Polytec 3D Scanning Laser Doppler Vibrometer (PSV-500-3D-HV)', vendor: 'Polytec Inc. · PSV-500-3D-HV', lead: '8–12 Wks', cost: '$245,000.00' },
  { cat: 'METROLOGY', subsystem: 'VNA & Timing', desc: 'Keysight E5080B VNA, SRS FS725 Rubidium Clock & seismic-damped twin platform (planned)', vendor: 'Keysight / SRS / Newport', lead: '2–4 Wks', cost: '$66,270.00' },
];

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function OverdriveWorkspace({ state, dispatch, f0 }: Props) {
  const [subTab, setSubTab] = useState<SubTab>('observer');
  const [profile, setProfile] = useState<FrequencyProfile>(() => PRESET_PROFILES[0]);
  const [controls, setControls] = useState<OverdriveControlState>(() => {
    const base = createInitialControlState(PRESET_PROFILES[0].baselineFreqHz);
    if (state.overdrive) {
      return {
        ...base,
        armed: Boolean(state.overdrive.armed),
        engaged: Boolean(state.overdrive.engaged),
        driveVrms: Number.isFinite(state.overdrive.driveVrms) ? state.overdrive.driveVrms : base.driveVrms,
        emCouplingPct: Number.isFinite(state.overdrive.emCouplingPct) ? state.overdrive.emCouplingPct : base.emCouplingPct,
      };
    }
    return base;
  });
  const [sim, setSim] = useState<OverdriveSimulationState>(() => createInitialSimulationState(PRESET_PROFILES[0].baseQ));
  const [bomFilter, setBomFilter] = useState<BomCategory>('ALL');
  const [customFreqInput, setCustomFreqInput] = useState('21000.000');
  const [customLabelInput, setCustomLabelInput] = useState('Custom Target Harmonic');

  const ledgerProfiles = useMemo(() => extractLedgerProfiles(state.experiment?.records || []), [state.experiment?.records]);
  const ldvProfiles = useMemo(() => extractLdvProfiles(state.ldv?.scanHistory || []), [state.ldv?.scanHistory]);

  const env: LabEnvironmentSnapshot = useMemo(() => ({
    power: Boolean(state.facility?.power),
    pressureTorr: Number(state.chamber?.pressure ?? 760),
    temperatureC: Number(state.chamber?.temperature ?? 22),
    targetTempC: Number(state.chamber?.targetTemp ?? 20),
    faraday: Boolean(state.chamber?.faraday),
    isolation: Boolean(state.chamber?.isolation),
    clockLocked: Boolean(state.clock?.locked),
    clockHoldover: Boolean(state.clock?.holdover),
    ldvPower: Boolean(state.ldv?.power),
    ldvShutter: Boolean(state.ldv?.shutter),
    opticalQuality: Number(state.ldv?.opticalQuality ?? 0),
    stageXmm: Number(state.stage?.actualX ?? state.stage?.x ?? 0),
    stageYmm: Number(state.stage?.actualY ?? state.stage?.y ?? 0),
    stageZmm: Number(state.stage?.actualZ ?? state.stage?.z ?? 0),
    vnaCenterHz: Number(f0 || state.vna?.center || 21000),
  }), [state.facility?.power, state.chamber?.pressure, state.chamber?.temperature, state.chamber?.targetTemp, state.chamber?.faraday, state.chamber?.isolation, state.clock?.locked, state.clock?.holdover, state.ldv?.power, state.ldv?.shutter, state.ldv?.opticalQuality, state.stage?.actualX, state.stage?.x, state.stage?.actualY, state.stage?.y, state.stage?.actualZ, state.stage?.z, f0, state.vna?.center]);

  const activeLines = useMemo(() => profile.lines.filter(l => l.enabled), [profile.lines]);
  const primaryFreqHz = activeLines[0]?.freqHz ?? profile.baselineFreqHz ?? 21000;

  const lcMatch = useMemo(() => computeLcMatch({
    freqHz: primaryFreqHz,
    cPiezoNf: controls.cPiezoNf,
    rLoadOhm: controls.rLoadOhm,
    tunedLsUh: controls.tunedLsUh,
    tunedCpNf: controls.tunedCpNf,
  }), [primaryFreqHz, controls.cPiezoNf, controls.rLoadOhm, controls.tunedLsUh, controls.tunedCpNf]);

  const gates = useMemo(() => evaluateGates(env, controls, lcMatch, sim), [env, controls, lcMatch, sim]);

  // Fail-safe: if Main Breaker opens, immediately disarm and disengage overdrive
  useEffect(() => {
    if (!env.power && (controls.armed || controls.engaged)) {
      setControls(prev => ({ ...prev, armed: false, engaged: false }));
      dispatch({ type: 'OVERDRIVE_PATCH', patch: { armed: false, engaged: false, locationalState: 'STANDBY', deltaLambda: 0 } });
    }
  }, [env.power, controls.armed, controls.engaged, dispatch]);

  // Keep refs fresh for the 250 ms simulation loop (avoids timer churn)
  const controlsRef = useRef(controls);
  controlsRef.current = controls;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const envRef = useRef(env);
  envRef.current = env;

  useEffect(() => {
    const id = window.setInterval(() => {
      const c = controlsRef.current;
      const e = envRef.current;
      // Step when engaged or cooling/relaxing back to rest
      setSim(prev => {
        if (!c.engaged && prev.cumTempDeltaMk < 0.05 && prev.latest.dispTotalNm < 0.05 && prev.latest.driveVrms === 0) {
          return prev;
        }
        return stepOverdriveSimulation(prev, c, profileRef.current, e, 0.25);
      });
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  // Sync headline telemetry back to global lab store for status visibility
  useEffect(() => {
    dispatch({
      type: 'OVERDRIVE_PATCH',
      patch: {
        armed: controls.armed,
        engaged: controls.engaged,
        regime: controls.regime,
        primaryFreqHz,
        driveVrms: controls.driveVrms,
        emCouplingPct: controls.emCouplingPct,
        overwhelmDb: sim.latest.overwhelmRatioDb,
        deltaLambda: sim.latest.deltaLambda,
        locationalState: sim.latest.locationalState,
        dispTotalNm: sim.latest.dispTotalNm,
        s11Db: Number((-lcMatch.matchedS11Db).toFixed(2)),
      },
    });
  }, [controls.armed, controls.engaged, controls.regime, primaryFreqHz, controls.driveVrms, controls.emCouplingPct, sim.latest.locationalState, sim.latest.overwhelmRatioDb, sim.latest.deltaLambda, sim.latest.dispTotalNm, lcMatch.matchedS11Db, dispatch]);

  const applyProfile = (nextProfile: FrequencyProfile, autoMatch = true) => {
    setProfile(nextProfile);
    const freq = nextProfile.lines.find(l => l.enabled)?.freqHz ?? nextProfile.baselineFreqHz;
    if (autoMatch) {
      const m = computeLcMatch({ freqHz: freq, cPiezoNf: controls.cPiezoNf, rLoadOhm: controls.rLoadOhm });
      setControls(prev => ({
        ...prev,
        tunedLsUh: Number(m.requiredLsUh.toFixed(2)),
        tunedCpNf: Number(m.requiredCpNf.toFixed(2)),
        targetOffsetMm: nextProfile.xyzMm.some(v => v !== 0) ? nextProfile.xyzMm : prev.targetOffsetMm,
      }));
    }
    dispatch({ type: 'EVENT', text: `Loaded vibrational frequency profile "${nextProfile.name}" (${nextProfile.lines.filter(l => l.enabled).length} tones, primary ${(freq / 1000).toFixed(3)} kHz).`, level: 'info', subsystem: 'VNA' });
    toast(`Loaded ${nextProfile.name}`, 'info');
  };

  const captureLiveVna = () => {
    const captured = extractLiveVnaProfile(env.vnaCenterHz, [env.stageXmm, env.stageYmm, env.stageZmm], env.pressureTorr, 'Live VNA Measured Set');
    applyProfile(captured, true);
  };

  const autoTuneLc = () => {
    const m = computeLcMatch({ freqHz: primaryFreqHz, cPiezoNf: controls.cPiezoNf, rLoadOhm: controls.rLoadOhm });
    setControls(prev => ({
      ...prev,
      tunedLsUh: Number(m.requiredLsUh.toFixed(2)),
      tunedCpNf: Number(m.requiredCpNf.toFixed(2)),
    }));
    dispatch({ type: 'EVENT', text: `LC Matching Network auto-tuned for ${(primaryFreqHz / 1000).toFixed(3)} kHz: Ls = ${m.requiredLsUh.toFixed(2)} µH, Cp = ${m.requiredCpNf.toFixed(2)} nF (S11 = -${m.matchedS11Db.toFixed(1)} dB).`, level: 'info', subsystem: 'VNA' });
    toast(`LC matched: Ls=${m.requiredLsUh.toFixed(2)} µH, Cp=${m.requiredCpNf.toFixed(2)} nF`, 'success');
  };

  const detuneLc = () => {
    setControls(prev => ({
      ...prev,
      tunedLsUh: Number(Math.max(5, lcMatch.requiredLsUh * 0.55).toFixed(2)),
      tunedCpNf: Number(Math.max(0.5, lcMatch.requiredCpNf * 0.4).toFixed(2)),
    }));
    toast('LC network detuned to demonstrate reflected power mismatch.', 'warn');
  };

  const quickPrepGate2 = () => {
    if (!env.power) dispatch({ type: 'POWER', value: true });
    dispatch({ type: 'PATCH', domain: 'chamber', patch: { doorOpen: false, vent: false, roughing: true, turbo: true, pressure: 8.4e-7, turboRpm: 100, faraday: true, isolation: true, thermostat: true, temperature: 20.0, targetTemp: 20.0 } });
    dispatch({ type: 'PATCH', domain: 'clock', patch: { power: true, locked: true, holdover: false, warmup: 15 } });
    dispatch({ type: 'PATCH', domain: 'vna', patch: { power: true, rf: true, calibrated: true, center: primaryFreqHz } });
    dispatch({ type: 'PATCH', domain: 'ldv', patch: { power: true, shutter: true, opticalQuality: 98, alignmentX: 0, alignmentY: 0, focus: 0 } });
    autoTuneLc();
    dispatch({ type: 'EVENT', text: 'Quick-Prep Gate 2 executed: TVAC < 10⁻⁶ Torr, Rb-87 10 MHz locked, Faraday & isolation active, 3D SLDV shutter open, LC matched.', level: 'info', subsystem: 'SYSTEM' });
    toast('Lab prepped for Gate 2 High-Q Overdrive!', 'success');
  };

  const toggleArm = () => {
    if (!env.power) {
      toast('Close the Main Breaker before arming the 100W RF amplifier.', 'warn');
      return;
    }
    setControls(prev => {
      const nextArmed = !prev.armed;
      dispatch({ type: 'EVENT', text: nextArmed ? '100W Linear RF Overdrive Amplifier ARMED.' : '100W Linear RF Overdrive Amplifier DISARMED.', level: nextArmed ? 'warning' : 'info', subsystem: 'VNA' });
      return { ...prev, armed: nextArmed, engaged: nextArmed ? prev.engaged : false };
    });
  };

  const toggleEngage = () => {
    if (!env.power || !controls.armed) {
      toast('Main Breaker ON and Amplifier ARMED required to engage overdrive.', 'warn');
      return;
    }
    if (activeLines.length === 0) {
      toast('Enable at least one vibrational frequency line first.', 'warn');
      return;
    }
    setControls(prev => {
      const nextEngaged = !prev.engaged;
      dispatch({
        type: 'EVENT',
        text: nextEngaged
          ? `Engaged Resonance Overdrive (${activeLines.length} frequencies, primary ${(primaryFreqHz / 1000).toFixed(3)} kHz @ ${prev.driveVrms} V_RMS, regime=${prev.regime}).`
          : `Stopped Resonance Overdrive (peak |δΛ|=${sim.peakDeltaLambda.toFixed(3)}, peak Δr=${sim.peakDispNm.toFixed(1)} nm).`,
        level: nextEngaged ? 'warning' : 'info',
        subsystem: 'VNA',
      });
      return { ...prev, engaged: nextEngaged };
    });
  };

  const emergencyStop = () => {
    setControls(prev => ({ ...prev, armed: false, engaged: false }));
    dispatch({ type: 'EVENT', text: 'EMERGENCY STOP: Resonance Overdrive RF amplifier disarmed & output zeroed.', level: 'error', subsystem: 'SYSTEM' });
    toast('Emergency Stop triggered — RF output zeroed.', 'warn');
  };

  const resetTelemetry = () => {
    setSim(createInitialSimulationState(profile.baseQ));
    toast('Overdrive telemetry history cleared.', 'info');
  };

  const updateLine = (id: string, patch: Partial<FrequencyLine>) => {
    setProfile(prev => ({
      ...prev,
      lines: prev.lines.map(l => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const removeLine = (id: string) => {
    setProfile(prev => ({
      ...prev,
      lines: prev.lines.filter(l => l.id !== id),
    }));
  };

  const addCustomLine = () => {
    const parsed = Number(customFreqInput);
    if (!Number.isFinite(parsed) || parsed < 1000 || parsed > 5000000) {
      toast('Enter a valid frequency between 1,000 Hz and 5,000,000 Hz.', 'warn');
      return;
    }
    const newLine: FrequencyLine = {
      id: `custom-${Date.now().toString(36)}`,
      label: customLabelInput.trim() || `Custom ${(parsed / 1000).toFixed(3)} kHz`,
      freqHz: Number(parsed.toFixed(3)),
      weight: 0.8,
      phaseDeg: (profile.lines.length * 90) % 360,
      qFactor: profile.baseQ,
      enabled: true,
      source: 'custom',
      uncertaintyHz: 0.005,
    };
    setProfile(prev => ({ ...prev, lines: [...prev.lines, newLine] }));
    toast(`Added ${newLine.freqHz.toFixed(3)} Hz to synthesis stack.`, 'success');
  };

  const logToNotebook = () => {
    const l = sim.latest;
    const text = `Resonance Overdrive [${controls.regime}]: "${profile.name}" (${activeLines.length} tones, primary ${(primaryFreqHz / 1000).toFixed(3)} kHz @ ${controls.driveVrms} V_RMS, EM ${controls.emCouplingPct}%). State: ${l.locationalState}, |δΛ|=${l.deltaLambda.toFixed(3)} (peak ${sim.peakDeltaLambda.toFixed(3)}), Overwhelm ${l.overwhelmRatioDb.toFixed(1)} dB, 3D SLDV Δr=${l.dispTotalNm.toFixed(1)} nm (non-thermal residual ${l.nonThermalResidualNm.toFixed(1)} nm, ΔT=+${l.surfaceTempDeltaMk.toFixed(1)} mK, ${sim.stepCount} micro-step anomalies).`;
    dispatch({
      type: 'NOTEBOOK_ADD',
      entry: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tag: sim.stepCount > 0 ? 'anomaly' : 'result',
        text,
        time: new Date().toLocaleTimeString(),
        simTime: Math.floor(state.facility?.simulationTime || 0),
        operator: operatorTag(state.operator),
        snapshot: {
          f0Hz: Number(primaryFreqHz.toFixed(3)),
          tempC: Number((env.temperatureC + l.surfaceTempDeltaMk / 1000).toFixed(4)),
          pressure: env.pressureTorr >= 10 ? `${env.pressureTorr.toFixed(1)} Torr` : `${env.pressureTorr.toExponential(1)} Torr`,
          clockLocked: env.clockLocked,
          validation: l.locationalState,
          stage: [env.stageXmm, env.stageYmm, env.stageZmm].map(v => Number(v.toFixed(2))),
        },
      },
    });
    toast('Observation snapshot logged to Lab Notebook.', 'success');
  };

  const exportHdf5Json = () => {
    void (async () => {
      try {
        const draft = buildHdf5SchemaExport(profile, controls, env, lcMatch, sim, operatorTag(state.operator) || 'OP-SIM');
        const digest = await sha256Hex(JSON.stringify(draft));
        draft.metadata.sha256_hash = digest;
        downloadFile(draft.container_file, JSON.stringify(draft, null, 2), 'application/json');
        toast(`Exported ${draft.container_file} (SHA-256 verified).`, 'success');
      } catch (err) {
        toast(`HDF5 JSON export failed: ${err instanceof Error ? err.message : 'unknown error'}`, 'warn');
      }
    })();
  };

  const exportCsv = () => {
    const csv = buildOverdriveCsv(sim);
    downloadFile(`sphere-overdrive-telemetry-${Date.now()}.csv`, csv, 'text/csv;charset=utf-8');
    toast('Exported Overdrive telemetry CSV.', 'success');
  };

  const scpiScript = useMemo(() => generateScpiScript(profile, controls, lcMatch), [profile, controls, lcMatch]);

  const copyScpi = async () => {
    try {
      await navigator.clipboard.writeText(scpiScript);
      toast('PyVISA SCPI script copied to clipboard.', 'success');
    } catch {
      toast('Clipboard unavailable; use Download .py instead.', 'warn');
    }
  };

  // Spectral overwhelm comparison chart data (Baseline vs Applied Overdrive tones)
  const spectrumCompareData = useMemo(() => {
    const scale = controls.engaged ? Math.max(0.25, (sim.latest.deliveredWatts / 100) * controls.overdriveGain * 1.4) : 0.6;
    const rows = [
      {
        name: `Base ${(env.vnaCenterHz / 1000).toFixed(2)}k`,
        freqKhz: Number((env.vnaCenterHz / 1000).toFixed(3)),
        baselineEnergy: 1.0,
        appliedOverdrive: 0,
      },
      ...profile.lines.filter(l => l.enabled).map(l => ({
        name: `${(l.freqHz / 1000).toFixed(2)}k`,
        freqKhz: Number((l.freqHz / 1000).toFixed(3)),
        baselineEnergy: Math.abs(l.freqHz - env.vnaCenterHz) < 50 ? 1.0 : 0.12,
        appliedOverdrive: Number((l.weight * scale * 2.2).toFixed(2)),
      })),
    ];
    return rows.sort((a, b) => a.freqKhz - b.freqKhz);
  }, [env.vnaCenterHz, profile.lines, controls.engaged, controls.overdriveGain, sim.latest.deliveredWatts]);

  const locMeta = LOC_STATE_META[sim.latest.locationalState];
  const visibleBom = bomFilter === 'ALL' ? BOM_ITEMS : BOM_ITEMS.filter(b => b.cat === bomFilter);

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <header className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Zap className="h-5 w-5 text-cyan-400" />
              <h1 className="text-xl font-bold text-zinc-100">Resonance Overdrive &amp; Locational State Lab</h1>
              <span className="rounded border border-cyan-500/40 bg-cyan-950/50 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                PROTOCOL LOC-1 · 100W PZT-8 ARRAY
              </span>
            </div>
            <p className="mt-1 max-w-4xl text-xs leading-relaxed text-zinc-400">
              Import measured ultra-precise vibrational frequencies from the VNA, 3D SLDV, or Experiment Runs ledger, match the capacitive PZT-8 transducer load to 50 Ω via the L-type LC network, overwhelm the 101.6 mm (4 in) OFHC copper sphere with coherent multi-tone energy &amp; orthogonal EM coupling, and observe its simulated locational state (<span className="font-mono text-cyan-300">δΛ</span>), tri-axial 3D SLDV displacement, cavity Q, and thermal response.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-amber-500/60 bg-amber-950 px-2.5 py-1 text-[10px] font-black tracking-widest text-amber-200">
              SYNTHETIC · SIMULATION ONLY
            </span>
            <button
              type="button"
              onClick={quickPrepGate2}
              className="flex items-center gap-1.5 rounded border border-emerald-500/60 bg-emerald-950/50 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-900/60"
              title="Automatically power on breaker, evacuate TVAC to <10⁻⁶ Torr, lock Rubidium 10 MHz clock, enable shielding/isolation, open LDV shutter, and auto-tune LC network"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Quick-Prep Lab for Gate 2
            </button>
          </div>
        </div>

        {/* Live Lab Hardware Readiness Strip */}
        <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-3 lg:grid-cols-6">
          <div className={`rounded border px-2.5 py-1.5 ${env.power ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300' : 'border-rose-500/40 bg-rose-950/30 text-rose-300'}`}>
            <div className="text-[9px] text-zinc-400">MAIN BREAKER</div>
            <div className="font-bold">{env.power ? 'ONLINE' : 'OFFLINE'}</div>
          </div>
          <div className={`rounded border px-2.5 py-1.5 ${env.pressureTorr <= 1e-3 ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300' : 'border-amber-500/40 bg-amber-950/30 text-amber-200'}`}>
            <div className="text-[9px] text-zinc-400">TVAC VACUUM</div>
            <div className="font-bold">{env.pressureTorr >= 10 ? `${env.pressureTorr.toFixed(0)} Torr` : `${env.pressureTorr.toExponential(1)} Torr`}</div>
          </div>
          <div className={`rounded border px-2.5 py-1.5 ${env.clockLocked && !env.clockHoldover ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300' : 'border-amber-500/40 bg-amber-950/30 text-amber-200'}`}>
            <div className="text-[9px] text-zinc-400">Rb-87 10 MHz</div>
            <div className="font-bold">{env.clockLocked ? (env.clockHoldover ? 'HOLDOVER' : 'LOCKED') : 'UNLOCKED'}</div>
          </div>
          <div className={`rounded border px-2.5 py-1.5 ${lcMatch.isMatched ? 'border-cyan-500/40 bg-cyan-950/30 text-cyan-200' : 'border-rose-500/40 bg-rose-950/30 text-rose-300'}`}>
            <div className="text-[9px] text-zinc-400">LC MATCH (S11)</div>
            <div className="font-bold">-{lcMatch.matchedS11Db.toFixed(1)} dB ({lcMatch.matchedVswr.toFixed(2)}:1)</div>
          </div>
          <div className={`rounded border px-2.5 py-1.5 ${env.ldvPower && env.ldvShutter ? 'border-purple-500/40 bg-purple-950/30 text-purple-200' : 'border-zinc-700 bg-zinc-900 text-zinc-400'}`}>
            <div className="text-[9px] text-zinc-400">3D SLDV OPTICS</div>
            <div className="font-bold">{env.ldvPower && env.ldvShutter ? `${env.opticalQuality.toFixed(0)}% RET` : 'SHUTTER CLOSED'}</div>
          </div>
          <div className={`rounded border px-2.5 py-1.5 ${locMeta.tone}`}>
            <div className="text-[9px] opacity-75">LOCATIONAL STATE</div>
            <div className="truncate font-bold">{locMeta.label}</div>
          </div>
        </div>

        {/* Workspace Sub-Tabs */}
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Resonance Overdrive modules">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'observer'}
            onClick={() => setSubTab('observer')}
            className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold ${subTab === 'observer' ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200' : 'border-zinc-700 text-zinc-400 hover:text-zinc-200'}`}
          >
            <Activity className="h-3.5 w-3.5" />
            1. Overdrive &amp; Locational Observer
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'rf'}
            onClick={() => setSubTab('rf')}
            className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold ${subTab === 'rf' ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200' : 'border-zinc-700 text-zinc-400 hover:text-zinc-200'}`}
          >
            <Sliders className="h-3.5 w-3.5" />
            2. RF Isolation &amp; LC Matching Tuner
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'reference'}
            onClick={() => setSubTab('reference')}
            className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold ${subTab === 'reference' ? 'border-purple-400 bg-purple-500/15 text-purple-200' : 'border-zinc-700 text-zinc-400 hover:text-zinc-200'}`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            3. SCPI Automation, Hardware Specs &amp; BOM
          </button>
        </div>
      </header>

      {/* ==================== TAB 1: OVERDRIVE & LOCATIONAL OBSERVER ==================== */}
      {subTab === 'observer' && (
        <div className="space-y-4">
          {/* Execution Gates 1-3 Progress */}
          <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {gates.map(g => (
              <div key={g.id} className={`rounded-xl border p-3 ${g.status === 'complete' ? 'border-emerald-500/50 bg-emerald-950/20' : g.status === 'active' ? 'border-cyan-500/50 bg-cyan-950/20' : g.status === 'ready' ? 'border-amber-500/40 bg-amber-950/15' : 'border-zinc-800 bg-zinc-950'}`}>
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="font-bold text-cyan-300">{g.code} // {g.title}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${g.status === 'complete' ? 'bg-emerald-500/20 text-emerald-300' : g.status === 'active' ? 'bg-cyan-500/20 text-cyan-200' : g.status === 'ready' ? 'bg-amber-500/20 text-amber-200' : 'bg-zinc-800 text-zinc-400'}`}>
                    {g.status} · {g.progressPct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
                  <div className={`h-full transition-all duration-300 ${g.status === 'complete' ? 'bg-emerald-400' : g.status === 'active' ? 'bg-cyan-400' : 'bg-amber-400'}`} style={{ width: `${g.progressPct}%` }} />
                </div>
                <p className="mt-1.5 text-[11px] text-zinc-400">{g.detail}</p>
              </div>
            ))}
          </section>

          {/* Main Split: Left Control Deck + Right 3D & Telemetry Observer */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* LEFT COLUMN: Measured Frequency Synthesizer + PZT-8 / EM Drive */}
            <div className="space-y-4 xl:col-span-5">
              {/* 1. Measured Vibrational Frequency Importer & Multi-Tone Stack */}
              <section className={card}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Waves className="h-4 w-4 text-cyan-400" />
                    <h2 className="text-sm font-bold text-zinc-100">Measured Vibrational Frequency Set</h2>
                  </div>
                  <span className="font-mono text-[10px] text-cyan-300">{activeLines.length} Active Tone{activeLines.length === 1 ? '' : 's'}</span>
                </div>

                {/* Quick Import Controls */}
                <div className="mt-3 space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={captureLiveVna}
                      className="flex items-center gap-1.5 rounded border border-cyan-500/50 bg-cyan-950/40 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/50"
                    >
                      <Radio className="h-3.5 w-3.5" />
                      Capture Live VNA ({(env.vnaCenterHz / 1000).toFixed(3)} kHz)
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="text-[11px] text-zinc-400">
                      Protocol LOC-1 Reference Sets
                      <select
                        aria-label="Select reference frequency profile"
                        className={inputCls}
                        value={PRESET_PROFILES.some(p => p.id === profile.id) ? profile.id : ''}
                        onChange={e => {
                          const found = PRESET_PROFILES.find(p => p.id === e.target.value);
                          if (found) applyProfile(found, true);
                        }}
                      >
                        <option value="">Choose preset…</option>
                        {PRESET_PROFILES.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </label>

                    <label className="text-[11px] text-zinc-400">
                      Recorded Ledger Points ({ledgerProfiles.length})
                      <select
                        aria-label="Import from Experiment Runs ledger"
                        className={inputCls}
                        value={ledgerProfiles.some(p => p.id === profile.id) ? profile.id : ''}
                        disabled={ledgerProfiles.length === 0}
                        onChange={e => {
                          const found = ledgerProfiles.find(p => p.id === e.target.value);
                          if (found) applyProfile(found, true);
                        }}
                      >
                        <option value="">{ledgerProfiles.length ? 'Load recorded position…' : 'No ledger sweeps yet'}</option>
                        {ledgerProfiles.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {ldvProfiles.length > 0 && (
                    <label className="block text-[11px] text-zinc-400">
                      LDV 3D Optical Scan Spectra ({ldvProfiles.length})
                      <select
                        aria-label="Import from LDV 3D scan history"
                        className={inputCls}
                        value={ldvProfiles.some(p => p.id === profile.id) ? profile.id : ''}
                        onChange={e => {
                          const found = ldvProfiles.find(p => p.id === e.target.value);
                          if (found) applyProfile(found, true);
                        }}
                      >
                        <option value="">Load LDV measured spectrum…</option>
                        {ldvProfiles.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </label>
                  )}

                  <div className="rounded border border-zinc-800 bg-black/40 p-2.5 text-[11px]">
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-bold text-amber-300">{profile.name}</span>
                      <span className="text-[10px] text-zinc-400 uppercase">{profile.sourceType}</span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-zinc-400">{profile.positionLabel} · Base Q ≈ {profile.baseQ.toLocaleString()}</div>
                    <div className="mt-1 text-[10px] text-zinc-500">{profile.notes}</div>
                  </div>
                </div>

                {/* Ultra-Precise Multi-Tone Frequency Table */}
                <div className="mt-3 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Rb-Locked DDS Multi-Tone Synthesizer (0.001 Hz Resolution)
                  </div>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {profile.lines.map(line => (
                      <div key={line.id} className={`rounded border p-2 text-xs ${line.enabled ? 'border-zinc-700 bg-zinc-900/70' : 'border-zinc-800/60 bg-zinc-950 opacity-55'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 text-[11px] font-semibold text-zinc-200">
                            <input
                              type="checkbox"
                              checked={line.enabled}
                              onChange={e => updateLine(line.id, { enabled: e.target.checked })}
                            />
                            <span className="truncate">{line.label}</span>
                          </label>
                          <button
                            type="button"
                            aria-label={`Remove ${line.label}`}
                            onClick={() => removeLine(line.id)}
                            className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-1.5 grid grid-cols-3 gap-2 font-mono text-[10px]">
                          <label className="text-zinc-400">
                            Freq (Hz)
                            <input
                              type="number"
                              step="0.001"
                              min={1000}
                              max={5000000}
                              value={line.freqHz}
                              onChange={e => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val)) updateLine(line.id, { freqHz: val });
                              }}
                              className="mt-0.5 w-full rounded border border-zinc-700 bg-black px-1.5 py-1 text-[11px] text-cyan-200"
                            />
                          </label>
                          <label className="text-zinc-400">
                            Weight ({Math.round(line.weight * 100)}%)
                            <input
                              type="range"
                              min="0.05"
                              max="1"
                              step="0.05"
                              value={line.weight}
                              onChange={e => updateLine(line.id, { weight: Number(e.target.value) })}
                              className="mt-2 w-full accent-cyan-400"
                            />
                          </label>
                          <label className="text-zinc-400">
                            Phase ({line.phaseDeg}°)
                            <input
                              type="number"
                              min={0}
                              max={360}
                              step={5}
                              value={line.phaseDeg}
                              onChange={e => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val)) updateLine(line.id, { phaseDeg: ((val % 360) + 360) % 360 });
                              }}
                              className="mt-0.5 w-full rounded border border-zinc-700 bg-black px-1.5 py-1 text-[11px] text-amber-200"
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add Custom Tone */}
                  <div className="grid grid-cols-12 gap-1.5 pt-1">
                    <input
                      type="text"
                      aria-label="Custom frequency label"
                      value={customLabelInput}
                      onChange={e => setCustomLabelInput(e.target.value)}
                      placeholder="Mode label"
                      className="col-span-5 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-100"
                    />
                    <input
                      type="number"
                      step="0.001"
                      aria-label="Custom frequency in Hz"
                      value={customFreqInput}
                      onChange={e => setCustomFreqInput(e.target.value)}
                      placeholder="Hz"
                      className="col-span-4 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-cyan-200"
                    />
                    <button
                      type="button"
                      onClick={addCustomLine}
                      className="col-span-3 flex items-center justify-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] font-semibold text-zinc-100 hover:border-cyan-500/60"
                    >
                      <Plus className="h-3 w-3" /> Add
                    </button>
                  </div>
                </div>
              </section>

              {/* 2. Quad PZT-8 100W RF Amplifier & Orthogonal EM Coupling Console */}
              <section className={card}>
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Flame className="h-4 w-4 text-amber-400" />
                    <h2 className="text-sm font-bold text-zinc-100">Quad PZT-8 Overdrive &amp; EM Coupling</h2>
                  </div>
                  <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${controls.engaged ? 'bg-amber-500/20 text-amber-300' : controls.armed ? 'bg-cyan-500/20 text-cyan-200' : 'bg-zinc-800 text-zinc-400'}`}>
                    {controls.engaged ? 'TRANSMITTING' : controls.armed ? 'ARMED' : 'SAFE / IDLE'}
                  </span>
                </div>

                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="text-[11px] text-zinc-400">
                      Simulation Physics Regime
                      <select
                        aria-label="Overdrive physics regime"
                        className={inputCls}
                        value={controls.regime}
                        onChange={e => setControls(prev => ({ ...prev, regime: e.target.value as OverdriveRegime }))}
                      >
                        <option value="loc1_coupling">LOC-1 Gate 2 Coupling (Hypothetical δΛ)</option>
                        <option value="conventional">Conventional Elastodynamics (Null δΛ)</option>
                        <option value="thermal_confound">Thermal / Fixture Confound Challenge</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-zinc-400">
                      Excitation Envelope
                      <select
                        aria-label="Excitation envelope"
                        className={inputCls}
                        value={controls.envelope}
                        onChange={e => setControls(prev => ({ ...prev, envelope: e.target.value as DriveEnvelope }))}
                      >
                        <option value="continuous">Continuous Overdrive (CW)</option>
                        <option value="ramp">Controlled 12 s Ramp</option>
                        <option value="pulsed">Pulsed Burst (2.6 s ON / 1.4 s HOLD)</option>
                      </select>
                    </label>
                  </div>

                  {/* Drive Amplitude Slider */}
                  <div className="space-y-1 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="text-zinc-300">100 W RF Amp Drive (PZT-8 Array)</span>
                      <span className={`font-bold ${controls.driveVrms >= 80 ? 'text-amber-300' : 'text-cyan-300'}`}>
                        {controls.driveVrms.toFixed(0)} V_RMS {controls.driveVrms >= 80 ? '· GATE 2' : ''}
                      </span>
                    </div>
                    <input
                      aria-label="RF Amplifier drive voltage in V RMS"
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={controls.driveVrms}
                      onChange={e => setControls(prev => ({ ...prev, driveVrms: Number(e.target.value) }))}
                      className="w-full accent-amber-400"
                    />
                  </div>

                  {/* Spectral Overdrive Gain */}
                  <div className="space-y-1 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="text-zinc-300">Coherent Spectral Overwhelm Gain</span>
                      <span className="font-bold text-cyan-300">{controls.overdriveGain.toFixed(1)}×</span>
                    </div>
                    <input
                      aria-label="Spectral overwhelm gain multiplier"
                      type="range"
                      min={1}
                      max={5}
                      step={0.1}
                      value={controls.overdriveGain}
                      onChange={e => setControls(prev => ({ ...prev, overdriveGain: Number(e.target.value) }))}
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  {/* Orthogonal Pulsed EM Field Coupling */}
                  <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-zinc-400">EM Field (E×H)</span>
                        <span className="font-bold text-purple-300">{controls.emCouplingPct}%</span>
                      </div>
                      <input
                        aria-label="Orthogonal EM field coupling percent"
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={controls.emCouplingPct}
                        onChange={e => setControls(prev => ({ ...prev, emCouplingPct: Number(e.target.value) }))}
                        className="w-full accent-purple-400"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Phase Lock φ</span>
                        <span className="font-bold text-purple-300">{controls.emPhaseDeg}°</span>
                      </div>
                      <input
                        aria-label="EM coupling phase angle degrees"
                        type="range"
                        min={0}
                        max={360}
                        step={5}
                        value={controls.emPhaseDeg}
                        onChange={e => setControls(prev => ({ ...prev, emPhaseDeg: Number(e.target.value) }))}
                        className="w-full accent-purple-400"
                      />
                    </div>
                  </div>

                  {/* Target Coordinate Offset & Gate 3 Twin Switch */}
                  <div className="rounded border border-zinc-800 bg-black/40 p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                      <span>TARGET COORDINATE VECTOR Λ_B (mm offset)</span>
                      <label className="flex items-center gap-1.5 text-emerald-300">
                        <input
                          type="checkbox"
                          checked={controls.twinCoherenceTest}
                          onChange={e => setControls(prev => ({ ...prev, twinCoherenceTest: e.target.checked }))}
                        />
                        Gate 3 Twin Cavity Monitor
                      </label>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                      {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                        <label key={axis} className="text-zinc-400">
                          {axis} (mm)
                          <input
                            type="number"
                            step="1"
                            min={-200}
                            max={200}
                            value={controls.targetOffsetMm[idx]}
                            onChange={e => {
                              const val = Number(e.target.value);
                              if (!Number.isFinite(val)) return;
                              setControls(prev => {
                                const next: [number, number, number] = [...prev.targetOffsetMm];
                                next[idx] = val;
                                return { ...prev, targetOffsetMm: next };
                              });
                            }}
                            className="mt-0.5 w-full rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-zinc-100"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {!lcMatch.isMatched && (
                    <div className="flex items-center justify-between gap-2 rounded border border-rose-500/40 bg-rose-950/30 p-2 text-[11px] text-rose-200">
                      <span>LC impedance mismatch (S11 = -{lcMatch.matchedS11Db.toFixed(1)} dB): {(lcMatch.reflectedFraction * 100).toFixed(0)}% RF power reflected!</span>
                      <button type="button" onClick={autoTuneLc} className="shrink-0 rounded border border-cyan-400 bg-cyan-950 px-2 py-1 font-mono text-[10px] font-bold text-cyan-200">
                        Auto-Tune LC
                      </button>
                    </div>
                  )}

                  {/* Interlock Action Buttons */}
                  <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
                    <button
                      type="button"
                      onClick={toggleArm}
                      disabled={!env.power}
                      className={`rounded border px-3 py-2 text-xs font-bold transition disabled:opacity-40 ${controls.armed ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-amber-500/60'}`}
                    >
                      {controls.armed ? 'DISARM AMP' : '1. ARM AMP'}
                    </button>
                    <button
                      type="button"
                      onClick={toggleEngage}
                      disabled={!env.power || !controls.armed}
                      className={`flex items-center justify-center gap-1.5 rounded border px-3 py-2 text-xs font-bold transition disabled:opacity-40 ${controls.engaged ? 'border-emerald-400 bg-emerald-500 text-zinc-950' : 'border-cyan-500/70 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30'}`}
                    >
                      {controls.engaged ? <><Square className="h-3.5 w-3.5" /> STOP</> : <><Play className="h-3.5 w-3.5" /> 2. OVERDRIVE</>}
                    </button>
                    <button
                      type="button"
                      onClick={emergencyStop}
                      className="rounded border border-rose-500/70 bg-rose-950/60 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-900/70"
                    >
                      E-STOP
                    </button>
                    <button
                      type="button"
                      onClick={resetTelemetry}
                      className="flex items-center justify-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-500"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reset
                    </button>
                  </div>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: 3D Cavity Observer, Locational Readouts & Telemetry Charts */}
            <div className="space-y-4 xl:col-span-7">
              {/* Interactive 3D Cavity */}
              <Suspense fallback={<div className="flex h-72 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">Initializing 3D Resonant Cavity…</div>}>
                <ResonantCavity3D
                  engaged={controls.engaged}
                  driveVrms={sim.latest.driveVrms}
                  radialBreathingNm={sim.latest.radialBreathingNm}
                  emCouplingPct={controls.emCouplingPct}
                  emPhaseDeg={controls.emPhaseDeg}
                  deltaLambda={sim.latest.deltaLambda}
                  locationalState={sim.latest.locationalState}
                  dispXNm={sim.latest.dispXNm}
                  dispYNm={sim.latest.dispYNm}
                  dispZNm={sim.latest.dispZNm}
                  dispTotalNm={sim.latest.dispTotalNm}
                  isLcMatched={lcMatch.isMatched}
                  ldvActive={env.ldvPower && env.ldvShutter}
                  primaryFreqKhz={primaryFreqHz / 1000}
                  anomalyStep={sim.latest.anomalyStep}
                />
              </Suspense>

              {/* 8-Card Live Locational State & Physical Changes Readout */}
              <div className="grid grid-cols-2 gap-2.5 font-mono sm:grid-cols-4">
                <div className={`rounded-lg border p-2.5 ${locMeta.tone}`}>
                  <div className="text-[9px] opacity-80">LOCATIONAL STATE</div>
                  <div className="mt-0.5 text-xs font-bold">{locMeta.label}</div>
                  <div className="mt-0.5 text-[9px] opacity-75">t = {sim.elapsedS.toFixed(1)} s</div>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                  <div className="text-[9px] text-zinc-400">TENSOR |δΛ|</div>
                  <div className="mt-0.5 text-sm font-bold text-purple-300">{sim.latest.deltaLambda.toFixed(4)}</div>
                  <div className="text-[9px] text-zinc-500">Peak {sim.peakDeltaLambda.toFixed(3)}</div>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                  <div className="text-[9px] text-zinc-400">SPECTRAL OVERWHELM</div>
                  <div className="mt-0.5 text-sm font-bold text-cyan-300">+{sim.latest.overwhelmRatioDb.toFixed(1)} dB</div>
                  <div className="text-[9px] text-zinc-500">{sim.latest.overwhelmPct.toFixed(0)}% saturation</div>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                  <div className="text-[9px] text-zinc-400">3D SLDV SHIFT ||Δu||</div>
                  <div className="mt-0.5 text-sm font-bold text-amber-300">{sim.latest.dispTotalNm.toFixed(1)} nm</div>
                  <div className="text-[9px] text-zinc-500">X {sim.latest.dispXNm.toFixed(0)} · Y {sim.latest.dispYNm.toFixed(0)} · Z {sim.latest.dispZNm.toFixed(0)}</div>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                  <div className="text-[9px] text-zinc-400">NON-THERMAL RESIDUAL</div>
                  <div className={`mt-0.5 text-sm font-bold ${sim.latest.nonThermalResidualNm > 25 ? 'text-emerald-300' : 'text-zinc-200'}`}>
                    {sim.latest.nonThermalResidualNm.toFixed(1)} nm
                  </div>
                  <div className="text-[9px] text-zinc-500">Thermal drift {sim.latest.thermalDriftNm.toFixed(1)} nm</div>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                  <div className="text-[9px] text-zinc-400">S00 BREATHING &amp; COH</div>
                  <div className="mt-0.5 text-sm font-bold text-sky-300">{sim.latest.radialBreathingNm.toFixed(1)} nm</div>
                  <div className="text-[9px] text-zinc-500">Phase lock {sim.latest.phaseCoherencePct.toFixed(1)}%</div>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                  <div className="text-[9px] text-zinc-400">CAVITY Q(t) &amp; Δf₀ PULL</div>
                  <div className="mt-0.5 text-sm font-bold text-zinc-100">{sim.latest.instantaneousQ.toLocaleString()}</div>
                  <div className="text-[9px] text-zinc-500">Δf₀ {sim.latest.freqPullHz >= 0 ? '+' : ''}{sim.latest.freqPullHz.toFixed(3)} Hz</div>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                  <div className="text-[9px] text-zinc-400">THERMAL ΔT &amp; RF PWR</div>
                  <div className={`mt-0.5 text-sm font-bold ${sim.latest.surfaceTempDeltaMk > 50 ? 'text-rose-300' : 'text-emerald-300'}`}>
                    +{sim.latest.surfaceTempDeltaMk.toFixed(1)} mK
                  </div>
                  <div className="text-[9px] text-zinc-500">{sim.latest.deliveredWatts.toFixed(1)} W in / {sim.latest.reflectedWatts.toFixed(1)} W refl</div>
                </div>
              </div>

              {/* Multi-Channel Live Charts */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className={card}>
                  <div className="mb-2 flex items-center justify-between text-xs font-mono">
                    <span className="font-bold text-zinc-200">3D SLDV Displacement (nm)</span>
                    <span className="text-[10px] text-zinc-400">Floor {sim.latest.sldvNoiseFloorFmRtHz.toFixed(1)} fm/√Hz</span>
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={sim.history} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                        <XAxis dataKey="t" tick={{ fill: '#94a3b8', fontSize: 10 }} unit="s" />
                        <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                        <Tooltip contentStyle={{ background: '#090d16', border: '1px solid #334155', fontSize: 11 }} />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                        <Line type="monotone" dataKey="dispXNm" name="ΔX" stroke="#38bdf8" dot={false} strokeWidth={1.8} isAnimationActive={false} />
                        <Line type="monotone" dataKey="dispZNm" name="ΔZ" stroke="#a78bfa" dot={false} strokeWidth={1.5} isAnimationActive={false} />
                        <Line type="monotone" dataKey="nonThermalResidualNm" name="Non-Thermal" stroke="#10b981" dot={false} strokeWidth={2} isAnimationActive={false} />
                        <Line type="monotone" dataKey="thermalDriftNm" name="Thermal" stroke="#f59e0b" dot={false} strokeDasharray="4 2" strokeWidth={1.4} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className={card}>
                  <div className="mb-2 flex items-center justify-between text-xs font-mono">
                    <span className="font-bold text-zinc-200">Overwhelm (dB) &amp; |δΛ| Coupling</span>
                    <span className="text-[10px] text-zinc-400">Steps: {sim.stepCount}</span>
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={sim.history} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                        <XAxis dataKey="t" tick={{ fill: '#94a3b8', fontSize: 10 }} unit="s" />
                        <YAxis yAxisId="left" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                        <YAxis yAxisId="right" orientation="right" domain={[0, 1.3]} tick={{ fill: '#c084fc', fontSize: 10 }} />
                        <Tooltip contentStyle={{ background: '#090d16', border: '1px solid #334155', fontSize: 11 }} />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                        <ReferenceLine yAxisId="left" y={18} stroke="#22d3ee" strokeDasharray="3 3" />
                        <Area yAxisId="left" type="monotone" dataKey="overwhelmRatioDb" name="Overwhelm (dB)" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.18} isAnimationActive={false} />
                        <Line yAxisId="right" type="monotone" dataKey="deltaLambda" name="|δΛ| Tensor" stroke="#c084fc" dot={false} strokeWidth={2} isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Spectral Overwhelm Overlay + Actions */}
              <div className={card}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">Spectral Overwhelm Overlay (Baseline Signature vs Applied Multi-Tone Stack)</h3>
                    <p className="text-[10px] text-zinc-400">Relative spectral amplitude comparing the sphere's native baseline mode against the coherent applied overdrive lines.</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={logToNotebook} className="flex items-center gap-1 rounded border border-sky-500/50 bg-sky-950/40 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-900/50">
                      <NotebookPen className="h-3.5 w-3.5" /> Log to Notebook
                    </button>
                    <button type="button" onClick={exportHdf5Json} className="flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-900/50">
                      <Download className="h-3.5 w-3.5" /> HDF5 Schema JSON
                    </button>
                    <button type="button" onClick={exportCsv} className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-zinc-500">
                      <Download className="h-3.5 w-3.5" /> CSV
                    </button>
                  </div>
                </div>
                <div className="h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={spectrumCompareData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                      <Tooltip contentStyle={{ background: '#090d16', border: '1px solid #334155', fontSize: 11 }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="baselineEnergy" name="Native Baseline" fill="#64748b" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                      <Bar dataKey="appliedOverdrive" name="Applied Overdrive" fill="#22d3ee" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Anomaly Discontinuity Feed */}
                <div className="mt-3 border-t border-zinc-800 pt-2.5">
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                    <span className="font-bold text-amber-300">ANOMALY_MASK DISCONTINUITY LOG ({sim.anomalies.length})</span>
                    {controls.twinCoherenceTest && (
                      <span className="text-emerald-300">Gate 3 Twin Cavity r = {sim.latest.twinCorrelation.toFixed(3)}</span>
                    )}
                  </div>
                  {sim.anomalies.length === 0 ? (
                    <p className="mt-1 text-[11px] text-zinc-500">
                      No discontinuous displacement steps flagged yet. Engage Gate 2 Overdrive (&gt;80 V_RMS, LC matched, High Vacuum, Rb locked) under the LOC-1 Coupling regime to observe simulated micro-step anomalies, or switch to Thermal Confound to inspect smooth Pt100-correlated expansion.
                    </p>
                  ) : (
                    <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto font-mono text-[10px]">
                      {sim.anomalies.slice(0, 8).map((a, idx) => (
                        <li key={`${a.t}-${idx}`} className="flex items-center justify-between gap-2 rounded border border-amber-500/30 bg-amber-950/25 px-2 py-1 text-amber-200">
                          <span className="flex items-center gap-1.5">
                            <AlertTriangle className="h-3 w-3 shrink-0 text-amber-400" />
                            <span>t={a.t.toFixed(2)} s · {a.reason}</span>
                          </span>
                          <span className="shrink-0 text-zinc-400">{a.state}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: RF ISOLATION & LC MATCHING TUNER ==================== */}
      {subTab === 'rf' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Interactive LC Impedance Matching Tuner */}
          <section className={`${card} xl:col-span-5 space-y-4`}>
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-cyan-300">Live L-Type LC Impedance Matching Tuner</h2>
                <p className="text-[11px] text-zinc-400">Matches capacitive quad PZT-8 load to Z₀ = 50 Ω at active overdrive frequency ({(primaryFreqHz / 1000).toFixed(3)} kHz).</p>
              </div>
              <span className="rounded border border-cyan-500/40 bg-cyan-950/40 px-2 py-0.5 font-mono text-[10px] text-cyan-300">Z₀ = 50 Ω</span>
            </div>

            <div className="space-y-3 font-mono text-xs">
              <div>
                <div className="flex justify-between">
                  <span className="text-zinc-300">Quad PZT-8 Array Capacitance (C_piezo)</span>
                  <span className="font-bold text-amber-300">{controls.cPiezoNf.toFixed(1)} nF</span>
                </div>
                <input aria-label="PZT array capacitance nF" type="range" min={1.5} max={12} step={0.1} value={controls.cPiezoNf} onChange={e => setControls(prev => ({ ...prev, cPiezoNf: Number(e.target.value) }))} className="mt-1 w-full accent-amber-400" />
              </div>

              <div>
                <div className="flex justify-between">
                  <span className="text-zinc-300">PZT Series Resistance (R_L)</span>
                  <span className="font-bold text-emerald-300">{controls.rLoadOhm.toFixed(1)} Ω</span>
                </div>
                <input aria-label="PZT series resistance Ohms" type="range" min={1.0} max={25.0} step={0.2} value={controls.rLoadOhm} onChange={e => setControls(prev => ({ ...prev, rLoadOhm: Number(e.target.value) }))} className="mt-1 w-full accent-emerald-400" />
              </div>

              <div className="border-t border-zinc-800 pt-3">
                <div className="flex justify-between">
                  <span className="text-cyan-200">Hardware Series Inductor (L_s)</span>
                  <span className="font-bold text-white">{controls.tunedLsUh.toFixed(2)} µH <span className="text-zinc-500">(Opt {lcMatch.requiredLsUh.toFixed(2)})</span></span>
                </div>
                <input aria-label="Hardware series inductance uH" type="range" min={5} max={250} step={0.25} value={controls.tunedLsUh} onChange={e => setControls(prev => ({ ...prev, tunedLsUh: Number(e.target.value) }))} className="mt-1 w-full accent-cyan-400" />
              </div>

              <div>
                <div className="flex justify-between">
                  <span className="text-purple-200">Hardware Parallel Trimmer (C_p)</span>
                  <span className="font-bold text-white">{controls.tunedCpNf.toFixed(2)} nF <span className="text-zinc-500">(Opt {lcMatch.requiredCpNf.toFixed(2)})</span></span>
                </div>
                <input aria-label="Hardware parallel trimming capacitance nF" type="range" min={0.5} max={120} step={0.1} value={controls.tunedCpNf} onChange={e => setControls(prev => ({ ...prev, tunedCpNf: Number(e.target.value) }))} className="mt-1 w-full accent-purple-400" />
              </div>

              <label className="flex items-center justify-between rounded border border-zinc-800 bg-black/40 p-2.5 text-[11px] text-zinc-200">
                <span>CM-RFT-100W-1M Galvanic Isolation Tx (&gt;3.5 kV)</span>
                <input type="checkbox" checked={controls.galvanicIsolationOn} onChange={e => setControls(prev => ({ ...prev, galvanicIsolationOn: e.target.checked }))} />
              </label>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={autoTuneLc} className="flex-1 rounded border border-cyan-500/70 bg-cyan-500/20 px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/30">
                  Auto-Tune Ls &amp; Cp to 50 Ω
                </button>
                <button type="button" onClick={detuneLc} className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-amber-500/50">
                  Test Mismatch
                </button>
              </div>
            </div>

            {/* Live Match Metrics */}
            <div className="rounded-xl border border-zinc-800 bg-black/50 p-3.5 font-mono text-xs space-y-2.5">
              <div className="grid grid-cols-2 gap-2 border-b border-zinc-800 pb-2.5">
                <div>
                  <div className="text-[10px] text-zinc-500">UNMATCHED Z_PZT</div>
                  <div className="font-bold text-rose-400">{lcMatch.rLoadOhm.toFixed(1)} - j{Math.abs(lcMatch.xCapacitiveOhm).toFixed(1)} Ω</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">UNMATCHED S11 / VSWR</div>
                  <div className="font-bold text-rose-400">-{lcMatch.unmatchedS11Db.toFixed(1)} dB ({lcMatch.unmatchedVswr.toFixed(1)}:1)</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className={`rounded border p-2 ${lcMatch.isMatched ? 'border-emerald-500/40 bg-emerald-950/25' : 'border-rose-500/40 bg-rose-950/25'}`}>
                  <div className="text-[10px] text-zinc-400">ACTIVE MATCHED S11</div>
                  <div className={`text-base font-bold ${lcMatch.isMatched ? 'text-emerald-300' : 'text-rose-300'}`}>
                    -{lcMatch.matchedS11Db.toFixed(1)} dB
                  </div>
                  <div className="text-[10px] text-zinc-400">VSWR {lcMatch.matchedVswr.toFixed(2)}:1</div>
                </div>
                <div className="rounded border border-cyan-500/30 bg-cyan-950/25 p-2">
                  <div className="text-[10px] text-zinc-400">POWER TRANSFER</div>
                  <div className="text-base font-bold text-cyan-200">{(lcMatch.transferEfficiency * 100).toFixed(1)}%</div>
                  <div className="text-[10px] text-zinc-400">Reflected {(lcMatch.reflectedFraction * 100).toFixed(1)}%</div>
                </div>
              </div>
            </div>
          </section>

          {/* Galvanic Isolation & Star Ground Schematic */}
          <section className={`${card} xl:col-span-7 flex flex-col justify-between space-y-4`}>
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <h2 className="text-sm font-bold text-emerald-300">Zero-Ground-Loop RF Delivery &amp; Star Ground Topology</h2>
              <span className="font-mono text-[11px] text-zinc-400">100 kHz – 2 MHz · Dual Faraday</span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#040812] p-3">
              <svg viewBox="0 0 720 310" role="img" aria-label="Galvanic isolation and single-point star ground schematic" className="h-auto w-full font-mono text-[11px]">
                <rect x="10" y="20" width="185" height="230" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
                <text x="22" y="42" fill="#94a3b8" fontWeight="bold">INSTRUMENT RACK</text>
                <rect x="25" y="60" width="155" height="45" rx="6" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
                <text x="35" y="80" fill="#e0f2fe" fontWeight="bold">Keysight E5080B VNA</text>
                <text x="35" y="95" fill="#7dd3fc" fontSize="9">{(primaryFreqHz / 1000).toFixed(2)} kHz · {env.clockLocked ? 'Rb-87 Lock' : 'Internal'}</text>

                <rect x="25" y="125" width="155" height="55" rx="6" fill="#1e293b" stroke={controls.engaged ? '#f59e0b' : '#475569'} strokeWidth="1.5" />
                <text x="35" y="146" fill="#fef3c7" fontWeight="bold">100W Linear RF Amp</text>
                <text x="35" y="161" fill="#fde68a" fontSize="9">50 Ω · {controls.driveVrms.toFixed(0)} V_RMS ({controls.engaged ? 'ON' : 'IDLE'})</text>
                <text x="25" y="232" fill="#64748b" fontSize="9">Mains 1:1 AC Isolation Tx</text>

                <line x1="180" y1="152" x2="250" y2="152" stroke="#22d3ee" strokeWidth="2.5" />
                <text x="196" y="142" fill="#22d3ee" fontSize="9">RG-223</text>
                <text x="194" y="166" fill="#94a3b8" fontSize="8">Shield Float</text>

                <rect x="250" y="20" width="225" height="230" rx="10" fill="#0f172a" stroke={controls.galvanicIsolationOn ? '#10b981' : '#f43f5e'} strokeWidth="1.5" />
                <text x="262" y="42" fill="#34d399" fontWeight="bold">RF ISOLATION &amp; LC BOX</text>
                <rect x="265" y="60" width="195" height="70" rx="6" fill="#1e293b" stroke={controls.galvanicIsolationOn ? '#34d399' : '#f43f5e'} strokeWidth="1" />
                <text x="275" y="80" fill="#d1fae5" fontWeight="bold">CM-RFT-100W-1M (1:1 Tx)</text>
                <text x="275" y="96" fill="#6ee7b7" fontSize="9">{controls.galvanicIsolationOn ? 'Dual Faraday Shields ACTIVE' : 'BYPASSED (Ground Loop Risk)'}</text>
                <text x="275" y="111" fill="#94a3b8" fontSize="9">&gt; 3.5 kV Galvanic Barrier</text>

                <rect x="265" y="150" width="195" height="65" rx="6" fill="#1e293b" stroke={lcMatch.isMatched ? '#a78bfa' : '#f43f5e'} strokeWidth="1.2" />
                <text x="275" y="170" fill="#ede9fe" fontWeight="bold">L-Type Matching Network</text>
                <text x="275" y="186" fill="#c4b5fd" fontSize="9">Series Ls = {lcMatch.activeLsUh.toFixed(2)} µH</text>
                <text x="275" y="201" fill="#c4b5fd" fontSize="9">Parallel Cp = {lcMatch.activeCpNf.toFixed(2)} nF (S11 -{lcMatch.matchedS11Db.toFixed(1)}dB)</text>

                <line x1="362" y1="130" x2="362" y2="150" stroke="#34d399" strokeWidth="2" />
                <line x1="460" y1="182" x2="525" y2="182" stroke="#a78bfa" strokeWidth="2.5" />
                <text x="476" y="172" fill="#c4b5fd" fontSize="9">4× MHV</text>

                <rect x="525" y="20" width="185" height="230" rx="10" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.5" />
                <text x="537" y="42" fill="#22d3ee" fontWeight="bold">TVAC ({env.pressureTorr < 1 ? env.pressureTorr.toExponential(1) : env.pressureTorr.toFixed(0)} Torr)</text>
                <rect x="540" y="60" width="155" height="45" rx="6" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
                <text x="550" y="80" fill="#f8fafc" fontWeight="bold">NW40 CF Feedthrough</text>
                <text x="550" y="95" fill="#94a3b8" fontSize="9">Accu-Glass UHV RG-178</text>

                <circle cx="617" cy="175" r="42" fill="#451a03" stroke="#f59e0b" strokeWidth="2" />
                <text x="587" y="172" fill="#fcd34d" fontWeight="bold" fontSize="10">150mm Cu</text>
                <text x="592" y="186" fill="#fbbf24" fontSize="9">4× PZT-8</text>

                <line x1="362" y1="250" x2="362" y2="282" stroke="#10b981" strokeWidth="2" strokeDasharray="4 2" />
                <line x1="617" y1="250" x2="617" y2="282" stroke="#22d3ee" strokeWidth="2" />
                <rect x="310" y="275" width="350" height="24" rx="4" fill="#064e3b" stroke="#10b981" strokeWidth="1" />
                <text x="335" y="291" fill="#6ee7b7" fontWeight="bold" fontSize="10">SINGLE-POINT TECHNICAL STAR GROUND (25 mm OFHC BUS)</text>
              </svg>
            </div>

            <div className="grid grid-cols-1 gap-3 font-mono text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-zinc-800 bg-black/40 p-3">
                <div className="font-bold text-cyan-400">FLANGE 1: NW40 CF 4-PIN MHV</div>
                <div className="mt-1 text-[11px] text-zinc-400">MHV 1–4: PZT 1–4 Drive (+) · 0–100 V_RMS · UHV RG-178 PTFE Coax · Isolated Floating Return</div>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-black/40 p-3">
                <div className="font-bold text-amber-400">FLANGE 2: NW40 CF 9-PIN TELEMETRY</div>
                <div className="mt-1 text-[11px] text-zinc-400">Pins 1–4: Pt100 RTD1 (Sphere) · Pins 5–8: Pt100 RTD2 (Cold Finger) · Pin 9: Faraday GND</div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: SCPI AUTOMATION, HARDWARE SPECS & BOM ==================== */}
      {subTab === 'reference' && (
        <div className="space-y-4">
          {/* Dynamic PyVISA SCPI Generator */}
          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-sm font-bold text-cyan-300">Dynamic PyVISA SCPI Calibration &amp; Excitation Script (Keysight E5080B)</h2>
                <p className="text-[11px] text-zinc-400">Auto-populated with your currently loaded measured frequency stack ({activeLines.length} tones, primary {(primaryFreqHz / 1000).toFixed(3)} kHz) and LC tuning parameters.</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={copyScpi} className="flex items-center gap-1.5 rounded border border-cyan-500/50 bg-cyan-950/40 px-3 py-1.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-900/50">
                  <Copy className="h-3.5 w-3.5" /> Copy Python
                </button>
                <button type="button" onClick={() => downloadFile('loc1_vna_lc_calibrator.py', scpiScript, 'text/x-python')} className="flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 font-mono text-xs font-semibold text-zinc-200 hover:border-zinc-500">
                  <Download className="h-3.5 w-3.5" /> Download .py
                </button>
              </div>
            </div>
            <pre className="mt-3 max-h-80 overflow-auto rounded-lg border border-zinc-800 bg-[#040812] p-4 font-mono text-[11px] leading-relaxed text-slate-200">
              <code>{scpiScript}</code>
            </pre>
          </section>

          {/* 4-Card Hardware Architecture Grid */}
          <section className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className={`${card} border-t-2 border-t-amber-400 space-y-2`}>
              <div className="flex items-center justify-between font-mono text-[11px] font-bold text-amber-400">
                <span>TARGET MATRIX</span><Disc className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold text-white">101.6 mm (4 in) OD OFHC Copper Sphere · 1.5875 mm wall</h3>
              <ul className="space-y-1 font-mono text-[11px] text-zinc-300">
                <li>• 99.99% Cu (UNS C10100)</li>
                <li>• Wall: {OFHC_CAVITY_CONSTANTS.wallThicknessMm.toFixed(2)} mm (±5 µm)</li>
                <li>• E = 117 GPa · ρ = 8940 kg/m³</li>
                <li>• S₀₀ ≈ {(OFHC_CAVITY_CONSTANTS.nominalS00Hz / 1000).toFixed(2)} kHz</li>
                <li>• Mount: 3× 50 µm Fused Silica</li>
              </ul>
            </div>
            <div className={`${card} border-t-2 border-t-cyan-400 space-y-2`}>
              <div className="flex items-center justify-between font-mono text-[11px] font-bold text-cyan-400">
                <span>ACOUSTIC EXCITATION</span><Cpu className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold text-white">Quad PZT-8 Actuator Array</h3>
              <ul className="space-y-1 font-mono text-[11px] text-zinc-300">
                <li>• 4× PZT-8 (10 mm × 1 mm)</li>
                <li>• 90° Equatorial Orthogonality</li>
                <li>• Invar-36 Preload (0.5 N)</li>
                <li>• 10 µm Dry Indium/Gold Foil</li>
                <li>• 100 W Linear Amp (THD &lt;-60 dB)</li>
              </ul>
            </div>
            <div className={`${card} border-t-2 border-t-emerald-400 space-y-2`}>
              <div className="flex items-center justify-between font-mono text-[11px] font-bold text-emerald-400">
                <span>TVAC &amp; SHIELDING</span><ShieldCheck className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold text-white">30 L Ultra-High Vacuum</h3>
              <ul className="space-y-1 font-mono text-[11px] text-zinc-300">
                <li>• Electro-polished SS316L</li>
                <li>• Base Pressure: &lt;1.0×10⁻⁶ Torr</li>
                <li>• 300 L/s Turbo + Dry Scroll</li>
                <li>• Dual Mu-Metal (&gt;80 dB)</li>
                <li>• 77 K–293 K Cold Finger + Pt100</li>
              </ul>
            </div>
            <div className={`${card} border-t-2 border-t-purple-400 space-y-2`}>
              <div className="flex items-center justify-between font-mono text-[11px] font-bold text-purple-400">
                <span>3D SLDV METROLOGY</span><Crosshair className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold text-white">Tri-Axial Laser Vibrometer</h3>
              <ul className="space-y-1 font-mono text-[11px] text-zinc-300">
                <li>• Polytec PSV-500-3D-HV</li>
                <li>• λ = 1550 nm Infrared</li>
                <li>• Resolution: &lt;10 fm/√Hz</li>
                <li>• 2.5 MS/s Continuous I/Q</li>
                <li>• SRS FS725 Rubidium 10 MHz</li>
              </ul>
            </div>
          </section>

          {/* Theoretical Equations & Protocol LOC-1 Model Summary */}
          <section className={card}>
            <h2 className="text-sm font-bold text-purple-300">Protocol LOC-1 Mathematical Formulation (Reference Model)</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 font-mono text-xs md:grid-cols-3">
              <div className="rounded-lg border border-zinc-800 bg-black/40 p-3">
                <div className="text-[10px] text-zinc-400">LOCATIONAL VARIABLE TENSOR</div>
                <div className="mt-1.5 text-sm font-bold text-cyan-200">Λ = Λ(f_res, k, φ, S_ij)</div>
                <p className="mt-1 font-sans text-[11px] text-zinc-400">Hypothetical intrinsic coordinate signature encoded by resonant eigenfrequencies, wavevector, phase, and strain tensor.</p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-black/40 p-3">
                <div className="text-[10px] text-zinc-400">GATE 2 PERTURBATION COUPLING</div>
                <div className="mt-1.5 text-sm font-bold text-purple-200">δΛ = T(∮ E×H·dA) · (Q_mech / ρV)</div>
                <p className="mt-1 font-sans text-[11px] text-zinc-400">Simulated non-linear acoustic-EM phase coupling scaled by mechanical Q-factor and cavity mass density.</p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-black/40 p-3">
                <div className="text-[10px] text-zinc-400">S₀₀ RADIAL BREATHING MODE</div>
                <div className="mt-1.5 text-sm font-bold text-amber-200">f_S00 = (1 / 2πR) √(E / ρ(1 − ν))</div>
                <p className="mt-1 font-sans text-[11px] text-zinc-400">Evaluates to ≈ {(OFHC_CAVITY_CONSTANTS.nominalS00Hz / 1000).toFixed(2)} kHz for R = 0.074 m OFHC copper (E = 117 GPa, ρ = 8940 kg/m³, ν = 0.34).</p>
              </div>
            </div>
          </section>

          {/* Interactive Tier 1 MVP BOM & 18-Week Timeline */}
          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-sm font-bold text-amber-300">Tier 1 MVP Hardware Bill of Materials (BOM) &amp; 18-Week Rollout</h2>
                <p className="text-[11px] text-zinc-400">Reference Gate 1 Lab CapEx: <strong className="font-mono text-emerald-300">$421,718.00 USD</strong> (~$393,718 with refurbished/leased VNA).</p>
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                {(['ALL', 'TARGET', 'TVAC', 'RF', 'METROLOGY'] as const).map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setBomFilter(cat)}
                    className={`rounded border px-2.5 py-1 font-bold ${bomFilter === cat ? 'border-amber-400 bg-amber-500 text-zinc-950' : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500'}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 font-mono text-[10px] uppercase text-zinc-400">
                  <tr>
                    <th className="p-2">Subsystem</th>
                    <th className="p-2">Component</th>
                    <th className="p-2">Vendor / Part No.</th>
                    <th className="p-2">Lead</th>
                    <th className="p-2 text-right">Est. Cost (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900">
                  {visibleBom.map(item => (
                    <tr key={item.subsystem} className="hover:bg-zinc-900/40">
                      <td className="p-2 font-mono text-[11px] font-bold text-cyan-300">{item.subsystem}</td>
                      <td className="p-2 text-zinc-200">{item.desc}</td>
                      <td className="p-2 font-mono text-[11px] text-zinc-400">{item.vendor}</td>
                      <td className="p-2 font-mono text-[11px] text-zinc-400">{item.lead}</td>
                      <td className="p-2 text-right font-mono text-zinc-100">{item.cost}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 font-mono text-[11px] sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-zinc-800 border-l-4 border-l-cyan-400 bg-black/40 p-2.5">
                <div className="font-bold text-cyan-400">WEEKS 1–4 // PO ISSUANCE</div>
                <p className="mt-1 font-sans text-zinc-300">Issue POs for Polytec 3D SLDV, Lesker TVAC, Pfeiffer Turbo, and custom OFHC Copper Spheres.</p>
              </div>
              <div className="rounded-lg border border-zinc-800 border-l-4 border-l-amber-400 bg-black/40 p-2.5">
                <div className="font-bold text-amber-400">WEEKS 5–8 // INFRASTRUCTURE</div>
                <p className="mt-1 font-sans text-zinc-300">Install Newport table, 25 mm OFHC star ground bus, Keysight VNA, and assemble LC tuning box.</p>
              </div>
              <div className="rounded-lg border border-zinc-800 border-l-4 border-l-purple-400 bg-black/40 p-2.5">
                <div className="font-bold text-purple-400">WEEKS 9–12 // TVAC BUILD</div>
                <p className="mt-1 font-sans text-zinc-300">Helium leak-check TVAC to &lt;10⁻⁶ Torr; mount Invar cage, silica suspension, and PZT-8 array.</p>
              </div>
              <div className="rounded-lg border border-zinc-800 border-l-4 border-l-emerald-400 bg-black/40 p-2.5">
                <div className="font-bold text-emerald-400">WEEKS 13–18 // GATE 1 RUNS</div>
                <p className="mt-1 font-sans text-zinc-300">Co-align 1550 nm 3D SLDV beams (&lt;50 µm spot), tune S11 &lt;-25 dB at 230+ kHz, archive HDF5.</p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Scientific Honesty Footer Note */}
      <div className="flex items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2 text-[11px] text-zinc-400">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-400" />
        <span>
          <strong>Educational Simulation Notice:</strong> All overdrive excitations, 3D SLDV displacements, and locational tensor (δΛ) metrics are synthetic models for protocol training and metrology engineering. They do not represent physical hardware energization or verified experimental evidence.
        </span>
      </div>
    </div>
  );
}
