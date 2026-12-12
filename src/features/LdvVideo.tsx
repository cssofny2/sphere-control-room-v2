import { useEffect, useRef } from 'react';
import './ldvVideo.css';

export type LdvVideoProps = {
  power: boolean; shutter: boolean; doorOpen: boolean;
  scanning: boolean; stalled: boolean; progress: number;
  returnPct: number; focus: number; beamX: number; beamY: number;
  scenario: string; n: number; field?: number[]; fieldKind?: 'velocity' | 'return' | 'range';
  head: 0 | 1 | 2; showGrid: boolean; vibrating?: boolean; height?: number;
};

/** Scenarios scanned as an n x n grid (others: single centre point, 'locscan' row of 7). 'geometry' = grid + lat/long mesh. */
const GRID = ['modemap', 'dropout', 'geometry', 'alignment'];
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : a));
const f1 = (v: number) => { const r = Math.round(v * 10) / 10 || 0; return (r >= 0 ? '+' : '') + r.toFixed(1); };

/* diverging ramp LUT: blue #2563eb -> white #e5e7eb -> red #dc2626 */
const LUT: string[] = Array.from({ length: 64 }, (_, i) => {
  const v = (i / 63) * 2 - 1, lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
  const c = v < 0 ? [[37, 99, 235], [229, 231, 235], v + 1] : [[229, 231, 235], [220, 38, 38], v];
  const a = c[0] as number[], b = c[1] as number[], t = c[2] as number;
  return `rgb(${lerp(a[0], b[0], t)},${lerp(a[1], b[1], t)},${lerp(a[2], b[2], t)})`;
});
const ramp = (v: number) => LUT[Math.round(clamp((v + 1.6) / 3.2, 0, 1) * 63)];
/* sequential ramp LUT for return maps */
const SEQ_STOPS = [[11, 18, 32], [59, 15, 112], [140, 41, 129], [222, 73, 104], [254, 159, 109], [252, 253, 191]];
const SEQ_LUT: string[] = Array.from({ length: 64 }, (_, i) => {
  const s = (i / 63) * (SEQ_STOPS.length - 1), k = Math.min(SEQ_STOPS.length - 2, Math.floor(s)), f = s - k;
  const a = SEQ_STOPS[k], b = SEQ_STOPS[k + 1], lerp = (x: number, y: number) => Math.round(x + (y - x) * f);
  return `rgb(${lerp(a[0], b[0])},${lerp(a[1], b[1])},${lerp(a[2], b[2])})`;
});
const seqRamp = (v: number) => SEQ_LUT[Math.round(clamp(v, 0, 1) * 63)];

/* serpentine scan layout, cached */
interface Pt { u: number; v: number; fi: number; inside: boolean }
let cacheKey = '', cacheVal: Pt[] = [];
function layout(sc: string, n: number): Pt[] {
  const key = sc + '|' + n;
  if (key === cacheKey) return cacheVal;
  let pts: Pt[] = [];
  if (GRID.includes(sc)) {
    const gn = sc === 'alignment' ? 11 : n;
    for (let k = 0; k < gn * gn; k++) {
      const row = Math.floor(k / gn), c0 = k % gn, col = row % 2 ? gn - 1 - c0 : c0;
      const u = ((col + 0.5) / gn * 2 - 1) * 0.92, v = ((row + 0.5) / gn * 2 - 1) * 0.92;
      pts.push({ u, v, fi: row * gn + col, inside: sc === 'alignment' ? true : u * u + v * v <= 0.9 });
    }
  } else if (sc === 'locscan') pts = Array.from({ length: 7 }, (_, i) => ({ u: -0.72 + i * 0.24, v: 0, fi: -1, inside: true }));
  else pts = [{ u: 0, v: 0, fi: -1, inside: true }];
  cacheKey = key; cacheVal = pts;
  return pts;
}

/* sensor-noise tiles */
let tiles: HTMLCanvasElement[] = [];
function noiseTiles(): HTMLCanvasElement[] {
  if (tiles.length) return tiles;
  for (let k = 0; k < 3; k++) {
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const x = c.getContext('2d'); if (!x) continue;
    const d = x.createImageData(96, 96);
    for (let i = 0; i < d.data.length; i += 4) { const g = Math.random() * 255; d.data[i] = g; d.data[i + 1] = g * 0.85; d.data[i + 2] = g; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); tiles.push(c);
  }
  return tiles;
}

