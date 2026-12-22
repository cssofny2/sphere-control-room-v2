![Project S.P.H.E.R.E.](https://raw.githubusercontent.com/cssofny2/spheredesci.org/main/assets/brand/sphere-banner-navy.svg)

# S.P.H.E.R.E. Metrology Lab

A Vite + React + TypeScript package for the S.P.H.E.R.E. location-variable metrology laboratory simulator and Spatial Field Explorer.

## Twin platform concept (2026-12-19 correction)

Not a table: two identical enclosed setups (double Faraday-layered, extremely-high-vacuum, thermally stable, seismic/vibration-damped, servo-positioned anywhere programmed) taking synchronized exact-time measurements in a logical sequence, because Earth motion changes position moment to moment. Simulated/planned only — Level 0, pre-results, $0 raised, no instrument connected. Budget: the twin design is written in as the design; it is not constrained by the earlier $10k readiness / $50k staged frame ($0 raised). Re-costing happens after design freeze, and staged funding will be revised accordingly. Planned defaults (2026-12-19, simulated/not measured): A/B 0.40 m pilot (0.2 / 0.4 / 0.8 m options), 1×10⁻⁷ mbar vacuum target, electrostatic drive, piezo servo ≤1 µm repeatability target, 250 kS/s common-clock GPSDO DAQ, ABBA sequence, thermal-gradient halt (limit gated), δ unset/gated, budget re-cost after design freeze. Frozen vs qualification-gated items are listed in `docs/twin-platform-concept.md` and the protocol panel/header tooltip.

## Requirements

- Node.js 24.x (matching `.nvmrc`, `package.json`, and Vercel)
- npm

## Start the development app

```bash
npm ci
npm run dev
```

Open the local address printed by Vite, normally `http://localhost:5173`.

## Production build

```bash
npm run build
npm run preview
```

The compiled production files are written to `dist/`.

## Main files

- `src/MetrologyLabV3.tsx`: active v3 simulator, including Lab Overview and the interactive laboratory digital twin
- `src/MetrologyLab.tsx`: retained earlier simulator (not imported by the entry point)
- `src/main.tsx`: React entry point importing the v3 simulator
- `src/simulation/model.ts`: the teaching resonance model (`trueFrequency`) and the noisy S11 trace (`buildSweep`)
- `src/simulation/measurement.ts`: Lorentzian fit of a trace; resonance, Q and their uncertainties
- `src/simulation/stats.ts`: per-position repeatability statistics
- `src/protocol/positionSimulation.ts`: seeded, synthetic A/B ratio scenarios for null, thermal-artifact and hypothetical-effect training
- `src/index.css`: Tailwind (v4) import and global styles
- `vite.config.ts`: Vite configuration

## Spatial Field Explorer

Open **Spatial Field Explorer** from the simulator navigation to inspect simulated records collected during experiment runs.

## Vercel deployment

The repository's `vercel.json` selects Vite, installs the committed lockfile with `npm ci`, runs `npm run build` (including TypeScript checks), and serves `dist/`. Pull requests receive preview deployments; the `main` branch is the production source.

## v3 smoke checks

- Open the Operator Console and each navigation page, including Lab Overview.
- In 3D Chamber & Stage, exercise the digital twin's view modes, camera presets, render-quality selector, assembly visibility, and Reset view.
- Turn the main breaker on, move and home the XYZ stage, then turn the breaker off to confirm reset.
- Verify an empty Experiment Runs ledger renders without crashing.
- Check desktop and mobile layouts and confirm there are no uncaught browser errors.

## Updated simulator features

- **Living Lab Overview:** persistent telemetry and subsystem-state indicators.
- **Training & Checklist:** automated 5×5 serpentine scan with stage settling, quality gates, bounded adaptive retries, pause/resume/abort, and quality CSV/JSON exports.
- **AI Copilot:** a local, rule-based assistant, not a hosted AI model or an experimental significance test.
- **Fault Injector:** individual equipment faults plus blind troubleshooting drills.
- **Lab Notebook:** tagged notes with instrument snapshots and Markdown export. Notes survive breaker cycles but not a page reload.
- **Pump and stage simulation:** roughing/turbo lifecycle and commanded-versus-actual stage motion.
- **Learning Paths:** eight guided lessons with live objective checks, hints, graded numeric answers and a downloadable classroom report. Progress is saved in this browser. Objectives already satisfied by the lab's default settings (e.g. shielding on) count as met when the page first opens.
- **Live Timeline:** an hour of per-second telemetry (pressure, temperature, fitted resonance, stage position) with event and measurement markers, scrub-back and CSV export. It is held in memory and not saved across reloads.
- **Links, embedding and offline:** pages have hash addresses (`#/vna`); `?embed=1` gives a compact view for iframes (framing is allowed only from spheredesci.org via `public/_headers`, which Cloudflare reads; Vercel ignores that file); a service worker caches the app for offline use in production builds.
- **Bundles and import:** Experiment Runs exports a checksummed `.sphere.json` bundle and imports bundles or CSV files after validation and a preview. The re-check rebuilds each record's trace from its saved settings and compares the resonance; it verifies recorded numbers and is not a full replay of a run.
- **Saved sessions and run library:** measurements and notebook entries are autosaved in this browser (IndexedDB) and can be resumed after a reload; each run is archived in the Run library on Experiment Runs. Data never leaves the browser. If the browser blocks storage the app still works but nothing is kept after the page closes.
- **Measurement engine:** every sweep is fitted with a Lorentzian dip (`s = a + d / (1 + ((f − f₀)/γ)²)`), so f₀ and Q are measured from the trace instead of read off the lowest sample, and each carries a standard uncertainty from the fit covariance. The Experiment Runs page shows repeatability per position (mean, SD, SEM, standard uncertainty u and a 95 % expanded uncertainty U). Retries after a failed quality check count once, by their latest attempt. A fit that fails (no dip, resonance off the sweep, dip narrower than the point spacing) is recorded as failed, fails the quality gate and is excluded from the statistics. The uncertainty covers random noise only (Type A); clock, calibration and stage-position errors are not modelled. A 1001-point fit takes about 1–2 ms, so it runs on the UI thread.
- **Protocol A/B training:** the LOC-1 workspace includes a reproducible synthetic null baseline, a flagged thermal-confound challenge, a user-sized hypothetical effect, and a transcript-derived replay sequence shown without simulating claimed motion. Proposed coordinates and noise coefficients are explicitly draft assumptions; generated runs stay separate from the experiment ledger and export with synthetic provenance.

## Regression tests

```bash
npm test
```

The tests execute the simulator's actual helper functions using Vite's bundled parser. They cover high vacuum, stage settling, fault effects, adaptive retry limits, interlock resume/abort, notebook retention, and validation.

## Compact workspace

- The simulation-level selector progressively exposes workspaces from Beginner through Full Simulation. It is an educational display preference, not an access-control boundary; Full Simulation is the default.
- The enclosure page offers engineering, schematic and realistic conceptual views. Open the twin in a separate window to share the running simulator state; allow pop-ups. Closing it returns the view to the main workspace. The engineering view uses a Three.js model with a classic SVG fallback; neither is a dimensionally validated CAD model. Platform focus samples sightlines to the A/B rail and fades intersecting meshes, and is not an exact collision or safety analysis.
- Insights can compare current and saved runs in a locally generated descriptive report. Current-session telemetry is not attributed to historical runs. The report is rule-based, not an AI model or a significance test.
- The proposed hardware replay interface and its safety prerequisites are documented in [the API draft](docs/hardware-output-api-draft.md); no hardware-output driver is implemented.
- The header and essential status strip remain visible while only the instrument workspace scrolls.
- The operations journal starts collapsed. Open it from the header; drag its left edge on laptops/desktops or its top edge on tablets to resize it. A focused resize handle supports arrow keys, Home/End, and double-click reset.
- Journal filters and dimensions survive collapse/expand and instrument focus mode within the current session.
- **Focus** hides navigation and the journal without resetting instruments. Press **F** to toggle focus or **Escape** to restore the workspace.
- **Fullscreen** uses the browser fullscreen API. If fullscreen is unavailable in an embedded preview, the app falls back to instrument focus.
- On tablets, navigation opens as a drawer rather than pushing the instrument below a fixed panel. The workspace picker also provides direct navigation.
- Startup Wizard, operating mode, simulation speed, reference material, detailed telemetry, and visual-effect settings are available in **Workspace tools**.

## CR-101: Validated plans and typed contracts

- `src/domain/run.ts` defines branded run/plan/point/event IDs, model/schema versions, units, the run contract, and copied capture settings.
- `src/domain/acquisition.ts` separates planned acquisition slots from actual capture attempts, including run/point links, repeat index, attempt index, simulation time, and actual coordinates.
- `src/simulation/plan.ts` validates before allocating point arrays. Defaults are ±35 mm travel, 1–100 repeats, and at most 1,000 planned acquisitions (including repeats but excluding adaptive retry attempts).
- Axis plans reject non-finite values, zero/negative steps, reversed ranges, invalid axes/seeds/repeats, and excessive counts. Non-divisible ranges omit the upper endpoint and show that policy in the preview.
- Fisher-Yates randomization uses the supplied seed. Ordered coordinates and execution order are shown separately; identities remain unique between runs.
- The Experiment Runs custom plan now hands its validated acquisitions to the existing scan sequencer instead of scheduling a nested timer queue. A 5×5 training scan retains its one-acquisition-per-position behavior.
- Accepted plans are locked while active. Duplicate starts, wrong-run records, and repeated capture IDs are rejected at the reducer boundary.
- JSON session exports include the run and acquisition contracts. The run's initial settings are copied separately from each acquisition's actual capture settings.
- A strict TypeScript build checks the domain modules and negative type fixtures without claiming that the whole legacy UI has been migrated to strict types.

CR-101 does not deliver the dedicated CR-102 runner, its complete cancellation/fresh-state audit, autosave, archival retention, validated import, computed uncertainty, per-position statistical summaries, or complete deterministic execution replay. The ledger now holds up to 50,000 records. The fixed uncertainty and repeat-summary placeholders were replaced by the measurement engine above; see "Measurement engine".

## Notes

- Simulator output is illustrative and is not experimental evidence.
- Data exports are generated locally in the browser.
- The tutorial-video panel requires internet access to load embedded videos.

## Scientific Citation & Open Science Registry

- **Live 3D Simulator:** https://sphere-control-room-v2.vercel.app/#/dashboard (custom domain: https://lab.spheredesci.org)
- **SPHEREVL Documentation & Overview:** https://spheredesci.org/vl/
- **Protocol LOC-1 Whitepaper:** https://spheredesci.org/whitepaper/
- **Zenodo Community Archive:** https://zenodo.org/communities/spheredesci/
- **Principal Architect:** Michael P. Goodman (SPHERE Research, LLC) — ORCID: [0009-0008-3796-5857](https://orcid.org/0009-0008-3796-5857)

Citation metadata is provided in [`CITATION.cff`](CITATION.cff) and `.zenodo.json`.

## License

MIT. See [LICENSE](LICENSE). Security reports: see [SECURITY.md](SECURITY.md). Contributions: see [CONTRIBUTING.md](CONTRIBUTING.md).
