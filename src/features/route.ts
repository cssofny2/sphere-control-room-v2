// Deep links: each workspace page has a hash address (#/vna), and ?embed=1 asks for a compact view for iframes.

/** The page ids the app can show. Anything else in a link is ignored rather than trusted. */
export const PAGE_IDS = ['mission', 'overview', 'dashboard', 'chamber', 'copilot', 'protocol', 'overdrive', 'timeline', 'spatial', 'vna', 'ldv', 'scope', 'clock', 'runs', 'insights', 'notebook', 'training', 'challenges', 'faults', 'learn', 'settings', 'changelog', 'validation'] as const;
export type PageId = typeof PAGE_IDS[number];
export const PAGE_LABELS: Record<PageId, string> = { mission:'Mission Control', overview:'Start Here & Overview', dashboard:'Operator Console', chamber:'Simulated Twin Chambers (3D)', copilot:'Lab Assistant', protocol:'LOC-1A Protocol', overdrive:'Resonance Overdrive', timeline:'Live Timeline', spatial:'Spatial Field Analysis', vna:'Frequency Sweep (VNA)', ldv:'Surface Vibration (LDV)', scope:'Oscilloscope', clock:'Reference Clock', runs:'Simulation Runs', insights:'Insights', notebook:'Lab Notebook', training:'Training & Checklist', challenges:'Challenge Mode', faults:'Fault Injector', learn:'Learning Paths', settings:'Display & Units', changelog:'Version & Changes', validation:'Disclosure & Readiness Check' };
export const PAGE_SUBLABELS: Partial<Record<PageId, string>> = { mission:'Every instrument at a glance', faults:'Practice faults (simulated)', protocol:'Test procedure (draft)', overdrive:'High-drive stress mode (simulated)', vna:'VNA — vector network analyzer', ldv:'LDV — laser Doppler vibrometer', scope:'Time-domain signal monitor', clock:'Rubidium frequency reference', insights:'Analysis & uncertainty' };
export const PAGE_ALIASES: Partial<Record<PageId, string>> = {
  mission:'mission control power on start everything demo all instruments overview grid tiles bring up self check', overview:'lab overview start guided help tour', dashboard:'operator dashboard console home', chamber:'twin enclosed platforms 3d chamber stage vacuum pumps',
  copilot:'ai copilot dr wire assistant help ask', protocol:'loc-1a protocol scan plan procedure', overdrive:'high drive stress scan plan',
  timeline:'live timeline history events', spatial:'spatial field explorer map coverage', vna:'vna analysis vector network impedance s11 s21 resonance sweep calibration',
  ldv:'ldv scanner laser doppler vibrometer breathing mode 21 khz velocity wall motion vibration', scope:'oscilloscope waveform trigger fft',
  clock:'frequency reference clock timing drift 10 mhz rubidium', runs:'experiment runs simulation run records export download',
  insights:'insights analysis uncertainty report', notebook:'lab notebook journal notes', training:'training checklist guided',
  challenges:'challenge mode practice', faults:'fault injector leak emi backlash misalignment break troubleshoot',
  learn:'learning paths lessons guided', settings:'display units settings preferences', changelog:'version changes history',
  validation:'disclosure validation readiness check validator quality synthetic pre-results' };

export const isPageId = (v: unknown): v is PageId => typeof v === 'string' && (PAGE_IDS as readonly string[]).includes(v);

/** `#/vna` or `#vna` gives "vna"; unknown or malformed hashes give null. */
export function pageFromHash(hash: string): PageId | null {
  const m = /^#\/?([a-z]+)\/?$/.exec(hash.trim());
  return m && isPageId(m[1]) ? m[1] : null;
}

export const hashForPage = (page: string): string => (isPageId(page) ? `#/${page}` : '');

export function isEmbed(search: string): boolean {
  const v = new URLSearchParams(search).get('embed');
  return v === '1' || v === 'true';
}

/** A link to a page of this app. The embed flag is dropped so shared links open the full lab. */
export function shareUrl(page: string, loc: { origin: string; pathname: string }): string {
  return `${loc.origin}${loc.pathname}${hashForPage(page)}`;
}
