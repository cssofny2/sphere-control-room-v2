// Laser Doppler vibrometer (LDV) scan model. A scan is a timed job: the scanning mirrors steer one laser spot over a grid on
// the sphere, the decoder turns each spot's Doppler shift into a velocity, and the controller assembles the points into a result.
// The result depends on the live simulation (optical return, isolation, shielding, pressure, stage position, clock lock) AND on
// the acquisition settings a Polytec PSV operator would choose (decoder range, filters, FFT window/lines/bandwidth, averaging,
// trigger, generator, signal enhancement, speckle tracking), so a scan taken under bad conditions or bad settings looks bad.
// Pure functions only: the reducer/tick drive the job, the UI draws the results.

export type LdvScenarioId = 'modemap' | 'point' | 'noise' | 'locscan' | 'damping' | 'alignment'
  | 'fft' | 'transfer' | 'timedomain' | 'repeat' | 'linearity' | 'geometry' | 'dropout';
export type LdvMode = '2,0' | '2,1' | '2,2' | '3,0' | '3,2';
export const LDV_GRIDS = [16, 64, 144, 256, 400, 900];
export const LDV_MODES: Record<LdvMode, { label: string; plain: string }> = {
  '2,0': { label: 'l=2, m=0', plain: 'Football mode: the poles squeeze in while the equator bulges out.' },
  '2,1': { label: 'l=2, m=1', plain: 'Tilted mode: one side rises as the opposite side falls.' },
  '2,2': { label: 'l=2, m=2', plain: 'Four-lobe mode: two opposite lobes out, two lobes in.' },
  '3,0': { label: 'l=3, m=0', plain: 'Three-band mode: north out, middle in, south out.' },
  '3,2': { label: 'l=3, m=2', plain: 'Twisted six-lobe mode, a higher harmonic.' },
};

// ───────────────────────── acquisition settings (what the PSV "Acquisition" dialog offers) ─────────────────────────
export const LDV_RANGES = ['1 mm/s/V', '2 mm/s/V', '5 mm/s/V', '10 mm/s/V', '20 mm/s/V', '50 mm/s/V', '100 mm/s/V', '200 mm/s/V', '500 mm/s/V'];
export const LDV_FILTERS = ['10 kHz', '100 kHz', '1 MHz', '10 MHz'];
export const LDV_HIGHPASS = ['Off', '100 Hz', '1 kHz', '10 kHz'];
export const LDV_WINDOWS = ['Rectangular', 'Hanning', 'Hamming', 'Flat top', 'Blackman-Harris', 'Exponential'] as const;
export const LDV_LINES = [400, 800, 1600, 3200, 6400, 12800];
export const LDV_BANDWIDTHS = ['50 kHz', '100 kHz', '250 kHz', '500 kHz', '1 MHz', '2 MHz'];
export const LDV_AVERAGES = [1, 2, 5, 10, 20, 50, 100];
export const LDV_AVG_MODES = ['Complex', 'RMS', 'Peak hold'] as const;
export const LDV_TRIGGERS = ['Free run', 'Generator', 'External TTL', 'Pre-trigger 10%', 'Pre-trigger 25%'] as const;
export const LDV_GEN_TYPES = ['Periodic chirp', 'Burst chirp', 'White noise', 'Pseudo random', 'Sine', 'Sine sweep'] as const;
export const LDV_ENHANCE = ['Off', 'Low', 'High'] as const;

export type LdvSettings = {
  range: string; filter: string; highpass: string; tracking: boolean;
  window: string; fftLines: number; bandwidth: string; averages: number; avgMode: string; trigger: string;
  genOn: boolean; genType: string; genAmp: number; enhance: string; speckle: boolean; coherenceOpt: boolean;
};
export const LDV_DEFAULTS: LdvSettings = {
  range: '20 mm/s/V', filter: '10 MHz', highpass: 'Off', tracking: false,
  window: 'Hanning', fftLines: 3200, bandwidth: '500 kHz', averages: 1, avgMode: 'Complex', trigger: 'Free run',
  genOn: true, genType: 'Periodic chirp', genAmp: 1, enhance: 'Off', speckle: false, coherenceOpt: false,
};
/** Settings with defaults filled in, so older saved states and tests without the new fields still work. */
export function ldvSettings(l: any): LdvSettings {
  const o = { ...LDV_DEFAULTS } as any;
  for (const k of Object.keys(LDV_DEFAULTS)) if (l && l[k] !== undefined && l[k] !== null) o[k] = l[k];
  return o as LdvSettings;
}
const hzOf = (s: string) => { const m = /([\d.]+)\s*(k|M)?Hz/i.exec(String(s)); return m ? parseFloat(m[1]) * (m[2] === 'M' ? 1e6 : m[2] === 'k' ? 1e3 : 1) : 0; };
export const bandwidthHz = (s: string) => hzOf(s) || 500e3;
const WINDOWS: Record<string, { enbw: number; broaden: number; scallopDb: number; note: string }> = {
  'Rectangular': { enbw: 1.0, broaden: 1.0, scallopDb: 3.92, note: 'sharpest peaks but worst leakage and up to 3.9 dB amplitude error' },
  'Hanning': { enbw: 1.5, broaden: 1.5, scallopDb: 1.42, note: 'good all-round choice' },
  'Hamming': { enbw: 1.36, broaden: 1.36, scallopDb: 1.75, note: 'slightly sharper than Hanning, higher sidelobes' },
  'Flat top': { enbw: 3.77, broaden: 3.8, scallopDb: 0.01, note: 'most accurate amplitude, widest peaks' },
  'Blackman-Harris': { enbw: 2.0, broaden: 1.9, scallopDb: 0.8, note: 'very low leakage for strong neighbours' },
  'Exponential': { enbw: 1.25, broaden: 1.25, scallopDb: 1.0, note: 'meant for decaying transients such as ring-downs' },
};
export const windowInfo = (w: string) => WINDOWS[w] || WINDOWS.Hanning;

