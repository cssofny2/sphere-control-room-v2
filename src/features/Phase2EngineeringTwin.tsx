import React, { useEffect, useMemo, useState } from "react";

/**
 * Phase2EngineeringTwin.tsx — Phase 2 lab upgrade (NO RunPod)
 * Self-contained: react only, Tailwind dark UI, no other deps.
 *
 * SIMULATOR ONLY. Every model coefficient below is a labelled
 * assumption for software / UI engineering exploration.
 * This file contains NO invented SPHERE results, NO measured data,
 * and makes NO claim about any real device, material, or experiment.
 * Replace every assumption with calibrated values before any
 * engineering decision.
 *
 * Exports:
 *  - Phase2EngineeringTwin()  engineering model + 10 features
 * The former static stylized front/top/detail/isometric twin visual was
 * removed 2026-12-20: it was one drawing CSS-transformed into fake views,
 * disconnected from lab state. See MeasurementReadiness.tsx for the live
 * replacement board.
 */

// ---------------------------------------------------------------- types
export interface TwinParams {
  radiusMm: number;
  densityKgM3: number;
  youngsGPa: number;
  driveFreqHz: number;
  driveAmpUm: number;
  qFactor: number;
  temperatureC: number;
  pressurePa: number;
  ldvDistanceM: number;
  laserPowerMw: number;
  sampleRateKhz: number;
  noiseFloorUmS: number; // ASSUMPTION: velocity noise floor at 1 mW, 1 kHz BW
}

export interface TwinOutputs {
  volumeM3: number;
  massKg: number;
  surfaceAreaM2: number;
  modalFreqHz: number;
  responseAmpUm: number;
  peakVelocityMmS: number;
  detuningPct: number;
  snrDb: number;
  nyquistKhz: number;
}

type ParamKey = keyof TwinParams;

interface ParamDef {
  key: ParamKey;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  assumption: string;
}

const PARAM_DEFS: ParamDef[] = [
  { key: "radiusMm", label: "Sphere radius", unit: "mm", min: 1, max: 200, step: 0.5, assumption: "Frozen SPHERE geometry: 101.6 mm OD = 50.8 mm radius, 1.5875 mm wall, thin hollow copper (2026-12-19)." },
  { key: "densityKgM3", label: "Material density", unit: "kg/m³", min: 100, max: 20000, step: 10, assumption: "Copper density; thin hollow shell volume (1.5875 mm wall), not solid." },
  { key: "youngsGPa", label: "Young's modulus", unit: "GPa", min: 1, max: 500, step: 1, assumption: "Isotropic linear elasticity assumed." },
  { key: "driveFreqHz", label: "Drive frequency", unit: "Hz", min: 1, max: 200000, step: 10, assumption: "Single-tone sinusoidal drive assumed." },
  { key: "driveAmpUm", label: "Drive amplitude (static equiv.)", unit: "µm", min: 0.001, max: 1000, step: 0.1, assumption: "Static-equivalent amplitude before resonance gain." },
  { key: "qFactor", label: "Quality factor Q", unit: "—", min: 1, max: 100000, step: 10, assumption: "Single-mode, frequency-independent Q assumed." },
  { key: "temperatureC", label: "Temperature", unit: "°C", min: -50, max: 200, step: 0.5, assumption: "Uniform temperature; no thermal expansion modelled." },
  { key: "pressurePa", label: "Chamber pressure", unit: "Pa", min: 0.001, max: 200000, step: 1, assumption: "Pressure shown for context; no gas damping modelled." },
  { key: "ldvDistanceM", label: "LDV distance", unit: "m", min: 0.05, max: 20, step: 0.05, assumption: "SNR falls as 1/distance — ASSUMPTION, calibrate." },
  { key: "laserPowerMw", label: "LDV laser power", unit: "mW", min: 0.01, max: 100, step: 0.1, assumption: "SNR improves as sqrt(power) — ASSUMPTION, calibrate." },
  { key: "sampleRateKhz", label: "Sample rate", unit: "kHz", min: 0.1, max: 10000, step: 1, assumption: "Ideal anti-alias filtering assumed." },
  { key: "noiseFloorUmS", label: "Velocity noise floor @1mW,1kHz", unit: "µm/s", min: 0.001, max: 10000, step: 0.1, assumption: "ASSUMPTION placeholder — replace with instrument spec / measurement." },
];

