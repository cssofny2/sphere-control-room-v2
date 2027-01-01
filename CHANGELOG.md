# Changelog

Versions follow semantic versioning. The version lives in `package.json`, is shown in the top-left corner of the app next to the S.P.H.E.R.E. logo, and is published directly inside the app's **Version & Changes** section (`#/changelog`).

## [Unreleased]

### Added

- **2026-12-31** — Classic desktop menu bar at the very top of the simulator (File · Edit · Run · Control · Window · Help), in the style of a Windows program: click to open, hover to switch while a menu is open, Alt+underlined-letter accelerators, arrow-key navigation, Esc to close. Every entry is a second path to a feature that already exists — File reaches the Exports panel and the direct CSV/JSON downloads, bundle import and the Insights printable report; Edit carries the operator profile, workspace depth and the layout/effects toggles; Run drives the main breaker, the Mission Control power-on sequence, run start/stop, the VNA sweep, scan pause/resume/abort, stage homing and clearing simulated faults; Control sets the operating mode and simulation speed and opens the Startup Wizard and command palette; Window switches between all workspace pages and toggles the journal, detailed telemetry, instrument focus, fullscreen and the navigation panel; Help opens the overview, guided tutorial and tours, the Lab Assistant, glossary, procedure manual, tutorial videos, keyboard shortcuts, the disclosure & readiness check and this changelog. The on-screen controls are unchanged. The power-on sequence driver is now owned by the lab shell and shared by Mission Control and the menu bar, so Run ▸ Power On runs the identical bring-up from any page. Still a Level 0 synthetic pre-results simulator; the simulation-only disclosures are unchanged.
- **2026-12-31** — Mission Control (`#/mission`), the new first page for fresh visitors: every simulated instrument on one page as live tiles (twin chambers, VNA sweep, LDV, oscilloscope, reference clock, positioning stage, spatial field, measurement run, disclosure), each tile reading the same live simulator state as its full workspace and opening that workspace on click. One large Power On button runs a visible ten-step self-check (facility power, fault check, clock warm-up and lock, roughing and turbo pump-down, thermal stabilization, VNA calibration, scope self-test, LDV laser, stage homing) driven entirely by real simulator state at 60× simulated time; when every system reads 100% it starts the lab's own one-click measurement macro automatically. Available at every workspace depth; the simplified mobile view links to it. Simulation-only disclosure and the LEVEL 0 · SYNTHETIC · PRE-RESULTS truth pill are shown on the page throughout, and all run data remains SYNTHETIC.

### Fixed

- **2026-12-31** — Left navigation cut off at the bottom on shorter screens: the Simulation Controls card kept its full content height and squeezed the page list to 0 px, leaving the lower navigation entries unreachable. The controls card and the page list now share one scrolling column under the pinned nav header, with compact spacing on short viewports, so every entry is reachable at any height. Plain nav rows also shrank to their text width and wrapped side by side (only locked rows were full-width); all rows are now full-width flex rows like the locked ones.

### Changed

- **2026-12-31** — Fresh visitors now land on Mission Control instead of Start Here & Overview (returning visitors with a saved workspace depth still land on the Operator Console). Start Here & Overview is unchanged and remains in the navigation.
- **2026-12-31** — SPHERE contact phone in the lab's structured data (`index.html` JSON-LD) and `public/llms.txt` updated from 585-748-0966 to 585-888-0010, the SPHERE Research, LLC line.

### Changed

- **2026-12-26** — Virtual Lab navigation/UI Option B (quick wins + medium from the Claude/Grok/Antigravity audit synthesis, preview approved by Mike): plain-English page renames with acronym sublabels (Frequency Sweep (VNA), Surface Vibration (LDV), Reference Clock, Start Here & Overview, Operator Console, Simulated Twin Chambers (3D), Lab Assistant), five task groups in navigation, one Simulation Controls card (mode + speed once) with Workspace depth pill, command palette aliases/fuzzy/groups/recents/glossary (e.g. "laser" finds Surface Vibration (LDV)), locked pages visible with switch prompt, Exports index, Glossary/Procedure/Videos/Shortcuts promoted to header, larger type and 44 px targets, fresh visitors land on Start Here at Beginner with no launch modal, Lab Assistant drawer (Assistant/Glossary/Procedure/Videos, `#/copilot` preserved), Simulation Runs / Simulation Readiness Check renames, and summary rows on instrument pages. Simulation-only disclosure wording and all 22 hash routes unchanged; still a Level 0 synthetic pre-results simulator, no apparatus or measurements.

- Lab logo now uses Mike's transparent twin-cube artwork enlarged: header 44→110 px tall (38→84 px small screens; requested 330% of original = 145 px capped at max fitting 110 px to avoid header consuming the workspace), Lab Overview title 34→88 px, footer 18→46 px; favicon and brand mark updated, transparency preserved, navy plate removed.

### Added

- **2026-12-24** — Installable Virtual Lab (PWA): manifest renamed SPHERE Virtual Lab with local 192/512 PNG + maskable icons and local apple-touch icon, service-worker cache v3 precaches icons (network-first pages, cache-first hashed assets, /api untouched), and an Install Virtual Lab button (native install prompt where available, iOS Share → Add to Home Screen instructions otherwise, hidden once installed). Simulation-only disclosure and validation workspace unchanged.
- Official twin-cube logo sweep finished: apple-touch icon, manifest icons and JSON-LD logo now use the official 2026-12-22 mark (hosted on spheredesci.org); legacy orbit-sphere `apple-touch-icon.png` and `og-image.png` removed; Dr. Wire's coat patch and ID badge now carry the transparent twin-cube mark; footer (desktop + mobile) and Lab Overview title show the mark. No login or loading logo surface exists in the lab.

