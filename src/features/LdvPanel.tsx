import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileText, Image as ImageIcon, Pause, Play, Plus, Radar, RotateCcw, ScanLine, SkipForward, Square, Trash2 } from 'lucide-react';
import './ldv.css';
import {
  alignment3dErrorUm, bandwidthHz, conditions, convertVelocity, exportUff, generateScan, gridSide, headReturns,
  LDV_ABOUT, LDV_AVERAGES, LDV_AVG_MODES, LDV_BANDWIDTHS, LDV_COMPONENTS, LDV_DECODER_PRESETS, LDV_DEFAULTS, LDV_ENHANCE,
  LDV_FILTERS, LDV_GEN_TYPES, LDV_GRIDS, LDV_HIGHPASS, LDV_LINES, LDV_MODES, LDV_RANGES, LDV_SCENARIO_BY_ID,
  LDV_SCENARIO_GROUPS, LDV_SCENARIOS, ldvSettings, LDV_TRIGGERS, LDV_WINDOWS, scanPointTotal, scanSeconds,
  stallReason, startBlock, type LdvComponent, type LdvMode, type LdvScanResult, type LdvScenarioId, type LdvUnit,
} from './ldvModel';
import {
  BUILTIN_MACROS, DEFAULT_MACRO_OPTS, estimateSeconds, runProgress, scanStep, withUid,
  type LdvMacroOpts, type LdvQueueItem, type LdvQueueRun,
} from './ldvQueue';
import { AlignMap, HeadDiagram, HeatMap, LDV_PALETTES, LdvIcon, NyquistPlot, SeriesPlot, SphereView, type LdvPalette } from './LdvArt';
import { FrontEndPanel, HeadLayout, ScanHeadFront } from './LdvHardware';
import LdvVideo from './LdvVideo';
import { LdvMacroBuilder, LdvMacroReport } from './LdvMacroDeck';
import { AlertBadge, AlertBanner } from './AlertBadge';
import { getAlert } from './alerts';
import { LabClock } from './LabClock';
import { operatorTag } from './operator';
import { exportSvgsAsPng, safeFilename } from './exportImage';
import { toast } from './toast';

const QUEUE_KEY = 'sphere.ldv.queue.v1';
const FOCUS_KEY = 'sphere.ldv.focusmem.v1';

const saveFile = (name: string, text: string, type: string) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
const fmtN = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '–');
const stampOf = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? iso : `${d.toLocaleDateString()} ${d.toLocaleTimeString()}`; };

type FocusSlot = { x: number; y: number; f: number } | null;
const loadFocusSlots = (): [FocusSlot, FocusSlot, FocusSlot] => {
  try {
    const p = JSON.parse(localStorage.getItem(FOCUS_KEY) || '[]');
    if (Array.isArray(p) && p.length === 3) return p as [FocusSlot, FocusSlot, FocusSlot];
  } catch { /* ignore */ }
  return [null, null, null];
};

function resultCsv(r: LdvScanResult): string {
  const head = [
    '# SPHERE LDV scan', `# id,${r.id}`, `# scenario,${r.title}`, `# date_time,${r.iso}`, `# operator,${r.operator || ''}`,
    `# f0_hz,${r.f0.toFixed(3)}`, `# q,${r.q.toFixed(0)}`, `# peak_velocity_mm_s,${r.peakVel.toFixed(4)}`,
    `# optical_return_pct,${r.returnPct.toFixed(1)}`, `# stage_xyz_mm,${r.position.map(v => v.toFixed(3)).join(' ')}`,
    `# pressure_torr,${r.pressure.toExponential(3)}`, `# temperature_c,${r.temperature.toFixed(3)}`, `# verdict,${r.verdict}`,
  ];
  if (r.field) {
    const colName = r.fieldKind === 'return' ? 'optical_return_frac' : r.fieldKind === 'range' ? 'deviation_um' : 'velocity_norm,velocity_mm_s';
    return [...head, `row,col,lat_deg,lon_deg,${colName}`, ...r.field.map((v, i) => {
      const row = Math.floor(i / r.n), col = i % r.n, lat = (90 - ((row + 0.5) / r.n) * 180).toFixed(2), lon = (((col + 0.5) / r.n) * 360 - 180).toFixed(2);
      if (r.fieldKind === 'return') return [row, col, lat, lon, v.toFixed(4)].join(',');
      if (r.fieldKind === 'range') return [row, col, lat, lon, (v * 60).toFixed(2)].join(',');
      return [row, col, lat, lon, v.toFixed(4), (v * r.peakVel).toFixed(4)].join(',');
    })].join('\n');
  }
  if (r.series) {
    return [...head, `${r.series.xLabel},${r.series.yLabel}${r.series.extra ? `,${r.series.extraLabel}` : ''}`,
      ...r.series.x.map((x, i) => [x, r.series!.y[i].toFixed(5), r.series!.extra ? r.series!.extra[i].toFixed(5) : ''].filter(v => v !== '').join(','))].join('\n');
  }
  if (r.map) return [...head, 'beam_x,beam_y,return_pct', ...r.map.values.map((v, i) => `${(i % r.map!.size) - 5},${Math.floor(i / r.map!.size) - 5},${v.toFixed(1)}`)].join('\n');
  return head.join('\n');
}

function formatMetric(k: string, v: number): [string, string] | null {
  if (!Number.isFinite(v)) return null;
  switch (k) {
    case 'coherence': return ['Coherence (γ²)', v.toFixed(3)];
    case 'mean_coherence': return ['Mean γ²', v.toFixed(3)];
    case 'h0_mm_s_per_v': return ['Peak |H|', `${v.toFixed(2)} mm/s/V`];
    case 'resolution_hz': return ['FFT Δf', `${v.toFixed(1)} Hz`];
    case 'peaks_in_band': return ['Modes in band', `${v.toFixed(0)}`];
    case 'period_us': return ['Period', `${v.toFixed(3)} µs`];
    case 'rms_mm_s': return ['RMS vel', `${v.toFixed(2)} mm/s`];
    case 'slope_hz_per_mm': return ['X slope', `${v.toFixed(1)} Hz/mm`];
    case 'tau_ms': return ['Decay τ', `${v.toFixed(2)} ms`];
    case 'slope_mm_s_per_v': return ['Linearity', `${v.toFixed(2)} mm/s/V`];
    case 'max_deviation_pct': return ['Max dev', `${v.toFixed(1)}%`];
    case 'sigma_hz': return ['σ (repeat)', `${(v * 1000).toFixed(1)} mHz`];
    case 'sem_hz': return ['SE mean', `${(v * 1000).toFixed(1)} mHz`];
    case 'sigma_ppb': return ['Scatter', `${v.toFixed(0)} ppb`];
    case 'diameter_mm': return ['Diameter', `${v.toFixed(3)} mm`];
    case 'residual_um': return ['Fit RMS', `${v.toFixed(0)} µm`];
    case 'measurable_pct': return ['Measurable', `${v.toFixed(0)}%`];
    case 'dropouts': return ['Dropouts', `${v.toFixed(0)}`];
    case 'mean_return_pct': return ['Mean return', `${v.toFixed(0)}%`];
    default: return null;
  }
}

