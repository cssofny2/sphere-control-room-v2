# AGENTS.md

Canonical agent instructions for this repository (Antigravity/Gemini, Copilot,
Claude Code, Codex, Cursor and similar). `GEMINI.md`, `CLAUDE.md`,
`.github/copilot-instructions.md`, `.github/instructions/`,
`.github/prompts/` and `.github/agents/` are pointers to this file — if they
ever disagree with it, this file wins and the pointer is the bug. Humans: see
[README.md](README.md) for the project overview. GitHub owner is `cssofny2`
only; never use any other GitHub username for Mike or this project.

## What this repository is

SPHEREVL / the S.P.H.E.R.E. Control Room: an interactive metrology laboratory
**simulator** (React + TypeScript + Vite, Three.js), served at
https://lab.spheredesci.org. It is a Level 0 synthetic educational
simulation, **not** measurements and not scientific validation of any
hypothesis. Keep that notice, and the truth pill
(`LEVEL 0 · SYNTHETIC · PRE-RESULTS`), wherever the lab is described, in UI
copy, docs and metadata. Never remove or soften the truth pill.

## Owner gates (Mike, 2026-12-20) — non-negotiable

- **SPHERE Research, LLC** is always the full legal name of the organization.
  The project is pre-results: $0 raised, no physical measurements, no lab
  built, apparatus planned, not built. Never invent results, partners,
  testimonials, funding or statistics. Simulated values must never be
  presented as measured data; simulation and imported measurements stay
  visibly distinct, and hardware output stays disabled unless Mike
  explicitly changes that.
- Whitepaper identity: v2.3.1, DOI 10.5281/zenodo.25469288. Cite that
  version/DOI only; do not revive superseded whitepaper versions as current.
- Frozen confirmatory geometry (2026-12-19): 4 in / 101.6 mm OD thin hollow
  copper sphere, 1.5875 mm (1/16 in) wall, breathing mode estimated
  ~20-21 kHz; exact frequency open pending modal survey. Twin identical
  planned controlled platforms (seismic/vibration damping, double-Faraday
  extremely-high-vacuum chambers, precise servo positioning, synchronized
  measurements) — planned, not built. Do not revive the dropped >230 kHz
  criterion or 9.2 mm shell as current design; label any such values
  historical if they must be mentioned.
- No Bashar, channeling, teleportation, token or DAO references in public
  copy.
- Mike's canonical title, identical everywhere: "Fractional CTO & AI Systems
  Architect". Public business phone: 585-748-0966, and only that number.
  Never publish his private cell number. Fields Of Green: website-creator
  credit only, no ownership or affiliation claims.
- **No spend, purchases, outreach, message sends, filings or publication**
  beyond the approved branch → PR → verify → merge flow, without Mike's
  approval for that specific action. Paid runs only under a cap Mike sets for
  that job; state cap and projected cost before, actual cost after.
- Style: brisk, direct, fact-based. Short sentences. Label speculation and
  simulation as what they are.

## Golden rules

1. **Never commit directly to `main`.** Branch, open a PR, verify, then merge.
   Merging deploys; treat it as the publication gate.
2. **No secrets.** No tokens, keys or personal data in files, commits or PR
   descriptions. `.env*` stays gitignored (except `.env.example`
   placeholders).
3. Do not edit `.github/workflows/` or repository settings unless the task
   explicitly assigns that scope.
4. Keep `CHANGELOG.md` in its Keep-a-Changelog style
   (`## [x.y.z] - YYYY-MM-DD`, `### Added/Changed/Fixed`, `- bullets`): the
   michaelpgoodman.com Virtual Lab page renders it live from this repo.
5. Generated files (knowledge/conversation docs built by `scripts/`) are
   rebuilt with their generator, not hand-edited; their `--check` modes are
   part of `npm test` and must pass.

## SEO / public-surface rules

- No scaled/thin programmatic content; no `FAQPage` schema.
- Canonical URL, sitemap, `public/llms.txt`, title/description and JSON-LD
  must agree wherever the lab exposes them (`index.html`, `public/`,
  `site.info.json`, SEO scripts/tests). `site.info.json` is the identity
  source; its description must match `index.html`.

## Checking your work

Node 24 (`.nvmrc`). From the repository root:

```sh
npm ci
npm test
npm run build
```

Verify build/tests **and the live rendered result** before claiming done:
after merge, confirm https://lab.spheredesci.org returns 200 and the change
is actually rendered (mobile ~390 px and desktop ~1440 px for visual
changes). Built is not proven. Report pre-existing test failures as
pre-existing, with evidence, instead of hiding or "fixing" them silently.
State what you verified and what you could not.

## Pull requests

- Short, descriptive, imperative commit messages.
- PR body: what changed, why, tests/build actually run with results, live
  verification after merge, and anything left undone. Never claim a check
  passed unless it was executed successfully.