export type LdvScenarioGroup = 'Structure' | 'Spectral' | 'Dynamics' | 'Metrology' | 'Optics & room';
export type LdvScenario = {
  id: LdvScenarioId; title: string; short: string; icon: string; group: LdvScenarioGroup;
  goal: string; when: string; produces: string; needs: string[]; fixed?: number; needsGenerator?: boolean;
};
export const LDV_SCENARIOS: LdvScenario[] = [
  { id: 'modemap', title: 'Surface mode map', short: 'Mode map', icon: 'sphere', group: 'Structure', goal: 'Photograph how the whole sphere surface vibrates at its resonance, point by point.', when: 'After the VNA has found the resonance and you want to see which vibration pattern (mode) it is.', produces: 'A colour map plus a rotating 3D sphere showing where the surface moves in and out.', needs: ['Shutter open', 'Optical return above 20%', 'Stage still'] },
  { id: 'point', title: 'Single-point spectrum', short: 'Point spectrum', icon: 'spectrum', group: 'Spectral', goal: 'Park the laser on one spot and read the vibration spectrum around the resonance.', when: 'To read the exact resonant frequency, its sharpness (Q) and the signal-to-noise ratio.', produces: 'A spectrum with a peak; the width of the peak gives the Q-factor.', needs: ['Shutter open', 'Optical return above 20%'], fixed: 120 },
  { id: 'fft', title: 'Broadband FFT spectrum', short: 'Broadband FFT', icon: 'fft', group: 'Spectral', goal: 'Record the averaged FFT over the whole bandwidth to see every mode at once, as the PSV acquisition does.', when: 'To find where the resonances are, and to learn how bandwidth, FFT lines and window shape the picture.', produces: 'A spectrum from 0 Hz to the chosen bandwidth with each mode labelled and the frequency resolution stated.', needs: ['Shutter open', 'Optical return above 20%', 'Resonance inside the bandwidth'], fixed: 160 },
  { id: 'transfer', title: 'Transfer function (Bode + coherence)', short: 'Transfer function', icon: 'transfer', group: 'Spectral', goal: 'Divide the vibration by the drive signal to get magnitude and phase of the sphere response.', when: 'To measure the resonance independently of the drive level, and to prove the response is caused by the drive (coherence).', produces: 'A Bode plot (magnitude and phase) with the coherence value at the resonance.', needs: ['Shutter open', 'Signal generator on', 'Optical return above 20%'], fixed: 140, needsGenerator: true },
  { id: 'timedomain', title: 'Time-domain waveform', short: 'Time waveform', icon: 'time', group: 'Dynamics', goal: 'Capture the raw vibration signal against time with the chosen trigger.', when: 'To check amplitude, clipping, and that the decoder signal looks like a clean sine.', produces: 'A waveform showing the oscillation, with the trigger point marked.', needs: ['Shutter open', 'Optical return above 20%'], fixed: 100 },
  { id: 'damping', title: 'Ring-down (damping)', short: 'Ring-down', icon: 'decay', group: 'Dynamics', goal: 'Strike the sphere with a short drive pulse and watch how fast the vibration dies away.', when: 'To see the benefit of vacuum: gas around the sphere damps its motion.', produces: 'A decay curve, the decay time and Q, compared with the same sphere in air.', needs: ['Shutter open'], fixed: 100 },
  { id: 'linearity', title: 'Drive linearity', short: 'Linearity', icon: 'linearity', group: 'Dynamics', goal: 'Step the drive amplitude and check that the vibration grows in proportion.', when: 'Before trusting amplitudes: a nonlinear or clipping response biases the resonance and Q.', produces: 'Velocity against drive voltage with the ideal straight line and any overload marked.', needs: ['Shutter open', 'Signal generator on', 'Decoder range not overloaded'], fixed: 80, needsGenerator: true },
  { id: 'repeat', title: 'Repeatability (10 × point)', short: 'Repeatability', icon: 'repeat', group: 'Metrology', goal: 'Measure the same point ten times in a row and look at the scatter of the resonance.', when: 'To put a number on the measurement uncertainty before hunting for tiny location effects.', produces: 'Resonance deviation per repeat with the mean, standard deviation and standard error.', needs: ['Shutter open', 'Optical return above 20%'], fixed: 100 },
  { id: 'locscan', title: 'Location sweep', short: 'Location sweep', icon: 'location', group: 'Metrology', goal: 'Measure the resonance at seven stage positions along X to see how location shifts it.', when: 'This is the experiment itself seen by laser: does position change the vibration?', produces: 'A plot of resonant-frequency shift against stage position with the return signal underneath.', needs: ['Shutter open', 'Optical return above 20%'], fixed: 140 },
  { id: 'geometry', title: 'Geometry scan (3D point cloud)', short: 'Geometry scan', icon: 'geometry', group: 'Metrology', goal: 'Use the geometry scan unit to range the sphere surface and fit its size and centre.', when: 'To check the scan mesh sits on the sphere and to detect a stage or alignment offset.', produces: 'A surface deviation map, fitted diameter, centre offset and fit residual.', needs: ['Shutter open', 'Optical return above 20%'], fixed: 400 },
  { id: 'noise', title: 'Noise-floor check', short: 'Noise floor', icon: 'noise', group: 'Optics & room', goal: 'Measure how much vibration the sphere shows when nothing is deliberately exciting it.', when: 'Before a long measurement, to prove that isolation, shielding and pumps are not spoiling the data.', produces: 'A noise spectrum that names the strongest disturbance (60 Hz hum, pump, floor sway).', needs: ['Shutter open'], fixed: 120 },
  { id: 'dropout', title: 'Signal-level (dropout) map', short: 'Dropout map', icon: 'dropout', group: 'Optics & room', goal: 'Map how much light returns from each point of the surface and where the signal drops out.', when: 'When mode maps show holes, or to judge whether speckle tracking and signal enhancement are worth the time.', produces: 'A return-strength map over the sphere, the measurable fraction and the dropout count.', needs: ['Shutter open', 'Optical return above 20%'] },
  { id: 'alignment', title: 'Alignment & focus map', short: 'Alignment map', icon: 'align', group: 'Optics & room', goal: 'Map how strong the returned light is for each beam angle, so you can find the best alignment.', when: 'When the optical return is weak, or after the misalignment fault is injected.', produces: 'A heat-map of return strength with the best spot marked and an Auto-align button.', needs: ['Laser on'], fixed: 121 },
];
export const LDV_SCENARIO_BY_ID = Object.fromEntries(LDV_SCENARIOS.map(x => [x.id, x])) as Record<LdvScenarioId, LdvScenario>;
export const LDV_SCENARIO_GROUPS: LdvScenarioGroup[] = ['Structure', 'Spectral', 'Dynamics', 'Metrology', 'Optics & room'];

export type LdvSeries = {
  x: number[]; y: number[]; extra?: number[]; xLabel: string; yLabel: string; extraLabel?: string; marker?: number;
  log?: boolean; logX?: boolean; logY?: boolean;
  /** Draw `extra` against its own right-hand axis (e.g. phase in degrees under a magnitude trace). */
  extraRight?: boolean; band?: [number, number]; peaks?: { x: number; label: string }[]; hline?: number;
};
export type LdvFieldKind = 'velocity' | 'return' | 'range';
export type LdvScanResult = {
  id: string; scenario: LdvScenarioId; title: string; iso: string; clock: string; operator: string; simTime: number;
  n: number; mode: LdvMode; f0: number; q: number; peakVel: number; noiseFloor: number; snr: number; returnPct: number;
  position: [number, number, number]; pressure: number; temperature: number; clockLocked: boolean; isolation: boolean; faraday: boolean;
  field?: number[];            // n*n values, rows = latitude (north to south). velocity: -1..1, return: 0..1, range: -1..1 (scaled deviation)
  fieldKind?: LdvFieldKind;
  series?: LdvSeries;
  map?: { size: number; values: number[]; best: [number, number]; current: [number, number] };
  metrics?: Record<string, number>;      // named numbers (coherence, sigma_mHz, diameter_mm …) for the report
  settings?: LdvSettings & { grid: number };
  summary: string[]; verdict: 'good' | 'fair' | 'poor'; verdictText: string;
};

const TAU = Math.PI * 2;
const hash = (n: number) => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
const gauss = (n: number) => Math.sqrt(-2 * Math.log(Math.max(1e-9, hash(n * 2.17 + 1)))) * Math.cos(TAU * hash(n * 3.31 + 7));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const gridSide = (grid: number) => clamp(Math.round(Math.sqrt(Math.max(4, grid))), 2, 30);
export const scanPointTotal = (scenario: LdvScenarioId, grid: number) => LDV_SCENARIO_BY_ID[scenario].fixed ?? gridSide(grid) ** 2;
/** Multiplier for how much longer a scan takes with averaging, signal enhancement, speckle tracking and more FFT lines. */
export function timeFactor(scenario: LdvScenarioId, l?: any): number {
  const a = ldvSettings(l);
  const avg = 1 + Math.max(0, a.averages - 1) * 0.12;
  const enh = a.enhance === 'High' ? 1.9 : a.enhance === 'Low' ? 1.4 : 1;
  const spk = a.speckle ? 1.25 : 1;
  const spectral = ['point', 'fft', 'transfer', 'noise'].includes(scenario) ? clamp(Math.sqrt(a.fftLines / 3200), 0.6, 1.8) : 1;
  return avg * enh * spk * spectral;
}
/** Simulated seconds a scan takes at 1× speed (about 18 points per second, never under 3 s), including the acquisition settings. */
export const scanSeconds = (scenario: LdvScenarioId, grid: number, l?: any) => Math.max(3, scanPointTotal(scenario, grid) / 18) * timeFactor(scenario, l);