- Lab header logo fixed: official transparent twin-cube mark at 44 px on a high-contrast navy plate with cyan edge/glow (38 px on small screens), replacing the small 28 px favicon rendering that blended into the dark header.

- Lab Overview simulated lab window: a device-level overlay synced to each Start Here step — power distribution, reference clock, VNA, DAQ/scope, sealed twin platforms with ABBA rail swap, stage/servo, LDV beam, roughing/turbo pumps, acquisition monitor and quality/export gate — with animated signal paths, before/after state, synthetic readouts, click-a-device inspection, reduced-motion support and mobile stacking. Simulation only; no physical lab or instrument is connected.

- Simplified mobile view (<768 px): workstation notice, plain-English summary, twin-platform status, run/pause + scenario, simplified frequency/Δ ppb readout; full simulator on demand. Desktop unchanged.
- Lab Overview guided “Start here” workflow: seven live-checked steps (power on, configure twin spheres, pump down & stabilize, calibrate, ABBA sequence, monitor quality, analyze/export/review) with progress ring, twin-platform diagram, simulation-only truth notice, and actions wired to the real simulator controls. Existing lab map, inspector, readiness, alarms and help index retained below.

## [2.7.0] - 2026-12-24

### Added
- **2026-12-24** — Disclosure & Validation workspace (`#/validation`) at every simulation level: persistent simulation-only disclosure, no physical apparatus built, no experimental measurements, synthetic readouts from stated assumptions, education/design rehearsal/analysis testing only, not evidence for or against the hypothesis, pre-results, $0 raised, version/date, and authorship conceived/directed by Mike Goodman and built with artificial intelligence (AI) assistance and human review.
- **2026-12-24** — Assumptions ledger inventoried from simulator code with item, value, unit, measured/calculated/assumed/demo-invented status, source, uncertainty, and limitation; unknown sources remain unknown and no row claims an apparatus measurement.
- **2026-12-24** — Deterministic injection-and-recovery tool including zero planted effect, coded A-B-B-A observations, blinded locked analysis, recovered estimate, standard and expanded uncertainty, interval, error, and pass/fail.
- **2026-12-24** — Confound and sensitivity gate for temperature, mount, vibration, magnetism, drive heating, handling, and clock error, with combined noise floor, variance shares, minimum detectable effect, and explicit non-detectable range.
- **2026-12-24** — Automated validation tests cover disclosure wording, ledger completeness, deterministic generation, zero/positive/negative recovery, linear-drift cancellation, sensitivity arithmetic, routing, mobile disclosure, and synthetic image labels.
- **2026-12-24** — Synthetic-simulation watermark strengthened inside exported chart images and oscilloscope PNG (Portable Network Graphics) screenshots; mobile view carries the full simulation-only disclosure.

## [2.6.3] - 2026-12-20

- **2026-12-20** — Whitepaper identity updated to v2.3.1 (DOI 10.5281/zenodo.25469288) in exports, UI, citation metadata and Dr. Wire knowledge; export schema is now SPHERE-WP-v2.3.1-export.
- **2026-12-20** — Legacy normalized_contrast_ppb denominator named LEGACY_REFERENCE_HZ (the ~21 kHz planning estimate, modal survey pending); the LOC-1A confirmatory estimand remains log-ppb and the legacy schema stays provisional.
- **2026-12-20** — Thermal teaching coefficient set to -4.2 Hz/°C, the LOC-1A planning value -2.0e-4/K at the ~21 kHz estimate; curriculum thermal answers updated to match.
- **2026-12-20** — Protocol alpha defaults set to 0.05 (LOC-1A alpha_NHST = alpha_TOST = 0.05) in the lab state and strict-mode enable.
- **2026-12-20** — Twin 3D A/B separation qualified: mounts shown 0.400 m apart as the pilot center, with confirmatory separation qualification-gated across the 0.2/0.4/0.8 m pilot.
- **2026-12-20** — Synthetic simulator, pre-results, planned not built, $0 raised; no experimental evidence.

## [2.6.2] - 2026-12-20

- **2026-12-20** — Validation now fails on facility power off, door/vent open, VNA/RF off, LDV shutter/return/misalign, scope stopped/booting, clock cable fault/holdover/distribution amp, and active EMI/backlash faults — VALID is impossible in a dark or faulted lab.
- **2026-12-20** — Records with a failed Lorentzian fit are no longer stored as valid.
- **2026-12-20** — Equipment list gates every instrument on facility power; open door no longer reads as active equipment.
- **2026-12-20** — Readiness rules name each blocker in plain language.
- **2026-12-20** — Synthetic simulator, pre-results, planned not built.

## [2.6.1] - 2026-12-20

### Fixed
- **2026-12-20** — B1 header overflow: twin-status chips collapse below 1600px, truth pill truncates/hides, nav labels wrap instead of clipping.
- **2026-12-20** — B2 twin 3D: dark scene background, environment lighting for metals, auto-framed iso/stage cameras, two enclosed platforms with damped bases.
- **2026-12-20** — B3 gating: sweep/run disabled until validation passes with blocker reasons; fault-clear acknowledges linked alarms; Start-fresh scope labelled.
- **2026-12-20** — B4 routing/search: invalid hash redirects to Overview with notice; command palette lists all 21 workspaces, Esc closes, arrows/Enter select.
- **2026-12-20** — B5 data plausibility: thermal settling rate and drift labels corrected; analytics warns on >1 kHz mean differences; sweep-time label honest about acceleration.
- **2026-12-20** — B6/B7 identity/contrast: oscilloscope brand unified to Teledyne LeCroy; clock/LDV off-state displays blanked; Problems-only dimming keeps text readable, muted text raised. Synthetic simulator, pre-results, planned not built.

## [2.6.0] - 2026-12-20

