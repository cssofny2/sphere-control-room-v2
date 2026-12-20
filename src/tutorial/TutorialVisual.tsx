import React, { useMemo } from 'react';

/** Sentence-level visual cues synced to Talia narration (plain + scientific).
 * Cue timing is proportional to sentence length within the chapter track, so
 * scrubbing, speed, and More-detail all land on the matching visual. */
export interface VisualCue { start: number; end: number; text: string; kind: string; label: string }

const RULES: [RegExp, string, string][] = [
  [/planted|injection|fake|label/i, 'planted', 'Planted teaching effect — labelled, synthetic'],
  [/abba|sham|swap|control|blind|pre-register/i, 'controls', 'Controls: swap · sham · ABBA'],
  [/null|uncertainty|publish|bound|estimate|interval/i, 'analysis', 'Difference estimate ± uncertainty'],
  [/vacuum|pump|pressure|air|molecule|outgas|leak/i, 'vacuum', 'Vacuum: pressure falling in decades'],
  [/temperature|thermal|soak|warm|expand|drift/i, 'thermal', 'Thermal soak: traces flattening'],
  [/resonan|peak|ring|note|frequency|kilohertz|excit|drive|amplitude/i, 'resonance', 'Resonance peak (~21 kHz estimate)'],
  [/position|stage|servo|coordinate|separation|alignment|crosshair/i, 'position', 'Positioning: logged coordinates'],
  [/shield|faraday|vibration|seismic|damping|field/i, 'shielding', 'Shielding + vibration damping (planned)'],
  [/sphere|copper|geometry|diameter|wall|shell/i, 'sphere', 'Twin hollow copper spheres · 101.6 mm OD'],
  [/chamber|seal|door|cradle|load|inspect|clean|glove|fingerprint/i, 'chamber', 'Chamber prep: inspect, load, seal'],
  [/clock|sync|timestamp|logger|ready|checklist|power|interlock|sensor/i, 'startup', 'Startup: power, sensors, clocks, interlocks'],
  [/difference|trace|data|run|sample|noise|record|raw/i, 'measurement', 'Measurement: twin traces + difference'],
  [/shutdown|archive|checksum|standby|park|summary/i, 'shutdown', 'Shutdown: park, archive, standby'],
  [/safety|hazard|planned|not built|claim|status|real/i, 'status', 'Status: planned, not built — pre-results'],
];

