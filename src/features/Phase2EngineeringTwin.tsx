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
 *  - Phase2TwinVisual()       stylized (NOT photorealistic) lab twin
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

// ------------------------------------------------- digital twin visual
type TwinView = "front" | "top" | "detail" | "isometric";
type HotspotId = "sphere" | "cube" | "ldv" | "chamber" | "scope" | "bench" | "pump";

interface Hotspot {
  id: HotspotId; name: string; x: number; y: number;
  role: string; fidelity: string; caution: string;
}

const HOTSPOTS: Hotspot[] = [
  { id: "sphere", name: "Sphere (test mass)", x: 400, y: 215,
    role: "Simulator geometry: radius / density / modulus inputs drive mass and modelled modal frequency.",
    fidelity: "Stylized radial-gradient shading only — surface finish, coating and defects are NOT represented.",
    caution: "No real sphere dimension or material is claimed here." },
  { id: "cube", name: "Cube frame / reference", x: 478, y: 150,
    role: "Visual reference frame around the sphere (sphere-in-cube motif) for orientation and scale reading.",
    fidelity: "Wireframe stylization; frame stiffness / mounting compliance NOT modelled.",
    caution: "Do not infer tolerances from this drawing." },
  { id: "ldv", name: "LDV (laser Doppler vibrometer)", x: 150, y: 205,
    role: "Simulator linkage: distance, laser power and noise-floor assumptions set modelled SNR; beam shows line of sight.",
    fidelity: "Beam is a stylized dashed line; speckle, alignment and decoder settings NOT represented.",
    caution: "Check real instrument laser class and site safety rules separately." },
  { id: "chamber", name: "Vacuum / environmental chamber", x: 400, y: 105,
    role: "Context for pressure / temperature inputs; no gas damping or thermal model is coupled to it.",
    fidelity: "Transparent-box stylization; seals, feedthroughs, windows and pumping NOT represented.",
    caution: "Pressure value in the model does not change damping (known omission)." },
  { id: "scope", name: "Oscilloscope / DAQ", x: 640, y: 215,
    role: "Waveform is illustrative; sample-rate input drives the Nyquist validation warning.",
    fidelity: "Sine trace is decorative, NOT simulated measurement data.",
    caution: "Never read amplitudes/frequencies off this trace." },
  { id: "bench", name: "Optical bench", x: 400, y: 330,
    role: "Ground reference; bench isolation / vibration environment is not modelled.",
    fidelity: "Gradient slab with hole pattern suggestion only.",
    caution: "Ambient vibration must be measured, not assumed from this visual." },
  { id: "pump", name: "Pump / services (context)", x: 620, y: 330,
    role: "Context prop indicating chamber services exist in a real lab layout.",
    fidelity: "Generic box-and-hose stylization; no pump model is simulated.",
    caution: "No pumping speed, ultimate pressure, or outgassing claim." },
];

const VIEW_CONFIG: Record<TwinView, { label: string; transform: string; caption: string }> = {
  front:     { label: "Front",     transform: "translate(0 0) scale(1 1)",
               caption: "Front elevation: LDV line-of-sight horizontal, chamber centred on bench." },
  top:       { label: "Top",       transform: "translate(400 210) scale(1 0.55) translate(-400 -210)",
               caption: "Top-down (vertically compressed): check LDV–sphere–scope alignment in plan." },
  detail:    { label: "Detail",    transform: "translate(-400 -215) scale(2) translate(200 110)",
               caption: "Detail zoom on sphere-in-cube: beam spot and frame corners enlarged (stylized)." },
  isometric: { label: "Isometric", transform: "translate(60 30) skewY(-6) scale(0.92 0.92)",
               caption: "Isometric-style skew: depth cueing for bench layout discussion only." },
};