### Changed
- **2026-12-20** — Aligned virtual lab to Whitepaper v2.3 (DOI 10.5281/zenodo.25469062) and staged LOC-1A: twin sealed platforms, whole-platform rail swap, 0.2/0.4/0.8 m pilot, 1e-7 mbar-class vacuum, ABBA log-ppb estimator, -2e-4/K thermal planning coefficient, $105k-$123k floor excluding quote-only. OSF project 5b6mj / preregistration pd3st public visibility unverified; LOC-1A not yet filed. Synthetic, pre-results, planned not built.
- **2026-12-20** — Whitepaper identity updated to v2.3 DOI 10.5281/zenodo.25469062 in UI, exports, citation and Dr. Wire knowledge.
- **2026-12-20** — OSF wording corrected: project 5b6mj, preregistration pd3st public visibility unverified, LOC-1A staged not filed.
- **2026-12-20** — Position simulation now uses ABBA sequence and log-ppb estimand lambda = 1e9 ln(rB/rA).
- **2026-12-20** — Thermal planning coefficient unified to -2e-4/K (~-4.2 Hz/K at 21 kHz).
- **2026-12-20** — Budget framing updated to $105k-$123k floor excluding quote-only; twin sealed rail-swap labels replace atmospheric/table legacy.

## [2.5.1] - 2026-12-20

### Changed
- **2026-12-20** — Twin enclosure/lab window is sized to the objects viewed (~4:3 object bounds, centred) instead of stretching full page width, in normal, focus and fullscreen views; mobile stays full width.
- **2026-12-20** — Tutorial audio matched with visuals for everything: sentence-level visual cues synced to Talia narration in both plain and scientific layers.
- **2026-12-20** — Synced diagram highlights twin chambers/spheres, startup checklist, vacuum, thermal, positioning, shielding, resonance peak, measurement traces, controls/ABBA, null/uncertainty, shutdown, status, and the planted-effect label as narration reaches each topic.
- **2026-12-20** — Scrubbing, playback speed and More-detail update the visual to the matching cue; cue buttons seek audio and visual together.
- **2026-12-20** — Captions now use the same sentence cue timing as the visuals, so caption, audio and diagram agree.

## [2.5.0] - 2026-12-20

### Added
- **2026-12-20** — Guided macro tutorial: 12 chapters narrated by Talia in plain English with a scientific-detail toggle that preserves chapter and position, segmented timeline scrub, chapter back/forward, ±10 s seek, playback speed, captions and click-to-seek transcript, keyboard controls and reduced-motion support. Macro actions dispatch the simulator's existing controls per chapter (power/clock/scope, door, roughing, thermostat, stage home/shielding, VNA calibration, LDV align, labelled planted teaching effect, shutdown steps) with pre-tutorial snapshot restored and planted/blind flags cleared on exit. Launch from the new-user dialog, Chamber → Tours, and the readiness board. Synthetic simulator, pre-results, planned twin platforms not built; sham/ABBA execution remains planned/checklist, not staged.
- **2026-12-20** — Live Measurement Readiness board at the top of Calculator & analysis: startup checklist with plain-English "why it matters", measurement-validation blockers, and twin-platform status, all reading real simulator state, plus parts in plain English linking to Schematic/Realistic lab/Twin workstation.
- **2026-12-20** — Virtual-lab redesign preview: chamber split into Twin workstation / Realistic lab / Schematic / Controls & status / Calculator & analysis / Tours sections (only the active workspace loads); engineering twin and realistic lab fill the viewport in focus/fullscreen; realistic lab starts with sound on (remembered preference, one-click "Start with sound" when the browser blocks autoplay); Dr. Wire procedural realism pass (face, hair, hands, coat, gaze); automatic guided tours with audio + captions — 30-second demo, brief and detailed plain-English tours, and a scientific start-to-finish tour — offered to new users at launch, with pause/skip/exit/resume and simulator state restored afterwards. Synthetic simulator, pre-results, planned apparatus not built.

### Changed
- **2026-12-20** — Calculator & analysis tools are labelled for the calculator context instead of "realistic".

### Fixed
- **2026-12-20** — Removed the broken stylized digital-twin front/top/detail/isometric views: they were one static drawing CSS-transformed into fake views (squashed top, off-canvas detail zoom, skewed isometric), disconnected from lab state and showing obsolete single-bench apparatus. Replaced by the live Measurement Readiness board above.
- **2026-12-20** — Phase 2 engineering calculator defaults now match the frozen geometry: 101.6 mm OD (50.8 mm radius), 1.5875 mm wall thin hollow copper shell, ~21 kHz estimate (modal survey pending), replacing the 50 mm steel-like solid-sphere defaults.

- **2026-12-19** — Planned simulator defaults (Mike-approved; simulated/planned only, not measured; pre-results, $0 raised, no instrument): A/B 0.40 m pilot default with 0.2 / 0.4 / 0.8 m options, 1×10⁻⁷ mbar vacuum target (pump-down floor and twin status threshold updated), electrostatic drive, piezo servo ≤1 µm repeatability target, 250 kS/s common-clock GPSDO DAQ default, ABBA sequence, thermal-gradient halt with limit gated, SESOI δ unset/gated (teaching-chart δ relabelled hypothetical), budget re-cost after design freeze. Frozen vs qualification-gated items added to docs, protocol panel and header tooltip. Draft only until reviewed.

- **2026-12-19** — Twin controlled measurement platform correction: not a table. Simulator copy, header status indicators and chamber visual now describe two identical enclosed setups — double Faraday-layered, extremely-high-vacuum, thermally stable, seismic/vibration-damped, precise servo positioning anywhere programmed — taking synchronized exact-time measurements in a logical sequence (Earth-motion rationale). All indicators labelled simulated/planned; Level 0, pre-results, $0 raised, no instrument connected. Budget: the twin design is written in as the design; it is not constrained by the earlier $10k readiness / $50k staged frame ($0 raised). Re-costing happens after design freeze, and staged funding will be revised accordingly. See `docs/twin-platform-concept.md`. Draft only until reviewed.

