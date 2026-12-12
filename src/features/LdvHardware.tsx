import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import './ldvHardware.css';

/* Photoreal-ish SVG replicas of the Polytec PSV-500-3D hardware (front-end, 3-head layout, scan head). */
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const useUid = () => useId().replace(/[^a-zA-Z0-9_-]/g, '');
const RED = '#ff3b4e', MAG = '#e879f9', GRN = '#34d399', AMB = '#fbbf24';
const retCls = (r: number) => (r > 60 ? 'ok' : r >= 30 ? 'mid' : 'bad');
const retCol = (r: number) => (r > 60 ? GRN : r >= 30 ? AMB : RED);

function Lamp({ x, y, r = 4, color, on, blink }: { x: number; y: number; r?: number; color: string; on: boolean; blink?: boolean }) {
  return (
    <g className={`lh-lamp${on ? ' on' : ''}${on && blink ? ' lh-blink' : ''}`} style={{ '--c': color } as CSSProperties}>
      <circle cx={x} cy={y} r={r + 1.4} className="lh-lamp-bz" />
      <circle cx={x} cy={y} r={r} className="lh-lamp-c" />
      <ellipse cx={x - r * 0.3} cy={y - r * 0.4} rx={r * 0.4} ry={r * 0.25} className="lh-lamp-hi" />
    </g>
  );
}

function Btn({ label, pressed, disabled, onAct, className = '', children }: { label: string; pressed?: boolean; disabled?: boolean; onAct?: () => void; className?: string; children: ReactNode }) {
  const act = () => { if (!disabled) onAct?.(); };
  const key = (e: KeyboardEvent<SVGGElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } };
  return (
    <g role="button" tabIndex={disabled ? -1 : 0} aria-label={label} aria-pressed={pressed} aria-disabled={disabled || undefined}
      className={`lh-btn ${className}${disabled ? ' is-off' : ''}`} onClick={act} onKeyDown={key}>{children}</g>
  );
}

/* ---------------------------------------------------------------- 1. Front-End panel */
export interface FrontEndPanelProps {
  power: boolean; shutter: boolean; doorOpen: boolean; scanning: boolean; stalled: boolean; signal: number;
  range: string; filter: string; decoderLocked: boolean; tracking?: boolean; genOn?: boolean; triggerArmed?: boolean;
  overload?: boolean; facilityPower: boolean;
  onPower?: () => void; onShutter?: () => void; onRange?: (range: string) => void; onFilter?: (filter: string) => void;
  onGen?: () => void; onTracking?: () => void;
}
const RANGES = [1, 2, 5, 10, 20, 50, 100, 200, 500];
const FILTERS = ['100 kHz', '1 MHz', '10 MHz'];
const BNCS = ['REF 1', 'REF 2', 'TRIG IN', 'GEN OUT', 'VEL OUT'];