/** Real spherical-harmonic-like shape, θ from the north pole (0) to the south pole (π), φ around the equator. Normalised to about ±1. */
export function sphereShape(mode: LdvMode, theta: number, phi: number): number {
  const c = Math.cos(theta), s = Math.sin(theta);
  switch (mode) {
    case '2,0': return (3 * c * c - 1) / 2 / 1.0;
    case '2,1': return 2 * s * c * Math.cos(phi) * 1.0;
    case '2,2': return s * s * Math.cos(2 * phi);
    case '3,0': return (5 * c * c * c - 3 * c) / 2;
    case '3,2': return s * s * c * Math.cos(2 * phi) * 2.2;
  }
}

/** The three scan heads look at the sphere from different directions and are combined into X, Y, Z velocity. */
export const HEAD_DIRS: [number, number, number][] = [[0, 1, 0], [0.85, 0.53, 0], [-0.42, 0.53, 0.74]];
export type LdvComponent = 'radial' | 'mag' | 'x' | 'y' | 'z';
export const LDV_COMPONENTS: { id: LdvComponent; label: string; hint: string }[] = [
  { id: 'radial', label: 'Radial', hint: 'Motion in and out along the surface normal (what the mode map normally shows).' },
  { id: 'mag', label: '|v| 3D', hint: 'Length of the 3D velocity vector, from the three heads combined.' },
  { id: 'x', label: 'X', hint: 'Left-right component of the 3D velocity.' },
  { id: 'y', label: 'Y', hint: 'Up-down component of the 3D velocity.' },
  { id: 'z', label: 'Z', hint: 'Front-back component of the 3D velocity.' },
];
/** Split a radial mode-shape field into 3D velocity components using the surface normal at each cell. */
export function fieldComponent(field: number[], n: number, c: LdvComponent): number[] {
  if (c === 'radial') return field;
  return field.map((v, i) => {
    const r = Math.floor(i / n), q = i % n, th = ((r + 0.5) / n) * Math.PI, ph = ((q + 0.5) / n) * TAU - Math.PI;
    const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
    return c === 'mag' ? Math.abs(v) : c === 'x' ? v * nx : c === 'y' ? v * ny : v * nz;
  });
}
/** Optical return seen by each of the three heads (head 1 looks straight down, the others are tilted so see a little less). */
export function headReturns(returnPct: number, alignX = 0, alignY = 0, focus = 0): [number, number, number] {
  const off = Math.hypot(alignX, alignY) * 0.8 + Math.abs(focus) * 0.6;
  return [1, 0.93, 0.86].map((k, i) => clamp(returnPct * k - (i ? off * i * 0.5 : 0), 0, 100)) as [number, number, number];
}

export type ScanConditions = {
  returnPct: number; q: number; noise: number; peakVel: number; unclippedVel: number; shake: number; emi: number; air: boolean; filterCuts: boolean;
  fullScale: number; overload: boolean; winNoise: number; hpHz: number; genQ: number; avgGain: number; rangeMm: number;
};
export function conditions(s: any): ScanConditions {
  const c = s.chamber, l = s.ldv, f = s.failures || {}, a = ldvSettings(l);
  const returnPct = l.power && l.shutter ? clamp(l.opticalQuality ?? 100, 0, 100) : 0, rq = returnPct / 100;
  const shake = (!c.isolation ? 1 : 0.05), emi = (!c.faraday || f.emiSpike ? 1 : 0.05), air = c.pressure > 1;
  // Decoder settings matter: a wide velocity range is noisier for small signals, and a 10 kHz filter cuts off the ~21 kHz resonance estimate.
  const rangeMm = parseFloat(String(a.range)) || 20, bw = ({ '10 kHz': 1e4, '100 kHz': 1e5, '1 MHz': 1e6, '10 MHz': 1e7 } as Record<string, number>)[String(a.filter)] ?? 1e7;
  const q = (air ? 1200 : 4500) * (0.7 + 0.3 * rq);
  // Averaging, tracking, enhancement, speckle tracking and the coherence optimiser each lower the noise (at a cost in time).
  const avgGain = a.avgMode === 'Peak hold' ? 0.85 : a.avgMode === 'RMS' ? Math.pow(a.averages, 0.25) : Math.sqrt(a.averages);
  const nFactor = (1 / avgGain) * (a.enhance === 'High' ? 0.7 : a.enhance === 'Low' ? 0.85 : 1) * (a.speckle ? 0.9 : 1) * (a.tracking ? 0.9 : 1) * (a.coherenceOpt ? 0.92 : 1);
  let peakVel = 4.2 * Math.pow(rq, 1.2) * (air ? 0.35 : 1) * (s.clock?.locked ? 1 : 0.9) * (bw <= 1e4 ? 0.2 : 1) * (a.tracking ? 0.97 : 1);
  peakVel *= Math.max(0.05, Number(a.genAmp) || 1);
  const unclippedVel = peakVel;
  const fullScale = rangeMm * 10;     // decoder full scale is 10 V, so range (mm/s per V) × 10 V
  const overload = peakVel > fullScale * 0.95;
  if (overload) peakVel = fullScale * 0.95;
  const noise = (0.05 + 0.6 * (1 - rq) + 0.18 * shake + 0.06 * emi + (f.stageBacklash ? 0.08 : 0)) * (0.6 + 0.4 * (rangeMm / 20)) * (bw <= 1e6 && bw > 1e5 ? 0.85 : 1) * nFactor;
  const hpHz = hzOf(a.highpass);
  const genQ = ({ 'Sine': 1, 'Sine sweep': 1, 'Periodic chirp': 0.9, 'Burst chirp': 0.7, 'Pseudo random': 0.7, 'White noise': 0.5 } as Record<string, number>)[a.genType] ?? 0.8;
  return { returnPct, q, noise, peakVel, unclippedVel, shake, emi, air, filterCuts: bw <= 1e4, fullScale, overload, winNoise: Math.sqrt(windowInfo(a.window).enbw / 1.5), hpHz, genQ, avgGain, rangeMm };
}

export type LdvUnit = 'vel' | 'disp' | 'accel';
/** Convert velocity (mm/s) at frequency f0 (Hz) into velocity, displacement (nm), or acceleration (m/s²). */
export function convertVelocity(mmPerS: number, f0Hz: number, unit: LdvUnit): { value: number; unit: string; text: string } {
  const w = Math.PI * 2 * Math.max(1, f0Hz);
  if (unit === 'disp') {
    const nm = (mmPerS * 1e6) / w;
    return { value: nm, unit: 'nm', text: `${Number.isFinite(nm) ? nm.toFixed(Math.abs(nm) >= 100 ? 0 : 1) : '–'} nm` };
  }
  if (unit === 'accel') {
    const ms2 = (mmPerS * 1e-3) * w;
    const dec = Math.abs(ms2) >= 100 ? 0 : Math.abs(ms2) >= 10 ? 1 : 2;
    return { value: ms2, unit: 'm/s²', text: `${Number.isFinite(ms2) ? ms2.toFixed(dec) : '–'} m/s²` };
  }
  return { value: mmPerS, unit: 'mm/s', text: `${Number.isFinite(mmPerS) ? mmPerS.toFixed(2) : '–'} mm/s` };
}