- **2026-12-19** — Geometry freeze: simulator defaults, labels and UI text updated to the frozen thin hollow copper sphere — 4 in (101.6 mm) OD, 1.5875 mm (1/16 in) wall, expected breathing mode ~21 kHz estimate (modal survey pending), replacing the 9.2 mm / >230 kHz and 150 mm presets. Planted synthetic demo effects rescaled in proportion to f0 and remain labelled synthetic; Level 0 synthetic/educational, pre-results, no-real-instrument-connected labelling made prominent in the header. Draft only until reviewed.

- **2026-12-17** — Added the complete chronological history to **Version & Changes** (`#/changelog`): every recorded commit, merge, pull request and curated changelog entry, newest first, each dated, typed and linked to the live lab page it concerns or to its pull request/commit source. It regenerates automatically after every push to `main` (`scripts/build-history.mjs` plus the update-history workflow), so new changes appear without a manual edit.

## [2.4.1] - 2026-12-14

- **2026-12-14** — Fix LDV scanner collapse: Phase 2 tools below the scanner squeezed the zero-scroll LDV workstation (`flex: 1 1 0%`, `min-height: 0`, workspace `overflow: hidden`) to ~0 height, hiding all scanner features and visualizations.
- **2026-12-14** — LDV scanner restored at fixed workstation height (`clamp(640px, 100dvh - 190px, 980px)`) with all controls, scan visualizations, macros and exports; Phase 2 LDV tools remain below it as an addition, not a replacement.
- **2026-12-14** — Workspace now scrolls on the LDV page instead of trapping content with `overflow: hidden`.
- **2026-12-14** — Regression test `scripts/ldv-layout.test.mjs` guards the scanner layout and Phase 2 section wiring (LDV, Chamber/Realistic, Runs, Protocol, Overdrive).
- **2026-12-14** — Service-worker cache bumped to `sphere-lab-v2` so stale clients pick up the fix; PWA cache test updated.

## [2.4.0] - 2026-12-14

- **2026-12-14** — Phase 2 lab upgrade (SPHERE Research, LLC, simulator/readiness only, no RunPod): Phase 2 section tools on LDV, Protocol, Overdrive, Experiment Runs and Chamber/Realistic Lab — presets and sessions in localStorage, annotations, checklists, uncertainty and drift/noise calculators, A/B compare, parameter sweeps, CSV/JSON/Markdown export, replay timer, keyboard shortcuts, plus section-specific LDV calibration, seeded blind/randomised protocol order and sample-size planner, overdrive power/ramp estimator, run-log statistics with outlier flags, and seeded Monte-Carlo with sensitivity tornado. All labelled simulator/assumptions only; no SPHERE results.
- **2026-12-14** — Engineering model panel: parameter sweep, sensitivity ranking, uncertainty budget (RSS k=1/k=2), scenario A/B compare, presets, validation warnings, unit converter, CSV/JSON export, assumption register and Markdown report — every coefficient labelled an assumption. Stylized digital-twin/realistic-lab SVG visual (explicitly not photorealistic) with camera views, labels toggle and working instrument hotspots.
- **2026-12-14** — Performance/UI/deep-link polish: Phase 2 panels lazy-loaded, 50 ms tick paused in hidden tabs, initial page from hash before first paint, Back/Forward page history, per-page document title, nav aria-current, sized loading fallbacks, and immutable caching headers for hashed assets on Vercel. Canonical lab.spheredesci.org deep links still require attaching the domain to the Vercel project and removing the Cloudflare redirect rule (hash fragments never reach a server).

- **2026-12-14** — LDV calibration calculator, seeded blind/randomised protocol order with sample-size planner, overdrive power and ramp estimator, run-log statistics with outlier flags, and seeded Monte-Carlo with sensitivity tornado in the Phase 2 section tools.
- **2026-12-14** — Digital-twin/realistic-lab stylized SVG visual with camera views, labels toggle and working instrument hotspots; explicitly not photorealistic and not measurement data.
- **2026-12-14** — Nav aria-current, per-page document titles, sized loading fallbacks and Back/Forward page history for hash deep links.

## [2.3.0] - 2026-12-14

- **2026-12-14** — Phase 1 lab upgrade (SPHERE Research, LLC): restored legacy training chamber controls (roughing/turbo/vent with turbo interlock, Faraday cage, vibration isolation, stage clamp and XYZ sliders with move/home) alongside pump-lifecycle and stage-motion panels; LOC-1 remains the atmospheric static A/B rail model.
- **2026-12-14** — Fixed Spacebar power bypass: opening the main breaker by keyboard now requires the same confirmation as the breaker button, so records cannot be wiped by an accidental keypress.
- **2026-12-14** — Challenge Mode now has start/restart/reset with a solved latch and per-challenge fault setup; the 60 Hz EMI challenge is no longer pre-solved and Blind Repeat Validation now requires at least 5 plan points plus randomized order and blind ground truth.
- **2026-12-14** — VNA sweep points, source power (wired into the simulated noise model) and trace averaging controls, a fireable external TTL trigger, guarded commit-on-blur numeric inputs with NaN/clamp protection, and calibration invalidation only on a real frequency change.
- **2026-12-14** — Clock distribution-amplifier and simulated cable-fault toggles wired into reference status and the noise model, instrument presets in localStorage (VNA, scope, clock, chamber/stage), route-change heading focus, label-readability and stylized material CSS, digital-twin part labels and parts-list CSV export, and production sourcemaps disabled.

