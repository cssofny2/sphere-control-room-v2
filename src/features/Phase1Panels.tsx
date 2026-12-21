import React, { useState } from 'react';

// Phase 1 (SPHERE Research, LLC): chamber controls, instrument presets and
// guarded numeric entry. All values are simulator state only; nothing here
// represents a physical facility or measured result.

export const clampFinite = (value: unknown, min: number, max: number, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/** Number input that commits on blur/Enter, so typing never spams the reducer
 *  (and never invalidates VNA calibration per keystroke). NaN is rejected and
 *  the committed value is clamped to [min, max]. */
export function GuardedNumber({ label, value, min, max, step = 1, unit = '', disabled = false, onCommit }: {
  label: string; value: number; min: number; max: number; step?: number; unit?: string;
  disabled?: boolean; onCommit: (v: number) => void;
}) {
  const commit = (raw: string) => {
    if (raw.trim() === '') return;
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    onCommit(clampFinite(n, min, max, value));
  };
  return (
    <label className="phase1-field">
      <span>{label}{unit ? ` (${unit})` : ''} <em>{min}…{max}</em></span>
      <input key={String(value)} type="number" defaultValue={value} min={min} max={max} step={step}
        disabled={disabled} aria-label={label}
        onBlur={e => commit(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
    </label>
  );
}

const presetKey = (id: string) => `sphere.phase1.preset.${id}`;

/** Save / load / clear one named instrument preset in localStorage. */
export function PresetBar({ id, label, capture, apply }: {
  id: string; label: string; capture: () => Record<string, unknown>;
  apply: (preset: Record<string, any>) => void;
}) {
  const [note, setNote] = useState('');
  const save = () => {
    try { localStorage.setItem(presetKey(id), JSON.stringify(capture())); setNote('Preset saved in this browser.'); }
    catch { setNote('Preset could not be saved (storage unavailable).'); }
  };
  const load = () => {
    try {
      const raw = localStorage.getItem(presetKey(id));
      if (!raw) { setNote('No saved preset yet.'); return; }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') { setNote('Saved preset is unreadable; not applied.'); return; }
      apply(parsed); setNote('Preset applied.');
    } catch { setNote('Saved preset is unreadable; not applied.'); }
  };
  const clear = () => { try { localStorage.removeItem(presetKey(id)); } catch { /* ignore */ } setNote('Preset cleared.'); };
  return (
    <div className="phase1-presets" role="group" aria-label={`${label} preset`}>
      <span>{label} preset</span>
      <button type="button" onClick={save}>Save</button>
      <button type="button" onClick={load}>Load</button>
      <button type="button" onClick={clear}>Clear</button>
      {note && <span role="status" className="phase1-note">{note}</span>}
    </div>
  );
}

function Toggle({ label, checked, disabled = false, title, onChange }: {
  label: string; checked: boolean; disabled?: boolean; title?: string; onChange: (on: boolean) => void;
}) {
  return (
    <label className="phase1-toggle" title={title}>
      <span>{label}</span>
      <input type="checkbox" aria-label={label} checked={!!checked} disabled={disabled}
        onChange={e => onChange(e.target.checked)} />
      <b aria-hidden="true">{checked ? 'ON' : 'OFF'}</b>
    </label>
  );
}

/** Legacy training chamber controls wired to the existing PATCH / MOVE_STAGE
 *  reducer actions. LOC-1A is the twin sealed-platform rail-swap model; legacy controls are training-only;
 *  these controls operate only the separate legacy training simulation. */
export function ChamberControls({ state, dispatch }: { state: any; dispatch: any }) {
  const c = state.chamber, st = state.stage;
  const set = (domain: string, patch: Record<string, unknown>) => dispatch({ type: 'PATCH', domain, patch });
  const power = !!state.facility.power;
  const turboBlocked = c.pressure > 50;
  const axis = (key: 'x' | 'y' | 'z', label: string) => (
    <label key={key} className="phase1-field">
      <span>Stage {label} <em>{Number(st[key]).toFixed(1)} mm · actual {Number(st[`actual${label}`] ?? st[key]).toFixed(1)}</em></span>
      <input type="range" min={-35} max={35} step={0.5} value={clampFinite(st[key], -35, 35, 0)}
        aria-label={`Stage ${label} millimetres`} disabled={!power}
        onChange={e => set('stage', { [key]: clampFinite(e.target.value, -35, 35, 0) })} />
    </label>
  );
  return (
    <div className="phase1-panel" data-phase1="chamber-controls">
      <div className="phase1-head">
        <span>Legacy Chamber &amp; Stage Controls</span>
        <span className="phase1-note">training simulation only</span>
      </div>
      {!power && <p className="phase1-warn" role="status">Facility power is off — close the main breaker to operate pumps and stage.</p>}
      <div className="phase1-grid">
        <Toggle label="Roughing pump" checked={c.roughing} disabled={!power || c.doorOpen}
          title={c.doorOpen ? 'Close the chamber door first' : 'Evacuate toward rough vacuum'}
          onChange={on => set('chamber', { roughing: on, ...(on ? { vent: false } : {}) })} />
        <Toggle label="Turbo pump" checked={c.turbo} disabled={!power || c.doorOpen || (turboBlocked && !c.turbo)}
          title={turboBlocked ? 'Turbo is interlocked above 50 Torr — rough down first' : 'High-vacuum pump'}
          onChange={on => set('chamber', { turbo: on, ...(on ? { vent: false } : {}) })} />
        <Toggle label="Vent valve" checked={c.vent} disabled={!power}
          title="Vent to atmosphere; pumps stop while venting"
          onChange={on => set('chamber', on ? { vent: true, roughing: false, turbo: false } : { vent: false })} />
        <Toggle label="Faraday cage" checked={c.faraday} disabled={!power}
          title="Grounded EMI shield; validation requires it on"
          onChange={on => set('chamber', { faraday: on })} />
        <Toggle label="Vibration isolation" checked={c.isolation} disabled={!power}
          title="Pneumatic isolation; validation requires it on"
          onChange={on => set('chamber', { isolation: on })} />
        <Toggle label="Stage clamp" checked={st.clampActive} disabled={!power}
          title="Mechanical clamp; stage motion is rejected while clamped"
          onChange={on => set('stage', { clampActive: on })} />
      </div>
      {turboBlocked && <p className="phase1-note">Turbo interlock: pressure {Number(c.pressure).toFixed(1)} Torr is above the 50 Torr crossover. Start the roughing pump (vent closed, door closed) first.</p>}
      <div className="phase1-grid">
        {axis('x', 'X')}{axis('y', 'Y')}{axis('z', 'Z')}
      </div>
      <div className="phase1-row">
        <button type="button" disabled={!power || c.vent || c.doorOpen || st.clampActive}
          title={c.vent ? 'Close the vent before moving the stage' : 'Command the XYZ stage to the slider position'}
          onClick={() => dispatch({ type: 'MOVE_STAGE', position: { x: st.x, y: st.y, z: st.z } })}>Move stage to sliders</button>
        <button type="button" disabled={!power || st.clampActive}
          onClick={() => dispatch({ type: 'HOME_STAGE' })}>Home stage</button>
        <button type="button" onClick={() => set('stage', { x: 0, y: 0, z: 0 })}>Zero sliders</button>
      </div>
      <ul className="phase1-checks" aria-label="Chamber validation readiness">
        <li data-ok={c.pressure < 1e-3}>Pressure &lt; 1e-3 Torr — now {Number(c.pressure).toExponential(1)} Torr</li>
        <li data-ok={!!c.faraday}>Faraday shielding {c.faraday ? 'on' : 'OFF'}</li>
        <li data-ok={!!c.isolation}>Vibration isolation {c.isolation ? 'on' : 'OFF'}</li>
        <li data-ok={!st.moving && !st.settling && !st.clampActive}>Stage settled &amp; unclamped</li>
      </ul>
      <PresetBar id="chamber" label="Chamber + stage"
        capture={() => ({ chamber: { targetTemp: c.targetTemp, thermostat: c.thermostat, faraday: c.faraday, isolation: c.isolation }, stage: { x: st.x, y: st.y, z: st.z } })}
        apply={p => { if (p.chamber) set('chamber', p.chamber); if (p.stage) set('stage', p.stage); }} />
    </div>
  );
}
