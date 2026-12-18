// Deploy guards — regression test for the 2026-12-17 Vercel preview failure
// (deployment Fgk6zufsLo2C7xRAsMMQmoBbHA66, commit 928e401).
//
// Root cause: scripts/changelog.test.mjs unconditionally read
// .github/workflows/update-history.yml. That file existed only in a local
// working tree — the GitHub App that pushes for this repo has no `workflows`
// permission, so it never reached GitHub. Local tests passed, the Vercel
// build (npm test && npm run build) crashed with ENOENT.
//
// Prevention enforced here, in every CI and Vercel run:
//  1. Every literal relative path a script reads must exist in the checkout.
//     A file that only exists locally (untracked / unpushable) fails this
//     test in PR CI with a named, actionable message instead of crashing a
//     deployment build with a bare ENOENT.
//  2. Any script referencing a .github/workflows/ path must guard the read
//     with existsSync — workflow files may legitimately be absent when the
//     pushing identity lacks workflows permission.
//  3. The staged workflow copy in docs/pending-workflows/ (pushable without
//     workflows permission) stays present and complete, so installing it is
//     a one-file move and its contents are always test-covered.
//  4. vercel.json keeps the build contract: history regeneration first
//     (--union, never fails the deploy), then tests, then the build.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptsDir, '..');
const self = path.basename(fileURLToPath(import.meta.url));

// 1 + 2: scan every script for literal file reads.
const readLiteral = /(?:\bread|\breadFileSync|\bloadTypeScript)\s*\(\s*(?:new URL\(\s*)?['"](\.\.?\/[^'"]+)['"]/g;
const missing = [];
const unguardedWorkflowReads = [];
let scanned = 0;
let checkedReads = 0;

for (const name of fs.readdirSync(scriptsDir)) {
  if (!name.endsWith('.mjs') || name === self) continue;
  const source = fs.readFileSync(path.join(scriptsDir, name), 'utf8');
  scanned += 1;

  for (const match of source.matchAll(readLiteral)) {
    const rel = match[1];
    if (rel.includes('${')) continue;
    checkedReads += 1;
    const resolved = path.resolve(scriptsDir, rel);
    if (!fs.existsSync(resolved)) {
      missing.push(`${name} reads ${rel} (missing: ${path.relative(repoRoot, resolved)})`);
    }
  }

  if (source.includes('.github/workflows/') && !source.includes('existsSync')) {
    unguardedWorkflowReads.push(name);
  }
}

assert.ok(scanned >= 20, `expected to scan the script suite, scanned ${scanned}`);
assert.ok(checkedReads >= 25, `expected many literal reads to check, checked ${checkedReads}`);
assert.deepEqual(
  missing,
  [],
  'scripts read files that are not in the repository checkout — commit them, ' +
    'stage them under docs/pending-workflows/, or guard the read with existsSync:\n' +
    missing.join('\n'),
);
assert.deepEqual(
  unguardedWorkflowReads,
  [],
  'scripts referencing .github/workflows/ must guard reads with existsSync ' +
    '(the pushing GitHub App has no workflows permission): ' +
    unguardedWorkflowReads.join(', '),
);

// 3: staged workflow copy is present and complete.
const stagedPath = path.join(repoRoot, 'docs/pending-workflows/update-history.yml');
assert.ok(
  fs.existsSync(stagedPath),
  'docs/pending-workflows/update-history.yml must stay staged until the workflow is installed',
);
const staged = fs.readFileSync(stagedPath, 'utf8');
for (const needle of [
  'fetch-depth: 0',
  'contents: write',
  'paths-ignore',
  '[skip history]',
  'HISTORY_REQUIRE_PRS',
  'scripts/build-history.mjs',
]) {
  assert.ok(staged.includes(needle), `staged update-history.yml includes ${needle}`);
}
assert.ok(
  !staged.includes('[skip ci]') || staged.includes('does NOT say [skip ci]'),
  'staged workflow must not skip CI — Vercel would skip deploying updated history',
);

// 4: Vercel build contract.
const vercel = JSON.parse(fs.readFileSync(path.join(repoRoot, 'vercel.json'), 'utf8'));
assert.equal(
  vercel.buildCommand,
  'node scripts/build-history.mjs --union && npm test && npm run build',
  'vercel.json buildCommand regenerates history, runs tests, then builds',
);
assert.equal(vercel.installCommand, 'npm ci', 'vercel.json installs locked dependencies');

console.log(
  `PASS deploy guards: ${checkedReads} literal reads across ${scanned} scripts all resolve in-checkout, ` +
    'workflow reads are existsSync-guarded, staged workflow complete, Vercel build contract intact',
);
