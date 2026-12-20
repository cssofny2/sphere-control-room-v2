import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TUTORIAL_CHAPTERS, TUTORIAL_TRUTH_BANNER, type TutorialChapter, type TutorialLayer } from './tutorialData';
import TutorialVisual, { buildCues, cueAt } from './TutorialVisual';
import './tutorial.css';

export interface TutorialHost {
  /** Navigate to the chapter's workspace and, when macro is on, dispatch its safe simulated lab actions. */
  onChapter: (chapter: TutorialChapter, macro: boolean) => void;
  /** Exit: host restores the pre-tutorial snapshot and clears planted/blind flags. */
  onClose: () => void;
  reducedMotion?: boolean;
}

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
};

/**
 * Macro tutorial player: 12 chapters, Talia narration in plain-English and
 * scientific layers, segmented timeline scrub, captions/transcript, speed,
 * chapter back/forward, keyboard control. Synthetic simulator only —
 * pre-results, planned twin platforms not built, planted effects teaching only.
 */
export default function TutorialPlayer({ host }: { host: TutorialHost }) {
  const [idx, setIdx] = useState(0);
  const [layer, setLayer] = useState<TutorialLayer>('plain');
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [captions, setCaptions] = useState(true);
  const [showTranscript, setShowTranscript] = useState(false);
  const [macro, setMacro] = useState(true);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingSeek = useRef<number | null>(null);
  const chapter = TUTORIAL_CHAPTERS[idx];
  const track = chapter[layer];
  const duration = track.duration;
  const reduced = !!host.reducedMotion;

  const totals = useMemo(() => {
    const starts: number[] = []; let acc = 0;
    for (const c of TUTORIAL_CHAPTERS) { starts.push(acc); acc += c[layer].duration; }
    return { starts, total: acc };
  }, [layer]);
  const globalTime = totals.starts[idx] + Math.min(time, duration);

  // Chapter entry: navigate + macro actions (host dispatches existing lab actions).
  useEffect(() => { host.onChapter(chapter, macro); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [idx]);

  // Load track when chapter/layer changes; preserve play state and, on layer
  // toggle, the proportional position inside the same chapter.
  useEffect(() => {
    const a = audioRef.current; if (!a) return;
    a.playbackRate = speed; a.muted = muted;
    const seek = pendingSeek.current; pendingSeek.current = null;
    const apply = () => { if (seek != null && Number.isFinite(a.duration)) a.currentTime = seek * a.duration; };
    if (a.readyState >= 1) apply(); else a.addEventListener('loadedmetadata', apply, { once: true });
    if (playing) a.play().catch(() => setPlaying(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, layer]);

  useEffect(() => { const a = audioRef.current; if (a) { a.playbackRate = speed; a.muted = muted; } }, [speed, muted]);

  const goChapter = (next: number, autoplay = playing) => {
    const clamped = Math.max(0, Math.min(TUTORIAL_CHAPTERS.length - 1, next));
    setTime(0); setIdx(clamped); setPlaying(autoplay);
  };
  const togglePlay = () => {
    const a = audioRef.current; if (!a) return;
    if (playing) { a.pause(); setPlaying(false); }
    else { a.play().then(() => setPlaying(true)).catch(() => setPlaying(false)); }
  };
  const seekGlobal = (g: number) => {
    const target = Math.max(0, Math.min(totals.total - 0.1, g));
    let ci = TUTORIAL_CHAPTERS.length - 1;
    for (let i = 0; i < TUTORIAL_CHAPTERS.length; i++) {
      if (target < totals.starts[i] + TUTORIAL_CHAPTERS[i][layer].duration) { ci = i; break; }
    }
    const within = target - totals.starts[ci];
    if (ci !== idx) { pendingSeek.current = within / TUTORIAL_CHAPTERS[ci][layer].duration; setIdx(ci); setTime(within); }
    else { const a = audioRef.current; if (a) a.currentTime = within; setTime(within); }
  };
  const toggleLayer = () => {
    pendingSeek.current = duration > 0 ? Math.min(1, time / duration) : 0;
    setLayer(l => (l === 'plain' ? 'sci' : 'plain'));
  };

  const cues = useMemo(() => buildCues(track.transcript, duration), [track, duration]);
  const caption = cues[cueAt(cues, time)]?.text || '';
  const paragraphs = useMemo(() => track.transcript.split(/\n\s*\n/).filter(Boolean), [track]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest('input, select, textarea')) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') { if (t.closest('button')) return; e.preventDefault(); togglePlay(); }
    else if (e.key === 'ArrowRight' && e.shiftKey) { e.preventDefault(); goChapter(idx + 1); }
    else if (e.key === 'ArrowLeft' && e.shiftKey) { e.preventDefault(); goChapter(idx - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); seekGlobal(globalTime + 10); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); seekGlobal(globalTime - 10); }
    else if (k === 'd') toggleLayer();
    else if (k === 'c') setCaptions(c => !c);
    else if (k === 'm') setMuted(m => !m);
    else if (k === 'escape') host.onClose();
  };

  return (
    <section className={`tutorial-player${reduced ? ' is-reduced-motion' : ''}`} data-tutorial-player
      aria-label="Guided macro tutorial" onKeyDown={onKeyDown}>
      <div className="tutorial-truth" role="note" data-tutorial-truth>{TUTORIAL_TRUTH_BANNER}</div>
      <header className="tutorial-head">
        <div>
          <h2>Guided macro tutorial — Chapter {chapter.n} of 12: {chapter.title}</h2>
          <p>{layer === 'plain' ? 'Plain English' : 'Scientific detail'} · narrated by Talia · {fmt(duration)} this chapter · {fmt(totals.total)} total in this layer.
            {reduced ? ' Reduced motion respected: no animated transitions.' : ''}</p>
          {chapter.n === 8 && <p className="tutorial-planted" data-planted-label>PLANTED EFFECT: ON (TEACHING ONLY) — synthetic shift, not evidence.</p>}
        </div>
        <button type="button" className="chrome-button" data-tutorial-exit onClick={host.onClose}>Exit tutorial (restore my lab)</button>
      </header>

      <audio ref={audioRef} src={track.audio} preload="metadata" data-tutorial-audio
        onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
        onEnded={() => { if (idx < TUTORIAL_CHAPTERS.length - 1) goChapter(idx + 1, true); else setPlaying(false); }} />

      <TutorialVisual chapter={chapter.n} title={chapter.title} cues={cues} time={time}
        onSeek={t => seekGlobal(totals.starts[idx] + t)} />

      <div className="tutorial-segments" role="group" aria-label="Tutorial chapters timeline">
        {TUTORIAL_CHAPTERS.map((c, i) => (
          <button key={c.n} type="button" data-tutorial-chapter={c.n}
            className={`tutorial-segment${i === idx ? ' is-current' : ''}`}
            style={{ flexGrow: c[layer].duration }}
            aria-current={i === idx ? 'true' : undefined}
            title={`Chapter ${c.n}: ${c.title} (${fmt(c[layer].duration)})`}
            aria-label={`Go to chapter ${c.n}: ${c.title}`}
            onClick={() => goChapter(i)}>
            <span className="tutorial-segment-fill" style={{ width: i < idx ? '100%' : i === idx ? `${duration ? (time / duration) * 100 : 0}%` : '0%' }} />
            <span className="tutorial-segment-label">{c.n}</span>
          </button>
        ))}
      </div>
      <label className="tutorial-scrub">
        <span>Timeline {fmt(globalTime)} / {fmt(totals.total)}</span>
        <input type="range" min={0} max={Math.floor(totals.total)} step={1} value={Math.floor(globalTime)}
          aria-label="Scrub tutorial timeline" data-tutorial-scrub
          onChange={e => seekGlobal(Number(e.target.value))} />
      </label>

      <div className="tutorial-controls" role="group" aria-label="Tutorial controls">
        <button type="button" onClick={() => goChapter(idx - 1)} disabled={idx === 0} aria-label="Previous chapter">⏮ Chapter</button>
        <button type="button" onClick={() => seekGlobal(globalTime - 10)} aria-label="Back 10 seconds">−10s</button>
        <button type="button" onClick={togglePlay} data-tutorial-play aria-label={playing ? 'Pause tutorial' : 'Play tutorial'}>{playing ? '⏸ Pause' : '▶ Play'}</button>
        <button type="button" onClick={() => seekGlobal(globalTime + 10)} aria-label="Forward 10 seconds">+10s</button>
        <button type="button" onClick={() => goChapter(idx + 1)} disabled={idx === TUTORIAL_CHAPTERS.length - 1} aria-label="Next chapter">Chapter ⏭</button>
        <label>Speed
          <select value={speed} aria-label="Playback speed" onChange={e => setSpeed(Number(e.target.value))}>
            {[0.75, 1, 1.25, 1.5, 2].map(s => <option key={s} value={s}>{s}×</option>)}
          </select>
        </label>
        <button type="button" onClick={toggleLayer} data-tutorial-detail aria-pressed={layer === 'sci'}>
          {layer === 'plain' ? 'More detail (scientific)' : 'Back to plain English'}
        </button>
        <button type="button" onClick={() => setCaptions(c => !c)} aria-pressed={captions}>Captions {captions ? 'on' : 'off'}</button>
        <button type="button" onClick={() => setShowTranscript(s => !s)} aria-pressed={showTranscript}>Transcript</button>
        <button type="button" onClick={() => setMuted(m => !m)} aria-pressed={muted}>{muted ? 'Unmute' : 'Mute'}</button>
        <label className="tutorial-macro-toggle">
          <input type="checkbox" checked={macro} data-tutorial-macro
            onChange={e => { setMacro(e.target.checked); host.onChapter(chapter, e.target.checked); }} />
          Drive the lab (macro)
        </label>
      </div>
      <p className="tutorial-keys">Keyboard: Space/K play-pause · ←/→ ±10s · Shift+←/→ chapter · D detail · C captions · M mute · Esc exit.</p>

      {captions && <p className="tutorial-caption" aria-live="polite" data-tutorial-caption>{caption}</p>}

      <div className="tutorial-macro" data-tutorial-macro-steps>
        <h3>What the macro does in this chapter</h3>
        <p>{chapter.macro}</p>
        <ul>{chapter.macroSteps.map(s => <li key={s}>{s}</li>)}</ul>
        <p className="tutorial-note">Macro actions dispatch the simulator's existing controls only. Nothing here is measured data;
          sham/ABBA execution and twin hardware are planned, not built. Exiting restores your pre-tutorial lab state and clears planted/blind flags.</p>
      </div>

      <ol className="tutorial-chapter-list" aria-label="Tutorial chapter list">
        {TUTORIAL_CHAPTERS.map((c, i) => (
          <li key={c.n}>
            <button type="button" onClick={() => goChapter(i)} aria-current={i === idx ? 'true' : undefined}
              className={i === idx ? 'is-current' : ''}>
              {c.n}. {c.title} <span>({fmt(c[layer].duration)})</span>
            </button>
          </li>
        ))}
      </ol>

      {showTranscript && (
        <div className="tutorial-transcript" data-tutorial-transcript>
          <h3>Transcript — Chapter {chapter.n} ({layer === 'plain' ? 'plain English' : 'scientific detail'})</h3>
          {paragraphs.map((p, i) => (
            <button key={i} type="button" className="tutorial-transcript-line"
              aria-label={`Seek near transcript paragraph ${i + 1}`}
              onClick={() => seekGlobal(totals.starts[idx] + (i / paragraphs.length) * duration)}>
              {p}
            </button>
          ))}
          <p className="tutorial-note">Full text file: <a href={track.text}>{track.text}</a></p>
        </div>
      )}
    </section>
  );
}