export function FrontEndPanel(p: FrontEndPanelProps) {
  const id = useUid();
  const wrap = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setCompact(el.clientWidth < 340));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const laser = p.power && p.shutter && !p.doorOpen;
  const sig = clamp(p.signal, 0, 100);
  const lit = p.power ? Math.round(sig / 10) : 0;
  const rv = parseFloat(p.range);
  const unit = p.range.replace(/^[\s\d.,]+/, '').trim() || 'mm/s/V';
  const rIdx = RANGES.indexOf(rv);
  const rText = Number.isFinite(rv) ? (rv >= 100 ? rv.toFixed(0) + '.' : rv.toFixed(1)).padStart(5, ' ') : '--.-';
  const W = compact ? 272 : 520, H = compact ? 330 : 170;
  const posA = compact ? [12, 4] : [14, 4], posB = compact ? [12, 108] : [262, 4], posC = compact ? [12, 212] : [14, 108];
  const posL = compact ? [2, 58] : [248, 0];
  const g = (s: string) => `url(#${id}${s})`;
  return (
    <div className="lh-fe" ref={wrap}>
      <svg className="lh-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Polytec PSV-500-3D front-end panel">
        <defs>
          <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#dfe0e6" /><stop offset=".5" stopColor="#a9abb6" /><stop offset="1" stopColor="#c4c6cf" />
          </linearGradient>
          <pattern id={`${id}b`} width="6" height="3" patternUnits="userSpaceOnUse">
            <rect width="6" height=".5" y=".4" fill="#fff" opacity=".18" /><rect width="6" height=".4" y="1.7" fill="#000" opacity=".07" /><rect width="3" height=".3" y="2.5" fill="#000" opacity=".06" />
          </pattern>
          <linearGradient id={`${id}d`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2c2736" /><stop offset="1" stopColor="#0d0a14" /></linearGradient>
          <radialGradient id={`${id}k`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#5a5468" /><stop offset=".6" stopColor="#1d1827" /><stop offset="1" stopColor="#0a0710" /></radialGradient>
          <radialGradient id={`${id}n`} cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#f3f3f6" /><stop offset="1" stopColor="#8a8b97" /></radialGradient>
        </defs>
        {/* panel + brushed texture */}
        <rect x="0" y="0" width={W} height={H} rx="4" fill={g('m')} stroke="#35303f" strokeWidth="1.2" />
        <rect x="0" y="0" width={W} height={H} rx="4" fill={g('b')} />
        <rect x="11" y="2" width={W - 22} height="1.2" fill="#fff" opacity=".5" />
        {[0, 1].map((s) => (
          <g key={s} transform={`translate(${s ? W - 10 : 0},0)`}>
            <rect width="10" height={H} fill="#8d8f9a" stroke="#4a4555" strokeWidth=".6" />
            {[18, H - 18].map((y) => (
              <g key={y}><rect x="2" y={y - 7} width="6" height="14" rx="3" fill="#1b1524" /><circle cx="5" cy={y} r="2.4" fill={g('n')} stroke="#555" strokeWidth=".4" /><line x1="3.6" y1={y + 1} x2="6.4" y2={y - 1} stroke="#555" strokeWidth=".5" /></g>
            ))}
          </g>
        ))}
        {/* ---- A: controls */}
        <g transform={`translate(${posA[0]},${posA[1]})`}>
          <text x="10" y="20" className="lh-brand">POLYTEC</text>
          <text x="10" y="30" className="lh-sil l">PSV-500-3D FRONT-END</text>
          <rect x="10" y="33" width="44" height="1.2" fill="#a855f7" />
          <Btn label={`Key switch: laser system power ${p.power ? 'on' : 'off'}`} pressed={p.power} disabled={!p.facilityPower} onAct={p.onPower}>
            <circle cx="32" cy="66" r="19" fill="#d5d6dd" stroke="#4a4555" strokeWidth=".8" />
            {[...Array(9)].map((_, i) => { const a = (-135 + i * 30) * Math.PI / 180; return <line key={i} x1={32 + 17 * Math.cos(a)} y1={66 + 17 * Math.sin(a)} x2={32 + 19 * Math.cos(a)} y2={66 + 19 * Math.sin(a)} stroke="#2a2433" strokeWidth=".6" />; })}
            <circle cx="32" cy="66" r="13" fill={g('k')} stroke="#050308" strokeWidth="1" />
            <g className="lh-key" style={{ transform: `rotate(${p.power ? 90 : 0}deg)` }}>
              <rect x="29.6" y="53" width="4.8" height="13" rx="1.5" fill="#d9dae2" stroke="#555" strokeWidth=".4" />
              <circle cx="32" cy="66" r="4.2" fill={g('n')} stroke="#444" strokeWidth=".4" />
            </g>
          </Btn>
          <text x="13" y="94" className="lh-sil">0</text><text x="51" y="94" className="lh-sil">I</text>
          <text x="32" y="100" className="lh-sil">KEY · POWER</text>
          {([
            [66, 'LASER ON', laser, RED, p.scanning],
            [100, 'INTERLOCK', p.facilityPower, p.doorOpen ? RED : GRN, false],
            [138, 'DECODER LOCK', p.power && (p.decoderLocked || !!p.overload), p.overload ? RED : GRN, !!p.overload],
            [191, 'TRIG', p.power && !!p.triggerArmed, AMB, false],
            [236, 'SCAN', p.power && (p.scanning || p.stalled), p.stalled ? AMB : MAG, p.scanning && !p.stalled],
          ] as [number, string, boolean, string, boolean][]).map(([x, t, on, c, bl]) => (
            <g key={t}><Lamp x={x} y={46} r={3.8} color={c} on={on} blink={bl} /><text x={x} y="58" className="lh-sil" fontSize="4.4">{t}</text></g>
          ))}
          {p.onTracking ? (
            <Btn label="Decoder tracking filter" pressed={!!p.tracking} disabled={!p.power} onAct={p.onTracking}>
              <rect x="159" y="38" width="20" height="24" fill="transparent" />
              <Lamp x={169} y={46} r={3.8} color={GRN} on={p.power && !!p.tracking} />
              <text x={169} y="58" className="lh-sil" fontSize="4.4">TRK</text>
            </Btn>
          ) : (
            <g><Lamp x={169} y={46} r={3.8} color={GRN} on={p.power && !!p.tracking} /><text x={169} y="58" className="lh-sil" fontSize="4.4">TRK</text></g>
          )}
          {p.onGen ? (
            <Btn label="Internal signal generator" pressed={!!p.genOn} disabled={!p.power} onAct={p.onGen}>
              <rect x="203" y="38" width="22" height="24" fill="transparent" />
              <Lamp x={214} y={46} r={3.8} color={MAG} on={p.power && !!p.genOn} />
              <text x={214} y="58" className="lh-sil" fontSize="4.4">GEN</text>
            </Btn>
          ) : (
            <g><Lamp x={214} y={46} r={3.8} color={MAG} on={p.power && !!p.genOn} /><text x={214} y="58" className="lh-sil" fontSize="4.4">GEN</text></g>
          )}
          <Btn label="Laser shutter" pressed={p.shutter} disabled={!p.power} onAct={p.onShutter}>
            <rect className="lh-cap" x="64" y="68" width="48" height="18" rx="3" fill={p.shutter ? '#6b2230' : '#3a3447'} stroke="#0b0810" strokeWidth="1" />
            <rect x="65" y="69" width="46" height="5" rx="2" fill="#fff" opacity=".12" />
            <Lamp x={73} y={77} r={2.6} color={RED} on={p.power && p.shutter} />
            <text x="81" y="79.2" className="lh-sil l lt">SHUTTER</text>
          </Btn>
          <text x="128" y="70" className="lh-sil l">RANGE {unit}</text>
          {RANGES.map((v, i) => {
            const val = `${v} mm/s/V`;
            const body = <><rect x={131 + i * 13 - 6} y="72" width="12" height="22" fill="transparent" /><Lamp x={131 + i * 13} y={79} r={2.3} color={GRN} on={p.power && i === rIdx} /><text x={131 + i * 13} y="90" className="lh-sil" fontSize="5">{v}</text></>;
            return p.onRange ? <Btn key={v} label={`Velocity range ${val}`} pressed={i === rIdx} disabled={!p.power} onAct={() => p.onRange!(val)}>{body}</Btn> : <g key={v}>{body}</g>;
          })}
        </g>
        {/* ---- B: readout, filter, bargraph, aperture, vents */}
        <g transform={`translate(${posB[0]},${posB[1]})`}>
          <rect x="8" y="9" width="96" height="42" rx="3" fill={g('d')} stroke={p.power && p.overload ? RED : '#6f6a7c'} strokeWidth="1" />
          <text x="96" y="42" className="lh-seg ghost">888.8</text>
          <text x="96" y="42" className={`lh-seg live${p.power ? '' : ' off'}`}>{rText}</text>
          <text x="13" y="19" className="lh-sil l lt" fontSize="5">VELOCITY RANGE</text>
          {p.power && p.overload && <text x="13" y="43" className="lh-sil l lh-blink" style={{ fill: RED, fontWeight: 900 }} fontSize="5.8">OVLD</text>}
          <text x="98" y="19" className="lh-sil e" fill="#e879f9" style={{ fill: MAG }}>{unit}</text>
          <text x="8" y="64" className="lh-sil l">LOW-PASS FILTER</text>
          {FILTERS.map((f, i) => {
            const on = p.power && p.filter.trim().toLowerCase() === f.toLowerCase();
            const body = <><rect x={22 + i * 36 - 16} y="66" width="32" height="22" fill="transparent" /><Lamp x={22 + i * 36} y={72} r={2.6} color={MAG} on={on} /><text x={22 + i * 36} y="84" className="lh-sil">{f}</text></>;
            return p.onFilter ? <Btn key={f} label={`Low-pass filter ${f}`} pressed={on} disabled={!p.power} onAct={() => p.onFilter!(f)}>{body}</Btn> : <g key={f}>{body}</g>;
          })}
          <text x="116" y="14" className="lh-sil l">SIGNAL LEVEL</text>
          {[...Array(10)].map((_, i) => {
            const c = i < 3 ? RED : i < 6 ? AMB : GRN, on = i < lit;
            return <rect key={i} className="lh-bar-seg" x={116 + i * 9} y={46 - (8 + i * 2.2)} width="7" height={8 + i * 2.2} rx="1" fill={on ? c : '#251d33'} stroke="#0b0810" strokeWidth=".6" style={on ? { filter: `drop-shadow(0 0 2px ${c})` } : undefined} />;
          })}
          <text x="116" y="58" className="lh-sil l">OPTICAL RETURN</text>
          <text x="206" y="58" className="lh-sil e" style={{ fill: p.power ? retCol(sig) : '#6b6478', fontWeight: 800 }}>{p.power ? `${Math.round(sig)} %` : '-- %'}</text>
          <circle cx="226" cy="24" r="10" fill="#1b1524" stroke="#4a4555" strokeWidth="1.2" />
          <circle cx="226" cy="24" r="6.5" fill={g('k')} />
          <circle cx="226" cy="24" r="2.2" fill={laser ? RED : '#2a0d14'} className={laser ? 'lh-glow' : undefined} style={laser ? { filter: `drop-shadow(0 0 3px ${RED})` } : undefined} />
          <text x="226" y="42" className="lh-sil" fontSize="4.5">APERTURE</text>
          {[...Array(6)].map((_, i) => <rect key={i} x="120" y={72 + i * 5} width="108" height="2.6" rx="1.3" fill="#2a2433" opacity=".85" />)}
        </g>
        {/* ---- C: BNC connectors + warning label */}
        <g transform={`translate(${posC[0]},${posC[1]})`}>
          {BNCS.map((n, i) => {
            const x = 30 + i * 46;
            return (
              <g key={n}>
                <text x={x} y="10" className="lh-sil">{n}</text>
                <path d={`M${x} 40 C ${x} 50, ${x + 6 - i} 52, ${x + 8} 56`} fill="none" stroke="#14101c" strokeWidth="4" strokeLinecap="round" />
                <rect x={x - 5} y="34" width="10" height="9" rx="1.5" fill="#2a2433" />
                <circle cx={x} cy="26" r="9.5" fill="#8d8f9a" stroke="#3a3544" strokeWidth=".8" />
                <circle cx={x} cy="26" r="7" fill="#d4d5dc" stroke="#555" strokeWidth=".5" />
                <circle cx={x} cy="26" r="4.4" fill="#0c0911" /><circle cx={x} cy="26" r="1.5" fill="#d9a441" />
                <rect x={x - 11} y="24.8" width="3" height="2.4" fill="#6f6a7c" /><rect x={x + 8} y="24.8" width="3" height="2.4" fill="#6f6a7c" />
              </g>
            );
          })}
          <g transform={`translate(${posL[0]},${posL[1]})`}>
            <rect x="0" y="0" width="244" height="54" rx="2" fill="#f5c518" stroke="#1a1408" strokeWidth="1.4" />
            <rect x="3" y="3" width="238" height="48" rx="1" fill="none" stroke="#1a1408" strokeWidth=".6" />
            <path d="M25 8 L42 40 H8 Z" fill="none" stroke="#1a1408" strokeWidth="2.4" strokeLinejoin="round" />
            {[0, 1, 2].map((i) => <line key={i} x1={25 - 7 + i * 7} y1="14" x2={25 - 11 + i * 11} y2="29" stroke="#1a1408" strokeWidth="1.1" opacity=".9" />)}
            <text x="25" y="37" textAnchor="middle" fontWeight="900" fontSize="10" fill="#1a1408">!</text>
            <g fill="#1a1408" fontFamily="ui-sans-serif, system-ui, sans-serif">
              <text x="54" y="17" fontWeight="900" fontSize="10" letterSpacing=".5">LASER RADIATION</text>
              <text x="54" y="27" fontWeight="700" fontSize="6.4">DO NOT STARE INTO BEAM</text>
              <text x="54" y="36" fontWeight="700" fontSize="6.4">CLASS 2 LASER PRODUCT</text>
              <text x="54" y="46" fontWeight="600" fontSize="5.6">633 nm · max 1 mW · EN 60825-1</text>
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- 2. Head layout */
export interface HeadLayoutProps {
  power: boolean; shutter: boolean; doorOpen: boolean; scanning: boolean; stalled: boolean; signal: number;
  alignX: number; alignY: number; focus: number; selected: 0 | 1 | 2; onSelect?: (i: 0 | 1 | 2) => void; showGeometry?: boolean;
}
const CC: [number, number] = [240, 205], SR = 22;
const HEADS = [
  { n: 'HEAD 1 · X', pos: [62, 205], card: [14, 254], k: 1 },
  { n: 'HEAD 2 · Y', pos: [240, 36], card: [290, 14], k: 0.93 },
  { n: 'HEAD 3 · Z', pos: [418, 205], card: [366, 254], k: 0.86 },
] as const;
const OCT = [...Array(8)].map((_, i) => { const a = (22.5 + i * 45) * Math.PI / 180; return `${(CC[0] + 132 * Math.cos(a)).toFixed(1)},${(CC[1] + 132 * Math.sin(a)).toFixed(1)}`; }).join(' ');

export function HeadLayout(p: HeadLayoutProps) {
  const id = useUid();
  const active = p.power && p.shutter && !p.doorOpen;
  const wob = active && p.scanning && !p.stalled;
  const sig = clamp(p.signal, 0, 100);
  const defocus = Math.abs(p.focus);
  return (
    <svg className="lh-svg" viewBox="0 0 480 400" role="group" aria-label="Three scanning heads aimed at the sphere inside the measurement chamber">
      <defs>
        <radialGradient id={`${id}bg`} cx=".5" cy=".5" r=".7"><stop offset="0" stopColor="#1a0f2c" /><stop offset="1" stopColor="#07040d" /></radialGradient>
        <radialGradient id={`${id}sp`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#f5c08a" /><stop offset=".5" stopColor="#d9803f" /><stop offset="1" stopColor="#6b3410" /></radialGradient>
        <linearGradient id={`${id}hb`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b5668" /><stop offset=".5" stopColor="#2f2a3b" /><stop offset="1" stopColor="#1a1624" /></linearGradient>
        <filter id={`${id}gl`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.6" /></filter>
        <clipPath id={`${id}cl`}><circle cx={CC[0]} cy={CC[1]} r={SR} /></clipPath>
        <pattern id={`${id}gr`} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#a855f7" strokeWidth=".4" opacity=".14" /></pattern>
      </defs>
      <rect width="480" height="400" rx="8" fill={`url(#${id}bg)`} />
      <polygon points={OCT} fill={`url(#${id}gr)`} stroke="#6b4a9a" strokeWidth="3" strokeLinejoin="round" />
      <polygon points={OCT} fill="none" stroke="#e879f9" strokeWidth=".6" opacity=".35" transform={`translate(${CC[0]} ${CC[1]}) scale(.95) translate(${-CC[0]} ${-CC[1]})`} />
      <text x={CC[0]} y="326" className="lh-chamber-t">MEASUREMENT CHAMBER</text>
      {HEADS.map((h, i) => {
        const [hx, hy] = h.pos;
        const ex = i === 1 ? CC[0] + p.alignX * 3.5 : i === 2 ? CC[0] - p.alignX * 1.5 : CC[0];
        const ey = i === 1 ? CC[1] + p.alignY * 1.5 : i === 2 ? CC[1] - p.alignY * 3.5 : CC[1];
        const dx = ex - hx, dy = ey - hy, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
        const ang = Math.atan2(dy, dx) * 180 / Math.PI;
        const sx = hx + ux * 40, sy = hy + uy * 40;
        const vx = CC[0] - sx, vy = CC[1] - sy, t = vx * ux + vy * uy, d = Math.abs(vx * uy - vy * ux);
        const hit = d < SR;
        const tEnd = hit ? t - Math.sqrt(SR * SR - d * d) : t + 90;
        const bx = sx + ux * tEnd, by = sy + uy * tEnd;
        const ret = clamp(sig * h.k, 0, 100);
        const sel = p.selected === i;
        const retShow = active && p.power ? `${Math.round(ret)} %` : '-- %';
        const feet = [150, 210, 90].map((o) => { const a = (ang + o) * Math.PI / 180; return [hx + 30 * Math.cos(a), hy + 30 * Math.sin(a)]; });
        const pick = () => p.onSelect?.(i as 0 | 1 | 2);
        return (
          <g key={i}>
            {active ? (
              <g>
                <line x1={sx} y1={sy} x2={bx} y2={by} stroke={RED} strokeWidth={sel ? 6 : 4} opacity=".5" filter={`url(#${id}gl)`} className="lh-glow" />
                <line x1={sx} y1={sy} x2={bx} y2={by} stroke="#ff8a97" strokeWidth={sel ? 1.8 : 1.2} className={`lh-beam${p.scanning ? ' s' : ''}`} style={{ opacity: 0.55 + ret / 250 }} />
              </g>
            ) : <line x1={sx} y1={sy} x2={bx} y2={by} stroke="#6b5a85" strokeWidth=".8" strokeDasharray="3 4" opacity=".6" />}
            {p.showGeometry && active && (
              <g className="lh-geo" aria-hidden="true">
                <polygon points={`${sx},${sy} ${CC[0] - uy * SR},${CC[1] + ux * SR} ${CC[0] + uy * SR},${CC[1] - ux * SR}`} fill="#a3e635" opacity=".07" />
                {[...Array(9)].map((_, k) => { const q = (k - 4) * (SR / 4.6); const dd = Math.sqrt(Math.max(0, SR * SR - q * q)); return <circle key={k} cx={CC[0] - ux * dd * 0.95 - uy * q} cy={CC[1] - uy * dd * 0.95 + ux * q} r="1.5" fill="#a3e635" style={{ filter: 'drop-shadow(0 0 2px #a3e635)' }} />; })}
              </g>
            )}
            <g role="button" tabIndex={0} aria-label={`${h.n}, return ${retShow}`} aria-pressed={sel}
              className={`lh-btn lh-card${sel ? ' sel' : ''}`} onClick={pick}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}>
              {feet.map(([fx, fy], k) => <g key={k}><line x1={hx} y1={hy} x2={fx} y2={fy} stroke="#4a4555" strokeWidth="2.4" strokeLinecap="round" /><circle cx={fx} cy={fy} r="2.6" fill="#2a2433" stroke="#8a8398" strokeWidth=".6" /></g>)}
              {sel && <circle cx={hx} cy={hy} r="34" fill="none" stroke={MAG} strokeWidth="1.2" strokeDasharray="4 3" opacity=".8" />}
              <g transform={`translate(${hx} ${hy}) rotate(${ang})`}>
                <rect x="-28" y="-15" width="40" height="30" rx="4" fill={`url(#${id}hb)`} stroke="#0b0810" strokeWidth="1" />
                <rect x="-25" y="-12" width="14" height="24" rx="2" fill="#1a1624" opacity=".7" />
                <rect x="-18" y="-22" width="14" height="8" rx="2" fill="#241e30" stroke="#0b0810" strokeWidth=".8" /><circle cx="-11" cy="-18" r="2.4" fill="#0a0710" stroke="#8a8398" strokeWidth=".5" />
                <rect x="12" y="-7" width="18" height="14" rx="2" fill="#17131f" stroke="#7c7589" strokeWidth=".8" />
                {[16, 20, 24].map((x) => <line key={x} x1={x} y1="-7" x2={x} y2="7" stroke="#7c7589" strokeWidth=".6" />)}
                <rect x="30" y="-9" width="9" height="18" rx="2" fill="#241e30" stroke="#7c7589" strokeWidth=".8" />
                <rect x="33.5" y="-6.5" width="2.4" height="13" fill="#c9bfdc" className={wob ? 'lh-wobble' : undefined} />
                <circle cx="-22" cy="9" r="2" fill={active ? retCol(ret) : '#3f3f46'} style={active ? { filter: `drop-shadow(0 0 2px ${retCol(ret)})` } : undefined} />
              </g>
              <circle cx={sx} cy={sy} r="2.4" fill={active ? RED : '#2a0d14'} style={active ? { filter: `drop-shadow(0 0 3px ${RED})` } : undefined} />
              <rect x={h.card[0]} y={h.card[1]} width="100" height="36" rx="6" className="lh-card-bg" />
              <circle cx={h.card[0] + 11} cy={h.card[1] + 12} r="3.4" fill={active ? retCol(ret) : '#3f3f46'} style={active ? { filter: `drop-shadow(0 0 3px ${retCol(ret)})` } : undefined} />
              <text x={h.card[0] + 19} y={h.card[1] + 15} className="lh-card-t">{h.n}</text>
              <text x={h.card[0] + 10} y={h.card[1] + 29} className={`lh-card-s ${active ? retCls(ret) : ''}`}>RETURN {retShow}</text>
            </g>
            {active && defocus > 0.05 && hit && <circle cx={bx} cy={by} r={3 + defocus * 2.4} fill="none" stroke="#ffb3bc" strokeWidth="1" strokeDasharray="2 2" opacity=".85" />}
            {active && hit && <circle cx={bx} cy={by} r="2.3" fill="#ff8a97" style={{ filter: `drop-shadow(0 0 4px ${RED})` }} />}
          </g>
        );
      })}
      <circle cx={CC[0]} cy={CC[1]} r={SR} fill={`url(#${id}sp)`} stroke="#3a1a06" strokeWidth="1" />
      <ellipse cx={CC[0] - 7} cy={CC[1] - 9} rx="7" ry="4" fill="#fff" opacity=".3" />
      <text x={CC[0]} y={CC[1] + SR + 14} className="lh-chamber-t" style={{ fill: '#d9803f' }}>COPPER SPHERE</text>
      <text x="240" y="388" className="lh-legend">Heads combine to give X, Y, Z velocity components</text>
    </svg>
  );
}

/* ---------------------------------------------------------------- 3. Single scan head, front elevation */
export function ScanHeadFront({ laserOn, scanning, focus, index }: { laserOn: boolean; scanning: boolean; focus: number; index: 0 | 1 | 2 }) {
  const id = useUid();
  const f = clamp(focus, -5, 5);
  const axis = ['X', 'Y', 'Z'][index] ?? 'X';
  return (
    <svg className="lh-svg" viewBox="0 0 220 260" role="img" aria-label={`Scan head ${index + 1} (${axis}) front view${laserOn ? ', laser on' : ''}`}>
      <defs>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1a1624" /><stop offset=".25" stopColor="#4a4558" /><stop offset=".55" stopColor="#2f2a3b" /><stop offset="1" stopColor="#14101c" /></linearGradient>
        <radialGradient id={`${id}l`} cx=".38" cy=".32" r=".8"><stop offset="0" stopColor="#7a5a9a" /><stop offset=".3" stopColor="#2a1646" /><stop offset=".7" stopColor="#0a0710" /><stop offset="1" stopColor="#000" /></radialGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8a8398" /><stop offset=".5" stopColor="#35303f" /><stop offset="1" stopColor="#6b6578" /></linearGradient>
        <linearGradient id={`${id}mr`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e6dff2" /><stop offset=".5" stopColor="#8f84a6" /><stop offset="1" stopColor="#d4c8e8" /></linearGradient>
      </defs>
      <rect width="220" height="260" rx="10" fill="#0a0710" />
      <rect x="96" y="214" width="28" height="22" fill="#2a2433" stroke="#0b0810" /><rect x="70" y="234" width="80" height="8" rx="3" fill={`url(#${id}r)`} />
      <rect x="34" y="26" width="152" height="192" rx="16" fill={`url(#${id}h)`} stroke="#0b0810" strokeWidth="1.5" />
      <rect x="38" y="30" width="144" height="3" rx="1.5" fill="#fff" opacity=".12" />
      {[...Array(5)].map((_, i) => <rect key={i} x="46" y={196 + i * 3.6} width="40" height="1.6" rx=".8" fill="#0b0810" />)}
      {/* scan-mirror window */}
      <rect x="62" y="38" width="96" height="28" rx="5" fill="#07040d" stroke="#7c7589" strokeWidth="1.2" />
      <g className={scanning ? 'lh-wobble' : undefined} style={{ transformOrigin: '110px 52px' }}><rect x="96" y="43" width="28" height="18" rx="2" fill={`url(#${id}mr)`} stroke="#444" strokeWidth=".6" transform="skewX(-12) translate(11 0)" /></g>
      <text x="110" y="75" className="lh-sil lt" fontSize="5">SCAN MIRRORS</text>
      {/* camera */}
      <circle cx="54" cy="90" r="10" fill="#0b0810" stroke="#8a8398" strokeWidth="1.2" /><circle cx="54" cy="90" r="6" fill={`url(#${id}l)`} />
      <text x="54" y="109" className="lh-sil lt" fontSize="5">CAMERA</text>
      {/* objective barrel + focus ring */}
      <circle cx="110" cy="140" r="50" fill="#0b0810" stroke="#6b6578" strokeWidth="1.4" />
      <g className="lh-focus" style={{ transform: `rotate(${f * 18}deg)`, transformOrigin: '110px 140px' }}>
        <circle cx="110" cy="140" r="45" fill={`url(#${id}r)`} stroke="#0b0810" strokeWidth="1" />
        {[...Array(36)].map((_, i) => { const a = i * 10 * Math.PI / 180; return <line key={i} x1={110 + 38 * Math.cos(a)} y1={140 + 38 * Math.sin(a)} x2={110 + 44 * Math.cos(a)} y2={140 + 44 * Math.sin(a)} stroke="#0b0810" strokeWidth={i % 9 === 0 ? 1.8 : 0.9} opacity=".8" />; })}
        <circle cx="110" cy="99" r="2.6" fill={MAG} />
      </g>
      <circle cx="110" cy="140" r="34" fill="#17131f" stroke="#7c7589" strokeWidth="1" />
      <circle cx="110" cy="140" r="28" fill={`url(#${id}l)`} />
      <circle cx="110" cy="140" r="17" fill="none" stroke="#a855f7" strokeWidth=".8" opacity=".5" /><circle cx="110" cy="140" r="9" fill="none" stroke="#e879f9" strokeWidth=".6" opacity=".4" />
      <ellipse cx="100" cy="128" rx="9" ry="5" fill="#fff" opacity=".22" transform="rotate(-30 100 128)" />
      <text x="110" y="198" className="lh-sil lt" fontSize="5">FOCUS {f > 0 ? '+' : ''}{f.toFixed(1)}</text>
      {/* laser aperture */}
      <circle cx="166" cy="92" r="9" fill="#0b0810" stroke="#7c7589" strokeWidth="1" />
      {laserOn && <circle cx="166" cy="92" r="14" fill={RED} opacity=".35" className="lh-glow" style={{ filter: 'blur(4px)' }} />}
      <circle cx="166" cy="92" r="4" fill={laserOn ? RED : '#2a0d14'} style={laserOn ? { filter: `drop-shadow(0 0 4px ${RED})` } : undefined} />
      <text x="166" y="112" className="lh-sil lt" fontSize="5">APERTURE</text>
      {/* label plate + status LED */}
      <rect x="100" y="204" width="80" height="12" rx="2" fill="#d9d6e2" /><text x="140" y="212.6" className="lh-sil" fontSize="6">633 nm CLASS 2</text>
      <text x="46" y="52" className="lh-sil l lt" fontSize="7" fontWeight="800">HEAD {index + 1}</text>
      <text x="46" y="61" className="lh-sil l lt" fontSize="5.5">{axis} AXIS</text>
      <Lamp x={170} y={48} r={3.4} color={scanning ? MAG : RED} on={laserOn || scanning} blink={scanning} />
      <text x="110" y="256" className="lh-sil lt" fontSize="5.5">PSV-500-3D SCANNING HEAD</text>
    </svg>
  );
}
