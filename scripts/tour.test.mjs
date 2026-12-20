// Virtual-lab tour guards: scripts exist, truth gates hold, no server API dependence.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

const scripts = readFileSync('src/tour/tourScripts.ts', 'utf8');
const controller = readFileSync('src/tour/TourController.tsx', 'utf8');
const shell = readFileSync('src/MetrologyLabV3.tsx', 'utf8');
const calc = readFileSync('src/features/Phase2EngineeringTwin.tsx', 'utf8');
const scene = readFileSync('src/labscene/LabScene3D.tsx', 'utf8');
const css = readFileSync('src/index.css', 'utf8');

for (const id of ['demo30', 'brief', 'detailed', 'scientific']) assert.ok(scripts.includes(`"${id}"`), `tour ${id} present`);
assert.ok((scripts.match(/"narration"/g) || []).length >= 64, 'all tour steps present (6+12+22+24)');
assert.ok(/nothing built|not built|planned/i.test(scripts), 'planned-not-built truth gate in scripts');
assert.ok(/planted/i.test(scripts), 'planted effect labelled teaching-only');
assert.ok(!/bashar|channeling|teleport/i.test(scripts + controller), 'no banned public references');
assert.ok(!/\/api\//.test(controller), 'tour controller must not depend on server APIs');
assert.ok(/speechSynthesis/.test(controller), 'browser speech narration');
assert.ok(/clearPlanted/.test(controller) && /snapshot/.test(controller), 'planted cleared + state restored on exit');
for (const label of ['Twin workstation', 'Realistic lab', 'Schematic', 'Controls & status', 'Calculator & analysis', 'Tours'])
  assert.ok(shell.includes(label), `chamber section ${label}`);
assert.ok(shell.includes("section === 'calculator'"), 'calculator behind its own section, not stacked');
assert.ok(/radiusMm: 50\.8/.test(calc) && /densityKgM3: 8960/.test(calc) && /driveFreqHz: 21000/.test(calc), 'calculator defaults = frozen hollow copper geometry, ~21 kHz');
assert.ok(/Start with sound/.test(scene) && /sphere\.labSound/.test(scene), 'realistic lab sound-on with remembered preference + one-click fallback');
assert.ok(/:fullscreen \.chamber-workstation \.engineering-twin-canvas/.test(css), 'fullscreen engineering twin fills viewport');
console.log('tour.test.mjs: all assertions passed');