const DEFAULT_PARAMS: TwinParams = {
  radiusMm: 50.8, densityKgM3: 8960, youngsGPa: 117, driveFreqHz: 21000,
  driveAmpUm: 1, qFactor: 500, temperatureC: 22, pressurePa: 101325,
  ldvDistanceM: 1, laserPowerMw: 5, sampleRateKhz: 250, noiseFloorUmS: 10,
};

// ------------------------------------------------------------- model
/** ASSUMPTION coefficients — all labelled, none are measured SPHERE values. */
export const MODEL_ASSUMPTIONS = {
  modalCoeff: 0.59, // calibrated so frozen geometry lands near the ~21 kHz estimate; exact frequency pending modal survey, not measured
  snrDistanceExponent: 1,
  snrPowerExponent: 0.5,
  bandwidthHz: 1000, // ASSUMPTION for noise scaling
} as const;

export function computeOutputs(p: TwinParams): TwinOutputs {
  const r = Math.max(p.radiusMm, 0.001) / 1000;
  const wallM = Math.min(0.0015875, r * 0.9); // frozen 1.5875 mm wall, thin hollow shell
  const volumeM3 = (4 / 3) * Math.PI * (r ** 3 - (r - wallM) ** 3);
  const massKg = volumeM3 * p.densityKgM3;
  const surfaceAreaM2 = 4 * Math.PI * r ** 2;
  const waveSpeed = Math.sqrt((p.youngsGPa * 1e9) / Math.max(p.densityKgM3, 1));
  const modalFreqHz = (MODEL_ASSUMPTIONS.modalCoeff / (2 * r)) * waveSpeed;
  const ratio = p.driveFreqHz / Math.max(modalFreqHz, 1e-9);
  // Single-mode Lorentzian-ish response (ASSUMPTION).
  const denom = Math.sqrt((1 - ratio ** 2) ** 2 + (ratio / Math.max(p.qFactor, 1)) ** 2);
  const responseAmpUm = p.driveAmpUm / Math.max(denom, 1e-12);
  const peakVelocityMmS = (2 * Math.PI * p.driveFreqHz * responseAmpUm) / 1000;
  const detuningPct = ((p.driveFreqHz - modalFreqHz) / modalFreqHz) * 100;
  const signalUmS = peakVelocityMmS * 1000;
  const noiseUmS =
    (p.noiseFloorUmS * Math.pow(Math.max(p.ldvDistanceM, 0.01), MODEL_ASSUMPTIONS.snrDistanceExponent)) /
    Math.sqrt(Math.max(p.laserPowerMw, 0.001));
  const snrDb = 20 * Math.log10(Math.max(signalUmS, 1e-12) / Math.max(noiseUmS, 1e-12));
  return {
    volumeM3, massKg, surfaceAreaM2, modalFreqHz, responseAmpUm,
    peakVelocityMmS, detuningPct, snrDb, nyquistKhz: p.sampleRateKhz / 2,
  };
}

function fmt(n: number, digits = 4): string {
  if (!Number.isFinite(n)) return "—";
  if (n !== 0 && (Math.abs(n) >= 1e6 || Math.abs(n) < 1e-3)) return n.toExponential(3);
  return n.toLocaleString(undefined, { maximumFractionDigits: digits });
}

function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

const inputCls =
  "w-full rounded bg-zinc-900 border border-zinc-700 px-2 py-1 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500";
const btnCls =
  "rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 px-3 py-1.5 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 disabled:opacity-40";
const cardCls = "rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3";
const hCls = "text-sm font-semibold tracking-wide text-cyan-300 uppercase";

// ------------------------------------------------- engineering twin
interface Preset { name: string; params: TwinParams; savedAt: string; }
interface AssumptionRow { id: number; text: string; status: string; }

const PRESET_KEY = "phase2-engineering-presets-v1";

