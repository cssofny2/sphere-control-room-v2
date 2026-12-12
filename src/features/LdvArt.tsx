import React, { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { convertVelocity, fieldComponent, LDV_MODES, type LdvComponent, type LdvFieldKind, type LdvMode, type LdvSeries, type LdvUnit } from './ldvModel';

/* Pictures and plots for the LDV page: animated optical head, rotating vibrating sphere, heat-maps, Nyquist & interactive line plots. */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const interp = (stops: string[], u: number) => {
  const n = stops.length - 1, s = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(s)), f = s - i;
  const a = hex(stops[i]), b = hex(stops[i + 1]);
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(',')})`;
};

const STOPS = ['#2563eb', '#93c5fd', '#e5e7eb', '#fca5a5', '#dc2626'];
const SEQ = ['#0b1220', '#3b0f70', '#8c2981', '#de4968', '#fe9f6d', '#fcfdbf'];
const POLYTEC = ['#1d4ed8', '#06b6d4', '#22c55e', '#facc15', '#ef4444'];
const VIRIDIS = ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'];
const CIVIDIS = ['#002051', '#414d6b', '#7c7b78', '#b9ab63', '#fdea45'];

export type LdvPalette = 'diverge' | 'polytec' | 'viridis' | 'cividis';
export const LDV_PALETTES: { id: LdvPalette; label: string }[] = [
  { id: 'diverge', label: 'Blue–White–Red' },
  { id: 'polytec', label: 'Polytec Rainbow' },
  { id: 'viridis', label: 'Viridis (CVD-safe)' },
  { id: 'cividis', label: 'Cividis (CVD-safe)' },
];

/** Diverging blue–white–red ramp for signed displacement. t in [-1, 1]. */
export function diverge(t: number): string {
  return interp(STOPS, (clamp(t, -1, 1) + 1) / 2);
}
export function sequential(t: number): string {
  return interp(SEQ, clamp(t, 0, 1));
}
export function paletteStops(palette: LdvPalette, signed: boolean): string[] {
  if (palette === 'polytec') return POLYTEC;
  if (palette === 'viridis') return VIRIDIS;
  if (palette === 'cividis') return CIVIDIS;
  return signed ? STOPS : SEQ;
}
export function paletteColor(t: number, palette: LdvPalette = 'diverge', signed = true): string {
  const stops = paletteStops(palette, signed);
  const u = signed ? (clamp(t, -1, 1) + 1) / 2 : clamp(t, 0, 1);
  return interp(stops, u);
}

export function LdvIcon({ kind, size = 56 }: { kind: string; size?: number }) {
  const inner = (() => {
    switch (kind) {
      case 'sphere': return <><circle cx="30" cy="22" r="13" fill="#d9803f" stroke="#fcd34d" /><ellipse cx="30" cy="22" rx="13" ry="4.5" fill="none" stroke="#fff" strokeOpacity=".4" /><path className="lx-pulse" d="M17 22 a13 13 0 0 1 26 0" fill="none" stroke="#fb7185" strokeWidth="2" /></>;
      case 'spectrum': return <><path d="M4 38 L18 38 Q24 38 26 24 Q28 6 30 6 Q32 6 34 24 Q36 38 42 38 L56 38" fill="none" stroke="#e879f9" strokeWidth="2.2" className="lx-draw" /><line x1="30" x2="30" y1="4" y2="40" stroke="#fbbf24" strokeDasharray="2 3" /></>;
      case 'fft': return <><path className="lx-draw" d="M4 37 L11 37 L14 23 L17 37 L24 37 L27 7 L30 37 L35 37 L38 17 L41 37 L46 37 L49 27 L52 37 L56 37" fill="none" stroke="#e879f9" strokeWidth="1.9" /><line x1="4" x2="56" y1="38" y2="38" stroke="#334155" strokeWidth="1" /></>;
      case 'transfer': return <><path className="lx-draw" d="M4 28 Q22 28 28 10 Q34 28 56 30" fill="none" stroke="#e879f9" strokeWidth="2" /><path d="M4 12 C20 12 24 12 30 23 C36 34 40 34 56 34" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" /></>;
      case 'time': return <><path className="lx-draw" d="M4 23 q3 -12 6 0 t6 0 t6 0 t6 0 t6 0 t6 0 t6 0 t6 0" fill="none" stroke="#38bdf8" strokeWidth="1.9" /><line x1="16" x2="16" y1="5" y2="40" stroke="#fbbf24" strokeDasharray="2 2" /><polygon points="16,10 13,5 19,5" fill="#fbbf24" /></>;
      case 'linearity': return <><line x1="8" y1="36" x2="52" y2="8" stroke="#fb923c" strokeDasharray="3 2" strokeWidth="1.4" /><path className="lx-draw" d="M8 36 L36 18 Q44 13 52 13" fill="none" stroke="#e879f9" strokeWidth="2.1" /></>;
      case 'repeat': return <><line x1="6" y1="22" x2="54" y2="22" stroke="#64748b" strokeDasharray="2 2" /><rect x="6" y="15" width="48" height="14" fill="#e879f9" fillOpacity=".14" />{[10, 15, 20, 25, 30, 35, 40, 45, 50].map((x, i) => <circle key={x} cx={x} cy={22 + Math.sin(i * 2.3) * 5.5} r="2" fill="#e879f9" />)}</>;
      case 'geometry': return <><circle cx="30" cy="22" r="14" fill="#17102a" stroke="#5eead4" strokeWidth="1.4" /><ellipse cx="30" cy="22" rx="14" ry="5" fill="none" stroke="#5eead4" strokeOpacity=".55" /><ellipse cx="30" cy="22" rx="6" ry="14" fill="none" stroke="#5eead4" strokeOpacity=".55" /><line x1="16" y1="22" x2="44" y2="22" stroke="#5eead4" strokeOpacity=".35" /></>;
      case 'dropout': return <><rect x="8" y="6" width="44" height="32" rx="4" fill="#0b1220" stroke="#334155" />{[0, 1, 2, 3].map(r => [0, 1, 2, 3, 4, 5].map(c => <rect key={`${r}${c}`} x={10 + c * 6.8} y={8 + r * 7.2} width="6" height="6.4" fill={(r === 1 && c === 3) || (r === 2 && c === 1) ? '#07040d' : sequential(0.9 - Math.hypot(c - 2.5, r - 1.5) * 0.2)} />))}</>;
      case 'noise': return <><path className="lx-draw" d="M4 30 l3 -6 l3 9 l3 -12 l3 14 l3 -8 l3 3 l3 -14 l3 12 l3 -4 l3 6 l3 -10 l3 14 l3 -6 l3 4 l3 -8" fill="none" stroke="#4ade80" strokeWidth="1.8" /><path d="M4 38 H56" stroke="#334155" strokeDasharray="2 3" /></>;
      case 'location': return <><rect x="6" y="34" width="48" height="4" rx="2" fill="#475569" /><circle className="lx-slide" cx="14" cy="26" r="7" fill="#d9803f" stroke="#fcd34d" /><path d="M10 12 H50 M44 8 l6 4 l-6 4" stroke="#38bdf8" fill="none" strokeWidth="1.6" /></>;
      case 'decay': return <><path className="lx-draw" d="M4 22 q4 -16 8 0 t8 0 q3 -12 6 0 t6 0 q2 -8 4 0 t4 0 q1.5 -5 3 0 t3 0 q1 -3 2 0 t2 0" fill="none" stroke="#fb923c" strokeWidth="2" /><path d="M4 6 Q30 8 56 22" fill="none" stroke="#fb923c" strokeDasharray="3 3" opacity=".6" /></>;
      case 'align': return <><rect x="8" y="5" width="44" height="34" rx="4" fill="#0b1220" stroke="#334155" />{[0, 1, 2, 3, 4, 5].map(r => [0, 1, 2, 3, 4, 5, 6, 7].map(c => <rect key={`${r}${c}`} x={10 + c * 5.2} y={7 + r * 5.2} width="4.6" height="4.6" fill={sequential(1 - Math.hypot(c - 3.5, r - 2.5) / 5)} />))}<circle className="lx-pulse" cx="30" cy="20" r="3" fill="none" stroke="#fff" strokeWidth="1.4" /></>;
      default: return <circle cx="30" cy="22" r="10" fill="none" stroke="#e879f9" />;
    }
  })();
  return <svg viewBox="0 0 60 45" width={size} height={Math.round(size * 0.75)} className="lx-icon" aria-hidden="true" focusable="false"><rect x="1" y="1" width="58" height="43" rx="6" fill="#0a0710" stroke="#3a2250" />{inner}</svg>;
}

/** Animated optical head: laser → beam splitter → scanning mirror → sphere, with the reflected light returning to the detector. */
export function HeadDiagram({ power, shutter, scanning, stalled, quality, progress }: { power: boolean; shutter: boolean; scanning: boolean; stalled: boolean; quality: number; progress: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const on = power && shutter, q = clamp(quality / 100, 0, 1);
  return (
    <svg viewBox="0 0 520 300" className="lx-head" role="img" aria-label="Optical head: laser, beam splitter, scanning mirrors, sphere and detector">
      <defs>
        <radialGradient id={`${uid}cu`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#ffe3c4" /><stop offset=".4" stopColor="#d9803f" /><stop offset="1" stopColor="#4a2410" /></radialGradient>
        <filter id={`${uid}g`}><feGaussianBlur stdDeviation="2.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <rect x="6" y="6" width="508" height="288" rx="14" fill="#08060e" stroke="#2a1b3d" />
      <g transform="translate(18 30)"><rect width="86" height="64" rx="8" fill="#17102a" stroke={power ? '#e879f9' : '#3a2a52'} strokeWidth="2" /><text x="43" y="22" textAnchor="middle" fontSize="10" fontWeight="700" fill="#f5d0fe" fontFamily="ui-monospace,monospace">LASER</text><text x="43" y="36" textAnchor="middle" fontSize="8" fill="#a78bfa" fontFamily="ui-monospace,monospace">633 nm · Class 2</text><circle cx="14" cy="50" r="4" fill={power ? '#22c55e' : '#475569'} className={power ? 'lx-led' : ''} /><rect x="26" y="45" width="48" height="10" rx="3" fill="#0a0710" stroke="#3a2a52" /><rect x="27" y="46" width={on ? 46 : 0} height="8" rx="2" fill="#f43f5e" opacity=".8" /></g>
      <text x="28" y="116" fontSize="9" fill="#8b7aa8" fontFamily="ui-monospace,monospace">laser head</text>
      <path d="M104 62 H250" stroke={on ? '#ff4d63' : '#3a2a52'} strokeWidth={on ? 2.6 : 1.2} fill="none" className={on ? 'lx-beam' : ''} filter={on ? `url(#${uid}g)` : undefined} />
      <rect x="250" y="48" width="28" height="28" rx="3" transform="rotate(45 264 62)" fill="#1a1230" stroke="#a78bfa" strokeWidth="1.6" />
      <text x="264" y="94" textAnchor="middle" fontSize="8.5" fill="#a78bfa" fontFamily="ui-monospace,monospace">beam splitter</text>
      <path d="M264 76 V132" stroke={on ? '#ff4d63' : '#3a2a52'} strokeWidth={on ? 2.6 : 1.2} fill="none" className={on ? 'lx-beam' : ''} filter={on ? `url(#${uid}g)` : undefined} />
      <g transform="translate(264 140)"><g className={scanning && !stalled ? 'lx-mirror' : ''}><rect x="-20" y="-6" width="40" height="12" rx="3" fill="#1a1230" stroke="#e879f9" strokeWidth="1.6" /><rect x="-17" y="-3" width="34" height="3" fill="#f0abfc" opacity=".8" /></g></g>
      <text x="236" y="144" textAnchor="end" fontSize="8.5" fill="#e879f9" fontFamily="ui-monospace,monospace">X–Y scanning mirrors</text>
      <g className={scanning && !stalled ? 'lx-sweep' : ''} style={{ transformOrigin: '264px 146px' }}><path d="M264 146 V214" stroke={on ? '#ff4d63' : '#3a2a52'} strokeWidth={on ? 2.6 : 1.2} fill="none" className={on ? 'lx-beam' : ''} filter={on ? `url(#${uid}g)` : undefined} /></g>
      <rect x="196" y="206" width="136" height="76" rx="10" fill="#0a1018" stroke="#3b4d62" strokeWidth="2" />
      <circle cx="264" cy="244" r="24" fill={`url(#${uid}cu)`} stroke="#fcd34d" />
      <ellipse cx="264" cy="244" rx="24" ry="8" fill="none" stroke="#fff" strokeOpacity=".3" />
      {on && <circle className="lx-spot" cx="264" cy="222" r="3.4" fill="#ff8a98" filter={`url(#${uid}g)`} />}
      {scanning && !stalled && Array.from({ length: 16 }).map((_, i) => <circle key={i} className="lx-dot" cx={246 + (i % 4) * 12} cy={230 + Math.floor(i / 4) * 8} r="1.6" fill="#f0abfc" style={{ animationDelay: `${i * 0.12}s` }} />)}
      <path d="M270 214 C 330 190, 330 120, 292 70" stroke={on ? '#fde68a' : '#3a2a52'} strokeWidth={on ? 1.8 : 1} fill="none" strokeDasharray="6 5" opacity={0.25 + 0.75 * q * (on ? 1 : 0)} className={on ? 'lx-retline' : ''} />
      <text x="336" y="168" fontSize="8.5" fill="#fde68a" fontFamily="ui-monospace,monospace">reflected light ({Math.round(quality)}%)</text>
      <g transform="translate(374 40)"><rect width="128" height="72" rx="8" fill="#101a2a" stroke="#38bdf8" strokeWidth="1.6" /><text x="64" y="16" textAnchor="middle" fontSize="9" fontWeight="700" fill="#bae6fd" fontFamily="ui-monospace,monospace">DETECTOR + DECODER</text>
        <path className={on ? 'lx-fringe' : ''} d="M12 42 q6 -18 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0" fill="none" stroke="#5fd4ff" strokeWidth="1.8" opacity={on ? 0.4 + 0.6 * q : 0.15} /><text x="64" y="62" textAnchor="middle" fontSize="7.2" fill="#7dd3fc" fontFamily="ui-monospace,monospace">Doppler fringes → velocity</text></g>
      <path d="M292 70 L374 70" stroke={on ? '#fde68a' : '#3a2a52'} strokeDasharray="4 4" fill="none" className={on ? 'lx-retline' : ''} />
      {scanning && <g transform="translate(374 130)"><rect width="128" height="12" rx="6" fill="#0a0710" stroke="#3a2a52" /><rect x="1" y="1" width={126 * progress} height="10" rx="5" fill={stalled ? '#fb923c' : '#e879f9'} className={stalled ? 'lx-stall' : ''} /><text x="64" y="26" textAnchor="middle" fontSize="9" fill={stalled ? '#fdba74' : '#f5d0fe'} fontFamily="ui-monospace,monospace">{stalled ? 'STALLED' : `scanning ${Math.round(progress * 100)}%`}</text></g>}
    </svg>
  );
}