/** Simulated 3D coordinate alignment RMS residual (µm) across the three scanning heads. */
export function alignment3dErrorUm(s: any): number {
  const l = s.ldv || {}, f = s.failures || {}, c = s.chamber || {};
  const off = Math.hypot(Number(l.alignmentX) || 0, Number(l.alignmentY) || 0);
  const foc = Math.abs(Number(l.focus) || 0);
  const base = 3.8 + off * 7.5 + foc * 4.2;
  const fault = f.ldvMisalign ? 68 : 0;
  const vib = c.isolation === false ? 12 : 0;
  const coh = l.coherenceOpt ? 0.85 : 1;
  return Number((base * coh + fault + vib).toFixed(1));
}

export type LdvDecoderPreset = { id: string; label: string; blurb: string; patch: Partial<LdvSettings> };
export const LDV_DECODER_PRESETS: LdvDecoderPreset[] = [
  { id: 'dv04', label: 'DV-04 / VD-02 Standard (20 mm/s/V · 10 MHz)', blurb: 'Balanced PSV-500-3D default for ~21 kHz sphere work.', patch: { range: '20 mm/s/V', filter: '10 MHz', highpass: 'Off', tracking: false, window: 'Hanning', fftLines: 3200, bandwidth: '500 kHz', averages: 1, avgMode: 'Complex', enhance: 'Off', speckle: false, coherenceOpt: false } },
  { id: 'vd06', label: 'VD-06 Low-Noise Digital (5 mm/s/V · 1 MHz · 10 avg)', blurb: 'High dynamic range for weak modes; 10 complex averages.', patch: { range: '5 mm/s/V', filter: '1 MHz', highpass: '1 kHz', tracking: false, window: 'Hanning', fftLines: 6400, bandwidth: '500 kHz', averages: 10, avgMode: 'Complex', enhance: 'Low', speckle: false, coherenceOpt: false } },
  { id: 'vd05', label: 'VD-05 Ultrasonic Broadband (50 mm/s/V · 10 MHz · 2 MHz BW)', blurb: 'Captures higher harmonics up to 2 MHz with Flat top accuracy.', patch: { range: '50 mm/s/V', filter: '10 MHz', highpass: '100 Hz', tracking: false, window: 'Flat top', fftLines: 6400, bandwidth: '2 MHz', averages: 5, avgMode: 'RMS', enhance: 'Off', speckle: false, coherenceOpt: false } },
  { id: 'qtec', label: 'QTec Multi-Path High-SNR (10 mm/s/V · Speckle + Enhance High)', blurb: 'Maximum dropout immunity with Speckle Tracking, Coherence Optimizer, and Tracking Filter.', patch: { range: '10 mm/s/V', filter: '10 MHz', highpass: '100 Hz', tracking: true, window: 'Hanning', fftLines: 3200, bandwidth: '500 kHz', averages: 5, avgMode: 'Complex', enhance: 'High', speckle: true, coherenceOpt: true } },
];

type Opts = { f0: number; grid: number; id: string; iso: string; clock: string; operator: string; freqAt?: (x: number, y: number, z: number) => number };