export function buildCues(transcript: string, duration: number): VisualCue[] {
  const sentences = transcript.split(/\n\s*\n/).flatMap(p => p.split(/(?<=[.!?])\s+/)).map(s => s.trim()).filter(Boolean);
  const totalChars = sentences.reduce((a, s) => a + s.length, 0) || 1;
  let acc = 0;
  return sentences.map(text => {
    const start = (acc / totalChars) * duration;
    acc += text.length;
    const end = (acc / totalChars) * duration;
    const rule = RULES.find(([re]) => re.test(text));
    return { start, end, text, kind: rule?.[1] ?? 'twin', label: rule?.[2] ?? 'Twin platforms (planned, not built)' };
  });
}
export const cueAt = (cues: VisualCue[], t: number) => Math.max(0, cues.findIndex(c => t < c.end) === -1 ? cues.length - 1 : cues.findIndex(c => t < c.end));

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function TutorialVisual({ chapter, title, cues, time, onSeek }: {
  chapter: number; title: string; cues: VisualCue[]; time: number; onSeek: (t: number) => void;
}) {
  const active = cueAt(cues, time);
  const cue = cues[active];
  const kind = cue?.kind ?? 'twin';
  const hl = (k: string) => kind === k ? 'tv-hl' : '';
  const progress = useMemo(() => cue && cue.end > cue.start ? Math.min(1, Math.max(0, (time - cue.start) / (cue.end - cue.start))) : 0, [cue, time]);
  return (
    <figure className="tutorial-visual" data-tutorial-visual data-visual-kind={kind} data-visual-cue={active}
      aria-label={`Synced visual for chapter ${chapter}: ${cue?.label ?? title}`}>
      <svg viewBox="0 0 640 300" role="img" aria-label={cue?.label}>
        <rect x="8" y="8" width="624" height="284" rx="12" className="tv-bg" />
        {/* twin chambers */}
        {[70, 370].map((x, i) => (
          <g key={x} className={hl(i === 0 ? 'chamber' : 'twin')}>
            <rect x={x} y="60" width="200" height="170" rx="14" className={`tv-chamber ${hl('chamber')} ${hl('shielding')}`} />
            <rect x={x - 12} y="48" width="224" height="194" rx="18" className={`tv-shield ${hl('shielding')}`} />
            <circle cx={x + 100} cy="145" r="46" className={`tv-sphere ${hl('sphere')} ${hl('resonance')}`} />
            <ellipse cx={x + 100} cy="145" rx={46 + (kind === 'resonance' ? 8 : 0)} ry="18" className={`tv-ring ${hl('resonance')}`} />
            <rect x={x + 30} y="205" width="140" height="10" className={`tv-stage ${hl('position')}`} />
            <text x={x + 100} y="40" textAnchor="middle" className="tv-label">{i === 0 ? 'PLATFORM A' : 'PLATFORM B'}</text>
            <text x={x + 100} y="262" textAnchor="middle" className="tv-small">101.6 mm · 1.5875 mm wall</text>
            {kind === 'vacuum' && [0,1,2,3,4,5].map(n => <circle key={n} cx={x + 35 + n * 28} cy={85 + (n % 3) * 22} r="3" className="tv-mol" opacity={0.9 - progress * 0.7} />)}
            {kind === 'position' && <g className="tv-cross"><line x1={x+100} y1="75" x2={x+100} y2="215"/><line x1={x+30} y1="145" x2={x+170} y2="145"/></g>}
          </g>
        ))}
        <line x1="282" y1="145" x2="358" y2="145" className={`tv-link ${hl('controls')} ${hl('measurement')}`} />
        {kind === 'controls' && <text x="320" y="128" textAnchor="middle" className="tv-label">A → B → B → A</text>}
        {/* bottom instrument strip: gauge / traces / peak / checklist */}
        <g className="tv-strip">
          <rect x="70" y="272" width="500" height="0" />
          {(kind === 'vacuum' || kind === 'thermal' || kind === 'measurement' || kind === 'analysis') &&
            <polyline points={`70,285 170,${285 - progress * 8} 270,${278 - progress * 4} 370,276 470,275 570,275`} className={`tv-trace ${hl(kind)}`} />}
          {kind === 'resonance' && <path d="M70 288 L250 288 Q320 238 390 288 L570 288" className="tv-trace tv-hl" />}
          {kind === 'startup' && ['Power','Sensors','Clocks','READY'].map((s, i) =>
            <g key={s}><rect x={90 + i * 125} y="272" width="105" height="18" rx="4" className={progress * 4 > i ? 'tv-check-on' : 'tv-check'} /><text x={142 + i * 125} y="285" textAnchor="middle" className="tv-small">{s}</text></g>)}
          {kind === 'planted' && <g><rect x="215" y="268" width="210" height="22" rx="5" className="tv-planted" /><text x="320" y="283" textAnchor="middle" className="tv-small">PLANTED — TEACHING ONLY</text></g>}
          {kind === 'shutdown' && <text x="320" y="285" textAnchor="middle" className="tv-label">Park · archive · checksum · standby</text>}
          {kind === 'status' && <text x="320" y="285" textAnchor="middle" className="tv-label">Pre-results · $0 raised · planned, not built</text>}
        </g>
      </svg>
      <figcaption>
        <strong data-visual-label>{cue?.label}</strong>
        <span> · cue {active + 1}/{cues.length} · {fmt(cue?.start ?? 0)}–{fmt(cue?.end ?? 0)} · visual follows narration; scrub to jump both.</span>
        <div className="tutorial-cue-bar" aria-hidden="true"><span style={{ width: `${progress * 100}%` }} /></div>
        <div className="tutorial-cue-list" role="group" aria-label="Visual cues in this chapter">
          {cues.map((c, i) => (
            <button key={i} type="button" data-visual-cue-btn={i} className={i === active ? 'is-current' : ''}
              aria-current={i === active ? 'true' : undefined} title={`${fmt(c.start)} ${c.label}`}
              onClick={() => onSeek(c.start + 0.01)}>{i + 1}</button>
          ))}
        </div>
      </figcaption>
    </figure>
  );
}
