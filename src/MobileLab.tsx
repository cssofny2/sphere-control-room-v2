import React, { useEffect, useRef, useState } from 'react';

const SCENARIOS = [
  { id: 'null', label: 'Null (no effect expected)', delta: 0 },
  { id: 'planted', label: 'Planted signal (teaching)', delta: 42 },
  { id: 'thermal', label: 'Thermal drift (teaching)', delta: -18 },
] as const;

export default function MobileLab({ onFull, onNavigate }: { onFull: () => void; onNavigate?: (page: string) => void }) {
  const [running, setRunning] = useState(false);
  const [scenario, setScenario] = useState<(typeof SCENARIOS)[number]>(SCENARIOS[0]);
  const [tick, setTick] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!running) return;
    timer.current = window.setInterval(() => setTick(t => t + 1), 500);
    return () => window.clearInterval(timer.current);
  }, [running]);
  const noise = Math.sin(tick * 1.7) * 3 + Math.cos(tick * 0.6) * 2;
  const deltaPpb = running || tick ? scenario.delta + noise : 0;
  const freqKhz = 21 + (deltaPpb / 1e9) * 21;
  const go = (page: string) => {
    onFull();
    if (onNavigate) onNavigate(page);
    else window.location.hash = `#/${page}`;
  };
  return (
    <main className="mobile-lab">
      <div className="mobile-notice" role="note">
        <strong>Full simulator designed for a workstation browser.</strong>
        <span>Simplified mobile view below — same idea, phone-sized.</span>
      </div>
      <span className="mobile-truth">LEVEL 0 · SYNTHETIC · PRE-RESULTS</span>
      <p className="mobile-plain"><strong>Simulation only.</strong> No physical apparatus has been built, no experimental measurements have been taken, and every readout is synthetic from stated assumptions. Education, design rehearsal, and analysis testing only; not evidence for or against the hypothesis. Pre-results, $0 raised. Conceived and directed by Mike Goodman; built with artificial intelligence (AI) assistance and human review.</p>
      <button type="button" className="mobile-full-button" onClick={onFull}>Open full simulator</button>
      <nav className="mobile-nav-links" aria-label="Full simulator pages">
        <button type="button" className="mobile-link" onClick={() => go('mission')}>Mission Control — power on &amp; watch it run</button>
        <button type="button" className="mobile-link" onClick={() => go('overview')}>Start Here &amp; Overview</button>
        <button type="button" className="mobile-link" onClick={() => go('learn')}>Learning Paths</button>
        <button type="button" className="mobile-link" onClick={() => go('overview')}>Help/Glossary</button>
      </nav>
      <h1>Does every object contain its location?</h1>
      <p className="mobile-plain">
        Two identical hollow copper spheres sit in twin sealed chambers. We ask whether a
        sphere's ringing frequency changes with where it is. Standard physics expects no
        change. This is a teaching simulation — no real instrument, no measurements yet.
      </p>
      <section className="mobile-twin" aria-label="Twin platform status, simulated and planned">
        {['Platform A', 'Platform B'].map((name, i) => (
          <div key={name} className="mobile-platform">
            <div className={`mobile-sphere ${running ? 'is-live' : ''}`} aria-hidden="true" />
            <strong>{name}</strong>
            <span>{running ? 'Simulating…' : 'Ready'} · vacuum + shielding (planned)</span>
            <span className="mobile-freq">{(freqKhz + (i ? deltaPpb / 1e9 * 21 : 0)).toFixed(6)} kHz</span>
          </div>
        ))}
      </section>
      <section className="mobile-readout" aria-live="polite">
        <div><span>Frequency</span><strong>~{freqKhz.toFixed(3)} kHz</strong></div>
        <div><span>Difference (Δ)</span><strong>{deltaPpb >= 0 ? '+' : ''}{deltaPpb.toFixed(1)} parts per billion (ppb)</strong></div>
        <div><span>Status</span><strong>{running ? 'Running (simulated)' : tick ? 'Paused' : 'Not started'}</strong></div>
      </section>
      <label className="mobile-field">Scenario
        <select value={scenario.id} onChange={e => setScenario(SCENARIOS.find(s => s.id === e.target.value) ?? SCENARIOS[0])}>
          {SCENARIOS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </label>
      <button type="button" className="mobile-run" onClick={() => setRunning(r => !r)}>
        {running ? 'Pause simulation' : tick ? 'Resume simulation' : 'Run simulation'}
      </button>
      <details className="mobile-details">
        <summary>Details</summary>
        <p>Frozen geometry: 101.6 mm OD, 1.5875 mm wall, ~21 kHz estimate. Twin platforms are planned, not built. Dense panels, tables and docks live in the full workstation simulator.</p>
        <a className="mobile-link" href="https://spheredesci.org/understand/">Plain-English explainer &amp; chapters</a>
        <a className="mobile-link" href="https://spheredesci.org/whitepaper/">Whitepaper</a>
      </details>
      <footer><img className="mobile-footer-mark" src="/brand/sphere-mark.svg" alt="" width={43} height={46} /> SPHERE Research, LLC · Pre-results · $0 raised</footer>
    </main>
  );
}
