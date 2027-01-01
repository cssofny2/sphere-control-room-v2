import React, { memo, useState, useEffect, useRef, useMemo, useCallback, lazy, Suspense } from 'react';
import type { LucideIcon } from 'lucide-react';
import WorkspaceHeader from './WorkspaceHeader';
import HelpDialog from './overview/HelpDialog';
// The realistic WebGL lab loads on demand so three.js stays out of the main bundle.
// The chunk also carries the audio engine (Foley) and the technician voice system, so none of it downloads until the 3D view is allowed to mount.
import { useShallow } from 'zustand/react/shallow';
import { dispatch, getLabState, initLabStores, onLabTransition, resetLabStores, useEnvironmentStore, useInstrumentStore, useLab } from './state/labStores';
import { RunLibrary, SessionRestore } from './persistence/SessionUI';
import {
  LOC1_FIELDS,
  WHITEPAPER_DOI,
  WHITEPAPER_EXPORT_FIELDS,
  WHITEPAPER_SCHEMA_ID,
  WHITEPAPER_SCHEMA_VERSION,
  WHITEPAPER_URL,
  toLoc1Csv,
  toLoc1Record,
  toWhitepaperCsv,
  toWhitepaperRecord,
} from './protocol/loc1';
import { DIFFICULTIES, availableAt, difficultyHelp, isDifficulty, requiredLevel } from './features/difficulty';
import { createPortal } from 'react-dom';
import { Timeline, installTelemetry, useTelemetrySamples } from './features/Timeline';
import { EmptyState, SaveImageButton, ShortcutsDialog, Sparkline } from './features/UiBits';
import { ToastHost, toast } from './features/toast';
import { INITIAL_CHORD, isTypingTarget, stepHotkey } from './features/hotkeys';
import { fmtNum } from './features/format';
import { markerRadius, pointMarkers } from './features/pointMarkers';
import { PageBoundary } from './features/PageBoundary';
import { fromTorr, fmtTemperature, getUnits } from './features/units';
import { useUnits } from './features/useUnits';
import { TemplatePicker } from './simulation/TemplatePicker';
import { installDisplaySettings } from './features/displaySettings';
import AppMenuBar, { type MenuModel } from './features/AppMenuBar';
import { usePowerOnDriver } from './features/powerOnDriver';
import { activeFaultKeys } from './features/powerOn';
import { hashForPage, isEmbed, pageFromHash, shareUrl, PAGE_IDS, PAGE_LABELS, PAGE_SUBLABELS, PAGE_ALIASES } from './features/route';
import { installModalA11y } from './features/modalA11y';
import { Announcer } from './features/Announcer';
import { coverage as spatialCoverage } from './spatial/field';
import { buildBundle, canonicalJson, sha256Hex } from './domain/bundle';
import { COMMIT } from './siteInfo';
import { createAutosave } from './persistence/autosave';
import { MAX_RECORDS, mergeRecords } from './persistence/sessions';
import type { KV } from './persistence/store';
const LabOverview = lazy(() => import('./overview/LabOverview'));
const MissionControl = lazy(() => import('./features/MissionControl'));
const ProtocolWorkspace = lazy(() => import('./protocol/ProtocolWorkspace'));
const OverdriveWorkspace = lazy(() => import('./overdrive/OverdriveWorkspace'));
const Scope = lazy(() => import('./features/ScopePanel'));
const LdvPanel = lazy(() => import('./features/LdvPanel'));
const LearningPaths = lazy(() => import('./curriculum/LearningPaths').then(m => ({ default: m.LearningPaths })));
const AnalyticsReport = lazy(() => import('./analysis/AnalyticsReport').then(m => ({ default: m.AnalyticsReport })));
const FieldAnalysis = lazy(() => import('./spatial/FieldAnalysis').then(m => ({ default: m.FieldAnalysis })));
const RunCompare = lazy(() => import('./analysis/RunCompare').then(m => ({ default: m.RunCompare })));
const RunReviewCard = lazy(() => import('./technician/RunReviewCard').then(m => ({ default: m.RunReviewCard })));
const BundleImport = lazy(() => import('./persistence/BundleUI').then(m => ({ default: m.BundleImport })));
const PlanBuilder = lazy(() => import('./PlanBuilder'));
const Insights = lazy(() => import('./insights/Insights').then(m => ({ default: m.Insights })));
const SettingsPage = lazy(() => import('./features/SettingsPage').then(m => ({ default: m.SettingsPage })));
const ChangelogPage = lazy(() => import('./features/ChangelogPage').then(m => ({ default: m.ChangelogPage })));
const ValidationWorkspace = lazy(() => import('./validation/ValidationWorkspace'));
import { LatestChangesCard } from './features/LatestChangesCard';
const LabScene3D = lazy(() => import('./labscene/LabScene3D'));
const EngineeringTwin3D = lazy(() => import('./engineering/EngineeringTwin3D'));
const Schematic = lazy(() => import('./engineering/Schematic'));
import { OVERVIEW_HELP } from './overview/overviewHelp';
import { createIdentifier, createRunContract, captureSettings, MODEL_VERSION, type RunContract, type SimulationEvent } from './domain/run';
import type { AcquisitionContract } from './domain/acquisition';
import { buildAxisPlan, buildPointPlan, validateAxisSettings, type PlanIssue } from './simulation/plan';
import { BASE_FREQUENCY, buildSweep, trueFrequency } from './simulation/model';
import { failureMessage, fitTrace, measureTrace } from './simulation/measurement';
import { summarizePositions } from './simulation/stats';
import { installLabSelectionSync } from './engineering/selection';
import { APP_VERSION, AUTHOR, COPYRIGHT_LINE } from './siteInfo';
import { EMPTY_OPERATOR, hasOperator, loadOperator, operatorFullName, operatorTag, sanitizeProfile, saveOperator } from './features/operator';
import { acquireScope, autoset, scenarioPatch, SCOPE_SCENARIO_BY_ID } from './features/scopeModel';
import { generateScan, LDV_SCENARIO_BY_ID, scanPointTotal, scanSeconds, stallReason, LDV_DEFAULTS } from './features/ldvModel';
import { advanceQueue, createRun } from './features/ldvQueue';
import { installActivityTracker } from './features/activity';
import { AlertGlyph, AlertStrip, PageAlert } from './features/AlertBadge';
import { PAGE_ALERT_KEYS, worstAlert, type AlertKey } from './features/alerts';
import { LabClock } from './features/LabClock';
import { OperatorModal, OperatorWelcome } from './features/OperatorProfile';
const LiveOperationWindow = lazy(() => import('./features/LiveOperationWindow'));
// Phase 2: section tools / engineering / twin visual load on demand (keeps first paint lean).
const Phase2SectionTools = lazy(() => import('./features/Phase2SectionTools'));
const Phase2EngineeringTwin = lazy(() => import('./features/Phase2EngineeringTwin').then(m => ({ default: m.Phase2EngineeringTwin })));
const MeasurementReadiness = lazy(() => import('./features/MeasurementReadiness'));
const TutorialPlayer = lazy(() => import('./tutorial/TutorialPlayer'));
const Phase2Fallback = () => <div role="status" className="p-4 text-xs text-zinc-400 min-h-24">Loading Phase 2 tools…</div>;
import './features/features.css';
import TourController from './tour/TourController';
import { TOURS, type ChamberSection, type TourId } from './tour/tourScripts';
import { ChamberControls, GuardedNumber, PresetBar, clampFinite } from './features/Phase1Panels';
import { ScopePowerArt, StartupChecklist } from './features/StartupChecklist';
import { CAM_PRESETS, ChamberViewControls, VIEW_MODES, type CamPreset, type ChamberViewId, type ViewMode } from './features/ChamberViewControls';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, ScatterChart, Scatter, ZAxis, ReferenceLine, ReferenceDot, ReferenceArea
} from 'recharts';
import {
  Power, Settings, Activity, Thermometer, Wind, Target, Maximize, AlertCircle,
  Play, Square, ChevronRight, ChevronLeft, ChevronUp, ChevronDown, CheckCircle2,
  Zap, BookOpen, Book, HelpCircle, X, Info, ShieldCheck, Download, Archive, ListOrdered, Save, BrainCircuit, TimerReset,
  AlertTriangle, Radio, ScanLine, Waves, FlaskConical, Cpu, Award, CheckSquare, FileText,
  Sliders, Disc, Compass, Box, Orbit, Cuboid, Video, PlaySquare, MonitorPlay, Tv, Wrench, Compass as CompassIcon,
  Search, Command, Filter, Terminal, Layers, FileSpreadsheet, Gauge, SlidersHorizontal, History, Rocket
} from 'lucide-react';

const ALERT_ALL: AlertKey[] = ["facility", "clock", "vna", "scope", "ldv", "chamber", "pumps", "stage", "experiment", "spatial"];
const AMBIENT_C = 22.0;
const LIMIT_MM = 35.0;
const WARMUP_SECONDS = 15;

const GLOSSARY = {
  sphere: { title: "S.P.H.E.R.E.", desc: "Spatial Positioning Harmonic Empirical Resonance Experiment. An open experimental metrology program investigating whether a controlled hollow copper sphere exhibits a reproducible location-associated resonance change." },
  location_variable: { title: "Location Variable", desc: "The core hypothesis being tested: that a test object's specific spatial coordinates (X, Y, Z) within a defined environment systematically alters its measured physical properties, such as resonance." },
  vna: { title: "Keysight E5080B VNA (Exploratory)", desc: "2- or 4-port Vector Network Analyzer (low-frequency option 9 kHz to 4.5 GHz) measuring complex S11 reflection and S21 transmission. In the simulator it is an exploratory electromagnetic diagnostic; agreement with optical LDV must be demonstrated rather than presumed." },
  s11: { title: "S11 (Reflection Coefficient)", desc: "Represents how much power is reflected from the antenna/probe. A sharp 'dip' indicates power is being absorbed and resonating within the test sphere." },
  span: { title: "Frequency Span", desc: "The width of the frequency range being swept by the VNA. A narrower span provides higher resolution around a specific resonance point." },
  ldv: { title: "Polytec PSV-500-3D-HV LDV", desc: "3D Scanning Laser Doppler Vibrometer (up to 25 MHz; current alternative VibroScan QTec Xtra 3D up to 32 MHz). Uses non-contact laser interferometry to measure surface vibration and mode shapes without attached sensor mass." },
  clock: { title: "SRS FS725 Rubidium Clock", desc: "Stanford Research Systems FS725 10 MHz Rubidium frequency reference (<6 min to lock, <7 min to 1e-9) with optional external 1 PPS disciplining. Loss of 1 PPS raises a holdover flag; sharing 10 MHz does not by itself synchronize acquisition timestamps." },
  scope: { title: "Teledyne LeCroy WaveSurfer 4104HD", desc: "Four-channel 1 GHz, 12-bit oscilloscope (5 GS/s on 2 channels, 2.5 GS/s on 4 channels) for excitation verification, transient recording, and channel-coherence checks." },
  chamber: { title: "Twin Enclosed Vacuum Platforms (planned)", desc: "Two identical setups, each fully enclosed and double Faraday-layered, with an extremely-high-vacuum chamber, thermal stability, seismic/vibration damping and precise servo positioning to any programmed position. Synchronized exact-time measurements in a logical sequence address moment-to-moment Earth-motion position change. Simulated/planned only: pre-results, no instrument connected." },
  faraday_cage: { title: "Double Faraday Enclosure ×2 (planned)", desc: "Each of the two identical setups is fully enclosed in two grounded Faraday layers blocking external EMI/RF noise. The single simulated shielding switch drives both platform indicators until a dual-state model exists." },
  vibration_platform: { title: "Seismic/Vibration Damping ×2 (planned)", desc: "Each controlled measurement platform sits on seismic/vibration damping decoupling it from floor vibration (seismic, footsteps, HVAC). This is not a tabletop apparatus. Simulated/planned only." },
  center_freq: { title: "Center Frequency", desc: "The median frequency of the VNA frequency sweep range. Set near ~21 kHz for primary sphere resonance." },
  sweep_points: { title: "Sweep Points", desc: "The discrete frequency points measured across the VNA frequency span. Higher points increase resolution at the cost of sweep duration." },
  ifbw: { title: "Intermediate Frequency Bandwidth", desc: "Filter bandwidth of the VNA receiver. Narrower IFBW reduces noise floor but slows down sweep time." },
  averaging: { title: "VNA Trace Averaging", desc: "Averaging multiple sweeps together to cancel out random thermal and electrical noise." },
  shutter: { title: "Laser Shutter", desc: "Safety and operational mechanical shutter controlling laser beam emission from the LDV optical head." },
  velocity_range: { title: "Velocity Range", desc: "Decoder sensitivity setting of the LDV, scaling surface displacement velocity to analog voltage output." },
  timebase: { title: "Oscilloscope Timebase", desc: "Horizontal display scale of the oscilloscope in microseconds per division." },
  v_div: { title: "Vertical Scale (V/div)", desc: "Vertical voltage sensitivity scale per display grid division on the oscilloscope." },
  roughing_pump: { title: "Roughing Pump", desc: "Mechanical vacuum pump used to evacuate the chamber from atmospheric pressure down to rough vacuum (~50 Torr)." },
  turbo_pump: { title: "Turbomolecular Pump", desc: "High-speed rotor vacuum pump used to achieve deep high-vacuum (< 1e-3 Torr) by removing residual gas molecules." },
  thermostat: { title: "Active Thermostat", desc: "Peltier and resistive heater control loop maintaining precise thermal setpoints within the chamber." },
  spatial_field: { title: "Spatial Field Analysis", desc: "Volumetric visualization workspace mapping measured resonance shifts, uncertainty, and spatial coverage across X, Y, and Z coordinates." },
  interpolation: { title: "Spatial Interpolation", desc: "Mathematical estimation of values between discrete measurement points. Requires adequate coverage before being scientifically valid." },
  isosurface: { title: "Isosurface Rendering", desc: "3D contour surfaces connecting points of equal value, such as equal resonance frequency shift (\\Delta f)." },
  roi: { title: "Region of Interest (ROI)", desc: "Sub-volume selection tool used to calculate descriptive statistics and isolate specific coordinate bounds." },
  ai_copilot: { title: "AI Laboratory Copilot", desc: "Contextual assistant monitoring experiment health, suggesting next steps, and evaluating statistical significance." },
  fault_sim: { title: "Instrument Failure Simulator", desc: "Injects realistic equipment faults (clock drift, LDV misalignment, vacuum leaks) for troubleshooting training." },
  camera_preset: { title: "Camera Preset", desc: "A ready-made viewpoint for the 3D views. Pick one (for example Inside chamber or Laser path) and the camera jumps there, so you can watch a part while you operate it. Drag and scroll still work afterwards. Presets apply to the Engineering model and the Realistic lab; the flat Engineering schematic has no camera." },
  view_mode: { title: "Viewing Mode", desc: "How the chamber walls are drawn in the 3D views: Standard (solid), Cutaway (part of the wall removed), See-through (glass) or Blueprint (technical-drawing look). The Engineering model also offers Exploded and Measurement chain." },
  scope_trigger: { title: "Oscilloscope Trigger", desc: "The rule that decides where a wave starts on the screen. When the signal crosses the trigger level in the chosen direction, the scope starts drawing, so repeating waves sit still instead of sliding. Auto keeps drawing even without a trigger, Normal waits for one, Single captures once." },
  ldv_scan: { title: "3D Scan (LDV)", desc: "A timed job in which the scanning mirrors steer the laser spot over the sphere and the vibrometer measures the velocity of each point. When it finishes, the Scan results panel shows a rotating 3D sphere, a surface map and the numbers." },
  ldv_mode_shape: { title: "Mode Shape", desc: "The pattern of in-and-out movement over the whole sphere surface at one resonance. Where the surface moves a lot is an antinode; where it stays still is a node. The mode shape tells you which vibration the VNA is exciting." },
  operator_profile: { title: "Operator Profile", desc: "Your name, nickname and initials. Initials are stamped on every journal entry, alarm, notebook note and export, together with the real date and time, and Dr. Wire uses your nickname to greet you. It is stored only in this browser." },
  live_operation: { title: "Live Operation Window", desc: "An always-visible window that animates each action as it happens, highlights the equipment involved, and explains in plain English what it does and what to watch for next." },
  alert_states: { title: "Running / Stuck / Error / Needs attention", desc: "The four animated alert words. Running: the part is working. Stuck: it started something that cannot continue until you fix a blocker (for example pumping with the door open). Error: a fault or critical alarm. Needs attention: it works, but something should be checked (shielding off, calibration expired)." },
  fft_window: { title: "FFT Window Function", desc: "Time weighting applied before the FFT (Hanning, Flat top, Blackman-Harris, Rectangular, Exponential). Shapes the trade-off between frequency sharpness (leakage) and amplitude accuracy." },
  coherence: { title: "Coherence (γ²)", desc: "From 0 to 1: how much of the measured surface motion is linearly caused by the generator drive signal. Low coherence indicates floor noise, dropout, or non-linear rattle." },
  speckle_tracking: { title: "Speckle Tracking", desc: "PSV signal optimization that steers or locks onto bright laser speckle grains on rough copper, greatly reducing signal dropouts at the cost of extra scan time." },
  signal_generator: { title: "Internal Signal Generator", desc: "Built-in PSV Front-End excitation source (Periodic chirp, Burst chirp, White noise, Pseudo random, Sine, Sine sweep) feeding the RF/piezo driver and providing the phase reference." },
  tracking_filter: { title: "Decoder Tracking Filter", desc: "Adaptive IF bandpass filter around the Doppler carrier that suppresses brief dropouts and noise spikes during scanning." },
  geometry_scan: { title: "Geometry Scan Unit (PSV-G-500)", desc: "Integrated 660–680 nm rangefinder laser that measures the 3D surface mesh of the sphere to verify centring and align the 3-head coordinate frame." },
  ldv_macro: { title: "LDV Test Queue & Macros", desc: "Unattended sequence of LDV scans, auto-align steps, settling waits, and baseline snapshots — including a single macro that runs all 13 tests in order." },
  overdrive: { title: "Resonance Overdrive & Locational State Lab", desc: "Ultra-precise multi-tone PZT-8 excitation, L-type LC impedance matching, orthogonal EM phase coupling, and 3D SLDV locational-state observer modeled on Protocol LOC-1." }
};

const TUTORIAL_VIDEOS = [
  { id: "AQlMOrKsH54", title: "Vector Network Analyzer Principles & LCR Measurement", speaker: "The Signal Path", duration: "22:37", desc: "Detailed breakdown of S-parameters, reflection coefficients, and how high-precision analyzers characterize complex resonance." },
  { id: "Sb3q8f0NBZc", title: "Back to Basics: What is a VNA?", speaker: "w2aew", duration: "16:49", desc: "Introductory tutorial explaining forward and reflected power waves, calibration planes, and Smith charts." },
  { id: "yRxYIfZUxW8", title: "Basic Principles of Laser Doppler Vibrometry", speaker: "Polytec", duration: "1:22", desc: "Animated guide on how laser interferometry measures micro-vibrations and surface displacement velocity without physical contact." },
  { id: "XOv1howMYs8", title: "Precision Measurement: How to Use an Oscilloscope", speaker: "Rohde & Schwarz", duration: "0:12", desc: "Quick technical demonstration of time-domain signal triggering, vertical scaling, and noise artifact isolation." },
  { id: "9z12l35OC1Q", title: "Laser Vibration Measurements in Metrology", speaker: "Polytec", duration: "5:14", desc: "In-depth overview of why non-contact optical sensing is critical for isolating delicate modal analysis from mechanical damping." }
];

const planPointCount = s => { const e = s.experiment, step = Number(e.step); return Number.isFinite(step) && step > 0 ? Math.floor(Math.abs(Number(e.stop) - Number(e.start)) / step) + 1 : 0; };
const CHALLENGES = [
  { id: "c1", title: "60 Hz EMI Diagnosis", desc: "A 60 Hz interference source has appeared on the oscilloscope. Diagnose and resolve it using environmental shielding controls.", page: "chamber", check: s => s.chamber.faraday === true && s.scope.power === true },
  { id: "c2", page: "chamber", title: "Resonant Peak Optimization", desc: "The resonant peak is currently broad (low Q-factor). Improve the Q-factor to >4000 by altering chamber vacuum conditions.", check: s => s.chamber.pressure < 1e-3 },
  { id: "c3", page: "clock", title: "Clock Lock Restoration", desc: "The system is running on internal reference. Power on the Rubidium Clock and wait for the system to achieve an external lock.", check: s => s.clock.locked },
  { id: "c4", title: "Blind Repeat Validation", desc: "Configure a scan plan with at least 5 points, randomized order, and enabled blind model ground truth.", page: "runs", check: s => planPointCount(s) >= 5 && s.experiment.randomized === true && s.model.hiddenTruth === true },
  { id: "c5", page: "chamber", title: "Thermal Stability Check", desc: "Achieve millikelvin thermal stability where the temperature setpoint matches current chamber temperature within 0.03°C.", check: s => Math.abs(s.chamber.temperature - s.chamber.targetTemp) < 0.03 }
];

const PROCEDURE_STEPS = [
  { step: 1, title: "Initialize Facility Power", desc: "Turn on the 'MAIN BREAKER' in the top right corner. This provides AC power to instrument racks and environmental controls.", badge: "Vacuum Operator" },
  { step: 2, title: "Lock Master Clock", desc: "Open the 'SRS FS725 Rb Clock' panel. Turn the POWER on. Wait for the WARMUP sequence to complete and the LOCKED indicator to turn green.", badge: "Frequency Reference Specialist" },
  { step: 3, title: "Evacuate Chamber", desc: "Open the '3D Env Chamber' panel. Start the ROUGHING PUMP. Once pressure drops below 50 Torr, engage the TURBO PUMP to reach deep vacuum.", badge: "Vacuum Operator" },
  { step: 4, title: "Configure VNA", desc: "Open 'Keysight E5080B VNA'. Turn Power ON. Enable RF output. Trigger a continuous sweep to observe the baseline S11 resonance near ~21 kHz.", badge: "VNA Calibration Tech" },
  { step: 5, title: "Engage LDV", desc: "Open 'Polytec PSV-500 LDV'. Click 'OPEN SHUTTER' to enable the laser. Observe structural displacement data alignment.", badge: "LDV Alignment Tech" },
  { step: 6, title: "Test Location Variable", desc: "Return to '3D Env Chamber'. Use the Precision XYZ Stage sliders to alter sphere coordinates. Observe how spatial shifts impact resonance.", badge: "Location Variable Investigator" }
];

// Lets the 3D lab's technician reach UI-only helpers (downloads, a single VNA sweep) that live in the main component.
const labHelpersRef: { current: { performSweep?: () => void; exportCsv?: () => void; exportJson?: () => void } | undefined } = { current: undefined };

const savedDifficulty = () => {
  try { const level = typeof window === 'undefined' ? null : localStorage.getItem('sphere.difficulty'); return isDifficulty(level) ? level : null; } catch { return null; }
};
const initialState = {
  protocol: { dataOrigin: "SYNTHETIC", osfStrict: false, alpha: 0.05, separationM: 0.4 },
  overdrive: { armed: false, engaged: false, regime: "loc1_coupling", primaryFreqHz: BASE_FREQUENCY, driveVrms: 85, emCouplingPct: 75, overwhelmDb: 0, deltaLambda: 0, locationalState: "STANDBY", dispTotalNm: 0, s11Db: -28.5 },
  macro: { status: "idle", message: "", startedAt: null as number | null, ldvScanId: null as string | null, result: null as any },
  facility: { power: false, speed: 1, simulationTime: 0, seededNoise: true, seed: 73421, mode: "training" },
  clock: { power: false, warmup: 0, locked: false, holdover: false, externalRef: true, distributionAmplifier: true, cableFault: false, timeSinceLock: 0 },
  chamber: {
    targetTemp: 20.0, temperature: 22.0, pressure: 760, vent: true, roughing: false,
    turbo: false, turboRpm: 0, roughingRpm: 0, pumpPhase: "vented", pumpPhaseTime: 0, pressureRate: 0, thermostat: true, faraday: true, isolation: true, doorOpen: false
  },
  stage: { x: 0.0, y: 0.0, z: 0.0, actualX: 0.0, actualY: 0.0, actualZ: 0.0, vx: 0, vy: 0, vz: 0, homed: true, moving: false, settling: false, settleTime: 0, clampActive: false, motionId: 0, lastCompletedMotionId: 0 },
  vna: {
    role: "Exploratory Electromagnetic Diagnostic",
    power: false, rf: false, continuous: true, sweepMode: "continuous", triggerMode: "internal",
    center: BASE_FREQUENCY, span: 500, startFrequency: 20750, stopFrequency: 21250,
    points: 401, ifbw: 100, sourcePowerDbm: -10, averagingEnabled: false, averagingCount: 4, averageProgress: 0,
    calibrated: false, calibrationType: "none", calibrationTime: null, calibrationAgeSeconds: 0,
    trace: [], reference: [], markers: [], traceMath: "live", sweeping: false
  },
  ldv: {
    scanPhase: 0, opticalQuality: 100, laserReturn: 0,
    power: false, shutter: false, range: "20 mm/s/V", filter: "10 MHz", grid: 64,
    laserPower: 50, focus: 0, alignmentX: 0, alignmentY: 0, opticalReturn: 85,
    signalQuality: "good", decoderLocked: true, measurementMode: "velocity",
    scanPattern: "grid", scanProgress: 0, scanActive: false, modeShapeData: [],
    mode: "2,0", scanScenario: "modemap", scanTitle: "", scanId: null as string | null, scanDone: 0, scanTotal: 0, scanStalled: false, scanStalledReason: "",
    scanResult: null as any, scanHistory: [] as any[], scanNew: false, scanCount: 0, reference: null as any,
    // Polytec-style acquisition settings, test queue and macro run (see features/ldvModel.ts and features/ldvQueue.ts)
    highpass: LDV_DEFAULTS.highpass, tracking: LDV_DEFAULTS.tracking, window: LDV_DEFAULTS.window, fftLines: LDV_DEFAULTS.fftLines, bandwidth: LDV_DEFAULTS.bandwidth,
    averages: LDV_DEFAULTS.averages, avgMode: LDV_DEFAULTS.avgMode, trigger: LDV_DEFAULTS.trigger, genOn: LDV_DEFAULTS.genOn, genType: LDV_DEFAULTS.genType, genAmp: LDV_DEFAULTS.genAmp,
    enhance: LDV_DEFAULTS.enhance, speckle: LDV_DEFAULTS.speckle, coherenceOpt: LDV_DEFAULTS.coherenceOpt,
    queue: [] as any[], queueRun: null as any
  },
  scope: {
    power: false, running: true, timebase: 10, scale: 0.5,
    triggerMode: "edge", triggerSource: "CH1", triggerLevel: 0, triggerSlope: "rising", holdMode: "auto", acquisitionMode: "sample",
    channels: {
      ch1: { enabled: true, scale: 0.5, offset: 0, coupling: "DC", source: "rf_monitor" },
      ch2: { enabled: true, scale: 0.2, offset: 0, coupling: "AC", source: "ldv_output" },
      ch3: { enabled: false, scale: 1, offset: 0, coupling: "DC", source: "clock_reference" },
      ch4: { enabled: false, scale: 1, offset: 0, coupling: "DC", source: "environmental_probe" }
    },
    trace: [], fftEnabled: false, cursorA: null, cursorB: null,
    channelTraces: { ch1: [], ch2: [], ch3: [], ch4: [] }, measure: { ch1: null, ch2: null, ch3: null, ch4: null }, triggerState: "stopped", acqCount: 0, sampleRate: 0,
    bootProgress: 0, booting: false, scenario: null as string | null, persist: false, math: "off", fftChannel: "ch1", showMeasure: true
  },
  model: {
    location: true, temperature: true, pressure: true, rfNoise: true, vibration: true,
    clockDrift: true, fixtureDrift: false, hiddenTruth: false
  },
  spatialView: {
    metric: "frequencyShift", referenceMode: "center", rendering: "points",
    interpolation: "none", colorScale: "diverging", lockScale: false,
    activeSlice: { x: 0, y: 0, z: 0 }
  },
  failures: { clockDrift: false, ldvMisalign: false, vacuumLeak: false, emiSpike: false, stageBacklash: false },
  experiment: { scanActive:false, scanPaused:false, scanProgress:0, scanPath:[], currentScanIndex:0, scanStep:"idle", scanRecordBaseline:0, heatmapPulse:false, scanMessage:"Ready", adaptiveRescan:true, maxRescans:2, rescanCounts:{}, qualityResults:{}, acceptedPoints:0, suspectPoints:0, failedPoints:0, adaptiveMessage:"Quality gate ready",
    contract: null as RunContract | null, planErrors: [] as readonly PlanIssue[], scanRecordIdBeforeAcquire: null as string | null, captureCount: 0, planSeed: 73421,
    id: null, active: false, axis: "x", start: -20, stop: 20,
    step: 5, repeats: 3, randomized: true, records: []
  },
  ui: { active: (typeof window !== "undefined" ? pageFromHash(window.location.hash) : null) ?? ((() => { try { return typeof localStorage !== "undefined" && localStorage.getItem('sphere.difficulty') ? "dashboard" : "mission"; } catch { return "mission"; } })()), difficulty: (() => { try { const l = typeof localStorage !== "undefined" ? localStorage.getItem('sphere.difficulty') : null; return l && ["Beginner","Novice","Advanced","Expert","Full Simulation"].includes(l) ? l : "Beginner"; } catch { return "Beginner"; } })(), modal: null, alarmsOpen: false, helpModal: null, glossaryOpen: false, manualOpen: false, peerModal: false, videoModal: false, activeVideo: TUTORIAL_VIDEOS[0], confirmModal: null, validatorModalOpen: false, wizardOpen: false, cmdPaletteOpen: false, navCollapsed: false, calModalOpen: false },
  notebook: [],
  operator: { ...EMPTY_OPERATOR },
  faultDrill: { hiddenKey: null, revealed: false, startedAt: null },
  badges: [],
  activeChallenge: null,
  challengePassed: {},
  peerReviewData: { clockLocked: false, pressureStable: false, tempSettled: false, randomized: false, repeats: 3, dominantUncertainty: "Thermal Drift", residualPersists: false },
  events: [],
  alarms: []
};

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
const uid = () => createIdentifier('run');
const now = () => new Date().toLocaleTimeString();
const fmtPressure = p => p >= 10 ? `${p.toFixed(1)} Torr` : `${p.toExponential(1)} Torr`;   // pure Torr: used by simulator logic and stored notes
// Display-only formatters follow the unit chosen on the Display & Units page; the model itself stays in Torr and °C.
const fmtPressureShown = p => { const u = getUnits().pressure, v = fromTorr(p, u); return v >= 10 ? `${v.toFixed(1)} ${u}` : `${v.toExponential(1)} ${u}`; };
const fmtTemp = (c, digits = 2) => fmtTemperature(c, getUnits().temperature, digits);
// Turns a help key ("ov.*" overview terms or older glossary terms) into the entry the help dialog shows.
const resolveHelp = (key) => {
  const e = OVERVIEW_HELP[key] || GLOSSARY[key];
  return { key, ...(e || { title: key, desc: "Detailed metrology specification and operational documentation." }) };
};

function addEvent(state, text, level: SimulationEvent['level'] = "info", subsystem = "SYSTEM", x = null, y = null, z = null, runId = null) {
  const stamp = new Date();
  const ev: SimulationEvent = {
    id: createIdentifier('event'),
    time: stamp.toLocaleTimeString(),
    iso: stamp.toISOString(),
    date: stamp.toLocaleDateString(),
    operator: operatorTag(state.operator),
    simulationTime: Math.floor(state.facility.simulationTime),
    subsystem,
    text,
    level,
    x, y, z,
    runId: runId || state.experiment.id
  };
  return { ...state, events: [ev, ...state.events].slice(0, 200) };
}

function addAlarm(state, text, severity = "warning") {
  if (state.alarms.some(a => a.text === text && !a.acknowledged)) return state;
  const stamp = new Date();
  const alarm = { id: Math.random(), time: stamp.toLocaleTimeString(), iso: stamp.toISOString(), date: stamp.toLocaleDateString(), operator: operatorTag(state.operator), text, severity, acknowledged: false };
  return { ...state, alarms: [alarm, ...state.alarms].slice(0, 60) };
}

function getMeasurementValidation(state) {
  const clockLocked = state.facility.power && state.clock.power && state.clock.locked && !state.clock.cableFault && !state.clock.holdover && state.clock.distributionAmplifier !== false && !state.failures.clockDrift;
  const pressurePass = state.chamber.pressure < 1e-3 && !state.failures.vacuumLeak;
  const tempDiff = Math.abs(state.chamber.temperature - state.chamber.targetTemp);
  const tempPass = tempDiff < 0.03;
  const faradayPass = state.chamber.faraday && !state.failures.emiSpike;
  const isolationPass = state.chamber.isolation;
  const stagePass = !state.stage.moving && !state.stage.settling && !state.stage.clampActive && (state.stage.positionError ?? 0) < 0.075;
  const vnaCalibPass = state.vna.calibrated && state.vna.calibrationAgeSeconds < 3600;

  const rules = [
    {
      rule: "Rubidium reference locked",
      status: clockLocked ? "Pass" : "Fail",
      details: clockLocked ? "External 10 MHz reference synchronized" : "Internal VNA reference is active"
    },
    {
      rule: "Pressure below threshold",
      status: pressurePass ? "Pass" : "Fail",
      details: `${fmtPressure(state.chamber.pressure)} (Target < 1e-3 Torr)`
    },
    {
      rule: "Thermal stability",
      status: tempPass ? "Pass" : tempDiff < 0.1 ? "Warning" : "Fail",
      details: tempPass ? "Within 0.03°C of setpoint" : `${tempDiff.toFixed(3)} °C from setpoint (settling)`
    },
    {
      rule: "Faraday shielding",
      status: faradayPass ? "Pass" : "Fail",
      details: faradayPass ? "Cage is active and grounded" : "External EMI intrusion detected"
    },
    {
      rule: "Vibration isolation",
      status: isolationPass ? "Pass" : "Fail",
      details: isolationPass ? "Pneumatic dampeners floating" : "Isolation platform bypassed"
    },
    {
      rule: "Stage motion & clamp",
      status: stagePass ? "Pass" : "Fail",
      details: stagePass ? "Position settled and clamp released" : "Stage moving or mechanical clamp engaged"
    },
    {
      rule: "VNA calibration",
      status: vnaCalibPass ? "Pass" : "Warning",
      details: vnaCalibPass ? `Valid (${state.vna.calibrationType})` : "Uncalibrated or expired calibration state"
    },
    { rule: "Facility power & chamber sealed", status: state.facility.power && !state.chamber.doorOpen && !state.chamber.vent ? "Pass" : "Fail", details: !state.facility.power ? "Facility power off" : state.chamber.doorOpen ? "Chamber door open" : state.chamber.vent ? "Vent open" : "Power on, door sealed, vent closed" },
    { rule: "VNA power & RF", status: state.vna.power && state.vna.rf ? "Pass" : "Fail", details: state.vna.power && state.vna.rf ? "VNA on, RF output on" : "VNA or RF output off" },
    { rule: "LDV optical return", status: state.ldv.power && state.ldv.shutter && !state.failures.ldvMisalign && (state.ldv.opticalQuality ?? 0) >= 60 ? "Pass" : "Fail", details: !state.ldv.power ? "LDV off" : !state.ldv.shutter ? "Shutter closed" : state.failures.ldvMisalign ? "LDV misaligned" : `Optical return ${Math.round(state.ldv.opticalQuality ?? 0)}% (need ≥60%)` },
    { rule: "Oscilloscope running", status: state.scope.power && !state.scope.booting && state.scope.running ? "Pass" : "Fail", details: !state.scope.power ? "Scope off" : state.scope.booting ? "Scope booting" : !state.scope.running ? "Scope stopped" : "Scope running" },
    { rule: "No active faults", status: !state.failures.emiSpike && !state.failures.ldvMisalign && !state.failures.stageBacklash ? "Pass" : "Fail", details: state.failures.emiSpike ? "EMI fault active" : state.failures.ldvMisalign ? "LDV misalignment fault" : state.failures.stageBacklash ? "Stage backlash fault" : "No EMI/LDV/backlash faults" }
  ];

  const hasFail = rules.some(r => r.status === "Fail");
  const hasWarn = rules.some(r => r.status === "Warning");
  const overall = hasFail ? "INVALID" : hasWarn ? "SUSPECT" : "VALID";

  return { overall, rules };
}

function evaluateScanRecord(record,state){
  const checks=[
    {id:"record_valid",pass:record.valid===true,weight:3,label:"Measurement validity"},
    {id:"fit",pass:record.fit?.ok!==false,weight:3,label:"Resonance fit converged"},
    {id:"uncertainty",pass:Number(record.uncertaintyHz)<=1,weight:2,label:"Uncertainty ≤ 1 Hz"},
    {id:"clock",pass:record.clockLocked===true,weight:3,label:"Clock locked"},
    {id:"calibration",pass:record.vnaCalibrated===true,weight:2,label:"VNA calibrated"},
    {id:"shield",pass:record.faradayEnabled===true,weight:2,label:"Faraday enabled"},
    {id:"isolation",pass:record.isolationEnabled===true,weight:2,label:"Isolation enabled"},
    {id:"ldv",pass:Number(record.ldvSignal)>=60,weight:1,label:"LDV return ≥ 60%"},
    {id:"stage",pass:(state.stage.positionError??0)<.075,weight:3,label:"Stage within tolerance"}
  ];
  const failed=checks.filter(c=>!c.pass),score=Math.round(100*(checks.reduce((a,c)=>a+(c.pass?c.weight:0),0)/checks.reduce((a,c)=>a+c.weight,0)));
  const critical=failed.some(c=>["clock","stage","record_valid","fit"].includes(c.id));
  return {status:failed.length===0?"accepted":critical||score<70?"failed":"suspect",score,checks,failed:failed.map(c=>c.id),reason:failed.map(c=>c.label).join(", ")||"All quality checks passed"};
}

function csvEscape(v){const t=String(v??"");return /[",\n]/.test(t)?`"${t.replace(/"/g,'""')}"`:t;}
function downloadBlob(blob,filename){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function buildQualitySummary(experiment){const entries=Object.entries((experiment.qualityResults||{}) as Record<string, ReturnType<typeof evaluateScanRecord>>).map(([point,result])=>({point:Number(point)+1,...result,retries:experiment.rescanCounts?.[point]||0}));const total=entries.length,accepted=entries.filter(x=>x.status==="accepted").length,suspect=entries.filter(x=>x.status==="suspect").length,failed=entries.filter(x=>x.status==="failed").length;return {runId:experiment.id||null,total,accepted,suspect,failed,acceptanceRate:total?Math.round(accepted*100/total):0,maxRescans:experiment.maxRescans??0,adaptiveRescan:experiment.adaptiveRescan!==false,results:entries};}
function exportQualityJson(experiment){downloadBlob(new Blob([JSON.stringify(buildQualitySummary(experiment),null,2)],{type:"application/json"}),`${experiment.id||"sphere"}-quality-summary.json`);}
function exportQualityCsv(experiment){const q=buildQualitySummary(experiment),rows=[["point","status","score","retries","failed_checks","reason"],...q.results.map(x=>[x.point,x.status,x.score,x.retries,(x.failed||[]).join("|"),x.reason])];downloadBlob(new Blob([rows.map(r=>r.map(csvEscape).join(",")).join("\n")],{type:"text/csv;charset=utf-8"}),`${experiment.id||"sphere"}-quality-results.csv`);}

function createSerpentineScanPlan(){const v=[-20,-10,0,10,20],out=[];v.forEach((y,row)=>{const xs=row%2?[...v].reverse():v;xs.forEach(x=>out.push({x,y,z:0,kind:(x===0&&y===0)?"reference":"measurement"}))});return out;}

function getAxisPlanInput(state) {
  return {
    axis: state.experiment.axis, start: state.experiment.start, stop: state.experiment.stop,
    step: state.experiment.step, repeats: state.experiment.repeats, randomized: state.experiment.randomized,
    seed: state.experiment.planSeed ?? state.facility.seed,
    anchor: { x: state.stage.actualX ?? state.stage.x, y: state.stage.actualY ?? state.stage.y, z: state.stage.actualZ ?? state.stage.z },
  };
}

const FAULT_CATALOG = {
  clockDrift: { title: "Rubidium clock drift", symptoms: "Reference reports unlocked, VNA peak wanders, clock-noise term rises.", fix: "Check the Reference Clock panel and Validation rules; clear the drift fault and confirm lock before measuring." },
  ldvMisalign: { title: "LDV misalignment", symptoms: "Optical return and signal quality drop; scan data becomes patchy.", fix: "Re-align LDV X/Y and refocus; verify optical quality recovers." },
  vacuumLeak: { title: "Vacuum leak", symptoms: "Pressure rises again after pumping; turbo cannot hold deep vacuum.", fix: "Watch the pressure rate on the Chamber panel; the leak must be cleared before pressure can drop below 1e-3 Torr." },
  emiSpike: { title: "EMI spike", symptoms: "Strong interference tone on the scope and elevated VNA noise even with the Faraday cage on.", fix: "Inspect the scope FFT; shielding alone will not fix an active source, so clear the fault." },
  stageBacklash: { title: "Stage backlash", symptoms: "XYZ stage never fully settles; small jitter on actual position; LDV quality dips.", fix: "Compare commanded vs actual position and wait for settle before recording." }
};

function getCopilotAdvice(state, validation) {
  const tips = [];
  const push = (priority, title, body, tab) => tips.push({ priority, title, body, tab });
  if (!state.facility.power) { push(0, "Close the main breaker", "Nothing else can run until facility AC is online.", "dashboard"); return tips; }
  if (!state.clock.power) push(1, "Power the Rubidium clock", "Without an external 10 MHz lock, every measurement is flagged invalid.", "clock");
  else if (!state.clock.locked) push(1, "Wait for clock lock", `Warm-up is in progress (${Math.round(state.clock.warmup || 0)}s). Do not record until LOCKED.`, "clock");
  if (state.chamber.pressure >= 1e-3) push(2, "Pump the chamber down", `Pressure is ${fmtPressure(state.chamber.pressure)}; target is below 1e-3 Torr. ${state.chamber.roughing ? (state.chamber.pressure < 50 && !state.chamber.turbo ? "Roughing is below 50 Torr, so engage the turbo pump." : "Roughing pump is running.") : "Start the roughing pump first."}`, "chamber");
  const tempDiff = Math.abs(state.chamber.temperature - state.chamber.targetTemp);
  if (tempDiff >= 0.03) push(3, "Let temperature settle", `${tempDiff.toFixed(3)} °C from setpoint; needs under 0.03 °C.${state.chamber.thermostat ? "" : " The thermostat is off, so enable it."}`, "chamber");
  if (!state.chamber.faraday) push(2, "Enable the Faraday cage", "RF noise is contaminating the S11 trace.", "chamber");
  if (!state.chamber.isolation) push(2, "Re-enable vibration isolation", "LDV and scope noise are elevated while the platform is bypassed.", "chamber");
  if (!state.vna.power) push(4, "Power the VNA", "Turn on power and RF output to see the S11 resonance.", "vna");
  else if (!state.vna.calibrated) push(4, "Calibrate the VNA", "Run a calibration over the current span (calibration is invalidated when the span changes).", "vna");
  else if (state.vna.calibrationAgeSeconds >= 3600) push(4, "Calibration expired", "Calibration is over 1 hour old. Recalibrate.", "vna");
  if (state.stage.moving || state.stage.settling) push(5, "Wait for stage to settle", "Recording during motion adds position error.", "chamber");
  if (!state.ldv.power || !state.ldv.shutter) push(6, "Prepare the LDV", "Power it on and open the shutter if you need structural displacement data.", "ldv");
  const active = Object.keys(state.failures).filter(k => state.failures[k]);
  if (active.length && !(state.faultDrill?.hiddenKey && !state.faultDrill.revealed)) active.forEach(k => push(1, `Active fault: ${FAULT_CATALOG[k]?.title || k}`, FAULT_CATALOG[k]?.fix || "Clear this fault.", "faults"));
  const recs = state.experiment.records || [];
  if (recs.length === 0 && tips.length === 0) push(7, "Ready to measure", "All validation rules pass. Start a scan plan from Simulation Runs.", "runs");
  if (recs.length >= 3) {
    const bad = recs.filter(r => r.valid === false || r.excluded).length;
    const maxU = Math.max(...recs.map(r => Number(r.uncertaintyHz) || 0));
    if (bad / recs.length > 0.3) push(5, "Many records are invalid", `${bad} of ${recs.length} records failed validation. Check which rules were failing when they were taken.`, "runs");
    if (maxU > 1) push(6, "Uncertainty above 1 Hz", `Worst record is ${maxU.toFixed(2)} Hz. Improve lock, thermal stability or averaging, then repeat.`, "runs");
    if (recs.length < 5) push(8, "Add repeats", "Fewer than 5 records is weak for separating a location effect from drift. Randomize order and repeat.", "runs");
  }
  return tips.sort((a, b) => a.priority - b.priority);
}

function reducer(state, action) {
  switch (action.type) {
    case "START_MACRO": {
      if (state.macro.status === "preparing" || state.macro.status === "scanning") return state;
      const blockingFaults = Object.keys(state.failures).filter(key => state.failures[key]);
      const blocked = state.experiment.active || state.experiment.scanActive || state.ldv.scanActive ||
        state.chamber.doorOpen || state.stage.clampActive || blockingFaults.length > 0;
      if (blocked) {
        const message = state.experiment.active || state.experiment.scanActive
          ? "Stop the active experiment before starting a macro."
          : state.ldv.scanActive
            ? "Wait for the active LDV scan to finish before starting a macro."
            : state.chamber.doorOpen || state.stage.clampActive
              ? "Close the chamber door and release the stage clamp before starting a macro."
              : `Clear active faults before starting a macro: ${blockingFaults.map(key => FAULT_CATALOG[key]?.title || key).join(", ")}.`;
        return addEvent({ ...state, macro: { ...state.macro, status: "blocked", message } }, `Macro not started: ${message}`, "warning", "RESEARCH");
      }
      const macro = { status: "preparing", message: "Preparing instruments; waiting for stable, valid conditions.", startedAt: state.facility.simulationTime, ldvScanId: null, result: null };
      return addEvent({
        ...state,
        macro,
        facility: { ...state.facility, power: true },
        clock: { ...state.clock, power: true },
        chamber: { ...state.chamber, vent: false, roughing: true, turbo: true, thermostat: true, faraday: true, isolation: true },
        vna: { ...state.vna, power: true, rf: true, calibrated: true, calibrationType: "SOLT 1-Port", calibrationTime: new Date().toLocaleTimeString(), calibrationAgeSeconds: 0 },
        scope: { ...state.scope, power: true, running: true },
        ldv: { ...state.ldv, power: true, shutter: true, grid: 16 },
        experiment: { ...state.experiment, axis: "x", start: -20, stop: 20, step: 10, repeats: 1, randomized: true }
      }, "One-click laboratory macro started: preparing the chamber, reference, instruments and acquisition plan.", "info", "RESEARCH");
    }
    case "CANCEL_MACRO": {
      if (state.macro.status !== "preparing" && state.macro.status !== "scanning") return state;
      const experiment = {
        ...state.experiment,
        contract: state.experiment.contract ? { ...state.experiment.contract, status: "cancelled" } : null,
        active: false, scanActive: false, scanPaused: false, scanStep: "idle", scanMessage: "Macro cancelled"
      };
      const ldv = state.ldv.scanActive
        ? { ...state.ldv, scanActive: false, scanProgress: 0, scanDone: 0, scanStalled: false, scanStalledReason: "" }
        : state.ldv;
      return addEvent({ ...state, experiment, ldv, macro: { ...state.macro, status: "cancelled", message: "Macro cancelled by operator." } }, "Laboratory macro cancelled by operator.", "warning", "RESEARCH");
    }
    case "COMPLETE_MACRO": {
      if (state.macro.status !== "scanning" || state.experiment.contract?.status !== "completed" ||
          state.ldv.scanActive || state.ldv.scanResult?.id !== state.macro.ldvScanId) return state;
      const records = state.experiment.records.filter(record => record.runId === state.experiment.id);
      const validRecords = records.filter(record => record.valid === true && !record.excluded).length;
      const result = {
        runId: state.experiment.id,
        records: records.length,
        validRecords,
        validation: action.validation,
        ldvVerdict: state.ldv.scanResult.verdict
      };
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tag: "result",
        time: new Date().toLocaleString(),
        operator: operatorTag(state.operator),
        simTime: Math.floor(state.facility.simulationTime),
        text: `One-click macro complete. Run ${result.runId} recorded ${result.records} VNA measurement${result.records === 1 ? "" : "s"} (${result.validRecords} valid); LDV 3D scan verdict: ${result.ldvVerdict}. Final validation: ${result.validation}.`,
        snapshot: {
          f0Hz: Number(trueFrequency(state).toFixed(3)),
          tempC: Number(state.chamber.temperature.toFixed(3)),
          pressure: fmtPressure(state.chamber.pressure),
          clockLocked: state.clock.locked,
          validation: result.validation,
          stage: [state.stage.actualX ?? state.stage.x, state.stage.actualY ?? state.stage.y, state.stage.actualZ ?? state.stage.z].map(value => Number(value.toFixed(2)))
        }
      };
      return addEvent({
        ...state,
        macro: { ...state.macro, status: "completed", message: "All macro steps completed; results are saved in Runs and the Notebook.", result },
        notebook: [entry, ...state.notebook].slice(0, 300)
      }, `Laboratory macro completed: ${result.records} VNA records (${result.validRecords} valid) and LDV scan ${result.ldvVerdict}.`, "info", "RESEARCH");
    }
    case "POWER": {
      if (!action.value) return addEvent({ ...initialState, ui: { ...initialState.ui, difficulty: state.ui.difficulty }, notebook: state.notebook, operator: state.operator, protocol: state.protocol, faultDrill: initialState.faultDrill, facility: { ...initialState.facility, power: false } }, "MAIN BREAKER opened; all instrument states reset.", "warning", "SYSTEM");
      return addEvent({ ...state, facility: { ...state.facility, power: true } }, "MAIN BREAKER closed; facility AC online.", "info", "SYSTEM");
    }
    case "SET_MODE": {
      return addEvent({ ...state, facility: { ...state.facility, mode: action.mode } }, `Facility operating mode changed to: ${action.mode.toUpperCase()}`, "info", "SYSTEM");
    }
    case "CHALLENGE_START": {
      const id = action.id, passed = { ...state.challengePassed }; delete passed[id];
      const base = { ...state, activeChallenge: id, challengePassed: passed, facility: { ...state.facility, power: true } };
      const setup = {
        c1: { ...base, chamber: { ...state.chamber, faraday: false }, scope: { ...state.scope, power: true, running: true } },
        c2: { ...base, chamber: { ...state.chamber, vent: true, roughing: false, turbo: false, pressure: 760 } },
        c3: { ...base, clock: { ...state.clock, power: false, locked: false, warmup: 0, holdover: false } },
        c4: { ...base, experiment: { ...state.experiment, start: -20, stop: 20, step: 20, randomized: false }, model: { ...state.model, hiddenTruth: false } },
        c5: { ...base, chamber: { ...state.chamber, thermostat: true, targetTemp: Math.round((state.chamber.temperature + 2) * 10) / 10 } },
      }[id] || base;
      return addEvent(setup, `Challenge started (${id}). The fault condition has been set up; solve it with the instrument controls.`, "info", "LEARN");
    }
    case "CHALLENGE_RESET": {
      const passed = { ...state.challengePassed }; delete passed[action.id];
      return addEvent({ ...state, activeChallenge: state.activeChallenge === action.id ? null : state.activeChallenge, challengePassed: passed }, "Challenge reset; its solved latch was cleared.", "info", "LEARN");
    }
    case "CHALLENGE_COMPLETE": {
      if (state.activeChallenge !== action.id || state.challengePassed[action.id]) return state;
      return addEvent({ ...state, challengePassed: { ...state.challengePassed, [action.id]: true } }, `Challenge solved (${action.id}).`, "info", "LEARN");
    }
    case "PATCH": {
      // Numeric guards: reject NaN/Infinity and clamp known fields, whichever
      // input produced the patch, so a bad keystroke can never poison state.
      const RANGES = { vna: { center: [1000, 1000000], span: [10, 200000], startFrequency: [0, 1000000], stopFrequency: [0, 1000000], ifbw: [1, 100000], points: [101, 1001], sourcePowerDbm: [-30, 10], averagingCount: [1, 64] },
        chamber: { targetTemp: [-10, 60] }, stage: { x: [-35, 35], y: [-35, 35], z: [-35, 35] },
        experiment: { start: [-35, 35], stop: [-35, 35], step: [0.5, 70], repeats: [1, 20] } };
      const patch = { ...action.patch }, ranges = RANGES[action.domain] || {};
      for (const key of Object.keys(patch)) {
        if (typeof patch[key] === "number" && !Number.isFinite(patch[key])) { delete patch[key]; continue; }
        if (ranges[key] && patch[key] !== undefined) patch[key] = Number.isFinite(Number(patch[key])) ? clamp(Number(patch[key]), ranges[key][0], ranges[key][1]) : state[action.domain][key];
      }
      if (action.domain === "vna" && patch.points !== undefined) patch.points = Math.round(patch.points);
      if (action.domain === "vna" && patch.averagingCount !== undefined) patch.averagingCount = Math.round(patch.averagingCount);
      const next = { ...state, [action.domain]: { ...state[action.domain], ...patch } };
      if (action.domain === "experiment" && ["axis", "start", "stop", "step", "repeats", "randomized", "planSeed"].some(key => key in patch)) next.experiment.planErrors = [];
      if (action.domain === "vna" && state.vna.calibrated) {
        if (["center", "span", "startFrequency", "stopFrequency"].some(key => patch[key] !== undefined && patch[key] !== state.vna[key])) {
          next.vna.calibrated = false;
          return addAlarm(next, "VNA calibration invalidated due to frequency span modification.", "warning");
        }
      }
      return next;
    }
    case "SET_UI": return { ...state, ui: { ...state.ui, ...action.patch } };
    case "OVERDRIVE_PATCH": return { ...state, overdrive: { ...(state.overdrive || initialState.overdrive), ...action.patch } };
    case "SET_DATA_ORIGIN": {
      if (!["SYNTHETIC", "IMPORTED", "LIVE QUALIFIED"].includes(action.origin)) return state;
      if (action.origin === "LIVE QUALIFIED") return addEvent({ ...state, protocol: { ...state.protocol, dataOrigin: "SYNTHETIC" } }, "Live-qualified origin is unavailable in this simulator; retaining SYNTHETIC designation.", "warning", "SYSTEM");
      return { ...state, protocol: { ...state.protocol, dataOrigin: action.origin } };
    }
    case "SET_OPERATOR": {
      const operator = sanitizeProfile(action.profile);
      if (action.silent) return { ...state, operator };
      return addEvent({ ...state, operator }, hasOperator(operator) ? `Operator on duty: ${operatorFullName(operator)} [${operatorTag(operator)}].` : "Operator profile cleared.", "info", "SYSTEM");
    }
    case "SCOPE_AUTOSET": {
      if (!state.scope.power) return addAlarm(state, "Autoset ignored: the oscilloscope is off.", "warning");
      const a = autoset(state, trueFrequency(state)), channels = { ...state.scope.channels };
      for (const id of Object.keys(channels)) channels[id] = { ...channels[id], ...a.channels[id] };
      return addEvent({ ...state, scope: { ...state.scope, timebase: a.timebase, channels, triggerSource: a.triggerSource, triggerLevel: a.triggerLevel, scale: channels.ch1.scale, holdMode: "auto", running: true } }, `Oscilloscope autoset: ${a.timebase} µs/div, trigger ${a.triggerSource} at ${a.triggerLevel} V.`, "info", "SCOPE");
    }
    case "SCOPE_SCENARIO": {
      const sc = SCOPE_SCENARIO_BY_ID[action.id];
      if (!sc) return state;
      return addEvent({ ...state, scope: { ...state.scope, ...scenarioPatch(state, sc) } }, `Oscilloscope scenario loaded: ${sc.title}.`, "info", "SCOPE");
    }
    case "LDV_SCAN_START": {
      const l = state.ldv, scenario = LDV_SCENARIO_BY_ID[action.scenario] ? action.scenario : "modemap";
      if (!state.facility.power || !l.power) return addAlarm(state, "3D scan rejected: power on the LDV first.", "warning");
      if (!l.shutter) return addAlarm(state, "3D scan rejected: open the laser shutter first.", "warning");
      if (state.chamber.doorOpen) return addAlarm(state, "3D scan rejected: close the chamber door (laser interlock).", "critical");
      if (LDV_SCENARIO_BY_ID[scenario]?.needsGenerator && l.genOn === false) return addAlarm(state, "3D scan rejected: switch the signal generator on first.", "warning");
      if (l.scanActive) return addAlarm(state, "A 3D scan is already running.", "warning");
      const total = scanPointTotal(scenario, l.grid), title = LDV_SCENARIO_BY_ID[scenario].title;
      const scanId = createIdentifier("scan");
      const ldv = { ...l, scanActive: true, scanProgress: 0, scanDone: 0, scanTotal: total, scanScenario: scenario, scanTitle: title, scanId, scanStalled: false, scanStalledReason: "", scanNew: false };
      const macro = state.macro.status === "preparing" ? { ...state.macro, ldvScanId: scanId } : state.macro;
      return addEvent({ ...state, ldv, macro }, `LDV 3D scan started: ${title} (${total} points).`, "info", "LDV");
    }
    case "LDV_SCAN_CANCEL": {
      if (!state.ldv.scanActive) return state;
      const qr = state.ldv.queueRun && (state.ldv.queueRun.status === "running" || state.ldv.queueRun.status === "paused") ? { ...state.ldv.queueRun, status: "aborted", message: "the running scan was cancelled.", currentScanId: null } : state.ldv.queueRun;
      return addEvent({ ...state, ldv: { ...state.ldv, scanActive: false, scanProgress: 0, scanDone: 0, scanStalled: false, scanStalledReason: "", queueRun: qr, ...(qr !== state.ldv.queueRun ? { grid: qr.saved.grid, mode: qr.saved.mode } : {}) } }, "LDV 3D scan cancelled.", "warning", "LDV");
    }
    case "LDV_QUEUE_RUN": {
      const l = state.ldv;
      if (!state.facility.power || !l.power) return addAlarm(state, "Macro rejected: power on the LDV first.", "warning");
      if (!l.shutter) return addAlarm(state, "Macro rejected: open the laser shutter first.", "warning");
      if (state.chamber.doorOpen) return addAlarm(state, "Macro rejected: close the chamber door (laser interlock).", "critical");
      if (l.scanActive || (l.queueRun && (l.queueRun.status === "running" || l.queueRun.status === "paused"))) return addAlarm(state, "A scan or macro is already running.", "warning");
      if (!action.steps?.length) return addAlarm(state, "Macro rejected: the queue is empty.", "warning");
      const run = createRun(action.name || "Custom queue", action.steps, action.opts || {}, l, createIdentifier("macro"), new Date().toISOString(), now());
      return addEvent({ ...state, ldv: { ...l, queueRun: run, scanNew: false } }, `LDV macro started: ${run.name} (${run.steps.length} steps${run.opts.loops > 1 ? `, ${run.opts.loops} rounds` : ""}).`, "info", "LDV");
    }
    case "LDV_QUEUE_PAUSE": case "LDV_QUEUE_RESUME": {
      const r = state.ldv.queueRun; const want = action.type === "LDV_QUEUE_PAUSE" ? "running" : "paused";
      if (!r || r.status !== want) return state;
      return addEvent({ ...state, ldv: { ...state.ldv, queueRun: { ...r, status: want === "running" ? "paused" : "running", message: want === "running" ? "Pausing after the current step…" : "Resuming…" } } }, want === "running" ? "LDV macro paused after the current step." : "LDV macro resumed.", "info", "LDV");
    }
    case "LDV_QUEUE_SKIP": {
      const r = state.ldv.queueRun; if (!r || (r.status !== "running" && r.status !== "paused")) return state;
      const st = r.steps[r.index]; if (!st) return state;
      const entry = { uid: st.uid, n: r.entries.length + 1, kind: st.kind, label: st.kind === "scan" ? (LDV_SCENARIO_BY_ID[st.scenario]?.short || st.scenario) : st.kind, scenario: st.kind === "scan" ? st.scenario : undefined, loop: r.loop, status: "skipped", clock: now(), note: "skipped by operator" };
      const ldv = { ...state.ldv, scanActive: false, scanProgress: 0, scanDone: 0, scanStalled: false, scanStalledReason: "", queueRun: { ...r, entries: [...r.entries, entry], index: r.index + 1, started: false, waitLeft: null, currentScanId: null, retried: false, message: "Step skipped." } };
      return addEvent({ ...state, ldv }, "LDV macro: step skipped.", "warning", "LDV");
    }
    case "LDV_QUEUE_ABORT": {
      const r = state.ldv.queueRun; if (!r || (r.status !== "running" && r.status !== "paused")) return state;
      const ldv = { ...state.ldv, scanActive: false, scanProgress: 0, scanDone: 0, scanStalled: false, scanStalledReason: "", grid: r.saved.grid, mode: r.saved.mode, queueRun: { ...r, status: "aborted", message: "stopped by the operator.", currentScanId: null, endedClock: now() } };
      return addEvent({ ...state, ldv }, `LDV macro "${r.name}" stopped by the operator.`, "warning", "LDV");
    }
    case "LDV_QUEUE_CLEAR_REPORT": return state.ldv.queueRun && state.ldv.queueRun.status !== "running" && state.ldv.queueRun.status !== "paused" ? { ...state, ldv: { ...state.ldv, queueRun: null } } : state;
    case "LDV_AUTOFOCUS": {
      if (!state.ldv.power) return addAlarm(state, "QuickSnap autofocus needs the LDV powered on.", "warning");
      return addEvent({ ...state, ldv: { ...state.ldv, focus: 0 } }, "LDV QuickSnap autofocus: laser spot focused on the sphere.", "info", "LDV");
    }
    case "LDV_CLEAR_HISTORY": return { ...state, ldv: { ...state.ldv, scanHistory: [], scanResult: null, scanNew: false, reference: null } };
    case "LDV_SCAN_SEEN": return state.ldv.scanNew ? { ...state, ldv: { ...state.ldv, scanNew: false } } : state;
    case "LDV_SET_REFERENCE": {
      const r = state.ldv.scanResult;
      if (!r) return addAlarm(state, "No scan result to keep as a reference yet.", "warning");
      return addEvent({ ...state, ldv: { ...state.ldv, reference: { id: r.id, title: r.title, f0: r.f0, peakVel: r.peakVel, position: r.position, q: r.q, clock: r.clock } } }, `LDV reference kept: ${r.title} at ${r.position.map(v => v.toFixed(1)).join(", ")} mm.`, "info", "LDV");
    }
    case "LDV_AUTO_ALIGN": {
      if (!state.ldv.power) return addAlarm(state, "Auto-align needs the LDV powered on.", "warning");
      return addEvent({ ...state, ldv: { ...state.ldv, alignmentX: 0, alignmentY: 0, focus: 0 } }, state.failures.ldvMisalign ? "LDV auto-align moved the beam to the optimum, but the misalignment fault still limits the return." : "LDV auto-align: beam centred and focused.", "info", "LDV");
    }
    case "EVENT": return addEvent(state, action.text, action.level, action.subsystem || "SYSTEM", action.x, action.y, action.z, action.runId);
    case "ALARM": return addAlarm(state, action.text, action.severity);
    case "ACK_ALARM": return { ...state, alarms: state.alarms.map(a => a.id === action.id ? { ...a, acknowledged: true } : a) };
    case "AWARD_BADGE": {
      if (state.badges.includes(action.badge)) return state;
      return addEvent({ ...state, badges: [...state.badges, action.badge] }, `Achievement Unlocked: Badge Awarded - "${action.badge}"!`, "info", "LEARN");
    }
    case "SUBMIT_PEER_REVIEW": {
      return addEvent({ ...state, ui: { ...state.ui, peerModal: false } }, `Peer review submitted successfully. Data validation verified against laboratory standards.`, "info", "RESEARCH");
    }
    case "MOVE_STAGE": {
      if (!state.facility.power || state.chamber.doorOpen) return addAlarm(state, "Stage move rejected: facility offline or chamber access door open.", "critical");
      if (state.stage.clampActive) return addAlarm(state, "Stage move rejected: mechanical clamp is active.", "critical");
      if (state.chamber.vent) return addAlarm(state, "Stage move rejected: chamber vent cycle is active.", "warning");
      const pos = Object.fromEntries(Object.entries(action.position || {}).map(([k,v]) => [k, clamp(Number(v), -LIMIT_MM, LIMIT_MM)]));
      const stage = { ...state.stage, ...pos, moving: true, settling: false, settleTime: 0, motionId: (state.stage.motionId || 0) + 1 };
      return addEvent({ ...state, stage }, `Stage command accepted: X ${stage.x.toFixed(3)}, Y ${stage.y.toFixed(3)}, Z ${stage.z.toFixed(3)} mm.`, "info", "CHAMBER", stage.x, stage.y, stage.z);
    }
    case "HOME_STAGE": {
      if (state.stage.clampActive) return addAlarm(state, "Stage homing rejected: mechanical clamp is active.", "critical");
      if (!state.facility.power || state.chamber.doorOpen) return addAlarm(state, "Stage homing rejected: facility offline or chamber door open.", "critical");
      const stage = { ...state.stage, x: 0, y: 0, z: 0, homed: false, moving: true, settling: false, settleTime: 0, motionId: (state.stage.motionId || 0) + 1 };
      return addEvent({ ...state, stage }, "XYZ stage homing command accepted.", "info", "CHAMBER", 0, 0, 0);
    }
    case "CALIBRATE_VNA": {
      const vna = {
        ...state.vna,
        calibrated: true,
        calibrationType: action.calType || "SOLT 1-Port",
        calibrationTime: new Date().toLocaleTimeString(),
        calibrationAgeSeconds: 0
      };
      return addEvent({ ...state, vna }, `VNA calibration completed (${vna.calibrationType}); state VALID.`, "info", "VNA");
    }
    case "CAPTURE_REFERENCE": return addEvent({ ...state, vna: { ...state.vna, reference: state.vna.trace } }, "Reference trace captured.", "info", "VNA");
    case "START_SCAN": {
      if (state.experiment.active || state.experiment.scanActive) {
        const blocked = action.macro ? { ...state, macro: { ...state.macro, status: "blocked", message: "Another run already owns the instruments." } } : state;
        return addAlarm(blocked, "A run already owns the instruments. Stop it before starting another scan.", "warning");
      }
      const result = action.kind === "axis" ? buildAxisPlan(getAxisPlanInput(state)) : buildPointPlan({
        // kind "points" runs a list of positions (e.g. the Spatial Field page's suggestions) with optional repeats and random order.
        kind: "serpentine", positions: action.positions ?? action.plan ?? createSerpentineScanPlan(), repeats: action.repeats ?? 1,
        seed: state.facility.seed, randomized: !!action.randomized,
      });
      const macroBlocked = message => action.macro ? { ...state, macro: { ...state.macro, status: "blocked", message } } : state;
      if (result.ok === false) return addAlarm({ ...macroBlocked("The macro scan plan was rejected."), experiment: { ...state.experiment, planErrors: result.issues } }, `Scan plan rejected: ${result.issues.map(i => i.message).join(" ")}`, "warning");
      if (!state.facility.power || !state.vna.power || !state.vna.rf) return addAlarm(macroBlocked("The macro scan requires facility power, VNA power and RF output."), "Automated scan requires facility power, VNA power, and RF output.", "warning");
      if (state.stage.clampActive || state.chamber.doorOpen || state.chamber.vent) return addAlarm(macroBlocked("The macro scan was blocked by a stage or chamber interlock."), "Automated scan blocked by stage or chamber interlock.", "critical");
      const plan = result.plan, runState = { ...state, facility: { ...state.facility, seed: plan.settings.seed } }, contract = createRunContract(plan, runState, state.facility.simulationTime);
      const path = plan.acquisitions.map(a => ({ ...a.position, pointId: a.pointId, repeatIndex: a.repeatIndex, plannedAcquisitionId: a.id }));
      const keepRecords = !!action.preserveRecords;
      const experiment = { ...state.experiment, contract, planErrors: [], active:true, id:contract.id, records:keepRecords ? state.experiment.records : [], captureCount:keepRecords ? state.experiment.captureCount : 0, scanActive:true, scanPaused:false, scanPath:path, currentScanIndex:0, scanProgress:0, scanStep:"command", scanRecordBaseline:keepRecords ? state.experiment.captureCount : 0, scanRecordIdBeforeAcquire:null, scanMessage:"Commanding acquisition 1", rescanCounts:{}, qualityResults:{}, acceptedPoints:0, suspectPoints:0, failedPoints:0, adaptiveMessage:"Awaiting first acquisition" };
      const macro = action.macro ? { ...state.macro, status: "scanning", message: "Collecting VNA measurements and an LDV 3D scan." } : state.macro;
      return addEvent({ ...runState, experiment, macro }, `Validated ${plan.settings.kind} scan started: ${plan.orderedPoints.length} positions, ${path.length} planned acquisitions, seed ${plan.settings.seed}.`, "info", "RESEARCH");
    }
    case "PAUSE_SCAN": return addEvent({ ...state, experiment:{...state.experiment,contract:state.experiment.contract?{...state.experiment.contract,status:"paused"}:null,scanPaused:true,scanMessage:"Paused by operator"} }, "Automated scan paused.", "warning", "RESEARCH");
    case "RESUME_SCAN": return addEvent({ ...state, experiment:{...state.experiment,contract:state.experiment.contract?{...state.experiment.contract,status:"running"}:null,scanPaused:false,scanStep:state.experiment.scanStep==="fault"?"command":state.experiment.scanStep,scanMessage:"Resuming sequence"} }, "Automated scan resumed.", "info", "RESEARCH");
    case "ABORT_SCAN": return addEvent({ ...state, experiment:{...state.experiment,contract:state.experiment.contract?{...state.experiment.contract,status:"cancelled"}:null,active:false,scanActive:false,scanPaused:false,scanStep:"idle",scanMessage:"Aborted"} }, "Automated scan aborted.", "warning", "RESEARCH");
    case "QUALITY_DECISION": {
      const i=state.experiment.currentScanIndex,key=String(i),q=action.quality,retries=state.experiment.rescanCounts[key]||0;
      const qualityResults={...state.experiment.qualityResults,[key]:q};
      if(q.status==="accepted"){
        const experiment={...state.experiment,qualityResults,acceptedPoints:state.experiment.acceptedPoints+1,adaptiveMessage:`Point ${i+1} accepted · score ${q.score}%`,scanStep:"quality_complete"};
        return addEvent({...state,experiment},`Quality accepted at point ${i+1}: ${q.score}%.`,"info","RESEARCH");
      }
      if(state.experiment.adaptiveRescan&&retries<state.experiment.maxRescans){
        const rescanCounts={...state.experiment.rescanCounts,[key]:retries+1};
        const experiment={...state.experiment,qualityResults,rescanCounts,scanStep:"rescan_prepare",adaptiveMessage:`Adaptive rescan ${retries+1}/${state.experiment.maxRescans}: ${q.reason}`};
        const vna={...state.vna,points:Math.min(1001,Math.max(state.vna.points,401)+200),ifbw:Math.max(1,(state.vna.ifbw||10)/2),averagingEnabled:true,averagingCount:Math.max(4,state.vna.averagingCount||1)};
        return addEvent({...state,experiment,vna},`Adaptive rescan queued for point ${i+1}: ${q.reason}.`,"warning","RESEARCH");
      }
      const countKey=q.status==="suspect"?"suspectPoints":"failedPoints";
      const experiment={...state.experiment,qualityResults,[countKey]:state.experiment[countKey]+1,adaptiveMessage:`Point ${i+1} ${q.status} after ${retries} retries`,scanStep:"quality_complete"};
      return addEvent({...state,experiment},`Quality ${q.status} at point ${i+1}: ${q.reason}.`,q.status==="failed"?"critical":"warning","RESEARCH");
    }
    case "ADVANCE_SCAN": {
      const nextIndex=state.experiment.currentScanIndex+1, done=nextIndex>=state.experiment.scanPath.length;
      const experiment={...state.experiment,contract:state.experiment.contract?{...state.experiment.contract,status:done?"completed":"running"}:null,currentScanIndex:done?state.experiment.currentScanIndex:nextIndex,scanProgress:done?1:nextIndex/state.experiment.scanPath.length,scanStep:done?"complete":"command",scanActive:!done,active:!done,heatmapPulse:true,scanMessage:done?"Scan complete":`Commanding acquisition ${nextIndex+1}`};
      return addEvent({...state,experiment},done?"Automated scan completed.":`Advancing to scan point ${nextIndex+1}.`,"info","RESEARCH");
    }
    case "SET_SCAN_STEP": return { ...state, experiment:{...state.experiment,...action.patch,contract:action.patch.scanPaused&&state.experiment.contract?{...state.experiment.contract,status:"paused"}:state.experiment.contract} };
    case "START_RUN": {
      if (state.experiment.active || state.experiment.scanActive) return addAlarm(state, "A run is already active. Stop it before starting another.", "warning");
      const result = buildPointPlan({ kind: "manual", positions: [getAxisPlanInput(state).anchor], seed: state.facility.seed, repeats: 1 });
      if (result.ok === false) return addAlarm({ ...state, experiment: { ...state.experiment, planErrors: result.issues } }, `Run rejected: ${result.issues.map(i => i.message).join(" ")}`, "warning");
      const contract = createRunContract(result.plan, state, state.facility.simulationTime), id = contract.id;
      return addEvent({ ...state, experiment: { ...state.experiment, contract, planErrors: [], active: true, id, records: [], captureCount: 0 } }, `Manual recording run ${id} started.`, "info", "RESEARCH", null, null, null, id);
    }
    case "STOP_RUN": {
      const nextState = addEvent({ ...state, experiment: { ...state.experiment, contract:state.experiment.contract?{...state.experiment.contract,status:"cancelled"}:null,active: false, scanActive: false, scanPaused: false, scanStep: "idle" } }, `Experiment run stopped.`, "warning", "RESEARCH");
      if (state.facility.mode === "peer") {
        return { ...nextState, ui: { ...nextState.ui, peerModal: true } };
      }
      return nextState;
    }
    case "RECORD": {
      const record = action.record;
      if (!record || typeof record.id !== "string" || !record.id || !state.experiment.active || record.runId !== state.experiment.id || record.contract?.runId !== state.experiment.id || record.contract?.id !== record.id || state.experiment.records.some(r => r.id === record.id)) return state;
      return { ...state, experiment: { ...state.experiment, captureCount: (state.experiment.captureCount || 0) + 1, records: [record, ...state.experiment.records].slice(0, MAX_RECORDS) } };
    }
    case "SET_FAILURE": {
      const label = FAULT_CATALOG[action.key]?.title || action.key;
      const next = { ...state, failures: { ...state.failures, [action.key]: action.value } };
      if (action.silent) return next;
      const withEv = addEvent(next, `Fault ${action.value ? "INJECTED" : "CLEARED"}: ${label}`, action.value ? "warning" : "info", "FAULT");
      return action.value ? addAlarm(withEv, `Fault simulator: ${label} active.`, "warning") : { ...withEv, alarms: withEv.alarms.map(a => a.text === `Fault simulator: ${label} active.` ? { ...a, acknowledged: true } : a) };
    }
    case "CLEAR_FAILURES": return addEvent({ ...state, failures: { ...initialState.failures }, faultDrill: initialState.faultDrill, alarms: state.alarms.map(a => /fault simulator/i.test(a.text||"") ? { ...a, acknowledged: true } : a) }, "All simulated faults cleared; linked fault alarms acknowledged.", "info", "FAULT");
    case "START_FAULT_DRILL": {
      const keys = Object.keys(FAULT_CATALOG);
      const hiddenKey = keys[Math.floor(Math.random() * keys.length)];
      const cleared = { ...initialState.failures, [hiddenKey]: true };
      return addEvent({ ...state, failures: cleared, faultDrill: { hiddenKey, revealed: false, startedAt: Math.floor(state.facility.simulationTime) } }, "Blind fault drill started: diagnose the hidden fault.", "warning", "FAULT");
    }
    case "REVEAL_FAULT_DRILL": return { ...state, faultDrill: { ...state.faultDrill, revealed: true } };
    case "NOTEBOOK_ADD": return addEvent({ ...state, notebook: [action.entry, ...state.notebook].slice(0, 300) }, `Notebook entry added (${action.entry.tag}).`, "info", "NOTEBOOK");
    case "RESTORE_SESSION": {
      const restored = Array.isArray(action.records)
        ? action.origin === "IMPORTED" ? action.records.map(record => ({ ...record, dataOrigin: "imported" })) : action.records
        : [];
      const records = Array.isArray(action.records) ? mergeRecords(state.experiment.records, restored) : state.experiment.records;
      const have = new Set(state.notebook.map(n => n.id));
      const notebook = Array.isArray(action.notebook) ? [...state.notebook, ...action.notebook.filter(n => n && !have.has(n.id))].slice(0, 300) : state.notebook;
      const protocol = action.origin === "IMPORTED" ? { ...state.protocol, dataOrigin: "IMPORTED" } : state.protocol;
      return addEvent({ ...state, notebook, protocol, experiment: { ...state.experiment, records } }, `Restored ${records.length - state.experiment.records.length} saved measurement(s) from this browser.`, "info", "RESEARCH");
    }
    case "NOTEBOOK_DELETE": return { ...state, notebook: state.notebook.filter(n => n.id !== action.id) };
    case "TICK": return tick(state, action.dt);
    default: return state;
  }
}

function buildScope(state) {
  return acquireScope(state, state.facility.simulationTime, trueFrequency(state)).trace;
}

function getPumpLifecycle(state){
  const c=state.chamber;
  if(!state.facility.power)return {id:"offline",visual:"offline",label:"Pumps offline",detail:"Facility power unavailable."};
  if(state.failures.vacuumLeak)return {id:"fault",visual:"fault",label:"Vacuum leak",detail:"Pressure cannot be reduced while the leak fault is active."};
  if(c.doorOpen)return {id:"interlock",visual:"fault",label:"Door interlock",detail:"Close the chamber door before pumping."};
  if(c.turbo&&c.pressure>50)return {id:"turbo_protection",visual:"fault",label:"Turbo protection",detail:"Turbo command is blocked above the 50 Torr crossover threshold."};
  if(c.vent)return {id:"venting",visual:"warning",label:"Venting",detail:"Gas is flowing into the chamber toward atmosphere."};
  if(c.turbo&&c.turboRpm<90)return {id:"turbo_spinup",visual:"booting",label:"Turbo spin-up",detail:`Rotor speed ${c.turboRpm.toFixed(0)}%.`};
  if(c.turbo&&c.pressure>1e-3)return {id:"high_vacuum_pumpdown",visual:"active",label:"High-vacuum pumpdown",detail:"Turbo pump is removing residual gas."};
  if(c.turbo&&c.pressure<=1e-3)return {id:"high_vacuum",visual:"stable",label:"High vacuum",detail:"Vacuum environment is quiet and within the high-vacuum band."};
  if(c.roughing)return {id:"roughing",visual:"active",label:"Roughing",detail:"Mechanical pump is reducing chamber pressure."};
  if(c.turboRpm>2)return {id:"turbo_spindown",visual:"settling",label:"Turbo spin-down",detail:`Rotor coasting at ${c.turboRpm.toFixed(0)}%.`};
  return {id:c.pressure>700?"vented":"hold",visual:c.pressure>700?"standby":"ready",label:c.pressure>700?"Vented":"Vacuum hold",detail:c.pressure>700?"Chamber is near atmospheric pressure.":"Pumps are off; chamber pressure is drifting."};
}
function tick(state, dt) {
  if (!state.facility.power) return state;
  const speed = state.facility.speed;
  const elapsed = state.facility.simulationTime + dt * speed;
  const chamber = { ...state.chamber };
  chamber.temperature += (chamber.thermostat ? chamber.targetTemp - chamber.temperature : AMBIENT_C - chamber.temperature) * (chamber.thermostat ? .012 : .004) * speed * dt;
  const previousPressure = chamber.pressure, pumpDt = Math.min(.1,dt) * Math.min(6,Math.max(1,Math.sqrt(speed)));
  const roughTarget = chamber.roughing && !chamber.vent && !chamber.doorOpen ? 100 : 0;
  const turboAllowed = chamber.turbo && !chamber.vent && !chamber.doorOpen && chamber.pressure <= 50;
  const turboTarget = turboAllowed ? 100 : 0;
  chamber.roughingRpm = clamp((chamber.roughingRpm||0) + clamp(roughTarget-(chamber.roughingRpm||0),-70*pumpDt,90*pumpDt),0,100);
  chamber.turboRpm = clamp((chamber.turboRpm||0) + clamp(turboTarget-(chamber.turboRpm||0),-18*pumpDt,12*pumpDt),0,100);
  if (state.failures.vacuumLeak) chamber.pressure = Math.min(760,chamber.pressure + 220*dt*speed);
  else if (chamber.vent || chamber.doorOpen) { chamber.pressure = Math.min(760,chamber.pressure + Math.max(2,(760-chamber.pressure)*.16)*dt*speed); chamber.turbo=false; chamber.roughing=false; }
  else {
    const roughFactor = Math.pow(1-.12*(chamber.roughingRpm/100),speed*dt);
    const turboFactor = Math.pow(1-.28*(chamber.turboRpm/100),speed*dt);
    if(chamber.roughingRpm>1) chamber.pressure=Math.max(chamber.turboRpm>5?7.50061683e-8:Math.min(.01,chamber.pressure),chamber.pressure*roughFactor); // floor = planned 1e-7 mbar target in Torr (simulated, not measured)
    if(chamber.turboRpm>5 && chamber.pressure<55) chamber.pressure=Math.max(7.50061683e-8,chamber.pressure*turboFactor); // planned 1e-7 mbar target (simulated)
    if(chamber.roughingRpm<=1&&chamber.turboRpm<=1) chamber.pressure=Math.min(760,chamber.pressure*Math.pow(1.02,speed*dt));
  }
  chamber.pressureRate=(chamber.pressure-previousPressure)/Math.max(dt,.001);
  const pumpLife=getPumpLifecycle({...state,chamber});
  chamber.pumpPhase=pumpLife.id;
  chamber.pumpPhaseTime=pumpLife.id===state.chamber.pumpPhase?(state.chamber.pumpPhaseTime||0)+dt*speed:0;

  const clock = { ...state.clock };
  if (clock.power && !clock.locked && !state.failures.clockDrift) {
    clock.warmup += dt * speed;
    if (clock.warmup >= WARMUP_SECONDS) {
      clock.locked = true;
      clock.timeSinceLock = 0;
    }
  } else if (clock.locked) {
    clock.timeSinceLock += dt * speed;
  }

  const vna = { ...state.vna };
  if (vna.calibrated) {
    vna.calibrationAgeSeconds += dt * speed;
    if (vna.calibrationAgeSeconds > 3600) vna.calibrated = false;
  }

  // The live trace is redrawn about 5 times a second, not on every 50 ms tick: a chart with up to 1001 points is the
  // most expensive thing on screen, and the eye cannot use more.
  if (vna.power && vna.rf && vna.continuous && vna.triggerMode === "internal" && (!vna.trace || !vna.trace.length || Date.now() - (state.vna.traceAt || 0) >= 200)) {
    vna.trace = buildSweep({ ...state, chamber, clock, vna, facility: { ...state.facility, simulationTime: elapsed } });
    vna.traceAt = Date.now();
  }

  const scope = { ...state.scope };
  // The scope runs a short power-on self-test, then draws live waveforms (acquired below, once the stage and laser are updated).
  if (scope.power) { scope.bootProgress = Math.min(1, (scope.bootProgress || 0) + dt * speed / 2.2); scope.booting = scope.bootProgress < 1; }
  else { scope.bootProgress = 0; scope.booting = false; scope.triggerState = "stopped"; }


  const envNoise=(!chamber.isolation?18:0)+(!chamber.faraday?10:0)+(Math.abs(chamber.temperature-chamber.targetTemp)>0.03?8:0);
  const ldv={...state.ldv}; ldv.scanPhase=((ldv.scanPhase||0)+dt*(state.ldv.shutter?0.8:0))%1;
  const alignmentPenalty=Math.min(75,(Math.abs(ldv.alignmentX||0)+Math.abs(ldv.alignmentY||0))*4+Math.abs(ldv.focus||0)*3)+(state.failures.ldvMisalign?65:0);
  ldv.opticalQuality=Math.max(0,100-envNoise-alignmentPenalty-(state.failures.stageBacklash?10:0)); ldv.laserReturn=ldv.power&&ldv.shutter?ldv.opticalQuality/100:0;
const stage = { ...state.stage };
  const servoDt = Math.min(0.08, dt) * Math.min(4, Math.max(1, Math.sqrt(speed)));
  const maxVel = 14, accel = 42, decel = 48, posTol = 0.025, velTol = 0.05;
  const axes = [["x","actualX","vx"],["y","actualY","vy"],["z","actualZ","vz"]];
  let totalErr = 0, peakVel = 0;
  for (const [cmdKey, actKey, velKey] of axes) {
    let actual = Number.isFinite(stage[actKey]) ? stage[actKey] : stage[cmdKey];
    let velocity = Number.isFinite(stage[velKey]) ? stage[velKey] : 0;
    const command = stage[cmdKey], error = command - actual, direction = Math.sign(error);
    const stopDistance = (velocity * velocity) / (2 * decel);
    const desired = Math.abs(error) <= stopDistance + posTol ? 0 : direction * maxVel;
    const dv = clamp(desired - velocity, -accel * servoDt, accel * servoDt);
    velocity += dv;
    if (Math.abs(error) < 0.35) velocity += error * 7.5 * servoDt;
    actual += velocity * servoDt;
    if ((command - actual) * error < 0) { actual = command; velocity *= -0.18; }
    if (state.failures.stageBacklash && Math.abs(error) < .7) actual += Math.sin(elapsed * 11 + (cmdKey.charCodeAt(0))) * .018;
    stage[actKey] = clamp(actual, -LIMIT_MM, LIMIT_MM); stage[velKey] = velocity;
    totalErr += Math.abs(command - stage[actKey]); peakVel = Math.max(peakVel, Math.abs(velocity));
  }
  const wasMoving = !!state.stage.moving;
  if (totalErr <= posTol * 3 && peakVel <= velTol) {
    stage.settleTime = (stage.settleTime || 0) + servoDt;
    stage.moving = false; stage.settling = stage.settleTime < 0.55;
    if (!stage.settling) {
      for (const [cmdKey, actKey, velKey] of axes) { stage[actKey] = stage[cmdKey]; stage[velKey] = 0; }
      if (stage.x === 0 && stage.y === 0 && stage.z === 0) stage.homed = true;
    }
  } else {
    stage.moving = true; stage.settling = totalErr < 0.4; stage.settleTime = 0;
  }
  stage.positionError = totalErr; stage.velocity = peakVel;
  const liveState = { ...state, chamber, clock, vna, ldv, stage, scope, facility: { ...state.facility, simulationTime: elapsed } };
  if (scope.power && !scope.booting) {
    if (scope.running) {
      if (!scope.acqCount || Math.floor(elapsed * 12) !== Math.floor(state.facility.simulationTime * 12)) {
        const acq = acquireScope(liveState, elapsed, trueFrequency(liveState), scope);
        Object.assign(scope, acq);
        if (scope.holdMode === "single" && acq.triggerFound) { scope.running = false; scope.triggerState = "stopped"; }
      }
    } else if (scope.triggerState !== "armed") scope.triggerState = "stopped";
  }
  // LDV 3D scan job: a timed sweep of the laser spot that stalls (and keeps its progress) when conditions are bad.
  let scanFinished: any = null, scanCancelled = false;
  if (ldv.scanActive) {
    if (!ldv.power) { ldv.scanActive = false; ldv.scanProgress = 0; ldv.scanDone = 0; ldv.scanStalled = false; ldv.scanStalledReason = ""; scanCancelled = true; }
    else {
      const reason = stallReason(liveState);
      ldv.scanStalled = !!reason; ldv.scanStalledReason = reason;
      if (!reason) {
        const total = ldv.scanTotal || 1;
        ldv.scanDone = Math.min(total, (ldv.scanDone || 0) + (total / scanSeconds(ldv.scanScenario, ldv.grid, ldv)) * dt * speed);
        ldv.scanProgress = ldv.scanDone / total;
      }
      if ((ldv.scanDone || 0) >= (ldv.scanTotal || 1)) {
        const res = generateScan(liveState, ldv.scanScenario, {
          f0: trueFrequency(liveState), grid: ldv.grid, id: ldv.scanId || "scan", iso: new Date().toISOString(), clock: now(), operator: operatorTag(state.operator),
          freqAt: (x, y, z) => trueFrequency({ ...liveState, stage: { ...stage, actualX: x, actualY: y, actualZ: z } }),
        });
        ldv.scanResult = res; ldv.scanHistory = [res, ...(ldv.scanHistory || [])].slice(0, 40); ldv.scanNew = true; ldv.scanCount = (ldv.scanCount || 0) + 1;
        ldv.scanActive = false; ldv.scanProgress = 1; ldv.modeShapeData = res.field || []; scanFinished = res;
      }
    }
  }
  // LDV macro / test queue: starts the next step when the previous one has finished.
  let queueEvents: { text: string; level: string }[] = [];
  if (ldv.queueRun && (ldv.queueRun.status === "running" || ldv.queueRun.status === "paused")) {
    const q = advanceQueue(ldv, { dt: dt * speed, finished: scanFinished, cancelled: scanCancelled, newId: () => createIdentifier("scan"), clock: now(), state: liveState });
    Object.assign(ldv, q.ldv); queueEvents = q.events;
  }
  let next = { ...state, chamber, clock, vna, scope, ldv, stage, facility: { ...state.facility, simulationTime: elapsed } };
  for (const ev of queueEvents) next = addEvent(next, ev.text, ev.level as any, "LDV");
  if (scanFinished) next = addEvent(next, `LDV 3D scan complete: ${scanFinished.title} (${scanFinished.verdict}). Results are in the LDV page, Scan results panel.`, scanFinished.verdict === "poor" ? "warning" : "info", "LDV");
  if (scanCancelled) next = addEvent(next, "LDV 3D scan cancelled because the LDV was powered off.", "warning", "LDV");
  if (!stage.moving && !stage.settling && stage.lastCompletedMotionId !== stage.motionId) {
    stage.lastCompletedMotionId = stage.motionId;
    next = addEvent(next, `Stage settled at X ${stage.actualX.toFixed(3)}, Y ${stage.actualY.toFixed(3)}, Z ${stage.actualZ.toFixed(3)} mm.`, "info", "CHAMBER", stage.actualX, stage.actualY, stage.actualZ);
  }
  if (chamber.turbo && chamber.pressure > 50) next = addAlarm(next, "Turbo pump protection: chamber pressure too high.", "critical");
  if (!chamber.faraday) next = addAlarm(next, "RF shielding disabled: VNA data may be corrupted.");
  if (!chamber.isolation) next = addAlarm(next, "Vibration isolation disabled: LDV and scope noise elevated.");
  return next;
}

initLabStores(reducer, initialState);

/** The latest value, but updated at most once per `ms`; the last change is never lost. */
function useThrottled<T>(value: T, ms: number): T {
  const [shown, setShown] = useState(value);
  const latest = useRef(value); latest.current = value;
  const last = useRef(0), timer = useRef<number | null>(null);
  useEffect(() => {
    const wait = ms - (Date.now() - last.current);
    if (wait <= 0) { last.current = Date.now(); setShown(value); return; }
    if (timer.current === null) timer.current = window.setTimeout(() => { timer.current = null; last.current = Date.now(); setShown(latest.current); }, wait);
  }, [value, ms]);
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
  return shown;
}

export default function MetrologyLab() {
  useUnits(); // re-render when the display units change
  // The shell still needs the whole picture (header, alarms, validation); instrument panels subscribe to their own slice.
  const state: any = useLab(s => s);
  const [launchOpen, setLaunchOpen] = useState(false); // Option B item 9: no blocking launch modal; tours/tutorial live on Start Here
  const [chamberSection, setChamberSection] = useState<ChamberSection>('twin');
  const [tourCam, setTourCam] = useState<{ cam: string; n: number }>({ cam: 'overview', n: 0 });
  const [activeTour, setActiveTour] = useState<TourId | null>(null);
  const [tourResume, setTourResume] = useState<{ tourId: TourId; step: number } | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const tutorialSnapshot = useRef<any>(null);
  useEffect(() => { const level = savedDifficulty(); if (level) dispatch({ type: 'SET_UI', patch: { difficulty: level } }); }, []);
  useEffect(() => () => resetLabStores(), []);
  useEffect(() => { try { if (new URLSearchParams(window.location.search).has('labdebug')) (window as any).__dispatch = dispatch; } catch { /* ignore */ } }, [dispatch]);
  const [journalFilter, setJournalFilter] = useState("all");
  const [journalSearch, setJournalSearch] = useState("");
  const [journalOpen, setJournalOpen] = useState(false);
  const [journalWidth, setJournalWidth] = useState(320);
  const [journalHeight, setJournalHeight] = useState(240);
  // ?embed=1 (for iframes on other pages) starts in instrument focus: no navigation drawer or journal.
  const [focusMode, setFocusMode] = useState(() => { try { return isEmbed(window.location.search); } catch { return false; } });
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [navCompact, setNavCompact] = useState(() => window.matchMedia('(max-width: 1439px)').matches);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenNotice, setFullscreenNotice] = useState("");
  const [wideDock, setWideDock] = useState(() => window.matchMedia('(min-width: 1100px)').matches);
  const labRootRef = useRef<HTMLDivElement>(null);
  const [operatorOpen, setOperatorOpen] = useState(false);
  const [assistantTab, setAssistantTab] = useState<'assistant'|'glossary'|'procedure'|'videos'>('assistant');
  const [assistantFull, setAssistantFull] = useState(false);
  const [exportsOpen, setExportsOpen] = useState(false);
  const lastPageRef = useRef<string>('overview');
  const resizeStart = useRef<{ coordinate: number; size: number } | null>(null);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1100px)');
    const change = () => { setWideDock(media.matches); setNavDrawerOpen(false); };
    media.addEventListener('change', change);
    const fs = () => {
      const activeFullscreen = document.fullscreenElement === labRootRef.current;
      setFullscreen(activeFullscreen);
      if (!activeFullscreen) setFocusMode(false);
    };
    document.addEventListener('fullscreenchange', fs);
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFocusMode(false); setNavDrawerOpen(false);
        if (document.fullscreenElement === labRootRef.current) document.exitFullscreen?.().catch(() => {});
      } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target as Element)?.closest('input, textarea, select, button, [contenteditable="true"]')) {
        e.preventDefault(); setFocusMode(v => !v);
      }
    };
    window.addEventListener('keydown', escape);
    return () => {
      media.removeEventListener('change', change);
      document.removeEventListener('fullscreenchange', fs);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  const toggleFullscreen = async () => {
    setFullscreenNotice("");
    if (document.fullscreenElement === labRootRef.current) {
      await document.exitFullscreen?.(); setFocusMode(false); return;
    }
    setFocusMode(true);
    try {
      if (!labRootRef.current?.requestFullscreen) throw new Error('Unavailable');
      await labRootRef.current.requestFullscreen();
    } catch {
      setFullscreenNotice("Browser fullscreen is unavailable here. Instrument focus mode is active.");
    }
  };
  const resizeJournal = (value: number) => {
    if (wideDock) setJournalWidth(clamp(value, 240, Math.min(480, window.innerWidth * 0.4)));
    else setJournalHeight(clamp(value, 160, Math.min(420, window.innerHeight * 0.55)));
  };
  const timer = useRef(null);
  const sweepTimers = useRef<ReturnType<typeof window.setTimeout>[]>([]);
  const sweepRunId = useRef<string | null>(null);
  const clearSweepTimers = () => {
    sweepTimers.current.forEach(id => window.clearTimeout(id));
    sweepTimers.current = [];
    sweepRunId.current = null;
  };
  useEffect(() => {
    if (!state.facility.power) clearSweepTimers();
    return clearSweepTimers;
  }, [state.facility.power]);
  useEffect(() => {
    // A completed sweep can still own its delayed idle callback after Stop.
    const cancelled = state.experiment.contract?.status === "cancelled";
    const ownerChanged = sweepRunId.current !== null && sweepRunId.current !== state.experiment.id;
    if (ownerChanged || (!state.experiment.active && (state.vna.sweeping || cancelled))) {
      clearSweepTimers();
      dispatch({ type: "PATCH", domain: "vna", patch: { sweeping: false, acquisitionPhase: "idle", resonanceHold: false, recordPacket: false, spatialCommitPulse: false } });
    }
  }, [state.experiment.active, state.experiment.contract?.status, state.experiment.id]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dispatch({ type: "SET_UI", patch: { cmdPaletteOpen: !state.ui.cmdPaletteOpen } });
        return;
      }
      // Alt+letter belongs to the application menu bar's accelerators (Alt+F, Alt+R, …);
      // the plain-letter shortcuts below must not also fire on those combinations.
      if (e.altKey) return;
      if (document.activeElement?.closest('input, textarea, select, button, [role="button"], [role="separator"], [contenteditable="true"]')) return;

      if (e.key === ' ') {
        e.preventDefault();
        if (e.repeat) return;
        // Same confirm guard as the breaker button: Space must never wipe
        // session records without confirmation.
        if (state.facility.power) dispatch({ type: "SET_UI", patch: { confirmModal: { title: "Open Main Breaker?", desc: "Opening the main breaker will cut AC power to all instruments and reset session state.", onConfirm: () => { dispatch({ type: "POWER", value: false }); dispatch({ type: "SET_UI", patch: { confirmModal: null } }); } } } });
        else dispatch({ type: "POWER", value: true });
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        if (state.experiment.active) dispatch({ type: "STOP_RUN" });
        else dispatch({ type: "START_RUN" });
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (state.vna.power) performSweep();
      } else if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        dispatch({ type: "HOME_STAGE" });
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setJournalOpen(true);
        dispatch({ type: "SET_UI", patch: { alarmsOpen: !state.ui.alarmsOpen } });
      } else if (e.key === '?') {
        e.preventDefault();
        dispatch({ type: "SET_UI", patch: { glossaryOpen: true } });
      } else if (e.key === 'Escape') {
        dispatch({ type: "SET_UI", patch: { modal: null, helpModal: null, glossaryOpen: false, manualOpen: false, peerModal: false, videoModal: false, confirmModal: null, validatorModalOpen: false, wizardOpen: false, cmdPaletteOpen: false, calModalOpen: false } });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.facility.power, state.experiment.active, state.vna.power, state.ui]);

  useEffect(() => {
    timer.current = window.setInterval(() => { if (!document.hidden) dispatch({ type: "TICK", dt: 0.05 }); }, 50); // Phase 2: hidden tabs do not burn CPU; no catch-up dt on return
    return () => clearInterval(timer.current);
  }, []);

  // The person at the bench: restored from this browser once, then saved only when they press Save.
  useEffect(() => {
    const saved = loadOperator();
    if (hasOperator(saved)) dispatch({ type: "SET_OPERATOR", profile: saved, silent: true });
  }, []);
  const saveProfile = useCallback((profile) => { const clean = sanitizeProfile(profile); saveOperator(clean); dispatch({ type: "SET_OPERATOR", profile: clean }); }, []);
  const clearProfile = useCallback(() => { saveOperator({ ...EMPTY_OPERATOR }); dispatch({ type: "SET_OPERATOR", profile: { ...EMPTY_OPERATOR } }); }, []);
  // Every change in the lab (any button, slider, the palette, Dr. Wire) is explained in the live operation window.
  useEffect(() => installActivityTracker(cb => onLabTransition(cb)), []);
  // Dialogs get a dialog role, focus handling, a Tab trap and Escape-to-close.
  useEffect(() => installModalA11y(), []);
  // The live timeline samples the lab once per simulated second from the start, so history exists when its page is opened.
  useEffect(() => installTelemetry(), []);
  // Remembered display settings (contrast, text size, motion, palette) are applied once at start-up.
  useEffect(() => { installDisplaySettings(); }, []);
  // Keyboard shortcuts: "?" lists them, "g" then a letter goes to a page. Ignored while typing or with a dialog open.
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  useEffect(() => {
    let chord = INITIAL_CHORD;
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target as HTMLElement) || document.querySelector("div.fixed.inset-0")) return;
      const r = stepHotkey(chord, e, Date.now()); chord = r.state;
      if (r.action?.type === "help") { e.preventDefault(); setShortcutsOpen(true); }
      else if (r.action?.type === "goto") { e.preventDefault(); dispatch({ type: "SET_UI", patch: { active: r.action.page } }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // A run finishing is worth a heads-up wherever you are in the app.
  useEffect(() => onLabTransition((prev, next) => {
    if (!prev.experiment?.active || next.experiment?.active) return;
    const status = next.experiment?.contract?.status, n = next.experiment?.records?.length ?? 0;
    if (status === "completed") toast(`Run complete: ${n} measurement${n === 1 ? "" : "s"} recorded.`, "success");
    else if (status === "cancelled") toast("Run stopped.", "warn");
    else toast("Run ended.", "info");
  }), []);
  // Deep links: the address bar follows the page (#/vna), and opening or editing a #/page link switches to it.
  const activePage = state.ui.active;
  useEffect(() => {
    const apply = () => { const p = pageFromHash(window.location.hash); if (p) dispatch({ type: "SET_UI", patch: { active: p } }); else if (window.location.hash && window.location.hash !== "#/" ) { toast(`Unknown page "${window.location.hash}" — showing Lab Overview.`, "warn"); dispatch({ type: "SET_UI", patch: { active: "overview" } }); } };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);
  const firstHashSync = useRef(true);
  useEffect(() => {
    const h = hashForPage(activePage);
    if (h && window.location.hash !== h) {
      try {
        const url = `${window.location.pathname}${window.location.search}${h}`;
        if (firstHashSync.current) window.history.replaceState(null, "", url);
        else window.history.pushState(null, "", url); // Phase 2: Back/Forward move between pages
      } catch { /* sandboxed frames may forbid it */ }
    }
    firstHashSync.current = false;
    try { document.title = `S.P.H.E.R.E. Metrology Lab — ${activePage}`; } catch { /* noop */ }
  }, [activePage]);
  const copyPageLink = () => {
    const url = shareUrl(activePage, window.location);
    const done = () => { dispatch({ type: "EVENT", text: `Link to this page copied: ${url}`, subsystem: "SYSTEM" }); toast("Link to this page copied.", "success"); };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, () => window.prompt("Copy this link", url));
    else window.prompt("Copy this link", url);
  };
  // Autosave to this browser (IndexedDB) once the person has answered the resume offer, so a fresh start never overwrites it first.
  const [saveKv, setSaveKv] = useState<KV | null>(null);
  useEffect(() => {
    if (!saveKv) return;
    const saver = createAutosave(saveKv, () => ({ records: getLabState().experiment.records, notebook: getLabState().notebook }));
    let last: unknown[] | null = null, lastNotes: unknown[] | null = null;
    const off = onLabTransition((_prev, next) => { if (next.experiment.records !== last || next.notebook !== lastNotes) { last = next.experiment.records; lastNotes = next.notebook; saver.schedule(); } });
    const onHide = () => { void saver.flush(); };
    window.addEventListener('pagehide', onHide);
    return () => { off(); window.removeEventListener('pagehide', onHide); saver.cancel(); };
  }, [saveKv]);

  useEffect(() => {
    const e=state.experiment;
    if(!e.scanActive||e.scanPaused||!e.scanPath.length)return;
    const target=e.scanPath[e.currentScanIndex]; if(!target)return;
    const blocked=!state.facility.power||state.chamber.doorOpen||state.chamber.vent||state.stage.clampActive||!state.vna.power||!state.vna.rf;
    if(blocked){dispatch({type:"SET_SCAN_STEP",patch:{scanPaused:true,scanStep:"fault",scanMessage:"Paused by interlock"}});dispatch({type:"ALARM",text:"Automated scan paused by hardware interlock.",severity:"critical"});return;}
    if(e.scanStep==="command"){
      dispatch({type:"MOVE_STAGE",position:{x:target.x,y:target.y,z:target.z}});
      dispatch({type:"SET_SCAN_STEP",patch:{scanStep:"moving",scanMessage:`Moving to point ${e.currentScanIndex+1}`}});
    }else if(e.scanStep==="moving"&&!state.stage.moving&&!state.stage.settling&&(state.stage.positionError??0)<.075){
      dispatch({type:"SET_SCAN_STEP",patch:{scanStep:"acquiring",scanRecordBaseline:e.records.length,scanRecordIdBeforeAcquire:e.records[0]?.id??null,scanMessage:"Stage stable · VNA acquiring"}});
      performSweep();
    }else if(e.scanStep==="acquiring"&&!state.vna.sweeping&&state.vna.acquisitionPhase==="complete"){
      const committed=!!e.records[0]&&e.records[0].id!==e.scanRecordIdBeforeAcquire&&e.records[0].runId===e.id;
      if(committed){const newest=e.records[0],quality=evaluateScanRecord(newest,state);dispatch({type:"SET_SCAN_STEP",patch:{scanStep:"quality_check",scanMessage:"Evaluating measurement quality"}});dispatch({type:"QUALITY_DECISION",quality});}
      else dispatch({type:"SET_SCAN_STEP",patch:{scanPaused:true,scanStep:"fault",scanMessage:"No record committed · inspect quality"}});
    }else if(e.scanStep==="quality_check"){
      return;
    }else if(e.scanStep==="rescan_prepare"){
      dispatch({type:"SET_SCAN_STEP",patch:{scanStep:"acquiring",scanRecordBaseline:e.records.length,scanRecordIdBeforeAcquire:e.records[0]?.id??null,scanMessage:"Adaptive rescan acquiring"}});performSweep();
    }else if(e.scanStep==="quality_complete"){
      dispatch({type:"ADVANCE_SCAN"});
    }else if(e.scanStep==="acquiring"&&!state.vna.sweeping&&state.vna.acquisitionPhase==="idle"&&e.records[0]&&e.records[0].id!==e.scanRecordIdBeforeAcquire&&e.records[0].runId===e.id){
      const newest=e.records[0],quality=evaluateScanRecord(newest,state);dispatch({type:"QUALITY_DECISION",quality});
    }
  },[state.experiment.scanActive,state.experiment.scanPaused,state.experiment.scanStep,state.experiment.currentScanIndex,state.experiment.records.length,state.stage.moving,state.stage.settling,state.stage.positionError,state.vna.sweeping,state.vna.acquisitionPhase,state.facility.power,state.chamber.doorOpen,state.chamber.vent,state.stage.clampActive,state.vna.power,state.vna.rf,state.experiment.adaptiveRescan,state.experiment.maxRescans]);

  const f0 = useMemo(() => trueFrequency(state), [state]);
  const validationResult = useMemo(() => getMeasurementValidation(state), [state]);
  const valid = validationResult.overall === "VALID";
  const macroLaunchRef = useRef<number | null>(null);
  useEffect(() => {
    if (state.macro.status !== "preparing") {
      macroLaunchRef.current = null;
      return;
    }
    if (macroLaunchRef.current === state.macro.startedAt ||
        validationResult.overall !== "VALID" || state.scope.bootProgress < 1) return;
    macroLaunchRef.current = state.macro.startedAt;
    dispatch({ type: "LDV_SCAN_START", scenario: "modemap" });
    dispatch({ type: "START_SCAN", kind: "axis", macro: true, preserveRecords: true });
  }, [state.macro.status, state.macro.startedAt, validationResult.overall, state.scope.bootProgress]);
  useEffect(() => {
    if (state.macro.status !== "scanning" || state.experiment.contract?.status !== "completed" ||
        state.ldv.scanActive || state.ldv.scanResult?.id !== state.macro.ldvScanId) return;
    dispatch({ type: "COMPLETE_MACRO", validation: validationResult.overall });
  }, [state.macro.status, state.macro.ldvScanId, state.experiment.contract?.status, state.ldv.scanActive, state.ldv.scanResult?.id, validationResult.overall]);
  const unresolved = state.alarms.filter(a => !a.acknowledged).length;
  const active = state.ui.active;
  useEffect(() => { if (active !== 'copilot') lastPageRef.current = active; }, [active]);
  const firstRoute = useRef(true);
  useEffect(() => {
    if (firstRoute.current) { firstRoute.current = false; return; }
    const h = document.querySelector('.workspace-instrument h1');
    if (h) { h.setAttribute('tabIndex', '-1'); (h as HTMLElement).focus({ preventScroll: true }); }
  }, [active]);
  const [fx, setFx] = useState(() => ({ reduced: typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches, hide: false, compact: (() => { try { return localStorage.getItem("sphere.density") === "compact"; } catch { return false; } })() }));
  useEffect(() => { try { localStorage.setItem("sphere.density", fx.compact ? "compact" : "comfortable"); } catch { /* storage may be blocked */ } }, [fx.compact]);
  FX = fx;
  const set = (domain, patch) => dispatch({ type: "PATCH", domain, patch });

  const powerState = !state.facility.power ? "OFFLINE" : state.facility.speed > 50 ? "STARTING" : "ONLINE";
  const clockStatus = !state.clock.power ? "NO REF" : !state.clock.locked ? "WARMING" : state.clock.holdover ? "HOLDOVER" : "LOCKED";
  const tempStable = Math.abs(state.chamber.temperature - state.chamber.targetTemp) < 0.03;
  const recordQuality = !state.experiment.records.length ? "NO DATA" : validationResult.overall;
  // Heavy, animated views get a snapshot that refreshes four times a second instead of on every 50 ms tick.
  const overviewState = useThrottled(state, 250);
  // One power-on sequence driver for the whole shell: Mission Control's big button and the
  // menu bar's Run ▸ Power On drive the same bring-up (features/powerOnDriver.ts).
  const powerDriver = usePowerOnDriver(overviewState, dispatch, WARMUP_SECONDS);
  const recordingState = state.experiment.active ? "RUNNING" : state.experiment.records.length > 0 ? "COMPLETE" : "IDLE";

  // Stable identity: a component defined inline would remount (and drop focus) on every 50 ms tick, so clicks and keyboard focus on the ? icon could be lost.
  const HelpInfo = useCallback(({ termKey }) => {
    const open = () => dispatch({ type: "PATCH", domain: "ui", patch: { helpModal: resolveHelp(termKey) } });
    return (
    <span
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          open();
        }
      }}
      role="button"
      tabIndex={0}
      className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-blue-500/20 text-blue-400 hover:bg-blue-500 hover:text-white border border-blue-500/50 text-[9px] font-bold ml-1.5 cursor-help transition-all shadow-sm shrink-0"
      title="Click for definition"
      aria-label="What does this mean?"
    >
      ?
    </span>
  );
  }, [dispatch]);

  const performSweep = () => {
    if (state.vna.sweeping) return;
    if (!state.vna.calibrated && state.facility.mode === "training") {
      dispatch({ type: "ALARM", text: "VNA sweep warning: running uncalibrated in training mode.", severity: "warning" });
    }
    if (!state.vna.power || !state.vna.rf) {
      dispatch({ type: "ALARM", text: "Sweep rejected: power the VNA and enable RF output.", severity: "warning" });
      return;
    }
    clearSweepTimers();
    sweepRunId.current = state.experiment.active ? state.experiment.id : null;
    const trace = buildSweep(state);
    dispatch({ type: "PATCH", domain: "vna", patch: { trace, sweeping: true, acquisitionPhase: "sweeping", sweepProgress: 0, sweepId: (state.vna.sweepId || 0) + 1, resonanceHold: false, fitVisible: false, recordPacket: false, spatialCommitPulse: false } });
    const measured = measureTrace(trace, BASE_FREQUENCY);
    const isVal = validationResult.overall === "VALID";
    const planned = state.experiment.scanActive ? state.experiment.contract?.plan.acquisitions[state.experiment.currentScanIndex] : null;
    const acquisitionId = createIdentifier('acquisition'), timestamp = new Date().toISOString();
    const acquisitionContract: AcquisitionContract | null = state.experiment.contract ? {
      id: acquisitionId, runId: state.experiment.contract.id, pointId: planned?.pointId ?? null,
      plannedAcquisitionId: planned?.id ?? null, acquisitionIndex: planned?.acquisitionIndex ?? state.experiment.captureCount,
      repeatIndex: planned?.repeatIndex ?? 1,
      attemptIndex: (state.experiment.rescanCounts[String(state.experiment.currentScanIndex)] || 0) + 1,
      dataOrigin: 'simulation', modelVersion: MODEL_VERSION, simulationTime: state.facility.simulationTime, timestamp,
      position: { x: state.stage.actualX ?? state.stage.x, y: state.stage.actualY ?? state.stage.y, z: state.stage.actualZ ?? state.stage.z },
      settings: captureSettings(state),
    } : null;
    const record = {
      id: acquisitionId,
      runId: state.experiment.id || "UNRECORDED",
      pointId: acquisitionContract?.pointId ?? null,
      plannedAcquisitionId: acquisitionContract?.plannedAcquisitionId ?? null,
      acquisitionIndex: acquisitionContract?.acquisitionIndex ?? 0,
      contract: acquisitionContract, dataOrigin: "simulation", modelVersion: MODEL_VERSION,
      sequence: (state.experiment.captureCount || 0) + 1,
      repeatIndex: acquisitionContract?.repeatIndex ?? 1,
      attemptIndex: acquisitionContract?.attemptIndex ?? 1,
      timestamp,
      x: state.stage.actualX ?? state.stage.x,
      y: state.stage.actualY ?? state.stage.y,
      z: state.stage.actualZ ?? state.stage.z,
      resonance: measured.resonance,
      resonanceShift: measured.resonanceShift,
      depth: measured.depth,
      q: measured.q,
      uncertaintyHz: measured.uncertaintyHz,
      fit: measured.fit,
      sampleCount: 1,
      valid: isVal && measured.fit?.ok !== false,
      temp: state.chamber.temperature,
      pressure: state.chamber.pressure,
      clockLocked: state.clock.locked && !state.failures.clockDrift && !state.clock.cableFault,
      clockHoldover: Boolean(state.clock.holdover),
      externalRef: state.clock.externalRef !== false && !state.clock.holdover,
      vnaCalibrated: state.vna.calibrated,
      faradayEnabled: state.chamber.faraday,
      isolationEnabled: state.chamber.isolation,
      ldvSignal: state.ldv.power && state.ldv.shutter ? state.ldv.opticalQuality : 0,
      excluded: false,
      exclusionReason: null,
      note: ""
    };
    dispatch({ type: "EVENT", text: `Sweep acquisition started at X ${state.stage.x.toFixed(2)}, Y ${state.stage.y.toFixed(2)}, Z ${state.stage.z.toFixed(2)}.`, subsystem: "VNA", x: state.stage.x, y: state.stage.y, z: state.stage.z });
    const duration = FX.reduced ? 40 : 1650;
    sweepTimers.current.push(window.setTimeout(() => dispatch({ type: "PATCH", domain: "vna", patch: { resonanceHold: true, acquisitionPhase: "resonance_hold", sweepProgress: .72 } }), duration * .72));
    sweepTimers.current.push(window.setTimeout(() => dispatch({ type: "PATCH", domain: "vna", patch: { resonanceHold: false, fitVisible: true, acquisitionPhase: "fitting", sweepProgress: 1 } }), duration * .84));
    sweepTimers.current.push(window.setTimeout(() => {
      if (state.experiment.active) dispatch({ type: "RECORD", record });
      dispatch({ type: "PATCH", domain: "vna", patch: { sweeping: false, acquisitionPhase: "complete", sweepProgress: 1, fitVisible: true, recordPacket: state.experiment.active, spatialCommitPulse: state.experiment.active, lastMetrics: { f0: measured.resonance, minS11: measured.depth, q: measured.q, uncertaintyHz: measured.uncertaintyHz, fitOk: measured.fit.ok, quality: validationResult.overall }, lastSweepCompletedAt: Date.now() } });
      dispatch({ type: "EVENT", text: measured.problem === null ? `Sweep complete: f0 ${measured.resonance.toFixed(3)} ± ${measured.uncertaintyHz.toFixed(3)} Hz, ${measured.depth.toFixed(2)} dB, Q ${Math.round(measured.q)}.` : `Sweep complete but the resonance fit failed (${measured.problem}) Lowest sample ${measured.resonance.toFixed(2)} Hz.`, level: measured.problem === null ? "info" : "warning", subsystem: "VNA", x: state.stage.x, y: state.stage.y, z: state.stage.z });
    }, duration));
    sweepTimers.current.push(window.setTimeout(() => dispatch({ type: "PATCH", domain: "vna", patch: { recordPacket: false, spatialCommitPulse: false, acquisitionPhase: "idle" } }), duration + 850));
  };

  const exportCsv = () => {
    void (async () => {
      try {
        const hashes = new Map<string, string>();
        const rows = await Promise.all(state.experiment.records.map(async (record, index) => {
          const settings = canonicalJson(record.contract?.settings || {});
          let hash = hashes.get(settings);
          if (!hash) { hash = await sha256Hex(settings); hashes.set(settings, hash); }
          return toLoc1Record(record, index, hash);
        }));
        downloadBlob(new Blob([toLoc1Csv(rows)], { type: "text/csv;charset=utf-8" }), `${state.experiment.id || "sphere-run"}-loc1.csv`);
      } catch (error) {
        toast(`CSV export failed: ${error instanceof Error ? error.message : "unknown error"}`, "warn");
      }
    })();
  };

  // A portable, checksummed bundle of the ledger and notebook (not a dump of the whole app state).
  const exportJson = async () => {
    try {
      const bundle = await buildBundle({ records: state.experiment.records, notebook: state.notebook, appVersion: APP_VERSION, commit: COMMIT });
      downloadBlob(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }), `${state.experiment.id || "sphere-session"}.sphere.json`);
    } catch (error) {
      toast(`JSON export failed: ${error instanceof Error ? error.message : "unknown error"}`, "warn");
    }
  };
  const exportProtocolManifest = () => {
    void (async () => {
      try {
        const hashes = new Map<string, string>();
        const rows = await Promise.all(state.experiment.records.map(async (record, index) => {
          const settings = canonicalJson(record.contract?.settings || {});
          let hash = hashes.get(settings);
          if (!hash) { hash = await sha256Hex(settings); hashes.set(settings, hash); }
          return toLoc1Record(record, index, hash);
        }));
        const rawCsv = toLoc1Csv(rows);
        const runId = state.experiment.id || "unassigned";
        const rawPath = `SPHERE-LOC1/raw/${runId}/measurements.csv`;
        const manifest = {
          format: "SPHERE-LOC1-synthetic-provenance",
          whitepaper: { version: WHITEPAPER_SCHEMA_VERSION, doi: WHITEPAPER_DOI, url: WHITEPAPER_URL },
          schema: { id: "SPHERE-LOC1-provisional", version: "0.1", fields: LOC1_FIELDS },
          dataOrigin: state.protocol.dataOrigin,
          files: [{ path: rawPath, bytes: new TextEncoder().encode(rawCsv).length, algorithm: "SHA-256", sha256: await sha256Hex(rawCsv) }],
          rawFiles: [{ path: rawPath, content: rawCsv }],
          notice: "Synthetic educational data aligned with Project S.P.H.E.R.E. Whitepaper v2.3.1. Not experimental evidence."
        };
        downloadBlob(new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" }), `${runId}-provenance-manifest.json`);
      } catch (error) {
        toast(`Manifest export failed: ${error instanceof Error ? error.message : "unknown error"}`, "warn");
      }
    })();
  };
  const exportProtocolJson = () => {
    void (async () => {
      try {
        const hashes = new Map<string, string>();
        const rows = await Promise.all(state.experiment.records.map(async (record, index) => {
          const settings = canonicalJson(record.contract?.settings || {});
          let hash = hashes.get(settings);
          if (!hash) { hash = await sha256Hex(settings); hashes.set(settings, hash); }
          return toLoc1Record(record, index, hash);
        }));
        const payload = {
          whitepaper: { version: WHITEPAPER_SCHEMA_VERSION, doi: WHITEPAPER_DOI, url: WHITEPAPER_URL },
          schema: { id: "SPHERE-LOC1-provisional", version: "0.1", fields: LOC1_FIELDS },
          records: rows,
          notice: "Synthetic educational data. Legacy 25-field LOC-1 compatibility export; see Whitepaper v2.3.1 Section 3.4 export for the 21-field schema."
        };
        downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `${state.experiment.id || "sphere-run"}-loc1.json`);
      } catch (error) {
        toast(`LOC-1 JSON export failed: ${error instanceof Error ? error.message : "unknown error"}`, "warn");
      }
    })();
  };
  const buildWhitepaperRows = async () => {
    const hashes = new Map<string, string>();
    return Promise.all(state.experiment.records.map(async (record, index) => {
      const settings = canonicalJson(record.contract?.settings || {});
      let configHash = hashes.get(settings);
      if (!configHash) { configHash = await sha256Hex(settings); hashes.set(settings, configHash); }
      const rawHash = await sha256Hex(canonicalJson(record));
      return toWhitepaperRecord(record, index, configHash, rawHash);
    }));
  };
  const exportWhitepaperJson = () => {
    void (async () => {
      try {
        const rows = await buildWhitepaperRows();
        const payload = {
          whitepaper: { version: WHITEPAPER_SCHEMA_VERSION, doi: WHITEPAPER_DOI, url: WHITEPAPER_URL },
          schema: { id: WHITEPAPER_SCHEMA_ID, version: WHITEPAPER_SCHEMA_VERSION, fields: WHITEPAPER_EXPORT_FIELDS },
          records: rows,
          notice: "Synthetic educational data formatted to Whitepaper v2.3.1 Section 3.4 minimum export schema. Not experimental evidence."
        };
        downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `${state.experiment.id || "sphere-run"}-wp-v2.3.1.json`);
      } catch (error) {
        toast(`Whitepaper JSON export failed: ${error instanceof Error ? error.message : "unknown error"}`, "warn");
      }
    })();
  };
  const exportWhitepaperCsv = () => {
    void (async () => {
      try {
        const rows = await buildWhitepaperRows();
        downloadBlob(new Blob([toWhitepaperCsv(rows)], { type: "text/csv;charset=utf-8" }), `${state.experiment.id || "sphere-run"}-wp-v2.3.1.csv`);
      } catch (error) {
        toast(`Whitepaper CSV export failed: ${error instanceof Error ? error.message : "unknown error"}`, "warn");
      }
    })();
  };
  labHelpersRef.current = { performSweep, exportCsv, exportJson };
  // performSweep closes over fresh state each tick; panels get a stable trampoline so memo() can skip them.
  const performSweepRef = useRef(performSweep);
  performSweepRef.current = performSweep;
  const stableSweep = useCallback(() => performSweepRef.current(), []);

  const exportJournalCsv = () => {
    const rows = [
      ["date", "time", "iso_timestamp", "operator", "sim_time", "subsystem", "severity", "x", "y", "z", "run_id", "message"],
      ...state.events.map(e => [e.date ?? "", e.time, e.iso ?? "", e.operator ?? "", e.simulationTime, e.subsystem, e.level, e.x ?? "", e.y ?? "", e.z ?? "", e.runId ?? "", `"${e.text.replace(/"/g, '""')}"`])
    ];
    const blob = new Blob([rows.map(r => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `sphere-journal-${Date.now()}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };

  const exportJournalJson = () => {
    const blob = new Blob([JSON.stringify(state.events, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `sphere-journal-${Date.now()}.json`; a.click(); URL.revokeObjectURL(a.href);
  };

  const navGroups: { group: string; items: [string, string, LucideIcon][] }[] = [
    { group: "Start & Learn", items: [
      ["mission", PAGE_LABELS.mission, Rocket], ["overview", PAGE_LABELS.overview, Layers], ["learn", PAGE_LABELS.learn, BookOpen],
      ["training", PAGE_LABELS.training, CheckSquare], ["challenges", PAGE_LABELS.challenges, Award],
      ["faults", PAGE_LABELS.faults, AlertTriangle] ] },
    { group: "Control Room", items: [
      ["dashboard", PAGE_LABELS.dashboard, Radio], ["chamber", PAGE_LABELS.chamber, Wind],
      ["protocol", PAGE_LABELS.protocol, FileSpreadsheet], ["overdrive", PAGE_LABELS.overdrive, Zap] ] },
    { group: "Virtual Instruments", items: [
      ["vna", PAGE_LABELS.vna, Waves], ["ldv", PAGE_LABELS.ldv, ScanLine],
      ["scope", PAGE_LABELS.scope, Activity], ["clock", PAGE_LABELS.clock, TimerReset] ] },
    { group: "Analysis & Logs", items: [
      ["runs", PAGE_LABELS.runs, FlaskConical], ["insights", PAGE_LABELS.insights, Gauge],
      ["spatial", PAGE_LABELS.spatial, Box], ["timeline", PAGE_LABELS.timeline, Activity],
      ["notebook", PAGE_LABELS.notebook, FileText], ["exports", "Exports", Download] ] },
    { group: "Settings & Help", items: [
      ["settings", PAGE_LABELS.settings, SlidersHorizontal], ["validation", PAGE_LABELS.validation, ShieldCheck],
      ["glossary", "Glossary", Book], ["changelog", PAGE_LABELS.changelog, History] ] }
  ];

  const difficulty = isDifficulty(state.ui.difficulty) ? state.ui.difficulty : "Full Simulation";
  const chooseDifficulty = (next: string) => {
    if (!isDifficulty(next)) return;
    set("ui", { difficulty: next });
    try { localStorage.setItem('sphere.difficulty', next); } catch { toast('Difficulty will not be saved in this browser.', 'warn'); }
  };
  const visibleNavGroups = navGroups; // item 4: gated rows stay visible, locked-with-reason
  const collapsed = navCompact && !navDrawerOpen;
  const navigate = (id: string) => {
    if (id === 'exports') { setExportsOpen(true); setNavDrawerOpen(false); return; }
    if (id === 'glossary') { setAssistantTab('glossary'); set("ui", { active: 'copilot' }); setNavDrawerOpen(false); return; }
    if (id !== 'copilot') lastPageRef.current = id;
    set("ui", { active: id }); setNavDrawerOpen(false);
  };
  // Tile-style navigation (Mission Control): same behaviour as clicking a locked nav row —
  // switch the workspace depth to the level the page needs, then go there.
  const openPage = (id: string) => {
    if (!availableAt(difficulty, id)) { const need = requiredLevel(id); if (need) chooseDifficulty(need); }
    navigate(id);
  };
  const openAssistant = (tab: 'assistant'|'glossary'|'procedure'|'videos' = 'assistant') => { setAssistantTab(tab); if (active !== 'copilot') lastPageRef.current = active; set("ui", { active: 'copilot' }); };
  const closeAssistant = () => { setAssistantFull(false); set("ui", { active: lastPageRef.current || 'overview' }); };
  const startTour = (id: TourId) => {
    // Tours visit the chamber, which Beginner cannot open: use Novice explicitly for the tour.
    if (difficulty === 'Beginner') chooseDifficulty('Novice');
    try { localStorage.setItem('sphere.labSound', '1'); } catch { /* ignore */ }
    setLaunchOpen(false); setTourResume(null); setChamberSection(id === 'demo30' ? 'realistic' : 'twin');
    set("ui", { active: 'chamber' }); setActiveTour(id);
  };
  const tourHost = {
    goToStep: (step: any) => {
      set("ui", { active: 'chamber' }); setChamberSection(step.section);
      setTourCam(c => ({ cam: step.cam, n: c.n + 1 }));
    },
    snapshot: () => {
      const before = JSON.parse(JSON.stringify({ model: state.model, facility: { power: state.facility.power } }));
      return () => { dispatch({ type: 'PATCH', domain: 'model', patch: { ...before.model, hiddenTruth: false } }); };
    },
    clearPlanted: () => dispatch({ type: 'PATCH', domain: 'model', patch: { hiddenTruth: false } }),
    reducedMotion: !!(fx.reduced || fx.hide),
  };
  // Guided macro tutorial (12 chapters, Talia plain+scientific). Snapshot the
  // domains the macro can touch; exit restores them and clears planted/blind.
  const startTutorial = () => {
    if (!tutorialSnapshot.current) {
      tutorialSnapshot.current = JSON.parse(JSON.stringify({
        facility: state.facility, clock: state.clock, chamber: state.chamber, stage: state.stage,
        vna: state.vna, ldv: state.ldv, scope: state.scope, model: state.model,
        difficulty, active, chamberSection,
      }));
    }
    // Tutorial visits Protocol/Runs (Advanced+): raise level in-state only,
    // without persisting over the user's saved preference; restored on exit.
    if (difficulty === 'Beginner' || difficulty === 'Novice') set("ui", { difficulty: 'Advanced' });
    setLaunchOpen(false); setTutorialOpen(true);
  };
  const tutorialHost = {
    reducedMotion: !!(fx.reduced || fx.hide),
    onChapter: (chapter: any, macro: boolean) => {
      if (chapter.section) setChamberSection(chapter.section);
      set("ui", { active: chapter.page });
      if (!macro) return;
      const patch = (domain: string, p: any) => dispatch({ type: 'PATCH', domain, patch: p });
      switch (chapter.n) {
        case 2: dispatch({ type: 'POWER', value: true }); patch('clock', { power: true }); patch('scope', { power: true, running: true }); break;
        case 3: patch('chamber', { doorOpen: false }); break;
        case 4: patch('chamber', { doorOpen: false, vent: false, roughing: true }); break;
        case 5: patch('chamber', { thermostat: true, targetTemp: 20 }); break;
        case 6: patch('chamber', { faraday: true, isolation: true }); dispatch({ type: 'HOME_STAGE' }); break;
        case 7: patch('vna', { power: true, rf: true }); dispatch({ type: 'CALIBRATE_VNA', calType: 'SOLT 1-Port' }); patch('ldv', { power: true, shutter: true, genOn: true }); dispatch({ type: 'LDV_AUTO_ALIGN' }); break;
        case 8: patch('model', { location: true, hiddenTruth: false }); patch('vna', { power: true, rf: true }); patch('ldv', { power: true, shutter: true, genOn: true }); break;
        case 9: case 10: patch('model', { location: false, hiddenTruth: false }); break;
        case 11: patch('ldv', { shutter: false, genOn: false }); patch('vna', { rf: false }); patch('chamber', { vent: true, roughing: false, turbo: false }); patch('model', { location: false, hiddenTruth: false }); break;
        case 12: patch('model', { location: false, hiddenTruth: false }); break;
        default: break;
      }
    },
    onClose: () => {
      const snap = tutorialSnapshot.current; tutorialSnapshot.current = null;
      if (snap) {
        for (const domain of ['facility', 'clock', 'chamber', 'stage', 'vna', 'ldv', 'scope']) {
          dispatch({ type: 'PATCH', domain, patch: snap[domain] });
        }
        // Restore the user's model, but planted/blind flags always cleared.
        dispatch({ type: 'PATCH', domain: 'model', patch: { ...snap.model, hiddenTruth: false } });
        set("ui", { difficulty: snap.difficulty, active: snap.active });
        setChamberSection(snap.chamberSection);
      } else {
        dispatch({ type: 'PATCH', domain: 'model', patch: { hiddenTruth: false } });
      }
      setTutorialOpen(false);
    },
  };
  const toggleJournal = () => {
    if (focusMode) { setFocusMode(false); setJournalOpen(true); }
    else setJournalOpen(v => !v);
  };
  const toggleNavigation = () => {
    if (window.innerWidth < 1100) { setFocusMode(false); setNavDrawerOpen(v => !v); }
    else { setFocusMode(false); setNavCompact(v => !v); }
  };
  // The header breaker button and the Run menu share this one handler, confirm included.
  const toggleBreaker = () => {
    if (state.facility.power) set("ui", { confirmModal: { title: "Open Main Breaker?", desc: "Opening the main breaker will cut AC power to all instruments and reset session state.", onConfirm: () => { dispatch({ type: "POWER", value: false }); set("ui", { confirmModal: null }); } } });
    else dispatch({ type: "POWER", value: true });
  };
  // Menu navigation follows the nav rows exactly: a page locked at the current workspace
  // depth first switches the depth to the level the page needs, then navigates.
  const menuNavigate = (id: string) => {
    const pseudo = id === 'exports' || id === 'glossary';
    if (!pseudo && !availableAt(difficulty, id)) { const need = requiredLevel(id); if (need) chooseDifficulty(need); }
    navigate(id);
  };
  // Classic desktop menu bar model (File / Edit / Run / Control / Window / Help). Every entry
  // calls the same handler as the header button, nav row, panel or page control it mirrors —
  // the menus are an additional navigation path, never a second implementation.
  const menus: MenuModel[] = [
    { id: 'file', label: 'File', accel: 'f', items: [
      { kind: 'item', label: 'Export / Download…', run: () => setExportsOpen(true) },
      { kind: 'separator' },
      { kind: 'item', label: 'Run Records (CSV)', run: () => exportCsv() },
      { kind: 'item', label: 'Session Bundle (JSON)', run: () => { void exportJson(); } },
      { kind: 'item', label: 'Operations Journal (CSV)', run: () => exportJournalCsv() },
      { kind: 'item', label: 'Operations Journal (JSON)', run: () => exportJournalJson() },
      { kind: 'separator' },
      { kind: 'item', label: 'Import Bundle / CSV…', run: () => menuNavigate('runs') },
      { kind: 'item', label: 'Printable Report (Insights)…', run: () => menuNavigate('insights') },
      { kind: 'separator' },
      { kind: 'item', label: 'Copy Link to This Page', run: () => copyPageLink() },
    ] },
    { id: 'edit', label: 'Edit', accel: 'e', items: [
      { kind: 'item', label: 'Operator Profile…', run: () => setOperatorOpen(true) },
      { kind: 'separator' },
      { kind: 'heading', label: 'Workspace depth' },
      ...DIFFICULTIES.map(level => ({ kind: 'item' as const, label: level, check: 'radio' as const, checked: difficulty === level, run: () => chooseDifficulty(level) })),
      { kind: 'separator' },
      { kind: 'heading', label: 'Layout & effects' },
      { kind: 'item', label: 'Reduce Motion', check: 'checkbox', checked: fx.reduced, run: () => setFx({ ...fx, reduced: !fx.reduced }) },
      { kind: 'item', label: 'Hide Decorative Effects', check: 'checkbox', checked: fx.hide, run: () => setFx({ ...fx, hide: !fx.hide }) },
      { kind: 'item', label: 'Compact Layout', check: 'checkbox', checked: !!fx.compact, run: () => setFx({ ...fx, compact: !fx.compact }) },
      { kind: 'separator' },
      { kind: 'item', label: 'Display & Units…', run: () => menuNavigate('settings') },
    ] },
    { id: 'run', label: 'Run', accel: 'r', items: [
      powerDriver.running
        ? { kind: 'item', label: 'Stop Power-On Sequence', run: () => powerDriver.stop() }
        : { kind: 'item', label: 'Power On — Full Bring-Up & Measurement Run', run: () => powerDriver.start() },
      { kind: 'item', label: state.facility.power ? 'Open Main Breaker…' : 'Close Main Breaker', hint: 'Space', run: () => toggleBreaker() },
      { kind: 'separator' },
      { kind: 'item', label: state.experiment.active ? 'Stop Run' : 'Start Run', hint: 'R', run: () => dispatch({ type: state.experiment.active ? 'STOP_RUN' : 'START_RUN' }) },
      { kind: 'item', label: 'Run VNA Sweep', hint: 'S', run: () => stableSweep() },
      { kind: 'item', label: state.experiment.scanPaused ? 'Resume Scan' : 'Pause Scan', disabled: !state.experiment.scanActive, run: () => dispatch({ type: state.experiment.scanPaused ? 'RESUME_SCAN' : 'PAUSE_SCAN' }) },
      { kind: 'item', label: 'Abort Scan', disabled: !state.experiment.scanActive, run: () => dispatch({ type: 'ABORT_SCAN' }) },
      { kind: 'separator' },
      { kind: 'item', label: 'Home Stage', hint: 'H', run: () => dispatch({ type: 'HOME_STAGE' }) },
      { kind: 'item', label: 'Clear Simulated Faults', disabled: activeFaultKeys(state).length === 0, run: () => dispatch({ type: 'CLEAR_FAILURES' }) },
    ] },
    { id: 'control', label: 'Control', accel: 'c', items: [
      { kind: 'heading', label: 'Operating mode' },
      ...([["training", "Training"], ["free", "Free Lab"], ["challenge", "Challenge"], ["peer", "Peer Review"]] as const).map(([v, l]) => ({ kind: 'item' as const, label: l, check: 'radio' as const, checked: state.facility.mode === v, run: () => dispatch({ type: 'SET_MODE', mode: v }) })),
      { kind: 'heading', label: 'Simulation speed' },
      ...[1, 10, 60].map(v => ({ kind: 'item' as const, label: `${v}×`, check: 'radio' as const, checked: state.facility.speed === v, run: () => set('facility', { speed: v }) })),
      { kind: 'separator' },
      { kind: 'item', label: 'Startup Wizard…', run: () => set('ui', { wizardOpen: true }) },
      { kind: 'item', label: 'Command Palette…', hint: 'Ctrl+K', run: () => set('ui', { cmdPaletteOpen: true }) },
    ] },
    { id: 'window', label: 'Window', accel: 'w', items: [
      ...navGroups.flatMap(group => [
        { kind: 'heading' as const, label: group.group },
        ...group.items.map(([id, label]) => ({ kind: 'item' as const, label, check: 'radio' as const, checked: active === id, run: () => menuNavigate(id) })),
      ]),
      { kind: 'separator' },
      { kind: 'item', label: 'Operations Journal', check: 'checkbox', checked: journalOpen && !focusMode, run: () => toggleJournal() },
      { kind: 'item', label: 'Detailed Telemetry', check: 'checkbox', checked: detailsOpen, run: () => setDetailsOpen(v => !v) },
      { kind: 'item', label: 'Instrument Focus', check: 'checkbox', checked: focusMode, hint: 'F', run: () => { setFocusMode(v => !v); setNavDrawerOpen(false); } },
      { kind: 'item', label: 'Fullscreen', check: 'checkbox', checked: fullscreen, run: () => { void toggleFullscreen(); } },
      { kind: 'item', label: 'Navigation Panel', check: 'checkbox', checked: !collapsed, run: () => toggleNavigation() },
    ] },
    { id: 'help', label: 'Help', accel: 'h', items: [
      { kind: 'item', label: 'Start Here & Overview', run: () => menuNavigate('overview') },
      { kind: 'item', label: 'Guided Macro Tutorial…', run: () => startTutorial() },
      { kind: 'heading', label: 'Guided tours' },
      ...TOURS.map(t => ({ kind: 'item' as const, label: t.label, hint: t.duration, run: () => startTour(t.id) })),
      { kind: 'separator' },
      { kind: 'item', label: 'Lab Assistant', run: () => openAssistant('assistant') },
      { kind: 'item', label: 'Glossary…', run: () => set('ui', { glossaryOpen: true }) },
      { kind: 'item', label: 'Procedure Manual…', run: () => set('ui', { manualOpen: true }) },
      { kind: 'item', label: 'Tutorial Videos', run: () => openAssistant('videos') },
      { kind: 'item', label: 'Keyboard Shortcuts…', hint: '?', run: () => setShortcutsOpen(true) },
      { kind: 'separator' },
      { kind: 'item', label: 'About & Disclosure — Readiness Check', run: () => menuNavigate('validation') },
      { kind: 'item', label: 'Version & Changes', run: () => menuNavigate('changelog') },
    ] },
  ];

  return (
    <div ref={labRootRef} className={`lab-root workspace-shell ${focusMode ? "workspace-focus" : ""} ${fx.reduced ? "fx-reduced" : ""} ${fx.hide ? "fx-hide" : ""} ${fx.compact ? "density-compact" : ""} bg-[#06080d] font-sans text-zinc-100 selection:bg-sky-500/40`}>
      <style>{TW_FALLBACK}</style>
      <Announcer />
      <ToastHost />
      <AppMenuBar menus={menus} />
      <aside
        aria-label="Mandatory simulator evidence notice"
        data-evidence-caption
        className="fixed inset-x-0 bottom-0 z-[70] border-t border-amber-500/60 bg-black/95 px-3 py-2 text-center text-[10px] font-semibold leading-relaxed text-amber-100 shadow-[0_-4px_18px_rgba(0,0,0,.65)] sm:text-xs"
        style={{ pointerEvents: "none" }}
      >
        Conceptual rendering of a proposed S.P.H.E.R.E. facility. Not a photograph of existing equipment. Instrument appearance is approximate, and equipment selections are provisional. Copper artifact not to scale.
      </aside>
      {activeTour && <TourController tourId={activeTour} host={tourHost} onClose={(resume) => { setActiveTour(null); setTourResume(resume && resume.step > 0 ? resume : null); }} />}
      {!activeTour && tourResume && <button type="button" className="tour-resume" onClick={() => startTour(tourResume.tourId)}>Resume tour</button>}
      {tutorialOpen && <Suspense fallback={<div role="status" className="p-4 text-xs text-zinc-400">Loading guided tutorial…</div>}><TutorialPlayer host={tutorialHost} /></Suspense>}
      {shortcutsOpen && <ShortcutsDialog onClose={() => setShortcutsOpen(false)} />}
      <WorkspaceHeader state={state} focus={focusMode} fullscreen={fullscreen} journalOpen={journalOpen && !focusMode} alarms={unresolved}
        onNavigate={navigate} onNavigation={toggleNavigation} onJournal={toggleJournal} onFocus={() => { setFocusMode(v => !v); setNavDrawerOpen(false); }} onFullscreen={toggleFullscreen}
        onSearch={() => set("ui", { cmdPaletteOpen: true })} onAssistant={() => openAssistant('assistant')}
        onTool={tool => tool === "share" ? copyPageLink() : tool === "shortcuts" ? setShortcutsOpen(true) : tool === "wizard" ? set("ui", { wizardOpen: true }) : openAssistant(tool as any)}
        operator={state.operator} onOperator={() => setOperatorOpen(true)} detailsOpen={detailsOpen} onDetails={() => setDetailsOpen(v => !v)} settings={<FxSettings fx={fx} setFx={setFx} />}
        onPower={toggleBreaker}
      />
      <div className="workspace-status" role="region" aria-label="Essential laboratory status">
        <AlertStrip state={state} onOpen={() => navigate("overview")} />
        <SessionRestore dispatch={dispatch} onResolved={setSaveKv} />
        <span
          data-origin-badge
          className={`status-chip font-black tracking-wider ${state.protocol?.dataOrigin === "IMPORTED" ? "border-violet-500 bg-violet-950 text-violet-100" : state.protocol?.dataOrigin === "LIVE QUALIFIED" ? "border-emerald-500 bg-emerald-950 text-emerald-100" : "border-amber-500 bg-amber-950 text-amber-100"}`}
          aria-label={`Data source: ${state.protocol?.dataOrigin || "SYNTHETIC"}`}
          title={state.protocol?.dataOrigin === "LIVE QUALIFIED" ? "Connected and validated live metrology data" : "This simulator does not produce physical or live-qualified data"}
        >{state.protocol?.dataOrigin || "SYNTHETIC"}</span>
        {difficulty !== "Beginner" && <><span className="status-chip"><span>Clock</span><strong>{clockStatus}</strong></span>
        <span className="status-chip"><span>Pressure</span><strong>{fmtPressureShown(state.chamber.pressure)}</strong></span>
        <span className={`status-chip ${tempStable ? "" : "status-warning"}`}><span>Temp</span><strong>{fmtTemp(state.chamber.temperature)}</strong></span></>}
        <button className="status-chip" aria-label="Inspect measurement quality" onClick={() => set("ui", { validatorModalOpen: true })}><span>Quality</span><strong>{recordQuality}</strong></button>
        <span className="status-chip status-run" title={state.experiment.id || "No active run"}><span>Run</span><strong>{state.experiment.active ? "RECORDING" : recordingState}</strong></span>
        <button className={`status-chip ${unresolved ? "status-warning" : ""}`} aria-label={`Open alarms: ${unresolved}`} onClick={() => { setFocusMode(false); setJournalOpen(true); set("ui", { alarmsOpen: true }); }}><AlertTriangle size={13} /><span>Alarms</span><strong>{unresolved}</strong></button>
      </div>
      {detailsOpen && !focusMode && <div className="workspace-details">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <div className={`flex items-center gap-1.5 rounded px-2 py-1 border ${
            powerState === "ONLINE" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" :
            powerState === "STARTING" ? "border-sky-500/40 bg-sky-500/10 text-sky-300 animate-pulse" :
            "border-zinc-700 bg-zinc-900 text-zinc-400"
          }`}>
            {powerState === "ONLINE" && <CheckCircle2 size={12} className="text-emerald-400" />}
            {powerState === "STARTING" && <Activity size={12} className="text-sky-400 animate-spin" />}
            {powerState === "OFFLINE" && <div className="w-2.5 h-2.5 rounded-full border border-zinc-500" />}
            <span>PWR: <strong>{powerState}</strong></span>
          </div>

          <div className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300">
            <span>MODE: <strong>{state.facility.mode.toUpperCase()}</strong></span>
          </div>

          <div className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300">
            <span>SIM: <strong>{state.facility.speed}x</strong></span>
          </div>

          <div className={`flex items-center gap-1.5 rounded px-2 py-1 border ${
            clockStatus === "LOCKED" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" :
            clockStatus === "WARMING" ? "border-amber-500/40 bg-amber-500/10 text-amber-300 animate-pulse" :
            "border-zinc-700 bg-zinc-900 text-zinc-400"
          }`}>
            {clockStatus === "LOCKED" && <CheckCircle2 size={12} className="text-emerald-400" />}
            {clockStatus === "WARMING" && <AlertTriangle size={12} className="text-amber-400" />}
            {clockStatus === "NO REF" && <div className="w-2.5 h-2.5 rounded-full border border-zinc-500" />}
            <span>CLK: <strong>{clockStatus}</strong></span>
          </div>

          <div className={`flex items-center gap-1.5 rounded px-2 py-1 border ${
            state.chamber.pressure < 1e-3 ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-zinc-700 bg-zinc-900 text-zinc-300"
          }`}>
            <span>PRES: <strong>{fmtPressureShown(state.chamber.pressure)}</strong></span>
          </div>

          <div className={`flex items-center gap-1.5 rounded px-2 py-1 border ${
            tempStable ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-amber-500/40 bg-amber-500/10 text-amber-300"
          }`}>
            {tempStable ? <CheckCircle2 size={12} className="text-emerald-400" /> : <AlertTriangle size={12} className="text-amber-400" />}
            <span>TEMP: <strong>{fmtTemp(state.chamber.temperature)}</strong></span>
          </div>

          <div className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-sky-300">
            <span>RUN: <strong>{state.experiment.id || "NONE"}</strong></span>
          </div>

          <div
            onClick={() => set("ui", { validatorModalOpen: true })}
            className={`flex items-center gap-1.5 rounded px-2 py-1 border cursor-pointer hover:bg-zinc-800 transition ${
              recordQuality === "VALID" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" :
              recordQuality === "SUSPECT" ? "border-amber-500/40 bg-amber-500/10 text-amber-300" :
              "border-zinc-700 bg-zinc-900 text-zinc-400"
            }`}
          >
            {recordQuality === "VALID" && <CheckCircle2 size={12} className="text-emerald-400" />}
            {recordQuality === "SUSPECT" && <AlertTriangle size={12} className="text-amber-400" />}
            <span>QUAL: <strong>{recordQuality} (Inspect)</strong></span>
          </div>

          <div className={`flex items-center gap-1 rounded px-2 py-1 border ${
            unresolved > 0 ? "border-rose-500/40 bg-rose-500/10 text-rose-300 animate-pulse" : "border-zinc-700 bg-zinc-900 text-zinc-400"
          }`}>
            <AlertTriangle size={12} className={unresolved > 0 ? "text-rose-400" : "text-zinc-500"} />
            <span>ALARMS: <strong>{unresolved}</strong></span>
          </div>

          <div className={`flex items-center gap-1 rounded px-2 py-1 border ${
            recordingState === "RUNNING" ? "border-sky-500/40 bg-sky-500/10 text-sky-300 animate-pulse" : "border-zinc-700 bg-zinc-900 text-zinc-400"
          }`}>
            <span>REC: <strong>{recordingState}</strong></span>
          </div>
        </div>
        <LivingTelemetryBar state={state} validationResult={validationResult} unresolved={unresolved} />
      </div>}
      <div className="sr-only" role="status">{fullscreenNotice}</div>

      <main className={`workspace-main ${journalOpen && !focusMode ? "journal-open" : ""} ${navDrawerOpen ? "nav-drawer-open" : ""}`} style={{ '--journal-width': `${journalWidth}px`, '--journal-height': `${journalHeight}px` } as React.CSSProperties}>
        {navDrawerOpen && !focusMode && <button className="workspace-nav-backdrop" aria-label="Close navigation" onClick={() => setNavDrawerOpen(false)} />}
        <aside className={`workspace-nav ${collapsed ? "nav-collapsed" : ""} border-r border-zinc-800 p-2 flex flex-col gap-3`}>
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            {!collapsed && <span className="text-[10px] font-bold uppercase tracking-[.2em] text-zinc-500">Lab Navigation</span>}
            <button
              onClick={() => setNavCompact(v => !v)}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white transition mx-auto"
              title={collapsed ? "Expand navigation" : "Collapse navigation"}
            >
              {collapsed ? <ChevronRight size={16}/> : <ChevronLeft size={16}/>}
            </button>
          </div>

          <div className="nav-scroll">
          {collapsed && <button type="button" className="chrome-button" aria-label="Simulation Controls" title="Simulation Controls" onClick={() => setNavCompact(false)}>Controls</button>}
          {!collapsed && (
            <div className="sim-controls-wrap">
              <label className="depth-pill">Workspace depth
                <select aria-label="Simulation difficulty" value={difficulty} onChange={e => chooseDifficulty(e.target.value)}>
                  {DIFFICULTIES.map(level => <option key={level}>{level}</option>)}
                </select>
                <small>{difficultyHelp[difficulty]}</small>
              </label>
              <div className="sim-controls" aria-label="Simulation Controls">
                <strong>Simulation Controls</strong>
                <span>Operating mode</span>
                <div role="group" aria-label="Operating mode">
                  {[["training","Training"],["free","Free lab"],["challenge","Challenge"],["peer","Peer review"]].map(([v,l]) => (
                    <button key={v} type="button" aria-pressed={state.facility.mode === v} className={state.facility.mode === v ? "is-active" : ""} onClick={() => dispatch({ type: "SET_MODE", mode: v })}>{l}</button>
                  ))}
                </div>
                <span>Simulation speed</span>
                <div role="group" aria-label="Simulation speed">
                  {[1,10,60].map(v => (
                    <button key={v} type="button" aria-pressed={state.facility.speed === v} className={state.facility.speed === v ? "is-active" : ""} onClick={() => set("facility", { speed: v })}>{v}×</button>
                  ))}
                </div>
                <small>{({training:"Training mode",free:"Free lab mode",challenge:"Challenge mode",peer:"Peer review mode"})[state.facility.mode] || state.facility.mode}, running at {state.facility.speed}× simulated time.</small>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 md:block md:space-y-4 pr-1">
            {visibleNavGroups.map((group, idx) => (
              <div key={idx} className="space-y-1">
                {!collapsed && <div className="nav-group-heading">{group.group}</div>}
                {group.items.map(([id, label, Icon]) => {
                  const pseudo = id === 'exports' || id === 'glossary';
                  const locked = !pseudo && !availableAt(difficulty, id);
                  const need = locked ? requiredLevel(id) : null;
                  const isAlarmPage = id === "dashboard" && unresolved > 0;
                  const navSubsystem = ({vna:"vna",scope:"scope",ldv:"ldv",clock:"clock",chamber:"chamber",spatial:"spatial",runs:"experiment",overview:"facility"})[id];
                  const navState = navSubsystem ? getSubsystemVisualState(state, navSubsystem) : "standby";
                  const navToken = visualToken(active === id ? "selected" : navState);
                  const navAlert = PAGE_ALERT_KEYS[id] ? worstAlert(state, id === "overview" ? ALERT_ALL : PAGE_ALERT_KEYS[id]) : null;
                  const sub = PAGE_SUBLABELS[id as keyof typeof PAGE_SUBLABELS];
                  return (
                    <button
                      key={id}
                      onClick={() => { if (locked && need) { chooseDifficulty(need); } navigate(id); }}
                      aria-label={locked ? `${label}. Available at ${need} — switch?` : label}
                      aria-current={active === id ? "page" : undefined}
                      title={collapsed ? (locked ? `${label} — Available at ${need}` : label) : ""}
                      data-visual-state={active === id ? "selected" : navState}
                      className={`nav-row ${locked ? "locked-row" : ""} ${active === id ? `${visualClass("selected")} font-bold` : `${navToken.border} text-zinc-400 hover:bg-zinc-900`}`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="nav-row-text"><span>{label}{locked ? " 🔒" : ""}</span>
                        {sub && <small className="nav-sublabel">{sub}</small>}
                        {locked && <small className="nav-sublabel">Available at {need} — switch?</small>}</span>}
                      {navAlert && navAlert.level !== "idle" && <span className="al-nav" title={`${navAlert.label}: ${navAlert.detail}`}><AlertGlyph level={navAlert.level} size={15} /></span>}
                      {isAlarmPage && navAlert?.level === "idle" && <span className="nav-alarm-dot" aria-label="Needs Attention" title="Needs Attention">△</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          </div>
        </aside>

        <section className="workspace-instrument min-w-0 bg-zinc-950 flex flex-col" aria-label="Active instrument workspace" tabIndex={-1}>
          <PageBoundary pageKey={String(active)}>
          <div role="note" data-simulation-disclosure className="border-b border-amber-700/70 bg-amber-950/50 px-3 py-2 text-xs font-semibold text-amber-100">
            Simulation only — no physical apparatus built, no experimental measurements, all readouts synthetic from stated assumptions. Education, design rehearsal, and analysis testing only; not evidence for or against the hypothesis. Pre-results, $0 raised. <button type="button" className="underline" onClick={() => navigate("validation")}>Disclosure &amp; Readiness Check</button>
          </div>
          {!availableAt(difficulty, active) && active !== "copilot" && <div role="status" className="rounded border border-amber-700 p-3 text-sm">Showing the {requiredLevel(active)} view for this link. Your level is {difficulty}. <button type="button" className="underline" onClick={() => chooseDifficulty(requiredLevel(active))}>Switch to {requiredLevel(active)}</button></div>}<Suspense fallback={<div className="p-4 text-xs text-zinc-400">Loading workspace…</div>}>
          {active === "dashboard" && (difficulty === "Beginner" ? <div className="space-y-4"><div className="beginner-card"><h1>Welcome to the simulator</h1><p>This is a simulation, not physical laboratory equipment. Use the Power button above to start, then open a guided learning path or ask the Lab Assistant for help.</p><div><button className="chrome-button" onClick={() => navigate("learn")}>Open learning paths</button> <button className="chrome-button" onClick={() => navigate("copilot")}>Open Lab Assistant</button></div><p>Change the workspace depth in the sidebar when you are ready for more instruments.</p></div><LatestChangesCard onOpenChangelog={() => navigate("changelog")} /></div> : <><PageAlert k="facility" name="Facility" onGo={navigate} /><Dashboard state={state} dispatch={dispatch} f0={f0} validationResult={validationResult} sweep={performSweep} HelpInfo={HelpInfo} onSaveOperator={saveProfile} onOpenChangelog={() => navigate("changelog")} /></>)}
          {active === "mission" && <MissionControl state={overviewState} dispatch={dispatch} quality={recordQuality} reduced={FX.reduced || FX.hide} lab={{ getSubsystemVisualState, visualToken, fmtPressure: fmtPressureShown, WARMUP_SECONDS }} onOpenPage={openPage} driver={powerDriver} />}
          {active === "overview" && <><div className="start-here-tours" aria-label="Guided tours and tutorial">
            <button type="button" className="tour-launch-card" data-launch-tutorial onClick={startTutorial}><strong>Guided macro tutorial (recommended)</strong><span>12 chapters · plain English + scientific detail · drives the simulated lab</span></button>
            {TOURS.map(t => <button key={t.id} type="button" className="tour-launch-card" data-launch-tour={t.id} onClick={() => startTour(t.id)}><strong>{t.label}</strong><span>{t.duration} · automatic walkthrough with captions</span></button>)}
          </div><LabOverview state={overviewState} dispatch={dispatch} quality={recordQuality} reduced={FX.reduced || FX.hide} lab={{ getSubsystemVisualState, visualToken, fmtPressure: fmtPressureShown, WARMUP_SECONDS, resolveHelp }} /></>}
          {active === "chamber" && <><PageAlert k={["chamber", "pumps", "stage"]} name="Chamber & stage" onGo={navigate} /><Chamber state={state} dispatch={dispatch} HelpInfo={HelpInfo} section={chamberSection} setSection={setChamberSection} tourCam={tourCam} startTour={startTour} startTutorial={startTutorial} onNavigate={navigate} /></>}
          {active === "spatial" && <><PageAlert k="spatial" name="Data quality" onGo={navigate} /><SpatialField state={state} dispatch={dispatch} HelpInfo={HelpInfo} /></>}
          {active === "vna" && <SummaryRow page="vna" title="Frequency Sweep (VNA)" subtitle="Vector network analyzer — synthetic impedance & resonance sweep"
            status={{ text: state.vna.power ? (state.vna.calibrated ? 'RF on · Calibrated' : 'RF on · Needs calibration') : 'RF off', needs: state.vna.power && !state.vna.calibrated }}
            readout={`Center ${(state.vna.center / 1000).toFixed(3)} kHz · Span ${state.vna.span} Hz · Synthetic`}
            primaryLabel="Capture single sweep" onPrimary={stableSweep}>
            <PageAlert k="vna" name="VNA" onGo={navigate} /><Vna sweep={stableSweep} HelpInfo={HelpInfo} /></SummaryRow>}
          {active === "ldv" && <SummaryRow page="ldv" title="Surface Vibration (LDV)" subtitle="Laser Doppler vibrometer — synthetic surface-vibration scan"
            status={{ text: state.ldv.shutter ? 'Laser shutter open (simulated)' : 'Laser shutter closed', needs: false }}
            readout={`Scan ${state.ldv.scanActive ? 'running' : 'idle'} · Optical return ${Math.round(state.ldv.opticalReturn)}% · Synthetic`}
            primaryLabel="Start scan" onPrimary={() => dispatch({ type: "PATCH", domain: "ldv", patch: { power: true, shutter: true, genOn: true } })}>
            <Ldv state={state} dispatch={dispatch} HelpInfo={HelpInfo} /><Suspense fallback={<Phase2Fallback />}><Phase2SectionTools section="ldv" /></Suspense></SummaryRow>}
          {active === "scope" && <SummaryRow page="scope" title="Oscilloscope" subtitle="Time-domain signal monitor — synthetic waveforms"
            status={{ text: state.scope.power ? 'Powered · Channels active' : 'Power off', needs: false }}
            readout={`Timebase ${state.scope.timebase} µs/div · Trigger ${state.scope.triggerSource} · Synthetic`}
            primaryLabel="Autoset" onPrimary={() => dispatch({ type: "PATCH", domain: "scope", patch: { power: true, running: true } })}>
            <PresetBar id="scope" label="Oscilloscope"
            capture={() => ({ timebase: state.scope.timebase, scale: state.scope.scale, triggerMode: state.scope.triggerMode, triggerSource: state.scope.triggerSource, triggerLevel: state.scope.triggerLevel, triggerSlope: state.scope.triggerSlope, acquisitionMode: state.scope.acquisitionMode, channels: state.scope.channels })}
            apply={p => dispatch({ type: "PATCH", domain: "scope", patch: p })} /><Scope HelpInfo={HelpInfo} /></SummaryRow>}
          {active === "clock" && <SummaryRow page="clock" title="Reference Clock" subtitle="Rubidium frequency reference — synthetic 10 MHz + 1 PPS"
            status={{ text: clockStatus === 'LOCKED' ? 'Locked' : state.clock.holdover ? 'Holdover' : 'Unlocked', needs: state.clock.power && clockStatus !== 'LOCKED' }}
            readout={`10 MHz ${state.clock.locked ? 'locked' : 'not locked'} · Holdover ${state.clock.holdover ? 'yes' : 'no'} · Synthetic`}
            primaryLabel="Wait for lock" onPrimary={() => dispatch({ type: "PATCH", domain: "clock", patch: { power: true } })}>
            <PageAlert k="clock" name="Reference clock" onGo={navigate} /><Clock state={state} dispatch={dispatch} HelpInfo={HelpInfo} /></SummaryRow>}
          {active === "runs" && <SummaryRow page="runs" title="Simulation Runs" subtitle="Planned synthetic runs, records, compare and export"
            status={{ text: state.experiment.active ? 'Running (simulated)' : 'Idle', needs: false }}
            readout={`${state.experiment.records.length} record(s) · ${state.experiment.id || 'No active run'} · Synthetic`}
            primaryLabel="Start simulation run">
            <PageAlert k="experiment" name="Simulation run" onGo={navigate} /><Runs state={state} dispatch={dispatch} exportCsv={exportCsv} exportJson={exportJson} sweep={performSweep} HelpInfo={HelpInfo} /><Suspense fallback={<Phase2Fallback />}><Phase2SectionTools section="runs" /></Suspense></SummaryRow>}
          {active === "training" && <TrainingMode state={state} dispatch={dispatch} HelpInfo={HelpInfo} />}
          {active === "copilot" && assistantFull && <LabCopilot state={state} dispatch={dispatch} validationResult={validationResult} f0={f0} />}
          {active === "copilot" && !assistantFull && (() => { const under = lastPageRef.current || "overview"; return <div className="p-4 text-sm text-zinc-300">Lab Assistant is open over {PAGE_LABELS[under as keyof typeof PAGE_LABELS] || under}. Close the drawer to return, or expand it to full view.</div>; })()}
          {active === "protocol" && <><ProtocolWorkspace state={state} dispatch={dispatch} records={state.experiment.records} onExportJson={exportProtocolJson} onExportManifest={exportProtocolManifest} onExportWhitepaperJson={exportWhitepaperJson} onExportWhitepaperCsv={exportWhitepaperCsv} /><Suspense fallback={<Phase2Fallback />}><Phase2SectionTools section="protocol" /></Suspense></>}
          {active === "overdrive" && <><OverdriveWorkspace state={state} dispatch={dispatch} f0={f0} /><Suspense fallback={<Phase2Fallback />}><Phase2SectionTools section="overdrive" /></Suspense></>}
          {active === "timeline" && <Timeline />}
          {active === "insights" && <Suspense fallback={<div className="p-4 text-xs text-zinc-400">Loading insights…</div>}><AnalyticsReport records={state.experiment.records} /><Insights records={state.experiment.records} events={state.events} operator={operatorFullName(state.operator)} /></Suspense>}
          {active === "settings" && <Suspense fallback={<div className="p-4 text-xs text-zinc-400">Loading settings…</div>}><SettingsPage /></Suspense>}
          {active === "validation" && <Suspense fallback={<div className="p-4 text-xs text-zinc-400">Loading disclosure and validation…</div>}><ValidationWorkspace /></Suspense>}
          {active === "changelog" && <Suspense fallback={<div className="p-4 text-xs text-zinc-400">Loading version history…</div>}><ChangelogPage /></Suspense>}
          {active === "learn" && <LearningPaths dispatch={dispatch} learnerName={operatorFullName(state.operator)} />}
          {active === "notebook" && <LabNotebook state={state} dispatch={dispatch} validationResult={validationResult} f0={f0} />}
          {active === "faults" && <FaultInjector state={state} dispatch={dispatch} />}
          {active === "challenges" && <ChallengeMode state={state} dispatch={dispatch} HelpInfo={HelpInfo} />}
          </Suspense>
                  </PageBoundary>
        </section>

        {journalOpen && !focusMode && <aside id="operations-journal" className="workspace-journal" aria-label="Operations journal">
          <div className="journal-resizer" role="separator" tabIndex={0} aria-label="Resize operations journal" aria-controls="operations-journal" aria-orientation={wideDock ? "vertical" : "horizontal"} aria-valuemin={wideDock ? 240 : 160} aria-valuemax={wideDock ? Math.min(480, window.innerWidth * 0.4) : Math.min(420, window.innerHeight * 0.55)} aria-valuenow={wideDock ? journalWidth : journalHeight} aria-valuetext={`${wideDock ? 'Width' : 'Height'} ${wideDock ? journalWidth : journalHeight} pixels`}
            onDoubleClick={() => { setJournalWidth(320); setJournalHeight(240); }}
            onPointerDown={e => { e.preventDefault(); resizeStart.current = { coordinate: wideDock ? e.clientX : e.clientY, size: wideDock ? journalWidth : journalHeight }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={e => { if (resizeStart.current) resizeJournal(resizeStart.current.size + resizeStart.current.coordinate - (wideDock ? e.clientX : e.clientY)); }}
            onPointerUp={e => { resizeStart.current = null; e.currentTarget.releasePointerCapture(e.pointerId); }}
            onPointerCancel={() => { resizeStart.current = null; }}
            onKeyDown={e => { const keys = wideDock ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']; if (keys.includes(e.key)) { e.preventDefault(); resizeJournal((wideDock ? journalWidth : journalHeight) + (e.key === keys[0] ? 24 : -24)); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); resizeJournal(e.key === 'Home' ? 0 : 1000); } }}
          />
          <div className="journal-toolbar">
            <strong>Operations journal</strong><LabClock variant="screen" />
            <button className="chrome-button icon-button" aria-label="Export Journal CSV" title="Export CSV" onClick={exportJournalCsv}><Download size={15} /></button>
            <button className="chrome-button icon-button" aria-label="Collapse operations journal" title="Collapse journal" onClick={() => setJournalOpen(false)}><X size={16} /></button>
          </div>
          <div className="journal-tabs">
            <button aria-pressed={!state.ui.alarmsOpen} onClick={() => set("ui", { alarmsOpen: false })}>Journal {state.events.length}</button>
            <button aria-pressed={state.ui.alarmsOpen} onClick={() => set("ui", { alarmsOpen: true })}>Alarms {unresolved}</button>
          </div>
          {state.ui.alarmsOpen ? <AlarmList state={state} dispatch={dispatch} /> : <EventLog events={state.events} journalFilter={journalFilter} setJournalFilter={setJournalFilter} journalSearch={journalSearch} setJournalSearch={setJournalSearch} />}
        </aside>}
      </main>

      <footer className="workspace-footer" data-app-footer>
        <img className="workspace-footer-mark" src="/brand/sphere-mark.svg" alt="" width={18} height={18} />
        <span data-copyright>{COPYRIGHT_LINE}</span>
        <span className="workspace-footer-sep" aria-hidden="true">·</span>
        <span data-credit>Conceived and directed by <strong>{AUTHOR}</strong>; built with artificial intelligence (AI) assistance and human review.</span>
        <span className="workspace-footer-sep" aria-hidden="true">·</span>
        <button type="button" className="workspace-footer-link" data-footer-version onClick={() => navigate("changelog")} title="View site version and chronological changelog">Version {APP_VERSION} · Latest changes</button>
      </footer>

      {state.ui.cmdPaletteOpen && (
        <CommandPalette state={state} dispatch={dispatch} close={() => set("ui", { cmdPaletteOpen: false })} performSweep={performSweep} exportCsv={exportCsv} exportJson={exportJson} difficulty={difficulty} chooseDifficulty={chooseDifficulty} navigate={navigate} openAssistant={openAssistant} openExports={() => setExportsOpen(true)} />
      )}

      {state.ui.wizardOpen && (
        <StartupWizard state={state} dispatch={dispatch} close={() => set("ui", { wizardOpen: false })} />
      )}

      {state.ui.calModalOpen && (
        <VnaCalibrationModal state={state} dispatch={dispatch} close={() => set("ui", { calModalOpen: false })} />
      )}

      {state.ui.validatorModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-lg w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden font-mono text-xs">
            <div className="bg-zinc-800 p-4 border-b border-zinc-700 flex justify-between items-center">
              <h3 className="font-bold text-sm flex items-center gap-2 text-sky-300 font-sans"><ShieldCheck size={18}/> Simulation Readiness Check</h3>
              <button onClick={() => set("ui", { validatorModalOpen: false })} className="text-gray-400 hover:text-white"><X size={20}/></button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="flex justify-between items-center bg-zinc-950 p-3 rounded border border-zinc-800 font-sans">
                <div>
                  <span className="text-zinc-400 text-xs block">Overall Quality Status:</span>
                  <strong className={`text-base ${validationResult.overall === "VALID" ? "text-emerald-400" : validationResult.overall === "SUSPECT" ? "text-amber-400" : "text-rose-400"}`}>
                    {validationResult.overall}
                  </strong>
                </div>
                <div className="text-right text-[11px] text-zinc-400">
                  Evaluated against S.P.H.E.R.E. standard metrology criteria
                </div>
              </div>

              <div className="border border-zinc-800 rounded overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-zinc-950 text-zinc-500 uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Validation Rule</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validationResult.rules.map((r, i) => (
                      <tr key={i} className="border-t border-zinc-900">
                        <td className="p-3 text-zinc-200 font-bold">{r.rule}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            r.status === "Pass" ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" :
                            r.status === "Warning" ? "bg-amber-500/20 text-amber-300 border border-amber-500/30" :
                            "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="p-3 text-zinc-400">{r.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="bg-zinc-950 p-3 border-t border-zinc-800 flex justify-end">
              <button onClick={() => set("ui", { validatorModalOpen: false })} className="px-4 py-1.5 bg-sky-600 text-white rounded text-xs font-bold font-sans">Close Inspector</button>
            </div>
          </div>
        </div>
      )}

      {state.ui.confirmModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-amber-500/50 rounded-lg w-full max-w-md shadow-2xl overflow-hidden font-sans">
            <div className="bg-zinc-800 p-3 border-b border-zinc-700 flex justify-between items-center">
              <h3 className="font-bold text-amber-400 flex items-center gap-2"><AlertTriangle size={18}/> {state.ui.confirmModal.title}</h3>
              <button onClick={() => set("ui", { confirmModal: null })} className="text-gray-400 hover:text-white"><X size={18}/></button>
            </div>
            <div className="p-5 text-sm text-zinc-300 leading-relaxed">
              {state.ui.confirmModal.desc}
            </div>
            <div className="bg-zinc-950 p-3 flex justify-end gap-2">
              <button onClick={() => set("ui", { confirmModal: null })} className="px-4 py-1.5 bg-zinc-800 text-zinc-300 rounded text-xs font-bold">Cancel</button>
              <button onClick={state.ui.confirmModal.onConfirm} className="px-4 py-1.5 bg-amber-600 text-white rounded text-xs font-bold">Confirm Action</button>
            </div>
          </div>
        </div>
      )}

      {active === "copilot" && !assistantFull && (
        <aside className="assistant-drawer" role="dialog" aria-label="Lab Assistant">
          <div className="assistant-drawer-head">
            <strong>Lab Assistant</strong>
            <span>
              <button type="button" className="chrome-button" onClick={() => setAssistantFull(true)}>Full view</button>
              <button type="button" className="chrome-button" aria-label="Close Lab Assistant" onClick={closeAssistant}><X size={16} /></button>
            </span>
          </div>
          <div role="tablist" aria-label="Lab Assistant sections" className="assistant-tabs">
            {([["assistant","Assistant"],["glossary","Glossary"],["procedure","Procedure"],["videos","Videos"]] as const).map(([id,l]) => (
              <button key={id} role="tab" aria-selected={assistantTab === id} className={assistantTab === id ? "is-active" : ""} onClick={() => setAssistantTab(id)}>{l}</button>
            ))}
          </div>
          <div className="assistant-drawer-body">
            {assistantTab === 'assistant' && <LabCopilot state={state} dispatch={dispatch} validationResult={validationResult} f0={f0} />}
            {assistantTab === 'glossary' && <div>{Object.values(GLOSSARY).map((item, i) => (
              <div key={i} className="bg-zinc-950 border border-zinc-800 p-3 rounded mb-2"><h4 className="font-bold text-sky-300 mb-1">{item.title}</h4><p className="text-zinc-300 text-sm leading-relaxed">{item.desc}</p></div>))}</div>}
            {assistantTab === 'procedure' && <div>{PROCEDURE_STEPS.map((step, i) => (
              <div key={i} className="flex gap-3 bg-zinc-950 border border-zinc-800 p-3 rounded mb-2"><strong>{step.step}</strong><div><h4 className="font-bold text-zinc-100">{step.title}</h4><p className="text-zinc-400 text-sm">{step.desc}</p></div></div>))}</div>}
            {assistantTab === 'videos' && <div>{TUTORIAL_VIDEOS.map(v => (
              <button key={v.id} type="button" className="w-full text-left p-3 rounded border border-zinc-800 bg-zinc-950 mb-2" onClick={() => set("ui", { activeVideo: v, videoModal: true })}>
                <strong className="text-sm">{v.title}</strong><span className="block text-xs text-zinc-400">{v.speaker} · {v.duration}</span></button>))}</div>}
          </div>
        </aside>
      )}
      {active === "copilot" && assistantFull && (
        <div className="assistant-fullbar"><button type="button" className="chrome-button" onClick={() => setAssistantFull(false)}>Back to drawer</button>
        <button type="button" className="chrome-button" onClick={closeAssistant}>Close Lab Assistant</button></div>
      )}
      {exportsOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-start justify-center pt-16 p-4" onClick={e => e.target === e.currentTarget && setExportsOpen(false)}>
          <div className="exports-panel" role="dialog" aria-modal="true" aria-label="Export / download">
            <div className="flex items-center justify-between"><h2>Export / download</h2>
              <button type="button" className="chrome-button" aria-label="Close exports" onClick={() => setExportsOpen(false)}><X size={16} /></button></div>
            <p className="text-sm text-zinc-400">Every download in one place. Synthetic simulation data only; watermarks and disclosure stay in exported files.</p>
            {([
              ["Simulation run records (CSV)", "Simulation Runs · CSV", () => exportCsv()],
              ["Session bundle (JSON)", "Simulation Runs · JSON bundle, re-importable", () => exportJson()],
              ["Operations journal (CSV)", "Journal · CSV", () => exportJournalCsv()],
              ["Operations journal (JSON)", "Journal · JSON", () => exportJournalJson()],
              ["LOC-1A planning record (JSON)", "LOC-1A Protocol · JSON", () => exportProtocolJson()],
              ["Provenance manifest (JSON)", "LOC-1A Protocol · JSON", () => exportProtocolManifest()],
              ["Whitepaper-schema records (JSON)", "LOC-1A Protocol · JSON, schema keys unchanged", () => exportWhitepaperJson()],
              ["Whitepaper-schema records (CSV)", "LOC-1A Protocol · CSV, schema keys unchanged", () => exportWhitepaperCsv()],
              ["Readiness quality summary (JSON)", "Simulation Runs · JSON", () => exportQualityJson(state.experiment)],
              ["Readiness quality results (CSV)", "Simulation Runs · CSV", () => exportQualityCsv(state.experiment)],
              ["Lab notebook (Markdown)", "Lab Notebook page · .md", () => navigate("notebook")],
              ["Sweep trace / scope screenshot (PNG, watermarked)", "Frequency Sweep / Oscilloscope pages · PNG", () => navigate("scope")],
              ["Insights printable report", "Insights page · print/PDF", () => navigate("insights")],
              ["Overdrive telemetry (CSV)", "Resonance Overdrive page · CSV", () => navigate("overdrive")],
            ] as [string, string, () => void][]).map(([label, meta, run]) => (
              <button key={label} type="button" className="exports-row" onClick={() => { run(); setExportsOpen(false); }}>
                <span>{label}</span><small>{meta}</small>
              </button>
            ))}
          </div>
        </div>
      )}

      {state.ui.glossaryOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-lg w-full max-w-3xl max-h-[80vh] flex flex-col shadow-2xl">
            <div className="bg-zinc-800 p-4 border-b border-zinc-700 flex justify-between items-center">
              <h3 className="font-bold text-lg flex items-center gap-2"><Book className="text-blue-400"/> S.P.H.E.R.E. Glossary of Terms</h3>
              <button onClick={() => set("ui", { glossaryOpen: false })} className="text-gray-400 hover:text-white"><X size={20}/></button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              {Object.values(GLOSSARY).map((item, i) => (
                <div key={i} className="bg-zinc-950 border border-zinc-800 p-3 rounded">
                  <h4 className="font-bold text-blue-400 mb-1">{item.title}</h4>
                  <p className="text-gray-300 text-sm leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
            <div className="bg-zinc-950 p-3 border-t border-zinc-800 flex justify-end">
              <button onClick={() => set("ui", { glossaryOpen: false })} className="px-4 py-1.5 bg-blue-600 text-white rounded text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}

      {state.ui.manualOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-lg w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            <div className="bg-zinc-800 p-4 border-b border-zinc-700 flex justify-between items-center">
              <h3 className="font-bold text-lg flex items-center gap-2"><BookOpen className="text-blue-400"/> Procedure Manual</h3>
              <button onClick={() => set("ui", { manualOpen: false })} className="text-gray-400 hover:text-white"><X size={20}/></button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              {PROCEDURE_STEPS.map((step, i) => (
                <div key={i} className="flex gap-4 bg-zinc-950 border border-zinc-800 p-4 rounded items-start">
                  <div className="w-8 h-8 rounded-full bg-zinc-800 border border-blue-500 text-blue-400 flex items-center justify-center font-bold shrink-0">{step.step}</div>
                  <div className="flex-1">
                    <div className="flex justify-between items-center mb-1">
                      <h4 className="font-bold text-gray-100">{step.title}</h4>
                      <span className="text-[10px] bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded border border-blue-500/30">Badge: {step.badge}</span>
                    </div>
                    <p className="text-gray-400 text-sm leading-relaxed mb-2">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-zinc-950 p-3 border-t border-zinc-800 flex justify-end">
              <button onClick={() => set("ui", { manualOpen: false })} className="px-4 py-1.5 bg-blue-600 text-white rounded text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}

      {state.ui.videoModal && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border-2 border-zinc-700 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="bg-zinc-800 p-3 border-b border-zinc-700 flex justify-between items-center">
              <div className="flex items-center gap-2 text-zinc-300 font-bold text-sm">
                <Tv size={18} className="text-sky-400"/> S.P.H.E.R.E. Lab Media & Tutorial Laptop
              </div>
              <button onClick={() => set("ui", { videoModal: false })} className="text-gray-400 hover:text-white"><X size={20}/></button>
            </div>

            <div className="grid md:grid-cols-[1fr_320px] flex-1 bg-black overflow-hidden">
              <div className="p-4 flex flex-col justify-center items-center bg-zinc-950 border-r border-zinc-800">
                <div className="w-full aspect-video bg-black rounded-lg border border-zinc-800 overflow-hidden relative shadow-inner">
                  {state.ui.activeVideo ? (
                    <iframe
                      className="w-full h-full"
                      src={`https://www.youtube.com/embed/${state.ui.activeVideo.id}?autoplay=1`}
                      title={state.ui.activeVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-600 text-xs">Select a video tutorial</div>
                  )}
                </div>
                <div className="w-full mt-3 text-left">
                  <h4 className="font-bold text-sky-300 text-sm">{state.ui.activeVideo?.title}</h4>
                  <p className="text-xs text-zinc-400 mt-1">{state.ui.activeVideo?.desc} <span className="text-zinc-500 font-mono">({state.ui.activeVideo?.speaker} • {state.ui.activeVideo?.duration})</span></p>
                </div>
              </div>

              <div className="p-3 bg-zinc-900 overflow-y-auto space-y-2 flex flex-col">
                <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Available Tutorials</div>
                {TUTORIAL_VIDEOS.map(v => (
                  <button
                    key={v.id}
                    onClick={() => set("ui", { activeVideo: v })}
                    className={`w-full text-left p-2.5 rounded border transition flex flex-col gap-1 ${state.ui.activeVideo?.id === v.id ? "bg-sky-500/20 border-sky-500/50 text-sky-200" : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800"}`}
                  >
                    <div className="text-xs font-bold line-clamp-1">{v.title}</div>
                    <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
                      <span>{v.speaker}</span>
                      <span>{v.duration}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-zinc-950 p-3 border-t border-zinc-800 flex justify-end">
              <button onClick={() => set("ui", { videoModal: false })} className="px-4 py-1.5 bg-sky-600 text-white rounded text-xs font-bold">Close Laptop</button>
            </div>
          </div>
        </div>
      )}

      {state.ui.peerModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-sky-500/50 rounded-lg w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl">
            <div className="bg-zinc-800 p-4 border-b border-zinc-700 flex justify-between items-center">
              <h3 className="font-bold text-lg flex items-center gap-2 text-sky-300"><FileText size={18}/> Peer-Review Mode Questionnaire</h3>
              <button onClick={() => set("ui", { peerModal: false })} className="text-gray-400 hover:text-white"><X size={20}/></button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <p className="text-zinc-400">To complete this experimental run record, answer the following peer-review validation questions:</p>

              <label className="flex items-center justify-between p-2 rounded bg-zinc-950 border border-zinc-800">
                <span>1. Was the rubidium clock locked during acquisition?</span>
                <input type="checkbox" checked={state.peerReviewData.clockLocked} onChange={e => set("peerReviewData", { clockLocked: e.target.checked })} />
              </label>

              <label className="flex items-center justify-between p-2 rounded bg-zinc-950 border border-zinc-800">
                <span>2. Was chamber pressure stable and &lt; 1e-3 Torr?</span>
                <input type="checkbox" checked={state.peerReviewData.pressureStable} onChange={e => set("peerReviewData", { pressureStable: e.target.checked })} />
              </label>

              <label className="flex items-center justify-between p-2 rounded bg-zinc-950 border border-zinc-800">
                <span>3. Was chamber temperature thermally settled?</span>
                <input type="checkbox" checked={state.peerReviewData.tempSettled} onChange={e => set("peerReviewData", { tempSettled: e.target.checked })} />
              </label>

              <label className="flex items-center justify-between p-2 rounded bg-zinc-950 border border-zinc-800">
                <span>4. Were spatial coordinates randomized to prevent drift mimicry?</span>
                <input type="checkbox" checked={state.peerReviewData.randomized} onChange={e => set("peerReviewData", { randomized: e.target.checked })} />
              </label>

              <div className="p-2 rounded bg-zinc-950 border border-zinc-800 space-y-1">
                <span className="text-zinc-400 block">5. What uncertainty dominates this measurement?</span>
                <select
                  value={state.peerReviewData.dominantUncertainty}
                  onChange={e => set("peerReviewData", { dominantUncertainty: e.target.value })}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded p-1 text-zinc-200"
                >
                  <option>Thermal Drift</option>
                  <option>Air Mass Loading</option>
                  <option>Clock Frequency Jitter</option>
                  <option>Stage Positioning Error</option>
                  <option>Ambient RF Interference</option>
                </select>
              </div>

              <label className="flex items-center justify-between p-2 rounded bg-zinc-950 border border-zinc-800">
                <span>6. Does the residual spatial signal persist after confounder correction?</span>
                <input type="checkbox" checked={state.peerReviewData.residualPersists} onChange={e => set("peerReviewData", { residualPersists: e.target.checked })} />
              </label>
            </div>
            <div className="bg-zinc-950 p-3 border-t border-zinc-800 flex justify-end gap-2">
              <button onClick={() => set("ui", { peerModal: false })} className="px-3 py-1.5 bg-zinc-800 text-zinc-300 rounded text-xs font-bold">Cancel</button>
              <button onClick={() => dispatch({ type: "SUBMIT_PEER_REVIEW" })} className="px-4 py-1.5 bg-sky-600 text-white rounded text-xs font-bold">Submit Review</button>
            </div>
          </div>
        </div>
      )}

      {state.ui.helpModal && (
        <HelpDialog
          entry={state.ui.helpModal}
          onClose={() => set("ui", { helpModal: null })}
          onOpen={(k) => set("ui", { helpModal: resolveHelp(k) })}
        />
      )}

      {operatorOpen && <OperatorModal operator={state.operator} onSave={p => { saveProfile(p); }} onClear={clearProfile} onClose={() => setOperatorOpen(false)} />}
      <Suspense fallback={null}><LiveOperationWindow onOpenPage={navigate} /></Suspense>
    </div>
  );
}

function VnaCalibrationModal({ state, dispatch, close }) {
  const [calType, setCalType] = useState("SOLT 1-Port");
  const [progress, setProgress] = useState(0);
  const [calibrating, setCalibrating] = useState(false);

  const calTimers = useRef<{ interval: number | null; timeout: number | null }>({ interval: null, timeout: null });
  const clearCalTimers = () => {
    if (calTimers.current.interval !== null) window.clearInterval(calTimers.current.interval);
    if (calTimers.current.timeout !== null) window.clearTimeout(calTimers.current.timeout);
    calTimers.current = { interval: null, timeout: null };
  };
  // Closing the modal (Escape, X, unmount) must cancel an in-flight calibration.
  useEffect(() => clearCalTimers, []);

  const startCal = () => {
    if (calTimers.current.interval !== null || calTimers.current.timeout !== null) return;
    setCalibrating(true);
    let p = 0;
    calTimers.current.interval = window.setInterval(() => {
      p += 25;
      setProgress(p);
      if (p >= 100) {
        if (calTimers.current.interval !== null) window.clearInterval(calTimers.current.interval);
        calTimers.current.interval = null;
        calTimers.current.timeout = window.setTimeout(() => {
          calTimers.current.timeout = null;
          dispatch({ type: "CALIBRATE_VNA", calType });
          setCalibrating(false);
          close();
        }, 400);
      }
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-sky-500/50 rounded-xl w-full max-w-md shadow-2xl overflow-hidden font-sans flex flex-col">
        <div className="bg-zinc-800 p-4 border-b border-zinc-700 flex justify-between items-center">
          <h3 className="font-bold text-sky-300 flex items-center gap-2"><Sliders size={18}/> VNA Calibration Procedure</h3>
          <button onClick={close} className="text-gray-400 hover:text-white"><X size={20}/></button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-zinc-300">Select calibration standard plane and execute vector error correction.</p>

          <label className="block text-xs text-zinc-400">Calibration Standard Type
            <select
              value={calType}
              disabled={calibrating}
              onChange={e => setCalType(e.target.value)}
              className="mt-1 w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-zinc-200"
            >
              <option value="Response (Thru)">Response (Thru)</option>
              <option value="Open Standard">Open Standard</option>
              <option value="Short Standard">Short Standard</option>
              <option value="Load Standard (50Ω)">Load Standard (50Ω)</option>
              <option value="SOLT 1-Port (Open/Short/Load/Thru)">Full 1-Port SOLT Calibration</option>
              <option value="User Fixture Compensation">User-Defined Fixture Compensation</option>
            </select>
          </label>

          <div className="bg-zinc-950 p-3 rounded border border-zinc-800 text-[11px] font-mono space-y-1 text-zinc-400">
            <div>Current Freq Range: {(state.vna.center - state.vna.span/2).toFixed(0)} Hz — {(state.vna.center + state.vna.span/2).toFixed(0)} Hz</div>
            <div>Chamber Temp at Cal: {fmtTemp(state.chamber.temperature)}</div>
            <div>Pressure at Cal: {fmtPressureShown(state.chamber.pressure)}</div>
          </div>

          {calibrating && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono text-sky-300">
                <span>Executing {calType}...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-zinc-950 h-2 rounded overflow-hidden border border-zinc-800">
                <div className="bg-sky-500 h-full transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
        </div>

        <div className="bg-zinc-950 p-4 border-t border-zinc-800 flex justify-end gap-2">
          <button onClick={close} disabled={calibrating} className="px-4 py-1.5 bg-zinc-800 text-zinc-300 rounded text-xs font-bold">Cancel</button>
          <button onClick={startCal} disabled={calibrating} className="px-4 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded text-xs font-bold">Start Calibration</button>
        </div>
      </div>
    </div>
  );
}

function SummaryRow({ page, title, subtitle, status, readout, primaryLabel, onPrimary, children }: any) {
  const key = `sphere.summary.${page}`;
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(key) === '1'; } catch { return false; } });
  const toggle = () => { const next = !open; setOpen(next); try { localStorage.setItem(key, next ? '1' : '0'); } catch { /* ignore */ } };
  return (
    <div className="summary-row">
      <div className="summary-row-head">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
          <p className="summary-status"><span aria-hidden="true">{status?.needs ? '△' : '●'}</span> {status?.text}{status?.needs ? ' — Needs Attention' : ''}</p>
          {readout && <p className="summary-readout">{readout}</p>}
        </div>
        <div className="summary-actions">
          {primaryLabel && <button type="button" className="chrome-button" onClick={onPrimary || toggle}>{primaryLabel}</button>}
          <button type="button" className="chrome-button" aria-expanded={open} aria-controls={`summary-detail-${page}`} onClick={toggle}>
            {open ? 'Hide details' : 'Expand details'}
          </button>
        </div>
      </div>
      {open && <div id={`summary-detail-${page}`} className="summary-detail">{children}</div>}
    </div>
  );
}

function CommandPalette({ state, dispatch, close, performSweep, exportCsv, exportJson, difficulty, chooseDifficulty, navigate, openAssistant, openExports }) {
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState(0);
  const [actionsMod, setActionsMod] = useState<typeof import('./technician/actions') | null>(null);
  const inputRef = useRef(null);
  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => {
    let alive = true;
    import('./technician/actions').then(m => { if (alive) setActionsMod(m); });
    return () => { alive = false; };
  }, []);
  const ctx = { getState: () => state, dispatch, helpers: { performSweep, exportCsv, exportJson } };
  const remember = (label: string) => {
    try {
      const prev = JSON.parse(localStorage.getItem('sphere.paletteRecents') || '[]');
      localStorage.setItem('sphere.paletteRecents', JSON.stringify([label, ...prev.filter((x: string) => x !== label)].slice(0, 4)));
    } catch { /* ignore */ }
  };
  const recents: string[] = (() => { try { return JSON.parse(localStorage.getItem('sphere.paletteRecents') || '[]').slice(0, 4); } catch { return []; } })();
  type Entry = { label: string; group: string; aliases: string; disabled?: boolean; reason?: string; detail?: string; action: () => void };
  const gotoCommands: Entry[] = PAGE_IDS.map(id => {
    const locked = !availableAt(difficulty, id);
    const need = requiredLevel(id);
    return {
      label: id === 'copilot' ? 'Open Lab Assistant' : `Go to ${PAGE_LABELS[id]}`,
      group: 'Jump to Workspace',
      aliases: `${PAGE_LABELS[id]} ${PAGE_SUBLABELS[id] || ''} ${PAGE_ALIASES[id] || ''}`,
      detail: locked ? `${PAGE_LABELS[id]} — raise level to ${need}` : (PAGE_SUBLABELS[id] || ''),
      action: () => { if (locked) chooseDifficulty(need); if (id === 'copilot') openAssistant('assistant'); else navigate(id); },
    };
  });
  const exportCommands: Entry[] = [
    { label: 'Export / download — all downloads', group: 'Export', aliases: 'download export csv json png report bundle', action: () => openExports() },
    { label: 'Export simulation run CSV', group: 'Export', aliases: 'download export csv runs records', action: () => exportCsv() },
    { label: 'Export session bundle JSON', group: 'Export', aliases: 'download export json bundle', action: () => exportJson() },
  ];
  const helpCommands: Entry[] = [
    { label: 'Open Lab Assistant (help)', group: 'Glossary & Help', aliases: 'help assistant copilot dr wire ask', action: () => openAssistant('assistant') },
    { label: 'Open Glossary', group: 'Glossary & Help', aliases: 'help glossary terms definitions', action: () => openAssistant('glossary') },
    { label: 'Open Procedure', group: 'Glossary & Help', aliases: 'help procedure manual steps', action: () => openAssistant('procedure') },
    { label: 'Open Videos', group: 'Glossary & Help', aliases: 'help videos tutorials', action: () => openAssistant('videos') },
    ...Object.values(GLOSSARY).map((g: any) => ({
      label: `Glossary: ${g.title}`, group: 'Glossary & Help', aliases: `${g.title} ${g.desc}`,
      detail: g.desc.slice(0, 140), action: () => openAssistant('glossary'),
    })),
    ...Object.values(OVERVIEW_HELP).slice(0, 121).map((g: any) => ({
      label: `Help: ${g.title}`, group: 'Glossary & Help', aliases: `${g.title} ${g.desc || ''}`,
      detail: (g.desc || '').slice(0, 140), action: () => { navigate('overview'); },
    })),
  ];
  const actionCommands: Entry[] = actionsMod ? actionsMod.paletteEntries(state).map(e => ({
    label: e.disabled ? `${e.label} — ${e.reason}` : e.label,
    group: 'Run Safe Simulation Action', aliases: `${e.label} ${e.category}`,
    disabled: e.disabled, reason: e.reason,
    action: () => {
      const r = actionsMod.execute(ctx, e.id);
      if (r.status === "needs-confirmation") {
        dispatch({ type: "SET_UI", patch: { confirmModal: { title: `Confirm: ${e.label}`, desc: r.text, onConfirm: () => { actionsMod.execute(ctx, e.id, {}, { confirmed: true }); dispatch({ type: "SET_UI", patch: { confirmModal: null } }); } } } });
      } else if (r.status !== "started") dispatch({ type: "ALARM", text: `${e.label}: ${r.reason}`, severity: "warning" });
    },
  })) : [];
  const all = [...gotoCommands, ...exportCommands, ...actionCommands, ...helpCommands];
  const q = query.trim().toLowerCase();
  const fuzzy = (text: string) => { let i = 0; for (const ch of text) { if (ch === q[i]) i++; if (i === q.length) return true; } return q.length === 0; };
  const matches = (c: Entry) => {
    if (!q) return true;
    const hay = `${c.label} ${c.aliases}`.toLowerCase();
    return q.split(/\s+/).every(tok => hay.includes(tok)) || fuzzy(hay.replace(/\s+/g, ''));
  };
  let filtered = all.filter(matches);
  if (!q && recents.length) {
    const recentEntries = recents.map(label => all.find(c => c.label === label)).filter(Boolean).map((c: any) => ({ ...c, group: 'Recent' }));
    filtered = [...recentEntries, ...filtered.filter(c => !recents.includes(c.label))];
  }
  const groups = ['Recent', 'Jump to Workspace', 'Run Safe Simulation Action', 'Export', 'Glossary & Help'];
  const ordered = groups.flatMap(g => filtered.filter(c => c.group === g));
  const runEntry = (c: Entry) => { if (c.disabled) return; remember(c.label); c.action(); close(); };
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-start justify-center pt-20 p-4">
      <div className="bg-zinc-900 border border-zinc-700 rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden font-sans flex flex-col">
        <div className="p-3 border-b border-zinc-800 flex items-center gap-2 bg-zinc-950">
          <Search size={16} className="text-zinc-400" />
          <input
            ref={inputRef} value={query}
            onChange={e => { setQuery(e.target.value); setSel(0); }}
            onKeyDown={e => {
              if (e.key === 'Escape') { e.preventDefault(); close(); }
              else if (e.key === 'ArrowDown') { e.preventDefault(); setSel(v => Math.min(ordered.length - 1, v + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(v => Math.max(0, v - 1)); }
              else if (e.key === 'Enter') { const c = ordered[sel]; if (c) runEntry(c); else { openAssistant('assistant'); close(); } }
            }}
            aria-label="Search commands and workspaces"
            placeholder="Search workspaces, commands, glossary… (try 'sweep', 'start guided tour', 'vna')"
            className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <button onClick={close} aria-label="Close search" className="text-zinc-300 hover:text-white px-2 py-1 text-xs">Esc</button>
        </div>
        <div className="max-h-[420px] overflow-y-auto p-2 space-y-1" role="listbox" aria-label="Search results">
          {ordered.length ? groups.map(g => {
            const rows = ordered.filter(c => c.group === g);
            if (!rows.length) return null;
            return (
              <div key={g}>
                <div className="nav-group-heading px-2 pt-2">{g}</div>
                {rows.map(c => {
                  const i = ordered.indexOf(c);
                  return (
                    <button key={`${g}-${c.label}`} role="option" aria-selected={i === sel} disabled={c.disabled}
                      onClick={() => runEntry(c)}
                      className={`w-full text-left px-3 py-2 rounded flex justify-between items-center gap-3 text-sm transition ${i === sel ? "bg-sky-500/20 text-sky-200 " : ""}${c.disabled ? "opacity-40 cursor-not-allowed bg-zinc-950 text-zinc-500" : "hover:bg-sky-500/10 hover:text-sky-300 text-zinc-300"}`}>
                      <span className="font-medium">{c.label}{c.detail ? <small className="block text-zinc-500">{c.detail}</small> : null}</span>
                      <span className="text-[10px] font-mono bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800 text-zinc-500">{c.group}</span>
                    </button>
                  );
                })}
              </div>
            );
          }) : (
            <div className="p-8 text-center text-zinc-400 text-sm">No workspace, action, or glossary term matches '{query}'. Try searching by concept (e.g., 'vibration', 'clock', 'vacuum', '21 kHz') or press Enter to ask the Lab Assistant.</div>
          )}
        </div>
        <div className="bg-zinc-950 p-2.5 border-t border-zinc-800 text-[10px] text-zinc-500 flex justify-between">
          <span>Use arrow keys / click to select</span><span>S.P.H.E.R.E. Command Palette</span>
        </div>
      </div>
    </div>
  );
}

function StartupWizard({ state, dispatch, close }) {
  const [step, setStep] = useState(1);
  const isTraining = state.facility.mode === "training";

  const isStepDone = (s) => {
    switch(s) {
      case 1: return state.facility.power;
      case 2: return state.clock.locked;
      case 3: return !state.chamber.doorOpen && state.chamber.vent;
      case 4: return state.chamber.pressure < 50;
      case 5: return state.chamber.pressure < 1e-3;
      case 6: return Math.abs(state.chamber.temperature - state.chamber.targetTemp) < 0.1;
      case 7: return state.vna.power && state.vna.rf && state.vna.calibrated;
      case 8: return state.scope.power && !state.scope.booting;
      case 9: return state.ldv.power && state.ldv.shutter;
      case 10: return state.stage.homed;
      default: return true;
    }
  };

  const autoFixStep = (s) => {
    switch(s) {
      case 1: dispatch({ type: "POWER", value: true }); break;
      case 2: dispatch({ type: "PATCH", domain: "clock", patch: { power: true, locked: true } }); break;
      case 3: dispatch({ type: "PATCH", domain: "chamber", patch: { doorOpen: false, vent: true } }); break;
      case 4: dispatch({ type: "PATCH", domain: "chamber", patch: { vent: false, roughing: true } }); break;
      case 5: dispatch({ type: "PATCH", domain: "chamber", patch: { vent: false, roughing: true, turbo: true, pressure: 1e-4 } }); break;
      case 6: dispatch({ type: "PATCH", domain: "chamber", patch: { thermostat: true, temperature: state.chamber.targetTemp } }); break;
      case 7: dispatch({ type: "PATCH", domain: "vna", patch: { power: true, rf: true } }); dispatch({ type: "CALIBRATE_VNA", calType: "SOLT 1-Port" }); break;
      case 8: dispatch({ type: "PATCH", domain: "scope", patch: { power: true, running: true } }); break;
      case 9: dispatch({ type: "PATCH", domain: "ldv", patch: { power: true, shutter: true } }); break;
      case 10: dispatch({ type: "HOME_STAGE" }); break;
      default: break;
    }
  };

  const steps = [
    { num: 1, title: "Initialize Facility Power", desc: "Ensure main AC breaker is online to energize instrument racks." },
    { num: 2, title: "Lock Master Rubidium Clock", desc: "Turn on SRS FS725 clock and achieve external 10 MHz lock." },
    { num: 3, title: "Verify Chamber Seals", desc: "Confirm chamber access door is closed and sealed." },
    { num: 4, title: "Rough Evacuation", desc: "Engage roughing pump to reduce chamber pressure below 50 Torr." },
    { num: 5, title: "High-Vacuum Turbo Pump", desc: "Engage turbomolecular pump to reach deep vacuum (< 1e-3 Torr)." },
    { num: 6, title: "Thermal Stabilization", desc: "Allow active thermostat to settle temperature drift to < 0.03°C." },
    { num: 7, title: "Calibrate VNA & Enable RF", desc: "Power Keysight VNA, enable RF output, and execute calibration." },
    { num: 8, title: "Power On the Oscilloscope", desc: "Switch on the Teledyne LeCroy WaveSurfer 4104HD scope. It runs a short self-test, then shows live waveforms: the RF tone, the vibrometer signal, the clock and the room around the chamber. Open the Oscilloscope page afterwards to try the guided scenarios." },
    { num: 9, title: "Engage LDV System", desc: "Power Polytec vibrometer and open mechanical laser shutter." },
    { num: 10, title: "Home XYZ Stage", desc: "Home precision non-magnetic positioning stage to reference origin (0,0,0)." }
  ];
  const remaining = steps.filter(x => !isStepDone(x.num)).length;
  const doAll = () => { for (const x of steps) if (!isStepDone(x.num)) autoFixStep(x.num); };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-emerald-500/50 rounded-xl w-full max-w-3xl max-h-[92vh] shadow-2xl overflow-hidden font-sans flex flex-col" role="dialog" aria-modal="true" aria-label="Facility bring-up and startup wizard">
        <div className="bg-zinc-800 p-4 border-b border-zinc-700 flex justify-between items-center gap-3">
          <h3 className="font-bold text-emerald-400 flex items-center gap-2"><Wrench size={18}/> Facility Bring-Up & Startup Wizard</h3>
          <span className="ml-auto"><LabClock variant="screen" /></span>
          <button onClick={close} className="text-gray-400 hover:text-white" aria-label="Close startup wizard"><X size={20}/></button>
        </div>

        <div className="p-5 flex-1 overflow-y-auto sc-grid">
          <StartupChecklist state={state} current={step} onPick={setStep} />
          <div className="space-y-4">
            <div className="flex justify-between text-xs text-zinc-400 font-mono">
              <span>Step {step} of {steps.length}</span>
              <span>{remaining === 0 ? "All steps complete" : `${remaining} step${remaining === 1 ? "" : "s"} still to do`}</span>
            </div>

            <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full transition-all duration-300" style={{ width: `${(step / steps.length) * 100}%` }} />
            </div>

            <div className="bg-zinc-950 p-4 rounded-lg border border-zinc-800 space-y-2">
              <h4 className="font-bold text-base text-zinc-100 flex items-center gap-2">
                {steps[step - 1].title}
                {isStepDone(step) ? <CheckCircle2 size={16} className="text-emerald-400" /> : <AlertTriangle size={16} className="text-amber-400" />}
              </h4>
              <p className="text-sm text-zinc-300 leading-relaxed">{steps[step - 1].desc}</p>
              {step === 8 && <ScopePowerArt power={state.scope.power} booting={!!state.scope.booting} progress={state.scope.bootProgress || 0} />}
              {step === 8 && <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!state.facility.power} onClick={() => dispatch({ type: "PATCH", domain: "scope", patch: { power: !state.scope.power, running: true } })} className={`rounded border px-3 py-1.5 text-xs font-bold ${state.scope.power ? "border-amber-500 bg-amber-950/50 text-amber-200" : "border-zinc-600 bg-zinc-800 text-zinc-200"} disabled:opacity-40`}>{state.scope.power ? "Switch scope OFF" : "Switch scope ON"}</button>
                <button type="button" onClick={() => { close(); dispatch({ type: "SET_UI", patch: { active: "scope" } }); }} className="rounded border border-sky-600 px-3 py-1.5 text-xs font-bold text-sky-200">Open Oscilloscope page →</button>
              </div>}
            </div>

            <div className="flex flex-wrap gap-2">
              {isTraining && (
                <button
                  onClick={() => autoFixStep(step)}
                  className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded text-xs transition"
                >
                  Do this for me (Training Auto-Fix)
                </button>
              )}
              {isTraining && remaining > 1 && (
                <button onClick={doAll} className="py-2 px-3 bg-emerald-900 hover:bg-emerald-800 border border-emerald-600 text-emerald-100 font-bold rounded text-xs transition">Do all {remaining} remaining steps</button>
              )}
              {!isTraining && (
                <button
                  onClick={() => setStep(s => Math.min(steps.length, s + 1))}
                  className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded text-xs transition"
                >
                  Skip for Free-Lab
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="bg-zinc-950 p-4 border-t border-zinc-800 flex justify-between items-center">
          <button disabled={step === 1} onClick={() => setStep(s => Math.max(1, s - 1))} className="px-4 py-1.5 bg-zinc-800 disabled:opacity-40 text-zinc-300 rounded text-xs font-bold">Previous</button>
          <button onClick={() => step < steps.length ? setStep(s => s + 1) : close()} className="px-4 py-1.5 bg-emerald-600 text-white rounded text-xs font-bold">
            {step === steps.length ? "Finish Wizard" : "Next Step"}
          </button>
        </div>
      </div>
    </div>
  );
}

function TrainingMode({ state, dispatch, HelpInfo }) {
  const checkStep = (stepNum) => {
    switch(stepNum) {
      case 1: return state.facility.power;
      case 2: return state.clock.locked;
      case 3: return !state.chamber.vent && state.chamber.pressure < 1e-3;
      case 4: return state.vna.power && state.vna.rf;
      case 5: return state.ldv.power && state.ldv.shutter;
      case 6: return state.experiment.records.length > 0;
      default: return false;
    }
  };

  const handleBadgeAward = (badgeName, stepNum) => {
    if (checkStep(stepNum) && !state.badges.includes(badgeName)) {
      dispatch({ type: "AWARD_BADGE", badge: badgeName });
    }
  };

  return (
    <div className="space-y-4"><ScanAutomationPanel state={state} dispatch={dispatch} /><LDVScopePanel state={state} />
      <div>
        <h1 className="text-xl font-bold flex items-center">Training Mode & Interactive Checklist <HelpInfo termKey="location_variable" /></h1>
        <p className="mt-1 text-sm text-zinc-400">Follow the interactive checklist below. Complete each step to earn professional laboratory badges and master experimental metrology.</p>
      </div>

      <div className="grid gap-3">
        {PROCEDURE_STEPS.map((s) => {
          const completed = checkStep(s.step);
          const hasBadge = state.badges.includes(s.badge);
          return (
            <div key={s.step} className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 ${completed ? "bg-emerald-950/20 border-emerald-500/40" : "bg-zinc-950 border-zinc-800"}`}>
              <div className="flex gap-3 items-start">
                <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${completed ? "bg-emerald-500/20 border-emerald-500 text-emerald-300" : "bg-zinc-800 border-zinc-700 text-zinc-400"}`}>
                  {s.step}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-zinc-100 flex items-center gap-2">
                    {s.title} {completed && <CheckCircle2 size={16} className="text-emerald-400"/>}
                  </h4>
                  <p className="text-xs text-zinc-400 mt-1">{s.desc}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                <span className="text-[10px] bg-zinc-900 border border-zinc-700 text-zinc-300 px-2 py-1 rounded">Badge: {s.badge}</span>
                {completed && !hasBadge && (
                  <button onClick={() => handleBadgeAward(s.badge, s.step)} className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-bold transition">
                    Claim Badge
                  </button>
                )}
                {hasBadge && (
                  <span className="px-3 py-1 bg-sky-500/20 border border-sky-500/40 text-sky-300 rounded text-xs font-bold flex items-center gap-1">
                    <Award size={12}/> Earned
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChallengeMode({ state, dispatch, HelpInfo }) {
  const activeId = state.activeChallenge;
  useEffect(() => {
    const c = CHALLENGES.find(x => x.id === activeId);
    if (c && !state.challengePassed[c.id] && c.check(state)) dispatch({ type: "CHALLENGE_COMPLETE", id: c.id });
  });
  const solvedCount = CHALLENGES.filter(c => state.challengePassed[c.id]).length;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center">Challenge Mode & Troubleshooting <HelpInfo termKey="fault_sim" /></h1>
        <p className="mt-1 text-sm text-zinc-400">Start a challenge to set up its fault condition, then solve it with the instrument controls. Nothing counts as solved before it is started. {solvedCount}/{CHALLENGES.length} solved.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {CHALLENGES.map((c) => {
          const started = activeId === c.id, passed = !!state.challengePassed[c.id];
          const status = passed ? "SOLVED" : started ? "ACTIVE" : "NOT STARTED";
          return (
            <div key={c.id} className={`p-4 rounded-lg border flex flex-col justify-between space-y-3 ${passed ? "bg-emerald-950/20 border-emerald-500/40" : "bg-zinc-950 border-zinc-800"}`}>
              <div>
                <div className="flex justify-between items-center mb-2">
                  <h3 className="font-bold text-sm text-zinc-100">{c.title}</h3>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${passed ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : started ? "bg-amber-500/20 text-amber-300 border border-amber-500/30" : "bg-zinc-800 text-zinc-400 border border-zinc-700"}`}>{status}</span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">{c.desc}</p>
                {c.id === "c1" && started && !passed && <p className="phase1-note">Faraday cage is {state.chamber.faraday ? "on" : "OFF"} · scope {state.scope.power ? "on" : "off"}. Shielding controls are on the Chamber page.</p>}
                {c.id === "c4" && started && !passed && <p className="phase1-note">Plan points: {planPointCount(state)} (need ≥5) · randomized: {state.experiment.randomized ? "yes" : "no"} · blind ground truth: {state.model.hiddenTruth ? "on" : "off"}.</p>}
                {c.id === "c4" && started && !passed && (
                  <div className="phase1-row">
                    <button type="button" onClick={() => dispatch({ type: "PATCH", domain: "experiment", patch: { step: 5 } })}>Use 5 mm step (9 points)</button>
                    <button type="button" onClick={() => dispatch({ type: "PATCH", domain: "experiment", patch: { randomized: true } })}>Randomize order</button>
                    <button type="button" onClick={() => dispatch({ type: "PATCH", domain: "model", patch: { hiddenTruth: true } })}>Enable blind truth</button>
                  </div>)}
              </div>
              <div className="phase1-row">
                <button type="button" onClick={() => dispatch({ type: "CHALLENGE_START", id: c.id })}>{started || passed ? "Restart challenge" : "Start challenge"}</button>
                {(started || passed) && <button type="button" onClick={() => dispatch({ type: "CHALLENGE_RESET", id: c.id })}>Reset</button>}
                {started && !passed && <button type="button" onClick={() => dispatch({ type: "SET_UI", patch: { active: c.page } })}>Open controls →</button>}
                <span className={`text-xs font-semibold ${passed ? "text-emerald-400" : "text-zinc-500"}`}>{passed ? "✓ Challenge verified successfully" : started ? "Awaiting correct instrument state..." : "Press Start to set up the fault."}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────── Copilot, Fault Injector, Notebook ───────────── */
function LabCopilot({ state, dispatch, validationResult, f0 }) {
  const tips = useMemo(() => getCopilotAdvice(state, validationResult), [state, validationResult]);
  const rules = validationResult.rules;
  const passN = rules.filter(r => r.status === "Pass").length;
  const score = Math.round(passN * 100 / rules.length);
  const recs = state.experiment.records || [];
  const macro = state.macro;
  const macroRunning = macro.status === "preparing" || macro.status === "scanning";
  const macroRecords = macro.status === "scanning"
    ? recs.filter(r => r.runId === state.experiment.id).length
    : macro.result?.records || 0;
  const macroSteps = [
    ["Facility power", !!state.facility.power],
    ["Clock reference", !!state.clock.locked],
    ["Chamber conditions", state.chamber.pressure < 1e-3 && Math.abs(state.chamber.temperature - state.chamber.targetTemp) < 0.03],
    ["VNA calibration and RF", !!(state.vna.power && state.vna.rf && state.vna.calibrated)],
    ["Oscilloscope capture", !!(state.scope.power && !state.scope.booting && state.scope.running)],
    ["LDV 3D scan", !!(macro.ldvScanId && state.ldv.scanResult?.id === macro.ldvScanId && !state.ldv.scanActive)],
    ["Stage scan and saved records", macro.status === "completed"]
  ] as const;
  const [answer, setAnswer] = useState("");
  const ask = q => {
    if (q === "why") {
      const bad = rules.filter(r => r.status !== "Pass");
      setAnswer(bad.length ? `Status is ${validationResult.overall} because: ${bad.map(b => `${b.rule} (${b.details})`).join("; ")}.` : "All validation rules pass, so measurements are currently VALID.");
    } else if (q === "unc") {
      if (!recs.length) return setAnswer("No records yet. Take a measurement or run a scan first.");
      const u = recs.map(r => Number(r.uncertaintyHz) || 0), mean = u.reduce((a, b) => a + b, 0) / u.length;
      setAnswer(`Across ${recs.length} records, mean uncertainty is ${mean.toFixed(3)} Hz and the worst is ${Math.max(...u).toFixed(3)} Hz (limit 1 Hz).`);
    } else if (q === "f0") {
      setAnswer(`Model resonance is ${(f0 / 1000).toFixed(4)} kHz, a ${(f0 - BASE_FREQUENCY).toFixed(2)} Hz shift from the ${(BASE_FREQUENCY / 1000).toFixed(1)} kHz base.`);
    } else if (q === "sig") {
      if (recs.length < 5) return setAnswer("At least 5 valid synthetic records are needed for this descriptive summary. Simulator data cannot establish a physical location effect.");
      const good = recs.filter(r => r.valid !== false && !r.excluded && r.resonanceShift !== undefined);
      if (good.length < 5) return setAnswer(`Only ${good.length} valid records carry a frequency shift. Collect more valid data.`);
      const v = good.map(r => Number(r.resonanceShift)), m = v.reduce((a, b) => a + b, 0) / v.length;
      const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1));
      setAnswer(`Synthetic shifts: mean ${m.toFixed(3)} Hz, std dev ${sd.toFixed(3)} Hz over ${v.length} records. This is a descriptive summary, not an inferential significance test or experimental evidence.`);
    }
  };
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><BrainCircuit size={20} className="text-sky-300" /> AI Laboratory Copilot</h1>
        <p className="mt-1 text-sm text-zinc-400">Rule-based assistant that reads live instrument state, ranks what to fix next and answers common questions. Runs locally with no network calls.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Readiness</div>
          <div className="mt-1 font-mono text-3xl text-sky-300">{score}%</div>
          <div className="mt-2 h-2 rounded bg-zinc-900 overflow-hidden"><div className={`h-full ${score === 100 ? "bg-emerald-400" : score > 60 ? "bg-amber-400" : "bg-rose-500"}`} style={{ width: `${score}%` }} /></div>
          <div className="mt-2 text-xs text-zinc-400">{passN}/{rules.length} validation rules passing · {validationResult.overall}</div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 md:col-span-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Ask the Copilot</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {[["why", "Why is my data not valid?"], ["unc", "What's my uncertainty?"], ["f0", "Current resonance?"], ["sig", "Is the effect significant?"]].map(([k, l]) => (
              <button key={k} onClick={() => ask(k)} className="rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800">{l}</button>
            ))}
          </div>
          <div className="mt-3 min-h-[44px] rounded bg-black/40 p-3 text-xs leading-relaxed text-sky-100" aria-live="polite">{answer || "Pick a question above."}</div>
        </div>
      </div>
      <section className="rounded-lg border border-sky-500/30 bg-sky-950/10 p-4" aria-labelledby="copilot-macro-title">
        <div className="flex flex-wrap items-start gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky-500/15 text-sky-300"><FlaskConical size={18} /></div>
          <div className="min-w-0 flex-1">
            <h2 id="copilot-macro-title" className="text-sm font-bold text-zinc-100">Full laboratory macro</h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">One click prepares the chamber, clock, VNA, oscilloscope and LDV, waits for valid conditions, runs a randomized five-position acquisition, and saves the results to Runs and the Notebook. Existing records are retained.</p>
          </div>
          {macroRunning ? (
            <button onClick={() => dispatch({ type: "CANCEL_MACRO" })} className="flex items-center gap-1.5 rounded border border-rose-500/50 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/10">
              <Square size={13} /> Stop macro
            </button>
          ) : (
            <button
              onClick={() => dispatch({ type: "START_MACRO" })}
              disabled={state.experiment.active || state.ldv.scanActive}
              className="flex items-center gap-1.5 rounded bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play size={13} /> Run full macro
            </button>
          )}
        </div>
        {macro.status !== "idle" && (
          <div className="mt-4 rounded border border-zinc-800 bg-black/30 p-3" role="status" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`text-xs font-bold uppercase tracking-wide ${macro.status === "completed" ? "text-emerald-300" : macro.status === "blocked" || macro.status === "cancelled" ? "text-amber-300" : "text-sky-300"}`}>
                {macro.status === "preparing" ? "Preparing" : macro.status === "scanning" ? "Running" : macro.status}
              </div>
              <div className="text-[11px] text-zinc-400">{macro.message}</div>
            </div>
            {macro.status === "scanning" && (
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                <div>
                  <div className="mb-1 flex justify-between text-[10px] text-zinc-400"><span>VNA acquisitions</span><span>{macroRecords}/{state.experiment.scanPath.length}</span></div>
                  <div className="h-1.5 overflow-hidden rounded bg-zinc-800"><div className="h-full bg-sky-400 transition-all" style={{ width: `${Math.round((state.experiment.scanProgress || 0) * 100)}%` }} /></div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[10px] text-zinc-400"><span>LDV 3D scan</span><span>{Math.round((state.ldv.scanProgress || 0) * 100)}%</span></div>
                  <div className="h-1.5 overflow-hidden rounded bg-zinc-800"><div className="h-full bg-violet-400 transition-all" style={{ width: `${Math.round((state.ldv.scanProgress || 0) * 100)}%` }} /></div>
                </div>
              </div>
            )}
            {macro.status === "completed" && macro.result && (
              <div className="mt-2 text-xs text-emerald-200">
                Run {macro.result.runId}: {macro.result.records} measurement{macro.result.records === 1 ? "" : "s"}, {macro.result.validRecords} valid · LDV {macro.result.ldvVerdict} · {macro.result.validation}
              </div>
            )}
            <div className="mt-3 grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">
              {macroSteps.map(([label, done]) => (
                <div key={label} className={`flex items-center gap-1.5 text-[10px] ${done ? "text-emerald-300" : "text-zinc-500"}`}>
                  <CheckCircle2 size={12} /> {label}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
      <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
        <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500">Suggested next steps</div>
        {tips.length === 0 ? <div className="text-sm text-emerald-300">Nothing to fix. Carry on.</div> : (
          <ol className="space-y-2">
            {tips.map((t, i) => (
              <li key={t.title} className="flex items-start gap-3 rounded border border-zinc-800 bg-zinc-900/60 p-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sky-500/20 font-mono text-xs text-sky-300">{i + 1}</span>
                <div className="min-w-0 flex-1"><div className="text-sm font-bold text-zinc-100">{t.title}</div><div className="text-xs text-zinc-400">{t.body}</div></div>
                <button onClick={() => dispatch({ type: "SET_UI", patch: { active: t.tab } })} className="shrink-0 rounded border border-sky-500/40 px-2 py-1 text-[11px] font-bold text-sky-300 hover:bg-sky-500/10">Go →</button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function FaultInjector({ state, dispatch }) {
  const drill = state.faultDrill || {};
  const blind = drill.hiddenKey && !drill.revealed;
  const keys = Object.keys(FAULT_CATALOG);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><AlertTriangle size={20} className="text-amber-300" /> Fault Injector</h1>
        <p className="mt-1 text-sm text-zinc-400">Inject realistic equipment failures to practise troubleshooting. Faults affect the physics model, validation and alarms.</p>
      </div>
      <div className="rounded-lg border border-amber-500/30 bg-amber-950/10 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-auto"><div className="text-sm font-bold text-amber-200">Blind fault drill</div><div className="text-xs text-zinc-400">A random fault is injected without telling you which. Diagnose it from instrument symptoms.</div></div>
          <button disabled={!state.facility.power} onClick={() => dispatch({ type: "START_FAULT_DRILL" })} className="rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-black disabled:opacity-40">Start drill</button>
          {blind && <button onClick={() => dispatch({ type: "REVEAL_FAULT_DRILL" })} className="rounded border border-zinc-600 px-3 py-1.5 text-xs font-bold">Reveal answer</button>}
          <button onClick={() => dispatch({ type: "CLEAR_FAILURES" })} className="rounded border border-emerald-500/50 px-3 py-1.5 text-xs font-bold text-emerald-300">Clear all faults</button>
        </div>
        {!state.facility.power && <div className="mt-2 text-xs text-zinc-500">Close the main breaker to run a drill.</div>}
        {blind && <div className="mt-3 text-xs text-amber-200">Drill running. Check the Validation panel, scope, VNA and chamber for clues.</div>}
        {drill.hiddenKey && drill.revealed && <div className="mt-3 rounded bg-black/40 p-3 text-xs text-zinc-200"><b>{FAULT_CATALOG[drill.hiddenKey].title}.</b> {FAULT_CATALOG[drill.hiddenKey].fix}</div>}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {keys.map(k => {
          const on = !!state.failures[k], hidden = blind && on;
          return (
            <div key={k} className={`rounded-lg border p-4 ${on ? "border-rose-500/40 bg-rose-950/20" : "border-zinc-800 bg-zinc-950"}`}>
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold">{hidden ? "??? (hidden by drill)" : FAULT_CATALOG[k].title}</div>
                <button disabled={blind} onClick={() => dispatch({ type: "SET_FAILURE", key: k, value: !on })} aria-pressed={on} className={`rounded px-2.5 py-1 text-[11px] font-bold disabled:opacity-40 ${on ? "bg-rose-500 text-black" : "border border-zinc-600 text-zinc-200"}`}>{on ? "ACTIVE · clear" : "Inject"}</button>
              </div>
              <div className="mt-2 text-xs text-zinc-400">{hidden ? "Symptoms hidden during a blind drill." : `Symptoms: ${FAULT_CATALOG[k].symptoms}`}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LabNotebook({ state, dispatch, validationResult, f0 }) {
  const [text, setText] = useState("");
  const [tag, setTag] = useState("observation");
  const [filter, setFilter] = useState("all");
  const tags = ["observation", "hypothesis", "anomaly", "result", "todo"];
  const add = () => {
    if (!text.trim()) return;
    const c = state.chamber;
    dispatch({ type: "NOTEBOOK_ADD", entry: {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, tag, text: text.trim(), time: new Date().toLocaleString(), operator: operatorTag(state.operator), simTime: Math.floor(state.facility.simulationTime),
      snapshot: { f0Hz: Number(f0.toFixed(3)), tempC: Number(c.temperature.toFixed(3)), pressure: fmtPressure(c.pressure), clockLocked: state.clock.locked, validation: validationResult.overall, stage: [state.stage.actualX ?? state.stage.x, state.stage.actualY ?? state.stage.y, state.stage.actualZ ?? state.stage.z].map(v => Number(v.toFixed(2))) }
    } });
    setText("");
  };
  const shown = state.notebook.filter(n => filter === "all" || n.tag === filter);
  const exportMd = () => {
    const md = ["# S.P.H.E.R.E. Lab Notebook", "", ...[...state.notebook].reverse().map(n => `## [${n.tag}] ${n.time}${n.operator ? ` · operator ${n.operator}` : ""} (sim t=${n.simTime}s)\n\n${n.text}\n\n- f0: ${n.snapshot.f0Hz} Hz\n- Temp: ${n.snapshot.tempC} °C\n- Pressure: ${n.snapshot.pressure}\n- Clock locked: ${n.snapshot.clockLocked}\n- Validation: ${n.snapshot.validation}\n- Stage XYZ: ${n.snapshot.stage.join(", ")} mm\n`)].join("\n");
    downloadBlob(new Blob([md], { type: "text/markdown;charset=utf-8" }), "sphere-lab-notebook.md");
  };
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><FileText size={20} className="text-sky-300" /> Lab Notebook</h1>
        <p className="mt-1 text-sm text-zinc-400">Each entry automatically records a snapshot of the instrument state. The notebook survives breaker cycles and is saved in this browser, so it comes back after a reload if you choose to resume.</p>
      </div>
      <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 space-y-2">
        <textarea value={text} onChange={e => setText(e.target.value)} rows={3} placeholder="Write an observation, hypothesis or note…" className="w-full rounded border border-zinc-700 bg-zinc-900 p-2 text-sm text-zinc-100" />
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Entry tag" value={tag} onChange={e => setTag(e.target.value)} className="rounded border border-zinc-700 bg-zinc-900 p-1.5 text-xs">{tags.map(t => <option key={t}>{t}</option>)}</select>
          <button onClick={add} disabled={!text.trim()} className="rounded bg-sky-500 px-3 py-1.5 text-xs font-bold text-black disabled:opacity-40">Add entry</button>
          <div className="ml-auto flex items-center gap-2">
            <select aria-label="Filter by tag" value={filter} onChange={e => setFilter(e.target.value)} className="rounded border border-zinc-700 bg-zinc-900 p-1.5 text-xs"><option value="all">all tags</option>{tags.map(t => <option key={t}>{t}</option>)}</select>
            <button onClick={exportMd} disabled={!state.notebook.length} className="flex items-center gap-1 rounded border border-zinc-600 px-3 py-1.5 text-xs font-bold disabled:opacity-40"><Download size={12} /> Export .md</button>
          </div>
        </div>
      </div>
      {shown.length === 0 ? <div className="text-sm text-zinc-500">No entries yet.</div> : (
        <ul className="space-y-2">
          {shown.map(n => (
            <li key={n.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
              <div className="flex items-center gap-2 text-[11px] text-zinc-500"><span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-bold text-sky-300">{n.tag}</span><span>{n.time}</span>{n.operator && <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-sky-200">[{n.operator}]</span>}<span>sim t={n.simTime}s</span>
                <button onClick={() => dispatch({ type: "NOTEBOOK_DELETE", id: n.id })} className="ml-auto text-zinc-500 hover:text-rose-400" aria-label="Delete entry"><X size={14} /></button></div>
              <div className="mt-1 whitespace-pre-wrap text-sm text-zinc-100">{n.text}</div>
              <div className="mt-2 font-mono text-[10px] text-zinc-500">f0 {n.snapshot.f0Hz} Hz · {n.snapshot.tempC} °C · {n.snapshot.pressure} · clock {n.snapshot.clockLocked ? "locked" : "unlocked"} · {n.snapshot.validation} · XYZ {n.snapshot.stage.join("/")}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ───────────── Shared graphics layer ───────────── */
const TW_FALLBACK = "\n.lab-root{font-family:\"Inter Tight\",\"Segoe UI\",system-ui,sans-serif;background:radial-gradient(1200px 600px at 70% -10%,rgba(56,189,248,.07),transparent 60%),radial-gradient(900px 500px at 0% 100%,rgba(245,158,11,.05),transparent 60%),linear-gradient(#070a10,#05070b)}\n.lab-root .font-mono,.lab-root code,.lab-root table{font-family:\"JetBrains Mono\",\"Cascadia Mono\",ui-monospace,monospace;font-variant-numeric:tabular-nums}\n.lab-root h1{font-weight:600;letter-spacing:-.01em;color:#e8f1fb}\n.lab-root header{background:linear-gradient(#0d121b,#080b11);box-shadow:0 1px 0 rgba(125,211,252,.18),0 8px 24px rgba(0,0,0,.5)}\n.lab-root aside{background:linear-gradient(180deg,#0b1018,#070a10)}\n.lab-root section{background:radial-gradient(circle at 1px 1px,rgba(148,163,184,.07) 1px,transparent 0) 0 0/22px 22px,#080b11}\n.lab-root .rounded-lg.bg-zinc-950{background:linear-gradient(160deg,#10161f,#0a0e15);border-color:#1e2a38;box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 10px 30px rgba(0,0,0,.45)}\n.lab-root .rounded-xl.border-4{position:relative;border-color:#3a4553;background:repeating-linear-gradient(90deg,rgba(255,255,255,.025) 0 1px,transparent 1px 3px),linear-gradient(180deg,#2b3440,#161c25 55%,#0e1218);box-shadow:inset 0 2px 0 rgba(255,255,255,.12),inset 0 -3px 8px rgba(0,0,0,.6),0 18px 40px rgba(0,0,0,.6)}\n.lab-root .rounded-xl.border-4::before{content:\"\";position:absolute;inset:5px;pointer-events:none;background:radial-gradient(circle at 6px 6px,#aab4c2 0 2px,#3b4552 3px,transparent 4px),radial-gradient(circle at calc(100% - 6px) 6px,#aab4c2 0 2px,#3b4552 3px,transparent 4px),radial-gradient(circle at 6px calc(100% - 6px),#aab4c2 0 2px,#3b4552 3px,transparent 4px),radial-gradient(circle at calc(100% - 6px) calc(100% - 6px),#aab4c2 0 2px,#3b4552 3px,transparent 4px)}\n.lab-root .border-2.border-zinc-600.bg-black{position:relative;overflow:hidden;border-color:#0c1118;border-radius:10px;background:radial-gradient(ellipse at center,#07131f,#020509 75%);box-shadow:inset 0 0 40px rgba(56,189,248,.12),inset 0 0 0 1px #223244,0 0 0 2px #05080c}\n.lab-root .border-2.border-zinc-600.bg-black::after{content:\"\";position:absolute;inset:0;pointer-events:none;z-index:5;background:repeating-linear-gradient(0deg,rgba(0,0,0,.22) 0 1px,transparent 1px 3px),radial-gradient(ellipse at center,transparent 60%,rgba(0,0,0,.55)),linear-gradient(115deg,rgba(255,255,255,.05),transparent 30%)}\n.lab-root button{transition:background-color .15s,border-color .15s,transform .08s,box-shadow .15s}\n.lab-root button:not(:disabled):active{transform:translateY(1px)}\n.lab-root button:not(:disabled):hover{box-shadow:0 0 0 1px rgba(125,211,252,.25),0 4px 14px rgba(0,0,0,.4)}\n.lab-root button:disabled{filter:saturate(.4)}\n.lab-root :focus-visible{outline:2px solid #7dd3fc;outline-offset:2px}\n.lab-root input[type=range]{height:6px}\n.lab-root input[type=number],.lab-root select,.lab-root input:not([type]){background:linear-gradient(#05080d,#0a1018);border-color:#26364a}\n\n.lab-root .overflow-y-auto{scrollbar-width:thin;scrollbar-color:#2b3a4d #080b11}\n.lab-root ::-webkit-scrollbar{width:8px;height:8px}.lab-root ::-webkit-scrollbar-thumb{background:#2b3a4d;border-radius:8px}.lab-root ::-webkit-scrollbar-track{background:#080b11}\n.lab-root .recharts-cartesian-axis-tick-value{font-family:ui-monospace,monospace}\n.gas-p{}\n@keyframes gasdrift{0%,100%{transform:translate(0,0)}50%{transform:translate(18px,-12px)}}\n@keyframes ledbreath{0%,100%{filter:brightness(.85)}50%{filter:brightness(1.35)}}\n@media (prefers-reduced-motion:reduce){.gas-p,.lab-root .w-3.h-3.rounded-full{animation:none}.lab-root *{transition:none!important}}\n" + ".bg-\\[\\#090c13\\]\\/95{background-color:rgba(9,12,19,.95)}.bg-\\[\\#06080d\\]{background-color:#06080d}.h-\\[180px\\]{height:180px}.h-\\[280px\\]{height:280px}.h-\\[300px\\]{height:300px}.h-\\[320px\\]{height:320px}.h-\\[380px\\]{height:380px}.max-h-\\[380px\\]{max-height:380px}.max-h-\\[460px\\]{max-height:460px}.max-h-\\[80vh\\]{max-height:80vh}.max-h-\\[85vh\\]{max-height:85vh}.max-h-\\[90vh\\]{max-height:90vh}.shadow-\\[0_0_10px_3px_rgba\\(52\\,211\\,153\\,\\.45\\)\\]{box-shadow:0 0 10px 3px rgba(52,211,153,.45)}.shadow-\\[0_0_8px_2px_rgba\\(16\\,185\\,129\\,0\\.7\\)\\]{box-shadow:0 0 8px 2px rgba(16,185,129,0.7)}.shadow-\\[0_0_8px_2px_rgba\\(217\\,70\\,239\\,0\\.7\\)\\]{box-shadow:0 0 8px 2px rgba(217,70,239,0.7)}.shadow-\\[0_0_8px_2px_rgba\\(245\\,158\\,11\\,0\\.7\\)\\]{box-shadow:0 0 8px 2px rgba(245,158,11,0.7)}.text-\\[10px\\]{font-size:10px}.text-\\[11px\\]{font-size:11px}.text-\\[9px\\]{font-size:9px}.tracking-\\[\\.25em\\]{letter-spacing:.25em}.tracking-\\[\\.2em\\]{letter-spacing:.2em}.tracking-\\[\\.4em\\]{letter-spacing:.4em}@media (min-width:768px){.md\\:grid-cols-\\[1fr_320px\\]{grid-template-columns:1fr 320px}.md\\:grid-cols-\\[auto_minmax\\(0\\,1fr\\)\\]{grid-template-columns:auto minmax(0,1fr)}.md\\:grid-rows-\\[minmax\\(0\\,1fr\\)_auto\\]{grid-template-rows:minmax(0,1fr) auto}}@media (min-width:1280px){.xl\\:grid-cols-\\[\\.85fr_1\\.5fr\\]{grid-template-columns:.85fr 1.5fr}.xl\\:grid-cols-\\[1\\.1fr_\\.9fr\\]{grid-template-columns:1.1fr .9fr}.xl\\:grid-cols-\\[1\\.35fr_\\.9fr\\]{grid-template-columns:1.35fr .9fr}.xl\\:grid-cols-\\[1\\.45fr_\\.8fr\\]{grid-template-columns:1.45fr .8fr}.xl\\:grid-cols-\\[1\\.55fr_\\.8fr\\]{grid-template-columns:1.55fr .8fr}.xl\\:grid-cols-\\[1\\.5fr_\\.8fr\\]{grid-template-columns:1.5fr .8fr}.xl\\:grid-cols-\\[1fr_320px\\]{grid-template-columns:1fr 320px}.xl\\:grid-cols-\\[auto_minmax\\(0\\,1fr\\)_310px\\]{grid-template-columns:auto minmax(0,1fr) 310px}}";

const SCREEN = { grid: "#142030", major: "#24384c", axis: "#6b7c90", s11: "#5fd4ff", fit: "#ffb347", scope: "#ffe066", ldv: "#e879f9" };

const ScreenTip = ({ active = false, payload = [], label = null, xFmt, yFmt }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{ background: "rgba(6,10,16,.94)", border: "1px solid #2f4357", borderRadius: 6, padding: "6px 8px", fontFamily: "ui-monospace, monospace", fontSize: 11, color: "#cfe3f5" }}>
      <div style={{ color: "#8fa5bb" }}>{xFmt ? xFmt(label) : label}</div>
      {payload.map(p => (
        <div key={p.dataKey} style={{ color: p.color }}>{p.name || p.dataKey}: {yFmt ? yFmt(p.value) : Number(p.value).toFixed(2)}</div>
      ))}
    </div>
  );
};

function GlowDefs({ id, color }) {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute", pointerEvents: "none" }}>
      <defs>
        <filter id={`glow-${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".5" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function S11Plot({ trace, compact = false, progress = null }) {
  const tf = progress == null && trace.length ? fitTrace(trace) : null;
  const fitOk = tf && tf.fit.ok && !tf.displayDiffers ? tf : null;
  const rows = fitOk ? trace.map((p, i) => ({ ...p, fit: fitOk.curve[i] })) : trace;
  const shown = progress == null ? rows : rows.slice(0, Math.max(2, Math.ceil(trace.length * progress)));
  const f0 = tf && tf.fit.ok ? tf.fit : null;
  const min = progress == null && trace.length && !f0 ? trace.reduce((a, b) => (a.s11 < b.s11 ? a : b)) : null;
  const fs = compact ? 9 : 10;
  const axisLabel = (value, angle) => compact ? undefined : { value, angle, position: angle ? "insideLeft" as const : "insideBottom" as const, offset: angle ? 4 : -8, fill: SCREEN.axis, fontSize: 10 };
  return (
    <>
    <GlowDefs id="s11" color={SCREEN.s11} />
    <ResponsiveContainer>
      <LineChart data={shown} margin={{ top: 8, right: compact ? 6 : 18, bottom: compact ? 0 : 16, left: compact ? -14 : 4 }}>
        <CartesianGrid stroke={SCREEN.grid} />
        <XAxis type="number" dataKey="freq" domain={[trace.length ? trace[0].freq : 0, trace.length ? trace[trace.length - 1].freq : 1]} tickCount={compact ? 4 : 7} tickFormatter={v => (v / 1000).toFixed(compact ? 1 : 2)} stroke={SCREEN.axis} fontSize={fs} tickLine={false} label={axisLabel("Frequency (kHz)", 0)} />
        <YAxis domain={[-35, 2]} ticks={[-35, -30, -25, -20, -15, -10, -5, 0]} stroke={SCREEN.axis} fontSize={fs} tickLine={false} width={compact ? 32 : 46} label={axisLabel("S11 (dB)", -90)} />
        <Tooltip content={<ScreenTip xFmt={v => `${Number(v).toFixed(2)} Hz`} yFmt={v => `${Number(v).toFixed(2)} dB`} />} />
        <ReferenceLine y={-10} stroke="#3d5a73" strokeDasharray="3 5" />
        {f0 && !compact && <ReferenceArea x1={f0.f0Hz - f0.fwhmHz / 2} x2={f0.f0Hz + f0.fwhmHz / 2} fill={SCREEN.fit} fillOpacity={0.09} stroke={SCREEN.fit} strokeOpacity={0.25} ifOverflow="hidden" label={{ value: `FWHM ${f0.fwhmHz.toFixed(1)} Hz · Q ${Math.round(f0.q)}`, position: "insideTopRight", fill: "#ffd08a", fontSize: 9 }} />}
        {(f0 || min) && <ReferenceLine x={f0 ? f0.f0Hz : min.freq} stroke={SCREEN.fit} strokeOpacity={0.35} strokeDasharray="2 4" />}
        <Line name="S11" dataKey="s11" stroke={SCREEN.s11} dot={false} strokeWidth={compact ? 1.5 : 2} isAnimationActive={false} />
 {!compact && fitOk && <Line name="Fit" dataKey="fit" stroke={SCREEN.fit} dot={false} strokeDasharray="5 4" strokeOpacity={0.7} strokeWidth={1.2} isAnimationActive={false} />}
        {f0 && <ReferenceDot x={f0.f0Hz} y={f0.minDb} r={4} fill={SCREEN.fit} stroke="#fff" strokeWidth={1} label={compact ? undefined : { value: `${f0.f0Hz.toFixed(2)} ± ${f0.sigmaF0Hz.toFixed(2)} Hz · ${f0.minDb.toFixed(1)} dB`, position: "right", fill: "#ffd08a", fontSize: 10 }} />}
        {min && <ReferenceDot x={min.freq} y={min.s11} r={4} fill={SCREEN.fit} stroke="#fff" strokeWidth={1} label={compact ? undefined : { value: `no fit · lowest ${min.freq.toFixed(1)} Hz`, position: "right", fill: "#ffd08a", fontSize: 10 }} />}
      </LineChart>
    </ResponsiveContainer>
    </>
  );
}

function ScopePlot({ trace, scale = 0.5, timebase = 10, compact = false }) {
  const xt = Array.from({ length: 11 }, (_, i) => i * 25);
  const yt = Array.from({ length: 9 }, (_, i) => -1.5 + i * 0.375);
  return (
    <div className="relative h-full w-full">
      <GlowDefs id="scope" color={SCREEN.scope} />
      <ResponsiveContainer>
        <LineChart data={trace} margin={{ top: 6, right: 6, bottom: 6, left: 6 }}>
          <CartesianGrid stroke={SCREEN.grid} />
          <XAxis type="number" dataKey="t" domain={[0, 250]} ticks={xt} tick={false} tickLine={false} axisLine={{ stroke: SCREEN.major }} />
          <YAxis domain={[-1.5, 1.5]} ticks={yt} tick={false} tickLine={false} axisLine={{ stroke: SCREEN.major }} width={4} />
          <ReferenceLine y={0} stroke={SCREEN.major} />
          <ReferenceLine x={125} stroke={SCREEN.major} />
          {!compact && <Tooltip content={<ScreenTip xFmt={v => `sample ${v}`} yFmt={v => `${Number(v).toFixed(3)} V`} />} />}
          <Line name="CH1" dataKey="value" stroke={SCREEN.scope} dot={false} strokeWidth={compact ? 1 : 1.5} isAnimationActive={false} style={{ filter: "url(#glow-scope)" }} />
        </LineChart>
      </ResponsiveContainer>
      {!compact && (
        <>
          <div className="pointer-events-none absolute bottom-2 left-3 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px]" style={{ color: SCREEN.scope }}>CH1 {scale ?? 0.5} V/div</div>
          <div className="pointer-events-none absolute bottom-2 right-3 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">{timebase ?? 1} µs/div</div>
        </>
      )}
    </div>
  );
}

function SpectrumPlot({ data }) {
  const peak = data.reduce((a, b) => (a.a > b.a ? a : b));
  return (
    <div className="h-[280px]">
      <GlowDefs id="ldv" color={SCREEN.ldv} />
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 18, bottom: 16, left: 4 }}>
          <CartesianGrid stroke={SCREEN.grid} />
          <XAxis type="number" dataKey="f" domain={["dataMin", "dataMax"]} tickFormatter={v => v.toFixed(1)} stroke={SCREEN.axis} fontSize={10} tickLine={false} label={{ value: "Frequency (kHz)", position: "insideBottom", offset: -8, fill: SCREEN.axis, fontSize: 10 }} />
          <YAxis domain={[-0.05, 1]} tickFormatter={v => v.toFixed(1)} stroke={SCREEN.axis} fontSize={10} tickLine={false} width={44} label={{ value: "Velocity (a.u.)", angle: -90, position: "insideLeft", offset: 4, fill: SCREEN.axis, fontSize: 10 }} />
          <Tooltip content={<ScreenTip xFmt={v => `${Number(v).toFixed(2)} kHz`} yFmt={v => `${Number(v).toFixed(3)} a.u.`} />} />
          <ReferenceLine x={peak.f} stroke={SCREEN.ldv} strokeOpacity={0.35} strokeDasharray="2 4" />
          <Area name="Displacement" dataKey="a" type="monotone" stroke={SCREEN.ldv} strokeWidth={2} fill="url(#fill-ldv)" isAnimationActive={false} style={{ filter: "url(#glow-ldv)" }} />
          <ReferenceDot x={peak.f} y={peak.a} r={4} fill="#fff" stroke={SCREEN.ldv} strokeWidth={2} label={{ value: `${peak.f.toFixed(2)} kHz`, position: "top", fill: "#f5d0fe", fontSize: 10 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChamberSVG({ state, mini = false, cv = null }) {
  const { chamber, ldv, vna } = state;
  const px = 180, py = 190, referenceX = 420, r = 28;
  const haze = clamp(Math.log10(Math.max(chamber.pressure, 0.01)) / 2.88, 0, 1);
  const dT = chamber.temperature - 20;
  const tint = dT > 0 ? "255,120,40" : "60,140,255";
  const shield = chamber.faraday ? "#d99a2b" : "#e11d48";
  const laser = ldv.power && ldv.shutter;
  const rf = vna.power && vna.rf;
  const shell = !!(cv && cv.shell), cut = !!(cv && cv.cut), pumping = chamber.roughing || chamber.turbo;
  const drift = chamber.temperature - chamber.targetTemp;
  const mono = { fontFamily: "ui-monospace, monospace" };
  return (
    <div className={mini ? "h-full w-full overflow-hidden rounded border border-zinc-800 bg-black" : "h-[380px] w-full overflow-hidden rounded-lg border-2 border-zinc-700 bg-black"}>
      <svg viewBox="0 0 600 380" className="h-full w-full" role="img" aria-label="Twin enclosed platforms: two identical double Faraday-layered vacuum chambers, each with a 101.6 millimetre copper sphere on servo positioning, synchronized exact-time sequence, simulated and planned">
        <defs>
          <linearGradient id="ch-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4b5563" /><stop offset=".5" stopColor="#1f2937" /><stop offset="1" stopColor="#374151" /></linearGradient>
          <radialGradient id="ch-sphere" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#ffe1d1" /><stop offset=".35" stopColor="#c97859" /><stop offset="1" stopColor="#54251b" /></radialGradient>
          <radialGradient id="ch-bg" cx=".5" cy=".5" r=".7"><stop offset="0" stopColor="#0f1b2b" /><stop offset="1" stopColor="#05080d" /></radialGradient>
          <linearGradient id="ch-glare" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity=".09" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient><pattern id="ch-mesh" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" fill="none" stroke="#fbbf24" strokeWidth=".5" /></pattern><radialGradient id="ch-lamp" cx=".5" cy="0" r=".9"><stop offset="0" stopColor="#e0f2fe" stopOpacity=".22" /><stop offset="1" stopColor="#e0f2fe" stopOpacity="0" /></radialGradient><filter id="ch-blur"><feGaussianBlur stdDeviation="7" /></filter>
          <pattern id="ch-gas" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3" cy="4" r="1" fill="#9fc4e8" /><circle cx="10" cy="11" r="1" fill="#9fc4e8" /></pattern>
          <clipPath id="ch-win"><rect x="60" y="50" width="480" height="280" rx="12" /></clipPath>
        </defs>
        <rect x="8" y="8" width="584" height="364" rx="22" fill="url(#ch-steel)" stroke="#6b7280" strokeWidth="3" />
        {!mini && Array.from({ length: 10 }).map((_, i) => (
          <g key={i}>
            <circle cx={40 + i * 57} cy="28" r="5" fill="#9ca3af" stroke="#374151" />
            <circle cx={40 + i * 57} cy="352" r="5" fill="#9ca3af" stroke="#374151" />
          </g>
        ))}
        <g clipPath="url(#ch-win)">
          <rect x="60" y="50" width="480" height="280" fill="url(#ch-bg)" />
          <rect x="60" y="50" width="480" height="280" fill="url(#ch-gas)" opacity={haze * 0.35} />
          <rect x="60" y="50" width="480" height="280" fill={`rgb(${tint})`} opacity={clamp(Math.abs(dT) / 8, 0, 0.22)} />
          {chamber.faraday && <rect className="ch-fx" x="60" y="50" width="480" height="280" fill="url(#ch-mesh)" opacity=".28" />}
          <rect className="ch-fx" x="60" y="50" width="480" height="280" fill="url(#ch-lamp)" />
          {pumping && <path className="flow-line" d={`M${px} ${py} C 220 ${py} 150 190 62 190`} stroke="#7dd3fc" strokeWidth="1.6" strokeDasharray="3 9" fill="none" opacity=".6" />}
          {[100, 180, 260, 340, 420, 500].map(x => <line key={x} x1={x} y1="50" x2={x} y2="330" stroke="#122033" />)}
          {[90, 140, 190, 240, 290].map(y => <line key={y} x1="60" y1={y} x2="540" y2={y} stroke="#122033" />)}
          <rect x="70" y="62" width="220" height="256" rx="14" fill="none" stroke={shield} strokeWidth="2.5" />
          <rect x="82" y="74" width="196" height="232" rx="10" fill="none" stroke={shield} strokeOpacity=".55" strokeDasharray="5 4" />
          <rect x="310" y="62" width="220" height="256" rx="14" fill="none" stroke={shield} strokeWidth="2.5" />
          <rect x="322" y="74" width="196" height="232" rx="10" fill="none" stroke={shield} strokeOpacity=".55" strokeDasharray="5 4" />
          <line x1="290" y1="92" x2="310" y2="92" stroke="#7dd3fc" strokeWidth="2" strokeDasharray="3 3" />
          <text x="300" y="84" textAnchor="middle" fill="#7dd3fc" fontSize="9" style={mono}>SYNC</text>
          <line x1="100" y1="270" x2="260" y2="270" stroke="#94a3b8" strokeWidth="5" />
          <line x1="340" y1="270" x2="500" y2="270" stroke="#94a3b8" strokeWidth="5" />
          {[110, 160, 210, 350, 400, 450].map(x => <path key={x} d={`M${x} 282 l10 12 l10 -12`} fill="none" stroke="#2dd4bf" strokeWidth="2" />)}
          {rf && <path d={`M540 190 L${px + r} ${py}`} stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="6 4" fill="none" />}
          {Array.from({ length: 16 }).map((_, i) => (
            <circle key={`g${i}`} className="gas-p" cx={80 + ((i * 97) % 440)} cy={70 + ((i * 53) % 230)} r="1.6" fill="#9fc4e8" opacity={haze * 0.75} style={{ animationDelay: `${-i * 0.7}s`, animationDuration: `${5 + (i % 5)}s` }} />
          ))}
          <g fill="#c97859" stroke="#ffe1d1" strokeWidth="1.5"><circle cx={px} cy="232" r={r}/><circle cx={referenceX} cy="232" r={r}/></g>
          <text x={px} y="196" textAnchor="middle" fill="#e2e8f0" fontSize="10" style={mono}>PLATFORM 1 · SPHERE 1</text>
          <text x={referenceX} y="196" textAnchor="middle" fill="#e2e8f0" fontSize="10" style={mono}>PLATFORM 2 · SPHERE 2</text>
          <line x1={px} y1="282" x2={referenceX} y2="282" stroke="#7dd3fc" />
          <path d={`M${px} 278v8M${referenceX} 278v8`} stroke="#7dd3fc" />
          <text x={(px + referenceX) / 2} y="312" textAnchor="middle" fill="#7dd3fc" fontSize="10" style={mono}>identical setups · synchronized exact-time sequence (simulated/planned)</text>
          {laser && (
            <g>
              <line x1={px} y1="50" x2={px} y2="204" stroke="#ff3b5c" strokeWidth="6" opacity=".25" />
              <line x1={px} y1="50" x2={px} y2="204" stroke="#ff7a90" strokeWidth="1.4" />
            </g>
          )}
        </g>
        <rect x="60" y="50" width="480" height="280" rx="12" fill="none" stroke={shield} strokeWidth="2.5" />
        <path d="M60 50 H300 L225 330 H60 Z" fill="url(#ch-glare)" pointerEvents="none" />
        {shell && <rect x="60" y="50" width={cut ? 240 : 480} height="280" rx="12" fill="#7dd3fc" opacity=".07" stroke="#7dd3fc" strokeOpacity=".35" />}
        <rect x="52" y="165" width="14" height="50" rx="3" fill="#475569" stroke="#94a3b8" />
        <rect x="534" y="165" width="14" height="50" rx="3" fill="#475569" stroke="#94a3b8" />
        <rect x="236" y="42" width="128" height="16" rx="5" fill="#0ea5e9" fillOpacity=".15" stroke="#38bdf8" strokeOpacity=".5" />
        {!mini && (
          <g style={mono} fontSize="10">
            <text x="300" y="54" textAnchor="middle" fill="#7dd3fc">QUARTZ VIEWPORT</text>
            <text x="72" y="158" fill="#94a3b8">TWIN VACUUM ×2 (SIM)</text>
            <text x="508" y="158" fill="#94a3b8">RF</text>
            <text x="72" y="320" fill="#9fb3c8" fontSize="11">P {fmtPressureShown(chamber.pressure)}  ·  T {fmtTemp(chamber.temperature)}</text>
            <text x="72" y="304" fill={Math.abs(drift) < 0.03 ? "#86efac" : "#fdba74"} fontSize="11">{Math.abs(drift) < 0.03 ? "● stable" : drift > 0 ? "▲ +" + drift.toFixed(3) : "▼ " + drift.toFixed(3)} °C vs setpoint</text>
            <text x="528" y="320" textAnchor="end" fill="#9fb3c8" fontSize="11">Ø101.6 mm · 1.5875 mm wall (not to scale)</text>
          </g>
        )}
        {chamber.doorOpen && (
          <g>
            <rect x="60" y="50" width="480" height="280" rx="12" fill="#e11d48" opacity=".18" />
            <text x="300" y="196" textAnchor="middle" fill="#fecdd3" fontSize="20" fontWeight="700" style={mono}>DOOR OPEN</text>
          </g>
        )}
      </svg>
    </div>
  );
}

const RAMPS = { viridis: ["#440154", "#3b528b", "#21918c", "#5ec962", "#fde725"], cividis: ["#00204d", "#414d6b", "#7c7b78", "#bcaf6f", "#ffea46"], diverging: ["#2563eb", "#93c5fd", "#e5e7eb", "#fca5a5", "#dc2626"], sequential: ["#5b21b6", "#22d3ee", "#fde047"] };
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function ramp(stops, t) {
  const n = stops.length - 1;
  const s = clamp(t, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(s));
  const f = s - i;
  const a = hexRgb(stops[i]), b = hexRgb(stops[i + 1]);
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(",")})`;
}

function convexHull(points) {
  const sorted = [...new Map(points.map(point => [`${point[0]}:${point[1]}`, point])).values()]
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) return [];
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper = [];
  for (const point of [...sorted].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function isInsidePolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
    if ((yi > point[1]) !== (yj > point[1]) && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function SpatialMaps({ records, view, state }) {
  const [o, setO] = useState({ order: true, planned: true, quality: true, labels: false, unc: true });
  const [hover, setHover] = useState<any>(null);
  const pl = state && state.experiment && (state.experiment.plan || state.experiment.planned || state.experiment.scanPlan);
  const planned = Array.isArray(pl) ? pl.filter(q => q && typeof q.x === "number") : [];
  const metric = view.metric;
  const stops = RAMPS[view.colorScale] || RAMPS.diverging;
  const get = r => (metric === "resonance" ? r.resonance : metric === "q" ? r.q : r.resonanceShift);
  const unit = metric === "q" ? "" : " Hz";
  const vals = records.map(get);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (view.colorScale === "diverging" && metric === "frequencyShift") { const m = Math.max(Math.abs(lo), Math.abs(hi)) || 1; lo = -m; hi = m; }
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const norm = v => (v - lo) / (hi - lo);
  const S = 180, O = 28;
  const sx = v => O + ((v + 35) / 70) * S;
  const sy = v => O + S - ((v + 35) / 70) * S;
  const panels = [{ t: "X–Z · front", a: "x", b: "z" }, { t: "X–Y · top", a: "x", b: "y" }, { t: "Y–Z · side", a: "y", b: "z" }];
  const interp = view.interpolation !== "none" && records.length >= 3;
  const masks = useMemo(() => Object.fromEntries(panels.map(p => [
    p.a + p.b,
    convexHull(records.map(record => [record[p.a], record[p.b]]))
  ])), [records]);

  const cells = useMemo(() => {
    if (!interp) return {};
    const N = 18, out = {};
    panels.forEach(p => {
      const mask = masks[p.a + p.b] || [];
      if (mask.length < 3) { out[p.a + p.b] = []; return; }
      const arr = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const ca = -35 + ((i + 0.5) / N) * 70, cb = -35 + ((j + 0.5) / N) * 70;
        if (!isInsidePolygon([ca, cb], mask)) continue;
        let wsum = 0, vsum = 0;
        records.forEach(r => {
          const d2 = (r[p.a] - ca) ** 2 + (r[p.b] - cb) ** 2;
          const w = view.interpolation === "rbf" ? Math.exp(-d2 / (2 * 14 * 14)) : 1 / (d2 + 1e-3);
          wsum += w; vsum += w * get(r);
        });
        arr.push({ i, j, v: wsum > 1e-12 ? vsum / wsum : lo });
      }
      out[p.a + p.b] = arr;
    });
    return out;
  }, [records, view.interpolation, metric, interp, masks]);

  if (!records.length) {
    return (
      <div className="flex h-[300px] w-full items-center justify-center rounded border border-zinc-800 bg-black/40 text-center text-xs text-zinc-500">
        <div><Box size={32} className="mx-auto mb-2 opacity-40" />No spatial measurements recorded yet. Run a scan plan or capture points in the VNA / Chamber views.</div>
      </div>
    );
  }

  return (
    <div className="w-full rounded border border-zinc-800 bg-black/40 p-3">
      <div className="mb-2 flex flex-wrap gap-3 text-[10px] text-zinc-300">{[["order", "Scan order"], ["planned", "Planned points"], ["quality", "Data quality"], ["labels", "Labels"], ["unc", "Uncertainty"]].map(([k, l]) => <label key={k} className="flex items-center gap-1"><input type="checkbox" checked={o[k]} onChange={e => setO({ ...o, [k]: e.target.checked })} />{l}</label>)}</div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {panels.map(p => (
          <svg key={p.t} viewBox="0 0 220 236" className="w-full" role="img" aria-label={`${p.t} projection`}>
            <rect x={O} y={O} width={S} height={S} fill="#070b12" stroke="#24384c" />
            {interp && (cells[p.a + p.b] || []).map(c => (
              <rect key={`${c.i}-${c.j}`} x={O + (c.i * S) / 18} y={O + S - ((c.j + 1) * S) / 18} width={S / 18 + 0.5} height={S / 18 + 0.5} fill={ramp(stops, norm(c.v))} opacity=".55" />
            ))}
            {interp && masks[p.a + p.b]?.length >= 3 && <path d={`${masks[p.a + p.b].map(([a, b], index) => `${index ? 'L' : 'M'}${sx(a)},${sy(b)}`).join(' ')} Z`} fill="none" stroke="#fbbf24" strokeWidth="1.25" strokeDasharray="4 3" aria-label="Measured convex-hull mask boundary; no extrapolation outside" />}
            {[-35, -17.5, 0, 17.5, 35].map(t => (
              <g key={t}>
                <line x1={sx(t)} y1={O} x2={sx(t)} y2={O + S} stroke="#142030" />
                <line x1={O} y1={sy(t)} x2={O + S} y2={sy(t)} stroke="#142030" />
              </g>
            ))}
            <line x1={sx(0)} y1={O} x2={sx(0)} y2={O + S} stroke="#24384c" />
            <line x1={O} y1={sy(0)} x2={O + S} y2={sy(0)} stroke="#24384c" />
            <SpatialMarks onHover={setHover} p={p} records={records} stage={state.stage} planned={planned} o={o} sx={sx} sy={sy} colorOf={r => ramp(stops, norm(get(r)))} get={get} unit={unit} />
            <g fontSize="9" fill="#6b7c90" style={{ fontFamily: "ui-monospace, monospace" }}>
              <text x={O} y={O + S + 12}>-35</text>
              <text x={sx(0)} y={O + S + 12} textAnchor="middle">{p.a.toUpperCase()} (mm)</text>
              <text x={O + S} y={O + S + 12} textAnchor="end">35</text>
              <text x={O - 4} y={O + 8} textAnchor="end">35</text>
              <text x={O - 4} y={O + S} textAnchor="end">-35</text>
              <text x={O - 4} y={sy(0) + 3} textAnchor="end">{p.b.toUpperCase()}</text>
            </g>
            <text x={O} y="14" fontSize="10" fill="#cbd5e1">{p.t}</text>
          </svg>
        ))}
      </div>
      <div className="mt-3 font-mono text-[10px] text-zinc-400">
        <div className="h-2.5 w-full rounded" role="img" aria-label={`Colour scale from ${lo.toFixed(2)}${unit} to ${hi.toFixed(2)}${unit}`} style={{ background: `linear-gradient(90deg, ${stops.join(",")})` }} />
        <div className="mt-0.5 flex justify-between" aria-hidden="true">{[0, 0.25, 0.5, 0.75, 1].map(t => <span key={t}>{(lo + (hi - lo) * t).toFixed(2)}</span>)}<span>{String(unit).trim()}</span></div>
        <div className="mt-1 min-h-4 text-zinc-300" role="status">{hover ? `#${hover.sequence} at ${Number(hover.x).toFixed(1)}, ${Number(hover.y).toFixed(1)}, ${Number(hover.z).toFixed(1)} mm: ${Number(get(hover)).toFixed(2)}${unit}` : "Hover a point to read its value."}</div>
      </div>
      <div className="mt-1 text-[10px] text-zinc-500">
        Solid = valid · dashed amber ring = suspect · ✕ = invalid · square = planned · diamond = stage · yellow ring = next target · larger and brighter = nearer in depth.{view.interpolation !== "none" && records.length < 3 ? " Interpolation needs at least 3 points." : ""}
      </div>
      <div className="mt-1 text-[10px] text-amber-200">Dashed amber polygon = un-extrapolated measured-data mask. ∇·F labeling is disabled; no validated spatial differentiation grid is active.</div>
    </div>
  );
}


/* ───────── Visual system: status conventions + reusable parts ───────── */
let FX = { reduced: false, hide: false };
const VISUAL_STATE = Object.freeze({
  offline: { label:"Offline", symbol:"○", hex:"#64748b", border:"border-zinc-800", surface:"bg-zinc-950", text:"text-zinc-500", led:"bg-zinc-700", glow:"", motion:"none", webgl:{emissive:"#000000",emissiveIntensity:0,roughness:.82,metalness:.18} },
  standby: { label:"Standby", symbol:"◐", hex:"#64748b", border:"border-slate-600", surface:"bg-slate-950/30", text:"text-slate-300", led:"bg-sky-700", glow:"", motion:"none", webgl:{emissive:"#0c4a6e",emissiveIntensity:.12,roughness:.7,metalness:.24} },
  ready: { label:"Ready", symbol:"●", hex:"#22d3ee", border:"border-sky-500/40", surface:"bg-sky-950/20", text:"text-sky-200", led:"bg-sky-400", glow:"shadow-[0_0_20px_rgba(56,189,248,.12)]", motion:"slow", webgl:{emissive:"#0891b2",emissiveIntensity:.2,roughness:.62,metalness:.28} },
  active: { label:"Active", symbol:"▶", hex:"#67e8f9", border:"border-cyan-400/70", surface:"bg-cyan-950/20", text:"text-cyan-100", led:"bg-cyan-300", glow:"shadow-[0_0_28px_rgba(34,211,238,.20)]", motion:"flow", webgl:{emissive:"#06b6d4",emissiveIntensity:.55,roughness:.48,metalness:.3} },
  valid: { label:"Stable / Valid", symbol:"✓", hex:"#34d399", border:"border-emerald-500/45", surface:"bg-emerald-950/20", text:"text-emerald-200", led:"bg-emerald-400", glow:"shadow-[0_0_20px_rgba(16,185,129,.12)]", motion:"none", webgl:{emissive:"#059669",emissiveIntensity:.2,roughness:.6,metalness:.25} },
  warning: { label:"Warning", symbol:"▲", hex:"#fbbf24", border:"border-amber-500/55", surface:"bg-amber-950/20", text:"text-amber-200", led:"bg-amber-400", glow:"shadow-[0_0_20px_rgba(245,158,11,.12)]", motion:"slow", webgl:{emissive:"#d97706",emissiveIntensity:.35,roughness:.58,metalness:.2} },
  fault: { label:"Fault", symbol:"■", hex:"#fb7185", border:"border-rose-500/70", surface:"bg-rose-950/25", text:"text-rose-100", led:"bg-rose-400", glow:"shadow-[0_0_26px_rgba(244,63,94,.22)]", motion:"alarm", webgl:{emissive:"#e11d48",emissiveIntensity:.62,roughness:.5,metalness:.2} },
  booting: { label:"Booting", symbol:"◔", hex:"#60a5fa", border:"border-blue-500/45", surface:"bg-blue-950/20", text:"text-blue-200", led:"bg-blue-400", glow:"shadow-[0_0_18px_rgba(59,130,246,.12)]", motion:"slow", webgl:{emissive:"#2563eb",emissiveIntensity:.22,roughness:.66,metalness:.24} },
  settling: { label:"Settling", symbol:"≈", hex:"#a5b4fc", border:"border-indigo-400/45", surface:"bg-indigo-950/20", text:"text-indigo-200", led:"bg-indigo-300", glow:"shadow-[0_0_18px_rgba(129,140,248,.12)]", motion:"slow", webgl:{emissive:"#4f46e5",emissiveIntensity:.2,roughness:.65,metalness:.22} },
  stable: { label:"Stable", symbol:"◆", hex:"#34d399", border:"border-emerald-500/45", surface:"bg-emerald-950/20", text:"text-emerald-200", led:"bg-emerald-400", glow:"shadow-[0_0_20px_rgba(16,185,129,.12)]", motion:"none", webgl:{emissive:"#059669",emissiveIntensity:.2,roughness:.6,metalness:.25} },
  maintenance: { label:"Maintenance", symbol:"◇", hex:"#c084fc", border:"border-violet-500/50", surface:"bg-violet-950/20", text:"text-violet-200", led:"bg-violet-400", glow:"shadow-[0_0_18px_rgba(168,85,247,.12)]", motion:"none", webgl:{emissive:"#7e22ce",emissiveIntensity:.22,roughness:.68,metalness:.2} },
  selected: { label:"Selected", symbol:"◎", hex:"#7dd3fc", border:"border-sky-300", surface:"bg-sky-950/15", text:"text-sky-100", led:"bg-sky-300", glow:"ring-2 ring-sky-400 shadow-[0_0_20px_rgba(56,189,248,.18)]", motion:"none", webgl:{emissive:"#0284c7",emissiveIntensity:.38,roughness:.52,metalness:.25} }
});
const VISUAL_ALIASES={powered:"standby",acquiring:"active",critical:"fault",stable:"valid"};
const normalizeVisualState=v=>VISUAL_STATE[v]?v:(VISUAL_ALIASES[v]||"offline");
const visualToken=v=>VISUAL_STATE[normalizeVisualState(v)];
function visualClass(v,{selected=false}={}){const n=selected?"selected":normalizeVisualState(v),t=VISUAL_STATE[n];return `${t.border} ${t.surface} ${t.text} ${t.glow}`;}
function getSubsystemVisualState(s,k){
  const f=s.failures||{}, alarms=s.alarms||[];
  const hasFault=alarms.some(a=>!a.acknowledged&&a.severity==="critical"&&new RegExp(k==="chamber"?"turbo|vacuum|pressure|door":k,"i").test(a.text||""));
  if(!s.facility.power)return "offline";
  if(hasFault)return "fault";
  if(k==="facility")return s.alarms?.some(a=>!a.acknowledged)?"warning":"ready";
  if(k==="clock")return !s.clock.power?"offline":(s.clock.cableFault||f.clockDrift)?"fault":s.clock.holdover?"warning":s.clock.locked?"stable":s.clock.warmup>0?"booting":"standby";
  if(k==="vna")return !s.vna.power?"offline":(!s.chamber.faraday||f.emiSpike)?"warning":s.vna.sweeping||(s.vna.rf&&s.vna.continuous)?"active":!s.vna.rf?"standby":s.vna.calibrated?"ready":"warning";
  if(k==="ldv")return !s.ldv.power?"offline":f.ldvMisalign?"warning":s.ldv.scanActive?"active":s.ldv.shutter?"ready":"standby";
  if(k==="scope")return !s.scope.power?"offline":s.scope.running?"active":"standby";
  if(k==="pumps")return s.chamber.turbo&&s.chamber.pressure>50?"fault":s.chamber.turbo||s.chamber.roughing?"active":s.chamber.pressure<1e-3?"valid":"standby";
  if(k==="stage")return f.stageBacklash?"warning":s.stage.moving?"active":!s.stage.homed?"maintenance":s.stage.homed&&Math.abs(s.stage.x)+Math.abs(s.stage.y)+Math.abs(s.stage.z)>0?"settling":"ready";
  if(k==="spatial")return !s.experiment.records.length?"standby":s.experiment.records.some(r=>!r.valid)?"warning":"valid";
  if(k==="experiment")return s.experiment.active?"active":s.experiment.records.length?"valid":"standby";
  if(k==="chamber")return f.vacuumLeak||s.chamber.turbo&&s.chamber.pressure>50?"fault":s.chamber.doorOpen||!s.chamber.isolation?"warning":s.chamber.roughing||s.chamber.turbo?"active":s.chamber.pressure<1e-3&&s.chamber.faraday&&s.chamber.isolation&&Math.abs(s.chamber.temperature-s.chamber.targetTemp)<.03?"stable":"ready";
  return "standby";
}
function getMeasurementVisualState(r,selected=false){if(selected)return "selected";if(r.excluded)return "offline";if(r.valid&&r.uncertaintyHz<=1)return "valid";if(r.uncertaintyHz>1||r.clockLocked===false)return "fault";return "warning";}
function instStatus(s,k){return getSubsystemVisualState(s,k);}
const ST=new Proxy({}, {get:(_,k)=>{const t=visualToken(k);return [t.label,t.symbol,t.hex];}});
function StatusLED({status="offline",label=true,selected=false}){const n=selected?"selected":normalizeVisualState(status),t=VISUAL_STATE[n],animate=!FX.reduced&&(t.motion==="flow"||t.motion==="slow"||t.motion==="alarm");return <span role="status" aria-label={t.label} className={`inline-flex items-center gap-1 font-mono text-[10px] ${t.text}`}><span aria-hidden="true" className={`h-2 w-2 rounded-full ${t.led} ${animate?t.motion==="alarm"?"lab-alarm":"animate-pulse":""}`} style={{boxShadow:n==="offline"?"none":`0 0 7px ${t.hex}`}}/><span aria-hidden="true">{t.symbol}</span>{label&&<span>{t.label}</span>}</span>}
function LabChassis({status="offline",selected=false,className="",children}){const n=selected?"selected":normalizeVisualState(status),t=VISUAL_STATE[n];return <div data-visual-state={n} aria-label={`Equipment state: ${t.label}`} className={`relative rounded-xl border-4 p-4 transition-colors duration-300 ${visualClass(n)} ${className}`}>{children}</div>}
function InstrumentScreen({ children, className = "" }) {
  return <div className={`rounded border-2 border-zinc-600 bg-black p-3 ${className}`}>{children}</div>;
}
function RackScrew({ seed = 0 }) {
  return <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="#2b3440" stroke="#8a97a8" /><line x1="3" y1="6" x2="9" y2="6" stroke="#cbd5e1" transform={`rotate(${(seed * 47) % 180} 6 6)`} /></svg>;
}
function RotaryKnob({ value, min, max, label, unit = "" }) {
  const a = -135 + ((value - min) / (max - min || 1)) * 270;
  return (
    <div className="inline-flex flex-col items-center" role="img" aria-label={`${label}: ${value}${unit}`}>
      <svg width="46" height="46" viewBox="0 0 46 46">
        <circle cx="23" cy="23" r="20" fill="#0e131b" stroke="#3a4553" strokeWidth="2" />
        <circle cx="23" cy="23" r="14" fill="url(#none)" stroke="#556070" style={{ fill: "#1a212b" }} />
        <line x1="23" y1="23" x2="23" y2="11" stroke="#7dd3fc" strokeWidth="2.5" strokeLinecap="round" transform={`rotate(${a} 23 23)`} style={{ transition: FX.reduced ? "none" : "transform .5s" }} />
      </svg>
      <span className="font-mono text-[9px] text-zinc-400">{label}</span>
    </div>
  );
}
function TelemetryReadout({ label, value, unit = "", sub = null, tone = "#7dd3fc" }) {
  return (
    <div className="rounded border border-zinc-800 bg-black/60 px-2 py-1 font-mono">
      <div className="text-[9px] text-zinc-500">{label}</div>
      <div className="text-sm font-bold" style={{ color: tone }}>{value}<span className="ml-1 text-[10px] text-zinc-400">{unit}</span></div>
      {sub && <div className="text-[9px] text-zinc-500">{sub}</div>}
    </div>
  );
}
function AnimatedScanCursor({ p }) {
  return <div aria-hidden="true" className="pointer-events-none absolute top-2 bottom-4 z-10" style={{ left: `calc(46px + (100% - 64px) * ${p})`, width: 2, background: "#22d3ee", boxShadow: "0 0 10px 2px rgba(34,211,238,.7)" }} />;
}
function SignalPath({ d, color = "#94a3b8", dash = undefined, active, label, fault = false }) {
  return <path d={d} fill="none" stroke={fault ? "#fb7185" : color} strokeWidth={active || fault ? 2.5 : 1} strokeDasharray={dash} opacity={active || fault ? 1 : 0.15} className={active ? "lab-deco sig-flow" : ""}><title>{label}{fault ? " (fault)" : active ? " (active)" : " (idle)"}</title></path>;
}

function FxSettings({ fx, setFx }) {
  return (
    <div className="workspace-fx-settings">
      <label className="flex items-center gap-1"><input type="checkbox" checked={fx.reduced} onChange={e => setFx({ ...fx, reduced: e.target.checked })} /> Reduce motion</label>
      <label className="flex items-center gap-1"><input type="checkbox" checked={fx.hide} onChange={e => setFx({ ...fx, hide: e.target.checked })} /> Hide decorative effects</label>
      <label className="flex items-center gap-1"><input type="checkbox" checked={!!fx.compact} onChange={e => setFx({ ...fx, compact: e.target.checked })} /> Compact layout</label>
    </div>
  );
}

function ChamberView({ state, cv, setCv }) {
  const cams = { front: "none", iso: "perspective(900px) rotateX(16deg) rotateY(-18deg)", top: "perspective(900px) rotateX(38deg)" };
  const T = ({ k, children }) => <button aria-pressed={!!cv[k]} onClick={() => setCv({ ...cv, [k]: !cv[k] })} className={`rounded border px-2 py-1 text-[10px] ${cv[k] ? "border-sky-500 text-sky-200" : "border-zinc-700 text-zinc-400"}`}>{children}</button>;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <T k="shell">Transparent shell</T><T k="cut">Cutaway</T>
        {["front", "iso", "top"].map(c => <button key={c} aria-pressed={cv.cam === c} onClick={() => setCv({ ...cv, cam: c })} className={`rounded border px-2 py-1 text-[10px] ${cv.cam === c ? "border-sky-500 text-sky-200" : "border-zinc-700 text-zinc-400"}`}>{c === "iso" ? "Isometric" : c[0].toUpperCase() + c.slice(1)}</button>)}
        <StatusLED status={instStatus(state, "chamber")} />
      </div>
      <div style={{ transform: cams[cv.cam], transition: FX.reduced ? "none" : "transform .7s ease", transformOrigin: "center" }}><ChamberSVG state={state} cv={cv} /></div>
    </div>
  );
}

function SpatialMarks({ p, records, stage, planned, o, sx, sy, colorOf, get, unit, onHover = null }: any) {
  const dk = ["x", "y", "z"].find(k => k !== p.a && k !== p.b);
  const seq = [...records].sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
  const rest = planned.filter(q => !seq.some(r => Math.hypot(r.x - q.x, r.y - q.y, r.z - q.z) < 0.6));
  const pt = q => `${sx(q[p.a])},${sy(q[p.b])}`;
  const last = seq[seq.length - 1];
  const tgt = rest[0];
  return (
    <g>
      {o.order && seq.length > 1 && <polyline points={seq.map(pt).join(" ")} fill="none" stroke="#22d3ee" strokeWidth="1.5" opacity=".7" />}
      {o.order && rest.length > 0 && <polyline points={[...(last ? [last] : []), ...rest].map(pt).join(" ")} fill="none" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="4 4" opacity=".7" />}
      {o.planned && rest.map((q, i) => <rect key={`pl${i}`} x={sx(q[p.a]) - 3.5} y={sy(q[p.b]) - 3.5} width="7" height="7" fill="none" stroke="#94a3b8"><title>{`Planned ${q.x}, ${q.y}, ${q.z}`}</title></rect>)}
      {tgt && <circle cx={sx(tgt[p.a])} cy={sy(tgt[p.b])} r="9" fill="none" stroke="#facc15" strokeWidth="2" className="lab-deco sig-pulse"><title>Active target</title></circle>}
      {seq.map(r => {
        const d = (r[dk] + 35) / 70, k = 0.75 + d * 0.6, cx = sx(r[p.a]), cy = sy(r[p.b]);
        const pointState=getMeasurementVisualState(r), bad=pointState==="fault", sus=pointState==="warning";
        const vt=visualToken(pointState), c=colorOf(r);
        return (
          <g key={r.id} opacity={0.55 + d * 0.45} onMouseEnter={() => onHover?.(r)} onMouseLeave={() => onHover?.(null)}>
            <ellipse cx={cx + 2} cy={cy + 4 + (1 - d) * 5} rx={4 * k} ry={1.6 * k} fill="#000" opacity=".6" />
            {o.unc && <circle cx={cx} cy={cy} r={4 * k + Math.min(14, 3 + 10 * Math.sqrt(Math.max(0, r.uncertaintyHz || 0)))} fill={c} opacity=".18" />}
            {bad ? <g stroke="#ef4444" strokeWidth="2"><line x1={cx - 4} y1={cy - 4} x2={cx + 4} y2={cy + 4} /><line x1={cx - 4} y1={cy + 4} x2={cx + 4} y2={cy - 4} /></g>
              : <circle cx={cx} cy={cy} r={4 * k} fill={c} stroke={o.quality ? vt.hex : "#0b1220"} strokeWidth={r.q > 3000 ? 2.5 : 1.2} strokeDasharray={o.quality && sus ? "2 2" : undefined} />}
            {o.labels && <text x={cx + 6} y={cy - 6} fontSize="8" fill="#cbd5e1">{o.order ? `#${r.sequence}` : get(r).toFixed(1)}</text>}
            <title>{`#${r.sequence} ${r.x.toFixed(1)}, ${r.y.toFixed(1)}, ${r.z.toFixed(1)} mm → ${get(r).toFixed(2)}${unit} · ${bad ? "invalid" : sus ? "suspect" : "valid"}`}</title>
          </g>
        );
      })}
      <g stroke="#a78bfa" strokeWidth="1.5" fill="none"><path d={`M${sx(stage[p.a])} ${sy(stage[p.b]) - 8} l7 8 l-7 8 l-7 -8 z`} /><title>Current stage position</title></g>
    </g>
  );
}

function LivingTelemetryBar({state,validationResult,unresolved}){
  const prior=state.events?.find(e=>e.subsystem==="ENVIRONMENT"&&/pressure/i.test(e.text||""));
  const pressureTrend=state.chamber.vent?"↑":state.chamber.roughing||state.chamber.turbo?"↓":"→";
  const drift=state.chamber.temperature-state.chamber.targetTemp;
  const cells=[
    ["SIM",`${Math.floor(state.facility.simulationTime)} s`,"facility"], ["POWER",state.facility.power?"ON":"OFF","facility"],
    ["CLOCK",state.clock.locked?"LOCKED":state.clock.power?`WARM ${Math.min(100,state.clock.warmup/WARMUP_SECONDS*100).toFixed(0)}%`:"OFF","clock"],
    ["PRESS",`${pressureTrend} ${fmtPressureShown(state.chamber.pressure)}`,"chamber"], ["TEMP",`${state.chamber.temperature.toFixed(2)} °C (${drift>=0?"+":""}${drift.toFixed(2)})`,"chamber"],
    ["A/B RAIL","0.400 m · static","chamber"], ["RUN",state.experiment.active?state.experiment.id||"ACTIVE":"IDLE","experiment"],
    ["VNA RF",state.vna.rf?"ON":"OFF","vna"], ["LDV",state.ldv.shutter?"OPEN":"CLOSED","ldv"], ["QUALITY",validationResult.overall,"spatial"], ["ALARMS",String(unresolved),"facility"]
  ];
  return <div className="shrink-0 overflow-x-auto border-b border-zinc-800 bg-[#070a0f] px-3 py-1.5" aria-label="Persistent live laboratory telemetry"><div className="flex min-w-max items-stretch gap-1.5">{cells.map(([label,value,sub])=>{const vs=getSubsystemVisualState(state,sub),t=visualToken(vs);return <div key={label} data-visual-state={vs} className={`min-w-[92px] rounded border px-2 py-1 ${t.border} ${t.surface}`}><div className="text-[8px] font-bold uppercase tracking-[.14em] text-zinc-500">{label}</div><div className={`mt-.5 flex items-center gap-1 font-mono text-[10px] ${t.text}`}><span className={`h-1.5 w-1.5 rounded-full ${t.led}`} aria-hidden="true"/>{value}</div></div>})}</div></div>;
}
const GRP = { outer: "Outer Faraday enclosure", inner: "Inner Faraday enclosure", table: "Seismic/vibration-damped platform (planned)", chamber: "Twin enclosed vacuum chambers (planned)", sphere: "Copper artifacts (Ø101.6 mm)", ldv: "LDV optical heads", rf: "RF coupling fixture", pumps: "Vacuum system ×2 (simulated/planned)", rack: "Instrument rack", probes: "Environmental probes", room: "Laboratory room (context)" };
const EXPL = { outer: [0, 0, 1100], inner: [0, 0, 550], table: [0, 0, -250], chamber: [0, 0, 350], sphere: [0, 0, 800], ldv: [0, 0, 900], rf: [450, 0, 550], pumps: [-500, 0, 0], rack: [600, 0, 0], probes: [0, 350, 500], room: [0, 0, 0] };
const CAM = { iso: { yaw: 0.6, pit: 0.5, dist: 6200, t: [200, 0, 1000] }, front: { yaw: 0, pit: 0.05, dist: 6500, t: [200, 0, 1000] }, top: { yaw: 0, pit: 1.5, dist: 6500, t: [200, 0, 1000] }, interior: { yaw: -0.5, pit: 0.35, dist: 1100, t: [0, 0, 1100] }, optical: { yaw: 1.57, pit: 0.05, dist: 1500, t: [0, 0, 1450] }, rf: { yaw: -1.0, pit: 0.3, dist: 1300, t: [200, 0, 1100] }, vacuum: { yaw: 0.7, pit: 0.3, dist: 1700, t: [-550, 0, 1000] }, rack: { yaw: 1.2, pit: 0.15, dist: 2600, t: [1800, 0, 1000] } };
const BOXF = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [0, 3, 7, 4], [1, 2, 6, 5]], SHADE = [0.5, 1, 0.8, 0.6, 0.7, 0.9];
const MT = { steel: { c: "#9aa6b2", sp: 0.55, sh: 22, tx: "brush" }, anod: { c: "#cbd5e1", sp: 0.3, sh: 10 }, black: { c: "#14181f", sp: 0.18, sh: 8 }, copper: { c: "#c97859", sp: 0.7, sh: 30 }, silica: { c: "#cfe9f7", sp: 0.9, sh: 40, gl: 1 }, glass: { c: "#9fd0e8", sp: 0.9, sh: 40, gl: 1 }, mesh: { sp: 0, sh: 1, tx: "mesh" }, rubber: { c: "#1d1f23", sp: 0.02, sh: 2 }, emit: { emit: 1 } };
const MATID = { outer: "mesh", inner: "mesh", top: "steel", shell: "steel", door: "steel", view: "silica", ftrf: "anod", ftse: "anod", m1: "steel", m2: "steel", test: "copper", ref: "copper", spare: "copper", dummy: "copper", ldvA: "anod", ldvB: "anod", fix: "anod", rough: "anod", turbo: "steel", rack: "black", uclk: "black", uvna: "black", uscp: "black", tprobe: "steel", pgauge: "steel", accel: "anod" };
const LV = [0.406, -0.609, 0.711];
const shadeHex = (h, f) => `rgb(${[1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(Math.max(0, Math.min(255, f < 1 ? v * f : v + (255 - v) * (f - 1)))); }).join(",")})`;
const nrm = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };

function TwDefs() {
  return (
    <defs>
      <linearGradient id="tw-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#04070b" /><stop offset=".55" stopColor="#0c1624" /><stop offset="1" stopColor="#04070b" /></linearGradient>
      <radialGradient id="tw-floor" cx=".5" cy=".5" r=".7"><stop offset="0" stopColor="#1b2837" /><stop offset=".6" stopColor="#0f1722" /><stop offset="1" stopColor="#090d13" /></radialGradient>
      <linearGradient id="tw-wall" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#1a2532" /><stop offset="1" stopColor="#0a1018" /></linearGradient>
      <pattern id="tw-brush" width="4" height="2" patternUnits="userSpaceOnUse"><line x1="0" y1="1" x2="4" y2="1" stroke="#fff" strokeOpacity=".2" /></pattern>
      <pattern id="tw-mesh" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M6 0H0V6" fill="none" stroke="#fbbf24" strokeOpacity=".55" /></pattern>
      <radialGradient id="tw-cu" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#ffe1d1" /><stop offset=".4" stopColor="#c97859" /><stop offset="1" stopColor="#54251b" /></radialGradient>
    </defs>
  );
}
function twinExtra(st) {
  const sc = k => ST[instStatus(st, k)][2], tn = k => ST[instStatus(st, k)][0], o = [];
  [["uldv", 850, "ldv", "LDV controller unit"], ["uenv", 600, "chamber", "Vacuum / thermal controller unit"]].forEach(([id, z, k, l]) => o.push({ id, g: "rack", label: l, k: "box", c: [1590, 0, z], s: [20, 560, 140], col: "#14181f", mt: "black", inst: k, note: tn(k) }));
  const rackLeds: [string, number, string][] = [["uclk", 1600, "clock"], ["uvna", 1350, "vna"], ["uscp", 1100, "scope"], ["uldv", 850, "ldv"], ["uenv", 600, "chamber"]];
  rackLeds.forEach(([id, z, k]) => o.push({ id: "led" + id, g: "rack", label: "Status LED: " + tn(k), k: "box", c: [1579, -245, z - 45], s: [4, 24, 10], col: sc(k), mt: "emit", note: tn(k) }));
  [[-800, -500], [800, -500], [-800, 500], [800, 500]].forEach(([x, y], i) => { o.push({ id: "pad" + i, g: "table", label: "Rubber isolation pad", k: "box", c: [x, y, 12], s: [110, 110, 24], col: "#1d1f23", mt: "rubber" }); o.push({ id: "pis" + i, g: "table", label: "Isolator piston (detail)", k: "cyl", ax: "z", c: [x, y, 700], r: 20, len: 100, col: "#cbd5e1", mt: "steel", hi: 1 }); });
  o.push({ id: "lensA", g: "ldv", label: "LDV objective lens (optical glass)", k: "cyl", ax: "z", c: [0, 0, 1550], r: 55, len: 30, col: "#9fd0e8", mt: "glass", a: 0.55 });
  o.push({ id: "lensB", g: "ldv", label: "LDV B objective lens", k: "cyl", ax: "z", c: [650, -650, 1410], r: 45, len: 20, col: "#9fd0e8", mt: "glass", a: 0.55, conceptual: 1 });
  o.push({ id: "cupA", g: "sphere", label: "A kinematic nodal mount", k: "cyl", ax: "z", c: [-200, 0, 838], r: 12, len: 14, col: "#cbd5e1", mt: "anod", tbl: 1 });
  o.push({ id: "cupB", g: "sphere", label: "B kinematic nodal mount", k: "cyl", ax: "z", c: [200, 0, 838], r: 12, len: 14, col: "#cbd5e1", mt: "anod", tbl: 1 });
  o.push({ id: "vring", g: "chamber", sub: "Quartz viewport", label: "Viewport retaining ring (detail)", k: "cyl", ax: "z", c: [0, 0, 1414], r: 96, len: 8, col: "#9aa6b2", mt: "steel", hi: 1, tbl: 1 });
  o.push({ id: "tfl", g: "pumps", label: "Turbo flange (detail)", k: "cyl", ax: "x", c: [-300, 0, 1100], r: 92, len: 14, col: "#9aa6b2", mt: "steel", hi: 1, tbl: 1 });
  if (!st.chamber.doorOpen) o.push({ id: "hnd", g: "chamber", sub: "Door", label: "Door handle (detail)", k: "box", c: [150, -335, 1100], s: [16, 16, 140], col: "#cbd5e1", mt: "steel", hi: 1, tbl: 1 });
  return o;
}
function ScreenFace({ k, st }) {
  const W = 240, H = 55, on = { clk: st.clock.power, vna: st.vna.power, scp: st.scope.power, ldv: st.ldv.power, env: st.facility.power }[k];
  const T = (x, y, t, c = "#7dd3fc", z = 10) => <text x={x} y={y} fontSize={z} fill={c} fontFamily="monospace">{t}</text>;
  if (!on) return <g><rect width={W} height={H} fill="#05080c" />{T(8, 32, "○ OFFLINE", "#64748b", 12)}</g>;
  let body = null;
  if (k === "vna") { const tr = st.vna.trace, n = Math.max(1, Math.ceil(tr.length / 80)), a = tr.filter((_, i) => i % n === 0); body = <><polyline fill="none" stroke="#5fd4ff" strokeWidth="1.2" points={a.map((q, i) => `${(i / Math.max(1, a.length - 1)) * W},${H - ((q.s11 + 35) / 37) * H}`).join(" ")} />{T(4, 10, "S11 dB", "#5fd4ff", 8)}</>; }
  else if (k === "scp") { const a = st.scope.trace.filter((_, i) => i % 3 === 0); body = <><polyline fill="none" stroke="#ffe066" strokeWidth="1.2" points={a.map((q, i) => `${(i / Math.max(1, a.length - 1)) * W},${H / 2 - (q.value / 1.5) * (H / 2)}`).join(" ")} />{T(4, 10, "CH1", "#ffe066", 8)}</>; }
  else if (k === "clk") body = st.clock.cableFault ? T(8, 34, "■ FAULT", "#f87171", 14) : st.clock.locked ? T(8, 34, "● LOCKED 10 MHz", "#4ade80", 13) : T(8, 34, `◐ WARMUP ${Math.min(100, (st.clock.warmup / WARMUP_SECONDS) * 100).toFixed(0)}%`, "#fbbf24", 13);
  else if (k === "ldv") { const sg = st.ldv.shutter ? clamp(93 - Math.abs(st.stage.x) * 0.8 - Math.abs(st.stage.z) * 0.6 - (!st.chamber.isolation ? 18 : 0), 5, 99) : 0; body = <>{T(8, 14, `RETURN ${sg.toFixed(0)}%  ${st.ldv.shutter ? "SHUTTER OPEN" : "SHUTTER CLOSED"}`, "#e879f9", 9)}<rect x="8" y="26" width="224" height="12" fill="#1a1020" /><rect x="8" y="26" width={sg * 2.24} height="12" fill="#d946ef" /></>; }
  else body = <>{T(8, 22, `P ${fmtPressureShown(st.chamber.pressure)}`, "#7dd3fc", 13)}{T(8, 44, `T ${st.chamber.temperature.toFixed(2)} °C`, "#fdba74", 13)}</>;
  return <g><rect width={W} height={H} fill="#02060a" /><g opacity=".9">{body}</g><rect width={W} height={H} fill="none" stroke="#1e3a52" /></g>;
}

function twinParts(st) {
  const { chamber: c } = st, sc = k => ST[instStatus(st, k)][2];
  const open = c.doorOpen, pump = c.roughing || c.turbo, shield = c.faraday;
  return [
    { id: "outer", g: "outer", label: "Outer Faraday enclosure", k: "box", c: [0, 0, 1200], s: [3200, 2600, 2400], col: shield ? "#f59e0b" : "#ef4444", wall: "cage", hole: shield ? -1 : 2, note: shield ? "Shielding ON (conceptual shell)." : "Shielding OFF: front panel shown open." },
    { id: "inner", g: "inner", label: "Inner Faraday enclosure", k: "box", c: [0, 0, 950], s: [2200, 1700, 1800], col: shield ? "#fbbf24" : "#ef4444", wall: "cage", hole: shield ? -1 : 2, note: "Nested shield (conceptual)." },
    { id: "topA", g: "table", label: "Platform A damped base (planned)", k: "box", c: [-200, 0, 775], s: [420, 520, 50], col: "#64748b", a: 0.95, tbl: 1 },
    { id: "topB", g: "table", label: "Platform B damped base (planned)", k: "box", c: [200, 0, 775], s: [420, 520, 50], col: "#64748b", a: 0.95, tbl: 1 },
    ...[[-800, -500], [800, -500], [-800, 500], [800, 500]].map(([x, y], i) => ({ id: "leg" + i, g: "table", label: "Isolation leg " + (i + 1), k: "cyl", ax: "z", c: [x, y, 375], r: 35, len: 750, col: st.chamber.isolation ? "#14b8a6" : "#ef4444", note: st.chamber.isolation ? "Seismic damping ON (simulated)" : "Damping OFF: platform coupled to floor, jitter shown (simulated)." })),
    { id: "shellA", g: "chamber", sub: "Chamber body", label: "Platform A sealed vacuum/Faraday chamber (planned)", k: "box", c: [-200, 0, 1100], s: [360, 520, 600], col: "#38bdf8", wall: "ch", tbl: 1, note: "LOC-1A planned twin sealed platforms: 1e-7 mbar-class vacuum target, double Faraday, optical access (simulated)." },
    { id: "shellB", g: "chamber", sub: "Chamber body", label: "Platform B sealed vacuum/Faraday chamber (planned)", k: "box", c: [200, 0, 1100], s: [360, 520, 600], col: "#38bdf8", wall: "ch", tbl: 1, note: "Identical to Platform A (planned, simulated)." },
    open ? { id: "door", g: "chamber", sub: "Door", label: "Chamber door (open)", k: "box", c: [-275, -530, 1100], s: [30, 440, 500], col: "#f87171", a: 0.6, tbl: 1 } : { id: "door", g: "chamber", sub: "Door", label: "Chamber door (closed)", k: "box", c: [0, -310, 1100], s: [440, 30, 500], col: "#94a3b8", a: 0.5, tbl: 1 },
    { id: "view", g: "chamber", sub: "Quartz viewport", label: "Quartz viewport", k: "cyl", ax: "z", c: [0, 0, 1405], r: 80, len: 20, col: "#bae6fd", a: 0.5, tbl: 1 },
    { id: "ftrf", g: "chamber", sub: "Feedthroughs", label: "RF feedthrough", k: "cyl", ax: "x", c: [330, 0, 1100], r: 25, len: 60, col: "#fbbf24", tbl: 1 },
    { id: "ftse", g: "chamber", sub: "Feedthroughs", label: "Sensor feedthrough", k: "cyl", ax: "x", c: [330, -130, 1100], r: 20, len: 60, col: "#a3e635", tbl: 1 },
    { id: "m1", g: "chamber", sub: "Vacuum manifold", label: "Vacuum manifold (horizontal)", k: "cyl", ax: "x", c: [-680, 0, 1100], r: 35, len: 440, col: pump ? "#7dd3fc" : "#64748b", tbl: 1, conceptual: 1 },
    { id: "m2", g: "chamber", sub: "Vacuum manifold", label: "Vacuum manifold (drop)", k: "cyl", ax: "z", c: [-900, 0, 650], r: 35, len: 900, col: pump ? "#7dd3fc" : "#64748b", conceptual: 1 },
    { id: "rail", g: "chamber", sub: "Twin servo platforms (planned)", label: "Servo positioning · draft separation 0.400 m pending", k: "box", c: [0, 0, 826], s: [460, 24, 16], col: "#64748b", tbl: 1 },
    { id: "nodeA", g: "chamber", sub: "Static A/B rail", label: "Position A nodal mount", k: "cyl", ax: "z", c: [-200, 0, 842], r: 12, len: 16, col: "#cbd5e1", tbl: 1 },
    { id: "nodeB", g: "chamber", sub: "Static A/B rail", label: "Position B nodal mount", k: "cyl", ax: "z", c: [200, 0, 842], r: 12, len: 16, col: "#cbd5e1", tbl: 1 },
    { id: "test", g: "sphere", sub: "Copper artifacts", label: "Test artifact T · Ø101.6 mm (4 in), wall 1.5875 mm", k: "sph", c: [-200, 0, 884.8], r: 50.8, col: "#c97859", tbl: 1, note: "Polished copper; physical appearance and dimensions are approximate." },
    { id: "ref", g: "sphere", sub: "Copper artifacts", label: "Reference artifact R · Ø101.6 mm (4 in), wall 1.5875 mm", k: "sph", c: [200, 0, 884.8], r: 50.8, col: "#c97859", tbl: 1, note: "Polished copper; physical appearance and dimensions are approximate." },
    { id: "spare", g: "sphere", sub: "Copper artifacts", label: "Spare artifact S · Ø101.6 mm (4 in), wall 1.5875 mm", k: "sph", c: [-70, 260, 884.8], r: 50.8, col: "#c97859", tbl: 1 },
    { id: "dummy", g: "sphere", sub: "Copper artifacts", label: "Dummy artifact D · Ø101.6 mm (4 in), wall 1.5875 mm", k: "sph", c: [70, 260, 884.8], r: 50.8, col: "#c97859", tbl: 1 },
    { id: "ldvA", g: "ldv", label: "LDV head A (top, conceptual)", k: "box", c: [0, 0, 1720], s: [220, 220, 320], col: "#2dd4bf", note: st.ldv.shutter ? "Shutter open" : "Shutter closed" },
    { id: "ldvB", g: "ldv", label: "LDV head B (secondary, not beam-routed)", k: "box", c: [650, -650, 1550], s: [180, 180, 260], col: "#64748b", conceptual: 1 },
    { id: "fix", g: "rf", label: "RF coupling fixture (conceptual)", k: "box", c: [70, 40, 1100], s: [40, 22, 22], col: "#38bdf8", tbl: 1, conceptual: 1 },
    { id: "rough", g: "pumps", label: "Roughing pump", k: "box", c: [-900, -250, 200], s: [400, 300, 400], col: c.roughing ? "#38bdf8" : "#64748b", note: c.roughing ? "Running" : "Off" },
    { id: "turbo", g: "pumps", label: "Turbomolecular pump", k: "cyl", ax: "x", c: [-380, 0, 1100], r: 70, len: 160, col: c.turbo ? "#38bdf8" : "#64748b", tbl: 1, note: c.turbo ? "Running" : "Off" },
    { id: "rack", g: "rack", label: "Instrument rack frame", k: "box", c: [1900, 0, 900], s: [600, 800, 1800], col: "#475569", a: 0.3 },
    { id: "uclk", g: "rack", label: "Rb clock unit", k: "box", c: [1590, 0, 1600], s: [20, 560, 140], col: sc("clock"), note: ST[instStatus(st, "clock")][0], inst: "clock" },
    { id: "uvna", g: "rack", label: "VNA unit", k: "box", c: [1590, 0, 1350], s: [20, 560, 140], col: sc("vna"), note: ST[instStatus(st, "vna")][0], inst: "vna" },
    { id: "uscp", g: "rack", label: "Oscilloscope unit", k: "box", c: [1590, 0, 1100], s: [20, 560, 140], col: sc("scope"), note: ST[instStatus(st, "scope")][0], inst: "scope" },
    { id: "tprobe", g: "probes", label: "Temperature probe", k: "sph", c: [-220, 220, 1000], r: 10, col: "#fb923c", tbl: 1 },
    { id: "pgauge", g: "probes", label: "Pressure gauge", k: "cyl", ax: "y", c: [-500, 100, 1100], r: 25, len: 80, col: "#a3e635", tbl: 1 },
    { id: "accel", g: "probes", label: "Accelerometer", k: "box", c: [500, 300, 812], s: [40, 40, 24], col: "#f472b6", tbl: 1 },
    ...twinExtra(st)
  ];
}

function DigitalTwin({ state, dispatch, command = null, hideToolbars = false, onReset = null }: { state: any; dispatch: any; command?: { cam?: string; mode?: string; n: number } | null; hideToolbars?: boolean; onReset?: (() => void) | null }) {
  const renderState = state;
  const [cam, setCam] = useState(CAM.iso);
  const camRef = useRef(cam); camRef.current = cam;
  const raf = useRef(0), drag = useRef(null), svgRef = useRef(null);
  const [mode, setMode] = useState("lab");
  const [platformFocus, setPlatformFocus] = useState(false);
  const [qual, setQual] = useState("bal");
  const [hid, setHid] = useState({}), [solo, setSolo] = useState(null), [ghost, setGhost] = useState({}), [sel, setSel] = useState(null), [tm, setTm] = useState(0), [showLabels, setShowLabels] = useState(false);
  const { chamber: c } = renderState;
  const parts = twinParts(renderState).map(p => ({ ...p, mt: p.mt || MATID[p.id] || (p.id.startsWith("leg") ? "anod" : null) }));
  const pump = (c.roughingRpm||0)>1 || (c.turboRpm||0)>1 || c.vent, still = FX.reduced || FX.hide;
  useEffect(() => { if (still || (!pump && c.isolation)) return; const i = setInterval(() => setTm(Date.now()), 80); return () => clearInterval(i); }, [still, pump, c.isolation]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  useEffect(() => {
    const el = svgRef.current; if (!el) return;
    const w = e => { e.preventDefault(); const q = camRef.current; setCam({ ...q, dist: Math.min(14000, Math.max(120, q.dist * Math.exp(e.deltaY * 0.001))) }); };
    el.addEventListener("wheel", w, { passive: false }); return () => el.removeEventListener("wheel", w);
  }, []);
  const goTo = n => {
    setPlatformFocus(false);
    const c2 = n === "stage" ? { yaw: -0.5, pit: 0.4, dist: 260, t: [-200, 0, 884.8] } : CAM[n];
    cancelAnimationFrame(raf.current);
    if (FX.reduced) { setCam(c2); return; }
    const a = camRef.current, t0 = performance.now();
    const step = now => { const u = Math.min(1, (now - t0) / 650), e = u * u * (3 - 2 * u); setCam({ yaw: a.yaw + (c2.yaw - a.yaw) * e, pit: a.pit + (c2.pit - a.pit) * e, dist: a.dist + (c2.dist - a.dist) * e, t: a.t.map((v, i) => v + (c2.t[i] - v) * e) }); if (u < 1) raf.current = requestAnimationFrame(step); };
    raf.current = requestAnimationFrame(step);
  };
  const focus = p => { setSel(p.id); const d = p.s ? Math.max(...p.s) : (p.len || p.r * 2); cancelAnimationFrame(raf.current); setCam({ yaw: -0.5, pit: 0.3, dist: Math.max(400, d * 3.2), t: p.c }); };
  const setM = m => {
    setMode(m);
    if (m === "lab") goTo("iso"); else if (m === "chamber") goTo("interior");
    else if (m === "instrument") { const p = parts.find(q => q.id === sel) || parts.find(q => q.id === "uvna"); focus(p); }
    else if (m === "chain") goTo("iso");
  };
  const reset = () => { setMode("lab"); setHid({}); setSolo(null); setGhost({}); setSel(null); goTo("iso"); onReset?.(); };
  // Camera preset / viewing mode chosen in the Chamber page's view controls (only the part that changed is sent).
  useEffect(() => { if (!command) return; if (command.cam) goTo(command.cam); if (command.mode) setMode(command.mode); }, [command?.n]);  // eslint-disable-line react-hooks/exhaustive-deps
  const e = mode === "exploded" ? 1 : 0, jit = !c.isolation && !FX.reduced ? Math.sin(tm / 45) * 1.6 + Math.sin(tm / 17) * 0.8 : 0;
  const chain = new Set(["uclk", "uvna", "fix", "sph", "ldvA", "view", "ftrf"]);
  const { yaw, pit, dist, t } = cam;
  const Q = { perf: [700, 2500], bal: [1600, 4500], qual: [3200, 9000] }[qual];
  let tier = dist < Q[0] ? "high" : dist < Q[1] ? "normal" : "low";
  if (drag.current && drag.current.m > 4) tier = tier === "high" ? "normal" : "low";
  const TN = tier === "high" ? 20 : tier === "normal" ? 12 : 6;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
  const P = (...coordinates: number[]) => { let [x, y, z] = coordinates; x -= t[0]; y -= t[1]; z -= t[2]; const x1 = x * cy - y * sy, y1 = x * sy + y * cy, y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp, k = 700 / Math.max(60, dist + y2); return [400 + x1 * k, 240 - z2 * k, y2, k]; };
  const items = [];
  parts.forEach(p => {
    if (p.wall === "cage" || hid[p.g] || (solo && solo !== p.g)) return;
    if (p.hi && tier !== "high") return;
    { const q0 = P(...p.c), md = p.s ? Math.max(...p.s) : p.len ? Math.max(p.len, p.r * 2) : p.r * 2, rp = md * q0[3];
      if (q0[2] + dist < 50 || rp < 2.5 || q0[0] + rp < -50 || q0[0] - rp > 850 || q0[1] + rp < -50 || q0[1] - rp > 530) return; }
    const o = EXPL[p.g], off = [o[0] * e, o[1] * e, o[2] * e + (p.tbl ? jit : 0)], C = [p.c[0] + off[0], p.c[1] + off[1], p.c[2] + off[2]];
    let a = p.a == null ? 1 : p.a;
    if (p.wall === "cage") a = mode === "transparent" ? 0.03 : mode === "chamber" ? 0.015 : 0.07;
    if (p.wall === "ch") a = mode === "transparent" ? 0.07 : 0.2;
    if (ghost[p.g]) a *= 0.25;
    if (platformFocus && p.g !== "sphere" && !["rail", "nodeA", "nodeB"].includes(p.id)) a *= 0.08;
    if (mode === "chain" && !chain.has(p.id)) a *= 0.15;
    const on = sel === p.id, st = { fill: p.col, a, stroke: on ? "#fff" : p.col, sw: on ? 2.5 : 0.8 };
    if (p.k === "sph") { const q = P(...C); items.push({ d: q[2], s: <circle key={p.id} cx={q[0]} cy={q[1]} r={Math.max(2, p.r * q[3])} fill={p.mt === "copper" ? "url(#tw-cu)" : p.col} fillOpacity={a} stroke={st.stroke} strokeWidth={st.sw} onClick={() => !(drag.current && drag.current.m > 4) && setSel(p.id)}><title>{p.label}</title></circle> }); return; }
    let V, F, sh;
    if (p.k === "box") { const [hx, hy, hz] = p.s.map(v => v / 2); V = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [C[0] + (i % 4 === 1 || i % 4 === 2 ? hx : -hx), C[1] + (i % 4 >= 2 ? hy : -hy), C[2] + (i > 3 ? hz : -hz)]); F = BOXF; sh = SHADE; }
    else {
      const N = TN, h = p.len / 2, ring = [...Array(N)].map((_, i) => [Math.cos(i / N * 6.2832) * p.r, Math.sin(i / N * 6.2832) * p.r]);
      V = [...ring.map(([u, v]) => p.ax === "z" ? [C[0] + u, C[1] + v, C[2] - h] : p.ax === "x" ? [C[0] - h, C[1] + u, C[2] + v] : [C[0] + u, C[1] - h, C[2] + v]), ...ring.map(([u, v]) => p.ax === "z" ? [C[0] + u, C[1] + v, C[2] + h] : p.ax === "x" ? [C[0] + h, C[1] + u, C[2] + v] : [C[0] + u, C[1] + h, C[2] + v])];
      F = [[...Array(N).keys()], [...Array(N).keys()].map(i => i + N), ...[...Array(N)].map((_, i) => [i, (i + 1) % N, N + (i + 1) % N, N + i])]; sh = F.map((_, i) => i < 2 ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(i / N * 6.2832)));
    }
    const pr = V.map(v => P(...v)), mat = MT[p.mt] || null, base = mat && mat.c ? mat.c : p.col, Vw = [-sy * cp, -cy * cp, sp], hv = [LV[0] + Vw[0], LV[1] + Vw[1], LV[2] + Vw[2]], hl = Math.hypot(hv[0], hv[1], hv[2]) || 1;
    F.forEach((f, i) => {
      if (p.hole === i) return;
      const pts = f.map(j => pr[j]), ps = pts.map(q => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ");
      let fill = base, spec = 0;
      if (!(mat && mat.emit)) { const n = nrm(V[f[0]], V[f[1]], V[f[2]]); fill = shadeHex(base, 0.5 + 0.7 * Math.abs(n[0] * LV[0] + n[1] * LV[1] + n[2] * LV[2])); if (mat && mat.sp && tier === "high") spec = mat.sp * Math.pow(Math.abs((n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]) / hl), mat.sh); }
      items.push({ d: pts.reduce((m, q) => m + q[2], 0) / pts.length, s: <g key={p.id + i}>
        <polygon points={ps} fill={fill} fillOpacity={Math.min(1, a)} stroke={mat && mat.gl ? "#e0f2fe" : st.stroke} strokeOpacity={Math.min(1, a + (platformFocus ? 0 : 0.35))} strokeWidth={st.sw} strokeDasharray={p.id === "env" ? "4 3" : undefined} onClick={() => !(drag.current && drag.current.m > 4) && setSel(p.id)}><title>{p.label}</title></polygon>
        {spec > 0.04 && <polygon points={ps} fill="#fff" fillOpacity={Math.min(0.55, spec * a)} pointerEvents="none" />}
        {tier === "high" && mat && mat.tx && <polygon points={ps} fill={mat.tx === "brush" ? "url(#tw-brush)" : "url(#tw-mesh)"} fillOpacity={mat.tx === "mesh" ? Math.min(1, a * 6) : a} pointerEvents="none" />}
      </g> });
    });
  });
  const vis = k => !hid[k] && (!solo || solo === k);
  const cab = (key, pts, w, col, grp, lab) => { if (!vis(grp)) return; const q = pts.map(v => P(...v)), pp = q.map(v => v[0].toFixed(1) + "," + v[1].toFixed(1)).join(" "), lw = Math.max(1.2, w * q[0][3]); items.push({ d: q.reduce((m, v) => m + v[2], 0) / q.length, s: <g key={key} fill="none" strokeLinejoin="round"><polyline points={pp} stroke="#0b0b0d" strokeWidth={lw + 1.5}><title>{lab}</title></polyline><polyline points={pp} stroke={col} strokeWidth={lw} />{tier !== "low" && <polyline points={pp} stroke="#0b0b0d" strokeWidth={lw} strokeDasharray="1.5 2.5" opacity=".55" />}</g> }); };
  cab("cabrf", [[1578, -200, 1350], [1450, -200, 1250], [1000, -100, 1100], [360, 0, 1100]], 8, "#cfd4da", "rf", "Braided RF coax (conceptual routing)");
  cab("cabrf2", [[300, 0, 1100], [70, 40, 1100]], 5, "#cfd4da", "rf", "Internal RF coax");
  cab("cabse", [[-220, 220, 1000], [0, 250, 950], [300, -130, 1100]], 4, "#f59e0b", "probes", "Sensor cable");
  const rackScreens: [number, string][] = [[1600, "clk"], [1350, "vna"], [1100, "scp"], [850, "ldv"], [600, "env"]];
  if (tier !== "low" && vis("rack") && Math.sin(yaw) * cp > 0.05) rackScreens.forEach(([zc, kk]) => {
    const p0 = P(1579, 240, zc + 55), p1 = P(1579, -240, zc + 55), p2 = P(1579, 240, zc - 55), W = 240, H = 55;
    items.push({ d: p0[2] - 1, s: <g key={"scr" + kk} transform={`matrix(${(p1[0] - p0[0]) / W} ${(p1[1] - p0[1]) / W} ${(p2[0] - p0[0]) / H} ${(p2[1] - p0[1]) / H} ${p0[0]} ${p0[1]})`} style={{ pointerEvents: "none" }}><ScreenFace k={kk} st={state} /></g> });
  });
  // Recorded measurement points, drawn where the stage was when each was taken: green when valid, amber when suspect or failed.
  const markers3d = pointMarkers(state.experiment?.records || [], tier === "low" ? 60 : 200);
  const mr = markerRadius(dist);
  markers3d.forEach(m => { const q = P(m.x, m.y, 1100 + m.z); items.push({ d: q[2] - 2, s: <circle key={"pt" + m.id} cx={q[0]} cy={q[1]} r={mr} fill={m.ok ? "#34d399" : "#fbbf24"} fillOpacity=".85" stroke="#06080d" strokeWidth=".8" style={{ pointerEvents: "none" }}><title>{m.label}</title></circle> }); });
  items.sort((a, b) => b.d - a.d);
  const line = (key, pts, col, w, dash, on, lab) => { if (!on) return null; const q = pts.map(v => P(...v)); return <polyline key={key} points={q.map(v => v[0].toFixed(1) + "," + v[1].toFixed(1)).join(" ")} fill="none" stroke={col} strokeWidth={w} strokeDasharray={dash} className={still ? "" : "sig-flow"} style={{ filter: `drop-shadow(0 0 3px ${col})` }}><title>{lab}</title></polyline>; };
  const sph = [-200, 0, 884.8];
  const labelA = P(-200, 0, 885), labelB = P(200, 0, 885);
  const vac = [[-300, 0, 1100], [-900, 0, 1100], [-900, 0, 250]];
  const along = (pts, u) => { const L = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1], q[2] - pts[i][2])), T = L.reduce((a, b) => a + b, 0); let d = u * T, i = 0; while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; } const f = d / L[i]; return pts[i].map((v, k) => v + (pts[i + 1][k] - v) * f); };
  const k0 = 700 / dist, nice = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(v => v * k0 >= 90) || 5000, env = P(0, -350, 1100);
  const act = { clk: c && state.clock.locked, vna: state.vna.power, rf: state.vna.power && state.vna.rf, las: state.ldv.power && state.ldv.shutter, ldv: state.ldv.power };
  const sp0 = parts.find(q => q.id === sel);
  const key = e2 => { const q = camRef.current; if (e2.key === "ArrowLeft") setCam({ ...q, yaw: q.yaw - 0.1 }); else if (e2.key === "ArrowRight") setCam({ ...q, yaw: q.yaw + 0.1 }); else if (e2.key === "ArrowUp") setCam({ ...q, pit: Math.min(1.5, q.pit + 0.08) }); else if (e2.key === "ArrowDown") setCam({ ...q, pit: Math.max(-0.2, q.pit - 0.08) }); else if (e2.key === "+" || e2.key === "=") setCam({ ...q, dist: q.dist * 0.85 }); else if (e2.key === "-") setCam({ ...q, dist: q.dist / 0.85 }); else if (e2.key === "Escape") setSel(null); };
  const B = ({ on = false, f, children }) => <button aria-pressed={on} onClick={f} className={`rounded border px-2 py-1 text-[10px] ${on ? "border-sky-500 text-sky-200" : "border-zinc-700 text-zinc-300"}`}>{children}</button>;
  const rows = [["A/B spacing", "0.400 m"], ["LOC-1A vacuum target", "1e-7 mbar class (planned)"], ["Faraday", c.faraday ? "● on" : "▲ OFF (panel open)"], ["Isolation", c.isolation ? "● active" : "▲ OFF (jitter)"], ["Legacy roughing", (c.roughingRpm||0)>1 ? `▶ ${(c.roughingRpm||0).toFixed(0)}%` : "○ deferred"], ["Legacy turbo", (c.turboRpm||0)>1 ? `▶ ${(c.turboRpm||0).toFixed(0)}%` : "○ deferred"], ["LDV shutter", state.ldv.shutter ? "▶ open (beam)" : "○ closed"], ["VNA role", "exploratory only"], ["Clock ref", state.clock.locked ? "● locked" : "○ unlocked"]];
  return (
    <div className="space-y-2">
      <div className="rounded border border-amber-700/60 bg-amber-950/30 px-2 py-1 text-[10px] text-amber-200">▲ Conceptual model only — twin enclosed platforms (simulated/planned), not a table. Identical copper spheres Ø101.6 mm (4 in), 1.5875 mm wall, near ~21 kHz estimate (exact frequency open). Draft sequence separation 0.400 m pending; protocol amendment required before any real run.</div>
      <div className="flex flex-wrap items-center gap-1">
        {!hideToolbars && [["lab", "Laboratory"], ["chamber", "Chamber"], ["instrument", "Instrument"], ["exploded", "Exploded"], ["transparent", "Transparent"], ["chain", "Measurement chain"]].map(([m, l]) => <B key={m} on={mode === m} f={() => setM(m)}>{l}</B>)}
        <button onClick={reset} className="rounded border border-zinc-600 px-2 py-1 text-[10px] text-zinc-200">Reset view</button>
        <B on={showLabels} f={() => setShowLabels(v => !v)}>Part labels</B>
        <button type="button" className="rounded border border-zinc-600 px-2 py-1 text-[10px] text-zinc-200" title="Download the conceptual parts list (not a procurement BOM)" onClick={() => { const rows = [["id","group","label","size_mm","note"], ...parts.map(q => [q.id, GRP[q.g] || q.g, q.label, q.s ? q.s.join("x") : q.k === "sph" ? "dia " + q.r * 2 : "dia " + q.r * 2 + "x" + q.len, q.conceptual ? "conceptual/simplified" : q.note || ""])]; downloadBlob(new Blob([rows.map(r => r.map(csvEscape).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }), "sphere-twin-parts.csv"); }}>Export parts CSV</button>
        <button onClick={() => { cancelAnimationFrame(raf.current); setHid({}); setSolo(null); setPlatformFocus(true); setCam({ yaw: -0.5, pit: 0.4, dist: 650, t: [0, 0, 884.8] }); }} className="rounded border border-sky-600 px-2 py-1 text-[10px] text-sky-200">Focus twin platforms</button>
        <label className="ml-2 flex items-center gap-1 text-[10px] text-zinc-400">Quality<select aria-label="Render quality" value={qual} onChange={e => setQual(e.target.value)} className="rounded border border-zinc-700 bg-black px-1 py-0.5 text-[10px]"><option value="perf">Performance</option><option value="bal">Balanced</option><option value="qual">Quality</option></select></label>
      </div>
      {!hideToolbars && <div className="flex flex-wrap items-center gap-1">
        {[["iso", "Isometric"], ["front", "Front"], ["top", "Top"], ["interior", "Chamber interior"], ["optical", "Optical path"], ["rf", "RF path"], ["vacuum", "Vacuum system (simulated)"], ["rack", "Instrument rack"], ["stage", "Twin servo platforms"]].map(([n, l]) => <button key={n} onClick={() => goTo(n)} className="rounded border border-zinc-700 px-2 py-1 text-[10px] text-zinc-300 hover:border-sky-500">{l}</button>)}
      </div>}
      <div className="flex flex-col gap-3">
        <div className="min-w-0 flex-1 overflow-hidden rounded-lg border border-zinc-700 bg-slate-100">
          <svg ref={svgRef} viewBox="0 0 800 480" tabIndex={0} role="application" aria-label="3D laboratory digital twin. Drag to rotate, shift-drag to pan, wheel or plus and minus to zoom, arrow keys to orbit." onKeyDown={key} className="w-full cursor-grab touch-none select-none"
            onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY, m: 0 }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={e => { const d = drag.current; if (!d || !e.buttons) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.m += Math.abs(dx) + Math.abs(dy); const q = camRef.current; if (e.shiftKey || e.buttons > 1) { const kk = q.dist / 700; setCam({ ...q, t: [q.t[0] - (dx * cy) * kk, q.t[1] + (dx * sy) * kk, q.t[2] + dy * kk] }); } else setCam({ ...q, yaw: q.yaw + dx * 0.008, pit: Math.max(-0.2, Math.min(1.5, q.pit + dy * 0.008)) }); }}
            onPointerUp={() => setTimeout(() => { drag.current = null; }, 0)} onContextMenu={e => e.preventDefault()}>
            <rect width="800" height="480" fill="#edf3f7" /><TwDefs />
            <polygon points={[[-1800, -1500], [1800, -1500], [1800, 1500], [-1800, 1500]].map(([x, y]) => P(x, y, 0).slice(0, 2).map(v => v.toFixed(1)).join(",")).join(" ")} fill="#dbe5ed" stroke="#9aabb9" />
            {line("vac", vac, "#7dd3fc", 3, "2 8", pump, "Vacuum path")}
            {line("clk1", [[1580, 0, 1600], [1580, 0, 1350]], "#22d3ee", 2, "6 4", act.clk && act.vna, "Clock reference to VNA")}
            {line("clk2", [[1580, 0, 1600], [1580, 0, 1950], [110, 0, 1950], [110, 0, 1720]], "#22d3ee", 2, "6 4", act.clk && act.ldv, "Clock reference to LDV")}
            {line("rf", [[1580, 0, 1350], [1580, 0, 1100], [330, 0, 1100], [70, 40, 1100]], "#e879f9", 2.5, "2 5", act.rf, "RF path")}
            {items.map(i => i.s)}
            {line("rail-dimension", [[-200, 0, 815], [200, 0, 815]], "#7dd3fc", 1.4, "4 4", true, "0.400 m A/B spacing")}
            {dist < 3000 && <g fontSize="10" fill="#172b3a" fontFamily="monospace" textAnchor="middle"><text x={labelA[0]} y={labelA[1]}>A · T</text><text x={labelB[0]} y={labelB[1]}>B · R</text></g>}
            {line("las", [[0, 0, 1560], [0, 0, 1405], [sph[0], sph[1], sph[2] + 50.8]], "#facc15", 2.2, "", act.las, "LDV laser path")}
            {pump && !still && [0, 1, 2, 3, 4, 5].map(i => { const q = P(...along(vac, ((tm / 2600) + i / 6) % 1)); return <circle key={"pp" + i} cx={q[0]} cy={q[1]} r="2.6" fill="#bae6fd" />; })}
            {mode === "exploded" && Object.keys(EXPL).filter(k => !hid[k]).map(k => { const a = P(0, 0, 1100), b = P(EXPL[k][0], EXPL[k][1], 1100 + EXPL[k][2]); return <line key={"x" + k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#64748b" strokeDasharray="3 4" opacity=".6" />; })}
            {dist < 3000 && <text x={env[0] + 8} y={env[1]} fontSize="10" fill="#734500" fontFamily="monospace">A ↔ B: 0.400 m · T/R/S/D: Ø101.6 mm</text>}
            {showLabels && parts.filter(q => !hid[q.g] && (!solo || solo === q.g)).slice(0, 60).map(q => { const pt = P(...q.c); return pt[0] > 0 && pt[0] < 800 && pt[1] > 0 && pt[1] < 480 ? <text key={"lab" + q.id} x={pt[0] + 4} y={pt[1] - 4} fontSize="8" fill="#0f2a3d" fontFamily="monospace" style={{ pointerEvents: "none" }}>{q.label}</text> : null; })}
            {dist < 3000 && markers3d.length > 0 && <text x={env[0] + 8} y={env[1] + 13} fontSize="10" fill="#6ee7b7" fontFamily="monospace">● {markers3d.length} measured point{markers3d.length === 1 ? "" : "s"} (green valid, amber suspect)</text>}
            <g fontFamily="monospace" fontSize="10" fill="#cbd5e1"><line x1="20" y1="455" x2={20 + nice * k0} y2="455" stroke="#e2e8f0" strokeWidth="2" /><line x1="20" y1="450" x2="20" y2="460" stroke="#e2e8f0" /><line x1={20 + nice * k0} y1="450" x2={20 + nice * k0} y2="460" stroke="#e2e8f0" /><text x="20" y="444">{nice >= 1000 ? nice / 1000 + " m" : nice + " mm"} (scale at focus)</text><text x="780" y="470" textAnchor="end" fill="#64748b">view dist {(dist / 1000).toFixed(2)} m · LOD {tier} · {items.length} faces</text></g>
          </svg>
        </div>
        <div className="w-full space-y-2 text-[11px]">
          <div className="rounded border border-zinc-800 bg-zinc-950 p-2">
            <div className="mb-1 font-bold text-zinc-300">Assemblies</div>
            {Object.keys(GRP).map(k => (
              <div key={k} className="border-b border-zinc-900 py-1">
                <div className="flex items-center justify-between gap-1"><span className={hid[k] ? "text-zinc-600 line-through" : "text-zinc-200"}>{GRP[k]}</span>
                  <span className="flex gap-1"><B on={!!hid[k]} f={() => setHid(prev => ({ ...prev, [k]: !prev[k] }))}>Hide</B><B on={solo === k} f={() => { const nextSolo = solo === k ? null : k; setSolo(nextSolo); if (nextSolo) setHid(prev => ({ ...prev, [k]: false })); }}>Isolate</B><B on={!!ghost[k]} f={() => setGhost(prev => ({ ...prev, [k]: !prev[k] }))}>Ghost</B></span></div>
                {k === "chamber" && <div className="mt-1 flex flex-wrap gap-1">{["Chamber body", "Door", "Quartz viewport", "Feedthroughs", "Vacuum manifold", "Static A/B rail"].map(n => { const p = parts.find(q => q.sub === n); return <button key={n} onClick={() => p && focus(p)} className="rounded bg-zinc-900 px-1.5 py-0.5 text-[9px] text-zinc-400 hover:text-sky-300">{n}</button>; })}</div>}
              </div>
            ))}
          </div>
          <div className="rounded border border-zinc-800 bg-zinc-950 p-2">
            <div className="mb-1 font-bold text-zinc-300">Inspect</div>
            {sp0 ? <div className="space-y-0.5 font-mono text-zinc-300"><div className="text-sky-300">{sp0.label}</div><div>Group: {GRP[sp0.g]}</div><div>Size: {sp0.s ? sp0.s.join(" × ") + " mm" : sp0.k === "sph" ? "Ø" + sp0.r * 2 + " mm" : `Ø${sp0.r * 2} × ${sp0.len} mm`}</div>{sp0.note && <div>{sp0.note}</div>}{sp0.conceptual && <div className="text-amber-300">▲ conceptual / simplified</div>}<div className="flex gap-1 pt-1"><B f={() => focus(sp0)}>Focus camera</B>{sp0.inst && <button onClick={() => dispatch && dispatch({ type: "SET_UI", patch: { active: sp0.inst } })} className="rounded border border-zinc-600 px-2 py-1 text-[10px]">Open page</button>}</div></div> : <div className="text-zinc-500">Click any part to inspect it.</div>}
          </div>
          <div className="rounded border border-zinc-800 bg-zinc-950 p-2 font-mono"><div className="mb-1 font-bold text-zinc-300">Live twin state</div>{rows.map(([a, b]) => <div key={a} className="flex justify-between"><span className="text-zinc-500">{a}</span><span className="text-zinc-200">{b}</span></div>)}</div>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ state, dispatch, f0, validationResult, sweep, HelpInfo, onSaveOperator, onOpenChangelog }) {
  const set = (domain, patch) => dispatch({ type: "PATCH", domain, patch });
  const valid = validationResult.overall === "VALID";
  const records = state.experiment.records;
  const latestRecord = records[0];
  const trend = useTelemetrySamples(90);
  const liveFit = useMemo(() => (state.vna.power && state.vna.trace?.length ? fitTrace(state.vna.trace) : null), [state.vna.power, state.vna.trace]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100 flex items-center">Operator Console <HelpInfo termKey="sphere" /></h1>
          <p className="mt-1 text-sm text-zinc-400">At-a-glance facility status, live resonance telemetry, and experiment quick actions.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => set("ui", { wizardOpen: true })} className="rounded border border-emerald-500 bg-emerald-950 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-900 flex items-center gap-1">
            <Wrench size={14} /> Startup Wizard
          </button>
          <button onClick={sweep} disabled={!valid || !state.vna.power || !state.vna.rf || state.vna.sweeping} title={!valid ? `Blocked: ${validationResult.rules.filter(r=>r.status!=="Pass").map(r=>r.rule).join("; ")}` : "Run one sweep"} className="rounded border border-sky-500 bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-40 flex items-center gap-1">
            <Play size={14} /> Single Sweep
          </button>
          {state.experiment.active ? (
            <button onClick={() => dispatch({ type: "STOP_RUN" })} className="rounded border border-rose-700 bg-rose-900 px-3 py-2 text-xs font-semibold text-white flex items-center gap-1">
              <Square size={14} /> Stop Run
            </button>
          ) : (
            <button onClick={() => dispatch({ type: "START_RUN" })} disabled={!valid} title={!valid ? `Blocked: ${validationResult.rules.filter(r=>r.status!=="Pass").map(r=>r.rule).join("; ")}` : "Start standard run"} className="rounded border border-emerald-700 disabled:opacity-40 bg-emerald-900 px-3 py-2 text-xs font-semibold text-white flex items-center gap-1">
              <FlaskConical size={14} /> Start Standard Run
            </button>
          )}
        </div>
      </div>

      <OperatorWelcome operator={state.operator} onSave={onSaveOperator} />

      <div className="rounded-lg border border-sky-500/40 bg-sky-950/20 p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex gap-3 items-center">
          <div className="w-10 h-10 rounded-full bg-sky-500/20 border border-sky-500/50 flex items-center justify-center text-sky-300 shrink-0">
            <Info size={20} />
          </div>
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-sky-300">Next Recommended Action</h4>
            <p className="text-xs text-zinc-300 mt-0.5">
              {!state.facility.power ? "Turn on Main Breaker to energize facility power." :
               !state.clock.locked ? "Power on Rubidium Clock and wait for external lock." :
               state.chamber.pressure > 1 ? "Evacuate chamber using roughing and turbo pumps." :
               !state.vna.power ? "Power on Keysight VNA and enable RF output." :
               "Facility is fully nominal. Begin a spatial scan run."}
            </p>
          </div>
        </div>
        <button onClick={() => set("ui", { wizardOpen: true })} className="px-3 py-1.5 bg-sky-700 hover:bg-sky-600 text-white rounded text-xs font-bold shrink-0">
          Open Startup Wizard
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 flex items-center">Current Resonance <HelpInfo termKey="center_freq" /></div>
          <div className="mt-2 text-lg font-bold text-sky-300">{latestRecord ? `${fmtNum(latestRecord.resonance, 2)} Hz` : liveFit?.fit.ok ? `${fmtNum(liveFit.fit.f0Hz, 2)} Hz` : "No fit yet"}</div>
          <div className="mt-1 text-[11px] text-zinc-500">{latestRecord ? (latestRecord.fit?.ok === false ? "Fit failed · lowest sample" : `${Number.isFinite(latestRecord.uncertaintyHz) ? `± ${latestRecord.uncertaintyHz.toFixed(3)} Hz` : "imported or unfitted"}${Number.isFinite(latestRecord.depth) ? ` · S11 min ${latestRecord.depth.toFixed(2)} dB` : ""}`) : liveFit?.fit.ok ? `± ${liveFit.fit.sigmaF0Hz.toFixed(3)} Hz · live trace fit` : "Power the VNA and sweep to measure"}</div>
          <div className="mt-2"><Sparkline values={trend.map(s => s.f0Hz)} label="Fitted resonance" /></div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 flex items-center">Measurement Quality <HelpInfo termKey="faraday_cage" /></div>
          <div className={`mt-2 text-lg font-bold ${valid ? "text-emerald-300" : "text-amber-300"}`}>{validationResult.overall}</div>
          <div className="mt-1 text-[11px] text-zinc-500">
            <button onClick={() => set("ui", { validatorModalOpen: true })} className="text-blue-400 hover:underline">Open Inspector →</button>
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 flex items-center">Thermal Stability <HelpInfo termKey="thermostat" /></div>
          <div className="mt-2 text-lg font-bold text-orange-300">{state.chamber.temperature.toFixed(3)} °C</div>
          <div className="mt-1 text-[11px] text-zinc-500">Settling toward setpoint (simulated rate)</div>
          <div className="mt-2 flex items-center gap-3"><div><div className="text-[9px] uppercase text-zinc-500">Temperature</div><Sparkline values={trend.map(s => s.temperatureC)} label="Temperature" color="#fdba74" /></div><div><div className="text-[9px] uppercase text-zinc-500">Pressure</div><Sparkline values={trend.map(s => s.pressureTorr)} log label="Pressure" color="#7dd3fc" /></div></div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 flex items-center">Artifact Rail <HelpInfo termKey="location_variable" /></div>
          <div className="mt-2 text-lg font-bold text-violet-300">A ↔ B · 0.400 m</div>
          <div className="mt-1 text-[11px] text-zinc-500">Twin sealed platforms · 101.6 mm OD spheres · whole-platform rail swap (planned)</div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl flex flex-col">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-2 text-xs font-bold uppercase text-zinc-300">
            <span className="flex items-center"><Radio className="h-4 w-4 text-sky-400 mr-2" /> VNA S11 Preview</span>
            <button onClick={() => set("ui", { active: "vna" })} className="text-[10px] text-blue-400 hover:underline">Expand →</button>
          </div>
          <div className="h-[180px] flex-1"><S11Plot trace={state.vna.trace} compact /></div>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl flex flex-col">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-2 text-xs font-bold uppercase text-zinc-300">
            <span className="flex items-center"><Activity className="h-4 w-4 text-amber-400 mr-2" /> Oscilloscope Preview</span>
            <button onClick={() => set("ui", { active: "scope" })} className="text-[10px] text-blue-400 hover:underline">Expand →</button>
          </div>
          <div className="h-[180px] flex-1 rounded bg-black"><ScopePlot trace={state.scope.trace} compact /></div>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl flex flex-col">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-2 text-xs font-bold uppercase text-zinc-300">
            <span className="flex items-center"><Wind className="h-4 w-4 text-emerald-400 mr-2" /> Mini Chamber View</span>
            <button onClick={() => set("ui", { active: "chamber" })} className="text-[10px] text-blue-400 hover:underline">Expand →</button>
          </div>
          <div className="h-[180px] flex-1"><ChamberSVG state={state} mini /></div>
        </div>
      </div>

      <LatestChangesCard onOpenChangelog={onOpenChangelog} />
    </div>
  );
}


function getStageMotionState(state){const p=state.stage;const commanded={x:p.x,y:p.y,z:p.z};const actual={x:p.actualX??p.x,y:p.actualY??p.y,z:p.actualZ??p.z};const err=Math.abs(commanded.x-actual.x)+Math.abs(commanded.y-actual.y)+Math.abs(commanded.z-actual.z);if(p.moving&&!p.settling)return "active";if(p.settling||err>0.025)return "settling";return p.homed?"stable":"maintenance";}
function getChamberLifecycle(state){
  const c=state.chamber,f=state.failures||{};
  if(!state.facility.power)return {id:"offline",visual:"offline",label:"Facility offline",detail:"Energize the facility before operating chamber hardware."};
  if(f.vacuumLeak||c.turbo&&c.pressure>50)return {id:"fault",visual:"fault",label:"Vacuum interlock fault",detail:f.vacuumLeak?"Vacuum leak symptoms detected.":"Turbo operation is prohibited above 50 Torr."};
  if(c.doorOpen)return {id:"door_open",visual:"warning",label:"Door open",detail:"Vacuum routes and pumping are unavailable until the chamber is closed."};
  if(c.vent)return {id:"vented",visual:"standby",label:"Vented",detail:"Chamber is returning toward atmospheric pressure."};
  if(c.turbo&&c.pressure>=1e-3)return {id:"turbo_spinup",visual:"active",label:"Turbo pumpdown",detail:"Turbo stage is reducing pressure toward high vacuum."};
  if(c.roughing&&c.pressure>50)return {id:"roughing",visual:"active",label:"Roughing",detail:"Rough pump is evacuating the chamber toward the turbo crossover point."};
  if((c.roughing||c.turbo)&&c.pressure>=1e-3)return {id:"pumpdown",visual:"active",label:"Pumpdown",detail:"Vacuum system remains active."};
  if(Math.abs(c.temperature-c.targetTemp)>=.03)return {id:"thermal_stabilizing",visual:"settling",label:"Thermal stabilization",detail:`Temperature is ${(c.temperature-c.targetTemp).toFixed(2)} °C from setpoint.`};
  if(c.pressure<1e-3&&c.faraday&&c.isolation)return {id:"stable",visual:"stable",label:"Measurement environment stable",detail:"Deep vacuum, shielding, isolation, and thermal criteria are satisfied."};
  if(!c.faraday||!c.isolation)return {id:"environment_degraded",visual:"warning",label:"Environment degraded",detail:!c.faraday?"Faraday shielding is disabled.":"Vibration isolation is disabled."};
  return {id:"ready",visual:"ready",label:"Chamber ready",detail:"Chamber is powered and available for configuration."};
}
function ChamberLifecyclePanel({state,cv,setCv}){
  const life=getChamberLifecycle(state),t=visualToken(life.visual),c=state.chamber;
  const issues=[c.doorOpen&&"Door open: vacuum disabled",c.turbo&&c.pressure>50&&"Turbo pressure interlock",!c.faraday&&"RF shielding disabled",!c.isolation&&"Isolation disabled",Math.abs(c.temperature-c.targetTemp)>=.03&&"Temperature drifting"].filter(Boolean);
  
  return <div className={`rounded-lg border p-3 ${visualClass(life.visual)}`} data-chamber-lifecycle={life.id}><div className="flex flex-wrap items-center gap-3"><StatusLED status={life.visual}/><div className="min-w-[220px] flex-1"><div className="text-xs font-bold uppercase tracking-wider">{life.label}</div><div className="mt-1 text-[11px] text-zinc-400">{life.detail}</div></div><div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[10px]"><span>P {fmtPressureShown(c.pressure)}</span><span>T {c.temperature.toFixed(2)} °C</span><span>Shield {c.faraday?"ON":"OFF"}</span><span>Isolation {c.isolation?"ON":"OFF"}</span></div></div>{issues.length>0&&<div className="mt-2 flex flex-wrap gap-1">{issues.map(x=><span key={x} className="rounded border border-amber-500/40 bg-amber-950/30 px-2 py-1 text-[9px] text-amber-200">▲ {x}</span>)}</div>}</div>;}
function PumpLifecyclePanel({state}){const p=getPumpLifecycle(state),t=visualToken(p.visual),c=state.chamber;const gauge=clamp((Math.log10(Math.max(c.pressure,1e-6))+6)/8.88,0,1);return <div className={`rounded-lg border p-3 ${visualClass(p.visual)}`} data-pump-phase={p.id}><div className="flex flex-wrap items-center gap-3"><div className="relative h-16 w-16 rounded-full border-4 border-zinc-700 bg-black"><div className="absolute left-1/2 top-1/2 h-6 w-0.5 origin-bottom bg-sky-300" style={{transform:`translate(-50%,-100%) rotate(${-130+gauge*260}deg)`}}/><div className="absolute inset-0 grid place-items-end pb-2 font-mono text-[8px] text-zinc-400">PRESS</div></div><div className="min-w-[190px] flex-1"><div className="flex items-center gap-2"><StatusLED status={p.visual}/><span className="text-xs font-bold uppercase">{p.label}</span></div><div className="mt-1 text-[11px] text-zinc-400">{p.detail}</div><div className="mt-2 font-mono text-[10px] text-sky-200">{fmtPressureShown(c.pressure)} · {c.pressureRate>0?"↑":"↓"} {Math.abs(c.pressureRate||0).toExponential(1)} Torr/s</div></div><div className="grid min-w-[180px] gap-2"><div><div className="flex justify-between text-[9px] text-zinc-400"><span>ROUGHING</span><span>{(c.roughingRpm||0).toFixed(0)}%</span></div><div className="h-2 rounded bg-zinc-900"><div className="h-full rounded bg-slate-400 transition-[width]" style={{width:`${c.roughingRpm||0}%`}}/></div></div><div><div className="flex justify-between text-[9px] text-zinc-400"><span>TURBO</span><span>{(c.turboRpm||0).toFixed(0)}%</span></div><div className="h-2 rounded bg-zinc-900"><div className="h-full rounded bg-cyan-400 transition-[width]" style={{width:`${c.turboRpm||0}%`}}/></div></div></div></div></div>}
function StageMotionPanel({state}){const sm=getStageMotionState(state),t=visualToken(sm),p=state.stage;const ax=p.actualX??p.x,ay=p.actualY??p.y,az=p.actualZ??p.z;return <div className={`rounded-lg border p-3 ${visualClass(sm)}`}><div className="flex items-center justify-between"><div><div className="text-xs font-bold uppercase">XYZ Motion State</div><div className="text-[11px] text-zinc-400">Commanded versus actual position and settling indication.</div></div><StatusLED status={sm}/></div><div className="mt-2 grid grid-cols-2 gap-3 font-mono text-xs"><div>CMD {p.x.toFixed(1)} / {p.y.toFixed(1)} / {p.z.toFixed(1)}</div><div>ACT {ax.toFixed(1)} / {ay.toFixed(1)} / {az.toFixed(1)}</div></div><div className="mt-2 h-2 rounded bg-zinc-900 overflow-hidden"><div className="h-full bg-cyan-400" style={{width:`${Math.min(100,100-(Math.abs(p.x-ax)+Math.abs(p.y-ay)+Math.abs(p.z-az))*10)}%`}}/></div></div>;}
// True only after the dashboard has painted and the browser is idle, so the 2D UI mounts before any 3D/audio bytes are requested.
function useAfterFirstPaint() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const go = () => { if (!cancelled) setReady(true); };
    const w = window as any;
    const raf = requestAnimationFrame(() => {
      if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 50);
    });
    return () => { cancelled = true; cancelAnimationFrame(raf); };
  }, []);
  return ready;
}
function LabEnvironmentSkeleton({ label = "Loading Lab Environment…" }) {
  return <div role="status" aria-live="polite" className="grid h-[320px] w-full animate-pulse place-items-center rounded-lg border border-zinc-800 bg-zinc-900 text-xs text-zinc-400">{label}</div>;
}
function DetachedTwin({ children, origin }: { children: React.ReactNode; origin: string }) {
  const [target, setTarget] = useState<{ win: Window; root: HTMLElement } | null>(null);
  useEffect(() => {
    if (!target) return;
    const closed = () => setTarget(null);
    const syncStyles = () => {
      target.win.document.head.querySelectorAll('[data-twin-style]').forEach(node => node.remove());
      document.querySelectorAll('link[rel="stylesheet"], style').forEach(node => {
        const clone = node.cloneNode(true) as HTMLElement;
        clone.dataset.twinStyle = '';
        target.win.document.head.appendChild(clone);
      });
    };
    const observer = new MutationObserver(syncStyles);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    target.win.addEventListener('beforeunload', closed);
    const timer = window.setInterval(() => { if (target.win.closed) closed(); }, 500);
    return () => { window.clearInterval(timer); observer.disconnect(); target.win.removeEventListener('beforeunload', closed); if (!target.win.closed) target.win.close(); };
  }, [target]);
  const open = () => {
    const win = window.open('', 'sphere-digital-twin', 'popup,width=1200,height=800');
    if (!win) { toast('The browser blocked the detached window. Allow pop-ups and try again.', 'error'); return; }
    win.document.title = 'S.P.H.E.R.E. digital twin';
    document.querySelectorAll('link[rel="stylesheet"], style').forEach(node => {
      const clone = node.cloneNode(true) as HTMLElement; clone.dataset.twinStyle = ''; win.document.head.appendChild(clone);
    });
    const root = win.document.createElement('div');
    win.document.body.appendChild(root);
    setTarget({ win, root });
  };
  return <>
    <button type="button" className="chrome-button" onClick={() => target ? setTarget(null) : open()}>{target ? 'Return twin to workspace' : 'Open twin in separate window'}</button>
    {target ? <>
      <p className="text-xs text-zinc-400" role="status">The live twin is open in a separate window. Closing it returns the view here.</p>
      {createPortal(<div className="lab-root detached-twin">
        <div className="detached-origin">{origin}</div>{children}
        <footer className="detached-caption">Conceptual rendering of a proposed S.P.H.E.R.E. facility. Not a photograph of existing equipment. Instrument appearance is approximate, and equipment selections are provisional. Copper artifact not to scale.</footer>
      </div>, target.root)}
    </> : children}
  </>;
}
function Chamber({ state, dispatch, HelpInfo, section = 'twin', setSection, tourCam, startTour, startTutorial, onNavigate }: any) {
  const scene3dReady = useAfterFirstPaint();
  // Engineering model is the default; the realistic lab is a fun, lifelike view of the same live data.
  const [sceneView, setSceneView] = useState<ChamberViewId>("engineering");
  const [classicEngineering, setClassicEngineering] = useState(false);
  const [vs, setVs] = useState<Record<ChamberViewId, { cam: string; mode: string; cmd: { cam?: string; mode?: string }; n: number }>>({
    engineering: { cam: "overview", mode: "standard", cmd: {}, n: 0 }, schematic: { cam: "overview", mode: "standard", cmd: {}, n: 0 }, lab: { cam: "overview", mode: "cutaway", cmd: {}, n: 0 },
  });
  const [viewNotice, setViewNotice] = useState("");
  const cur = vs[sceneView];
  const chooseCam = (p: CamPreset) => { setVs(v => ({ ...v, [sceneView]: { ...v[sceneView], cam: p.id, cmd: { cam: sceneView === "lab" ? p.id : p.eng }, n: v[sceneView].n + 1 } })); setViewNotice(`Camera → ${p.label}: ${p.desc}.`); };
  const chooseMode = (m: ViewMode) => { setVs(v => ({ ...v, [sceneView]: { ...v[sceneView], mode: m.id, cmd: { mode: sceneView === "lab" ? m.id : m.id === "blueprint" && !classicEngineering ? "blueprint" : m.eng }, n: v[sceneView].n + 1 } })); setViewNotice(`Viewing mode → ${m.label}: ${m.desc}.`); };
  const switchView = (view: ChamberViewId) => {
    setSceneView(view); setViewNotice("");
    // each view remembers its own camera and mode; coming back re-applies both
    setVs(v => { const c = v[view], p = CAM_PRESETS.find(x => x.id === c.cam), m = VIEW_MODES.find(x => x.id === c.mode); return { ...v, [view]: { ...c, cmd: { cam: view === "lab" ? c.cam : p?.eng, mode: view === "lab" ? c.mode : c.mode === "blueprint" && !classicEngineering ? "blueprint" : m?.eng }, n: c.n + 1 } }; });
  };
  const resetEngineering = () => setVs(v => ({ ...v, engineering: { cam: "overview", mode: "standard", cmd: {}, n: v.engineering.n } }));
  const command = { ...cur.cmd, n: cur.n };
  useEffect(() => {
    const view = section === 'realistic' ? 'lab' : section === 'schematic' ? 'schematic' : 'engineering';
    if (view !== sceneView) switchView(view as ChamberViewId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);
  useEffect(() => {
    if (!tourCam?.n) return;
    const preset = CAM_PRESETS.find(x => x.id === tourCam.cam);
    if (preset) chooseCam(preset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourCam?.n]);
  useEffect(() => { installLabSelectionSync(); }, []);
  const labStateRef = useRef(state); labStateRef.current = state;
  const set = (domain, patch) => dispatch({ type: "PATCH", domain, patch });

  const handleDoorClick = () => {
    if (state.chamber.pressure < 760 && !state.chamber.doorOpen) {
      set("ui", {
        confirmModal: {
          title: "Open Chamber Door Under Vacuum?",
          desc: "The chamber is not fully vented to atmospheric pressure (760 Torr). Opening the door will cause a vacuum seal blowout.",
          onConfirm: () => { set("chamber", { doorOpen: true }); set("ui", { confirmModal: null }); }
        }
      });
    } else {
      set("chamber", { doorOpen: !state.chamber.doorOpen });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center">Simulated Twin Chambers (3D) <HelpInfo termKey="chamber" /></h1>
        <p className="mt-1 text-sm text-zinc-400">Planned twin identical enclosed double-Faraday vacuum platforms with servo positioning and synchronized measurements. Synthetic simulator, pre-results; no physical facility is represented. Pick a section — only that workspace loads.</p>
      </div>

      <div className="rounded-lg border border-amber-700/50 bg-amber-950/20 p-3 text-xs text-amber-100">
        Twin-platform baseline (planned): extremely high vacuum, thermal stability, double Faraday layers, seismic damping. Simulated only; no physical facility state is represented.
      </div>

      <div className="chamber-sections" role="tablist" aria-label="Chamber sections" data-chamber-sections>
        {([['twin','Twin workstation'],['realistic','Realistic lab'],['schematic','Schematic'],['controls','Controls & status'],['calculator','Calculator & analysis'],['tours','Tours']] as [ChamberSection,string][]).map(([id,label]) =>
          <button key={id} type="button" role="tab" aria-selected={section === id} data-chamber-section={id} onClick={() => setSection?.(id)}>{label}</button>)}
      </div>

      {section === 'tours' && (
        <div className="space-y-3" data-chamber-tours>
          <p className="text-sm text-zinc-300">Automatic guided tours with audio explanations and captions. Plain-English versions assume no science background; the scientific version goes start to finish with the full method. Fun, honest, and synthetic throughout.</p>
          <div className="tour-launch-grid">
            <button type="button" className="tour-launch-card" data-start-tutorial onClick={() => startTutorial?.()}><strong>Guided macro tutorial (recommended)</strong><span>12 chapters · Talia narration in plain English with scientific-detail toggle · segmented timeline scrub, captions/transcript, macro drives the simulated lab, snapshot restored on exit</span></button>
            {TOURS.map(t => <button key={t.id} type="button" className="tour-launch-card" data-start-tour={t.id} onClick={() => startTour?.(t.id)}><strong>{t.label}</strong><span>{t.duration} · {t.steps.length} steps · automatic walkthrough, pause/skip/exit any time</span></button>)}
          </div>
        </div>
      )}

      {section === 'calculator' && (
        <Suspense fallback={<Phase2Fallback />}>
          <MeasurementReadiness state={state} validation={getMeasurementValidation(state)}
            onGo={(page, sec) => { if (sec) setSection?.(sec); onNavigate?.(page); }}
            onStartTutorial={() => startTutorial?.()} />
          <Phase2SectionTools section="calculator" /><Phase2EngineeringTwin />
        </Suspense>
      )}

      {(section === 'twin' || section === 'realistic' || section === 'schematic') && (
      <div className="grid gap-4 chamber-workstation">
        <div className="min-w-0 rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl">
          <div className="text-xs font-bold uppercase text-zinc-300 border-b border-zinc-800 pb-2 mb-3 flex items-center justify-between">
            <span className="flex items-center">Conceptual Thermal Enclosure (Legacy View) <HelpInfo termKey="chamber" /></span>
            <StatusLED status={getChamberLifecycle(state).visual} />
          </div>

          <div className="mb-2 flex flex-wrap items-center gap-2" role="group" aria-label="Chamber view">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">View</span>
            {([["engineering", "Engineering model", ""], ["schematic", "Engineering schematic", ""], ["lab", "Realistic lab", "FUN"]] as [ChamberViewId, string, string][]).map(([k, l, tag]) => <button key={k} type="button" aria-label={l} aria-pressed={sceneView === k} onClick={() => { switchView(k); setSection?.(k === 'lab' ? 'realistic' : k === 'schematic' ? 'schematic' : 'twin'); }} className={`rounded border px-3 py-1.5 text-xs font-semibold ${sceneView === k ? "border-sky-500 bg-sky-950/40 text-sky-100" : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"}`}>{l}{tag && <span className="cv-fun" aria-hidden="true">{tag}</span>}</button>)}
          </div>
          <p className="cv-view-note" data-view-note>
            {sceneView === "engineering" && <><b>Engineering model</b> (default): the working 3D model of the lab. Click any part to inspect it, hide or isolate assemblies, and follow the measurement chain. Drawn live from the simulator; sizes are plausible approximations.</>}
            {sceneView === "schematic" && <><b>Engineering schematic</b>: flat drawings of the same lab — pipe-and-instrument diagram, dimensioned cutaway and signal path — with a parts list.</>}
            {sceneView === "lab" && <><b>Realistic lab</b> — made for fun and entertainment. It is a lifelike room with Dr. Wire working in it, and it is driven by the same live simulation data as the other views (so what you switch on really happens), but stage motion is exaggerated ×3 and proportions are artistic. Use the Engineering model for precise inspection.</>}
          </p>
          <ChamberViewControls view={sceneView} cam={cur.cam} mode={cur.mode} onCam={chooseCam} onMode={chooseMode} notice={viewNotice} HelpInfo={HelpInfo} />
          {sceneView === "engineering" && <button className="chrome-button" type="button" onClick={() => { setClassicEngineering(v => !v); resetEngineering(); }}>{classicEngineering ? "Use WebGL model" : "Use classic SVG model"}</button>}
          <DetachedTwin origin={state.protocol?.dataOrigin || "SYNTHETIC"}>
          {sceneView === "lab" && (!scene3dReady ? <LabEnvironmentSkeleton /> : (
            <Suspense fallback={<LabEnvironmentSkeleton />}>
              <LabScene3D stateRef={labStateRef} origin={state.protocol?.dataOrigin || "SYNTHETIC"} dispatch={dispatch} helpersRef={labHelpersRef} reduced={FX.reduced || FX.hide} command={command} onHelp={(k) => dispatch({ type: "PATCH", domain: "ui", patch: { helpModal: resolveHelp(k) } })} />
            </Suspense>
          ))}
          {sceneView === "schematic" && (
            <Suspense fallback={<div className="grid h-[320px] place-items-center rounded-lg border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">Loading the engineering schematic…</div>}>
              <Schematic state={state} dispatch={dispatch} reduced={FX.reduced || FX.hide} onHelp={(k) => dispatch({ type: "PATCH", domain: "ui", patch: { helpModal: resolveHelp(k) } })} onShowInLab={() => { switchView("lab"); setSection?.('realistic'); }} />
            </Suspense>
          )}
          {sceneView === "engineering" && (
          <div className={`relative chamber-phase4 ${cur.mode === "blueprint" ? "cv-blueprint" : ""}`} data-camera={cur.cam} data-view-mode={cur.mode}>
            {classicEngineering ? <DigitalTwin state={state} dispatch={dispatch} command={command} hideToolbars onReset={resetEngineering} /> :
              <Suspense fallback={<LabEnvironmentSkeleton label="Loading engineering model…" />}><EngineeringTwin3D parts={twinParts(state)} records={state.experiment.records} command={command} dispatch={dispatch} onReset={resetEngineering} /></Suspense>}
          </div>
          )}
          </DetachedTwin>

          <div className="mt-3 flex gap-2 items-center justify-between">
            <div className="flex gap-2">
              <button onClick={handleDoorClick} className={`rounded border px-3 py-1.5 text-xs ${state.chamber.doorOpen ? "border-rose-600 text-rose-300" : "border-zinc-700 bg-zinc-900 text-zinc-200"}`}>
                {state.chamber.doorOpen ? "Close Door" : "Open Door"}
              </button>
            </div>
          </div>
        </div>

      </div>
      )}

      {section === 'controls' && (
        <div className="space-y-4" data-chamber-controls>
          <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl space-y-3">
            <div className="text-xs font-bold uppercase text-zinc-300 border-b border-zinc-800 pb-2 flex items-center justify-between">
              <span>Thermal Enclosure Training Model</span> <HelpInfo termKey="thermostat" />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>Active Thermostat <HelpInfo termKey="thermostat" /></span>
              <input type="checkbox" aria-label="Thermostat" checked={state.chamber.thermostat} onChange={v => set("chamber", { thermostat: v.target.checked })} />
            </div>
            <GuardedNumber label="Target setpoint" unit="°C" value={state.chamber.targetTemp} min={-10} max={60} step={0.1} disabled={!state.chamber.thermostat} onCommit={v => set("chamber", { targetTemp: v })} />
            <div className="text-xs">Current Temp: <span className="font-mono text-orange-300">{state.chamber.temperature.toFixed(3)} °C</span></div>
            <div className="text-xs">LOC-1A vacuum target assumption: <span className="font-mono text-sky-300">1e-7 mbar class · planned/simulated</span></div>
            <p className="rounded border border-zinc-800 bg-black/20 p-2 text-[10px] text-zinc-500">Vacuum controls are deferred in the LOC-1 protocol. The panel below operates only the separate legacy training simulation, which validation still checks (pressure, Faraday, isolation, stage).</p>
          </div>
          <ChamberControls state={state} dispatch={dispatch} />
          <PumpLifecyclePanel state={state} />
          <StageMotionPanel state={state} />
        </div>
      )}
    </div>
  );
}

function SpatialField({ state, dispatch, HelpInfo }) {
  const records = state.experiment.records;
  const setView = patch => dispatch({ type: "PATCH", domain: "spatial", patch });
  const view = state.spatialView;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center">Spatial Field Analysis <HelpInfo termKey="spatial_field" /></h1>
          <p className="mt-1 text-sm text-zinc-400">Volumetric field visualization mapping measured resonance shifts across X, Y, and Z coordinates.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-400">Metric:</span>
          <select aria-label="Metric" value={view.metric} onChange={e => setView({ metric: e.target.value })} className="bg-zinc-900 border border-zinc-700 rounded p-1.5 text-xs text-sky-300">
            <option value="frequencyShift">Resonance Shift (Δf)</option>
            <option value="resonance">Absolute Frequency (f₀)</option>
            <option value="q">Q Factor</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl flex flex-col">
          <div className="flex justify-between items-center text-xs font-bold uppercase text-zinc-300 border-b border-zinc-800 pb-2 mb-3">
            <span className="flex items-center"><Orbit className="h-4 w-4 text-sky-400 mr-2" /> Volumetric Point Cloud ({records.length} Points Recorded)</span>
            <span className="text-[10px] text-zinc-500 font-mono">X:[-35,35] Y:[-35,35] Z:[-35,35]</span>
          </div>

          <SpatialMaps records={records} view={view} state={state} />
        </div>

        <div className="space-y-4">
          <FieldAnalysis records={records} blind={!!state.model.hiddenTruth} dispatch={dispatch} canMove={!!state.facility.power} />
          <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl space-y-3">
            <div className="text-xs font-bold uppercase text-zinc-300 border-b border-zinc-800 pb-2 flex items-center">
              <span>Interpolation & Layers</span> <HelpInfo termKey="interpolation" />
            </div>

            <label className="block text-xs text-zinc-400">Interpolation Mode <HelpInfo termKey="interpolation" />
              <select value={view.interpolation} onChange={e => setView({ interpolation: e.target.value })} className="mt-1 w-full bg-zinc-900 border border-zinc-700 rounded p-1.5 text-xs text-zinc-200">
                <option value="none">No Interpolation (Measured Only)</option>
                <option value="idw">Inverse Distance Weighting (IDW)</option>
                <option value="rbf">Radial Basis Function (RBF)</option>
              </select>
            </label>

            <label className="block text-xs text-zinc-400">Color Palette
              <select value={view.colorScale} onChange={e => setView({ colorScale: e.target.value })} className="mt-1 w-full bg-zinc-900 border border-zinc-700 rounded p-1.5 text-xs text-zinc-200">
                <option value="diverging">Diverging (Blue - Neutral - Red)</option>
                <option value="sequential">Sequential (Violet - Cyan - Yellow)</option>
                <option value="viridis">Viridis (colour-vision safe)</option>
                <option value="cividis">Cividis (colour-vision safe, blue-yellow)</option>
              </select>
            </label>

            <div className="pt-2 border-t border-zinc-900 text-xs space-y-1">
              <div className="flex justify-between text-zinc-400"><span>Total Points:</span><span className="font-mono text-zinc-200">{records.length}</span></div>
              <div className="flex justify-between text-zinc-400"><span>Valid Points:</span><span className="font-mono text-emerald-400">{records.filter(r => r.valid).length}</span></div>
              <div className="flex justify-between text-zinc-400"><span>Coverage:</span><span className="font-mono text-sky-300">{(spatialCoverage(records) * 100).toFixed(0)}%</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LDVScopePanel({state}){return <div className="rounded-lg border border-zinc-700 p-3"><div className="grid md:grid-cols-2 gap-3"><div><div className="text-xs font-bold uppercase">LDV Optical Path</div><div className="mt-2 h-2 rounded bg-zinc-900"><div className="h-full bg-yellow-400" style={{width:`${state.ldv.power&&state.ldv.shutter?(state.ldv.opticalQuality||0):0}%`}}/></div><div className="mt-1 text-[11px]">Optical Quality: {state.ldv.power&&state.ldv.shutter?(state.ldv.opticalQuality||0).toFixed(0):0}%{state.ldv.power&&!state.ldv.shutter?" (shutter closed)":!state.ldv.power?" (LDV off)":""} · Return {(100*(state.ldv.laserReturn||0)).toFixed(0)}%</div><div className="mt-2 relative h-8 bg-black rounded overflow-hidden"><div className="absolute left-0 top-1/2 h-0.5 w-full bg-yellow-700"/><div className="absolute top-1/2 h-1 w-1 rounded-full bg-yellow-300" style={{left:`${(state.ldv.scanPhase||0)*100}%`}}/></div></div><div><div className="text-xs font-bold uppercase">Oscilloscope</div><div className="mt-1 text-[11px]">Trigger: {state.scope.triggerState} · {state.scope.acqCount||0} captures</div><div className="mt-2 h-2 rounded bg-zinc-900"><div className="h-full bg-cyan-400" style={{width:`${state.scope.power?100*(state.scope.bootProgress||0):0}%`}}/></div></div></div></div>}
function ScanAutomationPanel({state,dispatch}){
  const e=state.experiment,pts=e.records||[],plan=e.scanPath?.length?e.scanPath:createSerpentineScanPlan();
  const qualityByPoint=e.qualityResults||{},rescan=e.rescanCounts||{};
  const recordByCoordinate=new Map<string, { valid: boolean }>([...pts].reverse().map(r=>[`${r.x}|${r.y}|${r.z}`,r]));
  const colors={command:"bg-sky-400",moving:"bg-indigo-400",acquiring:"bg-fuchsia-400",quality_check:"bg-amber-400",rescan_prepare:"bg-violet-400",complete:"bg-emerald-400",fault:"bg-rose-400",idle:"bg-zinc-600"};
  const summary=buildQualitySummary(e);
  return <div className="rounded-lg border border-emerald-700/50 p-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="text-xs font-bold uppercase">Stage → VNA Automated Scan</div><div className="text-[10px] text-zinc-400">{e.scanMessage||"Ready"} · {e.scanStep||"idle"}</div></div><div className="flex gap-1">{!e.scanActive&&<button onClick={()=>dispatch({type:"START_SCAN"})} className="rounded border border-emerald-500 px-2 py-1 text-[10px] text-emerald-200">Start 5×5 Scan</button>}{e.scanActive&&!e.scanPaused&&<button onClick={()=>dispatch({type:"PAUSE_SCAN"})} className="rounded border border-amber-500 px-2 py-1 text-[10px] text-amber-200">Pause</button>}{e.scanActive&&e.scanPaused&&<button onClick={()=>dispatch({type:"RESUME_SCAN"})} className="rounded border border-cyan-500 px-2 py-1 text-[10px] text-cyan-200">Resume</button>}{e.scanActive&&<button onClick={()=>dispatch({type:"ABORT_SCAN"})} className="rounded border border-rose-500 px-2 py-1 text-[10px] text-rose-200">Abort</button>}</div></div>
    <div className="mt-2 grid grid-cols-4 gap-2 text-[9px]"><span className="text-emerald-300">Accepted {summary.accepted}</span><span className="text-amber-300">Suspect {summary.suspect}</span><span className="text-rose-300">Failed {summary.failed}</span><label className="flex items-center gap-1"><input type="checkbox" checked={e.adaptiveRescan!==false} onChange={x=>dispatch({type:"SET_SCAN_STEP",patch:{adaptiveRescan:x.target.checked}})}/> Adaptive rescan</label></div>
    <div className="mt-1 text-[9px] text-zinc-400">{e.adaptiveMessage} · Acceptance {summary.acceptanceRate}%</div>
    <div className="mt-2 h-2 rounded bg-zinc-900"><div className="h-full bg-emerald-400 transition-[width]" style={{width:`${100*(e.scanProgress||0)}%`}}/></div>
    <div className="mt-3 grid grid-cols-5 gap-1">{plan.map((q,i)=>{const current=e.currentScanIndex===i&&e.scanActive,done=i<e.currentScanIndex||(!e.scanActive&&e.scanProgress===1),record=recordByCoordinate.get(`${q.x}|${q.y}|${q.z}`),quality=qualityByPoint[String(i)],retry=rescan[String(i)]||0;const cell=quality?(quality.status==="accepted"?"bg-emerald-400 border-emerald-200":quality.status==="suspect"?"bg-amber-400 border-amber-200":"bg-rose-500 border-rose-200"):record?(record.valid?"bg-emerald-400 border-emerald-200":"bg-amber-400 border-amber-200"):done?"bg-cyan-700 border-cyan-400":"bg-zinc-800 border-zinc-700";return <div key={i} title={`#${i+1} X${q.x} Y${q.y} Z${q.z} · ${quality?.status||"planned"} · retries ${retry}`} className={`aspect-square rounded border ${cell} ${current?`ring-2 ring-cyan-200 ${colors[e.scanStep]||""}`:""}`}/>})}</div>
    <div className="mt-2 flex justify-between text-[10px]"><span>Point {Math.min(plan.length,(e.currentScanIndex||0)+1)} of {plan.length}</span><span>Stage {getStageMotionState(state)} · VNA {state.vna.acquisitionPhase||"idle"}</span></div>
    <div className="mt-3 flex flex-wrap gap-2"><button onClick={()=>exportQualityJson(e)} disabled={!summary.total} className="rounded border border-cyan-500 px-2 py-1 text-[10px] text-cyan-200 disabled:opacity-40">Export Quality JSON</button><button onClick={()=>exportQualityCsv(e)} disabled={!summary.total} className="rounded border border-emerald-500 px-2 py-1 text-[10px] text-emerald-200 disabled:opacity-40">Export Quality CSV</button></div>
  </div>;
}

const Vna = memo(function Vna({ sweep, HelpInfo }: { sweep: () => void; HelpInfo: any }) {
  const vna = useInstrumentStore(useShallow(s => ({ power: s.vna.power, rf: s.vna.rf, sweeping: s.vna.sweeping, calibrated: s.vna.calibrated, calibrationType: s.vna.calibrationType, acquisitionPhase: s.vna.acquisitionPhase, sweepProgress: s.vna.sweepProgress, sweepMode: s.vna.sweepMode, triggerMode: s.vna.triggerMode, traceMath: s.vna.traceMath, center: s.vna.center, span: s.vna.span, ifbw: s.vna.ifbw, points: s.vna.points, sourcePowerDbm: s.vna.sourcePowerDbm, averagingEnabled: s.vna.averagingEnabled, averagingCount: s.vna.averagingCount, trace: s.vna.trace, resonanceHold: s.vna.resonanceHold, recordPacket: s.vna.recordPacket, spatialCommitPulse: s.vna.spatialCommitPulse, lastMetrics: s.vna.lastMetrics, fitVisible: s.vna.fitVisible })));
  const facilityPower = useEnvironmentStore(s => s.facility.power);
  const status = useLab(s => instStatus(s, "vna"));
  const set = (domain, patch) => dispatch({ type: "PATCH", domain, patch });
  const trace = vna.trace;
  const traceFit = useMemo(() => fitTrace(trace), [trace]);
  const plotRef = useRef<HTMLDivElement>(null);
  const [prog, setProg] = useState(null);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const startSweep = () => {
    if (!vna.power || !vna.rf || vna.sweeping) { sweep(); return; }
    sweep();
    if (FX.reduced) { setProg(null); return; }
    const t0 = performance.now(), duration = 1650;
    const step = n => {
      const raw = Math.min(1, (n - t0) / duration);
      const q = raw > .68 && raw < .78 ? .72 : raw < .68 ? raw / .68 * .72 : .72 + (raw - .78) / .22 * .28;
      const p = clamp(q,0,1); setProg(raw >= 1 ? null : p);
      dispatch({ type: "PATCH", domain: "vna", patch: { sweepProgress: p } });
      if (raw < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };

  const acqState = vna.sweeping ? "active" : vna.acquisitionPhase === "complete" ? "stable" : vna.power && vna.rf ? "ready" : "standby";
  return (
    <div className="space-y-4">
      <div className={`rounded-lg border p-3 ${visualClass(acqState)}`}><div className="flex flex-wrap items-center gap-3"><StatusLED status={acqState}/><div className="flex-1"><div className="text-xs font-bold uppercase">VNA Acquisition · {(vna.acquisitionPhase || "idle").replaceAll("_"," ")}</div><div className="mt-1 h-1.5 overflow-hidden rounded bg-black/60"><div className="h-full bg-cyan-300 transition-[width]" style={{width:`${Math.round((vna.sweepProgress||0)*100)}%`}}/></div></div>{vna.lastMetrics && <div className="grid grid-cols-4 gap-2 font-mono text-[9px]"><span>f₀ {vna.lastMetrics.f0.toFixed(2)}{vna.lastMetrics.fitOk === false ? "" : ` ± ${Number(vna.lastMetrics.uncertaintyHz).toFixed(2)}`} Hz</span><span>MIN {vna.lastMetrics.minS11.toFixed(2)} dB</span><span>Q {vna.lastMetrics.fitOk === false ? "–" : Math.round(vna.lastMetrics.q)}</span><span>{vna.lastMetrics.quality}</span></div>}</div></div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center">Exploratory Electromagnetic Diagnostic (VNA) <HelpInfo termKey="vna" /></h1>
          <p className="mt-1 text-sm text-zinc-400">Synthetic S11 diagnostic model for exploration only; it is not a confirmatory channel or a physical instrument.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={startSweep} disabled={!vna.power} className="rounded border border-sky-500 bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-40">{vna.sweeping ? "Acquiring…" : "Trigger Sweep"}</button>
          <button onClick={() => dispatch({ type: "CAPTURE_REFERENCE" })} disabled={!trace.length} className="rounded border border-zinc-600 bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700">Capture Ref</button>
          <button onClick={() => set("ui", { calModalOpen: true })} disabled={!vna.power} className="rounded border border-zinc-600 bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700">Calibrate Wizard</button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.55fr_.8fr]">
        <div data-status={status} className="relative rounded-xl border-4 border-zinc-700 bg-gradient-to-b from-zinc-800 to-zinc-950 p-4 shadow-2xl">
          <div className="flex flex-wrap justify-between items-center gap-2 mb-3 border-b border-zinc-700 pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-3 h-3 shrink-0 rounded-full bg-emerald-500 shadow-[0_0_8px_2px_rgba(16,185,129,0.7)]" />
              <span className="font-bold text-xs tracking-wider text-zinc-200 flex items-center">EXPLORATORY ELECTROMAGNETIC DIAGNOSTIC · VNA MODEL <HelpInfo termKey="vna" /></span>
            </div>
            <span className="flex flex-wrap items-center gap-2"><span className="text-[10px] font-mono text-zinc-400">9 kHz - 4.5 GHz</span><span className="shrink-0"><StatusLED status={status} /></span></span>
          </div>

          <div className="rounded border-2 border-zinc-600 bg-black p-3 shadow-inner">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-2 mb-2 text-xs font-bold uppercase text-zinc-300">
              <span className="flex items-center text-sky-400"><Radio className="h-4 w-4 mr-2" /> S11 Log Magnitude (CH1) <HelpInfo termKey="s11" /></span>
              <span className="flex items-center gap-2"><SaveImageButton targetRef={plotRef} title="S11 trace" /><span className={`text-[10px] ${vna.calibrated ? "text-emerald-400" : "text-amber-400"}`}>{vna.calibrated ? `CAL VALID (${vna.calibrationType})` : "UNCAL"}</span></span>
            </div>
            <div ref={plotRef} className="relative h-[320px] overflow-hidden">{!trace.length && <div className="absolute inset-0 z-10 grid place-items-center p-4"><EmptyState title={!vna.power ? "The VNA is off" : !vna.rf ? "RF output is off" : "Waiting for the first sweep"} icon="〜">{!vna.power ? "Switch the VNA power on, then enable RF output, to see the S11 trace and the resonance dip." : !vna.rf ? "Enable RF output so the analyzer can drive the sphere and draw a trace." : "The trace appears as soon as the analyzer completes a sweep."}</EmptyState></div>}<S11Plot trace={trace} progress={prog} />{prog != null && <AnimatedScanCursor p={prog} />}{vna.resonanceHold && <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded border border-amber-400/50 bg-amber-950/85 px-2 py-1 font-mono text-[9px] text-amber-200">RESONANCE HOLD</div>}{vna.fitVisible && traceFit.fit.ok && <div className="absolute right-3 top-2 z-10"><TelemetryReadout label="Fit f₀" value={traceFit.fit.f0Hz.toFixed(2)} unit="Hz" sub={`± ${traceFit.fit.sigmaF0Hz.toFixed(2)} Hz · Q ${Math.round(traceFit.fit.q)}`} /></div>}{vna.recordPacket && <div className="absolute bottom-3 right-3 rounded border border-blue-400/50 bg-blue-950/90 px-3 py-2 text-[10px] text-blue-200 animate-pulse">DATA PACKET → RUN RECORD</div>}{vna.spatialCommitPulse && <div className="absolute bottom-3 left-3 rounded-full border-2 border-cyan-300 bg-cyan-400/20 px-3 py-1 text-[9px] text-cyan-100">SPATIAL POINT COMMITTED</div>}</div>
          </div>

          <div className="mt-4 flex justify-between items-center pt-3 border-t border-zinc-700">
            <div className="flex gap-4">
              <div className="flex flex-col items-center">
                <div className="w-7 h-7 rounded-full bg-zinc-800 border-2 border-zinc-500 shadow flex items-center justify-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-black border border-zinc-400" />
                </div>
                <span className="text-[9px] text-zinc-400 mt-1 font-mono">PORT 1 (SRC)</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-7 h-7 rounded-full bg-zinc-800 border-2 border-zinc-500 shadow flex items-center justify-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-black border border-zinc-400" />
                </div>
                <span className="text-[9px] text-zinc-400 mt-1 font-mono">PORT 2 (RCV)</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => set("vna", { power: !vna.power })} className={`px-4 py-1.5 rounded text-xs font-bold border ${vna.power ? "bg-emerald-600 border-emerald-400 text-white" : "bg-zinc-800 border-zinc-600 text-zinc-400"}`}>
                Power {vna.power ? "ON" : "OFF"}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl space-y-2">
            <div className="text-xs font-bold uppercase text-zinc-300 border-b border-zinc-800 pb-2 mb-2 flex items-center justify-between">
              <span>VNA Stimulus & Sweep Controls</span> <HelpInfo termKey="span" />
            </div>
            <div className="flex items-center justify-between text-xs py-1"><span>VNA Power</span><input type="checkbox" aria-label="VNA power" checked={vna.power} disabled={!facilityPower} onChange={v => set("vna", { power: v.target.checked, rf: v.target.checked ? vna.rf : false })} /></div>
            <div className="flex items-center justify-between text-xs py-1"><span>RF Output</span><input type="checkbox" aria-label="RF output" checked={vna.rf} disabled={!vna.power} onChange={v => set("vna", { rf: v.target.checked })} /></div>

            <label className="block text-xs text-zinc-400">Sweep Mode
              <select value={vna.sweepMode} onChange={e => set("vna", { sweepMode: e.target.value })} className="mt-1 w-full rounded border border-zinc-700 bg-black p-1.5 text-xs text-zinc-200">
                <option value="continuous">Linear Frequency Sweep</option>
                <option value="log">Logarithmic Frequency Sweep</option>
              </select>
            </label>

            <label className="block text-xs text-zinc-400">Trigger Mode
              <select value={vna.triggerMode} onChange={e => set("vna", { triggerMode: e.target.value })} className="mt-1 w-full rounded border border-zinc-700 bg-black p-1.5 text-xs text-zinc-200">
                <option value="internal">Internal Trigger</option>
                <option value="external">External TTL Trigger</option>
                <option value="manual">Manual Trigger</option>
              </select>
            </label>

            <label className="block text-xs text-zinc-400">Trace Math
              <select value={vna.traceMath} onChange={e => set("vna", { traceMath: e.target.value })} className="mt-1 w-full rounded border border-zinc-700 bg-black p-1.5 text-xs text-zinc-200">
                <option value="live">Live Trace</option>
                <option value="ref">Reference Trace</option>
                <option value="diff">Live Minus Reference (Live - Ref)</option>
                <option value="ratio">Live / Reference Ratio</option>
              </select>
            </label>

            <GuardedNumber label="Center" unit="Hz" value={vna.center} min={1000} max={1000000} step={100} onCommit={v => set("vna", { center: v })} />
            <GuardedNumber label="Span" unit="Hz" value={vna.span} min={10} max={200000} step={100} onCommit={v => set("vna", { span: v })} />
            <GuardedNumber label="IF bandwidth" unit="Hz" value={vna.ifbw} min={1} max={100000} step={10} onCommit={v => set("vna", { ifbw: v })} />
            <label className="block text-xs text-zinc-400">Sweep points <HelpInfo termKey="sweep_points" />
              <select aria-label="Sweep points" value={vna.points} onChange={e => set("vna", { points: Number(e.target.value) })} className="mt-1 w-full rounded border border-zinc-700 bg-black p-1.5 text-xs text-zinc-200">
                {[101, 201, 401, 801, 1001].map(n => <option key={n} value={n}>{n} points</option>)}
              </select>
            </label>
            <label className="phase1-field"><span>Source power <em>{vna.sourcePowerDbm} dBm (simulated SNR)</em></span>
              <input type="range" min={-30} max={10} step={1} value={vna.sourcePowerDbm} aria-label="Source power dBm" onChange={e => set("vna", { sourcePowerDbm: clampFinite(e.target.value, -30, 10, -10) })} />
            </label>
            <div className="flex items-center justify-between text-xs py-1"><span>Trace averaging <HelpInfo termKey="averaging" /></span><input type="checkbox" aria-label="Trace averaging" checked={!!vna.averagingEnabled} onChange={v => set("vna", { averagingEnabled: v.target.checked })} /></div>
            <label className="block text-xs text-zinc-400">Averaging count
              <select aria-label="Averaging count" value={vna.averagingCount} disabled={!vna.averagingEnabled} onChange={e => set("vna", { averagingCount: Number(e.target.value) })} className="mt-1 w-full rounded border border-zinc-700 bg-black p-1.5 text-xs text-zinc-200 disabled:opacity-40">
                {[2, 4, 8, 16, 32, 64].map(n => <option key={n} value={n}>{n} sweeps (noise ÷{Math.sqrt(n).toFixed(1)})</option>)}
              </select>
            </label>
            {vna.triggerMode === "external" && (
              <div className="phase1-row">
                <button type="button" disabled={!vna.power || !vna.rf || vna.sweeping} title={!vna.power || !vna.rf ? "Power the VNA and enable RF output first" : "Fire one simulated external TTL trigger edge"} onClick={startSweep}>Fire TTL trigger</button>
                <span className="phase1-note">External TTL: continuous sweep is paused; each fire runs one sweep.</span>
              </div>)}
            <p className="phase1-note">Resolution {(vna.span / Math.max(1, vna.points - 1)).toFixed(2)} Hz/pt · simulated sweep runs accelerated (~1.7 s wall time; not the physical IFBW sweep time) · averaging {vna.averagingEnabled ? `on ×${vna.averagingCount}` : "off"} · source {vna.sourcePowerDbm} dBm. Frequency edits commit on blur/Enter and only then invalidate calibration.</p>
            <div className="phase1-row">
              <button type="button" onClick={() => set("vna", { center: BASE_FREQUENCY, span: 500, ifbw: 100, points: 401, sourcePowerDbm: -10, averagingEnabled: false, averagingCount: 4, triggerMode: "internal", sweepMode: "continuous", traceMath: "live" })}>Reset VNA defaults</button>
            </div>
            <PresetBar id="vna" label="VNA"
              capture={() => ({ center: vna.center, span: vna.span, ifbw: vna.ifbw, points: vna.points, sourcePowerDbm: vna.sourcePowerDbm, averagingEnabled: vna.averagingEnabled, averagingCount: vna.averagingCount, sweepMode: vna.sweepMode, triggerMode: vna.triggerMode, traceMath: vna.traceMath })}
              apply={p => set("vna", p)} />
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl space-y-2">
            <div className="text-xs font-bold uppercase text-zinc-300 border-b border-zinc-800 pb-2 mb-2 flex items-center justify-between">
              <span>Lorentzian Fit Analysis</span> <HelpInfo termKey="vna" />
            </div>
            {!trace.length ? <p className="text-xs text-zinc-500">Enable the VNA and capture a trace.</p> : traceFit.fit.ok ? (
              <>
                <FitRow label="Fitted f₀" value={`${fmtNum(traceFit.fit.f0Hz, 3)} ± ${traceFit.fit.sigmaF0Hz.toFixed(3)} Hz`} />
                <FitRow label="Q factor" value={`${Math.round(traceFit.fit.q).toLocaleString()} ± ${Math.round(traceFit.fit.sigmaQ).toLocaleString()}`} />
                <FitRow label="Linewidth (FWHM)" value={`${traceFit.fit.fwhmHz.toFixed(2)} Hz`} />
                <FitRow label="Dip bottom" value={`${traceFit.fit.minDb.toFixed(2)} dB (baseline ${traceFit.fit.baselineDb.toFixed(2)} dB)`} />
                <FitRow label="Residual RMS" value={`${traceFit.fit.rmsResidualDb.toFixed(3)} dB · R² ${traceFit.fit.r2.toFixed(4)}`} />
                <p className="pt-1 text-[10px] leading-snug text-zinc-500">± is one standard deviation from the fit of {traceFit.fit.points} points. It covers random noise only, not clock, calibration or stage-position errors.{traceFit.displayDiffers ? " The screen shows trace math; the fit uses the measured trace." : ""}</p>
              </>
            ) : <p className="text-xs text-amber-300" role="status">Fit failed: {failureMessage(traceFit.fit)}</p>}
          </div>
        </div>
      </div>
    </div>
  );
});

function FitRow({ label, value }) {
  return (
    <div className="flex justify-between border-b border-zinc-900 py-2 text-xs">
      <span className="text-zinc-500">{label}</span>
      <span className="font-mono text-zinc-200">{value}</span>
    </div>
  );
}

function Ldv({ state, dispatch, HelpInfo }) {
  const f0 = trueFrequency(state);
  const freqAt = (x, y, z) => trueFrequency({ ...state, stage: { ...state.stage, actualX: x, actualY: y, actualZ: z } });
  return <LdvPanel state={state} dispatch={dispatch} f0={f0} freqAt={freqAt} HelpInfo={HelpInfo} />;
}

function Clock({ state, dispatch, HelpInfo }) {
  const set = (domain, patch) => dispatch({ type: "PATCH", domain, patch });
  const pct = Math.min(100, state.clock.warmup / WARMUP_SECONDS * 100);
  const extDisciplined = state.clock.externalRef !== false && !state.clock.holdover;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center">SRS FS725 Rubidium Frequency Standard <HelpInfo termKey="clock" /></h1>
        <p className="mt-1 text-sm text-zinc-400">10 MHz Rubidium reference (manufacturer spec: &lt;6 min to lock, &lt;7 min to 1×10⁻⁹; optional external 1 PPS disciplining). Loss of 1 PPS raises a holdover flag; sharing 10 MHz does not by itself synchronize acquisition timestamps (Whitepaper v2.3.1 Sec. 2.5).</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_.9fr]">
        <div className="rounded-xl border-4 border-zinc-700 bg-gradient-to-b from-zinc-800 to-zinc-950 p-6 shadow-2xl text-center space-y-4">
          <div className="flex justify-between items-center border-b border-zinc-700 pb-2 mb-4">
            <span className="font-bold text-xs text-zinc-200 flex items-center">SRS FS725 RUBIDIUM FREQUENCY STANDARD <HelpInfo termKey="clock" /></span>
            <span className="text-[10px] font-mono text-emerald-400">10 MHz / 1 PPS OUTPUT</span>
          </div>
          <div className="rounded bg-black p-4 border border-zinc-700">
            <div className="text-[10px] tracking-[.4em] text-zinc-500">ATOMIC REFERENCE OUTPUT</div>
            <div className={`font-mono text-3xl mt-1 ${state.clock.power && state.clock.locked ? "text-emerald-300" : "text-zinc-500"}`}>{!state.clock.power ? "— OFF —" : state.clock.locked ? "10.000 000 000 MHz" : "Warming up…"}</div>
          </div>
          <div className="grid grid-cols-4 gap-3 pt-2">
            <Lamp label="Power" on={state.clock.power}/>
            <Lamp label="Warmup" on={state.clock.power&&!state.clock.locked}/>
            <Lamp label="Locked" on={state.clock.locked&&!state.clock.holdover}/>
            <Lamp label="Holdover" on={state.clock.power&&state.clock.holdover}/>
          </div>
          <div className="pt-2">
            <div className="mb-1 flex justify-between text-xs"><span className="text-zinc-400">Warmup Progress (simulated)</span><span className="font-mono text-sky-300">{pct.toFixed(0)}%</span></div>
            <div className="h-2 overflow-hidden rounded bg-zinc-800"><div className="h-full bg-sky-500" style={{width:`${pct}%`}}/></div>
          </div>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 shadow-2xl space-y-3">
          <div className="text-xs font-bold uppercase text-zinc-300 border-b border-zinc-800 pb-2 flex items-center justify-between">
            <span>Reference Distribution &amp; 1 PPS Holdover</span> <HelpInfo termKey="clock" />
          </div>
          <div className="flex items-center justify-between text-xs"><span>Clock Power</span><input type="checkbox" aria-label="Clock power" checked={state.clock.power} disabled={!state.facility.power} onChange={v => set("clock", { power: v.target.checked, warmup: v.target.checked ? state.clock.warmup : 0, locked: v.target.checked ? state.clock.locked : false, holdover: v.target.checked ? state.clock.holdover : false })} /></div>
          <div className="flex items-center justify-between text-xs"><span>External 1 PPS Disciplining</span><input type="checkbox" aria-label="External 1 PPS disciplining" checked={extDisciplined} disabled={!state.clock.power} onChange={v => { const on = v.target.checked; set("clock", { externalRef: on, holdover: !on }); dispatch({ type: "EVENT", text: on ? "External 1 PPS disciplining restored; holdover cleared." : "External 1 PPS lost; Rubidium reference entered HOLDOVER mode (logged on subsequent exports).", level: on ? "info" : "warning", subsystem: "CLOCK" }); }} /></div>
          <div className="flex items-center justify-between text-xs"><span>Distribution amplifier</span><input type="checkbox" aria-label="Distribution amplifier" checked={state.clock.distributionAmplifier !== false} disabled={!state.clock.power} onChange={v => { set("clock", { distributionAmplifier: v.target.checked }); dispatch({ type: "EVENT", text: v.target.checked ? "10 MHz distribution amplifier on; reference fan-out restored." : "10 MHz distribution amplifier OFF; instruments fall back to noisier internal reference in the model.", level: v.target.checked ? "info" : "warning", subsystem: "CLOCK" }); }} /></div>
          <div className="flex items-center justify-between text-xs"><span>Simulated cable fault</span><input type="checkbox" aria-label="Simulated cable fault" checked={!!state.clock.cableFault} disabled={!state.clock.power} onChange={v => { set("clock", { cableFault: v.target.checked }); dispatch({ type: "EVENT", text: v.target.checked ? "Reference cable fault injected (training): clock drift/noise terms active." : "Reference cable fault cleared.", level: v.target.checked ? "warning" : "info", subsystem: "CLOCK" }); }} /></div>
          {state.clock.cableFault && <p className="phase1-warn" role="status">Cable fault active: the model adds reference drift and noise even while locked. Clear it before trusting a measurement.</p>}
          {state.clock.distributionAmplifier === false && <p className="phase1-warn" role="status">Distribution amplifier off: 10 MHz fan-out is down; VNA/LDV/scope reference rows below show the fallback.</p>}
          <FitRow label="External 1 PPS" value={!state.clock.power ? "Off" : extDisciplined ? "Disciplined" : "Lost (Holdover)"} />
          <FitRow label="Distribution" value={!state.clock.power ? "Off" : state.clock.cableFault ? "Cable fault" : state.clock.distributionAmplifier === false ? "Amplifier off" : "Amplifier on"} />
          <FitRow label="VNA 10 MHz" value={state.clock.locked && !state.clock.cableFault && state.clock.distributionAmplifier !== false ? (state.clock.holdover ? "Holdover" : "Locked") : "Internal"} />
          <FitRow label="LDV Sync" value={state.clock.locked && !state.clock.cableFault && state.clock.distributionAmplifier !== false ? (state.clock.holdover ? "Holdover" : "Locked") : "Internal"} />
          <FitRow label="Oscilloscope Ref" value={state.clock.locked && !state.clock.cableFault && state.clock.distributionAmplifier !== false ? (state.clock.holdover ? "Holdover" : "Locked") : "Internal"} />
          <FitRow label="Warmup remaining" value={state.clock.locked ? "Locked" : state.clock.power ? `${Math.max(0, Math.ceil(WARMUP_SECONDS - state.clock.warmup))} s (simulated)` : "Off"} />
          <FitRow label="Time since lock" value={state.clock.locked ? `${Math.floor(state.clock.timeSinceLock || 0)} s` : "—"} />
          <div className="phase1-row">
            <button type="button" disabled={!state.clock.power} onClick={() => dispatch({ type: "EVENT", text: `Reference distribution check: locked=${!!state.clock.locked}, holdover=${!!state.clock.holdover}, amplifier=${state.clock.distributionAmplifier !== false}, cableFault=${!!state.clock.cableFault}.`, level: "info", subsystem: "CLOCK" })}>Log distribution check</button>
            <button type="button" onClick={() => set("clock", { distributionAmplifier: true, cableFault: false, externalRef: true, holdover: false })}>Reset distribution defaults</button>
          </div>
          <PresetBar id="clock" label="Clock"
            capture={() => ({ externalRef: state.clock.externalRef, distributionAmplifier: state.clock.distributionAmplifier, cableFault: state.clock.cableFault })}
            apply={p => set("clock", p)} />
          <p className="text-[10px] text-zinc-500 pt-1">Data recorded during holdover are explicitly flagged in Whitepaper v2.3.1 exports (`external_reference_status: HOLDOVER_1PPS_LOST`) and are never silently represented as externally disciplined.</p>
        </div>
      </div>
    </div>
  );
}

function Lamp({ label, on }) {
  return (
    <div className="rounded border border-zinc-700 p-2 bg-zinc-900">
      <div className={`mx-auto h-3 w-3 rounded-full ${on ? "bg-emerald-400 shadow-[0_0_10px_3px_rgba(52,211,153,.45)]" : "bg-zinc-700"}`}/>
      <div className="mt-2 text-[10px] uppercase text-zinc-400">{label}</div>
    </div>
  );
}

function Runs({ state, dispatch, exportCsv, exportJson, sweep, HelpInfo }) {
  const set = (domain, patch) => dispatch({ type: "PATCH", domain, patch });
  const records = state.experiment.records;
  const validation = validateAxisSettings(getAxisPlanInput(state));
  const positions = useMemo(() => summarizePositions([...records].reverse()), [records]);
  const repeated = positions.filter(p => p.n > 1).length;
  const [ledgerRows, setLedgerRows] = useState(300);

  const launchPlan = () => {
    dispatch({ type: "START_SCAN", kind: "axis" });
  };

  const handleClearRecords = () => {
    set("ui", {
      confirmModal: {
        title: "Clear All Experiment Records?",
        desc: "This will permanently delete all stored measurement points for the active session. Export data first if you wish to retain it.",
        onConfirm: () => {
          set("experiment", { records: [] });
          set("ui", { confirmModal: null });
          dispatch({ type: "EVENT", text: "Measurement ledger cleared by operator.", level: "warning", subsystem: "RESEARCH" });
        }
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center">Experiment Run Manager <HelpInfo termKey="location_variable" /></h1>
          <p className="mt-1 text-sm text-zinc-400">Traceable measurements, randomized scan plans, reference logic, data-quality labels, and local exports.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={launchPlan} disabled={state.experiment.active || validation.ok === false} className="rounded border border-emerald-600 bg-emerald-900 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 flex items-center gap-1 disabled:opacity-50"><Play size={14}/> Run Scan Plan</button>
          {state.experiment.active && <button onClick={() => dispatch({ type: "STOP_RUN" })} className="rounded border border-rose-600 bg-rose-900 px-3 py-2 text-xs font-semibold">Stop Run</button>}
          <button onClick={exportCsv} className="rounded border border-zinc-600 bg-zinc-800 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700 flex items-center gap-1"><Download size={14}/> CSV</button>
          <button onClick={exportJson} className="rounded border border-zinc-600 bg-zinc-800 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700 flex items-center gap-1"><Archive size={14}/> Bundle</button>
          <BundleImport dispatch={dispatch} />
          <button onClick={handleClearRecords} disabled={state.experiment.active} className="rounded border border-rose-600 bg-rose-900 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50">Clear Data</button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[.85fr_1.5fr]">
        <div className="space-y-3">
          <TemplatePicker disabled={state.experiment.active} onPick={t => set("experiment", { ...t.settings })} />
          <PlanBuilder draft={getAxisPlanInput(state)} active={state.experiment.active} contract={state.experiment.contract}
            onChange={patch => { const { seed, anchor, ...settings } = patch; set("experiment", { ...settings, ...("seed" in patch ? { planSeed: seed } : {}) }); }} />

          <div className="rounded border border-zinc-800 bg-zinc-900 p-3 text-xs mt-4">
            <div className="text-zinc-500">Run ID: <span className="font-mono text-sky-300">{state.experiment.id || "None"}</span></div>
            <div className="mt-2 text-zinc-500">Positions measured: <span className="font-mono text-zinc-200">{positions.length}</span> · with repeats: <span className="font-mono text-zinc-200">{repeated}</span><span className="block text-xs">Repeatability is per position, in the table below the ledger.</span></div>
            {state.experiment.planErrors.length > 0 && <div className="mt-2 text-rose-200" role="alert">{state.experiment.planErrors.map(issue => issue.message).join(" ")}</div>}
          </div>
        </div>

        <div className="space-y-4 min-w-0">
        <RunLibrary dispatch={dispatch} refreshKey={records.length} />
        <RunReviewCard records={records} />
        <RunCompare ledger={records} refreshKey={records.length} />
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl">
          <div className="text-xs font-bold uppercase text-zinc-300 border-b border-zinc-800 pb-2 mb-3">Measurement Ledger ({records.length})</div>
          <div className="max-h-[460px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-zinc-950 text-[10px] uppercase tracking-wider text-zinc-500">
                <tr><th className="p-2">Time</th><th className="p-2">XYZ mm</th><th className="p-2">f₀ Hz</th><th className="p-2" title="Standard uncertainty of the fit (random noise only)">u Hz</th><th className="p-2">Q</th><th className="p-2">Quality</th></tr>
              </thead>
              <tbody>
                {records.length ? records.slice(0, ledgerRows).map(r => (
                  <tr key={r.id} className="border-t border-zinc-900 hover:bg-zinc-900/50">
                    <td className="p-2 font-mono text-zinc-400">{r.timestamp ? new Date(r.timestamp).toLocaleTimeString() : "Now"}</td>
                    <td className="p-2 font-mono text-sky-200">{r.x.toFixed(1)}, {r.y.toFixed(1)}, {r.z.toFixed(1)}</td>
                    <td className="p-2 font-mono">{fmtNum(r.resonance, 3)}</td>
                    <td className="p-2 font-mono text-zinc-400">{r.fit?.ok === false ? "no fit" : Number.isFinite(r.uncertaintyHz) ? r.uncertaintyHz.toFixed(3) : "–"}</td>
                    <td className="p-2">{r.q ? Math.round(r.q) : "–"}</td>
                    <td className={`p-2 font-bold ${r.valid ? "text-emerald-400" : "text-amber-400"}`}>{r.valid ? "VALID" : "SUSPECT"}</td>
                  </tr>
                )) : <tr><td colSpan={6} className="p-8 text-center text-zinc-500">No recorded measurements. Start a run and trigger sweeps.</td></tr>}
              </tbody>
            </table>
            {records.length > ledgerRows && <button onClick={() => setLedgerRows(n => n + 500)} className="m-2 rounded border border-zinc-600 px-3 py-1 text-xs hover:bg-zinc-800">Show more ({records.length - ledgerRows} older not shown)</button>}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 shadow-2xl">
          <div className="text-xs font-bold uppercase text-zinc-300 border-b border-zinc-800 pb-2 mb-1">Repeatability by position</div>
          <p className="mb-2 text-[11px] text-zinc-500">Mean resonance with its standard uncertainty u: the larger of the repeat scatter (SD/√n) and the fit uncertainty. U is expanded with 95 % coverage (k = 2, or Student's t when repeats govern). A rescanned repeat counts once, by its latest attempt. Random noise only; clock, calibration and position errors are not included.</p>
          <div className="max-h-[300px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-zinc-950 text-[10px] uppercase tracking-wider text-zinc-500">
                <tr><th className="p-2">XYZ mm</th><th className="p-2">n</th><th className="p-2">Mean f₀ Hz</th><th className="p-2">SD Hz</th><th className="p-2">u Hz</th><th className="p-2">U (95 %) Hz</th></tr>
              </thead>
              <tbody>
                {positions.length ? positions.map(p => (
                  <tr key={p.key} className="border-t border-zinc-900">
                    <td className="p-2 font-mono text-sky-200">{p.x.toFixed(1)}, {p.y.toFixed(1)}, {p.z.toFixed(1)}</td>
                    <td className="p-2 font-mono">{p.n}{p.failed ? <span className="text-amber-400" title="Fits that failed and are excluded"> +{p.failed}✕</span> : null}{p.superseded ? <span className="text-zinc-500" title="Earlier attempts replaced by a rescan"> ({p.superseded} rescanned)</span> : null}</td>
                    <td className="p-2 font-mono">{p.n ? fmtNum(p.meanHz, 3) : "–"}</td>
                    <td className="p-2 font-mono text-zinc-400">{p.sdHz === null ? "needs ≥ 2" : p.sdHz.toFixed(3)}</td>
                    <td className="p-2 font-mono">{p.standardUncertaintyHz === null ? "–" : p.standardUncertaintyHz.toFixed(3)}</td>
                    <td className="p-2 font-mono text-emerald-300">{p.expandedUncertaintyHz === null ? "–" : `± ${p.expandedUncertaintyHz.toFixed(3)}`}</td>
                  </tr>
                )) : <tr><td colSpan={6} className="p-6 text-center text-zinc-500">Statistics appear after the first measurement.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

function EventLog({ events, journalFilter, setJournalFilter, journalSearch, setJournalSearch }) {
  const filtered = events.filter(e => {
    const matchSearch = e.text.toLowerCase().includes(journalSearch.toLowerCase()) || e.subsystem.toLowerCase().includes(journalSearch.toLowerCase());
    if (!matchSearch) return false;
    if (journalFilter === "all") return true;
    if (journalFilter === "operator" && e.subsystem === "SYSTEM") return true;
    if (journalFilter === "instrument" && ["VNA", "LDV", "SCOPE", "CLOCK"].includes(e.subsystem)) return true;
    if (journalFilter === "environmental" && e.subsystem === "CHAMBER") return true;
    if (journalFilter === "warning" && e.level === "warning") return true;
    if (journalFilter === "alarm" && e.level === "critical") return true;
    if (journalFilter === "scan" && e.subsystem === "RESEARCH") return true;
    return false;
  });

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2">
      <input
        value={journalSearch}
        onChange={e => setJournalSearch(e.target.value)}
        placeholder="Search instrument journal…"
        className="w-full rounded border border-zinc-700 bg-black p-2 text-xs text-zinc-200 placeholder:text-zinc-600 shrink-0 font-mono"
      />

      <div className="flex flex-wrap gap-1 shrink-0">
        {[
          ["all", "All"],
          ["operator", "Operator"],
          ["instrument", "Instruments"],
          ["environmental", "Environment"],
          ["warning", "Warnings"],
          ["alarm", "Alarms"],
          ["scan", "Scans"]
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setJournalFilter(key)}
            className={`px-2 py-0.5 rounded text-[10px] font-mono transition ${journalFilter === key ? "bg-sky-500 text-black font-bold" : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto min-h-0 pr-1">
        {filtered.length ? filtered.map(e => (
          <div key={e.id} className="rounded border border-zinc-800 bg-zinc-900/50 p-2 text-xs space-y-1">
            <div className="flex justify-between items-center text-[10px] font-mono text-zinc-500">
              <span className="text-sky-400 font-bold">{e.subsystem}{e.operator ? <span className="ml-1.5 rounded bg-zinc-800 px-1 text-zinc-300">[{e.operator}]</span> : null}</span>
              <span title={e.iso}>{e.date ? `${e.date} ` : ""}{e.time} (Sim t={e.simulationTime}s)</span>
            </div>
            <div className={e.level === "warning" ? "text-amber-300" : e.level === "critical" ? "text-rose-400 font-bold" : "text-zinc-300"}>
              {e.text}
            </div>
            {e.runId && <div className="text-[9px] text-zinc-500 font-mono">Run: {e.runId}</div>}
          </div>
        )) : <div className="p-3 text-xs text-zinc-500">No journal entries match the filter.</div>}
      </div>
    </div>
  );
}

function AlarmList({ state, dispatch }) {
  return (
    <div className="flex-1 space-y-2 overflow-y-auto min-h-0 pr-1">
      {state.alarms.length ? state.alarms.map(a => (
        <div key={a.id} className={`rounded border p-2 text-xs ${a.severity === "critical" ? "border-rose-800 bg-rose-950/40" : "border-amber-800 bg-amber-950/30"}`}>
          <div className="flex justify-between">
            <span className="text-zinc-500" title={a.iso}>{a.date ? `${a.date} ` : ""}{a.time}{a.operator ? ` · [${a.operator}]` : ""}</span>
            <span className={a.acknowledged ? "text-zinc-500" : "text-amber-300 font-bold"}>{a.acknowledged ? "ACK" : "OPEN"}</span>
          </div>
          <div className="mt-1 text-zinc-200">{a.text}</div>
          {!a.acknowledged && <button className="mt-2 rounded bg-zinc-800 px-2 py-1 text-[10px] text-zinc-200 hover:bg-zinc-700 border border-zinc-600" onClick={() => dispatch({ type: "ACK_ALARM", id: a.id })}>Acknowledge</button>}
        </div>
      )) : <div className="p-3 text-xs text-emerald-400 font-bold">No alarms active.</div>}
    </div>
  );
}
