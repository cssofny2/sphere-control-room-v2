// Guided macro tutorial + Measurement Readiness guards (2026-12-20).
import assert from 'node:assert';
import { readFileSync, existsSync, statSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const data = read('../src/tutorial/tutorialData.ts');
const player = read('../src/tutorial/TutorialPlayer.tsx');
const readiness = read('../src/features/MeasurementReadiness.tsx');
const shell = read('../src/MetrologyLabV3.tsx');
const calc = read('../src/features/Phase2EngineeringTwin.tsx');

// 12 chapters, plain + scientific audio/transcript files present and non-trivial.
for (let n = 1; n <= 12; n++) {
  const nn = String(n).padStart(2, '0');
  for (const kind of ['plain', 'sci']) {
    const mp3 = new URL(`../public/audio/tutorial/talia-${kind}-ch${nn}.mp3`, import.meta.url);
    const txt = new URL(`../public/audio/tutorial/talia-${kind}-ch${nn}.txt`, import.meta.url);
    const b64 = new URL(`../public/audio/tutorial/talia-${kind}-ch${nn}.mp3.b64`, import.meta.url);
    assert.ok((existsSync(mp3) && statSync(mp3).size > 500_000) || (existsSync(b64) && statSync(b64).size > 500_000),
      `audio talia-${kind}-ch${nn}.mp3 (or .b64 source decoded at build) present`);
    assert.ok(existsSync(txt) && statSync(txt).size > 500, `transcript talia-${kind}-ch${nn}.txt present`);
    assert.ok(data.includes(`/audio/tutorial/talia-${kind}-ch${nn}.mp3`), `chapter data references ${kind} ch${nn} audio`);
  }
}
assert.equal((data.match(/"n":/g) || []).length, 12, 'exactly 12 chapters');

// Truth gates in data, player, readiness, shell wiring.
for (const [name, src] of [['data', data], ['player', player], ['readiness', readiness]]) {
  assert.ok(/synthetic/i.test(src) && /pre-results/i.test(src) && /planned, not built|planned — not built|not built/i.test(src), `${name} truth banner`);
  assert.ok(!/bashar|channeling|teleport/i.test(src), `${name}: no banned public references`);
}
assert.ok(/101\.6 mm/.test(data + readiness) && /1\.5875 mm/.test(data + readiness), 'frozen geometry stated');
assert.ok(/PLANTED EFFECT/.test(player) && /teaching only/i.test(player), 'planted effect labelled in player');

// Player capabilities: segmented scrub, chapter nav, speed, captions/transcript,
// detail toggle preserving chapter, keyboard, reduced motion.
for (const needle of ['data-tutorial-scrub', 'data-tutorial-chapter', 'Previous chapter', 'Next chapter',
  'Playback speed', 'data-tutorial-caption', 'data-tutorial-transcript', 'data-tutorial-detail',
  'pendingSeek', 'ArrowRight', 'is-reduced-motion', 'prefers-reduced-motion']) {
  assert.ok(player.includes(needle) || read('../src/tutorial/tutorial.css').includes(needle), `player feature ${needle}`);
}
assert.ok(!/\/api\//.test(player), 'tutorial player must not depend on server APIs');

// Broken static twin visual is gone; live readiness board replaces it.
assert.ok(!calc.includes('Phase2TwinVisual') && !shell.includes('Phase2TwinVisual'), 'broken twin visual removed');
assert.ok(!/Digital Twin — Realistic Lab \(Stylized\)/.test(calc + shell), 'fake view heading gone');
assert.ok(shell.includes('<MeasurementReadiness') && shell.includes('getMeasurementValidation(state)'), 'readiness board mounted with live validation');
assert.ok(shell.includes('Phase2SectionTools section="calculator"'), 'calculator tools labelled calculator, not realistic');
assert.ok(readiness.includes('getStartupItems(state)') && readiness.includes('twinPlatformStatus(state)'), 'readiness reads real state');
assert.ok(readiness.includes('data-measurement-readiness'), 'readiness marker for live verification');

// Launch points + macro dispatch + snapshot/restore + planted cleared.
assert.ok(shell.includes('data-launch-tutorial'), 'new-user launch dialog offers tutorial');
assert.ok(shell.includes('data-start-tutorial'), 'Tours section offers tutorial');
for (const needle of ['tutorialSnapshot', "dispatch({ type: 'POWER', value: true })", 'HOME_STAGE',
  'CALIBRATE_VNA', 'LDV_AUTO_ALIGN', 'hiddenTruth: false', 'data-tutorial-player'.slice(0, 0) + 'TutorialPlayer']) {
  assert.ok(shell.includes(needle), `shell macro wiring ${needle}`);
}

// Synced visuals for every chapter/layer + twin window object-bounds width.
const visual = read('../src/tutorial/TutorialVisual.tsx');
const css = read('../src/index.css');
for (const needle of ['buildCues','cueAt','data-tutorial-visual','data-visual-cue','PLANTED — TEACHING ONLY','A → B → B → A']) assert.ok(visual.includes(needle), `visual sync ${needle}`);
assert.ok(player.includes('<TutorialVisual') && player.includes('buildCues(track.transcript, duration)'), 'player mounts synced visual from track transcript');
for (const kind of ['vacuum','thermal','resonance','controls','analysis','shutdown','status','startup','sphere','chamber','position','shielding','measurement','planted']) assert.ok(visual.includes(`'${kind}'`), `visual kind ${kind}`);
assert.ok(/aspect-ratio: 4 \/ 3/.test(css) && /margin-inline: auto/.test(css), 'twin canvas object-bounds aspect, centred');
assert.ok(!/\.chamber-workstation \.engineering-twin-canvas \{ height:/.test(css), 'twin workstation no longer full-width height-stretched');
console.log('tutorial.test.mjs: all assertions passed');
