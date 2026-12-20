import React, { useCallback, useEffect, useRef, useState } from 'react';
import { tourById, type TourId, type TourStep } from './tourScripts';
import './tour.css';

export interface TourHost {
  /** Move the app to the step's section/view/camera. */
  goToStep: (step: TourStep) => void;
  /** Snapshot simulator state before the tour; returns a restore function. */
  snapshot: () => () => void;
  /** Clear any planted/teaching effect. Called on exit and finish. */
  clearPlanted: () => void;
  reducedMotion: boolean;
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Estimated dwell: narration at ~150wpm (demo uses scripted seconds), min 4s. */
export function stepMs(step: TourStep, speed: number): number {
  const base = step.seconds ? step.seconds * 1000 : Math.max(4000, (words(step.narration) / 150) * 60000);
  return base / speed;
}

export default function TourController({ tourId, host, onClose }: { tourId: TourId; host: TourHost; onClose: (resume?: { tourId: TourId; step: number }) => void }) {
  const tour = tourById(tourId);
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(() => { try { return localStorage.getItem('sphere.tourMuted') === '1'; } catch { return false; } });
  const [captions, setCaptions] = useState(true);
  const [transcript, setTranscript] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [done, setDone] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const restoreRef = useRef<(() => void) | null>(null);
  const idxRef = useRef(0); idxRef.current = idx;
  const step = tour.steps[idx];

  const stopSpeech = () => { try { window.speechSynthesis?.cancel(); } catch { /* no TTS */ } };
  const speak = useCallback((text: string, rate: number) => {
    if (muted || !('speechSynthesis' in window)) return;
    stopSpeech();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = Math.min(2, Math.max(0.6, rate));
    const v = window.speechSynthesis.getVoices().find(x => x.lang?.startsWith('en') && /natural|neural|google/i.test(x.name))
      || window.speechSynthesis.getVoices().find(x => x.lang?.startsWith('en'));
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  }, [muted]);

  const finish = useCallback((completed: boolean) => {
    window.clearTimeout(timer.current); stopSpeech();
    host.clearPlanted();
    restoreRef.current?.(); restoreRef.current = null;
    if (completed) setDone(true);
    else onClose({ tourId, step: idxRef.current });
  }, [host, onClose, tourId]);

  // Snapshot once on mount; restore on unmount no matter how we leave.
  useEffect(() => {
    restoreRef.current = host.snapshot();
    return () => { window.clearTimeout(timer.current); stopSpeech(); host.clearPlanted(); restoreRef.current?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (done || paused) return;
    host.goToStep(step);
    speak(step.narration, speed);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (idxRef.current >= tour.steps.length - 1) finish(true);
      else setIdx(i => i + 1);
    }, stepMs(step, speed));
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, paused, done, speed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish(false);
      if (e.key === ' ' && (e.target as HTMLElement)?.tagName !== 'BUTTON') { e.preventDefault(); setPaused(p => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finish]);

  const toggleMute = () => setMuted(m => {
    const next = !m;
    try { localStorage.setItem('sphere.tourMuted', next ? '1' : '0'); } catch { /* ignore */ }
    if (next) stopSpeech(); else speak(step.narration, speed);
    return next;
  });

  if (done) return (
    <div className="tour-card" role="dialog" aria-label={`${tour.label} complete`} data-tour-done>
      <div className="tour-chip">Synthetic simulator · Pre-results · Nothing built yet</div>
      <h2>{tour.label} complete</h2>
      <p>Synthetic demo. Nothing built, nothing measured. Standard physics expects no change; either answer gets published by SPHERE Research, LLC.</p>
      <div className="tour-controls">
        <button type="button" onClick={() => { setDone(false); setIdx(0); restoreRef.current = host.snapshot(); }}>Replay</button>
        <button type="button" onClick={() => onClose()}>Explore freely</button>
      </div>
    </div>
  );

  return (
    <div className="tour-card" role="dialog" aria-label={tour.label} data-tour={tourId} data-tour-step={idx}>
      <div className="tour-chip">Synthetic simulator · Pre-results · Nothing built yet</div>
      <div className="tour-head">
        <strong>{tour.label}</strong>
        <span>Step {idx + 1} of {tour.steps.length} · {tour.duration}</span>
        <button type="button" aria-label="Exit tour" onClick={() => finish(false)}>✕</button>
      </div>
      <div className="tour-progress" aria-hidden="true"><i style={{ width: `${((idx + 1) / tour.steps.length) * 100}%` }} /></div>
      <h2>{step.title}</h2>
      {captions && <p className="tour-caption" aria-live="polite">{step.caption}</p>}
      <p className="tour-narration">{step.narration}</p>
      {transcript && (
        <ol className="tour-transcript">
          {tour.steps.map((s, i) => <li key={i} className={i === idx ? 'current' : ''}><b>{s.title}.</b> {s.narration}</li>)}
        </ol>
      )}
      <div className="tour-controls">
        <button type="button" disabled={idx === 0} onClick={() => setIdx(i => Math.max(0, i - 1))}>Back</button>
        <button type="button" aria-pressed={paused} onClick={() => { if (!paused) { stopSpeech(); window.clearTimeout(timer.current); } setPaused(p => !p); }}>{paused ? 'Resume' : 'Pause'}</button>
        <button type="button" onClick={() => idx >= tour.steps.length - 1 ? finish(true) : setIdx(i => i + 1)}>Next</button>
        <button type="button" onClick={() => finish(true)}>Skip to summary</button>
        <button type="button" aria-pressed={muted} onClick={toggleMute}>{muted ? 'Unmute' : 'Mute'}</button>
        <button type="button" aria-pressed={captions} onClick={() => setCaptions(c => !c)}>Captions</button>
        <button type="button" aria-pressed={transcript} onClick={() => setTranscript(t => !t)}>Transcript</button>
        <label>Speed
          <select aria-label="Tour speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
            <option value={0.75}>0.75×</option><option value={1}>1×</option><option value={1.25}>1.25×</option><option value={1.5}>1.5×</option>
          </select>
        </label>
        <button type="button" onClick={() => finish(false)}>Exit</button>
      </div>
      {host.reducedMotion && <p className="tour-note">Reduced motion is on: camera cuts instead of glides.</p>}
    </div>
  );
}