export function generateScan(s: any, scenario: LdvScenarioId, o: Opts): LdvScanResult {
  const c = s.chamber, l = s.ldv, st = s.stage, cd = conditions(s), a = ldvSettings(l), win = windowInfo(a.window);
  const n = scenario === 'geometry' ? 20 : gridSide(o.grid), mode = (l.mode as LdvMode) in LDV_MODES ? (l.mode as LdvMode) : '2,0';
  const pos: [number, number, number] = [st.actualX ?? st.x, st.actualY ?? st.y, st.actualZ ?? st.z];
  const base: LdvScanResult = {
    id: o.id, scenario, title: LDV_SCENARIO_BY_ID[scenario].title, iso: o.iso, clock: o.clock, operator: o.operator, simTime: s.facility?.simulationTime || 0,
    n, mode, f0: o.f0, q: cd.q, peakVel: cd.peakVel, noiseFloor: cd.noise * 0.05, snr: 0, returnPct: cd.returnPct, position: pos,
    pressure: c.pressure, temperature: c.temperature, clockLocked: !!s.clock?.locked, isolation: !!c.isolation, faraday: !!c.faraday,
    summary: [], verdict: 'good', verdictText: '', settings: { ...a, grid: o.grid },
  };
  const rms = (v: number[]) => Math.sqrt(v.reduce((x, y) => x + y * y, 0) / Math.max(1, v.length));
  const seed = hash(Array.from(o.id).reduce((x, ch) => x + ch.charCodeAt(0), 0));
  const verdict = (snr: number): [LdvScanResult['verdict'], string] => snr >= 20 ? ['good', 'Clean result: the signal stands well above the noise.'] : snr >= 6 ? ['fair', 'Usable, but noisy. Improve the optical return or isolation and repeat.'] : ['poor', 'Signal is buried in noise. Do not trust these numbers; fix the conditions listed below and scan again.'];
  const why = (): string[] => {
    const out: string[] = [];
    if (cd.returnPct < 60) out.push(`Optical return is only ${cd.returnPct.toFixed(0)}% (re-align or refocus).`);
    if (cd.shake > 0.5) out.push('Vibration isolation is off.');
    if (cd.emi > 0.5) out.push('Shielding is off or an EMI source is active.');
    if (cd.air) out.push('The chamber is not under vacuum, so air damps the sphere.');
    if (cd.filterCuts) out.push('The 10 kHz decoder filter is cutting off the ~21 kHz resonance estimate: choose 100 kHz or wider.');
    if (cd.overload) out.push(`Decoder range overload: the signal exceeds ${cd.fullScale.toFixed(0)} mm/s full scale and is clipped. Choose a larger range or lower the drive.`);
    if (cd.rangeMm >= 200) out.push(`The ${a.range} range is very coarse for a ${cd.peakVel.toFixed(1)} mm/s signal: pick a smaller range.`);
    if (l.scanStalled) out.push('The scan stalled while conditions were bad.');
    return out;
  };
  const fw = o.f0 / (2 * cd.q);   // half-power linewidth (Hz)

  if (scenario === 'modemap') {
    const field: number[] = new Array(n * n);
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
      const th = ((r + 0.5) / n) * Math.PI, ph = ((q + 0.5) / n) * TAU - Math.PI;
      field[r * n + q] = clamp(sphereShape(mode, th, ph) + (hash(r * 31 + q * 7 + seed * 1000) - 0.5) * 2 * Math.min(1.2, cd.noise * 0.55), -1.6, 1.6);
    }
    base.field = field; base.fieldKind = 'velocity';
    base.snr = (cd.peakVel / Math.max(1e-3, cd.noise * 0.2));
    const nodal = field.filter((v, i) => i % n && Math.sign(v) !== Math.sign(field[i - 1])).length;
    base.summary = [`${n * n} points on a ${n}×${n} grid, mode ${LDV_MODES[mode].label}.`, `Peak surface velocity ${cd.peakVel.toFixed(2)} mm/s, RMS pattern ${rms(field).toFixed(2)} (relative).`, `${nodal} sign changes across rows (nodal lines crossed).`, LDV_MODES[mode].plain];
  } else if (scenario === 'point') {
    const m = 120, span = 1200, fwe = fw * win.broaden, x: number[] = [], y: number[] = [];
    const scallop = Math.pow(10, -(win.scallopDb * hash(seed * 91 + 3)) / 20), amp = cd.peakVel * scallop;
    for (let i = 0; i < m; i++) { const f = o.f0 - span / 2 + (i / (m - 1)) * span, d = (f - o.f0) / fwe; x.push(f / 1000); y.push(amp / (1 + d * d) + cd.noise * 0.08 * cd.winNoise * hash(i * 5.1 + seed * 777)); }
    base.series = { x, y, xLabel: 'Frequency (kHz)', yLabel: 'Velocity (mm/s)', marker: o.f0 / 1000 };
    base.snr = amp / Math.max(1e-3, cd.noise * 0.04 * cd.winNoise);
    base.peakVel = amp;
    base.summary = [`Resonance ${(o.f0 / 1000).toFixed(4)} kHz.`, `Linewidth ${(fw * 2).toFixed(1)} Hz, so Q ≈ ${cd.q.toFixed(0)}${win.broaden > 2 ? ` (the ${a.window} window shows it ${win.broaden.toFixed(1)}× wider on screen)` : ''}.`, `Peak velocity ${amp.toFixed(2)} mm/s, SNR ${base.snr.toFixed(0)}:1.`, `${a.window} window: ${win.note}; ${a.averages} average${a.averages > 1 ? 's' : ''} (${a.avgMode}).`];
  } else if (scenario === 'fft') {
    const B = bandwidthHz(a.bandwidth), lines = a.fftLines, df = B / lines, m = 220, step = B / m, x: number[] = [], y: number[] = [];
    const fwe = Math.max(fw * win.broaden, 1e-3), resolved = clamp(fwe / df, 0.03, 1), scallop = Math.pow(10, -(win.scallopDb * hash(seed * 51 + 9)) / 20);
    const modes: [number, number, string][] = [[0.52, 0.35, 'mode A'], [1, 1, 'l=2 resonance'], [1.31, 0.55, 'mode B'], [1.68, 0.3, 'mode C'], [2.04, 0.12, '2nd harmonic']];
    const vis = modes.map(([k, am, name]) => ({ f: o.f0 * k, a: cd.peakVel * am * scallop * Math.pow(resolved, 0.7), name }));
    for (let i = 0; i < m; i++) {
      const f = (i + 0.5) * step, wd = Math.max(fwe, step * 0.55); let v = cd.noise * 0.015 * cd.winNoise * (0.6 + 0.8 * hash(i * 4.7 + seed * 111)) + 0.002;
      for (const p of vis) v += p.a / (1 + Math.pow((f - p.f) / wd, 2));
      x.push(f / 1000); y.push(v);
    }
    const inBand = vis.filter(p => p.f < B), main = vis[1];
    base.series = { x, y, xLabel: 'Frequency (kHz)', yLabel: 'Velocity (mm/s)', logY: true, peaks: inBand.map(p => ({ x: p.f / 1000, label: p.name })) };
    const mainIn = main.f < B;
    base.peakVel = mainIn ? main.a : cd.noise * 0.02;
    base.snr = mainIn ? main.a / Math.max(1e-3, cd.noise * 0.015 * cd.winNoise * 2.4 + 0.002) * 0.4 : 0.6;
    base.metrics = { resolution_hz: df, bandwidth_hz: B, lines, peaks_in_band: inBand.length };
    base.summary = [`Bandwidth ${(B / 1000).toFixed(0)} kHz with ${lines} lines gives a frequency resolution of ${df.toFixed(1)} Hz.`, mainIn ? `${inBand.length} of ${modes.length} modelled modes lie inside the bandwidth (the resonance is at ${(o.f0 / 1000).toFixed(2)} kHz).` : `The ${(o.f0 / 1000).toFixed(1)} kHz resonance is OUTSIDE the ${(B / 1000).toFixed(0)} kHz bandwidth, so it cannot be seen.`, resolved < 0.5 ? `Resolution ${df.toFixed(0)} Hz is coarser than the ${(fwe).toFixed(0)} Hz peak width: the peak is smeared and reads ${(resolved * 100).toFixed(0)}% of its height. Use a narrower bandwidth or more lines, or the Point spectrum.` : 'Resolution is fine enough to follow the resonance peak.', `${a.window} window: ${win.note}.`, 'Mode list is illustrative (teaching model).'];
    if (!mainIn) base.summary.push('Why: The resonance estimate is outside the FFT bandwidth. Choose 50 kHz or more.');
  } else if (scenario === 'transfer') {
    const m = 120, span = 1200, fwe = fw * win.broaden, x: number[] = [], y: number[] = [], extra: number[] = [];
    const H0 = Math.max(1e-6, cd.peakVel / Math.max(0.05, Number(a.genAmp) || 1)), drive = Math.max(0.05, Number(a.genAmp) || 1);
    const noiseLvl = Math.max(1e-4, cd.noise * 0.05 * cd.winNoise / Math.sqrt(cd.genQ));
    let cohSum = 0, cohAt = 0;
    for (let i = 0; i < m; i++) {
      const f = o.f0 - span / 2 + (i / (m - 1)) * span, d = (f - o.f0) / fwe, mag = H0 / Math.sqrt(1 + d * d), S = (mag * drive * cd.genQ) / noiseLvl, coh = S * S / (1 + S * S);
      const jitter = 1 + (hash(i * 6.7 + seed * 41) - 0.5) * (1 - coh) * 1.2;
      x.push(f / 1000); y.push(20 * Math.log10(Math.max(1e-6, mag * jitter))); extra.push(-Math.atan(d) * 180 / Math.PI + (hash(i * 8.3 + seed * 17) - 0.5) * (1 - coh) * 60);
      if (i === Math.round((m - 1) / 2)) cohAt = coh; cohSum += coh;
    }
    base.series = { x, y, extra, extraRight: true, xLabel: 'Frequency (kHz)', yLabel: 'Magnitude (dB re 1 mm/s/V)', extraLabel: 'Phase (°)', marker: o.f0 / 1000 };
    base.snr = (H0 * drive * cd.genQ) / noiseLvl * 0.05;
    base.metrics = { coherence: cohAt, mean_coherence: cohSum / m, h0_mm_s_per_v: H0 };
    base.summary = [`Resonance ${(o.f0 / 1000).toFixed(4)} kHz, peak response ${H0.toFixed(2)} mm/s per volt of drive.`, `Coherence at the resonance ${cohAt.toFixed(3)} (1.0 = the response is entirely caused by the drive).`, `Phase swings by 180° across the resonance; ${a.genType} drive at ${Number(a.genAmp).toFixed(1)} V.`, cd.genQ < 0.8 ? `${a.genType} spreads the drive over many frequencies, so each frequency gets less energy: a periodic chirp or sine gives cleaner data.` : 'This drive type concentrates energy well.'];
  } else if (scenario === 'timedomain') {
    const m = 150, Ttot = 60, pre = /Pre-trigger (\d+)%/.exec(String(a.trigger)) ? Number(/(\d+)%/.exec(String(a.trigger))![1]) / 100 : 0, t0 = -pre * Ttot, x: number[] = [], y: number[] = [];
    const free = a.trigger === 'Free run', ph0 = free ? hash(seed * 13) * TAU : 0, w = TAU * o.f0 * 1e-6, lim = cd.fullScale * 0.95;
    for (let i = 0; i < m; i++) { const t = t0 + (i / (m - 1)) * Ttot, raw = cd.unclippedVel * Math.sin(w * t + ph0); x.push(t); y.push(clamp(raw, -lim, lim) + cd.noise * 0.12 * gauss(i + seed * 100)); }
    base.series = { x, y, xLabel: 'Time (µs)', yLabel: 'Velocity (mm/s)', marker: free ? undefined : 0 };
    base.snr = cd.peakVel / Math.max(1e-3, cd.noise * 0.12);
    base.metrics = { period_us: 1e6 / o.f0, rms_mm_s: cd.peakVel / Math.SQRT2 };
    base.summary = [`Period ${(1e6 / o.f0).toFixed(3)} µs (${(o.f0 / 1000).toFixed(2)} kHz); peak ${cd.peakVel.toFixed(2)} mm/s, RMS ${(cd.peakVel / Math.SQRT2).toFixed(2)} mm/s.`, free ? 'Free run: each record starts at a random phase, so averaging in the time domain would cancel.' : `Trigger "${a.trigger}": every record starts at the same phase, so time averages add up.`, cd.overload ? 'The top of the waveform is clipped by the decoder range.' : 'The waveform is a clean sine, with no clipping.'];
  } else if (scenario === 'noise') {
    const m = 120, x: number[] = [], y: number[] = [], hpA = (f: number) => (cd.hpHz > 0 ? 1 / Math.sqrt(1 + Math.pow(cd.hpHz / f, 4)) : 1);
    const lines: [number, number, string][] = [[8, 0.6 * cd.shake, 'floor sway at 8 Hz'], [25, 0.5 * (c.roughingRpm || 0) / 100, 'roughing pump at 25 Hz'], [60, 0.9 * cd.emi, 'mains hum at 60 Hz'], [1200, 0.45 * (c.turboRpm || 0) / 100, 'turbo whine at 1.2 kHz']];
    for (let i = 0; i < m; i++) {
      const f = Math.pow(10, 0.7 + (i / (m - 1)) * 4.8); let v = 0.02 + cd.noise * 0.03 + 0.02 * hash(i * 3.3 + seed * 500) + 0.0005 * Math.pow(10, 3 / Math.max(1, Math.log10(f) + 0.2));
      for (const [lf, la] of lines) v += la * hpA(lf) * Math.exp(-Math.pow(Math.log10(f / lf) * 18, 2));
      x.push(f); y.push(v * (cd.hpHz > 0 ? Math.max(0.15, hpA(f)) ** 0.5 : 1));
    }
    const top = lines.map(q => [q[0], q[1] * hpA(q[0]), q[2]] as [number, number, string]).filter(q => q[1] > 0.12).sort((p, q) => q[1] - p[1]);
    base.noiseFloor = rms(y) / 8; base.snr = cd.peakVel / Math.max(1e-3, rms(y));
    base.series = { x, y, xLabel: 'Frequency (Hz)', yLabel: 'Noise (nm/√Hz)', log: true };
    base.summary = [`Broadband floor ${(0.02 + cd.noise * 0.03).toFixed(3)} nm/√Hz.`, top.length ? `Strongest disturbance: ${top[0][2]}.` : 'No single disturbance stands out: the room is quiet.', ...top.slice(1).map(q => `Also present: ${q[2]}.`)];
    if (cd.hpHz > 0) base.summary.push(`High-pass at ${a.highpass} removes low-frequency lines below it (they are not gone from the room).`);
  } else if (scenario === 'locscan') {
    const xs = [-30, -20, -10, 0, 10, 20, 30], fa = o.freqAt || ((px: number) => o.f0 + (px - pos[0]) * 4.12);
    const ref = fa(0, pos[1], pos[2]), y = xs.map(px => fa(px, pos[1], pos[2]) - ref), extra = xs.map(px => clamp(100 - Math.abs(px) * 0.8 - Math.abs(pos[2]) * 0.6 - (cd.shake > 0.5 ? 18 : 0), 5, 99));
    base.series = { x: xs, y, extra, xLabel: 'Stage X (mm)', yLabel: 'Resonance shift (Hz)', extraLabel: 'Optical return (%)', marker: pos[0] };
    const slope = (y[6] - y[0]) / 60; base.snr = Math.abs(y[6] - y[0]) / Math.max(0.05, cd.noise * 2);
    base.metrics = { slope_hz_per_mm: slope };
    base.summary = [`Slope along X ≈ ${slope.toFixed(1)} Hz per mm over ±30 mm.`, `Total spread ${Math.abs(y[6] - y[0]).toFixed(1)} Hz, against a measurement noise of about ${(cd.noise * 2).toFixed(2)} Hz.`, 'Simulated model data: it shows how the teaching model behaves, not a real-world result.'];
  } else if (scenario === 'damping') {
    const m = 100, tau = cd.q / (Math.PI * o.f0), tauAir = (1200 * (0.7 + 0.3 * cd.returnPct / 100)) / (Math.PI * o.f0), T = 4 * tau, x: number[] = [], y: number[] = [], extra: number[] = [];
    for (let i = 0; i < m; i++) { const t = (i / (m - 1)) * T; x.push(t * 1000); y.push(cd.peakVel * Math.exp(-t / tau) + cd.noise * 0.05 * hash(i * 9.1 + seed * 321)); extra.push(cd.peakVel * Math.exp(-t / tauAir)); }
    base.series = { x, y, extra, xLabel: 'Time after drive stops (ms)', yLabel: 'Velocity (mm/s)', extraLabel: 'Same sphere in air' };
    base.snr = cd.peakVel / Math.max(1e-3, cd.noise * 0.05);
    base.metrics = { tau_ms: tau * 1000 };
    base.summary = [`Decay time ${(tau * 1000).toFixed(2)} ms, Q ≈ ${cd.q.toFixed(0)}.`, cd.air ? 'The chamber is at air pressure, so this IS the air curve.' : `In air the same ring-down would be about ${(cd.q / 1200).toFixed(1)}× shorter (${(tauAir * 1000).toFixed(2)} ms).`, 'A long ring-down means a sharp, easy-to-measure resonance.'];
  } else if (scenario === 'linearity') {
    const amps = [0.1, 0.2, 0.5, 1, 2, 3, 4, 5], unit = cd.peakVel / Math.max(0.05, Number(a.genAmp) || 1), x: number[] = [], y: number[] = [], extra: number[] = [];
    let maxDev = 0, firstClip = -1;
    amps.forEach((A, i) => {
      const ideal = unit * A, soft = ideal / (1 + Math.pow(A / 9, 2)), clipped = Math.min(soft, cd.fullScale * 0.95), meas = clipped + cd.noise * 0.05 * gauss(i + seed * 33);
      x.push(A); y.push(meas); extra.push(ideal); if (ideal > 0) maxDev = Math.max(maxDev, Math.abs(meas - ideal) / ideal * 100); if (firstClip < 0 && soft > cd.fullScale * 0.95) firstClip = A;
    });
    base.series = { x, y, extra, xLabel: 'Drive amplitude (V)', yLabel: 'Peak velocity (mm/s)', extraLabel: 'Ideal straight line' };
    const lin = y.slice(0, 5), slope = lin.reduce((p, v, i) => p + v / amps[i], 0) / lin.length;
    base.snr = (unit * 0.5) / Math.max(1e-3, cd.noise * 0.1);
    base.metrics = { slope_mm_s_per_v: slope, max_deviation_pct: maxDev };
    base.summary = [`Response slope ${slope.toFixed(2)} mm/s per volt in the linear region (drive up to 2 V).`, `Largest deviation from a straight line: ${maxDev.toFixed(1)}%.`, firstClip > 0 ? `The decoder overloads from ${firstClip} V drive: full scale is ${cd.fullScale.toFixed(0)} mm/s. Pick a larger range.` : 'No decoder overload over the whole drive range.', 'Above about 3 V the model sphere shows mild compression, so keep amplitude tests below that.'];
    if (firstClip > 0) base.summary.push(`Why: Decoder range ${a.range} overloads above ${firstClip} V drive.`);
  } else if (scenario === 'repeat') {
    const N = 10, vals: number[] = [], x: number[] = [], snrP = cd.peakVel / Math.max(1e-3, cd.noise * 0.04 * cd.winNoise), drift = (s.clock?.locked ? 0 : 0.35) + (cd.shake > 0.5 ? 0.04 : 0);
    const sigma = (fw * 0.5) / Math.max(1, snrP) * (1 + drift * 6);
    for (let i = 0; i < N; i++) { x.push(i + 1); vals.push(sigma * gauss(i + seed * 57) + drift * (i - 4.5) * 0.04); }
    const mean = vals.reduce((p, v) => p + v, 0) / N, dev = vals.map(v => v - mean), sd = Math.sqrt(dev.reduce((p, v) => p + v * v, 0) / (N - 1)), se = sd / Math.sqrt(N);
    base.series = { x, y: vals.map(v => v - mean), xLabel: 'Repeat number', yLabel: 'Resonance deviation (Hz)', band: [-sd, sd], hline: 0 };
    base.snr = snrP;
    base.metrics = { sigma_hz: sd, sem_hz: se, sigma_ppb: sd / o.f0 * 1e9 };
    base.summary = [`Mean resonance ${(o.f0 + mean).toFixed(4)} Hz from ${N} repeats.`, `Standard deviation ${(sd * 1000).toFixed(1)} mHz (${(sd / o.f0 * 1e9).toFixed(0)} parts per billion); standard error of the mean ${(se * 1000).toFixed(1)} mHz.`, 'Any location or temperature effect smaller than this scatter cannot be claimed from one scan.', drift > 0.1 ? 'The scatter includes a slow drift: check that the clock is locked.' : 'No obvious drift across the repeats.'];
  } else if (scenario === 'geometry') {
    const field: number[] = new Array(n * n), ox = clamp(Number(l.alignmentX) || 0, -5, 5) * 0.012, oy = clamp(Number(l.alignmentY) || 0, -5, 5) * 0.012, oz = (s.failures?.ldvMisalign ? 0.06 : 0) + Math.abs(Number(l.focus) || 0) * 0.008;
    const sigmaUm = 8 + cd.noise * 90 + (1 - cd.returnPct / 100) * 40, scale = 60;
    let ss = 0;
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
      const th = ((r + 0.5) / n) * Math.PI, ph = ((q + 0.5) / n) * TAU - Math.PI;
      const dev = (ox * Math.sin(th) * Math.cos(ph) + oy * Math.cos(th) + oz * Math.sin(th) * Math.sin(ph)) * 1000 + sigmaUm * gauss(r * 41 + q * 13 + seed * 100);
      field[r * n + q] = clamp(dev / scale, -1.6, 1.6); ss += dev * dev;
    }
    const resid = Math.sqrt(ss / (n * n)), diam = 101.6 + (hash(seed * 7) - 0.5) * 0.04;
    base.field = field; base.fieldKind = 'range';
    base.snr = (cd.peakVel / Math.max(1e-3, cd.noise * 0.2)) * clamp(60 / Math.max(10, resid), 0.2, 1.5);
    base.metrics = { diameter_mm: diam, residual_um: resid, centre_x_mm: ox, centre_y_mm: oy, centre_z_mm: oz, points: n * n };
    base.summary = [`${n * n} surface points ranged by the geometry scan unit (diode laser, 670 nm).`, `Fitted sphere diameter ${diam.toFixed(3)} mm (nominal 101.6 mm / 4 in OD); RMS fit residual ${resid.toFixed(0)} µm.`, `Centre offset from the scan axis: X ${ox.toFixed(3)}, Y ${oy.toFixed(3)}, Z ${oz.toFixed(3)} mm.`, Math.hypot(ox, oy, oz) > 0.05 ? 'The sphere centre is off the scan axis by more than 50 µm: realign before mapping.' : 'The sphere is centred on the scan axis.', 'Simulated model data: it shows how the teaching model behaves, not a real-world result.'];
  } else if (scenario === 'dropout') {
    const field: number[] = new Array(n * n), rq = cd.returnPct / 100, pDrop = (0.1 * (1 - rq) + 0.07 + (cd.shake > 0.5 ? 0.04 : 0)) * (a.speckle ? 0.3 : 1), boost = a.enhance === 'High' ? 1.15 : a.enhance === 'Low' ? 1.07 : 1;
    let drops = 0, ok = 0, sum = 0;
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
      const th = ((r + 0.5) / n) * Math.PI, ph = ((q + 0.5) / n) * TAU - Math.PI, nrm = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      const vis = Math.min(...HEAD_DIRS.map(d => Math.max(0, nrm[0] * d[0] + nrm[1] * d[1] + nrm[2] * d[2]) / Math.hypot(d[0], d[1], d[2])));
      let v = rq * Math.pow(0.12 + 0.88 * vis, 0.8) * boost;
      if (hash(r * 17 + q * 29 + seed * 400) < pDrop) { v *= 0.12 + 0.3 * hash(r * 5 + q * 3 + seed * 9); drops++; }
      v = clamp(v, 0, 1); field[r * n + q] = v; sum += v; if (v > 0.3) ok++;
    }
    const frac = ok / (n * n);
    base.field = field; base.fieldKind = 'return';
    base.snr = (cd.peakVel / Math.max(1e-3, cd.noise * 0.2)) * (0.3 + 0.7 * frac);
    base.metrics = { measurable_pct: frac * 100, dropouts: drops, mean_return_pct: sum / (n * n) * 100 };
    base.summary = [`${(frac * 100).toFixed(0)}% of the ${n * n} points return more than 30% light and can be measured in 3D by all three heads.`, `Mean return ${(sum / (n * n) * 100).toFixed(0)}%; ${drops} speckle dropout${drops === 1 ? '' : 's'} (sudden fades of the signal).`, a.speckle ? 'Speckle tracking is on: it follows the surface texture and removes most dropouts.' : 'Turn on Speckle tracking to cut dropouts (the scan takes about 25% longer).', 'Light falls off toward the edge of the sphere because the surface turns away from the heads (cosine law).'];
  } else {
    const size = 11, vals: number[] = [], pen = (ax: number, ay: number) => clamp(100 - (cd.shake > 0.5 ? 18 : 0) - Math.min(75, (Math.abs(ax) + Math.abs(ay)) * 4 + Math.abs(l.focus || 0) * 3) - (s.failures?.ldvMisalign ? 65 : 0), 0, 100);
    for (let r = 0; r < size; r++) for (let q = 0; q < size; q++) vals.push(pen(q - 5, r - 5));
    base.map = { size, values: vals, best: [0, 0], current: [clamp(l.alignmentX || 0, -5, 5), clamp(l.alignmentY || 0, -5, 5)] };
    base.snr = cd.peakVel / Math.max(1e-3, cd.noise * 0.2);
    base.summary = [`Best return ${Math.max(...vals).toFixed(0)}% at the centre (0, 0) with focus 0.`, `Current beam: X ${(l.alignmentX || 0).toFixed(1)}, Y ${(l.alignmentY || 0).toFixed(1)}, focus ${(l.focus || 0).toFixed(1)} gives ${cd.returnPct.toFixed(0)}%.`, s.failures?.ldvMisalign ? 'The misalignment fault removes 65 points of return: clear it or press Auto-align.' : 'Press Auto-align to move the beam to the best spot.'];
  }
  const [v, text] = verdict(base.snr); base.verdict = v; base.verdictText = text;
  const w = why(); if (w.length && v !== 'good') base.summary.push(...w.filter(x => !base.summary.includes(`Why: ${x}`)).map(x => `Why: ${x}`));
  return base;
}