function draw(ctx: CanvasRenderingContext2D, W: number, H: number, dpr: number, p: LdvVideoProps, t: number) {
  const lit = p.power && p.shutter && !p.doorOpen;
  const sc = p.scenario, grid = GRID.includes(sc), n = sc === 'alignment' ? 11 : Math.max(1, Math.round(p.n || 1));
  const pts = layout(sc, n), total = grid ? n * n : pts.length;
  const prog = clamp(p.progress, 0, 1), ret = clamp(p.returnPct, 0, 100) / 100;
  const fa = Math.abs(clamp(p.focus, -5, 5)), head = p.head;
  const R = Math.min(W * 0.4, H * 0.62) * 0.5, k = R / 140;
  const cx = W / 2 + (head - 1) * W * 0.014, cy = H * 0.46;
  const hx = -0.18 - (head - 1) * 0.3, hy = -0.36;
  const shake = p.vibrating && lit ? Math.sin(t * 95) * 1.1 + Math.sin(t * 61) * 0.7 : 0;
  const Rs = R + shake;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  let g: CanvasGradient = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.7);
  g.addColorStop(0, '#1c1228'); g.addColorStop(0.55, '#0e0818'); g.addColorStop(1, '#07040d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  /* stage plate + holder + shadow */
  const py = cy + R * 0.96;
  g = ctx.createLinearGradient(0, py, 0, py + R * 0.5);
  g.addColorStop(0, '#3a2e4c'); g.addColorStop(0.08, '#241a33'); g.addColorStop(1, '#0a0710');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(cx - R * 1.9, py, R * 3.8, R * 0.6, 6 * k); ctx.fill();
  ctx.fillStyle = '#b79ad933'; ctx.fillRect(cx - R * 1.9, py, R * 3.8, 1.2);
  ctx.fillStyle = '#17101f'; ctx.fillRect(cx - R * 0.22, py - R * 0.12, R * 0.44, R * 0.14);
  g = ctx.createRadialGradient(cx, py, 0, cx, py, R * 0.9);
  g.addColorStop(0, '#000000cc'); g.addColorStop(1, '#0000');
  ctx.save(); ctx.translate(0, py); ctx.scale(1, 0.14); ctx.translate(0, -py); ctx.fillStyle = g; ctx.fillRect(cx - R, py - R, R * 2, R * 2); ctx.restore();

  /* sphere + RF probe (blurred by defocus) */
  ctx.save();
  if (fa > 0.05 && 'filter' in ctx) ctx.filter = `blur(${(fa * R * 0.012 * dpr).toFixed(2)}px)`;
  ctx.strokeStyle = '#c9c4d6'; ctx.lineWidth = Math.max(1.4, R * 0.035); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + R * 0.9, cy - R * 0.2); ctx.quadraticCurveTo(cx + R * 1.35, cy - R * 0.6, cx + R * 1.75, cy - R * 0.5); ctx.stroke();
  ctx.fillStyle = '#e8c9a0'; ctx.beginPath(); ctx.arc(cx + R * 0.97, cy - R * 0.17, R * 0.045, 0, 7); ctx.fill();
  g = ctx.createRadialGradient(cx + hx * R, cy + hy * R, 0, cx - hx * R * 0.25, cy - hy * R * 0.2, Rs * 1.15);
  [[0, '#fff3df'], [0.1, '#f6c48d'], [0.38, '#d9803f'], [0.72, '#8a4a1c'], [1, '#2a1208']].forEach(([s, c]) => g.addColorStop(s as number, c as string));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, Rs, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Rs, 0, 7); ctx.clip();
  const rg = ctx.createLinearGradient(0, cy + R * 0.3, 0, cy + R);
  rg.addColorStop(0, '#e879f900'); rg.addColorStop(1, '#e879f938'); ctx.fillStyle = rg; ctx.fillRect(cx - R, cy, R * 2, R);
  ctx.fillStyle = '#ffffff14'; ctx.beginPath(); ctx.ellipse(cx - hx * R * 1.1, cy - R * 0.3, R * 0.24, R * 0.11, -0.5, 0, 7); ctx.fill();
  g = ctx.createRadialGradient(cx + hx * R, cy + hy * R, 0, cx + hx * R, cy + hy * R, R * 0.2);
  g.addColorStop(0, '#fffffff0'); g.addColorStop(1, '#fff0'); ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore(); ctx.restore();

  if (!lit) { ctx.fillStyle = '#05030ab8'; ctx.fillRect(0, 0, W, H); }

  /* spot position along the serpentine path */
  const posAt = (ti: number) => {
    const i = clamp(Math.floor(ti), 0, pts.length - 1), a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)], f = clamp(ti - i, 0, 1);
    return { u: a.u + (b.u - a.u) * f, v: a.v + (b.v - a.v) * f };
  };
  const active = grid || sc === 'locscan' ? p.scanning || (prog > 0 && prog < 1) : false;
  const ti = prog * total, done = Math.floor(ti);

  /* overlay: lat/long mesh, scan points */
  if (p.showGrid) {
    ctx.save();
    if (sc !== 'alignment') { ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip(); }
    if (sc === 'geometry') {
      ctx.strokeStyle = '#5eead440'; ctx.lineWidth = 0.8; const m = clamp(Math.round(n / 1.5), 6, 16), tilt = 0.35;
      for (let i = 1; i < m; i++) { const la = -Math.PI / 2 + (i / m) * Math.PI; ctx.beginPath(); ctx.ellipse(cx, cy - R * Math.sin(la) * Math.cos(tilt), R * Math.cos(la), R * Math.cos(la) * Math.sin(tilt), 0, 0, 7); ctx.stroke(); }
      for (let i = 0; i < m; i++) { ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(R * Math.cos((i / m) * Math.PI)), R, 0, 0, 7); ctx.stroke(); }
    }
    const big = n > 30 ? 0 : n > 16 ? 1.7 * k : 2.6 * k, hasF = sc !== 'alignment' && !!p.field && p.field.length >= n * n && pts.length === n * n;
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i]; if (!q.inside) continue;
      const x = cx + q.u * R, y = cy + q.v * R, isDone = i < done && (p.scanning || prog > 0);
      ctx.fillStyle = ctx.strokeStyle = isDone ? (hasF ? (p.fieldKind === 'return' ? seqRamp(p.field![q.fi]) : ramp(p.field![q.fi])) : '#5eead4c0') : '#f0abfc66';
      if (big === 0) { ctx.fillRect(x - 0.6, y - 0.6, 1.3, 1.3); continue; }
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - big, y); ctx.lineTo(x + big, y); ctx.moveTo(x, y - big); ctx.lineTo(x, y + big); ctx.stroke();
      if (isDone) { ctx.beginPath(); ctx.arc(x, y, big * 0.55, 0, 7); ctx.fill(); }
    }
    ctx.restore();
  }

  /* laser spot */
  if (lit) {
    const flick = p.stalled ? (Math.floor(t * 14) % 2 ? 0.25 : 1) : 1;
    const base = active ? posAt(Math.min(ti, total - 0.001)) : { u: 0, v: 0 };
    const trail = (p.scanning && !p.stalled && active) ? 8 : 0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const bx = clamp(p.beamX, -5, 5) * R * 0.06, by = clamp(p.beamY, -5, 5) * R * 0.06;
    for (let s = trail; s >= 0; s--) {
      const q = s ? posAt(Math.max(0, ti - s * 0.35)) : base, x = cx + q.u * R + bx, y = cy + q.v * R + by;
      const b = clamp(0.12 + 0.88 * ret, 0.1, 1) * flick * (s ? (1 - s / (trail + 1)) * 0.35 : 1);
      const r0 = Math.max(1.5, R * 0.016) * (1 + fa * 0.9) * (s ? 0.6 : 1), soft = Math.max(0, 0.35 - fa * 0.07);
      let sg = ctx.createRadialGradient(x, y, 0, x, y, r0 * 14);
      sg.addColorStop(0, `rgba(255,59,78,${0.22 * b})`); sg.addColorStop(1, 'rgba(255,59,78,0)'); ctx.fillStyle = sg; ctx.fillRect(x - r0 * 14, y - r0 * 14, r0 * 28, r0 * 28);
      sg = ctx.createRadialGradient(x, y, 0, x, y, r0 * 4);
      sg.addColorStop(0, `rgba(255,70,90,${0.7 * b})`); sg.addColorStop(1, 'rgba(255,40,60,0)'); ctx.fillStyle = sg; ctx.fillRect(x - r0 * 4, y - r0 * 4, r0 * 8, r0 * 8);
      if (s) continue;
      sg = ctx.createRadialGradient(x, y, r0 * soft * 0.3, x, y, r0 * 1.3);
      sg.addColorStop(0, `rgba(255,235,235,${b / (1 + fa * 0.25)})`); sg.addColorStop(0.5, `rgba(255,59,78,${0.9 * b / (1 + fa * 0.2)})`); sg.addColorStop(1, 'rgba(255,59,78,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, r0 * 1.3, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,90,100,${0.6 * (1 - ret) * flick})`;   // speckle grain around the spot
      for (let i = 0, c = Math.round((1 - ret) * 40); i < c; i++) { const a = Math.random() * 6.3, d = Math.random() * r0 * 3.4; ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.2, 1.2); }
    }
    ctx.restore();
  }

  /* sensor noise (stronger speckle on the sphere when return is poor), vignette */
  const nt = noiseTiles();
  if (nt.length) {
    const pat = ctx.createPattern(nt[Math.floor(t * 24) % nt.length], 'repeat');
    if (pat) {
      ctx.save(); ctx.translate(Math.random() * 96, Math.random() * 96); ctx.fillStyle = pat;
      ctx.globalAlpha = lit ? 0.05 : 0.09; ctx.fillRect(-96, -96, W + 96, H + 96);
      if (lit && ret < 1) { ctx.globalAlpha = (1 - ret) * 0.3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip(); ctx.fillRect(-96, -96, W + 96, H + 96); }
      ctx.restore();
    }
  }
  g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, '#0000'); g.addColorStop(1, '#000000c4'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  /* reticle: corner brackets + centre crosshair */
  const m = 12 * k + 6, bl = Math.min(W, H) * 0.07;
  ctx.strokeStyle = '#e879f9aa'; ctx.lineWidth = 1.4; ctx.beginPath();
  for (const [x, y, dx, dy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]])
    { ctx.moveTo(x + dx * bl, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * bl); }
  ctx.stroke();
  ctx.strokeStyle = '#e879f988'; ctx.lineWidth = 1; ctx.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(W / 2 + dx * 6, H / 2 + dy * 6); ctx.lineTo(W / 2 + dx * 22 * k + dx * 8, H / 2 + dy * 22 * k + dy * 8); }
  ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 34 * k + 8, 0, 7); ctx.strokeStyle = '#e879f933'; ctx.stroke();

  /* scale bar: 2 mm of a 10 mm sphere (placed top-left under head label so bottom OSD never collides) */
  const fs = clamp(W / 56, 8.5, 12.5);
  const sbw = R * 0.4, sbx = m + 6, sby = m + 6 + fs + 10;
  ctx.fillStyle = '#f5d0fe'; ctx.fillRect(sbx, sby, sbw, 2); ctx.fillRect(sbx, sby - 3, 1.2, 8); ctx.fillRect(sbx + sbw - 1, sby - 3, 1.2, 8);

  /* OSD */
  ctx.font = `${fs}px ${MONO}`; ctx.textBaseline = 'top'; ctx.shadowColor = '#000'; ctx.shadowBlur = 3;
  ctx.fillStyle = '#f5d0fe'; ctx.textAlign = 'left'; ctx.fillText(`LIVE VIDEO · HEAD ${head + 1}`, m + 6, m + 6);
  ctx.fillText('2 mm', sbx + sbw + 6, sby - fs * 0.45);
  ctx.textBaseline = 'bottom'; ctx.textAlign = 'left'; ctx.fillText(`FOCUS ${f1(p.focus)}  X ${f1(p.beamX)}  Y ${f1(p.beamY)}`, m + 6, H - m - 6);
  ctx.textAlign = 'right'; ctx.fillText(`SCAN ${Math.round(prog * 100)}%  ${Math.round(prog * total)}/${total}`, W - m - 6, H - m - 6);
  ctx.textBaseline = 'top';
  if (p.scanning) {
    const on = Math.floor(t * 1.6) % 2 === 0; ctx.fillStyle = '#ff3b4e'; ctx.fillText('REC', W - m - 6, m + 6);
    if (on) { ctx.beginPath(); ctx.arc(W - m - 6 - fs * 2.6, m + 6 + fs * 0.5, fs * 0.38, 0, 7); ctx.fill(); }
  }
  const badge = (txt: string, y: number, col: string) => {
    ctx.shadowBlur = 0; ctx.font = `700 ${fs}px ${MONO}`; ctx.textAlign = 'center';
    const w = ctx.measureText(txt).width + 16; ctx.fillStyle = '#07040dd9'; ctx.strokeStyle = col; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, y, w, fs + 10, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = col; ctx.fillText(txt, W / 2, y + 5);
  };
  let by = m + 4;
  if (lit && ret < 0.3) { badge('LOW SIGNAL', by, '#ff3b4e'); by += fs + 16; }
  if (p.stalled) badge('SCAN STALLED', by, '#fbbf24');
  if (!lit) {
    const msg = p.doorOpen ? 'DOOR OPEN – INTERLOCK' : !p.power ? 'LASER OFF' : 'SHUTTER CLOSED', col = p.doorOpen ? '#fbbf24' : '#f0abfc';
    ctx.shadowBlur = 8; ctx.shadowColor = col; ctx.font = `800 ${clamp(W / 20, 14, 34)}px ${MONO}`; ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(msg, W / 2, H * 0.5);
  }
  ctx.shadowBlur = 0; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