## [2.2.0] - 2026-11-24

- **2026-11-24** — Added a dedicated **Version & Changes** section (`#/changelog`) and an Operator Dashboard summary card that display the site version number, build metadata, and a chronological list of site updates (sortable newest-first or oldest-first, filterable by release or keyword, and accessible from the sidebar, top-left version badge, Workspace tools, footer, and `g` then `u` shortcut).
- **2026-11-24** — Updated simulator live links and added clean workspace redirects in `vercel.json` so direct paths such as `/vna`, `/protocol`, `/settings`, and `/changelog` resolve to their hash workspace routes.
- **2026-11-23** — Security and sanitization hardening: require access token authentication for technician email operations; eliminate spoofable client session identifiers from rate-limit keys; add pre-request spend reservation to prevent concurrent spend-cap bypass; prevent duplicate email sends through reply claiming; neutralize formula injection in LOC-1 CSV exports; and implement robust HTML tag stripping that handles nested tags safely while preserving clean search text.
- **2026-11-22** — Maintenance dependency update: bumped minor and patch versions across 8 workspace packages.
- **2026-11-10** — Added an isolated A/B resonance training module to the LOC-1 workspace: deterministic synthetic null, thermal-artifact and hypothetical-injection scenarios, draft center coordinates, quality flags, displayed observations and a synthetic JSON export. Historical replay is represented as a sourced claim sequence only; no sphere motion or physical effect is simulated.
- **2026-11-10** — Added a five-tier simulator launcher and saved difficulty preference, high-contrast dropdown styling, reduced decorative motion and a denser glass-style workspace. The engineering twin now has a Three.js renderer, a light background, a dedicated A/B-platform focus with raycast obstruction fading, plus the classic SVG fallback. A separate window can host the live twin. Insights can compare saved/current runs in a descriptive, local report. The hardware replay API is design-only; no physical output control is implemented.
- **2026-11-10** — Added the provisional **LOC-1 Protocol** workspace (`#/protocol`) documenting the static 0.400 m A/B positioning rail, protocol JSON export, and manifest generation.
- **2026-11-09** — Added a one-click **Copilot lab macro** that validates safety interlocks, prepares instruments, runs an LDV modal scan and five-position acquisition, retains prior records, and logs completed results to the Lab Notebook.
- **2026-11-09** — The colour-vision-safe palette now also recolours the alert glyphs and the live operation window (Okabe-Ito blue, orange, vermillion and yellow), the Lab Overview follows the chosen display units, and the Insights and Display & Units pages load on demand.
- **2026-11-07** — Display units now also apply to the header status bar, the chamber and calibration panels and the 3D chamber labels (the simulator's own messages and saved notes stay in Torr and °C). Added a regression test that concurrent sends of one mail reply produce a single email.
- **2026-11-07** — Ten additions. **Insights** page (Research): (1) Allan deviation with a noise-type reading, (2) drift trend and verdict, (3) robust outlier screen of repeats, (4) per-position uncertainty budget with pooled repeatability and a drift term, (5) conformity to a target ± tolerance using the whole expanded interval (pass, fail or indeterminate), (6) journal search and filtered CSV export (formula-safe), (7) a printable, fully escaped HTML lab report. **Display & Units** page: (8) pressure (Torr, Pa, mbar) and temperature (°C, K, °F) display units, applied to the Live Timeline and Insights; (9) high contrast, text size, reduced motion and a colour-vision-safe palette. (10) **Scan templates** on Experiment Runs fill the plan builder with reviewed starting points. Exports and the simulator stay in Torr, °C and Hz.
- **2026-11-07** — UI and visualization upgrades: **Save image** on the VNA trace, Live Timeline and Run comparison charts (exports a PNG); the S11 plot shades the resonance linewidth (FWHM, Q); tiny trend sparklines for resonance, temperature and pressure on the Operator Console; thin-space digit grouping for large numbers (230 500.123); friendly empty states; toasts for copy link, exports, restores and run complete/stopped; keyboard shortcuts (`?` lists them, `g` then a letter jumps to a page); a Compact layout option under Workspace tools; the spatial colour scale now has tick values and a hover readout; the live operation window starts collapsed on short screens.
- **2026-11-07** — 3D Engineering model: measured points are now drawn where the stage was when each was taken (green valid, amber suspect or failed; newest 200, 60 when zoomed out), with a legend and per-point tooltips.
- **2026-11-07** — Fixed a crash that blanked the whole app: the Operator Console resonance tile threw when the latest record had no S11 depth or uncertainty (records from a CSV import or an older session). It now shows what it has. A page error boundary also keeps any future page crash from taking down the app: it shows a message with Try again and Reload.
- **2026-11-07** — `npm run deploy:cloudflare` builds and deploys the Worker; the Cloudflare account is now set in `wrangler.jsonc`, so the deploy is non-interactive.
- **2026-11-07** — Fixed the page alert banner ("Needs attention", "Take me there") being squeezed to a 22 px sliver with its text cut off: children of the scrolling page column no longer shrink.
- **2026-11-07** — Performance: profiled every page and fixed the slow ones. Live Timeline 12 to 58 frames a second (the page had no props, so each 20 Hz lab tick rebuilt four charts; it is now memoized and redraws at most once a second). VNA 14 to 46 (the live trace is rebuilt about 5 times a second instead of 20, and the SVG glow filter on it is gone). Lab Overview 23 to 53 unpowered, 30 to 41 fully powered (memoized with a 4 Hz snapshot; the permanent filter pulse on every active card and two decorative background sweeps removed).
- **2026-11-07** — Fewer distracting animations: alarm and attention flashes and shakes now run a few cycles and settle into a steady glow instead of flashing forever (they repainted a box-shadow every frame); the always-on LED brightness pulse and the drifting dashboard particles are removed. Reduced-motion settings still apply.
- **2026-11-07** — Spatial Field Explorer: "Run these N points" starts a validated run of the suggested next points with 1 to 5 repeats each, in seeded random order. The plan builder already accepted position lists; `START_SCAN` now takes `kind: "points"`, `repeats` and `randomized`. Removed a stale note about a 200-record ledger window.

## [2.1.0] - 2026-11-07

- Learning Paths (`#/learn`): eight guided lessons in three levels (bring the lab up; calibrate and sweep; shield the measurement; diagnose a clock fault; beat the noise with averaging; find the thermal coefficient; map the location sensitivity; show your repeatability). Objectives are checked live against the lab and stay met once earned; numeric answers (Hz/°C, Hz/mm) are graded against the learner's own data and the model. Three levelled hints per lesson cost 10 points each (floor 40). A downloadable, tamper-evident classroom report (name, lessons, scores, SHA-256) is a self-contained printable page. Progress is saved in this browser.
- Live Timeline page (`#/timeline`): pressure, temperature, fitted resonance and stage position sampled once per simulated second from start-up (the last hour is kept), with alarms and warnings, operator and system actions, and measurements marked on the same clock. Choose a 2 minute to 1 hour window, scrub back to read what the lab showed at any moment (read-only), jump from an event to its time, and export the telemetry as CSV. Short spikes survive downsampling. History is not saved across a reload.
- Dr. Wire run review: phone him and say "review my run", "how did my run go" or "are my measurements any good". He reads the recorded data and says what is sound, the biggest problem (unlocked clock, failed fits, shielding or calibration off, temperature or pressure moving, repeats that scatter or drift, no repeats, unmeasured axes) and what to do next. It is computed, offline and read-only: a review starts no lab action.
- Run review card on Experiment Runs shows the same findings as a list.
- Accessibility: an axe-core audit of all 14 pages found 16 critical or serious problems; all are fixed (unlabelled sliders, checkboxes and selects, buttons nested in buttons, invalid ARIA on tabs, low-contrast text, empty table header, hidden-but-focusable content). A re-run reports none.
- Dialogs: every pop-up now has a dialog role and name, moves focus in, keeps Tab inside, closes on Escape through its Close or Cancel button, and returns focus to what opened it.
- Screen readers: new alarms are announced assertively and each recorded measurement politely, without moving focus.
- Colour-vision-safe Viridis and Cividis palettes for the spatial maps; stronger focus rings under `prefers-contrast: more` and forced-colors support.
- Mobile: no page scrolls sideways at 360 px; the Experiment Runs button row and a chamber control now wrap.
- Deep links: every workspace page has an address (`#/vna`, `#/runs`, ...) that follows the page and opens it when pasted; "Copy link to this page" is in Workspace tools. Unknown or malformed links are ignored.
- Embed mode: `?embed=1` opens in instrument focus (no navigation drawer or journal) for iframes. `public/_headers` now allows framing only by spheredesci.org and www.spheredesci.org (it used to deny all framing).
- Offline: a web app manifest and a service worker let the simulator open offline after one visit. The worker caches built assets and the page, loads pages network-first, and never touches `/api/` (Dr. Wire, search, mail, voice) or other origins.
- Compare runs: pick two to four saved runs on Experiment Runs for an overlay of resonance by position, per-position differences from the baseline with combined uncertainty (z, flagged above 2), and the lab conditions that differ (temperature, pressure, clock, shielding, calibration, model version).
- Spatial Field Explorer: a field model (weighted linear fit of resonance against X, Y and Z with coefficient uncertainties; axes with under 2 mm of spread are reported as unknown), a real coverage figure (share of the stage cube within 10 mm of a measurement, replacing records/25) and ranked suggestions for where to measure next, each with a Go button for the stage. The model's true sensitivities are shown only when blind mode is off.
- Reproducibility bundles: the Bundle button on Experiment Runs exports a versioned, SHA-256 checksummed `.sphere.json` (model and app versions, citation block, runs, measurements, notebook) instead of dumping the whole app state.
- Validated import: bundles are checked for structure, limits, hostile keys and checksum before anything is added; a preview shows counts, warnings and a re-check that rebuilds each record's trace from its saved settings. CSV files import through an auto-detected column mapping with a preview.
- CSV export now escapes fields correctly.
- Durable sessions: measurements and notebook entries are autosaved to this browser (IndexedDB, memory fallback when storage is blocked). After a reload a "Resume your last session?" prompt brings them back; autosave waits for your answer so starting fresh never overwrites the saved session.
- Run library on Experiment Runs: every run is archived automatically and survives clearing the ledger or switching the breaker off; Load, Export (JSON) and Delete per run.
- The 200-record ledger cap is now 50,000; the ledger table shows the newest 300 rows with "Show more".
- Measurement engine: sweeps are fitted with a Lorentzian dip, so f₀ and Q are measured with a standard uncertainty from the fit instead of using the lowest sample and fixed placeholders (0.25 Hz uncertainty, 0.05 Hz repeat SD, Q 1200/4500). The S11 "Fit" line is now the real fit (it used to be the noise-free model, which leaked the true resonance). Model version is now `sphere-teaching-model-v2`.
- Experiment Runs: ledger shows per-record uncertainty; new "Repeatability by position" table (n, mean, SD, u, 95 % U); rescanned attempts count once. CSV export gains `uncertainty_hz` and `fit_ok`.
- Quality gate: a failed resonance fit is a critical failure and triggers the adaptive rescan.
- Dashboard "Current Resonance" shows the fitted live trace; before any trace it says so instead of showing the model's true value.
- The resonance model moved out of `MetrologyLabV3.tsx` into `src/simulation/model.ts`.
- Lab Overview: flat map only; every box has an animated illustration drawn from live state; signal packets travel along active lines.
- Animated alerts (Running, Stuck, Error, Needs attention) on the sidebar, status strip, page banners and lab map.
- Live date and time in the header, journal and instrument screens; operator profile (name, nickname, initials) stamped on journal entries, alarms, notebook notes and exports and shared with Dr. Wire.
- Live Operation window: always-visible animation and plain-English explanation of every action.
- 3D Chamber & Stage: Engineering model is the default; Camera preset and Viewing mode now work in both 3D views and moved above the viewer; Realistic lab gains an Inside chamber view with live equipment highlights.
- LDV Scanner: pressed-state Acquire 3D Scan with progress, results panel, six scenarios, exports, reference compare and an instrument explainer.
- Oscilloscope: power-on self-test, live signals tied to lab state, trigger, FFT, cursors, measurements, autoset, screenshots and eight guided scenarios.
- Startup wizard: oscilloscope step and a power-LED checklist.

## [2.0.0] - 2026-10-24

### Changed
- The realistic 3D lab (Three.js) and its audio and technician-voice code now download only after the 2D operator dashboard has painted and the browser is idle, so the dashboard is no longer competing with the 3D assets for the initial load. A "Loading Lab Environment…" skeleton shows meanwhile.
- Academic release metadata (Zenodo and ORCID) is included in `package.json` and `CITATION.cff`.

## [1.7.0] - 2026-10-17

### Added
- Dr. Wire's everyday conversation is about ten times larger: 134 topics, nearly 400 differently worded answers and over 600 example questions, all answered offline and in character. They cover work and schedule (when he gets off, starts, takes lunch, weekends, on call, commute), pay (hourly rate, salary, raise, benefits, overtime), his life (age, home, family, pets, hobbies, favorites), how he feels, manners (compliments, thanks, apologies, rudeness), what you tell him about your own day (tired, hungry, stressed, birthday, good or bad news), short back-channel replies ("cool", "really?"), and everyday world questions. The full list is in `docs/dr-wire-conversation.md`.
- He keeps a conversation going: he sometimes asks something back ("What about you?"), reacts to your answer (dogs, kids, coffee, sports), and then steers gently back to the lab. He never asks back during alarms or while busy, rotates his wording, and acknowledges when you ask the same thing twice. Weather asks for your city and then looks it up.
- "When do you get off work" now has time-aware, natural answers (nearly done, plenty of day left, already ended).
- One consistent character (`personaBible.ts`) shared by the offline answers and the AI persona, so improvised answers cannot contradict the scripted ones. Asked sincerely whether he is a real person, he says he is a simulated technician.

### Changed
- Everything he says now passes through a fluency layer: contractions, "Cause / Effect / Check / Fix" labels turned into spoken sentences, and a lead-in or closing question on longer explanations.
- The AI persona prompt now asks for connected, flowing speech instead of lists of facts.

## [1.6.0] - 2026-10-17

### Fixed
- High quality is no longer washed out: the bloom pass that smeared every bright metal highlight into a white haze is removed, the exposure is lower, the chamber lamp and ceiling light panels are dimmer so the polished chamber liner no longer flares, and the walls and floor are a little darker so there is contrast to see.

### Added
- A right-hand wall and many more lab objects: fume hood with a sash and exhaust duct, a bench with a sink, tap, towel dispenser and reagent shelf, an eyewash and drench shower, a tall chemical storage cabinet, a rolling tool chest, waste and recycling bins, stools, a gas cylinder rack, a coat rack with a spare lab coat, a wet-floor sign, an anti-fatigue mat, overhead ductwork, a cable tray, sprinkler heads, exit signs, a first-aid kit, a fire alarm pull station, an extinguisher and a hazards poster. All of it is merged into the static scene, so the draw-call cost stays small.
- Dr. Wire looks more lifelike: skin with pores and colour variation, flushed cheeks and a five o'clock shadow, sheen on skin and hair, strand-textured hair with a fringe and fuller back, limbal rings and catchlights in the eyes, nostrils, shaped lips, fingernails, woven-cloth bump on the lab coat, shirt and trousers, shirt buttons and a belt buckle.

## [1.5.0] - 2026-10-17

### Added
- Ask Dr. Wire for any lab action on the phone, by voice or typing. "Run the startup sequence" sends him round the lab in poster order: main breaker, Rubidium clock, VNA, vibrometer, Faraday cage, vibration isolation, close the chamber door, roughing pump then turbo, wait for the clock lock, calibrate the VNA. It skips what is already done and never opens the laser shutter. "Run the shutdown sequence" closes the shutter, pauses a scan, stops the turbo and powers the instruments off. Single commands such as "turn on the VNA", "close the laser shutter", "start the turbo", "set the temperature to 22", "vent the chamber" or "go to the VNA page" work the same way, and every interlock and confirmation still applies. New registry action `wait_clock_lock`.
- Wall clock that shows Eastern time (America/New_York, EST or EDT as it applies) whatever the visitor's own time zone, and a wall calendar that shows the current Eastern date and redraws when the date changes.
- Realistic lab audio: layered footsteps (heel thud, contact click, sole scuff, occasional rubber squeak, alternating feet, per-step variation) with room reverb and stereo position and loudness that follow the camera; an ambient bed with HVAC, light hum, rack fans, a roughing pump and a turbo whine that follow the real instrument state; a quiet wall-clock tick; better latch and relay sounds.

### Changed
- The call panel is much smaller (about 264 px wide, 11 px text), translucent, shows the last three lines, and keeps the audio and microphone controls behind an Options button.
- The two computer monitors are larger again (0.96 m by 0.56 m, up from 0.74 m by 0.43 m).

## [1.4.0] - 2026-10-17

### Added
- Natural "studio" voice for Dr. Wire: a neural text-to-speech service (`/api/tts`, ElevenLabs or OpenAI) plays instead of the browser voice when a key is set on the server (`ELEVENLABS_API_KEY` or `OPENAI_API_KEY`). It is off until then. If the service is off, busy, slow or offline, Dr. Wire keeps talking with the browser voice, so a call never goes silent. The first phrase is kept short so the voice starts quickly, the next one is fetched while the current one plays, and repeated lines are cached in memory. A "Studio voice" switch appears in the call panel when it is available.
- The studio endpoint has the same guards as the other endpoints: same-origin only, a per-client rate limit, a daily spend cap (`TECHNICIAN_TTS_DAILY_CAP_USD`, default 2 USD), short bodies, and text and audio are never logged.
- Performance test (`tests/e2e/perf.e2e.py`) that checks the draw-call saving and that the merged scene looks identical, including the moving parts.

### Changed
- Much smoother 3D lab: the static parts of the room are fused into a few meshes per material (about 830 down to about 290 draw calls per frame, half the triangles), the shadow map refreshes every second or third frame instead of every frame, the bloom runs at half resolution, SMAA is skipped on high-DPI screens, and phones and tablets skip 4x MSAA. Quality drops sooner on a slow device (below about 38 frames a second) and, if it is still slow, the resolution steps down.
- The speech bubble no longer forces a page layout on every frame.

## [1.3.0] - 2026-10-17

### Added
- Dr. Wire asks who he is speaking with when he picks up the phone and uses the first name now and then (not in every sentence). The name is kept in memory for the page only, is never written to storage, and is sent to the AI service with your questions. He re-confirms it on the next call, and respects "I'd rather not say".
- Many different ways of not knowing: ten "I don't know" phrasings, eight "let me look it up" lead-ins, "I'm not sure, but..." hedges for weak matches, and the language model is told to vary its wording too. No phrase repeats twice in a row.
- Search almost any topic: Brave Search (if `BRAVE_SEARCH_API_KEY` is set) or Claude web search, then Claude's general knowledge when search is unavailable (clearly labelled "not a live search"), then Wikipedia straight from the browser when the service is not set up. The desk shows the result type and he says where the answer came from.
- A more natural voice: lab abbreviations and units are pronounced properly (V N A, kilohertz, 1e-3), speech is cut into phrases with their own pace, pitch and pauses (questions rise, "Hmm," is slower), the best male English voice the browser offers is chosen automatically, and a voice picker appears in the call bar.
- A realistic Dr. Wire: a solid, shaded figure with proportioned head, face, glasses, hair, a blue shirt, trousers, shoes and an open white lab coat. The S.P.H.E.R.E. logo is on the left chest and large on the back, with an ID badge and pocket outlines.
- Screensaver on his left monitor after 90 seconds of no use (a turning copper sphere and a 230 kHz trace). It wakes when he uses the computer.
- Three security cameras mounted in the lab (blinking red lights) and a Cameras control: Cam 1 (overview), Cam 2 (workstation), Cam 3 (chamber and rack) as fixed views with a time stamp and REC light, plus an All cams grid.

### Changed
- The greeting is "Lab, Dr. Wire speaking. Who am I speaking with?"; spoken text says "Doctor Wire".

## [1.2.1] - 2026-10-17

### Fixed
- Microphone on Android tablets: the call no longer holds the microphone stream open (it blocked speech recognition), recognition restarts per phrase instead of running continuously, and a busy microphone now gives a clear message with typing still available. Barge-in (talking over Dr. Wire) is off on Android.

## [1.2.0] - 2026-10-17

### Added
- Dr. Wire's workstation has two large LCD monitors (browser and email on the left, the SPHERE acquisition screen on the right), a "Screens" camera, and a text mirror of his screen beside the 3D view.
- Natural small talk with exact answers: the time, the date, when his shift ends, how his day is going. He asks questions back (how is your day, lunch?) and reacts to the answers.
- When he does not know something he goes to his computer, types the search with keyboard sounds, shows the results on screen and reads the answer, naming the source (needs `ANTHROPIC_API_KEY`; says so plainly when search is not available).
- Lunch: he builds a DoorDash cart (McDonald's or another place) and hands you a button to check out. The app never enters payment details.
- Parts: he writes a purchase requisition, asks you to approve it, submits it and calls back with the estimated arrival date. Nothing is paid by the app.
- Email: an address for his computer. Mail makes a chime, he walks to the desk, reads it on screen, writes a reply and sends it to the sender (needs inbound mail routing, a Resend key and an allow-list; see `docs/technician-v2.md`).
- Typing and new-mail sound effects.
- New endpoints `api/lookup`, `api/email`, `api/email-inbound`.

### Changed
- Offline question matching no longer treats a single shared word as an answer, so unrelated questions are looked up instead of answered wrongly.

## [1.1.0] - 2026-10-16

### Added
- Version number shown beside the logo at all times, with build date and commit in its tooltip.
- Credit to Michael P. Goodman as author and developer, and a copyright notice for SPHERE Research, LLC, in the app footer, page metadata and structured data.
- SEO: richer title and description, Open Graph and Twitter cards, JSON-LD (WebApplication, Organization, Person), favicon, social image, `robots.txt` and a `sitemap.xml` that is generated on every build.
- Call Dr. Wire: phone call to the lab technician with voice, typing fallback and AI answers (needs `ANTHROPIC_API_KEY`).
- Task runner, shared action registry with safety interlocks, and the Engineering schematic view (P&ID, dimensioned cutaway, signal path).

## [1.0.0]

- Initial public release of the S.P.H.E.R.E. Metrology Lab simulator.