/** Why a running scan cannot make progress right now (empty string when it can). */
export function stallReason(s: any): string {
  const l = s.ldv, c = s.chamber, st = s.stage;
  if (!s.facility?.power) return 'Facility power is off.';
  if (!l.power) return 'The LDV is switched off.';
  if (!l.shutter) return 'The laser shutter is closed.';
  if (c.doorOpen) return 'The chamber door is open (laser interlock).';
  if ((l.opticalQuality ?? 100) < 20) return 'The optical return is too weak (under 20%).';
  if (st?.moving) return 'The stage is moving, so the laser spot is not steady.';
  const sc = LDV_SCENARIO_BY_ID[l.scanScenario as LdvScenarioId];
  if (l.scanActive && sc?.needsGenerator && l.genOn === false) return 'The signal generator is off, and this test needs the drive signal.';
  if (l.scanActive && l.trigger === 'External TTL' && l.genOn === false) return 'The trigger is set to External TTL but no trigger signal is arriving.';
  return '';
}

/** Why a scan of this scenario cannot START right now (empty when it can). Same checks the reducer applies. */
export function startBlock(s: any, scenario: LdvScenarioId): string {
  const l = s.ldv, sc = LDV_SCENARIO_BY_ID[scenario];
  if (!s.facility?.power) return 'Close the main breaker first';
  if (!l.power) return 'Switch the LDV on first';
  if (!l.shutter) return 'Open the laser shutter first';
  if (s.chamber?.doorOpen) return 'Close the chamber door first';
  if (sc?.needsGenerator && l.genOn === false) return 'Switch the signal generator on first';
  return '';
}