export default function LdvVideo(props: LdvVideoProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const pr = useRef(props); pr.current = props;
  const req = useRef<() => void>(() => undefined);

  useEffect(() => {
    const wrap = wrapRef.current, cv = cvRef.current, ctx = cv?.getContext('2d');
    if (!wrap || !cv || !ctx) return;
    let raf = 0, inView = true, W = 0, H = 0, dpr = 1;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reduced = () => mq.matches || !!wrap.closest('.fx-reduced');
    const frame = (ts: number) => {
      raf = 0;
      if (!W || !H) return;
      const still = reduced();
      draw(ctx, W, H, dpr, pr.current, still ? 0 : ts / 1000);
      if (!still && inView && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const request = () => { if (!raf && inView && !document.hidden) raf = requestAnimationFrame(frame); };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2); W = wrap.clientWidth; H = wrap.clientHeight;
      cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr)); request();
    };
    req.current = request;
    const ro = new ResizeObserver(resize); ro.observe(wrap);
    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView) request(); }, { threshold: 0 });
    io.observe(wrap);
    const vis = () => request();
    document.addEventListener('visibilitychange', vis); mq.addEventListener('change', vis);
    resize();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); mq.removeEventListener('change', vis); req.current = () => undefined; };
  }, []);

  useEffect(() => { req.current(); });   // redraw on any prop change (static frames / paused loops)

  const p = props, lit = p.power && p.shutter && !p.doorOpen;
  const state = p.doorOpen ? 'door open, interlock engaged' : !p.power ? 'laser off' : !p.shutter ? 'shutter closed' : `laser on, optical return ${Math.round(p.returnPct)}%`;
  const label = `Live video from scan head ${p.head + 1}: ${state}; focus ${f1(p.focus)}, beam offset X ${f1(p.beamX)} Y ${f1(p.beamY)}; `
    + `${p.scanning ? (p.stalled ? 'scan stalled' : 'scanning') : 'idle'} at ${Math.round(clamp(p.progress, 0, 1) * 100)}%${lit && p.showGrid ? `, ${p.scenario} scan-point grid shown` : ''}.`;
  return (
    <div ref={wrapRef} className={'lv-wrap' + (p.height ? ' lv-fixed' : '')} style={p.height ? { height: p.height } : undefined}>
      <canvas ref={cvRef} className="lv-canvas" role="img" aria-label={label} />
    </div>
  );
}
