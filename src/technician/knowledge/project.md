## What is S.P.H.E.R.E.
Keywords: sphere, project, purpose, goal, hypothesis, location variable, what is this, whitepaper, doi
S.P.H.E.R.E. stands for Spatial Positioning Harmonic Empirical Resonance Experiment. It is an open experimental metrology program (proposal stage, no measurement results yet) testing whether identical controlled hollow copper spheres in two identical enclosed setups exhibit a reproducible location-associated resonance change under synchronized exact-time measurement. The Version 2.3.1 whitepaper (December 20, 2026) is published at spheredesci.org/whitepaper and archived under Zenodo DOI 10.5281/zenodo.25469288, alongside the OSF project 5b6mj with preregistration pd3st (public visibility unverified) and LOC-1A staged, not yet filed.

## The location-variable hypothesis
Keywords: location variable, hypothesis, position, resonance shift, coordinates, why move the stage
The core hypothesis, treated strictly as a speculative testable question rather than established physics, asks whether programmed position differences between two identical setups produce a repeatable resonance change. The apparatus is not a table: each setup is a fully enclosed, double Faraday-layered, extremely-high-vacuum, thermally stable chamber on seismic/vibration damping, with precise servo positioning anywhere programmed. Earth motion changes position moment to moment, so both setups measure at the same exact times in a logical sequence. Draft sequence separation 0.40 m is pending decision. Budget: the twin design is written in as the design; it is not constrained by the earlier $10k readiness / $50k staged frame ($0 raised). Re-costing happens after design freeze, and staged funding will be revised accordingly. Frozen geometry (2026-12-19): thin hollow copper sphere, 4 in (101.6 mm) OD, 1.5875 mm (1/16 in) wall, expected breathing mode ~21 kHz estimate with modal survey pending. This is a synthetic Level 0 educational simulator: pre-results, no real instrument connected. In the simulator, temperature, pressure, RF noise, vibration and clock drift are controlled or modelled so students can separate conventional confounds from any residual.

## What equipment is in the lab
Keywords: equipment, instruments, rack, what do we have, list, hardware
The Whitepaper v2.3.1 diagnostic stack specifies a Polytec PSV-500-3D-HV laser Doppler vibrometer (up to 25 MHz; current alternative VibroScan QTec Xtra 3D up to 32 MHz), a Keysight E5080B VNA (low-frequency option 9 kHz to 4.5 GHz), Langer EMV or ETS-Lindgren near-field probes, an SRS FS725 Rubidium 10 MHz reference (with optional 1 PPS disciplining and holdover monitoring), and a Teledyne LeCroy WaveSurfer 4104HD 1 GHz 12-bit oscilloscope. The simulator models these instruments plus a separate LOC-1A Protocol Workspace with the Whitepaper Section 3.4 21-field export schema, M0-M5 hardware milestones, and synthetic A/B training runs. All simulator outputs are educational and not experimental evidence.

## Main screens of the app
Keywords: screens, navigation, tabs, panels, where is, find, dashboard, overview
The app has a dashboard, a Lab Overview map with a 3D Chamber and Stage view and an Engineering model, instrument panels (clock, chamber, VNA, LDV, scope), Experiment Runs for scans, a Spatial Field Explorer for results, a validation checklist, a fault simulator, a notebook, an event log, a glossary and a manual. The command palette lists quick actions.

## Operating modes
Keywords: mode, training, facility mode, simulation speed
The facility has an operating mode (training by default) and a simulation speed multiplier. Seeded noise is on by default so repeats are reproducible.

## Operator profile and logs
Keywords: my name, operator, initials, nickname, who am I, logs, journal stamp
The operator can type a name, nickname and initials into the Operator on duty card (top of the Operator Console, or the person button in the header). Initials, the real date and the time are written into every journal entry, alarm, notebook note and export. The profile is stored only in this browser. Dr. Wire can greet the operator by nickname.

## Live operation window
Keywords: live operation, animation window, what did that do, explain action
An always-visible floating window animates every action as it happens (a switch, a pump, a stage move), highlights the equipment involved on a live lab diagram, and explains in plain English what it does and what to watch for next. It can be dragged and minimised.

## Alert words
Keywords: running, stuck, error, needs attention, alert, animated
Each part of the simulator shows one of four animated alert words. Running: it is working. Stuck: it started something that cannot continue until a blocker is fixed, for example pumping with the door open or a scope waiting for a trigger. Error: a fault or critical alarm. Needs attention: it works but should be checked, for example the Faraday cage is off or the VNA is not calibrated.

## LDV Scanner scenarios
Keywords: ldv, laser vibrometer, 3d scan, acquire, mode shape, scan results, noise floor, ring-down, alignment
The Acquire 3D Scan button steers the laser spot over the sphere and measures each point. Results appear in the Scan results panel on the LDV page with a rotating 3D sphere, surface map and numbers. Scenarios: surface mode map, single-point spectrum, noise-floor check, location sweep, ring-down (damping) and alignment map. Weak optical return, isolation off, air in the chamber or a 10 kHz decoder filter (below the ~21 kHz resonance estimate) make the result poor.

## Oscilloscope scenarios
Keywords: oscilloscope, scope, trigger, fft, probe, hum, 60 hz, clock check
The scope has four channels, each wired to one real signal: RF monitor, LDV output, 10 MHz clock, room probe, platform accelerometer or servo positioning. It runs a self-test when powered on. Guided scenarios: confirm the RF drive, check the 10 MHz reference, hunt 60 Hz interference, check vibration isolation, read pump signatures, check the LDV chain, trigger practice and catching a stage move.

## 3D Chamber views
Keywords: camera preset, viewing mode, engineering model, realistic lab, inside chamber
The Engineering model is the default 3D view. The Realistic lab is a lifelike view for fun, driven by the same live data. Camera presets and viewing modes work in both and sit above the viewer. The Realistic lab has an Inside chamber view with glows and name tags on the equipment in use.