export const LDV_ABOUT = {
  what: 'A Laser Doppler Vibrometer measures how fast a surface is moving by bouncing a laser off it. When the surface moves toward or away from the beam, the returned light is shifted slightly in colour (the Doppler effect). The instrument turns that shift into a velocity, without touching the object.',
  howHere: 'Here the beam comes down through the top window of the chamber onto the copper-plated sphere. The scanning mirrors can steer the spot over the sphere so one laser can map the whole surface. The PSV-500-3D uses three scan heads that look at the same point from different directions, so it can report X, Y and Z velocity and not only the motion along one beam.',
  does: [
    'Measures surface velocity, displacement or acceleration without any contact — nothing is attached to the sphere that could change its resonance.',
    'Maps the whole sphere in 3D: which parts move, in what pattern (the mode shape), split into X, Y and Z components.',
    'Reads the vibration spectrum at a single point, or the averaged FFT over a whole bandwidth: resonant frequency, sharpness (Q), signal-to-noise.',
    'Measures the transfer function (magnitude, phase, coherence) against the drive signal.',
    'Records the raw waveform in the time domain with a trigger, and the ring-down after excitation (vacuum versus air).',
    'Checks the drive linearity and the decoder range so amplitudes can be trusted.',
    'Repeats a point ten times to put a number on measurement uncertainty.',
    'Uses the geometry scan unit to range the surface, fit the sphere and find a centring error.',
    'Follows the location effect: scans taken at different stage positions show whether the resonance moves.',
    'Maps the optical return and dropouts, and the alignment map finds the best beam position.',
    'Runs a queue of tests, or a whole macro, unattended and writes a report.',
  ],
  limits: [
    'It needs a clear line of sight through the top window and a reflective surface; a weak return (poor alignment) ruins the data.',
    'Each head only measures motion along its own beam direction; the 3D result needs all three heads to see the point.',
    'The laser is Class 2 (633 nm); the shutter must be open and the door closed.',
    'In this simulator every result is generated by a teaching model, so it shows how a real instrument behaves, not real measurements.',
  ],
  parts: ['Laser head', 'Scanning mirrors', 'Interferometer', 'Velocity decoder', 'Geometry scan unit', 'Front-end & signal generator', 'Controller & software'],
};