function ResultView({
  r, revealed = 1, live = false, unit, onAutoAlign, visRef,
}: {
  r: LdvScanResult; revealed?: number; live?: boolean; unit: LdvUnit; onAutoAlign: () => void; visRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [amp, setAmp] = useState(1);
  const [play, setPlay] = useState(true);
  const [phaseDeg, setPhaseDeg] = useState(0);
  const [wireframe, setWireframe] = useState(false);
  const [showNodes, setShowNodes] = useState(false);
  const [fieldView, setFieldView] = useState<'both' | '3d' | '2d'>('both');
  const [palette, setPalette] = useState<LdvPalette>('diverge');
  const [component, setComponent] = useState<LdvComponent>('radial');
  const [transferView, setTransferView] = useState<'bode' | 'nyquist'>('bode');

  const peak = convertVelocity(r.peakVel, r.f0, unit);
  const extraMetrics = useMemo(() => {
    if (!r.metrics) return [];
    return Object.entries(r.metrics).map(([k, v]) => formatMetric(k, v)).filter((x): x is [string, string] => !!x).slice(0, 4);
  }, [r.metrics]);

  return (
    <div className="lx-res-body">
      <div className="lx-res-vis" ref={visRef}>
        {r.field && (
          <>
            <div className="lx-vis-bar">
              <div className="lx-segbtn" role="group" aria-label="Field view">
                {(['both', '3d', '2d'] as const).map(v => (
                  <button key={v} type="button" aria-pressed={fieldView === v} onClick={() => setFieldView(v)}>
                    {v === 'both' ? '3D + Map' : v === '3d' ? '3D Sphere' : '2D Map'}
                  </button>
                ))}
              </div>
              <label className="lx-inline-sel">Palette
                <select value={palette} onChange={e => setPalette(e.target.value as LdvPalette)} aria-label="Colour palette">
                  {LDV_PALETTES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </label>
              {r.scenario === 'modemap' && (
                <label className="lx-inline-sel">3D Component
                  <select value={component} onChange={e => setComponent(e.target.value as LdvComponent)} aria-label="3D velocity component">
                    {LDV_COMPONENTS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </label>
              )}
            </div>
            <div className={`lx-field-grid ${fieldView}`}>
              {(fieldView === 'both' || fieldView === '3d') && (
                <div className="lx-res-3d">
                  <SphereView
                    field={r.field} n={r.n} mode={r.mode} revealed={revealed} amp={amp} animate={play}
                    size={fieldView === '3d' ? 280 : 210} fieldKind={r.fieldKind || 'velocity'} palette={palette}
                    phaseDeg={phaseDeg} wireframe={wireframe} showNodes={showNodes} component={r.scenario === 'modemap' ? component : 'radial'}
                  />
                  <div className="lx-res-ctl">
                    <button type="button" className="lx-xs" aria-pressed={play} onClick={() => setPlay(v => !v)}>{play ? 'Pause' : 'Play'}</button>
                    {!play && r.fieldKind !== 'return' && (
                      <label>Phase {phaseDeg}°<input type="range" min="0" max="360" step="5" value={phaseDeg} onChange={e => setPhaseDeg(Number(e.target.value))} aria-label="ODS phase degrees" /></label>
                    )}
                    <label>Gain<input type="range" min="0.3" max="2" step="0.1" value={amp} onChange={e => setAmp(Number(e.target.value))} aria-label="Vibration exaggeration" /></label>
                    <button type="button" className={`lx-xs ${wireframe ? 'on' : ''}`} aria-pressed={wireframe} onClick={() => setWireframe(v => !v)}>Wire</button>
                    <button type="button" className={`lx-xs ${showNodes ? 'on' : ''}`} aria-pressed={showNodes} onClick={() => setShowNodes(v => !v)}>Nodes</button>
                  </div>
                </div>
              )}
              {(fieldView === 'both' || fieldView === '2d') && (
                <HeatMap field={r.field} n={r.n} revealed={revealed} scanRow={live ? 1 : undefined} fieldKind={r.fieldKind || 'velocity'} palette={palette} peakVel={r.peakVel} unit={unit} f0={r.f0} />
              )}
            </div>
          </>
        )}
        {r.series && (
          <>
            {r.scenario === 'transfer' && (
              <div className="lx-vis-bar">
                <div className="lx-segbtn" role="group" aria-label="Transfer plot mode">
                  <button type="button" aria-pressed={transferView === 'bode'} onClick={() => setTransferView('bode')}>Bode (Mag + Phase)</button>
                  <button type="button" aria-pressed={transferView === 'nyquist'} onClick={() => setTransferView('nyquist')}>Nyquist Circle</button>
                </div>
              </div>
            )}
            {r.scenario === 'transfer' && transferView === 'nyquist'
              ? <NyquistPlot s={r.series} />
              : <SeriesPlot s={r.series} progress={live ? Math.max(0.05, revealed) : 1} color={r.scenario === 'damping' ? '#fb923c' : r.scenario === 'noise' ? '#4ade80' : r.scenario === 'timedomain' ? '#38bdf8' : '#e879f9'} />}
          </>
        )}
        {r.map && (
          <div className="lx-align-wrap">
            <AlignMap map={r.map} />
            <button type="button" className="lx-mini on" onClick={onAutoAlign}>Auto-align to the best spot</button>
          </div>
        )}
      </div>

      <div className="lx-res-info">
        <div className={`lx-verdict v-${r.verdict}`}>
          <b>{r.verdict === 'good' ? '✔ GOOD' : r.verdict === 'fair' ? '▲ FAIR' : '✖ POOR'}</b>
          <span>{r.verdictText}</span>
        </div>
        <dl className="lx-kv">
          <div><dt>Resonance</dt><dd>{fmtN(r.f0 / 1000, 4)} kHz</dd></div>
          <div><dt>Q-factor</dt><dd>{fmtN(r.q, 0)}</dd></div>
          <div><dt>Peak ({unit})</dt><dd>{peak.text}</dd></div>
          <div><dt>SNR</dt><dd>{fmtN(r.snr, 0)} : 1</dd></div>
          <div><dt>Return</dt><dd>{fmtN(r.returnPct, 0)}%</dd></div>
          <div><dt>Stage XYZ</dt><dd>{r.position.map(v => v.toFixed(1)).join('·')}</dd></div>
          <div><dt>Pressure</dt><dd>{r.pressure >= 10 ? r.pressure.toFixed(0) : r.pressure.toExponential(1)} Torr</dd></div>
          <div><dt>Temp</dt><dd>{fmtN(r.temperature, 2)} °C</dd></div>
          {extraMetrics.map(([k, val]) => <div key={k}><dt>{k}</dt><dd>{val}</dd></div>)}
        </dl>
        <ul className="lx-sum">{r.summary.map(t => <li key={t} className={t.startsWith('Why:') ? 'why' : ''}>{t}</li>)}</ul>
      </div>
    </div>
  );
}

export default function LdvPanel({ state, dispatch, f0, freqAt, HelpInfo }: { state: any; dispatch: (a: any) => void; f0: number; freqAt: (x: number, y: number, z: number) => number; HelpInfo: any }) {
  const l = state.ldv, cfg = ldvSettings(l);
  const scanning = !!l.scanActive;
  const scenario = LDV_SCENARIO_BY_ID[l.scanScenario as keyof typeof LDV_SCENARIO_BY_ID] || LDV_SCENARIOS[0];
  const alert = getAlert(state, 'ldv'), n = gridSide(l.grid), total = scanPointTotal(scenario.id, l.grid), pct = Math.round((l.scanProgress || 0) * 100);
  const cd = conditions(state), who = operatorTag(state.operator), speed = Math.max(1, Number(state.facility?.speed) || 1);
  const queueRun = (l.queueRun || null) as LdvQueueRun | null;
  const macroRunning = !!(queueRun && (queueRun.status === 'running' || queueRun.status === 'paused'));
  const busy = scanning || macroRunning;
  const block = startBlock(state, scenario.id);
  const macroBlock = startBlock(state, 'modemap');
  const stalled = scanning ? stallReason(state) : '';
  const heads = headReturns(cd.returnPct, l.alignmentX || 0, l.alignmentY || 0, l.focus || 0);
  const err3d = alignment3dErrorUm(state);

  const [deckTab, setDeckTab] = useState<'tests' | 'macros' | 'acquire' | 'optics'>('tests');
  const [visTab, setVisTab] = useState<'video' | 'heads' | 'optical' | 'live'>('video');
  const [resTab, setResTab] = useState<'result' | 'report' | 'history' | 'manual'>('result');
  const [unit, setUnit] = useState<LdvUnit>('vel');
  const [head, setHead] = useState<0 | 1 | 2>(0);
  const [showGrid, setShowGrid] = useState(true);
  const [showGeo, setShowGeo] = useState(false);
  const [viewId, setViewId] = useState<string>('latest');
  const [histFilter, setHistFilter] = useState<'all' | 'good' | 'fair' | 'poor'>('all');
  const [pressed, setPressed] = useState(false);
  const [why, setWhy] = useState('');
  const [focusMem, setFocusMem] = useState<[FocusSlot, FocusSlot, FocusSlot]>(() => loadFocusSlots());
  const [queue, setQueue] = useState<LdvQueueItem[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(QUEUE_KEY) || 'null');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch { /* ignore */ }
    return (BUILTIN_MACROS[6]?.steps || BUILTIN_MACROS[0].steps).map(withUid);
  });
  const [macroName, setMacroName] = useState<string>('Quick look (60 s)');
  const [macroOpts, setMacroOpts] = useState<LdvMacroOpts>(DEFAULT_MACRO_OPTS);

  useEffect(() => {
    try { localStorage.setItem(QUEUE_KEY, JSON.stringify(queue)); } catch { /* ignore */ }
  }, [queue]);
  useEffect(() => {
    try { localStorage.setItem(FOCUS_KEY, JSON.stringify(focusMem)); } catch { /* ignore */ }
  }, [focusMem]);

  const resultVisRef = useRef<HTMLDivElement>(null);
  const resScrollRef = useRef<HTMLDivElement>(null);

  const bucket = Math.floor((state.facility.simulationTime || 0) * 3);
  const opts = (id: string) => ({ f0, grid: l.grid, id, iso: new Date().toISOString(), clock: new Date().toLocaleTimeString(), operator: who, freqAt });
  const preview = useMemo(() => generateScan(state, scenario.id, opts(l.scanId || 'preview')),
    [bucket, scenario.id, l.grid, l.mode, scanning, l.scanId, l.alignmentX, l.alignmentY, l.focus, cfg.range, cfg.filter, cfg.highpass, cfg.tracking, cfg.window, cfg.fftLines, cfg.bandwidth, cfg.averages, cfg.avgMode, cfg.trigger, cfg.genOn, cfg.genType, cfg.genAmp, cfg.enhance, cfg.speckle, cfg.coherenceOpt, l.opticalQuality]);  // eslint-disable-line react-hooks/exhaustive-deps
  const live = useMemo(() => generateScan(state, 'point', opts('live')),
    [bucket, l.alignmentX, l.alignmentY, l.focus, l.power, l.shutter, cfg.range, cfg.filter, cfg.window, cfg.averages, cfg.avgMode, cfg.genAmp]);  // eslint-disable-line react-hooks/exhaustive-deps

  const history: LdvScanResult[] = l.scanHistory || [];
  const viewed: LdvScanResult | null = viewId === 'latest' ? l.scanResult : history.find(h => h.id === viewId) || l.scanResult;
  const shown = scanning ? preview : viewed;

  const wasScanning = useRef(scanning);
  useEffect(() => {
    if (wasScanning.current && !scanning && l.scanNew) {
      setViewId('latest');
      if (!macroRunning) setResTab('result');
    }
    wasScanning.current = scanning;
  }, [scanning, l.scanNew, macroRunning]);

  useEffect(() => {
    if (resScrollRef.current) resScrollRef.current.scrollTop = 0;
  }, [resTab, viewId]);

  useEffect(() => {
    if (!l.scanNew || scanning || resTab !== 'result') return;
    const t = window.setTimeout(() => dispatch({ type: 'LDV_SCAN_SEEN' }), 1200);
    return () => window.clearTimeout(t);
  }, [l.scanNew, scanning, resTab, dispatch]);

  useEffect(() => { if (!block) setWhy(''); }, [block]);

  const set = (patch: Record<string, any>) => dispatch({ type: 'PATCH', domain: 'ldv', patch });
  const acquire = (scOverride?: LdvScenarioId) => {
    setPressed(true); window.setTimeout(() => setPressed(false), 650);
    if (scanning) { dispatch({ type: 'LDV_SCAN_CANCEL' }); return; }
    const target = scOverride || scenario.id;
    const b = startBlock(state, target);
    if (b) setWhy(b); else setWhy('');
    dispatch({ type: 'LDV_SCAN_START', scenario: target });
  };

  const addNote = (r: LdvScanResult) => {
    dispatch({
      type: 'NOTEBOOK_ADD',
      entry: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, tag: 'result',
        text: `LDV ${r.title}: ${r.summary.slice(0, 2).join(' ')} Verdict ${r.verdict.toUpperCase()}.`,
        time: new Date().toLocaleTimeString(), simTime: Math.floor(state.facility.simulationTime), operator: who,
        snapshot: { f0Hz: Number(r.f0.toFixed(3)), tempC: Number(r.temperature.toFixed(3)), pressure: r.pressure >= 10 ? `${r.pressure.toFixed(1)} Torr` : `${r.pressure.toExponential(1)} Torr`, clockLocked: r.clockLocked, validation: r.verdict.toUpperCase(), stage: r.position.map(v => Number(v.toFixed(2))) },
      },
    });
    toast('Added LDV scan to notebook.', 'success');
  };

  const addMacroNote = (run: LdvQueueRun) => {
    const ok = run.entries.filter(e => e.status === 'ok').length;
    const poor = run.entries.filter(e => e.status === 'poor').length;
    dispatch({
      type: 'NOTEBOOK_ADD',
      entry: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, tag: 'result',
        text: `LDV Macro "${run.name}" (${run.status.toUpperCase()}): ${run.entries.length} steps, ${ok} good, ${poor} poor. ${run.message}`,
        time: new Date().toLocaleTimeString(), simTime: Math.floor(state.facility.simulationTime), operator: who,
      },
    });
    toast('Added macro report to notebook.', 'success');
  };

  const exportPng = async (r: LdvScanResult) => {
    const el = resultVisRef.current;
    if (!el) return;
    const title = `${r.title} (${r.clock})`;
    const svgs = Array.from(el.querySelectorAll('svg[data-exportable="true"]')) as SVGSVGElement[];
    if (svgs.length) {
      try { await exportSvgsAsPng(svgs, title); toast('Saved PNG image.', 'success'); }
      catch (err: any) { toast(err?.message || 'Could not export PNG.', 'error'); }
      return;
    }
    const cv = el.querySelector('canvas.lx-sphere') as HTMLCanvasElement | null;
    if (cv) {
      const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height + 36;
      const g = out.getContext('2d');
      if (g) {
        g.fillStyle = '#07040d'; g.fillRect(0, 0, out.width, out.height);
        g.drawImage(cv, 0, 0);
        g.fillStyle = '#e9d5ff'; g.font = 'bold 14px ui-monospace, monospace';
        g.fillText(`${r.title} · f0=${(r.f0 / 1000).toFixed(3)} kHz`, 12, cv.height + 24);
        out.toBlob(b => {
          if (!b) return;
          const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = safeFilename(title); a.click();
          window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          toast('Saved 3D sphere PNG.', 'success');
        }, 'image/png');
      }
    }
  };

  const secLeft = scanning ? Math.max(0, Math.ceil((1 - (l.scanProgress || 0)) * scanSeconds(scenario.id, l.grid, l) / speed)) : 0;
  const ref = l.reference as { title: string; f0: number; peakVel: number; position: number[]; clock: string } | null;
  const livePeak = convertVelocity(cd.peakVel, f0, unit);
  const dfHz = bandwidthHz(cfg.bandwidth) / Math.max(1, cfg.fftLines);
  const allMacro = BUILTIN_MACROS[0];
  const mProg = runProgress(queueRun);
  const filteredHistory = histFilter === 'all' ? history : history.filter(h => h.verdict === histFilter);

  const showStrip = alert.level === 'error' || alert.level === 'stuck' || alert.level === 'attention' || !!stalled || (macroRunning && queueRun?.message.startsWith('Waiting:'));

  return (
    <div className="lx-root">
      {/* Row 1: slim workstation header */}
      <header className="lx-hdr">
        <div className="lx-hdr-title">
          <h1>Polytec PSV-500-3D Laser Vibrometer</h1>
          <HelpInfo termKey="ldv" />
        </div>
        <div className="lx-hdr-chips">
          <AlertBadge info={alert} showIdle name="Laser vibrometer" />
          <span className={`lx-chip ${cd.returnPct > 60 ? 'ok' : cd.returnPct > 30 ? 'mid' : 'bad'}`}>Return <b>{cd.returnPct.toFixed(0)}%</b></span>
          <span className={`lx-chip ${err3d < 20 ? 'ok' : err3d < 50 ? 'mid' : 'bad'}`}>3D Cal <b>±{err3d} µm</b></span>
          {l.power && l.shutter && cd.overload && <span className="lx-chip bad">OVERLOAD</span>}
          <LabClock variant="chip" sim={state.facility.simulationTime} />
        </div>
      </header>

      {/* Row 2: conditional slim alert/stall strip */}
      {showStrip && (
        <div className="lx-strip">
          {stalled ? (
            <div className="lx-stall-bar" role="status">
              <Radar size={15} className="lx-spinicon" aria-hidden="true" />
              <span><b>SCAN STALLED:</b> {stalled}</span>
              {l.power && !l.shutter && <button type="button" className="lx-xs on" onClick={() => set({ shutter: true })}>Open shutter</button>}
              {l.power && l.shutter && cd.returnPct < 60 && <button type="button" className="lx-xs on" onClick={() => dispatch({ type: 'LDV_AUTO_ALIGN' })}>Auto-align</button>}
              {!cfg.genOn && scenario.needsGenerator && <button type="button" className="lx-xs on" onClick={() => set({ genOn: true })}>Turn Gen ON</button>}
            </div>
          ) : (
            <AlertBanner info={alert} name="Laser vibrometer" onGo={p => dispatch({ type: 'SET_UI', patch: { active: p } })} />
          )}
        </div>
      )}

      {/* Row 3: 3-column workstation cockpit */}
      <div className="lx-body">
        {/* LEFT COLUMN: Control Deck */}
        <section className="lx-deck" aria-label="Vibrometer control deck">
          <div className="lx-deck-top">
            <div className="lx-toggles">
              <button type="button" className={`lx-toggle ${l.power ? 'on' : ''}`} aria-pressed={!!l.power} disabled={!state.facility.power} onClick={() => set({ power: !l.power, shutter: l.power ? false : l.shutter })}>
                <i /><span>LDV</span><b>{l.power ? 'ON' : 'OFF'}</b>
              </button>
              <button type="button" className={`lx-toggle laser ${l.shutter ? 'on' : ''}`} aria-pressed={!!l.shutter} disabled={!l.power} onClick={() => set({ shutter: !l.shutter })}>
                <i /><span>Shutter</span><b>{l.shutter ? 'OPEN' : 'SHUT'}</b>
              </button>
            </div>
            <div className="lx-ret-row">
              <span>Optical return</span>
              <div className="lx-meter"><i style={{ width: `${cd.returnPct}%` }} className={cd.returnPct > 60 ? 'ok' : cd.returnPct > 30 ? 'mid' : 'bad'} /></div>
              <b className={cd.returnPct > 60 ? 'ok' : cd.returnPct > 30 ? 'mid' : 'bad'}>{cd.returnPct.toFixed(0)}%</b>
            </div>
          </div>

          <div className="lx-tabs" role="tablist" aria-label="Control deck sections">
            {([['tests', 'Tests'], ['macros', 'Macros'], ['acquire', 'Acquire'], ['optics', 'Optics']] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={deckTab === id} className={deckTab === id ? 'sel' : ''} onClick={() => setDeckTab(id)}>{label}</button>
            ))}
          </div>

          <div className="lx-deck-scroll" role="tabpanel">
            {deckTab === 'tests' && (
              <div className="lx-tests">
                {LDV_SCENARIO_GROUPS.map(grp => (
                  <div key={grp} className="lx-grp">
                    <div className="lx-grp-h">{grp}</div>
                    {LDV_SCENARIOS.filter(x => x.group === grp).map(x => {
                      const sel = scenario.id === x.id;
                      const eta = Math.round(scanSeconds(x.id, l.grid, l) / speed);
                      const xBlock = startBlock(state, x.id);
                      return (
                        <div key={x.id} className={`lx-scn-row ${sel ? 'sel' : ''}`}>
                          <button type="button" className="lx-scn-pick" aria-pressed={sel} disabled={busy} onClick={() => set({ scanScenario: x.id })} title={x.goal}>
                            <LdvIcon kind={x.icon} size={28} />
                            <span><b>{x.short}</b><small>~{eta} s{x.needsGenerator ? ' · Gen' : ''}</small></span>
                          </button>
                          <button type="button" className="lx-xs" onClick={() => { setQueue(q => [...q, scanStep(x.id)]); toast(`Added ${x.short} to macro queue.`, 'info'); }} aria-label={`Add ${x.short} to queue`} title="Add to macro queue"><Plus size={11} /></button>
                          <button type="button" className="lx-xs on" disabled={busy || !!xBlock} onClick={() => { set({ scanScenario: x.id }); acquire(x.id); }} aria-label={`Run ${x.short} now`} title={xBlock || `Run ${x.short} now`}><Play size={10} /></button>
                        </div>
                      );
                    })}
                  </div>
                ))}
                <div className="lx-scn-detail">
                  <b>{scenario.title}</b>
                  <p>{scenario.goal}</p>
                  <div className="lx-two">
                    <label className="lx-field">Grid
                      <select value={l.grid} disabled={busy || !!scenario.fixed} onChange={e => set({ grid: Number(e.target.value) })}>
                        {LDV_GRIDS.map(g => <option key={g} value={g}>{g} ({gridSide(g)}×{gridSide(g)})</option>)}
                      </select>
                    </label>
                    <label className="lx-field">Mode
                      <select value={l.mode} disabled={busy} onChange={e => set({ mode: e.target.value })}>
                        {(Object.keys(LDV_MODES) as LdvMode[]).map(m => <option key={m} value={m}>{LDV_MODES[m].label}</option>)}
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {deckTab === 'macros' && (
              <LdvMacroBuilder
                state={state} dispatch={dispatch} queue={queue} setQueue={setQueue} macroName={macroName} setMacroName={setMacroName}
                opts={macroOpts} setOpts={setMacroOpts} blockMsg={macroBlock} busy={busy} HelpInfo={HelpInfo}
              />
            )}

            {deckTab === 'acquire' && (
              <div className="lx-acq-cfg">
                <label className="lx-field">Decoder Hardware Preset
                  <select value="" onChange={e => { const p = LDV_DECODER_PRESETS.find(x => x.id === e.target.value); if (p) { set(p.patch); toast(`Applied ${p.label}`, 'info'); } }}>
                    <option value="">Choose a Polytec preset…</option>
                    {LDV_DECODER_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </label>

                <div className="lx-sub-h">Velocity Decoder <HelpInfo termKey="velocity_range" /></div>
                <div className="lx-two">
                  <label className="lx-field">Range (±{cd.fullScale.toFixed(0)} mm/s)
                    <select value={cfg.range} onChange={e => set({ range: e.target.value })}>
                      {LDV_RANGES.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </label>
                  <label className="lx-field">Low-pass
                    <select value={cfg.filter} onChange={e => set({ filter: e.target.value })}>
                      {LDV_FILTERS.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </label>
                  <label className="lx-field">High-pass
                    <select value={cfg.highpass} onChange={e => set({ highpass: e.target.value })}>
                      {LDV_HIGHPASS.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </label>
                  <div className="lx-chk-wrap">
                    <label className="lx-chk"><input type="checkbox" checked={cfg.tracking} onChange={e => set({ tracking: e.target.checked })} /> Tracking filter</label>
                    <HelpInfo termKey="tracking_filter" />
                  </div>
                </div>
                {cd.overload && <p className="lx-warn">Decoder overloaded (&gt;{cd.fullScale.toFixed(0)} mm/s). Pick a larger range.</p>}

                <div className="lx-sub-h">FFT &amp; Trigger <HelpInfo termKey="fft_window" /></div>
                <div className="lx-two">
                  <label className="lx-field">Bandwidth
                    <select value={cfg.bandwidth} onChange={e => set({ bandwidth: e.target.value })}>
                      {LDV_BANDWIDTHS.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </label>
                  <label className="lx-field">FFT lines (Δf {dfHz.toFixed(1)} Hz)
                    <select value={cfg.fftLines} onChange={e => set({ fftLines: Number(e.target.value) })}>
                      {LDV_LINES.map(k => <option key={k} value={k}>{k}</option>)}
                    </select>
                  </label>
                  <label className="lx-field">Window
                    <select value={cfg.window} onChange={e => set({ window: e.target.value })}>
                      {LDV_WINDOWS.map(w => <option key={w} value={w}>{w}</option>)}
                    </select>
                  </label>
                  <label className="lx-field">Averages
                    <select value={cfg.averages} onChange={e => set({ averages: Number(e.target.value) })}>
                      {LDV_AVERAGES.map(a => <option key={a} value={a}>{a}×</option>)}
                    </select>
                  </label>
                  <label className="lx-field">Avg mode
                    <select value={cfg.avgMode} onChange={e => set({ avgMode: e.target.value })}>
                      {LDV_AVG_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </label>
                  <label className="lx-field">Trigger
                    <select value={cfg.trigger} onChange={e => set({ trigger: e.target.value })}>
                      {LDV_TRIGGERS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </label>
                </div>

                <div className="lx-sub-h">Signal Generator <HelpInfo termKey="signal_generator" /></div>
                <div className="lx-two">
                  <label className="lx-chk"><input type="checkbox" checked={cfg.genOn} onChange={e => set({ genOn: e.target.checked })} /> Generator ON</label>
                  <label className="lx-field">Waveform
                    <select value={cfg.genType} disabled={!cfg.genOn} onChange={e => set({ genType: e.target.value })}>
                      {LDV_GEN_TYPES.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </label>
                </div>
                <label className="lx-slider">Drive amplitude <b>{Number(cfg.genAmp).toFixed(1)} V</b>
                  <input type="range" min="0.1" max="5" step="0.1" value={cfg.genAmp} disabled={!cfg.genOn} onChange={e => set({ genAmp: Number(e.target.value) })} />
                </label>

                <div className="lx-sub-h">Signal Optimization <HelpInfo termKey="speckle_tracking" /></div>
                <div className="lx-two">
                  <label className="lx-field">Enhancement
                    <select value={cfg.enhance} onChange={e => set({ enhance: e.target.value })}>
                      {LDV_ENHANCE.map(x => <option key={x} value={x}>{x}</option>)}
                    </select>
                  </label>
                  <div className="lx-chk-col">
                    <label className="lx-chk"><input type="checkbox" checked={cfg.speckle} onChange={e => set({ speckle: e.target.checked })} /> Speckle tracking</label>
                    <label className="lx-chk"><input type="checkbox" checked={cfg.coherenceOpt} onChange={e => set({ coherenceOpt: e.target.checked })} /> Coherence opt</label>
                  </div>
                </div>
                <button type="button" className="lx-mini" onClick={() => set({ ...LDV_DEFAULTS })}>Reset PSV defaults</button>
              </div>
            )}

            {deckTab === 'optics' && (
              <div className="lx-optics">
                {([['alignmentX', 'Beam X'], ['alignmentY', 'Beam Y'], ['focus', 'Focus']] as const).map(([k, label]) => (
                  <label key={k} className="lx-slider">{label} <b>{fmtN(l[k], 1)}</b>
                    <input type="range" min="-5" max="5" step="0.1" value={l[k]} disabled={!l.power} onChange={e => set({ [k]: Number(e.target.value) })} />
                  </label>
                ))}
                <div className="lx-two">
                  <button type="button" className="lx-mini on" disabled={!l.power} onClick={() => dispatch({ type: 'LDV_AUTO_ALIGN' })}>Auto-align</button>
                  <button type="button" className="lx-mini" disabled={!l.power} onClick={() => dispatch({ type: 'LDV_AUTOFOCUS' })}>QuickSnap focus</button>
                </div>

                <div className="lx-sub-h">Focus Memory</div>
                <div className="lx-fmem">
                  {[0, 1, 2].map(idx => {
                    const slot = focusMem[idx];
                    return (
                      <div key={idx} className="lx-fmem-row">
                        <span className="lx-fmem-lbl">M{idx + 1}</span>
                        <small>{slot ? `X${slot.x.toFixed(1)} Y${slot.y.toFixed(1)} F${slot.f.toFixed(1)}` : 'empty'}</small>
                        <button type="button" className="lx-xs" disabled={!l.power} onClick={() => setFocusMem(m => { const next = [...m] as [FocusSlot, FocusSlot, FocusSlot]; next[idx] = { x: l.alignmentX || 0, y: l.alignmentY || 0, f: l.focus || 0 }; return next; })}>Save</button>
                        <button type="button" className="lx-xs on" disabled={!l.power || !slot} onClick={() => slot && set({ alignmentX: slot.x, alignmentY: slot.y, focus: slot.f })}>Recall</button>
                      </div>
                    );
                  })}
                </div>

                <div className="lx-sub-h">Scanning Head View</div>
                <div className="lx-segbtn" role="group" aria-label="Select scanning head">
                  {([0, 1, 2] as const).map(i => (
                    <button key={i} type="button" aria-pressed={head === i} onClick={() => setHead(i)}>Head {i + 1} · {['X', 'Y', 'Z'][i]}</button>
                  ))}
                </div>
                <div className="lx-head-front-wrap">
                  <ScanHeadFront laserOn={!!(l.power && l.shutter && !state.chamber.doorOpen)} scanning={scanning} focus={l.focus || 0} index={head} />
                </div>

                <label className="lx-chk"><input type="checkbox" checked={showGrid} onChange={e => setShowGrid(e.target.checked)} /> Live Video scan grid</label>
                <div className="lx-chk-wrap">
                  <label className="lx-chk"><input type="checkbox" checked={showGeo} onChange={e => setShowGeo(e.target.checked)} /> 670 nm Geometry Scan overlay</label>
                  <HelpInfo termKey="geometry_scan" />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT AREA */}
        <div className="lx-right">
          {/* TOP RACK BAY */}
          <div className="lx-rack">
            <div className="lx-rack-fe">
              <FrontEndPanel
                power={!!l.power} shutter={!!l.shutter} doorOpen={!!state.chamber.doorOpen} scanning={scanning} stalled={!!stalled}
                signal={cd.returnPct} range={cfg.range} filter={cfg.filter} decoderLocked={l.decoderLocked !== false}
                tracking={cfg.tracking} genOn={cfg.genOn} triggerArmed={cfg.trigger !== 'Free run'} overload={cd.overload}
                facilityPower={!!state.facility.power}
                onPower={() => set({ power: !l.power, shutter: l.power ? false : l.shutter })}
                onShutter={() => set({ shutter: !l.shutter })}
                onRange={range => set({ range })}
                onFilter={filter => set({ filter })}
                onGen={() => set({ genOn: !cfg.genOn })}
                onTracking={() => set({ tracking: !cfg.tracking })}
              />
            </div>

            <div className="lx-commander">
              <div className="lx-cmd-btns">
                <button type="button" className={`lx-acq ${scanning ? 'is-scanning' : block ? 'is-blocked' : 'is-ready'}${pressed ? ' is-pressed' : ''}`} aria-pressed={scanning} onClick={() => acquire()} data-acquire-3d-scan>
                  <span className="lx-acq-ico" aria-hidden="true">{scanning ? <Square size={18} /> : <ScanLine size={19} />}</span>
                  <span className="lx-acq-txt">
                    <b>{scanning ? `STOP · ${pct}% (${secLeft}s)` : 'ACQUIRE'}</b>
                    <small>{scanning ? scenario.short : block || `${scenario.short} · ${scenario.fixed ? `${total} pts` : `${n}×${n}`} · ~${Math.round(scanSeconds(scenario.id, l.grid, l) / speed)}s`}</small>
                  </span>
                  {scanning && <i className="lx-acq-bar" style={{ width: `${pct}%` }} aria-hidden="true" />}
                </button>

                {!macroRunning && (
                  <button
                    type="button" className="lx-cmd-all" disabled={busy || !!macroBlock} title={macroBlock || allMacro.blurb}
                    onClick={() => { setResTab('report'); dispatch({ type: 'LDV_QUEUE_RUN', name: allMacro.name, steps: allMacro.steps, opts: allMacro.opts || {} }); }}
                  >
                    <Play size={14} /><span><b>RUN ALL 13</b><small>~{Math.round(estimateSeconds(allMacro.steps, l, 1) / speed)}s</small></span>
                  </button>
                )}
              </div>

              {why && <p className="lx-why" role="alert">{why}.</p>}

              {macroRunning && queueRun && (
                <div className="lx-macro-strip">
                  <div className="lx-ms-top">
                    <b>{queueRun.name}</b>
                    <span>{queueRun.index + 1}/{queueRun.steps.length}{queueRun.opts.loops > 1 ? ` · R${queueRun.loop}/${queueRun.opts.loops}` : ''}</span>
                  </div>
                  <div className="lx-ms-bar"><i style={{ width: `${Math.round(mProg.pct * 100)}%` }} /></div>
                  <div className="lx-ms-ctl">
                    <small>{queueRun.message}</small>
                    <button type="button" className="lx-xs" onClick={() => dispatch({ type: queueRun.status === 'paused' ? 'LDV_QUEUE_RESUME' : 'LDV_QUEUE_PAUSE' })} aria-label={queueRun.status === 'paused' ? 'Resume macro' : 'Pause macro'}>
                      {queueRun.status === 'paused' ? <Play size={10} /> : <Pause size={10} />}
                    </button>
                    <button type="button" className="lx-xs" onClick={() => dispatch({ type: 'LDV_QUEUE_SKIP' })} aria-label="Skip step"><SkipForward size={10} /></button>
                    <button type="button" className="lx-xs bad" onClick={() => dispatch({ type: 'LDV_QUEUE_ABORT' })} aria-label="Abort macro"><Square size={10} /></button>
                  </div>
                </div>
              )}

              <div className="lx-telem-row">
                <div className="lx-hbars" title="Optical return per scanning head">
                  {heads.map((rv, i) => (
                    <div key={i} className="lx-hbar">
                      <span>H{i + 1}</span>
                      <div><i style={{ width: `${rv}%` }} className={rv > 60 ? 'ok' : rv > 30 ? 'mid' : 'bad'} /></div>
                      <b>{l.power && l.shutter ? `${Math.round(rv)}%` : '–'}</b>
                    </div>
                  ))}
                </div>
                <div className="lx-live-read">
                  <span>Live point</span>
                  <b>{l.power && l.shutter ? livePeak.text : 'LASER OFF'}</b>
                </div>
                <div className="lx-cmd-mini">
                  <button type="button" className="lx-xs" disabled={!l.power} onClick={() => dispatch({ type: 'LDV_AUTO_ALIGN' })}>Align</button>
                  <button type="button" className="lx-xs" disabled={!l.power} onClick={() => dispatch({ type: 'LDV_AUTOFOCUS' })}>Focus</button>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM SPLIT: Visual Stage + Results Stage */}
          <div className="lx-split">
            {/* CENTER-BOTTOM: Visual Device Stage */}
            <section className="lx-stage" aria-label="Device camera and optical visuals">
              <div className="lx-stage-h">
                <div className="lx-tabs" role="tablist" aria-label="Device visual views">
                  {([['video', 'Live Video'], ['heads', '3-Head'], ['optical', 'Optics'], ['live', 'Spectrum']] as const).map(([id, label]) => (
                    <button key={id} type="button" role="tab" aria-selected={visTab === id} className={visTab === id ? 'sel' : ''} onClick={() => setVisTab(id)}>{label}</button>
                  ))}
                </div>
                <div className="lx-stage-tools">
                  {([0, 1, 2] as const).map(i => (
                    <button key={i} type="button" className={`lx-xs ${head === i ? 'on' : ''}`} aria-pressed={head === i} onClick={() => setHead(i)}>H{i + 1}</button>
                  ))}
                  <button type="button" className={`lx-xs ${showGrid ? 'on' : ''}`} aria-pressed={showGrid} onClick={() => setShowGrid(v => !v)}>Grid</button>
                </div>
              </div>

              <div className="lx-stage-body" role="tabpanel">
                {visTab === 'video' && (
                  <LdvVideo
                    power={!!l.power} shutter={!!l.shutter} doorOpen={!!state.chamber.doorOpen}
                    scanning={scanning} stalled={!!stalled}
                    progress={scanning ? (l.scanProgress || 0) : (shown?.field && shown.scenario === scenario.id ? 1 : 0)}
                    returnPct={cd.returnPct} focus={l.focus || 0} beamX={l.alignmentX || 0} beamY={l.alignmentY || 0}
                    scenario={scanning ? l.scanScenario : scenario.id} n={gridSide(l.grid)}
                    field={scanning ? preview.field : (shown?.field && shown.scenario === scenario.id ? shown.field : undefined)}
                    fieldKind={scanning ? preview.fieldKind : shown?.fieldKind}
                    head={head} showGrid={showGrid} vibrating={!!(l.power && l.shutter && !state.chamber.doorOpen)}
                  />
                )}
                {visTab === 'heads' && (
                  <div className="lx-heads-view">
                    <HeadLayout
                      power={!!l.power} shutter={!!l.shutter} doorOpen={!!state.chamber.doorOpen}
                      scanning={scanning} stalled={!!stalled} signal={cd.returnPct}
                      alignX={l.alignmentX || 0} alignY={l.alignmentY || 0} focus={l.focus || 0}
                      selected={head} onSelect={setHead}
                      showGeometry={showGeo || (scanning && l.scanScenario === 'geometry') || (!scanning && scenario.id === 'geometry')}
                    />
                  </div>
                )}
                {visTab === 'optical' && (
                  <div className="lx-optical-view">
                    <HeadDiagram power={!!l.power} shutter={!!l.shutter} scanning={scanning} stalled={!!stalled} quality={l.power && l.shutter ? cd.returnPct : 0} progress={l.scanProgress || 0} />
                  </div>
                )}
                {visTab === 'live' && (
                  <div className="lx-live-pane">
                    {l.power && l.shutter && !state.chamber.doorOpen ? (
                      <>
                        <SeriesPlot s={live.series!} />
                        <div className="lx-live-nums">
                          <span>f₀ <b>{(f0 / 1000).toFixed(4)} kHz</b></span>
                          <span>Q <b>{cd.q.toFixed(0)}</b></span>
                          <span>Vel <b>{convertVelocity(cd.peakVel, f0, 'vel').text}</b></span>
                          <span>Disp <b>{convertVelocity(cd.peakVel, f0, 'disp').text}</b></span>
                          <span>Accel <b>{convertVelocity(cd.peakVel, f0, 'accel').text}</b></span>
                          <span>SNR <b>{live.snr.toFixed(0)}:1</b></span>
                        </div>
                      </>
                    ) : (
                      <div className="lx-empty">
                        <Radar size={28} aria-hidden="true" />
                        <b>Laser inactive</b>
                        <span>Power on the LDV, close the chamber door, and open the shutter to watch the live single-point spectrum update in real time.</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* RIGHT-BOTTOM: Scan Results & Macro Report Stage */}
            <section id="ldv-results" className={`lx-results${l.scanNew && !scanning ? ' is-new' : ''}${scanning ? ' is-live' : ''}`} aria-label="Scan results and macro report">
              <div className="lx-res-h">
                <div className="lx-tabs" role="tablist" aria-label="Results views">
                  <button type="button" role="tab" aria-selected={resTab === 'result'} className={resTab === 'result' ? 'sel' : ''} onClick={() => setResTab('result')}>
                    Result
                    {l.scanNew && !scanning && <span className="lx-newbadge">NEW</span>}
                    {scanning && <span className="lx-newbadge live">LIVE</span>}
                  </button>
                  <button type="button" role="tab" aria-selected={resTab === 'report'} className={resTab === 'report' ? 'sel' : ''} onClick={() => setResTab('report')}>
                    Macro{queueRun ? ` (${queueRun.entries.length})` : ''}
                  </button>
                  <button type="button" role="tab" aria-selected={resTab === 'history'} className={resTab === 'history' ? 'sel' : ''} onClick={() => setResTab('history')}>
                    History ({history.length})
                  </button>
                  <button type="button" role="tab" aria-selected={resTab === 'manual'} className={resTab === 'manual' ? 'sel' : ''} onClick={() => setResTab('manual')}>
                    Manual
                  </button>
                </div>

                <div className="lx-unit" role="group" aria-label="Measurement units">
                  {([['vel', 'mm/s'], ['disp', 'nm'], ['accel', 'm/s²']] as const).map(([u, lbl]) => (
                    <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)}>{lbl}</button>
                  ))}
                </div>
              </div>

              {/* Pinned top Export & Action Bar when viewing a result (kept clear of bottom-right Live Operation bar) */}
              {resTab === 'result' && shown && !scanning && (
                <div className="lx-res-actions">
                  <button type="button" className="lx-xs" onClick={() => saveFile(`sphere-ldv-${shown.scenario}-${shown.iso.replace(/[:.]/g, '-')}.csv`, resultCsv(shown), 'text/csv')}><Download size={10} /> CSV</button>
                  <button type="button" className="lx-xs" onClick={() => saveFile(`sphere-ldv-${shown.scenario}-${shown.iso.replace(/[:.]/g, '-')}.json`, JSON.stringify(shown, null, 2), 'application/json')}><Download size={10} /> JSON</button>
                  <button type="button" className="lx-xs" onClick={() => saveFile(`sphere-ldv-${shown.scenario}-${shown.iso.replace(/[:.]/g, '-')}.uff`, exportUff(shown), 'text/plain')} title="Universal File Format (Datasets 151/55/58)"><Download size={10} /> UFF</button>
                  <button type="button" className="lx-xs" onClick={() => exportPng(shown)}><ImageIcon size={10} /> PNG</button>
                  <button type="button" className="lx-xs" onClick={() => addNote(shown)}><FileText size={10} /> Notebook</button>
                  <button type="button" className="lx-xs on" onClick={() => dispatch({ type: 'LDV_SET_REFERENCE' })} disabled={viewId !== 'latest' && viewId !== history[0]?.id} title="Keep the latest scan as baseline">Keep Ref</button>
                </div>
              )}

              <div className="lx-res-scroll" ref={resScrollRef} role="tabpanel">
                {resTab === 'result' && (
                  <>
                    {shown ? (
                      <>
                        <div className="lx-res-meta-bar">
                          <b>{shown.title}</b>
                          <span>{stampOf(shown.iso)}{shown.operator ? ` · ${shown.operator}` : ''}</span>
                        </div>
                        <ResultView r={shown} revealed={scanning ? l.scanProgress || 0 : 1} live={scanning} unit={unit} onAutoAlign={() => dispatch({ type: 'LDV_AUTO_ALIGN' })} visRef={resultVisRef} />
                        {ref && !scanning && (
                          <div className="lx-compare">
                            <b>vs Reference</b> ({ref.title}, {ref.clock}): Δf₀ <em>{fmtN(shown.f0 - ref.f0, 2)} Hz</em> · Δpeak <em>{fmtN(((shown.peakVel - ref.peakVel) / Math.max(1e-6, ref.peakVel)) * 100, 1)}%</em> · Δpos <em>{shown.position.map((v, i) => (v - (ref.position[i] ?? 0)).toFixed(1)).join('·')} mm</em>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="lx-empty">
                        <ScanLine size={32} aria-hidden="true" />
                        <b>No scan result yet</b>
                        <span>Switch the LDV on, open the shutter, and press <em>ACQUIRE</em> or <em>RUN ALL 13</em>. Results populate right here without scrolling.</span>
                      </div>
                    )}
                  </>
                )}

                {resTab === 'report' && (
                  <LdvMacroReport
                    run={queueRun} dispatch={dispatch} busy={busy} blockMsg={macroBlock}
                    onOpenResult={rid => { setViewId(rid); setResTab('result'); }}
                    onNote={addMacroNote}
                    onRerun={r => dispatch({ type: 'LDV_QUEUE_RUN', name: r.name, steps: r.steps, opts: r.opts })}
                  />
                )}

                {resTab === 'history' && (
                  <div className="lx-hist-pane">
                    <div className="lx-hist-bar">
                      <div className="lx-segbtn" role="group" aria-label="Filter history by verdict">
                        {(['all', 'good', 'fair', 'poor'] as const).map(v => (
                          <button key={v} type="button" aria-pressed={histFilter === v} onClick={() => setHistFilter(v)}>{v}</button>
                        ))}
                      </div>
                      <button type="button" className="lx-xs bad" disabled={!history.length || scanning} onClick={() => { dispatch({ type: 'LDV_CLEAR_HISTORY' }); setViewId('latest'); }}>
                        <Trash2 size={10} /> Clear
                      </button>
                    </div>
                    {!filteredHistory.length ? (
                      <p className="lx-q-empty">No matching scans in history yet.</p>
                    ) : (
                      <div className="lx-hist-list">
                        {filteredHistory.map((h, i) => (
                          <button
                            key={h.id} type="button"
                            className={`lx-hist-row ${((viewId === 'latest' && i === 0 && histFilter === 'all') || viewId === h.id) ? 'sel' : ''}`}
                            onClick={() => { setViewId(h.id); setResTab('result'); }}
                          >
                            <span className={`lx-vpill v-${h.verdict === 'good' ? 'ok' : h.verdict}`}>{h.verdict.toUpperCase()}</span>
                            <b>{h.title}</b>
                            <small>{(h.f0 / 1000).toFixed(3)} kHz · SNR {h.snr.toFixed(0)}:1</small>
                            <span>{h.clock}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {resTab === 'manual' && (
                  <div className="lx-manual">
                    <p>{LDV_ABOUT.what}</p>
                    <p>{LDV_ABOUT.howHere}</p>
                    <h3>Hardware &amp; Specifications</h3>
                    <div className="lx-spec-grid">
                      <div><b>Laser</b><span>633 nm HeNe · Class 2 (&lt;1 mW)</span></div>
                      <div><b>Geometry Unit</b><span>660–680 nm diode rangefinder</span></div>
                      <div><b>Decoders</b><span>DV-04 / VD-02 / VD-06 / VD-05</span></div>
                      <div><b>3D Triangulation</b><span>3 scan heads → X, Y, Z velocity</span></div>
                    </div>
                    <h3>Capabilities</h3>
                    <ul>{LDV_ABOUT.does.map(t => <li key={t}>{t}</li>)}</ul>
                    <h3>Operating Limits</h3>
                    <ul>{LDV_ABOUT.limits.map(t => <li key={t}>{t}</li>)}</ul>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
