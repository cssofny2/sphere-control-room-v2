/**
 * Phase2SectionTools.tsx
 * Self-contained, src-ready panel of functional lab tools.
 * No imports beyond React. Tailwind utility classes only (dark lab UI).
 *
 * IMPORTANT / HONESTY LABEL: every calculator here is a planning
 * simulator driven solely by the numbers typed into the panel.
 * It contains no SPHERE measurements, no device telemetry and no
 * invented results. Exports/reports carry the same label.
 *
 * Usage:  <Phase2SectionTools section="ldv" />
 *         <Phase2SectionTools section="protocol" />   (aliases accepted)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

/* ------------------------------------------------------------------ types */
export type Phase2SectionKey =
  | "ldv"
  | "protocol"
  | "overdrive"
  | "runs"
  | "realistic"
  | "generic";

interface Preset {
  name: string;
  savedAt: string;
  params: Record<string, number>;
  notes: string;
  checked: boolean[];
}
interface RunEntry {
  id: string;
  label: string;
  value: number;
  at: string;
}
interface BlindRow {
  order: number;
  code: string;
  condition: string;
  repeat: number;
}
interface McResult {
  n: number;
  mean: number;
  sd: number;
  min: number;
  max: number;
  withinPct: number;
  bins: number[];
  binLo: number;
  binHi: number;
}
interface SectionConfig {
  title: string;
  blurb: string;
  checklist: string[];
  steps: string[];
  sweepX: string;
  sweepY: string;
  defaults: Record<string, number>;
  features: string[];
}

/* ---------------------------------------------------------------- helpers */
export function normalizePhase2Section(section: string): Phase2SectionKey {
  const s = (section || "").trim().toLowerCase().replace(/[\s_]+/g, "-");
  if (["ldv", "laser", "doppler", "velocimetry", "laser-doppler"].includes(s)) return "ldv";
  if (["protocol", "blind", "blinding", "randomized", "randomised", "procedure"].includes(s))
    return "protocol";
  if (["overdrive", "over-drive", "drive", "overdriving"].includes(s)) return "overdrive";
  if (["runs", "run", "run-log", "log", "trials"].includes(s)) return "runs";
  if (["realistic", "realism", "simulation", "sim", "monte-carlo", "error-budget", "calculator", "calculator-&-analysis"].includes(s))
    return "realistic";
  return "generic";
}

const COMMON_DEFAULTS: Record<string, number> = {
  nominal: 100, u1: 0.5, u2: 0.3, u3: 0.2, k: 2,
  driftRate: 0.1, durationH: 2, noiseRms: 0.05,
  aValue: 100, bValue: 103,
  sweepStart: 1, sweepEnd: 10, sweepSteps: 6, stepSeconds: 30,
};
const SHARED_FEATURES = [
  "Presets (localStorage)", "Session save/restore", "Timestamped annotations",
  "Checklist + progress", "Uncertainty (RSS) calculator", "Drift / noise calculator",
  "A/B compare", "Parameter sweep table + bars", "Export CSV / JSON",
  "Report generate / copy / download", "Replay / step timer", "Keyboard shortcuts",
];

const CONFIG: Record<Phase2SectionKey, SectionConfig> = {
  ldv: {
    title: "LDV tools",
    blurb: "Laser Doppler velocimetry planning calculators. Simulator only — enter your own optics values.",
    checklist: ["Laser warmed up / interlock checked", "Beam alignment verified", "Seed / target condition noted",
      "Photodetector gain recorded", "Reference velocity source identified", "Raw trace saved before analysis"],
    steps: ["Warm-up", "Align beams", "Acquire reference", "Acquire sample", "Save raw + notes"],
    sweepX: "Velocity (m/s)", sweepY: "Doppler freq (MHz)",
    defaults: { ...COMMON_DEFAULTS, sweepStart: 0.1, sweepEnd: 2, wavelengthNm: 632.8, thetaDeg: 10, dopplerMHz: 1.5, thetaErrDeg: 0.1 },
    features: [...SHARED_FEATURES, "LDV calibration: velocity from Doppler frequency", "Fringe spacing + angular uncertainty"],
  },
  protocol: {
    title: "Protocol tools",
    blurb: "Blinding, randomisation and sample-size planning. Simulator only — no subject/session data.",
    checklist: ["Hypothesis + primary outcome written", "Inclusion / exclusion criteria fixed", "Randomisation seed recorded",
      "Blind codes sealed from operator", "Stopping rule defined", "Analysis plan written before data"],
    steps: ["Brief operator", "Seal blind codes", "Run block 1", "Run block 2", "Unblind only after lock"],
    sweepX: "Repeats n", sweepY: "Std. error (sigma/sqrt n)",
    defaults: { ...COMMON_DEFAULTS, sweepStart: 2, sweepEnd: 30, sigma: 1, effectDelta: 0.5, zAlpha: 1.96, zPower: 0.84, repeats: 3, seed: 42 },
    features: [...SHARED_FEATURES, "Blind / randomised order generator (seeded)", "Sample-size planner (normal approx.)"],
  },
  overdrive: {
    title: "Overdrive tools",
    blurb: "Electrical / thermal planning estimates. Simulator only — verify against real ratings before driving hardware.",
    checklist: ["Device voltage / current ratings checked", "Current limit set on supply", "Heatsink / airflow in place",
      "Temperature sensor attached", "Abort threshold written down", "Ramp reviewed by second person"],
    steps: ["Inspect + limit set", "Ramp step 1", "Hold + log temp", "Ramp / hold", "Ramp down + inspect"],
    sweepX: "Voltage (V)", sweepY: "Power V^2/R (W)",
    defaults: { ...COMMON_DEFAULTS, sweepStart: 0, sweepEnd: 10, resistanceOhm: 50, voltageV: 5, currentLimitA: 0.2, thermalR: 8, dutyPct: 50, rampStartV: 0, rampEndV: 10, rampSteps: 6, dwellS: 10 },
    features: [...SHARED_FEATURES, "Power / current / temperature-rise estimator", "Ramp planner table + energy estimate"],
  },
  runs: {
    title: "Runs tools",
    blurb: "Manual run log with live summary statistics. Only values you type are stored (locally).",
    checklist: ["Run ID scheme agreed", "Ambient conditions noted", "Instrument zero / tare done",
      "Outlier rule defined in advance", "Raw files backed up", "Deviations logged, not deleted"],
    steps: ["Zero / tare", "Run A", "Run B", "Run C", "Review + back up"],
    sweepX: "Number of runs n", sweepY: "Std. error of mean",
    defaults: { ...COMMON_DEFAULTS, sweepStart: 1, sweepEnd: 20, runSigma: 1 },
    features: [...SHARED_FEATURES, "Run log: add / delete entries", "Run statistics + outlier flags (|z| > 2)"],
  },
  realistic: {
    title: "Calculator & analysis / error-budget tools",
    blurb: "Seeded Monte-Carlo and sensitivity planning. Simulator only — assumptions are yours to set.",
    checklist: ["Assumptions listed explicitly", "Distributions justified, not guessed silently", "Seed recorded for reproducibility",
      "Tolerance defined before running", "Sensitivity checked", "Simulator output never reported as measurement"],
    steps: ["State assumptions", "Set distributions", "Run simulation", "Check sensitivity", "Write up as simulation"],
    sweepX: "Influence quantity x", sweepY: "Total error sqrt(base^2+(s*x)^2)",
    defaults: { ...COMMON_DEFAULTS, sweepStart: 0, sweepEnd: 10, mcMean: 100, mcSigma: 2, mcN: 1000, mcSeed: 7, tolerance: 3, baseError: 0.5, sensitivity: 0.1 },
    features: [...SHARED_FEATURES, "Seeded Monte-Carlo + histogram (CSS bars)", "Sensitivity tornado (+/-20%)"],
  },
  generic: {
    title: "Section tools",
    blurb: "General lab calculators. Simulator only — enter your own values.",
    checklist: ["Goal written in one sentence", "Units checked", "Reference / calibration identified",
      "Raw data saved", "Assumptions noted", "Next step defined"],
    steps: ["Prepare", "Measure", "Check", "Record", "Review"],
    sweepX: "Input x", sweepY: "Scaled output",
    defaults: { ...COMMON_DEFAULTS, convertValue: 1000 },
    features: [...SHARED_FEATURES, "Unit converter", "List statistics (mean / SD / SEM)"],
  },
};