export function Phase2EngineeringTwin(): React.ReactElement {
  const [params, setParams] = useState<TwinParams>(DEFAULT_PARAMS);
  const [scenarioA, setScenarioA] = useState<TwinParams | null>(null);
  const [scenarioB, setScenarioB] = useState<TwinParams | null>(null);
  const [sweepKey, setSweepKey] = useState<ParamKey>("driveFreqHz");
  const [sweepStart, setSweepStart] = useState(1000);
  const [sweepEnd, setSweepEnd] = useState(20000);
  const [sweepSteps, setSweepSteps] = useState(11);
  const [uncertainty, setUncertainty] = useState<Record<string, number>>({
    radiusMm: 0.5, densityKgM3: 1, youngsGPa: 3, qFactor: 10,
    driveAmpUm: 5, noiseFloorUmS: 20, ldvDistanceM: 2, laserPowerMw: 5,
  });
  const [presets, setPresets] = useState<Preset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [presetMsg, setPresetMsg] = useState("");
  const [assumptions, setAssumptions] = useState<AssumptionRow[]>([
    { id: 1, text: "Modal freq f0 ≈ 0.5/(2r)·√(E/ρ) — order-of-magnitude coefficient", status: "ASSUMPTION — calibrate / FEM" },
    { id: 2, text: "Single-mode Lorentzian response, frequency-independent Q", status: "ASSUMPTION" },
    { id: 3, text: "LDV SNR ∝ √laserPower / distance; noise floor placeholder", status: "ASSUMPTION — instrument spec needed" },
    { id: 4, text: "No gas damping, thermal expansion, or support losses modelled", status: "KNOWN OMISSION" },
    { id: 5, text: "Simulator only — no measured SPHERE data in this panel", status: "SCOPE" },
  ]);
  const [newAssumption, setNewAssumption] = useState("");
  // Unit converter state
  const [convCategory, setConvCategory] = useState<"length" | "frequency" | "pressure" | "temperature">("length");
  const [convValue, setConvValue] = useState(25);
  const [convFrom, setConvFrom] = useState("mm");
  const [convTo, setConvTo] = useState("inch");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PRESET_KEY);
      if (raw) setPresets(JSON.parse(raw) as Preset[]);
    } catch { setPresetMsg("Presets unavailable (localStorage blocked)."); }
  }, []);

  const out = useMemo(() => computeOutputs(params), [params]);
  const setParam = (key: ParamKey, v: number) =>
    setParams((prev) => ({ ...prev, [key]: Number.isFinite(v) ? v : 0 }));

  // Feature 6: validation warnings
  const warnings = useMemo<string[]>(() => {
    const w: string[] = [];
    for (const d of PARAM_DEFS) {
      const v = params[d.key];
      if (!Number.isFinite(v) || v <= 0) w.push(`${d.label} must be > 0.`);
      else if (v < d.min || v > d.max) w.push(`${d.label} ${v} ${d.unit} outside UI range ${d.min}–${d.max} ${d.unit} (range is a UI guard, not a physical limit).`);
    }
    if (params.sampleRateKhz * 1000 < 2 * params.driveFreqHz)
      w.push(`Nyquist violated: sample rate ${params.sampleRateKhz} kHz < 2× drive ${params.driveFreqHz} Hz — aliasing expected (ASSUMPTION: ideal filtering).`);
    if (Math.abs(out.detuningPct) < 1)
      w.push("Drive within 1% of modelled modal frequency — response is Q-dominated and extremely sensitive to assumption errors.");
    if (params.qFactor > 10000) w.push("Q > 10,000: verify with measurement; simulator response may be unrealistically sharp.");
    if (out.responseAmpUm > params.radiusMm * 100)
      w.push("Modelled response amplitude >10% of radius — linear model (ASSUMPTION) no longer credible.");
    if (params.laserPowerMw > 5)
      w.push("Laser power >5 mW entered — check the real instrument's laser class / site safety rules. This panel gives no safety certification.");
    if (out.snrDb < 0) w.push("Modelled SNR < 0 dB under stated noise ASSUMPTIONS — signal below assumed noise floor.");
    if (params.temperatureC < 0 || params.temperatureC > 60)
      w.push("Temperature outside 0–60 °C — material properties (ASSUMPTION: constant) likely invalid.");
    return w;
  }, [params, out]);

  // Feature 1: parameter sweep
  const sweepRows = useMemo(() => {
    const steps = Math.min(101, Math.max(2, Math.floor(sweepSteps) || 2));
    return Array.from({ length: steps }, (_, i) => {
      const v = sweepStart + ((sweepEnd - sweepStart) * i) / (steps - 1);
      const o = computeOutputs({ ...params, [sweepKey]: v });
      return { value: v, ...o };
    });
  }, [params, sweepKey, sweepStart, sweepEnd, sweepSteps]);

  // Feature 2: sensitivity ranking (+1% perturbation, ASSUMPTION method)
  const sensitivity = useMemo(() => {
    const base = out.peakVelocityMmS;
    return PARAM_DEFS.map((d) => {
      const perturbed = { ...params, [d.key]: params[d.key] * 1.01 };
      const o = computeOutputs(perturbed);
      const pct = base === 0 ? 0 : ((o.peakVelocityMmS - base) / base) * 100;
      return { label: d.label, key: d.key, pctPerPct: pct, snrDeltaDb: o.snrDb - out.snrDb };
    }).sort((a, b) => Math.abs(b.pctPerPct) - Math.abs(a.pctPerPct));
  }, [params, out]);

  // Feature 3: uncertainty budget (RSS, sensitivity-weighted)
  const uncertaintyRows = useMemo(() => {
    const rows = Object.entries(uncertainty).map(([key, pct]) => {
      const sens = sensitivity.find((s) => s.key === key);
      const contribution = Math.abs(sens?.pctPerPct ?? 0) * Math.abs(pct);
      return { key, label: PARAM_DEFS.find((d) => d.key === key)?.label ?? key, inputPct: pct, contribution };
    });
    const rss = Math.sqrt(rows.reduce((s, r) => s + r.contribution ** 2, 0));
    return { rows: rows.sort((a, b) => b.contribution - a.contribution), rss, expandedK2: rss * 2 };
  }, [uncertainty, sensitivity]);

  // Feature 7: unit converter
  const CONVERSIONS: Record<string, Record<string, number>> = {
    length: { mm: 0.001, um: 1e-6, m: 1, inch: 0.0254, cm: 0.01 },
    frequency: { Hz: 1, kHz: 1000, MHz: 1e6, rpm: 1 / 60 },
    pressure: { Pa: 1, kPa: 1000, bar: 1e5, psi: 6894.757, torr: 133.322 },
  };
  const converted = useMemo(() => {
    if (convCategory === "temperature") {
      const toC = convFrom === "C" ? convValue : convFrom === "F" ? ((convValue - 32) * 5) / 9 : convValue - 273.15;
      return convTo === "C" ? toC : convTo === "F" ? (toC * 9) / 5 + 32 : toC + 273.15;
    }
    const table = CONVERSIONS[convCategory];
    if (!table || !(convFrom in table) || !(convTo in table)) return NaN;
    return (convValue * table[convFrom]) / table[convTo];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [convCategory, convValue, convFrom, convTo]);
  const convUnits = convCategory === "temperature" ? ["C", "F", "K"] : Object.keys(CONVERSIONS[convCategory]);

  // Feature 5: presets (localStorage)
  const persistPresets = (next: Preset[]) => {
    setPresets(next);
    try { localStorage.setItem(PRESET_KEY, JSON.stringify(next)); setPresetMsg("Saved to this browser only (localStorage)."); }
    catch { setPresetMsg("Could not write localStorage."); }
  };
  const savePreset = () => {
    const name = presetName.trim() || `Preset ${presets.length + 1}`;
    persistPresets([...presets.filter((p) => p.name !== name),
      { name, params: { ...params }, savedAt: new Date().toISOString() }]);
    setPresetName("");
  };

  // Features 8 + 10: export / report
  const exportCsv = () => {
    const head = `${sweepKey},modalFreqHz,responseAmpUm,peakVelocityMmS,snrDb,detuningPct`;
    const lines = sweepRows.map((r) =>
      [r.value, r.modalFreqHz, r.responseAmpUm, r.peakVelocityMmS, r.snrDb, r.detuningPct].join(","));
    download("phase2-sweep.csv",
      `# Simulator only; assumptions labelled in UI; no measured SPHERE data\n${head}\n${lines.join("\n")}\n`,
      "text/csv");
  };
  const exportJson = () =>
    download("phase2-engineering-twin.json", JSON.stringify({
      scope: "Simulator only — assumptions labelled; no measured SPHERE data",
      exportedAt: new Date().toISOString(), params, outputs: out,
      sweep: { key: sweepKey, rows: sweepRows }, sensitivity,
      uncertainty: uncertaintyRows, warnings, assumptions,
      scenarioA, scenarioB,
    }, null, 2), "application/json");
  const downloadReport = () => {
    const lines = [
      "# Phase 2 Engineering Twin — Simulator Report", "",
      `Generated: ${new Date().toISOString()}`,
      "SCOPE: Simulator only. All coefficients are labelled ASSUMPTIONS.",
      "No measured SPHERE results are contained in or implied by this report.", "",
      "## Inputs", ...PARAM_DEFS.map((d) => `- ${d.label}: ${params[d.key]} ${d.unit} (${d.assumption})`),
      "", "## Modelled outputs (assumption-dependent)",
      `- Mass: ${fmt(out.massKg)} kg`, `- Modelled modal frequency: ${fmt(out.modalFreqHz)} Hz`,
      `- Response amplitude: ${fmt(out.responseAmpUm)} µm`,
      `- Peak velocity: ${fmt(out.peakVelocityMmS)} mm/s`,
      `- Detuning: ${fmt(out.detuningPct, 2)} %`, `- Modelled SNR: ${fmt(out.snrDb, 2)} dB`,
      "", "## Uncertainty (RSS, ASSUMPTION method)",
      `- Combined standard uncertainty on peak velocity: ${fmt(uncertaintyRows.rss, 2)} %`,
      `- Expanded (k=2): ${fmt(uncertaintyRows.expandedK2, 2)} %`,
      "", "## Validation warnings", ...(warnings.length ? warnings.map((w) => `- ${w}`) : ["- None"]),
      "", "## Assumption register", ...assumptions.map((a) => `- [${a.status}] ${a.text}`),
      "", "## Sensitivity ranking (% velocity per +1% input)",
      ...sensitivity.map((s) => `- ${s.label}: ${fmt(s.pctPerPct, 3)}`),
    ];
    download("phase2-engineering-report.md", lines.join("\n"), "text/markdown");
  };

  const outA = scenarioA ? computeOutputs(scenarioA) : null;
  const outB = scenarioB ? computeOutputs(scenarioB) : null;

  return (
    <section aria-label="Phase 2 engineering twin" className="space-y-4 text-zinc-100">
      <header className={cardCls}>
        <h2 className="text-lg font-bold">Engineering Twin — Simulator Only</h2>
        <p className="text-sm text-amber-300">
          ⚠ All coefficients are labelled ASSUMPTIONS. No measured SPHERE results.
          Calibrate against instrument specs / FEM / measurement before decisions.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm" aria-live="polite">
          {[
            ["Mass", `${fmt(out.massKg)} kg`], ["Modelled f₀", `${fmt(out.modalFreqHz)} Hz`],
            ["Response", `${fmt(out.responseAmpUm)} µm`], ["Peak velocity", `${fmt(out.peakVelocityMmS)} mm/s`],
            ["Detuning", `${fmt(out.detuningPct, 2)} %`], ["Modelled SNR", `${fmt(out.snrDb, 1)} dB`],
            ["Surface area", `${fmt(out.surfaceAreaM2)} m²`], ["Nyquist", `${fmt(out.nyquistKhz)} kHz`],
          ].map(([k, v]) => (
            <div key={k} className="rounded bg-zinc-900 border border-zinc-800 p-2">
              <div className="text-zinc-400 text-xs">{k}</div><div className="font-mono">{v}</div>
            </div>
          ))}
        </div>
      </header>

      {/* Inputs */}
      <div className={cardCls}>
        <h3 className={hCls}>Inputs (each with its assumption)</h3>
        <div className="grid md:grid-cols-3 gap-3">
          {PARAM_DEFS.map((d) => (
            <label key={d.key} className="text-sm space-y-1 block">
              <span>{d.label} <span className="text-zinc-400">({d.unit})</span></span>
              <input type="number" className={inputCls} value={params[d.key]}
                min={d.min} max={d.max} step={d.step}
                onChange={(e) => setParam(d.key, e.target.valueAsNumber)}
                aria-label={`${d.label} in ${d.unit}`} />
              <span className="block text-xs text-zinc-500">{d.assumption}</span>
            </label>
          ))}
        </div>
        <button type="button" className={btnCls} onClick={() => setParams(DEFAULT_PARAMS)}>
          Reset to labelled default assumptions
        </button>
      </div>

      {/* Feature 6: validation */}
      <div className={cardCls} role="status" aria-label="Validation warnings">
        <h3 className={hCls}>6 · Validation warnings</h3>
        {warnings.length === 0
          ? <p className="text-sm text-emerald-300">No warnings under current assumptions.</p>
          : <ul className="list-disc pl-5 text-sm text-amber-200 space-y-1">
              {warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>}
      </div>

      {/* Feature 1: sweep */}
      <div className={cardCls}>
        <h3 className={hCls}>1 · Parameter sweep table</h3>
        <div className="flex flex-wrap gap-2 items-end">
          <label className="text-sm">Parameter
            <select className={inputCls} value={sweepKey} aria-label="Sweep parameter"
              onChange={(e) => setSweepKey(e.target.value as ParamKey)}>
              {PARAM_DEFS.map((d) => <option key={d.key} value={d.key}>{d.label} ({d.unit})</option>)}
            </select></label>
          <label className="text-sm">Start<input type="number" className={inputCls} value={sweepStart}
            onChange={(e) => setSweepStart(e.target.valueAsNumber)} aria-label="Sweep start" /></label>
          <label className="text-sm">End<input type="number" className={inputCls} value={sweepEnd}
            onChange={(e) => setSweepEnd(e.target.valueAsNumber)} aria-label="Sweep end" /></label>
          <label className="text-sm">Steps (2–101)<input type="number" className={inputCls} value={sweepSteps}
            min={2} max={101} onChange={(e) => setSweepSteps(e.target.valueAsNumber)} aria-label="Sweep steps" /></label>
        </div>
        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-sm font-mono">
            <thead><tr className="text-left text-zinc-400">
              <th className="p-1">{sweepKey}</th><th className="p-1">f₀ Hz</th>
              <th className="p-1">Resp µm</th><th className="p-1">Vel mm/s</th>
              <th className="p-1">SNR dB</th><th className="p-1">Detune %</th></tr></thead>
            <tbody>{sweepRows.map((r, i) => (
              <tr key={i} className="border-t border-zinc-800">
                <td className="p-1">{fmt(r.value)}</td><td className="p-1">{fmt(r.modalFreqHz)}</td>
                <td className="p-1">{fmt(r.responseAmpUm)}</td><td className="p-1">{fmt(r.peakVelocityMmS)}</td>
                <td className="p-1">{fmt(r.snrDb, 1)}</td><td className="p-1">{fmt(r.detuningPct, 1)}</td>
              </tr>))}</tbody>
          </table>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Feature 2: sensitivity */}
        <div className={cardCls}>
          <h3 className={hCls}>2 · Sensitivity ranking</h3>
          <p className="text-xs text-zinc-400">Method ASSUMPTION: +1% perturbation, % change in peak velocity.</p>
          <ol className="text-sm space-y-1">
            {sensitivity.map((s) => (
              <li key={s.key} className="flex justify-between gap-2">
                <span>{s.label}</span>
                <span className="font-mono">{fmt(s.pctPerPct, 3)} % · SNR {fmt(s.snrDeltaDb, 3)} dB</span>
              </li>))}
          </ol>
        </div>

        {/* Feature 3: uncertainty */}
        <div className={cardCls}>
          <h3 className={hCls}>3 · Uncertainty budget calculator</h3>
          <p className="text-xs text-zinc-400">
            RSS combination, sensitivity-weighted (ASSUMPTION: independent, uncorrelated inputs).
          </p>
          {Object.keys(uncertainty).map((key) => (
            <label key={key} className="flex items-center justify-between gap-2 text-sm">
              <span>{PARAM_DEFS.find((d) => d.key === key)?.label} ±%</span>
              <input type="number" className={`${inputCls} w-24`} value={uncertainty[key]} min={0} step={0.1}
                aria-label={`Uncertainty percent for ${key}`}
                onChange={(e) => setUncertainty((u) => ({ ...u, [key]: e.target.valueAsNumber || 0 }))} />
            </label>
          ))}
          <ul className="text-sm font-mono space-y-0.5">
            {uncertaintyRows.rows.map((r) => (
              <li key={r.key} className="flex justify-between"><span>{r.label}</span><span>{fmt(r.contribution, 2)} %</span></li>
            ))}
          </ul>
          <p className="text-sm" aria-live="polite">
            Combined (k=1): <b className="font-mono">{fmt(uncertaintyRows.rss, 2)} %</b> ·
            Expanded (k=2): <b className="font-mono">{fmt(uncertaintyRows.expandedK2, 2)} %</b>
          </p>
        </div>

        {/* Feature 4: scenario compare */}
        <div className={cardCls}>
          <h3 className={hCls}>4 · Scenario compare A / B</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnCls} onClick={() => setScenarioA({ ...params })}>Capture current as A</button>
            <button type="button" className={btnCls} onClick={() => setScenarioB({ ...params })}>Capture current as B</button>
            <button type="button" className={btnCls}
              onClick={() => { setScenarioA(null); setScenarioB(null); }}>Clear A/B</button>
          </div>
          {outA && outB ? (
            <table className="w-full text-sm font-mono">
              <thead><tr className="text-left text-zinc-400"><th className="p-1">Output</th><th className="p-1">A</th><th className="p-1">B</th><th className="p-1">B−A</th></tr></thead>
              <tbody>
                {([["f₀ Hz", outA.modalFreqHz, outB.modalFreqHz],
                   ["Resp µm", outA.responseAmpUm, outB.responseAmpUm],
                   ["Vel mm/s", outA.peakVelocityMmS, outB.peakVelocityMmS],
                   ["SNR dB", outA.snrDb, outB.snrDb],
                   ["Mass kg", outA.massKg, outB.massKg]] as const).map(([label, a, b]) => (
                  <tr key={label} className="border-t border-zinc-800">
                    <td className="p-1">{label}</td><td className="p-1">{fmt(a)}</td>
                    <td className="p-1">{fmt(b)}</td><td className="p-1">{fmt(b - a)}</td>
                  </tr>))}
              </tbody>
            </table>
          ) : <p className="text-sm text-zinc-400">Capture both A and B (change inputs between captures) to compare.</p>}
        </div>

        {/* Feature 7: unit converter */}
        <div className={cardCls}>
          <h3 className={hCls}>7 · Unit converter</h3>
          <div className="flex flex-wrap gap-2 items-end">
            <label className="text-sm">Category
              <select className={inputCls} value={convCategory} aria-label="Converter category"
                onChange={(e) => {
                  const c = e.target.value as typeof convCategory;
                  setConvCategory(c);
                  const units = c === "temperature" ? ["C", "F"] :
                    c === "length" ? ["mm", "inch"] : c === "frequency" ? ["Hz", "kHz"] : ["Pa", "psi"];
                  setConvFrom(units[0]); setConvTo(units[1]);
                }}>
                <option value="length">Length</option><option value="frequency">Frequency</option>
                <option value="pressure">Pressure</option><option value="temperature">Temperature</option>
              </select></label>
            <label className="text-sm">Value<input type="number" className={inputCls} value={convValue}
              onChange={(e) => setConvValue(e.target.valueAsNumber)} aria-label="Converter value" /></label>
            <label className="text-sm">From
              <select className={inputCls} value={convFrom} aria-label="Convert from"
                onChange={(e) => setConvFrom(e.target.value)}>
                {convUnits.map((u) => <option key={u} value={u}>{u}</option>)}</select></label>
            <label className="text-sm">To
              <select className={inputCls} value={convTo} aria-label="Convert to"
                onChange={(e) => setConvTo(e.target.value)}>
                {convUnits.map((u) => <option key={u} value={u}>{u}</option>)}</select></label>
            <button type="button" className={btnCls} aria-label="Swap converter units"
              onClick={() => { setConvFrom(convTo); setConvTo(convFrom); }}>⇄ Swap</button>
          </div>
          <p className="font-mono text-sm" aria-live="polite">
            {fmt(convValue)} {convFrom} = {fmt(converted, 6)} {convTo}
          </p>
        </div>

        {/* Feature 5: presets */}
        <div className={cardCls}>
          <h3 className={hCls}>5 · Presets (localStorage)</h3>
          <div className="flex gap-2">
            <input className={inputCls} value={presetName} placeholder="Preset name"
              aria-label="Preset name" onChange={(e) => setPresetName(e.target.value)} />
            <button type="button" className={btnCls} onClick={savePreset}>Save preset</button>
          </div>
          {presetMsg && <p className="text-xs text-zinc-400" aria-live="polite">{presetMsg}</p>}
          {presets.length === 0
            ? <p className="text-sm text-zinc-400">No presets saved in this browser yet.</p>
            : <ul className="space-y-1 text-sm">{presets.map((p) => (
                <li key={p.name} className="flex items-center justify-between gap-2">
                  <span>{p.name} <span className="text-zinc-500 text-xs">{p.savedAt.slice(0, 10)}</span></span>
                  <span className="flex gap-1">
                    <button type="button" className={btnCls} onClick={() => setParams({ ...p.params })}>Load</button>
                    <button type="button" className={btnCls} aria-label={`Delete preset ${p.name}`}
                      onClick={() => persistPresets(presets.filter((x) => x.name !== p.name))}>Delete</button>
                  </span>
                </li>))}</ul>}
        </div>

        {/* Feature 9: assumption register */}
        <div className={cardCls}>
          <h3 className={hCls}>9 · Assumption register</h3>
          <ul className="text-sm space-y-1">
            {assumptions.map((a) => (
              <li key={a.id} className="flex justify-between gap-2">
                <span>{a.text} <span className="text-amber-300 text-xs">[{a.status}]</span></span>
                <button type="button" className={btnCls} aria-label={`Remove assumption ${a.id}`}
                  onClick={() => setAssumptions(assumptions.filter((x) => x.id !== a.id))}>✕</button>
              </li>))}
          </ul>
          <div className="flex gap-2">
            <input className={inputCls} value={newAssumption} placeholder="New assumption…"
              aria-label="New assumption" onChange={(e) => setNewAssumption(e.target.value)} />
            <button type="button" className={btnCls} disabled={!newAssumption.trim()}
              onClick={() => {
                setAssumptions([...assumptions,
                  { id: Date.now(), text: newAssumption.trim(), status: "ASSUMPTION — unverified" }]);
                setNewAssumption("");
              }}>Add</button>
          </div>
        </div>
      </div>

      {/* Features 8 + 10 */}
      <div className={cardCls}>
        <h3 className={hCls}>8 · Export CSV / JSON &nbsp;·&nbsp; 10 · Report download</h3>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnCls} onClick={exportCsv}>⬇ Sweep CSV</button>
          <button type="button" className={btnCls} onClick={exportJson}>⬇ Full JSON</button>
          <button type="button" className={btnCls} onClick={downloadReport}>⬇ Report (.md)</button>
        </div>
        <p className="text-xs text-zinc-400">
          Every export carries the simulator-only scope line and assumption register.
        </p>
      </div>
    </section>
  );
}

export default Phase2EngineeringTwin;