/** Rotating, vibrating sphere coloured by surface velocity / return / range deviation. Interactive drag-to-rotate + phase scrub + wireframe + nodal lines. */
export const SphereView = memo(function SphereView({
  field, n, mode, revealed = 1, amp = 1, animate = true, size = 260, spin = true,
  fieldKind = 'velocity', palette = 'diverge', phaseDeg, wireframe = false, showNodes = false, component = 'radial',
}: {
  field: number[]; n: number; mode: LdvMode; revealed?: number; amp?: number; animate?: boolean; size?: number; spin?: boolean;
  fieldKind?: LdvFieldKind; palette?: LdvPalette; phaseDeg?: number; wireframe?: boolean; showNodes?: boolean; component?: LdvComponent;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shownField = useMemo(() => (fieldKind === 'velocity' && component !== 'radial' ? fieldComponent(field, n, component) : field), [field, n, fieldKind, component]);
  const live = useRef({ field: shownField, n, revealed, amp, animate, spin, fieldKind, palette, phaseDeg, wireframe, showNodes, component });
  live.current = { field: shownField, n, revealed, amp, animate, spin, fieldKind, palette, phaseDeg, wireframe, showNodes, component };
  const drag = useRef({ down: false, px: 0, py: 0, yaw: 0, pitch: 0.45 });
  const reqRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = size * dpr; cv.height = size * dpr;
    const g = cv.getContext('2d'); if (!g) return;
    let raf = 0, visible = true; const t0 = performance.now();
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const isReduced = () => mq.matches || !!cv.closest('.fx-reduced');
    const draw = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const { field: f, n: nn, revealed: rev, amp: a, animate: an, spin: sp, fieldKind: fk, palette: pal, phaseDeg: pd, wireframe: wf, showNodes: sn, component: cmp } = live.current;
      const reduced = isReduced(), t = reduced ? 0 : (now - t0) / 1000;
      const activeAnim = an && !reduced;
      const phase = activeAnim ? t * 4.2 : pd !== undefined ? (pd * Math.PI) / 180 : Math.PI / 3;
      const ry = (sp && activeAnim ? t * 0.45 : 0.7) + drag.current.yaw, rx = drag.current.pitch;
      const R = size * 0.34, cx = size / 2, cy = size / 2;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, size, size);
      const bg = g.createRadialGradient(cx, cy, 10, cx, cy, size * 0.5); bg.addColorStop(0, '#150d24'); bg.addColorStop(1, '#07040d'); g.fillStyle = bg; g.fillRect(0, 0, size, size);
      const signed = fk !== 'return' && cmp !== 'mag';
      const cph = fk === 'velocity' && cmp !== 'mag' ? Math.cos(phase) : 1;
      const defScale = fk === 'return' ? 0 : fk === 'range' ? 0.08 * a : 0.17 * a * cph;
      const cosY = Math.cos(ry), sinY = Math.sin(ry), cosX = Math.cos(rx), sinX = Math.sin(rx);
      const val = (r: number, q: number) => (f[clamp(r, 0, nn - 1) * nn + ((q + nn) % nn)] ?? 0);
      const vtx = (i: number, j: number) => {
        let s = 0, c = 0; for (const [dr, dq] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) { const r = i + dr, q = j + dq; if (r >= 0 && r < nn) { s += val(r, q); c++; } } return c ? s / c : 0;
      };
      const P = (i: number, j: number) => {
        const th = (i / nn) * Math.PI, ph = (j / nn) * Math.PI * 2 - Math.PI, rad = R * (1 + defScale * vtx(i, j));
        const x = rad * Math.sin(th) * Math.cos(ph), y = rad * Math.cos(th), z = rad * Math.sin(th) * Math.sin(ph);
        const x1 = x * cosY + z * sinY, z1 = -x * sinY + z * cosY, y2 = y * cosX - z1 * sinX, z2 = y * sinX + z1 * cosX;
        return [cx + x1, cy - y2, z2];
      };
      const cells: { d: number; pts: number[][]; col: string; row: number; q: number; nodal: boolean }[] = [];
      for (let r = 0; r < nn; r++) for (let q = 0; q < nn; q++) {
        const p = [P(r, q), P(r, q + 1), P(r + 1, q + 1), P(r + 1, q)];
        const raw = val(r, q), v = fk === 'velocity' ? raw * cph : raw, d = (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4;
        cells.push({ d, pts: p, col: paletteColor(fk === 'velocity' ? v * a : raw, pal, signed), row: r, q, nodal: signed && Math.abs(raw) < 0.09 });
      }
      cells.sort((x, y) => x.d - y.d);
      const rows = Math.max(0, Math.min(nn, Math.floor(rev * nn + 1e-6)));
      for (const c of cells) {
        const done = c.row < rows, edge = c.row === rows && rev < 1;
        g.beginPath(); g.moveTo(c.pts[0][0], c.pts[0][1]); for (let k = 1; k < 4; k++) g.lineTo(c.pts[k][0], c.pts[k][1]); g.closePath();
        const front = c.d > -R * 0.15, shade = 0.55 + 0.45 * clamp((c.d / R + 1) / 2, 0, 1);
        g.globalAlpha = (front ? 1 : 0.25) * (wf ? 0.35 : 1); g.fillStyle = done ? c.col : edge ? '#f0abfc' : '#1b1530'; g.fill();
        if (done && front && !wf) { g.globalAlpha = 1 - shade; g.fillStyle = '#000'; g.fill(); }
        g.globalAlpha = wf ? (front ? 0.85 : 0.25) : front ? 0.28 : 0.1;
        g.strokeStyle = sn && done && front && c.nodal ? '#fde047' : wf ? '#c084fc' : '#0b0714';
        g.lineWidth = sn && c.nodal ? 1.2 : wf ? 0.9 : nn > 16 ? 0.4 : 0.8;
        g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = '#9d8bb8'; g.font = '10px ui-monospace,monospace';
      const tag = fk === 'return' ? 'optical return' : fk === 'range' ? '3D geometry Δ' : `${LDV_MODES[mode].label} · ${cmp}`;
      g.fillText(`${tag} · ${nn}×${nn}`, 8, 14);
      g.fillStyle = '#6b5a85'; g.textAlign = 'right'; g.fillText('drag to rotate', size - 8, size - 7); g.textAlign = 'left';
      if (activeAnim && visible && !document.hidden) raf = requestAnimationFrame(draw);
    };
    const request = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw); };
    reqRef.current = request;
    const io = new IntersectionObserver(es => { visible = es[0]?.isIntersecting ?? true; if (visible) request(); }); io.observe(cv);
    const vis = () => request();
    document.addEventListener('visibilitychange', vis); mq.addEventListener('change', vis);
    request();
    return () => { cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener('visibilitychange', vis); mq.removeEventListener('change', vis); reqRef.current = () => undefined; };
  }, [size, mode]);

  useEffect(() => { reqRef.current(); });

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size, maxWidth: '100%', cursor: 'grab', touchAction: 'none' }}
      className="lx-sphere"
      role="img"
      aria-label={`Rotating 3D sphere coloured by surface ${fieldKind}, mode ${LDV_MODES[mode].label}`}
      onPointerDown={e => { drag.current.down = true; drag.current.px = e.clientX; drag.current.py = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (!drag.current.down) return; drag.current.yaw += (e.clientX - drag.current.px) * 0.012; drag.current.pitch = clamp(drag.current.pitch + (e.clientY - drag.current.py) * 0.012, -1.35, 1.35); drag.current.px = e.clientX; drag.current.py = e.clientY; reqRef.current(); }}
      onPointerUp={e => { drag.current.down = false; try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ } }}
      onDoubleClick={() => { drag.current.yaw = 0; drag.current.pitch = 0.45; reqRef.current(); }}
    />
  );
});