function fmt(n: number, digits = 4): string {
  if (!Number.isFinite(n)) return "—";
  if (n !== 0 && (Math.abs(n) < 0.001 || Math.abs(n) >= 1e7)) return n.toExponential(3);
  return n.toLocaleString(undefined, { maximumFractionDigits: digits });
}
function clampInt(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  return Math.min(hi, Math.max(lo, Math.round(n)));
}
/** Deterministic PRNG (mulberry32) so blind orders / Monte-Carlo are reproducible. */
function mulberry32(seed: number): () => number {
  let a = Math.floor(Math.abs(seed)) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function downloadText(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
function saveJson(key: string, value: unknown): boolean {
  try { window.localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

/* ------------------------------------------------------------- sub-panels */
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 shadow-sm">
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-cyan-300">{title}</h3>
      {children}
    </section>
  );
}
function NumField(props: {
  id: string; label: string; value: number; unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label htmlFor={props.id} className="block text-xs text-zinc-300">
      <span className="mb-1 block text-zinc-400">{props.label}{props.unit ? ` (${props.unit})` : ""}</span>
      <input
        id={props.id} type="number" step="any" value={Number.isFinite(props.value) ? props.value : ""}
        onChange={(e) => props.onChange(e.target.value === "" ? NaN : Number(e.target.value))}
        className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm text-zinc-100 outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
      />
    </label>
  );
}
function Btn(props: { onClick: () => void; children: ReactNode; tone?: "cyan" | "amber" | "zinc"; label?: string }) {
  const tone = props.tone === "amber"
    ? "border-amber-700 bg-amber-950/60 text-amber-200 hover:bg-amber-900/60"
    : props.tone === "zinc"
      ? "border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
      : "border-cyan-800 bg-cyan-950/60 text-cyan-200 hover:bg-cyan-900/60";
  return (
    <button type="button" aria-label={props.label} onClick={props.onClick}
      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${tone}`}>
      {props.children}
    </button>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-zinc-950/80 px-2 py-1.5">
      <div className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</div>
      <div className="font-mono text-sm text-zinc-100">{value}</div>
    </div>
  );
}

/* ------------------------------------------------------------------- main */
export function Phase2SectionTools({ section }: { section: string }) {
  const key = normalizePhase2Section(section);
  const cfg = CONFIG[key];
  const uid = `p2-${key}`;
  const presetKey = `phase2-tools:${key}:presets`;
  const sessionKey = `phase2-tools:${key}:session`;

  const [params, setParams] = useState<Record<string, number>>({ ...cfg.defaults });
  const [notes, setNotes] = useState("");
  const [checked, setChecked] = useState<boolean[]>(() => cfg.checklist.map(() => false));
  const [presets, setPresets] = useState<Preset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [status, setStatus] = useState("");
  const [report, setReport] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [abA, setAbA] = useState("A");
  const [abB, setAbB] = useState("B");
  const [conditions, setConditions] = useState("Control, Condition A, Condition B");
  const [blindRows, setBlindRows] = useState<BlindRow[]>([]);
  const [runLabel, setRunLabel] = useState("");
  const [runValue, setRunValue] = useState("");
  const [runs, setRuns] = useState<RunEntry[]>([]);
  const [mc, setMc] = useState<McResult | null>(null);
  const [convertFrom, setConvertFrom] = useState("mm");
  const [convertTo, setConvertTo] = useState("m");
  const [listText, setListText] = useState("10, 10.2, 9.8, 10.1");
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const firstRender = useRef(true);
  const elapsedRef = useRef(0);

  const p = useCallback((name: string): number => {
    const v = params[name];
    return typeof v === "number" ? v : NaN;
  }, [params]);
  const setParam = useCallback((name: string, v: number) => {
    setParams((prev) => ({ ...prev, [name]: v }));
  }, []);
  const say = useCallback((msg: string) => setStatus(msg), []);

  /* Reset + load presets whenever the section changes (not on every render). */
  useEffect(() => {
    setParams({ ...CONFIG[key].defaults });
    setChecked(CONFIG[key].checklist.map(() => false));
    setNotes(""); setReport(""); setBlindRows([]); setRuns([]); setMc(null);
    elapsedRef.current = 0; setElapsed(0); setRunning(false); setStepIdx(0);
    setPresets(loadJson<Preset[]>(presetKey, []));
    if (!firstRender.current) say(`Switched to ${CONFIG[key].title}.`);
    firstRender.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  /* Step / replay timer: ticks 1 s, auto-advances after stepSeconds. */
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const next = elapsedRef.current + 1;
      elapsedRef.current = next;
      setElapsed(next);
      const per = Math.max(1, Math.floor(p("stepSeconds")) || 30);
      if (next % per === 0) setStepIdx((s) => Math.min(CONFIG[key].steps.length - 1, s + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, key, p]);

  /* ------------------------------------------------------ derived calcs */
  const uncertainty = useMemo(() => {
    const combined = Math.sqrt(p("u1") ** 2 + p("u2") ** 2 + p("u3") ** 2);
    const expanded = Math.abs(p("k")) * combined;
    const relPct = p("nominal") !== 0 ? (expanded / Math.abs(p("nominal"))) * 100 : NaN;
    return { combined, expanded, relPct };
  }, [p]);

  const drift = useMemo(() => {
    const totalDrift = p("driftRate") * p("durationH");
    const peakNoise = 3 * Math.abs(p("noiseRms")); // ~3-sigma planning approx.
    const combined = Math.sqrt(totalDrift ** 2 + peakNoise ** 2);
    return { totalDrift, peakNoise, combined };
  }, [p]);

  const ab = useMemo(() => {
    const delta = p("bValue") - p("aValue");
    const pct = p("aValue") !== 0 ? (delta / Math.abs(p("aValue"))) * 100 : NaN;
    const ratio = p("aValue") !== 0 ? p("bValue") / p("aValue") : NaN;
    return { delta, pct, ratio };
  }, [p]);

  const sweepRows = useMemo(() => {
    const steps = clampInt(p("sweepSteps"), 2, 21);
    const start = p("sweepStart"); const end = p("sweepEnd");
    const rows: { x: number; y: number }[] = [];
    for (let i = 0; i < steps; i++) {
      const x = steps === 1 ? start : start + ((end - start) * i) / (steps - 1);
      let y = NaN;
      if (key === "ldv") {
        const half = ((p("thetaDeg") * Math.PI) / 180) / 2;
        y = (2 * x * Math.sin(half)) / (p("wavelengthNm") * 1e-9) / 1e6;
      } else if (key === "protocol") y = p("sigma") / Math.sqrt(Math.max(x, 1e-9));
      else if (key === "overdrive") y = (x * x) / p("resistanceOhm");
      else if (key === "runs") y = p("runSigma") / Math.sqrt(Math.max(x, 1e-9));
      else if (key === "realistic") y = Math.sqrt(p("baseError") ** 2 + (p("sensitivity") * x) ** 2);
      else y = start !== 0 ? (p("nominal") * x) / start : NaN;
      rows.push({ x, y });
    }
    const maxY = Math.max(...rows.map((r) => (Number.isFinite(r.y) ? Math.abs(r.y) : 0)), 1e-12);
    return rows.map((r) => ({ ...r, barPct: Number.isFinite(r.y) ? (Math.abs(r.y) / maxY) * 100 : 0 }));
  }, [p, key]);

  const progress = useMemo(() => {
    const done = checked.filter(Boolean).length;
    return { done, total: cfg.checklist.length, pct: cfg.checklist.length ? (done / cfg.checklist.length) * 100 : 0 };
  }, [checked, cfg]);

  const ldv = useMemo(() => {
    const half = ((p("thetaDeg") * Math.PI) / 180) / 2;
    const sinHalf = Math.sin(half);
    const fringeUm = sinHalf !== 0 ? p("wavelengthNm") / (2 * sinHalf) / 1000 : NaN;
    const velocity = sinHalf !== 0
      ? (p("dopplerMHz") * 1e6 * p("wavelengthNm") * 1e-9) / (2 * sinHalf) : NaN;
    const dThetaRad = (p("thetaErrDeg") * Math.PI) / 180;
    const relVelErr = sinHalf !== 0 ? Math.abs(0.5 * (Math.cos(half) / sinHalf) * dThetaRad) : NaN;
    return { fringeUm, velocity, relVelErr, absVelErr: Math.abs(velocity) * relVelErr };
  }, [p]);

  const protocolCalc = useMemo(() => {
    const nPerGroup = p("effectDelta") !== 0
      ? 2 * (((p("zAlpha") + p("zPower")) * p("sigma")) / Math.abs(p("effectDelta"))) ** 2 : NaN;
    return { nPerGroup, nCeil: Number.isFinite(nPerGroup) ? Math.ceil(nPerGroup) : NaN };
  }, [p]);

  const overdrive = useMemo(() => {
    const current = p("resistanceOhm") !== 0 ? p("voltageV") / p("resistanceOhm") : NaN;
    const power = p("voltageV") * current;
    const avgPower = power * (Math.min(100, Math.max(0, p("dutyPct"))) / 100);
    const tempRise = avgPower * p("thermalR");
    const overLimit = Number.isFinite(current) && Math.abs(current) > Math.abs(p("currentLimitA"));
    const steps = clampInt(p("rampSteps"), 2, 21);
    const ramp = Array.from({ length: steps }, (_, i) => {
      const v = p("rampStartV") + ((p("rampEndV") - p("rampStartV")) * i) / (steps - 1);
      const iA = p("resistanceOhm") !== 0 ? v / p("resistanceOhm") : NaN;
      const w = v * iA;
      return { v, iA, w, energyJ: w * p("dwellS") };
    });
    return { current, power, avgPower, tempRise, overLimit, ramp,
      totalEnergyJ: ramp.reduce((s, r) => s + (Number.isFinite(r.energyJ) ? r.energyJ : 0), 0) };
  }, [p]);

  const runStats = useMemo(() => {
    const vals = runs.map((r) => r.value);
    const n = vals.length;
    const mean = n ? vals.reduce((a, b) => a + b, 0) / n : NaN;
    const sd = n > 1 ? Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1)) : NaN;
    return { n, mean, sd, sem: n > 1 ? sd / Math.sqrt(n) : NaN,
      min: n ? Math.min(...vals) : NaN, max: n ? Math.max(...vals) : NaN };
  }, [runs]);

  const tornado = useMemo(() => {
    const base = (b: number, s: number, x: number) => Math.sqrt(b ** 2 + (s * x) ** 2);
    const x = p("sweepEnd");
    const rows = [
      { label: "Base error", lo: base(p("baseError") * 0.8, p("sensitivity"), x), hi: base(p("baseError") * 1.2, p("sensitivity"), x) },
      { label: "Sensitivity", lo: base(p("baseError"), p("sensitivity") * 0.8, x), hi: base(p("baseError"), p("sensitivity") * 1.2, x) },
      { label: "Influence x", lo: base(p("baseError"), p("sensitivity"), x * 0.8), hi: base(p("baseError"), p("sensitivity"), x * 1.2) },
    ];
    const maxSpan = Math.max(...rows.map((r) => Math.abs(r.hi - r.lo)), 1e-12);
    return rows.map((r) => ({ ...r, span: Math.abs(r.hi - r.lo), barPct: (Math.abs(r.hi - r.lo) / maxSpan) * 100 }));
  }, [p]);

  const conversion = useMemo(() => {
    const units: Record<string, { group: string; toBase: number }> = {
      mm: { group: "length", toBase: 0.001 }, cm: { group: "length", toBase: 0.01 },
      m: { group: "length", toBase: 1 }, km: { group: "length", toBase: 1000 },
      Hz: { group: "freq", toBase: 1 }, kHz: { group: "freq", toBase: 1e3 }, MHz: { group: "freq", toBase: 1e6 },
      ms: { group: "time", toBase: 0.001 }, s: { group: "time", toBase: 1 }, min: { group: "time", toBase: 60 },
      mW: { group: "power", toBase: 0.001 }, W: { group: "power", toBase: 1 }, kW: { group: "power", toBase: 1000 },
    };
    const from = units[convertFrom]; const to = units[convertTo];
    if (!from || !to || from.group !== to.group) return { ok: false, value: NaN };
    return { ok: true, value: (p("convertValue") * from.toBase) / to.toBase };
  }, [p, convertFrom, convertTo]);

  const listStats = useMemo(() => {
    const vals = listText.split(/[,\s]+/).map(Number).filter((v) => Number.isFinite(v));
    const n = vals.length;
    const mean = n ? vals.reduce((a, b) => a + b, 0) / n : NaN;
    const sd = n > 1 ? Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1)) : NaN;
    return { n, mean, sd, sem: n > 1 ? sd / Math.sqrt(n) : NaN };
  }, [listText]);

  /* ------------------------------------------------------------- actions */
  const snapshot = useCallback((): Preset => ({
    name: presetName.trim() || "Untitled",
    savedAt: new Date().toISOString(),
    params: { ...params }, notes, checked: [...checked],
  }), [presetName, params, notes, checked]);

  const applySnapshot = useCallback((s: Preset) => {
    setParams({ ...CONFIG[key].defaults, ...s.params });
    setNotes(s.notes || "");
    setChecked(CONFIG[key].checklist.map((_, i) => Boolean(s.checked?.[i])));
  }, [key]);

  const savePreset = useCallback(() => {
    const name = presetName.trim();
    if (!name) { say("Type a preset name first, then Save preset."); return; }
    const next = [...presets.filter((x) => x.name !== name), snapshot()];
    setPresets(next);
    say(saveJson(presetKey, next) ? `Preset "${name}" saved locally.` : "Could not save preset (localStorage unavailable).");
  }, [presetName, presets, snapshot, presetKey, say]);

  const deletePreset = useCallback((name: string) => {
    const next = presets.filter((x) => x.name !== name);
    setPresets(next); saveJson(presetKey, next); say(`Preset "${name}" deleted.`);
  }, [presets, presetKey, say]);

  const saveSession = useCallback(() => {
    say(saveJson(sessionKey, snapshot())
      ? `Session saved locally at ${new Date().toLocaleTimeString()}.`
      : "Could not save session (localStorage unavailable).");
  }, [sessionKey, snapshot, say]);

  const restoreSession = useCallback(() => {
    const s = loadJson<Preset | null>(sessionKey, null);
    if (!s) { say("No saved session for this section yet."); return; }
    applySnapshot(s); say(`Session restored (saved ${s.savedAt}).`);
  }, [sessionKey, applySnapshot, say]);

  const clearSession = useCallback(() => {
    try { window.localStorage.removeItem(sessionKey); } catch { /* ignore */ }
    say("Saved session cleared for this section.");
  }, [sessionKey, say]);

  const buildReport = useCallback((): string => {
    const lines: string[] = [
      `# ${cfg.title} — planning report`,
      `Generated: ${new Date().toISOString()}  |  Section: ${key}`,
      `> Simulator / assumptions only. Inputs typed in-panel; no SPHERE measurements or device data.`,
      ``, `## Checklist (${progress.done}/${progress.total})`,
      ...cfg.checklist.map((c, i) => `- [${checked[i] ? "x" : " "}] ${c}`),
      ``, `## Inputs`,
      ...Object.entries(params).map(([k2, v]) => `- ${k2}: ${fmt(v, 6)}`),
      ``, `## Calculators`,
      `- Uncertainty: combined u=${fmt(uncertainty.combined)}, expanded (k=${fmt(p("k"))})=${fmt(uncertainty.expanded)}, rel=${fmt(uncertainty.relPct)}%`,
      `- Drift/noise: drift=${fmt(drift.totalDrift)}, ~3-sigma noise=${fmt(drift.peakNoise)}, combined=${fmt(drift.combined)}`,
      `- A/B: ${abA}=${fmt(p("aValue"))}, ${abB}=${fmt(p("bValue"))}, delta=${fmt(ab.delta)} (${fmt(ab.pct)}%)`,
    ];
    if (key === "ldv") lines.push(`- LDV: velocity=${fmt(ldv.velocity)} m/s, fringe=${fmt(ldv.fringeUm)} um, angular err ~${fmt(ldv.absVelErr)} m/s`);
    if (key === "protocol") lines.push(`- Sample size (normal approx.): n/group ~${fmt(protocolCalc.nPerGroup, 2)} -> ${fmt(protocolCalc.nCeil, 0)}`);
    if (key === "overdrive") lines.push(`- Overdrive: I=${fmt(overdrive.current)} A, P=${fmt(overdrive.power)} W, avg P=${fmt(overdrive.avgPower)} W, est. temp rise=${fmt(overdrive.tempRise)} K, over current limit=${overdrive.overLimit ? "YES" : "no"}`);
    if (key === "runs") lines.push(`- Runs: n=${runStats.n}, mean=${fmt(runStats.mean)}, SD=${fmt(runStats.sd)}, SEM=${fmt(runStats.sem)}`);
    if (key === "realistic" && mc) lines.push(`- Monte-Carlo (seeded sim): n=${mc.n}, mean=${fmt(mc.mean)}, SD=${fmt(mc.sd)}, within tolerance=${fmt(mc.withinPct, 1)}%`);
    lines.push(``, `## Sweep (${cfg.sweepX} -> ${cfg.sweepY})`,
      ...sweepRows.map((r) => `- ${fmt(r.x)} -> ${fmt(r.y)}`));
    if (blindRows.length) lines.push(``, `## Blind / randomised order`,
      ...blindRows.map((r) => `- ${r.order}. ${r.code} — ${r.condition} (repeat ${r.repeat})`));
    if (runs.length) lines.push(``, `## Run log`,
      ...runs.map((r) => `- ${r.at} ${r.label}: ${fmt(r.value, 6)}`));
    lines.push(``, `## Notes`, notes || "(none)", ``);
    return lines.join("\n");
  }, [cfg, key, progress, checked, params, uncertainty, drift, ab, abA, abB, p,
    ldv, protocolCalc, overdrive, runStats, mc, sweepRows, blindRows, runs, notes]);

  const copyText = useCallback(async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      say(`${what} copied to clipboard.`);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); say(`${what} copied to clipboard.`); }
      catch { say(`Copy failed — select the ${what.toLowerCase()} text and copy manually.`); }
      ta.remove();
    }
  }, [say]);

  const exportJson = useCallback(() => {
    downloadText(`phase2-${key}-tools.json`, JSON.stringify({
      disclaimer: "Simulator/assumptions only; in-panel inputs, no SPHERE measurements.",
      section: key, exportedAt: new Date().toISOString(),
      params, notes, checked, checklist: cfg.checklist,
      uncertainty, drift, ab, sweep: sweepRows, blindRows, runs,
      monteCarlo: mc, report: buildReport(),
    }, null, 2), "application/json");
    say("JSON exported.");
  }, [key, params, notes, checked, cfg, uncertainty, drift, ab, sweepRows, blindRows, runs, mc, buildReport, say]);

  const exportCsv = useCallback(() => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows: string[] = ["kind,name,value,extra",
      ...Object.entries(params).map(([k2, v]) => ["param", k2, v, ""].map(esc).join(",")),
      ...cfg.checklist.map((c, i) => ["checklist", c, checked[i] ? "done" : "open", ""].map(esc).join(",")),
      ...sweepRows.map((r) => ["sweep", cfg.sweepX, r.x, `${cfg.sweepY}=${r.y}`].map(esc).join(",")),
      ...runs.map((r) => ["run", r.label, r.value, r.at].map(esc).join(",")),
      ...blindRows.map((r) => ["blind_order", r.code, r.order, `${r.condition} repeat ${r.repeat}`].map(esc).join(",")),
    ];
    downloadText(`phase2-${key}-tools.csv`, rows.join("\n"), "text/csv");
    say("CSV exported.");
  }, [params, cfg, checked, sweepRows, runs, blindRows, key, say]);

  const generateBlind = useCallback(() => {
    const conds = conditions.split(",").map((c) => c.trim()).filter(Boolean);
    if (!conds.length) { say("Enter at least one condition (comma-separated)."); return; }
    const reps = clampInt(p("repeats"), 1, 50);
    const pool: { condition: string; repeat: number }[] = [];
    conds.forEach((c) => { for (let r = 1; r <= reps; r++) pool.push({ condition: c, repeat: r }); });
    const rand = mulberry32(p("seed"));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j] as typeof tmp; pool[j] = tmp as typeof tmp;
    }
    setBlindRows(pool.map((row, i) => ({
      order: i + 1, code: `B-${String(i + 1).padStart(3, "0")}`, ...row,
    })));
    say(`Blind order generated: ${pool.length} entries, seed ${fmt(p("seed"), 0)} (reproducible).`);
  }, [conditions, p, say]);

  const runMonteCarlo = useCallback(() => {
    const n = clampInt(p("mcN"), 10, 5000);
    const rand = mulberry32(p("mcSeed"));
    const vals: number[] = [];
    for (let i = 0; i < n; i++) {
      const u1 = Math.max(rand(), 1e-12); const u2 = rand();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); // Box-Muller
      vals.push(p("mcMean") + z * p("mcSigma"));
    }
    const mean = vals.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1));
    const min = Math.min(...vals); const max = Math.max(...vals);
    const within = vals.filter((v) => Math.abs(v - p("mcMean")) <= Math.abs(p("tolerance"))).length;
    const binCount = 10; const bins = Array.from({ length: binCount }, () => 0);
    const span = max - min || 1;
    vals.forEach((v) => {
      const idx = Math.min(binCount - 1, Math.floor(((v - min) / span) * binCount));
      bins[idx] = (bins[idx] ?? 0) + 1;
    });
    setMc({ n, mean, sd, min, max, withinPct: (within / n) * 100, bins, binLo: min, binHi: max });
    say(`Monte-Carlo simulation ran: n=${n}, seed ${fmt(p("mcSeed"), 0)} (simulator only).`);
  }, [p, say]);

  const addRun = useCallback(() => {
    const value = Number(runValue);
    if (runValue.trim() === "" || !Number.isFinite(value)) { say("Enter a numeric run value first."); return; }
    setRuns((prev) => [...prev, {
      id: `${Date.now()}-${prev.length}`,
      label: runLabel.trim() || `Run ${prev.length + 1}`,
      value, at: new Date().toLocaleTimeString(),
    }]);
    setRunValue(""); say("Run entry added (stored in-panel only until you export).");
  }, [runLabel, runValue, say]);

  /* Keyboard shortcuts — ignored while typing, except Escape. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (e.key === "Escape") { setShowHelp(false); return; }
      if (typing || e.metaKey || e.altKey) return;
      if (e.key === "?") { setShowHelp((s) => !s); }
      else if (e.key.toLowerCase() === "s" && e.ctrlKey) { e.preventDefault(); saveSession(); }
      else if (e.key.toLowerCase() === "e" && e.ctrlKey) { e.preventDefault(); exportJson(); }
      else if (e.ctrlKey) return;
      else if (e.key.toLowerCase() === "p") savePreset();
      else if (e.key.toLowerCase() === "r") setRunning((r) => !r);
      else if (e.key.toLowerCase() === "c") void copyText(buildReport(), "Report");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saveSession, exportJson, savePreset, copyText, buildReport]);

  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const nf = (name: string, label: string, unit?: string) => (
    <NumField id={`${uid}-${name}`} label={label} unit={unit} value={p(name)}
      onChange={(v) => setParam(name, v)} />
  );

  /* ------------------------------------------------------------------ UI */
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-zinc-100">
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{cfg.title}</h2>
          <p className="mt-0.5 max-w-xl text-xs text-zinc-400">{cfg.blurb}</p>
          <p className="mt-1 text-[11px] font-medium text-amber-300">
            Simulator / assumptions only — no SPHERE results, no device data.
          </p>
        </div>
        <Btn tone="zinc" label="Toggle keyboard shortcuts help" onClick={() => setShowHelp((s) => !s)}>
          Shortcuts (?)
        </Btn>
      </header>

      <ul aria-label="Features in this panel" className="mb-3 flex flex-wrap gap-1">
        {cfg.features.map((f, i) => (
          <li key={f} className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-400">
            {i + 1}. {f}
          </li>
        ))}
      </ul>

      {showHelp && (
        <div role="note" className="mb-3 rounded-xl border border-cyan-900 bg-cyan-950/40 p-3 text-xs text-cyan-100">
          <strong>Keyboard shortcuts</strong> (inactive while typing in a field):
          <ul className="mt-1 list-disc pl-5">
            <li><kbd>?</kbd> toggle this help · <kbd>Esc</kbd> close help</li>
            <li><kbd>p</kbd> save preset (uses the preset-name field)</li>
            <li><kbd>r</kbd> start / pause step timer</li>
            <li><kbd>c</kbd> copy generated report</li>
            <li><kbd>Ctrl+S</kbd> save session · <kbd>Ctrl+E</kbd> export JSON</li>
          </ul>
        </div>
      )}
      <p aria-live="polite" className="mb-3 min-h-4 text-xs text-emerald-300">{status}</p>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="1–2 · Presets & session (localStorage)">
          <label htmlFor={`${uid}-preset-name`} className="mb-1 block text-xs text-zinc-400">Preset name</label>
          <input id={`${uid}-preset-name`} value={presetName} onChange={(e) => setPresetName(e.target.value)}
            placeholder="e.g. baseline-01"
            className="mb-2 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm outline-none focus:border-cyan-500" />
          <div className="flex flex-wrap gap-1.5">
            <Btn onClick={savePreset}>Save preset</Btn>
            <Btn tone="zinc" onClick={saveSession}>Save session</Btn>
            <Btn tone="zinc" onClick={restoreSession}>Restore session</Btn>
            <Btn tone="amber" onClick={clearSession}>Clear session</Btn>
          </div>
          {presets.length === 0
            ? <p className="mt-2 text-xs text-zinc-500">No presets saved for this section yet.</p>
            : (
              <ul className="mt-2 space-y-1">
                {presets.map((preset) => (
                  <li key={preset.name} className="flex items-center justify-between gap-2 rounded-md bg-zinc-950/80 px-2 py-1 text-xs">
                    <span className="truncate">{preset.name} <span className="text-zinc-500">({preset.savedAt.slice(0, 10)})</span></span>
                    <span className="flex shrink-0 gap-1">
                      <Btn tone="zinc" label={`Load preset ${preset.name}`}
                        onClick={() => { applySnapshot(preset); setPresetName(preset.name); say(`Preset "${preset.name}" loaded.`); }}>Load</Btn>
                      <Btn tone="amber" label={`Delete preset ${preset.name}`} onClick={() => deletePreset(preset.name)}>Delete</Btn>
                    </span>
                  </li>
                ))}
              </ul>
            )}
        </Panel>

        <Panel title={`4 · Checklist — ${progress.done}/${progress.total} (${fmt(progress.pct, 0)}%)`}>
          <div className="mb-2 h-2 overflow-hidden rounded-full bg-zinc-800" role="progressbar"
            aria-valuenow={Math.round(progress.pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist progress">
            <div className="h-full bg-cyan-500 transition-all" style={{ width: `${progress.pct}%` }} />
          </div>
          <ul className="space-y-1.5">
            {cfg.checklist.map((item, i) => (
              <li key={item}>
                <label className="flex cursor-pointer items-start gap-2 text-xs text-zinc-200">
                  <input type="checkbox" checked={Boolean(checked[i])}
                    onChange={() => setChecked((prev) => prev.map((c, j) => (j === i ? !c : c)))}
                    className="mt-0.5 accent-cyan-500" />
                  <span className={checked[i] ? "text-zinc-500 line-through" : ""}>{item}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-2"><Btn tone="zinc" onClick={() => { setChecked(cfg.checklist.map(() => false)); say("Checklist reset."); }}>Reset checklist</Btn></div>
        </Panel>

        <Panel title="11 · Replay / step timer">
          <div className="mb-2 flex items-end justify-between">
            <div className="font-mono text-3xl" aria-label={`Elapsed ${mmss}`}>{mmss}</div>
            <div className="text-right text-xs text-zinc-400">
              Step {stepIdx + 1}/{cfg.steps.length}<br />
              <span className="text-zinc-100">{cfg.steps[stepIdx]}</span>
            </div>
          </div>
          <ol className="mb-2 space-y-0.5 text-xs">
            {cfg.steps.map((s, i) => (
              <li key={s} className={i === stepIdx ? "font-semibold text-cyan-300" : i < stepIdx ? "text-zinc-500" : "text-zinc-400"}>
                {i + 1}. {s}
              </li>
            ))}
          </ol>
          <div className="mb-2 grid grid-cols-2 gap-2">{nf("stepSeconds", "Seconds per step", "s")}</div>
          <div className="flex flex-wrap gap-1.5">
            <Btn onClick={() => setRunning((r) => !r)}>{running ? "Pause (r)" : "Start (r)"}</Btn>
            <Btn tone="zinc" onClick={() => setStepIdx((s) => Math.min(cfg.steps.length - 1, s + 1))}>Next step</Btn>
            <Btn tone="zinc" onClick={() => { elapsedRef.current = 0; setElapsed(0); setStepIdx(0); setRunning(false); say("Timer reset."); }}>Reset timer</Btn>
          </div>
        </Panel>

        <Panel title="5 · Uncertainty calculator (RSS)">
          <div className="grid grid-cols-2 gap-2">
            {nf("nominal", "Nominal value")}{nf("k", "Coverage factor k")}
            {nf("u1", "u1 (std. unc.)")}{nf("u2", "u2 (std. unc.)")}{nf("u3", "u3 (std. unc.)")}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Stat label="Combined u" value={fmt(uncertainty.combined)} />
            <Stat label="Expanded k·u" value={fmt(uncertainty.expanded)} />
            <Stat label="Relative" value={`${fmt(uncertainty.relPct)}%`} />
          </div>
          <p className="mt-1 text-[11px] text-zinc-500">Assumes independent components: u = sqrt(u1²+u2²+u3²).</p>
        </Panel>

        <Panel title="6 · Drift / noise calculator">
          <div className="grid grid-cols-3 gap-2">
            {nf("driftRate", "Drift rate", "/h")}{nf("durationH", "Duration", "h")}{nf("noiseRms", "Noise RMS")}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Stat label="Total drift" value={fmt(drift.totalDrift)} />
            <Stat label="Noise ~3σ" value={fmt(drift.peakNoise)} />
            <Stat label="Combined RSS" value={fmt(drift.combined)} />
          </div>
          <p className="mt-1 text-[11px] text-zinc-500">Planning approx.: peak noise ≈ 3 × RMS; combined by RSS.</p>
        </Panel>

        <Panel title="7 · A/B compare">
          <div className="grid grid-cols-2 gap-2">
            <label htmlFor={`${uid}-ab-a`} className="block text-xs text-zinc-400">Label A
              <input id={`${uid}-ab-a`} value={abA} onChange={(e) => setAbA(e.target.value)}
                className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm text-zinc-100 outline-none focus:border-cyan-500" />
            </label>
            <label htmlFor={`${uid}-ab-b`} className="block text-xs text-zinc-400">Label B
              <input id={`${uid}-ab-b`} value={abB} onChange={(e) => setAbB(e.target.value)}
                className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm text-zinc-100 outline-none focus:border-cyan-500" />
            </label>
            {nf("aValue", `Value ${abA || "A"}`)}{nf("bValue", `Value ${abB || "B"}`)}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Stat label="Delta B−A" value={fmt(ab.delta)} />
            <Stat label="Delta %" value={`${fmt(ab.pct)}%`} />
            <Stat label="Ratio B/A" value={fmt(ab.ratio)} />
          </div>
        </Panel>
</div>

      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {key === "ldv" && (
          <>
            <Panel title="13 · LDV calibration calculator">
              <div className="grid grid-cols-2 gap-2">
                {nf("wavelengthNm", "Wavelength", "nm")}{nf("thetaDeg", "Beam angle θ", "deg")}
                {nf("dopplerMHz", "Doppler frequency", "MHz")}{nf("thetaErrDeg", "Angle error", "deg")}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Stat label="Velocity (m/s)" value={fmt(ldv.velocity)} />
                <Stat label="Fringe spacing (µm)" value={fmt(ldv.fringeUm)} />
                <Stat label="Angular rel. err" value={`${fmt(ldv.relVelErr * 100)}%`} />
                <Stat label="Velocity err (m/s)" value={fmt(ldv.absVelErr)} />
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">
                v = f·λ / (2·sin(θ/2)); fringe d = λ / (2·sin(θ/2)). Symmetric-beam assumption.
              </p>
            </Panel>
            <Panel title="14 · LDV quick check">
              <p className="text-xs leading-relaxed text-zinc-300">
                At θ = {fmt(p("thetaDeg"))}° and λ = {fmt(p("wavelengthNm"))} nm, 1 m/s gives about{" "}
                <strong className="text-cyan-300">
                  {fmt((2 * Math.sin(((p("thetaDeg") * Math.PI) / 180) / 2)) / (p("wavelengthNm") * 1e-9) / 1e6)} MHz
                </strong>{" "}
                Doppler shift. Use the sweep below to tabulate other velocities before acquiring.
              </p>
              <div className="mt-2 flex gap-1.5">
                <Btn tone="zinc" onClick={() => { setParam("dopplerMHz", 1); say("Doppler frequency set to 1 MHz for a reference check."); }}>
                  Set f = 1 MHz reference
                </Btn>
              </div>
            </Panel>
          </>
        )}

        {key === "protocol" && (
          <>
            <Panel title="13 · Blind / randomised order (seeded)">
              <label htmlFor={`${uid}-conditions`} className="mb-1 block text-xs text-zinc-400">
                Conditions (comma-separated)
              </label>
              <input id={`${uid}-conditions`} value={conditions} onChange={(e) => setConditions(e.target.value)}
                className="mb-2 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm outline-none focus:border-cyan-500" />
              <div className="grid grid-cols-2 gap-2">{nf("repeats", "Repeats each")}{nf("seed", "Random seed")}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Btn onClick={generateBlind}>Generate blind order</Btn>
                <Btn tone="zinc" onClick={() => void copyText(
                  blindRows.map((r) => `${r.order}\t${r.code}\t${r.condition}\trepeat ${r.repeat}`).join("\n") || "(no blind order generated yet)",
                  "Blind order")}>Copy order</Btn>
                <Btn tone="amber" onClick={() => { setBlindRows([]); say("Blind order cleared."); }}>Clear</Btn>
              </div>
              {blindRows.length > 0 && (
                <div className="mt-2 max-h-44 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead><tr className="text-zinc-500"><th className="py-1 pr-2">#</th><th className="pr-2">Code</th><th className="pr-2">Condition (seal this)</th><th>Repeat</th></tr></thead>
                    <tbody>{blindRows.map((r) => (
                      <tr key={r.code} className="border-t border-zinc-800">
                        <td className="py-1 pr-2">{r.order}</td><td className="pr-2 font-mono">{r.code}</td>
                        <td className="pr-2">{r.condition}</td><td>{r.repeat}</td>
                      </tr>))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-1 text-[11px] text-zinc-500">Same seed + conditions + repeats reproduces the same order. Keep the condition column sealed from the operator.</p>
            </Panel>
            <Panel title="14 · Sample-size planner">
              <div className="grid grid-cols-2 gap-2">
                {nf("sigma", "Sigma (SD)")}{nf("effectDelta", "Effect size Δ")}
                {nf("zAlpha", "z (alpha)")}{nf("zPower", "z (power)")}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Stat label="n per group (raw)" value={fmt(protocolCalc.nPerGroup, 2)} />
                <Stat label="n per group (ceil)" value={fmt(protocolCalc.nCeil, 0)} />
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">
                Normal approx., two equal groups: n = 2·((zα+zβ)·σ/Δ)². Defaults zα=1.96, zβ=0.84 ≈ α=.05 two-sided, 80% power.
              </p>
            </Panel>
          </>
        )}

        {key === "overdrive" && (
          <>
            <Panel title="13 · Power / thermal estimator">
              <div className="grid grid-cols-2 gap-2">
                {nf("voltageV", "Voltage", "V")}{nf("resistanceOhm", "Resistance", "Ω")}
                {nf("currentLimitA", "Current limit", "A")}{nf("dutyPct", "Duty cycle", "%")}
                {nf("thermalR", "Thermal resistance", "K/W")}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Stat label="Current (A)" value={fmt(overdrive.current)} />
                <Stat label="Power (W)" value={fmt(overdrive.power)} />
                <Stat label="Avg power (W)" value={fmt(overdrive.avgPower)} />
                <Stat label="Est. temp rise (K)" value={fmt(overdrive.tempRise)} />
              </div>
              {overdrive.overLimit && (
                <p role="alert" className="mt-2 rounded-md border border-red-800 bg-red-950/60 px-2 py-1.5 text-xs text-red-200">
                  Warning (simulator): estimated current exceeds your entered current limit. Do not drive hardware on this estimate alone.
                </p>
              )}
              <p className="mt-1 text-[11px] text-zinc-500">Ohmic-load assumption: I=V/R, P=V·I, ΔT≈Pavg·Rth. Real devices are rarely purely ohmic.</p>
            </Panel>
            <Panel title="14 · Ramp planner">
              <div className="grid grid-cols-2 gap-2">
                {nf("rampStartV", "Ramp start", "V")}{nf("rampEndV", "Ramp end", "V")}
                {nf("rampSteps", "Ramp steps")}{nf("dwellS", "Dwell / step", "s")}
              </div>
              <div className="mt-2 max-h-44 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead><tr className="text-zinc-500"><th className="py-1 pr-2">V</th><th className="pr-2">I (A)</th><th className="pr-2">P (W)</th><th>Energy/step (J)</th></tr></thead>
                  <tbody>{overdrive.ramp.map((r, i) => (
                    <tr key={i} className="border-t border-zinc-800">
                      <td className="py-1 pr-2">{fmt(r.v, 2)}</td><td className="pr-2">{fmt(r.iA)}</td>
                      <td className="pr-2">{fmt(r.w)}</td><td>{fmt(r.energyJ, 2)}</td>
                    </tr>))}
                  </tbody>
                </table>
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">Total ramp energy ≈ {fmt(overdrive.totalEnergyJ, 2)} J (ohmic assumption, dwell per step).</p>
            </Panel>
          </>
        )}

        {key === "runs" && (
          <>
            <Panel title="13 · Run log">
              <div className="grid grid-cols-2 gap-2">
                <label htmlFor={`${uid}-run-label`} className="block text-xs text-zinc-400">Run label
                  <input id={`${uid}-run-label`} value={runLabel} onChange={(e) => setRunLabel(e.target.value)}
                    placeholder="e.g. baseline-1"
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm text-zinc-100 outline-none focus:border-cyan-500" />
                </label>
                <label htmlFor={`${uid}-run-value`} className="block text-xs text-zinc-400">Run value
                  <input id={`${uid}-run-value`} type="number" step="any" value={runValue}
                    onChange={(e) => setRunValue(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") addRun(); }}
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm text-zinc-100 outline-none focus:border-cyan-500" />
                </label>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Btn onClick={addRun}>Add run</Btn>
                <Btn tone="amber" onClick={() => { setRuns([]); say("Run log cleared."); }}>Clear log</Btn>
              </div>
              {runs.length === 0
                ? <p className="mt-2 text-xs text-zinc-500">No runs logged yet. Entries live in-panel; export to keep them.</p>
                : (
                  <ul className="mt-2 max-h-44 space-y-1 overflow-auto">
                    {runs.map((r) => {
                      const z = runStats.sd > 0 ? (r.value - runStats.mean) / runStats.sd : 0;
                      const outlier = Math.abs(z) > 2;
                      return (
                        <li key={r.id} className="flex items-center justify-between gap-2 rounded-md bg-zinc-950/80 px-2 py-1 text-xs">
                          <span>{r.label} <span className="text-zinc-500">{r.at}</span>: <strong>{fmt(r.value, 6)}</strong>
                            {outlier && <span className="ml-1 text-amber-300">outlier? |z|={fmt(Math.abs(z), 2)}</span>}</span>
                          <Btn tone="amber" label={`Delete ${r.label}`}
                            onClick={() => setRuns((prev) => prev.filter((x) => x.id !== r.id))}>Delete</Btn>
                        </li>
                      );
                    })}
                  </ul>
                )}
            </Panel>
            <Panel title="14 · Run statistics">
              <div className="grid grid-cols-2 gap-2">{nf("runSigma", "Assumed sigma (sweep)")}</div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <Stat label="n" value={String(runStats.n)} />
                <Stat label="Mean" value={fmt(runStats.mean)} />
                <Stat label="SD" value={fmt(runStats.sd)} />
                <Stat label="SEM" value={fmt(runStats.sem)} />
                <Stat label="Min" value={fmt(runStats.min)} />
                <Stat label="Max" value={fmt(runStats.max)} />
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">Outlier flag is |z| &gt; 2 vs the logged mean/SD — a prompt to investigate, never auto-delete data.</p>
            </Panel>
          </>
        )}

        {key === "realistic" && (
          <>
            <Panel title="13 · Monte-Carlo simulator (seeded)">
              <div className="grid grid-cols-2 gap-2">
                {nf("mcMean", "Mean")}{nf("mcSigma", "Sigma")}
                {nf("mcN", "Samples (10–5000)")}{nf("mcSeed", "Seed")}
                {nf("tolerance", "Tolerance ±")}
              </div>
              <div className="mt-2"><Btn onClick={runMonteCarlo}>Run simulation</Btn></div>
              {mc && (
                <>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <Stat label="Sim mean" value={fmt(mc.mean)} />
                    <Stat label="Sim SD" value={fmt(mc.sd)} />
                    <Stat label="Within tol." value={`${fmt(mc.withinPct, 1)}%`} />
                  </div>
                  <div className="mt-2 flex h-20 items-end gap-1" role="img"
                    aria-label={`Histogram of ${mc.n} simulated samples from ${fmt(mc.binLo)} to ${fmt(mc.binHi)}`}>
                    {mc.bins.map((count, i) => (
                      <div key={i} title={`Bin ${i + 1}: ${count}`}
                        className="flex-1 rounded-t bg-cyan-600/80"
                        style={{ height: `${Math.max(2, (count / Math.max(...mc.bins, 1)) * 100)}%` }} />
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    Normal-distribution simulation, n={mc.n}, range {fmt(mc.binLo)}…{fmt(mc.binHi)}. Simulation, not measurement.
                  </p>
                </>
              )}
            </Panel>
            <Panel title="14 · Sensitivity tornado (±20%)">
              <div className="grid grid-cols-2 gap-2">
                {nf("baseError", "Base error")}{nf("sensitivity", "Sensitivity s")}
              </div>
              <ul className="mt-2 space-y-2">
                {tornado.map((row) => (
                  <li key={row.label} className="text-xs">
                    <div className="mb-0.5 flex justify-between">
                      <span>{row.label}</span>
                      <span className="font-mono text-zinc-400">{fmt(row.lo)} … {fmt(row.hi)} (span {fmt(row.span)})</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-zinc-800">
                      <div className="h-full rounded-full bg-amber-500/90" style={{ width: `${row.barPct}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[11px] text-zinc-500">Total error model sqrt(base²+(s·x)²) at x = sweep end; each input varied ±20% alone.</p>
            </Panel>
          </>
        )}

        {key === "generic" && (
          <>
            <Panel title="13 · Unit converter">
              <div className="grid grid-cols-3 gap-2">
                {nf("convertValue", "Value")}
                <label htmlFor={`${uid}-from`} className="block text-xs text-zinc-400">From
                  <select id={`${uid}-from`} value={convertFrom} onChange={(e) => setConvertFrom(e.target.value)}
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm outline-none focus:border-cyan-500">
                    {["mm", "cm", "m", "km", "Hz", "kHz", "MHz", "ms", "s", "min", "mW", "W", "kW"].map((u) => <option key={u}>{u}</option>)}
                  </select>
                </label>
                <label htmlFor={`${uid}-to`} className="block text-xs text-zinc-400">To
                  <select id={`${uid}-to`} value={convertTo} onChange={(e) => setConvertTo(e.target.value)}
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm outline-none focus:border-cyan-500">
                    {["mm", "cm", "m", "km", "Hz", "kHz", "MHz", "ms", "s", "min", "mW", "W", "kW"].map((u) => <option key={u}>{u}</option>)}
                  </select>
                </label>
              </div>
              <div className="mt-2">
                <Stat label="Converted" value={conversion.ok ? `${fmt(conversion.value, 6)} ${convertTo}` : "Incompatible unit groups"} />
              </div>
            </Panel>
            <Panel title="14 · List statistics">
              <label htmlFor={`${uid}-list`} className="mb-1 block text-xs text-zinc-400">Numbers (comma / space separated)</label>
              <input id={`${uid}-list`} value={listText} onChange={(e) => setListText(e.target.value)}
                className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm outline-none focus:border-cyan-500" />
              <div className="mt-2 grid grid-cols-4 gap-2">
                <Stat label="n" value={String(listStats.n)} />
                <Stat label="Mean" value={fmt(listStats.mean)} />
                <Stat label="SD" value={fmt(listStats.sd)} />
                <Stat label="SEM" value={fmt(listStats.sem)} />
              </div>
            </Panel>
          </>
        )}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Panel title={`8 · Parameter sweep — ${cfg.sweepX} → ${cfg.sweepY}`}>
          <div className="mb-2 grid grid-cols-3 gap-2">
            {nf("sweepStart", "Sweep start")}{nf("sweepEnd", "Sweep end")}{nf("sweepSteps", "Steps (2–21)")}
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-zinc-500">
                <th className="py-1 pr-2">{cfg.sweepX}</th>
                <th className="pr-2">{cfg.sweepY}</th>
                <th className="w-2/5">Relative bar</th>
              </tr>
            </thead>
            <tbody>
              {sweepRows.map((r, i) => (
                <tr key={i} className="border-t border-zinc-800">
                  <td className="py-1 pr-2 font-mono">{fmt(r.x)}</td>
                  <td className="pr-2 font-mono">{fmt(r.y)}</td>
                  <td>
                    <div className="h-2.5 rounded-full bg-zinc-800">
                      <div className="h-full rounded-full bg-cyan-500/90" style={{ width: `${r.barPct}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-[11px] text-zinc-500">Live simulator table — recomputes as inputs change; included in CSV/JSON/report exports.</p>
        </Panel>

        <Panel title="3 · Annotations">
          <label htmlFor={`${uid}-notes`} className="mb-1 block text-xs text-zinc-400">
            Notes (saved with presets / session / exports)
          </label>
          <textarea id={`${uid}-notes`} value={notes} onChange={(e) => setNotes(e.target.value)} rows={6}
            placeholder="Observations, assumptions, deviations…"
            className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm outline-none focus:border-cyan-500" />
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Btn tone="zinc" onClick={() => {
              const stamp = `[${new Date().toLocaleString()}] `;
              setNotes((n) => (n ? `${n}\n${stamp}` : stamp));
              say("Timestamp appended to notes.");
            }}>Append timestamp</Btn>
            <Btn tone="amber" onClick={() => { setNotes(""); say("Notes cleared."); }}>Clear notes</Btn>
            <span className="self-center text-[11px] text-zinc-500">{notes.length} characters</span>
          </div>
        </Panel>

        <Panel title="9–10 · Export & report">
          <div className="flex flex-wrap gap-1.5">
            <Btn onClick={exportCsv}>Export CSV</Btn>
            <Btn onClick={exportJson}>Export JSON (Ctrl+E)</Btn>
            <Btn tone="zinc" onClick={() => { setReport(buildReport()); say("Report generated below."); }}>Generate report</Btn>
            <Btn tone="zinc" onClick={() => { const r = buildReport(); setReport(r); void copyText(r, "Report"); }}>Copy report (c)</Btn>
            <Btn tone="zinc" onClick={() => {
              const r = buildReport(); setReport(r);
              downloadText(`phase2-${key}-report.md`, r, "text/markdown");
              say("Report downloaded as Markdown.");
            }}>Download report (.md)</Btn>
          </div>
          <label htmlFor={`${uid}-report`} className="mb-1 mt-3 block text-xs text-zinc-400">
            Generated report (Markdown, simulator-labelled)
          </label>
          <textarea id={`${uid}-report`} value={report} onChange={(e) => setReport(e.target.value)} rows={8}
            placeholder="Press “Generate report” — inputs, calculators, sweep, checklist and notes are assembled here."
            className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 font-mono text-[11px] leading-relaxed outline-none focus:border-cyan-500" />
        </Panel>

        <Panel title="12 · Keyboard shortcuts">
          <ul className="space-y-1 text-xs text-zinc-300">
            <li><kbd className="rounded bg-zinc-800 px-1">?</kbd> toggle help · <kbd className="rounded bg-zinc-800 px-1">Esc</kbd> close help</li>
            <li><kbd className="rounded bg-zinc-800 px-1">p</kbd> save preset · <kbd className="rounded bg-zinc-800 px-1">r</kbd> start/pause timer</li>
            <li><kbd className="rounded bg-zinc-800 px-1">c</kbd> copy report</li>
            <li><kbd className="rounded bg-zinc-800 px-1">Ctrl+S</kbd> save session · <kbd className="rounded bg-zinc-800 px-1">Ctrl+E</kbd> export JSON</li>
          </ul>
          <p className="mt-2 text-[11px] text-zinc-500">
            Shortcuts are disabled while typing in inputs/textareas/selects, so they never eat keystrokes.
            Every action above is also available as a labelled button.
          </p>
          <div className="mt-2">
            <Btn tone="zinc" onClick={() => setShowHelp((s) => !s)}>{showHelp ? "Hide help" : "Show help"}</Btn>
          </div>
        </Panel>
      </div>
    </div>
  );
}

export default Phase2SectionTools;