/** Universal File Format (UFF ASCII) export: Dataset 151 header + Dataset 55 (modal field) or Dataset 58 (spectrum/time series). */
export function exportUff(r: LdvScanResult): string {
  const lines: string[] = [
    '    -1',
    '   151',
    `SPHERE Copper Sphere (${r.title})`,
    `Polytec PSV-500-3D LDV Simulator | id=${r.id} | mode=${r.mode}`,
    r.operator || 'NONE',
    r.iso,
    'SPHERE Metrology Lab PSV Export',
    '    -1',
  ];
  if (r.field && r.field.length) {
    lines.push(
      '    -1',
      '    55',
      `Mode ${r.mode} ${r.fieldKind || 'velocity'}`,
      `f0=${r.f0.toFixed(3)} Hz, Q=${r.q.toFixed(0)}, peakVel=${r.peakVel.toFixed(4)} mm/s`,
      r.iso,
      `Stage XYZ = ${r.position.map(v => v.toFixed(3)).join(', ')} mm`,
      'NONE',
      '         1         2         1         8         2         3',
      '         1         1         1         1',
      `  ${r.f0.toExponential(6)}  ${(1 / (2 * Math.max(1, r.q))).toExponential(6)}`,
    );
    const nn = r.n || 1;
    r.field.forEach((val, idx) => {
      const row = Math.floor(idx / nn), col = idx % nn;
      const th = ((row + 0.5) / nn) * Math.PI, ph = ((col + 0.5) / nn) * TAU - Math.PI;
      const amp = r.fieldKind === 'velocity' ? val * r.peakVel : val;
      const vx = amp * Math.sin(th) * Math.cos(ph), vy = amp * Math.cos(th), vz = amp * Math.sin(th) * Math.sin(ph);
      lines.push(`${String(idx + 1).padStart(10)}`);
      lines.push(`  ${vx.toExponential(5)}  ${vy.toExponential(5)}  ${vz.toExponential(5)}`);
    });
    lines.push('    -1');
  } else if (r.series && r.series.x.length) {
    const xs = r.series.x, ys = r.series.y, dx = xs.length > 1 ? xs[1] - xs[0] : 1;
    lines.push(
      '    -1',
      '    58',
      r.title,
      `${r.series.yLabel} vs ${r.series.xLabel}`,
      r.iso,
      `f0=${r.f0.toFixed(3)} Hz, Q=${r.q.toFixed(0)}, SNR=${r.snr.toFixed(1)}`,
      'NONE',
      '         0         0         1         0         1         1',
      `         2${String(xs.length).padStart(10)}         0  ${xs[0].toExponential(5)}  ${dx.toExponential(5)}`,
      `        18         0         0         0 ${r.series.xLabel.slice(0, 20).padEnd(20)} NONE`,
      `        11         0         0         0 ${r.series.yLabel.slice(0, 20).padEnd(20)} NONE`,
    );
    for (let i = 0; i < xs.length; i += 3) {
      const chunk = ys.slice(i, i + 3).map(v => v.toExponential(6).padStart(14)).join('');
      lines.push(chunk);
    }
    lines.push('    -1');
  } else if (r.map) {
    lines.push('    -1', '    58', r.title, 'Optical return alignment map (%)', r.iso, `best=(${r.map.best.join(',')}) current=(${r.map.current.join(',')})`, 'NONE',
      '         0         0         1         0         1         1',
      `         2${String(r.map.values.length).padStart(10)}         1  0.00000e+0  1.00000e+0`,
      '        17         0         0         0 index                NONE',
      '        17         0         0         0 return_pct           NONE',
    );
    for (let i = 0; i < r.map.values.length; i += 3) {
      lines.push(r.map.values.slice(i, i + 3).map(v => v.toExponential(6).padStart(14)).join(''));
    }
    lines.push('    -1');
  }
  return lines.join('\n');
}

