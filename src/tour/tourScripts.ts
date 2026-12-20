// Tour scripts generated from the reviewed 2026-12-20 tour-scripts.md.
// Truth gates: synthetic simulator, pre-results, planned not built, planted effect is teaching-only.
export type TourId = 'demo30' | 'brief' | 'detailed' | 'scientific';
export type ChamberSection = 'twin' | 'realistic' | 'schematic' | 'controls' | 'calculator' | 'tours';
export interface TourStep { title: string; narration: string; caption: string; seconds?: number; section: ChamberSection; view: 'engineering' | 'schematic' | 'lab'; cam: string; }
export interface Tour { id: TourId; label: string; duration: string; steps: TourStep[]; }
function place(title: string, narration: string, i: number): Pick<TourStep,'section'|'view'|'cam'> {
  const t = (title + ' ' + narration).toLowerCase();
  if (/dr\. wire|realistic lab|workstation|bench/.test(t)) return { section:'realistic', view:'lab', cam:'bench' };
  if (/schematic|drawing|signal path/.test(t)) return { section:'schematic', view:'schematic', cam:'overview' };
  if (/calculator|uncertainty budget|error budget/.test(t)) return { section:'calculator', view:'engineering', cam:'overview' };
  if (/pump|vacuum|thermal|temperature|heat:|pressure|servo|seal/.test(t)) return { section:'controls', view:'engineering', cam:'pumps' };
  if (/laser|ldv|graph|favorite note|frequency/.test(t)) return { section:'twin', view:'engineering', cam:'laser' };
  return { section:'twin', view:'engineering', cam: i % 3 === 0 ? 'overview' : i % 3 === 1 ? 'stage' : 'inside' };
}
const RAW: Record<TourId, {label:string;duration:string;steps:{title:string;narration:string;caption:string;seconds?:number}[]}> = {
 "demo30": {
  "steps": [
   {
    "title": "Step 1",
    "narration": "Welcome to the pretend lab. Nothing here is built, and no sphere has been measured.",
    "caption": "A pretend lab — nothing built yet",
    "seconds": 6.0
   },
   {
    "title": "Step 2",
    "narration": "Meet the hollow copper sphere — four inches wide, thin-walled, like a tiny bell.",
    "caption": "A hollow copper sphere, like a tiny bell",
    "seconds": 4.0
   },
   {
    "title": "Step 3",
    "narration": "In the simulation, we tap it and watch its favorite note on the graph.",
    "caption": "Tap it, watch its favorite note",
    "seconds": 5.0
   },
   {
    "title": "Step 4",
    "narration": "Move it to the twin platform. Did the note change, or is that wobble?",
    "caption": "Move it. Did the note change?",
    "seconds": 5.0
   },
   {
    "title": "Step 5",
    "narration": "That planted wiggle is a teaching trick, not data. Standard physics expects no change.",
    "caption": "Planted wiggle = teaching trick, not data",
    "seconds": 5.0
   },
   {
    "title": "Step 6",
    "narration": "Either answer gets published. Try the controls — no lab coat required.",
    "caption": "Either answer gets published. Your turn.",
    "seconds": 5.0
   }
  ],
  "label": "30-second demo",
  "duration": "30 seconds"
 },
 "brief": {
  "steps": [
   {
    "title": "Start with the honest label",
    "narration": "Welcome to the SPHERE virtual lab. First, the honest label: this is a simulator. The real lab is planned, not built, and nothing has been measured yet. Everything you will see is a rehearsal.",
    "caption": "A simulator and a rehearsal — nothing built or measured yet"
   },
   {
    "title": "The one question",
    "narration": "Here is the one question we want to test. If you move a carefully made object from one spot to another, does its natural vibration note change by a tiny amount — just because it moved? Standard physics says no.",
    "caption": "Does moving it change its note? Physics says no."
   },
   {
    "title": "Meet the sphere",
    "narration": "Our test object is a hollow copper sphere, about four inches across with a wall about a sixteenth of an inch thick. Like a bell, it has a favorite note it rings at — roughly twenty-one thousand vibrations per second, still to be confirmed exactly.",
    "caption": "Hollow copper sphere, ~4 inches wide, favorite note ~21,000 vibrations/sec (to confirm)"
   },
   {
    "title": "Twin platforms",
    "narration": "The planned lab has twin platforms, built as identically as possible, so the sphere can be measured in two places under the same conditions. Precise motorized stages would place it in exactly the same way every time.",
    "caption": "Twin platforms, same conditions, exact placement"
   },
   {
    "title": "Quiet rooms for a quiet measurement",
    "narration": "Each platform would sit inside a chamber that blocks outside electrical noise, floats on vibration damping so footsteps and traffic do not shake it, and pumps most of the air out, because even air can nudge a delicate measurement.",
    "caption": "Shielded, vibration-damped, air pumped out"
   },
   {
    "title": "Listening without touching",
    "narration": "We would not touch the sphere to listen to it. A laser instrument measures its vibration from a distance, the way a speed camera measures a car without stopping it. The graph shows how strong each note is.",
    "caption": "A laser measures the vibration — no touching"
   },
   {
    "title": "Move, settle, measure, repeat",
    "narration": "Then comes the patient part: measure, move, let everything settle, measure again, and repeat many times. One measurement proves nothing. A pattern that survives repetition is the only thing worth arguing about.",
    "caption": "Measure, move, settle, repeat — many times"
   },
   {
    "title": "The usual suspects",
    "narration": "Most fake signals come from boring culprits: the room warming up, air pressure drifting, a truck passing outside. So the planned lab would record all of those, constantly, and check whether they explain any change before claiming anything interesting.",
    "caption": "Heat, air, and shaking cause most fake signals"
   },
   {
    "title": "Trick ourselves on purpose",
    "narration": "We would also try to trick ourselves on purpose: pretend moves where the sphere ends up back where it started, and coded labels so the person analyzing the data does not know which measurement came from which spot until the analysis is locked.",
    "caption": "Pretend moves and coded labels stop self-deception"
   },
   {
    "title": "The planted demo, labeled as planted",
    "narration": "In this simulator you can switch on a planted effect to see what a real difference might look like on the graph. That shift is typed in by the software. It is a teaching aid, never data, and the expected real answer is no shift at all.",
    "caption": "Planted shift = teaching aid, never data"
   },
   {
    "title": "Either answer counts",
    "narration": "Whatever a real experiment found — no difference, a difference that survives every check, or too messy to tell — SPHERE Research, LLC would publish it with the methods and the limitations. A clean ‘no’ is a successful answer, not a failure.",
    "caption": "No, yes, or too messy — publish either way"
   },
   {
    "title": "Your turn",
    "narration": "That is the whole idea: one sphere, two spots, endless patience, and no fooling ourselves. Now explore freely — move the sphere, warm the room, switch the planted effect on and off, and watch what the graph does.",
    "caption": "One sphere, two spots, no fooling ourselves — explore"
   }
  ],
  "label": "Brief tour (plain English)",
  "duration": "About 3 minutes"
 },
 "detailed": {
  "steps": [
   {
    "title": "What this place is, and is not",
    "narration": "Welcome to the detailed tour of the SPHERE virtual lab, run by SPHERE Research, LLC. Before anything else: this is a synthetic simulator, built for learning and design. The physical laboratory does not exist yet, no instrument has been built, and no real measurement has been taken. Think of this as a flight simulator before anyone has built the plane — useful for rehearsing, useless as evidence of flight.",
    "caption": "A flight simulator, not a flight — synthetic and pre-results"
   },
   {
    "title": "The question, stated narrowly",
    "narration": "The experiment asks one narrow question. Take a carefully made hollow sphere. Measure the exact pitch of its natural vibration in one place. Move it to a second, carefully matched place and measure again. Is there a small, repeatable difference in pitch that cannot be explained by ordinary causes like heat, air, shaking, or the move itself? Standard physics expects the answer to be no — no difference at all. The experiment exists to check that expectation carefully, not to assume it is wrong.",
    "caption": "One narrow question; standard physics expects “no difference”"
   },
   {
    "title": "Why a sphere, why copper, why hollow",
    "narration": "The test object is a thin, hollow copper sphere: 101.6 millimeters across — four inches — with a wall 1.5875 millimeters thick, a sixteenth of an inch. A hollow sphere is a good test object because it rings cleanly, like a bell, and its shape has no corners or favorite direction. Copper is workable, stable, and well understood. Those dimensions are now fixed for the design, so every later calculation and part refers to the same object.",
    "caption": "Hollow copper sphere: 101.6 mm across, 1.5875 mm wall"
   },
   {
    "title": "The favorite note, and the honest “about”",
    "narration": "Like a bell, the sphere has natural notes it prefers to ring at. The one this design targets is a ‘breathing’ pattern, where the whole surface swells and shrinks together, estimated at about twenty-one thousand vibrations per second — far above what you could hear. That number is an estimate from the size and material. Before any real run, engineers would map the actual vibration patterns of a real sphere to confirm which note is cleanest. Until then, treat twenty-one kilohertz as a well-informed ‘about,’ not a promise.",
    "caption": "Breathing note ~21 kHz — an estimate until a real sphere is mapped"
   },
   {
    "title": "Twin platforms: fairness by construction",
    "narration": "The planned apparatus is built around fairness: twin identical platforms, so the sphere is measured in two places under conditions matched as closely as engineering allows. Precise motorized stages — servo positioning — would place the sphere the same way, in the same orientation, every single time, because a slightly different resting position could change the note all by itself. If the two sides were built differently, any difference we saw might just be the furniture, not the location.",
    "caption": "Twin platforms and exact placement — fairness by construction"
   },
   {
    "title": "Chambers: shielding, vacuum, and quiet",
    "narration": "Each platform would live inside its own chamber. The chamber walls form a double electrical shield — a Faraday cage inside a Faraday cage — to keep radio noise and stray electric fields away from a very delicate measurement. Most of the air would be pumped out to an extremely high vacuum, because air carries sound, pushes on the sphere, and changes with the weather. None of this exists yet; you are looking at the plan, drawn so it can be criticized and improved before money is spent building it.",
    "caption": "Double shielding + vacuum, planned — drawn to be criticized before building"
   },
   {
    "title": "Not shaking: seismic damping",
    "narration": "The building itself is an enemy. Footsteps, doors, traffic, and machinery all shake the floor, and a ringing sphere can feel that shaking. So the platforms would float on seismic and vibration damping — layers designed to absorb movement before it reaches the sphere — and sensors would record whatever shaking remains. If the floor trace and the sphere trace ever move together, that measurement gets flagged, not celebrated.",
    "caption": "Damping absorbs shaking; sensors record what remains"
   },
   {
    "title": "Tapping without touching, listening without touching",
    "narration": "To measure the note, you first have to start it ringing, gently and the same way every time, then listen without disturbing it. The planned listener is a laser instrument — laser Doppler vibrometry, or LDV — which measures how fast the surface moves by watching reflected laser light, without ever touching the sphere. Touching would change the note, the way touching a bell stops it ringing. In this simulator, both the tap and the listening are pretend; the graph is drawn by software.",
    "caption": "Gentle tap, laser listening, no touching"
   },
   {
    "title": "Baseline: what “normal” looks like",
    "narration": "Every run starts with a baseline: measure the sphere where it sits, again and again, without moving anything. That tells us how much the measurement naturally wobbles when nothing changes. This wobble is the ruler for everything else. If moving the sphere changes the note by less than the everyday wobble, we have not found anything — we have found weather. Knowing your own noise, honestly, is most of experimental science.",
    "caption": "Baseline first: know your own wobble"
   },
   {
    "title": "The move, and the settling wait",
    "narration": "Then the sphere is moved to the twin platform — and then everyone waits. Moving warms things slightly, disturbs the air that remains, and sets tiny vibrations going. Measuring too soon would measure the move, not the place. So the plan includes a settling period, with sensors confirming that temperature and shaking have returned to calm before the next measurement counts. Patience is not a courtesy here; it is part of the instrument.",
    "caption": "Move, then wait — measuring too soon measures the move"
   },
   {
    "title": "Repetition and the A-B-B-A pattern",
    "narration": "One move proves nothing, so the measurement repeats many times in a balanced pattern — A, B, B, A, and variations of it. This pattern is a quiet piece of cleverness: if the room slowly warms all afternoon, that drift pushes early and late measurements in opposite ways and largely cancels out of the comparison. Repetition also turns ‘we saw a difference once’ into the only question that matters: ‘does the difference keep showing up, the same size, in the same direction?’",
    "caption": "A-B-B-A repetition cancels slow drift"
   },
   {
    "title": "Sham moves: the pretend move that catches liars",
    "narration": "Now the self-deception checks. A ‘sham’ move puts the sphere through everything a real move involves — lift, travel, settle, measure — except it ends up back where it started. If sham moves also ‘change the note,’ then the moving process itself is the cause, and any location claim collapses. A good experiment spends much of its effort trying to prove itself wrong in exactly this way.",
    "caption": "Sham moves: if the pretend move “works,” the claim collapses"
   },
   {
    "title": "More traps for fake signals",
    "narration": "Other planned traps include rotating the sphere in place, swapping which platform and which measurement channel plays which role, substituting a dummy object, and recording with the excitation switched off to hear the instrument’s own background hum. Each trap asks the same question from a different angle: could something ordinary — a cable, a channel, a warm corner of the room — be impersonating a location effect? Every ‘yes’ found in rehearsal is a disaster avoided in the real run.",
    "caption": "Rotate, swap, dummy, excitation-off — traps for fake signals"
   },
   {
    "title": "Heat: the most likely culprit",
    "narration": "Heat deserves its own warning. Warm copper expands, and a bigger sphere rings at a lower pitch, just as a longer guitar string sounds deeper. A temperature change too small to feel on your skin can move the note more than the effect being hunted. That is why the planned lab would control temperature tightly, measure it in several places, and correct for it openly — and why any claimed difference that tracks the thermometer is assumed to be the thermometer.",
    "caption": "Warm copper expands and rings lower — heat is suspect number one"
   },
   {
    "title": "Air, pressure, and other invisible hands",
    "narration": "Air is another invisible hand: it loads the surface, carries sound to it, and changes as weather systems pass. Pumping the chamber to an extremely high vacuum removes most of that hand, and pressure sensors verify it stayed removed. The same goes for stray magnetic fields, radio interference, and floor vibration — each is shielded where possible, measured where not, and checked against the result before anyone is allowed to get excited.",
    "caption": "Vacuum removes air’s hand; sensors verify it stayed removed"
   },
   {
    "title": "Blinding: not knowing which is which",
    "narration": "Even honest people see what they expect to see, so the plan uses blinding. The person or system placing the sphere follows a sealed, randomized schedule, and the analyst receives measurements labeled only with codes — not ‘A’ or ‘B.’ The analysis is finished and locked before the code key is opened. That way, nobody can unconsciously nudge borderline decisions toward the exciting answer, because nobody knows which answer is which until it is too late to nudge.",
    "caption": "Coded labels until the analysis is locked"
   },
   {
    "title": "Deciding in advance what would count",
    "narration": "Before any real data exists, the team must write down, publicly, what would count as a difference worth caring about, how many measurements will be taken, and exactly how they will be analyzed. This is called pre-registration, and it prevents the oldest trick in science: looking at the data first, then drawing the target around wherever the arrows landed. In this simulator you can move that target band yourself — in a real run, moving it afterward would invalidate the claim.",
    "caption": "Decide what counts before seeing data — no drawing targets around arrows"
   },
   {
    "title": "The planted effect, and the expected nothing",
    "narration": "Here is the simulator’s party trick, clearly labeled. Switch on the planted effect and the graph shows a tidy difference between the two places. That difference was typed into the software by a person, for teaching. Switch it off and you see the expected real-world picture: two clusters sitting on top of each other, no difference. Learning to tell those two pictures apart — and remembering which one is pretend — is the entire point of this virtual lab.",
    "caption": "Planted difference (pretend) vs. expected nothing (real prediction)"
   },
   {
    "title": "Three honest endings",
    "narration": "A real run can end three honest ways. First, no difference, measured tightly enough to say how big a difference has been ruled out — that is a real result, and the expected one. Second, a difference that survives sham moves, swaps, blinding, and every environmental check — that would not prove any grand theory; it would earn the right to be investigated and independently repeated. Third, too messy to tell, which means improve the apparatus and say so publicly. All three get published.",
    "caption": "No difference, surviving difference, or too messy — all published"
   },
   {
    "title": "What a difference would not mean",
    "narration": "Suppose the second ending happened. It would not mean objects can be moved by sound, or that location is secretly stored inside things, or that physics is overturned. It would mean one careful measurement found something ordinary explanations had not yet accounted for — and history says ordinary explanations usually win in the end. The claim allowed at that stage is small and boring on purpose: a repeatable difference, under these conditions, awaiting independent replication.",
    "caption": "A surviving difference would be a question, not a revolution"
   },
   {
    "title": "Replication and open records",
    "narration": "The final stage is handing everything to skeptics: raw measurements, environmental logs, the opened blinding key, and the exact analysis code, published so independent teams can re-run the numbers and, ideally, rebuild the experiment themselves. A result only one team can produce is an anecdote with good equipment. SPHERE Research, LLC commits to publishing either way — null, candidate, or inconclusive — because a question this easy to hype needs records this easy to check.",
    "caption": "Open records, independent replication, publish either way"
   },
   {
    "title": "Now break it yourself",
    "narration": "That is the entire process, start to finish. Now it is your turn to break it: warm the room, shake the floor, skip the settling wait, turn the planted effect on and off, and watch how easily a fake difference appears — and how the controls catch it. If you leave remembering one sentence, make it this one: nothing here is built or measured yet, and the expected answer is no difference.",
    "caption": "Break it yourself — and remember: expected answer is no difference"
   }
  ],
  "label": "Detailed tour (plain English)",
  "duration": "About 11 minutes"
 },
 "scientific": {
  "steps": [
   {
    "title": "Status and scope",
    "narration": "This is the scientific tour of the SPHERE virtual lab, operated by SPHERE Research, LLC. Status first, because everything else depends on it: this is a synthetic simulator, the program is pre-results, no physical instrument or laboratory has been built, and no measurement of a real sphere exists. The tour describes a planned differential resonance measurement and its control architecture. Nothing shown is data, and no mechanism is being claimed.",
    "caption": "Synthetic, pre-results, unbuilt — a planned measurement, not data"
   },
   {
    "title": "Estimand: a position-associated residual, nothing more",
    "narration": "The estimand is deliberately narrow: a reproducible, position-associated residual in the fractional resonant-frequency contrast between two matched placements, after environmental correction and control checks. Standard physics predicts this contrast is zero. A nonzero residual, if it survived qualification, blinding, and independent replication, would justify investigation; it would not identify a mechanism. Conversely, a bounded null would place a quantitative upper limit on any such contrast at the achieved sensitivity.",
    "caption": "Estimand: A−B fractional frequency contrast; prediction: zero"
   },
   {
    "title": "Test artifact: frozen geometry",
    "narration": "The test artifact geometry is frozen for this design: a thin hollow copper sphere, 101.6 millimeters outside diameter, 1.5875 millimeter wall — four inches by one-sixteenth inch. Fabrication tolerances, seam and weld treatment, surface finish, residual stress, and material lot properties are qualification items, not assumptions: each can shift modal frequencies or split degenerate modes, so each must be specified, measured on the as-built artifact, and carried into the uncertainty budget.",
    "caption": "101.6 mm OD × 1.5875 mm wall, hollow copper — tolerances are qualification items"
   },
   {
    "title": "Mode selection: ~21 kHz estimate, modal survey pending",
    "narration": "The target is the spherically symmetric breathing mode, estimated near twenty-one kilohertz for this geometry. That figure is an analytic estimate, not a measurement. Before confirmatory acquisition, finite-element modeling with as-built geometry and a physical modal survey must identify the mode, quantify neighboring-mode spacing, mode splitting from imperfections, quality factor, and temperature coefficient. The exact operating frequency, drive level, and estimator bandwidth remain open until that survey exists.",
    "caption": "Breathing mode ~21 kHz (estimate); FEM + modal survey pending"
   },
   {
    "title": "Twin platforms and servo positioning",
    "narration": "The planned apparatus uses twin identical controlled platforms so that placement, orientation, and boundary conditions are matched between positions. Precise servo positioning is specified to make placement repeatability a measured quantity rather than a hope: remove-and-replace trials during qualification must quantify the frequency scatter attributable to placement alone. Platform separation, orientation reference, and support compliance are protocol parameters to be frozen before confirmatory runs, not adjusted afterward.",
    "caption": "Twin platforms; placement repeatability must be measured, not assumed"
   },
   {
    "title": "Seismic and vibration isolation",
    "narration": "Seismic and acoustic vibration couple to the artifact through its support and can bias frequency estimation through amplitude and phase modulation. The design therefore specifies passive seismic/vibration damping under each platform, with synchronized accelerometry on floor and platform so residual coupling can be regressed, gated, or used as an exclusion criterion. Isolation performance is a design target until measured transmissibility exists; no isolation figure should be quoted as achieved.",
    "caption": "Damping + synchronized accelerometry; isolation unproven until measured"
   },
   {
    "title": "Double-Faraday, extremely-high-vacuum chambers",
    "narration": "Each platform is planned to sit inside a double-Faraday, extremely-high-vacuum chamber. The nested conductive enclosures attenuate external electric fields and radio-frequency interference; the vacuum removes gas loading, acoustic coupling, and pressure-dependent frequency shifts, and stabilizes the thermal environment. Chamber materials, feedthrough filtering, grounding topology, pump vibration, and outgassing are all potential systematics and belong in the qualification plan, not in a brochure.",
    "caption": "Double-Faraday EHV chambers — planned; feedthroughs and pumps are systematics too"
   },
   {
    "title": "Excitation: controlled, characterized, minimal",
    "narration": "Excitation must start the mode ringing without becoming a systematic: drive amplitude, waveform, coupling path, and duty cycle are to be characterized, including amplitude-dependent frequency pulling and drive heating. Planned qualification includes drive-level sweeps and excitation-off background records. The operating point should sit where frequency is demonstrably insensitive to drive variation, with margin — demonstrated on the real artifact, not asserted from the simulator.",
    "caption": "Excitation characterized; drive-pulling and heating checked by sweeps"
   },
   {
    "title": "Readout: laser Doppler vibrometry, with calibration caveats",
    "narration": "Primary readout is planned as non-contact laser Doppler vibrometry, measuring surface velocity without mass loading the artifact. The metrology caveats are explicit: LDV bandwidth, noise floor at the operating frequency, speckle and surface-finish sensitivity, decoder linearity, and traceable calibration at approximately twenty-one kilohertz must all be established for the as-built chain. A vibrometer datasheet is not a calibration, and displacement resolution is not frequency accuracy.",
    "caption": "LDV readout (planned); traceable calibration at ~21 kHz required"
   },
   {
    "title": "Timing, synchronization, and data acquisition",
    "narration": "Frequency metrology is timing metrology. The design calls for a common, stable frequency reference, synchronized sampling of the vibrometer and every environmental channel, and unambiguous timestamps so that contrasts are computed from genuinely comparable records. Channel skew, anti-alias filtering, effective number of bits, and estimator bias under realistic signal-to-noise ratio are qualification measurements. Synchronized measurement also supports the planned Earth- and solar-motion metadata logging, which is recorded for completeness and confound checking, not assumed to matter.",
    "caption": "Common clock, synchronized channels, estimator bias quantified"
   },
   {
    "title": "Thermal control: the dominant systematic",
    "narration": "Thermal effects are expected to dominate the systematic budget: copper’s expansion and elastic-constant temperature dependence move the modal frequency directly, and gradients add stress and support-compliance terms. The plan therefore combines tight thermal control, multi-point thermometry on artifact, platform, and chamber, a measured frequency-versus-temperature coefficient from deliberate thermal steps, and pre-specified correction with propagated uncertainty. Any candidate residual that correlates with temperature is treated as thermal until proven otherwise.",
    "caption": "Thermal: control, measure coefficient, correct with uncertainty"
   },
   {
    "title": "Vacuum, pressure, magnetic, and RF systematics",
    "narration": "Secondary systematics get the same treatment: pressure sensitivity measured by controlled gas admission during qualification, magnetic and radio-frequency susceptibility tested by deliberate injection inside the shielding, and cable, feedthrough, and trigger-delay effects checked by loopback. The point of injection testing is to measure coupling coefficients while the stakes are low, so that during confirmatory runs these channels can be bounded quantitatively rather than argued away qualitatively.",
    "caption": "Pressure / magnetic / RF couplings measured by injection, then bounded"
   },
   {
    "title": "Qualification before confirmation",
    "narration": "No confirmatory data should be taken until a qualification campaign exists: modal survey, stationary Allan deviation, repeated remove-and-replace trials, sham-move distributions, thermal and pressure coefficients, and a numeric uncertainty budget in the GUM sense, with covariances where channels share references. Qualification sets the achievable sensitivity and therefore the smallest effect worth pre-registering. Skipping qualification to reach the exciting phase faster is how precision experiments manufacture artifacts.",
    "caption": "Qualification first: sensitivity measured before it is claimed"
   },
   {
    "title": "Pre-registration: SESOI, power, and decision rules",
    "narration": "Confirmatory inference requires pre-registration: a numeric smallest effect size of interest, an equivalence margin for declaring a bounded null, the placement count justified by a power calculation from measured qualification variance, significance and equivalence error rates, the estimator, covariates, and exclusion rules — all frozen before unblinding. A non-significant difference test alone is not a null result; equivalence against the pre-set margin is. These numbers are not yet frozen, and this tour does not invent them.",
    "caption": "SESOI, equivalence margin, power, estimator — frozen before unblinding (not yet frozen)"
   },
   {
    "title": "Randomization and ABBA ordering",
    "narration": "Placement order is planned as randomized, balanced blocks with ABBA and BAAB structure, so slow drift — thermal, electronic, or mechanical — cancels to first order in the within-block contrast rather than masquerading as a position effect. Repeated records within one placement are not independent placements; the placement is the unit of analysis, and the analysis must respect block structure and any residual autocorrelation instead of inflating the sample size.",
    "caption": "Randomized ABBA/BAAB blocks; placement is the unit of analysis"
   },
   {
    "title": "Sham, rotation, dummy, and swap controls",
    "narration": "The control suite is designed to give every mundane explanation a chance to incriminate itself: sham moves that reproduce handling without changing position, in-place rotation to expose orientation and seam effects, dummy-artifact runs, sphere-role and platform-role swaps, and optical and data-acquisition channel swaps. Each control needs a pre-specified count and acceptance criterion with a binding consequence — invalidate the block, requalify, or restrict interpretation — not a post-hoc shrug.",
    "caption": "Sham / rotation / dummy / swaps, each with binding acceptance criteria"
   },
   {
    "title": "Blinding and allocation concealment",
    "narration": "Blinding separates placement from analysis. An independent schedule keeper — or an audited automated equivalent — holds the randomized allocation; the analyst works from coded labels, with operational monitoring scrubbed of position-leaking metadata such as geometry, timestamp patterns, or channel identity. Analysis code and configuration are frozen and run before key release, and blinding integrity is itself a pass/fail control: a leaked blind disqualifies a confirmatory claim.",
    "caption": "Sealed allocation, coded analysis, frozen code before key release"
   },
   {
    "title": "Synthetic injection and pipeline validation",
    "narration": "This simulator’s planted effect has one legitimate scientific use: pipeline validation. Injecting known synthetic shifts — including zero — into simulated records verifies that the estimator, corrections, and decision rules recover what was inserted and do not manufacture signal from noise or drift. That is software testing, not evidence about the physical world, and the interface labels it accordingly every time it is enabled.",
    "caption": "Planted shifts validate the pipeline — never evidence"
   },
   {
    "title": "Estimator and uncertainty budget",
    "narration": "The reported quantity is the contrast estimate with a full uncertainty budget: placement repeatability, thermal-correction uncertainty, vibrometer and timing chain, environmental regression, and estimator variance, combined with stated covariances and coverage. If any component is a guess, the budget says so and the claim is downgraded accordingly. Precision without a defensible budget is numerology; the budget is what converts a number into a measurement.",
    "caption": "Contrast ± full uncertainty budget, covariances stated"
   },
   {
    "title": "Quality control, exclusions, and stopping rules",
    "narration": "Exclusion and stopping rules are pre-specified: environmental excursions, loss of vacuum or lock, and control failures flag records by criteria written before unblinding, with flagged data retained and reported, never silently deleted. Optional stopping — peeking and quitting while ahead — is prohibited by the frozen placement count. Deviations from protocol are logged as deviations and analyzed for impact, not edited out of the record.",
    "caption": "Pre-specified QC and stopping; flagged data retained and reported"
   },
   {
    "title": "Outcome classification",
    "narration": "Outcomes are classified against the pre-registered margin, not against hope: a bounded null if the interval lies inside the equivalence region, nonzero-but-negligible if a difference is detected below the smallest effect of interest, a candidate residual only if the estimate exceeds the margin with all controls passing, and inconclusive if precision or control failures prevent classification. Each classification has a pre-written interpretation, so the result cannot be narrated into a different one afterward.",
    "caption": "Bounded null / negligible / candidate / inconclusive — classified against the margin"
   },
   {
    "title": "Replication requirement for any candidate",
    "narration": "A candidate residual from a single apparatus, however clean, is the beginning of scrutiny, not the end. The plan requires independent replication — ideally a separately built apparatus and team, with its own pre-registration — before any supported-effect language is permitted. Internal repetition, however extensive, cannot exclude apparatus-specific systematics that replicate perfectly because the apparatus does.",
    "caption": "Candidate ≠ supported; independent replication required"
   },
   {
    "title": "Publication and open data, either way",
    "narration": "SPHERE Research, LLC commits to publishing the outcome either way — bounded null, candidate residual, or inconclusive — with raw data, environmental records, the opened blinding key, frozen analysis code, qualification results, and the deviation log openly archived. Null publication is not a consolation prize; for a hypothesis with a strong standard-physics prior of zero, a tight, credible bound is the scientifically valuable product.",
    "caption": "Publish either way, with open data and code"
   },
   {
    "title": "Limitations and open items, stated plainly",
    "narration": "Close with the limitations. The exact mode and frequency await modal survey; the smallest effect of interest, placement count, and decision thresholds await qualification variance; the vibrometer calibration chain, placement repeatability, and numeric uncertainty budget do not yet exist; and independent metrology and statistical review are still to be secured. Until those items close, the accurate description is a pre-results, theory-neutral measurement proposal with a synthetic simulator — which is exactly what this tour has shown you.",
    "caption": "Open items listed, not hidden — pre-results proposal + simulator"
   }
  ],
  "label": "Scientific tour",
  "duration": "About 12 minutes"
 }
};
export const TOURS: Tour[] = (Object.keys(RAW) as TourId[]).map(id => ({
  id, label: RAW[id].label, duration: RAW[id].duration,
  steps: RAW[id].steps.map((s, i) => ({ ...s, ...(id === 'demo30' ? { section:'realistic' as ChamberSection, view:'lab' as const, cam:['overview','inside','stage','rack','bench','overview'][i] || 'overview' } : place(s.title, s.narration, i)) })),
}));
export const tourById = (id: TourId) => TOURS.find(t => t.id === id)!;
