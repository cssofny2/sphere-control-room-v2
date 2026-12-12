import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Download, FileText, Pause, Play, Plus, RotateCcw, SkipForward, Square, Trash2, Upload } from 'lucide-react';
import { LDV_GRIDS, LDV_MODES, LDV_SCENARIO_BY_ID, gridSide, type LdvMode } from './ldvModel';
import { ALL_TESTS_ORDER, BUILTIN_MACROS, estimateSeconds, reportCsv, runProgress, scanStep, stepLabel, withUid, type LdvMacro, type LdvMacroOpts, type LdvQueueItem, type LdvQueueRun, type LdvStep } from './ldvQueue';

const STORAGE_KEY = 'sphere.ldv.macros.v1';
const saveFile = (name: string, text: string, type: string) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
const loadUserMacros = (): LdvMacro[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((m: any) => m && m.id && m.name && Array.isArray(m.steps)) : [];
  } catch { return []; }
};
const saveUserMacros = (list: LdvMacro[]) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch { /* storage blocked */ }
};

export function LdvMacroBuilder({
  state, dispatch, queue, setQueue, macroName, setMacroName, opts, setOpts, blockMsg, busy, HelpInfo,
}: {
  state: any; dispatch: (a: any) => void;
  queue: LdvQueueItem[]; setQueue: React.Dispatch<React.SetStateAction<LdvQueueItem[]>>;
  macroName: string; setMacroName: (v: string) => void;
  opts: LdvMacroOpts; setOpts: React.Dispatch<React.SetStateAction<LdvMacroOpts>>;
  blockMsg: string; busy: boolean; HelpInfo: any;
}) {
  const [userMacros, setUserMacros] = useState<LdvMacro[]>(() => loadUserMacros());
  const [saveInput, setSaveInput] = useState('');
  const [importNote, setImportNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const speed = Math.max(1, Number(state.facility?.speed) || 1);
  const allMacro = BUILTIN_MACROS[0];
  const allEta = Math.round(estimateSeconds(allMacro.steps, state.ldv, 1) / speed);
  const qEta = Math.round(estimateSeconds(queue, state.ldv, opts.loops) / speed);

  useEffect(() => { saveUserMacros(userMacros); }, [userMacros]);

  const launch = (name: string, steps: LdvStep[], runOpts: Partial<LdvMacroOpts>) => {
    dispatch({ type: 'LDV_QUEUE_RUN', name, steps, opts: runOpts });
  };
  const loadPreset = (m: LdvMacro) => {
    setQueue(m.steps.map(withUid));
    setMacroName(m.name);
    setOpts(prev => ({ ...prev, ...(m.opts || {}) }));
  };
  const move = (idx: number, dir: -1 | 1) => {
    const to = idx + dir;
    if (to < 0 || to >= queue.length) return;
    setQueue(prev => { const next = [...prev]; [next[idx], next[to]] = [next[to], next[idx]]; return next; });
  };
  const dup = (idx: number) => setQueue(prev => { const next = [...prev]; next.splice(idx + 1, 0, withUid(prev[idx])); return next; });
  const del = (idx: number) => setQueue(prev => prev.filter((_, i) => i !== idx));
  const patchItem = (idx: number, p: Partial<LdvQueueItem>) => setQueue(prev => prev.map((it, i) => (i === idx ? ({ ...it, ...p } as LdvQueueItem) : it)));

  const saveCustom = () => {
    const nm = saveInput.trim() || macroName.trim() || `Custom (${queue.length} steps)`;
    if (!queue.length) return;
    const cleanSteps: LdvStep[] = queue.map(({ uid: _u, ...rest }) => rest as LdvStep);
    const created: LdvMacro = { id: `user-${Date.now().toString(36)}`, name: nm, blurb: `${cleanSteps.length} custom step(s).`, steps: cleanSteps, opts: { ...opts } };
    setUserMacros(prev => [created, ...prev.slice(0, 14)]);
    setMacroName(nm);
    setSaveInput('');
  };
  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      const rawSteps = Array.isArray(parsed) ? parsed : parsed?.steps;
      if (!Array.isArray(rawSteps)) throw new Error('Expected a steps array.');
      const valid: LdvQueueItem[] = [];
      for (const s of rawSteps) {
        if (s?.kind === 'align' || s?.kind === 'reference') valid.push(withUid({ kind: s.kind }));
        else if (s?.kind === 'wait') valid.push(withUid({ kind: 'wait', seconds: Math.max(1, Math.min(120, Number(s.seconds) || 5)) }));
        else if (s?.kind === 'scan' && LDV_SCENARIO_BY_ID[s.scenario]) valid.push(scanStep(s.scenario, { grid: s.grid, mode: s.mode }));
      }
      if (!valid.length) throw new Error('No valid LDV steps found.');
      setQueue(valid);
      if (parsed?.name) setMacroName(String(parsed.name));
      setImportNote(`Loaded ${valid.length} step(s).`);
    } catch (err: any) {
      setImportNote(err?.message || 'Could not parse JSON queue.');
    }
  };

  return (
    <div className="lx-macro-deck">
      <div className="lx-deck-row">
        <span className="lx-card-h">Macros &amp; Test Queue</span>
        <HelpInfo termKey="ldv_macro" />
      </div>

      <button
        type="button"
        className="lx-run-all"
        disabled={busy || !!blockMsg}
        title={blockMsg || allMacro.blurb}
        onClick={() => launch(allMacro.name, allMacro.steps, allMacro.opts || {})}
      >
        <Play size={14} />
        <span><b>Run EVERY Test (All 13)</b><small>{blockMsg || `15 steps · ~${allEta} s at ${speed}×`}</small></span>
      </button>

      <div className="lx-sub-h">Built-in &amp; saved macros</div>
      <div className="lx-preset-list">
        {[...BUILTIN_MACROS, ...userMacros].map(m => {
          const eta = Math.round(estimateSeconds(m.steps, state.ldv, m.opts?.loops ?? 1) / speed);
          return (
            <div key={m.id} className="lx-preset-row" title={m.blurb}>
              <div className="lx-preset-meta">
                <b>{m.name}</b>
                <small>{m.steps.length} steps · ~{eta} s</small>
              </div>
              <button type="button" className="lx-xs" onClick={() => loadPreset(m)} title="Load into queue editor">Load</button>
              <button type="button" className="lx-xs on" disabled={busy || !!blockMsg} onClick={() => launch(m.name, m.steps, m.opts || {})} title={blockMsg || `Run ${m.name}`}>
                <Play size={10} />
              </button>
              {!m.builtin && (
                <button type="button" className="lx-xs bad" onClick={() => setUserMacros(prev => prev.filter(x => x.id !== m.id))} aria-label={`Delete ${m.name}`} title="Delete saved macro">
                  <Trash2 size={10} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="lx-sub-h">
        <span>Queue ({queue.length} steps · ~{qEta} s)</span>
        <button type="button" className="lx-xs" disabled={!queue.length} onClick={() => setQueue([])}>Clear</button>
      </div>

      <div className="lx-q-add">
        <button type="button" className="lx-xs" onClick={() => setQueue(p => [...p, scanStep(state.ldv.scanScenario || 'modemap')])}><Plus size={10} /> Selected</button>
        <button type="button" className="lx-xs" onClick={() => setQueue(p => [...p, ...ALL_TESTS_ORDER.map(id => scanStep(id))])}><Plus size={10} /> All 13</button>
        <button type="button" className="lx-xs" onClick={() => setQueue(p => [...p, withUid({ kind: 'align' })])}>+ Align</button>
        <button type="button" className="lx-xs" onClick={() => setQueue(p => [...p, withUid({ kind: 'wait', seconds: 5 })])}>+ Wait 5s</button>
        <button type="button" className="lx-xs" onClick={() => setQueue(p => [...p, withUid({ kind: 'reference' })])}>+ Ref</button>
      </div>

      <div className="lx-q-list" role="list" aria-label="Queued test steps">
        {!queue.length ? (
          <p className="lx-q-empty">Queue is empty. Load a macro above or add tests with +.</p>
        ) : queue.map((item, idx) => (
          <div key={item.uid} className="lx-q-item" role="listitem">
            <span className="lx-q-num">{idx + 1}</span>
            <div className="lx-q-main">
              <b>{stepLabel(item)}</b>
              {item.kind === 'scan' && (
                <div className="lx-q-cfg">
                  {!LDV_SCENARIO_BY_ID[item.scenario]?.fixed && (
                    <select aria-label={`Grid for step ${idx + 1}`} value={item.grid ?? state.ldv.grid} onChange={e => patchItem(idx, { grid: Number(e.target.value) })}>
                      {LDV_GRIDS.map(g => <option key={g} value={g}>{gridSide(g)}×{gridSide(g)}</option>)}
                    </select>
                  )}
                  {item.scenario === 'modemap' && (
                    <select aria-label={`Mode for step ${idx + 1}`} value={item.mode ?? state.ldv.mode} onChange={e => patchItem(idx, { mode: e.target.value as LdvMode })}>
                      {(Object.keys(LDV_MODES) as LdvMode[]).map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  )}
                </div>
              )}
              {item.kind === 'wait' && (
                <div className="lx-q-cfg">
                  <input type="number" min={1} max={120} aria-label={`Wait seconds for step ${idx + 1}`} value={item.seconds} onChange={e => patchItem(idx, { seconds: Math.max(1, Math.min(120, Number(e.target.value) || 1)) })} />
                  <span>s</span>
                </div>
              )}
            </div>
            <div className="lx-q-btns">
              <button type="button" className="lx-xs" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Move up"><ArrowUp size={10} /></button>
              <button type="button" className="lx-xs" disabled={idx === queue.length - 1} onClick={() => move(idx, 1)} aria-label="Move down"><ArrowDown size={10} /></button>
              <button type="button" className="lx-xs" onClick={() => dup(idx)} aria-label="Duplicate"><Copy size={10} /></button>
              <button type="button" className="lx-xs bad" onClick={() => del(idx)} aria-label="Remove"><Trash2 size={10} /></button>
            </div>
          </div>
        ))}
      </div>

      <div className="lx-q-opts">
        <label className="lx-opt-num">Loops<input type="number" min={1} max={20} value={opts.loops} onChange={e => setOpts(o => ({ ...o, loops: Math.max(1, Math.min(20, Number(e.target.value) || 1)) }))} /></label>
        <label><input type="checkbox" checked={opts.autoAlign} onChange={e => setOpts(o => ({ ...o, autoAlign: e.target.checked }))} /> Auto-align first</label>
        <label><input type="checkbox" checked={opts.retryPoor} onChange={e => setOpts(o => ({ ...o, retryPoor: e.target.checked }))} /> Retry POOR once</label>
        <label><input type="checkbox" checked={opts.stopOnPoor} onChange={e => setOpts(o => ({ ...o, stopOnPoor: e.target.checked }))} /> Stop on POOR</label>
      </div>

      <button
        type="button"
        className="lx-mini on lx-q-run"
        disabled={!queue.length || busy || !!blockMsg}
        title={blockMsg || 'Run this custom queue'}
        onClick={() => launch(macroName || 'Custom queue', queue, opts)}
      >
        <Play size={12} /> Run Queue ({queue.length} steps · ~{qEta} s)
      </button>

      <div className="lx-q-save">
        <input type="text" placeholder="Save macro as…" value={saveInput} onChange={e => setSaveInput(e.target.value)} aria-label="Macro name" />
        <button type="button" className="lx-xs on" disabled={!queue.length} onClick={saveCustom}>Save</button>
        <button type="button" className="lx-xs" disabled={!queue.length} onClick={() => saveFile('sphere-ldv-queue.json', JSON.stringify({ name: macroName, opts, steps: queue }, null, 2), 'application/json')} title="Export queue JSON"><Download size={10} /></button>
        <button type="button" className="lx-xs" onClick={() => fileRef.current?.click()} title="Import queue JSON"><Upload size={10} /></button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
      </div>
      {importNote && <small className="lx-hint">{importNote}</small>}
    </div>
  );
}

export function LdvMacroReport({
  run, dispatch, onOpenResult, onNote, onRerun, busy, blockMsg,
}: {
  run: LdvQueueRun | null; dispatch: (a: any) => void;
  onOpenResult: (resultId: string) => void; onNote: (run: LdvQueueRun) => void;
  onRerun: (run: LdvQueueRun) => void; busy: boolean; blockMsg: string;
}) {
  if (!run) {
    return (
      <div className="lx-empty">
        <Play size={28} aria-hidden="true" />
        <b>No macro report yet</b>
        <span>Press <em>Run All 13</em> in the rack commander or build a custom queue in the <em>Macros</em> tab to run multiple LDV tests unattended.</span>
      </div>
    );
  }
  const prog = runProgress(run);
  const ok = run.entries.filter(e => e.status === 'ok').length;
  const fair = run.entries.filter(e => e.status === 'fair').length;
  const poor = run.entries.filter(e => e.status === 'poor').length;
  const active = run.status === 'running' || run.status === 'paused';

  return (
    <div className="lx-report">
      <div className="lx-rep-h">
        <div>
          <b>{run.name}</b>
          <small>Started {run.startedClock}{run.endedClock ? ` · Ended ${run.endedClock}` : ''} · {run.message}</small>
        </div>
        <span className={`lx-rep-badge st-${run.status}`}>{run.status.toUpperCase()}</span>
      </div>

      <div className="lx-rep-bar"><i style={{ width: `${Math.round(prog.pct * 100)}%` }} /></div>

      <div className="lx-rep-stats">
        <span>Steps <b>{prog.done}/{prog.total}</b></span>
        <span>Round <b>{run.loop}/{run.opts.loops}</b></span>
        <span className="ok">Good <b>{ok}</b></span>
        <span className="mid">Fair <b>{fair}</b></span>
        <span className="bad">Poor <b>{poor}</b></span>
      </div>

      <div className="lx-rep-ctl">
        {active ? (
          <>
            <button type="button" className="lx-mini" onClick={() => dispatch({ type: run.status === 'paused' ? 'LDV_QUEUE_RESUME' : 'LDV_QUEUE_PAUSE' })}>
              {run.status === 'paused' ? <><Play size={11} /> Resume</> : <><Pause size={11} /> Pause</>}
            </button>
            <button type="button" className="lx-mini" onClick={() => dispatch({ type: 'LDV_QUEUE_SKIP' })}><SkipForward size={11} /> Skip</button>
            <button type="button" className="lx-mini bad" onClick={() => dispatch({ type: 'LDV_QUEUE_ABORT' })}><Square size={11} /> Stop</button>
          </>
        ) : (
          <>
            <button type="button" className="lx-mini on" disabled={busy || !!blockMsg} onClick={() => onRerun(run)} title={blockMsg || 'Run this macro again'}><RotateCcw size={11} /> Re-run</button>
            <button type="button" className="lx-mini" onClick={() => saveFile(`sphere-ldv-macro-${run.id}.csv`, reportCsv(run), 'text/csv')}><Download size={11} /> CSV Report</button>
            <button type="button" className="lx-mini" onClick={() => saveFile(`sphere-ldv-macro-${run.id}.json`, JSON.stringify(run, null, 2), 'application/json')}><Download size={11} /> JSON</button>
            <button type="button" className="lx-mini" onClick={() => onNote(run)}><FileText size={11} /> Notebook</button>
            <button type="button" className="lx-mini" onClick={() => dispatch({ type: 'LDV_QUEUE_CLEAR_REPORT' })}>Clear</button>
          </>
        )}
      </div>

      <div className="lx-rep-tbl-wrap">
        <table className="lx-rep-tbl">
          <thead><tr><th>#</th><th>Step</th><th>Verdict</th><th>SNR</th><th>f₀ (kHz)</th><th>Peak</th><th>Note</th></tr></thead>
          <tbody>
            {run.entries.map(e => (
              <tr key={`${e.n}-${e.uid}`} className={e.resultId ? 'is-link' : ''} onClick={() => e.resultId && onOpenResult(e.resultId)} title={e.resultId ? 'Click to view scan result' : undefined}>
                <td>{e.n}</td>
                <td>{e.label}{run.opts.loops > 1 ? <small> R{e.loop}</small> : null}</td>
                <td><span className={`lx-vpill v-${e.status}`}>{e.status.toUpperCase()}</span></td>
                <td>{e.snr !== undefined ? `${e.snr.toFixed(0)}:1` : '–'}</td>
                <td>{e.f0 !== undefined ? (e.f0 / 1000).toFixed(3) : '–'}</td>
                <td>{e.peakVel !== undefined ? `${e.peakVel.toFixed(2)} mm/s` : '–'}</td>
                <td>{e.note || e.clock}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
