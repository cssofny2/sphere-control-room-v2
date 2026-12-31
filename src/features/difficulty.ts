export const DIFFICULTIES = ['Beginner', 'Novice', 'Advanced', 'Expert', 'Full Simulation'] as const;
export type Difficulty = typeof DIFFICULTIES[number];

const pages: Record<Difficulty, readonly string[]> = {
  Beginner: ['mission', 'dashboard', 'overview', 'copilot', 'learn', 'settings', 'changelog', 'validation'],
  Novice: ['mission', 'dashboard', 'overview', 'copilot', 'learn', 'settings', 'changelog', 'validation', 'chamber', 'training', 'timeline', 'runs'],
  Advanced: ['mission', 'dashboard', 'overview', 'copilot', 'learn', 'settings', 'changelog', 'validation', 'chamber', 'training', 'timeline', 'runs', 'protocol', 'overdrive', 'ldv', 'scope', 'clock', 'insights', 'notebook'],
  Expert: ['mission', 'dashboard', 'overview', 'copilot', 'learn', 'settings', 'changelog', 'validation', 'chamber', 'training', 'timeline', 'runs', 'protocol', 'overdrive', 'ldv', 'scope', 'clock', 'insights', 'notebook', 'spatial', 'vna', 'challenges'],
  'Full Simulation': ['mission', 'dashboard', 'overview', 'copilot', 'learn', 'settings', 'changelog', 'validation', 'chamber', 'training', 'timeline', 'runs', 'protocol', 'overdrive', 'ldv', 'scope', 'clock', 'insights', 'notebook', 'spatial', 'vna', 'challenges', 'faults'],
};

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && (DIFFICULTIES as readonly string[]).includes(value);
}
export function availableAt(level: Difficulty, page: string): boolean {
  return pages[level].includes(page);
}
export const difficultyHelp: Record<Difficulty, string> = {
  Beginner: 'Start with the console, Copilot and learning paths. Instrument controls are hidden.',
  Novice: 'Add the enclosure, guided checklist, timeline and runs.',
  Advanced: 'Add the optical scanner, oscilloscope, reference clock, protocol and analysis.',
  Expert: 'Add the exploratory VNA, spatial analysis and challenges.',
  'Full Simulation': 'All simulator workspaces, including fault injection, are available.',
};

export function requiredLevel(page: string): Difficulty {
  return DIFFICULTIES.find(level => pages[level].includes(page)) ?? 'Full Simulation';
}
