// Generated from the approved Talia tutorial script transcripts (2026-12-20).
// Audio: public/audio/tutorial/talia-{plain,sci}-chNN.mp3 (Talia library voice).
// Truth gates: synthetic simulator, pre-results, planned twin platforms not built,
// frozen geometry 101.6 mm OD / 1.5875 mm wall thin hollow copper, ~21 kHz estimate.
export type TutorialLayer = 'plain' | 'sci';
export interface TutorialTrack { audio: string; text: string; duration: number; transcript: string }
export interface TutorialChapter { n: number; title: string; page: string; section: string | null; macro: string; macroSteps: string[]; plain: TutorialTrack; sci: TutorialTrack }
export const TUTORIAL_TRUTH_BANNER = 'SYNTHETIC SIMULATOR — Pre-results. No instrument or lab built yet. Twin chambers are planned, not built. Any shift shown is planted for teaching. Standard physics expects no shift.';
export const TUTORIAL_CHAPTERS: TutorialChapter[] = [
 {
  "n": 1,
  "title": "Welcome: what this is (and what it isn’t)",
  "page": "chamber",
  "section": "twin",
  "macro": "Observe the twin workstation. No controls are changed in this chapter.",
  "macroSteps": [
   "Open Chamber → Twin workstation",
   "Read the truth banner: synthetic, pre-results, planned not built"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch01.mp3",
   "text": "/audio/tutorial/talia-plain-ch01.txt",
   "duration": 150.88,
   "transcript": "Welcome in. Come on, pull up a stool — you’ve got the best seat in a laboratory that doesn’t exist yet.\n\nI mean that in the nicest, most honest way possible. What you’re looking at is a virtual lab: a simulator, running in your browser, built by SPHERE Research, LLC. No physical instrument has been built, and there is no physical lab behind this screen. Every gauge, every wiggle on every graph you’ll see in this tour is made up by software, on purpose, so we can learn together.\n\nSo why build a pretend lab? Because we have a real question, and we want to practise asking it properly before anyone spends serious money on hardware. The question sounds almost too simple: does every object somehow contain its location? Put plainly — if you take two identical hollow copper spheres, keep everything about them the same, but place them in different positions, could their behaviour differ, just because of where they are?\n\nStandard physics says no. Standard physics expects the two spheres to behave exactly the same, apart from ordinary noise and imperfection. And that expected answer — “no difference” — has a name you’ll hear a lot today: a null result. A null result is not a failure. If we ever build this for real and measure carefully and find no difference, that is a genuine answer, and the plan is to publish it either way.\n\nHere’s how the tour works. We’ll walk through the whole planned experiment, start to finish: waking the lab up, preparing the chambers, pumping the air out, letting temperatures settle, lining everything up, making each sphere ring like a tiny bell, taking measurements, running the controls that keep us honest, reading the answer, and shutting down safely. About twenty-nine minutes if you just listen to me. You can pause any time, scrub the timeline at the bottom, jump between chapters, go back ten seconds, or skip ahead. And any time you want the deeper scientific layer, press “More detail” — I’ll pause, we’ll dig in, and then we’ll pick up exactly where we left off. No quiz at the end, I promise.\n\nOne more promise, and it matters. Sometimes the simulator will show a difference between the spheres — a shift. When it does, a label will tell you that effect was planted by the software for teaching. It is never evidence of anything in nature. We plant it so you can see what a signal would look like, and how easily we could fool ourselves if we weren’t careful.\n\nReady? Let’s wake the lab up."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch01.mp3",
   "text": "/audio/tutorial/talia-sci-ch01.txt",
   "duration": 90.96,
   "transcript": "Scientific layer, Chapter 1. The hypothesis under test is operationalised narrowly: two nominally identical thin hollow copper spheres — outside diameter 101.6 millimetres, wall thickness 1.5875 millimetres — are compared under matched conditions at different positions, using a resonant observable. The estimated resonance region is around 21 kilohertz; that figure is a model estimate only, and the exact modal frequency remains open pending a modal survey of a fabricated article. No frequency has been measured.\n\nThe planned apparatus is a twin configuration: two identical controlled platforms, seismic and vibration damping, double-Faraday extremely-high-vacuum chambers, precise servo positioning, and synchronised measurement chains. “Planned” is the operative word — none of this hardware exists. The simulator therefore cannot validate sensitivity, noise floor, or systematic-error budgets; it can only rehearse procedure, controls, and analysis logic.\n\nThe null hypothesis is the standard-physics expectation of no position-dependent shift beyond uncertainty. The experiment is designed so that a null outcome is informative and publishable, which constrains the analysis to pre-registered comparisons, blinded or sham conditions where feasible, and uncertainty budgets stated before data-taking. Any effect size shown in this simulator is arbitrary and chosen for visibility."
  }
 },
 {
  "n": 2,
  "title": "Startup sequence: waking the lab",
  "page": "chamber",
  "section": "controls",
  "macro": "Macro starts the simulated lab sequence: main power, clock power, oscilloscope. Clock lock is waited for, not faked.",
  "macroSteps": [
   "Main breaker ON (simulated)",
   "Rubidium clock power ON — lock takes simulated warm-up",
   "Oscilloscope ON"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch02.mp3",
   "text": "/audio/tutorial/talia-plain-ch02.txt",
   "duration": 115.6,
   "transcript": "Every good experiment starts boring, and boring is beautiful. Before we touch a sphere, we wake the lab up in the same order, every single time, and we check that it’s telling us the truth about itself.\n\nWatch the checklist on the left. First, power and self-check: the simulator pretends to ask every subsystem, “Are you awake, and are you sane?” Pumps, temperature sensors, position motors, the measurement electronics — each one answers. If anything answered “no” or “maybe,” in a real lab we would stop right there. Here, of course, the software is very well behaved. Real hardware will be less polite, which is exactly why the checklist exists.\n\nNext, sensors. See those numbers settle? Temperature, pressure, vibration, magnetic field. We’re not measuring the spheres yet. We’re measuring the room, the building, the world around the experiment — because later, if the spheres seem to do something odd, the first suspect is always the environment, not new physics. A door slamming, a truck outside, the heating kicking on: boring things, powerful effects.\n\nThen interlocks — the lab’s safety reflexes. Think of them as rules the machine enforces even if a tired human forgets: you can’t open a chamber that’s under vacuum; you can’t run certain equipment in the wrong order. In the simulator these are just logic. In a built lab they would be hard, physical protections.\n\nFinally, the data logger and the clocks. Both platforms must agree on what time it is, down to tiny fractions of a second, because the whole point is comparing the twins fairly. If their clocks disagreed, a real difference and a timing mistake would look exactly alike. So we sync, we log the sync, and only then does that green word appear: READY. Simulated ready, remember — but the habit we’re practising is real."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch02.mp3",
   "text": "/audio/tutorial/talia-sci-ch02.txt",
   "duration": 69.28,
   "transcript": "Scientific layer, Chapter 2. Startup is a staged state machine with explicit entry and exit criteria per state; no state transition is permitted on a timeout alone. Self-check covers sensor plausibility — range, rate-of-change, and cross-sensor consistency — not merely presence. Environmental monitors (temperature gradients, pressure, seismic/vibration, magnetic field) are logged from startup, before any device-under-test data, so that later vetoes and regressions use a pre-run baseline rather than post-hoc selection.\n\nInterlocks in the planned hardware are to be independent of the control software where the hazard warrants it; the simulator models the logic only and must not be read as a safety certification. Clock synchronisation between platforms is treated as a measurement input with its own uncertainty contribution: timestamp error maps directly into apparent phase/frequency differences in a resonant comparison, so sync quality is recorded with every run. All startup events, including failed checks, are written to an append-only run log; a run that cannot show its startup record is not analysable."
  }
 },
 {
  "n": 3,
  "title": "Chamber prep: clean, inspect, load",
  "page": "chamber",
  "section": "controls",
  "macro": "Macro seals the simulated chamber door. Cleaning/inspection of a real sphere is planned procedure, not simulated hardware handling.",
  "macroSteps": [
   "Chamber door sealed (simulated)",
   "Frozen geometry: 101.6 mm OD, 1.5875 mm wall, thin hollow copper"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch03.mp3",
   "text": "/audio/tutorial/talia-plain-ch03.txt",
   "duration": 129.92,
   "transcript": "Now we meet the stars of the show. Two hollow copper spheres, each about ten centimetres across — four inches — with walls only about one and a half millimetres thick. Imagine a tennis-ball-sized copper shell, thin as a coin’s edge, hollow inside. They are meant to be as identical as careful making can manage: same size, same thickness, same material, same history.\n\nBefore a sphere goes into its chamber, we inspect it. In the simulator that’s a tidy checklist: look for dents, scratches, discolouration; confirm which sphere is which; record everything. In a real lab this step is slow, gloved, and a little bit fussy — and for good reason. A fingerprint is not just a smudge. Skin oil is a chemical film. It can outgas later under vacuum, change how the surface behaves, and quietly make “identical” spheres not identical. So: gloves, clean tools, no bare hands, no shortcuts. The fingerprint you just saw wiped away? That’s the tour being cute. Real contamination is invisible, which is why procedure matters more than eyesight.\n\nNext, the chamber itself. See the seal — the ring the door closes against? We inspect it for nicks and dust, because vacuum, which we’ll meet next chapter, is unforgiving: the tiniest leak path and the chamber will never reach the quiet we need. We check the cradle that holds the sphere, so it sits the same way every time, touching as little as possible. How a bell is held changes how it rings; how a sphere is supported will change how it vibrates. Same support, both twins, every run.\n\nThen we load, close, and latch — gently, in sequence, logging who did what and when. In this simulator, “who” is you, and you did beautifully. In a built lab, that log is part of the data. If a result ever looks strange, we will want to know exactly how that day’s loading went.\n\nBoth chambers prepared, both spheres tucked in. Time to remove the air."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch03.mp3",
   "text": "/audio/tutorial/talia-sci-ch03.txt",
   "duration": 81.52,
   "transcript": "Scientific layer, Chapter 3. The frozen geometry — 101.6 millimetre outside diameter, 1.5875 millimetre wall, thin hollow copper — sets the modal structure: a thin shell supports breathing and flexural modes whose frequencies scale with geometry, elastic constants, density, boundary conditions, and imperfections. The approximately 21 kilohertz figure is an estimate for the mode of interest; mode identification and exact frequency require finite-element modelling anchored by a modal survey of a real sphere, including support-condition sensitivity.\n\nSurface state is a systematic, not cosmetics: oxide, adsorbates, and handling films alter mass loading, damping, and outgassing. Preparation therefore specifies cleaning, handling, storage, and exposure history identically for both spheres, with deviations logged as run metadata. Seal integrity, cradle contact geometry, and feedthrough configuration are likewise matched between chambers; any asymmetry that cannot be eliminated must be characterised so it can be swapped, modelled, or bounded in the uncertainty budget. Sphere identity is tracked through every swap so that “sphere effects” and “position effects” remain separable — a point Chapter 9 returns to."
  }
 },
 {
  "n": 4,
  "title": "Vacuum: removing the air",
  "page": "chamber",
  "section": "controls",
  "macro": "Macro closes the vent and starts roughing. Turbo is interlocked above 50 Torr in this simulator — engage it in Controls after crossover; the tutorial does not fake pressure.",
  "macroSteps": [
   "Vent closed, roughing pump ON (simulated)",
   "Watch pressure fall; turbo only below 50 Torr"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch04.mp3",
   "text": "/audio/tutorial/talia-plain-ch04.txt",
   "duration": 116.16,
   "transcript": "Air is wonderful stuff, unless you’re trying to listen to a whisper. Air pushes on the sphere, carries sound to it, carries heat to it, and lets every vibration in the room reach it. So we pump the air out of both chambers, and we keep pumping until there’s almost nothing left.\n\nWatch the pressure gauge. It doesn’t fall smoothly like a lift; it falls in steps of ten — scientists call those decades, and the gauge is counting them down. Each decade means ten times less air than before. The animated dots are the air molecules thinning out. Lovely, isn’t it? Also completely made up: real molecules are invisible, and this pump-down that took us seconds would take a real chamber far longer. See the two clocks? Tutorial time, and simulated lab time. We’re time-lapsing, and we’ll always tell you when we do.\n\nWhy go to such extremes? Three reasons. First, quiet: with almost no air, sound and vibration have a much harder time reaching the sphere. Second, cleanliness: fewer molecules means fewer things landing on the copper surface and changing it mid-measurement. Third, fairness: both chambers must reach the same emptiness. If one sphere sits in thicker air than its twin, any difference we see might just be weather, indoors, in miniature.\n\nAnd here’s the honest bit: the exact vacuum a real version of this experiment needs is not settled by this simulator. The planned design calls for extremely high vacuum chambers — that’s the plan, not a built fact — and the real target would be set by testing real hardware. What the simulator teaches is the shape of the process: pump in stages, watch both twins, wait for the curves to flatten, and don’t rush. In vacuum work, patience isn’t a virtue. It’s the method.\n\nCurves flat, chambers quiet. Now we wait for something even less dramatic: temperature."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch04.mp3",
   "text": "/audio/tutorial/talia-sci-ch04.txt",
   "duration": 71.36,
   "transcript": "Scientific layer, Chapter 4. Pump-down proceeds in stages because no single pump covers atmosphere to extremely high vacuum efficiently; roughing, high-vacuum, and bake/outgassing management each address different gas loads, dominated at the end by surface desorption rather than volume gas. Pressure is therefore a time series, not a single number: rate of fall, ultimate pressure, and recovery after isolation — a leak-up / outgassing check — all characterise the chamber.\n\nResidual gas affects the measurement through acoustic coupling, viscous and molecular damping of the shell mode, thermal conduction, and surface chemistry. The relevant requirement is not an absolute pressure slogan but a demonstrated insensitivity: the observable must be shown, by deliberate pressure variation in qualification, to shift negligibly across the operating band, or the pressure dependence must be measured and corrected with stated uncertainty. Twin matching is likewise quantitative: inter-chamber pressure difference and its drift enter the systematic budget. All pressures displayed here are illustrative."
  }
 },
 {
  "n": 5,
  "title": "Thermal stabilization: letting everything settle",
  "page": "chamber",
  "section": "controls",
  "macro": "Macro enables the thermostat at 20 °C setpoint. Settling is read from live simulated temperature, not asserted.",
  "macroSteps": [
   "Thermostat ON, setpoint 20 °C (simulated)",
   "Wait for |temperature − setpoint| < 0.03 °C"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch05.mp3",
   "text": "/audio/tutorial/talia-plain-ch05.txt",
   "duration": 106.48,
   "transcript": "This is my favourite chapter, because the correct action is: almost nothing, for quite a while, on purpose.\n\nEverything expands when it warms and shrinks when it cools — including copper spheres, chamber walls, cradles, and sensors. A sphere that is still warming up is, very slightly, a sphere that is still changing size. And a changing sphere will change its ringing note, for the most ordinary reason in the world. If we measured during warm-up, we might “discover” nothing more mysterious than the heating system.\n\nSo we soak. That’s the real term: thermal soak. We hold the lab at a steady temperature and we wait until every sensor — both chambers, both platforms, the room itself — agrees that things have stopped drifting. Watch the traces: at first they wander like they’re looking for their keys; then, slowly, they flatten and lie on top of each other. Flattening is our signal. Not the clock — the data. A real run would wait however long the traces demand, and the tutorial is time-lapsing again: minutes here, potentially hours there.\n\nNotice we care about differences as much as values. It is not enough that the lab is, say, comfortable. The twins must be at the same temperature as each other, and each chamber must be even from top to bottom, because a warm side and a cool side can bend and stress things unevenly. Twins, matched, settled: that’s the whole game, repeated at every chapter.\n\nWhen the stability checklist finally ticks itself green, we haven’t measured anything about the big question yet. We’ve done something more important: we’ve removed a dozen boring explanations in advance, so that whatever we see later has fewer places to hide."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch05.mp3",
   "text": "/audio/tutorial/talia-sci-ch05.txt",
   "duration": 66.8,
   "transcript": "Scientific layer, Chapter 5. Temperature enters the resonant observable through thermal expansion, temperature dependence of elastic moduli, support stress, and electronics drift. The control requirement is therefore threefold: absolute stability over the measurement window, inter-platform matching, and intra-chamber gradient limits. Acceptance criteria should be stated as maximum allowed drift and difference over a defined pre-run window, evaluated on logged sensor data, not operator judgement.\n\nSensor placement matters: a single air-temperature sensor cannot certify shell temperature in vacuum, where radiative coupling dominates and time constants lengthen. The planned design must characterise thermal time constants during qualification and place sensors to bound the sphere’s temperature indirectly but quantitatively. Thermal history is also metadata: a chamber that was opened, baked, or pumped on a different schedule than its twin is not yet a matched twin, however good the instantaneous readings look. Displayed temperatures and soak durations here are illustrative."
  }
 },
 {
  "n": 6,
  "title": "Positioning & alignment: twins in step",
  "page": "chamber",
  "section": "controls",
  "macro": "Macro homes the simulated stage and enables Faraday shielding + vibration isolation. Twin servo platforms are planned, not built.",
  "macroSteps": [
   "Home XYZ stage (simulated)",
   "Faraday cage + vibration isolation ON (simulated)"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch06.mp3",
   "text": "/audio/tutorial/talia-plain-ch06.txt",
   "duration": 123.2,
   "transcript": "Now, position — which is fitting, because position is the whole question.\n\nEach chamber sits on its own platform, and each platform can be moved with extreme precision by motorised stages — servos, the same family of technology that positions things in factories and telescopes, just asked to be very, very careful. In the simulator, watch the crosshairs: we nudge, we measure, we nudge again, until each sphere is exactly where the plan says it should be, and we log those coordinates. “Roughly there” is not a position. A position is numbers, with a record.\n\nUnderneath, see those layered platforms? The planned design stacks vibration damping between the building and the chambers, because the ground is never truly still: footsteps, traffic, machinery, even distant weather all shake the world a little. We cannot stop the Earth from trembling, but we can refuse to pass most of that trembling to the spheres — and, again, refuse equally for both twins.\n\nAround each chamber, the planned shielding: layers that block stray electric and magnetic fields — a double Faraday arrangement, in the design language. Think of it as soundproofing, but for electrical noise. Your phone, the building wiring, a passing tram: the electrical world is loud, and our measurement is a whisper. Shielding keeps the whisper audible and, just as important, keeps the two chambers’ electrical environments alike.\n\nA word of honesty about distances. How far apart the twins should sit, and how position should be varied in a real test, is a design decision still being worked through. The simulator shows you a separation so you can learn the controls; do not take that number home as a final design. What is final is the principle: position is set deliberately, measured, logged, and changed only according to plan — never fiddled with mid-run because a graph looked interesting. That discipline is what makes a later “difference” mean anything at all."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch06.mp3",
   "text": "/audio/tutorial/talia-sci-ch06.txt",
   "duration": 71.76,
   "transcript": "Scientific layer, Chapter 6. Positioning is both the independent variable and a systematic-error source. Servo stages must therefore be characterised for repeatability, backlash, hysteresis, and drift, and position must be read back by metrology independent of commanded steps. The measurement sequence should interleave positions so that slow drift does not alias into a position effect — the ABBA logic of Chapter 9 begins here, in the motion plan.\n\nSeismic and vibration damping, and double-Faraday shielding, are planned subsystems, not existing hardware; their required performance must be derived from a coupling budget: how much residual vibration or field, at the sphere, produces how much apparent shift in the observable. Shielding and isolation that differ between platforms are themselves a differential systematic, so symmetry, swapping, and in-situ field/vibration monitoring at each platform are required. Synchronised environmental logging continues through positioning; motion transients must decay and be vetoed before data-taking. Separation and alignment tolerances shown are illustrative pending design freeze and qualification."
  }
 },
 {
  "n": 7,
  "title": "Excitation & resonance: finding the sphere’s note",
  "page": "chamber",
  "section": "twin",
  "macro": "Macro powers VNA + RF, runs simulated calibration, powers LDV with shutter open and generator on, and auto-aligns. ~21 kHz is an estimate; modal survey pending.",
  "macroSteps": [
   "VNA power + RF ON, calibrate (simulated)",
   "LDV power, shutter open, generator ON, auto-align (simulated)"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch07.mp3",
   "text": "/audio/tutorial/talia-plain-ch07.txt",
   "duration": 118.32,
   "transcript": "Time to make the spheres sing. Well — ring. Each hollow sphere, like a bell or a wine glass, has notes it prefers: frequencies at which it vibrates easily and strongly. That preference is called resonance, and it is the handle we use to measure the sphere precisely. A bell’s note tells you about the bell. A sphere’s resonant note tells you about the sphere.\n\nHere’s how we find it. We excite the sphere — we give it a tiny, controlled push, over and over, sweeping the push rate from slower to faster — and we listen to how strongly it responds. Most of the time: barely a shrug. But as we approach the sphere’s preferred note, the response grows, peaks, and then falls away as we sweep past. That peak is the resonance. Watch it draw itself on the graph; the sphere’s wobble in the animation is exaggerated enormously so you can see it. Real motion here would be microscopic.\n\nFor our copper spheres, the note we care about is estimated to be around twenty-one kilohertz — twenty-one thousand vibrations per second, up near the top of, or beyond, what many of us can hear. Estimated is the key word. Nobody has built and measured this sphere yet; the exact note is an open question for a future modal survey, which is a careful mapping of all the ways a real sphere can vibrate. The simulator puts the peak where our estimate says, so you can practise finding it.\n\nAnd why measure a note at all? Because a resonant frequency can be measured extraordinarily precisely — far more precisely than we could measure the sphere’s size with any ruler. If position somehow changed the sphere’s behaviour, a shift in its note is the kind of place that change could show up. Standard physics, remember, expects no shift: both twins, same note, within uncertainty. We are building a very sensitive way to hear “the same.”\n\nPeak found, both twins, logged. Now we measure in earnest."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch07.mp3",
   "text": "/audio/tutorial/talia-sci-ch07.txt",
   "duration": 78.64,
   "transcript": "Scientific layer, Chapter 7. The observable is a shell-mode resonant frequency, estimated near 21 kilohertz for the frozen geometry — 101.6 millimetre outside diameter, 1.5875 millimetre wall — subject to mode identification. Thin-shell modes are sensitive to geometry, material properties, residual stress, support conditions, temperature, residual gas damping, and drive amplitude; each sensitivity must be measured in qualification, because each is a candidate false signal.\n\nExcitation and readout in the planned instrument must be characterised for back-action, heating, and amplitude-dependent frequency pulling; operating amplitude is chosen where the frequency is demonstrably amplitude-independent within budget, or the dependence is modelled. Frequency estimation should use a pre-specified estimator — for example, a fit to the complex response or a phase-locked tracking loop with stated bandwidth — applied identically to both platforms, with raw time series retained so the estimator can be audited. Quality factor, drive level, and fit residuals are quality metrics, not decorations: runs failing pre-set criteria are excluded by rule, not by taste. No resonant frequency has been measured on a physical sphere."
  }
 },
 {
  "n": 8,
  "title": "Measurement run: taking the data",
  "page": "runs",
  "section": null,
  "macro": "Macro enables the planted teaching effect (model location term) and labels it. It does not start a scan or fabricate a record; use Runs to take simulated data yourself.",
  "macroSteps": [
   "PLANTED EFFECT ON — teaching only, synthetic",
   "No record is fabricated by the tutorial"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch08.mp3",
   "text": "/audio/tutorial/talia-plain-ch08.txt",
   "duration": 122.4,
   "transcript": "Everything so far was preparation. This is the run — and notice how undramatic we insist on making it.\n\nFirst, the run gets a name and a record: a run ID, the configuration, which sphere is where, every setting we’ve chosen, time-stamped and locked. Then arming: a deliberate two-step, like a pilot’s checklist, so a run never starts by accident or half-configured. Only then: start.\n\nNow watch the twins. Each platform reports its sphere’s note, over and over, many times a second in spirit — the simulator is sampling for your eyes, not showing you every raw point. The top traces are the individual spheres. The trace that matters most is the bottom one: the difference between them. That’s the comparison the whole lab exists to make. Along the strip below, the environment keeps talking: temperature, vibration, fields. If the difference trace ever jumps at the same moment the vibration monitor jumps, we will believe the vibration monitor.\n\nThis first run is the honest default: no planted effect. See how the difference wanders around zero, noisy but centred? That wandering is normal. No measurement is perfectly still. The question is never “is the line flat?” — it’s “is the line centred on zero, within the uncertainty we can defend?”\n\nNow, for teaching only, I’ll switch on a planted effect — see the amber label? The software is now deliberately shifting one sphere’s apparent note. The difference trace steps away from zero. That is what a signal would look like… and it is fake, labelled, and switchable, because this is a simulator. In a real lab there is no such switch, which is precisely why the next chapter — controls — exists. Anyone can produce a step in a graph. Science is proving the step isn’t you.\n\nRun complete. Data saved, raw and untouched. We do not edit data into agreement with our hopes. Ever."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch08.mp3",
   "text": "/audio/tutorial/talia-sci-ch08.txt",
   "duration": 72.72,
   "transcript": "Scientific layer, Chapter 8. A run is defined by a locked configuration record: sphere identities and positions, environmental acceptance windows, excitation and estimator settings, sampling, and pre-specified quality/veto criteria. Raw time series from both platforms and all environmental monitors are retained with synchronised timestamps; derived quantities must be reproducible from raw data by versioned analysis code.\n\nThe primary observable is the differential frequency between platforms, which rejects common-mode drift to the extent the twins are truly matched; residual common-mode leakage is a systematic to be bounded, not assumed away. Noise is characterised in-run — spectral shape, stationarity, and correlation with environmental channels — because uncertainty statements depend on it: white-noise averaging assumptions fail under drift and correlated noise. The planted-effect demonstration is a software injection with known magnitude, useful for validating the estimator and analysis pipeline end-to-end; injection recovery is a pipeline test, not a physics result, and injected runs must be segregated from any future real data by construction."
  }
 },
 {
  "n": 9,
  "title": "Controls, shams & ABBA: keeping ourselves honest",
  "page": "protocol",
  "section": null,
  "macro": "Macro clears the planted effect and opens Protocol. Sham/ABBA execution is checklist/planned in this simulator — narrated, not staged as running hardware.",
  "macroSteps": [
   "Planted effect OFF",
   "Open protocol controls / sham / ABBA checklist"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch09.mp3",
   "text": "/audio/tutorial/talia-plain-ch09.txt",
   "duration": 131.6,
   "transcript": "If Chapter 8 was the experiment, this chapter is the conscience.\n\nHere’s the uncomfortable truth about sensitive measurements: they are exquisitely good at detecting your mistakes. A cable warming up, a platform settling, a sensor drifting — all of these can draw a beautiful, convincing step in a graph. So a serious experiment doesn’t just measure. It tries, systematically, to prove itself wrong. Those attempts are called controls.\n\nControl one: swap the spheres. If a difference follows a particular sphere wherever it goes, the difference belongs to the sphere — a dent, a thickness variation — not to its position. If the difference stays with the position, no matter which sphere sits there… now we’re interested, and now we get even more suspicious, not less.\n\nControl two: the sham. A sham run goes through every motion — stages move, shutters click, the full ceremony — except the one thing being tested doesn’t actually change. If the “effect” appears in a sham, the effect was the ceremony: the movement, the vibration, the expectation. Shams are how we catch ourselves applauding our own stage machinery.\n\nControl three is my favourite, and it has a musical name: ABBA. No singing, sadly. It’s a measurement order: condition A, then B, then B again, then A. Why the palindrome? Because slow drift — everything gradually warming, say — affects A and B equally on average in that order, and cancels out of the comparison. Drift is inevitable; ABBA is how we stop drift from dressing up as discovery.\n\nAnd wrapping all of it: pre-registration and blinding, in plain terms — decide the rules before seeing the answer, and where possible, analyse without knowing which run is which until the rules have done their work. Not because scientists are dishonest, but because humans are pattern-hungry, and hope is a powerful lens. Controls are how a null result becomes believable, and how a non-null result would earn the right to be taken seriously. Without this chapter, the previous eight are theatre."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch09.mp3",
   "text": "/audio/tutorial/talia-sci-ch09.txt",
   "duration": 75.2,
   "transcript": "Scientific layer, Chapter 9. The control suite separates at least four hypotheses that a naive difference cannot: sphere-intrinsic differences, platform/chamber differences, position-associated differences, and procedure-associated artefacts. Sphere swaps, platform swaps where feasible, sham motions, and ABBA (and higher-order balanced) sequences each break a different degeneracy; the full design should be expressed as an estimable model with stated contrasts before data-taking.\n\nABBA cancels linear drift in the A–B contrast under stated assumptions; it does not cancel step changes, hysteresis, or motion-correlated transients, which require sham characterisation and veto windows. Blinding and pre-registration — hypotheses, primary contrast, estimator, quality cuts, uncertainty model, and stopping rules fixed in advance — protect against analytic flexibility. Any deviation in a real campaign would be logged and reported with its effect on the result. In the simulator, controls can be rehearsed and the analysis pipeline challenged with injections and shams; passing those rehearsals validates logic, not hardware performance."
  }
 },
 {
  "n": 10,
  "title": "Analysis & the null: reading the answer",
  "page": "runs",
  "section": null,
  "macro": "Macro opens Experiment Runs for analysis of simulated records. Standard physics expects no shift; a null is a publishable answer.",
  "macroSteps": [
   "Open Runs ledger / repeatability",
   "Planted effect remains OFF"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch10.mp3",
   "text": "/audio/tutorial/talia-plain-ch10.txt",
   "duration": 123.44,
   "transcript": "The run is done, the controls are done. Now the most dangerous moment in science: looking at the answer, wanting it to be interesting.\n\nHere’s how we read it instead. We take the difference between the twins, across all the runs, all the swaps, all the ABBA sequences, and we ask two questions. First: where is the centre — what’s our best estimate of the difference? Second, and just as important: how wide is the uncertainty — how far could the true difference plausibly be, given noise and every systematic we’ve catalogued? A measurement without its uncertainty is just an opinion with decimal points.\n\nLook at outcome A, our simulator’s honest default. The estimate sits on zero, and the uncertainty bar straddles zero comfortably. That is a null result: no evidence that position changes the sphere’s note, down to the sensitivity we achieved. Notice the careful wording. A null doesn’t prove the difference is exactly zero for all time; it bounds it — “if there is an effect, it is smaller than this” — and that bound is real knowledge, publishable knowledge.\n\nOutcome B is the planted teaching case: the software hid a shift, and the analysis finds it, at the size planted. Good — that proves our pipeline can recover a known signal. It proves nothing about nature, and the label says so. In a real campaign, an outcome like B would trigger not celebration but escalation: more controls, independent checks, hostile scrutiny of our own systematics, and replication before any claim.\n\nAnd the commitment that makes both outcomes trustworthy: publish either way. Decide that now, before any real data exist, and the temptation to bury a boring answer or inflate an exciting one loses its power. Standard physics expects outcome A. If nature, carefully asked, keeps answering A, we will report A with pride. That is not a consolation prize. That is the experiment working."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch10.mp3",
   "text": "/audio/tutorial/talia-sci-ch10.txt",
   "duration": 78.4,
   "transcript": "Scientific layer, Chapter 10. Analysis estimates the pre-registered primary contrast with a full uncertainty budget: statistical uncertainty from the observed noise process, including correlations and non-stationarity, plus systematic terms for thermal, pressure, vibration, field, positioning, support, drive, estimator, and clock effects, each with a stated basis — measured sensitivity, bounded residual, or swap/sham constraint. Sensitivity claims require a smallest effect size of interest and a power/precision analysis stated before data-taking; absent those, “null” is uninterpretable.\n\nReporting centres on the estimate and its interval, not a binary significance verdict. A null outcome is reported as an upper bound at stated confidence/credibility under stated assumptions; a non-null outcome requires the control suite to exclude sphere, platform, and procedural explanations at comparable precision, plus robustness across pre-specified analysis variants. Injection-recovery in the simulator validates estimator and bookkeeping only. No analysis of synthetic data constrains nature, and tutorial graphics must never be exportable without their synthetic-data labelling."
  }
 },
 {
  "n": 11,
  "title": "Shutdown: putting the lab to bed",
  "page": "chamber",
  "section": "controls",
  "macro": "Macro performs simulated shutdown steps: LDV shutter/generator off, VNA RF off, vent open, pumps off. Main breaker is left to you (it resets session state).",
  "macroSteps": [
   "LDV shutter + generator OFF",
   "VNA RF OFF",
   "Vent OPEN, pumps OFF (simulated)"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch11.mp3",
   "text": "/audio/tutorial/talia-plain-ch11.txt",
   "duration": 83.2,
   "transcript": "A good lab day ends the way it began: in order, on the checklist, without drama.\n\nWe stop the excitation first — no more pushing the spheres — and let everything come to rest. Stages park in their home positions, so tomorrow starts from a known place, not wherever things happened to stop. The chambers, notice, stay sealed and under vacuum. Opening them “just to peek” would undo the cleanliness and soak we spent chapters earning, and would make the next run start from a different history than its twin. In a real lab, the decision to open a chamber is a planned event with a paper trail, not curiosity with a wrench.\n\nThen the data: raw files archived, checksums — digital fingerprints — recorded, run summary written while memory is fresh. What went well, what looked odd, what we’d change. Future-us, reading that summary before analysing, will be grateful. Present-us, tempted to skip it because it’s late, is exactly who the checklist is for.\n\nFinally, standby: monitors keep watching the room overnight, because a lab’s history doesn’t pause when we leave. A temperature excursion at 3 a.m. is part of tomorrow’s data whether we witnessed it or not — so the loggers witness it for us.\n\nLab asleep, data safe, twins matched and waiting. One chapter left, and it’s the one I most want you to remember."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch11.mp3",
   "text": "/audio/tutorial/talia-sci-ch11.txt",
   "duration": 60.16,
   "transcript": "Scientific layer, Chapter 11. Shutdown preserves state comparability: chambers remain sealed under vacuum unless a planned intervention is logged, stages park at metrology-defined home positions, and environmental logging continues so inter-run history is continuous. Data archival includes raw time series, configuration and startup/shutdown records, environmental channels, analysis-code version, and cryptographic checksums, with at least one copy logically separated from the acquisition system.\n\nThe run summary is part of the scientific record, completed before analysis outcomes are known where feasible, to avoid outcome-dependent recollection. Anomalies during shutdown or standby — vacuum excursions, thermal events, power interruptions — flag subsequent runs for re-qualification against pre-set criteria. In the simulator, shutdown is a state transition and teaching checklist; it certifies nothing about real hardware safety or data integrity."
  }
 },
 {
  "n": 12,
  "title": "Safety, status & what is NOT real yet",
  "page": "chamber",
  "section": "calculator",
  "macro": "Macro clears planted/blind flags and opens Calculator & analysis, where the live Measurement Readiness board shows real simulator state.",
  "macroSteps": [
   "Planted/blind flags cleared",
   "Open live Measurement Readiness board"
  ],
  "plain": {
   "audio": "/audio/tutorial/talia-plain-ch12.mp3",
   "text": "/audio/tutorial/talia-plain-ch12.txt",
   "duration": 137.84,
   "transcript": "Let’s finish where we started: with the truth, in three piles.\n\nPile one: what is real now. A question, carefully stated. A design direction: twin identical platforms, damped, shielded, under extremely high vacuum, with precise positioning and synchronised measurement. A frozen sphere geometry — ten-point-six? No: one hundred and one point six millimetres across, one point five eight seven five millimetre walls, thin hollow copper. A simulator — this one — that rehearses procedure, controls, and analysis. And a commitment: standard physics expects no shift, a null result will be published, and planted effects in here are teaching tools, never evidence.\n\nPile two: what is planned, not built. The physical lab. The chambers, pumps, stages, shielding, sensors — all of it. The modal survey that would tell us the spheres’ true notes, instead of our estimate around twenty-one kilohertz. Qualification testing that would set real vacuum, temperature, and stability targets. None of that exists today, and anyone who tells you otherwise is selling something.\n\nPile three: what we are not claiming. We are not claiming a discovery. We are not claiming the spheres do anything unusual. We are not claiming sensitivity, precision, or readiness numbers that only hardware could earn. And a word on safety: this simulator can’t hurt anyone, which is one of its charms. A real version would involve vacuum vessels, electrical systems, and stored energy, and would need proper engineering review, procedures, and training before operation. We will not improvise that, and this tour is not a safety manual.\n\nSo why spend twenty-nine minutes in a pretend lab? Because the cheapest place to make mistakes is in simulation, the best time to design controls is before data exist, and the most trustworthy experiment is the one whose boring answer would still be published. If we build this for real, you now know exactly what a run should look like — and you’ll be able to hold us to it.\n\nThank you for coming in. The lab is yours: free-explore, replay any chapter, press “More detail” anywhere, or scrub back to your favourite part. Mine’s the thermal soak. Almost nothing, on purpose, beautifully."
  },
  "sci": {
   "audio": "/audio/tutorial/talia-sci-ch12.mp3",
   "text": "/audio/tutorial/talia-sci-ch12.txt",
   "duration": 84.48,
   "transcript": "Scientific layer, Chapter 12. Status summary for technical visitors: pre-results, pre-hardware. Frozen: sphere geometry as stated; resonant observable concept; twin differential architecture; control philosophy including swaps, shams, ABBA ordering, pre-registration, and publish-either-way. Open: exact modal frequency and mode identification pending fabrication and modal survey, estimated near 21 kilohertz; separation and positioning protocol; quantitative vacuum, thermal, vibration, and field requirements pending coupling budgets and qualification; estimator, sensitivity target, smallest effect size of interest, and power analysis; systematic-error budget with measured sensitivities.\n\nSafety status: no physical system exists to operate. A future build would require hazard analysis covering, at minimum, vacuum/pressure vessels, electrical safety, cryogenics if introduced, lasers or high-power RF if introduced, manual handling, and facility requirements, under applicable codes and institutional review. Simulator interlocks and procedures are pedagogical models and must not be cited as engineered safeguards. The correct scientific claim today is narrow: a testable question, a planned differential method, and a rehearsal environment — nothing more."
  }
 }
];