export function Phase2TwinVisual(): React.ReactElement {
  const [view, setView] = useState<TwinView>("front");
  const [labelsOn, setLabelsOn] = useState(true);
  const [selected, setSelected] = useState<Hotspot>(HOTSPOTS[0]);
  const cfg = VIEW_CONFIG[view];

  return (
    <section aria-label="Phase 2 digital twin visual" className="space-y-3 text-zinc-100">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Digital Twin — Realistic Lab (Stylized)</h2>
          <p className="text-sm text-amber-300">
            Stylized CSS/SVG illustration — NOT photorealistic, NOT to scale,
            NOT measurement data.
          </p>
        </div>
        <button type="button" className={btnCls} aria-pressed={labelsOn}
          onClick={() => setLabelsOn((v) => !v)}>
          Labels: {labelsOn ? "On" : "Off"}
        </button>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Camera view">
        {(Object.keys(VIEW_CONFIG) as TwinView[]).map((v) => (
          <button key={v} type="button" aria-pressed={view === v}
            className={view === v
              ? "rounded bg-cyan-700 border border-cyan-400 px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-300"
              : btnCls}
            onClick={() => setView(v)}>
            {VIEW_CONFIG[v].label} view
          </button>
        ))}
      </div>
      <p className="text-sm text-zinc-300" aria-live="polite">{cfg.caption}</p>

      <div className="rounded-xl border border-zinc-800 overflow-hidden bg-gradient-to-b from-zinc-900 via-zinc-950 to-black">
        <svg viewBox="0 0 800 420" className="w-full h-auto block" role="img"
          aria-label={`Stylized lab scene, ${cfg.label} view: bench, chamber with sphere in cube, LDV beam, oscilloscope`}>
          <defs>
            <radialGradient id="p2-sphere" cx="35%" cy="30%" r="80%">
              <stop offset="0%" stopColor="#f8fafc" /><stop offset="35%" stopColor="#94a3b8" />
              <stop offset="75%" stopColor="#334155" /><stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
            <linearGradient id="p2-bench" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#52525b" /><stop offset="100%" stopColor="#18181b" />
            </linearGradient>
            <linearGradient id="p2-metal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#d4d4d8" /><stop offset="50%" stopColor="#71717a" />
              <stop offset="100%" stopColor="#27272a" />
            </linearGradient>
            <linearGradient id="p2-glass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0e7490" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="p2-light" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#fef9c3" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="p2-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#000" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#000" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* wall + overhead lighting cone */}
          <rect x="0" y="0" width="800" height="420" fill="#09090b" />
          <polygon points="330,0 470,0 560,330 240,330" fill="url(#p2-light)" />
          <rect x="340" y="6" width="120" height="10" rx="5" fill="#fde68a" opacity="0.9" />

          <g transform={cfg.transform} style={{ transition: "transform 400ms ease" }}>
            {/* shadows */}
            <ellipse cx="400" cy="338" rx="170" ry="16" fill="url(#p2-shadow)" />
            <ellipse cx="150" cy="300" rx="80" ry="10" fill="url(#p2-shadow)" />
            <ellipse cx="645" cy="300" rx="85" ry="10" fill="url(#p2-shadow)" />

            {/* bench */}
            <rect x="60" y="318" width="680" height="26" rx="4" fill="url(#p2-bench)" stroke="#3f3f46" />
            {Array.from({ length: 16 }, (_, i) => (
              <circle key={i} cx={90 + i * 42} cy="331" r="3" fill="#09090b" opacity="0.7" />
            ))}
            <rect x="90" y="344" width="18" height="58" fill="#27272a" />
            <rect x="692" y="344" width="18" height="58" fill="#27272a" />

            {/* chamber */}
            <rect x="285" y="88" width="230" height="232" rx="10"
              fill="url(#p2-glass)" stroke="#67e8f9" strokeOpacity="0.55" strokeWidth="2" />
            <line x1="285" y1="88" x2="330" y2="60" stroke="#155e75" strokeWidth="2" />
            <line x1="515" y1="88" x2="560" y2="60" stroke="#155e75" strokeWidth="2" />
            <rect x="330" y="48" width="230" height="14" rx="4" fill="url(#p2-metal)" opacity="0.8" />
            {/* chamber reflection streak */}
            <polygon points="310,100 345,100 300,310 285,310" fill="#fff" opacity="0.06" />

            {/* cube frame (front + offset back face = depth cue) */}
            <g stroke="#22d3ee" strokeWidth="2.5" fill="none" opacity="0.95">
              <rect x="338" y="148" width="124" height="124" />
              <rect x="362" y="126" width="124" height="124" opacity="0.55" />
              <line x1="338" y1="148" x2="362" y2="126" /><line x1="462" y1="148" x2="486" y2="126" />
              <line x1="338" y1="272" x2="362" y2="250" /><line x1="462" y1="272" x2="486" y2="250" />
            </g>
            {/* sphere */}
            <circle cx="400" cy="210" r="52" fill="url(#p2-sphere)" stroke="#e2e8f0" strokeOpacity="0.35" />
            <ellipse cx="380" cy="188" rx="16" ry="10" fill="#fff" opacity="0.75" transform="rotate(-25 380 188)" />
            {/* support stem */}
            <rect x="394" y="262" width="12" height="56" fill="url(#p2-metal)" />

            {/* LDV + beam */}
            <rect x="92" y="172" width="104" height="66" rx="8" fill="url(#p2-metal)" stroke="#a1a1aa" />
            <rect x="104" y="186" width="52" height="22" rx="3" fill="#082f2e" />
            <text x="110" y="201" fontSize="11" fill="#5eead4" fontFamily="monospace">LDV</text>
            <circle cx="196" cy="205" r="9" fill="#111827" stroke="#f87171" strokeWidth="2" />
            <rect x="128" y="238" width="14" height="80" fill="#3f3f46" />
            <line x1="205" y1="205" x2="352" y2="208" stroke="#ef4444" strokeWidth="2.5"
              strokeDasharray="7 5" opacity="0.95" />
            <circle cx="352" cy="208" r="5" fill="#fca5a5" />
            <circle cx="352" cy="208" r="11" fill="#ef4444" opacity="0.25" />

            {/* oscilloscope / DAQ */}
            <rect x="575" y="168" width="140" height="92" rx="8" fill="url(#p2-metal)" stroke="#a1a1aa" />
            <rect x="588" y="180" width="92" height="62" rx="4" fill="#022c22" stroke="#134e4a" />
            <polyline fill="none" stroke="#34d399" strokeWidth="2"
              points="590,211 605,211 615,190 628,232 640,196 652,224 662,211 678,211" />
            <circle cx="696" cy="192" r="7" fill="#27272a" stroke="#d4d4d8" />
            <circle cx="696" cy="216" r="7" fill="#27272a" stroke="#d4d4d8" />
            <rect x="632" y="260" width="14" height="58" fill="#3f3f46" />
            <path d="M575 240 C 540 280, 520 250, 515 220" fill="none" stroke="#52525b" strokeWidth="3" />

            {/* pump prop */}
            <rect x="578" y="300" width="92" height="20" rx="5" fill="#3f3f46" stroke="#71717a" />
            <path d="M620 300 C 600 270, 545 285, 518 300" fill="none" stroke="#71717a" strokeWidth="4" />

            {/* labels */}
            {labelsOn && (
              <g fontSize="12" fill="#e4e4e7" fontFamily="sans-serif">
                <text x="92" y="162">LDV</text>
                <text x="352" y="80">Chamber</text>
                <text x="466" y="142">Cube frame</text>
                <text x="368" y="292">Sphere</text>
                <text x="588" y="158">Scope / DAQ</text>
                <text x="360" y="362">Optical bench</text>
                <text x="578" y="292">Pump (context)</text>
                <text x="232" y="196" fill="#fca5a5">beam</text>
              </g>
            )}

            {/* hotspot markers (clickable, keyboard-focusable) */}
            {HOTSPOTS.map((h) => (
              <g key={h.id} role="button" tabIndex={0}
                aria-label={`Inspect ${h.name}`}
                aria-pressed={selected.id === h.id}
                style={{ cursor: "pointer" }}
                onClick={() => setSelected(h)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(h); }
                }}>
                <circle cx={h.x} cy={h.y} r="13"
                  fill={selected.id === h.id ? "#0891b2" : "#18181b"}
                  fillOpacity="0.88" stroke="#22d3ee" strokeWidth="2" />
                <text x={h.x} y={h.y + 4} textAnchor="middle" fontSize="11"
                  fill="#fff" fontWeight="bold" pointerEvents="none">
                  {HOTSPOTS.indexOf(h) + 1}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>

      {/* hotspot buttons (primary accessible control) */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Instrument hotspots">
        {HOTSPOTS.map((h, i) => (
          <button key={h.id} type="button" aria-pressed={selected.id === h.id}
            className={selected.id === h.id
              ? "rounded bg-cyan-700 border border-cyan-400 px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-300"
              : btnCls}
            onClick={() => setSelected(h)}>
            {i + 1}. {h.name}
          </button>
        ))}
      </div>

      {/* detail readout */}
      <article className={cardCls} aria-live="polite" aria-label="Instrument detail readout">
        <h3 className="font-semibold text-cyan-200">{selected.name}</h3>
        <p className="text-sm"><span className="text-zinc-400">Role / simulator linkage:</span> {selected.role}</p>
        <p className="text-sm"><span className="text-zinc-400">Fidelity limit:</span> {selected.fidelity}</p>
        <p className="text-sm text-amber-200"><span className="text-zinc-400">Caution:</span> {selected.caution}</p>
        <p className="text-xs text-zinc-500">
          View: {cfg.label} · Labels {labelsOn ? "on" : "off"} · Stylized illustration,
          not photorealistic, not to scale, no measurement data.
        </p>
      </article>
    </section>
  );
}

export default Phase2EngineeringTwin;