/** Flat latitude/longitude map of the same data, with palette selection and interactive cell hover readout. */
export function HeatMap({
  field, n, revealed = 1, scanRow, fieldKind = 'velocity', palette = 'diverge', peakVel = 1, unit = 'vel', f0 = 230500,
}: {
  field: number[]; n: number; revealed?: number; scanRow?: number; fieldKind?: LdvFieldKind; palette?: LdvPalette; peakVel?: number; unit?: LdvUnit; f0?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [hover, setHover] = useState<{ r: number; c: number; v: number } | null>(null);
  const done = Math.floor(revealed * n + 1e-6), cell = 300 / n, signed = fieldKind !== 'return';
  const stops = paletteStops(palette, signed);
  const loLbl = fieldKind === 'return' ? '0%' : fieldKind === 'range' ? '−60 µm' : 'in';
  const hiLbl = fieldKind === 'return' ? '100%' : fieldKind === 'range' ? '+60 µm' : 'out';
  const fmtVal = (v: number) => {
    if (fieldKind === 'return') return `${(v * 100).toFixed(0)}% return`;
    if (fieldKind === 'range') return `${(v * 60 >= 0 ? '+' : '')}${(v * 60).toFixed(1)} µm`;
    const c = convertVelocity(v * peakVel, f0, unit);
    return `${c.value >= 0 ? '+' : ''}${c.text}`;
  };
  return (
    <figure className="lx-fig">
      <svg viewBox="0 0 330 190" className="lx-heat" data-exportable="true" role="img" aria-label="Surface velocity map: north pole at the top, south pole at the bottom" onMouseLeave={() => setHover(null)}>
        <rect x="26" y="6" width="300" height="150" fill="#0a0710" stroke="#3a2250" />
        {field.map((v, i) => {
          const r = Math.floor(i / n), q = i % n;
          return <rect key={i} x={26 + q * cell} y={6 + r * (150 / n)} width={cell + 0.4} height={150 / n + 0.4} fill={r < done ? paletteColor(v, palette, signed) : '#14102a'} onMouseEnter={() => setHover({ r, c: q, v })} />;
        })}
        {hover && <rect x={26 + hover.c * cell} y={6 + hover.r * (150 / n)} width={cell} height={150 / n} fill="none" stroke="#fff" strokeWidth="1.2" pointerEvents="none" />}
        {scanRow !== undefined && revealed < 1 && <rect className="lx-scanrow" x="26" y={6 + Math.min(n - 1, done) * (150 / n)} width="300" height={150 / n} fill="none" stroke="#f0abfc" strokeWidth="1.6" />}
        <text x="22" y="14" textAnchor="end" fontSize="8" fill="#8b7aa8">N</text><text x="22" y="156" textAnchor="end" fontSize="8" fill="#8b7aa8">S</text>
        <text x="176" y="172" textAnchor="middle" fontSize="8.5" fill="#8b7aa8" fontFamily="ui-monospace,monospace">
          {hover ? `lat ${(90 - ((hover.r + 0.5) / n) * 180).toFixed(0)}° · lon ${(((hover.c + 0.5) / n) * 360 - 180).toFixed(0)}° · ${fmtVal(hover.v)}` : 'longitude −180° … +180° (hover cell)'}
        </text>
        <defs><linearGradient id={`${uid}bar`} x1="0" x2="1">{stops.map((c, i) => <stop key={`${c}${i}`} offset={i / (stops.length - 1)} stopColor={c} />)}</linearGradient></defs>
        <rect x="116" y="177" width="120" height="6" fill={`url(#${uid}bar)`} /><text x="112" y="183" textAnchor="end" fontSize="7.5" fill="#8b7aa8">{loLbl}</text><text x="240" y="183" fontSize="7.5" fill="#8b7aa8">{hiLbl}</text>
      </svg>
    </figure>
  );
}

/** Interactive annotated line plot supporting linear/logX/logY, dual right-hand axis (Bode phase), bands, peak callouts, and click-to-pin cursor. */
export function SeriesPlot({ s, color = '#e879f9', progress = 1 }: { s: LdvSeries; color?: string; progress?: number }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pinIdx, setPinIdx] = useState<number | null>(null);
  const dual = !!(s.extra && s.extraRight);
  const W = 380, H = 180, L = 42, B = 24, T = 14, Rr = dual ? 40 : 10;
  const xs = s.x, n = Math.max(2, Math.floor(xs.length * progress));
  const lgX = !!(s.log || s.logX), lgY = !!(s.log || s.logY);
  const fx = (v: number) => (lgX ? Math.log10(Math.max(v, 1e-9)) : v);
  const fy = (v: number) => (lgY ? Math.log10(Math.max(v, 1e-6)) : v);
  const xmin = fx(xs[0]), xmax = fx(xs[xs.length - 1]);
  const mainYs = [...s.y, ...(!dual && s.extra ? s.extra : []), ...(s.band || []), ...(s.hline !== undefined ? [s.hline] : [])].map(fy);
  const yminRaw = Math.min(...mainYs, lgY ? -3 : Math.min(0, ...mainYs));
  const ymaxRaw = Math.max(...mainYs);
  const spanY = ymaxRaw - yminRaw || 1;
  const ymin = yminRaw - (lgY ? 0 : spanY * 0.04), ymax = ymaxRaw + spanY * 0.1;
  const X = (v: number) => L + ((fx(v) - xmin) / (xmax - xmin || 1)) * (W - L - Rr);
  const Y = (v: number) => H - B - ((fy(v) - ymin) / (ymax - ymin || 1)) * (H - B - T);

  const exArr = dual && s.extra ? s.extra : [];
  const eymin = exArr.length ? Math.min(-90, ...exArr) : -90;
  const eymax = exArr.length ? Math.max(90, ...exArr) : 90;
  const eY = (v: number) => H - B - ((v - eymin) / (eymax - eymin || 1)) * (H - B - T);

  const line = (arr: number[], mapY = Y) => arr.slice(0, n).map((v, i) => `${X(xs[i]).toFixed(1)},${mapY(v).toFixed(1)}`).join(' ');
  const tick = (a: number, b: number) => [0, 1, 2, 3, 4].map(i => a + ((b - a) * i) / 4);
  const xl = (v: number) => { const x = lgX ? Math.pow(10, v) : v; return Math.abs(x) >= 1000 ? `${(x / 1000).toFixed(x >= 1e5 ? 0 : 1)}k` : Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(Math.abs(x) < 10 ? 1 : 0); };
  const yl = (v: number) => { const y = lgY ? Math.pow(10, v) : v; return Math.abs(y) < 0.1 && y !== 0 ? y.toExponential(0) : Math.abs(y) >= 100 ? y.toFixed(0) : y.toFixed(Math.abs(y) < 10 ? 2 : 1); };
  const fmtVal = (v: number) => (Math.abs(v) < 0.01 && v !== 0 ? v.toExponential(2) : Math.abs(v) >= 100 ? v.toFixed(1) : v.toFixed(3));

  const pickIndex = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / Math.max(1, r.width)) * W;
    if (sx < L || sx > W - Rr) return null;
    const tx = xmin + ((sx - L) / (W - L - Rr)) * (xmax - xmin || 1);
    let best = 0, bd = Infinity;
    for (let i = 0; i < n; i++) { const d = Math.abs(fx(xs[i]) - tx); if (d < bd) { bd = d; best = i; } }
    return best;
  };

  const activeIdx = hoverIdx !== null && hoverIdx < n ? hoverIdx : pinIdx !== null && pinIdx < n ? pinIdx : null;
  const pIdx = pinIdx !== null && pinIdx < n ? pinIdx : null;

  return (
    <div className="lx-plot-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="lx-plot"
        data-exportable="true"
        role="img"
        aria-label={`${s.yLabel} against ${s.xLabel}`}
        onMouseMove={e => setHoverIdx(pickIndex(e))}
        onMouseLeave={() => setHoverIdx(null)}
        onClick={e => { const idx = pickIndex(e); if (idx !== null) setPinIdx(p => (p === idx ? null : idx)); }}
      >
        <rect x={L} y={T} width={W - L - Rr} height={H - B - T} fill="#07040d" stroke="#2a1b3d" />
        {tick(xmin, xmax).map((v, i) => <g key={`x${i}`}><line x1={L + (i / 4) * (W - L - Rr)} x2={L + (i / 4) * (W - L - Rr)} y1={T} y2={H - B} stroke="#1a1230" /><text x={L + (i / 4) * (W - L - Rr)} y={H - B + 11} textAnchor="middle" fontSize="8" fill="#8b7aa8" fontFamily="ui-monospace,monospace">{xl(v)}</text></g>)}
        {tick(ymin, ymax).map((v, i) => <g key={`y${i}`}><line x1={L} x2={W - Rr} y1={H - B - (i / 4) * (H - B - T)} y2={H - B - (i / 4) * (H - B - T)} stroke="#1a1230" /><text x={L - 4} y={H - B - (i / 4) * (H - B - T) + 3} textAnchor="end" fontSize="8" fill="#8b7aa8" fontFamily="ui-monospace,monospace">{yl(v)}</text></g>)}
        {dual && tick(eymin, eymax).map((v, i) => <text key={`ey${i}`} x={W - Rr + 4} y={H - B - (i / 4) * (H - B - T) + 3} textAnchor="start" fontSize="7.5" fill="#fb923c" fontFamily="ui-monospace,monospace">{v.toFixed(0)}°</text>)}
        {s.band && <rect x={L} y={Y(s.band[1])} width={W - L - Rr} height={Math.max(1, Y(s.band[0]) - Y(s.band[1]))} fill={color} fillOpacity=".12" stroke={color} strokeOpacity=".35" strokeDasharray="3 3" />}
        {s.hline !== undefined && <line x1={L} x2={W - Rr} y1={Y(s.hline)} y2={Y(s.hline)} stroke="#64748b" strokeDasharray="3 3" />}
        {s.marker !== undefined && s.marker >= xs[0] && s.marker <= xs[xs.length - 1] && <line x1={X(s.marker)} x2={X(s.marker)} y1={T} y2={H - B} stroke="#fbbf24" strokeDasharray="3 4" opacity=".8" />}
        {s.extra && <polyline points={line(s.extra, dual ? eY : Y)} fill="none" stroke="#fb923c" strokeWidth="1.5" strokeDasharray="4 3" />}
        <polyline points={line(s.y)} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        {s.y.slice(0, n).map((v, i) => (xs.length <= 12 ? <circle key={i} cx={X(xs[i])} cy={Y(v)} r="3.2" fill={color} /> : null))}
        {s.peaks && s.peaks.map((pk, idx) => {
          const px = X(pk.x); if (px < L + 6 || px > W - Rr - 6) return null;
          return <g key={idx}><line x1={px} x2={px} y1={T} y2={T + 8} stroke="#fbbf24" strokeWidth="1.2" /><text x={px} y={T - 3} textAnchor="middle" fontSize="7.5" fill="#fde68a" fontFamily="ui-monospace,monospace">{pk.label}</text></g>;
        })}
        {pIdx !== null && <g><line x1={X(xs[pIdx])} x2={X(xs[pIdx])} y1={T} y2={H - B} stroke="#38bdf8" strokeWidth="1" strokeDasharray="2 2" /><circle cx={X(xs[pIdx])} cy={Y(s.y[pIdx])} r="3.5" fill="#38bdf8" stroke="#fff" strokeWidth="1" /></g>}
        {hoverIdx !== null && hoverIdx < n && <g><line x1={X(xs[hoverIdx])} x2={X(xs[hoverIdx])} y1={T} y2={H - B} stroke="#f5d0fe" strokeWidth="1" opacity=".6" /><circle cx={X(xs[hoverIdx])} cy={Y(s.y[hoverIdx])} r="3.5" fill={color} stroke="#fff" strokeWidth="1" />{s.extra && <circle cx={X(xs[hoverIdx])} cy={(dual ? eY : Y)(s.extra[hoverIdx])} r="3" fill="#fb923c" stroke="#fff" strokeWidth=".8" />}</g>}
        <text x={(L + W - Rr) / 2} y={H - 2} textAnchor="middle" fontSize="9" fill="#a99cc0">{s.xLabel}</text>
        <text transform={`translate(10 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize="9" fill="#a99cc0">{s.yLabel}</text>
        {dual && <text transform={`translate(${W - 6} ${(T + H - B) / 2}) rotate(90)`} textAnchor="middle" fontSize="8.5" fill="#fb923c">{s.extraLabel}</text>}
        {s.extraLabel && !dual && <text x={W - Rr - 4} y={T + 10} textAnchor="end" fontSize="8.5" fill="#fb923c">- - {s.extraLabel}</text>}
      </svg>
      <div className="lx-cursor-bar">
        {activeIdx !== null ? (
          <>
            <span>X <b>{fmtVal(xs[activeIdx])}</b> · Y <b>{fmtVal(s.y[activeIdx])}</b>{s.extra ? <> · {s.extraLabel || 'Ref'} <b>{fmtVal(s.extra[activeIdx])}</b></> : null}</span>
            {pIdx !== null && hoverIdx !== null && hoverIdx !== pIdx && (
              <span className="lx-delta">ΔX <b>{fmtVal(xs[hoverIdx] - xs[pIdx])}</b> · ΔY <b>{fmtVal(s.y[hoverIdx] - s.y[pIdx])}</b></span>
            )}
            {pIdx !== null && <button type="button" className="lx-clr" onClick={() => setPinIdx(null)}>Clear pin</button>}
          </>
        ) : (
          <span className="lx-hint-c">Hover trace to inspect · click to pin reference cursor</span>
        )}
      </div>
    </div>
  );
}

/** Modal Nyquist circle plot derived from Bode magnitude (dB) and phase (degrees). */
export function NyquistPlot({ s, color = '#e879f9' }: { s: LdvSeries; color?: string }) {
  const W = 380, H = 180, pad = 22;
  const pts = useMemo(() => {
    const ph = s.extra || [];
    return s.y.map((db, i) => {
      const mag = Math.pow(10, db / 20), rad = ((ph[i] ?? 0) * Math.PI) / 180;
      return { re: mag * Math.cos(rad), im: mag * Math.sin(rad), f: s.x[i], mag };
    });
  }, [s]);
  const maxR = Math.max(1e-6, ...pts.map(p => Math.max(Math.abs(p.re), Math.abs(p.im))));
  const scale = (Math.min(W, H) / 2 - pad) / maxR;
  const cx = W / 2 - maxR * scale * 0.35, cy = H / 2 - maxR * scale * 0.35;
  const X = (re: number) => cx + re * scale, Y = (im: number) => cy - im * scale;
  const peak = pts.reduce((a, b) => (b.mag > a.mag ? b : a), pts[0] || { re: 0, im: 0, f: 0, mag: 0 });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="lx-plot" data-exportable="true" role="img" aria-label="Nyquist complex response plot (Imaginary vs Real)">
      <rect x="4" y="4" width={W - 8} height={H - 8} rx="4" fill="#07040d" stroke="#2a1b3d" />
      <line x1="12" x2={W - 12} y1={cy} y2={cy} stroke="#2a1b3d" />
      <line x1={cx} x2={cx} y1="12" y2={H - 12} stroke="#2a1b3d" />
      <polyline points={pts.map(p => `${X(p.re).toFixed(1)},${Y(p.im).toFixed(1)}`).join(' ')} fill="none" stroke={color} strokeWidth="2" />
      <circle cx={X(peak.re)} cy={Y(peak.im)} r="4" fill="#fbbf24" stroke="#fff" strokeWidth="1" />
      <text x={X(peak.re) + 7} y={Y(peak.im) + 3} fontSize="8.5" fill="#fde68a" fontFamily="ui-monospace,monospace">f₀ {peak.f.toFixed(3)} kHz</text>
      <text x={W - 14} y={cy - 4} textAnchor="end" fontSize="8" fill="#8b7aa8">Re(H)</text>
      <text x={cx + 5} y="18" fontSize="8" fill="#8b7aa8">Im(H)</text>
      <text x="14" y={H - 10} fontSize="8.5" fill="#a99cc0" fontFamily="ui-monospace,monospace">Nyquist modal circle (peak {peak.mag.toFixed(2)} mm/s/V)</text>
    </svg>
  );
}

/** Return-strength map over beam angle (alignment scenario). */
export function AlignMap({ map }: { map: { size: number; values: number[]; best: [number, number]; current: [number, number] } }) {
  const { size, values } = map, c = 22, off = 12, half = (size - 1) / 2;
  return (
    <svg viewBox={`0 0 ${size * c + 40} ${size * c + 34}`} className="lx-align" data-exportable="true" role="img" aria-label="Optical return strength for each beam angle">
      {values.map((v, i) => <rect key={i} x={off + 18 + (i % size) * c} y={off + Math.floor(i / size) * c} width={c - 1} height={c - 1} fill={sequential(v / 100)}><title>{`${v.toFixed(0)}% return`}</title></rect>)}
      <circle cx={off + 18 + (map.best[0] + half) * c + c / 2} cy={off + (map.best[1] + half) * c + c / 2} r="8" fill="none" stroke="#34d399" strokeWidth="2.4" />
      <path d={`M${off + 18 + (map.current[0] + half) * c + c / 2 - 7} ${off + (map.current[1] + half) * c + c / 2} h14 M${off + 18 + (map.current[0] + half) * c + c / 2} ${off + (map.current[1] + half) * c + c / 2 - 7} v14`} stroke="#fff" strokeWidth="2" />
      <text x={off + 18} y={size * c + off + 14} fontSize="9" fill="#a99cc0" fontFamily="ui-monospace,monospace">beam X → · ring = best · cross = now</text>
    </svg>
  );
}
